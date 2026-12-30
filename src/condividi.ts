// Condividere il gioco o un risultato: il foglio di condivisione del telefono (navigator.share), altrimenti il
// testo con il link copiato negli appunti. Una funzione sola, riusabile (landing, fine gara, «sfida un amico»).

/** Dove si gioca sul sito: serve quando la pagina non ha un indirizzo da dare ad altri (artifact, iframe, app). */
export const SITO = 'https://skaffo.github.io/giro-dei-rioni/'

export interface Condivisione {
  /** titolo del foglio di condivisione (non tutte le app lo mostrano) */
  titolo?: string
  /** il messaggio, senza il link: il link lo aggiunge `url` */
  testo?: string
  /** indirizzo da condividere; se manca, quello del gioco (vedi `indirizzoGioco`) */
  url?: string
}

export type Esito = 'condiviso' | 'copiato' | 'annullato' | 'no'

/** Siamo in una pagina che non si può passare ad altri così com'è: un iframe (artifact di Claude), un file o l'app. */
function paginaChiusa(): boolean {
  let inCornice = true
  try { inCornice = window.self !== window.top } catch { /* cornice di un altro sito */ }
  return inCornice || !/^https?:$/.test(location.protocol) || /^(localhost|127\.|\[::1\])/.test(location.hostname) || 'Capacitor' in window
}

/**
 * L'indirizzo del gioco da dare a un amico, con i parametri scelti (es. `{ tappa: 'castello' }`).
 * Sul sito è la pagina stessa senza i parametri di prova; altrove (artifact, app, prove in locale) è `SITO`.
 */
export function indirizzoGioco(parametri: Record<string, string> = {}): string {
  const u = new URL(paginaChiusa() ? SITO : location.href.split(/[?#]/)[0])
  // WhatsApp e simili tengono a lungo l'anteprima di un indirizzo: «da» lo rende nuovo, così si vede quella di Quel Ramo.
  // La pagina non lo legge; quando si cambia l'immagine di anteprima basta cambiare anche questo valore
  u.searchParams.set('da', 'qr1')
  for (const [k, v] of Object.entries(parametri)) u.searchParams.set(k, v)
  return u.href
}

/**
 * Condivide `{ titolo, testo, url }`. Restituisce:
 * - 'condiviso' se il foglio del sistema è andato a buon fine,
 * - 'annullato' se chi gioca l'ha chiuso senza scegliere,
 * - 'copiato' se il testo e il link sono finiti negli appunti (dove navigator.share manca o è bloccato),
 * - 'no' se non è riuscito niente: in quel caso conviene mostrare il link da copiare a mano.
 */
export async function condividi({ titolo = 'Quel Ramo', testo = '', url = indirizzoGioco() }: Condivisione = {}): Promise<Esito> {
  const dati: ShareData = { title: titolo, text: testo, url }
  try {
    if (navigator.share && (!navigator.canShare || navigator.canShare(dati))) { await navigator.share(dati); return 'condiviso' }
  } catch (e) {
    if ((e as DOMException)?.name === 'AbortError') return 'annullato'
    // NotAllowedError (iframe senza permesso, niente tocco) e simili: si prova con gli appunti
  }
  const tutto = [testo, url].filter(Boolean).join(' ')
  try { await navigator.clipboard.writeText(tutto); return 'copiato' } catch { /* appunti bloccati: ultima prova sotto */ }
  try {
    const t = Object.assign(document.createElement('textarea'), { value: tutto })
    t.setAttribute('readonly', ''); t.style.cssText = 'position:fixed;opacity:0;left:0;top:0'
    document.body.append(t); t.select()
    const ok = document.execCommand('copy'); t.remove()
    return ok ? 'copiato' : 'no'
  } catch { return 'no' }
}

/** Per i pulsanti: scrive per un attimo l'esito sul pulsante («Copiato ✓») e poi rimette il testo di prima. */
export function mostraEsito(b: HTMLElement, esito: Esito) {
  const scritte: Partial<Record<Esito, string>> = { copiato: 'Link copiato ✓', no: 'Non riesco a condividere' }
  const s = scritte[esito]
  if (!s) return
  const prima = b.dataset.prima ?? b.textContent ?? ''
  b.dataset.prima = prima
  b.textContent = s
  clearTimeout(Number(b.dataset.timer))
  b.dataset.timer = String(window.setTimeout(() => { b.textContent = prima; delete b.dataset.prima }, 2400))
}
