// La neve vera sui monti intorno a Lecco: da che quota c'è adesso. Open-Meteo (gratuito, senza chiave, CC BY 4.0) dà lo
// spessore della neve al suolo del modello meteorologico (`snow_depth`, in metri) per ogni cella della sua griglia, con
// la quota della cella. Si chiede in una sola richiesta per dieci posti veri, dal lago alle cime (Grigne, Resegone,
// Legnone, Pizzo dei Tre Signori, Valsassina), e la quota della neve è quella sopra la quale quasi tutte le celle hanno
// almeno 5 cm: a dicembre scende, a maggio resta solo in cima, d'estate di solito non c'è.
//
// A Open-Meteo vanno solo coordinate e il nome della variabile. La risposta resta tre ore in localStorage; senza rete,
// con un errore o dentro l'artifact (la CSP blocca le richieste esterne) resta la quota della stagione (stagioni.ts).

import { memoria } from './memoria'

/** I posti: latitudine, longitudine (dal lago alle cime). */
const POSTI: [number, number][] = [
  [45.853, 9.39], // Lecco, lungolago
  [45.893, 9.424], // Ballabio
  [45.906, 9.395], // Piani Resinelli
  [45.917, 9.386], // Grignetta
  [45.955, 9.387], // Grigna settentrionale
  [45.858, 9.466], // Resegone
  [45.877, 9.48], // Morterone
  [45.99, 9.46], // Piani di Bobbio
  [46.02, 9.52], // Pizzo dei Tre Signori
  [46.095, 9.41], // Legnone
]

const CHIAVE = 'giro.neveVera', TRE_ORE = 3 * 3600 * 1000, ATTESA = 12000
/** da questo spessore la neve copre il prato (metri) */
const COPRE = 0.05
/** nessuna neve: la quota è fuori dai monti */
export const SENZA_NEVE = 9000

interface Cella { elevation: number; hourly?: { snow_depth?: (number | null)[] } }

export function indirizzoNeve() {
  const q = new URLSearchParams({
    latitude: POSTI.map((p) => p[0]).join(','), longitude: POSTI.map((p) => p[1]).join(','),
    hourly: 'snow_depth', forecast_hours: '1', timezone: 'Europe/Rome',
  })
  return `https://api.open-meteo.com/v1/forecast?${q}`
}

/** Dalle celle (quota, spessore) alla quota della neve: la più bassa sopra la quale almeno i tre quarti delle celle
 *  hanno neve, a metà con la cella senza neve più alta sotto di lei. `null` se i dati non bastano. */
export function quotaDa(celle: [number, number][]): number | null {
  const c = celle.filter(([e, s]) => Number.isFinite(e) && Number.isFinite(s)).sort((a, b) => a[0] - b[0])
  if (c.length < 4) return null
  for (let i = 0; i < c.length; i++) {
    if (c[i][1] < COPRE) continue
    const sopra = c.slice(i), con = sopra.filter((x) => x[1] >= COPRE).length
    if (con / sopra.length < 0.75) continue
    const sotto = c.slice(0, i).filter((x) => x[1] < COPRE).pop()
    return Math.round(sotto ? (sotto[0] + c[i][0]) / 2 : c[i][0] - 150)
  }
  return SENZA_NEVE
}

function daRisposta(r: unknown): number | null {
  if (!Array.isArray(r)) return null
  return quotaDa((r as Cella[]).map((x) => [Number(x?.elevation), Number(x?.hourly?.snow_depth?.[0])]))
}

let inVolo: Promise<number | null> | null = null

/** La quota della neve adesso (metri), o `null` se non si sa: allora resta quella della stagione. Non fallisce mai. */
export function quotaNeve(): Promise<number | null> {
  try {
    const c = JSON.parse(memoria.leggi(CHIAVE) ?? 'null') as { t: number; q: number } | null
    if (c && Date.now() - c.t < TRE_ORE && Date.now() >= c.t && Number.isFinite(c.q)) return Promise.resolve(c.q)
  } catch { /* cache rovinata: si richiede */ }
  if (typeof fetch !== 'function') return Promise.resolve(null)
  inVolo ??= (async () => {
    const ctrl = typeof AbortController === 'function' ? new AbortController() : null
    const timer = setTimeout(() => ctrl?.abort(), ATTESA)
    try {
      const risposta = await fetch(indirizzoNeve(), { signal: ctrl?.signal, credentials: 'omit', referrerPolicy: 'no-referrer' })
      if (!risposta.ok) return null
      const q = daRisposta(await risposta.json())
      if (q !== null) memoria.scrivi(CHIAVE, JSON.stringify({ t: Date.now(), q }))
      return q
    } catch { return null } finally { clearTimeout(timer); inVolo = null }
  })()
  return inVolo
}
