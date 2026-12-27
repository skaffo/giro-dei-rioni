// Le auto: sei forme d'epoca inventate, disegnate nel codice. Evocano l'Italia degli anni '50-'70
// (utilitaria a motore dietro, berlinetta, giardinetta col legno, spider, furgoncino, fuoristrada) con i
// tratti comuni a tutta una categoria — fari tondi sporgenti, paraurti a lama cromati, coprimozzi bombati,
// bicolore, tetto in tela, porte controvento, pinne accennate — mescolati e con proporzioni da macchinina.
// Nessun marchio, stemma, nome o scritta, e nessuna copia della silhouette o del frontale di un modello vero
// (niente «baffi» o mascherine caratteristiche di un'auto precisa).
//
// La carrozzeria è un «loft»: tante sezioni trasversali lungo l'auto, ognuna descritta da poche curve
// (fondo, linea di cintura, tetto, larghezza in pianta). Ne escono superfici morbide e continue, con i
// passaruota ritagliati, i vetri dove il tetto sale, i montanti dove serve, e per la spider la «vasca»
// dell'abitacolo aperto. Materiali PBR: vernice con trasparente (clearcoat) che riflette il cielo vero,
// vetri scuri, cromature, legno, tela. Guarda verso +z. Il gruppo esterno segue la strada, la scocca dentro
// rolla e beccheggia.

import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { Auto } from './fisica'

/** Tinte d'epoca, un po' pastello. */
export const COLORI_AUTO: Record<string, string> = {
  rosso: '#a3161c', azzurro: '#6f9fc2', crema: '#e6d8b2', verde: '#2f5a40', giallo: '#e0a82a', menta: '#93c4a8', corallo: '#d2735f',
}

/** Forme d'auto, tutte inventate. Gli identificativi restano quelli di prima (salvati nel browser di chi
 *  gioca e usati dai suoni): «tonda» è la Pulcina, «scatoletta» la Berlinetta, «fuoristrada» la Montanara. */
export type Forma = 'tonda' | 'scatoletta' | 'giardinetta' | 'spiderina' | 'furgoncino' | 'fuoristrada'

export const FORME: Forma[] = ['tonda', 'scatoletta', 'giardinetta', 'spiderina', 'furgoncino', 'fuoristrada']

export const NOMI_FORME: Record<Forma, string> = {
  tonda: 'Pulcina', scatoletta: 'Berlinetta', giardinetta: 'Giardinetta', spiderina: 'Spiderina', furgoncino: 'Furgoncino', fuoristrada: 'Montanara',
}

/** Una riga per il menu: che tipo di auto è e come va. */
export const DESCRIZIONI_FORME: Record<Forma, string> = {
  tonda: 'utilitaria a motore dietro, tetto in tela: leggera e svelta in curva',
  scatoletta: 'berlina squadrata, bicolore con le pinne: equilibrata',
  giardinetta: 'familiare col legno sui fianchi: pesante ma tranquilla',
  spiderina: 'spider scoperta: la più veloce, ma scoda',
  furgoncino: 'furgoncino a muso corto: alto, morbido, frena presto',
  fuoristrada: 'fuoristrada con la capote: robusta, non teme i cordoli',
}

export const formaValida = (f: string | null | undefined): f is Forma => !!f && (FORME as string[]).includes(f)

export interface ModelloAuto {
  gruppo: THREE.Group
  scocca: THREE.Group
  ruote: THREE.Object3D[]
  anteriori: THREE.Object3D[]
  fari: THREE.Mesh[]
  stop: THREE.MeshStandardMaterial
  retro: THREE.MeshStandardMaterial
  frecce: [THREE.MeshStandardMaterial, THREE.MeshStandardMaterial] // sinistra, destra
  carrozzeria: THREE.MeshPhysicalMaterial
  /** dove sono le ruote posteriori (per i segni a terra) e lo scarico, in coordinate dell'auto */
  dietro: { z: number; x: number }
  scarico: THREE.Vector3
  raggio: number
  /** come si consuma in gara: polvere, ammaccature, molleggio (vedi vivi e pulisci) */
  aspetto: Aspetto
}

/** Lo stato «vissuto» di un'auto in gara. Tutto nello shader della vernice: nessuna geometria in più. */
export interface Aspetto {
  sporco: { value: number } // 0 pulita … 1 coperta di polvere
  ammacchi: { value: THREE.Vector4[] } // fino a quattro bozzi: centro (coordinate della scocca) e profondità
  prossimo: number
  molla: { y: number; v: number; yPrec: number; vyPrec: number; nuova: boolean }
  frequenza: number // Hz del molleggio: il fuoristrada e il furgoncino sono più morbidi
  d: { W: number; L: number; quota: number }
}

// ---------------------------------------------------------------- descrizione delle forme

type Curva = [number, number][] // [t, valore], t da -1 (coda) a +1 (muso)
type Tratto = [number, number] // intervallo di t

interface Disegno {
  L: number; W: number // lunghezza e larghezza (m)
  r: number; assi: [number, number] // raggio ruota e posizione degli assi (t)
  carreggiata: number // metà distanza tra le ruote (centro gomma)
  gomma: number // larghezza gomma
  sotto: Curva // quota del fondo
  spalla: Curva // linea di cintura: cofano, fianchi, baule
  tetto: Curva // solo sopra l'abitacolo; dove è più basso della spalla non c'è abitacolo
  largo: Curva // larghezza in pianta (frazione di W/2)
  rientro: number // quanto si stringe l'abitacolo in alto (tumblehome)
  pancia: number // fianchi bombati
  spigolo: number // 0 = spalla tonda, 1 = squadrata
  montanti: Tratto[] // intervalli di t dove il vetro laterale lascia posto alla lamiera
  porte: number[] // t delle linee delle porte, dal muso alla coda
  controvento?: boolean // porte incernierate dietro: maniglia sul bordo davanti
  cofano: number // t dove finisce il cofano (base del parabrezza)
  numero: number // t del tondo col numero di gara
  tettoChiaro?: boolean // tetto bicolore color crema
  tela?: Tratto // tetto in tela apribile (al centro del tetto)
  capote?: Tratto // capote di tela su tutto l'abitacolo
  coloreTela?: string
  vasca?: Tratto // abitacolo scoperto
  legno?: Tratto // fianchi in legno della giardinetta
  pinne?: number // altezza delle pinne posteriori
  motoreDietro?: boolean // griglie sul cofano posteriore, niente mascherina
  griglia: 'nessuna' | 'larga' | 'ovale' | 'bocca' | 'furgone' | 'barre'
  fari: { r: number; x: number; y?: number; sporge: number; doppi?: boolean }
  fanali: 'gocce' | 'tondi' | 'alti' | 'quadri'
  paraurti: 'lama' | 'corti' | 'ferro'
  cerchi: 'coppa' | 'raggi' | 'lamiera'
  coloreCerchio: string
  fasciaBianca?: boolean // gomme con la fascia bianca
  portapacchi?: boolean
}

const DISEGNI: Record<Forma, Disegno> = {
  // utilitaria piccolissima, tutta tonda, motore dietro, tetto in tela, porte controvento, fari a rana
  tonda: {
    L: 3.0, W: 1.46, r: 0.27, assi: [-0.6, 0.6], carreggiata: 0.62, gomma: 0.16,
    sotto: [[-1, 0.42], [-0.84, 0.27], [0.84, 0.27], [1, 0.4]],
    spalla: [[-1, 0.6], [-0.86, 0.74], [-0.6, 0.8], [-0.3, 0.82], [0.2, 0.82], [0.5, 0.79], [0.82, 0.72], [1, 0.6]],
    tetto: [[-0.68, 0.8], [-0.54, 1.12], [-0.36, 1.34], [-0.06, 1.4], [0.15, 1.37], [0.42, 0.79]],
    largo: [[-1, 0.72], [-0.92, 0.91], [-0.78, 0.99], [-0.2, 1], [0.78, 0.99], [0.92, 0.91], [1, 0.72]],
    rientro: 0.76, pancia: 1.045, spigolo: 0.1, montanti: [[-0.16, -0.1]],
    porte: [0.36, -0.12], controvento: true, cofano: 0.42, numero: 0.12,
    tela: [-0.46, 0.12], coloreTela: '#55514a', motoreDietro: true,
    griglia: 'nessuna', fari: { r: 0.105, x: 0.6, y: 0.52, sporge: 0.08 }, fanali: 'gocce', paraurti: 'lama',
    cerchi: 'coppa', coloreCerchio: '#d9d4c4',
  },
  // berlinetta squadrata anni '60: tre volumi, bicolore, quattro fari, pinne accennate, gomme a fascia bianca
  scatoletta: {
    L: 3.95, W: 1.58, r: 0.28, assi: [-0.6, 0.62], carreggiata: 0.68, gomma: 0.17,
    sotto: [[-1, 0.36], [-0.9, 0.27], [0.9, 0.27], [1, 0.34]],
    spalla: [[-1, 0.8], [-0.94, 0.86], [-0.5, 0.875], [0.4, 0.865], [0.9, 0.84], [1, 0.78]],
    tetto: [[-0.6, 0.875], [-0.46, 1.24], [-0.36, 1.36], [0.1, 1.38], [0.2, 1.34], [0.42, 0.865]],
    largo: [[-1, 0.9], [-0.97, 0.98], [-0.9, 1], [0.9, 1], [0.97, 0.98], [1, 0.9]],
    rientro: 0.84, pancia: 1.0, spigolo: 0.8, montanti: [[-0.1, -0.05]],
    porte: [0.42, -0.07, -0.5], cofano: 0.42, numero: 0.17, tettoChiaro: true, pinne: 0.07,
    griglia: 'larga', fari: { r: 0.07, x: 0.44, sporge: 0.02, doppi: true }, fanali: 'tondi', paraurti: 'lama',
    cerchi: 'coppa', coloreCerchio: '#d9d4c4', fasciaBianca: true,
  },
  // giardinetta familiare: due volumi, fianchi in legno, portapacchi con la valigia
  giardinetta: {
    L: 3.85, W: 1.56, r: 0.28, assi: [-0.6, 0.62], carreggiata: 0.67, gomma: 0.17,
    sotto: [[-1, 0.36], [-0.9, 0.27], [0.9, 0.27], [1, 0.36]],
    spalla: [[-1, 0.8], [-0.94, 0.86], [0.4, 0.86], [0.86, 0.8], [1, 0.72]],
    tetto: [[-0.975, 0.86], [-0.95, 1.32], [-0.88, 1.39], [0.12, 1.4], [0.22, 1.36], [0.44, 0.85]],
    largo: [[-1, 0.9], [-0.96, 0.97], [-0.88, 1], [0.8, 1], [0.94, 0.95], [1, 0.84]],
    rientro: 0.87, pancia: 1.015, spigolo: 0.55, montanti: [[-0.09, -0.04], [-0.56, -0.51], [-0.975, -0.88]],
    porte: [0.44, -0.06, -0.53], cofano: 0.44, numero: 0.19, legno: [-0.975, -0.06], portapacchi: true,
    griglia: 'ovale', fari: { r: 0.09, x: 0.66, sporge: 0.05 }, fanali: 'alti', paraurti: 'lama',
    cerchi: 'coppa', coloreCerchio: '#d9d4c4', fasciaBianca: true,
  },
  // spider anni '60: muso lungo e basso, fianchi a bottiglia, scoperta, ruote a raggi
  spiderina: {
    L: 3.7, W: 1.52, r: 0.27, assi: [-0.6, 0.6], carreggiata: 0.64, gomma: 0.17,
    sotto: [[-1, 0.34], [-0.88, 0.24], [0.86, 0.24], [1, 0.3]],
    spalla: [[-1, 0.6], [-0.9, 0.7], [-0.62, 0.76], [-0.35, 0.76], [0.1, 0.73], [0.55, 0.69], [0.86, 0.6], [1, 0.49]],
    tetto: [[0, 0], [0.01, 0]],
    largo: [[-1, 0.8], [-0.92, 0.94], [-0.74, 1], [-0.45, 0.96], [-0.1, 0.95], [0.45, 0.99], [0.75, 0.98], [0.92, 0.9], [1, 0.72]],
    rientro: 0.9, pancia: 1.03, spigolo: 0.15, montanti: [],
    porte: [0.1, -0.3], cofano: 0.12, numero: -0.1, vasca: [-0.5, 0.1], coloreTela: '#2c2a27',
    griglia: 'bocca', fari: { r: 0.085, x: 0.6, y: 0.42, sporge: 0.03 }, fanali: 'tondi', paraurti: 'corti',
    cerchi: 'raggi', coloreCerchio: '#c9ccce',
  },
  // furgoncino: un volume solo, muso corto, tetto chiaro, fascia cromata
  furgoncino: {
    L: 3.6, W: 1.52, r: 0.27, assi: [-0.66, 0.6], carreggiata: 0.67, gomma: 0.17,
    sotto: [[-1, 0.34], [-0.9, 0.27], [0.9, 0.27], [1, 0.36]],
    spalla: [[-1, 0.94], [-0.9, 0.98], [0.55, 0.98], [0.8, 0.92], [0.94, 0.8], [1, 0.66]],
    tetto: [[-0.975, 0.98], [-0.95, 1.76], [-0.89, 1.84], [0.5, 1.85], [0.68, 1.8], [0.88, 0.98]],
    largo: [[-1, 0.9], [-0.96, 0.98], [-0.88, 1], [0.8, 1], [0.94, 0.95], [1, 0.84]],
    rientro: 0.9, pancia: 1.01, spigolo: 0.35, montanti: [[0.3, 0.36], [-0.2, -0.14], [-0.94, -0.84]],
    porte: [0.68, 0.33, -0.17], cofano: 0.88, numero: 0.08, tettoChiaro: true,
    griglia: 'furgone', fari: { r: 0.095, x: 0.62, sporge: 0.04 }, fanali: 'gocce', paraurti: 'lama',
    cerchi: 'coppa', coloreCerchio: '#d9d4c4',
  },
  // fuoristrada d'epoca: parafanghi piatti, capote di tela, cerchi di lamiera, ruota di scorta dietro
  fuoristrada: {
    L: 3.55, W: 1.64, r: 0.36, assi: [-0.58, 0.6], carreggiata: 0.72, gomma: 0.22,
    sotto: [[-1, 0.6], [-0.86, 0.5], [0.86, 0.5], [1, 0.6]],
    spalla: [[-1, 1.0], [-0.94, 1.04], [0.3, 1.04], [0.9, 1.02], [1, 0.96]],
    tetto: [[-0.955, 1.04], [-0.94, 1.7], [-0.9, 1.75], [0.14, 1.75], [0.2, 1.72], [0.27, 1.06]],
    largo: [[-1, 0.94], [-0.97, 0.99], [-0.9, 1], [0.9, 1], [0.97, 0.98], [1, 0.92]],
    rientro: 0.95, pancia: 1.0, spigolo: 0.92, montanti: [],
    porte: [0.27, -0.15], cofano: 0.27, numero: 0.06, capote: [-0.97, 0.1], coloreTela: '#b3a476',
    griglia: 'barre', fari: { r: 0.1, x: 0.66, sporge: 0.05 }, fanali: 'quadri', paraurti: 'ferro',
    cerchi: 'lamiera', coloreCerchio: '#d8cfb4',
  },
}

/** Interpolazione cubica monotona (Fritsch–Carlson): curve morbide senza rimbalzi. */
function valuta(c: Curva, t: number) {
  if (t <= c[0][0]) return c[0][1]
  const n = c.length
  if (t >= c[n - 1][0]) return c[n - 1][1]
  let i = 0
  while (t > c[i + 1][0]) i++
  const d = (k: number) => (c[k + 1][1] - c[k][1]) / (c[k + 1][0] - c[k][0])
  const m = (k: number) => {
    if (k === 0) return d(0)
    if (k === n - 1) return d(n - 2)
    const a = d(k - 1), b = d(k)
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b)
  }
  const h = c[i + 1][0] - c[i][0], s = (t - c[i][0]) / h
  const s2 = s * s, s3 = s2 * s
  return (2 * s3 - 3 * s2 + 1) * c[i][1] + (s3 - 2 * s2 + s) * h * m(i) + (-2 * s3 + 3 * s2) * c[i + 1][1] + (s3 - s2) * h * m(i + 1)
}

/** senza indici (per unire i pezzi), senza avvisi se lo è già */
const ni = (g: THREE.BufferGeometry) => (g.index ? g.toNonIndexed() : g)

const liscio = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
const dentro = (r: Tratto | undefined, t: number) => !!r && t > r[0] && t < r[1]

// ---------------------------------------------------------------- carrozzeria a sezioni

type Chiave = 'vernice' | 'tetto' | 'vetro' | 'cromo' | 'scuro' | 'gomma' | 'cerchio' | 'faro' | 'stop' | 'frecciaS' | 'frecciaD' | 'retro' | 'targa'
  | 'interno' | 'legno' | 'tela' | 'abitacolo' | 'sedile' | 'cristallo' | 'pelle' | 'cuoio'

type Pezzo = { geo: THREE.BufferGeometry; mat: Chiave }

interface Sagoma { pezzi: Pezzo[]; ruota: Pezzo[]; mats: Partial<Record<Chiave, THREE.Material>>; dettagli: THREE.Texture; d: Disegno }

const SUDDIVISIONI = [2, 2, 2, 2, 2, 1, 3, 2, 2, 2] // punti tra un punto di controllo e l'altro della sezione

function carrozzeria(d: Disegno) {
  const mezzo = d.L / 2
  const NZ = 40
  const T: number[] = []
  for (let k = 0; k < NZ; k++) { const u = -1 + (2 * k) / (NZ - 1); T.push(u * 0.55 + 0.45 * Math.sin((Math.PI / 2) * u)) }
  const zDi = (t: number) => t * mezzo
  const altezzaAbitacolo = (t: number) => {
    const a = d.tetto[0][0], b = d.tetto[d.tetto.length - 1][0]
    if (t <= a || t >= b) return 0
    return Math.max(0, valuta(d.tetto, t) - valuta(d.spalla, t))
  }
  const arco = (t: number) => {
    const z = zDi(t)
    let y = -1
    for (const ta of d.assi) {
      const zc = zDi(ta), R = d.r + 0.075
      const dz = Math.abs(z - zc)
      if (dz < R) y = Math.max(y, d.r + Math.sqrt(R * R - dz * dz) * 0.97)
    }
    return y
  }
  // la vasca dell'abitacolo scoperto: quanto si scava, con i bordi raccordati
  const scavo = (t: number) => (d.vasca ? liscio(d.vasca[0], d.vasca[0] + 0.07, t) * (1 - liscio(d.vasca[1] - 0.06, d.vasca[1], t)) : 0)
  // i punti di controllo di mezza sezione (x ≥ 0), dal fondo al centro del tetto
  const controlli = (t: number): [number, number][] => {
    const w = (d.W / 2) * valuta(d.largo, t)
    const yB = valuta(d.sotto, t), yS = valuta(d.spalla, t)
    const h = altezzaAbitacolo(t)
    const gh = liscio(0, 0.14, h)
    const wr = w * d.rientro, sp = d.spigolo
    const lerp = (a: [number, number], b: [number, number], k: number): [number, number] => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]
    const p: [number, number][] = [
      [0, yB],
      [w * 0.8, yB],
      [w * (0.96 + 0.03 * sp), yB + 0.07],
      [w * d.pancia, yB + 0.5 * (yS - yB)],
      [w * 0.995, yS - 0.06 - 0.02 * (1 - sp)],
      [w * (0.975 - 0.03 * (1 - sp)), yS - 0.005],
      [w * (0.93 - 0.04 * (1 - sp)), yS + 0.02],
      lerp([w * 0.8, yS + 0.045], [wr, yS + 0.02 + h * 0.84], gh),
      lerp([w * 0.58, yS + 0.06], [wr * (0.95 - 0.04 * (1 - sp)), yS + h - 0.01], gh),
      lerp([w * 0.3, yS + 0.07], [wr * 0.6, yS + h + 0.012], gh),
      [0, yS + 0.075 + (h + 0.02 - 0.075) * gh],
    ]
    const k = scavo(t)
    if (k > 0) {
      const fondo = yB + 0.2
      p[7] = [w * (0.8 - 0.04 * k), yS + 0.04]
      p[8] = [w * (0.58 + 0.14 * k), yS + 0.06 + (fondo + 0.12 - yS - 0.06) * k]
      p[9] = [w * 0.3, yS + 0.07 + (fondo - yS - 0.07) * k]
      p[10] = [0, yS + 0.075 + (fondo - yS - 0.075) * k]
    }
    // passaruota: il fianco sotto l'arco si alza
    const ya = arco(t)
    if (ya > 0) for (const j of [1, 2, 3]) p[j][1] = Math.min(Math.max(p[j][1], ya), p[4][1] - 0.03 * (4 - j))
    return p
  }
  // sezione completa: Catmull-Rom sui punti di controllo, simmetrica attorno a x = 0
  const sezione = (t: number) => {
    const c = controlli(t)
    const P = [[-c[1][0], c[1][1]] as [number, number], ...c, [-c[9][0], c[9][1]] as [number, number]]
    const out: { x: number; y: number; v: number; seg: number }[] = []
    for (let j = 0; j < c.length - 1; j++) {
      const p0 = P[j], p1 = P[j + 1], p2 = P[j + 2], p3 = P[j + 3]
      const n = SUDDIVISIONI[j]
      for (let s = 0; s < n; s++) {
        const u = s / n, u2 = u * u, u3 = u2 * u
        const f = (a: number, b: number, cc: number, dd: number) => 0.5 * (2 * b + (-a + cc) * u + (2 * a - 5 * b + 4 * cc - dd) * u2 + (-a + 3 * b - 3 * cc + dd) * u3)
        out.push({ x: Math.max(0, f(p0[0], p1[0], p2[0], p3[0])), y: f(p0[1], p1[1], p2[1], p3[1]), v: (j + u) / 10, seg: j })
      }
    }
    out.push({ x: 0, y: c[10][1], v: 1, seg: 9 })
    return out
  }
  const prima = sezione(0)
  const M = prima.length // punti di mezza sezione
  const R = 2 * M - 2 // punti dell'anello intero (i due centri non si ripetono)
  const pos: number[] = [], uv: number[] = []
  const anelli: { x: number; y: number }[][] = []
  for (const t of T) {
    const s = sezione(t)
    const anello: { x: number; y: number; v: number }[] = []
    for (let i = 0; i < M; i++) anello.push(s[i]) // lato destro (x > 0), dal fondo al tetto
    for (let i = M - 2; i >= 1; i--) anello.push({ ...s[i], x: -s[i].x }) // lato sinistro, dal tetto al fondo
    for (const q of anello) { pos.push(q.x, q.y, zDi(t)); uv.push((t + 1) / 2, q.v) }
    anelli.push(anello)
  }
  const segDi = prima.map((q) => q.seg)
  const segAnello = (i: number) => (i < M ? segDi[i] : segDi[2 * M - 2 - i])
  // a quale materiale va ogni striscia tra due sezioni
  const indici: Partial<Record<Chiave, number[]>> = {}
  const zona = (t: number) => {
    const h = altezzaAbitacolo(t)
    const dt = 0.01
    const pend = Math.abs(valuta(d.tetto, t + dt) - valuta(d.tetto, t - dt)) / (2 * dt * mezzo)
    const ripido = h > 0.03 && pend > 0.85
    const montante = d.montanti.some(([a, b]) => t > a && t < b)
    const laterale = h > 0.17 && !ripido && !montante
    return { ripido, laterale }
  }
  for (let k = 0; k < NZ - 1; k++) {
    const tm = (T[k] + T[k + 1]) / 2
    const { ripido, laterale } = zona(tm)
    const cabina = altezzaAbitacolo(tm) > 0.08
    const vasca = scavo(tm) > 0.3, capote = dentro(d.capote, tm), tela = dentro(d.tela, tm), legno = dentro(d.legno, tm)
    for (let i = 0; i < R; i++) {
      const a = k * R + i, b = k * R + ((i + 1) % R), c = a + R, e = b + R
      // la striscia tra i e i+1 prende il segmento del suo punto più basso
      const sg = i < M - 1 ? segAnello(i) : segAnello((i + 1) % R)
      let m: Chiave = 'vernice'
      if (sg === 0) m = 'scuro'
      else if (legno && (sg === 2 || sg === 3)) m = 'legno'
      else if (vasca && sg >= 7) m = 'abitacolo'
      else if (capote && sg >= 6) m = 'tela'
      else if (sg === 6) m = laterale ? 'vetro' : 'vernice'
      else if (sg >= 7) m = ripido ? 'vetro' : tela && sg === 9 ? 'tela' : sg >= 8 && cabina ? 'tetto' : 'vernice'
      // l'anello gira in senso antiorario visto dal muso: così le normali vanno verso fuori
      ;(indici[m] ??= []).push(a, b, c, b, e, c)
    }
  }
  // tappi davanti e dietro (ventaglio)
  const tappo = (k: number, avanti: boolean) => {
    const base = pos.length / 3
    const an = anelli[k], z = zDi(T[k])
    let cy = 0
    for (const q of an) cy += q.y
    cy /= an.length
    pos.push(0, cy, z); uv.push(avanti ? 1 : 0, 0.5)
    const I = (indici.vernice ??= [])
    for (let i = 0; i < R; i++) {
      const a = k * R + i, b = k * R + ((i + 1) % R)
      if (avanti) I.push(base, a, b); else I.push(base, b, a)
    }
  }
  tappo(0, false); tappo(NZ - 1, true)
  const fai = (I: number[]) => {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
    g.setIndex(I)
    return g
  }
  // normali morbide calcolate su tutta la carrozzeria insieme, poi divise per materiale
  const tutta = fai(Object.values(indici).flat())
  tutta.computeVertexNormals()
  const normali = tutta.getAttribute('normal')
  const pezzi: Pezzo[] = []
  for (const [m, I] of Object.entries(indici)) {
    if (!I.length) continue
    const g = fai(I); g.setAttribute('normal', normali)
    pezzi.push({ geo: g.toNonIndexed(), mat: m as Chiave })
  }
  // per mettere i pezzi sulla superficie: larghezza e quote a un certo t
  const forma = (t: number) => {
    const c = controlli(t)
    return { w: (d.W / 2) * valuta(d.largo, t), yB: valuta(d.sotto, t), yS: valuta(d.spalla, t), h: altezzaAbitacolo(t), fianco: c[3][0], tettoY: c[10][1], wr: c[8][0] }
  }
  /** quota della superficie di sopra (cofano, tetto, baule) alla distanza x dal centro */
  const sopra = (t: number, x: number) => {
    const s = sezione(t)
    const ax = Math.abs(x)
    for (let i = s.length - 1; i > 0; i--) {
      const p = s[i], q = s[i - 1] // p più vicino al centro
      if (q.seg < 4) break
      if (ax >= p.x && ax <= q.x) return p.y + ((ax - p.x) / Math.max(1e-6, q.x - p.x)) * (q.y - p.y)
    }
    return s[s.length - 1].y
  }
  return { pezzi, forma, sopra }
}

/** Le linee delle porte, del cofano e le maniglie, disegnate in una trama che moltiplica la vernice. */
function trameDettagli(d: Disegno) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 256
  const g = c.getContext('2d')!
  g.fillStyle = '#fff'; g.fillRect(0, 0, 1024, 256)
  const X = (t: number) => ((t + 1) / 2) * 1024
  const Y = (v: number) => (1 - v) * 256 // la trama si legge capovolta (flipY)
  g.strokeStyle = 'rgba(20,20,20,0.75)'; g.lineWidth = 2.2
  const linea = (t0: number, v0: number, t1: number, v1: number) => { g.beginPath(); g.moveTo(X(t0), Y(v0)); g.lineTo(X(t1), Y(v1)); g.stroke() }
  // porte: linee verticali sul fianco (v tra 0,12 e 0,6), maniglie sotto la cintura
  for (const t of d.porte) linea(t, 0.13, t, d.vasca ? 0.68 : 0.6)
  for (let i = 0; i + 1 < d.porte.length; i++) {
    // porte normali: maniglia vicino al bordo di dietro; controvento: vicino a quello davanti
    const t = d.controvento ? d.porte[i] - 0.1 : d.porte[i + 1] + 0.05
    g.fillStyle = 'rgba(25,25,25,0.85)'; g.fillRect(X(t), Y(0.555), 16, 5)
    g.fillStyle = 'rgba(255,255,255,0.6)'; g.fillRect(X(t), Y(0.555), 16, 1.5)
    // le cerniere, dalla parte opposta
    if (d.controvento) for (const v of [0.48, 0.25]) { g.fillStyle = 'rgba(30,30,30,0.6)'; g.fillRect(X(d.porte[i + 1]) - 3, Y(v), 7, 9) }
  }
  // cofano: la linea che corre sopra il fianco (v ≈ 0,64) dal parabrezza al muso
  if (d.cofano < 0.85) {
    linea(d.cofano + 0.02, 0.645, 0.985, 0.645)
    linea(0.985, 0.645, 0.985, 1)
  }
  // baule o cofano del motore dietro
  const inizio = d.vasca ? d.vasca[0] : d.tetto[0][0]
  if (inizio > -0.9) linea(-0.985, 0.645, inizio - 0.02, 0.645)
  // fondo dei fianchi un po' più scuro (sporco di strada)
  const gr = g.createLinearGradient(0, Y(0.1), 0, Y(0.3))
  gr.addColorStop(0, 'rgba(40,36,30,0.35)'); gr.addColorStop(1, 'rgba(40,36,30,0)')
  g.fillStyle = gr; g.fillRect(0, Y(0.3), 1024, Y(0.1) - Y(0.3))
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4
  return t
}

/** Il legno dei fianchi: pannelli di mogano con la venatura, incorniciati da listelli chiari di frassino. */
function trameLegno(d: Disegno) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 256
  const g = c.getContext('2d')!
  const X = (t: number) => ((t + 1) / 2) * 1024
  const Y = (v: number) => (1 - v) * 256
  g.fillStyle = '#6b3a1f'; g.fillRect(0, 0, 1024, 256)
  // venatura: tante linee ondulate lungo l'auto
  let seme = 7
  const caso = () => ((seme = (seme * 16807) % 2147483647) / 2147483647)
  for (let i = 0; i < 160; i++) {
    const y = Y(0.2) - caso() * (Y(0.2) - Y(0.4))
    g.strokeStyle = caso() < 0.5 ? `rgba(40,18,6,${0.2 + caso() * 0.25})` : `rgba(150,90,50,${0.12 + caso() * 0.18})`
    g.lineWidth = 0.4 + caso() * 0.8
    g.beginPath()
    const f = 0.02 + caso() * 0.03, a = 0.3 + caso() * 0.9, ph = caso() * 6
    for (let x = 0; x <= 1024; x += 8) { const yy = y + Math.sin(x * f + ph) * a; if (x === 0) g.moveTo(x, yy); else g.lineTo(x, yy) }
    g.stroke()
  }
  // cornici di frassino: sopra e sotto, alle estremità, sulle porte e una a metà di ogni pannello
  g.fillStyle = '#d8b27a'
  const banda = (v0: number, v1: number) => g.fillRect(0, Y(v1), 1024, Y(v0) - Y(v1))
  banda(0.2, 0.228); banda(0.372, 0.4)
  const r = d.legno ?? [-1, 1]
  const verticali = [r[0] + 0.012, r[1] - 0.012, ...d.porte.filter((t) => t > r[0] && t < r[1])]
  const tutte = [...verticali].sort((a, b) => a - b)
  for (let i = 0; i + 1 < tutte.length; i++) if (tutte[i + 1] - tutte[i] > 0.3) verticali.push((tutte[i] + tutte[i + 1]) / 2)
  for (const t of verticali) g.fillRect(X(t) - 6, Y(0.4), 12, Y(0.2) - Y(0.4))
  // fughe scure ai bordi delle cornici
  g.strokeStyle = 'rgba(30,14,4,0.6)'; g.lineWidth = 1.5
  for (const t of verticali) { g.strokeRect(X(t) - 6, Y(0.4), 12, Y(0.2) - Y(0.4)) }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4
  return t
}

/** La tela del tetto: trama fitta e le centine che si vedono attraverso. */
function trameTela(d: Disegno) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 64
  const g = c.getContext('2d')!
  g.fillStyle = '#fff'; g.fillRect(0, 0, 512, 64)
  for (let i = 0; i < 1500; i++) { g.fillStyle = `rgba(0,0,0,${Math.random() * 0.12})`; g.fillRect(Math.random() * 512, Math.random() * 64, 2, 1) }
  const r = d.tela ?? d.capote ?? [-1, 1]
  g.fillStyle = 'rgba(0,0,0,0.28)'
  for (let t = r[0] + 0.1; t < r[1] - 0.05; t += 0.14) g.fillRect(((t + 1) / 2) * 512 - 2, 0, 4, 64)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

/** La ruota: gomma tornita con la spalla arrotondata, e il cerchio del suo tipo. */
function ruota(d: Disegno) {
  const r = d.r, w = d.gomma, rc = r * (d.cerchi === 'raggi' ? 0.7 : 0.62)
  const profilo: THREE.Vector2[] = []
  // (raggio, posizione lungo l'asse), dall'interno all'esterno
  const N = 4
  profilo.push(new THREE.Vector2(rc, -w / 2))
  for (let i = 0; i <= N; i++) {
    const a = -Math.PI / 2 + (i / N) * Math.PI
    profilo.push(new THREE.Vector2(r - 0.045 + Math.cos(a) * 0.045, Math.sin(a) * (w / 2)))
  }
  profilo.push(new THREE.Vector2(rc, w / 2))
  const gomma = new THREE.LatheGeometry(profilo, 18).rotateZ(-Math.PI / 2)
  const pezzi: Pezzo[] = [{ geo: ni(gomma), mat: 'gomma' }]
  const fuori = w / 2 - 0.02 // la faccia esterna del cerchio, verso +x (si gira per le ruote di sinistra)
  if (d.fasciaBianca) pezzi.push({ geo: ni(new THREE.RingGeometry(rc + 0.035, rc + 0.075, 20).rotateY(Math.PI / 2).translate(w / 2 + 0.003, 0, 0)), mat: 'targa' })
  const cer: THREE.BufferGeometry[] = []
  cer.push(new THREE.CylinderGeometry(rc, rc, 0.02, 18, 1, true).rotateZ(Math.PI / 2).translate(fuori - 0.05, 0, 0))
  cer.push(new THREE.TorusGeometry(rc - 0.01, 0.014, 3, 16).rotateY(Math.PI / 2).translate(fuori - 0.01, 0, 0))
  if (d.cerchi === 'raggi') {
    // ruote a raggi: tanti raggi sottili incrociati e il galletto centrale
    const n = 12
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2
      cer.push(new THREE.CylinderGeometry(0.0045, 0.0045, rc * 0.9, 3).translate(0, rc * 0.5, 0).rotateZ(i % 2 ? 0.12 : -0.12).rotateX(a).translate(fuori - 0.03 - (i % 2) * 0.02, 0, 0))
    }
    pezzi.push({ geo: mergeGeometries(cer.map(ni)), mat: 'cerchio' })
    pezzi.push({ geo: ni(new THREE.CylinderGeometry(rc * 0.18, rc * 0.24, 0.05, 8).rotateZ(Math.PI / 2).translate(fuori - 0.005, 0, 0)), mat: 'cromo' })
    for (const s of [-1, 1]) pezzi.push({ geo: ni(new THREE.BoxGeometry(0.02, 0.02, rc * 0.62).rotateX(s * 0.8).translate(fuori + 0.015, 0, 0)), mat: 'cromo' })
    return pezzi
  }
  if (d.cerchi === 'lamiera') {
    // cerchio di lamiera stampata con un gradino, mozzo piccolo e i dadi
    cer.push(new THREE.CylinderGeometry(rc * 0.62, rc * 0.7, 0.04, 16).rotateZ(Math.PI / 2).translate(fuori - 0.025, 0, 0))
    pezzi.push({ geo: mergeGeometries(cer.map(ni)), mat: 'cerchio' })
    pezzi.push({ geo: ni(new THREE.CylinderGeometry(rc * 0.2, rc * 0.24, 0.05, 10).rotateZ(Math.PI / 2).translate(fuori, 0, 0)), mat: 'scuro' })
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2
      pezzi.push({ geo: ni(new THREE.CylinderGeometry(0.012, 0.012, 0.02, 6).rotateZ(Math.PI / 2).translate(fuori + 0.003, Math.cos(a) * rc * 0.38, Math.sin(a) * rc * 0.38)), mat: 'cromo' })
    }
    return pezzi
  }
  // coppa: cerchio color crema e coprimozzo cromato bombato
  pezzi.push({ geo: mergeGeometries(cer.map(ni)), mat: 'cerchio' })
  pezzi.push({ geo: ni(new THREE.SphereGeometry(rc * 0.78, 14, 4, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.3, 1).rotateZ(-Math.PI / 2).translate(fuori - 0.035, 0, 0)), mat: 'cromo' })
  pezzi.push({ geo: ni(new THREE.CircleGeometry(rc * 0.98, 18).rotateY(Math.PI / 2).translate(fuori - 0.045, 0, 0)), mat: 'interno' })
  return pezzi
}

const sagome = new Map<Forma, Sagoma>()

function sagoma(forma: Forma): Sagoma {
  const pronta = sagome.get(forma)
  if (pronta) return pronta
  const d = DISEGNI[forma]
  const { pezzi, forma: su, sopra } = carrozzeria(d)
  const mezzo = d.L / 2
  const P = (geo: THREE.BufferGeometry, mat: Chiave) => pezzi.push({ geo: ni(geo), mat })
  const fronte = su(1), coda = su(-1)
  const zF = mezzo + 0.004, zC = -mezzo - 0.004
  const yLuce = d.fari.y ?? Math.min(fronte.yS - 0.11, fronte.yB + (fronte.yS - fronte.yB) * 0.62)

  // ---- paraurti: lama cromata che gira sui fianchi, solo gli angoli (spider), o ferro scuro (fuoristrada)
  for (const [z, f] of [[zF, fronte], [zC, coda]] as const) {
    const s = Math.sign(z)
    const larg = f.w * 2 + 0.08
    const y = f.yB + 0.03
    if (d.paraurti === 'ferro') {
      P(new RoundedBoxGeometry(larg + 0.04, 0.13, 0.12, 1, 0.02).translate(0, y + 0.02, z + s * 0.04), 'scuro')
      for (const sx of [-1, 1]) P(new THREE.BoxGeometry(0.05, 0.06, 0.1).translate(sx * f.w * 0.55, y + 0.02, z + s * 0.12), 'scuro')
    } else if (d.paraurti === 'corti') {
      for (const sx of [-1, 1]) {
        // un tubo cromato curvo che abbraccia l'angolo
        const pts = [new THREE.Vector3(sx * f.w * 0.3, y + 0.04, z + s * 0.03), new THREE.Vector3(sx * f.w * 0.85, y + 0.04, z + s * 0.025), new THREE.Vector3(sx * (f.w + 0.03), y + 0.04, z - s * 0.08), new THREE.Vector3(sx * (f.w + 0.02), y + 0.04, z - s * 0.24)]
        P(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 10, 0.03, 6, false), 'cromo')
      }
    } else {
      P(new RoundedBoxGeometry(larg, 0.07, 0.09, 1, 0.031).translate(0, y, z + s * 0.015), 'cromo')
      for (const sx of [-1, 1]) {
        P(new RoundedBoxGeometry(0.09, 0.07, 0.32, 1, 0.031).translate(sx * (larg / 2 - 0.045), y, z - s * 0.13), 'cromo')
        // rostri verticali
        P(new THREE.CylinderGeometry(0.03, 0.03, 0.16, 8).translate(sx * f.w * 0.42, y + 0.06, z + s * 0.03), 'cromo')
      }
    }
    // targa bianca, senza scritte: davanti sul paraurti, dietro sopra
    const yT = s > 0 ? y + (d.paraurti === 'corti' ? 0.05 : 0) : y + 0.14
    P(new THREE.PlaneGeometry(0.34, 0.11).rotateY(s > 0 ? 0 : Math.PI).translate(0, yT, z + s * (d.paraurti === 'ferro' ? 0.105 : s > 0 && d.paraurti === 'lama' ? 0.068 : 0.012)), 'targa')
  }

  // ---- fari: tondi, sporgenti nella loro coppa di lamiera, con la ghiera cromata; frecce sotto
  const fari: Pezzo[] = []
  const faro = (x: number, y: number, z: number, rf: number, sporge: number) => {
    if (sporge > 0.01) P(new THREE.CylinderGeometry(rf + 0.022, rf + 0.03, sporge, 14, 1, true).rotateX(Math.PI / 2).translate(x, y, z + sporge / 2 - 0.01), 'vernice')
    const zl = z + sporge
    fari.push({ geo: ni(new THREE.SphereGeometry(rf, 14, 4, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.35, 1).rotateX(Math.PI / 2).translate(x, y, zl - 0.01)), mat: 'faro' })
    P(new THREE.TorusGeometry(rf + 0.008, 0.014, 3, 16).translate(x, y, zl), 'cromo')
  }
  for (const sx of [-1, 1]) {
    const x = sx * fronte.w * d.fari.x
    if (d.fari.doppi) {
      faro(x + sx * 0.08, yLuce, zF, d.fari.r, d.fari.sporge)
      faro(x - sx * 0.1, yLuce, zF, d.fari.r * 0.85, d.fari.sporge)
    } else faro(x, yLuce, zF, d.fari.r, d.fari.sporge)
    const yf = d.griglia === 'bocca' ? yLuce - 0.1 : yLuce - d.fari.r - 0.07
    P(new THREE.BoxGeometry(0.08, 0.045, 0.03).translate(sx * fronte.w * (d.fari.doppi ? 0.8 : 0.76), yf, zF), sx > 0 ? 'frecciaS' : 'frecciaD')
  }

  // ---- fanali dietro: stop rosso, retromarcia bianca, freccia arancio
  for (const sx of [-1, 1]) {
    const xc = sx * coda.w * 0.72, yc = Math.min(coda.yS - 0.12, coda.yB + (coda.yS - coda.yB) * 0.6)
    const fr: Chiave = sx > 0 ? 'frecciaS' : 'frecciaD'
    if (d.fanali === 'gocce') {
      P(new THREE.BoxGeometry(0.1, 0.17, 0.04).translate(xc, yc, zC), 'stop')
      P(new THREE.BoxGeometry(0.1, 0.06, 0.04).translate(xc, yc - 0.13, zC), fr)
    } else if (d.fanali === 'tondi') {
      // due fanali tondi per parte con la ghiera; la freccia è quello esterno
      const xo = sx * coda.w * 0.78, xi = sx * coda.w * 0.52, rr = 0.055
      for (const [xx, m] of [[xo, fr], [xi, 'stop']] as const) {
        P(new THREE.CylinderGeometry(rr, rr, 0.04, 14).rotateX(Math.PI / 2).translate(xx, yc + 0.02, zC), m)
        P(new THREE.TorusGeometry(rr + 0.005, 0.01, 3, 12).translate(xx, yc + 0.02, zC - 0.02), 'cromo')
      }
      P(new THREE.CylinderGeometry(0.04, 0.04, 0.04, 12).rotateX(Math.PI / 2).translate(sx * coda.w * 0.65, yc - 0.1, zC), 'stop')
    } else if (d.fanali === 'alti') {
      // giardinetta: fanali stretti e alti agli spigoli del portellone
      const xa = sx * coda.w * 0.86
      P(new THREE.BoxGeometry(0.07, 0.22, 0.04).translate(xa, yc + 0.06, zC), 'stop')
      P(new THREE.BoxGeometry(0.07, 0.07, 0.04).translate(xa, yc - 0.1, zC), fr)
      P(new THREE.BoxGeometry(0.08, 0.3, 0.03).translate(xa, yc + 0.01, zC + 0.01), 'cromo')
    } else {
      // fuoristrada: tre fanalini tondi in colonna
      for (const [j, m] of [[0, 'stop'], [1, fr], [2, 'retro']] as const) P(new THREE.CylinderGeometry(0.04, 0.04, 0.04, 12).rotateX(Math.PI / 2).translate(xc, yc + 0.06 - j * 0.1, zC), m)
    }
  }
  if (d.fanali !== 'quadri') for (const sx of [-1, 1]) P(new THREE.BoxGeometry(0.06, 0.05, 0.04).translate(sx * coda.w * 0.3, coda.yB + 0.12, zC), 'retro')
  pezzi.push(...fari)

  // ---- mascherina (nessun marchio, nessun disegno di un modello vero)
  if (d.griglia === 'nessuna') {
    // motore dietro: davanti solo una costola cromata che scende al centro del cofano
    const pts: THREE.Vector3[] = []
    for (let t = d.cofano + 0.06; t <= 1.0001; t += 0.06) pts.push(new THREE.Vector3(0, sopra(t, 0) + 0.004, t * mezzo))
    pts.push(new THREE.Vector3(0, fronte.yS - 0.08, zF + 0.002))
    P(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, 0.01, 4, false), 'cromo')
  } else if (d.griglia === 'larga') {
    // mascherina larga e bassa che contiene i quattro fari, a listelli orizzontali
    const gw = fronte.w * 1.62, gh = 0.2
    P(new RoundedBoxGeometry(gw, gh, 0.03, 1, 0.02).translate(0, yLuce, zF - 0.008), 'scuro')
    P(new RoundedBoxGeometry(gw + 0.04, 0.022, 0.03, 1, 0.01).translate(0, yLuce + gh / 2, zF + 0.004), 'cromo')
    P(new RoundedBoxGeometry(gw + 0.04, 0.022, 0.03, 1, 0.01).translate(0, yLuce - gh / 2, zF + 0.004), 'cromo')
    for (let i = -2; i <= 2; i++) P(new THREE.BoxGeometry(fronte.w * 0.6, 0.01, 0.012).translate(0, yLuce + i * 0.032, zF + 0.01), 'cromo')
  } else if (d.griglia === 'ovale') {
    // presa d'aria ovale e orizzontale al centro, con la cornice cromata
    const rx = fronte.w * 0.4, ry = 0.075
    P(new THREE.CircleGeometry(1, 24).scale(rx, ry, 1).translate(0, yLuce - 0.02, zF + 0.002), 'scuro')
    P(new THREE.TorusGeometry(1, 0.016, 4, 28).scale(rx, ry, 1).translate(0, yLuce - 0.02, zF + 0.006), 'cromo')
    for (let i = -1; i <= 1; i++) P(new THREE.BoxGeometry(rx * 1.7, 0.008, 0.01).translate(0, yLuce - 0.02 + i * 0.035, zF + 0.008), 'cromo')
  } else if (d.griglia === 'bocca') {
    // spider: bocca ovale bassa con una sola traversa
    const rx = fronte.w * 0.42, ry = 0.06, yb = fronte.yB + 0.11
    P(new THREE.CircleGeometry(1, 24).scale(rx, ry, 1).translate(0, yb, zF + 0.002), 'scuro')
    P(new THREE.TorusGeometry(1, 0.014, 4, 28).scale(rx, ry, 1).translate(0, yb, zF + 0.006), 'cromo')
    P(new THREE.BoxGeometry(rx * 1.9, 0.014, 0.014).translate(0, yb, zF + 0.01), 'cromo')
  } else if (d.griglia === 'furgone') {
    P(new RoundedBoxGeometry(fronte.w * 1.2, 0.05, 0.02, 1, 0.01).translate(0, yLuce + 0.1, zF + 0.002), 'cromo')
    for (let i = 0; i < 4; i++) P(new RoundedBoxGeometry(0.5, 0.012, 0.02, 1, 0.005).translate(0, yLuce - 0.08 - i * 0.035, zF + 0.002), 'cromo')
  } else {
    // fuoristrada: griglia di barre orizzontali tra i fari
    const gw = fronte.w * 0.86
    P(new RoundedBoxGeometry(gw, 0.2, 0.03, 1, 0.01).translate(0, yLuce, zF - 0.005), 'scuro')
    for (let i = -2; i <= 2; i++) P(new THREE.BoxGeometry(gw * 0.94, 0.018, 0.02).translate(0, yLuce + i * 0.038, zF + 0.01), 'vernice')
  }

  // ---- griglie del motore dietro, sul cofano posteriore
  if (d.motoreDietro) {
    for (let i = 0; i < 6; i++) {
      const t = -0.95 + i * 0.035, t2 = t + 0.02
      const y1 = sopra(t, 0), y2 = sopra(t2, 0)
      const a = Math.atan2(y2 - y1, (t2 - t) * mezzo)
      P(new THREE.BoxGeometry(coda.w * 0.7, 0.014, 0.03).rotateX(-a).translate(0, (y1 + y2) / 2 + 0.008, ((t + t2) / 2) * mezzo), 'scuro')
    }
  }

  // ---- pinne posteriori accennate, sulla linea di cintura, con il filo cromato
  if (d.pinne) {
    const t0 = -0.45, z0 = t0 * mezzo, z1 = -mezzo + 0.02
    for (const sx of [-1, 1]) {
      const f = su(-0.8)
      const sh = new THREE.Shape()
      sh.moveTo(z0, 0); sh.lineTo(z1, 0); sh.lineTo(z1, d.pinne * 0.9)
      sh.quadraticCurveTo(z1 + 0.25, d.pinne, z0, 0)
      const g = new THREE.ExtrudeGeometry(sh, { depth: 0.04, bevelEnabled: false, curveSegments: 5 }).rotateY(-Math.PI / 2)
      const x = sx * (f.w * 0.9) + 0.02
      P(g.translate(x, f.yS - 0.02, 0), 'vernice')
      P(new THREE.BoxGeometry(0.012, 0.01, (z0 - z1) * 0.8).translate(sx * (f.w * 0.9 + 0.012), f.yS + d.pinne * 0.4, (z0 + z1) / 2 - 0.05), 'cromo')
    }
  }

  // ---- specchietti cromati alla base del parabrezza
  {
    const t = d.cofano - 0.04, f = su(t)
    for (const sx of [-1, 1]) {
      const x = sx * (f.w * 0.93 + 0.07)
      P(new THREE.CylinderGeometry(0.012, 0.012, 0.1, 5).rotateZ(Math.PI / 2).translate(sx * (f.w * 0.93 + 0.02), f.yS + 0.06, t * mezzo), 'scuro')
      P(new THREE.CylinderGeometry(0.045, 0.045, 0.03, 12).rotateX(Math.PI / 2).translate(x, f.yS + 0.09, t * mezzo), 'cromo')
    }
  }
  // tergicristalli
  {
    const t = d.cofano - 0.015, f = su(t)
    for (const sx of [-0.25, 0.3]) P(new THREE.BoxGeometry(f.w * 0.55, 0.012, 0.015).rotateZ(-0.08).translate(sx * f.w, f.yS + 0.035 + (d.vasca ? 0.03 : 0), t * mezzo + 0.01), 'scuro')
  }

  // ---- fondo scuro, scarico e passaruota interni
  {
    const m = su(0)
    P(new THREE.BoxGeometry(m.w * 1.7, 0.06, d.L * 0.86).translate(0, m.yB + 0.02, 0), 'scuro')
    P(new THREE.CylinderGeometry(0.03, 0.03, 0.22, 8).rotateX(Math.PI / 2).translate(coda.w * 0.45, coda.yB + 0.02, -mezzo + 0.04), 'cromo')
  }
  for (const ta of d.assi) for (const sx of [-1, 1]) {
    const f = su(ta)
    P(new THREE.CylinderGeometry(d.r + 0.07, d.r + 0.07, 0.3, 12, 1, true, 0, Math.PI).rotateZ(Math.PI / 2).translate(sx * (f.w - 0.2), d.r, ta * mezzo), 'scuro')
  }

  // ---- modanatura cromata sui fianchi (tutte tranne fuoristrada e giardinetta, che ha il legno)
  if (d.paraurti !== 'ferro' && !d.legno) {
    const q = d.pinne ? 0.68 : d.griglia === 'furgone' ? 0.5 : 0.62
    for (const sx of [-1, 1]) {
      const pts: THREE.Vector3[] = []
      for (let t = -0.88; t <= 0.88; t += 0.08) { const f = su(t); pts.push(new THREE.Vector3(sx * (f.fianco + 0.014), f.yB + (f.yS - f.yB) * q, t * mezzo)) }
      P(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 20, 0.008, 3, false), 'cromo')
    }
  }

  // ---- tetto in tela: il rotolo arrotolato in fondo all'apertura
  if (d.tela) {
    const t = d.tela[0] + 0.03, f = su(t)
    P(new THREE.CylinderGeometry(0.045, 0.045, f.wr * 1.25, 10).rotateZ(Math.PI / 2).translate(0, sopra(t, 0) + 0.025, t * mezzo), 'tela')
  }

  // ---- portapacchi con la valigia di cuoio legata
  if (d.portapacchi) {
    const ts = [-0.82, -0.5, -0.18, 0.08]
    const xb = su(-0.3).wr * 0.78
    const yT = (t: number) => sopra(t, xb) + 0.07
    for (const sx of [-1, 1]) {
      const pts = ts.map((t) => new THREE.Vector3(sx * xb, yT(t), t * mezzo))
      P(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 10, 0.014, 4, false), 'cromo')
      for (const t of [ts[0], ts[3]]) P(new THREE.CylinderGeometry(0.012, 0.012, 0.08, 5).translate(sx * xb, yT(t) - 0.04, t * mezzo), 'cromo')
    }
    for (const t of [-0.7, -0.35, 0]) P(new THREE.CylinderGeometry(0.011, 0.011, xb * 2, 5).rotateZ(Math.PI / 2).translate(0, yT(t), t * mezzo), 'cromo')
    const yv = yT(-0.35) + 0.12
    P(new RoundedBoxGeometry(xb * 1.5, 0.22, 0.55, 1, 0.04).rotateY(0.06).translate(-0.04, yv, -0.4 * mezzo), 'cuoio')
    P(new RoundedBoxGeometry(xb * 0.9, 0.16, 0.36, 1, 0.03).rotateY(-0.12).translate(0.08, yv + 0.19, -0.42 * mezzo), 'tela')
    for (const dz of [-0.14, 0.14]) P(new THREE.BoxGeometry(xb * 1.54, 0.232, 0.035).rotateY(0.06).translate(-0.04, yv, -0.4 * mezzo + dz), 'scuro')
  }

  // ---- spider: parabrezza basso col telaio cromato, sedili, volante, capote ripiegata, pilota col casco
  if (d.vasca) {
    const t0 = d.vasca[1] - 0.005, f = su(t0), z0 = t0 * mezzo
    const lw = f.w * 1.72, hw = 0.28, tilt = -0.55
    const vetro = new THREE.PlaneGeometry(lw, hw).translate(0, hw / 2, 0).rotateX(tilt).translate(0, f.yS + 0.06, z0)
    P(vetro, 'cristallo')
    const bordo = (g: THREE.BufferGeometry) => P(g.rotateX(tilt).translate(0, f.yS + 0.06, z0), 'cromo')
    bordo(new THREE.BoxGeometry(lw + 0.03, 0.022, 0.025).translate(0, hw, 0))
    for (const sx of [-1, 1]) bordo(new THREE.BoxGeometry(0.022, hw + 0.04, 0.025).translate(sx * lw / 2, hw / 2 - 0.02, 0))
    const fondo = valuta(d.sotto, -0.2) + 0.2
    const zs = -0.24 * mezzo
    for (const sx of [-1, 1]) {
      const x = sx * 0.27
      P(new THREE.BoxGeometry(0.4, 0.11, 0.42).translate(x, fondo + 0.07, zs), 'sedile')
      P(new RoundedBoxGeometry(0.4, 0.44, 0.1, 1, 0.04).rotateX(-0.22).translate(x, fondo + 0.3, zs - 0.24), 'sedile')
    }
    // volante a tre razze davanti al pilota (guida a sinistra: x > 0)
    const xv = 0.27, yv = f.yS + 0.04, zv = z0 - 0.3
    P(new THREE.TorusGeometry(0.15, 0.012, 5, 20).rotateX(-0.5).translate(xv, yv, zv), 'scuro')
    P(new THREE.CylinderGeometry(0.014, 0.014, 0.3, 5).rotateX(Math.PI / 2 - 0.5).translate(xv, yv - 0.03, zv + 0.15), 'cromo')
    // il pilota: busto, braccia, testa col casco di cuoio e la sciarpa
    const zp = zs - 0.1
    P(new RoundedBoxGeometry(0.34, 0.42, 0.24, 1, 0.08).translate(xv, fondo + 0.36, zp), 'cuoio')
    for (const s of [-1, 1]) {
      const a = new THREE.Vector3(xv + s * 0.15, fondo + 0.5, zp), b = new THREE.Vector3(xv + s * 0.12, yv, zv - 0.03)
      const m = new THREE.CylinderGeometry(0.04, 0.035, a.distanceTo(b), 6)
      m.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()))
      P(m.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2), 'cuoio')
    }
    P(new THREE.CylinderGeometry(0.075, 0.09, 0.07, 10).translate(xv, fondo + 0.6, zp + 0.01), 'stop')
    P(new THREE.SphereGeometry(0.105, 10, 6).translate(xv, fondo + 0.73, zp + 0.02), 'pelle')
    P(new THREE.SphereGeometry(0.115, 10, 4, 0, Math.PI * 2, 0, Math.PI * 0.55).translate(xv, fondo + 0.745, zp + 0.01), 'cuoio')
    for (const s of [-1, 1]) P(new THREE.TorusGeometry(0.028, 0.008, 4, 10).translate(xv + s * 0.042, fondo + 0.76, zp + 0.12), 'cromo')
    // capote ripiegata dietro i sedili
    const tc = d.vasca[0] + 0.02, fc = su(tc)
    P(new THREE.CapsuleGeometry(0.075, fc.w * 1.3, 3, 10).rotateZ(Math.PI / 2).scale(1, 0.8, 1).translate(0, fc.yS + 0.06, tc * mezzo), 'tela')
  }

  // ---- fuoristrada: parafanghi neri, ruota di scorta sul portellone, tanica
  if (d.paraurti === 'ferro') {
    for (const ta of d.assi) for (const sx of [-1, 1]) {
      const f = su(ta)
      P(new THREE.TorusGeometry(d.r + 0.09, 0.045, 4, 12, Math.PI).scale(1, 1, 1.6).rotateY(Math.PI / 2).translate(sx * (f.w + 0.015), d.r, ta * mezzo), 'scuro')
    }
    const rs = ruota(d)
    for (const p of rs) P(p.geo.clone().rotateY(Math.PI / 2).translate(0, coda.yB + (coda.yS - coda.yB) * 0.55 + 0.1, -mezzo - d.gomma / 2 - 0.02), p.mat)
    // tanica sul fianco dietro
    const ft = su(-0.82)
    P(new RoundedBoxGeometry(0.1, 0.3, 0.22, 1, 0.02).translate(ft.w + 0.06, ft.yS - 0.08, -0.82 * mezzo), 'vernice')
  }

  // unisce i pezzi con lo stesso materiale: poche chiamate di disegno per auto
  const perMat = new Map<Chiave, THREE.BufferGeometry[]>()
  for (const p of pezzi) {
    const g = ni(p.geo)
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') g.deleteAttribute(k)
    if (!g.getAttribute('normal')) g.computeVertexNormals()
    if (!g.getAttribute('uv')) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.getAttribute('position').count * 2), 2))
    perMat.set(p.mat, [...(perMat.get(p.mat) ?? []), g])
  }
  const uniti = [...perMat].map(([mat, gs]) => ({ geo: mergeGeometries(gs) as THREE.BufferGeometry, mat }))
  const s: Sagoma = { pezzi: uniti, ruota: ruota(d), mats: materialiSagoma(d), dettagli: trameDettagli(d), d }
  sagome.set(forma, s)
  return s
}

// ---------------------------------------------------------------- materiali e montaggio

let comuni: Partial<Record<Chiave, THREE.Material>> | null = null
/** I materiali che non cambiano da un'auto all'altra: uno solo per tutte. */
function materialiComuni() {
  comuni ??= {
    vetro: new THREE.MeshPhysicalMaterial({ color: '#0a0f13', roughness: 0.03, metalness: 0.2, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 1.6 }),
    cromo: new THREE.MeshStandardMaterial({ color: '#f2f2f2', roughness: 0.1, metalness: 1, envMapIntensity: 1.3 }),
    scuro: new THREE.MeshStandardMaterial({ color: '#17181a', roughness: 0.7, side: THREE.DoubleSide }),
    gomma: new THREE.MeshStandardMaterial({ color: '#141414', roughness: 0.92 }),
    faro: new THREE.MeshPhysicalMaterial({ color: '#fffaf0', emissive: '#fff0d0', emissiveIntensity: 0.3, roughness: 0.05, clearcoat: 1 }),
    targa: new THREE.MeshStandardMaterial({ color: '#f4f4ef', roughness: 0.5 }),
    interno: new THREE.MeshStandardMaterial({ color: '#e8e0cc', roughness: 0.4, metalness: 0.2 }),
    abitacolo: new THREE.MeshStandardMaterial({ color: '#3a2520', roughness: 0.8, side: THREE.DoubleSide }),
    sedile: new THREE.MeshStandardMaterial({ color: '#8c3a2a', roughness: 0.55 }),
    cristallo: new THREE.MeshPhysicalMaterial({ color: '#cfe3ea', roughness: 0.02, transparent: true, opacity: 0.28, depthWrite: false, side: THREE.DoubleSide }),
    pelle: new THREE.MeshStandardMaterial({ color: '#e0b393', roughness: 0.7 }),
    cuoio: new THREE.MeshStandardMaterial({ color: '#6e4426', roughness: 0.6 }),
  }
  return comuni
}

/** I materiali propri di una forma (cerchi, tela, legno, tetto chiaro). */
function materialiSagoma(d: Disegno): Partial<Record<Chiave, THREE.Material>> {
  const m: Partial<Record<Chiave, THREE.Material>> = {
    cerchio: new THREE.MeshStandardMaterial(d.cerchi === 'raggi'
      ? { color: d.coloreCerchio, roughness: 0.2, metalness: 0.9 }
      : { color: d.coloreCerchio, roughness: 0.35, metalness: d.cerchi === 'lamiera' ? 0.1 : 0.3 }),
    tela: new THREE.MeshStandardMaterial({ color: d.coloreTela ?? '#3a3833', roughness: 0.95, map: d.tela || d.capote ? trameTela(d) : null }),
  }
  if (d.tettoChiaro) m.tetto = new THREE.MeshPhysicalMaterial({ color: '#ece4cf', roughness: 0.4, clearcoat: 1, clearcoatRoughness: 0.08 })
  if (d.legno) m.legno = new THREE.MeshPhysicalMaterial({ map: trameLegno(d), roughness: 0.45, clearcoat: 0.8, clearcoatRoughness: 0.2 })
  return m
}

function tondoNumero(n: number, colore: string) {
  const c = document.createElement('canvas'); c.width = c.height = 128
  const g = c.getContext('2d')!
  g.fillStyle = '#f6f1e3'; g.beginPath(); g.arc(64, 64, 60, 0, Math.PI * 2); g.fill()
  g.lineWidth = 6; g.strokeStyle = colore; g.stroke()
  g.fillStyle = '#1b1b1b'; g.font = 'bold 76px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'
  g.fillText(String(n), 64, 70)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace
  return t
}

let ombraTrama: THREE.Texture | null = null
/** Ombra morbida sotto l'auto: la tiene «appoggiata» anche senza ombre in tempo reale. */
function trameOmbra() {
  if (ombraTrama) return ombraTrama
  const c = document.createElement('canvas'); c.width = c.height = 64
  const g = c.getContext('2d')!
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 31)
  gr.addColorStop(0, 'rgba(0,0,0,0.8)'); gr.addColorStop(0.6, 'rgba(0,0,0,0.6)'); gr.addColorStop(1, 'rgba(0,0,0,0)')
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64)
  ombraTrama = new THREE.CanvasTexture(c)
  return ombraTrama
}

/** Quanti triangoli ha un'auto di questa forma (per tenerle leggere). */
export function triangoliForma(forma: Forma) {
  const S = sagoma(forma)
  let n = 0
  for (const p of S.pezzi) n += p.geo.getAttribute('position').count / 3
  for (const p of S.ruota) n += (4 * p.geo.getAttribute('position').count) / 3
  return Math.round(n)
}

/** tetto: colore del tetto per un bicolore (se manca, quello della forma o la vernice) */
export function creaAuto(colore = COLORI_AUTO.rosso, numero = 7, trasparente = false, forma: Forma = 'tonda', tetto?: string): ModelloAuto {
  if (!formaValida(forma)) forma = 'tonda'
  const S = sagoma(forma), d = S.d
  const gruppo = new THREE.Group()
  const scocca = new THREE.Group()
  gruppo.add(scocca)

  const carrozzeria = new THREE.MeshPhysicalMaterial({
    color: colore, map: S.dettagli, roughness: 0.38, metalness: 0.05, clearcoat: 1, clearcoatRoughness: 0.1, envMapIntensity: 1.1,
  })
  // le luci sono di ogni auto: si accendono da sole (stop, retromarcia, frecce)
  const stop = new THREE.MeshStandardMaterial({ color: '#4a0606', emissive: '#ff1a0e', emissiveIntensity: 0.35, roughness: 0.25 })
  const retro = new THREE.MeshStandardMaterial({ color: '#d8d8d8', emissive: '#ffffff', emissiveIntensity: 0, roughness: 0.2 })
  const frecce: [THREE.MeshStandardMaterial, THREE.MeshStandardMaterial] = [0, 1].map(() =>
    new THREE.MeshStandardMaterial({ color: '#8a4a08', emissive: '#ff9a1a', emissiveIntensity: 0, roughness: 0.25 })) as [THREE.MeshStandardMaterial, THREE.MeshStandardMaterial]
  const mats: Partial<Record<Chiave, THREE.Material>> = {
    ...materialiComuni(), ...S.mats,
    vernice: carrozzeria, stop, retro, frecciaS: frecce[0], frecciaD: frecce[1],
  }
  if (tetto) mats.tetto = new THREE.MeshPhysicalMaterial({ color: tetto, roughness: 0.4, clearcoat: 1, clearcoatRoughness: 0.08 })
  mats.tetto ??= carrozzeria
  const aspetto: Aspetto = {
    sporco: { value: 0 }, ammacchi: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(0, -9, 0, 0)) }, prossimo: 0,
    molla: { y: 0, v: 0, yPrec: 0, vyPrec: 0, nuova: true },
    frequenza: forma === 'fuoristrada' || forma === 'furgoncino' ? 1.25 : forma === 'spiderina' ? 2.0 : 1.6,
    d: { W: d.W, L: d.L, quota: (valuta(d.sotto, 0) + valuta(d.spalla, 0)) / 2 },
  }
  if (!trasparente) vissuta(carrozzeria, aspetto)
  const fari: THREE.Mesh[] = []
  for (const p of S.pezzi) {
    const m = new THREE.Mesh(p.geo, mats[p.mat])
    m.castShadow = !trasparente && p.mat !== 'faro' && p.mat !== 'targa' && p.mat !== 'cristallo'
    if (p.mat === 'faro') fari.push(m)
    if (p.mat === 'cristallo') m.renderOrder = 2
    scocca.add(m)
  }

  // tondo con il numero di gara sulle portiere
  if (numero > 0) {
    const tondo = new THREE.MeshStandardMaterial({ map: tondoNumero(numero, '#1b1b1b'), roughness: 0.45, polygonOffset: true, polygonOffsetFactor: -2 })
    const c = carrozzeriaSu(d, d.numero)
    const rr = Math.min(0.2, (c.yS - c.yB) * 0.36)
    for (const sx of [-1, 1]) {
      const p = new THREE.Mesh(new THREE.CircleGeometry(rr, 28), tondo)
      p.position.set(sx * (c.fianco + 0.006), c.yB + (c.yS - c.yB) * 0.5, d.numero * d.L / 2)
      p.rotation.y = (sx * Math.PI) / 2
      scocca.add(p)
    }
  }

  // ruote: il perno sterza, la ruota dentro gira
  const ruote: THREE.Object3D[] = [], anteriori: THREE.Object3D[] = []
  for (const ta of d.assi) for (const sx of [-1, 1]) {
    const perno = new THREE.Group(); perno.position.set(sx * d.carreggiata, d.r, ta * d.L / 2)
    const r = new THREE.Group()
    for (const p of S.ruota) {
      const m = new THREE.Mesh(p.geo, mats[p.mat]); m.castShadow = !trasparente && p.mat === 'gomma'
      r.add(m)
    }
    if (sx < 0) r.scale.x = -1 // la faccia del cerchio verso fuori anche a sinistra
    perno.add(r); gruppo.add(perno)
    ruote.push(r)
    if (ta > 0) anteriori.push(perno)
  }

  // ombra di contatto
  if (!trasparente) {
    const o = new THREE.Mesh(new THREE.PlaneGeometry(d.W * 1.2, d.L * 1.12).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ map: trameOmbra(), transparent: true, depthWrite: false, opacity: 0.8, color: '#000', polygonOffset: true, polygonOffsetFactor: -4 }))
    o.position.y = 0.035; o.renderOrder = 1
    gruppo.add(o)
  }

  if (trasparente) {
    gruppo.traverse((o) => {
      const mesh = o as THREE.Mesh
      if (!mesh.isMesh) return
      const mat = (mesh.material as THREE.Material).clone()
      mat.transparent = true; mat.opacity = 0.35; mat.depthWrite = false
      mesh.material = mat
    })
  }
  const zR = d.assi[0] * d.L / 2
  return {
    gruppo, scocca, ruote, anteriori, fari, stop, retro, frecce, carrozzeria,
    dietro: { z: zR, x: d.carreggiata },
    scarico: new THREE.Vector3((d.W / 2) * 0.9 * 0.45, valuta(d.sotto, -1) + 0.02, -d.L / 2 - 0.1),
    raggio: d.r,
    aspetto,
  }
}

/** Polvere e bozzi dentro lo shader della vernice: la polvere si posa soprattutto in basso e opacizza il
 *  trasparente; i bozzi spingono dentro la lamiera e la graffiano. Stesso codice per tutte le auto, quindi
 *  un solo programma; i valori sono di ogni auto. */
function vissuta(m: THREE.MeshPhysicalMaterial, a: Aspetto) {
  m.onBeforeCompile = (sh) => {
    sh.uniforms.sporco = a.sporco
    sh.uniforms.ammacchi = a.ammacchi
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nuniform vec4 ammacchi[4];\nvarying float vBozzo;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vBozzo = 0.0;
        for (int i = 0; i < 4; i++) {
          vec3 dd = position - ammacchi[i].xyz;
          float k = exp(-dot(dd, dd) * 14.0) * ammacchi[i].w;
          transformed -= objectNormal * k;
          vBozzo += k;
        }`)
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float sporco;\nvarying float vBozzo;')
      .replace('#include <map_fragment>', `#include <map_fragment>
        float basso = 1.0 - smoothstep(0.1, 0.3 + 0.3 * sporco, vMapUv.y);
        float chiazze = 0.8 + 0.2 * sin(vMapUv.x * 23.0 + sin(vMapUv.y * 17.0) * 3.0) * sin(vMapUv.y * 11.0);
        float polvere = clamp(sporco * (0.1 + 0.95 * basso) * chiazze, 0.0, 0.85);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.6, 0.53, 0.43), polvere * 0.9);
        float graffio = clamp(vBozzo * 35.0, 0.0, 1.0);
        float righe = 0.5 + 0.5 * sin(vMapUv.x * 420.0 + vMapUv.y * 60.0);
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.2, 0.19, 0.18), vec3(0.64, 0.63, 0.6), righe * righe), graffio * 0.75);`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, 0.9, max(polvere, graffio));`)
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
        #ifdef USE_CLEARCOAT
          material.clearcoat *= 1.0 - max(polvere, graffio);
        #endif`)
  }
}

/** Un passo di vita dell'auto (lo chiama la gara a ogni passo di fisica): la polvere cresce con la
 *  strada fatta e con le sgommate, gli urti contro le transenne lasciano un bozzo, la scocca molleggia
 *  sulle gobbe e sui cambi di pendenza. Niente numeri casuali: si rigioca uguale. */
export function vivi(m: ModelloAuto, a: Auto, dt: number) {
  const s = m.aspetto, v = a.velocità
  s.sporco.value = Math.min(1, s.sporco.value + dt * (v * 0.00028 + a.slittamento * 0.012))
  const u = a.urto
  if (u && u.forza > 0.12) {
    const dx = u.x - a.x, dz = u.z - a.z, sn = Math.sin(a.θ), cs = Math.cos(a.θ)
    const lz = THREE.MathUtils.clamp(dx * sn + dz * cs, -s.d.L / 2 + 0.2, s.d.L / 2 - 0.2)
    const lx = Math.sign(dx * cs - dz * sn || 1) * s.d.W / 2 // sul fianco che ha toccato
    // un bozzo vicino a uno già fatto lo approfondisce, se no se ne fa uno nuovo
    const vicino = s.ammacchi.value.find((b) => Math.hypot(b.x - lx, b.z - lz) < 0.3)
    const b = vicino ?? s.ammacchi.value[s.prossimo++ % 4]
    if (!vicino) b.set(lx, s.d.quota, lz, 0)
    b.w = Math.min(0.045, b.w + u.forza * 0.03)
    s.sporco.value = Math.min(1, s.sporco.value + u.forza * 0.04)
    s.molla.v += u.forza * 0.6
  }
  // molleggio: una molla smorzata spinta dall'accelerazione verticale della strada
  const ml = s.molla
  if (ml.nuova) { ml.yPrec = a.y; ml.vyPrec = 0; ml.nuova = false }
  const vy = (a.y - ml.yPrec) / dt
  const acc = THREE.MathUtils.clamp((vy - ml.vyPrec) / dt, -40, 40)
  ml.yPrec = a.y; ml.vyPrec = vy
  const w = 2 * Math.PI * s.frequenza
  ml.v += (-w * w * ml.y - 2 * 0.32 * w * ml.v - acc * 0.9) * dt
  ml.y = THREE.MathUtils.clamp(ml.y + ml.v * dt, -0.07, 0.05)
  m.scocca.position.y = ml.y
}

/** Auto come uscita dal garage: per una corsa nuova. */
export function pulisci(m: ModelloAuto) {
  const s = m.aspetto
  s.sporco.value = 0
  for (const b of s.ammacchi.value) b.set(0, -9, 0, 0)
  s.prossimo = 0
  Object.assign(s.molla, { y: 0, v: 0, nuova: true })
  m.scocca.position.y = 0
}

function carrozzeriaSu(d: Disegno, t: number) {
  const w = (d.W / 2) * valuta(d.largo, t)
  return { w, yB: valuta(d.sotto, t), yS: valuta(d.spalla, t), fianco: w * d.pancia }
}
