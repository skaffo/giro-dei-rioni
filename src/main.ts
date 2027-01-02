// Quel Ramo: avvio, ciclo di gioco a passo fisso, avversari, telecamere e interfaccia.

import { riparoIn } from './protezioni'
import * as THREE from 'three'
import { AIUTI, aiutiDi, Assistenza, LIVELLI, Ritorno, type Livello } from './assistenza'
import { chiusura, Audio } from './audio'
import { ammacca, AUTO, caricaAuto, COLORI_AUTO, congeda, creaAuto, pulisci, trameLeggere, trameAStrisce, trattieniAuto, vesti, vivi, type Forma, type ModelloAuto } from './auto'
import { Scie } from './scie'
import { alternaSchermoIntero, Ingressi, schermoInteroPossibile, telefono as èTelefono } from './comandi'
import { Effetti, Fluidità } from './effetti'
import { apriImpostazioni, condividi, frenataAutomatica, gasAutomatico, livelloScelto, menoMovimento } from './impostazioni'
import { forzaOrlo, illuminaFantasma, leggiFantasma, posaFantasma, Registratore, salvaFantasma, type Registrazione } from './fantasma'
import { Auto, caratteristicheDi, fermo, PASSO, urtiTraAuto, type Comandi, type Urto } from './fisica'
import { caricaArredo } from './arredo'
import { caricaFacciate, caricaPanorama } from './facciate'
import { apriFoto, caricaDiario, viaA, type DiarioTappa, type Foto } from './diario'
import { apriInfo } from './info'
import { apriLanding, type Landing } from './landing'
import { memoria } from './memoria'
import { installabileIOS } from './pwa'
import { invitaSchermoIntero } from './invito-schermo'
import { apriCartolina, FOTO, momenti } from './cartolina'
import { disegnoCoppa } from './coppe-disegni'
import { Intro } from './intro'
import { apriPausa } from './pausa'
import { apriAccetta, apriAttesa, apriInvito, apriNotizia, Diretta, frammentoDuello, invitoArrivato } from './duello'
import { apriRadio, ICONA_RADIO, radio, strisciaRadio } from './radio'
import programma from './tracciati.json'
import { chiudiCoppa, classificaCoppa, coppaDi, COPPE, grigliaCoppa, leggiCoppa, ORO, puntiDi, aChePunto, salvaCoppa, schedaCoppa, SCELTA_COPPA, situazione, tabellaCoppa, titoloCoppa, TROFEO, ultimaCoppa, type CoppaInCorso, rivaleCoppa } from './coppa'
import { BLUCELESTE, livreaDi, livreaScelta, scegliLivrea } from './livree'
import { RIONI, storiaDi } from './rioni'
import { aggiornaPodio, type SulPodio } from './podio'
import { invitoClassifica, mostraPunti, segnaPunti } from './punti'
import { apriOfficina, premiTutti, premiVinti } from './officina'
import { anima, monta } from './pezzi'
import { coloreOra, FAMIGLIE, montaPezzo, montati, pezziVinti } from './premi'
import { disegnaMenu, htmlCaricamento, suColore, type Modo, type VoceIndice } from './menu'
import { elastico, estraiPiloti, Pilota, PILOTI, schiera } from './pilota'
import { caricaTappa, Pista, siglaDi, INIZIO_SETTORE } from './pista'
import { ambienteLeggero, caricaAmbiente } from './gente'
import { suonoFolla } from './folla-audio'
import { suonoTreno } from './ferrovia'
import { mostraPosto, postoInAttesa } from './posto'
import { creaFuochi } from './fuochi'
import { autoScelta, inCarriera, inPalio, mancaPilota, vinteAuto } from './carriera'
import { battuta, parla, segnaDuello, duelli, vintiInTutto, type Momento } from './rivali'
import { caricaLuoghi, mettiLuoghi, campaniliDi } from './luoghi'
import { impara, QUALITÀ_DATA, ricorda, scendi, sceltaQualità } from './qualita'
import { contaDispositivo } from './dispositivo'
import { comandiReplay, Regia, Registro, RIPRESE } from './replay'
import { chiudiInCorso, classificaGenerale, classificaProva, equipaggi, frecciaNota, leggiInCorso, noteDi, passaSettore, RALLY, rallyDi, salvaInCorso, Simulazione, testoNota, trattoDi, type InCorso, type Iscritto, type Nota, type Prova, type Rally, type Riga } from './rally'
import { archivio, nuovoId } from './risultati'
import { Scena, type Qualità } from './scena'
import { aggiornaFrancobollo, collegaMenuMeteo, menuMeteo, Meteo, NOMI_METEO, risolviMeteo, sceltaMeteo, type FrancobolloVero, type SceltaMeteo } from './meteo'
import { meteoVero, meteoVeroInArrivo, meteoVeroSubito, testoMeteoVero, type MeteoVero } from './meteo-vero'
import { SuonoPioggia } from './pioggia-audio'
import { conClassifica, iscritto, mostraClassifica } from './classifica'
import { aTrenta, limitaA30, motivoRisparmio, risparmio, tettoFotogrammi } from './risparmio'
import { schermoAcceso } from './schermo'
import { nellIndirizzo, segnaTappa, seguiIndirizzi } from './indirizzi'
import { AUTO_CAMBIATA, apriGiocatore, arrivaProfilo, chiediPilota, chiSono, inClassificaDaSolo } from './giocatore'
import { frammentoProfilo } from './trasferisci'
import { ripristina } from './riserva'
import { fantasmiPronti, haReplay, leggiReplay, replayPronti, salvaReplay } from './archivio'
import { apriVideo, conVideo, Videoregistratore } from './video'
import { apriCartellino, apriCreaSfida, avvisoLink, decodificaSfida, esitoSfida, etichettaFantasma, frammentoSfida, leggiNome, type Sfida } from './sfida'
import { caricaTerritorio } from './territorio'
import { apriArrivo as apriArrivoGiorno, confiniDi, durate, fantasmaDi, FRAMMENTO, oraDiLecco, PASSO_RIFERIMENTO, PILOTI_RIFERIMENTO, provaDiOggi, registraTentativo, riferimentoDi, salvaRiferimento, SCELTA_GIORNO, schedaMenu, type ProvaGiorno } from './giorno'

type Stato = 'menu' | 'via' | 'corsa' | 'arrivo' | 'pausa' | 'settore' | 'replay'
type Vista = 'alto' | 'drone' | 'elicottero' | 'dietro'
/** Le riprese della presentazione: dove (frazione del percorso), per quanto, a che velocità (m/s), da dove, da soli o in gruppo. */
type Ripresa = { vista: 'lecco' | 'drone' | 'dietro' | 'basso' | 'davanti' | 'elicottero' | 'bordo'; da: number; dura: number; vel: number; gara: boolean }
const RIPRESE_HOME: Ripresa[] = [
  { vista: 'dietro', da: 0.3, dura: 7, vel: 23, gara: false },
  { vista: 'davanti', da: 0.6, dura: 8, vel: 20, gara: true },
  { vista: 'bordo', da: 0.12, dura: 5, vel: 26, gara: false },
  { vista: 'elicottero', da: 0.42, dura: 8, vel: 21, gara: true },
  { vista: 'basso', da: 0.75, dura: 6, vel: 25, gara: false },
  { vista: 'bordo', da: 0.03, dura: 7, vel: 20, gara: true },
  { vista: 'lecco', da: 0.3, dura: 10, vel: 0, gara: false },
]
const VISTE: [Vista, string][] = [['drone', 'Drone'], ['elicottero', 'Elicottero'], ['alto', 'Dall’alto'], ['dietro', 'Da dietro']] // la prima è quella di partenza

/** Un'auto com'era al passo di fisica prima: il fotogramma cade quasi sempre in mezzo fra due passi. */
interface Posa { x: number; y: number; z: number; θ: number; sterzo: number; giri: number; ax: number; ay: number; salita: number; dz: number; dx: number }
const salitaDi = (a: Auto) => -Math.atan(a.pos.pendenza * (Math.sin(a.θ) * a.pos.tx + Math.cos(a.θ) * a.pos.tz))
/** Un'auto in pista, del giocatore o del computer. */
interface Concorrente {
  nome: string
  colore: string
  auto: Auto
  modello: ModelloAuto
  pilota: Pilota | null
  prec: Posa
  /** beccheggio del muso sulla salita, ammorbidito: la strada è fatta di pezzi dritti, l'auto no */
  salita?: number
  arrivo: number | null // tempo d'arrivo
  posto: number // ordine d'arrivo, per il parco chiuso
  cmd: Comandi
  /** forma dell'auto: per il suono del motore */
  forma: string
  /** gara lunga: in che settore corre (da 0). Chi non è in quello del giocatore corre lo stesso, ma non si vede */
  settore: number
  /** l'auto di un amico in diretta: la muovono i messaggi, non la fisica */
  remoto?: boolean
}

interface InReplay { reg: Registro; esito: string; dalMenu: boolean; t: number; ferma: boolean; passo: number; regia: Regia; presenti: boolean[]; comandi: ReturnType<typeof comandiReplay>; rimetti: () => void; video?: { rec: Videoregistratore; fine: number } }

const $ = <T extends HTMLElement = HTMLElement>(s: string, r: ParentNode = document) => r.querySelector(s) as T
const tempoTesto = (t: number) => {
  const m = Math.floor(t / 60), s = t - m * 60
  return `${m}:${s.toFixed(2).padStart(5, '0')}`.replace('.', ',')
}
const virgola = (n: number, c = 1) => n.toFixed(c).replace('.', ',')
/** ogni quanti metri si segna il passaggio di ognuno, per i distacchi */
const PASSO_DISTACCO = 5
/** rad: quanto può girare una ruota da un fotogramma all'altro senza sembrare ferma o all'indietro (cerchi a 5–6 razze: 60–72°) */
const RUOTA_PER_FOTOGRAMMA = 0.45
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)
const BONUS_PORTA = 0.5
const ICONA_AUDIO = ['M4 9v6h4l5 4V5L8 9zM16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12', 'M4 9v6h4l5 4V5L8 9zM16 9l5 6M21 9l-5 6']
  .map((d) => `<svg viewBox="0 0 24 24"><path d="${d}"/></svg>`)
/** numeri di gara degli avversari (il giocatore ha il 7) */
const NUMERI = [21, 46, 88, 3, 12, 34, 55, 61, 73, 99]
/** avversari in gara: col giocatore si è in otto */
const RIVALI = 7

// qualità: da ?q=, dalle impostazioni o automatica (telefono leggera, tablet media, computer alta;
// poi si abbassa da sola se serve)

/** N8AO: in alta sempre, in media solo fuori dai telefoni (lì costa troppo per quel che si vede). */
const conOmbreggiatura = (q: Qualità) => q.nome === 'alta' || (q.nome === 'media' && !èTelefono())

/** Della classifica, in gara si mostrano il primo e chi mi sta intorno: cinque righe in tutto. */
const vicini = <T,>(v: T[], io: number) => { const da = Math.max(1, Math.min(v.length - 4, io - 2)); return [v[0], ...v.slice(da, da + 4)] }

/** La presentazione in volo: non con «movimento ridotto», né nelle prove (?intro=no), né se si è scelto di saltarla sempre. */
const conIntro = () => !menoMovimento() && memoria.leggi('giro.intro') !== '0' && new URLSearchParams(location.search).get('intro') !== 'no'

/** Libera geometrie, materiali e trame di una scena. */
function liberaScena(scena: THREE.Scene, tieni?: THREE.Scene) {
  // quello che serve anche alla scena che resta (materiali e trame in comune) non si tocca: si ricompilerebbe in corsa
  const usati = new Set<unknown>()
  const roba = (o: THREE.Object3D, fai: (x: { dispose(): void }) => void) => {
    const m = o as THREE.Mesh
    if (m.geometry) fai(m.geometry)
    for (const mat of [m.material ?? []].flat()) { for (const v of Object.values(mat)) if (v instanceof THREE.Texture) fai(v); fai(mat) }
  }
  tieni?.traverse((o) => roba(o, (x) => usati.add(x)))
  scena.traverse((o) => roba(o, (x) => { if (!usati.has(x)) x.dispose() }))
  if (scena.environment && scena.environment !== tieni?.environment) scena.environment.dispose()
}
/** Poca memoria (telefoni vecchi): due città insieme non ci stanno. */
const memoriaPoca = () => ((navigator as { deviceMemory?: number }).deviceMemory ?? 8) <= 2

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
  /** «Adesso a Lecco» (meteo-vero.ts): il tempo vero della frazione, con le sfumature e il cambio previsto */
  private vero: MeteoVero | null = null
  private suonoMeteo = new SuonoPioggia()
  private io!: Concorrente
  private rivali: Concorrente[] = []
  private fantasma: ModelloAuto | null = null
  private recFantasma: Registrazione | null = null
  private registratore = new Registratore()
  /** una gara con gli avversari che si può girare a un amico: lui la corre a cronometro contro il fantasma della mia */
  private get sfidabile() { return this.gioco === 'gara' && !this.coppa && !this.diretta && !this.giorno }
  /** tutte le auto, per il replay: si riempie fino a tre secondi dopo l'arrivo */
  private registro: Registro | null = null
  private replay: InReplay | null = null
  /** la sfida di un amico arrivata con un link (sfida.ts): tappa, meteo e fantasma sono i suoi */
  private sfida: Sfida | null = null
  private cartellinoVisto = false
  /** la corsa in diretta contro un amico (duello.ts), da quando si apre la stanza a quando si torna al menu */
  private diretta: Diretta | null = null
  /** la sfida del giorno (giorno.ts): tappa, auto e meteo di oggi, uguali per tutti; i confini dei settori e i miei passaggi */
  private giorno: ProvaGiorno | null = null
  private confini: number[] = []
  /** la coppa che si sta correndo (coppa.ts), e se la prossima gara parte da sola, senza passare dal menu */
  private coppa: CoppaInCorso | null = null
  private diFila = false
  private get garaCoppa() { return this.coppa && coppaDi(this.coppa.id)!.gare[this.coppa.arrivi.length] }
  private passaggiGiorno: number[] = []
  private etichetta: THREE.Sprite | null = null
  private stato: Stato = 'menu'
  private eli = { t: 0, lato: 1, attesa: 0, giro: 0, alza: 0.7 }
  private vista: Vista = VISTE.find(([v]) => v === memoria.leggi('giro.vista'))?.[0] ?? VISTE[0][0]
  private modo: Modo = (memoria.leggi('giro.modo') as Modo) || 'gara'
  private colore = memoria.leggi('giro.colore') || 'rosso'
  private forma: Forma = autoScelta()
  private passi = 0
  /** distacchi in gara come in TV: quando ognuno è passato da ogni punto del percorso, un tempo ogni PASSO_DISTACCO metri */
  private storico = new Map<Concorrente, { t: number[]; ultimo: number }>()
  /** via: quando il semaforo si è spento (in passi) e se la reazione è già stata detta */
  private reazione: { verde: number; detta: boolean } | null = null
  private dopo = 0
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
  /** quando è arrivata l'auto scelta nel menu (performance.now): lampi delle frecce */
  private entrata = -1e9
  private camDist = 0
  private tempoVetrina = 0
  private misureAuto = { gruppo: null as THREE.Object3D | null, largo: 4.5, alto: 1.6 }
  private statoPrimaPausa: Stato = 'corsa'
  private caricando = false
  private voluta = ''
  /** la pagina di presentazione, quando è aperta, e il volo sulla tappa che le fa da sfondo */
  private landing: Landing | null = null
  /** il rally scelto (null nel Giro), a che punto è, i tempi degli altri che si stanno simulando e i miei passaggi */
  private rally: Rally | null = null
  private corso: InCorso | null = null
  private sim: Simulazione | null = null
  private passaggi: number[] = []
  private note: Nota[] = []
  /** la qualifica prima della gara (si può togliere dal menu): vale finché non si cambia tappa, auto, tempo o livello */
  private conQualifica = memoria.leggi('giro.qualifica') !== 'no'
  private inQualifica = false
  /** ordine di partenza deciso dalla qualifica: colori dei piloti, «io» per il giocatore */
  private griglia: string[] | null = null
  /** dove si ferma il cronometro: al portale nella qualifica e nel tratto della sfida del giorno, altrimenti al traguardo */
  private get aPortale() { return this.gioco === 'qualifica' || !!this.giorno?.tratto }
  private get fineCorsa() { return this.gioco === 'qualifica' ? this.pista.fineQualifica : this.giorno?.tratto && this.confini.length ? this.confini[this.confini.length - 1] : this.pista.traguardo }
  private get gioco(): Modo | 'rally' | 'qualifica' { return this.rally && this.modo !== 'gara' ? 'rally' : this.modo === 'gara' && !this.rally && this.inQualifica ? 'qualifica' : this.modo }
  private prova: Prova | null = null
  /** gara lunga con gli avversari: le strade di tutti i settori, per far correre anche chi è già avanti o ancora indietro */
  private piste: Pista[] = []
  private get quale() { return (this.pista.dati.settore?.n ?? 1) - 1 }
  private pistaDi(c: Concorrente) { return c.settore === this.quale ? this.pista : this.piste[c.settore] ?? this.pista }
  /** metri dalla partenza, anche attraverso i settori */
  private metri(c: Concorrente) { return this.primaDi(c.settore) + c.auto.pos.s }
  private qui(c: Concorrente) { return c.settore === this.quale }
  private get nProva() { return this.rally && this.prova ? this.rally.prove.indexOf(this.prova) : -1 }
  /** i file del prossimo settore, chiesti in anticipo mentre si corre */
  private scorta: { id: string; r: ReturnType<Gioco['risorse']> } | null = null
  private tolti = 0
  /** computer: in questa corsa si è già deciso di scendere di un gradino (qualita.ts, scendi) */
  private sceso = false
  private conteggio = { t: 0, n: 0 }
  private volo = 0
  private voloAuto = -1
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
    ambienteLeggero(this.q.nome === 'bassa' || èTelefono())
    const canvas = $<HTMLCanvasElement>('#scena')
    // sui telefoni si disegna senza composer: l'MSAA del framebuffer costa poco e toglie i bordi che strisciano
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: èTelefono(), powerPreference: 'high-performance', stencil: false, depth: true })
    this.renderer.debug.checkShaderErrors = import.meta.env.DEV // chiedere gli errori di ogni shader ferma la scheda grafica
    this.renderer.setPixelRatio(this.q.pixel)
    this.renderer.shadowMap.enabled = this.q.ombre > 0
    this.renderer.shadowMap.type = THREE.PCFShadowMap
    this.renderer.toneMapping = THREE.NoToneMapping
    addEventListener('resize', () => this.dimensioni())
    this.ingressi.onAzione = (a) => this.azione(a)
    radio.segui(() => this.aggiornaPulsanti())
    this.audio.suAvvio((b) => { this.suonoMeteo.collega(b); suonoFolla.collega(b); suonoTreno.collega(b) })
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
    trattieniAuto(true) // gli avversari aspettano il menu (e la fine della presentazione): prima strade e case
    if (this.coppa && id !== this.garaCoppa!.id) this.lasciaCoppa(false)
    // un rally si corre in ordine: si apre sempre la prima prova che manca, con l'auto e il tempo della partenza
    const trovato = rallyDi(id), r = trovato?.rally ?? null, prima = this.rally
    this.rally = r
    this.corso = r && !this.coppa ? leggiInCorso(r.id) : null
    this.sim = null
    this.prova = r ? r.prove[this.corso?.miei.length ?? 0] ?? r.prove[0] : null
    if (this.corso) { this.forma = this.corso.forma; this.colore = this.corso.colore; this.condizione = this.corso.meteo }
    else if (prima) {
      this.forma = autoScelta()
      this.colore = memoria.leggi('giro.colore') || this.colore
      this.condizione = risolviMeteo(this.sceltaMeteo)
    }
    // la sfida vale solo sulla sua tappa: cambiata tappa (o scelto il rally) si torna al proprio fantasma
    if (this.sfida && (r || id !== this.sfida.tappa)) this.lasciaSfida(false)
    if (this.diretta && (r || id !== this.diretta.stanza?.tappa)) this.lasciaDiretta(false)
    if (this.diretta) { this.condizione = this.diretta.stanza!.meteo; this.modo = 'gara' }
    this.veroSubito(this.prova ? this.prova.settori[0].id : id) // ogni frazione il suo tempo vero (non nel rally già partito)
    if (this.sfida) { this.condizione = this.sfida.meteo; this.modo = 'crono' }
    if (this.giorno && (r || id !== this.giorno.tappa)) this.lasciaGiorno(false)
    if (this.giorno) { this.condizione = this.giorno.meteo; this.modo = 'crono'; this.forma = this.giorno.auto }
    if (this.coppa) { this.condizione = this.garaCoppa!.meteo; this.modo = 'gara'; if (this.coppa.arrivi.length) { this.forma = this.coppa.forma; this.colore = this.coppa.colore } }
    this.renderer.setAnimationLoop(null)
    this.ui.innerHTML = htmlCaricamento(!this.scena ? undefined : r ? { id, nome: this.prova!.nome, numero: r.numero, colore: r.colore } : this.indice.find((t) => t.id === id), this.targaCoppa())
    try {
      if (!this.indice.length) this.indice = await (await fetch('./piste/indice.json')).json()
    } catch { this.indice = [{ id, nome: id, numero: null, colore: '#b5502f' }] }
    if (!r && !this.indice.some((t) => t.id === id)) id = this.indice[0].id
    memoria.scrivi('giro.tappa', this.prova?.id ?? id)
    await this.montaPista(this.prova ? this.prova.settori[0].id : id)
    if (this.sfida && id !== this.sfida.tappa) this.lasciaSfida(false)
    await Promise.all([fantasmiPronti, replayPronti]) // i fantasmi che stavano in localStorage passano all'archivio (archivio.ts): di solito è già fatto
    this.recFantasma = r ? null : this.sfida?.traccia ?? (this.giorno ? fantasmaDi(this.giorno.n) : leggiFantasma(id))
    this.preparaCorsa()
    if (this.diFila) this.stato = 'menu'; else this.menu()
    // il primo disegno è il più lento di tutti: si fa sotto la foto (o sotto il caricamento) e si aspetta che sia finito
    this.ultimoT = performance.now()
    this.fotogramma()
    await this.digerita()
    if (!this.landing) { trattieniAuto(false); void this.scaldaGriglia() }
    else if (!this.veduta3D) void this.sottoFilm()
    // mentre si guarda la presentazione, sempre di giorno, si prepara il tempo che si troverà nel menu
    else { const [c, sf, opzioni] = this.tempoDi(false); void this.scalda({ tempo: { c, sf, opzioni } }).catch(console.error) }
    if (this.sfida && !this.cartellinoVisto) this.mostraCartellino()
    if (this.diretta && !this.diretta.ospito) this.accettaDiretta()
    this.caricando = false
    this.ultimoT = performance.now()
    this.renderer.setAnimationLoop(() => this.fotogramma())
  }

  /** Tutto quello che si scarica per una pista (o per un settore di una prova). */
  private risorse(id: string, passo = <T,>(p: Promise<T>, _cosa: string) => p) {
    const leggera = this.q.nome === 'bassa'
    return Promise.all([passo(caricaTappa(id), 'le strade'), passo(caricaDiario(id), 'le foto delle vie'), passo(caricaArredo(id), 'lampioni e panchine'),
      passo(caricaFacciate(id, leggera ? 2048 : Infinity), 'le facciate'), passo(caricaPanorama(id, leggera ? 1024 : Infinity), 'il cielo'), passo(caricaTerritorio(id, this.q.nome === 'alta'), 'le montagne'), passo(caricaAmbiente().catch(() => null), 'il pubblico'), passo(caricaAuto(this.forma).catch(() => null), 'la tua auto')])
  }

  /** Scarica e costruisce una pista: metà della barra è la rete, metà la città che si monta. */
  private async montaPista(id: string) {
    let fatti = 0
    const passo = <T,>(p: Promise<T>, cosa: string) => p.finally(() => this.progresso(++fatti / 16, `Arrivano ${cosa}…`))
    this.lasciaPremontata()
    const pronte = this.scorta?.id === id ? this.scorta.r : this.risorse(id, passo)
    this.scorta = null
    const b = await this.costruisci(pronte, (f, cosa) => this.progresso(f, cosa))
    this.insedia(b)
    this.progresso(0.94, 'Accendo le luci…')
    await new Promise((r) => setTimeout(r, 0))
    await this.scalda({ anchEffetti: true })
  }

  /** La città di una pista, montata a parte: non tocca quella in cui si corre. `pausa`: i millisecondi fra un pezzo e
   *  l'altro, quando si monta mentre si guida (il settore seguente di una prova). */
  private async costruisci(pronte: ReturnType<Gioco['risorse']>, avanti: (f: number, cosa: string) => void, pausa = 0) {
    const [dati, diario, arredo, facciate, panorama, territorio, ambiente] = await pronte
    // le scritte su transenne, archi e auto usano il carattere del menu: deve esserci prima di disegnarle
    await Promise.race([Promise.all(["italic 900 60px 'Barlow Condensed'", "800 60px 'Barlow Condensed'"].map((f) => document.fonts?.load(f))).catch(() => null), new Promise((r) => setTimeout(r, 1500))])
    const q = pausa ? this.q : sceltaQualità()
    const luoghi = caricaLuoghi(dati) // i luoghi simbolo della tappa (luoghi.ts): toglie le case che sostituiscono
    const pista = new Pista(dati)
    avanti(0.5, 'Costruisco la città…')
    await new Promise((r) => setTimeout(r, 30))
    const scena = new Scena(pista, this.renderer, q, arredo, facciate, panorama?.trama ?? null, territorio, ambiente)
    await scena.monta((f, cosa) => avanti(0.5 + f * 0.42, `Monto ${cosa}…`), pausa)
    await mettiLuoghi(scena, luoghi, () => (this.stato === 'corsa' && this.pista === pista ? this.auto.pos.s : null))
    return { dati, diario, pista, scena, q }
  }

  /** La città montata diventa quella in cui si corre: la vecchia si libera, effetti e meteo si rifanno. */
  private insedia({ dati, diario, pista, scena, q }: Awaited<ReturnType<Gioco['costruisci']>>, alVolo = false) {
    this.diario = diario
    if (this.scena) this.libera(alVolo)
    this.q = q
    this.renderer.setPixelRatio(this.q.pixel)
    this.pista = pista
    this.note = this.rally ? noteDi(this.pista) : []
    this.scena = scena
    this.campanili = campaniliDi(dati).map((c, i) => ({ ...c, nota: [262, 294, 330, 247, 349][i % 5] }))
    this.effetti = new Effetti(this.renderer, this.scena.scena, this.camera, this.q, conOmbreggiatura(this.q) && this.q.ao !== false)
    this.effetti.minimoPixel = èTelefono() ? 0.8 : 1
    this.meteo = new Meteo(this.scena, this.renderer, this.q, this.effetti.composer ? { composer: this.effetti.composer } : null)
    // ombre: in media si ridisegnano un fotogramma sì e uno no (la luce segue l'auto, la differenza non si vede)
    this.renderer.shadowMap.enabled = this.q.ombre > 0
    this.renderer.shadowMap.autoUpdate = this.q.nome !== 'media'
    this.meteo.suTuono = (f) => this.suonoMeteo.tuono(f)
    // i suoni seguono il tempo anche mentre cambia in corsa
    this.meteo.suSuono = (s) => {
      this.audio.bagnato(s.bagnato); this.audio.ovatta(s.ovatta)
      this.suonoMeteo.avvia(s.pioggia > 0.08 ? 'pioggia' : s.neve > 0.08 ? 'neve' : 'niente')
    }
    this.applicaMeteo()
    this.io = this.nuovoConcorrente('Tu', COLORI_AUTO[this.colore] ?? COLORI_AUTO.rosso, null, 7, this.forma)
    this.vestiIo() // la livrea e i pezzi scelti si vedono già sull'auto del menu, non solo dal via
    this.rivali = []
    this.dimensioni()
  }

  /** Il settore seguente di una prova, montato mentre si corre quello di adesso. */
  private premontata: { id: string; pronta: Awaited<ReturnType<Gioco['costruisci']>> | null; lascia: boolean } | null = null
  private lasciaPremontata() {
    const p = this.premontata; this.premontata = null
    if (!p) return
    p.lascia = true
    if (p.pronta) liberaScena(p.pronta.scena.scena)
  }

  /** Fine di un settore: lo schermo si copre, il cronometro si ferma, si monta il pezzo seguente e si riparte alla stessa velocità. */
  private async cambiaSettore() {
    const da = this.pista, vecchia = this.io.auto, k = da.dati.settore!.n, prossimo = this.prova!.settori[k], { passi, passaggi, prova } = this, seguono = this.gioco === 'gara' ? [...this.rivali] : undefined
    const pronta = this.premontata?.id === prossimo.id ? this.premontata.pronta : null
    if (pronta) { this.premontata = null; this.passaAlVolo(pronta, k, prossimo.nome, seguono); return }
    this.lasciaPremontata()
    this.stato = 'settore'
    const el = document.createElement('div')
    el.className = 'cambio-settore'
    el.innerHTML = `<div class="caricamento" style="--rione:${this.rally!.colore};--su:${suColore(this.rally!.colore)}"><div class="carico"><small>Settore ${k + 1} di ${prova!.settori.length}, ${seguono ? 'gara ferma' : 'cronometro fermo'}</small><div class="si-va"><span>${esc(prossimo.nome)}</span></div><div class="conto"><i></i></div><p></p></div></div>`
    document.body.appendChild(el)
    await new Promise((r) => setTimeout(r, 280))
    this.renderer.setAnimationLoop(null)
    this.caricando = true
    this.audio.sospendi(true)
    try {
      await this.montaPista(prossimo.id)
    } catch (e) {
      console.error(e)
      $('p', el).innerHTML = 'La rete non risponde. <button>Riprova</button>'
      this.caricando = false
      $('button', el)?.addEventListener('click', () => { el.remove(); void this.cambiaSettore() })
      return
    }
    this.preparaCorsa(seguono)
    // chi è a ridosso passa insieme al giocatore; gli altri quando ci arrivano
    if (seguono) for (const r of this.rivali) { if (r.settore === k - 1 && r.auto.pos.s >= da.traguardo - INIZIO_SETTORE + 6) this.avantiUnSettore(r) }
    passaSettore(vecchia, da, this.pista)
    const io = this.io.auto
    Object.assign(io, { x: vecchia.x, y: vecchia.y, z: vecchia.z, θ: vecchia.θ, vx: vecchia.vx, vy: vecchia.vy, r: vecchia.r, pos: vecchia.pos })
    this.passi = passi; this.passaggi = passaggi
    for (const c of this.tutti) this.copiaPrec(c)
    this.camθ = io.θ
    if (seguono) await this.scalda()
    this.hud()
    this.disegnaTutte(1); this.posaCamera(1, true)
    this.caricando = false
    this.accumulo = 0; this.ultimoT = performance.now()
    this.fluidità.azzera()
    this.renderer.setAnimationLoop(() => this.fotogramma())
    // qualche fotogramma coperto (gli shader si compilano qui), poi mezzo secondo per ritrovare la strada
    await new Promise((r) => setTimeout(r, 350))
    el.classList.add('via')
    this.audio.sospendi(false)
    await new Promise((r) => setTimeout(r, 700))
    el.remove()
    this.ultimoT = performance.now()
    if ((this.stato as Stato) === 'settore') this.stato = 'corsa'
    this.prenota()
  }

  /** Il settore seguente era già montato: si passa senza fermare niente, nello stesso punto e alla stessa velocità. */
  private passaAlVolo(b: Awaited<ReturnType<Gioco['costruisci']>>, k: number, nome: string, seguono?: Concorrente[]) {
    const da = this.pista, vecchia = this.io.auto, { passi, passaggi } = this
    this.insedia(b, true)
    this.preparaCorsa(seguono)
    if (seguono) for (const r of this.rivali) { if (r.settore === k - 1 && r.auto.pos.s >= da.traguardo - INIZIO_SETTORE + 6) this.avantiUnSettore(r) }
    passaSettore(vecchia, da, this.pista)
    const io = this.io.auto
    Object.assign(io, { x: vecchia.x, y: vecchia.y, z: vecchia.z, θ: vecchia.θ, vx: vecchia.vx, vy: vecchia.vy, r: vecchia.r, pos: vecchia.pos })
    this.passi = passi; this.passaggi = passaggi
    for (const c of this.tutti) this.copiaPrec(c)
    this.camθ = io.θ
    this.hud()
    this.disegnaTutte(1); this.posaCamera(1, true)
    this.accumulo = 0; this.ultimoT = performance.now()
    this.fluidità.azzera()
    this.stato = 'corsa'
    // solo una scritta piccola, come i luoghi: dove si è arrivati
    const el = document.createElement('div')
    el.className = 'settore-volo'
    el.innerHTML = `<small>Settore ${k + 1} di ${this.prova!.settori.length}</small><b>${esc(nome)}</b>`
    document.body.appendChild(el)
    setTimeout(() => el.classList.add('via'), 2200); setTimeout(() => el.remove(), 2800)
    this.prenota()
  }

  /** Mentre si corre un settore si scarica già il seguente, e poco dopo lo si monta, un pezzo alla volta. */
  private prenota() {
    const st = this.pista.dati.settore, p = st && this.prova?.settori[st.n]
    if (!p) return
    if (this.scorta?.id !== p.id && this.premontata?.id !== p.id) {
      const r = this.risorse(p.id)
      r.catch(() => { if (this.scorta?.id === p.id) this.scorta = null })
      this.scorta = { id: p.id, r }
    }
    if (this.premontata?.id === p.id || this.q.nome === 'bassa' && memoriaPoca()) return
    const pista = this.pista, r = this.scorta!.r, pm: NonNullable<Gioco['premontata']> = { id: p.id, pronta: null, lascia: false }
    this.premontata = pm
    void (async () => {
      await new Promise((f) => setTimeout(f, 4000)) // prima la partenza del settore, poi il lavoro
      if (pm.lascia || this.pista !== pista) return
      try {
        const b = await this.costruisci(r, () => {}, 120)
        if (pm.lascia || this.premontata !== pm) { liberaScena(b.scena.scena); return }
        pm.pronta = b
        if (this.scorta?.r === r) this.scorta = null
      } catch (e) { console.warn('settore seguente', e); if (this.premontata === pm) this.premontata = null }
    })()
  }

  /** Libera la memoria della scheda grafica prima di cambiare tappa. */
  /** Pioggia, notte, neve…: la scena, l'aderenza e i suoni (meteo.ts, pioggia-audio.ts). */
  /** La presentazione mostra il 3D (di giorno); se invece va il filmato, sotto si prepara già il menu com'è. */
  private get veduta3D() { return !!this.landing && !this.landing.film() }
  private applicaMeteo() { this.meteo.imposta(...this.tempoDi(this.veduta3D)) }
  private tempoDi(landing: boolean): Parameters<Meteo['imposta']> {
    const a = landing ? 'sole' : this.condizione // la presentazione è sempre di giorno
    // le sfumature del tempo vero valgono finché la condizione è la sua (sfide e prove fisse la cambiano); nel rally
    // quelle della partenza, salvate con la prova. Il cambio previsto e le raffiche solo nel Giro libero
    const vero = !landing && this.vuoleVero() && this.vero?.condizione === a ? this.vero : null
    const sf = vero ? vero.sfumature : !landing && this.corso?.meteo === a ? this.corso.sfumature ?? null : null
    return [a, sf, vero && !this.rally ? { poi: vero.poi, variabile: true } : {}]
  }

  /** «Adesso a Lecco» è scelto e il meteo non è fissato da altro: sfida di un amico, sfida del giorno (giorno.ts),
   *  rally già partito (il meteo resta quello della partenza fino alla fine). */
  private vuoleVero() {
    return this.sceltaMeteo === 'vero' && !this.sfida && !this.diretta && !this.corso && !this.coppa && !(this as unknown as { giorno?: unknown }).giorno
  }
  /** Il tempo vero subito, dalla cache di 10 minuti o dalla stima per l'ora e il mese: c'è già al primo disegno. */
  private veroSubito(id: string) {
    if (!this.vuoleVero()) return
    this.vero = meteoVeroSubito(id)
    this.condizione = this.vero.condizione
    void meteoVeroInArrivo(id) // la richiesta parte già adesso, mentre si monta la città
  }
  /** Poi quello dalla rete (al più 3 s, il menu non aspetta): se è cambiato si applica e si aggiorna il francobollo. */
  private chiediMeteoVero() {
    if (!this.vuoleVero() || !this.pista) return
    const id = this.pista.dati.id
    const usa = (m: MeteoVero | null) => {
      if (!m || this.pista?.dati.id !== id || !this.vuoleVero() || this.stato !== 'menu') return
      const firma = (x: MeteoVero | null) => x && JSON.stringify([x.fonte, x.condizione, x.sfumature, x.poi?.condizione, x.poi?.sfumature])
      const uguale = firma(this.vero) === firma(m)
      this.vero = m
      aggiornaFrancobollo(this.ui, this.francobollo()!)
      if (uguale) return
      this.condizione = m.condizione
      void this.cambiaTempo()
    }
    // dopo 3 s al più si sa qualcosa (anche solo la stima); se la risposta arriva dopo, si aggiorna allora
    void meteoVero(id).then((m) => { usa(m); if (m.fonte === 'stima') void meteoVeroInArrivo(id).then(usa) })
  }
  private francobollo(): FrancobolloVero | null {
    const m = this.vero ?? (this.pista ? meteoVeroSubito(this.pista.dati.id) : null)
    return m && { icona: m.icona, testo: testoMeteoVero(m) }
  }
  private sceltoMeteo(s: SceltaMeteo) {
    this.sceltaMeteo = s
    this.vero = null
    this.condizione = risolviMeteo(s)
    if (s === 'vero' && this.pista) { this.veroSubito(this.pista.dati.id); this.chiediMeteoVero() }
    void this.cambiaTempo()
  }

  /** `poi`: la città nuova è già pronta e si corre; la vecchia si butta fra un po', quando la nuova è sulla scheda grafica
   *  (così i materiali in comune non si ricompilano). */
  private libera(poi = false) {
    const auto = [...this.tutti.map((c) => c.modello), ...(this.fantasma ? [this.fantasma] : [])], { meteo, effetti } = this, scena = this.scena.scena
    const via = () => {
      for (const m of auto) congeda(m)
      meteo.libera()
      if (!poi) { for (const m of OMBRE.values()) m.dispose(); OMBRE.clear() }
      liberaScena(scena, poi ? this.scena.scena : undefined)
      effetti.libera()
    }
    if (poi) { for (const m of auto) m.gruppo.removeFromParent(); setTimeout(via, 1500) } else via()
    this.rivali = []
    this.fantasma = null
  }

  private nuovoConcorrente(nome: string, colore: string, pilota: Pilota | null, numero: number, forma: Forma): Concorrente {
    const auto = pilota ? pilota.auto : this.autoGiocatore(forma)
    const modello = creaAuto(colore, numero, false, forma)
    this.scena.scena.add(modello.gruppo)
    return { nome, colore, auto, modello, pilota, prec: { x: 0, y: 0, z: 0, θ: 0, sterzo: 0, giri: 0, ax: 0, ay: 0, salita: 0, dz: 0, dx: 0 }, arrivo: null, posto: 0, cmd: fermo, forma, settore: this.quale }
  }

  /** Gradini della qualità automatica dopo quelli degli effetti: ombre un fotogramma sì e uno no, poi via. Non si tocca
   *  shadowMap.enabled né castShadow: three.js ricompilerebbe tutti i materiali e il gioco starebbe fermo dieci secondi. */
  private senzaOmbre(): string | null {
    const mappa = this.renderer.shadowMap, ombra = this.scena.sole.shadow
    if (!mappa.enabled || ombra.intensity === 0) return null
    if (mappa.autoUpdate) { mappa.autoUpdate = false; return 'ombre a metà ritmo' }
    ombra.intensity = 0
    return 'senza ombre in tempo reale'
  }

  /** L'auto del giocatore: le caratteristiche della forma con il controllo di stabilità del livello. */
  private autoGiocatore(forma: string) {
    return new Auto({ ...caratteristicheDi(forma), aiuto: AIUTI[this.livello].stabilità })
  }

  /** Rilegge livello e aiuti dalle impostazioni (all'avvio di ogni corsa). */
  private livelloCorsa: Livello = this.livello
  private applicaLivello() {
    const nuovo = this.giorno ? 'normale' : livelloScelto() // la sfida del giorno si corre tutti a «Normale»
    if (nuovo !== this.livello) {
      this.livello = nuovo
      if (this.io) this.io.auto = this.autoGiocatore(this.forma)
    }
    // i punti contano col livello più basso usato in corsa
    if (LIVELLI.indexOf(this.livello) < LIVELLI.indexOf(this.livelloCorsa)) this.livelloCorsa = this.livello
    const A = aiutiDi(this.livello, this.modo !== 'gara' || !!this.diretta)
    this.assistenza.aiuti = A
    if (this.io) this.io.auto.c.aiuto = A.stabilità
    this.assistenza.frenataAccesa = this.giorno ? A.frenata > 0 : frenataAutomatica(this.livello)
    this.ritorno.dopo = A.ritorno
  }

  private dimensioni() {
    const w = innerWidth, h = innerHeight
    this.renderer.setSize(w, h, false)
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix()
    this.effetti?.dimensioni(w, h)
    this.pausaDisegnata = false
  }

  /** Barra della schermata di caricamento (da 0 a 1), nel menu o nel cambio di settore. */
  private progresso(f: number, testo: string) {
    const c = $('.caricamento')
    if (!c) return
    c.querySelector<HTMLElement>('.conto i')!.style.width = `${Math.round(f * 100)}%`
    c.querySelector('p')!.textContent = testo
  }

  // ---------------------------------------------------------------- stati
  /** `seguono`: gli avversari che arrivano dal settore prima, a gara lunga in corso. */
  private preparaCorsa(seguono?: Concorrente[]) {
    this.io.modello.gruppo.visible = true // la veduta della presentazione l'aveva nascosta
    this.applicaLivello()
    this.gasAuto = gasAutomatico()
    // avversari solo in gara
    for (const r of this.rivali) congeda(r.modello)
    this.rivali = []
    if (seguono) {
      for (const r of seguono) {
        if (r.pilota!.cedi) r.pilota!.cedi = this.io.auto
        if (r.pilota!.punta) r.pilota!.punta = this.io.auto
        this.rivali.push({ ...this.nuovoConcorrente(r.nome, r.colore, r.pilota, NUMERI[this.rivali.length], r.forma as Forma), settore: r.settore, arrivo: r.arrivo, posto: r.posto })
      }
    } else if (this.diretta) {
      this.nemico = ''
      const a = this.diretta.amico
      if (a) {
        const c: Concorrente = { ...this.nuovoConcorrente(a.nome, COLORI_AUTO[a.colore], null, a.numero, a.forma), remoto: true }
        monta(c.modello, a.pezzi, a.numero)
        c.modello.gruppo.add(etichettaFantasma(a.nome, COLORI_AUTO[a.colore]))
        this.rivali.push(c)
      }
    } else if (this.gioco === 'gara') {
      this.iscritti().forEach(({ c, forma }, i) => {
        const auto = new Auto(caratteristicheDi(forma))
        const pilota = new Pilota(c, auto, i + 1)
        pilota.ritmo = AIUTI[this.livello].ritmo
        pilota.cedi = this.livello === 'facile' ? this.io.auto : null
        this.rivali.push(this.nuovoConcorrente(c.nome, c.colore, pilota, NUMERI[i], forma))
      })
      // uno ce l'ha con te: in coppa lo dice la classifica (all'inizio è il più veloce); in una gara sola resta lo stesso finché non lo batti
      const forte = [...this.rivali].sort((a, b) => b.pilota!.c.coraggio - a.pilota!.c.coraggio)[0].nome
      this.nemico = this.coppa ? rivaleCoppa(this.coppa) ?? forte : this.puntaDiGara()
      const lui = this.rivali.find((r) => r.nome === this.nemico); if (lui) lui.pilota!.punta = this.io.auto
    }
    // griglia: l'ordine della qualifica; senza, il giocatore parte ultimo e chi ce l'ha con lui subito davanti
    const posto = (c: Concorrente) => this.griglia?.indexOf(c === this.io ? 'io' : c.nome) ?? (c === this.io ? 99 : c.pilota?.punta ? 98 : 0)
    const griglia = [...(seguono ? [] : this.rivali), this.io].sort((a, b) => posto(a) - posto(b))
    if (this.scena.qualifica) this.scena.qualifica.visible = this.gioco === 'qualifica'
    if (this.scena.tratto) this.scena.tratto.visible = !!this.giorno?.tratto
    this.confini = this.giorno ? confiniDi(this.pista, this.giorno) : []
    this.passaggiGiorno = []
    this.scena.pieghe.raddrizza()
    griglia.forEach((c, i) => {
      // in diretta si parte affiancati, chi ospita a sinistra: nessuno è avvantaggiato
      const s = this.diretta ? 15.6 : 11 + (griglia.length - 1 - i) * 4.6, sinistra = this.diretta ? (c === this.io) === this.diretta.ospito : i % 2 === 0
      const w = this.pista.a(s).w
      c.auto.metti(this.pista, s, (sinistra ? -1 : 1) * w * 0.22)
      pulisci(c.modello)
      c.arrivo = null
      c.cmd = fermo
      this.copiaPrec(c)
    })
    this.assistenza.prepara(this.auto)
    this.ritorno.azzera()
    this.dissolvenza = 0
    this.passi = 0; this.dopo = 0; this.bonus = 0; this.ultimoUrto = -99
    if (!seguono) { this.dette.clear(); this.ultimaBattuta = -99; this.davanti = null; this.suonate.clear(); this.storico.clear(); this.reazione = null }
    this.ultimeOre = -99
    this.fuochi?.togli(); this.fuochi = null; this.ui.classList.remove('in-festa')
    this.passaggi = []
    this.porteFatte = []; this.prossimaPorta = 0; this.viaMostrata = null
    this.registratore = new Registratore()
    this.registro = null
    this.scena.staccaSegni()
    this.camθ = this.auto.θ
    this.disegnaTutte(1)
    this.posaCamera(1, true)
    if (this.fantasma) { congeda(this.fantasma); this.fantasma = null }
    if (this.etichetta) { this.etichetta.material.map?.dispose(); this.etichetta.material.dispose(); this.etichetta = null }
    if (this.recFantasma && this.gioco === 'crono') {
      // contro un amico: la sua auto, il suo colore e il suo nome sopra
      const s = this.sfida
      this.fantasma = s ? creaAuto(COLORI_AUTO[s.colore], 0, true, s.forma) : creaAuto('#cfd8e0', 0, true, this.forma)
      if (s) { this.etichetta = etichettaFantasma(s.nome || 'Sfidante', COLORI_AUTO[s.colore]); this.fantasma.gruppo.add(this.etichetta) }
      this.scena.scena.add(this.fantasma.gruppo)
      this.fantasma.gruppo.visible = false
    }
  }

  /** Si parte quando le auto ci sono tutte (di solito subito: si scaricano già dal menu). Se ne manca qualcuna si vede quante. */
  private async aspettaAuto() {
    const forme = [...new Set([...this.tutti.map((c) => c.modello.forma), ...(this.fantasma ? [this.fantasma.forma] : [])])]
    let pronte = 0
    const tutte = Promise.allSettled(forme.map((f) => caricaAuto(f).finally(() => { pronte++; mostra() })))
    const mostra = () => this.progresso(pronte / forme.length, `Le auto vanno in griglia: ${pronte} di ${forme.length}`)
    const subito = await Promise.race([tutte.then(() => true), new Promise<boolean>((r) => setTimeout(() => r(false), 120))])
    const prepara = async () => { await this.tempoInArrivo; await this.scalda() }
    if (subito) return prepara()
    const d = this.pista.dati
    this.ui.innerHTML = htmlCaricamento({ id: d.id, nome: d.nome, numero: d.numero ?? null, colore: d.colore }, this.targaCoppa())
    mostra()
    await Promise.race([tutte, new Promise((r) => setTimeout(r, 20000))])
    await prepara()
  }

  /** Shader e trame pronti prima di farsi vedere. Senza, il primo fotogramma li compila tutti insieme e la pagina resta
   *  ferma anche otto secondi: qui si mandano alla scheda grafica a fette di pochi millisecondi, si aspetta che li abbia
   *  finiti in parallelo e solo allora si disegna. Quello che è già pronto non costa niente. */
  private async scalda({ anchEffetti = false, tempo }: { anchEffetti?: boolean; tempo?: Parameters<Meteo['scenari']>[1] } = {}) {
    const { renderer: r, camera, effetti } = this, scena = this.scena.scena
    const valida = () => this.scena?.scena === scena // cambiata tappa a metà: si lascia perdere
    const visti = new Set<string>(), oggetti: THREE.Mesh[] = [], trame = new Set<THREE.Texture>()
    const trama = (v: unknown) => { const x = v as THREE.Texture | null; if (x?.isTexture && x.image && x.version > 0 && !x.isRenderTargetTexture && this.trameSu.get(x) !== x.version) trame.add(x) }
    // fari e coni delle auto si agganciano al primo aggiornamento del meteo: prima di contare le luci
    this.meteo.aggiorna(0, camera, this.tutti.map((c) => ({ auto: c.auto, modello: c.modello, mio: c === this.io })), this.vista, false)
    const scenari = this.meteo.scenari(this.io.modello, tempo)
    scena.traverse((o) => {
      const m = o as THREE.InstancedMesh
      if (!m.material || !m.geometry) return
      const materiali = [m.material].flat()
      const k = materiali.map((x) => x.uuid).join() + Object.keys(m.geometry.attributes).join() + !!m.isInstancedMesh + !!m.instanceColor + !!(o as THREE.SkinnedMesh).isSkinnedMesh
      if (visti.has(k)) return
      visti.add(k); oggetti.push(m)
      for (const x of materiali) {
        for (const v of Object.values(x)) trama(v)
        for (const u of Object.values((x as THREE.ShaderMaterial).uniforms ?? {})) trama(u?.value)
      }
    })
    this.scaldando++
    let da = performance.now()
    const respira = async () => { if (performance.now() - da > 7) { await new Promise((f) => setTimeout(f, 0)); da = performance.now() } }
    const conBersaglio = (b: THREE.WebGLRenderTarget | null, fai: () => void) => { const prima = r.getRenderTarget(); r.setRenderTarget(b); fai(); r.setRenderTarget(prima) }
    try {
      for (const o of oggetti) {
        if (!valida()) return
        const prepara = () => conBersaglio(effetti.composer?.inputBuffer ?? null, () => { // stesso bersaglio della corsa, stessi shader
          r.compile(o, camera, scena)
          if (o.castShadow && r.shadowMap.enabled && !Array.isArray(o.material)) { // e quello delle ombre, che three.js sceglie da sé
            const suo = o.material as THREE.MeshStandardMaterial, nebbia = scena.fog
            o.material = materialeOmbra(suo); scena.fog = null
            try { r.compile(o, camera, scena) } finally { o.material = suo; scena.fog = nebbia }
          }
        })
        for (const s of scenari) { if (!valida()) return; s(prepara); await respira() }
      }
      if (anchEffetti) {
        await effetti.pronti
        for (const { materiale, schermo } of effetti.materiali()) {
          if (!valida()) return
          conBersaglio(schermo ? null : effetti.composer!.inputBuffer, () => r.compile(new THREE.Mesh(TELO, materiale), camera))
          await respira()
        }
      }
      const programmi = [...(r.info.programs ?? [])] as unknown as { isReady(): boolean; getUniforms(): unknown }[], fine = performance.now() + 25000
      while (valida() && performance.now() < fine && !programmi.every((p) => p.isReady())) await new Promise((f) => setTimeout(f, 30))
      for (const p of programmi) { if (!valida()) return; if (p.isReady()) p.getUniforms(); await respira() }
      for (const x of trame) { if (!valida()) return; r.initTexture(x); this.trameSu.set(x, x.version); await respira() }
      await this.digerita() // le trame viaggiano in coda: a fermarsi sarebbe il primo fotogramma
    } finally { this.scaldando--; this.fluidità.azzera() }
  }
  /** Aspetta che la scheda grafica abbia finito quello che le si è mandato, senza fermare la pagina. */
  private async digerita(alPiù = 8000) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext, segno = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0), fine = performance.now() + alPiù
    if (!segno) return
    gl.flush()
    while (performance.now() < fine && !gl.isContextLost() && gl.getSyncParameter(segno, gl.SYNC_STATUS) !== gl.SIGNALED) await new Promise((f) => setTimeout(f, 15))
    gl.deleteSync(segno)
  }
  private scaldando = 0
  private trameSu = new WeakMap<THREE.Texture, number>()

  /** Cambia il tempo senza fermare il gioco: finché gli shader di quello nuovo non sono pronti resta quello di prima. */
  private cambiaTempo() {
    const turno = ++this.turnoTempo
    // se ci mette più di un attimo si dice: una rotella sopra l'auto, col tempo che sta arrivando
    const attesa = setTimeout(() => {
      const box = turno === this.turnoTempo && !this.landing ? $('.menu .vetrina', this.ui) : null
      if (!box) return
      // si aggiunge e basta: dentro la vetrina c'è anche la scheda dell'auto (menu.ts), che deve restare
      box.querySelector('.cambio-tempo')?.remove()
      box.insertAdjacentHTML('beforeend', `<div class="cambio-tempo"><i></i>${esc(NOMI_METEO[this.condizione])} in arrivo</div>`)
    }, 150)
    return (this.tempoInArrivo = (async () => {
      const [c, sf, opzioni] = this.tempoDi(this.veduta3D)
      await this.scalda({ tempo: { c, sf, opzioni } }).catch(console.error)
      clearTimeout(attesa)
      if (turno !== this.turnoTempo) return
      this.applicaMeteo()
      $('.cambio-tempo')?.remove()
    })())
  }
  private turnoTempo = 0
  private tempoInArrivo: Promise<void> = Promise.resolve()

  /** Nel menu, appena gli avversari sono arrivati, li si prepara: così a PARTI il semaforo si accende subito. */
  /** Mentre va il filmato: tempo, griglia e un disegno vero del menu, così «Corri» trova tutto già sulla scheda grafica. */
  private async sottoFilm() {
    const scena = this.scena, valida = () => this.landing && !this.veduta3D && this.scena === scena && this.stato === 'menu'
    trattieniAuto(false); this.preparaCorsa()
    await Promise.allSettled([this.cambiaTempo(), ...[...new Set(this.tutti.map((c) => c.modello.forma))].map((f) => caricaAuto(f))])
    if (!valida()) return
    await this.scalda().catch(console.error)
    if (!valida()) return
    this.coperto = false; this.prova3D = true
    try { this.ultimoT = performance.now(); this.fotogramma() } finally { this.prova3D = false }
  }
  private prova3D = false

  private async scaldaGriglia() {
    const scena = this.scena
    await Promise.allSettled([...new Set(this.tutti.map((c) => c.modello.forma))].map((f) => caricaAuto(f)))
    if (this.stato === 'menu' && !this.landing && !this.partendo && this.scena === scena) await this.scalda()
  }

  /** Chi ce l'ha con te in una gara sola: resta lo stesso finché non lo batti. */
  private puntaDiGara() { return PILOTI[((this.rally?.numero ?? this.pista.dati.numero ?? 0) + vintiInTutto()) % PILOTI.length].nome }
  /** I sette estratti per questa gara. Cambiano dopo ogni arrivo (`giro.sorteggio`): la qualifica, le ripartenze e una gara ripresa hanno gli stessi. */
  private sorteggio() { return estraiPiloti(`${this.rally?.id ?? this.pista.dati.id}·${memoria.leggi('giro.sorteggio') ?? 0}`, this.puntaDiGara(), RIVALI) }
  private nuovoSorteggio() { memoria.scrivi('giro.sorteggio', String((Number(memoria.leggi('giro.sorteggio')) || 0) + 1)) }

  /** I sette avversari della gara, ognuno con una delle sue auto: diversa a ogni tappa e mai due uguali in griglia. */
  private iscritti(): Iscritto[] {
    const giro = this.coppa ? coppaDi(this.coppa.id)!.numero : this.rally?.numero ?? this.pista.dati.numero ?? 0 // in una coppa sempre gli stessi, con la stessa auto
    // in gara si è in otto: il giocatore e sette piloti estratti a sorte. In coppa restano quelli dell'inizio
    const piloti = (this.coppa?.piloti ?? this.sorteggio()).map((n) => PILOTI.find((p) => p.nome === n)!), auto = schiera(piloti, this.forma, giro)
    // chi ha il colore scelto dal giocatore corre con una vernice di riserva
    return piloti.map((c, i) => ({ c: c.colore === this.io.colore ? { ...c, colore: '#4a5560' } : c, forma: auto[i] }))
  }

  /** `inizio`: dal menu, quindi con la qualifica (se è accesa); altrimenti si rifà quello che si stava correndo. */
  private async via(inizio = false): Promise<void> {
    if (this.partendo) return
    this.partendo = true
    this.partenze++
    schermoAcceso(true)
    radio.siSente(true)
    // «Riparti» a metà di una prova: si torna al primo settore
    if (this.rally && !this.pista.primo) { this.partendo = false; await this.avvia(this.prova!.id); return this.via() }
    if (inizio) { this.griglia = this.coppa ? grigliaCoppa(this.coppa) : null; this.inQualifica = this.modo === 'gara' && !this.rally && !this.coppa && !this.diretta && this.conQualifica }
    // il clic si vede subito, anche se le auto ci mettono un attimo
    const parti = $('.parti span') ?? $('.parti'); if (parti) { parti.textContent = 'In griglia'; $('.parti').setAttribute('aria-busy', 'true') }
    if (!this.rally || this.pista.primo) this.livelloCorsa = this.livello
    this.audio.avvia()
    this.io.forma = this.forma
    if (this.io.modello.forma !== this.forma) {
      congeda(this.io.modello)
      this.io.modello = creaAuto(this.io.colore, 7, false, this.forma)
      this.scena.scena.add(this.io.modello.gruppo)
      this.io.auto = this.autoGiocatore(this.forma) // anche come va, non solo com'è: può essere quella appena vinta
    }
    this.vestiIo()
    this.preparaCorsa()
    if (this.rally && this.gioco === 'gara') {
      this.corso = null; this.sim = null
      const prova = this.prova!
      try { if (this.piste.length !== prova.settori.length || this.piste[0].dati.id !== prova.settori[0].id) this.piste = (await Promise.all(prova.settori.map((s) => caricaTappa(s.id)))).map((x) => new Pista(x)) }
      catch (e) { console.error(e); this.partendo = false; if (parti) { radio.siSente(false); parti.textContent = 'La rete non risponde: riprova'; $('.parti').removeAttribute('aria-busy') } return }
      this.prenota()
    } else if (this.rally) {
      if (this.corso?.livello !== undefined && this.corso.livello !== this.livello) this.sim = null
      this.corso ??= { rally: this.rally.id, forma: this.forma, colore: this.colore, meteo: this.condizione, sfumature: this.vero?.condizione === this.condizione ? this.vero.sfumature : undefined, livello: this.livello, piloti: this.sorteggio(), miei: [], loro: [] }
      this.corso.livello = this.livello
      const prova = this.prova!
      if (!this.sim) void Promise.all(prova.settori.map((s) => caricaTappa(s.id))).then((d) => { if (this.prova === prova && !this.sim) this.sim = new Simulazione(d.map((x) => trattoDi(new Pista(x))), this.livello, 11, equipaggi(this.corso?.forma ?? this.forma, this.corso?.piloti)) }).catch(() => {})
      this.prenota()
    } else this.sim = this.gioco === 'qualifica' ? new Simulazione([{ pista: this.pista, punti: [this.pista.fineQualifica] }], this.livello, 11, this.iscritti()) : this.diretta ? null : this.simGiorno()
    this.tolti = 0; this.conteggio = { t: 0, n: 0 }; limitaA30(false); this.sceso = false
    await this.aspettaAuto()
    this.partendo = false
    if (this.caricando) return
    // nel menu (vetrina) gli avversari vengono nascosti: in gara devono tornare visibili
    for (const r of this.rivali) r.modello.gruppo.visible = true
    this.stato = 'via'
    this.scena.sfondoPanorama(false)
    this.meteo.riarma() // il tempo torna quello della partenza; il cambio previsto ricomincia
    this.attesa = 3.2
    this.audio.sospendi(false)
    this.fluidità.azzera()
    this.hud()
    if (this.diretta) {
      // il verde arriva insieme per tutti e due: si parte quando anche l'amico ha le auto in griglia
      this.attesa = 99
      this.avvisoDiretta(`Aspetto ${this.diretta.amico?.nome ?? 'il tuo amico'}`)
      this.diretta.pronto()
    } else if (inizio && conIntro()) {
      const d = this.pista.dati, R = this.rally, P = this.prova
      this.intro = new Intro(this.pista, this.ui, { numero: String(R?.numero ?? d.numero ?? '').padStart(2, '0'), nome: R?.nome ?? d.nome, colore: d.colore, su: suColore(d.colore), km: virgola(P?.km ?? d.lunghezza / 1000), coppa: this.targaCoppa() })
    } else this.dice('via')
  }
  /** la presentazione in volo prima del semaforo (intro.ts) */
  private intro: Intro | null = null
  private togliIntro() { if (this.intro) { this.intro.togli(); this.intro = null; this.camTaglio = false; this.fluidità.azzera(); this.posaCamera(0, true); if (this.stato === 'via') this.dice('via') } }

  /** La livrea vinta e scelta, sull'auto del giocatore (non nella sfida del giorno: lì l'auto è uguale per tutti). */
  private vestiIo() {
    const v = this.giorno ? undefined : this.vociLivree().find((x) => x.id === livreaScelta()), l = v && livreaDi(v)
    vesti(this.io.modello, l?.vinta ? l : null, this.io.colore)
    const pezzi = this.giorno ? {} : montati()
    monta(this.io.modello, pezzi); this.fumoMio = pezzi.fumo?.valore; this.fiammeMie = pezzi.fiamme?.valore
    this.clacsonMio = pezzi.clacson?.valore; this.scieMie = pezzi.scie?.valore
    this.ingressi.clacson = !!this.clacsonMio; this.ingressi.vesti()
  }
  private fiammeMie: string | undefined
  /** il clacson montato (premi.ts), e l'ultima volta che ha suonato: non più di due volte al secondo */
  private clacsonMio: string | undefined
  /** le scie luminose montate, e chi le disegna (una per scena: cambia con la tappa) */
  private scieMie: string | undefined
  private scie: { s: Scie; dove: THREE.Scene } | null = null
  private ultimoClacson = 0
  private suonaClacson(prova = false) {
    const ora = performance.now()
    if (!this.clacsonMio || ora - this.ultimoClacson < 450) return
    if (!prova && !(this.stato === 'corsa' || this.stato === 'via' || this.stato === 'arrivo')) return
    this.ultimoClacson = ora; this.audio.clacson(this.clacsonMio)
  }
  private marciaPrima = 1
  private fiammata() {
    if (!this.fiammeMie) return
    const m = this.io.modello, g = m.gruppo, s = Math.sin(g.rotation.y), c = Math.cos(g.rotation.y), e = m.scarico, v = this.stato === 'menu' ? 0 : this.io.auto.vx * 0.82
    this.scena.particelle.fiamma(g.position.x + s * e.z + c * e.x, g.position.y + e.y, g.position.z + c * e.z - s * e.x, s * (v - 3.4), c * (v - 3.4), coloreOra(this.fiammeMie))
  }
  /** il fumo colorato vinto, se è montato */
  private fumoMio: string | undefined
  /** Nel menu l'auto è ferma: una sbuffata dalle ruote dietro fa vedere il fumo appena scelto. */
  private provaFumo() {
    const a = this.io.modello.gruppo, m = this.io.modello, s = Math.sin(a.rotation.y), c = Math.cos(a.rotation.y)
    for (let i = 0; i < 36; i++) { const l = i % 2 ? 1 : -1; this.scena.particelle.fumo(a.position.x + s * m.dietro.z + c * m.dietro.x * l, a.position.y, a.position.z + c * m.dietro.z - s * m.dietro.x * l, 0.5 + Math.random() * 0.5, this.fumoMio && coloreOra(this.fumoMio)) }
  }
  private vociLivree(): VoceIndice[] { return [...this.indice, ...RALLY.map((r) => ({ id: r.id, nome: r.nome, numero: r.numero, colore: r.colore })), ...COPPE.map((c) => ({ id: c.id, nome: c.nome, numero: 100 + c.numero, colore: ORO })), BLUCELESTE].sort((a, b) => (a.numero ?? 99) - (b.numero ?? 99)) }

  private azione(a: 'ricomincia' | 'vista' | 'pausa' | 'audio' | 'strada' | 'radio' | 'clacson') {
    if (a === 'clacson') { this.suonaClacson(); return }
    // in diretta la corsa non si ferma e non si rifà da soli
    if (this.diretta && (this.stato === 'corsa' || this.stato === 'via' || this.stato === 'arrivo') && (a === 'ricomincia' || a === 'pausa')) { if (a === 'pausa' && !document.hidden && this.stato !== 'arrivo') this.chiediUscita(); return }
    if (this.intro) { if (a !== 'pausa' || !document.hidden) { this.intro.finita = true; return } this.togliIntro() }
    if ($('.cartolina')) return
    if (this.replay) {
      if (a === 'vista') { this.replay.comandi.cambia(); return }
      if (a === 'pausa') { this.fineReplay(); return }
      if (a === 'ricomincia') this.fineReplay()
    }
    if (a === 'strada' && this.stato === 'corsa' && this.io.arrivo === null && this.dissolvenza === 0) this.dissolvenza = 1
    if (a === 'vista') {
      const [v, nome] = VISTE[(VISTE.findIndex(([k]) => k === this.vista) + 1) % VISTE.length]
      this.vista = v; memoria.scrivi('giro.vista', v)
      if (this.stato === 'corsa' || this.stato === 'via') {
        // tutte e quattro, con quella scelta accesa: si capisce che è un giro e cosa viene dopo
        $('.nome-vista')?.remove()
        const t = document.createElement('div'); t.className = 'nome-vista'; t.setAttribute('role', 'status'); t.setAttribute('aria-label', `Telecamera: ${nome}`)
        t.innerHTML = `<small>Telecamera</small>${VISTE.map(([k, n]) => `<span class="${k === v ? 'scelta' : ''}">${n}</span>`).join('')}`
        this.ui.appendChild(t); t.addEventListener('animationend', () => t.remove())
      }
      this.aggiornaPulsanti()
      if (this.stato === 'pausa') { this.guardaDaFermo(); const t = $('.pausa-gioco [data-k=telecamera] em'); if (t) t.textContent = nome }
    }
    if (a === 'audio') { this.audio.alterna(); this.aggiornaPulsanti() }
    if (a === 'radio' && (this.stato === 'corsa' || this.stato === 'via')) {
      // spenta: riparte dall'ultima; accesa: la prima volta mostra la striscia, poi passa alla stazione dopo
      if (!radio.accesa) radio.accendi()
      else if ($('.striscia-radio', this.ui)) radio.passa(1)
      strisciaRadio(this.ui); this.aggiornaPulsanti()
    }
    if (a === 'ricomincia' && this.stato !== 'menu' && !((this.gioco === 'rally' || this.coppa) && this.stato === 'arrivo')) this.via()
    if (a === 'pausa') {
      if (this.stato === 'corsa' || this.stato === 'via') { this.statoPrimaPausa = this.stato; this.stato = 'pausa'; this.pausa() }
      else if (this.stato === 'pausa') this.riprendi()
    }
  }
  // ---------------------------------------------------------------- replay
  /** Il pulsante sul pannello d'arrivo. In una gara a settori si rivede l'ultimo. */
  private offriReplay() {
    const dove = $('.pannello.arrivo .bottoni', this.ui)
    if (!dove || !this.registro || this.registro.durata < 5) return
    const b = document.createElement('button')
    b.className = 'replay-b'; b.textContent = this.piste.length > 1 ? 'Replay del finale' : 'Replay'
    b.addEventListener('click', () => this.apriReplay())
    dove.insertBefore(b, dove.children[1] ?? null)
  }
  /** Il pulsante della cartolina: dopo una vittoria o un record. `esito` va scritto grande, `sotto` in piccolo. */
  private offriCartolina(esito: string, tempo: number, su?: HTMLButtonElement) {
    const dove = $('.pannello.arrivo .bottoni', this.ui), reg = this.registro
    if (!dove || !reg || reg.durata < 5) return false
    // con `su` non si aggiunge un pulsante: quello «Condividi» apre la cartolina, che si manda come foto (WhatsApp, Instagram…)
    const b = su ?? document.createElement('button')
    if (!su) { b.className = 'cartolina-b'; b.textContent = 'Cartolina' }
    b.addEventListener('click', () => {
      const d = this.pista.dati, nome = this.rally?.nome ?? d.nome, porte = d.porte.map((o) => ({ s: this.pista.sPorta(o), nome: o.nome })), a = new Auto(this.auto.c), c = { auto: a, cmd: fermo }, altri = this.tutti.map(() => new Auto())
      const voto = (t: number) => {
        if (!reg.posa(0, t, c, this.pista) || a.pos.s > this.fineCorsa - 1) return -1
        let v = Math.min(1, a.slittamento) * 1.6 + a.vx / 45 + Math.min(1, Math.abs(this.pista.curvatura(a.pos.s)) * 14) * 0.5
        for (const o of porte) if (a.pos.s > o.s - 34 && a.pos.s < o.s - 9) v += 0.9
        for (let i = 1; i < this.tutti.length; i++) { const o = { auto: altri[i], cmd: fermo }; if (reg.posa(i, t, o, this.pista)) { const dietro = a.pos.s - o.auto.pos.s; if (dietro > 4 && dietro < 22) v += 0.45 } }
        return v
      }
      const ts = momenti(reg, voto)
      apriCartolina(this.ui, { gara: `Gara ${this.rally?.numero ?? d.numero ?? ''} · ${nome}`, luogo: nome, esito, colore: d.colore, su: suColore(d.colore),
        sotto: `${tempoTesto(tempo)} · ${AUTO[this.forma].nome} · ${new Date().toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' })}` }, ts.length, (i) => this.scatta(ts[i], porte))
    })
    if (!su) dove.insertBefore(b, dove.children[1] ?? null)
    return true
  }
  /** Una foto del replay al secondo `t`: le auto tornano dov'erano, si disegna in grande e si rimette tutto com'era, nello
   *  stesso fotogramma (sullo schermo non si vede niente). */
  private scatta(t: number, porte: { s: number; nome: string }[]) {
    const reg = this.registro!, com = this.tutti.map((c) => ({ c, cmd: c.cmd, auto: { ...c.auto } as Partial<Auto>, dondola: { ...c.modello.aspetto.dondola } })), cam = this.camera, fov = cam.fov, p0 = cam.position.clone(), q0 = cam.quaternion.clone(), pr = this.renderer.getPixelRatio()
    const visti = this.tutti.map((c, i) => reg.posa(i, t, c, this.pista)), stato = this.stato
    this.stato = 'corsa'
    this.tutti.forEach((c) => { this.copiaPrec(c); Object.assign(c.modello.aspetto.dondola, { z: 0, x: 0 }) })
    this.disegnaTutte(1); this.tutti.forEach((c, i) => { if (!visti[i]) c.modello.gruppo.visible = false })
    const a = this.auto, s = Math.sin(a.θ), k = Math.cos(a.θ), lato = a.pos.d > 0 ? -1 : 1
    // tre quarti davanti, bassa, dentro le transenne; se lì c'è un avversario si sta più vicini
    let d = 8.6; for (; d > 5.4; d -= 0.8) { const x = a.x + s * d, z = a.z + k * d; if (!this.rivali.some((o, i) => visti[i + 1] && Math.hypot(o.auto.x - x, o.auto.z - z) < 4.2)) break }
    const f = this.pista.a(Math.min(a.pos.s + d, this.pista.lunghezza - 1)), dd = THREE.MathUtils.clamp(a.pos.d + lato * 2.7, -f.w / 2 + 0.55, f.w / 2 - 0.55)
    cam.clearViewOffset(); cam.position.set(f.x - f.tz * dd, Math.max(f.y, this.pista.quotaTerreno(f.x, f.z) - 0.2) + 1.25, f.z + f.tx * dd)
    cam.lookAt(a.x - s * 0.8, a.y + 1.15, a.z - k * 0.8); cam.fov = 44; cam.aspect = FOTO[0] / FOTO[1]; cam.updateProjectionMatrix()
    this.scena.cartelli.vista(false); this.scena.aggiorna(0, cam.position); this.scena.gente?.aggiorna(0, cam.position.x, cam.position.z, a as unknown as THREE.Vector3, false)
    this.renderer.setPixelRatio(1); this.renderer.setSize(FOTO[0], FOTO[1], false); this.effetti.dimensioni(FOTO[0], FOTO[1])
    if (!this.renderer.shadowMap.autoUpdate) this.renderer.shadowMap.needsUpdate = true
    this.effetti.disegna(0)
    const foto = document.createElement('canvas'); foto.width = FOTO[0]; foto.height = FOTO[1]; foto.getContext('2d')!.drawImage(this.renderer.domElement, 0, 0, FOTO[0], FOTO[1])
    const qui = porte.find((o) => a.pos.s > o.s - 45 && a.pos.s < o.s + 6)?.nome ?? (this.rally ? viaA(this.diario, a.pos.s)?.nome ?? '' : '')
    for (const { c, cmd, auto, dondola } of com) { Object.assign(c.auto, auto); c.cmd = cmd; Object.assign(c.modello.aspetto.dondola, dondola); this.copiaPrec(c) }
    this.stato = stato; cam.fov = fov; cam.position.copy(p0); cam.quaternion.copy(q0)
    this.renderer.setPixelRatio(pr); this.dimensioni(); this.disegnaTutte(1); this.effetti.disegna(0)
    return { foto, luogo: qui }
  }
  /** Il replay del record a cronometro, nell'archivio: la sola auto di chi gioca, con tre secondi dopo il traguardo. */
  private salvaReplayRecord(id: string, tempo: number) {
    const reg = this.registro, i = this.tutti.indexOf(this.io), forma = this.forma, colore = this.colore
    if (!reg || i < 0) return
    window.setTimeout(() => {
      if (reg.campioni < 30) return
      void salvaReplay(id, { tempo, forma, colore, quando: Date.now(), campioni: reg.campioni, dati: reg.colonna(i) })
    }, 3000)
  }
  /** «Rivedi il record» dal menu: l'auto e il colore di quel giorno, gli avversari spariti, e poi si torna al menu. */
  private async rivediRecord() {
    const d = this.pista.dati, rec = await leggiReplay(d.id)
    if (!rec || this.stato !== 'menu' || this.replay || this.pista.dati !== d) return
    const forma = this.forma, colore = this.colore
    const rimettiAuto = () => {
      if (this.forma !== forma) this.cambiaForma(forma)
      if (this.colore !== colore) { this.colore = colore; this.io.colore = COLORI_AUTO[colore]; this.io.modello.carrozzeria.color.set(this.io.colore); this.vestiIo() }
    }
    if (rec.forma in AUTO && rec.forma !== forma) this.cambiaForma(rec.forma as Forma)
    if (COLORI_AUTO[rec.colore] && rec.colore !== colore) { this.colore = rec.colore; this.io.colore = COLORI_AUTO[rec.colore]; this.io.modello.carrozzeria.color.set(this.io.colore); this.vestiIo() }
    const giorno = new Date(rec.quando).toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' })
    this.apriReplay(Registro.daColonna(rec.dati, rec.campioni), { esito: `Record ${tempoTesto(rec.tempo)} · ${giorno}`, dopo: () => { rimettiAuto(); this.preparaCorsa(); this.menu() } })
  }
  private dopoReplay: (() => void) | null = null
  private apriReplay(r = this.registro, dalMenu?: { esito: string; dopo: () => void }) {
    if (!r || this.replay || this.stato !== (dalMenu ? 'menu' : 'arrivo')) return
    this.dopoReplay = dalMenu?.dopo ?? null
    // la corsa resta ferma dov'è (gli altri possono essere ancora in strada) e poi riprende da lì
    const com = this.tutti.map((c) => ({ c, cmd: c.cmd, auto: { ...c.auto } as Partial<Auto> })), tetto = new THREE.Box3().setFromObject(this.io.modello.scocca).max.y - this.io.modello.gruppo.position.y
    const prima = document.activeElement as HTMLElement | null
    const io = this.io, esito = dalMenu?.esito ?? (this.gioco === 'gara' ? `${io.posto + 1}° · ${tempoTesto(io.arrivo ?? 0)}` : tempoTesto(io.arrivo ?? 0))
    const colore = this.pista.dati.colore, nuovo: InReplay = { reg: r, esito, dalMenu: !!dalMenu, t: 0, ferma: false, passo: 1, regia: new Regia(this.pista, this.fineCorsa, tetto, this.scena.elicotteri?.occhio ?? null), presenti: this.tutti.map(() => true),
      rimetti: () => { for (const { c, cmd, auto } of com) { Object.assign(c.auto, auto); c.cmd = cmd; this.copiaPrec(c) } prima?.focus({ preventScroll: true }) },
      comandi: comandiReplay(this.ui, r.durata, { rione: colore, su: suColore(colore) }, {
        pausa: () => (nuovo.ferma = !nuovo.ferma),
        vai: (t) => { nuovo.t = t; nuovo.regia.taglia(); this.scena.staccaSegni() },
        ripresa: () => { const i = RIPRESE.findIndex(([k]) => k === nuovo.regia.scelta), [k, nome] = RIPRESE[(i + 1) % RIPRESE_HOME.length]; nuovo.regia.scelta = k; nuovo.regia.taglia(); return nome },
        passo: () => { nuovo.passo = nuovo.passo === 1 ? 2 : nuovo.passo === 2 ? 0.5 : 1; return nuovo.passo === 0.5 ? '½×' : `${nuovo.passo}×` },
        esci: () => this.fineReplay(),
        video: conVideo() ? () => this.videoReplay() : undefined,
      }) }
    this.replay = nuovo
    this.stato = 'replay'
    this.ui.classList.add('in-replay')
    this.scena.staccaSegni()
  }
  /** Il video: gli ultimi dodici secondi della corsa, con la regia, alla velocità vera. */
  private videoReplay() {
    const r = this.replay, reg = r?.reg
    if (!r || !reg || r.video) return
    const fine = reg.durata - 0.25, t0 = Math.max(0, fine - 12)
    r.t = t0; r.ferma = false; r.passo = 1; r.regia.scelta = 'regia'; r.regia.taglia(); this.scena.staccaSegni()
    const t = { gara: this.pista.dati.nome, esito: r.esito, colore: this.pista.dati.colore, su: suColore(this.pista.dati.colore) }
    try { r.video = { rec: new Videoregistratore(this.renderer.domElement, this.audio.flusso(), t), fine } } catch (e) { console.error(e); return }
    r.comandi.registra(fine - t0)
    const v = r.video
    v.rec.finito.then((f) => { if (this.replay === r) { r.ferma = true; apriVideo(this.ui, f, t, () => { r.ferma = false }) } }).catch(console.error).finally(() => { if (r.video === v) r.video = undefined; r.comandi.registra(null) })
  }
  private fineReplay() {
    const r = this.replay
    if (!r) return
    r.video?.rec.ferma()
    this.replay = null
    r.comandi.togli(); this.ui.classList.remove('in-replay'); r.rimetti()
    this.scena.staccaSegni()
    this.camTaglio = false; this.accumulo = 0
    this.stato = r.dalMenu ? 'menu' : 'arrivo'
    const dopo = this.dopoReplay; this.dopoReplay = null
    if (r.dalMenu) dopo?.()
  }
  /** Un fotogramma di replay: ogni auto torna com'era in quel momento. */
  private passoReplay(dt: number) {
    const r = this.replay!, reg = r.reg
    if (!r.ferma) r.t += dt * r.passo
    if (r.video) { r.comandi.registra(Math.max(0, r.video.fine - r.t)); if (r.t >= r.video.fine) { r.video.rec.ferma(); r.ferma = true; r.t = r.video.fine } }
    if (r.t >= reg.durata) { this.fineReplay(); return }
    this.tutti.forEach((c, i) => {
      r.presenti[i] = reg.posa(i, r.t, c, this.pista)
      this.copiaPrec(c)
      const a = c.auto
      if (r.presenti[i] && !r.ferma && a.slittamento > 0.3 && Math.random() < a.slittamento * 0.4) this.scena.particelle.fumo(a.x - Math.sin(a.θ) * 1.3, a.y, a.z - Math.cos(a.θ) * 1.3, a.slittamento, c === this.io && this.fumoMio ? coloreOra(this.fumoMio) : undefined)
    })
    r.comandi.segna(r.t)
  }

  private riprendi() { this.stato = this.statoPrimaPausa; $('.pausa-gioco')?.remove(); this.audio.sospendi(false); this.fluidità.azzera() }

  // ---------------------------------------------------------------- ciclo
  private coperto = false
  private fotogramma() {
    const ora = performance.now()
    // sul telefono menu e presentazione a 30 fotogrammi al secondo, e anche la gara col risparmio batteria acceso
    const tetto = tettoFotogrammi(this.stato !== 'menu' && this.stato !== 'pausa')
    if (tetto && ora - this.ultimoT < 1000 / tetto - 3) return
    const dt = Math.min((ora - this.ultimoT) / 1000, 0.1)
    // il semaforo segue l'orologio vero anche quando i fotogrammi sono pochi (telefoni lenti, prove senza GPU)
    const dtVero = Math.min((ora - this.ultimoT) / 1000, 0.5)
    this.ultimoT = ora
    // in pausa la scena è ferma: basta averla disegnata una volta
    if (this.stato === 'pausa' && this.pausaDisegnata) return
    if (this.landing && !this.landing.inVista()) return
    // una schermata piena copre tutto (classifica, compositore, il filmato della presentazione): niente 3D sotto. Al ritorno la qualità non si ritocca
    if (document.querySelector('.classifiche, .crea') || this.landing?.film()) { if (!this.prova3D) { this.coperto = true; return } }
    if (this.coperto) { this.coperto = false; this.fluidità.azzera(); if (this.landing) void this.cambiaTempo() } // il filmato non va più: si torna al volo di giorno
    if (this.stato !== 'menu' && this.stato !== 'pausa') this.sim?.avanza(this.stato === 'arrivo' ? 8 : 2.5) // al semaforo non ruba il fotogramma

    if (this.stato !== 'via') this.togliIntro()
    if (this.stato === 'via' && !this.intro) {
      const prima = Math.ceil(this.attesa)
      const m = this.diretta?.manca()
      if (!this.diretta) this.attesa -= dtVero
      else if (m != null) { if (this.attesa > 50) this.avvisoDiretta(''); this.attesa = m }
      const dopo = Math.ceil(this.attesa)
      if (dopo !== prima && dopo >= 1 && dopo <= 3) { this.audio.semaforo(false); this.ingressi.vibraGara('rosso'); this.semaforo(4 - dopo) }
      if (this.attesa <= 0) { this.audio.semaforo(true); this.ingressi.vibraGara('verde'); this.semaforo(4); this.stato = 'corsa'; if (this.gioco !== 'qualifica' && !this.reazione) this.reazione = { verde: this.passi, detta: false }; this.ingressi.calibra(); this.avvisoRisparmio() }
    }

    const inCorsa = this.stato === 'corsa' || this.stato === 'arrivo'
    if (this.replay) this.passoReplay(dt)
    if (this.stato !== 'pausa' && this.stato !== 'replay') {
      this.accumulo += dt
      while (this.accumulo >= PASSO) {
        this.accumulo -= PASSO
        // i comandi si leggono a ogni passo di fisica, non a ogni fotogramma: l'auto risponde uguale su ogni schermo
        this.io.cmd = this.ingressi.leggi(PASSO)
        // gas automatico (impostazioni): si sterza soltanto, il freno toglie il gas
        if ((this.gasAuto || this.ingressi.senzaPulsanti) && this.stato === 'corsa') this.io.cmd = { ...this.io.cmd, gas: this.io.cmd.freno > 0 ? 0 : 1 }
        this.assistenza.gasAccorto = this.gasAuto || this.ingressi.senzaPulsanti
        for (const c of this.tutti) this.copiaPrec(c)
        if (this.stato === 'corsa' || this.stato === 'arrivo') this.passo()
      }
    }
    const α = inCorsa ? this.accumulo / PASSO : 1
    this.disegnaTutte(α)
    this.disegnaFantasma(α)
    this.scossa = Math.max(0, this.scossa - dt * 2.5)
    this.posaCamera(dt)
    const fermo = this.stato === 'pausa' || !!this.replay?.ferma
    anima(this.io.modello)
    const P = this.scena.particelle
    P.freddo = this.scena.stagione === 'inverno' ? 1 : this.scena.stagione === 'autunno' ? 0.4 : 0
    // nel menu il motore gira al minimo: qualche sbuffo dallo scarico
    if (this.stato === 'menu' && !this.landing && Math.random() < dt * (4 + 6 * P.freddo)) {
      const m = this.io.modello, g = m.gruppo.position, s = Math.sin(m.gruppo.rotation.y), c = Math.cos(m.gruppo.rotation.y), e = m.scarico
      P.scarico(g.x + s * e.z + c * e.x, g.y + e.y, g.z + c * e.z - s * e.x, -s * 1.1, -c * 1.1, this.fumoMio && coloreOra(this.fumoMio))
    }
    P.aggiorna(fermo ? 0 : dt)
    this.scena.aggiorna(fermo ? 0 : dt, this.camera.position)
    const treno = this.scena.ferrovia?.vicino; if (treno) suonoTreno.senti(treno.d, treno.v)
    this.scena.uccelli?.aggiorna(fermo ? 0 : dt, this.camera.position, this.tutti.map((c) => c.modello.gruppo.position))
    this.scena.pipistrelli?.aggiorna(fermo ? 0 : dt, this.camera.position)
    this.scena.lucciole?.aggiorna(fermo ? 0 : dt)
    this.scena.aggiornaTracce()
    if (this.scena.elicotteri) { const m = this.stato === 'menu' || !this.auto, a = m ? null : this.v3Elicottero.set(this.auto.x, this.auto.y, this.auto.z); this.scena.elicotteri.aggiorna(fermo ? 0 : dt, a, m ? null : [this.auto.pos.tx, this.auto.pos.tz], this.scena.festa.uNotte.value, m) }
    this.scena.gente?.aggiorna(dt, this.camera.position.x, this.camera.position.z, this.io?.modello.gruppo.position, this.io?.arrivo != null && this.stato === 'arrivo')
    if (!this.landing) this.suoni(dt)
    if (inCorsa || this.stato === 'via' || this.stato === 'settore') this.aggiornaHud(this.audio.marcia, dt)
    this.meteo.aggiorna(fermo ? 0 : dt, this.camera, this.tutti.map((c) => ({ auto: c.auto, modello: c.modello, mio: c === this.io })), this.vista, this.stato !== 'menu')
    // in galleria: la luce dentro (dove sta la camera), i fari e il rimbombo (dove sta l'auto)
    const gall = this.scena.gallerie
    if (gall) {
      gall.aggiorna(fermo ? 0 : dt, this.camera.position); gall.luce(this.scena.scena, this.scena.sole)
      const p = this.io?.auto.pos, dentro = p && this.stato !== 'menu' && this.pistaDi(this.io).galleria(p.s, -8) ? 1 : 0
      this.meteo.galleria += (dentro - this.meteo.galleria) * Math.min(1, dt * 3)
      this.audio.galleria(this.meteo.galleria)
    } else if (this.meteo.galleria) { this.meteo.galleria = 0; this.audio.galleria(0) }
    if (this.io && (this.scieMie || this.scie)) {
      const sc = this.scena.scena
      if (this.scie?.dove !== sc) this.scie = { s: new Scie(sc), dove: sc }
      this.scie.s.aggiorna(fermo ? 0 : dt, this.io.modello, this.scieMie, this.meteo.buio, this.camera)
    }
    if (!this.renderer.shadowMap.autoUpdate && this.renderer.shadowMap.enabled && this.scena.sole.shadow.intensity > 0) this.renderer.shadowMap.needsUpdate = (this.contaFotogrammi++ & 1) === 0
    // davanti all'obiettivo (lente.ts): gocce nelle riprese vicine sotto la pioggia, l'aria che tremola col caldo; nel
    // replay le inquadrature vicine mettono a fuoco la propria auto e sfocano il resto
    {
      const l = this.meteo.lente, r = this.replay && !this.landing && this.stato !== 'menu' ? this.replay : null, t = r?.regia.inquadratura
      const vicina = r ? t === 'bordo' || t === 'ruota' || t === 'seguito' : !this.landing && this.vista === 'dietro' && (this.stato === 'corsa' || this.stato === 'via' || this.stato === 'arrivo')
      this.effetti.obiettivo(dt, vicina ? l.pioggia : 0, THREE.MathUtils.clamp(this.auto.velocità / 45, 0, 1), this.landing ? 0 : l.caldo)
      this.effetti.aFuoco(r && this.io && (t === 'strada' || t === 'davanti' || t === 'ruota') ? this.io.modello.gruppo.position : null, this.camera.position)
    }
    this.effetti.disegna(dt)
    if (this.replay?.video?.rec.attivo) this.replay.video.rec.fotogramma()
    this.pausaDisegnata = this.stato === 'pausa'
    // qualità automatica: se in corsa si resta sotto i 45 fotogrammi al secondo, un gradino in meno
    if (this.stato === 'corsa') { this.conteggio.t += dtVero; this.conteggio.n++ }
    // già nel menu si misura (con più calma, perché si stanno scaricando le auto): così in gara si parte alla qualità giusta
    const inMenu = this.stato === 'menu' && !this.caricando && !document.hidden
    const lenti = !QUALITÀ_DATA && !this.scaldando && !tetto && (this.stato === 'corsa' || this.stato === 'via' || inMenu) ? this.fluidità.campiona(dt, inMenu ? 3 : 2) : 0
    if (lenti) {
      let r = this.effetti.alleggerisci(lenti) ?? (inMenu ? null : this.senzaOmbre())
      // sul telefono, finito quel che si può togliere a metà corsa: 30 fotogrammi fissi fino all'arrivo
      if (!r && !inMenu && èTelefono() && !aTrenta()) { limitaA30(true); r = '30 fotogrammi al secondo fissi' }
      if (!r && !inMenu && !èTelefono() && !this.sceso) { this.sceso = true; scendi(); r = 'dalla prossima tappa un gradino più leggera' }
      if (!inMenu) this.tolti++
      ricorda(this.renderer.getPixelRatio(), this.effetti.aoVoluta)
      this.effetti.disegna(0) // cambiare risoluzione svuota la tela: senza ridisegnare subito si vedrebbe un lampo nero
      if (r) console.info('Qualità automatica:', r)
    }
  }

  /** Motori, gomme e vento: il cambio automatico dell'audio dà anche la marcia del cruscotto. */
  private suoni(dt: number) {
    const a = this.auto, [wx, wz] = a.velMondo(), corre = this.stato === 'corsa' || this.stato === 'replay'
    const cmd = this.io.cmd
    const pietra = !!this.pista.dati.fondo?.some(([s0, s1]) => a.pos.s >= s0 && a.pos.s <= s1)
    if (this.stato === 'corsa' && !this.replay) {
      const v = a.velocità, botta = this.io.modello.aspetto.molla.botta
      if (botta > 22 && v > 5) this.ingressi.vibraGara('sobbalzo', (botta - 22) / 18)
      else if (v > 6 && Math.abs(a.pos.d) > a.pos.larghezza / 2 - 0.4) this.ingressi.vibraGara('bordo')
      else if (pietra && v > 8) this.ingressi.vibraGara('pietra')
    }
    const rivale = (c: Concorrente) => {
      const [rx, rz] = c.auto.velMondo()
      return { x: c.auto.x, z: c.auto.z, wx: rx, wz: rz, vx: c.auto.vx, gas: c.cmd.gas, freno: c.cmd.freno,
        slittamento: c.auto.slittamento, forma: c.forma }
    }
    this.audio.aggiorna(dt, {
      stato: this.stato === 'settore' || this.replay?.ferma ? 'pausa' : this.stato === 'replay' ? 'corsa' : this.stato,
      io: { x: a.x, z: a.z, wx, wz, vx: a.vx, gas: corre || this.stato === 'via' ? cmd.gas : 0, freno: corre ? cmd.freno : 0.5,
        slittamento: this.stato === 'via' ? 0 : a.slittamento, forma: this.forma, pietra },
      avanti: [this.camGuarda.x - this.camPos.x, this.camGuarda.z - this.camPos.z],
      rivali: this.rivali.filter((r) => (this.replay ? r.modello.gruppo.visible : this.qui(r))).map(rivale),
      vista: this.vista,
      strada: { dati: this.pista.dati, i: a.pos.i, d: a.pos.d },
      elicottero: this.scena.elicotteri?.dove ?? null,
    })
  }

  /** Dopo il traguardo: chi arriva prima va più in fondo, uno di qua e uno di là, sotto il podio. */
  private parcheggia(c: Concorrente): Comandi {
    const a = c.auto, pista = this.pistaDi(c), n = c.posto, passo = Math.min(5.6, (pista.fine - pista.traguardo - 12) / this.tutti.length), s = pista.fine - 3.4 - n * passo, manca = s - a.pos.s
    if (manca < 0.5 || (a.vx < 0.7 && manca < 3)) return a.vx > 0.7 ? { sterzo: 0, gas: 0, freno: 1, frenoAMano: false } : { sterzo: 0, gas: 0, freno: 0, frenoAMano: false }
    const q = pista.a(a.pos.s + 4 + a.vx * 0.35), d = (n % 2 ? 1 : -1) * Math.max(0, q.w / 2 - 1.65)
    const err = angolo(Math.atan2(q.x - q.tz * d - a.x, q.z + q.tx * d - a.z) - a.θ)
    const vMax = Math.min(14, Math.sqrt(2 * 5.5 * Math.max(0, manca - 0.4)))
    return { sterzo: Math.max(-1, Math.min(1, -err * 2.4 + a.r * 0.25)), gas: a.vx < vMax - 0.6 ? 0.45 : 0, freno: a.vx > 0.7 && a.vx > vMax ? Math.min(1, (a.vx - vMax) / 2) : 0, frenoAMano: false }
  }

  /** Sterzo per restare al centro della strada mentre l'auto si ferma. */
  private guidaDritto(a: Auto) {
    const q = this.pista.a(a.pos.s + 5 + a.vx * 0.5)
    return Math.max(-1, Math.min(1, -angolo(Math.atan2(q.x - a.x, q.z - a.z) - a.θ) * 2.4 + a.r * 0.25))
  }

  private copiaPrec(c: Concorrente) {
    const a = c.auto, d = c.modello.aspetto.dondola
    if (Math.hypot(a.x - c.prec.x, a.z - c.prec.z) > 3) c.salita = undefined // spostata: niente ammorbidimento da dov'era
    c.prec = { x: a.x, y: a.y, z: a.z, θ: a.θ, sterzo: a.sterzo, giri: a.giriRuote, ax: a.ax, ay: a.ay, salita: c.salita ?? salitaDi(a), dz: d.z, dx: d.x }
    c.salita = c.prec.salita + (salitaDi(a) - c.prec.salita) * 0.2
  }

  /** Gara lunga: passa un avversario al settore seguente, nello stesso punto della strada vera. */
  private avantiUnSettore(c: Concorrente) {
    const da = this.pistaDi(c), a = c.settore + 1 === this.quale ? this.pista : this.piste[c.settore + 1]
    passaSettore(c.auto, da, a)
    c.settore++
    this.copiaPrec(c)
  }

  /** Un avversario in un altro settore: stessa guida e stessa fisica, senza vederlo né sentirlo. */
  private passoLontano(c: Concorrente, t: number) {
    const p = this.pistaDi(c), a = c.auto
    c.cmd = c.arrivo !== null ? this.parcheggia(c) : c.pilota!.guida(p, this.rivali.filter((x) => x.settore === c.settore).map((x) => x.auto), PASSO)
    a.passo(c.cmd, p)
    a.pos = p.trova(a.x, a.z, a.pos.i)
    if (c.arrivo !== null) return
    if (p.ultimo) { if (a.pos.s >= p.traguardo) { c.arrivo = t; c.posto = this.tutti.filter((x) => x.arrivo !== null).length - 1 } }
    // chi insegue entra nel settore del giocatore appena la strada comincia, così lo si vede nello specchio
    else if (a.pos.s >= p.traguardo - (c.settore + 1 === this.quale ? INIZIO_SETTORE - 6 : 0)) this.avantiUnSettore(c)
  }

  private passo() {
    const tutte = this.tutti.filter((c) => this.qui(c)).map((c) => c.auto)
    const giàArrivato = this.io.arrivo !== null
    // il mio cronometro si ferma al traguardo, quello della gara va avanti finché arrivano gli altri
    if (giàArrivato) this.dopo++
    const t = (this.passi + this.dopo) * PASSO

    // la gara resta combattuta: chi è molto dietro spinge un po' di più, chi è molto avanti rallenta
    for (const r of this.rivali) {
      if (!r.pilota) continue // un amico in diretta non ha elastici
      r.pilota.elastico = giàArrivato ? 1 : elastico(this.metri(r) - this.metri(this.io) - (r.pilota.punta ? 0 : r.pilota.scarto), this.livello, !!r.pilota.punta)
    }

    for (const c of this.tutti) {
      if (!this.qui(c)) { this.passoLontano(c, t); continue }
      if (c.remoto) { this.diretta?.muovi(c.auto, PASSO, this.pista); vivi(c.modello, c.auto, PASSO, this.meteo.clima); continue }
      const arrivata = c.arrivo !== null
      let cmd: Comandi
      if (arrivata) cmd = this.aPortale ? { sterzo: this.guidaDritto(c.auto), gas: 0, freno: c.auto.vx > 0.7 ? 0.6 : 0, frenoAMano: false } : this.parcheggia(c)
      else if (c.pilota) cmd = c.pilota.guida(this.pista, tutte, PASSO)
      else cmd = this.assistenza.guida(c.cmd, c.auto, this.pista, PASSO, tutte)
      if (c.pilota) c.cmd = cmd
      const sPrima = c.auto.pos.s
      c.auto.passo(cmd, this.pista)
      vivi(c.modello, c.auto, PASSO, this.meteo.clima) // polvere, fango, neve, bozzi e molleggio
      for (const q of c.auto.contatti) this.scena.pieghe.premi(q)
      if (c.auto.urto) {
        const u = c.auto.urto
        if (!u.striscia) ammacca(c.modello, c.auto, u.x, u.z, -u.nx!, -u.nz!, u.forza)
        this.colpo(u, c === this.io, [], c)
      }
      if (c === this.io) this.controllaPorte(sPrima)
      if (!arrivata && this.gioco === 'qualifica' && c.auto.pos.s >= this.pista.fineQualifica) { c.arrivo = t; c.posto = 0; void this.fineQualifica(t); continue }
      // un avversario che esce dal settore si vede finché la strada c'è, poi continua nel seguente
      if (c !== this.io) { if (!this.pista.ultimo && c.auto.pos.s >= this.pista.lunghezza - 25) { this.avantiUnSettore(c); continue } }
      else if (!arrivata && !this.pista.ultimo && c.auto.pos.s >= this.pista.traguardo) { void this.cambiaSettore(); return }
      if (!arrivata && this.pista.ultimo && c.auto.pos.s >= this.fineCorsa) {
        c.arrivo = this.diretta ? this.diretta.arrivato() : t; c.posto = this.tutti.filter((x) => x.arrivo !== null).length - 1
        if (c === this.io) this.arrivo()
      }
    }
    for (const u of urtiTraAuto(tutte)) {
      const coppia = u.tra!.map((k) => this.tutti.find((c) => c.auto === tutte[k])!)
      const mio = coppia.includes(this.io)
      if (!u.striscia) coppia.forEach((c, k) => { const v = k ? 1 : -1; ammacca(c.modello, c.auto, u.x, u.z, u.nx! * v, u.nz! * v, u.forza) })
      this.colpo(u, mio, coppia)
    }
    for (const c of this.tutti) if (this.qui(c)) c.auto.pos = this.pista.trova(c.auto.x, c.auto.z, c.auto.pos.i)
    if (this.gioco === 'gara') this.segnaPassaggi(t)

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

    if (this.diretta && (this.passi + this.dopo) % 6 === 0 && this.dopo < 1200) this.diretta.dico(this.auto)
    if (!giàArrivato) {
      this.passi++
      if (this.passi % 15 === 0) { this.duello(); this.battiOre() }
      if (this.gioco === 'crono' || this.sfidabile) this.registratore.registra(this.auto.x, this.auto.y, this.auto.z, this.auto.θ)
      // sfida del giorno: il passaggio a ogni confine di settore (l'ultimo è l'arrivo)
      while (this.passaggiGiorno.length < this.confini.length - 1 && this.auto.pos.s >= this.confini[this.passaggiGiorno.length]) this.passaggiGiorno.push(this.passi * PASSO)
    }

    if (this.dopo < 180 && this.gioco !== 'qualifica') (this.registro ??= new Registro(this.tutti.length)).passo(this.tutti, (i) => this.qui(this.tutti[i]))

    // a ogni cambiata, le fiamme vinte
    if (this.fiammeMie && this.audio.marcia !== this.marciaPrima && this.io.auto.vx > 7) this.fiammata()
    this.marciaPrima = this.audio.marcia
    // segni delle gomme posteriori, fumo delle gomme e dello scarico, per tutte le auto
    const cam = this.camera.position
    this.tutti.forEach((c, n) => {
      const a = c.auto, s = Math.sin(a.θ), co = Math.cos(a.θ), m = c.modello, tinta = c === this.io && this.fumoMio ? coloreOra(this.fumoMio) : undefined
      // le impronte sulla neve e le scie sul bagnato: solo delle auto che si possono vedere, e che si muovono
      const vicina = a.vx > 1.5 && (a.x - cam.x) ** 2 + (a.z - cam.z) ** 2 < 300 * 300
      for (const [k, lato] of [[0, -1], [1, 1]] as const) {
        const x = a.x + s * m.dietro.z + co * m.dietro.x * lato, z = a.z + co * m.dietro.z - s * m.dietro.x * lato
        this.scena.impronta(x, a.y, z, n * 2 + k, vicina ? Math.min(1, a.slittamento) : -1)
        // il fumo colorato si vince per vederlo: esce anche nelle partenze, nelle frenate e nelle curve tirate
        if (tinta && Math.random() < (a.vx < 9 && c.cmd.gas > 0.6 ? 0.55 : a.vx > 6 && c.cmd.freno > 0.6 ? 0.4 : a.slittamento > 0.1 ? 0.5 : 0)) this.scena.particelle.fumo(x, a.y, z, 0.75 + a.slittamento * 0.25, tinta)
        if (a.slittamento > 0.3) {
          this.scena.segno(x, a.y, z, n * 2 + k, a.slittamento)
          // il fumo vero viene quando la gomma gira a vuoto davvero: una partenza normale ne fa appena uno sbuffo
          if (!tinta && Math.random() < (a.slittamento - 0.3) * 0.55) {
            // sul porfido più polvere che fumo
            if (this.pista.dati.fondo?.some(([s0, s1]) => a.pos.s >= s0 && a.pos.s <= s1)) this.scena.particelle.polvere(x, a.y, z, a.slittamento)
            else this.scena.particelle.fumo(x, a.y, z, a.slittamento)
          }
        } else this.scena.segno(x, a.y, z, n * 2 + k, c.cmd.freno > 0.7 && a.vx > 8 ? 0.42 : 0) // una frenata forte lascia due righe più leggere
      }
      // le foglie secche ai bordi si alzano al passaggio
      const secche = this.scena.veste.secche
      if (secche > 0.2 && a.vx > 9 && Math.random() < secche * a.vx * 0.022 && this.scena.sollevaFoglie(a.pos.s, a.pos.d)) {
        const lato = a.pos.d > 0 ? 1 : -1
        this.scena.particelle.foglia(a.x - s * 1.6 + co * lato * (0.8 + Math.random()), a.y, a.z - co * 1.6 - s * lato * (0.8 + Math.random()), s * a.vx * 0.28, co * a.vx * 0.28)
      }
      // sbuffo dallo scarico quando si dà gas da fermi o a bassa velocità
      const gas = c.cmd.gas
      // come un'auto vera: quasi niente al minimo e in velocità, uno sbuffo quando si dà gas per partire; col freddo si vede di più.
      // Gli avversari la metà, se no otto auto in griglia fanno nebbia
      const fr = this.scena.particelle.freddo
      const sbuffa = (a.vx < 9 ? (0.01 + 0.14 * gas * (1 - a.vx / 9)) * (1 + 0.6 * fr) : fr * 0.02 * gas) * (c === this.io ? 1 : 0.5)
      if (Math.random() < (tinta ? Math.max(sbuffa, 0.3) : sbuffa) * PASSO * 60) {
        const e = m.scarico
        this.scena.particelle.scarico(a.x + s * e.z + co * e.x, a.y + e.y, a.z + co * e.z - s * e.x, s * (a.vx * 0.55 - 1.2), co * (a.vx * 0.55 - 1.2), tinta)
      }
    })
  }

  // ---------------------------------------------------------------- chi ce l'ha con te (rivali.ts) e le ore dei campanili
  private nemico = ''
  private v3Elicottero = new THREE.Vector3()
  private dette = new Set<Momento>()
  private ultimaBattuta = -99
  /** il rivale è davanti? null finché non si è capito */
  private davanti: boolean | null = null
  /** Il rivale parla: una volta sola per ogni momento, e mai due battute attaccate. */
  private dice(m: Momento) {
    const box = $('.cartigli', this.ui), t = this.passi * PASSO
    if (!box || this.gioco !== 'gara' || !this.nemico || this.dette.has(m) || (m !== 'via' && t - this.ultimaBattuta < 9)) return
    this.dette.add(m); this.ultimaBattuta = t
    const [v, p] = duelli(this.nemico), el = document.createElement('div')
    el.className = 'cartiglio'
    el.innerHTML = parla(this.nemico, battuta(this.nemico, m, v + p), m === 'via' ? (v + p ? `Ce l’ha con te, siete ${v} a ${p}` : 'Ce l’ha con te') : '')
    box.appendChild(el)
    setTimeout(() => el.classList.add('via'), m === 'via' ? 4600 : 3000)
    setTimeout(() => el.remove(), m === 'via' ? 5200 : 3600)
  }
  /** Quattro volte al secondo: chi è davanti fra me e il rivale? Il sorpasso conta quando ci sono quattro metri. */
  private duello() {
    const r = this.gioco === 'gara' ? this.rivali.find((x) => x.nome === this.nemico) : null
    if (!r || this.passi * PASSO < 6) return
    const d = this.metri(r) - this.metri(this.io)
    if (Math.abs(d) < 4) return
    const ora = d > 0
    if (this.davanti !== null && ora !== this.davanti && this.qui(r)) this.dice(ora ? 'passa' : 'passato')
    this.davanti = ora
  }
  private campanili: { x: number; z: number; nota: number }[] = []
  private suonate = new Set<string>()
  private ultimeOre = -99
  private ultimoQuarto = -1
  /** Chi sta suonando: il volume segue la distanza dall'auto finché le campane non tacciono. */
  private voci: { g: GainNode; x: number; z: number; fino: number }[] = []
  private voce(c: { x: number; z: number }, secondi: number) {
    const g = suonoFolla.campanile()
    if (g) this.voci.push({ g, x: c.x, z: c.z, fino: performance.now() + (secondi + 8) * 1000 })
    return g ?? undefined
  }
  /** Le campane seguono l'orologio di Lecco: ai quarti il din-don, all'ora i rintocchi (ribattuti dopo un po', come
   *  si usa qui), a mezzogiorno a distesa; di notte tacciono. Suonano i due campanili più vicini, mai insieme. Passando
   *  accanto a un campanile, se l'ultima ora è fresca (meno di un quarto fa) la si sente battere lì. */
  private battiOre() {
    const a = this.auto, t = this.passi * PASSO, adesso = performance.now()
    this.voci = this.voci.filter((v) => {
      const d = Math.hypot(v.x - a.x, v.z - a.z)
      v.g.gain.setTargetAtTime(Math.min(1.2, 1.25 / (1 + (d / 110) ** 2)), v.g.context.currentTime, 0.25)
      if (adesso < v.fino) return true
      v.g.disconnect(); return false
    })
    const [h, m, sec] = oraDiLecco(), notte = h >= 23 || h < 7
    if (notte || !this.campanili.length) return
    const quarto = h * 4 + Math.floor(m / 15), n = h % 12 || 12
    if (m % 15 === 0 && sec < 20 && quarto !== this.ultimoQuarto) {
      this.ultimoQuarto = quarto
      const vicini = [...this.campanili].sort((p, q) => Math.hypot(p.x - a.x, p.z - a.z) - Math.hypot(q.x - a.x, q.z - a.z)).slice(0, 2).filter((c) => Math.hypot(c.x - a.x, c.z - a.z) < 1500)
      vicini.forEach((c, i) => {
        const fra = i ? 2.5 + Math.random() * 4 : 0, q = m / 15
        if (q) { const v = this.voce(c, fra + q * 2.4 + 5); suonoFolla.quarti(q, c.nota, v, fra); return }
        const ore = n * 1.7, v = this.voce(c, fra + 2 * ore + 7 + (h === 12 ? 50 : 0))
        suonoFolla.ore(n, c.nota, 0.95, v, fra); suonoFolla.ore(n, c.nota, 0.95, v, fra + ore + 5)
        if (h === 12 && i === 0) suonoFolla.distesa(c.nota, 45, v, fra + 2 * ore + 8)
      })
      this.ultimeOre = t
      return
    }
    if (t - this.ultimeOre < 30 || m >= 15) return
    for (const c of this.campanili) {
      const d = Math.hypot(c.x - a.x, c.z - a.z), k = `${Math.round(c.x)},${Math.round(c.z)}`
      if (d > 90 || this.suonate.has(k)) continue
      this.suonate.add(k); this.ultimeOre = t
      suonoFolla.ore(n, c.nota, 0.95, this.voce(c, n * 1.7 + 3))
      return
    }
  }
  private fuochi: ReturnType<typeof creaFuochi> | null = null
  /** La coppa è vinta: fuochi d'artificio sulla strada appena fatta (è lì che guarda la camera d'arrivo). */
  private festeggia() {
    if (menoMovimento()) return
    const L = this.fineCorsa, P = this.pista, punti = [55, 75, 95].map((d) => P.a(Math.max(5, L - d))).map((a) => ({ x: a.x, y: a.y, z: a.z }))
    const f = creaFuochi(punti, this.scena.festa, this.pista.dati.colore, this.q.nome === 'bassa', innerWidth < innerHeight ? 1.35 : 1), r = this.renderer, scena = this.scena, era = r.getRenderTarget()
    this.fuochi = f; this.ui.classList.add('in-festa')
    // lo shader si prepara prima di mostrarli: niente scatto sul traguardo
    r.setRenderTarget(this.effetti.composer?.inputBuffer ?? null)
    const pronti = r.compileAsync(f.pezzo, this.camera, scena.scena)
    r.setRenderTarget(era)
    void pronti.catch(() => {}).then(() => {
      if (this.fuochi !== f || this.scena !== scena) return
      scena.scena.add(f.pezzo); f.via()
      for (const s of f.scoppi) { const d = Math.hypot(s.x - this.auto.x, s.y - this.auto.y, s.z - this.auto.z); suonoFolla.scoppio(s.t + d / 340, Math.min(0.9, 45 / d)) }
      setTimeout(() => { if (this.fuochi === f) { f.togli(); this.fuochi = null } }, (f.scoppi[f.scoppi.length - 1].t + 4) * 1000)
    })
  }

  private colpo(u: Urto, mio: boolean, coppia: Concorrente[] = [], solo?: Concorrente) {
    if (mio && !u.striscia && u.forza > 0.3 && this.io.arrivo === null && coppia.some((c) => c.nome === this.nemico)) this.dice('urto')
    const dist = Math.hypot(u.x - this.auto.x, u.z - this.auto.z), y = coppia[0]?.auto.y ?? (mio ? this.auto.y : this.pista.trova(u.x, u.z).y), P = this.scena.particelle
    if (solo) {
      // contro le transenne: scintille nel verso della corsa, pezzi e polvere solo se la botta è forte
      const [wx, wz] = solo.auto.velMondo(), dove = this.pista.trova(u.x, u.z), riparo = riparoIn(this.scena.protezioni, dove.s, Math.sign(dove.d) || 1)
      // gomme e paglia non fanno scintille; la paglia si sbriciola
      if (!riparo && (!u.striscia || Math.random() < 0.5)) P.scintille(u.x, y, u.z, u.striscia ? 0.05 : u.forza, wx, wz)
      if (riparo === 'paglia' && !u.striscia) for (let k = 0; k < 3 + u.forza * 8; k++) P.polvere(u.x, y + 0.4, u.z, u.forza * 0.6)
      if (!u.striscia && u.forza > 0.22) { P.detriti(u.x, y, u.z, wx, wz, solo.colore, u.forza * 0.8); for (let k = 0; k < 2 + u.forza * 5; k++) P.polvere(u.x, y + 0.2, u.z, u.forza) }
      if (dist < 40) { if (u.striscia) this.audio.struscia(mio ? 1 : 0.4, solo.auto.velocità); else if (riparo) this.audio.riparo(u.forza * (mio ? 1 : 0.5), riparo === 'paglia'); else this.audio.transenna(u.forza * (mio ? 1 : 0.5)) }
      if (u.striscia) { if (mio) { this.scossa = Math.max(this.scossa, 0.12); this.ultimoUrto = this.passi * PASSO } return }
    } else if (u.striscia) {
      if (Math.random() < 0.4) P.scintille(u.x, y, u.z, -0.25)
      if (dist < 40 && Math.random() < 0.2) this.audio.urto(0.12)
      return
    }
    if (!solo) P.scintille(u.x, y, u.z, u.forza)
    // fra auto volano pezzi di plastica e vetro dei due colori, e un po' di polvere
    for (const c of coppia) { const [wx, wz] = c.auto.velMondo(); P.detriti(u.x, y, u.z, wx, wz, c.colore, u.forza) }
    if (coppia.length && u.forza > 0.3) for (let k = 0; k < 3; k++) P.polvere(u.x, y + 0.2, u.z, u.forza)
    if (mio) {
      this.ultimoUrto = this.passi * PASSO
      this.scossa = Math.max(this.scossa, u.forza * (document.documentElement.classList.contains('meno-movimento') ? 0.25 : 1))
      this.ingressi.vibra(u.forza)
      if (!document.documentElement.classList.contains('meno-movimento') && u.nx !== undefined) {
        // verso opposto alla spinta che ha preso l'auto: chi guarda resta un attimo indietro
        const v = (coppia[0] === this.io || solo ? 1 : -1) * u.forza * 3.2
        this.rinculo.vx += u.nx * v; this.rinculo.vz += u.nz! * v
      }
    }
    if (dist < 40 && !solo) this.audio.urto(u.forza * (mio ? 1 : 0.5), undefined, coppia.length > 0)
  }

  private controllaPorte(sPrima: number) {
    if (this.io.arrivo !== null) return
    // le attività vere lungo la strada: un cartiglio piccolo quando ci si passa davanti
    for (const v of this.scena.attivita?.passaggi ?? []) if (sPrima < v.s - 12 && this.auto.pos.s >= v.s - 12) this.cartiglioAttivita(v.a.nome, v.a.riga, v.lato, v.a.colori[2])
    const a = this.auto, porte = this.pista.dati.porte, t = this.passi * PASSO
    while (this.prossimaPorta < this.scena.porte.length && a.pos.s >= this.scena.porte[this.prossimaPorta].s && sPrima < this.scena.porte[this.prossimaPorta].s + 5) {
      const p = porte[this.prossimaPorta]
      const pulita = t - this.ultimoUrto > 2.5
      if (this.rally) { this.intertempo(t); this.porteFatte.push({ nome: p.nome, pulita }); this.audio.campanella(); this.prossimaPorta++; continue }
      if (pulita && this.gioco === 'crono') this.bonus += BONUS_PORTA
      this.porteFatte.push({ nome: p.nome, pulita })
      this.audio.campanella()
      this.cartiglio(p.nome, RIONI[this.pista.dati.id]?.luoghi[p.nome] ?? p.riga, pulita)
      this.prossimaPorta++
    }
  }

  /** Passaggio a un intertempo: il distacco dal migliore degli altri, se la simulazione è già arrivata lì. */
  private intertempo(t: number) {
    const n = this.passaggi.push(t) - 1, altri = (this.sim?.tempi ?? []).map((x) => x[n]).filter((x) => x !== undefined)
    const box = $('.confronto', this.ui)
    if (!box || !altri.length) return
    const d = t - Math.min(...altri)
    box.textContent = `${d > 0 ? '+' : '−'}${virgola(Math.abs(d))} ${d > 0 ? 'dal primo' : 'sul secondo'}`
    box.className = `confronto ${d > 0 ? 'dietro' : 'avanti'}`
    setTimeout(() => { if (box.isConnected) { box.textContent = ''; box.className = 'confronto' } }, 4500)
  }

  /** Ogni PASSO_DISTACCO metri, il momento in cui ognuno ci è passato: i distacchi si leggono da qui, come ai rilevamenti in TV. */
  private segnaPassaggi(t: number) {
    for (const c of this.tutti) {
      if (c.arrivo !== null) continue
      let h = this.storico.get(c)
      const k = Math.floor(this.metri(c) / PASSO_DISTACCO)
      if (!h) { h = { t: [], ultimo: k }; this.storico.set(c, h) }
      for (let j = h.ultimo + 1; j <= k; j++) h.t[j] = t
      if (k > h.ultimo) h.ultimo = k
    }
  }

  /** Secondi fra me e un altro: positivo se l'altro è dietro. Null se non si sa ancora (appena partiti, settore ripreso). */
  private distacco(c: Concorrente): number | null {
    if (c === this.io || c.arrivo !== null || this.io.arrivo !== null) return null
    const io = this.storico.get(this.io), lui = this.storico.get(c)
    if (!io || !lui) return null
    const t = (this.passi + this.dopo) * PASSO
    if (this.metri(c) <= this.metri(this.io)) {
      const quando = io.t[lui.ultimo]
      return quando === undefined ? null : t - quando
    }
    const quando = lui.t[io.ultimo]
    return quando === undefined ? null : -(t - quando)
  }

  /** Il tempo di reazione al semaforo verde: dal verde al primo colpo di gas vero. Lo si dice una volta sola, sotto il cronometro. */
  private guardaReazione() {
    const r = this.reazione
    if (!r || r.detta || this.stato !== 'corsa') return
    const dopo = (this.passi - r.verde) * PASSO
    if (this.io.cmd.gas < 0.5 && dopo < 3) return
    r.detta = true
    if (this.gasAuto || this.ingressi.senzaPulsanti || dopo >= 3) return // col gas automatico la reazione non è tua
    const box = this.hudEl.confronto
    if (!box?.isConnected || box.textContent) return
    box.textContent = `Reazione al via ${virgola(dopo, 2)} s`
    box.className = `confronto ${dopo < 0.35 ? 'avanti' : 'dietro'}`
    setTimeout(() => { if (box.isConnected && box.textContent?.startsWith('Reazione')) { box.textContent = ''; box.className = 'confronto' } }, 3500)
  }

  /** Un'auto che ti affianca o ti sta per affiancare: una freccia sul bordo dello schermo da quella parte, come lo specchietto. */
  private guardaFianchi() {
    const a = this.auto, fx = Math.sin(a.θ), fz = Math.cos(a.θ), L = this.auto.c.mezzaLunga
    let sx = 0, dx = 0
    if (this.stato === 'corsa' && this.io.arrivo === null && Math.abs(a.vx) > 4 && this.vista !== 'alto') for (const c of this.tutti) {
      if (c === this.io || !this.qui(c) || !c.modello.gruppo.visible) continue
      const ex = c.auto.x - a.x, ez = c.auto.z - a.z
      const lungo = ex * fx + ez * fz, lato = ex * fz - ez * fx // lato > 0: a sinistra di chi guida
      if (lungo > L * 1.2 || lungo < -L * 3.2 || Math.abs(lato) > 5 || Math.abs(lato) < 0.6) continue
      const v = Math.min(1, 1.15 - Math.abs(lato) / 6) * (lungo > -L * 1.5 ? 1 : 0.55)
      if (lato > 0) sx = Math.max(sx, v); else dx = Math.max(dx, v)
    }
    this.scriviHud('fsx', this.hudEl.fiancoSx, sx.toFixed(2), 'opacità')
    this.scriviHud('fdx', this.hudEl.fiancoDx, dx.toFixed(2), 'opacità')
  }

  /** Classifica in questo momento: prima chi è arrivato (per tempo), poi chi è più avanti. */
  private classifica() {
    return [...this.tutti].sort((a, b) => {
      if (a.arrivo !== null && b.arrivo !== null) return a.arrivo - b.arrivo
      if (a.arrivo !== null) return -1
      if (b.arrivo !== null) return 1
      return this.metri(b) - this.metri(a)
    })
  }

  // ---------------------------------------------------------------- disegno
  private disegnaTutte(α: number) {
    for (const c of this.tutti) {
      const a = c.auto, m = c.modello, p = c.prec
      if (this.replay) { m.gruppo.visible = this.replay.presenti[this.tutti.indexOf(c)]; if (!m.gruppo.visible) continue }
      else if (this.piste.length && this.stato !== 'menu') { m.gruppo.visible = this.qui(c); if (!m.gruppo.visible) continue }
      const dθ = angolo(a.θ - p.θ)
      m.gruppo.position.set(p.x + (a.x - p.x) * α, p.y + (a.y - p.y) * α, p.z + (a.z - p.z) * α)
      m.gruppo.rotation.order = 'YXZ'
      // beccheggio con la pendenza, rollio in curva, affondata in frenata
      // tutto a metà strada fra due passi di fisica, come la posizione: a 120 Hz ruote e scocca non vanno a scatti
      const fra = (da: number, a: number) => da + (a - da) * α, dn = m.aspetto.dondola
      m.gruppo.rotation.set(fra(p.salita, c.salita ?? p.salita), p.θ + dθ * α, 0)
      m.scocca.rotation.z = THREE.MathUtils.clamp(fra(p.ay, a.ay) * 0.012, -0.07, 0.07) + fra(p.dz, dn.z)
      m.scocca.rotation.x = THREE.MathUtils.clamp(-fra(p.ax, a.ax) * 0.006, -0.04, 0.04) + fra(p.dx, dn.x)
      // le ruote girano col loro raggio vero (la fisica conta i giri di una ruota da 0,29 m). Fra un fotogramma e l'altro non
      // avanzano più di RUOTA_PER_FOTOGRAMMA: oltre, l'occhio le vede ferme o girare all'indietro, come le carrozze nei film
      const u = m.gruppo.userData as { giri?: number[]; visti?: number[]; prima?: number; mosso?: number }
      const vero = fra(p.giri, a.giriRuote) * 0.29 / m.raggio, veri = [vero, vero - a.fermoDietro * 0.29 / m.raggio]
      u.giri ??= [...veri]; u.visti ??= [...veri]
      for (let k = 0; k < 2; k++) { u.visti[k] += Math.max(-RUOTA_PER_FOTOGRAMMA, Math.min(RUOTA_PER_FOTOGRAMMA, veri[k] - u.giri[k])); u.giri[k] = veri[k] }
      // il mosso sale dove la rotazione vera comincia a superare quella che si può mostrare
      u.mosso = (u.mosso ?? 0) + (Math.min(1, Math.max(0, (Math.abs(veri[0] - (u.prima ?? veri[0])) - 0.3) / 0.5)) - (u.mosso ?? 0)) * 0.25
      m.mosso(u.mosso)
      u.prima = veri[0]
      const st = fra(p.sterzo, a.sterzo)
      m.ruote.forEach((r, k) => { r.rotation.x = u.visti![k < 2 ? 0 : 1] })
      for (const f of m.anteriori) f.rotation.y = st
      // luci: stop in frenata, retromarcia, frecce lampeggianti (quattro frecce dopo l'arrivo)
      const indietro = a.vx < -0.3
      m.stop.emissiveIntensity = c.cmd.freno > 0 && !indietro ? 3.2 : 0.35
      m.retro.emissiveIntensity = indietro ? 2.2 : 0
      const lampo = Math.floor(performance.now() / 380) % 2 === 0
      const quattro = c.arrivo !== null && !this.replay
      const sx = quattro || (a.velocità < 9 && c.cmd.sterzo < -0.45), dx = quattro || (a.velocità < 9 && c.cmd.sterzo > 0.45)
      m.frecce[0].emissiveIntensity = sx && lampo ? 2.6 : 0
      m.frecce[1].emissiveIntensity = dx && lampo ? 2.6 : 0
      if (c === this.io && this.stato === 'menu') {
        const k = (performance.now() - this.entrata) / 1000
        if (k < 0.8 && (k < 0.22 || (k > 0.42 && k < 0.64))) { m.frecce[0].emissiveIntensity = m.frecce[1].emissiveIntensity = 2.8 }
      }
    }
    const g = this.io.modello.gruppo.position
    this.scena.seguiOmbra(g.x, g.y, g.z)
  }

  private disegnaFantasma(α: number) {
    if (!this.fantasma || !this.recFantasma) return
    const f = this.stato === 'corsa' ? posaFantasma(this.recFantasma, this.passi + α) : null
    this.fantasma.gruppo.visible = !!f
    if (f) {
      this.fantasma.gruppo.position.set(f.x, f.y, f.z); this.fantasma.gruppo.rotation.y = f.θ
      // di notte (e nella nebbia) un orlo di luce, perché la sagoma trasparente si legga anche al buio
      const c = this.condizione as string, notte = /^notte/.test(c) ? 1 : c === 'tramonto' ? 0.5 : c === 'nebbia' || c === 'pioggia' ? 0.25 : 0
      illuminaFantasma(this.fantasma.gruppo, `#${this.fantasma.carrozzeria.color.getHexString()}`, forzaOrlo(notte, c === 'nebbia'))
    }
  }

  /** Menu: camera un po' alta e stretta intorno all'auto ferma sulla partenza, come in una vetrina.
   *  L'auto finisce al centro di `.vetrina` (spostando il centro dell'immagine) e grande quanto il riquadro. */
  /** Apre la pagina di presentazione sopra il gioco (che intanto si carica o resta fermo nel menu). */
  presenta() {
    radio.siSente(false)
    segnaTappa(null) // la presentazione è l'indirizzo nudo
    this.ui.inert = true
    this.volo = 0; this.voloAuto = this.voloRipresa = -1
    // una strada che con ogni probabilità si aprirà fra poco: si scarica mentre si guarda la presentazione
    addEventListener('giro:arriva', (e) => {
      const id = (e as CustomEvent<string>).detail
      void this.pronto.then(() => {
        if (!this.landing || this.scorta || this.pista?.dati.id === id || (navigator as { connection?: { saveData?: boolean } }).connection?.saveData) return
        const r = this.risorse(id); r.catch(() => { if (this.scorta?.id === id) this.scorta = null }); this.scorta = { id, r }
      }).catch(() => {})
    }, { once: true })
    this.landing = apriLanding((scelta) => {
      const giorno = scelta === SCELTA_GIORNO, coppa = scelta?.startsWith(SCELTA_COPPA) ? scelta.slice(SCELTA_COPPA.length) : '', id = scelta && !giorno && !coppa ? scelta : memoria.leggi('giro.tappa') ?? 'centro'
      this.landing?.chiudi()
      this.landing = null
      if (!this.caricando) { trattieniAuto(false); this.preparaCorsa(); void this.scaldaGriglia() } // le auto tornano in griglia
      this.ui.inert = false
      this.audio.sospendi(false)
      // scelta un'altra tappa mentre la prima si sta ancora caricando: si aspetta e poi si cambia
      const cambia = () => { if (giorno) void this.entraGiorno(); else if (coppa) void this.entraCoppa(coppa); else if (this.pista && id !== this.pista.dati.id && !(this.rally && rallyDi(id)?.rally === this.rally)) void this.avvia(id) }
      if (this.caricando) { void this.pronto.then(cambia); return }
      void this.cambiaTempo()
      this.camDist = 0; this.orbita = 0
      cambia()
    })
    this.audio.sospendi(true)
    if (this.pista) void this.cambiaTempo()
  }

  /** Un avversario entra nel volo solo quando è tutto sulla scheda grafica: le trame a strisce, gli shader in parallelo.
   *  Mandato intero al primo disegno, ogni auto fermerebbe il video per un attimo. */
  private inVolo = new WeakSet<Concorrente>()
  private async preparaVolo(c: Concorrente) {
    const m = await caricaAuto(c.modello.forma), scena = this.scena, r = this.renderer, valido = () => !!this.landing && this.scena === scena && this.rivali.includes(c)
    const quadro = () => new Promise((f) => requestAnimationFrame(f))
    for (const t of Object.values(m.trame)) if (t && valido()) { await trameAStrisce(r, t, quadro); this.trameSu.set(t, t.version) }
    if (!valido()) return
    const programmi = new Set<{ isReady(): boolean; getUniforms(): unknown }>()
    const compila = (o: THREE.Object3D, ombra: boolean) => {
      const prima = r.getRenderTarget(), già = new Set(r.info.programs ?? []); r.setRenderTarget(this.effetti.composer?.inputBuffer ?? null)
      const x = o as THREE.Mesh, suo = x.material as THREE.MeshStandardMaterial, nebbia = scena.scena.fog
      if (ombra) { x.material = materialeOmbra(suo); scena.scena.fog = null }
      try { r.compile(x, this.camera, scena.scena) } finally { x.material = suo; scena.scena.fog = nebbia; r.setRenderTarget(prima) }
      for (const p of r.info.programs ?? []) if (!già.has(p)) programmi.add(p as unknown as { isReady(): boolean; getUniforms(): unknown })
    }
    const pezzi: THREE.Mesh[] = []
    c.modello.gruppo.traverse((o) => { if ((o as THREE.Mesh).isMesh && !Array.isArray((o as THREE.Mesh).material)) pezzi.push(o as THREE.Mesh) })
    for (const o of pezzi) { if (!valido()) return; compila(o, false); if (o.castShadow && r.shadowMap.enabled) compila(o, true); await quadro() }
    while (valido() && ![...programmi].every((p) => p.isReady())) await quadro()
    for (const p of programmi) { if (!valido()) return; p.getUniforms(); await quadro() }
    if (valido()) this.inVolo.add(c)
  }

  /** Sfondo della presentazione. Si apre su Lecco dall'alto (il campanile, i tetti, il lago; nelle altre tappe la stessa veduta
   *  in foto), poi pezzi di corsa con stacchi netti da regia televisiva: un'auto sola a cronometro, poi il gruppo in gara. */
  private cameraVolo(dt: number) {
    if (this.camera.view?.enabled) this.camera.clearViewOffset()
    const p = this.pista, fermo = menoMovimento(), t0 = this.volo
    if (!fermo) this.volo += dt
    let resto = this.volo, n = 0
    while (resto >= this.riprese[n % this.riprese.length].dura) resto -= this.riprese[n++ % this.riprese.length].dura
    const r = this.riprese[n % this.riprese.length], t = resto, nuova = t0 === 0 || n !== this.voloRipresa
    // gli avversari si scaricano uno alla volta: tutti insieme il volo farebbe uno scatto
    const tocca = Math.floor((this.volo - 1.5) / 3)
    if (tocca >= 0 && tocca !== this.voloAuto && !this.caricando && !fermo) { this.voloAuto = tocca; const c = this.rivali[tocca]; if (c) void this.preparaVolo(c).catch(() => {}) }
    const veduta = r.vista === 'lecco', dalVivo = p.dati.id === 'centro'
    const corrono = this.tutti.filter((c, i) => !i || (r.gara && this.inVolo.has(c)))
    const s0 = 20 + r.da * (p.traguardo - 60), testa = s0 + (corrono.length - 1) * 5 + t * r.vel
    corrono.forEach((c, i) => {
      // in fila per due, ognuna col suo passo: chi si avvicina, chi perde qualche metro
      const d = corrono.length > 1 ? (i % 2 ? 1 : -1) * 0.19 : 0
      c.auto.metti(p, Math.max(4, testa - i * 8 + (i ? Math.sin(t * 0.7 + i * 2) * 1.6 : 0)), p.a(testa).w * (d + Math.sin(t * 0.6 + i * 2) * 0.05))
      c.auto.vx = fermo ? 0 : r.vel; this.copiaPrec(c)
    })
    this.io.modello.gruppo.visible = !veduta
    for (const c of this.rivali) c.modello.gruppo.visible = !veduta && corrono.includes(c)
    const pos = new THREE.Vector3(), guarda = new THREE.Vector3(), alto = this.camera.aspect < 1
    const punto = (v: THREE.Vector3, s: number, d: number, su: number) => { const a = p.a(THREE.MathUtils.clamp(s, 2, p.lunghezza - 2)); return v.set(a.x - a.tz * d, a.y + su, a.z + a.tx * d) }
    let fov = alto ? 68 : 50, molle = 5
    const w = p.a(testa).w, mezzo = testa - (corrono.length - 1) * 4
    if (r.vista === 'drone') { punto(pos, testa - 15, 0, alto ? 8 : 7.5); punto(guarda, testa + 22, 0, 1.5) }
    else if (veduta) {
      // una volta col lago dietro il campanile, la volta dopo coi monti
      const o = p.dati.origine, x = (9.389084 - o[1]) * 111320 * Math.cos((o[0] * Math.PI) / 180), z = -(45.85697 - o[0]) * 110574, y = p.quotaTerreno(x, z)
      const a = THREE.MathUtils.degToRad(Math.floor(n / this.riprese.length) % 2 ? 236 + t * 2.4 : 52 + t * 2.4), dist = alto ? 270 : 235
      pos.set(x + Math.sin(a) * dist, y + 62, z - Math.cos(a) * dist)
      // il campanile un po' a destra del centro: a sinistra c'è il logo
      const l = alto ? 0 : 22; guarda.set(x + Math.cos(a) * l, y + (alto ? 28 : 40), z + Math.sin(a) * l)
      molle = 1e3
    } else if (r.vista === 'dietro') { punto(pos, testa - (alto ? 13 : 10), 0, 3.8); punto(guarda, testa + 7, 0, 0.9) }
    else if (r.vista === 'basso') { punto(pos, testa - (alto ? 9 : 6.8), w * 0.16, 1.35); punto(guarda, testa + 6, 0, 0.8) }
    else if (r.vista === 'davanti') { punto(pos, testa + (alto ? 15 : 11), w * 0.1, 3.1); punto(guarda, testa - 7, 0, 0.5) }
    else if (r.vista === 'elicottero') { punto(pos, mezzo - 16, 9, alto ? 30 : 24); punto(guarda, mezzo + 5, 0, 0); molle = 2.5 }
    else { punto(pos, s0 + r.vel * r.dura * 0.55, w / 2 - 0.7, 1.7); punto(guarda, r.gara ? mezzo : testa, 0, 0.8); fov = alto ? 62 : 44; molle = 1e3 } // a bordo strada: passano davanti
    const k = nuova ? 1 : 1 - Math.exp(-dt * molle)
    this.camPos.lerp(pos, k); this.camGuarda.lerp(guarda, k)
    this.camera.position.copy(this.camPos); this.camera.lookAt(this.camGuarda)
    if (this.camera.fov !== fov) { this.camera.fov = fov; this.camera.updateProjectionMatrix() }
    if (nuova) {
      this.voloRipresa = n
      const metà = testa + (r.vel * r.dura) / 2, porta = p.dati.porte.reduce<(typeof p.dati.porte)[number] | null>((m, o) => (!m || Math.abs(p.sPorta(o) - metà) < Math.abs(p.sPorta(m) - metà) ? o : m), null)
      const posto = porta && Math.abs(p.sPorta(porta) - metà) < 400 ? porta.nome : p.dati.nome
      this.landing?.dove(/^(lario|valsassina|resinelli|morterone|onno|carenno|annone)-/.test(p.dati.id) && !veduta ? 'Territorio di Lecco' : 'Lecco', veduta ? 'Il Matitone di San Nicolò e il lago' : `${posto}, ${corrono.length > 1 ? `gara a ${corrono.length} auto` : 'a cronometro'}`)
    }
    // la prima volta la veduta dal vivo aspetta sotto la stessa veduta in foto: il primo disegno della città intera è lento
    const via = 0.7, foto = veduta && dalVivo ? (n ? 0 : 1 - (t - 2.4) / 0.9) : veduta ? (t > r.dura - via ? (r.dura - t) / via : n ? Math.min(1, t / via) : 1) : n ? 0 : 1 - t / via
    this.landing?.copri(fermo ? 1 : THREE.MathUtils.clamp(foto, 0, 1))
  }
  private voloRipresa = -1
  /** le riprese in giro: il filmato della presentazione (scripts/film.mjs) ci mette le sue */
  private riprese = RIPRESE_HOME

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
    const φ0 = θa + verso * (0.32 + Math.sin(this.tempoVetrina * 0.16) * 0.17) + this.orbita
    // niente davanti all'auto: se un arco, il pubblico o un portale la coprono, si gira dove la si vede (o ci si avvicina)
    this.liberoTra -= dt
    if (this.liberoTra <= 0) { this.liberoTra = 0.35; this.cercaVistaLibera(a, φ0, el, this.camDist) }
    this.φScarto += (this.vistaScarto.φ - this.φScarto) * (1 - Math.exp(-dt * 2.5))
    this.distScala += (this.vistaScarto.k - this.distScala) * (1 - Math.exp(-dt * 2.5))
    const φ = φ0 + this.φScarto
    const dist = this.camDist * this.distScala
    const pos = new THREE.Vector3(a.x + Math.sin(φ) * dist * Math.cos(el), a.y + 0.55 + dist * Math.sin(el), a.z + Math.cos(φ) * dist * Math.cos(el))
    // partenza fra le case (Somasca): la camera resta in strada, o ci si troverebbe dietro un portico
    if (this.pista.partenzaStretta) this.dentroStrada(pos)
    pos.y = Math.max(pos.y, this.pista.quotaTerreno(pos.x, pos.z) + 1)
    this.camera.position.copy(pos)
    this.camera.lookAt(a.x, a.y + 0.55, a.z)
    this.camera.setViewOffset(W, H, W / 2 - cx, H / 2 - cy, W, H)
    if (this.camera.fov !== fov) { this.camera.fov = fov; this.camera.updateProjectionMatrix() }
  }

  private liberoTra = 0
  /** quando chi gioca ha girato l'auto a mano: da lì si rispetta il suo punto di vista (al più ci si avvicina) */
  private giratoA = -1e9
  private φScarto = 0
  private distScala = 1
  private vistaScarto = { φ: 0, k: 1 }
  private ostacoli: { scena: THREE.Scene | null; lista: THREE.Object3D[]; case: number[][][]; x: number; z: number } = { scena: null, lista: [], case: [], x: 0, z: 0 }
  private raggioVista = new THREE.Raycaster()
  /** Le cose che possono coprire l'auto in vetrina: tutto quel che è vicino e non troppo grande (case, terreno e bosco
   *  sono enormi e costano troppo da provare: per le case basta la pianta, qui sotto). */
  private cercaVistaLibera(a: THREE.Vector3, φ0: number, el: number, dist: number) {
    const sc = this.scena.scena
    if (this.ostacoli.scena !== sc || Math.hypot(a.x - this.ostacoli.x, a.z - this.ostacoli.z) > 20) {
      const lista: THREE.Object3D[] = [], sfera = new THREE.Sphere()
      sc.traverse((o) => {
        const m = o as THREE.Mesh
        if (!m.isMesh || !m.geometry) return
        for (const c of this.tutti) { let q: THREE.Object3D | null = o; while (q) { if (q === c.modello.gruppo) return; q = q.parent } }
        if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere()
        sfera.copy(m.geometry.boundingSphere!).applyMatrix4(m.matrixWorld)
        if (sfera.radius > 120 || sfera.center.distanceTo(a) > 90 + sfera.radius) return
        lista.push(m)
      })
      const case_ = this.pista.dati.edifici.filter((e) => e.p.some(([x, z]) => Math.hypot(x - a.x, z - a.z) < 90)).map((e) => e.p)
      this.ostacoli = { scena: sc, lista, case: case_, x: a.x, z: a.z }
    }
    const occhio = new THREE.Vector3(a.x, a.y + 0.55, a.z), dir = new THREE.Vector3()
    const dentro = (x: number, z: number) => this.ostacoli.case.some((p) => {
      let c = false
      for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > z !== p[j][1] > z && x < ((p[j][0] - p[i][0]) * (z - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) c = !c
      return c
    })
    const coperta = (φ: number, d: number) => {
      const fine = new THREE.Vector3(a.x + Math.sin(φ) * d * Math.cos(el), a.y + 0.55 + d * Math.sin(el), a.z + Math.cos(φ) * d * Math.cos(el))
      // le case: qualche punto della linea dentro una pianta
      for (let k = 0.25; k < 1; k += 0.15) if (dentro(occhio.x + (fine.x - occhio.x) * k, occhio.z + (fine.z - occhio.z) * k)) return true
      dir.subVectors(fine, occhio); const l = dir.length(); dir.normalize()
      this.raggioVista.set(occhio, dir); this.raggioVista.near = 1.6; this.raggioVista.far = l
      return this.raggioVista.intersectObjects(this.ostacoli.lista, false).some((h) => { let o: THREE.Object3D | null = h.object; while (o) { if (!o.visible) return false; o = o.parent } return true })
    }
    const aMano = performance.now() - this.giratoA < 8000
    for (const dφ of aMano ? [0] : [0, -0.55, 0.55, -1.1, 1.1, Math.PI * 0.75, -Math.PI * 0.75, Math.PI]) for (const k of aMano ? [1, 0.75, 0.55] : [1, 0.75]) {
      if (!coperta(φ0 + dφ, dist * k)) { this.vistaScarto = { φ: dφ, k }; return }
    }
    this.vistaScarto = { φ: aMano ? 0 : this.vistaScarto.φ, k: 0.55 }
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
    // coi fuochi d'artificio si guarda più in alto: l'auto scende in basso e sopra resta il cielo
    this.camGuarda.lerp(new THREE.Vector3(a.x, a.y + (this.fuochi ? 2.9 : 0.9), a.z), this.orbita > 1.1 && this.orbita < 1.2 ? 1 : 1 - Math.exp(-dt * 8))
    this.camera.position.copy(this.camPos)
    this.camera.lookAt(this.camGuarda)
    // il pannello sta a sinistra (sugli schermi larghi) o in basso: l'auto si centra nello spazio che resta
    if (this.orbita > 1.1) {
      const W = innerWidth, H = innerHeight
      this.scosta = this.fuochi && !this.pannelloFuochi ? 0 : this.fuochi ? this.scosta + (1 - this.scosta) * (1 - Math.exp(-dt * 4)) : 1
      if (W > 1000) this.camera.setViewOffset(W, H, -W * 0.19 * this.scosta, 0, W, H)
      else if (W < H) this.camera.setViewOffset(W, H, 0, H * 0.3 * this.scosta, W, H)
    }
    const fov = this.camera.aspect < 1 ? 66 : 46
    if (Math.abs(this.camera.fov - fov) > 0.05) { this.camera.fov = this.orbita > 1.1 ? fov : this.camera.fov; this.camera.updateProjectionMatrix() }
  }

  /** La spinta di un urto sulla camera: va dalla parte del colpo e torna indietro come su una molla. */
  private rinculo = { x: 0, z: 0, vx: 0, vz: 0 }
  private tScossa = 0
  /** La camera trema con un'onda continua, uguale a 30 e a 144 fotogrammi: a numeri casuali l'immagine vibrava. */
  private scuoti(dt: number, s: number) {
    const r = this.rinculo, p = this.camera.position
    for (let resta = Math.min(dt, 0.1); resta > 0; resta -= 1 / 120) {
      const h = Math.min(resta, 1 / 120)
      r.vx += (-170 * r.x - 13 * r.vx) * h; r.vz += (-170 * r.z - 13 * r.vz) * h; r.x += r.vx * h; r.z += r.vz * h
    }
    const t = (this.tScossa = (this.tScossa + dt) % 1000)
    p.x += r.x + s * 0.5 * (Math.sin(t * 47) * 0.6 + Math.sin(t * 71 + 1) * 0.4)
    p.y += s * 0.5 * (Math.sin(t * 53 + 2) * 0.6 + Math.sin(t * 83 + 4) * 0.4)
    p.z += r.z + s * 0.5 * (Math.sin(t * 43 + 3) * 0.6 + Math.sin(t * 67 + 5) * 0.4)
  }

  /** Il drone: vola sopra la strada una quindicina di metri dietro l'auto e guarda dove si sta andando, come nella
   *  presentazione. Segue la mezzeria e non l'auto, così non finisce mai dentro una casa e le sbandate si vedono bene. */
  private cameraDrone(dt: number, subito: boolean) {
    const a = this.io.modello.gruppo.position, v = this.auto.velocità, P = this.pista, s0 = this.auto.pos.s, stretto = this.camera.aspect < 1
    const lungo = (s: number) => { const q = P.a(s), fuori = s - Math.max(0, Math.min(P.lunghezza, s)); return new THREE.Vector3(q.x + q.tx * fuori, q.y, q.z + q.tz * fuori) }
    let kMax = 0
    for (let d = -10; d <= 40; d += 10) kMax = Math.max(kMax, P.curvatura(s0 + d))
    const voluto = THREE.MathUtils.clamp((kMax - 0.02) / 0.07, 0, 1)
    this.camStretto += (voluto - this.camStretto) * (subito ? 1 : 1 - Math.exp(-dt * 1.5))
    // nei tornanti si accosta e sale: la strada dietro è già dall'altra parte della curva
    let dist = (13 + v * 0.1) * (1 - this.camStretto * 0.35)
    if (P.primo) dist = Math.min(dist, Math.max(3.5, s0 - 7.2)) // al via sta davanti all'arco della partenza, che coprirebbe la griglia, e si allarga correndo
    const pos = lungo(s0 - dist)
    pos.x += (a.x - lungo(s0).x) * 0.35; pos.z += (a.z - lungo(s0).z) * 0.35
    pos.y = Math.max(a.y + 8.5 + v * 0.06 + Math.max(this.camStretto * 5, (13 - dist) * 0.25), P.quotaTerreno(pos.x, pos.z) + 3)
    // l'auto resta nel terzo basso, la strada che arriva riempie il resto
    const guarda = new THREE.Vector3(a.x, a.y + 1, a.z).lerp(lungo(s0 + 16 + v * 0.5), (0.42 - this.camStretto * 0.17) * Math.min(1, 0.12 + dist / 15))
    if (subito) { this.camPos.copy(pos); this.camGuarda.copy(guarda) }
    else { this.camPos.lerp(pos, 1 - Math.exp(-dt * 4.5)); this.camGuarda.lerp(guarda, 1 - Math.exp(-dt * 5.5)) }
    this.camera.position.copy(this.camPos)
    this.scuoti(dt, this.scossa * this.scossa * 0.5)
    this.scena.particelle.auto.value = this.camPos.distanceTo(a)
    this.camera.lookAt(this.camGuarda)
    const fov = (stretto ? 72 : 52) + Math.min(9, v * 0.22)
    if (Math.abs(this.camera.fov - fov) > 0.05) { this.camera.fov += (fov - this.camera.fov) * (subito ? 1 : Math.min(1, dt * 3)); this.camera.updateProjectionMatrix() }
  }

  /** L'elicottero della televisione: vola alto e di fianco, un po' dietro, con lo zoom lungo che tiene l'auto. Sta dal lato
   *  dove le case sono più basse e lontane; se lo coprono sale. Ondeggia piano, come uno vero. */
  private cameraElicottero(dt: number, subito: boolean) {
    const a = this.io.modello.gruppo.position, v = this.auto.velocità, P = this.pista, p = this.auto.pos, dolce = (k: number) => (subito ? 1 : 1 - Math.exp(-dt * k)), E = this.eli
    const C = chiusura(P.dati), n = P.dati.percorso.length
    // quanto bisogna alzarsi, da un lato e dall'altro, per vedere sopra le case lungo i prossimi metri
    const copre = (lato: 0 | 1) => { let m = 0; for (let d = -2; d <= 8; d += 2) { const i = Math.max(0, Math.min(n - 1, p.i + d)) * 4; m = Math.max(m, Math.atan2(C[i + lato * 2 + 1], Math.max(2, C[i + lato * 2]))) } return m }
    const sx = copre(0), dx = copre(1)
    E.t += dt; E.attesa -= dt
    if (subito) { E.lato = sx <= dx ? -1 : 1; E.attesa = 6 }
    else if (E.attesa < 0 && (E.lato < 0 ? sx - dx : dx - sx) > 0.3) { E.lato = -E.lato; E.attesa = 9 }
    const q = P.a(p.s + 8 + v * 0.5), verso = Math.atan2(q.tx, q.tz)
    // la sinistra della strada è verso + 90°: la camera sta dietro e da quel lato
    const giro = verso + Math.PI + E.lato * (0.72 + Math.sin(E.t * 0.13) * 0.16)
    E.giro = subito ? giro : E.giro + angolo(giro - E.giro) * dolce(0.8)
    const alza = THREE.MathUtils.clamp(Math.max(0.62, (E.lato < 0 ? sx : dx) + 0.12), 0.62, 1.12)
    E.alza += (alza - E.alza) * dolce(0.7)
    const dist = 50 + v * 0.35, pos = new THREE.Vector3(Math.sin(E.giro) * Math.cos(E.alza), Math.sin(E.alza), Math.cos(E.giro) * Math.cos(E.alza)).multiplyScalar(dist).add(a)
    pos.y += Math.sin(E.t * 0.5) * 0.6
    // il pendio non deve mai stare fra la camera e l'auto
    for (let k = 0.25; k <= 1; k += 0.25) { const h = P.quotaTerreno(a.x + (pos.x - a.x) * k, a.z + (pos.z - a.z) * k) + 5; pos.y = Math.max(pos.y, a.y + (h - a.y) / k) }
    const w = P.a(p.s + 7 + v * 0.55), guarda = new THREE.Vector3(a.x, a.y + 0.6, a.z).lerp(new THREE.Vector3(w.x, w.y, w.z), 0.45)
    if (subito) { this.camPos.copy(pos); this.camGuarda.copy(guarda) } else { this.camPos.lerp(pos, dolce(3)); this.camGuarda.lerp(guarda, dolce(5)) }
    this.camera.position.copy(this.camPos)
    this.scena.particelle.auto.value = this.camPos.distanceTo(a)
    this.camera.lookAt(this.camGuarda)
    const fov = (this.camera.aspect < 1 ? 42 : 27) + Math.min(6, v * 0.16)
    if (Math.abs(this.camera.fov - fov) > 0.05) { this.camera.fov += (fov - this.camera.fov) * dolce(2.5); this.camera.updateProjectionMatrix() }
  }

  private posaCamera(dt: number, subito = false) {
    const a = this.io.modello.gruppo.position
    const θa = this.io.modello.gruppo.rotation.y
    // nel menu: l'auto in vetrina, inquadrata nel riquadro vuoto del menu, con la camera che le gira intorno piano
    this.scena.cartelli.vista(this.vista === 'alto' && !this.intro && (this.stato === 'corsa' || this.stato === 'via' || this.stato === 'pausa'))
    if (this.landing && !this.prova3D) { this.cameraVolo(dt); return }
    if (this.stato === 'menu') { this.cameraVetrina(dt); return }
    if (this.camera.view?.enabled) this.camera.clearViewOffset()
    if (this.replay) {
      const r = this.replay
      r.regia.muovi(r.ferma ? 0 : dt, this.auto, this.tutti.filter((c, i) => c !== this.io && r.presenti[i]).map((c) => c.auto), this.camera)
      this.camPos.copy(r.regia.pos); this.camGuarda.copy(r.regia.guarda)
      this.scena.particelle.auto.value = this.camPos.distanceTo(a)
      return
    }
    // dopo il traguardo: ripresa bassa da davanti, con l'auto che arriva e la struttura alle spalle
    if (this.stato === 'arrivo' && !this.aPortale) { this.cameraArrivo(dt); return }
    if (this.intro) {
      const g = this.io.modello.gruppo
      if (this.intro.passo(dt, this.camera, this.camPos, this.camGuarda, g.position, g.rotation.y)) {
        this.scena.particelle.auto.value = 0
        const o = this.camGuarda; this.scena.seguiOmbra(o.x, o.y, o.z)
        return
      }
      this.togliIntro(); return
    }
    // in galleria da sopra non si vede niente: drone, elicottero e vista dall'alto scendono dietro l'auto, e all'uscita tornano
    const inGalleria = this.pista.galleria(this.auto.pos.s, 12)
    if (this.vista === 'drone' && !inGalleria) { this.cameraDrone(dt, subito); return }
    if (this.vista === 'elicottero' && !inGalleria) { this.cameraElicottero(dt, subito); return }
    // segue la direzione dell'auto con calma (e quella del movimento quando derapa)
    const v = this.auto.velocità
    let dirMoto = θa
    if (v > 3 && this.auto.vx > 0) { const [wx, wz] = this.auto.velMondo(); dirMoto = Math.atan2(wx, wz) }
    const alto = this.vista === 'alto' && !inGalleria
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
    // in galleria il terreno è la montagna sopra: la camera resta dietro l'auto, sotto la volta
    // (dall'alto si guarda attraverso la montagna, che da sotto non si vede)
    const minY = this.pista.galleria(s0 - dist, 3) ? a.y + 1.2 : this.pista.quotaTerreno(pos.x, pos.z) + 1.2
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
    this.scuoti(dt, this.scossa * this.scossa * (alto ? 0.8 : 0.35) + tremolio * 0.6)
    this.camera.lookAt(this.camGuarda)
    let fov = (alto ? 42 : 60) + Math.min(alto ? 6 : 14, v * 0.32)
    // schermo in verticale: il campo orizzontale sarebbe stretto, lo allargo (con un tetto) per vedere la strada ai lati
    if (this.camera.aspect < 1) fov = Math.min(alto ? 66 : 82, fov / Math.sqrt(this.camera.aspect))
    if (Math.abs(this.camera.fov - fov) > 0.05) { this.camera.fov += (fov - this.camera.fov) * Math.min(1, dt * 3); this.camera.updateProjectionMatrix() }
  }

  // ---------------------------------------------------------------- interfaccia
  /** Dal profilo è arrivata un'altra auto (o un altro colore): si mette in griglia, se non si sta correndo qualcosa di già deciso. */
  autoDalProfilo() {
    if (this.caricando) { void this.pronto.then(() => this.autoDalProfilo()); return }
    if (this.stato !== 'menu' || this.corso || this.coppa || this.giorno || this.sfida) return
    this.colore = memoria.leggi('giro.colore') || 'rosso'
    this.io.colore = COLORI_AUTO[this.colore]; this.io.modello.carrozzeria.color.set(this.io.colore)
    const f = autoScelta()
    if (f !== this.forma) this.cambiaForma(f); else this.vestiIo()
    if (!this.landing) this.preparaCorsa()
    this.menu() // anche sotto la presentazione: quando si entra è già quello giusto
  }

  private menu() {
    schermoAcceso(false)
    this.stato = 'menu'
    segnaTappa(this.coppa ? null : this.pista.dati.id, !!this.giorno)
    radio.siSente(false)
    this.scena.sfondoPanorama(false)
    this.chiediMeteoVero()
    const d = this.pista.dati
    this.camDist = 0; this.orbita = 0
    this.vetrina = disegnaMenu(this.ui, {
      indice: [...this.indice, ...RALLY.map((r) => ({ id: r.prove[0].id, nome: r.nome, numero: r.numero, colore: r.colore, extra: true }))], inRally: this.rally ? { rally: this.rally, prova: this.nProva, corso: this.corso, generale: this.corso?.miei.length ? classificaGenerale(this.corso) : [], meteo: NOMI_METEO[this.condizione] } : null, qualifica: this.conQualifica, tappa: d, modo: this.modo, forma: this.forma, colore: this.colore,
      record: (() => { const r = this.sfida ? leggiFantasma(d.id) : this.recFantasma; return r ? tempoTesto(r.tempo) : '—' })(),
      rivedi: !this.rally && !this.sfida && !this.giorno && !this.coppa && haReplay(d.id) ? () => void this.rivediRecord() : undefined,
      vittorie: Number(memoria.leggi(`giro.vittorie.${this.rally?.id ?? d.id}`) || 0),
      palio: inPalio(this.rally?.id ?? d.id),
      coppa: this.coppa ? { titolo: titoloCoppa(this.coppa), colore: ORO, html: schedaCoppa(this.coppa, (x) => this.colorePilota(x), inPalio(this.coppa.id)), iniziata: this.coppa.arrivi.length > 0,
        esci: () => { if (this.rally) { const id = this.prova!.id; this.lasciaCoppa(false); void this.avvia(id); return } this.lasciaCoppa(true); this.preparaCorsa(); this.menu() },
        azzera: () => { const id = this.coppa!.id; chiudiCoppa(id); void this.entraCoppa(id) } } : undefined,
      giorno: this.giorno ? { html: schedaMenu(this.giorno, this.fineCorsa - 11), esci: () => { this.lasciaGiorno(true); this.preparaCorsa(); this.menu() } } : undefined,
      meteo: { html: menuMeteo(this.sceltaMeteo, this.francobollo()), collega: (r) => collegaMenuMeteo(r, (s) => this.sceltoMeteo(s)) },
    }, {
      // il menu si vede un attimo prima che il caricamento sia finito: la scelta fatta lì aspetta, e vale l'ultima
      tappa: (id) => {
        this.voluta = id
        const vai = () => { if (this.voluta === id) { this.voluta = ''; void this.avvia(id) } }
        if (this.caricando) void this.pronto.then(vai); else vai()
      },
      azzeraRally: () => { if (this.rally) { chiudiInCorso(this.rally.id); void this.avvia(this.rally.prove[0].id) } },
      modo: (m) => { this.modo = m; memoria.scrivi('giro.modo', m); this.preparaCorsa() },
      forma: (f) => { memoria.scrivi('giro.forma', f); this.cambiaForma(f) },
      carriera: () => inPalio(this.rally?.id ?? this.pista.dati.id),
      colore: (c) => {
        this.colore = c
        memoria.scrivi('giro.colore', c)
        this.io.colore = COLORI_AUTO[c]
        this.io.modello.carrozzeria.color.set(this.io.colore)
        this.vestiIo()
        this.preparaCorsa()
      },
      coppa: (id) => void this.entraCoppa(id ?? ultimaCoppa().id),
      parti: () => chiediPilota(this.ui, { classifica: conClassifica }, () => void this.via(true)),
      qualifica: (si) => { this.conQualifica = si; memoria.scrivi('giro.qualifica', si ? 'si' : 'no') },
      officina: (poi) => apriOfficina(this.ui, this.vociLivree(), this.io.colore, this.pista.dati.colore, (f) => { if (f === 'colore') { this.colore = memoria.leggi('giro.colore')!; this.io.colore = COLORI_AUTO[this.colore]; this.io.modello.carrozzeria.color.set(this.io.colore); this.preparaCorsa() } this.vestiIo(); if (f === 'fumo') this.provaFumo(); if (f === 'clacson') this.suonaClacson(true); if (f === 'fari') this.io.modello.aspetto.provaFari = performance.now() + 2500; if (f === 'fiamme') for (const t of [0, 180, 420]) setTimeout(() => { if (this.stato === 'menu') this.fiammata() }, t) }, poi),
      premi: () => premiVinti(this.vociLivree()),
      premiTutti: () => premiTutti(this.vociLivree()),
      impostazioni: () => apriImpostazioni(this.ui, this.ingressi, () => this.rileggiVista()),
      radio: () => apriRadio(this.ui, this.audio),
      diretta: () => this.invita(),
      info: () => apriInfo(this.ui),
      giocatore: () => apriGiocatore(this.ui, { classifica: conClassifica }),
      presentazione: () => this.presenta(),
      gira: (dθ) => { this.orbita -= dθ; this.giratoA = performance.now() },
    })
    invitaSchermoIntero(this.ui)
  }

  private hud() {
    const d = this.pista.dati
    const telefono = matchMedia('(pointer: coarse)').matches
    let m = 0
    const totale = this.lungoProva()[1], tacche = this.prova ? this.prova.settori.slice(0, -1).map((s) => (m += s.metri) / totale) : this.gioco === 'qualifica' ? [] : this.giorno ? this.confini.slice(0, -1).map((s) => s / this.fineCorsa) : d.porte.map((p) => this.pista.sPorta(p) / this.pista.traguardo)
    this.ui.innerHTML = `
      <div class="hud ${this.rally ? 'rally' : ''}" style="--rione:${d.colore};--su:${suColore(d.colore)}">
        <div class="cronometro"><div class="tempo">0:00,00</div><div class="confronto"></div></div>
        ${this.rally ? '<div class="note" aria-hidden="true"></div>' : ''}
        ${this.gioco === 'qualifica' ? '<div class="avviso-q">Qualifica: conta il tempo fino al portale<button>Salta</button></div>' : ''}
        ${this.giorno ? `<div class="avviso-q avviso-giorno">Sfida del giorno #${this.giorno.n}${this.giorno.tratto ? ': conta il tempo fino al portale' : ''}</div>` : ''}
        <div class="sinistra-alto">
          <div class="percorso"><div class="linea"></div>${tacche.map((x) => `<i class="tacca" style="left:${x * 100}%"></i>`).join('')}
            ${this.rivali.map((r, i) => `<b class="rivale" data-i="${i}" style="background:${r.colore}"></b>`).join('')}<b class="io"></b><b class="ombra"></b></div>
          ${this.gioco === 'gara' ? `<div class="posizione"><b>${this.tutti.length}°</b><small>su ${this.tutti.length}</small></div><div class="distacchi" aria-hidden="true"></div><ol class="classifica"></ol>` : ''}
          ${this.coppa ? `<div class="coppa-targa">${this.targaCoppa()}</div>` : ''}
        </div>
        <div class="tachimetro"><span class="marcia">1</span><span class="kmh">0</span><small>km/h</small><i class="spia-frena" title="Frenata automatica">curva</i></div>
        <div class="dissolvenza"></div>
        <div class="pulsanti">
          <button data-a="strada" aria-label="Torna in strada" title="Torna in strada">↺</button>
          <button data-a="vista" title="Cambia telecamera (C)"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7h11v10H3zM16 11l5-3v8l-5-3z"/></svg><span></span></button>
          <button data-a="audio" aria-label="Suoni del gioco" title="Suoni del gioco (M)">${ICONA_AUDIO[0]}</button>
          <button data-a="radio" title="Radio (N)">${ICONA_RADIO}</button>
          ${schermoInteroPossibile() || installabileIOS() ? '<button data-s="schermo" aria-label="Schermo intero">⛶</button>' : ''}
          <button data-a="pausa" aria-label="Pausa">❚❚</button>
        </div>
        <div class="gira" aria-hidden="true">↻ Gira il telefono: si vede più strada</div>
        <div class="targa-via"></div>
        <div class="cartigli"></div>
        <div class="semaforo"><i></i><i></i><i></i></div>
        <div class="fianco sx" aria-hidden="true"></div><div class="fianco dx" aria-hidden="true"></div>
      </div>`
    this.ui.querySelectorAll<HTMLButtonElement>('.pulsanti button[data-a]').forEach((b) =>
      b.addEventListener('click', () => this.azione(b.dataset.a as 'vista')))
    $('[data-s="schermo"]', this.ui)?.addEventListener('click', () => {
      if (schermoInteroPossibile()) { void alternaSchermoIntero(); return }
      // iPhone: Safari non apre lo schermo intero da una pagina; ci va solo il gioco aperto dalla schermata Home
      if (this.ui.querySelector('.ios-schermo')) return
      const d = document.createElement('div'); d.className = 'ios-schermo'
      d.innerHTML = '<p><b>Schermo intero su iPhone</b>Safari non lo permette alle pagine web. Tocca <b>Condividi</b> e poi <b>Aggiungi alla schermata Home</b>: aperto da lì, il gioco occupa tutto lo schermo.</p><button>Ho capito</button>'
      d.querySelector('button')!.addEventListener('click', () => d.remove())
      this.ui.append(d)
    })
    // il promemoria della sfida del giorno, svanito, esce anche dalla pagina (non sposta più la targa della via)
    $('.avviso-giorno', this.ui)?.addEventListener('animationend', (e) => (e.currentTarget as HTMLElement).remove())
    $('.avviso-q button', this.ui)?.addEventListener('click', () => { this.inQualifica = false; this.griglia = null; void this.via() })
    this.aggiornaPulsanti()
    const q = (sel: string) => this.ui.querySelector<HTMLElement>(sel)
    this.hudEl = { tempo: q('.tempo'), kmh: q('.kmh'), marcia: q('.marcia'), spia: q('.spia-frena'), io: q('.percorso .io'), pos: q('.posizione b'),
      classifica: q('.classifica'), distacchi: q('.distacchi'), fiancoSx: q('.fianco.sx'), fiancoDx: q('.fianco.dx'), ombra: q('.percorso .ombra'), confronto: q('.confronto'), dissolvenza: q('.dissolvenza') }
    this.hudScritto.clear(); this.hudAttesa = 0
    if (telefono) this.ingressi.creaTouch($('.hud', this.ui), this.gasAuto)
    this.ingressi.guida($('.hud', this.ui))
  }

  private aggiornaPulsanti() {
    const b = $('[data-a="audio"]', this.ui)
    if (b) b.innerHTML = ICONA_AUDIO[this.audio.muto ? 1 : 0]
    const r = $('.pulsanti [data-a="radio"]', this.ui)
    if (r) { r.classList.toggle('accesa', !!radio.accesa); r.setAttribute('aria-label', radio.accesa ? `Radio: ${radio.nome}` : 'Accendi la radio') }
    const v = $('.pulsanti [data-a="vista"]', this.ui), nome = VISTE.find(([k]) => k === this.vista)![1]
    if (v) { $('span', v).textContent = nome; v.setAttribute('aria-label', `Telecamera: ${nome}. Cambia`) }
  }
  /** La telecamera scelta nelle impostazioni. */
  private rileggiVista() { this.vista = VISTE.find(([v]) => v === memoria.leggi('giro.vista'))?.[0] ?? VISTE[0][0]; this.aggiornaPulsanti() }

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

  /** In una prova a settori: metri già fatti prima di questo e lunghezza di tutta la prova. */
  private primaDi(k: number) { return this.prova && k ? this.prova.settori.slice(0, k).reduce((s, x) => s + x.metri, 0) - INIZIO_SETTORE : 0 }
  private lungoProva(): [number, number] {
    const v = this.prova?.settori, n = this.pista.dati.settore?.n ?? 1
    if (!v) return [0, 0]
    return [v.slice(0, n - 1).reduce((s, x) => s + x.metri, 0) - (n > 1 ? 40 : 0), v.reduce((s, x) => s + x.metri, 0)]
  }

  private aggiornaHud(marcia: number, dt: number) {
    // la dissolvenza del ritorno in strada va seguita a ogni fotogramma
    if (this.hudEl.dissolvenza?.isConnected) this.scriviHud('diss', this.hudEl.dissolvenza, (1 - Math.abs(this.dissolvenza * 2 - 1)).toFixed(2), 'opacità')
    this.hudAttesa -= dt
    if (this.hudAttesa > 0) return
    this.hudAttesa = 1 / 15
    const tempo = this.hudEl.tempo
    if (!tempo?.isConnected) return
    const L = this.fineCorsa
    const t = (this.io.arrivo ?? this.passi * PASSO) - this.bonus
    this.scriviHud('tempo', tempo, tempoTesto(Math.max(0, t)))
    if (!this.aPortale && this.auto.pos.s > L - 220) this.scena.arrivo?.cronometro(tempoTesto(Math.max(0, t)))
    this.scriviHud('kmh', this.hudEl.kmh, String(Math.round(Math.abs(this.auto.vx) * 3.6)))
    this.scriviHud('marcia', this.hudEl.marcia, this.auto.vx < -0.5 ? 'R' : String(marcia))
    this.hudEl.spia?.classList.toggle('accesa', this.assistenza.frena)
    if (this.assistenza.frena && this.ingressi.senzaPulsanti) this.suggerisciFreno()
    const [prima, totale] = this.lungoProva()
    const perc = (s: number) => `${(Math.min(1, totale ? (prima + s) / totale : s / L) * 100).toFixed(1)}%`
    this.scriviHud('io', this.hudEl.io, perc(this.auto.pos.s), 'left')
    this.rivali.forEach((r, i) => this.scriviHud(`r${i}`, this.ui.querySelector<HTMLElement>(`.rivale[data-i="${i}"]`), perc(this.metri(r) - prima), 'left'))
    if (this.rally) this.mostraNote()
    this.guardaReazione()
    this.guardaFianchi()
    if (this.gioco === 'gara') {
      const cl = this.classifica()
      this.scriviHud('pos', this.hudEl.pos, `${cl.indexOf(this.io) + 1}°`)
      const d = (c: Concorrente) => { const x = this.distacco(c); return x === null ? '' : `<span>${x > 0 ? '+' : '−'}${virgola(Math.abs(x))}</span>` }
      const mio = cl.indexOf(this.io)
      this.scriviHud('cl', this.hudEl.classifica, vicini(cl, mio).map((c) => `<li style="counter-set:pos ${cl.indexOf(c) + 1}" class="${c === this.io ? 'tu' : ''}"><i style="background:${c.colore}"></i>${esc(c === this.io ? chiSono() : c.nome)}${Math.abs(cl.indexOf(c) - mio) === 1 ? d(c) : ''}</li>`).join(''), 'html')
      // sul telefono la classifica non c'è: chi ti sta davanti e chi dietro, in secondi, sotto la posizione
      const su = mio > 0 ? this.distacco(cl[mio - 1]) : null, giù = mio < cl.length - 1 ? this.distacco(cl[mio + 1]) : null
      this.scriviHud('dist', this.hudEl.distacchi, [su !== null ? `<span class="su">▲ ${virgola(-su)}</span>` : '', giù !== null ? `<span class="giu">▼ ${virgola(giù)}</span>` : ''].join(''), 'html')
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
    if (this.recFantasma && this.gioco === 'crono' && this.stato === 'corsa') {
      const f = posaFantasma(this.recFantasma, this.passi)
      if (f && om && conf) {
        const pf = this.pista.trova(f.x, f.z)
        this.scriviHud('om', om, perc(pf.s), 'left'); om.style.display = 'block'
        const sec = (pf.s - this.auto.pos.s) / Math.max(8, this.auto.velocità)
        this.scriviHud('conf', conf, `${sec > 0 ? '+' : '−'}${virgola(Math.abs(sec))} ${this.sfida ? `su ${this.sfida.nome || 'chi ti sfida'}` : this.giorno ? 'sul tuo migliore' : 'sul record'}`)
        conf.className = `confronto ${sec > 0 ? 'dietro' : 'avanti'}`
      }
    } else if (om && conf) { om.style.display = 'none'; if (this.gioco === 'gara') this.scriviHud('conf', conf, '') }
  }

  /** Le note del navigatore: la prossima curva in grande, quella dopo accanto. */
  private mostraNote() {
    const el = $('.note', this.ui), s = this.auto.pos.s
    if (!el) return
    const i = this.note.findIndex((n) => n.s1 > s + 2), n = this.note[i], dopo = this.note[i + 1]
    if (!n || n.s0 - s > 220) { this.scriviHud('note', el, '', 'html'); return }
    const m = Math.max(0, n.s0 - s), quanto = m < 12 ? 'ora' : `${Math.round(m / 10) * 10} m`
    this.scriviHud('note', el, `<div class="nota-ora g${n.grado}">${frecciaNota(n)}<b>${n.grado || 'T'}</b><span>${testoNota(n).replace(/^\d /, '')}<i>${quanto}</i></span></div>${dopo && dopo.s0 - n.s1 < 120 ? `<div class="nota-poi">${frecciaNota(dopo)}<b>${dopo.grado || 'T'}</b></div>` : ''}`, 'html')
  }

  private cartiglioAttivita(nome: string, riga: string, lato: number, colore: string) {
    const box = $('.cartigli', this.ui)
    if (!box) return
    const el = document.createElement('div')
    // in gara la visuale viene prima: una targhetta piccola e trasparente, senza la riga di descrizione
    el.className = 'cartiglio attivita corto'; el.style.setProperty('--accento', colore)
    el.innerHTML = `<small>${lato > 0 ? 'a destra →' : '← a sinistra'}</small><b>${esc(nome)}</b>`
    box.querySelectorAll('.cartiglio.corto').forEach((x) => x.remove()) // mai due targhette una sull'altra
    box.appendChild(el)
    setTimeout(() => el.classList.add('via'), 2000)
    setTimeout(() => el.remove(), 2600)
  }

  private cartiglio(nome: string, riga: string, pulita: boolean) {
    const box = $('.cartigli', this.ui)
    if (!box) return
    const el = document.createElement('div')
    // il luogo passato: targhetta piccola e trasparente; la descrizione si legge nel diario e all'arrivo
    el.className = 'cartiglio corto'
    el.innerHTML = `<small>luogo ${this.porteFatte.length} di ${this.pista.dati.porte.length}</small><b>${esc(nome)}</b>
      ${pulita && this.gioco === 'crono' ? `<span class="bonus">porta pulita −${virgola(BONUS_PORTA)} s</span>` : ''}`
    box.querySelectorAll('.cartiglio.corto').forEach((x) => x.remove())
    box.appendChild(el)
    setTimeout(() => el.classList.add('via'), 2400)
    setTimeout(() => el.remove(), 3000)
  }

  /** Fine della qualifica: si aspettano i tempi degli altri e si mostra la griglia. */
  private async fineQualifica(tempo: number) {
    const sim = this.sim!
    this.stato = 'arrivo'
    this.audio.campanella()
    await new Promise((ok) => setTimeout(ok, 900))
    while (!sim.finita) { sim.avanza(12); await new Promise((ok) => setTimeout(ok, 4)) }
    if (this.stato !== 'arrivo' || this.sim !== sim) return
    const righe = [{ nome: chiSono(), colore: this.io.colore, tempo, chi: 'io' }, ...sim.iscritti.map(({ c }, i) => ({ nome: c.nome, colore: c.colore, tempo: sim.tempi[i][0], chi: c.nome }))].sort((a, b) => a.tempo - b.tempo)
    const mio = righe.findIndex((x) => x.chi === 'io') + 1, d = this.pista.dati, el = document.createElement('div')
    el.className = 'pannello arrivo qualifica'
    el.style.setProperty('--rione', d.colore); el.style.setProperty('--su', suColore(d.colore))
    el.innerHTML = `<div class="soprattitolo">Qualifica · ${esc(d.nome)}</div>
      <div class="grande">${mio === 1 ? 'Pole position' : `${mio}° in griglia`}</div>
      <ol class="ordine griglia">${righe.map((x, i) => `<li class="${x.chi === 'io' ? 'tu' : ''}"><i style="background:${x.colore}"></i>${esc(x.nome)}<span>${i ? `+${virgola(x.tempo - righe[0].tempo)}` : tempoTesto(x.tempo)}</span></li>`).join('')}</ol>
      <div class="bottoni"><button class="riparti gara">In griglia</button><button class="rifai">Riprova</button><button class="menu-b">Menu</button></div>`
    this.ui.appendChild(el)
    $('.gara', el).addEventListener('click', () => { this.griglia = righe.map((x) => x.chi); this.inQualifica = false; void this.via() })
    $('.rifai', el).addEventListener('click', () => void this.via())
    $('.menu-b', el).addEventListener('click', () => { this.inQualifica = false; this.preparaCorsa(); this.menu() })
    $<HTMLButtonElement>('.gara', el).focus()
  }

  /** Fine di una prova speciale: si aspettano i tempi degli altri, si salva e si mostrano prova e generale. */
  private async arrivoRally() {
    const r = this.rally!, corso = this.corso!, n = this.nProva, tempo = this.io.arrivo!
    this.stato = 'arrivo'
    this.orbita = 0; this.camTaglio = false
    this.audio.arrivo(); this.ingressi.vibraGara('arrivo')
    this.passaggi.push(tempo)
    const miei = this.passaggi
    await new Promise((ok) => setTimeout(ok, 1300))
    // se la rete ha tardato, i tempi degli altri si calcolano adesso
    const sim = this.sim ??= new Simulazione((await Promise.all(this.prova!.settori.map((s) => caricaTappa(s.id)))).map((x) => trattoDi(new Pista(x))), this.livello, 11, equipaggi(this.corso?.forma ?? this.forma, this.corso?.piloti))
    while (!sim.finita) { sim.avanza(12); await new Promise((ok) => setTimeout(ok, 4)) }
    corso.miei[n] = miei; corso.loro[n] = sim.tempi
    const prova = classificaProva(corso, n), generale = classificaGenerale(corso), finito = n === r.prove.length - 1
    const mio = generale.findIndex((x) => x.io) + 1, totale = generale[mio - 1].tempo
    if (finito) {
      chiudiInCorso(r.id)
      if (mio === 1) memoria.scrivi(`giro.vittorie.${r.id}`, String(Number(memoria.leggi(`giro.vittorie.${r.id}`) || 0) + 1))
      await archivio.salva({ versione: 1, id: nuovoId(), rally: r.id, quando: new Date().toISOString(), pilota: 'Tu', auto: corso.forma, livello: corso.livello, meteo: corso.meteo,
        prove: r.prove.map((p, i) => ({ id: p.id, passaggi: corso.miei[i].map((t) => Math.round(t * 1000)) })), totale: Math.round(totale * 1000) }).catch(() => {})
    } else salvaInCorso(corso)
    if (this.stato !== 'arrivo' || this.corso !== corso) return
    const tabella = (titolo: string, righe: Riga[]) => `<div><h3>${titolo}</h3><ol class="ordine">${righe.map((x, i) => `<li class="${x.io ? 'tu' : ''}"><i style="background:${x.io ? COLORI_AUTO[x.colore] : x.colore}"></i>${esc(x.io ? chiSono() : x.nome)}<span>${i ? `+${virgola(x.tempo - righe[0].tempo)}` : tempoTesto(x.tempo)}</span></li>`).join('')}</ol></div>`
    const el = document.createElement('div')
    el.className = 'pannello arrivo rally'
    el.style.setProperty('--rione', r.colore); el.style.setProperty('--su', suColore(r.colore))
    el.innerHTML = `<div class="soprattitolo">${finito ? `Arrivo · Gara ${r.numero} · ${esc(r.nome)}` : `Prova ${n + 1} di ${r.prove.length} · ${esc(r.prove[n].nome)}`}</div>
      <div class="grande">${finito ? (mio === 1 ? 'Primo!' : `${mio}° posto`) : tempoTesto(tempo)}</div>
      ${finito ? `<div class="vecchio">${esc(r.prove.length > 1 ? `Tempo totale ${tempoTesto(totale)} in ${r.prove.length} prove` : `Il tuo tempo: ${tempoTesto(totale)}`)}</div>` : ''}
      ${finito ? '<div class="podio" aria-hidden="true"></div>' : ''}
      <div class="tabelle ${n ? '' : 'una'}">${tabella(r.prove.length > 1 ? 'La prova' : 'La classifica', prova)}${n ? tabella('Generale', generale) : ''}</div>
      <div class="bottoni">${finito ? '<button class="riparti ancora">Corri di nuovo</button>' : `<button class="riparti avanti">Prossima: ${esc(r.prove[n + 1].nome)}</button>`}<button class="menu-b">Menu</button>${finito ? '<button class="condividi">Condividi</button>' : ''}</div>`
    this.ui.appendChild(el)
    if (finito) aggiornaPodio($('.podio', el), generale.slice(0, 3).map((x) => ({ nome: x.nome, io: !!x.io, colore: x.io ? COLORI_AUTO[x.colore] : x.colore, tempo: x.tempo })))
    if (finito) mostraClassifica(el, { gara: r.id, giorno: 0, tempo: totale, auto: corso.forma, meteo: corso.meteo })
    this.offriReplay()
    this.offriAuto(el)
    // la prossima prova (o il rally da capo) si apre nel menu, che fa da parco assistenza
    const apri = () => void this.avvia(r.prove[0].id)
    el.querySelectorAll('.riparti, .menu-b').forEach((b) => b.addEventListener('click', apri))
    const cond = $<HTMLButtonElement>('.condividi', el)
    cond?.addEventListener('click', async () => { if (await condividi(`${r.nome}: ${mio}° posto in ${tempoTesto(totale)} · Quel Ramo`) === 'copiato') cond.textContent = 'Copiato ✓' })
  }

  /** le auto già vinte prima di questo arrivo: quelle in più sono il premio */
  private autoPrima: Forma[] = []
  private pezziPrima: string[] = []
  private arrivo() {
    schermoAcceso(false)
    this.autoPrima = vinteAuto(); this.pezziPrima = pezziVinti().map((p) => p.famiglia + p.id)
    if (this.conteggio.t > 15 && !risparmio()) impara(this.tolti, this.conteggio.n / this.conteggio.t, tettoFotogrammi(true) === 30) // a 30 per il risparmio non vuol dire che il telefono fatica
    if (this.conteggio.t > 15) void contaDispositivo(this.q.minima ? 'minima' : this.q.nome, this.conteggio.n / this.conteggio.t) // per il cruscotto, senza il pilota
    if (this.gioco === 'rally') { void this.arrivoRally(); return }
    if (this.giorno) { void this.arrivoGiorno(); return }
    if (this.diretta) { this.arrivoDiretta(); return }
    this.stato = 'arrivo'
    this.orbita = 0; this.camTaglio = false
    this.audio.arrivo(); this.ingressi.vibraGara('arrivo')
    const d = this.pista.dati
    const tempo = this.io.arrivo! - this.bonus
    // il conto con chi ce l'aveva con te
    const cl = this.gioco === 'gara' ? this.classifica() : [], suo = cl.findIndex((x) => x.nome === this.nemico), battuto = suo > cl.indexOf(this.io)
    if (this.gioco === 'gara' && !this.coppa) this.nuovoSorteggio()
    if (suo >= 0) { segnaDuello(this.nemico, battuto); this.esitoDuello = battuto }
    let titolo = '', sotto = ''
    const corsa = this.gioco === 'crono' ? this.registratore.chiudi(tempo) : null
    const traccia = corsa ?? (this.sfidabile && this.registratore.passi > 60 ? this.registratore.chiudi(tempo) : null)
    const sfida = this.gioco === 'crono' ? this.sfida : null, esito = sfida ? esitoSfida(sfida, tempo) : null
    if (corsa) {
      // contro un amico il fantasma in pista è il suo: il mio record si legge e si salva a parte
      const vecchio = (sfida ? leggiFantasma(d.id) : this.recFantasma)?.tempo
      const record = vecchio === undefined || tempo < vecchio
      if (record) { salvaFantasma(d.id, corsa); if (!sfida) this.recFantasma = corsa }
      if (record && !sfida) this.salvaReplayRecord(d.id, tempo)
      titolo = tempoTesto(tempo)
      sotto = record ? (vecchio === undefined ? 'Il tuo primo tempo qui!' : `Nuovo record! (−${virgola(vecchio - tempo, 2)} s)`) : `Record: ${tempoTesto(vecchio!)}`
      sotto = `<div class="${record ? 'nuovo' : 'vecchio'}">${sotto}</div>`
      if (esito) sotto = `<div class="sfida-esito-arrivo ${esito.vinto ? 'vinto' : 'perso'}">${esc(esito.testo)}</div>${sotto}`
    } else {
      const pos = this.classifica().indexOf(this.io) + 1
      const v = `giro.vittorie.${this.rally?.id ?? d.id}`
      this.puntiFatti = [segnaPunti(this.rally?.id ?? d.id, pos, this.livelloCorsa, this.forma)]
      if (pos === 1) memoria.scrivi(v, String(Number(memoria.leggi(v) || 0) + 1))
      titolo = pos === 1 ? 'Primo!' : `${pos}° posto`
      sotto = `<div class="${pos === 1 ? 'nuovo' : 'vecchio'}">${pos === 1 ? 'Hai vinto la gara' : pos === 2 ? 'Per un soffio…' : 'La prossima volta va meglio'} · ${tempoTesto(tempo)}</div>
        <div class="podio" aria-hidden="true"></div>${suo >= 0 ? this.ultimaParola(battuto) : ''}
        <ol class="ordine"></ol>`
    }
    const album: string[] = JSON.parse(memoria.leggi('giro.album') || '[]')
    if (!this.rally) for (const p of this.porteFatte) if (!album.includes(`${d.id}:${p.nome}`)) album.push(`${d.id}:${p.nome}`)
    memoria.scrivi('giro.album', JSON.stringify(album))

    if (this.coppa) { this.arrivoCoppa(tempo); return }

    const foto = this.diario.porte
    const vieConFoto = this.rally ? [] : this.diario.vie.filter((v) => v.foto) // in una gara lunga questo è solo l'ultimo settore
    setTimeout(() => {
      if (this.stato !== 'arrivo') return
      const el = document.createElement('div')
      el.className = 'pannello arrivo'
      el.style.setProperty('--rione', d.colore); el.style.setProperty('--su', suColore(d.colore))
      el.innerHTML = `
        <div class="soprattitolo">Arrivo · ${siglaDi(d)} · ${esc(d.nome)}</div>
        <div class="grande">${titolo}</div>
        ${sotto}
        ${corsa && conClassifica ? postoInAttesa() : ''}
        <div class="ricordi"><div class="album">${(this.rally ? [] : d.porte).map((p) => {
          const f = this.porteFatte.find((x) => x.nome === p.nome)
          const conFoto = f && foto[p.nome]
          return `<${conFoto ? 'button' : 'div'} class="francobollo ${f ? 'preso' : ''} ${conFoto ? 'con-foto' : ''}" data-porta="${esc(p.nome)}"><b>${esc(p.nome)}</b><small>${f ? (f.pulita ? 'porta pulita ★' : 'raccolta') : 'mancata'}${conFoto ? '<em>📷 guarda la strada</em>' : ''}</small></${conFoto ? 'button' : 'div'}>`
        }).join('')}</div>
        ${!this.rally && Object.keys(foto).length ? '<p class="nota">Le cartoline raccolte aprono la foto vera del posto.</p>' : ''}
        ${vieConFoto.length ? `<div class="vie"><small>Le vie della tappa · guarda le strade vere</small>${vieConFoto.map((v, i) => `<button class="via" data-v="${i}">${esc(v.nome)}</button>`).join('')}</div>` : ''}
        ${!this.rally && RIONI[d.id] ? `<div class="storia"><small>Lo sapevi?</small><p>${esc(storiaDi(d.id))}</p></div>` : ''}
        ${this.bonus > 0 ? `<p class="nota">Bonus porte pulite: −${virgola(this.bonus)} s</p>` : ''}</div>
        <div class="bottoni">${traccia ? `<button class="riparti sfida-b">${sfida ? 'Rilancia la sfida' : 'Sfida un amico'}</button>` : ''}<button class="riparti">Riparti (R)</button><button class="menu-b">Menu</button><button class="condividi">Condividi</button></div>`
      this.ui.appendChild(el)
      if (!corsa) mostraPunti(el, this.puntiFatti)
      if (corsa) {
        // il posto fra tutti, in grande sotto il tempo; i ricordi della tappa (cartoline, vie, storia) dopo la classifica
        const posto = el.querySelector<HTMLElement>('.posto-crono')
        mostraClassifica(el, { gara: d.id, giorno: 0, tempo, auto: this.forma, meteo: this.condizione }, (p) => { if (posto) mostraPosto(posto, p, tempo) })
        const on = el.querySelector('.online'), ricordi = el.querySelector('.ricordi')
        if (on && ricordi) ricordi.before(on)
      }
      // a cronometro il modulo per entrare sta in fondo, sotto la classifica: in cima un invito che ci porta
      if (corsa && conClassifica && !((inClassificaDaSolo() ?? !!iscritto()) && leggiNome().length > 1)) invitoClassifica(el.querySelector('.posto-crono') ?? el.querySelector('.nuovo, .vecchio') ?? $('.grande', el), 'Il posto qui sopra diventa vero: ti serve solo un nome.',
        () => { const m = el.querySelector<HTMLInputElement>('.online form input'), dove = m ?? el.querySelector('.online'); dove?.scrollIntoView({ behavior: 'smooth', block: 'center' }); if (m) setTimeout(() => m.focus({ preventScroll: true }), 450) })
      this.offriReplay()
      if (corsa ? sotto.includes('class="nuovo"') : titolo === 'Primo!') this.offriCartolina(corsa ? 'Nuovo record' : 'Primo posto', tempo)
      if (!corsa && titolo === 'Primo!' && !this.giorno) {
        // la livrea del rione: si vince la prima volta, poi si ricorda solo
        const id = this.rally?.id ?? d.id
        if (memoria.leggi(`giro.vittorie.${id}`) === '1') this.offriLivrea(id, el)
      }
      this.offriAuto(el)
      el.querySelectorAll<HTMLElement>('.con-foto').forEach((b) => b.addEventListener('click', () => {
        const p = d.porte.find((x) => x.nome === b.dataset.porta)!
        apriFoto(this.ui, p.nome, RIONI[d.id]?.luoghi[p.nome] ?? p.riga ?? '', foto[p.nome])
      }))
      el.querySelectorAll<HTMLElement>('.via').forEach((b) => b.addEventListener('click', () => {
        const v = vieConFoto[Number(b.dataset.v)]
        apriFoto(this.ui, v.nome, `${d.nome} · ${Math.round(v.s1 - v.s0)} m di gara`, v.foto as Foto)
      }))
      $('.riparti:not(.sfida-b)', el).addEventListener('click', () => void this.via())
      $('.menu-b', el).addEventListener('click', () => { if (this.pista.primo) { this.preparaCorsa(); this.menu() } else void this.avvia(this.prova!.id) })
      // la corsa appena fatta diventa un link: si sfida un amico o si rilancia la sfida ricevuta
      if (traccia) $('.sfida-b', el).addEventListener('click', () => apriCreaSfida(this.ui, { rione: d.colore, su: suColore(d.colore) },
        { tappa: d.id, meteo: this.condizione, forma: this.forma, colore: this.colore, tempo, traccia }, esito?.vinto ? sfida!.nome || 'il mio amico' : undefined))
      const cond = $<HTMLButtonElement>('.condividi', el)
      // se la foto si può fare, «Condividi» manda la cartolina della corsa; senza replay resta il testo col link
      const fotoCond = !$('.cartolina-b', el) && this.offriCartolina(this.modo === 'crono' ? `${tempoTesto(tempo)} a cronometro` : `${this.classifica().indexOf(this.io) + 1}° posto`, tempo, cond)
      if (!fotoCond) cond.addEventListener('click', async () => {
        const pos = this.classifica().indexOf(this.io) + 1
        const esito = await condividi(`Quel Ramo · ${d.nome}: ${this.modo === 'crono' ? `${tempoTesto(tempo)} a cronometro` : `${pos}° posto in ${tempoTesto(tempo)}`}`)
        if (esito === 'copiato') cond.textContent = 'Copiato ✓'
      })
      // l'ordine d'arrivo si completa man mano che arrivano gli altri
      const ordine = $('.ordine', el)
      if (ordine) {
        const aggiorna = () => {
          if (!ordine.isConnected) return
          ordine.innerHTML = this.classifica().map((c) => `<li class="${c === this.io ? 'tu' : ''}"><i style="background:${c.colore}"></i>${esc(c === this.io ? chiSono() : c.nome)}<span>${c.arrivo !== null ? tempoTesto(c.arrivo) : 'in corsa…'}</span></li>`).join('')
          aggiornaPodio($('.podio', el), this.classifica().slice(0, 3).map((c) => ({ nome: c.nome, io: c === this.io, colore: c.colore, tempo: c.arrivo })))
          setTimeout(aggiorna, 400)
        }
        aggiorna()
      }
    }, 1300)
  }

  private esitoDuello = false
  private puntiFatti: string[] = []
  /** quanto l'auto si sposta per lasciare posto al pannello d'arrivo; coi fuochi solo quando il pannello arriva */
  private scosta = 1
  private pannelloFuochi = false
  /** Il rivale sul pannello d'arrivo: che cosa dice, e a quanto siete. */
  private ultimaParola(battuto: boolean) {
    const [v, p] = duelli(this.nemico)
    return parla(this.nemico, battuta(this.nemico, battuto ? 'perde' : 'vince', v + p), `Ce l’aveva con te, siete ${v} a ${p}`) + (battuto && mancaPilota(this.nemico) ? `<p class="nota manca">${esc(mancaPilota(this.nemico))}.</p>` : '')
  }

  // ---------------------------------------------------------------- le coppe (coppa.ts)
  /** Il nome della coppa e a che gara si è, da mostrare fuori dal menu (caricamento, presentazione, gara, pausa); vuoto se non si è in una coppa. */
  private targaCoppa() { return this.coppa ? `${TROFEO}<b>${esc(coppaDi(this.coppa.id)!.nome)}</b><span>${aChePunto(this.coppa)}</span>` : '' }
  private colorePilota(chi: string) {
    if (chi === 'io') return this.io.colore
    return this.rivali.find((r) => r.nome === chi)?.colore ?? PILOTI.find((p) => p.nome === chi)?.colore ?? '#4a5560'
  }
  /** Si apre una coppa: la sua prossima gara, o la prima se è nuova. Se è già la strada di adesso non si ricarica. */
  private entraCoppa(id: string): Promise<void> {
    const vai = (): Promise<void> => {
      const c = coppaDi(id)
      if (!c) return Promise.resolve()
      if (this.sfida) this.lasciaSfida(false)
      if (this.giorno) this.lasciaGiorno(false)
      if (this.coppa) this.lasciaCoppa(false)
      memoria.scrivi('giro.coppa', id)
      this.coppa = leggiCoppa(id) ?? { id, forma: this.forma, colore: this.colore, arrivi: [], piloti: estraiPiloti(`${id}·${Math.random()}`) }
      const g = this.garaCoppa!, mio = this.coppa.arrivi.length ? this.coppa : { forma: this.forma, colore: this.colore }
      if (this.rally || !this.pista || this.pista.dati.id !== g.id || this.stato !== 'menu' || mio.forma !== this.io.forma) return this.avvia(g.id)
      this.modo = 'gara'; this.condizione = g.meteo; this.colore = mio.colore
      this.io.colore = COLORI_AUTO[mio.colore]; this.io.modello.carrozzeria.color.set(this.io.colore); this.vestiIo()
      void this.cambiaTempo()
      this.preparaCorsa(); this.menu()
      return Promise.resolve()
    }
    return this.caricando ? this.pronto.then(vai) : vai()
  }
  /** Fuori dalla coppa (che resta salvata): tornano auto, colore, modo e meteo scelti. `subito`: senza cambiare strada. */
  private lasciaCoppa(subito: boolean) {
    this.coppa = null; this.griglia = null
    this.modo = (memoria.leggi('giro.modo') as Modo) || 'gara'
    this.colore = memoria.leggi('giro.colore') || 'rosso'
    const f = autoScelta()
    this.condizione = risolviMeteo(this.sceltaMeteo)
    if (!subito || !this.pista) { this.forma = f; return }
    this.io.colore = COLORI_AUTO[this.colore]; this.io.modello.carrozzeria.color.set(this.io.colore)
    if (f !== this.forma) this.cambiaForma(f)
    this.vestiIo()
    this.recFantasma = leggiFantasma(this.pista.dati.id)
    this.veroSubito(this.pista.dati.id)
    void this.cambiaTempo()
  }
  /** Fine di una gara di coppa: i punti si segnano subito (chi chiude la pagina non li perde), poi si mostrano la gara e la
   *  classifica. Chi è ancora per strada vale per dove si trova. */
  private arrivoCoppa(tempo: number) {
    const r = this.coppa!, c = coppaDi(r.id)!, n = r.arrivi.length, d = this.pista.dati, prima = classificaCoppa(r)
    const chi = (x: Concorrente) => (x === this.io ? 'io' : x.pilota!.c.nome), nome = (x: string) => (x === 'io' ? chiSono() : x), colore = (x: string) => this.colorePilota(x)
    const ordine = this.classifica(), arrivi = ordine.map(chi), posto = arrivi.indexOf('io'), tempi = new Map(ordine.map((x) => [chi(x), x.arrivo]))
    if (!n) { r.forma = this.forma; r.colore = this.colore }
    const fatta: CoppaInCorso = { ...r, arrivi: [...r.arrivi, arrivi] }, righe = classificaCoppa(fatta), finita = fatta.arrivi.length === c.gare.length, mio = righe.findIndex((x) => x.chi === 'io') + 1
    const v = `giro.vittorie.${c.id}`, vinta = finita && mio === 1
    // per la coppa vale il livello più basso usato nelle sue gare
    const chiaveLiv = `giro.coppaLivello.${c.id}`, basso = Math.min(n ? Number(memoria.leggi(chiaveLiv) ?? 0) : 2, LIVELLI.indexOf(this.livelloCorsa))
    memoria.scrivi(chiaveLiv, String(basso))
    if (finita) this.puntiFatti.push(segnaPunti(c.id, mio, LIVELLI[basso] ?? 'facile', r.forma))
    if (finita) { chiudiCoppa(c.id); if (vinta) memoria.scrivi(v, String(Number(memoria.leggi(v) || 0) + 1)) } else salvaCoppa(fatta)
    const poi = finita ? null : c.gare[n + 1], vista = this.pista
    if (vinta) this.festeggia()
    // la prossima strada si scarica già mentre si guarda la classifica
    if (poi) {
      const id = rallyDi(poi.id)?.prova.settori[0].id ?? poi.id, risorse = this.risorse(id)
      risorse.catch(() => { if (this.scorta?.id === id) this.scorta = null })
      this.scorta = { id, r: risorse }
    }
    // da qui la coppa è alla gara dopo; finita, è pronta da rifare
    // coppa vinta: prima cinque secondi di fuochi a tutto schermo (un tocco o un tasto li accorcia), poi il pannello
    const attesa = vinta && this.fuochi ? 6200 : 1300; this.pannelloFuochi = false
    const avanti = () => { this.coppa = finita ? { id: c.id, forma: this.forma, colore: this.colore, arrivi: [], piloti: estraiPiloti(`${c.id}·${Math.random()}`) } : fatta }
    let mostrato = false
    const mostra = () => {
      if (mostrato) return
      mostrato = true; removeEventListener('pointerdown', salta); removeEventListener('keydown', salta)
      if (this.stato !== 'arrivo' || this.pista !== vista || this.coppa !== r) return
      this.pannelloFuochi = true; this.ui.classList.remove('in-festa')
      const el = document.createElement('div'), primo = nome(righe[0].chi)
      el.className = 'pannello arrivo rally coppa'
      el.style.setProperty('--rione', d.colore); el.style.setProperty('--su', suColore(d.colore))
      el.innerHTML = `${disegnoCoppa(c.id)}<div class="soprattitolo">${esc(c.nome)} · ${finita ? 'classifica finale' : `gara ${n + 1} di ${c.gare.length}, ${esc(c.gare[n].nome)}`}</div>
        <div class="grande">${finita ? (vinta ? 'La coppa è tua!' : `${mio}° nella coppa`) : posto ? `${posto + 1}° posto` : 'Primo!'}</div>
        <div class="${vinta || (!finita && !posto) ? 'nuovo' : 'vecchio'}">${esc(finita ? (vinta ? `${righe[0].punti} punti in ${c.gare.length} gare` : `La vince ${primo} con ${righe[0].punti} punti, tu ne hai ${righe[mio - 1].punti}`) : `+${puntiDi(c, n, posto)} punti. ${situazione(righe, nome)}`)}</div>
        <div class="podio" aria-hidden="true"></div>
        ${this.ultimaParola(finita ? righe.findIndex((x) => x.chi === this.nemico) > mio - 1 : this.esitoDuello)}
        <div class="tabelle"><div><h3>Classifica</h3>${tabellaCoppa(righe, nome, colore, prima)}</div>
          <div><h3>${finita ? 'L’ultima gara, punti doppi' : 'La gara'}</h3><ol class="ordine">${arrivi.map((x, i) => `<li class="${x === 'io' ? 'tu' : ''}"><i style="background:${colore(x)}"></i>${esc(nome(x))}<em>${tempi.get(x) != null ? tempoTesto(tempi.get(x)!) : ''}</em><span>+${puntiDi(c, n, i)}</span></li>`).join('')}</ol></div></div>
        ${poi ? `<p class="nota">Adesso ${esc(poi.nome)}, ${virgola(poi.km)} km, ${esc(NOMI_METEO[poi.meteo].toLowerCase())}. ${n + 1 === c.gare.length - 1 ? 'È l’ultima: punti doppi.' : mio === 1 ? 'Sei in testa, quindi parti in fondo.' : `Parti ${righe.length - mio + 1}° in griglia.`}</p>` : ''}
        <div class="bottoni"><button class="riparti">${poi ? 'Prossima gara' : 'Rifai la coppa'}</button><button class="menu-b">Menu</button>${finita ? '<button class="condividi">Condividi</button>' : ''}</div>`
      this.ui.appendChild(el)
      mostraPunti(el, this.puntiFatti)
      const saliti: SulPodio[] = finita ? righe.slice(0, 3).map((x) => ({ nome: x.chi, io: x.chi === 'io', colore: colore(x.chi), tempo: null, dice: `${x.punti} punti` }))
        : arrivi.slice(0, 3).map((x, i) => ({ nome: x, io: x === 'io', colore: colore(x), tempo: tempi.get(x) ?? null, dice: tempi.get(x) == null ? `+${puntiDi(c, n, i)} punti` : undefined }))
      aggiornaPodio($('.podio', el), saliti)
      this.offriReplay()
      if (vinta || (!finita && !posto)) this.offriCartolina(vinta ? c.nome : 'Primo posto', tempo)
      const premi = [...(vinta && memoria.leggi(v) === '1' ? [c.id] : []), ...(!posto && memoria.leggi(`giro.vittorie.${this.rally?.id ?? d.id}`) === '1' ? [this.rally?.id ?? d.id] : [])]
      for (const id of premi) this.offriLivrea(id, el)
      this.offriAuto(el)
      $('.riparti', el).addEventListener('click', async (e) => {
        (e.currentTarget as HTMLButtonElement).disabled = true
        avanti()
        if (finita) { void this.avvia(this.garaCoppa!.id); return }
        this.diFila = true
        try { await this.avvia(this.garaCoppa!.id) } finally { this.diFila = false }
        if (this.coppa) await this.via(true)
      })
      $('.menu-b', el).addEventListener('click', () => { avanti(); void this.avvia(this.garaCoppa!.id) })
      const cond = $<HTMLButtonElement>('.condividi', el)
      cond?.addEventListener('click', async () => { if (await condividi(`Quel Ramo · ${c.nome}: ${vinta ? 'vinta' : `${mio}° posto`} con ${righe[mio - 1].punti} punti in ${c.gare.length} gare`) === 'copiato') cond.textContent = 'Copiato ✓' })
      $<HTMLButtonElement>('.riparti', el).focus({ preventScroll: true })
    }
    // i tasti con cui si guidava sono ancora premuti: conta solo un tocco nuovo, dopo un paio di secondi
    const inizio = performance.now(), salta = (e: Event) => { if (performance.now() - inizio > 2200 && !(e as KeyboardEvent).repeat && !(e.target as HTMLElement).closest?.('.pulsanti')) mostra() }
    if (attesa > 1300) { addEventListener('pointerdown', salta); addEventListener('keydown', salta) }
    setTimeout(mostra, attesa)
  }
  /** Il premio sul pannello d'arrivo: la livrea appena vinta, da montare con un tocco. */
  private offriLivrea(id: string, el: HTMLElement) {
    const l = livreaDi(this.vociLivree().find((x) => x.id === id)!), b = document.createElement('button')
    b.className = 'premio'; b.innerHTML = `<b>Nuovo disegno: ${esc(l.nome)}</b><small>Tocca per metterlo sull’auto</small>`
    // un tocco lo mette, un altro rimette quello di prima
    const prima = livreaScelta() === l.id ? '' : livreaScelta()
    b.addEventListener('click', () => {
      const messo = livreaScelta() !== l.id
      scegliLivrea(messo ? l.id : prima); this.vestiIo()
      b.innerHTML = `<b>Disegno: ${esc(l.nome)}</b><small>${messo ? 'Sull’auto ✓ Tocca per toglierlo' : 'Tolto. Tocca per rimetterlo'}</small>`
    })
    $('.bottoni', el).before(b)
  }

  /** I pezzi per l'auto vinti con questa corsa (premi.ts): un tocco li monta, un altro rimette quello di prima. Gli altri aspettano in officina. */
  private offriPezzi(el: HTMLElement) {
    const nuovi = pezziVinti().filter((p) => !this.pezziPrima.includes(p.famiglia + p.id))
    for (const p of nuovi.slice(0, 2)) {
      const b = document.createElement('button'), nome = `${FAMIGLIE.find((x) => x[0] === p.famiglia)![2]}: ${p.nome}`, prima = montati()[p.famiglia]?.id ?? ''
      b.className = 'premio'; b.innerHTML = `<b>${esc(nome)}</b><small>Nuovo premio. Tocca per metterlo sull’auto</small>`
      b.addEventListener('click', () => {
        const messo = montati()[p.famiglia]?.id !== p.id
        montaPezzo(p.famiglia, messo ? p.id : prima); this.vestiIo()
        $('small', b).textContent = messo ? 'Sull’auto ✓ Tocca per toglierlo' : 'Tolto. Tocca per rimetterlo'
      })
      $('.bottoni', el).before(b)
    }
    if (nuovi.length > 2) $('.bottoni', el).insertAdjacentHTML('beforebegin', `<p class="nota">In officina ti aspettano altri ${nuovi.length - 2} premi nuovi.</p>`)
  }

  /** In carriera: le auto appena aperte, subito sotto il risultato. Un tocco e nella prossima gara si corre con quella (in una coppa l'auto resta la stessa fino alla fine). */
  private offriAuto(el: HTMLElement) {
    this.offriPezzi(el)
    if (!inCarriera() || this.gioco === 'crono') return
    for (const f of vinteAuto().filter((x) => !this.autoPrima.includes(x))) {
      const b = document.createElement('button'), dopo = !!this.coppa && !!leggiCoppa(this.coppa.id)
      b.className = 'premio premio-auto'
      b.innerHTML = `<img src="./auto/${f}.webp" alt="" width="480" height="300"><span><b>Nuova auto: ${esc(AUTO[f].nome)}</b><small>${dopo ? 'Ti aspetta nel garage, dopo la coppa' : 'Tocca per correre con questa'}</small></span>`
      if (dopo) b.disabled = true
      else b.addEventListener('click', () => { memoria.scrivi('giro.forma', f); this.forma = f; $('small', b).textContent = 'Pronta per la prossima gara ✓'; b.disabled = true })
      ;($('.nuovo, .vecchio', el) ?? $('.grande', el)).after(b)
    }
  }

  /** Una sfida arrivata con un link: va impostata prima di caricare la tappa. */
  apriSfida(s: Sfida) {
    if (this.giorno) this.lasciaGiorno(false)
    this.sfida = s
    this.cartellinoVisto = false
    this.condizione = s.meteo
    this.modo = 'crono'
  }

  /** Una sfida arrivata a gioco aperto (link incollato nella stessa scheda, anche sopra la presentazione):
   *  si chiude la presentazione e si carica la sua tappa, dove compare il cartellino. */
  riceviSfida(s: Sfida) {
    if (this.landing) { this.landing.chiudi(); this.landing = null; this.ui.inert = false; this.audio.sospendi(false) }
    const vai = () => { this.apriSfida(s); return this.avvia(s.tappa) }
    return this.caricando ? this.pronto.then(vai) : vai()
  }

  /** Il cartellino sopra il menu: chi sfida, dove e con che tempo; «Accetta» parte subito. */
  private mostraCartellino() {
    const s = this.sfida!, d = this.pista.dati
    this.cartellinoVisto = true
    apriCartellino(this.ui, s, { rione: d.colore, su: suColore(d.colore) }, {
      accetta: () => void this.via(true),
      rinuncia: () => { this.lasciaSfida(true); this.preparaCorsa(); this.menu() },
    })
  }

  /** Fine della sfida: torna il proprio fantasma e il modo di gioco di prima. */
  private lasciaSfida(subito: boolean) {
    this.sfida = null
    this.modo = (memoria.leggi('giro.modo') as Modo) || 'gara'
    this.condizione = risolviMeteo(this.sceltaMeteo)
    if (subito && this.pista) { this.recFantasma = leggiFantasma(this.pista.dati.id); this.applicaMeteo() }
  }

  // ---------------------------------------------------------------- in diretta contro un amico (duello.ts)
  private get coloriQui() { const d = this.pista.dati; return { rione: d.colore, su: suColore(d.colore) } }
  /** Dal menu: si apre la stanza su questa strada e con questo tempo. */
  private invita() {
    if (this.stato !== 'menu' || this.partendo || this.rally) return
    const stanza = { tappa: this.pista.dati.id, meteo: this.condizione }
    apriInvito(this.ui, this.coloriQui, stanza, {
      apri: () => { const d = new Diretta(Diretta.nuovoCodice(), true); d.stanza = stanza; this.segui(d); return d },
      chiudi: () => this.lasciaDiretta(true),
    })
  }
  private segui(d: Diretta) {
    this.diretta?.chiudi()
    this.diretta = d
    this.modo = 'gara'
    d.cambia = (cosa) => {
      if (this.diretta !== d) return
      if (cosa === 'stanza') { document.querySelector('.duello-velo')?.remove(); void this.entraDiretta() }
      else if (cosa === 'piena') { this.lasciaDiretta(false); apriNotizia(document.body, { rione: '#e6002e', su: '#fff' }, 'La corsa è già al completo', 'Si corre in due e un altro amico è arrivato prima. Puoi crearne una tu.', [['Vai al gioco', () => this.torna()]]) }
      else if (cosa === 'amico') { if (this.stato === 'menu') { invitoArrivato(d.amico!.nome); void caricaAuto(d.amico!.forma) } }
      // chi ospita va in griglia appena l'amico ha accettato (è pronto anche lui)
      else if (cosa === 'pronto') { if (d.ospito && this.stato === 'menu' && !this.partendo) { document.querySelector('.duello-velo')?.remove(); void this.via(true) } }
      else if (cosa === 'arrivo') { const r = this.rivali[0]; if (r) { r.arrivo = d.suoArrivo; r.posto = this.io.arrivo === null ? 0 : 1 } this.esitoDiretta() }
      else if (cosa === 'rivincita') this.esitoDiretta()
      else if (cosa === 'ancora') { $('.pannello.arrivo', this.ui)?.remove(); void this.via(true) }
      else if (cosa === 'via') this.amicoUscito()
    }
    d.apri(() => ({ forma: this.forma, colore: this.colore }))
  }
  /** Si è aperto un link #duello: prima si trova la stanza, che dice dove si corre. */
  cercaDiretta(codice: string) {
    if (this.landing) { this.landing.chiudi(); this.landing = null; this.ui.inert = false; this.audio.sospendi(false) }
    this.segui(new Diretta(codice, false))
    apriAttesa(document.body, () => { this.lasciaDiretta(false); void this.torna() })
  }
  private entraDiretta() {
    const vai = () => { if (!this.diretta) return; if (this.sfida) this.lasciaSfida(false); if (this.giorno) this.lasciaGiorno(false); if (this.coppa) this.lasciaCoppa(false); return this.avvia(this.diretta.stanza!.tappa) }
    return this.caricando ? this.pronto.then(vai) : vai()
  }
  private torna() { return this.pista ? (this.preparaCorsa(), this.menu(), Promise.resolve()) : this.avvia(memoria.leggi('giro.tappa') || 'centro') }
  private accettaDiretta() {
    apriAccetta(this.ui, this.coloriQui, this.diretta!, AUTO[this.forma].nome, { accetta: () => void this.via(true), rinuncia: () => this.lasciaDiretta(true) })
  }
  /** Una riga in mezzo allo schermo mentre si aspetta; vuota la toglie. */
  /** Con l'inclinazione, le prime volte che l'auto frena da sola: si dice che col dito si frena quando si vuole. Una volta per
   *  gara, per cinque gare al massimo, e non più dopo che si è frenato col dito un paio di volte. */
  private frenoDetto = -1
  private partenze = 0
  private suggerisciFreno() {
    if (this.frenoDetto === this.partenze) return
    this.frenoDetto = this.partenze
    const volte = Number(memoria.leggi('giro.suggerito-freno') || 0)
    if (volte >= 5 || Number(memoria.leggi('giro.frenato-dito') || 0) >= 2) return
    memoria.scrivi('giro.suggerito-freno', String(volte + 1))
    const el = document.createElement('div'); el.className = 'avviso-risparmio avviso-freno'; el.setAttribute('role', 'status')
    el.textContent = 'Prima delle curve il gas si alza da solo. Tocca lo schermo per frenare tu: vai più forte'
    this.ui.appendChild(el); setTimeout(() => el.remove(), 4200)
  }
  /** Al via, una riga piccola che se ne va da sola: il risparmio batteria è acceso (una volta per tappa caricata). */
  private risparmioDetto = ''
  private avvisoRisparmio() {
    const m = motivoRisparmio(), chiave = this.pista?.dati.id ?? ''
    if (!m || this.risparmioDetto === chiave) return
    this.risparmioDetto = chiave
    const el = document.createElement('div'); el.className = 'avviso-risparmio'; el.setAttribute('role', 'status'); el.textContent = m
    this.ui.appendChild(el); setTimeout(() => el.remove(), 4200)
  }
  private avvisoDiretta(testo: string) {
    $('.avviso-diretta', this.ui)?.remove()
    if (!testo) return
    const el = document.createElement('div'); el.className = 'avviso-diretta duello-attesa'; el.setAttribute('role', 'status'); el.innerHTML = `<i></i>${esc(testo)}`
    this.ui.appendChild(el)
  }
  private chiediUscita() {
    if ($('.duello-velo')) return
    apriNotizia(this.ui, this.coloriQui, 'Vuoi uscire?', 'In diretta la corsa non si ferma: il tuo amico sta ancora guidando.', [['Continua', () => {}], ['Esci', () => this.lasciaDiretta(true)]])
  }
  private amicoUscito() {
    this.avvisoDiretta('')
    if (this.stato === 'arrivo') { this.esitoDiretta(); return }
    if (this.stato === 'menu' && !this.partendo && this.diretta?.ospito) { const p = $('.duello-attesa'); if (p) p.innerHTML = '<i></i>Il tuo amico è uscito. Il link vale ancora'; return }
    apriNotizia(this.ui, this.coloriQui, 'Il tuo amico è uscito', 'O gli è caduta la rete. Puoi mandargli un altro invito.', [['Torna al menu', () => this.lasciaDiretta(true)]])
  }
  /** `subito`: si torna al menu di questa strada, col modo e il tempo di prima. */
  private lasciaDiretta(subito: boolean) {
    this.diretta?.chiudi(); this.diretta = null
    document.querySelector('.duello-velo')?.remove()
    this.modo = (memoria.leggi('giro.modo') as Modo) || 'gara'
    this.condizione = risolviMeteo(this.sceltaMeteo)
    if (subito && this.pista) { this.applicaMeteo(); this.preparaCorsa(); this.menu() }
  }
  private arrivoDiretta() {
    this.stato = 'arrivo'; this.orbita = 0; this.camTaglio = false
    this.audio.arrivo(); this.ingressi.vibraGara('arrivo')
    setTimeout(() => {
      if (this.stato !== 'arrivo' || !this.diretta) return
      const d = this.pista.dati, el = document.createElement('div')
      el.className = 'pannello arrivo in-due'; el.style.setProperty('--rione', d.colore); el.style.setProperty('--su', suColore(d.colore))
      this.ui.appendChild(el)
      this.esitoDiretta()
    }, 1100)
  }
  /** Il risultato si riscrive quando arriva una notizia: il suo tempo, la rivincita, l'uscita. */
  private esitoDiretta() {
    const el = $('.pannello.in-due', this.ui), D = this.diretta
    if (!el || !D || D.mioArrivo === null) return
    const mio = D.mioArrivo, suo = D.suoArrivo, r = this.rivali[0], nome = r?.nome ?? 'Il tuo amico', c_è = !!D.amico, d = this.pista.dati, vinto = suo === null || mio <= suo
    const righe = [{ n: chiSono(), c: this.io.colore, t: mio as number | null, io: true }, { n: nome, c: r?.colore ?? '#888', t: suo, io: false }].sort((a, b) => (a.t ?? 1e9) - (b.t ?? 1e9))
    el.innerHTML = `<div class="soprattitolo">In diretta · ${esc(d.nome)}</div><div class="grande">${vinto ? 'Hai vinto!' : `Vince ${esc(nome)}`}</div>
      <div class="${vinto ? 'nuovo' : 'vecchio'}">${suo !== null ? `${vinto ? 'Davanti' : 'Dietro'} di ${virgola(Math.abs(suo - mio), 2)} secondi` : c_è ? 'Primo al traguardo' : `${esc(nome)} non è arrivato in fondo`}</div>
      <ol class="ordine">${righe.map((x) => `<li class="${x.io ? 'tu' : ''}"><i style="background:${x.c}"></i>${esc(x.n)}<span>${x.t !== null ? tempoTesto(x.t) : c_è ? 'in corsa…' : 'ritirato'}</span></li>`).join('')}</ol>
      ${D.vinte[0] + D.vinte[1] > 1 ? `<p class="nota">Siete ${D.vinte[0]} a ${D.vinte[1]}</p>` : ''}
      <p class="nota" role="status">${!c_è ? 'Il tuo amico è uscito.' : D.voglioRivincita ? `Aspetto che ${esc(nome)} accetti la rivincita` : D.vuoleRivincita ? `${esc(nome)} vuole la rivincita` : ''}</p>
      <div class="bottoni">${c_è && !D.voglioRivincita ? `<button class="riparti">${D.vuoleRivincita ? 'Accetta la rivincita' : 'Rivincita'}</button>` : ''}<button class="menu-b">Menu</button></div>`
    $('.riparti', el)?.addEventListener('click', () => { D.rivincita(); this.esitoDiretta() })
    $('.menu-b', el).addEventListener('click', () => this.lasciaDiretta(true))
  }

  /** Cambia l'auto del giocatore. L'auto di prima resta in vetrina finché la nuova non è arrivata (e solo se è ancora quella scelta). */
  private cambiaForma(f: Forma) {
    this.forma = f
    // subito al posto di quella di prima: mentre il modello arriva la scena continua a disegnarla
    const era = this.io.auto.pos
    this.io.auto = this.autoGiocatore(f)
    if (era && this.pista) { this.io.auto.metti(this.pista, era.s, era.d); this.copiaPrec(this.io) }
    this.io.forma = f
    // se il modello tarda, al posto dell'auto di prima (col nome della nuova) si vede che sta arrivando
    const attesa = window.setTimeout(() => {
      if (this.forma !== f || this.io.modello.forma === f || this.stato !== 'menu' || !this.vetrina) return
      this.vetrina.dataset.arriva = `Arriva ${AUTO[f].nome}…`; this.io.modello.gruppo.visible = false
    }, 180)
    const cambia = () => {
      clearTimeout(attesa)
      if (this.forma === f && this.vetrina) delete this.vetrina.dataset.arriva
      if (this.forma !== f || this.stato !== 'menu' || this.io.modello.forma === f) { if (this.forma === f) this.io.modello.gruppo.visible = true; return }
      congeda(this.io.modello)
      this.io.modello = creaAuto(this.io.colore, 7, false, f)
      this.scena.scena.add(this.io.modello.gruppo)
      this.vestiIo()
      this.preparaCorsa()
      // l'auto nuova «si sveglia»: frecce a lampi come all'apertura col telecomando, un'affondata sulle molle e la sgasata
      this.entrata = performance.now()
      this.io.modello.aspetto.molla.v = -0.75
      this.audio.sgasa()
    }
    void caricaAuto(f).then(cambia, cambia)
  }

  // ---------------------------------------------------------------- la sfida del giorno (giorno.ts)
  /** All'avvio con #giorno o ?giorno: la prova di oggi va impostata prima di caricare la sua tappa. */
  apriGiorno() {
    this.giorno = provaDiOggi()
    return this.giorno.tappa
  }

  /** Dalla presentazione o da un link a gioco aperto: si va alla tappa di oggi (se è già quella, senza ricaricarla). */
  entraGiorno() {
    if (this.landing) { this.landing.chiudi(); this.landing = null; this.ui.inert = false; this.audio.sospendi(false) }
    const vai = () => {
      if (this.sfida) this.lasciaSfida(false)
      const g = (this.giorno = provaDiOggi())
      if (!this.pista || this.rally || this.pista.dati.id !== g.tappa || this.stato !== 'menu') return this.avvia(g.tappa)
      this.modo = 'crono'
      this.condizione = g.meteo
      this.applicaMeteo()
      if (this.forma !== g.auto) this.cambiaForma(g.auto)
      this.recFantasma = fantasmaDi(g.n)
      this.preparaCorsa()
      this.menu()
    }
    return this.caricando ? this.pronto.then(vai) : vai()
  }

  /** Fuori dalla sfida del giorno: tornano l'auto, il modo e il meteo scelti. */
  private lasciaGiorno(subito: boolean) {
    this.giorno = null
    this.modo = (memoria.leggi('giro.modo') as Modo) || 'gara'
    this.condizione = risolviMeteo(this.sceltaMeteo)
    const f = autoScelta()
    if (!subito || !this.pista) { this.forma = f; return }
    if (f !== this.forma) this.cambiaForma(f)
    this.recFantasma = leggiFantasma(this.pista.dati.id)
    this.applicaMeteo()
  }

  /** Il tempo di riferimento dei settori: i migliori piloti del computer con l'auto di oggi, al loro passo pieno, sulla
   *  stessa strada e con lo stesso meteo (l'aderenza la mette il meteo in corso). Si calcola mentre si corre, una volta. */
  private simGiorno() {
    const g = this.giorno
    if (!g || riferimentoDi(g.n)) return null
    const iscritti = PILOTI.filter((c) => PILOTI_RIFERIMENTO.includes(c.nome)).map((c) => ({ c, forma: g.auto }))
    return new Simulazione([{ pista: new Pista(this.pista.dati), punti: this.confini }], PASSO_RIFERIMENTO, 11, iscritti)
  }

  /** Arrivo nella sfida del giorno: si conta il tentativo, si tiene il migliore e si mostrano i settori colorati. */
  private async arrivoGiorno() {
    const g = this.giorno!, d = this.pista.dati, grezzo = this.io.arrivo!, tempo = grezzo - this.bonus, bonus = this.bonus
    this.stato = 'arrivo'
    this.orbita = 0; this.camTaglio = false
    this.audio.arrivo(); this.ingressi.vibraGara('arrivo')
    const settori = durate([...this.passaggiGiorno, grezzo])
    const esito = registraTentativo(g.n, tempo, settori, this.registratore.chiudi(tempo))
    if (esito.migliore) this.recFantasma = fantasmaDi(g.n)
    await new Promise((ok) => setTimeout(ok, 1300))
    let rif = riferimentoDi(g.n)
    if (!rif) {
      const sim = (this.sim ??= this.simGiorno())!
      while (!sim.finita) { sim.avanza(12); await new Promise((ok) => setTimeout(ok, 4)) }
      rif = salvaRiferimento(g.n, sim.tempi)
    }
    if (this.stato !== 'arrivo' || this.giorno !== g) return
    apriArrivoGiorno(this.ui, { rione: d.colore, su: suColore(d.colore) }, { prova: g, tempo, settori, rif, esito, bonus }, {
      riprova: () => void this.via(),
      menu: () => { this.preparaCorsa(); this.menu() },
    })
    this.offriReplay()
  }

  private pausa() {
    const d = this.pista.dati, R = this.rally, P = this.prova, nome = (k: Vista) => VISTE.find(([v]) => v === k)![1]
    const totale = P ? P.km * 1000 : this.pista.traguardo, fatti = Math.max(0, Math.min(totale, this.metri(this.io)))
    const m = P ?? programma.find((t) => t.id === d.id)
    const record = R ? undefined : leggiFantasma(d.id)?.tempo
    this.audio.sospendi(true)
    apriPausa(this.ui, {
      colore: d.colore, su: suColore(d.colore), numero: String(R?.numero ?? d.numero ?? '').padStart(2, '0'), nome: esc(R?.nome ?? d.nome),
      sopra: this.coppa ? this.targaCoppa() : this.giorno ? `Sfida del giorno #${this.giorno.n}` : this.gioco === 'qualifica' ? 'Qualifica' : this.modo === 'gara' ? 'Gara' : 'Cronometro',
      mappa: m ? { d: m.d, w: m.w, h: m.h } : { d: 'M0 0', w: 1, h: 1 }, fatta: fatti / totale,
      numeri: [...(this.gioco === 'gara' ? [['Posizione', `${this.classifica().indexOf(this.io) + 1}° su ${this.tutti.length}`] as [string, string]] : []),
        ['Tempo', $('.tempo', this.ui)?.textContent ?? ''], ['Strada', `${virgola(fatti / 1000)} di ${virgola(totale / 1000)} km`],
        ...(record && this.gioco !== 'gara' ? [['Il tuo record', tempoTesto(record)] as [string, string]] : [])],
      esci: this.coppa ? 'La coppa resta aperta: questa gara si rifà.' : 'Si torna al menu.',
    }, {
      continua: () => this.riprendi(),
      riparti: () => void this.via(),
      esci: () => { if (this.pista.primo) { this.preparaCorsa(); this.menu() } else void this.avvia(this.prova!.id) },
      impostazioni: (chiuse) => apriImpostazioni(this.ui, this.ingressi, () => { this.rileggiVista(); this.guardaDaFermo(); chiuse() }),
      telecamera: (passo) => {
        if (passo) {
          this.vista = VISTE[(VISTE.findIndex(([v]) => v === this.vista) + passo + VISTE.length) % VISTE.length][0]
          memoria.scrivi('giro.vista', this.vista); this.aggiornaPulsanti(); this.guardaDaFermo()
        }
        return nome(this.vista)
      },
      // a gradini di un quarto, da spenti a pieni; la radio non c'entra
      audio: (passo) => {
        if (passo) { this.audio.volume = Math.min(1, Math.max(0, Math.round(this.audio.volume * 4) / 4 + passo / 4)); this.audio.sospendi(true); this.aggiornaPulsanti() }
        return this.audio.volume ? `${Math.round(this.audio.volume * 100)}%` : 'Spenti'
      },
      radio: (passo) => { if (passo) radio.passa(passo, true); return radio.nome },
    })
  }
  /** In pausa la scena si ridisegna una volta, dalla telecamera appena scelta. */
  private guardaDaFermo() { this.posaCamera(0, true); this.pausaDisegnata = false }
}

/** Il materiale con cui three.js disegna un oggetto nella mappa delle ombre (WebGLShadowMap, getDepthMaterial): stesse
 *  scelte, stesso shader. */
const OMBRE = new Map<string, THREE.MeshDepthMaterial>()
function materialeOmbra(m: THREE.MeshStandardMaterial) {
  const lato = m.shadowSide ?? (m.side === THREE.DoubleSide ? THREE.DoubleSide : m.side === THREE.FrontSide ? THREE.BackSide : THREE.FrontSide)
  const taglio = m.alphaToCoverage ? 0.5 : m.alphaTest, k = `${lato}/${taglio > 0}/${m.map ? m.map.channel : ''}/${m.alphaMap ? m.alphaMap.channel : ''}`
  let o = OMBRE.get(k)
  if (!o) { o = new THREE.MeshDepthMaterial({ side: lato, alphaTest: taglio, map: m.map, alphaMap: m.alphaMap }); OMBRE.set(k, o) }
  return o
}

/** Il triangolo su cui si compilano gli effetti d'immagine, come quello di postprocessing. */
const TELO = new THREE.BufferGeometry()
TELO.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3))
TELO.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 2, 0, 0, 2]), 2))

function angolo(a: number) {
  while (a > Math.PI) a -= 2 * Math.PI
  while (a < -Math.PI) a += 2 * Math.PI
  return a
}

// il pilota perso da localStorage torna dalla copia di riserva (riserva.ts): se c'era, si ricarica subito la pagina
// (la lettura dura qualche millisecondo, molto meno del caricamento della città)
void ripristina().then((rimesso) => { if (rimesso) location.reload() })

// un link di sfida (#sfida=…) si legge prima di tutto: si va dritti alla sua tappa, senza presentazione.
// Il frammento si toglie dall'indirizzo, così ricaricando la pagina non si riapre la sfida.
const frammento = frammentoSfida(), profilo = frammentoProfilo(), duello = frammentoDuello()
// la sfida del giorno: #giorno (il link condiviso) o ?giorno porta dritti alla prova di oggi
const delGiorno = !frammento && !duello && (location.hash === FRAMMENTO || new URLSearchParams(location.search).has('giorno'))
if (frammento || duello || profilo !== null || location.hash === FRAMMENTO) history.replaceState(null, '', location.pathname + location.search)
const richiesta = new URLSearchParams(location.search).get('tappa') || (frammento || duello || delGiorno || profilo !== null ? '' : location.hash.slice(1))
const gioco = new Gioco()
const sfida = frammento ? decodificaSfida(frammento) : Promise.resolve(null)
const foglio = nellIndirizzo() // ?classifica, ?officina…: si va dritti al menu e si apre quel foglio
if (richiesta || frammento || duello || delGiorno || foglio) $('#landing').hidden = true
seguiIndirizzi()
void sfida.then((l) => {
  if (duello) { gioco.cercaDiretta(duello); return } // la strada la dice chi ha invitato
  if (l?.ok) gioco.apriSfida(l.sfida)
  else if (l) { avvisoLink(document.body, l.motivo); if (!richiesta) gioco.presenta() }
  else if (!richiesta && !delGiorno && !foglio) gioco.presenta()
  if (profilo !== null) void arrivaProfilo(document.querySelector<HTMLElement>('#landing:not([hidden])') ?? $('#interfaccia'), profilo)
  // un collegamento a una tappa precisa va dritto al gioco; tutti gli altri passano dalla presentazione
  const tappa = (l?.ok && l.sfida.tappa) || (delGiorno && !richiesta && gioco.apriGiorno()) || richiesta || memoria.leggi('giro.tappa') || 'centro'
  return gioco.avvia(tappa)
}).catch((e) => {
  $('#interfaccia').innerHTML = `<div class="caricamento"><p>Non riesco a caricare la tappa: ${esc(String(e.message))}</p></div>`
  console.error(e)
})
addEventListener('hashchange', () => {
  const pr = frammentoProfilo()
  if (pr !== null) { history.replaceState(null, '', location.pathname + location.search); void arrivaProfilo(document.querySelector<HTMLElement>('#landing:not([hidden])') ?? $('#interfaccia'), pr); return }
  if (location.hash === FRAMMENTO) { history.replaceState(null, '', location.pathname + location.search); void gioco.entraGiorno(); return }
  const du = frammentoDuello()
  if (du) { history.replaceState(null, '', location.pathname + location.search); gioco.cercaDiretta(du); return }
  const f = frammentoSfida()
  if (!f) return
  history.replaceState(null, '', location.pathname + location.search)
  void decodificaSfida(f).then((l) => l.ok ? gioco.riceviSfida(l.sfida) : avvisoLink(document.body, l.motivo)).catch(console.error)
})
addEventListener(AUTO_CAMBIATA, () => gioco.autoDalProfilo())
;(window as unknown as { gioco: Gioco }).gioco = gioco
