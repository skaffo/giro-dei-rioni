// Memoria del browser (record, album, preferenze). Può mancare o essere bloccata: allora il gioco va avanti senza.
export const memoria = {
  leggi(k: string): string | null { try { return localStorage.getItem(k) } catch { return null } },
  togli(k: string) { try { localStorage.removeItem(k) } catch { /* niente memoria: pazienza */ } },
  scrivi(k: string, v: string) { try { localStorage.setItem(k, v) } catch { /* niente memoria: pazienza */ } },
}
