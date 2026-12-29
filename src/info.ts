// «Come si gioca» e crediti in una finestra sola, aperta dal menu e dalla landing.

import { tocco } from './comandi'
import { conContatto, scrivi } from './contatti'
import { tuttiGliAutori } from './facciate'
import { creditiLuoghi } from './luoghi'

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)
const link = (u: string, t: string) => `<a href="${u}" target="_blank" rel="noopener">${t}</a>`
const tabella = (r: [string, string][]) => `<dl>${r.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>`
const k = (...t: string[]) => t.map((x) => `<kbd>${x}</kbd>`).join('')

export type Scheda = 'gioco' | 'crediti' | 'locali'

function gioco() {
  const tasti = `<h3>Tastiera</h3>${tabella([
    ['Gas e freno', `${k('↑', '↓')} o ${k('W', 'S')}`], ['Sterzo', `${k('←', '→')} o ${k('A', 'D')}`], ['Freno a mano', k('Spazio')],
    ['Cambia vista: drone, dall’alto, da dietro', k('C')], ['Torna in strada', k('T')], ['Ricomincia', k('R')], ['Pausa', k('P')], ['Audio', k('M')]])}
    <h3>Gamepad</h3>${tabella([['Sterzo', 'levetta sinistra o croce'], ['Gas e freno', 'grilletti'], ['Freno a mano', 'X o dorsale destro'], ['Cambia vista', 'Select'], ['Pausa', 'Start']])}`
  const dita = `<h3>Sul telefono</h3>${tabella([['Sterzo', 'frecce a sinistra'], ['Gas, freno e freno a mano', 'pulsanti a destra'], ['Cambia vista, pausa, torna in strada', 'in alto a destra']])}
    <p>Nelle impostazioni si può sterzare trascinando il dito o inclinando il telefono, e lasciare il gas in automatico.</p>`
  return `<p>In <b>Gara</b> si corre in otto, contro sette piloti estratti fra quindici (ognuno con un'auto diversa): la qualifica, sui primi settecento metri circa, decide chi parte davanti. In <b>Cronometro</b> si corre contro il tuo record. Ogni arco di un luogo dà una cartolina; a cronometro, se ci passi senza aver appena urtato qualcosa, toglie anche mezzo secondo.</p>
    <p>Le gare <b>dalla 17 alla 20</b> sono extra, le più lunghe: tre fuori città e la Manzoniana, il giro della Camminata Manzoniana. In Gara i sette piloti sono in strada con te, in Cronometro si parte da soli e vince il tempo più basso. Fra un settore e l’altro il gioco carica la strada seguente e il cronometro si ferma. In alto ci sono le note del navigatore: il numero dice quanto è stretta la curva, da 1 (strettissima) a 6 (quasi dritta), la T è un tornante.</p>
    ${tocco() ? dita : tasti}
    <p class="avviso">Nel gioco le strade sono chiuse. In città si va piano.</p>`
}

/** Per chi ha un'attività e vuole comparire nel gioco. */
const locali = () => `<p>Le strade del gioco sono quelle vere, e lungo le strade vere ci sono i locali veri. Se hai un’attività in provincia di Lecco può starci anche la tua.</p>
    ${tabella([['Un cartellone', 'a bordo strada nella gara che scegli, accanto ai detti lecchesi'], ['Il tuo locale', 'bar, ristorante, negozio o officina al suo posto sulla strada, con l’insegna']])}
    <p>Scrivi come si chiama, dove si trova e che cosa ti piacerebbe. Le pubblicità nel gioco si riconoscono sempre come tali.</p>
    <button class="fatto scrivi">Scrivi a Skaffo</button><p class="scrivi-nota" role="status"></p>`

function crediti() {
  return `<p><b>Quel Ramo</b> è realizzato da Skaffo.<br>© 2026 Skaffo. Dati, foto e programmi elencati qui sotto restano dei loro autori, con le loro licenze.</p>${tabella([
    ['Strade ed edifici', `© ${link('https://www.openstreetmap.org/copyright', 'OpenStreetMap contributors')}, ODbL, tramite Overture Maps`],
    ['Altezze e usi delle case, larghezza delle strade', `${link('https://www.geoportale.regione.lombardia.it', 'Regione Lombardia')}, Database Geo-Topografico, ${link('https://creativecommons.org/licenses/by/4.0/deed.it', 'CC BY 4.0')}`],
    ['Rilievo e montagne', `${link('https://tinitaly.pi.ingv.it', 'TINITALY')}, INGV, ${link('https://creativecommons.org/licenses/by/4.0/deed.it', 'CC BY 4.0')}; Terrarium, Mapzen / AWS Open Data`],
    ['Meteo «Adesso a Lecco»', `${link('https://open-meteo.com/', 'Meteo: Open-Meteo.com')}, ${link('https://creativecommons.org/licenses/by/4.0/deed.it', 'CC BY 4.0')}`],
    ['Colori del territorio e delle montagne', 'contiene dati Copernicus Sentinel modificati 2025'],
    ['Facciate, arredo e foto delle strade', `${link('https://www.mapillary.com', 'Mapillary')}, ${link('https://creativecommons.org/licenses/by-sa/4.0/deed.it', 'CC BY-SA 4.0')}<span class="autori"></span>`],
    ['Auto, pubblico e oggetti', 'modelli generati con Meshy'],
    ['Paesi attorno alle gare', `© ${link('https://www.openstreetmap.org/copyright', 'OpenStreetMap contributors')}, ODbL, tramite Overture Maps`],
    ['Storie dei rioni', `schede dei rioni del Comune di Lecco, scritte con le scuole primarie, e ${link('https://leccotourism.it', 'leccotourism.it')}`],
    ['Luoghi simbolo', `modelli generati con Meshy da foto di ${link('https://commons.wikimedia.org', 'Wikimedia Commons')}: ${creditiLuoghi()}`],
    ['Motore 3D ed effetti', 'three.js (MIT), postprocessing (Zlib), N8AO (CC0)'],
    ['Detti sui cartelloni', 'tradizione popolare, dalle raccolte di Lecco Channel e LeccoToday'],
    ['Carattere', 'Barlow Condensed, SIL Open Font License 1.1']])}`
}

/** Apre la finestra dentro `dove`; Esc, ✕ o un clic fuori la chiudono. */
export function apriInfo(dove: HTMLElement, scheda: Scheda = 'gioco') {
  const prima = document.activeElement as HTMLElement | null, el = document.createElement('div')
  el.className = 'impostazioni info'
  const disegna = () => {
    el.innerHTML = `<div class="foglio fisso" role="dialog" aria-modal="true" aria-label="${scheda === 'gioco' ? 'Come si gioca' : scheda === 'locali' ? 'Il tuo locale nel gioco' : 'Crediti'}">
      <div class="testa"><div class="schede" role="tablist">
        ${([['gioco', 'Come si gioca'], ['crediti', 'Crediti'], ...(conContatto ? [['locali', 'Il tuo locale'] as const] : [])] as const).map(([id, n]) => `<button role="tab" data-s="${id}" aria-selected="${id === scheda}">${n}</button>`).join('')}</div>
        <button class="chiudi" aria-label="Chiudi">✕</button></div>
      <div class="corpo" tabindex="-1">${scheda === 'gioco' ? gioco() : scheda === 'locali' ? locali() : crediti()}</div></div>`
    el.querySelectorAll<HTMLButtonElement>('[role=tab]').forEach((b) => b.addEventListener('click', () => { scheda = b.dataset.s as Scheda; disegna(); el.querySelector<HTMLElement>(`[data-s=${scheda}]`)!.focus() }))
    el.querySelector('.chiudi')!.addEventListener('click', chiudi)
    el.querySelector('.scrivi')?.addEventListener('click', () => { if (!scrivi()) el.querySelector('.scrivi-nota')!.textContent = 'Indirizzo ancora da mettere in src/contatti.ts: sul sito questa scheda non si vede.' })
    const autori = el.querySelector('.autori')
    if (autori) void tuttiGliAutori().then((a) => { if (a.length) autori.innerHTML = `. Foto di ${a.map(esc).join(', ')}` })
  }
  const chiudi = () => { el.remove(); removeEventListener('keydown', tasti, true); prima?.focus() }
  const tasti = (e: KeyboardEvent) => {
    if (e.key === 'Escape') { e.stopPropagation(); chiudi() }
    if (e.key !== 'Tab') return
    const f = [...el.querySelectorAll<HTMLElement>('button, a')], i = f.indexOf(document.activeElement as HTMLElement)
    if (e.shiftKey ? i <= 0 : i === f.length - 1) { e.preventDefault(); f[e.shiftKey ? f.length - 1 : 0].focus() }
  }
  el.addEventListener('click', (e) => { if (e.target === el) chiudi() })
  addEventListener('keydown', tasti, true)
  disegna()
  dove.appendChild(el)
  el.querySelector<HTMLElement>('.chiudi')!.focus()
}
