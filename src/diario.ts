// Diario di viaggio: per ogni porta una foto di strada vera, da Mapillary (CC BY-SA 4.0).
// Vie e foto sono scelte da scripts/diario-strade.py e salvate in public/piste/diario.json.
// Con VITE_MAPILLARY_TOKEN (il Client Token, in .env.local) si apre MapillaryJS e ci si
// guarda intorno; senza token resta il collegamento alla foto sul sito di Mapillary.

export interface Foto { id: string; autore: string; data: string; pano: boolean }
export interface Via { nome: string; s0: number; s1: number; foto?: Foto | null }
export interface DiarioTappa { vie: Via[]; porte: Record<string, Foto> }
const vuoto: DiarioTappa = { vie: [], porte: {} }

const TOKEN: string = import.meta.env.VITE_MAPILLARY_TOKEN ?? ''

let diario: Promise<Record<string, DiarioTappa>> | null = null
export async function caricaDiario(tappa: string): Promise<DiarioTappa> {
  diario ??= fetch('./piste/diario.json').then((r) => (r.ok ? r.json() : {})).catch(() => ({}))
  return (await diario)[tappa] ?? vuoto
}

/** La via in cui si trova chi corre (null negli incroci e nei tratti senza nome). */
export function viaA(d: DiarioTappa, s: number): Via | null {
  return d.vie.find((v) => s >= v.s0 && s < v.s1) ?? null
}

const esc = (t: string) => t.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)

function dataTesto(d: string) {
  const [a, m] = d.split('-').map(Number)
  return `${['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'][m - 1]} ${a}`
}

/** Apre la foto della porta sopra il gioco; restituisce una funzione che la chiude. */
export function apriFoto(dove: HTMLElement, nome: string, riga: string, f: Foto): () => void {
  const el = document.createElement('div')
  el.className = 'diario'
  const link = `https://www.mapillary.com/app/?pKey=${encodeURIComponent(f.id)}`
  el.innerHTML = `
    <div class="diario-foglio">
      <div class="diario-testa"><b>${esc(nome)}</b>${riga ? `<span>${esc(riga)}</span>` : ''}<button class="chiudi" aria-label="Chiudi">×</button></div>
      <div class="diario-vista">${TOKEN ? '' : `<a class="diario-link" href="${link}" target="_blank" rel="noopener">Guarda la strada vera su Mapillary ↗</a>`}</div>
      <small class="diario-crediti">Foto di <a href="https://www.mapillary.com/profile/${encodeURIComponent(f.autore)}" target="_blank" rel="noopener">${esc(f.autore || 'utente Mapillary')}</a>, ${dataTesto(f.data)} · <a href="${link}" target="_blank" rel="noopener">Mapillary</a>, CC BY-SA 4.0</small>
    </div>`
  dove.appendChild(el)
  let viewer: { remove(): void } | null = null
  let chiuso = false
  const chiudi = () => { chiuso = true; viewer?.remove(); el.remove() }
  el.querySelector('.chiudi')!.addEventListener('click', chiudi)
  el.addEventListener('click', (e) => { if (e.target === el) chiudi() })
  if (TOKEN) {
    const vista = el.querySelector<HTMLElement>('.diario-vista')!
    Promise.all([import('mapillary-js'), import('mapillary-js/dist/mapillary.css')]).then(([{ Viewer }]) => {
      if (chiuso) return
      viewer = new Viewer({ accessToken: TOKEN, container: vista, imageId: f.id, component: { cover: false } })
    }).catch(() => {
      vista.innerHTML = `<a class="diario-link" href="${link}" target="_blank" rel="noopener">Guarda la strada vera su Mapillary ↗</a>`
    })
  }
  return chiudi
}
