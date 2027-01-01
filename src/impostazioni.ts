// Impostazioni del giocatore: difficoltà e aiuti alla guida, sterzo, comandi per mancini, pulsanti grandi, testo grande, meno movimento,
// vibrazione e qualità grafica. Tutto in memoria; l'aspetto passa da classi sull'elemento <html>.

import { LIVELLI, NOMI_LIVELLO, type Livello } from './assistenza'
import { MODI_STERZO, NOMI_STERZO, telefono, tocco, type Ingressi, type ModoSterzo } from './comandi'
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
    { k: 'giro.difficolta', nome: 'Difficoltà', voci: LIVELLI.map((l) => [l, NOMI_LIVELLO[l]]), nota: 'Facile: frena da sola, aiuta vicino alle transenne e gli avversari sono più lenti · Normale: guidi tu · Esperto: l’auto scappa di coda. A cronometro l’auto è uguale per tutti, perché i tempi vanno in classifica' },
    { k: 'giro.frenata', nome: 'Frenata automatica', voci: [['1', 'Sì'], ['0', 'No']], nota: 'l’auto rallenta da sola prima delle curve strette; di serie solo in Facile' },
    { k: 'giro.gas-auto', nome: 'Gas automatico', voci: [['1', 'Sì'], ['0', 'No']], nota: 'si sterza soltanto: prima delle curve strette il gas si alza da solo, e il freno lo toglie' },
    { k: 'giro.sterzo', nome: 'Sterzo', solo: 'tocco', voci: MODI_STERZO.map((m) => [m, NOMI_STERZO[m]]) },
    { k: 'giro.pedali', nome: 'Pedali quando inclini', solo: 'tocco', voci: [['0', 'Tocca lo schermo'], ['1', 'Pulsanti']], nota: 'toccando: il gas va da solo e si alza prima delle curve strette, un dito frena, due dita tirano il freno a mano' },
    { k: 'giro.sensibilita', nome: 'Sensibilità dello sterzo', solo: 'tocco', voci: [['0.7', 'Dolce'], ['1', 'Normale'], ['1.35', 'Pronta']] },
    { k: 'giro.mancino', nome: 'Comandi', solo: 'tocco', voci: [['0', 'Sterzo a sinistra'], ['1', 'Sterzo a destra']] },
    { k: 'giro.pulsanti-grandi', nome: 'Pulsanti', solo: 'tocco', voci: [['0', 'Normali'], ['1', 'Grandi']] },
    { k: 'giro.comandi-leggeri', nome: 'Comandi in gara', solo: 'tocco', voci: [['1', 'Trasparenti'], ['0', 'Pieni']], nota: 'qualche secondo dopo il via pedali e sterzo si fanno trasparenti per coprire meno la strada; sotto il dito tornano pieni' },
    ...('vibrate' in navigator ? [{ k: 'giro.vibra', nome: 'Vibrazione', solo: 'tocco', voci: [['2', 'In gara'], ['1', 'Solo negli urti'], ['0', 'No']], nota: 'in gara: anche al semaforo, all’arrivo, sulle botte della strada, sul pavé e sul bordo' } as Scelta] : []),
    { k: 'giro.vista', nome: 'Telecamera', voci: [['drone', 'Drone'], ['elicottero', 'Elicottero'], ['alto', 'Dall’alto'], ['dietro', 'Da dietro']], nota: 'da dove si guarda la gara; mentre corri si cambia dal pulsante in alto' },
    { k: 'giro.testo-grande', nome: 'Testo', voci: [['0', 'Normale'], ['1', 'Grande']] },
    { k: 'giro.meno-movimento', nome: 'Movimento', voci: [['0', 'Pieno'], ['1', 'Ridotto']], nota: 'meno scosse della telecamera e animazioni' },
    { k: 'giro.intro', nome: 'Presentazione', voci: [['1', 'Sì'], ['0', 'No']], nota: 'il volo sul percorso prima del via; si salta con un tasto' },
    { k: 'giro.stagione', nome: 'Stagione', voci: [['', 'Di oggi'], ['primavera', 'Primavera'], ['estate', 'Estate'], ['autunno', 'Autunno'], ['inverno', 'Inverno']], nota: 'boschi e prati; vale dalla prossima tappa caricata' },
    ...(telefono() ? [{ k: 'giro.risparmio', nome: 'Risparmio batteria', voci: [['', 'Automatico'], ['1', 'Sempre'], ['0', 'Mai']], nota: 'grafica leggera e 30 immagini al secondo: il telefono scalda meno e la batteria dura di più. In automatico si accende con la batteria sotto il 20% (dove il browser lo dice) o col risparmio dati; vale dalla prossima tappa caricata' } as Scelta] : []),
    { k: 'giro.qualita', nome: 'Grafica', voci: [['', 'Automatica'], ['minima', 'Minima'], ['bassa', 'Leggera'], ['media', 'Media'], ['alta', 'Alta']], nota: 'vale dalla prossima tappa caricata; Minima è per i telefoni vecchi: meno dettagli, 30 immagini al secondo' },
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
    const su = el.querySelector('.corpo')?.scrollTop ?? 0 // dopo una scelta si resta dove si era
    el.innerHTML = `<div class="foglio fisso" role="dialog" aria-label="Impostazioni">
      <div class="testa"><b>Impostazioni</b><button class="chiudi" aria-label="Chiudi">✕</button></div>
      <div class="corpo" tabindex="-1">${scelte.filter((s) => !s.solo || tocco()).map((s) => `<div class="riga"><span>${s.nome}${s.nota ? `<small>${s.nota}</small>` : ''}</span>
        <div class="voci">${s.voci.map(([v, n]) => `<button class="voce ${v === valore(s) ? 'scelta' : ''}" data-k="${s.k}" data-v="${v}" aria-pressed="${v === valore(s)}">${n}</button>`).join('')}</div></div>`).join('')}
      <p class="nota-imp">Difficoltà, frenata e gas valgono dalla prossima partenza.${tocco() ? '' : ' Tastiera: <kbd>↑</kbd><kbd>↓</kbd><kbd>←</kbd><kbd>→</kbd> o <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd>, <kbd>C</kbd> cambia telecamera, <kbd>T</kbd> torna in strada · gamepad: levetta, grilletti, Start pausa'}</p></div>
      <button class="fatto">Fatto</button></div>`
    el.querySelector('.corpo')!.scrollTop = su
    el.querySelectorAll<HTMLButtonElement>('.voce').forEach((b) => b.addEventListener('click', async () => {
      const k = b.dataset.k!, v = b.dataset.v!
      if (k === 'giro.sterzo') await ingressi.scegliSterzo(v as ModoSterzo)
      else if (k === 'giro.sensibilita') { ingressi.sensibilità = Number(v); memoria.scrivi(k, v) } else memoria.scrivi(k, v)
      applica()
      ingressi.vesti()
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
