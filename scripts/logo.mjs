// Disegna il logo: il profilo del Resegone con la strada a tornanti che scende fino alle parole.
// Scrive src/logo.ts (tracciati per il gioco), public/logo.svg, public/icona.svg e le icone png.
// uso: node scripts/logo.mjs <carattere.ttf> <cartella con opentype.js e sharp>
// (il carattere è Barlow Condensed 900 corsivo, OFL: public/fonts/*.woff2 decompresso)
import fs from 'fs'
import { createRequire } from 'module'
const [ttf, moduli] = process.argv.slice(2), qui = new URL('..', import.meta.url).pathname
const richiedi = createRequire(moduli.replace(/\/?$/, "/") + "x.js"), opentype = richiedi('opentype.js')
const b = fs.readFileSync(ttf), font = opentype.parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.length))
const n = (v) => +v.toFixed(1)

/** Una riga di testo larga `W` esatta, con le lettere un po' strette; y = linea di base. */
function riga(testo, W, y, x0 = 0, stringi = -0.012) {
  const misura = (c) => { const p = font.getPath(testo, 0, 0, c, { letterSpacing: stringi }).getBoundingBox(); return p }
  const m = misura(1000), corpo = (1000 * W) / (m.x2 - m.x1), k = misura(corpo)
  return { d: font.getPath(testo, x0 - k.x1, y, corpo, { letterSpacing: stringi }).toPathData(1), corpo, alto: corpo * 0.7 }
}

/** La strada in prospettiva: larga in basso, un filo in cima. Punti [x, y, larghezza]. */
function strada(P, passi = 8) {
  const S = [], c = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3)
  for (let i = 0; i + 1 < P.length; i++) for (let j = 0; j < passi; j++) { const q = [P[Math.max(0, i - 1)], P[i], P[i + 1], P[Math.min(P.length - 1, i + 2)]]; S.push([0, 1, 2].map((k) => c(q[0][k], q[1][k], q[2][k], q[3][k], j / passi))) }
  S.push(P.at(-1))
  // la larghezza si vede di scorcio (0,36 in verticale). Tanti quadrilateri tutti girati nello stesso verso più un'ellisse
  // a ogni punto: nelle curve strette si sovrappongono senza lasciare buchi
  const bordi = S.map((p, i) => { const a = S[Math.max(0, i - 1)], b = S[Math.min(S.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l * p[2] / 2, ny = (b[0] - a[0]) / l * p[2] * 0.36
    return [[p[0] + nx, p[1] + ny], [p[0] - nx, p[1] - ny]] })
  let d = ''
  for (let i = 0; i < S.length; i++) {
    const [x, y, w] = S[i], rx = n(w / 2), ry = n(w * 0.36)
    if (i) { let q = [bordi[i - 1][0], bordi[i][0], bordi[i][1], bordi[i - 1][1]]; let a = 0; q.forEach((p, k) => { const r = q[(k + 1) % 4]; a += p[0] * r[1] - r[0] * p[1] }); if (a < 0) q = q.reverse(); d += 'M' + q.map((p) => `${n(p[0])} ${n(p[1])}`).join('L') + 'Z' }
    if (i % 2 === 0) d += `M${n(x - w / 2)} ${n(y)}a${rx} ${ry} 0 0 1 ${n(w)} 0a${rx} ${ry} 0 0 1 ${n(-w)} 0Z`
  }
  return d
}

// ---- il marchio completo, largo 1000
// le lettere sono disegnate qui, non prese da un carattere: Q e O sono la tabella del numero di gara (due angoli tagliati),
// la A è una cima, la M ha i denti del Resegone. Ogni lettera: larghezza e poligoni in una griglia alta 100 (0 = in alto),
// i vuoti girati al contrario; poi si stirano in altezza e si inclinano tutte insieme
const PIENA = [[16, 0], [74, 0], [74, 84], [58, 100], [0, 100], [0, 16]], VUOTO = [[27, 27], [27, 80], [42, 80], [47, 75], [47, 20], [33, 20]]
const LETTERE = {
  Q: [92, PIENA, VUOTO, [[37, 58], [60, 58], [99, 113], [72, 113]]],
  U: [73, [[0, 0], [27, 0], [27, 75], [32, 80], [46, 80], [46, 0], [73, 0], [73, 84], [57, 100], [0, 100]]],
  E: [57, [[0, 0], [57, 0], [57, 20], [27, 20], [27, 39], [51, 39], [51, 59], [27, 59], [27, 80], [57, 80], [57, 100], [0, 100]]],
  L: [54, [[0, 0], [27, 0], [27, 79], [54, 79], [54, 100], [0, 100]]],
  R: [76, [[0, 0], [58, 0], [74, 16], [74, 46], [62, 59], [78, 100], [49, 100], [35, 63], [27, 63], [27, 100], [0, 100]], [[27, 20], [27, 44], [42, 44], [47, 39], [47, 25], [42, 20]]],
  A: [86, [[43, -7], [58, 14], [87, 100], [58, 100], [53, 82], [32, 82], [27, 100], [-2, 100], [27, 14]], [[43, 34], [36, 64], [49, 64]]],
  M: [100, [[0, 0], [24, 0], [50, 42], [76, 0], [100, 0], [100, 100], [74, 100], [74, 47], [56, 78], [44, 78], [26, 47], [26, 100], [0, 100]]],
  O: [74, PIENA, VUOTO],
}
const W = 1000, STACCO = 7, SPAZIO = 27, INCLINA = 0.17, ALTA = 1.36
const parola = (testo, y) => {
  let x = 0; const forme = []
  for (const c of testo) { if (c === ' ') { x += SPAZIO - STACCO; continue } const [w, ...P] = LETTERE[c]; for (const p of P) forme.push(p.map(([a, b]) => [x + a + (100 - b) * INCLINA * ALTA, b])); x += w + STACCO - (c === 'R' ? 4 : 0) }
  const X = forme.flat().map((p) => p[0]), x0 = Math.min(...X), k = W / (Math.max(...X) - x0)
  return { alto: 100 * k * ALTA, d: forme.map((p) => 'M' + p.map(([a, b]) => `${n((a - x0) * k)} ${n(y + (b - 100) * k * ALTA)}`).join('L') + 'Z').join('') }
}
const monte = 250, y2 = monte + 26 + parola('QUEL RAMO', 0).alto
const A = parola('QUEL RAMO', y2).d
// il Resegone da Lecco: i denti della sega, la punta più alta a destra del centro
const denti = [[40, 250], [160, 178], [214, 186], [286, 118], [318, 136], [372, 74], [402, 100], [446, 52], [476, 84], [536, 14], [574, 62], [612, 40], [650, 92], [694, 70], [736, 130], [786, 116], [850, 182], [904, 180], [996, 250]]
const cresta = 'M' + denti.map((p) => p.join(' ')).join('L') + 'Z'
const via = strada([[296, 300, 92], [318, 252, 84], [440, 221, 62], [590, 197, 46], [588, 168, 34], [500, 152, 27], [455, 134, 21], [500, 116, 15], [556, 100, 11], [545, 80, 7], [538, 58, 3]])
// la targhetta «CORSE A LECCO», con gli angoli tagliati come i numeri di gara
const lt = 560, ht = 112, yt = y2 + 38, C = riga('CORSE A LECCO', lt - 76, yt + ht / 2 + 29.5, 38, 0.01).d
const targhetta = `M26 ${n(yt)}H${lt}V${n(yt + ht - 26)}L${lt - 26} ${n(yt + ht)}H0V${n(yt + 26)}Z`
const H = Math.ceil(yt + ht)

// ---- l'icona 64×64: targa con gli angoli tagliati, monte e strada
const targa = 'M14 2H62V50L50 62H2V14Z'
const iCresta = 'M2 45L12 33L16 35.5L24 22L28 26L36.5 10L42 21L46 17L53 31L56 29.5L62 37V50L50 62H2Z'
const iVia = strada([[17, 72, 18], [22, 58, 15], [40, 50.5, 11.5], [47, 43.5, 8.5], [36, 38, 6.5], [31, 32.5, 4.6], [37, 27, 3], [37, 19, 1]])
const icona = (c = '#e6002e') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><path fill="${c}" d="${targa}"/><path fill="#fff" d="${iCresta}"/><clipPath id="t"><path d="${targa}"/></clipPath><path clip-path="url(#t)" fill="${c}" d="${iVia}"/></svg>`

const maschera = `<mask id="logo-via"><path fill="#fff" d="M0 0H1000V${monte + 1}H0Z"/><path fill="#000" d="${via}"/></mask>`
const svg = (colore, rosso) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Quel Ramo">${maschera}<g fill="${colore}"><path mask="url(#logo-via)" d="${cresta}"/><path d="${A}"/><path d=""/></g><path fill="${rosso}" d="${targhetta}"/><path fill="#fff" d="${C}"/></svg>`
fs.writeFileSync(qui + 'public/logo.svg', svg('#0c0d10', '#e6002e'))
fs.writeFileSync(qui + 'public/icona.svg', icona())
fs.writeFileSync(qui + 'src/logo.ts', `// Generato da scripts/logo.mjs: non modificare a mano.
export const LOGO = { w: ${W}, h: ${H}, cresta: '${cresta}', via: '${via}', monte: ${monte}, parole: '${A}', targhetta: '${targhetta}', lecco: '${C}' }
export const MARCHIO = { targa: '${targa}', cresta: '${iCresta}', via: '${iVia}' }
`)
const sharp = richiedi('sharp')
const quadrata = (lato) => sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><path fill="#e6002e" d="M0 0H64V64H0Z"/><path fill="#fff" d="${iCresta.replace('M2 45', 'M0 47').replace('L62 37V50L50 62H2Z', 'L64 40V64H0Z')}"/><path fill="#e6002e" d="${iVia}"/></svg>`), { density: 600 }).resize(lato, lato).png({ palette: true }).toBuffer()
fs.writeFileSync(qui + 'public/icona-180.png', await quadrata(180)) // schermata Home dei telefoni
