// Da un GLB pesantissimo (milioni di triangoli, un'unica trama) a un modello leggero da dare ad auto-meshy.mjs.
//
//   node scripts/auto-leggera.mjs <auto.glb> <cartella dei modelli>/<nome>/model.glb [triangoli]
//
// Semplifica la forma, rifà le uv da zero e ricalcola la trama guardando, punto per punto, il modello originale:
// così i colori restano al loro posto anche con cento volte meno triangoli. L'auto esce col muso verso +z.
// Le correzioni auto per auto (vernice al magenta, targhe e stemmi coperti) stanno in auto-ritocchi.json; con «bozza» in fondo si saltano.
//
// Servono, solo qui: npm i --no-save @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions meshoptimizer sharp three watlas three-mesh-bvh

import fs from 'node:fs'
import path from 'node:path'
import { Document, NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { weld } from '@gltf-transform/functions'
import { MeshoptSimplifier as M } from 'meshoptimizer'
import sharp from 'sharp'
import * as THREE from 'three'
import { MeshBVH } from 'three-mesh-bvh'
import * as watlas from 'watlas'

const [entra, esce, quanti = '26000', bozza] = process.argv.slice(2)
const nome = path.basename(path.dirname(esce)), T = 2048
await M.ready; await watlas.Initialize()

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS), d = await io.read(entra)
await d.transform(weld())
const pr = d.getRoot().listMeshes()[0].listPrimitives()[0], mat = pr.getMaterial()
const U0 = pr.getAttribute('TEXCOORD_0').getArray(), N0 = pr.getAttribute('NORMAL').getArray(), I0 = new Uint32Array(pr.getIndices().getArray())
const gira = (A) => { const B = new Float32Array(A.length); for (let i = 0; i < A.length; i += 3) { B[i] = A[i + 2]; B[i + 1] = A[i + 1]; B[i + 2] = -A[i] } return B } // il muso era a -x
const P0 = gira(pr.getAttribute('POSITION').getArray()), Nr = gira(N0)

// ---- la forma, con meno triangoli
const attr = new Float32Array(P0.length); attr.set(Nr)
const [I1, errore] = M.simplifyWithAttributes(I0, P0, 3, attr, 3, [0.4, 0.4, 0.4], null, +quanti * 3, 0.03, ['Permissive', 'Prune'])
// vertici riuniti per posizione, poi normali con spigolo a 38 gradi
const mappa = new Map(), P1 = [], J = []
for (const v of I1) { const k = [0, 1, 2].map((q) => Math.round(P0[v * 3 + q] * 1e5)).join(); if (!mappa.has(k)) { mappa.set(k, P1.length / 3); P1.push(P0[v * 3], P0[v * 3 + 1], P0[v * 3 + 2]) } J.push(mappa.get(k)) }
const F = []; for (let t = 0; t < J.length; t += 3) if (J[t] !== J[t + 1] && J[t + 1] !== J[t + 2] && J[t] !== J[t + 2]) F.push(J[t], J[t + 1], J[t + 2])

// ---- uv nuove
const atlante = new watlas.Atlas()
atlante.addMesh({ vertexPositionData: new Float32Array(P1), vertexCount: P1.length / 3, vertexPositionStride: 12, indexData: new Uint32Array(F), indexCount: F.length })
atlante.generate({ maxIterations: 2 }, { resolution: T, padding: 4, bilinear: true })
const me = atlante.getMesh(0), W = atlante.width, H = atlante.height, nv = me.vertexCount, P = new Float32Array(nv * 3), UV = new Float32Array(nv * 2), orig = new Uint32Array(nv), I = new Uint32Array(me.indexCount)
me.getIndexArray(I)
for (let i = 0; i < nv; i++) { const v = me.getVertex(i); orig[i] = v.xref; for (let q = 0; q < 3; q++) P[i * 3 + q] = P1[v.xref * 3 + q]; UV[i * 2] = v.uv[0] / W; UV[i * 2 + 1] = v.uv[1] / H }
const faccia = new Float32Array(I.length), intorno = new Map()
for (let t = 0; t < I.length; t += 3) {
  const [a, b, c] = [I[t], I[t + 1], I[t + 2]].map((v) => new THREE.Vector3().fromArray(P, v * 3)), n = b.sub(a).cross(c.sub(a)); n.toArray(faccia, t)
  for (let q = 0; q < 3; q++) { const o = orig[I[t + q]]; (intorno.get(o) ?? intorno.set(o, []).get(o)).push(t) }
}
// un vertice per angolo dove lo spigolo è vivo
const Pf = [], Nf = [], Uf = [], If = [], chi = new Map()
const u1 = new THREE.Vector3(), u2 = new THREE.Vector3(), som = new THREE.Vector3()
for (let t = 0; t < I.length; t += 3) for (let q = 0; q < 3; q++) {
  const v = I[t + q]; u1.fromArray(faccia, t).normalize(); som.set(0, 0, 0)
  for (const k of intorno.get(orig[v])) { u2.fromArray(faccia, k); const l = u2.length(); if (l && u2.dot(u1) / l > 0.788) som.add(u2) }
  som.normalize(); const k = `${v},${som.toArray().map((x) => x.toFixed(2)).join()}`
  if (!chi.has(k)) { chi.set(k, Pf.length / 3); Pf.push(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]); Nf.push(...som.toArray()); Uf.push(UV[v * 2], UV[v * 2 + 1]) }
  If.push(chi.get(k))
}

// ---- la trama, guardando l'originale
const g0 = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(P0, 3)).setIndex(new THREE.BufferAttribute(I0.slice(), 1))
const bvh = new MeshBVH(g0, { maxLeafSize: 8 }), Ib = g0.index.array
const leggi = async (t) => { const { data, info } = await sharp(Buffer.from(t.getImage())).removeAlpha().raw().toBuffer({ resolveWithObject: true }); return { data, w: info.width, h: info.height } }
const col = await leggi(mat.getBaseColorTexture()), ruv = await leggi(mat.getMetallicRoughnessTexture())
const punta = (im, u, v, o, k) => { // bilineare
  const x = u * im.w - 0.5, y = v * im.h - 0.5, x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0, c = (a, m) => Math.min(m - 1, Math.max(0, a))
  for (let q = 0; q < 3; q++) { const g = (a, b) => im.data[(c(b, im.h) * im.w + c(a, im.w)) * 3 + q]; o[k + q] = (g(x0, y0) * (1 - fx) + g(x0 + 1, y0) * fx) * (1 - fy) + (g(x0, y0 + 1) * (1 - fx) + g(x0 + 1, y0 + 1) * fx) * fy }
}
const C = Buffer.alloc(T * T * 3), R = Buffer.alloc(T * T * 3), dove = new Float32Array(T * T * 3), norm = new Float32Array(T * T * 3), pieno = new Uint8Array(T * T)
const p = new THREE.Vector3(), n = new THREE.Vector3(), hit = {}, A = new THREE.Vector3(), B = new THREE.Vector3(), Q = new THREE.Vector3(), bar = new THREE.Vector3()
for (let t = 0; t < If.length; t += 3) {
  const v = [If[t], If[t + 1], If[t + 2]], x = v.map((q) => Uf[q * 2] * T - 0.5), y = v.map((q) => Uf[q * 2 + 1] * T - 0.5), D = (y[1] - y[2]) * (x[0] - x[2]) + (x[2] - x[1]) * (y[0] - y[2])
  if (Math.abs(D) < 1e-9) continue
  for (let j = Math.max(0, Math.floor(Math.min(...y))); j <= Math.min(T - 1, Math.ceil(Math.max(...y))); j++) for (let i = Math.max(0, Math.floor(Math.min(...x))); i <= Math.min(T - 1, Math.ceil(Math.max(...x))); i++) {
    let l0 = ((y[1] - y[2]) * (i - x[2]) + (x[2] - x[1]) * (j - y[2])) / D, l1 = ((y[2] - y[0]) * (i - x[2]) + (x[0] - x[2]) * (j - y[2])) / D, l2 = 1 - l0 - l1
    const k = j * T + i, in_ = l0 >= 0 && l1 >= 0 && l2 >= 0
    if (l0 < -0.3 || l1 < -0.3 || l2 < -0.3 || (pieno[k] === 2) || (!in_ && pieno[k])) continue
    p.set(0, 0, 0); n.set(0, 0, 0)
    ;[l0, l1, l2].forEach((l, q) => { p.x += l * Pf[v[q] * 3]; p.y += l * Pf[v[q] * 3 + 1]; p.z += l * Pf[v[q] * 3 + 2]; n.x += l * Nf[v[q] * 3]; n.y += l * Nf[v[q] * 3 + 1]; n.z += l * Nf[v[q] * 3 + 2] })
    n.normalize(); p.toArray(dove, k * 3); n.toArray(norm, k * 3); p.addScaledVector(n, 0.004)
    const h = bvh.closestPointToPoint(p, hit); if (!h) continue
    const f = h.faceIndex * 3, a = Ib[f], b = Ib[f + 1], c = Ib[f + 2]
    THREE.Triangle.getBarycoord(h.point, A.fromArray(P0, a * 3), B.fromArray(P0, b * 3), Q.fromArray(P0, c * 3), bar)
    const uu = U0[a * 2] * bar.x + U0[b * 2] * bar.y + U0[c * 2] * bar.z, vv_ = U0[a * 2 + 1] * bar.x + U0[b * 2 + 1] * bar.y + U0[c * 2 + 1] * bar.z
    punta(col, uu, vv_, C, k * 3); punta(ruv, uu, vv_, R, k * 3); pieno[k] = in_ ? 2 : 1
  }
}

// ---- ritocchi: qui x è la sinistra dell'auto, y l'alto, z il muso; l'auto è lunga 1,9
const MAG = [224, 16, 154], nelBox = (x, y, z, b) => Math.abs(x) >= b[0] && Math.abs(x) <= b[1] && y >= b[2] && y <= b[3] && z >= b[4] && z <= b[5]
const nelCerchio = (x, y, z, [cx, cy, r, a, b]) => z >= a && z <= b && Math.hypot(x - cx, y - cy) < r
const RITOCCHI = fs.existsSync(new URL('./auto-ritocchi.json', import.meta.url)) ? JSON.parse(fs.readFileSync(new URL('./auto-ritocchi.json', import.meta.url), 'utf8')) : {}
const rit = RITOCCHI[nome]
const dentroPoli = (x, y, p) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > y) !== (p[j][1] > y) && x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c }
// zone a poligono: «lato» = visto di fianco, punti (z, y); altrimenti visto davanti o dietro, punti (|x|, y); `tra` = limiti dell'altra misura
const nelPoli = (x, y, z, g) => g.lato ? x >= g.tra[0] && x <= g.tra[1] && dentroPoli(z, y, g.p) : z >= g.tra[0] && z <= g.tra[1] && dentroPoli(x, y, g.p)
const li = (a, b, v) => { const s = Math.min(1, Math.max(0, (v - a) / (b - a))); return s * s * (3 - 2 * s) }
if (rit && !bozza) {
  const peso = new Float32Array(T * T), luce = []
  for (let k = 0; k < T * T; k++) {
    if (!pieno[k]) continue
    const o = k * 3, x = Math.abs(dove[o]), y = dove[o + 1], z = dove[o + 2]
    const pezza = rit.pezze.find((b) => (b.cerchio ? nelCerchio(x, y, z, b.cerchio) : b.p ? nelPoli(x, y, z, b) : nelBox(x, y, z, b.dove))), ruota = x > (rit.ruotaX ?? 0.2) && rit.ruote.find(([cy, cz, r]) => Math.hypot(y - cy, z - cz) < r)
    const tinta = pezza ? pezza.colore : ruota && Math.hypot(y - ruota[0], z - ruota[1]) < rit.mozzi[0] ? rit.mozzi[1] : null
    if (tinta) { for (let q = 0; q < 3; q++) C[o + q] = (tinta === 'vernice' ? MAG : tinta)[q]; R[o] = 255; R[o + 1] = tinta === 'vernice' ? 90 : 170; R[o + 2] = 0; continue }
    const alta = Math.max(C[o], C[o + 1], C[o + 2]), colorito = alta ? 1 - Math.min(C[o], C[o + 1], C[o + 2]) / alta : 0 // una zona di `salva` può avere un settimo numero: oltre quella saturazione non si salva
    if (ruota || rit.salva.some((b) => nelBox(x, y, z, b) && colorito <= (b[6] ?? 1)) || rit.tondi.some(([cx, cy, rx, ry, a, b]) => z > a && z < b && ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 < 1) || rit.poligoni.some((g) => z > g.z[0] && z < g.z[1] && dentroPoli(x, y, g.p))) continue
    const [r, g, b] = [C[o], C[o + 1], C[o + 2]], mx = Math.max(r, g, b), sat = mx ? (mx - Math.min(r, g, b)) / mx : 0
    // livrea di tanti colori (nata: 'livrea'): si rivernicia tutto, restano i neri e, con `grigi`, i metalli
    if (rit.nata === 'livrea') { if (!(mx < 62 && sat < 0.55) && !(rit.grigi && sat < 0.1 && mx < rit.grigi)) { peso[k] = 1; C[o] = C[o + 1] = C[o + 2] = 200; luce.push(200) } continue }
    peso[k] = rit.nata === 'rossa' ? li(...(rit.sat ?? [0.45, 0.65]), sat) * li(35, 70, r) * +(r === mx) : rit.nata === 'blu' ? li(0.4, 0.6, sat) * li(40, 75, b) * +(b === mx) : li(rit.soglia[0], rit.soglia[1], mx) * (1 - li(0.12, 0.22, sat))
    if (peso[k] > 0.9) luce.push(mx)
  }
  luce.sort((a, b) => a - b); const rif = luce[luce.length >> 1]
  for (let k = 0; k < T * T; k++) if (peso[k]) { const o = k * 3, l = Math.min(1.1, Math.max(C[o], C[o + 1], C[o + 2]) / rif); for (let q = 0; q < 3; q++) C[o + q] = Math.min(255, C[o + q] * (1 - peso[k]) + MAG[q] * l * peso[k]) }
  console.log(`  vernice nata di luce ${rif}, ${(luce.length / T / T * 100).toFixed(0)}% della trama`)
}
// si allargano i bordi delle isole, contro le cuciture
for (let g = 0; g < 6; g++) { const pp = pieno.slice(); for (let j = 1; j < T - 1; j++) for (let i = 1; i < T - 1; i++) { const k = j * T + i; if (pp[k]) continue; for (const q of [k - 1, k + 1, k - T, k + T]) if (pp[q]) { for (let c = 0; c < 3; c++) { C[k * 3 + c] = C[q * 3 + c]; R[k * 3 + c] = R[q * 3 + c] } pieno[k] = 1; break } } }

// ---- stemmi in rilievo: i punti dentro il cerchio scendono sulla lamiera che c'è intorno (piano ai minimi quadrati, curvo in x)
if (rit && !bozza) for (const [cx, cy, r, a, b] of rit.spiana ?? []) {
  const verso = a > 0 ? 1 : -1, M = Array.from({ length: 4 }, () => new Array(5).fill(0)), dentro = []
  for (let i = 0; i < Pf.length; i += 3) {
    const x = Pf[i] - cx, y = Pf[i + 1] - cy, z = Pf[i + 2], q = Math.hypot(x, y)
    if (z < a || z > b || Nf[i + 2] * verso < 0.5) { if (z >= a && z <= b && q < r) dentro.push(i); continue }
    if (q < r) { dentro.push(i); continue }
    if (q > r * 2) continue
    const v = [1, x * x, y, y * y]; for (let j = 0; j < 4; j++) { for (let k = 0; k < 4; k++) M[j][k] += v[j] * v[k]; M[j][4] += v[j] * z }
  }
  for (let j = 0; j < 4; j++) { M[j][j] += 1e-9; for (let k = 0; k < 4; k++) if (k !== j) { const f = M[k][j] / M[j][j]; for (let m = 0; m < 5; m++) M[k][m] -= f * M[j][m] } }
  const [k0, kx, ky, kyy] = M.map((v, j) => v[4] / v[j])
  let saltati = 0
  for (const i of dentro) {
    const x = Pf[i] - cx, y = Pf[i + 1] - cy; if (Math.abs(Pf[i + 2] - (k0 + kx * x * x + ky * y + kyy * y * y)) > 0.06) { saltati++; continue }
    Pf[i + 2] = k0 + kx * x * x + ky * y + kyy * y * y
    const n = [-2 * kx * x * verso, -(ky + 2 * kyy * y) * verso, verso], l = Math.hypot(...n); for (let q = 0; q < 3; q++) Nf[i + q] = n[q] / l
  }
  console.log(`  spianati ${dentro.length - saltati} punti di ${dentro.length}`)
}

const out = new Document(), buf = out.createBuffer(), acc = (a, t) => out.createAccessor().setArray(a).setType(t).setBuffer(buf), png = (b) => sharp(b, { raw: { width: T, height: T, channels: 3 } }).png().toBuffer()
const m = out.createMaterial('auto').setBaseColorTexture(out.createTexture('base').setImage(await png(C)).setMimeType('image/png')).setMetallicRoughnessTexture(out.createTexture('ruvido').setImage(await png(R)).setMimeType('image/png')).setMetallicFactor(1).setRoughnessFactor(1)
out.createScene().addChild(out.createNode('auto').setMesh(out.createMesh().addPrimitive(out.createPrimitive().setMaterial(m).setIndices(acc(new Uint32Array(If), 'SCALAR'))
  .setAttribute('POSITION', acc(new Float32Array(Pf), 'VEC3')).setAttribute('NORMAL', acc(new Float32Array(Nf), 'VEC3')).setAttribute('TEXCOORD_0', acc(new Float32Array(Uf), 'VEC2')))))
fs.mkdirSync(path.dirname(esce), { recursive: true }); await new NodeIO().write(esce, out)
console.log(nome, I0.length / 3, '->', If.length / 3, 'triangoli, errore', errore.toFixed(4), 'atlante', W, H, 'coperto', (pieno.reduce((a, b) => a + !!b, 0) / T / T * 100).toFixed(0) + '%')
