// Chi sono i dieci piloti del computer: il volto disegnato, il mestiere e quello che dicono. Sono personaggi inventati.
// In ogni gara uno ce l'ha con te: nelle coppe è chi ti sta davanti in classifica (o il secondo, se sei in testa).
// Come guida chi ti punta è in pilota.ts (`punta`); quando parla lo decide main.ts.

import { memoria } from './memoria'
import { PILOTI } from './pilota'

export type Momento = 'via' | 'passa' | 'passato' | 'urto' | 'vince' | 'perde'
interface Persona { mestiere: string; motto: string; volto: string; dice: Record<Momento, string[]> }

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)
const p = (d: string, f: string, x = '') => `<path d="${d}" fill="${f}" ${x}/>`
const t = (d: string, c: string, w: number) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`
const SCURO = '#1b1a20'
/** Testa e spalle a facce piatte, luce da sinistra come le coppe. `tuta` = il suo colore. */
function testa(tuta: string, pelle: string, ombra: string, o: { dietro?: string; occhi?: string; bocca?: string; sopra?: string; naso?: string; sopracciglia?: string; ciglia?: string }) {
  return p('M0 0H100V100H0Z', tuta) + p('M100 0V100H0Z', 'rgba(0,0,0,0.16)') + (o.dietro ?? '')
    + p('M6 100C8 84 24 78 40 76H60C76 78 92 84 94 100Z', '#23262e') + p('M50 76H60C76 78 92 84 94 100H50Z', '#15171c') + p('M22 82L30 79L36 100H27Z', '#fff') + p('M78 82L70 79L64 100H73Z', '#d5d9df')
    + p('M39 62H61V78L50 87L39 78Z', ombra)
    + p('M25 43h6v13h-3q-4-5-3-13Z', pelle) + p('M75 43h-6v13h3q4-5 3-13Z', ombra)
    + p('M29 36Q30 18 50 18Q70 18 71 36L70 55Q67 70 50 77Q33 70 30 55Z', pelle) + p('M50 18Q70 18 71 36L70 55Q67 70 50 77Z', ombra)
    + (o.occhi ?? [40, 60].map((x) => `<ellipse cx="${x}" cy="46" rx="4.400" ry="3.300" fill="#fff"/><circle cx="${x + 0.6}" cy="46" r="2.200" fill="${o.ciglia ?? SCURO}"/>`).join(''))
    + t(o.sopracciglia ?? 'M34 39L45 39M55 39L66 39', o.ciglia ?? SCURO, 3) + p(o.naso ?? 'M50 45L45 58L51 60Z', 'rgba(70,20,0,0.28)') + (o.bocca ?? t('M42 66Q50 71 58 66', '#6b2418', 2.6)) + (o.sopra ?? '')
}
const CHIARA = ['#f3c7a2', '#dba47c'], ROSEA = ['#f6cdb4', '#e2a78a'], BRUNA = ['#dca177', '#bd7f55']
const lenti = (vetro: string, montatura: string, r = 8) => [40, 60].map((x) => `<circle cx="${x}" cy="46" r="${r}" fill="${vetro}" stroke="${montatura}" stroke-width="2.400"/>`).join('') + t('M48 45H52M32 44L27 43M68 44L73 43', montatura, 2.4)
const occhi = (c: string, y = 46) => [40, 60].map((x) => `<ellipse cx="${x}" cy="${y}" rx="4.400" ry="3.300" fill="#fff"/><circle cx="${x + 0.6}" cy="${y}" r="2.200" fill="${c}"/>`).join('')
const colore = (nome: string) => PILOTI.find((x) => x.nome === nome)!.colore

export const PERSONE: Record<string, Persona> = {
  Tino: { mestiere: 'Pescatore di Pescarenico', motto: 'Chi dorme non piglia curve.',
    volto: testa(colore('Tino'), ...BRUNA as [string, string], { ciglia: '#3a2a20', bocca: p('M31 58Q50 66 69 58Q66 71 50 77Q34 71 31 58Z', 'rgba(60,40,30,0.34)') + p('M41 65Q50 73 59 65Z', '#fff'), sopra: p('M27 37Q26 11 50 10Q74 11 73 37Z', '#243a5e') + p('M50 10Q74 11 73 37H50Z', '#172743') + p('M25 31H75V40H25Z', '#e8ecf0') + p('M50 31H75V40H50Z', '#c3cad3') }),
    dice: { via: ['Stamattina pesci niente. Vediamo se prendo te.', 'Il lago è calmo. Io no.'], passa: ['Permesso, ho il pesce in macchina!'], passato: ['Va’ pure, ti tengo all’amo.'], urto: ['Oh, piano! Non sono mica un pontile!'],
      vince: ['Preso all’amo. E ti ributto anche in acqua.', 'Oggi la pesca è andata bene.'], perde: ['Scappato proprio sotto la barca. Capita.', 'Bella gara. Stasera missoltini, offro io.'] } },
  'la Pina': { mestiere: 'Maestra in pensione', motto: 'La traiettoria si ripassa a casa.',
    volto: testa(colore('la Pina'), ...ROSEA as [string, string], { dietro: `<circle cx="50" cy="13" r="11" fill="#cfd3da"/><circle cx="54" cy="14" r="8" fill="#aeb4bf"/>`, occhi: lenti('#fff', '#8c1f3f', 7.6) + `<circle cx="41" cy="46" r="2.200" fill="${SCURO}"/><circle cx="61" cy="46" r="2.200" fill="${SCURO}"/>`, sopracciglia: 'M34 35Q40 32 45 35M55 35Q60 32 66 35', ciglia: '#9aa1ad', bocca: t('M41 65Q50 72 59 65', '#a1283c', 3), sopra: p('M27 45Q23 17 50 15Q77 17 73 45Q70 28 50 27Q30 28 27 45Z', '#dfe2e8') + p('M50 15Q77 17 73 45Q70 28 50 27Z', '#b9bfc9') }),
    dice: { via: ['Seduto composto e mani sul volante.', 'Oggi interroghiamo. Comincio da te.'], passa: ['Si alza la mano, prima di frenare così.'], passato: ['Bravo. Però la prossima curva la voglio in bella.'], urto: ['Nota sul registro!'],
      vince: ['Insufficiente. Torna alla prossima gara.', 'Ho avuto alunni più veloci. A piedi.'], perde: ['Dieci e lode. Non montarti la testa.', 'Vedi che quando ti applichi?'] } },
  Bepi: { mestiere: 'Fabbro del Caleotto', motto: 'Se si piega, si raddrizza.',
    volto: testa(colore('Bepi'), ...BRUNA as [string, string], { ciglia: '#3b2115', sopracciglia: 'M32 38L46 42M54 42L68 38', bocca: p('M29 50Q36 59 50 57Q64 59 71 50L70 66Q64 84 50 90Q36 84 30 66Z', '#5a3322') + p('M50 57Q64 59 71 50L70 66Q64 84 50 90Z', '#432416') + p('M43 66Q50 63 57 66Q50 71 43 66Z', '#f0b9a0'), sopra: p('M28 38Q25 14 50 13Q75 14 72 38Q66 26 50 26Q34 26 28 38Z', '#5a3322') + p('M27 24H73V34H27Z', '#33373f') + `<circle cx="39" cy="28" r="8.500" fill="#ffb02e" stroke="#c9ced6" stroke-width="3"/><circle cx="61" cy="28" r="8.500" fill="#e8901c" stroke="#aab0ba" stroke-width="3"/>` }),
    dice: { via: ['Il ferro si batte caldo. Tu sei tiepido.', 'Se mi tocchi, ti ammacchi tu.'], passa: ['Fate largo, passa l’incudine!'], passato: ['Corri, corri. Io non mi piego.'], urto: ['Bella botta! Ne vuoi un’altra?'],
      vince: ['Temprato a dovere. Io, non tu.', 'Oggi la forgia era bella calda.'], perde: ['Hai la testa dura. Mi piaci.', 'Va bene, va bene. Ti sistemo il paraurti gratis.'] } },
  'il Gianni': { mestiere: 'Venditore d’auto usate', motto: 'Unico proprietario, mai corso.',
    volto: testa(colore('il Gianni'), ...CHIARA as [string, string], { ciglia: '#17151a', occhi: p('M31 41H48L46 52Q40 55 34 52Z', '#17151a') + p('M52 41H69L66 52Q60 55 54 52Z', '#0c0b0e') + t('M46 42H54M34 45L39 45M55 45L60 45', '#6b7280', 1.6), sopracciglia: 'M34 37L46 38M54 37L66 34', bocca: t('M43 67Q53 69 60 62', '#6b2418', 2.8), sopra: p('M27 42Q22 12 54 11Q76 13 73 42Q71 28 62 24Q44 30 32 26Q28 32 27 42Z', '#1f1c24') + p('M36 17Q50 12 64 18Q50 17 40 22Z', '#4a4458') }),
    dice: { via: ['Ti faccio un prezzo: arrivi secondo e siamo a posto.', 'Bella macchina. Te la ritiro io, dopo.'], passa: ['Sorpasso compreso nel prezzo!'], passato: ['Te lo lascio in prova, il primo posto.'], urto: ['Quello me lo paghi. Con l’IVA.'],
      vince: ['Affare fatto. Firmi qui.', 'Con la mia garanzia non perdo mai.'], perde: ['Era un’auto di cortesia, non vale.', 'Vuoi venderla? Dimmi la cifra.'] } },
  'la Rosi': { mestiere: 'Meccanica di Rancio', motto: 'Il rumore strano lo fai tu.',
    volto: testa(colore('la Rosi'), ...ROSEA as [string, string], { dietro: [[24, 34, 14], [76, 34, 14], [20, 52, 12], [80, 52, 12], [25, 66, 10], [75, 66, 10], [36, 16, 13], [64, 16, 13], [50, 12, 13]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${x > 50 ? '#8f2f12' : '#b5431a'}"/>`).join(''), ciglia: '#7a2a10', occhi: occhi('#2c6e49'), sopracciglia: 'M34 38Q40 35 46 39M54 39Q60 35 66 38', bocca: p('M41 64Q50 74 59 64Z', '#fff') + t('M41 64Q50 74 59 64Z', '#a1283c', 2), sopra: [[36, 56], [40, 58], [34, 60], [62, 56], [66, 59], [59, 59]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.100" fill="#b5653a"/>`).join('') + p('M30 34Q32 20 50 20Q68 20 70 34Q60 25 48 28Q36 27 30 34Z', '#b5431a') + p('M27 25Q50 13 73 25L72 32Q50 21 28 32Z', '#1b4b8f') }),
    dice: { via: ['Senti che motore? L’ho finito alle tre di notte.', 'La tua perde olio. Te lo dico da amica.'], passa: ['Pistoni nuovi, ciao!'], passato: ['Tirala, tirala. Poi me la porti in officina.'], urto: ['Ehi, la vernice è fresca!'],
      vince: ['Merito delle candele. E un po’ mio.', 'Passa in officina, ti spiego dove hai perso.'], perde: ['Dopo mi fai vedere cos’hai sotto il cofano.', 'Guidato bene. La frizione però piange.'] } },
  'il Carletto': { mestiere: 'Garzone del panettiere', motto: 'In ritardo da quando è nato.',
    volto: testa(colore('il Carletto'), ...CHIARA as [string, string], { ciglia: '#8a5a22', occhi: occhi('#2b6cb0', 47), sopracciglia: 'M34 39Q40 34 45 38M55 38Q60 34 66 39', bocca: p('M40 63Q50 76 60 63Z', '#6b1f1a') + p('M42 63H58L56 66H44Z', '#fff'), sopra: p('M29 42Q30 30 38 27L44 33L50 26L56 33L62 27Q70 30 71 42Q74 26 64 20H36Q26 26 29 42Z', '#e0b04a') + p('M27 28Q28 9 50 9Q72 9 73 28Z', '#f2f4f7') + p('M50 9Q72 9 73 28H50Z', '#cdd3db') + p('M40 28Q50 18 60 28Z', '#e23a6e') }),
    dice: { via: ['Faccio presto, ho il pane in forno!', 'Prima gara della giornata, poi le consegne.'], passa: ['Consegna urgente!'], passato: ['Dai, no! Adesso si raffredda tutto.'], urto: ['Le michette! Attento alle michette!'],
      vince: ['Arrivato prima io del pane!', 'Hai visto? Hai visto?! Diglielo a mia mamma.'], perde: ['Però ero vicino, eh. Vicinissimo.', 'La prossima la vinco. O quella dopo.'] } },
  Nando: { mestiere: 'Autista di corriera a riposo', motto: 'Si parte in orario.',
    volto: testa(colore('Nando'), ...ROSEA as [string, string], { ciglia: '#7b818c', sopracciglia: 'M33 40Q40 36 46 40M54 40Q60 36 67 40', bocca: p('M33 65Q40 57 50 60Q60 57 67 65Q58 67 50 65Q42 67 33 65Z', '#9ba1ac') + p('M50 60Q60 57 67 65Q58 67 50 65Z', '#7b818c'), sopra: p('M27 44Q26 34 30 30H33V44ZM73 44Q74 34 70 30H67V44Z', '#a9afb9') + p('M22 32Q24 11 50 11Q76 11 78 32Q64 26 50 26Q36 26 22 32Z', '#5a5145') + p('M50 11Q76 11 78 32Q64 26 50 26Z', '#433c33') + p('M24 31Q50 21 76 31Q78 37 70 36Q50 28 30 36Q22 37 24 31Z', '#6d6354') }),
    dice: { via: ['Biglietti alla mano, si parte.', 'Quarant’anni di tornanti, giovane.'], passa: ['Prossima fermata: davanti a te.'], passato: ['Vai, vai. Al capolinea ci arrivo anch’io.'], urto: ['Non parlare al conducente. E non tamponarlo!'],
      vince: ['In perfetto orario.', 'Capolinea. Si scende tutti.'], perde: ['Hai saltato due fermate, ma va bene.', 'In corriera avrei vinto io.'] } },
  'la Marisa': { mestiere: 'Istruttrice di arrampicata', motto: 'Guarda la prossima presa.',
    volto: testa(colore('la Marisa'), ...BRUNA as [string, string], { dietro: p('M23 66Q16 16 50 13Q84 16 77 66L66 70H34Z', '#2a1d1a'), ciglia: '#2a1d1a', occhi: occhi('#3b2a1c'), sopracciglia: 'M34 40L45 37M55 37L66 40', bocca: t('M42 66Q51 69 58 64', '#b3243b', 3.4), sopra: p('M29 44Q27 20 50 18Q73 20 71 44Q69 32 58 27Q42 30 33 34Q30 38 29 44Z', '#3a2925') + p('M27 24Q50 14 73 24L72 31Q50 21 28 31Z', '#ffd23a') + p('M50 19Q62 19 73 24L72 31Q62 26 50 26Z', '#e0ab12') }),
    dice: { via: ['Respira. E poi prova a starmi dietro.', 'La via più dura la faccio da prima.'], passa: ['Passo sopra, tieni la corda!'], passato: ['Bel passaggio. Vediamo se tieni.'], urto: ['Occhio, qui si vola giù!'],
      vince: ['In cima ci sta una persona sola.', 'Ti è mancata la testa, non il braccio.'], perde: ['Pulita, veloce. Tanto di cappello.', 'Hai letto la via meglio di me.'] } },
  Peppo: { mestiere: 'Guida alpina dei Resinelli', motto: 'In salita ci si conosce.',
    volto: testa(colore('Peppo'), ...ROSEA as [string, string], { ciglia: '#6a4a2c', naso: 'M50 45L43 58Q50 64 55 58Z', sopracciglia: 'M33 39Q40 35 46 39M54 39Q60 35 67 39', bocca: p('M30 55Q34 62 41 61Q50 57 59 61Q66 62 70 55Q68 72 50 78Q32 72 30 55Z', '#8a6238') + p('M50 58Q55 58 59 61Q66 62 70 55Q68 72 50 78Z', '#6a4a2c') + t('M44 67Q50 70 56 67', '#5b1f16', 2.6), sopra: p('M31 29L36 8Q50 3 64 8L69 29Z', '#3c5a3a') + p('M50 5Q58 5 64 8L69 29H50Z', '#2b432a') + p('M31 23H69L70 30H30Z', '#1d1b18') + p('M15 32Q50 22 85 32Q80 37 50 32Q20 37 15 32Z', '#4a6d47') + p('M64 26Q70 8 82 3Q80 17 68 27Z', '#f4f1e6') + p('M66 25Q73 12 82 3Q80 17 68 27Z', '#c7bfa6') }),
    dice: { via: ['Tempo buono, gamba buona. Andiamo.', 'Passo lento? Lo vedi tra un po’.'], passa: ['Precedenza a chi sale!'], passato: ['Vai piano, che la cima non scappa.'], urto: ['Attento, cadono sassi!'],
      vince: ['In rifugio per primo. La polenta è mia.', 'Chi va piano… vabbè, oggi andavo forte.'], perde: ['Bel passo. Ti porto in Grignetta.', 'Oggi la cima è tua. Si stringe la mano.'] } },
  'il Dino': { mestiere: 'Orologiaio', motto: 'Il tempo lo aggiusto io.',
    volto: testa(colore('il Dino'), ...CHIARA as [string, string], { ciglia: '#d9dce2', occhi: lenti('#f3f7fa', '#c9a13b', 7) + `<circle cx="41" cy="46" r="2.100" fill="${SCURO}"/><circle cx="61" cy="46" r="2.100" fill="${SCURO}"/>`, sopracciglia: 'M33 36Q40 32 46 36M54 36Q60 32 67 36', bocca: p('M30 54Q36 61 50 59Q64 61 70 54L69 64Q65 76 50 82Q35 76 31 64Z', '#eef0f3') + p('M50 59Q64 61 70 54L69 64Q65 76 50 82Z', '#ced3db') + t('M44 67Q50 70 56 67', '#8c4a3c', 2.4), sopra: p('M25 46Q22 32 30 28L32 44ZM75 46Q78 32 70 28L68 44Z', '#e4e7ec') + p('M38 22Q46 18 52 21Q44 23 40 28Z', 'rgba(255,255,255,0.55)') }),
    dice: { via: ['Sono le… ora. Partiamo.', 'Ti do due secondi. Poi me li riprendo.'], passa: ['Tic, tac. Passato.'], passato: ['Sei in anticipo. Non dura.'], urto: ['Gli ingranaggi! Con delicatezza!'],
      vince: ['Puntuale al centesimo.', 'Il tuo orologio va indietro.'], perde: ['Hai spaccato il secondo. E me.', 'Ricontrollo il cronometro. No, è giusto.'] } },
}
export const NOMI = Object.keys(PERSONE)
export const voltoDi = (nome: string) => `<svg class="volto" viewBox="0 0 100 100" aria-hidden="true">${PERSONE[nome]?.volto ?? ''}</svg>`
/** Una battuta per il momento; `n` sceglie quale, così non cambia ridisegnando la pagina. */
export const battuta = (nome: string, m: Momento, n = 0) => { const v = PERSONE[nome]?.dice[m]; return v ? v[Math.abs(n) % v.length] : '' }
/** Volto, nome e battuta: la carta prima del via, il fumetto in gara, il pannello d'arrivo. `sopra` = una riga piccola prima del nome. */
export const parla = (nome: string, testo: string, sopra = '', classe = '') => `<div class="parla ${classe}">${voltoDi(nome)}<p>${sopra ? `<small>${esc(sopra)}</small>` : ''}<b>${esc(nome.charAt(0).toUpperCase() + nome.slice(1))}</b><q>${esc(testo)}</q></p></div>`

/** Quante volte ognuno è finito dietro o davanti a te quando ti puntava: [vinte da te, vinte da lui]. */
const conto = (): Record<string, [number, number]> => { try { const c = JSON.parse(memoria.leggi('giro.duelli') || '{}'); return c && typeof c === 'object' ? c : {} } catch { return {} } }
export const duelli = (nome: string): [number, number] => { const v = conto()[nome]; return Array.isArray(v) ? [Number(v[0]) || 0, Number(v[1]) || 0] : [0, 0] }
export const segnaDuello = (nome: string, battuto: boolean) => { const c = conto(), [v, p] = duelli(nome); c[nome] = battuto ? [v + 1, p] : [v, p + 1]; memoria.scrivi('giro.duelli', JSON.stringify(c)) }
export const vintiInTutto = () => NOMI.reduce((s, n) => s + duelli(n)[0], 0)
