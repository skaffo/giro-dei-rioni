// Pubblico, mezzi, cipressi, vita di strada e pezzi delle case: dai modelli Meshy a un solo file, public/ambiente/scena.glb.
//
//   node scripts/ambiente-meshy.mjs <cartella dei modelli>
//
// Un pezzo che non è nella cartella si prende com'è dal scena.glb di prima (forma e trama): per aggiungere
// un modello basta la sua cartella, senza riscaricare tutti gli altri.
// Ogni modello va in misura (altezza o lunghezza vera), coi piedi a quota zero, e tutte le trame finiscono in
// un'unica immagine: il gioco disegna tutto con una sola chiamata. I vestiti da ricolorare sono magenta.
// Servono gli stessi moduli di auto-meshy.mjs (fuori dal package.json).

import fs from 'node:fs'
import { Document, Logger, NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { dedup, dequantize, flatten, join, meshopt, simplify, weld } from '@gltf-transform/functions'
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer'
import sharp from 'sharp'
import { compattaTriangoli } from './auto-compatta.mjs'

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
  // pubblico tranquillo (alza le braccia nello shader), con l'ombrello quando piove, col giaccone quando nevica;
  // `rosa`: tinte da portare al magenta giusto (Meshy a volte lo fa più rosso), in gradi
  uomo: { alto: 1.8, dove: [0, 3072, 512], resto: 0.18 }, donna: { alto: 1.67, dove: [512, 3072, 512], resto: 0.18 },
  giaccone: { alto: 1.8, dove: [1024, 3072, 512], resto: 0.18, rosa: [334, 357] },
  ombrello: { alto: 2.12, dove: [1536, 3072, 512], resto: 0.18, rosa: [334, 357] },
  impermeabile: { alto: 2.02, dove: [0, 3584, 512], resto: 0.18, rosa: [334, 357] },
  bandiera: { alto: 2.85, dove: [512, 3584, 512], resto: 0.18, rosa: [334, 357] },
  spalle: { alto: 2.3, dove: [1024, 3584, 512], triangoli: 3200, rosa: [300, 350] },
  // le facce di quartiere (`triangoli` = quanti tenerne)
  nonna: { alto: 1.58, dove: [0, 4096, 512], triangoli: 2600, rosa: [300, 358] }, alpino: { alto: 1.86, dove: [512, 4096, 512], triangoli: 2600, rosa: [300, 358] },
  fotografa: { alto: 1.7, dove: [1024, 4096, 512], triangoli: 2600, rosa: [300, 350] }, ragazzo: { alto: 1.7, dove: [1536, 4096, 512], triangoli: 2600, rosa: [300, 350] },
  cane: { alto: 1.78, dove: [0, 4608, 512], triangoli: 3000, rosa: [300, 350] }, ciclista: { alto: 1.84, dove: [512, 4608, 512], triangoli: 4200, rosa: [300, 350] },
  barista: { alto: 1.8, dove: [1024, 4608, 512], triangoli: 2600, rosa: [300, 350] },
  // animali: `lungo` li gira lungo z, `bestia` = forma morbida come le persone
  passeggio: { lungo: 0.95, dove: [1536, 4608, 256], bestia: true, triangoli: 1400 }, mucca: { lungo: 2.35, dove: [1536, 4864, 256], bestia: true, triangoli: 2200 },
  capriolo: { lungo: 1.2, dove: [1792, 4608, 256], bestia: true, triangoli: 1800 },
  // in montagna le pecore e le capre camosciate delle Alpi; in paese il gatto tigrato seduto sui muretti
  pecora: { lungo: 1.2, dove: [1024, 5120, 256], bestia: true, triangoli: 1800 }, capra: { lungo: 1.15, dove: [1280, 5120, 256], bestia: true, triangoli: 1800 },
  gatto: { alto: 0.34, dove: [1536, 5120, 256], bestia: true, triangoli: 1200 },
  // chi corre sul lungolago, in maglietta (magenta da ricolorare) e pantaloncini o leggings
  corridore: { alto: 1.78, dove: [1024, 5376, 512], triangoli: 2600, rosa: [300, 350] }, corritrice: { alto: 1.66, dove: [1536, 5376, 512], triangoli: 2600, rosa: [300, 350] },
  // il cane di casa: un pastore tricolore vero, con la bandana dei fenicotteri (due viste da foto, poi il modello)
  pastore: { lungo: 1.12, dove: [0, 5120, 1024], bestia: true, triangoli: 7000, bordi: true },
  // l'organizzazione e la premiazione
  cronometristi: { largo: 1.85, dove: [1536, 3584, 256], resto: 0.3 }, tribuna: { largo: 4.6, dove: [1792, 3584, 256], duro: true, resto: 0.4 },
  podio: { alto: 0.85, dove: [1536, 3840, 256], duro: true, resto: 0.25 },
  // lungo le strade di montagna
  cappelletta: { alto: 2.9, dove: [1792, 2816, 256], duro: true, resto: 0.4 }, legna: { largo: 2.8, dove: [1792, 3840, 256], duro: true, resto: 0.4 },
}
const LARGA = 2048, ALTA = 6144
const radice = new URL('..', import.meta.url).pathname, cartella = process.argv[2]
await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready, MeshoptSimplifier.ready])
const io = new NodeIO().setLogger(new Logger(Logger.Verbosity.WARN)).registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder })
const fuori = new Document(), buf = fuori.createBuffer(), scena = fuori.createScene(), pezzi = []
const tinta = fuori.createTexture('base'), mat = fuori.createMaterial('ambiente').setBaseColorTexture(tinta).setMetallicFactor(0).setRoughnessFactor(0.8)
const a = (t, A) => fuori.createAccessor().setType(t).setArray(A).setBuffer(buf)

// il file di prima: i pezzi senza cartella restano com'erano (la trama vecchia fa da fondo, in alto a sinistra)
const vecchio = fs.existsSync(`${radice}public/ambiente/scena.glb`) ? await io.read(`${radice}public/ambiente/scena.glb`) : null
let fondo = null, kV = 1
if (vecchio) {
  await vecchio.transform(dequantize())
  const img = Buffer.from(vecchio.getRoot().listTextures()[0].getImage()), { height } = await sharp(img).metadata()
  fondo = await sharp(img).removeAlpha().toBuffer(); kV = height / ALTA
}

/** Le ossa da un personaggio armato da Meshy (rig.glb nella cartella del modello), portate sui vertici del modello
 *  finale per vicinanza. Per ogni vertice: _RIG = (peso del braccio, dell'avambraccio, della testa, lato) e
 *  _PERNO = (spalla x, spalla y, gomito x, gomito y) di quel braccio, oppure (0, collo, 0, 0) per la testa.
 *  Tutto diviso per 4 (e il lato da -1…3 a 0…1): così sta fra 0 e 1 anche dopo la compressione. */
const liscio = (x, a, b) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
async function ossa(file, p, n, C) {
  const doc = await io.read(file), skin = doc.getRoot().listSkins()[0], nodo = doc.getRoot().listNodes().find((q) => q.getMesh() && q.getSkin())
  // un mesh con lo scheletro ignora la trasformazione del suo nodo (glTF): i vertici sono già in metri come le ossa
  const M = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1], pr = nodo.getMesh().listPrimitives()[0], P = pr.getAttribute('POSITION'), J = pr.getAttribute('JOINTS_0'), W = pr.getAttribute('WEIGHTS_0')
  const nomi = skin.listJoints().map((j) => j.getName()), giunto = (k) => skin.listJoints()[nomi.indexOf(k)].getWorldTranslation()
  const m = P.getCount(), q = new Float32Array(m * 3), min = [1e9, 1e9, 1e9], max = [-1e9, -1e9, -1e9], v = []
  for (let i = 0; i < m; i++) { P.getElement(i, v); for (let j = 0; j < 3; j++) { const t = M[j] * v[0] + M[4 + j] * v[1] + M[8 + j] * v[2] + M[12 + j]; q[i * 3 + j] = t; min[j] = Math.min(min[j], t); max[j] = Math.max(max[j], t) } }
  // stessa messa in misura del modello: centro in x e z, piedi a zero, alto C.alto
  const k = C.alto / (max[1] - min[1]), cx = (min[0] + max[0]) / 2, cz = (min[2] + max[2]) / 2
  const misura = ([x, y, z]) => [(x - cx) * k, (y - min[1]) * k, (z - cz) * k]
  for (let i = 0; i < m; i++) q.set(misura([q[i * 3], q[i * 3 + 1], q[i * 3 + 2]]), i * 3)
  const G = Object.fromEntries(['LeftArm', 'LeftForeArm', 'LeftHand', 'RightArm', 'RightForeArm', 'RightHand', 'neck'].map((g) => [g, misura(giunto(g))]))
  const braccio = { 1: ['LeftArm', 'LeftForeArm', 'LeftHand'], [-1]: ['RightArm', 'RightForeArm', 'RightHand'] }, testa = ['neck', 'Head', 'head_end', 'headfront']
  const rig = new Float32Array(n * 4), perno = new Float32Array(n * 4), jj = [], ww = []
  for (let i = 0; i < n; i++) {
    let best = 0, d = 1e9
    for (let j = 0; j < m; j++) { const e = (q[j * 3] - p[i * 3]) ** 2 + (q[j * 3 + 1] - p[i * 3 + 1]) ** 2 + (q[j * 3 + 2] - p[i * 3 + 2]) ** 2; if (e < d) { d = e; best = j } }
    J.getElement(best, jj); W.getElement(best, ww)
    const peso = (ossi) => jj.reduce((s, g, h) => s + (ossi.includes(nomi[g]) ? ww[h] : 0), 0)
    const sx = peso(braccio[1]), dx = peso(braccio[-1]), lato = sx > dx ? 1 : -1, t = peso(testa)
    // il busto non segue il braccio: sotto la spalla conta solo ciò che sta più in fuori dell'attaccatura
    const S0 = G[lato > 0 ? 'LeftArm' : 'RightArm'], ax = Math.abs(p[i * 3]), mano = G[lato > 0 ? 'LeftHand' : 'RightHand'][1]
    // …e niente sotto la punta delle dita (l'orlo del cappotto)
    const fuori = liscio(ax, Math.abs(S0[0]) * 0.92, Math.abs(S0[0]) * 1.12) * liscio(p[i * 3 + 1], mano - 0.24, mano - 0.16)
    const b = Math.max(sx, dx) * fuori, avanti = peso(braccio[lato].slice(1)) * fuori
    if (b > 0.02) {
      const S = G[lato > 0 ? 'LeftArm' : 'RightArm'], E = G[lato > 0 ? 'LeftForeArm' : 'RightForeArm']
      rig.set([b / 4, avanti / 4, 0, (lato + 1) / 4], i * 4); perno.set([Math.abs(S[0]) / 4, S[1] / 4, Math.abs(E[0]) / 4, E[1] / 4], i * 4)
    } else if (t > 0.02) { rig.set([0, 0, t / 4, 0.25], i * 4); perno.set([0, G.neck[1] / 4, 0, 0], i * 4) }
    else rig.set([0, 0, 0, 0.25], i * 4)
  }
  return { rig, perno }
}

/** Porta al magenta (328°) le tinte fra `da` e `a` gradi, se sono vive: la saturazione e la luce restano. */
async function rosa(png, [da, al]) {
  const { data, info } = await sharp(png).removeAlpha().raw().toBuffer({ resolveWithObject: true })
  for (let i = 0; i < data.length; i += 3) {
    const r = data[i], g = data[i + 1], b = data[i + 2], M = Math.max(r, g, b), m = Math.min(r, g, b)
    if (M < 50 || (M - m) / M < 0.42 || M !== r) continue
    const h = ((((g - b) / (M - m)) * 60) + 360) % 360
    if (h < da || h > al) continue
    // a 328° il blu sta al 73% fra il minimo e il massimo, il verde al minimo
    data[i + 1] = m; data[i + 2] = Math.round(m + (M - m) * 0.73)
  }
  return sharp(data, { raw: info }).png().toBuffer()
}

/** Allarga i colori oltre il bordo dei pezzi della trama: senza, rimpicciolendola, il fondo sbava nelle cuciture. */
async function bordi(png, U, I) {
  const { data, info } = await sharp(png).removeAlpha().raw().toBuffer({ resolveWithObject: true }), { width: w, height: h } = info, pieno = new Uint8Array(w * h)
  for (let t = 0; t < I.length; t += 3) {
    const [x0, y0, x1, y1, x2, y2] = [0, 1, 2].flatMap((j) => { const v = U.getElement(I[t + j], []); return [v[0] * w - 0.5, v[1] * h - 0.5] }), D = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0)
    if (!D) continue
    for (let y = Math.max(0, Math.ceil(Math.min(y0, y1, y2))); y <= Math.min(h - 1, Math.max(y0, y1, y2)); y++) for (let x = Math.max(0, Math.ceil(Math.min(x0, x1, x2))); x <= Math.min(w - 1, Math.max(x0, x1, x2)); x++) {
      const a = ((x1 - x) * (y2 - y) - (x2 - x) * (y1 - y)) / D, b = ((x2 - x) * (y0 - y) - (x0 - x) * (y2 - y)) / D
      if (a >= 0 && b >= 0 && a + b <= 1) pieno[y * w + x] = 1
    }
  }
  // un anello di pixel alla volta, fino a coprire tutto il fondo
  let fronte = []
  for (let i = 0; i < w * h; i++) if (pieno[i]) fronte.push(i)
  while (fronte.length) {
    const poi = []
    for (const i of fronte) { const x = i % w; for (const j of [x ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) if (j >= 0 && j < w * h && !pieno[j]) { pieno[j] = 1; data.copyWithin(j * 3, i * 3, i * 3 + 3); poi.push(j) } }
    fronte = poi
  }
  return sharp(data, { raw: info }).png().toBuffer()
}

for (const [nome, C] of Object.entries(COSE)) {
  if (!fs.existsSync(`${cartella}/${nome}/model.glb`)) {
    const n = vecchio?.getRoot().listNodes().find((q) => q.getName() === nome)
    if (!n) throw new Error(`manca ${nome}: né in ${cartella} né nel scena.glb di prima`)
    const q = n.getMesh().listPrimitives()[0], U = q.getAttribute('TEXCOORD_0').getArray().slice(), M = n.getWorldMatrix(), P = q.getAttribute('POSITION').getArray().slice()
    for (let i = 1; i < U.length; i += 2) U[i] *= kV
    // la compressione mette scala e spostamento nel nodo: si riportano nei vertici (è una scala uguale sui tre assi)
    for (let i = 0; i < P.length; i += 3) { const [x, y, z] = [P[i], P[i + 1], P[i + 2]]; for (let j = 0; j < 3; j++) P[i + j] = M[j] * x + M[4 + j] * y + M[8 + j] * z + M[12 + j] }
    const g = fuori.createPrimitive().setMaterial(mat).setAttribute('POSITION', a('VEC3', P)).setAttribute('TEXCOORD_0', a('VEC2', U)).setIndices(a('SCALAR', q.getIndices().getArray().slice()))
    // i pezzi a facce piatte non hanno le normali: le rifà il gioco (distesa in src/auto.ts)
    if (q.getAttribute('NORMAL')) g.setAttribute('NORMAL', a('VEC3', q.getAttribute('NORMAL').getArray().slice()))
    for (const k of q.listSemantics()) if (k.startsWith('_')) g.setAttribute(k, a('VEC4', q.getAttribute(k).getArray().slice()))
    scena.addChild(fuori.createNode(nome).setMesh(fuori.createMesh(nome).addPrimitive(g)))
    console.log(nome.padEnd(14), q.getIndices().getCount() / 3, 'triangoli (dal file di prima)')
    continue
  }
  const doc = await io.read(`${cartella}/${nome}/model.glb`)
  // persone e alberi nascono a faccette: tolte le normali i vertici si saldano, si può semplificare, e poi le
  // normali si rifanno morbide. I mezzi restano come sono
  const morbido = C.bestia || (!C.lungo && !C.duro)
  if (morbido) for (const m of doc.getRoot().listMeshes()) for (const q of m.listPrimitives()) for (const s of q.listSemantics()) if (s === 'NORMAL' || s === 'TANGENT') q.setAttribute(s, null)
  await doc.transform(flatten(), dedup(), join(), weld())
  // i pezzi della trama si contano sul modello intero: quelli alleggeriti escono un po' dai loro bordi
  const intero = doc.getRoot().listNodes().find((n) => n.getMesh()).getMesh().listPrimitives()[0], pezziUV = C.bordi && [intero.getAttribute('TEXCOORD_0').clone(), intero.getIndices().getArray().slice()]
  if (C.triangoli) C.resto = Math.min(1, C.triangoli / (doc.getRoot().listMeshes().flatMap((m) => m.listPrimitives()).reduce((q, x) => q + x.getIndices().getCount(), 0) / 3))
  if (morbido || C.resto) await doc.transform(simplify({ simplifier: MeshoptSimplifier, ratio: C.resto, error: morbido ? 0.03 : 0.01 }))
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
  const g = fuori.createPrimitive().setMaterial(mat).setAttribute('POSITION', a('VEC3', p)).setAttribute('NORMAL', a('VEC3', no)).setAttribute('TEXCOORD_0', a('VEC2', uv)).setIndices(a('SCALAR', new Uint16Array(pr.getIndices().getArray())))
  if (fs.existsSync(`${cartella}/${nome}/rig.glb`)) {
    const { rig, perno } = await ossa(`${cartella}/${nome}/rig.glb`, p, n, C)
    g.setAttribute('_RIG', a('VEC4', rig)).setAttribute('_PERNO', a('VEC4', perno))
  }
  scena.addChild(fuori.createNode(nome).setMesh(fuori.createMesh(nome).addPrimitive(g)))
  let png = Buffer.from(pr.getMaterial().getBaseColorTexture().getImage())
  if (C.bordi) png = await bordi(png, ...pezziUV)
  png = await sharp(png).removeAlpha().resize(C.dove[2], C.dove[2]).png().toBuffer()
  if (C.rosa) png = await rosa(png, C.rosa)
  pezzi.push({ input: png, left: C.dove[0], top: C.dove[1] })
  console.log(nome.padEnd(14), pr.getIndices().getCount() / 3, 'triangoli', d.map((q) => (q * k).toFixed(2)).join(' × '), giro ? 'girato' : '')
}
const atlante = await sharp({ create: { width: LARGA, height: ALTA, channels: 3, background: '#777' } }).composite([...(fondo ? [{ input: fondo, left: 0, top: 0 }] : []), ...pezzi]).png().toBuffer()
tinta.setMimeType('image/webp').setImage(await sharp(atlante).webp({ quality: 82 }).toBuffer())
// i mezzi e i pezzi delle case nascono a facce piatte: via le normali, vertici saldati (come per le auto)
const piatti = await compattaTriangoli(fuori)
console.log('normali piatte tolte:', piatti.join(' ') || 'nessuna')
await fuori.transform(meshopt({ encoder: MeshoptEncoder, level: 'high' }))
fuori.createExtension(ALL_EXTENSIONS.find((e) => e.EXTENSION_NAME === 'EXT_texture_webp')).setRequired(true)
fs.mkdirSync(`${radice}public/ambiente/telefono`, { recursive: true })
await io.write(`${radice}public/ambiente/scena.glb`, fuori)
// il telefono: stesse forme, la trama a metà (a quella misura il telefono la vedrebbe comunque)
fuori.getRoot().listTextures()[0].setImage(await sharp(atlante).resize(LARGA / 2, ALTA / 2).webp({ quality: 80 }).toBuffer())
await io.write(`${radice}public/ambiente/telefono/scena.glb`, fuori)
for (const f of ['scena.glb', 'telefono/scena.glb']) console.log(f, (fs.statSync(`${radice}public/ambiente/${f}`).size / 1024).toFixed(0), 'kB')
