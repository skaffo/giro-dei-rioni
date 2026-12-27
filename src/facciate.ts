// Le facciate vere delle case: un atlante di foto per tappa, ritagliate da Mapillary,
// e i colori degli intonaci visti nelle foto (scripts/facciate-mapillary.py;
// foto © i loro autori, CC BY-SA 4.0).

import * as THREE from 'three'
import type { Facciate } from './scena'

interface Indice {
  atlante: string
  muri: Facciate['muri']
  colori?: Facciate['colori']
  autori: { autore: string; foto: string[] }[]
}

let indice: Promise<Record<string, Indice>> | null = null
const leggi = (): Promise<Record<string, Indice>> =>
  (indice ??= fetch('./piste/facciate.json').then((r) => (r.ok ? r.json() : {})).catch(() => ({})))

export async function caricaFacciate(tappa: string): Promise<Facciate | null> {
  const voce = (await leggi())[tappa]
  if (!voce) return null
  // senza l'atlante le case restano con l'intonaco disegnato, ma con i colori veri
  const trama = await new THREE.TextureLoader().loadAsync(`./piste/${voce.atlante}`).catch(() => null)
  return { trama, muri: voce.muri, colori: voce.colori ?? [] }
}

/** Gli autori delle foto di una tappa, per i crediti. */
export async function autoriFacciate(tappa: string): Promise<string[]> {
  return ((await leggi())[tappa]?.autori ?? []).map((a) => a.autore).filter(Boolean)
}

/** La foto a 360° dell'arrivo (scripts/cielo-mapillary.py), per riflessi e sfondo del menu. */
export async function caricaPanorama(tappa: string): Promise<{ trama: THREE.Texture; autore: string } | null> {
  try {
    const voce = (await (await fetch('./piste/cielo.json')).json())[tappa]
    if (!voce) return null
    return { trama: await new THREE.TextureLoader().loadAsync(`./piste/${voce.file}`), autore: voce.autore }
  } catch {
    return null
  }
}
