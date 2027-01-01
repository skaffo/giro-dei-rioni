// «Come si gioca» e crediti in una finestra sola, aperta dal menu e dalla landing.

import { tocco } from './comandi'
import { conContatto, scrivi } from './contatti'
import { COPPE } from './coppa'
import { disegnoCoppa } from './coppe-disegni'
import { frecciaNota, type Nota } from './rally'
import { tuttiGliAutori } from './facciate'
import { menoMovimento } from './impostazioni'
import { creditiLuoghi } from './luoghi'

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)
const link = (u: string, t: string) => `<a href="${u}" target="_blank" rel="noopener">${t}</a>`
const tabella = (r: [string, string][]) => `<dl>${r.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>`
const k = (...t: string[]) => t.map((x) => `<kbd>${x}</kbd>`).join('')

export type Scheda = 'gioco' | 'crediti' | 'locali'

/** I capitoli della guida: si salta dall'uno all'altro coi pulsanti in cima. */
const CAPITOLI = ['Le corse', 'Guidare', 'Telecamere', 'Le curve', 'Il tempo', 'Coppe e auto', 'Classifica'] as const
const VISTE: [string, string, string][] = [['drone', 'Drone', 'Alto dietro l’auto: si vedono le curve in arrivo e chi hai vicino.'], ['elicottero', 'Elicottero', 'Ti segue di fianco e gira con la strada, come in tivù.'],
  ['alto', 'Dall’alto', 'A piombo sulla strada: la più facile per prendere le misure.'], ['dietro', 'Da dietro', 'Bassa, dietro al baule: la più veloce da vivere, la meno comoda in curva.']]
const GRADI: [number, string][] = [[0, 'Tornante'], [1, 'Strettissima'], [2, 'Molto stretta'], [3, 'Stretta'], [4, 'Media'], [5, 'Larga'], [6, 'Quasi dritta']]

function gioco() {
  const tasti = `${tabella([
    ['Gas e freno', `${k('↑', '↓')} o ${k('W', 'S')}`], ['Sterzo', `${k('←', '→')} o ${k('A', 'D')}`], ['Freno a mano', k('Spazio')],
    ['Cambia telecamera', k('C')], ['Torna in strada', k('T')], ['Ricomincia', k('R')], ['Pausa', `${k('P')} o ${k('Esc')}`], ['Suoni del gioco', k('M')], ['Radio, e stazione seguente', k('N')]])}
    <h4>Col joypad</h4>${tabella([['Sterzo', 'levetta sinistra o croce'], ['Gas e freno', 'grilletti'], ['Freno a mano', 'X o dorsale destro'], ['Cambia telecamera', 'Select'], ['Pausa', 'Start']])}`
  const dita = `${tabella([['Sterzo', 'frecce a sinistra'], ['Gas, freno e freno a mano', 'pulsanti a destra'], ['Torna in strada, telecamera, pausa', 'in alto a destra']])}
    <p>Nelle impostazioni puoi sterzare trascinando il dito o inclinando il telefono, e lasciare il gas in automatico. Sui telefoni Android il telefono vibra al semaforo, al traguardo e quando l’auto passa sul pavé o tocca il bordo: si regola o si spegne sempre nelle impostazioni.</p>`
  const suLaRadio = `<h4>La radio</h4><p>Si sceglie dal menu, in gara o in pausa, e si sente in gara: ci sono le stazioni italiane in diretta. Se preferisci la tua musica, scegli «La tua musica» e falla partire da Spotify o da un’altra app. La radio e i suoni del gioco hanno ognuno il suo volume: puoi tenere anche uno solo dei due. Il gioco ricorda la tua stazione. La radio consuma dati e si collega all’emittente solo quando è accesa.</p>`
  const testi: Record<typeof CAPITOLI[number], string> = {
    'Le corse': `<dl class="g-modi">
      <div><dt>Gara</dt><dd>In otto, contro sette piloti estratti fra venti. La qualifica, i primi settecento metri circa, decide chi parte davanti. Uno ce l’ha con te: battilo tre volte e in carriera ti lascia la sua auto.</dd></div>
      <div><dt>Cronometro</dt><dd>Da soli contro il tuo record, con la tua auto migliore che corre accanto come un fantasma. Qui i tempi vanno in classifica.</dd></div>
      <div><dt>Coppa</dt><dd>Più gare di fila contro gli stessi avversari. Punti a ogni arrivo, chi è in testa parte in fondo e l’ultima gara vale doppio.</dd></div>
      <div><dt>Sfida del giorno</dt><dd>Ogni giorno una strada, un’auto e un tempo uguali per tutti. A mezzanotte cambia.</dd></div>
      <div><dt>Sfida un amico</dt><dd>Dopo un cronometro mandi un link: chi lo apre corre contro il tuo tempo, sulla stessa strada.</dd></div>
      <div><dt>Contro un amico, in diretta</dt><dd>Dal menu crei la corsa e mandi il link: quando il tuo amico accetta, partite affiancati e correte insieme, ognuno dal suo schermo. Si fa sui sedici rioni e non dà punti.</dd></div></dl>
      <p>Le gare <b>dalla 17 in poi</b> sono extra, le più lunghe: escono dalla città e passano da un pezzo di strada all’altro. Mentre il gioco carica il pezzo seguente, e nelle gallerie che non si corrono, il cronometro si ferma. Nella <b>40</b> invece le gallerie si corrono tutte: dentro si accendono i fari.</p>
      <p>Gli <b>archi dei luoghi</b> lungo la strada danno una cartolina. A cronometro tolgono anche mezzo secondo, se ci passi senza aver appena urtato qualcosa.</p>`,
    Guidare: `${tocco() ? dita : tasti}${suLaRadio}
      <h4>Per andare più forte</h4><ul><li>Frena prima della curva, a ruote dritte, e torna sul gas quando vedi l’uscita.</li><li>Entra largo, passa vicino all’interno ed esci largo: la curva diventa meno stretta.</li><li>Il freno a mano serve nei tornanti: un colpo breve mentre sterzi e l’auto gira su sé stessa.</li><li>Le transenne fermano. Strusciarle costa meno che prenderle di muso, evitarle costa zero.</li></ul>
      <h4>Difficoltà</h4>${tabella([['Facile', 'l’auto frena da sola prima delle curve strette e ti aiuta vicino alle transenne; gli avversari vanno più piano'], ['Normale', 'guidi tu'], ['Esperto', 'l’auto scappa di coda, le transenne fanno male e gli avversari spingono']])}`,
    Telecamere: `<p>Si cambia mentre corri, ${tocco() ? 'col pulsante in alto a destra' : `con ${k('C')} o col pulsante in alto a destra`}, oppure dalla pausa e dalle impostazioni.</p>
      <div class="g-viste">${VISTE.map(([f, n, t]) => `<figure><img src="./guida/vista-${f}.webp" alt="La gara vista con la telecamera ${n}" width="560" height="350" loading="lazy" decoding="async"><figcaption><b>${n}</b>${t}</figcaption></figure>`).join('')}</div>`,
    'Le curve': `<p>Nelle gare lunghe un navigatore ti dice in alto la prossima curva. La freccia mostra il verso, il numero quanto è stretta: più è basso, più devi frenare.</p>
      <div class="g-curve">${GRADI.map(([g, n]) => `<div>${frecciaNota({ grado: g, verso: 1 } as Nota)}<b>${g || 'T'}</b><span>${n}</span></div>`).join('')}</div>`,
    'Il tempo': `<p>Scegli tu che tempo fa, oppure <b>Adesso a Lecco</b>: il gioco prende il meteo vero di quel posto, in questo momento.</p>
      ${tabella([['Sole, tramonto, notte', 'strada asciutta, tutta la tenuta'], ['Nebbia', 'asfalto umido: si perde poco, ma le curve arrivano all’improvviso'], ['Pioggia e temporale', 'le gomme tengono circa il 15% in meno: frena prima'], ['Neve', 'circa il 30% in meno: gas dolce e niente colpi di sterzo']])}`,
    'Coppe e auto': `<p>In <b>carriera</b> parti con quattro auto e le altre le vinci: una da ogni gara fino alla 21, una da quattro delle coppe, una da ogni pilota battuto tre volte, le altre col numero di gare diverse vinte. In <b>libera</b> sono tutte aperte.</p>
      <p>Ogni gara e ogni coppa vinta regala anche il suo disegno per la carrozzeria: i merli del castello, le onde del lago, i denti del Resegone. </p>
      <p>In <b>officina</b> si montano i premi: vernici, cerchi, fumo colorato, fiamme, luci, neon e oggetti da mettere sul tetto. Sotto a ognuno c’è scritto come si vince. Il numero di gara e i 24 colori sono già tuoi. È solo bellezza, l’auto va uguale.</p>
      <div class="g-coppe">${COPPE.map((c) => `<div>${disegnoCoppa(c.id)}<b>${esc(c.nome)}</b><span>${c.gare.length} gare</span></div>`).join('')}</div>`,
    Classifica: `<p>Ce ne sono due. I <b>punti</b> si fanno nelle gare contro i piloti e nelle coppe: 10 al primo, poi 8, 6, 5, 4, 3, 2 e 1. In Normale valgono il doppio, in Esperto il triplo, e una coppa vale tre gare. I <b>tempi</b> si fanno a cronometro. Di ogni gara e di ogni coppa resta il tuo risultato migliore.</p>
      ${tabella([['Punti', 'la somma di gare e coppe'], ['Tempi', 'la media dei tuoi posti a cronometro: più è bassa, meglio è. Si entra con un tempo in almeno cinque gare'], ['Gare', 'i più veloci di ogni strada'], ['Oggi', 'la sfida del giorno, a parte'], ['Tu', 'dove sei in testa, i tuoi record e chi hai davanti']])}
      <p>I tempi sono una classifica sola per tutti i livelli: a cronometro l’auto tiene la strada allo stesso modo in Facile, Normale ed Esperto. Gli aiuti evitano errori, non fanno andare più forte.</p>
      <p>I tempi impossibili (più veloci di quanto le strade permettano) vengono guardati e tolti. A fine corsa il gioco manda anche, senza il tuo nome, su che telefono o computer giochi e quanto va fluido: serve a renderlo più leggero dove fatica.</p>`,
  }
  return `<nav class="g-indice" aria-label="Capitoli">${CAPITOLI.map((c, i) => `<button data-cap="${i}">${c}</button>`).join('')}</nav>
    ${CAPITOLI.map((c, i) => `<section class="g-cap" id="guida-${i}"><h3 tabindex="-1">${c}</h3>${testi[c]}</section>`).join('')}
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
    ['La luna', `foto di Gregory H. Revera (${link('https://commons.wikimedia.org/wiki/File:FullMoon2010.jpg', 'Wikimedia Commons')}), ${link('https://creativecommons.org/licenses/by-sa/3.0/deed.it', 'CC BY-SA 3.0')}, ritagliata`],
    ['Le stelle', `${link('http://tdc-www.harvard.edu/catalogs/bsc5.html', 'Yale Bright Star Catalogue')}, 5ª edizione (Hoffleit e Warren), dominio pubblico`],
    ['Meteo «Adesso a Lecco»', `${link('https://open-meteo.com/', 'Meteo: Open-Meteo.com')}, ${link('https://creativecommons.org/licenses/by/4.0/deed.it', 'CC BY 4.0')}`],
    ['Colori del territorio e delle montagne', 'contiene dati Copernicus Sentinel modificati 2025'],
    ['Facciate, arredo e foto delle strade', `${link('https://www.mapillary.com', 'Mapillary')}, ${link('https://creativecommons.org/licenses/by-sa/4.0/deed.it', 'CC BY-SA 4.0')}<span class="autori"></span>`],
    ['Bar, caffè e ristoranti', `${link('https://overturemaps.org', 'Overture Maps Foundation')}, luoghi, ${link('https://cdla.dev/permissive-2-0/', 'CDLA Permissive 2.0')}`],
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
    el.querySelectorAll<HTMLElement>('[data-cap]').forEach((b) => b.addEventListener('click', () => {
      const corpo = el.querySelector<HTMLElement>('.corpo')!, cap = el.querySelector<HTMLElement>(`#guida-${b.dataset.cap}`)!, indice = el.querySelector<HTMLElement>('.g-indice')!
      corpo.scrollTo({ top: corpo.scrollTop + cap.getBoundingClientRect().top - corpo.getBoundingClientRect().top - indice.offsetHeight, behavior: menoMovimento() ? 'auto' : 'smooth' })
      cap.querySelector<HTMLElement>('h3')!.focus({ preventScroll: true })
    }))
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
