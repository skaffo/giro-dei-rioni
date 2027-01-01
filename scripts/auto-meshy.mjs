// Da un modello Meshy (image-to-3d, smart-topology) a un'auto pronta per il gioco.
//
//   node scripts/auto-meshy.mjs <cartella dei modelli> [nome,nome…]
//
// Legge <cartella>/<nome>/model.glb, scrive public/auto/<nome>.glb (e public/auto/telefono/<nome>.glb, con
// scripts/auto-compatta.mjs) e aggiorna src/auto-misure.json.
// Cosa fa: gira l'auto col muso verso +z, la porta alla lunghezza vera, stacca le quattro ruote (pezzi
// separati, col perno al centro) e comprime trame e triangoli.
// La vernice da ricolorare è magenta (#E0109A): il gioco la sostituisce col colore scelto. Per le auto nate
// di un altro colore (`vernice`), qui la si porta al magenta.
//
// Servono, fuori dal package.json perché si usano solo qui:
//   npm i --no-save @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions meshoptimizer sharp

import fs from 'node:fs'
import { Logger, NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { dedup, prune, textureCompress, weld } from '@gltf-transform/functions'
import { scriviAuto } from './auto-compatta.mjs'
import { MeshoptEncoder } from 'meshoptimizer'
import sharp from 'sharp'

/** lunghezza in metri; giro = gradi per portare il muso a +z; vernice = di che colore è nata ('magenta': già magenta ma di un'altra tinta, si raddrizza);
 *  vetri: di solito si chiudono i finestrini rimasti aperti, 'tutti' anche parabrezza e lunotto, 'no' per le auto scoperte;
 *  ruote: [altezza, davanti, dietro, raggio] nelle misure del modello, quando sono fuse con la scocca
 *  (più altezza e raggio di quelle dietro, se sono diverse);
 *  tre: una ruota sola davanti, in mezzo; pianale: il fondo di un cassone rimasto aperto [altezza, mezza larghezza, da z, a z], nelle misure del modello;
 *  H: altezza del tetto, se in cima al modello c'è l'antenna */
const AUTO = {
  gerenzone: { L: 4.1 }, caldone: { L: 3.1 }, bione: { L: 3.7 }, adda: { L: 4.4 }, breva: { L: 4.5 }, tivano: { L: 4.6 },
  menaggino: { L: 4.1, vetri: 'no' }, resegone: { L: 4.3 }, grigna: { L: 4.7 }, barro: { L: 4.5, vetri: 'tutti' }, medale: { L: 4.6 }, magnodeno: { L: 4.7 },
  moregallo: { L: 3.9, vetri: 'no' }, coltignone: { L: 4.6 }, pizzetti: { L: 3.6 }, sanmartino: { L: 4.7 }, lariana: { L: 4.6, vetri: 'no' }, orsa: { L: 4.7 }, erna: { L: 4.6, vetri: 'no' },
  pattuglia: { L: 4.7, vernice: 'portiere' }, cinquina: { L: 3.0, vetri: 'tutti', vernice: 'gialla' }, centina: { L: 3.15, vernice: 'gialla' }, tassi: { L: 3.7, vernice: 'gialla' },
  innominato: { L: 3.75 }, rodrigo: { L: 4.05 }, cristoforo: { L: 3.85 },
  griso: { L: 3.66, H: 1.52, ruote: [-0.3, 0.575, -0.64, 0.168] }, varrone: { L: 3.95, H: 1.49, ruote: [-0.255, 0.575, -0.64, 0.14] }, gertrude: { L: 3.78, H: 1.51, vetri: 'tutti', ruote: [-0.285, 0.575, -0.64, 0.137] },
  prassede: { L: 4.25, vetri: 'tutti', ruote: [-0.279, 0.495, -0.53, 0.143] }, menico: { L: 3.25, vetri: 'tutti', ruote: [-0.274, 0.62, -0.674, 0.153] },
  abbondio: { L: 3.6, vetri: 'no', ruote: [-0.442, 0.612, -0.53, 0.212, -0.286, 0.37] }, // trattore: ruote dietro più grandi
  nibbio: { L: 3.9 }, attilio: { L: 3.9 }, ferrante: { L: 4.45 }, bettina: { L: 3.0, vetri: 'no' }, azzecca: { L: 3.35 }, ambrogio: { L: 3.7 }, egidio: { L: 4.25 },
  bortolo: { L: 3.1, vetri: 'tutti', ruote: [-0.35, 0.61, -0.525, 0.168] }, ferrer: { L: 4.1, ruote: [-0.203, 0.63, -0.635, 0.158] }, // da auto-leggera.mjs
  federigo: { L: 5.2, giro: 90, vernice: 'magenta' }, cornizzolo: { L: 4.85, giro: 90, vernice: 'magenta' }, gervaso: { L: 4.9, giro: 90, vernice: 'magenta' }, duemani: { L: 4.75, giro: 90, vernice: 'magenta' }, azzone: { L: 5.3, giro: 90, vernice: 'magenta' },
  fiumelatte: { L: 4.9, vetri: 'no' }, troggia: { L: 3.9, vetri: 'no' }, pioverna: { L: 4.2, vetri: 'no' }, legnone: { L: 4.7, vetri: 'no' }, esino: { L: 4.6, vetri: 'no' },
  perpetua: { L: 3.0, vetri: 'no', tre: true, pianale: [-0.082, 0.197, -0.49, -0.015] }, // tre ruote: quella davanti sta in mezzo
  tonio: { L: 3.34, H: 1.44, ruote: [-0.315, 0.6, -0.675, 0.142] }, // da auto-leggera.mjs
}

const radice = new URL('..', import.meta.url).pathname
const [cartella, solo] = process.argv.slice(2)
const nomi = (solo ? solo.split(',') : Object.keys(AUTO)).filter((n) => fs.existsSync(`${cartella}/${n}/model.glb`))
const fileMisure = `${radice}src/auto-misure.json`
const misure = fs.existsSync(fileMisure) ? JSON.parse(fs.readFileSync(fileMisure, 'utf8')) : {}
fs.mkdirSync(`${radice}public/auto`, { recursive: true })
await MeshoptEncoder.ready
const io = new NodeIO().setLogger(new Logger(Logger.Verbosity.WARN)).registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder })
const tondo = (v) => +v.toFixed(3)

/**
 * I vetri che al modello mancano: da lì si vedrebbe la strada attraverso l'auto. Si guarda l'auto da un lato come
 * una mappa di altezze (quanto sporge ogni punto) e si riempie come l'acqua nelle conche: una conca chiusa e
 * profonda è una finestra aperta. Lì si tende un vetro fra i bordi. `tri` = triangoli in metri, col muso a +z.
 */
function vetriMancanti(tri, viste, belt, zRuota) {
  const C = 0.03, P = [], N = [], I = []
  for (const [asse, segno] of viste) {
    const u = asse === 0 ? 2 : 0, a0 = [9, 9], a1 = [-9, -9]
    for (const t of tri) for (const v of t) { a0[0] = Math.min(a0[0], v[u]); a1[0] = Math.max(a1[0], v[u]); a0[1] = Math.min(a0[1], v[1]); a1[1] = Math.max(a1[1], v[1]) }
    const W = Math.ceil((a1[0] - a0[0]) / C) + 3, H = Math.ceil((a1[1] - a0[1]) / C) + 3, h = new Float32Array(W * H).fill(-9)
    const gx = (i) => a0[0] + (i - 1) * C, gy = (j) => a0[1] + (j - 1) * C
    for (const t of tri) {
      const x = t.map((v) => (v[u] - a0[0]) / C + 1), y = t.map((v) => (v[1] - a0[1]) / C + 1), z = t.map((v) => v[asse] * segno)
      const D = (y[1] - y[2]) * (x[0] - x[2]) + (x[2] - x[1]) * (y[0] - y[2])
      if (Math.abs(D) < 1e-9) continue
      for (let j = Math.ceil(Math.min(...y)); j <= Math.max(...y); j++) for (let i = Math.ceil(Math.min(...x)); i <= Math.max(...x); i++) {
        const l0 = ((y[1] - y[2]) * (i - x[2]) + (x[2] - x[1]) * (j - y[2])) / D, l1 = ((y[2] - y[0]) * (i - x[2]) + (x[0] - x[2]) * (j - y[2])) / D, l2 = 1 - l0 - l1
        if (l0 > -0.02 && l1 > -0.02 && l2 > -0.02) h[j * W + i] = Math.max(h[j * W + i], l0 * z[0] + l1 * z[1] + l2 * z[2])
      }
    }
    // riempimento delle conche dal bordo verso l'interno
    const f = new Float32Array(W * H).fill(9), coda = []
    const metti = (k, v) => { f[k] = v; let i = coda.push(k) - 1; while (i && f[coda[(i - 1) >> 1]] > f[coda[i]]) { const q = (i - 1) >> 1; [coda[i], coda[q]] = [coda[q], coda[i]]; i = q } }
    const togli = () => { const k = coda[0], e = coda.pop(); if (coda.length) { coda[0] = e; let i = 0; for (;;) { let m = i; for (const q of [2 * i + 1, 2 * i + 2]) if (q < coda.length && f[coda[q]] < f[coda[m]]) m = q; if (m === i) break; [coda[i], coda[m]] = [coda[m], coda[i]]; i = m } } return k }
    for (let i = 0; i < W; i++) { metti(i, h[i]); metti((H - 1) * W + i, h[(H - 1) * W + i]) }
    for (let j = 1; j < H - 1; j++) { metti(j * W, h[j * W]); metti(j * W + W - 1, h[j * W + W - 1]) }
    while (coda.length) { const k = togli(), i = k % W; for (const q of [i ? k - 1 : -1, i < W - 1 ? k + 1 : -1, k - W, k + W]) if (q >= 0 && q < W * H && f[q] === 9) metti(q, Math.max(h[q], f[k])) }
    // conche: abbastanza profonde, sopra la cintura, grandi almeno come un deflettore
    const buca = new Uint8Array(W * H), curva = new Map(), quale = new Int32Array(W * H).fill(-1), visto = new Uint8Array(W * H)
    for (let k = 0; k < W * H; k++) {
      if (visto[k] || f[k] - h[k] < 0.05) continue
      const isola = [k]; visto[k] = 1; let y0 = 0, u0 = 0
      for (let n = 0; n < isola.length; n++) { const c = isola[n]; y0 += gy((c / W) | 0); u0 += gx(c % W); for (const q of [c - 1, c + 1, c - W, c + W]) if (!visto[q] && f[q] - h[q] >= 0.05) { visto[q] = 1; isola.push(q) } }
      y0 /= isola.length; u0 /= isola.length
      if (isola.length * C * C < 0.012 || y0 < belt || (asse === 0 && u0 < zRuota - 0.75)) continue
      for (const c of isola) { buca[c] = 1; quale[c] = k }
      curva.set(k, isola)
    }
    // il vetro: teso fra i bordi (media ripetuta), poi un filo più dentro della lamiera
    const g = Float32Array.from(h); for (let k = 0; k < W * H; k++) if (buca[k]) g[k] = f[k]
    for (let n = 0; n < 1500; n++) for (let k = W; k < W * H - W; k++) if (buca[k]) g[k] = (g[k - 1] + g[k + 1] + g[k - W] + g[k + W]) / 4
    // i riflessi: le normali vengono da una superficie liscia (quadratica ai minimi quadrati) e non dalla griglia,
    // che ai bordi fa gradini: a specchio sembravano strappi nel vetro
    for (const [q0, isola] of curva) {
      const cu = isola.reduce((q, c) => q + (c % W), 0) / isola.length, cv = isola.reduce((q, c) => q + ((c / W) | 0), 0) / isola.length, A = Array.from({ length: 6 }, () => new Float64Array(7))
      for (const c of isola) { const x = ((c % W) - cu) / 10, y = (((c / W) | 0) - cv) / 10, b = [1, x, y, x * x, x * y, y * y, g[c]]; for (let i = 0; i < 6; i++) for (let j = 0; j < 7; j++) A[i][j] += b[i] * b[j] }
      for (let i = 0; i < 6; i++) A[i][i] += 1e-3 * isola.length * (i > 2 ? 1 : 1e-4)
      for (let i = 0; i < 6; i++) { let m = i; for (let j = i + 1; j < 6; j++) if (Math.abs(A[j][i]) > Math.abs(A[m][i])) m = j; [A[i], A[m]] = [A[m], A[i]]; for (let j = 0; j < 6; j++) if (j !== i) { const f = A[j][i] / A[i][i]; for (let q = i; q < 7; q++) A[j][q] -= f * A[i][q] } }
      const z = A.map((q, i) => q[6] / q[i])
      curva.set(q0, (k) => { const x = ((k % W) - cu) / 10, y = (((k / W) | 0) - cv) / 10; return [(z[1] + 2 * z[3] * x + z[4] * y) / (10 * C), (z[2] + z[4] * x + 2 * z[5] * y) / (10 * C)] })
    }
    const usa = new Uint8Array(W * H); for (let k = W; k < W * H - W; k++) if (buca[k] || ((buca[k - 1] || buca[k + 1] || buca[k - W] || buca[k + W]) && h[k] > -8)) usa[k] = 1
    const id = new Map(), vert = (k) => { if (!id.has(k)) { id.set(k, P.length / 3); const v = [0, gy((k / W) | 0), 0]; v[u] = gx(k % W); v[asse] = (g[k] - (buca[k] ? 0.005 : 0.014)) * segno; P.push(...v)
      const vicina = [k, k - 1, k + 1, k - W, k + W].map((q) => quale[q]).find((q) => q >= 0), [nu, nv] = curva.get(vicina)(k), n = [0, -nv, 0]; n[u] = -nu; n[asse] = segno; const l = Math.hypot(...n); N.push(...n.map((q) => q / l)) } return id.get(k) }
    const S = 1
    for (let j = 1; j < H - 2; j += S) for (let i = 1; i < W - 2; i += S) {
      const q = [j * W + i, j * W + i + 1, (j + 1) * W + i + 1, (j + 1) * W + i]
      if (!q.every((k) => usa[k])) continue
      const [a, b, c, d] = q.map(vert); if ((asse === 0) === (segno > 0)) I.push(a, c, b, a, d, c); else I.push(a, b, c, a, c, d)
    }
  }
  return { P, N, I }
}

/** Vetri su misura, dove il modello ne ha uno ma è rovinato (pezzi d'abitacolo che spuntano, macchie dipinte che sembrano buchi).
 *  Contorni in metri, letti con prove/vetrina.html?f=nome&v=muso|fianco&orto=1: `muso` = [x, y], `fianco` = [z, y] (vale per i due lati). */
const LASTRE = {
  varrone: { muso: [[[-0.55, 1.35], [0, 1.365], [0.555, 1.35], [0.6, 1.22], [0.625, 1.02], [0.3, 0.995], [-0.3, 0.995], [-0.625, 1.02], [-0.6, 1.22]]] },
  azzecca: { muso: [[[-0.535, 1.495], [0.545, 1.495], [0.63, 1.055], [-0.62, 1.055]]] },
  menico: { muso: [[[-0.49, 1.35], [0.49, 1.35], [0.62, 1.01], [0.3, 0.985], [-0.3, 0.985], [-0.61, 1.01]]], fianco: [[[0.455, 0.962], [0.37, 1.08], [0.205, 1.28], [0.112, 1.338], [-0.395, 1.348], [-0.4, 0.962]]] },
  bortolo: { fianco: [[[0.48, 1], [0.425, 1.145], [0.32, 1.268], [0.2, 1.315], [0.2, 0.99]], [[0.165, 1.32], [-0.255, 1.315], [-0.28, 1.1], [-0.275, 0.985], [0.165, 0.99]],
    [[-0.375, 1], [-0.385, 1.25], [-0.465, 1.3], [-0.685, 1.268], [-0.84, 1.115], [-0.89, 1.015], [-0.85, 0.97], [-0.465, 0.968]]] },
}
/** Una lastra liscia (quadratica) appoggiata alla cornice: si misura quanto sporge l'auto subito fuori dal contorno. */
function lastra(tri, asse, segno, poligono, v) {
  const u = asse === 0 ? 2 : 0, dentro = (x, y) => { let c = false; for (let i = 0, j = poligono.length - 1; i < poligono.length; j = i++) { const [a, b] = poligono[i], [d, e] = poligono[j]; if (b > y !== e > y && x < ((d - a) * (y - b)) / (e - b) + a) c = !c } return c }
  const sporge = (x, y) => { let m = -9; for (const t of tri) { const [A, B, D] = t, q = (B[1] - D[1]) * (A[u] - D[u]) + (D[u] - B[u]) * (A[1] - D[1]); if (Math.abs(q) < 1e-9) continue; const a = ((B[1] - D[1]) * (x - D[u]) + (D[u] - B[u]) * (y - D[1])) / q, b = ((D[1] - A[1]) * (x - D[u]) + (A[u] - D[u]) * (y - D[1])) / q; if (a >= 0 && b >= 0 && a + b <= 1) m = Math.max(m, segno * (a * A[asse] + b * B[asse] + (1 - a - b) * D[asse])) } return m }
  const cx = poligono.reduce((q, w) => q + w[0], 0) / poligono.length, cy = poligono.reduce((q, w) => q + w[1], 0) / poligono.length, bordo = []
  for (let i = 0; i < poligono.length; i++) { const [a, b] = poligono[i], [c, d] = poligono[(i + 1) % poligono.length], n = Math.max(1, Math.round(Math.hypot(c - a, d - b) / 0.05)); for (let k = 0; k < n; k++) bordo.push([a + ((c - a) * k) / n, b + ((d - b) * k) / n]) }
  let punti = []
  for (const [x, y] of bordo) for (const f of [0.012, 0.022]) { const l = Math.hypot(x - cx, y - cy), X = x + ((x - cx) / l) * f, Y = y + ((y - cy) / l) * f, z = sporge(X, Y); if (z > -8 && !dentro(X, Y)) punti.push([X - cx, Y - cy, z]) }
  const interno = []
  for (let k = 1; k < 8; k++) for (const [px, py] of bordo) { const x = ((px - cx) * k) / 8, y = ((py - cy) * k) / 8; interno.push([x, y, sporge(x + cx, y + cy)]) }
  const piano = ([x, y]) => c[0] + c[1] * x + c[2] * y + c[3] * x * x + c[4] * x * y + c[5] * y * y
  let c, alza = 0.006
  for (let giro = 0; giro < 5; giro++) { // specchietti, tergicristalli e gocciolatoi non contano: a ogni giro si scarta chi sta lontano
    const A = Array.from({ length: 6 }, () => new Float64Array(7))
    for (const [x, y, z] of punti) { const b = [1, x, y, x * x, x * y, y * y, z]; for (let i = 0; i < 6; i++) for (let j = 0; j < 7; j++) A[i][j] += b[i] * b[j] }
    for (let i = 3; i < 6; i++) A[i][i] += 1e-3
    for (let i = 0; i < 6; i++) { let m = i; for (let j = i + 1; j < 6; j++) if (Math.abs(A[j][i]) > Math.abs(A[m][i])) m = j; [A[i], A[m]] = [A[m], A[i]]; for (let j = 0; j < 6; j++) if (j !== i) { const f = A[j][i] / A[i][i]; for (let q = i; q < 7; q++) A[j][q] -= f * A[i][q] } }
    c = A.map((q, i) => q[6] / q[i])
    const errore = (q) => Math.abs(q[2] - piano(q)), soglia = Math.max(0.008, 2 * punti.map(errore).sort((a, b) => a - b)[punti.length >> 1])
    if (giro < 3) punti = punti.filter((q) => errore(q) < soglia)
    // il vetro vecchio, se c'è, dà la bombatura; i pezzi d'abitacolo più in fondo no
    if (giro === 3) punti.push(...interno.filter((q) => q[2] > piano(q) - 0.012 && q[2] < piano(q) + 0.09))
  }
  const sopra = interno.map((q) => q[2] - piano(q)).filter((e) => e < 0.05).sort((a, b) => a - b)
  alza += Math.min(0.022, Math.max(0, sopra[Math.floor(sopra.length * 0.985)] ?? 0))
  const base = v.P.length / 3, ANELLI = 6
  for (let k = 0; k <= ANELLI; k++) for (const [px, py] of bordo) {
    const x = ((px - cx) * k) / ANELLI, y = ((py - cy) * k) / ANELLI, z = piano([x, y]), q = [0, y + cy, 0], n = [0, -(c[2] + c[4] * x + 2 * c[5] * y), 0]
    q[u] = x + cx; q[asse] = (z + alza) * segno; n[u] = -(c[1] + 2 * c[3] * x + c[4] * y); n[asse] = segno
    const l = Math.hypot(...n); v.P.push(...q); v.N.push(...n.map((w) => w / l))
  }
  for (let k = 0; k < ANELLI; k++) for (let i = 0; i < bordo.length; i++) { const j = (i + 1) % bordo.length, a = base + k * bordo.length + i, b = base + k * bordo.length + j, d = a + bordo.length, e = b + bordo.length; if (k) v.I.push(a, b, d); v.I.push(b, e, d) }
}

for (const nome of nomi) {
  const A = AUTO[nome]
  const doc = (await io.read(`${cartella}/${nome}/model.glb`)).setLogger(new Logger(Logger.Verbosity.WARN)), rad = doc.getRoot()
  await doc.transform(weld())
  const nodo = rad.listNodes().find((n) => n.getMesh()), prim = nodo.getMesh().listPrimitives()[0], mat = prim.getMaterial()
  const mm = nodo.getWorldMatrix()
  const P0 = prim.getAttribute('POSITION').getArray(), N0 = prim.getAttribute('NORMAL').getArray(), U = prim.getAttribute('TEXCOORD_0').getArray()
  const I = Array.from(prim.getIndices().getArray()), nv = P0.length / 3

  // ---- muso a +z: se il lato lungo è x si gira
  const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3)
  const min = [1e9, 1e9, 1e9], max = [-1e9, -1e9, -1e9]
  const lungo = (() => { let a = 0, b = 0; for (let i = 0; i < nv; i++) { a = Math.max(a, Math.abs(P0[i * 3])); b = Math.max(b, Math.abs(P0[i * 3 + 2])) } return a > b })()
  const giro = A.giro ?? (lungo ? -90 : 0), c = Math.cos(giro * Math.PI / 180), s = Math.sin(giro * Math.PI / 180)
  for (let i = 0; i < nv; i++) {
    const v = [0, 1, 2].map((k) => mm[k] * P0[i * 3] + mm[4 + k] * P0[i * 3 + 1] + mm[8 + k] * P0[i * 3 + 2] + mm[12 + k])
    const w = [0, 1, 2].map((k) => mm[k] * N0[i * 3] + mm[4 + k] * N0[i * 3 + 1] + mm[8 + k] * N0[i * 3 + 2])
    const p = [v[0] * c + v[2] * s, v[1], -v[0] * s + v[2] * c], n = [w[0] * c + w[2] * s, w[1], -w[0] * s + w[2] * c]
    for (let k = 0; k < 3; k++) { P[i * 3 + k] = p[k]; N[i * 3 + k] = n[k]; min[k] = Math.min(min[k], p[k]); max[k] = Math.max(max[k], p[k]) }
  }
  const lung = max[2] - min[2]

  // ---- pezzi connessi (unendo i vertici che stanno nello stesso punto)
  const punti = new Map(), id = new Int32Array(nv), pa = []
  for (let i = 0; i < nv; i++) {
    const k = [0, 1, 2].map((j) => Math.round(P[i * 3 + j] * 2e4)).join()
    if (!punti.has(k)) { punti.set(k, pa.length); pa.push(pa.length) }
    id[i] = punti.get(k)
  }
  const rr = (a) => { while (pa[a] !== a) { pa[a] = pa[pa[a]]; a = pa[a] } return a }
  for (let i = 0; i < I.length; i += 3) { pa[rr(id[I[i]])] = rr(id[I[i + 1]]); pa[rr(id[I[i + 2]])] = rr(id[I[i + 1]]) }
  const pezzi = new Map()
  for (let i = 0; i < I.length; i += 3) {
    const k = rr(id[I[i]])
    let e = pezzi.get(k)
    if (!e) pezzi.set(k, e = { t: [], a: [9, 9, 9], b: [-9, -9, -9] })
    e.t.push(i)
    for (let q = 0; q < 3; q++) for (let j = 0; j < 3; j++) { const v = P[I[i + q] * 3 + j]; e.a[j] = Math.min(e.a[j], v); e.b[j] = Math.max(e.b[j], v) }
  }

  // ---- le ruote: pezzi tondi visti di fianco, che toccano terra, uno per angolo
  const xc = (min[0] + max[0]) / 2, zc = (min[2] + max[2]) / 2, ruote = [], mancano = []
  for (const dz of [1, -1]) for (const dx of [1, -1]) {
    if (A.ruote) {
      const [yd, zd, zt, rd, yt = yd, rt = rd] = A.ruote, [y, z, r] = dz > 0 ? [yd, zd, rd] : [yt, zt, rt]; let fuori = 0
      for (let i = 0; i < nv; i++) if (Math.hypot(P[i * 3 + 1] - y, P[i * 3 + 2] - z) < r) fuori = Math.max(fuori, P[i * 3] * dx)
      const largo = 0.58 * r
      ruote.push({ dx, dz, y, z, r, fuori, dentro: fuori - largo, x: dx * (fuori - largo / 2), tri: [], taglia: true })
      continue
    }
    if (A.tre && dz > 0 && dx < 0) continue
    const solo = A.tre && dz > 0
    const tondi = [...pezzi.values()].filter((e) => {
      if (e.t.length < 300) return false
      const h = e.b[1] - e.a[1], l = e.b[2] - e.a[2], cx = (e.a[0] + e.b[0]) / 2 - xc, cz = (e.a[2] + e.b[2]) / 2 - zc
      return (solo ? Math.abs(cx) < 0.03 * lung : cx * dx > 0.05 * lung) && cz * dz > 0.1 * lung && Math.abs(h - l) < 0.12 * h && h > 0.1 * lung && h < 0.45 * lung && e.a[1] - min[1] < 0.04 * lung
    }).sort((x, y) => (y.b[1] - y.a[1]) - (x.b[1] - x.a[1]))
    if (!tondi.length) { mancano.push([dx, dz]); continue }
    const g = tondi[0], diam = g.b[1] - g.a[1]
    const fuori = Math.max(...tondi.map((e) => (dx > 0 ? e.b[0] : -e.a[0])))
    const largo = Math.min(Math.max(...tondi.map((e) => e.b[0] - e.a[0])), 0.52 * diam)
    if (solo) { ruote.push({ dx, dz, y: (g.a[1] + g.b[1]) / 2, z: (g.a[2] + g.b[2]) / 2, r: diam / 2, fuori, dentro: -9, x: (g.a[0] + g.b[0]) / 2, tri: [], solo }); continue }
    ruote.push({ dx, dz, y: (g.a[1] + g.b[1]) / 2, z: (g.a[2] + g.b[2]) / 2, r: diam / 2, fuori, dentro: fuori - largo, x: dx * (fuori - largo / 2), tri: [] })
  }
  // ruote saldate alle sospensioni: si ritagliano con un cilindro grande come le ruote trovate, centrato dove l'auto tocca terra
  for (const [dx, dz] of mancano) {
    const come = ruote[0]
    if (!come) throw new Error(`${nome}: nessuna ruota riconosciuta`)
    let z0 = 9, z1 = -9, fuori = 0
    for (let i = 0; i < nv; i++) {
      const x = (P[i * 3] - xc) * dx, z = P[i * 3 + 2]
      if (x < 0.05 * lung || (z - zc) * dz < 0.1 * lung) continue
      if (P[i * 3 + 1] - (come.y - come.r) < 0.12 * come.r) { z0 = Math.min(z0, z); z1 = Math.max(z1, z); fuori = Math.max(fuori, P[i * 3] * dx) }
    }
    const largo = (come.fuori - come.dentro) * 0.95
    ruote.push({ dx, dz, y: come.y, z: (z0 + z1) / 2, r: come.r, fuori, dentro: fuori - largo, x: dx * (fuori - largo / 2), tri: [], taglia: true })
  }
  ruote.sort((a, b) => b.dz - a.dz || b.dx - a.dx)

  const scocca = []
  for (const e of pezzi.values()) {
    const w = ruote.find((w) => {
      if (w.solo) return e.t.length > 40 && Math.abs(e.a[0] + e.b[0]) < 0.03 * lung && e.b[0] - e.a[0] < 0.2 * lung && Math.hypot(Math.max(Math.abs(e.a[1] - w.y), Math.abs(e.b[1] - w.y)), 0) < w.r * 1.03 && Math.max(Math.abs(e.a[2] - w.z), Math.abs(e.b[2] - w.z)) < w.r * 1.03
      const m = w.r * 1.09
      return e.a[1] > w.y - m && e.b[1] < w.y + m && e.a[2] > w.z - m && e.b[2] < w.z + m && Math.max(e.a[0] * w.dx, e.b[0] * w.dx) > w.dentro + 0.2 * (w.fuori - w.dentro) && Math.min(e.a[0] * w.dx, e.b[0] * w.dx) > (A.tre ? -0.08 : 0)
    })
    // i pezzi della ruota che entrano verso il centro (semiassi) restano alla scocca
    for (const t of e.t) if (!w) {
      const m = (j) => (P[I[t] * 3 + j] + P[I[t + 1] * 3 + j] + P[I[t + 2] * 3 + j]) / 3
      const g = ruote.find((w) => w.taglia && m(0) * w.dx > w.dentro && Math.hypot(m(1) - w.y, m(2) - w.z) < w.r * 1.04)
      ;(g ? g.tri : scocca).push(t)
    } else ( ((P[I[t] * 3] + P[I[t + 1] * 3] + P[I[t + 2] * 3]) / 3) * w.dx > w.dentro - 0.004 * lung ? w.tri : scocca).push(t)
  }

  // ---- misure vere: ruote a terra, auto centrata
  const k = A.L / lung, terra = Math.min(...ruote.map((w) => w.y - w.r))
  let PIANO = null
  const mesh = (tri, o, piano) => {
    const nuovi = new Map(), p = [], n = [], u = [], ind = []
    for (const t of tri) for (let q = 0; q < 3; q++) {
      const v = I[t + q]
      if (!nuovi.has(v)) {
        nuovi.set(v, nuovi.size)
        p.push((P[v * 3] - o[0]) * k, (P[v * 3 + 1] - o[1]) * k, (P[v * 3 + 2] - o[2]) * k); n.push(N[v * 3], N[v * 3 + 1], N[v * 3 + 2]); u.push(U[v * 2], U[v * 2 + 1])
      }
      ind.push(nuovi.get(v))
    }
    if (piano) { const k0 = p.length / 3; for (const q of piano.P) { p.push((q[0] - o[0]) * k, (q[1] - o[1]) * k, (q[2] - o[2]) * k); n.push(0, 1, 0); u.push(...piano.u) } ind.push(k0, k0 + 2, k0 + 1, k0, k0 + 3, k0 + 2) }
    const b = rad.listBuffers()[0], acc = (a, tipo) => doc.createAccessor().setArray(a).setType(tipo).setBuffer(b)
    return doc.createMesh().addPrimitive(doc.createPrimitive().setMaterial(mat).setIndices(acc(new Uint32Array(ind), 'SCALAR'))
      .setAttribute('POSITION', acc(new Float32Array(p), 'VEC3')).setAttribute('NORMAL', acc(new Float32Array(n), 'VEC3')).setAttribute('TEXCOORD_0', acc(new Float32Array(u), 'VEC2')))
  }
  // il gioco vuole quattro ruote: la quarta è un triangolino nascosto dentro quella davanti
  const davanti = ruote.find((w) => w.solo); if (davanti) ruote.splice(1, 0, { ...davanti, dx: -1, tri: davanti.tri.slice(0, 1) })
  const scena = rad.listScenes()[0]
  if (A.pianale) {
    // il fondo del cassone prende il colore di un punto della vernice
    const [y, x, z0, z1] = A.pianale
    let v = 0, meglio = 9; for (let i = 0; i < nv; i++) { const d = Math.hypot(P[i * 3] - x, P[i * 3 + 1] - y - 0.05, P[i * 3 + 2] - (z0 + z1) / 2); if (d < meglio) { meglio = d; v = i } }
    PIANO = { P: [[-x, y, z0], [x, y, z0], [x, y, z1], [-x, y, z1]], u: [U[v * 2], U[v * 2 + 1]] }
  }
  const mio = [doc.createNode('scocca').setMesh(mesh(scocca, [xc, terra, zc], PIANO))]
  const NOMI = { '1,1': 'davantiS', '-1,1': 'davantiD', '1,-1': 'dietroS', '-1,-1': 'dietroD' } // l'auto guarda +z: la sinistra è +x
  const perni = {}
  for (const w of ruote) {
    const n = NOMI[[w.dx, w.dz]], pos = [(w.x - xc) * k, (w.y - terra) * k, (w.z - zc) * k]
    perni[n] = pos.map(tondo)
    mio.push(doc.createNode(n).setMesh(mesh(w.tri, [w.x, w.y, w.z])).setTranslation(pos))
  }

  // ---- i vetri che mancano
  if (A.vetri !== 'no' || LASTRE[nome]) {
    const metri = (i) => [(P[i * 3] - xc) * k, (P[i * 3 + 1] - terra) * k, (P[i * 3 + 2] - zc) * k]
    const tri = scocca.map((t) => [metri(I[t]), metri(I[t + 1]), metri(I[t + 2])]), v = vetriMancanti(tri, [[0, 1], [0, -1], ...(A.vetri === 'tutti' ? [[2, 1], [2, -1]] : [])], (max[1] - terra) * k * 0.5, perni.dietroS[2])
    for (const p of LASTRE[nome]?.muso ?? []) lastra(tri, 2, 1, p, v)
    for (const p of LASTRE[nome]?.fianco ?? []) for (const segno of [1, -1]) lastra(tri, 0, segno, p, v)
    if (v.I.length) {
      const acc = (tipo, dati) => doc.createAccessor().setType(tipo).setArray(dati).setBuffer(rad.listBuffers()[0])
      const pr = doc.createPrimitive().setMaterial(doc.createMaterial('vetro')).setAttribute('POSITION', acc('VEC3', new Float32Array(v.P))).setAttribute('NORMAL', acc('VEC3', new Float32Array(v.N))).setIndices(acc('SCALAR', new Uint32Array(v.I)))
      mio.push(doc.createNode('vetri').setMesh(doc.createMesh('vetri').addPrimitive(pr)))
    }
    console.log(`  vetri: ${v.I.length / 3} triangoli`)
  }

  // ---- vernice al magenta, se è nata di un altro colore
  const base = mat.getBaseColorTexture()
  if (A.vernice) {
    const { data, info } = await sharp(Buffer.from(base.getImage())).removeAlpha().raw().toBuffer({ resolveWithObject: true })
    const T = info.width, H = info.height
    let dove = null
    if (A.vernice === 'portiere') { // solo i triangoli dei fianchi, in mezzo all'auto
      dove = new Uint8Array(T * H)
      for (const t of scocca) {
        const v = [I[t], I[t + 1], I[t + 2]], m = (j) => (P[v[0] * 3 + j] + P[v[1] * 3 + j] + P[v[2] * 3 + j]) / 3
        const nx = Math.abs(N[v[0] * 3] + N[v[1] * 3] + N[v[2] * 3]) / 3
        if (nx < 0.6 || Math.abs(m(2) - zc) > 0.27 * lung || m(1) > 0.09 * lung) continue
        const x = v.map((q) => U[q * 2] * T), y = v.map((q) => U[q * 2 + 1] * H), D = (y[1] - y[2]) * (x[0] - x[2]) + (x[2] - x[1]) * (y[0] - y[2])
        if (!D) continue
        for (let py = Math.floor(Math.min(...y)) - 1; py <= Math.max(...y) + 1; py++) for (let px = Math.floor(Math.min(...x)) - 1; px <= Math.max(...x) + 1; px++) {
          const l0 = ((y[1] - y[2]) * (px - x[2]) + (x[2] - x[1]) * (py - y[2])) / D, l1 = ((y[2] - y[0]) * (px - x[2]) + (x[0] - x[2]) * (py - y[2])) / D
          if (l0 > -0.06 && l1 > -0.06 && 1 - l0 - l1 > -0.06 && px >= 0 && py >= 0 && px < T && py < H) dove[py * T + px] = 1
        }
      }
    }
    const liscio = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
    const peso = (i) => {
      const r = data[i], g = data[i + 1], b = data[i + 2], M = Math.max(r, g, b), m = Math.min(r, g, b), sat = M ? (M - m) / M : 0
      if (A.vernice === 'magenta') { // già magenta, ma più blu del #E0109A: il gioco ne farebbe tinte bluastre. Si raddrizza la tinta
        const h = M === m ? -1 : M === r ? (60 * ((g - b) / (M - m)) + 360) % 360 : M === b ? 60 * ((r - g) / (M - m)) + 240 : -1
        return liscio(270, 290, h) * (1 - liscio(345, 355, h)) * liscio(0.35, 0.5, sat) * liscio(30, 60, M)
      }
      if (dove) return dove[i / 3] ? liscio(90, 170, m) * (1 - liscio(0.12, 0.25, sat)) : 0
      const tinta = M === r && M > m ? 60 * ((g - b) / (M - m)) : -1 // il giallo sta fra 38 e 62 gradi, gli indicatori arancioni sotto
      return liscio(33, 40, tinta) * (1 - liscio(62, 70, tinta)) * liscio(0.18, 0.34, sat) * liscio(40, 90, M)
    }
    const luci = []
    for (let i = 0; i < data.length; i += 3) if (peso(i) > 0.9) luci.push(Math.max(data[i], data[i + 1], data[i + 2]))
    luci.sort((a, b) => a - b)
    const rif = luci[luci.length >> 1] || 255
    for (let i = 0; i < data.length; i += 3) {
      const w = peso(i)
      if (!w) continue
      const l = A.vernice === 'magenta' ? Math.min(1.12, Math.max(data[i], data[i + 2] * 224 / 154) / 224) : Math.min(1.12, Math.max(data[i], data[i + 1], data[i + 2]) / rif)
      for (const [j, v] of [224, 16, 154].entries()) data[i + j] = Math.min(255, data[i + j] * (1 - w) + v * l * w)
    }
    base.setImage(await sharp(data, { raw: { width: T, height: H, channels: 3 } }).png().toBuffer()).setMimeType('image/png')
    console.log(`  vernice: ${(luci.length / (T * H) * 100).toFixed(0)}% della trama`)
  }

  // nate senza PBR: manca la trama metallo/ruvidezza, e il gioco (metalness e roughness a 1, auto.ts) le vedrebbe di
  // metallo puro, coi cerchi neri e le tinte sbiadite. Si ricava dai colori, con i valori delle auto nate con PBR:
  // metallo a zero; ruvidezza 60 la vernice, 55 i chiari (cerchi, cromature), 85 i grigi, 105 il nero (gomme, plastica)
  if (!mat.getMetallicRoughnessTexture()) {
    const { data, info } = await sharp(Buffer.from(base.getImage())).resize(1024, 1024, { fit: 'fill' }).removeAlpha().raw().toBuffer({ resolveWithObject: true })
    const mr = Buffer.alloc(info.width * info.height * 3)
    for (let i = 0, o = 0; i < data.length; i += info.channels, o += 3) {
      const r = data[i], g = data[i + 1], b = data[i + 2], mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2
      const magenta = r > 120 && b > 70 && g < r * 0.55
      mr[o] = 255; mr[o + 1] = magenta ? 60 : mx - mn < 30 ? (l < 50 ? 105 : l < 130 ? 85 : 55) : 80; mr[o + 2] = 0
    }
    const t = doc.createTexture('ruvido').setImage(await sharp(mr, { raw: { width: info.width, height: info.height, channels: 3 } }).png().toBuffer()).setMimeType('image/png')
    mat.setMetallicRoughnessTexture(t).setMetallicFactor(1).setRoughnessFactor(1)
    console.log('  ruvidezza ricavata dai colori (modello senza PBR)')
  }

  for (const n of scena.listChildren()) n.dispose()
  for (const n of mio) scena.addChild(n)
  base.setName('base'); mat.getNormalTexture()?.setName('normali'); mat.getMetallicRoughnessTexture()?.setName('ruvido')
  await doc.transform(dedup(), prune(),
    textureCompress({ encoder: sharp, targetFormat: 'webp', slots: /^baseColor/, resize: [2048, 2048], quality: 82 }),
    textureCompress({ encoder: sharp, targetFormat: 'webp', slots: /^(normal|metallic)/, resize: [1024, 1024], quality: 78 }))
  // triangoli compressi, normali piatte tolte e la copia leggera per i telefoni (public/auto/telefono)
  await scriviAuto(doc, nome, true)
  misure[nome] = { L: A.L, W: tondo((max[0] - min[0]) * k), H: A.H ?? tondo((max[1] - terra) * k), r: tondo(Math.max(...ruote.map((w) => w.r)) * k), perni }
  console.log(nome.padEnd(11), (fs.statSync(`${radice}public/auto/${nome}.glb`).size / 1024).toFixed(0).padStart(5), 'kB  ruote', ruote.map((w) => w.tri.length).join('/'), ' scocca', scocca.length, JSON.stringify(misure[nome]).slice(0, 60))
}
fs.writeFileSync(fileMisure, JSON.stringify(misure, null, 1) + '\n')
