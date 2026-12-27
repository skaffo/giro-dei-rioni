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

/** Asfalto vecchio con le righe bianche ai bordi. u attraverso la strada (0…1), v lungo (1 = 8 m). */
export function asfalto() {
  const [c, g] = canvas(256, 512)
  g.fillStyle = '#56575a'; g.fillRect(0, 0, 256, 512)
  rumore(g, 256, 512, 26000, 0.22)
  // rattoppi e macchie
  for (let i = 0; i < 14; i++) {
    g.fillStyle = `rgba(${Math.random() < 0.5 ? '30,30,32' : '110,110,112'},${0.05 + Math.random() * 0.08})`
    g.beginPath(); g.ellipse(Math.random() * 256, Math.random() * 512, 10 + Math.random() * 40, 10 + Math.random() * 60, Math.random() * 3, 0, 7); g.fill()
  }
  // segno più scuro dove passano le ruote
  const gr = g.createLinearGradient(0, 0, 256, 0)
  gr.addColorStop(0.2, 'rgba(0,0,0,0)'); gr.addColorStop(0.3, 'rgba(20,20,20,0.12)'); gr.addColorStop(0.4, 'rgba(0,0,0,0)')
  gr.addColorStop(0.6, 'rgba(0,0,0,0)'); gr.addColorStop(0.7, 'rgba(20,20,20,0.12)'); gr.addColorStop(0.8, 'rgba(0,0,0,0)')
  g.fillStyle = gr; g.fillRect(0, 0, 256, 512)
  // righe bianche consumate
  g.fillStyle = 'rgba(236,232,220,0.85)'
  g.fillRect(9, 0, 5, 512); g.fillRect(242, 0, 5, 512)
  rumore(g, 256, 512, 3000, 0.5, 0)
  // linea di mezzeria tratteggiata
  g.fillStyle = 'rgba(236,232,220,0.7)'; g.fillRect(126, 0, 4, 220)
  const t = trama(c); return t
}

/** Pietra del marciapiede e dei cordoli. */
export function pietra() {
  const [c, g] = canvas(128, 128)
  g.fillStyle = '#a9a39a'; g.fillRect(0, 0, 128, 128)
  rumore(g, 128, 128, 5000, 0.25)
  g.strokeStyle = 'rgba(60,55,50,0.5)'; g.lineWidth = 2
  for (let y = 0; y <= 128; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(128, y); g.stroke() }
  return trama(c)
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

