// Le pagine vere del sito, per i motori di ricerca e per chi arriva da un link: una per ogni gara
// (dist/gare/<gara>/index.html), una per la sfida del giorno e una per la classifica, più la sitemap con tutte.
// Sono pagine leggere, senza il gioco dentro: titolo e descrizione loro, i dati veri della gara (chilometri, salita,
// luoghi, il tracciato visto dall'alto), le storie del rione e un pulsante che apre il gioco lì (../../?tappa=…).
// Le scrive il build (vite.config.ts), dai file del gioco: public/piste/*.json, src/rally.json, src/rioni.ts.

import fs from 'node:fs'
import path from 'node:path'
import type { Plugin } from 'vite'
import rally from '../src/rally.json'
import { RIONI } from '../src/rioni'

const SITO = 'https://skaffo.github.io/giro-dei-rioni/'
const esc = (t: string) => t.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)
const km = (m: number) => (m / 1000).toFixed(1).replace('.', ',').replace(',0', '')

interface Gara { id: string; tappa: string; numero: number; nome: string; colore: string; sotto: string; metri: number; salita: number; quote: [number, number]; luoghi: string[]; svg: string; settori?: string[] }

function tracciato(P: number[][]) {
  const x = P.map((p) => p[0]), z = P.map((p) => p[2]), x0 = Math.min(...x), z0 = Math.min(...z), lx = Math.max(...x) - x0, lz = Math.max(...z) - z0
  const W = 300, H = 180, k = Math.min(W / (lx || 1), H / (lz || 1)), passo = Math.max(1, Math.floor(P.length / 260))
  let d = ''
  for (let i = 0; i < P.length; i += passo) d += `${i ? 'L' : 'M'}${((P[i][0] - x0) * k + (W - lx * k) / 2).toFixed(1)} ${((P[i][2] - z0) * k + (H - lz * k) / 2).toFixed(1)}`
  return `<svg viewBox="-12 -12 ${W + 24} ${H + 24}" role="img" aria-label="Il tracciato visto dall'alto"><path d="${d}"/></svg>`
}

/** quota della partenza del primo settore e dell'arrivo dell'ultimo */
function estremi(pub: string, settori: string[]): [number, number] {
  const leggi = (id: string) => JSON.parse(fs.readFileSync(path.join(pub, `piste/${id}.json`), 'utf8')).percorso as number[][]
  const a = leggi(settori[0]), b = leggi(settori[settori.length - 1])
  return [Math.round(a[0][1]), Math.round(b[b.length - 1][1])]
}

function gare(pub: string): Gara[] {
  const indice: { id: string; nome: string; numero: number; colore: string }[] = JSON.parse(fs.readFileSync(path.join(pub, 'piste/indice.json'), 'utf8'))
  const out: Gara[] = indice.map((v) => {
    const t = JSON.parse(fs.readFileSync(path.join(pub, `piste/${v.id}.json`), 'utf8'))
    // come nel menu del gioco (menu.ts): dal punto più basso al più alto
    const y = t.percorso.map((p: number[]) => p[1]), salita = Math.max(...y) - Math.min(...y)
    return { id: v.id, tappa: v.id, numero: v.numero, nome: v.nome, colore: v.colore, sotto: t.sottotitolo ?? '', metri: t.lunghezza, salita: Math.round(salita), quote: [Math.round(y[0]), Math.round(y[y.length - 1])], luoghi: t.porte.map((p: { nome: string }) => p.nome), svg: tracciato(t.percorso) }
  })
  for (const r of rally as { id: string; numero: number; nome: string; colore: string; prove: { id: string; sottotitolo: string; km: number; salita: number; luoghi: string[]; w: number; h: number; d: string; settori: { id: string; nome: string }[] }[] }[]) {
    const p = r.prove[0]
    out.push({ id: r.id, tappa: p.id, numero: r.numero, nome: r.nome, colore: r.colore, sotto: p.sottotitolo, metri: p.km * 1000, salita: p.salita, quote: estremi(pub, p.settori.map((x) => x.id)), luoghi: p.luoghi, settori: p.settori.map((s) => s.nome),
      svg: `<svg viewBox="-8 -8 ${p.w + 16} ${p.h + 16}" role="img" aria-label="Il tracciato visto dall'alto"><path d="${p.d}" style="stroke-width:3"/></svg>` })
  }
  return out.sort((a, b) => a.numero - b.numero)
}

const STILE = `
@font-face { font-family: Barlow; font-weight: 500; font-display: swap; src: url(/giro-dei-rioni/fonts/barlow-condensed-latin-500-normal.woff2) format('woff2'); }
@font-face { font-family: Barlow; font-weight: 800; font-display: swap; src: url(/giro-dei-rioni/fonts/barlow-condensed-latin-800-normal.woff2) format('woff2'); }
@font-face { font-family: Barlow; font-weight: 900; font-style: italic; font-display: swap; src: url(/giro-dei-rioni/fonts/barlow-condensed-latin-900-italic.woff2) format('woff2'); }
* { box-sizing: border-box; margin: 0; }
body { background: #0c0d10; color: #fff; font: 500 20px/1.4 Barlow, 'Arial Narrow', sans-serif; }
a { color: inherit; }
header { display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: max(14px, env(safe-area-inset-top)) clamp(16px, 5vw, 64px) 14px; }
header a { font: italic 900 28px/1 Barlow, sans-serif; text-decoration: none; text-transform: uppercase; }
main { max-width: 1100px; margin: 0 auto; padding: 8px clamp(16px, 5vw, 64px) 40px; display: grid; grid-template-columns: minmax(0, 1.1fr) minmax(0, 0.9fr); gap: 18px 48px; }
.testa { grid-column: 1 / -1; border-left: 10px solid var(--c); padding-left: 18px; }
.testa small { font-weight: 800; letter-spacing: .04em; text-transform: uppercase; color: #c9ccd2; }
h1 { font: italic 900 clamp(54px, 9vw, 112px)/.9 Barlow, sans-serif; text-transform: uppercase; margin-top: 6px; }
.sotto { margin-top: 10px; max-width: 34em; font-size: 22px; }
.numeri { display: flex; flex-wrap: wrap; gap: 8px 28px; padding: 0; list-style: none; }
.numeri b { display: block; font: italic 900 46px/1 Barlow, sans-serif; color: var(--c); }
.corri { display: inline-block; margin: 6px 0 4px; padding: 12px 38px 14px; background: var(--c); color: var(--s); font: italic 900 38px/1 Barlow, sans-serif; text-decoration: none; text-transform: uppercase; clip-path: polygon(16px 0, 100% 0, 100% calc(100% - 16px), calc(100% - 16px) 100%, 0 100%, 0 16px); }
.corri:is(:hover, :focus-visible) { background: #fff; color: #0c0d10; }
svg { width: 100%; height: auto; background: #17191e; } svg path { fill: none; stroke: var(--c); stroke-width: 6; stroke-linejoin: round; stroke-linecap: round; }
h2 { font: italic 900 30px/1 Barlow, sans-serif; text-transform: uppercase; margin: 18px 0 8px; }
ul.luoghi { padding-left: 1.1em; } p + p { margin-top: 10px; }
.altre { grid-column: 1 / -1; display: flex; flex-wrap: wrap; gap: 6px; padding: 0; list-style: none; }
.altre a { display: block; padding: 8px 12px; border-left: 5px solid var(--a); background: #17191e; text-decoration: none; font-weight: 800; }
.altre a[aria-current] { background: var(--a); color: #0c0d10; }
footer { max-width: 1100px; margin: 0 auto; padding: 18px clamp(16px, 5vw, 64px) max(28px, env(safe-area-inset-bottom)); color: #9aa0a8; font-size: 16px; }
@media (max-width: 760px) { main { grid-template-columns: minmax(0, 1fr); } }`

const su = (c: string) => { const n = parseInt(c.slice(1), 16), r = (n >> 16) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255; return 0.21 * r + 0.72 * g + 0.07 * b > 0.27 ? '#0c0d10' : '#ffffff' }

function pagina(o: { url: string; titolo: string; descrizione: string; colore: string; corpo: string; ld: object }) {
  return `<!DOCTYPE html>
<html lang="it">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <title>${esc(o.titolo)}</title>
  <meta name="description" content="${esc(o.descrizione)}">
  <link rel="canonical" href="${o.url}">
  <meta name="theme-color" content="#0c0d10">
  <meta property="og:type" content="website"><meta property="og:site_name" content="Quel Ramo"><meta property="og:locale" content="it_IT">
  <meta property="og:title" content="${esc(o.titolo)}"><meta property="og:description" content="${esc(o.descrizione)}"><meta property="og:url" content="${o.url}">
  <meta property="og:image" content="${SITO}anteprima-quel-ramo.jpg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
  <meta name="twitter:card" content="summary_large_image"><meta name="twitter:image" content="${SITO}anteprima-quel-ramo.jpg">
  <link rel="icon" href="/giro-dei-rioni/favicon.ico" sizes="48x48"><link rel="icon" type="image/svg+xml" href="/giro-dei-rioni/icona.svg"><link rel="apple-touch-icon" href="/giro-dei-rioni/icona-180.png">
  <script type="application/ld+json">${JSON.stringify(o.ld)}</script>
  <style>${STILE}</style>
</head>
<body style="--c:${o.colore};--s:${su(o.colore)}">
  <header><a href="/giro-dei-rioni/">Quel Ramo</a><a href="/giro-dei-rioni/?tappa=centro" style="font-size:20px">Gioca</a></header>
${o.corpo}
  <footer>Quel Ramo è un gioco di corse in 3D gratis nel browser, sulle strade vere di Lecco. Strade, edifici e ferrovie: © OpenStreetMap contributors (ODbL). Meteo: Open-Meteo.com.</footer>
</body>
</html>
`
}

export function scriviPagine(pub: string, dist: string) {
  const tutte = gare(pub), oggi = new Date().toISOString().slice(0, 10), indirizzi = [SITO]
  const altre = (qui?: string) => `<nav aria-label="Le gare" style="grid-column:1/-1"><h2>Le ${tutte.length} gare</h2><ul class="altre">${tutte.map((g) => `<li><a href="/giro-dei-rioni/gare/${g.id}/" style="--a:${g.colore}"${g.id === qui ? ' aria-current="page"' : ''}>${String(g.numero).padStart(2, '0')} ${esc(g.nome)}</a></li>`).join('')}</ul></nav>`
  for (const g of tutte) {
    const r = RIONI[g.id], url = `${SITO}gare/${g.id}/`, rione = g.numero <= 16
    const descrizione = `${g.sotto.replace(/\.$/, '')}. ${km(g.metri)} km, ${g.salita} m di dislivello${g.luoghi.length ? `, ${g.luoghi.length} luoghi` : ''}: gara ${g.numero} di Quel Ramo, corse in 3D gratis nel browser sulle strade vere di Lecco.`
    const corpo = `  <main>
    <div class="testa"><small>Gara ${String(g.numero).padStart(2, '0')} · ${rione ? 'rione di Lecco' : 'gara lunga, a settori'}</small><h1>${esc(g.nome)}</h1>${g.sotto ? `<p class="sotto">${esc(g.sotto)}</p>` : ''}</div>
    <section>
      <ul class="numeri"><li><b>${km(g.metri)}</b>km</li><li><b>${g.salita}</b>m di dislivello</li>${g.luoghi.length ? `<li><b>${g.luoghi.length}</b>luoghi</li>` : ''}${g.settori ? `<li><b>${g.settori.length}</b>settori</li>` : ''}</ul>
      <p>Si parte a ${g.quote[0]} m e si arriva a ${g.quote[1]} m sul mare: ${g.quote[1] > g.quote[0] + 5 ? 'in salita' : g.quote[1] < g.quote[0] - 5 ? 'in discesa' : 'quasi in piano'}.</p>
      <a class="corri" href="/giro-dei-rioni/?tappa=${encodeURIComponent(g.tappa)}">Corri questa gara</a>
      ${g.luoghi.length ? `<h2>Dove si passa</h2><ul class="luoghi">${g.luoghi.map((l) => `<li>${esc(l)}${r?.luoghi[l] ? `: ${esc(r.luoghi[l])}` : ''}</li>`).join('')}</ul>` : ''}
      ${g.settori ? `<h2>I settori</h2><ol class="luoghi">${g.settori.map((s) => `<li>${esc(s)}</li>`).join('')}</ol>` : ''}
      ${r ? `<h2>Il rione</h2>${r.gente ? `<p>Gli abitanti si chiamano <b>${esc(r.gente[0])}</b>: ${esc(r.gente[1])}.</p>` : ''}${r.storie.map((s) => `<p>${esc(s)}</p>`).join('')}` : ''}
    </section>
    <figure>${g.svg}<figcaption style="font-size:16px;color:#9aa0a8;margin-top:6px">Il percorso vero, nord in alto: le strade sono chiuse per la gara.</figcaption></figure>
    ${altre(g.id)}
  </main>`
    const ld = { '@context': 'https://schema.org', '@type': 'WebPage', name: `${g.nome}: gara ${g.numero} di Quel Ramo`, description: descrizione, url, inLanguage: 'it',
      isPartOf: { '@type': 'VideoGame', name: 'Quel Ramo', url: SITO }, about: { '@type': 'Place', name: `${g.nome}, Lecco`, address: { '@type': 'PostalAddress', addressLocality: 'Lecco', addressRegion: 'LC', addressCountry: 'IT' } } }
    fs.mkdirSync(path.join(dist, 'gare', g.id), { recursive: true })
    fs.writeFileSync(path.join(dist, 'gare', g.id, 'index.html'), pagina({ url, titolo: `${g.nome}, gara ${g.numero}: corsa in 3D sulle strade vere di Lecco · Quel Ramo`, descrizione, colore: g.colore, corpo, ld }))
    indirizzi.push(url)
  }
  // l'elenco delle gare
  fs.mkdirSync(path.join(dist, 'gare'), { recursive: true })
  fs.writeFileSync(path.join(dist, 'gare', 'index.html'), pagina({ url: `${SITO}gare/`, titolo: `Le ${tutte.length} gare di Quel Ramo: i rioni di Lecco, i laghi e la Valsassina`, colore: '#ffb700',
    descrizione: `Le ${tutte.length} gare di Quel Ramo, corse in 3D gratis nel browser: i sedici rioni di Lecco e dieci gare lunghe tra il lago, la Valsassina, Morterone e i Piani Resinelli.`,
    corpo: `  <main><div class="testa"><small>Quel Ramo</small><h1>Le gare</h1><p class="sotto">Sedici rioni di Lecco, uno per gara, e dieci gare lunghe a settori fuori città. Strade vere, chiuse per la corsa.</p><a class="corri" href="/giro-dei-rioni/?gare">Scegli e corri</a></div>${altre()}</main>`,
    ld: { '@context': 'https://schema.org', '@type': 'CollectionPage', name: 'Le gare di Quel Ramo', url: `${SITO}gare/`, isPartOf: { '@type': 'VideoGame', name: 'Quel Ramo', url: SITO } } }))
  indirizzi.push(`${SITO}gare/`)
  // la sfida del giorno e la classifica: cosa sono, e il pulsante che ci porta
  const fisse: [string, string, string, string, string][] = [
    ['giorno', 'La sfida del giorno', 'Ogni giorno una prova uguale per tutti: stessa gara, stessa auto, stesso meteo. Si rigioca quanto si vuole e si condivide il tempo.', '/giro-dei-rioni/?giorno', 'Corri la sfida di oggi'],
    ['classifica', 'La classifica', 'Chi è più veloce su ogni gara di Quel Ramo e chi ha più punti nel campionato: basta un nome e un volto, senza registrarsi.', '/giro-dei-rioni/?classifica', 'Apri la classifica'],
  ]
  for (const [id, titolo, testo, dove, bottone] of fisse) {
    const url = `${SITO}${id}/`
    fs.mkdirSync(path.join(dist, id), { recursive: true })
    fs.writeFileSync(path.join(dist, id, 'index.html'), pagina({ url, titolo: `${titolo} · Quel Ramo, corse in 3D sulle strade di Lecco`, descrizione: testo, colore: '#e6002e',
      corpo: `  <main><div class="testa"><small>Quel Ramo</small><h1>${esc(titolo)}</h1><p class="sotto">${esc(testo)}</p><a class="corri" href="${dove}">${esc(bottone)}</a></div>${altre()}</main>`,
      ld: { '@context': 'https://schema.org', '@type': 'WebPage', name: titolo, description: testo, url, isPartOf: { '@type': 'VideoGame', name: 'Quel Ramo', url: SITO } } }))
    indirizzi.push(url)
  }
  fs.writeFileSync(path.join(dist, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${indirizzi.map((u) => `  <url><loc>${u}</loc><lastmod>${oggi}</lastmod><changefreq>${u === SITO || u.endsWith('giorno/') ? 'daily' : 'weekly'}</changefreq></url>`).join('\n')}\n</urlset>\n`)
  return indirizzi.length
}

/** Il plugin: alla fine del build scrive le pagine in dist. */
export default function pagine(): Plugin {
  let radice = '', fuori = ''
  return {
    name: 'pagine', apply: 'build',
    configResolved(c) { radice = c.publicDir; fuori = path.resolve(c.root, c.build.outDir) },
    closeBundle() { const n = scriviPagine(radice, fuori); console.log(`pagine: ${n} indirizzi nella sitemap`) },
  }
}
