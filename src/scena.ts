// La scena 3D di una tappa: cielo e sole, montagne vere, terreno, strada con transenne,
// case, alberi, lampioni e le porte dei luoghi. L'allestimento della gara (archi, LED, torri faro,
// cordoli, fumogeni) sta in evento.ts.

import * as THREE from 'three'
import { Sky } from 'three/examples/jsm/objects/Sky.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { creaCase } from './case'
import { creaMonti } from './monti'
import { alberiVicini, Bordo } from './bosco'
import { Cartelli } from './cartelli'
import { stagione, VESTI, type Stagione, type Veste } from './stagioni'
import { creaBoschi, creaRecinti, piantaAlberi, Suolo, type Albero } from './suolo'
import { creaArredo, lampioniVeri, type Oggetto } from './arredo'
import { segnaCurve, type Curva } from './curve'
import { siglaDi, type Pista } from './pista'
import type { Territorio } from './territorio'
import { dettiDi } from './detti'
import { fineTratto } from './giorno'
import { creaLago, type Lago } from './lago'
import { fumoCamini } from './fumo'
import { Pieghe, pieghevole } from './transenne'
import { allestisci, arcoGonfiabile, catarifrangente, portaleLED, tavolozza, tinteggia, uniformiEvento, type Allestimento, type Luminoso, type Tavolozza } from './evento'
import * as T from './trame'
import { allestisciArrivo, type Arrivo } from './arrivo'
import { Gente, type Ambiente } from './gente'
import { vitaDiStrada } from './strada-viva'

/** Facciate vere ritagliate dalle foto di Mapillary (scripts/facciate-mapillary.py). */
export interface Facciate {
  trama: THREE.Texture | null
  muri: { k: string; n: number; r: ([number, number, number, number] | null)[] }[]
  /** colori degli intonaci visti nelle foto: [x, z, '#rrggbb'] */
  colori: [number, number, string][]
}

export interface Qualità { ombre: number; alberi: number; pixel: number; nome: 'alta' | 'media' | 'bassa'
  /** quanti modelli d'auto diversi in griglia: ognuno è un megabyte da scaricare e una trama in memoria */
  modelli: number   /** ombreggiatura ambientale: falso se su questo computer si è già dovuta togliere */
  ao?: boolean
}

// generatore pseudocasuale con seme: la scena è sempre uguale
function casuale(seme: number) {
  return () => { seme = (seme * 1664525 + 1013904223) >>> 0; return seme / 4294967296 }
}

export class Scena {
  readonly scena = new THREE.Scene()
  readonly sole: THREE.DirectionalLight
  readonly dirSole = new THREE.Vector3()
  qualifica: THREE.Group | null = null
  /** fine del tratto nella sfida del giorno (giorno.ts, fineTratto): si vede solo lì */
  tratto: THREE.Group | null = null
  readonly porte: { gruppo: THREE.Group; s: number }[] = []
  /** curve strette segnate con frecce e cartelli (curve.ts) */
  curve!: Curva[]
  private segni!: Segni
  particelle!: Particelle
  private cielo: Sky
  private panorama: THREE.Texture | null = null
  /** l'acqua, le luci delle sponde, le vele e il battello (lago.ts) */
  lago: Lago | null = null
  private piediLampioni: THREE.Vector3[] = []
  /** i colori della tappa, dal colore del rione (evento.ts) */
  readonly tavolozza: Tavolozza
  /** notte, bagnato e tempo per i pezzi luminosi dell'allestimento (li scrive meteo.ts) */
  readonly festa = uniformiEvento()
  /** le transenne storte dagli urti */
  readonly pieghe = new Pieghe()
  /** materiali che di notte si accendono di più */
  readonly luminosi: Luminoso[] = []
  torri: Allestimento['torri'] = []
  readonly gente: Gente | null
  /** manca nei settori che finiscono a metà di una prova */
  arrivo: Arrivo | null = null
  private macchie = T.macchie()
  /** la stagione: colori dei prati e dei boschi, chiome, fiori e foglie cadute (stagioni.ts) */
  readonly stagione: Stagione = stagione()
  readonly veste: Veste = VESTI[this.stagione]
  /** i detti a bordo strada (cartelli.ts), l'erba e il bosco da vicino (bosco.ts) */
  cartelli!: Cartelli
  bordo: Bordo | null = null
  private suolo!: Suolo

  constructor(readonly pista: Pista, renderer: THREE.WebGLRenderer, readonly q: Qualità, private arredo: Oggetto[] = [], private facciate: Facciate | null = null, panorama: THREE.Texture | null = null, readonly territorio: Territorio | null = null, ambiente: Ambiente | null = null) {
    const sc = this.scena
    this.tavolozza = tavolozza(pista.dati.colore, this.veste)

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
  }

  /** Costruisce la città un pezzo per volta: fra l'uno e l'altro il browser respira, così la barra del caricamento
   *  si muove e i tocchi rispondono. `avanti(quota, cosa)` = quanto manca, da 0 a 1. */
  async monta(avanti: (f: number, cosa: string) => void) {
    const sc = this.scena, pista = this.pista, q = this.q, passi: [string, () => void][] = [
      ['le montagne', () => this.montagne()],
      ['i prati', () => this.terreno()],
      ['le strade', () => {
        this.strada()
        this.curve = segnaCurve(sc, pista)
        const frecce = sc.getObjectByName('frecce-curve') as THREE.InstancedMesh | undefined
        if (frecce) catarifrangente(frecce.material as THREE.MeshStandardMaterial, this.festa, 0.75)
        this.altreStrade()
        // i detti lecchesi, prima degli alberi: davanti ai cartelloni non se ne piantano
        const d = pista.dati
        this.cartelli = new Cartelli(pista, this.curve, T.cartelloni(this.tavolozza.css, dettiDi(d.numero ?? [...d.id].reduce((a, l) => a + l.charCodeAt(0), 0))), q.ombre > 0)
        if (this.cartelli.mat) this.luminosi.push({ mat: this.cartelli.mat, giorno: 0.12, notte: 0.26 })
        sc.add(this.cartelli.gruppo)
      }],
      ['le case', () => this.case(this.facciate)],
      ['gli alberi', () => this.alberi()],
      ['i lampioni', () => { this.lampioni(this.arredo); creaArredo(sc, pista, this.arredo); this.portali() }],
      ['il lago', () => { this.lago = creaLago(sc, pista, q, this.territorio?.onde ?? null, this.territorio?.lontano ?? null, this.piediLampioni, q.ombre > 0) }],
      ['le transenne', () => {
        const all = allestisci(sc, pista, this.curve, this.tavolozza, this.festa, q.nome === 'bassa', this.pieghe.u)
        this.luminosi.push(...all.luminosi)
        this.torri = all.torri
      }],
      // pubblico: tutto all'arrivo e alla partenza, a gruppi fuori dalle curve più chiuse
      ['il pubblico', () => {
        const quanti = q.nome === 'alta' ? 1.6 : q.nome === 'media' ? 1.1 : 0.6
        if (pista.ultimo) this.arrivo = allestisciArrivo(sc, pista, this.tavolozza, this.gente, this.luminosi, quanti)
        if (this.gente) {
          if (pista.primo) this.gente.folla(4, 34, [-1, 1], 2, 0.45 * quanti)
          for (const c of [...this.curve].sort((a, b) => a.raggio - b.raggio).slice(0, q.nome === 'bassa' ? 5 : 12)) this.gente.folla(c.apice - 6, c.apice + 6, [-c.verso], 2, 0.42 * quanti)
          for (const o of this.porte) this.gente.folla(o.s - 7, o.s + 9, [-1, 1], 1, 0.4 * quanti)
          this.gente.monta(sc, this.festa, q.ombre > 0, this.suolo, /valsassina|resinelli/.test(pista.dati.id), q.nome === 'bassa' ? 0.5 : 1)
        }
        this.segni = new Segni(sc)
        this.particelle = new Particelle(sc)
      }],
    ]
    for (const [i, [cosa, fai]] of passi.entries()) {
      avanti(i / passi.length, cosa)
      await new Promise((ok) => setTimeout(ok, 0))
      fai()
    }
    avanti(1, 'le ultime cose')
  }

  /** Nel menu lo sfondo è la panoramica vera, un po' sfocata (si riconosce il posto, non le persone). */
  sfondoPanorama(acceso: boolean) {
    const su = acceso && !!this.panorama
    this.scena.background = su ? this.panorama : null
    this.scena.backgroundBlurriness = su ? 0.045 : 0
    this.cielo.visible = !su
  }

  /** Animazioni della scena: onde del lago, nuvole che passano piano. */
  aggiorna(dt: number, occhio?: THREE.Vector3) {
    if (occhio) this.bordo?.aggiorna(dt, occhio)
    this.lago?.aggiorna(dt)
    this.cielo.material.uniforms.time.value += dt
    this.festa.uTempo.value += dt
    this.pieghe.aggiorna(dt)
  }

  /** L'ombra segue l'auto. */
  seguiOmbra(x: number, y: number, z: number) {
    const d = this.dirSole
    this.sole.position.set(x + d.x * 300, y + d.y * 300, z + d.z * 300)
    this.sole.target.position.set(x, y, z)
  }

  /** Ci sono foglie per terra qui? Solo accanto al verde, e non sotto la pioggia o la neve. */
  sollevaFoglie(s: number, d: number) {
    if (this.festa.uBagnato.value > 0.4 || this.festa.uNeve.value > 0.2) return false
    const a = this.pista.a(s), lato = d > 0 ? 1 : -1, o = (a.w / 2 + 6) * lato
    return this.suolo.uso(a.x - a.tz * o, a.z + a.tx * o) !== 'r'
  }

  segno(x: number, y: number, z: number, ruota: number, forza: number) { this.segni.aggiungi(x, y, z, ruota, forza) }
  staccaSegni() { this.segni.stacca() }
  /** Colore dei segni delle gomme (meteo.ts: chiari sulla neve). */
  coloreSegni(r: number, g: number, b: number) { this.segni.colore.setRGB(r, g, b) }

  // ---------------------------------------------------------------- montagne lontane e lago
  private montagne() {
    const foto = this.territorio?.lontano ?? null, monti = this.territorio?.monti
    this.scena.add(monti ? creaMonti(monti, this.pista, foto, this.macchie, this.tavolozza, this.q.nome, this.veste.neve) : this.montagneSemplici(foto))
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
    this.suolo = new Suolo(this.pista.dati, foto, this.q.nome === 'bassa')
    const mat = new THREE.MeshStandardMaterial({ map: foto, color: foto ? '#ffffff' : '#4f7038', roughness: 1, envMapIntensity: 0.6 })
    tinteggia(mat, 'terreno', `
      vec3 F = diffuseColor.rgb;
      vec3 m1 = texture2D(tMacchie, vManP.xz / 47.0).rgb, m2 = texture2D(tMacchie, vManP.zx / 9.0).rgb;
      float m3 = texture2D(tMacchie, vManP.xz / 3.1).r;
      vec3 S = texture2D(tSuolo, vec2((vManP.x - uSuolo.x) / uLati.x, (vManP.z - uSuolo.z) / uLati.z)).rgb;
      float verde = max(smoothstep(0.0, 0.06, (F.g - F.r) / (F.g + F.r + 0.001) + (m1.r - 0.5) * 0.3), smoothstep(0.35, 0.6, S.g));
      vec3 erba = mix(uPrato, uBosco, 0.15 + 0.5 * smoothstep(0.35, 0.65, m1.r)) * (0.86 + 0.28 * m3);
      erba = mix(erba, uBosco * 0.8, m2.g * 0.45);
      // un prato vero non ha un colore solo: zone più verdi dove l'acqua ristagna, paglia sui dossi, terra nuda a chiazze
      float m0 = texture2D(tMacchie, vManP.zx / 173.0 + 0.37).r, m4 = texture2D(tMacchie, vManP.xz / 19.0 + 0.61).r;
      erba *= mix(vec3(1.0), vec3(0.62, 0.9, 0.5), smoothstep(0.46, 0.7, m0 * 0.6 + m4 * 0.4));
      erba *= mix(vec3(1.0), vec3(1.16, 1.06, 0.84), smoothstep(0.54, 0.34, m0 * 0.5 + m1.r * 0.5));
      erba = mix(erba, uTerra * (0.62 + 0.3 * m3), 0.6 * smoothstep(0.62, 0.72, m4 * 0.7 + m3 * 0.3));
      // fili d'erba: grana fine che da lontano sparisce da sola
      float filo = texture2D(tMacchie, vManP.xz / vec2(1.3, 1.9)).g + texture2D(tMacchie, vManP.zx / 0.83).r - 0.5;
      erba *= 1.0 + 0.32 * filo * (1.0 - smoothstep(18.0, 60.0, distance(vManP, cameraPosition)));
      // fuori dai giardini, dove la foto dice «costruito»: erba rada e ghiaia
      vec3 terra = mix(uTerra, uPrato * 0.95, 0.35 + 0.45 * smoothstep(0.35, 0.65, m1.r)) * (0.88 + 0.2 * m3);
      terra = mix(terra, terra * 0.8, m2.b * 0.5);
      diffuseColor.rgb = mix(terra, erba, verde);
      // sottobosco: foglie secche e ombra
      diffuseColor.rgb = mix(diffuseColor.rgb, mix(uBosco * 0.5, uTerra * 0.42, smoothstep(0.4, 0.62, m2.r) * 0.5) * (0.8 + 0.4 * m3), min(S.b * 1.25, 0.88));
      diffuseColor.rgb = mix(uRoccia * (0.8 + 0.4 * m3), diffuseColor.rgb, smoothstep(0.58, 0.68, vManN.y + (m1.r - 0.5) * 0.2));
      // cortili e piazzali: asfalto chiaro con le giunte ogni 4 metri, qualche rattoppo
      vec2 giunta = abs(fract(vManP.xz / 4.0 + 0.5) - 0.5) * 4.0; float largaG = 0.03 + fwidth(vManP.x) + fwidth(vManP.z);
      vec3 cortile = vec3(0.36, 0.345, 0.325) * (0.88 + 0.24 * m1.r) * (0.95 + 0.1 * m3) * (1.0 - 0.12 * (1.0 - smoothstep(0.0, largaG, min(giunta.x, giunta.y))) * (1.0 - smoothstep(0.15, 0.6, largaG)));
      diffuseColor.rgb = mix(diffuseColor.rgb, cortile, smoothstep(0.42, 0.58, S.r + (m3 - 0.5) * 0.1));`,
      { tSuolo: { value: this.suolo.trama }, uSuolo: { value: new THREE.Vector3(this.suolo.x0, 0, this.suolo.z0) }, uLati: { value: new THREE.Vector3(this.suolo.W, 1, this.suolo.H) },
        tMacchie: { value: this.macchie }, uPrato: { value: t.prato }, uBosco: { value: t.bosco }, uTerra: { value: t.terra }, uRoccia: { value: t.roccia } })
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
        .replace('#include <common>', `#include <common>\nvarying vec2 vStrada;\nvarying float vLarg;
float strH(vec2 p) { return fract(sin(dot(p, vec2(63.7, 157.3))) * 31415.927); }
float strR(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(strH(i), strH(i + vec2(1.0, 0.0)), f.x), mix(strH(i + vec2(0.0, 1.0)), strH(i + 1.0), f.x), f.y); }`)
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
          diffuseColor.rgb *= (1.0 - 0.16 * lungoBordo) * (1.0 - 0.09 * ruote) * tono;
          ${this.q.nome === 'bassa' ? 'diffuseColor.rgb *= h > 0.96 ? 0.9 : 1.0;' : `
          float px = fwidth(vStrada.x) + fwidth(s) * 0.5;
          // rappezzi: dove hanno scavato, un rettangolo più scuro col bordo di bitume
          vec2 cR = floor(vec2(vStrada.x / 2.3 + 0.5, s / 9.0)), qR = (fract(vec2(vStrada.x / 2.3 + 0.5, s / 9.0)) - 0.5) * vec2(2.3, 9.0);
          float hR = strH(cR + 3.0), lR = 0.7 + 3.2 * strH(cR + 8.0), dR = max(abs(qR.x) - 0.85, abs(qR.y) - lR * 0.5);
          if (hR > 0.8) { diffuseColor.rgb *= mix(1.0, 0.8 + 0.1 * strH(cR + 5.0), 1.0 - smoothstep(-px, px, dR)); diffuseColor.rgb *= 1.0 - 0.24 * (1.0 - smoothstep(0.03, 0.03 + px + 0.01, abs(dR))) ; }
          // crepe sigillate: linee di bitume che vagano, solo a tratti
          float dove = smoothstep(0.5, 0.62, strR(vec2(s * 0.031, 4.0)));
          if (dove > 0.0 && px < 0.12) {
            // distanza in metri dalla linea (valore diviso pendenza): così la crepa è larga uguale dappertutto
            vec2 pc = vec2(vStrada.x, s) + (vec2(strR(vec2(vStrada.x, s) * 3.7), strR(vec2(s, vStrada.x) * 3.7 + 9.0)) - 0.5) * 0.34;
            vec2 kc = vec2(0.75, 0.17); float c0 = strR(pc * kc + 20.0);
            vec2 gc = vec2(strR((pc + vec2(0.05, 0.0)) * kc + 20.0) - c0, strR((pc + vec2(0.0, 0.05)) * kc + 20.0) - c0) / 0.05;
            float mc = abs(c0 - 0.5) / max(length(gc), 0.12);
            diffuseColor.rgb *= 1.0 - 0.27 * dove * (1.0 - smoothstep(0.012, 0.022 + px, mc)) * (1.0 - smoothstep(0.03, 0.12, px));
          }
          // macchie d'olio al centro della corsia
          float olio = smoothstep(0.7, 0.9, strR(vec2(vStrada.x * 1.4, s * 0.55))) * exp(-pow((d - W * 0.25) / 0.5, 2.0));
          diffuseColor.rgb *= 1.0 - 0.22 * olio;
          // tombini di ghisa: uno ogni ventina di metri, tondi, col loro collare di cemento
          float kT = floor(s / 21.0), hT = strH(vec2(kT, 7.0)); vec2 qT = vec2(vStrada.x - (hT - 0.5) * W * 0.55, s - (kT + 0.2 + 0.6 * strH(vec2(kT, 2.0))) * 21.0);
          float rT = length(qT);
          if (rT < 0.6 && strH(vec2(kT, 11.0)) > 0.25) {
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.3, 0.29, 0.275), (1.0 - smoothstep(0.42, 0.42 + px + 0.01, rT)) * 0.75);
            vec2 g2 = abs(fract(qT * 11.0) - 0.5); float rilievo = step(0.2, max(g2.x, g2.y)) * (1.0 - smoothstep(0.02, 0.08, px));
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.1, 0.098, 0.1) * (1.0 + 0.7 * rilievo), 1.0 - smoothstep(0.32, 0.32 + px + 0.008, rT));
            diffuseColor.rgb *= 1.0 - 0.6 * (1.0 - smoothstep(0.012, 0.02 + px, abs(rT - 0.325)));
            riga *= smoothstep(0.32, 0.34, rT);
          }`}
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.9, 0.9, 0.87), riga);
        }`)
    }
    asfalto.customProgramCacheKey = () => `asfalto-${this.q.nome === 'bassa'}`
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
    const teli = new THREE.Mesh(geo(tr, tuv, tidx), pieghevole(new THREE.MeshStandardMaterial({ map: T.transenna(this.tavolozza.css, p.dati.nome, siglaDi(p.dati), p.dati.gara), roughness: 0.75, side: THREE.DoubleSide }), this.pieghe.u))
    teli.name = 'transenne'
    teli.castShadow = true; teli.receiveShadow = true
    this.scena.add(marciapiede, teli)

    // righe a scacchi di partenza e d'arrivo
    for (const s of [...(p.primo ? [6] : []), ...(p.ultimo ? [p.traguardo] : [])]) {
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
    const { mesh, pareti, tetti, FP, FU } = creaCase(this.pista, facciate, this.q.nome !== 'alta')
    if (mesh.length) this.scena.add(...mesh)
    if (this.gente) {
      const camini = vitaDiStrada(this.scena, this.pista, this.gente, pareti, tetti, this.q.nome === 'bassa' ? 0.45 : this.q.nome === 'media' ? 0.8 : 1)
      // d'inverno i camini fumano (un disegno solo per tutti)
      const fumo = this.stagione === 'inverno' ? fumoCamini(camini, this.festa, this.q.nome === 'alta' ? 150 : this.q.nome === 'media' ? 80 : 40) : null
      if (fumo) this.scena.add(fumo)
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
      const fm = new THREE.MeshStandardMaterial({ map: t, roughness: 0.95 })
      // le foto sono scattate col cielo coperto: un po' di colore e di luce in più
      tinteggia(fm, 'foto', 'diffuseColor.rgb = max(vec3(0.0), mix(vec3(dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11))), diffuseColor.rgb, 1.35)) * 1.3;')
      const vm = new THREE.Mesh(g, fm)
      vm.castShadow = vm.receiveShadow = true
      vm.name = 'facciate'
      this.scena.add(vm)
    }
  }

  // ---------------------------------------------------------------- alberi
  private alberi() {
    const p = this.pista, suolo = this.suolo, leggera = this.q.nome === 'bassa', r = casuale(8)
    const alberi = piantaAlberi(p, suolo, this.q.alberi).filter((a) => !this.cartelli.copre(a.x, a.z, 2.4 * a.k))
    suolo.ombraBosco(alberi)
    // vicino alla strada gli alberi curati (con l'ombra), lontano le sagome
    const raggio = leggera ? 20 : this.q.nome === 'alta' ? 42 : 30
    const vicino = (a: Albero) => { const q = p.a(p.trova(a.x, a.z).s); return Math.hypot(a.x - q.x, a.z - q.z) < raggio }
    const curati: Albero[] = [], lontani: Albero[] = [], col = new THREE.Color()
    for (const a of alberi) {
      if (!vicino(a)) { lontani.push(a); continue }
      if (a.tipo !== 'pioppo') { curati.push(a); continue }
      if (!this.gente) { lontani.push(a); continue }
      const l = 0.85 + r() * 0.3, e = a.k * 0.95
      this.gente.metti('cipresso', a.x, a.y - 0.1, a.z, r() * 6.28, col.setRGB(l * (0.95 + r() * 0.15), l, l * 0.9), e, e * (0.9 + r() * 0.25))
    }
    this.scena.add(...creaBoschi(lontani, this.veste), ...alberiVicini(p, curati, this.veste, this.q))
    this.bordo = new Bordo(p, suolo, this.veste, this.q, (x, z, r) => this.cartelli.copre(x, z, r))
    this.bordo.raggiFra(curati)
    this.scena.add(this.bordo.gruppo)
    if (this.gente) {
      // le siepi: fogliame a macchie chiare e scure
      const foglie = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, envMapIntensity: 0.6 })
      tinteggia(foglie, 'foglie', `
        float m = texture2D(tMacchie, (vManP.xy + vManP.z * 0.7) / 2.6).r + texture2D(tMacchie, (vManP.zy + vManP.x * 0.6) / 0.9).r;
        diffuseColor.rgb *= 0.5 + 1.0 * smoothstep(0.55, 1.45, m);`, { tMacchie: { value: this.macchie } })
      this.scena.add(...creaRecinti(p, suolo, this.gente, foglie, leggera ? 0.5 : 1))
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
      if (p.sullaStrada(x, z) || this.cartelli.posti.some((c) => c.lato === lato && s > c.s - 14 && s < c.s + 2)) { lato = -lato; continue }
      const m = new THREE.Matrix4().compose(new THREE.Vector3(x, a.y + 0.16, z),
        new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.atan2(-nx, -nz)), new THREE.Vector3(1, 1, 1))
      lampioni.push(m)
      lato = -lato
    }
    this.piediLampioni = lampioni.map((m) => new THREE.Vector3().setFromMatrixPosition(m))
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
    // la fine della qualifica: il portale si vede solo quando si corre la qualifica
    if (!p.dati.sigla) { this.qualifica = crea(p.fineQualifica, 'QUALIFICA', 'Fine del tratto cronometrato'); this.qualifica.visible = false }
    if (!p.dati.sigla) { this.tratto = crea(fineTratto(p), 'FINE TRATTO', 'Sfida del giorno'); this.tratto.visible = false }
    if (p.primo) crea(6, 'PARTENZA', `${siglaDi(p.dati)} · ${p.dati.nome}`, true)
    for (const porta of p.dati.porte) {
      const s = p.sPorta(porta)
      this.porte.push({ gruppo: crea(s, porta.nome, p.dati.sigla ? 'Intertempo' : 'Le cose belle del rione'), s })
      // segnaposto sul luogo vero, se è lontano dalla strada
      if (porta.distanza > 15 && !p.dati.sigla) {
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
const COLORE_PEZZO = new THREE.Color()
export class Particelle {
  private max = 700
  private pos = new Float32Array(this.max * 3)
  private vel = new Float32Array(this.max * 3)
  private vita = new Float32Array(this.max)
  private tipo = new Uint8Array(this.max)
  private col = new Float32Array(this.max * 4)
  private dim = new Float32Array(this.max)
  private terra = new Float32Array(this.max)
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
  /** Pezzi che saltano in un urto: del colore dell'auto, neri di plastica e chiari di vetro; cadono e rimbalzano. */
  detriti(x: number, y: number, z: number, vx: number, vz: number, colore: string, forza: number) {
    const c = COLORE_PEZZO.set(colore)
    for (let j = 0; j < 2 + forza * 12; j++) {
      const k = this.i++ % this.max, t = j % 3
      this.pos.set([x, y + 0.35 + Math.random() * 0.4, z], k * 3)
      this.vel.set([vx * 0.55 + (Math.random() - 0.5) * (3 + forza * 6), 1 + Math.random() * (1.5 + forza * 3), vz * 0.55 + (Math.random() - 0.5) * (3 + forza * 6)], k * 3)
      this.vita[k] = 0.9 + Math.random() * 0.8; this.tipo[k] = 7; this.terra[k] = y + 0.04
      this.col.set(t === 0 ? [c.r, c.g, c.b, 1] : t === 1 ? [0.02, 0.02, 0.025, 1] : [0.75, 0.82, 0.88, 0.9], k * 4); this.dim[k] = (t === 2 ? 0.05 : 0.09) + Math.random() * 0.07
    }
  }
  /** Una foglia secca: alzata dalle ruote, o che cade da un albero (`giù`). Colori dell'autunno. */
  foglia(x: number, y: number, z: number, vx: number, vz: number, giù = false) {
    const k = this.i++ % this.max
    this.pos.set([x, y + 0.1, z], k * 3)
    this.vel.set([vx + (Math.random() - 0.5) * 2.4, giù ? -0.7 : 1.2 + Math.random() * 2.2, vz + (Math.random() - 0.5) * 2.4], k * 3)
    this.vita[k] = giù ? 5 : 1.3 + Math.random() * 0.9; this.tipo[k] = 6
  }
  /** (vx, vz) = velocità dell'auto: strusciando le scintille partono nel suo verso, a ventaglio stretto. */
  scintille(x: number, y: number, z: number, forza: number, vx?: number, vz = 0) {
    const largo = vx === undefined ? 9 : 3.4
    for (let j = 0; j < (vx === undefined ? 10 + forza * 30 : 2 + forza * 16); j++) {
      const k = this.i++ % this.max
      this.pos.set([x, y + 0.4, z], k * 3)
      const q = 0.35 + Math.random() * 0.5
      this.vel.set([(vx ?? 0) * q + (Math.random() - 0.5) * largo, Math.random() * (vx === undefined ? 5 : 2.6), vz * q + (Math.random() - 0.5) * largo], k * 3)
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
      } else if (this.tipo[k] === 7) {
        this.vel[k * 3 + 1] -= 12 * dt
        if (this.pos[k * 3 + 1] < this.terra[k]) { this.pos[k * 3 + 1] = this.terra[k]; this.vel[k * 3 + 1] *= -0.35; this.vel[k * 3] *= 0.6; this.vel[k * 3 + 2] *= 0.6 }
        this.col[k * 4 + 3] = Math.min(1, v * 4)
      } else if (this.tipo[k] === 6) {
        // la foglia plana: rallenta subito e ondeggia
        for (let a = 0; a < 3; a += 2) this.vel[k * 3 + a] = this.vel[k * 3 + a] * (1 - dt * 1.3) + Math.sin(v * 7 + k + a) * dt * 2.6
        this.vel[k * 3 + 1] = Math.max(-0.9, this.vel[k * 3 + 1] - 3.2 * dt)
        const l = this.luce, t = k % 4
        this.col.set([[0.62, 0.42, 0.66, 0.36][t] * l, [0.34, 0.2, 0.45, 0.24][t] * l, [0.08, 0.06, 0.12, 0.08][t] * l, Math.min(1, v * 3)], k * 4); this.dim[k] = 0.16 + (k % 3) * 0.03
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
