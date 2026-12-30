// Il logo come SVG dentro la pagina: prende il colore del testo e quello del rione (--rione).
import { LOGO } from './logo'
let n = 0
export function logo() {
  const id = `via-${n++}` // la maschera vuole un nome suo: menu e landing possono stare insieme nella pagina
  return `<svg class="logo" viewBox="0 0 ${LOGO.w} ${LOGO.h}" role="img" aria-label="Quel Ramo"><mask id="${id}"><path fill="#fff" stroke="none" d="M0 0H1000V${LOGO.monte + 1}H0Z"/><path fill="#000" stroke="none" d="${LOGO.via}"/></mask>
    <g stroke="none" fill="currentColor"><path mask="url(#${id})" d="${LOGO.cresta}"/><path d="${LOGO.parole}"/><path d="${LOGO.torre}"/><path d="${LOGO.scafo}"/></g><path fill="none" stroke="currentColor" stroke-width="${LOGO.tratto}" d="${LOGO.tratti}"/><g stroke="none"><path class="targhetta" d="${LOGO.targhetta}"/><path class="motto" d="${LOGO.motto}"/></g></svg>`
}
/** Per la barra in alto: l'auto nella targhetta e il nome accanto, su una riga sola. */
export const scritta = () => {
  const alto = LOGO.piede - LOGO.monte - 8, T = alto * 0.93, t = T * 0.2, y = LOGO.monte + 6, k = T / 142
  return `<svg class="scritta" viewBox="${-T - 34} ${y} ${LOGO.w + T + 34} ${alto}" role="img" aria-label="Quel Ramo"><g stroke="none"><path class="targhetta" d="M${-T - 34 + t} ${y}h${T - t}v${T - t}l${-t} ${t}h${t - T}v${t - T}Z"/><path class="motto" transform="translate(${-T / 2 - 34} ${y + T * 0.83}) scale(${k})" d="${LOGO.auto}"/><path fill="currentColor" d="${LOGO.parole}"/></g></svg>`
}
