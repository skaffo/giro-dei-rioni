// Le attività vere lungo le strade di gara: negozi, botteghe e locali che si vedono passando, con il loro nome.
// Ognuna è una voce di src/attivita.json:
//   id        chiave fissa (serve alle statistiche e per toglierla)
//   nome      il nome intero, come nel cartiglio che compare passando
//   insegna   la parola grande dell'insegna (corta: ci deve stare a 2,6 m)
//   tipo      parrucchiere | bar | ristorante | negozio | officina | altro: sceglie il disegno e gli oggetti in strada
//   riga      la riga sotto il nome nel cartiglio; motto: la frase sul cartellone
//   indirizzo, lat, lon: dove sta davvero (la porta del negozio)
//   tappe     in quali tappe si vede (deve stare a meno di 45 m dalla strada di gara)
//   colori    [fondo, scritte, accento] dell'insegna e del cartellone
//   dal, al   date (AAAA-MM-GG) fra cui si vede, per le presenze a tempo; null = sempre
// Il gioco ci costruisce l'insegna piatta sopra la porta, quella a bandiera (con il palo del barbiere per i parrucchieri),
// un cartellone a bordo strada un po' prima e il cartiglio quando ci si passa davanti.

import * as THREE from 'three'
import type { Pista } from './pista'
import type { Parete } from './strada-viva'
import ELENCO from './attivita.json'
import { pieghevole, type uniformiPieghe } from './transenne'

export interface Attivita {
  id: string; nome: string; insegna: string; tipo: string; riga: string; motto: string; indirizzo: string
  lat: number; lon: number; tappe: string[]; colori: [string, string, string]; dal: string | null; al: string | null
}
/** Dove passa la gara: `s` sulla strada, `lato` 1 a destra e -1 a sinistra di chi corre. */
export interface Passaggio { a: Attivita; s: number; lato: number }

const CARATTERE = "'Barlow Condensed', 'Arial Narrow', sans-serif"

export function attivitaDi(tappa: string, oggi = new Date()): Attivita[] {
  const g = oggi.toISOString().slice(0, 10)
  return (ELENCO as Attivita[]).filter((a) => a.tappe.includes(tappa) && (!a.dal || a.dal <= g) && (!a.al || g <= a.al))
}

function scritta(g: CanvasRenderingContext2D, t: string, x: number, y: number, px: number, largo: number, peso = 800, corsivo = false) {
  g.font = `${corsivo ? 'italic ' : ''}${peso} ${px}px ${CARATTERE}`
  const w = g.measureText(t).width
  g.save(); g.translate(x, y); if (w > largo) g.scale(largo / w, 1)
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, 0, 0); g.restore()
}

/** Il segno del mestiere, disegnato a mano in un quadrato di lato r*2 centrato in (x, y). */
function icona(g: CanvasRenderingContext2D, tipo: string, x: number, y: number, r: number, col: string) {
  g.save(); g.translate(x, y); g.strokeStyle = g.fillStyle = col; g.lineWidth = r * 0.12; g.lineCap = 'round'
  if (tipo === 'parrucchiere') { // le forbici aperte
    for (const s of [-1, 1]) {
      g.beginPath(); g.arc(-r * 0.55, s * r * 0.42, r * 0.26, 0, Math.PI * 2); g.stroke()
      g.beginPath(); g.moveTo(-r * 0.32, s * r * 0.3); g.lineTo(r * 0.95, -s * r * 0.34); g.stroke()
    }
    g.beginPath(); g.arc(0.05 * r, 0, r * 0.07, 0, Math.PI * 2); g.fill()
  } else if (tipo === 'bar') { // la tazzina col vapore
    g.beginPath(); g.moveTo(-r * 0.6, -r * 0.1); g.lineTo(r * 0.4, -r * 0.1); g.lineTo(r * 0.3, r * 0.55); g.lineTo(-r * 0.5, r * 0.55); g.closePath(); g.fill()
    g.beginPath(); g.arc(r * 0.48, r * 0.15, r * 0.18, -Math.PI / 2, Math.PI / 2); g.stroke()
    for (const k of [-0.3, 0, 0.3]) { g.beginPath(); g.moveTo(k * r - r * 0.1, -r * 0.3); g.quadraticCurveTo(k * r + r * 0.1, -r * 0.55, k * r - r * 0.05, -r * 0.8); g.stroke() }
  } else if (tipo === 'ristorante') { // forchetta e coltello
    g.beginPath(); g.moveTo(-r * 0.35, -r * 0.8); g.lineTo(-r * 0.35, r * 0.8); g.stroke()
    for (const k of [-0.55, -0.35, -0.15]) { g.beginPath(); g.moveTo(k * r, -r * 0.8); g.lineTo(k * r, -r * 0.35); g.stroke() }
    g.beginPath(); g.moveTo(r * 0.4, r * 0.8); g.lineTo(r * 0.4, -r * 0.8); g.quadraticCurveTo(r * 0.75, -r * 0.4, r * 0.4, 0); g.stroke()
  } else if (tipo === 'officina') { // la chiave inglese
    g.rotate(-Math.PI / 4); g.fillRect(-r * 0.1, -r * 0.55, r * 0.2, r * 1.3)
    g.beginPath(); g.arc(0, -r * 0.6, r * 0.32, 0, Math.PI * 2); g.fill(); g.globalCompositeOperation = 'destination-out'; g.fillRect(-r * 0.1, -r * 1, r * 0.2, r * 0.45)
  } else { // la borsa della spesa
    g.fillRect(-r * 0.55, -r * 0.25, r * 1.1, r * 0.95)
    g.beginPath(); g.arc(0, -r * 0.25, r * 0.3, Math.PI, 0); g.stroke()
  }
  g.restore()
}

/** L'insegna piatta sopra la porta (1024 × 200, 2,6 × 0,5 m): fondo, nome grande, segno del mestiere e una riga di colore. */
function trInsegna(a: Attivita) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 200
  const g = c.getContext('2d')!, [fondo, testo, accento] = a.colori
  g.fillStyle = fondo; g.fillRect(0, 0, 1024, 200)
  g.fillStyle = accento; g.fillRect(0, 176, 1024, 24)
  g.strokeStyle = testo; g.globalAlpha = 0.35; g.lineWidth = 4; g.strokeRect(10, 10, 1004, 160); g.globalAlpha = 1
  icona(g, a.tipo, 110, 90, 62, testo)
  g.fillStyle = testo; scritta(g, a.insegna.toUpperCase(), 600, 76, 104, 760, 800)
  g.fillStyle = accento === fondo ? testo : accento; scritta(g, a.tipo === 'altro' ? a.riga : a.tipo.toUpperCase(), 600, 144, 38, 700, 700)
  return c
}

/** Il cartellone a bordo strada (1024 × 704, 2 × 1,375 m): il motto, il nome, l'indirizzo e quanto manca. */
function trCartellone(a: Attivita, metri: number) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 704
  const g = c.getContext('2d')!, [fondo, testo, accento] = a.colori
  g.fillStyle = fondo; g.fillRect(0, 0, 1024, 704)
  // una fascia obliqua di colore, come le transenne della gara
  g.fillStyle = accento; g.beginPath(); g.moveTo(0, 520); g.lineTo(1024, 430); g.lineTo(1024, 500); g.lineTo(0, 590); g.fill()
  g.fillStyle = testo; scritta(g, a.motto, 512, 120, 92, 900, 800, true)
  icona(g, a.tipo, 512, 290, 96, accento === fondo ? testo : accento)
  g.fillStyle = testo; scritta(g, a.nome.toUpperCase(), 512, 420, 62, 940, 800)
  scritta(g, a.indirizzo, 512, 640, 44, 900, 600)
  // il cartello del «tra … m», in alto a destra
  g.fillStyle = testo; g.beginPath(); g.moveTo(820, 0); g.lineTo(1024, 0); g.lineTo(1024, 70); g.lineTo(840, 70); g.fill()
  g.fillStyle = fondo; scritta(g, `tra ${metri} m`, 925, 36, 42, 180, 800)
  return c
}

/** La bandiera a vela (256 × 1024, 0,7 × 2,6 m): il nome che sale in verticale, il segno del mestiere in fondo. */
function trVela(a: Attivita) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 1024
  const g = c.getContext('2d')!, [fondo, testo, accento] = a.colori
  g.fillStyle = fondo; g.fillRect(0, 0, 256, 1024)
  g.fillStyle = accento; g.beginPath(); g.moveTo(0, 0); g.lineTo(256, 0); g.lineTo(256, 60); g.quadraticCurveTo(120, 30, 0, 110); g.fill()
  g.save(); g.translate(128, 520); g.rotate(-Math.PI / 2); g.fillStyle = testo; scritta(g, a.insegna.toUpperCase(), 0, -18, 150, 700, 800); g.fillStyle = accento === fondo ? testo : accento
  scritta(g, a.tipo === 'altro' ? a.riga : a.tipo.toUpperCase(), 0, 78, 48, 600, 700); g.restore()
  icona(g, a.tipo, 128, 925, 64, testo)
  return c
}

/** I teli della transenna davanti al negozio (2048 × 240, due pannelli da 4 m): il nome col segno del mestiere, poi il motto. */
function trTeli(a: Attivita) {
  const c = document.createElement('canvas'); c.width = 2048; c.height = 240
  const g = c.getContext('2d')!, [fondo, testo, accento] = a.colori, segno = accento === fondo ? testo : accento
  g.fillStyle = fondo; g.fillRect(0, 0, 2048, 240)
  for (const x0 of [0, 1024]) { g.fillStyle = segno; g.beginPath(); g.moveTo(x0 + 930, 240); g.lineTo(x0 + 990, 0); g.lineTo(x0 + 1024, 0); g.lineTo(x0 + 1024, 240); g.fill() }
  icona(g, a.tipo, 120, 120, 76, segno)
  g.fillStyle = testo; scritta(g, a.insegna.toUpperCase(), 560, 104, 132, 700, 800)
  g.fillStyle = segno; scritta(g, a.indirizzo, 560, 196, 40, 700, 600)
  g.fillStyle = testo; scritta(g, a.motto, 1024 + 470, 122, 96, 820, 800, true)
  return c
}

/** Il palo a strisce del barbiere: rosso, bianco e blu che salgono a spirale. */
function trPalo() {
  const c = document.createElement('canvas'); c.width = 64; c.height = 256
  const g = c.getContext('2d')!
  g.fillStyle = '#f7f7f4'; g.fillRect(0, 0, 64, 256)
  for (let k = -4; k < 8; k++) for (const [col, d] of [['#c8102e', 0], ['#1f3f8f', 32]] as [string, number][]) {
    g.fillStyle = col; g.beginPath(); const y = k * 64 + d
    g.moveTo(0, y); g.lineTo(64, y - 64); g.lineTo(64, y - 46); g.lineTo(0, y + 18); g.fill()
  }
  return c
}

function trama(c: HTMLCanvasElement) {
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t
}

export class Attivita3D {
  readonly gruppo = new THREE.Group()
  readonly passaggi: Passaggio[] = []
  private luci: THREE.MeshStandardMaterial[] = []
  private pali: THREE.Texture[] = []
  private vele: THREE.Object3D[] = []
  private t = 0

  constructor(p: Pista, pareti: Parete[], scena?: THREE.Scene, pieghe?: ReturnType<typeof uniformiPieghe>) {
    // non davanti ai cartelloni coi detti né sotto gli archi dei luoghi: si coprirebbero a vicenda
    const dp = (scena?.getObjectByName('detti') as THREE.Mesh | undefined)?.geometry.attributes.position, archi = p.dati.porte.map((o) => p.sPorta(o))
    const vicinoAlMuro = (x: number, z: number, m: number) => pareti.some((w) => {
      const dx = w.bx - w.ax, dz = w.bz - w.az, u = Math.max(0, Math.min(1, ((x - w.ax) * dx + (z - w.az) * dz) / (dx * dx + dz * dz || 1)))
      return Math.hypot(w.ax + dx * u - x, w.az + dz * u - z) < m
    }) || p.dati.edifici.some((e) => e.p.some(([ax, az], k) => {
      const [bx, bz] = e.p[(k + 1) % e.p.length], dx = bx - ax, dz = bz - az, u = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)))
      return Math.hypot(ax + dx * u - x, az + dz * u - z) < m
    }))
    const ingombro = (x: number, z: number, s: number) => {
      if (archi.some((a) => Math.abs(a - s) < 10)) return true
      if (dp) for (let i = 0; i < dp.count; i += 2) if (Math.hypot(dp.getX(i) - x, dp.getZ(i) - z) < 6) return true
      return false
    }
    const dentroCasa = (x: number, z: number) => p.dati.edifici.some((e) => {
      let c = false
      for (let i = 0, j = e.p.length - 1; i < e.p.length; j = i++) {
        const a = e.p[i], b = e.p[j]
        if (a[1] > z !== b[1] > z && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0]) c = !c
      }
      return c
    })
    this.gruppo.name = 'attivita'
    const [lat0, lon0] = p.dati.origine, kx = 111320 * Math.cos((lat0 * Math.PI) / 180)
    for (const a of attivitaDi(p.dati.id)) {
      const x = (a.lon - lon0) * kx, z = -(a.lat - lat0) * 110574, q = p.trova(x, z)
      if (Math.abs(q.d) > 45 || q.s < 20 || q.s > p.traguardo - 5) continue
      // il muro della casa più vicino al punto vero che guardi la strada
      let muro: { w: Parete; t: number; nx: number; nz: number; d: number } | null = null
      for (const w of pareti) {
        if (w.l < 2.4) continue
        const tx = (w.bx - w.ax) / w.l, tz = (w.bz - w.az) / w.l, t = Math.max(1.1, Math.min(w.l - 1.1, (x - w.ax) * tx + (z - w.az) * tz))
        const mx = w.ax + tx * t, mz = w.az + tz * t, d = Math.hypot(mx - x, mz - z)
        if (d > 18 || (muro && d >= muro.d)) continue
        let nx = tz, nz = -tx
        if (dentroCasa(mx + nx * 0.4, mz + nz * 0.4)) { nx = -nx; nz = -nz }
        if (dentroCasa(mx + nx * 0.4, mz + nz * 0.4)) continue
        const r = p.trova(mx, mz), a2 = p.a(r.s), verso = nx * (a2.x - mx) + nz * (a2.z - mz)
        if (verso <= 0 || Math.abs(r.d) > 30) continue // deve guardare verso la strada di gara
        muro = { w, t, nx, nz, d }
      }
      if (!muro) continue
      const { w, t, nx, nz } = muro, tx = (w.bx - w.ax) / w.l, tz = (w.bz - w.az) / w.l
      const mx = w.ax + tx * t, mz = w.az + tz * t, θ = Math.atan2(nx, nz), y0 = Math.max(w.b, p.quotaTerreno(mx + nx * 0.8, mz + nz * 0.8))
      const r = p.trova(mx, mz)
      this.passaggi.push({ a, s: r.s, lato: r.d > 0 ? 1 : -1 })

      // l'insegna piatta sopra la porta, che di notte si accende
      const ti = trama(trInsegna(a))
      const mi = new THREE.MeshStandardMaterial({ map: ti, emissiveMap: ti, emissive: '#ffffff', emissiveIntensity: 0, roughness: 0.5 })
      this.luci.push(mi)
      const ins = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.62, 0.08), [new THREE.MeshStandardMaterial({ color: a.colori[0], roughness: 0.6 }), new THREE.MeshStandardMaterial({ color: a.colori[0], roughness: 0.6 }), new THREE.MeshStandardMaterial({ color: a.colori[0] }), new THREE.MeshStandardMaterial({ color: a.colori[0] }), mi, new THREE.MeshStandardMaterial({ color: a.colori[0] })])
      ins.position.set(mx + nx * 0.06, y0 + 3.05, mz + nz * 0.06); ins.rotation.y = θ; ins.castShadow = true
      this.gruppo.add(ins)

      // l'insegna a bandiera, girata verso la strada: si legge da chi arriva e da chi va via
      const tb = trama(trInsegna(a)), mb = new THREE.MeshStandardMaterial({ map: tb, emissiveMap: tb, emissive: '#ffffff', emissiveIntensity: 0, roughness: 0.5 })
      this.luci.push(mb)
      const lato = t + 1.7 < w.l ? 1 : -1, bx = mx + tx * 1.7 * lato, bz = mz + tz * 1.7 * lato
      const band = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.34, 1.2), [mb, mb, new THREE.MeshStandardMaterial({ color: a.colori[0] }), new THREE.MeshStandardMaterial({ color: a.colori[0] }), new THREE.MeshStandardMaterial({ color: a.colori[0] }), new THREE.MeshStandardMaterial({ color: a.colori[0] })])
      // le facce ±x, lungo il muro, sono quelle col disegno; la scatola sporge dal muro lungo z
      band.position.set(bx + nx * 0.72, y0 + 3.75, bz + nz * 0.72); band.rotation.y = θ
      const staffa = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 1.35), new THREE.MeshStandardMaterial({ color: '#2b2b2b', metalness: 0.6, roughness: 0.4 }))
      staffa.position.set(bx + nx * 0.7, y0 + 3.96, bz + nz * 0.7); staffa.rotation.y = θ
      this.gruppo.add(band, staffa)

      // il palo del barbiere accanto alla porta, che gira
      if (a.tipo === 'parrucchiere') {
        const tp = trama(trPalo()); tp.wrapS = tp.wrapT = THREE.RepeatWrapping; tp.repeat.set(1, 1.6); this.pali.push(tp)
        const px = mx - tx * 1.6 * lato + nx * 0.2, pz = mz - tz * 1.6 * lato + nz * 0.2
        const palo = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.7, 20, 1, true), new THREE.MeshStandardMaterial({ map: tp, emissiveMap: tp, emissive: '#ffffff', emissiveIntensity: 0, roughness: 0.25 }))
        this.luci.push(palo.material as THREE.MeshStandardMaterial)
        palo.position.set(px, y0 + 2.0, pz)
        const ottone = new THREE.MeshStandardMaterial({ color: '#c9a24a', metalness: 0.85, roughness: 0.3 })
        const cap = new THREE.Mesh(new THREE.SphereGeometry(0.1, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), ottone); cap.position.set(px, y0 + 2.35, pz)
        const piede = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.11, 0.06, 16), ottone); piede.position.set(px, y0 + 1.63, pz)
        const braccio = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.22), ottone); braccio.position.set(px - nx * 0.11, y0 + 2.0, pz - nz * 0.11); braccio.rotation.y = θ
        this.gruppo.add(palo, cap, piede, braccio)
      }

      // la bandiera a vela sul marciapiede davanti al negozio: si vede sopra le transenne, da lontano
      {
        const lato = r.d > 0 ? 1 : -1
        prova: for (const ds of [0, -8, 8, -16, 16, -24]) for (const fuori of [2.0, 2.8, 3.6, 1.5]) {
          const rb = p.a(r.s + ds), d = (rb.w / 2 + fuori) * lato, vx = rb.x - rb.tz * d, vz = rb.z + rb.tx * d
          if (dentroCasa(vx, vz) || vicinoAlMuro(vx, vz, 1.0) || p.sullaStrada(vx, vz, 0.4) || ingombro(vx, vz, r.s + ds)) continue
          const yv = Math.max(p.quotaTerreno(vx, vz), rb.y + 0.14), tv = trama(trVela(a))
          const mv = new THREE.MeshStandardMaterial({ map: tv, emissiveMap: tv, emissive: '#ffffff', emissiveIntensity: 0, roughness: 0.75 }); this.luci.push(mv)
          // la vela è appena curva, come quelle vere gonfie di vento
          const vela = new THREE.PlaneGeometry(0.72, 2.6, 6, 1), pv = vela.attributes.position
          for (let k = 0; k < pv.count; k++) { const u = pv.getX(k) / 0.72 + 0.5; pv.setZ(k, Math.sin(u * Math.PI) * 0.09) }
          vela.translate(0.36 + 0.03, 0, 0); vela.computeVertexNormals()
          // stampata sui due lati: la seconda faccia è la stessa vela girata, così la scritta non si legge mai a specchio
          const mv3 = new THREE.Group(), fronte = new THREE.Mesh(vela, mv), retro = new THREE.Mesh(vela.clone().scale(-1, 1, -1), mv)
          fronte.castShadow = true; mv3.add(fronte, retro); mv3.position.set(vx, yv + 2.15, vz)
          // girata verso chi arriva, di tre quarti sulla strada
          const fx = -rb.tx * 0.6 + rb.tz * lato * 0.8, fz = -rb.tz * 0.6 - rb.tx * lato * 0.8
          mv3.rotation.y = Math.atan2(fx, fz)
          const asta = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 3.5, 6), new THREE.MeshStandardMaterial({ color: '#8f959b', metalness: 0.6, roughness: 0.4 }))
          asta.position.set(vx, yv + 1.75, vz)
          const base = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.1, 14), new THREE.MeshStandardMaterial({ color: '#222', roughness: 0.8 })); base.position.set(vx, yv + 0.05, vz)
          this.vele.push(mv3); this.gruppo.add(mv3, asta, base)
          break prova
        }
      }

      // i teli della transenna sul lato del negozio, da poco prima a poco dopo: nome e motto, a pannelli da 4 m
      if (pieghe) {
        const lato = r.d > 0 ? 1 : -1, s0 = Math.max(12, r.s - 34), s1 = Math.min(p.traguardo - 4, r.s + 14), P: number[] = [], U: number[] = [], I: number[] = []
        for (let q = s0, k = 0; q <= s1 + 0.01; q += 2, k++) {
          const c = p.a(q), d = (c.w / 2 + 0.238) * lato, x = c.x - c.tz * d, z = c.z + c.tx * d
          P.push(x, c.y + 0.2, z, x, c.y + 1.06, z)
          const u = (-lato * (q - s0)) / 8 // a destra al contrario, come i teli della gara: così si legge dalla strada
          U.push(u, 0.04, u, 0.96)
          if (k) { const b = (k - 1) * 2; I.push(b, b + 2, b + 1, b + 1, b + 2, b + 3) }
        }
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals()
        const tt = trama(trTeli(a)); tt.wrapS = THREE.RepeatWrapping
        const mt = pieghevole(new THREE.MeshStandardMaterial({ map: tt, emissiveMap: tt, emissive: '#ffffff', emissiveIntensity: 0, roughness: 0.75, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 }), pieghe)
        this.luci.push(mt)
        const m = new THREE.Mesh(g, mt); m.receiveShadow = true; this.gruppo.add(m)
      }

      // il cartellone un po' prima, sul lato del negozio, girato verso chi arriva
      for (const prima of [130, 170, 95, 210]) {
        const s = r.s - prima
        if (s < 25) continue
        const c = p.a(s), d = (c.w / 2 + 2.2) * (r.d > 0 ? 1 : -1), cx = c.x - c.tz * d, cz = c.z + c.tx * d
        const fx = c.tz * Math.sign(d) * 0.5 - c.tx * 0.86, fz = -c.tx * Math.sign(d) * 0.5 - c.tz * 0.86, φ = Math.atan2(fx, fz)
        const ex = Math.cos(φ) * 1.1, ez = -Math.sin(φ) * 1.1
        if ([[cx, cz], [cx + ex, cz + ez], [cx - ex, cz - ez]].some(([qx, qz]) => dentroCasa(qx, qz) || vicinoAlMuro(qx, qz, 0.6) || p.sullaStrada(qx, qz, 0.35)) || ingombro(cx, cz, s)) continue
        const yc = Math.max(p.quotaTerreno(cx, cz), c.y + 0.14), tc = trama(trCartellone(a, Math.round(prima / 10) * 10))
        const mc = new THREE.MeshStandardMaterial({ map: tc, emissiveMap: tc, emissive: '#ffffff', emissiveIntensity: 0, roughness: 0.7 }); this.luci.push(mc)
        const telaio = new THREE.MeshStandardMaterial({ color: '#3a3d42', metalness: 0.5, roughness: 0.5 })
        const pan = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.47, 0.07), [telaio, telaio, telaio, telaio, mc, telaio])
        pan.position.set(cx, yc + 1.55, cz); pan.rotation.y = φ; pan.castShadow = true
        const poli = new THREE.Group()
        for (const k of [-0.85, 0.85]) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.07, 2.3, 0.07), telaio); m.position.set(k, 1.15 - 0.4, -0.06); poli.add(m) }
        poli.position.set(cx, yc, cz); poli.rotation.y = φ
        this.gruppo.add(pan, poli)
        break
      }
    }
    this.passaggi.sort((a, b) => a.s - b.s)
  }

  aggiorna(dt: number, notte: number) {
    for (const m of this.luci) m.emissiveIntensity = 0.9 * notte
    for (const t of this.pali) t.offset.y = (t.offset.y + dt * 0.35) % 1
    this.t += dt
    this.vele.forEach((v, i) => { v.rotation.z = Math.sin(this.t * 1.7 + i) * 0.025 })
  }
}
