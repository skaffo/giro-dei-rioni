// Immagine di condivisione 1200×630 (public/anteprima-quel-ramo.jpg): uno scatto vero del gioco, Pescarenico al tramonto
// con la vista da dietro, e sopra il logo. Uso: npm run build, npx vite preview --port 5187, poi
// NODE_PATH=$(npm root -g) node scripts/condivisione.cjs   (lo scatto si tiene in fondo.png: cancellalo per rifarlo)
const { chromium } = require('playwright')
const fs = require('fs')
const R = require('path').join(__dirname, '../public/')
;(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
  if (!fs.existsSync('fondo.png')) {
    const p = await b.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 2 })
    await p.addInitScript(() => localStorage.setItem('giro.vista', 'dietro'))
    await p.goto('http://localhost:5187/?tappa=pescarenico&meteo=tramonto&tutorial=0&q=alta')
    await p.waitForFunction(() => document.querySelector('.menu'), null, { timeout: 180000 })
    await p.waitForTimeout(4000)
    await p.evaluate(() => document.querySelector('button.parti')?.click()); await p.keyboard.press('Enter')
    await p.addStyleTag({ content: '#interfaccia { visibility: hidden !important }' })
    await p.waitForFunction(() => ['via', 'corsa'].includes(window.gioco.stato), null, { timeout: 180000, polling: 500 })
    await p.waitForTimeout(2500)
    await p.screenshot({ path: 'fondo.png', timeout: 200000 })
    await p.close()
  }
  const p = await b.newPage({ viewport: { width: 1200, height: 630 } })
  const logo = fs.readFileSync(R + 'logo.svg', 'utf8').replace('<svg ', '<svg width="100%" ').replace(/#0c0d10/g, '#fff')
  const fondo = fs.readFileSync('fondo.png').toString('base64')
  const font = fs.readFileSync(R + 'fonts/barlow-condensed-latin-800-normal.woff2').toString('base64')
  await p.setContent(`<html><head><style>
    @font-face { font-family: B; src: url(data:font/woff2;base64,${font}); font-weight: 800; }
    body { margin: 0; width: 1200px; height: 630px; overflow: hidden; background: #0c0d10 url(data:image/png;base64,${fondo}) center/cover; position: relative; }
    .velo { position: absolute; inset: 0; background: linear-gradient(90deg, rgba(12,13,16,.9) 0%, rgba(12,13,16,.72) 32%, rgba(12,13,16,0) 56%), linear-gradient(0deg, rgba(12,13,16,.55), rgba(12,13,16,0) 30%); }
    .logo { position: absolute; left: 60px; top: 48px; width: 430px; filter: drop-shadow(0 4px 18px rgba(0,0,0,.5)); color: #fff; }
    p { position: absolute; left: 58px; bottom: 48px; margin: 0; width: 600px; color: #fff; font: 800 30px/1.1 B; text-transform: uppercase; letter-spacing: .01em; }
    p span { color: #ff3355; }
  </style></head><body><div class="velo"></div><div class="logo">${logo}</div><p>Corse sulle strade vere di Lecco<br><span>Si gioca nel browser, anche sul telefono</span></p></body></html>`)
  await p.waitForTimeout(500)
  await p.screenshot({ path: R + 'anteprima-quel-ramo.jpg', type: 'jpeg', quality: 86 })
  await b.close()
})()
