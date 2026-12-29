// Il giocatore: il volto che ci si disegna, il nome e se i tempi vanno in classifica da soli. Il disegno è lo stesso dei piloti
// del computer (rivali.ts). Il volto è un codice, un carattere per scelta: resta nel browser (`giro.giocatore`) e
// va in rete solo insieme ai tempi mandati alla classifica.

import { condividi, mostraEsito } from './condividi'
import { memoria } from './memoria'
import { lenti, p, SCURO, t, testa } from './rivali'
import { leggiNome, NOME_MAX, pulisciNome, scriviNome } from './sfida'
import { applicaProfilo, leggiProfilo, linkProfilo } from './trasferisci'

type Tinta = [string, string, string]
const PELLE: Tinta[] = [['#fbdcc6', '#e8b99b', 'Molto chiara'], ['#f6cdb4', '#e2a78a', 'Rosata'], ['#f3c7a2', '#dba47c', 'Chiara'], ['#dca177', '#bd7f55', 'Ambrata'], ['#c68c5c', '#a56f42', 'Olivastra'], ['#a56a42', '#84502d', 'Bruna'], ['#7d4a2d', '#5f351d', 'Scura'], ['#573321', '#3f2214', 'Molto scura']]
const TINTE: Tinta[] = [['#2a2428', '#171317', 'Neri'], ['#5a3a26', '#3f2718', 'Castani'], ['#8c5a32', '#6b4122', 'Nocciola'], ['#e0b04a', '#bd8a2c', 'Biondi'], ['#f3dfa8', '#d8bd78', 'Platino'], ['#b5431a', '#8f2f12', 'Rossi'], ['#d5d9e0', '#aeb4bf', 'Grigi'], ['#2f7fd6', '#1f5ba0', 'Blu'], ['#1f9d6b', '#14724c', 'Verdi'], ['#e23a6e', '#ad2450', 'Fucsia']]
const FONDI: [string, string][] = [['#e6002e', 'Rosso'], ['#ff7a00', 'Arancio'], ['#ffc400', 'Giallo'], ['#1fa34a', 'Verde'], ['#12a5c9', 'Azzurro'], ['#1f4fc4', 'Blu'], ['#7a35c9', 'Viola'], ['#d9dde3', 'Grigio chiaro']]
const IRIDI: [string, string][] = [['#1b1a20', 'Neri'], ['#6b4122', 'Marroni'], ['#a8752c', 'Nocciola'], ['#2c7a4b', 'Verdi'], ['#2b78c2', 'Azzurri'], ['#7f8b99', 'Grigi']]
/** La tuta: petto in luce e in ombra, bretelle in luce e in ombra. */
const TUTE: [string, string, string, string, string][] = [['#23262e', '#15171c', '#fff', '#d5d9df', 'Nera'], ['#c4122f', '#980c23', '#fff', '#d5d9df', 'Rossa'], ['#1f4fa8', '#163a7e', '#fff', '#d5d9df', 'Blu'], ['#f2f4f7', '#cdd3db', '#e6002e', '#b00024', 'Bianca'], ['#1d7a45', '#135a31', '#ffd23a', '#dcae17', 'Verde'], ['#f5b80a', '#cf9800', '#23262e', '#15171c', 'Gialla'], ['#e8641a', '#bb4b0d', '#23262e', '#15171c', 'Arancio'], ['#5c2d91', '#43206b', '#7fe0d4', '#55b8ac', 'Viola']]
const tondo = (x: number, y: number, r: number, c: string) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`
/** Una treccia o un dread: una corda col disegno dei nodi sopra. */
const corda = (d: string, a: string, b: string, w: number, nodo = 1.5, passo = 4) => t(d, a, w) + `<path d="${d}" fill="none" stroke="${b}" stroke-width="${w}" stroke-dasharray="${nodo} ${passo}" opacity="0.750"/>`
const specchia = (dentro: string) => `<g transform="matrix(-1 0 0 1 100 0)">${dentro}</g>`

const VISI: [string, [string, string]][] = [['Ovale', ['L70 55Q67 70 50 77', 'Q33 70 30 55']], ['Tondo', ['L71 57Q70 74 50 77', 'Q30 74 29 57']], ['Squadrato', ['L71 58L66 71Q59 77 50 77', 'Q41 77 34 71L29 58']], ['A punta', ['L70 52Q65 67 50 80', 'Q35 67 30 52']]]

interface Taglio { nome: string; dietro?: (a: string, b: string) => string; sopra?: (a: string, b: string) => string; /** sta in piedi: sotto un cappello non ci sta */ alto?: boolean }
const corto = (a: string, b: string) => p('M27 43Q21 12 50 11Q79 12 73 43Q71 30 62 25Q46 30 34 25Q29 32 27 43Z', a) + p('M50 11Q79 12 73 43Q71 30 62 25Q56 28 50 28Z', b)
const riga = (a: string, b: string) => p('M28 50Q23 17 50 14Q30 28 28 50Z', a) + p('M50 14Q77 17 72 50Q70 28 50 14Z', b) + p('M28 38Q30 22 50 14Q70 22 72 38Q64 25 50 22Q36 25 28 38Z', a)
const tirati = (a: string, b: string) => p('M27 44Q22 13 50 12Q78 13 73 44Q70 27 50 24Q30 27 27 44Z', a) + p('M50 12Q78 13 73 44Q70 27 50 24Z', b)
const rasati = (a: string, _b = '', o = 0.62) => `<g opacity="${o}">${p('M28 40Q25 16 50 15Q75 16 72 40Q69 27 50 26Q31 27 28 40Z', a)}</g>`
const DREAD = ['M33 22Q14 40 17 90', 'M30 26Q22 44 25 94', 'M36 20Q8 34 9 80', 'M34 30Q30 50 33 92']
const CAPELLI: Taglio[] = [
  { nome: 'Nessuno' },
  { nome: 'Rasati', sopra: rasati },
  { nome: 'Corti', sopra: corto },
  { nome: 'Riga di lato', sopra: (a, b) => p('M27 44Q22 13 50 11Q78 13 73 44Q71 31 66 26Q50 28 37 16Q37 27 29 33Z', a) + p('M50 11Q78 13 73 44Q71 31 66 26Q57 27 50 24.500Z', b) },
  { nome: 'Ciuffo', alto: true, sopra: (a, b) => p('M27 43Q21 18 36 12Q58 -2 78 13Q74 19 75 26Q75 34 73 43Q71 31 64 26Q44 31 34 25Q29 32 27 43Z', a) + p('M50 6Q66 2 78 13Q74 19 75 26Q75 34 73 43Q71 31 64 26Q57 28 50 28Z', b) },
  { nome: 'Rasati ai lati', alto: true, sopra: (a, b) => rasati(a, '', 0.45) + p('M33 29Q26 13 44 8Q66 1 71 14Q73 22 67 28Q50 21 33 29Z', a) + p('M50 6Q67 2 71 14Q73 22 67 28Q58 24 50 24Z', b) },
  { nome: 'Spettinati', alto: true, sopra: (a, b) => p('M26 44Q20 27 28 19L22 11L35 13L37 3L47 10L55 2L60 11L72 6L70 17L80 20L74 28Q76 36 73 44Q71 32 64 27L58 32L52 25L44 33L38 26Q29 32 26 44Z', a) + p('M51 6L55 2L60 11L72 6L70 17L80 20L74 28Q76 36 73 44Q71 32 64 27L58 32L52 25L51 26Z', b) },
  { nome: 'Cresta', alto: true, sopra: (a, b) => rasati(a, '', 0.5) + p('M39 29L36 12L43 15L46 2L51 11L58 3L58 14L65 12L61 29Q50 23 39 29Z', a) + p('M51 11L58 3L58 14L65 12L61 29Q56 26 51 26Z', b) },
  { nome: 'Stempiati', sopra: (a, b) => p('M27 47Q22 27 35 18Q35 29 31 45Z', a) + p('M73 47Q78 27 65 18Q65 29 69 45Z', b) + p('M41 21Q49 11 59 20Q50 17 41 21Z', a) },
  { nome: 'Ricci', alto: true, dietro: (a, b) => [[25, 32, 12], [75, 32, 12], [23, 47, 9], [77, 47, 9], [35, 17, 12], [65, 17, 12], [50, 12, 12]].map(([x, y, r]) => tondo(x, y, r, x > 50 ? b : a)).join(''), sopra: (a, b) => [[32, 27, 7], [41, 22, 8], [51, 21, 8], [60, 22, 8], [68, 27, 7]].map(([x, y, r]) => tondo(x, y, r, x > 52 ? b : a)).join('') },
  { nome: 'Afro', alto: true, dietro: (a, b) => `<ellipse cx="50" cy="34" rx="37" ry="32" fill="${a}"/>` + p('M50 2A37 32 0 0 1 50 66Z', b), sopra: (a, b) => p('M27 47Q22 16 50 14Q78 16 73 47Q71 32 62 29Q50 26 38 29Q29 32 27 47Z', a) + p('M50 14Q78 16 73 47Q71 32 62 29Q56 27.500 50 27.500Z', b) },
  { nome: 'Dread', dietro: (a, b) => DREAD.map((d) => corda(d, a, b, 6.4)).join('') + specchia(DREAD.map((d) => corda(d, b, a, 6.4)).join('')), sopra: (a, b) => tirati(a, b) + ['M50 14Q33 17 27 48', 'M50 14Q38 20 35 33'].map((d) => corda(d, a, b, 5.4)).join('') + specchia(['M50 14Q33 17 27 48', 'M50 14Q38 20 35 33'].map((d) => corda(d, b, a, 5.4)).join('')) },
  { nome: 'Dread corti', alto: true, dietro: (a, b) => ['M36 20Q22 14 20 26', 'M32 26Q17 28 18 42', 'M30 34Q20 40 21 54', 'M42 16Q32 4 27 12'].map((d) => corda(d, a, b, 6)).join('') + specchia(['M36 20Q22 14 20 26', 'M32 26Q17 28 18 42', 'M30 34Q20 40 21 54', 'M42 16Q32 4 27 12'].map((d) => corda(d, b, a, 6)).join('')), sopra: (a, b) => tirati(a, b) + ['M46 15Q37 20 36 33', 'M40 15Q30 22 29 38', 'M50 14Q46 22 46 31'].map((d) => corda(d, a, b, 5.4)).join('') + specchia(['M46 15Q37 20 36 33', 'M40 15Q30 22 29 38'].map((d) => corda(d, b, a, 5.4)).join('')) },
  { nome: 'Dread raccolti', alto: true, dietro: (a, b) => ['M48 18Q34 12 29 3', 'M49 18Q42 8 40 1', 'M46 18Q26 18 19 11'].map((d) => corda(d, a, b, 6)).join('') + specchia(['M48 18Q34 12 29 3', 'M49 18Q42 8 40 1', 'M46 18Q26 18 19 11'].map((d) => corda(d, b, a, 6)).join('')) + corda('M50 18V2', a, b, 6), sopra: (a, b) => tirati(a, b) + ['M46 13Q34 18 31 36', 'M48 13Q42 18 41 29'].map((d) => corda(d, a, b, 4.4)).join('') + specchia(['M46 13Q34 18 31 36', 'M48 13Q42 18 41 29'].map((d) => corda(d, b, a, 4.4)).join('')) + p('M40 11H60L58 17H42Z', '#e6002e') },
  { nome: 'Treccine', dietro: (a, b) => ['M29 40Q22 60 25 92', 'M31 46Q30 66 33 90'].map((d) => corda(d, a, b, 4, 1.2, 3)).join('') + specchia(['M29 40Q22 60 25 92', 'M31 46Q30 66 33 90'].map((d) => corda(d, b, a, 4, 1.2, 3)).join('')), sopra: (a, b) => rasati(a, '', 0.55) + ['M29 41Q28 24 41 16', 'M36 31Q36 21 45 14.500', 'M43 28Q43 20 48 14'].map((d) => corda(d, a, b, 3.6, 1.2, 2.6)).join('') + specchia(['M29 41Q28 24 41 16', 'M36 31Q36 21 45 14.500', 'M43 28Q43 20 48 14'].map((d) => corda(d, b, a, 3.6, 1.2, 2.6)).join('')) },
  { nome: 'Pixie', sopra: (a, b) => p('M26 49Q19 13 50 11Q81 13 74 49L71 38Q70 30 63 26Q48 37 30 34L29 41Z', a) + p('M50 11Q81 13 74 49L71 38Q70 30 63 26Q57 31 50 33Z', b) },
  { nome: 'Caschetto', dietro: (a, b) => p('M23 68Q15 11 50 10V68Z', a) + p('M77 68Q85 11 50 10V68Z', b), sopra: (a, b) => p('M27 46Q24 15 50 13Q76 15 73 46L70 35Q50 30 30 35Z', a) + p('M50 13Q76 15 73 46L70 35Q60 32 50 32Z', b) },
  { nome: 'Lunghi', dietro: (a, b) => p('M20 94Q17 12 50 11V94Z', a) + p('M80 94Q83 12 50 11V94Z', b), sopra: riga },
  { nome: 'Mossi', dietro: (a, b) => { const d = 'M25 28Q11 42 20 54Q9 66 19 78Q12 88 22 96H50V10Q29 10 25 28Z'; return p(d, a) + specchia(p(d, b)) }, sopra: (a, b) => p('M27 52Q21 14 46 12Q38 30 27 52Z', a) + p('M27 38Q30 20 46 12Q79 10 73 52Q70 30 46 12Q36 24 27 38Z', b) + p('M44 13Q62 12 71 36Q58 27 44 13Z', a) },
  { nome: 'Lunghi con frangia', dietro: (a, b) => p('M20 94Q17 12 50 11V94Z', a) + p('M80 94Q83 12 50 11V94Z', b), sopra: (a, b) => p('M27 50Q23 14 50 13Q77 14 73 50L70 36L63 38L57 35L50 38L43 35L37 38L30 36Z', a) + p('M50 13Q77 14 73 50L70 36L63 38L57 35L50 38Z', b) },
  { nome: 'Mullet', dietro: (a, b) => p('M29 46Q17 64 21 92L37 84V46Z', a) + p('M71 46Q83 64 79 92L63 84V46Z', b), sopra: corto },
  { nome: 'Coda', dietro: (a, b) => p('M62 16Q90 8 91 36Q92 58 82 72Q80 50 70 36Z', b) + p('M62 16Q84 12 86 34Q80 26 68 28Z', a), sopra: tirati },
  { nome: 'Codini', dietro: (a, b) => p('M29 27Q8 16 8 40Q8 58 17 68Q19 50 29 40Z', a) + p('M71 27Q92 16 92 40Q92 58 83 68Q81 50 71 40Z', b) + tondo(27, 31, 4, '#e6002e') + tondo(73, 31, 4, '#b00024'), sopra: riga },
  { nome: 'Chignon', alto: true, dietro: (a, b) => tondo(50, 10, 10, a) + tondo(54, 11, 7, b), sopra: tirati },
  { nome: 'Due chignon', alto: true, dietro: (a, b) => tondo(28, 14, 10, a) + tondo(72, 14, 10, b), sopra: riga },
  { nome: 'Trecce', dietro: (a, b) => [54, 64, 74, 84].map((y, i) => tondo(23 - i * 0.6, y, 7 - i * 0.7, a) + tondo(77 + i * 0.6, y, 7 - i * 0.7, b)).join(''), sopra: riga },
  { nome: 'Treccia di lato', dietro: (_a, b) => p('M66 20Q82 26 78 56L70 58Z', b), sopra: (a, b) => tirati(a, b) + [58, 66.5, 75, 83, 90].map((y, i) => tondo(75 - i * 1.2, y, 6.2 - i * 0.6, i % 2 ? b : a)).join('') + p('M66 92.500H74V95.500H66Z', '#e6002e') },
]

// gli occhi: ognuno disegnato intorno a (0,0) e poi messo al suo posto; `c` è l'iride
const pupilla = (c: string, r = 2.4) => tondo(0.4, 0, r, c) + tondo(0.4, 0, r * 0.5, SCURO) + tondo(1.3, -0.9, r * 0.32, '#fff')
const coppia = (f: (lato: number) => string, y = 46) => [40, 60].map((x, i) => `<g transform="translate(${x} ${y})">${f(i ? 1 : -1)}</g>`).join('')
const bianco = (rx: number, ry: number) => `<ellipse rx="${rx}" ry="${ry}" fill="#fff"/>`
const mandorla = (l: number) => `M${-6 * l} 1.600Q${-1 * l} -5.500 ${6.4 * l} -1.800Q${2 * l} 4.600 ${-6 * l} 1.600Z`
const OCCHI: [string, (c: string, pelle: string) => string][] = [
  ['Tondi', (c) => coppia(() => bianco(4.8, 3.7) + pupilla(c))],
  ['Grandi', (c) => coppia(() => bianco(5.8, 5.4) + pupilla(c, 3.4))],
  ['A mandorla', (c) => coppia((l) => p(mandorla(l), '#fff') + pupilla(c, 2.3) + t(`M${-6 * l} 1.600Q${-1 * l} -5.500 ${6.4 * l} -1.800`, SCURO, 1.5))],
  ['Decisi', (c, pelle) => coppia((l) => bianco(5, 3.8) + pupilla(c) + p(`M${-6.5 * l} -5H${6.5 * l}V${-2.4}L${-6.5 * l} 0Z`, pelle) + t(`M${-5 * l} -0.300L${5 * l} -2.200`, SCURO, 1.4))],
  ['Assonnati', (c, pelle) => coppia(() => bianco(5, 3.8) + pupilla(c) + p('M-6 -5H6V-0.400H-6Z', pelle) + t('M-5 -0.400H5', SCURO, 1.4))],
  ['Ciglia lunghe', (c) => coppia((l) => bianco(5, 4) + pupilla(c, 2.6) + t(`M${-4.6 * l} -1.400Q0 -6 ${4.8 * l} -1L${8 * l} -4M${3.4 * l} -3.200L${5.8 * l} -6.400`, SCURO, 1.6))],
  ['Truccati', (c) => coppia((l) => p(`M${-6 * l} -1Q${-1 * l} -9 ${8.5 * l} -5Q${4 * l} 1 ${-6 * l} -1Z`, '#7a35c9', 'opacity="0.700"') + p(mandorla(l), '#fff') + pupilla(c, 2.3) + t(`M${-6 * l} 1.600Q${-1 * l} -5.500 ${8.6 * l} -3.600`, SCURO, 1.8))],
  ['Occhiolino', (c) => coppia((l) => l < 0 ? bianco(4.8, 3.7) + pupilla(c) : t('M-5 1Q0 -3.500 5 1', SCURO, 2.4))],
  ['Felici', () => coppia(() => t('M-5 2Q0 -4.500 5 2', SCURO, 2.6))],
]
/** Le sopracciglia: il tratto e quanto è spesso. */
const CIGLIA: [string, string, number][] = [['Naturali', 'M34 39Q40 35.500 46 39M54 39Q60 35.500 66 39', 3], ['Dritte', 'M34 38H46M54 38H66', 3], ['Folte', 'M33 38.500Q40 34 47 38.500M53 38.500Q60 34 67 38.500', 5], ['Sottili', 'M34 37.500Q41 32.500 46 36.500M54 36.500Q59 32.500 66 37.500', 1.6], ['Arrabbiate', 'M33 35L46 40M54 40L67 35', 3.4], ['Preoccupate', 'M34 40Q40 36 46 35M54 35Q60 36 66 40', 3], ['Una su', 'M34 39.500Q40 38 46 40M54 36Q60 30.500 67 35', 3], ['Col taglio', 'M34 39Q40 35.500 46 39M54 39L58 37M62 36.600L66 39', 3], ['Unite', 'M34 39Q42 35 50 39Q58 35 66 39', 3.6]]
const NASI: [string, string][] = [['Dritto', 'M50 45L45 58L51 60Z'], ['Piccolo', 'M50 52L47 58L51 59.500Z'], ['Largo', 'M49.500 45L43 57Q50 62 57 57Z'], ['Aquilino', 'M49 43L43 53L46 60L52 60Z'], ['A patata', 'M50 46L47 53Q42 55 44 59Q50 63 56 59Q58 55 52 53Z'], ['All’insù', 'M50 46Q46 53 43.500 55.500Q47 60 52 58Z']]
const BOCCHE: [string, (scura: string) => string][] = [
  ['Sorriso', (s) => t('M41 65Q50 72 59 65', s, 2.8)],
  ['Risata', (s) => p('M40 63Q50 77 60 63Z', s) + p('M42 63H58L56.500 66H43.500Z', '#fff')],
  ['Furba', (s) => t('M43 67Q53 69 60 62', s, 2.8)],
  ['Seria', (s) => t('M43 67H57', s, 2.8)],
  ['Broncio', (s) => t('M42 69Q50 63 58 69', s, 2.8)],
  ['Denti stretti', (s) => p('M40 63.500Q50 61.500 60 63.500L58.500 69.500Q50 72 41.500 69.500Z', '#fff', `stroke="${s}" stroke-width="1.800"`) + t('M41 66.600H59M45 63.500V70M50 63V70.500M55 63.500V70', s, 1)],
  ['Dente rotto', (s) => p('M40 63Q50 77 60 63Z', s) + p('M42 63H48V66.200H43.500ZM51.500 63H58L56.500 66.200H51.500Z', '#fff')],
  ['Fischio', (s) => `<ellipse cx="51" cy="67" rx="3.200" ry="3.600" fill="${s}"/>` + t('M45 63.500Q51 60.500 57 63.500', s, 1.2)],
  ['Linguaccia', (s) => t('M41 64Q50 70 59 64', s, 2.8) + p('M49 67.500Q50 76 54 75.500Q58.500 74.500 57 66Z', '#e8627c')],
  ['Rossetto', () => p('M41 65Q45.500 61.500 50 64Q54.500 61.500 59 65Q50 73 41 65Z', '#c2203f') + t('M43 65.500Q50 67.500 57 65.500', '#7d0f26', 1.2)],
]
/** Le barbe; `m` è la mascella, `sotto` = si disegna prima della bocca. */
const BARBE: { nome: string; sotto?: boolean; f: (a: string, b: string, m: string) => string }[] = [
  { nome: 'Niente', f: () => '' },
  { nome: 'Baffi', f: (a, b) => p('M33 64Q40 57 50 60Q60 57 67 64Q58 66 50 63.500Q42 66 33 64Z', a) + p('M50 60Q60 57 67 64Q58 66 50 63.500Z', b) },
  { nome: 'Baffi all’insù', f: (a, b) => p('M50 60.500Q42 57 37 63Q33 65 30 58Q28 68 37 67.500Q45 67 50 63.500Z', a) + p('M50 60.500Q58 57 63 63Q67 65 70 58Q72 68 63 67.500Q55 67 50 63.500Z', b) },
  { nome: 'Pizzetto', f: (a, b) => p('M43 71Q50 74 57 71L55 80Q50 84 45 80Z', a) + p('M50 73Q54 73 57 71L55 80Q52.500 82 50 82Z', b) },
  { nome: 'Baffi e pizzetto', f: (a, b) => p('M36 63.500Q42 57.500 50 60Q58 57.500 64 63.500Q57 65.500 50 63.500Q43 65.500 36 63.500ZM43 71.500Q50 74 57 71.500L55 80Q50 83 45 80Z', a) + p('M50 60Q58 57.500 64 63.500Q57 65.500 50 63.500ZM50 73Q54 73 57 71.500L55 80Q52 82 50 82Z', b) },
  { nome: 'Di tre giorni', sotto: true, f: (a, _b, m) => `<g opacity="0.340">${p(`M30 54Q36 61 50 59Q64 61 70 54${m}Z`, a)}</g>` },
  { nome: 'Basette', f: (a, b) => p('M29 44L34 44L37 62L31 60Z', a) + p('M71 44L66 44L63 62L69 60Z', b) },
  { nome: 'Piena', sotto: true, f: (a, b) => p('M29 50Q35 61 50 58Q65 61 71 50L70 65Q65 83 50 88Q35 83 30 65Z', a) + p('M50 58Q65 61 71 50L70 65Q65 83 50 88Z', b) },
  { nome: 'Lunga', sotto: true, f: (a, b) => p('M29 48Q35 61 50 58Q65 61 71 48L72 70Q66 88 58 91L50 99L42 91Q34 88 28 70Z', a) + p('M50 58Q65 61 71 48L72 70Q66 88 58 91L50 99Z', b) + t('M42 78Q43 86 47 91M58 78Q57 86 53 91', b, 1.4) },
]
const OCCHIALI: [string, () => string][] = [
  ['Niente', () => ''],
  ['Tondi', () => lenti('rgba(255,255,255,0.18)', '#23262e', 8)],
  ['Da vista', () => p('M31 40H48V49Q46 53 39.500 53Q32 53 31 48Z', 'rgba(255,255,255,0.18)', 'stroke="#8c1f3f" stroke-width="2.400"') + p('M52 40H69V48Q68 53 60.500 53Q54 53 52 49Z', 'rgba(255,255,255,0.18)', 'stroke="#8c1f3f" stroke-width="2.400"') + t('M48 43H52', '#8c1f3f', 2.4)],
  ['A farfalla', () => p('M28 38L48 41.500Q49 52 40 53Q32 53 31 45Z', 'rgba(255,255,255,0.18)', 'stroke="#12806f" stroke-width="2.600"') + p('M72 38L52 41.500Q51 52 60 53Q68 53 69 45Z', 'rgba(255,255,255,0.18)', 'stroke="#12806f" stroke-width="2.600"') + t('M48 44H52', '#12806f', 2.4)],
  ['Da sole', () => p('M30 41H48L46 52Q40 55 33 52Z', '#17151a') + p('M52 41H70L67 52Q60 55 54 52Z', '#0c0b0e') + t('M46 42H54M34 45L39 45M56 45L61 45', '#6b7280', 1.6)],
  ['A goccia', () => p('M30 41Q39 39 48 42Q48 54 39 55.500Q31 54 30 41Z', '#7a4a1c', 'stroke="#d9b24a" stroke-width="1.600"') + p('M70 41Q61 39 52 42Q52 54 61 55.500Q69 54 70 41Z', '#5c3512', 'stroke="#d9b24a" stroke-width="1.600"') + t('M46 41.500H54M48 45Q50 43.500 52 45', '#d9b24a', 1.6) + t('M34 45L38 43.500M56 45L60 43.500', 'rgba(255,255,255,0.55)', 1.6)],
  ['Da rally', () => p('M27 39Q50 34 73 39L72 52Q61 55 54 51Q50 48 46 51Q39 55 28 52Z', '#f1f3f6') + p('M31 41.500Q50 37.500 69 41.500L68 50Q61 51.500 55 48Q50 44.500 45 48Q39 51.500 32 50Z', '#e8901c') + p('M35 42.500Q41 41 46 41L40 49Q36 50 34 49Z', '#ffcf6b')],
  ['Benda', () => t('M28 36L72 50', '#15171c', 2) + p('M52 40Q61 38 69 43Q69 54 60 55Q52 52 52 40Z', '#15171c')],
]
const SEGNI: [string, (scura: boolean) => string][] = [
  ['Niente', () => ''],
  ['Lentiggini', (s) => [[33, 55], [37, 57.5], [34.5, 60], [40, 55.5], [67, 55], [63, 57.5], [65.5, 60], [60, 55.5]].map(([x, y]) => tondo(x, y, 1.1, s ? 'rgba(30,10,5,0.6)' : 'rgba(140,60,25,0.75)')).join('')],
  ['Neo', () => tondo(62, 60, 1.5, '#2c160e')],
  ['Guance rosse', () => tondo(35, 58, 5, 'rgba(230,70,70,0.32)') + tondo(65, 58, 5, 'rgba(210,50,50,0.34)')],
  ['Cicatrice', (s) => t('M63 52L68 62M62.500 56L67 54M64.500 60L69 58', s ? '#c98d6d' : '#a5482f', 1.4)],
  ['Cerotto', () => `<g transform="rotate(-24 35 58)">${p('M28 55.500H42V60.500H28Z', '#efc79a') + p('M32.500 55.500H37.500V60.500H32.500Z', '#d6a873')}</g>`],
  ['Righe da gara', () => p('M31 53L41 55.500V58L31.500 55.500ZM32 58L41 60V62.500L33 60.500Z', '#e6002e') + p('M69 53L59 55.500V58L68.500 55.500ZM68 58L59 60V62.500L67 60.500Z', '#b00024')],
  ['Sporco d’olio', () => p('M60 55Q66 52 69 56Q67 61 62 60Q58 59 60 55Z', 'rgba(20,18,22,0.72)') + p('M34 28Q41 25 45 28Q40 31 34 28Z', 'rgba(20,18,22,0.6)') + tondo(58, 62, 1.2, 'rgba(20,18,22,0.72)')],
]
const GIOIE: [string, () => string][] = [
  ['Niente', () => ''],
  ['Orecchini', () => tondo(28, 57, 1.9, '#f2d272') + tondo(72, 57, 1.9, '#d9b24a')],
  ['Cerchi', () => [28, 72].map((x) => `<circle cx="${x}" cy="61" r="4.600" fill="none" stroke="#e0b04a" stroke-width="1.700"/>`).join('')],
  ['Un orecchino', () => `<circle cx="72" cy="58.500" r="2.800" fill="none" stroke="#d5d9e0" stroke-width="1.600"/>`],
  ['Al naso', () => `<path d="M48 59.500A2.600 2.600 0 1 0 52.500 59.500" fill="none" stroke="#e8ecf0" stroke-width="1.500"/>`],
  ['Al sopracciglio', () => tondo(65, 35.5, 1.4, '#eef1f4') + tondo(66.5, 40, 1.4, '#cfd5dd')],
  ['Catenina', () => t('M38 78Q50 96 62 78', '#e0b04a', 1.8) + tondo(50, 88, 2.8, '#f2d272')],
]
const CAPPELLI: [string, (c: string) => string, boolean?][] = [
  ['Niente', () => ''],
  ['Casco', (c) => p('M20 62Q13 7 50 5Q87 7 80 62L71 66L70 42Q68 31 50 30Q32 31 30 42L29 66Z', '#f4f6f8') + p('M50 5Q87 7 80 62L71 66L70 42Q68 31 50 30Z', '#cdd3db') + p('M43 5.600Q50 4.600 57 5.600L56 30.400Q50 29.800 44 30.400Z', c === '#d9dde3' ? '#e6002e' : c) + p('M26 33Q50 21 74 33L73 26Q50 13 27 26Z', '#1b1e25') + t('M27 60Q28 71 41 72', '#1b1e25', 3) + tondo(42, 72, 3.2, '#1b1e25'), true],
  ['Cappellino', () => p('M27 31Q26 9 50 9Q74 9 73 31Z', '#f2f4f7') + p('M50 9Q74 9 73 31H50Z', '#cdd3db') + p('M23 32Q50 20 77 32Q80 39 71 38Q50 30 29 38Q20 39 23 32Z', '#23262e') + p('M44 14H56L54 24H42Z', '#e6002e'), true],
  ['Al contrario', () => p('M27 34Q25 9 50 9Q75 9 73 34Q50 24 27 34Z', '#1f4fa8') + p('M50 9Q75 9 73 34Q62 29 50 29Z', '#163a7e') + p('M39 26Q50 14 61 26Q50 22.500 39 26Z', '#dca177') + p('M37 27.500Q50 22.500 63 27.500V31Q50 26.500 37 31Z', '#f2f4f7'), true],
  ['Di lana', () => tondo(50, 7, 6.5, '#e8ecf0') + p('M27 37Q26 11 50 10Q74 11 73 37Z', '#243a5e') + p('M50 10Q74 11 73 37H50Z', '#172743') + p('M25 30H75V40H25Z', '#e8ecf0') + p('M50 30H75V40H50Z', '#c3cad3'), true],
  ['Coppola', () => p('M22 32Q24 11 50 11Q76 11 78 32Q64 26 50 26Q36 26 22 32Z', '#5a5145') + p('M50 11Q76 11 78 32Q64 26 50 26Z', '#433c33') + p('M24 31Q50 21 76 31Q78 37 70 36Q50 28 30 36Q22 37 24 31Z', '#6d6354'), true],
  ['Da montagna', () => p('M31 29L36 8Q50 3 64 8L69 29Z', '#3c5a3a') + p('M50 5Q58 5 64 8L69 29H50Z', '#2b432a') + p('M31 23H69L70 30H30Z', '#1d1b18') + p('M15 32Q50 22 85 32Q80 37 50 32Q20 37 15 32Z', '#4a6d47') + p('M64 26Q70 8 82 3Q80 17 68 27Z', '#f4f1e6'), true],
  ['Di paglia', () => p('M30 28L32 12Q50 6 68 12L70 28Z', '#f0d58a') + p('M50 9Q60 9 68 12L70 28H50Z', '#d2b25f') + p('M30 21.500H70L70.500 28H29.500Z', '#c4122f') + p('M9 31Q50 20 91 31Q86 37 50 32Q14 37 9 31Z', '#f0d58a') + p('M50 25.500Q76 26 91 31Q86 37 50 32Z', '#d2b25f'), true],
  ['Bandana', () => p('M73 30L86 38L82 46L72 37Z', '#980c23') + p('M27 35Q24 10 50 10Q76 10 73 35Q50 24 27 35Z', '#c4122f') + p('M50 10Q76 10 73 35Q62 29.500 50 29.500Z', '#980c23') + [[37, 20], [46, 15], [55, 21], [64, 17], [45, 25], [66, 27], [33, 28]].map(([x, y]) => tondo(x, y, 1.5, '#fff')).join(''), true],
  ['Fascia', () => p('M27 25Q50 14 73 25L72 33Q50 22 28 33Z', '#f4f6f8') + p('M50 19.500Q62 19.500 73 25L72 33Q62 27.500 50 27.500Z', '#cdd3db')],
  ['Cuffie', () => t('M25 46Q20 7 50 7Q80 7 75 46', '#1b1e25', 5) + p('M19 40H29V58H19Z', '#1b1e25') + p('M71 40H81V58H71Z', '#0c0d10') + t('M24 57Q26 70 39 70', '#1b1e25', 2.4) + tondo(40, 70, 2.8, '#1b1e25')],
  ['Alloro', () => [[28, 36, 60], [27, 28, 40], [30, 20, 15], [36, 14, -10], [44, 10.5, -25]].map(([x, y, g]) => `<ellipse cx="${x}" cy="${y}" rx="3" ry="6.500" transform="rotate(${g} ${x} ${y})" fill="#2f9a4d"/><ellipse cx="${100 - x}" cy="${y}" rx="3" ry="6.500" transform="rotate(${-g} ${100 - x} ${y})" fill="#1f7237"/>`).join('') + tondo(50, 10, 2.6, '#e0b04a')],
]

// ---------------------------------------------------------------- il codice: una cifra per scelta, in quest'ordine
const PARTI = ['pelle', 'viso', 'occhi', 'iride', 'ciglia', 'naso', 'bocca', 'barba', 'capelli', 'tinta', 'cappello', 'occhiali', 'segni', 'gioie', 'tuta', 'fondo'] as const
type Parte = (typeof PARTI)[number]
type Volto = Record<Parte, number>
/** I nomi di ogni scelta, che dicono anche quante sono. */
const NOMI: Record<Parte, string[]> = {
  pelle: PELLE.map((x) => x[2]), viso: VISI.map((x) => x[0]), occhi: OCCHI.map((x) => x[0]), iride: IRIDI.map((x) => x[1]), ciglia: CIGLIA.map((x) => x[0]), naso: NASI.map((x) => x[0]), bocca: BOCCHE.map((x) => x[0]), barba: BARBE.map((x) => x.nome),
  capelli: CAPELLI.map((x) => x.nome), tinta: TINTE.map((x) => x[2]), cappello: CAPPELLI.map((x) => x[0]), occhiali: OCCHIALI.map((x) => x[0]), segni: SEGNI.map((x) => x[0]), gioie: GIOIE.map((x) => x[0]), tuta: TUTE.map((x) => x[4]), fondo: FONDI.map((x) => x[1]),
}
const codifica = (v: Volto) => PARTI.map((k) => v[k].toString(36)).join('')
/** Un codice rovinato, o di una versione con più scelte, dà comunque un volto. */
const leggi = (c: string) => Object.fromEntries(PARTI.map((k, i) => { const n = parseInt(c[i] ?? '', 36); return [k, n >= 0 && n < NOMI[k].length ? n : 0] })) as Volto
const valido = (c: unknown): c is string => typeof c === 'string' && c.length === PARTI.length && /^[0-9a-z]+$/.test(c)

function disegna(v: Volto) {
  const [pelle, ombra] = PELLE[v.pelle], [a, b] = TINTE[v.tinta], taglio = CAPELLI[v.capelli], [, cappello, copre] = CAPPELLI[v.cappello], sotto = !!copre && taglio.alto, scuro = v.pelle > 5, viso = VISI[v.viso][1], barba = BARBE[v.barba]
  const labbra = scuro || (barba.sotto && v.barba !== 5) ? '#2c0f0a' : '#6b2418', peli = barba.f(a, b, viso.join(''))
  return testa(FONDI[v.fondo][0], pelle, ombra, {
    viso, petto: TUTE[v.tuta].slice(0, 4) as [string, string, string, string], dietro: sotto ? '' : taglio.dietro?.(a, b),
    occhi: `<g class="occhi">${OCCHI[v.occhi][1](IRIDI[v.iride][0], pelle)}</g>`, sopracciglia: CIGLIA[v.ciglia][1], peso: CIGLIA[v.ciglia][2], ciglia: scuro && v.tinta < 3 ? '#170d09' : b, naso: NASI[v.naso][1],
    bocca: SEGNI[v.segni][1](scuro) + (barba.sotto ? peli : '') + BOCCHE[v.bocca][1](labbra) + (barba.sotto ? '' : peli),
    sopra: (sotto ? corto(a, b) : taglio.sopra?.(a, b) ?? '') + GIOIE[v.gioie][1]() + OCCHIALI[v.occhiali][1]() + cappello(FONDI[v.fondo][0]) })
}
const svg = (v: Volto) => `<svg class="volto" viewBox="0 0 100 100" aria-hidden="true">${disegna(v)}</svg>`
const aCaso = (n: () => number = Math.random): Volto => {
  const v = Object.fromEntries(PARTI.map((k) => [k, Math.floor(n() * NOMI[k].length)])) as Volto
  // le cose vistose non tutte insieme: di solito niente barba, occhiali, cappello, segni o gioielli
  if (n() < 0.6) v.barba = 0; if (n() < 0.6) v.occhiali = 0; if (n() < 0.6) v.cappello = 0; if (n() < 0.7) v.segni = 0; if (n() < 0.7) v.gioie = 0; if (n() < 0.8) v.tinta %= 7
  // la tuta non si deve perdere nel fondo dello stesso colore
  if ([[1, 0], [2, 5], [3, 7], [4, 3], [5, 2], [6, 1], [7, 6]].some(([t, f]) => v.tuta === t && v.fondo === f)) v.tuta = 0
  return v
}

// ---------------------------------------------------------------- chi gioca
const CHIAVE = 'giro.giocatore', AUTOMATICA = 'giro.classifica'
export const haGiocatore = () => valido(memoria.leggi(CHIAVE))
/** Il codice del proprio volto, da mandare con i tempi. Vuoto se non ce n'è uno. */
export const codiceVolto = () => { const c = memoria.leggi(CHIAVE); return valido(c) ? c : '' }
/** Il volto di un codice. Senza codice esce sempre lo stesso volto per lo stesso nome. */
export function voltoGiocatore(codice: unknown, nome = '') {
  if (valido(codice)) return svg(leggi(codice))
  let h = 0x811c9dc5
  for (const c of nome || 'Quel Ramo') { h ^= c.codePointAt(0)!; h = Math.imul(h, 0x01000193) >>> 0 }
  return svg(aCaso(() => { h = (Math.imul(h ^ (h >>> 15), 0x2c1b3c6d) + 0x6d2b79f5) >>> 0; return h / 4294967296 }))
}
/** Come si chiama chi gioca nelle classifiche del gioco: il suo nome, o «Tu». Senza segni che romperebbero la pagina. */
export const chiSono = () => leggiNome().replace(/[<>&"]/g, '').trim() || 'Tu'
/** Se i tempi vanno in classifica da soli: null = mai scelto. */
export const inClassificaDaSolo = (): boolean | null => { const v = memoria.leggi(AUTOMATICA); return v === null ? null : v === 'si' }
export const scegliClassifica = (si: boolean) => memoria.scrivi(AUTOMATICA, si ? 'si' : 'no')

/** Volto e nome di chi gioca, o l'invito a farselo. Sta in presentazione e menu; si ridisegna da solo quando si salva. */
const dentroMio = () => haGiocatore() ? `${voltoGiocatore(codiceVolto())}<span>${chiSono() === 'Tu' ? 'Il tuo pilota' : chiSono()}</span>` : `${voltoGiocatore('3010000021100000')}<span>Crea il tuo pilota</span>`
export const bottoneMio = (classe = '') => `<button class="mio ${classe}" data-mio aria-label="${haGiocatore() ? 'Modifica il tuo pilota' : 'Crea il tuo pilota'}">${dentroMio()}</button>`
const ridisegna = () => document.querySelectorAll<HTMLElement>('[data-mio]').forEach((b) => { b.innerHTML = dentroMio(); b.setAttribute('aria-label', haGiocatore() ? 'Modifica il tuo pilota' : 'Crea il tuo pilota') })

// ---------------------------------------------------------------- la schermata
const SCHEDE: [string, [Parte, string][]][] = [
  ['Capelli', [['tinta', 'Colore'], ['capelli', 'Taglio']]],
  ['Viso', [['pelle', 'Pelle'], ['viso', 'Forma']]],
  ['Occhi', [['iride', 'Colore'], ['occhi', 'Forma']]],
  ['Ciglia', [['ciglia', 'Sopracciglia']]],
  ['Naso', [['naso', 'Naso']]],
  ['Bocca', [['bocca', 'Bocca']]],
  ['Barba', [['barba', 'Barba']]],
  ['Segni', [['segni', 'Sulla pelle'], ['gioie', 'Orecchini e altro']]],
  ['Occhiali', [['occhiali', 'Occhiali']]],
  ['Cappello', [['cappello', 'In testa']]],
  ['Tuta', [['tuta', 'Tuta'], ['fondo', 'Sfondo']]],
]
const pallino: Partial<Record<Parte, (i: number) => string>> = { pelle: (i) => PELLE[i][0], tinta: (i) => TINTE[i][0], iride: (i) => IRIDI[i][0], tuta: (i) => `linear-gradient(90deg, ${TUTE[i][0]} 72%, ${TUTE[i][2]} 0)`, fondo: (i) => FONDI[i][0] }
/** Nelle miniature si toglie quello che coprirebbe la scelta: il cappello sui capelli, gli occhiali sugli occhi. */
const scopre = (k: Parte): Partial<Volto> => k === 'capelli' ? { cappello: 0 } : k === 'occhi' || k === 'ciglia' || k === 'naso' ? { occhiali: 0, ...(k === 'ciglia' ? { cappello: 0 } : {}) } : k === 'viso' ? { barba: 0 } : {}

/** Apre la schermata dentro `dove`. `poi` parte quando si chiude; con `prima` è l'invito prima di correre. */
export function apriGiocatore(dove: HTMLElement, o: { prima?: boolean; classifica?: boolean; poi?: (salvato: boolean) => void } = {}) {
  const fuoco = document.activeElement as HTMLElement | null, el = document.createElement('div')
  let v = haGiocatore() ? leggi(codiceVolto()) : aCaso(), scheda = 0
  el.className = 'crea'
  // chi ha già un pilota può anche portarlo altrove
  const schede: typeof SCHEDE = haGiocatore() ? [...SCHEDE, ['Altrove', []]] : SCHEDE
  el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Il tuo pilota')
  el.innerHTML = `<div class="crea-foglio">
    <div class="crea-ritratto"><div class="crea-volto"></div><button class="crea-caso">A caso</button></div>
    <form class="crea-scelte">
      <div class="crea-testa"><h2>Il tuo pilota</h2><button type="button" class="chiudi" aria-label="Chiudi">✕</button></div>
      <label class="crea-nome">Nome<input type="text" maxlength="${NOME_MAX}" autocomplete="nickname" enterkeyhint="done" spellcheck="false" placeholder="Come ti chiamano?"></label>
      <div class="crea-schede" role="tablist">${schede.map(([n], i) => `<button type="button" role="tab" data-scheda-v="${i}">${n}</button>`).join('')}</div>
      <div class="crea-pezzi" role="tabpanel"></div>
      ${o.classifica ? `<button type="button" class="crea-online" role="switch" aria-checked="${!!inClassificaDaSolo()}"><span>Entra in classifica da solo<small>A ogni arrivo si vedranno online nome, volto, tempo, auto e meteo.</small></span><i></i></button><p class="crea-manca" role="alert"></p>` : ''}
      <div class="crea-fine">${o.prima ? '<button type="button" class="crea-dopo">Più tardi</button>' : ''}<button class="crea-salva">${o.prima ? 'Salva e corri' : 'Salva'}</button></div>
    </form></div>`
  const q = <T extends HTMLElement = HTMLElement>(s: string) => el.querySelector<T>(s)!
  const input = q<HTMLInputElement>('input'), volto = q('.crea-volto'), pezzi = q('.crea-pezzi'), online = el.querySelector<HTMLElement>('.crea-online'), manca = el.querySelector<HTMLElement>('.crea-manca')
  input.value = leggiNome()
  const ritratto = (salta = true) => {
    volto.innerHTML = svg(v); el.style.setProperty('--fondo', FONDI[v.fondo][0])
    if (salta) { volto.classList.remove('salta'); void volto.offsetWidth; volto.classList.add('salta') }
  }
  // ogni pezzo si vede già addosso al proprio volto; i colori sono tinte piene. Le miniature si costruiscono una volta per scheda
  // e poi si ritoccano sul posto: chi sta scorrendo non perde il punto
  const mini = (k: Parte, i: number) => svg({ ...v, [k]: i, ...scopre(k) })
  const riempi = () => {
    pezzi.innerHTML = !schede[scheda][1].length ? '<div class="crea-porta"><b>Giochi anche su un altro apparecchio?</b><p>Mandati un link: aprendolo di là ritrovi il pilota, le vittorie, i record e il posto in classifica. Vale com’è adesso, dopo i due apparecchi vanno ognuno per conto suo.</p><p>Tienilo per te: chi lo apre corre al posto tuo.</p><button type="button">Crea il link</button></div>' : schede[scheda][1].map(([k, titolo]) => `<fieldset><legend>${titolo}</legend><div class="${pallino[k] ? 'tinte' : `volti ${k === 'tuta' ? '' : 'primo-piano'}`}">${NOMI[k].map((n, i) =>
      `<button type="button" data-k="${k}" data-i="${i}" aria-pressed="${v[k] === i}" aria-label="${titolo}: ${n}" title="${n}"${pallino[k] ? ` style="--t:${pallino[k]!(i)}"` : ''}>${pallino[k] ? '' : mini(k, i)}</button>`).join('')}</div></fieldset>`).join('')
    pezzi.scrollTop = 0
    el.querySelectorAll<HTMLElement>('[role=tab]').forEach((b, i) => { b.setAttribute('aria-selected', String(i === scheda)); if (i === scheda) { const f = b.parentElement!; f.scrollLeft = b.offsetLeft - f.offsetLeft - (f.clientWidth - b.offsetWidth) / 2 } })
  }
  const ritocca = (cambiata: Parte) => pezzi.querySelectorAll<HTMLElement>('[data-k]').forEach((b) => {
    const k = b.dataset.k as Parte, i = Number(b.dataset.i)
    b.setAttribute('aria-pressed', String(v[k] === i))
    if (!pallino[k] && k !== cambiata) b.innerHTML = mini(k, i)
  })
  pezzi.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-k]')
    if (!b) return
    const k = b.dataset.k as Parte
    v = { ...v, [k]: Number(b.dataset.i) }
    // un taglio nuovo si deve vedere: via il cappello che lo copre. Lo stesso per gli occhi sotto occhiali scuri
    if (k === 'capelli' && CAPPELLI[v.cappello][2]) v.cappello = 0
    if ((k === 'occhi' || k === 'iride') && v.occhiali > 3) v.occhiali = 0
    ritratto(); ritocca(k)
  })
  el.querySelectorAll<HTMLElement>('[role=tab]').forEach((b) => b.addEventListener('click', () => { scheda = Number(b.dataset.schedaV); riempi() }))
  q('.crea-caso').addEventListener('click', () => { v = aCaso(); ritratto(); riempi() })
  online?.addEventListener('click', () => { online.setAttribute('aria-checked', String(online.getAttribute('aria-checked') !== 'true')); manca!.textContent = '' })
  pezzi.addEventListener('click', async (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('.crea-porta button')
    if (b) mostraEsito(b, await condividi({ titolo: 'Il mio pilota di Quel Ramo', testo: 'Il mio pilota, da aprire sull’altro apparecchio:', url: await linkProfilo() }))
  })
  const chiudi = (salvato = false) => { el.remove(); removeEventListener('keydown', tasti, true); fuoco?.focus(); o.poi?.(salvato) }
  q('.chiudi').addEventListener('click', () => chiudi())
  el.querySelector('.crea-dopo')?.addEventListener('click', () => chiudi())
  q('form').addEventListener('submit', (e) => {
    e.preventDefault()
    const nome = pulisciNome(input.value).replace(/[<>]/g, ''), si = online?.getAttribute('aria-checked') === 'true'
    if (si && [...nome].length < 2) { manca!.textContent = 'Per la classifica serve un nome di almeno 2 lettere.'; input.focus(); return }
    memoria.scrivi(CHIAVE, codifica(v)); scriviNome(nome)
    if (online && (si || inClassificaDaSolo() !== null)) scegliClassifica(si)
    ridisegna(); chiudi(true)
  })
  // i tasti del gioco non devono scattare qui sotto; Esc chiude, Tab resta dentro
  const tasti = (e: KeyboardEvent) => {
    e.stopPropagation()
    if (e.key === 'Escape') chiudi()
    if (e.key !== 'Tab') return
    const f = [...el.querySelectorAll<HTMLElement>('button, input')], i = f.indexOf(document.activeElement as HTMLElement)
    if (e.shiftKey ? i <= 0 : i === f.length - 1) { e.preventDefault(); f[e.shiftKey ? f.length - 1 : 0].focus() }
  }
  addEventListener('keydown', tasti, true)
  ritratto(false); riempi()
  dove.appendChild(el)
  q('.crea-salva').focus({ preventScroll: true })
}

/** Si è aperto il link di un profilo: si chiede prima di metterlo al posto di quello che c'è qui. */
export async function arrivaProfilo(dove: HTMLElement, codice: string) {
  const p = await leggiProfilo(codice), el = document.createElement('div'), nome = pulisciNome(p?.['giro.nome'] ?? '').replace(/[<>&"]/g, '')
  const gare = p ? Object.entries(p).filter(([k, n]) => /^giro\.vittorie\./.test(k) && Number(n) > 0).length : 0
  el.className = 'impostazioni arriva-profilo'
  el.innerHTML = `<div class="foglio" role="dialog" aria-modal="true" aria-label="Il tuo pilota">${p ? `<div class="arriva-chi">${voltoGiocatore(p[CHIAVE], nome)}<div><b>${nome || 'Il tuo pilota'}</b><p>${gare === 1 ? 'Una gara o coppa vinta' : `${gare} gare e coppe vinte`}</p></div></div>
    <p>Vuoi correre qui con questo pilota? Prende il posto dei progressi salvati su questo apparecchio.</p>
    <button class="fatto">Sì, portalo qui</button><button class="voce no">No, lascia tutto com’è</button>`
    : '<p>Questo link non è completo. Rifallo dall’altro apparecchio e copialo per intero.</p><button class="fatto no">Ho capito</button>'}</div>`
  el.querySelector('.no')!.addEventListener('click', () => el.remove())
  if (p) el.querySelector('.fatto')!.addEventListener('click', () => { applicaProfilo(p); location.reload() })
  dove.appendChild(el)
  el.querySelector<HTMLElement>('button')!.focus()
}
