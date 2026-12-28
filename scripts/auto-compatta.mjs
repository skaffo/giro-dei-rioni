// Le auto più leggere da scaricare, senza cambiarne l'aspetto.
//
//   node scripts/auto-compatta.mjs [nome,nome…]
//
// Legge public/auto/<nome>.glb e scrive due file:
// - public/auto/<nome>.glb, lo stesso modello con i triangoli impacchettati meglio (le trame non si toccano; se non c'è
//   niente da togliere il file resta com'è);
// - public/auto/telefono/<nome>.glb, per i telefoni: stessi triangoli, trame a 1024 px (e 512 per ruvidezza e rilievo),
//   che sono già le misure a cui il gioco le porta sul telefono (`trameLeggere` in src/auto.ts).
//
// Il guadagno grosso: quasi tutte le auto Meshy hanno le facce piatte, cioè ogni triangolo ha i suoi tre vertici con
// la normale della faccia. Così i vertici sono tre volte i triangoli e non si comprimono. Dove le normali sono quelle
// delle facce (quasi tutti i triangoli) si tolgono e si saldano i vertici uguali: il gioco le rifà uguali in
// src/auto.ts (`distesa`, geometria non indicizzata e `computeVertexNormals`). Le auto lisce restano come sono.
// Nomi dei nodi (scocca, davantiS…, vetri) e il materiale «auto» non cambiano: li usa il gioco.
//
// auto-meshy.mjs lo chiama da solo per ogni auto che scrive; a mano serve solo per le auto già fatte.
//
// Servono, fuori dal package.json:
//   npm i --no-save @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions meshoptimizer sharp

import fs from 'node:fs'
import { Logger, NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { dequantize, meshopt, textureCompress, weld } from '@gltf-transform/functions'
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer'
import sharp from 'sharp'

const radice = new URL('..', import.meta.url).pathname
await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready])
const io = new NodeIO().setLogger(new Logger(Logger.Verbosity.WARN)).registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder })

/** Quanti triangoli hanno le tre normali uguali a quella della faccia (0…1). */
function piatta(prim) {
  const P = prim.getAttribute('POSITION'), N = prim.getAttribute('NORMAL'), I = prim.getIndices()?.getArray()
  if (!P || !N || !I) return 0
  const a = [], b = [], c = [], n = []
  let piatti = 0
  for (let t = 0; t < I.length; t += 3) {
    P.getElement(I[t], a); P.getElement(I[t + 1], b); P.getElement(I[t + 2], c)
    const u0 = b[0] - a[0], u1 = b[1] - a[1], u2 = b[2] - a[2], v0 = c[0] - a[0], v1 = c[1] - a[1], v2 = c[2] - a[2]
    const f0 = u1 * v2 - u2 * v1, f1 = u2 * v0 - u0 * v2, f2 = u0 * v1 - u1 * v0, l = Math.hypot(f0, f1, f2)
    let sì = l > 0
    for (let k = 0; k < 3 && sì; k++) {
      N.getElement(I[t + k], n)
      if ((f0 * n[0] + f1 * n[1] + f2 * n[2]) / (l * Math.hypot(n[0], n[1], n[2])) < 0.998) sì = false
    }
    if (sì) piatti++
  }
  return piatti / (I.length / 3)
}

/** Toglie le normali piatte e salda i vertici: in place sul documento. Torna i nomi dei pezzi alleggeriti. */
export async function compattaTriangoli(doc) {
  await doc.transform(dequantize())
  const tolti = []
  for (const nodo of doc.getRoot().listNodes()) for (const prim of nodo.getMesh()?.listPrimitives() ?? []) {
    if (piatta(prim) < 0.995) continue
    const N = prim.getAttribute('NORMAL')
    prim.setAttribute('NORMAL', null)
    if (N && !N.listParents().some((p) => p !== doc.getRoot())) N.dispose()
    tolti.push(nodo.getName())
  }
  await doc.transform(weld())
  return tolti
}

const meshoptAlto = () => meshopt({ encoder: MeshoptEncoder, level: 'high' })

/** Il modello del computer e quello del telefono, da un documento appena uscito da auto-meshy.mjs (`nuova`) o già in public/auto. */
export async function scriviAuto(doc, nome, nuova = false) {
  const tolti = await compattaTriangoli(doc)
  await doc.transform(meshoptAlto())
  const computer = await io.writeBinary(doc)
  // il telefono: stesse geometrie, trame più piccole
  await doc.transform(
    textureCompress({ encoder: sharp, targetFormat: 'webp', slots: /^baseColor/, resize: [1024, 1024], quality: 80 }),
    textureCompress({ encoder: sharp, targetFormat: 'webp', slots: /^(normal|metallic)/, resize: [512, 512], quality: 78 }))
  const telefono = await io.writeBinary(doc)
  fs.mkdirSync(`${radice}public/auto/telefono`, { recursive: true })
  // un'auto liscia non cambia: il file del computer resta quello di prima (niente copie inutili nella storia di git)
  if (nuova || tolti.length || !fs.existsSync(`${radice}public/auto/${nome}.glb`)) fs.writeFileSync(`${radice}public/auto/${nome}.glb`, computer)
  fs.writeFileSync(`${radice}public/auto/telefono/${nome}.glb`, telefono)
  return { computer: computer.length, telefono: telefono.length, tolti }
}

// da riga di comando: le auto già in public/auto
if (import.meta.url === `file://${process.argv[1]}`) {
  const solo = process.argv[2]?.split(',')
  const nomi = fs.readdirSync(`${radice}public/auto`).filter((f) => f.endsWith('.glb')).map((f) => f.slice(0, -4)).filter((n) => !solo || solo.includes(n))
  let prima = 0, dopo = 0, tel = 0
  for (const nome of nomi) {
    const file = `${radice}public/auto/${nome}.glb`, p = fs.statSync(file).size
    const r = await scriviAuto(await io.read(file), nome)
    if (!r.tolti.length) r.computer = p
    prima += p; dopo += r.computer; tel += r.telefono
    console.log(nome.padEnd(11), `${(p / 1024).toFixed(0)} → ${(r.computer / 1024).toFixed(0)} kB, telefono ${(r.telefono / 1024).toFixed(0)} kB`, r.tolti.length ? ` normali piatte tolte: ${r.tolti.join(' ')}` : '')
  }
  console.log(`totale ${(prima / 1e6).toFixed(1)} → ${(dopo / 1e6).toFixed(1)} MB, telefono ${(tel / 1e6).toFixed(1)} MB`)
}
