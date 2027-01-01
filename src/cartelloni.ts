// I manifesti della partita sugli impianti delle affissioni comunali, quelli a due fogli 140 × 200 cm che a Lecco
// stanno sui marciapiedi: annunciano la domenica allo stadio Rigamonti-Ceppi. Solo il nome del luogo, i colori della città
// (blu e celeste) e una grafica generica: nessuno stemma, logo o sponsor veri.
// Si mettono nelle tappe vicine allo stadio, dove la strada è dritta, sul marciapiede oltre le transenne, girati verso chi arriva.

import * as THREE from 'three'
import type { Scena } from './scena'

/** Quanti impianti in ogni tappa: di più dove la gara passa vicino allo stadio. */
const QUANTI: Record<string, number> = { castello: 3, sangiovanni: 2, centro: 2, acquate: 1, pescarenico: 1, germanedo: 1 }

const BLU = '#173f8a', CELESTE = '#6cc1ee', CARTA = '#f5f3ec', INCHIOSTRO = '#10213f'
const FOGLIO = [512, 732] as const // 140 × 200 cm
const CARATTERE = "'Barlow Condensed', 'Arial Narrow', sans-serif"

function scritta(g: CanvasRenderingContext2D, t: string, x: number, y: number, px: number, largo: number, peso = 800, corsivo = false) {
  g.font = `${corsivo ? 'italic ' : ''}${peso} ${px}px ${CARATTERE}`
  const w = g.measureText(t).width
  g.save(); g.translate(x, y); if (w > largo) g.scale(largo / w, 1)
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, 0, 0); g.restore()
}

/** Il Resegone visto da Lecco, coi suoi denti: la sagoma in fondo ai manifesti. */
export function resegone(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  const denti = [0, 0.35, 0.5, 0.62, 0.55, 0.78, 0.7, 0.92, 0.82, 1, 0.86, 0.95, 0.8, 0.88, 0.7, 0.74, 0.45, 0.3, 0]
  g.beginPath(); g.moveTo(x, y + h)
  denti.forEach((d, i) => g.lineTo(x + (w * i) / (denti.length - 1), y + h - d * h))
  g.lineTo(x + w, y + h); g.closePath(); g.fill()
}

/** Un pallone da calcio disegnato a mano: cerchio bianco con le pezze scure. */
function pallone(g: CanvasRenderingContext2D, x: number, y: number, r: number) {
  g.fillStyle = '#ffffff'; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill()
  g.lineWidth = r * 0.06; g.strokeStyle = INCHIOSTRO; g.stroke()
  g.save(); g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.clip()
  g.fillStyle = INCHIOSTRO
  const pezza = (cx: number, cy: number, rr: number, rot: number) => {
    g.beginPath()
    for (let k = 0; k < 5; k++) { const a = rot + (k / 5) * Math.PI * 2; g.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr) }
    g.closePath(); g.fill()
  }
  pezza(x, y, r * 0.3, -Math.PI / 2)
  for (let k = 0; k < 5; k++) { const a = -Math.PI / 2 + (k / 5) * Math.PI * 2; pezza(x + Math.cos(a) * r * 0.86, y + Math.sin(a) * r * 0.86, r * 0.28, a + Math.PI / 5) }
  g.restore()
}

/** Bande oblique blu e celesti, come una sciarpa. */
function bande(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, passo: number) {
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip()
  for (let k = -h; k < w + h; k += passo * 2) {
    g.fillStyle = BLU; g.beginPath(); g.moveTo(x + k, y + h); g.lineTo(x + k + passo, y + h); g.lineTo(x + k + passo + h, y); g.lineTo(x + k + h, y); g.fill()
    g.fillStyle = CELESTE; g.beginPath(); g.moveTo(x + k + passo, y + h); g.lineTo(x + k + 2 * passo, y + h); g.lineTo(x + k + 2 * passo + h, y); g.lineTo(x + k + passo + h, y); g.fill()
  }
  g.restore()
}

/** I tre manifesti uno accanto all'altro, più una striscia di lamiera zincata per il telaio. */
function trama() {
  const [W, H] = FOGLIO, c = document.createElement('canvas'); c.width = W * 3 + 64; c.height = H
  const g = c.getContext('2d')!
  // 1. la partita: domenica ore 15
  let x = 0
  g.fillStyle = CELESTE; g.fillRect(x, 0, W, H)
  bande(g, x, 0, W, 70, 34)
  g.fillStyle = '#ffffff'; scritta(g, 'DOMENICA', x + W / 2, 150, 128, W - 60, 800, true)
  g.fillStyle = BLU; scritta(g, 'ORE 15', x + W / 2, 262, 132, W - 120, 800, true)
  pallone(g, x + W / 2, 420, 82)
  g.fillStyle = BLU; resegone(g, x, 470, W, 92); g.fillRect(x, 560, W, H - 560)
  g.fillStyle = '#ffffff'; scritta(g, 'STADIO RIGAMONTI-CEPPI', x + W / 2, 610, 62, W - 50)
  g.fillStyle = CELESTE; scritta(g, 'LECCO · VIA DON POZZI', x + W / 2, 676, 38, W - 120, 600)
  // 2. forza Lecco!
  x = W
  g.fillStyle = BLU; g.fillRect(x, 0, W / 2, H); g.fillStyle = CELESTE; g.fillRect(x + W / 2, 0, W / 2, H)
  g.fillStyle = 'rgba(255,255,255,0.12)'; for (let k = 0; k < 6; k++) g.fillRect(x + 20 + k * 86, 0, 26, H)
  g.save(); g.translate(x + W / 2, 300); g.rotate(-0.09)
  g.fillStyle = INCHIOSTRO; scritta(g, 'FORZA', 6, -86, 190, W - 110, 800, true); scritta(g, 'LECCO!', 6, 100, 200, W - 100, 800, true)
  g.fillStyle = '#ffffff'; scritta(g, 'FORZA', 0, -92, 190, W - 110, 800, true); scritta(g, 'LECCO!', 0, 94, 200, W - 100, 800, true)
  g.restore()
  g.fillStyle = CARTA; g.fillRect(x + 30, 540, W - 60, 150)
  g.fillStyle = BLU; scritta(g, 'TUTTI ALLO STADIO', x + W / 2, 590, 64, W - 110)
  g.fillStyle = INCHIOSTRO; scritta(g, 'Rigamonti-Ceppi · domenica ore 15', x + W / 2, 652, 40, W - 110, 600)
  // 3. la sciarpa
  x = 2 * W
  g.fillStyle = CARTA; g.fillRect(x, 0, W, H)
  g.fillStyle = BLU; scritta(g, 'DOMENICA', x + W / 2, 96, 104, W - 80, 800, true)
  scritta(g, 'SI GIOCA', x + W / 2, 196, 104, W - 80, 800, true)
  g.save(); g.translate(x + W / 2, 340); g.rotate(-0.16)
  for (let k = -7; k < 7; k++) { g.fillStyle = k % 2 ? BLU : CELESTE; g.fillRect(k * 44, -44, 44, 88) }
  g.fillStyle = CARTA; g.fillRect(-120, -26, 240, 52); g.fillStyle = BLU; scritta(g, 'LECCO', 0, 2, 52, 220)
  g.strokeStyle = BLU; g.lineWidth = 4; for (const s of [-1, 1]) for (let k = -4; k <= 4; k++) { g.beginPath(); g.moveTo(s * 308, k * 10); g.lineTo(s * 332, k * 10 + 6); g.stroke() }
  g.restore()
  g.fillStyle = CELESTE; resegone(g, x, 470, W, 110); g.fillStyle = BLU; g.fillRect(x, 580, W, H - 580)
  g.fillStyle = '#ffffff'; scritta(g, 'STADIO RIGAMONTI-CEPPI', x + W / 2, 628, 62, W - 50)
  g.fillStyle = CELESTE; scritta(g, 'ORE 15 · INGRESSO DA VIA DON POZZI', x + W / 2, 690, 34, W - 80, 600)
  // la carta dei manifesti: il bordo bianco, la giunta a metà altezza e un po' di sole e pioggia
  for (let k = 0; k < 3; k++) {
    const x0 = k * W
    g.strokeStyle = 'rgba(255,255,255,0.85)'; g.lineWidth = 10; g.strokeRect(x0 + 5, 5, W - 10, H - 10)
    g.fillStyle = 'rgba(0,0,0,0.10)'; g.fillRect(x0, H / 2 - 1, W, 2)
    const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, 'rgba(255,250,235,0.10)'); gr.addColorStop(1, 'rgba(60,50,40,0.10)')
    g.fillStyle = gr; g.fillRect(x0, 0, W, H)
  }
  // la lamiera del telaio
  g.fillStyle = '#9aa0a5'; g.fillRect(W * 3, 0, 64, H)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8
  return t
}

/** Un impianto: due fogli affiancati nel telaio di lamiera, su due pali. In (x lungo il telaio, y su, z verso chi guarda). */
function impianto(P: number[], U: number[], m: THREE.Matrix4, primo: number) {
  const v = new THREE.Vector3(), lamiera = [(FOGLIO[0] * 3 + 32) / (FOGLIO[0] * 3 + 64), 0.5]
  const metti = (x: number, y: number, z: number, u: number, w: number) => { v.set(x, y, z).applyMatrix4(m); P.push(v.x, v.y, v.z); U.push(u, w) }
  const quad = (a: number[], b: number[], c: number[], d: number[], uv?: number[][]) => {
    for (const [i, p] of [[0, a], [1, b], [2, c], [0, a], [2, c], [3, d]] as [number, number[]][]) { const t = uv ? uv[i] : lamiera; metti(p[0], p[1], p[2], t[0], t[1]) }
  }
  const scatola = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) => {
    quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]); quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0])
    quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]); quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0])
    quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1])
  }
  const B = 0.95, A = B + 2.12, largo = 3.0
  scatola(-largo / 2, largo / 2, B, A, -0.05, 0.03) // il telaio
  for (const x of [-1.25, 1.25]) scatola(x - 0.05, x + 0.05, -0.4, A, -0.15, -0.05) // i pali
  scatola(-largo / 2 - 0.02, largo / 2 + 0.02, A, A + 0.06, -0.08, 0.08) // la gronda
  // i due fogli
  const tot = FOGLIO[0] * 3 + 64
  for (let k = 0; k < 2; k++) {
    const f = (primo + k) % 3, u0 = (f * FOGLIO[0]) / tot, u1 = ((f + 1) * FOGLIO[0]) / tot, x0 = -1.44 + k * 1.46, y0 = B + 0.06
    quad([x0, y0, 0.035], [x0 + 1.42, y0, 0.035], [x0 + 1.42, y0 + 2, 0.035], [x0, y0 + 2, 0.035], [[u0, 0], [u1, 0], [u1, 1], [u0, 1]])
  }
}

/** Mette gli impianti nei punti buoni della tappa. Un solo oggetto per tutti: una chiamata di disegno. */
export function mettiCartelloni(scena: Scena, stadio: { lat: number; lon: number }) {
  const p = scena.pista, n = QUANTI[p.dati.id]
  if (!n) return
  const [lat0, lon0] = p.dati.origine, kx = 111320 * Math.cos((lat0 * Math.PI) / 180)
  const sx = (stadio.lon - lon0) * kx, sz = -(stadio.lat - lat0) * 110574
  const dentroCasa = (x: number, z: number) => p.dati.edifici.some((e) => {
    let c = false
    for (let i = 0, j = e.p.length - 1; i < e.p.length; j = i++) {
      const a = e.p[i], b = e.p[j]
      if (a[1] > z !== b[1] > z && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0]) c = !c
    }
    return c
  })
  const vicinoA = (x: number, z: number, r: number) => p.dati.edifici.some((e) => e.p.some(([ax, az], k) => {
    const [bx, bz] = e.p[(k + 1) % e.p.length], dx = bx - ax, dz = bz - az, u = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)))
    return Math.hypot(ax + dx * u - x, az + dz * u - z) < r
  }))
  // le altre strade (incroci): il palo non va in mezzo a una via laterale
  const sullaVia = (x: number, z: number) => p.dati.strade.some((st) => st.p.some(([ax, az], k) => {
    if (k === st.p.length - 1) return false
    const [bx, bz] = st.p[k + 1], dx = bx - ax, dz = bz - az, u = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)))
    return Math.hypot(ax + dx * u - x, az + dz * u - z) < st.w / 2 + 0.6
  }))
  // non dietro ai cartelloni coi detti, né sotto gli archi dei luoghi, né in partenza o all'arrivo
  const detti = scena.scena.getObjectByName('detti') as THREE.Mesh | undefined, dp = detti?.geometry.attributes.position
  const coiDetti = (x: number, z: number) => { if (!dp) return false; for (let i = 0; i < dp.count; i += 2) if (Math.hypot(dp.getX(i) - x, dp.getZ(i) - z) < 7) return true; return false }
  const archi = p.dati.porte.map((o) => p.sPorta(o))
  const candidati: { s: number; lato: number; x: number; y: number; z: number; θ: number; d: number }[] = []
  for (let s = 45; s < p.traguardo - 60; s += 6) {
    if (archi.some((a) => Math.abs(a - s) < 25)) continue
    const a = p.a(s), b = p.a(s + 12), c = p.a(s - 12)
    if (a.tx * b.tx + a.tz * b.tz < 0.985 || a.tx * c.tx + a.tz * c.tz < 0.985) continue
    for (const lato of [-1, 1]) {
      const d = (a.w / 2 + 2.1) * lato, x = a.x - a.tz * d, z = a.z + a.tx * d
      // la faccia guarda la strada e chi arriva: 55° dal filo del marciapiede
      const nx = a.tz * lato, nz = -a.tx * lato, fx = nx * 0.57 - a.tx * 0.82, fz = nz * 0.57 - a.tz * 0.82
      const θ = Math.atan2(fx, fz), ex = Math.cos(θ) * 1.6, ez = -Math.sin(θ) * 1.6
      const punti = [[x, z], [x + ex, z + ez], [x - ex, z - ez]]
      if (punti.some(([px, pz]) => dentroCasa(px, pz) || p.sullaStrada(px, pz, 0.35) || sullaVia(px, pz)) || vicinoA(x, z, 0.9) || coiDetti(x, z)) continue
      candidati.push({ s, lato, x, y: p.quotaTerreno(x, z), z, θ, d: Math.hypot(x - sx, z - sz) })
    }
  }
  // i più vicini allo stadio, ma almeno a 90 m l'uno dall'altro
  candidati.sort((a, b) => a.d - b.d)
  const scelti: typeof candidati = []
  for (const c of candidati) {
    if (scelti.length >= n) break
    if (scelti.some((o) => Math.abs(o.s - c.s) < 90)) continue
    scelti.push(c)
  }
  if (!scelti.length) return
  const P: number[] = [], U: number[] = [], m = new THREE.Matrix4(), q = new THREE.Quaternion(), su = new THREE.Vector3(0, 1, 0), uno = new THREE.Vector3(1, 1, 1)
  scelti.forEach((c, i) => {
    // il marciapiede sta un po' sopra la strada; il terreno vero sotto il palo, se è più alto
    const y = Math.max(c.y, p.a(c.s).y + 0.14)
    impianto(P, U, m.compose(new THREE.Vector3(c.x, y, c.z), q.setFromAxisAngle(su, c.θ), uno), i)
  })
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2))
  g.computeVertexNormals()
  const mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: trama(), roughness: 0.82 }))
  mesh.castShadow = scena.q.nome !== 'bassa'; mesh.receiveShadow = true
  mesh.name = 'cartelloni'
  scena.scena.add(mesh)
}
