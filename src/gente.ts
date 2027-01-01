// Pubblico, fotografi, commissari, mezzi di servizio e cipressi vicini alla strada (public/ambiente/scena.glb,
// preparato da scripts/ambiente-meshy.mjs). Tutto sta in un solo BatchedMesh: una chiamata di disegno.
// I vestiti nella trama sono magenta: lo shader ci mette il colore di ognuno.
//
// Il pubblico è vivo, tutto nel vertex shader: chi aspetta sposta il peso e si guarda intorno, quando arriva
// un'auto gira la testa e la segue; da vicino c'è chi alza le braccia, chi applaude, chi in prima fila si sporge.
// Le «ossa» sono un attributo per vertice (aRig: perno, peso, parte), calcolato qui dalla forma di ogni
// persona; il carattere di ognuno sta in una piccola trama per istanza. Con la pioggia una parte della gente
// apre l'ombrello, con la neve mette il giaccone: si cambia la forma dell'istanza, non si aggiunge niente.

import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { distesa } from './auto'
import type { UniformiEvento } from './evento'
import type { DatiTappa, Pista } from './pista'
import type { Suolo } from './suolo'
import { suonoFolla } from './folla-audio'
import { minima } from './minima'

export const COSE = ['ambulanza', 'carroattrezzi', 'tifoso', 'tifosa', 'signore', 'ragazza', 'fotografo', 'commissario', 'cipresso',
  'utilitaria', 'furgone', 'scooter', 'tavolino', 'fontana', 'cassonetti', 'balcone', 'portone', 'tenda', 'fioriera', 'comignolo',
  'uomo', 'donna', 'giaccone', 'ombrello', 'impermeabile', 'bandiera', 'spalle', 'cronometristi', 'tribuna', 'podio', 'cappelletta', 'legna',
  'nonna', 'alpino', 'fotografa', 'ragazzo', 'cane', 'ciclista', 'barista', 'passeggio', 'mucca', 'capriolo', 'pastore', 'pecora', 'capra', 'gatto', 'corridore', 'corritrice'] as const
const PERSONE = new Set<string>(['corridore', 'corritrice', 'tifoso', 'tifosa', 'signore', 'ragazza', 'fotografo', 'commissario', 'uomo', 'donna', 'giaccone', 'ombrello', 'impermeabile', 'bandiera', 'spalle', 'cronometristi', 'nonna', 'alpino', 'fotografa', 'ragazzo', 'cane', 'ciclista', 'barista', 'passeggio', 'mucca', 'capriolo', 'pastore'])
/** da vestire o verniciare: la parte magenta prende il colore del pezzo */
const DIPINTI = new Set<string>(['utilitaria', 'scooter', 'tenda'])
export type Cosa = (typeof COSE)[number]
export interface Ambiente { forme: Record<Cosa, THREE.BufferGeometry>; trama: THREE.Texture }

let inArrivo: Promise<Ambiente> | null = null
let leggero = false
/** Sul telefono (e in qualità bassa) la trama a metà: public/ambiente/telefono. Va detto prima di caricare. */
export function ambienteLeggero(sì: boolean) { leggero = sì }
/** Scarica una volta sola il file del pubblico. */
export function caricaAmbiente(): Promise<Ambiente> {
  return (inArrivo ??= new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(`./ambiente/${leggero ? 'telefono/' : ''}scena.glb`).then(({ scene }) => {
    scene.updateMatrixWorld(true)
    const forme = {} as Ambiente['forme']
    let trama: THREE.Texture | null = null
    for (const k of COSE) scene.getObjectByName(k)!.traverse((o) => {
      const m = o as THREE.Mesh
      if (m.isMesh) {
        // i pezzi a facce piatte arrivano senza normali: distesa li rifà non indicizzati, ma il BatchedMesh li vuole tutti con l'indice
        const g = distesa(m)
        if (!g.index) g.setIndex(Array.from({ length: g.attributes.position.count }, (_, i) => i))
        forme[k] = g; arma(k, g, m); trama ??= (m.material as THREE.MeshStandardMaterial).map }
    })
    trama!.anisotropy = 4
    return { forme, trama: trama! }
  }).catch((e) => { inArrivo = null; throw e }))
}

/** Le ossa di chi non è armato da Meshy, in frazioni della forma: `collo` = da dove gira la testa (solo dentro
 *  `testa` × mezza larghezza), `asta` = la mano che tiene la bandiera [x, y] in metri, `drappo` = da che altezza
 *  in su è asta e stoffa (solo a x < `drappoX`). Uomo, donna e giaccone hanno le ossa vere, nel file (_rig, _perno). */
interface Ossa { collo?: number; testa?: number; asta?: [number, number]; drappo?: number; drappoX?: number }
const OSSA: Partial<Record<Cosa, Ossa>> = {
  signore: { collo: 0.86, testa: 0.42 }, ragazza: { collo: 0.84, testa: 0.3 }, tifoso: { collo: 0.8, testa: 0.2 },
  ombrello: { collo: 0.8, testa: 0.16 }, impermeabile: { collo: 0.8, testa: 0.16 },
  commissario: { collo: 0.86, testa: 0.24, asta: [-0.33, 1.5], drappo: 0.76, drappoX: -0.15 },
  bandiera: { asta: [-0.6, 1.95], drappo: 0.66 },
}
/** chi ha braccia che si alzano davvero (le ossa di Meshy) */
const ARMATI = new Set<Cosa>(['uomo', 'donna', 'giaccone', 'nonna', 'alpino', 'ragazzo', 'barista'])

/** aRig = (peso del braccio, dell'avambraccio, della testa, lato: ±1 braccio sinistro o destro, 3 bandiera, 0 niente)
 *  e aPerno = (spalla x, spalla y, gomito x, gomito y), oppure (0, collo, …) per la testa, (mano x, mano y, …) per la bandiera. */
function arma(cosa: Cosa, g: THREE.BufferGeometry, m: THREE.Mesh) {
  const P = g.attributes.position, n = P.count, R = new Float32Array(n * 4), Q = new Float32Array(n * 4), o = OSSA[cosa]
  const rig = m.geometry.getAttribute('_rig'), perno = m.geometry.getAttribute('_perno')
  if (rig && perno) for (let i = 0; i < n; i++) {
    // nel file è tutto diviso per 4 (vedi scripts/ambiente-meshy.mjs)
    R.set([rig.getX(i) * 4, rig.getY(i) * 4, rig.getZ(i) * 4, rig.getW(i) * 4 - 1], i * 4)
    Q.set([perno.getX(i) * 4, perno.getY(i) * 4, perno.getZ(i) * 4, perno.getW(i) * 4], i * 4)
  } else if (o) {
    g.computeBoundingBox()
    const b = g.boundingBox!, H = b.max.y, L = Math.max(-b.min.x, b.max.x), liscio = THREE.MathUtils.smoothstep
    for (let i = 0; i < n; i++) {
      const x = P.getX(i), y = P.getY(i)
      if (o.asta && y > o.drappo! * H && x < (o.drappoX ?? 9)) { R.set([1, 0, 0, 3], i * 4); Q.set([o.asta[0], o.asta[1], 0, 0], i * 4) }
      else if (o.collo && y > (o.collo - 0.03) * H && Math.abs(x) < o.testa! * L) { R.set([0, 0, liscio(y, (o.collo - 0.03) * H, (o.collo + 0.02) * H), 0], i * 4); Q.set([0, o.collo * H, 0, 0], i * 4) }
    }
  }
  // la donna ha i piedi più in là del bacino: di che gamba è un vertice lo dice la linea fra le due, non lo zero
  if (cosa === 'donna') for (let i = 0; i < n; i++) if (P.getY(i) < 0.95 && !R[i * 4] && !R[i * 4 + 2]) Q[i * 4 + 2] = P.getX(i) > Math.max(0, 0.085 - 0.15 * P.getY(i)) ? 1 : -1
  g.setAttribute('aRig', new THREE.BufferAttribute(R, 4))
  g.setAttribute('aPerno', new THREE.BufferAttribute(Q, 4))
}

/** Il materiale del pubblico (anche per la pagina di prova): vestiti colorati, neve, e tutti i movimenti. */
export function materialeGente(trama: THREE.Texture, u: UniformiEvento, v: VitaFolla) {
  const mat = new THREE.MeshStandardMaterial({ map: trama, roughness: 0.82, envMapIntensity: 0.7 })
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uTempoG = u.uTempo; sh.uniforms.uNeveG = u.uNeve
    Object.assign(sh.uniforms, v)
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
      uniform float uTempoG, uFestaG; uniform vec3 uAutoG, uArrivoG; uniform sampler2D uDatiG; uniform int uLatoG;
      attribute vec4 aRig, aPerno; varying float vSu;
      vec2 giraG(vec2 v, float a) { float c = cos(a), s = sin(a); return vec2(c * v.x - s * v.y, s * v.x + c * v.y); }`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
        vec3 pG = position;
        #ifdef USE_BATCHING
        if (vColor.a > 0.9) {
          // carattere di ognuno: x = come reagisce (0 guarda, 1 braccia in alto, 2 applaude, 3 salta, 4 sventola forte), y = a caso, z = fila
          int idG = int(getIndirectIndex(gl_DrawID));
          vec4 dG = texelFetch(uDatiG, ivec2(idG % uLatoG, idG / uLatoG), 0);
          vec3 baseG = batchingMatrix[3].xyz;
          mat3 rG = mat3(batchingMatrix); float scG = dot(rG[0], rG[0]);
          vec3 versoG = transpose(rG) * (uAutoG - baseG) / scG; // dov'è l'auto, nel verso della persona
          float distG = length((uAutoG - baseG).xz), fase = dG.y * 6.2832, t = uTempoG;
          // eccitazione: l'auto vicina (con un attimo di ritardo chi è più lento) o la festa dell'arrivo
          float e = smoothstep(34.0 + dG.y * 8.0, 8.0, distG);
          e = max(e, uFestaG * smoothstep(75.0, 30.0, length(uArrivoG.xz - baseG.xz)) * (0.75 + 0.25 * sin(t * 0.7 + fase)));
          float lato = aRig.w;
          if (abs(lato) > 0.5 && abs(lato) < 1.5 && e > 0.001) { // braccia: la spalla e poi il gomito, coi pesi delle ossa
            vec2 S = vec2(lato * aPerno.x, aPerno.y), E = vec2(lato * aPerno.z, aPerno.w);
            vec3 q = pG - vec3(S, 0.0), nq = objectNormal, eq = vec3(E - S, 0.0);
            float wb = aRig.x, wa = aRig.y;
            if (dG.x > 1.5 && dG.x < 2.5) { // applaude: braccia avanti, gli avambracci verso il centro e le mani che si battono
              float a = e * 1.05;
              q.zy = giraG(q.zy, a * wb); nq.zy = giraG(nq.zy, a * wb); eq.zy = giraG(eq.zy, a);
              vec3 r = q - eq; float b = -lato * e * (1.05 + 0.2 * sin(t * 14.0 + fase)) * wa;
              r.zx = giraG(r.zx, b); nq.zx = giraG(nq.zx, b); q = r + eq;
            } else if (dG.x > 0.5 && dG.x < 1.5) { // braccia alzate in avanti, un po' aperte, e le mani che si agitano
              float a = e * (1.3 + 0.1 * sin(t * 6.5 + fase)), f = lato * e * 0.22;
              q.zy = giraG(q.zy, a * wb); nq.zy = giraG(nq.zy, a * wb); eq.zy = giraG(eq.zy, a);
              q.xy = giraG(q.xy, f * wb); nq.xy = giraG(nq.xy, f * wb); eq.xy = giraG(eq.xy, f);
              vec3 r = q - eq; float b = e * (1.0 + 0.35 * sin(t * 7.5 + fase + lato)) * wa;
              r.zy = giraG(r.zy, b); nq.zy = giraG(nq.zy, b); q = r + eq;
            } else { float a = e * 0.18 * wb; q.zy = giraG(q.zy, a); nq.zy = giraG(nq.zy, a); } // guarda e basta
            pG = q + vec3(S, 0.0); objectNormal = nq;
          }
          if (aRig.z > 0.001) { // la testa: segue l'auto, oppure si guarda intorno piano
            float guarda = smoothstep(110.0, 45.0, distG), w = aRig.z;
            float a = mix(0.42 * sin(t * 0.23 + fase * 3.0) * sin(t * 0.11 + fase), clamp(atan(versoG.x, max(versoG.z, -0.3)), -1.15, 1.15), guarda) * w;
            vec3 q = pG - vec3(0.0, aPerno.y, 0.0);
            q.zx = giraG(q.zx, a); objectNormal.zx = giraG(objectNormal.zx, a);
            q.zy = giraG(q.zy, -0.1 * guarda * w);
            pG = q + vec3(0.0, aPerno.y, 0.0);
          }
          if (lato > 2.5) { // bandiera: l'asta oscilla dalla mano, la stoffa fa le onde
            float forza = dG.x > 3.5 ? max(e, 0.15) : 0.35 + 0.65 * e;
            float a = (sin(t * (2.2 + 3.6 * forza) + fase) * 0.45 + 0.1) * forza;
            vec3 q = pG - vec3(aPerno.xy, 0.0);
            float r = length(q.xy);
            q.z += sin(t * 7.0 - r * 3.5 + fase) * 0.09 * smoothstep(0.25, 1.2, r) * (0.4 + forza);
            q.xy = giraG(q.xy, a); objectNormal.xy = giraG(objectNormal.xy, a);
            pG = q + vec3(aPerno.xy, 0.0);
          }
          if (dG.x > 4.5) {
            #define ZAMPE(perno, passo, segno, ampio) { float su = smoothstep(perno, perno * 0.8, pG.y); vec2 z = giraG(vec2(pG.z, pG.y - perno), sin(t * passo + fase) * segno * ampio * su); pG.z = z.x; pG.y = z.y + perno; }
            if (dG.x < 5.5) { // a passeggio: gambe alternate, braccia al contrario, un filo di molleggio; di corsa (w = 1) il passo è più svelto e lungo, il busto in avanti
              float corsa = step(0.5, dG.w), fr = mix(5.6, 8.8, corsa);
              ZAMPE(0.92, fr, (abs(aPerno.z) > 0.5 && aRig.x < 0.001 ? aPerno.z : sign(pG.x)), mix(0.42, 0.72, corsa))
              if (abs(lato) > 0.5 && abs(lato) < 1.5) { vec2 z = giraG(vec2(pG.z, pG.y - aPerno.y), -sin(t * fr + fase) * sign(pG.x) * mix(0.38, 0.8, corsa) * aRig.x); pG.z = z.x; pG.y = z.y + aPerno.y; }
              pG.y += abs(cos(t * fr + fase)) * mix(0.03, 0.07, corsa);
              pG.z += pG.y * 0.1 * corsa;
            } else if (dG.x < 6.5) { // il cane trotta: zampe in diagonale
              float dz = pG.z, zampa = smoothstep(0.04, 0.1, abs(dz)) * smoothstep(-0.46, -0.42, dz); // pancia e coda non camminano
              ZAMPE(0.3, 9.0, sign(pG.x) * sign(dz), 0.5 * zampa)
              pG.x += sin(t * 11.0 + fase) * 0.07 * smoothstep(-0.36, -0.56, dz); // scodinzola
              pG.y += abs(cos(t * 9.0 + fase)) * 0.015;
            } else { // al pascolo: testa giù a brucare, ogni tanto la alza; quando passa un'auto guarda
              float alta = dG.w, collo = smoothstep(0.1, 0.42, pG.z / alta) * smoothstep(0.38, 0.55, pG.y / alta);
              float bruca = smoothstep(-0.25, 0.35, sin(t * 0.17 + fase)) * (1.0 - e);
              vec2 z = giraG(vec2(pG.z - 0.2 * alta, pG.y - 0.72 * alta), -(bruca * 1.0 + 0.04 * sin(t * 2.4 + fase)) * collo);
              pG.z = z.x + 0.2 * alta; pG.y = z.y + 0.72 * alta;
              float coda = smoothstep(-0.55, -0.72, pG.z / alta); pG.x += sin(t * 2.1 + fase) * 0.09 * coda * alta;
            }
          } else {
          // tutto il corpo: il peso che passa da un piede all'altro; in prima fila ci si sporge quando arriva
          float sp = dG.z < 0.5 ? e * 0.2 : e * 0.05;
          float piega = smoothstep(0.85, 1.15, pG.y);
          vec2 qy = giraG(vec2(pG.z, pG.y - 0.95), sp * piega); pG.z = qy.x; pG.y = qy.y + 0.95;
          pG.x += sin(t * 0.55 + fase) * 0.012 * pG.y;
          if (dG.x > 2.5 && dG.x < 3.5) pG.y += abs(sin(t * 5.2 + fase)) * 0.1 * e; // salta
          }
        }
        vSu = normalize(mat3(batchingMatrix) * objectNormal).y;
        #endif`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n        transformed = pG;')
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uNeveG; varying float vSu;')
      .replace('#include <color_fragment>', `
          #ifdef USE_COLOR_ALPHA // nel frammento three chiama così i colori del BatchedMesh
          {
            vec3 c = diffuseColor.rgb;
            float mag = smoothstep(0.04, 0.16, (min(c.r, c.b) - c.g) / (max(c.r, c.b) + 0.02)) * smoothstep(0.03, 0.12, c.r);
            if (vColor.a > 0.5) diffuseColor.rgb = mix(c, vColor.rgb * clamp(c.r / 0.74, 0.25, 1.15), mag);
            else diffuseColor.rgb *= vColor.rgb;
            if (vColor.a < 0.9) { diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.89, 0.93), uNeveG * smoothstep(0.1, 0.7, vSu) * 0.85); }
          }
          #endif`)
  }
  mat.customProgramCacheKey = () => 'gente-viva'
  return mat
}

/** Uniformi del pubblico: dov'è l'auto del giocatore, la festa dell'arrivo, il carattere di ognuno. */
export function vitaFolla(lato = 1) {
  const dati = new THREE.DataTexture(new Float32Array(lato * lato * 4), lato, lato, THREE.RGBAFormat, THREE.FloatType)
  dati.needsUpdate = true
  return { uAutoG: { value: new THREE.Vector3(1e4, 0, 1e4) }, uArrivoG: { value: new THREE.Vector3(1e4, 0, 1e4) }, uFestaG: { value: 0 }, uDatiG: { value: dati }, uLatoG: { value: lato } }
}
export type VitaFolla = ReturnType<typeof vitaFolla>

const VESTITI = ['#c8232c', '#1f4fa8', '#e9e6df', '#22262e', '#e0a21b', '#2f7d4f', '#6b7480', '#7d2f4a', '#3f8fb5', '#d9662b']
/** giacconi e cappotti d'inverno, di sera: colori più spenti */
const INVERNO = ['#22262e', '#2b3a55', '#4a4f57', '#5a2a2e', '#3b4a3a', '#6b5a48', '#1f4fa8', '#7d2f4a', '#8a8f96', '#c8232c']
/** chi c'è dietro le transenne, con quanta probabilità: per lo più gente tranquilla che si anima quando passi */
const TIFOSI: [Cosa, number][] = [['uomo', 5], ['donna', 5], ['giaccone', 3], ['tifoso', 1.4], ['tifosa', 1.6], ['signore', 1.6], ['ragazza', 0.9], ['spalle', 0.8], ['bandiera', 0.45],
  ['nonna', 1.6], ['alpino', 1.5], ['ragazzo', 2.4], ['fotografa', 0.8], ['cane', 1], ['ciclista', 0.6], ['barista', 0.9]]
const PESO = TIFOSI.reduce((q, [, p]) => q + p, 0)
/** chi apre l'ombrello e chi mette il giaccone; la ragazza in pantaloncini sotto la pioggia non ci sta */
const PIOGGIA: Partial<Record<Cosa, [Cosa, number]>> = { uomo: ['ombrello', 0.55], giaccone: ['ombrello', 0.5], signore: ['ombrello', 0.5], alpino: ['ombrello', 0.5], ragazzo: ['ombrello', 0.4], nonna: ['impermeabile', 0.6], barista: ['ombrello', 0.8], ciclista: ['impermeabile', 1], cane: ['ombrello', 0.4], tifoso: ['ombrello', 0.35], donna: ['impermeabile', 0.6], tifosa: ['impermeabile', 0.5], ragazza: ['impermeabile', 1] }
const NEVE: Partial<Record<Cosa, [Cosa, number]>> = { uomo: ['giaccone', 0.65], tifoso: ['giaccone', 0.6], signore: ['giaccone', 0.35], ragazza: ['donna', 1], ciclista: ['giaccone', 1], barista: ['giaccone', 0.8] }
const SU = new THREE.Vector3(0, 1, 0)

/** Chi va a passeggio dietro le transenne: avanti e indietro fra s0 e s1, col suo cane. */
interface Passeggiata { i: number; cane: number; s: number; s0: number; s1: number; verso: number; giro: number; lato: number; oltre: number; passo: number }

interface Pezzo {
  cosa: Cosa; m: THREE.Matrix4; colore: THREE.Vector4; x: number; z: number; vista: number
  /** carattere: [reazione, a caso, fila, —] (vedi lo shader) */
  vita?: [number, number, number, number]
  pioggia?: Cosa; neve?: Cosa
}
/** fin dove si disegna (m): i pezzi piccoli spariscono prima */
const VISTA: Partial<Record<Cosa, number>> = { gatto: 70, cipresso: 1e9, comignolo: 240, balcone: 150, portone: 170, tenda: 190, fioriera: 90, scooter: 110, tavolino: 120, legna: 110, cappelletta: 210, utilitaria: 200, furgone: 200, ambulanza: 250, carroattrezzi: 250, tribuna: 260, podio: 220 }

export class Gente {
  private pezzi: Pezzo[] = []
  private mesh: THREE.BatchedMesh | null = null
  private attesa = 0
  private seme = 91
  /** cose appoggiate per terra: qui la folla non ci sta */
  private ingombri: { x: number; z: number; r: number }[] = []
  /** quanta gente chiede la qualità scelta (la più alta vista in `folla`) */
  private densità = 0
  readonly vita = vitaFolla()
  private u: UniformiEvento | null = null
  private forme = new Map<Cosa, number>()
  private tempo: 'asciutto' | 'pioggia' | 'neve' = 'asciutto'
  private festa = 0
  private aSpasso: Passeggiata[] = []
  constructor(private pista: Pista, private ambiente: Ambiente, private evento: THREE.Color) {
    const a = pista.a(pista.traguardo); this.vita.uArrivoG.value.set(a.x, a.y, a.z)
  }

  private caso() { this.seme = (this.seme * 1664525 + 1013904223) >>> 0; return this.seme / 4294967296 }

  private quartieri: Map<number, DatiTappa['edifici']> | null = null
  dentroCasa(x: number, z: number) {
    const K = 24, casella = (i: number, j: number) => (i + 5000) * 10000 + j + 5000
    if (!this.quartieri) {
      // ogni casa nelle caselle che tocca: poi si guardano solo le due o tre lì attorno
      const Q = (this.quartieri = new Map())
      for (const e of this.pista.dati.edifici) {
        let a = Infinity, b = -Infinity, c = Infinity, d = -Infinity
        for (const p of e.p) { a = Math.min(a, p[0]); b = Math.max(b, p[0]); c = Math.min(c, p[1]); d = Math.max(d, p[1]) }
        for (let i = Math.floor(a / K); i <= Math.floor(b / K); i++) for (let j = Math.floor(c / K); j <= Math.floor(d / K); j++) { const k = casella(i, j), L = Q.get(k); if (L) L.push(e); else Q.set(k, [e]) }
      }
    }
    return !!this.quartieri.get(casella(Math.floor(x / K), Math.floor(z / K)))?.some((e) => {
      let c = false
      for (let i = 0, j = e.p.length - 1; i < e.p.length; j = i++) {
        const a = e.p[i], b = e.p[j]
        if (a[1] > z !== b[1] > z && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0]) c = !c
      }
      return c
    })
  }

  /** Fuori dalle case e dalla strada della gara. */
  libero(x: number, z: number, margine: number) {
    const q = this.pista.trova(x, z)
    if (Math.abs(q.d) < q.larghezza / 2 + margine && q.s > 0 && q.s < this.pista.lunghezza) return false
    if (this.ingombri.some((o) => Math.hypot(o.x - x, o.z - z) < o.r)) return false
    return !this.dentroCasa(x, z)
  }

  /** Occupa un cerchio per terra. */
  occupa(x: number, z: number, r: number) { this.ingombri.push({ x, z, r }) }

  /** quota di ciò che si vede per terra: il terreno o, dove passano, le vie laterali che gli stanno sopra (strada-viva.ts) */
  superficie = (x: number, z: number) => this.pista.quotaTerreno(x, z)

  /** Appoggia una cosa coi suoi quattro appoggi su quello che c'è sotto, inclinata come la strada. Il motorino ha due
   *  ruote in fila: di fianco sta dritto. Falso se il punto è troppo ripido o a cavallo di un gradino. */
  appoggia(cosa: Cosa, x: number, z: number, θ: number, colore?: THREE.Color, scala = 1) {
    const g = this.ambiente.forme[cosa]; if (!g.boundingBox) g.computeBoundingBox()
    const { min, max } = g.boundingBox!, a = (max.x - min.x) * 0.36 * scala, b = (max.z - min.z) * 0.36 * scala, c = Math.cos(θ), s = Math.sin(θ)
    const x0 = this.superficie(x - c * a, z + s * a), x1 = this.superficie(x + c * a, z - s * a), z0 = this.superficie(x - s * b, z - c * b), z1 = this.superficie(x + s * b, z + c * b)
    const due = cosa === 'scooter', lungoX = a > b
    const px = due && !lungoX ? 0 : (x1 - x0) / (2 * a), pz = due && lungoX ? 0 : (z1 - z0) / (2 * b)
    if (Math.hypot(px, pz) > 0.32) return false
    const y = due ? (lungoX ? x0 + x1 : z0 + z1) / 2 : (x0 + x1 + z0 + z1) / 4
    const ex = new THREE.Vector3(c, px, -s).normalize(), ez = new THREE.Vector3(s, pz, c), ey = ez.cross(ex).normalize(), q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(ex, ey, new THREE.Vector3().crossVectors(ex, ey)))
    this.metti(cosa, x, y, z, θ, colore, scala, scala, q)
    return true
  }

  /** `inclina`: pendenza in avanti (radianti), o il giro completo già fatto. */
  metti(cosa: Cosa, x: number, y: number, z: number, θ: number, colore?: THREE.Color, scala = 1, alto = scala, inclina: number | THREE.Quaternion = 0) {
    const c = colore ?? new THREE.Color(1, 1, 1)
    // alfa = come trattare il pezzo nello shader: 1 persona, 0,7 da verniciare, 0 com'è
    const q = typeof inclina === 'number' ? new THREE.Quaternion().setFromAxisAngle(SU, θ) : inclina
    if (inclina && typeof inclina === 'number') q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -inclina))
    const p: Pezzo = { cosa, x, z, vista: (VISTA[cosa] ?? 170) * (minima ? 0.55 : 1), colore: new THREE.Vector4(c.r, c.g, c.b, PERSONE.has(cosa) ? 1 : DIPINTI.has(cosa) ? 0.7 : 0),
      m: new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(scala, alto, scala)) }
    if (PERSONE.has(cosa)) {
      const r = this.caso()
      // come reagisce quando passa l'auto: chi alza le braccia, chi applaude, chi salta, chi guarda e basta
      // le braccia alzate solo a chi ha la giacca corta: con il cappotto lungo l'orlo seguirebbe le mani
      const reazione = ARMATI.has(cosa) ? (r < 0.3 && cosa === 'uomo' || r < 0.7 && cosa === 'ragazzo' ? 1 : r < 0.8 ? 2 : 0) : cosa === 'tifoso' || cosa === 'ragazza' ? 3 : 0
      p.vita = [reazione, this.caso(), 1, 0]
      const pi = PIOGGIA[cosa], ne = NEVE[cosa]
      if (pi && this.caso() < pi[1]) p.pioggia = pi[0]
      if (ne && this.caso() < ne[1]) p.neve = ne[0]
    }
    this.pezzi.push(p)
    return p
  }

  /** Una persona dietro la transenna, rivolta verso la strada. `sventola`: la bandiera si muove sempre (arrivo). */
  persona(cosa: Cosa, s: number, lato: number, oltre: number, storto = 0, colore?: THREE.Color, sventola = false) {
    const a = this.pista.a(s), d = (a.w / 2 + oltre) * lato
    const x = a.x - a.tz * d, z = a.z + a.tx * d
    // un po' di spazio attorno: niente gomiti nei muri (l'ombrello e la bandiera ne vogliono di più)
    const largo = cosa === 'ciclista' ? 1 : cosa === 'bandiera' || cosa === 'cane' ? 0.8 : 0.45
    if (!this.libero(x, z, largo) || this.dentroCasa(x - a.tz * 0.4 * lato, z + a.tx * 0.4 * lato) || this.dentroCasa(x + a.tx * 0.3, z + a.tz * 0.3) || this.dentroCasa(x - a.tx * 0.3, z - a.tz * 0.3)) return false
    const terra = this.pista.quotaTerreno(x, z), y = oltre < 1.4 ? a.y + 0.15 : terra
    if (Math.abs(y - a.y) > 1.6) return false
    const p = this.metti(cosa, x, y, z, Math.atan2(a.tz * lato, -a.tx * lato) + storto, colore, 0.95 + this.caso() * 0.1)
    if (p.vita) { p.vita[2] = oltre < 1.2 ? 0 : 1; if (sventola) p.vita[0] = 4 }
    return true
  }

  private scegli(): Cosa {
    let r = this.caso() * PESO
    for (const [k, p] of TIFOSI) if ((r -= p) <= 0) return k
    return 'uomo'
  }

  /** Folla lungo un tratto: più file, mai allineate, con dei vuoti. */
  folla(s0: number, s1: number, lati: number[], file: number, quanta: number) {
    this.densità = Math.max(this.densità, quanta)
    const col = new THREE.Color()
    for (const l of lati) for (let f = 0; f < file; f++) for (let s = s0; s < s1; s += 0.62 + this.caso() * 0.5) {
      if (this.pista.galleria(s, 4)) continue // in galleria non c'è posto per il pubblico
      if (this.caso() > quanta * (1 - f * 0.18)) continue
      const cosa = this.scegli()
      // le bandiere sono quelle del rione
      if (cosa === 'bandiera' || this.caso() < 0.2) col.copy(this.evento); else col.set((ARMATI.has(cosa) ? INVERNO : VESTITI)[Math.floor(this.caso() * 10)])
      this.persona(cosa, s, l, 0.7 + f * 0.75 + this.caso() * 0.25, (this.caso() - 0.5) * 0.7, col.clone())
    }
  }

  /** Una tribunetta di tubi e assi con la gente in piedi sui gradini, girata verso la strada; false se non c'è posto. */
  tribuna(s0: number, s1: number, presi: { x: number; z: number }[], quanta = 0.8) {
    const q = this.posto(s0, s1, 4.9, 2.4, presi)
    if (!q) return false
    // la tribuna guarda la strada: dal lato della strada il davanti (+z del modello) punta verso il centro
    const θ = q.θ + (q.lato > 0 ? Math.PI / 2 : -Math.PI / 2)
    this.metti('tribuna', q.x, q.y, q.z, θ)
    this.occupa(q.x, q.z, 2.8)
    const fx = Math.cos(θ), fz = -Math.sin(θ), ax = Math.sin(θ), az = Math.cos(θ), col = new THREE.Color()
    // quattro gradini: dal davanti (basso) al fondo (alto)
    for (let g = 0; g < 4; g++) for (let k = -1.9; k <= 1.9; k += 0.62 + this.caso() * 0.25) {
      if (this.caso() > quanta) continue
      const avanti = 0.72 - g * 0.5, su = 0.28 + g * 0.42, cosa = this.scegli()
      if (this.caso() < 0.2) col.copy(this.evento); else col.set(INVERNO[Math.floor(this.caso() * 10)])
      const p = this.metti(cosa === 'bandiera' || cosa === 'cane' || cosa === 'ciclista' ? 'uomo' : cosa, q.x + fx * k + ax * avanti, q.y + su, q.z + fz * k + az * avanti, θ + (this.caso() - 0.5) * 0.4, col.clone(), 0.95 + this.caso() * 0.1)
      if (p.vita) p.vita[2] = 1
    }
    return true
  }

  /** Un posto in piano fuori strada per un mezzo o un gazebo lungo `L` e largo `W`; il primo buono fra s0 e s1. */
  posto(s0: number, s1: number, L: number, W: number, presi: { x: number; z: number }[]) {
    for (let s = s0; s <= s1; s += 1.5) for (const lato of [1, -1]) for (const oltre of [1.5 + W / 2, 3 + W / 2, 5 + W / 2]) {
      if (this.pista.galleria(s, 6)) continue
      const a = this.pista.a(s), d = (a.w / 2 + oltre) * lato, x = a.x - a.tz * d, z = a.z + a.tx * d
      if (presi.some((p) => Math.hypot(p.x - x, p.z - z) < L * 0.5 + 4)) continue
      let bene = true, min = Infinity, max = -Infinity
      for (const i of [-1, -0.5, 0, 0.5, 1]) for (const j of [-1, 0, 1]) {
        const px = x + a.tx * i * (L / 2 + 0.3) - a.tz * j * (W / 2 + 0.3), pz = z + a.tz * i * (L / 2 + 0.3) + a.tx * j * (W / 2 + 0.3)
        if (!this.libero(px, pz, 0.6)) { bene = false; break }
        const q = this.pista.quotaTerreno(px, pz); min = Math.min(min, q); max = Math.max(max, q)
      }
      if (!bene || max - min > 0.55 || Math.abs(max - a.y) > 1.2) continue
      const p = { x, z, y: (min + max) / 2, θ: Math.atan2(a.tx, a.tz), lato, s }
      presi.push(p)
      return p
    }
    return null
  }

  /** Più gente dove conta: una tribunetta alla partenza, pochi curiosi sparsi lungo i tratti anonimi. */
  private rinforza() {
    const q = this.densità || 0.5, presi: { x: number; z: number }[] = []
    if (this.pista.primo) { this.tribuna(8, 60, presi, Math.min(0.85, q * 1.1)); this.folla(34, 52, [-1, 1], 1, q * 0.8) }
    // ogni tanto, dove non c'è nessuno, due o tre persone sul marciapiede
    for (let s = 60; s < this.pista.traguardo - 60; s += 28 + this.caso() * 30) {
      if (this.caso() > q * 0.7) continue
      if (this.pezzi.some((p) => p.vita && Math.hypot(p.x - this.pista.a(s).x, p.z - this.pista.a(s).z) < 25)) continue
      this.folla(s, s + 1.5 + this.caso() * 2.5, [this.caso() < 0.5 ? -1 : 1], 1, 0.75)
    }
  }

  /** Due passi col cane: un tratto di marciapiede libero, lontano dalla folla. */
  private passeggiate(quante: number) {
    const col = new THREE.Color(), p = this.pista
    for (let s = 90 + this.caso() * 60; s < p.traguardo - 90 && this.aSpasso.length < quante; s += 40) {
      const lato = this.caso() < 0.5 ? -1 : 1
      for (const [l, oltre] of [[lato, 2.2], [-lato, 2.2], [lato, 3.4], [-lato, 3.4]]) {
        // quanto è lungo il tratto dove si cammina senza intoppi
        let fine = s
        for (; fine < s + 46; fine += 1) if (![0, 0.8].every((o) => this.passaggio(fine, l, oltre + o))) break
        if (fine - s < 16) continue
        const cosa = (['uomo', 'donna', 'giaccone', 'donna'] as const)[Math.floor(this.caso() * 4)], i = this.pezzi.length, primo = !this.aSpasso.length, cane = this.caso() < 0.8 || primo
        const uno = this.metti(cosa, 0, -99, 0, 0, col.set(INVERNO[Math.floor(this.caso() * 10)]).clone(), 0.96 + this.caso() * 0.08)
        uno.vita = [5, this.caso(), 1, 0]; delete uno.pioggia; delete uno.neve
        // il pastore con la bandana c'è in ogni gara, uno solo: è il primo che si incontra
        if (cane) this.metti(primo ? 'pastore' : 'passeggio', 0, -99, 0, 0, undefined, primo ? 1 : 0.75 + this.caso() * 0.35).vita = [6, this.caso(), 1, 0]
        this.aSpasso.push({ i, cane: cane ? i + 1 : -1, s: s + this.caso() * (fine - s - 2), s0: s, s1: fine - 1, verso: this.caso() < 0.5 ? 1 : -1, giro: 0, lato: l, oltre, passo: 1.15 + this.caso() * 0.25 })
        s += 160 + this.caso() * 160
        break
      }
    }
    for (const w of this.aSpasso) this.muovi(w, 0)
  }

  /** Chi corre sul lungolago: solo dove il marciapiede sta sul lato del lago, per un bel tratto senza intoppi. */
  private corse(quante: number) {
    const p = this.pista, acqua = p.dati.acqua, col = new THREE.Color()
    if (acqua == null) return
    const SPORT = ['#e8412c', '#1f6fd1', '#f2c31b', '#1b1b1f', '#35b36a', '#ff6fa8', '#f0f0f0', '#7a3fd1']
    let n = 0
    for (let s = 60 + this.caso() * 80; s < p.traguardo - 100 && n < quante; s += 30) for (const l of [-1, 1]) {
      const a = p.a(s), lago = [12, 25, 40, 60].some((o) => { const d = (a.w / 2 + o) * l; return p.quotaTerreno(a.x - a.tz * d, a.z + a.tx * d) < acqua - 0.3 })
      if (!lago) continue
      let fine = s, oltre = 0
      for (const o of [2.6, 3.6, 1.9]) { let f = s; for (; f < s + 160; f += 1) if (![0, 0.8].every((k) => this.passaggio(f, l, o + k))) break; if (f > fine) { fine = f; oltre = o } }
      if (fine - s < 30) continue
      const i = this.pezzi.length, uno = this.metti(this.caso() < 0.5 ? 'corridore' : 'corritrice', 0, -99, 0, 0, col.set(SPORT[Math.floor(this.caso() * SPORT.length)]).clone(), 0.95 + this.caso() * 0.08)
      uno.vita = [5, this.caso(), 1, 1]; delete uno.pioggia; delete uno.neve
      this.aSpasso.push({ i, cane: -1, s: s + this.caso() * (fine - s - 2), s0: s, s1: fine - 1, verso: this.caso() < 0.5 ? 1 : -1, giro: 0, lato: l, oltre, passo: 2.6 + this.caso() * 0.9 })
      this.muovi(this.aSpasso[this.aSpasso.length - 1], 0)
      n++; s = fine + 40 + this.caso() * 120
      break
    }
  }

  /** I pescatori sulla riva del lago, dove la strada ci passa vicino: in piedi sul bordo, la canna appoggiata sul suo
   *  picchetto che sporge sull'acqua, il filo che scende, il secchio accanto. Si pesca dalla riva tutto l'anno. */
  private pescatori(quanti: number, scena: THREE.Scene) {
    const p = this.pista, acqua = p.dati.acqua
    if (acqua == null || quanti <= 0) return
    const pezzi: THREE.BufferGeometry[] = [], SU_ = new THREE.Vector3(0, 1, 0), col = new THREE.Color()
    const asta = (a: THREE.Vector3, b: THREE.Vector3, r0: number, r1: number, colore: string) => {
      const d = b.clone().sub(a), l = d.length(), g = new THREE.CylinderGeometry(r1, r0, l, 5, 1)
      g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(SU_, d.normalize())).translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2)
      return tinta(g, colore)
    }
    let n = 0
    for (let s = 40 + this.caso() * 60; s < p.traguardo - 40 && n < quanti; s += 9) for (const l of [-1, 1]) {
      const a = p.a(s), nx = -a.tz * l, nz = a.tx * l
      const punto = (o: number) => { const d = a.w / 2 + o; return [a.x + nx * d, a.z + nz * d] as const }
      // dov'è la riva: il primo punto verso fuori che è già acqua, e l'acqua che continua (il lago, non un canale)
      let riva = -1
      for (let o = 1.5; o < 26; o += 0.5) { const [x, z] = punto(o); if (p.quotaTerreno(x, z) < acqua + 0.05) { riva = o; break } }
      if (riva < 3) continue
      const [fx, fz] = punto(riva + 6); if (p.quotaTerreno(fx, fz) > acqua - 0.3) continue
      const [x, z] = punto(riva - 0.8), y = p.quotaTerreno(x, z)
      if (y - acqua > 3.5 || y - acqua < 0.25 || !this.libero(x, z, 1.4) || this.dentroCasa(x, z) || this.dentroCasa(x + a.tx * 1.2, z + a.tz * 1.2)) continue
      const chi = this.caso(), cosa: Cosa = chi < 0.5 ? 'signore' : chi < 0.8 ? 'giaccone' : 'uomo'
      const uno = this.metti(cosa, x, y, z, Math.atan2(nx, nz) + (this.caso() - 0.5) * 0.5, undefined, 0.95 + this.caso() * 0.08)
      if (uno.vita) uno.vita[0] = 0 // guarda il galleggiante, non l'auto
      this.occupa(x, z, 1.4)
      // la canna: dal calcio per terra, accanto a lui, sale di 30-40° verso il lago; a mezzo metro d'altezza il picchetto
      const lato = this.caso() < 0.5 ? 1 : -1, B = new THREE.Vector3(x + a.tx * 0.8 * lato + nx * 0.2, y + 0.02, z + a.tz * 0.8 * lato + nz * 0.2)
      const e = THREE.MathUtils.degToRad(30 + this.caso() * 10), gira = (this.caso() - 0.5) * 0.5, cx = Math.cos(gira), sx = Math.sin(gira)
      const dir = new THREE.Vector3((nx * cx - nz * sx) * Math.cos(e), Math.sin(e), (nz * cx + nx * sx) * Math.cos(e)), L = 3.8 + this.caso() * 0.8
      const T = B.clone().addScaledVector(dir, L), H = B.clone().addScaledVector(dir, 0.55 / Math.sin(e))
      pezzi.push(asta(B, T, 0.022, 0.006, '#1e2226'), asta(new THREE.Vector3(H.x, y, H.z), H, 0.012, 0.012, '#6b6f72'))
      // il mulinello, il filo fino all'acqua (un po' più in là della punta, tirato dalla corrente)
      pezzi.push(tinta(new THREE.CylinderGeometry(0.04, 0.04, 0.05, 8).rotateX(Math.PI / 2).translate(0, 0, 0).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(SU_, dir)).translate(B.x + dir.x * 0.45, B.y + dir.y * 0.45 - 0.05, B.z + dir.z * 0.45), '#2b2f33'))
      pezzi.push(asta(T, new THREE.Vector3(T.x + nx * 0.8, acqua, T.z + nz * 0.8), 0.004, 0.004, '#d9dcdc'))
      // il secchio, dall'altra parte
      col.set(['#e8e8e4', '#3d6f9e', '#c8442f', '#5b6b5e'][Math.floor(this.caso() * 4)])
      pezzi.push(tinta(new THREE.CylinderGeometry(0.14, 0.11, 0.28, 10).translate(x - a.tx * 0.6 * lato + nx * 0.15, y + 0.14, z - a.tz * 0.6 * lato + nz * 0.15), '#' + col.getHexString()))
      n++; s += 60 + this.caso() * 160
      break
    }
    if (!pezzi.length) return
    const m = new THREE.Mesh(mergeGeometries(pezzi.map((g) => g.toNonIndexed()))!, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }))
    m.name = 'pescatori'
    scena.add(m)
  }

  /** Si passa a piedi in quel punto: terreno in piano con la strada, niente muri, oggetti o gente ferma. */
  private passaggio(s: number, lato: number, oltre: number) {
    const a = this.pista.a(s), d = (a.w / 2 + oltre) * lato, x = a.x - a.tz * d, z = a.z + a.tx * d
    return this.libero(x, z, 0.7) && Math.abs(this.pista.quotaTerreno(x, z) - a.y) < 1 && !this.dentroCasa(x - a.tz * 0.5, z + a.tx * 0.5) && !this.dentroCasa(x + a.tz * 0.5, z - a.tx * 0.5) && !this.pezzi.some((p) => p.vista < 1e8 && Math.hypot(p.x - x, p.z - z) < 1.1)
  }

  private muovi(w: Passeggiata, dt: number) {
    w.s += w.verso * w.passo * dt
    if (w.s > w.s1 || w.s < w.s0) { w.s = Math.min(w.s1, Math.max(w.s0, w.s)); w.verso = -w.verso }
    w.giro += (w.verso - w.giro) * Math.min(1, dt * 3 || 1) // si volta in mezzo secondo
    for (const [k, avanti, di] of [[w.i, 0, 0], [w.cane, 0.7, 0.55]]) {
      if (k < 0) continue
      const p = this.pezzi[k], a = this.pista.a(Math.min(w.s1 + 1, Math.max(w.s0 - 1, w.s + avanti * w.giro))), d = (a.w / 2 + w.oltre + di) * w.lato, x = a.x - a.tz * d, z = a.z + a.tx * d
      const θ = Math.atan2(a.tx, a.tz) + (1 - w.giro) * (Math.PI / 2), sc = Math.hypot(p.m.elements[0], p.m.elements[2]), c = Math.cos(θ) * sc, n = Math.sin(θ) * sc
      p.m.set(c, 0, n, x, 0, sc, 0, this.pista.quotaTerreno(x, z) + 0.02, -n, 0, c, z, 0, 0, 0, 1); p.x = x; p.z = z
      this.mesh?.setMatrixAt(k, p.m)
    }
  }

  /** In montagna: mucche in gruppo sui prati aperti, greggi di pecore, capre camosciate a gruppetti dove il prato è
   *  più ripido (loro ci vanno), qualche capriolo più in là, vicino al bosco. */
  private pascoli(suolo: Suolo, quanti: number) {
    const p = this.pista
    const ALTA: Record<string, number> = { mucca: 1.45, capriolo: 1.3, pecora: 0.95, capra: 1.05 }, RIPIDO: Record<string, number> = { mucca: 0.3, capriolo: 0.5, pecora: 0.4, capra: 0.75 }
    const metti = (cosa: 'mucca' | 'capriolo' | 'pecora' | 'capra', x: number, z: number, spazio: number) => {
      const y = p.quotaTerreno(x, z), pende = Math.hypot(p.quotaTerreno(x + 1.5, z) - p.quotaTerreno(x - 1.5, z), p.quotaTerreno(x, z + 1.5) - p.quotaTerreno(x, z - 1.5)) / 3
      if (pende > RIPIDO[cosa] || suolo.uso(x, z) || (cosa !== 'capra' && !suolo.verde(x, z)) || !this.libero(x, z, 3) || p.sullaStrada(x, z, 3) || y < (p.dati.acqua ?? -1e9) + 1) return false
      if (this.pezzi.some((q) => Math.hypot(q.x - x, q.z - z) < spazio)) return false
      const k = 0.9 + this.caso() * 0.18
      this.metti(cosa, x, y - 0.03, z, this.caso() * 6.28, undefined, k).vita = [7, this.caso(), 1, ALTA[cosa]]
      return true
    }
    let mandrie = 0, greggi = 0, capre = 0, soli = 0
    for (let s = 50; s < p.traguardo - 40; s += 30) for (const lato of [-1, 1]) {
      const a = p.a(s), punto = (o: number, avanti = 0) => [a.x - a.tz * (a.w / 2 + o) * lato + a.tx * avanti, a.z + a.tx * (a.w / 2 + o) * lato + a.tz * avanti] as const
      const c = this.caso()
      if (mandrie < 5 * quanti && c < 0.4) {
        let n = 0
        for (let k = 0; k < 9 && n < 6; k++) if (metti('mucca', ...punto(9 + this.caso() * 20, (this.caso() - 0.5) * 26), 3.4)) n++
        if (n) mandrie++
      } else if (greggi < 2 * quanti && c < 0.52) {
        // il gregge sta stretto: da 8 a 18 pecore in una ventina di metri
        let n = 0
        for (let k = 0; k < 40 && n < 8 + 10 * this.caso(); k++) if (metti('pecora', ...punto(8 + this.caso() * 18, (this.caso() - 0.5) * 22), 1.5)) n++
        if (n) greggi++
      } else if (capre < 3 * quanti && c < 0.62) {
        let n = 0
        for (let k = 0; k < 16 && n < 3 + 3 * this.caso(); k++) if (metti('capra', ...punto(10 + this.caso() * 22, (this.caso() - 0.5) * 16), 1.8)) n++
        if (n) capre++
      } else if (soli < 7 * quanti && c < 0.8) for (let k = 0; k < 2; k++) if (metti('capriolo', ...punto(14 + this.caso() * 24, (this.caso() - 0.5) * 8), 2.5)) soli++
    }
  }

  /** Da chiamare quando tutti sono al loro posto. */
  monta(scena: THREE.Scene, u: UniformiEvento, ombre: boolean, suolo: Suolo, montagna: boolean, quanti: number) {
    this.rinforza()
    if (montagna) this.pascoli(suolo, quanti)
    this.passeggiate(Math.round(8 * quanti))
    this.corse(Math.round(5 * quanti))
    this.pescatori(Math.round(4 * quanti), scena)
    if (!this.pezzi.length) return
    this.u = u
    const usate = [...new Set(this.pezzi.flatMap((p) => [p.cosa, ...(p.pioggia ? [p.pioggia] : []), ...(p.neve ? [p.neve] : [])]))], F = this.ambiente.forme
    let nv = 0, ni = 0
    for (const k of usate) { nv += F[k].attributes.position.count; ni += F[k].index!.count }
    // il carattere di ognuno, letto dallo shader con l'indice dell'istanza
    const lato = Math.ceil(Math.sqrt(this.pezzi.length)), dati = new Float32Array(lato * lato * 4)
    this.pezzi.forEach((p, i) => { if (p.vita) dati.set(p.vita, i * 4) })
    const t = this.vita.uDatiG.value
    t.image = { data: dati, width: lato, height: lato }; t.needsUpdate = true; this.vita.uLatoG.value = lato
    const mat = materialeGente(this.ambiente.trama, u, this.vita)
    const b = new THREE.BatchedMesh(this.pezzi.length, nv, ni, mat)
    for (const k of usate) this.forme.set(k, b.addGeometry(F[k]))
    for (const p of this.pezzi) { const i = b.addInstance(this.forme.get(p.cosa)!); b.setMatrixAt(i, p.m); b.setColorAt(i, p.colore as unknown as THREE.Color) }
    b.sortObjects = false
    b.castShadow = ombre; b.receiveShadow = true
    b.name = 'gente'
    scena.add(b)
    this.mesh = b
  }

  /** Pioggia: ombrelli aperti; neve: giacconi. Si cambia la forma delle istanze. */
  private vesti(tempo: 'asciutto' | 'pioggia' | 'neve') {
    this.tempo = tempo
    this.pezzi.forEach((p, i) => {
      if (!p.pioggia && !p.neve) return
      const k = (tempo === 'pioggia' && p.pioggia) || (tempo === 'neve' && p.neve) || p.cosa
      this.mesh!.setGeometryIdAt(i, this.forme.get(k)!)
    })
  }

  /** Ogni fotogramma. (x, z) = la telecamera; `auto` = l'auto del giocatore, `arrivato` = ha passato il traguardo.
   *  Le cose lontane non si disegnano: a 170 m una persona sono due pixel. */
  aggiorna(dt: number, x: number, z: number, auto?: THREE.Vector3, arrivato = false) {
    if (!this.mesh) return
    const v = this.vita
    if (auto) v.uAutoG.value.copy(auto); else v.uAutoG.value.set(x, 0, z)
    this.festa = arrivato ? Math.min(1, this.festa + dt * 0.8) : Math.max(0, this.festa - dt * 0.5)
    v.uFestaG.value = this.festa
    for (const w of this.aSpasso) if (Math.abs(this.pezzi[w.i].x - x) + Math.abs(this.pezzi[w.i].z - z) < 200) this.muovi(w, dt)
    if ((this.attesa -= dt) > 0) return
    this.attesa = 0.3
    const u = this.u!, tempo = u.uNeve.value > 0.5 ? 'neve' : u.uBagnato.value > 0.9 ? 'pioggia' : 'asciutto'
    if (tempo !== this.tempo) this.vesti(tempo)
    // quanta gente c'è vicino (per il brusio), e chi è troppo lontano per disegnarlo
    let vicini = 0
    this.pezzi.forEach((p, i) => {
      const d = Math.hypot(p.x - x, p.z - z)
      if (p.vista < 1e8) this.mesh!.setVisibleAt(i, d < p.vista)
      if (p.vita && p.vita[0] < 5) vicini += 1 / (1 + (d / 14) ** 2)
    })
    const a = this.pista.a(this.pista.traguardo)
    suonoFolla.aggiorna(1 - Math.exp(-vicini / 14), this.festa * Math.exp(-Math.hypot(a.x - x, a.z - z) / 90))
  }
}

/** tutta la forma di un colore, senza coordinate della trama (per unirla alle altre) */
function tinta(g: THREE.BufferGeometry, colore: string) {
  const c = new THREE.Color(colore), n = g.attributes.position.count, C = new Float32Array(n * 3)
  for (let i = 0; i < n; i++) C.set([c.r, c.g, c.b], i * 3)
  g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.deleteAttribute('uv')
  return g
}
