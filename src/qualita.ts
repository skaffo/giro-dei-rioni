// Quanta grafica regge questo apparecchio. Le tre qualità delle impostazioni restano; in automatico se ne sceglie una
// guardando memoria, processori e scheda grafica, e sui telefoni si regola anche dentro la qualità leggera (alberi,
// risoluzione, quanti modelli d'auto diversi). Poi decide l'esperienza: se la corsa va a scatti la prossima tappa si
// carica un gradino più leggera, se va liscia un gradino più ricca.

import { telefono, tocco } from './comandi'
import { qualitàScelta } from './impostazioni'
import { memoria } from './memoria'
import { risparmio } from './risparmio'
import type { Qualità } from './scena'
import { impostaMinima } from './minima'

/** Decisa da chi gioca (o da ?q= per le prove): non si tocca. */
export const QUALITÀ_DATA = ['minima', 'bassa', 'media', 'alta'].find((n) => n === (new URLSearchParams(location.search).get('q') || qualitàScelta())) as Qualità['nome'] | 'minima' | undefined

const pr = (max: number) => Math.min(devicePixelRatio, max)
/** I gradini dei telefoni, dal più leggero. */
/** La minima: un po' sotto la risoluzione dello schermo, 30 fotogrammi al secondo, lago, prati e montagne col disegno
 *  semplice, meno gente e alberi, niente parcheggi, tralicci e paesi lontani (vedi minima.ts). */
/** La risoluzione della minima, a gradini: si parte da ×0,85 e si sale se i 30 fotogrammi tengono con margine, si scende
 *  se non tengono (impara). Sotto ×0,6 l'immagine è troppo sgranata per guidare. */
const NITIDA = [0.62, 0.72, 0.85, 1]
const nitida = () => { const n = Number(memoria.leggi(`${CHIAVE}.nitida`) ?? 2); return Number.isFinite(n) ? Math.min(NITIDA.length - 1, Math.max(0, n)) : 2 }
const MINIMA = (): Qualità => ({ nome: 'bassa', ombre: 0, alberi: 250, pixel: Math.min(devicePixelRatio, NITIDA[nitida()]), modelli: 3, minima: true })
const TELEFONI: (() => Qualità)[] = [
  MINIMA,
  () => ({ nome: 'bassa', ombre: 0, alberi: 600, pixel: 1, modelli: 3 }),
  () => ({ nome: 'bassa', ombre: 0, alberi: 1200, pixel: pr(1.25), modelli: 5 }),
  () => ({ nome: 'bassa', ombre: 0, alberi: 2200, pixel: pr(1.75), modelli: 7 }),
  () => ({ nome: 'media', ombre: 1024, alberi: 2600, pixel: pr(1.5), modelli: 10 }),
]
const CHIAVE = 'giro.gradino'

/** Primo tentativo, prima di aver mai corso. Safari non dice la memoria: si parte dal gradino di mezzo. */
function gradinoIniziale(renderer: string) {
  const n = navigator as Navigator & { deviceMemory?: number }, mem = n.deviceMemory, core = n.hardwareConcurrency || 4
  // PowerVR vecchie sì (SGX, Rogue GE/GM), le nuove D-Series dei Pixel no
  const vecchia = /Mali-(4|T)|Mali-G(31|51|52|57)\b|Adreno \(TM\) [345]\d\d\b|Adreno \(TM\) 6[01]\d\b|PowerVR (SGX|Rogue|GE\d|GM\d)/i.test(renderer)
  if (vecchia || (mem !== undefined && mem <= 3) || core <= 3) return 0
  if (/PowerVR/i.test(renderer)) return 1 // le D-Series dei Pixel: col WebGL rendono meno di quel che promettono
  if (/Adreno \(TM\) (7[3-9]\d|8\d\d)|Mali-G7[1-9]\d|Immortalis|Xclipse/i.test(renderer) && (mem ?? 8) >= 8) return 3
  return 2
}

function schedaGrafica() {
  try {
    const gl = document.createElement('canvas').getContext('webgl2'), e = gl?.getExtension('WEBGL_debug_renderer_info')
    const nome = gl ? String(gl.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : gl.RENDERER)) : ''
    gl?.getExtension('WEBGL_lose_context')?.loseContext()
    return nome
  } catch { return '' }
}

/** Computer con una scheda debole o senza accelerazione: solo lì la qualità automatica arriva alla minima. */
let scheda: boolean | null = null
const debole = () => scheda ??= /SwiftShader|llvmpipe|softpipe|Microsoft Basic|Intel\(R\) (HD|UHD) Graphics|Mali|Adreno|PowerVR/i.test(schedaGrafica())
let gradino = -1, iniziale = -1
/** Il gradino che la scheda grafica promette: un telefono potente non scende mai alla minima da solo (al più alla leggera). */
const promesso = () => iniziale >= 0 ? iniziale : (iniziale = gradinoIniziale(schedaGrafica()))
const pavimento = () => promesso() >= 2 ? 1 : 0
/** Il tetto dopo una corsa a scatti vale una settimana, poi si riprova più su (prima era per sempre: bastava una corsa storta,
 *  col telefono caldo o scarico, per restare in basso). Il vecchio formato, un numero solo, non vale più. */
function tettoTelefono() {
  try { const t = JSON.parse(memoria.leggi(`${CHIAVE}.tetto`) ?? 'null'); return t && typeof t === 'object' && Date.now() - t.quando < SETTIMANA ? Number(t.g) : TELEFONI.length - 1 } catch { return TELEFONI.length - 1 }
}
export function sceltaQualità(): Qualità {
  const q = scegli()
  impostaMinima(!!q.minima, q.nome === 'bassa')
  return q
}
function scegli(): Qualità {
  if (QUALITÀ_DATA === 'minima') return MINIMA()
  if (telefono() && !QUALITÀ_DATA) {
    if (gradino < 0) {
      const g = Number(memoria.leggi(CHIAVE) ?? NaN)
      gradino = memoria.leggi(CHIAVE) && g >= 0 && g < TELEFONI.length ? Math.max(g, pavimento()) : promesso()
      // scaduto il tetto della settimana si riparte almeno da quel che la scheda promette
      if (tettoTelefono() === TELEFONI.length - 1) gradino = Math.max(gradino, promesso())
    }
    return risparmio() ? TELEFONI[1]() : TELEFONI[gradino]()
  }
  // computer e tablet che la volta prima hanno tolto tutto e faticavano ancora: si parte più leggeri (vale una settimana)
  const giù = QUALITÀ_DATA ? 0 : ricordo()?.livello ?? 0 // (in minima solo le schede deboli: vedi scendi)
  if (giù >= 2 && debole()) return MINIMA()
  if (giù >= 1) return { nome: 'bassa', ombre: 0, alberi: 1800, pixel: 1, modelli: 10 }
  const nome = QUALITÀ_DATA || (tocco() ? 'media' : 'alta')
  // leggera: niente ombre in tempo reale (restano quelle morbide sotto le auto) e niente composer
  // sul telefono la leggera scelta a mano è il gradino leggero dell'automatico (non più ricca, come era prima)
  if (nome === 'bassa') return { nome, ombre: 0, alberi: telefono() ? 600 : 1800, pixel: 1, modelli: telefono() ? 3 : 10 }
  if (nome === 'media') return { nome, ombre: 1024, alberi: telefono() ? 2600 : 4500, pixel: pr(1.5), modelli: 10 }
  // uno schermo Retina ha quattro volte i pixel: si parte da circa tre milioni, che quasi non si distinguono dal massimo
  const pieno = Math.min(pr(2), Math.max(1, Math.sqrt(3e6 / (innerWidth * innerHeight))))
  const r = QUALITÀ_DATA ? null : ricordo()
  return { nome: 'alta', ombre: 2048, alberi: 9000, pixel: QUALITÀ_DATA ? pr(2) : Math.min(pieno, r?.pixel ?? pieno), modelli: 10, ao: r?.ao ?? true }
}

/** Sui computer: a che punto si è dovuto scendere. Vale una settimana, poi si riprova dal massimo. */
const RICORDO = 'giro.computer', SETTIMANA = 7 * 24 * 3600e3
function ricordo(): { pixel: number; ao: boolean; livello?: number } | null {
  try {
    const r = JSON.parse(memoria.leggi(RICORDO) ?? 'null')
    return r && Date.now() - r.quando < SETTIMANA && r.pixel >= 1 ? r : null
  } catch { return null }
}
export function ricorda(pixel: number, ao: boolean) {
  if (!telefono() && !tocco() && !QUALITÀ_DATA) memoria.scrivi(RICORDO, JSON.stringify({ pixel, ao, livello: ricordo()?.livello ?? 0, quando: Date.now() }))
}
/** Computer o tablet: in corsa si è tolto tutto e va ancora a scatti. La prossima tappa parte un gradino sotto (leggera, poi minima). */
export function scendi() {
  if (telefono() || QUALITÀ_DATA) return
  const r = ricordo()
  memoria.scrivi(RICORDO, JSON.stringify({ pixel: r?.pixel ?? 1, ao: false, livello: Math.min(debole() ? 2 : 1, (r?.livello ?? 0) + 1), quando: Date.now() }))
}

/** Com'è andata la corsa su un telefono: `tolti` = quante volte si è dovuto alleggerire, `fps` = media in corsa. */
export function impara(tolti: number, fps: number, a30 = false) {
  if (gradino < 0 || QUALITÀ_DATA) return
  // a 30 fissi (la minima, o il telefono che a metà corsa ha dovuto fermarsi lì): conta tenere i 30 senza perderne
  const male = a30 ? fps < 27 || (gradino > 0 && tolti >= 1) : tolti >= 2 || fps < 40, tetto = tettoTelefono()
  // nella minima prima si gioca con la risoluzione: più nitida se avanza, più sgranata solo se serve
  if (gradino === 0 && a30) {
    const n = nitida()
    if (male && n > 0) { memoria.scrivi(`${CHIAVE}.nitida`, String(n - 1)); return }
    if (!male && tolti === 0 && fps > 29.6 && n < NITIDA.length - 1) { memoria.scrivi(`${CHIAVE}.nitida`, String(n + 1)); return }
  }
  if (male) {
    gradino = Math.max(pavimento(), gradino - 1)
    memoria.scrivi(`${CHIAVE}.tetto`, JSON.stringify({ g: gradino, quando: Date.now() })) // per una settimana non si risale: niente altalena a ogni tappa
  } else if (tolti === 0 && fps > (a30 ? 29.4 : 57) && gradino < tetto) gradino++
  memoria.scrivi(CHIAVE, String(gradino))
}
