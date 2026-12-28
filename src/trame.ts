// Trame disegnate al volo su canvas: niente immagini da scaricare, nessun problema di licenze.

import * as THREE from 'three'

function canvas(w: number, h: number) {
  const c = document.createElement('canvas'); c.width = w; c.height = h
  return [c, c.getContext('2d')!] as const
}

function trama(c: HTMLCanvasElement, ripeti = true, srgb = true) {
  const t = new THREE.CanvasTexture(c)
  if (ripeti) t.wrapS = t.wrapT = THREE.RepeatWrapping
  if (srgb) t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

/**
 * Una campata di facciata: intonaco piatto (tinto dal colore del vertice), finestra con persiane e davanzale,
 * pulita e senza grana. Le misure del vetro servono a meteo.ts per accendere le finestre.
 */
export function facciata() {
  const [c, g] = canvas(256, 256)
  g.scale(2, 2)
  g.fillStyle = '#f7f1e6'; g.fillRect(0, 0, 128, 128)
  // marcapiano: una fascia chiara e la sua ombra
  g.fillStyle = '#ffffff'; g.fillRect(0, 118, 128, 6)
  g.fillStyle = 'rgba(45,45,60,0.28)'; g.fillRect(0, 124, 128, 4)
  // cornice della finestra, con l'ombra portata a destra
  g.fillStyle = 'rgba(45,45,60,0.2)'; g.fillRect(43, 27, 46, 74)
  g.fillStyle = '#ffffff'; g.fillRect(43, 26, 42, 69)
  // persiane a stecche larghe
  g.fillStyle = '#4a6a58'
  g.fillRect(27, 29, 16, 65); g.fillRect(85, 29, 16, 65)
  g.fillStyle = '#33493f'
  for (let y = 33; y < 92; y += 8) { g.fillRect(29, y, 12, 3.4); g.fillRect(87, y, 12, 3.4) }
  // vetro in due toni, tagliato in diagonale
  g.fillStyle = '#2c3350'; g.fillRect(47, 31, 34, 60)
  g.fillStyle = '#46567c'; g.beginPath(); g.moveTo(47, 31); g.lineTo(74, 31); g.lineTo(47, 66); g.fill()
  g.fillStyle = '#ffffff'; g.fillRect(62.5, 31, 3, 60); g.fillRect(47, 56, 34, 3)
  // davanzale
  g.fillStyle = '#fffaf0'; g.fillRect(39, 95, 50, 5)
  g.fillStyle = 'rgba(45,45,60,0.4)'; g.fillRect(41, 100, 50, 3)
  return trama(c)
}

/** Coppi del tetto: file di tegole in due toni, senza grana (da lontano non fanno moiré). */
export function coppi() {
  const [c, g] = canvas(256, 256)
  g.fillStyle = '#bd6a48'; g.fillRect(0, 0, 256, 256)
  g.fillStyle = '#ad5e40'
  for (let x = 0; x < 256; x += 32) g.fillRect(x, 0, 12, 256)
  g.fillStyle = '#8f4c38'
  for (let y = 0; y < 256; y += 64) for (let x = 0; x < 256; x += 32) g.fillRect(x + 12, y + ((x / 32) % 2) * 6, 20, 5)
  // qualche tegola più chiara
  g.fillStyle = '#c67650'
  for (const [x, y] of [[1, 0], [4, 1], [6, 2], [2, 3], [7, 0], [3, 2]]) g.fillRect(x * 32 + 12, y * 64 + 8, 20, 54)
  return trama(c)
}

/**
 * Macchie per il terreno (dati, non colore): rosso = chiazze larghe e morbide, da tagliare con una
 * soglia nello shader; verde = ciuffi d'erba a pennellate; blu = sassolini. Si ripete senza cuciture.
 */
export function macchie() {
  const N = 256
  const [c, g] = canvas(N, N)
  const img = g.createImageData(N, N), r = rumorePeriodico(21)
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = x / N, v = y / N, k = (y * N + x) * 4
    img.data[k] = (r(u, v, 4) * 0.6 + r(u, v, 9) * 0.4) * 255
    img.data[k + 3] = 255
  }
  g.putImageData(img, 0, 0)
  g.globalCompositeOperation = 'lighter'
  let seme = 31
  const caso = () => { seme = (seme * 1664525 + 1013904223) >>> 0; return seme / 4294967296 }
  const ripeti = (x: number, y: number, f: (x: number, y: number) => void) => { for (const a of [-N, 0, N]) for (const b of [-N, 0, N]) f(x + a, y + b) }
  g.lineCap = 'round'
  for (let i = 0; i < 46; i++) {
    const x = caso() * N, y = caso() * N, l = 5 + caso() * 6
    g.strokeStyle = '#00ff00'; g.lineWidth = 2.2
    ripeti(x, y, (a, b) => { for (const d of [-0.5, 0, 0.5]) { g.beginPath(); g.moveTo(a, b); g.lineTo(a + Math.sin(d) * l, b - Math.cos(d) * l); g.stroke() } })
  }
  g.fillStyle = '#0000ff'
  for (let i = 0; i < 60; i++) {
    const x = caso() * N, y = caso() * N, l = 1 + caso() * 1.8
    ripeti(x, y, (a, b) => { g.beginPath(); g.ellipse(a, b, l * 1.5, l, 0.4, 0, 7); g.fill() })
  }
  return trama(c, true, false)
}

/** Il carattere dell'evento, lo stesso del menu; finché non è arrivato, un grassetto di sistema. */
const NERO = (px: number) => `italic 900 ${Math.round(px * 1.18)}px "Barlow Condensed", "Arial Black", "Helvetica Neue", Arial, sans-serif`
/** Scrive centrato, rimpicciolendo finché ci sta. */
function centrato(g: CanvasRenderingContext2D, testo: string, x: number, y: number, px: number, largo: number) {
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = NERO(px)
  while (g.measureText(testo).width > largo && px > 14) { px -= 3; g.font = NERO(px) }
  g.fillText(testo, x, y)
}

/** Teli delle transenne: bande e punte del colore dell'evento, nome del rione, numero di tappa. 2048 px = 16 m. */
export function transenna(colore: string, rione: string, numero?: number | null) {
  const [c, g] = canvas(2048, 128)
  const SCURO = '#1a1e26', CHIARO = '#f4f4f2'
  const obliquo = (x0: number, x1: number, col: string, k = 40) => {
    g.fillStyle = col; g.beginPath(); g.moveTo(x0 + k, 0); g.lineTo(x1 + k, 0); g.lineTo(x1 - k, 128); g.lineTo(x0 - k, 128); g.fill()
  }
  g.fillStyle = colore; g.fillRect(0, 0, 2048, 128)
  // campo scuro col nome della gara, campo chiaro con quello del rione; in mezzo bande oblique
  obliquo(560, 1040, SCURO); obliquo(1100, 1700, CHIARO)
  obliquo(1052, 1070, CHIARO); obliquo(530, 546, CHIARO); obliquo(1712, 1730, SCURO); obliquo(1746, 1756, CHIARO)
  g.fillStyle = CHIARO; centrato(g, 'GIRO DEI RIONI', 806, 48, 54, 400); centrato(g, 'DI LECCO', 786, 98, 36, 380)
  g.fillStyle = SCURO; centrato(g, rione.toUpperCase(), 1400, 66, 84, 480)
  g.fillStyle = CHIARO; centrato(g, numero ? `TAPPA ${String(numero).padStart(2, '0')}` : 'LECCO', 255, 66, 76, 420)
  // punte in fila, simmetriche: i teli si leggono da tutti e due i lati della strada
  g.fillStyle = CHIARO
  for (const x of [1830, 1885, 1940]) { g.beginPath(); g.moveTo(x, 26); g.lineTo(x + 24, 26); g.lineTo(x + 54, 64); g.lineTo(x + 24, 102); g.lineTo(x, 102); g.lineTo(x + 30, 64); g.fill() }
  g.fillStyle = SCURO; g.fillRect(0, 118, 2048, 10)
  return trama(c)
}

/** Un ciuffo di foglie ritagliato, in toni di grigio-verde (il colore lo dà ogni albero); nell'angolo il legno. */
export function fronda() {
  const [c, g] = canvas(256, 256)
  let seme = 41
  const caso = () => { seme = (seme * 1664525 + 1013904223) >>> 0; return seme / 4294967296 }
  for (let i = 0; i < 210; i++) {
    // più fitte in mezzo, bordi frastagliati
    const a = i * 2.39996, d = Math.sqrt(i / 210) * 112, x = 128 + Math.cos(a) * d + (caso() - 0.5) * 16, y = 128 + Math.sin(a) * d + (caso() - 0.5) * 16
    if (caso() < (d / 112) ** 3 * 0.55) continue
    const l = 9 + caso() * 6, v = 150 + caso() * 105
    g.save(); g.translate(x, y); g.rotate(a + (caso() - 0.5) * 2)
    g.fillStyle = `rgb(${v * 0.95 | 0},${v | 0},${v * 0.82 | 0})`
    g.beginPath(); g.moveTo(-l, 0); g.quadraticCurveTo(0, -l * 0.75, l, 0); g.quadraticCurveTo(0, l * 0.75, -l, 0); g.fill(); g.restore()
  }
  g.clearRect(0, 236, 22, 20); g.fillStyle = '#b8b0a4'; g.fillRect(0, 238, 18, 18)
  return trama(c)
}

/** Fondale del podio: nome della gara, tappa e rione. */
export function fondale(colore: string, rione: string, numero?: number | null) {
  const [c, g] = canvas(1024, 512)
  g.fillStyle = '#12151b'; g.fillRect(0, 0, 1024, 512)
  g.fillStyle = colore; g.beginPath(); g.moveTo(0, 0); g.lineTo(300, 0); g.lineTo(120, 512); g.lineTo(0, 512); g.fill()
  g.beginPath(); g.moveTo(330, 0); g.lineTo(350, 0); g.lineTo(170, 512); g.lineTo(150, 512); g.fill()
  g.fillStyle = '#f4f4f2'
  centrato(g, 'IL GIRO DEI RIONI', 640, 130, 104, 640); centrato(g, 'DI LECCO', 610, 232, 88, 560)
  g.fillStyle = colore; g.fillRect(330, 300, 560, 6)
  g.fillStyle = '#f4f4f2'; centrato(g, `${numero ? `Tappa ${numero} · ` : ''}${rione}`, 590, 376, 68, 620)
  return trama(c)
}

/** Tabellone di archi e portali: fondo scuro, scritta bianca, bande del colore dell'evento ai lati. */
export function striscione(testo: string, colore: string, sopra = '') {
  const [c, g] = canvas(1024, 192)
  g.fillStyle = '#12151b'; g.fillRect(0, 0, 1024, 192)
  g.fillStyle = colore
  for (const [x, l] of [[-40, 70], [44, 18], [76, 8]]) {
    g.beginPath(); g.moveTo(x + 50, 0); g.lineTo(x + 50 + l, 0); g.lineTo(x + l, 192); g.lineTo(x, 192); g.fill()
    g.beginPath(); g.moveTo(1024 - x - l, 0); g.lineTo(1024 - x, 0); g.lineTo(1024 - x - 50, 192); g.lineTo(1024 - x - 50 - l, 192); g.fill()
  }
  g.fillRect(0, 184, 1024, 8)
  if (sopra) { g.fillStyle = colore; g.save(); g.filter = 'brightness(1.35)'; centrato(g, sopra.toUpperCase(), 512, 42, 30, 720); g.restore() }
  g.fillStyle = '#ffffff'; centrato(g, testo.toUpperCase(), 512, sopra ? 116 : 98, 96, 730)
  return trama(c, false)
}

/** Telo delle bandiere a vela: chiaro (lo tinge il colore di ogni bandiera), con punte e una fascia più scure. */
export function vela() {
  const [c, g] = canvas(128, 512)
  g.fillStyle = '#fff'; g.fillRect(0, 0, 128, 512)
  g.fillStyle = 'rgba(0,0,0,0.42)'
  for (const y of [120, 205, 290]) { g.beginPath(); g.moveTo(22, y + 50); g.lineTo(66, y); g.lineTo(110, y + 50); g.lineTo(110, y + 82); g.lineTo(66, y + 32); g.lineTo(22, y + 82); g.fill() }
  g.fillRect(0, 430, 128, 82); g.fillRect(0, 0, 9, 512)
  return trama(c, false)
}

/** Vernice sull'asfalto: scritta grande e un po' consumata, su fondo trasparente. */
export function scrittaAsfalto(testo: string, colore: string) {
  const [c, g] = canvas(512, 512)
  g.fillStyle = colore
  // il testo riempie il riquadro: visto di scorcio dall'auto torna con le proporzioni giuste
  g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.font = '900 200px "Arial Black", "Helvetica Neue", Arial, sans-serif'
  const m = g.measureText(testo), h = m.actualBoundingBoxAscent
  g.save(); g.translate(256, 496); g.scale(490 / m.width, 480 / h); g.fillText(testo, 0, 0); g.restore()
  g.globalCompositeOperation = 'destination-out'
  let seme = 8
  const caso = () => { seme = (seme * 1664525 + 1013904223) >>> 0; return seme / 4294967296 }
  for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(0,0,0,${caso() * 0.45})`; g.fillRect(caso() * 512, caso() * 512, 1 + caso() * 4, 4 + caso() * 26) }
  return trama(c, false)
}

/** Scacchi bianco-neri per partenza e arrivo. */
export function scacchi() {
  const [c, g] = canvas(128, 32)
  for (let x = 0; x < 16; x++) for (let y = 0; y < 4; y++) {
    g.fillStyle = (x + y) % 2 ? '#111' : '#f2f2f2'; g.fillRect(x * 8, y * 8, 8, 8)
  }
  const t = trama(c); t.magFilter = THREE.NearestFilter; return t
}

/** Sbuffo per particelle (fumo, scintille): un tondo quasi pieno, col bordo corto, da nuvoletta disegnata. */
export function puntino() {
  const [c, g] = canvas(64, 64)
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32)
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.62, 'rgba(255,255,255,0.82)'); gr.addColorStop(0.8, 'rgba(255,255,255,0.12)'); gr.addColorStop(1, 'rgba(255,255,255,0)')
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
 * ghiaino e qualche macchia: un fondo rifatto da poco. 512 px = 4 m (i rattoppi, più grandi, li fa lo shader della strada).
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
    // tono quasi pieno: il colore vero lo dà il materiale (scena.ts), qui solo macchie larghe e poca grana
    const l = 0.86 + (grande - 0.5) * 0.14 + (grana - 0.5) * 0.05 + sasso * 0.25
    const k = (y * N + x) * 4
    img.data[k] = l * 255; img.data[k + 1] = l * 255; img.data[k + 2] = l * 255; img.data[k + 3] = 255
    alt[y * N + x] = grana * 0.6 + sasso * 2 + grande * 0.3
  }
  g.putImageData(img, 0, 0)
  // qualche macchia d'olio appena visibile
  for (let i = 0; i < 6; i++) {
    g.fillStyle = `rgba(45,45,60,${0.05 + caso() * 0.06})`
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
  g.fillStyle = '#7a6468'; g.fillRect(0, 0, N, N)
  const fila = N / 10 // cubetti da 10 cm
  const toni = ['#b39a8c', '#bba292', '#a98f86', '#c2aa9a', '#ad9184', '#b8a296', '#a58c84']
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
  g.fillStyle = '#c6c0b5'; g.fillRect(X(0.22), 0, 512, 256)
  for (let y = 0; y < 256; y += 64) for (let x = X(0.22); x < 512; x += 92) {
    g.fillStyle = `rgba(${Math.random() < 0.5 ? '255,255,255' : '0,0,0'},${Math.random() * 0.06})`; g.fillRect(x, y, 92, 64)
  }
  g.strokeStyle = 'rgba(60,58,62,0.45)'; g.lineWidth = 2
  for (let y = 0; y <= 256; y += 64) { g.beginPath(); g.moveTo(X(0.22), y); g.lineTo(512, y); g.stroke() }
  for (let x = X(0.22); x <= 512; x += 92) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 256); g.stroke() }
  // cordolo di granito: più chiaro, con le pietre da 1 m
  g.fillStyle = '#dcd7cc'; g.fillRect(0, 0, X(0.22), 256)
  g.fillStyle = '#969189'; g.fillRect(0, 0, X(0.1), 256) // la faccia verticale è in ombra
  g.strokeStyle = 'rgba(60,58,62,0.45)'; g.lineWidth = 2
  for (const y of [0, 128, 256]) { g.beginPath(); g.moveTo(0, y); g.lineTo(X(0.22), y); g.stroke() }
  g.fillStyle = 'rgba(60,58,62,0.45)'; g.fillRect(X(0.215), 0, 4, 256)
  return trama(c)
}
