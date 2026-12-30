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

/** Trama da un'immagine; se è più larga di `max` pixel la si rimpicciolisce (telefoni: meno memoria, avvio più svelto). */
async function caricaTrama(url: string, max = Infinity): Promise<THREE.Texture> {
  const img = await new THREE.ImageLoader().loadAsync(url)
  if (img.width <= max) { const t = new THREE.Texture(img); t.needsUpdate = true; return t }
  const k = max / img.width
  const c = document.createElement('canvas')
  c.width = Math.round(img.width * k); c.height = Math.max(1, Math.round(img.height * k))
  const g = c.getContext('2d')!
  g.imageSmoothingQuality = 'high'
  g.drawImage(img, 0, 0, c.width, c.height)
  return new THREE.CanvasTexture(c)
}

let indice: Promise<Record<string, Indice>> | null = null
const leggi = (): Promise<Record<string, Indice>> =>
  (indice ??= fetch('./piste/facciate.json').then((r) => (r.ok ? r.json() : {})).catch(() => ({})))

export async function caricaFacciate(tappa: string, max = Infinity): Promise<Facciate | null> {
  const voce = (await leggi())[tappa]
  if (!voce) return null
  // senza l'atlante le case restano con l'intonaco disegnato, ma con i colori veri
  // (le tappe senza foto buone non hanno atlante: meglio la facciata disegnata che un ritaglio storto)
  const trama = voce.atlante ? await caricaTrama(`./piste/${voce.atlante}`, max).catch(() => null) : null
  return { trama, muri: voce.muri, colori: voce.colori ?? [] }
}

/** Gli autori delle foto di tutte le tappe (facciate e panoramiche), in ordine alfabetico. */
export async function tuttiGliAutori(): Promise<string[]> {
  const cielo: Record<string, { autore: string }> = await fetch('./piste/cielo.json').then((r) => (r.ok ? r.json() : {})).catch(() => ({}))
  const nomi = [...Object.values(await leggi()).flatMap((v) => v.autori.map((a) => a.autore)), ...Object.values(cielo).map((v) => v.autore)]
  return [...new Set(nomi.filter(Boolean))].sort((a, b) => a.localeCompare(b, 'it'))
}

/** La foto a 360° dell'arrivo (scripts/cielo-mapillary.py), per riflessi e sfondo del menu. */
export async function caricaPanorama(tappa: string, max = Infinity): Promise<{ trama: THREE.Texture; autore: string } | null> {
  try {
    const voce = (await (await fetch('./piste/cielo.json')).json())[tappa]
    if (!voce) return null
    return { trama: await caricaTrama(`./piste/${voce.file}`, max), autore: voce.autore }
  } catch {
    return null
  }
}
