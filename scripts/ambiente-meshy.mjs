// Pubblico, mezzi, cipressi, vita di strada e pezzi delle case: dai modelli Meshy a un solo file, public/ambiente/scena.glb.
//
//   node scripts/ambiente-meshy.mjs <cartella dei modelli>
//
// Ogni modello va in misura (altezza o lunghezza vera), coi piedi a quota zero, e tutte le trame finiscono in
// un'unica immagine: il gioco disegna tutto con una sola chiamata. I vestiti da ricolorare sono magenta.
// Servono gli stessi moduli di auto-meshy.mjs (fuori dal package.json).

import fs from 'node:fs'
import { Document, Logger, NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { dedup, flatten, join, meshopt, simplify, weld } from '@gltf-transform/functions'
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer'
import sharp from 'sharp'

/** alto o lungo in metri; dove = riquadro nella trama comune [x, y, lato]; resto = quanti triangoli tenere */
const COSE = {
  ambulanza: { lungo: 5.8, dove: [0, 0, 1024], resto: 0.55 }, carroattrezzi: { lungo: 7.6, dove: [1024, 0, 1024], resto: 0.55 },
  tifoso: { alto: 1.98, dove: [0, 1024, 512], resto: 0.38 }, tifosa: { alto: 1.68, dove: [512, 1024, 512], resto: 0.38 },
  signore: { alto: 1.74, dove: [1024, 1024, 512], resto: 0.38 }, ragazza: { alto: 1.9, dove: [1536, 1024, 512], resto: 0.38 },
  fotografo: { alto: 1.7, dove: [0, 1536, 512], resto: 0.38 }, commissario: { alto: 2.0, dove: [512, 1536, 512], resto: 0.45 },
  cipresso: { alto: 9, dove: [1024, 1536, 512], resto: 0.38 },
  // vita di strada (duro = spigoli netti, com'è nato)
  utilitaria: { lungo: 3.95, dove: [1536, 1536, 512] }, furgone: { lungo: 4.5, dove: [0, 2048, 512] },
  scooter: { lungo: 1.85, dove: [512, 2048, 512] }, tavolino: { alto: 2.45, dove: [1024, 2048, 512], duro: true },
  fontana: { alto: 1.75, dove: [1536, 2048, 512], duro: true }, cassonetti: { alto: 1.1, dove: [0, 2560, 512], duro: true },
  // pezzi delle case: `largo` in metri, il retro (la parete) sta a z = 0
  balcone: { largo: 2.5, dove: [512, 2560, 512], duro: true, muro: true }, portone: { largo: 1.95, dove: [1024, 2560, 512], duro: true, muro: true },
  tenda: { largo: 3.1, dove: [1536, 2560, 256], duro: true, muro: true }, fioriera: { largo: 1.15, dove: [1792, 2560, 256], duro: true, muro: true },
  comignolo: { alto: 1.9, dove: [1536, 2816, 256], duro: true },
}
const LARGA = 2048, ALTA = 3072
const radice = new URL('..', import.meta.url).pathname, cartella = process.argv[2]
await Promise.all([MeshoptEncoder.ready, MeshoptSimplifier.ready])
const io = new NodeIO().setLogger(new Logger(Logger.Verbosity.WARN)).registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder })
const fuori = new Document(), buf = fuori.createBuffer(), scena = fuori.createScene(), pezzi = []
const tinta = fuori.createTexture('base'), mat = fuori.createMaterial('ambiente').setBaseColorTexture(tinta).setMetallicFactor(0).setRoughnessFactor(0.8)

for (const [nome, C] of Object.entries(COSE)) {
  const doc = await io.read(`${cartella}/${nome}/model.glb`)
  // persone e alberi nascono a faccette: tolte le normali i vertici si saldano, si può semplificare, e poi le
  // normali si rifanno morbide. I mezzi restano come sono
  const morbido = !C.lungo && !C.duro
  if (morbido) for (const m of doc.getRoot().listMeshes()) for (const q of m.listPrimitives()) for (const s of q.listSemantics()) if (s === 'NORMAL' || s === 'TANGENT') q.setAttribute(s, null)
  await doc.transform(flatten(), dedup(), join(), weld())
  if (morbido) await doc.transform(simplify({ simplifier: MeshoptSimplifier, ratio: C.resto, error: 0.03 }))
  const nodo = doc.getRoot().listNodes().find((n) => n.getMesh()), M = nodo.getWorldMatrix(), pr = nodo.getMesh().listPrimitives()[0]
  const P = pr.getAttribute('POSITION'), N = pr.getAttribute('NORMAL'), U = pr.getAttribute('TEXCOORD_0'), n = P.getCount()
  const p = new Float32Array(n * 3), no = new Float32Array(n * 3), uv = new Float32Array(n * 2), v = [], min = [1e9, 1e9, 1e9], max = [-1e9, -1e9, -1e9]
  for (let i = 0; i < n; i++) {
    P.getElement(i, v)
    for (let j = 0; j < 3; j++) { const q = M[j] * v[0] + M[4 + j] * v[1] + M[8 + j] * v[2] + M[12 + j]; p[i * 3 + j] = q; min[j] = Math.min(min[j], q); max[j] = Math.max(max[j], q) }
    if (N) { N.getElement(i, v); no.set(v.slice(0, 3), i * 3) }
    U.getElement(i, v)
    const [x, y, l] = C.dove, dentro = (k) => Math.min(0.998, Math.max(0.002, k))
    uv[i * 2] = (x + dentro(v[0]) * l) / LARGA; uv[i * 2 + 1] = (y + dentro(v[1]) * l) / ALTA
  }
  const d = max.map((q, j) => q - min[j]), giro = C.lungo && d[0] > d[2]
  const k = C.lungo ? C.lungo / Math.max(d[0], d[2]) : C.largo ? C.largo / d[0] : C.alto / d[1]
  for (let i = 0; i < n; i++) {
    const x = (p[i * 3] - (min[0] + max[0]) / 2) * k, z = (p[i * 3 + 2] - (C.muro ? min[2] : (min[2] + max[2]) / 2)) * k
    p[i * 3 + 1] = (p[i * 3 + 1] - min[1]) * k
    p[i * 3] = giro ? z : x; p[i * 3 + 2] = giro ? -x : z
    if (giro) { const a = no[i * 3]; no[i * 3] = no[i * 3 + 2]; no[i * 3 + 2] = -a }
  }
  if (morbido) { // normali medie fra i vertici nello stesso punto, anche attraverso le cuciture della trama
    const I = pr.getIndices().getArray(), somma = new Map(), chi = (i) => `${p[i * 3].toFixed(3)},${p[i * 3 + 1].toFixed(3)},${p[i * 3 + 2].toFixed(3)}`
    for (let t = 0; t < I.length; t += 3) {
      const [A, B, D] = [I[t] * 3, I[t + 1] * 3, I[t + 2] * 3], e = [0, 1, 2].map((j) => p[B + j] - p[A + j]), f = [0, 1, 2].map((j) => p[D + j] - p[A + j])
      const c = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]]
      for (const i of [I[t], I[t + 1], I[t + 2]]) { const s = somma.get(chi(i)) ?? [0, 0, 0]; somma.set(chi(i), s.map((q, j) => q + c[j])) }
    }
    for (let i = 0; i < n; i++) { const s = somma.get(chi(i)) ?? [0, 1, 0], l = Math.hypot(...s) || 1; no.set(s.map((q) => q / l), i * 3) }
  }
  const a = (t, A) => fuori.createAccessor().setType(t).setArray(A).setBuffer(buf)
  const g = fuori.createPrimitive().setMaterial(mat).setAttribute('POSITION', a('VEC3', p)).setAttribute('NORMAL', a('VEC3', no)).setAttribute('TEXCOORD_0', a('VEC2', uv)).setIndices(a('SCALAR', new Uint16Array(pr.getIndices().getArray())))
  scena.addChild(fuori.createNode(nome).setMesh(fuori.createMesh(nome).addPrimitive(g)))
  pezzi.push({ input: await sharp(Buffer.from(pr.getMaterial().getBaseColorTexture().getImage())).removeAlpha().resize(C.dove[2], C.dove[2]).toBuffer(), left: C.dove[0], top: C.dove[1] })
  console.log(nome.padEnd(14), pr.getIndices().getCount() / 3, 'triangoli', d.map((q) => (q * k).toFixed(2)).join(' × '), giro ? 'girato' : '')
}
tinta.setMimeType('image/webp').setImage(await sharp({ create: { width: LARGA, height: ALTA, channels: 3, background: '#777' } }).composite(pezzi).webp({ quality: 84 }).toBuffer())
await fuori.transform(meshopt({ encoder: MeshoptEncoder, level: 'high' }))
fuori.createExtension(ALL_EXTENSIONS.find((e) => e.EXTENSION_NAME === 'EXT_texture_webp')).setRequired(true)
fs.mkdirSync(`${radice}public/ambiente`, { recursive: true })
await io.write(`${radice}public/ambiente/scena.glb`, fuori)
console.log((fs.statSync(`${radice}public/ambiente/scena.glb`).size / 1024).toFixed(0), 'kB')
