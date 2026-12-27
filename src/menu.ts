// La schermata d'ingresso: un manifesto della festa dei rioni sopra la scena 3D.
// Qui si costruiscono il caricamento e il menu; main.ts passa i dati e riceve le scelte.
//
// Il fondo è vivo: main.ts mette l'auto scelta al centro di `.vetrina` (un riquadro vuoto del menu)
// e ci gira intorno piano. Le frecce ◀ ▶ cambiano l'auto, i francobolli in basso cambiano tappa.
//
// Meteo: chi aggiunge le condizioni del tempo passa `meteo` (html e collegamento dei pulsanti);
// senza, al suo posto resta un `<div class="meteo-scelta">` vuoto (README § 10, schermata d'ingresso).

import { COLORI_AUTO, DESCRIZIONI_FORME, FORME, NOMI_FORME, type Forma } from './auto'
import { caratteristicheDi } from './fisica'
import type { DatiTappa } from './pista'

export type Modo = 'gara' | 'crono'
export interface VoceIndice { id: string; nome: string; numero: number | null; colore: string }

export interface DatiMenu {
  indice: VoceIndice[]
  tappa: DatiTappa
  modo: Modo
  forma: Forma
  colore: string
  record: string
  vittorie: number
  /** crediti obbligatori (licenze), già pronti come testo */
  crediti: string
  telefono: boolean
  meteo?: { html: string; collega: (radice: ParentNode) => void }
}
export interface AzioniMenu {
  tappa(id: string): void
  modo(m: Modo): void
  forma(f: Forma): void
  colore(nome: string): void
  parti(): void
  impostazioni(): void
  /** trascinamento sulla vetrina: gira la camera intorno all'auto (radianti) */
  gira(dθ: number): void
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)
const virgola = (n: number, c = 1) => n.toFixed(c).replace('.', ',')

/** Nomi dei colori per chi usa un lettore di schermo. */
const NOMI_COLORI: Record<string, string> = {
  rosso: 'Rosso', azzurro: 'Azzurro', crema: 'Crema', verde: 'Verde bosco', giallo: 'Giallo', menta: 'Menta', corallo: 'Corallo',
}

// ---------------------------------------------------------------- doti delle auto
// Da 1 a 5 pallini, ricavati dalle caratteristiche vere della fisica (fisica.ts), non inventati.
type Dote = 'velocità' | 'spunto' | 'curve'
const misura: Record<Dote, (f: Forma) => number> = {
  velocità: (f) => { const c = caratteristicheDi(f); return Math.cbrt(c.potenza / c.resistenzaAria) },
  spunto: (f) => { const c = caratteristicheDi(f); return c.spintaMax / c.massa },
  curve: (f) => { const c = caratteristicheDi(f); return (c.aderenza * c.sterzoMax * c.massa) / c.inerzia },
}
function pallini(d: Dote, f: Forma) {
  const v = FORME.map(misura[d]), min = Math.min(...v), max = Math.max(...v)
  return Math.round(1 + (4 * (misura[d](f) - min)) / (max - min || 1))
}

// ---------------------------------------------------------------- pezzi di disegno
/** Festoni di bandierine sopra la piazza: due fili che pendono, colori del rione e della festa. */
function festoni(colore: string) {
  const colori = [colore, '#f3ead6', '#e3b23c', '#2f6d8a', colore, '#f3ead6', '#7b9a4a']
  const filo = (y0: number, freccia: number, passo: number, sfasa: number) => {
    let bandiere = ''
    let i = 0
    for (let x = sfasa; x < 1200; x += passo, i++) {
      const t = x / 1200
      const y = y0 + 4 * freccia * t * (1 - t)
      const dy = 4 * freccia * (1 - 2 * t) / 1200 * passo
      bandiere += `<path d="M${x - 13} ${(y - dy / 2).toFixed(1)} L${x + 13} ${(y + dy / 2).toFixed(1)} L${x + 1} ${(y + 30).toFixed(1)} Z" fill="${colori[(i + Math.round(sfasa)) % colori.length]}" style="--i:${i}"/>`
    }
    return `<path class="filo" d="M0 ${y0} Q600 ${y0 + 2 * freccia} 1200 ${y0}" />${bandiere}`
  }
  return `<svg class="festoni" viewBox="0 0 1200 120" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
    <g class="fila uno">${filo(-6, 46, 44, 18)}</g><g class="fila due">${filo(-14, 92, 52, 40)}</g></svg>`
}

/** Montagne stilizzate (un profilo a dente di sega, non un rilievo vero) per caricamento e francobolli. */
const MONTAGNE = 'M0 46 L10 34 L16 38 L24 22 L30 30 L36 14 L41 24 L46 16 L52 28 L60 20 L68 32 L76 26 L86 38 L100 30 L100 60 L0 60 Z'

function francobollo(t: VoceIndice, scelta: boolean, i: number) {
  return `<button class="francobollo-t tappa-b ${scelta ? 'scelto' : ''}" data-t="${esc(t.id)}" style="--c:${esc(t.colore)};--i:${i}" aria-pressed="${scelta}" aria-label="Tappa ${t.numero ?? ''} ${esc(t.nome)}">
    <span class="dentelli"><span class="vignetta">
      <svg viewBox="0 0 100 60" preserveAspectRatio="none" aria-hidden="true"><rect width="100" height="60" class="cielo-f"/><path d="${MONTAGNE}" class="monti-f"/><rect y="48" width="100" height="12" class="lago-f"/></svg>
      <b>${t.numero ?? '·'}</b></span>
      <span class="nome-t">${esc(t.nome)}</span></span>
    ${scelta ? '<span class="timbro" aria-hidden="true"><svg viewBox="0 0 80 80"><circle cx="40" cy="40" r="34"/><circle cx="40" cy="40" r="25"/><path id="arco" d="M14 40 A26 26 0 0 1 66 40" fill="none" stroke="none"/><text><textPath href="#arco" startOffset="50%" text-anchor="middle">LECCO</textPath></text><text x="40" y="47" text-anchor="middle" class="via-t">VIA!</text></svg></span>' : ''}
  </button>`
}

// ---------------------------------------------------------------- caricamento
/** La schermata di caricamento: il lago di sera, le montagne, una strada che si riempie con l'auto in fondo.
 *  Con `voce` dice anche dove si va (cambio di tappa dal menu). */
export function htmlCaricamento(voce?: VoceIndice) {
  const dove = voce ? `<div class="si-va">Si va a<b>${esc(voce.nome)}</b>${voce.numero ? `<small>Tappa ${voce.numero}</small>` : ''}</div>` : '<div class="si-va vuoto"></div>'
  return `<div class="caricamento" style="${voce ? `--rione:${esc(voce.colore)}` : ''}">
    <svg class="sfondo-monti" viewBox="0 0 100 60" preserveAspectRatio="none" aria-hidden="true"><path d="${MONTAGNE}"/></svg>
    <div class="carico">
      <div class="titolo"><span class="corsivo">Il Giro</span><span class="slab">dei Rioni</span></div>
      ${dove}
      <div class="strada"><div class="conto"><i></i></div></div>
      <p>Preparo le strade…</p>
    </div></div>`
}

// ---------------------------------------------------------------- menu
/** Disegna il menu dentro `ui`; restituisce il riquadro dove main.ts mette l'auto in 3D. */
export function disegnaMenu(ui: HTMLElement, d: DatiMenu, az: AzioniMenu): HTMLElement {
  const t = d.tappa
  const salita = Math.round(Math.max(...t.percorso.map((p) => p[1])) - Math.min(...t.percorso.map((p) => p[1])))
  const tappe = [...d.indice].sort((a, b) => (a.numero ?? 99) - (b.numero ?? 99))
  let forma = d.forma, modo = d.modo
  ui.innerHTML = `
    <div class="menu" style="--rione:${esc(t.colore)}">
      ${festoni(t.colore)}
      <button class="imposta" aria-label="Impostazioni" title="Impostazioni">⚙</button>
      <header class="testata">
        <div class="occhiello">Lecco · corsa a strade chiuse</div>
        <h1 class="titolo"><span class="corsivo">Il Giro</span><span class="slab">dei Rioni</span></h1>
      </header>
      <section class="scheda-tappa" aria-label="La tappa">
        <div class="tappa-n">Tappa ${t.numero ?? ''}</div>
        <h2>${esc(t.nome)}</h2>
        <p class="sotto">${esc(t.sottotitolo)}</p>
        ${t.citazione ? `<p class="citazione">${esc(t.citazione)}</p>` : ''}
        <ul class="dati">
          <li><b>${virgola(t.lunghezza / 1000)}</b> km</li>
          <li><b>${salita}</b> m di salita</li>
          <li><b>${t.porte.length}</b> luoghi</li>
          <li class="primato"></li>
        </ul>
      </section>
      <div class="fondo-foglio" aria-hidden="true"></div>
      <div class="vetrina" aria-hidden="true"></div>
      <button class="freccia prec" data-d="-1" aria-label="Auto precedente"><span>◀</span></button>
      <button class="freccia succ" data-d="1" aria-label="Auto seguente"><span>▶</span></button>
      <section class="garage" aria-label="La tua auto">
        <span class="buco" aria-hidden="true"></span>
        <div class="nome-auto" aria-live="polite"><small></small><b></b></div>
        <p class="desc-auto"></p>
        <div class="doti"></div>
        <div class="colori" role="radiogroup" aria-label="Colore">${Object.entries(COLORI_AUTO).map(([k, c]) =>
          `<button class="colore ${k === d.colore ? 'scelto' : ''}" data-c="${k}" style="--col:${c}" role="radio" aria-checked="${k === d.colore}" aria-label="${NOMI_COLORI[k] ?? k}" title="${NOMI_COLORI[k] ?? k}"></button>`).join('')}</div>
      </section>
      <section class="opzioni">
        <div class="modi" role="radiogroup" aria-label="Modo di gioco">
          <button class="modo" data-m="gara" role="radio"><b>Gara</b><small>contro 3 piloti del rione</small></button>
          <button class="modo" data-m="crono" role="radio"><b>Cronometro</b><small>da solo, contro il tuo record</small></button>
        </div>
        <div class="meteo-posto">${d.meteo?.html ?? '<div class="meteo-scelta"></div>'}</div>
      </section>
      <nav class="francobolli" aria-label="Le tappe">${tappe.map((v, i) => francobollo(v, v.id === t.id, i)).join('')}</nav>
      <button class="parti"><span>Parti!</span>${d.telefono ? '' : '<kbd>Invio</kbd>'}</button>
      <footer class="piede">
        <p class="avviso">Gioco a strade chiuse. In città si va piano.${d.telefono ? '' : ' · <kbd>←</kbd><kbd>→</kbd> auto · <kbd>Invio</kbd> parti'}</p>
        <p class="crediti">${d.crediti}</p>
      </footer>
    </div>`
  const radice = ui.querySelector<HTMLElement>('.menu')!
  const q = <T extends HTMLElement = HTMLElement>(s: string) => radice.querySelector<T>(s)!

  // auto: nome, descrizione e doti
  const mostraAuto = () => {
    q('.nome-auto b').textContent = NOMI_FORME[forma]
    q('.nome-auto small').textContent = `La tua auto · ${FORME.indexOf(forma) + 1} di ${FORME.length}`
    const desc = DESCRIZIONI_FORME[forma]
    q('.desc-auto').textContent = desc.charAt(0).toUpperCase() + desc.slice(1)
    q('.doti').innerHTML = (['velocità', 'spunto', 'curve'] as Dote[]).map((k) => {
      const n = pallini(k, forma)
      return `<span class="dote" aria-label="${k}: ${n} su 5"><small>${k}</small><i>${'<em class="pieno"></em>'.repeat(n)}${'<em></em>'.repeat(5 - n)}</i></span>`
    }).join('')
    const nome = q('.nome-auto')
    nome.classList.remove('cambia'); void nome.offsetWidth; nome.classList.add('cambia')
  }
  const cambiaAuto = (passo: number) => {
    forma = FORME[(FORME.indexOf(forma) + passo + FORME.length) % FORME.length]
    mostraAuto()
    az.forma(forma)
  }
  // modo: evidenziato e primato (vittorie in gara, record a cronometro)
  const mostraModo = () => {
    radice.querySelectorAll<HTMLElement>('.modo').forEach((b) => {
      b.classList.toggle('scelto', b.dataset.m === modo); b.setAttribute('aria-checked', String(b.dataset.m === modo))
    })
    q('.primato').innerHTML = modo === 'gara' ? `<b>${d.vittorie}</b> ${d.vittorie === 1 ? 'vittoria' : 'vittorie'}` : `<b>${esc(d.record)}</b> record`
  }
  mostraAuto(); mostraModo()

  radice.querySelectorAll<HTMLButtonElement>('.freccia').forEach((b) => b.addEventListener('click', () => cambiaAuto(Number(b.dataset.d))))
  radice.querySelectorAll<HTMLButtonElement>('.colore').forEach((b) => b.addEventListener('click', () => {
    radice.querySelectorAll('.colore').forEach((x) => { x.classList.toggle('scelto', x === b); x.setAttribute('aria-checked', String(x === b)) })
    az.colore(b.dataset.c!)
  }))
  radice.querySelectorAll<HTMLButtonElement>('.modo').forEach((b) => b.addEventListener('click', () => {
    if (b.dataset.m === modo) return
    modo = b.dataset.m as Modo
    mostraModo()
    az.modo(modo)
  }))
  radice.querySelectorAll<HTMLButtonElement>('.francobollo-t').forEach((b) => b.addEventListener('click', () => {
    if (b.dataset.t !== t.id) az.tappa(b.dataset.t!)
  }))
  d.meteo?.collega(radice)
  q('.parti').addEventListener('click', () => az.parti())
  q('.imposta').addEventListener('click', () => az.impostazioni())

  // la tappa scelta in vista nella fila dei francobolli (senza scorrere la pagina)
  requestAnimationFrame(() => {
    const fila = q('.francobolli'), sc = q('.francobollo-t.scelto')
    if (sc) fila.scrollLeft = sc.offsetLeft - (fila.clientWidth - sc.offsetWidth) / 2
  })

  // trascinare sulla vetrina gira la camera; una strisciata veloce cambia auto
  const vetrina = q('.vetrina')
  let x0: number | null = null, xUltimo = 0, t0 = 0
  vetrina.addEventListener('pointerdown', (e) => { x0 = xUltimo = e.clientX; t0 = performance.now(); vetrina.setPointerCapture(e.pointerId) })
  vetrina.addEventListener('pointermove', (e) => {
    if (x0 === null) return
    az.gira(((e.clientX - xUltimo) / Math.max(200, vetrina.clientWidth)) * Math.PI)
    xUltimo = e.clientX
  })
  const fine = (e: PointerEvent) => {
    if (x0 === null) return
    const dx = e.clientX - x0, dt = performance.now() - t0
    if (dt < 300 && Math.abs(dx) > 60) cambiaAuto(dx < 0 ? 1 : -1)
    x0 = null
  }
  vetrina.addEventListener('pointerup', fine)
  vetrina.addEventListener('pointercancel', () => { x0 = null })

  // tastiera: ← → cambiano auto, Invio parte (non mentre è aperto un altro pannello)
  const tasti = (e: KeyboardEvent) => {
    if (!radice.isConnected) { removeEventListener('keydown', tasti); return }
    if (ui.querySelector('.impostazioni')) return
    if (e.key === 'Enter' && !(document.activeElement instanceof HTMLButtonElement && radice.contains(document.activeElement) && !document.activeElement.classList.contains('parti'))) { e.preventDefault(); az.parti() }
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') cambiaAuto(e.key === 'ArrowLeft' ? -1 : 1)
  }
  addEventListener('keydown', tasti)
  return vetrina
}
