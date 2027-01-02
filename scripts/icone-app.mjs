// Le icone del gioco installato (public/icone/ e public/icona-180.png), dal marchio di public/icona.svg.
//   node scripts/icone-app.mjs          (serve playwright, già nel container)
// «any»: il quadrato rosso pieno fino ai bordi, come un'app vera (gli angoli li arrotonda il sistema).
// «maskable»: lo stesso con più fondo attorno, così nel cerchio o nel quadrato arrotondato di Android il campanile e la
// strada restano dentro la zona sicura.
import fs from 'node:fs'
import { createRequire } from 'node:module'
const { chromium } = createRequire(import.meta.url)('playwright')
const P = new URL('../public/', import.meta.url).pathname, OTT = 'M14 2H62V50L50 62H2V14Z'
const svg = fs.readFileSync(P + 'icona.svg', 'utf8').replaceAll(OTT, 'M2 2H62V62H2Z')
const piena = svg.replace('viewBox="0 0 64 64"', 'viewBox="2 2 60 60"')
const maschera = svg.replace('viewBox="0 0 64 64"', 'viewBox="-6 -6 76 76"').replace('<clipPath id="t">', '<rect x="-6" y="-6" width="76" height="76" fill="#e6002e"/><clipPath id="t">')
const b = await chromium.launch(), p = await b.newPage()
for (const [s, out, n] of [[piena, 'icone/icona-192', 192], [piena, 'icone/icona-512', 512], [piena, 'icona-180', 180], [maschera, 'icone/icona-maskable-192', 192], [maschera, 'icone/icona-maskable-512', 512]]) {
  await p.setViewportSize({ width: n, height: n })
  await p.setContent(`<body style="margin:0;background:#e6002e"><img src="data:image/svg+xml;base64,${Buffer.from(s).toString('base64')}" style="width:${n}px;height:${n}px;display:block">`)
  await p.waitForTimeout(150); await p.screenshot({ path: `${P}${out}.png` })
}
await b.close()
