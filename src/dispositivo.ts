// Su che cosa si gioca, per il cruscotto (supabase/cruscotto.sql, conta_dispositivo): a fine corsa, una volta per visita.
// Niente di chi gioca: né nome né codice del pilota. Solo tipo (telefono, tablet, computer), sistema, modello (su Android,
// come lo dice il telefono; su iPhone Apple non lo dice), la qualità grafica e i fotogrammi al secondo medi della corsa.

import { chiama, conClassifica } from './classifica'

let mandato = false

type Dove = { tipo: 'telefono' | 'tablet' | 'computer'; sistema: string; modello: string }

/** Tipo, sistema e modello dal browser. Esportata per le prove. */
export async function doveSiGioca(ua = navigator.userAgent, tocchi = navigator.maxTouchPoints ?? 0): Promise<Dove> {
  const ipad = /iPad/.test(ua) || (/Macintosh/.test(ua) && tocchi > 1) // l'iPad si presenta come un Mac
  const sistema = /iPhone|iPod/.test(ua) || ipad ? 'iOS' : /Android/.test(ua) ? 'Android' : /CrOS/.test(ua) ? 'ChromeOS'
    : /Windows/.test(ua) ? 'Windows' : /Mac OS X|Macintosh/.test(ua) ? 'macOS' : /Linux/.test(ua) ? 'Linux' : 'altro'
  const tipo = ipad || (sistema === 'Android' && !/Mobile/.test(ua)) ? 'tablet' : sistema === 'iOS' || sistema === 'Android' ? 'telefono' : 'computer'
  let modello = ''
  if (sistema === 'Android') {
    // Chrome ormai scrive «K» nel suo user agent: il modello vero lo dà, a chi lo chiede, userAgentData
    const uad = (navigator as Navigator & { userAgentData?: { getHighEntropyValues(h: string[]): Promise<{ model?: string }> } }).userAgentData
    try { modello = (await uad?.getHighEntropyValues(['model']))?.model ?? '' } catch { /* niente */ }
    if (!modello) modello = /Android [\d.]+; (?:[a-z]{2}[-_][a-zA-Z]{2}; )?([^;)]+?)(?: Build[/;)]|\))/.exec(ua)?.[1] ?? ''
    if (modello === 'K') modello = ''
  } else if (sistema === 'iOS') modello = ipad ? 'iPad' : 'iPhone'
  return { tipo, sistema, modello: modello.replace(/[^A-Za-z0-9 ._+-]/g, '').trim().slice(0, 32) }
}

/** Una volta per visita: la prima corsa finita (con almeno 15 secondi misurati) basta. */
export async function contaDispositivo(qualita: 'minima' | 'bassa' | 'media' | 'alta', fps: number) {
  if (mandato || !conClassifica || !Number.isFinite(fps)) return
  mandato = true
  const d = await doveSiGioca()
  await chiama('conta_dispositivo', { p_tipo: d.tipo, p_sistema: d.sistema, p_modello: d.modello, p_qualita: qualita, p_fps: Math.round(fps) }).catch(() => { /* il cruscotto può aspettare */ })
}
