// «Sfida un amico»: la corsa a cronometro diventa un link da mandare. Niente server: tutto sta nel frammento
// dell'URL (#sfida=…), che il browser non manda a nessuno.
//
// Come è fatto il link (versione 1):
//   «1» versione · «z» compresso con deflate-raw oppure «n» no · i byte in base64url.
//   Nei byte: versione, tappa, meteo, auto, colore, tempo in centesimi, nome, poi la traccia e in fondo
//   un controllo FNV-1a di 4 byte. La traccia è campionata a 10 al secondo (un campione ogni 6 passi di
//   fisica); posizione al ventesimo di metro e direzione in 2048 parti di giro, scritte come differenza
//   dalla previsione «stessa velocità di prima» (quasi sempre 0, ±1, ±2), a interi di lunghezza variabile.
//   Così una tappa di tre chilometri sta in un paio di KB e il link entra in un messaggio di WhatsApp.

import { nomePulito, SCONVENIENTE } from './nomi'
import * as THREE from 'three'
import { AUTO, COLORI_AUTO, formaValida, type Forma } from './auto'
import { condividi, indirizzoGioco } from './condividi'
import type { Registrazione } from './fantasma'
import { CONDIZIONI, type Condizione } from './meteo'
import programma from './tracciati.json'

export interface Sfida {
  tappa: string
  meteo: Condizione
  forma: Forma
  /** chiave di COLORI_AUTO */
  colore: string
  /** secondi, bonus delle porte compreso: è il tempo che si vede all'arrivo */
  tempo: number
  /** nome scritto da chi sfida, già pulito (al più 16 caratteri, può essere vuoto) */
  nome: string
  traccia: Registrazione
}

export type Lettura = { ok: true; sfida: Sfida } | { ok: false; motivo: 'versione' | 'rovinato' | 'browser' }

const VERSIONE = 1
/** passi di fisica (1/60 s) fra un campione e l'altro del link: 10 al secondo */
const OGNI = 6
const Q_POS = 0.05
const Q_ANGOLO = 2048
export const NOME_MAX = 16
const PREFISSO = '#sfida='

/** Il nome arriva da un link: niente caratteri di controllo né spazi strani, al più 16 caratteri. */
export const pulisciNome = (s: string) => [...s.replace(/[\p{C}\p{Z}]+/gu, ' ').trim()].slice(0, NOME_MAX).join('').trim()
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)

// ---------------------------------------------------------------- byte
class Scrittore {
  private b: number[] = []
  byte(n: number) { this.b.push(n & 255) }
  /** intero senza segno, 7 bit per byte */
  uv(n: number) { n = Math.floor(n); while (n >= 128) { this.b.push((n % 128) | 128); n = Math.floor(n / 128) } this.b.push(n) }
  /** intero con segno (zigzag) */
  sv(n: number) { this.uv(n < 0 ? -2 * n - 1 : 2 * n) }
  testo(s: string) { const u = new TextEncoder().encode(s); this.uv(u.length); for (const x of u) this.b.push(x) }
  byteArray() { return Uint8Array.from(this.b) }
}

class Lettore {
  i = 0
  constructor(private b: Uint8Array, private fine = b.length) {}
  private dai() { if (this.i >= this.fine) throw new Error('finito'); return this.b[this.i++] }
  byte() { return this.dai() }
  uv() {
    let n = 0, m = 1
    for (let k = 0; k < 6; k++) { const x = this.dai(); n += (x & 127) * m; if (x < 128) return n; m *= 128 }
    throw new Error('intero troppo lungo')
  }
  sv() { const n = this.uv(); return n % 2 ? -(n + 1) / 2 : n / 2 }
  testo(max: number) {
    const l = this.uv()
    if (l > max || this.i + l > this.fine) throw new Error('testo')
    const s = new TextDecoder('utf-8', { fatal: true }).decode(this.b.subarray(this.i, this.i + l))
    this.i += l
    return s
  }
  get resto() { return this.fine - this.i }
}

function fnv(b: Uint8Array, fine = b.length) {
  let h = 0x811c9dc5
  for (let i = 0; i < fine; i++) { h ^= b[i]; h = Math.imul(h, 0x01000193) >>> 0 }
  return h >>> 0
}

export const base64url = (b: Uint8Array) => {
  let s = ''
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000))
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}
export const daBase64url = (s: string) => {
  if (!/^[A-Za-z0-9_-]*$/.test(s)) throw new Error('caratteri')
  const t = atob(s.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (s.length % 4)) % 4))
  return Uint8Array.from(t, (c) => c.charCodeAt(0))
}

export async function passaDa(b: Uint8Array, flusso: GenericTransformStream, max: number) {
  const lettore = new Blob([b as BlobPart]).stream().pipeThrough(flusso as unknown as ReadableWritablePair<Uint8Array, Uint8Array>).getReader()
  const pezzi: Uint8Array[] = []
  let tot = 0
  for (;;) {
    const { done, value } = await lettore.read()
    if (done) break
    tot += value.length
    if (tot > max) { void lettore.cancel(); throw new Error('troppo grande') } // un link non può gonfiarsi a dismisura
    pezzi.push(value)
  }
  const out = new Uint8Array(tot)
  let o = 0
  for (const p of pezzi) { out.set(p, o); o += p.length }
  return out
}
export const comprimeQui = () => { try { return typeof CompressionStream !== 'undefined' && !!new CompressionStream('deflate-raw') } catch { return false } }
const decomprimeQui = () => { try { return typeof DecompressionStream !== 'undefined' && !!new DecompressionStream('deflate-raw') } catch { return false } }

// ---------------------------------------------------------------- codifica
/** Da una registrazione qualsiasi (di solito 30 campioni al secondo) ai campioni del link, già quantizzati. */
function campiona(r: Registrazione) {
  const ogni = r.ogni ?? 2, passo = Math.max(1, Math.round(OGNI / ogni)), n = r.dati.length / 4
  const q: number[][] = [[], [], [], []]
  for (let i = 0; i < n; i += passo) {
    const d = r.dati, a = i * 4
    q[0].push(Math.round(d[a] / Q_POS)); q[1].push(Math.round(d[a + 1] / Q_POS)); q[2].push(Math.round(d[a + 2] / Q_POS))
    q[3].push(Math.round((d[a + 3] / (2 * Math.PI)) * Q_ANGOLO))
  }
  return { q, ogni: ogni * passo }
}

export async function codificaSfida(s: Sfida): Promise<string> {
  const w = new Scrittore()
  w.byte(VERSIONE)
  w.testo(s.tappa); w.testo(s.meteo); w.testo(s.forma); w.testo(s.colore)
  w.uv(Math.round(s.tempo * 100))
  w.testo(pulisciNome(s.nome))
  const { q, ogni } = campiona(s.traccia)
  const n = q[0].length
  w.byte(ogni); w.uv(n)
  // a colonne: prima tutte le x, poi y, z e angolo; ognuna come scarto dalla previsione lineare
  for (let k = 0; k < 4; k++) {
    const v = q[k]
    for (let i = 0; i < n; i++) {
      let p = i === 0 ? 0 : i === 1 ? v[0] : 2 * v[i - 1] - v[i - 2]
      let r = v[i] - p
      if (k === 3 && i > 0) { r = ((r % Q_ANGOLO) + Q_ANGOLO + Q_ANGOLO / 2) % Q_ANGOLO - Q_ANGOLO / 2; v[i] = p + r } // l'angolo gira: la via più corta
      w.sv(r)
    }
  }
  const corpo = w.byteArray()
  const tutto = new Uint8Array(corpo.length + 4)
  tutto.set(corpo)
  new DataView(tutto.buffer).setUint32(corpo.length, fnv(corpo))
  if (comprimeQui()) {
    try { return `${VERSIONE}z${base64url(await passaDa(tutto, new CompressionStream('deflate-raw'), 1 << 20))}` } catch { /* si manda senza comprimere */ }
  }
  return `${VERSIONE}n${base64url(tutto)}`
}

const TAPPE = new Map(programma.map((t) => [t.id, t]))

export async function decodificaSfida(testo: string): Promise<Lettura> {
  testo = testo.trim()
  if (testo.startsWith(PREFISSO)) testo = testo.slice(PREFISSO.length)
  if (testo.length > 60000) return { ok: false, motivo: 'rovinato' }
  if (testo[0] !== String(VERSIONE)) return { ok: false, motivo: /^\d/.test(testo) ? 'versione' : 'rovinato' }
  let b: Uint8Array
  try {
    b = daBase64url(testo.slice(2))
    if (testo[1] === 'z') {
      if (!decomprimeQui()) return { ok: false, motivo: 'browser' }
      b = await passaDa(b, new DecompressionStream('deflate-raw'), 512 * 1024)
    } else if (testo[1] !== 'n') return { ok: false, motivo: 'rovinato' }
  } catch { return { ok: false, motivo: 'rovinato' } }
  if (b.length < 16) return { ok: false, motivo: 'rovinato' }
  const fine = b.length - 4
  if (new DataView(b.buffer, b.byteOffset, b.byteLength).getUint32(fine) !== fnv(b, fine)) return { ok: false, motivo: 'rovinato' }
  try {
    const l = new Lettore(b, fine)
    if (l.byte() !== VERSIONE) return { ok: false, motivo: 'versione' }
    const tappa = l.testo(32), meteo = l.testo(16), forma = l.testo(32), colore = l.testo(16)
    const tempo = l.uv() / 100
    const scritto = pulisciNome(l.testo(NOME_MAX * 4)), nome = nomePulito(scritto) ? scritto : ''
    const ogni = l.byte(), n = l.uv()
    if (!TAPPE.has(tappa) || !(CONDIZIONI as string[]).includes(meteo) || !formaValida(forma) || !Object.hasOwn(COLORI_AUTO, colore)) throw new Error('valori')
    if (!(tempo >= 5 && tempo <= 3600) || ogni < 1 || ogni > 30 || n < 2 || n > 40000 || l.resto < n * 4) throw new Error('fuori misura')
    // la traccia deve durare quanto il tempo (più o meno il bonus delle porte pulite)
    const durata = (n * ogni) / 60
    if (durata < tempo * 0.7 - 2 || durata > tempo + 90) throw new Error('durata')
    const dati = new Array<number>(n * 4)
    for (let k = 0; k < 4; k++) {
      let a = 0, b1 = 0
      for (let i = 0; i < n; i++) {
        const p = i === 0 ? 0 : i === 1 ? a : 2 * a - b1
        const v = p + l.sv()
        b1 = a; a = v
        dati[i * 4 + k] = k === 3 ? (v / Q_ANGOLO) * 2 * Math.PI : v * Q_POS
      }
    }
    if (l.resto !== 0) throw new Error('avanzi')
    for (let i = 0; i < dati.length; i++) {
      const v = dati[i], k = i % 4
      if (!Number.isFinite(v) || (k === 1 ? v < -1000 || v > 5000 : k === 3 ? Math.abs(v) > 1e5 : Math.abs(v) > 60000)) throw new Error('coordinate')
    }
    return { ok: true, sfida: { tappa, meteo: meteo as Condizione, forma, colore, tempo, nome, traccia: { tempo, passi: n * ogni, dati, ogni } } }
  } catch { return { ok: false, motivo: 'rovinato' } }
}

/** Il frammento dell'indirizzo, se è una sfida. */
export const frammentoSfida = (h = location.hash) => (h.startsWith(PREFISSO) ? h : null)

/** Il link da mandare: l'indirizzo pubblico del gioco (vedi condividi.ts) con la sfida nel frammento. */
export const linkSfida = (codice: string) => `${indirizzoGioco()}${PREFISSO}${codice}`

// ---------------------------------------------------------------- testi
const SOTTO: Record<Condizione, string> = {
  sole: 'col sole', tramonto: 'al tramonto', nebbia: 'nella nebbia', pioggia: 'sotto la pioggia', notte: 'di notte',
  nottePioggia: 'nel temporale di notte', neve: 'sotto la neve', notteNeve: 'di notte sotto la neve',
}
/** 1:42,3 */
export const tempoCorto = (t: number) => {
  const d = Math.round(t * 10), m = Math.floor(d / 600), s = (d - m * 600) / 10
  return `${m}:${s.toFixed(1).padStart(4, '0')}`.replace('.', ',')
}
const secondi = (d: number) => `${Math.abs(d).toFixed(Math.abs(d) < 1 ? 2 : 1).replace('.', ',')} s`
export const nomeTappa = (id: string) => TAPPE.get(id)?.nome ?? id
export const chi = (s: Sfida) => s.nome || 'Il tuo amico'

/** Riga del confronto all'arrivo. */
export function esitoSfida(s: Sfida, mio: number) {
  const d = mio - s.tempo, n = s.nome || 'il tuo amico'
  if (Math.abs(d) < 0.005) return { vinto: false, testo: `Pari con ${n}, al centesimo!` }
  return d < 0 ? { vinto: true, testo: `Hai battuto ${n} di ${secondi(d)}` } : { vinto: false, testo: `${n[0].toUpperCase()}${n.slice(1)} ti ha battuto di ${secondi(d)}` }
}

/** Il messaggio che parte con il link: corto, in italiano, con il tempo e la tappa. */
export function testoSfida(tappa: string, meteo: Condizione, tempo: number, battuto?: string) {
  const dove = `${nomeTappa(tappa)} ${SOTTO[meteo]}`
  return battuto
    ? `Ho battuto ${battuto} a ${dove}: ${tempoCorto(tempo)}. Adesso tocca a te 😏🏁`
    : `Ti sfido a ${dove}: ${tempoCorto(tempo)} a Quel Ramo. Riesci a battermi? 🏁`
}

// ---------------------------------------------------------------- interfaccia
const CHIAVE_NOME = 'giro.nome'
export const leggiNome = () => { try { return pulisciNome(localStorage.getItem(CHIAVE_NOME) ?? '') } catch { return '' } }
export const scriviNome = (s: string) => { try { localStorage.setItem(CHIAVE_NOME, s) } catch { /* pazienza */ } }

interface Colori { rione: string; su: string }

/** Il cartellino di chi apre il link: chi sfida, dove, con che tempo e con quale auto. */
export function apriCartellino(dove: HTMLElement, s: Sfida, c: Colori, scelte: { accetta: () => void; rinuncia: () => void }) {
  const el = document.createElement('div')
  el.className = 'pannello sfida-cartellino'
  el.style.setProperty('--rione', c.rione); el.style.setProperty('--su', c.su)
  const auto = AUTO[s.forma]
  el.innerHTML = `<div class="soprattitolo">Sfida · Quel Ramo</div>
    <p class="sfida-frase"><b>${esc(chi(s))}</b> ti sfida a <b>${esc(nomeTappa(s.tappa))}</b> ${SOTTO[s.meteo]}:</p>
    <div class="grande sfida-tempo">${tempoCorto(s.tempo)}<span>battilo!</span></div>
    <p class="sfida-auto"><i style="background:${COLORI_AUTO[s.colore]}"></i><span>Corre con la <b>${esc(auto.nome)}</b>: la vedrai in trasparenza davanti a te.</span></p>
    <div class="bottoni"><button class="riparti accetta">Accetta la sfida</button><button class="menu-b rinuncia">No, grazie</button></div>`
  // un velo copre il menu: finché non si sceglie, si tocca solo il cartellino
  const velo = document.createElement('div')
  velo.className = 'sfida-velo'
  velo.appendChild(el)
  dove.appendChild(velo)
  const chiudi = (f: () => void) => () => { velo.remove(); f() }
  el.querySelector('.accetta')!.addEventListener('click', chiudi(scelte.accetta))
  el.querySelector('.rinuncia')!.addEventListener('click', chiudi(scelte.rinuncia))
  el.querySelector<HTMLButtonElement>('.accetta')!.focus()
  return el
}

/** Avviso garbato per un link che non si legge: il gioco va avanti come se niente fosse. */
export function avvisoLink(dove: HTMLElement, motivo: 'versione' | 'rovinato' | 'browser') {
  const el = document.createElement('div')
  el.className = 'sfida-avviso'
  el.setAttribute('role', 'status')
  el.textContent = motivo === 'versione' ? 'Questa sfida viene da un’altra versione del gioco: chiedi un link nuovo.'
    : motivo === 'browser' ? 'Questo browser non riesce ad aprire la sfida: prova ad aggiornarlo.'
    : 'Il link della sfida è arrivato rovinato: chiedine un altro.'
  dove.appendChild(el)
  setTimeout(() => el.classList.add('via'), 5200)
  setTimeout(() => el.remove(), 5800)
}

/** Il foglietto per mandare la sfida: il nome (facoltativo, resta nel telefono) e il pulsante che condivide.
 *  Il link si prepara mentre si scrive, così al tocco parte subito (navigator.share vuole un gesto fresco). */
export function apriCreaSfida(dove: HTMLElement, c: Colori, dati: Omit<Sfida, 'nome'>, battuto?: string) {
  dove.querySelector('.sfida-crea')?.remove()
  const el = document.createElement('div')
  el.className = 'pannello sfida-crea'
  el.style.setProperty('--rione', c.rione); el.style.setProperty('--su', c.su)
  el.innerHTML = `<div class="soprattitolo">${battuto ? 'Rilancia la sfida' : 'Sfida un amico'} · ${esc(nomeTappa(dati.tappa))}</div>
    <div class="grande">${tempoCorto(dati.tempo)}</div>
    <p class="sfida-spiega">Chi apre il link corre contro il tuo fantasma, con la tua auto, sulla stessa strada e con lo stesso meteo.</p>
    <label class="sfida-nome"><span>Il tuo nome <small>(facoltativo)</small></span><input type="text" maxlength="${NOME_MAX}" autocomplete="nickname" enterkeyhint="send" placeholder="Come ti chiamano?" spellcheck="false"></label>
    <p class="sfida-esito" aria-live="polite"></p>
    <div class="bottoni"><button class="riparti manda">Manda la sfida</button><button class="menu-b indietro">Indietro</button></div>`
  dove.appendChild(el)
  const input = el.querySelector<HTMLInputElement>('input')!, manda = el.querySelector<HTMLButtonElement>('.manda')!, esito = el.querySelector<HTMLElement>('.sfida-esito')!
  input.value = leggiNome()
  // i tasti del gioco (R riparte, C cambia vista…) non devono scattare mentre si scrive
  for (const t of ['keydown', 'keyup'] as const) input.addEventListener(t, (e) => { e.stopPropagation(); if (t === 'keydown' && e.key === 'Enter') manda.click() })
  let pronto: Promise<string> = Promise.resolve('')
  const prepara = () => { const nome = pulisciNome(input.value); pronto = codificaSfida({ ...dati, nome }).then(linkSfida) }
  prepara()
  input.addEventListener('input', prepara)
  manda.addEventListener('click', async () => {
    const nome = pulisciNome(input.value)
    if (!nomePulito(nome)) { esito.textContent = SCONVENIENTE; input.focus(); input.select(); return }
    scriviNome(nome)
    const url = await pronto
    el.dataset.link = url
    const r = await condividi({ titolo: 'Quel Ramo · sfida', testo: testoSfida(dati.tappa, dati.meteo, dati.tempo, battuto), url })
    esito.textContent = r === 'copiato' ? 'Link copiato: incollalo in chat ✓' : r === 'condiviso' ? 'Sfida mandata ✓' : ''
    // niente foglio né appunti: il link si mostra da copiare a mano
    if (r === 'no') { esito.innerHTML = 'Copia il link a mano:<input class="sfida-link" readonly>'; const i = esito.querySelector('input')!; i.value = url; i.select() }
  })
  el.querySelector('.indietro')!.addEventListener('click', () => el.remove())
  return el
}

/** Il nome sopra il fantasma: un cartello sempre girato verso la telecamera. */
export function etichettaFantasma(nome: string, colore: string) {
  const c = document.createElement('canvas')
  c.width = 512; c.height = 128
  const g = c.getContext('2d')!
  g.font = "italic 900 76px 'Barlow Condensed', sans-serif"
  const testo = nome.toUpperCase(), w = Math.min(492, g.measureText(testo).width + 56)
  g.fillStyle = 'rgba(12,13,16,0.82)'
  g.beginPath(); g.moveTo(256 - w / 2 + 14, 10); g.lineTo(256 + w / 2, 10); g.lineTo(256 + w / 2 - 14, 104); g.lineTo(256 - w / 2, 104); g.closePath(); g.fill()
  g.fillStyle = colore
  g.fillRect(256 - w / 2 + 2, 98, w - 16, 6)
  g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'
  g.fillText(testo, 256, 60, w - 40)
  const trama = new THREE.CanvasTexture(c)
  trama.colorSpace = THREE.SRGBColorSpace
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: trama, transparent: true, depthWrite: false, depthTest: false, fog: false }))
  s.scale.set(4.8, 1.2, 1)
  s.position.y = 2.8
  s.renderOrder = 10
  return s
}
