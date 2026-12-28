// Il programma di gara della landing: per ogni tappa tracciato visto dall'alto, lunghezza, salita e luoghi.
// Da rilanciare quando cambia una pista: node scripts/tracciati.mjs  (scrive src/tracciati.json)
import fs from 'fs'
const P = new URL('../public/piste/', import.meta.url).pathname, W = 220, H = 64
const out = JSON.parse(fs.readFileSync(P + 'indice.json')).sort((a, b) => a.numero - b.numero).map((v) => {
  const t = JSON.parse(fs.readFileSync(`${P}${v.id}.json`)), q = t.percorso, ys = q.map((p) => p[1])
  // girato in orizzontale quando è più alto che largo: nelle fasce c'è posto in larghezza
  let xy = q.map((p) => [p[0], p[2]]); const giro = (k) => Math.max(...xy.map((p) => p[k])) - Math.min(...xy.map((p) => p[k]))
  if (giro(1) > giro(0)) xy = xy.map(([x, z]) => [-z, x])
  const x0 = Math.min(...xy.map((p) => p[0])), z0 = Math.min(...xy.map((p) => p[1])), k = Math.min(W / giro(0), H / giro(1)), passo = Math.ceil(xy.length / 90)
  const s = xy.filter((_, i) => i % passo === 0 || i === xy.length - 1).map(([x, z]) => `${((x - x0) * k).toFixed(1)} ${((z - z0) * k).toFixed(1)}`)
  return { ...v, km: +(t.lunghezza / 1000).toFixed(1), salita: Math.round(Math.max(...ys) - Math.min(...ys)), luoghi: t.porte.map((p) => p.nome), w: Math.ceil(giro(0) * k), h: Math.ceil(giro(1) * k), d: 'M' + s.join('L') }
})
fs.writeFileSync(new URL('../src/tracciati.json', import.meta.url).pathname, JSON.stringify(out))
for (const t of out) console.log(t.numero, t.nome, t.km, t.salita, t.luoghi.join(' / '))
