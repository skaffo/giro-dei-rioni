// Le protezioni di una gara vera, dove le mettono davvero:
// - pile di gomme all'esterno delle curve veloci, quando dietro ci sono case o muri: lì prendono il posto della transenna;
// - balle di paglia all'esterno delle curve veloci sulle strade aperte delle gare lunghe (in montagna, tra i prati);
// - barriere new jersey bianche e rosse, di plastica piena d'acqua, a chiudere le vie laterali qualche metro dietro la transenna.
// Gomme e paglia si piegano con le transenne (transenne.ts): dove un'auto le prende vanno indietro e restano spostate.
// Nelle curve strette no: lì ci sono già LED, chevron e torri faro (evento.ts, curve.ts).

import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { curveStrette } from './curve'
import type { Pista } from './pista'
import { glslPieghe, type uniformiPieghe } from './transenne'
import attivita from './attivita.json'

export type Riparo = 'gomme' | 'paglia'
export interface Protezione { s0: number; s1: number; lato: number; tipo: Riparo }

/** Dove la strada è dritta prima della curva (si arriva forte) e la curva è larga ma vera: raggio fra 17 e 90 m. */
export function scegliProtezioni(p: Pista): Protezione[] {
  const F = p.traguardo, strette = curveStrette(p), porte = p.dati.porte.map((o) => p.sPorta(o))
  const lungo = !!(p.dati.gara || p.dati.settore)
  // le attività in vetrina (attivita.ts) hanno il loro cartellone sulla transenna: lì niente
  const [la0, lo0] = p.dati.origine, kx = 111320 * Math.cos((la0 * Math.PI) / 180)
  const vetrine = (attivita as { lat: number; lon: number; tappe: string[] }[]).filter((a) => a.tappe.includes(p.dati.id))
    .map((a) => p.trova((a.lon - lo0) * kx, -(a.lat - la0) * 110574).s)
  const candidati: (Protezione & { forza: number })[] = []
  let c: { s0: number; s1: number; verso: number; k: number } | null = null
  const chiudi = () => {
    if (!c) return
    const { s0, s1, verso, k } = c; c = null
    if (s1 - s0 < 6) return
    // ci si arriva forte: nei 50 m prima nessuna curva sotto i 60 m di raggio
    let prima = 0
    for (let s = s0 - 50; s < s0 - 6; s += 4) prima = Math.max(prima, p.curvatura(s))
    if (prima > 1 / 60) return
    const a = Math.max(45, s0 - 2), b = Math.min(F - 25, Math.min(s1 + 8, a + 34))
    if (b - a < 14) return
    if (strette.some((q) => b > q.s0 - 25 && a < q.s1 + 25) || porte.some((q) => b > q - 18 && a < q + 18) || vetrine.some((q) => b > q - 45 && a < q + 25)) return
    const lato = -verso
    // case o muri a pochi metri dietro la transenna: gomme; strada aperta di una gara lunga: paglia; in città sempre gomme
    let case_ = false
    for (let s = a; s <= b && !case_; s += 6) {
      const q = p.a(s), d = (q.w / 2 + 3) * lato, x = q.x - q.tz * d, z = q.z + q.tx * d
      case_ = p.dati.edifici.some((e) => e.p.some(([ex, ez]) => Math.hypot(ex - x, ez - z) < 7))
    }
    candidati.push({ s0: a, s1: b, lato, tipo: case_ || !lungo ? 'gomme' : 'paglia', forza: k })
  }
  for (let s = 40; s < F - 20; s += 2) {
    const k = p.curvatura(s, true), r = 1 / Math.max(1e-6, Math.abs(k)), v = Math.sign(k)
    if (r > 17 && r < 90 && !p.galleria(s, 8)) {
      if (c && c.verso === v && s - c.s1 <= 4) { c.s1 = s; c.k = Math.max(c.k, Math.abs(k)) } else { chiudi(); c = { s0: s, s1: s, verso: v, k: Math.abs(k) } }
    } else if (c && s - c.s1 > 4) chiudi()
  }
  chiudi()
  // le più veloci per prime, una ogni 150 m al più, quattro al chilometro
  const scelte: Protezione[] = [], massimo = Math.max(1, Math.round((F / 1000) * 4))
  for (const q of candidati.sort((a, b) => a.forza - b.forza)) {
    if (scelte.length >= massimo) break
    if (scelte.some((o) => q.s1 > o.s0 - 150 && q.s0 < o.s1 + 150)) continue
    scelte.push({ s0: q.s0, s1: q.s1, lato: q.lato, tipo: q.tipo })
  }
  return scelte.sort((a, b) => a.s0 - b.s0)
}

/** Che cosa c'è al posto della transenna in quel punto (per la fisica dei suoni e delle particelle). */
export const riparoIn = (pr: Protezione[], s: number, lato: number): Riparo | null => pr.find((o) => o.lato === lato && s >= o.s0 && s <= o.s1)?.tipo ?? null

/** Materiale che si piega con le transenne; l'attributo `su` (0 ai piedi, 1 in cima) dice quanto. */
function piegaCon(m: THREE.MeshStandardMaterial, u: ReturnType<typeof uniformiPieghe>, chiave: string) {
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u)
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\nattribute float su;\n${glslPieghe}`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed = piega(transformed, su * 0.8);')
  }
  m.customProgramCacheKey = () => chiave
  return m
}

/** Una pila di quattro gomme: il profilo del fianco girato intorno all'asse, col buco in mezzo. */
function pilaGomme(leggera: boolean) {
  const prof: THREE.Vector2[] = [], R = 0.31, r = 0.19, h = 0.19
  for (let k = 0; k < 4; k++) {
    const y = k * h
    // dentro, giù il tallone, fuori la spalla tonda, su il tallone
    prof.push(new THREE.Vector2(r, y + 0.01), new THREE.Vector2(R - 0.04, y + 0.004), new THREE.Vector2(R, y + h * 0.3), new THREE.Vector2(R, y + h * 0.7),
      new THREE.Vector2(R - 0.04, y + h - 0.004), new THREE.Vector2(r, y + h - 0.01))
  }
  return new THREE.LatheGeometry(prof, leggera ? 8 : 11)
}

/** Una balla di paglia piccola, di quelle legate con due spaghi: 1,05 × 0,45 × 0,38 m. */
function balla() { return new THREE.BoxGeometry(1.03, 0.38, 0.45, 1, 1, 1) }

/** New jersey di plastica: base larga, fianchi che salgono, cima stretta coi due buchi per il tappo e la luce. */
function newJersey() {
  const f = new THREE.Shape(), L = 1.18
  f.moveTo(-0.25, 0); f.lineTo(0.25, 0); f.lineTo(0.25, 0.1); f.lineTo(0.13, 0.32); f.lineTo(0.08, 0.78); f.lineTo(-0.08, 0.78); f.lineTo(-0.13, 0.32); f.lineTo(-0.25, 0.1); f.closePath()
  const g = new THREE.ExtrudeGeometry(f, { depth: L, bevelEnabled: false, steps: 1 })
  // lungo +x, base a y = 0, centrata
  return g.translate(0, 0, -L / 2).rotateY(Math.PI / 2)
}

/** Le trame: la paglia coi suoi fili e gli spaghi, per una balla intera. */
function tramaPaglia() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128
  const g = c.getContext('2d')!
  g.fillStyle = '#c9a75a'; g.fillRect(0, 0, 256, 128)
  let s = 7; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647)
  for (let i = 0; i < 1400; i++) {
    const x = r() * 256, y = r() * 128, l = 6 + r() * 18, a = (r() - 0.5) * 0.7
    g.strokeStyle = `hsl(${40 + r() * 10}, ${45 + r() * 25}%, ${48 + r() * 30}%)`; g.lineWidth = 0.6 + r() * 1.2
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke()
  }
  g.fillStyle = 'rgba(60,40,10,0.18)'; for (let i = 0; i < 260; i++) g.fillRect(r() * 256, r() * 128, 1 + r() * 2, 1)
  // i due spaghi
  g.strokeStyle = '#d8cfb4'; g.lineWidth = 3; for (const x of [80, 176]) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 2, 128); g.stroke() }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t
}

/** Appoggia una forma in un punto, girata lungo la strada, e le mette i colori e l'altezza relativa (`su`). */
function posa(g: THREE.BufferGeometry, x: number, y: number, z: number, θ: number, colore: THREE.Color, alto: number, giù = 0, giro = 0) {
  const h = g.clone(); h.rotateY(θ); if (giro) h.rotateZ(giro)
  h.translate(x, y, z)
  const n = h.attributes.position.count, C = new Float32Array(n * 3), S = new Float32Array(n)
  for (let i = 0; i < n; i++) { C.set([colore.r, colore.g, colore.b], i * 3); S[i] = Math.max(0, Math.min(1, (h.attributes.position.getY(i) - y + giù) / alto)) }
  h.setAttribute('color', new THREE.BufferAttribute(C, 3)); h.setAttribute('su', new THREE.BufferAttribute(S, 1))
  return h
}

export interface Ripari { gruppo: THREE.Group; ingombri: { x: number; z: number; r: number }[] }

export function creaProtezioni(p: Pista, pr: Protezione[], u: ReturnType<typeof uniformiPieghe>, ombre: boolean,
  superficie: (x: number, z: number) => number, dentroCasa: (x: number, z: number) => boolean, leggera: boolean): Ripari {
  const gruppo = new THREE.Group(), ingombri: Ripari['ingombri'] = []
  gruppo.name = 'protezioni'
  let seme = 1234; const caso = () => ((seme = (seme * 16807) % 2147483647) / 2147483647)
  const gomme: THREE.BufferGeometry[] = [], paglia: THREE.BufferGeometry[] = [], jersey: THREE.BufferGeometry[] = []
  const pila = pilaGomme(leggera), bl = balla(), nj = newJersey()
  const nero = new THREE.Color('#1b1c1e'), bianca = new THREE.Color('#d9d9d4'), rossa = new THREE.Color('#c41a24'), bianco = new THREE.Color('#eeeeea')
  for (const o of pr) {
    if (o.tipo === 'gomme') {
      // una fila di pile accostate, una sì e una no dipinta di bianco, come si fa per vederle di notte
      for (let s = o.s0, k = 0; s <= o.s1; s += 0.63, k++) {
        const a = p.a(s), d = (a.w / 2 + 0.43) * o.lato
        gomme.push(posa(pila, a.x - a.tz * d + (caso() - 0.5) * 0.04, a.y + 0.16, a.z + a.tx * d + (caso() - 0.5) * 0.04, caso() * 6.3, k % 2 ? bianca : nero, 0.76))
      }
    } else {
      // due file di balle, quella di sopra sfalsata di mezza balla, un po' storte
      for (const [fila, da] of [[0, 0], [1, 0.52]] as const) for (let s = o.s0 + da; s <= o.s1 - (fila ? 0.5 : 0); s += 1.06) {
        const a = p.a(s + 0.53), d = (a.w / 2 + 0.42 + (caso() - 0.5) * 0.04) * o.lato, θ = Math.atan2(a.tx, a.tz) + Math.PI / 2 + (caso() - 0.5) * 0.06
        const tono = new THREE.Color().setHSL(0.12, 0.18, 0.86 + (caso() - 0.5) * 0.12)
        paglia.push(posa(bl, a.x - a.tz * d, a.y + 0.16 + 0.19 + fila * 0.38, a.z + a.tx * d, θ, tono, 0.76, 0.19 + fila * 0.38, (caso() - 0.5) * 0.02))
      }
    }
    // dietro, niente pubblico: è la zona dove si esce di strada
    for (let s = o.s0; s <= o.s1; s += 3) { const a = p.a(s), d = (a.w / 2 + 2.2) * o.lato; ingombri.push({ x: a.x - a.tz * d, z: a.z + a.tx * d, r: 2.6 }) }
  }

  // ---- le vie laterali chiuse: una fila di new jersey di traverso, poco dopo il marciapiede
  const fatti: [number, number][] = []
  for (const st of p.dati.strade) {
    if (st.p.length < 2) continue
    for (const capo of [0, 1]) {
      const pts = capo ? st.p : [...st.p].reverse() // pts[n-1] è il capo che tocca la strada della gara
      const [ex, ez] = pts[pts.length - 1], q = p.trova(ex, ez)
      if (Math.abs(q.d) > q.larghezza / 2 + 3 || q.s < 30 || q.s > p.traguardo - 25) continue
      // si torna indietro lungo la via finché si è 3,3 m oltre la transenna
      let X = 0, Z = 0, tx = 0, tz = 0, trovato = false
      for (let i = pts.length - 1; i > 0 && !trovato; i--) {
        const [ax, az] = pts[i], [bx, bz] = pts[i - 1], l = Math.hypot(bx - ax, bz - az)
        for (let t = 0; t < l; t += 0.5) {
          const x = ax + ((bx - ax) * t) / l, z = az + ((bz - az) * t) / l, r = p.trova(x, z)
          if (Math.abs(r.d) > r.larghezza / 2 + 3.6) { X = x; Z = z; tx = (bx - ax) / l; tz = (bz - az) / l; trovato = true; break }
        }
      }
      if (!trovato || fatti.some(([x, z]) => Math.hypot(x - X, z - Z) < 8)) continue
      // una via che corre accanto alla gara non è una laterale
      const r = p.trova(X, Z), via = p.a(r.s)
      if (Math.abs(tx * via.tx + tz * via.tz) > 0.8 || Math.abs(r.d) > r.larghezza / 2 + 9) continue
      const largo = st.w + 0.8, quanti = Math.max(2, Math.round(largo / 1.22)), θ = Math.atan2(tx, tz)
      const nx = -tz, nz = tx, ys: number[] = [], posti: [number, number][] = []
      let ok = true
      for (let k = 0; k < quanti; k++) {
        const o = (k - (quanti - 1) / 2) * 1.22, x = X + nx * o, z = Z + nz * o
        if (dentroCasa(x, z)) { ok = false; break }
        posti.push([x, z]); ys.push(superficie(x, z))
      }
      if (!ok || Math.max(...ys) - Math.min(...ys) > 0.6 || Math.abs(ys[0] - via.y) > 2.5) continue
      fatti.push([X, Z])
      posti.forEach(([x, z], k) => jersey.push(posa(nj, x, ys[k] - 0.02, z, θ + (caso() - 0.5) * 0.05, k % 2 ? bianco : rossa, 0.78)))
      ingombri.push({ x: X, z: Z, r: largo / 2 + 0.6 })
    }
  }

  const metti = (gs: THREE.BufferGeometry[], m: THREE.Material, nome: string) => {
    if (!gs.length) return
    const o = new THREE.Mesh(mergeGeometries(gs), m); o.name = nome; o.castShadow = ombre && !leggera; o.receiveShadow = true; gruppo.add(o)
    gs.forEach((g) => g.dispose())
  }
  metti(gomme, piegaCon(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0 }), u, 'gomme'), 'gomme')
  metti(paglia, piegaCon(new THREE.MeshStandardMaterial({ vertexColors: true, map: tramaPaglia(), roughness: 1 }), u, 'paglia'), 'paglia')
  metti(jersey, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55 }), 'new-jersey')
  gruppo.userData.chiuse = fatti
  pila.dispose(); bl.dispose(); nj.dispose()
  return { gruppo, ingombri }
}
