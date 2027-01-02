<img src="public/logo.svg" alt="Quel Ramo" width="260">

# Quel Ramo: progetto del gioco

*Corse sulle strade vere di Lecco.*

Documento di lavoro per un gioco di corsa **a tappe** in 3D, nel browser, sulle **strade vere dei rioni di Lecco**,
con le cose più belle di ogni rione lungo il percorso. L'obiettivo: un gioco più bello e più "vero"
del Crapun 3D, con guida credibile, auto moderne inventate e luoghi riconoscibili.

> Stato: **prototipo giocabile** nel browser, su computer e telefono. © 2026 **Skaffo**.
> Le scelte segnate con ❓ sono da decidere.

## Cosa c'è nel gioco

Un campionato solo di ventisei gare nello stesso elenco e con un solo pulsante «Corri».

| | Rioni (1–16) | Extra, le più lunghe (17–26) |
|---|---|---|
| Dove | un rione per gara, 1,4–2,9 km | Somasca – Maggiana, 16,7 km in cinque settori; Ballabio – Premana, 23,6 km in sette; Ballabio – Piani Resinelli, 8,4 km in tre; La Manzoniana, 12 km in quattro, tutta in città; Giro del lago di Garlate, 16,8 km in cinque; Lecco – Valmadrera per Galbiate, 11,2 km in tre; Ballabio – Morterone, 15,3 km in quattro; Malgrate – Oliveto Lario, 9,9 km in tre; Val San Martino, 14,5 km in quattro; Giro del lago di Annone, 13,7 km in quattro |
| Come si corre | **gara** con 7 piloti del computer (8 auto in griglia, tutte di modello diverso) o **cronometro** contro il proprio fantasma | **gara** con i 7 piloti, che corrono anche nei settori che non si vedono, o **cronometro** da soli con la loro classifica |
| Prima del via | **qualifica** di circa 700 m che decide la griglia (si salta, si ripete o si spegne dal menu) | partenza da fermo |
| In più | porte dei luoghi, cartoline, diario di viaggio con le foto delle strade | note del navigatore, intertempi, gara che si riprende dal settore raggiunto |

- **53 auto** inventate, ognuna con guida e motore suoi, 24 colori (sedici nel menu, tutti in officina): dalle auto da rally alle italiane di ogni epoca, dalle monoposto ai prototipi da pista, fino al trattore, alla tre ruote e al furgoncino dei gelati
- **Le cinque ammiraglie** (Cardinal Federigo, Cornizzolo, Gervaso, Due Mani, Azzone): ammiraglia, fuoristrada, suv familiare, coupé e navetta di lusso nello spirito delle grandi tedesche, ma disegnate da zero: nessun marchio, nessuna calandra vera. Pesanti e spinte; si vincono con le coppe del Lario, della Valsassina, della Brianza e dell’Adda e con 25 gare diverse.
  (Innominato, Don Rodrigo, Fra Cristoforo).
- **Griglia della stessa razza** (`CLASSI` in `src/auto-dati.ts`, `schiera` in `src/pilota.ts`): chi sceglie la monoposto trova prototipi e barchette, chi sceglie la tre ruote trova il trattore e i furgoncini. Mai due auto uguali.
- **Il podio** (`src/podio.ts`): a fine gara, coppa o gara lunga i primi tre a figura intera, con il loro volto. Ognuno sale quando taglia davvero il traguardo.
- **Le storie dei rioni** (`src/rioni.ts`): soprannome degli abitanti in dialetto, storia e luoghi. Si leggono mentre si carica, dal menu («Il rione dei…»), passando dai luoghi, all'arrivo e sul primo cartellone. Fonti in cima al file; dove le fonti non vanno d'accordo il gioco tace.
- **Montagne, boschi e paesi veri** attorno alla gara: versanti dipinti da NDVI, infrarosso e pendenza (`src/monti.ts`, mappe di `scripts/monti-mappe.py`; oltre i 34 km dei monti fini il rilievo largo di `scripts/monti-largo.py`, 80 km dalla Brianza alla Valtellina, con le quote Terrarium e i colori Sentinel-2), chiome una per una dove dal satellite c'è bosco (`src/foresta.ts`), 202 000 edifici veri dei paesi attorno, su 62 km da Montevecchia e Merate a Colico e all'imbocco della Valtellina, anche al di là del lago (`src/paesi.ts`, `public/piste/paesi.bin` da `scripts/paesi.py`, allargato con Overture Maps da `scripts/paesi-allarga.py`). Oltre un chilometro e mezzo se ne tiene una parte, sempre la stessa, che si dirada con la distanza: i paesi lontani restano gruppi di case e il conto sul telefono non cresce.
- **Il campanile di San Nicolò** è costruito nel codice, a misura (`src/matitone.ts`).
- **Campane** (`src/folla-audio.ts`, `main.ts`): i campanili della tappa seguono l'orologio di Lecco. Ai quarti suona il din-don sulle due campane piccole, all'ora i rintocchi sulla campana grande, ribattuti dopo qualche secondo come si usa qui; a mezzogiorno si suona a distesa; dalle 23 alle 7 tacciono. Suonano i due campanili più vicini, mai perfettamente insieme, e il volume cresce avvicinandosi. Passando accanto a un campanile nel primo quarto d'ora, si sente battere l'ora lì. In sviluppo `?ora=HH:MM` fa partire l'orologio da un'ora scelta.
- **Meteo e ora:** di serie il **tempo vero di adesso** nella frazione della tappa (Open-Meteo), che può cambiare durante la corsa; oppure sole, tramonto, nebbia, pioggia, notte, temporale, neve, notte con la neve, a caso. Cambiano luce e aderenza.
- **Quattro stagioni** (`src/stagioni.ts`): di serie quella di oggi, oppure si sceglie nelle impostazioni (`?stagione=inverno` per le prove). Cambiano prati, chiome, fiori, foglie a terra e la quota della neve sui monti.
- **Boschi e bordi** (`src/bosco.ts`): latifoglie, betulle, abeti e larici secondo la quota, erba, cespugli, massi, reti paramassi, raggi di sole fra gli alberi; cappellette votive e cataste di legna (`src/strada-viva.ts`). Sui telefoni erba ridotta, o niente con la qualità bassa.
- **Nebbia di valle** (`src/nebbia.ts`): è uno strato con una cima. Salendo ai Resinelli se ne esce, e sopra c'è il sole.
- **Presentazione della gara** (`src/intro.ts`): tre riprese prima del semaforo, circa 5,5 secondi, si salta con un tocco e si spegne dalle impostazioni (`?intro=no`).
- **Disegni da vincere** (`src/livree.ts`; nei testi del gioco si dice «disegno», non «livrea»): ogni gara vinta regala il disegno di quel posto, da mettere su qualunque auto. Non cambia come va.
  Il **Bluceleste** non è di una gara: strisce celesti larghe come una maglia (disegno 14), che sull'auto blu fanno i colori della squadra della città; si apre vincendo in centro. Sul cofano porta uno stemma nostro (`disegnaStemma` in `src/auto.ts`): scudo blu col Resegone celeste, la stessa sagoma dei manifesti, sopra le onde del lago, girato perché si legga guardando l'auto dal muso. Niente nome, stemma o scritte della società, che sono marchi suoi. Disegno e pezzi scelti si vedono già sull'auto del menu.
- **Officina** (`src/officina.ts`, `src/premi.ts`, `src/pezzi.ts`): vernici, cerchi, fumo colorato, fiamme, luci, neon sulla carrozzeria, oggetti sul tetto (fra gli ultimi il ponte San Michele, la torre di Corenno, la gerla, il bidone del latte e la cassetta d'uva, uno per gara extra) e numero di gara. Ogni premio dice come si vince (punti, gare, coppe, cartoline, piloti battuti); un tocco monta, un altro toglie. Solo estetica. **Clacson** in cinque suoni (due toni, acuto, antico, da camion, melodia), sintetizzati come i clacson veri (`Audio.clacson`): si suonano col tasto H o col pulsante che compare sopra i pedali sul telefono, e in officina si sentono appena scelti. **Fari colorati** (gialli da rally, alogeni, LED freddi, azzurrati, viola): cambiano i fanali e la luce sulla strada, e nel menu si accendono un paio di secondi per farli vedere. **Scie luminose** (`src/scie.ts`): da una trentina di km/h i fanali di dietro lasciano due righe di luce, piene col buio e appena un velo di giorno.
- **In diretta contro un amico** (`src/duello.ts`): dal menu si crea la corsa e si manda il link; si parte affiancati, ognuno dal suo schermo, sui sedici rioni. Passa da Supabase Realtime con la sola chiave pubblica, senza salvare niente. Non dà punti.
- **Radio** (`src/radio.ts`): stazioni italiane in diretta dai flussi pubblici delle emittenti, dal menu, in gara (tasto N) e in pausa. Volume suo, staccato da quello del gioco; ricorda la stazione e se era accesa. Si sente in gara e, nel menu, solo col suo pannello aperto. Dove l'emittente lo trasmette (RTL 102.5, Radio Freccia) si legge il brano in onda: solo artista e titolo. «La tua musica» lascia suonare un'altra app: Spotify non si può integrare perché le sue regole vietano i giochi.
- **Classifica a punti** (`src/punti.ts`): gare e coppe danno 10-8-6-5-4-3-2-1 punti, per il livello (1, 2 o 3) e per tre nelle coppe; di ognuna resta il risultato migliore.
- **Campionato del mese** (`src/punti.ts`, `supabase/mese.sql`): gli stessi punti, ma di ogni gara conta il migliore fatto
  nel mese, e il primo del mese (ora di Lecco) si riparte tutti da zero. Nella classifica, scheda Punti, si sceglie «Di
  sempre» o il mese; nella presentazione, sotto il podio, chi è in testa nel mese e chi ha vinto quello prima. Nel browser
  si tiene solo il mese in corso (`giro.punti.mese`); il database accetta solo risultati del mese di adesso. Finché
  `mese.sql` non è lanciato il gioco va come prima e la scelta non compare.
- **Chi corre sul lungolago** (`src/gente.ts`, modelli Meshy con le ossa per le braccia): dove il marciapiede sta sul lato del lago, per un tratto libero di almeno 30 m, podisti e podiste in maglietta colorata e pantaloncini o leggings corrono avanti e indietro (2,6–3,5 m/s, passo lungo e busto in avanti). Dove la strada non ha marciapiede sul lago (la litoranea verso Abbadia) non corre nessuno.
- **Pescatori** (`src/gente.ts`, `pescatori`): dove la strada passa a meno di 25 m dal lago, in piedi sulla riva (non su
  muri più alti di 3,5 m, e solo se oltre c'è lago e non un canale): la canna appoggiata sul picchetto che sporge
  sull'acqua a 30-40°, il mulinello, il filo fino all'acqua, il secchio accanto. Guardano il galleggiante, non le auto.
  A Pescarenico sono quattro, sull'Adda davanti al ponte.
- **Panni stesi** (`src/panni.ts`): sui balconi delle case vecchie (persiane e pietra), uno su quattro: un filo davanti
  alla ringhiera con lenzuola, asciugamani, magliette, pantaloni e calzini; si gonfiano e ondeggiano col vento vero
  (`meteo.ts` → `muoviPanni`). Con la pioggia, la neve, la nebbia fitta e di notte sono in casa. Non nella minima.
- **Arcobaleno** (`src/arcobaleno.ts`): dopo la pioggia (o con la pioviggina che se ne va), col sole che torna e sta sotto i
  42° sull'orizzonte e il cielo non tutto coperto; dal lato opposto al sole, l'arco primario a 42° (rosso fuori) e il
  secondario debole a 51° coi colori rovesciati, il cielo più chiaro dentro. Sfera attorno alla telecamera: i monti
  vicini lo coprono. Compilato alla partenza, si accende e si spegne in una decina di secondi.
- **Nebbiolina del mattino** (`meteo.ts`, il banco di `nebbia.ts`): sul lago dall'alba alle nove e mezza, poi si dirada e
  alle undici non c'è più; piena d'autunno, un po' meno d'inverno, poca in primavera, quasi niente d'estate. Velo bianco
  basso sull'acqua che nasconde il piede della riva di fronte; i monti restano nitidi. Non nella minima.
- **Sole vero** (`soleDelGiorno` in `src/luna.ts`, disco in `meteo.ts`): dove sta davvero sopra Lecco oggi. Col sole, la
  nebbia, la pioggia o la neve è quello di adesso, se è alto almeno 12°, se no quello di mezzogiorno (20° a fine dicembre,
  67° a fine giugno, sempre a sud); al tramonto è quello vero di adesso se sta scendendo, se no quello di stasera a 7°
  (a sudovest d'inverno, a nordovest d'estate). Così anche le ombre: corte d'estate, lunghe d'inverno. Il disco è grande
  quanto il vero (mezzo grado), più scuro sul bordo, e più è basso più perde il blu e il verde nell'aria: bianco in alto,
  arancio all'orizzonte; anche la sua luce si scalda un po' quando è basso. Dietro i monti non si vede.
- **Luna vera** (`src/luna.ts`): posizione e fase della luna di adesso sopra Lecco (formule semplici, errore sotto il
  grado). Grande quanto è davvero (mezzo grado), con la sua faccia (`public/cielo/luna.webp`: foto di Gregory H. Revera,
  CC BY-SA 3.0, Wikimedia Commons «FullMoon2010.jpg», il nord del disco verso il polo nord celeste), la parte illuminata
  girata verso il sole e il resto appena visibile (luce cinerea), l'alone largo solo con la luna piena; sotto
  l'orizzonte non c'è. In sviluppo `?luna=2027-01-22T22:00Z` (vale anche per le stelle).
- **La luna sul lago** (`lago.ts`, `scia-luna`): la scia dove le onde (inclinate in media di 9°, di più col vento e la
  pioggia) rimandano la luna verso chi guarda: con la luna bassa arriva all'orizzonte, con la luna alta è una macchia di
  riflessi più vicina. Forte con la luna piena, niente con la luna nuova, le nuvole o la luna dietro i monti (si guarda il
  rilievo vero nella sua direzione fino a 18 km, ogni mezzo secondo).
- **Le stelle vere** (`src/stelle.ts`, `public/cielo/stelle.bin` da `scripts/stelle.mjs`): le 5080 stelle fino alla
  magnitudine 6 dello Yale Bright Star Catalogue (dominio pubblico), dove stanno davvero in quel momento (ora siderale e
  latitudine di Lecco), luminose quanto sono e del loro colore (dalla temperatura). Quante se ne vedono: fino alla
  magnitudine 4,3 in città, 5,7 in montagna (dalla quota della tappa), meno con la luna alta e piena o con la foschia;
  vicino all'orizzonte l'aria le attenua e le fa tremolare di più. Le coprono i monti e le nuvole.
- **Pipistrelli** (`src/pipistrelli.ts`): attorno a qualche lampione, quando il sole è già tramontato, col tempo asciutto
  e nei mesi in cui non sono in letargo (col calendario vero da aprile a ottobre; con la stagione scelta, in primavera,
  estate e a volte in autunno). Pipistrelli albolimbati, i più comuni in città: 25 cm d'apertura, bruni, volo a zig zag
  dietro agli insetti della luce, una decina di battiti d'ala al secondo. Non in minima.
- **Luminarie di Natale** (`src/luminarie.ts`): dal 1° dicembre al 6 gennaio (col calendario vero), fili di lampadine tesi
  da una facciata all'altra a 6 m, uno ogni 14 m, dove la strada passa per almeno 40 m fra due file di case vicine (meno
  di 24 m) e alte abbastanza. Una via, un disegno: a tenda, a festoni o con la stella dorata; luce calda o fredda; in certe
  vie le gocce scintillano. Accese dal crepuscolo, di giorno si vede il filo. In minima una ogni 28 m.
- **Pecore, capre e gatti** (`src/gente.ts`, modelli Meshy in `public/ambiente/scena.glb`): in montagna, oltre alle mucche e ai caprioli, greggi stretti di 8–18 pecore sui prati e gruppetti di capre camosciate delle Alpi anche dove il pendio è ripido o il prato è magro; in paese, ogni tanto, il gatto tigrato di casa seduto sulla soglia accanto al portone. Pecore e capre brucano e alzano la testa quando passano le auto.
- **Uccelli** (`src/uccelli.ts`): gabbiani, cigni a gruppetti (fino a tre gruppi da 2–4), due branchi di germani e un airone sul lago, uno stormo di piccioni in ogni piazza vera del percorso (le vie «Piazza…» di OpenStreetMap), il nibbio sui versanti (d'estate) e la poiana che gira larga sopra i prati tutto l'anno, rondini in primavera e d'estate, piccioni e cornacchie sulla strada che scappano quando arrivano le auto. Cambiano a ogni caricamento; di notte e col brutto tempo non ci sono.
- **L'Isola Viscontea** (`src/isola.ts`): mura, casa rossa, torretta a fasce e giardino, con piante, misure e alberi del rilievo della Regione; si vede da tutte le gare lì attorno.
- **Motoscafi** (`src/lago.ts`): fino a tre, con la scia, lontani da vele e battello; di notte e col temporale restano in porto.
- **Classifica una gara per volta** (`src/classifiche.ts`): elenco delle gare a sinistra, frecce ‹ › e tasti per passare da una all'altra; sul telefono un menu a tendina.
- **La scheda di un pilota** (`src/classifiche.ts`): in ogni classifica si tocca un nome e si vede in quante gare è primo e sul podio, i suoi tempi gara per gara (posto su quanti, distacco dal primo o vantaggio sul secondo, auto) e i risultati contro i piloti e nelle coppe che fanno i suoi punti. Funzioni `tempi_pilota` e `risultati_pilota` in `supabase/schema.sql`.
- **Rally senza fermarsi** (`src/main.ts`, `costruisci`/`insedia`/`passaAlVolo`): mentre si corre un settore si scarica e si monta il seguente, un pezzo alla volta; al traguardo del settore si passa nello stesso punto e alla stessa velocità, con solo una scritta piccola. Se non è ancora pronto (rete lenta, telefoni con 2 GB o meno) resta la schermata di prima.
- **Strade più precise** (`scripts/segni-osm.py` → `public/piste/segni.json`): sensi unici veri di OpenStreetMap (lì niente linea di mezzo se la strada è stretta) e strisce pedonali in più dove OSM le segna.
- **Recinti e arredo veri** (`scripts/arredo-osm.py` → `public/piste/osm.json`, `src/recinti.ts`): muri di pietra e di cemento, siepi, ringhiere, reti e staccionate dove le mappa OSM; idranti, panchine, cestini, fermate e pensiline del bus al loro posto.
- **Alberi veri** (`scripts/alberi-osm.py` → `public/piste/alberi.json`): gli alberi che OpenStreetMap mappa uno per uno e i filari, entro 70 m dal percorso (i viali del lungolago in Centro, Pescarenico, Santo Stefano e Lario, e altrove); lì intorno niente alberi inventati. La specie quasi mai è mappata: si mette una latifoglia, o un abete se è segnato aghifoglia.
- **Segnaletica e manto secondo la strada** (`src/strada.ts`): righe di bordo solo sulle strade principali (provinciali, statali) e fuori dall'abitato; mezzeria a tratti di 3 m ogni 7,5 in città e di 4,5 ogni 12 fuori (Codice della strada), righe da 12 cm in città e 15 fuori, continua nelle curve strette delle strade principali e di montagna. Nelle vie di quartiere la cunetta di cemento lungo il cordolo con le caditoie a griglia e meno terra sul bordo. Dove passano le ruote l'asfalto è più lucido, e la vernice più liscia dell'asfalto.
- **Bar e dehors veri** (`scripts/locali-overture.py` → `locali.json`, `src/strada-viva.ts`): bar, caffè, gelaterie, pizzerie, ristoranti e pub aperti entro 40 m dal percorso, dai luoghi di Overture Maps (CDLA Permissive 2.0). Sulla facciata disegnata più vicina (entro 10 m): tenda, insegna con la parola (BAR, CAFFÈ, GELATERIA, PIZZERIA, RISTORANTE, PUB, mai il nome del locale) e da due a quattro tavolini sul marciapiede, con l'ombrellone quadrato a bar, caffè e gelaterie. Le botteghe inventate non sono più bar né gelaterie.
- **Battelli sulle rotte vere** (`scripts/battelli-osm.py` → `battelli.json`, `src/lago.ts`): le linee di navigazione di OpenStreetMap (Lecco – Valmadrera, Lecco – Abbadia, Lecco – Mandello, Onno – Lecco, Bellagio – Onno…); fino a tre battelli generici (uno con la grafica leggera) vanno avanti e indietro tra i pontili a 25 km/h, rallentano all'attracco e sostano 40 s. Di sera i finestrini si accendono e si specchiano nell'acqua.
- **Lampioni e lanterne**: ai lampioni visti da Mapillary si aggiungono quelli segnati in OpenStreetMap (`highway=street_lamp`, al loro posto); nelle vie strette dei paesi (sotto i 6,5 m e con almeno 6 case entro 30 m) la lanterna di ghisa su palo basso dei centri storici, altrove il lampione stradale a braccio. Di notte si accendono tutti, con la loro pozza di luce.
- **Elettrodotti veri** (`scripts/elettrodotti-osm.py` → `elettrodotti.json`, `src/elettrodotti.ts`): le linee elettriche di OpenStreetMap entro 700 m dal percorso, con un sostegno a ogni vertice: tralicci d'acciaio tronco-piramidali per 132, 220 e 380 kV (27, 34 e 44 m) e pali di cemento per la media tensione; conduttori e fune di guardia a catenaria.
- **Parcheggi e semafori veri** (`scripts/arredo-osm.py` → `osm.json`, `src/parcheggi.ts`): i parcheggi all'aperto di OpenStreetMap entro 60 m dalla strada, d'asfalto sul terreno, con le righe dei posti (2,5 × 5 m, file doppie lungo il lato lungo) e le auto ferme in una parte dei posti; i semafori dove OSM li segna.
- **La riva del lago** (`src/riva.ts`): la linea dell'acqua si ricava dal rilievo; muraglione di pietra con la fascia bagnata e la copertina dove c'è il paese o la strada vicina, scogliera di massi altrove.
- **Prati** (`src/bosco.ts`, `src/stagioni.ts`): verde più vario a chiazze, trifoglio e muschio, versanti a nord più scuri; cespugli a gruppi nei prati e, d'autunno e d'inverno, foglie cadute sotto gli alberi e mucchi rastrellati nei giardini.
- **Targhette in gara** (`src/main.ts`, `.cartiglio.corto`): i luoghi e le attività che si passano escono piccole e trasparenti, di lato, senza coprire la strada.
- **L'auto nel profilo** (`src/auto-profilo.ts`) sta sul lungolago: lo sfondo è una foto del gioco (`public/profilo`), l'auto è vera e gira.
- **Cartolina della vittoria** (`src/cartolina.ts`): una foto presa dal replay, col risultato, da condividere o salvare.
- **Urti veri** (`src/fisica.ts`): le auto si toccano per come sono fatte, con massa, punto d'urto e attrito: un tamponamento spinge, un colpo sullo spigolo fa girare. Bozzi dove si è preso il colpo, schegge, scintille e rumore di lamiera.
- **Distacchi come in TV** (`segnaPassaggi` e `distacco` in `src/main.ts`): ogni 5 m del percorso si segna quando ognuno ci è passato; accanto a chi ti sta
  davanti e dietro, nella classifica, i secondi veri che vi separano (sul telefono, sotto la posizione: ▲ chi è davanti, ▼ chi è dietro). Finché il dato non c'è
  (appena partiti dalla griglia) non si scrive niente.
- **Chi ti affianca** (`guardaFianchi`): un'auto al tuo fianco o che sta per affiancarti accende una luce gialla sul bordo dello schermo da quella parte,
  come lo specchietto; non con la vista dall'alto, dove la si vede già.
- **Reazione al via** (`guardaReazione`): dal verde al primo colpo di gas, scritto sotto il cronometro (verde sotto 0,35 s). Con il gas automatico non si dice.
- **Strade di montagna** (`src/bordi.ts`): fuori dai paesi (nessuna casa vera entro 40 m) il marciapiede lascia il posto
  alla banchina di ghiaia e terra a filo dell'asfalto, con l'erba che si infittisce verso il prato. Dal lato valle, dove il
  terreno vero scende di almeno 2 m entro 8 m dal ciglio (il caso in cui la norma, DM 223/1992, vuole la barriera), c'è il
  guardrail d'acciaio a doppia onda su paletti ogni 2 m, con i terminali che scendono a terra; lì la transenna della gara
  non c'è, tranne all'esterno delle curve allestite. I guardrail mappati in OpenStreetMap/Overture in provincia sono
  solo 3,5 km: per questo la posizione si ricava dal terreno e non da quelli.
- **Urti contro le protezioni** (`bordi` in `src/fisica.ts`, `src/transenne.ts`): toccano i quattro spigoli dell'auto, la transenna cede fino a mezzo metro
  e resta piegata, l'auto striscia, perde velocità o gira secondo l'angolo. Scintille, schegge, polvere, bozzi e rumore dal punto del colpo.
- **Le montagne** (`src/monti.ts`, `src/cime.ts`): forma dal rilievo a 10 m dell'INGV e colori dal satellite, in gara e nella presentazione, dove otto cime
  si toccano per sapere quota, storia e gara da cui si vedono.
- **Il ponte vecchio** (`ponteDiPietra` in `src/luoghi.ts`): undici arcate diverse, speroni, passerelle e ringhiera, costruito guardando le foto.
- **Fumo dai camini** (`src/fumo.ts`): solo d'inverno, sulle case più vicine alla strada.
- **A passeggio e al pascolo** (`src/gente.ts`, `src/scena.ts`): otto spettatori nuovi, chi porta fuori il cane, mucche e caprioli in Valsassina.
- **La classifica** (`src/classifiche.ts`): *Generale* (la media dei posti nelle gare corse, da cinque gare in su), *Gare*, *Oggi* e *Tu*, con
  in quante gare si è in testa, i podi, il posto medio e per ogni gara il proprio tempo e chi sta davanti. Si apre anche dal profilo.
- **Il tuo pilota** (`src/giocatore.ts`): prima della prima gara ci si disegna il volto (36 tagli di capelli, occhi, sopracciglia, naso, bocca, barba, 13 segni
  sulla pelle, 11 fra orecchini e altro, 13 occhiali, 22 cose in testa, 10 al collo e 25 vestiti, dalla polo al giubbotto di pelle, al maglione
  di Natale; le scelte nuove stanno in fondo, così i volti già fatti non cambiano; con un tocco si veste tutto bluceleste, da stadio) e si sceglie il nome, che prende il posto di «Tu» nelle classifiche. Si salta e si rifà quando si vuole da menu e presentazione.
  Otto schede; la prima chiede nome e da dove partire (maschio, femmina, altro: ordina i tagli e propone un volto, non toglie scelte).
  Il volto è un codice con un carattere per scelta (`giro.giocatore`): le scelte e le parti nuove si mettono in fondo al loro elenco, altrimenti i volti già fatti cambiano.
- **Cambiare apparecchio** (`src/trasferisci.ts`): scheda «Altrove» del pilota. Un link `#profilo=…` porta volto, nome, vittorie, record e codice della classifica;
  non passa da un server ed è personale. È una copia: poi i due apparecchi non si aggiornano a vicenda.
- **Il tuo locale nel gioco** (`src/contatti.ts`): scheda per le attività che vogliono un cartellone o il loro locale sulla strada. L'indirizzo si mette in quel file, in due pezzi;
  finché manca, sul sito la scheda non si vede.
- **Classifica in rete** (`src/classifica.ts`, `supabase/schema.sql`): tempi e volti di tutti su Supabase; con «Entra in classifica da solo» i tempi partono a ogni arrivo; senza le due chiavi pubbliche il gioco va lo stesso, con i tempi solo nel browser.
- **Cartelloni coi detti lecchesi** (`src/cartelli.ts`): su due pali, girati verso chi arriva, 64 detti con la traduzione (`src/detti.ts`); nella vista dall'alto si sdraiano per farsi leggere.
- **Coppe** (`src/coppa.ts`): più gare di fila contro gli stessi sette piloti, con la stessa auto. Coppa del Lago (cinque gare), del Ferro, dei Monti,
  del Resegone (quattro l'una), del Territorio (quattro gare lunghe) e Gran Giro dei Rioni (tutte e sedici). Punti 10-8-6-5-4-3-2-1, doppi all'ultima gara; ogni gara ha il suo
  tempo; dalla seconda si parte in ordine rovesciato di classifica, quindi chi è in testa parte in fondo. Niente qualifica. A pari
  punti conta chi ha vinto di più, poi l'ultima gara. I risultati si salvano a ogni arrivo (`giro.coppa.<id>`): si può smettere e
  riprendere. Chi vince ha un disegno d'oro. In una coppa il titolo del menu è la coppa, si vedono
  solo le sue gare, e nome e numero di gara restano visibili nel caricamento, nella presentazione, in gara e in pausa. Le undici coppe
  (le quattro delle gare extra: Lario, Valsassina, Brianza, Adda, più la Coppa del Ramo: Malgrate – Oliveto sulla sponda ovest, Mandello – Varenna,
  Dervio – Colico e in finale il Ramo del lago, quasi 63 km in tutto) sono disegnate in `src/coppe-disegni.ts` (SVG a facce piatte): presentazione, menu e arrivo.
- **Carriera e libera** (`src/carriera.ts`): in carriera si parte con quattro auto (Gerenzone, Varrone, Menico, Caldone) e le altre 44 si vincono: una
  per ognuna delle prime 21 gare e delle coppe del Lago, del Ferro, dei Monti, dei Rioni, del Lario, della Valsassina, della Brianza e dell’Adda (le altre gare e le coppe del Resegone, del Territorio e del Ramo danno solo il disegno e la livrea), una da ogni pilota battuto tre volte quando ti punta (10), le altre vincendo un certo numero di gare diverse, fino a 25 (il Cardinal Federigo).
  Il menu dice che cosa c'è in palio, il parco chiuso mostra le auto da vincere in sagoma e come si aprono. In libera sono tutte aperte; si passa
  dall'una all'altra dal parco chiuso e le vittorie valgono in tutte e due. Chi arriva per la prima volta comincia in carriera, chi giocava già
  resta in libera (`giro.carriera`). Non c'è un salvataggio a parte: contano `giro.vittorie.*` e `giro.duelli`.
- **Cambio di tempo nel menu**: se gli shader del tempo nuovo non sono pronti compare una rotella col nome del tempo che arriva (`cambiaTempo` in `src/main.ts`).
- **I piloti e il rivale** (`src/rivali.ts`): i venti piloti del computer hanno un volto disegnato (SVG a facce piatte), un mestiere e le loro battute;
  a ogni gara ne vengono estratti sette (`estraiPiloti` in `src/pilota.ts`), in una coppa e in una gara lunga a cronometro restano quelli della partenza;
  sono personaggi inventati. In ogni gara uno «ce l'ha con te»: in coppa è chi ti sta appena davanti in classifica (il secondo, se sei in testa;
  alla prima gara il più veloce), in una gara sola resta lo stesso finché non lo batti. Senza qualifica parte subito davanti, non si fa staccare, si
  affaccia per passare e copre un po' la corsia (`punta` in `src/pilota.ts`; in «Facile» lascia passare come gli altri). Parla al via, al sorpasso,
  a un urto e all'arrivo, ogni volta una sola. Il conto delle sfide resta nel browser (`giro.duelli`).
- **Fuochi d'artificio** (`src/fuochi.ts`): quando si vince una coppa, sei secondi a tutto schermo prima della classifica (un tocco li accorcia).
  Spenti con «movimento ridotto».
- **La lucia e le campane**: a Pescarenico, in centro, sulla litoranea per Mandello e nella Manzoniana una lucia attraversa il lago a remi, di notte con
  la lanterna (`attraversa` in `src/luoghi.ts`). Passando vicino a un campanile, batte l'ora vera (`battiOre` in `src/main.ts`).
- **Sfida del giorno** (`src/giorno.ts`, link `#giorno`): ogni giorno, uguale per tutti, una tappa o un tratto di 30–60 s con auto e meteo
  scelti dalla data di Lecco (meteo plausibile per il mese, mai il meteo vero). Cronometro a livello Normale, tentativi illimitati, conta il migliore;
  cinque settori colorati (✓ verde, ≈ giallo, ✕ nero) contro il miglior pilota del computer simulato, risultato da condividere, serie di giorni.
  In sviluppo `?oggi=AAAA-MM-GG` finge un altro giorno.
- **Tre difficoltà** con guida assistita; tastiera, gamepad, pulsanti a schermo, trascinamento o inclinazione del telefono.
- **Lecco com'è:** strade, case (con altezza e uso rilevati dalla Regione), chiese e campanili, lago e quote dai dati aperti, montagne vere, colori degli intonaci dalle foto, giardini, boschi, balconi, negozi, pubblico.
- **Superfici vissute:** intonaci con colature, umido al piede e ombra di gronda, vetri che specchiano il cielo e tende diverse
  da finestra a finestra (`src/case.ts`); prati con zone verdi, paglia, terra nuda e macchie di rovi (`src/scena.ts`, `src/bosco.ts`);
  versanti con chiome, conifere, strati di roccia e canaloni (`src/monti.ts`); asfalto con rappezzi, crepe sigillate, olio e tombini.
  I tetti hanno ognuno la sua tinta (cotto, bruno, pietra, cemento), coppi in rilievo, tegole cambiate, muschio e pannelli solari
  su qualche falda a sud; quelli piani hanno la guaina a teli.
  Tutto calcolato negli shader, senza file in più. I dettagli fini dei muri ci sono solo in qualità alta; in leggera mancano anche
  crepe, rappezzi e tombini.
- **Arrivo vero:** traguardo col cronometro, frenata, parco chiuso, podio, ambulanza e carro attrezzi.
- **Il lago:** i monti si specchiano nell'acqua (il raggio riflesso cammina sul rilievo vero e si stringe sul crinale, il versante
  riflesso ha la sua luce e la sua ombra; il cielo specchiato ha i colori di quello disegnato, arancione al tramonto; con l'aria
  ferma fa da specchio, col vento e la pioggia si rompe), la riva bassa è più chiara, di sera si accendono i paesi sull'altra sponda con la scia delle luci; vele, battello di linea e «lucie» all'ormeggio.
- **Quattro telecamere** in gara (tasto C, pulsante in alto o Select): **drone**, quella di partenza (sopra la strada, dietro l'auto, guarda avanti come il volo della presentazione), **elicottero** (di lato e più lontano, segue la corsa come in televisione), dall'alto e da dietro.
- **Replay** a fine corsa, con tutte le auto: regia automatica (bordo strada con lo zoom, drone, da davanti, ruota, a bordo) o una telecamera a scelta, linea del tempo, ½×, 1×, 2×. Nelle gare a settori si rivede l'ultimo.
- **Suono** tutto sintetizzato: motori, gomme, eco tra le case, pioggia e vento.
- **Qualità proporzionata al telefono** e barre di caricamento con l'avanzamento vero.
- Record, album, risultati e preferenze restano nel browser di chi gioca; in rete vanno solo i tempi che si mandano alla classifica.

## Come si prova

```bash
npm install
npm run dev          # http://localhost:5173  (?q=minima|bassa|media|alta per la qualità, ?tappa=<id>)
npm run build        # sito statico in dist/, pronto anche per l'app (Capacitor)
```

Per rigenerare una tappa dai dati veri (serve Python con numpy, pillow, shapely, pyarrow):

```bash
python3 scripts/piste-rioni.py --scarica --cache ~/.cache/giro   # una volta: strade ed edifici di Lecco
python3 scripts/piste-rioni.py --cache ~/.cache/giro laorca      # scrive public/piste/laorca.json
```

Le tappe (punti di passaggio e porte dei luoghi) si descrivono in `scripts/tappe.json`, le prove del rally in `scripts/rally.json`.

Belledo sale e scende per le due carreggiate di via Tonio da Belledo: dopo averla rigenerata va lanciato
`node scripts/doppia-carreggiata.mjs belledo`, che le mette alla stessa quota e le scosta quanto basta per le transenne.

### Come si fa una strada «giusta» (metodo delle piste)

La fonte delle strade e delle case è **OpenStreetMap** (© OpenStreetMap contributors, ODbL). Il server
Overpass (`overpass-api.de`) dal nostro ambiente non risponde (connessione chiusa dal proxy; gli altri
specchi e `api.openstreetmap.org` sono bloccati), quindi si leggono gli stessi oggetti OSM dal rilascio
**Overture Maps** (Parquet pubblici su AWS): ogni segmento porta l'id della way OSM (`sources.record_id`,
per esempio `w437685865@3`), la stessa geometria, il tag `width`, i sensi unici, il fondo e il nome.

`piste-rioni.py` per ogni tappa:

1. **percorso**: Dijkstra sul grafo delle strade carrozzabili passando per i `passaggi` di `tappe.json`;
   il contromano costa ×4 e ripassare un tratto già fatto ×20 (e lo segnala). Le zone pedonali
   (`pedestrian`) si usano solo se la tappa ha `"pedonali": true`; gradini e sentieri mai.
   Lo script stampa la sequenza delle vie (finisce anche nel JSON, campo `vie`) e avvisa di
   contromano, tratti ripassati e pezzi pedonali;
2. **asse**: la linea OSM ricampionata a 1 m e smussata **solo dove la curva è più stretta di quanto
   l'auto possa fare**, con lo scarto dall'asse vero tenuto sotto 1,5 m (fino a 3 m in pochi punti
   se serve); poi ricampionata a 2 m;
3. **larghezza**: quella vera (`width`, altrimenti per classe: primaria 8 m, secondaria 7, terziaria 6,5,
   residenziale 5,5…) portata fra 6 e 9 m perché ci passino due auto, poi ristretta dove le case sono
   più vicine (raggi perpendicolari verso gli edifici, 35 cm di margine) e dove la curva è troppo stretta;
4. **case**: quelle che toccano ancora la carreggiata si **tagliano** solo nella parte che tocca
   (non si spostano le strade e non si tolgono le case intere);
5. **pendenze**: quota della strada dal DEM Terrarium (z15, ~30 m) **fusa con le quote delle foto
   Mapillary** scattate sulla strada (minimi quadrati con un offset e una deriva per ogni sequenza,
   foto e sequenze incoerenti scartate, curvatura penalizzata su ~40 m): il DEM da solo inventa gobbe
   sui tornanti e sulle strade a mezza costa.

6. **controllo delle curve impossibili**: dove il raggio dell'asse è minore di mezza carreggiata + 3 m
   (spigoli degli incroci, tornanti chiusi in un nodo OSM) la curva si raccorda davvero, fino a un raggio
   interno di 6 m con carreggiata di almeno 7 m, uscendo dall'asse quanto serve (fino a 13 m sui tornanti
   più chiusi di via Monte Sabotino) e tagliando le case che restano sotto. Un'inversione secca che non si
   può raccordare (la strada torna indietro su sé stessa) ferma lo script: vanno cambiati i passaggi.

Un punto di passaggio può essere `[lat, lon]` oppure `[lat, lon, "nome della via"]`: con il nome si
aggancia solo a quella strada (serve sulle carreggiate doppie e negli incroci fitti).

Le foto Mapillary servono anche a controllare l'asse: su Laorca 365 foto stanno in media a 4,4 m
dall'asse OSM, con segno che cambia di continuo (rumore GPS, nessun errore sistematico), quindi si
tiene l'asse OSM. Le quote Mapillary si salvano nella cache (`quote-mapillary-<tappa>.json`).

Dopo aver rifatto una tappa vanno rifatti, in quest'ordine, i dati che dipendono dalla geometria
(leggono tutte le tappe di `public/piste/indice.json`, che `piste-rioni.py` aggiorna):
`diario-strade.py`, `strade-mapillary.py`, `facciate-mapillary.py`, `cielo-mapillary.py`,
`territorio-sentinel.py`, `fondo-strade.py`.

Tappe fatte così: Centro (1), Santo Stefano (2), Castello (3), San Giovanni (4), Rancio (5), Laorca (6), Malavedo (7),
Bonacina (8), Olate (9), Acquate (10), Germanedo (11), Belledo (12), Caleotto (13), Pescarenico (14), Maggianico (15), Chiuso (16), come un giro della città; dalla 17 alla 26 sono le gare lunghe. Il menu le prende da
`indice.json`, non serve toccare il codice per aggiungerne.

### Il rally: aggiungere una prova

`scripts/rally.json` descrive i rally: ogni prova ha uno o più `percorsi` (punti di passaggio) e i `settori` in cui si divide
(`tratto`, `pendenza` massima, `porte`). Una scena regge 3–4 km, quindi una prova lunga si taglia in settori: i file si
sovrappongono di 40 m prima e 200 m dopo il taglio (`INIZIO_SETTORE` e `FINE_SETTORE`, uguali in `src/pista.ts` e in
`scripts/piste-rioni.py`), e in corsa si passa dall'uno all'altro conservando posizione, velocità e cronometro.
`piste-rioni.py` scrive i settori in `public/piste/` e l'indice in `src/rally.json`; `diario-strade.py --solo <id>` aggiunge
i nomi delle vie senza toccare le altre tappe.

Somasca – Maggiana ha due percorsi perché fra Pradello e Abbadia non c'è una strada aperta: solo le gallerie della SS36.
Quel tratto non si guida e il cronometro lì si ferma.

**Ballabio – Premana** (PS 2, in Valsassina) ha due percorsi anche lei, per scelta: la strada vera è lunga circa 31 km
(Ballabio, Colle di Balisio, Pasturo, Introbio, Primaluna, Cortenova, Taceno, Margno, Casargo, Premana), troppi per una
prova da giocare (più di 20 minuti e dieci settori da scaricare). Si corrono i due tratti più belli, 23,6 km in sette
settori: la SP62 da Ballabio al Colle di Balisio e giù per Pasturo, Introbio e Primaluna (13,4 km, quasi in piano), e la
SP67 da Taceno su per i tornanti di Margno, Casargo e Santa Margherita, giù al ponte sul Varrone e su fino a Premana
(10,7 km, da 478 a 962 m). Il fondovalle fra Primaluna e Taceno (Cortenova, con la galleria della variante) è un
trasferimento a cronometro fermo, come fra due prove di un rally vero. La Valsassina è fuori dalla cache di Lecco: ha la sua.

```bash
python3 scripts/piste-rioni.py --scarica --riquadro 9.33,45.875,9.47,46.075 --cache ~/.cache/giro-valsassina __nessuna__
python3 scripts/piste-rioni.py --cache ~/.cache/giro-valsassina valsassina-1 … valsassina-7
python3 scripts/diario-strade.py --cache ~/.cache/giro-valsassina --solo valsassina-1 … valsassina-7
python3 scripts/territorio-sentinel.py valsassina-1 … valsassina-7      # Premana è oltre il bordo nord della tessera: vedi SCENA_NORD
python3 scripts/fondo-strade.py ~/.cache/giro-valsassina valsassina-1 … valsassina-7
node scripts/monti.mjs ~/.cache/giro-valsassina valsassina               # public/piste/monti-valsassina-*.webp
node scripts/tracciati.mjs                                               # src/rally.json
python3 scripts/mappa.py --cache CARTELLA --carta giro                   # public/landing/mappa-giro.webp; con --carta territorio quella delle gare lunghe (limiti in scripts/mappe.json)
# la carta del territorio va da Varenna alla Brianza (Montevecchia): le acque per tutto il riquadro stanno in ~/.cache/giro-territorio/acqua.json
# (scarica_overture('base/type=water', …, (9.1867, 45.675, 9.634, 46.08)), con segmenti.json ed edifici.json vuoti)
```

Campi della prova in `scripts/rally.json` che servono in montagna (le altre prove non li hanno e non cambiano):
- `monti: "valsassina"`: le montagne lontane vengono da un secondo rilievo centrato sulla valle (Grigne, Pizzo dei Tre
  Signori, Legnone), scelto da `src/territorio.ts`;
- `solo_lago: true`: dell'acqua di Overture si tiene solo quella alla quota del Lario (torrenti e pozze a 600 m
  scaverebbero buche fino a 198 m);
- `profilo_unico: true`: le quote si calcolano una volta per tutto il percorso (DEM e foto Mapillary, ogni 6 m, con la
  pendenza massima di ogni settore) e i settori le prendono da lì, così nel cambio di settore la strada non fa scalini
  (con un profilo per settore, fra Taceno e Margno c'erano 20 m di differenza).

I tornanti veri della SP67 sono più stretti di quanto la lisciatura semplice sappia raccordare (l'ansa si chiude su sé stessa):
lì `raccorda_tornanti` ripiega su una curva di Dubins di raggio 10 m fra i due rami (`tornante_dubins`), che resta al massimo
8 m dall'asse OSM. Si usa solo dove prima lo script si sarebbe fermato con «inversione secca», quindi le altre piste non cambiano.

**Ballabio – Piani Resinelli** (gara 19) è la salita vera ai piedi della Grignetta: la SP62, via Confalonieri e i quattordici
tornanti di via Piani Resinelli, da 651 a 1.284 m in 8,4 km, in tre settori. Tre cose sono diverse dalle altre gare:
- `quote_rilevate: true`: le quote della strada e del versante vengono dal DBGT della Regione (`scripts/rilievo_dbgt.py`: mezzeria della
  viabilità, punti quotati, linee di rottura, curve di livello), non dal modello Terrarium, che qui sbagliava la strada fino a 30 m;
- i tornanti non si lisciano (se ne perdeva la punta, 420 m in un solo settore): `tornante_vero` cerca la curva di raggio 7,6 m più vicina
  alla strada. L'asse dista da quello vero al massimo 7 m, solo nelle punte;
- la carreggiata vera è spesso di 4–5 m in OpenStreetMap e circa 7 nel rilievo: si usa quella del rilievo, mai sotto i 6 m.

```bash
python3 scripts/piste-rioni.py --scarica --riquadro 9.345,45.87,9.465,45.955 --cache ~/.cache/giro-resinelli __nessuna__
python3 scripts/piste-rioni.py --cache ~/.cache/giro-resinelli --dbgt CARTELLA resinelli-1 resinelli-2 resinelli-3   # serve anche scipy; Isoipse.zip scompattato in <comune>/isoipse
```

Poi topografia, larghezze, diario, territorio, fondo e tracciati come per le altre.

**La Manzoniana** (gara 20) segue il percorso arancione (11 km) della Camminata Manzoniana 2026, dalla mappa ufficiale di LTM
(ltmlecco.it, camminatamanzoniana.it): Caleotto, piazza Manzoni, ponte Azzone Visconti, Pescarenico, Bione, Maggianico, Belledo,
Germanedo, Acquate, Olate e ritorno. Le porte sono i luoghi del romanzo e le scene della camminata, più o meno dove stanno sulla
mappa. Dove si va solo a piedi si passa dalla strada più vicina: via Amendola e via Digione invece di via Porta, corso Martiri
invece del passaggio sotto la ferrovia, viale Ticozzi invece della riva al Bione, viale Montegrappa invece della scalinata di via
Rovereto. Circa 1,5 km sono in contromano e un centinaio di metri in zona pedonale. Il campo `pedonali: true` sta nei settori.

```bash
python3 scripts/piste-rioni.py --cache ~/.cache/giro manzoniana-1 manzoniana-2 manzoniana-3 manzoniana-4   # poi topografia, larghezze, fondo, diario, territorio e tracciati
```

**Il giro del lago di Garlate** (gara 21) parte dal monastero del Lavello, passa dal lungolago di Vercurago, Chiuso, Maggianico, il
Bione, Pescarenico e il ponte Azzone Visconti, e torna da Pescate e Garlate fino al lungolago di Olginate. Quote dal DBGT, che qui
vuole anche i pacchetti di Garlate, Olginate, Pescate, Calolziocorte e Vercurago, con le isoipse.

```bash
python3 scripts/piste-rioni.py --cache ~/.cache/giro-garlate --dbgt CARTELLA garlate-1 garlate-2 garlate-3 garlate-4 garlate-5   # poi come sopra
python3 scripts/togli-coni.py garlate-1 garlate-2 garlate-3 garlate-4 garlate-5   # toglie i punti quotati presi sui tetti, che facevano collinette a punta
```

**Le cinque gare del territorio** (22–26) escono da Lecco: Pescate, Galbiate e Valmadrera (`barro-*`), Morterone (`morterone-*`, da 631 a 1157 m),
la riva di Oliveto Lario (`onno-*`), la Val San Martino con Carenno e Sopracornola (`carenno-*`), il lago di Annone (`annone-*`). A Oliveto le gallerie di Parè
e del Moregallo non si corrono: il cronometro si ferma e riparte dall'altra parte. Le quote vogliono i pacchetti DBGT di quei Comuni.

```bash
python3 scripts/piste-rioni.py --cache CARTELLA --dbgt CARTELLA barro-1 …   # poi topografia, togli-coni, larghezze, fondo, diario, territorio e tracciati
```

**Galbiate – Monte Barro** (gara 27) è la cronoscalata di via Balassi fino all'Eremo (4,1 km, da 370 a 666 m) e **Varenna – Esino Lario**
(gara 28) sale dal lago per Perledo e Gittana fino a Esino (11,2 km, da 202 a 861 m). Non hanno i pacchetti DBGT: le quote vengono dal modello del
terreno e dalle foto di Mapillary, e i tornanti si tengono veri col campo `tornanti_veri: true` (come con `quote_rilevate`, ma senza il rilievo).
Esino sta nel riquadro delle montagne della Valsassina (`monti: "valsassina"`).

**Barzio – Culmine San Pietro** (gara 29) parte da Barzio, passa da Cremeno e da Moggio sotto la funivia di Artavaggio e sale per i tornanti
della SP64 fino al passo (10,8 km, da 733 a 1259 m). Strade, case e acque sono nel riquadro `9.43,45.87,9.56,45.975`:
```
python3 scripts/piste-rioni.py --scarica --riquadro 9.43,45.87,9.56,45.975 --cache ~/.cache/giro-moggio __nessuna__
python3 scripts/piste-rioni.py --cache ~/.cache/giro-moggio moggio-1 moggio-2 moggio-3   # poi diario, arredo, facciate, territorio, fondo e tracciati
```
Le protezioni (`src/protezioni.ts`) si scelgono da sole su ogni pista: all'esterno delle curve veloci (raggio 17–90 m, senza curve strette
nei 50 m prima) gomme se dietro ci sono case, paglia sulle strade aperte delle gare lunghe; al loro posto la transenna non c'è, si piegano
come lei e fanno un altro suono. Le vie laterali sono chiuse da new jersey bianchi e rossi poco oltre il marciapiede.

**Calolziocorte – Erve** (gara 30) sale da Calolziocorte per i tornanti di via Don Minzoni a Rossino, poi per via Erve lungo la valle fino
a Erve e su per via Pratomolone verso le Pozze (6,2 km, 367 m di dislivello). È nel riquadro di Lecco:
`python3 scripts/piste-rioni.py --cache ~/.cache/giro-lecco erve-1 erve-2 erve-3`, poi diario, arredo, facciate, territorio, fondo e tracciati.

**Mandello – Varenna** (gara 31) corre sulla sponda est, sulla provinciale vecchia a pelo d'acqua: da Mandello a Olcio, poi Lierna e la sua costa,
e dopo la galleria Fiumelatte e la piazza di Varenna (11,9 km in tre tratti all'aperto: le gallerie di Olcio e di Fiumelatte restano fuori).
**Torre de' Busi – Valcava** (gara 32) sale da Torre de' Busi per San Marco e via della Meta al passo di Valcava (9,9 km, da 459 a 1330 m).
**Cernusco – Montevecchia** (gara 33) va da Cernusco Lombardone per la provinciale ai piedi del colle, poi su per via Belvedere e via Alta Collina
fino a San Bernardo (5,3 km). Ogni zona ha il suo riquadro:
```
python3 scripts/piste-rioni.py --scarica --riquadro 9.26,45.905,9.345,46.02 --cache ~/.cache/giro-sponda __nessuna__    # sponda-1 … sponda-5
python3 scripts/piste-rioni.py --scarica --riquadro 9.44,45.75,9.56,45.815 --cache ~/.cache/giro-valcava __nessuna__    # valcava-1 … valcava-3
python3 scripts/piste-rioni.py --scarica --riquadro 9.33,45.68,9.42,45.735 --cache ~/.cache/giro-brianza __nessuna__    # montevecchia-1, montevecchia-2
```
poi `piste-rioni.py --cache …` con i settori, diario, facciate, territorio, fondo e tracciati. Le porte sono luoghi veri di Overture Maps a pochi metri dalla strada.

**Dervio – Colico** (gara 34) continua la sponda est in cima al lago sulla provinciale vecchia: Dervio, il castello di Corenno Plinio, Dorio, Piona
e Colico (10,2 km). **Dervio – Valvarrone** (gara 35) sale da Dervio per i tornanti della provinciale 67 a Vestreno e Sueglio, e dopo la galleria
corre a mezza costa fino a Tremenico (9,9 km, da 268 a 845 m; la galleria resta fra il secondo e il terzo settore). **Bellano – Vendrogno**
(gara 36) sale da Bellano per la provinciale 66 a Vendrogno e attraversa la Muggiasca fino a San Martino, sopra la Valsassina (15,4 km, da 290 a 999 m).
**Brivio – Paderno** (gara 37) scende lungo l'Adda per Arlate, Imbersago e Robbiate fino alla testa del ponte San Michele (7,6 km).
**Galbiate – Campsirago** (gara 38) va da Galbiate per Villa Vergano ed Ello a Colle Brianza e sulla strada del colle fino a Campsirago (11 km).
**Il ramo del lago** (gara 39) è la più lunga: tutta la sponda est del ramo di Lecco sulla strada vecchia, a pelo d'acqua, dal lungolago
di Lecco ad Abbadia, Mandello, Lierna, Varenna, Bellano, Dervio e Dorio fino a Colico (30,8 km in dieci settori). Le gallerie della
sponda (fra Lecco e Abbadia, dopo Olcio, prima di Fiumelatte, fra Varenna e Bellano, fra Bellano e Dervio) non si corrono: la gara riparte all'uscita.

**Le gallerie della 36** (gara 40) sono quelle che la 39 salta: da Lecco a Mandello sulla superstrada SS36 verso nord, l'unica strada che c'è
fra Pradello e Abbadia (10,5 km in tre settori). Si corrono la galleria San Martino (4,3 km, da Bione a Pradello), le gallerie artificiali
della Conca ad Abbadia e la Borbino fino allo svincolo di Maggiana. Gli imbocchi sono quelli di Overture Maps (`is_tunnel` e `is_covered` con le
frazioni `between`), il percorso segue i nodi veri della carreggiata nord.
- `scripts/piste-rioni.py`: con `superstrada` nella prova si usano anche le strade `trunk` (larghe 8 m); in galleria la quota della strada va dritta
  da un imbocco all'altro (il rilievo lì è la montagna), niente foto Mapillary, il terreno sopra resta quello vero con almeno 9 m di copertura;
  il JSON della tappa ha `gallerie: [[da, a], …]` in metri.
- In galleria niente transenne della gara (`scena.ts`): c'è il marciapiede di servizio col gradino, che tiene l'auto in strada.
- **Gallerie come quelle vere** (`src/gallerie.ts`), rifatte sulle foto Mapillary della SS36 (San Martino, Borbino, Conca):
  volta grigio scuro di calcestruzzo spruzzato, grezzo, con colature e ruggine dell'acqua; le gallerie corte artificiali in
  calcestruzzo liscio a pannelli; LED bianchi freddi con la loro chiazza di luce sull'asfalto; catarifrangenti arancioni sulle
  pareti ogni 25 m, frecce verdi di corsia e cartelli verdi delle uscite d'emergenza.
- **Abeti veri** (`conifera` in `src/bosco.ts`): fatti sull'abete rosso dei nostri boschi, cono stretto e pieno fino in
  basso, palchi fitti di rami che scendono e alzano la punta, ogni ramo in due ritagli d'aghi incrociati a X (uno storto
  sui telefoni) e un cuore scuro attorno al tronco; verde scuro un po' blu.
- **Fasci dei fari nell'aria** (`creaFascio` in `src/meteo.ts`): nella nebbia, nella pioggia e nella neve il cono di luce
  di ogni auto si vede nell'aria, del colore dei fari scelti in officina; di giorno quasi niente, con l'aria limpida niente.
- **Scie degli aerei** (`src/aerei.ts`): aerei di linea in crociera fra 10 e 12 km su rotte nord–sud e nord-ovest–sud-est;
  la scia nasce dietro i motori, poi si allarga e sbiadisce: pochi secondi con l'aria secca, minuti quando in quota è
  umido (i giorni dei cirri). Di giorno e al tramonto, col colore del sole; niente sotto le nuvole basse, nella pioggia o
  nella nebbia. I monti ci passano davanti.
- **Parapendii sul Cornizzolo** (`src/parapendii.ts`): nelle tappe da cui si vede (entro 16 km), decollano dalla cima
  (1241 m, dal rilievo) e atterrano nel prato di Suello; girano nelle termiche sopra il versante sud, planano, scendono.
  Solo di giorno, asciutto, senza nuvole basse e col vento sotto i 25 km/h; di più nel fine settimana e d'estate.
- **Segni e impronte delle gomme** (`Segni` e `Tracce` in `src/scena.ts`): le strisce nere di gomma quando si slitta o si
  frena forte restano sull'asciutto; sul bagnato quasi non se ne fanno, e dietro ogni ruota resta invece la scia più scura
  dove l'acqua è stata spinta via, che si richiude in pochi secondi. Sulla neve ogni auto vicina lascia le sue impronte,
  neve schiacciata lungo la traiettoria vera (più larghe nelle derapate), che restano per la gara. Scuriscono quello che
  c'è sotto, quindi sono giuste di giorno, di notte e coi fari.
- **Home, «Dal lago ai tornanti»**: otto luoghi invece di quattro (anche la galleria San Martino, i tornanti di Esino, le
  colline di Montevecchia e il ramo del lago col treno), con una riga che li presenta; foto scattate nel gioco.
- `src/gallerie.ts`: il tubo a ferro di cavallo (volta scura, pareti chiare fino a 3 m, marciapiede di servizio), le lampade in fila (più fitte
  vicino agli imbocchi, come nelle gallerie vere), le piazzole SOS blu ogni 150 m, i ventilatori ogni 400 m nelle gallerie lunghe, i portali
  col cartello blu del nome. Il tubo si vede solo da dentro, così dall'alto si guarda attraverso la montagna.
- Dentro: la luce del sole si spegne pian piano (`Gallerie.luce`), si accendono i fari (`Meteo.galleria`), il motore rimbomba (`Audio.galleria`),
  e le viste dall'alto, drone ed elicottero scendono dietro l'auto fino all'uscita. Pubblico, cartelloni, lampioni stradali e protezioni restano fuori.
Per trovare le gallerie e dove cade ogni luogo lungo il percorso serve la geometria vera dei tratti coperti (`road_flags` di Overture, con `between`).
```
python3 scripts/piste-rioni.py --scarica --riquadro 9.27,46.0,9.42,46.145 --cache ~/.cache/giro-alto __nessuna__      # colico-*, valvarrone-*, vendrogno-*
python3 scripts/piste-rioni.py --scarica --riquadro 9.40,45.67,9.48,45.755 --cache ~/.cache/giro-adda __nessuna__     # adda-1 … adda-3
python3 scripts/piste-rioni.py --scarica --riquadro 9.33,45.745,9.42,45.82 --cache ~/.cache/giro-colle __nessuna__    # campsirago-1 … campsirago-3
```
La carta del territorio (`scripts/mappe.json`) arriva ora da Paderno a Colico: l'acqua è quella di Overture per tutto il riquadro.

I percorsi più mossi dei rioni si cercano con `python3 scripts/cerca-giri.py --cache CARTELLA <tappa>`: cammina a caso sulle vie con un nome,
scarta i rettilinei lunghi e i ritorni sulla stessa via, e disegna le proposte accanto al percorso di adesso (`--uscita CARTELLA`).


```bash
python3 scripts/piste-rioni.py --scarica --riquadro 9.33,45.81,9.42,45.86 --cache ~/.cache/giro-barro __nessuna__
python3 scripts/piste-rioni.py --scarica --riquadro 9.255,45.99,9.37,46.035 --cache ~/.cache/giro-esino __nessuna__
python3 scripts/piste-rioni.py --cache ~/.cache/giro-barro montebarro-1 montebarro-2      # e --cache ~/.cache/giro-esino esino-1 esino-2 esino-3
# poi fondo-strade, diario-strade --solo, territorio-sentinel e tracciati, come per le altre
```

Dove i rami di un tornante passano a pochi metri l'uno dall'altro il terreno scende al ramo di sotto (`tra_rami` in `scripts/larghezze.py`) e la scena
costruisce un **muro di sostegno in pietra** (`Scena.sostegni`): dove la strada è a mezza costa o sopra un altro suo ramo, mai sui ponti veri né sull'acqua.

### Le attività vere lungo le strade (`src/attivita.json`, `src/attivita.ts`)

Negozi e locali veri, anche a pagamento: una voce per attività in `src/attivita.json` (nome, parola dell'insegna, tipo, riga, motto,
indirizzo, lat e lon della porta, tappe, tre colori, date `dal`/`al` per le presenze a tempo). Il gioco cerca il muro più vicino che
guarda la strada e ci mette l'insegna (accesa di notte) e quella a bandiera, il palo del barbiere per i parrucchieri, una bandiera a vela
sul marciapiede, i teli della transenna col nome e il motto, un cartellone «tra … m» un po' prima e il cartiglio quando ci si passa
davanti. Deve stare a meno di 45 m dalla strada di gara. Solo il nome e i colori che l'attività ci dà: niente loghi presi dal web.

### Quanto sono veri i percorsi

Tutte le tappe e il rally seguono vie vere, prese da OpenStreetMap. Cosa cambia rispetto alla realtà:

- **contromano**, a strade chiuse: Pescarenico 378 m, Germanedo 133 m, Centro 124 m, primo settore del rally circa 14 m;
- **zona pedonale**: circa 352 m in Centro (piazze Garibaldi, XX Settembre e Cermenati);
- carreggiata larga almeno 6 m, spigoli delle curve arrotondati di qualche metro, alcune case rifilate dove toccavano la strada;
- quote da un modello del terreno, con un limite di pendenza dove il modello sbagliava;
- nelle gare lunghe e nei rioni 13–16 le case sono disegnate: niente facciate dalle foto né arredo rilevato, che ci sono nelle prime dodici gare;
- in Valsassina altezze e usi delle case sono quelli di OpenStreetMap o stimati (il DBGT della Regione non è stato scaricato per
  quei Comuni); nei tornanti della SP67 la strada taglia l'ansa dell'asse OSM fino a 8 m e lì la pendenza arriva al 14–16 %;
  il tratto Primaluna – Taceno non si corre (trasferimento).

Diario di viaggio (nomi delle vie percorse e foto di strada vere da Mapillary):

```bash
MAPILLARY_TOKEN=MLY|... python3 scripts/diario-strade.py --cache ~/.cache/giro   # scrive public/piste/diario.json
cp .env.example .env.local   # e mettici VITE_MAPILLARY_TOKEN: le foto si aprono nel gioco con MapillaryJS
```

Arredo vero delle strade (lampioni, cartelli, semafori, strisce, insegne… riconosciuti da Mapillary):

```bash
MAPILLARY_TOKEN=MLY|... python3 scripts/strade-mapillary.py   # scrive public/piste/arredo.json
```

Facciate vere, colori degli intonaci e cielo a 360° (dalle foto di Mapillary):

```bash
# altezze, usi, campanili e case mancanti; da rilanciare dopo piste-rioni.py. I pacchetti per Comune (Lecco, Malgrate, Vercurago, Abbadia
# Lariana, Mandello del Lario, Calolziocorte e i dodici della Valsassina) si scaricano dal Geoportale della Lombardia, «Database Geo-Topografico (DBGT)», uno per cartella
python3 scripts/topografia.py --dbgt <cartella>
# larghezze vere delle strade di gara (fra 6 e 10,5 m), dallo stesso rilievo; dopo topografia.py. Con --prova misura e non scrive
python3 scripts/larghezze.py --dbgt <cartella>
MAPILLARY_TOKEN=MLY|... python3 scripts/facciate-mapillary.py   # public/piste/facciate-*.jpg e facciate.json
MAPILLARY_TOKEN=MLY|... python3 scripts/cielo-mapillary.py      # public/piste/cielo-*.jpg e cielo.json
```

Controllo del dicembre 2026: quasi tutti i 411 ritagli erano sbagliati (strada, alberi, parabrezza bagnati). Restano solo dieci pareti buone in Centro
(`facciate-centro.jpg`); per le altre case si usa soltanto il colore vero dell'intonaco. Rilanciando lo script i ritagli vanno riguardati uno per uno.

Colori veri del territorio (satellite Copernicus Sentinel-2) e fondo vero della strada (porfido):

```bash
pip install rasterio pyproj numpy pillow
python3 scripts/territorio-sentinel.py            # public/piste/territorio-<tappa>-lontano.jpg e -vicino.jpg
python3 scripts/fondo-strade.py ~/.cache/giro     # aggiunge «fondo» al JSON della tappa (rifarlo dopo piste-rioni.py)
```

Le immagini Sentinel si leggono a finestre dai COG pubblici su AWS (`sentinel-cogs`, senza account);
la scena è scelta a mano nello script (`SCENA`) guardando le nuvole sopra Lecco. Va citato
«Contiene dati Copernicus Sentinel modificati 2025» (è già nei crediti del gioco).

Le montagne sono un rilievo solo per tutte le tappe, dalle tessere Terrarium (quote ogni 33 m, luce ogni 17 m):

```bash
npm i --no-save sharp
node scripts/monti.mjs ~/.cache/giro     # public/piste/monti-quote.webp e monti-normali.webp
node scripts/monti.mjs ~/.cache/giro valsassina   # il secondo rilievo, per le prove con «monti»: "valsassina"
# poi il rilievo a 10 m sopra a quello: tessere TINITALY 1.1 dell'INGV in <cartella>/dem
python3 scripts/rilievo-10m.py <cartella>     # rilievo e colori dal satellite
python3 scripts/monti-10m.py <cartella>       # public/piste/monti*-quote, -normali e -colori.webp
python3 scripts/laghi-monti.py ~/.cache/giro-garlate/acqua.json   # sempre dopo monti-10m.py: rimette l'acqua nei laghi di Garlate e Olginate
python3 scripts/panorama-cime.py <cartella>   # il panorama della presentazione
```

Un'auto da vicino: `npm run dev` e poi `http://localhost:5173/prove/vetrina.html?f=gerenzone&v=davanti`
(v = davanti, dietro, alto, fianco, muso, coda; `luci`, `notte`, `sterzo`, `sporco`, `colore` per provarne lo stato).

Auto, pubblico, mezzi, dettagli delle case e oggetti di strada nascono con Meshy (image-to-3d, «smart topology», vernice e vestiti in magenta
#E0109A, che il gioco sostituisce col colore scelto) e si preparano così:

```bash
npm i --no-save @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions meshoptimizer sharp
node scripts/auto-meshy.mjs <cartella dei modelli> [nome,nome…]   # public/auto/*.glb e src/auto-misure.json
node scripts/ambiente-meshy.mjs <cartella dei modelli>             # public/ambiente/scena.glb
```

`auto-meshy.mjs` chiude anche i finestrini rimasti aperti nel modello: senza vetro si vedrebbe la strada attraverso l'auto.
Alla fine passa ogni auto da `scripts/auto-compatta.mjs`, che scrive anche `public/auto/telefono/<nome>.glb` (trame a 1024 px,
quelle che il telefono usa davvero: circa 0,3 MB invece di 1) e toglie le normali dei pezzi a facce piatte, che il gioco
rifà uguali (`distesa` in `src/auto.ts`): un terzo dei vertici e circa il 40% di byte in meno anche sul computer.
I modelli nati senza PBR (le cinque ammiraglie) non hanno la trama metallo/ruvidezza: `auto-meshy.mjs` la ricava dai colori,
con i valori delle auto nate con PBR (metallo a zero, ruvidezza da 55 a 105), altrimenti il gioco li vedrebbe di metallo puro.
Con `vernice: 'magenta'` raddrizza la tinta di un magenta troppo blu, che il gioco trasformerebbe in colori bluastri.

`ambiente-meshy.mjs` fa lo stesso per il pubblico e i mezzi (normali piatte tolte) e scrive anche
`public/ambiente/telefono/scena.glb`, con la trama a metà. Un pezzo che non ha la sua cartella si prende com'è dal
`scena.glb` di prima: per aggiungere un modello basta la sua cartella. Se accanto a `model.glb` c'è `rig.glb`
(lo scheletro fatto da Meshy, «rigging»), i pesi delle braccia e della testa passano sui vertici (`_RIG`, `_PERNO`):
li usa lo shader di `src/gente.ts` per far applaudire e alzare le braccia. Prova: `npm run dev` e poi
`/prove/folla.html?f=uomo,donna&auto=6&r=2` (r = reazione, `ossa=1` colora le parti).
Per le auto già fatte basta `node scripts/auto-compatta.mjs [nome,nome…]`; le auto lisce non cambiano.

Un GLB pesantissimo (milioni di triangoli, una trama sola) passa prima da `auto-leggera.mjs`: ne tiene circa 26 000,
rifà la trama guardando l'originale e, con le misure scritte in `scripts/auto-ritocchi.json`, copre targhe e stemmi e
porta la vernice al magenta. Tutto in locale, senza crediti Meshy. Se l'auto nasce con una livrea di tanti colori e scritte
(`"nata": "livrea"`) si rivernicia tutta la carrozzeria, tranne i neri e le zone in `salva`; una pezza può essere un poligono visto di
fianco (`lato`) o di fronte.

```bash
npm i --no-save three watlas three-mesh-bvh          # oltre ai pacchetti qui sopra
node scripts/auto-leggera.mjs <auto.glb> <cartella dei modelli>/<nome>/model.glb [triangoli] [bozza]
```

Un mezzo a tre ruote ha `tre: true` (la ruota davanti sta in mezzo; la quarta che il gioco si aspetta è nascosta lì dentro), un cassone senza fondo si chiude con `pianale`.

Per aggiungere un'auto: `scripts/auto-meshy.mjs` (lunghezza), `src/auto-dati.ts` (nome, fanali), `src/fisica.ts` (guida),
`src/motore.ts` (suono), `src/pilota.ts` (chi la usa in gara), `CLASSI` in `src/auto-dati.ts` (con chi corre), `src/carriera.ts` (come si vince) e la miniatura `public/auto/<nome>.webp`.
La forma va in coda a `FORME`: così le sfide del giorno già uscite non cambiano auto (`PRIME_AUTO` in `src/giorno.ts`).

Senza `VITE_MAPILLARY_TOKEN` il gioco funziona lo stesso: le foto si aprono sul sito di Mapillary.
Il token è il *Client Token* (fatto apposta per stare nelle app), ma non va mai messo su git.

---

## 1. L'idea in breve

**Un giro a tappe dei rioni di Lecco**: ogni tappa è un rione, con un percorso breve sulle sue strade
vere, e lungo la strada si passa davanti alle **cose più belle** del rione. Ogni luogo è una "porta":
passandoci si vede un cartiglio con il nome e una riga di storia (la **citazione**) e si guadagna la
sua cartolina per l'album. Alla fine del giro c'è la classifica generale, come in una corsa a tappe.

- **Cosa si fa:** si guida un'auto da rally urbano (quaranta, inventate), a **strade chiuse** (niente traffico né pedoni),
  come in una corsa in salita o un rally cittadino.
- **Perché si gioca:** tempo di tappa e classifica generale, fantasma del proprio record,
  album delle cartoline dei luoghi, gara tra rioni (ogni giocatore corre per il suo rione).
- **Perché è di Lecco:** i luoghi sono veri e raccontati con fonti verificabili (vedi § 3); dove c'entra,
  la tappa si apre con una frase dei *Promessi sposi* (testo di pubblico dominio).
- **Dove gira:** sul sito, su computer e su telefono, senza installare nulla.

Nome: **«Quel Ramo»**. Direzione: **rally urbano moderno**, Lecco di oggi chiusa per una notte di gara.

## 2. Come funziona una tappa

1. **Partenza:** schermata con il nome del rione, il soprannome dialettale dei suoi abitanti
   (quando c'è una fonte, per esempio gli «Scarpascés» di Castello) e, se c'entra, una citazione.
2. **Percorso:** 1,5–3 km sulle strade del rione (1–3 minuti), con 3–6 **porte dei luoghi**.
3. **Porta del luogo:** passandoci in mezzo compare per 3 secondi, in un angolo, un cartiglio
   (nome + una riga). Non ferma la corsa. Passarla pulita (senza toccare i bordi) dà un piccolo bonus di tempo.
   In gara, prima, c'è la **qualifica**: circa 700 m da soli, il tempo decide il posto in griglia.
4. **Arrivo:** traguardo in rettilineo (`Pista.traguardo`, 55–125 m prima della fine della strada), spazio per
   frenare, parco chiuso e podio in fondo; tempo di tappa, cartoline raccolte, e il **diario di viaggio**: le schede complete dei luoghi
   con foto e fonti, da leggere con calma.
5. **Classifica:** per tappa e generale (somma dei tempi), mensile.

| Modalità | Descrizione | Priorità |
|---|---|---|
| **Campionato** | Tutte le gare in fila, classifica generale | Alta (è il gioco) |
| **Tappa singola** | Una tappa a scelta, per migliorare il tempo con il fantasma | Alta |
| **Tappa del giorno** | Ogni giorno una tappa, un'auto e un meteo uguali per tutti | Media |
| **Rione contro rione** | Ogni giocatore corre per il suo rione; i migliori tempi fanno la classifica tra rioni | Media |
| **Passeggiata in auto** | Senza cronometro, per guardare i luoghi e leggere le schede | Bassa |

## 3. Le tappe e le cose più belle

Fonte principale: le **schede dei rioni del Comune di Lecco scritte dai bambini delle scuole primarie**
(sezione «Cosa c'è di bello da vedere»), più le pagine del nostro sito per Laorca. I percorsi e l'ordine
delle tappe sono una proposta da verificare sulla mappa ❓; i luoghi sono quelli citati dalle fonti.

| Tappa | Rione | Luoghi lungo il percorso | Fonte |
|---|---|---|---|
| 1 | **Santo Stefano** | Chiesa di San Francesco d'Assisi in fondo a Viale Turati (1951, arch. Mino Fiocchi), Cenacolo Francescano, spiaggia del Pradello, partenza dei sentieri dei Pizzetti e del Tecett per il San Martino | Comune, scheda Santo Stefano |
| 2 | **Centro** | Torre Viscontea, Palazzo delle Paure in piazza XX Settembre, Vallo delle mura in via Volta, Municipio del Bovara, Teatro della Società in piazza Garibaldi, Villa Manzoni (monumento nazionale dal 1940) | Comune, scheda Centro e Pescarenico |
| 3 | **Castello** | Palazzo Belgiojoso (Musei civici e Planetario), chiesa dei Santi Gervasio e Protasio in piazza dell'Oro con la fontana di San Giovanni Nepomuceno, chiesa dei Santi Nazaro e Celso con il campanile romanico, ex convento di San Giacomo | Comune, scheda Castello |
| 4 | **Laorca** | Piazza della colonna, la via del ferro lungo il Gerenzone, le grotte, il cimitero sotto la roccia | Pagine del sito (`data/vie.ts`, grotte, storia) |

> **Nel prototipo di Laorca** le porte sono tre luoghi che hanno una posizione verificata nei dati (Piazza Sant'Antonio,
> Grotta di Laorca, Località Pomedo; oggi sono Sant'Antonio, via della Valsassina, Pomedo e via Papa Paolo VI, dove la
> tappa finisce per non passare da via alla Grigna, vietata alle auto) e i cartigli hanno solo il nome: la riga di storia va scritta dalle pagine del sito
> (`riga` in `scripts/tappe.json`). Mancano ancora la piazza della colonna e il cimitero, di cui serve la posizione ❓.
| 5 | **Olate** | Chiesa dei Santi Vitale e Valeria, detta «chiesa di don Abbondio»; la presunta casa di Lucia | italia.it, Wikivoyage ❓ da confermare con la scheda del Comune |
| 6 | **Acquate** (con Malnago, Falghera, Versasio) | Santuario della Madonna di Lourdes (1934, neogotico), Tabernacolo dei Bravi, casa di Lucia in via Lucia, Via dei lavatoi con la «Madonna Lavandaia», Ponte della Tenaglia sul Bione | Comune, schede Acquate e Malnago |
| 7 | **Belledo** | Contrada larga con l'antico lavatoio, chiesetta di Sant'Alessandro (affreschi del 1513), chiesa dei Santi Sisinio, Martirio e Alessandro, case Fiocchi in via Risorgimento | Comune, scheda Belledo |
| 8 | **Pescarenico** | Piazza Padre Cristoforo con la chiesa di San Materno e l'ex convento di fra Cristoforo, piazza Era, le «lucie» sulla riva | Comune, scheda Centro e Pescarenico |
| 9 | **Chiuso** (arrivo sul lago di Garlate) | Chiesa di San Giovanni Battista, «chiesa del Beato Serafino», Museo del Beato Serafino, Casa del Sarto, cappellette del Beato Serafino, resti delle mura di confine tra Milano e Venezia | Comune, scheda Chiuso |

Da aggiungere quando avremo una fonte per ciascuno: **Rancio, Maggianico, Germanedo, Bonacina,
San Giovanni** ❓. Il Comune ha schede anche per altri rioni: vanno cercate e lette prima di scrivere le tappe.

**Citazioni dai *Promessi sposi*** (pubblico dominio), da usare all'inizio delle tappe giuste:
- Centro / lungolago: «Quel ramo del lago di Como, che volge a mezzogiorno, tra due catene non interrotte di monti…» (cap. I).
- Pescarenico: «Addio, monti sorgenti dall'acque, ed elevati al cielo…» (cap. VIII).

**Attenzione alle fonti:** i cartigli si scrivono con parole nostre, citando la scheda (come nel resto del sito);
le foto vanno prese dall'archivio del sito, da Wikimedia Commons con licenza libera o chieste agli autori.
Gli «scudetti» dei rioni del **Palio di Lecco** (disegnati dalle scuole nel 2025) sarebbero perfetti per la
gara tra rioni, ma vanno usati **solo con il permesso del Comune** ❓.

Per costruire ogni tappa servono:
- la linea della strada da **OpenStreetMap** (licenza ODbL, va citata) con la larghezza
  (`width`, `lanes`, oppure una stima per tipo di strada);
- il rilievo (tessere di elevazione Terrarium, come già fa `scripts/terreno-tour.py`);
- gli edifici con sagoma e altezza (OSM `building`, `building:levels`, `height`), come in `data/tour3d.json`;
- per ogni porta: posizione, nome, citazione, foto e fonte, in `data/piste/<rione>.json`.

## 4. Cosa si può riusare da questo sito

| Esistente | Dove | Uso nel gioco |
|---|---|---|
| Rendering 3D con three.js | `components/Crapun3D.tsx`, `components/tour3dScene.ts` | Base della scena, luci, bloom, nebbia |
| Terreno vero | `scripts/terreno-tour.py`, `data/terrain.json` | Rilievo delle piste |
| Strade e case da OSM | `scripts/mappa-tour.py`, `data/tour3d.json` | Generazione delle piste e degli edifici |
| Montagne vere all'orizzonte | `components/crapun3d/skyline.ts` | Sfondo (Resegone, San Martino, Grigne) |
| Ora del giorno e meteo reale | `Crapun3D.tsx` (`todNow`, `fetchWx` con Open-Meteo) | Corsa con la luce e il tempo di adesso |
| Auto d'epoca senza marchi | `components/crapun3d/auto.ts` | Segnaposto finché non arrivano i modelli veri |
| Classifica mensile con controlli | `components/ScoreBoard.tsx`, `app/api/classifica/route.ts` | Tempi per pista, controllo del tempo minimo |
| Archivio di file | `@vercel/blob` (già installato) | Fantasmi (registrazioni delle corse) |
| Foto d'epoca e testi | `data/*.ts` | Cartigli e diario di viaggio della tappa di Laorca |
| Album delle cartoline | `components/crapun3d/cartoline.ts` | Modello per l'album dei luoghi |
| Fotogrammetria Google (3D Tiles) | `3d-tiles-renderer` (già installato) | Solo come sfondo lontano, vedi § 7 ❓ |

## 5. Architettura tecnica

Progetto web autonomo (Vite + TypeScript + three.js 0.187 + postprocessing), senza framework:
lo stesso `dist/` va sul sito e dentro l'app per gli store (Capacitor), senza riscrivere nulla.

```
index.html                 pagina unica
src/main.ts                avvio, stati (menu, via, corsa, arrivo, pausa), telecamere, interfaccia
src/lente.ts               gocce sulla lente e aria che tremola (effetto d'immagine)
src/lucciole.ts            le lucciole di giugno
src/ombra-monti.ts         dove arriva il sole quando è basso (l'ombra dei monti veri)
src/neve-vera.ts           la quota della neve vera sui monti (Open-Meteo, snow_depth in dieci posti)
src/landing.ts             pagina di presentazione: volo sulla città, «Corri», le gare su due carte (Lecco e territorio) con le altimetrie, il podio della classifica a punti, auto (con ?tappa=<id> si salta)
src/rally.ts               prove, settori, equipaggi, tempi dei piloti simulati, note del navigatore, prova in corso
src/rally.json             indice delle gare lunghe, scritto da piste-rioni.py
src/risultati.ts           archivio dei risultati: oggi nel browser, domani un database (vedi § 6)
src/qualita.ts             qualità di partenza secondo il telefono, e il gradino imparato dalle corse precedenti
src/info.ts                finestra «Come si gioca» e crediti, dal menu (?) e dalla presentazione
src/logo.ts, marchio.ts    il logo: «Quel Ramo» a lettere disegnate in scripts/logo.mjs (non un carattere), tracciati generati e SVG che prende il colore del rione
src/tracciati.json         tracciati, chilometri e luoghi del programma (scripts/tracciati.mjs, da rilanciare se cambia una pista)
src/menu.ts                schermata d'ingresso: caricamento e menu (tappa, auto, parco chiuso, meteo)
src/pista.ts               dati della tappa e domande sulla strada (dove sono, quanto è larga, a che quota)
src/fisica.ts              auto a passo fisso 60 Hz: modello a bicicletta, gomme, carichi, freno a mano, transenne
src/scena.ts               cielo con i cumuli, montagne vere, lago con le onde, terreno, strada (righe disegnate
                           dallo shader secondo la larghezza, porfido dove c'è), case, alberi, lampioni, porte,
                           segni delle gomme, fumo, polvere, scintille e scarico
src/auto.ts                carica i modelli e ne fa auto: vernice, numero, fanali, polvere e bozzi nello shader
src/auto-dati.ts           le 53 auto: nome, descrizione, dove stanno i fanali (misure in auto-misure.json)
src/evento.ts              l'allestimento della gara: portali, LED, cordoli, torri faro, bandiere, fumogeni
src/arrivo.ts              il traguardo: traliccio col cronometro, cronometristi, tribunetta, podio di legno con le coppe,
                           bandiere del rione, gazebo, ambulanza e carro attrezzi
src/gente.ts               pubblico, mezzi, cipressi, pezzi di case e oggetti di strada in un solo BatchedMesh; il pubblico
                           si muove nel vertex shader (testa che segue l'auto, applausi, braccia alzate, chi si sporge,
                           bandiere, festa all'arrivo), apre l'ombrello con la pioggia e mette il giaccone con la neve
src/folla-audio.ts         brusio, applausi e boato del pubblico secondo quanta gente c'è vicino, le ore dei campanili e i fuochi in
                           lontananza (niente campane né scoppi forti all'arrivo: davano fastidio)
src/isola.ts               l'Isola Viscontea
src/uccelli.ts             gli uccelli del lago, dei versanti e della strada
src/transenne.ts           le protezioni che si piegano dove si urta
src/bordi.ts               fuori dai paesi: banchina di ghiaia e guardrail sopra le scarpate
src/fumo.ts                il fumo dei camini d'inverno
src/cime.ts                le otto cime della presentazione
src/classifica.ts          la classifica in rete (Supabase)
src/punti.ts               i punti di gare e coppe
src/premi.ts, pezzi.ts, officina.ts   i premi per l'auto: quali e come si vincono, come sono fatti, il pannello per montarli
src/scie.ts                          le scie luminose dei fanali di dietro
src/gallerie.ts                      gallerie vere della gara 40: tubo, lampade, SOS, ventilatori, portali, luce dentro
src/radio.ts               la radio dell'auto
src/duello.ts              la corsa in diretta contro un amico
src/carriera.ts            le auto da vincere: quali, dove e quante mancano
src/giocatore.ts           il pilota di chi gioca: volto, nome, classifica automatica
src/trasferisci.ts         il link che porta il profilo su un altro apparecchio
src/contatti.ts            a chi scrive chi vuole comparire nel gioco
src/rivali.ts              i venti piloti: volti, battute e il conto con chi ce l'ha con te
src/fuochi.ts              i fuochi d'artificio di chi vince una coppa, tutti nello shader
src/strada-viva.ts         balconi, portoni, fioriere, tende dei negozi, tavolini, scooter, comignoli, antenne, auto in sosta
src/case.ts                le case: tipo scelto da uso vero, area e altezza (persiane, tapparelle, condominio, capannone, pietra,
                           rimessa), finestre sempre intere, tetti col colmo o piani; sui pendii almeno un piano a monte
src/suolo.ts               giardini, cortili e sottobosco ricavati da case e vie vere; boschi, filari, siepi e muretti
src/monti.ts               le montagne vere: maglia a raggiera, bosco e calcare secondo la pendenza
src/arredo.ts              lampioni, cartelli (codice della strada), semafori, strisce e insegne visti da Mapillary
src/territorio.ts          trame Sentinel-2 del territorio, onde del lago, dettaglio dell'erba sopra le foto
src/trame.ts               trame disegnate al volo (asfalto e porfido con normal map, marciapiede, facciate, coppi…)
src/effetti.ts             N8AO (media e alta, caricato a parte), bloom, SMAA, tonemapping AgX, colore, vignettatura;
                           in leggera niente composer (si disegna diretto); qualità automatica (`Fluidità`)
src/audio.ts               mix e suoni: motori (anche degli avversari, spazializzati), gomme, vento, urti, ambienza
src/motore.ts              un motore per forma d'auto (cilindri, giri, timbro) e il cambio automatico a 4 marce
src/motore.worklet.js      sintesi del motore campione per campione (AudioWorklet, caricato da un blob)
src/comandi.ts             tastiera, gamepad, pulsanti touch
src/lago.ts                l'acqua (riflesso dei monti cercato sul rilievo, fondale), le luci delle sponde, le vele e il battello
src/pausa.ts               schermata di pausa: comandi, telecamera, audio, mappa e posizione (anche da tastiera e gamepad)
src/replay.ts              registrazione di tutte le auto, regia delle telecamere e comandi del replay
src/fantasma.ts            registrazione e riproduzione della corsa migliore (nel browser di chi gioca)
src/pilota.ts              i piloti del computer: traiettoria, frenate, sorpassi, retromarcia se incastrati,
                           ritmo ed elastico secondo il livello, in «Facile» lasciano passare
src/assistenza.ts          livelli di difficoltà e aiuti: sterzo vicino alle transenne, frenata
                           automatica, ritorno in strada (lo usano anche le simulazioni)
src/curve.ts               curve strette segnalate: frecce sull'asfalto e cartelli a chevron sulle transenne
src/memoria.ts             record, album e preferenze nel browser (se la memoria manca, si gioca lo stesso; se è piena fa posto togliendo i fantasmi)
src/riserva.ts             la copia di riserva del profilo in IndexedDB, rimessa da sola se localStorage perde il pilota
src/archivio.ts            IndexedDB «quel-ramo»: fantasmi dei record, replay dei record, riserva del profilo
public/trame/              onde del lago (normal map di three.js, MIT)
prove/vetrina.html         un'auto da vicino, per provarla (solo con npm run dev)
prove/folla.html           il pubblico in fila, con i movimenti dello shader (solo con npm run dev)
scripts/auto-meshy.mjs     da un modello Meshy a un'auto del gioco
scripts/auto-leggera.mjs   da un GLB di milioni di triangoli a un modello leggero (ritocchi in auto-ritocchi.json)
scripts/ambiente-meshy.mjs pubblico, mezzi, cipressi, pezzi di case e oggetti di strada in un solo file
scripts/monti.mjs          le montagne intorno a Lecco da Terrarium, una volta sola per tutte le tappe
scripts/rilievo-10m.py     rilievo TINITALY a 10 m e Sentinel-2, base dei due script qui sotto
scripts/monti-10m.py       le montagne del gioco a 10 m, con i colori veri
scripts/monti-largo.py     il rilievo largo (80 km, 78 m) oltre il bordo dei monti fini: niente righe all'orizzonte
scripts/panorama-cime.py   il panorama delle cime nella presentazione
scripts/doppia-carreggiata.mjs  Belledo: le due carreggiate alla stessa quota e senza toccarsi
scripts/piste-rioni.py     da Overture Maps (OSM) + Terrarium a public/piste/<tappa>.json
scripts/topografia.py      altezze, usi e volumi mancanti delle case dal Database Geo-Topografico regionale
src/auto-grande.ts         la finestra con l'auto grande da girare, dalla presentazione
src/invito-schermo.ts      l'invito allo schermo intero sul telefono
src/pilota-grande.ts       la scheda di un pilota del computer, dalla presentazione (carattere, frasi, garage, duelli con te)
src/detti.ts               i detti lecchesi dei cartelloni, con la traduzione
scripts/territorio-sentinel.py  colori veri del territorio da Sentinel-2 (COG su AWS)
scripts/larghezze.py       larghezza vera delle strade di gara dallo stesso rilievo
scripts/fondo-strade.py    tratti di porfido/cubetti (OSM paving_stones) nel JSON della tappa
scripts/tappe.json         punti di passaggio e porte dei luoghi di ogni tappa
scripts/rally.json         percorsi, settori e porte delle gare extra (17–20)
public/piste/*.json        una tappa per file (Laorca: 0,7 MB, si scarica solo quando serve)
```

**Scelte fatte nel prototipo** (diverse dalla proposta iniziale):
- **Fisica scritta a mano** invece di Rapier: per una strada a transenne basta un modello «a bicicletta»
  con le gomme, è deterministico (fantasma identico) e non pesa nulla da scaricare. Rapier resta un'opzione
  se un giorno servono salti, ribaltamenti o urti tra auto.
- **Dati da Overture Maps** (che contiene OpenStreetMap) letti direttamente dai file Parquet pubblici su AWS,
  perché il server Overpass non era raggiungibile. Il percorso si calcola sul grafo delle strade vere
  passando per i punti di `tappe.json`.
- **Poche immagini da scaricare**: trame disegnate su canvas, suoni sintetizzati; da scaricare solo le foto
  vere (facciate, cielo, territorio: 0,2–0,6 MB per tappa) e le onde del lago (70 kB).
- **Auto da modelli glTF** su misura (Meshy): circa 1 MB e 20–25 000 triangoli l'una (Gertrude 38 000), scaricate solo quando servono;
  sui telefoni le trame si dimezzano.
- **Qualità**: in bassa («Leggera», quella dei telefoni) niente composer (niente N8AO, bloom, SMAA: si
  disegna diretto col tonemapping AgX di three.js), niente nuvole, niente ombre in tempo reale (resta l'ombra
  morbida sotto le auto), montagne con una maglia più larga (la luce resta quella fine); in media N8AO a mezza risoluzione
  (non sui telefoni), alberi più leggeri, ombre ridisegnate un fotogramma sì e uno no; in alta tutto.
  Numeri misurati con SwiftShader (chiamate di disegno / triangoli, ombre comprese, iPhone 13 emulato):
  media ~85 / ~0,35 M, leggera ~65–75 / ~0,23–0,25 M (prima del lavoro sui telefoni: ~125 / ~0,49 M).
  Dopo montagne, dettagli delle case e vita di strada, misurato con Chrome su un Mac (chiamate / triangoli):
  alta ~110 / 0,9–1,35 M, media ~70–110 / 0,45–0,67 M, leggera ~45 / ~0,28 M. Con boschi, siepi e case nuove
  (tappa di Chiuso): alta ~120 / 1,5–1,8 M, media ~70–120 / 0,5–1,1 M, leggera ~45 / ~0,33 M, sempre a 60 al secondo. Su un telefono vero è ancora da provare ❓.

### Difficoltà e guida assistita (`src/assistenza.ts`)

Tre livelli nelle ⚙ Impostazioni (valgono dalla partenza successiva; per le prove anche
`?livello=facile|normale|esperto`). In nessuno l'auto fa le curve da sola.

| | Facile (predefinito col dito) | Normale (predefinito sul computer) | Esperto |
|---|---|---|---|
| Aiuto allo sterzo | solo vicino alle transenne e mentre si sterza | no | no |
| Frenata automatica prima delle curve | sì | no | no |
| Transenne | morbide | si perde velocità | dure, si rimbalza |
| Urti tra auto | il giocatore pesa 2 volte | un po' gentili | veri |
| Controllo di stabilità | pieno | pieno | ridotto (0,6) |
| Ritorno in strada da solo | dopo 2 s fermo | dopo 2,5 s | dopo 3,5 s |
| Avversari | lenti in curva, aspettano e lasciano passare | un po' più lenti in curva, elastico | al limite, quasi senza elastico |

- **Frenata automatica:** stesso calcolo dei piloti (curvatura nei 70 m davanti, aderenza del meteo); sul
  cruscotto si accende la spia «curva». Nelle impostazioni si accende o si spegne in ogni livello.
- **Gas automatico:** acceso di serie sui telefoni e sui tablet: si sterza soltanto, il pulsante del gas
  sparisce e il freno (più grande) toglie il gas. Si spegne nelle impostazioni.
- **Ritorno in strada:** se l'auto non avanza (ferma, incastrata, al contrario) l'auto torna in mezzo alla
  strada con una dissolvenza; se si torna due volte nello stesso punto la si mette 10 m più avanti (tornanti
  impossibili nei dati). Sempre a mano col pulsante ↺ in alto o col tasto T.
- **Curve segnalate (`src/curve.ts`):** prima delle curve con raggio sotto i 17 m tre frecce dipinte
  sull'asfalto (si leggono dalla camera dall'alto) e cartelli rossi a chevron sulle transenne all'esterno
  (si leggono da dietro); gialle le curve da rallentare, rosse sotto gli 11 m.
- **Camera:** dall'alto guarda anche dove va la strada più avanti (anticipa la curva) e sale fino a 7 m in
  più nei tratti tortuosi; da dietro segue più calma.
- **Misure** (29 dicembre 2026, solo gas e sterzo mai toccato): prima a Laorca si arrivava in 136 s contro i
  134 di chi guida bene. Ora in Normale ce ne vogliono 187, per più di metà del tempo contro le transenne.

### Comandi e urti (`src/fisica.ts`, `src/comandi.ts`)

- **I comandi si leggono a ogni passo di fisica** (60 al secondo), non a ogni fotogramma: l'auto risponde uguale a 30, 60, 120 e 144 Hz. Ruote, rollio e
  beccheggio si disegnano fra un passo e l'altro come la posizione; la camera trema con un'onda continua, non a numeri casuali.
- **Volante di chi gioca** (`VOLANTE`): la corsa intera dello sterzo vale a ogni velocità, la traiettoria segue il muso e col volante in fondo si rallenta.
  Prima, a 80 km/h, tenere premuto mezzo secondo girava l'auto di 140 gradi. I piloti del computer guidano come prima, con gli stessi tempi.
- **Urti fra auto**: scatole con la lunghezza e la larghezza vere di ogni modello; la lamiera si schiaccia in qualche passo invece di scattare, la spinta agisce sul
  punto toccato, le gomme scivolano per un attimo (`sbandata`, a metà per chi gioca) e il pilota colpito alza il piede. Affiancati, i piloti si lasciano spazio.
- A cronometro l'auto è uguale in tutti i livelli (`aiutiDi`), perché i tempi vanno nella stessa classifica.

### Fisica di guida (proposta iniziale; vedi sopra cosa si è fatto)

- **Rapier** (`@dimforge/rapier3d-compat`, WebAssembly) con il suo
  `DynamicRayCastVehicleController`: quattro ruote a raggi, molle e ammortizzatori,
  aderenza diversa su asfalto, pavé, erba e bagnato.
- Comportamento **"arcade credibile"**: trasferimento di carico e sbandate controllabili,
  aiuti alla guida regolabili (sterzo assistito e frenata automatica in curva su telefono).
- Passo fisso a 60 Hz e input registrati: il fantasma si rigioca identico, ed è anche la base
  per un controllo anti-trucco più serio in futuro (rigiocare la corsa sul server).

### Grafica

- Materiali PBR, cielo HDRI e texture **CC0 da Poly Haven** (già usate nel Crapun 3D).
- Ombre a cascata vicino all'auto, nebbia di distanza, bloom per fari e lampioni.
- Strada bagnata con riflessi quando piove davvero (meteo reale), fari accesi di notte.
- **Livelli di dettaglio**: la pista divisa a tratti caricati man mano, edifici lontani semplificati,
  qualità scelta da sola misurando i primi secondi di gioco.

**Caratteri.** Un carattere solo, Barlow Condensed. Il corsivo nerissimo (900) è per titoli, numeri e pulsanti; elenchi, nomi e testi
stanno a 600 o 800 diritto. La presentazione ha una barra in alto con le sezioni (Gare, Luoghi, Premi, Tempo, Auto), che scende dopo la prima schermata;
nella prima schermata le auto corrono davanti alla camera. Le sue foto (`public/landing/`) sono riprese dal gioco: se cambia molto la grafica, vanno rifatte.
I pesi sono quattro: 900 corsivo; 800 per nomi e pulsanti secondari; 600 per elenchi, voci da toccare e scritte sopra la scena;
500 per descrizioni e testi piccoli su fondo pieno.

### Meteo e ora (`src/meteo.ts`)

Nel menu si sceglie (e si ricorda) il tempo della tappa: 📍 **Adesso a Lecco** (di serie, il tempo vero), ☀️ Sole,
🌇 Tramonto, 🌫️ Nebbia, 🌧️ Pioggia (con qualche lampo), 🌙 Notte, ⛈️ Temporale di notte, 🌨️ Neve, ❄️ Notte con neve,
oppure 🎲 A caso. Per le prove: `?meteo=vero` (o `notte`, `pioggia`, `nottePioggia`, `neve`, `notteNeve`, `tramonto`,
`nebbia`, `caso`).
- **Adesso a Lecco (`src/meteo-vero.ts`):** per ogni tappa il meteo di adesso da [Open-Meteo](https://open-meteo.com/)
  (gratuito, senza chiave, CC BY 4.0: «Meteo: Open-Meteo.com» sotto i pulsanti del meteo e nei crediti) nel punto di
  partenza, con latitudine, longitudine e quota (da `origine` e dal primo punto di `percorso` in `public/piste/*.json`):
  dai 200 m del Centro e di Pescarenico ai 350 e più di Rancio e Laorca. A Open-Meteo vanno solo coordinate e variabili.
  - **Traduzione:** codici WMO (nebbia 45/48, pioviggine e pioggia, neve, temporale da 95); pioggia o neve le decide la
    temperatura alla quota della partenza (sotto 1 °C neve, sopra 3 °C pioggia, in mezzo quanta acqua arriva come neve):
    con lo zero termico basso nevica a Laorca e piove in Centro. Notte prima dell'alba e dopo il tramonto veri (più un
    quarto d'ora di crepuscolo), tramonto nell'ora prima del tramonto vero. Cielo coperto di giorno = la «nebbia» con la
    foschia della visibilità vera; di notte nuvole che coprono stelle e luna, nebbia notturna grigia.
  - **Sfumature** (`Sfumature` in `meteo.ts`, nessuna condizione nuova): foschia dalla visibilità (densità = 1,98 / metri),
    gocce e fiocchi da mm/h (quanti, quanto fitti, cielo più scuro con l'acquazzone), vento da velocità e direzione
    (bandierine, chiome, lago, pioggia di traverso), nuvole dalla copertura (e dai tre strati: basse, medie, alte), asfalto bagnato e meno aderente se ha piovuto
    nell'ultima ora, lampi del temporale. `meteo.imposta(c, sfumature?, opzioni?)`; senza le ultime due è come prima.
  - **Cambia in corsa:** si chiede anche l'orario delle prossime ore. Se fra 20 e 90 minuti il tempo cambia davvero
    (smette di piovere, arriva la nebbia, viene buio), dopo 12 s di corsa sfuma piano in 45 s verso la condizione
    seguente: un'ora vera accelerata. Se non cambia niente, la giornata resta viva lo stesso: schiarite, raffiche (dal
    dato delle raffiche), pioggia che cresce e cala, banchi di nebbia. Il cambio è una miscela continua degli aspetti
    (`mescolaVivo`): solo uniformi e colori. Le luci che serviranno restano accese a zero dall'inizio e la condizione
    d'arrivo si compila nel menu e alla partenza (`renderer.compile`), quindi in corsa nessuno shader nuovo.
  - **Senza rete** (o con un errore, o nell'artifact dove la CSP blocca le richieste): in silenzio una condizione
    plausibile per l'ora e il mese veri (notte d'inverno dopo il tramonto, mattine d'inverno grigie). Il menu non aspetta
    mai: si disegna con la cache o la stima e si aggiorna quando arriva la risposta (chi aspetta, al più 3 s). Cache di
    10 minuti per frazione in `localStorage` (`giro.meteoVero.<tappa>`); il service worker non tocca Open-Meteo.
  - **Sfide e rally:** nella «sfida un amico» vale il meteo del link; nelle gare lunghe il tempo della partenza (con le sue
    sfumature, salvate nella prova in corso) resta fisso fino alla fine, senza cambi; la sfida del giorno ha il suo.
  - **Per gli altri moduli** (per esempio la sfida del giorno):

    ```ts
    import { meteoVero } from './meteo-vero'
    const m = await meteoVero('laorca') // non fallisce mai, risponde entro 3 s circa
    m.condizione   // 'neve' | 'pioggia' | … (Condizione di meteo.ts)
    m.sfumature    // { visibilita, precipitazione, vento, ventoDa, raffiche, nuvole, bagnato, lampi } per meteo.imposta
    m.temperatura  // °C alla quota della partenza, null nella stima
    m.descrizione  // «neve leggera»; m.icona '🌨️'; testoMeteoVero(m) → «Laorca adesso: 1 °C, neve leggera»
    m.poi          // { condizione, sfumature, descrizione, traMinuti } se nella prossima ora cambia, altrimenti null
    m.fonte        // 'open-meteo' (anche dalla cache) o 'stima' (senza rete: ora e mese veri)
    ```

    Anche `meteoVeroSubito(id)` (solo cache o stima, senza aspettare) e `meteoVeroInArrivo(id)` (aspetta la rete fino a
    12 s, `null` se non arriva). Tappe: quelle di `indice.json` e i settori delle gare lunghe (`lario-1` … `lario-5`, `valsassina-1` … `valsassina-7`, `resinelli-1` … `resinelli-3`, `garlate-1` … `garlate-5`, `manzoniana-1` … `manzoniana-4`, `barro-1` … `barro-3`, `morterone-1` … `morterone-4`, `onno-1` … `onno-3`, `carenno-1` … `carenno-4`, `annone-1` … `annone-4`).
- **Il profilo non si perde** (`src/memoria.ts`, `src/riserva.ts`): localStorage ha circa 5 MB e i fantasmi dei record
  pesano (100 KB una gara di città, molto di più i settori lunghi). Prima, a memoria piena ogni scrittura falliva in
  silenzio: il pilota nuovo non si salvava e un recupero poteva restare a metà. Adesso i fantasmi hanno un tetto di
  1,5 milioni di caratteri in tutto (dove restano lì: senza IndexedDB); se lo spazio finisce lo stesso, si tolgono i fantasmi più pesanti e si riprova.
  Le chiavi del profilo (le stesse del link «Porta il pilota») hanno una copia in IndexedDB, aggiornata poco dopo ogni
  cambio e quando si esce dall'app: se all'apertura localStorage non ha il pilota e la copia sì, si rimettono le chiavi
  che mancano e si ricarica (una volta sola per sessione; un pilota nuovo fatto nel frattempo non si tocca). Si chiede
  anche `navigator.storage.persist()`, che ai giochi installati di solito viene dato. Su iPhone l'app sulla schermata
  Home ha una memoria sua, separata da Safari: il pilota fatto in Safari lì non c'è, e si porta col link o col recupero.
- **La neve vera sui monti** (`src/neve-vera.ts`): la quota della neve su Grigne, Resegone, Legnone e gli altri monti
  non è più fissa per stagione. Una sola richiesta a Open-Meteo chiede lo spessore della neve al suolo (`snow_depth`) in
  dieci posti veri, dal lungolago alle cime; la quota è quella sopra la quale almeno tre celle su quattro hanno 5 cm di
  neve (mai sotto i 400 m). Resta tre ore in cache; senza rete resta la quota della stagione (`stagioni.ts`).
- **Riflessi e fumo misurati**: nel cielo usato per i riflessi il disco del sole è tenuto basso (il sole sulla lamiera
  lo dà già la luce diretta), così col sole davanti le carrozzerie lucide non si bruciano di bianco. Il fumo delle gomme
  esce solo quando la gomma gira a vuoto davvero, più leggero; lo sbuffo dello scarico al minimo e in partenza è più raro.
- **Davanti all'obiettivo** (`src/lente.ts`, `src/effetti.ts`): sotto la pioggia, nella vista da dietro e nelle riprese
  vicine del replay (a bordo, sulla ruota, al seguito), le gocce si posano sulla lente, deformano quello che c'è dietro e
  scivolano via, tirate in lungo quando si va forte. Col caldo vero (dai 25 °C, pieno sui 31, col sole nelle ore calde)
  l'aria tremola lontano, sotto l'orizzonte. Nel replay le inquadrature da bordo strada, davanti e sulla ruota mettono a
  fuoco la propria auto e sfocano il resto. Solo in qualità media e alta (col composer); i passaggi si spengono quando
  non servono. Non c'è una vista dall'abitacolo, quindi niente tergicristalli.
- **Le lucciole** (`src/lucciole.ts`): da fine maggio a metà luglio, di notte col tempo asciutto, la lucciola italiana
  (Luciola italica) a gruppetti sui prati e ai margini dei boschi lungo la strada, dove la foto del satellite vede verde
  (in paese poche): lampi brevi verde giallo, quasi uno al secondo, con qualche pausa. Non nella qualità minima.
- **Brina e ghiaccio** (`src/meteo.ts`, `BRINA`): con la temperatura vera di Open-Meteo alla partenza, nelle notti
  fredde (da +1,5 °C in giù, piena sotto i −2,5) prati, tetti, marciapiedi e chiome si coprono di un velo di cristalli,
  che resta fino a tarda mattina (col gelo vero tutto il giorno all'ombra) e si scioglie prima dove batte il sole (l'ombra
  dei monti). Sulla strada le auto la tengono via: resta sul bordo, e all'ombra ci sono chiazze di ghiaccio scuro e
  lucido, con un po' meno presa (−6 %). Senza rete (stima) niente brina.
- **Il sole dietro i monti** (`src/ombra-monti.ts`): col sole basso i monti veri lo coprono prima del tramonto (a Lecco,
  d'inverno, dietro il Barro e il Cornizzolo a metà pomeriggio). Su una griglia di 64 × 64 punti per 18 km intorno alla
  tappa si cerca, lungo il rilievo verso il sole, la quota sotto la quale il sole non arriva; la griglia si rifà a pezzi
  quando il sole si sposta di mezzo grado. Gli shader di terreno, case, boschi e monti la leggono da una trama: la
  città e il lago vanno in ombra mentre le cime restano accese; auto e gente prendono il sole del punto dove sta la
  propria auto. Spento nella qualità minima.
- **Versanti ripidi da vicino** (`src/scena.ts`, terreno vicino): dove il pendio supera i 45° circa o la strada è
  tagliata nel monte, non più una tinta unica ma il calcare grigio a banchi delle Grigne e del Resegone, disegnato
  sulla parete: giunti degli strati, fessure, colate scure dell'acqua, ruggine e muschio sulle cenge, con la grana fine
  che da lontano sparisce. Dove la foto del satellite vede verde il pendio ripido è bosco: sottobosco di foglie e terra
  con gli spuntoni di roccia.
- **Le ombre delle nuvole** (`src/meteo.ts`, `GLSL_OMBRE`): col sole, i cumuli (la copertura bassa vera di Open-Meteo)
  fanno ombra su montagne, prati, strade e tetti. È uno strato di nuvole verso i 1500 m che il vento vero porta, visto
  lungo la direzione del sole (col sole basso le ombre cadono lontano); toglie la luce del sole e un po' di quella del
  cielo. Col cielo sereno o tutto coperto non ci sono; nella qualità minima sono spente.
- **Stelle più giuste** (`src/meteo.ts`): il limite di magnitudine segue la scala di Bortle, circa 4,7 in riva al lago
  (cielo di città) e 6,2 sopra i 1100 m; la foschia leggera di ogni notte non spegne più le stelle, solo quella vera.
- **Il podio della classifica a punti nella presentazione** (`src/landing.ts`): dopo la sfida del giorno, staccata da
  lei con la cresta dei monti del marchio chiara che sale dal nero, una fascia chiara con l'etichetta «Classifica» e i
  primi tre della classifica a punti (`classifica_punti` con `p_quanti: 3`, la prima scheda della classifica online:
  posto × livello, le coppe il triplo, il migliore di ogni gara), volti, nomi e punti sul podio 2-1-3 (il primo in rosso,
  gli altri in nero), e quanti piloti sono in classifica. Si chiede solo quando la fascia sta per vedersi; toccando il
  podio o «Classifica completa» si apre la classifica. Senza rete, senza piloti o senza Supabase la fascia non compare.
- **Fantasmi e replay del record in IndexedDB** (`src/archivio.ts`): i fantasmi non stanno più in localStorage ma
  nell'archivio (Float32Array, 4 byte a numero), caricati tutti all'apertura: `leggiFantasma` resta sincrono. Alla prima
  apertura quelli vecchi (`giro.fantasma2.<tappa>`) si copiano, tenendo il tempo migliore se c'è già, e il vecchio si
  toglie solo a copia scritta; senza IndexedDB (navigazione privata, browser vecchi) tutto resta in localStorage come prima.
  A ogni record a cronometro si salva anche il replay: la sola auto di chi gioca, trenta campioni al secondo, tre secondi
  oltre il traguardo (circa 300 KB per una gara di città), con l'auto e il colore di quel giorno. Nel menu, accanto al
  record, «▶ Rivedi» lo riapre con le riprese del replay (gli avversari non ci sono) e poi torna al menu con l'auto di
  adesso. Non nel rally, nelle coppe, nelle sfide e nella sfida del giorno.
- **Cielo:** di giorno e al tramonto quello di Sky.js; con nuvole, nebbia e di notte un cielo disegnato
  (coperto che scorre, stelle che tremolano, luna con l'alone, lampi). Col bel tempo le nuvole sono tre strati, con le
  coperture vere di Open-Meteo (`cloud_cover_low`, `_mid`, `_high`): cumuli staccati in basso, altocumuli a fiocchi
  («pecorelle») a banchi, cirri a fili tirati dal vento in quota, che se fitti fanno il velo lattiginoso e tolgono un
  po' di sole. Scorrono verso dove soffia il vento vero, più veloci in quota; col sole basso le nuvole alte si accendono
  d'arancio. Senza i dati (stima, sfide) gli strati si ricavano dalla copertura totale. Da quel cielo si genera anche
  l'ambiente dei riflessi: la foto Mapillary è diurna e di notte non si usa.
- **Notte:** lampioni accesi con pozze di luce finte sotto ognuno (una sola geometria, in somma) più 4–6 luci
  vere sui lampioni più vicini al giocatore, che si spengono piano quando escono dal gruppo; finestre accese
  a caso (sul vetro delle facciate disegnate, sulle parti scure di quelle fotografiche); faro vero
  (SpotLight) per il giocatore e coni finti sull'asfalto per gli avversari; luci di posizione sempre accese.
- **Pioggia:** gocce in uno shader (una scatola che segue la camera, nessun calcolo sulla CPU), di lunghezza e forza diverse, a scrosci,
  inclinate dal vento e dalla velocità; più fitte col temporale. Asfalto scuro
  e lucido con pozzanghere a chiazze che riflettono e fanno i cerchi, lago più scuro e mosso, spruzzi dalle
  ruote, gocce sullo schermo nella vista da dietro (solo qualità alta), suono in `src/pioggia-audio.ts`
  (fruscio, picchiettio, tuoni) sul bus dell'ambienza di `audio.ts`.
- **Neve:** fiocchi di taglie diverse che ondeggiano e fanno mulinelli, sfocati vicino all'occhio; coltre con dossi e chiazze sottili, neve sui tetti, sui marciapiedi, sui prati e sulle montagne
  (secondo la normale verso l'alto), strada scura con neve ai bordi e due solchi puliti, tracce chiare,
  foschia fitta, suono ovattato (`audio.ovatta`) e vento basso.
- **Vento:** raffiche che attraversano il bosco (`GLSL_VENTO` in `src/meteo.ts`): si piegano gli alberi e la foresta, l'erba, le bandierine e
  il fumo dei camini; quando tira forte volano le foglie. Forza e direzione sono quelle vere col tempo di adesso.
- **Guida:** `fondoStrada.aderenza` in `src/fisica.ts`: ×0,85 con la pioggia, ×0,7 con la neve, ×0,95 con la
  nebbia (si frena anche più lungo); i piloti del computer vanno più piano in curva. Con l'aiuto alla guida
  tutte le auto arrivano in fondo a tutte le tappe (prove `gara` e `goffo` con le tre aderenze).
- **Telefono e qualità bassa:** niente luci vere oltre il faro del giocatore, pioggia e neve più rade
  (3400 gocce invece di 5200–7600), niente gocce sullo schermo.

### Auto

- Fatte: **quaranta auto** (`src/auto-dati.ts`), inventate, quasi tutte moderne, con nomi di torrenti, venti e monti di Lecco e dei
  *Promessi sposi*. Ognuna guida a modo suo (`CARATTERISTICHE` in `src/fisica.ts`) e ha il suo motore (`src/motore.ts`).
- **Mai nomi commerciali, loghi o stemmi.** Otto vengono da modelli forniti dall'autore del gioco (Pattuglia,
  Renzo, Lucia, Agnese, Griso, Varrone, Gertrude, Tonio): i marchi sono tolti, ma le forme **ricordano auto vere** ❓ da valutare prima di pubblicare.
- In gara si consumano: la polvere si posa (soprattutto in basso) con la strada fatta e le sgommate, ogni
  urto contro le transenne lascia un bozzo graffiato (fino a quattro), la scocca molleggia sulle gobbe.
  Tutto nello shader della vernice e in una molla: niente geometria in più. Gli avversari cambiano auto a ogni tappa.
- Personalizzazione: colore, numero di gara, adesivo del proprio rione.

### Audio

Tutto sintetizzato, nessun file da scaricare (`src/audio.ts`, `src/motore.ts`, `src/motore.worklet.js`).
- **Motore:** un albero motore virtuale; ogni cilindro scoppia al suo angolo (bicilindrico a 360° per la
  Pulcina, quattro in linea a 180° per le altre) con piccole differenze tra cilindri e tra un ciclo e l'altro,
  da cui le armoniche di ordine metà. Poi tubo di scarico risonante, marmitta, aspirazione, rumore di
  combustione che cresce col gas, borbottio e scoppiettii in rilascio, formanti della carrozzeria, saturazione
  morbida. Ogni forma ha cilindri, giri massimi, rapporti e timbro suoi.
- **Ruote:** girano col raggio vero di ogni modello (prima tutte come se fossero da 29 cm, le grandi giravano troppo in fretta). Da un
  fotogramma all'altro una ruota non gira più di 0,45 rad, altrimenti l'occhio la vede ferma o all'indietro; oltre, un disco sfumato sul
  cerchio fa il mosso delle foto. Col freno a mano le ruote dietro si fermano davvero mentre quelle davanti girano.
- **Partenza:** al verde il motore sale al volume pieno in tre secondi, con gli acuti della frizione che slitta smorzati; il semaforo suona
  piano, più grave e con l'attacco morbido. Il mix in gara sta intorno a −20 dBFS e non tocca più il limitatore (misurato con la registrazione dell'uscita).
- **Giri e marce:** la fisica dà solo la velocità; `Cambio` ricava giri e marcia (4 marce, frizione che slitta
  in partenza, taglio del gas in cambiata, colpo di gas in scalata, limitatore). La marcia del cruscotto è questa.
- **Contorno:** stridio su asfalto, raspare e battito dei cubetti sul porfido (`fondo` della tappa), vento,
  urti di lamiera secondo la forza, fischio della retromarcia, lago e brusio lontano (coperti dal motore
  quando si va forte). Le auto del computer si sentono con volume, panorama stereo, un leggero Doppler
  e lo stridio delle loro gomme; oltre 150 m la voce non calcola nulla.
- **Eco tra le case:** all'inizio della tappa un raggio a destra e a sinistra di ogni punto del percorso trova
  la parete più vicina tra gli edifici (~15 ms). Due ritardi, uno per lato, rimandano motore e gomme con il
  tempo di andata e ritorno fino al muro; con case da tutte e due le parti si rimbalzano il suono (vie strette).
- **Vista:** con la telecamera alta il motore arriva più morbido e più piano, e l'eco pesa un po' di più.
- **Per il meteo:** `audio.suAvvio(fn)` dà contesto, bus dell'ambiente e del gioco e i rumori già pronti
  (`BusMeteo`); `audio.bagnato(0…1)` fa soffiare le gomme sull'acqua e le fa stridere meno;
  `audio.ovatta(0…1)` chiude piano gli acuti di tutto il mix (neve); `audio.sospendi(sì)` ferma il contesto.
- **Misura:** acuti ammorbiditi, compressore e limitatore finali; pausa e menu fanno tacere le auto, il tasto
  🔊 spegne tutto e sospende il contesto (anche quando la pagina è nascosta). Senza AudioWorklet (pagina non
  sicura, browser vecchi) si ripiega su un oscillatore con le armoniche del motore.
- **Costo:** misurato con OfflineAudioContext, una voce piena costa ~0,35% di un core di computer, le voci
  leggere degli avversari meno; tutto l'audio sta sotto il 2–3%.

### Comandi

- **Computer:** frecce o WASD, spazio per il freno a mano, gamepad con la Gamepad API.
- **Telefono:** pedali e sterzo a schermo lontani dai bordi (vedi il problema dei gesti di sistema
  risolto nel Crapun 3D), oppure sterzo inclinando il telefono (DeviceOrientation, con permesso).
  Acceleratore automatico come opzione (impostazioni: «Gas automatico», acceso di serie col touch).
- **Torna in strada:** pulsante ↺ nell'HUD, tasto T (o Backspace).

### Schermata d'ingresso (`src/menu.ts`, `src/stile.css`)

Un evento sportivo di oggi sopra la scena 3D viva: nero, bianco e il colore del rione a tinta piena. Una sola forma
ricorrente, la tabella del numero di gara con due angoli tagliati (`--tabella`).
- **Titolo** «Quel Ramo». Carattere Barlow Condensed (OFL, in `public/fonts/`), niente CDN.
- **Vetrina:** `.vetrina` è un riquadro vuoto del menu; `cameraVetrina()` in `main.ts` mette l'auto scelta
  al suo centro (`camera.setViewOffset`) e grande quanto il riquadro, con la camera che oscilla piano fra
  muso e fianco dal lato del centro della strada (da fuori si vedrebbero i teli delle transenne a rovescio).
  All'ingresso la camera si avvicina; con «movimento ridotto» sta ferma. Gli avversari nel menu sono nascosti.
  Il cielo è quello del meteo scelto (non più la panoramica sfocata), così la scelta del tempo si vede subito.
- **Auto:** frecce ◀ ▶ sui lati della vetrina, ← → da tastiera, strisciata; trascinare la gira. Le doti sono barre a dieci
  tacche **ricavate da `fisica.ts`**, non scritte a mano. «Tutte le 53 auto» apre il parco chiuso.
- **Tappe:** una striscia che scorre (da `piste/indice.json`); la scelta mostra il tracciato vero. Classe `.tappa-b[data-t]`.
  Le extra sono in fondo alla stessa striscia, staccate; anche lì si sceglie fra gara e cronometro (senza qualifica).
- **Modo e meteo:** interruttore Gara/Cronometro, qualifica sì o no (solo nelle gare in città) e pulsanti del meteo (`menuMeteo()` di `meteo.ts`).
- **Parti:** classe `.parti`, anche Invio. Crediti obbligatori in basso, piccoli ma leggibili.
- **Impaginazioni:** computer (tre colonne), tablet (due), telefono in verticale (titolo in alto, auto al
  centro, foglio di carta in basso con tutto a portata di pollice), telefono in orizzontale (tre colonne strette).
  Pulsanti ≥44 px, safe area rispettate; se lo schermo è troppo basso il menu scorre.
- **Caricamento:** a tinta piena nel colore del rione; cambiando tappa dice dove si va. La scena si costruisce a passi, così la
  barra avanza davvero; prima del via, se mancano ancora dei modelli, si legge «Le auto vanno in griglia: n di m».

### Sul telefono (`src/comandi.ts`, `src/impostazioni.ts`, `src/stile.css`)

Il gioco si usa anche dentro l'app Claude (artifact in un iframe), in verticale e in orizzontale.
- **Comandi touch:** pulsanti da 64–90 px dentro le safe area. Lo sterzo è a sinistra e i pedali a destra,
  oppure al contrario per i mancini. Ogni dito si segue da solo (pointer events): si sterza e si accelera
  insieme, e si scivola dal ◀ al ▶ senza staccare. Lo sterzo ha una rampa dolce. Nelle ⚙ Impostazioni si
  sceglie tra **pulsanti**, **trascina il dito** e **inclina il telefono** (DeviceOrientation, con il permesso
  iOS chiesto al tocco; spento di default), e poi la sensibilità, i pulsanti grandi, il testo grande, il
  movimento ridotto (segue anche `prefers-reduced-motion`), la vibrazione e la grafica. La vibrazione (solo Android: iOS non la dà al web) ha tre scelte: «In gara», di partenza, vibra negli urti, a ogni luce del semaforo, al verde, all’arrivo, sulle botte della strada (`molla.botta` in `src/auto.ts`) e a colpetti radi sul pavé e sul bordo (`vibraGara` in `src/comandi.ts`); «Solo negli urti»; «No».
  In cima alle impostazioni: **Difficoltà** (Facile, Normale, Esperto), **Frenata automatica** e
  **Gas automatico** (vedi «Difficoltà e guida assistita»).
- **Niente gesti del browser:** `touch-action`, `user-select` e listener `passive: false` tolgono zoom,
  doppio tocco, menu del tasto lungo e scroll della pagina. Scorrono solo il menu, i pannelli e le impostazioni.
- **Layout:** in verticale la testata va su due righe e la classifica lunga sparisce. La camera allarga il
  campo visivo in base all'aspect ratio e un piccolo avviso, non bloccante, suggerisce di girare il telefono.
  In orizzontale l'HUD è compatto e il tachimetro sta accanto allo sterzo. I pannelli non escono mai dallo
  schermo, con i pulsanti sempre in vista. Il pulsante ⛶ compare solo dove c'è la Fullscreen API (non su
  iPhone e di solito non negli iframe).
- **Qualità secondo il telefono (`src/qualita.ts`):** cinque gradini scelti da memoria, core e scheda grafica; cambiano la
  risoluzione, i dettagli e quanti modelli d'auto diversi si caricano (3, 3, 5, 7 o 10). Il più basso è la **Minima**
  (`src/minima.ts`): risoluzione a gradini (×0,85 di partenza, sale a ×1 se i 30 fotogrammi tengono con margine, scende fino a ×0,62 solo se non tengono: `giro.gradino.nitida`), con l'antialiasing del telefono, 30 fotogrammi al secondo fissi, niente riflessi del cielo (la luce ambiente la dà l'emisfero), lago senza il riflesso dei monti, prato con due
  letture invece di dodici, montagne col disegno semplice dalla foto, un quarto della gente, niente parcheggi, tralicci
  e paesi lontani, auto senza vernice trasparente. Ci partono le schede grafiche vecchie (Mali-G52 dell'Oppo A58, Adreno
  3xx–6[01]x, PowerVR vecchie); le PowerVR nuove dei Pixel partono dal gradino leggero. In corsa, se il telefono non
  tiene i 60 e non c'è altro da togliere, si passa a 30 fissi fino all'arrivo; a fine corsa il gradino scende (o sale, se
  la Minima ha tenuto i 30 senza cali) e si ricorda; il tetto dopo una corsa a scatti vale una settimana, poi si riprova più su.
  Un telefono con la scheda grafica potente (Adreno 7xx–8xx, Mali-G7xx, Immortalis, Xclipse) non scende mai da solo alla Minima,
  al più alla Leggera. Computer e tablet: se in corsa si è tolto tutto e va ancora a scatti, la tappa dopo parte in Leggera
  (per una settimana, poi si riprova dal massimo); in Minima solo con le schede deboli o senza accelerazione (SwiftShader,
  llvmpipe, Intel HD/UHD). La Minima si può anche
  scegliere nelle impostazioni o con `?q=minima`; la Leggera scelta a mano sul telefono è il gradino leggero
  dell'automatico. Provato su telefoni emulati, non ancora su uno vero ❓.
- **Prestazioni:** sui telefoni la qualità di partenza è «leggera» (pixel ratio ≤ 1,25, niente composer né
  ombre in tempo reale, atlante delle facciate a 2048 px e foto a 360° a 1024 px); sui tablet «media» senza
  N8AO (pixel ratio ≤ 1,5); sui computer alta (≤ 2). Dopo 1,5 s (anche durante il semaforo), se si resta
  sotto i 45 fps per 2 s, `Effetti.alleggerisci()` toglie un gradino alla volta: N8AO, la risoluzione fino
  a 1, l'SMAA, poi le ombre in tempo reale e infine (solo telefoni) la risoluzione fino a ×0,8. L'HUD tocca
  il DOM al più 15 volte al secondo e solo quando un valore cambia. Con `?q=` o la grafica scelta nelle
  impostazioni la qualità resta fissa. Con la pagina nascosta il gioco va in pausa, e in pausa l'AudioContext si sospende e la scena
  non si ridisegna.
- **Quanto si scarica:** sul telefono le auto vengono da `public/auto/telefono` (≈0,3 MB l'una). Gli avversari, nascosti
  nel menu, si scaricano solo dopo il menu e dopo la presentazione (`trattieniAuto` in `src/auto.ts`): nella presentazione
  arriva solo l'auto del giocatore. In 4G simulato (9 Mbps, 150 ms) fino al semaforo di Centro si scaricano ~8,7 MB (prima 19,5).
- **Avvio:** barra di caricamento con il progresso reale. Il primo tocco sblocca l'audio. La guida delle prime
  due partenze si chiude con «Ho capito», da sola, o con `?tutorial=0` (per le prove automatiche).
  Il semaforo del via segue l'orologio vero anche con pochi fotogrammi.
- **Altro:** «Condividi» il tempo all'arrivo (foglio di condivisione o appunti). Gamepad: croce o levetta per
  sterzare, grilletti per i pedali, Start per la pausa, Select per la vista, Y per ripartire.

### Installabile, offline e da condividere (`src/pwa.ts`, `src/condividi.ts`, `scripts/pwa.mjs`)

- **Manifest** `public/manifest.webmanifest`: «Quel Ramo», schermo intero, colori del gioco, icone 192 e 512 piene fino ai bordi
  (come un'app: gli angoli li arrotonda il sistema) e maskable 192 e 512 col marchio nella zona sicura, in `public/icone/`, più
  `favicon.ico` e `icona-180.png` per iPhone. Si rifanno da `public/icona.svg` con `node scripts/icone-app.mjs`.
  L'orientamento resta libero (`any`): il gioco preferisce l'orizzontale ma si gioca anche in verticale.
- **Invito allo schermo intero** (`src/invito-schermo.ts`): sul telefono, nel menu, un pulsante «Schermo intero» (Android) o
  la spiegazione della schermata Home (iPhone, dove Safari non lo permette). Sparisce a schermo intero o dall'app installata,
  e dopo due volte che lo si chiude non torna più.
- **Service worker:** a ogni `npm run build` il plugin `scripts/pwa.mjs` scrive `dist/sw.js` da `scripts/sw.js`, con una
  versione legata alla build. Il guscio (pagina, codice, caratteri, icone) va in cache all'installazione; piste, auto, trame e
  foto si tengono man mano che si scaricano («stale-while-revalidate», al più un controllo ogni 10 minuti per file): le tappe
  già viste si corrono anche senza rete. Open-Meteo, Mapillary e gli altri siti esterni non passano dal worker.
  Una versione nuova aspetta: in alto a sinistra compare «Nuova versione: tocca per aggiornare», solo nella presentazione,
  nel menu o in un pannello, mai durante la corsa.
- **Dove non c'è:** il worker si registra solo in https o su localhost, non in un iframe (l'artifact di Claude), non nell'app
  Capacitor e non con `npm run dev`. Se la registrazione fallisce, il gioco è identico, solo senza offline.
- **Installa:** nella presentazione il pulsante «Installa» compare quando il browser lo offre (`beforeinstallprompt`); su
  iPhone e iPad, una volta sola, il suggerimento «Condividi → Aggiungi alla schermata Home».
- **Anteprima dei link:** meta Open Graph e Twitter in `index.html`, con `public/anteprima-quel-ramo.jpg` (1200×630, uno scatto vero
  del gioco al tramonto con il logo). I crawler vogliono indirizzi assoluti: se il sito cambia indirizzo, vanno cambiati
  lì e in `SITO` dentro `src/condividi.ts`.
- **Condividi:** una funzione sola per tutto il gioco, in `src/condividi.ts`:

  ```ts
  import { condividi, indirizzoGioco, mostraEsito } from './condividi'
  const esito = await condividi({
    titolo: 'Quel Ramo',                 // facoltativo
    testo: 'Ti sfido sul Castello: 1:23,45',              // il messaggio, senza il link
    url: indirizzoGioco({ tappa: 'castello', sfida: 'abc' }), // facoltativo: se manca, il link al gioco
  })
  mostraEsito(pulsante, esito) // «Link copiato ✓» sul pulsante per due secondi, se è andato negli appunti
  ```

  Usa il foglio di condivisione del telefono (`navigator.share`) e, dove manca o è bloccato (computer, iframe), copia
  testo e link negli appunti. Restituisce `'condiviso' | 'annullato' | 'copiato' | 'no'`. `indirizzoGioco(parametri)` dà
  l'indirizzo della pagina senza i parametri di prova; dentro un artifact, nell'app o su localhost dà quello del sito
  pubblicato (`SITO`), perché quegli indirizzi non si possono aprire da un altro telefono. La «Condividi» di fine gara
  passa da qui (`condividi(testo)` in `src/impostazioni.ts`), quindi ora porta anche il link.

### Prestazioni (obiettivi)

| Voce | Telefono medio | Computer |
|---|---|---|
| Fotogrammi | 60 (minimo 30) | 60+ |
| Chiamate di disegno | < 150 | < 400 |
| Triangoli a schermo | < 300k | < 1,5M |
| Download prima della partenza | < 8 MB | < 15 MB |

## 6. Classifica e fantasmi

I risultati si salvano nel browser e, se si vuole, nella classifica in rete (`src/classifica.ts`, tabelle e regole in `supabase/schema.sql`). `src/risultati.ts` definisce `Risultato` e l'interfaccia `Archivio`
(`salva`, `migliori`): per le gare vere si scrive un secondo archivio che parla col database, senza toccare il gioco.
Un tempo mandato dal browser si può falsificare, quindi il server deve ricontrollarlo prima di metterlo in classifica.

- Un id di gioco per pista (`corsa-laorca`, `corsa-rancio`, …) nella classifica esistente.
- Sul server: tempo minimo plausibile = lunghezza della pista ÷ velocità massima dell'auto più un
  margine, e tempo trascorso dal biglietto di partenza (`startTicket`), come già per il Crapun 3D.
- Il fantasma del primo in classifica si salva su Vercel Blob (input compressi, pochi kB).
- Classifica per rione: somma dei 10 migliori tempi dei giocatori di quel rione, azzerata ogni mese.

**Il cruscotto** (`cruscotto.html`, `supabase/cruscotto.sql`) è la pagina di chi gestisce il gioco: tutti i piloti e i numeri, dietro una password.
È diviso in schede (l'indirizzo ricorda quella aperta, `#piloti`, `#gare`…): **Oggi** (avvisi, iscritti, attivi a 1, 7 e 30 giorni, chi torna e chi torna dopo una settimana, corse della settimana contro quella prima, grafici giorno per giorno, visti per ultimi e appena iscritti); **Piloti** (elenco da cercare, filtrare e ordinare, e da scaricare in CSV); **Gare e coppe** (ogni gara con tempi a cronometro, gare contro i piloti finite e vinte, record; toccando una riga si aprono i primi cinque tempi con auto e meteo; le gare mai corse restano in grigio); **Tempi sospetti** (i tempi a cronometro sopra i 140 km/h di media, o più veloci del 15% di tutti gli altri quando almeno tre piloti hanno corso quella gara: «Cancella» li toglie dalla classifica, il pilota resta; «È buono» li tiene e non li segnala più, tabella `tempi_buoni`; funzione `cruscotto_tempo`); **Come si gioca** (ore, giorni, auto, meteo, livelli); **Telefoni** (ultimi 30 giorni: telefono, tablet o computer, sistema, modello, qualità grafica e fotogrammi al secondo medi; i modelli che faticano, sotto i 26 alla minima o i 40 nelle altre, finiscono anche negli avvisi); **I migliori**; **Strumenti** (recupero di un pilota, CSV, quando rilanciare l'SQL). I CSV usano il punto e virgola, per l'Excel italiano, e non contengono i codici segreti.
Non c'è un link dal gioco: si apre a mano, `https://skaffo.github.io/giro-dei-rioni/cruscotto.html`. La password si sceglie solo dall'SQL Editor di
Supabase, dopo aver lanciato `schema.sql` e `cruscotto.sql`:
```sql
select public.imposta_password_cruscotto('una password lunga, solo tua');   -- almeno 12 caratteri; rilanciandolo la si cambia
```
Per la scheda Telefoni il gioco (`src/dispositivo.ts`) chiama `conta_dispositivo` a fine corsa, una volta per visita, dopo almeno 15 secondi
misurati: tipo, sistema, modello (su Android da `userAgentData`, su iPhone Apple non lo dice), qualità e fotogrammi medi. Niente del pilota,
né nome né codice: nella tabella `dispositivi` diventano conteggi per giorno. La guida del gioco («Classifica») lo dice.
Nel database resta solo l'impronta bcrypt; la password non va mai nel codice del sito, che è pubblico. `schema.sql` si può rilanciare quando
si vuole: le tabelle si creano solo se mancano e i dati restano.

**Il campionato del mese** (`supabase/mese.sql`, da lanciare dopo `schema.sql`; si può rilanciare): la tabella
`risultati_mese` e le funzioni `invia_mese` e `classifica_mese`.

**Recuperare un pilota** (`src/recupero.ts`, `supabase/recupero.sql`, da lanciare dopo gli altri due; si può rilanciare).
Il database tiene solo l'impronta del codice segreto, quindi non lo può ridare: chi recupera ne crea uno nuovo e il
database lo mette al posto del vecchio, che smette di valere. Per dimostrare che il pilota è suo serve una di queste due cose:
- **la parola di recupero**, che si sceglie in «Il tuo pilota» → «Non perdere il pilota» (da 6 a 64 caratteri, ne resta
  l'impronta bcrypt). Con la parola il gioco lascia anche una copia del profilo (auto, coppe, carriera: quello che sta nel
  browser, compresso, senza il codice segreto), rinnovata dopo le gare al più ogni 10 minuti: col recupero torna tutto;
- **un codice usa e getta dal cruscotto** («Recupera un pilota»: si scrive il nome, esce un codice di 12 lettere e numeri
  valido 7 giorni, da mandare solo a lui). Senza copia del profilo tornano nome, volto, punti, tempi e posto in classifica.
Nel gioco: «Il tuo pilota» → «Hai perso il pilota? Recuperalo», nome e parola (o codice). Dopo 5 tentativi sbagliati
su un nome si aspetta un'ora. Provato su Postgres (PGlite con pgcrypto): codice giusto e sbagliato, codice usato due volte,
codice vecchio che non vale più, blocco, permessi.

## 7. Diritti, licenze e attenzione

**Il gioco è di Skaffo: © 2026 Skaffo, tutti i diritti riservati.** Dati, foto, librerie e caratteri di altri restano
dei loro autori, con le licenze elencate in [CREDITI.md](CREDITI.md).

- **Regione Lombardia, Database Geo-Topografico:** CC-BY 4.0, citare la fonte nel gioco e in `CREDITI.md`.
- **OpenStreetMap:** citare «© OpenStreetMap contributors» nel gioco e nella pagina.
- **Texture e modelli:** solo CC0 o con licenza che permetta l'uso sul sito; tenere un elenco delle fonti.
- **Google Photorealistic 3D Tiles:** richiedono una chiave API, l'attribuzione visibile e
  rispettano limiti d'uso (niente copie o modifiche dei dati). Valutarli solo come sfondo lontano,
  non per la pista ❓.
- **Auto:** nessun marchio, nome commerciale o logo.
- **Guida responsabile:** corsa a strade chiuse, pubblico solo dietro le transenne, nessun traffico, e una riga
  in pagina che ricorda che in città si va piano.
- Niente persone riconoscibili nelle foto usate ai traguardi (stessa regola del resto del sito).
- **Foto di strada:** solo Mapillary (CC BY-SA 4.0, volti e targhe sfocati da Mapillary), sempre con
  il nome dell'autore e la data accanto alla foto. Google Street View no: le sue condizioni non
  permettono di usarne le immagini in un gioco.

## 8. Tappe di lavoro

| Tappa | Contenuto | Risultato da provare |
|---|---|---|
| **0 · Prototipo** | La tappa di Laorca, un'auto, Rapier, tastiera, cronometro, 3 porte dei luoghi con i cartigli | Pagina nascosta: si guida, si fa un tempo, si leggono i luoghi |
| **1 · Telefono e fantasma** | Comandi touch, fantasma del record, audio del motore, classifica | Prima versione pubblicabile |
| **2 · Bellezza** | Modelli glTF veri, ombre, meteo e ora reali, notte con fari, bagnato | Confronto prima/dopo con screenshot |
| **3 · Il Giro** | Script `piste-rioni.py`, le 9 tappe, classifica generale, album delle cartoline, diario di viaggio | Menu con la mappa dei rioni e il giro completo |
| **4 · Comunità** | Sfida del giorno, gara tra rioni, personalizzazione dell'auto | Classifiche per rione |

Ogni tappa si prova prima su una pagina nascosta (come fu per il Crapun 3D) e si pubblica solo dopo l'ok.

## 9. Decisioni aperte ❓

1. ~~Nome del gioco~~: «Quel Ramo» (dal 29 dicembre 2026; prima «Il Giro dei Rioni di Lecco»).
2. Ordine delle tappe e rione d'arrivo (proposta: si parte da Santo Stefano e si arriva a Chiuso sul lago di Garlate).
3. Guida più arcade (divertente subito) o più simulativa (più difficile)?
4. Modelli delle auto: liberi CC0 oppure su misura (a pagamento)?
5. Usare o no la fotogrammetria Google come sfondo (chiave API e condizioni d'uso)?
6. Gioco dentro questo sito o in un sito a parte per tutti i rioni di Lecco?
7. Chiedere al Comune di usare le schede dei rioni e gli scudetti del Palio?

## 10. Istruzioni per gli agenti: fare un gioco creativo

Questa sezione è per chi lavora al codice, persone o agenti AI. Lo scopo è un gioco **bello, vivo e
riconoscibile come Lecco**, non una demo tecnica. Prima di ogni modifica leggila insieme ai §§ 2, 3 e 7.

### Lo stile: «rally urbano moderno»

- **Colori:** di giorno luce piena ma mai abbagliante, di notte fari e LED; il lago verde-blu, le montagne
  (Resegone, San Martino, Grigne) sempre visibili all'orizzonte come punto di riferimento.
  Una tavolozza per rione, ricavata da un suo colore tipico (pietra, intonaco, lago).
- **Forme:** meglio poche forme pulite e coerenti, con un po' di stilizzazione, che un realismo a metà.
  Case semplici ma con i dettagli che contano: tetti in coppi, persiane, balconi, campanili.
- **Testi a schermo:** Barlow Condensed ovunque, anche su transenne e portali; niente finestre di sistema.
- **Effetti** (`postprocessing` di pmndrs): bloom leggero su fari e lampioni, SMAA, vignettatura,
  correzione colore con LUT per rione, N8AO solo su computer. Ogni effetto deve poter essere spento
  e la qualità si sceglie da sola (§ 5, Prestazioni).

### La sensazione di guida («succo» del gioco)

Il gioco deve dare soddisfazione nei primi 10 secondi. Ogni azione ha una risposta visiva e sonora:
- accelerare: il motore sale di giri, leggero rollio della scocca, campo visivo che si allarga un po';
- curva stretta: sgommata sonora, segni di gomma sull'asfalto, polvere o foglie sul pavé;
- urto contro un bordo: scossa breve della telecamera, scintille, nessuna penalità crudele;
- porta del luogo passata pulita: suono di campanella, cartiglio che scivola dentro, «+0,5 s» che vola via;
- arrivo: la folla applaude dietro le transenne, l'auto va da sola al parco chiuso e la telecamera passa davanti, il tempo scritto in grande.

Regole: niente schermate che bloccano la corsa, ripartenza in un tasto, comandi che rispondono subito.

### Idee creative ben accette

Proponile come aggiunte piccole e provabili, una alla volta:
- **ora e meteo reali** di Lecco (Open-Meteo): nebbia sul lago la mattina, fari accesi la sera, strade bagnate;
- **dettagli vivi a strade chiuse:** bandierine del rione, gabbiani sul
  lungolago, panni stesi, gatti sui muretti (mai persone o traffico da investire);
- **scorciatoie segrete** sulle strade vere (una scalinata, un vicolo), che valgono la pena solo a chi le conosce;
- **fantasma** del proprio record e di quello del primo in classifica;
- **album delle cartoline** con il retro da leggere e un timbro del rione;
- **sfida del giorno** con auto, ora e meteo uguali per tutti.

### Cosa non fare

- Nessun marchio, logo, nome commerciale di auto, né copie di giochi esistenti (personaggi, piste, grafica, musiche).
- Nessun luogo, data o storia inventati: ogni cartiglio ha la sua fonte (§ 3). Se manca, scrivi ❓ e chiedi.
- Nessuna risorsa (texture, modelli, suoni, font) senza licenza chiara: tienine l'elenco in `CREDITI.md`.
- Nessuna persona riconoscibile nelle foto; nessun incoraggiamento a correre davvero in città (§ 7).
- Nessuna dipendenza pesante aggiunta senza dire quanto pesa e perché serve.

### Come lavorare

1. Una modifica per volta, piccola e provabile nel browser, sia su computer sia su telefono (Playwright).
2. Prima di dire che è fatto: gioca la tappa fino all'arrivo e guarda uno screenshot.
3. Controlla i numeri del § 5 (fotogrammi, chiamate di disegno, peso del download).
4. Codice e commenti in italiano semplice, come questo documento; nomi di file e funzioni in italiano.
5. Pensa già alle app per gli store: niente che funzioni solo con il mouse, solo online o solo su schermi larghi;
   il gioco va impacchettato con Capacitor senza riscriverlo.
6. Nel messaggio di commit e nella risposta: cosa è cambiato, come si prova, cosa resta da decidere.

## 11. Fonti consultate

- Comune di Lecco, schede dei rioni scritte dalle scuole primarie (PDF):
  [Centro e Pescarenico](https://www.comune.lecco.it/ocmultibinary/download/5374/121645/14/2580d329769f6b182444d0c7c8e85ea1.pdf/file/Centro%2Be%2BPescarenico%2B.pdf),
  [Castello](https://www.comune.lecco.it/ocmultibinary/download/5374/121645/14/41a52107a0fa3fd7bc147e110bd5ab2e.pdf/file/Rione%2BCastello.pdf),
  [Chiuso](https://www.comune.lecco.it/ocmultibinary/download/5374/121645/14/e23451aca52005552d03739a1c5b20a4.pdf/file/Chiuso.pdf),
  [Acquate](https://www.comune.lecco.it/ocmultibinary/download/5374/121645/14/52c3fbfc30bf987acb9f08bd64599b30.pdf/file/Acquate.pdf),
  [Malnago](https://www.comune.lecco.it/ocmultibinary/download/5374/121645/14/d9a2008f25a1f2f9b940f19fa0245bad.pdf/file/Malnago.pdf),
  [Belledo](https://www.comune.lecco.it/ocmultibinary/download/5374/121645/14/9af5e2751a8d6c7b43438122f59835ed.pdf/file/Belledo.pdf),
  [Santo Stefano](https://www.comune.lecco.it/ocmultibinary/download/5374/121645/14/1a33ee674b3e547f9153ead340e70f2d.pdf/file/Santo%2BStefano.pdf)
- Comune di Lecco, [Palio di Lecco – la città dei Rioni](https://www.comune.lecco.it/Novita/Notizie/Arriva-il-Palio-di-Lecco-la-citta-dei-Rioni-prima-edizione) (2025)
- italia.it, [Chiesa dei Santi Vitale e Valeria a Olate](https://www.italia.it/it/lombardia/lecco/chiesa-dei-santi-vitale-e-valeria-ad-olate)
- Wikivoyage, [Luoghi manzoniani](https://it.wikivoyage.org/wiki/Luoghi_manzoniani)

## Filmato della presentazione e motori di ricerca

- `scripts/film.mjs` gira nel gioco vero le scene dell'elenco `SCENE` e monta `public/landing/film-largo.mp4`, `film-alto.mp4`, le copertine e
  `src/film.json`: quindici tracciati diversi, tre secondi l'uno. Con `SITO=http://localhost:5198` gira su una copia compilata (`vite preview`), così si può
  continuare a lavorare sul codice. Con `provini` fa solo due fotogrammi per scena, per scegliere i posti prima di girare.
- `index.html` ha titolo, descrizione, Open Graph, dati strutturati (`VideoGame`) e un testo per chi non ha JavaScript con le 40 gare;
  la mappa del sito è `public/sitemap.xml`. Se cambiano il numero o i nomi delle gare vanno aggiornati anche lì.
