// Le facciate vere delle case: un atlante di foto per tappa, ritagliate da Mapillary
// (scripts/facciate-mapillary.py; foto © i loro autori, CC BY-SA 4.0).

import * as THREE from 'three'
import type { Facciate } from './scena'

interface Indice { atlante: string; muri: Facciate['muri']; autori: { autore: string; foto: string[] }[] }

let indice: Promise<Record<string, Indice>> | null = null

export async function caricaFacciate(tappa: string): Promise<Facciate | null> {
  indice ??= fetch('./piste/facciate.json').then((r) => (r.ok ? r.json() : {})).catch(() => ({}))
  const voce = (await indice)[tappa]
  if (!voce) return null
  try {
    const trama = await new THREE.TextureLoader().loadAsync(`./piste/${voce.atlante}`)
    return { trama, muri: voce.muri }
  } catch {
    return null // senza foto le case restano con l'intonaco disegnato
  }
}

/** Gli autori delle foto delle facciate di una tappa, per i crediti. */
export async function autoriFacciate(tappa: string): Promise<string[]> {
  indice ??= fetch('./piste/facciate.json').then((r) => (r.ok ? r.json() : {})).catch(() => ({}))
  return ((await indice)[tappa]?.autori ?? []).map((a) => a.autore).filter(Boolean)
}
