// Il Giro dei Rioni: avvio, ciclo di gioco a passo fisso, telecamere e interfaccia.

import * as THREE from 'three'
import { Audio } from './audio'
import { COLORI_AUTO, creaAuto, type ModelloAuto } from './auto'
import { Ingressi } from './comandi'
import { Effetti } from './effetti'
import { leggiFantasma, posaFantasma, Registratore, salvaFantasma, type Registrazione } from './fantasma'
import { Auto, fermo, PASSO, type Comandi } from './fisica'
import { caricaTappa, Pista } from './pista'
import { Scena, type Qualità } from './scena'

type Stato = 'menu' | 'via' | 'corsa' | 'arrivo' | 'pausa'
type Vista = 'dietro' | 'alto'

const $ = <T extends HTMLElement = HTMLElement>(s: string, r: ParentNode = document) => r.querySelector(s) as T
const tempoTesto = (t: number) => {
  const m = Math.floor(t / 60), s = t - m * 60
  return `${m}:${s.toFixed(2).padStart(5, '0')}`.replace('.', ',')
}
const BONUS_PORTA = 0.5

function sceltaQualità(): Qualità {
  const p = new URLSearchParams(location.search).get('q')
  const telefono = matchMedia('(pointer: coarse)').matches
  const nome = (p as Qualità['nome']) || (telefono ? 'media' : 'alta')
  if (nome === 'bassa') return { nome, ombre: 0, alberi: 600, pixel: 1 }
  if (nome === 'media') return { nome, ombre: 1024, alberi: 1400, pixel: Math.min(devicePixelRatio, 1.5) }
  return { nome: 'alta', ombre: 2048, alberi: 2800, pixel: Math.min(devicePixelRatio, 2) }
}

class Gioco {
  private renderer: THREE.WebGLRenderer
  private camera = new THREE.PerspectiveCamera(62, 1, 0.3, 40000)
  private q = sceltaQualità()
  private ingressi = new Ingressi()
  private audio = new Audio()
  private pista!: Pista
  private scena!: Scena
  private effetti!: Effetti
  private auto!: Auto
  private modello!: ModelloAuto
  private fantasma: ModelloAuto | null = null
  private recFantasma: Registrazione | null = null
  private registratore = new Registratore()
  private stato: Stato = 'menu'
  private vista: Vista = (localStorage.getItem('giro.vista') as Vista) || 'dietro'
  private colore = localStorage.getItem('giro.colore') || 'rosso'
  private passi = 0
  private bonus = 0
  private attesa = 0 // conto alla rovescia
  private ultimoUrto = -99
  private porteFatte: { nome: string; pulita: boolean }[] = []
  private prossimaPorta = 0
  private accumulo = 0
  private prec = { x: 0, y: 0, z: 0, θ: 0 }
  private scossa = 0
  private camPos = new THREE.Vector3()
  private camGuarda = new THREE.Vector3()
  private camθ = 0
  private ui = $('#interfaccia')
  private ultimoT = performance.now()
  private cmd: Comandi = fermo
  private orbita = 0

  constructor() {
    const canvas = $<HTMLCanvasElement>('#scena')
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false, depth: true })
    this.renderer.setPixelRatio(this.q.pixel)
    this.renderer.shadowMap.enabled = this.q.ombre > 0
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap
    this.renderer.toneMapping = THREE.NoToneMapping
    addEventListener('resize', () => this.dimensioni())
    this.ingressi.onAzione = (a) => this.azione(a)
  }

  async avvia(id: string) {
    this.ui.innerHTML = `<div class="caricamento"><div class="titolo">Il Giro dei Rioni</div><div class="barra"><i></i></div><p>Preparo le strade…</p></div>`
    const dati = await caricaTappa(id)
    this.pista = new Pista(dati)
    await new Promise((r) => setTimeout(r, 30))
    this.scena = new Scena(this.pista, this.renderer, this.q)
    this.effetti = new Effetti(this.renderer, this.scena.scena, this.camera, this.q)
    this.auto = new Auto()
    this.modello = creaAuto(COLORI_AUTO[this.colore], 7)
    this.scena.scena.add(this.modello.gruppo)
    this.recFantasma = leggiFantasma(id)
    this.dimensioni()
    this.preparaCorsa()
    this.menu()
    this.renderer.setAnimationLoop(() => this.fotogramma())
  }

  private dimensioni() {
    const w = innerWidth, h = innerHeight
    this.renderer.setSize(w, h, false)
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix()
    this.effetti?.dimensioni(w, h)
  }

  // ---------------------------------------------------------------- stati
  private preparaCorsa() {
    this.auto.metti(this.pista, 11)
    this.copiaPrec()
    this.passi = 0; this.bonus = 0; this.ultimoUrto = -99
    this.porteFatte = []; this.prossimaPorta = 0
    this.registratore = new Registratore()
    this.scena.staccaSegni()
    this.camθ = this.auto.θ
    this.posaCamera(1, true)
    if (this.fantasma) { this.scena.scena.remove(this.fantasma.gruppo); this.fantasma = null }
    if (this.recFantasma) {
      this.fantasma = creaAuto('#cfd8e0', 0, true)
      this.scena.scena.add(this.fantasma.gruppo)
      this.fantasma.gruppo.visible = false
    }
  }

  private via() {
    this.audio.avvia()
    this.preparaCorsa()
    this.stato = 'via'
    this.attesa = 3.2
    this.hud()
  }

  private azione(a: 'ricomincia' | 'vista' | 'pausa' | 'audio') {
    if (a === 'vista') { this.vista = this.vista === 'dietro' ? 'alto' : 'dietro'; localStorage.setItem('giro.vista', this.vista) }
    if (a === 'audio') { this.audio.alterna(); this.aggiornaPulsanti() }
    if (a === 'ricomincia' && this.stato !== 'menu') this.via()
    if (a === 'pausa') {
      if (this.stato === 'corsa' || this.stato === 'via') { this.statoPrimaPausa = this.stato; this.stato = 'pausa'; this.pausa() }
      else if (this.stato === 'pausa') this.riprendi()
    }
  }
  private statoPrimaPausa: Stato = 'corsa'
  private riprendi() { this.stato = this.statoPrimaPausa; $('.pannello')?.remove() }

  // ---------------------------------------------------------------- ciclo
  private fotogramma() {
    const ora = performance.now()
    let dt = (ora - this.ultimoT) / 1000
    this.ultimoT = ora
    dt = Math.min(dt, 0.1)

    if (this.stato === 'via') {
      const prima = Math.ceil(this.attesa)
      this.attesa -= dt
      const dopo = Math.ceil(this.attesa)
      if (dopo !== prima && dopo >= 1 && dopo <= 3) { this.audio.semaforo(false); this.semaforo(4 - dopo) }
      if (this.attesa <= 0) { this.audio.semaforo(true); this.semaforo(4); this.stato = 'corsa' }
    }

    const inCorsa = this.stato === 'corsa' || this.stato === 'arrivo'
    if (this.stato !== 'pausa') {
      this.cmd = this.ingressi.leggi(dt)
      this.accumulo += dt
      while (this.accumulo >= PASSO) {
        this.accumulo -= PASSO
        this.copiaPrec()
        if (inCorsa) this.passo()
      }
    }
    const α = inCorsa ? this.accumulo / PASSO : 1
    this.disegnaAuto(α, dt)
    this.posaCamera(dt)
    this.scena.particelle.aggiorna(this.stato === 'pausa' ? 0 : dt)
    const giri = this.auto.giriMotore()
    const gasVia = this.stato === 'via' ? this.cmd.gas : 0
    this.audio.aggiorna(this.stato === 'via' ? 900 + gasVia * 4000 : giri.giri, inCorsa ? this.cmd.gas : gasVia,
      inCorsa ? this.auto.slittamento : 0, this.stato !== 'menu' && this.stato !== 'pausa')
    if (inCorsa || this.stato === 'via') this.aggiornaHud(giri.marcia)
    this.effetti.disegna(dt)
  }

  private copiaPrec() { const a = this.auto; this.prec = { x: a.x, y: a.y, z: a.z, θ: a.θ } }

  private passo() {
    const a = this.auto
    const finito = this.stato === 'arrivo'
    const c: Comandi = finito ? { sterzo: this.cmd.sterzo * 0.5, gas: 0, freno: 0.5, frenoAMano: false } : this.cmd
    const sPrima = a.pos.s
    a.passo(c, this.pista)
    if (!finito) {
      this.passi++
      this.registratore.registra(a.x, a.y, a.z, a.θ)
    }
    const t = this.passi * PASSO

    if (a.urto) {
      this.ultimoUrto = t
      this.audio.urto(a.urto.forza)
      this.scossa = Math.max(this.scossa, a.urto.forza)
      this.scena.particelle.scintille(a.urto.x, a.y, a.urto.z, a.urto.forza)
    }

    // segni delle gomme posteriori e fumo
    const s = Math.sin(a.θ), co = Math.cos(a.θ)
    for (const [k, lato] of [[0, -1], [1, 1]] as const) {
      const x = a.x - s * 0.95 + co * 0.62 * lato, z = a.z - co * 0.95 - s * 0.62 * lato
      if (a.slittamento > 0.3) {
        this.scena.segno(x, a.y, z, k, a.slittamento)
        if (Math.random() < a.slittamento * 0.5) this.scena.particelle.fumo(x, a.y, z, a.slittamento)
      } else this.scena.segno(x, a.y, z, k, 0)
    }

    if (finito) return
    // porte dei luoghi
    const porte = this.pista.dati.porte
    while (this.prossimaPorta < this.scena.porte.length && a.pos.s >= this.scena.porte[this.prossimaPorta].s && sPrima < this.scena.porte[this.prossimaPorta].s + 5) {
      const p = porte[this.prossimaPorta]
      const pulita = t - this.ultimoUrto > 2.5
      if (pulita) this.bonus += BONUS_PORTA
      this.porteFatte.push({ nome: p.nome, pulita })
      this.audio.campanella()
      this.cartiglio(p.nome, p.riga, pulita)
      this.prossimaPorta++
    }
    if (a.pos.s >= this.pista.lunghezza - 12) this.arrivo()
  }

  // ---------------------------------------------------------------- disegno
  private disegnaAuto(α: number, dt: number) {
    const a = this.auto, m = this.modello, p = this.prec
    let dθ = a.θ - p.θ
    if (dθ > Math.PI) dθ -= 2 * Math.PI
    if (dθ < -Math.PI) dθ += 2 * Math.PI
    m.gruppo.position.set(p.x + (a.x - p.x) * α, p.y + (a.y - p.y) * α, p.z + (a.z - p.z) * α)
    m.gruppo.rotation.set(0, p.θ + dθ * α, 0)
    // beccheggio con la pendenza, rollio in curva, affondata in frenata
    const lungo = Math.sin(a.θ) * a.pos.tx + Math.cos(a.θ) * a.pos.tz
    const pend = Math.atan(a.pos.pendenza * lungo)
    m.gruppo.rotation.x = -pend
    m.gruppo.rotation.order = 'YXZ'
    m.scocca.rotation.z = THREE.MathUtils.clamp(a.ay * 0.012, -0.07, 0.07)
    m.scocca.rotation.x = THREE.MathUtils.clamp(-a.ax * 0.006, -0.04, 0.04)
    for (const r of m.ruote) r.rotation.x = a.giriRuote
    for (const f of m.anteriori) f.rotation.y = a.sterzo
    ;(m.stop as THREE.MeshStandardMaterial).emissiveIntensity = this.cmd.freno > 0 ? 3 : 0.4
    this.scena.seguiOmbra(m.gruppo.position.x, m.gruppo.position.y, m.gruppo.position.z)

    if (this.fantasma && this.recFantasma) {
      const passo = this.passi + α
      const f = this.stato === 'corsa' ? posaFantasma(this.recFantasma, passo) : null
      this.fantasma.gruppo.visible = !!f
      if (f) { this.fantasma.gruppo.position.set(f.x, f.y, f.z); this.fantasma.gruppo.rotation.y = f.θ }
    }
    this.scossa = Math.max(0, this.scossa - dt * 2.5)
  }

  private posaCamera(dt: number, subito = false) {
    const a = this.modello.gruppo.position
    const θa = this.modello.gruppo.rotation.y
    // nel menu la telecamera gira piano intorno all'auto
    if (this.stato === 'menu') {
      this.orbita += dt * 0.12
      const r = 7.5
      this.camera.position.set(a.x + Math.sin(θa + 2.4 + this.orbita) * r, a.y + 2.2, a.z + Math.cos(θa + 2.4 + this.orbita) * r)
      this.camera.lookAt(a.x, a.y + 0.8, a.z)
      this.camera.fov = 45; this.camera.updateProjectionMatrix()
      return
    }
    // segue la direzione dell'auto, ma con calma (e la direzione del movimento quando derapa)
    const v = this.auto.velocità
    let dirMoto = θa
    if (v > 3) {
      const s = Math.sin(θa), c = Math.cos(θa)
      const wx = this.auto.vx * s + this.auto.vy * c, wz = this.auto.vx * c - this.auto.vy * s
      dirMoto = Math.atan2(wx, wz)
      if (this.auto.vx < 0) dirMoto = θa
    }
    let obiettivo = θa + angolo(dirMoto - θa) * 0.5
    let d = angolo(obiettivo - this.camθ)
    this.camθ += subito ? d : d * (1 - Math.exp(-dt * (this.vista === 'alto' ? 2.5 : 5)))
    obiettivo = this.camθ
    const fx = Math.sin(obiettivo), fz = Math.cos(obiettivo)
    const vicino = this.vista === 'dietro'
    const dist = vicino ? 6.4 + v * 0.03 : 15, alt = vicino ? 2.3 : 21
    const pos = new THREE.Vector3(a.x - fx * dist, a.y + alt, a.z - fz * dist)
    const minY = this.pista.quotaTerreno(pos.x, pos.z) + 1.2
    if (pos.y < minY) pos.y = minY
    const guarda = new THREE.Vector3(a.x + fx * (vicino ? 4 : 7), a.y + (vicino ? 1.1 : 0), a.z + fz * (vicino ? 4 : 7))
    const k = subito ? 1 : 1 - Math.exp(-dt * 9)
    this.camPos.lerp(pos, k); this.camGuarda.lerp(guarda, subito ? 1 : 1 - Math.exp(-dt * 14))
    if (subito) { this.camPos.copy(pos); this.camGuarda.copy(guarda) }
    this.camera.position.copy(this.camPos)
    if (this.scossa > 0) {
      const s = this.scossa * this.scossa * 0.35
      this.camera.position.x += (Math.random() - 0.5) * s
      this.camera.position.y += (Math.random() - 0.5) * s
      this.camera.position.z += (Math.random() - 0.5) * s
    }
    this.camera.lookAt(this.camGuarda)
    const fov = (vicino ? 60 : 50) + Math.min(14, v * 0.32)
    if (Math.abs(this.camera.fov - fov) > 0.05) { this.camera.fov += (fov - this.camera.fov) * Math.min(1, dt * 3); this.camera.updateProjectionMatrix() }
  }

  // ---------------------------------------------------------------- interfaccia
  private menu() {
    this.stato = 'menu'
    const d = this.pista.dati
    const salita = Math.round(Math.max(...d.percorso.map((p) => p[1])) - Math.min(...d.percorso.map((p) => p[1])))
    const rec = this.recFantasma ? tempoTesto(this.recFantasma.tempo) : '—'
    this.ui.innerHTML = `
      <div class="menu" style="--rione:${d.colore}">
        <div class="cartolina">
          <div class="soprattitolo">Il Giro dei Rioni</div>
          <div class="tappa">Tappa ${d.numero ?? ''}</div>
          <h1>${d.nome}</h1>
          <p class="sotto">${d.sottotitolo}</p>
          <div class="dati">
            <span><b>${(d.lunghezza / 1000).toFixed(1).replace('.', ',')} km</b>percorso</span>
            <span><b>${salita} m</b>di salita</span>
            <span><b>${d.porte.length}</b>luoghi</span>
            <span><b>${rec}</b>record</span>
          </div>
          <div class="colori">${Object.entries(COLORI_AUTO).map(([k, c]) => `<button class="colore ${k === this.colore ? 'scelto' : ''}" data-c="${k}" style="background:${c}" aria-label="${k}"></button>`).join('')}</div>
          <button class="parti">Parti!</button>
          <div class="aiuto">${this.ingressi.touchAttivo || matchMedia('(pointer: coarse)').matches
            ? 'Sterzo a sinistra, pedali a destra'
            : '<kbd>↑</kbd><kbd>↓</kbd><kbd>←</kbd><kbd>→</kbd> guida · <kbd>spazio</kbd> freno a mano · <kbd>C</kbd> vista · <kbd>R</kbd> riparti'}</div>
        </div>
        <p class="avviso">Gioco a strade chiuse. In città si va piano.</p>
        <p class="crediti">${d.crediti.join(' · ')}</p>
      </div>`
    this.ui.querySelectorAll<HTMLButtonElement>('.colore').forEach((b) => b.addEventListener('click', () => {
      this.colore = b.dataset.c!
      localStorage.setItem('giro.colore', this.colore)
      this.modello.carrozzeria.color.set(COLORI_AUTO[this.colore])
      this.ui.querySelectorAll('.colore').forEach((x) => x.classList.toggle('scelto', x === b))
    }))
    $('.parti', this.ui).addEventListener('click', () => this.via())
  }

  private hud() {
    const d = this.pista.dati
    const telefono = matchMedia('(pointer: coarse)').matches
    this.ui.innerHTML = `
      <div class="hud" style="--rione:${d.colore}">
        <div class="cronometro"><div class="tempo">0:00,00</div><div class="confronto"></div></div>
        <div class="percorso"><div class="linea"></div>${d.porte.map((p) => `<i class="tacca" style="left:${(p.s / d.lunghezza) * 100}%"></i>`).join('')}<b class="io"></b><b class="ombra"></b></div>
        <div class="tachimetro"><span class="kmh">0</span><small>km/h</small><span class="marcia">1</span></div>
        <div class="pulsanti">
          <button data-a="vista" aria-label="Cambia vista">🎥</button>
          <button data-a="audio" aria-label="Audio">🔊</button>
          <button data-a="pausa" aria-label="Pausa">❚❚</button>
        </div>
        <div class="cartigli"></div>
        <div class="semaforo"><i></i><i></i><i></i></div>
      </div>`
    this.ui.querySelectorAll<HTMLButtonElement>('.pulsanti button').forEach((b) =>
      b.addEventListener('click', () => this.azione(b.dataset.a as 'vista')))
    this.aggiornaPulsanti()
    if (telefono) this.ingressi.creaTouch($('.hud', this.ui))
  }

  private aggiornaPulsanti() {
    const b = $('[data-a="audio"]', this.ui)
    if (b) b.textContent = this.audio.muto ? '🔇' : '🔊'
  }

  private semaforo(n: number) {
    const s = $('.semaforo', this.ui)
    if (!s) return
    s.classList.add('acceso')
    s.querySelectorAll('i').forEach((l, i) => l.className = n >= 4 ? 'verde' : i < n ? 'rosso' : '')
    if (n >= 4) setTimeout(() => s.classList.remove('acceso'), 900)
  }

  private aggiornaHud(marcia: number) {
    const t = this.passi * PASSO
    const tempo = $('.tempo', this.ui)
    if (!tempo) return
    tempo.textContent = tempoTesto(Math.max(0, t - this.bonus))
    $('.kmh', this.ui).textContent = String(Math.round(Math.abs(this.auto.vx) * 3.6))
    $('.marcia', this.ui).textContent = this.auto.vx < -0.5 ? 'R' : String(marcia)
    const fr = Math.min(1, this.auto.pos.s / this.pista.lunghezza)
    $('.io', this.ui).style.left = `${fr * 100}%`
    const om = $('.ombra', this.ui), conf = $('.confronto', this.ui)
    if (this.recFantasma && this.stato === 'corsa') {
      const f = posaFantasma(this.recFantasma, this.passi)
      if (f) {
        const pf = this.pista.trova(f.x, f.z)
        om.style.left = `${(pf.s / this.pista.lunghezza) * 100}%`; om.style.display = 'block'
        // distacco in secondi stimato dalla distanza e dalla velocità
        const ds = pf.s - this.auto.pos.s
        const sec = ds / Math.max(8, this.auto.velocità)
        conf.textContent = `${sec > 0 ? '+' : '−'}${Math.abs(sec).toFixed(1).replace('.', ',')} sul record`
        conf.className = `confronto ${sec > 0 ? 'dietro' : 'avanti'}`
      }
    } else om.style.display = 'none'
  }

  private cartiglio(nome: string, riga: string, pulita: boolean) {
    const box = $('.cartigli', this.ui)
    if (!box) return
    const el = document.createElement('div')
    el.className = 'cartiglio'
    el.innerHTML = `<small>${this.pista.dati.nome} · cartolina ${this.porteFatte.length} di ${this.pista.dati.porte.length}</small><b>${nome}</b>${riga ? `<p>${riga}</p>` : ''}
      ${pulita ? `<span class="bonus">porta pulita −${BONUS_PORTA.toFixed(1).replace('.', ',')} s</span>` : ''}`
    box.appendChild(el)
    setTimeout(() => el.classList.add('via'), 3200)
    setTimeout(() => el.remove(), 3800)
  }

  private arrivo() {
    this.stato = 'arrivo'
    this.audio.arrivo()
    const d = this.pista.dati
    const tempo = this.passi * PASSO - this.bonus
    const vecchio = this.recFantasma?.tempo
    const record = vecchio === undefined || tempo < vecchio
    if (record) {
      this.recFantasma = { ...this.registratore.chiudi(tempo) }
      salvaFantasma(d.id, this.recFantasma)
    }
    // album delle cartoline
    const album: string[] = JSON.parse(localStorage.getItem('giro.album') || '[]')
    for (const p of this.porteFatte) if (!album.includes(`${d.id}:${p.nome}`)) album.push(`${d.id}:${p.nome}`)
    localStorage.setItem('giro.album', JSON.stringify(album))
    this.coriandoli(d.colore)

    setTimeout(() => {
      if (this.stato !== 'arrivo') return
      const el = document.createElement('div')
      el.className = 'pannello arrivo'
      el.style.setProperty('--rione', d.colore)
      el.innerHTML = `
        <div class="soprattitolo">Arrivo · Tappa ${d.numero ?? ''} · ${d.nome}</div>
        <div class="grande">${tempoTesto(tempo)}</div>
        <div class="${record ? 'nuovo' : 'vecchio'}">${record ? (vecchio === undefined ? 'Primo tempo registrato!' : `Nuovo record! (−${(vecchio - tempo).toFixed(2).replace('.', ',')} s)`) : `Record: ${tempoTesto(vecchio!)}`}</div>
        <div class="album">${d.porte.map((p) => {
          const f = this.porteFatte.find((x) => x.nome === p.nome)
          return `<div class="francobollo ${f ? 'preso' : ''}"><b>${p.nome}</b><small>${f ? (f.pulita ? 'porta pulita ★' : 'raccolta') : 'mancata'}</small></div>`
        }).join('')}</div>
        ${this.bonus > 0 ? `<p class="nota">Bonus porte pulite: −${this.bonus.toFixed(1).replace('.', ',')} s</p>` : ''}
        <div class="bottoni"><button class="riparti">Riparti (R)</button><button class="menu-b">Menu</button></div>`
      this.ui.appendChild(el)
      $('.riparti', el).addEventListener('click', () => this.via())
      $('.menu-b', el).addEventListener('click', () => { this.preparaCorsa(); this.menu() })
    }, 1300)
  }

  private pausa() {
    const el = document.createElement('div')
    el.className = 'pannello'
    el.innerHTML = `<div class="grande piccolo">Pausa</div>
      <div class="bottoni"><button class="continua">Continua</button><button class="riparti">Riparti</button><button class="menu-b">Menu</button></div>`
    this.ui.appendChild(el)
    $('.continua', el).addEventListener('click', () => this.riprendi())
    $('.riparti', el).addEventListener('click', () => this.via())
    $('.menu-b', el).addEventListener('click', () => { this.preparaCorsa(); this.menu() })
  }

  private coriandoli(colore: string) {
    const c = document.createElement('canvas')
    c.className = 'coriandoli'
    c.width = innerWidth; c.height = innerHeight
    this.ui.appendChild(c)
    const g = c.getContext('2d')!
    const colori = [colore, '#f3ead6', '#e3b23c', '#2f6d8a']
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

const tappa = new URLSearchParams(location.search).get('tappa') || 'laorca'
const gioco = new Gioco()
gioco.avvia(tappa).catch((e) => {
  $('#interfaccia').innerHTML = `<div class="caricamento"><p>Non riesco a caricare la tappa: ${e.message}</p></div>`
  console.error(e)
})
;(window as unknown as { gioco: Gioco }).gioco = gioco
