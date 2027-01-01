// Risparmio batteria sui telefoni. Si accende da solo con la batteria sotto il 20% e il telefono non in carica (dove il
// browser lo dice: Chrome su Android; Safari no) o con il risparmio dati del sistema; si può anche scegliere sempre sì o sempre no.
// Quando è acceso la grafica parte dal gradino più leggero e si disegna a 30 fotogrammi al secondo invece di 60.
// A parte questo, sul telefono il menu e la presentazione vanno sempre a 30: sono immagini quasi ferme e così il telefono scalda meno.

import { telefono } from './comandi'
import { memoria } from './memoria'
import { minima } from './minima'

type Batteria = { level: number; charging: boolean; addEventListener(t: string, f: () => void): void }
let scarica = false
const ascolta: (() => void)[] = []

try {
  const n = navigator as Navigator & { getBattery?: () => Promise<Batteria> }
  void n.getBattery?.().then((b) => {
    const leggi = () => { const prima = scarica; scarica = b.level <= 0.2 && !b.charging; if (prima !== scarica) ascolta.forEach((f) => f()) }
    leggi(); b.addEventListener('levelchange', leggi); b.addEventListener('chargingchange', leggi)
  }).catch(() => {})
} catch { /* niente batteria da leggere */ }

/** '' = automatico, '1' = sempre, '0' = mai. */
export const sceltaRisparmio = () => memoria.leggi('giro.risparmio') ?? ''

/** Il risparmio è acceso adesso? Solo sui telefoni. */
export function risparmio(): boolean {
  if (!telefono()) return false
  const s = sceltaRisparmio()
  if (s === '1') return true
  if (s === '0') return false
  return scarica || !!(navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData
}
/** Perché è acceso (per l'avviso), o null. */
export const motivoRisparmio = () => !risparmio() ? null : sceltaRisparmio() === '1' ? 'Risparmio batteria' : scarica ? 'Batteria scarica: risparmio acceso' : 'Risparmio dati: grafica leggera'

/** Quando la batteria passa sotto o sopra la soglia. */
export const quandoCambiaBatteria = (f: () => void) => { ascolta.push(f) }

/** In corsa il telefono non ce la fa a 60 e non c'è più niente da togliere: 30 fissi, più lisci di 40 che ballano. */
let trenta = false
export function limitaA30(v: boolean) { trenta = v }
export const aTrenta = () => trenta

/** Fotogrammi al secondo massimi adesso (0 = nessun limite). */
export function tettoFotogrammi(inGara: boolean): number {
  if ((minima || trenta) && inGara) return 30 // la grafica minima: 30 fissi, anche fuori dai telefoni se scelta a mano
  if (!telefono()) return 0
  if (!inGara) return 30
  return risparmio() ? 30 : 0
}
