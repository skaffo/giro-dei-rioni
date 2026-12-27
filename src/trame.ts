// Trame disegnate al volo su canvas: niente immagini da scaricare, nessun problema di licenze.

import * as THREE from 'three'

function canvas(w: number, h: number) {
  const c = document.createElement('canvas'); c.width = w; c.height = h
  return [c, c.getContext('2d')!] as const
}

function rumore(g: CanvasRenderingContext2D, w: number, h: number, n: number, a: number, chiaro = 255) {
  for (let i = 0; i < n; i++) {
    const v = Math.random() < 0.5 ? 0 : chiaro
    g.fillStyle = `rgba(${v},${v},${v},${Math.random() * a})`
    const s = Math.random() * 2 + 0.5
    g.fillRect(Math.random() * w, Math.random() * h, s, s)
  }
}

function trama(c: HTMLCanvasElement, ripeti = true, srgb = true) {
  const t = new THREE.CanvasTexture(c)
  if (ripeti) t.wrapS = t.wrapT = THREE.RepeatWrapping
  if (srgb) t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

/** Una campata di facciata: intonaco (tinto dal colore del vertice), finestra con persiane e davanzale. */
export function facciata() {
  const [c, g] = canvas(128, 128)
  g.fillStyle = '#f4efe6'; g.fillRect(0, 0, 128, 128)
  rumore(g, 128, 128, 3500, 0.12, 0)
  // marcapiano
  g.fillStyle = 'rgba(0,0,0,0.08)'; g.fillRect(0, 122, 128, 6)
  // persiane
  g.fillStyle = '#3d5a3f'
  g.fillRect(28, 30, 16, 62); g.fillRect(84, 30, 16, 62)
  g.fillStyle = 'rgba(0,0,0,0.25)'
  for (let y = 33; y < 92; y += 5) { g.fillRect(28, y, 16, 1.5); g.fillRect(84, y, 16, 1.5) }
  // finestra
  g.fillStyle = '#e8e2d6'; g.fillRect(43, 27, 42, 68)
  g.fillStyle = '#2b333a'; g.fillRect(47, 31, 34, 60)
  g.fillStyle = 'rgba(160,190,210,0.25)'; g.fillRect(47, 31, 34, 22)
  g.fillStyle = '#e8e2d6'; g.fillRect(62.5, 31, 3, 60); g.fillRect(47, 58, 34, 3)
  // davanzale
  g.fillStyle = '#d8d0c2'; g.fillRect(40, 95, 48, 5)
  g.fillStyle = 'rgba(0,0,0,0.18)'; g.fillRect(40, 100, 48, 3)
  return trama(c)
}

/** Coppi del tetto. */
export function coppi() {
  const [c, g] = canvas(128, 128)
  g.fillStyle = '#9c4a2f'; g.fillRect(0, 0, 128, 128)
  for (let x = 0; x < 128; x += 8) {
    const gr = g.createLinearGradient(x, 0, x + 8, 0)
    gr.addColorStop(0, 'rgba(0,0,0,0.25)'); gr.addColorStop(0.5, 'rgba(255,200,170,0.15)'); gr.addColorStop(1, 'rgba(0,0,0,0.25)')
    g.fillStyle = gr; g.fillRect(x, 0, 8, 128)
  }
  for (let y = 0; y < 128; y += 16) { g.fillStyle = 'rgba(0,0,0,0.2)'; g.fillRect(0, y, 128, 2) }
  rumore(g, 128, 128, 3000, 0.2)
  return trama(c)
}

/** Erba e terra, da usare come dettaglio sul terreno (moltiplicata col colore dei vertici). */
export function prato() {
  const [c, g] = canvas(256, 256)
  g.fillStyle = '#d8d8d8'; g.fillRect(0, 0, 256, 256)
  for (let i = 0; i < 40; i++) {
    g.fillStyle = `rgba(${Math.random() < 0.5 ? '255,255,255' : '90,90,90'},0.1)`
    g.beginPath(); g.arc(Math.random() * 256, Math.random() * 256, 10 + Math.random() * 40, 0, 7); g.fill()
  }
  rumore(g, 256, 256, 30000, 0.3, 255)
  rumore(g, 256, 256, 20000, 0.25, 0)
  return trama(c)
}

/** Teli delle transenne: colore del rione e crema, con le scritte. 512 px = 8 m. */
export function transenna(colore: string, rione: string) {
  const [c, g] = canvas(1024, 128)
  const pannello = (x: number, fondo: string, testo: string, inchiostro: string) => {
    g.fillStyle = fondo; g.fillRect(x, 0, 512, 128)
    g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(x, 0, 512, 10); g.fillRect(x, 118, 512, 10)
    g.fillStyle = inchiostro
    g.font = 'bold 62px Georgia, "Times New Roman", serif'; g.textAlign = 'center'; g.textBaseline = 'middle'
    g.fillText(testo, x + 256, 68)
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(x, 0, 4, 128)
  }
  pannello(0, colore, 'GIRO DEI RIONI', '#f6efe0')
  pannello(512, '#efe6d2', rione.toUpperCase(), colore)
  rumore(g, 1024, 128, 6000, 0.12)
  return trama(c)
}

/** Striscione delle porte dei luoghi. */
export function striscione(testo: string, colore: string, sopra = '') {
  const [c, g] = canvas(1024, 192)
  g.fillStyle = '#f3ead6'; g.fillRect(0, 0, 1024, 192)
  g.strokeStyle = colore; g.lineWidth = 14; g.strokeRect(10, 10, 1004, 172)
  g.lineWidth = 3; g.strokeRect(26, 26, 972, 140)
  g.fillStyle = colore; g.textAlign = 'center'; g.textBaseline = 'middle'
  if (sopra) {
    g.font = 'italic 34px Georgia, serif'; g.fillText(sopra, 512, 58)
    g.fillStyle = '#2a2320'
  }
  let size = 84
  g.font = `bold ${size}px Georgia, serif`
  while (g.measureText(testo).width > 900 && size > 30) { size -= 4; g.font = `bold ${size}px Georgia, serif` }
  g.fillText(testo, 512, sopra ? 118 : 100)
  const t = trama(c, false); return t
}

/** Scacchi bianco-neri per partenza e arrivo. */
export function scacchi() {
  const [c, g] = canvas(128, 32)
  for (let x = 0; x < 16; x++) for (let y = 0; y < 4; y++) {
    g.fillStyle = (x + y) % 2 ? '#111' : '#f2f2f2'; g.fillRect(x * 8, y * 8, 8, 8)
  }
  const t = trama(c); t.magFilter = THREE.NearestFilter; return t
}

/** Puntino morbido per particelle (fumo, scintille). */
export function puntino() {
  const [c, g] = canvas(64, 64)
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32)
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.4, 'rgba(255,255,255,0.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64)
  return trama(c, false)
}


// ---------------------------------------------------------------- strade più vere

/** Dalle altezze (0…1, w×h) alla normal map in spazio tangente; ripetibile ai bordi. */
function normali(alt: Float32Array, w: number, h: number, forza: number) {
  const [c, g] = canvas(w, h)
  const img = g.createImageData(w, h)
  const H = (x: number, y: number) => alt[((y + h) % h) * w + ((x + w) % w)]
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const dx = (H(x + 1, y) - H(x - 1, y)) * forza, dy = (H(x, y + 1) - H(x, y - 1)) * forza
    const l = Math.hypot(dx, dy, 1)
    const k = (y * w + x) * 4
    img.data[k] = (-dx / l * 0.5 + 0.5) * 255; img.data[k + 1] = (dy / l * 0.5 + 0.5) * 255
    img.data[k + 2] = (1 / l * 0.5 + 0.5) * 255; img.data[k + 3] = 255
  }
  g.putImageData(img, 0, 0)
  return trama(c, true, false)
}

/** Rumore a valori periodico (n celle per lato), per le trame che si ripetono senza cuciture. */
function rumorePeriodico(seme: number) {
  const caso = () => { seme = (seme * 1664525 + 1013904223) >>> 0; return seme / 4294967296 }
  const griglie = new Map<number, Float32Array>()
  return (u: number, v: number, n: number) => {
    let G = griglie.get(n)
    if (!G) { G = Float32Array.from({ length: n * n }, caso); griglie.set(n, G) }
    const fx = u * n, fy = v * n, i = Math.floor(fx), j = Math.floor(fy)
    const tx = fx - i, ty = fy - j, sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty)
    const at = (a: number, b: number) => G![(((b % n) + n) % n) * n + (((a % n) + n) % n)]
    const a = at(i, j), b = at(i + 1, j), c = at(i, j + 1), d = at(i + 1, j + 1)
    return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy
  }
}

/**
 * Asfalto senza righe (le righe le disegna lo shader della strada, in base alla larghezza):
 * ghiaino, macchie d'olio, crepe. 512 px = 4 m (i rattoppi, più grandi, li fa lo shader della strada).
 * Restituisce colore e normal map.
 */
export function asfaltoVero() {
  const N = 512
  const [c, g] = canvas(N, N)
  const img = g.createImageData(N, N)
  const alt = new Float32Array(N * N)
  const r = rumorePeriodico(77)
  let seme = 99
  const caso = () => { seme = (seme * 1664525 + 1013904223) >>> 0; return seme / 4294967296 }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = x / N, v = y / N
    const grande = r(u, v, 3) * 0.5 + r(u, v, 7) * 0.3 + r(u, v, 16) * 0.2
    const grana = caso()
    const sasso = grana > 0.93 ? 0.16 : grana < 0.05 ? -0.12 : 0
    let l = 0.3 + (grande - 0.5) * 0.12 + (grana - 0.5) * 0.09 + sasso
    const k = (y * N + x) * 4
    img.data[k] = l * 255; img.data[k + 1] = l * 255 * 1.0; img.data[k + 2] = l * 255 * 1.03; img.data[k + 3] = 255
    alt[y * N + x] = grana * 0.6 + sasso * 2 + grande * 0.3
  }
  g.putImageData(img, 0, 0)
  // crepe sottili e qualche macchia d'olio
  g.strokeStyle = 'rgba(15,15,16,0.55)'; g.lineWidth = 1.2
  for (let i = 0; i < 9; i++) {
    let x = caso() * N, y = caso() * N
    g.beginPath(); g.moveTo(x, y)
    for (let j = 0; j < 12; j++) { x += (caso() - 0.5) * 30; y += (caso() - 0.2) * 22; g.lineTo(x, y) }
    g.stroke()
  }
  for (let i = 0; i < 6; i++) {
    g.fillStyle = `rgba(10,10,12,${0.06 + caso() * 0.08})`
    g.beginPath(); g.ellipse(caso() * N, caso() * N, 8 + caso() * 30, 6 + caso() * 20, caso() * 3, 0, 7); g.fill()
  }
  return { colore: trama(c), normali: normali(alt, N, N, 2.2) }
}

/** Porfido a cubetti in file sfalsate, con le fughe scure. 512 px = 1 m. */
export function porfido() {
  const N = 512
  const [c, g] = canvas(N, N)
  const alt = new Float32Array(N * N)
  let seme = 5
  const caso = () => { seme = (seme * 1664525 + 1013904223) >>> 0; return seme / 4294967296 }
  g.fillStyle = '#3a3330'; g.fillRect(0, 0, N, N)
  const fila = N / 10 // cubetti da 10 cm
  const toni = ['#7d6a62', '#8a7468', '#6f6460', '#94827a', '#7a5f57', '#8c8078', '#6a5a55']
  for (let j = 0; j < 10; j++) {
    const off = (j % 2) * fila * 0.5 + (caso() - 0.5) * 6
    for (let i = -1; i < 11; i++) {
      const x0 = i * fila + off + (caso() - 0.5) * 4, y0 = j * fila + (caso() - 0.5) * 3
      const w = fila - 5 - caso() * 4, h = fila - 5 - caso() * 4
      g.fillStyle = toni[Math.floor(caso() * toni.length)]
      g.beginPath(); g.roundRect(x0 + 2, y0 + 2, w, h, 6); g.fill()
      g.fillStyle = 'rgba(255,255,255,0.06)'; g.beginPath(); g.roundRect(x0 + 5, y0 + 4, w * 0.6, h * 0.4, 5); g.fill()
      // altezza: cupola sul cubetto
      for (let y = Math.max(0, Math.floor(y0)); y < Math.min(N, y0 + h + 2); y++) for (let x = Math.floor(x0 + 2); x < x0 + w + 2; x++) {
        const xx = ((x % N) + N) % N
        const a = Math.min(x - x0 - 2, x0 + w + 2 - x, y - y0 - 2, y0 + h + 2 - y) / 8
        alt[y * N + xx] = Math.max(alt[y * N + xx], Math.min(1, Math.max(0, a)))
      }
    }
  }
  rumore(g, N, N, 26000, 0.18)
  rumore(g, N, N, 12000, 0.2, 0)
  return { colore: trama(c), normali: normali(alt, N, N, 3.5) }
}

/**
 * Marciapiede: u 0…0,1 la faccia del cordolo, 0,1…0,22 il cordolo di granito visto da sopra,
 * poi le lastre di cemento. v: 1 = 2 m lungo la strada.
 */
export function marciapiede() {
  const [c, g] = canvas(512, 256)
  const X = (u: number) => u * 512
  // lastre
  g.fillStyle = '#a49e94'; g.fillRect(X(0.22), 0, 512, 256)
  for (let y = 0; y < 256; y += 64) for (let x = X(0.22); x < 512; x += 92) {
    g.fillStyle = `rgba(${Math.random() < 0.5 ? '255,255,255' : '0,0,0'},${Math.random() * 0.06})`; g.fillRect(x, y, 92, 64)
  }
  g.strokeStyle = 'rgba(60,56,50,0.55)'; g.lineWidth = 2
  for (let y = 0; y <= 256; y += 64) { g.beginPath(); g.moveTo(X(0.22), y); g.lineTo(512, y); g.stroke() }
  for (let x = X(0.22); x <= 512; x += 92) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 256); g.stroke() }
  // cordolo di granito: più chiaro, con le pietre da 1 m
  g.fillStyle = '#bdb8ae'; g.fillRect(0, 0, X(0.22), 256)
  g.fillStyle = '#9d988f'; g.fillRect(0, 0, X(0.1), 256) // la faccia verticale è in ombra
  rumore(g, X(0.22), 256, 6000, 0.3)
  g.strokeStyle = 'rgba(50,46,42,0.7)'; g.lineWidth = 2
  for (const y of [0, 128, 256]) { g.beginPath(); g.moveTo(0, y); g.lineTo(X(0.22), y); g.stroke() }
  g.fillStyle = 'rgba(40,36,32,0.35)'; g.fillRect(X(0.215), 0, 4, 256)
  rumore(g, 512, 256, 9000, 0.16, 0)
  return trama(c)
}
