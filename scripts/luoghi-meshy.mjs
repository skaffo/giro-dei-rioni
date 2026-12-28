// I luoghi simbolo: dai modelli Meshy a public/luoghi/<nome>.glb, ognuno con due copie, «vicino» e «lontano» (LOD).
//
//   npm i --no-save @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions meshoptimizer sharp
//   node scripts/luoghi-meshy.mjs <cartella dei modelli> [nome,nome…]      (legge <cartella>/<nome>/model.glb)
//
// Il modello esce centrato, con la base a quota zero e la facciata verso +z; la misura vera (altezza, pianta) e il punto
// sulla mappa li mette src/luoghi.ts. Si tengono il colore e le normali, non il metallo: sono pietra e intonaco.

import fs from 'node:fs'
import { Logger, NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { dedup, flatten, join, meshopt, prune, simplify, textureCompress, weld } from '@gltf-transform/functions'
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer'
import sharp from 'sharp'

/** giro = gradi attorno all'asse verticale per mettere la facciata verso +z; vicino/lontano = triangoli; trama = lato */
const COSE = {
  'san-nicolo': { giro: 0, vicino: 14000, lontano: 1800, trama: 1024 },
  'torre-viscontea': { giro: 0, vicino: 16000, lontano: 1500, trama: 1024 },
  'manzoni': { giro: 0, vicino: 20000, lontano: 2000, trama: 1024 },
  'pescarenico': { giro: 0, vicino: 20000, lontano: 2000, trama: 1024 },
  'innominato': { giro: 0, vicino: 16000, lontano: 3000, trama: 1024 },
  'vittoria': { giro: 0, vicino: 20000, lontano: 2000, trama: 1024 },
  'lucia': { giro: 0, vicino: 6000, lontano: 800, trama: 512 },
}
const extra = fs.existsSync(new URL('./luoghi-meshy.json', import.meta.url)) ? JSON.parse(fs.readFileSync(new URL('./luoghi-meshy.json', import.meta.url), 'utf8')) : {}
Object.assign(COSE, extra)

const radice = new URL('..', import.meta.url).pathname, cartella = process.argv[2], solo = process.argv[3]?.split(',')
if (!cartella) { console.error('uso: node scripts/luoghi-meshy.mjs <cartella dei modelli> [nome,nome…]'); process.exit(1) }
await Promise.all([MeshoptEncoder.ready, MeshoptSimplifier.ready])
const io = new NodeIO().setLogger(new Logger(Logger.Verbosity.WARN)).registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder })
fs.mkdirSync(`${radice}public/luoghi`, { recursive: true })

/** Un modello letto, in una sola mesh, girato, centrato e semplificato fino a `tri` triangoli. */
async function prepara(file, C, tri, errore) {
  const doc = await io.read(file)
  await doc.transform(flatten(), dedup(), join(), weld())
  const nodo = doc.getRoot().listNodes().find((n) => n.getMesh()), M = nodo.getWorldMatrix()
  const g = (C.giro * Math.PI) / 180, c = Math.cos(g), s = Math.sin(g)
  for (const pr of nodo.getMesh().listPrimitives()) {
    const P = pr.getAttribute('POSITION'), N = pr.getAttribute('NORMAL'), v = []
    for (let i = 0; i < P.getCount(); i++) {
      P.getElement(i, v)
      const x = M[0] * v[0] + M[4] * v[1] + M[8] * v[2] + M[12], y = M[1] * v[0] + M[5] * v[1] + M[9] * v[2] + M[13], z = M[2] * v[0] + M[6] * v[1] + M[10] * v[2] + M[14]
      P.setElement(i, [x * c + z * s, y, -x * s + z * c])
      if (N) { N.getElement(i, v); const nx = M[0] * v[0] + M[4] * v[1] + M[8] * v[2], ny = M[1] * v[0] + M[5] * v[1] + M[9] * v[2], nz = M[2] * v[0] + M[6] * v[1] + M[10] * v[2], l = Math.hypot(nx, ny, nz) || 1; N.setElement(i, [(nx * c + nz * s) / l, ny / l, (-nx * s + nz * c) / l]) }
    }
  }
  nodo.setMatrix([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1])
  // centrato in pianta, base a zero
  const min = [1e9, 1e9, 1e9], max = [-1e9, -1e9, -1e9], v = []
  for (const pr of nodo.getMesh().listPrimitives()) { const P = pr.getAttribute('POSITION'); for (let i = 0; i < P.getCount(); i++) { P.getElement(i, v); for (let j = 0; j < 3; j++) { min[j] = Math.min(min[j], v[j]); max[j] = Math.max(max[j], v[j]) } } }
  const o = [(min[0] + max[0]) / 2, min[1], (min[2] + max[2]) / 2]
  for (const pr of nodo.getMesh().listPrimitives()) { const P = pr.getAttribute('POSITION'); for (let i = 0; i < P.getCount(); i++) { P.getElement(i, v); P.setElement(i, [v[0] - o[0], v[1] - o[1], v[2] - o[2]]) } }
  let ora = 0
  for (const pr of nodo.getMesh().listPrimitives()) ora += (pr.getIndices()?.getCount() ?? pr.getAttribute('POSITION').getCount()) / 3
  if (ora > tri) await doc.transform(simplify({ simplifier: MeshoptSimplifier, ratio: tri / ora, error: errore, lockBorder: false }))
  for (const m of doc.getRoot().listMaterials()) {
    m.setMetallicFactor(0).setRoughnessFactor(0.9).setMetallicRoughnessTexture(null).setOcclusionTexture(null).setEmissiveTexture(null).setEmissiveFactor([0, 0, 0])
  }
  await doc.transform(prune())
  return { doc, nodo, misure: max.map((q, j) => q - min[j]) }
}

/** La copia da lontano: la stessa forma saldata senza cuciture di trama e semplificata a C.lontano triangoli; a ogni
 *  vertice il colore della trama nel punto originale più vicino (da sRGB a lineare, come vuole glTF). */
async function lontano(file, C) {
  const { doc, nodo } = await prepara(file, C, Infinity, 0)
  const pr = nodo.getMesh().listPrimitives()[0], P = pr.getAttribute('POSITION'), U = pr.getAttribute('TEXCOORD_0')
  const tex = doc.getRoot().listMaterials()[0]?.getBaseColorTexture()
  const { data, info } = await sharp(Buffer.from(tex.getImage())).resize(512, 512).removeAlpha().raw().toBuffer({ resolveWithObject: true })
  const lin = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4 }
  // colori dei vertici originali, in una griglia per trovare il più vicino
  const n = P.getCount(), pos = new Float32Array(n * 3), col = new Float32Array(n * 3), v = [], griglia = new Map(), passo = 0.01
  for (let i = 0; i < n; i++) {
    P.getElement(i, v); pos.set(v, i * 3)
    U.getElement(i, v)
    const x = Math.min(info.width - 1, Math.max(0, Math.floor(v[0] * info.width))), y = Math.min(info.height - 1, Math.max(0, Math.floor(v[1] * info.height))), k = (y * info.width + x) * 3
    col[i * 3] = lin(data[k]); col[i * 3 + 1] = lin(data[k + 1]); col[i * 3 + 2] = lin(data[k + 2])
    const c = `${Math.floor(pos[i * 3] / passo)},${Math.floor(pos[i * 3 + 1] / passo)},${Math.floor(pos[i * 3 + 2] / passo)}`
    if (!griglia.has(c)) griglia.set(c, i)
  }
  // solo la forma: si salda e si semplifica davvero
  for (const s of pr.listSemantics()) if (s !== 'POSITION') pr.setAttribute(s, null)
  await doc.transform(weld())
  let ora = (pr.getIndices()?.getCount() ?? 0) / 3
  await doc.transform(simplify({ simplifier: MeshoptSimplifier, ratio: Math.min(1, C.lontano / ora), error: 0.5, lockBorder: false }))
  const Q = pr.getAttribute('POSITION'), m = Q.getCount(), posizioni = new Float32Array(m * 3), colori = new Float32Array(m * 3)
  for (let i = 0; i < m; i++) {
    Q.getElement(i, v); posizioni.set(v, i * 3)
    let best = -1
    for (let r = 0; r < 6 && best < 0; r++) {
      const cx = Math.floor(v[0] / passo), cy = Math.floor(v[1] / passo), cz = Math.floor(v[2] / passo); let bd = Infinity
      for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) for (let c = -r; c <= r; c++) {
        const j = griglia.get(`${cx + a},${cy + b},${cz + c}`); if (j === undefined) continue
        const d = (pos[j * 3] - v[0]) ** 2 + (pos[j * 3 + 1] - v[1]) ** 2 + (pos[j * 3 + 2] - v[2]) ** 2; if (d < bd) { bd = d; best = j }
      }
    }
    if (best >= 0) colori.set(col.subarray(best * 3, best * 3 + 3), i * 3); else colori.fill(0.5, i * 3, i * 3 + 3)
  }
  return { posizioni, colori, indici: new Uint32Array(pr.getIndices().getArray()) }
}

for (const [nome, C] of Object.entries(COSE)) {
  if (solo && !solo.includes(nome)) continue
  const file = `${cartella}/${nome}/model.glb`
  if (!fs.existsSync(file)) { console.log(`${nome}: manca ${file}`); continue }
  const A = await prepara(file, C, C.vicino, 0.01), B = await lontano(file, C)
  A.nodo.setName('vicino')
  // la copia lontana: pochi triangoli col colore nei vertici (preso dalla trama), senza trame né normali (le fa il gioco)
  const scena = A.doc.getRoot().listScenes()[0], buf = A.doc.getRoot().listBuffers()[0]
  const tinta = A.doc.createMaterial('lontano').setMetallicFactor(0).setRoughnessFactor(0.9)
  const pr = A.doc.createPrimitive().setMaterial(tinta)
    .setAttribute('POSITION', A.doc.createAccessor().setType('VEC3').setArray(B.posizioni).setBuffer(buf))
    .setAttribute('COLOR_0', A.doc.createAccessor().setType('VEC3').setArray(B.colori).setBuffer(buf))
    .setIndices(A.doc.createAccessor().setType('SCALAR').setArray(B.indici).setBuffer(buf))
  scena.addChild(A.doc.createNode('lontano').setMesh(A.doc.createMesh('lontano').addPrimitive(pr)))
  await A.doc.transform(
    textureCompress({ encoder: sharp, targetFormat: 'webp', slots: /^baseColor/, resize: [C.trama, C.trama], quality: 68 }),
    textureCompress({ encoder: sharp, targetFormat: 'webp', slots: /^normal/, resize: [C.trama / 2, C.trama / 2], quality: 75 }),
    prune(), meshopt({ encoder: MeshoptEncoder, level: 'high' }))
  const out = `${radice}public/luoghi/${nome}.glb`
  fs.writeFileSync(out, await io.writeBinary(A.doc))
  console.log(`${nome}: ${(fs.statSync(out).size / 1024).toFixed(0)} kB, misure del modello ${A.misure.map((x) => x.toFixed(2)).join(' × ')}`)
}
