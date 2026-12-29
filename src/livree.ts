// Le livree dei rioni: ogni gara vinta regala alla tua auto il disegno di quel posto, nel suo colore. Il disegno lo fa lo
// shader della scocca (auto.ts) solo dove c'è la vernice, su qualunque auto. È un vezzo: l'auto va uguale.

import { memoria } from './memoria'
import type { VoceIndice } from './menu'

/** id della gara → numero del disegno (GLSL_LIVREA) e da dove viene l'idea */
const DISEGNI: Record<string, [number, string]> = {
  castello: [1, 'I merli del castello'], centro: [2, 'La doppia striscia'], rancio: [3, 'I denti del Resegone'], laorca: [4, 'Le stalattiti della grotta'],
  acquate: [5, 'La corrente del torrente'], germanedo: [6, 'Le strisce di sbieco'], belledo: [7, 'Gli scacchi'], pescarenico: [5, 'Le onde del lago'],
  maggianico: [8, 'I rombi'], sangiovanni: [9, 'Metà e metà'], chiuso: [10, 'Le punte di freccia'], bonacina: [7, 'Gli scacchi'],
  santostefano: [11, 'Le righe sottili'], olate: [6, 'Le strisce di sbieco'], malavedo: [12, 'Il traliccio delle ferriere'], caleotto: [12, 'Il traliccio dell’acciaieria'],
  'coppa-lago': [5, 'Le onde, in oro'], 'coppa-ferro': [12, 'Il traliccio, in oro'], 'coppa-monti': [13, 'Le curve di livello, in oro'], 'coppa-resegone': [3, 'I denti del Resegone, in oro'], 'coppa-territorio': [2, 'La doppia striscia, in oro'], 'coppa-rioni': [9, 'Metà auto in oro'],
  'somasca-maggiana': [2, 'La doppia striscia'], 'ballabio-premana': [10, 'Le punte di freccia'], 'ballabio-resinelli': [13, 'Le curve di livello'], manzoniana: [11, 'Le righe del romanzo'], 'lago-garlate': [5, 'Le onde del lago'],
  'lecco-valmadrera': [8, 'I rombi'], 'ballabio-morterone': [13, 'Le curve di livello'], 'malgrate-oliveto': [11, 'Le righe sottili'], 'val-san-martino': [6, 'Le strisce di sbieco'], 'lago-annone': [5, 'Le onde del lago'],
}
export interface Livrea { id: string; nome: string; idea: string; colore: string; disegno: number; vinta: boolean }

const vittorie = (id: string) => Number(memoria.leggi(`giro.vittorie.${id}`) || 0)
export const livreaDi = (v: VoceIndice, i = 0): Livrea => {
  const [disegno, idea] = DISEGNI[v.id] ?? [1 + (i % 13), 'Il suo disegno']
  return { id: v.id, nome: v.nome, idea, colore: v.colore, disegno, vinta: vittorie(v.id) > 0 }
}
export const livreaScelta = () => memoria.leggi('giro.livrea') || ''
export const scegliLivrea = (id: string) => memoria.scrivi('giro.livrea', id)

const lin = (c: string) => [1, 3, 5].map((i) => (parseInt(c.slice(i, i + 2), 16) / 255) ** 2.2)
/** Il colore del disegno sulla vernice scelta: quello del rione o, se è quasi uguale, bianco o nero. */
export function colorDisegno(colore: string, vernice: string) {
  const a = lin(colore), b = lin(vernice), lum = 0.21 * b[0] + 0.72 * b[1] + 0.07 * b[2]
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) > 0.42 ? colore : lum > 0.3 ? '#15181e' : '#f4f4f2'
}

/** Quanto disegno c'è in un punto della scocca (metri: x di lato, y in alto, z in avanti; alta e lunga le misure). */
export const GLSL_LIVREA = /* glsl */`
  uniform vec4 livrea;
  float lvB(float v, float a, float b) { float w = fwidth(v) + 0.003; return smoothstep(a - w, a + w, v) - smoothstep(b - w, b + w, v); }
  float lvS(float v, float a) { float w = fwidth(v) + 0.003; return smoothstep(a - w, a + w, v); }
  float disegnoLivrea(vec3 p, float su, float alta, float lunga) {
    float t = livrea.x, h = p.y / alta, z = p.z / lunga + 0.5, ax = abs(p.x); // z: 0 coda, 1 muso
    bool sopra = su > 0.6;
    if (t < 0.5) return 0.0;
    if (t < 1.5) { float m = step(0.5, fract(p.z / 0.34)); return sopra ? lvS(ax, 0.62) : 1.0 - lvS(h, 0.42 + 0.09 * m); }
    if (t < 2.5) return sopra || h > 0.6 ? lvB(ax, 0.09, 0.3) : lvB(h, 0.3, 0.345);
    if (t < 3.5) { float d = abs(fract(p.z / 0.52) - 0.5) * 2.0, e = abs(fract(p.z / 0.21 + 0.3) - 0.5); return sopra ? 0.0 : 1.0 - lvS(h, 0.3 + 0.2 * d + 0.08 * e); }
    if (t < 4.5) { float k = floor(p.z / 0.17), l = 0.12 + 0.24 * fract(sin(k * 12.99) * 437.5), f = abs(fract(p.z / 0.17) - 0.5) * 2.0; return sopra ? lvS(ax, 0.5) : lvS(h, 0.74 - l * (1.0 - f)); }
    if (t < 5.5) { float o = sin(p.z * 5.2) * 0.05; return sopra ? lvB(fract((ax + sin(p.z * 5.2) * 0.07) / 0.3), 0.0, 0.42) * step(0.25, ax) : lvB(h, 0.2 + o, 0.33 + o) + lvB(h, 0.4 + o, 0.46 + o); }
    if (t < 6.5) return lvB(fract((p.z + (sopra ? ax : p.y) * 0.9) / 0.95), 0.0, 0.42) * (sopra ? 1.0 : lvS(z, 0.02));
    if (t < 7.5) { vec2 q = floor(vec2(p.z, sopra ? p.x : p.y) / 0.2); return mod(q.x + q.y, 2.0) * (1.0 - lvS(z, 0.52)); }
    if (t < 8.5) { vec2 q = abs(fract(vec2(p.z / 0.44, (sopra ? p.x : p.y) / 0.44)) - 0.5); return (1.0 - lvS(q.x + q.y, 0.36)) * (sopra ? 1.0 : lvB(h, 0.12, 0.62)); }
    if (t < 9.5) return lvS(p.z + (sopra ? 0.0 : (h - 0.5) * 0.7), 0.05);
    if (t < 10.5) { float v = sopra ? ax : abs(h - 0.42) * 1.6; return lvB(fract((p.z + v) / 0.6), 0.0, 0.4) * lvS(z, 0.3); }
    if (t < 11.5) return sopra ? lvB(fract(ax / 0.13), 0.0, 0.4) : lvB(fract(h * 9.0), 0.0, 0.42) * lvB(h, 0.1, 0.62);
    if (t < 12.5) { vec2 q = vec2(p.z + (sopra ? p.x : p.y), p.z - (sopra ? p.x : p.y)) / 0.42; return max(lvB(fract(q.x), 0.0, 0.2), lvB(fract(q.y), 0.0, 0.2)) * (1.0 - lvS(z, 0.72)); }
    float q = sin(p.z * 1.9 + 0.6) + sin((sopra ? p.x : p.y) * 3.4 + p.z * 0.9) * 0.8 + sin(p.z * 4.3 - (sopra ? p.x : p.y) * 2.2) * 0.35;
    return lvB(fract(q * 2.6), 0.0, 0.26);
  }`

/** Il campioncino per la scelta: la stessa idea, disegnata in piccolo. */
function campione(n: number) {
  const r = (x: number, y: number, w: number, h: number) => `<rect x="${x}" y="${y}" width="${w}" height="${h}"/>`, p = (d: string) => `<path d="${d}"/>`, ripeti = (k: number, f: (i: number) => string) => Array.from({ length: k }, (_, i) => f(i)).join('')
  const s: Record<number, () => string> = {
    1: () => r(0, 34, 120, 26) + ripeti(6, (i) => r(i * 20, 24, 10, 11)), 2: () => r(0, 18, 120, 9) + r(0, 33, 120, 9),
    3: () => p(`M0 60V${ripeti(6, (i) => `${i ? 'L' : ''}${i ? `${i * 20} ` : ''}${i % 2 ? 40 : 34}L${i * 20 + 10} ${i % 2 ? 14 : 22}`)}L120 36V60Z`), 4: () => p(`M0 0H120V8${ripeti(8, (i) => `L${112 - i * 15} ${[34, 22, 44, 28, 38, 20, 46, 30][i]}L${105 - i * 15} 8`)}Z`),
    5: () => ripeti(2, (i) => `<path fill="none" stroke="currentColor" stroke-width="${i ? 5 : 11}" d="M-10 ${24 + i * 18}q15 -14 30 0t30 0t30 0t30 0t30 0"/>`), 6: () => ripeti(5, (i) => p(`M${i * 32 - 20} 60L${i * 32 + 4} 0H${i * 32 + 18}L${i * 32 - 6} 60Z`)),
    7: () => ripeti(12, (i) => r((i % 4) * 24 + (Math.floor(i / 4) % 2) * 12, Math.floor(i / 4) * 20, 12, 20)), 8: () => ripeti(5, (i) => p(`M${i * 26 + 8} 14l11 16l-11 16l-11 -16Z`)),
    9: () => p('M52 0H120V60H74Z'), 10: () => ripeti(4, (i) => p(`M${i * 28 + 8} 8h13l16 22l-16 22h-13l16 -22Z`)), 11: () => ripeti(6, (i) => r(0, 6 + i * 9, 120, 4)),
    12: () => `<path fill="none" stroke="currentColor" stroke-width="6" d="${ripeti(6, (i) => `M${i * 30 - 30} 60l60 -60M${i * 30 - 30} 0l60 60`)}"/>`,
    13: () => `<g fill="none" stroke="currentColor" stroke-width="4"><path d="M-5 48q30 -30 60 -14t70 -20M-5 62q30 -30 62 -14t70 -18M-5 32q30 -28 60 -14t70 -20"/><ellipse cx="84" cy="50" rx="14" ry="6"/></g>`,
  }
  return `<svg viewBox="0 0 120 60" preserveAspectRatio="xMidYMid slice" aria-hidden="true" fill="currentColor">${(s[n] ?? s[2])()}</svg>`
}

/** La scelta: una griglia come il parco chiuso; quelle da vincere dicono dove. */
export function apriLivree(ui: HTMLElement, voci: VoceIndice[], vernice: string, colori: { rione: string; su: string }, scegli: (id: string) => void) {
  const el = document.createElement('div'), ora = livreaScelta(), prima = document.activeElement as HTMLElement | null, tutte = voci.map(livreaDi), mie = tutte.filter((l) => l.vinta).length
  el.className = 'parco livree'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Scegli il disegno dell’auto')
  el.style.cssText = `--rione:${colori.rione};--su:${colori.su}`
  el.innerHTML = `<div class="parco-testa"><h2>Disegni</h2><span>${mie ? `${mie} di ${tutte.length} vinti` : 'Vinci una gara e il suo disegno è tuo'}</span><button class="chiudi" aria-label="Chiudi">✕</button></div>
    <div class="parco-griglia"><button class="posto ${ora ? '' : 'scelto'}" data-l=""><i class="campione" style="background:${vernice}"></i><b>Tinta unita</b><small>Solo la vernice</small></button>
    ${tutte.map((l) => `<button class="posto ${l.id === ora ? 'scelto' : ''} ${l.vinta ? '' : 'chiusa'}" data-l="${l.id}" ${l.vinta ? '' : 'aria-disabled="true"'}><i class="campione" style="background:${vernice};color:${colorDisegno(l.colore, vernice)}">${campione(l.disegno)}</i><b>${l.nome}</b><small>${l.vinta ? l.idea : `Vinci la ${l.id.startsWith('coppa-') ? 'coppa' : 'gara'} per averla`}</small></button>`).join('')}</div>`
  const chiudi = () => { el.remove(); removeEventListener('keydown', esc); prima?.focus() }, esc = (e: KeyboardEvent) => { if (e.key === 'Escape') chiudi() }
  addEventListener('keydown', esc)
  el.querySelector('.chiudi')!.addEventListener('click', chiudi)
  el.querySelectorAll<HTMLButtonElement>('.posto:not(.chiusa)').forEach((b) => b.addEventListener('click', () => { scegliLivrea(b.dataset.l!); scegli(b.dataset.l!); chiudi() }))
  ui.appendChild(el); el.querySelector<HTMLElement>('.posto.scelto')?.focus()
}
