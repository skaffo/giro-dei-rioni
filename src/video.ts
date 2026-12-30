// Il video del replay: gli ultimi secondi della corsa, ripresi dalla regia, col suono del gioco e la targa con la tappa e
// il tempo, da mandare su WhatsApp. Si registra la tela del 3D copiata a ogni fotogramma (subito dopo il disegno, quando
// l'immagine c'è ancora) su una tela 2D più piccola, dove si scrive anche la targa. MP4 dove il browser lo sa fare
// (Safari, Chrome recenti), se no WebM.

import { LOGO } from './logo'

export interface TestiVideo { gara: string; esito: string; colore: string; su: string }

const TIPI = ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4;codecs=avc1,mp4a', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm']
export const conVideo = () => typeof MediaRecorder !== 'undefined' && typeof HTMLCanvasElement.prototype.captureStream === 'function' && TIPI.some((t) => MediaRecorder.isTypeSupported(t))

export class Videoregistratore {
  private tela = document.createElement('canvas')
  private g: CanvasRenderingContext2D
  private rec: MediaRecorder
  private pezzi: Blob[] = []
  private tipo: string
  private t0 = performance.now()
  readonly finito: Promise<File>
  constructor(private sorgente: HTMLCanvasElement, audio: MediaStream | null, private t: TestiVideo) {
    // 720 punti sul lato corto: basta per il telefono e il file resta piccolo
    const k = Math.min(1, 720 / Math.min(sorgente.width, sorgente.height))
    this.tela.width = Math.round((sorgente.width * k) / 2) * 2; this.tela.height = Math.round((sorgente.height * k) / 2) * 2
    this.g = this.tela.getContext('2d')!
    const flusso = this.tela.captureStream(30)
    for (const tr of audio?.getAudioTracks() ?? []) flusso.addTrack(tr)
    this.tipo = TIPI.find((t) => MediaRecorder.isTypeSupported(t))!
    this.rec = new MediaRecorder(flusso, { mimeType: this.tipo, videoBitsPerSecond: 5_000_000, audioBitsPerSecond: 128_000 })
    this.rec.ondataavailable = (e) => { if (e.data.size) this.pezzi.push(e.data) }
    this.finito = new Promise((ok, no) => {
      this.rec.onstop = () => {
        const mp4 = this.tipo.startsWith('video/mp4'), nome = `quel-ramo-${t.gara.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}.${mp4 ? 'mp4' : 'webm'}`
        const b = new Blob(this.pezzi, { type: mp4 ? 'video/mp4' : 'video/webm' })
        b.size ? ok(new File([b], nome, { type: b.type })) : no(new Error('video vuoto'))
      }
      this.rec.onerror = () => no(new Error('registrazione'))
    })
    this.fotogramma()
    this.rec.start(500)
  }
  /** Da chiamare subito dopo aver disegnato la scena. */
  fotogramma() {
    const g = this.g, W = this.tela.width, H = this.tela.height, u = H / 720
    g.drawImage(this.sorgente, 0, 0, W, H)
    // la targa in basso a sinistra: il logo, la tappa, il tempo
    const k = (70 * u) / LOGO.h, lw = LOGO.w * k, x = 24 * u, y = H - 24 * u - 70 * u
    g.save(); g.globalAlpha = Math.min(1, (performance.now() - this.t0) / 400)
    g.fillStyle = 'rgba(246,245,241,0.94)'; g.fillRect(x - 10 * u, y - 10 * u, lw + 20 * u, 90 * u)
    g.save(); g.translate(x, y); g.scale(k, k); g.fillStyle = '#12151b'
    for (const d of [LOGO.cresta, LOGO.parole, LOGO.torre, LOGO.scafo]) g.fill(new Path2D(d))
    g.fillStyle = this.t.colore; g.fill(new Path2D(LOGO.targhetta)); g.fillStyle = this.t.su; g.fill(new Path2D(LOGO.motto)); g.restore()
    g.font = `italic 900 ${34 * u}px "Barlow Condensed", system-ui, sans-serif`; const testo = `${this.t.esito}`, w1 = g.measureText(testo).width
    g.font = `800 ${22 * u}px "Barlow Condensed", system-ui, sans-serif`; const w2 = g.measureText(this.t.gara).width, w = Math.max(w1, w2) + 40 * u, bx = x + lw + 10 * u
    g.fillStyle = this.t.colore; g.beginPath(); g.moveTo(bx, y - 10 * u); g.lineTo(bx + w, y - 10 * u); g.lineTo(bx + w - 16 * u, y + 80 * u); g.lineTo(bx, y + 80 * u); g.fill()
    g.fillStyle = this.t.su; g.textBaseline = 'alphabetic'
    g.font = `italic 900 ${34 * u}px "Barlow Condensed", system-ui, sans-serif`; g.fillText(testo, bx + 16 * u, y + 30 * u)
    g.font = `800 ${22 * u}px "Barlow Condensed", system-ui, sans-serif`; g.fillText(this.t.gara, bx + 16 * u, y + 62 * u)
    g.restore()
  }
  ferma() { if (this.rec.state !== 'inactive') this.rec.stop() }
  get attivo() { return this.rec.state === 'recording' }
}

/** Il video è pronto: si guarda, si manda o si salva. */
export function apriVideo(ui: HTMLElement, f: File, t: TestiVideo, chiudi: () => void) {
  const el = document.createElement('div'), u = URL.createObjectURL(f)
  el.className = 'cartolina video-pronto'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Il video del replay'); el.style.cssText = `--rione:${t.colore};--su:${t.su}`
  el.innerHTML = `<div class="cartolina-foglio"><video class="video-anteprima" src="${u}" autoplay loop muted playsinline></video>
    <div class="cartolina-bottoni"><button class="manda">Condividi video</button><button class="salva">Salva</button><button class="fuori">Chiudi</button></div></div>`
  const q = (s: string) => el.querySelector<HTMLButtonElement>(s)!
  const salva = () => { const a = document.createElement('a'); a.href = u; a.download = f.name; a.click(); q('.salva').textContent = 'Salvato ✓' }
  q('.manda').addEventListener('click', async () => {
    const dati = { files: [f], text: `${t.esito} · ${t.gara} · Quel Ramo` }
    try { if (navigator.canShare?.(dati)) await navigator.share(dati); else salva() } catch (e) { if ((e as DOMException)?.name !== 'AbortError') salva() }
  })
  q('.salva').addEventListener('click', salva)
  const via = () => { el.remove(); setTimeout(() => URL.revokeObjectURL(u), 60_000); removeEventListener('keydown', tasti, true); chiudi() }
  const tasti = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); via() } else if (/^[a-z]$/i.test(e.key) && !e.metaKey && !e.ctrlKey) e.stopPropagation() }
  addEventListener('keydown', tasti, true)
  q('.fuori').addEventListener('click', via)
  ui.appendChild(el); q('.manda').focus({ preventScroll: true })
}
