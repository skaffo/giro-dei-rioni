// Le auto del Giro: nomi, carattere e dove stanno luci e numeri di gara. I modelli sono in public/auto
// (fatti con scripts/auto-meshy.mjs; quelle nate da un GLB pesante passano prima da auto-leggera.mjs), le misure in metri in auto-misure.json, la guida in fisica.ts.
//
// Le auto portano i nomi dei torrenti, dei venti e dei monti intorno a Lecco; le auto d'epoca, il
// pulmino e tre compatte quelli dei Promessi Sposi. Nessun marchio e nessun nome commerciale.

export const FORME = [
  'gerenzone', 'caldone', 'bione', 'griso', 'varrone', 'gertrude', 'tonio', 'adda', 'medale', 'tivano', 'breva', 'menaggino', 'erna', 'coltignone', 'barro', 'resegone',
  'grigna', 'moregallo', 'sanmartino', 'magnodeno', 'orsa', 'pizzetti', 'lariana', 'pattuglia', 'tassi', 'cinquina', 'centina', 'innominato', 'rodrigo', 'cristoforo', 'prassede', 'abbondio', 'menico',
  'nibbio', 'attilio', 'ferrante', 'bettina', 'azzecca', 'ambrogio', 'egidio', 'bortolo', 'ferrer',
  'perpetua', 'fiumelatte', 'troggia', 'pioverna', 'legnone', 'esino',
  'federigo', 'cornizzolo', 'gervaso', 'duemani', 'azzone',
] as const
export type Forma = (typeof FORME)[number]

/** Luci: riquadri [distanza dal centro, altezza, mezza larghezza, mezza altezza], in metri, uguali a destra e a
 *  sinistra. `disegna`: la trama non ha un fanale lì, la luce si vede solo accesa (una striscia LED). */
export interface Luci { davanti: [number, number, number, number][]; dietro: [number, number, number, number]; disegna?: 'dietro' | 'entrambe'
  /** le luci dietro finiscono a questa distanza dal centro (oltre c'è la ruota di scorta) */
  fino?: number }

export interface DatiAuto {
  nome: string
  tipo: string
  descrizione: string
  /** colore con cui si presenta nel garage */
  tinta: string
  luci: Luci
  /** numero di gara visto dall'alto: [z, raggio] in metri; `basso` = sul cofano, non sul tetto */
  tetto: [number, number]
  /** numero sulla portiera: [z, y, raggio]; manca dove c'è già una scritta */
  porta?: [number, number, number]
  /** luci sul tetto che lampeggiano: da che altezza in su */
  lampeggia?: number
}

export const AUTO: Record<Forma, DatiAuto> = {
  gerenzone: { nome: 'Gerenzone', tipo: 'Rally', tinta: '#ff5a1f', descrizione: 'nata per le prove speciali: scatta, frena e gira dove vuoi',
    luci: { davanti: [[0.54, 0.72, 0.13, 0.08], [0.2, 0.63, 0.24, 0.1]], dietro: [0.52, 0.82, 0.15, 0.1] }, tetto: [-0.45, 0.3], porta: [-0.1, 0.72, 0.21] },
  caldone: { nome: 'Caldone', tipo: 'Elettrica da città', tinta: '#19b5e8', descrizione: 'piccola, elettrica e silenziosa: parte come una molla',
    luci: { davanti: [[0.53, 0.98, 0.12, 0.12]], dietro: [0.6, 1.1, 0.12, 0.14] }, tetto: [-0.3, 0.32], porta: [-0.1, 0.92, 0.22] },
  bione: { nome: 'Bione', tipo: 'Compatta sportiva', tinta: '#ffd400', descrizione: 'corta e larga, cambia direzione in un soffio',
    luci: { davanti: [[0.54, 0.71, 0.12, 0.12]], dietro: [0.52, 0.82, 0.12, 0.08] }, tetto: [-0.35, 0.3], porta: [0.1, 0.72, 0.2] },
  griso: { nome: 'Griso', tipo: 'Compatta cattiva', tinta: '#7c8794', descrizione: 'piccola e prepotente: abbaia ai semafori e morde in curva',
    luci: { davanti: [[0.578, 0.747, 0.12, 0.11], [0.684, 0.564, 0.1, 0.07]], dietro: [0.636, 0.815, 0.11, 0.12] }, tetto: [-0.5, 0.28], porta: [0, 0.62, 0.19] },
  varrone: { nome: 'Varrone', tipo: 'Cinque porte', tinta: '#5fb3d9', descrizione: 'quella che trovi in ogni cortile, qui con le gomme giuste',
    luci: { davanti: [[0.53, 0.738, 0.2, 0.1]], dietro: [0.6, 1.03, 0.15, 0.16] }, tetto: [-0.55, 0.3], porta: [0.25, 0.6, 0.18] },
  gertrude: { nome: 'Gertrude', tipo: 'Salotto da città', tinta: '#8f1230', descrizione: 'elegante e misteriosa: sembra tranquilla, poi rispose',
    luci: { davanti: [[0.557, 0.74, 0.15, 0.1]], dietro: [0.617, 1.237, 0.07, 0.17] }, tetto: [-0.5, 0.28], porta: [0.1, 0.62, 0.19] },
  tonio: { nome: 'Tonio', tipo: 'Utilitaria', tinta: '#1f74d1', descrizione: 'leggera, onesta e senza pretese: va forte perché ci crede',
    luci: { davanti: [[0.51, 0.67, 0.16, 0.08]], dietro: [0.5, 0.67, 0.21, 0.05] }, tetto: [-0.45, 0.28], porta: [0.1, 0.66, 0.16] },
  adda: { nome: 'Adda', tipo: 'Berlina turbo', tinta: '#1f4fe0', descrizione: 'quattro porte e un alettone enorme: precisa e spinta',
    luci: { davanti: [[0.57, 0.67, 0.14, 0.06]], dietro: [0.52, 0.88, 0.13, 0.06] }, tetto: [-0.5, 0.3], porta: [0.1, 0.72, 0.21] },
  medale: { nome: 'Medale', tipo: 'Da traverso', tinta: '#8a2be2', descrizione: 'tanta coppia e la coda che scappa: si guida col gas',
    luci: { davanti: [[0.61, 0.66, 0.18, 0.07]], dietro: [0.51, 0.85, 0.2, 0.06] }, tetto: [-0.45, 0.3], porta: [0, 0.7, 0.21] },
  tivano: { nome: 'Tivano', tipo: 'Granturismo', tinta: '#00a37a', descrizione: 'come il vento del mattino: lunga, elegante, veloce in fondo al rettilineo',
    luci: { davanti: [[0.61, 0.63, 0.14, 0.06]], dietro: [0.56, 0.74, 0.15, 0.09] }, tetto: [-0.5, 0.3], porta: [-0.1, 0.66, 0.2] },
  breva: { nome: 'Breva', tipo: 'Hypercar', tinta: '#ff2d3f', descrizione: 'il vento del pomeriggio: la più veloce di tutte, e non perdona',
    luci: { davanti: [[0, 0.55, 0.88, 0.09]], dietro: [0.66, 0.8, 0.24, 0.025], disegna: 'dietro' }, tetto: [0.25, 0.26], porta: [0.35, 0.62, 0.19] },
  menaggino: { nome: 'Menaggino', tipo: 'Barchetta', tinta: '#ff8a00', descrizione: 'senza tetto e senza peso: tutta curve',
    luci: { davanti: [[0.55, 0.57, 0.13, 0.08]], dietro: [0.52, 0.7, 0.18, 0.022], disegna: 'dietro' }, tetto: [1.15, 0.26], porta: [-0.1, 0.56, 0.18] },
  erna: { nome: 'Erna', tipo: 'Prototipo da salita', tinta: '#00c2d1', descrizione: 'incollata all’asfalto, fatta per la cronoscalata',
    luci: { davanti: [[0.87, 0.58, 0.12, 0.14]], dietro: [0.97, 0.62, 0.035, 0.15], disegna: 'dietro' }, tetto: [1.35, 0.26] },
  coltignone: { nome: 'Coltignone', tipo: 'Familiare veloce', tinta: '#c8102e', descrizione: 'il portapacchi pieno e il motore di una sportiva',
    luci: { davanti: [[0.59, 0.67, 0.13, 0.08]], dietro: [0.61, 0.81, 0.12, 0.08] }, tetto: [-0.5, 0.26], porta: [0, 0.7, 0.21] },
  barro: { nome: 'Barro', tipo: 'Suv coupé', tinta: '#2f6bff', descrizione: 'alta e muscolosa, pianta le ruote a terra e va',
    luci: { davanti: [[0.64, 0.84, 0.15, 0.13]], dietro: [0.63, 1.1, 0.13, 0.07] }, tetto: [-0.4, 0.32], porta: [0.1, 0.9, 0.22] },
  resegone: { nome: 'Resegone', tipo: 'Fuoristrada', tinta: '#7ac142', descrizione: 'squadrata come la montagna: sale ovunque, senza fretta',
    luci: { davanti: [[0.53, 0.95, 0.12, 0.12], [0, 1.66, 0.46, 0.06]], dietro: [0.6, 1.1, 0.04, 0.11], disegna: 'dietro', fino: 1.98 }, tetto: [-0.42, 0.5], porta: [0.1, 1.08, 0.22] },
  grigna: { nome: 'Grigna', tipo: 'Raid', tinta: '#ffb000', descrizione: 'due ruote di scorta e sospensioni infinite: i cordoli non li sente',
    luci: { davanti: [[0.57, 1.13, 0.13, 0.07], [0.15, 1.62, 0.17, 0.08]], dietro: [0.71, 1.22, 0.07, 0.15] }, tetto: [-0.1, 0.3], porta: [0.15, 1.05, 0.22] },
  moregallo: { nome: 'Moregallo', tipo: 'Buggy', tinta: '#ff3d81', descrizione: 'un telaio, quattro ruotone e nient’altro: salta e ride',
    luci: { davanti: [[0.43, 1.08, 0.09, 0.09], [0, 1.53, 0.37, 0.05]], dietro: [0.46, 1.31, 0.09, 0.06] }, tetto: [-0.1, 0.27], porta: [0.25, 0.95, 0.19] },
  sanmartino: { nome: 'San Martino', tipo: 'Soccorso', tinta: '#e4002b', descrizione: 'scala, verricello e lampeggiante: arriva dove gli altri si fermano',
    luci: { davanti: [[0.57, 1.0, 0.13, 0.08]], dietro: [0.7, 1.01, 0.06, 0.14] }, tetto: [1.5, 0.25], lampeggia: 1.6 },
  magnodeno: { nome: 'Magnodeno', tipo: 'Furgone da corsa', tinta: '#00b86b', descrizione: 'consegna in tempo record: alto, largo e testardo',
    luci: { davanti: [[0.64, 0.86, 0.12, 0.08]], dietro: [0.76, 0.87, 0.055, 0.2] }, tetto: [-0.3, 0.4], porta: [1.0, 0.95, 0.22] },
  orsa: { nome: 'Perpetua', tipo: 'Pulmino', tinta: '#ff6f61', descrizione: 'porta tutto il rione, e brontola in salita',
    luci: { davanti: [[0.58, 0.68, 0.13, 0.13]], dietro: [0.6, 0.79, 0.12, 0.1] }, tetto: [0.2, 0.4] },
  pizzetti: { nome: 'Pizzetti', tipo: 'Camioncino elettrico', tinta: '#a4d233', descrizione: 'le casse sono legate bene: si può correre',
    luci: { davanti: [[0.6, 1.0, 0.1, 0.1]], dietro: [0.61, 0.97, 0.05, 0.09], disegna: 'dietro' }, tetto: [0.75, 0.28], porta: [0.62, 0.95, 0.17] },
  lariana: { nome: 'Lariana', tipo: 'Anfibia', tinta: '#0077c8', descrizione: 'mezza barca e mezza auto: dal lago alla piazza',
    luci: { davanti: [[0.53, 0.86, 0.13, 0.045]], dietro: [0.5, 0.8, 0.11, 0.025], disegna: 'entrambe' }, tetto: [1.3, 0.24], porta: [-0.3, 0.62, 0.18] },
  pattuglia: { nome: 'Pattuglia', tipo: 'Inseguimento', tinta: '#f4f4f0', descrizione: 'questa volta le regole sono: chi arriva primo',
    luci: { davanti: [[0.61, 0.97, 0.13, 0.08]], dietro: [0.64, 1.02, 0.12, 0.11] }, tetto: [1.45, 0.28], lampeggia: 1.7 },
  tassi: { nome: 'Renzo', tipo: 'Taxi d’epoca', tinta: '#ffc400', descrizione: 'ne ha fatta di strada, e il tassametro corre ancora',
    luci: { davanti: [[0.43, 0.68, 0.11, 0.1]], dietro: [0.56, 0.7, 0.11, 0.09] }, tetto: [-0.55, 0.28] },
  cinquina: { nome: 'Lucia', tipo: 'Ospite d’epoca', tinta: '#ffd23f', descrizione: 'minuscola e gentile: in piazza la conoscono tutti',
    luci: { davanti: [[0.42, 0.62, 0.09, 0.09]], dietro: [0.49, 0.62, 0.06, 0.09] }, tetto: [-0.05, 0.25], porta: [0.1, 0.58, 0.18] },
  centina: { nome: 'Agnese', tipo: 'Ospite d’epoca', tinta: '#f2e2b0', descrizione: 'piccola, quadrata e saggia: non molla mai',
    luci: { davanti: [[0.41, 0.69, 0.11, 0.09]], dietro: [0.59, 0.7, 0.05, 0.12] }, tetto: [-0.2, 0.28], porta: [0.1, 0.62, 0.18] },
  innominato: { nome: 'Innominato', tipo: 'Rally anni Settanta', tinta: '#e8e6df', descrizione: 'bassa, corta e feroce: motore dietro la schiena e quattro fari per la notte',
    luci: { davanti: [[0.75, 0.37, 0.14, 0.05], [0.28, 0.6, 0.27, 0.09]], dietro: [0.55, 0.72, 0.13, 0.07] }, tetto: [-0.3, 0.26], porta: [-0.05, 0.6, 0.18] },
  rodrigo: { nome: 'Don Rodrigo', tipo: 'Berlina anni Settanta', tinta: '#b3121d', descrizione: 'quattro porte e quattro fari: signorile fuori, prepotente appena si apre la strada',
    luci: { davanti: [[0.55, 0.68, 0.17, 0.08]], dietro: [0.6, 0.6, 0.15, 0.07] }, tetto: [-0.3, 0.3], porta: [0.1, 0.66, 0.19] },
  cristoforo: { nome: 'Fra Cristoforo', tipo: 'Coupé anni Sessanta', tinta: '#1d5c3a', descrizione: 'tonda, leggera e sincera: scoda un poco, poi rimedia sempre',
    luci: { davanti: [[0.55, 0.68, 0.1, 0.1]], dietro: [0.64, 0.59, 0.07, 0.07] }, tetto: [-0.4, 0.27], porta: [-0.05, 0.6, 0.18] },
  prassede: { nome: 'Donna Prassede', tipo: 'Furgoncino anni Sessanta', tinta: '#d9341f', descrizione: 'due colori e nove posti: vuole portare tutti sulla buona strada, anche di traverso',
    luci: { davanti: [[0.51, 0.77, 0.13, 0.13]], dietro: [0.76, 0.75, 0.06, 0.12], disegna: 'dietro' }, tetto: [0.2, 0.42], porta: [0.35, 0.8, 0.22] },
  abbondio: { nome: 'Don Abbondio', tipo: 'Trattore', tinta: '#e0561b', descrizione: 'il coraggio uno non se lo può dare, ma la trazione sì: lento in fondo, fortissimo in partenza',
    luci: { davanti: [[0.17, 1.06, 0.09, 0.07]], dietro: [0.85, 1.54, 0.08, 0.04] }, tetto: [-0.85, 0.42] },
  menico: { nome: 'Menico', tipo: 'Utilitaria anni Novanta', tinta: '#f1f1ee', descrizione: 'il ragazzo svelto che corre a portare le notizie: piccolo, leggero, sempre di fretta',
    luci: { davanti: [[0.5, 0.64, 0.15, 0.07]], dietro: [0.63, 0.74, 0.06, 0.17] }, tetto: [-0.35, 0.28], porta: [0.05, 0.62, 0.18] },
  nibbio: { nome: 'Nibbio', tipo: 'Rally anni Ottanta', tinta: '#f2f2ee', descrizione: 'il capo dei bravi: spigoli, passaruota enormi e il turbo che arriva tutto insieme',
    luci: { davanti: [[0.59, 0.66, 0.18, 0.09]], dietro: [0.6, 0.76, 0.16, 0.1] }, tetto: [-0.3, 0.3], porta: [0.05, 0.68, 0.2] },
  attilio: { nome: 'Conte Attilio', tipo: 'Spider anni Sessanta', tinta: '#c4161c', descrizione: 'tettuccio nero e cofano lungo: scommette su ogni curva, e spesso vince',
    luci: { davanti: [[0.6, 0.6, 0.13, 0.13]], dietro: [0.575, 0.6, 0.06, 0.06] }, tetto: [-0.4, 0.26], porta: [-0.1, 0.58, 0.17] },
  ferrante: { nome: 'Don Ferrante', tipo: 'Granturismo anni Sessanta', tinta: '#2b4a6b', descrizione: 'una biblioteca nel baule e otto cilindri davanti: colta, comoda e velocissima',
    luci: { davanti: [[0.55, 0.56, 0.22, 0.09]], dietro: [0.53, 0.55, 0.18, 0.07] }, tetto: [-0.4, 0.28], porta: [0, 0.6, 0.18] },
  bettina: { nome: 'Bettina', tipo: 'Spiaggina', tinta: '#38b6c9', descrizione: 'sedili di vimini e tendalino a righe: va al lago cantando',
    luci: { davanti: [[0.52, 0.58, 0.1, 0.1]], dietro: [0.6, 0.55, 0.045, 0.09] }, tetto: [-0.3, 0.3] },
  azzecca: { nome: 'L’Azzecca', tipo: 'Fuoristradina anni Ottanta', tinta: '#d9b48f', descrizione: 'piccola, quadrata e furba: trova sempre un cavillo per passare',
    luci: { davanti: [[0.56, 0.82, 0.14, 0.1]], dietro: [0.7, 0.84, 0.06, 0.13] }, tetto: [-0.35, 0.3], porta: [0.1, 0.82, 0.18] },
  ambrogio: { nome: 'Ambrogio', tipo: 'Furgoncino dei gelati', tinta: '#7fcfc0', descrizione: 'il sacrestano suona le campane, lui la campanella: tutti in piazza!',
    luci: { davanti: [[0.71, 0.78, 0.13, 0.13]], dietro: [0.86, 0.67, 0.05, 0.08] }, tetto: [-0.4, 0.42], porta: [0.5, 0.78, 0.17] },
  egidio: { nome: 'Egidio', tipo: 'Coupé anni Novanta', tinta: '#e3b505', descrizione: 'tagliente e senza rimorsi: motore dietro, fari sottili e quattro luci tonde da vedere allontanarsi',
    luci: { davanti: [[0.62, 0.575, 0.17, 0.05]], dietro: [0.61, 0.78, 0.15, 0.065] }, tetto: [-0.35, 0.28], porta: [-0.05, 0.58, 0.19] },
  bortolo: { nome: 'Bortolo', tipo: 'Raid anni Sessanta', tinta: '#d9a441', descrizione: 'il cugino che ha fatto fortuna lontano: due ruote di scorta, quattro fari e nessuna paura',
    luci: { davanti: [[0.54, 0.63, 0.09, 0.09], [0.155, 0.65, 0.1, 0.1]], dietro: [0.54, 0.62, 0.06, 0.06] }, tetto: [-0.08, 0.26], porta: [0.15, 0.6, 0.17] },
  ferrer: { nome: 'Ferrer', tipo: 'Rally anni Novanta', tinta: '#12318f', descrizione: '«adelante, con juicio»: larga, bassa e nervosa, il giudizio mettilo tu',
    luci: { davanti: [[0.6, 0.64, 0.2, 0.1]], dietro: [0.68, 0.766, 0.2, 0.085] }, tetto: [-0.3, 0.28], porta: [0.1, 0.56, 0.18] },
  perpetua: { nome: 'Perpetua', tipo: 'Tre ruote', tinta: '#3f9e5a', descrizione: 'porta la verdura e i pettegolezzi: tre ruote, cassone vuoto e nessuna intenzione di tacere',
    luci: { davanti: [[0.31, 0.92, 0.1, 0.1], [0, 1.66, 0.36, 0.06]], dietro: [0.56, 0.72, 0.07, 0.05], disegna: 'dietro' }, tetto: [0.33, 0.17], porta: [0.3, 0.72, 0.16] },
  fiumelatte: { nome: 'Fiumelatte', tipo: 'Monoposto', tinta: '#e10600', descrizione: 'come il fiume di Varenna: corsissima, bianca di schiuma e finisce prima che te ne accorga',
    luci: { davanti: [[0.1, 0.42, 0.06, 0.03]], dietro: [0.05, 0.5, 0.05, 0.09], disegna: 'entrambe' }, tetto: [1.25, 0.16] },
  troggia: { nome: 'Troggia', tipo: 'Monoposto anni Sessanta', tinta: '#1f6b3a', descrizione: 'un sigaro con quattro ruote: niente alettoni, scarichi lucidi e tanto coraggio',
    luci: { davanti: [[0.12, 0.5, 0.05, 0.04]], dietro: [0.1, 0.36, 0.04, 0.035], disegna: 'entrambe' }, tetto: [1.1, 0.17] },
  pioverna: { nome: 'Pioverna', tipo: 'Barchetta da cronoscalata', tinta: '#ff6a13', descrizione: 'scende dalla Valsassina e ci risale più in fretta: ali larghe e casco al vento',
    luci: { davanti: [[0.8, 0.52, 0.05, 0.12]], dietro: [0.86, 0.55, 0.06, 0.12], disegna: 'entrambe' }, tetto: [1.3, 0.22] },
  legnone: { nome: 'Legnone', tipo: 'Prototipo di durata', tinta: '#2456d6', descrizione: 'la cima più alta del lago: fatta per correre un giorno intero senza fermarsi',
    luci: { davanti: [[0.84, 0.62, 0.1, 0.16]], dietro: [0.9, 0.6, 0.1, 0.03], disegna: 'dietro' }, tetto: [0.2, 0.2] },
  esino: { nome: 'Esino', tipo: 'Turismo da pista', tinta: '#f2c200', descrizione: 'larga come i suoi tornanti: scarichi di lato, alettone a collo di cigno e modi poco gentili',
    luci: { davanti: [[0.72, 0.68, 0.17, 0.07]], dietro: [0.66, 0.8, 0.22, 0.05] }, tetto: [-0.3, 0.28], porta: [0, 0.62, 0.19] },
  // le cinque ammiraglie, nello spirito delle grandi tedesche ma disegnate da noi: niente marchi, niente calandre vere
  federigo: { nome: 'Cardinal Federigo', tipo: 'Ammiraglia', tinta: '#5d636b', descrizione: 'lunga, silenziosa e piena di autorità: dove passa, tutti si fanno da parte',
    luci: { davanti: [[0.62, 0.74, 0.16, 0.06]], dietro: [0.66, 0.92, 0.17, 0.07] }, tetto: [-0.55, 0.3], porta: [0, 0.68, 0.2] },
  cornizzolo: { nome: 'Cornizzolo', tipo: 'Fuoristrada di lusso', tinta: '#4b5a3c', descrizione: 'un armadio di lusso con quattro ruote motrici: sale in cima come chi ci va a piedi la domenica',
    luci: { davanti: [[0.66, 1.0, 0.13, 0.08]], dietro: [0.8, 1.05, 0.06, 0.2] }, tetto: [-0.3, 0.45], porta: [0.1, 1.12, 0.22] },
  gervaso: { nome: 'Gervaso', tipo: 'Suv familiare', tinta: '#8a8f98', descrizione: 'porta tutta la famiglia e il cane, e alla curva dopo nessuno ci crede',
    luci: { davanti: [[0.66, 0.98, 0.12, 0.08]], dietro: [0.74, 1.08, 0.07, 0.16] }, tetto: [-0.3, 0.42], porta: [0.1, 1.02, 0.21] },
  duemani: { nome: 'Due Mani', tipo: 'Coupé di lusso', tinta: '#e8e4da', descrizione: 'cofano lungo e due posti comodi: si guida con due mani, e servono tutte e due',
    luci: { davanti: [[0.66, 0.62, 0.16, 0.07]], dietro: [0.68, 0.8, 0.17, 0.05], disegna: 'entrambe' }, tetto: [-0.55, 0.28], porta: [-0.1, 0.62, 0.19] },
  azzone: { nome: 'Azzone', tipo: 'Navetta di lusso', tinta: '#2e3d55', descrizione: 'il ponte tra un rione e l’altro: otto poltrone, vetri scuri e una spinta che non ti aspetti',
    luci: { davanti: [[0.45, 0.89, 0.55, 0.035]], dietro: [0.86, 1.05, 0.06, 0.24], disegna: 'entrambe' }, tetto: [-0.4, 0.45], porta: [0.9, 1.05, 0.22] },
}

/** Chi corre con chi: in griglia si mettono auto della stessa razza di quella scelta (`schiera` in pilota.ts). Un'auto può stare in due classi. */
export const CLASSI: Record<string, Forma[]> = {
  corsa: ['fiumelatte', 'troggia', 'pioverna', 'legnone', 'esino', 'erna', 'breva', 'menaggino', 'egidio'],
  rally: ['gerenzone', 'bione', 'griso', 'adda', 'nibbio', 'ferrer', 'innominato', 'bortolo', 'varrone', 'grigna', 'azzecca'],
  granturismo: ['duemani', 'federigo', 'tivano', 'medale', 'egidio', 'ferrante', 'coltignone', 'barro', 'attilio', 'cristoforo', 'rodrigo', 'adda', 'breva'],
  città: ['caldone', 'gertrude', 'tonio', 'menico', 'cinquina', 'centina', 'tassi', 'bettina', 'pizzetti', 'azzecca', 'prassede', 'lariana'],
  lavoro: ['azzone', 'cornizzolo', 'gervaso', 'perpetua', 'abbondio', 'ambrogio', 'orsa', 'magnodeno', 'sanmartino', 'resegone', 'prassede', 'pizzetti', 'pattuglia', 'moregallo', 'grigna', 'lariana'],
}
/** Le auto della stessa razza, prima quelle della sua classe principale. */
export const compagne = (f: Forma): Forma[] => [...new Set(Object.values(CLASSI).filter((c) => c.includes(f)).slice(0, 1).flat())].filter((x) => x !== f)
