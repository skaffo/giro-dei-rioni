// Il lago: onde a più scale, i monti che si specchiano (cercati sul rilievo vero, senza ridisegnare la scena), la riva
// bassa più chiara, le luci dell'altra sponda con la scia nell'acqua, le vele e il battello.
// Tutto in pochi disegni: l'acqua, le luci, le scie, le vele, il battello.

import * as THREE from 'three'
import { uLunaLago } from './luna'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { sullIsola } from './isola'
import { battelliOsm } from './recinti'
import type { Pista } from './pista'
import type { Qualità } from './scena'

export interface TempoLago {
  notte: number; nebbia: number; pioggia: number; /** 0–1,4: il vento vero (meteo.ts, km/h / 22) */ vento?: number
  /** le uniformi del cielo disegnato (meteo.ts): l'acqua ne specchia i colori */
  cielo?: { uAlto: { value: THREE.Color }; uOrizzonte: { value: THREE.Color }; uTintaSole: { value: THREE.Color }; uDirSole: { value: THREE.Vector3 }; uSole: { value: number }; uNuvole: { value: number } }
}
export interface Lago { aggiorna(dt: number): void; tempo(t: TempoLago): void }

/** una luce che si specchia: dove sta, quanto è forte, il colore */
interface Luce { x: number; y: number; z: number; f: number; c: THREE.Color }
const CALDA = new THREE.Color('#ffb060'), BIANCA = new THREE.Color('#ffe6c4')

function casuale(seme: number) { return () => { seme = (seme * 1664525 + 1013904223) >>> 0; return seme / 4294967296 } }

/** Le quote sopra il pelo dell'acqua in una trama, per leggerle negli shader. */
function rilievo(h: ArrayLike<number>, nx: number, nz: number, lago: number) {
  const d = new Uint16Array(nx * nz)
  for (let i = 0; i < d.length; i++) d[i] = THREE.DataUtils.toHalfFloat(h[i] - lago)
  const t = new THREE.DataTexture(d, nx, nz, THREE.RedFormat, THREE.HalfFloatType)
  t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true
  return t
}

/** La schiuma della scia: bolle e sfilacci, più fitti in mezzo e niente sui bordi. */
function bolle() {
  const c = document.createElement('canvas'), g = c.getContext('2d')!, r = casuale(311); c.width = 128; c.height = 256
  for (let i = 0; i < 1500; i++) { const u = (r() + r() + r()) / 3, y = r() * 256, s = 1 + r() * 4.5; g.fillStyle = `rgba(255,255,255,${0.12 + r() * 0.4})`; for (const d of [-256, 0, 256]) { g.beginPath(); g.ellipse(6 + u * 116, y + d, s * 0.7, s * (1 + r() * 1.5), 0, 0, 7); g.fill() } }
  const t = new THREE.CanvasTexture(c); t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t
}

export function creaLago(sc: THREE.Scene, pista: Pista, q: Qualità, onde: THREE.Texture | null, foto: THREE.Texture | null, lampioni: THREE.Vector3[], ombre: boolean): Lago {
  const { lontano: L, terreno: T } = pista.dati, lago = pista.dati.acqua ?? 198.5, leggera = q.nome === 'bassa'
  const lato = (L.n - 1) * L.cella, uScorre = { value: new THREE.Vector2() }
  // il cielo che l'acqua specchia: gli stessi colori di quello disegnato, copiati da meteo.ts a ogni cambio (Lago.tempo)
  const cieloAcqua = {
    uCAlto: { value: new THREE.Color('#2f78c4') }, uCOriz: { value: new THREE.Color('#cfe4f2') }, uCTinta: { value: new THREE.Color('#fff4d8') },
    uCDir: { value: new THREE.Vector3(0, 1, 0) }, uCSole: { value: 1 }, uCNuvole: { value: 0.3 }, uCForza: { value: 1 }, uCalma: { value: 0.35 },
  }
  if (onde) { onde.wrapS = onde.wrapT = THREE.RepeatWrapping }

  // ---------------------------------------------------------------- l'acqua
  const mat = new THREE.MeshStandardMaterial({
    color: '#175a6b', roughness: onde ? 0.08 : 0.12, metalness: 0, envMapIntensity: 1.4,
    normalMap: onde, normalScale: new THREE.Vector2(0.32, 0.32),
  })
  // grafica minima: la trama delle onde e basta, senza il riflesso dei monti né le tre onde sovrapposte
  if (onde && q.minima) { onde.repeat.set(lato / 22, lato / 22); mat.roughness = 0.14 }
  if (onde && !q.minima) {
    const uni: Record<string, THREE.IUniform> = {
      uScorre, tMonti: { value: rilievo(L.h, L.n, L.n, lago) }, tFondo: { value: rilievo(T.h, T.nx, T.nz, lago) },
      uMonti: { value: new THREE.Vector4(L.x0, L.z0, L.cella, L.n) }, uFondo: { value: new THREE.Vector4(T.x0, T.z0, T.cella, T.nx) }, uFondoN: { value: T.nz },
      ...(foto ? { tFoto: { value: foto } } : {}),
      ...cieloAcqua,
    }
    const passi = leggera ? 6 : q.nome === 'media' ? 10 : 16, k = Math.pow(7000 / 40, 1 / (passi - 1)).toFixed(4)
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, uni)
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLago;')
        .replace('#include <project_vertex>', '#include <project_vertex>\nvLago = (modelMatrix * vec4(transformed, 1.0)).xyz;')
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', `#include <common>
          varying vec3 vLago; uniform vec2 uScorre; uniform sampler2D tMonti, tFondo; uniform vec4 uMonti, uFondo; uniform float uFondoN;
          uniform vec3 uCAlto, uCOriz, uCTinta, uCDir; uniform float uCSole, uCNuvole, uCForza, uCalma;
          ${foto ? 'uniform sampler2D tFoto;' : ''}
          float quotaMonti(vec2 p) { return texture2D(tMonti, ((p - uMonti.xy) / uMonti.z + 0.5) / uMonti.w).r; }`)
        .replace('#include <map_fragment>', `
          float lontano = distance(cameraPosition, vLago);
          { // vicino a riva si vede il fondo: più chiara e verde, con un filo di schiuma che va e viene
            vec2 f = ((vLago.xz - uFondo.xy) / uFondo.z + 0.5) / vec2(uFondo.w, uFondoN);
            vec2 b = step(vec2(0.01), f) * step(f, vec2(0.99));
            float fondo = mix(9.0, -texture2D(tFondo, f).r, b.x * b.y);
            diffuseColor.rgb *= mix(vec3(3.2, 2.0, 1.25), vec3(1.0), smoothstep(0.1, 2.6, fondo));
            float onda = texture2D(normalMap, vLago.xz / 9.0 + uScorre * 3.0).x;
            diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.5 + 0.12, smoothstep(0.32, 0.05, fondo + (onda - 0.5) * 0.5) * 0.6);
          }`)
        .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
          roughnessFactor = max(roughnessFactor, mix(roughnessFactor, 0.24, smoothstep(60.0, 1800.0, lontano)));`)
        // tre onde di misura e verso diversi: la trama non si ripete a vista; lontano si spianano
        .replace('#include <normal_fragment_maps>', `
          vec2 o = (texture2D(normalMap, vLago.xz / 22.0 + uScorre).xy - 0.5) + (texture2D(normalMap, vLago.zx / 61.0 - uScorre * 0.6).xy - 0.5) * 0.9
            + (texture2D(normalMap, (vLago.xz + vLago.zx * vec2(0.4, -0.4)) / 7.3 + uScorre.yx * 2.2).xy - 0.5) * 0.6 * smoothstep(140.0, 10.0, lontano);
          o *= 1.5 * normalScale.x * mix(1.0, 0.3, smoothstep(60.0, 1200.0, lontano));
          normal = normalize((viewMatrix * vec4(o.x, 1.0, o.y, 0.0)).xyz);`)
        // il riflesso, fatto qui: il cielo coi colori di quello disegnato (meteo.ts) e, dove il raggio riflesso incontra
        // il rilievo vero, il versante con la sua luce e la sua ombra. Con l'acqua calma fa da specchio, col vento si rompe.
        .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
          #if defined(RE_IndirectSpecular)
          {
            vec3 calma = normalize((viewMatrix * vec4(o.x * uCalma, 1.0, o.y * uCalma, 0.0)).xyz);
            vec3 r = inverseTransformDirection(reflect(-geometryViewDir, calma), viewMatrix); r.y = max(r.y, 0.002);
            // il cielo: sfumato dall'orizzonte all'alto, l'alone caldo verso il sole, il velo delle nuvole
            vec3 cielo = mix(uCOriz, uCAlto, pow(smoothstep(-0.02, 0.55, r.y), 0.65));
            float ms = max(dot(r, uCDir), 0.0) * uCSole;
            cielo = mix(cielo, uCTinta, 0.55 * pow(ms, 10.0) * min(uCSole, 1.0));
            cielo = mix(cielo, mix(uCAlto, uCOriz, 0.55), uCNuvole * 0.45 * smoothstep(-0.02, 0.25, r.y)) * uCForza;
            // i monti: il raggio sale piano (sale = quanto sale per metro), il primo versante che lo supera, poi si stringe
            float piano = max(length(r.xz), 0.001), sale = r.y / piano, t = 30.0, prima = 0.0, preso = 0.0;
            vec2 v = r.xz / piano;
            for (int i = 0; i < ${passi}; i++) {
              if (quotaMonti(vLago.xz + v * t) > t * sale + 0.6) { preso = 1.0; break; }
              prima = t; t *= ${k};
            }
            vec3 rifl = cielo;
            if (preso > 0.0) {
              float a = prima, b = t;
              for (int i = 0; i < ${leggera ? 3 : 5}; i++) { float m = 0.5 * (a + b); if (quotaMonti(vLago.xz + v * m) > m * sale + 0.6) b = m; else a = m; }
              vec2 p = vLago.xz + v * b;
              // il versante: pendenza dal rilievo, la luce del sole e quella del cielo
              float c = uMonti.z, hx = quotaMonti(p - vec2(c, 0.0)) - quotaMonti(p + vec2(c, 0.0)), hz = quotaMonti(p - vec2(0.0, c)) - quotaMonti(p + vec2(0.0, c));
              vec3 N = normalize(vec3(hx, 2.0 * c, hz)), Nv = normalize((viewMatrix * vec4(N, 0.0)).xyz);
              vec3 tinta = ${foto ? 'texture2D(tFoto, vec2((p.x - uMonti.x) / (uMonti.z * (uMonti.w - 1.0)), 1.0 - (p.y - uMonti.y) / (uMonti.z * (uMonti.w - 1.0)))).rgb * vec3(0.82, 0.92, 0.82)' : 'vec3(0.07, 0.12, 0.05)'};
              vec3 luce = (irradiance + iblIrradiance) * (0.55 + 0.45 * N.y);
              #if NUM_DIR_LIGHTS > 0
                luce += directionalLights[0].color * max(dot(Nv, directionalLights[0].direction), 0.0);
              #endif
              rifl = tinta * luce * RECIPROCAL_PI;
              #ifdef USE_FOG
                float velo = fogDensity * (b + lontano);
                rifl = mix(rifl, fogColor, 1.0 - exp(-velo * velo));
              #endif
            }
            radiance = rifl;
          }
          #endif`)
    }
    mat.customProgramCacheKey = () => `lago-${passi}-${!!foto}`
  }
  const acqua = new THREE.Mesh(new THREE.PlaneGeometry(lato, lato).rotateX(-Math.PI / 2), mat)
  acqua.position.set(L.x0 + lato / 2, lago, L.z0 + lato / 2)
  acqua.receiveShadow = ombre
  acqua.name = 'acqua' // i nomi servono a meteo.ts
  sc.add(acqua)

  // ---------------------------------------------------------------- dov'è l'acqua, dov'è la terra
  const x1 = T.x0 + (T.nx - 1) * T.cella, z1 = T.z0 + (T.nz - 1) * T.cella
  const dentro = (x: number, z: number, m = 0) => x > T.x0 - m && x < x1 + m && z > T.z0 - m && z < z1 + m
  const larga = (x: number, z: number) => {
    const gx = THREE.MathUtils.clamp((x - L.x0) / L.cella, 0, L.n - 1.001), gz = THREE.MathUtils.clamp((z - L.z0) / L.cella, 0, L.n - 1.001)
    const i = gx | 0, j = gz | 0, a = gx - i, b = gz - j, k = j * L.n + i, h = L.h
    return (h[k] * (1 - a) + h[k + 1] * a) * (1 - b) + (h[k + L.n] * (1 - a) + h[k + L.n + 1] * a) * b
  }
  const isola = sullIsola(pista.dati.origine)
  const bagnato = (x: number, z: number) => !isola(x, z, 8) && (dentro(x, z, -12) ? pista.quotaTerreno(x, z) < lago - 0.6 : larga(x, z) < lago + 1)
  const acquaEntro = (x: number, z: number, r: number) => { for (let a = 0; a < 12; a++) if (bagnato(x + Math.cos(a * 0.5236) * r, z + Math.sin(a * 0.5236) * r)) return true; return false }

  // ---------------------------------------------------------------- le luci di sera
  const caso = casuale(7919), luci: Luce[] = [], cx = (T.x0 + x1) / 2, cz = (T.z0 + z1) / 2
  const monti = sc.getObjectByName('montagne')?.userData.altezza as ((x: number, z: number) => number) | undefined
  // l'altra sponda: i paesi stanno sul piano vicino all'acqua, più radi salendo
  const quante = leggera ? 130 : 380
  for (let i = 0; i < 9000 && luci.length < quante; i++) {
    const a = caso() * Math.PI * 2, r = 300 + 5200 * caso() ** 1.4, x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r
    if (dentro(x, z, 60)) continue
    const h = larga(x, z) - lago
    if (h < 2 || h > 110 || caso() < h / 130) continue
    if (Math.hypot(larga(x + 60, z) - larga(x - 60, z), larga(x, z + 60) - larga(x, z - 60)) / 120 > 0.22) continue
    if (!acquaEntro(x, z, 180) && !acquaEntro(x, z, 420)) continue
    const y = Math.max(monti?.(x, z) ?? -1e9, larga(x, z)) + 5 + caso() * 6
    luci.push({ x, y, z, f: 0.5 + caso() * 0.7, c: caso() < 0.72 ? CALDA : BIANCA })
  }
  const lontane = luci.length
  // i lampioni della tappa vicini alla riva: si vedono già, qui si aggiunge solo la scia
  for (const l of lampioni) if (luci.length < lontane + (leggera ? 24 : 70) && (acquaEntro(l.x, l.z, 18) || acquaEntro(l.x, l.z, 45))) luci.push({ x: l.x, y: l.y + 6.5, z: l.z, f: 0.8, c: CALDA })

  // ---------------------------------------------------------------- il posto per barche e battello
  const largo = (x: number, z: number, max: number) => { for (let r = 20; r <= max; r += 20) for (let a = 0; a < 16; a++) if (!bagnato(x + Math.cos(a * 0.3927) * r, z + Math.sin(a * 0.3927) * r)) return r - 20; return max }
  const specchi: { x: number; z: number; r: number; v: number }[] = []
  for (let s = 0; s < pista.lunghezza; s += 60) {
    const p = pista.a(s)
    for (let a = 0; a < 12; a++) for (const r of [90, 170, 280, 400]) {
      const x = p.x + Math.cos(a * 0.5236) * r, z = p.z + Math.sin(a * 0.5236) * r
      if (!bagnato(x, z)) continue
      const g = largo(x, z, 200); if (g >= 40) specchi.push({ x, z, r: g, v: g - r * 0.35 })
    }
  }
  specchi.sort((a, b) => b.v - a.v)
  // i motoscafi vogliono spazio: due o tre, ognuno col suo giro largo, lontano dalla rotta del battello e dalle vele
  const corse: { x: number; z: number; r: number; v: number }[] = []
  for (const o of specchi.slice(1)) if (corse.length < (leggera ? 1 : 3) && o.r >= 80 && Math.hypot(o.x - specchi[0].x, o.z - specchi[0].z) > specchi[0].r + o.r * 0.8 && corse.every((e) => Math.hypot(e.x - o.x, e.z - o.z) > e.r + o.r * 0.8 + 12)) corse.push({ x: o.x, z: o.z, r: o.r * 0.8, v: (8 + caso() * 4) * (caso() < 0.5 ? -1 : 1) })
  const scelti: typeof specchi = []
  for (const o of specchi) if (scelti.length < (leggera ? 3 : 7) && scelti.every((e) => Math.hypot(e.x - o.x, e.z - o.z) > 110) && corse.every((e) => Math.hypot(e.x - o.x, e.z - o.z) > e.r + Math.min(70, o.r * 0.6) + 12)) scelti.push(o)
  const rotta = scelti[0]?.r >= 100 ? scelti.shift()! : null

  const schiume: THREE.MeshBasicMaterial[] = []
  // le vele: scafo, albero, randa e fiocco
  const colora = (g: THREE.BufferGeometry, c: string) => { const n = g.index ? g.toNonIndexed() : g, k = new THREE.Color(c), P = n.attributes.position.count, A = new Float32Array(P * 3); for (let i = 0; i < P; i++) k.toArray(A, i * 3); n.setAttribute('color', new THREE.BufferAttribute(A, 3)); n.deleteAttribute('uv'); return n }
  const scafo = (l: number, w: number, h: number, c: string) => {
    const g = new THREE.BoxGeometry(w, h, l, 1, 1, 6), P = g.attributes.position
    for (let i = 0; i < P.count; i++) { const f = P.getZ(i) / l + 0.5; P.setX(i, P.getX(i) * (f > 0.55 ? 1 - ((f - 0.55) / 0.45) ** 2 * 0.96 : 0.9) * (P.getY(i) < 0 ? 0.7 : 1)); if (P.getY(i) > 0) P.setY(i, P.getY(i) + Math.max(0, f - 0.6) * h * 0.6) }
    g.computeVertexNormals(); return colora(g, c)
  }
  const telo = (p: number[]) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); return colora(g, '#f3f1ea') }
  let vele: THREE.InstancedMesh | null = null
  if (scelti.length) {
    const g = mergeGeometries([scafo(7, 2.1, 0.9, '#eceae4').translate(0, 0.25, 0), colora(new THREE.CylinderGeometry(0.05, 0.07, 9, 5).translate(0, 5, 0.5), '#b9bcc0'),
      telo([0, 1.3, 0.4, 0, 9.2, 0.4, 0.7, 1.4, -3.1]), telo([0, 1.1, 3.3, 0, 7.8, 0.6, 0.5, 1.2, 0.7])])!
    vele = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, side: THREE.DoubleSide }), scelti.length)
    vele.frustumCulled = false; vele.name = 'vele'; sc.add(vele)
  }
  // il battello di linea: scafo bianco, due ponti, la fila dei finestrini che di sera si accende
  // sulle rotte vere di OpenStreetMap (battelli-osm.py), avanti e indietro tra i pontili a 7 m/s (25 km/h) con
  // la sosta di 40 s; dove non ce ne sono, il giro largo di prima nello specchio d'acqua più ampio
  const vere = battelliOsm(pista.dati.id).slice(0, leggera ? 1 : 3).map((r) => {
    const p: number[][] = []; for (let i = 0; i < r.p.length; i += 2) p.push([r.p[i], r.p[i + 1]])
    const cum = [0]; for (let i = 1; i < p.length; i++) cum.push(cum[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]))
    return { p, cum, l: cum[cum.length - 1] }
  }).filter((r) => r.l > 300)
  let battello: THREE.Group | null = null, finestre: THREE.MeshStandardMaterial | null = null
  const flotta: THREE.Group[] = []
  const primaLuce = luci.length
  if (rotta || vere.length) {
    battello = new THREE.Group(); battello.name = 'battello'
    const blocco = (w: number, h: number, l: number, y: number, z: number, c: string) => colora(new THREE.BoxGeometry(w, h, l).translate(0, y, z), c)
    const corpo = new THREE.Mesh(mergeGeometries([scafo(32, 6.4, 2.2, '#f2f2ee').translate(0, 0.7, 0), scafo(32.1, 6.5, 0.4, '#1c4f86').translate(0, 0.9, 0), blocco(5.4, 0.5, 21, 2.1, -2.5, '#f2f2ee'), blocco(5.4, 0.35, 21, 4.05, -2.5, '#f2f2ee'),
      blocco(5.2, 0.25, 13, 6.2, -4.5, '#f2f2ee'), blocco(0.12, 0.8, 20, 4.7, -2.5, '#dfe3e6').translate(2.6, 0, 0), blocco(0.12, 0.8, 20, 4.7, -2.5, '#dfe3e6').translate(-2.6, 0, 0),
      ...Array.from({ length: 10 }, (_, i) => blocco(5.24, 1.6, 0.45, 3.1, -11.95 + i * 2.1, '#f2f2ee')),
      blocco(3.6, 2, 3, 5.1, 4.5, '#f2f2ee'), blocco(1.3, 1.6, 1.8, 7, -5, '#1c4f86'), colora(new THREE.CylinderGeometry(0.05, 0.08, 4, 5).translate(0, 8, 4), '#9aa0a6')])!, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55 }))
    finestre = new THREE.MeshStandardMaterial({ color: '#25323c', roughness: 0.2, emissive: '#ffc983', emissiveIntensity: 0 })
    const vetri = [[5.1, 1.5, 20.4, 3.1, -2.5], [3.7, 0.8, 2.9, 5.3, 4.6]].map(([w, h, l, y, z]) => new THREE.BoxGeometry(w, h, l).translate(0, y, z))
    battello.add(corpo, new THREE.Mesh(mergeGeometries(vetri)!, finestre)); sc.add(battello); flotta.push(battello)
    for (let k = 1; k < vere.length; k++) { const b = battello.clone(); b.name = `battello-${k}`; sc.add(b); flotta.push(b) }
    for (let i = 0; i < 5 * flotta.length; i++) luci.push({ x: 0, y: lago + 3.2, z: 0, f: 1, c: CALDA })
  }

  // i motoscafi: uno di legno lucido, uno bianco, uno blu; chi guida, il parabrezza e la scia che si apre a V
  const motoscafi: THREE.Group[] = []
  if (corse.length) {
    const lucido = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35 }), schiuma = new THREE.MeshBasicMaterial({ map: bolle(), vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -12 })
    schiume.push(schiuma)
    corse.forEach((o, i) => {
      const [fianco, ponte, sedili] = [['#6b3218', '#8a4a24', '#e9e0cc'], ['#f1f0ec', '#dfe2e2', '#2f6f7a'], ['#1d3f66', '#f1f0ec', '#c9a27a']][i % 3], cassa = (w: number, h: number, l: number, x: number, y: number, z: number, c: string) => colora(new THREE.BoxGeometry(w, h, l).translate(x, y, z), c)
      const vetro = new THREE.BoxGeometry(1.7, 0.45, 0.05).rotateX(-0.5).translate(0, 1.05, 0.75)
      const corpo = new THREE.Mesh(mergeGeometries([scafo(6.6, 2.1, 0.95, fianco).translate(0, 0.3, 0), scafo(6.5, 1.96, 0.1, ponte).translate(0, 0.8, 0), cassa(1.5, 0.12, 2.5, 0, 0.84, -0.7, '#3a332c'), cassa(1.45, 0.5, 0.4, 0, 1, -0.75, sedili), cassa(1.45, 0.5, 0.4, 0, 1, -1.9, sedili), colora(vetro, '#9db7c2'),
        cassa(0.42, 0.55, 0.3, 0.36, 1.25, -0.35, ['#c8452f', '#24506f', '#e3b23c'][i % 3]), colora(new THREE.SphereGeometry(0.15, 10, 8).translate(0.36, 1.68, -0.33), '#d9a67f'), cassa(0.42, 0.5, 0.3, -0.36, 1.22, -0.45, '#ece7da'), colora(new THREE.SphereGeometry(0.15, 10, 8).translate(-0.36, 1.62, -0.43), '#c98f69')])!, lucido)
      corpo.name = 'scafo'; corpo.rotation.order = 'YXZ'
      // la scia segue il giro: due baffi che si allargano e l'acqua battuta in mezzo, e svanisce
      const P: number[] = [], C: number[] = [], W: number[] = [], I: number[] = [], passi = 46, lunga = Math.min(75, o.r * 1.5)
      for (const [da, a, forza] of [[-1.2, -0.75, 0.75], [1.2, 0.75, 0.75], [-0.6, 0.6, 0.8]]) for (let k = 0; k <= passi; k++) {
        const f = k / passi, w = (f * lunga + 1.6) / o.r, apre = da === -0.6 ? 1 + f * 1.6 : 1 + f * 7
        for (const u of [da, a]) { W.push(u === da ? 0 : 1, f * lunga / 7); const r = o.r + u * apre - (Math.abs(u) === 0.75 ? -Math.sign(u) * f * 1.4 : 0); P.push(Math.cos(-w) * r, 0, Math.sin(-w) * r); C.push(0.93, 0.97, 1, forza * (1 - f) ** 1.7 * (Math.abs(u) === 0.75 ? 0.4 : 1)) }
        if (k < passi) { const n = P.length / 3; I.push(n - 2, n - 1, n, n - 1, n + 1, n) }
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 4)); g.setAttribute('uv', new THREE.Float32BufferAttribute(W, 2)); g.setIndex(I); schiuma.side = THREE.DoubleSide
      const scia = new THREE.Mesh(g, schiuma); scia.position.y = 0.05; scia.renderOrder = 2; scia.name = 'scia'
      const giro = new THREE.Group(); giro.name = 'motoscafo'; giro.position.set(o.x, lago, o.z)
      corpo.position.set(o.r, 0, 0); giro.add(corpo, scia); if (o.v < 0) giro.scale.z = -1 // dall'altra parte: tutto allo specchio
      sc.add(giro); motoscafi.push(giro)
    })
  }

  // ---------------------------------------------------------------- luci e scie: due disegni soli
  const uNotte = { value: 0 }, uVelo = { value: 0 }, uMosso = { value: 1 }, uAcqua = { value: lago }
  const aLuce = new THREE.InstancedBufferAttribute(new Float32Array(luci.flatMap((l) => [l.x, l.y, l.z, l.f])), 4), aTinta = new THREE.InstancedBufferAttribute(new Float32Array(luci.flatMap((l) => l.c.toArray())), 3)
  const sere: THREE.Object3D[] = []
  let luna: THREE.Mesh | null = null
  if (lontane) {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(luci.slice(0, lontane).flatMap((l) => [l.x, l.y, l.z]), 3))
    g.setAttribute('tinta', new THREE.Float32BufferAttribute(luci.slice(0, lontane).flatMap((l) => [...l.c.toArray(), l.f]), 4))
    const punti = new THREE.Points(g, new THREE.ShaderMaterial({
      uniforms: { uNotte, uVelo, uPixel: { value: q.pixel } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `attribute vec4 tinta; uniform float uNotte, uVelo, uPixel; varying vec3 vC;
        void main() { vec4 p = modelViewMatrix * vec4(position, 1.0); float d = length(p.xyz), v = uVelo * d; gl_Position = projectionMatrix * p;
          gl_PointSize = uPixel * clamp(7000.0 / d, 3.0, 11.0); vC = tinta.rgb * tinta.a * uNotte * 2.6 * exp(-v * v); }`,
      fragmentShader: `varying vec3 vC; void main() { float r = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(vC * pow(max(0.0, 1.0 - r), 1.6), 1.0); }`,
    }))
    punti.name = 'luci-sponda'; punti.frustumCulled = false; punti.renderOrder = 4; sc.add(punti); sere.push(punti)
  }
  if (luci.length && onde) {
    const g = new THREE.InstancedBufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3])
    g.setAttribute('aLuce', aLuce); g.setAttribute('aTinta', aTinta); g.instanceCount = luci.length
    // l'acqua increspata allunga il riflesso verso chi guarda: la scia va da dove basta un'onda poco inclinata a specchiare la luce
    const scie = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: { uNotte, uVelo, uMosso, uAcqua, uScorre, tOnde: { value: onde } }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -12,
      vertexShader: `attribute vec4 aLuce; attribute vec3 aTinta; uniform float uNotte, uVelo, uMosso, uAcqua; varying vec3 vC; varying vec2 vP; varying vec4 vD; varying float vL;
        void main() {
          vec2 D = aLuce.xz - cameraPosition.xz; float d = max(length(D), 1.0), H = max(cameraPosition.y - uAcqua, 0.5), h = max(aLuce.y - uAcqua, 0.5), s = 0.13 * uMosso; vec2 u = D / d;
          float a = min(H / (h / d + s), d * 0.98), b = max(d - h / (H / d + s), a + 0.5), r = mix(a, min(b, d), position.y), w = 0.35 + r * 0.0045;
          vec2 p = cameraPosition.xz + u * r + vec2(-u.y, u.x) * position.x * w;
          vP = p; vL = position.x; vD = vec4(H, h, d, r); float v = uVelo * d;
          vC = aTinta * aLuce.w * uNotte * exp(-v * v) * clamp(400.0 / d, 0.5, 1.0);
          gl_Position = projectionMatrix * viewMatrix * vec4(p.x, uAcqua + 0.04, p.y, 1.0); }`,
      fragmentShader: `uniform sampler2D tOnde; uniform vec2 uScorre; uniform float uMosso; varying vec3 vC; varying vec2 vP; varying vec4 vD; varying float vL;
        void main() {
          float t = (vD.x / vD.w - vD.y / max(vD.z - vD.w, 0.5)) / (0.075 * uMosso), forza = exp(-t * t);
          float o = texture2D(tOnde, vP / 13.0 + uScorre * 1.4).x + texture2D(tOnde, vP.yx / 31.0 - uScorre).y - 1.0;
          float rotta = mix(0.55, smoothstep(-0.08, 0.16, o), smoothstep(900.0, 120.0, vD.w));
          gl_FragColor = vec4(vC * forza * rotta * exp(-vL * vL * 3.0) * 0.85, 1.0); }`,
    }))
    scie.name = 'scie-luci'; scie.frustumCulled = false; scie.renderOrder = 3; sc.add(scie); sere.push(scie)
  }
  // la scia della luna: dove le onde, inclinate quanto basta, rimandano la luna verso chi guarda. Il punto a specchio sta a
  // H / tan(altezza); più lontano servono onde inclinate di metà dell'altezza della luna: con la luna bassa la scia arriva
  // all'orizzonte, con la luna alta resta una macchia di riflessi più vicina e larga
  if (onde) {
    const N = 40, P: number[] = [], I: number[] = []
    for (let i = 0; i <= N; i++) { P.push(-1, i / N, 0, 1, i / N, 0); if (i < N) I.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2) }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I)
    const scia = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: { ...uLunaLago, uVelo, uMosso, uAcqua, uScorre, tOnde: { value: onde } }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -12,
      vertexShader: `uniform vec3 uDirL; uniform float uMosso, uAcqua; varying vec2 vP; varying float vR, vL, vH;
        void main() {
          vec2 u = normalize(uDirL.xz + vec2(1e-5)); float H = max(cameraPosition.y - uAcqua, 0.5);
          float r = 2.0 * pow(1800.0, position.y), w = (0.6 + r * 0.11) * uMosso;
          vec2 p = cameraPosition.xz + u * r + vec2(-u.y, u.x) * position.x * w;
          vP = p; vR = r; vL = position.x; vH = H;
          gl_Position = projectionMatrix * viewMatrix * vec4(p.x, uAcqua + 0.05, p.y, 1.0); }`,
      fragmentShader: `uniform sampler2D tOnde; uniform vec2 uScorre; uniform vec3 uDirL; uniform float uMosso, uForzaL, uVelo; varying vec2 vP; varying float vR, vL, vH;
        void main() {
          float E = asin(clamp(uDirL.y, 0.0, 1.0)), giu = atan(vH / vR), inclina = (E - giu) * 0.5, sig = 0.15 * uMosso;
          float forza = exp(-inclina * inclina / (sig * sig)) * exp(-vL * vL * 2.5);
          float o = texture2D(tOnde, vP / 9.0 + uScorre * 1.6).x + texture2D(tOnde, vP.yx / 23.0 - uScorre).y - 1.0;
          float rotta = smoothstep(-0.05, 0.3, o) * 1.6;
          float v = uVelo * vR;
          gl_FragColor = vec4(vec3(0.86, 0.88, 0.93) * forza * rotta * uForzaL * exp(-v * v) * 5.0, 1.0); }`,
    }))
    scia.name = 'scia-luna'; scia.frustumCulled = false; scia.renderOrder = 3; sc.add(scia); luna = scia
  }
  for (const o of sere) o.visible = false

  // ---------------------------------------------------------------- il movimento
  const m4 = new THREE.Matrix4(), qt = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), uno = new THREE.Vector3(1, 1, 1)
  let t = caso() * 100, mare = 1, aria = 0.35, corsa = 0
  const muovi = () => {
    motoscafi.forEach((g, i) => {
      const o = corse[i], w = (t * o.v) / o.r + i * 2; g.rotation.y = -w
      const s = g.children[0]; s.position.y = 0.12 + Math.sin(t * 3.1 + i) * 0.05 * mare; s.rotation.set(-0.07 + Math.sin(t * 2.3 + i) * 0.015 * mare, 0, 0.1) // il muso alto, piegato nella curva
    })
    if (vele?.visible) {
      scelti.forEach((o, i) => {
        // ognuna gira larga nel suo specchio d'acqua, un po' sbandata dal vento
        // col vento vero vanno più svelte e si piegano di più (da 5 a 25 gradi), con le raffiche che le scuotono
        const r = Math.min(70, o.r * 0.6), a = corsa / r + i * 2.1, piega = 0.09 + 0.26 * Math.min(aria, 1.2)
        e.set(Math.sin(t * 0.8 + i) * 0.02, -a, piega + Math.sin(t * 0.6 + i * 2) * (0.03 + 0.04 * aria) * mare, 'YXZ'); qt.setFromEuler(e)
        v.set(o.x + Math.cos(a) * r, lago - 0.15 + Math.sin(t + i) * 0.05 * mare, o.z + Math.sin(a) * r)
        vele!.setMatrixAt(i, m4.compose(v, qt, uno))
      })
      vele.instanceMatrix.needsUpdate = true
    }
    flotta.forEach((b, k) => {
      let x: number, z: number, θ: number
      const r = vere[k]
      if (r) {
        // andata, sosta, ritorno, sosta: ognuno sfasato; rallenta negli ultimi 120 m prima del pontile
        const V = 7, SOSTA = 40, viaggio = r.l / V + 2 * (120 / V), giro = 2 * (viaggio + SOSTA)
        const u = (t + k * giro * 0.37) % giro, ritorno = u >= viaggio + SOSTA, w = Math.min(viaggio, ritorno ? u - viaggio - SOSTA : u)
        // percorso con rallentamento: velocità piena nel mezzo, che scende a metà su 120 m ai due capi (tempo in più: 120/V per capo)
        const fr = w / viaggio, lineare = fr * r.l, morbido = r.l * (fr < 0.5 ? 2 * fr * fr : 1 - 2 * (1 - fr) ** 2)
        const peso = Math.min(1, 240 / r.l), d0 = lineare * (1 - peso) + morbido * peso, d = ritorno ? r.l - d0 : d0
        let i = 1; while (i < r.cum.length - 1 && r.cum[i] < d) i++
        const a0 = r.p[i - 1], a1 = r.p[i], f = (d - r.cum[i - 1]) / (r.cum[i] - r.cum[i - 1] || 1)
        x = a0[0] + (a1[0] - a0[0]) * f; z = a0[1] + (a1[1] - a0[1]) * f
        θ = Math.atan2(a1[0] - a0[0], a1[1] - a0[1]) + (ritorno ? Math.PI : 0)
        const ud = b.userData as { θ?: number }; if (ud.θ !== undefined) { let dθ = θ - ud.θ; dθ = Math.atan2(Math.sin(dθ), Math.cos(dθ)); θ = ud.θ + dθ * 0.04 } ud.θ = θ
      } else if (rotta) {
        const rr = rotta.r - 28, a = (t * 4) / rr
        x = rotta.x + Math.cos(a) * rr; z = rotta.z + Math.sin(a) * rr; θ = Math.atan2(-Math.sin(a), Math.cos(a))
      } else return
      b.position.set(x, lago - 0.35 + Math.sin(t * 0.7 + k) * 0.05, z)
      b.rotation.set(0, θ, Math.sin(t * 0.5 + k) * 0.012)
      if (uNotte.value > 0) {
        for (let i = 0; i < 5; i++) { const zz = (i - 2) * 4.2 - 2.5; aLuce.setXYZW(primaLuce + k * 5 + i, x + Math.sin(θ) * zz, lago + 3, z + Math.cos(θ) * zz, 1) }
        aLuce.needsUpdate = true
      }
    })
  }
  muovi()
  return {
    aggiorna(dt) { if (luna) luna.visible = uNotte.value > 0 && uLunaLago.uForzaL.value > 0.005; t += dt; corsa += dt * (0.8 + 2.2 * Math.min(aria, 1.2)); uScorre.value.x += dt * 0.012; uScorre.value.y += dt * 0.007; muovi() },
    tempo({ notte, nebbia, pioggia, vento = 0.35, cielo }) {
      aria = vento
      if (cielo) {
        const u = cieloAcqua
        u.uCAlto.value.copy(cielo.uAlto.value); u.uCOriz.value.copy(cielo.uOrizzonte.value); u.uCTinta.value.copy(cielo.uTintaSole.value)
        u.uCDir.value.copy(cielo.uDirSole.value); u.uCSole.value = cielo.uSole.value; u.uCNuvole.value = cielo.uNuvole.value
      }
      // calma di mattina, increspata col vento (da 10 km/h si vede), rotta sotto la pioggia
      cieloAcqua.uCalma.value = 0.22 + 0.32 * Math.min(vento, 1.4) + 0.5 * pioggia
      uNotte.value = THREE.MathUtils.smoothstep(notte, 0.15, 0.6); uVelo.value = nebbia; uMosso.value = 1 + pioggia * 0.6 + Math.max(0, vento - 0.4) * 0.5; mare = 1 + pioggia + Math.max(0, vento - 0.5)
      for (const o of sere) o.visible = uNotte.value > 0
      // col buio, col temporale o col vento forte (da 30 km/h) si torna in porto
      if (vele) vele.visible = notte < 0.5 && pioggia < 0.35 && vento < 1.36
      for (const m of motoscafi) m.visible = notte < 0.5 && pioggia < 0.35 && vento < 1.36
      for (const m of schiume) m.color.setScalar(THREE.MathUtils.lerp(1, 0.3, notte))
      if (finestre) finestre.emissiveIntensity = uNotte.value * 1.5
    },
  }
}
