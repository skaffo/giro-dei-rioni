// Le luminarie di Natale, dal 1° dicembre all'Epifania: come nei centri veri, fili di lampadine tese da una facciata
// all'altra sopra la strada, a 6 metri, uno ogni 14 metri circa, lo stesso disegno per tutta la via (a tenda, a festoni o
// con la stella), di luce calda o fredda. Solo dove la strada passa fra due file di case vicine e alte abbastanza per
// appenderle, per almeno 40 metri; non si inventa nessun albero né nessun posto. Accese dal crepuscolo; di giorno si vede
// il filo.

import * as THREE from 'three'
import type { UniformiEvento } from './evento'
import { istanteCielo } from './luna'
import type { Pista } from './pista'
import type { Stagione } from './stagioni'
import type { Parete } from './strada-viva'

/** È il periodo delle luminarie? (col calendario vero, e se chi gioca non ha scelto la primavera o l'estate) */
export function tempoDiLuminarie(stagione: Stagione) {
  const d = new Date(istanteCielo()), g = (d.getMonth() + 1) * 100 + d.getDate()
  return (g >= 1201 || g <= 106) && (stagione === 'inverno' || stagione === 'autunno')
}

type Disegno = 'tenda' | 'festoni' | 'stella'
const ALTE = 6.2, PASSO = 14

/** Dove si ferma, andando di lato dalla strada, il primo muro alto abbastanza: [distanza, quota della cima] */
function muro(pareti: Parete[], x: number, z: number, dx: number, dz: number, fino: number): [number, number] | null {
  let best: [number, number] | null = null
  for (const w of pareti) {
    if (w.h < 5) continue
    // raggio (x,z)+t(dx,dz) contro il segmento a→b
    const ex = w.bx - w.ax, ez = w.bz - w.az, den = dx * ez - dz * ex
    if (Math.abs(den) < 1e-6) continue
    const ox = w.ax - x, oz = w.az - z, t = (ox * ez - oz * ex) / den, u = (ox * dz - oz * dx) / den
    if (t > 0.5 && t < fino && u >= 0 && u <= 1 && (!best || t < best[0])) best = [t, w.b + w.h]
  }
  return best
}

export function appendiLuminarie(scena: THREE.Scene, p: Pista, pareti: Parete[], u: UniformiEvento, leggera: boolean) {
  if (!pareti.length) return null
  const caso = Math.random, L = p.lunghezza
  // le pareti vicine alla strada, per non provarle tutte a ogni passo
  const vicine = pareti.filter((w) => w.h >= 5 && p.sullaStrada((w.ax + w.bx) / 2, (w.az + w.bz) / 2, 24))
  if (!vicine.length) return null
  // i punti dove si può appendere un filo: muri da tutte e due le parti, non più di 24 m fra loro
  interface Posto { s: number; a: THREE.Vector3; b: THREE.Vector3 }
  const posti: (Posto | null)[] = []
  for (let s = 20; s < L - 20; s += 2) {
    const c = p.a(s), nx = -c.tz, nz = c.tx, fino = c.w / 2 + 10
    const d1 = muro(vicine, c.x, c.z, nx, nz, fino), d2 = muro(vicine, c.x, c.z, -nx, -nz, fino)
    if (!d1 || !d2 || d1[0] + d2[0] > 24 || Math.min(d1[1], d2[1]) < c.y + ALTE + 0.6) { posti.push(null); continue }
    posti.push({ s, a: new THREE.Vector3(c.x + nx * (d1[0] - 0.1), c.y + ALTE, c.z + nz * (d1[0] - 0.1)), b: new THREE.Vector3(c.x - nx * (d2[0] - 0.1), c.y + ALTE, c.z - nz * (d2[0] - 0.1)) })
  }
  // le vie: tratti di fila con i muri; almeno 40 m
  const vie: Posto[][] = []
  for (let i = 0, via: Posto[] = []; i <= posti.length; i++) {
    const k = posti[i]
    if (k) { via.push(k); continue }
    // un buco di un passo (un portone, un vicolo) non interrompe la via
    if (via.length && posti[i + 1]) continue
    if (via.length && via[via.length - 1].s - via[0].s >= 40) vie.push(via)
    via = []
  }
  if (!vie.length) return null
  const P: number[] = [], C: number[] = [], F: number[] = [], filo: number[] = []
  const caldo = new THREE.Color('#ffc983'), freddo = new THREE.Color('#dfe9ff'), oro = new THREE.Color('#ffb54a')
  const lampadina = (v: THREE.Vector3, c: THREE.Color, fase: number) => { P.push(v.x, v.y, v.z); C.push(c.r, c.g, c.b); F.push(fase) }
  for (const via of vie) {
    const disegno: Disegno = (['tenda', 'festoni', 'stella'] as const)[Math.floor(caso() * 3)], tinta = caso() < 0.72 ? caldo : freddo
    const lampeggia = caso() < 0.35 // in certe vie le lampadine delle gocce scintillano
    for (let s0 = via[0].s + 3, ultimo = -1e9; s0 < via[via.length - 1].s - 3; s0 += 2) {
      if (s0 - ultimo < (leggera ? PASSO * 2 : PASSO)) continue
      const k = via.reduce((m, q) => (Math.abs(q.s - s0) < Math.abs(m.s - s0) ? q : m))
      ultimo = s0
      const { a, b } = k, lungo = a.distanceTo(b), giù = 0.35 + lungo * 0.03
      const su = (t: number, v = new THREE.Vector3()) => v.lerpVectors(a, b, t).setY(a.y + (b.y - a.y) * t - giù * 4 * t * (1 - t))
      // il filo d'acciaio che regge tutto
      for (let i = 0; i < 16; i++) { const v0 = su(i / 16), v1 = su((i + 1) / 16); filo.push(v0.x, v0.y, v0.z, v1.x, v1.y, v1.z) }
      const n = Math.round(lungo / 0.3)
      for (let i = 1; i < n; i++) {
        const t = i / n, v = su(t)
        if (disegno === 'festoni') {
          // festoni di un metro e mezzo, appesi sotto il filo
          const f = (t * lungo) / 1.5, q = f - Math.floor(f)
          lampadina(v.clone().setY(v.y - 0.42 * 4 * q * (1 - q)), tinta, caso())
          if (i % 2 === 0) lampadina(v, tinta, caso())
        } else lampadina(v, tinta, caso())
        // le gocce della tenda: più lunghe in mezzo alla strada, a lunghezze alterne
        if (disegno === 'tenda' && i % 2 === 0) {
          const lg = (0.4 + 1.1 * Math.sin(Math.PI * t)) * (i % 4 === 0 ? 1 : 0.65)
          for (let h = 0.16; h < lg; h += 0.16) lampadina(v.clone().setY(v.y - h), tinta, lampeggia ? 2 + caso() : caso())
        }
      }
      // la stella in mezzo, a cinque punte, appesa mezzo metro sotto il filo, con la coda di lampadine dorate
      if (disegno === 'stella') {
        const m = su(0.5), dx = (b.x - a.x) / lungo, dz = (b.z - a.z) / lungo, R = 0.95, r = 0.4
        const punta = (j: number) => { const θ = (j * Math.PI) / 5 + Math.PI / 2, ρ = j % 2 ? r : R; return new THREE.Vector3(m.x + dx * Math.cos(θ) * ρ, m.y - 0.5 - R + Math.sin(θ) * ρ, m.z + dz * Math.cos(θ) * ρ) }
        for (let j = 0; j < 10; j++) { const v0 = punta(j), v1 = punta(j + 1); for (let q = 0; q < 1; q += 0.14) lampadina(v0.clone().lerp(v1, q), oro, caso()) }
        for (let h = 0; h < 0.5; h += 0.14) lampadina(m.clone().setY(m.y - h), oro, caso())
        for (let q = 0.12; q < 1; q += 0.12) lampadina(m.clone().setY(m.y - 0.5 - R - 0.2 - q * 1.1).addScaledVector(new THREE.Vector3(dx, 0, dz), Math.sin(q * 9) * 0.15), oro, 2 + caso())
      }
    }
  }
  if (!P.length) return null
  const gruppo = new THREE.Group(); gruppo.name = 'luminarie'
  const gf = new THREE.BufferGeometry(); gf.setAttribute('position', new THREE.Float32BufferAttribute(filo, 3))
  gruppo.add(new THREE.LineSegments(gf, new THREE.LineBasicMaterial({ color: '#2a2a2a' })))
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('aFase', new THREE.Float32BufferAttribute(F, 1))
  const alto = { value: 800 }, v = new THREE.Vector2()
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTempo: u.uTempo, uNotte: u.uNotte, uNebbia: u.uNebbia, uAlto: alto },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute vec3 color; attribute float aFase; uniform float uTempo, uNotte, uAlto; varying vec3 vC; varying float vD, vK;
      void main(){
        vec4 mv = modelViewMatrix * vec4(position, 1.0); vD = -mv.z;
        // accese dal crepuscolo; le gocce che scintillano (aFase ≥ 2) si spengono e riaccendono a caso
        float acceso = smoothstep(0.42, 0.72, uNotte), f = fract(aFase);
        float sc = aFase >= 2.0 ? smoothstep(0.25, 0.6, sin(uTempo * (2.0 + f * 3.0) + f * 40.0) * 0.5 + 0.5) : 0.92 + 0.08 * sin(uTempo * 1.3 + f * 30.0);
        vK = acceso * sc; vC = color;
        // una lampadina di 5 cm col suo alone: la dimensione vera in pixel, mai meno di un pixel e mezzo
        float px = uAlto * projectionMatrix[1][1] * 0.5 * 0.2 / vD;
        gl_PointSize = clamp(px, 1.5, 9.0) * step(0.001, vK);
        vK *= min(1.0, px / 1.5 + 0.35);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `uniform float uNebbia; varying vec3 vC; varying float vD, vK;
      void main(){
        float r = length(gl_PointCoord - 0.5) * 2.0;
        float a = (smoothstep(0.55, 0.0, r) * 0.9 + exp(-r * r * 6.0) * 0.5) * vK;
        gl_FragColor = vec4(vC * a * 1.6 * exp(-pow(vD * uNebbia, 2.0)), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })
  const punti = new THREE.Points(g, mat)
  punti.frustumCulled = false; punti.name = 'lampadine'; punti.renderOrder = 4
  punti.onBeforeRender = (r) => { alto.value = r.getDrawingBufferSize(v).y }
  gruppo.add(punti)
  scena.add(gruppo)
  return { vie: vie.length, lampadine: P.length / 3 }
}
