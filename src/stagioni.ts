// La stagione vera, dalla data di oggi (o scelta nelle impostazioni): verde dei prati e dei boschi, alberi in fiore,
// castagni gialli, rami spogli. Cambia solo l'aspetto: la strada tiene uguale tutto l'anno, a quello pensa il meteo.

import { memoria } from './memoria'

export type Stagione = 'primavera' | 'estate' | 'autunno' | 'inverno'
export const STAGIONI: Stagione[] = ['primavera', 'estate', 'autunno', 'inverno']

/** A Lecco: i castagni si accendono in ottobre e sono spogli a dicembre, i prati ripartono a metà marzo. */
export function stagioneDi(d = new Date()): Stagione {
  const g = (d.getMonth() + 1) * 100 + d.getDate()
  return g >= 315 && g < 610 ? 'primavera' : g >= 610 && g < 1005 ? 'estate' : g >= 1005 && g < 1205 ? 'autunno' : 'inverno'
}
export function stagione(): Stagione {
  const s = (new URLSearchParams(location.search).get('stagione') || memoria.leggi('giro.stagione')) as Stagione
  return STAGIONI.includes(s) ? s : stagioneDi()
}

export interface Veste {
  /** colori del terreno e dei monti (terreno, versanti lontani) */
  prato: string; bosco: string
  /** latifoglie: le tinte delle chiome, quante sono spoglie e quante in fiore (0 … 1) */
  chiome: string[]; spoglie: number; fiorite: number
  larici: string[]
  /** erba lungo la strada, le sue tinte, e quanti fiori e foglie secche */
  erba: string[]; fiori: number; secche: number
  /** neve in quota sui monti: da che altezza (metri) */
  neve: number
}
export const VESTI: Record<Stagione, Veste> = {
  primavera: { prato: '#8aa056', bosco: '#5d7f47', chiome: ['#7fa841', '#6b973c', '#96b650', '#5f8c3c'], spoglie: 0, fiorite: 0.16, larici: ['#8fae4c'], erba: ['#7fa845', '#92b552', '#6d983d'], fiori: 0.3, secche: 0, neve: 1900 },
  estate: { prato: '#849858', bosco: '#526d47', chiome: ['#5f8436', '#4d7434', '#7c9440', '#567a35'], spoglie: 0, fiorite: 0, larici: ['#6f9448'], erba: ['#78964a', '#8a9f52', '#647f3e'], fiori: 0.09, secche: 0.04, neve: 9000 },
  autunno: { prato: '#8b9452', bosco: '#86703a', chiome: ['#c88f2e', '#b8692a', '#d2aa3c', '#8d8c3f', '#a2502b', '#c17d2b'], spoglie: 0.1, fiorite: 0, larici: ['#d0a03a', '#c08a30'], erba: ['#94934a', '#a39a55', '#7c8543'], fiori: 0.02, secche: 0.45, neve: 1700 },
  inverno: { prato: '#7d8955', bosco: '#746650', chiome: ['#8f6c46', '#86633f'], spoglie: 0.86, fiorite: 0, larici: ['#8c7a62'], erba: ['#87915a', '#76854c', '#a09a66'], fiori: 0, secche: 0.32, neve: 1150 },
}
