// Memoria del browser (record, album, preferenze). Può mancare o essere bloccata: allora il gioco va avanti senza.
//
// Lo spazio è poco (circa 5 MB per sito) e i fantasmi delle corse pesano: 100 KB una gara di città, molto di più i
// settori lunghi. Se si riempie, una scrittura fallisce: prima di rinunciare si tolgono i fantasmi più pesanti (si rifanno
// al primo record), così il profilo (volto, nome, auto, coppe, codice della classifica) si salva sempre.
// Le chiavi del profilo hanno anche una copia di riserva fuori da qui (riserva.ts).

/** Le registrazioni che si possono buttare per fare posto: i fantasmi dei record e quello della sfida del giorno. */
export const sacrificabile = (k: string) => /^giro\.(fantasma\d*\.|giorno\.fantasma$)/.test(k)

/** Toglie il fantasma più pesante (non `tranne`). false se non ce ne sono più. */
function liberaUno(tranne: string): boolean {
  let peggio = '', peso = -1
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i)
      if (!k || k === tranne || !sacrificabile(k)) continue
      const n = localStorage.getItem(k)?.length ?? 0
      if (n > peso) { peso = n; peggio = k }
    }
    if (!peggio) return false
    localStorage.removeItem(peggio)
    return true
  } catch { return false }
}

const dopoScrittura: ((k: string) => void)[] = []
/** Chi vuole sapere quando cambia qualcosa (la copia di riserva). */
export const quandoScrive = (f: (k: string) => void) => { dopoScrittura.push(f) }

export const memoria = {
  leggi(k: string): string | null { try { return localStorage.getItem(k) } catch { return null } },
  togli(k: string) { try { localStorage.removeItem(k); for (const f of dopoScrittura) f(k) } catch { /* niente memoria: pazienza */ } },
  /** true se è scritto davvero */
  scrivi(k: string, v: string): boolean {
    for (let prova = 0; prova < 60; prova++) {
      try { localStorage.setItem(k, v); for (const f of dopoScrittura) f(k); return true } catch {
        // spazio finito (o memoria bloccata): si fa posto togliendo un fantasma e si riprova
        if (!liberaUno(k)) return false
      }
    }
    return false
  },
  /** Quanti caratteri occupano le chiavi che rispondono a `quali`. */
  peso(quali: (k: string) => boolean): number {
    let t = 0
    try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && quali(k)) t += k.length + (localStorage.getItem(k)?.length ?? 0) } } catch { /* niente */ }
    return t
  },
  liberaUno,
}
