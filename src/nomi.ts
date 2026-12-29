// I nomi che si vedono (classifica, sfide, profilo) non possono essere parolacce o insulti. Le stesse regole stanno in
// supabase/schema.sql, che ha l'ultima parola: se si cambia qui, `node scripts/nomi.mjs` stampa i due pezzi da rimettere là.
// Si guarda parola per parola, così i cognomi veri passano: Cazzaniga, Troiani, Culotta, Negri.

/** Cognomi e parole innocenti che contengono una parolaccia. */
export const INNOCENTI = 'cazzaniga|cazzago|cazzol[aio]|cazzulani|cazzato|cazzullo|cazzamali|cazzavillan|troian[aio]|minchill[io]|merdjan|negri|negroni|shitake|shiitake|ciulla|cocktail|dickens|dickinson|pennsylvania'
/** Bastano dentro una parola. Due lettere uguali di fila vogliono dire «almeno due», una sola «una o più». */
export const DENTRO = ['cazz', 'cazo', 'stronz', 'vafancul', 'vaffancul', 'fancul', 'affancul', 'incul', 'rotinculo', 'rottinculo', 'culaton', 'culatton', 'coglion', 'cojon', 'cuion', 'merda', 'merdos', 'merdacc', 'diomerd', 'minchia', 'minchion', 'puttan', 'putan', 'portroia', 'porcatroia', 'zoccola', 'mignott', 'bagasci', 'baldracc', 'bastard', 'ricchion', 'richion', 'froci', 'frocett', 'pompinar', 'pompino', 'pompini', 'sborr', 'segaiol', 'bocchinar', 'chiavat', 'trombat', 'cretin', 'idiot', 'imbecil', 'deficient', 'stupid', 'handicappat', 'handicapat', 'mongoloid', 'ritardat', 'terron', 'terun', 'porcodi', 'dioporc', 'diocan', 'dioboia', 'porcamadon', 'madonnaputt', 'nazist', 'hitler', 'mussolini', 'siegheil', 'pedofil', 'stuprat', 'fuck', 'fuk', 'shit', 'bitch', 'cunt', 'asshol', 'arsehol', 'nigger', 'nigga', 'fagg', 'whore', 'slut', 'motherf', 'wank', 'penis', 'vagina', 'porno', 'rapist', 'pedophil', 'retard', 'putain', 'mierda', 'pendejo', 'scheiss', 'arschloch', 'hurensohn']
/** Solo se sono la parola intera. */
export const INTERE = ['culo', 'culi', 'fica', 'figa', 'fighe', 'fiche', 'troia', 'troie', 'troione', 'zoccole', 'merde', 'negro', 'negra', 'frocio', 'pirla', 'ciula', 'scemo', 'scema', 'scemi', 'tette', 'pene', 'cesso', 'ebete', 'dick', 'cock', 'pussy', 'porn', 'rape', 'fag', 'ass', 'cum', 'duce', 'kkk', 'puta', 'putas']

const regola = (p: string) => p.replace(/(.)\1*/g, (r, l: string) => (r.length > 1 ? `${l}{${r.length},}` : `${l}+`))
export const REGOLE = { innocenti: INNOCENTI, dentro: DENTRO.map(regola).join('|'), intere: INTERE.map(regola).join('|'), attaccate: DENTRO.filter((p) => p.length > 5).map(regola).join('|') }
const buoni = new RegExp(REGOLE.innocenti, 'g'), dentro = new RegExp(REGOLE.dentro), intere = new RegExp(`^(${REGOLE.intere})$`), attaccate = new RegExp(REGOLE.attaccate)

/** Le lettere finte: cifre e segni al posto delle lettere, e quelle cirilliche che sembrano latine. */
export const DA = '0134578@$€!|аекмосрутхі', A = 'oieastbaseiiaekmocpytxi'
const latino = (s: string) => [...s].map((c) => { const i = [...DA].indexOf(c); return i < 0 ? c : A[i] }).join('')

/** Che cosa si dice a chi ci prova. */
export const SCONVENIENTE = 'Questo nome non va bene: niente parolacce o insulti. Scegline un altro.'

/** Vero se il nome si può mostrare a tutti. */
export function nomePulito(nome: string): boolean {
  const n = nome.normalize('NFKC').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
  // due letture: le cifre come lettere finte (c4zzo) e le cifre tolte (culo99)
  return [latino(n), latino(n.replace(/[0-9]/g, ' '))].every((s) => {
    const t = s.replace(buoni, ' ')
    const parole = t.split(/[^a-z]+/).filter(Boolean)
    if (parole.some((p) => dentro.test(p) || intere.test(p))) return false
    // «c a z z o», «c.a.z.z.o»: lettere staccate una dall'altra; «porco dio»: due parole che ne fanno una
    const staccate = (t.match(/(?:(?<![a-z])[a-z][^a-z]+)+[a-z](?![a-z])/g) ?? []).map((x) => x.replace(/[^a-z]/g, ''))
    return !staccate.some((p) => dentro.test(p) || intere.test(p)) && !attaccate.test(parole.join(''))
  })
}
