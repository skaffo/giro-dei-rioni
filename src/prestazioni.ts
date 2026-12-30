// L'indice di prestazione di ogni auto, come nei giochi di corse: un numero solo che dice quanto va forte su una strada
// tipo di Lecco, e la classe che ne viene (D, C, B, A, S). Non si sceglie a mano: si fa correre ogni auto, con la
// sua fisica (fisica.ts: spinta, potenza, aria, aderenza, freni), su un giro tipo di rettilinei e curve strette e larghe
// come quelle delle tappe, e si guarda il tempo. In gara gli avversari prendono auto della stessa classe e di indice
// vicino (pilota.ts): con un'auto lenta si corre contro auto lente, con una velocissima contro quelle come lei.

import { FORME, type Forma } from './auto-dati'
import { caratteristicheDi } from './fisica'

/** Il giro tipo: [metri di rettilineo prima, raggio della curva] (una tappa di città ha soprattutto curve da 12–40 m). */
const GIRO: [number, number][] = [[90, 14], [160, 28], [60, 11], [240, 45], [120, 20], [320, 70], [80, 16], [200, 35], [140, 24], [420, 110]]
const G = 9.81

/** Il tempo sul giro tipo, in secondi: si accelera dall'uscita di una curva, si frena per entrare nella successiva. */
function tempoGiro(f: Forma): number {
  const c = caratteristicheDi(f), m = c.massa, μ = c.aderenza
  const vc = (r: number) => Math.sqrt(μ * G * r * 0.92) // la velocità che la curva regge
  let t = 0
  for (let i = 0; i < GIRO.length; i++) {
    const [L, r] = GIRO[i], v0 = vc(GIRO[(i + GIRO.length - 1) % GIRO.length][1]), v1 = vc(r)
    // avanti a passi di mezzo metro: si accelera finché lo spazio per frenare fino a v1 è quello che resta
    let v = v0, s = 0
    const passo = 0.5
    while (s < L) {
      const frena = (v * v - v1 * v1) / (2 * μ * G * 0.9)
      if (v > v1 && frena >= L - s) { const vm = (v + v1) / 2; t += (L - s) / Math.max(vm, 1); s = L; break }
      const F = Math.min(c.spintaMax, c.potenza / Math.max(v, 1)) - c.resistenzaAria * v * v - 14 * v
      const a = Math.min(F / m, μ * G)
      const vn = Math.sqrt(Math.max(0.01, v * v + 2 * a * passo))
      t += passo / ((v + vn) / 2); v = vn; s += passo
    }
    // la curva: un quarto di giro alla sua velocità
    t += (Math.PI / 2) * r / v1
  }
  return t
}

const TEMPI = Object.fromEntries(FORME.map((f) => [f, tempoGiro(f)])) as Record<Forma, number>
const RIF = Math.min(...Object.values(TEMPI))
/** L'indice: 999 la più veloce, e scende di venti punti ogni 1% di tempo in più. */
export const INDICE = Object.fromEntries(FORME.map((f) => [f, Math.round(999 - (TEMPI[f] / RIF - 1) * 2000)])) as Record<Forma, number>

export type Classe = 'S' | 'A' | 'B' | 'C' | 'D'
const SOGLIE: [Classe, number][] = [['S', 900], ['A', 820], ['B', 780], ['C', 700], ['D', -Infinity]]
export const classeDi = (f: Forma): Classe => SOGLIE.find(([, s]) => INDICE[f] >= s)![0]
export const COLORE_CLASSE: Record<Classe, string> = { S: '#b04cff', A: '#e6002e', B: '#ff8a00', C: '#1f9bff', D: '#3cb44b' }
/** La targhetta col numero: «B 781». */
export const targhetta = (f: Forma) => `<span class="indice c-${classeDi(f)}" title="Indice di prestazione"><b>${classeDi(f)}</b>${INDICE[f]}</span>`

/** Le auto con cui ha senso correre: stessa classe e indice vicino, dalla più simile. */
export function pari(f: Forma, quante = 12): Forma[] {
  const k = classeDi(f), io = INDICE[f]
  return FORME.filter((x) => x !== f).sort((a, b) => (classeDi(a) === k ? 0 : 1) - (classeDi(b) === k ? 0 : 1) || Math.abs(INDICE[a] - io) - Math.abs(INDICE[b] - io)).slice(0, quante)
}

/** I numeri da scheda tecnica, dalla stessa fisica del gioco: velocità massima (km/h), 0–100 (s), tenuta in curva (g). */
export function schedaTecnica(f: Forma) {
  const c = caratteristicheDi(f), m = c.massa, μ = c.aderenza
  const F = (v: number) => Math.min(c.spintaMax, c.potenza / Math.max(v, 1)) - c.resistenzaAria * v * v - 14 * v
  let lo = 1, hi = 150
  for (let i = 0; i < 50; i++) { const mid = (lo + hi) / 2; if (F(mid) > 0) lo = mid; else hi = mid }
  let v = 0, t = 0
  const cento = 100 / 3.6
  while (v < cento && t < 60) { v += Math.min(F(v) / m, μ * G) * 0.01; t += 0.01 }
  return { vmax: Math.round(lo * 3.6), zeroCento: v >= cento ? t : null, tenuta: μ * 0.92 }
}
