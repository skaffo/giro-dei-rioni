// La luna vera sopra Lecco: dov'è nel cielo in questo momento e quanta se ne vede illuminata. Formule semplici (errore
// sotto il grado, che a occhio non si vede): la longitudine e la latitudine della luna sull'eclittica, il sole per la fase,
// l'ora siderale per passare al cielo di qui. Nel gioco x va a est, z a sud, y in alto.

import * as THREE from 'three'

const LAT = THREE.MathUtils.degToRad(45.853), LON = 9.393, EPS = THREE.MathUtils.degToRad(23.439)
const rad = THREE.MathUtils.degToRad

/** Dal cielo (ascensione retta e declinazione, in radianti) alla direzione nel gioco, all'ora siderale `lst` (gradi). */
function inCielo(ar: number, dec: number, lst: number, v: THREE.Vector3) {
  const H = rad(lst) - ar
  const alt = Math.asin(Math.sin(LAT) * Math.sin(dec) + Math.cos(LAT) * Math.cos(dec) * Math.cos(H))
  // azimut da nord verso est
  const az = Math.atan2(-Math.cos(dec) * Math.sin(H), Math.sin(dec) * Math.cos(LAT) - Math.cos(dec) * Math.sin(LAT) * Math.cos(H))
  return v.set(Math.cos(alt) * Math.sin(az), Math.sin(alt), -Math.cos(alt) * Math.cos(az))
}
/** dall'eclittica (longitudine e latitudine, radianti) ad ascensione retta e declinazione */
function equatoriali(l: number, b: number): [number, number] {
  const x = Math.cos(b) * Math.cos(l), y = Math.cos(b) * Math.sin(l) * Math.cos(EPS) - Math.sin(b) * Math.sin(EPS), z = Math.cos(b) * Math.sin(l) * Math.sin(EPS) + Math.sin(b) * Math.cos(EPS)
  return [Math.atan2(y, x), Math.asin(z)]
}

/** Per la scia sul lago (lago.ts): dove sta la luna e quanto si vede (meteo.ts: notte serena, fase, sopra l'orizzonte). */
export const uLunaLago = { uDirL: { value: new THREE.Vector3(0, 1, 0) }, uForzaL: { value: 0 } }

export interface Luna {
  /** dove si vede la luna (lunga 1; y < 0 = sotto l'orizzonte) */
  dir: THREE.Vector3
  /** dove sta il sole in quell'istante: la parte della luna girata verso di lui è quella illuminata */
  sole: THREE.Vector3
  /** 0 luna nuova … 1 luna piena: quanto del disco è illuminato */
  piena: number
}

/** L'istante che vale per il cielo: adesso, o in sviluppo `?luna=…` */
export function istanteCielo(t = Date.now()) {
  const q = (import.meta as { env?: { DEV?: boolean } }).env?.DEV && typeof location !== 'undefined' ? new URLSearchParams(location.search).get('luna') : null
  return q && !isNaN(Date.parse(q)) ? Date.parse(q) : t
}

/** Dalle coordinate equatoriali (x verso l'equinozio, z verso il polo nord celeste) al cielo del gioco in quell'istante:
 *  prima la rotazione della Terra (l'ora siderale), poi l'inclinazione della latitudine di Lecco. */
export function cieloDi(t = istanteCielo(), m = new THREE.Matrix4()) {
  const d = t / 86400000 + 2440587.5 - 2451545.0, θ = rad(280.46061837 + 360.98564736629 * d + LON)
  const Q = [0, Math.cos(LAT), Math.sin(LAT)], E = [1, 0, 0], P = [0, Math.sin(LAT), -Math.cos(LAT)]
  const base = new THREE.Matrix4().set(Q[0], E[0], P[0], 0, Q[1], E[1], P[1], 0, Q[2], E[2], P[2], 0, 0, 0, 0, 1)
  return m.multiplyMatrices(base, new THREE.Matrix4().makeRotationZ(-θ))
}

/** La luna in quell'istante (in sviluppo `?luna=2027-01-03T22:00` per provarne un'altra). */
export function lunaDi(t = istanteCielo()): Luna {
  const d = t / 86400000 + 2440587.5 - 2451545.0 // giorni da J2000
  // la luna
  const L = rad(218.316 + 13.176396 * d), M = rad(134.963 + 13.064993 * d), F = rad(93.272 + 13.22935 * d)
  const lL = L + rad(6.289) * Math.sin(M), bL = rad(5.128) * Math.sin(F)
  // il sole
  const g = rad(357.529 + 0.98560028 * d), lS = rad(280.459 + 0.98564736 * d) + rad(1.915) * Math.sin(g) + rad(0.02) * Math.sin(2 * g)
  const lst = 280.46061837 + 360.98564736629 * d + LON
  const [arL, decL] = equatoriali(lL, bL), [arS, decS] = equatoriali(lS, 0)
  const dir = inCielo(arL, decL, lst, new THREE.Vector3()), sole = inCielo(arS, decS, lst, new THREE.Vector3())
  // la fase dall'angolo luna-sole visto da qui
  const piena = (1 - dir.dot(sole)) / 2
  return { dir, sole, piena }
}

/** Dove sta il sole sopra Lecco in quell'istante (direzione nel gioco). */
export const soleDi = (t = istanteCielo()) => lunaDi(t).sole

/** Il sole di una condizione, vero: «giorno» = adesso, se è alto almeno 12°; se no il mezzogiorno di oggi (il più alto
 *  che arriva oggi). «tramonto» = adesso, se sta scendendo fra 0,5° e 12°; se no stasera, quando è a 7° sull'orizzonte. */
export function soleDelGiorno(quando: 'giorno' | 'tramonto', t = istanteCielo()): THREE.Vector3 {
  const s = soleDi(t), sin = (g: number) => Math.sin(rad(g))
  if (quando === 'giorno' && s.y >= sin(12)) return s
  if (quando === 'tramonto' && s.y >= sin(0.5) && s.y <= sin(12) && soleDi(t + 600000).y < s.y) return s
  // il giorno di Lecco (ora solare: UTC + 1) a passi di 5 minuti
  const mezzanotte = Math.floor((t + 3600000) / 86400000) * 86400000 - 3600000
  let alto = mezzanotte, yMax = -2
  for (let k = 0; k < 288; k++) { const y = soleDi(mezzanotte + k * 300000).y; if (y > yMax) { yMax = y; alto = mezzanotte + k * 300000 } }
  if (quando === 'giorno') return soleDi(alto)
  let prima = alto
  for (let k = 1; k < 180; k++) { const q = alto + k * 300000; if (soleDi(q).y < sin(7)) return soleDi(prima); prima = q }
  return soleDi(alto)
}
