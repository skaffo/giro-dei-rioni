// Il cruscotto di chi gestisce il gioco (cruscotto.html): tutti i piloti e i numeri del gioco, dietro una password.
// La password non è qui (il sito è pubblico): la controlla il database (supabase/cruscotto.sql), che risponde solo a lei.
// Si tiene nella sessione del browser, non oltre: chiusa la scheda, va rimessa.

import { AUTO, type Forma } from './auto'
import { voltoGiocatore } from './giocatore'
import programma from './tracciati.json'
import { RALLY } from './rally'

const BASE = (import.meta.env.VITE_SUPABASE_URL ?? '').replace(/\/$/, ''), CHIAVE = import.meta.env.VITE_SUPABASE_KEY ?? ''
const SESSIONE = 'giro.cruscotto'
const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)
const GARE = new Map<string, { nome: string; numero: number; colore: string }>([
  ...programma.map((t) => [t.id, { nome: t.nome, numero: t.numero, colore: t.colore }] as const),
  ...RALLY.flatMap((r) => [r.id, ...r.prove.map((p) => p.id)].map((id) => [id, { nome: r.nome, numero: r.numero, colore: r.colore }] as const)),
])

interface Pilota { nome: string; volto: string; creato: string; visto: string; gare: number; sfide: number; punti: number; vittorie: number; record: number; auto: string | null }
interface Dati {
  ora: string; piloti: number; nuovi_7: number; nuovi_30: number; attivi_1: number; attivi_7: number; tempi: number; risultati: number
  giorni: { g: string; nuovi: number; tempi: number; risultati: number }[]
  gare: { gara: string; piloti: number; tempi: number; record: number; di: string; ultimo: string }[]
  auto: { auto: string; volte: number }[]
  meteo: Record<string, number>
  sfide: { giorno: number; piloti: number }[]
  elenco: Pilota[]
}

const radice = document.getElementById('cruscotto')!
document.head.insertAdjacentHTML('beforeend', `<style>${STILE()}</style>`)

const tempo = (t: number) => { const m = Math.floor(t / 60), s = t - m * 60; return `${m}:${s.toFixed(2).padStart(5, '0').replace('.', ',')}` }
const data = (s: string) => new Date(s).toLocaleDateString('it-IT', { day: 'numeric', month: 'short' })
const fa = (s: string) => {
  const m = (Date.now() - new Date(s).getTime()) / 60000
  if (m < 2) return 'adesso'; if (m < 60) return `${Math.round(m)} min fa`
  const h = m / 60; if (h < 24) return `${Math.round(h)} h fa`
  const g = h / 24; return g < 2 ? 'ieri' : g < 30 ? `${Math.round(g)} giorni fa` : data(s)
}
const n = (x: number) => x.toLocaleString('it-IT')

async function chiedi(password: string): Promise<Dati> {
  const r = await fetch(`${BASE}/rest/v1/rpc/cruscotto`, { method: 'POST', headers: { apikey: CHIAVE, 'content-type': 'application/json' }, body: JSON.stringify({ p_password: password }), signal: AbortSignal.timeout(15000) })
  if (r.status === 401 || r.status === 400 || r.status === 403) {
    const e = (await r.json().catch(() => null)) as { message?: string; code?: string } | null
    throw new Error(e?.code === '28P01' || /password/i.test(e?.message ?? '') ? 'password' : e?.message ?? `errore ${r.status}`)
  }
  if (r.status === 404) throw new Error('manca')
  if (!r.ok) throw new Error(`errore ${r.status}`)
  return r.json() as Promise<Dati>
}

function accesso(errore = '') {
  radice.innerHTML = `<form class="cr-entra"><h1>Cruscotto</h1><p>Quel Ramo, solo per chi gestisce il gioco.</p>
    <label>Password<input type="password" name="p" autocomplete="current-password" required minlength="12" autofocus></label>
    ${errore ? `<p class="cr-errore" role="alert">${esc(errore)}</p>` : ''}<button>Entra</button></form>`
  const f = radice.querySelector('form')!
  f.addEventListener('submit', (e) => { e.preventDefault(); void entra((f.elements.namedItem('p') as HTMLInputElement).value) })
}

async function entra(password: string) {
  if (!BASE || !CHIAVE) { accesso('Questa copia del sito non ha la classifica in rete.'); return }
  radice.innerHTML = '<p class="cr-attesa" role="status">Un momento…</p>'
  try {
    const d = await chiedi(password)
    sessionStorage.setItem(SESSIONE, password)
    mostra(d, password)
  } catch (e) {
    sessionStorage.removeItem(SESSIONE)
    const m = (e as Error).message
    accesso(m === 'password' ? 'Password sbagliata.' : m === 'manca' ? 'Nel database manca il cruscotto: va lanciato supabase/cruscotto.sql.' : 'Il database non risponde. Riprova fra poco.')
  }
}

/** Una colonna di barre giorno per giorno: una serie sola, un colore solo, il valore al passaggio del dito o del mouse. */
function barre(titolo: string, valori: { g: string; v: number }[], colore: string) {
  const W = 600, H = 150, max = Math.max(1, ...valori.map((x) => x.v)), passo = W / valori.length, larga = Math.max(2, passo - 2)
  const tacca = Math.pow(10, Math.floor(Math.log10(max))), alto = Math.ceil(max / tacca) * tacca
  const y = (v: number) => H - (v / alto) * H
  const righe = [0.5, 1].map((k) => `<line x1="0" x2="${W}" y1="${y(alto * k)}" y2="${y(alto * k)}"/><text x="${W}" y="${y(alto * k) - 4}" text-anchor="end">${n(alto * k)}</text>`).join('')
  const segni = valori.map((x, i) => {
    const h = H - y(x.v), r = Math.min(3, larga / 2, h)
    const forma = h > 0 ? `<path d="M${i * passo + 1} ${H}V${y(x.v) + r}q0 -${r} ${r} -${r}h${larga - 2 * r}q${r} 0 ${r} ${r}V${H}Z" fill="${colore}"/>` : ''
    return `<g class="cr-colonna" tabindex="0" data-t="${esc(`${data(x.g)}: ${n(x.v)}`)}"><rect x="${i * passo}" y="0" width="${passo}" height="${H}" fill="transparent"/>${forma}</g>`
  }).join('')
  const tot = valori.reduce((a, x) => a + x.v, 0)
  return `<figure class="cr-grafico"><figcaption><b>${esc(titolo)}</b><span>${n(tot)} in ${valori.length} giorni</span></figcaption>
    <div class="cr-tela"><svg viewBox="0 -14 ${W} ${H + 30}" preserveAspectRatio="none" role="img" aria-label="${esc(titolo)}, ultimi ${valori.length} giorni">
      <g class="cr-griglia">${righe}</g>${segni}<line class="cr-base" x1="0" x2="${W}" y1="${H}" y2="${H}"/>
      <text class="cr-asse" x="0" y="${H + 14}">${data(valori[0].g)}</text><text class="cr-asse" x="${W}" y="${H + 14}" text-anchor="end">oggi</text></svg>
      <div class="cr-suggerimento" hidden></div></div>
    <details><summary>Tabella</summary><table><thead><tr><th>Giorno</th><th>${esc(titolo)}</th></tr></thead><tbody>${valori.filter((x) => x.v).map((x) => `<tr><td>${data(x.g)}</td><td>${n(x.v)}</td></tr>`).join('') || '<tr><td colspan="2">Nessuno</td></tr>'}</tbody></table></details></figure>`
}

function mostra(d: Dati, password: string) {
  const tile = (v: number, etichetta: string, sotto = '') => `<div class="cr-tile"><strong>${n(v)}</strong><span>${etichetta}</span>${sotto ? `<small>${sotto}</small>` : ''}</div>`
  const autoMax = Math.max(1, ...d.auto.map((a) => a.volte))
  const meteo = Object.entries(d.meteo).sort((a, b) => b[1] - a[1])
  radice.innerHTML = `
    <header class="cr-testa"><h1>Cruscotto</h1><span>aggiornato ${fa(d.ora)}</span><button class="cr-aggiorna">Aggiorna</button><button class="cr-esci">Esci</button></header>
    <section class="cr-tiles">
      ${tile(d.piloti, 'piloti iscritti', `+${n(d.nuovi_7)} in 7 giorni, +${n(d.nuovi_30)} in 30`)}
      ${tile(d.attivi_1, 'attivi oggi', 'hanno mandato un tempo o dei punti nelle ultime 24 ore')}
      ${tile(d.attivi_7, 'attivi in 7 giorni')}
      ${tile(d.tempi, 'tempi in classifica', 'il migliore di ognuno per gara e sfida')}
      ${tile(d.risultati, 'risultati contro i piloti', 'gare e coppe')}
    </section>
    <section class="cr-due">
      ${barre('Piloti nuovi', d.giorni.map((x) => ({ g: x.g, v: x.nuovi })), '#e6002e')}
      ${barre('Tempi mandati', d.giorni.map((x) => ({ g: x.g, v: x.tempi + x.risultati })), '#1f9bff')}
    </section>
    <section class="cr-due">
      <div class="cr-scheda"><h2>Gare</h2><table class="cr-tabella"><thead><tr><th>Gara</th><th class="num">Piloti</th><th class="num">Record</th><th>Di</th><th>Ultimo tempo</th></tr></thead><tbody>
        ${d.gare.map((g) => { const x = GARE.get(g.gara); return `<tr><td><i style="background:${x?.colore ?? '#555'}">${x?.numero ?? ''}</i>${esc(x?.nome ?? g.gara)}</td><td class="num">${n(g.piloti)}</td><td class="num">${tempo(Number(g.record))}</td><td>${esc(g.di)}</td><td>${fa(g.ultimo)}</td></tr>` }).join('') || '<tr><td colspan="5">Ancora nessun tempo</td></tr>'}
      </tbody></table></div>
      <div class="cr-scheda"><h2>Auto più usate</h2><ol class="cr-lista">${d.auto.map((a) => `<li><span>${esc(AUTO[a.auto as Forma]?.nome ?? a.auto)}</span><i style="--k:${a.volte / autoMax}"></i><b>${n(a.volte)}</b></li>`).join('') || '<li>Ancora nessuna</li>'}</ol>
        <h2>Meteo scelto</h2><ol class="cr-lista">${meteo.map(([m, v]) => `<li><span>${esc(m)}</span><i style="--k:${v / (meteo[0]?.[1] || 1)}"></i><b>${n(v)}</b></li>`).join('') || '<li>Ancora nessuno</li>'}</ol>
        <h2>Sfide del giorno</h2><ol class="cr-lista">${d.sfide.map((s) => `<li><span>Sfida ${s.giorno}</span><i style="--k:${s.piloti / Math.max(1, ...d.sfide.map((x) => x.piloti))}"></i><b>${n(s.piloti)}</b></li>`).join('') || '<li>Ancora nessuna</li>'}</ol></div>
    </section>
    <section class="cr-scheda cr-piloti"><div class="cr-capo"><h2>Tutti i piloti <small>${n(d.elenco.length)}</small></h2><input type="search" placeholder="Cerca un nome" aria-label="Cerca un pilota"></div>
      <div class="cr-scorre"><table class="cr-tabella"><thead><tr>${[['nome', 'Pilota'], ['visto', 'Ultima volta'], ['creato', 'Iscritto'], ['gare', 'Gare'], ['record', 'Record'], ['punti', 'Punti'], ['vittorie', 'Vittorie'], ['sfide', 'Sfide'], ['auto', 'Auto preferita']].map(([k, t]) => `<th data-k="${k}" class="${['gare', 'record', 'punti', 'vittorie', 'sfide'].includes(k) ? 'num' : ''}" tabindex="0" aria-sort="none">${t}</th>`).join('')}</tr></thead><tbody></tbody></table></div></section>`

  // l'elenco: si cerca e si ordina per colonna
  let chiave: keyof Pilota = 'visto', su = false, filtro = ''
  const corpo = radice.querySelector('.cr-piloti tbody')!
  const disegna = () => {
    const l = d.elenco.filter((p) => !filtro || p.nome.toLowerCase().includes(filtro)).sort((a, b) => {
      const x = a[chiave] ?? '', y = b[chiave] ?? ''
      return (typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), 'it')) * (su ? 1 : -1)
    })
    corpo.innerHTML = l.map((p) => `<tr><td class="cr-chi">${voltoGiocatore(p.volto, p.nome)}<b>${esc(p.nome)}</b></td><td>${fa(p.visto)}</td><td>${data(p.creato)}</td><td class="num">${n(p.gare)}</td><td class="num">${n(p.record)}</td><td class="num">${n(p.punti)}</td><td class="num">${n(p.vittorie)}</td><td class="num">${n(p.sfide)}</td><td>${esc(p.auto ? AUTO[p.auto as Forma]?.nome ?? p.auto : '')}</td></tr>`).join('') || '<tr><td colspan="9">Nessuno</td></tr>'
    radice.querySelectorAll<HTMLElement>('.cr-piloti th').forEach((th) => th.setAttribute('aria-sort', th.dataset.k === chiave ? (su ? 'ascending' : 'descending') : 'none'))
  }
  radice.querySelectorAll<HTMLElement>('.cr-piloti th').forEach((th) => {
    const ordina = () => { const k = th.dataset.k as keyof Pilota; if (k === chiave) su = !su; else { chiave = k; su = k === 'nome' || k === 'auto' }; disegna() }
    th.addEventListener('click', ordina); th.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); ordina() } })
  })
  radice.querySelector<HTMLInputElement>('.cr-piloti input')!.addEventListener('input', (e) => { filtro = (e.target as HTMLInputElement).value.trim().toLowerCase(); disegna() })
  disegna()

  // il valore delle barre al passaggio
  radice.querySelectorAll<HTMLElement>('.cr-tela').forEach((tela) => {
    const tip = tela.querySelector<HTMLElement>('.cr-suggerimento')!
    const mostraTip = (g: Element | null, x: number) => {
      tela.querySelectorAll('.cr-colonna.su').forEach((c) => c.classList.remove('su'))
      if (!g) { tip.hidden = true; return }
      g.classList.add('su'); tip.textContent = (g as HTMLElement).dataset.t ?? ''; tip.hidden = false
      const r = tela.getBoundingClientRect(); tip.style.left = `${Math.min(Math.max(x - r.left, 50), r.width - 50)}px`
    }
    tela.addEventListener('pointermove', (e) => mostraTip((e.target as Element).closest('.cr-colonna'), e.clientX))
    tela.addEventListener('pointerleave', () => mostraTip(null, 0))
    tela.querySelectorAll('.cr-colonna').forEach((g) => g.addEventListener('focus', () => mostraTip(g, g.getBoundingClientRect().left + g.getBoundingClientRect().width / 2)))
  })
  radice.querySelector('.cr-aggiorna')!.addEventListener('click', () => void entra(password))
  radice.querySelector('.cr-esci')!.addEventListener('click', () => { sessionStorage.removeItem(SESSIONE); accesso() })
}

function STILE() {
  return `
@font-face { font-family: 'Barlow Condensed'; font-weight: 600; src: url('./fonts/barlow-condensed-latin-600-normal.woff2') format('woff2'); font-display: swap; }
@font-face { font-family: 'Barlow Condensed'; font-weight: 800; src: url('./fonts/barlow-condensed-latin-800-normal.woff2') format('woff2'); font-display: swap; }
@font-face { font-family: 'Barlow Condensed'; font-weight: 900; font-style: italic; src: url('./fonts/barlow-condensed-latin-900-italic.woff2') format('woff2'); font-display: swap; }
:root { color-scheme: dark; --fondo: #0c0d10; --lastra: #1a1d23; --riga: #2a2e38; --testo: #f2f3f5; --tenue: #a9aeb8; }
* { box-sizing: border-box; }
body { margin: 0; background: var(--fondo); color: var(--testo); font: 600 16px/1.35 'Barlow Condensed', system-ui, sans-serif; }
#cruscotto { max-width: 1280px; margin: 0 auto; padding: max(16px, env(safe-area-inset-top)) max(16px, env(safe-area-inset-right)) 40px max(16px, env(safe-area-inset-left)); }
h1 { margin: 0; font: italic 900 40px/1 'Barlow Condensed', sans-serif; text-transform: uppercase; }
h2 { margin: 0 0 10px; font: 800 20px/1.1 'Barlow Condensed', sans-serif; text-transform: uppercase; letter-spacing: 0.02em; }
h2 small { color: var(--tenue); font-weight: 600; }
button { font: inherit; border: 0; padding: 8px 14px; background: var(--riga); color: var(--testo); cursor: pointer; }
button:hover { background: #3a3f4c; }
.cr-entra { max-width: 360px; margin: 18vh auto 0; display: grid; gap: 12px; } .cr-entra p { margin: 0; color: var(--tenue); }
.cr-entra label { display: grid; gap: 4px; } .cr-entra input, .cr-capo input { font: inherit; padding: 10px 12px; border: 2px solid var(--riga); background: var(--lastra); color: var(--testo); }
.cr-entra button { background: #e6002e; font-weight: 800; font-size: 20px; } .cr-errore { color: #ff8a8a !important; } .cr-attesa { margin-top: 30vh; text-align: center; color: var(--tenue); }
.cr-testa { display: flex; align-items: center; gap: 12px; margin-bottom: 16px; } .cr-testa span { margin-right: auto; color: var(--tenue); }
.cr-tiles { display: grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap: 8px; margin-bottom: 8px; }
.cr-tile { display: grid; align-content: start; gap: 2px; padding: 14px 16px; background: var(--lastra); }
.cr-tile strong { font: italic 900 44px/1 'Barlow Condensed', sans-serif; font-variant-numeric: tabular-nums; } .cr-tile span { font-weight: 800; } .cr-tile small { color: var(--tenue); font-size: 14px; }
.cr-due { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 460px), 1fr)); gap: 8px; margin-bottom: 8px; }
.cr-grafico, .cr-scheda { margin: 0; padding: 14px 16px; background: var(--lastra); min-width: 0; }
.cr-grafico figcaption { display: flex; justify-content: space-between; margin-bottom: 6px; } .cr-grafico figcaption b { text-transform: uppercase; font-weight: 800; } .cr-grafico figcaption span { color: var(--tenue); }
.cr-tela { position: relative; } .cr-tela svg { display: block; width: 100%; height: 190px; overflow: visible; }
.cr-griglia line { stroke: #2c3039; stroke-width: 1; vector-effect: non-scaling-stroke; } .cr-griglia text, .cr-asse { fill: var(--tenue); font-size: 12px; }
.cr-base { stroke: #4a4f5c; stroke-width: 1; vector-effect: non-scaling-stroke; }
.cr-colonna:focus { outline: none; } .cr-colonna.su path { filter: brightness(1.35); } .cr-colonna.su rect { fill: rgb(255 255 255 / 0.05); }
.cr-suggerimento { position: absolute; top: -6px; transform: translateX(-50%); padding: 4px 8px; background: #fff; color: #111; font-weight: 800; white-space: nowrap; pointer-events: none; }
details { margin-top: 8px; color: var(--tenue); } details table { margin-top: 6px; width: 100%; border-collapse: collapse; } details td, details th { padding: 2px 6px; text-align: left; }
.cr-tabella { width: 100%; border-collapse: collapse; font-variant-numeric: tabular-nums; }
.cr-tabella th { position: sticky; top: 0; z-index: 1; padding: 8px; background: var(--lastra); color: var(--tenue); text-align: left; font-weight: 800; white-space: nowrap; }
.cr-piloti th { cursor: pointer; } .cr-piloti th[aria-sort=ascending]::after { content: ' ▲'; } .cr-piloti th[aria-sort=descending]::after { content: ' ▼'; }
.cr-tabella td { padding: 7px 8px; border-top: 1px solid var(--riga); white-space: nowrap; } .num { text-align: right !important; }
.cr-tabella td i { display: inline-grid; place-items: center; width: 26px; height: 22px; margin-right: 8px; color: #fff; font: italic 900 15px/1 'Barlow Condensed', sans-serif; }
.cr-chi { display: flex; align-items: center; gap: 10px; } .cr-chi svg { width: 34px; height: 34px; flex: none; }
.cr-lista { list-style: none; margin: 0 0 16px; padding: 0; display: grid; gap: 5px; }
.cr-lista li { display: grid; grid-template-columns: minmax(90px, 34%) 1fr 56px; align-items: center; gap: 10px; }
.cr-lista i { height: 10px; border-radius: 0 4px 4px 0; background: linear-gradient(90deg, #1f9bff calc(var(--k) * 100%), #262a33 0); } .cr-lista b { text-align: right; font-variant-numeric: tabular-nums; }
.cr-capo { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; } .cr-capo h2 { margin: 0; }
.cr-scorre { max-height: 70vh; overflow: auto; margin-top: 10px; }
@media (max-width: 640px) { .cr-tile strong { font-size: 36px; } .cr-tabella td, .cr-tabella th { padding: 6px; } h1 { font-size: 32px; } }
@media (forced-colors: active) { .cr-lista i { forced-color-adjust: none; } }
`
}

const salvata = sessionStorage.getItem(SESSIONE)
if (salvata) void entra(salvata); else accesso()
