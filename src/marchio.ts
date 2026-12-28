// Il logo come SVG dentro la pagina: prende il colore del testo e quello del rione (--rione).
import { LOGO } from './logo'
let n = 0
export function logo() {
  const id = `via-${n++}` // la maschera vuole un nome suo: menu e landing possono stare insieme nella pagina
  return `<svg class="logo" viewBox="0 0 ${LOGO.w} ${LOGO.h}" role="img" aria-label="Il Giro dei Rioni di Lecco"><mask id="${id}"><path fill="#fff" stroke="none" d="M0 0H1000V${LOGO.monte + 1}H0Z"/><path fill="#000" stroke="none" d="${LOGO.via}"/></mask>
    <g stroke="none" fill="currentColor"><path mask="url(#${id})" d="${LOGO.cresta}"/><path d="${LOGO.parole}"/></g><g stroke="none"><path class="targhetta" d="${LOGO.targhetta}"/><path class="lecco" d="${LOGO.lecco}"/></g></svg>`
}
