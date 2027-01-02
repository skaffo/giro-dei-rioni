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
 * Le facciate: 8 tipi di casa in colonna (gli STILI di case.ts), 4 righe dall'alto: piano alto, piano alto con le
 * imposte chiuse, piano terra con finestra, piano terra con porta, serranda o vetrina. Ogni cella è una campata
 * (circa 3,3 × 3,1 m); l'intonaco è chiaro e lo tinge il colore del vertice. Solo i vetri sono blu: di notte
 * meteo.ts accende quelli.
 */
export function facciate() {
  const [c, g] = canvas(2048, 1024), OMBRA = 'rgba(45,42,50,0.24)'
  const R = (col: string, x: number, y: number, w: number, h: number) => { g.fillStyle = col; g.fillRect(x, y, w, h) }
  const vetro = (x: number, y: number, w: number, h: number) => { R('#2c3350', x, y, w, h); g.fillStyle = '#46567c'; g.beginPath(); g.moveTo(x, y); g.lineTo(x + w * 0.75, y); g.lineTo(x, y + Math.min(h, w * 0.95)); g.fill() }
  const infisso = (x: number, y: number, w: number, h: number, col = '#f4f1ea', croce = true) => {
    vetro(x, y, w, h); g.strokeStyle = col; g.lineWidth = 3; g.strokeRect(x, y, w, h); R(col, x + w / 2 - 1.5, y, 3, h); if (croce) R(col, x, y + h * 0.4, w, 2.4)
  }
  const stecche = (x: number, y: number, w: number, h: number, col: string, scuro: string, passo = 5) => { R(col, x, y, w, h); for (let k = y + 3; k < y + h - 2; k += passo) R(scuro, x + 2, k, w - 4, 2) }
  const cella = (col: number, riga: number, f: () => void) => { g.save(); g.setTransform(2, 0, 0, 2, col * 256, riga * 256); g.beginPath(); g.rect(0, 0, 128, 128); g.clip(); R('#f7f1e6', 0, 0, 128, 128); f(); g.restore() }
  const marcapiano = () => { R('#ffffff', 0, 119, 128, 5); R(OMBRA, 0, 124, 128, 4) }
  const zoccolo = (col = '#a59d92', h = 20) => { R(col, 0, 128 - h, 128, h); R('rgba(255,255,255,0.35)', 0, 128 - h, 128, 2) }
  const davanzale = (x: number, y: number, w: number) => { R('#fffaf0', x, y, w, 4); R(OMBRA, x + 2, y + 4, w, 3) }

  // ---- tre case con le persiane: verdi, brune, grigie
  const IMPOSTE = [['#4a6a58', '#33493f'], ['#7a5136', '#573823'], ['#8b908c', '#6a6f6c']]
  IMPOSTE.forEach(([p, s], k) => {
    const y0 = [29, 24, 31][k], h = [65, 72, 60][k], ante = () => { R(OMBRA, 43, y0, 47, h + 7); R('#ffffff', 43, y0 - 4, 42, h + 4) }
    cella(k, 0, () => { if (k !== 2) marcapiano(); ante(); infisso(47, y0, 34, h - 2); stecche(26, y0 - 1, 17, h, p, s); stecche(85, y0 - 1, 17, h, p, s); davanzale(39, y0 + h, 50); if (k === 1) { R('#ffffff', 40, y0 - 9, 48, 5); R(OMBRA, 40, y0 - 4, 48, 2) } })
    cella(k, 1, () => { if (k !== 2) marcapiano(); ante(); stecche(45, y0, 18, h - 2, p, s); stecche(65, y0, 18, h - 2, p, s); davanzale(39, y0 + h, 50) })
    cella(k, 2, () => { zoccolo(['#a59d92', '#b3a48f', '#9b9a96'][k]); ante(); infisso(47, y0 + 2, 34, h - 6); g.fillStyle = '#2b2b2b'; for (let x = 51; x < 80; x += 6) g.fillRect(x, y0 + 2, 1.6, h - 6); for (const y of [y0 + 14, y0 + 40]) g.fillRect(47, y, 34, 1.6); davanzale(39, y0 + h - 2, 50) })
    cella(k, 3, () => {
      zoccolo(['#a59d92', '#b3a48f', '#9b9a96'][k])
      if (k === 1) { // arco in pietra con la vetrina
        g.fillStyle = '#cfc4b1'; g.beginPath(); g.moveTo(20, 128); g.lineTo(20, 58); g.arc(64, 58, 44, Math.PI, 0); g.lineTo(108, 128); g.fill()
        g.save(); g.beginPath(); g.moveTo(28, 128); g.lineTo(28, 60); g.arc(64, 60, 36, Math.PI, 0); g.lineTo(100, 128); g.clip(); R('#3b342e', 0, 0, 128, 128); vetro(32, 62, 30, 52); vetro(66, 62, 30, 52); R('#5a3d28', 28, 56, 72, 5); g.restore()
      } else if (k === 0) { R('#d8cfbf', 22, 26, 84, 102); stecche(28, 32, 72, 96, '#8d9492', '#747b79', 6) } // serranda
      else { R('#d2cbbf', 40, 26, 48, 102); R('#5d4030', 45, 31, 38, 97); for (const y of [38, 66, 94]) for (const x of [49, 66]) { R('#4a3225', x, y, 13, 22); R('#74523d', x + 1.5, y + 1.5, 10, 2) } vetro(45, 31, 38, 0.1) }
    })
  })

  // ---- palazzina con le tapparelle
  const tap = (giu: number) => { R(OMBRA, 0, 122, 128, 6); R('#e8e2d6', 24, 20, 80, 6); infisso(26, 26, 76, 68, '#ece9e2', false); if (giu) stecche(26, 26, 76, giu, '#d9d2c2', '#bdb5a3', 4); davanzale(22, 95, 84) }
  cella(3, 0, () => tap(14)); cella(3, 1, () => tap(56))
  cella(3, 2, () => { zoccolo('#8e8a84', 26); infisso(26, 30, 76, 54, '#ece9e2', false); stecche(26, 30, 76, 18, '#d9d2c2', '#bdb5a3', 4); davanzale(22, 85, 84) })
  cella(3, 3, () => { zoccolo('#8e8a84', 26); R('#6d6a66', 14, 30, 100, 98); stecche(18, 34, 92, 94, '#a9a49a', '#8b867c', 12) }) // box auto

  // ---- condominio: fasce di mattoncini, finestra larga e loggia
  const mattoni = () => { R('#e9ddd0', 0, 0, 128, 128); g.fillStyle = 'rgba(120,84,60,0.2)'; for (let y = 0; y < 128; y += 6) g.fillRect(0, y, 128, 1.2); for (let y = 0; y < 128; y += 12) for (let x = 0; x < 128; x += 14) { g.fillRect(x, y, 1.2, 6); g.fillRect(x + 7, y + 6, 1.2, 6) } R('#f5f2ec', 0, 116, 128, 12); R(OMBRA, 0, 126, 128, 2) }
  cella(4, 0, () => { mattoni(); infisso(14, 26, 100, 58, '#5b5e62', false); R('#5b5e62', 38, 26, 2.6, 58); R('#5b5e62', 88, 26, 2.6, 58); davanzale(10, 85, 108) })
  cella(4, 1, () => { mattoni(); R('#6f675f', 10, 14, 108, 102); vetro(20, 26, 40, 90); vetro(66, 26, 40, 90); R('#e4e0d8', 60, 20, 6, 96); R('#dcd6ca', 10, 78, 108, 38); g.fillStyle = 'rgba(60,55,50,0.35)'; for (let x = 14; x < 118; x += 7) g.fillRect(x, 82, 2, 34) })
  cella(4, 2, () => { mattoni(); zoccolo('#77736d', 34); infisso(14, 32, 100, 46, '#5b5e62', false) })
  cella(4, 3, () => { R('#5e5953', 0, 0, 128, 128); R('#cfc8bc', 0, 0, 128, 18); R('#d8d2c6', 0, 0, 16, 128); R('#d8d2c6', 112, 0, 16, 128); vetro(30, 38, 68, 90); R('#c9c5bd', 62, 38, 4, 90) }) // portico

  // ---- capannone, scuola, supermercato: fasce di lamiera e finestre a nastro
  const lamiera = () => { R('#e6e6e2', 0, 0, 128, 128); g.fillStyle = 'rgba(40,45,50,0.13)'; for (let x = 0; x < 128; x += 8) g.fillRect(x, 0, 2.4, 128) }
  const nastro = () => { lamiera(); R('#50555b', 0, 28, 128, 46); vetro(2, 31, 60, 40); vetro(66, 31, 60, 40) }
  cella(5, 0, nastro); cella(5, 1, () => { lamiera(); R(OMBRA, 0, 62, 128, 3) })
  cella(5, 2, () => { nastro(); zoccolo('#9a9a96', 30) })
  cella(5, 3, () => { lamiera(); zoccolo('#9a9a96', 14); R('#50555b', 16, 20, 96, 108); stecche(20, 24, 88, 104, '#b9bfc4', '#989fa5', 13) })

  // ---- casa di pietra dei nuclei vecchi: sassi, finestre piccole, architravi di legno
  let seme = 19; const caso = () => { seme = (seme * 1664525 + 1013904223) >>> 0; return seme / 4294967296 }
  const sassi = () => { R('#8d8375', 0, 0, 128, 128); for (let y = 0; y < 128; y += 9) for (let x = -caso() * 10; x < 128;) { const l = 9 + caso() * 15, v = 158 + caso() * 66; g.fillStyle = `rgb(${v | 0},${v * 0.95 | 0},${v * 0.86 | 0})`; g.beginPath(); g.roundRect(x + 0.7, y + 0.7, l - 1.4, 7.6, 2.4); g.fill(); x += l } }
  const finestrina = (x: number, y: number, chiusa: boolean) => { R('#5b3f2a', x - 7, y - 7, 44, 7); R(OMBRA, x, y, 34, 48); if (chiusa) stecche(x, y, 30, 44, '#6b4a32', '#4c3422', 7); else infisso(x, y, 30, 44, '#6b4a32'); R('#c9c0b0', x - 4, y + 44, 38, 5) }
  cella(6, 0, () => { sassi(); finestrina(49, 38, false) }); cella(6, 1, () => { sassi(); finestrina(49, 38, true) }); cella(6, 2, () => { sassi(); finestrina(49, 46, false) })
  cella(6, 3, () => { sassi(); g.fillStyle = '#c3b9a6'; g.beginPath(); g.moveTo(28, 128); g.lineTo(28, 62); g.arc(64, 62, 36, Math.PI, 0); g.lineTo(100, 128); g.fill(); g.fillStyle = '#5b3f2a'; g.beginPath(); g.moveTo(35, 128); g.lineTo(35, 63); g.arc(64, 63, 29, Math.PI, 0); g.lineTo(93, 128); g.fill(); g.fillStyle = '#412c1d'; for (const x of [44, 54, 63, 73, 83]) g.fillRect(x, 34, 1.6, 94) })

  // ---- rimessa: intonaco liscio, qualche porta di lamiera
  for (const k of [0, 1]) cella(7, k, () => R(OMBRA, 0, 122, 128, 3))
  cella(7, 2, () => { zoccolo('#a59d92', 12); infisso(48, 36, 32, 22, '#8d8a84', false) })
  cella(7, 3, () => { zoccolo('#a59d92', 12); R('#7d7a75', 14, 28, 100, 100); stecche(18, 32, 92, 96, '#8fa08f', '#75877a', 14) })
  const t = trama(c, false); t.minFilter = THREE.LinearMipmapLinearFilter
  return t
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
const DETTO = (px: number) => `800 ${px}px "Barlow Condensed", "Arial Narrow", sans-serif`
const NERO = (px: number) => `italic 900 ${Math.round(px * 1.18)}px "Barlow Condensed", "Arial Black", "Helvetica Neue", Arial, sans-serif`
/** Scrive centrato, rimpicciolendo finché ci sta. */
function centrato(g: CanvasRenderingContext2D, testo: string, x: number, y: number, px: number, largo: number) {
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = NERO(px)
  while (g.measureText(testo).width > largo && px > 14) { px -= 3; g.font = NERO(px) }
  g.fillText(testo, x, y)
}

/** Teli delle transenne: bande e punte del colore dell'evento, nome del rione, numero di tappa. 2048 px = 16 m. */
export function transenna(colore: string, rione: string, sigla: string, gara: [string, string] = ['Quel Ramo', 'Che volge a tutto gas']) {
  const [c, g] = canvas(2048, 128)
  const SCURO = '#1a1e26', CHIARO = '#f4f4f2'
  const obliquo = (x0: number, x1: number, col: string, k = 40) => {
    g.fillStyle = col; g.beginPath(); g.moveTo(x0 + k, 0); g.lineTo(x1 + k, 0); g.lineTo(x1 - k, 128); g.lineTo(x0 - k, 128); g.fill()
  }
  g.fillStyle = colore; g.fillRect(0, 0, 2048, 128)
  // campo scuro col nome della gara, campo chiaro con quello del rione; in mezzo bande oblique
  obliquo(560, 1040, SCURO); obliquo(1100, 1700, CHIARO)
  obliquo(1052, 1070, CHIARO); obliquo(530, 546, CHIARO); obliquo(1712, 1730, SCURO); obliquo(1746, 1756, CHIARO)
  g.fillStyle = CHIARO; centrato(g, gara[0].toUpperCase(), 806, 48, 54, 400); centrato(g, gara[1].toUpperCase(), 786, 98, 36, 380)
  g.fillStyle = SCURO; centrato(g, rione.toUpperCase(), 1400, 66, 84, 480)
  g.fillStyle = CHIARO; centrato(g, sigla.toUpperCase().replace(/ (\d)$/, ' 0$1'), 255, 66, 76, 420)
  // punte in fila, simmetriche: i teli si leggono da tutti e due i lati della strada
  g.fillStyle = CHIARO
  for (const x of [1830, 1885, 1940]) { g.beginPath(); g.moveTo(x, 26); g.lineTo(x + 24, 26); g.lineTo(x + 54, 64); g.lineTo(x + 24, 102); g.lineTo(x, 102); g.lineTo(x + 30, 64); g.fill() }
  g.fillStyle = SCURO; g.fillRect(0, 118, 2048, 10)
  return trama(c)
}

/** I cartelloni coi detti: una riga per ognuno, 6 metri per 2; il dialetto grande, su una, due o tre righe, e la traduzione sotto. */
export function cartelloni(colore: string, detti: [string, string][]) {
  const L = 1024, A = 352, F = 78, [c, g] = canvas(L, A * detti.length)
  const [r, v, b] = [1, 3, 5].map((i) => (parseInt(colore.slice(i, i + 2), 16) / 255) ** 2.2), scuro = 0.21 * r + 0.72 * v + 0.07 * b > 0.27
  detti.forEach(([detto, vuolDire], k) => {
    const y = k * A, p = detto.split(' '), quante = Math.min(p.length, detto.length > 42 ? 3 : detto.length > 17 ? 2 : 1)
    g.fillStyle = '#12151b'; g.fillRect(0, y, L, A)
    g.fillStyle = '#f6f5f1'; g.fillRect(9, y + 9, L - 18, A - 18)
    g.fillStyle = colore; g.fillRect(9, y + A - F - 9, L - 18, F)
    // si va a capo dove la riga più lunga resta più corta
    let righe = [detto], meglio = 1e9
    const spezza = (da: number, resto: number, fatte: string[]) => {
      if (resto === 1) { const v = [...fatte, p.slice(da).join(' ')], m = Math.max(...v.map((x) => x.length)); if (m < meglio) { meglio = m; righe = v } return }
      for (let i = da + 1; i <= p.length - resto + 1; i++) spezza(i, resto - 1, [...fatte, p.slice(da, i).join(' ')])
    }
    spezza(0, quante, [])
    const spazio = A - F - 34
    let px = [190, 128, 88][quante - 1]
    g.font = DETTO(px); while (px > 40 && righe.some((x) => g.measureText(x).width > L - 90)) { px -= 3; g.font = DETTO(px) }
    g.fillStyle = '#12151b'; g.textAlign = 'center'; g.textBaseline = 'middle'
    righe.forEach((x, i) => g.fillText(x, L / 2, y + 20 + spazio / 2 + (i - (righe.length - 1) / 2) * px * 0.94))
    g.fillStyle = scuro ? '#12151b' : '#ffffff'; centrato(g, vuolDire, L / 2, y + A - F / 2 - 8, 50, L - 70)
  })
  return trama(c, false)
}

/** Un ciuffo di foglie ritagliato, in toni di grigio-verde (il colore lo dà ogni albero); nell'angolo il legno. */
export function fronda() {
  // tre colonne: foglie, rami spogli, aghi
  const [c, g] = canvas(768, 256)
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
  // rami spogli: si dividono verso l'alto, sempre più sottili
  g.lineCap = 'round'
  const ramo = (x: number, y: number, a: number, l: number, w: number) => {
    const x1 = x + Math.cos(a) * l, y1 = y - Math.sin(a) * l, v = 165 + caso() * 70
    g.strokeStyle = `rgb(${v | 0},${v * 0.96 | 0},${v * 0.9 | 0})`; g.lineWidth = w
    g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo((x + x1) / 2 + (caso() - 0.5) * l * 0.3, (y + y1) / 2, x1, y1); g.stroke()
    if (w < 2.1) return
    const n = 2 + (caso() < 0.55 ? 1 : 0)
    for (let i = 0; i < n; i++) ramo(x1, y1, a + (i - (n - 1) / 2) * 0.62 + (caso() - 0.5) * 0.4, l * (0.68 + caso() * 0.18), w * 0.68)
  }
  g.save(); g.beginPath(); g.rect(260, 4, 248, 248); g.clip()
  ramo(384, 250, 1.57, 66, 8.5); ramo(384, 235, 2.3, 58, 6); ramo(384, 235, 0.85, 58, 6)
  g.restore()
  // un ramo di conifera, dalla base (in basso) alla punta: aghi fitti che cadono di lato
  for (let i = 0; i < 620; i++) {
    const k = caso(), l = (1 - k) * 0.8 + 0.2, lato = caso() < 0.5 ? -1 : 1, x = 640, y = 246 - k * 232, v = 120 + caso() * 135
    g.strokeStyle = `rgb(${v * 0.93 | 0},${v | 0},${v * 0.9 | 0})`; g.lineWidth = 2.4 + caso() * 1.6
    const lungo = l * (60 + caso() * 52); g.beginPath(); g.moveTo(x + lato * caso() * lungo * 0.5, y - 4); g.lineTo(x + lato * lungo, y - 26 * l - 8 + caso() * 34); g.stroke()
  }
  return trama(c, false)
}

/** Il bordo della strada, quattro ritagli in fila: erba, erba alta con le spighe, fiori, foglie cadute. */
export function erba() {
  const [c, g] = canvas(1024, 256)
  let seme = 12
  const caso = () => { seme = (seme * 1664525 + 1013904223) >>> 0; return seme / 4294967296 }
  const filo = (x: number, alto: number, piega: number, w: number, v: number) => {
    g.fillStyle = `rgb(${v * 0.97 | 0},${v | 0},${v * 0.84 | 0})`
    g.beginPath(); g.moveTo(x - w, 256); g.quadraticCurveTo(x - w * 0.6 + piega * 0.25, 256 - alto * 0.6, x + piega, 256 - alto); g.quadraticCurveTo(x + w * 0.8 + piega * 0.3, 256 - alto * 0.55, x + w, 256); g.fill()
  }
  for (let i = 0; i < 70; i++) { const x = 30 + caso() * 196, m = 1 - Math.abs(x - 128) / 128; filo(x, 70 + m * 150 * (0.5 + caso() * 0.5), (x - 128) * 0.35 + (caso() - 0.5) * 44, 3.5 + caso() * 3, 130 + caso() * 125) }
  for (let i = 0; i < 46; i++) { const x = 286 + caso() * 196, m = 1 - Math.abs(x - 384) / 128; filo(x, 60 + m * 120 * (0.5 + caso() * 0.5), (x - 384) * 0.3 + (caso() - 0.5) * 40, 3 + caso() * 3, 120 + caso() * 110) }
  for (let i = 0; i < 13; i++) { const x = 306 + caso() * 156, h = 150 + caso() * 88, q = (caso() - 0.5) * 36; filo(x, h, q, 1.8, 225); g.fillStyle = '#efe6c4'; g.beginPath(); g.ellipse(x + q, 256 - h + 8, 4, 16, q * 0.012, 0, 7); g.fill() }
  for (let i = 0; i < 40; i++) { const x = 540 + caso() * 200; filo(x, 50 + caso() * 90, (caso() - 0.5) * 40, 3 + caso() * 2, 120 + caso() * 80) }
  const FIORI = ['#ffffff', '#ffe04a', '#fff3b8', '#d98be0', '#ff6a55', '#ffffff', '#ffd23a']
  for (let i = 0; i < 17; i++) {
    const x = 546 + caso() * 188, h = 90 + caso() * 130, l = 8 + caso() * 6; filo(x, h, 0, 1.6, 150)
    g.fillStyle = FIORI[i % FIORI.length]; for (let k = 0; k < 5; k++) { g.beginPath(); g.arc(x + Math.cos(k * 1.257) * l * 0.7, 256 - h + Math.sin(k * 1.257) * l * 0.7, l * 0.55, 0, 7); g.fill() }
    g.fillStyle = '#e8a21c'; g.beginPath(); g.arc(x, 256 - h, l * 0.36, 0, 7); g.fill()
  }
  const SECCHE = ['#d9a441', '#b9772f', '#c98d3a', '#9c5a2c', '#e0b85c', '#8a6238']
  for (let i = 0; i < 62; i++) {
    const a = caso() * 6.28, d = Math.sqrt(caso()) * 104, l = 9 + caso() * 8
    g.save(); g.translate(896 + Math.cos(a) * d, 128 + Math.sin(a) * d); g.rotate(caso() * 6.28); g.fillStyle = SECCHE[i % SECCHE.length]
    g.beginPath(); g.moveTo(-l, 0); g.quadraticCurveTo(0, -l * 0.8, l, 0); g.quadraticCurveTo(0, l * 0.8, -l, 0); g.fill(); g.restore()
  }
  return trama(c, false)
}

/** La rete paramassi: maglie esagonali di filo zincato, con un cavo ogni tanto. */
export function rete() {
  const [c, g] = canvas(256, 256)
  g.strokeStyle = '#c3c9cc'; g.lineWidth = 3.2
  for (let j = -1; j < 5; j++) for (let i = -1; i < 5; i++) {
    const x = i * 64 + (j % 2 ? 32 : 0), y = j * 64
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + 32, y + 20); g.lineTo(x + 32, y + 64); g.moveTo(x + 32, y + 20); g.lineTo(x + 64, y); g.stroke()
  }
  g.strokeStyle = '#9aa1a5'; g.lineWidth = 6; g.beginPath(); g.moveTo(0, 3); g.lineTo(256, 3); g.stroke()
  return trama(c)
}

/** Fondale del podio: nome della gara, tappa e rione. */
export function fondale(colore: string, rione: string, sigla: string, gara: [string, string] = ['Quel Ramo', 'Che volge a tutto gas']) {
  const [c, g] = canvas(1024, 512)
  g.fillStyle = '#12151b'; g.fillRect(0, 0, 1024, 512)
  g.fillStyle = colore; g.beginPath(); g.moveTo(0, 0); g.lineTo(300, 0); g.lineTo(120, 512); g.lineTo(0, 512); g.fill()
  g.beginPath(); g.moveTo(330, 0); g.lineTo(350, 0); g.lineTo(170, 512); g.lineTo(150, 512); g.fill()
  g.fillStyle = '#f4f4f2'
  centrato(g, gara[0].toUpperCase(), 640, 130, 104, 640); centrato(g, gara[1].toUpperCase(), 610, 232, 88, 560)
  g.fillStyle = colore; g.fillRect(330, 300, 560, 6)
  g.fillStyle = '#f4f4f2'; centrato(g, `${sigla} · ${rione}`, 590, 376, 68, 620)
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
/** Una scritta di vernice stradale, col carattere del gioco. `largo` è quanto è larga rispetto all'altezza delle lettere: chi la
 *  posa la allunga sempre della stessa misura, così un nome corto e uno lungo hanno le stesse lettere. Su due righe con «\n». */
export function scrittaAsfalto(testo: string, colore: string) {
  const righe = testo.split('\n'), prova = canvas(8, 8)[1], font = "italic 900 200px 'Barlow Condensed', 'Arial Narrow', sans-serif"
  prova.font = font
  const m = righe.map((r) => prova.measureText(r)), alta = Math.max(...m.map((x) => x.actualBoundingBoxAscent)), largo = Math.max(...m.map((x) => x.actualBoundingBoxLeft + x.actualBoundingBoxRight))
  const riga = alta * 1.16, H = riga * (righe.length - 1) + alta + 16, W = largo + 16, L = 1024, A = 512, [c, g] = canvas(L, A)
  g.save(); g.scale(L / W, A / H)
  g.font = font; g.fillStyle = colore; g.textBaseline = 'alphabetic'
  righe.forEach((r, i) => { const x = m[i], w = x.actualBoundingBoxLeft + x.actualBoundingBoxRight; g.fillText(r, (W - w) / 2 + x.actualBoundingBoxLeft, 8 + alta + riga * i) })
  g.restore()
  // la vernice consumata: granelli fini d'asfalto che riaffiorano, più fitti dove passano le ruote. Niente graffi né buchi
  g.globalCompositeOperation = 'destination-out'
  let seme = 8
  const caso = () => { seme = (seme * 1664525 + 1013904223) >>> 0; return seme / 4294967296 }
  for (let i = 0; i < 5200; i++) {
    const x = caso() * L, ruota = Math.max(Math.exp(-(((x / L - 0.27) / 0.09) ** 2)), Math.exp(-(((x / L - 0.73) / 0.09) ** 2)))
    g.fillStyle = `rgba(0,0,0,${0.1 + caso() * (0.16 + ruota * 0.3)})`; g.fillRect(x, caso() * A, 1.5 + caso() * 2.5, 1 + caso() * 2)
  }
  return { trama: trama(c, false), largo: W / alta, alto: H / alta }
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
/** Muro di sostegno in pietra grigia, come quelli delle strade di montagna: 4 × 4 metri, si ripete. */
export function muroDiPietra() {
  const [c, g] = canvas(512, 512)
  g.fillStyle = '#625f58'; g.fillRect(0, 0, 512, 512)
  for (let r = 0; r < 12; r++) {
    const y = (r * 512) / 12, h = 512 / 12
    let x = Math.random() * -40; const inizio = x
    while (x < 512 + inizio) {
      const l = Math.min(34 + Math.random() * 62, 512 + inizio - x), k = 128 + Math.random() * 46
      const pietra = (x0: number) => {
        g.fillStyle = `rgb(${k + 5},${k + 1},${k - 8})`; g.beginPath(); g.roundRect(x0 + 2, y + 2, Math.max(l - 4, 3), h - 4, 7); g.fill()
        g.fillStyle = 'rgba(255,255,255,0.1)'; g.fillRect(x0 + 6, y + 4, Math.max(l - 12, 1), 5)
        g.fillStyle = 'rgba(20,20,24,0.13)'; g.fillRect(x0 + 6, y + h - 10, Math.max(l - 12, 1), 6)
      }
      pietra(x); if (x < 0) pietra(x + 512); if (x + l > 512) pietra(x - 512)
      x += l
    }
  }
  return trama(c)
}

/** La banchina delle strade fuori dai paesi (u: 0 bordo dell'asfalto, 1 il prato; v lungo la strada, in metri / 2):
 *  il bordo sbocconcellato, la ghiaia e la terra battuta, poi l'erba rada che si infittisce. */
export function banchina() {
  const [c, g] = canvas(256, 512), r = (a: number, b: number) => a + Math.random() * (b - a)
  const fondo = g.createLinearGradient(0, 0, 256, 0)
  fondo.addColorStop(0, '#5e5a55'); fondo.addColorStop(0.08, '#8a8176'); fondo.addColorStop(0.4, '#857a68'); fondo.addColorStop(0.7, '#6e7048'); fondo.addColorStop(1, '#55672f')
  g.fillStyle = fondo; g.fillRect(0, 0, 256, 512)
  // sassi: grigi e chiari vicino all'asfalto, più radi verso il prato
  for (let i = 0; i < 5200; i++) {
    const u = Math.pow(Math.random(), 1.6), x = u * 256, y = Math.random() * 512, s = r(0.6, 2.4)
    const l = r(90, 190) | 0; g.fillStyle = `rgba(${l},${l - 6},${l - 14},${0.35 + 0.4 * (1 - u)})`
    for (const dy of [-512, 0, 512]) g.fillRect(x, y + dy, s, s * r(0.7, 1.3))
  }
  // l'erba: ciuffi che nascono dalla metà in fuori, sempre più fitti
  for (let i = 0; i < 4200; i++) {
    const u = 0.35 + 0.65 * Math.sqrt(Math.random()), x = u * 256, y = Math.random() * 512, h = r(3, 9)
    const v = r(0.75, 1.15); g.strokeStyle = `rgba(${(78 * v) | 0},${(104 * v) | 0},${(44 * v) | 0},${0.35 + 0.5 * u})`; g.lineWidth = r(0.8, 1.6)
    for (const dy of [-512, 0, 512]) { g.beginPath(); g.moveTo(x, y + dy); g.lineTo(x + r(-2, 2), y + dy - h); g.stroke() }
  }
  // il bordo dell'asfalto mangiato: qualche morso scuro
  for (let y = 0; y < 512; y += r(6, 22)) { g.fillStyle = 'rgba(52,50,48,0.7)'; g.beginPath(); g.ellipse(r(0, 8), y, r(3, 9), r(4, 12), 0, 0, Math.PI * 2); g.fill() }
  return trama(c)
}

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
