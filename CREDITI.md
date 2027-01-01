# Crediti e licenze

**Il Giro dei Rioni di Lecco** — © 2026 Skaffo. Il gioco (codice, disegno, testi, logo) è realizzato da Skaffo.
Le risorse di terzi qui sotto restano dei rispettivi autori, ognuna con la sua licenza.

| Cosa | Fonte | Licenza |
|---|---|---|
| Altezze e usi degli edifici, campanili e case mancanti in OSM (`public/piste/*.json`) | Regione Lombardia, [Database Geo-Topografico](https://www.geoportale.regione.lombardia.it), elaborato con `scripts/topografia.py` | CC-BY 4.0 |
| Detti sui cartelloni (`src/detti.ts`) | tradizione popolare, dalle raccolte di [Lecco Channel](https://www.leccochannel.it/2026/02/11/lecco-in-parole-dialetto-e-detti/) e LeccoToday | tradizione orale |
| Strade ed edifici | © OpenStreetMap contributors, ODbL (letti tramite Overture Maps, rilascio 2026-12-16.0, perché Overpass non era raggiungibile) | ODbL 1.0 |
| Quote delle strade | DEM Terrarium (Mapzen/AWS, da SRTM e altri) fuso con le quote GPS delle foto di [Mapillary](https://www.mapillary.com) | vedi fonti Terrarium / CC BY-SA 4.0 |
| Rilievo (terreno e montagne) | Tessere Terrarium, Mapzen / AWS Open Data (elevation-tiles-prod) | uso libero con attribuzione |
| Montagne (`public/piste/monti-*.webp`, `monti-valsassina-*.webp`) e panorama delle cime (`public/landing/cime.webp`) | rilievo a 10 m [TINITALY 1.1](https://tinitaly.pi.ingv.it) (INGV, Tarquini e altri), elaborato con `scripts/monti-10m.py` e `scripts/panorama-cime.py`; dove non arriva, tessere Terrarium z13 (Mapzen / AWS Open Data). Colori: contiene dati Copernicus Sentinel modificati 2025 | CC BY 4.0 / uso libero con attribuzione |
| Motore 3D | three.js | MIT |
| Meteo «Adesso a Lecco» (`src/meteo-vero.ts`): tempo di adesso e delle prossime ore nel punto di partenza di ogni tappa | [Open-Meteo.com](https://open-meteo.com/) (modelli meteo dei servizi nazionali), richiesto dal browser del giocatore; «Meteo: Open-Meteo.com» nel menu e nei crediti del gioco | CC BY 4.0 |
| Colori del territorio (`public/piste/territorio-*.jpg`) | Copernicus Sentinel-2 L2A, scena S2B_32TNR_20250609 (9 giugno 2025; per l'alta Valsassina, oltre il bordo nord, la stessa ripresa sulla tessera S2B_32TNS_20250609_1), dai COG pubblici di Element 84 / AWS Open Data (`sentinel-cogs`), elaborati con `scripts/territorio-sentinel.py`. **Contiene dati Copernicus Sentinel modificati 2025** | dati Copernicus: uso libero, con questa attribuzione |
| Onde del lago (`public/trame/acqua-normali.jpg`) | `waternormals.jpg` dagli esempi di [three.js](https://github.com/mrdoob/three.js/tree/r170/examples/textures), ridotta a 512 px | MIT |
| Ombreggiatura ambientale | [n8ao](https://github.com/N8python/n8ao) (N8python) | CC0 |
| Effetti di immagine | postprocessing (pmndrs) | Zlib |
| Foto di strada e nomi nel diario (`public/piste/diario.json`) | autori di [Mapillary](https://www.mapillary.com), citati accanto a ogni foto; nomi delle vie © OpenStreetMap contributors | CC BY-SA 4.0 / ODbL 1.0 |
| Arredo delle strade (`public/piste/arredo.json`): lampioni, cartelli, semafori, strisce, insegne… | oggetti riconosciuti da [Mapillary](https://www.mapillary.com) nelle foto dei suoi autori | CC BY-SA 4.0 |
| Facciate vere di dieci pareti in Centro (`public/piste/facciate-centro.jpg`) e colori degli intonaci | ritagliate dalle foto di Mapillary dei loro autori (elenco in `public/piste/facciate.json` e nei crediti del gioco) | CC BY-SA 4.0: l'atlante si ridistribuisce con la stessa licenza |
| Cielo e riflessi (`public/piste/cielo-*.jpg`) | panoramiche a 360° di Mapillary vicino all'arrivo, autore in `public/piste/cielo.json` | CC BY-SA 4.0 |
| Visore delle foto | [MapillaryJS](https://github.com/mapillary/mapillary-js) | MIT |
| Lago e fiume | © OpenStreetMap contributors, tramite Overture Maps | ODbL 1.0 |
| Auto (`public/auto/*.glb`), pubblico, commissari, ambulanza, carro attrezzi, cipressi, pezzi di case e oggetti di strada (`public/ambiente/scena.glb`) | generati con [Meshy](https://www.meshy.ai) dall'autore del gioco, con abbonamento a pagamento, e lavorati con `scripts/auto-leggera.mjs`, `scripts/auto-meshy.mjs` e `scripts/ambiente-meshy.mjs`. Persone inventate. Pattuglia, Renzo, Lucia, Agnese, Griso, Varrone, Gertrude e Tonio partono da modelli forniti dall'autore; marchi, targhe e scritte tolti. ❓ Il modello di Gertrude portava la scritta «HUM3D» (un negozio di modelli 3D) sulle targhe: verificare da che immagine è nato prima di pubblicare | secondo le condizioni d'uso di Meshy per gli abbonati |
| Luoghi simbolo (`public/luoghi/*.glb`): monumento ad Alessandro Manzoni, Castello dell'Innominato, «lucie» | generati con [Meshy](https://www.meshy.ai) e lavorati con `scripts/luoghi-meshy.mjs`; foto di partenza: foto Mapillary di maxxer (2016, CC BY-SA 4.0); castello e lucie disegnati dalla descrizione. Posizioni dalle categorie di Commons e dal DBGT; i ponti Azzone Visconti e Kennedy sono costruiti nel codice (`src/luoghi.ts`), il primo guardando le foto di Wikimedia Commons senza copiarle nel gioco | modelli secondo le condizioni d'uso di Meshy per gli abbonati; le foto CC BY-SA 4.0 |
| Isola Viscontea (`src/isola.ts`) | costruita nel codice sul DBGT di Regione Lombardia (CC BY 4.0), guardando «Isola Viscontea Lecco ponte» di Florixc (CC0) e «Isola viscontea» di Nello Bizzoco (CC BY-SA 4.0) su Wikimedia Commons; nessuna foto è inclusa | del progetto |
| Campanile di San Nicolò (`src/matitone.ts`) | costruito nel codice guardando le foto di Wikimedia Commons, tra cui «Basilica San Nicolo Matitone» di Maurizio Moro5153 (CC BY-SA 4.0); nessuna foto è inclusa | del progetto |
| Paesi attorno alle gare (`public/piste/paesi.bin`, `scripts/paesi.py`) | © OpenStreetMap contributors, tramite Overture Maps; altezze dal Database Geo-Topografico di Regione Lombardia | ODbL 1.0 / CC BY 4.0: il file si ridistribuisce con ODbL |
| Versanti e boschi (`public/piste/monti-*.webp`, `scripts/monti-mappe.py`) | contiene dati Copernicus Sentinel modificati 2025 (Sentinel-2, anche infrarosso); rilievo TINITALY, INGV | licenza Copernicus / CC BY 4.0 |
| Storie dei rioni (`src/rioni.ts`) | riassunte, non copiate, dalle schede dei rioni del Comune di Lecco (scritte con le scuole primarie, 2025), dai cartelli dei rioni, da [leccotourism.it](https://leccotourism.it) e dalla guida «La via del ferro» | testi del progetto, fonti citate |
| Stadio Rigamonti-Ceppi (`src/luoghi.ts`) e manifesti della partita (`src/cartelloni.ts`) | costruiti nel codice: pianta del campo, delle gradinate e della copertura della tribuna da OpenStreetMap (via Overture Maps); altezze delle gradinate e delle torri faro stimate ❓. Manifesti disegnati nel codice: solo il nome del luogo e i colori blu e celeste, nessuno stemma, logo o sponsor | dati © OpenStreetMap, ODbL |
| Carattere: Barlow Condensed (© 2017 The Barlow Project Authors), file `public/fonts/*.woff2` | [Fontsource](https://fontsource.org) / Google Fonts, testo della licenza in `public/fonts/OFL-barlow-condensed.txt` | SIL Open Font License 1.1 |
| Logo e icone (`public/logo.svg`, `public/icona*`, `src/logo.ts`) | disegnati per il gioco con `scripts/logo.mjs`; le lettere partono da Barlow Condensed (OFL) | del progetto |
| Immagini della presentazione (`public/landing/*.webp`) | schermate del gioco: valgono le fonti di questa tabella (mappa © OpenStreetMap contributors, facciate e cielo Mapillary CC BY-SA 4.0) | come le fonti |
| Trame, suoni | disegnati e sintetizzati nel codice del gioco (`src/trame.ts`, `src/audio.ts`, `src/motore.ts`, `src/motore.worklet.js`): nessun campione audio | del progetto |

Ogni nuova risorsa (texture, modello, suono, carattere) va aggiunta qui con la sua licenza prima di usarla.

## Il cielo di notte

- **La luna:** foto «FullMoon2010.jpg» di Gregory H. Revera, [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:FullMoon2010.jpg),
  licenza [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/deed.it); ritagliata sul disco e rimpicciolita (`public/cielo/luna.webp`).
- **Le stelle:** [Yale Bright Star Catalogue](http://tdc-www.harvard.edu/catalogs/bsc5.html), 5ª edizione (D. Hoffleit e W. H. Warren Jr.),
  dominio pubblico, nella versione JSON di [brettonw/YaleBrightStarCatalog](https://github.com/brettonw/YaleBrightStarCatalog) (`public/cielo/stelle.bin`).
