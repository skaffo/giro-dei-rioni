// Il programma di gara della landing: per ogni tappa tracciato visto dall'alto, lunghezza, salita e luoghi.
// Da rilanciare quando cambia una pista: node scripts/tracciati.mjs  (scrive src/tracciati.json e src/rally.json)
import fs from 'fs'
const P = new URL('../public/piste/', import.meta.url).pathname, W = 220, H = 64
const disegna = (v, t = JSON.parse(fs.readFileSync(`${P}${v.id}.json`))) => {
  const q = t.percorso, ys = q.map((p) => p[1])
  // girato in orizzontale quando è più alto che largo: nelle fasce c'è posto in larghezza
  let xy = q.map((p) => [p[0], p[2]]); const giro = (k) => Math.max(...xy.map((p) => p[k])) - Math.min(...xy.map((p) => p[k]))
  if (giro(1) > giro(0)) xy = xy.map(([x, z]) => [-z, x])
  const x0 = Math.min(...xy.map((p) => p[0])), z0 = Math.min(...xy.map((p) => p[1])), k = Math.min(W / giro(0), H / giro(1)), passo = Math.ceil(xy.length / 90)
  const s = xy.filter((_, i) => i % passo === 0 || i === xy.length - 1).map(([x, z]) => `${((x - x0) * k).toFixed(1)} ${((z - z0) * k).toFixed(1)}`)
  return { ...v, km: +(t.lunghezza / 1000).toFixed(1), salita: Math.round(Math.max(...ys) - Math.min(...ys)), luoghi: t.porte.map((p) => p.nome), w: Math.ceil(giro(0) * k), h: Math.ceil(giro(1) * k), d: 'M' + s.join('L') }
}
// la carta della presentazione (scripts/mappa.py): le tappe al loro posto vero, su una base larga 1000, e l'altimetria
const CARTE = JSON.parse(fs.readFileSync(new URL('mappe.json', import.meta.url)))
/** 300 di base per tutta la tappa, un'unità di altezza ogni `metri` di quota (uguale per tutte: si confrontano). */
const altimetria = (q, metri) => {
  const y0 = Math.min(...q.map((p) => p[1])), y1 = Math.max(...q.map((p) => p[1])), n = 100, r = Math.max(12, Math.round(q.length / 200))
  const alt = Array.from({ length: n + 1 }, (_, i) => { const c = Math.round((i / n) * (q.length - 1)), v = q.slice(Math.max(0, c - r), c + r + 1); return `${i * 3} ${(76 - (v.reduce((s, p) => s + p[1], 0) / v.length - y0) / metri).toFixed(1)}` })
  return { alt: 'M' + alt.join('L'), quote: [Math.round(y0), Math.round(y1)] }
}
const inCarta = (t, L = CARTE.giro) => {
  const KX = 111320 * Math.cos((((L.sud + L.nord) / 2) * Math.PI) / 180), scala = 1000 / ((L.est - L.ovest) * KX)
  const kx = 111320 * Math.cos((t.origine[0] * Math.PI) / 180), q = t.percorso
  const xy = q.map(([x, , z]) => [((t.origine[1] + x / kx - L.ovest) * KX) * scala, (L.nord - t.origine[0] + z / 110574) * 110574 * scala])
  const passo = Math.ceil(q.length / 140), sfoltito = xy.filter((_, i) => i % passo === 0 || i === q.length - 1)
  return { m: 'M' + sfoltito.map((p) => p.map((v) => v.toFixed(1)).join(' ')).join('L'), xy: sfoltito, ...altimetria(q, 2) }
}
const out = JSON.parse(fs.readFileSync(P + 'indice.json')).sort((a, b) => a.numero - b.numero).map((v) => { const t = JSON.parse(fs.readFileSync(`${P}${v.id}.json`)); return { ...disegna(v, t), ...inCarta(t) } })
// il numero di ogni tappa sta accanto al suo tracciato, dove non copre né gli altri numeri né le altre strade
const messi = []
for (const t of out) {
  let meglio = null
  for (const [x, y] of t.xy) for (const [dx, dy] of [[26, 0], [-26, 0], [0, 26], [0, -26], [20, 20], [-20, 20], [20, -20], [-20, -20]]) {
    const p = [x + dx, y + dy], strade = Math.min(...out.flatMap((o) => o.xy).map((q) => Math.hypot(q[0] - p[0], q[1] - p[1]))), altri = Math.min(99, ...messi.map((q) => Math.hypot(q[0] - p[0], q[1] - p[1])))
    const voto = Math.min(strade, 24) + Math.min(altri, 46) * 1.5 - Math.hypot(x - t.xy[0][0], y - t.xy[0][1]) * 0.02
    if (!meglio || voto > meglio.voto) meglio = { voto, p }
  }
  messi.push(meglio.p); t.n = meglio.p.map(Math.round)
}
for (const t of out) delete t.xy
fs.writeFileSync(new URL('../src/tracciati.json', import.meta.url).pathname, JSON.stringify(out))
for (const t of out) console.log(t.numero, t.nome, t.km, t.salita, t.luoghi.join(' / '))
// i rally (scripts/rally.json): ogni prova è la somma dei suoi settori, disegnati nello stesso riferimento. Scrive src/rally.json
const rally = JSON.parse(fs.readFileSync(new URL('rally.json', import.meta.url))).map((r) => {
  const prove = r.prove.map((p) => {
    const T = p.settori.map((s) => JSON.parse(fs.readFileSync(`${P}${s.id}.json`))), [lat0, lon0] = T[0].origine, ultimo = T.length - 1
    // si corre da 40 m dopo l'inizio (tranne il primo settore) a 200 m prima della fine (tranne l'ultimo): vedi src/pista.ts
    const settori = p.settori.map((s, i) => ({ id: s.id, nome: s.nome, metri: Math.round(T[i].lunghezza - (i ? 40 : 0) - (i < ultimo ? 200 : 80)) }))
    const percorso = T.flatMap((t) => t.percorso.map(([x, y, z]) => [x + (t.origine[1] - lon0) * 111320 * Math.cos((lat0 * Math.PI) / 180), y, z - (t.origine[0] - lat0) * 110574]))
    const { km, salita, luoghi, w, h, d } = disegna({}, { percorso, lunghezza: settori.reduce((a, s) => a + s.metri, 0), porte: T.flatMap((t) => t.porte) })
    return { id: p.id, nome: p.nome, sottotitolo: p.sottotitolo, ...(p.monti ? { monti: p.monti } : {}), settori, km, salita, luoghi, w, h, d, ...altimetria(percorso, 7), m: inCarta({ origine: [lat0, lon0], percorso }, CARTE.territorio).m }
  })
  return { ...r, prove, km: +prove.reduce((s, x) => s + x.km, 0).toFixed(1) }
})
fs.writeFileSync(new URL('../src/rally.json', import.meta.url).pathname, JSON.stringify(rally))
for (const r of rally) console.log(r.nome, r.prove.map((p) => `${p.nome} ${p.km} km ${p.salita} m, settori ${p.settori.map((s) => s.metri).join(' ')}`).join(' / '))
