// I colori veri del territorio, dalle foto del satellite Copernicus Sentinel-2
// (scripts/territorio-sentinel.py; «Contiene dati Copernicus Sentinel modificati 2025»),
// e la trama delle onde per il lago e l'Adda (three.js, MIT).

import * as THREE from 'three'
import { caricaPaesi } from './paesi'
import { caricaMonti, type Monti } from './monti'
import rally from './rally.json'

/** Le montagne della zona della tappa: le prove del rally in Valsassina hanno le loro (campo «monti»). */
const zonaDi = (tappa: string) => (rally as { prove: { monti?: string; settori: { id: string }[] }[] }[])
  .flatMap((r) => r.prove).find((p) => p.settori.some((s) => s.id === tappa))?.monti ?? ''

export interface Territorio {
  /** griglia «lontano»: montagne e lago fino a 14 km */
  lontano: THREE.Texture | null
  /** griglia «terreno»: la zona intorno alla strada */
  vicino: THREE.Texture | null
  /** normali delle onde */
  onde: THREE.Texture | null
  /** il rilievo fine delle montagne */
  monti: Monti | null
  /** le case lontane */
  paesi: DataView | null
}


const carica = (url: string, srgb: boolean) => new THREE.TextureLoader().loadAsync(url).then((t) => {
  if (srgb) t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  return t
}).catch(() => null)

/** Se una trama manca, la scena usa i colori disegnati nel codice. */
export async function caricaTerritorio(tappa: string, fini = false): Promise<Territorio> {
  const [lontano, vicino, onde, monti, paesi] = await Promise.all([
    carica(`./piste/territorio-${tappa}-lontano.jpg`, true),
    carica(`./piste/territorio-${tappa}-vicino.jpg`, true),
    carica('./trame/acqua-normali.jpg', false),
    caricaMonti(zonaDi(tappa), fini),
    caricaPaesi(),
  ])
  return { lontano, vicino, onde, monti, paesi }
}
