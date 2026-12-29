// La cartolina della vittoria: una foto presa dal replay nel momento più bello, col posto, il tempo e il logo, da salvare o
// mandare a qualcuno. main.ts sceglie il momento e disegna la scena; qui si impagina e si condivide.

import type { Registro } from './replay'
import { indirizzoGioco } from './condividi'
import { LOGO } from './logo'

export const FOTO = [1500, 1000] as const
const STRISCIA = 236

/** I momenti da provare, dal più bello: sbandate, auto vicine, luoghi, curve; almeno quattro secondi uno dall'altro. */
export function momenti(r: Registro, voto: (t: number) => number, quanti = 6) {
  const v: { t: number; v: number }[] = []
  // non dalla griglia: lì ci sono tutti e l'arco copre la vista
  for (let t = Math.min(12, r.durata * 0.25); t < r.durata - 1.2; t += 0.4) v.push({ t, v: voto(t) })
  v.sort((a, b) => b.v - a.v)
  const out: number[] = []
  for (const x of v) { if (out.length >= quanti) break; if (out.every((t) => Math.abs(t - x.t) > 4)) out.push(x.t) }
  return out.length ? out : [r.durata / 2]
}

export interface Testi { gara: string; luogo: string; esito: string; sotto: string; colore: string; su: string }

function impagina(foto: CanvasImageSource, t: Testi) {
  const [L, A] = FOTO, B = 26, c = document.createElement('canvas'); c.width = L + B * 2; c.height = A + STRISCIA + B
  const g = c.getContext('2d')!, F = (stile: string, px: number) => `${stile} ${px}px "Barlow Condensed", "Arial Narrow", sans-serif`
  g.fillStyle = '#f6f5f1'; g.fillRect(0, 0, c.width, c.height)
  g.drawImage(foto, B, B, L, A)
  // il posto sulla foto, nella tabella coi due angoli tagliati
  g.font = F('italic 900', 62); const w = g.measureText(t.luogo).width + 64, y0 = B + A - 92
  g.fillStyle = t.colore; g.beginPath(); g.moveTo(B, y0); g.lineTo(B + w, y0); g.lineTo(B + w - 22, y0 + 92); g.lineTo(B, y0 + 92); g.fill()
  g.fillStyle = t.su; g.textBaseline = 'middle'; g.fillText(t.luogo, B + 26, y0 + 48)
  // il logo a sinistra, il risultato a destra
  const k = 172 / LOGO.h, y = A + B + 32
  g.save(); g.translate(B + 8, y); g.scale(k, k); g.fillStyle = '#12151b'
  g.fill(new Path2D(LOGO.cresta))
  // strada e stacco del campanile: il colore della carta, solo sopra la linea dei monti
  g.save(); g.beginPath(); g.rect(0, 0, LOGO.w, LOGO.monte + 1); g.clip(); g.fillStyle = '#f6f5f1'; g.fill(new Path2D(LOGO.via)); g.restore()
  for (const d of [LOGO.parole, LOGO.torre, LOGO.scafo]) g.fill(new Path2D(d))
  g.strokeStyle = '#12151b'; g.lineWidth = LOGO.tratto; g.stroke(new Path2D(LOGO.tratti))
  g.fillStyle = t.colore; g.fill(new Path2D(LOGO.targhetta)); g.fillStyle = t.su; g.fill(new Path2D(LOGO.motto)); g.restore()
  g.textAlign = 'right'; g.fillStyle = '#12151b'
  const riga = (s: string, stile: string, px: number, yy: number) => { g.font = F(stile, px); const m = g.measureText(s).width, max = L - LOGO.w * k - 60; g.save(); g.translate(L + B - 6, yy); if (m > max) g.scale(max / m, 1); g.fillText(s, 0, 0); g.restore() }
  riga(t.esito, 'italic 900', 104, y + 44); riga(t.gara, '800', 50, y + 118); g.fillStyle = '#565d68'; riga(t.sotto, '500', 36, y + 164)
  return c
}

/** Mostra la cartolina. `scatta(i)` disegna il momento i-esimo e ne dà la foto. */
export function apriCartolina(ui: HTMLElement, t: Testi, quanti: number, scatta: (i: number) => { foto: CanvasImageSource; luogo: string }) {
  const el = document.createElement('div'), prima = document.activeElement as HTMLElement | null
  el.className = 'cartolina'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'La cartolina'); el.style.cssText = `--rione:${t.colore};--su:${t.su}`
  el.innerHTML = `<div class="cartolina-foglio"><div class="cartolina-foto"></div><div class="cartolina-bottoni"><button class="manda">Condividi</button><button class="salva">Salva</button><button class="altro">Altro scatto</button><button class="fuori">Chiudi</button></div></div>`
  let i = 0, tela: HTMLCanvasElement
  const q = (s: string) => el.querySelector<HTMLButtonElement>(s)!, nome = `quel-ramo-${t.gara.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}.jpg`
  const fai = () => { const s = scatta(i % quanti); tela = impagina(s.foto, { ...t, luogo: s.luogo || t.luogo }); tela.setAttribute('role', 'img'); tela.setAttribute('aria-label', `${t.esito}, ${t.gara}`); q('.cartolina-foto').replaceChildren(tela) }
  const file = () => new Promise<File>((ok, no) => tela.toBlob((b) => (b ? ok(new File([b], nome, { type: 'image/jpeg' })) : no(new Error('foto'))), 'image/jpeg', 0.92))
  const salva = async () => { const a = document.createElement('a'), u = URL.createObjectURL(await file()); a.href = u; a.download = nome; a.click(); setTimeout(() => URL.revokeObjectURL(u), 4000) }
  const chiudi = () => { el.remove(); removeEventListener('keydown', tasti, true); prima?.focus({ preventScroll: true }) }
  // i tasti della gara (R riparte, Esc pausa) qui sotto non devono arrivare
  const tasti = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); chiudi() } else if (/^[a-z]$/i.test(e.key) && !e.metaKey && !e.ctrlKey) e.stopPropagation() }
  addEventListener('keydown', tasti, true)
  q('.manda').addEventListener('click', async () => {
    try {
      const f = await file(), dati = { files: [f], text: `${t.esito} · ${t.gara} · Quel Ramo ${indirizzoGioco()}` }
      if (navigator.canShare?.(dati)) await navigator.share(dati); else { await salva(); q('.manda').textContent = 'Salvata ✓' }
    } catch (e) { if ((e as DOMException)?.name !== 'AbortError') await salva().catch(() => {}) }
  })
  q('.salva').addEventListener('click', () => void salva().then(() => { q('.salva').textContent = 'Salvata ✓' }))
  if (quanti > 1) q('.altro').addEventListener('click', () => { i++; fai() }); else q('.altro').remove()
  q('.fuori').addEventListener('click', chiudi)
  fai(); ui.appendChild(el); q('.manda').focus({ preventScroll: true })
}
