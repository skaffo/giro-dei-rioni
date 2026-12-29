// Le montagne vere intorno a Lecco (scripts/monti.mjs): un solo rilievo per tutte le tappe, con una mappa che
// dice da che parte guarda ogni pezzo di versante. La maglia è a raggiera: fitta vicino, larga in fondo.

import * as THREE from 'three'
import { tinteggia, type Tavolozza } from './evento'
import type { Pista } from './pista'

// gli stessi di scripts/monti.mjs: Lecco e, per le prove del rally lassù, la Valsassina (campo «monti» della pista)
const ZONE: Record<string, number[]> = { '': [45.852, 9.405], valsassina: [45.99, 9.41] }, LATO = 34000, M = 1024

export interface Monti { quote: Float32Array; normali: THREE.Texture; colori: THREE.Texture; centro: number[] }
const pronti = new Map<string, Promise<Monti | null>>()

/** Si scarica una volta per zona; se manca, la scena usa la griglia larga della tappa. */
export function caricaMonti(zona = '') {
  if (!ZONE[zona]) zona = ''
  const già = pronti.get(zona)
  if (già) return già
  const nome = zona ? `monti-${zona}` : 'monti'
  const p = (async () => {
    const [blob, normali, colori] = await Promise.all([
      fetch(`./piste/${nome}-quote.webp`).then((r) => { if (!r.ok) throw new Error('monti'); return r.blob() }),
      new THREE.TextureLoader().loadAsync(`./piste/${nome}-normali.webp`),
      new THREE.TextureLoader().loadAsync(`./piste/${nome}-colori.webp`),
    ])
    const im = await createImageBitmap(blob, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' })
    const tela = document.createElement('canvas'); tela.width = tela.height = M
    const c = tela.getContext('2d', { willReadFrequently: true })!; c.drawImage(im, 0, 0)
    const d = c.getImageData(0, 0, M, M).data, quote = new Float32Array(M * M)
    for (let i = 0; i < quote.length; i++) quote[i] = (d[i * 4] * 256 + d[i * 4 + 1]) / 4
    normali.flipY = false; normali.anisotropy = 4; normali.needsUpdate = true
    colori.flipY = false; colori.anisotropy = 4; colori.colorSpace = THREE.SRGBColorSpace; colori.needsUpdate = true
    return { quote, normali, colori, centro: ZONE[zona] }
  })().catch(() => { pronti.delete(zona); return null })
  pronti.set(zona, p)
  return p
}

/** Le montagne della tappa, o null se il rilievo non è arrivato. */
export function creaMonti(monti: Monti, pista: Pista, foto: THREE.Texture | null, macchie: THREE.Texture, t: Tavolozza, qualita: string, neve = 9000) {
  const { origine, lontano: L, terreno: T, acqua } = pista.dati, lago = acqua ?? 198, CENTRO = monti.centro
  const ox = (origine[1] - CENTRO[1]) * 111320 * Math.cos((CENTRO[0] * Math.PI) / 180), oz = -(origine[0] - CENTRO[0]) * 110574
  const quota = (x: number, z: number) => {
    const gx = Math.min(M - 1.001, Math.max(0, ((x + ox) / LATO + 0.5) * (M - 1))), gz = Math.min(M - 1.001, Math.max(0, ((z + oz) / LATO + 0.5) * (M - 1)))
    const i = gx | 0, j = gz | 0, a = gx - i, b = gz - j, k = j * M + i, h = monti.quote
    return (h[k] * (1 - a) + h[k + 1] * a) * (1 - b) + (h[k + M] * (1 - a) + h[k + M + 1] * a) * b
  }
  // sotto il terreno della tappa la montagna si abbassa, sul bordo le due superfici si incontrano
  const x0 = T.x0, x1 = T.x0 + (T.nx - 1) * T.cella, z0 = T.z0, z1 = T.z0 + (T.nz - 1) * T.cella, liscio = THREE.MathUtils.smoothstep
  const altezza = (x: number, z: number) => {
    const cx = Math.min(x1 - 1, Math.max(x0, x)), cz = Math.min(z1 - 1, Math.max(z0, z)), fuori = Math.hypot(x - cx, z - cz)
    let h = quota(x, z)
    if (h < lago + 1.5) h = lago - 8
    if (fuori > 120) return h
    const dentro = Math.min(x - x0, x1 - x, z - z0, z1 - z), bordo = pista.quotaTerreno(cx, cz)
    return fuori > 0 ? THREE.MathUtils.lerp(bordo - 0.6, h, liscio(fuori, 0, 120)) : bordo - 0.6 - 30 * liscio(dentro, 15, 90)
  }
  const [giri, raggi] = qualita === 'alta' ? [180, 640] : qualita === 'media' ? [130, 440] : [80, 280]
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, R0 = 120, R1 = 14000, w = (L.n - 1) * L.cella
  const P = new Float32Array((giri + 1) * raggi * 3), U = new Float32Array((giri + 1) * raggi * 2), I: number[] = []
  for (let g = 0; g <= giri; g++) for (let r = 0; r < raggi; r++) {
    const f = g / giri, d = R0 * Math.pow(R1 / R0, f * 0.72 + f * f * 0.28), a = ((r + (g & 1) * 0.5) / raggi) * Math.PI * 2, x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d, k = g * raggi + r
    P.set([x, altezza(x, z), z], k * 3); U.set([(x - L.x0) / w, 1 - (z - L.z0) / w], k * 2)
    if (g < giri) { const s = g * raggi + ((r + 1) % raggi), k2 = k + raggi, s2 = s + raggi; if (g & 1) I.push(k, s, s2, k, s2, k2); else I.push(k, s, k2, s, s2, k2) }
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(P, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(U, 2)); geo.setIndex(I)
  geo.computeVertexNormals()
  const mat = new THREE.MeshStandardMaterial({ map: foto, color: foto ? '#ffffff' : '#4f7038', roughness: 1, envMapIntensity: 0.6 })
  // la foto dice dove è verde; dove il versante è troppo ripido per il bosco affiora il calcare, a strati e canali
  tinteggia(mat, 'monti-veri', `
    // la foto del satellite a 17 m: pareti, prati, ghiaioni e boschi dove sono davvero
    vec3 F = texture2D(tColori, (vManP.xz + uDove.xz) / ${LATO.toFixed(1)} + 0.5).rgb; float l = dot(F, vec3(0.3, 0.59, 0.11));
    vec3 N = normalize(texture2D(tNormali, (vManP.xz + uDove.xz) / ${LATO.toFixed(1)} + 0.5).xyz * 2.0 - 1.0);
    float g1 = texture2D(tMacchie, vManP.xz / 900.0).r, g2 = texture2D(tMacchie, vManP.zx / 210.0).g, g3 = texture2D(tMacchie, vManP.xz / 47.0).r;
    float verde = smoothstep(0.0, 0.14, (F.g - F.r) / (F.g + F.r + 0.001));
    vec3 bosco = mix(uBosco, uPrato, smoothstep(0.1, 0.3, l) * 0.8 + (g1 - 0.5) * 0.25) * (0.6 + l * 2.2) * (0.74 + 0.3 * g2 + 0.26 * g3);
    // il bosco è fatto di chiome: ombra fra l'una e l'altra, macchie di conifere più scure, radure
    vec3 r1 = moR(vManP.xz / 210.0), r2 = moR(vManP.xz / 64.0 + 7.3), r3 = moR(vManP.xz / 19.0 + 3.1);
    float lontana = fwidth(vManP.x) + fwidth(vManP.z), v2 = 1.0 - smoothstep(12.0, 40.0, lontana), v3 = 1.0 - smoothstep(4.0, 13.0, lontana);
    float chiome = smoothstep(0.3, 0.68, 0.5 + (r2.x - 0.5) * 0.7 * v2 + (r3.x - 0.5) * 0.8 * v3);
    bosco *= mix(0.58, 1.12, chiome);
    bosco = mix(bosco, uBosco * vec3(0.42, 0.56, 0.44), 0.6 * smoothstep(0.5, 0.68, r1.x * 0.7 + 0.3 * mix(0.5, r2.x, v2)));
    float strati = texture2D(tMacchie, vec2(vManP.y / 170.0 + g2 * 0.12, (vManP.x + vManP.z) / 1400.0)).r;
    float canali = texture2D(tMacchie, vec2((vManP.x - vManP.z) / 330.0 + g1 * 0.3, vManP.y / 1500.0)).g;
    vec3 roccia = uRoccia * (0.62 + 0.75 * smoothstep(0.3, 0.7, strati) + 0.34 * canali) * (0.66 + l * 1.3) * (0.72 + 0.56 * chiome);
    float parete = smoothstep(0.80, 0.66, N.y + (g2 - 0.5) * 0.12 + (g3 - 0.5) * 0.02);
    diffuseColor.rgb = mix(mix(roccia, bosco, verde), F * 1.3, 0.2);
    diffuseColor.rgb = mix(diffuseColor.rgb, roccia, parete * 0.92);
    // la neve d'inverno: dalla quota in su, a chiazze sul bordo, meno sulle pareti e sui versanti al sole
    float cima = smoothstep(uQuota.x - 140.0, uQuota.x + 260.0, vManP.y + (g2 - 0.5) * 320.0 + (g3 - 0.5) * 160.0 - N.z * 170.0);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.8, 0.84, 0.9), cima * (1.0 - parete * 0.72));`,
  { tNormali: { value: monti.normali }, tColori: { value: monti.colori }, tMacchie: { value: macchie }, uPrato: { value: t.prato }, uBosco: { value: t.bosco }, uRoccia: { value: t.roccia }, uQuota: { value: new THREE.Vector3(neve, 0, 0) }, uDove: { value: new THREE.Vector3(ox, 0, oz) } })
  // la luce segue la mappa fine, non i triangoli
  const prima = mat.onBeforeCompile
  mat.onBeforeCompile = (sh, r) => {
    prima.call(mat, sh, r)
    // rumore calcolato (valore e pendenza): una trama ripetuta, su versanti di chilometri, si vedrebbe a squame
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      float moH(vec2 p) { p = fract(p * vec2(0.1031, 0.1130)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x * 17.0); }
      vec3 moR(vec2 p) {
        p = mat2(0.8, 0.6, -0.6, 0.8) * p; vec2 i = floor(p), f = p - i, u = f * f * (3.0 - 2.0 * f), du = 6.0 * f * (1.0 - f);
        float a = moH(i), b = moH(i + vec2(1.0, 0.0)), c = moH(i + vec2(0.0, 1.0)), d = moH(i + 1.0);
        vec2 g = du * vec2(mix(b - a, d - c, u.y), mix(c - a, d - b, u.x));
        return vec3(mix(mix(a, b, u.x), mix(c, d, u.x), u.y), vec2(0.8 * g.x + 0.6 * g.y, -0.6 * g.x + 0.8 * g.y));
      }`)
    sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { vec3 nM = texture2D(tNormali, (vManP.xz + uDove.xz) / ${LATO.toFixed(1)} + 0.5).xyz * 2.0 - 1.0; nM.xz *= 1.75;
        // canaloni e costole più piccoli della mappa, più marcati dove il versante è ripido
        float lontana = fwidth(vManP.x) + fwidth(vManP.z);
        vec2 gA = moR(vManP.xz / 210.0).yz * 0.22 + moR(vManP.xz / 64.0 + 7.3).yz * 0.2 * (1.0 - smoothstep(12.0, 40.0, lontana));
        nM.xz -= gA * (0.3 + 1.6 * (1.0 - clamp(nM.y, 0.0, 1.0)));
        normal = normalize((viewMatrix * vec4(nM, 0.0)).xyz); }`)
  }
  const m = new THREE.Mesh(geo, mat)
  m.name = 'montagne' // i nomi servono a meteo.ts
  m.userData.altezza = altezza // lago.ts ci appoggia le luci dei paesi
  return m
}
