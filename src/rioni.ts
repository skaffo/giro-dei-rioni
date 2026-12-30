// Le storie dei rioni: come si chiamano gli abitanti in dialetto, da dove viene il nome, che cosa c'è da sapere sui luoghi
// della gara. Riassunte dalle schede dei rioni del Comune di Lecco (scritte con le scuole primarie, 2025), dai cartelli dei
// rioni, da leccotourism.it e dalla guida «La via del ferro» del Comune. Dove le fonti non sono d'accordo, qui non se ne parla.

const esc = (t: string) => t.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)

export interface Rione {
  /** il soprannome degli abitanti e che cosa vuol dire */
  gente?: [string, string]
  storie: string[]
  /** la riga sotto il nome quando si passa da un luogo della gara */
  luoghi: Record<string, string>
}

export const RIONI: Record<string, Rione> = {
  castello: {
    gente: ['Scarpascés', 'gli strappasiepi: i ragazzi più vivaci'],
    storie: [
      'Il castello del nome c’era davvero: lo distrusse Matteo I Visconti, e fu ricostruito vicino al lago.',
      'Fino al 1923 era un comune a sé. «Sopra Lecco» lo aggiunse nel 1862, per non confondersi con gli altri Castello d’Italia.',
      'San Carlo Borromeo, in visita a un’officina nel 1566, si macchiò d’olio: la tonaca la lasciò in dono alla chiesetta dei Santi Nazaro e Celso.',
      'Lo stadio Rigamonti-Ceppi, del 1922, ricorda Mario Rigamonti, ex giocatore del Lecco morto con il Grande Torino.',
    ],
    luoghi: { 'Via Galandra': 'Il tratto pedonale, nel cuore del vecchio comune', 'Chiesa dei Santi Gervasio e Protasio': 'Tra le più antiche di Lecco. Fuori, la fontana con San Giovanni Nepomuceno' },
  },
  centro: {
    gente: ['Scartuzzej', 'i bottegai del borgo'],
    storie: [
      'Lecco viene forse dal celtico «lech», lago. Altri ci sentono il latino «lucus», bosco.',
      'Azzone Visconti la chiuse fra le mura nel 1336. Gli austriaci le abbatterono nel 1784.',
      'Il campanile di San Nicolò, il «Matitone», è alto 96 metri: tra i più alti d’Italia.',
      'La volta del Teatro della Società l’ha dipinta Orlando Sora nel 1979: sono le età della vita.',
    ],
    luoghi: { 'Teatro della Società': 'Aperto nel 1844, su progetto di Giuseppe Bovara', 'Basilica di San Nicolò': 'Il «Matitone» poggia su un torrione delle vecchie mura', 'Torre Viscontea': 'Quel che resta del castello dei Visconti', 'Piazza XX Settembre': 'Con il Palazzo delle Paure' },
  },
  rancio: {
    gente: ['Granelatt', 'dalla polenta tenera cotta con acqua e latte'],
    storie: [
      'Qui è nato Carlo Mauri, alpinista ed esploratore: le prime scalate le fece sulle pareti del San Martino.',
      'Le spedizioni nel mondo Mauri le sognava in chiesa, davanti ai quadri di padre Mazzucconi, missionario di Rancio.',
      'Nel Medioevo era «Rancio con Castiglione». Ancora oggi c’è chi distingue Rancio Alto e Rancio Basso.',
      'Sopra le case sale la Corna di Medale, la parete più amata dagli arrampicatori lecchesi.',
    ],
    luoghi: { 'Chiesa di Santa Maria Assunta': 'I quadri che fecero sognare Carlo Mauri', 'Via Padre Domenico Mazzucconi': 'Verso il corso, lungo la valle del Gerenzone' },
  },
  laorca: {
    gente: ['Crapun', 'i testoni: si battezzavano poggiando il capo su una colonna'],
    storie: [
      'Le prime officine del ferro di Lecco sono nate qui, dove il Gerenzone scende più ripido.',
      'Il cimitero sta in un anfiteatro di grotte e stalattiti, con le cappelle della Via Crucis tutt’intorno.',
      'C’è chi crede che la grotta di San Giovanni abbia ispirato a Leonardo lo sfondo della Vergine delle Rocce.',
      'La colonna dei «Crapun» è ancora lì, davanti alla chiesa dei Santi Pietro e Paolo.',
    ],
    luoghi: { "Piazza Sant'Antonio": 'Sotto passa il Gerenzone, il torrente delle officine', 'Via della Valsassina': 'La strada dei carri che salivano in valle', 'Località Pomedo': 'Le case alte di Laorca', 'Via Papa Paolo Sesto': 'Giù, sopra i tetti del paese' },
  },
  acquate: {
    gente: ['Scigalott', 'le cicale: per Garibaldi scesero in centro battendo attrezzi di latta'],
    storie: [
      'Il 6 giugno 1859 Garibaldi arrivò a Lecco e quelli di Acquate gli andarono incontro in corteo, con un baccano da cicale.',
      'Il nome vuol dire forse «campi bagnati». Oppure viene dai Quadi, popolo germanico: una volta il paese si chiamava Coade.',
      'La tradizione mette qui l’incontro fra don Abbondio e i bravi. Il tabernacolo c’è ancora.',
      'Nel 1232 c’era già un borgo con la sua chiesa. Comune fino al 1923.',
    ],
    luoghi: { 'Casa di Lucia': 'Quella della tradizione. Olate ne ha un’altra', 'Piazza della Vittoria': 'L’arrivo, nel vecchio comune di Acquate', 'Chiesa di San Giorgio': 'Conserva il piccolo campanile del Quattrocento' },
  },
  germanedo: {
    gente: ['Grata sass', 'i grattasassi: a scavare qui si trovavano solo pietre'],
    storie: [
      'Era uno dei centri della seta di Lecco. Le filande dell’Ottocento ci sono ancora, con altri mestieri dentro.',
      'La Madonna della Rovinata deve il nome a una frana: una notte si portò via tutto, tranne la cappelletta.',
      'Il nome viene forse da «germinetum», terra che germoglia.',
      'Da qui si parte a piedi per il Magnodeno e il Resegone.',
    ],
    luoghi: { 'Chiesa dei Santi Cipriano e Giustina': 'Nel centro storico, dietro l’ospedale Manzoni', 'Via Filanda': 'Dove si filava la seta', "Via dell'Eremo": 'Verso la villa dei marchesi Serponti' },
  },
  belledo: {
    gente: ['Cascia sass', 'i tirasassi: qui c’erano le cave di pietra'],
    storie: [
      'Era un villaggio di stalle, campi e cave. È cresciuto dal 1911, con l’arrivo della Fiocchi.',
      'Le case rosse di via Risorgimento sono nate per gli operai della fabbrica. Oggi sono un bene culturale della Lombardia.',
      'Il nome viene forse da un bosco di betulle, il «betuletum». O dal torrente Bione, che nel 1567 era «Belionum».',
      'Nel 1869 Belledo prese dentro Chiuso e perse il nome: il comune diventò Maggianico.',
    ],
    luoghi: { 'Via Risorgimento': 'Le case rosse degli operai', "Chiesa di Sant'Alessandro": 'Dei primi del Cinquecento, con affreschi del 1513', 'Chiesa dei Santi Sisinio, Martirio ed Alessandro': 'Costruita fra il 1902 e il 1905, il campanile è del 1916' },
  },
  pescarenico: {
    gente: ['Ugètt', 'i pesciolini appena nati'],
    storie: [
      'Il nome viene dalle case dei pescatori, con le reti stese fuori ad asciugare.',
      'La chiesa ha due campanili perché era troppo piccola: ne costruirono un’altra attaccata.',
      'Il convento dei cappuccini è del 1576. Manzoni ci fa abitare fra Cristoforo.',
      'Da questa riva Renzo, Lucia e Agnese scappano in barca, nella notte degli addii ai monti.',
    ],
    luoghi: { 'Ponte Azzone Visconti': 'Il ponte vecchio di Lecco, sull’Adda', 'Lungolago di Lecco': 'Quel ramo del lago di Como' },
  },
  maggianico: {
    gente: ['Belegott', 'belle e cotte, come le castagne'],
    storie: [
      'Per Sant’Andrea riempivano di castagne la campana grande: al primo rintocco piovevano sulla folla.',
      'A fine Ottocento ci venivano gli scapigliati: Ghislanzoni, Ponchielli, Gomes. Le loro ville sono ancora qui.',
      'Nei Promessi Sposi ci abita Alessio, il cugino di Agnese.',
      'È entrato in Lecco per ultimo, nel 1928.',
    ],
    luoghi: { "Chiesa di Sant'Andrea": 'La campana che faceva piovere castagne', 'Via San Rocco': 'Verso la chiesa neoclassica di San Rocco', 'Corso Emanuele Filiberto': 'Su per il corso, verso Lecco' },
  },
  sangiovanni: {
    gente: ['Scaldabanc', 'gli scaldabanchi: a scuola ci andavano, a studiare meno'],
    storie: [
      'Si chiamava San Giovanni alla Castagna: sotto i castagni ci si trovava a chiacchierare e a lavorare a maglia.',
      'La chiesa è di prima della fine del Trecento.',
      'Varigione viene da «var», pieno d’acqua: era tutta fonti e ruscelli.',
      'Sul Gerenzone c’è la diga del Paradone, che dava l’acqua alle officine.',
    ],
    luoghi: { 'Chiesa di San Giovanni Evangelista': 'In piedi da prima della fine del Trecento', 'Via Monte Sabotino': 'I tornanti del rione', 'Via del Seminario': 'Giù verso via Mentana' },
  },
  chiuso: {
    gente: ['Büs', 'il buco, per com’è messo il paese'],
    storie: [
      'Nel Quattrocento qui finiva il Ducato di Milano e cominciava Venezia: un muro, una trincea e un cancello, la «Chiusa Visconti».',
      'Don Serafino Morazzone, il curato di Chiuso, era amico di Manzoni. È beato dal 2011.',
      'La Casa del Sarto è quella dei Promessi Sposi: ci dorme Lucia, liberata dall’Innominato.',
      'Nel 1920 arrivarono la luce elettrica e il tram per il centro.',
    ],
    luoghi: { 'Via ai Molini': 'La salita dei mulini', 'Chiesa di San Giovanni Battista': 'Romanica. Ci è sepolto il beato Serafino' },
  },
  bonacina: {
    gente: ['Merli', 'come i merli acquaioli del torrente Caldone'],
    storie: [
      'La chiamano Valle dei Merli, per gli uccelli che fanno il nido lungo il Caldone.',
      'Sant’Egidio è del 1180 circa: ci dormivano i viandanti che salivano in Valsassina.',
      'Nell’Ottocento le fabbriche fecero arrivare famiglie dal Veneto, dal Trentino e dalla Bergamasca.',
      'Risalendo il torrente si arriva alle cascate del Passo del Lupo.',
    ],
    luoghi: { 'Via Antonio Piloni': 'Dentro il paese vecchio', "Via Sant'Egidio": 'La strada dei viandanti per la Valsassina', "Chiesa di Sant'Egidio": 'Intorno al 1180. Sulla facciata un affresco del 1545' },
  },
  santostefano: {
    storie: [
      'È il rione più giovane, senza nemmeno un soprannome. Ma sul colle ci sono i resti più antichi di Lecco.',
      'Lì sorgeva il «castrum», la fortezza dell’alto Medioevo, con la sua torre.',
      'La chiesa di San Francesco è di Mino Fiocchi: messa in fondo al viale apposta, per sembrare ancora più grande.',
      'Prima del convento, i cappuccini vivevano in una cascina, la Ca’ Rossa.',
    ],
    luoghi: { "Chiesa di San Francesco d'Assisi": 'In fondo a viale Turati, inaugurata nel 1951', 'Le Caviate': 'Fra il San Martino e il lago', 'Spiaggia Orsa Maggiore': 'Poco più in là c’è il Pradello' },
  },
  olate: {
    gente: ['Melgascétt', 'i piccoli gambi di granoturco'],
    storie: [
      'Per gli studiosi di Manzoni, e per l’abate Stoppani, è il paese di Renzo e Lucia.',
      'Il palazzotto di don Rodrigo stava sullo Zucco: fu demolito nel 1937 e al suo posto c’è Villa Guzzi, di Mario Cereghini.',
      'Una volta si chiamava Volate, per il guado sul torrente Caldone.',
      'Negli anni Settanta le contrade presero nome dal romanzo: Renzo e Lucia, lo Zucco, Don Abbondio, i Bravi.',
    ],
    luoghi: { 'Via Ugo Foscolo': 'Verso il paese dei promessi sposi', 'Chiesa dei Santi Vitale e Valeria': 'La «chiesa di don Abbondio»', 'Via allo Zucco': 'Verso il palazzotto di don Rodrigo' },
  },
  malavedo: {
    gente: ['Pécen', 'i pettini: detto di chi si veste come capita'],
    storie: [
      'Nel 1870 il laminatoio era di tre famiglie insieme: Redaelli, Falck e Bolis. Serviva tutte le fabbriche di Lecco.',
      'I Falck cominciarono qui, prima di fare fortuna alle porte di Milano.',
      'Le Trafilerie di Malavedo tirano ancora il filo di ferro.',
      'Sant’Antonio Abate protegge i carrettieri: di qui passava la strada per la Valsassina.',
    ],
    luoghi: { 'Corso Monte Santo': 'Su, verso la valle del ferro', "Chiesa di Sant'Antonio Abate": 'Il santo dei carrettieri, sulla strada per la Valsassina', Malavedo: 'Vicoli di pietra e officine' },
  },
  caleotto: {
    storie: [
      'I Manzoni ci arrivarono nel 1621 dalla Valsassina, e la villa restò loro per due secoli.',
      'Alessandro la vendette nel 1818 a Giuseppe Scola. Le stanze al piano terra sono ancora arredate come allora.',
      'Oggi la villa è il museo manzoniano della città.',
      'Il Caleotto è anche l’acciaieria: il primo impianto italiano dedicato alla vergella, il tondino da cui si tira il filo.',
    ],
    luoghi: { 'Villa Manzoni': 'La casa del Manzoni ragazzo, venduta nel 1818', 'Chiesa di San Giuseppe': 'La parrocchia del Caleotto', 'Via Besonda Inferiore': 'Dietro l’acciaieria' },
  },
}

/** Una storia per volta, sempre la prossima: a ogni caricamento o arrivo se ne legge un'altra. */
export function storiaDi(id: string): string {
  const s = RIONI[id]?.storie; if (!s) return ''
  const k = `giro.storia.${id}`, n = Number(leggi(k)) || 0; scrivi(k, String(n + 1))
  return s[n % s.length]
}
const leggi = (k: string) => { try { return localStorage.getItem(k) } catch { return null } }
const scrivi = (k: string, v: string) => { try { localStorage.setItem(k, v) } catch { /* senza memoria si ricomincia da capo */ } }

/** Il foglio del rione, aperto dal menu. */
export function apriRione(dove: HTMLElement, t: { id: string; nome: string; numero?: number | null; colore: string; porte: { nome: string; riga?: string }[] }, su: string) {
  const r = RIONI[t.id]; if (!r) return
  const el = document.createElement('div'); el.className = 'impostazioni rione'
  el.style.cssText = `--rione:${t.colore};--su:${su}`
  el.innerHTML = `<div class="foglio fisso" role="dialog" aria-modal="true" aria-label="Il rione di ${esc(t.nome)}">
    <div class="testa"><h2>${esc(t.nome)}</h2></div>
    <div class="corpo">
      ${r.gente ? `<p class="gente"><small>Chi abita qui</small><b>${esc(r.gente[0])}</b><span>${esc(r.gente[1])}</span></p>` : ''}
      <ul class="storie">${r.storie.map((s) => `<li>${esc(s)}</li>`).join('')}</ul>
      <h3>I luoghi della gara</h3>
      <dl>${t.porte.map((p) => `<div><dt>${esc(p.nome)}</dt>${r.luoghi[p.nome] || p.riga ? `<dd>${esc(r.luoghi[p.nome] || p.riga!)}</dd>` : ''}</div>`).join('')}</dl>
      <p class="fonte">Da <a href="https://leccotourism.it" target="_blank" rel="noopener">leccotourism.it</a> e dalle schede dei rioni del Comune di Lecco, scritte con le scuole primarie.</p>
    </div>
    <button class="fatto">Chiudi</button></div>`
  const prima = document.activeElement as HTMLElement | null
  const chiudi = () => { el.remove(); removeEventListener('keydown', esci); prima?.focus() }, esci = (e: KeyboardEvent) => { if (e.key === 'Escape') chiudi() }
  addEventListener('keydown', esci); el.addEventListener('click', (e) => { if (e.target === el) chiudi() })
  el.querySelector('.fatto')!.addEventListener('click', chiudi); dove.appendChild(el); el.querySelector<HTMLElement>('.fatto')!.focus()
}
