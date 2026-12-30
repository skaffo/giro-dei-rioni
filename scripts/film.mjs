// Il filmato della presentazione: pezzi di corsa di tappe diverse, girati nel gioco vero un fotogramma alla volta (l'orologio lo
// muove lo script, quindi non saltano mai). Fa public/landing/film-largo.mp4, film-alto.mp4 (in verticale), le loro versioni leggere -tel per i telefoni (con ffmpeg) e src/film.json con le scritte.
// uso: npx vite --port 5199, poi  node scripts/film.mjs <cartella con playwright-core, mp4-muxer e sharp> <cartella dei fotogrammi> [provini|gira|monta] [largo|alto]
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { execFileSync } from 'node:child_process'
const [moduli, dove, cosa = 'tutto', solo = ''] = process.argv.slice(2), R = new URL('..', import.meta.url).pathname
const richiedi = createRequire(path.resolve(moduli) + '/x.js'), { chromium } = richiedi('playwright-core')
const FPS = 30, /** com'è girato, com'è montato, bit al secondo */ FORMATI = { largo: [1920, 1080, 1920, 1080, 4_200_000], alto: [720, 1440, 720, 1440, 2_400_000] }
/** tappa (o frazione di una gara lunga), tempo, stagione, la ripresa come in main.ts, le scritte, e con che auto (gli avversari sono della stessa razza) */
const SCENE = [
  ['santostefano', 'sole', 'estate', { vista: 'davanti', da: 0.6, dura: 3, vel: 20, gara: true }, 'Santo Stefano', 'Gara a 8 auto in riva al lago', 'fiumelatte', 'rosso'],
  ['morterone-1', 'sole', 'estate', { vista: 'drone', da: 0.765, dura: 3, vel: 16, gara: false }, 'Ballabio – Morterone', 'A cronometro fra i muri dei tornanti', 'grigna', 'arancio'],
  ['acquate', 'sole', 'primavera', { vista: 'drone', da: 0.5, dura: 3, vel: 20, gara: true }, 'Acquate', 'Gara a 8 auto', 'gerenzone', 'giallo'],
  ['onno-2', 'sole', 'estate', { vista: 'davanti', da: 0.45, dura: 3, vel: 22, gara: true }, 'Malgrate – Oliveto Lario', 'Sotto le rocce, in riva al lago', 'breva', 'bianco'],
  ['laorca', 'nottePioggia', 'estate', { vista: 'davanti', da: 0.3, dura: 3, vel: 20, gara: true }, 'Laorca', 'Gara a 8 auto, sotto il temporale', 'gerenzone', 'bianco'],
  ['pescarenico', 'sole', 'estate', { vista: 'davanti', da: 0.72, dura: 3, vel: 18, gara: true }, 'Pescarenico', 'Tre ruote contro trattore e furgoncini', 'perpetua', 'verde'],
  ['barro-1', 'sole', 'estate', { vista: 'elicottero', da: 0.255, dura: 3, vel: 20, gara: true }, 'Lecco – Valmadrera', 'Sul ponte Azzone Visconti', 'cristoforo', 'rosso'],
  ['valsassina-3', 'neve', 'inverno', { vista: 'basso', da: 0.35, dura: 3, vel: 20, gara: false }, 'Ballabio – Premana', 'A cronometro sotto la neve', 'resegone', 'rosso'],
  ['carenno-1', 'sole', 'autunno', { vista: 'dietro', da: 0.5, dura: 3, vel: 20, gara: false }, 'Val San Martino', 'A cronometro sopra l’Adda', 'attilio', 'verde'],
  ['sangiovanni', 'notte', 'estate', { vista: 'davanti', da: 0.4, dura: 3, vel: 20, gara: true }, 'San Giovanni', 'Gara a 8 auto, di notte', 'adda', 'viola'],
  ['garlate-1', 'tramonto', 'estate', { vista: 'drone', da: 0.28, dura: 3, vel: 20, gara: true }, 'Lago di Garlate', 'Il giro del lago al tramonto', 'breva', 'arancio'],
  ['resinelli-2', 'sole', 'autunno', { vista: 'dietro', da: 0.35, dura: 3, vel: 21, gara: false }, 'Ballabio – Piani Resinelli', 'A cronometro sui tornanti', 'nibbio', 'bianco'],
  ['annone-1', 'sole', 'primavera', { vista: 'drone', da: 0.55, dura: 3, vel: 22, gara: true }, 'Lago di Annone', 'Gara a 8 auto attorno al lago', 'menaggino', 'giallo'],
  ['manzoniana-2', 'nebbia', 'autunno', { vista: 'davanti', da: 0.5, dura: 3, vel: 19, gara: true }, 'La Manzoniana', 'Auto d’epoca nella nebbia', 'rodrigo', 'rosso'],
  ['centro', 'sole', 'estate', { vista: 'lecco', da: 0.3, dura: 3, vel: 0, gara: false }, 'Lecco', 'Il Matitone di San Nicolò e il lago', 'gerenzone', 'rosso'],
]
/** da dove si gira: meglio una copia compilata (npx vite build --outDir ... e vite preview), perché modificando i file il server di sviluppo ricarica la pagina a metà ripresa */
const SITO = process.env.SITO || 'http://localhost:5199'
/** si disegna più grande e si rimpicciolisce nel montaggio: i bordi escono puliti */
const FITTO = 1.5
const apri = () => chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] })

async function gira(b, f, i) {
  const [w, h] = FORMATI[f], [tappa, meteo, stagione, ripresa, , , forma, colore] = SCENE[i], cartella = path.join(dove, `${f}-${i}`)
  if (cosa !== 'provini') fs.mkdirSync(cartella, { recursive: true })
  if (cosa !== 'provini' && fs.readdirSync(cartella).length === ripresa.dura * FPS) return // già girata: per rifarla si toglie la sua cartella
  const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: FITTO }), p = await c.newPage()
  p.on('pageerror', (e) => console.log(tappa, 'ERRORE', e.message))
  const prima = tappa.replace(/-\d+$/, '-1')
  if (prima !== tappa) await p.route(`**/piste/${prima}.json`, (r) => r.fulfill({ path: `${R}public/piste/${tappa}.json`, contentType: 'application/json' }))
  await p.addInitScript(([f, c]) => { localStorage['giro.carriera'] = 'no'; localStorage['giro.forma'] = f; localStorage['giro.colore'] = c }, [forma, colore])
  await p.goto(`${SITO}/?q=alta&intro=no&tappa=${tappa}&meteo=${meteo}&stagione=${stagione}`)
  await p.waitForFunction(() => window.gioco?.pista && !gioco.caricando && !gioco.scaldando && document.querySelector('.parti'), null, { timeout: 90000 })
  await p.waitForTimeout(6000) // le auto degli avversari e le trame grandi arrivano dopo
  await p.evaluate(({ r, fitto }) => {
    const g = gioco; g.renderer.setAnimationLoop(null)
    let ora = performance.now(); performance.now = () => ora
    g.riprese = [{ ...r, dura: r.dura + 3 }, { ...r, dura: 1e6 }] /* più lunga di quanto si gira: così l'ultimo fotogramma non salta alla seguente */; g.inVolo = { has: () => true }; g.volo = 0; g.voloAuto = 1e9; g.voloRipresa = -1; g.ultimoT = ora
    g.posaCamera = function (dt) { this.scena.cartelli.vista(false); this.cameraVolo(dt) }
    g.fluidità.campiona = () => 0
    g.renderer.setPixelRatio(fitto); g.dimensioni()
    window.__f = () => { ora += 1000 / 30; g.fotogramma(); return g.renderer.domElement.toDataURL('image/jpeg', 0.94) }
    for (let i = 0; i < 20; i++) window.__f() // si scaldano ombre, pioggia, neve
    g.volo = 0; g.voloRipresa = -1
    for (let i = 0; i < 24; i++) window.__f() // la telecamera si mette al suo posto
  }, { r: ripresa, fitto: FITTO })
  if (cosa === 'provini') { // due fotogrammi per scena, per scegliere inquadrature e posti prima di girare davvero
    for (const q of [0.3, 0.8]) fs.writeFileSync(path.join(dove, `provino-${f}-${i}-${q * 10}.jpg`), Buffer.from((await p.evaluate((v) => { gioco.volo = v; for (let k = 0; k < 14; k++) window.__f(); return window.__f() }, q * ripresa.dura)).split(',')[1], 'base64'))
    return c.close()
  }
  for (let n = 0; n < ripresa.dura * FPS; n++) fs.writeFileSync(path.join(cartella, `${String(n).padStart(4, '0')}.jpg`), Buffer.from((await p.evaluate(() => window.__f())).split(',')[1], 'base64'))
  await c.close(); console.log(f, tappa, 'girata', new Date().toLocaleTimeString())
}

async function monta(b, f) {
  const [, , w, h, scelti] = FORMATI[f], bit = Number(process.env.BIT) || scelti, p = await b.newPage(), file = []
  SCENE.forEach((s, i) => { for (let n = 0; n < s[3].dura * FPS; n++) file.push(path.join(dove, `${f}-${i}`, `${String(n).padStart(4, '0')}.jpg`)) })
  await p.goto(`${SITO}/manifest.webmanifest`)
  await p.route('**/fotogramma/*', (r) => r.fulfill({ path: file[Number(r.request().url().split('/').pop())], contentType: 'image/jpeg' }))
  await p.addScriptTag({ content: fs.readFileSync(path.join(moduli, 'node_modules/mp4-muxer/build/mp4-muxer.js'), 'utf8') })
  const dati = await p.evaluate(async ({ w, h, bit, quanti, FPS, scena }) => {
    const M = window.Mp4Muxer, m = new M.Muxer({ target: new M.ArrayBufferTarget(), video: { codec: 'avc', width: w, height: h }, fastStart: 'in-memory' })
    let guaio = null
    const e = new VideoEncoder({ output: (c, d) => m.addVideoChunk(c, d), error: (x) => { guaio = x } })
    e.configure({ codec: 'avc1.640028', width: w, height: h, bitrate: bit, framerate: FPS, bitrateMode: 'variable', latencyMode: 'quality' })
    for (let i = 0; i < quanti; i++) {
      const img = await createImageBitmap(await (await fetch(`/fotogramma/${i}`)).blob(), { resizeWidth: w, resizeHeight: h, resizeQuality: 'high' }), v = new VideoFrame(img, { timestamp: Math.round((i * 1e6) / FPS), duration: Math.round(1e6 / FPS) })
      e.encode(v, { keyFrame: i % scena === 0 }); v.close(); img.close()
      if (guaio) throw guaio
      while (e.encodeQueueSize > 8) await new Promise((f) => setTimeout(f, 2))
    }
    await e.flush(); m.finalize()
    const u = new Uint8Array(m.target.buffer); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s)
  }, { w, h, bit, quanti: file.length, FPS, scena: SCENE[0][3].dura * FPS })
  const o = process.env.BIT ? path.join(dove, `prova-${f}-${bit}.mp4`) : `${R}public/landing/film-${f}.mp4`; fs.writeFileSync(o, Buffer.from(dati, 'base64')); console.log(o, (fs.statSync(o).size / 1e6).toFixed(1), 'MB'); await p.close()
  // la versione leggera per i telefoni (landing.ts la usa lì): stessa immagine, metà dei dati. Serve ffmpeg; senza, resta la grande
  if (!process.env.BIT) {
    const tel = o.replace(/\.mp4$/, '-tel.mp4'), lato = f === 'alto' ? '540:1080' : '1280:720', tetto = f === 'alto' ? '1300k' : '1500k'
    try { execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', o, '-vf', `scale=${lato}`, '-c:v', 'libx264', '-profile:v', 'high', '-preset', 'slow', '-crf', '27', '-maxrate', tetto, '-bufsize', String(parseInt(tetto) * 2) + 'k', '-pix_fmt', 'yuv420p', '-an', '-movflags', '+faststart', tel]); console.log(tel, (fs.statSync(tel).size / 1e6).toFixed(1), 'MB') } catch { console.warn('ffmpeg non c\'è: niente', tel) }
  }
}

const b = await apri(), formati = Object.keys(FORMATI).filter((f) => !solo || f === solo)
if (cosa !== 'monta') { const fila = formati.flatMap((f) => SCENE.map((_, i) => [f, i])); await Promise.all([0, 1, 2].map(async () => { for (let x; (x = fila.shift());) await gira(b, ...x) })) }
if (process.env.BIT && cosa !== 'provini') await Promise.all(formati.map((f) => monta(b, f)))
else if (cosa !== 'gira' && cosa !== 'provini') {
  await Promise.all(formati.map((f) => monta(b, f)))
  // la foto di copertina è il primo fotogramma: quando il filmato parte non si vede lo stacco
  const sharp = richiedi('sharp')
  for (const f of formati) await sharp(path.join(dove, `${f}-0`, '0000.jpg')).webp({ quality: 80 }).toFile(`${R}public/landing/copertina${f === 'alto' ? '-alta' : ''}.webp`)
  let t = 0; fs.writeFileSync(`${R}src/film.json`, JSON.stringify(SCENE.map((s) => { const v = [t, s[4], s[5]]; t += s[3].dura; return v })) + '\n')
}
await b.close()
