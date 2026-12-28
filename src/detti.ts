// I detti lecchesi sui cartelloni a bordo strada, con la traduzione. Vengono dalla tradizione popolare, nella grafia delle
// raccolte di Lecco Channel e LeccoToday (il dialetto non ha una grafia unica). Solo quelli che si possono leggere a tutti.

export const DETTI: [string, string][] = [
  ['Svelt cume un gatt de marmu', 'Svelto come un gatto di marmo'],
  ['Te ghè presa?', 'Hai fretta?'],
  ['Quant la Grigna gh’à sö il capèl o che piöff o che fa bèl', 'Quando la Grigna ha il cappello, o piove o fa bello'],
  ['Fides de la breva e del vent, ma minga de la gent che parla lent', 'Fidati della breva e del vento, ma non della gente che parla lentamente'],
  ['La gata che la g’ha prèsa la fa i micétt orb', 'La gatta che ha fretta fa i micini ciechi'],
  ['Vöia de laurà saltemm adòss che me me sposti', 'Voglia di lavorare saltami addosso, che io mi sposto'],
  ['Ogni stort g’ha il so driz', 'Ogni cosa storta ha il suo dritto'],
  ['Oh signùr varda gioo', 'Oh Signore, guarda giù'],
  ['Con i bon manèe se möf i montagn', 'Con le buone maniere si muovono le montagne'],
  ['En mancanza de cavài, se fa trutà i asen', 'In mancanza di cavalli si fanno trottare gli asini'],
  ['Varenna per cantà, Belàn per ciocà, Deri per balà', 'Varenna per cantare, Bellano per bere, Dervio per ballare'],
  ['Via i gatt, bala i ratt', 'Via i gatti, ballano i topi'],
  ['El var pusse un andà che cent andèm', 'Vale più un andare che cento andiamo'],
  ['Dopu cinch fett l’ha capî che l’era pulenta', 'Dopo cinque fette ha capito che era polenta'],
  ['Daghèn ùn taii', 'Dacci un taglio'],
  ['La matina la g’ha l’ôr in buca', 'La mattina ha l’oro in bocca'],
  ['Cent crap, cent idej', 'Cento teste, cento idee'],
  ['Chi va via perd el post a l’usteria', 'Chi va via perde il posto all’osteria'],
  ['Mangià, mangiòtem; bef, bevòtem; l’è a laurà che barbòtem', 'Mangiare mangiamo, bere beviamo: è a lavorare che borbottiamo'],
  ['Panza piena la ciama ripos', 'La pancia piena chiama riposo'],
]
/** Quanti ne porta una tappa: ognuna i suoi. */
export const PER_TAPPA = 5
export const dettiDi = (n: number) => Array.from({ length: PER_TAPPA }, (_, k) => DETTI[(n * PER_TAPPA + k) % DETTI.length])
