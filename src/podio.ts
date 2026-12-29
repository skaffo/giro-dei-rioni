// Il podio di fine gara: i primi tre a figura intera, con il loro volto e la tuta del loro colore. Ognuno salta sul suo
// gradino quando arriva davvero al traguardo; chi vince alza la coppa.

import { codiceVolto, chiSono, STRISCE, voltoGiocatore } from './giocatore'
import { voltoDi } from './rivali'
import { tempoTesto } from './giorno'

export interface SulPodio { nome: string; io: boolean; colore: string; /** in secondi; null = ancora in gara */ tempo: number | null; /** al posto del tempo */ dice?: string }

const p = (d: string, f: string) => `<path d="${d}" fill="${f}"/>`
const arto = (d: string, c: string, w: number) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`
const OMBRA = 'rgba(0,0,0,0.2)', GUANTO = '#f4f4f1', SCARPA = '#15171c'
/** Le braccia di ogni posto, dalla spalla alla mano: il primo alza la coppa, il secondo saluta, il terzo ha il pugno sul fianco. */
const BRACCIA: [string, [number, number]][][] = [
  [['M31 95L14 74L20 44', [20, 40]], ['M69 95L87 72L82 40', [82, 36]]],
  [['M31 95L16 76L9 52', [8, 48]], ['M69 95L79 116L77 136', [77, 139]]],
  [['M31 95L15 113L31 129', [32, 129]], ['M69 95L88 82L82 60', [82, 57]]],
]
const COPPA = `<g transform="translate(82 8)">${arto('M-9 5Q-18 6 -14 14Q-11 19 -5 18M9 5Q18 6 14 14Q11 19 5 18', '#d99a00', 3)}${p('M-10 0H10Q10 19 0 21Q-10 19 -10 0Z', '#ffc629')}${p('M0 0H10Q10 19 0 21Z', '#d99a00')}${p('M-2.500 20H2.500V27H7V31H-7V27H-2.500Z', '#c98d00')}</g>`

let conta = 0
/** Una persona intera. Il volto è quello di sempre (testa e spalle, 100 × 100) senza lo sfondo né le spalle; sotto, il corpo. */
export function omino(volto: string, tuta: string, posto: number) {
  const testa = volto.replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '').replace(/^(<path [^>]*\/>){2}/, '').replace(STRISCE, ''), k = `om${conta++}`
  const braccia = BRACCIA[posto].map(([d, [x, y]], i) => `<g class="braccio b${i}">${arto(d, tuta, 13)}${i ? arto(d, OMBRA, 13) : ''}<circle cx="${x}" cy="${y}" r="7.500" fill="${GUANTO}"/>${posto === 0 && i === 1 ? COPPA : ''}</g>`).join('')
  return `<svg class="omino" viewBox="-6 -10 112 222" aria-hidden="true"><defs><clipPath id="${k}"><path d="M-10 -20H110V74H62V80L50 94L38 80V74H-10Z"/></clipPath></defs>
    ${p('M36 146L33 197H47L50 156L53 197H67L64 146Z', tuta)}${p('M50 156L53 197H67L64 146H50Z', OMBRA)}${p('M31 195H47V206H24Q24 198 31 195Z', SCARPA)}${p('M69 195H53V206H76Q76 198 69 195Z', SCARPA)}
    ${p('M28 90Q30 82 42 81H58Q70 82 72 90L67 150H33Z', tuta)}${p('M50 81H58Q70 82 72 90L67 150H50Z', OMBRA)}${p('M34 132H66L65.500 139H34.500Z', SCARPA)}${p('M46 132H54V139H46Z', '#d5d9df')}${p('M48.800 92H51.200V132H48.800Z', 'rgba(255,255,255,0.75)')}
    ${braccia}<g clip-path="url(#${k})">${testa}</g></svg>`
}

const GRADINI = [1, 0, 2] // da sinistra: secondo, primo, terzo
/** Disegna o aggiorna il podio. Ridisegna solo i gradini che cambiano, così chi è già salito non risalta su. */
export function aggiornaPodio(el: HTMLElement, primi: SulPodio[]) {
  if (!el.childElementCount) el.innerHTML = GRADINI.map((i) => `<div class="posto p${i + 1}"><div class="chi"></div><div class="gradino"><b>${i + 1}</b><span></span></div></div>`).join('')
  for (const i of GRADINI) {
    const x = primi[i], box = el.querySelector<HTMLElement>(`.p${i + 1}`)!, k = x && (x.tempo !== null || x.dice) ? `${x.io}${x.nome}` : ''
    if (box.dataset.k === k) continue
    box.dataset.k = k; box.classList.toggle('tu', !!k && x.io)
    box.querySelector('.chi')!.innerHTML = k ? omino(x.io ? voltoGiocatore(codiceVolto(), chiSono()) : voltoDi(x.nome), x.colore, i) : ''
    const s = box.querySelector('span')!; s.textContent = k ? (x.io ? chiSono() : x.nome) : 'in arrivo…'
    if (k) { const t = document.createElement('small'); t.textContent = x.dice ?? tempoTesto(x.tempo!); s.append(t) }
  }
}
