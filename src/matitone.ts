// Il campanile di San Nicolò, il «Matitone», costruito sulle foto: il tamburo e la torre tonda delle vecchie mura, il fusto a otto
// lati coi riquadri di mattoni fra gli spigoli di pietra chiara, gli orologi, la cella con le campane, la balaustra coi pinnacoli
// e la guglia a squame. Misure in metri, alto 96. Una trama sola disegnata qui, un disegno solo per la scheda grafica.

import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

/** numeri a caso sempre uguali */
const casuale = (seme: number) => () => { seme = (seme * 1664525 + 1013904223) >>> 0; return seme / 4294967296 }
type Riquadro = [number, number, number, number]
const L = 1024, A = 1536
/** dove sta ogni cosa nella trama: x, y, largo, alto */
const T = {
  pieno: [0, 0, 208, 1216], finestra: [208, 0, 208, 1216], conci: [424, 0, 288, 288], pietra: [720, 0, 300, 300], squame: [424, 296, 288, 420],
  orologio: [720, 308, 208, 208], rombo: [720, 524, 208, 208], fregio: [424, 724, 208, 150], archetti: [640, 740, 380, 110], fascia: [424, 882, 300, 80],
  mattoni: [424, 970, 140, 140], bugne: [572, 970, 140, 140], oro: [720, 970, 40, 40], bronzo: [768, 970, 40, 40], scuro: [816, 970, 40, 40], nicchia: [424, 1118, 208, 260],
} satisfies Record<string, Riquadro>

function trama() {
  const c = document.createElement('canvas'), g = c.getContext('2d')!, r = casuale(19); c.width = L; c.height = A
  const muro = ([x, y, w, h]: Riquadro, malta: string, tinte: string[], bw: number, bh: number) => {
    g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.fillStyle = malta; g.fillRect(x, y, w, h)
    for (let j = 0, k = 0; j < h; j += bh, k++) for (let i = -(k % 2) * bw / 2 - r() * bw * 0.2; i < w; i += bw) { g.fillStyle = tinte[Math.floor(r() * tinte.length)]; g.fillRect(x + i + 0.5, y + j + 0.5, bw - 1, bh - 1) }
    g.restore()
  }
  const CHIARA = ['#c9ad8b', '#bfa27f', '#d2b897', '#b89a78', '#c4a886', '#cbb293'], ROSSI = ['#99523f', '#8d4938', '#a45c47', '#904f3e', '#9c5742'], GRIGIA = ['#8f8674', '#9c927f', '#857c6b', '#a49a86', '#7c7464', '#938a76']
  const STUCCO = '#a08d76'
  // un lato del fusto: spigoli chiari a conci e il riquadro ad arco di mattoni, con le cornici mistilinee
  const lato = (R: Riquadro, vere: boolean[]) => {
    const [x, y, w, h] = R; muro(R, '#a48a6c', CHIARA, 26, 12)
    const b = 40, arco = (w - 2 * b) / 2, via = () => { g.beginPath(); g.moveTo(x + b, y + h - 34); g.lineTo(x + b, y + 26 + arco); g.arc(x + w / 2, y + 26 + arco, arco, Math.PI, 0); g.lineTo(x + w - b, y + h - 34); g.closePath() }
    g.save(); via(); g.clip(); muro([x + b, y + 20, w - 2 * b, h - 50], '#b98b76', ROSSI, 11, 5)
    // l'ombra dello spigolo dentro il riquadro, che è incassato
    const o = g.createLinearGradient(x + b, 0, x + b + 12, 0); o.addColorStop(0, 'rgba(30,14,8,0.55)'); o.addColorStop(1, 'rgba(30,14,8,0)'); g.fillStyle = o; g.fillRect(x + b, y, 14, h); g.restore()
    g.lineWidth = 7; g.strokeStyle = '#ccb291'; via(); g.stroke(); g.lineWidth = 2; g.strokeStyle = 'rgba(60,38,24,0.55)'; via(); g.stroke()
    ;[170, 500, 830].forEach((yy, i) => {
      const X = x + w / 2, Y = y + yy, f = (k: number) => { g.beginPath(); g.moveTo(X - 13 * k, Y); g.arc(X, Y, 13 * k, Math.PI, 0); g.lineTo(X + 13 * k, Y + 22); g.lineTo(X + 24 * k, Y + 22); g.lineTo(X + 24 * k, Y + 88); g.lineTo(X + 13 * k, Y + 88); g.lineTo(X + 13 * k, Y + 110); g.arc(X, Y + 110, 13 * k, 0, Math.PI); g.lineTo(X - 13 * k, Y + 88); g.lineTo(X - 24 * k, Y + 88); g.lineTo(X - 24 * k, Y + 22); g.lineTo(X - 13 * k, Y + 22); g.closePath() }
      f(1); if (vere[i]) { g.fillStyle = '#26201d'; g.fill() }
      g.lineWidth = 8; g.strokeStyle = '#b9a48b'; g.stroke(); g.lineWidth = 1.5; g.strokeStyle = 'rgba(50,34,24,0.6)'; f(1.22); g.stroke()
    })
  }
  lato(T.pieno, [false, false, false]); lato(T.finestra, [true, false, true])
  muro(T.conci, '#a0876a', CHIARA, 32, 15); muro(T.pietra, '#6f6758', GRIGIA, 27, 13); muro(T.mattoni, '#b98b76', ROSSI, 12, 6)
  muro(T.bugne, '#a0876a', CHIARA, 140, 23); for (let j = 1; j < 6; j += 2) muro([T.bugne[0], T.bugne[1] + j * 23, 140, 23], '#b98b76', ROSSI, 12, 6)
  // tegole a squama, brune e verdastre, con gli spigoli in rilievo
  { const [x, y, w, h] = T.squame; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.fillStyle = '#6d5a47'; g.fillRect(x, y, w, h)
    for (let j = 0, k = 0; j < h + 12; j += 11, k++) for (let i = -8; i < w + 8; i += 16) { g.fillStyle = ['#8d7459', '#97805f', '#836a52', '#8b7d5c', '#7f6a53'][Math.floor(r() * 5)]; g.beginPath(); g.arc(x + i + (k % 2) * 8, y + h - j, 7.6, 0, Math.PI); g.fill() }
    g.fillStyle = '#75604b'; g.fillRect(x, y, 15, h); g.fillRect(x + w - 15, y, 15, h); g.restore() }
  { const [x, y, w] = T.orologio, m = w / 2, R = w * 0.41; muro(T.orologio, '#b98b76', ROSSI, 12, 6); g.fillStyle = STUCCO
    g.beginPath(); g.arc(x + m, y + m, R + 11, 0, 7); g.fill(); g.fillStyle = '#efece2'; g.beginPath(); g.arc(x + m, y + m, R, 0, 7); g.fill(); g.strokeStyle = g.fillStyle = '#1e1c1b'; g.lineWidth = 3
    g.beginPath(); g.arc(x + m, y + m, R - 4, 0, 7); g.stroke(); g.font = 'bold 21px serif'; g.textAlign = 'center'; g.textBaseline = 'middle'
    ;['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'].forEach((n, i) => { g.save(); g.translate(x + m, y + m); g.rotate((i * Math.PI) / 6); g.fillText(n, 0, -R + 19); g.restore() })
    for (const [a, l, s] of [[Math.PI * 1.27, R * 0.55, 8], [Math.PI * 1.12, R * 0.82, 5]]) { g.lineWidth = s; g.beginPath(); g.moveTo(x + m, y + m); g.lineTo(x + m + Math.sin(a) * l, y + m - Math.cos(a) * l); g.stroke() } }
  { const [x, y, w, h] = T.rombo; muro(T.rombo, '#b98b76', ROSSI, 12, 6); g.fillStyle = STUCCO; g.fillRect(x + w / 2 - 7, y, 14, h); g.fillRect(x, y + h / 2 - 7, w, 14); const q = (k: number) => { g.beginPath(); g.moveTo(x + w / 2, y + h / 2 - k); g.lineTo(x + w / 2 + k, y + h / 2); g.lineTo(x + w / 2, y + h / 2 + k); g.lineTo(x + w / 2 - k, y + h / 2); g.fill() }; q(52); g.fillStyle = '#231d1a'; q(33) }
  { const [x, y, w, h] = T.fregio; muro(T.fregio, '#b98b76', ROSSI, 12, 6); g.fillStyle = '#bfa684'; g.fillRect(x + 34, y + 20, w - 68, h - 40); g.fillStyle = '#231d1a'; for (let i = 0; i < 5; i++) { const X = x + 46 + i * 25; g.beginPath(); g.arc(X + 8, y + 44, 8, Math.PI, 0); g.lineTo(X + 16, y + h - 32); g.lineTo(X, y + h - 32); g.fill() } }
  { const [x, y, , h] = T.archetti; muro(T.archetti, '#6f6758', GRIGIA, 27, 13); for (let i = 0; i < 10; i++) { g.fillStyle = 'rgba(28,24,18,0.72)'; const X = x + i * 38 + 8; g.beginPath(); g.arc(X + 11, y + 40, 11, Math.PI, 0); g.lineTo(X + 22, y + h); g.lineTo(X, y + h); g.fill() } }
  { const [x, y, w, h] = T.fascia; muro(T.fascia, '#a0876a', CHIARA, 32, 15); g.fillStyle = 'rgba(50,34,22,0.45)'; for (let i = 0; i < 12; i++) g.fillRect(x + i * 25 + 5, y + 26, 12, 32); g.fillRect(x, y + h - 9, w, 9) }
  { const [x, y, w, h] = T.nicchia; muro(T.nicchia, '#a0876a', CHIARA, 32, 15); g.fillStyle = 'rgba(60,46,32,0.42)'; g.strokeStyle = '#d3bd9b'; g.lineWidth = 8; g.beginPath(); g.moveTo(x + 62, y + h); g.lineTo(x + 62, y + 110); g.arc(x + w / 2, y + 110, w / 2 - 62, Math.PI, 0); g.lineTo(x + w - 62, y + h); g.fill(); g.stroke() }
  for (const [k, col] of [['oro', '#d9b24c'], ['bronzo', '#4c4a3a'], ['scuro', '#231d1a']] as const) { const [x, y, w, h] = T[k]; g.fillStyle = col; g.fillRect(x, y, w, h) }
  // la pioggia scurisce la pietra dal basso e sotto le sporgenze
  g.globalAlpha = 0.1; for (let i = 0; i < 260; i++) { g.fillStyle = r() < 0.7 ? '#33291f' : '#efe2c8'; g.fillRect(r() * L, r() * A, 2 + r() * 5, 20 + r() * 90) } g.globalAlpha = 1
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t
}

const LATI = 8, GIRO = (Math.PI * 2) / LATI, SPIGOLO = 1 / Math.cos(GIRO / 2)
/** Le coordinate 0–1 di una geometria dentro un riquadro della trama. */
function su(g: THREE.BufferGeometry, [x, y, w, h]: Riquadro) {
  const q = g.index ? g.toNonIndexed() : g, uv = q.attributes.uv
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (x + 1.5 + THREE.MathUtils.clamp(uv.getX(i), 0, 1) * (w - 3)) / L, 1 - (y + h - 1.5 - THREE.MathUtils.clamp(uv.getY(i), 0, 1) * (h - 3)) / A)
  return q
}
/** Un tronco a otto lati (apotema da a0 a a1); `quale` dà il riquadro di ogni lato. */
function otto(y0: number, a0: number, y1: number, a1: number, quale: (i: number) => Riquadro) {
  return Array.from({ length: LATI }, (_, i) => {
    const P: number[] = [], p = (k: number, a: number, y: number) => { const θ = (i + k - 0.5) * GIRO; return [Math.sin(θ) * a * SPIGOLO, y, Math.cos(θ) * a * SPIGOLO] }
    P.push(...p(0, a0, y0), ...p(1, a0, y0), ...p(1, a1, y1), ...p(0, a0, y0), ...p(1, a1, y1), ...p(0, a1, y1))
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1], 2)); g.computeVertexNormals()
    return su(g, quale(i))
  })
}
const tondo = (y0: number, r0: number, y1: number, r1: number, R: Riquadro, volte: number) => Array.from({ length: volte }, (_, i) => su(new THREE.CylinderGeometry(r1, r0, y1 - y0, Math.max(2, Math.round(32 / volte)), 1, true, (i / volte) * Math.PI * 2, (Math.PI * 2) / volte).translate(0, (y0 + y1) / 2, 0), R))
const cassa = (w: number, h: number, d: number, x: number, y: number, z: number, θ: number, R: Riquadro) => su(new THREE.BoxGeometry(w, h, d).translate(x, y, z).rotateY(θ), R)

/** `fine`: con balaustrini, colonnine e campane; da lontano bastano i volumi. */
function costruisci(fine: boolean) {
  const G: THREE.BufferGeometry[] = [], uno = (R: Riquadro) => () => R
  // le mura: il tamburo largo, la torre che si stringe, il ballatoio sugli archetti
  G.push(...tondo(0, 9.75, 7.6, 9.55, T.pietra, 8), ...tondo(7.6, 9.55, 8.4, 6.9, T.pietra, 8), ...tondo(8.4, 6.9, 25, 5.5, T.pietra, 5), ...tondo(25, 5.5, 26.8, 6.15, T.archetti, 4), ...tondo(26.8, 6.15, 28, 6.15, T.pietra, 8), ...tondo(28, 6.15, 28.05, 4.4, T.pietra, 8))
  const shaft = 4.5
  G.push(...otto(28, shaft + 0.12, 32.6, shaft + 0.05, uno(T.nicchia)), ...otto(32.6, shaft + 0.05, 37.6, shaft, uno(T.conci)), ...otto(37.6, shaft, 38, shaft, uno(T.fascia)))
  G.push(...otto(38, shaft, 60, shaft, (i) => (i % 2 ? T.finestra : T.pieno)))
  G.push(...otto(60, shaft + 0.02, 61.5, shaft + 0.06, uno(T.fascia)), ...otto(61.5, shaft + 0.06, 62.3, shaft + 0.55, uno(T.bugne)), ...otto(62.3, shaft + 0.55, 62.5, shaft + 0.35, uno(T.conci)))
  G.push(...otto(62.5, shaft + 0.35, 65.7, shaft + 0.35, (i) => (i % 2 ? T.rombo : T.orologio)), ...otto(65.7, shaft + 0.35, 66.3, shaft + 0.8, uno(T.conci)), ...otto(66.3, shaft + 0.8, 67.1, shaft - 0.05, uno(T.conci)))
  // la cella: archi aperti da cui si vede il cielo
  const ap = 4.35, faccia = 2 * ap * Math.tan(GIRO / 2)
  for (let i = 0; i < LATI; i++) {
    const θ = i * GIRO, s = new THREE.Shape([new THREE.Vector2(-faccia / 2, 0), new THREE.Vector2(faccia / 2, 0), new THREE.Vector2(faccia / 2, 5.6), new THREE.Vector2(-faccia / 2, 5.6)]), h = new THREE.Path()
    h.moveTo(-0.85, 0.05); h.lineTo(-0.85, 3.9); h.absarc(0, 3.9, 0.85, Math.PI, 0, true); h.lineTo(0.85, 0.05); h.closePath(); s.holes.push(h)
    const m = new THREE.ExtrudeGeometry(s, { depth: 0.6, bevelEnabled: false, curveSegments: fine ? 8 : 4 }), uv = m.attributes.uv
    for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) / faccia + 0.5, uv.getY(k) / 5.6)
    G.push(su(m.translate(0, 67.1, ap - 0.6).rotateY(θ), T.conci))
    for (const l of [-1, 1]) G.push(cassa(0.42, 3.9, 0.06, l * 1.13, 69.1, ap + 0.02, θ, T.bugne))
    if (fine) { G.push(cassa(1.7, 0.14, 0.22, 0, 68.15, ap - 0.2, θ, T.conci)); for (let k = -2; k <= 2; k++) G.push(cassa(0.12, 0.95, 0.12, k * 0.33, 67.62, ap - 0.2, θ, T.conci)) }
  }
  G.push(...otto(67.12, ap - 0.6, 67.14, 0.01, uno(T.scuro)), ...otto(72.5, 0.01, 72.52, ap, uno(T.scuro)))
  if (fine) {
    G.push(cassa(6.6, 0.24, 0.24, 0, 71.6, 0, 0, T.scuro), cassa(0.24, 0.24, 6.6, 0, 71.5, 0, 0, T.scuro))
    const profilo = [[0.1, 1.5], [0.34, 1.42], [0.42, 1], [0.52, 0.45], [0.78, 0.06], [0.78, 0]].map(([x, y]) => new THREE.Vector2(x, y))
    for (const [x, z, k] of [[0, 0, 1.25], [2, 0, 0.9], [-2, 0, 0.9], [0, 2, 0.8], [0, -2, 0.8]]) G.push(su(new THREE.LatheGeometry(profilo, 12).scale(k, k, k).translate(x, 71.45 - 1.5 * k, z), T.bronzo))
  }
  // il coronamento: cornice, fregio con le finestrelle, colonnine agli spigoli, balaustra
  G.push(...otto(72.5, ap, 73, ap + 0.75, uno(T.conci)), ...otto(73, ap + 0.75, 73.1, ap, uno(T.conci)), ...otto(73.1, ap, 75.5, ap, uno(T.fregio)), ...otto(75.5, ap, 76, ap + 0.8, uno(T.conci)), ...otto(76, ap + 0.8, 76.15, ap + 0.8, uno(T.conci)), ...otto(76.15, ap + 0.8, 76.2, 3.6, uno(T.conci)))
  for (let i = 0; i < LATI; i++) {
    const θ = (i + 0.5) * GIRO, r = (ap + 0.55) * SPIGOLO
    if (fine) G.push(su(new THREE.CylinderGeometry(0.17, 0.2, 2.5, 8).translate(0, 74.3, r).rotateY(θ), T.conci), su(new THREE.ConeGeometry(0.42, 1.1, 8).rotateX(Math.PI).translate(0, 72.5, r).rotateY(θ), T.conci))
    G.push(cassa(0.46, 1.6, 0.46, 0, 76.9, r + 0.1, θ, T.conci), su(new THREE.ConeGeometry(0.3, 1.5, 4).translate(0, 78.4, r + 0.1).rotateY(θ), T.conci))
    if (fine) G.push(cassa(0.07, 0.6, 0.07, 0, 79.35, r + 0.1, θ, T.oro), cassa(0.32, 0.07, 0.07, 0, 79.45, r + 0.1, θ, T.oro))
    const b = i * GIRO, w = 2 * (ap + 0.7) * Math.tan(GIRO / 2)
    G.push(cassa(w, 0.2, 0.34, 0, 77.4, ap + 0.62, b, T.conci))
    if (fine) for (let k = -4; k <= 4; k++) G.push(cassa(0.16, 1.15, 0.16, (k * w) / 10, 76.75, ap + 0.62, b, T.conci))
    else G.push(cassa(w, 1.1, 0.1, 0, 76.75, ap + 0.62, b, T.fascia))
    // le mensole sotto la cornice degli orologi
    if (fine) G.push(cassa(0.5, 0.9, 0.5, 0, 62, (shaft + 0.2) * SPIGOLO, θ, T.conci), cassa(0.42, 3.2, 0.42, 0, 64.1, (shaft + 0.28) * SPIGOLO, θ, T.conci))
  }
  // la guglia, la pigna dorata e la croce
  G.push(...otto(76.2, 3.75, 77.7, 3.75, uno(T.bugne)), ...otto(77.7, 3.95, 77.9, 3.7, uno(T.conci)), ...otto(77.9, 3.7, 91.2, 0.5, uno(T.squame)))
  G.push(su(new THREE.LatheGeometry([[0.6, 0], [0.72, 0.25], [0.45, 0.5], [0.72, 1.1], [0.55, 1.6], [0.25, 2.1], [0.2, 2.6]].map(([x, y]) => new THREE.Vector2(x, y)), fine ? 12 : 6).translate(0, 91.2, 0), T.oro))
  G.push(cassa(0.2, 2.3, 0.2, 0, 94.85, 0, 0, T.oro), cassa(1.35, 0.2, 0.2, 0, 95.1, 0, 0, T.oro))
  const m = mergeGeometries(G.map((g) => { for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); return g }))!
  return m
}

/** Un gruppo con dentro «vicino» e «lontano», come i modelli scaricati (luoghi.ts). */
export function matitone() {
  const g = new THREE.Group(), mat = new THREE.MeshStandardMaterial({ map: trama(), roughness: 0.9 })
  for (const nome of ['vicino', 'lontano']) { const m = new THREE.Mesh(costruisci(nome === 'vicino'), mat); m.name = nome; g.add(m) }
  return g
}
