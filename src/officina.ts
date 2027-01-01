// L'officina: tutto quello che si è vinto per l'auto, diviso per tipo. Si apre di fianco all'auto (sul telefono sotto), così ogni
// scelta si vede subito. Un tocco monta, un altro tocco sullo stesso pezzo lo toglie; quelli da vincere dicono come.

import { campione, colorDisegno, livreaDi, livreaScelta, scegliLivrea } from './livree'
import { COLORI_AUTO, NOMI_COLORI } from './auto'
import { memoria } from './memoria'
import { suColore, type VoceIndice } from './menu'
import { ARCOBALENO, FAMIGLIE, montaPezzo, montati, numeroMio, pezziDi, pezziVinti, scegliNumero, type Famiglia, type Pezzo } from './premi'

const svg = (dentro: string, stile = '') => `<svg viewBox="0 0 120 60" aria-hidden="true" ${stile}>${dentro}</svg>`
const SUL_TETTO: Record<string, string> = {
  lucia: '<path d="M22 36q38 12 76 0l-9 14H33z" fill="#8a5528"/><path d="M36 38c0-28 12-28 12 0M54 40c0-32 14-32 14 0M73 38c0-28 12-28 12 0" fill="none" stroke="#b98a48" stroke-width="3"/>',
  matitone: '<path d="M51 54V28h18v26z" fill="#b9b2a4"/><path d="M50 28 60 5l10 23z" fill="#7b8288"/><path d="M54 48V34h4v14zM62 48V34h4v14z" fill="#3a3f46"/><circle cx="60" cy="5" r="2.500" fill="#d9a21b"/>',
  incudine: '<path d="M30 18h54c-2 8-10 11-18 12v10l12 4v8H42v-8l10-4V30c-10 0-19-4-22-12z" fill="#4a5058"/>',
  sci: '<g fill="none" stroke-linecap="round" stroke-width="5"><path d="M20 24h72q8 0 11-7" stroke="#e4101f"/><path d="M20 38h72q8 0 11-7" stroke="#00a8e8"/></g><path d="M50 19h16v8H50zM50 33h16v8H50z" fill="#20242a"/>',
  polenta: '<path d="M36 28h48q0 24-24 24T36 28z" fill="#b4622a"/><path d="M36 28q24-16 48 0z" fill="#ffc21a"/><path d="M62 20 80 6" stroke="#a87a3c" stroke-width="4" stroke-linecap="round"/>',
  forbici: '<g fill="none" stroke="#e4101f" stroke-width="5"><circle cx="26" cy="17" r="9"/><circle cx="26" cy="43" r="9"/></g><path d="M34 21 100 40l-8 4-60-17zM34 39l66-19-8-4-60 17z" fill="#8b9299"/>',
  libro: '<path d="M34 8h46l8 6v40H34z" fill="#7d1128"/><path d="M80 10l5 5v36h-5z" fill="#efe6cf"/><path d="M46 20h24v5H46zM50 30h16v3H50z" fill="#d9a21b"/>',
  salvagente: '<circle cx="60" cy="30" r="18" fill="none" stroke="#f4f4f0" stroke-width="13"/><circle cx="60" cy="30" r="18" fill="none" stroke="#e4101f" stroke-width="13" stroke-dasharray="14.140 14.140"/>',
  coppa: '<path d="M44 8h32c0 18-5 26-13 28v8h9v8H48v-8h9v-8C49 34 44 26 44 8z" fill="#d9a21b"/><path d="M44 13H33c0 12 5 16 13 17M76 13h11c0 12-5 16-13 17" fill="none" stroke="#d9a21b" stroke-width="4"/>',
  bici: '<g fill="none" stroke-width="3"><circle cx="30" cy="40" r="15" stroke="#17191d"/><circle cx="90" cy="40" r="15" stroke="#17191d"/><path d="M30 40 52 18h32L90 40M52 18l10 22h-32M62 40 84 18" stroke="#e4101f"/><path d="M48 14h12M82 18l-2-8h8" stroke="#17191d"/></g>',
  canoa: '<path d="M6 32q54-16 108 0-54 18-108 0z" fill="#ffc21a"/><ellipse cx="58" cy="30" rx="14" ry="4" fill="#17191d"/><path d="M20 46 100 14" stroke="#c3c8ce" stroke-width="3"/><path d="M16 44l6-6 4 4zM98 12l6 2-4 6z" fill="#00a8e8"/>',
  campanaccio: '<path d="M44 14h32l6 26h10v8H28v-8h10z" fill="#b9873a"/><path d="M40 16q20-16 40 0" fill="none" stroke="#7a3b12" stroke-width="5"/><circle cx="60" cy="47" r="5" fill="#4a3a28"/>',
  resegone: '<path d="M4 54 16 44 22 36l6 4 6-12 6 6 6-14 6 8 6-16 6 10 6-6 6 12 6-6 6 10 8 6 12 12z" fill="#8a8d8c"/><path d="m46 22 6-14 6 10 6-6 4 8-6 2-4-4-6 6-4-6z" fill="#f4f6f8"/>',
  ponte: '<path d="M8 20h104v5H8z" fill="#5a3a32"/><path d="M22 54Q60 4 98 54" fill="none" stroke="#4a4f5a" stroke-width="5"/><path d="M34 25v16M46 25v-1M60 25V20M74 25v-1M86 25v16M40 25v8M80 25v8" stroke="#4a4f5a" stroke-width="3"/>',
  torre: '<path d="M44 56V16h32v40z" fill="#b9ad96"/><path d="M42 12h8v6h-8zM56 12h8v6h-8zM70 12h8v6h-8z" fill="#b9ad96"/><path d="M42 16h36v4H42z" fill="#a39780"/><path d="M55 56V44q5-6 10 0v12z" fill="#3a2e22"/>',
  gerla: '<path d="M36 12h48L70 54H50z" fill="#9a6a35"/><path d="M40 24h40M44 36h32M48 46h24" stroke="#6b4420" stroke-width="3"/><circle cx="46" cy="11" r="6" fill="#6e3a17"/><circle cx="60" cy="9" r="6" fill="#5a2e12"/><circle cx="74" cy="11" r="6" fill="#6e3a17"/>',
  bidone: '<path d="M42 56V26l8-10v-6h20v6l8 10v30z" fill="#c9ced4"/><path d="M42 36h36" stroke="#9aa2ab" stroke-width="3"/><path d="M40 24q-8 4 0 10M80 24q8 4 0 10" fill="none" stroke="#9aa2ab" stroke-width="3"/>',
  uva: '<path d="M26 38h68v16H26z" fill="#b07a3c"/><path d="M26 44h68" stroke="#8a5d2c" stroke-width="2"/>' + [[40, 32], [48, 30], [44, 24], [62, 32], [70, 30], [66, 24], [80, 32], [56, 26]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="5" fill="#4b1f4f"/>`).join('') + '<path d="M54 18q8-8 14 0-7 4-14 0z" fill="#4d8a2e"/>',
  agone: '<path d="M26 30q30-24 60 0l14-12-4 12 4 12-14-12q-30 24-60 0z" fill="#9db4c0"/><path d="M26 30q30-24 60 0-30-8-60 0z" fill="#2f6f8c"/><circle cx="37" cy="29" r="2.500" fill="#111318"/>',
}
/** il colore del pezzo nei disegnini; l'arcobaleno è una sfumatura sola per tutto il pannello */
const tinta = (p: Pezzo | null, se = '') => (p?.valore === ARCOBALENO ? 'url(#arcobaleno)' : p?.valore ?? se)
const SFUMA = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><linearGradient id="arcobaleno" gradientUnits="userSpaceOnUse" x1="16" x2="104" y1="0" y2="0">${['#ff2a2a', '#ffb01a', '#f6f01a', '#2fe04a', '#1ab8ff', '#a13cff'].map((c, i) => `<stop offset="${i / 5}" stop-color="${c}"/>`).join('')}</linearGradient></svg>`
const DISEGNO: Record<Famiglia, (p: Pezzo | null) => string> = {
  vernice: (p) => `<span class="mano ${p?.valore ?? ''}"></span>`,
  fiamme: (p) => svg(`<path d="M0 0H120V60H0z" fill="#20242a"/><path d="M84 22h36v16H84z" fill="#8b9299"/>${p ? `<path d="M84 22C62 14 44 24 14 30c30 6 48 16 70 8z" fill="${tinta(p)}"/><path d="M84 26c-14-4-24 0-40 4 16 4 26 8 40 4z" fill="#fff" stroke="none"/>` : ''}`),
  cerchi: (p) => svg(`<circle cx="60" cy="30" r="27" fill="#17191d"/><circle cx="60" cy="30" r="17.500" fill="none" stroke="${tinta(p, '#9aa2ab')}" stroke-width="4"/><path d="${[0, 1, 2, 3, 4].map((i) => { const a = i * 1.2566 - 1.5708; return `M60 30L${(60 + Math.cos(a) * 16).toFixed(1)} ${(30 + Math.sin(a) * 16).toFixed(1)}` }).join('')}" stroke="${tinta(p, '#9aa2ab')}" stroke-width="6"/>`),
  fumo: (p) => svg(`<circle cx="88" cy="38" r="15" fill="#17191d"/><circle cx="88" cy="38" r="7" fill="#9aa2ab"/><g fill="${tinta(p, '#c3c8ce')}"><circle cx="66" cy="42" r="10"/><circle cx="50" cy="35" r="13"/><circle cx="31" cy="38" r="14"/><circle cx="38" cy="24" r="11"/><circle cx="17" cy="29" r="9"/></g>`),
  luci: (p) => svg(`<path d="M0 0H120V60H0z" fill="#20242a"/>${p ? `<ellipse cx="60" cy="48" rx="54" ry="10" fill="${tinta(p)}" opacity=".45"/><ellipse cx="60" cy="47" rx="42" ry="6" fill="${tinta(p)}"/>` : ''}<path d="M20 42v-9l16-4 12-12h26l12 12 15 5v8z" fill="#8b9299"/><circle cx="36" cy="42" r="7" fill="#0c0d10"/><circle cx="85" cy="42" r="7" fill="#0c0d10"/>`),
  neon: (p) => svg(`<path d="M0 0H120V60H0z" fill="#15171b"/><path d="M16 44v-11l18-4 14-14h28l13 14 15 5v10z" fill="#33373f"/><circle cx="35" cy="44" r="8" fill="#0c0d10"/><circle cx="86" cy="44" r="8" fill="#0c0d10"/>${p ? `<path d="M16 35.500h88M36 27l13-12.500h27L88 27" fill="none" stroke="${tinta(p)}" stroke-width="3.600" stroke-linejoin="round"/>` : ''}`),
  // una tromba con le onde del suono: quante onde dice quanto è forte
  clacson: (p) => svg(`<path d="M22 24h14l30-14v40L36 36H22z" fill="#8b9299"/><path d="M22 24h14v12H22z" fill="#5c636b"/><g fill="none" stroke="${p ? '#ffc21a' : '#5c636b'}" stroke-width="4" stroke-linecap="round">${[0, 1, 2].slice(0, p ? { 'due-toni': 2, acuto: 1, antico: 2, camion: 3, melodia: 3 }[p.valore] ?? 2 : 1).map((i) => `<path d="M${76 + i * 11} ${18 - i * 5}q${8 + i * 3} ${12 + i * 5} 0 ${24 + i * 10}"/>`).join('')}</g>`),
  // l'auto vista davanti, di sera, con i due fasci sulla strada
  fari: (p) => svg(`<path d="M0 0H120V60H0z" fill="#15171b"/><path d="M0 42h120v18H0z" fill="#23262c"/>${p ? `<path d="M30 30 0 60h44zM90 30l30 30H76z" fill="${tinta(p)}" opacity=".35"/>` : ''}<path d="M22 40V28l10-14h56l10 14v12z" fill="#33373f"/><path d="M38 17h44l6 10H32z" fill="#20242a"/><rect x="25" y="29" width="15" height="6" rx="3" fill="${tinta(p, '#6b7078')}"/><rect x="80" y="29" width="15" height="6" rx="3" fill="${tinta(p, '#6b7078')}"/>`),
  // l'auto da dietro che corre via, e le righe dei fanali
  scie: (p) => svg(`<path d="M0 0H120V60H0z" fill="#15171b"/>${p ? `<g stroke="${tinta(p)}" stroke-linecap="round" fill="none"><path d="M4 28 70 33" stroke-width="3" opacity=".55"/><path d="M4 32 70 35" stroke-width="1.500" opacity=".9"/><path d="M4 40 70 39" stroke-width="3" opacity=".55"/><path d="M4 37 70 37" stroke-width="1.500" opacity=".9"/></g>` : ''}<path d="M70 44V30l8-10h26l8 10v14z" fill="#33373f"/><rect x="71" y="31" width="9" height="5" rx="2" fill="${p ? tinta(p) : '#6b1010'}"/><rect x="102" y="31" width="9" height="5" rx="2" fill="${p ? tinta(p) : '#6b1010'}"/>`),
  tetto: (p) => svg(p ? SUL_TETTO[p.valore] : '<path d="M14 50V38l20-5 14-16h30l14 16 14 5v12z" fill="#8b9299"/>'),
}
const LUCCHETTO = '<svg class="lucchetto" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 10h14v11H5zM7.500 10V7.500a4.500 4.500 0 0 1 9 0V10h-2.500V7.500a2 2 0 0 0-4 0V10z"/></svg>'
type Scheda = 'colore' | 'disegni' | 'numero' | Famiglia
let ultima: Scheda = 'colore'

/** Quanti premi si hanno in tutto, coi disegni. */
export const premiVinti = (voci: VoceIndice[]) => voci.filter((v) => livreaDi(v).vinta).length + pezziVinti().length
/** Quanti premi ci sono in tutto, vinti o no. */
export const premiTutti = (voci: VoceIndice[]) => voci.length + FAMIGLIE.reduce((n, [f]) => n + pezziDi(f).length, 0)

export function apriOfficina(ui: HTMLElement, voci: VoceIndice[], vernice: string, rione: string, cambiato: (f: Scheda) => void, chiuso: () => void) {
  const el = document.createElement('div'), prima = document.activeElement as HTMLElement | null
  el.className = 'officina'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Officina'); el.style.cssText = `--rione:${rione};--su:${suColore(rione)};--vernice:${vernice}`
  // sul telefono comincia sotto l'auto, che resta in vista
  const v = document.querySelector('.menu .vetrina')?.getBoundingClientRect()
  el.style.setProperty('--da', `${Math.round(Math.min(v ? v.bottom + 6 : 1e4, innerHeight * 0.5))}px`)
  const tutte = voci.map(livreaDi).sort((a, b) => Number(b.vinta) - Number(a.vinta))
  const testa = (f: Scheda) => `<div class="off-testa"><h2>Officina</h2><button class="chiudi" aria-label="Chiudi">✕</button></div>
      <div class="off-schede" role="tablist">${([['colore', 'Colore'], ['disegni', 'Disegni'], ...FAMIGLIE, ['numero', 'Numero']] as [Scheda, string][]).map(([k, n]) => `<button role="tab" data-f="${k}" aria-selected="${k === f}">${n}</button>`).join('')}</div>`
  const collegaTesta = () => {
    el.querySelector('.chiudi')!.addEventListener('click', chiudi)
    el.querySelectorAll<HTMLButtonElement>('[role=tab]').forEach((b) => b.addEventListener('click', () => { ultima = b.dataset.f as Scheda; disegna(`[data-f="${ultima}"]`) }))
  }
  /** I colori sono tutti aperti: nel menu ce ne sono sedici, qui anche i fluo. */
  const disegnaColori = (fuoco: string) => {
    const ora = memoria.leggi('giro.colore') || 'rosso'
    el.dataset.f = 'colore'
    el.innerHTML = `${testa('colore')}<p class="off-nota"><b>${NOMI_COLORI[ora] ?? 'Colore'}</b> Tutti i colori sono già tuoi.</p>
      <div class="off-colori">${Object.entries(COLORI_AUTO).map(([k, c]) => `<button data-col="${k}" aria-pressed="${k === ora}" aria-label="${NOMI_COLORI[k]}" title="${NOMI_COLORI[k]}" style="background:${c}"></button>`).join('')}</div>`
    collegaTesta()
    el.querySelectorAll<HTMLButtonElement>('[data-col]').forEach((b) => b.addEventListener('click', () => { memoria.scrivi('giro.colore', b.dataset.col!); vernice = COLORI_AUTO[b.dataset.col!]; el.style.setProperty('--vernice', vernice); cambiato('colore'); disegna(`[data-col="${b.dataset.col}"]`) }))
    if (fuoco) el.querySelector<HTMLElement>(fuoco)?.focus({ preventScroll: true })
  }
  /** Il numero non si vince: lo sceglie chi gioca. */
  const disegnaNumero = (fuoco: string) => {
    el.dataset.f = 'numero'
    el.innerHTML = `${testa('numero')}<p class="off-nota"><b>Il tuo numero di gara</b> Da 1 a 99, sul tetto e sulle portiere.</p>
      <div class="off-numero"><button data-n="-1" aria-label="Uno in meno">−</button><output aria-live="polite">${numeroMio()}</output><button data-n="1" aria-label="Uno in più">+</button><input type="range" min="1" max="99" value="${numeroMio()}" aria-label="Numero di gara"></div>`
    collegaTesta()
    const barra = el.querySelector('input')!, metti = (n: number) => { const x = ((n - 1 + 99) % 99) + 1; scegliNumero(x); barra.value = String(x); el.querySelector('output')!.textContent = String(x); cambiato('numero') }
    barra.addEventListener('input', () => metti(Number(barra.value)))
    el.querySelectorAll<HTMLButtonElement>('[data-n]').forEach((b) => b.addEventListener('click', () => metti(numeroMio() + Number(b.dataset.n))))
    if (fuoco) el.querySelector<HTMLElement>(fuoco)?.focus({ preventScroll: true })
  }
  const disegna = (fuoco = '') => {
    const f = ultima
    if (f === 'numero') { disegnaNumero(fuoco); return }
    if (f === 'colore') { disegnaColori(fuoco); return }
    const m = montati()
    const righe = f === 'disegni'
      ? tutte.map((l) => ({ id: l.id, nome: l.nome, vinto: l.vinta, su: l.vinta && l.id === livreaScelta(), dice: l.vinta ? l.idea : l.id === 'bluceleste' ? 'Vinci la gara in centro a Lecco' : `Vinci la ${l.id.startsWith('coppa-') ? 'coppa' : 'gara'}`, ico: `<i class="campione" style="background:${vernice};color:${colorDisegno(l.colore, vernice)}">${campione(l.disegno)}</i>` }))
      : pezziDi(f).map((p) => ({ id: p.id, nome: p.nome, vinto: p.vinto, su: m[f]?.id === p.id, dice: p.vinto ? p.idea : p.come, ico: `<i class="campione">${DISEGNO[f](p)}</i>` })).sort((a, b) => Number(b.vinto) - Number(a.vinto))
    const su = righe.some((r) => r.su), vinti = righe.filter((r) => r.vinto).length, titolo = f === 'disegni' ? 'Disegni' : FAMIGLIE.find((x) => x[0] === f)![2]
    const nudo = f === 'disegni' ? `<i class="campione" style="background:${vernice}"></i>` : `<i class="campione">${DISEGNO[f](null)}</i>`
    const alto = el.querySelector('.off-griglia')?.scrollTop ?? 0, stessa = el.dataset.f === f
    el.dataset.f = f
    el.innerHTML = `${SFUMA}${testa(f)}
      <p class="off-nota"><b>${titolo}: ${vinti} di ${righe.length}</b> ${vinti ? 'Tocca per montare, tocca ancora per togliere.' : 'Qui sotto c’è scritto come si vincono.'}</p>
      <div class="off-griglia">
        <button class="off-pezzo ${su ? '' : 'su'}" data-p="" aria-pressed="${!su}">${nudo}<b>${f === 'disegni' ? 'Tinta unita' : 'Di serie'}</b><small>${su ? 'Toglie quello che c’è' : 'Montato'}</small></button>
        ${righe.map((r) => `<button class="off-pezzo ${r.su ? 'su' : ''} ${r.vinto ? '' : 'chiuso'}" data-p="${r.id}" ${r.vinto ? `aria-pressed="${r.su}"` : `aria-disabled="true" aria-label="${r.nome}: da vincere. ${r.dice}"`}>${r.ico}${r.vinto ? '' : `<span class="da-vincere">${LUCCHETTO}Da vincere</span>`}<b>${r.nome}</b><small>${r.su ? 'Montato. Tocca per togliere' : r.vinto ? r.dice : `<em>Come si vince</em>${r.dice}`}</small></button>`).join('')}</div>`
    if (stessa) el.querySelector('.off-griglia')!.scrollTop = alto
    collegaTesta()
    el.querySelectorAll<HTMLButtonElement>('.off-pezzo:not(.chiuso)').forEach((b) => b.addEventListener('click', () => {
      const id = b.classList.contains('su') ? '' : b.dataset.p!
      if (f === 'disegni') scegliLivrea(id); else montaPezzo(f, id)
      cambiato(f); disegna(`[data-p="${b.dataset.p}"]`)
    }))
    if (fuoco) el.querySelector<HTMLElement>(fuoco)?.focus({ preventScroll: true })
  }
  const chiudi = () => { el.remove(); removeEventListener('keydown', esc); ui.classList.remove('in-officina'); chiuso(); prima?.focus({ preventScroll: true }) }
  const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') chiudi() }
  addEventListener('keydown', esc)
  ui.classList.add('in-officina'); ui.appendChild(el); disegna('[aria-selected=true]')
}
