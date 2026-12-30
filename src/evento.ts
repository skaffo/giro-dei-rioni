// L'allestimento della gara: Lecco di oggi a strade chiuse, col colore del rione come colore dell'evento.
// Qui stanno la tavolozza della tappa, i materiali luminosi e i pezzi montati lungo la strada: archi gonfiabili,
// portali a LED, strisce luminose e cordoli nelle curve, torri faro, bandiere a vela, fumogeni, scritte
// sull'asfalto. Nessuno sponsor, nessun marchio. Ogni famiglia di pezzi è una sola chiamata di disegno.

import { glslPieghe, type uniformiPieghe } from './transenne'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { Curva } from './curve'
import type { Pista } from './pista'
import type { Veste } from './stagioni'
import * as T from './trame'

// ---------------------------------------------------------------- tavolozza

export interface Tavolozza {
  /** il colore del rione portato a tinta piena: transenne, LED, archi, fumogeni */
  evento: THREE.Color
  /** lo stesso, come testo CSS per le trame */
  css: string
  prato: THREE.Color; bosco: THREE.Color; terra: THREE.Color; roccia: THREE.Color
}

export function tavolozza(colore: string, veste?: Veste): Tavolozza {
  const h = new THREE.Color(colore).getHSL({ h: 0, s: 0, l: 0 }, THREE.SRGBColorSpace)
  const evento = new THREE.Color().setHSL(h.h, Math.max(h.h > 0.2 && h.h < 0.45 ? 0.62 : 0.82, h.s), THREE.MathUtils.clamp(h.l, 0.47, 0.54), THREE.SRGBColorSpace)
  return {
    evento, css: `#${evento.getHexString()}`,
    prato: new THREE.Color(veste?.prato ?? '#849858'), bosco: new THREE.Color(veste?.bosco ?? '#526d47'), terra: new THREE.Color('#978a72'), roccia: new THREE.Color('#a59c90'),
  }
}

/** Uniformi dell'allestimento, in comune; meteo.ts scrive notte e bagnato, scena.ts il tempo. */
export const uniformiEvento = () => ({ uTempo: { value: 0 }, uNotte: { value: 0 }, uBagnato: { value: 0 }, uNebbia: { value: 0.00015 }, uNeve: { value: 0 }, uAria: { value: new THREE.Vector2(0.9, 0.42) } })
export type UniformiEvento = ReturnType<typeof uniformiEvento>

// ---------------------------------------------------------------- colore delle superfici

/** Cambia il colore di un materiale con del GLSL (dopo la trama, o al suo posto); vManP e vManN sono nel mondo. */
export function tinteggia(mat: THREE.MeshStandardMaterial, chiave: string, colore: string, uniformi: Record<string, THREE.IUniform> = {}, senzaTrama = false) {
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniformi)
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vManP; varying vec3 vManN;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        {
          vec4 manP = vec4(transformed, 1.0); vec3 manN = objectNormal;
          #ifdef USE_INSTANCING
            manP = instanceMatrix * manP; manN = mat3(instanceMatrix) * manN;
          #endif
          vManP = (modelMatrix * manP).xyz; vManN = normalize(mat3(modelMatrix) * manN);
        }`)
    const dichiara = Object.entries(uniformi).map(([k, u]) => `uniform ${u.value instanceof THREE.Texture ? 'sampler2D' : 'vec3'} ${k};`).join('\n')
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vManP; varying vec3 vManN;\n${dichiara}`)
      .replace('#include <map_fragment>', `${senzaTrama ? '' : '#include <map_fragment>'}\n{ ${colore} }`)
  }
  mat.customProgramCacheKey = () => `tinta-${chiave}`
}

/** Vernice catarifrangente: di notte frecce, cordoli e scritte restano leggibili anche fuori dai fari. */
export function catarifrangente(mat: THREE.MeshStandardMaterial, u: UniformiEvento, forza = 0.5) {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uNotteV = u.uNotte
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uNotteV;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * uNotteV * ${forza.toFixed(2)};`)
  }
  mat.customProgramCacheKey = () => `vernice-${forza}`
  return mat
}

// ---------------------------------------------------------------- pezzi lungo la strada

/** Una striscia che segue la strada da s0 a s1, tra due distanze dall'asse (o in verticale, tra due quote). */
class Strisce {
  P: number[] = []; U: number[] = []; C: number[] = []; I: number[] = []
  constructor(private pista: Pista) {}
  aggiungi(s0: number, s1: number, d: (w: number) => [number, number], y: [number, number], colore?: (s: number) => THREE.Color, passo = 2) {
    const n = Math.max(1, Math.round((s1 - s0) / passo))
    // con i colori ogni pezzo ha i suoi vertici, così le bande sono nette
    for (let i = 0; i < n; i++) {
      const base = this.P.length / 3
      const c = colore?.(s0 + ((i + 0.5) / n) * (s1 - s0))
      for (const k of [i, i + 1]) {
        const s = s0 + (k / n) * (s1 - s0), a = this.pista.a(s), [d0, d1] = d(a.w)
        this.P.push(a.x - a.tz * d0, a.y + y[0], a.z + a.tx * d0, a.x - a.tz * d1, a.y + y[1], a.z + a.tx * d1)
        this.U.push(0, s, 1, s)
        if (c) this.C.push(c.r, c.g, c.b, c.r, c.g, c.b)
      }
      this.I.push(base, base + 1, base + 2, base + 1, base + 3, base + 2)
    }
  }
  geometria() {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3))
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.U, 2))
    if (this.C.length) g.setAttribute('color', new THREE.Float32BufferAttribute(this.C, 3))
    g.setIndex(this.I); g.computeVertexNormals()
    return g
  }
}

/** Un materiale che fa luce da sé: di giorno acceso il giusto, di notte pieno (oltre 1: lì lo prende il bloom). */
export interface Luminoso { mat: THREE.MeshStandardMaterial; giorno: number; notte: number }

export interface Allestimento { luminosi: Luminoso[]; torri: { x: number; y: number; z: number; tx: number; tz: number }[] }

export function allestisci(scena: THREE.Scene, pista: Pista, curve: Curva[], t: Tavolozza, u: UniformiEvento, leggera: boolean, pieghe: ReturnType<typeof uniformiPieghe>): Allestimento {
  const L = pista.lunghezza, luminosi: Luminoso[] = []
  const bianco = new THREE.Color('#f4f4f2')
  const porte = pista.dati.porte.map((o) => pista.sPorta(o))
  const F = pista.traguardo
  const forti = [...(pista.primo ? [6] : []), ...(pista.ultimo ? [F] : []), ...porte]
  const dentroCasa = (x: number, z: number) => pista.dati.edifici.some((e) => {
    let c = false
    for (let i = 0, j = e.p.length - 1; i < e.p.length; j = i++) {
      const a = e.p[i], b = e.p[j]
      if (a[1] > z !== b[1] > z && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0]) c = !c
    }
    return c
  })
  const fuori = (s: number, lato: number, oltre: number) => {
    const a = pista.a(s), d = (a.w / 2 + oltre) * lato
    return { x: a.x - a.tz * d, y: a.y + 0.14, z: a.z + a.tx * d, θ: Math.atan2(a.tz * lato, -a.tx * lato), a }
  }
  const metti = (g: THREE.BufferGeometry, m: THREE.Material, nome = '', ombra = false) => {
    const o = new THREE.Mesh(g, m); o.name = nome; o.castShadow = ombra; o.receiveShadow = true; scena.add(o); return o
  }

  // ---- cordoli dipinti: bande del colore dell'evento e bianche sui due lati di ogni curva stretta
  const cordoli = new Strisce(pista), led = new Strisce(pista), alone = new Strisce(pista)
  for (const c of curve) {
    const s0 = Math.max(9, c.s0 - 10), s1 = Math.min(F - 3, c.s1 + 10)
    const banda = (s: number) => (Math.floor(s / 1.5) % 2 ? bianco : t.evento)
    for (const l of [-1, 1]) {
      const bordo = (w: number, dentro: number, f: number): [number, number] => (l < 0 ? [-w / 2 - f, -w / 2 + dentro] : [w / 2 - dentro, w / 2 + f])
      cordoli.aggiungi(s0, s1, (w) => bordo(w, 0.42, 0), [0.032, 0.032], banda, 1.5)
      cordoli.aggiungi(s0, s1, (w) => (l < 0 ? [-w / 2 - 0.24, -w / 2] : [w / 2, w / 2 + 0.24]), [0.175, 0.175], banda, 1.5)
    }
    // LED in cima alla transenna esterna: scorrono nel verso della curva
    const e = -c.verso
    led.aggiungi(s0, s1, (w) => [e * (w / 2 + 0.2), e * (w / 2 + 0.2)], [1.02, 1.17])
    alone.aggiungi(s0, s1, (w) => (e < 0 ? [-w / 2, -w / 2 + 3] : [w / 2, w / 2 - 3]), [0.05, 0.05])
  }
  if (curve.length) {
    metti(cordoli.geometria(), catarifrangente(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), u, 0.18), 'cordoli')
    const vs = `varying vec2 vU; varying float vD; void main(){ vU = uv; vec4 mv = modelViewMatrix * vec4(position, 1.0); vD = -mv.z; gl_Position = projectionMatrix * mv; }`
    const colore = { value: t.evento }
    metti(led.geometria(), new THREE.ShaderMaterial({
      side: THREE.DoubleSide, uniforms: { ...u, ...pieghe, uColore: colore },
      vertexShader: `${glslPieghe} varying vec2 vU; varying float vD; void main(){ vU = uv; vec4 mv = modelViewMatrix * vec4(piega(position, 1.0), 1.0); vD = -mv.z; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `uniform vec3 uColore; uniform float uTempo, uNotte, uNebbia; varying vec2 vU; varying float vD;
        void main(){
          // punte che corrono in avanti lungo la striscia
          float k = fract((vU.y - abs(vU.x - 0.5) * 0.9) / 4.0 - uTempo * 1.4);
          float acceso = smoothstep(0.45, 0.6, k) * (1.0 - smoothstep(0.92, 1.0, k));
          vec3 c = uColore * mix(0.35, 0.5, uNotte) + (uColore * 1.2 + 0.12) * acceso * mix(0.9, 1.9, uNotte);
          gl_FragColor = vec4(c * exp(-pow(vD * uNebbia, 2.0)), 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }), 'led')
    const al = metti(alone.geometria(), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6,
      uniforms: { ...u, uColore: colore }, vertexShader: vs,
      fragmentShader: `uniform vec3 uColore; uniform float uTempo, uNotte, uBagnato, uNebbia; varying vec2 vU; varying float vD;
        void main(){
          float k = fract(vU.y / 4.0 - uTempo * 1.4);
          float a = pow(1.0 - vU.x, 2.0) * (0.16 + 0.3 * uBagnato) * (0.75 + 0.5 * smoothstep(0.3, 0.8, k)) * uNotte;
          gl_FragColor = vec4(uColore * a * exp(-pow(vD * uNebbia, 2.0)), 1.0);
        }`,
    }), 'alone-led')
    al.renderOrder = 4
  }

  // ---- scritte sull'asfalto: numero e nome della tappa alla partenza, metri ogni mezzo chilometro, arrivo
  const libero = (s0: number, s1: number) => s0 > 8 && s1 < F - 12 && !curve.some((c) => s1 > c.s0 - 36 && s0 < c.s1 + 4) && !porte.some((q) => Math.abs(q - (s0 + s1) / 2) < 10)
  // `lettera`: l'altezza vera di una maiuscola, in metri. Sulla strada si allunga di 2,3 volte, come le scritte stradali: dalla
  // macchina torna giusta. Se non ci sta in larghezza si rimpicciolisce tutta, non si schiaccia. Restituisce dove finisce
  const scritta = (testo: string, s0: number, lettera: number, col: string) => {
    const { trama, largo, alto } = T.scrittaAsfalto(testo, col), spazio = pista.a(s0 + 2).w * 0.74, q = Math.min(1, spazio / (largo * lettera)), W = largo * lettera * q, lungo = alto * lettera * q * 2.3
    const st = new Strisce(pista)
    st.aggiungi(s0, s0 + lungo, () => [-W / 2, W / 2], [0.03, 0.03], undefined, 1)
    const g = st.geometria(), uv = g.attributes.uv
    for (let i = 0; i < uv.count; i++) uv.setY(i, (uv.getY(i) - s0) / lungo)
    metti(g, catarifrangente(new THREE.MeshStandardMaterial({ map: trama, transparent: true, depthWrite: false, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), u, 0.2), 'scritta').renderOrder = 1
    return s0 + lungo
  }
  const num = pista.dati.sigla ?? (pista.dati.numero ? String(pista.dati.numero).padStart(2, '0') : '')
  if (pista.primo) {
    // chi arriva legge prima il nome e sopra il numero; i nomi lunghi di due parole vanno su due righe
    const nome = pista.dati.nome.toUpperCase(), fine = scritta(nome.length > 10 ? nome.replace(/ (?=\S+$)/, '\n') : nome, 36, 1.35, '#f4f4f2')
    if (num) scritta(num, fine + 1.1, 2.7, t.css)
  }
  if (!pista.dati.settore) for (let s = 500; s < F - 80; s += 500) for (const d of [0, 15, -15, 30, -30, 45]) if (libero(s + d, s + d + 6)) { scritta(`${s} M`, s + d, 1.1, '#f4f4f2'); break }

  // ---- torri faro: ai punti forti e all'esterno delle curve più chiuse
  const strette = [...curve].sort((a, b) => a.raggio - b.raggio)
  const torri: Allestimento['torri'] = [], mTorri: THREE.Matrix4[] = []
  const su = new THREE.Vector3(0, 1, 0), Q = new THREE.Quaternion(), uno = new THREE.Vector3(1, 1, 1)
  const torre = (s: number, lato: number) => {
    for (const l of [lato, -lato]) {
      const p = fuori(s, l, 1.6)
      if (dentroCasa(p.x, p.z) || pista.sullaStrada(p.x, p.z, 0.6) || torri.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < 22)) continue
      mTorri.push(new THREE.Matrix4().compose(new THREE.Vector3(p.x, p.y, p.z), Q.setFromAxisAngle(su, p.θ).clone(), uno))
      torri.push({ x: p.x, y: p.y + 8.6, z: p.z, tx: Math.sin(p.θ), tz: Math.cos(p.θ) })
      return
    }
  }
  forti.forEach((s, i) => { torre(Math.max(3, s - 5), i % 2 ? 1 : -1); torre(Math.min(L - 3, s + 16), i % 2 ? -1 : 1) })
  for (const c of strette.slice(0, 12)) torre(c.apice, -c.verso)
  const cil = (r: number, h: number, x: number, y: number, z: number) => new THREE.CylinderGeometry(r, r, h, 5).translate(x, y, z)
  const mastro = mergeGeometries([
    ...[[-0.16, -0.16], [0.16, -0.16], [0, 0.16]].map(([x, z]) => cil(0.035, 8.8, x, 4.4, z)),
    ...[1, 2.2, 3.4, 4.6, 5.8, 7].flatMap((y) => [cil(0.02, 0.5, 0, y, 0).rotateZ(0)]),
    new THREE.BoxGeometry(1.1, 0.35, 0.9).translate(0, 0.17, 0),
    new THREE.BoxGeometry(2.3, 1.15, 0.16).rotateX(0.55).translate(0, 8.75, 0.2),
  ].map((g) => g.toNonIndexed()))
  const fari = mergeGeometries([-0.78, -0.26, 0.26, 0.78].flatMap((x) => [-0.28, 0.28].map((y) => new THREE.CircleGeometry(0.21, 10).translate(x, y, 0.09).rotateX(0.55).translate(0, 8.75, 0.2).toNonIndexed())))
  const ripeti = (g: THREE.BufferGeometry, m: THREE.Material, mm: THREE.Matrix4[], nome: string, ombra = false) => {
    if (!mm.length) return null
    const im = new THREE.InstancedMesh(g, m, mm.length)
    mm.forEach((x, i) => im.setMatrixAt(i, x))
    im.name = nome; im.castShadow = ombra; scena.add(im); return im
  }
  ripeti(mastro, new THREE.MeshStandardMaterial({ color: '#9aa1aa', roughness: 0.45, metalness: 0.5 }), mTorri, 'torri', true)
  const mFari = new THREE.MeshStandardMaterial({ color: '#f2f6ff', emissive: '#eef4ff', emissiveIntensity: 1 })
  luminosi.push({ mat: mFari, giorno: 0.5, notte: leggera ? 1.6 : 6 })
  ripeti(fari, mFari, mTorri, 'torri-fari')

  // ---- bandiere a vela ai punti forti e all'uscita delle curve
  const vele: THREE.Matrix4[] = [], coloriVele: THREE.Color[] = []
  const vela = (s: number, lato: number, i: number) => {
    if (s < 4 || s > L - 3) return
    const p = fuori(s, lato, 1.05)
    if (dentroCasa(p.x, p.z) || pista.sullaStrada(p.x, p.z)) return
    vele.push(new THREE.Matrix4().compose(new THREE.Vector3(p.x, p.y, p.z), Q.setFromAxisAngle(su, Math.atan2(p.a.tx, p.a.tz)).clone(), uno))
    coloriVele.push(i % 2 ? bianco : t.evento)
  }
  for (const s of forti) if (s !== F) for (let k = 0; k < 4; k++) for (const l of [-1, 1]) { vela(s + 5 + k * 5, l, k); if (s > 30) vela(s - 6 - k * 5, l, k + 1) }
  for (const c of strette.slice(0, 14)) for (let k = 0; k < 3; k++) vela(c.s1 + 5 + k * 4, -c.verso, k)
  const sagoma = new THREE.Shape()
  sagoma.moveTo(0.04, 1.0); sagoma.lineTo(0.04, 3.9); sagoma.bezierCurveTo(0.1, 4.35, 0.5, 4.25, 0.62, 3.6); sagoma.bezierCurveTo(0.68, 2.9, 0.62, 2.0, 0.42, 1.0); sagoma.closePath()
  const gv = new THREE.ShapeGeometry(sagoma, 7), pv = gv.attributes.position
  for (let i = 0; i < pv.count; i++) gv.attributes.uv.setXY(i, pv.getX(i) / 0.68, (pv.getY(i) - 1) / 3.3)
  const teli = ripeti(gv, new THREE.MeshStandardMaterial({ map: T.vela(), roughness: 0.75, side: THREE.DoubleSide }), vele, 'bandierine', true)
  if (teli) coloriVele.forEach((c, i) => teli.setColorAt(i, c))
  ripeti(new THREE.CylinderGeometry(0.018, 0.035, 4.1, 5, 1, true).translate(0, 2.05, 0), new THREE.MeshStandardMaterial({ color: '#30353d', roughness: 0.5 }), vele, 'aste')

  // ---- fumogeni del colore del rione, fuori dalla strada e soffiati verso l'esterno: tutto nello shader
  const fuochi: { x: number; y: number; z: number; vx: number; vz: number }[] = []
  const fuoco = (s: number, lato: number) => { const p = fuori(s, lato, 1.5); fuochi.push({ x: p.x, y: p.y, z: p.z, vx: -Math.sin(p.θ), vz: -Math.cos(p.θ) }) }
  // niente fumo sul traguardo: lì si deve vedere la linea
  for (const s of forti) if (s !== F) { fuoco(s + 3, -1); fuoco(s + 3, 1) }
  for (const c of strette.slice(0, 8)) fuoco(c.apice, -c.verso)
  const perFuoco = leggera ? 7 : 14
  const g = new THREE.InstancedBufferGeometry(), piano = new THREE.PlaneGeometry(1, 1)
  g.index = piano.index; g.setAttribute('position', piano.attributes.position); g.setAttribute('uv', piano.attributes.uv)
  const A: number[] = [], B: number[] = []
  let seme = 17
  const caso = () => { seme = (seme * 1664525 + 1013904223) >>> 0; return seme / 4294967296 }
  for (const f of fuochi) for (let i = 0; i < perFuoco; i++) { A.push(f.x, f.y, f.z, (i + caso() * 0.6) / perFuoco); B.push(f.vx, f.vz, caso(), caso()) }
  g.setAttribute('aDove', new THREE.InstancedBufferAttribute(new Float32Array(A), 4))
  g.setAttribute('aVia', new THREE.InstancedBufferAttribute(new Float32Array(B), 4))
  g.instanceCount = fuochi.length * perFuoco
  const fumo = new THREE.Mesh(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { ...u, uColore: { value: t.evento } },
    vertexShader: `attribute vec4 aDove, aVia; uniform float uTempo; varying vec2 vU; varying float vT, vR, vD;
      void main(){
        float k = fract(aDove.w + uTempo * 0.13); vT = k; vR = aVia.z; vU = uv;
        vec3 c = aDove.xyz + vec3(aVia.x, 0.0, aVia.y) * (k * 3.2) + vec3(sin(uTempo * 0.7 + aVia.w * 20.0) * k, 0.4 + 5.2 * pow(k, 0.75), cos(uTempo * 0.6 + aVia.z * 20.0) * k);
        vec4 mv = viewMatrix * vec4(c, 1.0);
        float a = aVia.z * 6.28 + uTempo * (aVia.w - 0.5) * 0.6, d = 0.7 + 3.6 * pow(k, 0.7);
        mv.xy += mat2(cos(a), sin(a), -sin(a), cos(a)) * position.xy * d; vD = -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `uniform vec3 uColore; uniform float uNotte, uNebbia; varying vec2 vU; varying float vT, vR, vD;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float r(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+1.0), f.x), f.y); }
      void main(){
        vec2 q = vU - 0.5; float n = r(vU * 3.5 + vR * 30.0) * 0.65 + r(vU * 8.0 + vR * 50.0) * 0.35;
        float a = smoothstep(0.5, 0.12, length(q) + (n - 0.5) * 0.3) * smoothstep(0.0, 0.06, vT) * pow(1.0 - vT, 1.1) * 0.8;
        vec3 c = mix(uColore * 0.62, mix(uColore, vec3(1.0), 0.28), clamp(n * 0.8 + q.y * 0.9 + 0.2, 0.0, 1.0)) * mix(1.0, 0.5, uNotte);
        gl_FragColor = vec4(c, a * smoothstep(2.0, 7.0, vD) * exp(-pow(vD * uNebbia * 1.5, 2.0)));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }))
  fumo.frustumCulled = false; fumo.renderOrder = 8; fumo.name = 'fumogeni'
  scena.add(fumo)
  return { luminosi, torri }
}

// ---------------------------------------------------------------- archi e portali

/** Arco gonfiabile di partenza e arrivo: un tubo a spicchi del colore dell'evento, con la scritta davanti. */
export function arcoGonfiabile(mezzo: number, testo: string, sopra: string, t: Tavolozza): THREE.Group {
  const g = new THREE.Group(), alto = 6.1, rg = 1.5
  const pt: THREE.Vector3[] = []
  for (let y = 0; y < alto - rg; y += 0.6) pt.push(new THREE.Vector3(-mezzo, y, 0))
  for (let i = 0; i <= 5; i++) { const a = (i / 5) * Math.PI / 2; pt.push(new THREE.Vector3(-mezzo + rg - Math.cos(a) * rg, alto - rg + Math.sin(a) * rg, 0)) }
  const curva = new THREE.CatmullRomCurve3([...pt, ...[...pt].reverse().map((v) => new THREE.Vector3(-v.x, v.y, 0))], false, 'centripetal')
  const tubo = new THREE.TubeGeometry(curva, 54, 0.62, 12).toNonIndexed(), P = tubo.attributes.position, C = new Float32Array(P.count * 3)
  const uv = tubo.attributes.uv, bianco = new THREE.Color('#f4f4f2'), scuro = new THREE.Color('#1d2129')
  for (let i = 0; i < P.count; i += 6) {
    // spicchi inclinati: colore pieno sulle gambe, una banda bianca e una scura agli angoli
    let k = 0; for (let j = 0; j < 6; j++) k += uv.getX(i + j) / 6
    const m = Math.abs(k - 0.5) * 2, c = m > 0.93 ? scuro : m > 0.6 && m < 0.67 ? bianco : m > 0.53 && m < 0.6 ? scuro : t.evento
    for (let j = 0; j < 6; j++) C.set([c.r, c.g, c.b], (i + j) * 3)
  }
  tubo.setAttribute('color', new THREE.BufferAttribute(C, 3))
  const arco = new THREE.Mesh(tubo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42 }))
  arco.castShadow = arco.receiveShadow = true
  const largo = 2 * mezzo - 2.2
  const banda = new THREE.Mesh(new THREE.PlaneGeometry(largo, largo * 0.1875).rotateY(Math.PI).translate(0, alto, -0.66), luceTrama(T.striscione(testo, t.css, sopra)))
  g.add(arco, banda)
  return g
}

/** Portale dei luoghi: traliccio scuro con strisce luminose e un tabellone a LED col nome del posto. */
export function portaleLED(mezzo: number, testo: string, sopra: string, t: Tavolozza): { gruppo: THREE.Group; luci: THREE.MeshStandardMaterial[] } {
  const g = new THREE.Group(), largo = 2 * mezzo
  const tr = new THREE.Mesh(mergeGeometries([
    ...[-1, 1].flatMap((l) => [new THREE.BoxGeometry(0.42, 6.3, 0.42).translate(l * mezzo, 3.15, 0), new THREE.BoxGeometry(1.0, 0.3, 1.2).translate(l * (mezzo + 0.1), 0.15, 0)]),
    new THREE.BoxGeometry(largo + 0.42, 0.3, 0.42).translate(0, 6.3, 0),
    new THREE.BoxGeometry(largo - 0.5, (largo - 0.7) * 0.1875 + 0.16, 0.16).translate(0, 6.1 - (largo - 0.7) * 0.094, 0.02),
  ]), new THREE.MeshStandardMaterial({ color: '#23272f', roughness: 0.5, metalness: 0.3 }))
  tr.castShadow = true
  const mStrisce = new THREE.MeshStandardMaterial({ color: t.evento, emissive: t.evento, emissiveIntensity: 1 })
  const strisce = new THREE.Mesh(mergeGeometries([
    ...[-1, 1].map((l) => new THREE.BoxGeometry(0.12, 5.6, 0.05).translate(l * mezzo, 3.3, -0.22)),
    new THREE.BoxGeometry(largo, 0.1, 0.05).translate(0, 6.3, -0.22),
  ]), mStrisce)
  const mTab = luceTrama(T.striscione(testo, t.css, sopra))
  const tab = new THREE.Mesh(new THREE.PlaneGeometry(largo - 0.7, (largo - 0.7) * 0.1875).rotateY(Math.PI).translate(0, 6.1 - (largo - 0.7) * 0.094, -0.08), mTab)
  g.add(tr, strisce, tab)
  return { gruppo: g, luci: [mStrisce] }
}

/** Un pannello illuminato: la trama fa anche da luce, così la scritta si legge di notte. */
function luceTrama(map: THREE.Texture) {
  return new THREE.MeshStandardMaterial({ map, emissiveMap: map, emissive: '#ffffff', emissiveIntensity: 0.55, roughness: 0.6 })
}
