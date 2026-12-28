// Il meteo e l'ora della tappa: sole (com'era), tramonto, nebbia, pioggia (con qualche lampo), notte,
// notte con temporale, neve e notte con la neve. Tutto quello che cambia sta qui: cielo, luci, foschia,
// asfalto bagnato e pozzanghere, neve sui tetti e sui prati, lampioni e finestre accese, fari, pioggia e
// fiocchi, spruzzi dalle ruote, gocce sullo schermo e aderenza delle gomme. La scena (scena.ts) dà solo
// i nomi ai pezzi da cambiare; le auto (auto.ts) ricevono i fari da qui, dall'esterno.
//
// Prestazioni: su telefono e in qualità bassa niente luci vere oltre ai fari del giocatore, pioggia e
// neve più rade, niente gocce sullo schermo. Le pozze di luce dei lampioni e i coni dei fari delle altre
// auto sono finti (una sola chiamata di disegno ciascuno, in somma additiva).

import * as THREE from 'three'
import { BloomEffect } from 'postprocessing'
import { Sky } from 'three/examples/jsm/objects/Sky.js'
import type { ModelloAuto } from './auto'
import { fondoStrada, type Auto } from './fisica'
import { memoria } from './memoria'
import type { Qualità, Scena } from './scena'

/** Il cielo disegnato qui: sfumatura, nuvole, sole o luna. `sole` = quanto si vede il disco e il suo alone. */
interface Cielo { alto: string; orizzonte: string; sotto: string; nuvole: number; stelle: number; luna: number; sole?: string }

export type Condizione = 'sole' | 'tramonto' | 'nebbia' | 'pioggia' | 'notte' | 'nottePioggia' | 'neve' | 'notteNeve'
export type SceltaMeteo = Condizione | 'caso'

export const CONDIZIONI: Condizione[] = ['sole', 'tramonto', 'nebbia', 'pioggia', 'notte', 'nottePioggia', 'neve', 'notteNeve']
export const NOMI_METEO: Record<SceltaMeteo, string> = {
  sole: 'Sole', tramonto: 'Tramonto', nebbia: 'Nebbia', pioggia: 'Pioggia', notte: 'Notte',
  nottePioggia: 'Temporale di notte', neve: 'Neve', notteNeve: 'Notte con neve', caso: 'A caso',
}

/** La scelta del menu: dall'indirizzo (?meteo=notte, per le prove), altrimenti quella salvata. */
export function sceltaMeteo(): SceltaMeteo {
  const ok = (v: string | null): v is SceltaMeteo => !!v && (v === 'caso' || (CONDIZIONI as string[]).includes(v))
  const url = new URLSearchParams(location.search).get('meteo')
  if (ok(url)) return url
  const m = memoria.leggi('giro.meteo')
  return ok(m) ? m : 'notte' // la gara di serie si corre di sera, coi LED accesi
}
export function salvaSceltaMeteo(s: SceltaMeteo) { memoria.scrivi('giro.meteo', s) }
/** «A caso»: il sole un po' più spesso degli altri. */
export function risolviMeteo(s: SceltaMeteo): Condizione {
  if (s !== 'caso') return s
  const sacco: Condizione[] = ['sole', 'sole', ...CONDIZIONI.slice(1)]
  return sacco[Math.floor(Math.random() * sacco.length)]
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

/** Le cose della tappa che il meteo cambia (le auto arrivano a ogni fotogramma). */
export interface InPista { auto: Auto; modello: ModelloAuto; mio: boolean }

/** Quello che serve di effetti.ts: il composer, per trovare il bloom senza toccare effetti.ts. */
interface ConComposer { composer: { passes: unknown[] } }
type Bloom = BloomEffect

// ---------------------------------------------------------------- pezzi di shader in comune
const GLSL_RUMORE = /* glsl */`
uniform float uBagnato; uniform float uPioggia; uniform float uNeve; uniform float uNotte; uniform float uTempo; uniform float uVento;
varying vec3 vMeteoP; varying vec3 vMeteoN;
float mHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float mHash3(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float mRumore(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mHash(i), mHash(i + vec2(1.0, 0.0)), f.x), mix(mHash(i + vec2(0.0, 1.0)), mHash(i + 1.0), f.x), f.y);
}
float mFbm(vec2 p) { return 0.5 * mRumore(p) + 0.3 * mRumore(p * 2.13 + 3.1) + 0.2 * mRumore(p * 4.37 + 7.7); }
`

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

/** Aggiunge al materiale pioggia, neve e notte (le uniformi sono in comune per tutta la scena). */
function innesta(mat: THREE.MeshStandardMaterial, tipo: Tipo, U: Record<string, THREE.IUniform>) {
  const prima = mat.onBeforeCompile.bind(mat)
  const chiave = mat.customProgramCacheKey.bind(mat)
  mat.onBeforeCompile = (sh, r) => {
    prima(sh, r)
    Object.assign(sh.uniforms, U)
    const strada = tipo === 'asfalto' && sh.fragmentShader.includes('vStrada') && sh.fragmentShader.includes('vLarg')
    const bandiera = tipo === 'bandierine', albero = tipo === 'alberi'
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>\nuniform float uTempo; uniform float uVento;\nvarying vec3 vMeteoP; varying vec3 vMeteoN;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef USE_INSTANCING
        {
          vec3 mI = instanceMatrix[3].xyz;
          ${bandiera ? 'transformed.z += sin(uTempo * (3.0 + uVento * 4.0) + position.y * 1.3 - position.x * 3.0 + mI.x * 0.9 + mI.z * 0.7) * position.x * (0.12 + uVento * 0.3);' : ''}
          ${albero ? 'float mA = max(position.y - 2.2, 0.0) * 0.012 * uVento; transformed.x += sin(uTempo * 1.4 + mI.x * 0.21) * mA; transformed.z += cos(uTempo * 1.1 + mI.z * 0.17) * mA;' : ''}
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
    let f = sh.fragmentShader.replace('#include <common>', `#include <common>\n${strada ? '#define METEO_STRADA' : ''}\n${GLSL_RUMORE}`)
    f = f.replace('#include <alphamap_fragment>', `#include <alphamap_fragment>
      float mPozza = 0.0, mNeve = 0.0;
      ${bagna ? `
      if (uBagnato > 0.0) {
        // pozzanghere a chiazze di qualche metro, più acqua vicino ai bordi
        mPozza = smoothstep(0.52, 0.64, mFbm(vMeteoP.xz * 0.16 + 4.0)) * uBagnato;
        diffuseColor.rgb *= mix(1.0, ${tipo === 'marciapiede' ? '0.72' : '0.58'}, uBagnato) * (1.0 - 0.3 * mPozza);
      }` : tipo === 'terreno' || tipo === 'montagne' || tipo === 'tetti' ? 'diffuseColor.rgb *= 1.0 - 0.18 * uBagnato * (1.0 - uNeve);' : ''}
      ${neve ? `if (uNeve > 0.0) {
${neve}
        mNeve *= uNeve; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.89, 0.93), mNeve); }` : ''}`)
    if (bagna) {
      f = f.replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, ${tipo === 'pietra' ? '0.3' : '0.24'}, uBagnato);
        roughnessFactor = mix(roughnessFactor, 0.035, mPozza);
        roughnessFactor = mix(roughnessFactor, 0.75, mNeve);`)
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
function materialeCielo() {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false,
    uniforms: {
      uAlto: { value: new THREE.Color() }, uOrizzonte: { value: new THREE.Color() }, uSotto: { value: new THREE.Color() },
      uNuvole: { value: 0 }, uStelle: { value: 0 }, uLuna: { value: 0 }, uDirLuna: { value: new THREE.Vector3(0, 1, 0) },
      uSole: { value: 0 }, uDirSole: { value: new THREE.Vector3(0, 1, 0) }, uTintaSole: { value: new THREE.Color() },
      uTempo: { value: 0 }, uLampo: { value: 0 },
    },
    vertexShader: /* glsl */`varying vec3 vDir;
      void main() { vDir = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }`,
    fragmentShader: /* glsl */`uniform vec3 uAlto, uOrizzonte, uSotto, uDirLuna, uDirSole, uTintaSole; uniform float uSole, uNuvole, uStelle, uLuna, uTempo, uLampo;
      varying vec3 vDir;
      float h1(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
      float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float rum(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + 1.0), f.x), f.y); }
      float fbm(vec2 p) { float a = 0.0, k = 0.5; for (int i = 0; i < 4; i++) { a += k * rum(p); p *= 2.03; k *= 0.5; } return a; }
      void main() {
        vec3 d = normalize(vDir); float h = d.y;
        vec3 c = mix(uOrizzonte, uAlto, pow(smoothstep(-0.02, 0.55, h), 0.65));
        c = mix(c, uSotto, smoothstep(0.0, -0.12, h));
        // il sole: alone largo che scalda l'orizzonte, alone stretto e disco
        float ms = max(dot(d, uDirSole), 0.0) * uSole;
        c = mix(c, uTintaSole, 0.55 * pow(ms, 10.0) * uSole);
        c += uTintaSole * (0.35 * pow(ms, 180.0) + 2.5 * smoothstep(0.9993, 0.9996, ms));
        // nuvole: uno strato piatto visto in prospettiva, che scorre piano
        vec2 q = d.xz / (max(h, 0.02) + 0.12) * 1.3 + vec2(uTempo * 0.006, uTempo * 0.002);
        float n = fbm(q);
        float copre = uNuvole * smoothstep(-0.02, 0.25, h);
        vec3 nuvola = mix(uAlto, uOrizzonte, 0.55) * (0.78 + 0.45 * n);
        if (uSole > 0.0) {
          // bel tempo: cumuli staccati, chiari verso il sole
          nuvola = mix(uOrizzonte * 0.92, uTintaSole, 0.25 + 0.55 * pow(ms, 3.0)) * (0.82 + 0.3 * smoothstep(0.75, 0.5, n));
          copre = smoothstep(0.86 - uNuvole, 1.02 - uNuvole, n + 0.08 * h) * smoothstep(0.02, 0.2, h) * 0.9;
          c = mix(c, nuvola, copre);
        } else c = mix(c, nuvola, copre * (0.45 + 0.55 * smoothstep(0.3, 0.7, n)));
        // stelle che tremolano, sopra l'orizzonte e dove non ci sono nuvole
        if (uStelle > 0.0) {
          // ogni stella è larga un pixel e mezzo, qualunque sia lo schermo: più piccola, a ogni minimo movimento della
          // camera cadrebbe tra un pixel e l'altro e sfarfallerebbe (sui telefoni non c'è antialiasing)
          vec3 g = d * 130.0; vec3 id = floor(g); float r = h1(id);
          float raggio = clamp(length(fwidth(g)), 0.05, 0.45);
          float s = step(0.952, r) * smoothstep(raggio, 0.0, length(d - normalize((id + 0.5) / 130.0)) * 130.0);
          s *= 0.55 + 0.45 * sin(uTempo * (1.5 + r * 3.0) + r * 60.0);
          c += vec3(0.9, 0.95, 1.0) * s * uStelle * smoothstep(0.03, 0.3, h) * (1.0 - copre * smoothstep(0.35, 0.6, n)) * 1.8;
        }
        // la luna, con un alone e qualche macchia
        if (uLuna > 0.0) {
          float m = dot(d, uDirLuna);
          vec3 t = normalize(cross(uDirLuna, vec3(0.0, 1.0, 0.0))), b = cross(t, uDirLuna);
          vec2 lp = vec2(dot(d, t), dot(d, b)) * 90.0;
          float disco = smoothstep(0.99955, 0.99965, m);
          c += vec3(1.0, 0.96, 0.86) * disco * (2.2 - 0.9 * rum(lp * 2.0 + 3.0)) * uLuna;
          c += vec3(0.45, 0.55, 0.8) * pow(max(m, 0.0), 300.0) * 0.25 * uLuna;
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
      transparent: true, depthWrite: false, fog: false,
      uniforms: {
        uCentro: { value: new THREE.Vector3() }, uBox: { value: new THREE.Vector3(30, 20, 30) }, uTempo: { value: 0 },
        uVel: { value: 9 }, uVento: { value: new THREE.Vector2(1.2, 0.6) }, uLargh: { value: 0.012 }, uLungh: { value: 0.55 },
        uNeve: { value: 0 }, uColore: { value: new THREE.Color(0.7, 0.75, 0.8) }, uAlfa: { value: 0.3 },
      },
      vertexShader: /* glsl */`uniform vec3 uCentro, uBox; uniform vec2 uVento; uniform float uTempo, uVel, uLargh, uLungh, uNeve;
        attribute vec4 seme; varying vec2 vUv; varying float vA;
        void main() {
          vec3 p = seme.xyz * uBox;
          float t = uTempo * (0.8 + 0.4 * seme.w);
          p.y -= t * uVel; p.xz += uVento * t;
          p.x += uNeve * sin(uTempo * 1.3 + seme.w * 40.0) * 0.6; p.z += uNeve * cos(uTempo * 1.05 + seme.w * 31.0) * 0.6;
          vec3 b = uCentro - uBox * 0.5;
          p = b + mod(p - b, uBox);
          vec3 aCam = cameraPosition - p; float dist = length(aCam); aCam /= dist;
          vec3 giu = normalize(mix(vec3(uVento.x, -uVel, uVento.y), vec3(0.0, -1.0, 0.0), uNeve));
          vec3 lato = normalize(cross(giu, aCam) + vec3(1e-4, 0.0, 1e-4));
          vec3 su = mix(-giu, normalize(cross(aCam, lato)), uNeve);
          float lungo = mix(uLungh, uLargh, uNeve);
          vec3 w = p + lato * (position.x * uLargh) + su * ((position.y - 0.5 * uNeve) * lungo);
          vUv = uv;
          // spariscono piano ai bordi della scatola e troppo vicino alla camera
          vec3 r = abs(p - uCentro) / (uBox * 0.5);
          vA = (1.0 - smoothstep(0.7, 1.0, max(max(r.x, r.y), r.z))) * smoothstep(0.6, 2.0, dist);
          gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
        }`,
      fragmentShader: /* glsl */`uniform vec3 uColore; uniform float uAlfa, uNeve; varying vec2 vUv; varying float vA;
        void main() {
          float a = uNeve > 0.5 ? smoothstep(0.5, 0.15, length(vUv - 0.5)) : (1.0 - abs(vUv.x - 0.5) * 2.0) * smoothstep(0.0, 0.3, vUv.y);
          gl_FragColor = vec4(uColore, a * uAlfa * vA);
        }`,
    })
    this.mesh = new THREE.Mesh(g, this.mat)
    this.mesh.frustumCulled = false
    this.mesh.renderOrder = 10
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
/** Il cono dei fari delle altre auto: lungo sedici metri, in sei file posate sulla strada. */
const FILE_CONO = 6, LUNGO_CONO = 16

export class Meteo {
  condizione: Condizione = 'sole'
  private a: Aspetto = ASPETTI.sole
  private readonly U = {
    uBagnato: { value: 0 }, uPioggia: { value: 0 }, uNeve: { value: 0 }, uNotte: { value: 0 }, uTempo: { value: 0 }, uVento: { value: 0.35 },
  }
  private leggero: boolean
  private sc: THREE.Scene
  private sky: Sky | null = null
  private emi: THREE.HemisphereLight | null = null
  private cielo: THREE.Mesh
  private matCielo: THREE.ShaderMaterial
  private pioggia: Precipitazione
  private pozze: THREE.Mesh | null = null
  private luciLampioni: THREE.PointLight[] = []
  private lampioni: Lampione[] = []
  private conoMat = materialeLuce('#fff1d6', 0.55)
  private coni: { cono: THREE.Mesh; modello: ModelloAuto; z0: number; visto: boolean }[] = []
  private agganciate = new WeakMap<ModelloAuto, { spot: THREE.SpotLight | null; cono: THREE.Mesh | null; faro: THREE.MeshStandardMaterial | null; dietro: THREE.Vector3 }>()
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
    this.leggero = q.nome === 'bassa' || matchMedia('(pointer: coarse)').matches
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

    // cielo disegnato: segue la camera, si disegna per primo e sotto a tutto
    this.matCielo = materialeCielo()
    this.cielo = new THREE.Mesh(new THREE.SphereGeometry(1000, 32, 16), this.matCielo)
    this.cielo.frustumCulled = false; this.cielo.renderOrder = -1000; this.cielo.visible = false
    this.sc.add(this.cielo)

    this.pioggia = new Precipitazione(q.nome === 'alta' && !this.leggero ? 7000 : q.nome === 'media' && !this.leggero ? 4200 : 1600)
    this.pioggia.mesh.visible = false
    this.sc.add(this.pioggia.mesh)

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

  /** Di notte sui telefoni il fondo è un po' più chiaro: ci sono meno lampioni veri e lo schermo si guarda anche all'aperto. */
  private luceCielo() { return this.a.emi[2] * (this.a.notte > 0.5 && this.leggero ? 1.25 : 1) }

  /** Cambia condizione (anche a gara ferma, dal menu). */
  imposta(c: Condizione) {
    this.condizione = c
    const a = (this.a = ASPETTI[c]), o = this.originale, s = this.scena
    fondoStrada.aderenza = a.aderenza
    this.U.uBagnato.value = a.bagnato; this.U.uPioggia.value = a.pioggia ? 1 : 0
    this.U.uNeve.value = a.neve ? 1 : 0; this.U.uNotte.value = a.notte; this.U.uVento.value = a.vento

    // sole (o luna) e luce del cielo
    if (a.sole) {
      s.sole.color.set(a.sole.colore); s.sole.intensity = a.sole.intensità
      const el = THREE.MathUtils.degToRad(a.sole.elev), az = THREE.MathUtils.degToRad(a.sole.azim)
      s.dirSole.setFromSphericalCoords(1, Math.PI / 2 - el, az)
    } else { s.sole.color.copy(o.sole); s.sole.intensity = o.soleI; s.dirSole.copy(o.dir) }
    if (this.emi) {
      if (a.emi[2] > 0) { this.emi.color.set(a.emi[0]); this.emi.groundColor.set(a.emi[1]); this.emi.intensity = this.luceCielo() }
      else { this.emi.color.copy(o.emi[0]); this.emi.groundColor.copy(o.emi[1]); this.emi.intensity = o.emi[2] }
    }
    const fog = this.sc.fog as THREE.FogExp2
    if (a.nebbia[1] > 0) { fog.color.set(a.nebbia[0]); fog.density = a.nebbia[1] } else { fog.color.copy(o.nebbia[0]); fog.density = o.nebbia[1] }

    // Sky.js: non si vede, ma i suoi riflessi servono alle tappe senza foto dell'arrivo
    const u = this.sky?.material.uniforms
    if (u) {
      u.sunPosition.value.copy(s.dirSole)
      const tram = c === 'tramonto'
      u.turbidity.value = tram ? 10 : o.sky.turbidity; u.rayleigh.value = tram ? 3.2 : o.sky.rayleigh
      u.mieCoefficient.value = tram ? 0.009 : o.sky.mieCoefficient
    }
    const cm = this.matCielo.uniforms
    {
      cm.uSole.value = a.cielo.sole ? 1 : 0; cm.uTintaSole.value.set(a.cielo.sole ?? '#000'); cm.uDirSole.value.copy(s.dirSole)
      cm.uAlto.value.set(a.cielo.alto); cm.uOrizzonte.value.set(a.cielo.orizzonte); cm.uSotto.value.set(a.cielo.sotto)
      cm.uNuvole.value = a.cielo.nuvole; cm.uStelle.value = a.cielo.stelle; cm.uLuna.value = a.cielo.luna
      cm.uDirLuna.value.setFromSphericalCoords(1, Math.PI / 2 - THREE.MathUtils.degToRad(26), THREE.MathUtils.degToRad(150))
    }

    // riflessi: di giorno la foto vera (attenuata al tramonto); altrimenti un ambiente generato dal cielo di qui
    if (a.foto) { this.sc.environment = o.env; this.sc.environmentIntensity = a.env || o.envI }
    else { this.sc.environment = this.ambiente(c); this.sc.environmentIntensity = a.env }
    this.sc.backgroundIntensity = a.sfondo

    // lago: più scuro e increspato con la pioggia, quasi nero di notte
    const acqua = (this.sc.getObjectByName('acqua') as THREE.Mesh | undefined)?.material as THREE.MeshStandardMaterial | undefined
    if (acqua && o.acqua) {
      acqua.color.copy(o.acqua[0]).multiplyScalar(a.pioggia ? 0.6 : a.neve ? 0.85 : 1).multiplyScalar(1 - a.notte * 0.55)
      acqua.roughness = a.pioggia ? 0.2 : a.foto ? o.acqua[1] : 0.12
      acqua.normalScale.setScalar(a.pioggia ? 0.75 : o.acqua[2] * (1 + a.vento * 0.3))
      acqua.envMapIntensity = o.acqua[3] * (a.foto ? 1 : 1.3)
    }
    const lampade = (this.sc.getObjectByName('lampade') as THREE.Mesh | undefined)?.material as THREE.MeshStandardMaterial | undefined
    if (lampade) lampade.emissiveIntensity = a.notte > 0 ? a.lampade : o.lampade
    if (this.pozze) {
      this.pozze.visible = a.notte > 0.3
      ;(this.pozze.material as THREE.ShaderMaterial).uniforms.uIntens.value = 0.34 * a.notte
    }
    for (const l of this.luciLampioni) l.visible = a.notte > 0.3
    for (const m of [this.pozze?.material, this.conoMat] as (THREE.ShaderMaterial | undefined)[]) if (m) m.uniforms.uNebbia.value = (a.nebbia[1] || o.nebbia[1]) * 1.2

    // allestimento della gara: LED, portali e torri faro pieni di notte, accesi il giusto di giorno
    s.festa.uNotte.value = a.notte; s.festa.uBagnato.value = a.bagnato; s.festa.uNeve.value = a.neve ? 1 : 0; s.festa.uNebbia.value = a.nebbia[1] || o.nebbia[1]
    for (const l of s.luminosi) l.mat.emissiveIntensity = THREE.MathUtils.lerp(l.giorno, l.notte, a.notte)

    // pioggia o neve
    const pm = this.pioggia.mat.uniforms
    this.pioggia.mesh.visible = a.pioggia || a.neve
    pm.uNeve.value = a.neve ? 1 : 0
    pm.uVel.value = a.neve ? 1.3 : 10
    pm.uVento.value.set(a.neve ? 0.4 : 1.4 * a.vento, a.neve ? 0.2 : 0.7 * a.vento)
    pm.uLargh.value = a.neve ? 0.06 : 0.022
    pm.uLungh.value = a.neve ? 0.06 : 0.6
    pm.uColore.value.set(a.neve ? '#f4f7fb' : '#c4ccd6').multiplyScalar(a.notte > 0.5 ? (a.neve ? 0.65 : 0.6) : 1)
    pm.uAlfa.value = a.neve ? 0.85 : 0.45

    s.particelle.luce = a.notte > 0.5 ? 0.22 : 1
    // segni delle gomme: chiari sulla neve
    s.coloreSegni(a.neve ? 0.55 : 0.045, a.neve ? 0.59 : 0.042, a.neve ? 0.64 : 0.04)

    if (this.bloom) {
      const b = this.bloom
      if (a.bloom[1] > 0) { b.luminanceMaterial.threshold = a.bloom[0]; b.intensity = a.bloom[1] * (this.scena.q.nome === 'bassa' ? 0.8 : 1) }
      else { b.luminanceMaterial.threshold = 1; b.intensity = this.scena.q.nome === 'bassa' ? 0.5 : 0.65 }
    }
    this.lampo = 0; this.prossimoLampo = 4 + Math.random() * 8; this.tuoni = []
    if (!(a.pioggia && !this.leggero && this.scena.q.nome === 'alta')) this.togliGocce()
  }

  /** Ambiente per i riflessi, generato dal cielo disegnato (più qualche luce calda di città, di notte). */
  private ambiente(c: Condizione) {
    const già = this.envCache.get(c)
    if (già) return già
    const sc = new THREE.Scene()
    const m = this.matCielo.clone()
    for (const k of Object.keys(m.uniforms)) m.uniforms[k] = { value: (this.matCielo.uniforms[k].value as { clone?: () => unknown }).clone?.() ?? this.matCielo.uniforms[k].value }
    m.uniforms.uStelle.value = 0
    m.depthTest = true
    const cielo = new THREE.Mesh(new THREE.SphereGeometry(100, 32, 16), m)
    sc.add(cielo)
    if (this.a.notte > 0.5) {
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
    const a = this.a
    this.U.uTempo.value += dt
    this.matCielo.uniforms.uTempo.value += dt

    // il cielo disegnato (ma nel menu c'è la foto vera sullo sfondo); Sky.js serve solo ai riflessi
    const sfondo = !!this.sc.background
    this.cielo.visible = !sfondo
    if (this.sky) this.sky.visible = false
    this.cielo.position.copy(camera.position)

    // pioggia e neve: una scatola che segue la camera, spostata in avanti verso l'auto
    if (this.pioggia.mesh.visible) {
      const pm = this.pioggia.mat.uniforms
      pm.uTempo.value += dt
      const io = auto.find((c) => c.mio)?.modello.gruppo.position
      const alto = vista === 'alto' && inGara
      const box = alto ? (a.neve ? [44, 40, 44] : [40, 40, 40]) : (a.neve ? [26, 16, 26] : [24, 16, 24])
      pm.uBox.value.set(box[0], box[1], box[2])
      const avanti = new THREE.Vector3(); camera.getWorldDirection(avanti)
      if (alto && io) pm.uCentro.value.copy(camera.position).lerp(io, 0.55)
      else pm.uCentro.value.copy(camera.position).addScaledVector(avanti, 9)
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
        luce.intensity = (v.l.forza > 1 ? 95 : 50) * a.notte * THREE.MathUtils.clamp((limite - v.d) / 8, 0, 1)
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
      if (this.emi) this.emi.intensity = this.luceCielo() + f * 2.5
    } else this.matCielo.uniforms.uLampo.value = 0
    for (let i = this.tuoni.length - 1; i >= 0; i--) {
      this.tuoni[i] -= dt
      if (this.tuoni[i] <= 0) { this.tuoni.splice(i, 1); this.suTuono?.(0.6 + Math.random() * 0.4) }
    }

    // gocce sullo schermo, solo da dietro, in qualità alta
    if (a.pioggia && vista === 'dietro' && inGara && !this.leggero && this.scena.q.nome === 'alta') this.goccia(dt)
    else if (this.gocce) this.gocce.style.opacity = '0'
  }

  private auto(c: InPista, dt: number, inGara: boolean) {
    const a = this.a, m = c.modello
    let k = this.agganciate.get(m)
    if (!k) k = this.aggancia(m, c.mio)
    const accesi = a.fari
    if (k.spot) { k.spot.visible = accesi > 0; k.spot.intensity = (a.notte > 0.5 ? 260 : 90) * accesi }
    if (k.cono) {
      const voce = this.coni.find((x) => x.cono === k!.cono)
      k.cono.visible = !!voce && a.notte > 0.5 && m.gruppo.visible
      if (voce) { voce.visto = true; if (k.cono.visible) this.posaCono(voce, c.auto) }
    }
    if (k.faro) k.faro.emissiveIntensity = accesi > 0 ? 0.3 + accesi * 5 : 0.3
    // luci di posizione dietro: sempre un po' accese, se è buio o piove
    if (accesi > 0) m.stop.emissiveIntensity = Math.max(m.stop.emissiveIntensity, 0.35 + accesi * 1.5)

    // spruzzi d'acqua o di neve dalle ruote posteriori, più fitti quando si va forte
    const au = c.auto, v = Math.abs(au.vx)
    if (!inGara || v < 5 || (a.bagnato < 0.3 && !a.neve)) return
    const s = Math.sin(au.θ), co = Math.cos(au.θ), d = k.dietro
    const prob = Math.min(1, v / 22) * (this.leggero ? 0.35 : 0.8) * (c.mio ? 1 : 0.6)
    for (const lato of [-1, 1]) {
      if (Math.random() > prob) continue
      const x = au.x + s * d.z + co * d.x * lato, z = au.z + co * d.z - s * d.x * lato
      // ogni tanto una pozzanghera: uno schizzo più grosso
      const n = Math.random() < 0.025 * (v / 15) ? 7 : 1
      for (let i = 0; i < n; i++) this.scena.particelle.spruzzo(x, au.y, z, -s * v * 0.12 + co * lato * (n > 1 ? 1.5 : 0.3), -co * v * 0.12 - s * lato * (n > 1 ? 1.5 : 0.3), a.neve)
    }
    // tracce chiare nella neve ai bordi della strada (solo per il giocatore: il buffer dei segni è uno solo)
    if (a.neve && c.mio) {
      const p = au.pos
      for (const [r, lato] of [[0, -1], [1, 1]] as const) {
        const x = au.x + s * d.z + co * d.x * lato, z = au.z + co * d.z - s * d.x * lato
        const dl = p.d + lato * d.x
        const inNeve = Math.abs(dl) > p.larghezza / 2 - 1.4
        this.scena.segno(x, au.y, z, 90 + r, inNeve ? 0.55 : 0)
      }
    }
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
    const k = { spot, cono, faro, dietro: new THREE.Vector3(m.dietro.x, 0, m.dietro.z) }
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
/** I bottoni del meteo per il menu (stile proprio, così non tocca stile.css). */
export function menuMeteo(scelta: SceltaMeteo) {
  const tutte: SceltaMeteo[] = [...CONDIZIONI, 'caso']
  return `<div class="meteo-scelta" role="radiogroup" aria-label="Meteo e ora">${tutte.map((c) =>
    `<button class="meteo-b ${c === scelta ? 'scelta' : ''}" data-meteo="${c}" role="radio" aria-checked="${c === scelta}" title="${NOMI_METEO[c]}">${NOMI_METEO[c].replace('Temporale di notte', 'Temporale').replace('Notte con neve', 'Notte neve')}</button>`).join('')}</div>`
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
