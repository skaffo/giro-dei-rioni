// «Adesso a Lecco»: il tempo vero di adesso, frazione per frazione, da Open-Meteo (gratuito, senza chiave, CC BY 4.0:
// l'attribuzione «Meteo: Open-Meteo.com» sta nel menu e nei crediti). Lecco va dal lago, a 200 m, ai 350 e più di
// Rancio e Laorca (e il rally sale in Valsassina fino ai 900 m di Premana): si chiede il meteo nel punto di partenza di ogni tappa, con la sua quota, così Open-Meteo corregge
// la temperatura con l'altezza e qui si decide se in quel punto piove o nevica (sopra lo zero di poco nevica in alto
// e piove giù). Poi si traduce tutto nelle condizioni del gioco (meteo.ts) più le «sfumature» continue: foschia dalla
// visibilità, pioggia e neve dai mm/h, vento, nuvole, asfalto bagnato se ha piovuto nell'ultima ora.
//
// A Open-Meteo vanno solo coordinate, quota e nomi delle variabili. Le risposte restano 10 minuti in localStorage
// (una per frazione); senza rete, con un errore, dopo 3 s o dentro l'artifact (la CSP blocca le richieste esterne) si
// cade in silenzio su una condizione plausibile per l'ora e il mese veri. Il service worker non tocca questi indirizzi.

import type { Condizione, Sfumature } from './meteo'
import { memoria } from './memoria'

/** Dove parte ogni tappa: nome da mostrare, latitudine, longitudine, quota in metri (da public/piste/*.json:
 *  `origine` è il primo punto del percorso, `percorso[0][1]` la sua quota). */
const POSTI: Record<string, [string, number, number, number]> = {
  acquate: ['Acquate', 45.8571, 9.4072, 241],
  belledo: ['Belledo', 45.8457, 9.4104, 228],
  bonacina: ['Bonacina', 45.8638, 9.4086, 281],
  castello: ['Castello', 45.8572, 9.3931, 215],
  centro: ['Centro', 45.8534, 9.39, 200],
  chiuso: ['Chiuso', 45.8291, 9.417, 211],
  germanedo: ['Germanedo', 45.8558, 9.4115, 247],
  laorca: ['Laorca', 45.8725, 9.4042, 363],
  maggianico: ['Maggianico', 45.8384, 9.4122, 207],
  pescarenico: ['Pescarenico', 45.8437, 9.3988, 201],
  rancio: ['Rancio', 45.8693, 9.3967, 347],
  sangiovanni: ['San Giovanni', 45.8664, 9.4005, 297],
  santostefano: ['Santo Stefano', 45.8588, 9.3912, 225],
  olate: ['Olate', 45.8556, 9.4042, 234],
  malavedo: ['Malavedo', 45.8650, 9.4049, 294],
  caleotto: ['Caleotto', 45.8501, 9.3954, 212],
  // i settori della gara lungo il lago
  'lario-1': ['Vercurago', 45.8118, 9.4288, 288],
  'lario-2': ['Pescarenico', 45.8319, 9.4069, 199],
  'lario-3': ['Lungolago', 45.85, 9.3943, 212],
  'lario-4': ['Abbadia', 45.8953, 9.3419, 210],
  'lario-5': ['Mandello', 45.9105, 9.3262, 213],
  // e quelli della Valsassina, da 480 a 900 m: lì la neve arriva prima
  'valsassina-1': ['Ballabio', 45.8928, 9.424, 657],
  'valsassina-2': ['Pasturo', 45.921, 9.4393, 736],
  'valsassina-3': ['Introbio', 45.946, 9.4474, 614],
  'valsassina-4': ['Primaluna', 45.9733, 9.4514, 576],
  'valsassina-5': ['Taceno', 46.0231, 9.3643, 478],
  'valsassina-6': ['Casargo', 46.0331, 9.3822, 739],
  'valsassina-7': ['Premana', 46.0517, 9.4005, 901],
  // e quelli della salita ai Piani Resinelli
  'resinelli-1': ['Ballabio', 45.8919, 9.4238, 651],
  'resinelli-2': ['Ballabio Superiore', 45.9014, 9.4139, 862],
  'resinelli-3': ['Piani Resinelli', 45.906, 9.3952, 1276],
  // il giro della Manzoniana, tutto in città
  'manzoniana-1': ['Caleotto', 45.8532, 9.3994, 214],
  'manzoniana-2': ['Bione', 45.8395, 9.4007, 200],
  'manzoniana-3': ['Maggianico', 45.8345, 9.4142, 225],
  'manzoniana-4': ['Acquate', 45.8603, 9.4103, 268],
  // il giro del lago di Garlate
  'garlate-1': ['Vercurago', 45.8095, 9.4215, 205],
  'garlate-2': ['Chiuso', 45.828, 9.4165, 215],
  'garlate-3': ['Pescarenico', 45.846, 9.3985, 203],
  'garlate-4': ['Pescate', 45.835, 9.394, 205],
  'garlate-5': ['Garlate', 45.8072, 9.4015, 212],
  // le cinque gare del territorio (22–26)
  'barro-1': ['Lungolago', 45.8535, 9.3899, 201],
  'barro-2': ['Pescate', 45.8261, 9.3925, 250],
  'barro-3': ['Galbiate', 45.8214, 9.3634, 263],
  'morterone-1': ['Ballabio', 45.8925, 9.4243, 652],
  'morterone-2': ['Morterone', 45.8814, 9.437, 832],
  'morterone-3': ['Morterone', 45.8903, 9.4595, 1044],
  'morterone-4': ['Morterone', 45.8891, 9.4757, 1150],
  'onno-1': ['Malgrate', 45.8518, 9.3767, 201],
  'onno-2': ['Parè', 45.8836, 9.3325, 205],
  'onno-3': ['Onno', 45.9067, 9.2986, 202],
  'carenno-1': ['Calolziocorte', 45.8007, 9.4332, 221],
  'carenno-2': ['Carenno', 45.8024, 9.4472, 440],
  'carenno-3': ['Carenno', 45.795, 9.4624, 609],
  'carenno-4': ['Sopracornola', 45.7891, 9.453, 373],
  'annone-1': ['Civate', 45.8313, 9.3517, 228],
  'annone-2': ['Annone', 45.8192, 9.3149, 253],
  'annone-3': ['Oggiono', 45.8, 9.3299, 269],
  'annone-4': ['Sala al Barro', 45.8002, 9.3553, 226],
}

/** Quello che restituisce `meteoVero`: la condizione del gioco, le sfumature e il cambio previsto. */
export interface MeteoVero {
  tappa: string
  /** il nome della frazione, per «Laorca adesso: …» */
  nome: string
  condizione: Condizione
  sfumature: Sfumature
  /** gradi, alla quota della partenza; null nella stima senza rete */
  temperatura: number | null
  /** «neve leggera», «coperto», «sereno»… */
  descrizione: string
  icona: string
  /** il prossimo cambio, se nella prossima ora il tempo cambia davvero (in gara si sfuma lì in 30–60 s) */
  poi: { condizione: Condizione; sfumature: Sfumature; descrizione: string; traMinuti: number } | null
  /** 'open-meteo': dato vero (anche dalla cache di 10 minuti); 'stima': ora e mese veri, senza rete */
  fonte: 'open-meteo' | 'stima'
  /** quando è stato misurato (ms) */
  quando: number
}

const URL_API = 'https://api.open-meteo.com/v1/forecast'
const CORRENTI = 'weather_code,temperature_2m,precipitation,rain,snowfall,cloud_cover,cloud_cover_low,cloud_cover_mid,cloud_cover_high,visibility,wind_speed_10m,wind_direction_10m,is_day,wind_gusts_10m'
const ORARIE = 'weather_code,temperature_2m,precipitation,snowfall,cloud_cover,cloud_cover_low,cloud_cover_mid,cloud_cover_high,visibility,wind_speed_10m,wind_direction_10m'
const DIECI_MINUTI = 10 * 60 * 1000
/** chi chiede il meteo aspetta al più 3 s; la richiesta però continua per conto suo fino a 12 s e riempie la cache
 *  (mentre la città si monta il telefono è occupato e i 3 s possono scadere prima che la risposta sia letta) */
const ATTESA = 3000, ATTESA_RETE = 12000

/** La risposta di Open-Meteo, solo i campi usati. */
interface Risposta {
  utc_offset_seconds: number
  current: { time: string; interval: number; weather_code: number; temperature_2m: number; precipitation: number; rain: number; snowfall: number
    cloud_cover: number; visibility: number; wind_speed_10m: number; wind_direction_10m: number; is_day: number; wind_gusts_10m?: number
    cloud_cover_low?: number; cloud_cover_mid?: number; cloud_cover_high?: number }
  hourly?: { time: string[]; weather_code: number[]; temperature_2m: number[]; precipitation: number[]; snowfall: number[]; cloud_cover: number[]
    cloud_cover_low?: number[]; cloud_cover_mid?: number[]; cloud_cover_high?: number[]
    visibility: number[]; wind_speed_10m: number[]; wind_direction_10m: number[] }
  daily?: { time: string[]; sunrise: string[]; sunset: string[] }
}

/** L'indirizzo della richiesta: solo coordinate, quota e variabili. */
export function indirizzoMeteo(tappa: string) {
  const p = POSTI[tappa] ?? POSTI.centro
  const q = new URLSearchParams({
    latitude: String(p[1]), longitude: String(p[2]), elevation: String(p[3]),
    current: CORRENTI, hourly: ORARIE, past_hours: '2', forecast_hours: '3',
    daily: 'sunrise,sunset', forecast_days: '1', timezone: 'Europe/Rome',
  })
  return `${URL_API}?${q}`
}

/** Le richieste in volo (due chiamate per la stessa frazione ne fanno una) e gli errori recenti, per non riprovare
 *  a ogni cambio di tappa quando la rete non c'è (o la CSP la blocca). */
const inVolo = new Map<string, Promise<Risposta | null>>()
let erroreFinoA = 0

const chiaveCache = (tappa: string) => `giro.meteoVero.${tappa in POSTI ? tappa : 'centro'}`
function dallaCache(tappa: string): Risposta | null {
  try {
    const c = JSON.parse(memoria.leggi(chiaveCache(tappa)) ?? 'null') as { t: number; r: Risposta } | null
    if (c && Date.now() - c.t < DIECI_MINUTI && Date.now() >= c.t && c.r?.current) return c.r
  } catch { /* cache rovinata: si richiede */ }
  return null
}

/** La risposta dalla cache o dalla rete (senza il limite dei 3 s: quello lo mette chi aspetta). */
function chiedi(tappa: string): Promise<Risposta | null> {
  const chiave = chiaveCache(tappa)
  const c = dallaCache(tappa)
  if (c) return Promise.resolve(c)
  if (Date.now() < erroreFinoA || typeof fetch !== 'function') return Promise.resolve(null)
  const già = inVolo.get(chiave)
  if (già) return già
  const p = (async () => {
    const ctrl = typeof AbortController === 'function' ? new AbortController() : null
    const timer = setTimeout(() => ctrl?.abort(), ATTESA_RETE)
    try {
      const risposta = await Promise.race([
        fetch(indirizzoMeteo(tappa), { signal: ctrl?.signal, credentials: 'omit', referrerPolicy: 'no-referrer' }),
        new Promise<never>((_, no) => setTimeout(() => no(new Error('tempo scaduto')), ATTESA_RETE + 50)),
      ])
      if (!risposta.ok) throw new Error(`HTTP ${risposta.status}`)
      const r = (await risposta.json()) as Risposta
      if (!r?.current || typeof r.current.weather_code !== 'number') throw new Error('risposta strana')
      memoria.scrivi(chiave, JSON.stringify({ t: Date.now(), r }))
      return r
    } catch {
      erroreFinoA = Date.now() + 2 * 60 * 1000 // in silenzio: si riprova fra due minuti
      return null
    } finally { clearTimeout(timer); inVolo.delete(chiave) }
  })()
  inVolo.set(chiave, p)
  return p
}

/**
 * Il meteo vero di adesso nel punto di partenza della tappa (`tappaId` come in public/piste/indice.json, anche i
 * settori del rally `lario-1` … `lario-5`). Non fallisce mai e risponde entro 3 s circa: senza rete restituisce la
 * stima per l'ora e il mese veri (`fonte: 'stima'`). Risposte in cache per 10 minuti per frazione.
 */
export async function meteoVero(tappaId: string): Promise<MeteoVero> {
  const r = await Promise.race([chiedi(tappaId), new Promise<null>((ok) => setTimeout(() => ok(null), ATTESA))])
  return daRisposta(tappaId, r)
}

/** Come `meteoVero`, ma aspetta la rete fino in fondo (al più 12 s): per aggiornare il menu se la risposta arriva
 *  dopo i 3 s. `null` se non arriva niente. */
export async function meteoVeroInArrivo(tappaId: string): Promise<MeteoVero | null> {
  const r = await chiedi(tappaId)
  return r ? daRisposta(tappaId, r) : null
}

function daRisposta(tappaId: string, r: Risposta | null): MeteoVero {
  if (!r) return stima(tappaId)
  try { return traduciRisposta(tappaId, nomeFrazione(tappaId), r, Date.now()) } catch { return stima(tappaId) }
}

/** L'ultimo meteo vero già in cache (o la stima), senza aspettare: per il primo disegno del menu. */
export function meteoVeroSubito(tappaId: string): MeteoVero {
  return daRisposta(tappaId, dallaCache(tappaId))
}

/** Il nome della frazione da mostrare («Laorca»). */
export const nomeFrazione = (tappaId: string) => (POSTI[tappaId] ?? POSTI.centro)[0]

// ---------------------------------------------------------------- dalla risposta alle condizioni del gioco
/** Un istante del tempo: i campi di `current` o di una riga oraria. `precipitazione` e `neve` in mm/h e cm/h. */
interface Istante { codice: number; temperatura: number; mmh: number; cmh: number; nuvole: number; visibilita: number; vento: number; ventoDa: number; raffiche?: number
  /** copertura 0 … 1 delle nuvole basse (sotto i 3 km), medie (3–8 km) e alte (sopra gli 8 km), se Open-Meteo le dà */
  strati?: [number, number, number] }

/** Le tre coperture da una risposta (percentuali), o niente se ne manca una. */
const strati = (b?: number, m?: number, a?: number): [number, number, number] | undefined =>
  typeof b === 'number' && typeof m === 'number' && typeof a === 'number' ? [b / 100, m / 100, a / 100] : undefined

/** Da «2026-12-28T16:48» (ora di Roma, con lo scarto della risposta) a millisecondi. */
const istante = (s: string, scarto: number) => Date.parse(`${s}:00Z`) - scarto * 1000

export function traduciRisposta(tappa: string, nome: string, r: Risposta, ora: number): MeteoVero {
  const c = r.current, scarto = r.utc_offset_seconds ?? 3600
  const passo = (c.interval || 900) / 3600
  const adesso: Istante = {
    codice: c.weather_code, temperatura: c.temperature_2m, mmh: (c.precipitation ?? 0) / passo, cmh: (c.snowfall ?? 0) / passo,
    nuvole: (c.cloud_cover ?? 50) / 100, visibilita: c.visibility ?? 20000, vento: c.wind_speed_10m ?? 5, ventoDa: c.wind_direction_10m ?? 0, raffiche: c.wind_gusts_10m,
    strati: strati(c.cloud_cover_low, c.cloud_cover_mid, c.cloud_cover_high),
  }
  // alba e tramonto veri di oggi
  const giorno = r.daily ? { alba: istante(r.daily.sunrise[0], scarto), tramonto: istante(r.daily.sunset[0], scarto) } : solePer(ora)
  // ha piovuto nell'ultima ora? (le righe orarie sono la somma dell'ora che finisce a quell'ora)
  let pioggiaPassata = 0
  const h = r.hourly
  if (h) for (let i = 0; i < h.time.length; i++) {
    const t = istante(h.time[i], scarto)
    if (t <= ora + 30 * 60 * 1000 && t > ora - 75 * 60 * 1000) pioggiaPassata += h.precipitation[i] ?? 0
  }
  const ora1 = tradurre(adesso, ora, giorno, pioggiaPassata)
  // il prossimo cambio: la riga oraria fra 30 e 90 minuti, con la luce di fra tre quarti d'ora
  let poi: MeteoVero['poi'] = null
  if (h) {
    const i = h.time.findIndex((s) => { const t = istante(s, scarto); return t > ora + 20 * 60 * 1000 && t <= ora + 90 * 60 * 1000 })
    if (i >= 0) {
      const dopo: Istante = {
        codice: h.weather_code[i], temperatura: h.temperature_2m[i], mmh: h.precipitation[i] ?? 0, cmh: h.snowfall[i] ?? 0,
        nuvole: (h.cloud_cover[i] ?? 50) / 100, visibilita: h.visibility[i] ?? 20000, vento: h.wind_speed_10m[i] ?? 5, ventoDa: h.wind_direction_10m[i] ?? 0,
        strati: strati(h.cloud_cover_low?.[i], h.cloud_cover_mid?.[i], h.cloud_cover_high?.[i]),
      }
      const quando = Math.min(istante(h.time[i], scarto), ora + 45 * 60 * 1000)
      const d = tradurre(dopo, quando, giorno, pioggiaPassata + dopo.mmh)
      if (cambiaDavvero(ora1, d)) poi = { condizione: d.condizione, sfumature: d.sfumature, descrizione: d.descrizione, traMinuti: Math.round((quando - ora) / 60000) }
    }
  }
  return { tappa, nome, ...ora1, temperatura: Math.round(adesso.temperatura * 10) / 10, poi, fonte: 'open-meteo', quando: ora }
}

/** Un cambio che si vede: un'altra condizione, oppure pioggia o neve che raddoppiano o smettono, nuvole o nebbia molto diverse. */
function cambiaDavvero(a: Tradotto, b: Tradotto) {
  if (a.condizione !== b.condizione) return true
  const x = a.sfumature, y = b.sfumature
  const pa = x.precipitazione ?? 0, pb = y.precipitazione ?? 0
  if ((pa > 0.1 || pb > 0.1) && (Math.max(pa, pb) / Math.max(0.05, Math.min(pa, pb)) > 2.2)) return true
  if (Math.abs((x.nuvole ?? 0.5) - (y.nuvole ?? 0.5)) > 0.4) return true
  const va = x.visibilita ?? 20000, vb = y.visibilita ?? 20000
  return Math.min(va, vb) < 5000 && Math.max(va, vb) / Math.min(va, vb) > 3
}

interface Tradotto { condizione: Condizione; sfumature: Sfumature; descrizione: string; icona: string }

/** Codici WMO: che cosa scendono. */
const tipoCodice = (k: number): 'temporale' | 'neve' | 'pioggia' | 'nebbia' | 'asciutto' =>
  k >= 95 ? 'temporale' : (k >= 71 && k <= 77) || k === 85 || k === 86 ? 'neve' : (k >= 51 && k <= 67) || (k >= 80 && k <= 82) ? 'pioggia' : k === 45 || k === 48 ? 'nebbia' : 'asciutto'

function tradurre(x: Istante, ora: number, giorno: { alba: number; tramonto: number }, pioggiaPassata: number): Tradotto {
  const notte = ora < giorno.alba || ora >= giorno.tramonto + 15 * 60 * 1000 // un quarto d'ora di crepuscolo civile
  const sera = !notte && ora >= giorno.tramonto - 60 * 60 * 1000 // l'ora prima del tramonto vero
  let tipo = tipoCodice(x.codice)
  // piove o nevica? Il codice viene da una cella larga qualche km; la temperatura invece è alla quota della partenza.
  // Sotto 1 °C nevica, sopra 3 °C piove, in mezzo decide quanta parte dell'acqua arriva come neve
  const acquaNeve = x.cmh * 10 / 7 // Open-Meteo: 7 cm di neve ≈ 10 mm d'acqua
  if (tipo === 'pioggia' || tipo === 'neve') {
    const t = x.temperatura
    if (t <= 1) tipo = 'neve'
    else if (t >= 3) tipo = 'pioggia'
    else tipo = acquaNeve > 0.5 * Math.max(x.mmh, 0.01) || (tipo === 'neve' && t < 2) ? 'neve' : 'pioggia'
  }
  if (tipo === 'asciutto' && x.visibilita < 1000) tipo = 'nebbia'
  const mm = Math.max(x.mmh, tipo === 'neve' ? acquaNeve : 0)
  const sf: Sfumature = {
    visibilita: Math.max(50, x.visibilita), vento: x.vento, ventoDa: x.ventoDa, nuvole: Math.max(0, Math.min(1, x.nuvole)),
    raffiche: x.raffiche, ...(x.strati ? { strati: x.strati.map((k) => Math.max(0, Math.min(1, k))) as [number, number, number] } : {}),
  }
  let condizione: Condizione
  let descrizione: string, icona: string
  const forza = (leggera: string, media: string, forte: string) => (mm < 1 ? leggera : mm < 4 ? media : forte)
  if (tipo === 'temporale') {
    condizione = notte ? 'nottePioggia' : 'pioggia'
    sf.precipitazione = Math.max(mm, 2); sf.lampi = x.codice >= 96 ? 5 : 3.5
    descrizione = x.codice >= 96 ? 'temporale con grandine' : 'temporale'; icona = '⛈️'
  } else if (tipo === 'pioggia') {
    condizione = notte ? 'nottePioggia' : 'pioggia'
    sf.precipitazione = Math.max(mm, 0.2); sf.lampi = 0
    const pioviggine = x.codice >= 51 && x.codice <= 57
    descrizione = pioviggine ? (mm < 0.5 ? 'pioviggine' : 'pioviggine fitta') : x.codice >= 80 ? forza('rovesci leggeri', 'rovesci', 'rovesci forti') : forza('pioggia leggera', 'pioggia', 'pioggia forte')
    if (x.codice === 56 || x.codice === 57 || x.codice === 66 || x.codice === 67) descrizione = 'pioggia gelata'
    icona = mm < 1 ? '🌦️' : '🌧️'
  } else if (tipo === 'neve') {
    condizione = notte ? 'notteNeve' : 'neve'
    sf.precipitazione = Math.max(mm, 0.15)
    descrizione = x.codice === 77 ? 'nevischio' : forza('neve leggera', 'neve', 'neve forte'); icona = '🌨️'
  } else if (tipo === 'nebbia') {
    // di notte la nebbia è la notte con la foschia fitta (non c'è una «notte con nebbia» a parte)
    condizione = notte ? 'notte' : 'nebbia'
    sf.visibilita = Math.min(sf.visibilita!, 900); sf.nuvole = 1
    descrizione = x.visibilita < 300 ? 'nebbia fitta' : 'nebbia'; icona = '🌫️'
  } else {
    // asciutto: sereno, nuvoloso o coperto. Il cielo coperto di giorno è il grigio chiaro e uniforme della «nebbia»
    // con la foschia della visibilità vera (lontano si vede); di notte la notte con le nuvole che coprono le stelle
    const coperto = x.codice === 3 || x.nuvole >= 0.8
    if (notte) condizione = 'notte'
    else if (coperto) condizione = 'nebbia'
    else condizione = sera ? 'tramonto' : 'sole'
    descrizione = coperto ? 'coperto' : x.codice === 0 || x.nuvole < 0.2 ? 'sereno' : x.codice === 1 || x.nuvole < 0.45 ? 'poco nuvoloso' : 'nuvoloso'
    icona = coperto ? '☁️' : notte ? (descrizione === 'nuvoloso' ? '☁️' : '🌙') : descrizione === 'sereno' ? '☀️' : descrizione === 'poco nuvoloso' ? '🌤️' : '⛅'
  }
  // asfalto bagnato: se sta piovendo è bagnato; se ha piovuto nell'ultima ora lo è ancora un po'; la nebbia inumidisce
  if (condizione === 'sole' || condizione === 'tramonto' || condizione === 'nebbia' || condizione === 'notte')
    sf.bagnato = Math.max(Math.min(1, pioggiaPassata / 0.6), tipo === 'nebbia' ? 0.35 : 0)
  if (Number.isFinite(x.temperatura)) sf.temperatura = x.temperatura
  return { condizione, sfumature: sf, descrizione, icona }
}

// ---------------------------------------------------------------- senza rete: ora e mese veri
/** Alba e tramonto approssimati a Lecco per la data (formula del NOAA semplificata, ±2 minuti). */
function solePer(t: number) {
  const lat = 45.853 * Math.PI / 180, lon = 9.39
  const d = new Date(t)
  const inizio = Date.UTC(d.getUTCFullYear(), 0, 1)
  const n = Math.floor((t - inizio) / 864e5) + 1
  const γ = 2 * Math.PI / 365 * (n - 1)
  const eqt = 229.18 * (0.000075 + 0.001868 * Math.cos(γ) - 0.032077 * Math.sin(γ) - 0.014615 * Math.cos(2 * γ) - 0.040849 * Math.sin(2 * γ))
  const decl = 0.006918 - 0.399912 * Math.cos(γ) + 0.070257 * Math.sin(γ) - 0.006758 * Math.cos(2 * γ) + 0.000907 * Math.sin(2 * γ) - 0.002697 * Math.cos(3 * γ) + 0.00148 * Math.sin(3 * γ)
  const ha = Math.acos(Math.cos(90.833 * Math.PI / 180) / (Math.cos(lat) * Math.cos(decl)) - Math.tan(lat) * Math.tan(decl)) * 180 / Math.PI
  const mezzanotte = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())
  return { alba: mezzanotte + (720 - 4 * (lon + ha) - eqt) * 60000, tramonto: mezzanotte + (720 - 4 * (lon - ha) - eqt) * 60000 }
}

/** Ora (0–23) e mese (1–12) a Roma. */
function oraRoma(t: number) {
  try {
    const p = new Intl.DateTimeFormat('it-IT', { timeZone: 'Europe/Rome', hour: 'numeric', month: 'numeric', hourCycle: 'h23' }).formatToParts(new Date(t))
    return { ora: Number(p.find((x) => x.type === 'hour')?.value ?? 12), mese: Number(p.find((x) => x.type === 'month')?.value ?? 6) }
  } catch { const d = new Date(t); return { ora: d.getHours(), mese: d.getMonth() + 1 } }
}

/** Una condizione plausibile per l'ora e il mese veri, senza rete: notte dopo il tramonto vero, il tramonto
 *  nell'ora prima, le mattine d'inverno grigie e umide (le nebbie del lago), altrimenti sole. */
export function condizionePlausibile(ora = Date.now()): { condizione: Condizione; sfumature: Sfumature; descrizione: string; icona: string } {
  const g = solePer(ora), { ora: h, mese } = oraRoma(ora)
  const inverno = mese === 11 || mese === 12 || mese === 1 || mese === 2
  if (ora < g.alba || ora >= g.tramonto + 15 * 60000)
    return { condizione: 'notte', sfumature: { nuvole: inverno ? 0.5 : 0.25, vento: 4, visibilita: inverno ? 6000 : 20000 }, descrizione: inverno ? "notte d'inverno" : 'notte', icona: '🌙' }
  if (ora >= g.tramonto - 60 * 60000) return { condizione: 'tramonto', sfumature: { nuvole: 0.35, vento: 5 }, descrizione: 'tramonto', icona: '🌇' }
  if (inverno && h < 11) return { condizione: 'nebbia', sfumature: { visibilita: 2500, nuvole: 1, vento: 2, bagnato: 0.25 }, descrizione: 'mattina grigia', icona: '🌫️' }
  return { condizione: 'sole', sfumature: { nuvole: inverno ? 0.3 : 0.2, vento: 8 }, descrizione: 'sole', icona: '☀️' }
}

function stima(tappa: string): MeteoVero {
  const s = condizionePlausibile()
  return { tappa, nome: nomeFrazione(tappa), ...s, temperatura: null, poi: null, fonte: 'stima', quando: Date.now() }
}

/** Il vento, quando si sente (da 12 km/h): sul lago con i suoi nomi, la Breva che sale da sud nelle ore di sole e il
 *  Tivano che scende da nord la notte e al mattino; in valle e in montagna «vento da nord», «vento forte da ovest». */
const DIREZIONI = ['nord', 'nord-est', 'est', 'sud-est', 'sud', 'sud-ovest', 'ovest', 'nord-ovest']
export function testoVento(tappa: string, kmh: number | undefined, da: number | undefined): string {
  if (kmh === undefined || kmh < 12) return ''
  const v = Math.round(kmh), sulLago = (POSTI[tappa] ?? POSTI.centro)[3] < 320, d = (((da ?? 0) % 360) + 360) % 360
  if (sulLago && kmh < 40) {
    if (d >= 135 && d <= 225) return `Breva ${v} km/h`
    if (d >= 315 || d <= 45) return `Tivano ${v} km/h`
  }
  return `vento${kmh >= 40 ? ' forte' : ''} da ${DIREZIONI[Math.round(d / 45) % 8]} ${v} km/h`
}

/** La scritta del francobollo: «Laorca adesso: 3 °C, neve leggera» (o «Laorca: notte d'inverno» senza rete),
 *  col vento se si sente: «Centro adesso: 14 °C, sereno, Breva 15 km/h». */
export function testoMeteoVero(m: MeteoVero) {
  const t = m.temperatura === null ? '' : `${Math.round(m.temperatura).toString().replace('-', '−')} °C, `
  if (m.fonte === 'stima') return `${m.nome}: ${m.descrizione}`
  const vento = testoVento(m.tappa, m.sfumature.vento, m.sfumature.ventoDa)
  return `${m.nome} adesso: ${t}${m.descrizione}${vento ? ', ' + vento : ''}`
}
