// Il risultato della cronometro in grande: a che posto sei fra tutti quelli che hanno corso questa gara, con la
// medaglia per i primi tre, quanti ne hai dietro, quanto manca per passare quello davanti e quanto sei dal primo.
// Il numero scende da «ultimo» al tuo posto, come in tivù. Senza classifica (offline) il riquadro non c'è.

import type { Posto } from './classifica'
import { tempoTesto } from './giorno'

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)
const sec = (s: number) => s.toFixed(s < 10 ? 2 : 1).replace('.', ',')

/** Il posto vuoto, mentre si chiede alla classifica. */
export const postoInAttesa = () => '<div class="posto-crono attesa" aria-live="polite"><div class="medaglia"><b>–</b></div><div class="posto-testo"><strong>Cerco il tuo posto…</strong></div></div>'

export function mostraPosto(el: HTMLElement, p: Posto | null, tempo: number) {
  if (!p) { el.remove(); return }
  const { posizione: n, piloti } = p
  const fascia = n === 1 ? 'oro' : n === 2 ? 'argento' : n === 3 ? 'bronzo' : n <= Math.max(10, piloti * 0.1) ? 'alto' : ''
  const dietro = Math.max(0, piloti - n), meglio = piloti > 1 ? Math.round((dietro / (piloti - 1)) * 100) : 100
  const verbo = p.provvisorio ? 'Saresti' : 'Sei'
  const titolo = p.oltre ? `Oltre il 100° posto` : n === 1 ? (piloti === 1 ? 'Il primo tempo di questa gara!' : `${verbo} il più veloce di tutti!`) : n <= 3 ? `${verbo} sul podio!` : piloti > 4 && meglio >= 10 ? `Meglio del ${meglio}% dei piloti` : dietro === 0 && piloti > 1 ? 'In fondo, per ora: si recupera' : `${verbo} ${n}° su ${piloti}`
  el.className = `posto-crono ${fascia}${p.provvisorio ? ' provvisorio' : ''}`
  el.innerHTML = `
    <div class="medaglia" aria-hidden="true"><b>${p.oltre ? '100+' : `${piloti}°`}</b>${p.oltre ? '' : `<small>su ${piloti}</small>`}</div>
    <div class="posto-testo">
      ${p.provvisorio ? '<small class="se">Il tuo posto, se entri in classifica</small>' : ''}
      <strong>${titolo}</strong>
      ${p.davanti && !p.oltre ? `<span>Ti mancano <b>${sec(tempo - Number(p.davanti.tempo))} s</b> per passare ${esc(p.davanti.nome)} (${Number(p.davanti.posizione)}°)</span>` : ''}
      ${p.primo && n > 2 ? `<span>In testa ${esc(p.primo.nome)} con ${tempoTesto(Number(p.primo.tempo))}, a ${sec(tempo - Number(p.primo.tempo))} s</span>` : ''}
      ${p.migliore ? `<span>Col tuo migliore (${tempoTesto(p.migliore.tempo)}) sei ${p.migliore.posizione}°</span>` : ''}
      ${!p.oltre && piloti > 1 ? `<i class="barra" style="--p:${meglio}%"><em></em></i>` : ''}
    </div>`
  el.setAttribute('aria-label', `${verbo} ${p.oltre ? 'oltre il centesimo posto' : `${n}° su ${piloti}`}`)
  if (p.oltre) return
  // il numero scende fino al posto vero
  const b = el.querySelector('.medaglia b')!, da = piloti, t0 = performance.now(), dur = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : Math.min(1600, 500 + piloti * 25)
  const passo = (t: number) => {
    const u = dur ? Math.min(1, (t - t0) / dur) : 1, e = 1 - (1 - u) ** 3
    b.textContent = `${Math.round(da + (n - da) * e)}°`
    if (u < 1) requestAnimationFrame(passo); else el.classList.add('arrivato')
  }
  requestAnimationFrame(passo)
}
