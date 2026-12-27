// I colori veri del territorio, dalle foto del satellite Copernicus Sentinel-2
// (scripts/territorio-sentinel.py; «Contiene dati Copernicus Sentinel modificati 2025»),
// e la trama delle onde per il lago e l'Adda (three.js, MIT).

import * as THREE from 'three'

export interface Territorio {
  /** griglia «lontano»: montagne e lago fino a 14 km */
  lontano: THREE.Texture | null
  /** griglia «terreno»: la zona intorno alla strada */
  vicino: THREE.Texture | null
  /** normali delle onde */
  onde: THREE.Texture | null
}

export const CREDITO_SENTINEL = 'Territorio: contiene dati Copernicus Sentinel modificati 2025'

const carica = (url: string, srgb: boolean) => new THREE.TextureLoader().loadAsync(url).then((t) => {
  if (srgb) t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  return t
}).catch(() => null)

/** Se una trama manca, la scena usa i colori disegnati nel codice. */
export async function caricaTerritorio(tappa: string): Promise<Territorio> {
  const [lontano, vicino, onde] = await Promise.all([
    carica(`./piste/territorio-${tappa}-lontano.jpg`, true),
    carica(`./piste/territorio-${tappa}-vicino.jpg`, true),
    carica('./trame/acqua-normali.jpg', false),
  ])
  return { lontano, vicino, onde }
}

/**
 * Aggiunge a un materiale una trama di dettaglio in coordinate del mondo (due scale, così non si vede
 * la ripetizione): serve sopra le foto del satellite, che da vicino sono sfocate (10 m per pixel).
 */
export function conDettaglio(mat: THREE.MeshStandardMaterial, trama: THREE.Texture, scala: number, forza: number) {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.tDettaglio = { value: trama }
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vDettaglio;')
      .replace('#include <project_vertex>', `#include <project_vertex>\nvDettaglio = (modelMatrix * vec4(transformed, 1.0)).xz / ${scala.toFixed(2)};`)
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vDettaglio;\nuniform sampler2D tDettaglio;')
      .replace('#include <map_fragment>', `#include <map_fragment>
        {
          vec3 d1 = texture2D(tDettaglio, vDettaglio).rgb;
          vec3 d2 = texture2D(tDettaglio, vDettaglio * 0.173 + 0.31).rgb;
          diffuseColor.rgb *= mix(vec3(1.0), d1 * d2 * 2.1, ${forza.toFixed(2)});
        }`)
  }
  mat.customProgramCacheKey = () => `dettaglio-${scala}-${forza}`
}
