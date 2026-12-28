// Il Giro dei Rioni di Lecco: avvio, ciclo di gioco a passo fisso, avversari, telecamere e interfaccia.

import * as THREE from 'three'
import { AIUTI, Assistenza, Ritorno } from './assistenza'
import { Audio } from './audio'
import { caricaAuto, COLORI_AUTO, congeda, creaAuto, formaValida, pulisci, trameLeggere, vivi, type Forma, type ModelloAuto } from './auto'
import { alternaSchermoIntero, Ingressi, schermoInteroPossibile, telefono as èTelefono } from './comandi'
import { Effetti, Fluidità } from './effetti'
import { apriImpostazioni, condividi, frenataAutomatica, gasAutomatico, livelloScelto, menoMovimento, qualitàScelta } from './impostazioni'
import { leggiFantasma, posaFantasma, Registratore, salvaFantasma, type Registrazione } from './fantasma'
import { Auto, caratteristicheDi, fermo, PASSO, urtiTraAuto, type Comandi, type Urto } from './fisica'
import { caricaArredo } from './arredo'
import { caricaFacciate, caricaPanorama } from './facciate'
import { apriFoto, caricaDiario, viaA, type DiarioTappa, type Foto } from './diario'
import { apriInfo } from './info'
import { apriLanding, type Landing } from './landing'
import { memoria } from './memoria'
import { disegnaMenu, htmlCaricamento, suColore, type Modo, type VoceIndice } from './menu'
import { elastico, Pilota, PILOTI } from './pilota'
import { caricaTappa, Pista } from './pista'
import { caricaAmbiente } from './gente'
import { Scena, type Qualità } from './scena'
import { collegaMenuMeteo, menuMeteo, Meteo, risolviMeteo, sceltaMeteo, type SceltaMeteo } from './meteo'
import { SuonoPioggia } from './pioggia-audio'
import { caricaTerritorio } from './territorio'

type Stato = 'menu' | 'via' | 'corsa' | 'arrivo' | 'pausa'
type Vista = 'dietro' | 'alto'

/** Un'auto in pista, del giocatore o del computer. */
interface Concorrente {
  nome: string
  colore: string
  auto: Auto
  modello: ModelloAuto
  pilota: Pilota | null
  prec: { x: number; y: number; z: number; θ: number }
  arrivo: number | null // tempo d'arrivo
  posto: number // ordine d'arrivo, per il parco chiuso
  cmd: Comandi
  /** forma dell'auto: per il suono del motore */
  forma: string
}

const $ = <T extends HTMLElement = HTMLElement>(s: string, r: ParentNode = document) => r.querySelector(s) as T
const tempoTesto = (t: number) => {
  const m = Math.floor(t / 60), s = t - m * 60
  return `${m}:${s.toFixed(2).padStart(5, '0')}`.replace('.', ',')
}
const virgola = (n: number, c = 1) => n.toFixed(c).replace('.', ',')
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)
const BONUS_PORTA = 0.5
const ICONA_AUDIO = ['M4 9v6h4l5 4V5L8 9zM16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12', 'M4 9v6h4l5 4V5L8 9zM16 9l5 6M21 9l-5 6']
  .map((d) => `<svg viewBox="0 0 24 24"><path d="${d}"/></svg>`)
/** numeri di gara degli avversari (il giocatore ha il 7) */
const NUMERI = [21, 46, 88]

// qualità: da ?q=, dalle impostazioni o automatica (telefono leggera, tablet media, computer alta;
// poi si abbassa da sola se serve)
const QUALITÀ_DATA = ['bassa', 'media', 'alta'].find((n) => n === (new URLSearchParams(location.search).get('q') || qualitàScelta()))
function sceltaQualità(): Qualità {
  const tocco = matchMedia('(pointer: coarse)').matches, telefono = èTelefono()
  const nome = (QUALITÀ_DATA as Qualità['nome']) || (telefono ? 'bassa' : tocco ? 'media' : 'alta')
  // leggera: niente ombre in tempo reale (restano quelle morbide sotto le auto), niente composer;
  // sui telefoni un filo sopra la risoluzione 1 perché gli schermi sono fitti
  if (nome === 'bassa') return { nome, ombre: 0, alberi: telefono ? 1200 : 1800, pixel: telefono ? Math.min(devicePixelRatio, 1.25) : 1 }
  if (nome === 'media') return { nome, ombre: 1024, alberi: 4500, pixel: Math.min(devicePixelRatio, 1.5) }
  return { nome: 'alta', ombre: 2048, alberi: 9000, pixel: Math.min(devicePixelRatio, 2) }
}
/** N8AO: in alta sempre, in media solo fuori dai telefoni (lì costa troppo per quel che si vede). */
const conOmbreggiatura = (q: Qualità) => q.nome === 'alta' || (q.nome === 'media' && !èTelefono())

class Gioco {
  private renderer: THREE.WebGLRenderer
  private camTaglio = false
  private camera = new THREE.PerspectiveCamera(62, 1, 0.3, 40000)
  private q = sceltaQualità()
  private ingressi = new Ingressi()
  private audio = new Audio()
  private indice: VoceIndice[] = []
  private pista!: Pista
  private scena!: Scena
  private effetti!: Effetti
  private meteo!: Meteo
  private sceltaMeteo: SceltaMeteo = sceltaMeteo()
  private condizione = risolviMeteo(this.sceltaMeteo)
  private suonoMeteo = new SuonoPioggia()
  private io!: Concorrente
  private rivali: Concorrente[] = []
  private fantasma: ModelloAuto | null = null
  private recFantasma: Registrazione | null = null
  private registratore = new Registratore()
  private stato: Stato = 'menu'
  private vista: Vista = (memoria.leggi('giro.vista') as Vista) || 'alto'
  private modo: Modo = (memoria.leggi('giro.modo') as Modo) || 'gara'
  private colore = memoria.leggi('giro.colore') || 'rosso'
  private forma: Forma = formaValida(memoria.leggi('giro.forma')) ? (memoria.leggi('giro.forma') as Forma) : 'gerenzone'
  private passi = 0
  private bonus = 0
  private attesa = 0
  private ultimoUrto = -99
  private porteFatte: { nome: string; pulita: boolean }[] = []
  private diario: DiarioTappa = { vie: [], porte: {} }
  private viaMostrata: string | null = null
  private prossimaPorta = 0
  private accumulo = 0
  private scossa = 0
  private camPos = new THREE.Vector3()
  private camGuarda = new THREE.Vector3()
  private camθ = 0
  /** 0 … 1: quanto è tortuosa la strada davanti (la camera dall'alto sale un poco) */
  private camStretto = 0
  private ui = $('#interfaccia')
  private ultimoT = performance.now()
  private orbita = 0
  /** menu: riquadro dove sta l'auto in vetrina, distanza della camera (si avvicina all'ingresso) */
  private vetrina: HTMLElement | null = null
  private camDist = 0
  private tempoVetrina = 0
  private misureAuto = { gruppo: null as THREE.Object3D | null, largo: 4.5, alto: 1.6 }
  private statoPrimaPausa: Stato = 'corsa'
  private caricando = false
  /** la pagina di presentazione, quando è aperta, e il volo sulla tappa che le fa da sfondo */
  private landing: Landing | null = null
  private volo = 0
  /** fra «Via!» e la griglia, mentre arrivano le ultime auto */
  private partendo = false
  private fluidità = new Fluidità()
  private contaFotogrammi = 0
  private pausaDisegnata = false
  /** livello di difficoltà e guida assistita del giocatore (assistenza.ts) */
  private livello = livelloScelto()
  private assistenza = new Assistenza(AIUTI[this.livello])
  private ritorno = new Ritorno(AIUTI[this.livello].ritorno)
  /** dissolvenza del ritorno in strada: quando scende a metà l'auto viene rimessa */
  private dissolvenza = 0
  private gasAuto = gasAutomatico()

  constructor() {
    trameLeggere(this.q.nome === 'bassa' || èTelefono())
    const canvas = $<HTMLCanvasElement>('#scena')
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false, depth: true })
    this.renderer.setPixelRatio(this.q.pixel)
    this.renderer.shadowMap.enabled = this.q.ombre > 0
    this.renderer.shadowMap.type = THREE.PCFShadowMap
    this.renderer.toneMapping = THREE.NoToneMapping
    addEventListener('resize', () => this.dimensioni())
    this.ingressi.onAzione = (a) => this.azione(a)
    this.audio.suAvvio((b) => this.suonoMeteo.collega(b))
    // pagina nascosta (altra app, schermo spento): pausa
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && (this.stato === 'corsa' || this.stato === 'via')) this.azione('pausa')
    })
    // il primo tocco o tasto sblocca l'audio (i browser lo vogliono dentro un gesto)
    const sblocca = () => { void this.audio.avvia(); removeEventListener('pointerup', sblocca); removeEventListener('keydown', sblocca) }
    addEventListener('pointerup', sblocca)
    addEventListener('keydown', sblocca)
  }

  get auto() { return this.io.auto }
  private get tutti() { return [this.io, ...this.rivali] }

  /** Il caricamento in corso (o l'ultimo finito). */
  private pronto: Promise<void> = Promise.resolve()
  avvia(id: string) { return this.caricando ? this.pronto : (this.pronto = this.carica(id)) }

  private async carica(id: string) {
    this.caricando = true
    this.renderer.setAnimationLoop(null)
    this.ui.innerHTML = htmlCaricamento(this.scena ? this.indice.find((t) => t.id === id) : undefined)
    let fatti = 0
    const passo = <T>(p: Promise<T>, cosa: string) => p.finally(() => this.progresso(++fatti / 8, cosa))
    try {
      if (!this.indice.length) this.indice = await (await fetch('./piste/indice.json')).json()
    } catch { this.indice = [{ id, nome: id, numero: null, colore: '#b5502f' }] }
    if (!this.indice.some((t) => t.id === id)) id = this.indice[0].id
    const [dati, diario, arredo, facciate, panorama, territorio, ambiente] = await Promise.all([passo(caricaTappa(id), 'le strade'), passo(caricaDiario(id), 'le foto delle vie'), passo(caricaArredo(id), 'lampioni e panchine'),
      passo(caricaFacciate(id, this.q.nome === 'bassa' ? 2048 : Infinity), 'le facciate'), passo(caricaPanorama(id, this.q.nome === 'bassa' ? 1024 : Infinity), 'il cielo'), passo(caricaTerritorio(id), 'le montagne'), passo(caricaAmbiente().catch(() => null), 'il pubblico'), passo(caricaAuto(this.forma).catch(() => null), 'le auto')])
    // le scritte su transenne, archi e auto usano il carattere del menu: deve esserci prima di disegnarle
    await Promise.race([document.fonts?.load("italic 900 60px 'Barlow Condensed'").catch(() => null), new Promise((r) => setTimeout(r, 1500))])
    this.diario = diario
    memoria.scrivi('giro.tappa', id)
    if (this.scena) this.libera()
    this.pista = new Pista(dati)
    await new Promise((r) => setTimeout(r, 30))
    this.scena = new Scena(this.pista, this.renderer, this.q, arredo, facciate, panorama?.trama ?? null, territorio, ambiente)
    this.effetti = new Effetti(this.renderer, this.scena.scena, this.camera, this.q, conOmbreggiatura(this.q))
    this.effetti.minimoPixel = èTelefono() ? 0.8 : 1
    this.meteo = new Meteo(this.scena, this.renderer, this.q, this.effetti.composer ? { composer: this.effetti.composer } : null)
    // ombre: in media si ridisegnano un fotogramma sì e uno no (la luce segue l'auto, la differenza non si vede)
    this.renderer.shadowMap.enabled = this.q.ombre > 0
    this.renderer.shadowMap.autoUpdate = this.q.nome !== 'media'
    this.meteo.suTuono = (f) => this.suonoMeteo.tuono(f)
    this.applicaMeteo()
    this.io = this.nuovoConcorrente('Tu', COLORI_AUTO[this.colore] ?? COLORI_AUTO.rosso, null, 7, this.forma)
    this.recFantasma = leggiFantasma(id)
    this.dimensioni()
    this.preparaCorsa()
    this.menu()
    this.caricando = false
    this.ultimoT = performance.now()
    this.renderer.setAnimationLoop(() => this.fotogramma())
  }

  /** Libera la memoria della scheda grafica prima di cambiare tappa. */
  /** Pioggia, notte, neve…: la scena, l'aderenza e i suoni (meteo.ts, pioggia-audio.ts). */
  private applicaMeteo() {
    const a = this.landing ? 'sole' : this.condizione // la presentazione è sempre di giorno
    this.meteo.imposta(a)
    const piove = a === 'pioggia' || a === 'nottePioggia', neve = a === 'neve' || a === 'notteNeve'
    this.audio.bagnato(piove ? 1 : neve ? 0.6 : a === 'nebbia' ? 0.3 : 0)
    this.audio.ovatta(neve ? 0.55 : a === 'nebbia' ? 0.2 : 0)
    this.suonoMeteo.avvia(piove ? 'pioggia' : neve ? 'neve' : 'niente')
  }

  private libera() {
    for (const c of this.tutti) congeda(c.modello)
    if (this.fantasma) congeda(this.fantasma)
    this.meteo.libera()
    this.scena.scena.traverse((o) => {
      const m = o as THREE.Mesh
      m.geometry?.dispose()
      const mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : []
      for (const mat of mats) {
        for (const v of Object.values(mat)) if (v instanceof THREE.Texture) v.dispose()
        mat.dispose()
      }
    })
    this.scena.scena.environment?.dispose()
    this.effetti.libera()
    this.rivali = []
    this.fantasma = null
  }

  private nuovoConcorrente(nome: string, colore: string, pilota: Pilota | null, numero: number, forma: Forma): Concorrente {
    const auto = pilota ? pilota.auto : this.autoGiocatore(forma)
    const modello = creaAuto(colore, numero, false, forma)
    this.scena.scena.add(modello.gruppo)
    return { nome, colore, auto, modello, pilota, prec: { x: 0, y: 0, z: 0, θ: 0 }, arrivo: null, posto: 0, cmd: fermo, forma }
  }

  /** Gradino della qualità automatica dopo quelli degli effetti: via le ombre in tempo reale. */
  private senzaOmbre(): string | null {
    if (!this.renderer.shadowMap.enabled) return null
    this.renderer.shadowMap.enabled = false
    this.scena.sole.castShadow = false
    return 'senza ombre in tempo reale'
  }

  /** L'auto del giocatore: le caratteristiche della forma con il controllo di stabilità del livello. */
  private autoGiocatore(forma: string) {
    return new Auto({ ...caratteristicheDi(forma), aiuto: AIUTI[this.livello].stabilità })
  }

  /** Rilegge livello e aiuti dalle impostazioni (all'avvio di ogni corsa). */
  private applicaLivello() {
    const nuovo = livelloScelto()
    if (nuovo !== this.livello) {
      this.livello = nuovo
      if (this.io) this.io.auto = this.autoGiocatore(this.forma)
    }
    const A = AIUTI[this.livello]
    this.assistenza.aiuti = A
    this.assistenza.frenataAccesa = frenataAutomatica()
    this.ritorno.dopo = A.ritorno
  }

  private dimensioni() {
    const w = innerWidth, h = innerHeight
    this.renderer.setSize(w, h, false)
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix()
    this.effetti?.dimensioni(w, h)
    this.pausaDisegnata = false
  }

  /** Barra della schermata di caricamento (da 0 a 1). */
  private progresso(f: number, cosa: string) {
    const c = $('.caricamento', this.ui)
    if (!c) return
    c.querySelector<HTMLElement>('.conto i')!.style.width = `${Math.round(f * 100)}%`
    c.querySelector('p')!.textContent = f < 1 ? `Arrivano ${cosa}… ${Math.round(f * 100)}%` : 'Monto la scena…'
  }

  // ---------------------------------------------------------------- stati
  private preparaCorsa() {
    this.applicaLivello()
    this.gasAuto = gasAutomatico()
    // avversari solo in gara
    for (const r of this.rivali) congeda(r.modello)
    this.rivali = []
    if (this.modo === 'gara') {
      const scelti = PILOTI.filter((p) => p.colore !== this.io.colore).slice(0, 3)
      // ognuno con una delle sue auto, diversa a ogni tappa, mai due uguali in griglia
      const prese = new Set<Forma>([this.forma]), giro = this.pista.dati.numero ?? 0
      scelti.forEach((c, i) => {
        const mie = c.garage.map((_, k) => c.garage[(giro + k) % c.garage.length])
        const forma = mie.find((f) => !prese.has(f)) ?? mie[0]
        prese.add(forma)
        const auto = new Auto(caratteristicheDi(forma))
        const pilota = new Pilota(c, auto, i + 1)
        pilota.ritmo = AIUTI[this.livello].ritmo
        pilota.cedi = this.livello === 'facile' ? this.io.auto : null
        this.rivali.push(this.nuovoConcorrente(c.nome, c.colore, pilota, NUMERI[i], forma))
      })
    }
    // griglia: il giocatore parte ultimo, a destra
    const griglia = [...this.rivali, this.io]
    griglia.forEach((c, i) => {
      const s = 11 + (griglia.length - 1 - i) * 5
      const w = this.pista.a(s).w
      c.auto.metti(this.pista, s, (i % 2 === 0 ? -1 : 1) * w * 0.22)
      pulisci(c.modello)
      c.arrivo = null
      c.cmd = fermo
      this.copiaPrec(c)
    })
    this.assistenza.prepara(this.auto)
    this.ritorno.azzera()
    this.dissolvenza = 0
    this.passi = 0; this.bonus = 0; this.ultimoUrto = -99
    this.porteFatte = []; this.prossimaPorta = 0; this.viaMostrata = null
    this.registratore = new Registratore()
    this.scena.staccaSegni()
    this.camθ = this.auto.θ
    this.disegnaTutte(1)
    this.posaCamera(1, true)
    if (this.fantasma) { congeda(this.fantasma); this.fantasma = null }
    if (this.recFantasma && this.modo === 'crono') {
      this.fantasma = creaAuto('#cfd8e0', 0, true, this.forma)
      this.scena.scena.add(this.fantasma.gruppo)
      this.fantasma.gruppo.visible = false
    }
  }

  private async via() {
    if (this.partendo) return
    this.partendo = true
    this.audio.avvia()
    this.io.forma = this.forma
    if (this.io.modello.forma !== this.forma) {
      congeda(this.io.modello)
      this.io.modello = creaAuto(this.io.colore, 7, false, this.forma)
      this.scena.scena.add(this.io.modello.gruppo)
    }
    this.preparaCorsa()
    // si parte quando le auto ci sono tutte (di solito subito: si scaricano già dal menu), ma non oltre 6 secondi
    await Promise.race([Promise.allSettled(this.tutti.map((c) => caricaAuto(c.modello.forma))), new Promise((r) => setTimeout(r, 6000))])
    this.partendo = false
    if (this.caricando) return
    // nel menu (vetrina) gli avversari vengono nascosti: in gara devono tornare visibili
    for (const r of this.rivali) r.modello.gruppo.visible = true
    this.stato = 'via'
    this.scena.sfondoPanorama(false)
    this.attesa = 3.2
    this.audio.sospendi(false)
    this.fluidità.azzera()
    this.hud()
  }

  private azione(a: 'ricomincia' | 'vista' | 'pausa' | 'audio' | 'strada') {
    if (a === 'strada' && this.stato === 'corsa' && this.io.arrivo === null && this.dissolvenza === 0) this.dissolvenza = 1
    if (a === 'vista') { this.vista = this.vista === 'dietro' ? 'alto' : 'dietro'; memoria.scrivi('giro.vista', this.vista) }
    if (a === 'audio') { this.audio.alterna(); this.aggiornaPulsanti() }
    if (a === 'ricomincia' && this.stato !== 'menu') this.via()
    if (a === 'pausa') {
      if (this.stato === 'corsa' || this.stato === 'via') { this.statoPrimaPausa = this.stato; this.stato = 'pausa'; this.pausa() }
      else if (this.stato === 'pausa') this.riprendi()
    }
  }
  private riprendi() { this.stato = this.statoPrimaPausa; $('.pannello')?.remove(); this.audio.sospendi(false); this.fluidità.azzera() }

  // ---------------------------------------------------------------- ciclo
  private fotogramma() {
    const ora = performance.now()
    const dt = Math.min((ora - this.ultimoT) / 1000, 0.1)
    // il semaforo segue l'orologio vero anche quando i fotogrammi sono pochi (telefoni lenti, prove senza GPU)
    const dtVero = Math.min((ora - this.ultimoT) / 1000, 0.5)
    this.ultimoT = ora
    // in pausa la scena è ferma: basta averla disegnata una volta
    if (this.stato === 'pausa' && this.pausaDisegnata) return
    if (this.landing && !this.landing.inVista()) return

    if (this.stato === 'via') {
      const prima = Math.ceil(this.attesa)
      this.attesa -= dtVero
      const dopo = Math.ceil(this.attesa)
      if (dopo !== prima && dopo >= 1 && dopo <= 3) { this.audio.semaforo(false); this.semaforo(4 - dopo) }
      if (this.attesa <= 0) { this.audio.semaforo(true); this.semaforo(4); this.stato = 'corsa' }
    }

    const inCorsa = this.stato === 'corsa' || this.stato === 'arrivo'
    if (this.stato !== 'pausa') {
      this.io.cmd = this.ingressi.leggi(dt)
      // gas automatico (impostazioni): si sterza soltanto, il freno toglie il gas
      if (this.gasAuto && this.stato === 'corsa') this.io.cmd = { ...this.io.cmd, gas: this.io.cmd.freno > 0 ? 0 : 1 }
      this.accumulo += dt
      while (this.accumulo >= PASSO) {
        this.accumulo -= PASSO
        for (const c of this.tutti) this.copiaPrec(c)
        if (inCorsa) this.passo()
      }
    }
    const α = inCorsa ? this.accumulo / PASSO : 1
    this.disegnaTutte(α)
    this.disegnaFantasma(α)
    this.scossa = Math.max(0, this.scossa - dt * 2.5)
    this.posaCamera(dt)
    this.scena.particelle.aggiorna(this.stato === 'pausa' ? 0 : dt)
    this.scena.aggiorna(this.stato === 'pausa' ? 0 : dt)
    this.scena.gente?.aggiorna(dt, this.camera.position.x, this.camera.position.z)
    if (!this.landing) this.suoni(dt)
    if (inCorsa || this.stato === 'via') this.aggiornaHud(this.audio.marcia, dt)
    this.meteo.aggiorna(this.stato === 'pausa' ? 0 : dt, this.camera, this.tutti.map((c) => ({ auto: c.auto, modello: c.modello, mio: c === this.io })), this.vista, this.stato !== 'menu')
    if (this.q.nome === 'media' && this.renderer.shadowMap.enabled) this.renderer.shadowMap.needsUpdate = (this.contaFotogrammi++ & 1) === 0
    this.effetti.disegna(dt)
    this.pausaDisegnata = this.stato === 'pausa'
    // qualità automatica: se in corsa si resta sotto i 45 fotogrammi al secondo, un gradino in meno
    if (!QUALITÀ_DATA && (this.stato === 'corsa' || this.stato === 'via') && this.fluidità.campiona(dt)) {
      const r = this.effetti.alleggerisci() ?? this.senzaOmbre()
      if (r) console.info('Qualità automatica:', r)
    }
  }

  /** Motori, gomme e vento: il cambio automatico dell'audio dà anche la marcia del cruscotto. */
  private suoni(dt: number) {
    const a = this.auto, [wx, wz] = a.velMondo(), corre = this.stato === 'corsa'
    const cmd = this.io.cmd
    const pietra = !!this.pista.dati.fondo?.some(([s0, s1]) => a.pos.s >= s0 && a.pos.s <= s1)
    const rivale = (c: Concorrente) => {
      const [rx, rz] = c.auto.velMondo()
      return { x: c.auto.x, z: c.auto.z, wx: rx, wz: rz, vx: c.auto.vx, gas: c.cmd.gas, freno: c.cmd.freno,
        slittamento: c.auto.slittamento, forma: c.forma }
    }
    this.audio.aggiorna(dt, {
      stato: this.stato,
      io: { x: a.x, z: a.z, wx, wz, vx: a.vx, gas: corre || this.stato === 'via' ? cmd.gas : 0, freno: corre ? cmd.freno : 0.5,
        slittamento: this.stato === 'via' ? 0 : a.slittamento, forma: this.forma, pietra },
      avanti: [this.camGuarda.x - this.camPos.x, this.camGuarda.z - this.camPos.z],
      rivali: this.rivali.map(rivale),
      vista: this.vista,
      strada: { dati: this.pista.dati, i: a.pos.i, d: a.pos.d },
    })
  }

  /** Dopo il traguardo: chi arriva prima va più in fondo, uno di qua e uno di là, sotto il podio. */
  private parcheggia(c: Concorrente): Comandi {
    const a = c.auto, n = c.posto, s = this.pista.fine - 3.4 - n * 5.6, manca = s - a.pos.s
    if (manca < 0.5 || (a.vx < 0.7 && manca < 3)) return a.vx > 0.7 ? { sterzo: 0, gas: 0, freno: 1, frenoAMano: false } : { sterzo: 0, gas: 0, freno: 0, frenoAMano: false }
    const q = this.pista.a(a.pos.s + 4 + a.vx * 0.35), d = (n % 2 ? 1 : -1) * Math.max(0, q.w / 2 - 1.65)
    const err = angolo(Math.atan2(q.x - q.tz * d - a.x, q.z + q.tx * d - a.z) - a.θ)
    const vMax = Math.min(14, Math.sqrt(2 * 5.5 * Math.max(0, manca - 0.4)))
    return { sterzo: Math.max(-1, Math.min(1, -err * 2.4 + a.r * 0.25)), gas: a.vx < vMax - 0.6 ? 0.45 : 0, freno: a.vx > 0.7 && a.vx > vMax ? Math.min(1, (a.vx - vMax) / 2) : 0, frenoAMano: false }
  }

  private copiaPrec(c: Concorrente) { const a = c.auto; c.prec = { x: a.x, y: a.y, z: a.z, θ: a.θ } }

  private passo() {
    const tutte = this.tutti.map((c) => c.auto)
    const giàArrivato = this.io.arrivo !== null
    const t = this.passi * PASSO

    // la gara resta combattuta: chi è molto dietro spinge un po' di più, chi è molto avanti rallenta
    for (const r of this.rivali) {
      if (!r.pilota) continue
      r.pilota.elastico = giàArrivato ? 1 : elastico(r.auto.pos.s - this.auto.pos.s, this.livello)
    }

    for (const c of this.tutti) {
      const arrivata = c.arrivo !== null
      let cmd: Comandi
      if (arrivata) cmd = this.parcheggia(c)
      else if (c.pilota) cmd = c.pilota.guida(this.pista, tutte, PASSO)
      else cmd = this.assistenza.guida(c.cmd, c.auto, this.pista, PASSO, tutte)
      if (c.pilota) c.cmd = cmd
      const sPrima = c.auto.pos.s
      c.auto.passo(cmd, this.pista)
      vivi(c.modello, c.auto, PASSO) // polvere, bozzi e molleggio
      if (c.auto.urto) this.colpo(c.auto.urto, c === this.io)
      if (c === this.io) this.controllaPorte(sPrima)
      if (!arrivata && c.auto.pos.s >= this.pista.traguardo) {
        c.arrivo = t; c.posto = this.tutti.filter((x) => x.arrivo !== null).length - 1
        if (c === this.io) this.arrivo()
      }
    }
    for (const u of urtiTraAuto(tutte)) {
      const vicino = Math.hypot(u.x - this.auto.x, u.z - this.auto.z) < 3
      this.colpo({ ...u }, vicino)
    }
    for (const a of tutte) a.pos = this.pista.trova(a.x, a.z, a.pos.i)

    // ritorno in strada: fermi, incastrati o al contrario per un po' → dissolvenza e si riparte in strada
    if (!giàArrivato && this.dissolvenza === 0 && this.ritorno.controlla(this.auto, PASSO, this.io.cmd.gas > 0 || this.io.cmd.freno > 0)) this.dissolvenza = 1
    if (this.dissolvenza > 0) {
      const prima = this.dissolvenza
      this.dissolvenza = Math.max(0, this.dissolvenza - PASSO / 0.7)
      if (prima > 0.5 && this.dissolvenza <= 0.5) {
        this.ritorno.rimetti(this.auto, this.pista)
        this.assistenza.azzera(this.auto)
        this.scena.staccaSegni()
        this.copiaPrec(this.io)
      }
    }

    if (!giàArrivato) {
      this.passi++
      if (this.modo === 'crono') this.registratore.registra(this.auto.x, this.auto.y, this.auto.z, this.auto.θ)
    }

    // segni delle gomme posteriori, fumo delle gomme e dello scarico, per tutte le auto
    this.tutti.forEach((c, n) => {
      const a = c.auto, s = Math.sin(a.θ), co = Math.cos(a.θ), m = c.modello
      for (const [k, lato] of [[0, -1], [1, 1]] as const) {
        const x = a.x + s * m.dietro.z + co * m.dietro.x * lato, z = a.z + co * m.dietro.z - s * m.dietro.x * lato
        if (a.slittamento > 0.3) {
          this.scena.segno(x, a.y, z, n * 2 + k, a.slittamento)
          if (Math.random() < a.slittamento * 0.5) {
            // sul porfido più polvere che fumo
            if (this.pista.dati.fondo?.some(([s0, s1]) => a.pos.s >= s0 && a.pos.s <= s1)) this.scena.particelle.polvere(x, a.y, z, a.slittamento)
            else this.scena.particelle.fumo(x, a.y, z, a.slittamento)
          }
        } else this.scena.segno(x, a.y, z, n * 2 + k, 0)
      }
      // sbuffo dallo scarico quando si dà gas da fermi o a bassa velocità
      const gas = c.cmd.gas
      if (gas > 0.5 && a.vx < 14 && Math.random() < 0.35 * gas * (1 - a.vx / 14)) {
        const e = m.scarico
        this.scena.particelle.scarico(a.x + s * e.z + co * e.x, a.y + e.y, a.z + co * e.z - s * e.x, -s * 1.2, -co * 1.2)
      }
    })
  }

  private colpo(u: Urto, mio: boolean) {
    this.scena.particelle.scintille(u.x, this.auto.y, u.z, u.forza)
    const dist = Math.hypot(u.x - this.auto.x, u.z - this.auto.z)
    if (mio) {
      this.ultimoUrto = this.passi * PASSO
      this.scossa = Math.max(this.scossa, u.forza * (document.documentElement.classList.contains('meno-movimento') ? 0.25 : 1))
      this.ingressi.vibra(u.forza)
    }
    if (dist < 40) this.audio.urto(u.forza * (mio ? 1 : 0.5))
  }

  private controllaPorte(sPrima: number) {
    if (this.io.arrivo !== null) return
    const a = this.auto, porte = this.pista.dati.porte, t = this.passi * PASSO
    while (this.prossimaPorta < this.scena.porte.length && a.pos.s >= this.scena.porte[this.prossimaPorta].s && sPrima < this.scena.porte[this.prossimaPorta].s + 5) {
      const p = porte[this.prossimaPorta]
      const pulita = t - this.ultimoUrto > 2.5
      if (pulita && this.modo === 'crono') this.bonus += BONUS_PORTA
      this.porteFatte.push({ nome: p.nome, pulita })
      this.audio.campanella()
      this.cartiglio(p.nome, p.riga, pulita)
      this.prossimaPorta++
    }
  }

  /** Classifica in questo momento: prima chi è arrivato (per tempo), poi chi è più avanti. */
  private classifica() {
    return [...this.tutti].sort((a, b) => {
      if (a.arrivo !== null && b.arrivo !== null) return a.arrivo - b.arrivo
      if (a.arrivo !== null) return -1
      if (b.arrivo !== null) return 1
      return b.auto.pos.s - a.auto.pos.s
    })
  }

  // ---------------------------------------------------------------- disegno
  private disegnaTutte(α: number) {
    for (const c of this.tutti) {
      const a = c.auto, m = c.modello, p = c.prec
      const dθ = angolo(a.θ - p.θ)
      m.gruppo.position.set(p.x + (a.x - p.x) * α, p.y + (a.y - p.y) * α, p.z + (a.z - p.z) * α)
      m.gruppo.rotation.order = 'YXZ'
      // beccheggio con la pendenza, rollio in curva, affondata in frenata
      const lungo = Math.sin(a.θ) * a.pos.tx + Math.cos(a.θ) * a.pos.tz
      m.gruppo.rotation.set(-Math.atan(a.pos.pendenza * lungo), p.θ + dθ * α, 0)
      m.scocca.rotation.z = THREE.MathUtils.clamp(a.ay * 0.012, -0.07, 0.07)
      m.scocca.rotation.x = THREE.MathUtils.clamp(-a.ax * 0.006, -0.04, 0.04)
      for (const r of m.ruote) r.rotation.x = a.giriRuote
      for (const f of m.anteriori) f.rotation.y = a.sterzo
      // luci: stop in frenata, retromarcia, frecce lampeggianti (quattro frecce dopo l'arrivo)
      const indietro = a.vx < -0.3
      m.stop.emissiveIntensity = c.cmd.freno > 0 && !indietro ? 3.2 : 0.35
      m.retro.emissiveIntensity = indietro ? 2.2 : 0
      const lampo = Math.floor(performance.now() / 380) % 2 === 0
      const quattro = c.arrivo !== null
      const sx = quattro || (a.velocità < 9 && c.cmd.sterzo < -0.45), dx = quattro || (a.velocità < 9 && c.cmd.sterzo > 0.45)
      m.frecce[0].emissiveIntensity = sx && lampo ? 2.6 : 0
      m.frecce[1].emissiveIntensity = dx && lampo ? 2.6 : 0
    }
    const g = this.io.modello.gruppo.position
    this.scena.seguiOmbra(g.x, g.y, g.z)
  }

  private disegnaFantasma(α: number) {
    if (!this.fantasma || !this.recFantasma) return
    const f = this.stato === 'corsa' ? posaFantasma(this.recFantasma, this.passi + α) : null
    this.fantasma.gruppo.visible = !!f
    if (f) { this.fantasma.gruppo.position.set(f.x, f.y, f.z); this.fantasma.gruppo.rotation.y = f.θ }
  }

  /** Menu: camera un po' alta e stretta intorno all'auto ferma sulla partenza, come in una vetrina.
   *  L'auto finisce al centro di `.vetrina` (spostando il centro dell'immagine) e grande quanto il riquadro. */
  /** Apre la pagina di presentazione sopra il gioco (che intanto si carica o resta fermo nel menu). */
  presenta() {
    this.ui.inert = true
    this.volo = 0
    this.landing = apriLanding((id) => {
      this.landing?.chiudi()
      this.landing = null
      this.ui.inert = false
      this.audio.sospendi(false)
      // scelta un'altra tappa mentre la prima si sta ancora caricando: si aspetta e poi si cambia
      const cambia = () => { if (id && this.pista && id !== this.pista.dati.id) void this.avvia(id) }
      if (this.caricando) { void this.pronto.then(cambia); return }
      this.applicaMeteo()
      this.camDist = 0; this.orbita = 0
      cambia()
    })
    if (this.pista) { this.audio.sospendi(true); this.applicaMeteo() }
  }

  /** Sfondo della presentazione: riprese in volo lungo la tappa, una dopo l'altra, con uno stacco sulla foto. */
  private cameraVolo(dt: number) {
    if (this.camera.view?.enabled) this.camera.clearViewOffset()
    const RIPRESE = [[0.3, 13, 9, 34], [0.02, 3.4, 13, 24], [0.62, 26, 11, 60]], DURATA = 11 // punto della tappa, altezza, metri al secondo, quanto guarda avanti
    const fermo = menoMovimento(), t0 = this.volo
    if (!fermo) this.volo += dt
    const n = Math.floor(this.volo / DURATA), t = this.volo - n * DURATA, [f, alto, vel, avanti] = RIPRESE[n % RIPRESE.length]
    const s = f * this.pista.traguardo + t * vel, a = this.pista.a(s), b = this.pista.a(s + avanti * 0.5), c = this.pista.a(s + avanti)
    // il punto di vista taglia le curve: media fra qui e poco più avanti, ammorbidita nel tempo
    const pos = new THREE.Vector3(a.x * 0.8 + b.x * 0.2, a.y + alto, a.z * 0.8 + b.z * 0.2), guarda = new THREE.Vector3((b.x + c.x) / 2, (b.y + c.y) / 2 + alto * 0.35 + 1, (b.z + c.z) / 2)
    const k = t0 === 0 || Math.floor(t0 / DURATA) !== n ? 1 : 1 - Math.exp(-dt * 1.6)
    this.camPos.lerp(pos, k); this.camGuarda.lerp(guarda, k)
    this.camera.position.copy(this.camPos); this.camera.lookAt(this.camGuarda)
    const fov = this.camera.aspect < 1 ? 70 : 52
    if (this.camera.fov !== fov) { this.camera.fov = fov; this.camera.updateProjectionMatrix() }
    for (const r of this.rivali) r.modello.gruppo.visible = true
    this.landing?.copri(Math.max(0, 1 - t / 0.7, fermo ? 0 : 1 - (DURATA - t) / 0.7))
  }

  private cameraVetrina(dt: number) {
    const g = this.io.modello.gruppo, a = g.position, θa = g.rotation.y
    for (const r of this.rivali) r.modello.gruppo.visible = false
    if (this.misureAuto.gruppo !== g) {
      const m = this.io.modello.misure
      this.misureAuto = { gruppo: g, largo: Math.hypot(m.W, m.L), alto: m.H }
    }
    const W = innerWidth, H = innerHeight
    const r = this.vetrina?.isConnected ? this.vetrina.getBoundingClientRect() : null
    const rw = r && r.width > 40 ? r.width : W * 0.5, rh = r && r.height > 40 ? r.height : H * 0.5
    // un po' sotto il centro del riquadro: l'auto «posa» sulla strada e sopra resta aria
    const cx = r && r.width > 40 ? r.left + r.width / 2 : W / 2, cy = r && r.height > 40 ? r.top + r.height * 0.52 : H / 2
    const fov = 40, tan = Math.tan(THREE.MathUtils.degToRad(fov / 2))
    // distanza perché l'auto (vista da ogni lato) riempia quasi tutto il riquadro
    // (in larghezza lascia posto alle frecce ◀ ▶; in altezza conta anche il cofano visto dall'alto)
    const el = THREE.MathUtils.degToRad(17)
    const dLargo = this.misureAuto.largo / (2 * tan * this.camera.aspect * (rw / W) * 0.95)
    const dAlto = (this.misureAuto.alto * Math.cos(el) + this.misureAuto.largo * Math.sin(el) * 0.6) / (2 * tan * (rh / H) * 0.9)
    const d = THREE.MathUtils.clamp(Math.max(dLargo, dAlto), 6, 60)
    const fermo = menoMovimento()
    if (!this.camDist) this.camDist = fermo ? d : d * 1.9
    this.camDist += (d - this.camDist) * (1 - Math.exp(-dt * 2.2))
    // un'oscillazione lenta fra il muso e il fianco, dal lato del centro della strada (da dietro le transenne
    // si vedrebbero i teli a rovescio); trascinando la vetrina si gira dove si vuole
    if (!fermo) this.tempoVetrina += dt
    const verso = this.auto.pos.d >= 0 ? 1 : -1 // la camera sta dal lato del centro della strada
    const φ = θa + verso * (0.32 + Math.sin(this.tempoVetrina * 0.16) * 0.17) + this.orbita
    const dist = this.camDist
    const pos = new THREE.Vector3(a.x + Math.sin(φ) * dist * Math.cos(el), a.y + 0.55 + dist * Math.sin(el), a.z + Math.cos(φ) * dist * Math.cos(el))
    pos.y = Math.max(pos.y, this.pista.quotaTerreno(pos.x, pos.z) + 1)
    this.camera.position.copy(pos)
    this.camera.lookAt(a.x, a.y + 0.55, a.z)
    this.camera.setViewOffset(W, H, W / 2 - cx, H / 2 - cy, W, H)
    if (this.camera.fov !== fov) { this.camera.fov = fov; this.camera.updateProjectionMatrix() }
  }

  /** Da dietro, la camera non scavalca le transenne: in curva si vedrebbe l'auto attraverso i teli. */
  private dentroStrada(v: THREE.Vector3) {
    const q = this.pista.trova(v.x, v.z, this.auto.pos.i), fuori = Math.abs(q.d) - (q.larghezza / 2 - 0.3)
    if (fuori <= 0 || q.s <= 0.5) return
    const l = Math.sign(q.d)
    v.x += q.tz * l * fuori; v.z -= q.tx * l * fuori
  }

  private cameraArrivo(dt: number) {
    this.scena.particelle.auto.value = 0
    const a = this.io.modello.gruppo.position, p = this.auto.pos
    this.orbita += dt
    const q = this.pista.a(Math.min(this.pista.lunghezza - 2.2, p.s + 6.6)), lato = p.d > 0 ? 1 : -1
    // dal lato della propria fila: l'auto parcheggiata davanti sta dall'altra parte
    const d = lato * (q.w / 2 - 0.6) * (0.72 + 0.28 * Math.cos(this.orbita * 0.25))
    const pos = new THREE.Vector3(q.x - q.tz * d, q.y + 1.9 + Math.sin(this.orbita * 0.1) * 0.5, q.z + q.tx * d)
    // il primo secondo si resta dietro a vedere il passaggio sulla linea, poi si taglia davanti
    if (this.orbita > 1.1) {
      if (!this.camTaglio) { this.camTaglio = true; this.camPos.copy(pos) }
      this.camPos.lerp(pos, 1 - Math.exp(-dt * 3))
    }
    this.camGuarda.lerp(new THREE.Vector3(a.x, a.y + 0.9, a.z), this.orbita > 1.1 && this.orbita < 1.2 ? 1 : 1 - Math.exp(-dt * 8))
    this.camera.position.copy(this.camPos)
    this.camera.lookAt(this.camGuarda)
    // il pannello sta a sinistra (sugli schermi larghi) o in basso: l'auto si centra nello spazio che resta
    if (this.orbita > 1.1) {
      const W = innerWidth, H = innerHeight
      if (W > 1000) this.camera.setViewOffset(W, H, -W * 0.19, 0, W, H)
      else if (W < H) this.camera.setViewOffset(W, H, 0, H * 0.3, W, H)
    }
    const fov = this.camera.aspect < 1 ? 66 : 46
    if (Math.abs(this.camera.fov - fov) > 0.05) { this.camera.fov = this.orbita > 1.1 ? fov : this.camera.fov; this.camera.updateProjectionMatrix() }
  }

  private posaCamera(dt: number, subito = false) {
    const a = this.io.modello.gruppo.position
    const θa = this.io.modello.gruppo.rotation.y
    // nel menu: l'auto in vetrina, inquadrata nel riquadro vuoto del menu, con la camera che le gira intorno piano
    if (this.landing) { this.cameraVolo(dt); return }
    if (this.stato === 'menu') { this.cameraVetrina(dt); return }
    if (this.camera.view?.enabled) this.camera.clearViewOffset()
    // dopo il traguardo: ripresa bassa da davanti, con l'auto che arriva e la struttura alle spalle
    if (this.stato === 'arrivo') { this.cameraArrivo(dt); return }
    // segue la direzione dell'auto con calma (e quella del movimento quando derapa)
    const v = this.auto.velocità
    let dirMoto = θa
    if (v > 3 && this.auto.vx > 0) { const [wx, wz] = this.auto.velMondo(); dirMoto = Math.atan2(wx, wz) }
    const alto = this.vista === 'alto'
    // anticipa la curva: guarda anche dove va la strada più avanti (solo se si va nel verso giusto)
    const s0 = this.auto.pos.s
    const q = this.pista.a(s0 + (alto ? 10 + v * 0.8 : 7 + v * 0.5))
    const versoStrada = angolo(Math.atan2(q.x - a.x, q.z - a.z) - θa)
    const strada = Math.abs(versoStrada) < 1.2 ? versoStrada : 0
    const obiettivo = θa + angolo(dirMoto - θa) * 0.5 + strada * (alto ? 0.55 : 0.3)
    this.camθ += angolo(obiettivo - this.camθ) * (subito ? 1 : 1 - Math.exp(-dt * (alto ? 1.8 : 3.2)))
    const fx = Math.sin(this.camθ), fz = Math.cos(this.camθ)
    // tratti stretti e tortuosi davanti: dall'alto la camera sale un poco per far vedere la curva intera
    let kMax = 0
    for (let d = 0; d <= 50; d += 10) kMax = Math.max(kMax, this.pista.curvatura(s0 + d))
    const voluto = THREE.MathUtils.clamp((kMax - 0.02) / 0.07, 0, 1)
    this.camStretto += (voluto - this.camStretto) * (subito ? 1 : 1 - Math.exp(-dt * 1.2))
    // dall'alto: quasi a picco, come guardare le macchinine sul tavolo; un po' più in alto quando si va forte
    const dist = alto ? 7 + v * 0.12 : 6.4 + v * 0.03
    const alt = alto ? 24 + v * 0.35 + this.camStretto * 7 : 2.3
    const pos = new THREE.Vector3(a.x - fx * dist, a.y + alt, a.z - fz * dist)
    if (!alto) this.dentroStrada(pos)
    const minY = this.pista.quotaTerreno(pos.x, pos.z) + 1.2
    if (pos.y < minY) pos.y = minY
    const avanti = alto ? 4 + v * 0.35 : 4
    // il punto guardato sta a metà fra il muso dell'auto e la strada che arriva
    const guarda = new THREE.Vector3(a.x + fx * avanti, a.y + (alto ? 0 : 1.1), a.z + fz * avanti)
    if (alto && Math.abs(versoStrada) < 1.2) {
      const r = this.pista.a(s0 + avanti)
      guarda.x += (r.x - guarda.x) * 0.4; guarda.z += (r.z - guarda.z) * 0.4
    }
    if (subito) { this.camPos.copy(pos); this.camGuarda.copy(guarda) }
    else { this.camPos.lerp(pos, 1 - Math.exp(-dt * (alto ? 5 : 7))); this.camGuarda.lerp(guarda, 1 - Math.exp(-dt * (alto ? 6 : 10))) }
    if (!alto) this.dentroStrada(this.camPos)
    this.scena.particelle.auto.value = this.camPos.distanceTo(a)
    this.camera.position.copy(this.camPos)
    // un tremolio leggero quando si va forte (sul pavé e sui rattoppi), più la scossa degli urti
    const tremolio = this.stato === 'corsa' && !document.documentElement.classList.contains('meno-movimento') ? Math.max(0, v - 16) * 0.0022 : 0
    if (this.scossa > 0 || tremolio > 0) {
      const s = this.scossa * this.scossa * (alto ? 0.8 : 0.35) + tremolio * (alto ? 1.5 : 1)
      this.camera.position.x += (Math.random() - 0.5) * s
      this.camera.position.y += (Math.random() - 0.5) * s
      this.camera.position.z += (Math.random() - 0.5) * s
    }
    this.camera.lookAt(this.camGuarda)
    let fov = (alto ? 42 : 60) + Math.min(alto ? 6 : 14, v * 0.32)
    // schermo in verticale: il campo orizzontale sarebbe stretto, lo allargo (con un tetto) per vedere la strada ai lati
    if (this.camera.aspect < 1) fov = Math.min(alto ? 66 : 82, fov / Math.sqrt(this.camera.aspect))
    if (Math.abs(this.camera.fov - fov) > 0.05) { this.camera.fov += (fov - this.camera.fov) * Math.min(1, dt * 3); this.camera.updateProjectionMatrix() }
  }

  // ---------------------------------------------------------------- interfaccia
  private menu() {
    this.stato = 'menu'
    this.scena.sfondoPanorama(false)
    const d = this.pista.dati
    this.camDist = 0; this.orbita = 0
    this.vetrina = disegnaMenu(this.ui, {
      indice: this.indice, tappa: d, modo: this.modo, forma: this.forma, colore: this.colore,
      record: this.recFantasma ? tempoTesto(this.recFantasma.tempo) : '—',
      vittorie: Number(memoria.leggi(`giro.vittorie.${d.id}`) || 0),
      meteo: { html: menuMeteo(this.sceltaMeteo), collega: (r) => collegaMenuMeteo(r, (s) => { this.sceltaMeteo = s; this.condizione = risolviMeteo(s); this.applicaMeteo() }) },
    }, {
      tappa: (id) => void this.avvia(id),
      modo: (m) => { this.modo = m; memoria.scrivi('giro.modo', m); this.preparaCorsa() },
      forma: (f) => {
        this.forma = f
        memoria.scrivi('giro.forma', f)
        this.io.auto = this.autoGiocatore(f)
        this.io.forma = f
        // l'auto di prima resta in vetrina finché la nuova non è arrivata (e solo se è ancora quella scelta)
        const cambia = () => {
          if (this.forma !== f || this.stato !== 'menu' || this.io.modello.forma === f) return
          congeda(this.io.modello)
          this.io.modello = creaAuto(this.io.colore, 7, false, f)
          this.scena.scena.add(this.io.modello.gruppo)
          this.preparaCorsa()
        }
        void caricaAuto(f).then(cambia, cambia)
      },
      colore: (c) => {
        this.colore = c
        memoria.scrivi('giro.colore', c)
        this.io.colore = COLORI_AUTO[c]
        this.io.modello.carrozzeria.color.set(this.io.colore)
        this.preparaCorsa()
      },
      parti: () => void this.via(),
      impostazioni: () => apriImpostazioni(this.ui, this.ingressi),
      info: () => apriInfo(this.ui),
      presentazione: () => this.presenta(),
      gira: (dθ) => { this.orbita -= dθ },
    })
  }

  private hud() {
    const d = this.pista.dati
    const telefono = matchMedia('(pointer: coarse)').matches
    this.ui.innerHTML = `
      <div class="hud" style="--rione:${d.colore};--su:${suColore(d.colore)}">
        <div class="cronometro"><div class="tempo">0:00,00</div><div class="confronto"></div></div>
        <div class="sinistra-alto">
          <div class="percorso"><div class="linea"></div>${d.porte.map((p) => `<i class="tacca" style="left:${(this.pista.sPorta(p) / this.pista.traguardo) * 100}%"></i>`).join('')}
            ${this.rivali.map((r, i) => `<b class="rivale" data-i="${i}" style="background:${r.colore}"></b>`).join('')}<b class="io"></b><b class="ombra"></b></div>
          ${this.modo === 'gara' ? `<div class="posizione"><b>4°</b><small>su ${this.tutti.length}</small></div><ol class="classifica"></ol>` : ''}
        </div>
        <div class="tachimetro"><span class="marcia">1</span><span class="kmh">0</span><small>km/h</small><i class="spia-frena" title="Frenata automatica">curva</i></div>
        <div class="dissolvenza"></div>
        <div class="pulsanti">
          <button data-a="strada" aria-label="Torna in strada" title="Torna in strada">↺</button>
          <button data-a="vista" aria-label="Cambia vista"><svg viewBox="0 0 24 24"><path d="M3 7h11v10H3zM16 11l5-3v8l-5-3z"/></svg></button>
          <button data-a="audio" aria-label="Audio">${ICONA_AUDIO[0]}</button>
          ${schermoInteroPossibile() ? '<button data-s="schermo" aria-label="Schermo intero">⛶</button>' : ''}
          <button data-a="pausa" aria-label="Pausa">❚❚</button>
        </div>
        <div class="gira" aria-hidden="true">↻ Gira il telefono: si vede più strada</div>
        <div class="targa-via"></div>
        <div class="cartigli"></div>
        <div class="semaforo"><i></i><i></i><i></i></div>
      </div>`
    this.ui.querySelectorAll<HTMLButtonElement>('.pulsanti button[data-a]').forEach((b) =>
      b.addEventListener('click', () => this.azione(b.dataset.a as 'vista')))
    $('[data-s="schermo"]', this.ui)?.addEventListener('click', () => void alternaSchermoIntero())
    this.aggiornaPulsanti()
    const q = (sel: string) => this.ui.querySelector<HTMLElement>(sel)
    this.hudEl = { tempo: q('.tempo'), kmh: q('.kmh'), marcia: q('.marcia'), spia: q('.spia-frena'), io: q('.percorso .io'), pos: q('.posizione b'),
      classifica: q('.classifica'), ombra: q('.percorso .ombra'), confronto: q('.confronto'), dissolvenza: q('.dissolvenza') }
    this.hudScritto.clear(); this.hudAttesa = 0
    if (telefono) this.ingressi.creaTouch($('.hud', this.ui), this.gasAuto)
    this.ingressi.guida($('.hud', this.ui))
  }

  private aggiornaPulsanti() {
    const b = $('[data-a="audio"]', this.ui)
    if (b) b.innerHTML = ICONA_AUDIO[this.audio.muto ? 1 : 0]
  }

  private semaforo(n: number) {
    const s = $('.semaforo', this.ui)
    if (!s) return
    s.classList.add('acceso')
    s.querySelectorAll('i').forEach((l, i) => l.className = n >= 4 ? 'verde' : i < n ? 'rosso' : '')
    if (n >= 4) setTimeout(() => s.classList.remove('acceso'), 900)
  }

  /** Ultimi valori scritti nell'HUD: il DOM si tocca solo quando cambiano, e al più 15 volte al secondo. */
  private hudScritto = new Map<string, string>()
  private hudAttesa = 0
  private hudEl: Record<string, HTMLElement | null> = {}

  private scriviHud(chiave: string, el: HTMLElement | null, valore: string, come: 'testo' | 'left' | 'opacità' | 'html' = 'testo') {
    if (!el || this.hudScritto.get(chiave) === valore) return
    this.hudScritto.set(chiave, valore)
    if (come === 'testo') el.textContent = valore
    else if (come === 'left') el.style.left = valore
    else if (come === 'opacità') el.style.opacity = valore
    else el.innerHTML = valore
  }

  private aggiornaHud(marcia: number, dt: number) {
    // la dissolvenza del ritorno in strada va seguita a ogni fotogramma
    if (this.hudEl.dissolvenza?.isConnected) this.scriviHud('diss', this.hudEl.dissolvenza, (1 - Math.abs(this.dissolvenza * 2 - 1)).toFixed(2), 'opacità')
    this.hudAttesa -= dt
    if (this.hudAttesa > 0) return
    this.hudAttesa = 1 / 15
    const tempo = this.hudEl.tempo
    if (!tempo?.isConnected) return
    const L = this.pista.traguardo
    const t = (this.io.arrivo ?? this.passi * PASSO) - this.bonus
    this.scriviHud('tempo', tempo, tempoTesto(Math.max(0, t)))
    if (this.auto.pos.s > L - 220) this.scena.arrivo.cronometro(tempoTesto(Math.max(0, t)))
    this.scriviHud('kmh', this.hudEl.kmh, String(Math.round(Math.abs(this.auto.vx) * 3.6)))
    this.scriviHud('marcia', this.hudEl.marcia, this.auto.vx < -0.5 ? 'R' : String(marcia))
    this.hudEl.spia?.classList.toggle('accesa', this.assistenza.frena)
    const perc = (s: number) => `${(Math.min(1, s / L) * 100).toFixed(1)}%`
    this.scriviHud('io', this.hudEl.io, perc(this.auto.pos.s), 'left')
    this.rivali.forEach((r, i) => this.scriviHud(`r${i}`, this.ui.querySelector<HTMLElement>(`.rivale[data-i="${i}"]`), perc(r.auto.pos.s), 'left'))
    if (this.modo === 'gara') {
      const cl = this.classifica()
      this.scriviHud('pos', this.hudEl.pos, `${cl.indexOf(this.io) + 1}°`)
      this.scriviHud('cl', this.hudEl.classifica, cl.map((c) => `<li class="${c === this.io ? 'tu' : ''}"><i style="background:${c.colore}"></i>${esc(c.nome)}</li>`).join(''), 'html')
    }
    // la targa della via in cui si corre, come quelle sui muri delle case
    const via = this.stato === 'corsa' ? viaA(this.diario, this.auto.pos.s)?.nome ?? null : null
    if (via && via !== this.viaMostrata) {
      this.viaMostrata = via
      const t = $('.targa-via', this.ui)
      t.textContent = via
      t.classList.remove('vista'); void t.offsetWidth; t.classList.add('vista')
    }
    const om = this.hudEl.ombra, conf = this.hudEl.confronto
    if (this.recFantasma && this.modo === 'crono' && this.stato === 'corsa') {
      const f = posaFantasma(this.recFantasma, this.passi)
      if (f && om && conf) {
        const pf = this.pista.trova(f.x, f.z)
        this.scriviHud('om', om, perc(pf.s), 'left'); om.style.display = 'block'
        const sec = (pf.s - this.auto.pos.s) / Math.max(8, this.auto.velocità)
        this.scriviHud('conf', conf, `${sec > 0 ? '+' : '−'}${virgola(Math.abs(sec))} sul record`)
        conf.className = `confronto ${sec > 0 ? 'dietro' : 'avanti'}`
      }
    } else if (om && conf) { om.style.display = 'none'; if (this.modo === 'gara') this.scriviHud('conf', conf, '') }
  }

  private cartiglio(nome: string, riga: string, pulita: boolean) {
    const box = $('.cartigli', this.ui)
    if (!box) return
    const el = document.createElement('div')
    el.className = 'cartiglio'
    el.innerHTML = `<small>${esc(this.pista.dati.nome)} · luogo ${this.porteFatte.length} di ${this.pista.dati.porte.length}</small><b>${esc(nome)}</b>${riga ? `<p>${esc(riga)}</p>` : ''}
      ${pulita && this.modo === 'crono' ? `<span class="bonus">porta pulita −${virgola(BONUS_PORTA)} s</span>` : ''}`
    box.appendChild(el)
    setTimeout(() => el.classList.add('via'), 3200)
    setTimeout(() => el.remove(), 3800)
  }

  private arrivo() {
    this.stato = 'arrivo'
    this.orbita = 0; this.camTaglio = false
    this.audio.arrivo()
    const d = this.pista.dati
    const tempo = this.io.arrivo! - this.bonus
    let titolo = '', sotto = ''
    if (this.modo === 'crono') {
      const vecchio = this.recFantasma?.tempo
      const record = vecchio === undefined || tempo < vecchio
      if (record) { this.recFantasma = this.registratore.chiudi(tempo); salvaFantasma(d.id, this.recFantasma) }
      titolo = tempoTesto(tempo)
      sotto = record ? (vecchio === undefined ? 'Primo tempo registrato!' : `Nuovo record! (−${virgola(vecchio - tempo, 2)} s)`) : `Record: ${tempoTesto(vecchio!)}`
      sotto = `<div class="${record ? 'nuovo' : 'vecchio'}">${sotto}</div>`
    } else {
      const pos = this.classifica().indexOf(this.io) + 1
      if (pos === 1) memoria.scrivi(`giro.vittorie.${d.id}`, String(Number(memoria.leggi(`giro.vittorie.${d.id}`) || 0) + 1))
      titolo = pos === 1 ? 'Primo!' : `${pos}° posto`
      sotto = `<div class="${pos === 1 ? 'nuovo' : 'vecchio'}">${pos === 1 ? 'Hai vinto la tappa' : pos === 2 ? 'Per un soffio…' : 'La prossima volta va meglio'} · ${tempoTesto(tempo)}</div>
        <ol class="ordine"></ol>`
    }
    const album: string[] = JSON.parse(memoria.leggi('giro.album') || '[]')
    for (const p of this.porteFatte) if (!album.includes(`${d.id}:${p.nome}`)) album.push(`${d.id}:${p.nome}`)
    memoria.scrivi('giro.album', JSON.stringify(album))
    this.coriandoli(d.colore)

    const foto = this.diario.porte
    const vieConFoto = this.diario.vie.filter((v) => v.foto)
    setTimeout(() => {
      if (this.stato !== 'arrivo') return
      const el = document.createElement('div')
      el.className = 'pannello arrivo'
      el.style.setProperty('--rione', d.colore); el.style.setProperty('--su', suColore(d.colore))
      el.innerHTML = `
        <div class="soprattitolo">Arrivo · Tappa ${d.numero ?? ''} · ${esc(d.nome)}</div>
        <div class="grande">${titolo}</div>
        ${sotto}
        <div class="album">${d.porte.map((p) => {
          const f = this.porteFatte.find((x) => x.nome === p.nome)
          const conFoto = f && foto[p.nome]
          return `<${conFoto ? 'button' : 'div'} class="francobollo ${f ? 'preso' : ''} ${conFoto ? 'con-foto' : ''}" data-porta="${esc(p.nome)}"><b>${esc(p.nome)}</b><small>${f ? (f.pulita ? 'porta pulita ★' : 'raccolta') : 'mancata'}${conFoto ? '<em>📷 guarda la strada</em>' : ''}</small></${conFoto ? 'button' : 'div'}>`
        }).join('')}</div>
        ${Object.keys(foto).length ? '<p class="nota">Le cartoline raccolte aprono la foto vera del posto.</p>' : ''}
        ${vieConFoto.length ? `<div class="vie"><small>Le vie della tappa · guarda le strade vere</small>${vieConFoto.map((v, i) => `<button class="via" data-v="${i}">${esc(v.nome)}</button>`).join('')}</div>` : ''}
        ${this.bonus > 0 ? `<p class="nota">Bonus porte pulite: −${virgola(this.bonus)} s</p>` : ''}
        <div class="bottoni"><button class="riparti">Riparti (R)</button><button class="menu-b">Menu</button><button class="condividi">Condividi</button></div>`
      this.ui.appendChild(el)
      el.querySelectorAll<HTMLElement>('.con-foto').forEach((b) => b.addEventListener('click', () => {
        const p = d.porte.find((x) => x.nome === b.dataset.porta)!
        apriFoto(this.ui, p.nome, p.riga ?? '', foto[p.nome])
      }))
      el.querySelectorAll<HTMLElement>('.via').forEach((b) => b.addEventListener('click', () => {
        const v = vieConFoto[Number(b.dataset.v)]
        apriFoto(this.ui, v.nome, `${d.nome} · ${Math.round(v.s1 - v.s0)} m di gara`, v.foto as Foto)
      }))
      $('.riparti', el).addEventListener('click', () => void this.via())
      $('.menu-b', el).addEventListener('click', () => { this.preparaCorsa(); this.menu() })
      const cond = $<HTMLButtonElement>('.condividi', el)
      cond.addEventListener('click', async () => {
        const pos = this.classifica().indexOf(this.io) + 1
        const esito = await condividi(`Il Giro dei Rioni di Lecco · ${d.nome}: ${this.modo === 'crono' ? `${tempoTesto(tempo)} a cronometro` : `${pos}° posto in ${tempoTesto(tempo)}`}`)
        if (esito === 'copiato') cond.textContent = 'Copiato ✓'
      })
      // l'ordine d'arrivo si completa man mano che arrivano gli altri
      const ordine = $('.ordine', el)
      if (ordine) {
        const aggiorna = () => {
          if (!ordine.isConnected) return
          ordine.innerHTML = this.classifica().map((c) => `<li class="${c === this.io ? 'tu' : ''}"><i style="background:${c.colore}"></i>${esc(c.nome)}<span>${c.arrivo !== null ? tempoTesto(c.arrivo) : 'in corsa…'}</span></li>`).join('')
          setTimeout(aggiorna, 400)
        }
        aggiorna()
      }
    }, 1300)
  }

  private pausa() {
    const el = document.createElement('div')
    el.className = 'pannello'
    el.style.setProperty('--rione', this.pista.dati.colore); el.style.setProperty('--su', suColore(this.pista.dati.colore))
    el.innerHTML = `<div class="grande piccolo">Pausa</div>
      <div class="bottoni"><button class="continua">Continua</button><button class="riparti">Riparti</button><button class="menu-b">Menu</button></div>
      <button class="imposta-b">⚙ Impostazioni</button>`
    this.ui.appendChild(el)
    this.audio.sospendi(true)
    $('.imposta-b', el).addEventListener('click', () => apriImpostazioni(this.ui, this.ingressi))
    $('.continua', el).addEventListener('click', () => this.riprendi())
    $('.riparti', el).addEventListener('click', () => void this.via())
    $('.menu-b', el).addEventListener('click', () => { this.preparaCorsa(); this.menu() })
  }

  private coriandoli(colore: string) {
    const c = document.createElement('canvas')
    c.className = 'coriandoli'
    c.width = innerWidth; c.height = innerHeight
    this.ui.appendChild(c)
    const g = c.getContext('2d')!
    const colori = [colore, '#ffffff', '#0c0d10', colore]
    const pezzi = Array.from({ length: 160 }, () => ({
      x: Math.random() * c.width, y: -Math.random() * c.height * 0.5, v: 2 + Math.random() * 3,
      r: Math.random() * 6, dr: (Math.random() - 0.5) * 0.3, w: 6 + Math.random() * 6, col: colori[Math.floor(Math.random() * 4)],
    }))
    let f = 0
    const anima = () => {
      g.clearRect(0, 0, c.width, c.height)
      for (const p of pezzi) {
        p.y += p.v; p.x += Math.sin(f * 0.05 + p.r) * 1.2; p.r += p.dr
        g.save(); g.translate(p.x, p.y); g.rotate(p.r); g.fillStyle = p.col; g.fillRect(-p.w / 2, -3, p.w, 6); g.restore()
      }
      if (f++ < 240) requestAnimationFrame(anima); else c.remove()
    }
    anima()
  }
}

function angolo(a: number) {
  while (a > Math.PI) a -= 2 * Math.PI
  while (a < -Math.PI) a += 2 * Math.PI
  return a
}

const richiesta = new URLSearchParams(location.search).get('tappa') || location.hash.slice(1)
const tappa = richiesta || memoria.leggi('giro.tappa') || 'laorca'
const gioco = new Gioco()
// un collegamento a una tappa precisa va dritto al gioco; tutti gli altri passano dalla presentazione
if (richiesta) $('#landing').hidden = true
else gioco.presenta()
gioco.avvia(tappa).catch((e) => {
  $('#interfaccia').innerHTML = `<div class="caricamento"><p>Non riesco a caricare la tappa: ${esc(String(e.message))}</p></div>`
  console.error(e)
})
;(window as unknown as { gioco: Gioco }).gioco = gioco
