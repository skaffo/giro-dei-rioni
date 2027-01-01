// Il giocatore: il volto che ci si disegna, il nome e se i tempi vanno in classifica da soli. Il disegno è lo stesso dei piloti
// del computer (rivali.ts). Il volto è un codice, un carattere per scelta: resta nel browser (`giro.giocatore`) e
// va in rete solo insieme ai tempi mandati alla classifica.

import { menoMovimento } from './impostazioni'
import { AUTO, COLORI_AUTO, NOMI_COLORI, type Forma } from './auto'
import { autoAperte, autoScelta, inCarriera } from './carriera'
import { memoria } from './memoria'
import { lenti, p, SCURO, t, testa } from './rivali'
import { prenotaNome } from './classifica'
import { nomePulito, SCONVENIENTE } from './nomi'
import { leggiNome, NOME_MAX, pulisciNome, scriviNome } from './sfida'
import { applicaProfilo, leggiProfilo, linkProfilo } from './trasferisci'
import { controllaProtetto, protetto, proteggi, recupera, recuperoPossibile } from './recupero'
import { iscritto } from './classifica'

type Tinta = [string, string, string]
const PELLE: Tinta[] = [['#fbdcc6', '#e8b99b', 'Molto chiara'], ['#f6cdb4', '#e2a78a', 'Rosata'], ['#f3c7a2', '#dba47c', 'Chiara'], ['#dca177', '#bd7f55', 'Ambrata'], ['#c68c5c', '#a56f42', 'Olivastra'], ['#a56a42', '#84502d', 'Bruna'], ['#7d4a2d', '#5f351d', 'Scura'], ['#573321', '#3f2214', 'Molto scura']]
const TINTE: Tinta[] = [['#2a2428', '#171317', 'Neri'], ['#5a3a26', '#3f2718', 'Castani'], ['#8c5a32', '#6b4122', 'Nocciola'], ['#e0b04a', '#bd8a2c', 'Biondi'], ['#f3dfa8', '#d8bd78', 'Platino'], ['#b5431a', '#8f2f12', 'Rossi'], ['#d5d9e0', '#aeb4bf', 'Grigi'], ['#2f7fd6', '#1f5ba0', 'Blu'], ['#1f9d6b', '#14724c', 'Verdi'], ['#e23a6e', '#ad2450', 'Fucsia']]
const FONDI: [string, string][] = [['#e6002e', 'Rosso'], ['#ff7a00', 'Arancio'], ['#ffc400', 'Giallo'], ['#1fa34a', 'Verde'], ['#12a5c9', 'Azzurro'], ['#1f4fc4', 'Blu'], ['#7a35c9', 'Viola'], ['#d9dde3', 'Grigio chiaro'], ['#1b49a0', 'Bluceleste'], ['#5cb8ea', 'Celeste'], ['#f27ba5', 'Rosa'], ['#10b39a', 'Verde acqua'], ['#2b2f3a', 'Notte']]
/** Lo sfondo a strisce blu e celesti, i colori di Lecco. */
const BLUCELESTE = 8, STRISCE = [0, 40, 80].map((x) => p(`M${x} 0H${x + 20}V100H${x}Z`, '#5cb8ea')).join('') + p('M100 0V100H0Z', 'rgba(0,0,0,0.12)')
const IRIDI: [string, string][] = [['#1b1a20', 'Neri'], ['#6b4122', 'Marroni'], ['#a8752c', 'Nocciola'], ['#2c7a4b', 'Verdi'], ['#2b78c2', 'Azzurri'], ['#7f8b99', 'Grigi']]
/** La tuta: petto in luce e in ombra, bretelle in luce e in ombra. */
const TUTE: [string, string, string, string, string][] = [['#23262e', '#15171c', '#fff', '#d5d9df', 'Nera'], ['#c4122f', '#980c23', '#fff', '#d5d9df', 'Rossa'], ['#1f4fa8', '#163a7e', '#fff', '#d5d9df', 'Blu'], ['#f2f4f7', '#cdd3db', '#e6002e', '#b00024', 'Bianca'], ['#1d7a45', '#135a31', '#ffd23a', '#dcae17', 'Verde'], ['#f5b80a', '#cf9800', '#23262e', '#15171c', 'Gialla'], ['#e8641a', '#bb4b0d', '#23262e', '#15171c', 'Arancio'], ['#5c2d91', '#43206b', '#7fe0d4', '#55b8ac', 'Viola'], ['#1b49a0', '#143779', '#5cb8ea', '#429ccf', 'Bluceleste'], ['#5cb8ea', '#429ccf', '#1b49a0', '#143779', 'Celeste'], ['#ef7fa8', '#cf5f89', '#fff', '#d5d9df', 'Rosa'], ['#7a8290', '#5e6572', '#ffd23a', '#dcae17', 'Grigia'], ['#6b4a2f', '#4f3520', '#f0d58a', '#d2b25f', 'Marrone'], ['#5b6b3a', '#434f29', '#e8dcc0', '#c9bb98', 'Verde bosco'], ['#7b1734', '#5b0f25', '#f3dfa8', '#d8bd78', 'Bordeaux'], ['#12a08c', '#0c7a6a', '#fff', '#d5d9df', 'Verde acqua']]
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
  // i classici. Con questi sono trentasei, quanti ne stanno in un carattere del codice
  { nome: 'Classico con riga', sopra: (a, b) => p('M28 44Q23 21 36 15Q56 7 69 16Q77 25 72 44Q71 34 67 29Q49 31 37 20Q32 29 31 34Z', a) + p('M50 11Q62 11 69 16Q77 25 72 44Q71 34 67 29Q58 30 50 27.500Z', b) + t('M37 20Q40 15 45 12.500', b, 1.3) },
  { nome: 'All’indietro', sopra: (a, b) => p('M27 43Q23 12 50 10Q77 12 73 43Q72 30 66 24Q50 17 34 24Q28 30 27 43Z', a) + p('M50 10Q77 12 73 43Q72 30 66 24Q58 20.500 50 20.500Z', b) + t('M36 22Q38 15 44 12M43 20.500Q45 15 49 11.500', b, 1.2) + t('M57 20.500Q56 15 53 11.500M64 22Q62 15 57 12', a, 1.2) },
  { nome: 'A spazzola', alto: true, sopra: (a, b) => rasati(a, '', 0.7) + p('M31 30L30 12Q50 5 70 12L69 30Q60 24.500 50 24.500Q40 24.500 31 30Z', a) + p('M50 8Q61 8 70 12L69 30Q60 24.500 50 24.500Z', b) },
  { nome: 'Corti con frangetta', sopra: (a, b) => p('M27 45Q21 12 50 11Q79 12 73 45L70 33Q50 36 30 33Z', a) + p('M50 11Q79 12 73 45L70 33Q60 34.500 50 34.500Z', b) },
  { nome: 'Riga in mezzo', sopra: (a, b) => p('M27 48Q21 14 50 11V19Q43 28 31 34Q29 40 27 48Z', a) + p('M73 48Q79 14 50 11V19Q57 28 69 34Q71 40 73 48Z', b) },
  { nome: 'Lisci alle spalle', dietro: (a, b) => p('M22 80Q15 11 50 10V80Z', a) + p('M78 80Q85 11 50 10V80Z', b), sopra: (a, b) => p('M27 52Q23 13 42 12Q38 28 30 36Z', a) + p('M42 12Q80 8 73 52L70 38Q52 32 42 12Z', b) },
  { nome: 'Mezzi raccolti', dietro: (a, b) => p('M21 92Q18 14 50 12V92Z', a) + p('M79 92Q82 14 50 12V92Z', b) + tondo(50, 8, 6.5, a) + tondo(53, 8.500, 4.5, b), sopra: tirati },
  { nome: 'Raccolti bassi', dietro: (a, b) => tondo(29, 66, 8, a) + tondo(71, 66, 8, b) + p('M29 58H71V74H29Z', a) + p('M50 58H71V74H50Z', b), sopra: riga },
  { nome: 'Corti mossi', sopra: (a, b) => p('M26 45Q20 27 29 19Q31 9 42 12Q50 5 58 11Q70 8 72 19Q80 28 74 45Q72 35 67 30Q61 33 57 27Q51 33 45 27Q39 33 34 28Q28 34 26 45Z', a) + p('M50 8Q54 8 58 11Q70 8 72 19Q80 28 74 45Q72 35 67 30Q61 33 57 27Q53 31 50 30.500Z', b) },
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
  ['A specchio', () => p('M30 41H48Q48 53 40 54Q31 53 30 41Z', '#5fb3d9', 'stroke="#c9ced6" stroke-width="1.400"') + p('M70 41H52Q52 53 60 54Q69 53 70 41Z', '#3d8fc0', 'stroke="#aeb4bf" stroke-width="1.400"') + t('M48 42H52M30 41L25 42M70 41L75 42', '#c9ced6', 1.4) + t('M33 44L38 49M55 44L60 49', 'rgba(255,255,255,0.6)', 1.2)],
  ['Rettangolari', () => p('M31 41H48V50H31Z', 'rgba(255,255,255,0.18)', 'stroke="#23262e" stroke-width="2.200"') + p('M52 41H69V50H52Z', 'rgba(255,255,255,0.18)', 'stroke="#23262e" stroke-width="2.200"') + t('M48 44H52M31 43L26 42M69 43L74 42', '#23262e', 2.200)],
  ['Da sci', () => t('M23 45H77', '#23262e', 3.400) + p('M28 38Q50 34 72 38L71 53Q61 55 54 51Q50 49 46 51Q39 55 29 53Z', '#f1f3f6') + p('M31 40.500Q50 37 69 40.500L68 50.500Q61 52 55 48.500Q50 46 45 48.500Q39 52 32 50.500Z', '#c05bd1') + p('M31 40.500Q50 37 69 40.500L68.500 44Q50 41 31.500 44Z', '#f28a3c')],
  ['A mezza luna', () => p('M32 49H47Q47 55 39.500 55Q32 55 32 49Z', 'rgba(255,255,255,0.2)', 'stroke="#a07a32" stroke-width="1.800"') + p('M53 49H68Q68 55 60.500 55Q53 55 53 49Z', 'rgba(255,255,255,0.2)', 'stroke="#a07a32" stroke-width="1.800"') + t('M47 50Q50 48 53 50M32 49.500L27 44M68 49.500L73 44', '#a07a32', 1.600)],
  ['Monocolo', () => `<circle cx="60" cy="46" r="7" fill="rgba(255,255,255,0.18)" stroke="#d9b24a" stroke-width="1.800"/>` + t('M66 50Q73 62 70 76', '#d9b24a', 0.9)],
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
  ['Guance blucelesti', () => p('M30.500 54H41V57.500H31.200Z', BLU[0]) + p('M31.200 57.500H41V61H32.300Z', CEL[0]) + p('M69.500 54H59V57.500H68.800Z', BLU[1]) + p('M68.800 57.500H59V61H67.700Z', CEL[1])],
  ['Stellina', () => p('M64 52L65.200 55.300L68.700 55.400L65.900 57.500L66.900 60.900L64 58.900L61.100 60.900L62.100 57.500L59.300 55.400L62.800 55.300Z', '#f2c14e', 'stroke="#a87b12" stroke-width="0.600"')],
  ['Bandiera a scacchi', () => [0, 1, 2].flatMap((i) => [0, 1].map((j) => p(`M${30 + i * 3.600} ${54 + j * 3.200}h3.600v3.200h-3.600Z`, (i + j) % 2 ? '#f4f4f0' : '#17151a'))).join('')],
  ['Brillantini', () => [[31, 48, '#f2d272'], [34, 51, '#e8ecf0'], [30.500, 53, '#f2d272'], [69, 48, '#e8ecf0'], [66, 51, '#f2d272'], [69.500, 53, '#e8ecf0'], [33, 55.500, '#e8ecf0'], [67, 55.500, '#f2d272']].map(([x, y, c]) => tondo(x as number, y as number, 0.8, c as string)).join('')],
  ['Cuoricino', () => p('M64 60Q60 56.500 61 54.500Q62.500 52.500 64 54.300Q65.500 52.500 67 54.500Q68 56.500 64 60Z', '#e0284a')],
]
const GIOIE: [string, () => string][] = [
  ['Niente', () => ''],
  ['Orecchini', () => tondo(28, 57, 1.9, '#f2d272') + tondo(72, 57, 1.9, '#d9b24a')],
  ['Cerchi', () => [28, 72].map((x) => `<circle cx="${x}" cy="61" r="4.600" fill="none" stroke="#e0b04a" stroke-width="1.700"/>`).join('')],
  ['Un orecchino', () => `<circle cx="72" cy="58.500" r="2.800" fill="none" stroke="#d5d9e0" stroke-width="1.600"/>`],
  ['Al naso', () => `<path d="M48 59.500A2.600 2.600 0 1 0 52.500 59.500" fill="none" stroke="#e8ecf0" stroke-width="1.500"/>`],
  ['Al sopracciglio', () => tondo(65, 35.5, 1.4, '#eef1f4') + tondo(66.5, 40, 1.4, '#cfd5dd')],
  ['Catenina', () => t('M38 78Q50 96 62 78', '#e0b04a', 1.8) + tondo(50, 88, 2.8, '#f2d272')],
  ['Auricolare da gara', () => p('M71 46H76V53H71Z', '#23262e') + t('M73 53Q72 63 60 66', '#23262e', 1.4) + tondo(59, 66, 1.7, '#23262e')],
  ['Perle', () => tondo(28, 57, 2.300, '#f6f3ea') + tondo(27.300, 56.300, 0.7, '#fff') + tondo(72, 57, 2.300, '#dedad0') + tondo(71.300, 56.300, 0.7, '#fff')],
  ['Pendenti', () => t('M28 56V60M72 56V60', '#e0b04a', 0.9) + p('M28 59.500L30 63L28 66.500L26 63Z', '#4aa3d9') + p('M72 59.500L74 63L72 66.500L70 63Z', '#2f86bd')],
  ['Anellino al labbro', () => `<circle cx="55.500" cy="69.500" r="1.900" fill="none" stroke="#e8ecf0" stroke-width="1.200"/>`],
]
// il tifo: i colori della squadra della città, blu e celeste, mai lo stemma (è della società)
const BLU = ['#1b49a0', '#143779'], CEL = ['#5cb8ea', '#429ccf']
/** Una stoffa a bande blu e celesti fra due curve (su e giù danno la y per ogni x); a destra di 50 è in ombra. */
const aBande = (x0: number, x1: number, larga: number, su: (x: number) => number, giu: (x: number) => number) => {
  let s = ''
  for (let x = x0, k = 0; x < x1 - 0.01; x += larga, k++) { const b = Math.min(x1, x + larga), m = (x + b) / 2, o = m > 50 ? 1 : 0, c = (k % 2 ? CEL : BLU)[o]; s += `<path d="M${x} ${su(x).toFixed(1)}L${m} ${su(m).toFixed(1)}L${b + 0.15} ${su(b).toFixed(1)}V${giu(b).toFixed(1)}L${m} ${giu(m).toFixed(1)}L${x} ${giu(x).toFixed(1)}Z" fill="${c}"/>` }
  return s
}
const arco = (alto: number, basso: number, mezzo: number) => (x: number) => alto + (basso - alto) * (1 - ((x - 50) / mezzo) ** 2)
/** Un capo della sciarpa che pende: bande orizzontali e la frangia in fondo. */
const capo = (x: number, y: number, l: number, o: number) => { let s = ''; for (let k = 0; y + k * 4 < y + l; k++) s += p(`M${x} ${y + k * 4}H${x + 10}V${y + k * 4 + 4.1}H${x}Z`, (k % 2 ? CEL : BLU)[o]); return s + t([1, 3, 5, 7, 9].map((d) => `M${x + d} ${y + l}V${y + l + 3}`).join(''), '#f2f4f7', 1) }
const giroCollo = () => aBande(33, 67, 4.25, arco(70, 77, 17), arco(79, 89, 17))
const due = (sinistra: string, c: string, d: string) => p(sinistra, c) + specchia(p(sinistra, d))
const COLLO: [string, () => string][] = [
  ['Niente', () => ''],
  ['Sciarpa bluceleste', () => p('M52.500 84H65.500V96H52.500Z', '#f2f4f7') + capo(54, 84, 12, 1) + t('M33 79.500Q50 99 67 79.500', 'rgba(8,20,50,0.45)', 2.5) + giroCollo() + t('M33 79Q50 99 67 79M33 70Q50 84 67 70', '#f2f4f7', 1.3)],
  ['Sciarpa aperta', () => t('M33 71L43 78L41 100M67 71L57 78L59 100M33 71L29 80L27 100M67 71L71 80L73 100', '#f2f4f7', 2.4) + p('M33 71L43 78L41 100H27L29 80Z', BLU[0]) + p('M67 71L57 78L59 100H73L71 80Z', BLU[1]) + p('M30.500 79L43 82L42.700 86L29.500 83.500ZM28.700 88H42.200L41.800 92.500H28.100Z', CEL[0]) + p('M69.500 79L57 82L57.300 86L70.500 83.500ZM71.300 88H57.800L58.200 92.500H71.900Z', CEL[1])],
  ['Bandiera sulle spalle', () => due('M40 75L50 87L46 91L27 100H4Q6 84 24 79Z', '#f2f4f7', '#cdd3db') + due('M39 76L48 87.500L36 91.500Q20 92 8.500 95Q12 84 25 80Z', BLU[0], BLU[1]) + due('M36 91.500L45 89.500L26 100H5.500L8.500 95Q20 92 36 91.500Z', CEL[0], CEL[1]) + tondo(50, 89, 2.6, '#f2f4f7')],
  ['Foulard rosso', () => p('M35 72Q50 86 65 72L63 82L50 93L37 82Z', '#d5122e') + p('M50 79.500Q58 79 65 72L63 82L50 93Z', '#a50c22')],
  ['Medaglia', () => t('M39 77L50 93L61 77', BLU[0], 2.6) + tondo(50, 94, 5, '#e6b93f') + p('M50 89A5 5 0 0 1 50 99Z', '#c2932a')],
  ['Cravatta', () => due('M39 75L47 86L43 89L35 78Z', '#fff', '#d5d9df') + p('M47 85.500H53L52 89.500L55 100H45L48 89.500Z', '#c4122f') + p('M50 85.500H53L52 89.500L55 100H50Z', '#980c23') + t('M46.500 94L53.500 91M46 98L54 95', 'rgba(255,255,255,0.35)', 1)],
  ['Collana di perle', () => [[37.0, 77.0], [39.2, 79.8], [41.3, 82.0], [43.5, 83.8], [45.7, 85.0], [47.8, 85.7], [50.0, 86.0], [52.2, 85.8], [54.3, 85.0], [56.5, 83.8], [58.7, 82.0], [60.8, 79.8], [63.0, 77.0]].map(([x, y]) => tondo(x, y, 1.6, x > 50 ? '#dedad0' : '#f6f3ea') + tondo(x - 0.5, y - 0.5, 0.5, '#fff')).join('')],
  ['Sciarpa di lana', () => p('M33 70Q50 84 67 70L67 79Q50 93 33 79Z', '#b3262e') + p('M50 77Q60 77 67 70L67 79Q60 86 50 86Z', '#8e1c24') + t('M33 74.500Q50 88 67 74.500', '#efe6d2', 1.6) + p('M55 83H64L63 100H54Z', '#b3262e') + p('M59.500 83H64L63 100H58.500Z', '#8e1c24') + t('M54.500 89H63.600M54.300 94H63.300', '#efe6d2', 1.8)],
  ['Pass della gara', () => t('M38 77L47 92M62 77L53 92', '#e6002e', 1.6) + p('M43.500 91H56.500V100H43.500Z', '#f2f4f7') + p('M43.500 91H56.500V94H43.500Z', '#23262e') + p('M46 96H54V97.500H46Z', '#aeb4bf')],
  ['Fischietto', () => t('M38 77Q44 89 48 93M62 77Q56 89 52 93', '#1f4fa8', 1.2) + p('M45 92H54V96H45Z', '#c9ced6') + tondo(53, 96, 2.4, '#aeb4bf') + p('M45 92H48V94H45Z', '#6b7280')],
]
/** I vestiti: a e b sono la stoffa in luce e in ombra, c e d il secondo colore. Le spalle vanno da (40,76) a (6,100). */
const ABITI: [string, ((a: string, b: string, c: string, d: string) => string) | null][] = [
  ['Tuta con bretelle', null],
  ['Tuta da gara', (_a, b, c, d) => due('M40 76C24 78 13 82 8 93L22 88L38 81Z', c, d) + due('M38 73L50 88V96L33 78Z', c, d) + t('M50 96V100', b, 2) + due('M20 92H31V96H19Z', c, d)],
  ['Maglia a strisce', (_a, _b, c, d) => due('M10 90L16 84V100H10Z', c, d) + due('M22 80.700L28 78.400V100H22Z', c, d) + due('M34 77L39 77.500V79L44 84V100H34Z', c, d) + t('M38 77L50 87.500L62 77', c, 2.4)],
  ['Maglietta', (_a, b, c) => t('M38 76Q50 93 62 76', c, 3) + t('M21 90L24 100M79 90L76 100', b, 1.6)],
  ['Dolcevita', (a, b) => p('M37 68H63V80Q50 89 37 80Z', a) + p('M50 68H63V80Q56 85 50 85.500Z', b) + t('M42 72V80M46 72V82', b, 1) + t('M37.500 74Q50 81 62.500 74', b, 1.2)],
  ['Felpa', (a, b, c) => p('M39 67Q24 69 24 84Q32 95 50 96Q40 86 39 78Z', b) + p('M61 67Q76 69 76 84Q68 95 50 96Q60 86 61 78Z', b) + p('M39 69Q28 71 27 83Q34 91 46 93Q39 85 39 78Z', a) + t('M43 90V98M57 90V98', c, 2)],
  ['Camicia a quadri', (_a, b, c, d) => `<g opacity="0.550">${t('M16 85V100M27 80V100M38 79V100M62 79V100M73 80V100M84 85V100', c, 2) + t('M17 84.500H40M10 91H90M7.500 98H92.500M60 84.500H83', c, 2)}</g>` + due('M39 74L50 88L42 95L33 78Z', c, d) + t('M50 90V100', b, 1.4)],
  ['Giubbotto', (_a, b, _c, d) => p('M41 79L50 87L59 79L57 100H43Z', '#f2f4f7') + p('M50 87L59 79L57 100H50Z', '#cdd3db') + due('M38 73L28 80L33 91L44 100H45L42 82Z', b, b) + t('M36 84L44 99', d, 1.2) + t('M57 100L66 86', '#c9ced6', 1.4) + tondo(35, 88, 1.1, '#c9ced6')],
  ['Piumino', (_a, b, c, d) => t('M17 84.500Q50 95 83 84.500M10 91Q50 103 90 91', b, 1.8) + due('M36 71Q42 80 50 81V92Q42 91 35 83Z', c, d) + t('M50 92V100', d, 2)],
  ['Elegante', (_a, b, c, d) => p('M38 75L50 87L62 75L57 100H43Z', '#fff') + p('M50 87L62 75L57 100H50Z', '#d5d9df') + p('M47 88H53L51.800 92L54 100H46L48.200 92Z', c) + p('M50 88H53L51.800 92L54 100H50Z', d) + due('M38 74L29 80L35 89L46 100H43Z', b, b)],
  ['Col papillon', (_a, b, c, d) => p('M38 75L50 87L62 75L58 100H42Z', '#fff') + p('M50 87L62 75L58 100H50Z', '#d5d9df') + due('M38 74L29 80L36 90L44 100H42Z', b, b) + due('M50 90L40 85.500V95Z', c, d) + tondo(50, 90, 2, d) + tondo(50, 97.5, 0.9, '#23262e')],
  ['Alta visibilità', (_a, _b, c) => due('M24 80L31 78V100H24Z', '#f0f3f6', '#cfd5dd') + p('M8.500 94H91.500L92.500 98H7.500Z', '#f0f3f6') + p('M50 94H91.500L92.500 98H50Z', '#cfd5dd') + t('M39 77L50 87.500V100M61 77L50 87.500', c, 1.8)],
  ['Maglia bluceleste', () => aBande(6, 94, 8, (x) => { const d = Math.abs(x - 50); return d < 10 ? 76 : 76 + ((d - 10) / 34) ** 2.2 * 22 }, () => 100) + p('M39 62H61V78L50 87L39 78Z', 'rgba(0,0,0,0)') + t('M38 77L50 88L62 77', '#f2f4f7', 2.4)],
  ['Salopette', (_a, _b, c, d) => due('M22 81L29 78.300L36 88H50V100H26Z', c, d) + tondo(35, 90.5, 1.7, '#e0b04a') + tondo(65, 90.5, 1.7, '#c9962f')],
  // i nuovi, in fondo perché i codici dei volti già fatti restino quelli
  ['Polo', (_a, b, c, d) => due('M39 74L47 85L43 88L35 78Z', c, d) + t('M50 86V95', b, 1.4) + tondo(50, 89.500, 0.9, c) + tondo(50, 93, 0.9, c)],
  ['Camicia di jeans', () => due('M6 100C8 84 24 78 40 76L50 87V100Z', '#4f74aa', '#3b5b8a') + due('M39 74L48 86L43 90L34 78Z', '#5d83bb', '#46699b') + due('M19 87H30V94L24.500 96L19 94Z', '#46699b', '#34507d')
    + t('M19 87H30V94L24.500 96L19 94ZM19 89H30M81 87H70V94L75.500 96L81 94ZM81 89H70M50 87V100', '#d9a441', 0.7) + [90, 95].map((y) => tondo(50, y, 0.9, '#e8ecf0')).join('')],
  ['Maglione a trecce', (a, b) => p('M37 73Q50 85 63 73L64 78Q50 91 36 78Z', b) + t('M38 75.500Q50 87 62 75.500', a, 0.8)
    + [14, 25, 36].map((x) => t(`M${x} ${x < 20 ? 88 : 82}Q${x - 2.5} 86 ${x} 90Q${x + 2.5} 94 ${x} 98M${x} ${x < 20 ? 88 : 82}Q${x + 2.5} 86 ${x} 90Q${x - 2.5} 94 ${x} 98`, b, 1.3) + t(`M${100 - x} ${x < 20 ? 88 : 82}Q${102.500 - x} 86 ${100 - x} 90Q${97.500 - x} 94 ${100 - x} 98M${100 - x} ${x < 20 ? 88 : 82}Q${97.500 - x} 86 ${100 - x} 90Q${102.500 - x} 94 ${100 - x} 98`, 'rgba(0,0,0,0.25)', 1.3)).join('')],
  ['Gilet imbottito', (_a, _b, c, d) => due('M40 76C31 77 23 79 17 82L21 100H48V89Z', c, d) + t('M19 88H48M20.500 94.500H48M81 88H52M79.500 94.500H52', 'rgba(0,0,0,0.22)', 1) + t('M50 88V100', '#c9ced6', 1.3) + t('M48 89V100M52 89V100', 'rgba(0,0,0,0.3)', 0.8)],
  ['Cardigan', (_a, _b, c, d) => due('M40 76C28 77 18 80 12 86L9 100H45L46 88Z', c, d) + [90.500, 95.500].map((y) => tondo(43.500, y, 1.1, '#e8e2d2') + tondo(56.500, y, 1.1, '#cfc8b6')).join('') + t('M44 100L45.500 88M56 100L54.500 88', 'rgba(0,0,0,0.25)', 0.8)],
  ['Giacca di pelle', () => due('M6 100C8 84 24 78 40 76L47 92V100Z', '#2a2521', '#1a1613') + due('M40 76L33 81L40 88L47 92Z', '#3a332e', '#27221e') + t('M44 90L46.500 100', '#b8bec6', 1) + tondo(36, 84, 0.9, '#b8bec6') + tondo(64, 84, 0.9, '#8e949c')],
  ['Camicia a fiori', (a, b, c, d) => due('M39 74L48 86L43 90L34 78Z', a, b) + [[16, 90], [27, 84], [34, 95], [22, 97], [43, 93], [11, 97], [57, 94], [66, 85], [74, 95], [84, 90], [62, 99], [89, 97]].map(([x, y]) => [0, 72, 144, 216, 288].map((g) => tondo(x + Math.cos(g * Math.PI / 180) * 1.8, y + Math.sin(g * Math.PI / 180) * 1.8, 1.4, x > 50 ? d : c)).join('') + tondo(x, y, 1, '#ffd84d')).join('') + t('M50 88V100', b, 1.2)],
  ['Giacca a vento', (a, b, c, d) => due('M10 91Q30 85 50 87V94Q30 92 8.500 97Z', c, d) + p('M37 70Q50 77 63 70V78Q50 85 37 78Z', b) + t('M38 73Q50 80 62 73', a, 0.8) + t('M50 83V100', '#23262e', 1.4)],
  ['Tuta da meccanico', (_a, b, c, d) => due('M39 74L47 84L43 87L35 78Z', c, d) + p('M56 88H66V96H56Z', b) + t('M56 88H66', 'rgba(0,0,0,0.3)', 0.8) + t('M59 85.500V89', '#e6002e', 1) + p('M30 89H42V93H30Z', '#f2f4f7') + t('M50 87V100', b, 1.2) + [91, 96].map((y) => tondo(50, y, 0.9, '#c9ced6')).join('')],
  ['Maglia da ciclista', (_a, _b, c, d) => due('M9 93Q30 88 50 90V95.500Q30 94 8 98.500Z', c, d) + due('M14 86Q24 81 33 79L34 82Q25 84 15 89Z', c, d) + t('M50 86V100', '#f2f4f7', 1.3)],
  ['Maglione di Natale', (_a, _b, c, d) => due('M9 90Q30 85 50 87V95Q30 93 8 98Z', c, d) + t('M12 90L15 87.500L18 90L21 87L24 89.500L27 86.500L30 89L33 86.500L36 88.500L39 86.500L42 88L45 86.500L48 88M52 88L55 86.500L58 88L61 86.500L64 88.500L67 86.500L70 89L73 86.500L76 89.500L79 87L82 90L85 87.500L88 90', '#f4f4f0', 1.1)
    + [[20, 92], [35, 91], [65, 91], [80, 92]].map(([x, y]) => t(`M${x - 2} ${y}H${x + 2}M${x} ${y - 2}V${y + 2}M${x - 1.4} ${y - 1.4}L${x + 1.4} ${y + 1.4}M${x + 1.4} ${y - 1.4}L${x - 1.4} ${y + 1.4}`, '#f4f4f0', 0.8)).join('')],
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
  ['Col pompon', () => tondo(50, 6, 7, '#f2f4f7') + p('M50 -1A7 7 0 0 1 50 13Z', '#cdd3db') + aBande(27, 73, 5.75, arco(34, 10, 23), () => 34) + p('M25 30H75V40H25Z', BLU[0]) + p('M50 30H75V40H50Z', BLU[1]) + p('M25 33.500H50V36.500H25Z', CEL[0]) + p('M50 33.500H75V36.500H50Z', CEL[1]), true],
  ['Cappellino bluceleste', () => p('M27 31Q26 9 50 9Q74 9 73 31Z', BLU[0]) + p('M50 9Q74 9 73 31H50Z', BLU[1]) + p('M23 32Q50 20 77 32Q80 39 71 38Q50 30 29 38Q20 39 23 32Z', CEL[0]) + p('M50 26Q64 26 77 32Q80 39 71 38Q61 34 50 34Z', CEL[1]) + '<text x="50" y="23.5" text-anchor="middle" font-family="Barlow Condensed, sans-serif" font-weight="800" font-size="10" fill="#fff">1912</text>', true],
  ['Basco', () => p('M24 31Q21 12 52 10Q81 11 79 25Q70 31 50 30Q36 29 24 31Z', '#2b2f3a') + p('M52 10Q81 11 79 25Q70 31 52 30Z', '#1d2028') + t('M52 10V6.500', '#2b2f3a', 1.8), true],
  ['Borsalino', () => p('M31 29L33 11Q42 6 50 10Q58 6 67 11L69 29Z', '#4d433a') + p('M50 10Q58 6 67 11L69 29H50Z', '#3a322b') + p('M31 22.500H69L69.500 29H30.500Z', '#1d1a17') + p('M13 32Q50 21 87 32Q82 37 50 31Q18 37 13 32Z', '#4d433a') + p('M50 26Q75 26 87 32Q82 37 50 31Z', '#3a322b'), true],
  ['Da pescatore', () => p('M30 28L33 9Q50 5.500 67 9L70 28Z', '#cbbd93') + p('M50 7Q60 7 67 9L70 28H50Z', '#b3a47a') + p('M21 35L30 27H70L79 35Q50 29 21 35Z', '#bcad82') + t('M23 33Q50 27.500 77 33M31.500 24H68.500', '#95855a', 0.8), true],
  ['Elmetto da cantiere', () => p('M24 33Q24 9 50 8Q76 9 76 33Z', '#ffc400') + p('M50 8Q76 9 76 33H50Z', '#e3a900') + p('M46.500 8.300H53.500V33H46.500Z', '#ffd84d') + p('M17 34.500Q50 28 83 34.500Q81 38 50 33.500Q19 38 17 34.500Z', '#ffcd1f'), true],
  ['Di Babbo Natale', () => p('M26 33Q27 10 52 9Q69 9 80 21Q86 28 84 39Q79 25 71 23Q74 28 73 33Z', '#d5122e') + p('M52 9Q69 9 80 21Q86 28 84 39Q79 25 71 23Q66 20 52 20Z', '#a50c22') + p('M23 28Q50 22 77 28L77 37Q50 31 23 37Z', '#f4f4f0') + p('M50 25Q64 25 77 28L77 37Q64 33 50 33Z', '#d9d9d2') + tondo(84, 41, 5, '#f4f4f0'), true],
  ['Da cowboy', () => p('M32 28L34 10Q42 5 50 9Q58 5 66 10L68 28Z', '#8a5a2b') + p('M50 9Q58 5 66 10L68 28H50Z', '#6d4520') + p('M32 22H68L68.500 27H31.500Z', '#3b2615') + p('M7 23Q13 33 50 31Q87 33 93 23Q89 37 50 37Q11 37 7 23Z', '#7a4e24') + p('M50 31Q87 33 93 23Q89 37 50 37Z', '#5e3b1a'), true],
  ['Visiera', () => p('M27 28Q50 21 73 28L73 32Q50 25 27 32Z', '#23262e') + p('M24 32Q50 25 76 32Q80 40 70 39Q50 32 30 39Q20 40 24 32Z', '#f2f4f7') + p('M50 28.500Q64 28.500 76 32Q80 40 70 39Q60 35 50 35Z', '#cdd3db')],
  ['Cerchietto', () => t('M27 40Q25 13 50 13Q75 13 73 40', '#e6002e', 3.2) + t('M50 13Q75 13 73 40', '#b00024', 3.2)],
  ['Corna di renna', () => t('M27 40Q25 14 50 13Q75 14 73 40', '#5a3a26', 2.6) + t('M33 18L27 4M30.500 12L23 9.500M29 7.500L32 1.500', '#8c5a32', 2.4) + t('M67 18L73 4M69.500 12L77 9.500M71 7.500L68 1.500', '#6b4122', 2.4)],
]

// ---------------------------------------------------------------- il codice: una cifra per scelta, in quest'ordine
const PARTI = ['pelle', 'viso', 'occhi', 'iride', 'ciglia', 'naso', 'bocca', 'barba', 'capelli', 'tinta', 'cappello', 'occhiali', 'segni', 'gioie', 'tuta', 'fondo', 'abito', 'collo'] as const
type Parte = (typeof PARTI)[number]
/** I colori presi dalla tavolozza invece che dalle tinte pronte: 5 bit per canale, tre caratteri nel codice (0 = non c'è). */
const LIBERI = ['tinta', 'iride', 'tuta', 'tuta2', 'fondo'] as const
type Libero = (typeof LIBERI)[number]
type Volto = Record<Parte, number> & { liberi?: Partial<Record<Libero, number>> }
const daEsa = (c: string) => { const n = parseInt(c.slice(1), 16); return ((n >> 19) << 10 | ((n >> 11) & 31) << 5 | ((n >> 3) & 31)) + 1 }
const inEsa = (n: number, k = 1) => '#' + [10, 5, 0].map((s) => Math.round((((n - 1) >> s) & 31) / 31 * 255 * k).toString(16).padStart(2, '0')).join('')
const coloriDi = (v: Volto) => {
  const l = v.liberi ?? {}, u = TUTE[v.tuta]
  return {
    capelli: (l.tinta ? [inEsa(l.tinta), inEsa(l.tinta, 0.74)] : TINTE[v.tinta]) as readonly string[], iride: l.iride ? inEsa(l.iride) : IRIDI[v.iride][0], fondo: l.fondo ? inEsa(l.fondo) : FONDI[v.fondo][0],
    tuta: [...(l.tuta ? [inEsa(l.tuta), inEsa(l.tuta, 0.74)] : [u[0], u[1]]), ...(l.tuta2 ? [inEsa(l.tuta2), inEsa(l.tuta2, 0.82)] : [u[2], u[3]])] as [string, string, string, string],
  }
}
/** I nomi di ogni scelta, che dicono anche quante sono. */
const NOMI: Record<Parte, string[]> = {
  pelle: PELLE.map((x) => x[2]), viso: VISI.map((x) => x[0]), occhi: OCCHI.map((x) => x[0]), iride: IRIDI.map((x) => x[1]), ciglia: CIGLIA.map((x) => x[0]), naso: NASI.map((x) => x[0]), bocca: BOCCHE.map((x) => x[0]), barba: BARBE.map((x) => x.nome),
  capelli: CAPELLI.map((x) => x.nome), tinta: TINTE.map((x) => x[2]), cappello: CAPPELLI.map((x) => x[0]), occhiali: OCCHIALI.map((x) => x[0]), segni: SEGNI.map((x) => x[0]), gioie: GIOIE.map((x) => x[0]), tuta: TUTE.map((x) => x[4]), fondo: FONDI.map((x) => x[1]), abito: ABITI.map((x) => x[0]), collo: COLLO.map((x) => x[0]),
}
const codifica = (v: Volto) => PARTI.map((k) => v[k].toString(36)).join('') + (v.liberi && Object.values(v.liberi).some(Boolean) ? LIBERI.map((k) => (v.liberi![k] ?? 0).toString(36).padStart(3, '0')).join('') : '')
/** Un codice rovinato, o di una versione con più scelte, dà comunque un volto. */
const leggi = (c: string): Volto => {
  const v = Object.fromEntries(PARTI.map((k, i) => { const n = parseInt(c[i] ?? '', 36); return [k, n >= 0 && n < NOMI[k].length ? n : 0] })) as unknown as Volto
  v.liberi = Object.fromEntries(LIBERI.flatMap((k, i) => { const n = parseInt(c.slice(PARTI.length + i * 3, PARTI.length + i * 3 + 3), 36); return n > 0 && n <= 32768 ? [[k, n]] : [] }))
  return v
}
const valido = (c: unknown): c is string => typeof c === 'string' && /^[0-9a-z]{16,60}$/.test(c)

/** Il vestito con quello che si ha al collo; senza niente in più restano le bretelle disegnate da rivali.ts. */
const vestito = (v: Volto) => {
  const [a, b, c, d] = coloriDi(v).tuta, bretelle = p('M22 82L30 79L36 100H27Z', c) + p('M78 82L70 79L64 100H73Z', d), f = ABITI[v.abito][1]
  return f || v.collo ? (f ? f(a, b, c, d) : bretelle) + COLLO[v.collo][1]() : undefined
}
function disegna(v: Volto) {
  const [pelle, ombra] = PELLE[v.pelle], { capelli: [a, b], iride, fondo, tuta } = coloriDi(v), taglio = CAPELLI[v.capelli], [, cappello, copre] = CAPPELLI[v.cappello], sotto = !!copre && taglio.alto, scuro = v.pelle > 5, viso = VISI[v.viso][1], barba = BARBE[v.barba]
  const labbra = scuro || (barba.sotto && v.barba !== 5) ? '#2c0f0a' : '#6b2418', peli = barba.f(a, b, viso.join(''))
  return testa(fondo, pelle, ombra, {
    viso, petto: tuta, vestito: vestito(v), dietro: (v.fondo === BLUCELESTE && !v.liberi?.fondo ? STRISCE : '') + (sotto ? '' : taglio.dietro?.(a, b) ?? ''),
    occhi: `<g class="occhi">${OCCHI[v.occhi][1](iride, pelle)}</g>`, sopracciglia: CIGLIA[v.ciglia][1], peso: CIGLIA[v.ciglia][2], ciglia: scuro && v.tinta < 3 && !v.liberi?.tinta ? '#170d09' : b, naso: NASI[v.naso][1],
    bocca: SEGNI[v.segni][1](scuro) + (barba.sotto ? peli : '') + BOCCHE[v.bocca][1](labbra) + (barba.sotto ? '' : peli),
    sopra: (sotto ? corto(a, b) : taglio.sopra?.(a, b) ?? '') + GIOIE[v.gioie][1]() + OCCHIALI[v.occhiali][1]() + cappello(fondo) })
}
const svg = (v: Volto) => `<svg class="volto" viewBox="0 0 100 100" aria-hidden="true">${disegna(v)}</svg>`
/** Da dove si parte nel comporre. Propone un volto e mette per primi i tagli più probabili: non toglie nessuna scelta. */
type Genere = 'maschio' | 'femmina' | 'altro'
const GENERI: [Genere, string][] = [['maschio', 'Maschio'], ['femmina', 'Femmina'], ['altro', 'Altro']]
const indici = (...nomi: string[]) => nomi.map((n) => CAPELLI.findIndex((c) => c.nome === n))
const PRIMI: Record<Genere, number[]> = {
  maschio: indici('Classico con riga', 'All’indietro', 'A spazzola', 'Corti mossi', 'Riga in mezzo', 'Corti con frangetta', 'Corti', 'Riga di lato', 'Ciuffo', 'Rasati ai lati', 'Spettinati', 'Rasati', 'Ricci', 'Dread', 'Dread corti', 'Dread raccolti', 'Afro', 'Treccine', 'Cresta', 'Mullet', 'Stempiati', 'Nessuno'),
  femmina: indici('Lisci alle spalle', 'Lunghi', 'Mossi', 'Mezzi raccolti', 'Raccolti bassi', 'Corti con frangetta', 'Lunghi con frangia', 'Caschetto', 'Coda', 'Chignon', 'Pixie', 'Ricci', 'Dread', 'Dread raccolti', 'Afro', 'Treccine', 'Trecce', 'Treccia di lato', 'Codini', 'Due chignon'),
  altro: [],
}
const ordineTagli = (g: Genere) => [...PRIMI[g], ...CAPELLI.map((_, i) => i).filter((i) => !PRIMI[g].includes(i))]
const aCaso = (n: () => number = Math.random, g: Genere = 'altro'): Volto => {
  const v = Object.fromEntries(PARTI.map((k) => [k, Math.floor(n() * NOMI[k].length)])) as unknown as Volto
  // le cose vistose non tutte insieme: di solito niente barba, occhiali, cappello, segni o gioielli
  if (n() < 0.6) v.barba = 0; if (n() < 0.6) v.occhiali = 0; if (n() < 0.6) v.cappello = 0; if (n() < 0.7) v.segni = 0; if (n() < 0.7) v.collo = 0; if (n() < 0.7) v.gioie = 0; if (n() < 0.8) v.tinta %= 7
  if (PRIMI[g].length) v.capelli = PRIMI[g][Math.floor(n() * PRIMI[g].length)]
  if (g === 'femmina') v.barba = 0
  if (g === 'maschio') { if (BOCCHE[v.bocca][0] === 'Rossetto') v.bocca = 0; if (/Ciglia|Truccati/.test(OCCHI[v.occhi][0])) v.occhi = 0 }
  // la tuta non si deve perdere nel fondo dello stesso colore
  if ([[1, 0], [2, 5], [3, 7], [4, 3], [5, 2], [6, 1], [7, 6], [8, 8], [9, 9], [10, 10], [15, 11]].some(([t, f]) => v.tuta === t && v.fondo === f)) v.tuta = 0
  return v
}

// ---------------------------------------------------------------- chi gioca
const CHIAVE = 'giro.giocatore', GENERE = 'giro.genere', AUTOMATICA = 'giro.classifica'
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
/** Nel profilo si è scelta un'altra auto o un altro colore. */
export const AUTO_CAMBIATA = 'giro:auto'
export const bottoneMio = (classe = '') => `<button class="mio ${classe}" data-mio aria-label="${haGiocatore() ? 'Modifica il tuo pilota' : 'Crea il tuo pilota'}">${dentroMio()}</button>`
const ridisegna = () => document.querySelectorAll<HTMLElement>('[data-mio]').forEach((b) => { b.innerHTML = dentroMio(); b.setAttribute('aria-label', haGiocatore() ? 'Modifica il tuo pilota' : 'Crea il tuo pilota') })

// ---------------------------------------------------------------- la schermata
/** Otto schede, tutte in vista: la prima è chi si è, le altre dalla testa in giù. */
const SCHEDE: [string, [Parte, string][]][] = [
  ['Chi sei', []],
  ['Capelli', [['tinta', 'Colore'], ['capelli', 'Taglio']]],
  ['Viso', [['pelle', 'Pelle'], ['viso', 'Forma'], ['naso', 'Naso']]],
  ['Occhi', [['iride', 'Colore'], ['occhi', 'Forma'], ['ciglia', 'Sopracciglia']]],
  ['Bocca', [['bocca', 'Bocca'], ['barba', 'Barba']]],
  ['Addosso', [['cappello', 'In testa'], ['collo', 'Al collo'], ['occhiali', 'Occhiali']]],
  ['Dettagli', [['segni', 'Sulla pelle'], ['gioie', 'Orecchini e altro']]],
  ['Vestiti', [['tuta', 'Colore'], ['abito', 'Che cosa indossi'], ['fondo', 'Sfondo']]],
  ['Auto', []],
]
const pallino: Partial<Record<Parte, (i: number) => string>> = { pelle: (i) => PELLE[i][0], tinta: (i) => TINTE[i][0], iride: (i) => IRIDI[i][0], tuta: (i) => `linear-gradient(90deg, ${TUTE[i][0]} 72%, ${TUTE[i][2]} 0)`, fondo: (i) => i === BLUCELESTE ? 'repeating-linear-gradient(90deg, #1b49a0 0 9px, #5cb8ea 9px 18px)' : FONDI[i][0] }
/** Le cose che si possono anche non avere: la prima casella è «Niente», e ritoccando quella scelta si toglie. */
const TOGLIBILI: Parte[] = ['barba', 'cappello', 'collo', 'occhiali', 'segni', 'gioie']
/** Con un tocco solo, da tifoso della squadra della città. */
const quale = (k: Parte, nome: string) => NOMI[k].indexOf(nome)
const TIFO: Partial<Volto> = { cappello: quale('cappello', 'Col pompon'), collo: quale('collo', 'Sciarpa bluceleste'), segni: quale('segni', 'Guance blucelesti'), abito: quale('abito', 'Maglia bluceleste'), tuta: quale('tuta', 'Bluceleste') }
const conTifo = (v: Volto) => (Object.keys(TIFO) as Parte[]).every((k) => v[k] === TIFO[k])
/** Nelle miniature si toglie quello che coprirebbe la scelta: il cappello sui capelli, gli occhiali sugli occhi. */
const scopre = (k: Parte): Partial<Volto> => k === 'capelli' ? { cappello: 0 } : k === 'occhi' || k === 'ciglia' || k === 'naso' ? { occhiali: 0, ...(k === 'ciglia' ? { cappello: 0 } : {}) } : k === 'viso' ? { barba: 0 } : {}

/** Prima di correre, chi non ha ancora un pilota se lo vede proporre: al massimo una volta per visita e non più dopo
 *  tre «Più tardi». Vale dalla presentazione e dal «Parti» del menu, sul computer come sul telefono. */
let chiestoOra = false
export function chiediPilota(dove: HTMLElement, o: { classifica?: boolean }, poi: () => void) {
  const prima = memoria.leggi('giro.giocatore.chiesto'), volte = prima === 'si' ? 1 : Number(prima) || 0
  if (haGiocatore() || chiestoOra || volte >= 3) { poi(); return }
  chiestoOra = true
  memoria.scrivi('giro.giocatore.chiesto', String(volte + 1))
  apriGiocatore(dove, { prima: true, classifica: o.classifica, poi: () => poi() })
}

/** Apre la schermata dentro `dove`. `poi` parte quando si chiude; con `prima` è l'invito prima di correre. */
export function apriGiocatore(dove: HTMLElement, o: { prima?: boolean; classifica?: boolean; /** «Entra in classifica» già acceso (invito di fine gara) */ online?: boolean; poi?: (salvato: boolean) => void } = {}) {
  const fuoco = document.activeElement as HTMLElement | null, el = document.createElement('div')
  let genere = (GENERI.find(([g]) => g === memoria.leggi(GENERE))?.[0] ?? 'altro') as Genere, v = haGiocatore() ? leggi(codiceVolto()) : aCaso(Math.random, genere), scheda = 0, toccato = haGiocatore()
  // l'auto con cui si parte sempre, e il suo colore: gli stessi che si scelgono nel menu
  let forma: Forma = autoScelta(), colore = COLORI_AUTO[memoria.leggi('giro.colore') ?? ''] ? memoria.leggi('giro.colore')! : 'rosso', viva: { mostra(f: Forma, c: string): Promise<void>; prepara(f: Forma): void; chiudi(): void } | null = null, inArrivo = false, chiuso = false
  const AUTO_QUI = SCHEDE.length - 1
  el.className = 'crea'
  el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Il tuo pilota')
  el.innerHTML = `<div class="crea-foglio">
    <div class="crea-ritratto"><div class="crea-volto"></div><div class="crea-auto" hidden></div><button class="crea-caso">A caso</button></div>
    <form class="crea-scelte">
      <div class="crea-testa"><h2>Il tuo pilota</h2>${o.prima ? '<button type="button" class="crea-dopo chiudi-prima">Più tardi</button>' : '<button type="button" class="chiudi" aria-label="Chiudi">✕</button>'}</div>
      <div class="crea-schede" role="tablist">${SCHEDE.map(([n], i) => `<button type="button" role="tab" data-scheda-v="${i}">${n}</button>`).join('')}</div>
      <div class="crea-corpo"><div class="crea-io" role="tabpanel">
        <label class="crea-nome">Come ti chiami?<input type="text" maxlength="${NOME_MAX}" autocomplete="nickname" enterkeyhint="done" spellcheck="false" placeholder="Il tuo nome in gara"></label><p class="crea-manca" role="alert"></p>
        <fieldset class="crea-genere"><legend>Da dove partiamo?</legend><div>${GENERI.map(([g, n]) => `<button type="button" data-g="${g}" aria-pressed="${g === genere}">${n}</button>`).join('')}</div><small>Ti propone un volto e i tagli per iniziare. Poi puoi scegliere tutto quello che vuoi.</small></fieldset>
        <button type="button" class="crea-mia" aria-label="Scegli la tua auto"></button>
        ${haGiocatore() && o.classifica ? '<button type="button" class="crea-record"><span>Le tue gare<small>In quante sei in testa, i tuoi record e chi hai davanti.</small></span></button>' : ''}
        ${o.classifica ? `<button type="button" class="crea-online" role="switch" aria-checked="${o.online || (inClassificaDaSolo() ?? true)}"><span>Entra in classifica da solo<small>A ogni arrivo si vedranno online nome, volto, tempo, auto e meteo.</small></span><i></i></button>` : ''}
        <div class="crea-porta"><b>Giochi anche su un altro apparecchio?</b>${haGiocatore() ? '<p>Crea il link e aprilo di là: ritrovi il pilota, le vittorie, i record e il posto in classifica. È una copia di adesso. Tienilo per te: chi lo apre corre al posto tuo.</p><button type="button" class="porta-crea">Crea il link</button><div class="porta-link" hidden><input readonly aria-label="Il link del tuo profilo"><button type="button" class="porta-copia">Copia</button></div>' : ''}
          <label class="porta-qui"><span>Hai già un link? Incollalo qui</span><input type="text" autocomplete="off" spellcheck="false" placeholder="https://…"></label><p class="porta-esito" role="status"></p>
          ${recuperoPossibile() ? `<div class="porta-recupero">
            ${haGiocatore() && iscritto() ? `<div class="recupero-proteggi"><b>Non perdere il pilota</b><p class="recupero-stato">${protetto() ? 'Il pilota è protetto: su un telefono nuovo lo ritrovi col nome e la tua parola.' : 'Scegli una parola di recupero: se cambi telefono o si cancellano i dati, ritrovi il pilota con tutto quello che hai vinto.'}</p>
              <div class="porta-link"><input type="password" class="recupero-nuova" autocomplete="new-password" minlength="6" maxlength="64" aria-label="Parola di recupero" placeholder="${protetto() ? 'Una parola nuova' : 'Almeno 6 caratteri'}"><button type="button" class="recupero-salva">${protetto() ? 'Cambia' : 'Salva'}</button></div></div>` : ''}
            <button type="button" class="recupero-apri">Hai perso il pilota? Recuperalo</button>
            <div class="recupero-form" hidden><p>Scrivi il nome del pilota e la tua parola di recupero, oppure il codice che ti ha mandato chi gestisce il gioco.</p>
              <label class="porta-qui"><span>Nome del pilota</span><input type="text" class="recupero-nome" maxlength="${NOME_MAX}" autocomplete="off" spellcheck="false"></label>
              <label class="porta-qui"><span>Parola o codice di recupero</span><input type="text" class="recupero-segreto" maxlength="64" autocomplete="off" autocapitalize="off" spellcheck="false"></label>
              <button type="button" class="recupero-vai">Recupera il pilota</button></div>
            <p class="recupero-esito" role="status"></p></div>` : ''}</div>
      </div><div class="crea-pezzi" role="tabpanel" hidden></div></div>
      <div class="crea-fine"><button type="button" class="crea-avanti"></button><button class="crea-salva">${o.prima ? 'Salva e corri' : 'Salva'}</button></div>
    </form></div>`
  const q = <T extends HTMLElement = HTMLElement>(s: string) => el.querySelector<T>(s)!
  const input = q<HTMLInputElement>('input'), volto = q('.crea-volto'), pezzi = q('.crea-pezzi'), online = el.querySelector<HTMLElement>('.crea-online'), manca = el.querySelector<HTMLElement>('.crea-manca'), io = q('.crea-io')
  input.value = leggiNome()
  const ritratto = (salta = true) => {
    volto.innerHTML = svg(v); el.style.setProperty('--fondo', coloriDi(v).fondo)
    if (salta) { volto.classList.remove('salta'); void volto.offsetWidth; volto.classList.add('salta') }
  }
  // ogni pezzo si vede già addosso al proprio volto; i colori sono tinte piene. Le miniature si costruiscono una volta per scheda
  // e poi si ritoccano sul posto: chi sta scorrendo non perde il punto
  const mini = (k: Parte, i: number) => svg({ ...v, [k]: i, ...scopre(k) })
  const dentro = (k: Parte, i: number) => !i && TOGLIBILI.includes(k) ? '<span class="crea-niente"><i></i>Niente</span>' : mini(k, i)
  // sotto le tinte pronte, la tavolozza per un colore qualunque (della tuta anche il secondo)
  const valore = (k: Libero) => { const c = coloriDi(v); return k === 'tinta' ? c.capelli[0] : k === 'tuta' ? c.tuta[0] : k === 'tuta2' ? c.tuta[2] : c[k as 'iride' | 'fondo'] }
  const inEsa6 = (c: string) => c.length === 4 ? '#' + [...c.slice(1)].map((x) => x + x).join('') : c
  const tavolozza = (k: Parte) => !(LIBERI as readonly string[]).includes(k) ? '' : `<div class="crea-tavolozza">${(k === 'tuta' ? [['tuta', 'Un altro colore'], ['tuta2', 'Il secondo colore']] : [[k, 'Un altro colore']]).map(([l, n]) =>
    `<label class="${v.liberi?.[l as Libero] ? 'scelto' : ''}" style="--t:${valore(l as Libero)}"><input type="color" data-l="${l}" value="${inEsa6(valore(l as Libero))}"><i></i>${n}</label>`).join('')}</div>`
  // la foto dell'auto è già del colore scelto: finché si disegna il posto resta vuoto, così non cambia tinta sotto gli occhi
  let miaOra = ''
  const mia = () => {
    if (scheda) return
    const k = forma + colore; if (k === miaOra) return
    miaOra = k
    q('.crea-mia').innerHTML = `<img src="./auto/${forma}.webp" alt="" width="480" height="300" style="opacity:0"><span>La tua auto<b>${AUTO[forma].nome}</b></span><i style="--t:${COLORI_AUTO[colore]}" title="${NOMI_COLORI[colore] ?? colore}"></i>`
    const img = q<HTMLImageElement>('.crea-mia img')
    void import('./auto-profilo').then((m) => m.ritrattoAuto(forma, COLORI_AUTO[colore])).then((u) => { img.src = u }).catch(() => {}).finally(() => { img.style.opacity = '' })
  }
  const mostraViva = () => {
    const qui = scheda === AUTO_QUI, box = q('.crea-auto')
    volto.hidden = qui; box.hidden = !qui
    if (!qui) return
    if (viva) { void viva.mostra(forma, COLORI_AUTO[colore]); return }
    if (inArrivo) return
    inArrivo = true
    void import('./auto-profilo').then((m) => { inArrivo = false; if (chiuso) return; viva = m.autoViva(box); void viva.mostra(forma, COLORI_AUTO[colore]) }).catch(() => { inArrivo = false })
  }
  const schedaAuto = () => `<fieldset><legend>Colore</legend><div class="tinte">${Object.entries(COLORI_AUTO).map(([k, c]) => `<button type="button" data-col="${k}" aria-pressed="${k === colore}" aria-label="Colore: ${NOMI_COLORI[k] ?? k}" title="${NOMI_COLORI[k] ?? k}" style="--t:${c}"></button>`).join('')}</div></fieldset>
    <fieldset><legend>Con quale auto corri</legend><div class="macchine">${autoAperte().map((f) => `<button type="button" data-f="${f}" aria-pressed="${f === forma}"><img src="./auto/${f}.webp" alt="" width="480" height="300" loading="lazy" decoding="async"><b>${AUTO[f].nome}</b></button>`).join('')}</div>${inCarriera() ? '<p class="crea-nota">Le altre si vincono correndo: quando ne vinci una la trovi qui.</p>' : ''}</fieldset>`
  const riempi = () => {
    io.hidden = scheda > 0; pezzi.hidden = !scheda
    mia(); mostraViva()
    pezzi.innerHTML = scheda === AUTO_QUI ? schedaAuto() : (SCHEDE[scheda][0] === 'Addosso' ? `<button type="button" class="crea-tifo" aria-pressed="${conTifo(v)}">Tutto bluceleste, da stadio</button>` : '') + SCHEDE[scheda][1].map(([k, titolo]) => `<fieldset><legend>${titolo}</legend><div class="${pallino[k] ? 'tinte' : 'volti'}">${(k === 'capelli' ? ordineTagli(genere) : NOMI[k].map((_, i) => i)).map((i) => [NOMI[k][i], i] as const).map(([n, i]) =>
      `<button type="button" data-k="${k}" data-i="${i}" aria-pressed="${v[k] === i && !v.liberi?.[k as Libero]}" aria-label="${titolo}: ${n}" title="${n}"${pallino[k] ? ` style="--t:${pallino[k]!(i)}"` : ''}>${pallino[k] ? '' : dentro(k, i)}</button>`).join('')}</div>${tavolozza(k)}</fieldset>`).join('')
    pezzi.scrollTop = io.scrollTop = 0
    el.querySelectorAll<HTMLElement>('[role=tab]').forEach((b, i) => b.setAttribute('aria-selected', String(i === scheda)))
    // sul telefono le schede sono una striscia che si scorre: quella aperta sta sempre in mezzo
    const striscia = q('.crea-schede'), aperta = striscia.children[scheda] as HTMLElement
    striscia.scrollTo({ left: aperta.offsetLeft - striscia.offsetLeft - (striscia.clientWidth - aperta.offsetWidth) / 2, behavior: menoMovimento() ? 'auto' : 'smooth' })
    q('.crea-avanti').textContent = scheda < SCHEDE.length - 1 ? `Avanti: ${SCHEDE[scheda + 1][0].toLowerCase()}` : 'Da capo'
    sotto()
  }
  /** Finché sotto c'è altro, il bordo basso sfuma: si capisce che si può scorrere. */
  const sotto = () => { for (const p of [io, pezzi]) p.classList.toggle('altro-sotto', p.scrollTop + p.clientHeight < p.scrollHeight - 6) }
  io.addEventListener('scroll', sotto, { passive: true }); pezzi.addEventListener('scroll', sotto, { passive: true })
  const guarda = new ResizeObserver(sotto); guarda.observe(io); guarda.observe(pezzi)
  const ritoccaAuto = () => { pezzi.querySelectorAll<HTMLElement>('[data-col], [data-f]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.col ? b.dataset.col === colore : b.dataset.f === forma))); mostraViva() }
  const ritocca = (cambiata: Parte | null) => { pezzi.querySelector('.crea-tifo')?.setAttribute('aria-pressed', String(conTifo(v))); pezzi.querySelectorAll<HTMLElement>('[data-k]').forEach((b) => {
    const k = b.dataset.k as Parte, i = Number(b.dataset.i)
    b.setAttribute('aria-pressed', String(v[k] === i && !v.liberi?.[k as Libero]))
    if (!pallino[k] && k !== cambiata) b.innerHTML = dentro(k, i)
  })
    pezzi.querySelectorAll<HTMLInputElement>('[data-l]').forEach((x) => { const l = x.dataset.l as Libero, e = x.parentElement!; e.classList.toggle('scelto', !!v.liberi?.[l]); e.style.setProperty('--t', valore(l)); if (document.activeElement !== x) x.value = inEsa6(valore(l)) })
  }
  pezzi.addEventListener('input', (e) => {
    const x = e.target as HTMLInputElement, l = x.dataset.l as Libero | undefined
    if (!l) return
    v = { ...v, liberi: { ...v.liberi, [l]: daEsa(x.value) } }; toccato = true
    ritratto(false); ritocca(null)
  })
  pezzi.addEventListener('pointerover', (e) => { const f = (e.target as HTMLElement).closest<HTMLElement>('[data-f]')?.dataset.f; if (f && e.pointerType === 'mouse') viva?.prepara(f as Forma) })
  pezzi.addEventListener('click', (e) => {
    const a = (e.target as HTMLElement).closest<HTMLElement>('[data-col], [data-f]')
    if (a) {
      if (a.dataset.col) colore = a.dataset.col; else forma = a.dataset.f as Forma
      ritoccaAuto(); return
    }
    if ((e.target as HTMLElement).closest('.crea-tifo')) {
      v = conTifo(v) ? { ...v, cappello: 0, collo: 0, segni: 0, abito: 0, tuta: 0 } : { ...v, ...TIFO, liberi: { ...v.liberi, tuta: undefined, tuta2: undefined } }; toccato = true
      ritratto(); ritocca(null); return
    }
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-k]')
    if (!b) return
    const k = b.dataset.k as Parte
    const i = Number(b.dataset.i)
    v = { ...v, [k]: TOGLIBILI.includes(k) && v[k] === i ? 0 : i, liberi: { ...v.liberi, [k]: undefined, ...(k === 'tuta' ? { tuta2: undefined } : {}) } }; toccato = true
    // un taglio nuovo si deve vedere: via il cappello che lo copre. Lo stesso per gli occhi sotto occhiali scuri
    if (k === 'capelli' && CAPPELLI[v.cappello][2]) v.cappello = 0
    if ((k === 'occhi' || k === 'iride') && v.occhiali > 3) v.occhiali = 0
    ritratto(); ritocca(k)
  })
  el.querySelectorAll<HTMLElement>('[role=tab]').forEach((b) => b.addEventListener('click', () => { scheda = Number(b.dataset.schedaV); riempi() }))
  q('.crea-avanti').addEventListener('click', () => { scheda = (scheda + 1) % SCHEDE.length; riempi() })
  // «A caso» lascia dove si è: stessa scheda, stesso punto
  el.querySelector('.crea-record')?.addEventListener('click', () => void import('./classifiche').then((m) => m.apriClassifiche(dove, 'tu')))
  q('.crea-mia').addEventListener('click', () => { scheda = AUTO_QUI; riempi() })
  q('.crea-caso').addEventListener('click', () => {
    if (scheda === AUTO_QUI) {
      const uno = <T,>(x: readonly T[]) => x[Math.floor(Math.random() * x.length)]
      forma = uno(autoAperte()); colore = uno(Object.keys(COLORI_AUTO)); ritoccaAuto(); return
    }
    v = aCaso(Math.random, genere); toccato = true; ritratto(); if (scheda) ritocca(null) })
  io.querySelectorAll<HTMLElement>('[data-g]').forEach((b) => b.addEventListener('click', () => {
    genere = b.dataset.g as Genere
    io.querySelectorAll('[data-g]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)))
    // un volto già ritoccato non si butta via
    if (!toccato) { v = aCaso(Math.random, genere); ritratto() }
  }))
  online?.addEventListener('click', () => { online.setAttribute('aria-checked', String(online.getAttribute('aria-checked') !== 'true')); manca!.textContent = '' })
  // il profilo su un altro apparecchio: si copia solo il link, senza frasi attorno (incollate nella barra degli indirizzi diventavano una ricerca)
  const esitoPorta = io.querySelector<HTMLElement>('.porta-esito')!, linkQui = io.querySelector<HTMLInputElement>('.porta-link input')
  io.querySelector<HTMLElement>('.porta-crea')?.addEventListener('click', async (e) => {
    try { linkQui!.value = await linkProfilo() } catch (x) { console.error(x); esitoPorta.textContent = 'Non riesco a creare il link. Riprova fra un momento.'; return }
    ;(e.target as HTMLElement).hidden = true; io.querySelector<HTMLElement>('.porta-link')!.hidden = false
    esitoPorta.textContent = 'Copialo e aprilo sull’altro apparecchio.'; linkQui!.select()
  })
  io.querySelector<HTMLElement>('.porta-copia')?.addEventListener('click', async () => {
    linkQui!.select()
    let ok = false
    try { await navigator.clipboard.writeText(linkQui!.value); ok = true } catch { try { ok = document.execCommand('copy') } catch { /* si copia a mano */ } }
    esitoPorta.textContent = ok ? 'Link copiato' : 'Tieni premuto sul link e scegli Copia'
  })
  // il recupero del pilota (recupero.ts)
  const esitoR = io.querySelector<HTMLElement>('.recupero-esito')
  if (esitoR) {
    if (haGiocatore() && iscritto()) void controllaProtetto().then((si) => { const st = io.querySelector('.recupero-stato'); if (st && si) st.textContent = 'Il pilota è protetto: su un telefono nuovo lo ritrovi col nome e la tua parola.' })
    io.querySelector('.recupero-salva')?.addEventListener('click', async () => {
      const i = io.querySelector<HTMLInputElement>('.recupero-nuova')!
      if (i.value.trim().length < 6) { esitoR.textContent = 'La parola va da 6 a 64 caratteri.'; return }
      esitoR.textContent = 'Salvo…'
      const e = await proteggi(i.value.trim())
      esitoR.textContent = e ?? 'Fatto. Tienila per te e non dimenticarla: col nome del pilota basta a riprenderlo.'
      if (!e) { i.value = ''; const st = io.querySelector('.recupero-stato'); if (st) st.textContent = 'Il pilota è protetto: su un telefono nuovo lo ritrovi col nome e la tua parola.' }
    })
    io.querySelector('.recupero-apri')!.addEventListener('click', (e) => { (e.target as HTMLElement).hidden = true; io.querySelector<HTMLElement>('.recupero-form')!.hidden = false; io.querySelector<HTMLInputElement>('.recupero-nome')!.focus() })
    io.querySelector('.recupero-vai')!.addEventListener('click', async () => {
      const n = io.querySelector<HTMLInputElement>('.recupero-nome')!.value, s = io.querySelector<HTMLInputElement>('.recupero-segreto')!.value
      if (n.trim().length < 2 || s.trim().length < 6) { esitoR.textContent = 'Servono il nome e la parola (o il codice).'; return }
      if (haGiocatore() && !confirm('Il pilota recuperato prende il posto di quello che c’è su questo apparecchio. Continuo?')) return
      esitoR.textContent = 'Cerco il pilota…'
      const e = await recupera(n, s)
      if (e) { esitoR.textContent = e; return }
      esitoR.textContent = 'Eccolo! Ricarico il gioco…'; setTimeout(() => location.reload(), 900)
    })
  }
  const incolla = io.querySelector<HTMLInputElement>('.porta-qui input')!
  incolla.addEventListener('input', () => {
    if (!incolla.value.trim()) { esitoPorta.textContent = ''; return }
    const c = incolla.value.match(/#profilo=([\w-]+)/)
    if (c) { incolla.value = ''; esitoPorta.textContent = ''; void arrivaProfilo(dove, c[1]) } else esitoPorta.textContent = 'Qui serve il link intero, quello che contiene «#profilo=».'
  })
  incolla.addEventListener('keydown', (e) => { if (e.key === 'Enter') e.preventDefault() })
  const chiudi = (salvato = false) => { chiuso = true; viva?.chiudi(); guarda.disconnect(); el.remove(); removeEventListener('keydown', tasti, true); fuoco?.focus(); o.poi?.(salvato) }
  q('.chiudi, .chiudi-prima').addEventListener('click', () => chiudi())
  q('form').addEventListener('submit', async (e) => {
    e.preventDefault()
    const nome = pulisciNome(input.value).replace(/[<>]/g, ''), si = online?.getAttribute('aria-checked') === 'true'
    if (si && [...nome].length < 2) { manca!.textContent = 'Per la classifica serve un nome di almeno 2 lettere.'; scheda = 0; riempi(); input.focus(); return }
    if (!nomePulito(nome)) { manca!.textContent = SCONVENIENTE; scheda = 0; riempi(); input.focus(); input.select(); return }
    const salva = q<HTMLButtonElement>('.crea-salva')
    if (salva.disabled) return
    if (si) {
      // in classifica i nomi sono unici: si chiede prima di salvare
      const scritta = salva.textContent
      salva.disabled = true; salva.textContent = 'Un momento…'
      const libero = await prenotaNome(nome, codifica(v))
      salva.disabled = false; salva.textContent = scritta
      if (!el.isConnected) return
      if (!libero) { manca!.textContent = `«${nome}» è già di un altro pilota: scegli un nome diverso. Se sei tu, dal tuo altro apparecchio crea il link e aprilo qui.`; scheda = 0; riempi(); input.focus(); input.select(); return }
    }
    memoria.scrivi(CHIAVE, codifica(v)); memoria.scrivi(GENERE, genere); scriviNome(nome)
    if (online && (si || inClassificaDaSolo() !== null)) scegliClassifica(si)
    const altra = forma !== autoScelta() || colore !== (memoria.leggi('giro.colore') || 'rosso')
    memoria.scrivi('giro.forma', forma); memoria.scrivi('giro.colore', colore)
    if (altra) dispatchEvent(new Event(AUTO_CAMBIATA)) // il gioco la mette in griglia (main.ts)
    ridisegna(); chiudi(true)
  })
  // i tasti del gioco non devono scattare qui sotto; Esc chiude, Tab resta dentro
  const tasti = (e: KeyboardEvent) => {
    if (dove.querySelector('.classifiche.sopra')) return // ci pensa lei
    e.stopPropagation()
    if (e.key === 'Escape') chiudi()
    if (e.key !== 'Tab') return
    const f = [...el.querySelectorAll<HTMLElement>('button, input')].filter((x) => x.offsetParent), i = f.indexOf(document.activeElement as HTMLElement)
    if (e.shiftKey ? i <= 0 : i === f.length - 1) { e.preventDefault(); f[e.shiftKey ? f.length - 1 : 0].focus() }
  }
  addEventListener('keydown', tasti, true)
  dove.appendChild(el)
  ritratto(false); riempi()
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
export { STRISCE }
