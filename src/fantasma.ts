// Il fantasma: la corsa migliore registrata (posizione e direzione ogni due passi di fisica),
// salvata nel telefono o nel computer di chi gioca.

import { memoria } from './memoria'

export interface Registrazione { tempo: number; passi: number; dati: number[] }

const chiave = (id: string) => `giro.fantasma2.${id}` // «2»: dal nuovo traguardo i tempi vecchi non si confrontano più

export class Registratore {
  private dati: number[] = []
  passi = 0
  registra(x: number, y: number, z: number, θ: number) {
    if (this.passi++ % 2 === 0) this.dati.push(Math.round(x * 100) / 100, Math.round(y * 100) / 100, Math.round(z * 100) / 100, Math.round(θ * 1000) / 1000)
  }
  chiudi(tempo: number): Registrazione { return { tempo, passi: this.passi, dati: this.dati } }
}

export function leggiFantasma(id: string): Registrazione | null {
  try { return JSON.parse(memoria.leggi(chiave(id)) || 'null') } catch { return null }
}

export function salvaFantasma(id: string, r: Registrazione) {
  try { memoria.scrivi(chiave(id), JSON.stringify(r)) } catch { /* spazio finito: pazienza */ }
}

/** Posizione del fantasma al passo `passo` (interpolata). */
export function posaFantasma(r: Registrazione, passo: number) {
  const n = r.dati.length / 4
  const f = Math.min(n - 1.001, passo / 2)
  if (f < 0) return null
  const i = Math.floor(f), t = f - i
  const a = i * 4, b = Math.min(n - 1, i + 1) * 4, d = r.dati
  let dθ = d[b + 3] - d[a + 3]
  while (dθ > Math.PI) dθ -= 2 * Math.PI
  while (dθ < -Math.PI) dθ += 2 * Math.PI
  return { x: d[a] + (d[b] - d[a]) * t, y: d[a + 1] + (d[b + 1] - d[a + 1]) * t, z: d[a + 2] + (d[b + 2] - d[a + 2]) * t, θ: d[a + 3] + dθ * t }
}
