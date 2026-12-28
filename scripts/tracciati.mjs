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
const out = JSON.parse(fs.readFileSync(P + 'indice.json')).sort((a, b) => a.numero - b.numero).map((v) => disegna(v))
fs.writeFileSync(new URL('../src/tracciati.json', import.meta.url).pathname, JSON.stringify(out))
for (const t of out) console.log(t.numero, t.nome, t.km, t.salita, t.luoghi.join(' / '))
// i rally (scripts/rally.json): ogni prova è la somma dei suoi settori, disegnati nello stesso riferimento. Scrive src/rally.json
const rally = JSON.parse(fs.readFileSync(new URL('rally.json', import.meta.url))).map(({ gara, ...r }) => {
  const prove = r.prove.map((p) => {
    const T = p.settori.map((s) => JSON.parse(fs.readFileSync(`${P}${s.id}.json`))), [lat0, lon0] = T[0].origine, ultimo = T.length - 1
    // si corre da 40 m dopo l'inizio (tranne il primo settore) a 200 m prima della fine (tranne l'ultimo): vedi src/pista.ts
    const settori = p.settori.map((s, i) => ({ id: s.id, nome: s.nome, metri: Math.round(T[i].lunghezza - (i ? 40 : 0) - (i < ultimo ? 200 : 80)) }))
    const percorso = T.flatMap((t) => t.percorso.map(([x, y, z]) => [x + (t.origine[1] - lon0) * 111320 * Math.cos((lat0 * Math.PI) / 180), y, z - (t.origine[0] - lat0) * 110574]))
    const { km, salita, luoghi, w, h, d } = disegna({}, { percorso, lunghezza: settori.reduce((a, s) => a + s.metri, 0), porte: T.flatMap((t) => t.porte) })
    return { id: p.id, nome: p.nome, sottotitolo: p.sottotitolo, ...(p.monti ? { monti: p.monti } : {}), settori, km, salita, luoghi, w, h, d }
  })
  return { ...r, prove, km: +prove.reduce((s, x) => s + x.km, 0).toFixed(1) }
})
fs.writeFileSync(new URL('../src/rally.json', import.meta.url).pathname, JSON.stringify(rally))
for (const r of rally) console.log(r.nome, r.prove.map((p) => `${p.nome} ${p.km} km ${p.salita} m, settori ${p.settori.map((s) => s.metri).join(' ')}`).join(' / '))
