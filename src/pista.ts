// Dati di una tappa (prodotti da scripts/piste-rioni.py) e domande sulla strada:
// dove sono rispetto alla linea centrale, quanto è larga, a che quota.

export interface Porta {
  nome: string
  riga: string
  fonte: string
  s: number
  luogo: [number, number]
  distanza: number
}

export interface DatiTappa {
  id: string
  nome: string
  numero?: number
  sottotitolo: string
  citazione?: string | null
  colore: string
  origine: [number, number]
  lunghezza: number
  percorso: [number, number, number, number][] // x, y, z, larghezza
  /** tratti [da, a] in metri lungo il percorso dove la via è a senso unico: niente riga di mezzo */
  unico?: [number, number][]
  porte: Porta[]
  /** tratti [da, a] in metri dove la strada è in galleria (anche artificiale): src/gallerie.ts */
  gallerie?: [number, number][]
  terreno: { x0: number; z0: number; cella: number; nx: number; nz: number; h: number[] }
  lontano: { x0: number; z0: number; cella: number; n: number; h: number[] }
  acqua?: number | null
  /** b base, h altezza misurata (h0 quella di prima), u uso (vedi scripts/topografia.py) */
  edifici: { p: [number, number][]; b: number; h: number; f: string; h0?: number; u?: string }[]
  strade: { w: number; p: [number, number][] }[]
  /** tratti di pietra (porfido, cubetti) secondo OpenStreetMap: [s0, s1, 'pietra'] (scripts/fondo-strade.py) */
  fondo?: [number, number, string][]
  crediti: string[]
  /** gara lunga (rally.ts): «Gara 17» */
  sigla?: string
  gara?: [string, string]
  /** le prove lunghe sono divise in settori: si passa dall'uno all'altro in corsa (main.ts) */
  settore?: { n: number; di: number; nome: string }
}

/** Metri di strada in più a cavallo fra due settori: gli stessi di scripts/piste-rioni.py. */
export const INIZIO_SETTORE = 40, FINE_SETTORE = 200

/** «Tappa 4» o «PS 1» */
export const siglaDi = (d: DatiTappa) => d.sigla ?? `Gara ${d.numero ?? ''}`

export interface Posizione {
  i: number // indice del tratto
  s: number // distanza dalla partenza lungo la strada
  d: number // scostamento laterale (positivo = a destra)
  y: number // quota della strada
  larghezza: number
  tx: number // direzione della strada
  tz: number
  pendenza: number // dy/ds
}

/** quanti tratti di strada stanno in un riquadro (vedi `trova`) */
const PEZZO = 16

export class Pista {
  readonly n: number
  readonly X: Float64Array
  readonly Y: Float64Array
  readonly Z: Float64Array
  readonly W: Float64Array
  readonly S: Float64Array
  readonly TX: Float64Array // tangente normalizzata di ogni punto
  readonly TZ: Float64Array
  readonly lunghezza: number
  /** la linea d'arrivo: prima della fine della strada, così dopo resta lo spazio per frenare e il parco chiuso */
  readonly traguardo: number
  /** dove le auto trovano la strada chiusa (il podio) */
  readonly fine: number
  /** qui c'è la partenza / l'arrivo (falso nei settori di mezzo di una prova lunga) */
  readonly primo: boolean
  readonly ultimo: boolean
  private dove = new Map<Porta, number>()
  /** i tratti in galleria, in ordine */
  readonly gallerie: [number, number][]
  /** Siamo in galleria a `s` metri (con `margine` metri in più per parte)? */
  galleria(s: number, margine = 0) { for (const [a, b] of this.gallerie) if (s >= a - margine && s <= b + margine) return true; return false }

  constructor(readonly dati: DatiTappa) {
    const p = dati.percorso
    const n = (this.n = p.length)
    this.X = new Float64Array(n); this.Y = new Float64Array(n)
    this.Z = new Float64Array(n); this.W = new Float64Array(n)
    this.S = new Float64Array(n)
    this.TX = new Float64Array(n); this.TZ = new Float64Array(n)
    for (let i = 0; i < n; i++) {
      this.X[i] = p[i][0]; this.Y[i] = p[i][1]; this.Z[i] = p[i][2]; this.W[i] = p[i][3]
      if (i > 0) this.S[i] = this.S[i - 1] + Math.hypot(this.X[i] - this.X[i - 1], this.Z[i] - this.Z[i - 1])
    }
    for (let i = 0; i < n; i++) {
      const a = Math.max(0, i - 2), b = Math.min(n - 1, i + 2)
      const dx = this.X[b] - this.X[a], dz = this.Z[b] - this.Z[a]
      const l = Math.hypot(dx, dz) || 1
      this.TX[i] = dx / l; this.TZ[i] = dz / l
    }
    this.lunghezza = this.S[n - 1]
    this.gallerie = (dati.gallerie ?? []).slice().sort((x, y) => x[0] - y[0])
    this.fine = this.lunghezza - 6.5
    const st = dati.settore
    this.primo = !st || st.n === 1; this.ultimo = !st || st.n === st.di
    this.traguardo = this.ultimo ? this.trovaTraguardo() : this.lunghezza - FINE_SETTORE
    this.mettiPorte()
  }

  /** Fra 55 e 125 m dalla fine, dove la strada è più dritta: un arrivo si mette in rettilineo. */
  private trovaTraguardo() {
    const L = this.lunghezza
    let migliore = L - 75, costo = Infinity
    for (let k = 55; k <= 125; k += 5) {
      let c = Math.abs(k - 80) * 0.004
      for (let d = -45; d < k - 6; d += 3) c += this.curvatura(L - k + d) * 3 * (d < 18 ? 1 : 0.35)
      if (c < costo) { costo = c; migliore = L - k }
    }
    return migliore
  }

  /** Le porte dei luoghi in ordine di strada, dopo la partenza, prima del rettilineo d'arrivo e mai addossate. */
  private mettiPorte() {
    const porte = this.dati.porte.sort((a, b) => a.s - b.s)
    let tetto = this.traguardo - 70
    for (const o of [...porte].reverse()) { const s = Math.max(40, Math.min(o.s, tetto)); this.dove.set(o, s); tetto = s - 45 }
  }

  /** Ci sono case a ridosso della strada nei primi metri. */
  get partenzaStretta() {
    return (this._stretta ??= this.dati.edifici.some((e) => e.p.some(([x, z]) => { const q = this.trova(x, z, 20); return q.s > 3 && q.s < 32 && Math.abs(q.d) < q.larghezza / 2 + 3 })))
  }
  private _stretta?: boolean

  /** Fine del tratto di qualifica: verso i 700 m (o a metà, nelle tappe corte), in un punto dritto e lontano dagli altri archi. */
  get fineQualifica() {
    const meta = Math.min(700, this.traguardo * 0.45), archi = this.dati.porte.map((o) => this.sPorta(o))
    let s = meta, costo = Infinity
    for (let q = meta - 160; q <= meta + 160; q += 10) {
      let c = Math.abs(q - meta) * 0.001 + (archi.some((a) => Math.abs(a - q) < 45) ? 10 : 0)
      for (let d = -30; d <= 20; d += 5) c += this.curvatura(q + d)
      if (c < costo) { costo = c; s = q }
    }
    return s
  }

  /** Dove si passa davanti a un luogo. */
  sPorta(o: Porta) { return this.dove.get(o) ?? o.s }

  private riquadri: Float64Array | null = null
  /** Il rettangolo che contiene ogni pezzo di strada: x0, x1, z0, z1. */
  private faiRiquadri() {
    const Q = new Float64Array(Math.ceil((this.n - 1) / PEZZO) * 4)
    for (let k = 0; k * 4 < Q.length; k++) {
      let a = Infinity, b = -Infinity, c = Infinity, d = -Infinity
      for (let i = k * PEZZO; i <= Math.min(this.n - 1, (k + 1) * PEZZO); i++) { a = Math.min(a, this.X[i]); b = Math.max(b, this.X[i]); c = Math.min(c, this.Z[i]); d = Math.max(d, this.Z[i]) }
      Q.set([a, b, c, d], k * 4)
    }
    return Q
  }

  /** Punto più vicino sulla linea centrale. `vicino` è l'ultimo indice noto, per cercare solo lì intorno. */
  trova(x: number, z: number, vicino = -1): Posizione {
    let da = 0, a = this.n - 2
    if (vicino >= 0) { da = Math.max(0, vicino - 40); a = Math.min(this.n - 2, vicino + 40) }
    let migliore = Infinity, bi = 0, bt = 0
    // cercando su tutta la strada si saltano i pezzi che di sicuro sono più lontani di uno già visto: stesso risultato, molti meno conti
    const Q = vicino < 0 ? (this.riquadri ??= this.faiRiquadri()) : null
    let limite = Infinity
    if (Q) for (let i = da; i <= a; i += PEZZO) { const px = this.X[i] - x, pz = this.Z[i] - z; limite = Math.min(limite, px * px + pz * pz) }
    for (let i = da; i <= a; i++) {
      if (Q && i % PEZZO === 0) {
        const k = (i / PEZZO) * 4, px = Math.max(Q[k] - x, 0, x - Q[k + 1]), pz = Math.max(Q[k + 2] - z, 0, z - Q[k + 3])
        if (px * px + pz * pz > Math.min(limite, migliore) + 1e-6) { i += PEZZO - 1; continue }
      }
      const ax = this.X[i], az = this.Z[i]
      const ex = this.X[i + 1] - ax, ez = this.Z[i + 1] - az
      const l2 = ex * ex + ez * ez || 1
      let t = ((x - ax) * ex + (z - az) * ez) / l2
      t = t < 0 ? 0 : t > 1 ? 1 : t
      const px = ax + ex * t - x, pz = az + ez * t - z
      const d2 = px * px + pz * pz
      if (d2 < migliore) { migliore = d2; bi = i; bt = t }
    }
    const i = bi, t = bt
    const ex = this.X[i + 1] - this.X[i], ez = this.Z[i + 1] - this.Z[i]
    const l = Math.hypot(ex, ez) || 1
    const tx = ex / l, tz = ez / l
    const cx = this.X[i] + ex * t, cz = this.Z[i] + ez * t
    // destra di (tx, tz) con y in alto, x a est, z a sud: (-tz, tx)
    const d = (x - cx) * -tz + (z - cz) * tx
    const dy = this.Y[i + 1] - this.Y[i]
    return {
      i, s: this.S[i] + l * t, d,
      y: this.Y[i] + dy * t,
      larghezza: this.W[i] + (this.W[i + 1] - this.W[i]) * t,
      tx, tz, pendenza: dy / l,
    }
  }

  /** Vero se lì si corre: serve dove la strada passa due volte vicina (le due carreggiate di Belledo). */
  sullaStrada(x: number, z: number, margine = 0.3) { const q = this.trova(x, z); return Math.abs(q.d) < q.larghezza / 2 + margine }

  /** Punto e direzione alla distanza s dalla partenza. */
  a(s: number) {
    s = Math.max(0, Math.min(this.lunghezza, s))
    let lo = 0, hi = this.n - 1
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (this.S[m] <= s) lo = m; else hi = m }
    const t = (s - this.S[lo]) / ((this.S[hi] - this.S[lo]) || 1)
    const L = (A: Float64Array) => A[lo] + (A[hi] - A[lo]) * t
    return { x: L(this.X), y: L(this.Y), z: L(this.Z), w: L(this.W), tx: this.TX[lo], tz: this.TZ[lo], i: lo }
  }

  /** Curvatura della strada (1/raggio) alla distanza s, su una finestra di 8 m; col segno se `segno`
   *  (positiva quando la strada gira a destra). */
  curvatura(s: number, segno = false) {
    const a = this.a(s - 4), b = this.a(s + 4)
    const ang = Math.atan2(a.tx * b.tz - a.tz * b.tx, a.tx * b.tx + a.tz * b.tz)
    return (segno ? ang : Math.abs(ang)) / 8
  }

  /** Quota del terreno vicino (griglia), con interpolazione. */
  quotaTerreno(x: number, z: number) {
    const T = this.dati.terreno
    const gx = (x - T.x0) / T.cella, gz = (z - T.z0) / T.cella
    if (gx < 0 || gz < 0 || gx >= T.nx - 1 || gz >= T.nz - 1) return this.quotaLontano(x, z)
    const ix = Math.floor(gx), iz = Math.floor(gz), fx = gx - ix, fz = gz - iz
    const h = T.h, k = iz * T.nx + ix
    return (h[k] * (1 - fx) + h[k + 1] * fx) * (1 - fz) + (h[k + T.nx] * (1 - fx) + h[k + T.nx + 1] * fx) * fz
  }

  quotaLontano(x: number, z: number) {
    const T = this.dati.lontano
    const gx = Math.min(T.n - 1.001, Math.max(0, (x - T.x0) / T.cella))
    const gz = Math.min(T.n - 1.001, Math.max(0, (z - T.z0) / T.cella))
    const ix = Math.floor(gx), iz = Math.floor(gz), fx = gx - ix, fz = gz - iz
    const h = T.h, k = iz * T.n + ix
    return (h[k] * (1 - fx) + h[k + 1] * fx) * (1 - fz) + (h[k + T.n] * (1 - fx) + h[k + T.n + 1] * fx) * fz
  }
}

let segni: Promise<Record<string, { unico: [number, number][]; strisce: [number, number][] }>> | null = null
/** La segnaletica vera da OpenStreetMap (scripts/segni-osm.py): tratti a senso unico e attraversamenti pedonali segnati. */
export function caricaSegni(id: string) {
  segni ??= fetch('./piste/segni.json').then((r) => (r.ok ? r.json() : {})).catch(() => ({}))
  return segni.then((t) => t[id] ?? { unico: [], strisce: [] })
}

export async function caricaTappa(id: string): Promise<DatiTappa> {
  const [r, sg] = await Promise.all([fetch(`./piste/${id}.json`), caricaSegni(id)])
  if (!r.ok) throw new Error(`Tappa ${id} non trovata`)
  const d: DatiTappa = await r.json()
  d.unico ??= sg.unico
  return d
}
