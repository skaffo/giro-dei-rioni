// Gli indirizzi dentro il gioco: ogni foglio del menu ha il suo (?classifica, ?officina, ?pilota, ?auto, ?gare,
// ?impostazioni, ?aiuto, ?radio), la gara scelta sta in ?tappa= e la sfida del giorno in ?giorno. Così il tasto
// «indietro» del telefono chiude il foglio aperto invece di uscire dal gioco, e un indirizzo copiato riapre lo stesso posto.
// Si guarda solo chi entra ed esce come figlio diretto di #interfaccia e #landing (niente sottoalbero: in gara l'HUD si
// riscrive di continuo). Sono parametri e non percorsi: GitHub Pages serve sempre la stessa pagina.

interface Vista { nome: string; foglio: string; apri: string }
const VISTE: Vista[] = [
  { nome: 'classifica', foglio: '.classifiche', apri: '.tutti-tempi' },
  { nome: 'gare', foglio: '.gare-foglio', apri: '.apri-gare' },
  { nome: 'auto', foglio: '.parco:not(.gare-foglio)', apri: '.apri-parco' },
  { nome: 'officina', foglio: '.officina', apri: '.apri-officina' },
  { nome: 'pilota', foglio: '.crea', apri: '.strumenti [data-mio], .l-pilota, [data-mio]' },
  { nome: 'impostazioni', foglio: '.impostazioni:not(.info):not(.radio-foglio):not(.arriva-profilo)', apri: '.imposta' },
  { nome: 'aiuto', foglio: '.impostazioni.info', apri: '.aiuto' },
  { nome: 'radio', foglio: '.impostazioni.radio-foglio', apri: '.apri-radio' },
]
const NOMI = VISTE.map((v) => v.nome)

/** il foglio dell'indirizzo, se c'è */
export const nellIndirizzo = (q = new URLSearchParams(location.search)) => NOMI.find((n) => q.has(n)) ?? null
const conVista = (nome: string | null) => {
  const q = new URLSearchParams(location.search)
  for (const n of NOMI) q.delete(n)
  if (nome) q.set(nome, '')
  const s = q.toString().replace(/=(&|$)/g, '$1')
  return location.pathname + (s ? `?${s}` : '') + location.hash
}

/** Il foglio aperto in cima, fra i figli diretti di #interfaccia e #landing. */
function aperto(): { v: Vista; el: Element } | null {
  for (const id of ['interfaccia', 'landing']) {
    const radice = document.getElementById(id)
    if (!radice || (radice as HTMLElement).hidden) continue
    const figli = [...radice.children].reverse()
    for (const el of figli) { const v = VISTE.find((x) => el.matches(x.foglio)); if (v) return { v, el } }
  }
  return null
}

function chiudi(el: Element) {
  const b = el.querySelector<HTMLElement>(':scope .chiudi, :scope .chiudi-prima, :scope [aria-label="Chiudi"]')
  if (b) b.click()
  else dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
}

let ultimo: string | null = null, tornando = false

/** Da chiamare una volta, quando l'interfaccia c'è. `pronto` dice se il menu è aperto (per riaprire un foglio dall'indirizzo). */
export function seguiIndirizzi() {
  const guarda = () => {
    const a = aperto(), ora = a?.v.nome ?? null
    if (ora === ultimo) return
    const prima = ultimo; ultimo = ora
    const qui = nellIndirizzo()
    if (ora && qui !== ora) history.pushState({ vista: ora }, '', conVista(ora))
    else if (!ora && prima && qui === prima) {
      // chiuso con ✕: se l'abbiamo messo noi si torna indietro, se veniva da un link si toglie e basta
      if (history.state?.vista === prima) { tornando = true; history.back() } else history.replaceState(null, '', conVista(null))
    }
  }
  const mo = new MutationObserver(guarda)
  for (const id of ['interfaccia', 'landing']) { const r = document.getElementById(id); if (r) mo.observe(r, { childList: true }) }
  addEventListener('popstate', () => {
    if (tornando) { tornando = false; return }
    const voglio = nellIndirizzo(), a = aperto()
    if (a && a.v.nome !== voglio) chiudi(a.el)
    if (voglio && (!a || a.v.nome !== voglio)) apri(voglio)
  })
  // un indirizzo con un foglio (?classifica…): si apre appena il pulsante c'è
  const chiesto = nellIndirizzo()
  if (chiesto) {
    let volte = 0
    const prova = () => { if (aperto()?.v.nome === chiesto) return; if (!apri(chiesto) && ++volte < 120) setTimeout(prova, 500) }
    setTimeout(prova, 300)
  }
}

function apri(nome: string) {
  const v = VISTE.find((x) => x.nome === nome)
  const b = v && [...document.querySelectorAll<HTMLElement>(v.apri)].find((x) => x.offsetParent !== null && !x.closest('[inert]'))
  if (!b) return false
  ultimo = nome // l'indirizzo c'è già: niente pushState
  b.click()
  return true
}

/** La gara del menu nell'indirizzo (?tappa=…), senza aggiungere passi alla cronologia; `giorno` per la sfida del giorno. */
export function segnaTappa(tappa: string | null, giorno = false) {
  const q = new URLSearchParams(location.search)
  if (giorno) { q.delete('tappa'); q.set('giorno', '') } else { q.delete('giorno'); if (tappa) q.set('tappa', tappa); else q.delete('tappa') }
  const s = q.toString().replace(/=(&|$)/g, '$1'), url = location.pathname + (s ? `?${s}` : '') + location.hash
  if (url !== location.pathname + location.search + location.hash) history.replaceState(history.state, '', url)
}
