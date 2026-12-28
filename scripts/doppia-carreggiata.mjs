// Dove una tappa sale da una carreggiata e torna dall'altra della stessa strada (via Tonio da Belledo).
//
//   node scripts/doppia-carreggiata.mjs belledo
//
// Va lanciato una volta dopo scripts/piste-rioni.py, che calcola le quote dei due passaggi ognuno per conto suo:
// qui l'andata prende la quota del ritorno, le due corsie si scostano quanto basta perché le transenne non si
// tocchino, e terreno e case vicine seguono. Su una tappa già sistemata non cambia nulla.
import fs from 'node:fs'

const id = process.argv[2], file = new URL(`../public/piste/${id}.json`, import.meta.url)
const d = JSON.parse(fs.readFileSync(file, 'utf8')), p = d.percorso, n = p.length
const LIBERO = 8.4 // fra i due assi: due mezze strade da 3,5 m, le transenne e un filo d'aria
const ascisse = () => { const S = [0]; for (let i = 1; i < n; i++) S.push(S[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][2] - p[i - 1][2])); return S }
const S = ascisse()

/** per ogni punto, il punto più vicino dell'altro passaggio: [distanza, quota, x, z, indice] */
const altro = p.map(([x, , z], i) => {
  let m = [Infinity]
  for (let j = 0; j < n - 1; j++) {
    if (Math.abs(S[j] - S[i]) < 60) continue
    const [ax, ay, az] = p[j], ex = p[j + 1][0] - ax, ez = p[j + 1][2] - az, t = Math.min(1, Math.max(0, ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez || 1)))
    const e = Math.hypot(ax + ex * t - x, az + ez * t - z)
    if (e < m[0]) m = [e, ay + (p[j + 1][1] - ay) * t, ax + ex * t, az + ez * t, j]
  }
  return m
})
const insieme = altro.map((a) => a[0] < 7.4), da = insieme.indexOf(true)
if (da < 0) { console.log(`${id}: nessun tratto doppio`); process.exit() }
let a = da; while (insieme[a + 1]) a++

const media = (v, r) => v.map((_, i) => { let s = 0, k = 0; for (let j = Math.max(0, i - r); j <= Math.min(n - 1, i + r); j++) { s += v[j]; k++ } return s / k })
const prima = p.map((q) => [...q])

// ---- quote: nel tratto doppio l'andata è alta come il ritorno; poi si raccorda dove le due strade si dividono
const y = p.map((q) => q[1])
for (let i = da; i <= a; i++) y[i] = altro[i][1]
let q = a; while (q < n - 1 && y[q + 1] < y[a] - 0.02) q++ // la salita di prima, ormai già fatta
for (let i = a + 1; i <= q; i++) y[i] = y[a] + (y[q + 1] - y[a]) * ((S[i] - S[a]) / (S[q + 1] - S[a]))
let liscia = y; for (let g = 0; g < 3; g++) liscia = media(liscia, 5)
const peso = (i) => Math.min(1, Math.max(0, Math.min(i - (da - 25), q + 25 - i) / 15))
p.forEach((v, i) => { v[1] = +(v[1] + (liscia[i] - v[1]) * peso(i)).toFixed(2) })

// ---- le corsie si scostano a vicenda
let via = p.map((v, i) => { const [e, , x, z] = altro[i]; return e < LIBERO ? [(v[0] - x) / e * (LIBERO - e) / 2, (v[2] - z) / e * (LIBERO - e) / 2] : [0, 0] })
for (let g = 0; g < 3; g++) { const X = media(via.map((v) => v[0]), 5), Z = media(via.map((v) => v[1]), 5); via = X.map((x, i) => [x, Z[i]]) }
p.forEach((v, i) => { v[0] = +(v[0] + via[i][0]).toFixed(2); v[2] = +(v[2] + via[i][1]).toFixed(2) })

// ---- il terreno e le case seguono la strada più vicina, sempre meno allontanandosi (come in piste-rioni.py)
const vicino = (x, z, strada) => { let m = [Infinity, 0]; strada.forEach((v, i) => { const e = Math.hypot(v[0] - x, v[2] - z); if (e < m[0]) m = [e, i] }); return m }
const forza = (e) => { const t = Math.min(1, Math.max(0, (e - 6.5) / 30)); return 1 - t * t * (3 - 2 * t) }
const T = d.terreno, zona = p.slice(da - 30, q + 30), x0 = Math.min(...zona.map((v) => v[0])) - 40, x1 = Math.max(...zona.map((v) => v[0])) + 40, z0 = Math.min(...zona.map((v) => v[2])) - 40, z1 = Math.max(...zona.map((v) => v[2])) + 40
const dentro = (x, z) => x > x0 && x < x1 && z > z0 && z < z1
const alza = (x, z, h) => { // toglie la vecchia strada dalla media, mette la nuova
  const [e0, i0] = vicino(x, z, prima), [e1, i1] = vicino(x, z, p), f0 = forza(e0), f1 = forza(e1)
  const naturale = f0 < 0.85 ? (h - (prima[i0][1] - 0.25) * f0) / (1 - f0) : null
  return naturale === null ? p[i1][1] - 0.25 : (p[i1][1] - 0.25) * f1 + naturale * (1 - f1)
}
for (let k = 0; k < T.h.length; k++) { const x = T.x0 + (k % T.nx) * T.cella, z = T.z0 + ((k / T.nx) | 0) * T.cella; if (dentro(x, z)) T.h[k] = +alza(x, z, T.h[k]).toFixed(1) }
// nessuna cella della griglia sporge sulla carreggiata
for (let i = 0; i < n; i++) for (const o of [-3.5, 0, 3.5]) {
  const j = Math.min(i, n - 2), ex = p[j + 1][0] - p[j][0], ez = p[j + 1][2] - p[j][2], l = Math.hypot(ex, ez) || 1, x = p[i][0] - ez / l * o, z = p[i][2] + ex / l * o
  if (!dentro(x, z)) continue
  const k = Math.floor((z - T.z0) / T.cella) * T.nx + Math.floor((x - T.x0) / T.cella)
  for (const c of [k, k + 1, k + T.nx, k + T.nx + 1]) T.h[c] = Math.min(T.h[c], +(p[i][1] - 0.2).toFixed(1))
}
let case_ = 0, strette = []
for (const c of d.edifici) {
  let m = [Infinity, 0], m0 = [Infinity, 0]
  for (let k = 0; k < c.p.length; k++) { const [ax, az] = c.p[k], [bx, bz] = c.p[(k + 1) % c.p.length]
    for (let t = 0; t < 1; t += 0.1) { const x = ax + (bx - ax) * t, z = az + (bz - az) * t; if (!dentro(x, z)) continue
      const e = vicino(x, z, p); if (e[0] < m[0]) m = e; const f = vicino(x, z, prima); if (f[0] < m0[0]) m0 = f } }
  if (m[0] < 36) { const su = (p[m[1]][1] - prima[m0[1]][1]) * forza(m[0]); if (Math.abs(su) > 0.05) { c.b = +(c.b + su).toFixed(1); case_++ } }
  if (m[0] < p[m[1]][3] / 2 + 1.1) strette.push([+m[0].toFixed(1), +m0[0].toFixed(1), Math.round(ascisse()[m[1]])])
}
for (const [k, u] of [['da', da], ['a', a], ['raccordo', q]]) console.log(k, Math.round(S[u]))
d.lunghezza = +ascisse().at(-1).toFixed(1)
fs.writeFileSync(file, JSON.stringify(d))
const pend = Math.max(...p.slice(1).map((v, i) => Math.abs(v[1] - p[i][1]) / Math.hypot(v[0] - p[i][0], v[2] - p[i][2])))
console.log(`${id}: ${d.lunghezza} m, ${case_} case spostate in quota, pendenza massima ${(pend * 100).toFixed(1)}%, case troppo vicine [distanza, prima, metri]:`, JSON.stringify(strette))
