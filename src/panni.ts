// I panni stesi: sui balconi delle case vecchie (persiane e pietra), un filo teso davanti alla ringhiera con lenzuola,
// asciugamani, magliette e calzini che si muovono col vento vero (meteo.ts). Con la pioggia, la neve e di notte i panni
// sono dentro: non si vedono. Un disegno solo per tutta la tappa.

import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

/** bianco, bianco sporco, azzurro, rosa, grigio, blu, giallino, verde salvia, righe di spugna beige */
const COLORI = ['#f4f3ee', '#f1efe6', '#eae6da', '#a9c3dc', '#e7b9c0', '#9aa0a6', '#2c3e63', '#ecdfa6', '#a9bba1', '#d8c3a5', '#c23b36']
/** larghezza, altezza (m) e quanto spesso: lenzuolo, asciugamano, maglietta, pantaloni, calzino, tovagliolo */
const CAPI: [number, number, number][] = [[1.3, 0.75, 0.6], [0.5, 0.7, 2], [0.5, 0.55, 2], [0.38, 0.85, 1], [0.1, 0.28, 1.6], [0.3, 0.3, 1.2]]

export const uPanni = { uTempo: { value: 0 }, uVento: { value: 0.3 } }
let panni: THREE.Mesh | null = null

/** Da meteo.ts: il tempo e il vento che li fa muovere. */
export function muoviPanni(dt: number, vento: number) { uPanni.uTempo.value += dt; uPanni.uVento.value = vento }
/** Da meteo.ts: con la pioggia, la neve e di notte i panni si ritirano. */
export function mostraPanni(si: boolean) { if (panni) panni.visible = si }

/** `balconi`: dove sta il pavimento del balcone (centro contro il muro) e verso dove guarda (θ come in gente.ts). */
export function stendiPanni(scena: THREE.Scene, balconi: { x: number; y: number; z: number; θ: number }[], r: () => number) {
  panni = null
  if (!balconi.length) return
  const pezzi: THREE.BufferGeometry[] = [], col = new THREE.Color()
  const somma = CAPI.reduce((a, c) => a + c[2], 0)
  for (const b of balconi) {
    const c = Math.cos(b.θ), s = Math.sin(b.θ), m = new THREE.Matrix4().makeRotationY(b.θ).setPosition(b.x, b.y, b.z)
    const FILO = 1.86, AVANTI = 1.2, fase = r() * 6.3
    // il filo con i due sostegni
    const filo = new THREE.BoxGeometry(2.2, 0.008, 0.008).translate(0, FILO, AVANTI)
    for (const x of [-1.12, 1.12]) pezzi.push(peso(new THREE.BoxGeometry(0.025, 0.9, 0.025).translate(x, FILO - 0.45, AVANTI), '#5b5f63', 0, 0, c, s).applyMatrix4(m))
    pezzi.push(peso(filo, '#cfd0cc', 0, 0, c, s).applyMatrix4(m))
    // i capi uno dopo l'altro, con un po' di spazio, finché c'è filo
    for (let x = -1.05 + r() * 0.2; ;) {
      let k = 0, t = r() * somma
      while (t > CAPI[k][2]) t -= CAPI[k++][2]
      const [w0, h0] = CAPI[k], w = w0 * (0.85 + r() * 0.3), h = h0 * (0.85 + r() * 0.3)
      if (x + w > 1.05) break
      const g = new THREE.PlaneGeometry(w, h, Math.max(1, Math.round(w / 0.2)), 3).translate(x + w / 2, FILO - h / 2 - 0.01, AVANTI + (r() - 0.5) * 0.02)
      col.set(COLORI[Math.floor(r() * (k === 0 ? 4 : COLORI.length))])
      pezzi.push(peso(g, '#' + col.getHexString(), FILO, fase + x * 1.3, c, s).applyMatrix4(m))
      x += w + 0.04 + r() * 0.12
    }
  }
  const g = mergeGeometries(pezzi.map((p) => p.index ? p.toNonIndexed() : p))!
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, side: THREE.DoubleSide })
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uPanni)
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 aSbatte; uniform float uTempo; uniform float uVento;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        // aSbatte: x = quanto pende dal filo (0 … 1), y = fase, z = 0; il vento gonfia i panni verso fuori e li fa ondeggiare
        float pP = aSbatte.x * aSbatte.x, pV = clamp(uVento, 0.0, 1.5);
        float pOnda = sin(uTempo * (1.6 + pV * 3.0) + aSbatte.y + position.y * 2.0) + 0.5 * sin(uTempo * (3.1 + pV * 4.0) + aSbatte.y * 1.7 + position.x * 0.4);
        transformed += vec3(sin(aSbatte.z), 0.0, cos(aSbatte.z)) * pP * (0.03 + pV * 0.22) * (pOnda + 0.9 * pV);
        transformed.y += pP * pV * pV * 0.08;`)
  }
  mat.customProgramCacheKey = () => 'panni'
  panni = new THREE.Mesh(g, mat)
  panni.name = 'panni'
  scena.add(panni)
}

/** colore e, per chi sbatte, quanto pende e la fase; nell'ultima coordinata l'angolo del balcone (verso dove gonfia) */
function peso(g: THREE.BufferGeometry, colore: string, filo: number, fase: number, c: number, s: number) {
  const P = g.attributes.position, n = P.count, C = new Float32Array(n * 3), S = new Float32Array(n * 3), k = new THREE.Color(colore)
  const θ = Math.atan2(s, c)
  for (let i = 0; i < n; i++) {
    C.set([k.r, k.g, k.b], i * 3)
    S.set([filo ? Math.min(1, Math.max(0, (filo - P.getY(i)) / 0.9)) : 0, fase, θ], i * 3)
  }
  g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setAttribute('aSbatte', new THREE.BufferAttribute(S, 3))
  g.deleteAttribute('uv')
  return g
}
