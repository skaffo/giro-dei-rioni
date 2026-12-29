// Le montagne di Lecco nella presentazione: il panorama vero (rilievo TINITALY a 10 m e foto Sentinel-2, disegnato da
// scripts/panorama-cime.py come lo si vede dalla cima del Moregallo) con i nomi al loro posto. Ogni cima porta alla gara da cui la si ha davvero davanti, calcolata sul rilievo lungo il percorso.
// `x` e `y` sono in centesimi della foto `public/landing/cime.webp`: se si rifà la foto vanno rimisurati.

export interface Cima { id: string; nome: string; altro?: string; quota: string; x: number; y: number; testo: string; gara: string; /** il cartellino sta più in basso e a sinistra dell'asta, per non toccare i vicini */ basso?: boolean }

export const CIME: Cima[] = [
  { id: 'grignone', nome: 'Grignone', altro: 'Grigna Settentrionale', quota: '2.410', x: 6.02, y: 31.2, gara: 'somasca-maggiana', testo: 'La più alta. Poco sotto la croce c’è il rifugio Brioschi: la prima capanna è del 1895.' },
  { id: 'grignetta', nome: 'Grignetta', altro: 'Grigna Meridionale', quota: '2.177', x: 14.3, y: 30.4, gara: 'ballabio-resinelli', testo: 'Guglie, canali e vie di roccia. Ci sono cresciuti Riccardo Cassin e i Ragni di Lecco.' },
  { id: 'campelli', nome: 'Zuccone Campelli', quota: '2.161', x: 29.43, y: 40.4, gara: 'ballabio-premana', testo: 'Sta sopra i Piani di Bobbio, dove la Valsassina confina con la Bergamasca.' },
  { id: 'duemani', nome: 'Due Mani', quota: '1.666', x: 37.79, y: 42.9, basso: true, gara: 'laorca', testo: 'Il monte che riempie il fondo della strada salendo da Laorca. Separa la città dalla Valsassina.' },
  { id: 'sanmartino', nome: 'San Martino', quota: '1.090', x: 42.65, y: 61.9, gara: 'pescarenico', testo: 'La parete a picco sulla città. Manzoni la nomina all’inizio dei Promessi sposi, accanto al Resegone.' },
  { id: 'resegone', nome: 'Resegone', quota: '1.875', x: 57.68, y: 40.8, gara: 'acquate', testo: '«Dai molti suoi cocuzzoli in fila, che in vero lo fanno somigliare a una sega». Lo scrive Manzoni, e a Lecco lo sanno tutti.' },
  { id: 'magnodeno', nome: 'Magnodeno', quota: '1.241', x: 68.71, y: 50.9, gara: 'castello', testo: 'Il balcone sopra i rioni. In cima ci sono una grande croce e il bivacco degli alpini.' },
  { id: 'barro', nome: 'Monte Barro', quota: '922', x: 89.89, y: 62.9, gara: 'belledo', testo: 'La più bassa e la più facile da salire. È un parco, e ai Piani di Barra c’era un villaggio dei Goti.' },
]

export const sezioneCime = (nomeGara: (id: string) => string) => `<section class="l-cime"><div class="l-cime-testa"><h2>Le montagne sono quelle vere</h2><p>Otto cime viste dal Moregallo, disegnate dal rilievo e dalle foto del satellite. Toccane una.</p></div>
      <div class="l-cime-vista" tabindex="-1"><div><img src="./landing/cime.webp" alt="Il panorama dalla cima del Moregallo: le Grigne a sinistra, il Resegone al centro, il lago e il Monte Barro a destra" width="2800" height="659" loading="lazy" decoding="async">
        ${CIME.map((c) => `<button data-cima="${c.id}"${c.basso ? ' class="a-sinistra"' : ''} aria-pressed="${c.id === 'resegone'}" style="left:${c.x}%;--y:${c.y}%${c.basso ? ';--giu:22%' : ''}"><b>${c.nome}</b><i>${c.quota} m</i></button>`).join('')}</div></div>
      <div class="l-cima" aria-live="polite">${CIME.map((c) => `<div data-scheda="${c.id}"${c.id === 'resegone' ? '' : ' hidden'}><h3>${c.nome}<span>${c.quota} m</span></h3><p>${c.altro ? `<b>${c.altro}.</b> ` : ''}${c.testo}</p><button data-t="${c.gara}">Corri a vederla: ${nomeGara(c.gara)}</button></div>`).join('')}</div></section>`

/** Toccando un nome cambia la scheda; sul telefono il panorama scorre e la cima scelta va al centro. */
export function attivaCime(el: HTMLElement) {
  const vista = el.querySelector<HTMLElement>('.l-cime-vista')!, bottoni = [...vista.querySelectorAll<HTMLElement>('[data-cima]')]
  const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches
  const centra = (b: HTMLElement, dolce: boolean) => vista.scrollTo({ left: b.offsetLeft - vista.clientWidth / 2, behavior: dolce && !calmo ? 'smooth' : 'auto' })
  for (const b of bottoni) b.addEventListener('click', () => {
    for (const x of bottoni) x.setAttribute('aria-pressed', String(x === b))
    el.querySelectorAll<HTMLElement>('[data-scheda]').forEach((s) => { s.hidden = s.dataset.scheda !== b.dataset.cima })
    centra(b, true)
  })
  centra(bottoni.find((b) => b.getAttribute('aria-pressed') === 'true')!, false)
}
