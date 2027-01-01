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
  // dalla versione con i migliori (rilanciare cruscotto.sql): prima non ci sono
  tornati?: number
  ore?: { h: number; n: number }[]
  settimana?: { d: number; n: number }[]
  livelli?: Record<string, number>
  coppe?: { coppa: string; finite: number; vinte: number }[]
  podi?: { nome: string; volto: string; podi: number; primi: number }[]
  // dalla versione con le schede
  attivi_30?: number; fedeli?: number; vecchi?: number
  contro?: { gara: string; finite: number; vinte: number }[]
  primi?: Record<string, { nome: string; tempo: number; auto: string; meteo: string; quando: string }[]>
}
const COPPE: Record<string, string> = { 'coppa-lago': 'Coppa del Lago', 'coppa-ferro': 'Coppa del Ferro', 'coppa-monti': 'Coppa dei Monti', 'coppa-resegone': 'Coppa del Resegone', 'coppa-territorio': 'Coppa del Territorio', 'coppa-rioni': 'Gran Giro dei Rioni', 'coppa-lario': 'Coppa del Lario', 'coppa-valsassina': 'Coppa della Valsassina', 'coppa-brianza': 'Coppa della Brianza', 'coppa-adda': 'Coppa dell’Adda' }
const GIORNI = ['', 'lun', 'mar', 'mer', 'gio', 'ven', 'sab', 'dom']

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
    console.error(e)
    sessionStorage.removeItem(SESSIONE)
    const m = (e as Error).message
    accesso(m === 'password' ? 'Password sbagliata.' : m === 'manca' ? 'Nel database manca il cruscotto: va lanciato supabase/cruscotto.sql.' : 'Il database non risponde. Riprova fra poco.')
  }
}

/** Una colonna di barre giorno per giorno: una serie sola, un colore solo, il valore al passaggio del dito o del mouse. */
/** Colonne: di serie una per giorno; `fuori` per altre misure (ore, giorni della settimana). */
function barre(titolo: string, valori: { g: string; v: number }[], colore: string, fuori?: { nome: (g: string) => string; quanti: string; fine: string }) {
  const et = fuori?.nome ?? data
  const W = 600, H = 150, max = Math.max(1, ...valori.map((x) => x.v)), passo = W / valori.length, larga = Math.max(2, passo - 2)
  const tacca = Math.pow(10, Math.floor(Math.log10(max))), alto = Math.ceil(max / tacca) * tacca
  const y = (v: number) => H - (v / alto) * H
  const righe = [0.5, 1].map((k) => `<line x1="0" x2="${W}" y1="${y(alto * k)}" y2="${y(alto * k)}"/><text x="${W}" y="${y(alto * k) - 4}" text-anchor="end">${n(alto * k)}</text>`).join('')
  const segni = valori.map((x, i) => {
    const h = H - y(x.v), r = Math.min(3, larga / 2, h)
    const forma = h > 0 ? `<path d="M${i * passo + 1} ${H}V${y(x.v) + r}q0 -${r} ${r} -${r}h${larga - 2 * r}q${r} 0 ${r} ${r}V${H}Z" fill="${colore}"/>` : ''
    return `<g class="cr-colonna" tabindex="0" data-t="${esc(`${et(x.g)}: ${n(x.v)}`)}"><rect x="${i * passo}" y="0" width="${passo}" height="${H}" fill="transparent"/>${forma}</g>`
  }).join('')
  const tot = valori.reduce((a, x) => a + x.v, 0)
  return `<figure class="cr-grafico"><figcaption><b>${esc(titolo)}</b><span>${n(tot)} ${fuori ? fuori.quanti : `in ${valori.length} giorni`}</span></figcaption>
    <div class="cr-tela"><svg viewBox="0 -14 ${W} ${H + 30}" preserveAspectRatio="none" role="img" aria-label="${esc(titolo)}${fuori ? '' : `, ultimi ${valori.length} giorni`}">
      <g class="cr-griglia">${righe}</g>${segni}<line class="cr-base" x1="0" x2="${W}" y1="${H}" y2="${H}"/>
      <text class="cr-asse" x="0" y="${H + 14}">${esc(et(valori[0].g))}</text><text class="cr-asse" x="${W}" y="${H + 14}" text-anchor="end">${esc(fuori?.fine ?? 'oggi')}</text></svg>
      <div class="cr-suggerimento" hidden></div></div>
    <details><summary>Tabella</summary><table><thead><tr><th>${fuori ? '' : 'Giorno'}</th><th>${esc(titolo)}</th></tr></thead><tbody>${valori.filter((x) => x.v).map((x) => `<tr><td>${esc(et(x.g))}</td><td>${n(x.v)}</td></tr>`).join('') || '<tr><td colspan="2">Nessuno</td></tr>'}</tbody></table></details></figure>`
}

const SCHEDE = [['oggi', 'Oggi'], ['piloti', 'Piloti'], ['gare', 'Gare e coppe'], ['gioco', 'Come si gioca'], ['migliori', 'I migliori'], ['strumenti', 'Strumenti']] as const
type Scheda = (typeof SCHEDE)[number][0]

/** Un file CSV da aprire con Excel o Fogli: punto e virgola, come lo vuole l'Excel italiano. */
function scaricaCsv(nome: string, righe: (string | number)[][]) {
  const cella = (v: string | number) => { const t = String(v ?? ''); return /[";\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t }
  const blob = new Blob(['\ufeff' + righe.map((r) => r.map(cella).join(';')).join('\r\n')], { type: 'text/csv;charset=utf-8' })
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nome; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000)
}

function mostra(d: Dati, password: string) {
  const tile = (v: number | string, etichetta: string, sotto = '') => `<div class="cr-tile"><strong>${typeof v === 'number' ? n(v) : v}</strong><span>${etichetta}</span>${sotto ? `<small>${sotto}</small>` : ''}</div>`
  const pct = (a: number, b: number) => b ? `${Math.round((a / b) * 100)}%` : '–'
  const autoMax = Math.max(1, ...d.auto.map((a) => a.volte))
  const meteo = Object.entries(d.meteo).sort((a, b) => b[1] - a[1])
  const primi = (k: 'punti' | 'vittorie' | 'record' | 'gare', titolo: string, unita: string) => {
    const l = [...d.elenco].filter((p) => p[k] > 0).sort((a, b) => b[k] - a[k] || a.nome.localeCompare(b.nome, 'it')).slice(0, 10)
    return `<div class="cr-scheda"><h2>${titolo}</h2>${l.length ? `<ol class="cr-migliori">${l.map((p, i) => `<li class="${i < 3 ? `m${i + 1}` : ''}"><i>${i + 1}</i>${voltoGiocatore(p.volto, p.nome)}<b>${esc(p.nome)}</b><span>${n(p[k])}<small> ${unita}</small></span></li>`).join('')}</ol>` : '<p class="cr-vuoto">Ancora nessuno</p>'}</div>`
  }
  const podi = d.podi ?? []
  const nuovo = !!d.ore, ultimo = d.contro !== undefined
  // le gare, una per numero: tempi a cronometro e risultati contro i piloti insieme, anche quelle mai corse
  const perNumero = new Map<number, { nome: string; numero: number; colore: string; piloti: number; record: number | null; di: string; ultimo: string | null; finite: number; vinte: number; ids: string[] }>()
  for (const g of GARE.values()) if (!perNumero.has(g.numero)) perNumero.set(g.numero, { ...g, piloti: 0, record: null, di: '', ultimo: null, finite: 0, vinte: 0, ids: [] })
  for (const [id, g] of GARE) perNumero.get(g.numero)!.ids.push(id)
  for (const g of d.gare) { const x = perNumero.get(GARE.get(g.gara)?.numero ?? -1); if (!x) continue; x.piloti += g.piloti; if (x.record === null || Number(g.record) < x.record) { x.record = Number(g.record); x.di = g.di } if (!x.ultimo || g.ultimo > x.ultimo) x.ultimo = g.ultimo }
  for (const c of d.contro ?? []) { const x = perNumero.get(GARE.get(c.gara)?.numero ?? -1); if (x) { x.finite += c.finite; x.vinte += c.vinte } }
  const gare = [...perNumero.values()].sort((a, b) => a.numero - b.numero)
  const mai = gare.filter((g) => !g.piloti && !g.finite)
  const ore = Array.from({ length: 24 }, (_, h) => ({ g: `${h}`, v: d.ore?.find((x) => x.h === h)?.n ?? 0 }))
  const sett = Array.from({ length: 7 }, (_, i) => ({ g: GIORNI[i + 1], v: d.settimana?.find((x) => x.d === i + 1)?.n ?? 0 }))
  const livelli = d.livelli ? [['Facile', d.livelli['1'] ?? 0], ['Normale', d.livelli['2'] ?? 0], ['Esperto', d.livelli['3'] ?? 0]] as [string, number][] : []
  const lista = (l: [string, number][], colore = '#1f9bff') => { const max = Math.max(1, ...l.map((x) => x[1])); return `<ol class="cr-lista">${l.map(([t, v]) => `<li><span>${esc(t)}</span><i style="--k:${v / max};--c:${colore}"></i><b>${n(v)}</b></li>`).join('') || '<li>Ancora nessuno</li>'}</ol>` }
  // da guardare: quello che chiede una mano di chi gestisce
  const avvisi = [
    !ultimo && 'Il database ha un cruscotto vecchio: rilancia <code>supabase/cruscotto.sql</code> per avere tutti i numeri (attivi a 30 giorni, fedeltà, gare contro i piloti).',
    d.attivi_1 === 0 && d.piloti > 0 && 'Oggi nessuno ha ancora mandato un tempo.',
    mai.length > 0 && `${mai.length} gare non le ha ancora corse nessuno: le trovi in «Gare e coppe».`,
  ].filter(Boolean) as string[]
  const oggi = d.giorni.at(-1), ieri = d.giorni.at(-2)
  const sette = d.giorni.slice(-7).reduce((a, x) => a + x.tempi + x.risultati, 0), primaSette = d.giorni.slice(-14, -7).reduce((a, x) => a + x.tempi + x.risultati, 0)
  const verso = (a: number, b: number) => !b ? '' : a >= b ? `▲ ${pct(a - b, b)} sulla settimana prima` : `▼ ${pct(b - a, b)} sulla settimana prima`

  const pannelli: Record<Scheda, string> = {
    oggi: `
      ${avvisi.length ? `<section class="cr-avvisi" aria-label="Da guardare">${avvisi.map((a) => `<p>${a}</p>`).join('')}</section>` : ''}
      <section class="cr-tiles">
        ${tile(d.piloti, 'piloti iscritti', `+${n(d.nuovi_7)} in 7 giorni, +${n(d.nuovi_30)} in 30`)}
        ${tile(d.attivi_1, 'attivi oggi', 'un tempo o dei punti nelle ultime 24 ore')}
        ${tile(d.attivi_7, 'attivi in 7 giorni', pct(d.attivi_7, d.piloti) + ' degli iscritti')}
        ${d.attivi_30 !== undefined ? tile(d.attivi_30, 'attivi in 30 giorni', pct(d.attivi_30, d.piloti) + ' degli iscritti') : ''}
        ${d.tornati !== undefined ? tile(pct(d.tornati, d.piloti), 'tornano', `${n(d.tornati)} hanno giocato in più di un giorno`) : ''}
        ${d.fedeli !== undefined ? tile(pct(d.fedeli, d.vecchi ?? 0), 'dopo una settimana', `${n(d.fedeli)} su ${n(d.vecchi ?? 0)} iscritti da più di 7 giorni sono tornati dopo`) : ''}
        ${tile(sette, 'corse in 7 giorni', verso(sette, primaSette))}
        ${tile((oggi?.tempi ?? 0) + (oggi?.risultati ?? 0), 'corse oggi', ieri ? `ieri ${n(ieri.tempi + ieri.risultati)}` : '')}
      </section>
      <section class="cr-due">
        ${barre('Piloti nuovi', d.giorni.map((x) => ({ g: x.g, v: x.nuovi })), '#e6002e')}
        ${barre('Corse mandate', d.giorni.map((x) => ({ g: x.g, v: x.tempi + x.risultati })), '#1f9bff')}
      </section>
      <section class="cr-due">
        <div class="cr-scheda"><h2>Visti per ultimi</h2>${ultimiVisti(d.elenco)}</div>
        <div class="cr-scheda"><h2>Appena iscritti</h2>${ultimiVisti([...d.elenco].sort((a, b) => b.creato.localeCompare(a.creato)), 'creato')}</div>
      </section>`,
    piloti: `
      <section class="cr-scheda cr-piloti"><div class="cr-capo"><h2>Tutti i piloti <small class="cr-quanti">${n(d.elenco.length)}</small></h2>
        <div class="cr-filtri"><input type="search" placeholder="Cerca un nome" aria-label="Cerca un pilota">
          <select aria-label="Quali piloti"><option value="">Tutti</option><option value="1">Attivi oggi</option><option value="7">Attivi in 7 giorni</option><option value="30">Attivi in 30 giorni</option><option value="via">Spariti da 30 giorni</option><option value="nuovi">Iscritti in 7 giorni</option><option value="zero">Mai una gara</option></select>
          <button type="button" class="cr-csv">Scarica CSV</button></div></div>
        <div class="cr-scorre"><table class="cr-tabella"><thead><tr>${[['nome', 'Pilota'], ['visto', 'Ultima volta'], ['creato', 'Iscritto'], ['gare', 'Gare'], ['record', 'Record'], ['punti', 'Punti'], ['vittorie', 'Vittorie'], ['sfide', 'Sfide'], ['auto', 'Auto preferita']].map(([k, t]) => `<th data-k="${k}" class="${['gare', 'record', 'punti', 'vittorie', 'sfide'].includes(k) ? 'num' : ''}" tabindex="0" aria-sort="none">${t}</th>`).join('')}</tr></thead><tbody></tbody></table></div></section>`,
    gare: `
      <section class="cr-scheda"><div class="cr-capo"><h2>Le gare <small>${n(gare.length)}, ${n(mai.length)} mai corse</small></h2><button type="button" class="cr-csv-gare">Scarica CSV</button></div>
        <div class="cr-largo"><table class="cr-tabella cr-gare"><thead><tr><th>Gara</th><th class="num">A cronometro</th><th class="num">Contro i piloti</th><th class="num">Vinte</th><th class="num">Record</th><th>Di</th><th>Ultimo tempo</th></tr></thead><tbody>
        ${gare.map((g) => `<tr class="${!g.piloti && !g.finite ? 'cr-spenta' : 'cr-apre'}" ${g.piloti ? `tabindex="0" aria-expanded="false" data-n="${g.numero}"` : ''}><td><i style="background:${g.colore}">${g.numero}</i>${esc(g.nome)}</td><td class="num">${g.piloti ? n(g.piloti) : '–'}</td><td class="num">${ultimo ? (g.finite ? n(g.finite) : '–') : '?'}</td><td class="num">${ultimo ? (g.vinte ? n(g.vinte) : '–') : '?'}</td><td class="num">${g.record !== null ? tempo(g.record) : ''}</td><td>${esc(g.di)}</td><td>${g.ultimo ? fa(g.ultimo) : 'mai'}</td></tr>${g.piloti ? `<tr class="cr-dettaglio" data-di="${g.numero}" hidden><td colspan="7">${dettaglioGara(g, d)}</td></tr>` : ''}`).join('')}
        </tbody></table></div></section>
      <section class="cr-due">
        <div class="cr-scheda"><h2>Coppe finite <small>e vinte</small></h2>${d.coppe?.length ? `<ol class="cr-lista">${d.coppe.map((c) => `<li><span>${esc(COPPE[c.coppa] ?? c.coppa)}</span><i style="--k:${c.finite / Math.max(1, ...d.coppe!.map((x) => x.finite))};--c:#d9a21b"></i><b>${n(c.finite)} · ${n(c.vinte)}</b></li>`).join('')}</ol>` : '<p class="cr-vuoto">Ancora nessuna</p>'}
          <p class="cr-nota">Coppe senza nessuno: ${Object.entries(COPPE).filter(([k]) => !d.coppe?.some((c) => c.coppa === k)).map(([, v]) => esc(v)).join(', ') || 'nessuna'}</p></div>
        <div class="cr-scheda"><h2>Sfide del giorno</h2>${lista(d.sfide.map((s) => [`Sfida ${s.giorno}`, s.piloti]), '#7a5cff')}</div>
      </section>`,
    gioco: `
      ${nuovo ? `<section class="cr-due">
        ${barre('A che ora si gioca', ore, '#f0a400', { nome: (g) => `ore ${g}`, quanti: 'corse, ora di Lecco', fine: 'ore 23' })}
        ${barre('In che giorno', sett, '#2f9e6b', { nome: (g) => g, quanti: 'corse', fine: 'dom' })}
      </section>` : '<p class="cr-vuoto">Rilancia cruscotto.sql per vedere ore e giorni.</p>'}
      <section class="cr-tre">
        <div class="cr-scheda"><h2>Auto più usate</h2><ol class="cr-lista">${d.auto.map((a) => `<li><span>${esc(AUTO[a.auto as Forma]?.nome ?? a.auto)}</span><i style="--k:${a.volte / autoMax}"></i><b>${n(a.volte)}</b></li>`).join('') || '<li>Ancora nessuna</li>'}</ol></div>
        <div class="cr-scheda"><h2>Meteo scelto</h2>${lista(meteo, '#1f9bff')}</div>
        <div class="cr-scheda"><h2>Livello contro i piloti</h2>${livelli.length ? lista(livelli, '#e6002e') : '<p class="cr-vuoto">Ancora nessuno</p>'}</div>
      </section>`,
    migliori: `
      <section class="cr-quattro">
        ${primi('punti', 'Punti', 'punti')}
        ${primi('record', 'Record di gara', 'record')}
        <div class="cr-scheda"><h2>Podi nei tempi</h2>${!nuovo ? '<p class="cr-vuoto">Rilancia cruscotto.sql per vederli</p>' : podi.length ? `<ol class="cr-migliori">${podi.map((p, i) => `<li class="${i < 3 ? `m${i + 1}` : ''}"><i>${i + 1}</i>${voltoGiocatore(p.volto, p.nome)}<b>${esc(p.nome)}</b><span>${n(p.podi)}<small> podi, ${n(p.primi)} da primo</small></span></li>`).join('')}</ol>` : '<p class="cr-vuoto">Ancora nessuno</p>'}</div>
        ${primi('vittorie', 'Vittorie contro i piloti', 'vinte')}
        ${primi('gare', 'I più assidui', 'gare')}
      </section>`,
    strumenti: `
      <section class="cr-scheda cr-recupero"><h2>Recupera un pilota</h2>
        <p>Per chi ha perso il pilota (telefono nuovo, dati cancellati). Scrivi il nome: esce un codice usa e getta, valido 7 giorni. Mandalo solo a lui: nel gioco apre «Il tuo pilota», poi «Hai perso il pilota? Recuperalo», e scrive il nome e il codice.</p>
        <form class="cr-recupera"><input type="text" name="n" placeholder="Nome del pilota" aria-label="Nome del pilota" required minlength="2" maxlength="16" autocomplete="off" list="cr-nomi"><button>Crea il codice</button></form>
        <datalist id="cr-nomi">${d.elenco.map((p) => `<option value="${esc(p.nome)}">`).join('')}</datalist>
        <p class="cr-codice" role="status"></p></section>
      <section class="cr-due">
        <div class="cr-scheda"><h2>Scarica i dati</h2><p class="cr-nota">File CSV per Excel o Fogli Google. Dentro c'è solo quello che si vede qui: niente codici segreti dei piloti.</p>
          <div class="cr-bottoni"><button type="button" class="cr-csv">Tutti i piloti</button><button type="button" class="cr-csv-gare">Le gare</button><button type="button" class="cr-csv-giorni">Giorno per giorno</button></div></div>
        <div class="cr-scheda"><h2>Quando rilanciare l'SQL</h2><ul class="cr-promemoria">
          <li><b>schema.sql</b> quando arrivano gare o coppe nuove: se manca, i loro tempi non entrano in classifica.</li>
          <li><b>cruscotto.sql</b> quando cambia questo cruscotto. La password resta la stessa.</li>
          <li><b>recupero.sql</b> dopo gli altri due, se il recupero dei piloti dà errore.</li>
          <li>La password si cambia solo nell'SQL Editor di Supabase, con <code>select public.imposta_password_cruscotto('…')</code>.</li></ul>
          <p class="cr-nota">Sul sito ci sono ${n(gare.length)} gare e ${n(Object.keys(COPPE).length)} coppe: ${mai.length ? `${n(mai.length)} gare non hanno ancora un tempo.` : 'tutte hanno almeno un tempo.'}</p></div>
      </section>`,
  }
  const inizio = (location.hash.slice(1) as Scheda) || 'oggi'
  radice.innerHTML = `
    <header class="cr-testa"><h1>Cruscotto</h1><span>aggiornato ${fa(d.ora)}</span><button class="cr-aggiorna">Aggiorna</button><button class="cr-esci">Esci</button></header>
    <nav class="cr-schede" role="tablist">${SCHEDE.map(([k, t]) => `<button type="button" role="tab" id="tab-${k}" aria-controls="p-${k}" aria-selected="${k === inizio}" tabindex="${k === inizio ? 0 : -1}" data-s="${k}">${t}${k === 'piloti' ? ` <small>${n(d.piloti)}</small>` : ''}</button>`).join('')}</nav>
    ${SCHEDE.map(([k]) => `<div class="cr-pannello" role="tabpanel" id="p-${k}" aria-labelledby="tab-${k}" ${k === inizio ? '' : 'hidden'}>${pannelli[k]}</div>`).join('')}`

  // le schede: clic, frecce, e l'indirizzo ricorda dove si era
  const tabs = [...radice.querySelectorAll<HTMLButtonElement>('.cr-schede button')]
  const apri = (k: Scheda, fuoco = false) => {
    tabs.forEach((t) => { const si = t.dataset.s === k; t.setAttribute('aria-selected', String(si)); t.tabIndex = si ? 0 : -1; if (si && fuoco) t.focus() })
    radice.querySelectorAll<HTMLElement>('.cr-pannello').forEach((p) => { p.hidden = p.id !== `p-${k}` })
    history.replaceState(null, '', `#${k}`)
  }
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => apri(t.dataset.s as Scheda))
    t.addEventListener('keydown', (e) => { const j = e.key === 'ArrowRight' ? i + 1 : e.key === 'ArrowLeft' ? i - 1 : -9; if (j > -9) { e.preventDefault(); apri(tabs[(j + tabs.length) % tabs.length].dataset.s as Scheda, true) } })
  })
  if (!SCHEDE.some(([k]) => k === inizio)) apri('oggi')

  // l'elenco: si cerca, si filtra e si ordina per colonna
  let chiave: keyof Pilota = 'visto', su = false, filtro = '', quali = ''
  const corpo = radice.querySelector('.cr-piloti tbody')!
  const giorniDa = (s: string) => (Date.now() - new Date(s).getTime()) / 86400000
  const scelti = () => d.elenco.filter((p) => (!filtro || p.nome.toLowerCase().includes(filtro)) && (
    !quali ? true : quali === 'via' ? giorniDa(p.visto) > 30 : quali === 'nuovi' ? giorniDa(p.creato) <= 7 : quali === 'zero' ? !p.gare && !p.punti && !p.sfide : giorniDa(p.visto) <= Number(quali)))
  const disegna = () => {
    const l = scelti().sort((a, b) => {
      const x = a[chiave] ?? '', y = b[chiave] ?? ''
      return (typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), 'it')) * (su ? 1 : -1)
    })
    corpo.innerHTML = l.map((p) => `<tr><td class="cr-chi">${voltoGiocatore(p.volto, p.nome)}<b>${esc(p.nome)}</b></td><td>${fa(p.visto)}</td><td>${data(p.creato)}</td><td class="num">${n(p.gare)}</td><td class="num">${n(p.record)}</td><td class="num">${n(p.punti)}</td><td class="num">${n(p.vittorie)}</td><td class="num">${n(p.sfide)}</td><td>${esc(p.auto ? AUTO[p.auto as Forma]?.nome ?? p.auto : '')}</td></tr>`).join('') || '<tr><td colspan="9">Nessuno</td></tr>'
    radice.querySelector('.cr-quanti')!.textContent = l.length === d.elenco.length ? n(l.length) : `${n(l.length)} di ${n(d.elenco.length)}`
    radice.querySelectorAll<HTMLElement>('.cr-piloti th').forEach((th) => th.setAttribute('aria-sort', th.dataset.k === chiave ? (su ? 'ascending' : 'descending') : 'none'))
  }
  radice.querySelectorAll<HTMLElement>('.cr-piloti th').forEach((th) => {
    const ordina = () => { const k = th.dataset.k as keyof Pilota; if (k === chiave) su = !su; else { chiave = k; su = k === 'nome' || k === 'auto' }; disegna() }
    th.addEventListener('click', ordina); th.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); ordina() } })
  })
  radice.querySelector<HTMLInputElement>('.cr-piloti input')!.addEventListener('input', (e) => { filtro = (e.target as HTMLInputElement).value.trim().toLowerCase(); disegna() })
  radice.querySelector<HTMLSelectElement>('.cr-piloti select')!.addEventListener('change', (e) => { quali = (e.target as HTMLSelectElement).value; disegna() })
  disegna()

  // le gare: una riga si apre coi primi tempi
  radice.querySelectorAll<HTMLElement>('.cr-gare tr[data-n]').forEach((tr) => {
    const giro = () => { const det = radice.querySelector<HTMLElement>(`.cr-dettaglio[data-di="${tr.dataset.n}"]`)!; det.hidden = !det.hidden; tr.setAttribute('aria-expanded', String(!det.hidden)) }
    tr.addEventListener('click', giro); tr.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); giro() } })
  })
  // i file da scaricare
  const quando = new Date().toISOString().slice(0, 10), giorno = (s: string) => s ? new Date(s).toLocaleString('it-IT') : ''
  radice.querySelectorAll('.cr-csv').forEach((b) => b.addEventListener('click', () => scaricaCsv(`piloti-${quando}.csv`, [['Pilota', 'Iscritto', 'Ultima volta', 'Gare', 'Record', 'Punti', 'Vittorie', 'Sfide', 'Auto preferita'],
    ...(b.closest('.cr-piloti') ? scelti() : d.elenco).map((p) => [p.nome, giorno(p.creato), giorno(p.visto), p.gare, p.record, p.punti, p.vittorie, p.sfide, p.auto ? AUTO[p.auto as Forma]?.nome ?? p.auto : ''])])))
  radice.querySelectorAll('.cr-csv-gare').forEach((b) => b.addEventListener('click', () => scaricaCsv(`gare-${quando}.csv`, [['Numero', 'Gara', 'Piloti a cronometro', 'Finite contro i piloti', 'Vinte', 'Record', 'Di', 'Ultimo tempo'],
    ...gare.map((g) => [g.numero, g.nome, g.piloti, g.finite, g.vinte, g.record !== null ? tempo(g.record) : '', g.di, giorno(g.ultimo ?? '')])])))
  radice.querySelector('.cr-csv-giorni')!.addEventListener('click', () => scaricaCsv(`giorni-${quando}.csv`, [['Giorno', 'Piloti nuovi', 'Tempi', 'Risultati'], ...d.giorni.map((x) => [x.g.slice(0, 10), x.nuovi, x.tempi, x.risultati])]))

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
  // il codice di recupero usa e getta (supabase/recupero.sql)
  radice.querySelector<HTMLFormElement>('.cr-recupera')!.addEventListener('submit', async (e) => {
    e.preventDefault()
    const nome = (e.target as HTMLFormElement).n.value.trim(), out = radice.querySelector<HTMLElement>('.cr-codice')!
    out.textContent = 'Un momento…'
    try {
      const r = await fetch(`${BASE}/rest/v1/rpc/cruscotto_recupero`, { method: 'POST', headers: { apikey: CHIAVE, 'content-type': 'application/json' }, body: JSON.stringify({ p_password: password, p_nome: nome }), signal: AbortSignal.timeout(10000) })
      const j = await r.json().catch(() => null) as { nome: string; codice: string; scade: string; copia: boolean }[] | { message?: string } | null
      if (!r.ok || !Array.isArray(j) || !j[0]) {
        const m = (j as { message?: string } | null)?.message ?? ''
        out.textContent = /sconosciuto/.test(m) ? `Nessun pilota si chiama «${nome}».` : /could not find|does not exist/i.test(m) ? 'Nel database manca il recupero: va lanciato supabase/recupero.sql.' : 'Il database non risponde. Riprova fra poco.'
        return
      }
      const x = j[0]
      out.innerHTML = `<b>${esc(x.codice)}</b> per <b>${esc(x.nome)}</b>, valido fino al ${data(x.scade)}. ${x.copia ? 'Ha una copia del profilo: tornano anche auto, coppe e carriera.' : 'Non ha una copia del profilo: tornano nome, volto, punti, tempi e classifica; auto e coppe sbloccate sul vecchio telefono no.'}`
    } catch { out.textContent = 'Il database non risponde. Riprova fra poco.' }
  })
  radice.querySelector('.cr-aggiorna')!.addEventListener('click', () => void entra(password))
  radice.querySelector('.cr-esci')!.addEventListener('click', () => { sessionStorage.removeItem(SESSIONE); accesso() })
}

/** Dentro una gara: i numeri e i primi cinque tempi (a cronometro), o perché mancano. */
function dettaglioGara(g: { ids: string[]; piloti: number; finite: number; vinte: number }, d: Dati) {
  const tempi = g.ids.flatMap((id) => d.primi?.[id] ?? []).sort((a, b) => a.tempo - b.tempo).slice(0, 5)
  const vittorie = g.finite ? `Contro i piloti: finita ${n(g.finite)} volte, vinta ${n(g.vinte)} (${Math.round((g.vinte / g.finite) * 100)}%).` : 'Contro i piloti: ancora nessuno.'
  const lista = !d.primi ? '<p class="cr-nota">Rilancia cruscotto.sql per vedere i primi tempi.</p>' : tempi.length ? `<ol class="cr-podio">${tempi.map((t, i) => `<li><i>${i + 1}</i><b>${esc(t.nome)}</b><span>${tempo(Number(t.tempo))}</span><small>${esc(AUTO[t.auto as Forma]?.nome ?? t.auto ?? '')} · ${esc(t.meteo ?? '')} · ${fa(t.quando)}</small></li>`).join('')}</ol>` : ''
  return `<div class="cr-dentro"><p class="cr-nota">A cronometro: ${n(g.piloti)} piloti. ${vittorie}</p>${lista}</div>`
}

/** I primi otto piloti dell'elenco, con quando: per vedere al volo chi c'è. */
function ultimiVisti(l: Pilota[], k: 'visto' | 'creato' = 'visto') {
  const primi = (k === 'visto' ? [...l].sort((a, b) => b.visto.localeCompare(a.visto)) : l).slice(0, 8)
  return primi.length ? `<ol class="cr-migliori">${primi.map((p) => `<li><i></i>${voltoGiocatore(p.volto, p.nome)}<b>${esc(p.nome)}</b><span><small>${fa(p[k])}</small></span></li>`).join('')}</ol>` : '<p class="cr-vuoto">Ancora nessuno</p>'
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
.cr-tiles { display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: 8px; margin-bottom: 8px; }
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
.cr-lista i { height: 10px; border-radius: 0 4px 4px 0; background: linear-gradient(90deg, var(--c, #1f9bff) calc(var(--k) * 100%), #262a33 0); }
.cr-largo { overflow-x: auto; }
.cr-titolo { margin: 18px 0 8px; font-size: 26px; }
.cr-recupero { margin-bottom: 8px; } .cr-recupero p { margin: 6px 0; color: var(--tenue); max-width: 760px; }
.cr-recupera { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 8px; } .cr-recupera input { font: inherit; padding: 10px 12px; border: 2px solid var(--riga); background: var(--sfondo, #111); color: var(--testo); min-width: 0; flex: 1 1 220px; max-width: 320px; }
.cr-recupera button { background: #e6002e; font-weight: 800; padding: 10px 16px; }
.cr-codice { color: var(--testo) !important; } .cr-codice b:first-child { font: italic 900 30px/1.2 'Barlow Condensed', sans-serif; letter-spacing: 0.06em; user-select: all; }
.cr-quattro { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 240px), 1fr)); gap: 8px; margin-bottom: 8px; }
.cr-migliori { list-style: none; margin: 0; padding: 0; display: grid; gap: 4px; }
.cr-migliori li { display: grid; grid-template-columns: 22px 30px minmax(0, 1fr) auto; align-items: center; gap: 8px; padding: 3px 0; }
.cr-migliori li > i { font: italic 900 18px/1 'Barlow Condensed', sans-serif; color: var(--tenue); text-align: center; }
.cr-migliori li.m1 > i { color: #ffd23f; } .cr-migliori li.m2 > i { color: #d7dce4; } .cr-migliori li.m3 > i { color: #e39a5b; }
.cr-migliori svg { width: 30px; height: 30px; } .cr-migliori b { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.cr-migliori span { font-variant-numeric: tabular-nums; font-weight: 800; white-space: nowrap; } .cr-migliori small { color: var(--tenue); font-weight: 600; }
.cr-vuoto { margin: 0; color: var(--tenue); }
.cr-mai { display: flex; flex-wrap: wrap; gap: 5px; margin: 0 0 16px; } .cr-mai span { display: inline-flex; align-items: center; gap: 6px; padding: 3px 8px 3px 3px; background: #262a33; font-size: 14px; }
.cr-mai i { display: inline-grid; place-items: center; min-width: 22px; height: 20px; background: var(--c); color: #fff; font: italic 900 14px/1 'Barlow Condensed', sans-serif; font-style: normal; } .cr-lista b { text-align: right; font-variant-numeric: tabular-nums; }
.cr-capo { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; } .cr-capo h2 { margin: 0; }
.cr-scorre { max-height: 70vh; overflow: auto; margin-top: 10px; }
.cr-schede { position: sticky; top: 0; z-index: 5; display: flex; gap: 4px; margin: 0 0 12px; padding: 6px 0; background: var(--fondo); overflow-x: auto; scrollbar-width: none; }
.cr-schede button { flex: none; padding: 9px 14px; background: var(--lastra); font-weight: 800; text-transform: uppercase; letter-spacing: 0.02em; }
.cr-schede button[aria-selected=true] { background: #e6002e; } .cr-schede small { color: inherit; opacity: 0.75; }
.cr-avvisi { display: grid; gap: 4px; margin-bottom: 8px; } .cr-avvisi p { margin: 0; padding: 10px 14px; background: #3a2a05; border-left: 4px solid #f0a400; }
code { font-family: ui-monospace, monospace; font-size: 0.9em; background: #262a33; padding: 0 4px; }
.cr-tre { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 300px), 1fr)); gap: 8px; margin-bottom: 8px; }
.cr-filtri { display: flex; flex-wrap: wrap; gap: 8px; } .cr-filtri select { font: inherit; padding: 9px 10px; border: 2px solid var(--riga); background: var(--lastra); color: var(--testo); }
.cr-spenta td { color: var(--tenue); } .cr-apre { cursor: pointer; } .cr-apre:hover td { background: #22262e; } .cr-apre[aria-expanded=true] td { background: #262a33; }
.cr-dettaglio td { white-space: normal; background: #15171c; } .cr-dentro { padding: 4px 4px 10px; }
.cr-podio { list-style: none; margin: 8px 0 0; padding: 0; display: grid; gap: 4px; } .cr-podio li { display: grid; grid-template-columns: 22px minmax(90px, 160px) 80px 1fr; gap: 10px; align-items: baseline; }
.cr-podio i { color: var(--tenue); font-style: italic; font-weight: 900; } .cr-podio span { font-variant-numeric: tabular-nums; font-weight: 800; } .cr-podio small { color: var(--tenue); } .cr-nota { color: var(--tenue); margin: 6px 0 0; }
.cr-bottoni { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 10px; } .cr-promemoria { margin: 0; padding-left: 18px; display: grid; gap: 6px; color: var(--tenue); } .cr-promemoria b { color: var(--testo); }
.cr-pannello > section:last-child { margin-bottom: 0; }
@media (max-width: 640px) { .cr-migliori li:nth-child(n+6) { display: none; } .cr-tile strong { font-size: 36px; } .cr-tabella td, .cr-tabella th { padding: 6px; } h1 { font-size: 32px; } }
@media (forced-colors: active) { .cr-lista i { forced-color-adjust: none; } }
`
}

const salvata = sessionStorage.getItem(SESSIONE)
if (salvata) void entra(salvata); else accesso()
