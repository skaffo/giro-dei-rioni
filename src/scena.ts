// La scena 3D di una tappa: cielo e sole, montagne vere, terreno, strada con transenne,
// case, alberi, lampioni, bandierine e le porte dei luoghi.

import * as THREE from 'three'
import { Sky } from 'three/examples/jsm/objects/Sky.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { creaArredo, lampioniVeri, type Oggetto } from './arredo'
import { segnaCurve, type Curva } from './curve'
import type { Pista } from './pista'
import { conDettaglio, type Territorio } from './territorio'
import * as T from './trame'

/** Facciate vere ritagliate dalle foto di Mapillary (scripts/facciate-mapillary.py). */
export interface Facciate {
  trama: THREE.Texture | null
  muri: { k: string; n: number; r: ([number, number, number, number] | null)[] }[]
  /** colori degli intonaci visti nelle foto: [x, z, '#rrggbb'] */
  colori: [number, number, string][]
}

export interface Qualità { ombre: number; alberi: number; pixel: number; nome: 'alta' | 'media' | 'bassa' }

// generatore pseudocasuale con seme: la scena è sempre uguale
function casuale(seme: number) {
  return () => { seme = (seme * 1664525 + 1013904223) >>> 0; return seme / 4294967296 }
}

const INTONACI = ['#e9c98f', '#f0dcc0', '#e6b48c', '#f3ead8', '#d9a07a', '#efe0a8', '#e8cfc4', '#cfd3c4', '#f1e6cf']

export class Scena {
  readonly scena = new THREE.Scene()
  readonly sole: THREE.DirectionalLight
  readonly dirSole = new THREE.Vector3()
  readonly porte: { gruppo: THREE.Group; s: number }[] = []
  /** curve strette segnate con frecce e cartelli (curve.ts) */
  readonly curve: Curva[]
  private segni: Segni
  readonly particelle: Particelle
  private cielo: Sky
  private panorama: THREE.Texture | null = null
  private onde: THREE.Texture | null = null

  constructor(readonly pista: Pista, renderer: THREE.WebGLRenderer, readonly q: Qualità, arredo: Oggetto[] = [], facciate: Facciate | null = null, panorama: THREE.Texture | null = null, readonly territorio: Territorio | null = null) {
    const sc = this.scena
    const colore = pista.dati.colore

    // ---- cielo e luce: fine pomeriggio, il sole da ovest sopra il lago
    const elev = THREE.MathUtils.degToRad(17), azim = THREE.MathUtils.degToRad(245)
    this.dirSole.setFromSphericalCoords(1, Math.PI / 2 - elev, azim)
    const cielo = new Sky()
    this.cielo = cielo
    cielo.scale.setScalar(60000)
    const u = cielo.material.uniforms
    u.turbidity.value = 5; u.rayleigh.value = 1.6; u.mieCoefficient.value = 0.004; u.mieDirectionalG.value = 0.82
    u.sunPosition.value.copy(this.dirSole)
    // cumuli di bel tempo disegnati dal cielo stesso, illuminati dal sole basso (non in qualità bassa)
    u.cloudCoverage.value = q.nome === 'bassa' ? 0 : 0.36
    u.cloudDensity.value = 0.55; u.cloudElevation.value = 0.55; u.cloudScale.value = 0.00016
    sc.add(cielo)

    // mappa d'ambiente dal cielo, per i riflessi sulla carrozzeria
    const pmrem = new THREE.PMREMGenerator(renderer)
    const scenaCielo = new THREE.Scene(); const c2 = new Sky(); c2.scale.setScalar(1000)
    Object.assign(c2.material.uniforms.sunPosition.value, this.dirSole)
    for (const k of ['turbidity', 'rayleigh', 'mieCoefficient', 'mieDirectionalG', 'cloudCoverage', 'cloudDensity', 'cloudElevation', 'cloudScale'] as const) c2.material.uniforms[k].value = u[k].value
    scenaCielo.add(c2)
    sc.environment = pmrem.fromScene(scenaCielo, 0, 0.1, 2000).texture
    if (panorama) {
      // la foto a 360° vera dell'arrivo: riflessi veri su auto e acqua
      panorama.mapping = THREE.EquirectangularReflectionMapping
      panorama.colorSpace = THREE.SRGBColorSpace
      sc.environment = pmrem.fromEquirectangular(panorama).texture
      sc.environmentIntensity = 0.7
      this.panorama = panorama
    }
    // il cielo disegnato ha il disco del sole molto più forte della foto vera: senza foto si abbassa,
    // altrimenti le tappe senza panoramica vengono slavate dalla luce
    sc.environmentIntensity = panorama ? 0.55 : 0.28

    // foschia sul lago: prospettiva aerea azzurrina, le montagne lontane sfumano nel cielo
    sc.fog = new THREE.FogExp2('#bfcbd3', 0.00015)

    const emi = new THREE.HemisphereLight('#cfe0f0', '#5a5040', 0.9)
    sc.add(emi)
    this.sole = new THREE.DirectionalLight('#ffe1b8', 3.2)
    this.sole.castShadow = q.ombre > 0
    if (q.ombre > 0) {
      this.sole.shadow.mapSize.set(q.ombre, q.ombre)
      const cam = this.sole.shadow.camera
      cam.left = cam.bottom = -55; cam.right = cam.top = 55; cam.near = 1; cam.far = 600
      this.sole.shadow.bias = -0.0004; this.sole.shadow.normalBias = 0.6
    }
    sc.add(this.sole, this.sole.target)

    this.montagne()
    this.terreno()
    this.strada(colore)
    this.curve = segnaCurve(sc, pista)
    this.altreStrade()
    this.case(facciate)
    this.alberi()
    this.lampioniEBandierine(colore, arredo)
    creaArredo(sc, pista, arredo)
    this.portali(colore)
    this.segni = new Segni(sc)
    this.particelle = new Particelle(sc)
  }

  /** Nel menu lo sfondo è la panoramica vera, un po' sfocata (si riconosce il posto, non le persone). */
  sfondoPanorama(acceso: boolean) {
    const su = acceso && !!this.panorama
    this.scena.background = su ? this.panorama : null
    this.scena.backgroundBlurriness = su ? 0.045 : 0
    this.cielo.visible = !su
  }

  /** Animazioni della scena: onde del lago, nuvole che passano piano. */
  aggiorna(dt: number) {
    if (this.onde) { this.onde.offset.x += dt * 0.012; this.onde.offset.y += dt * 0.007 }
    this.cielo.material.uniforms.time.value += dt
  }

  /** L'ombra segue l'auto. */
  seguiOmbra(x: number, y: number, z: number) {
    const d = this.dirSole
    this.sole.position.set(x + d.x * 300, y + d.y * 300, z + d.z * 300)
    this.sole.target.position.set(x, y, z)
  }

  segno(x: number, y: number, z: number, ruota: number, forza: number) { this.segni.aggiungi(x, y, z, ruota, forza) }
  staccaSegni() { this.segni.stacca() }
  /** Colore dei segni delle gomme (meteo.ts: chiari sulla neve). */
  coloreSegni(r: number, g: number, b: number) { this.segni.colore.setRGB(r, g, b) }

  // ---------------------------------------------------------------- montagne lontane e lago
  private montagne() {
    const L = this.pista.dati.lontano
    // in qualità leggera un punto sì e uno no (280 m invece di 140): da lontano non si vede, i triangoli scendono a un quarto
    const passo = this.q.nome === 'bassa' ? 2 : 1
    const n = L.n, mm = Math.floor((n - 1) / passo) + 1
    const lato0 = (mm - 1) * passo * L.cella
    const geo = new THREE.PlaneGeometry(lato0, lato0, mm - 1, mm - 1)
    geo.rotateX(-Math.PI / 2)
    geo.translate(L.x0 + lato0 / 2, 0, L.z0 + lato0 / 2)
    const pos = geo.attributes.position as THREE.BufferAttribute
    const col = new Float32Array(pos.count * 3)
    const c = new THREE.Color()
    const r = casuale(7)
    // PlaneGeometry ruotata: le righe vanno da z0 a z1 come la griglia
    const quota = (i: number) => L.h[Math.floor(i / mm) * passo * n + (i % mm) * passo]
    for (let i = 0; i < pos.count; i++) pos.setY(i, quota(i))
    if (passo > 1) {
      // la foto del satellite copre tutta la griglia: le uv restano quelle della griglia piena
      const uv = geo.attributes.uv as THREE.BufferAttribute
      const k = ((mm - 1) * passo) / (n - 1)
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * k, 1 - (1 - uv.getY(i)) * k)
    }
    geo.computeVertexNormals()
    const nor = geo.attributes.normal as THREE.BufferAttribute
    for (let i = 0; i < pos.count; i++) {
      const h = quota(i), ripido = 1 - nor.getY(i)
      if (h < 205) c.set('#3f5a4e')
      else if (h < 1250) c.set('#3e5532').lerp(new THREE.Color('#556b3a'), r() * 0.5)
      else if (h < 1650) c.set('#6d7350')
      else if (h < 2050) c.set('#8a877b')
      else c.set('#b4b0a6')
      if (ripido > 0.22) c.lerp(new THREE.Color('#8a8377'), Math.min(1, (ripido - 0.22) * 2.5))
      col.set([c.r, c.g, c.b], i * 3)
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3))
    // i colori veri dal satellite (Sentinel-2), se ci sono; altrimenti quelli per quota e pendenza
    const foto = this.territorio?.lontano
    const m = new THREE.Mesh(geo, foto
      ? new THREE.MeshStandardMaterial({ map: foto, roughness: 0.95 })
      : new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }))
    m.receiveShadow = false
    m.name = 'montagne' // i nomi servono a meteo.ts
    this.scena.add(m)

    // il lago e l'Adda (dove il terreno scende sotto la quota dell'acqua): verde-blu del Lario, onde che
    // si muovono, riflessi del cielo vero e luccichii del sole; nessun rendering in più per i riflessi
    const lato = (n - 1) * L.cella
    const onde = this.territorio?.onde ?? null
    if (onde) {
      onde.wrapS = onde.wrapT = THREE.RepeatWrapping
      onde.repeat.set(lato / 22, lato / 22)
      this.onde = onde
    }
    const acquaMat = new THREE.MeshStandardMaterial({
      color: '#1d4048', roughness: onde ? 0.06 : 0.1, metalness: 0, envMapIntensity: 1.7,
      normalMap: onde, normalScale: new THREE.Vector2(0.32, 0.32),
    })
    const acqua = new THREE.Mesh(new THREE.PlaneGeometry(lato, lato).rotateX(-Math.PI / 2), acquaMat)
    acqua.position.set(L.x0 + lato / 2, this.pista.dati.acqua ?? 198.5, L.z0 + lato / 2)
    acqua.receiveShadow = this.q.ombre > 0
    acqua.name = 'acqua'
    this.scena.add(acqua)
  }

  // ---------------------------------------------------------------- terreno vicino
  private terreno() {
    const T0 = this.pista.dati.terreno
    const geo = new THREE.PlaneGeometry((T0.nx - 1) * T0.cella, (T0.nz - 1) * T0.cella, T0.nx - 1, T0.nz - 1)
    geo.rotateX(-Math.PI / 2)
    geo.translate(T0.x0 + ((T0.nx - 1) * T0.cella) / 2, 0, T0.z0 + ((T0.nz - 1) * T0.cella) / 2)
    const pos = geo.attributes.position as THREE.BufferAttribute
    for (let i = 0; i < pos.count; i++) pos.setY(i, T0.h[i])
    geo.computeVertexNormals()
    const nor = geo.attributes.normal as THREE.BufferAttribute
    const col = new Float32Array(pos.count * 3)
    const uv = geo.attributes.uv as THREE.BufferAttribute
    const c = new THREE.Color(), roccia = new THREE.Color('#8c8478'), prato = new THREE.Color('#5f7d3a'), bosco = new THREE.Color('#44602e')
    const r = casuale(3)
    for (let i = 0; i < pos.count; i++) {
      const ripido = 1 - nor.getY(i)
      c.copy(prato).lerp(bosco, 0.3 + 0.4 * r())
      if (ripido > 0.25) c.lerp(roccia, Math.min(1, (ripido - 0.25) * 2.5))
      col.set([c.r, c.g, c.b], i * 3)
      uv.setXY(i, pos.getX(i) / 24, pos.getZ(i) / 24)
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3))
    const foto = this.territorio?.vicino
    let mat: THREE.MeshStandardMaterial
    if (foto) {
      // la foto del satellite ricopre la griglia (uv 0…1 come la PlaneGeometry), l'erba disegnata dà la grana
      const uv0 = new THREE.PlaneGeometry(1, 1, T0.nx - 1, T0.nz - 1).attributes.uv
      geo.setAttribute('uv', uv0)
      mat = new THREE.MeshStandardMaterial({ map: foto, roughness: 1 })
      conDettaglio(mat, T.prato(), 7, 0.75)
    } else mat = new THREE.MeshStandardMaterial({ vertexColors: true, map: T.prato(), roughness: 1 })
    const m = new THREE.Mesh(geo, mat)
    m.receiveShadow = true
    m.name = 'terreno'
    this.scena.add(m)
  }

  // ---------------------------------------------------------------- strada, cordoli, transenne
  private strada(colore: string) {
    const p = this.pista, n = p.n
    const fondo = p.dati.fondo ?? []
    const diPietra = (s: number) => fondo.some(([a, b]) => s >= a && s <= b)
    // la carreggiata in due pezzi: asfalto (con le righe) e pietra; uv in metri (di lato, lungo)
    const carreggiata = { asfalto: { P: [] as number[], U: [] as number[], L: [] as number[], I: [] as number[] }, pietra: { P: [] as number[], U: [] as number[], L: [] as number[], I: [] as number[] } }
    const marc: number[] = [], muv: number[] = [], midx: number[] = []
    const tr: number[] = [], tuv: number[] = [], tidx: number[] = []
    for (let i = 0; i < n; i++) {
      const nx = -p.TZ[i], nz = p.TX[i], w = p.W[i] / 2, x = p.X[i], y = p.Y[i], z = p.Z[i], s = p.S[i]
      // un tratto va nel pezzo di pietra se lo è uno dei suoi due estremi
      for (const [k, c] of Object.entries(carreggiata)) {
        const pietra = k === 'pietra'
        const base = c.P.length / 3
        c.P.push(x - nx * w, y + 0.02, z - nz * w, x + nx * w, y + 0.02, z + nz * w)
        c.U.push(-w, s, w, s); c.L.push(2 * w, 2 * w)
        if (i < n - 1 && (diPietra(s) || diPietra(p.S[i + 1])) === pietra) c.I.push(base, base + 1, base + 2, base + 1, base + 3, base + 2)
      }
      // marciapiede: bordo verticale (cordolo), piano, scarpata verso il terreno (per lato)
      for (const lato of [-1, 1]) {
        const a = w, b = w + 1.1
        const X = (d: number) => x + nx * d * lato, Z = (d: number) => z + nz * d * lato
        marc.push(X(a), y + 0.02, Z(a), X(a), y + 0.16, Z(a), X(b), y + 0.16, Z(b), X(b + 0.3), y - 0.8, Z(b + 0.3))
        muv.push(0, s / 2, 0.1, s / 2, 1, s / 2, 1.2, s / 2)
        // transenna a 25 cm dal bordo
        const d = w + 0.25
        tr.push(X(d), y + 0.16, Z(d), X(d), y + 1.1, Z(d))
        tuv.push((-lato * s) / 16, 0, (-lato * s) / 16, 1) // a destra al contrario, così le scritte si leggono
      }
      if (i < n - 1) {
        for (let lato = 0; lato < 2; lato++) {
          const b = i * 8 + lato * 4, c = b + 8
          const f = (q: number[]) => midx.push(...(lato === 0 ? q : [q[0], q[2], q[1]]))
          f([b, b + 1, c]); f([b + 1, c + 1, c])
          f([b + 1, b + 2, c + 1]); f([b + 2, c + 2, c + 1])
          f([b + 2, b + 3, c + 2]); f([b + 3, c + 3, c + 2])
          const t = i * 4 + lato * 2, t2 = t + 4
          tidx.push(t, t2, t + 1, t + 1, t2, t2 + 1)
        }
      }
    }
    const geo = (P: number[], U: number[], I: number[]) => {
      const g = new THREE.BufferGeometry()
      g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3))
      g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2))
      g.setIndex(I); g.computeVertexNormals(); return g
    }
    // asfalto: trama a 4 m con rilievo, righe disegnate dallo shader secondo la larghezza vera
    const A = T.asfaltoVero()
    for (const t of [A.colore, A.normali]) t.repeat.set(0.25, 0.25)
    const asfalto = new THREE.MeshStandardMaterial({ map: A.colore, normalMap: A.normali, normalScale: new THREE.Vector2(0.6, 0.6), roughness: 0.86 })
    asfalto.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nattribute float larg;\nvarying vec2 vStrada;\nvarying float vLarg;')
        .replace('#include <uv_vertex>', '#include <uv_vertex>\nvStrada = uv; vLarg = larg;')
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec2 vStrada;\nvarying float vLarg;')
        .replace('#include <map_fragment>', `#include <map_fragment>
        {
          float d = abs(vStrada.x), s = vStrada.y, W = vLarg;
          float aa = fwidth(d) * 1.2 + 0.004;
          // righe di bordo a 30 cm dal cordolo (strade da più di 4,2 m), mezzeria tratteggiata da 5,6 m in su
          float bordo = step(4.2, W) * (1.0 - smoothstep(0.06 - aa, 0.06 + aa, abs(d - (W * 0.5 - 0.3))));
          float tratto = step(fract(s / 7.5), 0.4);
          float mezzo = step(5.6, W) * tratto * (1.0 - smoothstep(0.06 - aa, 0.06 + aa, d));
          // consumate dove passano le ruote, a chiazze
          float usura = 0.65 + 0.35 * diffuseColor.r * 2.2;
          float riga = clamp((bordo + mezzo) * usura, 0.0, 1.0);
          // sporco e polvere lungo il cordolo, asfalto più lucido nelle carreggiate
          float lungoBordo = smoothstep(W * 0.5 - 0.55, W * 0.5, d);
          float ruote = exp(-pow((d - W * 0.25) / 0.45, 2.0));
          // rattoppi e asfalto rifatto: la stessa trama letta 30 volte più grande (sfocata) fa chiazze di decine di metri
          // rattoppi rettangolari di asfalto più nuovo (celle di 1,6 × 5 m scelte a caso) e toni che cambiano piano
          vec2 cel = floor(vec2(vStrada.x / 1.6, vStrada.y / 5.0));
          float h = fract(sin(dot(cel, vec2(12.9898, 78.233))) * 43758.5453);
          float tono = 1.0 + 0.06 * sin(s * 0.043) * sin(vStrada.x * 0.6 + s * 0.011);
          diffuseColor.rgb *= (1.0 - 0.22 * lungoBordo) * (1.0 - 0.07 * ruote) * tono * (h > 0.94 ? 0.8 : h < 0.04 ? 1.1 : 1.0);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.78, 0.77, 0.72), riga * 0.92);
        }`)
    }
    const asf = carreggiata.asfalto
    const ga = geo(asf.P, asf.U, asf.I); ga.setAttribute('larg', new THREE.Float32BufferAttribute(asf.L, 1))
    const strada = new THREE.Mesh(ga, asfalto)
    strada.receiveShadow = true
    strada.name = 'asfalto'
    this.scena.add(strada)
    const pi = carreggiata.pietra
    if (pi.I.length) {
      const Pf = T.porfido()
      for (const t of [Pf.colore, Pf.normali]) t.repeat.set(1, 1)
      const m = new THREE.Mesh(geo(pi.P, pi.U, pi.I), new THREE.MeshStandardMaterial({ map: Pf.colore, normalMap: Pf.normali, normalScale: new THREE.Vector2(0.9, 0.9), roughness: 0.78 }))
      m.receiveShadow = true
      m.name = 'pietra'
      this.scena.add(m)
    }
    const marciapiede = new THREE.Mesh(geo(marc, muv, midx), new THREE.MeshStandardMaterial({ map: T.marciapiede(), roughness: 0.9, side: THREE.DoubleSide }))
    marciapiede.receiveShadow = true
    marciapiede.name = 'marciapiede'
    const teli = new THREE.Mesh(geo(tr, tuv, tidx), new THREE.MeshStandardMaterial({ map: T.transenna(colore, p.dati.nome), roughness: 0.75, side: THREE.DoubleSide }))
    teli.castShadow = true; teli.receiveShadow = true
    this.scena.add(marciapiede, teli)

    // righe a scacchi di partenza e d'arrivo
    for (const s of [6, p.lunghezza - 12]) {
      const a = p.a(s)
      const m = new THREE.Mesh(new THREE.PlaneGeometry(a.w, 1.6).rotateX(-Math.PI / 2),
        new THREE.MeshStandardMaterial({ map: T.scacchi(), roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -4 }))
      ;(m.material.map as THREE.Texture).repeat.set(a.w / 8, 0.4)
      m.position.set(a.x, a.y + 0.04, a.z); m.rotation.y = Math.atan2(a.tx, a.tz)
      m.receiveShadow = true
      this.scena.add(m)
    }
  }

  private altreStrade() {
    const p = this.pista
    const geos: THREE.BufferGeometry[] = []
    for (const st of p.dati.strade) {
      // via i pezzi che stanno dentro la strada della tappa (si vedrebbero affiorare): la via si spezza in tratti
      const tratti: [number, number][][] = [[]]
      for (const [x, z] of st.p) {
        const q = p.trova(x, z)
        const dentro = Math.abs(q.d) < q.larghezza / 2 + 1.5 && q.s > 0.5 && q.s < p.lunghezza - 0.5
        if (dentro) { if (tratti[tratti.length - 1].length) tratti.push([]) } else tratti[tratti.length - 1].push([x, z])
      }
      for (const pts of tratti) {
        if (pts.length < 2) continue
        const P: number[] = [], I: number[] = []
        for (let i = 0; i < pts.length; i++) {
          const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)]
          const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1
          const nx = -dz / l, nz = dx / l, w = st.w / 2
          for (const sgn of [-1, 1]) {
            const x = pts[i][0] + nx * w * sgn, z = pts[i][1] + nz * w * sgn
            P.push(x, p.quotaTerreno(x, z) + 0.12, z)
          }
          if (i < pts.length - 1) { const k = i * 2; I.push(k, k + 2, k + 1, k + 1, k + 2, k + 3) }
        }
        const g = new THREE.BufferGeometry()
        g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I)
        geos.push(g)
      }
    }
    if (!geos.length) return
    const g = mergeGeometries(geos); g.computeVertexNormals()
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: '#6a6966', roughness: 0.95, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1 }))
    m.receiveShadow = true
    m.name = 'altreStrade'
    this.scena.add(m)
  }

  // ---------------------------------------------------------------- case
  private case(facciate: Facciate | null) {
    const r = casuale(11)
    const muri: THREE.BufferGeometry[] = [], tetti: THREE.BufferGeometry[] = []
    const c = new THREE.Color()
    const vere = new Map((facciate?.trama ? facciate.muri : []).map((m) => [m.k, m]))
    // il colore dell'intonaco: quello visto nelle foto più vicine, se ce ne sono entro 45 m
    const colori = facciate?.colori ?? []
    const coloreVero = (x: number, z: number) => {
      let best = 45 * 45, col: string | null = null
      for (const [cx, cz, h] of colori) { const d = (cx - x) ** 2 + (cz - z) ** 2; if (d < best) { best = d; col = h } }
      return col
    }
    const FP: number[] = [], FU: number[] = [] // i muri con la facciata vera
    for (const e of this.pista.dati.edifici) {
      let pts = e.p
      // senso antiorario visto dall'alto (in x, z): serve per le normali verso l'esterno
      let area = 0
      for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; area += a[0] * b[1] - b[0] * a[1] }
      if (area > 0) pts = [...pts].reverse()
      const top = e.b + e.h
      c.set(INTONACI[Math.floor(r() * INTONACI.length)]).multiplyScalar(0.9 + r() * 0.15)
      {
        let qx = 0, qz = 0
        for (const q of pts) { qx += q[0]; qz += q[1] }
        const vero = coloreVero(qx / pts.length, qz / pts.length)
        if (vero) c.set(vero).multiplyScalar(0.95 + r() * 0.1)
      }
      const P: number[] = [], U: number[] = [], C: number[] = []
      let per = 0
      const fondo = e.b - 3 // le case affondano un po' nel pendio
      let mx = 0, mz = 0
      for (const q of pts) { mx += q[0]; mz += q[1] }
      mx /= pts.length; mz /= pts.length
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i], b = pts[(i + 1) % pts.length]
        const l = Math.hypot(b[0] - a[0], b[1] - a[1])
        const vera = vere.get([`${a[0].toFixed(1)},${a[1].toFixed(1)}`, `${b[0].toFixed(1)},${b[1].toFixed(1)}`].sort().join('|'))
        if (vera && l > 0) {
          // come nello script: normale verso fuori, pezzi numerati da sinistra guardando il muro
          const tx = (b[0] - a[0]) / l, tz = (b[1] - a[1]) / l
          let nx = tz, nz = -tx
          if (nx * ((a[0] + b[0]) / 2 - mx) + nz * ((a[1] + b[1]) / 2 - mz) < 0) { nx = -nx; nz = -nz }
          const aSinistra = nz * a[0] - nx * a[1] < nz * b[0] - nx * b[1]
          for (let j = 0; j < vera.n; j++) {
            const t0 = j / vera.n, t1 = (j + 1) / vera.n
            const A = [a[0] + (b[0] - a[0]) * t0, a[1] + (b[1] - a[1]) * t0]
            const B = [a[0] + (b[0] - a[0]) * t1, a[1] + (b[1] - a[1]) * t1]
            const rr = vera.r[aSinistra ? j : vera.n - 1 - j]
            const quad = (arr: number[]) => arr.push(A[0], fondo, A[1], B[0], fondo, B[1], B[0], top, B[1], A[0], fondo, A[1], B[0], top, B[1], A[0], top, A[1])
            if (rr) {
              quad(FP)
              const uA = aSinistra ? rr[0] : rr[2], uB = aSinistra ? rr[2] : rr[0]
              const vb = 1 - rr[3], vt = 1 - rr[1]
              FU.push(uA, vb, uB, vb, uB, vt, uA, vb, uB, vt, uA, vt)
            } else {
              quad(P)
              const lp = l / vera.n
              U.push(per / 3.3, (fondo - e.b) / 3.1, (per + lp) / 3.3, (fondo - e.b) / 3.1, (per + lp) / 3.3, e.h / 3.1,
                per / 3.3, (fondo - e.b) / 3.1, (per + lp) / 3.3, e.h / 3.1, per / 3.3, e.h / 3.1)
              for (let k = 0; k < 6; k++) C.push(c.r, c.g, c.b)
              per += lp
            }
          }
          continue
        }
        const u0 = per / 3.3, u1 = (per + l) / 3.3
        const v0 = (fondo - e.b) / 3.1, v1 = e.h / 3.1
        P.push(a[0], fondo, a[1], b[0], fondo, b[1], b[0], top, b[1], a[0], fondo, a[1], b[0], top, b[1], a[0], top, a[1])
        U.push(u0, v0, u1, v0, u1, v1, u0, v0, u1, v1, u0, v1)
        for (let k = 0; k < 6; k++) C.push(c.r, c.g, c.b)
        per += l
      }
      const g = new THREE.BufferGeometry()
      g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3))
      g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2))
      g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3))
      g.computeVertexNormals()
      muri.push(g)

      // tetto a padiglione verso il centro, con un po' di sporgenza
      let cx = 0, cz = 0
      for (const q of pts) { cx += q[0]; cz += q[1] }
      cx /= pts.length; cz /= pts.length
      const raggio = Math.sqrt(Math.abs(area) / 2)
      const piatto = e.f === 'flat' || raggio > 22
      const colmo = piatto ? 0.3 : Math.min(3.2, raggio * 0.45)
      const TP: number[] = [], TU: number[] = []
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i], b = pts[(i + 1) % pts.length]
        const sp = (q: number[]) => [q[0] + (q[0] - cx) * 0.06, q[1] + (q[1] - cz) * 0.06]
        const A = sp(a), B = sp(b)
        TP.push(A[0], top, A[1], B[0], top, B[1], cx, top + colmo, cz)
        TU.push(A[0] / 4, A[1] / 4, B[0] / 4, B[1] / 4, cx / 4, cz / 4)
      }
      const t = new THREE.BufferGeometry()
      t.setAttribute('position', new THREE.Float32BufferAttribute(TP, 3))
      t.setAttribute('uv', new THREE.Float32BufferAttribute(TU, 2))
      t.computeVertexNormals()
      tetti.push(t)
    }
    if (FP.length && facciate?.trama) {
      const g = new THREE.BufferGeometry()
      g.setAttribute('position', new THREE.Float32BufferAttribute(FP, 3))
      g.setAttribute('uv', new THREE.Float32BufferAttribute(FU, 2))
      g.computeVertexNormals()
      const t = facciate.trama
      t.colorSpace = THREE.SRGBColorSpace
      t.anisotropy = 8
      t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping
      const vm = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: t, roughness: 0.95 }))
      vm.castShadow = vm.receiveShadow = true
      vm.name = 'facciate'
      this.scena.add(vm)
    }
    if (!muri.length) return
    const mm = new THREE.Mesh(mergeGeometries(muri), new THREE.MeshStandardMaterial({ map: T.facciata(), vertexColors: true, roughness: 0.92 }))
    const mt = new THREE.Mesh(mergeGeometries(tetti), new THREE.MeshStandardMaterial({ map: T.coppi(), roughness: 0.85, side: THREE.DoubleSide }))
    mm.castShadow = mm.receiveShadow = true
    mt.castShadow = mt.receiveShadow = true
    mm.name = 'muri'; mt.name = 'tetti'
    this.scena.add(mm, mt)
  }

  // ---------------------------------------------------------------- alberi
  private alberi() {
    const p = this.pista, T0 = p.dati.terreno, r = casuale(5)
    // dove ci sono case non si piantano alberi: griglia a 4 m
    const occ = new Set<number>()
    const key = (x: number, z: number) => Math.floor(x / 4) * 100003 + Math.floor(z / 4)
    for (const e of p.dati.edifici) {
      let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity
      for (const q of e.p) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); z0 = Math.min(z0, q[1]); z1 = Math.max(z1, q[1]) }
      for (let x = x0 - 2; x <= x1 + 2; x += 4) for (let z = z0 - 2; z <= z1 + 2; z += 4) occ.add(key(x, z))
    }
    const posti: [number, number, number, number][] = []
    const W = (T0.nx - 1) * T0.cella, H = (T0.nz - 1) * T0.cella
    let tentativi = 0
    while (posti.length < this.q.alberi && tentativi++ < this.q.alberi * 8) {
      const x = T0.x0 + r() * W, z = T0.z0 + r() * H
      if (occ.has(key(x, z))) continue
      const pos = p.trova(x, z)
      if (Math.abs(pos.d) < pos.larghezza / 2 + 4 && pos.s > 0 && pos.s < p.lunghezza) continue
      // anche lontano dalle altre strade, in modo approssimato: meno alberi vicino al centro abitato
      const y = p.quotaTerreno(x, z)
      if (y < (p.dati.acqua ?? -1e9) + 0.3) continue // niente alberi nel lago
      posti.push([x, y, z, 0.7 + r() * 0.7])
    }
    // chiome a ciuffi: sfere spigolose deformate col rumore, più scure sotto e dentro (ombra della chioma)
    const ciuffo = (r: number, x: number, y: number, z: number, dett: number, seme: number) => {
      const g = new THREE.IcosahedronGeometry(r, dett)
      const P = g.attributes.position, rr = casuale(seme)
      const spinta = new Map<string, number>() // stessi vertici, stessa spinta (niente buchi)
      for (let i = 0; i < P.count; i++) {
        const k = `${P.getX(i).toFixed(3)},${P.getY(i).toFixed(3)},${P.getZ(i).toFixed(3)}`
        let f = spinta.get(k)
        if (f === undefined) { f = 0.82 + rr() * 0.36; spinta.set(k, f) }
        P.setXYZ(i, P.getX(i) * f + x, P.getY(i) * f * 0.92 + y, P.getZ(i) * f + z)
      }
      return g // l'icosaedro di three è già senza indici
    }
    const conifera = mergeGeometries([
      new THREE.CylinderGeometry(0.12, 0.2, 2.2, 5, 1, true).translate(0, 1.1, 0).toNonIndexed(),
      ...[0, 1, 2, 3].map((i) => new THREE.ConeGeometry(1.9 - i * 0.38, 2.6, 9, 1, true).translate(0, 2.4 + i * 1.35, 0).toNonIndexed()),
    ])
    const latifoglia = mergeGeometries([
      new THREE.CylinderGeometry(0.16, 0.26, 2.8, 5, 1, true).translate(0, 1.4, 0).toNonIndexed(),
      // in qualità alta una chioma più fitta di facce, altrove più leggera
      ciuffo(1.9, 0, 4.4, 0, this.q.nome === 'alta' ? 1 : 0, 1),
      ciuffo(1.35, 1.1, 3.9, 0.5, 0, 2),
      ciuffo(1.25, -0.9, 4.1, -0.6, 0, 3),
      ...(this.q.nome === 'alta' ? [ciuffo(1.1, 0.2, 5.6, -0.3, 0, 4)] : []),
    ])
    // colore per vertice: tronco scuro, chioma più chiara in alto e fuori, scura sotto
    for (const g of [conifera, latifoglia]) {
      const P = g.attributes.position, C = new Float32Array(P.count * 3)
      for (let i = 0; i < P.count; i++) {
        const y = P.getY(i)
        if (y < 2.0 && Math.hypot(P.getX(i), P.getZ(i)) < 0.3) { C.set([0.33, 0.24, 0.17], i * 3); continue }
        const luce = THREE.MathUtils.clamp(0.55 + (y - 3) * 0.12 + Math.hypot(P.getX(i), P.getZ(i)) * 0.12, 0.45, 1.15)
        C.set([luce, luce, luce * 0.95], i * 3)
      }
      g.setAttribute('color', new THREE.BufferAttribute(C, 3))
      g.computeVertexNormals()
    }
    const tipi = [
      { g: conifera, n: posti.filter((_, i) => i % 3 === 0) },
      { g: latifoglia, n: posti.filter((_, i) => i % 3 !== 0) },
    ]
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), v = new THREE.Vector3()
    const col = new THREE.Color()
    for (const t of tipi) {
      const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, flatShading: t.g === latifoglia, side: t.g === conifera ? THREE.DoubleSide : THREE.FrontSide })
      const im = new THREE.InstancedMesh(t.g, mat, t.n.length)
      t.n.forEach(([x, y, z, k], i) => {
        q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), r() * 6.28)
        m4.compose(v.set(x, y - 0.2, z), q, s.set(k, k * (0.85 + r() * 0.4), k))
        im.setMatrixAt(i, m4)
        im.setColorAt(i, col.set(t.g === conifera ? '#2c4a30' : '#4d6b2c').offsetHSL((r() - 0.5) * 0.05, 0, (r() - 0.5) * 0.12))
      })
      im.castShadow = true; im.receiveShadow = true
      im.name = 'alberi'
      this.scena.add(im)
    }
  }

  // ---------------------------------------------------------------- lampioni e bandierine
  private lampioniEBandierine(colore: string, arredo: Oggetto[]) {
    const p = this.pista
    const lampioni: THREE.Matrix4[] = []
    const lati: number[] = []
    const essi: number[] = []
    // i lampioni veri, se Mapillary li conosce; altrimenti uno ogni 34 m, alternati
    const veri = lampioniVeri(p, arredo)
    for (const l of veri ?? []) {
      lampioni.push(new THREE.Matrix4().compose(new THREE.Vector3(l.x, l.y, l.z),
        new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), l.θ), new THREE.Vector3(1, 1, 1)))
      lati.push(l.lato); essi.push(l.s)
    }
    // dove Mapillary non ne ha visti (strade poco fotografate) si riempie, uno ogni 34 m
    const buchi = (s: number) => !veri || !veri.some((l) => Math.abs(l.s - s) < 30)
    let lato = 1
    for (let s = 20; s < p.lunghezza - 10; s += 34) {
      if (!buchi(s)) { lato = -lato; continue }
      const a = p.a(s)
      const nx = -a.tz * lato, nz = a.tx * lato
      const x = a.x + nx * (a.w / 2 + 0.75), z = a.z + nz * (a.w / 2 + 0.75)
      const m = new THREE.Matrix4().compose(new THREE.Vector3(x, a.y + 0.16, z),
        new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.atan2(-nx, -nz)), new THREE.Vector3(1, 1, 1))
      lampioni.push(m); lati.push(lato); essi.push(s)
      lato = -lato
    }
    // in ordine lungo la strada, per appendere le bandierine tra lampioni vicini
    const ordine = essi.map((_, i) => i).sort((a, b) => essi[a] - essi[b])
    const palo = mergeGeometries([
      new THREE.CylinderGeometry(0.07, 0.11, 5.2, 6).translate(0, 2.6, 0),
      new THREE.CylinderGeometry(0.04, 0.04, 1.3, 5).rotateX(Math.PI / 2).translate(0, 5.05, 0.6),
      new THREE.ConeGeometry(0.28, 0.32, 8, 1, true).translate(0, 4.85, 1.2),
    ].map((g) => g.toNonIndexed()))
    const pali = new THREE.InstancedMesh(palo, new THREE.MeshStandardMaterial({ color: '#2d3330', roughness: 0.6, metalness: 0.5, side: THREE.DoubleSide }), lampioni.length)
    const lampade = new THREE.InstancedMesh(new THREE.SphereGeometry(0.13, 10, 6).translate(0, 4.72, 1.2),
      new THREE.MeshStandardMaterial({ color: '#fff3d0', emissive: '#ffd890', emissiveIntensity: 1.6 }), lampioni.length)
    lampioni.forEach((m, i) => { pali.setMatrixAt(i, m); lampade.setMatrixAt(i, m) })
    pali.castShadow = true
    lampade.name = 'lampade'
    this.scena.add(pali, lampade)

    // fili di bandierine attraverso la strada, ogni 3 lampioni
    const colori = [colore, '#f3ead6', '#2f6d8a', '#e3b23c']
    const bandiera = new THREE.BufferGeometry()
    bandiera.setAttribute('position', new THREE.Float32BufferAttribute([-0.22, 0, 0, 0.22, 0, 0, 0, -0.5, 0], 3))
    bandiera.computeVertexNormals()
    const tutte: { m: THREE.Matrix4; c: string }[] = []
    const fili: THREE.Vector3[][] = []
    let ultimo = -99
    for (let j = 0; j + 1 < ordine.length; j++) {
      const k = ordine[j], k2 = ordine[j + 1]
      const a = new THREE.Vector3().setFromMatrixPosition(lampioni[k])
      const b = new THREE.Vector3().setFromMatrixPosition(lampioni[k2])
      // un filo tra due lampioni vicini ai lati opposti della strada, ogni 90 m circa
      if (lati[k] === lati[k2] || a.distanceTo(b) > 40 || essi[k] - ultimo < 90) continue
      ultimo = essi[k]
      a.y += 5.5; b.y += 5.5
      const pts: THREE.Vector3[] = []
      const N = 22
      for (let i = 0; i <= N; i++) {
        const t = i / N
        const v = a.clone().lerp(b, t); v.y -= Math.sin(t * Math.PI) * 1.1
        pts.push(v)
        if (i > 0 && i < N) {
          const dir = b.clone().sub(a).normalize()
          const m = new THREE.Matrix4().lookAt(new THREE.Vector3(), new THREE.Vector3(-dir.z, 0, dir.x), new THREE.Vector3(0, 1, 0))
          m.setPosition(v)
          tutte.push({ m, c: colori[i % colori.length] })
        }
      }
      fili.push(pts)
    }
    const im = new THREE.InstancedMesh(bandiera, new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.8 }), tutte.length)
    const col = new THREE.Color()
    tutte.forEach((b, i) => { im.setMatrixAt(i, b.m); im.setColorAt(i, col.set(b.c)) })
    im.name = 'bandierine'
    this.scena.add(im)
    const filo = new THREE.LineBasicMaterial({ color: '#333' })
    for (const f of fili) this.scena.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(f), filo))
  }

  // ---------------------------------------------------------------- partenza, arrivo, porte dei luoghi
  private portali(colore: string) {
    const p = this.pista
    const stucco = new THREE.MeshStandardMaterial({ color: '#efe4cc', roughness: 0.85 })
    const crea = (s: number, testo: string, sopra: string) => {
      const a = p.a(s)
      const g = new THREE.Group()
      g.position.set(a.x, a.y, a.z); g.rotation.y = Math.atan2(a.tx, a.tz)
      const w = a.w / 2 + 0.9
      for (const sx of [-1, 1]) {
        const pil = new THREE.Mesh(new THREE.BoxGeometry(0.7, 6.4, 0.7), stucco)
        pil.position.set(sx * w, 3.2, 0); pil.castShadow = true; g.add(pil)
        const cap = new THREE.Mesh(new THREE.ConeGeometry(0.55, 0.8, 4).rotateY(Math.PI / 4), new THREE.MeshStandardMaterial({ color: colore }))
        cap.position.set(sx * w, 6.8, 0); g.add(cap)
      }
      const larg = 2 * w
      const mat = new THREE.MeshStandardMaterial({ map: T.striscione(testo, colore, sopra), roughness: 0.8, side: THREE.DoubleSide })
      const banda = new THREE.Mesh(new THREE.PlaneGeometry(larg - 0.7, (larg - 0.7) * 0.1875), mat)
      banda.position.set(0, 5.9 - (larg - 0.7) * 0.09, 0); banda.castShadow = true
      banda.rotation.y = Math.PI // la scritta guarda chi arriva
      g.add(banda)
      this.scena.add(g)
      return g
    }
    crea(6, 'PARTENZA', `Tappa ${p.dati.numero ?? ''} · ${p.dati.nome}`)
    crea(p.lunghezza - 12, 'ARRIVO', p.dati.nome)
    for (const porta of p.dati.porte) {
      const s = Math.min(porta.s, p.lunghezza - 30)
      this.porte.push({ gruppo: crea(s, porta.nome, 'Le cose belle del rione'), s })
      // segnaposto sul luogo vero, se è lontano dalla strada
      if (porta.distanza > 15) {
        const [x, z] = porta.luogo
        const y = p.quotaTerreno(x, z)
        const asta = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 9, 6), new THREE.MeshStandardMaterial({ color: '#ddd' }))
        asta.position.set(x, y + 4.5, z)
        const band = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.4), new THREE.MeshStandardMaterial({ color: colore, side: THREE.DoubleSide, emissive: colore, emissiveIntensity: 0.3 }))
        band.position.set(x + 1.2, y + 8.2, z)
        this.scena.add(asta, band)
      }
    }
  }
}

// ---------------------------------------------------------------- segni delle gomme
class Segni {
  private max = 1600
  private pos = new Float32Array(this.max * 6 * 3)
  private alpha = new Float32Array(this.max * 6)
  private bordo = new Float32Array(this.max * 6)
  private geo = new THREE.BufferGeometry()
  private n = 0
  private ultimi: (THREE.Vector3 | null)[] = []
  readonly colore = new THREE.Color(0.045, 0.042, 0.04)
  constructor(scena: THREE.Scene) {
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3))
    this.geo.setAttribute('alpha', new THREE.BufferAttribute(this.alpha, 1))
    // ogni vertice sa se è sul bordo della striscia (-1, +1): bordi sfumati, come la gomma vera
    const b = this.bordo
    for (let k = 0; k < this.max; k++) b.set([-1, 1, 1, -1, 1, -1], k * 6)
    this.geo.setAttribute('bordo', new THREE.BufferAttribute(b, 1))
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3,
      uniforms: { colore: { value: this.colore } },
      vertexShader: 'attribute float alpha; attribute float bordo; varying float vA; varying float vB; void main(){ vA = alpha; vB = bordo; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
      fragmentShader: 'uniform vec3 colore; varying float vA; varying float vB; void main(){ float m = 1.0 - vB * vB; gl_FragColor = vec4(colore, vA * 0.62 * (0.35 + 0.65 * m)); }',
    })
    const m = new THREE.Mesh(this.geo, mat); m.frustumCulled = false
    scena.add(m)
  }
  stacca() { this.ultimi = [] }
  aggiungi(x: number, y: number, z: number, ruota: number, forza: number) {
    const v = new THREE.Vector3(x, y + 0.05, z)
    const u = this.ultimi[ruota]
    this.ultimi[ruota] = v
    if (!u || forza <= 0) return
    const dx = v.x - u.x, dz = v.z - u.z, l = Math.hypot(dx, dz)
    if (l < 0.05 || l > 3) return
    const nx = (-dz / l) * 0.1, nz = (dx / l) * 0.1
    const k = (this.n % this.max) * 18
    const q = [u.x - nx, u.y, u.z - nz, u.x + nx, u.y, u.z + nz, v.x + nx, v.y, v.z + nz,
      u.x - nx, u.y, u.z - nz, v.x + nx, v.y, v.z + nz, v.x - nx, v.y, v.z - nz]
    this.pos.set(q, k)
    this.alpha.fill(Math.min(1, forza), (this.n % this.max) * 6, (this.n % this.max) * 6 + 6)
    this.n++
    this.geo.attributes.position.needsUpdate = true
    this.geo.attributes.alpha.needsUpdate = true
    this.geo.setDrawRange(0, Math.min(this.n, this.max) * 6)
  }
}

// ---------------------------------------------------------------- fumo e scintille
export class Particelle {
  private max = 700
  private pos = new Float32Array(this.max * 3)
  private vel = new Float32Array(this.max * 3)
  private vita = new Float32Array(this.max)
  private tipo = new Uint8Array(this.max)
  private col = new Float32Array(this.max * 4)
  private dim = new Float32Array(this.max)
  private geo = new THREE.BufferGeometry()
  private i = 0
  /** luce sugli spruzzi (meteo.ts: di notte non devono brillare) */
  luce = 1
  constructor(scena: THREE.Scene) {
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3))
    this.geo.setAttribute('colore', new THREE.BufferAttribute(this.col, 4))
    this.geo.setAttribute('dim', new THREE.BufferAttribute(this.dim, 1))
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { mappa: { value: T.puntino() }, scala: { value: 600 } },
      vertexShader: `attribute vec4 colore; attribute float dim; varying vec4 vC; uniform float scala;
        void main(){ vC = colore; vec4 mv = modelViewMatrix * vec4(position,1.); gl_PointSize = dim * scala / -mv.z; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `uniform sampler2D mappa; varying vec4 vC; void main(){ vec4 t = texture2D(mappa, gl_PointCoord); gl_FragColor = vec4(vC.rgb, vC.a * t.a); }`,
    })
    const pts = new THREE.Points(this.geo, mat); pts.frustumCulled = false
    scena.add(pts)
  }
  fumo(x: number, y: number, z: number, forza: number) {
    const k = this.i++ % this.max
    this.pos.set([x, y + 0.2, z], k * 3)
    this.vel.set([(Math.random() - 0.5) * 0.8, 0.6 + Math.random() * 0.6, (Math.random() - 0.5) * 0.8], k * 3)
    this.vita[k] = 1.4 * forza + 0.4; this.tipo[k] = 0
  }
  /** Sbuffo dallo scarico: piccolo, grigio azzurro, spinto indietro. */
  scarico(x: number, y: number, z: number, vx: number, vz: number) {
    const k = this.i++ % this.max
    this.pos.set([x, y, z], k * 3)
    this.vel.set([vx + (Math.random() - 0.5) * 0.4, 0.25 + Math.random() * 0.3, vz + (Math.random() - 0.5) * 0.4], k * 3)
    this.vita[k] = 0.9 + Math.random() * 0.4; this.tipo[k] = 2
  }
  /** Polvere chiara quando si slitta sulla pietra. */
  polvere(x: number, y: number, z: number, forza: number) {
    const k = this.i++ % this.max
    this.pos.set([x, y + 0.1, z], k * 3)
    this.vel.set([(Math.random() - 0.5) * 1.4, 0.3 + Math.random() * 0.4, (Math.random() - 0.5) * 1.4], k * 3)
    this.vita[k] = 1.0 * forza + 0.5; this.tipo[k] = 3
  }
  /** Spruzzi d'acqua o di neve dalle ruote (meteo.ts). */
  spruzzo(x: number, y: number, z: number, vx: number, vz: number, neve: boolean) {
    const k = this.i++ % this.max
    this.pos.set([x, y + 0.12, z], k * 3)
    this.vel.set([vx + (Math.random() - 0.5) * 1.2, 1 + Math.random() * 1.5, vz + (Math.random() - 0.5) * 1.2], k * 3)
    this.vita[k] = 0.45 + Math.random() * 0.4; this.tipo[k] = neve ? 5 : 4
  }
  scintille(x: number, y: number, z: number, forza: number) {
    for (let j = 0; j < 10 + forza * 30; j++) {
      const k = this.i++ % this.max
      this.pos.set([x, y + 0.4, z], k * 3)
      this.vel.set([(Math.random() - 0.5) * 9, Math.random() * 5, (Math.random() - 0.5) * 9], k * 3)
      this.vita[k] = 0.35 + Math.random() * 0.4; this.tipo[k] = 1
    }
  }
  aggiorna(dt: number) {
    for (let k = 0; k < this.max; k++) {
      if (this.vita[k] <= 0) { this.col[k * 4 + 3] = 0; continue }
      this.vita[k] -= dt
      const sc = this.tipo[k] === 1
      if (sc) this.vel[k * 3 + 1] -= 12 * dt
      for (let a = 0; a < 3; a++) this.pos[k * 3 + a] += this.vel[k * 3 + a] * dt
      const v = Math.max(0, this.vita[k])
      if (sc) { this.col.set([1, 0.75 + v * 0.3, 0.35 + v * 0.4, Math.min(1, v * 3)], k * 4); this.dim[k] = 0.06 + v * 0.1 }
      else if (this.tipo[k] === 3) {
        for (let a = 0; a < 3; a += 2) this.vel[k * 3 + a] *= 1 - dt * 1.6
        this.col.set([0.72, 0.64, 0.55, Math.min(0.35, v * 0.35)], k * 4); this.dim[k] = 0.8 + (1.5 - v) * 2
      } else if (this.tipo[k] >= 4) {
        // spruzzi: cadono, si allargano; la neve è più bianca e più densa
        const neve = this.tipo[k] === 5
        this.vel[k * 3 + 1] -= 9 * dt
        const l = this.luce
        this.col.set(neve ? [0.95 * l, 0.96 * l, l, Math.min(0.45, v * 0.9)] : [0.72 * l, 0.76 * l, 0.8 * l, Math.min(0.16, v * 0.35)], k * 4)
        this.dim[k] = (neve ? 0.22 : 0.2) + (0.9 - v) * (neve ? 0.8 : 1.1)
      } else if (this.tipo[k] === 2) {
        // fumo di scarico: rallenta, si allarga, sparisce in un secondo
        for (let a = 0; a < 3; a += 2) this.vel[k * 3 + a] *= 1 - dt * 2.5
        this.col.set([0.55, 0.57, 0.6, Math.min(0.28, v * 0.3)], k * 4); this.dim[k] = 0.25 + (1.3 - v) * 0.9
      } else {
        // fumo delle gomme: sale piano e si apre, più denso all'inizio
        for (let a = 0; a < 3; a += 2) this.vel[k * 3 + a] *= 1 - dt * 1.2
        this.col.set([0.88, 0.88, 0.86, Math.min(0.5, v * 0.45)], k * 4); this.dim[k] = 1.0 + (1.8 - v) * 2.6
      }
    }
    this.geo.attributes.position.needsUpdate = true
    this.geo.attributes.colore.needsUpdate = true
    this.geo.attributes.dim.needsUpdate = true
  }
}
