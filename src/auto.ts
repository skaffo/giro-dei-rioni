// Le auto: quattro forme inventate (nessun marchio, nessun modello vero copiato), disegnate nel codice.
// La carrozzeria è un «loft»: tante sezioni trasversali lungo l'auto, ognuna descritta da poche curve
// (fondo, linea di cintura, tetto, larghezza in pianta). Ne escono superfici morbide e continue, con i
// passaruota ritagliati, i vetri dove il tetto sale e i montanti dove serve. Materiali PBR: vernice con
// trasparente (clearcoat) che riflette il cielo vero, vetri scuri, cromature, gomme con cerchi a razze.
// Guarda verso +z. Il gruppo esterno segue la strada, la scocca dentro rolla e beccheggia.

import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

export const COLORI_AUTO: Record<string, string> = {
  rosso: '#a3161c', azzurro: '#5d93b8', crema: '#e4d6b0', verde: '#2f5a40', giallo: '#e0a82a',
}

/** Forme d'auto, tutte inventate. */
export type Forma = 'tonda' | 'scatoletta' | 'furgoncino' | 'fuoristrada'

export const NOMI_FORME: Record<Forma, string> = {
  tonda: 'Tonda', scatoletta: 'Scatoletta', furgoncino: 'Furgoncino', fuoristrada: 'Fuoristrada',
}

export interface ModelloAuto {
  gruppo: THREE.Group
  scocca: THREE.Group
  ruote: THREE.Object3D[]
  anteriori: THREE.Object3D[]
  fari: THREE.Mesh[]
  stop: THREE.MeshStandardMaterial
  retro: THREE.MeshStandardMaterial
  frecce: [THREE.MeshStandardMaterial, THREE.MeshStandardMaterial] // sinistra, destra
  carrozzeria: THREE.MeshPhysicalMaterial
  /** dove sono le ruote posteriori (per i segni a terra) e lo scarico, in coordinate dell'auto */
  dietro: { z: number; x: number }
  scarico: THREE.Vector3
  raggio: number
}

// ---------------------------------------------------------------- descrizione delle forme

type Curva = [number, number][] // [t, valore], t da -1 (coda) a +1 (muso)

interface Disegno {
  L: number; W: number // lunghezza e larghezza (m)
  r: number; assi: [number, number] // raggio ruota e posizione degli assi (t)
  carreggiata: number // metà distanza tra le ruote (centro gomma)
  gomma: number // larghezza gomma
  sotto: Curva // quota del fondo
  spalla: Curva // linea di cintura: cofano, fianchi, baule
  tetto: Curva // solo sopra l'abitacolo; dove è più basso della spalla non c'è abitacolo
  largo: Curva // larghezza in pianta (frazione di W/2)
  rientro: number // quanto si stringe l'abitacolo in alto (tumblehome)
  pancia: number // fianchi bombati
  spigolo: number // 0 = spalla tonda, 1 = squadrata
  montanti: [number, number][] // intervalli di t dove il vetro laterale lascia posto alla lamiera
  epoca: 'vecchia' | 'nuova' // cromature e fari tondi, o plastica nera e fari rettangolari
  tettoChiaro?: boolean // tetto bicolore color crema
  porte: number[] // t delle linee delle porte
  cofano: number // t dove finisce il cofano (base del parabrezza)
}

const DISEGNI: Record<Forma, Disegno> = {
  // utilitaria tonda anni '60: piccola, bombata, cromature sottili
  tonda: {
    L: 3.3, W: 1.5, r: 0.28, assi: [-0.61, 0.6], carreggiata: 0.66, gomma: 0.17,
    sotto: [[-1, 0.4], [-0.86, 0.27], [0.86, 0.27], [1, 0.38]],
    spalla: [[-1, 0.64], [-0.88, 0.76], [-0.6, 0.81], [-0.3, 0.83], [0.2, 0.83], [0.5, 0.8], [0.84, 0.74], [1, 0.66]],
    tetto: [[-0.64, 0.81], [-0.5, 1.12], [-0.32, 1.3], [-0.05, 1.34], [0.16, 1.31], [0.44, 0.8]],
    largo: [[-1, 0.78], [-0.93, 0.93], [-0.8, 0.99], [-0.2, 1], [0.8, 0.99], [0.93, 0.93], [1, 0.78]],
    rientro: 0.8, pancia: 1.035, spigolo: 0.15, montanti: [[-0.13, -0.07]], epoca: 'vecchia',
    porte: [0.38, -0.12], cofano: 0.44,
  },
  // scatoletta anni '80: spigoli tesi, tanto vetro, paraurti di plastica
  scatoletta: {
    L: 3.62, W: 1.58, r: 0.29, assi: [-0.63, 0.62], carreggiata: 0.7, gomma: 0.18,
    sotto: [[-1, 0.33], [-0.92, 0.26], [0.92, 0.26], [1, 0.31]],
    spalla: [[-1, 0.86], [-0.9, 0.9], [-0.4, 0.89], [0.4, 0.85], [0.9, 0.79], [1, 0.73]],
    tetto: [[-0.955, 0.9], [-0.9, 1.3], [-0.82, 1.4], [-0.5, 1.43], [0.12, 1.43], [0.47, 0.85]],
    largo: [[-1, 0.9], [-0.97, 0.98], [-0.9, 1], [0.9, 1], [0.97, 0.98], [1, 0.9]],
    rientro: 0.86, pancia: 1.005, spigolo: 0.85, montanti: [[-0.06, 0.01], [-0.91, -0.77]], epoca: 'nuova',
    porte: [0.47, -0.04], cofano: 0.47,
  },
  // furgoncino anni '60: un volume solo, muso corto, tetto chiaro
  furgoncino: {
    L: 3.6, W: 1.52, r: 0.27, assi: [-0.66, 0.6], carreggiata: 0.67, gomma: 0.17,
    sotto: [[-1, 0.34], [-0.9, 0.27], [0.9, 0.27], [1, 0.36]],
    spalla: [[-1, 0.94], [-0.9, 0.98], [0.55, 0.98], [0.8, 0.92], [0.94, 0.8], [1, 0.66]],
    tetto: [[-0.975, 0.98], [-0.95, 1.76], [-0.89, 1.84], [0.5, 1.85], [0.68, 1.8], [0.88, 0.98]],
    largo: [[-1, 0.9], [-0.96, 0.98], [-0.88, 1], [0.8, 1], [0.94, 0.95], [1, 0.84]],
    rientro: 0.9, pancia: 1.01, spigolo: 0.35, montanti: [[0.3, 0.36], [-0.2, -0.14], [-0.94, -0.84]], epoca: 'vecchia',
    tettoChiaro: true, porte: [0.68, 0.33, -0.17], cofano: 0.88,
  },
  // fuoristrada squadrato: ruote grandi, passaruota neri, ruota di scorta dietro
  fuoristrada: {
    L: 3.85, W: 1.72, r: 0.37, assi: [-0.6, 0.6], carreggiata: 0.76, gomma: 0.24,
    sotto: [[-1, 0.58], [-0.86, 0.48], [0.86, 0.48], [1, 0.58]],
    spalla: [[-1, 1.04], [-0.9, 1.1], [0.2, 1.1], [0.6, 1.08], [0.9, 1.04], [1, 0.96]],
    tetto: [[-0.94, 1.1], [-0.91, 1.74], [-0.85, 1.8], [0.18, 1.8], [0.3, 1.76], [0.42, 1.12]],
    largo: [[-1, 0.93], [-0.97, 0.99], [-0.9, 1], [0.9, 1], [0.97, 0.99], [1, 0.93]],
    rientro: 0.93, pancia: 1.0, spigolo: 0.9, montanti: [[-0.2, -0.14], [-0.62, -0.55]], epoca: 'nuova',
    porte: [0.38, -0.17], cofano: 0.42,
  },
}

/** Interpolazione cubica monotona (Fritsch–Carlson): curve morbide senza rimbalzi. */
function valuta(c: Curva, t: number) {
  if (t <= c[0][0]) return c[0][1]
  const n = c.length
  if (t >= c[n - 1][0]) return c[n - 1][1]
  let i = 0
  while (t > c[i + 1][0]) i++
  const d = (k: number) => (c[k + 1][1] - c[k][1]) / (c[k + 1][0] - c[k][0])
  const m = (k: number) => {
    if (k === 0) return d(0)
    if (k === n - 1) return d(n - 2)
    const a = d(k - 1), b = d(k)
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b)
  }
  const h = c[i + 1][0] - c[i][0], s = (t - c[i][0]) / h
  const s2 = s * s, s3 = s2 * s
  return (2 * s3 - 3 * s2 + 1) * c[i][1] + (s3 - 2 * s2 + s) * h * m(i) + (-2 * s3 + 3 * s2) * c[i + 1][1] + (s3 - s2) * h * m(i + 1)
}

/** senza indici (per unire i pezzi), senza avvisi se lo è già */
const ni = (g: THREE.BufferGeometry) => (g.index ? g.toNonIndexed() : g)

const liscio = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }

// ---------------------------------------------------------------- carrozzeria a sezioni

type Chiave = 'vernice' | 'tetto' | 'vetro' | 'cromo' | 'scuro' | 'gomma' | 'cerchio' | 'faro' | 'stop' | 'frecciaS' | 'frecciaD' | 'retro' | 'targa' | 'interno'

interface Sagoma { pezzi: { geo: THREE.BufferGeometry; mat: Chiave }[]; ruota: { geo: THREE.BufferGeometry; mat: Chiave }[]; dettagli: THREE.Texture; d: Disegno }

const SUDDIVISIONI = [3, 2, 2, 2, 2, 1, 4, 2, 2, 3] // punti tra un punto di controllo e l'altro della sezione

function carrozzeria(d: Disegno) {
  const mezzo = d.L / 2
  const NZ = 64
  const T: number[] = []
  for (let k = 0; k < NZ; k++) { const u = -1 + (2 * k) / (NZ - 1); T.push(u * 0.55 + 0.45 * Math.sin((Math.PI / 2) * u)) }
  const zDi = (t: number) => t * mezzo
  const altezzaAbitacolo = (t: number) => {
    const a = d.tetto[0][0], b = d.tetto[d.tetto.length - 1][0]
    if (t <= a || t >= b) return 0
    return Math.max(0, valuta(d.tetto, t) - valuta(d.spalla, t))
  }
  const arco = (t: number) => {
    const z = zDi(t)
    let y = -1
    for (const ta of d.assi) {
      const zc = zDi(ta), R = d.r + 0.075
      const dz = Math.abs(z - zc)
      if (dz < R) y = Math.max(y, d.r + Math.sqrt(R * R - dz * dz) * 0.97)
    }
    return y
  }
  // i punti di controllo di mezza sezione (x ≥ 0), dal fondo al centro del tetto
  const controlli = (t: number): [number, number][] => {
    const w = (d.W / 2) * valuta(d.largo, t)
    const yB = valuta(d.sotto, t), yS = valuta(d.spalla, t)
    const h = altezzaAbitacolo(t)
    const gh = liscio(0, 0.14, h)
    const wr = w * d.rientro, sp = d.spigolo
    const lerp = (a: [number, number], b: [number, number], k: number): [number, number] => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]
    const p: [number, number][] = [
      [0, yB],
      [w * 0.8, yB],
      [w * (0.96 + 0.03 * sp), yB + 0.07],
      [w * d.pancia, yB + 0.5 * (yS - yB)],
      [w * 0.995, yS - 0.06 - 0.02 * (1 - sp)],
      [w * (0.975 - 0.03 * (1 - sp)), yS - 0.005],
      [w * (0.93 - 0.04 * (1 - sp)), yS + 0.02],
      lerp([w * 0.8, yS + 0.045], [wr, yS + 0.02 + h * 0.84], gh),
      lerp([w * 0.58, yS + 0.06], [wr * (0.95 - 0.04 * (1 - sp)), yS + h - 0.01], gh),
      lerp([w * 0.3, yS + 0.07], [wr * 0.6, yS + h + 0.012], gh),
      [0, yS + 0.075 + (h + 0.02 - 0.075) * gh],
    ]
    // passaruota: il fianco sotto l'arco si alza
    const ya = arco(t)
    if (ya > 0) for (const j of [1, 2, 3]) p[j][1] = Math.min(Math.max(p[j][1], ya), p[4][1] - 0.03 * (4 - j))
    return p
  }
  // sezione completa: Catmull-Rom sui punti di controllo, simmetrica attorno a x = 0
  const sezione = (t: number) => {
    const c = controlli(t)
    const P = [[-c[1][0], c[1][1]] as [number, number], ...c, [-c[9][0], c[9][1]] as [number, number]]
    const out: { x: number; y: number; v: number; seg: number }[] = []
    for (let j = 0; j < c.length - 1; j++) {
      const p0 = P[j], p1 = P[j + 1], p2 = P[j + 2], p3 = P[j + 3]
      const n = SUDDIVISIONI[j]
      for (let s = 0; s < n; s++) {
        const u = s / n, u2 = u * u, u3 = u2 * u
        const f = (a: number, b: number, cc: number, dd: number) => 0.5 * (2 * b + (-a + cc) * u + (2 * a - 5 * b + 4 * cc - dd) * u2 + (-a + 3 * b - 3 * cc + dd) * u3)
        out.push({ x: Math.max(0, f(p0[0], p1[0], p2[0], p3[0])), y: f(p0[1], p1[1], p2[1], p3[1]), v: (j + u) / 10, seg: j })
      }
    }
    out.push({ x: 0, y: c[10][1], v: 1, seg: 9 })
    return out
  }
  const prima = sezione(0)
  const M = prima.length // punti di mezza sezione
  const R = 2 * M - 2 // punti dell'anello intero (i due centri non si ripetono)
  const pos: number[] = [], uv: number[] = []
  const anelli: { x: number; y: number }[][] = []
  for (const t of T) {
    const s = sezione(t)
    const anello: { x: number; y: number; v: number }[] = []
    for (let i = 0; i < M; i++) anello.push(s[i]) // lato destro (x > 0), dal fondo al tetto
    for (let i = M - 2; i >= 1; i--) anello.push({ ...s[i], x: -s[i].x }) // lato sinistro, dal tetto al fondo
    for (const q of anello) { pos.push(q.x, q.y, zDi(t)); uv.push((t + 1) / 2, q.v) }
    anelli.push(anello)
  }
  const segDi = sezione(0).map((q) => q.seg)
  const segAnello = (i: number) => (i < M ? segDi[i] : segDi[2 * M - 2 - i])
  // a quale materiale va ogni striscia tra due sezioni
  const indici: Record<string, number[]> = { vernice: [], tetto: [], vetro: [], scuro: [] }
  const zona = (t: number) => {
    const h = altezzaAbitacolo(t)
    const dt = 0.01
    const pend = Math.abs(valuta(d.tetto, t + dt) - valuta(d.tetto, t - dt)) / (2 * dt * mezzo)
    const ripido = h > 0.03 && pend > 0.85
    const montante = d.montanti.some(([a, b]) => t > a && t < b)
    const laterale = h > 0.17 && !ripido && !montante
    return { ripido, laterale }
  }
  for (let k = 0; k < NZ - 1; k++) {
    const { ripido, laterale } = zona((T[k] + T[k + 1]) / 2)
    for (let i = 0; i < R; i++) {
      const a = k * R + i, b = k * R + ((i + 1) % R), c = a + R, e = b + R
      // la striscia tra i e i+1 prende il segmento del suo punto più basso
      const sg = i < M - 1 ? segAnello(i) : segAnello((i + 1) % R)
      let m = 'vernice'
      if (sg === 0) m = 'scuro'
      else if (sg === 6) m = laterale ? 'vetro' : 'vernice'
      else if (sg >= 7) m = ripido ? 'vetro' : sg >= 8 ? 'tetto' : 'vernice'
      // l'anello gira in senso antiorario visto dal muso: così le normali vanno verso fuori
      indici[m].push(a, b, c, b, e, c)
    }
  }
  // tappi davanti e dietro (ventaglio)
  const tappo = (k: number, avanti: boolean) => {
    const base = pos.length / 3
    const an = anelli[k], z = zDi(T[k])
    let cy = 0
    for (const q of an) cy += q.y
    cy /= an.length
    pos.push(0, cy, z); uv.push(avanti ? 1 : 0, 0.5)
    for (let i = 0; i < R; i++) {
      const a = k * R + i, b = k * R + ((i + 1) % R)
      if (avanti) indici.vernice.push(base, a, b); else indici.vernice.push(base, b, a)
    }
  }
  tappo(0, false); tappo(NZ - 1, true)
  const fai = (I: number[]) => {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
    g.setIndex(I)
    return g
  }
  // normali morbide calcolate su tutta la carrozzeria insieme, poi divise per materiale
  const tutta = fai(Object.values(indici).flat())
  tutta.computeVertexNormals()
  const normali = tutta.getAttribute('normal')
  const pezzi: { geo: THREE.BufferGeometry; mat: Chiave }[] = []
  for (const [m, I] of Object.entries(indici)) {
    if (!I.length) continue
    const g = fai(I); g.setAttribute('normal', normali)
    pezzi.push({ geo: g.toNonIndexed(), mat: m as Chiave })
  }
  // per mettere i pezzi sulla superficie: larghezza e quote a un certo t
  const forma = (t: number) => {
    const c = controlli(t)
    return { w: (d.W / 2) * valuta(d.largo, t), yB: valuta(d.sotto, t), yS: valuta(d.spalla, t), h: altezzaAbitacolo(t), fianco: c[3][0] }
  }
  return { pezzi, forma }
}

/** Le linee delle porte, del cofano e le maniglie, disegnate in una trama che moltiplica la vernice. */
function trameDettagli(d: Disegno) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 256
  const g = c.getContext('2d')!
  g.fillStyle = '#fff'; g.fillRect(0, 0, 1024, 256)
  const X = (t: number) => ((t + 1) / 2) * 1024
  const Y = (v: number) => (1 - v) * 256 // la trama si legge capovolta (flipY)
  g.strokeStyle = 'rgba(20,20,20,0.75)'; g.lineWidth = 2.2
  const linea = (t0: number, v0: number, t1: number, v1: number) => { g.beginPath(); g.moveTo(X(t0), Y(v0)); g.lineTo(X(t1), Y(v1)); g.stroke() }
  // porte: linee verticali sul fianco (v tra 0,12 e 0,6), maniglie sotto la cintura
  for (const t of d.porte) linea(t, 0.13, t, 0.6)
  for (let i = 0; i + 1 < d.porte.length; i++) {
    const t = d.porte[i + 1] + 0.05
    g.fillStyle = 'rgba(25,25,25,0.85)'; g.fillRect(X(t), Y(0.555), 16, 5)
    g.fillStyle = 'rgba(255,255,255,0.6)'; g.fillRect(X(t), Y(0.555), 16, 1.5)
  }
  // cofano e baule: la linea che corre sopra il fianco (v ≈ 0,64) dal parabrezza al muso
  if (d.cofano < 0.85) {
    linea(d.cofano + 0.02, 0.645, 0.985, 0.645)
    linea(0.985, 0.645, 0.985, 1)
  }
  if (d.epoca === 'vecchia' && d.cofano < 0.85) linea(-0.985, 0.645, d.tetto[0][0] - 0.02, 0.645)
  // fondo dei fianchi un po' più scuro (sporco di strada)
  const gr = g.createLinearGradient(0, Y(0.1), 0, Y(0.3))
  gr.addColorStop(0, 'rgba(40,36,30,0.35)'); gr.addColorStop(1, 'rgba(40,36,30,0)')
  g.fillStyle = gr; g.fillRect(0, Y(0.3), 1024, Y(0.1) - Y(0.3))
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4
  return t
}

/** La ruota: gomma tornita con la spalla arrotondata, cerchio con le razze, coprimozzo. */
function ruota(d: Disegno) {
  const r = d.r, w = d.gomma, rc = r * 0.62
  const profilo: THREE.Vector2[] = []
  // (raggio, posizione lungo l'asse), dall'interno all'esterno
  const N = 10
  profilo.push(new THREE.Vector2(rc, -w / 2))
  for (let i = 0; i <= N; i++) {
    const a = -Math.PI / 2 + (i / N) * Math.PI
    profilo.push(new THREE.Vector2(r - 0.045 + Math.cos(a) * 0.045, Math.sin(a) * (w / 2)))
  }
  profilo.push(new THREE.Vector2(rc, w / 2))
  const gomma = new THREE.LatheGeometry(profilo, 28).rotateZ(-Math.PI / 2)
  const pezzi: { geo: THREE.BufferGeometry; mat: Chiave }[] = [{ geo: ni(gomma), mat: 'gomma' }]
  const cer: THREE.BufferGeometry[] = []
  const fuori = w / 2 - 0.02 // la faccia esterna del cerchio, verso +x (si gira per le ruote di sinistra)
  cer.push(new THREE.CylinderGeometry(rc, rc, 0.02, 24).rotateZ(Math.PI / 2).translate(fuori - 0.05, 0, 0))
  cer.push(new THREE.TorusGeometry(rc - 0.01, 0.014, 6, 24).rotateY(Math.PI / 2).translate(fuori - 0.01, 0, 0))
  const razze = d.epoca === 'vecchia' ? 0 : d.L > 3.8 ? 6 : 5
  for (let i = 0; i < razze; i++) {
    const a = (i / razze) * Math.PI * 2
    cer.push(new THREE.BoxGeometry(0.02, rc * 0.82, 0.05).translate(0, rc * 0.45, 0).rotateX(a).translate(fuori - 0.025, 0, 0))
  }
  pezzi.push({ geo: mergeGeometries(cer.map(ni)), mat: 'cerchio' })
  // coprimozzo cromato (bombato sulle vecchie)
  const mozzo = d.epoca === 'vecchia'
    ? new THREE.SphereGeometry(rc * 0.78, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.28, 1).rotateZ(-Math.PI / 2).translate(fuori - 0.035, 0, 0)
    : new THREE.CylinderGeometry(rc * 0.25, rc * 0.28, 0.03, 12).rotateZ(Math.PI / 2).translate(fuori - 0.02, 0, 0)
  pezzi.push({ geo: ni(mozzo), mat: 'cromo' })
  if (d.epoca === 'vecchia') {
    // cerchio in lamiera color crema, dietro il coprimozzo
    pezzi.push({ geo: ni(new THREE.CircleGeometry(rc * 0.98, 24).rotateY(Math.PI / 2).translate(fuori - 0.045, 0, 0)), mat: 'interno' })
  }
  return pezzi
}

const sagome = new Map<Forma, Sagoma>()

function sagoma(forma: Forma): Sagoma {
  const pronta = sagome.get(forma)
  if (pronta) return pronta
  const d = DISEGNI[forma]
  const { pezzi, forma: su } = carrozzeria(d)
  const mezzo = d.L / 2
  const P = (geo: THREE.BufferGeometry, mat: Chiave) => pezzi.push({ geo: ni(geo), mat })
  const vecchia = d.epoca === 'vecchia'
  const fronte = su(1), coda = su(-1)
  const zF = mezzo + 0.004, zC = -mezzo - 0.004
  const yLuce = Math.min(fronte.yS - 0.11, fronte.yB + (fronte.yS - fronte.yB) * 0.62)

  // paraurti: cromati e sottili sulle vecchie, di plastica e spessi sulle nuove
  for (const [z, f] of [[zF, fronte], [zC, coda]] as const) {
    const s = Math.sign(z)
    const larg = f.w * 2 + (vecchia ? 0.08 : 0.04)
    const alto = vecchia ? 0.07 : 0.16, prof = vecchia ? 0.09 : 0.16
    const y = vecchia ? f.yB + 0.03 : f.yB + 0.06
    P(new RoundedBoxGeometry(larg, alto, prof, 3, alto * 0.45).translate(0, y, z + s * (prof / 2 - 0.03)), vecchia ? 'cromo' : 'scuro')
    // estremità che girano sui fianchi
    for (const sx of [-1, 1]) P(new RoundedBoxGeometry(prof, alto, 0.32, 3, alto * 0.45).translate(sx * (larg / 2 - prof / 2), y, z - s * 0.13), vecchia ? 'cromo' : 'scuro')
    if (vecchia) for (const sx of [-1, 1]) P(new RoundedBoxGeometry(0.06, 0.16, 0.08, 2, 0.025).translate(sx * f.w * 0.42, y + 0.06, z + s * 0.03), 'cromo')
    // targa bianca, senza scritte
    P(new THREE.PlaneGeometry(vecchia ? 0.34 : 0.52, 0.11).rotateY(s > 0 ? 0 : Math.PI).translate(0, s > 0 ? y + (vecchia ? 0.1 : 0) : y + alto / 2 + 0.1, z + s * (s > 0 && !vecchia ? prof - 0.02 : 0.012)), 'targa')
  }

  // fari: tondi con la ghiera cromata, o rettangolari sotto un vetro
  const fari: { geo: THREE.BufferGeometry; mat: Chiave }[] = []
  for (const sx of [-1, 1]) {
    const x = sx * fronte.w * (forma === 'fuoristrada' ? 0.66 : 0.6)
    if (vecchia || forma === 'fuoristrada') {
      const rf = forma === 'fuoristrada' ? 0.11 : 0.095
      fari.push({ geo: new THREE.SphereGeometry(rf, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.35, 1).rotateX(Math.PI / 2).translate(x, yLuce, zF), mat: 'faro' })
      P(new THREE.TorusGeometry(rf + 0.006, 0.014, 8, 24).translate(x, yLuce, zF + 0.005), forma === 'fuoristrada' ? 'scuro' : 'cromo')
      // freccia sotto il faro
      P(new RoundedBoxGeometry(0.08, 0.05, 0.03, 2, 0.012).translate(sx * fronte.w * 0.78, yLuce - 0.15, zF), sx > 0 ? 'frecciaS' : 'frecciaD')
    } else {
      fari.push({ geo: new RoundedBoxGeometry(0.36, 0.13, 0.04, 2, 0.015).translate(x, yLuce + 0.02, zF), mat: 'faro' })
      P(new RoundedBoxGeometry(0.1, 0.13, 0.04, 2, 0.015).translate(sx * fronte.w * 0.92, yLuce + 0.02, zF - 0.02), sx > 0 ? 'frecciaS' : 'frecciaD')
    }
    // fanali dietro: stop rosso, retromarcia bianca, freccia arancio
    const xc = sx * coda.w * 0.72, yc = Math.min(coda.yS - 0.12, coda.yB + (coda.yS - coda.yB) * 0.6)
    if (vecchia) {
      P(new RoundedBoxGeometry(0.1, 0.17, 0.04, 2, 0.03).translate(xc, yc, zC), 'stop')
      P(new RoundedBoxGeometry(0.1, 0.06, 0.04, 2, 0.02).translate(xc, yc - 0.13, zC), sx > 0 ? 'frecciaS' : 'frecciaD')
    } else {
      const lf = forma === 'fuoristrada' ? 0.12 : 0.3
      P(new RoundedBoxGeometry(lf, 0.12, 0.04, 2, 0.015).translate(xc - sx * 0.02, yc + 0.04, zC), 'stop')
      P(new RoundedBoxGeometry(lf, 0.05, 0.04, 2, 0.012).translate(xc - sx * 0.02, yc - 0.05, zC), 'retro')
      P(new RoundedBoxGeometry(lf, 0.05, 0.04, 2, 0.012).translate(xc - sx * 0.02, yc - 0.105, zC), sx > 0 ? 'frecciaS' : 'frecciaD')
    }
  }
  if (vecchia) for (const sx of [-1, 1]) P(new RoundedBoxGeometry(0.06, 0.05, 0.04, 2, 0.015).translate(sx * coda.w * 0.3, coda.yB + 0.12, zC), 'retro')
  pezzi.push(...fari)

  // mascherina: baffi cromati sulle vecchie, griglia nera sulle nuove (nessun marchio)
  if (forma === 'tonda') {
    for (let i = 0; i < 3; i++) P(new RoundedBoxGeometry(0.42 - i * 0.08, 0.018, 0.02, 1, 0.008).translate(0, yLuce - 0.02 - i * 0.04, zF + 0.004), 'cromo')
  } else if (forma === 'furgoncino') {
    P(new RoundedBoxGeometry(fronte.w * 1.2, 0.05, 0.02, 2, 0.01).translate(0, yLuce + 0.1, zF + 0.002), 'cromo')
    for (let i = 0; i < 4; i++) P(new RoundedBoxGeometry(0.5, 0.012, 0.02, 1, 0.005).translate(0, yLuce - 0.08 - i * 0.035, zF + 0.002), 'cromo')
  } else {
    const gw = forma === 'fuoristrada' ? fronte.w * 0.95 : fronte.w * 0.75
    P(new RoundedBoxGeometry(gw, 0.14, 0.03, 2, 0.01).translate(0, yLuce + (forma === 'fuoristrada' ? 0 : 0.02), zF - 0.005), 'scuro')
    if (forma === 'fuoristrada') for (let i = -3; i <= 3; i++) P(new THREE.BoxGeometry(0.025, 0.12, 0.012).translate(i * gw * 0.13, yLuce, zF + 0.012), 'cromo')
  }

  // specchietti alla base del parabrezza
  {
    const t = d.cofano - 0.04, f = su(t)
    for (const sx of [-1, 1]) {
      const x = sx * (f.w * 0.93 + 0.07)
      P(new THREE.CylinderGeometry(0.012, 0.012, 0.1, 6).rotateZ(Math.PI / 2).translate(sx * (f.w * 0.93 + 0.02), f.yS + 0.06, t * mezzo), 'scuro')
      P(new RoundedBoxGeometry(0.06, 0.07, 0.12, 2, 0.025).translate(x, f.yS + 0.08, t * mezzo), vecchia ? 'cromo' : 'vernice')
    }
  }
  // tergicristalli
  {
    const t = d.cofano - 0.015, f = su(t)
    for (const sx of [-0.25, 0.3]) P(new THREE.BoxGeometry(f.w * 0.55, 0.012, 0.015).rotateZ(-0.08).translate(sx * f.w, f.yS + 0.035, t * mezzo + 0.01), 'scuro')
  }
  // gocciolatoio cromato sopra i finestrini delle vecchie
  // (fatto con la trama sarebbe piatto: qui basta la riflessione della vernice)

  // fondo scuro e scarico
  {
    const m = su(0)
    P(new THREE.BoxGeometry(m.w * 1.7, 0.06, d.L * 0.86).translate(0, m.yB + 0.02, 0), 'scuro')
    P(new THREE.CylinderGeometry(0.03, 0.03, 0.22, 10).rotateX(Math.PI / 2).translate(coda.w * 0.45, coda.yB + 0.02, -mezzo + 0.04), 'cromo')
  }
  // passaruota interni scuri (si vedono attraverso l'arco)
  for (const ta of d.assi) for (const sx of [-1, 1]) {
    const f = su(ta)
    P(new THREE.CylinderGeometry(d.r + 0.07, d.r + 0.07, 0.3, 14, 1, true, 0, Math.PI).rotateZ(Math.PI / 2).translate(sx * (f.w - 0.2), d.r, ta * mezzo), 'scuro')
  }
  if (forma === 'fuoristrada') {
    // parafanghi neri sporgenti e ruota di scorta sul portellone, portapacchi
    for (const ta of d.assi) for (const sx of [-1, 1]) {
      const f = su(ta)
      P(new THREE.TorusGeometry(d.r + 0.09, 0.045, 6, 20, Math.PI).scale(1, 1, 1.6).rotateY(Math.PI / 2).translate(sx * (f.w + 0.015), d.r, ta * mezzo), 'scuro')
    }
    const rs = ruota(d)
    for (const p of rs) P(p.geo.clone().rotateY(Math.PI / 2).translate(0, coda.yB + (coda.yS - coda.yB) * 0.55 + 0.05, -mezzo - d.gomma / 2 - 0.02), p.mat)
    const m = su(-0.2)
    for (const z of [-0.6, 0.0]) P(new THREE.BoxGeometry(m.w * 1.6, 0.03, 0.04).translate(0, m.yS + m.h + 0.07, z * mezzo), 'scuro')
    for (const sx of [-1, 1]) P(new THREE.BoxGeometry(0.04, 0.04, d.L * 0.48).translate(sx * m.w * 0.78, m.yS + m.h + 0.06, -0.3 * mezzo), 'scuro')
  }
  if (forma === 'furgoncino') {
    // fascia cromata in vita e ruota di scorta sul muso no: solo la fascia
    const m = su(0)
    for (const sx of [-1, 1]) P(new THREE.BoxGeometry(0.012, 0.025, d.L * 0.82).translate(sx * (m.fianco + 0.004), m.yB + (m.yS - m.yB) * 0.5, 0), 'cromo')
  }
  if (forma === 'tonda') {
    // modanatura cromata sui fianchi
    for (const sx of [-1, 1]) {
      const pts: THREE.Vector3[] = []
      for (let t = -0.86; t <= 0.86; t += 0.04) { const f = su(t); pts.push(new THREE.Vector3(sx * (f.fianco + 0.003), f.yB + (f.yS - f.yB) * 0.62, t * mezzo)) }
      P(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.008, 4, false), 'cromo')
    }
  }

  // unisce i pezzi con lo stesso materiale: poche chiamate di disegno per auto
  const perMat = new Map<Chiave, THREE.BufferGeometry[]>()
  for (const p of pezzi) {
    const g = ni(p.geo)
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') g.deleteAttribute(k)
    if (!g.getAttribute('normal')) g.computeVertexNormals()
    if (!g.getAttribute('uv')) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.getAttribute('position').count * 2), 2))
    perMat.set(p.mat, [...(perMat.get(p.mat) ?? []), g])
  }
  const uniti = [...perMat].map(([mat, gs]) => ({ geo: mergeGeometries(gs) as THREE.BufferGeometry, mat }))
  const s: Sagoma = { pezzi: uniti, ruota: ruota(d), dettagli: trameDettagli(d), d }
  sagome.set(forma, s)
  return s
}

// ---------------------------------------------------------------- materiali e montaggio

function tondoNumero(n: number, colore: string) {
  const c = document.createElement('canvas'); c.width = c.height = 128
  const g = c.getContext('2d')!
  g.fillStyle = '#f6f1e3'; g.beginPath(); g.arc(64, 64, 60, 0, Math.PI * 2); g.fill()
  g.lineWidth = 6; g.strokeStyle = colore; g.stroke()
  g.fillStyle = '#1b1b1b'; g.font = 'bold 76px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'
  g.fillText(String(n), 64, 70)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace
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

export function creaAuto(colore = COLORI_AUTO.rosso, numero = 7, trasparente = false, forma: Forma = 'tonda'): ModelloAuto {
  if (!(forma in DISEGNI)) forma = 'tonda'
  const S = sagoma(forma), d = S.d
  const gruppo = new THREE.Group()
  const scocca = new THREE.Group()
  gruppo.add(scocca)

  const carrozzeria = new THREE.MeshPhysicalMaterial({
    color: colore, map: S.dettagli, roughness: 0.38, metalness: 0.05, clearcoat: 1, clearcoatRoughness: 0.1, envMapIntensity: 1.1,
  })
  const stop = new THREE.MeshStandardMaterial({ color: '#4a0606', emissive: '#ff1a0e', emissiveIntensity: 0.35, roughness: 0.25 })
  const retro = new THREE.MeshStandardMaterial({ color: '#d8d8d8', emissive: '#ffffff', emissiveIntensity: 0, roughness: 0.2 })
  const frecce: [THREE.MeshStandardMaterial, THREE.MeshStandardMaterial] = [0, 1].map(() =>
    new THREE.MeshStandardMaterial({ color: '#8a4a08', emissive: '#ff9a1a', emissiveIntensity: 0, roughness: 0.25 })) as [THREE.MeshStandardMaterial, THREE.MeshStandardMaterial]
  const mats: Record<Chiave, THREE.Material> = {
    vernice: carrozzeria,
    tetto: d.tettoChiaro ? new THREE.MeshPhysicalMaterial({ color: '#ece4cf', roughness: 0.4, clearcoat: 1, clearcoatRoughness: 0.08 }) : carrozzeria,
    vetro: new THREE.MeshPhysicalMaterial({ color: '#0a0f13', roughness: 0.03, metalness: 0.2, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 1.6 }),
    cromo: new THREE.MeshStandardMaterial({ color: '#f2f2f2', roughness: 0.1, metalness: 1, envMapIntensity: 1.3 }),
    scuro: new THREE.MeshStandardMaterial({ color: '#17181a', roughness: 0.7, side: THREE.DoubleSide }),
    gomma: new THREE.MeshStandardMaterial({ color: '#141414', roughness: 0.92 }),
    cerchio: new THREE.MeshStandardMaterial(d.epoca === 'vecchia'
      ? { color: '#d9d4c4', roughness: 0.35, metalness: 0.3 }
      : { color: forma === 'fuoristrada' ? '#3a3c3e' : '#b8bcc0', roughness: 0.3, metalness: 0.85 }),
    faro: new THREE.MeshPhysicalMaterial({ color: '#fffaf0', emissive: '#fff0d0', emissiveIntensity: 0.3, roughness: 0.05, clearcoat: 1 }),
    stop, retro, frecciaS: frecce[0], frecciaD: frecce[1],
    targa: new THREE.MeshStandardMaterial({ color: '#f4f4ef', roughness: 0.5 }),
    interno: new THREE.MeshStandardMaterial({ color: '#e8e0cc', roughness: 0.4, metalness: 0.2 }),
  }
  const fari: THREE.Mesh[] = []
  for (const p of S.pezzi) {
    const m = new THREE.Mesh(p.geo, mats[p.mat])
    m.castShadow = !trasparente && p.mat !== 'faro' && p.mat !== 'targa'
    if (p.mat === 'faro') fari.push(m)
    scocca.add(m)
  }

  // tondo con il numero di gara sulle portiere
  if (numero > 0) {
    const tondo = new THREE.MeshStandardMaterial({ map: tondoNumero(numero, '#1b1b1b'), roughness: 0.45, polygonOffset: true, polygonOffsetFactor: -2 })
    const tP = (d.porte[d.porte.length - 2] + d.porte[d.porte.length - 1]) / 2
    const c = carrozzeriaSu(d, tP)
    const rr = Math.min(0.2, (c.yS - c.yB) * 0.36)
    for (const sx of [-1, 1]) {
      const p = new THREE.Mesh(new THREE.CircleGeometry(rr, 28), tondo)
      p.position.set(sx * (c.fianco + 0.006), c.yB + (c.yS - c.yB) * 0.52, tP * d.L / 2)
      p.rotation.y = (sx * Math.PI) / 2
      scocca.add(p)
    }
  }

  // ruote: il perno sterza, la ruota dentro gira
  const ruote: THREE.Object3D[] = [], anteriori: THREE.Object3D[] = []
  for (const ta of d.assi) for (const sx of [-1, 1]) {
    const perno = new THREE.Group(); perno.position.set(sx * d.carreggiata, d.r, ta * d.L / 2)
    const r = new THREE.Group()
    for (const p of S.ruota) {
      const m = new THREE.Mesh(p.geo, mats[p.mat]); m.castShadow = !trasparente && p.mat === 'gomma'
      r.add(m)
    }
    if (sx < 0) r.scale.x = -1 // la faccia del cerchio verso fuori anche a sinistra
    perno.add(r); gruppo.add(perno)
    ruote.push(r)
    if (ta > 0) anteriori.push(perno)
  }

  // ombra di contatto
  if (!trasparente) {
    const o = new THREE.Mesh(new THREE.PlaneGeometry(d.W * 1.2, d.L * 1.12).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ map: trameOmbra(), transparent: true, depthWrite: false, opacity: 0.8, color: '#000', polygonOffset: true, polygonOffsetFactor: -4 }))
    o.position.y = 0.035; o.renderOrder = 1
    gruppo.add(o)
  }

  if (trasparente) {
    gruppo.traverse((o) => {
      const mesh = o as THREE.Mesh
      if (!mesh.isMesh) return
      const mat = (mesh.material as THREE.Material).clone()
      mat.transparent = true; mat.opacity = 0.35; mat.depthWrite = false
      mesh.material = mat
    })
  }
  const zR = d.assi[0] * d.L / 2
  return {
    gruppo, scocca, ruote, anteriori, fari, stop, retro, frecce, carrozzeria,
    dietro: { z: zR, x: d.carreggiata },
    scarico: new THREE.Vector3((d.W / 2) * 0.9 * 0.45, valuta(d.sotto, -1) + 0.02, -d.L / 2 - 0.1),
    raggio: d.r,
  }
}

function carrozzeriaSu(d: Disegno, t: number) {
  const w = (d.W / 2) * valuta(d.largo, t)
  return { w, yB: valuta(d.sotto, t), yS: valuta(d.spalla, t), fianco: w * d.pancia }
}
