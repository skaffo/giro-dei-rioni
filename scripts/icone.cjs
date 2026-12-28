// Icone del gioco installabile da public/icona.svg (il marchio): 192, 512, maskable 512 (marchio piccolo su fondo scuro,
// dentro la zona sicura) e i png per favicon.ico. Uso: NODE_PATH=$(npm root -g) node scripts/icone.cjs, poi
// python3 -c "from PIL import Image; Image.open('fav-48.png').save('public/favicon.ico', sizes=[(16,16),(32,32),(48,48)])"
const { chromium } = require('playwright')
const fs = require('fs')
const R = require('path').join(__dirname, '../public/')
const svg = fs.readFileSync(R + 'icona.svg', 'utf8')
;(async () => {
  const b = await chromium.launch()
  const p = await b.newPage()
  const fai = async (lato, file, sfondo, scala) => {
    await p.setViewportSize({ width: lato, height: lato })
    await p.setContent(`<html><body style="margin:0;width:${lato}px;height:${lato}px;display:grid;place-items:center;background:${sfondo}">
      <div style="width:${lato * scala}px;height:${lato * scala}px">${svg.replace('<svg ', '<svg width="100%" height="100%" ')}</div></body></html>`)
    await p.screenshot({ path: file, omitBackground: sfondo === 'transparent' })
  }
  await fai(192, R + 'icone/icona-192.png', 'transparent', 1)
  await fai(512, R + 'icone/icona-512.png', 'transparent', 1)
  await fai(512, R + 'icone/icona-maskable-512.png', '#0c0d10', 0.56)
  for (const n of [16, 32, 48]) await fai(n, `fav-${n}.png`, 'transparent', 1)
  await b.close()
})()
