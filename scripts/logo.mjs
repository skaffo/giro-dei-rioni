// Disegna il logo: i monti di Lecco con la strada a tornanti, la L che sale e diventa il campanile di San Nicolò
// (il «matitone»), la targhetta «CHE VOLGE A TUTTO GAS» (dall'inizio dei Promessi Sposi) e una lucia sul lago.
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
const monte = 286, y2 = monte + 26 + parola('QUEL RAMO', 0).alto
const A = parola('QUEL RAMO', y2).d
// i denti della sega visti da Lecco; il campanile passa davanti, la strada scende alla sua destra
const giu = monte - 250
const denti = [[40, 250], [122, 184], [152, 196], [216, 100], [248, 116], [292, 58], [318, 84], [352, 36], [386, 70], [440, 40], [470, 64], [506, 26], [540, 72], [584, 52], [622, 98], [668, 82], [708, 126], [762, 110], [806, 154], [862, 142], [916, 196], [996, 250]]
const cresta = 'M' + denti.map(([x, y]) => `${x} ${y + giu}`).join('L') + 'Z'
const via = strada([[800, 300, 96], [772, 252, 86], [660, 223, 62], [530, 200, 46], [540, 172, 34], [630, 155, 26], [664, 137, 20], [620, 119, 14], [596, 103, 9], [604, 84, 5]].map(([x, y, l]) => [x, y + giu, l]))
// il campanile: la gamba della L che sale. Punti dritti, poi inclinati come le lettere; `orlo` è lo stacco dai monti
const TX = 380.1, TL = 38.6, pende = (P) => 'M' + P.map(([x, y]) => `${n(TX + x + (250 + 26 - y) * INCLINA)} ${n(y + giu)}`).join('L') + 'Z', m2 = TL / 2
const corpo = [[0, 278], [0, 112], [-5, 112], [-5, 103], [0, 103], [0, 72], [-6, 72], [-6, 63], [3, 63], [m2, -34], [TL - 3, 63], [TL + 6, 63], [TL + 6, 72], [TL, 72], [TL, 103], [TL + 5, 103], [TL + 5, 112], [TL, 112], [TL, 278]]
const bifora = (x) => [[x, 98], [x + 8, 98], [x + 8, 82], [x + 4, 77], [x, 82]] // girata al contrario: è un vuoto
const torre = pende(corpo) + pende(bifora(8)) + pende(bifora(TL - 16))
const orlo = pende([[-13, 296], [-13, 56], [m2 - 3, -60], [m2 + 3, -60], [TL + 13, 56], [TL + 13, 296]])
// l'auto da rally che scende dai tornanti, di fronte: metà disegnata, metà allo specchio; i vuoti (parabrezza, fari, presa d'aria) girati al contrario
let AX = 792, AY = 281, AK = 1.62, piega = -0.05
const auto = (P, giro = 1) => { const q = [...P, ...[...P].reverse().map(([x, y]) => [-x, y])]; return 'M' + (giro > 0 ? q : q.reverse()).map(([x, y]) => `${n(AX + (x - y * piega) * AK)} ${n(AY + (y + x * piega) * AK)}`).join('L') + 'Z' }
const lato = (P) => [P, [...P].reverse().map(([x, y]) => [-x, y])].map((q) => 'M' + q.map(([x, y]) => `${n(AX + (x - y * piega) * AK)} ${n(AY + (y + x * piega) * AK)}`).join('L') + 'Z').join('')
const disegnaAuto = () => auto([[0, -76], [21, -76], [27, -71], [36, -46], [47, -43], [52, -35], [52, 0], [34, 0], [34, -8], [0, -8]]) + auto([[0, -92], [40, -92], [40, -83], [27, -83], [27, -76], [20, -76], [20, -83], [0, -83]])
  + auto([[0, -68], [19, -68], [27, -48], [0, -48]], -1) + auto([[0, -24], [17, -24], [14, -14], [0, -14]], -1) + lato([[24, -24], [45, -28], [45, -36], [24, -33]])
const macchina = disegnaAuto()
const orloAuto = auto([[0, -101], [49, -101], [49, -76], [37, -72], [43, -53], [54, -51], [62, -38], [62, 12], [0, 12]])
// la stessa auto da sola, dritta e centrata, per la targhetta della barra in alto
AX = 0; AY = 0; AK = 1; piega = 0
const autoSola = disegnaAuto()
// la targhetta, con gli angoli tagliati come i numeri di gara
const lt = 712, ht = 96, SCACCO = 24, yt = y2 + 38, testo = riga('CHE VOLGE A TUTTO GAS', lt - 72 - 3 * SCACCO, 0, 36, 0.01), C = riga('CHE VOLGE A TUTTO GAS', lt - 72 - 3 * SCACCO, yt + ht / 2 + testo.corpo * 0.35, 36, 0.01).d
// in fondo è a scacchi, come la bandiera d'arrivo: i quadretti vuoti sono girati al contrario
const scacchi = [0, 1, 2, 3].flatMap((r) => [0, 1, 2].filter((c) => (r + c) % 2 === 0 && !(r === 3 && c === 2)).map((c) => { const x = lt - (3 - c) * SCACCO, y = yt + r * SCACCO; return `M${x} ${n(y)}v${SCACCO}h${SCACCO}v-${SCACCO}Z` })).join('')
const targhetta = `M24 ${n(yt)}H${lt}V${n(yt + ht - 24)}L${lt - 24} ${n(yt + ht)}H0V${n(yt + 24)}Z${scacchi}`
// la lucia coi tre archi: lo scafo pieno, archi e onda a tratto (largo TRATTO)
const lx = 872, ly = yt + 48, TRATTO = 7
const scafo = `M${lx - 110} ${n(ly - 8)}q50 14 110 14q60 0 110 -20l-26 40q-84 14 -162 0Z`
const arco = (x) => `M${lx + x} ${n(ly + 4)}v-38q2 -22 20 -22q18 0 20 22v38`
const tratti = [-58, -20, 18].map(arco).join('') + `M746 ${n(yt + 92)}` + [0, 1, 2, 3, 4, 5].map((i) => `q21 ${i % 2 ? 9 : -9} 42 0`).join('')
const H = Math.ceil(yt + ht + 5)

// ---- l'icona 64×64: targa con gli angoli tagliati, monte e strada
const targa = 'M14 2H62V50L50 62H2V14Z'
const iCresta = 'M2 45L9 34L12 36L18 26L22 29L30 21L36 26L41 17L46 25L50 21L56 32L58 30L62 37V50L50 62H2Z'
const iVia = strada([[52, 74, 18], [49, 59, 15], [36, 51.5, 11.5], [37, 45, 8.5], [46, 40.5, 6.5], [48, 35, 4.6], [43, 30, 3], [42, 23, 1]])
// nell'icona il campanile è ridotto all'osso: fusto, cornicione e cuspide
const pendeI = (P) => 'M' + P.map(([x, y]) => `${n(x + (62 - y) * INCLINA)} ${y}`).join('L') + 'Z'
const iTorre = pendeI([[12, 62], [12, 26], [10.5, 26], [10.5, 22.5], [12.5, 22.5], [16, 4], [19.5, 22.5], [21.5, 22.5], [21.5, 26], [20, 26], [20, 62]])
const iOrlo = pendeI([[9, 66], [9, 29], [7.5, 29], [7.5, 19.5], [10, 19.5], [14, 0], [18, 0], [22, 19.5], [24.5, 19.5], [24.5, 29], [23, 29], [23, 66]])
const dentro = (c, monti) => `<path fill="#fff" d="${monti}"/><path fill="${c}" d="${iVia}"/><path fill="${c}" d="${iOrlo}"/><path fill="#fff" d="${iTorre}"/>`
const icona = (c = '#e6002e') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><clipPath id="t"><path d="${targa}"/></clipPath><path fill="${c}" d="${targa}"/><g clip-path="url(#t)">${dentro(c, iCresta)}</g></svg>`

const maschera = `<mask id="logo-via"><path fill="#fff" d="M0 0H1000V${monte + 1}H0Z"/><path fill="#000" d="${via}${orlo}${orloAuto}"/></mask>`
const svg = (colore, rosso) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Quel Ramo">${maschera}<g fill="${colore}"><path mask="url(#logo-via)" d="${cresta}"/><path d="${A}"/><path d="${torre}${macchina}"/><path d="${scafo}"/></g><path fill="none" stroke="${colore}" stroke-width="${TRATTO}" d="${tratti}"/><path fill="${rosso}" d="${targhetta}"/><path fill="#fff" d="${C}"/></svg>`
fs.writeFileSync(qui + 'public/logo.svg', svg('#0c0d10', '#e6002e'))
fs.writeFileSync(qui + 'public/icona.svg', icona())
fs.writeFileSync(qui + 'src/logo.ts', `// Generato da scripts/logo.mjs: non modificare a mano.
export const LOGO = { w: ${W}, h: ${H}, cresta: '${cresta}', via: '${via}${orlo}${orloAuto}', monte: ${monte}, torre: '${torre}${macchina}', scafo: '${scafo}', tratti: '${tratti}', tratto: ${TRATTO}, piede: ${n(yt)}, parole: '${A}', targhetta: '${targhetta}', motto: '${C}', auto: '${autoSola}' }
`)
const sharp = richiedi('sharp')
const quadrata = (lato) => sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><path fill="#e6002e" d="M0 0H64V64H0Z"/>${dentro('#e6002e', iCresta.replace('M2 45', 'M0 47').replace('L62 37V50L50 62H2Z', 'L64 40V64H0Z'))}</svg>`), { density: 600 }).resize(lato, lato).png({ palette: true }).toBuffer()
fs.writeFileSync(qui + 'public/icona-180.png', await quadrata(180)) // schermata Home dei telefoni
