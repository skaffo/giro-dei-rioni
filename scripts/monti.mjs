// Le montagne intorno a Lecco, una volta sola per tutte le tappe, dalle quote vere (tessere Terrarium).
//
//   node scripts/monti.mjs <cartella cache> [zona]
//
// zona: niente per Lecco; «valsassina» per le prove del rally in Valsassina (Grigne, Pizzo dei Tre Signori, Legnone),
// che scrive public/piste/monti-valsassina-quote.webp e -normali.webp. Le piste la scelgono col campo «monti».
//
// Scrive public/piste/monti-quote.webp (1024², 33 m: rosso·256 + verde, in quarti di metro; WebP senza perdita,
// meno della metà del PNG) e
// public/piste/monti-normali.webp (2048², 17 m: da che parte guarda ogni pezzo di versante; est, alto, sud).
// Il quadrato è centrato su CENTRO, in metri come in piste-rioni.py; gli stessi numeri stanno in src/monti.ts.
// Serve, solo qui: npm i --no-save sharp
import fs from 'node:fs'
import sharp from 'sharp'

const ZONE = { '': [45.852, 9.405], valsassina: [45.99, 9.41] }, zona = process.argv[3] || ''
const CENTRO = ZONE[zona], LATO = 34000, Z = 13, N = 2048, nome = zona ? `monti-${zona}` : 'monti'
if (!CENTRO) throw new Error(`zona sconosciuta: ${zona}`)
const cache = process.argv[2] + '/terrarium'; fs.mkdirSync(cache, { recursive: true })
const kx = 111320 * Math.cos(CENTRO[0] * Math.PI / 180), ky = 110574, n = 2 ** Z
const px = (lon, lat) => [(lon + 180) / 360 * n * 256 - 0.5, (1 - Math.asinh(Math.tan(lat * Math.PI / 180)) / Math.PI) / 2 * n * 256 - 0.5]
const [X0, Y0] = px(CENTRO[1] - LATO / 2 / kx, CENTRO[0] + LATO / 2 / ky), [X1, Y1] = px(CENTRO[1] + LATO / 2 / kx, CENTRO[0] - LATO / 2 / ky)
const tess = new Map(), da = []
for (let y = Math.floor(Y0 / 256); y <= Math.floor((Y1 + 1) / 256); y++) for (let x = Math.floor(X0 / 256); x <= Math.floor((X1 + 1) / 256); x++) da.push([x, y])
await Promise.all(Array.from({ length: 8 }, async () => { while (da.length) {
  const [x, y] = da.pop(), f = `${cache}/${Z}_${x}_${y}.png`
  if (!fs.existsSync(f)) { const r = await fetch(`https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${Z}/${x}/${y}.png`); if (!r.ok) throw new Error(`${f}: ${r.status}`); fs.writeFileSync(f, Buffer.from(await r.arrayBuffer())) }
  const d = await sharp(f).removeAlpha().raw().toBuffer(), h = new Float32Array(65536); for (let i = 0; i < 65536; i++) h[i] = d[i * 3] * 256 + d[i * 3 + 1] + d[i * 3 + 2] / 256 - 32768
  tess.set(`${x},${y}`, h) } }))
const val = (X, Y) => tess.get(`${X >> 8},${Y >> 8}`)[(Y & 255) * 256 + (X & 255)]
const passo = LATO / (N - 1), H = new Float32Array(N * N)
for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
  const [X, Y] = px(CENTRO[1] + (i * passo - LATO / 2) / kx, CENTRO[0] - (j * passo - LATO / 2) / ky), x = Math.floor(X), y = Math.floor(Y), a = X - x, b = Y - y
  H[j * N + i] = (val(x, y) * (1 - a) + val(x + 1, y) * a) * (1 - b) + (val(x, y + 1) * (1 - a) + val(x + 1, y + 1) * a) * b
}
const q = Buffer.alloc(1024 * 1024 * 3), M = 1024, k = (N - 1) / (M - 1)
for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) {
  const x = Math.min(N - 2, Math.floor(i * k)), y = Math.min(N - 2, Math.floor(j * k)), a = i * k - x, b = j * k - y, o = y * N + x
  const v = Math.round(((H[o] * (1 - a) + H[o + 1] * a) * (1 - b) + (H[o + N] * (1 - a) + H[o + N + 1] * a) * b) * 4); q[(j * M + i) * 3] = v >> 8; q[(j * M + i) * 3 + 1] = v & 255
}
await sharp(q, { raw: { width: M, height: M, channels: 3 } }).webp({ lossless: true, effort: 6 }).toFile(new URL(`../public/piste/${nome}-quote.webp`, import.meta.url).pathname)
const nn = Buffer.alloc(N * N * 3); let ripido = 0
for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
  const g = (x, y) => H[Math.min(N - 1, Math.max(0, y)) * N + Math.min(N - 1, Math.max(0, x))], dx = (g(i + 1, j) - g(i - 1, j)) / (2 * passo), dz = (g(i, j + 1) - g(i, j - 1)) / (2 * passo), l = Math.hypot(dx, dz, 1)
  if (1 / l < 0.7) ripido++
  ;[-dx / l, 1 / l, -dz / l].forEach((v, c) => { nn[(j * N + i) * 3 + c] = Math.round((v * 0.5 + 0.5) * 255) })
}
await sharp(nn, { raw: { width: N, height: N, channels: 3 } }).webp({ quality: 86, smartSubsample: true }).toFile(new URL(`../public/piste/${nome}-normali.webp`, import.meta.url).pathname)
let mx = 0; for (const v of H) mx = Math.max(mx, v)
console.log('quota massima', mx.toFixed(0), 'versanti oltre 45°', (ripido / N / N * 100).toFixed(1) + '%')
