// Il meteo e l'ora della tappa: sole (com'era), tramonto, nebbia, pioggia (con qualche lampo), notte,
// notte con temporale, neve e notte con la neve. Tutto quello che cambia sta qui: cielo, luci, foschia,
// asfalto bagnato e pozzanghere, neve sui tetti e sui prati, lampioni e finestre accese, fari, pioggia e
// fiocchi, spruzzi dalle ruote, gocce sullo schermo e aderenza delle gomme. La scena (scena.ts) dà solo
// i nomi ai pezzi da cambiare; le auto (auto.ts) ricevono i fari da qui, dall'esterno.
//
// Prestazioni: su telefono e in qualità bassa niente luci vere oltre ai fari del giocatore, pioggia e
// neve più rade, niente gocce sullo schermo. Le pozze di luce dei lampioni e i coni dei fari delle altre
// auto sono finti (una sola chiamata di disegno ciascuno, in somma additiva).

import type { TempoLago } from './lago'
import * as THREE from 'three'
import { impostaBanco, muoviBanco } from './nebbia'
import { Arcobaleno } from './arcobaleno'
import { ScieAerei } from './aerei'
import { Parapendii } from './parapendii'
const BIANCO_SCIE = new THREE.Color(1, 1, 1)
import { lunaDi, soleDelGiorno, uLunaLago } from './luna'
import { Stelle } from './stelle'
import { GLSL_VALLE, OmbraMonti } from './ombra-monti'
import { muoviPanni, mostraPanni } from './panni'
import { oraDiLecco } from './giorno'
import { minima } from './minima'
import { BloomEffect } from 'postprocessing'
import { Sky } from 'three/examples/jsm/objects/Sky.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { ModelloAuto } from './auto'
import { fondoStrada, type Auto } from './fisica'
import { memoria } from './memoria'
import { condizionePlausibile } from './meteo-vero'
import type { Qualità, Scena } from './scena'

/** Il cielo disegnato qui: sfumatura, nuvole, sole o luna. `sole` = quanto si vede il disco e il suo alone. */
interface Cielo { alto: string; orizzonte: string; sotto: string; nuvole: number; stelle: number; luna: number; sole?: string }

export type Condizione = 'sole' | 'tramonto' | 'nebbia' | 'pioggia' | 'notte' | 'nottePioggia' | 'neve' | 'notteNeve'
/** `vero`: «Adesso a Lecco», il tempo vero della frazione (meteo-vero.ts) */
export type SceltaMeteo = Condizione | 'caso' | 'vero'

export const CONDIZIONI: Condizione[] = ['sole', 'tramonto', 'nebbia', 'pioggia', 'notte', 'nottePioggia', 'neve', 'notteNeve']
export const NOMI_METEO: Record<SceltaMeteo, string> = {
  vero: 'Adesso a Lecco', sole: 'Sole', tramonto: 'Tramonto', nebbia: 'Nebbia', pioggia: 'Pioggia', notte: 'Notte',
  nottePioggia: 'Temporale di notte', neve: 'Neve', notteNeve: 'Notte con neve', caso: 'A caso',
}

/** La scelta del menu: dall'indirizzo (?meteo=notte, per le prove), altrimenti quella salvata. */
export function sceltaMeteo(): SceltaMeteo {
  const ok = (v: string | null): v is SceltaMeteo => !!v && (v === 'caso' || v === 'vero' || (CONDIZIONI as string[]).includes(v))
  const url = new URLSearchParams(location.search).get('meteo')
  if (ok(url)) return url
  const m = memoria.leggi('giro.meteo')
  return ok(m) ? m : 'vero' // di serie il tempo vero di Lecco, adesso
}
export function salvaSceltaMeteo(s: SceltaMeteo) { memoria.scrivi('giro.meteo', s) }
/** «A caso»: il sole un po' più spesso degli altri. «Adesso a Lecco», finché non arriva il dato vero: una condizione
 *  plausibile per l'ora e il mese veri (meteo-vero.ts). */
export function risolviMeteo(s: SceltaMeteo): Condizione {
  if (s === 'vero') return condizionePlausibile().condizione
  if (s !== 'caso') return s
  const sacco: Condizione[] = ['sole', 'sole', ...CONDIZIONI.slice(1)]
  return sacco[Math.floor(Math.random() * sacco.length)]
}

/**
 * Le «sfumature» del tempo vero dentro una condizione, in unità fisiche (le traduce `Meteo.imposta`). Tutte facoltative:
 * senza, la condizione è quella di sempre.
 */
export interface Sfumature {
  /** metri: la densità della foschia (nebbia 45/48 sotto il chilometro, foschia leggera oltre) */
  visibilita?: number
  /** mm/h di pioggia, o d'acqua della neve: quante gocce o fiocchi e quanto sono fitti */
  precipitazione?: number
  /** km/h a 10 m e gradi da cui soffia (0 = da nord): bandierine, chiome, lago, pioggia di traverso */
  vento?: number
  ventoDa?: number
  /** km/h delle raffiche: quanto il vento cresce a tratti durante la corsa */
  raffiche?: number
  /** 0 … 1 copertura del cielo: cumuli col sole, stelle e luna coperte di notte */
  nuvole?: number
  /** 0 … 1 copertura delle nuvole basse (cumuli), medie (altocumuli, «pecorelle») e alte (cirri), da Open-Meteo */
  strati?: [number, number, number]
  /** 0 … 1 asfalto bagnato senza pioggia (ha piovuto nell'ultima ora, nebbia) */
  bagnato?: number
  /** lampi al minuto (temporale) */
  lampi?: number
  /** gradi dell'aria alla partenza (Open-Meteo): sotto zero, di notte e al mattino, la brina */
  temperatura?: number
}

/** Per `imposta`: il cambio previsto (sfuma piano durante la corsa) e la variabilità dentro la stessa condizione. */
export interface OpzioniMeteo {
  poi?: { condizione: Condizione; sfumature?: Sfumature } | null
  /** schiarite, raffiche, pioggia che cresce e cala: solo col tempo vero, non nelle sfide e nel rally */
  variabile?: boolean
  /** secondi di corsa prima del cambio e durata della sfumatura (30–60 s: un'ora di tempo vero, accelerata) */
  dopo?: number
  durata?: number
}

/** Come appare e come si guida in ogni condizione. Colori in sRGB, come nei CSS. */
interface Aspetto {
  notte: number // 0 … 1: lampioni, finestre, fari (il tramonto è a metà)
  pioggia: boolean
  neve: boolean
  bagnato: number // 0 … 1: asfalto scuro e lucido, pozzanghere
  aderenza: number
  cielo: Cielo
  /** i riflessi vengono dalla foto a 360° vera dell'arrivo, non dal cielo disegnato */
  foto?: boolean
  sole: { colore: string; intensità: number; elev: number; azim: number } | null
  emi: [string, string, number]
  env: number
  sfondo: number // luminosità del panorama nel menu
  nebbia: [string, number]
  lampade: number
  bloom: [number, number] // soglia, intensità
  lampi: number // lampi al minuto
  vento: number
  fari: number // 0 spenti … 1 accesi pieni
}

const ASPETTI: Record<Condizione, Aspetto> = {
  sole: {
    notte: 0, pioggia: false, neve: false, bagnato: 0, aderenza: 1, foto: true,
    cielo: { alto: '#2f78c4', orizzonte: '#cfe4f2', sotto: '#a9b6ba', nuvole: 0.32, stelle: 0, luna: 0, sole: '#fff4d8' }, sole: null, emi: ['', '', 0], env: 0,
    sfondo: 1, nebbia: ['', 0], lampade: 1.6, bloom: [1, 0], lampi: 0, vento: 0.35, fari: 0,
  },
  tramonto: {
    notte: 0.6, pioggia: false, neve: false, bagnato: 0, aderenza: 1,
    cielo: { alto: '#24406e', orizzonte: '#ff9c52', sotto: '#6d4a40', nuvole: 0.42, stelle: 0, luna: 0, sole: '#ffd08a' },
    sole: { colore: '#ff8f45', intensità: 3.4, elev: 9, azim: 250 }, emi: ['#a3b0d8', '#8a6a5e', 1.35], env: 0.5,
    sfondo: 0.7, nebbia: ['#e09a72', 0.0002], lampade: 6, bloom: [1, 0.8], lampi: 0, vento: 0.25, fari: 0.6,
  },
  nebbia: {
    notte: 0.1, pioggia: false, neve: false, bagnato: 0.35, aderenza: 0.95,
    cielo: { alto: '#c3c8cc', orizzonte: '#d0d3d4', sotto: '#9a9d9c', nuvole: 0.6, stelle: 0, luna: 0 },
    sole: { colore: '#f2eee6', intensità: 0.9, elev: 22, azim: 120 }, emi: ['#d6dade', '#6c6a62', 1.55], env: 0.5,
    sfondo: 0.8, nebbia: ['#d0d3d4', 0.0065], lampade: 3, bloom: [1, 0.7], lampi: 0, vento: 0.05, fari: 0.7,
  },
  pioggia: {
    notte: 0.15, pioggia: true, neve: false, bagnato: 1, aderenza: 0.85,
    cielo: { alto: '#56687a', orizzonte: '#a5b3be', sotto: '#4b5257', nuvole: 1, stelle: 0, luna: 0 },
    sole: { colore: '#dfe6ee', intensità: 0.7, elev: 35, azim: 230 }, emi: ['#bccad8', '#66645f', 1.6], env: 0.5,
    sfondo: 0.6, nebbia: ['#a0aeb9', 0.0010], lampade: 3, bloom: [1, 0.7], lampi: 0.6, vento: 0.8, fari: 0.8,
  },
  notte: {
    notte: 1, pioggia: false, neve: false, bagnato: 0, aderenza: 1,
    cielo: { alto: '#071024', orizzonte: '#27395a', sotto: '#0b0f18', nuvole: 0.15, stelle: 1, luna: 1 },
    sole: { colore: '#a8c0ea', intensità: 1, elev: 38, azim: 140 }, emi: ['#7f9acb', '#4c4a4c', 2.3], env: 0.6,
    sfondo: 0.14, nebbia: ['#1c2b45', 0.0004], lampade: 9, bloom: [0.9, 1.05], lampi: 0, vento: 0.2, fari: 1,
  },
  nottePioggia: {
    notte: 1, pioggia: true, neve: false, bagnato: 1, aderenza: 0.85,
    cielo: { alto: '#0b121d', orizzonte: '#2b3645', sotto: '#0a0d12', nuvole: 1, stelle: 0, luna: 0 },
    sole: { colore: '#8f9fb8', intensità: 0.55, elev: 40, azim: 140 }, emi: ['#7288aa', '#44464c', 2.3], env: 0.6,
    sfondo: 0.1, nebbia: ['#243040', 0.0011], lampade: 9, bloom: [0.9, 1.1], lampi: 4, vento: 1, fari: 1,
  },
  neve: {
    notte: 0.1, pioggia: false, neve: true, bagnato: 0.7, aderenza: 0.7,
    cielo: { alto: '#b4bcc6', orizzonte: '#dfe3e8', sotto: '#c9ced4', nuvole: 1, stelle: 0, luna: 0 },
    sole: { colore: '#f0f4ff', intensità: 0.8, elev: 30, azim: 220 }, emi: ['#e8eef5', '#b9bec4', 1.65], env: 0.6,
    sfondo: 0.75, nebbia: ['#dfe3e8', 0.0017], lampade: 3, bloom: [1, 0.6], lampi: 0, vento: 0.3, fari: 0.8,
  },
  notteNeve: {
    notte: 1, pioggia: false, neve: true, bagnato: 0.7, aderenza: 0.7,
    cielo: { alto: '#111b2d', orizzonte: '#3d4c66', sotto: '#262e3a', nuvole: 1, stelle: 0, luna: 0 },
    sole: { colore: '#9fb2d8', intensità: 0.5, elev: 40, azim: 140 }, emi: ['#7b93bd', '#667084', 1.15], env: 0.32,
    sfondo: 0.12, nebbia: ['#354359', 0.0014], lampade: 9, bloom: [0.9, 1.05], lampi: 0, vento: 0.3, fari: 1,
  },
}

/** Un aspetto «vivo»: tutti numeri, colori e vettori già risolti (anche i valori originali della scena), così due
 *  condizioni si mescolano con continuità durante la corsa. `pioggia` e `neve` sono quanto scende (0 … 1,4),
 *  `manto` la neve per terra, `foto` 1 se i riflessi vengono dalla foto vera dell'arrivo. */
/** sopra il mare di nebbia: il sole e l'azzurro della montagna */
const SOLE_ALTO = new THREE.Color('#fff0d2'), CIELO_ALTO = new THREE.Color('#2f78c4'), CIELO_ORIZZONTE = new THREE.Color('#d9e6ee')
interface Vivo {
  notte: number; pioggia: number; neve: number; manto: number; bagnato: number; aderenza: number; foto: number; tramonto: number
  /** 0 … 1 la brina sui prati e sui tetti, e il ghiaccio a chiazze sulla strada in ombra */
  brina: number
  /** 0 … 1 l'aria che tremola sopra l'asfalto e i prati lontani (caldo vero col sole alto) */
  caldo: number
  alto: THREE.Color; orizzonte: THREE.Color; sotto: THREE.Color; nuvole: number; basse: number; medie: number; alte: number; stelle: number; luna: number; disco: number; tinta: THREE.Color
  soleC: THREE.Color; soleI: number; dir: THREE.Vector3
  emiC: THREE.Color; emiT: THREE.Color; emiI: number
  env: number; sfondo: number; nebbiaC: THREE.Color; nebbiaD: number; lampade: number; soglia: number; bloomI: number
  lampi: number; vento: number; deriva: THREE.Vector2; fari: number
}
type CampoVivo = keyof Vivo
const CAMPI_VIVO: CampoVivo[] = ['notte', 'pioggia', 'neve', 'manto', 'brina', 'caldo', 'bagnato', 'aderenza', 'foto', 'tramonto', 'alto', 'orizzonte', 'sotto', 'nuvole', 'basse', 'medie', 'alte', 'stelle', 'luna', 'disco', 'tinta',
  'soleC', 'soleI', 'dir', 'emiC', 'emiT', 'emiI', 'env', 'sfondo', 'nebbiaC', 'nebbiaD', 'lampade', 'soglia', 'bloomI', 'lampi', 'vento', 'deriva', 'fari']
function copiaVivo(d: Vivo, a: Vivo) { mescolaVivo(d, a, a, 0) }
/** d = a + (b − a)·t, campo per campo (la direzione del sole resta lunga 1; la nebbia si mescola in scala logaritmica,
 *  come si vede: da 300 m a 20 km di visibilità la foschia cala piano e non tutta all'inizio). */
function mescolaVivo(d: Vivo, a: Vivo, b: Vivo, t: number) {
  const D = d as unknown as Record<string, unknown>, A = a as unknown as Record<string, unknown>, B = b as unknown as Record<string, unknown>
  for (const k of CAMPI_VIVO) {
    const x = A[k], y = B[k]
    if (typeof x === 'number') D[k] = x + ((y as number) - x) * t
    else if (x instanceof THREE.Color) (D[k] as THREE.Color).lerpColors(x, y as THREE.Color, t)
    else if (x instanceof THREE.Vector3) (D[k] as THREE.Vector3).lerpVectors(x, y as THREE.Vector3, t).normalize()
    else if (x instanceof THREE.Vector2) (D[k] as THREE.Vector2).lerpVectors(x, y as THREE.Vector2, t)
  }
  if (a.nebbiaD > 0 && b.nebbiaD > 0) d.nebbiaD = Math.exp(Math.log(a.nebbiaD) + (Math.log(b.nebbiaD) - Math.log(a.nebbiaD)) * t)
}
const vuotoVivo = (): Vivo => ({
  notte: 0, pioggia: 0, neve: 0, manto: 0, brina: 0, caldo: 0, bagnato: 0, aderenza: 1, foto: 0, tramonto: 0,
  alto: new THREE.Color(), orizzonte: new THREE.Color(), sotto: new THREE.Color(), nuvole: 0, basse: 0, medie: 0, alte: 0, stelle: 0, luna: 0, disco: 0, tinta: new THREE.Color(),
  soleC: new THREE.Color(), soleI: 0, dir: new THREE.Vector3(0, 1, 0), emiC: new THREE.Color(), emiT: new THREE.Color(), emiI: 0,
  env: 0, sfondo: 1, nebbiaC: new THREE.Color(), nebbiaD: 0, lampade: 0, soglia: 1, bloomI: 0, lampi: 0, vento: 0, deriva: new THREE.Vector2(), fari: 0,
})
const fra = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x))
/** Le luci che devono restare in scena per tutta una corsa in cui il tempo cambia. */
const unioneDi = (da: Vivo, a?: Vivo) => ({ lampioni: !!a && Math.max(da.notte, a.notte) > 0.3, fari: !!a && Math.max(da.fari, a.fari) > 0 })
/** 0 sotto `a`, 1 sopra `b`: per accendere piano, durante un cambio, quello che prima si accendeva di colpo a una soglia */
/** il velo del mattino è più bianco della foschia */
const BIANCA_MATTINO = new THREE.Color('#dfe3e6')
const rampa = (x: number, a: number, b: number) => fra((x - a) / (b - a), 0, 1)
const NEBBIA_NOTTE = new THREE.Color('#3b434f')
const GOCCE_C = new THREE.Color('#c4ccd6'), FIOCCHI_C = new THREE.Color('#f4f7fb')

/** Le cose della tappa che il meteo cambia (le auto arrivano a ogni fotogramma). */
export interface InPista { auto: Auto; modello: ModelloAuto; mio: boolean }

/** Quello che serve di effetti.ts: il composer, per trovare il bloom senza toccare effetti.ts. */
interface ConComposer { composer: { passes: unknown[] } }
type Bloom = BloomEffect

// ---------------------------------------------------------------- pezzi di shader in comune
const GLSL_RUMORE = /* glsl */`
uniform float uBagnato; uniform float uPioggia; uniform float uNeve; uniform float uNotte; uniform float uTempo; uniform float uVento; uniform float uBrina; uniform float uSoleB;
varying vec3 vMeteoP; varying vec3 vMeteoN;
float mHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float mHash3(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float mRumore(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mHash(i), mHash(i + vec2(1.0, 0.0)), f.x), mix(mHash(i + vec2(0.0, 1.0)), mHash(i + 1.0), f.x), f.y);
}
float mFbm(vec2 p) { return 0.5 * mRumore(p) + 0.3 * mRumore(p * 2.13 + 3.1) + 0.2 * mRumore(p * 4.37 + 7.7); }
`
/** Le ombre dei cumuli sul terreno: uno strato di nuvole verso i 1500 m, che il vento porta (uOmbraV, in metri), visto
 *  dal sole: il punto in ombra è quello sotto la nuvola lungo la direzione del sole. Tolgono la luce del sole e un po'
 *  di quella del cielo (la nuvola ne copre una parte). */
const GLSL_OMBRE = /* glsl */`uniform vec3 uOmbre; uniform vec2 uOmbraV; uniform vec3 uSoleD;
float mOmbra(vec3 p) {
  if (uOmbre.x <= 0.0) return 0.0;
  vec2 q = (p.xz + uSoleD.xz / max(uSoleD.y, 0.2) * max(1500.0 - p.y, 150.0) - uOmbraV) * 0.0008;
  float n = 0.55 * mRumore(q) + 0.3 * mRumore(q * 2.3 + 5.2) + 0.15 * mRumore(q * 5.1 + 1.7);
  return smoothstep(uOmbre.y, uOmbre.y + 0.09, n) * uOmbre.x;
}`
const OMBRA_LUCE = `#include <lights_fragment_end>
      { float mO = mOmbra(vMeteoP), mV = mValle(vMeteoP) * uValleK; reflectedLight.directDiffuse *= (1.0 - mO) * mV; reflectedLight.directSpecular *= (1.0 - mO) * mV; reflectedLight.indirectDiffuse *= 1.0 - 0.3 * mO; reflectedLight.indirectSpecular *= 1.0 - 0.45 * mO; }`

type Tipo = 'asfalto' | 'pietra' | 'marciapiede' | 'terreno' | 'montagne' | 'tetti' | 'altre' | 'alberi' | 'muri' | 'facciate' | 'bandierine'

/** Colore della neve e quanta ne resta, per tipo di superficie (n = normale in alto, 0 … 1). */
const NEVE_FRAMMENTO: Partial<Record<Tipo, string>> = {
  // la strada resta scura e bagnata: neve ai bordi, due solchi puliti dove passano le ruote
  asfalto: `
    #ifdef METEO_STRADA
      float mD = abs(vStrada.x), mW = vLarg;
      float mBordo = smoothstep(mW * 0.5 - 1.5, mW * 0.5 - 0.35, mD);
      float mSolchi = exp(-pow((mD - 0.85) / 0.4, 2.0));
      float mMezzo = smoothstep(1.6, mW * 0.5 - 0.5, mD) * 0.55 + (1.0 - smoothstep(0.0, 0.35, mD)) * 0.45;
      mNeve = clamp(max(mBordo, mMezzo) * (1.0 - mSolchi) * (0.55 + 0.75 * mFbm(vMeteoP.xz * 0.7)), 0.0, 1.0);
    #else
      mNeve = smoothstep(0.55, 0.8, mFbm(vMeteoP.xz * 0.4)) * 0.6;
    #endif`,
  // sul porfido: macchie nette, più fitte verso i bordi (le uv della carreggiata sono in metri dal centro)
  pietra: `
    #ifdef USE_MAP
      float mLato = smoothstep(1.0, 3.2, abs(vMapUv.x));
    #else
      float mLato = 0.6;
    #endif
      mNeve = smoothstep(0.5, 0.58, mFbm(vMeteoP.xz * 0.9)) * (0.3 + 0.7 * mLato) * 0.9;`,
  marciapiede: 'mNeve = smoothstep(0.55, 0.85, vMeteoN.y) * (0.75 + 0.25 * mFbm(vMeteoP.xz));',
  terreno: 'mNeve = smoothstep(0.3, 0.7, vMeteoN.y + (mFbm(vMeteoP.xz * 0.15) - 0.5) * 0.5);',
  montagne: 'mNeve = smoothstep(0.35, 0.8, vMeteoN.y + (mFbm(vMeteoP.xz * 0.004) - 0.5) * 0.5 + smoothstep(600.0, 1400.0, vMeteoP.y) * 0.4);',
  tetti: 'mNeve = smoothstep(0.45, 0.75, abs(vMeteoN.y)) * (0.85 + 0.15 * mFbm(vMeteoP.xz * 0.5));',
  altre: 'mNeve = 0.55 + 0.4 * mFbm(vMeteoP.xz * 0.3);',
  alberi: 'mNeve = smoothstep(0.35, 0.75, vMeteoN.y) * 0.8;',
}

/** Quanta brina prende ogni superficie (le strade no: ci passano le auto; vedi il ghiaccio nel frammento). */
const BRINA: Partial<Record<Tipo, string>> = {
  terreno: 'smoothstep(0.5, 0.85, vMeteoN.y)', montagne: 'smoothstep(0.6, 0.9, vMeteoN.y) * 0.75', tetti: 'smoothstep(0.3, 0.7, abs(vMeteoN.y)) * 0.9',
  alberi: 'smoothstep(0.3, 0.8, vMeteoN.y) * 0.45', marciapiede: 'smoothstep(0.6, 0.9, vMeteoN.y) * 0.35', altre: '0.22', pietra: '0.2',
}

/** Il vento sulle chiome: raffiche che attraversano il bosco (una settantina di metri dall'una all'altra), l'albero che
 *  si piega e torna su, le foglie che tremano e si schiariscono quando passa la raffica. `alto` in metri da terra. */
const GLSL_VENTO = /* glsl */`uniform float uTempo; uniform float uVento; uniform vec2 uVerso;
  float mRaffica(vec3 dove) { return 0.5 + 0.5 * sin(uTempo * 1.5 - dot(dove.xz, uVerso) * 0.09 + 1.4 * sin(uTempo * 0.37 + dove.z * 0.013)); }
  vec3 mSoffio(mat4 I, vec3 p, float alto, float raffica) {
    float f = uVento * (0.3 + 0.7 * uVento) * pow(alto / 8.0, 1.35), fase = I[3].x * 0.37 + I[3].z * 0.53;
    vec2 v = uVerso * (0.2 + 0.85 * raffica + 0.2 * sin(uTempo * 3.1 + fase)) + vec2(-uVerso.y, uVerso.x) * 0.24 * sin(uTempo * 2.2 + fase);
    v += 0.09 * vec2(sin(uTempo * 8.5 + p.x * 2.6 + p.y * 3.1), cos(uTempo * 7.3 + p.z * 2.9 + p.y * 2.3));
    // dal mondo all'albero, che è girato e scalato per conto suo
    return (vec3(v.x, 0.0, v.y) * f) * mat3(I) / dot(I[0].xyz, I[0].xyz);
  }`
const SCHIARISCE = /* glsl */`
  #if defined(USE_COLOR) || defined(USE_COLOR_ALPHA) || defined(USE_INSTANCING_COLOR)
    vColor.rgb *= 1.0 + 0.24 * min(uVento, 1.2) * (mR - 0.5);
  #endif
`

/** Le chiome della foresta (foresta.ts): solo il vento, la neve ce l'hanno già. */
function soffiaBosco(mat: THREE.MeshStandardMaterial, U: Record<string, THREE.IUniform>) {
  const prima = mat.onBeforeCompile.bind(mat), chiave = mat.customProgramCacheKey.bind(mat)
  mat.onBeforeCompile = (sh, r) => {
    prima(sh, r); Object.assign(sh.uniforms, { uTempo: U.uTempo, uVento: U.uVento, uVerso: U.uVerso, tOmbraM: U.tOmbraM, uOmbraM: U.uOmbraM, uValleK: U.uValleK })
    // anche i boschi vanno in ombra quando il sole è dietro i monti
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n${GLSL_VALLE}`).replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      { float mV = mValle(vManP) * uValleK; reflectedLight.directDiffuse *= mV; reflectedLight.directSpecular *= mV; }`)
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\n${GLSL_VENTO}`).replace('#include <begin_vertex>', `#include <begin_vertex>
      { float mR = mRaffica(instanceMatrix[3].xyz); transformed += mSoffio(instanceMatrix, position, max(position.y + 0.35, 0.0) * length(instanceMatrix[1].xyz), mR); ${SCHIARISCE} }`)
      // le foglie dipinte restano attaccate alla chioma che si muove
      .replace('vec4 manP = vec4(transformed, 1.0)', 'vec4 manP = vec4(position, 1.0)')
  }
  mat.customProgramCacheKey = () => chiave() + '|vento|valle'
}

/** Aggiunge al materiale pioggia, neve e notte (le uniformi sono in comune per tutta la scena). */
function innesta(mat: THREE.MeshStandardMaterial, tipo: Tipo, U: Record<string, THREE.IUniform>) {
  const prima = mat.onBeforeCompile.bind(mat)
  const chiave = mat.customProgramCacheKey.bind(mat)
  mat.onBeforeCompile = (sh, r) => {
    prima(sh, r)
    Object.assign(sh.uniforms, U)
    const strada = tipo === 'asfalto' && sh.fragmentShader.includes('vStrada') && sh.fragmentShader.includes('vForma')
    const bandiera = tipo === 'bandierine', albero = tipo === 'alberi'
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>\n${albero ? GLSL_VENTO : 'uniform float uTempo; uniform float uVento; uniform float uSbatte;'}\nvarying vec3 vMeteoP; varying vec3 vMeteoN;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef USE_INSTANCING
        {
          vec3 mI = instanceMatrix[3].xyz;
          ${bandiera ? 'transformed.z += sin(uSbatte + position.y * 1.3 - position.x * 3.0 + mI.x * 0.9 + mI.z * 0.7) * position.x * (0.12 + uVento * 0.3);' : ''}
          ${albero ? `float mA = max(position.y - 1.6, 0.0) * length(instanceMatrix[1].xyz); if (mA > 0.0) { float mR = mRaffica(mI); transformed += mSoffio(instanceMatrix, position, mA, mR); ${SCHIARISCE} }` : ''}
        }
        #endif`)
      .replace('#include <project_vertex>', `#include <project_vertex>
        #ifdef USE_INSTANCING
          vMeteoP = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
        #else
          vMeteoP = (modelMatrix * vec4(transformed, 1.0)).xyz;
        #endif
        vMeteoN = normalize(mat3(modelMatrix) * objectNormal);`)
    const neve = NEVE_FRAMMENTO[tipo]
    const bagna = tipo === 'asfalto' || tipo === 'pietra' || tipo === 'marciapiede' || tipo === 'altre'
    let f = sh.fragmentShader.replace('#include <common>', `#include <common>\n${strada ? '#define METEO_STRADA' : ''}\n${GLSL_RUMORE}\n${GLSL_OMBRE}\n${GLSL_VALLE}`)
    if (!bandiera) f = f.replace('#include <lights_fragment_end>', OMBRA_LUCE)
    f = f.replace('#include <alphamap_fragment>', `#include <alphamap_fragment>
      float mPozza = 0.0, mNeve = 0.0, mGhiaccio = 0.0;
      ${bagna ? `
      if (uBagnato > 0.0) {
        // pozzanghere a chiazze di qualche metro, più acqua vicino ai bordi
        float mAcqua = mFbm(vMeteoP.xz * 0.16 + 4.0);
        #ifdef METEO_STRADA
          // l'acqua sta nelle conche, corre lungo il cordolo e riempie i solchi delle ruote sulle vie vecchie
          { float mDx = abs(vStrada.x); mAcqua += 0.17 * vForma.y + 0.1 * smoothstep(vLarg * 0.5 - 0.7, vLarg * 0.5 - 0.1, mDx) + 0.07 * vManto.y * exp(-pow((mDx - vLarg * 0.25) / 0.4, 2.0)); }
        #endif
        mPozza = smoothstep(0.52, 0.64, mAcqua) * uBagnato;
        diffuseColor.rgb *= mix(1.0, ${tipo === 'marciapiede' ? '0.72' : '0.58'}, uBagnato) * (1.0 - 0.3 * mPozza);
      }` : tipo === 'terreno' || tipo === 'montagne' || tipo === 'tetti' ? 'diffuseColor.rgb *= 1.0 - 0.18 * uBagnato * (1.0 - uNeve);' : ''}
      ${neve ? `if (uNeve > 0.0) {
${neve}
        mNeve *= uNeve; 
        // la coltre non è un foglio bianco: dossi e conche, azzurra dove è in ombra, più sottile a chiazze
        float mCo = mFbm(vMeteoP.xz * 0.23 + 7.0), mGr = mFbm(vMeteoP.xz * 2.1);
        mNeve *= 1.0 - 0.3 * smoothstep(0.52, 0.75, mCo) * smoothstep(0.42, 0.62, mGr);
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.72, 0.79, 0.88), vec3(0.91, 0.925, 0.94), smoothstep(0.28, 0.68, mCo * 0.7 + mGr * 0.3)), mNeve); }` : ''}
      ${BRINA[tipo] ? `if (uBrina > 0.0) {
        // la brina: un velo bianco di cristalli sulle superfici piatte, più fitto a chiazze; dove batte il sole se ne va
        float mB = uBrina * (${BRINA[tipo]}) * (1.0 - 0.92 * uSoleB * mValle(vMeteoP)) * (0.55 + 0.6 * mFbm(vMeteoP.xz * 1.7 + 3.0));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.8, 0.84, 0.88) * (0.92 + 0.16 * mFbm(vMeteoP.xz * 9.0)), clamp(mB, 0.0, 0.82)); }` : ''}
      ${strada ? `if (uBrina > 0.0) {
        // sulla strada le auto tengono via la brina: resta sul bordo; all'ombra qualche chiazza di ghiaccio scuro e lucido
        float mOm = 1.0 - mValle(vMeteoP) * uSoleB;
        mGhiaccio = uBrina * mOm * smoothstep(0.6, 0.7, mFbm(vMeteoP.xz * 0.07 + 11.0));
        diffuseColor.rgb *= 1.0 - 0.28 * mGhiaccio;
        float mBordo = uBrina * mOm * smoothstep(vLarg * 0.5 - 0.9, vLarg * 0.5 - 0.15, abs(vStrada.x)) * (0.4 + 0.6 * mFbm(vMeteoP.xz * 2.3));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.74, 0.78, 0.82), clamp(mBordo, 0.0, 0.7)); }` : ''}`)
    if (bagna) {
      f = f.replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, ${tipo === 'pietra' ? '0.3' : '0.24'}, uBagnato);
        roughnessFactor = mix(roughnessFactor, 0.035, mPozza);
        roughnessFactor = mix(roughnessFactor, 0.75, mNeve);
        roughnessFactor = mix(roughnessFactor, 0.12, mGhiaccio);`)
      // nelle pozzanghere l'acqua è piatta (riflessi netti) e la pioggia fa i cerchi
      f = f.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        normal = normalize(mix(normal, normalize(vNormal) * faceDirection, uBagnato * 0.75));
        if (mPozza > 0.01) {
          vec3 mPiatta = normalize(vNormal) * faceDirection;
          if (uPioggia > 0.0) {
            vec2 mC = vMeteoP.xz * 1.7; vec2 mId = floor(mC); vec2 mF = fract(mC) - 0.5;
            float mT = fract(uTempo * 0.9 + mHash(mId));
            float mR = length(mF - (vec2(mHash(mId + 1.3), mHash(mId + 2.7)) - 0.5) * 0.4);
            float mOnda = sin((mR - mT * 0.45) * 36.0) * smoothstep(0.0, 0.06, mT * 0.45 - mR + 0.06) * (1.0 - mT);
            // da lontano i cerchi sono più fitti dei pixel: spariscono invece di sfarfallare
            float mAa = clamp(1.0 - fwidth(mC.x) * 5.0, 0.0, 1.0);
            mPiatta = normalize(mPiatta + vec3(mF.x, 0.0, mF.y) * mOnda * 0.14 * uPioggia * mAa);
          }
          normal = normalize(mix(normal, mPiatta, mPozza));
        }
        // antialiasing del riflesso: dove la normale cambia più in fretta dei pixel (trama dell'asfalto lontana, cerchi
        // della pioggia) l'acqua lucida farebbe puntini che si accendono e spengono, soprattutto col faro di notte
        // e senza SMAA (telefoni). Lì la superficie si fa un po' meno liscia (Kaplanyan e Hoffman, 2016)
        {
          vec3 mDu = dFdx(normal), mDv = dFdy(normal);
          float mVar = 0.25 * (dot(mDu, mDu) + dot(mDv, mDv));
          roughnessFactor = sqrt(clamp(roughnessFactor * roughnessFactor + min(2.0 * mVar, 0.18), 0.0, 1.0));
        }`)
    } else if (neve) {
      f = f.replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.8, mNeve);')
    }
    // finestre accese: nelle facciate disegnate si sa dov'è il vetro; in quelle fotografiche si accendono le parti scure
    if (tipo === 'muri') {
      f = f.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        #ifdef USE_MAP
        if (uNotte > 0.0) {
          // solo i vetri sono blu (trame.ts); cella e facciata le prepara case.ts
          vec2 mCel = cella;
          float mFin = smoothstep(1.7, 2.3, facciata.b / (facciata.r + 0.004));
          float mAcc = step(1.0 - 0.42 * uNotte, mHash(mCel * 0.37));
          vec3 mCalda = mix(vec3(1.0, 0.55, 0.22), vec3(1.0, 0.8, 0.5), mHash(mCel + 3.1));
          // da lontano una finestra è più piccola di un paio di pixel e, senza antialiasing (telefoni), a ogni passo
          // si accende e si spegne: man mano che le celle (un piano per una finestra) rimpiccioliscono sullo schermo
          // il vetro diventa la sua media e poi anche l'accesa o spenta diventa la media. La media è un po' più bassa del
          // vero vetro (un ottavo della cella): così da lontano non si vede un muro acceso piatto ma una luce calda leggera
          float mPx = max(length(dFdx(vMapUv)), length(dFdy(vMapUv))); // celle per pixel
          mFin = mix(mFin, 0.07, smoothstep(0.14, 0.4, mPx));
          float mMedia = smoothstep(0.4, 1.0, mPx);
          mAcc = mix(mAcc, 0.42 * uNotte, mMedia); mCalda = mix(mCalda, vec3(1.0, 0.68, 0.36), mMedia);
          totalEmissiveRadiance += mCalda * mFin * mAcc * uNotte * 2.2;
        }
        #endif`)
    }
    if (tipo === 'facciate') {
      f = f.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        #ifdef USE_MAP
        if (uNotte > 0.0) {
          float mLum = dot(texture2D(map, vMapUv).rgb, vec3(0.3, 0.59, 0.11));
          // le stanze sono celle del mondo: si cerca la cella un po' dentro al muro, non sulla sua superficie, che
          // altrimenti (muri allineati agli assi) cade proprio sul confine e si accende e spegne a puntini
          vec3 mStanza = (vMeteoP - vMeteoN * 0.6) / vec3(2.4, 2.9, 2.4);
          float mAcc = step(1.0 - 0.35 * uNotte, mHash3(floor(mStanza)));
          float mScura = 1.0 - smoothstep(0.08, 0.22, mLum);
          // da lontano (stanze di un paio di pixel) la media, come per i muri disegnati
          float mPx = length(fwidth(mStanza));
          mAcc = mix(mAcc, 0.35 * uNotte, smoothstep(0.4, 1.0, mPx));
          mScura = mix(mScura, 0.08, smoothstep(0.2, 0.6, mPx));
          totalEmissiveRadiance += vec3(1.0, 0.66, 0.34) * mAcc * mScura * uNotte * 1.6;
        }
        #endif`)
    }
    sh.fragmentShader = f
  }
  mat.customProgramCacheKey = () => `${chiave()}|meteo-${tipo}`
  mat.needsUpdate = true
}

// ---------------------------------------------------------------- cielo disegnato (coperto, nebbia, notte)
/** la faccia della luna: foto di Gregory H. Revera, CC BY-SA 3.0 (Wikimedia Commons, FullMoon2010.jpg), ritagliata sul disco */
let facciaLuna: THREE.Texture | null = null
const FACCIA_LUNA = () => facciaLuna ??= new THREE.TextureLoader().load('./cielo/luna.webp', (t) => { t.needsUpdate = true })
function materialeCielo(leggero: boolean) {
  return new THREE.ShaderMaterial({
    defines: leggero ? { LEGGERO: '' } : {},
    side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false,
    uniforms: {
      uAlto: { value: new THREE.Color() }, uOrizzonte: { value: new THREE.Color() }, uSotto: { value: new THREE.Color() },
      uNuvole: { value: 0 }, uStelle: { value: 0 }, uLuna: { value: 0 }, uDirLuna: { value: new THREE.Vector3(0, 1, 0) }, uSoleLuna: { value: new THREE.Vector3(0, -1, 0) }, uPiena: { value: 1 },
      uPolo: { value: new THREE.Vector3(0, Math.sin(THREE.MathUtils.degToRad(45.853)), -Math.cos(THREE.MathUtils.degToRad(45.853))) }, tLuna: { value: FACCIA_LUNA() },
      uSole: { value: 0 }, uDirSole: { value: new THREE.Vector3(0, 1, 0) }, uTintaSole: { value: new THREE.Color() },
      uTempo: { value: 0 }, uLampo: { value: 0 },
      uStrati: { value: new THREE.Vector3(0.3, 0.1, 0.3) }, uVentoC: { value: new THREE.Vector2(1, 0.5) },
    },
    vertexShader: /* glsl */`varying vec3 vDir;
      void main() { vDir = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }`,
    fragmentShader: /* glsl */`uniform vec3 uAlto, uOrizzonte, uSotto, uDirLuna, uDirSole, uTintaSole, uSoleLuna, uPolo; uniform sampler2D tLuna; uniform float uSole, uNuvole, uStelle, uLuna, uTempo, uLampo, uPiena; uniform vec3 uStrati; uniform vec2 uVentoC;
      varying vec3 vDir;
      float h1(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
      float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float rum(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + 1.0), f.x), f.y); }
      float fbm(vec2 p) { float a = 0.0, k = 0.5; for (int i = 0; i < 4; i++) { a += k * rum(p); p *= 2.03; k *= 0.5; } return a; }
      #ifdef LEGGERO
      float fbm3(vec2 p) { return 0.62 * rum(p) + 0.38 * rum(p * 2.07 + 5.3); }
      #else
      float fbm3(vec2 p) { float a = 0.0, k = 0.5; for (int i = 0; i < 3; i++) { a += k * rum(p); p *= 2.07; k *= 0.5; } return a / 0.875; }
      #endif
      void main() {
        vec3 d = normalize(vDir); float h = d.y;
        vec3 c = mix(uOrizzonte, uAlto, pow(smoothstep(-0.02, 0.55, h), 0.65));
        c = mix(c, uSotto, smoothstep(0.0, -0.12, h));
        // il sole: alone largo che scalda l'orizzonte, alone stretto e disco
        float ms = max(dot(d, uDirSole), 0.0) * uSole;
        c = mix(c, uTintaSole, 0.55 * pow(ms, 10.0) * uSole);
        c += uTintaSole * (0.25 * pow(ms, 180.0) + 0.5 * pow(ms, 3000.0));
        // il disco vero: mezzo grado, il bordo più scuro del centro, e più aria attraversa (basso sull'orizzonte) più
        // perde il blu e il verde: bianco alto nel cielo, giallo, arancio al tramonto
        float angS = length(d - uDirSole), RS = 0.00465, aaS = max(fwidth(angS), 1e-5);
        float discoS = 1.0 - smoothstep(RS - aaS, RS + aaS, angS), muS = sqrt(max(0.0, 1.0 - angS * angS / (RS * RS)));
        float hS = max(degrees(asin(clamp(uDirSole.y, -1.0, 1.0))), 0.0), ariaS = 1.0 / (sin(radians(hS)) + 0.15 * pow(hS + 3.885, -1.253));
        c += discoS * (0.45 + 0.55 * muS) * vec3(1.0, 0.97, 0.92) * exp(-vec3(0.09, 0.16, 0.3) * ariaS) * 30.0 * uSole;
        // il vento porta le nuvole: verso dove soffia, più veloce in quota (uVentoC: m/s al suolo, x est, z sud)
        float vv = length(uVentoC); vec2 w = vv > 0.01 ? uVentoC / vv : vec2(0.9, 0.44); vv = max(vv, 0.8);
        // nuvole: uno strato piatto visto in prospettiva (cumuli verso i 1500 m), che scorre col vento
        vec2 q = d.xz / (max(h, 0.02) + 0.12) * 1.3 + w * uTempo * 0.0011 * vv;
        float n = fbm(q);
        float copre = uNuvole * smoothstep(-0.02, 0.25, h);
        vec3 nuvola = mix(uAlto, uOrizzonte, 0.55) * (0.78 + 0.45 * n);
        vec3 coperto = mix(c, nuvola, copre * (0.45 + 0.55 * smoothstep(0.3, 0.7, n)));
        if (uSole > 0.0) {
          vec3 chiaro = c;
          // il sole basso tinge di più le nuvole alte: restano accese anche quando giù è già ombra
          float basso = 1.0 - smoothstep(0.03, 0.3, uDirSole.y);
          // cirri, sopra gli 8 km: fili lunghi tirati dal vento in quota, a banchi, sottili e chiari; fitti fanno il velo lattiginoso
          if (uStrati.z > 0.01) {
            vec2 pa = d.xz / (max(h, 0.02) + 0.05), wp = vec2(-w.y, w.x);
            vec2 qa = vec2(dot(pa, w) * 0.5 - uTempo * 0.0006 * vv, dot(pa, wp) * 4.2);
            float fa = fbm3(qa + vec2(0.0, 1.1 * rum(qa * vec2(0.5, 0.12))));
            float banco = smoothstep(0.75 - 0.6 * uStrati.z, 1.0 - 0.5 * uStrati.z, fbm3(pa * 0.32 + 7.1 - w * uTempo * 0.0005 * vv));
            float ca = smoothstep(0.42, 0.78, fa) * banco * smoothstep(0.03, 0.22, h) * (0.25 + 0.3 * uStrati.z);
            vec3 cirro = mix(vec3(0.97, 0.98, 1.0), uTintaSole * 1.15, 0.2 + 0.6 * basso) * mix(uOrizzonte, vec3(1.0), 0.6);
            chiaro = mix(chiaro, cirro, ca);
            chiaro = mix(chiaro, mix(uOrizzonte, vec3(0.93), 0.5), 0.35 * uStrati.z * uStrati.z * smoothstep(-0.02, 0.3, h));
          }
          // altocumuli, fra 3 e 8 km: le «pecorelle», fiocchi piccoli e tondi a banchi, il centro chiaro e il bordo in ombra
          if (uStrati.y > 0.01) {
            vec2 pm = d.xz / (max(h, 0.02) + 0.07) + w * uTempo * 0.0004 * vv;
            float banco = smoothstep(0.9 - 0.75 * uStrati.y, 1.05 - 0.6 * uStrati.y, fbm3(pm * 1.6 + 3.7));
            // a file un po' storte, di traverso al vento: la griglia piegata dal rumore, fiocchi diversi e qualcuno che manca
            vec2 wq = vec2(-w.y, w.x), qm = vec2(dot(pm, w) * 9.0, dot(pm, wq) * 12.5);
            qm += 1.3 * vec2(rum(pm * 2.3), rum(pm * 2.3 + 9.1)) - 0.65;
            vec2 ic = floor(qm), fc = fract(qm); float fi = 0.0, dm = 1.0;
            for (int j = -1; j <= 1; j++) for (int k = -1; k <= 1; k++) {
              vec2 o = vec2(float(j), float(k)), r = vec2(h2(ic + o), h2(ic + o + 17.3));
              float c0 = h2(ic + o + 3.1), c1 = h2(ic + o + 7.7);
              float dd = length(o + 0.15 + 0.7 * r - fc) / (0.55 + 0.75 * c0);
              float c = smoothstep(0.75, 0.12, dd) * smoothstep(c1 - 0.12, c1 + 0.12, 0.25 + 0.75 * banco) * (0.65 + 0.35 * c0);
              if (c > fi) { fi = c; dm = dd; }
            }
            // lontano (in basso) i fiocchi diventano troppo piccoli per vederli: si fondono in una tinta sola
            float vicino = smoothstep(0.05, 0.3, h);
            float cm = mix(0.4, fi, vicino) * banco * smoothstep(0.03, 0.16, h) * 0.8;
            vec3 pecora = mix(uOrizzonte * 0.98, uTintaSole, 0.18 + 0.5 * basso + 0.3 * pow(ms, 4.0)) * mix(0.9, 0.8 + 0.3 * smoothstep(0.6, 0.1, dm), vicino);
            chiaro = mix(chiaro, pecora, cm);
          }
          // cumuli staccati, chiari verso il sole (fra 0 e 1 solo mentre il tempo cambia: si mescolano i due cieli)
          nuvola = mix(uOrizzonte * 0.92, uTintaSole, 0.25 + 0.55 * pow(ms, 3.0)) * (0.82 + 0.3 * smoothstep(0.75, 0.5, n));
          float copreS = uStrati.x > 0.0 ? smoothstep(0.86 - uStrati.x, 1.02 - uStrati.x, n + 0.08 * h) * smoothstep(0.02, 0.2, h) * 0.9 : 0.0;
          c = mix(coperto, mix(chiaro, nuvola, copreS), min(uSole, 1.0));
          copre = mix(copre, copreS, min(uSole, 1.0));
        } else c = coperto;
        // le stelle sono quelle vere (stelle.ts), disegnate a parte
        // la luna: grande quanto è davvero (mezzo grado), con la sua faccia (la foto di luna.webp, il nord del disco verso
        // il polo nord celeste), la fase vera (illuminato il lato girato verso il sole; il resto appena visibile per la luce
        // cinerea) e l'alone dell'aria attorno, che con la luna piena è largo e con la falce quasi non c'è
        if (uLuna > 0.0) {
          float m = dot(d, uDirLuna);
          vec3 su = normalize(uPolo - uDirLuna * dot(uPolo, uDirLuna)), dx = cross(uDirLuna, su);
          vec2 q = vec2(dot(d, dx), dot(d, su)) / 0.00455;
          float rq = length(q), bordo = max(fwidth(rq), 0.02), disco = (1.0 - smoothstep(1.0 - bordo, 1.0 + bordo, rq)) * step(0.0, m);
          vec3 nL = dx * q.x + su * q.y - uDirLuna * sqrt(max(0.0, 1.0 - min(dot(q, q), 1.0)));
          float luce = mix(0.02, 1.0, smoothstep(-0.03, 0.03, dot(nL, uSoleLuna)));
          float albedo = texture2D(tLuna, clamp(q * 0.5 + 0.5, 0.0, 1.0)).r;
          float suOriz = smoothstep(-0.01, 0.02, uDirLuna.y);
          c += vec3(1.0, 0.97, 0.9) * disco * luce * (0.4 + 2.6 * albedo) * uLuna * suOriz;
          c += vec3(0.45, 0.55, 0.8) * (pow(max(m, 0.0), 2500.0) * 0.35 + pow(max(m, 0.0), 250.0) * 0.12) * uLuna * suOriz * uPiena * uPiena;
        }
        c *= 1.0 + uLampo * 5.0 * (0.6 + 0.4 * n);
        gl_FragColor = vec4(c, 1.0);
      }`,
  })
}

// ---------------------------------------------------------------- pioggia e fiocchi, tutto nello shader
class Precipitazione {
  readonly mesh: THREE.Mesh
  readonly mat: THREE.ShaderMaterial
  constructor(n: number) {
    const base = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0)
    const g = new THREE.InstancedBufferGeometry()
    g.index = base.index
    g.setAttribute('position', base.attributes.position)
    g.setAttribute('uv', base.attributes.uv)
    const seme = new Float32Array(n * 4)
    for (let i = 0; i < seme.length; i++) seme[i] = Math.random()
    g.setAttribute('seme', new THREE.InstancedBufferAttribute(seme, 4))
    g.instanceCount = n
    this.mat = new THREE.ShaderMaterial({
      // da tutt'e due i lati: le gocce danno la schiena alla camera, e con le sole facce davanti non si vedevano
      transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide,
      uniforms: {
        uMoto: { value: new THREE.Vector3() }, uScia: { value: new THREE.Vector3() }, uPixel: { value: 0.0015 },
        uCentro: { value: new THREE.Vector3() }, uBox: { value: new THREE.Vector3(30, 20, 30) }, uTempo: { value: 0 },
        uVel: { value: 9 }, uVento: { value: new THREE.Vector2(1.2, 0.6) }, uLargh: { value: 0.012 }, uLungh: { value: 0.55 },
        uNeve: { value: 0 }, uColore: { value: new THREE.Color(0.7, 0.75, 0.8) }, uAlfa: { value: 0.3 },
      },
      vertexShader: /* glsl */`uniform vec3 uCentro, uBox; uniform vec2 uVento; uniform vec3 uMoto, uScia; uniform float uTempo, uVel, uLargh, uLungh, uNeve, uPixel;
        attribute vec4 seme; varying vec2 vUv; varying float vA;
        void main() {
          vec3 p = seme.xyz * uBox;
          float taglia = fract(seme.w * 5.3); // i fiocchi grossi scendono più in fretta, i piccoli restano per aria
          p += uScia * mix(0.8 + 0.4 * seme.w, 0.55 + 0.75 * taglia, uNeve); // la strada fatta finora: con le raffiche il vento cambia, la goccia non salta
          p += uNeve * vec3(sin(uTempo * (0.7 + seme.x) + seme.w * 40.0), 0.35 * sin(uTempo * 1.7 + seme.z * 25.0), cos(uTempo * (0.6 + seme.y) + seme.w * 31.0)) * (0.9 - 0.5 * taglia);
          // i mulinelli: gruppi di fiocchi che girano insieme
          p.xz += uNeve * 0.7 * vec2(sin(p.z * 0.35 + uTempo * 0.8), cos(p.x * 0.31 - uTempo * 0.7));
          vec3 b = uCentro - uBox * 0.5;
          p = b + mod(p - b, uBox);
          vec3 aCam = cameraPosition - p; float dist = length(aCam); aCam /= dist;
          // la striscia segue la goccia come la vede chi corre: più si va forte, più viene incontro
          vec3 cade = vec3(uVento.x, -uVel, uVento.y) - uMoto;
          vec3 giu = normalize(cade);
          vec3 lato = normalize(cross(giu, aCam) + vec3(1e-4, 0.0, 1e-4));
          vec3 su = mix(-giu, normalize(cross(aCam, lato)), uNeve);
          float vicino = 1.0 - smoothstep(3.0, 9.0, dist);
          float lungo = mix(uLungh * (0.45 + 0.85 * fract(seme.w * 7.3)) * length(cade) / uVel, uLargh, uNeve);
          // mai più sottile di un pixel e mezzo: da lontano si schiarisce, non sparisce a pezzi
          float largo = max(uLargh, dist * uPixel * 1.5 * (1.0 - uNeve));
          // la neve: taglie diverse, sfocata e trasparente davanti all'occhio, un po' allungata quando si corre
          if (uNeve > 0.5) { largo = max(uLargh * (0.4 + 1.1 * taglia * taglia) * (1.0 + 0.7 * vicino), dist * uPixel * 1.6); lungo = largo * (1.0 + 0.09 * length(uMoto)); }
          vec3 w = p + lato * (position.x * largo) + su * ((position.y - 0.5 * uNeve) * lungo);
          vUv = uv;
          // spariscono piano ai bordi della scatola e troppo vicino alla camera
          vec3 r = abs(p - uCentro) / (uBox * 0.5);
          vA = (1.0 - smoothstep(0.7, 1.0, max(max(r.x, r.y), r.z))) * smoothstep(0.6, 2.0, dist) * mix(0.55 + 0.45 * uLargh / largo, 1.0, uNeve);
          // non tutte uguali: qualcuna spicca, molte si intuiscono, e la pioggia arriva a scrosci
          float scroscio = 0.5 + 0.5 * sin(p.x * 0.21 + p.z * 0.17 - uTempo * 1.9) * sin(p.z * 0.11 - uTempo * 0.7);
          vA *= mix(1.0, (0.5 + 0.5 * seme.x) * (1.0 - 0.7 * vicino), uNeve);
          vA *= mix((0.3 + 0.7 * pow(fract(seme.w * 13.7), 2.0)) * (0.6 + 0.55 * scroscio), 1.0, uNeve);
          gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
        }`,
      fragmentShader: /* glsl */`uniform vec3 uColore; uniform float uAlfa, uNeve; varying vec2 vUv; varying float vA;
        void main() {
          float a = uNeve > 0.5 ? smoothstep(0.5, 0.05, length(vUv - 0.5)) : (1.0 - abs(vUv.x - 0.5) * 2.0) * smoothstep(0.0, 0.3, vUv.y);
          gl_FragColor = vec4(uColore, a * uAlfa * vA);
        }`,
    })
    this.mesh = new THREE.Mesh(g, this.mat)
    this.mesh.frustumCulled = false
    this.mesh.renderOrder = 10
  }
}

/** Foglie e rametti che volano quando tira vento: girano su se stessi in una scatola attorno all'auto. */
class Foglie {
  readonly mesh: THREE.Mesh
  readonly g = new THREE.InstancedBufferGeometry()
  readonly mat: THREE.ShaderMaterial
  constructor(readonly n: number) {
    // una foglia: un rombo piegato lungo la nervatura
    this.g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -1, 0.5, 0.22, 0, 0, 0, 1, 0, 0, -1, 0, 0, 1, -0.5, 0.22, 0], 3))
    const seme = new Float32Array(n * 4)
    for (let i = 0; i < seme.length; i++) seme[i] = Math.random()
    this.g.setAttribute('seme', new THREE.InstancedBufferAttribute(seme, 4))
    this.mat = new THREE.ShaderMaterial({
      side: THREE.DoubleSide, fog: false,
      uniforms: { uCentro: { value: new THREE.Vector3() }, uScia: { value: new THREE.Vector3() }, uTempo: { value: 0 }, uLuce: { value: 1 } },
      vertexShader: /* glsl */`uniform vec3 uCentro, uScia; uniform float uTempo; attribute vec4 seme; varying vec3 vC;
        void main() {
          const vec3 S = vec3(46.0, 12.0, 46.0);
          vec3 p = seme.xyz * S + uScia * (0.65 + 0.7 * seme.w);
          p += vec3(sin(uTempo * 1.3 + seme.w * 40.0), 1.1 * sin(uTempo * 1.9 + seme.x * 30.0), cos(uTempo * 1.1 + seme.y * 35.0)) * 0.7;
          vec3 b = uCentro - S * 0.5; p = b + mod(p - b, S);
          vec3 r = abs(p - uCentro) / (S * 0.5); float bordo = 1.0 - smoothstep(0.8, 1.0, max(max(r.x, r.y), r.z));
          float A = uTempo * (3.0 + 5.0 * seme.x) + seme.y * 6.28, B = uTempo * (2.0 + 4.0 * seme.z) + seme.w * 6.28, ca = cos(A), sa = sin(A), cb = cos(B), sb = sin(B);
          vec3 q = position * (0.07 + 0.07 * seme.z) * bordo * smoothstep(4.0, 9.0, distance(p, cameraPosition)); // mai una foglia gigante davanti agli occhi
          q = vec3(q.x, ca * q.y - sa * q.z, sa * q.y + ca * q.z); q = vec3(cb * q.x + sb * q.z, q.y, cb * q.z - sb * q.x);
          vC = mix(mix(vec3(0.2, 0.24, 0.06), vec3(0.42, 0.25, 0.07), step(0.45, seme.w)), vec3(0.3, 0.13, 0.05), step(0.8, seme.w)) * (0.7 + 0.5 * abs(ca));
          gl_Position = projectionMatrix * viewMatrix * vec4(p + q, 1.0);
        }`,
      fragmentShader: /* glsl */`uniform float uLuce; varying vec3 vC; void main() { gl_FragColor = vec4(vC * uLuce, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    })
    this.mesh = new THREE.Mesh(this.g, this.mat)
    this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.name = 'foglie'
  }
}

// ---------------------------------------------------------------- pozze di luce finte (lampioni, fari delle altre auto)
const materialeLuce = (colore: string, intensità: number) => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
  uniforms: { uColore: { value: new THREE.Color(colore) }, uIntens: { value: intensità }, uNebbia: { value: 0 } },
  vertexShader: /* glsl */`varying vec2 vUv; varying float vDist; varying vec3 vTinta;
    #ifdef TINTA
    attribute vec3 tinta;
    #endif
    void main() { vUv = uv; vTinta = vec3(1.0);
      #ifdef TINTA
      vTinta = tinta;
      #endif
      vec4 w = modelMatrix * vec4(position, 1.0); vec3 aCam = cameraPosition - w.xyz; vDist = length(aCam);
      // come una decalcomania: il vertice si avvicina alla camera lungo la sua linea di vista, così sullo schermo resta
      // dov'è ma passa sempre davanti all'asfalto. Il margine cresce con la distanza, come l'errore del depth buffer
      // (a 16 o 24 bit sui telefoni): niente z-fighting, che il polygonOffset non bastava a togliere
      w.xyz += aCam / max(vDist, 0.001) * min(vDist * 0.5, 0.05 + vDist * 0.004);
      gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: /* glsl */`uniform vec3 uColore; uniform float uIntens, uNebbia; varying vec2 vUv; varying float vDist; varying vec3 vTinta;
    void main() {
      #ifdef CONO
        float lato = 1.0 - abs(vUv.x - 0.5) * 2.0;
        float a = pow(1.0 - vUv.y, 1.6) * smoothstep(0.0, 0.45, lato) * smoothstep(0.0, 0.06, vUv.y);
      #else
        float a = pow(max(0.0, 1.0 - length(vUv * 2.0 - 1.0)), 2.2);
      #endif
      float f = exp(-pow(vDist * uNebbia, 2.0));
      gl_FragColor = vec4(uColore * vTinta * a * uIntens * f, 1.0);
    }`,
})

interface Lampione { luce: THREE.Vector3; colore: THREE.Color; forza: number }
/** Il fascio dei fari nell'aria: per ogni faro un cono schiacciato lungo 22 m, un po' verso il basso come gli anabbaglianti,
 *  che si vede più al centro che ai bordi, nasce dal faro e si spegne in fondo; la parte che finirebbe sotto l'asfalto sfuma. */
function creaFascio(fari: THREE.Vector3[], fronte: THREE.Vector3) {
  if (!fari.length) fari = [new THREE.Vector3(-0.6, fronte.y, fronte.z), new THREE.Vector3(0.6, fronte.y, fronte.z)]
  // i fari veri sono due: se il modello ne ha di più (doppi), si tengono i due più esterni
  if (fari.length > 2) { fari.sort((a, b) => a.x - b.x); fari = [fari[0], fari[fari.length - 1]] }
  const L = 22, parti: THREE.BufferGeometry[] = []
  for (const f of fari) {
    const c = new THREE.CylinderGeometry(0.09, 2.6, L, 18, 6, true)
    c.translate(0, -L / 2, 0).rotateX(-Math.PI / 2) // la punta sul faro, il fondo 22 m avanti
    c.scale(1, 0.42, 1).rotateX(0.035).rotateY(-Math.sign(f.x) * -0.025) // schiacciato, un filo in giù e verso l'esterno
    c.translate(f.x, f.y, f.z + 0.05)
    const uv = c.attributes.position.array as Float32Array, lungo = new Float32Array(c.attributes.position.count), alto = new Float32Array(lungo.length)
    for (let i = 0; i < lungo.length; i++) { lungo[i] = (uv[i * 3 + 2] - f.z) / L; alto[i] = uv[i * 3 + 1] }
    c.setAttribute('lungo', new THREE.BufferAttribute(lungo, 1)); c.setAttribute('alto', new THREE.BufferAttribute(alto, 1))
    c.deleteAttribute('uv')
    parti.push(c)
  }
  const geo = parti.length > 1 ? mergeGeometries(parti)! : parti[0]
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
    uniforms: { forza: { value: 0 }, colore: { value: new THREE.Color('#fff1dc') } },
    vertexShader: `attribute float lungo; attribute float alto; varying float vL; varying float vA; varying vec3 vN; varying vec3 vV;
      void main(){ vL = lungo; vA = alto; vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform float forza; uniform vec3 colore; varying float vL; varying float vA; varying vec3 vN; varying vec3 vV;
      void main(){
        // più spesso dove lo si guarda attraverso, più tenue sul bordo (da dietro si guarda lungo il fascio: mai a zero)
        float centro = 0.3 + 0.7 * pow(abs(dot(normalize(vN), normalize(vV))), 1.2);
        float l = smoothstep(0.0, 0.06, vL) * (1.0 - smoothstep(0.35, 1.0, vL)) * (1.0 - 0.55 * vL);
        // sotto l'asfalto (il gruppo dell'auto ha lo zero a terra) non c'è: sfuma poco sopra
        float suolo = smoothstep(0.02, 0.3, vA);
        gl_FragColor = vec4(colore * (0.3 * forza * centro * l * suolo), 1.0);
      }`,
  })
  const m = new THREE.Mesh(geo, mat)
  m.name = 'fascio'; m.visible = false; m.renderOrder = 7; m.frustumCulled = false
  return m
}

/** Il cono dei fari delle altre auto: lungo sedici metri, in sei file posate sulla strada. */
const FILE_CONO = 6, LUNGO_CONO = 16

export class Meteo {
  /** la condizione di adesso (cambia a metà di un cambio previsto durante la corsa) */
  condizione: Condizione = 'sole'
  /** l'aspetto applicato adesso (durante un cambio è la miscela) */
  private v: Vivo = vuotoVivo()
  /** com'è fuori adesso: serve a chi si bagna o si sporca (auto.ts) */
  get clima(): { bagnato: number; pioggia: number; manto: number } { return this.v }
  /** per gli effetti dell'obiettivo (lente.ts): quanta pioggia cade e quanto tremola l'aria */
  get lente() { return { pioggia: Math.min(1, this.v.pioggia) * (1 - this.galleria), caldo: this.v.caldo * (1 - this.v.notte) } }
  /** quanto è buio, o quanto servono i fari (nebbia, galleria): da 0 a 1 */
  get buio() { return Math.max(this.v.notte, this.v.fari, this.galleria) }
  /** l'auto del giocatore è in galleria (0–1): fari accesi (main.ts) */
  galleria = 0
  private ora: Vivo = vuotoVivo()
  private inizio: Vivo = vuotoVivo()
  private condizioneInizio: Condizione = 'sole'
  /** il cambio previsto: verso cosa, da quanti secondi si corre, dopo quanto comincia e quanto dura */
  private piano: { verso: Vivo; c: Condizione; t: number; dopo: number; durata: number } | null = null
  /** 0 … 1: a che punto è il cambio (per le prove) */
  cambio = 0
  private variabile = false
  private tVar = 0
  private fasi = [Math.random() * 6.3, Math.random() * 6.3, Math.random() * 6.3, Math.random() * 6.3]
  private raffiche = 1.6
  /** durante un cambio previsto le luci che serviranno restano accese (a zero) dall'inizio: niente shader nuovi in corsa */
  private unione = { lampioni: false, fari: false }
  private lagoVivo: Scena['lago'] = null
  private acquaMat: THREE.MeshStandardMaterial | null
  private lampadeMat: THREE.MeshStandardMaterial | null
  private nGocce: number
  private suonoPrima = ''
  /** chi regola i suoni del tempo (main.ts): quanto piove, quanta neve, quanto è bagnato, quanto ovatta */
  suSuono: ((s: { pioggia: number; neve: number; bagnato: number; ovatta: number }) => void) | null = null
  private readonly U = {
    uBagnato: { value: 0 }, uPioggia: { value: 0 }, uNeve: { value: 0 }, uBrina: { value: 0 }, uSoleB: { value: 0 }, uNotte: { value: 0 }, uTempo: { value: 0 }, uVento: { value: 0.35 },
    uVerso: { value: new THREE.Vector2(0.9, 0.44) }, uSbatte: { value: 0 },
    uOmbre: { value: new THREE.Vector3(0, 0.7, 0) }, uOmbraV: { value: new THREE.Vector2() }, uSoleD: { value: new THREE.Vector3(0, 1, 0) },
    // l'ombra dei monti (ombra-monti.ts): la trama delle quote d'ombra, dove sta, e quanto rialzare la luce del sole
    // negli shader che ce l'hanno (il sole è abbassato per tutti dove sta la telecamera)
    tOmbraM: { value: new THREE.DataTexture(new Uint16Array([0]), 1, 1, THREE.RedFormat, THREE.HalfFloatType) as THREE.Texture }, uOmbraM: { value: new THREE.Vector4() }, uValleK: { value: 1 },
  }
  /** l'ombra dei monti veri, appena il rilievo c'è */
  private ombraMonti: OmbraMonti | null | undefined
  /** quanto sole arriva dove sta l'auto (ammorbidito) */
  private soleQui = 1
  private leggero: boolean
  /** qualità minima: niente ombre delle nuvole */
  private minima = false
  private sc: THREE.Scene
  private sky: Sky | null = null
  private emi: THREE.HemisphereLight | null = null
  private cielo: THREE.Mesh
  private matCielo: THREE.ShaderMaterial
  private pioggia: Precipitazione
  private foglie: Foglie
  private primaCam = new THREE.Vector3()
  private passoCam = new THREE.Vector3()
  private pozze: THREE.Mesh | null = null
  private luciLampioni: THREE.PointLight[] = []
  private lampioni: Lampione[] = []
  private conoMat = materialeLuce('#fff1d6', 0.55)
  private coni: { cono: THREE.Mesh; modello: ModelloAuto; z0: number; visto: boolean }[] = []
  private agganciate = new WeakMap<ModelloAuto, { spot: THREE.SpotLight | null; cono: THREE.Mesh | null; faro: THREE.MeshStandardMaterial | null; dietro: THREE.Vector3; fascio: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial> | null }>()
  private envCache = new Map<string, THREE.Texture>()
  private pmrem: THREE.PMREMGenerator
  private gocce: HTMLDivElement | null = null
  private prossimaGoccia = 0
  private lampo = 0
  private prossimoLampo = 8
  private tuoni: number[] = []
  private conta = 0
  private originale: {
    env: THREE.Texture | null; envI: number; sole: THREE.Color; soleI: number; dir: THREE.Vector3
    emi: [THREE.Color, THREE.Color, number]; nebbia: [THREE.Color, number]; acqua: [THREE.Color, number, number, number] | null
    lampade: number; sky: Record<string, number>
  }
  /** chi suona i tuoni (pioggia-audio.ts), se c'è */
  suTuono: ((forza: number) => void) | null = null

  private bloom: Bloom | null = null

  constructor(private scena: Scena, renderer: THREE.WebGLRenderer, q: Qualità, effetti: ConComposer | null = null) {
    this.sc = scena.scena
    // l'arcobaleno pronto da subito e già compilato: accenderlo in corsa non deve costare uno scatto
    if (!q.minima) { this.arco = new Arcobaleno(this.sc); this.arco.prepara(renderer, this.sc) }
    // le scie degli aerei in quota (aerei.ts) e i parapendii del Cornizzolo, nelle tappe da cui si vede (parapendii.ts)
    if (!q.minima) this.scie = new ScieAerei(this.sc, q.nome === 'bassa' ? 2 : 3)
    if (!q.minima && Parapendii.vicino(scena.pista)) { const n = Parapendii.quanti(); if (n) this.parapendii = new Parapendii(this.sc, scena.pista, n) }
    this.bassa_ = Math.min(...scena.pista.Y); this.alta = Math.max(...scena.pista.Y)
    this.leggero = q.nome === 'bassa' || matchMedia('(pointer: coarse)').matches
    this.minima = q.nome === 'bassa'
    this.pmrem = new THREE.PMREMGenerator(renderer)
    for (const p of effetti?.composer.passes ?? []) {
      const e = (p as { effects?: unknown[] }).effects
      const b = e?.find((x) => x instanceof BloomEffect) as Bloom | undefined
      if (b) this.bloom = b
    }
    this.sc.traverse((o) => {
      if (o instanceof Sky) this.sky = o
      if (o instanceof THREE.HemisphereLight) this.emi = o
    })
    const per = (nome: string) => this.sc.getObjectByName(nome) as THREE.Mesh | undefined
    const acqua = per('acqua')?.material as THREE.MeshStandardMaterial | undefined
    const lampade = per('lampade')?.material as THREE.MeshStandardMaterial | undefined
    this.lagoVivo = scena.lago
    this.acquaMat = acqua ?? null; this.lampadeMat = lampade ?? null
    const fog = this.sc.fog as THREE.FogExp2
    const u = this.sky?.material.uniforms
    this.originale = {
      env: this.sc.environment, envI: this.sc.environmentIntensity, sole: scena.sole.color.clone(), soleI: scena.sole.intensity,
      dir: scena.dirSole.clone(), emi: [this.emi?.color.clone() ?? new THREE.Color(), this.emi?.groundColor.clone() ?? new THREE.Color(), this.emi?.intensity ?? 1],
      nebbia: [fog.color.clone(), fog.density],
      acqua: acqua ? [acqua.color.clone(), acqua.roughness, acqua.normalScale.x, acqua.envMapIntensity] : null,
      lampade: lampade?.emissiveIntensity ?? 1.6,
      sky: u ? { turbidity: u.turbidity.value, rayleigh: u.rayleigh.value, mieCoefficient: u.mieCoefficient.value, cloudCoverage: u.cloudCoverage.value } : {},
    }

    // i materiali della scena: pioggia, neve, finestre, vento
    const tipi: [string, Tipo][] = [['asfalto', 'asfalto'], ['pietra', 'pietra'], ['marciapiede', 'marciapiede'], ['terreno', 'terreno'],
      ['montagne', 'montagne'], ['tetti', 'tetti'], ['coperture', 'tetti'], ['altreStrade', 'altre'], ['muri', 'muri'], ['facciate', 'facciate'], ['cordoli', 'marciapiede'], ['bandierine', 'bandierine']]
    for (const [nome, tipo] of tipi) {
      const m = per(nome)?.material
      if (m instanceof THREE.MeshStandardMaterial) innesta(m, tipo, this.U)
    }
    const fogliame = new Set<THREE.MeshStandardMaterial>()
    this.sc.traverse((o) => {
      if (o.name === 'alberi' && o instanceof THREE.InstancedMesh && o.material instanceof THREE.MeshStandardMaterial) fogliame.add(o.material)
    })
    // tutti gli alberi usano lo stesso materiale: va innestato una volta sola
    for (const m of fogliame) innesta(m, 'alberi', this.U)
    const foresta = this.sc.getObjectByName('foresta') as THREE.InstancedMesh | undefined
    if (foresta) soffiaBosco(foresta.material as THREE.MeshStandardMaterial, this.U)

    // cielo disegnato: segue la camera, si disegna per primo e sotto a tutto
    this.matCielo = materialeCielo(this.leggero)
    this.cielo = new THREE.Mesh(new THREE.SphereGeometry(1000, 32, 16), this.matCielo)
    this.cielo.frustumCulled = false; this.cielo.renderOrder = -1000; this.cielo.visible = false
    this.sc.add(this.cielo)
    this.stelle = new Stelle(this.sc, q.pixel)
    // quante stelle lascia vedere il cielo di qui (la magnitudine più debole a occhio nudo, scala di Bortle): in riva al
    // lago, in città, circa 4,7 (classe 7); sopra i 1100 m, lontano dalle luci (Morterone, Resinelli), circa 6,2 (classe 3)
    const quota = scena.pista.Y.reduce((a, b) => a + b, 0) / scena.pista.Y.length
    this.limiteStelle = 4.7 + 1.5 * THREE.MathUtils.clamp((quota - 250) / 900, 0, 1)

    this.nGocce = q.nome === 'alta' && !this.leggero ? 7600 : q.nome === 'media' && !this.leggero ? 5200 : 3400
    this.pioggia = new Precipitazione(this.nGocce)
    this.pioggia.mesh.visible = false
    this.sc.add(this.pioggia.mesh)
    this.foglie = new Foglie(q.nome === 'alta' ? 170 : q.nome === 'media' ? 100 : 60)
    this.sc.add(this.foglie.mesh)

    this.preparaLampioni(lampade ? per('lampade') as THREE.InstancedMesh : null)
  }

  /** Le pozze di luce sotto ogni lampione (una sola geometria) e poche luci vere vicino al giocatore. */
  private preparaLampioni(im: THREE.InstancedMesh | null) {
    if (!im) return
    const p = this.scena.pista, m4 = new THREE.Matrix4()
    const quota1 = (x: number, z: number, vicino: number) => {
      const q = p.trova(x, z, vicino)
      if (Math.abs(q.d) < q.larghezza / 2 + 1.4 && q.s > 0 && q.s < p.lunghezza) return q.y + (Math.abs(q.d) > q.larghezza / 2 ? 0.2 : 0.07)
      return p.quotaTerreno(x, z) + 0.08
    }
    // la griglia ha maglie di due metri e passa: sui dossi il triangolo, dritto, scenderebbe sotto l'asfalto. Ogni vertice
    // prende la quota più alta fra sé e i punti a mezza maglia, così la pozza sta sempre sopra la strada
    const quota = (x: number, z: number, vicino: number, m: number) =>
      Math.max(quota1(x, z, vicino), quota1(x + m, z, vicino), quota1(x - m, z, vicino), quota1(x, z + m, vicino), quota1(x, z - m, vicino))
    const P: number[] = [], UV: number[] = [], C: number[] = [], I: number[] = []
    const N = 6
    // i lampioni della città sono ambrati, le torri della gara bianche, più alte e più forti
    const fonti = Array.from({ length: im.count }, (_, k) => { im.getMatrixAt(k, m4); return { luce: new THREE.Vector3(0, 4.72, 1.2).applyMatrix4(m4), colore: new THREE.Color('#ffbf73'), forza: 1, R: 7.5 } })
    // le lanterne dei centri storici: più basse, la luce in cima al palo, pozza più piccola
    const ln = this.scena.scena.getObjectByName('lampade-lanterne') as THREE.InstancedMesh | undefined
    for (let k = 0; k < (ln?.count ?? 0); k++) { ln!.getMatrixAt(k, m4); fonti.push({ luce: new THREE.Vector3(0, 4.1, 0).applyMatrix4(m4), colore: new THREE.Color('#ffc27a'), forza: 0.85, R: 6 }) }
    for (const t of this.scena.torri) fonti.push({ luce: new THREE.Vector3(t.x + t.tx * 5, t.y, t.z + t.tz * 5), colore: new THREE.Color('#e6efff'), forza: 1.7, R: 13 })
    for (const { luce, colore, forza, R } of fonti) {
      this.lampioni.push({ luce, colore, forza })
      const base = P.length / 3, vicino = p.trova(luce.x, luce.z).i
      for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
        const u = i / N, v = j / N
        const x = luce.x + (u * 2 - 1) * R, z = luce.z + (v * 2 - 1) * R
        P.push(x, quota(x, z, vicino, R / N), z); UV.push(u, v); C.push(colore.r * forza, colore.g * forza, colore.b * forza)
      }
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
        const a = base + j * (N + 1) + i, b = a + 1, c = a + N + 1, d = c + 1
        I.push(a, c, b, b, c, d)
      }
    }
    if (P.length) {
      const g = new THREE.BufferGeometry()
      g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3))
      g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2))
      g.setAttribute('tinta', new THREE.Float32BufferAttribute(C, 3))
      g.setIndex(I)
      const mp = materialeLuce('#ffffff', 0.32); mp.defines = { TINTA: '' }
      this.pozze = new THREE.Mesh(g, mp)
      this.pozze.visible = false
      this.pozze.renderOrder = 5
      this.sc.add(this.pozze)
    }
    // luci vere: solo su computer, in qualità media e alta
    const n = this.leggero ? 0 : this.scena.q.nome === 'alta' ? 6 : 4
    for (let i = 0; i < Math.min(n, this.lampioni.length); i++) {
      const l = new THREE.PointLight('#ffc07a', 0, 24, 1.8)
      l.visible = false
      this.luciLampioni.push(l); this.sc.add(l)
    }
  }

  /** L'aspetto di una condizione con le sue sfumature, tutto risolto in numeri e colori. */
  private vivo(c: Condizione, sf?: Sfumature | null): Vivo {
    const a = ASPETTI[c], o = this.originale, bassa = this.scena.q.nome === 'bassa'
    const v: Vivo = {
      notte: a.notte, pioggia: a.pioggia ? 1 : 0, neve: a.neve ? 1 : 0, manto: a.neve ? 1 : 0, bagnato: a.bagnato, aderenza: a.aderenza,
      foto: a.foto ? 1 : 0, tramonto: c === 'tramonto' ? 1 : 0, brina: 0, caldo: 0,
      alto: new THREE.Color(a.cielo.alto), orizzonte: new THREE.Color(a.cielo.orizzonte), sotto: new THREE.Color(a.cielo.sotto),
      nuvole: a.cielo.nuvole, basse: a.cielo.nuvole, medie: c === 'tramonto' ? 0.3 : c === 'sole' ? 0.12 : 0, alte: c === 'tramonto' ? 0.5 : c === 'sole' ? 0.3 : 0,
      stelle: a.cielo.stelle, luna: a.cielo.luna, disco: a.cielo.sole ? 1 : 0, tinta: new THREE.Color(a.cielo.sole ?? '#000'),
      soleC: a.sole ? new THREE.Color(a.sole.colore) : o.sole.clone(), soleI: a.sole ? a.sole.intensità : o.soleI,
      dir: a.sole ? new THREE.Vector3().setFromSphericalCoords(1, Math.PI / 2 - THREE.MathUtils.degToRad(a.sole.elev), THREE.MathUtils.degToRad(a.sole.azim)) : o.dir.clone(),
      // di notte sui telefoni il fondo è un po' più chiaro: ci sono meno lampioni veri e lo schermo si guarda anche all'aperto
      emiC: a.emi[2] > 0 ? new THREE.Color(a.emi[0]) : o.emi[0].clone(), emiT: a.emi[2] > 0 ? new THREE.Color(a.emi[1]) : o.emi[1].clone(),
      emiI: a.emi[2] > 0 ? a.emi[2] * (a.notte > 0.5 && this.leggero ? 1.25 : 1) : o.emi[2],
      env: a.foto ? a.env || o.envI : a.env, sfondo: a.sfondo,
      nebbiaC: a.nebbia[1] > 0 ? new THREE.Color(a.nebbia[0]) : o.nebbia[0].clone(), nebbiaD: a.nebbia[1] > 0 ? a.nebbia[1] : o.nebbia[1],
      lampade: a.notte > 0 ? a.lampade : o.lampade,
      soglia: a.bloom[1] > 0 ? a.bloom[0] : 1, bloomI: a.bloom[1] > 0 ? a.bloom[1] * (bassa ? 0.8 : 1) : bassa ? 0.5 : 0.65,
      lampi: a.lampi, vento: a.vento, deriva: new THREE.Vector2(a.neve ? 0.4 : (a.pioggia ? 2.8 : 1.4) * a.vento, a.neve ? 0.2 : (a.pioggia ? 1.4 : 0.7) * a.vento), fari: a.fari,
    }
    // il sole dov'è davvero sopra Lecco oggi (luna.ts): di giorno adesso o a mezzogiorno, al tramonto stasera a 7°;
    // di notte resta la luce della notte
    if (c === 'sole' || c === 'tramonto' || c === 'nebbia' || c === 'pioggia' || c === 'neve') {
      v.dir.copy(soleDelGiorno(c === 'tramonto' ? 'tramonto' : 'giorno'))
      // la luce del sole basso attraversa più aria: un po' più calda (la tinta del tramonto è già scelta a mano)
      if (c !== 'tramonto') {
        const h = Math.max(1, THREE.MathUtils.radToDeg(Math.asin(v.dir.y))), aria = 1 / (Math.sin(THREE.MathUtils.degToRad(h)) + 0.15 * (h + 3.885) ** -1.253)
        v.soleC.multiply(new THREE.Color(Math.exp(-0.03 * (aria - 1)), Math.exp(-0.06 * (aria - 1)), Math.exp(-0.12 * (aria - 1))))
      }
    }
    if (sf) this.sfumatura(v, c, sf)
    return v
  }

  /** Il tempo vero dentro la condizione: foschia, gocce e fiocchi, vento, nuvole, asfalto bagnato, lampi. */
  private sfumatura(v: Vivo, c: Condizione, sf: Sfumature) {
    const piove = c === 'pioggia' || c === 'nottePioggia', nevica = c === 'neve' || c === 'notteNeve'
    if (sf.nuvole !== undefined) {
      const n = fra(sf.nuvole, 0, 1)
      if (c === 'sole' || c === 'tramonto') {
        v.nuvole = v.basse = 0.06 + 0.8 * n
        // senza i tre strati: qualche velo in alto e qualche pecorella quando il cielo non è sgombro
        v.medie = 0.35 * n; v.alte = 0.2 + 0.45 * n
      }
      else if (c === 'notte') { v.nuvole = 0.1 + 0.9 * n; v.stelle *= (1 - n) ** 2; v.luna *= 1 - rampa(n, 0.7, 1) }
      else if (c === 'nebbia') v.nuvole = 0.4 + 0.4 * n
    }
    if (sf.strati && (c === 'sole' || c === 'tramonto')) {
      // i tre strati veri: i cumuli in basso, le «pecorelle» a metà, i cirri in alto
      const [b, m, a] = sf.strati.map((x) => fra(x, 0, 1))
      v.basse = b > 0.02 ? 0.06 + 0.8 * b : 0; v.medie = m; v.alte = a
      // il velo dei cirrostrati (alte fitte) toglie un po' di sole; i cumuli lo fanno a tratti (varia)
      v.soleI *= 1 - 0.18 * a * a - 0.15 * m * m
    }
    let k = 1
    if (sf.precipitazione !== undefined && (piove || nevica)) {
      // 0,5 mm/h pioviggine, 2,5 pioggia, 8 e più acquazzone; la neve fitta ha meno acqua
      const mm = Math.max(0, sf.precipitazione)
      k = fra(piove ? 0.75 * Math.sqrt(mm / 2.5) : 0.7 * Math.sqrt(mm), 0.15, 1.4)
      if (piove) { v.pioggia = k; v.bagnato = Math.min(1, 0.65 + k); v.aderenza = 0.9 - 0.07 * Math.min(k, 1) } else v.neve = k
      // con la pioggia fine il cielo è più chiaro, con l'acquazzone più scuro
      const luce = fra(1.12 - 0.16 * k, 0.9, 1.1)
      v.alto.multiplyScalar(luce); v.orizzonte.multiplyScalar(luce); v.emiI *= luce
    }
    if (sf.visibilita !== undefined) {
      // nebbia esponenziale al quadrato: a «visibilità» metri passa il 2% della luce, densità = 1,98 / visibilità
      // (la «nebbia» del gioco, 0,0065, è una visibilità di circa 300 m)
      const d = fra(1.98 / Math.max(sf.visibilita, 30), 0.00006, 0.0095)
      if (c === 'nebbia') v.nebbiaD = Math.max(d, 0.00012)
      else if (piove || nevica) v.nebbiaD = Math.max(d, v.nebbiaD * fra(0.45 + 0.55 * k, 0.4, 1.5))
      else {
        v.nebbiaD = Math.max(v.nebbiaD, d)
        // di notte la nebbia è grigia, schiarita dai lampioni
        if (c === 'notte' && sf.visibilita < 1500) v.nebbiaC.lerp(NEBBIA_NOTTE, 1 - sf.visibilita / 1500)
      }
    }
    if (sf.vento !== undefined) {
      v.vento = fra(sf.vento / 22, 0.05, 1.4)
      // la pioggia di traverso: verso dove va il vento (il contrario di da dove viene); nel gioco x va a est e z a sud
      const da = THREE.MathUtils.degToRad(sf.ventoDa ?? 225)
      const m = Math.min((sf.vento / 3.6) * (nevica ? 0.45 : 0.55), nevica ? 5 : 7)
      v.deriva.set(-Math.sin(da) * m, Math.cos(da) * m)
    }
    if (sf.bagnato !== undefined && !piove && !nevica) { v.bagnato = fra(sf.bagnato, 0, 1); v.aderenza = 1 - 0.15 * v.bagnato }
    if (sf.lampi !== undefined) v.lampi = Math.max(0, sf.lampi)
    // la brina: si posa nelle notti serene e fredde (da +1,5 °C in giù l'erba è già sotto zero; piena sotto i −2,5) e
    // resta fino a tarda mattina; col gelo vero resta tutto il giorno all'ombra. Col sole si scioglie prima dove batte
    // (negli shader: dove non c'è l'ombra dei monti). Sulla strada in ombra qualche chiazza di ghiaccio: un po' meno presa
    if (sf.temperatura !== undefined && !piove && !nevica) {
      const t = sf.temperatura, [hh, mm] = oraDiLecco(), ore = hh + mm / 60
      const scioglie = v.notte > 0.5 || ore < 7 ? 0 : rampa(ore, 9.5, 12.5) * (t < -3 ? 0.45 : 1)
      v.brina = rampa(1.5 - t, 0, 4) * (1 - scioglie)
      v.aderenza *= 1 - 0.06 * v.brina
      // il caldo: dai 25 °C, pieno sui 31, col sole, nelle ore calde (dalle 11 alle 18 circa) e con l'asfalto asciutto
      if (c === 'sole') v.caldo = rampa(t, 25, 31) * rampa(ore, 10.5, 12) * (1 - rampa(ore, 17.5, 19.5)) * (1 - v.bagnato)
    }
  }

  /**
   * Cambia condizione (anche a gara ferma, dal menu). `sfumature`: il tempo vero dentro la condizione (meteo-vero.ts).
   * `opzioni.poi`: il cambio previsto, che durante la corsa sfuma piano (`dopo` secondi, poi `durata` 30–60 s);
   * `opzioni.variabile`: schiarite, raffiche, pioggia che cresce e cala. Senza sfumature e opzioni è come sempre.
   */
  imposta(c: Condizione, sfumature?: Sfumature | null, opzioni: OpzioniMeteo = {}) {
    this.condizione = this.condizioneInizio = c
    this.inizio = this.vivo(c, sfumature)
    const poi = opzioni.poi
    this.piano = poi ? { verso: this.vivo(poi.condizione, poi.sfumature), c: poi.condizione, t: 0, dopo: Math.max(0, opzioni.dopo ?? 12), durata: fra(opzioni.durata ?? 45, 30, 60) } : null
    this.cambio = 0
    this.variabile = !!opzioni.variabile
    this.tVar = 0
    this.raffiche = sfumature?.raffiche && sfumature.vento ? fra(sfumature.raffiche / Math.max(sfumature.vento, 3), 1.1, 2.6) : 1.6
    const p = this.piano
    this.unione = unioneDi(this.inizio, p?.verso)
    copiaVivo(this.ora, this.inizio)
    this.applica(this.ora, c)
    this.lampo = 0; this.prossimoLampo = 4 + Math.random() * 8; this.tuoni = []
  }

  /** Corsa nuova (o ripartita): il tempo torna com'era alla partenza e il cambio previsto ricomincia da capo. */
  riarma() {
    if (!this.piano && !this.variabile) return
    if (this.piano) this.piano.t = 0
    this.cambio = 0; this.tVar = 0
    this.condizione = this.condizioneInizio
    copiaVivo(this.ora, this.inizio)
    this.applica(this.ora, this.condizioneInizio)
  }

  /** Applica un aspetto a tutta la scena. Ogni fotogramma durante un cambio: solo numeri, colori e uniformi (nessun
   *  materiale nuovo, nessun define); l'ambiente dei riflessi passa all'altra condizione a metà, già compilato. */
  private applica(v: Vivo, c: Condizione) {
    this.v = v
    const o = this.originale, s = this.scena
    fondoStrada.aderenza = v.aderenza
    this.U.uBagnato.value = v.bagnato; this.U.uPioggia.value = Math.min(1, v.pioggia)
    this.U.uNeve.value = v.manto; this.U.uNotte.value = v.notte; this.U.uVento.value = v.vento; this.U.uBrina.value = v.brina
    this.U.uSoleB.value = (1 - v.notte) * rampa(v.dir.y, 0.03, 0.2)
    if (v.deriva.lengthSq() > 0.01) this.U.uVerso.value.copy(v.deriva).normalize()
    s.festa.uAria.value.copy(this.U.uVerso.value).multiplyScalar(0.45 + 1.7 * v.vento)
    s.soffio(v.vento)

    // sole (o luna) e luce del cielo
    s.sole.color.copy(v.soleC); s.sole.intensity = v.soleI; s.dirSole.copy(v.dir)
    // le ombre delle nuvole: solo col sole (sereno o tramonto), tante quanti i cumuli; col cielo tutto coperto non
    // c'è più sole che faccia ombre nette
    const ombre = !this.minima && (c === 'sole' || c === 'tramonto') ? 0.85 * (1 - v.notte) * rampa(v.basse, 0.02, 0.15) * (1 - rampa(v.basse, 0.82, 0.98)) * rampa(v.dir.y, 0.03, 0.12) : 0
    this.U.uOmbre.value.set(ombre, THREE.MathUtils.lerp(0.74, 0.34, Math.min(1, v.basse)), 0); this.U.uSoleD.value.copy(v.dir)
    if (this.emi) { this.emi.color.copy(v.emiC); this.emi.groundColor.copy(v.emiT); this.emi.intensity = v.emiI }
    const fog = this.sc.fog as THREE.FogExp2
    fog.color.copy(v.nebbiaC); fog.density = this.foschia = v.nebbiaD
    // la nebbia di valle (nebbia.ts): col tempo da nebbia un mare basso sotto il quale si sta dentro e sopra il quale si
    // esce al sole, se la tappa sale; col sereno l'aria è limpida, solo nei mesi freddi un filo di velo sull'acqua (su chilometri di lago si somma)
    const nebbiosa = rampa(v.nebbiaD, 0.0016, 0.006), sereno = (1 - nebbiosa) * (1 - Math.min(1, v.pioggia * 1.5)) * (1 - 0.7 * v.manto) * (1 - 0.6 * rampa(v.vento, 0.4, 1))
    // la nebbiolina del mattino sul lago: col fresco e l'aria ferma, dall'alba verso le nove e mezza, poi si dirada
    // col sole che scalda (alle undici non c'è più); più d'autunno e d'inverno, poca in primavera, quasi niente d'estate
    const [hh, mm] = oraDiLecco(), ore = hh + mm / 60, mattino = rampa(ore, 5.5, 6.5) * (1 - rampa(ore, 9.5, 11)) * (1 - v.notte)
    const stagioneVelo = { primavera: 0.4, estate: 0.12, autunno: 1, inverno: 0.85 }[s.stagione]
    const velo = (0.0022 * mattino * stagioneVelo + { primavera: 0, estate: 0, autunno: 0.00014, inverno: 0.0001 }[s.stagione]) * sereno * (minima ? 0 : 1), sale = this.alta - this.bassa_ > 150
    this.mattino = mattino * stagioneVelo
    // i panni stesi: con la pioggia, la neve o la nebbia fitta e di notte sono in casa
    mostraPanni(v.pioggia < 0.05 && v.neve < 0.05 && nebbiosa < 0.5 && v.notte < 0.5)
    // l'arcobaleno: ha appena piovuto (o pioviggina ancora, lontano), il sole c'è ed è basso (sotto i 42° sull'orizzonte
    // l'arco sta sopra l'orizzonte), il cielo non è tutto coperto
    const bagnato = Math.max(rampa(v.bagnato, 0.2, 0.6), rampa(v.pioggia, 0.01, 0.08)) * (1 - rampa(v.pioggia, 0.3, 0.6))
    const soleVisto = rampa(v.soleI, o.soleI * 0.35, o.soleI * 0.7) * rampa(v.dir.y, 0.02, 0.1) * (1 - rampa(v.dir.y, 0.55, 0.68))
    this.arcoQuanto = bagnato * soleVisto * (1 - nebbiosa) * (1 - v.notte) * (1 - v.neve) * (1 - rampa(v.nuvole, 0.75, 0.98))
    this.esce = sale ? nebbiosa : 0
    this.cimaBanco = THREE.MathUtils.lerp(this.bassa_ + 16, this.bassa_ + (this.alta - this.bassa_) * 0.42, nebbiosa)
    if (sale && nebbiosa > 0.02) impostaBanco(this.cimaBanco, 16, 0.011 * nebbiosa, v.nebbiaC, 14)
    else impostaBanco((s.pista.dati.acqua ?? this.bassa_) + 13 + 3 * this.mattino, 7 + 5 * this.mattino, velo, this.mattino > 0.05 ? this.bianca.copy(v.nebbiaC).lerp(BIANCA_MATTINO, 0.5 * this.mattino) : v.nebbiaC, 5)
    // i raggi fra gli alberi: col sole basso si vedono di più, con la foschia ancora di più, col coperto niente
    const basso = 1 - rampa(v.dir.y, 0.2, 0.75)
    s.bordo?.luce(v.soleI * (1 - v.notte * 0.45) * (0.022 + 0.05 * basso + 0.05 * rampa(v.nebbiaD, 0.0003, 0.004)) * (1 - Math.min(1, v.pioggia)) * (v.notte > 0.9 ? 0 : 1), v.dir, v.soleC)

    // Sky.js: non si vede, ma i suoi riflessi servono alle tappe senza foto dell'arrivo
    const u = this.sky?.material.uniforms
    if (u) {
      u.sunPosition.value.copy(s.dirSole)
      u.turbidity.value = THREE.MathUtils.lerp(o.sky.turbidity, 10, v.tramonto); u.rayleigh.value = THREE.MathUtils.lerp(o.sky.rayleigh, 3.2, v.tramonto)
      u.mieCoefficient.value = THREE.MathUtils.lerp(o.sky.mieCoefficient, 0.009, v.tramonto)
    }
    const cm = this.matCielo.uniforms
    cm.uSole.value = v.disco; cm.uTintaSole.value.copy(v.tinta); cm.uDirSole.value.copy(s.dirSole)
    cm.uAlto.value.copy(v.alto); cm.uOrizzonte.value.copy(v.orizzonte); cm.uSotto.value.copy(v.sotto)
    cm.uNuvole.value = v.nuvole; cm.uStrati.value.set(v.basse, v.medie, v.alte); cm.uVentoC.value.copy(v.deriva); cm.uStelle.value = v.stelle; cm.uLuna.value = v.luna
    if (!this.lunaPronta) { this.lunaPronta = true; this.mettiLuna() } else this.forzaLuna()

    // riflessi: di giorno la foto vera (attenuata al tramonto); altrimenti un ambiente generato dal cielo di qui
    // in grafica minima niente riflessi del cielo (sono letture in più su ogni pixel): la luce del cielo la dà l'emisfero, più forte
    this.sc.environment = minima ? null : v.foto >= 0.5 ? o.env : this.ambiente(c)
    this.sc.environmentIntensity = v.env
    if (minima && this.emi) this.emi.intensity = v.emiI + 0.9 * v.env * (1 - 0.7 * v.notte)
    this.sc.backgroundIntensity = v.sfondo

    // lago: più scuro e increspato con la pioggia, quasi nero di notte
    const acqua = this.acquaMat
    if (acqua && o.acqua) {
      const p = Math.min(1, v.pioggia), n = Math.min(1, v.manto)
      acqua.color.copy(o.acqua[0]).multiplyScalar(1 - 0.4 * p - 0.15 * n * (1 - p)).multiplyScalar(1 - v.notte * 0.55)
      acqua.roughness = THREE.MathUtils.lerp(THREE.MathUtils.lerp(0.12, o.acqua[1], v.foto), 0.2, p)
      acqua.normalScale.setScalar(THREE.MathUtils.lerp(o.acqua[2] * (1 + v.vento * 0.3), 0.75, p))
      acqua.envMapIntensity = o.acqua[3] * THREE.MathUtils.lerp(1.3, 1, v.foto)
    }
    this.lagoVivo?.tempo({ notte: v.notte, nebbia: v.nebbiaD, pioggia: Math.min(1, v.pioggia), vento: v.vento, cielo: this.matCielo.uniforms as unknown as NonNullable<TempoLago['cielo']> })
    if (this.lampadeMat) this.lampadeMat.emissiveIntensity = v.lampade
    // pozze di luce e luci vere dei lampioni: da notte 0,3 a 0,5 si accendono piano (prima di colpo; uguale per le
    // condizioni ferme, che stanno tutte sotto 0,3 o sopra 0,5)
    const accese = rampa(v.notte, 0.3, 0.5)
    if (this.pozze) {
      this.pozze.visible = v.notte > 0.3
      ;(this.pozze.material as THREE.ShaderMaterial).uniforms.uIntens.value = 0.34 * v.notte * accese
    }
    for (const l of this.luciLampioni) { l.visible = v.notte > 0.3 || this.unione.lampioni; if (v.notte <= 0.3) l.intensity = 0 }
    for (const m of [this.pozze?.material, this.conoMat] as (THREE.ShaderMaterial | undefined)[]) if (m) m.uniforms.uNebbia.value = v.nebbiaD * 1.2
    this.conoMat.uniforms.uIntens.value = 0.55 * rampa(v.notte, 0.5, 0.6)

    // allestimento della gara: LED, portali e torri faro pieni di notte, accesi il giusto di giorno
    s.festa.uNotte.value = v.notte; s.festa.uBagnato.value = v.bagnato; s.festa.uNeve.value = v.manto; s.festa.uNebbia.value = v.nebbiaD
    for (const l of s.luminosi) l.mat.emissiveIntensity = THREE.MathUtils.lerp(l.giorno, l.notte, v.notte)

    // pioggia o neve: quante gocce e quanto fitte; fra pioggia e neve (nevischio, durante un cambio) si passa a metà,
    // quando le gocce sono quasi trasparenti
    const pm = this.pioggia.mat.uniforms
    const k = Math.max(v.pioggia, v.neve), quota = v.pioggia + v.neve > 0 ? v.neve / (v.pioggia + v.neve) : 0, nev = quota > 0.5
    const buio = rampa(v.notte, 0.45, 0.55), forte = rampa(v.lampi, 1, 3) // il temporale: più fitto e più marcato
    this.pioggia.mesh.visible = k > 0.02
    ;(this.pioggia.mesh.geometry as THREE.InstancedBufferGeometry).instanceCount = Math.max(1, Math.round(this.nGocce * (nev ? fra(0.15 + 0.85 * k, 0, 1) : fra(0.12 + 0.6 * k + 0.28 * forte, 0, 1))))
    pm.uNeve.value = nev ? 1 : 0
    pm.uVel.value = nev ? 1.3 : 11
    pm.uVento.value.copy(v.deriva)
    pm.uLargh.value = nev ? 0.06 : 0.016
    pm.uLungh.value = nev ? 0.06 : 0.6 + 0.1 * forte
    pm.uColore.value.copy(nev ? FIOCCHI_C : GOCCE_C).multiplyScalar(THREE.MathUtils.lerp(1, nev ? 0.65 : 0.5, buio))
    pm.uAlfa.value = (nev ? 0.85 : 0.62) * Math.min(1.15, 0.45 + 0.55 * k) * rampa(Math.abs(quota - 0.5), 0, 0.25)

    s.particelle.luce = THREE.MathUtils.lerp(1, 0.22, buio)

    if (this.bloom) { this.bloom.luminanceMaterial.threshold = v.soglia; this.bloom.intensity = v.bloomI }
    if (!(v.pioggia >= 0.3 && !this.leggero && this.scena.q.nome === 'alta')) this.togliGocce()

    if (this.muto) return
    // i suoni (main.ts): solo quando cambiano davvero
    const suono = { pioggia: Math.min(1, v.pioggia), neve: Math.min(1, v.neve), bagnato: Math.max(Math.min(1, v.pioggia), v.bagnato * 0.86), ovatta: Math.max(0.55 * v.manto, 0.2 * rampa(v.nebbiaD, 0.001, 0.0065)) }
    const firma = `${suono.pioggia.toFixed(2)}|${suono.neve.toFixed(2)}|${suono.bagnato.toFixed(2)}|${suono.ovatta.toFixed(2)}`
    if (firma !== this.suonoPrima) { this.suonoPrima = firma; this.suSuono?.(suono) }
  }

  /** Per compilare gli shader prima che servano (main.ts, scalda): ogni voce esegue `fai` come se il tempo fosse già
   *  quello, con le sue luci accese e i suoi riflessi, e rimette tutto a posto prima che si disegni. Senza argomento sono
   *  il tempo di adesso e quello previsto in corsa; con l'argomento quelli di una condizione che sta per arrivare. */
  scenari(io: ModelloAuto | null, altro?: { c: Condizione; sf?: Sfumature | null; opzioni?: OpzioniMeteo }): ((fai: () => void) => void)[] {
    const poi = altro ? altro.opzioni?.poi && { v: this.vivo(altro.opzioni.poi.condizione, altro.opzioni.poi.sfumature), c: altro.opzioni.poi.condizione } : this.piano && { v: this.piano.verso, c: this.piano.c }
    const primo = altro ? { v: this.vivo(altro.c, altro.sf), c: altro.c } : { v: this.inizio, c: this.condizioneInizio }
    const unione = altro ? unioneDi(primo.v, poi ? poi.v : undefined) : null
    return [primo, ...(poi ? [poi] : [])].map(({ v, c }) => (fai) => {
      const prima = this.unione, u = unione ?? prima, adesso = this.cambio < 0.5 || !this.piano ? this.condizioneInizio : this.piano.c
      const spot = io ? this.agganciate.get(io)?.spot ?? null : null, visto = spot?.visible
      this.muto = true; this.unione = u
      this.applica(v, c)
      if (spot) spot.visible = v.fari > 0 || u.fari
      try { fai() } finally {
        this.unione = prima
        this.applica(this.ora, adesso)
        if (spot) spot.visible = !!visto
        this.muto = false
      }
    })
  }
  private muto = false
  /** quote della tappa e nebbia di valle */
  private bassa_ = 0; private alta = 0; private foschia = 0; private esce = 0; private cimaBanco = 0
  /** la luna vera di adesso (luna.ts): dove sta e che fase ha; si ricontrolla ogni mezzo minuto */
  private mettiLuna() {
    const l = lunaDi(), cm = this.matCielo.uniforms; cm.uDirLuna.value.copy(l.dir); cm.uSoleLuna.value.copy(l.sole); cm.uPiena.value = l.piena; this.tLuna = 0
    // sul lago: notte serena (uLuna), quanta luna è illuminata, sopra l'orizzonte
    uLunaLago.uDirL.value.copy(l.dir)
    this.forzaLuna()
  }
  private forzaLuna() {
    const cm = this.matCielo.uniforms, d = cm.uDirLuna.value as THREE.Vector3
    uLunaLago.uForzaL.value = cm.uLuna.value * (1 - cm.uNuvole.value * 0.8) * Math.pow(cm.uPiena.value, 1.3) * THREE.MathUtils.smoothstep(d.y, 0.0, 0.06) * this.lunaVista
  }
  private tLuna = 0
  private stelle!: Stelle
  private limiteStelle = 4.5
  private lunaPronta = false
  /** 0 … 1: quanto la luna è fuori dai monti, visto da dove sta la telecamera (per la scia sul lago) */
  private lunaVista = 1
  private tMonti = 0
  /** Il sole dietro i monti: aggiorna la griglia delle ombre e abbassa il sole per tutto quello che non ha lo shader
   *  (le auto, la gente), quanto vale dove sta la propria auto. */
  private ombraDeiMonti(dt: number, camera: THREE.PerspectiveCamera, auto: InPista[]) {
    if (this.ombraMonti === undefined) {
      const alt = this.sc.getObjectByName('montagne')?.userData.altezza as ((x: number, z: number) => number) | undefined
      if (!alt || this.minima) this.ombraMonti = null
      else {
        const T = this.scena.pista.dati.terreno, p = this.scena.pista
        this.ombraMonti = new OmbraMonti(T.x0 + (T.nx - 1) * T.cella / 2, T.z0 + (T.nz - 1) * T.cella / 2, alt, (x, z) => p.quotaTerreno(x, z))
        this.U.tOmbraM.value = this.ombraMonti.trama; this.U.uOmbraM.value = this.ombraMonti.dove
      }
    }
    const o = this.ombraMonti
    if (!o) return
    const d = this.scena.dirSole, giorno = 1 - this.v.notte
    if (giorno < 0.05) { o.dove.w = 0; this.soleQui = 1; this.U.uValleK.value = 1; return }
    o.aggiorna(d)
    const qui = auto.find((c) => c.mio)?.modello.gruppo.position ?? camera.position
    const luce = o.luce(qui.x, qui.y + 1, qui.z)
    this.soleQui += (luce - this.soleQui) * Math.min(1, dt * 1.5)
    const k = Math.max(0.1, this.soleQui)
    this.U.uValleK.value = 1 / k
    this.scena.sole.intensity = (this.esce > 0 ? this.scena.sole.intensity : this.v.soleI) * k
  }

  /** La luna è dietro un monte? Si guarda il rilievo vero nella sua direzione, fino a 18 km. */
  private dietroMonti(cam: THREE.Vector3) {
    const d = this.matCielo.uniforms.uDirLuna.value as THREE.Vector3, h = Math.hypot(d.x, d.z)
    if (d.y <= 0 || h < 1e-3) return d.y <= 0
    const alt = (this.sc.getObjectByName('montagne')?.userData.altezza as ((x: number, z: number) => number) | undefined), p = this.scena.pista
    const tan = d.y / h, ux = d.x / h, uz = d.z / h
    for (let r = 40; r < 18000; r *= 1.12) {
      const x = cam.x + ux * r, z = cam.z + uz * r, y = Math.max(alt ? alt(x, z) : -1e9, r < 3000 ? p.quotaTerreno(x, z) : -1e9)
      if ((y - cam.y) / r > tan) return true
    }
    return false
  }
  private mattino = 0; private arcoQuanto = 0; private bianca = new THREE.Color(); private arco: Arcobaleno | null = null
  private scie: ScieAerei | null = null; private parapendii: Parapendii | null = null; private tintaScie = new THREE.Color(); private ventoVele = new THREE.Vector2()

  /** Il tempo che cambia un po' anche senza un cambio previsto: le nuvole si aprono e si chiudono, il vento va a
   *  raffiche, la pioggia o la neve crescono e calano, la nebbia fa banchi. Periodi di 20–60 s. */
  private varia(v: Vivo, dt: number) {
    const t = (this.tVar += dt), f = this.fasi
    const lento = (a: number, b: number, ph: number) => Math.sin(t * a + ph) * 0.6 + Math.sin(t * b + ph * 1.7) * 0.4
    const r1 = lento(0.11, 0.29, f[0]), r2 = lento(0.13, 0.37, f[1]), r3 = lento(0.09, 0.23, f[2])
    v.nuvole = fra(v.nuvole + 0.1 * r1, 0, 1)
    if (v.basse > 0.02) v.basse = fra(v.basse + 0.1 * r1, 0, 1)
    if (v.disco > 0) v.soleI *= 1 - 0.12 * r1 // schiarita: più sole
    const raffica = Math.max(0, Math.sin(t * 0.8 + f[3]) * Math.sin(t * 0.31 + f[0])) ** 2
    const g = 1 + (this.raffiche - 1) * raffica
    v.vento *= g; v.deriva.multiplyScalar(g)
    if (v.pioggia > 0.02) v.pioggia *= 1 + 0.3 * r2
    if (v.neve > 0.02) v.neve *= 1 + 0.3 * r2
    v.nebbiaD *= 1 + 0.2 * r3
  }

  /** Ambiente per i riflessi, generato dal cielo disegnato (più qualche luce calda di città, di notte). */
  private ambiente(c: Condizione) {
    const già = this.envCache.get(c)
    if (già) return già
    const sc = new THREE.Scene()
    const m = this.matCielo.clone()
    for (const k of Object.keys(m.uniforms)) m.uniforms[k] = { value: (this.matCielo.uniforms[k].value as { clone?: () => unknown }).clone?.() ?? this.matCielo.uniforms[k].value }
    m.uniforms.uStelle.value = 0
    // il disco del sole nei riflessi più tenue (il sole sulla lamiera lo fa la luce diretta): se no col sole basso davanti
    // le carrozzerie lucide si bruciavano di bianco
    m.fragmentShader = m.fragmentShader.replace('* 30.0 * uSole', '* 4.0 * uSole')
    m.depthTest = true
    const cielo = new THREE.Mesh(new THREE.SphereGeometry(100, 32, 16), m)
    sc.add(cielo)
    if (this.v.notte > 0.5) {
      // finestre e lampioni lontani: puntini caldi bassi sull'orizzonte, per i riflessi sulle carrozzerie
      const caldo = new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 1.9, 0.9) })
      const g = new THREE.SphereGeometry(1.2, 8, 6)
      for (let i = 0; i < 40; i++) {
        const az = Math.random() * Math.PI * 2, el = Math.random() * 0.12
        const p = new THREE.Mesh(g, caldo)
        p.position.setFromSphericalCoords(80, Math.PI / 2 - el, az)
        sc.add(p)
      }
    }
    const t = this.pmrem.fromScene(sc, 0, 0.1, 500).texture
    cielo.geometry.dispose(); m.dispose()
    this.envCache.set(c, t)
    return t
  }

  /** Ogni fotogramma, dopo che le auto sono al loro posto. */
  aggiorna(dt: number, camera: THREE.PerspectiveCamera, auto: InPista[], vista: string, inGara: boolean) {
    // il tempo che cambia durante la corsa: verso la condizione prevista, più la variabilità di una giornata vera
    if (inGara && dt > 0 && (this.piano || this.variabile)) {
      let c = this.condizioneInizio
      const p = this.piano
      if (p) {
        p.t += dt
        const k = THREE.MathUtils.smoothstep((p.t - p.dopo) / p.durata, 0, 1)
        mescolaVivo(this.ora, this.inizio, p.verso, k)
        this.cambio = k
        if (k >= 0.5) { c = p.c; this.condizione = p.c }
      } else copiaVivo(this.ora, this.inizio)
      if (this.variabile) this.varia(this.ora, dt)
      this.applica(this.ora, c)
    }
    const a = this.v
    // le nuvole vanno col vento, più veloci in quota (come nel cielo)
    this.U.uOmbraV.value.addScaledVector(this.v.deriva.lengthSq() > 0.01 ? this.v.deriva : this.U.uVerso.value, dt * 1.3)
    this.U.uTempo.value += dt; this.U.uSbatte.value += dt * (3 + a.vento * 4); muoviBanco(dt)
    muoviPanni(dt, a.vento)
    if ((this.tLuna += dt) > 30) this.mettiLuna()
    if ((this.tMonti -= dt) <= 0) { this.tMonti = 0.5; const prima = this.lunaVista; this.lunaVista = this.dietroMonti(camera.position) ? 0 : 1; if (prima !== this.lunaVista) this.forzaLuna() }
    {
      const cm = this.matCielo.uniforms, dl = cm.uDirLuna.value as THREE.Vector3
      // la luna alta e piena schiarisce il cielo e spegne le stelle più deboli; la foschia anche
      const luna = cm.uLuna.value * cm.uPiena.value * THREE.MathUtils.smoothstep(dl.y, -0.02, 0.2)
      // la foschia leggera di ogni notte (densità 0,0004: qualche km di visibilità in orizzontale) in alto quasi non toglie
      // stelle; la foschia vera (sotto i 3 km) sì, e nella nebbia non se ne vede nessuna
      const limite = this.limiteStelle - 1.6 * luna - Math.min(3, Math.max(0, this.v.nebbiaD - 0.0006) * 2500)
      this.stelle.aggiorna(dt, camera, cm.uStelle.value * (1 - 0.92 * cm.uNuvole.value) * (this.cielo.visible ? 1 : 0), limite)
    }
    this.arco?.aggiorna(dt, camera, this.scena.dirSole, this.arcoQuanto)
    if (this.scie) {
      // si vedono col cielo sgombro di nuvole basse, di giorno e al tramonto; restano a lungo se in quota è umido (i cirri)
      const vede = (1 - rampa(a.notte, 0.35, 0.7)) * (1 - rampa(a.basse, 0.45, 0.85)) * (1 - Math.min(1, a.pioggia + a.neve)) * (1 - rampa(a.nebbiaD, 0.001, 0.003)) * (this.cielo.visible ? 1 : 0)
      const t = this.tintaScie.copy(a.soleC), m = Math.max(t.r, t.g, t.b, 0.001)
      t.multiplyScalar(1 / m).lerp(BIANCO_SCIE, 0.45)
      this.scie.aggiorna(dt, camera, vede, THREE.MathUtils.clamp(a.alte * 1.3 + a.medie * 0.3, 0, 1), t)
    }
    if (this.parapendii) {
      // si vola di giorno, asciutto, senza nuvole basse e con poco vento (sotto i 25 km/h)
      const volano = a.notte < 0.2 && a.pioggia < 0.02 && a.neve < 0.02 && a.vento < 1.1 && a.basse < 0.75 && a.nebbiaD < 0.0015
      const d = a.deriva, l = d.length(), ms = (a.vento * 22) / 3.6
      this.parapendii.aggiorna(dt, volano, l > 0.001 ? this.ventoVele.set((d.x / l) * ms, (d.y / l) * ms) : this.ventoVele.set(0, 0))
    }
    // sopra il mare di nebbia l'aria è limpida
    if (this.esce > 0) {
      const k = this.esce * THREE.MathUtils.smoothstep(camera.position.y, this.cimaBanco - 4, this.cimaBanco + 46) * (1 - a.notte), cm = this.matCielo.uniforms
      this.scena.sole.intensity = THREE.MathUtils.lerp(a.soleI, 2.6, k); this.scena.sole.color.copy(a.soleC).lerp(SOLE_ALTO, k)
      if (this.emi) this.emi.intensity = THREE.MathUtils.lerp(a.emiI, 0.85, k)
      cm.uAlto.value.copy(a.alto).lerp(CIELO_ALTO, k); cm.uOrizzonte.value.copy(a.orizzonte).lerp(CIELO_ORIZZONTE, k); cm.uSole.value = Math.max(a.disco, k); cm.uTintaSole.value.copy(a.tinta).lerp(SOLE_ALTO, k); cm.uNuvole.value = THREE.MathUtils.lerp(a.nuvole, 0.12, k)
    }
    if (this.esce > 0) (this.sc.fog as THREE.FogExp2).density = this.foschia * THREE.MathUtils.lerp(1, 0.06, this.esce * THREE.MathUtils.smoothstep(camera.position.y, this.cimaBanco - 12, this.cimaBanco + 40))
    this.matCielo.uniforms.uTempo.value += dt
    this.ombraDeiMonti(dt, camera, auto) // dopo il mare di nebbia, che scrive anche lui il sole

    // il cielo disegnato (ma nel menu c'è la foto vera sullo sfondo); Sky.js serve solo ai riflessi
    const sfondo = !!this.sc.background
    this.cielo.visible = !sfondo
    if (this.sky) this.sky.visible = false
    this.cielo.position.copy(camera.position)

    // pioggia e neve: una scatola che segue la camera, spostata in avanti verso l'auto
    if (this.pioggia.mesh.visible) {
      const pm = this.pioggia.mat.uniforms
      pm.uTempo.value += dt
      const soffia = pm.uVento.value as THREE.Vector2; (pm.uScia.value as THREE.Vector3).add(this.passoCam.set(soffia.x * dt, -pm.uVel.value * dt, soffia.y * dt))
      const io = auto.find((c) => c.mio)?.modello.gruppo.position
      // quanto si muove la camera, smorzato; i salti (cambio di vista, replay) non contano
      const moto = pm.uMoto.value as THREE.Vector3, passo = this.passoCam.copy(camera.position).sub(this.primaCam)
      this.primaCam.copy(camera.position)
      if (dt > 0 && passo.length() < 60 * dt + 0.5) moto.lerp(passo.multiplyScalar(0.45 / dt).clampLength(0, 14), Math.min(1, dt * 6))
      const cam = camera as THREE.PerspectiveCamera
      if (cam.isPerspectiveCamera) pm.uPixel.value = (2 * Math.tan(THREE.MathUtils.degToRad(cam.getEffectiveFOV() / 2))) / Math.max(1, innerHeight)
      const alto = vista === 'alto' && inGara
      const nev = a.neve > a.pioggia
      const box = alto ? (nev ? [44, 40, 44] : [40, 40, 40]) : (nev ? [26, 16, 26] : [24, 16, 24])
      pm.uBox.value.set(box[0], box[1], box[2])
      const avanti = new THREE.Vector3(); camera.getWorldDirection(avanti)
      if (alto && io) pm.uCentro.value.copy(camera.position).lerp(io, 0.55)
      else pm.uCentro.value.copy(camera.position).addScaledVector(avanti, 9)
    }

    // le foglie portate dal vento, attorno all'auto
    const tira = rampa(a.vento, 0.42, 1) * (1 - a.manto), fm = this.foglie.mat.uniforms
    this.foglie.mesh.visible = tira > 0.03 && !this.sc.background
    if (this.foglie.mesh.visible) {
      this.foglie.g.instanceCount = Math.max(1, Math.round(this.foglie.n * Math.min(1, tira)))
      const vv = this.U.uVerso.value, forza = 2.5 + 6.5 * a.vento
      fm.uTempo.value += dt; (fm.uScia.value as THREE.Vector3).add(this.passoCam.set(vv.x * forza * dt, -0.55 * dt, vv.y * forza * dt))
      const io = auto.find((c) => c.mio)?.modello.gruppo.position
      if (io) fm.uCentro.value.set(io.x, io.y + 5, io.z)
      else fm.uCentro.value.copy(camera.position)
      fm.uLuce.value = THREE.MathUtils.lerp(1, 0.3, a.notte)
    }

    // fari, stop più accesi, spruzzi dalle ruote
    for (const x of this.coni) x.visto = false
    for (const c of auto) this.auto(c, dt, inGara)
    // i coni delle auto che non ci sono più (gara nuova, altri avversari): via dalla scena
    this.coni = this.coni.filter((x) => {
      if (x.visto) return true
      x.cono.visible = false
      if (x.modello.gruppo.parent) return true
      this.sc.remove(x.cono); x.cono.geometry.dispose(); this.agganciate.delete(x.modello)
      return false
    })

    // luci vere ai lampioni più vicini al giocatore: chi esce dalla lista si spegne piano
    const io = auto.find((c) => c.mio)?.modello.gruppo.position
    if (io && this.luciLampioni.length && a.notte > 0.3 && (this.conta++ % 6 === 0)) {
      const vicini = this.lampioni.map((l) => ({ l, d: l.luce.distanceTo(io) })).sort((x, y) => x.d - y.d)
      const limite = vicini[this.luciLampioni.length]?.d ?? 999
      this.luciLampioni.forEach((luce, i) => {
        const v = vicini[i]
        if (!v) { luce.intensity = 0; return }
        luce.position.copy(v.l.luce).y -= 0.25
        luce.color.copy(v.l.colore); luce.distance = v.l.forza > 1 ? 34 : 24
        luce.intensity = (v.l.forza > 1 ? 95 : 50) * a.notte * rampa(a.notte, 0.3, 0.5) * THREE.MathUtils.clamp((limite - v.d) / 8, 0, 1)
      })
    }

    // lampi del temporale: un lampo doppio, la luce di tutto il cielo, il tuono dopo qualche secondo
    if (a.lampi > 0 && inGara) {
      this.prossimoLampo -= dt
      if (this.prossimoLampo <= 0) {
        this.prossimoLampo = (60 / a.lampi) * (0.4 + Math.random() * 1.2)
        this.lampo = 1
        this.tuoni.push(0.8 + Math.random() * 3)
      }
    }
    if (this.lampo > 0) {
      this.lampo = Math.max(0, this.lampo - dt * 3.2)
      const f = this.lampo * (0.6 + 0.4 * Math.sin(this.lampo * 40))
      this.matCielo.uniforms.uLampo.value = f
      if (this.emi) this.emi.intensity = a.emiI + f * 2.5
    } else this.matCielo.uniforms.uLampo.value = 0
    for (let i = this.tuoni.length - 1; i >= 0; i--) {
      this.tuoni[i] -= dt
      if (this.tuoni[i] <= 0) { this.tuoni.splice(i, 1); this.suTuono?.(0.6 + Math.random() * 0.4) }
    }

    // gocce sullo schermo, solo da dietro, in qualità alta
    if (a.pioggia >= 0.3 && vista === 'dietro' && inGara && !this.leggero && this.scena.q.nome === 'alta') this.goccia(dt)
    else if (this.gocce) this.gocce.style.opacity = '0'
  }

  private auto(c: InPista, dt: number, inGara: boolean) {
    const a = this.v, m = c.modello
    let k = this.agganciate.get(m)
    if (!k) k = this.aggancia(m, c.mio)
    // nel menu, appena scelto il colore, i fari si accendono per un paio di secondi
    const accesi = Math.max(a.fari, this.galleria, m.aspetto.provaFari > performance.now() ? 1 : 0)
    if (k.spot) k.spot.color.copy(m.aspetto.fari.value)
    if (k.spot) { k.spot.visible = accesi > 0 || this.unione.fari; k.spot.intensity = (90 + 170 * rampa(a.notte, 0.45, 0.55)) * accesi }
    if (k.cono) {
      const voce = this.coni.find((x) => x.cono === k!.cono)
      k.cono.visible = !!voce && a.notte > 0.5 && m.gruppo.visible
      if (voce) { voce.visto = true; if (k.cono.visible) this.posaCono(voce, c.auto) }
    }
    if (k.faro) k.faro.emissiveIntensity = accesi > 0 ? 0.3 + accesi * 5 : 0.3
    if (k.fascio) {
      // si vede solo se nell'aria c'è qualcosa che diffonde la luce; di giorno quasi niente, il sole la copre
      const aria = Math.max(rampa(a.nebbiaD, 0.0008, 0.006), Math.min(1, a.pioggia) * 0.7, Math.min(1, a.neve) * 0.85, this.galleria * 0.12)
      const f = accesi * aria * THREE.MathUtils.lerp(0.12, 1, Math.max(a.notte, this.galleria)) * (m.gruppo.visible ? 1 : 0)
      k.fascio.visible = f > 0.01
      k.fascio.material.uniforms.forza.value = f
      k.fascio.material.uniforms.colore.value.copy(m.aspetto.fari.value)
    }
    // luci di posizione dietro: sempre un po' accese, se è buio o piove
    if (accesi > 0) m.stop.emissiveIntensity = Math.max(m.stop.emissiveIntensity, 0.35 + accesi * 1.5)

    // spruzzi d'acqua o di neve dalle ruote posteriori, più fitti quando si va forte
    const au = c.auto, v = Math.abs(au.vx)
    if (!inGara || v < 5 || (a.bagnato < 0.3 && a.manto < 0.5)) return
    const s = Math.sin(au.θ), co = Math.cos(au.θ), d = k.dietro
    const prob = Math.min(1, v / 22) * (this.leggero ? 0.35 : 0.8) * (c.mio ? 1 : 0.6)
    for (const lato of [-1, 1]) {
      if (Math.random() > prob) continue
      const x = au.x + s * d.z + co * d.x * lato, z = au.z + co * d.z - s * d.x * lato
      // nelle conche c'è la pozza vera: schizzo grosso. Altrove ogni tanto
      const n = Math.random() < (this.scena.fondo.conca[au.pos.i] > 0.5 && a.manto < 0.5 ? 0.3 : 0.02) * (v / 15) ? 7 : 1
      for (let i = 0; i < n; i++) this.scena.particelle.spruzzo(x, au.y, z, -s * v * 0.12 + co * lato * (n > 1 ? 1.5 : 0.3), -co * v * 0.12 - s * lato * (n > 1 ? 1.5 : 0.3), a.manto > 0.5)
    }
    // le impronte nella neve le lascia ogni ruota (scena.impronta, da main.ts)
    void dt
  }

  /** Il cono finto posato sulla strada davanti all'auto: girato come l'auto ma non inclinato, ogni fila alla quota
   *  dell'asfalto sotto di lei (più un dito), così non affonda nei cambi di pendenza e non galleggia sui dossi. */
  private posaCono(voce: { cono: THREE.Mesh; modello: ModelloAuto; z0: number }, au: Auto) {
    const cono = voce.cono, m = voce.modello
    const p = this.scena.pista, g = m.gruppo.position, θ = m.gruppo.rotation.y, sθ = Math.sin(θ), cθ = Math.cos(θ)
    const pos = cono.geometry.attributes.position as THREE.BufferAttribute
    const vicino = au.pos?.i ?? -1
    for (let r = 0; r < FILE_CONO; r++) {
      const t = r / (FILE_CONO - 1), z = voce.z0 + t * LUNGO_CONO, w = 0.7 + (4.2 - 0.7) * t
      const cx = g.x + z * sθ, cz = g.z + z * cθ
      const q = p.trova(cx, cz, vicino)
      const y = Math.abs(q.d) < q.larghezza / 2 + 0.5 ? q.y : p.quotaTerreno(cx, cz)
      // in fondo la strada può salire più dell'auto: si tiene il più alto fra asfalto e auto, così non ci finisce sotto
      const quota = Math.max(y, r === 0 ? g.y : -Infinity) + 0.07
      pos.setXYZ(r * 2, cx - w * cθ, quota, cz + w * sθ)
      pos.setXYZ(r * 2 + 1, cx + w * cθ, quota, cz - w * sθ)
    }
    pos.needsUpdate = true
  }

  /** Fari sulle auto già create: luce vera per il giocatore, cono finto sull'asfalto per le altre. */
  private aggancia(m: ModelloAuto, mio: boolean) {
    const g = m.gruppo
    g.updateMatrixWorld(true)
    const box = new THREE.Box3()
    for (const f of m.fari) box.expandByObject(f)
    const fronte = box.isEmpty() ? new THREE.Vector3(0, 0.6, 1.8) : g.worldToLocal(box.getCenter(new THREE.Vector3()))
    const faro = (m.fari[0]?.material ?? null) as THREE.MeshStandardMaterial | null
    let spot: THREE.SpotLight | null = null, cono: THREE.Mesh | null = null
    if (mio) {
      spot = new THREE.SpotLight('#fff1dc', 0, 120, 0.62, 0.9, 1.1)
      // più in alto dei fari veri: da mezzo metro la luce sfiora l'asfalto e dopo dieci metri non si vede più niente
      spot.position.set(0, fronte.y + 1.6, fronte.z - 0.2)
      spot.target.position.set(0, -0.6, fronte.z + 17)
      spot.visible = false
      g.add(spot, spot.target)
    } else {
      // il cono non sta più nel gruppo dell'auto, che beccheggia con la pendenza: sedici metri più avanti bastava un
      // grado per affondarlo nell'asfalto (e farlo sfarfallare dove lo incrociava). Ora sta nella scena e a ogni
      // fotogramma si posa sulla strada, fila per fila (vedi posaCono)
      const geo = new THREE.BufferGeometry()
      geo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(FILE_CONO * 2 * 3), 3))
      const uv: number[] = [], ind: number[] = []
      for (let r = 0; r < FILE_CONO; r++) {
        uv.push(0, r / (FILE_CONO - 1), 1, r / (FILE_CONO - 1))
        if (r) ind.push(r * 2 - 2, r * 2, r * 2 - 1, r * 2 - 1, r * 2, r * 2 + 1)
      }
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
      geo.setIndex(ind)
      if (!this.conoMat.defines?.CONO) { this.conoMat.defines = { CONO: '' }; this.conoMat.needsUpdate = true }
      cono = new THREE.Mesh(geo, this.conoMat)
      cono.renderOrder = 6; cono.visible = false; cono.frustumCulled = false
      this.sc.add(cono)
      this.coni.push({ cono, modello: m, z0: fronte.z + 0.1, visto: false })
    }
    // il fascio dei fari che si vede nell'aria (nebbia, pioggia, neve): uno per faro, nel gruppo dell'auto
    const fascio = this.minima ? null : creaFascio(m.fari.map((f) => g.worldToLocal(f.getWorldPosition(new THREE.Vector3()))), fronte)
    if (fascio) g.add(fascio)
    const k = { spot, cono, faro, dietro: new THREE.Vector3(m.dietro.x, 0, m.dietro.z), fascio }
    this.agganciate.set(m, k)
    return k
  }

  // ---------------------------------------------------------------- gocce sullo schermo (solo vista da dietro)
  private goccia(dt: number) {
    if (!this.gocce) {
      const d = document.createElement('div')
      d.className = 'gocce-meteo'
      d.style.cssText = 'position:fixed;inset:0;pointer-events:none;overflow:hidden;transition:opacity .6s;z-index:1'
      const canvas = document.querySelector('canvas')
      canvas?.parentElement?.insertBefore(d, canvas.nextSibling)
      if (!d.isConnected) document.body.appendChild(d)
      this.gocce = d
    }
    this.gocce.style.opacity = '1'
    this.prossimaGoccia -= dt
    if (this.prossimaGoccia > 0 || this.gocce.childElementCount > 14) return
    this.prossimaGoccia = 0.25 + Math.random() * 0.6
    const g = document.createElement('i')
    const r = 6 + Math.random() * 16
    g.style.cssText = `position:absolute;left:${Math.random() * 100}%;top:${Math.random() * 85}%;width:${r}px;height:${r * 1.1}px;border-radius:50%;` +
      'background:radial-gradient(circle at 38% 32%,rgba(255,255,255,.45),rgba(255,255,255,.06) 55%,rgba(0,0,0,.12) 100%);' +
      'backdrop-filter:blur(1.5px);-webkit-backdrop-filter:blur(1.5px);opacity:.75;transition:transform 2.6s ease-in,opacity 2.6s ease-in'
    this.gocce.appendChild(g)
    requestAnimationFrame(() => { g.style.transform = `translateY(${30 + Math.random() * 90}px) scaleY(1.25)`; g.style.opacity = '0' })
    setTimeout(() => g.remove(), 2800)
  }
  private togliGocce() { this.gocce?.remove(); this.gocce = null }

  libera() {
    this.togliGocce()
    for (const t of this.envCache.values()) t.dispose()
    this.envCache.clear()
    this.originale.env?.dispose()
    this.pmrem.dispose()
    this.conoMat.dispose()
  }
}

// ---------------------------------------------------------------- la riga del menu
const escMeteo = (t: string) => t.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)
/** Il francobollo «Adesso a Lecco»: icona e «Laorca adesso: 3 °C, neve leggera». */
export interface FrancobolloVero { icona: string; testo: string }

/** I bottoni del meteo per il menu: per primo «Adesso a Lecco» con il tempo vero della frazione, sotto
 *  l'attribuzione di Open-Meteo (CC BY 4.0, obbligatoria). */
export function menuMeteo(scelta: SceltaMeteo, vero?: FrancobolloVero | null) {
  const tutte: SceltaMeteo[] = [...CONDIZIONI, 'caso']
  const v = vero ?? { icona: '📍', testo: 'Lecco adesso…' }
  return `<div class="meteo-scelta" role="radiogroup" aria-label="Meteo e ora">` +
    `<button class="meteo-b meteo-vero ${scelta === 'vero' ? 'scelta' : ''}" data-meteo="vero" role="radio" aria-checked="${scelta === 'vero'}" title="${NOMI_METEO.vero}: il tempo vero di adesso">` +
    `<span class="mv-nome">${NOMI_METEO.vero}</span><span class="mv-dato"><i aria-hidden="true">${escMeteo(v.icona)}</i> <span class="mv-testo">${escMeteo(v.testo)}</span></span></button>` +
    `${tutte.map((c) =>
    `<button class="meteo-b ${c === scelta ? 'scelta' : ''}" data-meteo="${c}" role="radio" aria-checked="${c === scelta}" title="${NOMI_METEO[c]}">${NOMI_METEO[c].replace('Temporale di notte', 'Temporale').replace('Notte con neve', 'Notte neve')}</button>`).join('')}</div>` +
    `<a class="meteo-fonte" href="https://open-meteo.com/" target="_blank" rel="noopener">Meteo: Open-Meteo.com</a>`
}
/** Aggiorna il francobollo quando arriva il dato vero (il menu è già disegnato). */
export function aggiornaFrancobollo(radice: ParentNode, vero: FrancobolloVero) {
  const b = radice.querySelector('.meteo-vero')
  if (!b) return
  const i = b.querySelector('.mv-dato i'), t = b.querySelector('.mv-testo')
  if (i) i.textContent = vero.icona
  if (t) t.textContent = vero.testo
}
/** Collega i bottoni: `scelto` riceve la scelta (salvata in memoria). */
export function collegaMenuMeteo(radice: ParentNode, scelto: (s: SceltaMeteo) => void) {
  radice.querySelectorAll<HTMLButtonElement>('.meteo-b').forEach((b) => b.addEventListener('click', () => {
    const s = b.dataset.meteo as SceltaMeteo
    salvaSceltaMeteo(s)
    radice.querySelectorAll('.meteo-b').forEach((x) => { x.classList.toggle('scelta', x === b); x.setAttribute('aria-checked', String(x === b)) })
    scelto(s)
  }))
}
