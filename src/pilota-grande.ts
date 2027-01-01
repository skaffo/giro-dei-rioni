// La scheda di un pilota del computer, dalla presentazione: chi è, come guida (dai numeri veri di pilota.ts),
// le auto del suo garage e come sono andati i duelli con te su questo telefono.

import { AUTO } from './auto-dati'
import { PILOTI } from './pilota'
import { duelli, PERSONE, voltoDi } from './rivali'

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)
const maiuscola = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
/** da 1 a 10, dentro l'intervallo vero dei venti piloti */
const tacche = (v: number, lo: number, hi: number) => Math.max(1, Math.min(10, Math.round(1 + ((v - lo) / (hi - lo)) * 9)))

export function apriPilota(dove: HTMLElement, nome: string) {
  const c = PILOTI.find((p) => p.nome === nome), chi = PERSONE[nome]
  if (!c || !chi) return
  const daDove = document.activeElement as HTMLElement | null, el = document.createElement('div')
  const cor = PILOTI.map((p) => p.coraggio), pre = PILOTI.map((p) => p.precisione)
  const doti: [string, number][] = [
    ['coraggio', tacche(c.coraggio, Math.min(...cor), Math.max(...cor))],
    ['precisione', tacche(c.precisione, Math.min(...pre), Math.max(...pre))],
  ]
  const stile = c.coraggio >= 1.01 && c.precisione < 0.85 ? 'Tutto cuore: entra forte in curva e ogni tanto sbaglia.'
    : c.precisione >= 0.94 ? 'Pulito e preciso: esce di traiettoria di rado.'
    : c.coraggio <= 0.91 ? 'Prudente in curva: recupera dove la strada si apre.'
    : 'Regolare: spinge dove si può e non regala niente.'
  const [vinti, persi] = duelli(nome)
  const d = chi.dice
  el.className = 'impostazioni pilota-grande'
  el.innerHTML = `<div class="foglio" role="dialog" aria-modal="true" aria-label="${esc(maiuscola(nome))}" style="--tuta:${c.colore}">
    <button class="chiudi" aria-label="Chiudi">✕</button>
    <div class="pg-capo">${voltoDi(nome)}<div><small>${esc(chi.mestiere)}</small><b>${esc(maiuscola(nome))}</b><q>${esc(chi.motto)}</q></div></div>
    <div class="pg-corpo">
      <div><h3>Come guida</h3><div class="doti">${doti.map(([k, n]) => `<span class="dote" aria-label="${k}: ${n} su 10"><small>${k}</small><i style="--n:${n}"></i></span>`).join('')}</div><p>${stile}</p>
        <h3>Cosa dice</h3><p class="pg-frase">«${esc(d.via[0])}»</p><p class="pg-frase">«${esc(d.vince[0])}»</p>
        <h3>Contro di te</h3><p>${vinti + persi ? `Nelle gare in cui ti puntava: tu davanti ${vinti} ${vinti === 1 ? 'volta' : 'volte'}, ${esc(nome)} ${persi} ${persi === 1 ? 'volta' : 'volte'}.` : 'Non vi siete ancora sfidati: prima o poi ti punterà.'}</p></div>
      <div><h3>Il suo garage</h3><p class="pg-nota">Ne porta una diversa a ogni gara.</p><ul class="pg-garage">${c.garage.map((f) => `<li><img src="./auto/${f}.webp" alt="" width="240" height="150" loading="lazy"><b>${esc(AUTO[f].nome)}</b><small>${esc(AUTO[f].tipo)}</small></li>`).join('')}</ul></div>
    </div></div>`
  dove.appendChild(el)
  const chiudi = () => { removeEventListener('keydown', tasti, true); el.remove(); daDove?.focus() }
  const tasti = (e: KeyboardEvent) => {
    if (e.key === 'Escape') { e.stopPropagation(); chiudi() }
    if (e.key === 'Tab') { e.preventDefault(); el.querySelector<HTMLElement>('.chiudi')!.focus() }
  }
  addEventListener('keydown', tasti, true)
  el.addEventListener('click', (e) => { if (e.target === el) chiudi() })
  el.querySelector('.chiudi')!.addEventListener('click', chiudi)
  el.querySelector<HTMLElement>('.chiudi')!.focus()
}
