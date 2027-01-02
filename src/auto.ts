// Le auto in 3D: carica il modello, lo colora, accende le luci e gli mette il numero di gara.
//
// `creaAuto` torna subito un'auto già utilizzabile (gruppo, perni, luci): la carrozzeria compare appena il
// modello è arrivato. Chi vuole essere sicuro che ci sia già aspetta `caricaAuto` prima.
//
// Tutta la scocca è un solo pezzo con una sola trama: vernice, fanali, numero, polvere e bozzi li fa lo shader.
// La vernice nella trama è magenta (#E0109A): lo shader toglie il magenta e ci mette il colore scelto, lasciando
// com'è tutto il resto (bianco e nero della livrea, vetri, gomme).

import { colorDisegno, GLSL_LIVREA } from './livree'
import * as THREE from 'three'
import { resegone } from './cartelloni'
import { leggera } from './minima'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { AUTO, FORME, type Forma } from './auto-dati'
import misureTutte from './auto-misure.json'
import type { Auto } from './fisica'

export { AUTO, FORME, type Forma } from './auto-dati'

/** I colori del giocatore. */
export const COLORI_AUTO: Record<string, string> = {
  rosso: '#e4101f', bordeaux: '#7d1128', arancio: '#ff5a00', giallo: '#ffc800', lime: '#a8d60a', verde: '#00a850', bosco: '#14502f', turchese: '#00b8a4', azzurro: '#00a8e8', blu: '#1a3fe0', viola: '#7a22d8', rosa: '#ff4f9a', bianco: '#f2f3f0', sabbia: '#d9bf94', grigio: '#8b9299', nero: '#17191d',
  'giallo-fluo': '#e6ff00', 'verde-fluo': '#39ff14', 'arancio-fluo': '#ff7a1a', fucsia: '#ff14a8', lilla: '#b99cff', acqua: '#7ff0e0', oro: '#c8961e', bronzo: '#8a5a2e',
}
/** Quanti colori stanno nel menu; gli altri si trovano in officina e nel profilo. */
export const COLORI_NEL_MENU = 16
export const NOMI_COLORI: Record<string, string> = {
  rosso: 'Rosso', bordeaux: 'Bordeaux', arancio: 'Arancio', giallo: 'Giallo', lime: 'Lime', verde: 'Verde', bosco: 'Verde bosco', turchese: 'Turchese', azzurro: 'Azzurro', blu: 'Blu', viola: 'Viola', rosa: 'Rosa', bianco: 'Bianco', sabbia: 'Sabbia', grigio: 'Grigio', nero: 'Nero',
  'giallo-fluo': 'Giallo fluo', 'verde-fluo': 'Verde fluo', 'arancio-fluo': 'Arancio fluo', fucsia: 'Fucsia', lilla: 'Lilla', acqua: 'Acqua', oro: 'Oro', bronzo: 'Bronzo',
}

export const formaValida = (f: string | null | undefined): f is Forma => !!f && (FORME as readonly string[]).includes(f)

type Ruota = 'davantiS' | 'davantiD' | 'dietroS' | 'dietroD'
export interface Misure { L: number; W: number; H: number; r: number; perni: Record<Ruota, number[]> }
export const MISURE = misureTutte as unknown as Record<Forma, Misure>
const RUOTE: Ruota[] = ['davantiS', 'davantiD', 'dietroS', 'dietroD']

export interface ModelloAuto {
  forma: Forma
  misure: Misure
  gruppo: THREE.Group
  /** la parte che si inclina (rollio, beccheggio, molleggio) */
  scocca: THREE.Group
  /** le quattro ruote: `rotation.x` le fa girare */
  ruote: THREE.Object3D[]
  /** i perni davanti: `rotation.y` li fa sterzare */
  anteriori: THREE.Object3D[]
  /** 0 … 1: ruote mosse come in foto quando girano forte, un disco sfumato sopra il cerchio (main.ts lo regola con la rotazione) */
  mosso: (v: number) => void
  /** segnaposto dei fari: la posizione e l'intensità (`material.emissiveIntensity`) le usa meteo.ts */
  fari: THREE.Mesh[]
  stop: { emissiveIntensity: number }
  retro: { emissiveIntensity: number }
  frecce: [{ emissiveIntensity: number }, { emissiveIntensity: number }]
  /** la vernice: basta cambiarle `color` */
  carrozzeria: THREE.MeshPhysicalMaterial
  /** ruote posteriori e scarico, per segni e fumo */
  dietro: { z: number; x: number }
  scarico: THREE.Vector3
  raggio: number
  /** come si consuma in gara: polvere, ammaccature, molleggio (vedi vivi e pulisci) */
  aspetto: Aspetto
}

export interface Aspetto {
  sporco: { value: number }
  /** fango, neve e acqua addosso (0-1), e un seme per non avere due auto sporche uguali */
  addosso: { value: THREE.Vector4 }
  /** quattro bozzi: posizione nella scocca e profondità in metri */
  ammacchi: { value: THREE.Vector4[] }
  dondola: { z: number; vz: number; x: number; vx: number }
  /** livrea (livree.ts): quale disegno, e il suo colore */
  livrea: { value: THREE.Vector4 }
  /** i pezzi vinti (pezzi.ts): la tinta dei cerchi, e quale oggetto sul tetto */
  cerchi: { value: THREE.Vector4 }
  tetto: string
  /** il colore dei fari (pezzi.ts), e fino a quando accenderli per farli vedere nel menu (performance.now) */
  fari: { value: THREE.Color }
  provaFari: number
  /** la vernice speciale: 0 di serie, 1 opaca, 2 metallizzata, 3 cangiante, 4 cromata, 5 sfumata, e il suo secondo colore */
  finitura: { value: THREE.Vector4 }
  numero: { value: THREE.Texture | null }
  /** lo stemma bluceleste sul cofano: 1 se c'è */
  stemma: { value: number }
  /** le linee accese sulla carrozzeria: colore, e 1 se ci sono (2 = arcobaleno, che scorre) */
  neon: { value: THREE.Vector4 }
  ora: { value: number }
  arcobaleno: { cerchi: boolean; luci: boolean }
  prossimo: number
  molla: { y: number; v: number; yPrec: number; vyPrec: number; nuova: boolean; /** quanto la strada ha dato una botta in questo fotogramma (m/s²) */ botta: number }
  frequenza: number
  d: { W: number; L: number; quota: number }
}

// ---------------------------------------------------------------- modelli
interface Modello {
  scocca: THREE.BufferGeometry
  /** i vetri aggiunti dove il modello era aperto (scripts/auto-meshy.mjs) */
  vetri: THREE.BufferGeometry | null
  ruote: Record<Ruota, THREE.BufferGeometry>
  trame: { map: THREE.Texture | null; normalMap: THREE.Texture | null; ruvido: THREE.Texture | null }
}
const caricatore = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
const pronti = new Map<Forma, Modello>()
const inArrivo = new Map<Forma, Promise<Modello>>()
/** auto in scena per ogni forma: le altre si possono buttare quando la memoria serve */
const inUso = new Map<Forma, number>()
/** quante auto non in scena si tengono pronte (nel garage si va avanti e indietro) */
const RISERVA = 3
let latoTrame = 2048

/** Trame più piccole (telefoni): va detto prima di caricare le auto. Si scarica allora public/auto/telefono, con le trame
 *  già a 1024 px: un terzo dei byte (scripts/auto-compatta.mjs). */
export function trameLeggere(sì: boolean) { latoTrame = sì ? 1024 : 2048 }

/** I modelli arrivano compressi: qui tornano numeri normali, in metri, con le ruote centrate sul perno.
 *  Un pezzo senza normali ha le facce piatte (scripts/auto-compatta.mjs le toglie per pesare meno): si rifanno qui,
 *  una per triangolo, uguali a quelle di prima. */
export function distesa(m: THREE.Mesh, via?: number[]) {
  let g = new THREE.BufferGeometry()
  for (const [nome, n] of [['position', 3], ['normal', 3], ['uv', 2]] as const) {
    const a = m.geometry.getAttribute(nome)
    if (!a) continue // i vetri non hanno trama
    const v = new Float32Array(a.count * n)
    for (let i = 0; i < a.count; i++) for (let k = 0; k < n; k++) v[i * n + k] = a.getComponent(i, k)
    g.setAttribute(nome, new THREE.BufferAttribute(v, n))
  }
  g.setIndex(m.geometry.getIndex())
  m.updateWorldMatrix(true, false)
  g.applyMatrix4(m.matrixWorld)
  if (via) g.translate(-via[0], -via[1], -via[2])
  if (!g.getAttribute('normal')) { if (g.index) g = g.toNonIndexed(); g.computeVertexNormals() }
  g.computeBoundingSphere(); g.computeBoundingBox()
  return g
}

async function rimpicciolisci(t: THREE.Texture | null, lato: number) {
  const im = t?.image as ImageBitmap | undefined
  if (!t || !im || im.width <= lato || typeof createImageBitmap === 'undefined') return
  try {
    t.image = await createImageBitmap(im, { resizeWidth: lato, resizeHeight: lato, resizeQuality: 'medium' })
    im.close?.()
  } catch { /* browser senza ridimensionamento: resta com'è */ }
}

async function scarica(forma: Forma): Promise<Modello> {
  const s = (await caricatore.loadAsync(`./auto/${latoTrame < 2048 ? 'telefono/' : ''}${forma}.glb`)).scene
  s.updateMatrixWorld(true)
  const cerca = (nome: string) => {
    let m: THREE.Mesh | null = null
    s.getObjectByName(nome)?.traverse((o) => { if ((o as THREE.Mesh).isMesh) m ??= o as THREE.Mesh })
    if (!m) throw new Error(`auto ${forma}: manca ${nome}`)
    return m as THREE.Mesh
  }
  const scocca = cerca('scocca'), mat = scocca.material as THREE.MeshStandardMaterial
  const trame = { map: mat.map, normalMap: mat.normalMap, ruvido: mat.roughnessMap }
  await Promise.all([rimpicciolisci(trame.map, latoTrame), rimpicciolisci(trame.normalMap, latoTrame / 2), rimpicciolisci(trame.ruvido, latoTrame / 2)])
  if (trame.map) trame.map.anisotropy = 8
  const p = MISURE[forma].perni
  return { scocca: distesa(scocca), vetri: s.getObjectByName('vetri') ? distesa(cerca('vetri')) : null, ruote: Object.fromEntries(RUOTE.map((r) => [r, distesa(cerca(r), p[r])])) as Modello['ruote'], trame }
}

/** Scarica un'auto (una volta sola); un secondo tentativo se la rete fa i capricci. */
export function caricaAuto(forma: Forma): Promise<Modello> {
  const c = pronti.get(forma)
  if (c) { pronti.delete(forma); pronti.set(forma, c); return Promise.resolve(c) } // la più recente in fondo
  let p = inArrivo.get(forma)
  if (!p) {
    p = scarica(forma).catch(() => scarica(forma)).then((m) => { pronti.set(forma, m); sfoltisci(); sciogli(forma); return m }).finally(() => inArrivo.delete(forma))
    inArrivo.set(forma, p)
  }
  return p
}

function sfoltisci() {
  const libere = [...pronti.keys()].filter((f) => !inUso.get(f))
  for (const f of libere.slice(0, Math.max(0, libere.length - RISERVA))) {
    const m = pronti.get(f)!
    m.scocca.dispose()
    m.vetri?.dispose()
    for (const g of Object.values(m.ruote)) g.dispose()
    for (const t of Object.values(m.trame)) { t?.dispose(); (t?.image as ImageBitmap | undefined)?.close?.() }
    pronti.delete(f)
  }
}

/** Manda una trama alla scheda grafica a strisce, una per fotogramma: una 2048 intera ferma la pagina anche 40 ms. */
export async function trameAStrisce(r: THREE.WebGLRenderer, t: THREE.Texture, quadro: () => Promise<unknown>) {
  const im = t.image as ImageBitmap | undefined, alta = 256
  if (!im || typeof ImageBitmap === 'undefined' || !(im instanceof ImageBitmap) || im.height <= alta || t.flipY || (r.properties.get(t) as { __webglTexture?: unknown }).__webglTexture) { r.initTexture(t); return }
  const strisce = await Promise.all(Array.from({ length: Math.ceil(im.height / alta) }, (_, i) => createImageBitmap(im, 0, i * alta, im.width, Math.min(alta, im.height - i * alta), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' })))
  await quadro()
  // solo lo spazio, senza i dati; i livelli piccoli si rifanno una volta sola, all'ultima striscia
  const mip = t.generateMipmaps
  t.source.dataReady = false
  try { r.initTexture(t) } finally { t.source.dataReady = true }
  for (const [i, s] of strisce.entries()) {
    const x = new THREE.Texture(s as unknown as HTMLImageElement)
    t.generateMipmaps = mip && i === strisce.length - 1
    r.copyTextureToTexture(x, t, null, new THREE.Vector2(0, i * alta))
    s.close()
    await quadro()
  }
  t.generateMipmaps = mip
}

/** L'auto esce di scena: il suo modello può essere buttato. Si guarda dopo, non subito: chi congeda un'auto e ne
 *  crea un'altra uguale (una nuova griglia con le stesse auto) non deve scaricarla di nuovo. */
export function congeda(m: ModelloAuto) {
  m.gruppo.removeFromParent()
  if (m.gruppo.userData.via) return
  m.gruppo.userData.via = true
  inUso.set(m.forma, Math.max(0, (inUso.get(m.forma) ?? 1) - 1))
  m.carrozzeria.dispose()
  setTimeout(sfoltisci, 0)
}

/** Le auto create mentre è `sì` non si scaricano finché non torna `no`: così la presentazione e il primo menu
 *  arrivano prima, perché gli avversari (nascosti) non rubano la rete a strade e case. Chi ne ha bisogno subito
 *  usa `caricaAuto`, che non aspetta (la tua auto, la griglia al semaforo). */
let trattenute: { forma: Forma; vai: () => void }[] | null = null
export function trattieniAuto(sì: boolean) {
  if (sì) { trattenute ??= []; return }
  const v = trattenute ?? []
  trattenute = null
  for (const t of v) t.vai()
}
/** Un modello arrivato comunque (qualcuno l'ha chiesto con caricaAuto): chi lo aspettava si veste subito. */
function sciogli(forma: Forma) {
  if (!trattenute) return
  const mie = trattenute.filter((t) => t.forma === forma)
  trattenute = trattenute.filter((t) => t.forma !== forma)
  for (const t of mie) t.vai()
}

// ---------------------------------------------------------------- trame comuni
const numeri = new Map<number, THREE.Texture>()
let stemmaTrama: THREE.Texture | null = null
/** Lo stemma del bluceleste, nostro: uno scudo blu col Resegone celeste (la stessa sagoma dei manifesti) sopra il lago.
 *  Niente nomi, date o stemmi veri: sono marchi di chi li ha. */
export function disegnaStemma(g: CanvasRenderingContext2D, s: number) {
  const scudo = (k: number) => { g.beginPath(); g.moveTo(s * k, s * k); g.lineTo(s * (1 - k), s * k); g.lineTo(s * (1 - k), s * 0.55); g.quadraticCurveTo(s * (1 - k), s * (0.86 - k * 0.3), s / 2, s * (1 - k * 0.6)); g.quadraticCurveTo(s * k, s * (0.86 - k * 0.3), s * k, s * 0.55); g.closePath() }
  g.clearRect(0, 0, s, s)
  g.fillStyle = '#ffffff'; scudo(0.04); g.fill()
  g.fillStyle = '#123a9c'; scudo(0.09); g.fill()
  g.save(); scudo(0.09); g.clip()
  g.fillStyle = '#8fd3f4'; resegone(g, s * 0.09, s * 0.2, s * 0.82, s * 0.36)
  g.fillRect(0, s * 0.62, s, s * 0.06) // la riva
  g.strokeStyle = '#8fd3f4'; g.lineWidth = s * 0.035; g.lineCap = 'round'
  for (const y of [0.75, 0.84]) { g.beginPath(); for (let i = 0; i <= 8; i++) { const x = s * (0.12 + i * 0.095); i ? g.quadraticCurveTo(x - s * 0.047, s * (y - (i % 2 ? 0.03 : -0.03)), x, s * y) : g.moveTo(x, s * y) } g.stroke() }
  g.restore()
}
function tramaStemma() {
  if (stemmaTrama) return stemmaTrama
  const c = document.createElement('canvas'); c.width = c.height = 256
  disegnaStemma(c.getContext('2d')!, 256)
  stemmaTrama = new THREE.CanvasTexture(c); stemmaTrama.colorSpace = THREE.SRGBColorSpace; stemmaTrama.anisotropy = 8
  return stemmaTrama
}

/** Il numero di gara: tabella bianca con gli angoli tagliati, come nelle prove speciali. */
function tramaNumero(n: number) {
  let t = numeri.get(n)
  if (t) return t
  const c = document.createElement('canvas'); c.width = c.height = 256
  const g = c.getContext('2d')!
  const disegna = () => {
    g.clearRect(0, 0, 256, 256)
    const forma = (k: number) => { g.beginPath(); g.moveTo(k + 44, k); g.lineTo(256 - k, k); g.lineTo(256 - k, 212 - k * 0.4); g.lineTo(212 - k * 0.4, 256 - k); g.lineTo(k, 256 - k); g.lineTo(k, k + 44); g.closePath() }
    g.fillStyle = '#0c0d10'; forma(6); g.fill()
    g.fillStyle = '#ffffff'; forma(20); g.fill()
    g.fillStyle = '#0c0d10'; g.font = "italic 900 190px 'Barlow Condensed', 'Arial Narrow', sans-serif"; g.textAlign = 'center'; g.textBaseline = 'alphabetic'
    g.fillText(String(n), 122, 196)
  }
  disegna()
  t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8
  numeri.set(n, t)
  // il carattere può arrivare dopo: si ridisegna
  void document.fonts?.load("italic 900 190px 'Barlow Condensed'").then(() => { disegna(); t!.needsUpdate = true }).catch(() => {})
  return t
}

let ombraTrama: THREE.Texture | null = null
/** Ombra morbida sotto l'auto: la tiene «appoggiata» anche senza ombre in tempo reale. */
function trameOmbra() {
  if (ombraTrama) return ombraTrama
  const c = document.createElement('canvas'); c.width = c.height = 64
  const g = c.getContext('2d')!
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 31)
  gr.addColorStop(0, 'rgba(0,0,0,0.8)'); gr.addColorStop(0.6, 'rgba(0,0,0,0.6)'); gr.addColorStop(1, 'rgba(0,0,0,0)')
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64)
  ombraTrama = new THREE.CanvasTexture(c)
  return ombraTrama
}

// ---------------------------------------------------------------- l'auto
/** il disco del mosso delle ruote, raggio 1 (si scala col cerchio), rivolto verso +z */
const DISCO = new THREE.CircleGeometry(1, 28)
const VETRO = new THREE.MeshStandardMaterial({ color: '#13181c', roughness: 0.16, metalness: 0, envMapIntensity: 0.7, side: THREE.DoubleSide })

export function creaAuto(colore = COLORI_AUTO.rosso, numero = 7, trasparente = false, forma: Forma = 'gerenzone'): ModelloAuto {
  if (!formaValida(forma)) forma = 'gerenzone'
  const D = AUTO[forma], M = MISURE[forma]
  const gruppo = new THREE.Group(), scocca = new THREE.Group()
  gruppo.add(scocca)

  const stop = { emissiveIntensity: 0.35 }, retro = { emissiveIntensity: 0 }
  const frecce: ModelloAuto['frecce'] = [{ emissiveIntensity: 0 }, { emissiveIntensity: 0 }]
  // i fari veri stanno nella trama: questo pezzetto invisibile dice solo dove sono e quanto sono accesi
  const faro = new THREE.MeshStandardMaterial({ emissiveIntensity: 0.3, colorWrite: false, depthWrite: false })
  const [fx, fy] = D.luci.davanti[0]
  const fari = [-1, 1].map((s) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.05, 0.05), faro)
    m.position.set(s * fx, fy, M.L / 2 - 0.12); m.visible = false
    scocca.add(m)
    return m
  })

  const aspetto: Aspetto = {
    sporco: { value: 0 }, fari: { value: new THREE.Color(1, 0.95, 0.86) }, provaFari: 0, addosso: { value: new THREE.Vector4(0, 0, 0, (numero * 7.3) % 50) }, ammacchi: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(0, -9, 0, 0)) }, prossimo: 0, dondola: { z: 0, vz: 0, x: 0, vx: 0 }, livrea: { value: new THREE.Vector4() }, stemma: { value: 0 }, cerchi: { value: new THREE.Vector4(0, 0, 0, 0) } /* w 0: nessuna tinta finché pezzi.ts non monta i cerchi vinti */, tetto: '', finitura: { value: new THREE.Vector4() }, neon: { value: new THREE.Vector4() }, ora: { value: 0 }, arcobaleno: { cerchi: false, luci: false }, numero: { value: numero > 0 ? tramaNumero(numero) : null },
    molla: { y: 0, v: 0, yPrec: 0, vyPrec: 0, nuova: true, botta: 0 },
    frequenza: M.r > 0.39 ? 1.25 : M.H < 1.35 ? 2.1 : 1.6, // alte e con le ruote grandi: molleggio lento
    d: { W: M.W * 0.92, L: M.L, quota: M.H * 0.42 },
  }
  const carrozzeria = new THREE.MeshPhysicalMaterial({ color: colore, roughness: 1, metalness: 1, clearcoat: leggera ? 0 : 0.9, clearcoatRoughness: 0.12, envMapIntensity: 1.1, side: THREE.DoubleSide }) // due facce: molte lamiere sono un foglio solo
  const gomme = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 1 })
  if (trasparente) for (const m of [carrozzeria, gomme]) { m.transparent = true; m.opacity = 0.35; m.depthWrite = false }
  // qualche sbavatura di magenta è finita sulle gomme: lì torna grigia
  const tinteRuote = { cerchi: aspetto.cerchi, raggioRuota: { value: M.r } }
  gomme.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, tinteRuote)
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vRuota;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRuota = position.yz;')
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec4 cerchi;\nuniform float raggioRuota;\nvarying vec2 vRuota;').replace('#include <map_fragment>', `#include <map_fragment>
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(diffuseColor.g), smoothstep(0.02, 0.1, min(diffuseColor.r, diffuseColor.b) - diffuseColor.g));
      // cerchi vinti: si tinge il chiaro dentro il cerchio, i vuoti fra le razze e la gomma restano neri
      float chiaroR = dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1)), rR = length(vRuota) / raggioRuota, bordoR = smoothstep(0.575, 0.59, rR) * (1.0 - smoothstep(0.64, 0.655, rR));
      float tintoR = cerchi.w * max(bordoR, (1.0 - smoothstep(0.66, 0.74, rR)) * smoothstep(0.035, 0.16, chiaroR)); // il bordo c'è sempre: si vede anche sui cerchi neri
      diffuseColor.rgb = mix(diffuseColor.rgb, cerchi.rgb * clamp(0.45 + chiaroR, 0.0, 1.0), tintoR);`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
      metalnessFactor *= 1.0 - tintoR * 0.75;`)
  }
  vernicia(carrozzeria, { forma, aspetto, numero, faro, stop, retro, frecce })

  const ruote: THREE.Object3D[] = [], anteriori: THREE.Object3D[] = []
  const dischi: THREE.Mesh[] = [], mossoMat = new THREE.MeshStandardMaterial({ color: '#55585f', roughness: 0.4, metalness: 0.6, transparent: true, opacity: 0, depthWrite: false })
  const mosso = (v: number) => {
    const w = aspetto.cerchi.value
    if (w.w > 0) mossoMat.color.setRGB(w.x * 0.6, w.y * 0.6, w.z * 0.6); else mossoMat.color.set('#55585f')
    mossoMat.opacity = v * 0.7
    for (const d of dischi) d.visible = v > 0.02
  }
  const posti = RUOTE.map((nome) => {
    const perno = new THREE.Group(), r = new THREE.Group(), p = M.perni[nome]
    perno.position.set(p[0], p[1], p[2])
    perno.add(r); gruppo.add(perno)
    ruote.push(r)
    if (nome.startsWith('davanti')) anteriori.push(perno)
    return [nome, r] as const
  })

  if (!trasparente) {
    const o = new THREE.Mesh(new THREE.PlaneGeometry(M.W * 1.15, M.L * 1.12).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ map: trameOmbra(), transparent: true, depthWrite: false, opacity: 0.8, color: '#000', polygonOffset: true, polygonOffsetFactor: -4 }))
    o.position.y = 0.035; o.renderOrder = 1
    gruppo.add(o)
  }

  inUso.set(forma, (inUso.get(forma) ?? 0) + 1)
  const vesti = (m: Modello) => {
    if (gruppo.userData.via) return
    for (const mat of [carrozzeria, gomme]) {
      mat.map = m.trame.map; mat.normalMap = m.trame.normalMap; mat.roughnessMap = mat.metalnessMap = m.trame.ruvido
      mat.needsUpdate = true
    }
    const pezzo = (g: THREE.BufferGeometry, mat: THREE.Material, dove: THREE.Object3D) => {
      const x = new THREE.Mesh(g, mat); x.castShadow = !trasparente; x.receiveShadow = !trasparente
      dove.add(x)
    }
    pezzo(m.scocca, carrozzeria, scocca)
    if (m.vetri && !trasparente) pezzo(m.vetri, VETRO, scocca)
    for (const [nome, r] of posti) {
      pezzo(m.ruote[nome], gomme, r)
      // il disco del mosso: sul fianco esterno, grande quanto il cerchio; quando la ruota gira forte copre razze e vuoti
      if (trasparente) continue
      const g = m.ruote[nome]; g.computeBoundingBox()
      const bb = g.boundingBox!, fuori = M.perni[nome][0] >= 0 ? bb.max.x + 0.004 : bb.min.x - 0.004
      const d = new THREE.Mesh(DISCO, mossoMat); d.scale.setScalar(M.r * 0.7); d.position.x = fuori; d.rotation.y = fuori >= 0 ? Math.PI / 2 : -Math.PI / 2
      d.visible = false; d.renderOrder = 2; r.add(d); dischi.push(d)
    }
  }
  const già = pronti.get(forma)
  const scaricala = () => {
    if (gruppo.userData.via) return // uscita di scena mentre aspettava
    void caricaAuto(forma).then(vesti).catch(() => {
      // senza rete: una sagoma liscia, così si corre lo stesso
      const g = new THREE.BoxGeometry(M.W * 0.85, M.H * 0.6, M.L * 0.95).translate(0, M.H * 0.5, 0)
      scocca.add(new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: colore, roughness: 0.5 })))
    })
  }
  if (già) vesti(già)
  else if (trattenute && !inArrivo.has(forma)) trattenute.push({ forma, vai: scaricala })
  else scaricala()

  return {
    forma, misure: M, gruppo, scocca, ruote, anteriori, mosso, fari, stop, retro, frecce, carrozzeria,
    dietro: { z: M.perni.dietroS[2], x: Math.abs(M.perni.dietroS[0]) },
    scarico: new THREE.Vector3(M.W * 0.22, M.r * 0.8, -M.L / 2 - 0.05),
    raggio: M.r, aspetto,
  }
}

/** Lo shader della scocca. Stesso codice per tutte le auto, quindi un solo programma: i valori sono di ogni auto. */
function vernicia(m: THREE.MeshPhysicalMaterial, a: { forma: Forma; aspetto: Aspetto; numero: number; faro: THREE.MeshStandardMaterial } & Pick<ModelloAuto, 'stop' | 'retro' | 'frecce'>) {
  const D = AUTO[a.forma], M = MISURE[a.forma], q = (v?: number[]) => new THREE.Vector4(...((v ?? [0, -9, 0, 0]) as [number, number, number, number]))
  const vivo = (f: () => number) => ({ get value() { return f() } }) // letto a ogni fotogramma
  const uni: Record<string, { value: unknown }> = {
    sporco: a.aspetto.sporco, addosso: a.aspetto.addosso, ammacchi: a.aspetto.ammacchi, livrea: a.aspetto.livrea,
    luceA: { value: q(D.luci.davanti[0]) }, luceB: { value: q(D.luci.davanti[1]) }, luceD: { value: q(D.luci.dietro) },
    disegna: { value: new THREE.Vector2(D.luci.disegna === 'entrambe' ? 1 : 0, D.luci.disegna ? 1 : 0) },
    accese: { value: new THREE.Vector4() }, coloreFari: a.aspetto.fari, frecciaSD: { value: new THREE.Vector2() },
    lunga: { value: M.L }, zLuce: { value: D.luci.fino ?? 99 }, alta: { value: M.H },
    numero: a.aspetto.numero, finitura: a.aspetto.finitura, neon: a.aspetto.neon, oraNeon: a.aspetto.ora,
    numTetto: { value: new THREE.Vector4(D.tetto[0], D.tetto[1], 0, a.numero > 0 ? 1 : 0) },
    // lo stemma sul cofano: dove sta, a un terzo dell'auto verso il muso, e quanto è grande (mezza larghezza, in metri)
    stemma: a.aspetto.stemma, stemmaT: { value: tramaStemma() }, stemmaDove: { value: new THREE.Vector2(M.L * 0.31, 0.24) },
    numPorta: { value: new THREE.Vector4(...(D.porta ?? [0, 0, 1]), D.porta && a.numero > 0 ? 1 : 0) },
    lampeggio: vivo(() => !D.lampeggia ? 0 : document.documentElement.classList.contains('meno-movimento') ? 1.2 : Math.floor(performance.now() / 190) % 4 < 2 ? 1 : -1),
    lampY: { value: D.lampeggia ?? 99 },
  }
  const acc = uni.accese.value as THREE.Vector4, fr = uni.frecciaSD.value as THREE.Vector2
  uni.accese = { get value() { return acc.set(a.faro.emissiveIntensity, a.stop.emissiveIntensity, a.retro.emissiveIntensity, 0) } }
  uni.frecciaSD = { get value() { return fr.set(a.frecce[0].emissiveIntensity, a.frecce[1].emissiveIntensity) } }

  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uni)
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nuniform vec4 ammacchi[4];\nvarying float vBozzo;\nvarying vec3 vPos;\nvarying vec3 vNor;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vPos = position; vNor = normal; vBozzo = 0.0;
        for (int i = 0; i < 4; i++) {
          vec3 dd = position - ammacchi[i].xyz;
          float k = exp(-dot(dd, dd) * 14.0) * ammacchi[i].w;
          transformed -= normal * k;
          vBozzo += k;
        }`)
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform float zLuce, sporco, lunga, alta, lampeggio, lampY;
        uniform vec4 addosso, finitura, neon;
        uniform float oraNeon;
        float spH(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 4375.85); }
        float spR(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(spH(i), spH(i + vec2(1.0, 0.0)), f.x), mix(spH(i + vec2(0.0, 1.0)), spH(i + 1.0), f.x), f.y); }
        uniform vec4 luceA, luceB, luceD, accese, numTetto, numPorta; uniform vec3 coloreFari;
        uniform vec2 disegna, frecciaSD;
        uniform sampler2D numero, stemmaT;
        uniform float stemma;
        uniform vec2 stemmaDove;
        varying float vBozzo;
        varying vec3 vPos;
        varying vec3 vNor;
        ${GLSL_LIVREA}
        // 1 dentro il riquadro della luce (uguale a destra e a sinistra), sfumato sul bordo
        float riquadro(vec4 l) {
          vec2 d = abs(vec2(abs(vPos.x) - l.x, vPos.y - l.y)) - l.zw;
          return 1.0 - smoothstep(-0.012, 0.012, max(d.x, d.y));
        }`)
      .replace('#include <map_fragment>', `
        vec3 colVernice = diffuseColor.rgb;
        vec3 tr = vec3(0.5);
        #ifdef USE_MAP
          tr = texture2D(map, vMapUv).rgb;
        #endif
        // quanto magenta c'è: rosso sopra il verde, e il blu che lo segue (i fanali rossi non hanno blu)
        float rg = tr.r - tr.g, bg = tr.b - tr.g;
        float vernice = clamp(rg / 0.74, 0.0, 1.25) * smoothstep(0.05, 0.16, bg / max(rg, 0.004));
        vec3 resto = max(tr - vernice * vec3(0.7454, 0.0052, 0.3231), 0.0);
        // vernici speciali: la cangiante gira di colore dove la lamiera sfugge allo sguardo, la sfumata va verso la coda
        if (finitura.x > 2.5 && finitura.x < 3.5) colVernice = mix(finitura.yzw, colVernice, smoothstep(0.12, 0.62, abs(dot(normalize(vNormal), normalize(vViewPosition)))));
        else if (finitura.x > 4.5) colVernice = mix(colVernice, finitura.yzw, 1.0 - smoothstep(-lunga * 0.34, lunga * 0.42, vPos.z));
        else if (finitura.x > 3.5) {
          // cromata: cielo chiaro sopra, terra scura sotto, con lo stacco netto dell'orizzonte come nel metallo vero
          float oriz = reflect(-normalize(vViewPosition), normalize(vNormal) * (gl_FrontFacing ? 1.0 : -1.0)).y;
          colVernice = mix(colVernice, vec3(1.0), 0.45) * mix(0.16, 1.5, smoothstep(0.0, 0.1, oriz)) * (1.0 - 0.45 * smoothstep(0.25, 0.9, oriz));
        } else if (finitura.x > 1.5) colVernice *= 0.5 + 1.15 * pow(abs(dot(normalize(vNormal), normalize(vViewPosition))), 2.6); // metallizzata: piena di fronte, fonda di taglio
        else if (finitura.x > 0.5) colVernice = mix(colVernice, vec3(dot(colVernice, vec3(0.3, 0.6, 0.1))), 0.22) * 0.72;
        colVernice = mix(colVernice, livrea.yzw, clamp(disegnoLivrea(vPos, vNor.y, alta, lunga), 0.0, 1.0));
        diffuseColor.rgb = resto + vernice * colVernice;
        // il numero di gara, proiettato dall'alto e sulle portiere
        float tinta = 1.0;
        if (numTetto.w > 0.5) {
          vec2 u = vec2(-vPos.x, vPos.z - numTetto.x) / numTetto.y;
          if (vNor.y > 0.55 && max(abs(u.x), abs(u.y)) < 1.0 && vPos.y > alta * 0.3) {
            vec4 n = texture2D(numero, u * 0.5 + 0.5);
            diffuseColor.rgb = mix(diffuseColor.rgb, n.rgb, n.a); tinta = 1.0 - n.a;
          }
        }
        if (stemma > 0.5) {
          vec2 u = vec2(vPos.x, stemmaDove.x - vPos.z) / stemmaDove.y; // girato: si legge guardando l'auto dal muso
          if (vNor.y > 0.6 && vernice > 0.5 && max(abs(u.x), abs(u.y)) < 1.0) {
            vec4 n = texture2D(stemmaT, u * 0.5 + 0.5);
            diffuseColor.rgb = mix(diffuseColor.rgb, n.rgb, n.a); tinta = min(tinta, 1.0 - n.a);
          }
        }
        if (numPorta.w > 0.5) {
          vec2 u = vec2(-sign(vPos.x) * (vPos.z - numPorta.x), vPos.y - numPorta.y) / numPorta.z;
          if (abs(vNor.x) > 0.5 && max(abs(u.x), abs(u.y)) < 1.0 && abs(vPos.x) > 0.3) {
            vec4 n = texture2D(numero, u * 0.5 + 0.5);
            diffuseColor.rgb = mix(diffuseColor.rgb, n.rgb, n.a); tinta = min(tinta, 1.0 - n.a);
          }
        }
        // polvere (soprattutto in basso) e bozzi graffiati
        float basso = 1.0 - smoothstep(0.1, 0.35 + 0.35 * sporco, vPos.y / alta);
        float chiazze = 0.8 + 0.2 * sin(vPos.z * 9.0 + sin(vPos.y * 13.0) * 3.0) * sin(vPos.y * 8.0);
        float polvere = clamp(sporco * (0.06 + 0.8 * basso) * chiazze, 0.0, 0.75);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.42, 0.36, 0.29), polvere * 0.85);
        // fango: le ruote lo tirano sulle fiancate, più in basso e dietro ogni ruota, e la coda se lo prende tutto
        float fango = 0.0, neveA = 0.0;
        if (addosso.x > 0.01 || addosso.y > 0.01) {
          float h = vPos.y / alta, coda = smoothstep(-lunga * 0.36, -lunga * 0.5, vPos.z);
          vec2 pf = abs(vNor.x) > 0.5 ? vPos.zy : vPos.xy; pf += addosso.w + (vPos.x > 0.0 ? 7.0 : 0.0);
          // le scie dietro le ruote: davanti a z = 0,31 della lunghezza, dietro a -0,31
          float scia = max(exp(-pow((vPos.z - lunga * 0.2) / (lunga * 0.12), 2.0)), exp(-pow((vPos.z + lunga * 0.41) / (lunga * 0.1), 2.0)));
          float quota = 0.2 + 0.24 * scia + 0.3 * coda;
          // rumore a più scale, ogni volta girato: niente quadretti
          vec2 g1 = mat2(0.8, 0.6, -0.6, 0.8) * pf; float larghe = 0.6 * spR(pf * 3.7) + 0.4 * spR(g1 * 8.3 + 3.0), fini = 0.45 * spR(g1 * 31.0) + 0.35 * spR(pf * 67.0 + 9.0) + 0.2 * spR(g1 * 131.0);
          float schizzi = 1.0 - smoothstep(quota - 0.16, quota + 0.24, h + (larghe - 0.5) * 0.3);
          fango = addosso.x * clamp(schizzi * (0.45 + 0.75 * smoothstep(0.66 - 0.55 * schizzi, 0.86 - 0.5 * schizzi, 0.35 * larghe + 0.65 * fini)), 0.0, 1.0) * (1.0 - smoothstep(0.75, 0.95, vNor.y));
          vec3 terraF = mix(vec3(0.15, 0.112, 0.075), vec3(0.27, 0.215, 0.155), fini) * (1.0 - 0.35 * addosso.z);
          diffuseColor.rgb = mix(diffuseColor.rgb, terraF, fango * 0.93);
          // neve: si pianta sulla coda e in basso, e resta in un velo su quello che guarda in su
          float su = smoothstep(0.7, 0.95, vNor.y) * smoothstep(0.42, 0.62, larghe + 0.25 * fini);
          neveA = addosso.y * clamp(schizzi * (0.4 + 0.8 * smoothstep(0.3, 0.62, 0.5 * larghe + 0.5 * fini + 0.12 * coda)) + 0.6 * su, 0.0, 1.0);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.9, 0.93, 0.97), neveA * 0.92);
        }
        float graffio = clamp(vBozzo * 24.0, 0.0, 1.0);
        float righe = 0.5 + 0.5 * sin(vPos.z * 160.0 + vPos.y * 45.0);
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.05), vec3(0.4), righe * righe), graffio * 0.42);`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        float vern = min(vernice, 1.0) * tinta;
        roughnessFactor = min(roughnessFactor, 0.55);
        if (finitura.x > 0.5) roughnessFactor = mix(roughnessFactor, finitura.x < 1.5 ? 0.82 : finitura.x < 2.5 ? 0.4 : finitura.x < 3.5 ? 0.3 : finitura.x < 4.5 ? 0.1 : roughnessFactor, vern);
        roughnessFactor = mix(roughnessFactor, 0.9, max(max(polvere, graffio), max(fango * (1.0 - 0.6 * addosso.z), neveA)));
        // sotto la pioggia la vernice pulita è lucida
        roughnessFactor = mix(roughnessFactor, 0.12, addosso.z * 0.6 * (1.0 - max(max(fango, neveA), polvere)));`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
        metalnessFactor *= (1.0 - vernice) * tinta * 0.7;
        if (finitura.x > 1.5 && finitura.x < 4.5) metalnessFactor = mix(metalnessFactor, finitura.x < 2.5 ? 0.6 : finitura.x < 3.5 ? 0.45 : 0.96, vern * (1.0 - max(polvere, max(fango, neveA))));`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float lum = dot(tr, vec3(0.3, 0.6, 0.1)), nonVernice = 1.0 - smoothstep(0.1, 0.35, vernice);
        // di notte un filo di luce propria: l'auto si legge anche vista da dietro, lontano dai lampioni
        totalEmissiveRadiance += diffuseColor.rgb * 0.05 * clamp((accese.x - 0.3) / 5.0, 0.0, 1.0);
        if (neon.w > 0.5) {
          // una linea lungo le fiancate che sale verso la coda, il giro dei paraurti e due righe sul tetto e sul cofano
          float hN = vPos.y / alta, zN = vPos.z / lunga, axN = abs(vPos.x), riga = 0.33 + 0.07 * smoothstep(0.1, -0.42, zN), w = 0.012 + fwidth(hN);
          bool sopraN = vNor.y > 0.62 && hN > 0.4;
          float dN = sopraN ? abs(axN - 0.46) * 0.55 : abs(hN - riga), kN = smoothstep(w * 1.5, w * 0.5, dN), alone = exp(-dN * dN * 700.0) * 0.28;
          vec3 cN = neon.rgb;
          if (neon.w > 1.5) cN = 0.5 + 0.5 * cos(6.2832 * (zN * 1.1 + oraNeon + vec3(0.0, 0.33, 0.67)));
          totalEmissiveRadiance += cN * (kN * 2.6 + alone) * (1.0 - 0.6 * max(fango, neveA));
        }
        if (vPos.z > lunga * 0.1 && vNor.z > -0.2) {
          float k = max(riquadro(luceA), riquadro(luceB)) * nonVernice;
          float acceso = max(smoothstep(0.12, 0.5, lum), disegna.x * riquadro(luceA));
          totalEmissiveRadiance += coloreFari * k * acceso * accese.x * 0.9;
          float lato = vPos.x > 0.0 ? frecciaSD.x : frecciaSD.y;
          totalEmissiveRadiance += vec3(1.0, 0.36, 0.02) * riquadro(luceA) * max(nonVernice, disegna.x) * step(luceA.x, abs(vPos.x)) * lato;
        } else if (vPos.z < -lunga * 0.4 && vNor.z < 0.2) {
          float k = riquadro(luceD) * step(-zLuce, vPos.z);
          vec3 rosso = vec3(1.0, 0.03, 0.02);
          totalEmissiveRadiance += rosso * k * (0.35 + 0.65 * max(nonVernice, disegna.y)) * accese.y;
          float lato = vPos.x > 0.0 ? frecciaSD.x : frecciaSD.y;
          totalEmissiveRadiance += vec3(1.0, 0.36, 0.02) * k * max(nonVernice, disegna.y) * step(luceD.x, abs(vPos.x)) * lato;
          totalEmissiveRadiance += vec3(1.0) * k * step(abs(vPos.x), luceD.x - luceD.z * 0.3) * accese.z;
        }
        if (vPos.y > lampY && vernice < 0.1 && max(tr.r, max(tr.g, tr.b)) - min(tr.r, min(tr.g, tr.b)) > 0.12) {
          // metà e metà: si accendono a turno
          float turno = lampeggio > 1.1 ? 1.0 : step(0.0, lampeggio * vPos.x);
          totalEmissiveRadiance += tr * tr * 14.0 * turno;
        }`)
      // il riflesso diretto del sole sulla lamiera e sulla vernice lucida: col sole basso davanti era tanto forte da
      // bruciare di bianco tutto il tetto (col bloom). Lo si comprime oltre una soglia: resta il lampo, non la macchia.
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>
        { float pS = max(reflectedLight.directSpecular.r, max(reflectedLight.directSpecular.g, reflectedLight.directSpecular.b));
          if (pS > 0.5) reflectedLight.directSpecular *= (0.5 + (pS - 0.5) / (1.0 + (pS - 0.5) * 1.4)) / pS; }
        #ifdef USE_CLEARCOAT
        { float pC = max(clearcoatSpecularDirect.r, max(clearcoatSpecularDirect.g, clearcoatSpecularDirect.b));
          if (pC > 0.5) clearcoatSpecularDirect *= (0.5 + (pC - 0.5) / (1.0 + (pC - 0.5) * 1.4)) / pC; }
        #endif`)
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
        #ifdef USE_CLEARCOAT
          material.clearcoat *= 1.0 - max(polvere, graffio);
          if (finitura.x > 0.5 && finitura.x < 1.5) material.clearcoat *= 1.0 - vern * 0.95;
        #endif`)
  }
  m.customProgramCacheKey = () => 'auto-giro'
}

/** Mette (o toglie, con null) la livrea di un rione sulla vernice dell'auto. Il bluceleste porta anche lo stemma sul cofano. */
export function vesti(m: ModelloAuto, l: { id?: string; disegno: number; colore: string } | null, vernice: string) {
  m.aspetto.stemma.value = l?.id === 'bluceleste' ? 1 : 0
  if (!l) { m.aspetto.livrea.value.set(0, 0, 0, 0); return }
  const c = new THREE.Color(colorDisegno(l.colore, vernice)); m.aspetto.livrea.value.set(l.disegno, c.r, c.g, c.b)
}

/** Il numero di gara sul tetto e sulle portiere. */
export function numera(m: ModelloAuto, n: number) { m.aspetto.numero.value = tramaNumero(n) }

/** Una botta da un'altra auto: la lamiera rientra dove si sono toccate e la scocca dà uno scossone.
 *  (nx, nz) = da che parte arriva la spinta, nel mondo. */
export function ammacca(m: ModelloAuto, a: Auto, x: number, z: number, nx: number, nz: number, forza: number) {
  const s = m.aspetto, sn = Math.sin(a.θ), cs = Math.cos(a.θ), dx = x - a.x, dz = z - a.z
  const lz = THREE.MathUtils.clamp(dx * sn + dz * cs, -s.d.L / 2, s.d.L / 2), lx = THREE.MathUtils.clamp(dx * cs - dz * sn, -s.d.W / 2, s.d.W / 2)
  if (forza > 0.1) {
    const vicino = s.ammacchi.value.find((b) => Math.hypot(b.x - lx, b.z - lz) < 0.45), b = vicino ?? s.ammacchi.value[s.prossimo++ % 4]
    if (!vicino) b.set(lx, s.d.quota, lz, 0)
    b.w = Math.min(0.1, b.w + forza * 0.075)
    s.sporco.value = Math.min(1, s.sporco.value + forza * 0.05)
  }
  s.dondola.vz += (nx * cs - nz * sn) * forza * 1.9; s.dondola.vx += (nx * sn + nz * cs) * forza * 1.2; s.molla.v += forza * 0.5
}

/** Un passo di vita dell'auto (lo chiama la gara a ogni passo di fisica): la polvere cresce con la
 *  strada fatta e con le sgommate, gli urti contro le transenne lasciano un bozzo, la scocca molleggia
 *  sulle gobbe e sui cambi di pendenza. Niente numeri casuali: si rigioca uguale. */
export function vivi(m: ModelloAuto, a: Auto, dt: number, clima = { bagnato: 0, pioggia: 0, manto: 0 }) {
  const s = m.aspetto, v = a.velocità
  // l'acqua lava la polvere; il fango viene dal bordo della strada, molto di più se è bagnato; la neve si attacca col manto
  const ad = s.addosso.value, { bagnato, pioggia, manto } = clima, asciutto = 1 - Math.max(bagnato, manto)
  s.sporco.value = THREE.MathUtils.clamp(s.sporco.value + dt * ((v * 0.0004 + a.slittamento * 0.012) * asciutto - pioggia * 0.02), 0, 1)
  const bordo = Math.abs(a.pos.d) > a.pos.larghezza / 2 - 1.5 ? 1 : 0, umido = bagnato * (1 - manto)
  ad.x = Math.min(1, ad.x + dt * v * (umido * (0.0011 + 0.002 * bordo) + asciutto * bordo * 0.0006) * (1 - 0.7 * ad.x))
  ad.y = THREE.MathUtils.clamp(ad.y + dt * (manto > 0.3 ? v * (0.0011 + 0.0016 * bordo) * manto * (1 - 0.7 * ad.y) : -0.02), 0, 1)
  ad.z += (Math.max(pioggia, bagnato * 0.5) - ad.z) * Math.min(1, dt * 0.4)
  // dondolio dopo una botta: rollio e beccheggio tornano a posto oscillando
  const dn = s.dondola
  for (const k of ['z', 'x'] as const) { const vk = k === 'z' ? 'vz' : 'vx'; dn[vk] += (-190 * dn[k] - 9 * dn[vk]) * dt; dn[k] = THREE.MathUtils.clamp(dn[k] + dn[vk] * dt, -0.13, 0.13) }
  // molleggio: una molla smorzata spinta dall'accelerazione verticale della strada
  const ml = s.molla
  if (ml.nuova) { ml.yPrec = a.y; ml.vyPrec = 0; ml.nuova = false }
  const vy = (a.y - ml.yPrec) / dt
  const acc = THREE.MathUtils.clamp((vy - ml.vyPrec) / dt, -40, 40)
  ml.yPrec = a.y; ml.vyPrec = vy; ml.botta = Math.abs(acc)
  const w = 2 * Math.PI * s.frequenza
  ml.v += (-w * w * ml.y - 2 * 0.32 * w * ml.v - acc * 0.9) * dt
  ml.y = THREE.MathUtils.clamp(ml.y + ml.v * dt, -0.07, 0.05)
  m.scocca.position.y = ml.y
}

/** Auto come uscita dal garage: per una corsa nuova. */
export function pulisci(m: ModelloAuto) {
  const s = m.aspetto
  s.sporco.value = 0; s.addosso.value.set(0, 0, 0, s.addosso.value.w)
  for (const b of s.ammacchi.value) b.set(0, -9, 0, 0)
  s.prossimo = 0; Object.assign(s.dondola, { z: 0, vz: 0, x: 0, vx: 0 })
  Object.assign(s.molla, { y: 0, v: 0, nuova: true })
  m.scocca.position.y = 0
}
