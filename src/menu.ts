// La schermata d'ingresso: il pannello di una gara a strade chiuse, sopra la scena 3D.
// Qui si costruiscono il caricamento e il menu; main.ts passa i dati e riceve le scelte.
//
// Il fondo è vivo: main.ts mette l'auto scelta al centro di `.vetrina` (un riquadro vuoto del menu)
// e ci gira intorno piano. Le frecce cambiano l'auto, «Tutte le auto» apre il parco chiuso con le miniature,
// la fila in basso cambia tappa. La forma che torna ovunque è la tabella coi due angoli tagliati, la stessa del
// numero di gara sulle auto.
//
// Meteo: chi aggiunge le condizioni del tempo passa `meteo` (html e collegamento dei pulsanti);
// senza, al suo posto resta un `<div class="meteo-scelta">` vuoto (README § 10, schermata d'ingresso).

import { NOMI_COLORI, AUTO, COLORI_AUTO, COLORI_NEL_MENU, FORME, caricaAuto, type Forma } from './auto'
import { autoAperte, autoScelta, comeSiApre, daVincere, inCarriera, scegliCarriera, vinteAuto } from './carriera'
import { caratteristicheDi } from './fisica'
import { conClassifica } from './classifica'
import { bottoneMio, chiSono } from './giocatore'
import { logo } from './marchio'
import { apriRione, RIONI, storiaDi } from './rioni'
import programma from './tracciati.json'
import type { DatiTappa } from './pista'
import { memoria } from './memoria'
import { prossimoPezzo } from './premi'
import { INDICE, schedaTecnica, targhetta } from './prestazioni'
import { ICONA_RADIO } from './radio'
import { conDiretta } from './duello'
import { RALLY, type InCorso, type Rally, type Riga } from './rally'

const GARE = programma as { id: string; km: number; w: number; h: number; d: string }[]
export type Modo = 'gara' | 'crono'
export interface VoceIndice { id: string; nome: string; numero: number | null; colore: string; /** fuori dai rioni: staccata in fondo alla fila */ extra?: boolean }

export interface DatiMenu {
  indice: VoceIndice[]
  /** quando si corre un rally: a che prova si è e com'è messa la generale (auto e tempo restano quelli della partenza) */
  inRally: { rally: Rally; prova: number; corso: InCorso | null; generale: Riga[]; meteo: string } | null
  qualifica: boolean
  tappa: DatiTappa
  modo: Modo
  forma: Forma
  colore: string
  record: string
  /** c'è il replay del record (archivio.ts): il pulsante «Rivedi» accanto al tempo */
  rivedi?: () => void
  vittorie: number
  /** in carriera: l'auto che si vince qui, se manca ancora */
  palio: string
  meteo?: { html: string; collega: (radice: ParentNode) => void }
  /** la sfida del giorno (giorno.ts): al posto di modi e meteo la sua scheda, e l'auto non si cambia */
  giorno?: { html: string; esci(): void }
  /** una coppa (coppa.ts): la sua scheda al posto di modi e meteo; `iniziata` = l'auto non si cambia più */
  coppa?: { titolo: string; colore: string; html: string; iniziata: boolean; esci(): void; azzera(): void }
}
export interface AzioniMenu {
  tappa(id: string): void
  modo(m: Modo): void
  /** entra nelle coppe: in una precisa, o nell'ultima aperta */
  coppa(id?: string): void
  forma(f: Forma): void
  /** passati da carriera a libera o viceversa: cambia che cosa c'è in palio */
  carriera(): string
  colore(nome: string): void
  parti(): void
  qualifica(si: boolean): void
  azzeraRally(): void
  impostazioni(): void
  radio(): void
  diretta(): void
  /** apre l'officina coi premi per l'auto; `poi` quando si chiude */
  officina(poi: () => void): void
  /** quanti premi per l'auto si sono vinti */
  premi(): number
  /** quanti premi ci sono in tutto */
  premiTutti(): number
  /** come si gioca e crediti */
  info(): void
  /** il volto e il nome di chi gioca */
  giocatore(): void
  /** torna alla pagina di presentazione */
  presentazione(): void
  /** trascinamento sulla vetrina: gira la camera intorno all'auto (radianti) */
  gira(dθ: number): void
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)
const virgola = (n: number, c = 1) => n.toFixed(c).replace('.', ',')

/** Nomi dei colori per chi usa un lettore di schermo. */
// ---------------------------------------------------------------- doti delle auto
// Da 1 a 10 tacche, ricavati dalle caratteristiche vere della fisica (fisica.ts), non inventati.
type Dote = 'velocità' | 'spunto' | 'curve'
const misura: Record<Dote, (f: Forma) => number> = {
  velocità: (f) => { const c = caratteristicheDi(f); return Math.cbrt(c.potenza / c.resistenzaAria) },
  spunto: (f) => { const c = caratteristicheDi(f); return c.spintaMax / c.massa },
  curve: (f) => { const c = caratteristicheDi(f); return (c.aderenza * c.sterzoMax * c.massa) / c.inerzia },
}
export const DOTI = ['velocità', 'spunto', 'curve'] as const
export function tacche(d: Dote, f: Forma) {
  const v = FORME.map(misura[d]), min = Math.min(...v), max = Math.max(...v)
  return Math.round(1 + (9 * (misura[d](f) - min)) / (max - min || 1))
}

// ---------------------------------------------------------------- pezzi di disegno
/** Bianco o nero, quello che si legge meglio sopra un colore. */
export function suColore(c: string) {
  const [r, g, b] = [1, 3, 5].map((i) => (parseInt(c.slice(i, i + 2), 16) / 255) ** 2.2)
  return 0.21 * r + 0.72 * g + 0.07 * b > 0.27 ? '#0c0d10' : '#ffffff'
}

/** Il tracciato vero della tappa visto dall'alto (nord in su), con partenza, arrivo e luoghi. */
function tracciato(t: DatiTappa, prova?: Rally['prove'][number]) {
  // una prova a settori: il disegno intero è già pronto (scripts/tracciati.mjs)
  if (prova) return `<svg class="tracciato" viewBox="-8 -8 ${prova.w + 16} ${prova.h + 16}" aria-hidden="true"><path d="${prova.d}" class="strada" pathLength="1" style="stroke-width:3"/></svg>`
  const P = t.percorso, x = P.map((p) => p[0]), z = P.map((p) => p[2])
  const x0 = Math.min(...x), z0 = Math.min(...z), lx = Math.max(...x) - x0, lz = Math.max(...z) - z0
  const W = 300, H = 150, k = Math.min(W / (lx || 1), H / (lz || 1)), ox = (W - lx * k) / 2, oz = (H - lz * k) / 2
  const punto = (i: number) => [(P[i][0] - x0) * k + ox, (P[i][2] - z0) * k + oz]
  const passo = Math.max(1, Math.floor(P.length / 220))
  let d = ''
  for (let i = 0; i < P.length; i += passo) { const [a, b] = punto(i); d += `${i ? 'L' : 'M'}${a.toFixed(1)} ${b.toFixed(1)}` }
  const [ax, az] = punto(P.length - 1), [px, pz] = punto(0)
  d += `L${ax.toFixed(1)} ${az.toFixed(1)}`
  const luoghi = t.porte.map((p) => { const [a, b] = punto(Math.min(P.length - 1, Math.round((p.s / t.lunghezza) * (P.length - 1)))); return `<circle cx="${a.toFixed(1)}" cy="${b.toFixed(1)}" r="4" class="luogo"/>` }).join('')
  return `<svg class="tracciato" viewBox="-14 -14 ${W + 28} ${H + 28}" aria-hidden="true">
    <path d="${d}" class="bordo"/><path d="${d}" class="strada" pathLength="1"/>${luoghi}
    <circle cx="${px.toFixed(1)}" cy="${pz.toFixed(1)}" r="7" class="via"/><rect x="${(ax - 7).toFixed(1)}" y="${(az - 7).toFixed(1)}" width="14" height="14" class="fine"/></svg>`
}

const tempo = (s: number) => `${Math.floor(s / 60)}:${(s % 60).toFixed(2).padStart(5, '0').replace('.', ',')}`

/** Il parco assistenza: le prove con i tempi già fatti e, dalla seconda in poi, la generale. */
function foglioRally({ rally, prova, corso, generale, meteo }: NonNullable<DatiMenu['inRally']>) {
  const io = generale.findIndex((r) => r.io), righe = generale.filter((_, i) => i < 3 || i === io)
  return `${rally.prove.length < 2 ? '' : `<ol class="prove">${rally.prove.map((p, i) => {
    const t = corso?.miei[i]
    return `<li class="${i === prova ? 'ora' : t ? 'fatta' : ''}"><b>${i + 1}</b><span>${esc(p.nome)}</span><i>${t ? tempo(t[t.length - 1]) : `${virgola(p.km)} km`}</i></li>`
  }).join('')}</ol>`}
  ${righe.length ? `<ol class="ordine generale">${righe.map((r) => `<li class="${r.io ? 'tu' : ''}" style="counter-set:pos ${generale.indexOf(r) + 1}"><i style="background:${r.io ? COLORI_AUTO[r.colore] : r.colore}"></i>${esc(r.io ? chiSono() : r.nome)}<span>${r === generale[0] ? tempo(r.tempo) : `+${virgola(r.tempo - generale[0].tempo)}`}</span></li>`).join('')}</ol>
    <div class="bloccato"><span>${esc(meteo)}, stessa auto fino alla fine</span><button class="azzera">Ricomincia la gara</button></div>` : ''}`
}

/** «Ballabio – Piani Resinelli» nella fila è «Resinelli». */
const corto = (nome: string) => nome.split(' – ').pop()!.replace(/^(La|Piani|Giro del lago di) /, '')
function bottoneTappa(t: VoceIndice, scelta: boolean) {
  // sul telefono in verticale ogni gara è una scheda col disegno del percorso, i km e se l'hai già vinta (il resto dello schermo li nasconde)
  const lunga = RALLY.find((r) => r.prove[0].id === t.id), g = lunga ? { ...lunga.prove[0], km: lunga.km } : GARE.find((x) => x.id === t.id)
  const vinta = Number(memoria.leggi(`giro.vittorie.${lunga?.id ?? t.id}`) || 0) > 0
  return `<button class="tappa-b ${scelta ? 'scelto' : ''} ${vinta ? 'vinta' : ''}" data-t="${esc(t.id)}" style="--c:${esc(t.colore)};--sc:${suColore(t.colore)}" aria-pressed="${scelta}" aria-label="Gara ${t.numero ?? ''} ${esc(t.nome)}" title="${esc(t.nome)}">
    <b>${String(t.numero ?? '·').padStart(2, '0')}</b><span>${esc(corto(t.nome))}</span>${g ? `<small>${virgola(g.km)} km${vinta ? ' · <em>vinta</em>' : ''}</small><svg viewBox="-4 -4 ${g.w + 8} ${g.h + 8}" aria-hidden="true"><path d="${g.d}"/></svg>` : ''}</button>`
}

// ---------------------------------------------------------------- caricamento
/** La schermata di caricamento. Con `voce` dice anche dove si va (cambio di tappa dal menu). */
export function htmlCaricamento(voce?: VoceIndice, coppa = '') {
  return `<div class="caricamento" style="${voce ? `--rione:${esc(voce.colore)};--su:${suColore(voce.colore)}` : ''}">
    <div class="carico">
      ${coppa ? `<div class="coppa-targa">${coppa}</div>` : ''}${voce ? `<div class="si-va"><b>${String(voce.numero ?? '').padStart(2, '0')}</b><span>${esc(voce.nome)}</span></div>` : `<div class="titolo">${logo()}</div><div class="si-va vuoto"></div>`}
      <div class="conto"><i></i></div>
      <p>Preparo le strade…</p>
      ${voce && RIONI[voce.id] ? `<div class="storia"><small>Lo sapevi?</small><p>${esc(storiaDi(voce.id))}</p></div>` : ''}
    </div></div>`
}

// ---------------------------------------------------------------- menu
const testoParco = () => `<em class="lungo">Cambia auto</em><em class="corto">Auto</em><span>${inCarriera() ? `<b>${vinteAuto().length}</b> su ${FORME.length}` : `<b>${FORME.length}</b>`}</span>`

/** Disegna il menu dentro `ui`; restituisce il riquadro dove main.ts mette l'auto in 3D. */
export function disegnaMenu(ui: HTMLElement, d: DatiMenu, az: AzioniMenu): HTMLElement {
  const t = d.tappa
  const salita = Math.round(Math.max(...t.percorso.map((p) => p[1])) - Math.min(...t.percorso.map((p) => p[1])))
  const tappe = [...d.indice].sort((a, b) => (a.numero ?? 99) - (b.numero ?? 99))
  let forma = d.forma, modo = d.modo
  const R = d.inRally, P = R?.rally.prove[R.prova], bloccata = !!R?.generale.length, ferma = bloccata || !!d.coppa?.iniziata
  ui.innerHTML = `
    <div class="menu ${R ? 'in-rally' : ''} ${ferma ? 'in-corso' : ''} ${d.coppa ? 'in-coppa' : ''} ${d.giorno ? 'in-giorno' : ''}" style="--rione:${esc(d.coppa?.colore ?? t.colore)};--su:${suColore(d.coppa?.colore ?? t.colore)}">
      <div class="strumenti">${bottoneMio()}${conClassifica ? `<button class="tutti-tempi" aria-label="Classifica online" title="Classifica online"><svg viewBox="0 0 24 24"><path d="M5 20V12h4v8M10 20V5h4v15M15 20v-6h4v6M3 20h18"/></svg></button>` : ''}<button class="apri-radio" aria-label="Radio" title="Radio">${ICONA_RADIO}</button><button class="imposta" aria-label="Impostazioni" title="Impostazioni"><svg viewBox="0 0 24 24"><path d="M4 7h9M17 7h3M4 17h3M11 17h9M15 4.5v5M9 14.5v5"/></svg></button><button class="aiuto" aria-label="Come si gioca e crediti" title="Come si gioca e crediti">?</button></div>
      <header class="testata"><h1><button class="al-logo" aria-label="Quel Ramo: torna alla presentazione">${logo()}</button></h1></header>
      <section class="scheda-tappa" aria-label="${d.coppa ? 'La coppa' : 'La tappa'}">
        ${d.coppa?.titolo ?? ''}
        <div class="capo"><b>${String(R?.rally.numero ?? t.numero ?? '').padStart(2, '0')}</b><${d.coppa ? 'h3' : 'h2'}>${esc(t.nome)}</${d.coppa ? 'h3' : 'h2'}></div>
        ${tracciato(t, P)}
        <p class="sotto">${esc(P?.sottotitolo ?? t.sottotitolo)}</p>
        ${!R && RIONI[t.id] ? `<button class="apri-rione">${RIONI[t.id].gente ? `Il rione dei ${esc(RIONI[t.id].gente![0])}` : 'Scopri il rione'}</button>` : ''}
        <ul class="dati">
          <li><b>${virgola(P?.km ?? t.lunghezza / 1000)}</b>km</li>
          <li><b>${P?.salita ?? salita}</b>m di dislivello</li>
          ${R ? `<li class="primato"><b>${esc(d.palio) || d.vittorie}</b> ${d.palio ? 'in palio' : d.vittorie === 1 ? 'vittoria' : 'vittorie'}</li>` : `<li><b>${t.porte.length}</b>luoghi</li>
          <li class="primato"></li>`}
        </ul>
      </section>
      <div class="vetrina" aria-hidden="true"><div class="vetrina-dati"></div></div>
      <button class="freccia prec" data-d="-1" aria-label="Auto precedente"><svg viewBox="0 0 24 24"><path d="M15 4 7 12l8 8"/></svg></button>
      <button class="freccia succ" data-d="1" aria-label="Auto seguente"><svg viewBox="0 0 24 24"><path d="m9 4 8 8-8 8"/></svg></button>
      <section class="garage" aria-label="La tua auto">
        <div class="nome-auto" aria-live="polite"><small></small><b></b></div>
        <p class="desc-auto"></p>
        <div class="doti"></div>
        <div class="colori" role="radiogroup" aria-label="Colore">${Object.entries(COLORI_AUTO).slice(0, COLORI_NEL_MENU).map(([k, c]) =>
          `<button class="colore ${k === d.colore ? 'scelto' : ''}" data-c="${k}" style="--col:${c}" role="radio" aria-checked="${k === d.colore}" aria-label="${NOMI_COLORI[k] ?? k}" title="${NOMI_COLORI[k] ?? k}"></button>`).join('')}</div>
        <div class="garage-tasti"><button class="apri-parco">${testoParco()}</button><button class="apri-officina"><i class="chiave" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M21 6.5a5.500 5.500 0 0 1-7.400 5.200L6.300 19a2.100 2.100 0 0 1-3-3l7.300-7.300A5.500 5.500 0 0 1 17.500 1.300l-3.200 3.200.5 2.700 2.700.5 3.200-3.200c.2.600.3 1.300.3 2z"/></svg></i><span>Officina<small></small></span><b></b></button></div>
      </section>
      <section class="opzioni">
        ${bloccata ? foglioRally(R!) : d.coppa ? d.coppa.html : d.giorno ? d.giorno.html : `<div class="modi" role="radiogroup" aria-label="Modo di gioco">
          <button class="modo" data-m="gara" role="radio"><b>Gara</b><small>contro 7 piloti</small></button>
          <button class="modo" data-m="crono" role="radio"><b>Cronometro</b><small>${R ? 'vince il tempo' : 'contro il record'}</small></button>
          <button class="apri-coppa"><b>Coppa</b><small>più gare di fila</small></button>
        </div>
        ${R ? '' : `<div class="riga-gara"><button class="con-qualifica" role="switch" aria-checked="${d.qualifica}" aria-label="Qualifica prima della gara">Qualifica<i></i></button>${conDiretta ? '<button class="in-diretta">Contro un amico</button>' : ''}</div>`}`}
        ${bloccata || d.giorno || d.coppa ? '' : `<div class="meteo-posto">${d.meteo?.html ?? '<div class="meteo-scelta"></div>'}</div>`}
      </section>
      <button class="apri-gare"><b>${String(R?.rally.numero ?? t.numero ?? '').padStart(2, '0')}</b><span>${esc(t.nome)}<small>${R ? 'Rally' : `Gara ${t.numero ?? ''} di ${tappe.length}`} · ${virgola(P?.km ?? t.lunghezza / 1000)} km</small></span><i>Cambia gara</i></button>
      ${R || tappe.length < 2 ? '' : `<button class="gara-giro prec" data-d="-1" aria-label="Gara precedente"><svg viewBox="0 0 24 24"><path d="M15 4 7 12l8 8"/></svg></button><button class="gara-giro succ" data-d="1" aria-label="Gara seguente"><svg viewBox="0 0 24 24"><path d="m9 4 8 8-8 8"/></svg></button>`}
      <nav class="tappe" aria-label="Le gare">${tappe.map((v, i) => `${v.extra && !tappe[i - 1]?.extra ? '<span class="fuori-citta" aria-hidden="true">Fuori<br>città</span>' : ''}${bottoneTappa(v, v.id === (P?.id ?? t.id))}`).join('')}</nav>
      <button class="parti"><span>Parti</span></button>
    </div>`
  const radice = ui.querySelector<HTMLElement>('.menu')!
  const q = <T extends HTMLElement = HTMLElement>(s: string) => radice.querySelector<T>(s)!

  // auto: nome, descrizione e doti
  const mostraAuto = () => {
    q('.nome-auto > b').textContent = AUTO[forma].nome
    q('.nome-auto small').innerHTML = `${targhetta(forma)} ${esc(AUTO[forma].tipo)}`
    const desc = AUTO[forma].descrizione
    q('.desc-auto').textContent = desc.charAt(0).toUpperCase() + desc.slice(1)
    // le doti coi numeri veri accanto, e sul telefono la stessa scheda in piccolo sopra l'auto (le tacche si allungano o si accorciano)
    const st = schedaTecnica(forma)
    const valore: Record<Dote, string> = { velocità: `${st.vmax} km/h`, spunto: st.zeroCento ? `0–100 ${virgola(st.zeroCento)} s` : '0–100 oltre 60 s', curve: `${virgola(st.tenuta, 2)} g` }
    const doti = DOTI.map((k) => ({ k, n: tacche(k, forma), v: valore[k] }))
    const prima = q('.doti').children.length === doti.length
    if (!prima) q('.doti').innerHTML = doti.map(({ k }) => `<span class="dote"><small>${k}</small><i></i><em></em></span>`).join('')
    // la scheda piccola sopra l'auto: se qualcuno l'avesse tolta dalla vetrina si rimette, così il cambio d'auto non si ferma a metà
    if (!radice.querySelector('.vetrina-dati')) q('.vetrina').insertAdjacentHTML('afterbegin', '<div class="vetrina-dati"></div>')
    if (!q('.vetrina-dati').children.length) q('.vetrina-dati').innerHTML = doti.map(({ k }) => `<span class="vd"><small>${k === 'curve' ? 'tenuta' : k === 'spunto' ? '0–100' : k}</small><em></em><i></i></span>`).join('')
    doti.forEach(({ k, n, v }, i) => {
      for (const el of [q('.doti').children[i], q('.vetrina-dati').children[i]] as HTMLElement[]) {
        el.setAttribute('aria-label', `${k}: ${v}`)
        el.querySelector('i')!.style.setProperty('--n', String(n))
        el.querySelector('em')!.textContent = k === 'spunto' && el.classList.contains('vd') ? v.replace('0–100 ', '') : v
      }
    })
    const nome = q('.nome-auto')
    nome.classList.remove('cambia'); void nome.offsetWidth; nome.classList.add('cambia')
  }
  const scegliAuto = (f: Forma) => {
    if (f === forma || ferma || d.giorno) return
    forma = f
    mostraAuto()
    az.forma(forma)
    preparaVicine()
  }
  // le auto accanto (frecce ◀ ▶) si scaricano prima, mentre si guarda questa: così il cambio è subito
  let vicine = 0
  const preparaVicine = () => {
    clearTimeout(vicine)
    if ((navigator as { connection?: { saveData?: boolean } }).connection?.saveData) return
    vicine = window.setTimeout(() => {
      const mie = autoAperte(), i = mie.indexOf(forma)
      if (i < 0 || mie.length < 2) return
      for (const f of new Set([mie[(i + 1) % mie.length], mie[(i - 1 + mie.length) % mie.length]])) void caricaAuto(f).catch(() => {})
    }, 900)
  }
  preparaVicine()
  // le frecce girano fra le auto che si possono usare
  const cambiaAuto = (passo: number) => { const mie = autoAperte(), i = mie.indexOf(forma); scegliAuto(mie[i < 0 ? 0 : (i + passo + mie.length) % mie.length]) }
  // il parco chiuso: tutte le auto in griglia, ognuna col suo colore di presentazione
  const apriParco = () => {
    const el = document.createElement('div')
    el.className = 'parco'
    el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Scegli l’auto')
    el.style.cssText = `--rione:${t.colore};--su:${suColore(t.colore)}`
    // in carriera prima le auto vinte, poi quelle da vincere: la sagoma scura e che cosa bisogna fare
    const riempi = () => {
      const c = inCarriera(), mie = vinteAuto(), ordine = c ? [...mie, ...daVincere()] : [...FORME].sort((a, b) => INDICE[b] - INDICE[a])
      el.innerHTML = `<div class="parco-testa"><h2>Parco chiuso</h2><div class="parco-modo" role="radiogroup" aria-label="Quali auto"><button data-carriera="si" role="radio" aria-checked="${c}">Carriera</button><button data-carriera="" role="radio" aria-checked="${!c}">Libera</button></div><button class="chiudi" aria-label="Chiudi">✕</button></div>
      <div class="parco-griglia"><p class="parco-nota">${!c ? 'Tutte le auto aperte. Quello che vinci vale anche per la carriera.' : mie.length === FORME.length ? 'Il garage è completo: sono tutte tue.' : `<b>${mie.length} auto su ${FORME.length}.</b> Le altre si vincono con le gare, le coppe e le sfide coi piloti.`}</p>${ordine.map((f) => {
        const chiusa = c && !mie.includes(f)
        return `<button class="posto ${f === forma ? 'scelto' : ''} ${chiusa ? 'chiusa' : ''}" data-f="${f}" ${chiusa ? 'aria-disabled="true"' : `aria-pressed="${f === forma}"`}>
        <img src="./auto/${f}.webp" alt="" width="480" height="300" loading="lazy" decoding="async">${targhetta(f)}<b>${AUTO[f].nome}</b><small>${chiusa ? esc(comeSiApre(f).come) : AUTO[f].tipo}</small></button>` }).join('')}</div>`
      el.querySelector('.chiudi')!.addEventListener('click', chiudi)
      el.querySelectorAll<HTMLButtonElement>('.posto:not(.chiusa)').forEach((b) => b.addEventListener('click', () => { scegliAuto(b.dataset.f as Forma); chiudi() }))
      el.querySelectorAll<HTMLButtonElement>('[data-carriera]').forEach((b) => b.addEventListener('click', () => {
        const si = !!b.dataset.carriera
        if (si === inCarriera()) return
        scegliCarriera(si)
        if (!autoAperte().includes(forma)) scegliAuto(autoScelta())
        q('.apri-parco').innerHTML = testoParco()
        d.palio = az.carriera(); mostraModo()
        riempi(); el.querySelector<HTMLElement>('[data-carriera][aria-checked=true]')?.focus()
      }))
    }
    const chiudi = () => { el.remove(); removeEventListener('keydown', esci); q('.apri-parco').focus() }
    const esci = (e: KeyboardEvent) => { if (e.key === 'Escape') chiudi() }
    addEventListener('keydown', esci)
    riempi()
    ui.appendChild(el)
    const sc = el.querySelector<HTMLElement>('.posto.scelto')
    sc?.scrollIntoView({ block: 'nearest' }); sc?.focus()
  }
  // modo: evidenziato e primato (vittorie in gara, record a cronometro)
  const mostraModo = () => {
    radice.querySelectorAll<HTMLElement>('.modo').forEach((b) => {
      b.classList.toggle('scelto', b.dataset.m === modo); b.setAttribute('aria-checked', String(b.dataset.m === modo))
    })
    if (R) { q('.primato').innerHTML = d.palio ? `<b>${esc(d.palio)}</b> in palio` : `<b>${d.vittorie}</b> ${d.vittorie === 1 ? 'vittoria' : 'vittorie'}`; return }
    if (d.giorno) { q('.primato').innerHTML = `<b>${esc(d.record)}</b> oggi`; return }
    const cq = radice.querySelector<HTMLButtonElement>('.con-qualifica'); if (cq) cq.disabled = modo !== 'gara'
    q('.primato').innerHTML = modo === 'gara' ? (d.palio && inCarriera()) ? `<b>${esc(d.palio)}</b> in palio` : `<b>${d.vittorie}</b> ${d.vittorie === 1 ? 'vittoria' : 'vittorie'}` : `<b>${esc(d.record)}</b> record`
    if (modo === 'crono' && d.rivedi) {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'rivedi-record'; b.textContent = '▶ Rivedi'
      b.setAttribute('aria-label', 'Rivedi il replay del record')
      b.addEventListener('click', d.rivedi); q('.primato').appendChild(b)
    }
  }
  mostraAuto(); mostraModo()

  radice.querySelectorAll<HTMLButtonElement>('.freccia').forEach((b) => b.addEventListener('click', () => cambiaAuto(Number(b.dataset.d))))
  q('.apri-parco').addEventListener('click', apriParco)
  radice.querySelectorAll<HTMLButtonElement>('.colore').forEach((b) => b.addEventListener('click', () => {
    radice.querySelectorAll('.colore').forEach((x) => { x.classList.toggle('scelto', x === b); x.setAttribute('aria-checked', String(x === b)) })
    az.colore(b.dataset.c!)
  }))
  radice.querySelectorAll<HTMLButtonElement>('.modo').forEach((b) => b.addEventListener('click', () => {
    if (b.dataset.m === modo) return
    modo = b.dataset.m as Modo
    mostraModo()
    az.modo(modo)
  }))
  // la striscia delle gare (in verticale scorre di lato): quella scelta in mezzo, senza muovere la pagina
  const striscia = radice.querySelector<HTMLElement>('.tappe'), scelta = striscia?.querySelector<HTMLElement>('.tappa-b.scelto')
  if (striscia && scelta) requestAnimationFrame(() => { striscia.scrollLeft = scelta.offsetLeft - striscia.offsetLeft - (striscia.clientWidth - scelta.offsetWidth) / 2 })
  // in verticale: ‹ › accanto al nome passano alla gara prima o dopo, senza aprire l'elenco
  radice.querySelectorAll<HTMLButtonElement>('.gara-giro').forEach((b) => b.addEventListener('click', () => {
    const i = tappe.findIndex((v) => v.id === t.id), n = tappe.length
    az.tappa(tappe[(i + Number(b.dataset.d) + n) % n].id)
  }))
  radice.querySelectorAll<HTMLButtonElement>('.tappa-b').forEach((b) => b.addEventListener('click', () => {
    if (b.dataset.t !== t.id && !b.classList.contains('scelto')) az.tappa(b.dataset.t!)
  }))
  if (!d.coppa) d.meteo?.collega(radice)
  radice.querySelector('.apri-coppa')?.addEventListener('click', () => az.coppa())
  radice.querySelectorAll<HTMLElement>('[data-coppa]').forEach((b) => b.addEventListener('click', () => { if (b.getAttribute('aria-checked') !== 'true') az.coppa(b.dataset.coppa) }))
  radice.querySelector('.coppa-esci')?.addEventListener('click', () => d.coppa?.esci())
  radice.querySelector('.coppa-azzera')?.addEventListener('click', (e) => {
    const b = e.currentTarget as HTMLElement
    if (b.dataset.sicuro) d.coppa?.azzera()
    else { b.dataset.sicuro = '1'; b.textContent = 'Sicuro? Perdi i punti' }
  })
  radice.querySelector('.giorno-esci')?.addEventListener('click', () => d.giorno?.esci())
  radice.querySelector('.con-qualifica')?.addEventListener('click', (e) => {
    const b = e.currentTarget as HTMLElement, si = b.getAttribute('aria-checked') !== 'true'
    b.setAttribute('aria-checked', String(si)); az.qualifica(si)
  })
  // due tocchi per buttare via un rally a metà
  radice.querySelector('.azzera')?.addEventListener('click', (e) => {
    const b = e.currentTarget as HTMLElement
    if (b.dataset.sicuro) az.azzeraRally()
    else { b.dataset.sicuro = '1'; b.textContent = 'Sicuro? Perdi i tempi fatti' }
  })
  q('.parti').addEventListener('click', () => az.parti())
  // quanti premi ci sono da montare
  const premi = () => {
    const c = memoria.leggi('giro.colore'), n = az.premi(), tutti = az.premiTutti(), visti = Number(memoria.leggi('giro.premi.visti') ?? n), nuovi = Math.max(0, n - visti)
    if (c) radice.querySelectorAll<HTMLElement>('.colore').forEach((b) => { const si = b.dataset.c === c; b.classList.toggle('scelto', si); b.setAttribute('aria-checked', String(si)) })
    if (memoria.leggi('giro.premi.visti') === null) memoria.scrivi('giro.premi.visti', String(n))
    const o = q('.apri-officina')
    const dopo = prossimoPezzo()
    q('.apri-officina small').textContent = dopo ? `${n}/${tutti} · Prossimo: ${dopo.come.replace(/: (\d+) di (\d+)$/, ' ($1/$2)')}` : `Tutti i ${tutti} premi vinti!`
    q('.apri-officina b').textContent = nuovi ? (nuovi === 1 ? '1 nuovo' : `${nuovi} nuovi`) : ''
    o.classList.toggle('nuovi', nuovi > 0)
    o.setAttribute('aria-label', `Officina: ${n} premi su ${tutti}${nuovi ? `, ${nuovi === 1 ? 'uno nuovo' : `${nuovi} nuovi`}` : ''}`)
  }
  premi()
  q('.apri-officina').addEventListener('click', () => { memoria.scrivi('giro.premi.visti', String(az.premi())); az.officina(premi) })
  q('.imposta').addEventListener('click', () => az.impostazioni())
  radice.querySelector('.in-diretta')?.addEventListener('click', () => az.diretta())
  q('.apri-radio').addEventListener('click', () => az.radio())
  ui.querySelector('.tutti-tempi')?.addEventListener('click', () => void import('./classifiche').then((m) => m.apriClassifiche(ui)))
  q('.aiuto').addEventListener('click', () => az.info())
  q('.mio').addEventListener('click', () => az.giocatore())
  q('.al-logo').addEventListener('click', () => az.presentazione())

  // sul telefono le gare stanno in un foglio loro, col disegno del percorso
  const apriGare = () => {
    const el = document.createElement('div'), scheda = (v: VoceIndice) => {
      const lunga = RALLY.find((r) => r.prove[0].id === v.id), g = lunga ? { ...lunga.prove[0], km: lunga.km } : GARE.find((x) => x.id === v.id), qui = v.id === (P?.id ?? t.id)
      return `<button class="gara-v ${qui ? 'scelto' : ''}" data-t="${esc(v.id)}" aria-pressed="${qui}" style="--c:${esc(v.colore)};--sc:${suColore(v.colore)}"><b>${String(v.numero ?? '').padStart(2, '0')}</b><span>${esc(v.nome)}</span>${g ? `<small>${virgola(g.km)} km${Number(memoria.leggi(`giro.vittorie.${lunga?.id ?? v.id}`) || 0) ? '<em>vinta</em>' : ''}</small><svg viewBox="-4 -4 ${g.w + 8} ${g.h + 8}" aria-hidden="true"><path d="${g.d}"/></svg>` : ''}</button>` }
    el.className = 'parco gare-foglio'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Scegli la gara')
    el.style.cssText = `--rione:${t.colore};--su:${suColore(t.colore)}`
    const extra = tappe.filter((v) => v.extra)
    // due schede, rioni e fuori città: ognuna sta in una schermata, e si apre su quella della gara di adesso
    const fuori = extra.some((v) => v.id === (P?.id ?? t.id)), gruppi: [string, VoceIndice[]][] = [['Rioni', tappe.filter((v) => !v.extra)], ['Fuori città', extra]]
    el.innerHTML = `<div class="parco-testa"><h2>Le gare</h2><div class="gare-schede" role="tablist">${gruppi.map(([n, l], i) => `<button role="tab" aria-selected="${(i === 1) === fuori}" data-g="${i}">${n} <small>${l.length}</small></button>`).join('')}</div><button class="chiudi" aria-label="Chiudi">✕</button></div>
      <div class="gare-lista">${gruppi.map(([n, l], i) => `<div role="tabpanel" aria-label="${n}" ${(i === 1) === fuori ? '' : 'hidden'}>${l.map(scheda).join('')}</div>`).join('')}</div>`
    el.querySelectorAll<HTMLElement>('[role=tab]').forEach((b) => b.addEventListener('click', () => {
      el.querySelectorAll('[role=tab]').forEach((x) => x.setAttribute('aria-selected', String(x === b)))
      el.querySelectorAll<HTMLElement>('[role=tabpanel]').forEach((x, i) => { x.hidden = i !== Number(b.dataset.g) }); el.querySelector('.gare-lista')!.scrollTop = 0
    }))
    const chiudi = () => { el.remove(); removeEventListener('keydown', esci); q('.apri-gare').focus() }, esci = (e: KeyboardEvent) => { if (e.key === 'Escape') chiudi() }
    addEventListener('keydown', esci); ui.appendChild(el)
    el.querySelector('.chiudi')!.addEventListener('click', chiudi)
    el.querySelectorAll<HTMLButtonElement>('.gara-v').forEach((b) => b.addEventListener('click', () => { const id = b.dataset.t!, stessa = b.classList.contains('scelto'); chiudi(); if (!stessa) az.tappa(id) }))
    const sc = el.querySelector<HTMLElement>('.gara-v.scelto'); sc?.scrollIntoView({ block: 'nearest' }); sc?.focus()
  }
  q('.apri-gare').addEventListener('click', apriGare)
  radice.querySelector('.apri-rione')?.addEventListener('click', () => apriRione(ui, t, suColore(t.colore)))

  // trascinare sulla vetrina gira la camera intorno all'auto
  const vetrina = q('.vetrina')
  let x0: number | null = null, xUltimo = 0
  vetrina.addEventListener('pointerdown', (e) => { x0 = xUltimo = e.clientX; vetrina.setPointerCapture(e.pointerId) })
  vetrina.addEventListener('pointermove', (e) => {
    if (x0 === null) return
    az.gira(((e.clientX - xUltimo) / Math.max(200, vetrina.clientWidth)) * Math.PI)
    xUltimo = e.clientX
  })
  // trascinando si gira e basta, anche per un giro intero: l'auto si cambia con le frecce, la tastiera o «Cambia auto»
  const fine = () => { x0 = null }
  vetrina.addEventListener('pointerup', fine)
  vetrina.addEventListener('pointercancel', () => { x0 = null })

  // tastiera: ← → cambiano auto, Invio parte (non mentre è aperto un altro pannello)
  const tasti = (e: KeyboardEvent) => {
    if (!radice.isConnected) { removeEventListener('keydown', tasti); return }
    if (ui.inert || ui.querySelector('.impostazioni, .parco')) return
    if (e.key === 'Enter' && !(document.activeElement instanceof HTMLButtonElement && radice.contains(document.activeElement) && !document.activeElement.classList.contains('parti'))) { e.preventDefault(); az.parti() }
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') cambiaAuto(e.key === 'ArrowLeft' ? -1 : 1)
  }
  addEventListener('keydown', tasti)
  return vetrina
}
