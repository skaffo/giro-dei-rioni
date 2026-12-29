// Il logo come SVG dentro la pagina: prende il colore del testo e quello del rione (--rione).
import { LOGO } from './logo'
let n = 0
export function logo() {
  const id = `via-${n++}` // la maschera vuole un nome suo: menu e landing possono stare insieme nella pagina
  return `<svg class="logo" viewBox="0 0 ${LOGO.w} ${LOGO.h}" role="img" aria-label="Quel Ramo"><mask id="${id}"><path fill="#fff" stroke="none" d="M0 0H1000V${LOGO.monte + 1}H0Z"/><path fill="#000" stroke="none" d="${LOGO.via}"/></mask>
    <g stroke="none" fill="currentColor"><path mask="url(#${id})" d="${LOGO.cresta}"/><path d="${LOGO.parole}"/><path d="${LOGO.torre}"/><path d="${LOGO.scafo}"/></g><path fill="none" stroke="currentColor" stroke-width="${LOGO.tratto}" d="${LOGO.tratti}"/><g stroke="none"><path class="targhetta" d="${LOGO.targhetta}"/><path class="motto" d="${LOGO.motto}"/></g></svg>`
}
/** Solo le parole, per la barra della pagina. */
export const scritta = () => `<svg class="scritta" viewBox="0 ${LOGO.monte + 6} ${LOGO.w} ${LOGO.piede - LOGO.monte - 8}" role="img" aria-label="Quel Ramo"><path stroke="none" fill="currentColor" d="${LOGO.parole}"/></svg>`
