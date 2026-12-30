// Le case vere: perimetri di OpenStreetMap, altezze e usi del rilievo di Regione Lombardia (scripts/topografia.py). Ognuna
// ha il suo tipo, dall'uso vero (chiesa, campanile, fabbrica, box, negozi, cascina) e da quanto è grande e alta, con
// finestre sempre intere, un piano terra diverso dagli altri, il tetto col colmo o la copertura piana.

import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { Pista } from './pista'
import type { Facciate } from './scena'
import type { Parete, Tetto } from './strada-viva'
import { areaDi } from './suolo'
import * as T from './trame'

const INTONACI = ['#e6c07c', '#efd9b4', '#e2a67c', '#f1e8d6', '#d98f6a', '#ead79a', '#e6c0b2', '#cdd3c4', '#f0e2c6']
const MODERNI = ['#e9e6df', '#d9d4ca', '#c9a27e', '#dcd9c8', '#b98f74', '#eceae6']

/** Le colonne della trama T.facciate(). */
export const STILI = { verdi: 0, brune: 1, grigie: 2, tapparelle: 3, condominio: 4, capannone: 5, pietra: 6, rimessa: 7 } as const

/**
 * Come si dividono i piani di una casa disegnata (lo stesso conto lo fa lo shader dei muri, qui sotto):
 * il piano terra è più alto degli altri (botteghe e androni), i piani di sopra si stringono quanto serve;
 * in metà delle case vecchie da tre piani in su l'ultimo è un sottotetto con le finestre più piccole.
 * `quota(n)`: dove comincia il piano n, in «piani medi» dalla base; `alto`: l'altezza di un piano di sopra, nella stessa unità.
 */
export function divisionePiani(stile: number, seme: number, piani: number) {
  const fr = (x: number) => x - Math.floor(x)
  const vecchia = stile <= STILI.grigie
  const G = piani < 2 ? 1 : vecchia ? (piani < 3 ? 1.1 : 1.1 + 0.12 * fr(seme * 7.31)) : stile <= STILI.condominio ? 1.08 : 1
  const alto = piani < 2 ? 1 : (piani - G) / (piani - 1)
  const sottotetto = vecchia && piani >= 3 && fr(seme * 3.17) > 0.45
  return { G, alto, sottotetto, quota: (n: number) => (n <= 0 ? 0 : G + (n - 1) * alto) }
}

function casuale(seme: number) { return () => { seme = (seme * 1664525 + 1013904223) >>> 0; return seme / 4294967296 } }

export function creaCase(pista: Pista, facciate: Facciate | null, leggera = false) {
  const r = casuale(11), rt = casuale(29), c = new THREE.Color(), ct = new THREE.Color()
  const M = { P: [] as number[], U: [] as number[], C: [] as number[], S: [] as number[], N: [] as number[] } // muri disegnati
  const K = { P: [] as number[], U: [] as number[], C: [] as number[], T: [] as number[] } // coppi
  const L = { P: [] as number[], C: [] as number[] } // coperture piane
  const FP: number[] = [], FU: number[] = [] // i muri con la facciata vera
  const pareti: Parete[] = [], tetti: Tetto[] = [], impianti: THREE.BufferGeometry[] = []
  const vere = new Map((facciate?.trama ? facciate.muri : []).map((m) => [m.k, m]))
  // il colore dell'intonaco: quello visto nelle foto più vicine, se ce ne sono entro 45 m
  const coloreVero = (x: number, z: number) => {
    let best = 45 * 45, col: string | null = null
    for (const [cx, cz, h] of facciate?.colori ?? []) { const d = (cx - x) ** 2 + (cz - z) ** 2; if (d < best) { best = d; col = h } }
    return col
  }
  const chiave = (a: number[], b: number[]) => [`${a[0].toFixed(1)},${a[1].toFixed(1)}`, `${b[0].toFixed(1)},${b[1].toFixed(1)}`].sort().join('|')
  for (const vera of pista.dati.edifici) {
    // sui pendii la quota di base è quella a valle: a monte deve restare fuori terra almeno un piano
    let monte = -1e9; for (const [x, z] of vera.p) monte = Math.max(monte, pista.quotaTerreno(x, z))
    // la foto della facciata va bene se la casa non è molto più alta di quanto si credeva quando è stata ritagliata
    const taglio = vera.h / (vera.h0 ?? vera.h), conFoto = taglio < 1.3 && vera.p.some((a, i) => vere.has(chiave(a, vera.p[(i + 1) % vera.p.length])))
    const e = conFoto ? vera : { ...vera, h: Math.max(vera.h, monte - vera.b + Math.min(2.7, vera.h)) }
    // senso antiorario visto dall'alto (in x, z): serve per le normali verso l'esterno
    const segno = areaDi(e.p), pts = segno > 0 ? [...e.p].reverse() : e.p, area = Math.abs(segno), top = e.b + e.h, fondo = e.b - 3 // affondano un po' nel pendio
    let mx = 0, mz = 0; for (const q of pts) { mx += q[0] / pts.length; mz += q[1] / pts.length }

    // ---- che casa è
    const uso = vera.u ?? '', sacra = uso === 'k' || uso === 't', caso = r(), alta = vera.h >= 12.8 && !sacra
    const grande = !sacra && (uso === 'i' ? area > 220 && vera.h < 14 : area > 900 && vera.h < 10 && uso !== 'r')
    const stile = sacra ? STILI.grigie : (uso === 'm' && vera.h < 6) || (area < 48 && vera.h < 4.5) ? STILI.rimessa : uso === 'a' ? STILI.pietra : uso === 's' && !alta ? STILI.tapparelle : grande ? STILI.capannone : alta ? (caso < 0.6 ? STILI.condominio : STILI.tapparelle)
      : area < 130 && caso < 0.4 ? STILI.pietra : area > 170 && caso > 0.7 ? STILI.tapparelle : caso < 0.32 ? STILI.verdi : caso < 0.54 ? STILI.brune : STILI.grigie
    const moderna = stile >= 3 && stile <= 5, I = moderna ? MODERNI : INTONACI
    c.set(I[Math.floor(r() * I.length)]).multiplyScalar(0.9 + r() * 0.15)
    const vero = coloreVero(mx, mz)
    if (stile === STILI.pietra) c.setRGB(1, 0.97, 0.92).multiplyScalar(0.82 + r() * 0.18)
    else if (vero) { // la tinta vera della casa, senza il velo grigio delle foto
      const h = c.set(vero).getHSL({ h: 0, s: 0, l: 0 }, THREE.SRGBColorSpace)
      c.setHSL(h.h, Math.min(0.6, h.s * 1.3), THREE.MathUtils.clamp(h.l * 1.08, 0.55, 0.86), THREE.SRGBColorSpace)
    }
    if (sacra) c.lerp(ct.set('#e9e0cc'), 0.6)
    const S = stile + 0.05 + r() * 0.9 // la parte dopo la virgola è il «seme» della casa, per lo shader
    const seme = Math.fround(S) - stile // come lo legge lo shader (l'attributo è a 32 bit)
    const passo = stile <= STILI.grigie || stile === STILI.pietra ? 2.9 + 0.9 * seme : 3.3 // ogni casa vecchia ha le sue finestre, più fitte o più rade
    const piani = Math.max(1, Math.round(e.h / 3.1)), piano = e.h / piani

    // ---- muri: ogni parete ha un numero intero di finestre
    const muro = (ax: number, az: number, bx: number, bz: number, l: number) => {
      const n = l < 1.7 || sacra ? 0 : Math.max(1, Math.round(l / passo)), v0 = (fondo - e.b) / piano
      M.P.push(ax, fondo, az, bx, fondo, bz, bx, top, bz, ax, fondo, az, bx, top, bz, ax, top, az)
      // le pareti cortissime prendono la striscia d'intonaco fra due finestre
      const u0 = n ? 0 : 0.02, u1 = n || 0.05; M.U.push(u0, v0, u1, v0, u1, piani, u0, v0, u1, piani, u0, piani)
      for (let k = 0; k < 6; k++) { M.C.push(c.r, c.g, c.b); M.S.push(S); M.N.push(piani) }
      return n
    }
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length], l = Math.hypot(b[0] - a[0], b[1] - a[1])
      const foto = conFoto && l > 0 && vere.get(chiave(a, b))
      if (!foto) {
        const n = muro(a[0], a[1], b[0], b[1], l)
        if (n) pareti.push({ ax: a[0], az: a[1], bx: b[0], bz: b[1], l, larga: l / n, piano, b: e.b, h: e.h, stile, seme })
        continue
      }
      // come nello script: normale verso fuori, pezzi numerati da sinistra guardando il muro
      let nx = (b[1] - a[1]) / l, nz = -(b[0] - a[0]) / l
      if (nx * ((a[0] + b[0]) / 2 - mx) + nz * ((a[1] + b[1]) / 2 - mz) < 0) { nx = -nx; nz = -nz }
      const aSinistra = nz * a[0] - nx * a[1] < nz * b[0] - nx * b[1]
      for (let j = 0; j < foto.n; j++) {
        const t0 = j / foto.n, t1 = (j + 1) / foto.n
        const A = [a[0] + (b[0] - a[0]) * t0, a[1] + (b[1] - a[1]) * t0], B = [a[0] + (b[0] - a[0]) * t1, a[1] + (b[1] - a[1]) * t1]
        const rr = foto.r[aSinistra ? j : foto.n - 1 - j]
        if (!rr) { muro(A[0], A[1], B[0], B[1], l / foto.n); continue }
        // la foto parte da terra; sotto, nel pendio, solo zoccolo
        M.P.push(A[0], fondo, A[1], B[0], fondo, B[1], B[0], e.b, B[1], A[0], fondo, A[1], B[0], e.b, B[1], A[0], e.b, A[1])
        for (let k = 0; k < 6; k++) { M.U.push(0.02, -0.5); M.C.push(c.r, c.g, c.b); M.S.push(S); M.N.push(piani) }
        FP.push(A[0], e.b, A[1], B[0], e.b, B[1], B[0], top, B[1], A[0], e.b, A[1], B[0], top, B[1], A[0], top, A[1])
        const uA = aSinistra ? rr[0] : rr[2], uB = aSinistra ? rr[2] : rr[0], vb = 1 - rr[3], vt = vb + (1 - rr[1] - vb) * Math.min(1, taglio) // se la casa è più bassa del creduto, via il cielo in cima
        FU.push(uA, vb, uB, vb, uB, vt, uA, vb, uB, vt, uA, vt)
      }
    }

    // ---- il riquadro della casa, girato come il muro più lungo
    let lm = 0, dx = 1, dz = 0
    for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l > lm) { lm = l; dx = (b[0] - a[0]) / l; dz = (b[1] - a[1]) / l } }
    let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9
    for (const [x, z] of pts) { const a = x * dx + z * dz, b = -x * dz + z * dx; a0 = Math.min(a0, a); a1 = Math.max(a1, a); b0 = Math.min(b0, b); b1 = Math.max(b1, b) }
    if (b1 - b0 > a1 - a0) { [dx, dz] = [-dz, dx]; [a0, a1, b0, b1] = [b0, b1, -a1, -a0] }
    const lungo = a1 - a0, largo = b1 - b0, storta = area / (lungo * largo) < 0.62
    const triangoli = THREE.ShapeUtils.triangulateShape(pts.map(([x, z]) => new THREE.Vector2(x, z)), [])

    if (sacra) finestroni(pts, e.b, e.h, uso === 't', c)
    if ((e.f === 'flat' && !sacra) || grande || alta || stile === STILI.rimessa) {
      // copertura piana: cornicione che gira tutt'intorno e guaina grigia
      const bordo = 0.45, g = 0.4 + r() * 0.16
      for (const t of triangoli) for (const k of t) { L.P.push(pts[k][0], top + 0.08, pts[k][1]); L.C.push(g, g * 0.98, g * 0.95) }
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i], b = pts[(i + 1) % pts.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = ((b[1] - a[1]) / l) * 0.22, nz = (-(b[0] - a[0]) / l) * 0.22
        const v = [[a[0] - nx, a[1] - nz], [b[0] - nx, b[1] - nz], [a[0] + nx, a[1] + nz], [b[0] + nx, b[1] + nz]], q = (p: number[][]) => { for (const j of [0, 1, 2, 0, 2, 3]) { L.P.push(...p[j]); L.C.push(0.72, 0.7, 0.66) } }
        for (const [u, w] of [[0, 1], [2, 3]]) q([[v[u][0], top - 0.12, v[u][1]], [v[w][0], top - 0.12, v[w][1]], [v[w][0], top + bordo, v[w][1]], [v[u][0], top + bordo, v[u][1]]])
        q([[v[0][0], top + bordo, v[0][1]], [v[1][0], top + bordo, v[1][1]], [v[3][0], top + bordo, v[3][1]], [v[2][0], top + bordo, v[2][1]]])
      }
      if (area > 260 && !storta) for (let k = 0; k < Math.min(4, area / 400); k++) { // condizionatori e lucernari
        const u = (r() - 0.5) * lungo * 0.55, w = (r() - 0.5) * largo * 0.5, ma = (a0 + a1) / 2 + u, mb = (b0 + b1) / 2 + w, h = 0.7 + r() * 0.7
        impianti.push(new THREE.BoxGeometry(1.4 + r() * 2.2, h, 1.2 + r()).toNonIndexed().rotateY(Math.atan2(-dz, dx)).translate(ma * dx - mb * dz, top + h / 2, ma * dz + mb * dx))
      }
      continue
    }

    // ---- coppi: quattro falde che salgono al colmo, gronda sporgente col suo bordo
    const colmo = storta ? 0.5 : uso === 't' ? largo * 0.7 : Math.min(3.4, largo * 0.27), mezzo = storta ? 0 : Math.max(0, (lungo - largo) / 2) * 0.96
    const am = (a0 + a1) / 2, bm = (b0 + b1) / 2, tono = 0.8 + r() * 0.34, scelta = rt()
    // manto: pietra grigia sulle case vecchie di sasso, poi coppi anneriti, marsigliesi rosse, cotto chiaro e ogni tanto il cemento grigio
    const manto = stile === STILI.pietra && scelta < 0.45 ? 1 : scelta > 0.93 ? 2 : 0
    ct.set(manto === 1 ? '#8b8780' : manto === 2 ? '#7d7671' : COTTO[Math.floor(rt() * COTTO.length)]).multiplyScalar(tono)
    const ST = manto + 0.05 + rt() * 0.9; r(); r() // la sorte delle case resta quella di sempre
    const cima = (q: number[]) => { const a = THREE.MathUtils.clamp(q[0] * dx + q[1] * dz, am - mezzo, am + mezzo); return [a * dx - bm * dz, a * dz + bm * dx] }
    const gronda = pts.map((q, i) => { // in fuori lungo la bisettrice dei due muri
      const p = pts[(i + pts.length - 1) % pts.length], n = pts[(i + 1) % pts.length], l0 = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, l1 = Math.hypot(n[0] - q[0], n[1] - q[1]) || 1
      let x = -(q[1] - p[1]) / l0 - (n[1] - q[1]) / l1, z = (q[0] - p[0]) / l0 + (n[0] - q[0]) / l1; const k = Math.hypot(x, z) || 1; x /= k; z /= k
      return [q[0] + x * 0.75, q[1] + z * 0.75]
    })
    const falda = (v: number[][], uv: number[][], k = 1) => { for (let i = 0; i < v.length; i++) { K.P.push(...v[i]); K.U.push(...uv[i]); K.C.push(ct.r * k, ct.g * k, ct.b * k); K.T.push(ST) } }
    if (storta) for (const t of triangoli) falda(t.map((k) => [gronda[k][0], top + 0.12, gronda[k][1]]), t.map((k) => [(gronda[k][0] * dx + gronda[k][1] * dz) / 2.6, (gronda[k][1] * dx - gronda[k][0] * dz) / 2.6]))
    for (let i = 0; i < pts.length; i++) {
      const A = gronda[i], B = gronda[(i + 1) % pts.length], l = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1, ex = (B[0] - A[0]) / l, ez = (B[1] - A[1]) / l
      if (!storta) {
        const RA = cima(pts[i]), RB = cima(pts[(i + 1) % pts.length]), y0 = top - 0.12, y1 = top + colmo
        const u = (q: number[]) => ((q[0] - A[0]) * ex + (q[1] - A[1]) * ez) / 2.6, w = (q: number[]) => Math.hypot(Math.abs((q[0] - A[0]) * ez - (q[1] - A[1]) * ex), colmo) / 2.6
        falda([[A[0], y0, A[1]], [B[0], y0, B[1]], [RB[0], y1, RB[1]]], [[0, 0], [l / 2.6, 0], [u(RB), w(RB)]])
        if (Math.hypot(RA[0] - RB[0], RA[1] - RB[1]) > 0.05) falda([[A[0], y0, A[1]], [RB[0], y1, RB[1]], [RA[0], y1, RA[1]]], [[0, 0], [u(RB), w(RB)], [u(RA), w(RA)]])
      }
      const y = storta ? top + 0.12 : top - 0.12, uv = [[0.05, 0.4], [0.05, 0.4], [0.05, 0.4]] // bordo della gronda
      falda([[A[0], y - 0.2, A[1]], [B[0], y - 0.2, B[1]], [B[0], y, B[1]]], uv, 0.5); falda([[A[0], y - 0.2, A[1]], [B[0], y, B[1]], [A[0], y, A[1]]], uv, 0.5)
    }
    // pannelli solari su qualche falda verso sud (z cresce verso sud), solo dove la falda li contiene interi
    if (!storta && !sacra && stile !== STILI.pietra && rt() < 0.22) for (let i = 0; i < pts.length; i++) {
      const A = gronda[i], B = gronda[(i + 1) % pts.length], l = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1, ex = (B[0] - A[0]) / l, ez = (B[1] - A[1]) / l
      const RA = cima(pts[i]), RB = cima(pts[(i + 1) % pts.length]), dA = (RA[0] - A[0]) * -ez + (RA[1] - A[1]) * ex, dB = (RB[0] - A[0]) * -ez + (RB[1] - A[1]) * ex
      if (l < 6 || Math.abs(dA - dB) > 0.3 || Math.abs(dA) < 3 || -Math.sign(dA) * ex < 0.35) continue
      const alto = colmo + 0.12, t0 = 0.24, t1 = Math.min(0.78, t0 + (Math.floor((Math.hypot(dA, alto) * 0.54) / 1.7) * 1.7) / Math.hypot(dA, alto)); if (t1 - t0 < 0.1) continue
      const sA = ((RA[0] - A[0]) * ex + (RA[1] - A[1]) * ez) * t1 + 0.5, sB = l + ((RB[0] - A[0]) * ex + (RB[1] - A[1]) * ez - l) * t1 - 0.5, quanti = Math.min(8, Math.floor(sB - sA)); if (quanti < 3) continue
      const s0 = sA + rt() * (sB - sA - quanti), file = Math.max(1, Math.round(((t1 - t0) * Math.hypot(dA, alto)) / 1.7))
      const pt = (u: number, t: number) => [A[0] + ex * u - ez * dA * t, top - 0.12 + alto * t + 0.13, A[1] + ez * u + ex * dA * t]
      const v = [pt(s0, t0), pt(s0 + quanti, t0), pt(s0 + quanti, t1), pt(s0, t1)], uv = [[0, 0], [quanti, 0], [quanti, file], [0, file]]
      for (const j of [0, 1, 2, 0, 2, 3]) { K.P.push(...v[j]); K.U.push(...uv[j]); K.C.push(0.02, 0.028, 0.05); K.T.push(9.5) }
      break
    }
    if (!storta) tetti.push({ pts, cime: pts.map(cima), top, colmo })
  }

  function finestroni(pts: number[][], b: number, h: number, torre: boolean, c: THREE.Color) {
    // chiese: finestre ad arco alte sui fianchi; campanili: una cella aperta sui quattro lati, sotto il tetto
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i], q = pts[(i + 1) % pts.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]); if (l < (torre ? 2 : 4.5)) continue
      const ex = (q[0] - p[0]) / l, ez = (q[1] - p[1]) / l, n = torre ? 1 : Math.max(1, Math.round(l / 6)), larga = torre ? Math.min(1.6, l * 0.42) : 1.3
      const y0 = b + (torre ? h - 4.6 : h * 0.45), y1 = b + (torre ? h - 1.9 : h * 0.72)
      for (let k = 0; k < n; k++) for (const [fuori, m, tinta] of [[0.05, 0.28, 0], [0.09, 0, 1]] as const) { // cornice, poi vetro
        const s = (l * (k + 0.5)) / n, R = larga / 2 + m, ox = -ez * fuori, oz = ex * fuori
        const pt = (u: number, y: number) => [p[0] + ex * (s + u) + ox, y, p[1] + ez * (s + u) + oz], giro = [pt(-R, y0 - m), pt(R, y0 - m)]
        for (let a = 0; a <= 8; a++) giro.push(pt(Math.cos((a / 8) * Math.PI) * R, y1 + Math.sin((a / 8) * Math.PI) * R))
        for (let a = 1; a + 1 < giro.length; a++) { L.P.push(...giro[0], ...giro[a], ...giro[a + 1]); for (let v = 0; v < 3; v++) { if (tinta) L.C.push(0.035, 0.045, 0.06); else L.C.push(c.r * 0.72, c.g * 0.7, c.b * 0.68) } }
      }
    }
  }

  // ---- le mesh (i nomi servono a meteo.ts)
  const out: THREE.Mesh[] = []
  const mesh = (nome: string, mat: THREE.Material, attr: [string, number[], number][]) => {
    if (!attr[0][1].length) return
    const g = new THREE.BufferGeometry(); for (const [k, v, n] of attr) g.setAttribute(k, new THREE.Float32BufferAttribute(v, n)); g.computeVertexNormals()
    const m = new THREE.Mesh(g, mat); m.name = nome; m.castShadow = m.receiveShadow = true; out.push(m)
  }
  mesh('muri', materialeMuri(leggera), [['position', M.P, 3], ['uv', M.U, 2], ['color', M.C, 3], ['stile', M.S, 1], ['piani', M.N, 1]])
  mesh('tetti', materialeTetti(leggera), [['position', K.P, 3], ['uv', K.U, 2], ['color', K.C, 3], ['tegola', K.T, 1]])
  mesh('coperture', materialeGuaina(), [['position', L.P, 3], ['color', L.C, 3]])
  if (impianti.length) { const m = new THREE.Mesh(mergeGeometries(impianti)!, new THREE.MeshStandardMaterial({ color: '#b4b6b5', roughness: 0.6, metalness: 0.3 })); m.castShadow = true; m.name = 'impianti'; out.push(m) }
  return { mesh: out, pareti, tetti, FP, FU }
}

const COTTO = ['#b5654a', '#a65a40', '#92513c', '#7d4a3a', '#b87455', '#9c6a50', '#8a5a48', '#ab5038']
const RUMORE = `
float teH(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 27183.27); }
float teR(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(teH(i), teH(i + vec2(1.0, 0.0)), f.x), mix(teH(i + vec2(0.0, 1.0)), teH(i + 1.0), f.x), f.y); }`

/** Il manto dei tetti: la trama dà il disegno delle tegole, il colore è della casa. Muschio, colature, tegole cambiate, pannelli solari. */
function materialeTetti(leggera: boolean) {
  const mat = new THREE.MeshStandardMaterial({ map: T.coppi(), vertexColors: true, roughness: 0.88, side: THREE.DoubleSide })
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float tegola;\nflat varying float vTegola; varying vec3 vTettoP;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvTegola = tegola; vTettoP = (modelMatrix * vec4(transformed, 1.0)).xyz;')
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nflat varying float vTegola; varying vec3 vTettoP; float pannello = 0.0;${RUMORE}`)
      .replace('#include <map_fragment>', `
        {
          float seme = fract(vTegola), px = max(length(dFdx(vMapUv)), length(dFdy(vMapUv)));
          pannello = step(9.0, vTegola);
          if (pannello < 0.5) {
            float lum = dot(texture2D(map, vMapUv).rgb, vec3(0.2126, 0.7152, 0.0722)) / 0.2;
            diffuseColor.rgb *= mix(1.0, lum, vTegola > 1.0 ? 0.75 : 1.0);
            // ogni tegola ha la sua cottura; qualcuna è stata cambiata ed è più chiara
            vec2 tg = floor(vMapUv * vec2(8.0, 4.0)); float h = teH(tg + seme * 31.0);
            diffuseColor.rgb *= 1.0 + ((h - 0.5) * 0.42 + step(0.965, h) * 0.3) * (1.0 - smoothstep(0.04, 0.16, px));
            // chiazze larghe, nero dove l'acqua scende, muschio a nord e verso la gronda
            float ch = teR(vTettoP.xz * 0.42 + seme * 53.0), fi = teR(vec2(vMapUv.x * 5.0 + seme * 17.0, vMapUv.y * 0.7));
            diffuseColor.rgb *= 0.78 + 0.36 * ch;
            diffuseColor.rgb *= 1.0 - 0.3 * smoothstep(0.5, 0.85, fi);
            float musco = smoothstep(0.5, 0.78, teR(vTettoP.xz * 0.95 + 9.0) * 0.6 + ch * 0.4) * smoothstep(0.45, 0.95, seme) * smoothstep(2.2, 0.1, vMapUv.y);
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.115, 0.125, 0.05), musco * 0.62);
          } else {
            // moduli da 1 × 1,7 m: telaio chiaro, celle sottili
            vec2 q = fract(vMapUv), b = min(q, 1.0 - q) * vec2(1.0, 1.7), aa = fwidth(vMapUv) * vec2(1.0, 1.7) + 0.002;
            float telaio = 1.0 - smoothstep(0.022, 0.022 + max(aa.x, aa.y), min(b.x, b.y));
            vec2 c = abs(fract(vMapUv * vec2(6.0, 10.0)) - 0.5); float celle = smoothstep(0.44, 0.5, max(c.x, c.y)) * (1.0 - smoothstep(0.03, 0.1, px));
            diffuseColor.rgb = mix(diffuseColor.rgb * (1.0 + 1.6 * celle), vec3(0.42), telaio);
          }
        }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.16, pannello);')
    // il rilievo dei coppi: la luce ne accende un fianco (solo da vicino, da lontano farebbe moiré)
    if (!leggera) sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        {
          float pu = fwidth(vMapUv.x) * 8.0, vicino = (1.0 - smoothstep(0.12, 0.4, pu)) * (1.0 - pannello);
          if (vicino > 0.0) {
            vec3 X = dFdx(-vViewPosition), Y = dFdy(-vViewPosition); vec2 ux = dFdx(vMapUv), uy = dFdy(vMapUv);
            vec3 tu = X * uy.y - Y * ux.y; tu *= sign(ux.x * uy.y - uy.x * ux.y); tu = normalize(tu + 1e-7);
            normal = normalize(normal + tu * sin(vMapUv.x * 50.265) * 0.55 * vicino);
          }
        }`)
  }
  mat.customProgramCacheKey = () => `tetti-vissuti-${leggera}`
  return mat
}

/** Tetti piani e cornicioni: guaina a teli con le giunte, pozze asciugate, ghiaia. */
function materialeGuaina() {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide })
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vTettoP;').replace('#include <project_vertex>', '#include <project_vertex>\nvTettoP = (modelMatrix * vec4(transformed, 1.0)).xyz;')
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vTettoP;${RUMORE}`)
      .replace('#include <map_fragment>', `
        {
          float su = smoothstep(0.7, 0.9, abs(normalize(cross(dFdx(vTettoP), dFdy(vTettoP))).y)), px = fwidth(vTettoP.x) + fwidth(vTettoP.z);
          float ch = teR(vTettoP.xz * 0.21), pz = teR(vTettoP.xz * 0.6 + 40.0);
          float telo = abs(fract(vTettoP.x * 0.8 + vTettoP.z * 0.6) - 0.5);
          diffuseColor.rgb *= mix(1.0, (0.78 + 0.4 * ch) * (1.0 - 0.2 * smoothstep(0.6, 0.75, pz)) * (1.0 - 0.22 * smoothstep(0.46, 0.49, telo) * (1.0 - smoothstep(0.04, 0.2, px))), su);
        }`)
  }
  mat.customProgramCacheKey = () => 'guaina'
  return mat
}

/** Una trama sola con 8 tipi di casa in colonna e 4 righe: due piani alti e due piani terra, scelti a caso cella per cella. */
function materialeMuri(leggera: boolean) {
  const mat = new THREE.MeshStandardMaterial({ map: T.facciate(), vertexColors: true, roughness: 0.92 })
  mat.onBeforeCompile = (sh) => {
    // «flat»: lo stile e il seme della casa sono uguali in tutti i vertici, ma interpolati arrivavano al pixel con
    // qualche milionesimo di differenza, e il caso (un seno moltiplicato per 43758) cambiava da un pixel all'altro:
    // finestre accese a puntini, che di notte sfarfallavano a ogni movimento (sui telefoni ancora di più)
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float stile, piani;\nflat varying float vStile; varying float vPiani; varying vec3 vMuroP; flat varying vec3 vMuroN;')
      .replace('#include <uv_vertex>', '#include <uv_vertex>\nvStile = stile; vPiani = piani;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvMuroP = (modelMatrix * vec4(transformed, 1.0)).xyz; vMuroN = normalize(mat3(modelMatrix) * objectNormal);')
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
flat varying float vStile; varying float vPiani; varying vec3 vMuroP; flat varying vec3 vMuroN;
vec3 facciata; vec2 cella; float vetro = 0.0, vetroOmbra = 0.0;
float muH(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 27183.27); }
float muR(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(muH(i), muH(i + vec2(1.0, 0.0)), f.x), mix(muH(i + vec2(0.0, 1.0)), muH(i + 1.0), f.x), f.y); }`)
      .replace('#include <map_fragment>', `
        {
          vec2 fU = vMapUv, dx = dFdx(vMapUv) * vec2(0.125, 0.25), dy = dFdy(vMapUv) * vec2(0.125, 0.25);
          float seme = fract(vStile), st = floor(vStile);
          // ---- i piani non sono tutti uguali (divisionePiani): terra più alto, sottotetto con le finestre piccole
          bool vecchia = st < 2.5;
          float G = vPiani < 1.5 ? 1.0 : vecchia ? (vPiani < 2.5 ? 1.1 : 1.1 + 0.12 * fract(seme * 7.31)) : st < 4.5 ? 1.08 : 1.0;
          float alto1 = vPiani < 1.5 ? 1.0 : (vPiani - G) / (vPiani - 1.0);
          float fl = fU.y < G ? fU.y / G : 1.0 + (fU.y - G) / alto1;
          bool sottotetto = vecchia && vPiani > 2.5 && fract(seme * 3.17) > 0.45 && fl >= vPiani - 1.0;
          bool bugnato = vecchia && vPiani > 1.5 && fract(seme * 5.71) < 0.5 && fl < 1.0;
          fU.y = fl; dy *= vec2(1.0, 1.0 / (fl < 1.0 ? G : alto1)); dx *= vec2(1.0, 1.0 / (fl < 1.0 ? G : alto1));
          cella = floor(fU) + seme * 57.0;
          float caso = fract(sin(dot(cella, vec2(12.9898, 78.233))) * 43758.5453);
          float riga = floor(fU.y) < 0.5 ? (caso < 0.62 ? 1.0 : 0.0) : (caso < 0.74 ? 3.0 : 2.0); // dal basso: terra b, terra a, alto b, alto a
          vec2 f = fract(fU); if (fU.y < 0.0) f = vec2(0.03, 0.03); // sotto terra: solo zoccolo
          if (sottotetto) { f = vec2(0.5 + (f.x - 0.5) * 1.3, 0.5 + (f.y - 0.5) * 1.2); if (f.x < 0.02 || f.x > 0.98 || f.y < 0.02 || f.y > 0.98) f = vec2(0.03, 0.55); }
          vec2 uv = vec2((floor(vStile) + clamp(f.x, 0.008, 0.992)) * 0.125, (riga + clamp(f.y, 0.008, 0.992)) * 0.25);
          facciata = textureGrad(map, uv, dx, dy).rgb;
          diffuseColor.rgb *= facciata;
          // piano terra a bugnato: l'intonaco più scuro e a corsi, come nei palazzi vecchi del centro (solo sul muro, non su porte e imposte)
          if (bugnato) {
            float sulMuro = smoothstep(0.8, 0.9, dot(facciata, vec3(0.3, 0.59, 0.11)));
            float giunto = smoothstep(0.9, 0.97, fract(vMuroP.y / 0.46)) * (1.0 - smoothstep(0.02, 0.08, fwidth(vMuroP.y / 0.46)));
            diffuseColor.rgb *= mix(vec3(1.0), vec3(0.86, 0.84, 0.8) * (1.0 - 0.28 * giunto), sulMuro);
          }
          // i vetri sono l'unica cosa blu della trama (la stessa regola di meteo.ts per le finestre accese)
          vetro = smoothstep(1.35, 1.9, facciata.b / (facciata.r + 0.004));
          float lungo = dot(vMuroP.xz, vec2(-vMuroN.z, vMuroN.x)), alto = vMuroP.y, pixel = fwidth(lungo) + fwidth(alto);
          // ---- intonaco vissuto: chiazze larghe, colature sotto gronde e davanzali, umido al piede, grana fine da vicino
          float chiazze = muR(vec2(lungo, alto) * 0.32 + seme * 91.0);
          float muro = 0.93 + 0.13 * chiazze;
          ${leggera ? '' : `
          float cola = muR(vec2(lungo * 2.6 + seme * 37.0, alto * 0.16)) * muR(vec2(lungo * 7.5, alto * 0.33 + seme * 11.0));
          float sotto = smoothstep(0.62, 1.0, fract(fU.y + 0.24)) + smoothstep(vPiani - 1.3, vPiani, fU.y); // sotto il davanzale e sotto la gronda
          muro *= 1.0 - 0.34 * smoothstep(0.2, 0.62, cola) * clamp(sotto, 0.25, 1.0) * (1.0 - smoothstep(0.12, 0.5, pixel));
          muro *= 1.0 + (muR(vec2(lungo, alto) * 23.0) - 0.5) * 0.09 * (1.0 - smoothstep(0.012, 0.05, pixel));`}
          float piede = 1.0 - smoothstep(0.0, 0.34 + 0.3 * chiazze, fU.y);
          muro *= 1.0 - 0.2 * piede; // schizzi e umidità
          muro *= 1.0 - 0.26 * smoothstep(vPiani - 0.2, vPiani, fU.y); // ombra della gronda
          vec3 tinta = mix(vec3(1.0), vec3(0.93, 0.98, 0.95), piede * 0.7); // verso il verde dell'umido
          diffuseColor.rgb *= mix(vec3(1.0), muro * tinta, 1.0 - vetro);
          // ---- dietro il vetro: buio, o la tenda chiara con le sue pieghe, diversa da finestra a finestra
          float tende = step(0.52, muH(cella * 1.7 + 5.0)), pieghe = 0.82 + 0.18 * sin(f.x * 150.0) * (1.0 - smoothstep(0.01, 0.04, fwidth(f.x)));
          // la finestra è rientrata nel muro: sotto l'architrave e lungo la spalletta il vetro sta in ombra
          float sopraV = 0.0;
          if (vetro > 0.01) { vec4 su = textureGrad(map, uv + vec2(0.0018, 0.0075), dx, dy); sopraV = 1.0 - smoothstep(1.35, 1.9, su.b / (su.r + 0.004)); }
          vec3 dentro = mix(vec3(0.03, 0.036, 0.045), vec3(0.25, 0.255, 0.26) * pieghe * (0.7 + 0.5 * muH(cella + 9.0)), tende * smoothstep(0.2, 0.55, abs(f.x - 0.5) * 2.0 * 1.6 + step(0.86, muH(cella * 2.3))));
          diffuseColor.rgb = mix(diffuseColor.rgb, dentro * (1.0 - 0.55 * sopraV), vetro);
          vetroOmbra = sopraV;
        }`)
      // i vetri specchiano il cielo vero della scena; ogni anta è appena storta, così ognuna riflette un pezzo diverso
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, mix(0.07, 0.5, smoothstep(0.03, 0.2, max(length(dFdx(vMapUv)), length(dFdy(vMapUv))))), vetro);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        if (vetro > 0.01) { vec2 st = vec2(muH(cella + 1.0), muH(cella + 2.0)) - 0.5; normal = normalize(normal + (viewMatrix * vec4(-vMuroN.z * st.x, st.y, vMuroN.x * st.x, 0.0)).xyz * 0.09 * vetro); }`)
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
        material.specularColor = mix(material.specularColor, vec3(0.16) * (1.0 - 0.7 * vetroOmbra), vetro); // doppio vetro: riflette più dell'intonaco, meno dove è in ombra`)
  }
  mat.customProgramCacheKey = () => `muri-vissuti-3-${leggera}`
  return mat
}
