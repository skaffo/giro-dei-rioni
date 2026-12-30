// Quanta grafica regge questo apparecchio. Le tre qualità delle impostazioni restano; in automatico se ne sceglie una
// guardando memoria, processori e scheda grafica, e sui telefoni si regola anche dentro la qualità leggera (alberi,
// risoluzione, quanti modelli d'auto diversi). Poi decide l'esperienza: se la corsa va a scatti la prossima tappa si
// carica un gradino più leggera, se va liscia un gradino più ricca.

import { telefono, tocco } from './comandi'
import { qualitàScelta } from './impostazioni'
import { memoria } from './memoria'
import { risparmio } from './risparmio'
import type { Qualità } from './scena'

/** Decisa da chi gioca (o da ?q= per le prove): non si tocca. */
export const QUALITÀ_DATA = ['bassa', 'media', 'alta'].find((n) => n === (new URLSearchParams(location.search).get('q') || qualitàScelta())) as Qualità['nome'] | undefined

const pr = (max: number) => Math.min(devicePixelRatio, max)
/** I gradini dei telefoni, dal più leggero. */
const TELEFONI: (() => Qualità)[] = [
  () => ({ nome: 'bassa', ombre: 0, alberi: 600, pixel: 1, modelli: 3 }),
  () => ({ nome: 'bassa', ombre: 0, alberi: 1200, pixel: pr(1.25), modelli: 5 }),
  () => ({ nome: 'bassa', ombre: 0, alberi: 2200, pixel: pr(1.75), modelli: 7 }),
  () => ({ nome: 'media', ombre: 1024, alberi: 2600, pixel: pr(1.5), modelli: 10 }),
]
const CHIAVE = 'giro.gradino'

/** Primo tentativo, prima di aver mai corso. Safari non dice la memoria: si parte dal gradino di mezzo. */
function gradinoIniziale(renderer: string) {
  const n = navigator as Navigator & { deviceMemory?: number }, mem = n.deviceMemory, core = n.hardwareConcurrency || 4
  const vecchia = /Mali-(4|T)|Mali-G(31|51|52|57)\b|Adreno \(TM\) [345]\d\d\b|Adreno \(TM\) 6[01]\d\b|PowerVR/i.test(renderer)
  if (vecchia || (mem !== undefined && mem <= 3) || core <= 3) return 0
  if (/Adreno \(TM\) (7[3-9]\d|8\d\d)|Mali-G7[1-9]\d|Immortalis|Xclipse/i.test(renderer) && (mem ?? 8) >= 8) return 2
  return 1
}

function schedaGrafica() {
  try {
    const gl = document.createElement('canvas').getContext('webgl2'), e = gl?.getExtension('WEBGL_debug_renderer_info')
    const nome = gl ? String(gl.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : gl.RENDERER)) : ''
    gl?.getExtension('WEBGL_lose_context')?.loseContext()
    return nome
  } catch { return '' }
}

let gradino = -1
export function sceltaQualità(): Qualità {
  if (telefono() && !QUALITÀ_DATA) {
    if (gradino < 0) { const g = Number(memoria.leggi(CHIAVE) ?? NaN); gradino = memoria.leggi(CHIAVE) && g >= 0 && g < TELEFONI.length ? g : gradinoIniziale(schedaGrafica()) }
    return risparmio() ? TELEFONI[0]() : TELEFONI[gradino]()
  }
  const nome = QUALITÀ_DATA || (tocco() ? 'media' : 'alta')
  // leggera: niente ombre in tempo reale (restano quelle morbide sotto le auto) e niente composer
  if (nome === 'bassa') return { nome, ombre: 0, alberi: telefono() ? 1200 : 1800, pixel: telefono() ? pr(1.25) : 1, modelli: telefono() ? 5 : 10 }
  if (nome === 'media') return { nome, ombre: 1024, alberi: telefono() ? 2600 : 4500, pixel: pr(1.5), modelli: 10 }
  // uno schermo Retina ha quattro volte i pixel: si parte da circa tre milioni, che quasi non si distinguono dal massimo
  const pieno = Math.min(pr(2), Math.max(1, Math.sqrt(3e6 / (innerWidth * innerHeight))))
  const r = QUALITÀ_DATA ? null : ricordo()
  return { nome: 'alta', ombre: 2048, alberi: 9000, pixel: QUALITÀ_DATA ? pr(2) : Math.min(pieno, r?.pixel ?? pieno), modelli: 10, ao: r?.ao ?? true }
}

/** Sui computer: a che punto si è dovuto scendere. Vale una settimana, poi si riprova dal massimo. */
const RICORDO = 'giro.computer', SETTIMANA = 7 * 24 * 3600e3
function ricordo(): { pixel: number; ao: boolean } | null {
  try {
    const r = JSON.parse(memoria.leggi(RICORDO) ?? 'null')
    return r && Date.now() - r.quando < SETTIMANA && r.pixel >= 1 ? r : null
  } catch { return null }
}
export function ricorda(pixel: number, ao: boolean) {
  if (!telefono() && !tocco() && !QUALITÀ_DATA) memoria.scrivi(RICORDO, JSON.stringify({ pixel, ao, quando: Date.now() }))
}

/** Com'è andata la corsa su un telefono: `tolti` = quante volte si è dovuto alleggerire, `fps` = media in corsa. */
export function impara(tolti: number, fps: number) {
  if (gradino < 0 || QUALITÀ_DATA) return
  const male = tolti >= 2 || fps < 40, tetto = Number(memoria.leggi(`${CHIAVE}.tetto`) ?? TELEFONI.length - 1)
  if (male) {
    gradino = Math.max(0, gradino - 1)
    memoria.scrivi(`${CHIAVE}.tetto`, String(gradino)) // qui non si risale: niente altalena a ogni tappa
  } else if (tolti === 0 && fps > 57 && gradino < tetto) gradino++
  memoria.scrivi(CHIAVE, String(gradino))
}
