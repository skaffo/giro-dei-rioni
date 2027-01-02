// Il replay: tutte le auto della corsa appena finita, registrate mentre si corre, riviste con le riprese della tivù.
// Si rimettono nelle auto vere posizione, sterzo e gomme di ogni istante: così luci, fumo, spruzzi e motori sono quelli.
// Le telecamere stanno sulla strada o sopra (mai dentro le case) e tagliano da sole quando l'auto non si vede più.

import * as THREE from 'three'
import type { Auto, Comandi } from './fisica'
import type { Pista } from './pista'

export interface InRipresa { auto: Auto; cmd: Comandi }
const OGNI = 2, CAMPI = 13 // un campione ogni due passi di fisica: trenta al secondo

/** Riempie la registrazione passo dopo passo. */
export class Registro {
  private dati: Float32Array
  private passi = 0
  campioni = 0
  /** l'ultimo campione posato: se si va avanti di poco la strada si cerca lì vicino, dopo un salto dappertutto */
  private vicino = new Map<Auto, number>()
  constructor(readonly auto: number) { this.dati = new Float32Array(auto * CAMPI * 1800) }
  passo(tutte: InRipresa[], presente: (i: number) => boolean) {
    if (this.passi++ % OGNI || tutte.length !== this.auto) return
    let k = this.campioni * this.auto * CAMPI
    if (k + this.auto * CAMPI > this.dati.length) { const d = new Float32Array(this.dati.length * 2); d.set(this.dati); this.dati = d }
    tutte.forEach(({ auto: a, cmd }, i) => {
      // chi è in un altro settore non c'è: x = NaN
      this.dati.set([presente(i) ? a.x : NaN, a.y, a.z, a.θ, a.vx, a.vy, a.ax, a.ay, a.giriRuote, a.sterzo, a.slittamento, cmd.gas, cmd.freno], k); k += CAMPI
    })
    this.campioni++
  }
  /** Solo l'auto `i`, compatta: per salvare il replay del record (archivio.ts). */
  colonna(i: number): Float32Array {
    const o = new Float32Array(this.campioni * CAMPI)
    for (let n = 0; n < this.campioni; n++) o.set(this.dati.subarray((n * this.auto + i) * CAMPI, (n * this.auto + i + 1) * CAMPI), n * CAMPI)
    return o
  }
  /** Un registro di una sola auto da una colonna salvata. */
  static daColonna(dati: Float32Array, campioni: number) {
    const r = new Registro(1)
    r.dati = dati.length >= campioni * CAMPI ? dati : new Float32Array(campioni * CAMPI)
    r.campioni = Math.min(campioni, Math.floor(r.dati.length / CAMPI))
    return r
  }
  /** secondi registrati */
  get durata() { return Math.max(0, this.campioni - 1) * OGNI / 60 }
  /** Mette l'auto `i` com'era al secondo `t`. Falso se in quel momento era in un altro settore. */
  posa(i: number, t: number, c: InRipresa, pista: Pista) {
    if (i >= this.auto) return false // un'auto che nel registro non c'è (il replay del record ha solo chi gioca)
    const f = THREE.MathUtils.clamp((t * 60) / OGNI, 0, this.campioni - 1), n = Math.min(this.campioni - 2, Math.floor(f)), q = f - n, D = this.dati
    const a = (n * this.auto + i) * CAMPI, b = a + this.auto * CAMPI
    if (n < 0 || Number.isNaN(D[a]) || Number.isNaN(D[b])) return false
    // rimesso in strada: fra i due punti non si scivola, si salta
    const salto = Math.hypot(D[b] - D[a], D[b + 2] - D[a + 2]) > 5, u = salto ? Math.round(q) : q, v = (j: number) => D[a + j] + (D[b + j] - D[a + j]) * u, o = c.auto
    let dθ = D[b + 3] - D[a + 3]; dθ -= Math.round(dθ / (2 * Math.PI)) * 2 * Math.PI
    o.x = v(0); o.y = v(1); o.z = v(2); o.θ = D[a + 3] + dθ * u; o.vx = v(4); o.vy = v(5); o.ax = v(6); o.ay = v(7); o.giriRuote = v(8); o.sterzo = v(9); o.slittamento = v(10)
    o.pos = pista.trova(o.x, o.z, this.vicino.get(o) === n || this.vicino.get(o) === n - 1 ? o.pos.i : undefined)
    this.vicino.set(o, n)
    c.cmd = { sterzo: 0, gas: v(11), freno: v(12), frenoAMano: false }
    return true
  }
}

export type Ripresa = 'regia' | 'bordo' | 'drone' | 'elicottero' | 'seguito'
export const RIPRESE: [Ripresa, string][] = [['regia', 'Regia'], ['bordo', 'A bordo'], ['drone', 'Drone'], ['elicottero', 'Elicottero'], ['seguito', 'Da dietro']]
type Taglio = 'strada' | 'drone' | 'elicottero' | 'bordo' | 'davanti' | 'ruota' | 'seguito'
const SCALETTA: Taglio[] = ['strada', 'ruota', 'strada', 'elicottero', 'strada', 'davanti', 'drone', 'strada', 'bordo', 'elicottero']

/** Sceglie le inquadrature e muove la telecamera. */
export class Regia {
  scelta: Ripresa = 'regia'
  /** l'inquadratura di adesso: per la sfocatura e le gocce sulla lente (main.ts) */
  get inquadratura() { return this.taglio }
  readonly pos = new THREE.Vector3()
  readonly guarda = new THREE.Vector3()
  private taglio: Taglio = 'davanti'
  private n = -1
  private da = 0
  private nascosta = 0
  private lato = 1
  private nuovo = true
  private fov = 50
  /** `elicottero`: dove sta la telecamera dell'elicottero della diretta (elicotteri.ts), se c'è */
  constructor(private pista: Pista, private traguardo: number, private tetto: number, private elicottero: THREE.Vector3 | null = null) {}
  /** si riparte da un'inquadratura nuova (salto nel tempo, cambio di telecamera) */
  taglia() { this.nuovo = true }

  /** Dal punto fisso l'auto si vede? La linea fra i due deve restare più o meno sulla strada. */
  private siVede(a: Auto) {
    for (let k = 1; k < 7; k++) {
      const q = this.pista.trova(this.pos.x + (a.x - this.pos.x) * k / 7, this.pos.z + (a.z - this.pos.z) * k / 7, a.pos.i)
      if (Math.abs(q.d) > q.larghezza / 2 + 2.5) return false
    }
    return true
  }
  /** Dall'alto la vista scende sull'auto: negli ultimi metri (sotto i 25 m di quota) la linea deve passare sopra la strada. */
  private copertaDallAlto(a: Auto) {
    const E = this.elicottero!, h = E.y - a.y, o = Math.hypot(E.x - a.x, E.z - a.z)
    if (h <= 1) return true
    const fino = Math.min(o, (25 / h) * o) // tratto orizzontale in cui la linea è sotto i tetti
    for (let k = 1; k <= 5; k++) {
      const f = (fino * k) / 5 / Math.max(o, 1e-3), q = this.pista.trova(a.x + (E.x - a.x) * f, a.z + (E.z - a.z) * f, a.pos.i)
      if (Math.abs(q.d) > q.larghezza / 2 + 3) return true
    }
    return false
  }
  /** La telecamera fissa: sul bordo della strada davanti all'auto, il più lontano possibile purché la si veda arrivare. */
  private piazza(a: Auto) {
    const v = Math.max(a.vx, 0), fine = this.traguardo + 5
    for (let d = THREE.MathUtils.clamp(v * 2.6, 22, 62); d >= 14; d -= 8) for (const l of [this.lato, -this.lato]) {
      const s = a.pos.s < this.traguardo - 12 ? Math.min(a.pos.s + d, fine) : a.pos.s + d, q = this.pista.a(Math.min(s, this.pista.lunghezza - 2)), o = l * (q.w / 2 - 0.25)
      this.pos.set(q.x - q.tz * o, q.y + (this.n % 4 ? 2.7 : 1.5), q.z + q.tx * o)
      if (this.siVede(a)) { this.lato = -l; return true }
    }
    return false
  }
  /** un avversario davanti al muso o a fianco: quella ripresa finirebbe dentro la sua auto */
  private ingombro(a: Auto, altri: Auto[], da: number, fino: number) { return altri.some((o) => { const d = o.pos.s - a.pos.s; return d > da && d < fino }) }
  private prossimo(a: Auto, altri: Auto[]) {
    this.da = 0; this.nascosta = 0
    if (this.scelta !== 'regia') { this.taglio = this.scelta === 'elicottero' && !this.elicottero ? 'drone' : this.scelta; return }
    // il traguardo si vede sempre da bordo strada, appena dopo la linea
    if (a.pos.s > this.traguardo - 45 && a.pos.s < this.traguardo && this.piazza(a)) { this.taglio = 'strada'; return }
    this.n++
    this.taglio = SCALETTA[this.n % SCALETTA.length]
    if (this.n === 0 && a.vx < 3) this.taglio = 'davanti'
    if ((this.taglio === 'davanti' && this.ingombro(a, altri, -1, 15)) || (this.taglio === 'ruota' && this.ingombro(a, altri, -9, 1))) this.taglio = 'strada'
    if (this.taglio === 'strada' && !this.piazza(a)) this.taglio = 'drone'
    if (this.taglio === 'elicottero' && (!this.elicottero || this.copertaDallAlto(a))) this.taglio = 'drone'
  }

  muovi(dt: number, a: Auto, altri: Auto[], camera: THREE.PerspectiveCamera) {
    this.da += dt
    const d0 = Math.hypot(a.x - this.pos.x, a.z - this.pos.z), s = Math.sin(a.θ), c = Math.cos(a.θ)
    // dall'elicottero: se una casa si mette fra la telecamera e l'auto, si cambia
    if (this.taglio === 'elicottero' && !this.nuovo && this.scelta === 'regia') { this.nascosta = this.copertaDallAlto(a) ? this.nascosta + dt : 0; if (this.nascosta > 0.5) this.nuovo = true }
    if (this.taglio === 'strada' && !this.nuovo) {
      const passata = (a.x - this.pos.x) * a.pos.tx + (a.z - this.pos.z) * a.pos.tz > 0
      this.nascosta = this.siVede(a) ? 0 : this.nascosta + dt
      if (this.nascosta > 0.35 || (passata && d0 > 30) || (this.da > 9 && a.vx > 2)) this.nuovo = true
    } else if (this.scelta === 'regia' && this.da > (this.taglio === 'drone' || this.taglio === 'elicottero' ? 6 : 4.5)) this.nuovo = true
    // qualcuno ci viene addosso: si stacca
    else if (this.scelta === 'regia' && (this.taglio === 'davanti' || this.taglio === 'ruota') && altri.some((o) => Math.hypot(o.x - this.pos.x, o.z - this.pos.z) < 3.4)) this.nuovo = true
    const subito = this.nuovo
    if (this.nuovo) { this.prossimo(a, altri); this.nuovo = false }
    const P = new THREE.Vector3(), G = new THREE.Vector3(a.x, a.y + 0.7, a.z), T = this.taglio
    let fov = 52, molla = 6
    const strada = (ds: number, alto: number, d = 0) => { const q = this.pista.a(THREE.MathUtils.clamp(a.pos.s + ds, 0.5, this.pista.lunghezza - 1)); P.set(q.x - q.tz * d, q.y + alto, q.z + q.tx * d) }
    const dentro = () => { const q = this.pista.trova(P.x, P.z, a.pos.i), f = Math.abs(q.d) - (q.larghezza / 2 - 0.3); if (f > 0) { const l = Math.sign(q.d); P.x += q.tz * l * f; P.z -= q.tx * l * f } }
    if (T === 'strada') { P.copy(this.pos); fov = THREE.MathUtils.clamp(2 * THREE.MathUtils.radToDeg(Math.atan(4.2 / Math.max(d0, 4))), 15, 62) } // zoom: l'auto resta grande uguale
    // dall'elicottero: teleobiettivo da lontano, l'auto grande uguale e un filo di tremolio della mano
    else if (T === 'elicottero') { P.copy(this.elicottero!); fov = THREE.MathUtils.clamp(2 * THREE.MathUtils.radToDeg(Math.atan(8 / Math.max(P.distanceTo(G), 5))), 4, 40); G.x += s * a.vx * 0.15 + Math.sin(this.da * 2.3) * 0.25; G.z += c * a.vx * 0.15; G.y += Math.sin(this.da * 1.7) * 0.15; molla = 40 }
    else if (T === 'drone') { strada(-15, 9.5, Math.sin(this.da * 0.35) * 1.5); G.x += s * 5; G.z += c * 5; molla = 3 }
    else if (T === 'davanti') { strada(7.5, 1.25, a.pos.d * 0.6); molla = 9; fov = 46 }
    else if (T === 'ruota') { const l = a.pos.d > 0 ? -1 : 1; P.set(a.x - s * 3 + c * 1.7 * l, a.y + 0.75, a.z - c * 3 - s * 1.7 * l); dentro(); G.set(a.x + s * 5, a.y + 0.7, a.z + c * 5); molla = 16; fov = 62 }
    else if (T === 'bordo') { P.set(a.x + s * 0.25, a.y + this.tetto + 0.22, a.z + c * 0.25); G.set(a.x + s * 14, a.y + 0.6, a.z + c * 14); const q = this.pista.a(Math.min(a.pos.s + 14, this.pista.lunghezza - 1)); G.y = q.y + 0.8; molla = 60; fov = 68 }
    else { P.set(a.x - s * 6.2, a.y + 2.1, a.z - c * 6.2); dentro(); G.x += s * 3; G.z += c * 3; molla = 7; fov = 58 }
    if (T !== 'strada' && T !== 'elicottero') P.y = Math.max(P.y, this.pista.quotaTerreno(P.x, P.z) + 0.5)
    if (camera.aspect < 1) fov = Math.min(80, fov * 1.35)
    const k = subito || T === 'strada' || T === 'elicottero' ? 1 : 1 - Math.exp(-dt * molla)
    this.pos.lerp(P, k)
    this.guarda.lerp(G, subito ? 1 : 1 - Math.exp(-dt * (T === 'bordo' ? 14 : 18)))
    this.fov = subito ? fov : this.fov + (fov - this.fov) * (1 - Math.exp(-dt * 8))
    if (camera.view?.enabled) camera.clearViewOffset()
    camera.position.copy(this.pos); camera.lookAt(this.guarda)
    if (Math.abs(camera.fov - this.fov) > 0.02) { camera.fov = this.fov; camera.updateProjectionMatrix() }
  }
}

/** I comandi in basso: pausa, linea del tempo, telecamera, velocità, chiudi. */
export function comandiReplay(ui: HTMLElement, durata: number, colori: { rione: string; su: string }, fai: { pausa(): boolean; vai(t: number): void; ripresa(): string; passo(): string; esci(): void; video?: () => void }) {
  const el = document.createElement('div')
  el.className = 'replay'
  el.style.setProperty('--rione', colori.rione); el.style.setProperty('--su', colori.su)
  el.innerHTML = `<div class="replay-segno">Replay</div><div class="replay-barra">
    <button class="r-pausa" aria-label="Pausa"><svg viewBox="0 0 24 24"><path d="M8 5v14M16 5v14"/></svg></button>
    <input type="range" min="0" max="${durata.toFixed(2)}" step="0.05" value="0" aria-label="Momento della corsa">
    <button class="r-ripresa" title="Cambia telecamera (C)">Regia</button><button class="r-passo" aria-label="Velocità">1×</button>${fai.video ? '<button class="r-video" title="Gli ultimi secondi in un video da mandare">Video</button>' : ''}<button class="r-esci">Chiudi</button></div>
    <div class="replay-rec" hidden><i></i>Registro il video… <b></b></div>`
  ui.appendChild(el)
  const q = <T extends HTMLElement>(s: string) => el.querySelector<T>(s)!, linea = q<HTMLInputElement>('input'), pausa = q('.r-pausa')
  const segnaPausa = (ferma: boolean) => { pausa.setAttribute('aria-label', ferma ? 'Riprendi' : 'Pausa'); pausa.querySelector('path')!.setAttribute('d', ferma ? 'M8 4.5L19 12L8 19.5Z' : 'M8 5v14M16 5v14') }
  const cambia = () => { q('.r-ripresa').textContent = fai.ripresa() }
  pausa.addEventListener('click', () => segnaPausa(fai.pausa()))
  linea.addEventListener('input', () => fai.vai(Number(linea.value)))
  q('.r-ripresa').addEventListener('click', cambia)
  q('.r-passo').addEventListener('click', () => { q('.r-passo').textContent = fai.passo() })
  q('.r-esci').addEventListener('click', () => fai.esci())
  if (fai.video) q('.r-video').addEventListener('click', () => fai.video!())
  q('.r-esci').focus({ preventScroll: true })
  const rec = q('.replay-rec')
  return { registra(resta: number | null) { rec.hidden = resta == null; el.classList.toggle('registra', resta != null); if (resta != null) rec.querySelector('b')!.textContent = `${Math.ceil(resta)} s` }, segna(t: number) { linea.value = String(t); linea.style.setProperty('--fatto', `${(100 * t) / durata}%`) }, cambia, togli() { el.remove() } }
}
