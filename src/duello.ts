// «In diretta»: due amici sulla stessa strada nello stesso momento. Chi invita apre una stanza e manda il link (#duello=…).
//
// Le due pagine si parlano attraverso Supabase Realtime (solo messaggi di passaggio: niente resta salvato), sullo stesso
// progetto della classifica e con la sola chiave pubblica. Il protocollo è il suo WebSocket, scritto qui a mano: bastano
// entrare nel canale, mandare e ricevere, e un battito ogni 25 secondi.
//
// Ognuno guida la sua auto con la sua fisica e dieci volte al secondo dice dov'è; l'altro la vede muoversi in avanti nel
// tempo di quanto il messaggio è vecchio. L'orologio è quello di chi ospita: l'altro misura la differenza andata e ritorno
// e tiene la misura più svelta. Così il verde arriva insieme e i tempi si confrontano sullo stesso orologio.
// Quello che arriva dalla rete non è fidato: ogni valore si controlla prima di usarlo.

import { AUTO, COLORI_AUTO, formaValida, type Forma } from './auto'
import { condividi, indirizzoGioco } from './condividi'
import type { Auto } from './fisica'
import { CONDIZIONI, type Condizione } from './meteo'
import { nomePulito, SCONVENIENTE } from './nomi'
import type { Pista } from './pista'
import { FAMIGLIE, montati, numeroMio, pezziDi, type Montati } from './premi'
import { leggiNome, NOME_MAX, nomeTappa, pulisciNome, scriviNome } from './sfida'
import programma from './tracciati.json'

const BASE = (import.meta.env.VITE_SUPABASE_URL ?? '').replace(/\/$/, ''), CHIAVE = import.meta.env.VITE_SUPABASE_KEY ?? ''
/** Senza il database della classifica non c'è neanche la corsa in diretta. */
export const conDiretta = !!(BASE && CHIAVE)
const PREFISSO = '#duello=', VERSIONE = 1
export const frammentoDuello = (h = location.hash) => { const c = h.startsWith(PREFISSO) ? h.slice(PREFISSO.length) : ''; return /^[a-z2-9]{12}$/.test(c) ? c : null }

const LETTERE = 'abcdefghjkmnpqrstuvwxyz23456789'
const caso = (n: number) => { let s = ''; while (s.length < n) for (const b of crypto.getRandomValues(new Uint8Array(n * 2))) if (b < 248 && s.length < n) s += LETTERE[b % 31]; return s }
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)
const numero = (v: unknown, da: number, a: number): v is number => typeof v === 'number' && v >= da && v <= a

export interface Amico { nome: string; forma: Forma; colore: string; numero: number; pezzi: Montati }
export interface Stanza { tappa: string; meteo: Condizione }
/** dov'è un'auto: ms dal via, posizione, direzione, velocità nel mondo, rotazione, sterzo, slittamento */
type Posa = [number, number, number, number, number, number, number, number, number]
type Messaggio = Record<string, unknown> & { t: string; da: string }

const biglietto = (forma: string, colore: string) => ({ v: VERSIONE, nome: leggiNome(), forma, colore, numero: numeroMio(), pezzi: Object.fromEntries(Object.entries(montati()).map(([f, p]) => [f, p.id])) })
function leggiAmico(m: Messaggio): Amico {
  const nome = pulisciNome(String(m.nome ?? '').slice(0, 64)), pezzi: Montati = {}, detti = (typeof m.pezzi === 'object' && m.pezzi) || {}
  for (const [f] of FAMIGLIE) { const p = pezziDi(f).find((x) => x.id === (detti as Record<string, unknown>)[f]); if (p) pezzi[f] = p }
  return { nome: nome && nomePulito(nome) ? nome : 'Il tuo amico', forma: typeof m.forma === 'string' && formaValida(m.forma) ? (m.forma as Forma) : (Object.keys(AUTO)[0] as Forma),
    colore: typeof m.colore === 'string' && Object.hasOwn(COLORI_AUTO, m.colore) ? m.colore : 'rosso', numero: numero(m.numero, 1, 99) ? Math.round(m.numero) : 7, pezzi }
}

export class Diretta {
  readonly io = caso(8)
  private ws: WebSocket | null = null
  private entrato = false
  private battito = 0
  private giro = 0
  private chiusa = false
  private riprova = 0
  private rif = 9
  private lui = ''
  private ultimo = 0
  private scarto = 0
  private migliore = Infinity
  private misure = 0
  private carta: () => { forma: string; colore: string } = () => ({ forma: '', colore: '' })
  amico: Amico | null = null
  stanza: Stanza | null = null
  /** quale corsa della serata: la rivincita ne apre un'altra, i messaggi di quella vecchia si buttano */
  corsa = 0
  private mioPronto = false
  private suoPronto = -1
  private partenza: number | null = null
  private posa: Posa | null = null
  /** il suo tempo d'arrivo, in secondi */
  suoArrivo: number | null = null
  mioArrivo: number | null = null
  vuoleRivincita = false
  voglioRivincita = false
  vinte: [number, number] = [0, 0]
  /** chiamata quando cambia qualcosa che si vede: l'amico entra, è pronto, arriva, se ne va, vuole la rivincita */
  cambia: (cosa: 'stanza' | 'amico' | 'pronto' | 'arrivo' | 'rivincita' | 'ancora' | 'via' | 'piena') => void = () => {}

  constructor(readonly codice: string, readonly ospito: boolean) {
    document.addEventListener('visibilitychange', this.torna)
  }
  static nuovoCodice() { return caso(12) }
  get link() { return `${indirizzoGioco()}${PREFISSO}${this.codice}` }

  apri(carta: () => { forma: string; colore: string }) {
    this.carta = carta
    this.collega()
    this.giro = window.setInterval(() => this.ogni(), 1000)
  }
  chiudi() {
    if (this.chiusa) return
    this.manda({ t: 'esco' })
    this.chiusa = true
    clearInterval(this.giro); clearInterval(this.battito); clearTimeout(this.riprova)
    document.removeEventListener('visibilitychange', this.torna)
    const ws = this.ws; this.ws = null
    setTimeout(() => ws?.close(), 200)
  }
  /** Chi manda il link passa a un'altra app e il collegamento può cadere: al ritorno si rientra. */
  private torna = () => { if (!document.hidden && !this.chiusa && this.ws?.readyState !== WebSocket.OPEN) this.collega() }

  private collega() {
    clearTimeout(this.riprova); clearInterval(this.battito)
    if (this.chiusa) return
    const vecchio = this.ws; this.ws = null; vecchio?.close()
    this.entrato = false
    const ws = (this.ws = new WebSocket(`${BASE.replace(/^http/, 'ws')}/realtime/v1/websocket?apikey=${encodeURIComponent(CHIAVE)}&vsn=1.0.0`))
    const topic = `realtime:duello-${this.codice}`
    ws.onopen = () => {
      ws.send(JSON.stringify({ topic, event: 'phx_join', ref: '1', join_ref: '1', payload: { config: { broadcast: { ack: false, self: false }, presence: { key: '' }, postgres_changes: [], private: false } } }))
      this.battito = window.setInterval(() => { if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ topic: 'phoenix', event: 'heartbeat', payload: {}, ref: `b${++this.rif}` })) }, 25000)
    }
    ws.onmessage = (e) => {
      if (this.ws !== ws || typeof e.data !== 'string' || e.data.length > 4000) return
      let m: { event?: string; topic?: string; ref?: string; payload?: { status?: string; event?: string; payload?: unknown } }
      try { m = JSON.parse(e.data) } catch { return }
      if (m.topic !== topic) return
      if (m.event === 'phx_reply' && m.ref === '1' && m.payload?.status === 'ok') { this.entrato = true; this.ogni() }
      else if (m.event === 'broadcast' && m.payload?.event === 'd') { const p = m.payload.payload; if (p && typeof p === 'object') this.arriva(p as Messaggio) }
      else if (m.event === 'phx_error' || m.event === 'phx_close') ws.close()
    }
    ws.onclose = () => { if (this.ws !== ws || this.chiusa) return; clearInterval(this.battito); this.entrato = false; this.riprova = window.setTimeout(() => this.collega(), 1500) }
  }
  private manda(m: { t: string } & Record<string, unknown>) {
    if (!this.entrato || this.ws?.readyState !== WebSocket.OPEN) return
    this.ws.send(JSON.stringify({ topic: `realtime:duello-${this.codice}`, event: 'broadcast', ref: String(++this.rif), join_ref: '1', payload: { type: 'broadcast', event: 'd', payload: { ...m, da: this.io, n: this.corsa } } }))
  }

  /** Una volta al secondo: chi entra bussa, chi è dentro dice a che punto è (un messaggio perso si recupera qui). */
  /** Nome, auto e colore: possono cambiare fino all'ultimo, per questo si ripetono quando si accetta. */
  saluta() { const { forma, colore } = this.carta(); this.manda({ t: 'ciao', ...biglietto(forma, colore) }) }
  private ogni() {
    if (this.chiusa) return
    const { forma, colore } = this.carta()
    if (!this.ospito) this.saluta()
    else if (this.lui) this.manda({ t: 'stanza', a: this.lui, ...biglietto(forma, colore), ...this.stanza })
    if (!this.lui) return
    if (!this.ospito) this.manda({ t: 'ora', io: performance.now() })
    if (this.mioPronto) this.manda({ t: 'pronto' })
    if (this.partenza !== null && this.ospito) this.manda({ t: 'via', q: this.partenza })
    if (this.mioArrivo !== null) this.manda({ t: 'arrivo', tempo: this.mioArrivo })
    if (this.voglioRivincita) this.manda({ t: 'ancora' })
    if (this.amico && performance.now() - this.ultimo > 12000 && !document.hidden) this.perso()
  }
  private perso() { this.lui = ''; this.amico = null; this.posa = null; this.cambia('via') }

  private arriva(m: Messaggio) {
    if (typeof m.t !== 'string' || typeof m.da !== 'string' || !/^[a-z2-9]{8}$/.test(m.da) || m.da === this.io) return
    if (m.t === 'ciao' && this.ospito) {
      if (m.v !== VERSIONE) return
      // la stanza è per due: il primo che bussa
      if (this.lui && this.lui !== m.da) { this.manda({ t: 'piena', a: m.da }); return }
      const nuovo = !this.lui
      this.lui = m.da; this.ultimo = performance.now()
      const prima = this.amico; this.amico = leggiAmico(m)
      if (nuovo) { this.ogni(); this.cambia('amico') } else if (prima && prima.forma + prima.colore !== this.amico.forma + this.amico.colore) this.cambia('amico')
      return
    }
    if (m.t === 'piena') { if (!this.ospito && !this.lui && m.a === this.io) this.cambia('piena'); return }
    if (m.t === 'stanza' && !this.ospito && m.a === this.io && (!this.lui || this.lui === m.da)) {
      const tappa = String(m.tappa), meteo = m.meteo as Condizione
      if (m.v !== VERSIONE || !programma.some((t) => t.id === tappa) || !CONDIZIONI.includes(meteo)) return
      const nuova = !this.lui
      this.lui = m.da; this.ultimo = performance.now(); this.amico = leggiAmico(m)
      if (nuova) { this.stanza ??= { tappa, meteo }; this.migliore = Infinity; this.manda({ t: 'ora', io: performance.now() }); this.cambia('stanza') }
      return
    }
    if (m.da !== this.lui) return
    this.ultimo = performance.now()
    if (m.t === 'esco') { this.perso(); return }
    if (m.t === 'ora' && this.ospito && typeof m.io === 'number') { this.manda({ t: 'orario', io: m.io, qui: performance.now() }); return }
    if (m.t === 'orario' && !this.ospito && typeof m.io === 'number' && typeof m.qui === 'number') {
      const ora = performance.now(), giro = ora - m.io
      if (giro < 0 || giro > 5000) return
      // vale la misura più svelta; ogni tanto si dimentica un po', perché gli orologi si allontanano
      this.migliore *= 1.02
      if (giro <= this.migliore) { this.migliore = giro; this.scarto = m.qui - (m.io + ora) / 2 }
      this.misure++
      return
    }
    if (m.t === 'pronto' && numero(m.n, 0, 999)) { const era = this.suoPronto; this.suoPronto = m.n; if (era !== m.n) this.cambia('pronto'); this.semaforo(); return }
    if (m.t === 'ancora' && m.n === this.corsa && this.mioArrivo !== null) { if (!this.vuoleRivincita) { this.vuoleRivincita = true; this.cambia('rivincita'); this.rifai() } return }
    // chi è già passato alla rivincita vuol dire che l'ha accettata
    if (m.n !== this.corsa) { if (this.voglioRivincita && m.n === this.corsa + 1) { this.vuoleRivincita = true; this.rifai() } return }
    if (m.t === 'via' && !this.ospito && typeof m.q === 'number' && Number.isFinite(m.q)) { if (this.mioPronto) this.partenza ??= m.q; return }
    if (m.t === 'arrivo' && numero(m.tempo, 1, 3600)) { if (this.suoArrivo === null) { this.suoArrivo = m.tempo; this.conta(); this.cambia('arrivo') } return }
    if (m.t === 'p' && Array.isArray(m.p) && m.p.length === 9 && m.p.every((v) => numero(v, -1e6, 1e7)) && Math.hypot(m.p[4], m.p[5]) < 90) { if (!this.posa || m.p[0] >= this.posa[0]) this.posa = m.p as Posa }
  }

  /** L'orologio comune, in ms. */
  private get ora() { return performance.now() + (this.ospito ? 0 : this.scarto) }
  /** Secondi che mancano al verde; null finché non si sa. */
  manca() { return this.partenza === null ? null : (this.partenza - this.ora) / 1000 }
  /** Secondi dal verde sull'orologio comune. */
  trascorso() { return this.partenza === null ? 0 : (this.ora - this.partenza) / 1000 }

  /** Le auto sono in griglia e i disegni pronti. */
  pronto() { this.mioPronto = true; if (!this.ospito) this.saluta(); this.manda({ t: 'pronto' }); this.semaforo() }
  private semaforo() {
    if (!this.ospito || !this.mioPronto || this.suoPronto !== this.corsa || this.partenza !== null) return
    this.partenza = performance.now() + 4500
    this.manda({ t: 'via', q: this.partenza })
  }
  arrivato() { this.mioArrivo ??= Math.round(this.trascorso() * 100) / 100; this.manda({ t: 'arrivo', tempo: this.mioArrivo }); this.conta(); return this.mioArrivo }
  private conta() { if (this.mioArrivo !== null && this.suoArrivo !== null) this.vinte[this.mioArrivo <= this.suoArrivo ? 0 : 1]++ }
  rivincita() { this.voglioRivincita = true; this.manda({ t: 'ancora' }); this.rifai() }
  private rifai() {
    if (!this.voglioRivincita || !this.vuoleRivincita) return
    this.manda({ t: 'ancora' })
    this.corsa++
    this.azzera()
    this.cambia('ancora')
  }
  private azzera() { this.mioPronto = false; this.partenza = null; this.posa = null; this.suoArrivo = this.mioArrivo = null; this.vuoleRivincita = this.voglioRivincita = false }

  /** Dov'è la mia auto (dieci volte al secondo). */
  dico(a: Auto) {
    const [wx, wz] = a.velMondo(), c = (v: number) => Math.round(v * 100) / 100, m = (v: number) => Math.round(v * 1000) / 1000
    this.manda({ t: 'p', p: [Math.round(this.trascorso() * 1000), c(a.x), c(a.z), m(a.θ), c(wx), c(wz), m(a.r), m(a.sterzo), c(a.slittamento)] })
  }
  /** Porta l'auto dell'amico dove dev'essere adesso: avanti di quanto il messaggio è vecchio, senza scatti. */
  muovi(a: Auto, dt: number, pista: Pista) {
    const p = this.posa
    if (!p) { a.vx = a.vy = a.r = 0; return }
    const età = Math.min(0.7, Math.max(0, this.trascorso() - p[0] / 1000)), [, x, z, θ, wx, wz, r, sterzo, slitta] = p
    // senza notizie da un po' l'auto rallenta invece di tirare dritto nelle case
    const vecchio = this.trascorso() - p[0] / 1000 > 1.2 ? 0 : 1
    const giro = r * età, s = Math.sin(giro / 2), c = Math.cos(giro / 2)
    let qx = x + (wx * c + wz * s) * età, qz = z + (wz * c - wx * s) * età
    const qui = pista.trova(qx, qz, a.pos.i), via = pista.a(qui.s), oltre = Math.abs(qui.d) - (via.w / 2 - 0.7)
    if (oltre > 0) { const v = Math.sign(qui.d) * oltre; qx += via.tz * v; qz -= via.tx * v }
    const dx = qx - a.x, dz = qz - a.z
    if (dx * dx + dz * dz > 100) { a.x = qx; a.z = qz; a.θ = θ + giro; a.pos = pista.trova(qx, qz) }
    const k = 1 - Math.exp(-dt * 9), prima = a.vx, dθ = θ + giro - a.θ
    a.x += wx * dt * vecchio * (1 - k) + (qx - a.x) * k; a.z += wz * dt * vecchio * (1 - k) + (qz - a.z) * k
    a.θ += Math.atan2(Math.sin(dθ), Math.cos(dθ)) * k
    a.impostaVelMondo(wx * vecchio, wz * vecchio)
    a.r = r * vecchio; a.sterzo += (sterzo - a.sterzo) * k; a.slittamento = Math.min(1, Math.max(0, slitta)) * vecchio
    a.ax += (Math.max(-9, Math.min(9, (a.vx - prima) / dt)) - a.ax) * 0.06; a.ay += (Math.max(-9, Math.min(9, a.vx * a.r)) - a.ay) * 0.15
    a.giriRuote += (a.vx / 0.29) * dt // come in fisica.ts: main.ts lo porta al raggio vero
    a.y = pista.trova(a.x, a.z, a.pos.i).y
    a.urto = null; a.contatti.length = 0
  }
}

// ---------------------------------------------------------------- le finestre
interface Colori { rione: string; su: string }
function foglio(ui: HTMLElement, c: Colori, dentro: string) {
  document.querySelector('.duello-velo')?.remove()
  const velo = document.createElement('div'); velo.className = 'sfida-velo duello-velo'
  velo.innerHTML = `<div class="pannello duello-foglio" role="dialog" aria-modal="true" aria-label="Corsa in diretta" style="--rione:${c.rione};--su:${c.su}">${dentro}</div>`
  ui.appendChild(velo)
  // i tasti del gioco non scattano mentre si scrive il nome
  velo.querySelectorAll('input').forEach((i) => { for (const t of ['keydown', 'keyup'] as const) i.addEventListener(t, (e) => { e.stopPropagation(); if (t === 'keydown' && e.key === 'Enter') velo.querySelector<HTMLElement>('.riparti')?.click() }) })
  return velo
}
const campoNome = () => `<label class="sfida-nome"><span>Il tuo nome</span><input type="text" maxlength="${NOME_MAX}" autocomplete="nickname" placeholder="Come ti chiamano?" spellcheck="false" value="${esc(leggiNome())}"></label><p class="sfida-esito" role="status"></p>`
/** Il nome scritto, se va bene; altrimenti lo dice e torna null. */
function prendiNome(velo: HTMLElement) {
  const i = velo.querySelector('input')!, n = pulisciNome(i.value), e = velo.querySelector('.sfida-esito')!
  if (n.length < 2) { e.textContent = 'Scrivi il tuo nome: il tuo amico lo vedrà sopra la tua auto.'; i.focus(); return null }
  if (!nomePulito(n)) { e.textContent = SCONVENIENTE; i.focus(); return null }
  scriviNome(n)
  return n
}

/** Chi invita: il nome, poi il link da mandare e l'attesa. */
export function apriInvito(ui: HTMLElement, c: Colori, s: Stanza, az: { apri(): Diretta; chiudi(): void }) {
  const velo = foglio(ui, c, `<div class="soprattitolo">In diretta · ${esc(nomeTappa(s.tappa))}</div><h2>Corri contro un amico</h2>
    <p class="sfida-spiega">Voi due sulla stessa strada, nello stesso momento, ognuno dal suo telefono o computer. Vince chi arriva prima.</p>${campoNome()}
    <div class="bottoni"><button class="riparti">Crea la corsa</button><button class="menu-b">Indietro</button></div>`)
  velo.querySelector('.menu-b')!.addEventListener('click', () => { velo.remove(); az.chiudi() })
  velo.querySelector('.riparti')!.addEventListener('click', () => {
    if (!prendiNome(velo)) return
    const d = az.apri(), p = velo.querySelector('.pannello')!
    p.innerHTML = `<div class="soprattitolo">In diretta · ${esc(nomeTappa(s.tappa))}</div><h2>Manda il link</h2>
      <p class="sfida-spiega">Appena il tuo amico lo apre e accetta, si parte. Dopo averlo mandato torna qui e tieni aperto il gioco.</p>
      <input class="sfida-link" readonly aria-label="Il link della corsa"><p class="sfida-esito" role="status"></p><p class="duello-attesa" role="status"><i></i>Aspetto il tuo amico</p>
      <div class="bottoni"><button class="riparti">Manda il link</button><button class="menu-b">Annulla</button></div>`
    const l = p.querySelector<HTMLInputElement>('.sfida-link')!; l.value = d.link; l.addEventListener('focus', () => l.select())
    p.querySelector('.riparti')!.addEventListener('click', async () => {
      const r = await condividi({ titolo: 'Quel Ramo in diretta', testo: `Corri contro di me adesso a ${nomeTappa(s.tappa)}, in diretta su Quel Ramo:`, url: d.link })
      p.querySelector('.sfida-esito')!.textContent = r === 'copiato' ? 'Link copiato: incollalo in chat' : r === 'no' ? 'Copia il link qui sopra' : ''
    })
    p.querySelector('.menu-b')!.addEventListener('click', () => { velo.remove(); az.chiudi() })
    p.querySelector<HTMLElement>('.riparti')!.focus()
  })
  velo.querySelector('input')!.focus()
}
/** Nella finestra dell'invito: l'amico è entrato, sta scegliendo. */
export function invitoArrivato(nome: string) {
  const p = document.querySelector('.duello-attesa')
  if (p) p.innerHTML = `<i></i>${esc(nome)} è entrato: aspetto che accetti`
}

/** Chi apre il link, mentre si cerca la stanza. */
export function apriAttesa(ui: HTMLElement, annulla: () => void) {
  const velo = foglio(ui, { rione: '#e6002e', su: '#fff' }, `<div class="soprattitolo">In diretta</div><h2>Cerco la corsa</h2><p class="duello-attesa" role="status"><i></i>Un attimo</p>
    <div class="bottoni"><button class="menu-b">Annulla</button></div>`)
  const t = setTimeout(() => { const p = velo.querySelector('.duello-attesa'); if (p) p.innerHTML = '<i></i>Non risponde ancora. Il tuo amico deve avere il gioco aperto: scrivigli di tornare sulla pagina.' }, 6000)
  velo.querySelector('.menu-b')!.addEventListener('click', () => { clearTimeout(t); velo.remove(); annulla() })
}
/** La strada è pronta: chi ti sfida, dove e con che auto. */
export function apriAccetta(ui: HTMLElement, c: Colori, d: Diretta, nomeAuto: string, az: { accetta(): void; rinuncia(): void }) {
  const velo = foglio(ui, c, `<div class="soprattitolo">In diretta · ${esc(nomeTappa(d.stanza!.tappa))}</div><h2>${esc(d.amico?.nome ?? 'Il tuo amico')} ti aspetta in griglia</h2>
    <p class="sfida-spiega">Correte insieme, nello stesso momento. Vince chi arriva prima. Tu corri con la <b>${esc(nomeAuto)}</b>.</p>${campoNome()}
    <div class="bottoni"><button class="riparti">Accetta</button><button class="menu-b">No, grazie</button></div>`)
  velo.querySelector('.menu-b')!.addEventListener('click', () => { velo.remove(); az.rinuncia() })
  velo.querySelector('.riparti')!.addEventListener('click', () => { if (prendiNome(velo)) { velo.remove(); az.accetta() } })
  velo.querySelector<HTMLElement>('.riparti')!.focus()
}
/** Una notizia con un bottone solo o due: l'amico è uscito, la stanza è piena, vuoi uscire. */
export function apriNotizia(ui: HTMLElement, c: Colori, titolo: string, testo: string, tasti: [string, () => void][]) {
  const velo = foglio(ui, c, `<h2>${esc(titolo)}</h2><p class="sfida-spiega">${esc(testo)}</p><div class="bottoni">${tasti.map(([n], i) => `<button class="${i ? 'menu-b' : 'riparti'}">${esc(n)}</button>`).join('')}</div>`)
  velo.querySelectorAll('button').forEach((b, i) => b.addEventListener('click', () => { velo.remove(); tasti[i][1]() }))
  velo.querySelector('button')!.focus()
}
