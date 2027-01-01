// Le stelle vere per il cielo di notte (src/stelle.ts): dallo Yale Bright Star Catalogue (5ª ed., dominio pubblico,
// nella versione JSON di github.com/brettonw/YaleBrightStarCatalog, bsc5-short.json) tutte quelle fino alla magnitudine 6,
// il limite dell'occhio nudo sotto un cielo buio. Per ognuna: ascensione retta e declinazione (J2000), magnitudine V,
// temperatura di colore. Quattro interi a 16 bit per stella in public/cielo/stelle.bin.
//   node scripts/stelle.mjs <bsc5-short.json>
import { readFileSync, writeFileSync } from 'node:fs'

const dati = JSON.parse(readFileSync(process.argv[2], 'utf8'))
const ar = (s) => { const m = s.match(/(\d+)h\s*(\d+)m\s*([\d.]+)s/); return m ? ((+m[1] + +m[2] / 60 + +m[3] / 3600) * 15) : NaN }
const dec = (s) => { const m = s.match(/([+-])(\d+)°\s*(\d+)′\s*([\d.]+)″/); return m ? (m[1] === '-' ? -1 : 1) * (+m[2] + +m[3] / 60 + +m[4] / 3600) : NaN }
const stelle = dati.map((d) => [ar(d.RA), dec(d.Dec), parseFloat(d.V), parseFloat(d.K) || 6000]).filter(([a, d, v]) => isFinite(a) && isFinite(d) && isFinite(v) && v <= 6)
stelle.sort((a, b) => a[2] - b[2]) // le più luminose prima
const out = new Uint16Array(stelle.length * 4)
stelle.forEach(([a, d, v, k], i) => out.set([Math.round(a / 360 * 65535), Math.round((d + 90) / 180 * 65535), Math.round((v + 2) * 1000), Math.min(65535, Math.round(k))], i * 4))
writeFileSync('public/cielo/stelle.bin', Buffer.from(out.buffer))
console.log(stelle.length, 'stelle; la più luminosa', stelle[0])
