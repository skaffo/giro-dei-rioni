// La scena 3D di una tappa: cielo e sole, montagne vere, terreno, strada con transenne,
// case, alberi, lampioni e le porte dei luoghi. L'allestimento della gara (archi, LED, torri faro,
// cordoli, fumogeni) sta in evento.ts.

import * as THREE from 'three'
import { Sky } from 'three/examples/jsm/objects/Sky.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { creaMonti } from './monti'
import { creaArredo, lampioniVeri, type Oggetto } from './arredo'
import { segnaCurve, type Curva } from './curve'
import type { Pista } from './pista'
import type { Territorio } from './territorio'
import { allestisci, arcoGonfiabile, catarifrangente, portaleLED, tavolozza, tinteggia, uniformiEvento, type Allestimento, type Luminoso, type Tavolozza } from './evento'
import * as T from './trame'
import { allestisciArrivo, type Arrivo } from './arrivo'
import { Gente, type Ambiente } from './gente'
import { vitaDiStrada, type Parete, type Tetto } from './strada-viva'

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

const INTONACI = ['#e6c07c', '#efd9b4', '#e2a67c', '#f1e8d6', '#d98f6a', '#ead79a', '#e6c0b2', '#cdd3c4', '#f0e2c6']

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
  /** i colori della tappa, dal colore del rione (evento.ts) */
  readonly tavolozza: Tavolozza
  /** notte, bagnato e tempo per i pezzi luminosi dell'allestimento (li scrive meteo.ts) */
  readonly festa = uniformiEvento()
  /** materiali che di notte si accendono di più */
  readonly luminosi: Luminoso[] = []
  readonly torri: Allestimento['torri']
  readonly gente: Gente | null
  readonly arrivo: Arrivo
  private macchie = T.macchie()

  constructor(readonly pista: Pista, renderer: THREE.WebGLRenderer, readonly q: Qualità, arredo: Oggetto[] = [], facciate: Facciate | null = null, panorama: THREE.Texture | null = null, readonly territorio: Territorio | null = null, ambiente: Ambiente | null = null) {
    const sc = this.scena
    this.tavolozza = tavolozza(pista.dati.colore)

    // ---- cielo e luce: giorno pieno, il sole da ovest sopra il lago, abbastanza alto da non
    // coprire la strada d'ombra (il cielo che si vede lo disegna meteo.ts; questo serve ai riflessi)
    const elev = THREE.MathUtils.degToRad(40), azim = THREE.MathUtils.degToRad(245)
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
    sc.environmentIntensity = panorama ? 0.36 : 0.13

    // foschia sul lago: prospettiva aerea azzurrina, le montagne lontane sfumano nel cielo
    sc.fog = new THREE.FogExp2('#c3d6e6', 0.00012)

    const emi = new THREE.HemisphereLight('#cfe1fa', '#8d8375', 0.72)
    sc.add(emi)
    this.sole = new THREE.DirectionalLight('#ffecd0', 2.75)
    this.sole.castShadow = q.ombre > 0
    if (q.ombre > 0) {
      this.sole.shadow.mapSize.set(q.ombre, q.ombre)
      const cam = this.sole.shadow.camera
      cam.left = cam.bottom = -55; cam.right = cam.top = 55; cam.near = 1; cam.far = 600
      this.sole.shadow.bias = -0.0004; this.sole.shadow.normalBias = 0.12
    }
    sc.add(this.sole, this.sole.target)

    this.gente = ambiente ? new Gente(pista, ambiente, this.tavolozza.evento) : null
    this.montagne()
    this.terreno()
    this.strada()
    this.curve = segnaCurve(sc, pista)
    const frecce = sc.getObjectByName('frecce-curve') as THREE.InstancedMesh | undefined
    if (frecce) catarifrangente(frecce.material as THREE.MeshStandardMaterial, this.festa, 0.75)
    this.altreStrade()
    this.case(facciate)
    this.alberi()
    this.lampioni(arredo)
    creaArredo(sc, pista, arredo)
    this.portali()
    const all = allestisci(sc, pista, this.curve, this.tavolozza, this.festa, q.nome === 'bassa')
    this.luminosi.push(...all.luminosi)
    this.torri = all.torri
    // pubblico: tutto all'arrivo e alla partenza, a gruppi fuori dalle curve più chiuse
    const quanti = q.nome === 'alta' ? 1.6 : q.nome === 'media' ? 1.1 : 0.6
    this.arrivo = allestisciArrivo(sc, pista, this.tavolozza, this.gente, this.luminosi, quanti)
    if (this.gente) {
      this.gente.folla(4, 34, [-1, 1], 2, 0.45 * quanti)
      for (const c of [...this.curve].sort((a, b) => a.raggio - b.raggio).slice(0, q.nome === 'bassa' ? 5 : 12)) this.gente.folla(c.apice - 6, c.apice + 6, [-c.verso], 2, 0.42 * quanti)
      for (const o of this.porte) this.gente.folla(o.s - 7, o.s + 9, [-1, 1], 1, 0.4 * quanti)
      this.gente.monta(sc, this.festa, q.ombre > 0)
    }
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
    this.festa.uTempo.value += dt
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
    const foto = this.territorio?.lontano ?? null, monti = this.territorio?.monti
    this.scena.add(monti ? creaMonti(monti, this.pista, foto, this.macchie, this.tavolozza, this.q.nome) : this.montagneSemplici(foto))

    // il lago e l'Adda (dove il terreno scende sotto la quota dell'acqua): verde-blu del Lario, onde che
    // si muovono, riflessi del cielo vero e luccichii del sole; nessun rendering in più per i riflessi
    const lato = (L.n - 1) * L.cella
    const onde = this.territorio?.onde ?? null
    if (onde) {
      onde.wrapS = onde.wrapT = THREE.RepeatWrapping
      onde.repeat.set(lato / 22, lato / 22)
      this.onde = onde
    }
    const acquaMat = new THREE.MeshStandardMaterial({
      color: '#175a6b', roughness: onde ? 0.08 : 0.12, metalness: 0, envMapIntensity: 1.4,
      normalMap: onde, normalScale: new THREE.Vector2(0.32, 0.32),
    })
    const acqua = new THREE.Mesh(new THREE.PlaneGeometry(lato, lato).rotateX(-Math.PI / 2), acquaMat)
    acqua.position.set(L.x0 + lato / 2, this.pista.dati.acqua ?? 198.5, L.z0 + lato / 2)
    acqua.receiveShadow = this.q.ombre > 0
    acqua.name = 'acqua'
    this.scena.add(acqua)
  }

  /** Senza il rilievo fine: la griglia larga della tappa. */
  private montagneSemplici(foto: THREE.Texture | null) {
    // in qualità leggera un punto sì e uno no (280 m invece di 140): da lontano non si vede, i triangoli scendono a un quarto
    const passo = this.q.nome === 'bassa' ? 2 : 1
    const L = this.pista.dati.lontano, n = L.n, mm = Math.floor((n - 1) / passo) + 1
    const lato0 = (mm - 1) * passo * L.cella
    const geo = new THREE.PlaneGeometry(lato0, lato0, mm - 1, mm - 1)
    geo.rotateX(-Math.PI / 2)
    geo.translate(L.x0 + lato0 / 2, 0, L.z0 + lato0 / 2)
    const pos = geo.attributes.position as THREE.BufferAttribute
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
    // la foto del satellite (Sentinel-2) resta, ripulita dal velo grigio: verdi più pieni, roccia più chiara
    const t = this.tavolozza
    const mat = new THREE.MeshStandardMaterial({ map: foto, color: foto ? '#ffffff' : '#4f7038', roughness: 1, envMapIntensity: 0.6 })
    tinteggia(mat, 'monti', `
      vec3 F = diffuseColor.rgb; float l = dot(F, vec3(0.3, 0.59, 0.11));
      float verde = smoothstep(0.0, 0.14, (F.g - F.r) / (F.g + F.r + 0.001));
      vec3 c = mix(uRoccia * (0.55 + l * 2.2), mix(uBosco, uPrato, smoothstep(0.08, 0.26, l)) * (0.6 + l * 2.4), verde);
      diffuseColor.rgb = mix(c, F * 1.3, 0.3);`, { uPrato: { value: t.prato }, uBosco: { value: t.bosco }, uRoccia: { value: t.roccia } })
    const m = new THREE.Mesh(geo, mat)
    m.receiveShadow = false
    m.name = 'montagne' // i nomi servono a meteo.ts
    return m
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
    // la foto del satellite distingue il verde dal costruito (uv 0…1 come la PlaneGeometry): da lì prati
    // curati, piazzali chiari e rocce, con bordi netti e una grana fine che da lontano sparisce
    const foto = this.territorio?.vicino ?? null, t = this.tavolozza
    const mat = new THREE.MeshStandardMaterial({ map: foto, color: foto ? '#ffffff' : '#4f7038', roughness: 1, envMapIntensity: 0.6 })
    tinteggia(mat, 'terreno', `
      vec3 F = diffuseColor.rgb;
      vec3 m1 = texture2D(tMacchie, vManP.xz / 47.0).rgb, m2 = texture2D(tMacchie, vManP.zx / 9.0).rgb;
      float m3 = texture2D(tMacchie, vManP.xz / 3.1).r;
      float verde = smoothstep(0.0, 0.06, (F.g - F.r) / (F.g + F.r + 0.001) + (m1.r - 0.5) * 0.3);
      vec3 erba = mix(uPrato, uBosco, 0.15 + 0.5 * smoothstep(0.35, 0.65, m1.r)) * (0.86 + 0.28 * m3);
      erba = mix(erba, uBosco * 0.8, m2.g * 0.45);
      vec3 terra = uTerra * (0.88 + 0.16 * m1.r) * (0.94 + 0.12 * m3);
      terra = mix(terra, terra * 0.78, m2.b * 0.5);
      diffuseColor.rgb = mix(terra, erba, verde);
      diffuseColor.rgb = mix(uRoccia * (0.8 + 0.4 * m3), diffuseColor.rgb, smoothstep(0.58, 0.68, vManN.y + (m1.r - 0.5) * 0.2));`,
      { tMacchie: { value: this.macchie }, uPrato: { value: t.prato }, uBosco: { value: t.bosco }, uTerra: { value: t.terra }, uRoccia: { value: t.roccia } })
    const m = new THREE.Mesh(geo, mat)
    m.receiveShadow = true
    m.name = 'terreno'
    this.scena.add(m)
  }

  // ---------------------------------------------------------------- strada, cordoli, transenne
  private strada() {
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
    const asfalto = new THREE.MeshStandardMaterial({ map: A.colore, normalMap: A.normali, normalScale: new THREE.Vector2(0.3, 0.3), roughness: 0.88, color: '#716d68', envMapIntensity: 0.8 })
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
          float usura = 0.95;
          float riga = clamp((bordo + mezzo) * usura, 0.0, 1.0);
          // sporco e polvere lungo il cordolo, asfalto più lucido nelle carreggiate
          float lungoBordo = smoothstep(W * 0.5 - 0.55, W * 0.5, d);
          float ruote = exp(-pow((d - W * 0.25) / 0.45, 2.0));
          // rattoppi e asfalto rifatto: la stessa trama letta 30 volte più grande (sfocata) fa chiazze di decine di metri
          // rattoppi rettangolari di asfalto più nuovo (celle di 1,6 × 5 m scelte a caso) e toni che cambiano piano
          vec2 cel = floor(vec2(vStrada.x / 1.6, vStrada.y / 5.0));
          float h = fract(sin(dot(cel, vec2(12.9898, 78.233))) * 43758.5453);
          float tono = 1.0 + 0.06 * sin(s * 0.043) * sin(vStrada.x * 0.6 + s * 0.011);
          diffuseColor.rgb *= (1.0 - 0.12 * lungoBordo) * (1.0 - 0.09 * ruote) * tono * (h > 0.96 ? 0.9 : 1.0);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.9, 0.9, 0.87), riga);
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
      const m = new THREE.Mesh(geo(pi.P, pi.U, pi.I), new THREE.MeshStandardMaterial({ map: Pf.colore, normalMap: Pf.normali, normalScale: new THREE.Vector2(0.55, 0.55), roughness: 0.8 }))
      m.receiveShadow = true
      m.name = 'pietra'
      this.scena.add(m)
    }
    const marciapiede = new THREE.Mesh(geo(marc, muv, midx), new THREE.MeshStandardMaterial({ map: T.marciapiede(), roughness: 0.9, side: THREE.DoubleSide }))
    marciapiede.receiveShadow = true
    marciapiede.name = 'marciapiede'
    const teli = new THREE.Mesh(geo(tr, tuv, tidx), new THREE.MeshStandardMaterial({ map: T.transenna(this.tavolozza.css, p.dati.nome, p.dati.numero), roughness: 0.75, side: THREE.DoubleSide }))
    teli.castShadow = true; teli.receiveShadow = true
    this.scena.add(marciapiede, teli)

    // righe a scacchi di partenza e d'arrivo
    for (const s of [6, p.traguardo]) {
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
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: '#8b867f', roughness: 0.95, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1 }))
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
    const pareti: Parete[] = [], comignoli: Tetto[] = []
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
        if (vero) {
          // la tinta vera della casa, senza il velo grigio delle foto
          const h = c.set(vero).getHSL({ h: 0, s: 0, l: 0 }, THREE.SRGBColorSpace)
          c.setHSL(h.h, Math.min(0.6, h.s * 1.3), THREE.MathUtils.clamp(h.l * 1.08, 0.55, 0.86), THREE.SRGBColorSpace)
        }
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
        pareti.push({ ax: a[0], az: a[1], bx: b[0], bz: b[1], l, per, b: e.b, h: e.h })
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
      if (!piatto) comignoli.push({ pts, cx, cz, top, colmo })
      const TP: number[] = [], TU: number[] = []
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i], b = pts[(i + 1) % pts.length]
        const sp = (q: number[]) => [q[0] + (q[0] - cx) * 0.06, q[1] + (q[1] - cz) * 0.06]
        const A = sp(a), B = sp(b)
        TP.push(A[0], top, A[1], B[0], top, B[1], cx, top + colmo, cz)
        TU.push(A[0] / 2.6, A[1] / 2.6, B[0] / 2.6, B[1] / 2.6, cx / 2.6, cz / 2.6)
      }
      const t = new THREE.BufferGeometry()
      t.setAttribute('position', new THREE.Float32BufferAttribute(TP, 3))
      t.setAttribute('uv', new THREE.Float32BufferAttribute(TU, 2))
      t.computeVertexNormals()
      tetti.push(t)
    }
    if (this.gente) vitaDiStrada(this.scena, this.pista, this.gente, pareti, comignoli, this.q.nome === 'bassa' ? 0.45 : this.q.nome === 'media' ? 0.8 : 1)
    if (FP.length && facciate?.trama) {
      const g = new THREE.BufferGeometry()
      g.setAttribute('position', new THREE.Float32BufferAttribute(FP, 3))
      g.setAttribute('uv', new THREE.Float32BufferAttribute(FU, 2))
      g.computeVertexNormals()
      const t = facciate.trama
      t.colorSpace = THREE.SRGBColorSpace
      t.anisotropy = 8
      t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping
      const fm = new THREE.MeshStandardMaterial({ map: t, roughness: 0.95 })
      // le foto sono scattate col cielo coperto: un po' di colore e di luce in più
      tinteggia(fm, 'foto', 'diffuseColor.rgb = max(vec3(0.0), mix(vec3(dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11))), diffuseColor.rgb, 1.35)) * 1.3;')
      const vm = new THREE.Mesh(g, fm)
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
  /** Una latifoglia da vicino: tronco con i rami e ciuffi di foglie ritagliate, girati in tutti i versi. */
  private fronde(n: number) {
    const r = casuale(23), P: number[] = [], N: number[] = [], U: number[] = [], C: number[] = []
    const legno = (a: THREE.Vector3, b: THREE.Vector3, ra: number, rb: number) => {
      const d = b.clone().sub(a), g = new THREE.CylinderGeometry(rb, ra, d.length(), 6, 1, true).toNonIndexed()
      g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())).translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2)
      const p = g.attributes.position, q = g.attributes.normal
      for (let i = 0; i < p.count; i++) { P.push(p.getX(i), p.getY(i), p.getZ(i)); N.push(q.getX(i), q.getY(i), q.getZ(i)); U.push(0.012, 0.012); C.push(1.35, 0.85, 1.0) }
    }
    const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
    legno(V(0, 0, 0), V(0.08, 2.5, 0.05), 0.24, 0.16)
    for (const b of [V(1.1, 4.1, 0.5), V(-1.0, 4.3, -0.5), V(0.2, 4.9, -0.9), V(-0.3, 4.4, 1.0)]) legno(V(0.08, 2.3, 0.05), b, 0.12, 0.04)
    // masse della chioma: centro e raggio
    const masse = [[0, 5.0, 0, 1.75], [1.35, 4.2, 0.55, 1.25], [-1.3, 4.35, -0.6, 1.3], [0.2, 4.1, -1.35, 1.15], [-0.35, 4.0, 1.35, 1.15], [0.3, 6.0, 0.2, 1.1]]
    const e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), o = new THREE.Vector3(), c = new THREE.Vector3(), nn = new THREE.Vector3(), centro = V(0, 4.3, 0)
    for (let i = 0; i < n; i++) {
      const m = masse[i % masse.length], z = r() * 2 - 1, a = r() * 6.283, k = Math.sqrt(1 - z * z), fuori = 0.55 + r() * 0.45
      o.set(Math.cos(a) * k, z * 0.85, Math.sin(a) * k)
      c.set(m[0], m[1], m[2]).addScaledVector(o, m[3] * fuori)
      // il ciuffo guarda più o meno in fuori, storto a caso
      o.add(V(r() - 0.5, r() - 0.3, r() - 0.5).multiplyScalar(1.3)).normalize()
      e1.set(r() - 0.5, r() - 0.5, r() - 0.5).cross(o).normalize(); e2.crossVectors(o, e1)
      const l = (0.85 + r() * 0.4) * (n < 50 ? 1.3 : 1), ang = [[-1, -1], [1, -1], [1, 1], [-1, 1]]
      for (const j of [0, 1, 2, 0, 2, 3]) {
        const [x, y] = ang[j], px = c.x + (e1.x * x + e2.x * y) * l, py = c.y + (e1.y * x + e2.y * y) * l, pz = c.z + (e1.z * x + e2.z * y) * l
        P.push(px, py, pz)
        nn.set(px, py, pz).sub(centro).normalize(); N.push(nn.x, nn.y, nn.z)
        U.push(x * 0.5 + 0.5, y * 0.5 + 0.5)
        const luce = (0.5 + 0.6 * THREE.MathUtils.clamp((py - 2.6) / 4.2, 0, 1)) * (0.7 + 0.3 * fuori)
        C.push(luce, luce, luce * 0.9)
      }
    }
    const g = new THREE.BufferGeometry()
    for (const [k, v, d] of [['position', P, 3], ['normal', N, 3], ['uv', U, 2], ['color', C, 3]] as const) g.setAttribute(k, new THREE.Float32BufferAttribute(v, d))
    return g
  }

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
      if (Math.abs(pos.d) < pos.larghezza / 2 + 6 && pos.s > 0 && pos.s < p.lunghezza) continue
      // anche lontano dalle altre strade, in modo approssimato: meno alberi vicino al centro abitato
      const y = p.quotaTerreno(x, z)
      if (y < (p.dati.acqua ?? -1e9) + 0.3) continue // niente alberi nel lago
      posti.push([x, y, z, 0.7 + r() * 0.7])
    }
    // tre alberi: latifoglia a masse tonde, abete a palchi, pioppo affusolato. Le normali delle chiome partono
    // in parte dal centro dell'albero: la luce modella tutta la massa, senza facce a vista
    const massa = (r: number, x: number, y: number, z: number, dett: number, sy = 1) => {
      const g = new THREE.IcosahedronGeometry(r, dett), P = g.attributes.position
      // bozzi morbidi, uguali per i vertici coincidenti (dipendono solo dalla posizione)
      for (let i = 0; i < P.count; i++) {
        const X = P.getX(i), Y = P.getY(i), Z = P.getZ(i), f = 1 + 0.09 * Math.sin(X * 3.1 + x) * Math.sin(Y * 2.7 + y) + 0.07 * Math.sin(Z * 3.7 + z * 2)
        P.setXYZ(i, X * f, Y * f, Z * f)
      }
      return g.scale(1, sy, 1).translate(x, y, z)
    }
    const tronco = (r0: number, r1: number, h: number) => new THREE.CylinderGeometry(r0, r1, h, 5, 1, true).translate(0, h / 2, 0).toNonIndexed()
    const profilo = (pt: [number, number][], lati: number) => new THREE.LatheGeometry(pt.map(([x, y]) => new THREE.Vector2(x, y)), lati).toNonIndexed()
    const palchi = (lati: number, n: number) => {
      const pt: [number, number][] = []
      for (let i = 0; i < n; i++) { const k = i / n, y = 1.1 + k * 6.2; pt.push([1.75 * (1 - k) + 0.3, y], [0.95 * (1 - k) + 0.1, y + (6.2 / n) * 0.92]) }
      pt.push([0.001, 8.2])
      return profilo(pt, lati)
    }
    const fuso = (lati: number, n: number) => {
      const pt: [number, number][] = []
      for (let i = 0; i <= n; i++) { const k = i / n; pt.push([Math.max(0.001, 1.0 * Math.pow(Math.sin(Math.PI * Math.pow(k, 0.62)), 0.8)), 0.7 + k * 7.6]) }
      return profilo(pt, lati)
    }
    // colore per vertice: la base della chioma è più scura, la cima prende luce
    const albero = (tr: THREE.BufferGeometry | null, chioma: THREE.BufferGeometry[], centro: number, tondo: number, base: number, cima: number) => {
      const g = mergeGeometries([...(tr ? [tr] : []), ...chioma])
      const P = g.attributes.position, N = g.attributes.normal, C = new Float32Array(P.count * 3), nt = tr ? tr.attributes.position.count : 0
      const v = new THREE.Vector3(), w = new THREE.Vector3()
      for (let i = 0; i < P.count; i++) {
        if (i < nt) { C.set([0.75, 0.55, 0.5], i * 3); continue }
        v.set(P.getX(i), P.getY(i) - centro, P.getZ(i)).normalize()
        w.set(N.getX(i), N.getY(i), N.getZ(i)).lerp(v, tondo).normalize()
        N.setXYZ(i, w.x, w.y, w.z)
        const l = 0.55 + 0.55 * THREE.MathUtils.clamp((P.getY(i) - base) / (cima - base), 0, 1)
        C.set([l, l, l * 0.95], i * 3)
      }
      g.setAttribute('color', new THREE.BufferAttribute(C, 3))
      return g
    }
    const fine = this.q.nome === 'alta' ? 2 : 1, leggera = this.q.nome === 'bassa'
    const forme = {
      chioma: {
        vicina: () => albero(tronco(0.15, 0.28, 3), [massa(1.95, 0, 4.7, 0, fine, 0.9), massa(1.4, 1.35, 3.85, 0.5, 1, 0.85), massa(1.35, -1.25, 4.0, -0.6, 1, 0.85), massa(1.2, 0.1, 3.7, -1.3, 1, 0.85)], 3.7, 0.55, 2.6, 6.4),
        lontana: () => albero(null, [massa(2.3, 0, 4.0, 0, 1)], 3.6, 0.4, 1.8, 6.4),
      },
      abete: {
        vicina: () => albero(tronco(0.14, 0.2, 1.4), [palchi(leggera ? 7 : 11, 5)], 2.5, 0.15, 1, 8.2),
        lontana: () => albero(null, [palchi(6, 2)], 2.5, 0.15, 1, 8.2),
      },
      pioppo: {
        vicina: () => albero(tronco(0.12, 0.16, 0.9), [fuso(leggera ? 7 : 11, leggera ? 5 : 8)], 3, 0.1, 0.5, 8),
        lontana: () => albero(null, [fuso(5, 3)], 3, 0.1, 0.5, 8),
      },
    }
    // vicino alla strada gli alberi curati (con l'ombra), lontano una sagoma da poche facce
    const vicino = (x: number, z: number) => { const a = p.a(p.trova(x, z).s); return Math.hypot(x - a.x, z - a.z) < (leggera ? 20 : fine === 2 ? 45 : 32) }
    const gruppi = new Map<string, [number, number, number, number][]>()
    posti.forEach((a, i) => {
      const k = `${i % 6 < 4 ? 'chioma' : i % 6 === 4 ? 'abete' : 'pioppo'}|${vicino(a[0], a[2]) ? 'vicina' : 'lontana'}`
      if (!gruppi.has(k)) gruppi.set(k, [])
      gruppi.get(k)!.push(a)
    })
    const verdi = { chioma: ['#5f8436', '#4d7434', '#7c9440'], abete: ['#2f5a40', '#3a6446'], pioppo: ['#4f7d3a', '#5f8a42'] }
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, envMapIntensity: 0.6, side: THREE.DoubleSide })
    // fogliame: macchie chiare e scure dentro la chioma
    tinteggia(mat, 'foglie', `
      float m = texture2D(tMacchie, (vManP.xy + vManP.z * 0.7) / 2.6).r + texture2D(tMacchie, (vManP.zy + vManP.x * 0.6) / 1.1).r;
      diffuseColor.rgb *= 0.55 + 0.9 * smoothstep(0.55, 1.45, m);`, { tMacchie: { value: this.macchie } })
    const matFronde = new THREE.MeshStandardMaterial({ map: T.fronda(), vertexColors: true, alphaTest: 0.42, roughness: 0.9, envMapIntensity: 0.5, side: THREE.DoubleSide })
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), v = new THREE.Vector3(), su = new THREE.Vector3(0, 1, 0), col = new THREE.Color()
    for (const [k, lista] of gruppi) {
      // vicino alla strada cipressi modellati; lontano bastano le sagome
      if (this.gente && k.endsWith('vicina') && k.startsWith('pioppo')) {
        for (const [x, y, z, a] of lista) {
          const l = 0.85 + r() * 0.3, e = a * 0.95
          this.gente.metti('cipresso', x, y - 0.1, z, r() * 6.28, col.setRGB(l * (0.95 + r() * 0.15), l, l * 0.9), e, e * (0.9 + r() * 0.25))
        }
        continue
      }
      const [tipo, dove] = k.split('|') as [keyof typeof forme, 'vicina' | 'lontana']
      const fronde = k === 'chioma|vicina'
      const im = new THREE.InstancedMesh(fronde ? this.fronde(leggera ? 34 : 64) : forme[tipo][dove](), fronde ? matFronde : mat, lista.length)
      lista.forEach(([x, y, z, a], i) => {
        q.setFromAxisAngle(su, r() * 6.28)
        m4.compose(v.set(x, y - 0.2, z), q, s.set(a, a * (0.9 + r() * 0.4), a))
        im.setMatrixAt(i, m4)
        im.setColorAt(i, col.set(verdi[tipo][Math.floor(r() * verdi[tipo].length)]).offsetHSL(0, 0, (r() - 0.5) * 0.05))
      })
      im.castShadow = im.receiveShadow = dove === 'vicina'
      im.name = 'alberi'
      this.scena.add(im)
    }
  }

  // ---------------------------------------------------------------- lampioni
  private lampioni(arredo: Oggetto[]) {
    const p = this.pista
    const lampioni: THREE.Matrix4[] = []
    // i lampioni veri, se Mapillary li conosce; altrimenti uno ogni 34 m, alternati
    const veri = lampioniVeri(p, arredo)
    for (const l of veri ?? []) {
      lampioni.push(new THREE.Matrix4().compose(new THREE.Vector3(l.x, l.y, l.z),
        new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), l.θ), new THREE.Vector3(1, 1, 1)))
    }
    // dove Mapillary non ne ha visti (strade poco fotografate) si riempie, uno ogni 34 m
    const buchi = (s: number) => !veri || !veri.some((l) => Math.abs(l.s - s) < 30)
    let lato = 1
    for (let s = 20; s < p.lunghezza - 10; s += 34) {
      if (!buchi(s)) { lato = -lato; continue }
      const a = p.a(s)
      const nx = -a.tz * lato, nz = a.tx * lato
      const x = a.x + nx * (a.w / 2 + 0.75), z = a.z + nz * (a.w / 2 + 0.75)
      if (p.sullaStrada(x, z)) { lato = -lato; continue }
      const m = new THREE.Matrix4().compose(new THREE.Vector3(x, a.y + 0.16, z),
        new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.atan2(-nx, -nz)), new THREE.Vector3(1, 1, 1))
      lampioni.push(m)
      lato = -lato
    }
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
  }

  // ---------------------------------------------------------------- partenza, arrivo, porte dei luoghi
  private portali() {
    const p = this.pista, tav = this.tavolozza, colore = tav.evento
    const crea = (s: number, testo: string, sopra: string, gonfiabile = false) => {
      const a = p.a(s)
      let g: THREE.Group
      if (gonfiabile) g = arcoGonfiabile(a.w / 2 + 1.15, testo, sopra, tav)
      else {
        const por = portaleLED(a.w / 2 + 0.9, testo, sopra, tav)
        g = por.gruppo
        for (const mat of por.luci) this.luminosi.push({ mat, giorno: 0.7, notte: this.q.nome === 'bassa' ? 1.1 : 2.6 })
      }
      g.position.set(a.x, a.y, a.z); g.rotation.y = Math.atan2(a.tx, a.tz)
      this.scena.add(g)
      return g
    }
    crea(6, 'PARTENZA', `Tappa ${p.dati.numero ?? ''} · ${p.dati.nome}`, true)
    for (const porta of p.dati.porte) {
      const s = p.sPorta(porta)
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
  /** distanza fra la telecamera e l'auto del giocatore: il fumo che ci sta in mezzo si vede appena */
  readonly auto = { value: 0 }
  constructor(scena: THREE.Scene) {
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3))
    this.geo.setAttribute('colore', new THREE.BufferAttribute(this.col, 4))
    this.geo.setAttribute('dim', new THREE.BufferAttribute(this.dim, 1))
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { mappa: { value: T.puntino() }, scala: { value: 600 }, uAuto: this.auto },
      vertexShader: `attribute vec4 colore; attribute float dim; varying vec4 vC; uniform float scala, uAuto;
        void main(){ vec4 mv = modelViewMatrix * vec4(position,1.); vC = vec4(colore.rgb, colore.a * smoothstep(2.0, 6.0, -mv.z) * mix(0.1, 1.0, smoothstep(uAuto - 1.6, uAuto + 0.8, -mv.z))); gl_PointSize = dim * scala / -mv.z; gl_Position = projectionMatrix * mv; }`,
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
        this.col.set([0.75 * this.luce, 0.68 * this.luce, 0.58 * this.luce, Math.min(0.25, v * 0.25)], k * 4); this.dim[k] = 0.6 + (1.5 - v) * 1.2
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
        this.col.set([0.6 * this.luce, 0.62 * this.luce, 0.65 * this.luce, Math.min(0.16, v * 0.18)], k * 4); this.dim[k] = 0.25 + (1.3 - v) * 0.9
      } else {
        // fumo delle gomme: sale piano e si apre, più denso all'inizio
        for (let a = 0; a < 3; a += 2) this.vel[k * 3 + a] *= 1 - dt * 1.2
        this.col.set([0.9 * this.luce, 0.9 * this.luce, 0.9 * this.luce, Math.min(0.3, v * 0.28)], k * 4); this.dim[k] = 0.6 + (1.8 - v) * 1.5
      }
    }
    this.geo.attributes.position.needsUpdate = true
    this.geo.attributes.colore.needsUpdate = true
    this.geo.attributes.dim.needsUpdate = true
  }
}
