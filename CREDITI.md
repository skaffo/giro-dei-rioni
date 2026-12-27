# Crediti e licenze

| Cosa | Fonte | Licenza |
|---|---|---|
| Strade ed edifici | © OpenStreetMap contributors, ODbL (letti tramite Overture Maps, rilascio 2026-12-16.0, perché Overpass non era raggiungibile) | ODbL 1.0 |
| Quote delle strade | DEM Terrarium (Mapzen/AWS, da SRTM e altri) fuso con le quote GPS delle foto di [Mapillary](https://www.mapillary.com) | vedi fonti Terrarium / CC BY-SA 4.0 |
| Rilievo (terreno e montagne) | Tessere Terrarium, Mapzen / AWS Open Data (elevation-tiles-prod) | uso libero con attribuzione |
| Motore 3D | three.js | MIT |
| Colori del territorio (`public/piste/territorio-*.jpg`) | Copernicus Sentinel-2 L2A, scena S2B_32TNR_20250609 (9 giugno 2025), dai COG pubblici di Element 84 / AWS Open Data (`sentinel-cogs`), elaborati con `scripts/territorio-sentinel.py`. **Contiene dati Copernicus Sentinel modificati 2025** | dati Copernicus: uso libero, con questa attribuzione |
| Onde del lago (`public/trame/acqua-normali.jpg`) | `waternormals.jpg` dagli esempi di [three.js](https://github.com/mrdoob/three.js/tree/r170/examples/textures), ridotta a 512 px | MIT |
| Ombreggiatura ambientale | [n8ao](https://github.com/N8python/n8ao) (N8python) | CC0 |
| Effetti di immagine | postprocessing (pmndrs) | Zlib |
| Foto di strada e nomi nel diario (`public/piste/diario.json`) | autori di [Mapillary](https://www.mapillary.com), citati accanto a ogni foto; nomi delle vie © OpenStreetMap contributors | CC BY-SA 4.0 / ODbL 1.0 |
| Arredo delle strade (`public/piste/arredo.json`): lampioni, cartelli, semafori, strisce, insegne… | oggetti riconosciuti da [Mapillary](https://www.mapillary.com) nelle foto dei suoi autori | CC BY-SA 4.0 |
| Facciate vere delle case (`public/piste/facciate-*.jpg`) | ritagliate dalle foto di Mapillary dei loro autori (elenco in `public/piste/facciate.json` e nei crediti del gioco) | CC BY-SA 4.0: l'atlante si ridistribuisce con la stessa licenza |
| Cielo e riflessi (`public/piste/cielo-*.jpg`) | panoramiche a 360° di Mapillary vicino all'arrivo, autore in `public/piste/cielo.json` | CC BY-SA 4.0 |
| Visore delle foto | [MapillaryJS](https://github.com/mapillary/mapillary-js) | MIT |
| Lago e fiume | © OpenStreetMap contributors, tramite Overture Maps | ODbL 1.0 |
| Auto (Pulcina, Berlinetta, Giardinetta, Spiderina, Furgoncino, Montanara) e le loro trame (legno, tela, polvere) | disegnate nel codice del gioco (`src/auto.ts`): forme d'epoca inventate da tratti di categoria, senza marchi, nomi commerciali né copie di modelli veri | del progetto |
| Caratteri del menu: Alfa Slab One (© 2016 The Alfa Slab One Project Authors) e Yesteryear (© 2011 Astigmatic), file `public/fonts/*.woff2`, presi dai pacchetti npm `@fontsource/alfa-slab-one` e `@fontsource/yesteryear` | [Fontsource](https://fontsource.org) / Google Fonts, testo della licenza in `public/fonts/OFL-*.txt` | SIL Open Font License 1.1 |
| Trame, suoni | disegnati e sintetizzati nel codice del gioco (`src/trame.ts`, `src/audio.ts`, `src/motore.ts`, `src/motore.worklet.js`): nessun campione audio | del progetto |

Ogni nuova risorsa (texture, modello, suono, carattere) va aggiunta qui con la sua licenza prima di usarla.
