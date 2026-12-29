// Impostazioni del giocatore: difficoltà e aiuti alla guida, sterzo, comandi per mancini, pulsanti grandi, testo grande, meno movimento,
// vibrazione e qualità grafica. Tutto in memoria; l'aspetto passa da classi sull'elemento <html>.

import { LIVELLI, NOMI_LIVELLO, type Livello } from './assistenza'
import { MODI_STERZO, NOMI_STERZO, tocco, type Ingressi, type ModoSterzo } from './comandi'
import { condividi as condividiGioco } from './condividi'
import { memoria } from './memoria'

type Scelta = { k: string; nome: string; voci: [string, string][]; solo?: 'tocco'; nota?: string }
const CLASSI: Record<string, string> = { 'giro.mancino': 'mancino', 'giro.pulsanti-grandi': 'pulsanti-grandi', 'giro.testo-grande': 'testo-grande', 'giro.meno-movimento': 'meno-movimento' }

/** Meno movimento: chiesto dal sistema operativo o scelto qui. */
export const menoMovimento = () => memoria.leggi('giro.meno-movimento') === '1'
  || (memoria.leggi('giro.meno-movimento') === null && matchMedia('(prefers-reduced-motion: reduce)').matches)

export function applica() {
  const h = document.documentElement.classList
  for (const [k, c] of Object.entries(CLASSI)) h.toggle(c, k === 'giro.meno-movimento' ? menoMovimento() : memoria.leggi(k) === '1')
}
applica()

/** Pannello delle impostazioni sopra a tutto; `chiudi` viene chiamata alla fine. */
export function apriImpostazioni(ui: HTMLElement, ingressi: Ingressi, chiudi: () => void = () => {}) {
  const scelte: Scelta[] = [
    { k: 'giro.difficolta', nome: 'Difficoltà', voci: LIVELLI.map((l) => [l, NOMI_LIVELLO[l]]), nota: 'Facile: frena da sola, aiuta vicino alle transenne e gli avversari sono più lenti · Normale: guidi tu · Esperto: l’auto scappa di coda' },
    { k: 'giro.frenata', nome: 'Frenata automatica', voci: [['1', 'Sì'], ['0', 'No']], nota: 'l’auto rallenta da sola prima delle curve strette; di serie solo in Facile' },
    { k: 'giro.gas-auto', nome: 'Gas automatico', voci: [['1', 'Sì'], ['0', 'No']], nota: 'si sterza soltanto; il freno toglie il gas' },
    { k: 'giro.sterzo', nome: 'Sterzo', solo: 'tocco', voci: MODI_STERZO.map((m) => [m, NOMI_STERZO[m]]) },
    { k: 'giro.sensibilita', nome: 'Sensibilità dello sterzo', solo: 'tocco', voci: [['0.7', 'Dolce'], ['1', 'Normale'], ['1.35', 'Pronta']] },
    { k: 'giro.mancino', nome: 'Comandi', solo: 'tocco', voci: [['0', 'Sterzo a sinistra'], ['1', 'Sterzo a destra']] },
    { k: 'giro.pulsanti-grandi', nome: 'Pulsanti', solo: 'tocco', voci: [['0', 'Normali'], ['1', 'Grandi']] },
    ...('vibrate' in navigator ? [{ k: 'giro.vibra', nome: 'Vibrazione negli urti', solo: 'tocco', voci: [['1', 'Sì'], ['0', 'No']] } as Scelta] : []),
    { k: 'giro.testo-grande', nome: 'Testo', voci: [['0', 'Normale'], ['1', 'Grande']] },
    { k: 'giro.meno-movimento', nome: 'Movimento', voci: [['0', 'Pieno'], ['1', 'Ridotto']], nota: 'meno scosse della telecamera e animazioni' },
    { k: 'giro.intro', nome: 'Presentazione', voci: [['1', 'Sì'], ['0', 'No']], nota: 'il volo sul percorso prima del via; si salta con un tasto' },
    { k: 'giro.stagione', nome: 'Stagione', voci: [['', 'Di oggi'], ['primavera', 'Primavera'], ['estate', 'Estate'], ['autunno', 'Autunno'], ['inverno', 'Inverno']], nota: 'boschi e prati; vale dalla prossima tappa caricata' },
    { k: 'giro.qualita', nome: 'Grafica', voci: [['', 'Automatica'], ['bassa', 'Leggera'], ['media', 'Media'], ['alta', 'Alta']], nota: 'vale dalla prossima tappa caricata' },
  ]
  const valore = (s: Scelta) => {
    if (s.k === 'giro.sterzo') return ingressi.modoSterzo
    if (s.k === 'giro.sensibilita') return String(ingressi.sensibilità)
    if (s.k === 'giro.meno-movimento') return menoMovimento() ? '1' : '0'
    if (s.k === 'giro.difficolta') return livelloScelto()
    if (s.k === 'giro.frenata') return frenataAutomatica(livelloScelto()) ? '1' : '0'
    if (s.k === 'giro.gas-auto') return gasAutomatico() ? '1' : '0'
    return memoria.leggi(s.k) ?? s.voci[0][0]
  }
  const el = document.createElement('div')
  el.className = 'impostazioni'
  const disegna = () => {
    el.innerHTML = `<div class="foglio" role="dialog" aria-label="Impostazioni">
      <div class="testa"><b>Impostazioni</b><button class="chiudi" aria-label="Chiudi">✕</button></div>
      ${scelte.filter((s) => !s.solo || tocco()).map((s) => `<div class="riga"><span>${s.nome}${s.nota ? `<small>${s.nota}</small>` : ''}</span>
        <div class="voci">${s.voci.map(([v, n]) => `<button class="voce ${v === valore(s) ? 'scelta' : ''}" data-k="${s.k}" data-v="${v}" aria-pressed="${v === valore(s)}">${n}</button>`).join('')}</div></div>`).join('')}
      <p class="nota-imp">Difficoltà, frenata e gas valgono dalla prossima partenza.${tocco() ? '' : ' Tastiera: <kbd>↑</kbd><kbd>↓</kbd><kbd>←</kbd><kbd>→</kbd> o <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd>, <kbd>T</kbd> torna in strada · gamepad: levetta, grilletti, Start pausa'}</p>
      <button class="fatto">Fatto</button></div>`
    el.querySelectorAll<HTMLButtonElement>('.voce').forEach((b) => b.addEventListener('click', async () => {
      const k = b.dataset.k!, v = b.dataset.v!
      if (k === 'giro.sterzo') await ingressi.scegliSterzo(v as ModoSterzo)
      else if (k === 'giro.sensibilita') { ingressi.sensibilità = Number(v); memoria.scrivi(k, v) } else memoria.scrivi(k, v)
      applica()
      disegna()
    }))
    el.querySelector('.chiudi')!.addEventListener('click', fine)
    el.querySelector('.fatto')!.addEventListener('click', fine)
  }
  const fine = () => { el.remove(); chiudi() }
  disegna()
  ui.appendChild(el)
}

/** Livello di difficoltà, se non scelto: «Normale» sul computer, «Facile» col dito, che è meno preciso. */
export const livelloScelto = (): Livello => {
  const l = new URLSearchParams(location.search).get('livello') || memoria.leggi('giro.difficolta')
  return LIVELLI.includes(l as Livello) ? (l as Livello) : tocco() ? 'facile' : 'normale'
}
/** Frenata automatica prima delle curve: se non scelta, solo in «Facile». */
export const frenataAutomatica = (l: Livello) => { const s = memoria.leggi('giro.frenata'); return s ? s === '1' : l === 'facile' }
/** Gas automatico: spento di serie (si accende nelle impostazioni). */
export const gasAutomatico = () => memoria.leggi('giro.gas-auto') === '1'

/** Qualità scelta nelle impostazioni (vuota = automatica). */
export const qualitàScelta = () => memoria.leggi('giro.qualita') || ''

/** Condivide il tempo a fine gara, con il link al gioco: vedi `condividi` in src/condividi.ts. */
export async function condividi(testo: string): Promise<'condiviso' | 'copiato' | 'no'> {
  const esito = await condividiGioco({ testo })
  return esito === 'annullato' ? 'no' : esito
}
