// La radio dell'auto: stazioni italiane in diretta, prese dai flussi pubblici delle emittenti.
// Si sente in gara, e nel menu solo col suo pannello aperto: uscendo dalla gara tace. La prima volta la accende il
// giocatore; poi si ricorda la stazione, e se era accesa riparte da sola alla gara dopo, anche in un'altra visita. Il suo volume è staccato
// da quello del gioco: si può tenere solo l'una o solo l'altro. Con «La tua musica» si lascia suonare un'altra app (Spotify e simili).

import { memoria } from './memoria'

export interface Stazione { id: string; nome: string; genere: string; url: string; hls?: true;
  /** l'elenco dei pezzetti d'audio, dove l'emittente scrive che brano va in onda */ titoli?: string }
const RAI = 'https://icestreaming.rai.it/', UNITED = 'https://icy.unitedradio.it/', RTL = 'https://streamingv2.shoutcast.com/', GEDI = 'https://4c4b867c89244861ac216426883d1ad0.msvdn.net/'
const MSV = 'https://dd782ed59e2a4e86aabf6fc508674b59.msvdn.net/live/'
/** il posto senza stazione: suona un'altra app */
export const MIA = 'mia'
const TUTTE: Stazione[] = [
  { id: 'italia', nome: 'Radio Italia', genere: 'Solo musica italiana', url: 'https://radioitaliasmi.akamaized.net/hls/live/2093120/RISMI/stream01/streamPlaylist.m3u8', hls: true },
  { id: 'deejay', nome: 'Radio Deejay', genere: 'Successi e chiacchiere', url: GEDI + 'radiodeejay/radiodeejay/play1.m3u8', hls: true },
  { id: 'rtl', nome: 'RTL 102.5', genere: 'Successi', url: RTL + 'rtl-1025', titoli: MSV + 'S97044836/tbbP8T1ZRPBL/playlist_audio.m3u8' },
  { id: '105', nome: 'Radio 105', genere: 'Successi e risate', url: 'https://icecast.unitedradio.it/Radio105.mp3' },
  { id: 'zeta', nome: 'Radio Zeta', genere: 'La musica dei più giovani', url: RTL + 'radio-zeta_48.aac' },
  { id: 'm2o', nome: 'm2o', genere: 'Dance', url: GEDI + 'radiom2o/radiom2o/master_ma.m3u8', hls: true },
  { id: 'virgin', nome: 'Virgin Radio', genere: 'Rock', url: UNITED + 'Virgin.mp3' },
  { id: 'freccia', nome: 'Radio Freccia', genere: 'Rock', url: RTL + 'radiofreccia', titoli: MSV + 'S3160845/0tuSetc8UFkF/playlist_audio.m3u8' },
  { id: 'capital', nome: 'Radio Capital', genere: 'Classici', url: GEDI + 'radiocapital/radiocapital/master_ma.m3u8', hls: true },
  { id: 'rmc', nome: 'Radio Monte Carlo', genere: 'Musica di gran classe', url: UNITED + 'RMC.aac' },
  { id: 'subasio', nome: 'Radio Subasio', genere: 'Musica italiana', url: UNITED + 'Subasio.mp3' },
  { id: 'latte', nome: 'LatteMiele', genere: 'Musica italiana', url: 'https://sr15.inmystream.it/stream/lattemiele' },
  { id: 'anni60', nome: 'Radio Italia Anni 60', genere: 'Gli anni Sessanta', url: 'https://str01.fluidstream.net/anni60.mp3' },
  { id: 'popolare', nome: 'Radio Popolare', genere: 'Da Milano', url: 'https://livex.radiopopolare.it/radiopop2' },
  { id: 'rai1', nome: 'Rai Radio 1', genere: 'Notizie e sport', url: RAI + '1.mp3' },
  { id: 'rai2', nome: 'Rai Radio 2', genere: 'Musica e parole', url: RAI + '2.mp3' },
  { id: 'classica', nome: 'Rai Radio 3 Classica', genere: 'Musica classica', url: RAI + '5.mp3' },
]
const hls = document.createElement('audio').canPlayType('application/vnd.apple.mpegurl') !== ''
/** Quelle che questo browser sa suonare. */
export const STAZIONI = TUTTE.filter((s) => hls || !s.hls)

/** Il testo di un'etichetta ID3 (TIT1 o TIT2) nei primi byte di un pezzetto d'audio: «ARTISTA - TITOLO». */
function titoloId3(b: Uint8Array) {
  for (let i = 0; i < b.length - 12; i++) {
    if (b[i] !== 84 || b[i + 1] !== 73 || b[i + 2] !== 84 || (b[i + 3] !== 49 && b[i + 3] !== 50)) continue
    const n = (b[i + 4] << 21) | (b[i + 5] << 14) | (b[i + 6] << 7) | b[i + 7]
    if (n < 4 || n > 300) continue
    const testo = new TextDecoder(({ 1: 'utf-16', 2: 'utf-16be', 3: 'utf-8' } as Record<number, string>)[b[i + 10]] ?? 'latin1').decode(b.subarray(i + 11, i + 10 + n)).replace(/[\p{C}\p{Z}]+/gu, ' ').trim()
    const [chi, ...cosa] = testo.toLowerCase().split(' - '), bello = (s: string) => s.replace(/(^|[\s(.])(\p{L})/gu, (_, a, c) => a + c.toUpperCase()).trim()
    return cosa.length ? `${bello(chi)}, ${bello(cosa.join(' - '))}`.slice(0, 70) : ''
  }
  return ''
}
type Stato = 'spenta' | 'arriva' | 'suona' | 'guasta'
/** iPhone non lascia cambiare il volume di una radio dalla pagina: lì si usano i tasti del telefono */
const VOLUME_QUI = (() => { const a = document.createElement('audio'); a.volume = 0.5; return a.volume === 0.5 })()

class Radio {
  private a: HTMLAudioElement | null = null
  private attesa = 0
  private riprove = 0
  private chiesto = 0
  /** il brano in onda, se la stazione lo dice: solo artista e titolo, niente copertine né testi */
  brano = ''
  stato: Stato = 'spenta'
  /** id della stazione accesa, «mia» o vuoto. Accesa non vuol dire che si sente: vedi `siSente` */
  accesa = ''
  private qui = false
  private ascolta = new Set<() => void>()

  constructor() {
    if (memoria.leggi('giro.radio.accesa') === '1') this.accesa = this.preferita
    // in un'altra app o a schermo spento la radio tace, e riprende quando si torna
    document.addEventListener('visibilitychange', () => { if (this.stazione && this.qui) document.hidden ? this.stacca() : this.collega() })
  }
  get stazione() { return STAZIONI.find((s) => s.id === this.accesa) }
  get volume() { const v = memoria.leggi('giro.radio.volume'); return v === null ? 0.6 : Math.min(1, Math.max(0, Number(v) || 0)) }
  set volume(v: number) { memoria.scrivi('giro.radio.volume', String(v)); if (this.a) this.a.volume = v }
  get nome() { return this.accesa === MIA ? 'La tua musica' : this.stazione?.nome ?? 'Spenta' }
  /** una riga su come va */
  get dice() {
    if (this.accesa === MIA) return 'Falla partire dalla tua app'
    return { spenta: '', arriva: 'Mi collego…', suona: this.brano || (this.stazione?.genere ?? ''), guasta: 'Non risponde: prova un’altra stazione' }[this.stato]
  }
  /** In gara e col pannello aperto si sente; nel menu e nella presentazione no. Da chiamare dentro il tocco, se no i browser la bloccano. */
  siSente(sì: boolean) {
    if (sì === this.qui) return
    this.qui = sì
    if (!sì) this.stacca()
    else if (this.stazione) { this.riprove = 0; this.collega() }
    this.avvisa()
  }
  /** Chiama `f` a ogni cambiamento; torna la funzione per smettere. */
  segui(f: () => void) { this.ascolta.add(f); return () => { this.ascolta.delete(f) } }

  /** Accende una stazione (o «mia»); con vuoto spegne. */
  metti(id: string) {
    this.stacca(); this.riprove = 0; this.brano = ''; this.chiesto = 0
    this.accesa = id === MIA || STAZIONI.some((s) => s.id === id) ? id : ''
    if (this.accesa) memoria.scrivi('giro.radio', this.accesa)
    memoria.scrivi('giro.radio.accesa', this.accesa ? '1' : '0')
    // su iPhone: «ambient» lascia suonare le altre app insieme al gioco
    const sessione = (navigator as { audioSession?: { type: string } }).audioSession
    if (sessione) sessione.type = this.accesa === MIA ? 'ambient' : 'auto'
    if (this.stazione && this.qui) this.collega()
    this.avvisa()
  }
  /** L'ultima ascoltata, o vuoto se non ce n'è ancora una. */
  get preferita() { const id = memoria.leggi('giro.radio') ?? ''; return id === MIA || STAZIONI.some((s) => s.id === id) ? id : '' }
  accendi() { this.metti(this.preferita || STAZIONI[0].id) }
  /** Chiede che brano c'è, solo quando qualcuno guarda la radio e al più ogni 12 secondi: bastano pochi KB. */
  async chiediBrano() {
    const s = this.stazione
    if (!s?.titoli || performance.now() - this.chiesto < 12000 && this.chiesto) return
    this.chiesto = performance.now()
    try {
      const prendi = (u: string, h?: HeadersInit) => fetch(u, { headers: h, referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(6000) })
      const elenco = async (u: string) => { const t = await (await prendi(u)).text(); return { varianti: t.includes('#EXT-X-STREAM-INF'), righe: t.split('\n').map((r) => r.trim()).filter((r) => r && !r.startsWith('#')).map((r) => new URL(r, u).href) } }
      // il primo elenco può rimandare a quello vero
      let e = await elenco(s.titoli)
      if (e.varianti && e.righe.length) e = await elenco(e.righe[0])
      if (!e.righe.length) return
      const r = await prendi(e.righe[e.righe.length - 1]), lettore = r.body!.getReader()
      let b = new Uint8Array(0)
      while (b.length < 9000) { const { value, done } = await lettore.read(); if (done) break; const c = new Uint8Array(b.length + value.length); c.set(b); c.set(value, b.length); b = c }
      void lettore.cancel()
      if (this.stazione !== s) return
      const t = titoloId3(b)
      if (t !== this.brano) { this.brano = t; this.avvisa() }
    } catch { /* senza titolo si vede il genere */ }
  }
  passa(passo: number, conSpenta = false) {
    const giro = [...STAZIONI.map((s) => s.id), MIA, ...(conSpenta ? [''] : [])], i = giro.indexOf(this.accesa)
    this.metti(giro[((i < 0 ? 0 : i + passo) + giro.length) % giro.length])
  }
  private avvisa() { for (const f of this.ascolta) f() }
  private collega() {
    const s = this.stazione
    if (!s) return
    this.stacca()
    const a = (this.a = new Audio())
    a.volume = this.volume; a.preload = 'none'
    const rotta = () => {
      if (this.a !== a) return
      this.stacca()
      // una caduta di rete si riprova due volte, poi si dice che non va
      if (this.riprove++ < 2) { this.stato = 'arriva'; this.attesa = window.setTimeout(() => this.collega(), 1500) } else this.stato = 'guasta'
      this.avvisa()
    }
    a.addEventListener('playing', () => { if (this.a !== a) return; clearTimeout(this.attesa); this.stato = 'suona'; this.riprove = 0; this.avvisa(); void this.chiediBrano() })
    a.addEventListener('error', rotta); a.addEventListener('ended', rotta)
    this.stato = 'arriva'; this.attesa = window.setTimeout(rotta, 15000)
    a.src = s.url
    a.play().catch((e: DOMException) => { if (e.name === 'NotAllowedError' && this.a === a) { this.stacca(); this.alTocco() } })
    this.avvisa()
  }
  /** Il browser vuole un tocco prima di far suonare qualcosa: si riprova al prossimo. */
  private alTocco() {
    const vai = () => { removeEventListener('pointerup', vai); removeEventListener('keydown', vai); if (this.stazione && this.qui && !this.a) this.collega() }
    addEventListener('pointerup', vai); addEventListener('keydown', vai)
  }
  private stacca() {
    clearTimeout(this.attesa)
    const a = this.a
    this.a = null; this.stato = 'spenta'
    if (a) { a.pause(); a.removeAttribute('src'); a.load() } // chiude davvero il collegamento
  }
}
export const radio = new Radio()

const X = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg>'
export const ICONA_RADIO = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.500 9h17v11h-17zM6 9l11-5"/><circle cx="8.500" cy="14.500" r="2.500"/><path d="M14 13h4M14 16.500h4"/></svg>'

/** L'elenco delle stazioni e i due volumi, uno per la radio e uno per il gioco. */
export function apriRadio(ui: HTMLElement, gioco: { volume: number }, chiuso: () => void = () => {}) {
  const el = document.createElement('div'), prima = document.activeElement as HTMLElement | null
  el.className = 'impostazioni radio-foglio'
  const voce = (id: string, nome: string, sotto: string) => `<button class="rad" data-id="${id}"><b>${nome}</b><small>${sotto}</small></button>`
  const cursore = (k: string, nome: string) => `<div class="riga"><span>${nome}<small data-dice="${k}"></small></span><input type="range" data-v="${k}" min="0" max="1" step="0.05" aria-label="${nome}"></div>`
  el.innerHTML = `<div class="foglio fisso" role="dialog" aria-modal="true" aria-label="Radio">
    <div class="testa"><b>Radio</b><button class="chiudi" aria-label="Chiudi">✕</button></div>
    <div class="corpo" tabindex="-1">
      <p class="rad-ora" role="status"><b></b><span></span><button class="rad-via">Spegni</button></p>
      <div class="rad-volumi">${VOLUME_QUI ? cursore('radio', 'Volume della radio') : ''}${cursore('gioco', 'Suoni del gioco')}</div>
      <div class="rad-elenco">${STAZIONI.map((s) => voce(s.id, s.nome, s.genere)).join('')}${voce(MIA, 'La tua musica', 'Spotify o un’altra app')}</div>
      <p class="rad-mia">Avvia la musica dalla tua app e torna qui: se il motore dà fastidio, abbassa i suoni del gioco qui sotto.</p>
      <p class="nota-imp">Le stazioni sono in diretta dai siti delle emittenti e consumano dati, circa 60 MB l’ora. Il gioco ricorda la tua stazione: se lasci la radio accesa, la ritrovi in gara, anche la prossima volta.</p>
    </div><button class="fatto">Fatto</button></div>`
  const q = <T extends HTMLElement>(s: string) => el.querySelector<T>(s)!
  const scrivi = () => {
    q('.rad-ora b').textContent = radio.accesa ? radio.nome : 'La radio è spenta'; q('.rad-ora span').textContent = radio.accesa ? radio.dice : 'Scegli una stazione'
    const ultima = STAZIONI.find((s) => s.id === radio.preferita)
    q('.rad-via').hidden = !radio.accesa && !ultima; q('.rad-via').textContent = radio.accesa ? 'Spegni' : `Riaccendi ${ultima?.nome}`; q('.rad-mia').hidden = radio.accesa !== MIA
    el.querySelectorAll<HTMLElement>('.rad').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.id === radio.accesa)))
  }
  el.querySelectorAll<HTMLInputElement>('input').forEach((c) => {
    const di = c.dataset.v === 'radio' ? radio : gioco, dice = () => { el.querySelector(`[data-dice=${c.dataset.v}]`)!.textContent = Number(c.value) ? `${Math.round(Number(c.value) * 100)}%` : di === gioco ? 'spenti' : 'zitta' }
    c.value = String(di.volume); dice()
    c.addEventListener('input', () => { di.volume = Number(c.value); dice() })
  })
  el.querySelectorAll<HTMLElement>('.rad').forEach((b) => b.addEventListener('click', () => radio.metti(b.dataset.id!)))
  q('.rad-via').addEventListener('click', () => { if (radio.accesa) radio.metti(''); else radio.accendi() })
  const smetti = radio.segui(scrivi), ogni = setInterval(() => { if (el.isConnected) void radio.chiediBrano(); else clearInterval(ogni) }, 5000)
  void radio.chiediBrano()
  const tasti = (e: KeyboardEvent) => { if (!el.isConnected) return removeEventListener('keydown', tasti, true); e.stopPropagation(); if (e.key === 'Escape') fine() }
  radio.siSente(true)
  const fine = () => { smetti(); radio.siSente(false); removeEventListener('keydown', tasti, true); el.remove(); prima?.focus({ preventScroll: true }); chiuso() }
  addEventListener('keydown', tasti, true)
  q('.chiudi').addEventListener('click', fine); q('.fatto').addEventListener('click', fine)
  ui.appendChild(el); scrivi()
  q<HTMLElement>('.rad[aria-pressed=true], .rad').focus({ preventScroll: true })
}

let via = 0
/** Mentre si guida: una striscia con la stazione e le frecce per cambiarla; sparisce da sola. */
export function strisciaRadio(ui: HTMLElement) {
  ui.querySelector('.nome-vista')?.remove()
  let el = ui.querySelector<HTMLElement>('.striscia-radio')
  if (!el) {
    el = document.createElement('div'); el.className = 'striscia-radio'; el.setAttribute('role', 'group'); el.setAttribute('aria-label', 'Radio')
    el.innerHTML = `<button data-p="-1" aria-label="Stazione precedente"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 4 7 12l8 8"/></svg></button><p role="status"><b></b><small></small></p><button data-p="1" aria-label="Stazione seguente"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 4l8 8-8 8"/></svg></button><button data-p="0" aria-label="Spegni la radio">${X}</button>`
    const io = el, scrivi = () => { if (!io.isConnected && io.dataset.su) { smetti(); return } io.querySelector('b')!.textContent = radio.nome; io.querySelector('small')!.textContent = radio.dice }
    const smetti = radio.segui(scrivi)
    // il fuoco non resta sui bottoni: lo spazio e le frecce sono della guida
    io.querySelectorAll<HTMLElement>('button').forEach((b) => b.addEventListener('click', () => { b.blur(); const p = Number(b.dataset.p); if (p) radio.passa(p); else radio.metti(''); strisciaRadio(ui) }))
    ui.appendChild(io); io.dataset.su = '1'; scrivi()
  }
  void radio.chiediBrano()
  clearTimeout(via)
  via = window.setTimeout(() => el!.remove(), radio.accesa ? 5000 : 1400)
}
