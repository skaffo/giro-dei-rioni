// Le ferrovie vere attorno alla gara: massicciata, rotaie, pali e filo della linea elettrica, gallerie e ponti dove ci
// sono davvero (public/piste/ferrovie.json, da OpenStreetMap: scripts/ferrovie.py), e i treni regionali che passano.
// Un treno è di due casse da 24 m attaccate dalla parte delle porte, con la cabina a ogni capo (scripts/luoghi-meshy.mjs,
// modello Meshy senza scritte né marchi); a volte due treni agganciati. Vanno a 60–90 km/h sulle linee elettrificate
// che entrano nel riquadro della tappa, spariscono nelle gallerie e ripassano dopo un po'.
// Dove la ferrovia incrocia la strada della gara: se lì è un ponte passa sopra, alto sei metri; se la strada passa sopra
// resta sotto; altrimenti è un passaggio a livello e si vedono solo le rotaie nell'asfalto (lì i treni non passano).

import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import type { BusMeteo } from './audio'
import type { Pista } from './pista'

interface Linea { n: string | null; p: [number, number, number][] }
export interface DatiFerrovie { fonte: string; linee: Linea[]; funivia: { nome: string; da: [number, number]; a: [number, number]; stazioni: [number, number][][] } }

let datiInArrivo: Promise<DatiFerrovie | null> | null = null
/** Il file delle ferrovie (uno per tutte le tappe, 56 kB compresso): si chiede una volta sola. */
export const caricaFerrovie = () => (datiInArrivo ??= fetch('./piste/ferrovie.json').then((r) => (r.ok ? r.json() : null)).catch(() => null))

/** Le linee elettrificate (le altre attorno a Lecco, Como–Lecco e Monza–Molteno, vanno a gasolio: niente pali, niente treni). */
const ELETTRICA = /Milano-Lecco|Valtellina|Lecco-Brescia|Tirano|Asso/

/** Un tratto di binario dentro il riquadro della tappa: punti in metri, quota, tipo (0 a terra, 1 galleria, 2 ponte). */
interface Tratto { nome: string | null; x: number[]; y: number[]; z: number[]; t: number[]; s: number[]; livello: boolean[]; elettrico: boolean }

/** Binari della tappa, già in metri e alla quota giusta: servono anche a foresta e alberi per non piantarci sopra. */
export function tratti(dati: DatiFerrovie, pista: Pista): Tratto[] {
  const T = pista.dati.terreno, [lat0, lon0] = pista.dati.origine, kx = 111320 * Math.cos((lat0 * Math.PI) / 180)
  const x0 = T.x0 + 6, z0 = T.z0 + 6, x1 = T.x0 + (T.nx - 1) * T.cella - 6, z1 = T.z0 + (T.nz - 1) * T.cella - 6
  const out: Tratto[] = []
  for (const l of dati.linee) {
    let cur: Tratto | null = null
    for (const [la, lo, t] of l.p) {
      const x = (lo - lon0) * kx, z = -(la - lat0) * 110574
      if (x < x0 || x > x1 || z < z0 || z > z1) { cur = null; continue }
      if (!cur) { cur = { nome: l.n, x: [], y: [], z: [], t: [], s: [], livello: [], elettrico: !!l.n && ELETTRICA.test(l.n) }; out.push(cur) }
      const n = cur.x.length
      cur.s.push(n ? cur.s[n - 1] + Math.hypot(x - cur.x[n - 1], z - cur.z[n - 1]) : 0)
      cur.x.push(x); cur.z.push(z); cur.t.push(t); cur.y.push(pista.quotaTerreno(x, z)); cur.livello.push(false)
    }
  }
  const buoni = out.filter((r) => r.x.length > 1 && r.s[r.s.length - 1] > 30)
  for (const r of buoni) {
    const n = r.x.length
    // ponti e gallerie: la quota va dritta da una sponda all'altra, da un imbocco all'altro
    for (let i = 0; i < n;) {
      if (r.t[i] === 0) { i++; continue }
      let j = i; while (j + 1 < n && r.t[j + 1] !== 0) j++
      const a = Math.max(0, i - 1), b = Math.min(n - 1, j + 1), ya = r.y[a], yb = r.y[b]
      for (let k = i; k <= j; k++) r.y[k] = ya + (yb - ya) * ((r.s[k] - r.s[a]) / ((r.s[b] - r.s[a]) || 1))
      i = j + 1
    }
    // dove incrocia la strada della gara
    for (let i = 0; i < n; i++) {
      if (r.t[i] === 1) continue
      const q = pista.trova(r.x[i], r.z[i])
      if (Math.abs(q.d) > q.larghezza / 2 + 3.5 || q.s < 0.5 || q.s > pista.lunghezza - 0.5) continue
      if (r.t[i] === 2) r.y[i] = Math.max(r.y[i], q.y + 6.2)
      else if (q.y - r.y[i] < 3.5) { r.livello[i] = true; r.y[i] = q.y }
    }
  }
  // i binari senza nome vicini a una linea elettrificata (il secondo binario, la stazione) hanno anche loro il filo
  const griglia = new Set<string>(), chiave = (x: number, z: number) => `${Math.round(x / 20)},${Math.round(z / 20)}`
  for (const r of buoni) if (r.elettrico) for (let i = 0; i < r.x.length; i++) griglia.add(chiave(r.x[i], r.z[i]))
  for (const r of buoni) if (!r.nome) r.elettrico = r.x.some((x, i) => griglia.has(chiave(x, r.z[i])))
  return buoni
}

/** Le caselle (6 m) dove passa un binario: lì niente alberi. */
export function suiBinari(tr: Tratto[]) {
  const s = new Set<number>(), k = (x: number, z: number) => Math.round(x / 6) * 100003 + Math.round(z / 6)
  for (const r of tr) for (let i = 0; i + 1 < r.x.length; i++) {
    if (r.t[i] === 1 && r.t[i + 1] === 1) continue
    const L = Math.hypot(r.x[i + 1] - r.x[i], r.z[i + 1] - r.z[i])
    for (let u = 0; u <= 1; u += 3 / Math.max(3, L)) {
      const x = r.x[i] + (r.x[i + 1] - r.x[i]) * u, z = r.z[i] + (r.z[i + 1] - r.z[i]) * u
      for (const dx of [-6, 0, 6]) for (const dz of [-6, 0, 6]) s.add(k(x + dx, z + dz))
    }
  }
  return (x: number, z: number) => s.has(k(x, z))
}

/** Un nastro lungo il tratto, spostato di `d` metri a destra, largo `w`, alto `su` sopra il binario. */
function nastro(r: Tratto, d: number, w: number, su: number, ok: (i: number) => boolean) {
  const P: number[] = [], I: number[] = []
  for (let i = 0; i < r.x.length; i++) {
    const a = Math.max(0, i - 1), b = Math.min(r.x.length - 1, i + 1), tx = r.x[b] - r.x[a], tz = r.z[b] - r.z[a], l = Math.hypot(tx, tz) || 1
    const nx = -tz / l, nz = tx / l
    for (const lato of [-1, 1]) P.push(r.x[i] + nx * (d + (lato * w) / 2), r.y[i] + su, r.z[i] + nz * (d + (lato * w) / 2))
    if (i + 1 < r.x.length && ok(i) && ok(i + 1)) { const k = i * 2; I.push(k, k + 2, k + 1, k + 1, k + 2, k + 3) }
  }
  if (!I.length) return null
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals()
  return g
}

const MASSICCIATA = new THREE.Color('#7e766b'), ROTAIA = new THREE.Color('#5d5650')

export interface Ferrovia {
  aggiorna(dt: number, occhio: THREE.Vector3, notte: number): void
  /** il treno più vicino alla telecamera: metri e m/s (per il suono) */
  vicino: { d: number; v: number }
}

export function creaFerrovia(sc: THREE.Scene, tr: Tratto[], leggera: boolean): Ferrovia {
  const vicino = { d: Infinity, v: 0 }
  if (!tr.length) return { aggiorna() {}, vicino }
  const gruppo = new THREE.Group(); gruppo.name = 'ferrovia'; sc.add(gruppo)
  // massicciata e rotaie (le rotaie anche nei passaggi a livello, sull'asfalto)
  const pietre: THREE.BufferGeometry[] = [], ferri: THREE.BufferGeometry[] = [], impalcati: THREE.BufferGeometry[] = []
  const fuori = (r: Tratto) => (i: number) => r.t[i] !== 1
  for (const r of tr) {
    const g = nastro(r, 0, 3.6, 0.14, (i) => r.t[i] !== 1 && !r.livello[i]); if (g) pietre.push(g)
    for (const d of [-0.72, 0.72]) { const f = nastro(r, d, 0.09, r.livello.some(Boolean) ? 0.06 : 0.34, fuori(r)); if (f) ferri.push(f) }
    // i ponti: l'impalcato sotto la massicciata
    const ponte = (i: number) => r.t[i] === 2
    const lati = [nastro(r, 0, 4.4, -1.1, ponte), nastro(r, -2.2, 0.01, -0.5, ponte)]
    for (const l of lati) if (l) impalcati.push(l)
  }
  const mesh = (gs: THREE.BufferGeometry[], c: THREE.Color, rough: number, nome: string) => {
    if (!gs.length) return
    const m = new THREE.Mesh(mergeGeometries(gs), new THREE.MeshStandardMaterial({ color: c, roughness: rough, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 }))
    m.receiveShadow = true; m.name = nome; gruppo.add(m)
  }
  mesh(pietre, MASSICCIATA, 1, 'massicciata'); mesh(ferri, ROTAIA, 0.45, 'rotaie'); mesh(impalcati, new THREE.Color('#9a958c'), 0.9, 'ponti')

  // pali della linea elettrica ogni 55 m, col braccio sopra il binario, e il filo
  const pali: THREE.Matrix4[] = [], filo: number[] = []
  const qt = new THREE.Quaternion(), su = new THREE.Vector3(0, 1, 0), uno = new THREE.Vector3(1, 1, 1), v3 = new THREE.Vector3()
  for (const r of tr) {
    if (!r.elettrico) continue
    for (let i = 0; i + 1 < r.x.length; i++) if (r.t[i] !== 1 && r.t[i + 1] !== 1) filo.push(r.x[i], r.y[i] + 5.69, r.z[i], r.x[i + 1], r.y[i + 1] + 5.69, r.z[i + 1])
    for (let s = 20; s < r.s[r.s.length - 1]; s += 55) {
      let i = 0; while (i + 1 < r.s.length && r.s[i + 1] < s) i++
      if (r.t[i] !== 0 || r.livello[i] || i + 1 >= r.x.length) continue
      const u = (s - r.s[i]) / ((r.s[i + 1] - r.s[i]) || 1), tx = r.x[i + 1] - r.x[i], tz = r.z[i + 1] - r.z[i], l = Math.hypot(tx, tz) || 1
      const x = r.x[i] + tx * u - (tz / l) * 2.9, z = r.z[i] + tz * u + (tx / l) * 2.9
      qt.setFromAxisAngle(su, Math.atan2(tx, tz)); pali.push(new THREE.Matrix4().compose(v3.set(x, r.y[i] + (r.y[i + 1] - r.y[i]) * u, z), qt, uno))
    }
  }
  if (pali.length) {
    // il palo a x = 0, il braccio verso il binario (-x, dove sta il filo)
    const g = mergeGeometries([new THREE.BoxGeometry(0.26, 6.6, 0.26).translate(0, 3.3, 0), new THREE.BoxGeometry(3.2, 0.12, 0.12).translate(-1.5, 6.1, 0), new THREE.BoxGeometry(0.05, 0.6, 0.05).translate(-2.9, 5.85, 0)])
    const im = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ color: '#8d9091', roughness: 0.6 }), pali.length)
    pali.forEach((m, i) => im.setMatrixAt(i, m)); im.castShadow = !leggera; im.name = 'pali-ferrovia'; gruppo.add(im)
  }
  if (filo.length) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(filo, 3))
    const l = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: '#2a2a2a', transparent: true, opacity: 0.75 })); l.name = 'filo'; gruppo.add(l)
  }
  // gli imbocchi delle gallerie: un portale di cemento col buio dentro
  const portali: THREE.Matrix4[] = []
  for (const r of tr) for (let i = 0; i + 1 < r.x.length; i++) {
    const a = r.t[i] === 1, b = r.t[i + 1] === 1
    if (a === b) continue
    const k = a ? i + 1 : i, verso = a ? -1 : 1, tx = (r.x[i + 1] - r.x[i]) * verso, tz = (r.z[i + 1] - r.z[i]) * verso
    qt.setFromAxisAngle(su, Math.atan2(tx, tz)); portali.push(new THREE.Matrix4().compose(v3.set(r.x[k], r.y[k], r.z[k]), qt, uno))
  }
  if (portali.length) {
    const muro = mergeGeometries([new THREE.BoxGeometry(2.4, 8, 1.4).translate(-3.6, 4, 0), new THREE.BoxGeometry(2.4, 8, 1.4).translate(3.6, 4, 0), new THREE.BoxGeometry(9.6, 2, 1.4).translate(0, 7, 0)])
    const a = new THREE.InstancedMesh(muro, new THREE.MeshStandardMaterial({ color: '#a7a39b', roughness: 0.95 }), portali.length)
    const buio = new THREE.InstancedMesh(new THREE.PlaneGeometry(4.8, 6).translate(0, 3, 0.4), new THREE.MeshBasicMaterial({ color: '#050505' }), portali.length)
    portali.forEach((m, i) => { a.setMatrixAt(i, m); buio.setMatrixAt(i, m) }); a.name = 'gallerie'; gruppo.add(a, buio)
  }

  // ---------------------------------------------------------------- i treni
  // dove passano: tratti elettrificati con nome, lunghi almeno 400 m, senza passaggi a livello sulla strada della gara
  const corse = tr.filter((r) => r.elettrico && r.nome && r.s[r.s.length - 1] > 400 && !r.livello.some(Boolean))
  if (!corse.length) return { aggiorna() {}, vicino }
  const CASSA = 24, STACCO = 0.9
  let modello: THREE.Object3D | null = null
  const fanali = { bianco: new THREE.MeshBasicMaterial({ color: '#fff6dc' }), rosso: new THREE.MeshBasicMaterial({ color: '#ff2a1a' }) }
  const faro = new THREE.SphereGeometry(0.09, 8, 6)
  interface Treno { r: Tratto | null; s: number; v: number; verso: 1 | -1; casse: THREE.Object3D[]; luci: THREE.Mesh[]; attesa: number }
  const treni: Treno[] = []
  new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync('./luoghi/treno.glb').then(({ scene }) => {
    const box = new THREE.Box3().setFromObject(scene), d = box.getSize(new THREE.Vector3())
    const lungo = d.x >= d.z, l = lungo ? d.x : d.z, w = lungo ? d.z : d.x
    const lod = new THREE.LOD(), vic = scene.getObjectByName('vicino'), lon = scene.getObjectByName('lontano')
    for (const [o, dist] of [[vic, 0], [lon, leggera ? 120 : 220]] as const) {
      if (!o) continue
      o.traverse((q) => { const m = q as THREE.Mesh; if (m.isMesh) { m.castShadow = !leggera && o === vic; if (!m.geometry.attributes.normal) m.geometry.computeVertexNormals() } })
      const sopra = new THREE.Group(); sopra.add(o)
      // in misura: 24 m di cassa, 2,95 di larghezza; il tetto è a tre quarti dell'altezza del modello, quindi 5,35 m
      // col pantografo alzato vuol dire il tetto a 4 m, come un regionale vero, e il pantografo che tocca il filo
      o.rotation.y = lungo ? Math.PI / 2 : 0
      sopra.scale.set(2.95 / w, 5.35 / d.y, CASSA / l)
      o.position.set(0, -box.min.y, 0)
      lod.addLevel(sopra, dist)
    }
    modello = lod
    for (let k = 0; k < (leggera ? 1 : 2); k++) treni.push(nuovo(k === 0 ? 0.5 : -1))
  }).catch(() => {})

  /** un treno su una corsa a caso; `dove` = a che punto della corsa (0–1), oppure < 0 per farlo entrare dal fondo */
  function nuovo(dove: number): Treno {
    const casse: THREE.Object3D[] = [], luci: THREE.Mesh[] = [], n = Math.random() < 0.3 ? 4 : 2
    for (let i = 0; i < n; i++) {
      const c = new THREE.Group(), m = modello!.clone()
      // le casse di ogni treno si guardano dalla parte delle porte: la cabina sta ai due capi
      // (nel modello la cabina guarda verso -z dopo la rotazione: la prima cassa si gira, la seconda no)
      if (i % 2 === 0) m.rotation.y = Math.PI
      c.add(m); c.visible = false; gruppo.add(c); casse.push(c)
    }
    for (const [mat, z] of [[fanali.bianco, CASSA / 2 + 0.05], [fanali.bianco, CASSA / 2 + 0.05], [fanali.rosso, -CASSA / 2 - 0.05], [fanali.rosso, -CASSA / 2 - 0.05]] as const) {
      const f = new THREE.Mesh(faro, mat); f.position.set(luci.length % 2 ? 0.78 : -0.78, 1.35, z * 0.995); luci.push(f)
    }
    casse[0].add(luci[0], luci[1]); casse[n - 1].add(luci[2], luci[3])
    const t: Treno = { r: null, s: 0, v: 0, verso: 1, casse, luci, attesa: 0 }
    parti(t, dove)
    return t
  }
  function parti(t: Treno, dove: number) {
    const r = corse[Math.floor(Math.random() * corse.length)], L = r.s[r.s.length - 1], lungo = t.casse.length * (CASSA + STACCO)
    t.r = r; t.verso = Math.random() < 0.5 ? 1 : -1; t.v = 17 + Math.random() * 7.5 // 60–90 km/h
    // s = dove sta la testa, contata nel verso di marcia
    t.s = dove >= 0 ? lungo + dove * Math.max(0, L - lungo) : -5
  }
  const punto = (r: Tratto, s: number, o: THREE.Vector3) => {
    s = Math.max(0, Math.min(r.s[r.s.length - 1], s))
    let lo = 0, hi = r.s.length - 1
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (r.s[m] <= s) lo = m; else hi = m }
    const u = (s - r.s[lo]) / ((r.s[hi] - r.s[lo]) || 1)
    o.set(r.x[lo] + (r.x[hi] - r.x[lo]) * u, r.y[lo] + (r.y[hi] - r.y[lo]) * u + 0.34, r.z[lo] + (r.z[hi] - r.z[lo]) * u)
    return u < 0.5 ? r.t[lo] : r.t[hi]
  }
  const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3()
  return {
    vicino,
    aggiorna(dt, occhio, notte) {
      vicino.d = Infinity
      for (const t of treni) {
        const r = t.r!
        if (t.attesa > 0) { t.attesa -= dt; if (t.attesa <= 0) parti(t, -1); continue }
        const L = r.s[r.s.length - 1], lungo = t.casse.length * (CASSA + STACCO)
        t.s += t.v * dt
        if (t.s - lungo > L + 5) { for (const c of t.casse) c.visible = false; t.attesa = 25 + Math.random() * 50; continue }
        for (let i = 0; i < t.casse.length; i++) {
          const c = t.casse[i], dietro = t.s - i * (CASSA + STACCO), s1 = dietro - 4, s0 = dietro - CASSA + 4
          // nel verso -1 la corsa si legge al contrario
          const S = (s: number) => (t.verso > 0 ? s : L - s)
          if (dietro - CASSA < 0 || dietro > L) { c.visible = false; continue }
          punto(r, S(s0), A); punto(r, S(s1), B); const tipo = punto(r, S(dietro - CASSA / 2), C)
          c.visible = tipo !== 1
          if (!c.visible) continue
          c.position.copy(A).add(B).multiplyScalar(0.5); c.lookAt(B)
          const d = c.position.distanceTo(occhio); if (d < vicino.d) { vicino.d = d; vicino.v = t.v }
        }
        for (const f of t.luci) f.visible = notte > 0.3
      }
    },
  }
}

/** Il rumore del treno che passa: il rombo basso delle casse, il fruscio dell'aria e il battito delle ruote sui giunti,
 *  forte quanto è vicino. Passa dal bus del gioco: tace nel menu e in pausa. */
class SuonoTreno {
  private rombo: GainNode | null = null
  private aria: GainNode | null = null
  private ctx: BaseAudioContext | null = null
  private bus: BusMeteo | null = null
  private prossimo = 0
  collega(bus: BusMeteo) {
    if (this.ctx) return
    const ctx = (this.ctx = bus.ctx); this.bus = bus
    const loop = (b: AudioBuffer, r: number) => { const s = ctx.createBufferSource(); s.buffer = b; s.loop = true; s.playbackRate.value = r; s.start(0, Math.random()); return s }
    const filtro = (tipo: BiquadFilterType, f: number, q = 0.7) => { const n = ctx.createBiquadFilter(); n.type = tipo; n.frequency.value = f; n.Q.value = q; return n }
    this.rombo = ctx.createGain(); this.rombo.gain.value = 0
    loop(bus.marrone, 0.7).connect(filtro('lowpass', 180)).connect(this.rombo).connect(bus.gioco)
    this.aria = ctx.createGain(); this.aria.gain.value = 0
    loop(bus.bianco, 0.8).connect(filtro('bandpass', 900, 0.6)).connect(this.aria).connect(bus.gioco)
  }
  /** d = metri dal treno più vicino, v = sua velocità in m/s */
  senti(d: number, v: number) {
    const ctx = this.ctx
    if (!ctx || !this.rombo || !this.aria || !this.bus) return
    const f = Math.min(1, 40 / Math.max(20, d)) ** 1.4, t = ctx.currentTime
    this.rombo.gain.setTargetAtTime(f * 0.9, t, 0.3); this.aria.gain.setTargetAtTime(f * f * 0.25, t, 0.3)
    // tu-tum, tu-tum: le due ruote del carrello su un giunto, ogni tanto
    if (f > 0.08 && t > this.prossimo) {
      this.prossimo = t + Math.max(0.35, 18 / Math.max(5, v)) * (0.7 + Math.random() * 0.6)
      for (const dopo of [0, 2.6 / Math.max(5, v)]) {
        const o = ctx.createOscillator(), g = ctx.createGain(), q = t + 0.02 + dopo
        o.type = 'triangle'; o.frequency.setValueAtTime(95, q); o.frequency.exponentialRampToValueAtTime(48, q + 0.08)
        g.gain.setValueAtTime(0, q); g.gain.linearRampToValueAtTime(f * 0.5, q + 0.005); g.gain.exponentialRampToValueAtTime(0.001, q + 0.12)
        o.connect(g).connect(this.bus.gioco); o.start(q); o.stop(q + 0.14)
      }
    }
  }
}
export const suonoTreno = new SuonoTreno()
