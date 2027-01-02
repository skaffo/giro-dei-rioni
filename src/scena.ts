// La scena 3D di una tappa: cielo e sole, montagne vere, terreno, strada con transenne,
// case, alberi, lampioni e le porte dei luoghi. L'allestimento della gara (archi, LED, torri faro,
// cordoli, fumogeni) sta in evento.ts.

import { Gallerie } from './gallerie'
import * as THREE from 'three'
import { Sky } from 'three/examples/jsm/objects/Sky.js'

/** il massimo del cielo nella mappa dei riflessi (vedi sotto) */
const TETTO_CIELO = 6
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { creaCase } from './case'
import { creaMonti, RUMORE, spostamento } from './monti'
import { creaForesta } from './foresta'
import { creaPaesi } from './paesi'
import { alberiVicini, Bordo } from './bosco'
import { Cartelli } from './cartelli'
import { quotaNeve } from './neve-vera'
import { stagione, VESTI, type Stagione, type Veste } from './stagioni'
import { creaBoschi, creaRecinti, piantaAlberi, Suolo, type Albero } from './suolo'
import { creaArredo, lampioniVeri, type Oggetto } from './arredo'
import { alberiOsm, areeOsm, elettrodottiOsm, lineeOsm, recintiVeri } from './recinti'
import { elettrodotti } from './elettrodotti'
import { parcheggiVeri } from './parcheggi'
import { mercato } from './mercato'
import { riva } from './riva'
import { segnaCurve, type Curva } from './curve'
import { siglaDi, type Pista } from './pista'
import type { Territorio } from './territorio'
import { dettiDi } from './detti'
import { RIONI } from './rioni'
import { fineTratto } from './giorno'
import { creaLago, type Lago } from './lago'
import { caricaFerrovie, creaFerrovia, suiBinari, tratti, type Ferrovia } from './ferrovia'
import { creaFunivia, type Funivia } from './funivia'
import { fumoCamini } from './fumo'
import { Pieghe, pieghevole } from './transenne'
import { bordiDi, creaGuardrail } from './bordi'
import { creaProtezioni, riparoIn, scegliProtezioni, type Protezione } from './protezioni'
import { allestisci, arcoGonfiabile, catarifrangente, portaleLED, tavolozza, tinteggia, uniformiEvento, type Allestimento, type Luminoso, type Tavolozza } from './evento'
import { fareStrada, fondoDi, type Fondo } from './strada'
import * as T from './trame'
import { allestisciArrivo, type Arrivo } from './arrivo'
import { Gente, type Ambiente } from './gente'
import { vitaDiStrada } from './strada-viva'
import { Attivita3D } from './attivita'
import type { Parete } from './strada-viva'
import { Uccelli } from './uccelli'
import { Pipistrelli, pipistrelliFuori } from './pipistrelli'
import { Lucciole, luccioleFuori } from './lucciole'
import { soleDelGiorno } from './luna'
import { appendiLuminarie, tempoDiLuminarie } from './luminarie'
import { Elicotteri } from './elicotteri'

/** Facciate vere ritagliate dalle foto di Mapillary (scripts/facciate-mapillary.py). */
export interface Facciate {
  trama: THREE.Texture | null
  muri: { k: string; n: number; r: ([number, number, number, number] | null)[] }[]
  /** colori degli intonaci visti nelle foto: [x, z, '#rrggbb'] */
  colori: [number, number, string][]
}

export interface Qualità { ombre: number; alberi: number; pixel: number; nome: 'alta' | 'media' | 'bassa'
  /** la grafica minima dei telefoni deboli (minima.ts) */
  minima?: boolean
  /** quanti modelli d'auto diversi in griglia: ognuno è un megabyte da scaricare e una trama in memoria */
  modelli: number   /** ombreggiatura ambientale: falso se su questo computer si è già dovuta togliere */
  ao?: boolean
}

/** Il prato della grafica minima: due letture invece di dodici, gli stessi colori da lontano. */
const TERRENO_MINIMO = `
      vec3 F = diffuseColor.rgb;
      vec3 m1 = texture2D(tMacchie, vManP.xz / 47.0).rgb;
      vec3 S = texture2D(tSuolo, vec2((vManP.x - uSuolo.x) / uLati.x, (vManP.z - uSuolo.z) / uLati.z)).rgb;
      float verde = max(smoothstep(0.0, 0.06, (F.g - F.r) / (F.g + F.r + 0.001) + (m1.r - 0.5) * 0.3), smoothstep(0.35, 0.6, S.g));
      vec3 erba = mix(uPrato, uBosco, 0.15 + 0.5 * smoothstep(0.35, 0.65, m1.r)) * (0.9 + 0.2 * m1.g);
      vec3 terra = mix(uTerra, uPrato * 0.95, 0.35 + 0.45 * smoothstep(0.35, 0.65, m1.r));
      diffuseColor.rgb = mix(terra, erba, verde);
      diffuseColor.rgb = mix(diffuseColor.rgb, uBosco * 0.5, min(S.b * 1.25, 0.88));
      diffuseColor.rgb = mix(uRoccia * (0.8 + 0.4 * m1.g), diffuseColor.rgb, smoothstep(0.58, 0.68, vManN.y + (m1.r - 0.5) * 0.2));
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.36, 0.345, 0.325) * (0.88 + 0.24 * m1.r), smoothstep(0.42, 0.58, S.r) * smoothstep(0.6, 0.76, vManN.y));`

// generatore pseudocasuale con seme: la scena è sempre uguale
function casuale(seme: number) {
  return () => { seme = (seme * 1664525 + 1013904223) >>> 0; return seme / 4294967296 }
}

// oltre gli alberi veri (foresta.ts) il bosco continua dipinto, chioma per chioma, dove dal satellite c'è bosco davvero
const BOSCO_LONTANO = `
      moG = vec2(0.0);
      float via = smoothstep(150.0, 330.0, distance(vManP, cameraPosition));
      if (via > 0.0) {
        vec3 M = texture2D(tColori, (vManP.xz + uDove.xz) / 34000.0 + 0.5).rgb, n1 = moR(vManP.xz / 34.0), n2 = moR(vManP.xz / 10.0 + 1.7); float mac = n1.x - 0.5, px = sqrt(length(dFdx(vManP)) * length(dFdy(vManP)));
        float fitto = smoothstep(0.5, 0.68, M.r + mac * 0.3) * smoothstep(0.76, 0.62, M.b + mac * 0.3) * (1.0 - smoothstep(0.3, 0.5, S.r)) * via, aghi = smoothstep(0.32, 0.16, M.b + mac * 0.2), vc = 1.0 - smoothstep(0.2, 0.62, px / 9.0);
        if (fitto > 0.01) {
          vec4 c = moChioma(vManP.xz / 9.0 + (n2.yz - n1.yz) * 0.16); float tondo = 1.0 - smoothstep(0.0, 0.44, c.z); moG = c.xy * 1.1 * tondo * vc * fitto;
          vec3 bosco = mix(uBosco, uPrato * vec3(0.86, 0.96, 0.72), 0.26 + mac * 0.3) * mix(vec3(1.0), vec3(0.5, 0.66, 0.6), aghi) * (0.72 + 0.66 * M.g) * mix(0.8, mix(0.34, 1.16, tondo) * (0.76 + 0.5 * c.w), vc);
          diffuseColor.rgb = mix(diffuseColor.rgb, bosco, fitto);
        }
      }`

/** I detti della tappa; il primo cartellone è il saluto a chi abita nel rione, col soprannome in dialetto. */
const cartelliDi = (d: Pista['dati']): [string, string][] => {
  const detti = dettiDi(d.numero ?? [...d.id].reduce((a, l) => a + l.charCodeAt(0), 0)), g = RIONI[d.id]?.gente
  return g ? [[`Forza ${g[0]}!`, `Così si chiama chi è di ${d.nome}`], ...detti.slice(1)] : detti
}

export class Scena {
  readonly scena = new THREE.Scene()
  /** le gallerie vere della strada, se ce ne sono (gallerie.ts) */
  gallerie: Gallerie | null = null
  readonly sole: THREE.DirectionalLight
  readonly dirSole = new THREE.Vector3()
  qualifica: THREE.Group | null = null
  /** fine del tratto nella sfida del giorno (giorno.ts, fineTratto): si vede solo lì */
  tratto: THREE.Group | null = null
  readonly porte: { gruppo: THREE.Group; s: number }[] = []
  /** curve strette segnate con frecce e cartelli (curve.ts) */
  curve!: Curva[]
  private segni!: Segni
  private tracce!: Tracce
  /** com'è l'asfalto punto per punto: vie, curve, frenate, conche */
  fondo!: Fondo
  particelle!: Particelle
  private cielo: Sky
  private panorama: THREE.Texture | null = null
  /** l'acqua, le luci delle sponde, le vele e il battello (lago.ts) */
  lago: Lago | null = null
  ferrovia: Ferrovia | null = null
  attivita: Attivita3D | null = null
  /** i muri disegnati delle case (case.ts), per chi ci deve appoggiare qualcosa */
  pareti: Parete[] = []
  funivia: Funivia | null = null
  private binari: ((x: number, z: number) => boolean) | null = null
  private piediLampioni: THREE.Vector3[] = []
  /** i colori della tappa, dal colore del rione (evento.ts) */
  readonly tavolozza: Tavolozza
  /** notte, bagnato e tempo per i pezzi luminosi dell'allestimento (li scrive meteo.ts) */
  readonly festa = uniformiEvento()
  /** gomme e paglia al posto delle transenne all'esterno delle curve veloci (protezioni.ts) */
  protezioni: Protezione[] = []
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
  uccelli: Uccelli | null = null
  pipistrelli: Pipistrelli | null = null
  lucciole: Lucciole | null = null
  luminarie: { vie: number; lampadine: number } | null = null
  elicotteri: Elicotteri | null = null
  readonly veste: Veste = VESTI[this.stagione]
  /** i detti a bordo strada (cartelli.ts), l'erba e il bosco da vicino (bosco.ts) */
  cartelli!: Cartelli
  bordo: Bordo | null = null
  /** Quanto tira il vento (meteo.ts): piega l'erba dei bordi. */
  soffio(v: number) { if (this.bordo) this.bordo.vento.value = v }
  private suolo!: Suolo

  constructor(readonly pista: Pista, renderer: THREE.WebGLRenderer, readonly q: Qualità, private arredo: Oggetto[] = [], private facciate: Facciate | null = null, panorama: THREE.Texture | null = null, readonly territorio: Territorio | null = null, ambiente: Ambiente | null = null) {
    const sc = this.scena
    this.tavolozza = tavolozza(pista.dati.colore, this.veste)

    // ---- cielo e luce: il sole dov'è davvero sopra Lecco (luna.ts: adesso, o il mezzogiorno di oggi se è basso); il
    // cielo che si vede lo disegna meteo.ts, questo serve ai riflessi
    this.dirSole.copy(soleDelGiorno('giorno'))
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
    // nel cielo dei riflessi il disco del sole (e l'alone attorno) si tiene basso: il sole vero sulla lamiera lo fa già
    // la luce diretta, e quel disco, migliaia di volte più chiaro del cielo, sulle carrozzerie lucide col sole davanti
    // diventava una macchia bianca che il bloom allargava su tutto il tetto
    c2.material.fragmentShader = c2.material.fragmentShader.replace('gl_FragColor = vec4( texColor, 1.0 );',
      `float cimaC = max(texColor.r, max(texColor.g, texColor.b)); if (cimaC > ${TETTO_CIELO.toFixed(1)}) texColor *= ${TETTO_CIELO.toFixed(1)} / cimaC;\n\t\t\tgl_FragColor = vec4( texColor, 1.0 );`)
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
  async monta(avanti: (f: number, cosa: string) => void, pausa = 0) {
    // le ferrovie vere: si leggono prima, così boschi e alberi non crescono sui binari
    const fd = await caricaFerrovie(), binari = fd ? tratti(fd, this.pista) : []
    this.binari = binari.length ? suiBinari(binari) : null
    const sc = this.scena, pista = this.pista, q = this.q, passi: [string, () => void][] = [
      ['le montagne', () => this.montagne()],
      ['i prati', () => this.terreno()],
      ['le strade', () => {
        this.curve = segnaCurve(sc, pista)
        this.strada()
        const frecce = sc.getObjectByName('frecce-curve') as THREE.InstancedMesh | undefined
        if (frecce) catarifrangente(frecce.material as THREE.MeshStandardMaterial, this.festa, 0.75)
        this.altreStrade()
        const rip = creaProtezioni(pista, this.protezioni, this.pieghe.u, q.ombre > 0, (x, z) => pista.quotaTerreno(x, z) + 0.12, (x, z) => this.gente?.dentroCasa(x, z) ?? false, q.nome === 'bassa')
        sc.add(rip.gruppo)
        for (const o of rip.ingombri) this.gente?.occupa(o.x, o.z, o.r)
        // i detti lecchesi, prima degli alberi: davanti ai cartelloni non se ne piantano
        const d = pista.dati
        this.cartelli = new Cartelli(pista, this.curve, T.cartelloni(this.tavolozza.css, cartelliDi(d)), q.ombre > 0)
        if (this.cartelli.mat) this.luminosi.push({ mat: this.cartelli.mat, giorno: 0.12, notte: 0.26 })
        sc.add(this.cartelli.gruppo)
      }],
      ['le case', () => this.case(this.facciate)],
      ['gli alberi', () => this.alberi()],
      ['i boschi', () => { const m = this.territorio?.monti, a = sc.getObjectByName('montagne')?.userData.altezza; if (m && a && q.nome !== 'bassa') creaForesta(sc, pista, m, a, this.tavolozza, this.festa, q.nome, this.veste.spoglie > 0.5 ? (L) => sc.add(...creaBoschi(L.map((a) => ({ ...a, tipo: 'chioma' as const, bosco: true })), this.veste)) : undefined, this.binari ?? undefined) }],
      ['i lampioni', () => { this.lampioni(this.arredo); creaArredo(sc, pista, this.arredo); this.portali() }],
      ['la ferrovia', () => { this.ferrovia = creaFerrovia(sc, binari, q.nome === 'bassa'); if (fd) this.funivia = creaFunivia(sc, fd.funivia, this.pista, q.nome === 'bassa', sc.getObjectByName('montagne')?.userData.altezza) }],
      ['le gallerie', () => { if (pista.gallerie.length) this.gallerie = new Gallerie(sc, pista, q.nome === 'bassa' || !!q.minima) }],
      ['il lago', () => { this.lago = creaLago(sc, pista, q, this.territorio?.onde ?? null, this.territorio?.lontano ?? null, this.piediLampioni, q.ombre > 0) }],
      ['le transenne', () => {
        const all = allestisci(sc, pista, this.curve, this.tavolozza, this.festa, q.nome === 'bassa', this.pieghe.u)
        this.luminosi.push(...all.luminosi)
        this.torri = all.torri
      }],
      // pubblico: tutto all'arrivo e alla partenza, a gruppi fuori dalle curve più chiuse
      ['il pubblico', () => {
        const quanti = q.nome === 'alta' ? 1.6 : q.nome === 'media' ? 1.1 : q.minima ? 0.3 : 0.6
        // gli elicotteri prima del pubblico: attorno a quello del soccorso non ci sta nessuno
        this.elicotteri = new Elicotteri(sc, pista, (x, z, r) => this.gente?.libero(x, z, r) ?? true, q.ombre > 0)
        const fermo = this.elicotteri.fermo; if (fermo) this.gente?.occupa(fermo.x, fermo.z, 10)
        if (pista.ultimo) this.arrivo = allestisciArrivo(sc, pista, this.tavolozza, this.gente, this.luminosi, quanti)
        if (this.gente) {
          if (pista.primo) this.gente.folla(4, 34, [-1, 1], 2, 0.45 * quanti)
          for (const c of [...this.curve].sort((a, b) => a.raggio - b.raggio).slice(0, q.minima ? 3 : q.nome === 'bassa' ? 5 : 12)) this.gente.folla(c.apice - 6, c.apice + 6, [-c.verso], 2, 0.42 * quanti)
          for (const o of this.porte) this.gente.folla(o.s - 7, o.s + 9, [-1, 1], 1, 0.4 * quanti)
          this.gente.monta(sc, this.festa, q.ombre > 0, this.suolo, /valsassina|resinelli|morterone/.test(pista.dati.id), q.minima ? 0.25 : q.nome === 'bassa' ? 0.5 : 1)
        }
        this.uccelli = new Uccelli(sc, pista, this.festa, this.stagione, q.nome === 'bassa')
        // i pipistrelli attorno ai lampioni, nei mesi in cui non dormono (pipistrelli.ts)
        if (!q.minima && pipistrelliFuori(this.stagione)) this.pipistrelli = new Pipistrelli(sc, this.piediLampioni, this.festa, q.nome === 'bassa' ? 4 : 9)
        // le lucciole nelle sere di fine maggio, giugno e inizio luglio (lucciole.ts)
        if (!q.minima && luccioleFuori()) this.lucciole = new Lucciole(sc, pista, (x, z) => this.suolo.verde(x, z), bordiDi(pista).paese, this.festa, q.nome === 'bassa' ? 70 : 180, q.pixel)
        this.segni = new Segni(sc, this.q.nome === 'bassa' ? 2400 : 6000)
        this.tracce = new Tracce(sc, this.q.nome === 'bassa' ? 5000 : 16000)
        this.particelle = new Particelle(sc)
      }],
    ]
    for (const [i, [cosa, fai]] of passi.entries()) {
      avanti(i / passi.length, cosa)
      await new Promise((ok) => setTimeout(ok, pausa))
      fai()
    }
    avanti(1, 'le ultime cose')
    await new Promise((ok) => setTimeout(ok, 0))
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
    this.attivita?.aggiorna(dt, this.festa.uNotte.value)
    if (occhio) { this.ferrovia?.aggiorna(dt, occhio, this.festa.uNotte.value); this.funivia?.aggiorna(dt, occhio, this.festa.uNotte.value) }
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

  /** Il segno nero della gomma che slitta o frena forte. Sull'asfalto bagnato quasi non resta (l'acqua tiene la gomma
   *  fredda e lava via), sulla neve non c'è gomma che tocchi l'asfalto: lì la traccia la fanno le impronte (`impronta`). */
  segno(x: number, y: number, z: number, ruota: number, forza: number) {
    const neve = this.festa.uNeve.value, bagnato = this.festa.uBagnato.value
    this.segni.aggiungi(x, y, z, ruota, neve > 0.35 ? 0 : forza * (1 - 0.85 * bagnato))
  }
  /** Le impronte di ogni ruota sulla neve e la scia dove le gomme spostano l'acqua (main.ts, per le auto vicine).
   *  `slitta` allarga e scurisce l'impronta: una derapata sulla neve spazza via più neve. */
  impronta(x: number, y: number, z: number, ruota: number, slitta: number) {
    const neve = this.festa.uNeve.value, bagnato = this.festa.uBagnato.value
    if (slitta < 0) this.tracce.aggiungi(x, y, z, ruota, 0, 0, 1)
    else if (neve > 0.25) this.tracce.aggiungi(x, y, z, ruota, 2, Math.min(1, (neve - 0.25) * 2.2) * (0.75 + 0.25 * slitta), 1 + slitta * 0.8)
    else if (bagnato > 0.35) this.tracce.aggiungi(x, y, z, ruota, 1, Math.min(1, (bagnato - 0.35) * 2) * (0.8 + 0.2 * slitta), 1.05)
    else this.tracce.aggiungi(x, y, z, ruota, 0, 0, 1)
  }
  staccaSegni() { this.segni.stacca(); this.tracce.stacca() }
  aggiornaTracce() { this.tracce?.aggiorna() }

  // ---------------------------------------------------------------- montagne lontane e lago
  private montagne() {
    const foto = this.territorio?.lontano ?? null, monti = this.territorio?.monti
    if (!monti || this.q.minima) { this.scena.add(this.montagneSemplici(foto)); return }
    const m = creaMonti(monti, this.pista, this.tavolozza, this.q.nome, this.veste.neve); this.scena.add(m)
    // la quota della neve vera di adesso sui monti intorno (Open-Meteo); senza rete resta quella della stagione
    void quotaNeve().then((q) => { if (q !== null) m.userData.neve(Math.max(400, q)) }) // mai fin dentro la tappa, che ha il suo manto (meteo.ts)
    if (this.territorio?.paesi) m.userData.paesi(creaPaesi(this.scena, this.pista, this.territorio.paesi, m.userData.altezza, this.festa, this.q.nome))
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
    const monti = this.q.nome === 'bassa' ? null : this.territorio?.monti, [ox, oz] = monti ? spostamento(monti, this.pista.dati.origine) : [0, 0]
    tinteggia(mat, this.q.minima ? 'terreno-minimo' : 'terreno', this.q.minima ? TERRENO_MINIMO : `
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
      erba = mix(erba, uTerra * (0.62 + 0.3 * m3), 0.4 * smoothstep(0.66, 0.76, m4 * 0.7 + m3 * 0.3));
      // a grandi macchie (un prato, un campo): verde fresco dove è concimato, oliva, giallino dove il gelo l'ha bruciato
      float m5 = texture2D(tMacchie, vManP.xz / 83.0 + 0.13).g, m6 = texture2D(tMacchie, vManP.zx / 31.0 + 0.71).b;
      erba *= mix(vec3(0.9, 1.07, 0.82), vec3(1.08, 1.03, 0.8), smoothstep(0.3, 0.7, m5));
      // trifoglio e muschio: chiazze di qualche metro più scure e più verdi
      erba *= mix(vec3(1.0), vec3(0.8, 0.92, 0.72), smoothstep(0.6, 0.75, m6) * 0.8);
      // all'ombra dei muri e sui pendii a nord resta più scuro e umido
      erba *= 0.92 + 0.08 * smoothstep(-0.3, 0.3, vManN.z);
      // fili d'erba: grana fine che da lontano sparisce da sola (e da lontano non si legge nemmeno)
      float vicinoT = 1.0 - smoothstep(18.0, 60.0, distance(vManP, cameraPosition));
      if (vicinoT > 0.0) { float filo = texture2D(tMacchie, vManP.xz / vec2(1.3, 1.9)).g + texture2D(tMacchie, vManP.zx / 0.83).r - 0.5; erba *= 1.0 + 0.32 * filo * vicinoT; }
      // fuori dai giardini, dove la foto dice «costruito»: erba rada e ghiaia
      vec3 terra = mix(uTerra, uPrato * 0.95, 0.35 + 0.45 * smoothstep(0.35, 0.65, m1.r)) * (0.88 + 0.2 * m3);
      terra = mix(terra, terra * 0.8, m2.b * 0.5);
      diffuseColor.rgb = mix(terra, erba, verde);
      // sottobosco: foglie secche e ombra
      diffuseColor.rgb = mix(diffuseColor.rgb, mix(uBosco * 0.5, uTerra * 0.42, smoothstep(0.4, 0.62, m2.r) * 0.5) * (0.8 + 0.4 * m3), min(S.b * 1.25, 0.88)${monti ? ' * (1.0 - smoothstep(0.58, 0.72, texture2D(tColori, (vManP.xz + uDove.xz) / 34000.0 + 0.5).b))' : ''}); // niente ombra dove la foresta non c'è
      // dove il pendio è troppo ripido per l'erba (oltre i 45° circa) e dove la strada è tagliata nel monte: il calcare
      // grigio a banchi delle Grigne e del Resegone, coi giunti degli strati, le fessure, le colate scure dell'acqua, la
      // ruggine del ferro e il muschio sulle cenge. Disegnato sulla parete (la quota è l'asse verticale), fine da vicino
      float ripidoT = 1.0 - smoothstep(0.6, 0.72, vManN.y + (m1.r - 0.5) * 0.2);
      if (ripidoT > 0.0) {
        vec3 Na = abs(vManN); vec2 rp = Na.x > Na.z ? vManP.zy : vManP.xy;
        float fv = 1.0 - smoothstep(0.25, 1.0, length(fwidth(rp)));
        float storto = texture2D(tMacchie, rp / 37.0).r * 2.6;
        float banchi = texture2D(tMacchie, vec2(rp.x / 23.0, (rp.y + storto) / 2.9)).r, strati = texture2D(tMacchie, vec2(rp.x / 5.0, (rp.y + storto) / 0.7) + 0.4).g;
        float fessure = texture2D(tMacchie, vec2(rp.x / 1.9 + storto * 0.2, rp.y / 11.0) + 0.2).b, colate = texture2D(tMacchie, vec2(rp.x / 3.3, rp.y / 29.0) + 0.7).r;
        float grana = texture2D(tMacchie, rp / 0.6 + 0.9).g, giunto = abs(fract((rp.y + storto) / 1.4) - 0.5);
        float luce = 0.64 + 0.34 * (banchi - 0.5) + fv * (0.26 * (strati - 0.5) + 0.22 * (grana - 0.5));
        luce *= 1.0 - 0.3 * fv * smoothstep(0.24, 0.17, fessure) - 0.3 * smoothstep(0.62, 0.84, colate);
        luce *= 1.0 - 0.22 * fv * smoothstep(0.45, 0.7, strati) * (1.0 - smoothstep(0.0, 0.05 + length(fwidth(rp)) * 0.8, 0.5 - giunto));
        vec3 roccia = mix(uRoccia, vec3(dot(uRoccia, vec3(0.333))), 0.5) * 1.3 * luce;
        roccia *= mix(vec3(1.0), vec3(1.13, 0.97, 0.78), smoothstep(0.58, 0.8, banchi) * 0.55);
        roccia = mix(roccia, uBosco * (0.62 + 0.3 * m3), smoothstep(0.58, 0.8, m1.g * 0.6 + colate * 0.4) * 0.6 * smoothstep(0.25, 0.6, vManN.y));
        // dove la foto vede verde il pendio ripido è bosco: sottobosco di foglie e terra, con gli spuntoni di roccia
        vec3 sotto = mix(uBosco * 0.5, uTerra * 0.42, smoothstep(0.35, 0.65, m2.r) * 0.45) * (0.74 + 0.44 * m3) * mix(vec3(1.0), vec3(0.82, 0.95, 0.7), smoothstep(0.5, 0.7, m1.b));
        roccia = mix(roccia, sotto, verde * (1.0 - smoothstep(0.58, 0.72, banchi + (m3 - 0.5) * 0.2)));
        diffuseColor.rgb = mix(diffuseColor.rgb, roccia, ripidoT);
      }
      // cortili e piazzali: asfalto chiaro con le giunte ogni 4 metri, qualche rattoppo
      vec2 giunta = abs(fract(vManP.xz / 4.0 + 0.5) - 0.5) * 4.0; float largaG = 0.03 + fwidth(vManP.x) + fwidth(vManP.z);
      vec3 cortile = vec3(0.36, 0.345, 0.325) * (0.88 + 0.24 * m1.r) * (0.95 + 0.1 * m3) * (1.0 - 0.12 * (1.0 - smoothstep(0.0, largaG, min(giunta.x, giunta.y))) * (1.0 - smoothstep(0.15, 0.6, largaG)));
      diffuseColor.rgb = mix(diffuseColor.rgb, cortile, smoothstep(0.42, 0.58, S.r + (m3 - 0.5) * 0.1) * smoothstep(0.6, 0.76, vManN.y));${monti ? BOSCO_LONTANO : ''}`,
      { tSuolo: { value: this.suolo.trama }, uSuolo: { value: new THREE.Vector3(this.suolo.x0, 0, this.suolo.z0) }, uLati: { value: new THREE.Vector3(this.suolo.W, 1, this.suolo.H) },
        tMacchie: { value: this.macchie }, uPrato: { value: t.prato }, uBosco: { value: t.bosco }, uTerra: { value: t.terra }, uRoccia: { value: t.roccia }, ...(monti && { tColori: { value: monti.colori }, uDove: { value: new THREE.Vector3(ox, 0, oz) } }) })
    if (monti) {
      const prima = mat.onBeforeCompile, chiave = mat.customProgramCacheKey()
      mat.onBeforeCompile = (sh, r) => { prima.call(mat, sh, r); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>${RUMORE}`).replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize(normal - (viewMatrix * vec4(moG.x, 0.0, moG.y, 0.0)).xyz);') }
      mat.customProgramCacheKey = () => `${chiave}-bosco`
    }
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
    // l'asfalto lo fa strada.ts; qui il pezzo di pietra, con le uv in metri (di lato, lungo)
    const pi = { P: [] as number[], U: [] as number[], I: [] as number[] }
    const marc: number[] = [], muv: number[] = [], midx: number[] = []
    const tr: number[] = [], tuv: number[] = [], tidx: number[] = [], bidx: number[] = []
    const pr = (this.protezioni = scegliProtezioni(p))
    // fuori dai paesi la banchina al posto del marciapiede e, sopra le scarpate, il guardrail (bordi.ts)
    const bordi = bordiDi(p), fuori = (i: number) => !bordi.paese[i]
    // nelle curve della gara, all'esterno, la transenna resta anche davanti al guardrail (lì c'è l'allestimento: LED, cartelli)
    const curva = (s: number, l: number) => (this.curve ?? []).some((c) => -c.verso === l && s >= c.s0 - 12 && s <= c.s1 + 12)
    const transenna = (i: number, l: number) => !bordi.guard[l > 0 ? 1 : 0][i] || curva(p.S[i], l)
    for (let i = 0; i < n; i++) {
      const nx = -p.TZ[i], nz = p.TX[i], w = p.W[i] / 2, x = p.X[i], y = p.Y[i], z = p.Z[i], s = p.S[i]
      // un tratto è di pietra se lo è uno dei suoi due estremi
      const base = pi.P.length / 3
      pi.P.push(x - nx * w, y + 0.02, z - nz * w, x + nx * w, y + 0.02, z + nz * w)
      pi.U.push(-w, s, w, s)
      if (i < n - 1 && (diPietra(s) || diPietra(p.S[i + 1]))) pi.I.push(base, base + 1, base + 2, base + 1, base + 3, base + 2)
      // marciapiede: bordo verticale (cordolo), piano, scarpata verso il terreno (per lato)
      for (const lato of [-1, 1]) {
        const a = w, b = w + 1.1
        const X = (d: number) => x + nx * d * lato, Z = (d: number) => z + nz * d * lato
        if (fuori(i)) {
          // banchina: a filo dell'asfalto, appena in discesa verso il prato
          marc.push(X(a), y + 0.015, Z(a), X(a + 0.04), y + 0.02, Z(a + 0.04), X(b), y - 0.06, Z(b), X(b + 0.3), y - 0.8, Z(b + 0.3))
          muv.push(0, s / 2, 0.02, s / 2, 0.8, s / 2, 1, s / 2)
        } else {
          marc.push(X(a), y + 0.02, Z(a), X(a), y + 0.16, Z(a), X(b), y + 0.16, Z(b), X(b + 0.3), y - 0.8, Z(b + 0.3))
          muv.push(0, s / 2, 0.1, s / 2, 1, s / 2, 1.2, s / 2)
        }
        // transenna a 25 cm dal bordo, appoggiata sul marciapiede o sulla banchina
        const d = w + 0.25, piede = fuori(i) ? y + 0.01 : y + 0.16
        tr.push(X(d), piede, Z(d), X(d), piede + 0.94, Z(d))
        tuv.push((-lato * s) / 16, 0, (-lato * s) / 16, 1) // a destra al contrario, così le scritte si leggono
      }
      if (i < n - 1) {
        for (let lato = 0; lato < 2; lato++) {
          const b = i * 8 + lato * 4, c = b + 8
          const lista = fuori(i) && fuori(i + 1) ? bidx : midx
          const f = (q: number[]) => lista.push(...(lato === 0 ? q : [q[0], q[2], q[1]]))
          f([b, b + 1, c]); f([b + 1, c + 1, c])
          f([b + 1, b + 2, c + 1]); f([b + 2, c + 2, c + 1])
          f([b + 2, b + 3, c + 2]); f([b + 3, c + 3, c + 2])
          const t = i * 4 + lato * 2, t2 = t + 4, l = lato ? 1 : -1
          // dove ci sono gomme o paglia la transenna non c'è
          // in galleria niente transenne della gara: c'è il marciapiede di servizio col suo gradino, poi il muro (gallerie.ts)
          if (p.galleria(p.S[i], 1) && p.galleria(p.S[i + 1], 1)) continue
          if (!(riparoIn(pr, p.S[i], l) && riparoIn(pr, p.S[i + 1], l)) && (transenna(i, l) || transenna(i + 1, l))) tidx.push(t, t2, t + 1, t + 1, t2, t2 + 1)
        }
      }
    }
    const geo = (P: number[], U: number[], I: number[]) => {
      const g = new THREE.BufferGeometry()
      g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3))
      g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2))
      g.setIndex(I); g.computeVertexNormals(); return g
    }
    this.fondo = fondoDi(p)
    this.scena.add(fareStrada(p, this.fondo, diPietra, this.q.nome))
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
    if (bidx.length) {
      const m = new THREE.Mesh(geo(marc, muv, bidx), new THREE.MeshStandardMaterial({ map: T.banchina(), roughness: 0.97, side: THREE.DoubleSide }))
      m.receiveShadow = true; m.name = 'banchina'; this.scena.add(m)
    }
    // il guardrail, dove non ci sono gomme o paglia davanti
    for (const [k, l] of [[0, -1], [1, 1]] as const) for (let i = 0; i < n; i++) if (riparoIn(pr, p.S[i], l)) bordi.guard[k][i] = 0
    creaGuardrail(this.scena, p, bordi, 0.42, this.q.nome === 'bassa')
    const teli = new THREE.Mesh(geo(tr, tuv, tidx), pieghevole(new THREE.MeshStandardMaterial({ map: T.transenna(this.tavolozza.css, p.dati.nome, siglaDi(p.dati), p.dati.gara), roughness: 0.75, side: THREE.DoubleSide }), this.pieghe.u))
    teli.name = 'transenne'
    teli.castShadow = true; teli.receiveShadow = true
    this.scena.add(marciapiede, teli)

    this.sostegni()
    riva(this.scena, this.pista, this.suolo ?? null, this.q.nome === 'bassa')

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

  /** Muri di sostegno in pietra, dalla strada giù fino al prato: a mezza costa e fra un tornante e
   *  l'altro. I ponti veri (vuoto da tutt'e due le parti) e i tratti sull'acqua restano aperti. */
  private sostegni() {
    const p = this.pista, n = p.n, D = p.dati.terreno
    const suolo = (x: number, z: number) => {
      const u = Math.min(Math.max((x - D.x0) / D.cella, 0), D.nx - 1.001), v = Math.min(Math.max((z - D.z0) / D.cella, 0), D.nz - 1.001), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, k = j * D.nx + i
      return (D.h[k] * (1 - a) + D.h[k + 1] * a) * (1 - b) + (D.h[k + D.nx] * (1 - a) + D.h[k + D.nx + 1] * a) * b
    }
    const X = (i: number, l: number, d: number) => p.X[i] - p.TZ[i] * l * (p.W[i] / 2 + d), Z = (i: number, l: number, d: number) => p.Z[i] + p.TX[i] * l * (p.W[i] / 2 + d)
    const serve = [-1, 1].map((l) => Array.from({ length: n }, (_, i) => {
      const giu = suolo(X(i, l, 1.4), Z(i, l, 1.4)); if (p.Y[i] - giu < 0.9 || giu < (p.dati.acqua ?? -1e3) + 0.6) return false
      if (p.Y[i] - suolo(X(i, -l, 1.4), Z(i, -l, 1.4)) < 2.2) return true
      for (let k = 0; k < n; k += 2) if (Math.abs(p.S[k] - p.S[i]) > 40 && Math.hypot(p.X[k] - p.X[i], p.Z[k] - p.Z[i]) < 30) return true
      return false
    }))
    // dove il ramo di sotto passa a pochi metri il muro rientra, per non finirgli sulla corsia
    const rientro = (i: number, l: number) => {
      const vicini: number[] = []
      for (let k = 0; k < n; k++) if (p.Y[i] - p.Y[k] > 1.5 && Math.abs(p.S[k] - p.S[i]) > 30 && Math.hypot(p.X[k] - p.X[i], p.Z[k] - p.Z[i]) < 16) vicini.push(k)
      let d = 1.38
      while (d > -p.W[i] / 2 && vicini.some((k) => Math.hypot(p.X[k] - X(i, l, d), p.Z[k] - Z(i, l, d)) < p.W[k] / 2 + 0.7)) d -= 0.3
      return d
    }
    const P: number[] = [], U: number[] = [], I: number[] = []
    for (const [q, l] of [-1, 1].entries()) for (let i = 0; i < n - 1; i++) {
      if (!serve[q][i] && !serve[q][i + 1]) continue
      const b = P.length / 3
      for (const k of [i, i + 1]) {
        const d = rientro(k, l), x = X(k, l, d), z = Z(k, l, d), su = p.Y[k] - (d < 1.2 ? 0.1 : 0.6), giu = Math.min(su, suolo(x, z) - 0.6, suolo(X(k, l, d + 1.6), Z(k, l, d + 1.6)) - 0.3)
        P.push(x, su, z, x, giu, z); U.push(p.S[k] / 4, su / 4, p.S[k] / 4, giu / 4)
      }
      I.push(...(l > 0 ? [b, b + 1, b + 2, b + 2, b + 1, b + 3] : [b, b + 2, b + 1, b + 2, b + 3, b + 1]))
    }
    if (!I.length) return
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals()
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: T.muroDiPietra(), roughness: 0.95, side: THREE.DoubleSide }))
    m.name = 'sostegni'; m.castShadow = m.receiveShadow = true
    this.scena.add(m)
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
    // le attività vere (src/attivita.json): insegne, cartellone e cartiglio al passaggio
    this.pareti = pareti
    // a Natale, le luminarie fra le case (luminarie.ts)
    if (tempoDiLuminarie(this.stagione)) this.luminarie = appendiLuminarie(this.scena, this.pista, pareti, this.festa, !!this.q.minima)
    this.attivita = new Attivita3D(this.pista, pareti, this.scena, this.pieghe.u)
    if (this.attivita.gruppo.children.length) this.scena.add(this.attivita.gruppo)
    if (this.gente) {
      // il mercato alla Piccola, nei giorni e nelle ore veri (mercato.ts): prima del resto, che gli lascia il posto
      mercato(this.scena, this.pista, this.gente, this.festa)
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
    const alberi = piantaAlberi(p, suolo, this.q.alberi, alberiOsm(p.dati.id)).filter((a) => !this.cartelli.copre(a.x, a.z, 2.4 * a.k) && !this.binari?.(a.x, a.z))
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
    // dove arriva il bosco fitto (foresta.ts) le sagome rade non servono
    const m = !leggera && this.territorio?.monti, soli = m ? lontani.filter((a) => { const q = p.a(p.trova(a.x, a.z).s); return !a.bosco || Math.hypot(a.x - q.x, a.z - q.z) < 70 }) : lontani
    this.scena.add(...creaBoschi(soli, this.veste), ...alberiVicini(p, curati, this.veste, this.q))
    this.bordo = new Bordo(p, suolo, this.veste, this.q, (x, z, r) => this.cartelli.copre(x, z, r))
    this.bordo.raggiFra(curati)
    this.bordo.foglieCadute(alberi.filter((a) => a.tipo === 'chioma' && !a.bosco))
    this.scena.add(this.bordo.gruppo)
    // le siepi: fogliame a macchie chiare e scure
    const foglie = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, envMapIntensity: 0.6 })
    tinteggia(foglie, 'foglie', `
      float m = texture2D(tMacchie, (vManP.xy + vManP.z * 0.7) / 2.6).r + texture2D(tMacchie, (vManP.zy + vManP.x * 0.6) / 0.9).r;
      diffuseColor.rgb *= 0.5 + 1.0 * smoothstep(0.55, 1.45, m);`, { tMacchie: { value: this.macchie } })
    // prima i recinti veri di OpenStreetMap: dove ci sono, le siepi e i muretti inventati non si mettono
    const gente = this.gente
    recintiVeri(this.scena, p, lineeOsm(p.dati.id), (x, z, r) => gente?.occupa(x, z, r), foglie)
    // e i parcheggi veri, con le auto ferme
    if (!this.q.minima) parcheggiVeri(this.scena, p, areeOsm(p.dati.id), gente ?? null, leggera ? 0.35 : 0.6)
    if (!this.q.minima) elettrodotti(this.scena, p, elettrodottiOsm(p.dati.id), (x, z) => gente?.dentroCasa(x, z) ?? false)
    if (this.gente) {
      this.scena.add(...creaRecinti(p, suolo, this.gente, foglie, this.q.minima ? 0.3 : leggera ? 0.5 : 1))
    }
  }

  // ---------------------------------------------------------------- lampioni
  private lampioni(arredo: Oggetto[]) {
    const p = this.pista
    // nelle vie strette dei paesi (sotto i 6,5 m) la lanterna di ghisa su palo basso, come nei centri storici
    // lombardi; altrove il lampione stradale a braccio
    const lampioni: THREE.Matrix4[] = [], lanterne: THREE.Matrix4[] = []
    // «paese»: almeno 6 case col centro entro 30 m (le strade strette di montagna restano col lampione stradale)
    const centri = new Map<string, number[]>()
    for (const e of p.dati.edifici) {
      let cx = 0, cz = 0; for (const [x, z] of e.p) { cx += x; cz += z }
      cx /= e.p.length; cz /= e.p.length
      const k = `${Math.floor(cx / 30)},${Math.floor(cz / 30)}`; if (!centri.has(k)) centri.set(k, []); centri.get(k)!.push(cx, cz)
    }
    const fitto = (x: number, z: number) => {
      let n = 0
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
        const c = centri.get(`${Math.floor(x / 30) + i},${Math.floor(z / 30) + j}`) ?? []
        for (let q = 0; q < c.length; q += 2) if (Math.hypot(c[q] - x, c[q + 1] - z) < 30) n++
      }
      return n >= 6
    }
    const metti = (m: THREE.Matrix4, s: number) => { if (p.galleria(s, 15)) return; const a = p.a(s); (a.w < 6.5 && fitto(a.x, a.z) ? lanterne : lampioni).push(m) }
    // i lampioni veri, visti da Mapillary o segnati in OpenStreetMap; altrimenti uno ogni 34 m, alternati
    const veri = lampioniVeri(p, arredo)
    for (const l of veri ?? []) {
      metti(new THREE.Matrix4().compose(new THREE.Vector3(l.x, l.y, l.z),
        new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), l.θ), new THREE.Vector3(1, 1, 1)), l.s)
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
      metti(new THREE.Matrix4().compose(new THREE.Vector3(x, a.y + 0.16, z),
        new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.atan2(-nx, -nz)), new THREE.Vector3(1, 1, 1)), s)
      lato = -lato
    }
    this.piediLampioni = [...lampioni, ...lanterne].map((m) => new THREE.Vector3().setFromMatrixPosition(m))
    const ghisa = new THREE.MeshStandardMaterial({ color: '#2d3330', roughness: 0.6, metalness: 0.5, side: THREE.DoubleSide })
    const luce = new THREE.MeshStandardMaterial({ color: '#fff3d0', emissive: '#ffd890', emissiveIntensity: 1.6 })
    const palo = mergeGeometries([
      new THREE.CylinderGeometry(0.07, 0.11, 5.2, 6).translate(0, 2.6, 0),
      new THREE.CylinderGeometry(0.04, 0.04, 1.3, 5).rotateX(Math.PI / 2).translate(0, 5.05, 0.6),
      new THREE.ConeGeometry(0.28, 0.32, 8, 1, true).translate(0, 4.85, 1.2),
    ].map((g) => g.toNonIndexed()))
    // la lanterna: base a zoccolo, fusto scanalato sottile, collare, gabbia a tronco di piramide e cappello a punta
    const lanterna = mergeGeometries([
      new THREE.CylinderGeometry(0.16, 0.2, 0.55, 8).translate(0, 0.27, 0),
      new THREE.CylinderGeometry(0.055, 0.075, 3.2, 8).translate(0, 2.1, 0),
      new THREE.CylinderGeometry(0.1, 0.07, 0.14, 8).translate(0, 3.72, 0),
      ...[[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([sx, sz]) => new THREE.CylinderGeometry(0.014, 0.014, 0.6, 4).translate(sx * 0.17, 4.1, sz * 0.17)),
      new THREE.CylinderGeometry(0.12, 0.16, 0.06, 4, 1).rotateY(Math.PI / 4).translate(0, 3.81, 0),
      new THREE.ConeGeometry(0.3, 0.32, 4).rotateY(Math.PI / 4).translate(0, 4.56, 0),
      new THREE.SphereGeometry(0.045, 6, 4).translate(0, 4.76, 0),
    ].map((g) => g.toNonIndexed()))
    const pali = new THREE.InstancedMesh(palo, ghisa, Math.max(1, lampioni.length)); pali.count = lampioni.length
    const lampade = new THREE.InstancedMesh(new THREE.SphereGeometry(0.13, 10, 6).translate(0, 4.72, 1.2), luce, Math.max(1, lampioni.length)); lampade.count = lampioni.length
    lampioni.forEach((m, i) => { pali.setMatrixAt(i, m); lampade.setMatrixAt(i, m) })
    const fusti = new THREE.InstancedMesh(lanterna, ghisa, Math.max(1, lanterne.length)); fusti.count = lanterne.length
    const vetri = new THREE.InstancedMesh(new THREE.BoxGeometry(0.3, 0.52, 0.3).translate(0, 4.1, 0), luce, Math.max(1, lanterne.length)); vetri.count = lanterne.length
    lanterne.forEach((m, i) => { fusti.setMatrixAt(i, m); vetri.setMatrixAt(i, m) })
    pali.castShadow = fusti.castShadow = true
    lampade.name = 'lampade'; vetri.name = 'lampade-lanterne'
    this.scena.add(pali, lampade, fusti, vetri)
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
  private pos: Float32Array
  private alpha: Float32Array
  private bordo: Float32Array
  private geo = new THREE.BufferGeometry()
  private n = 0
  private ultimi: (THREE.Vector3 | null)[] = []
  readonly colore = new THREE.Color(0.045, 0.042, 0.04)
  /** `max` pezzi di striscia: bastano perché a ogni giro si ritrovi la propria frenata; poi spariscono i più vecchi */
  constructor(scena: THREE.Scene, private max: number) {
    this.pos = new Float32Array(max * 18); this.alpha = new Float32Array(max * 6); this.bordo = new Float32Array(max * 6)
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
    if (forza <= 0) { this.ultimi[ruota] = null; return }
    const u = this.ultimi[ruota], v = new THREE.Vector3(x, y + 0.05, z)
    if (!u) { this.ultimi[ruota] = v; return }
    const dx = v.x - u.x, dz = v.z - u.z, l = Math.hypot(dx, dz)
    // un pezzo ogni settanta centimetri: strisce lunghe con pochi triangoli
    if (l < 0.7) return
    this.ultimi[ruota] = v
    if (l > 3) return
    const nx = (-dz / l) * 0.1, nz = (dx / l) * 0.1
    const k = (this.n % this.max) * 18
    const q = [u.x - nx, u.y, u.z - nz, u.x + nx, u.y, u.z + nz, v.x + nx, v.y, v.z + nz,
      u.x - nx, u.y, u.z - nz, v.x + nx, v.y, v.z + nz, v.x - nx, v.y, v.z - nz]
    this.pos.set(q, k)
    this.alpha.fill(Math.min(1, forza), (this.n % this.max) * 6, (this.n % this.max) * 6 + 6)
    this.n++
    // alla scheda grafica va solo il pezzo nuovo (gli intervalli si svuotano da soli dopo l'invio)
    const P = this.geo.attributes.position as THREE.BufferAttribute, A = this.geo.attributes.alpha as THREE.BufferAttribute
    P.addUpdateRange(k, 18); A.addUpdateRange(k / 3, 6)
    P.needsUpdate = A.needsUpdate = true
    this.geo.setDrawRange(0, Math.min(this.n, this.max) * 6)
  }
}

// ---------------------------------------------------------------- impronte sulla neve e scie sul bagnato
/** Le tracce che lascia ogni ruota, anche senza slittare: sulla neve l'impronta della gomma, neve schiacciata e sporca che
 *  resta per tutta la gara; sull'asfalto bagnato la scia più scura dove la gomma ha spinto via l'acqua, che si richiude in
 *  pochi secondi. Si disegnano scurendo quello che c'è sotto (moltiplicano il colore): di giorno, di notte, coi fari, sempre
 *  giuste senza sapere la luce. */
class Tracce {
  private pos: Float32Array
  private val: Float32Array
  private geo = new THREE.BufferGeometry()
  private n = 0
  private ultimi: (THREE.Vector3 | null)[] = []
  private ora = { value: 0 }
  private t0 = performance.now()
  constructor(scena: THREE.Scene, private max: number) {
    this.pos = new Float32Array(max * 18); this.val = new Float32Array(max * 18)
    const b = new Float32Array(max * 6)
    for (let k = 0; k < max; k++) b.set([-1, 1, 1, -1, 1, -1], k * 6)
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3))
    this.geo.setAttribute('val', new THREE.BufferAttribute(this.val, 3))
    this.geo.setAttribute('bordo', new THREE.BufferAttribute(b, 1))
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
      blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor,
      uniforms: { ora: this.ora },
      vertexShader: `attribute vec3 val; attribute float bordo; varying vec3 vV; varying float vB; varying float vD;
        void main(){ vV = val; vB = bordo; vec4 w = modelMatrix * vec4(position, 1.0); vD = distance(w.xyz, cameraPosition); gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: `uniform float ora; varying vec3 vV; varying float vB; varying float vD;
        void main(){
          float a = vV.x, tipo = vV.z;
          // la gomma schiaccia di più al centro del battistrada
          a *= 0.45 + 0.55 * (1.0 - vB * vB);
          vec3 tinta;
          if (tipo > 1.5) tinta = vec3(0.6, 0.64, 0.72); // neve schiacciata: grigia, un po' d'acqua dentro
          else { tinta = vec3(0.5, 0.52, 0.56); a *= 1.0 - smoothstep(1.5, 6.0, ora - vV.y); } // l'acqua torna
          a *= 1.0 - smoothstep(110.0, 200.0, vD);
          gl_FragColor = vec4(mix(vec3(1.0), tinta, clamp(a, 0.0, 1.0)), 1.0);
        }`,
    })
    const m = new THREE.Mesh(this.geo, mat); m.frustumCulled = false; m.renderOrder = 1; m.name = 'tracce'
    scena.add(m)
  }
  stacca() { this.ultimi = [] }
  aggiungi(x: number, y: number, z: number, ruota: number, tipo: number, forza: number, largo: number) {
    if (forza <= 0) { this.ultimi[ruota] = null; return }
    const u = this.ultimi[ruota], v = new THREE.Vector3(x, y + 0.045, z)
    if (!u) { this.ultimi[ruota] = v; return }
    const dx = v.x - u.x, dz = v.z - u.z, l = Math.hypot(dx, dz)
    // un pezzo ogni metro: le curve restano tonde, e l'anello dura di più
    if (l < 1) return
    this.ultimi[ruota] = v
    if (l > 3) return
    this.ora.value = (performance.now() - this.t0) / 1000
    const h = 0.12 * largo, nx = (-dz / l) * h, nz = (dx / l) * h
    const i = this.n % this.max, k = i * 18
    this.pos.set([u.x - nx, u.y, u.z - nz, u.x + nx, u.y, u.z + nz, v.x + nx, v.y, v.z + nz,
      u.x - nx, u.y, u.z - nz, v.x + nx, v.y, v.z + nz, v.x - nx, v.y, v.z - nz], k)
    for (let j = 0; j < 6; j++) this.val.set([Math.min(1, forza), this.ora.value, tipo], k + j * 3)
    this.n++
    const P = this.geo.attributes.position as THREE.BufferAttribute, V = this.geo.attributes.val as THREE.BufferAttribute
    P.addUpdateRange(k, 18); V.addUpdateRange(k, 18)
    P.needsUpdate = V.needsUpdate = true
    this.geo.setDrawRange(0, Math.min(this.n, this.max) * 6)
  }
  /** la scia sul bagnato svanisce anche quando nessuno passa */
  aggiorna() { this.ora.value = (performance.now() - this.t0) / 1000 }
}

// ---------------------------------------------------------------- fumo e scintille
const COLORE_PEZZO = new THREE.Color()
export class Particelle {
  private max = 1100
  private pos = new Float32Array(this.max * 3)
  private vel = new Float32Array(this.max * 3)
  private vita = new Float32Array(this.max)
  private tipo = new Uint8Array(this.max)
  private col = new Float32Array(this.max * 4)
  private dim = new Float32Array(this.max)
  private terra = new Float32Array(this.max)
  private tinta = new Float32Array(this.max * 3)
  private pieno = new Float32Array(this.max)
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
      vertexShader: `attribute vec4 colore; attribute float dim; varying vec4 vC; varying float vS; uniform float scala, uAuto;
        void main(){ vec4 mv = modelViewMatrix * vec4(position,1.); float scarico = step(dim, 0.0); vS = scarico * (1.0 + fract(position.x * 7.3 + position.z * 3.1)); vC = vec4(colore.rgb, colore.a * smoothstep(2.0, mix(6.0, 5.0, scarico), -mv.z) * mix(mix(0.1, 1.0, smoothstep(uAuto - 1.6, uAuto + 0.8, -mv.z)), 1.0, scarico)); gl_PointSize = abs(dim) * scala / -mv.z; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `uniform sampler2D mappa; varying vec4 vC; varying float vS; void main(){ float a = texture2D(mappa, gl_PointCoord).a;
        // scarico e fiamme: un batuffolo senza bordo, storto, invece di un disco
        if (vS > 0.5) { vec2 p = gl_PointCoord * 2.0 - 1.0; float g = atan(p.y, p.x), r = length(p) * (1.0 + 0.16 * sin(g * 3.0 + vS * 40.0) + 0.1 * sin(g * 5.0 - vS * 71.0)); a = pow(max(0.0, 1.0 - r), 1.6); }
        gl_FragColor = vec4(vC.rgb, vC.a * a); }`,
    })
    const pts = new THREE.Points(this.geo, mat); pts.frustumCulled = false
    scena.add(pts)
  }
  /** `tinta`: il fumo colorato che si vince (premi.ts) */
  fumo(x: number, y: number, z: number, forza: number, tinta?: string) {
    const k = this.i++ % this.max, c = tinta ? COLORE_PEZZO.set(tinta) : null
    this.tinta.set(c ? [c.r, c.g, c.b] : [0.9, 0.9, 0.9], k * 3); this.pieno[k] = c ? 1.7 : 1
    this.pos.set([x, y + 0.2, z], k * 3)
    this.vel.set([(Math.random() - 0.5) * 0.8, 0.6 + Math.random() * 0.6, (Math.random() - 0.5) * 0.8], k * 3)
    this.vita[k] = 1.4 * forza + 0.4; this.tipo[k] = 0
  }
  /** d'inverno lo scarico condensa: bianco e più denso */
  freddo = 0
  /** Sbuffo dallo scarico: piccolo, grigio azzurro, spinto indietro. La misura si scrive negativa: vuol dire «non sfumare anche se sta davanti all'auto». */
  scarico(x: number, y: number, z: number, vx: number, vz: number, tinta?: string) {
    const k = this.i++ % this.max, c = tinta ? COLORE_PEZZO.set(tinta) : null
    this.pieno[k] = c ? 1.7 : 1; if (c) this.tinta.set([c.r, c.g, c.b], k * 3)
    this.pos.set([x, y, z], k * 3)
    this.vel.set([vx + (Math.random() - 0.5) * 0.4, 0.25 + Math.random() * 0.3, vz + (Math.random() - 0.5) * 0.4], k * 3)
    this.vita[k] = 0.5 + Math.random() * 0.3 + this.freddo * 0.4; this.tipo[k] = 2; this.terra[k] = this.vita[k]
  }
  /** Una fiammata dallo scarico (premi.ts): breve, del suo colore, chiara al centro. */
  fiamma(x: number, y: number, z: number, vx: number, vz: number, colore: string) {
    const c = COLORE_PEZZO.set(colore)
    for (let j = 0; j < 16; j++) {
      const k = this.i++ % this.max, q = 0.7 + Math.random() * 0.5, u = (j / 16) * 0.06 // in fila dietro lo scarico: una lingua, non una palla
      this.pos.set([x + vx * u * 0.2, y, z + vz * u * 0.2], k * 3)
      this.vel.set([vx * q + (Math.random() - 0.5) * 0.5, Math.random() * 0.4, vz * q + (Math.random() - 0.5) * 0.5], k * 3)
      this.vita[k] = 0.1 + Math.random() * 0.16; this.tipo[k] = 8; this.tinta.set([c.r, c.g, c.b], k * 3)
    }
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
      } else if (this.tipo[k] === 8) {
        const t = k * 3, b = Math.max(0, (v - 0.12) * 5)
        this.col.set([this.tinta[t] * 1.6 + b, this.tinta[t + 1] * 1.6 + b, this.tinta[t + 2] * 1.6 + b, Math.min(1, v * 9)], k * 4); this.dim[k] = -(0.3 + v * 1.7)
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
        const l = this.luce * (0.62 + this.freddo * 0.26), nato = this.terra[k] - v
        if (this.pieno[k] > 1) { const t = k * 3, q = Math.max(0.35, this.luce); this.col.set([this.tinta[t] * q, this.tinta[t + 1] * q, this.tinta[t + 2] * q, Math.min(0.7, v * 1.1)], k * 4); this.dim[k] = -(0.4 + nato * 1.9) }
        else { this.col.set([l, l * 1.01, l * 1.04, Math.min(0.26 + this.freddo * 0.08, v * 0.55)], k * 4); this.dim[k] = -(0.25 + nato * 1.1) }
      } else {
        // fumo delle gomme: sale piano e si apre, più denso all'inizio
        for (let a = 0; a < 3; a += 2) this.vel[k * 3 + a] *= 1 - dt * 1.2
        const t = k * 3, l = this.luce, d = this.pieno[k]
        this.col.set([this.tinta[t] * l, this.tinta[t + 1] * l, this.tinta[t + 2] * l, Math.min(0.2, v * 0.2) * d], k * 4); this.dim[k] = 0.5 + (1.8 - v) * 1.2
        // quello colorato non svanisce davanti alla telecamera: è lì che lo si vede
        if (d > 1) { this.col[k * 4 + 3] = Math.min(0.62, v * 0.75); this.dim[k] = -(0.8 + (1.8 - v) * 1.7) }
      }
    }
    this.geo.attributes.position.needsUpdate = true
    this.geo.attributes.colore.needsUpdate = true
    this.geo.attributes.dim.needsUpdate = true
  }
}
