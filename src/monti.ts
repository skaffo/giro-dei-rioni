// Le montagne vere intorno a Lecco (scripts/monti.mjs): un solo rilievo per tutte le tappe, con una mappa che
// dice da che parte guarda ogni pezzo di versante. La maglia è a raggiera: fitta vicino, larga in fondo.

import * as THREE from 'three'
import { tinteggia, type Tavolozza } from './evento'
import type { Pista } from './pista'

// gli stessi di scripts/monti.mjs: Lecco e, per le prove del rally lassù, la Valsassina (campo «monti» della pista)
const ZONE: Record<string, number[]> = { '': [45.852, 9.405], valsassina: [45.99, 9.41] }, LATO = 34000, M = 1024
/** il rilievo largo (scripts/monti-largo.py): 80 km, oltre il bordo dei monti fini, fino alla pianura e alla Valtellina */
const LARGO = { centro: [45.92, 9.4], lato: 80000 }

interface Rilievo { quote: Float32Array; normali: THREE.Texture; colori: THREE.Texture }
export interface Monti extends Rilievo { centro: number[]; largo: Rilievo | null }
const pronti = new Map<string, Promise<Monti | null>>()

async function leggiQuote(url: string) {
  const blob = await fetch(url).then((r) => { if (!r.ok) throw new Error('monti'); return r.blob() })
  const im = await createImageBitmap(blob, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' })
  const tela = document.createElement('canvas'); tela.width = tela.height = M
  const c = tela.getContext('2d', { willReadFrequently: true })!; c.drawImage(im, 0, 0)
  const d = c.getImageData(0, 0, M, M).data, quote = new Float32Array(M * M)
  for (let i = 0; i < quote.length; i++) quote[i] = (d[i * 4] * 256 + d[i * 4 + 1]) / 4
  return quote
}
const trama = async (url: string) => {
  const t = await new THREE.TextureLoader().loadAsync(url)
  t.flipY = false; t.anisotropy = 8; t.needsUpdate = true
  return t
}
let largo: Promise<Rilievo | null> | null = null
/** Uno per tutte le tappe; se non arriva, oltre il bordo si resta sull'ultima fila dei monti fini, come prima. */
const caricaLargo = () => largo ??= Promise.all([leggiQuote('./piste/monti-largo-quote.webp'), trama('./piste/monti-largo-normali.webp'), trama('./piste/monti-largo-colori.webp')])
  .then(([quote, normali, colori]) => ({ quote, normali, colori })).catch(() => { largo = null; return null })

/** Si scarica una volta per zona; se manca, la scena usa la griglia larga della tappa. */
export function caricaMonti(zona = '', fini = false) {
  if (!ZONE[zona]) zona = ''
  const chiave = zona + (fini ? '+' : ''), già = pronti.get(chiave)
  if (già) return già
  const nome = zona ? `monti-${zona}` : 'monti'
  const p = (async () => {
    const [quote, normali, colori, l] = await Promise.all([
      leggiQuote(`./piste/${nome}-quote.webp`),
      trama(`./piste/${nome}-normali${fini ? '-fini' : ''}.webp`),
      trama(`./piste/${nome}-colori${fini ? '-fini' : ''}.webp`),
      caricaLargo(),
    ])
    return { quote, normali, colori, centro: ZONE[zona], largo: l }
  })().catch(() => { pronti.delete(chiave); return null })
  pronti.set(chiave, p)
  return p
}

/** Le uniformi del dipinto; servono anche al terreno vicino, che da lontano ha gli stessi boschi (scena.ts). */
export const uniformiMonti = (monti: Monti, ox: number, oz: number, t: Tavolozza, neve = 9000) => {
  const [lx, lz] = spostamentoLargo(monti, ox, oz)
  return {
    tNormali: { value: monti.normali }, tColori: { value: monti.colori }, uPrato: { value: t.prato }, uBosco: { value: t.bosco }, uRoccia: { value: t.roccia },
    uQuota: { value: new THREE.Vector3(neve, 0, 0) }, uDove: { value: new THREE.Vector3(ox, 0, oz) },
    // oltre il bordo dei monti fini: il rilievo largo (y = 1 se c'è)
    tNormaliL: { value: monti.largo?.normali ?? monti.normali }, tColoriL: { value: monti.largo?.colori ?? monti.colori }, uDoveL: { value: new THREE.Vector3(lx, monti.largo ? 1 : 0, lz) } }
}
/** Da dove sta la tappa rispetto ai monti fini (ox, oz) a dove sta rispetto al rilievo largo, in metri. */
const spostamentoLargo = (monti: Monti, ox: number, oz: number) => {
  const [c0, c1] = monti.centro, [l0, l1] = LARGO.centro
  // il punto della tappa, prima in gradi (con la proiezione dei monti fini), poi nella proiezione del largo
  const lon = c1 + ox / (111320 * Math.cos((c0 * Math.PI) / 180)), lat = c0 - oz / 110574
  return [(lon - l1) * 111320 * Math.cos((l0 * Math.PI) / 180), -(lat - l0) * 110574]
}
/** Quanto è spostata la tappa dal centro del rilievo, in metri. */
export const spostamento = (monti: Monti, origine: number[]) => [(origine[1] - monti.centro[1]) * 111320 * Math.cos((monti.centro[0] * Math.PI) / 180), -(origine[0] - monti.centro[0]) * 110574]

// Tutto il disegno è calcolato: una trama ripetuta, su versanti di chilometri, si vedrebbe a squame. Ogni grana sparisce
// quando diventa più piccola di un punto dello schermo, se no da lontano brulica.
export const RUMORE = `
  vec2 moG; vec3 moN; // pendenze del disegno fine e versante, per la luce
  float moH(vec2 p) { p = fract(p * vec2(0.1031, 0.1130)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x * 17.0); }
  // valore e pendenza
  vec3 moR(vec2 p) {
    p = mat2(0.8, 0.6, -0.6, 0.8) * p; vec2 i = floor(p), f = p - i, u = f * f * (3.0 - 2.0 * f), du = 6.0 * f * (1.0 - f);
    float a = moH(i), b = moH(i + vec2(1.0, 0.0)), c = moH(i + vec2(0.0, 1.0)), d = moH(i + 1.0);
    vec2 g = du * vec2(mix(b - a, d - c, u.y), mix(c - a, d - b, u.x));
    return vec3(mix(mix(a, b, u.x), mix(c, d, u.x), u.y), vec2(0.8 * g.x + 0.6 * g.y, -0.6 * g.x + 0.8 * g.y)); }
  // come sopra ma dritto: serve agli strati orizzontali e alle fessure verticali
  float moD(vec2 p) { vec2 i = floor(p), f = p - i, u = f * f * (3.0 - 2.0 * f); return mix(mix(moH(i), moH(i + vec2(1.0, 0.0)), u.x), mix(moH(i + vec2(0.0, 1.0)), moH(i + 1.0), u.x), u.y); }
  // le chiome viste dall'alto: dove sta il centro della più vicina, quanto è lontano, che albero è
  vec4 moChioma(vec2 p) { vec2 i = floor(p), f = p - i; vec4 m = vec4(0.0, 0.0, 9.0, 0.0);
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 c = vec2(float(x), float(y)); float h = moH(i + c), k = moH(i + c + 41.7); vec2 d = c + 0.15 + 0.7 * vec2(h, k) - f; float q = dot(d, d) * (0.75 + 0.6 * k); if (q < m.z) m = vec4(d, q, h); }
    return m; }
  // una parete: strati quasi orizzontali, fessure e colate verticali. p = lungo la parete, quota
  vec3 moParete(vec2 p, float px) {
    float v1 = 1.0 - smoothstep(5.0, 16.0, px), v2 = 1.0 - smoothstep(1.6, 6.0, px), storto = moD(p / vec2(160.0, 90.0)) * 34.0;
    float banchi = moD(vec2(p.x / 260.0, (p.y + storto) / 31.0)), strati = moD(vec2(p.x / 70.0, (p.y + storto) / 8.0));
    float canne = moD(vec2(p.x / 38.0, p.y / 210.0 + 3.0)), fessure = moD(vec2(p.x / 9.0 + storto * 0.06, p.y / 46.0)), colate = moD(vec2(p.x / 15.0, p.y / 340.0 + 9.0));
    float luce = 0.52 + 0.34 * banchi + 0.3 * canne + v1 * 0.34 * (strati - 0.5) + v1 * 0.4 * (fessure - 0.5) + v2 * 0.3 * (moD(p / vec2(2.6, 3.4)) - 0.5);
    luce *= 1.0 - 0.5 * v1 * smoothstep(0.3, 0.14, fessure) - 0.4 * smoothstep(0.66, 0.86, colate);
    return vec3(luce, smoothstep(0.62, 0.8, strati * 0.6 + banchi * 0.55), smoothstep(0.6, 0.85, moD(p / vec2(55.0, 80.0) + 5.0))); }
`
const DIPINTO = `
  vec2 q = vManP.xz, dove = (q + uDove.xz) / ${LATO.toFixed(1)} + 0.5, doveL = (q + uDoveL.xz) / ${LARGO.lato.toFixed(1)} + 0.5;
  vec3 M = texture2D(tColori, dove).rgb, V = texture2D(tNormali, dove).rgb;
  // sul bordo dei monti fini (l'ultimo chilometro) si passa al rilievo largo: oltre, l'ultima fila tirata faceva le righe
  vec2 bordoF = min(dove, 1.0 - dove); float fine = smoothstep(0.0, 0.03, min(bordoF.x, bordoF.y)) * uDoveL.y + (1.0 - uDoveL.y);
  M = mix(texture2D(tColoriL, doveL).rgb, M, fine); V = mix(texture2D(tNormaliL, doveL).rgb, V, fine);
  vec2 lato = V.rb * 2.0 - 1.0;
  vec3 N = vec3(lato.x, sqrt(max(0.04, 1.0 - dot(lato, lato))), lato.y); N = normalize(N);
  float px = sqrt(length(dFdx(vManP)) * length(dFdy(vManP))), cielo = V.g;
  vec3 r0 = moR(q / 420.0), r1 = moR(q / 120.0 + 7.3), r2 = moR(q / 34.0 + 3.1), r3 = moR(q / 10.0 + 1.7);
  float v2 = 1.0 - smoothstep(7.0, 22.0, px), v3 = 1.0 - smoothstep(2.0, 6.5, px);
  float sparso = (r1.x - 0.5) * 0.24 + (r2.x - 0.5) * 0.3 * v2 + (r3.x - 0.5) * 0.3 * v3;
  float parete = smoothstep(0.7, 0.55, N.y + sparso * 0.45), verde = smoothstep(0.46, 0.68, M.r + sparso) * (1.0 - parete);
  moG = r2.yz * 0.1 * v2;
  // ---- il bosco: una chioma accanto all'altra, macchie di conifere più scure, radure
  float conifere = smoothstep(0.32, 0.16, M.b + (r1.x - 0.5) * 0.3 + (r2.x - 0.5) * 0.16), prato = smoothstep(0.62, 0.78, M.b + sparso * 0.6);
  float misura = 9.0, vc = 1.0 - smoothstep(0.2, 0.62, px / misura), tondo = 0.62, albero = 0.5;
  #ifdef CHIOME
  if (vc > 0.01 && verde > 0.02 && prato < 0.98) { vec4 c = moChioma(q / 9.0 + (r3.yz - r2.yz) * 0.16); tondo = 1.0 - smoothstep(0.0, 0.44, c.z); albero = c.w; moG += c.xy * 1.1 * tondo * vc * (1.0 - prato) * verde; }
  #endif
  vec3 bosco = mix(uBosco, uPrato * vec3(0.86, 0.96, 0.72), 0.16 + 0.24 * r0.x + 0.2 * (r1.x - 0.5)) * mix(vec3(1.0), vec3(0.5, 0.66, 0.6), conifere);
  bosco *= mix(0.8, mix(0.34, 1.16, tondo) * (0.76 + 0.5 * albero), vc) * (0.72 + 0.66 * M.g) * (1.0 + (r2.x - 0.5) * 0.44 * v2 + (r3.x - 0.5) * 0.4 * v3 * (1.0 - vc * 0.6));
  vec3 erba = uPrato * (0.62 + 0.62 * M.g) * (1.0 + (r2.x - 0.5) * 0.24 * v2 + (r3.x - 0.5) * 0.2 * v3); erba = mix(erba, erba * vec3(1.12, 1.0, 0.72), r1.x * 0.6);
  vec3 vivo = mix(bosco, erba, prato);
  // ---- la roccia: calcare grigio chiaro, con gli strati, le fessure, le colate nere e l'erba sulle cenge
  vec3 calcare = mix(uRoccia, vec3(dot(uRoccia, vec3(0.333))), 0.6) * 1.6, nudo = calcare;
  if (verde < 0.98) {
    vec2 w = pow(abs(N.xz) + 0.001, vec2(3.0)); w /= w.x + w.y;
    vec3 P = w.x > 0.96 ? moParete(vec2(q.y, vManP.y), px) : w.y > 0.96 ? moParete(vec2(q.x, vManP.y), px) : moParete(vec2(q.y, vManP.y), px) * w.x + moParete(vec2(q.x + 57.0, vManP.y), px) * w.y;
    float ripido = smoothstep(0.86, 0.62, N.y), ghiaia = 0.9 + (r2.x - 0.5) * 0.36 * v2 + (r3.x - 0.5) * 0.4 * v3;
    nudo = calcare * mix(ghiaia, P.x * 1.12, ripido) * mix(0.62 + 0.8 * M.g, 0.86 + 0.3 * M.g, parete); nudo *= mix(vec3(1.0), vec3(1.14, 0.98, 0.78), P.z * 0.6 * ripido);
    nudo = mix(nudo, bosco * 0.9, P.y * 0.55 * smoothstep(0.3, 0.75, M.r) * ripido);
  }
  // ---- i paesi in fondo alla valle: tetti, strade e giardini invece di una macchia grigia
  float paese = smoothstep(0.93, 0.975, N.y) * smoothstep(1100.0, 900.0, vManP.y) * (1.0 - verde);
  if (paese > 0.01) {
    float va = 1.0 - smoothstep(5.0, 13.0, px), giro = floor(moH(floor(q / 260.0)) * 6.0) * 0.26; vec2 k = mat2(cos(giro), sin(giro), -sin(giro), cos(giro)) * q / vec2(24.0, 19.0), i = floor(k), f = abs(k - i - 0.5);
    float h = moH(i), h2 = moH(i + 17.3), finte = mix(1.0, smoothstep(uQuota.y - 150.0, uQuota.y + 150.0, length(q)), uDove.y), casa = step(f.x, 0.24 + 0.16 * h) * step(f.y, 0.22 + 0.16 * h2) * step(0.2, h) * finte;
    vec3 tetto = h2 < 0.6 ? vec3(0.36, 0.135, 0.075) * (0.7 + 0.6 * h) : h2 < 0.8 ? vec3(0.42, 0.4, 0.37) * (0.7 + 0.5 * h) : vec3(0.5, 0.43, 0.32);
    vec3 fuori = mix(vec3(0.24, 0.235, 0.225), uPrato * 0.62, step(0.42, moH(i + 5.1)));
    // dove le case ci sono davvero, fra l'una e l'altra ci sono giardini e prati, con qualche cortile: niente riquadri né tinta di tetti
    vec3 orti = mix(uPrato * (0.5 + 0.22 * r1.x), vec3(0.25, 0.245, 0.225), 0.2 + 0.25 * smoothstep(0.55, 0.8, r2.x)); fuori = mix(orti, fuori, finte);
    nudo = mix(nudo, mix(mix(orti, vec3(0.3, 0.235, 0.19), finte), mix(fuori, tetto * (k.y - i.y > 0.5 ? 1.12 : 0.8), casa), va) * (0.7 + 0.6 * M.g), paese);
  }
  diffuseColor.rgb = mix(nudo, vivo, verde);
  // nei canaloni arriva meno cielo: più scuri e un po' più freddi
  diffuseColor.rgb *= mix(vec3(0.46, 0.51, 0.58), vec3(1.08, 1.06, 1.02), smoothstep(0.3, 0.95, cielo));
  // la neve d'inverno: dalla quota in su, a chiazze sul bordo, meno sulle pareti e sui versanti al sole
  float cima = smoothstep(uQuota.x - 140.0, uQuota.x + 260.0, vManP.y + (r1.x - 0.5) * 320.0 + (r2.x - 0.5) * 160.0 * v2 - N.z * 170.0);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.8, 0.84, 0.9) * mix(0.8, 1.0, cielo), cima * (1.0 - parete * 0.72) * (1.0 - 0.35 * verde * (1.0 - prato) * (1.0 - tondo)));
  moN = N;`

/** La luce segue la mappa fine e il disegno, non i triangoli. */
function conRilievo(mat: THREE.MeshStandardMaterial) {
  const prima = mat.onBeforeCompile
  mat.onBeforeCompile = (sh, r) => {
    prima.call(mat, sh, r)
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>${RUMORE}`).replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      normal = normalize((viewMatrix * vec4(normalize(vec3(moN.x * 1.25 - moG.x, moN.y, moN.z * 1.25 - moG.y)), 0.0)).xyz);`)
  }
}

/** Le montagne della tappa, o null se il rilievo non è arrivato. */
export function creaMonti(monti: Monti, pista: Pista, t: Tavolozza, qualita: string, neve = 9000) {
  const { origine, lontano: L, terreno: T, acqua } = pista.dati, lago = acqua ?? 198, [ox, oz] = spostamento(monti, origine)
  const [lx, lz] = spostamentoLargo(monti, ox, oz)
  const leggi = (h: Float32Array, u: number, v: number) => {
    const gx = Math.min(M - 1.001, Math.max(0, u * (M - 1))), gz = Math.min(M - 1.001, Math.max(0, v * (M - 1)))
    const i = gx | 0, j = gz | 0, a = gx - i, b = gz - j, k = j * M + i
    return (h[k] * (1 - a) + h[k + 1] * a) * (1 - b) + (h[k + M] * (1 - a) + h[k + M + 1] * a) * b
  }
  // dentro i monti fini le loro quote; fuori il rilievo largo, che sul bordo ha le stesse (scripts/monti-largo.py)
  const quota = (x: number, z: number) => {
    const u = (x + ox) / LATO + 0.5, v = (z + oz) / LATO + 0.5
    if (!monti.largo || (u >= 0 && u <= 1 && v >= 0 && v <= 1)) return leggi(monti.quote, u, v)
    return leggi(monti.largo.quote, (x + lx) / LARGO.lato + 0.5, (z + lz) / LARGO.lato + 0.5)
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
  const mat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1, envMapIntensity: 0.6 })
  if (qualita !== 'bassa') mat.defines = { ...mat.defines, CHIOME: '' }
  // le mappe dicono che cosa c'è (bosco, prato, roccia, paese) e quanto è in ombra; il disegno fine è calcolato qui
  const u = uniformiMonti(monti, ox, oz, t, neve)
  tinteggia(mat, `monti-veri-${qualita}`, DIPINTO, u)
  conRilievo(mat)
  const m = new THREE.Mesh(geo, mat)
  m.name = 'montagne' // i nomi servono a meteo.ts
  m.userData.altezza = altezza // lago.ts ci appoggia le luci dei paesi
  m.userData.paesi = (raggio: number) => { u.uQuota.value.y = raggio; u.uDove.value.y = 1 } // fin lì le case ci sono davvero (paesi.ts)
  m.userData.neve = (quota: number) => { u.uQuota.value.x = quota } // la neve vera di adesso (neve-vera.ts)
  return m
}
