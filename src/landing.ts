// La pagina di presentazione, prima del gioco: la prima schermata è la città vera del gioco ripresa in volo (la disegna
// main.ts dietro la pagina), poi le gare sulla carta e il parco auto. Il gioco si carica mentre si legge.

import { attivaCime, sezioneCime } from './cime'
import { AUTO, FORME, type Forma } from './auto'
import { COPPE, SCELTA_COPPA, vinteCoppa } from './coppa'
import { disegnoCoppa } from './coppe-disegni'
import { NOMI, PERSONE, voltoDi } from './rivali'
import { condividi, mostraEsito } from './condividi'
import { conContatto } from './contatti'
import { chiama, conClassifica, iscritto, leggiClassifica } from './classifica'
import { fasciaLanding, msAllaProssima, provaDiOggi, tempoMancante, tempoTesto } from './giorno'
import { apriGiocatore, bottoneMio, chiediPilota, codiceVolto, voltoGiocatore } from './giocatore'
import { apriInfo, type Scheda } from './info'
import { logo, scritta } from './marchio'
import { LOGO } from './logo'
import riprese from './film.json'
import { telefono } from './comandi'
import { memoria } from './memoria'
import { suColore } from './menu'
import { avviaServiceWorker, installa, installabileIOS, quandoInstallabile, suggerimentoVisto, suggerisciIOS } from './pwa'
import { RALLY } from './rally'
import programma from './tracciati.json'

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)
/** «in centro», «ad Acquate», «a Rancio»: dopo «Corri». */
const aDove = (nome: string) => nome === 'Centro' ? 'in centro' : `${/^A/.test(nome) ? 'ad' : 'a'} ${nome}`
const elenco = (v: string[]) => v.map(esc).join(', ')
/** Tutte le gare in un elenco solo, per numero: quelle in città e quelle lunghe (rally.ts). */
/** le coppe che si corrono nei rioni; le altre sono fuori città */
const IN_CITTÀ = new Set(['coppa-lago', 'coppa-ferro', 'coppa-monti', 'coppa-resegone', 'coppa-rioni'])
const LUNGHE = RALLY.map((r) => ({ ...r.prove[0], numero: r.numero, lunga: true, luoghi: r.prove[0].luoghi.filter((l) => l !== 'Metà salita') }))
const GARE = [...programma.map((t) => ({ ...t, lunga: false })), ...LUNGHE].sort((a, b) => a.numero - b.numero)
const posto = (t: { id: string }) => GARE.findIndex((g) => g.id === t.id)
/** I paesi scritti sulla carta grande: nome, dove, e se la scritta finisce lì invece di cominciare. */
const PAESI: [string, number, number, boolean?][] = [['Lecco', 466, 839, true], ['Olginate', 505, 1016, true], ['Mandello', 357, 679], ['Ballabio', 512, 748, true], ['Introbio', 589, 547], ['Premana', 531, 343], ['Resinelli', 473, 700], ['Morterone', 635, 796], ['Carenno', 616, 992], ['Oggiono', 377, 1016, true], ['Onno', 274, 697, true], ['Valmadrera', 397, 862, true], ['Barzio', 607, 607], ['Montevecchia', 402, 1201, true], ['Colico', 443, 138], ['Dervio', 302, 290, true], ['Bellano', 300, 376, true], ['Brivio', 576, 1129], ['Paderno', 572, 1275]]
/** Il profilo in fondo alla pagina è una salita vera: Ballabio – Piani Resinelli. */
const SALITA = GARE.find((g) => g.id === 'ballabio-resinelli')!
/** Quanto è alta l'altimetria nel suo disegno (un'unità ogni due metri, sette nelle gare lunghe): si mostra solo quella, senza vuoto sopra. */
const alto = (t: { quote: number[]; lunga: boolean }) => (t.quote[1] - t.quote[0]) / (t.lunga ? 7 : 2) + 2
// una gara nuova senza ancora il suo posto sulla mappa resta fuori dalla mappa, ma la pagina si apre lo stesso
const numero = (i: number, xy: number[] | null) => !xy ? '' : `<g data-i="${i}" transform="translate(${xy[0]} ${xy[1]})"><path d="M-15 -19H19V13L13 19H-19V-13Z"/><text y="11">${GARE[i].numero}</text></g>`
const vinte = (id: string) => { const n = Number(memoria.leggi(`giro.vittorie.${id}`) || 0); return n ? `. Vinta ${n === 1 ? 'una volta' : `${n} volte`}` : '' }

export interface Landing {
  /** la prima schermata si vede ancora: altrimenti è inutile disegnare il 3D */
  inVista(): boolean
  /** 0 = si vede il 3D, 1 = coperto dalla foto (prima del caricamento e negli stacchi) */
  copri(quanto: number): void
  /** il filmato sta andando: il 3D sotto non serve */
  film(): boolean
  /** che posto si sta guardando, scritto in alto */
  dove(citta: string, posto: string): void
  chiudi(): void
}

/** Le sezioni della pagina, per la barra in alto. */
const SEZIONI = [['l-programma', 'Gare'], ['l-sfida', 'Sfida'], ['l-coppe', 'Coppe'], ['l-piloti', 'Piloti'], ['l-luoghi', 'Luoghi'], ['l-cime', 'Monti'], ['l-premi', 'Premi'], ['l-tempo', 'Tempo'], ['l-auto', 'Auto']]
/** Le foto dei luoghi: la gara, il file, cosa si vede. La prima è la grande. */
const LUOGHI: [string, string, string][] = [['ballabio-resinelli', 'resinelli', 'I tornanti d’autunno, con le pareti dietro'], ['centro', 'centro', 'Il lungolago al tramonto'], ['chiuso', 'chiuso', 'Due auto coi fari accesi, di notte'], ['acquate', 'acquate', 'La gara vista dal drone, sotto le montagne'],
  ['gallerie-36', 'galleria', 'Dentro la galleria San Martino, sotto le lampade'], ['varenna-esino', 'esino', 'I tornanti sopra Varenna, col lago sotto'],
  ['cernusco-montevecchia', 'montevecchia', 'Le colline di Montevecchia in primavera'], ['ramo-lago', 'ramo', 'La strada in riva al lago, verso Colico']]
/** Le livree in mostra: il rione che le regala. */
const LIVREE = ['laorca', 'pescarenico', 'castello', 'belledo', 'rancio', 'chiuso']
/** La stessa strada di Santo Stefano, con ogni cielo e in ogni stagione (public/landing/tempo-*.webp). */
const CIELI: [string, [string, string][]][] = [['Tempo', [['sole', 'Sole'], ['tramonto', 'Tramonto'], ['nebbia', 'Nebbia'], ['pioggia', 'Pioggia'], ['notte', 'Notte'], ['neve', 'Neve']]], ['Stagione', [['primavera', 'Primavera'], ['autunno', 'Autunno'], ['inverno', 'Inverno']]]]

/** Le voci in fondo alla pagina, in tre gruppi. */
const IN_FONDO: [string, string[]][] = [['Si corre', ['l-programma', 'l-sfida', 'l-coppe', 'l-auto']], ['Si guarda', ['l-luoghi', 'l-cime', 'l-tempo', 'l-piloti', 'l-premi']]]

/** Le voci della tendina: icona, nome e una riga che dice cosa c'è dietro. */
const VOCI: Record<string, [string, string, string]> = {
  'l-programma': ['Gare', `${GARE.length} gare tra rioni, laghi e valli`, 'M4 20V5m0 0h11l-2 3.5 2 3.5H4'],
  'l-sfida': ['Sfida del giorno', 'Una gara nuova ogni giorno, uguale per tutti', 'M4 6h16v14H4zM4 10h16M8 3v5m8-5v5m-6 7 1.6 1.6L15 14'],
  'l-coppe': ['Coppe', 'Sei campionati a punti, una gara dopo l’altra', 'M7 4h10v5a5 5 0 0 1-10 0zM4 5h3v3a3 3 0 0 1-3-3zm16 0h-3v3a3 3 0 0 0 3-3zM12 14v4m-4 3h8'],
  'l-auto': ['Auto', 'Dalla citycar al trattore, e le livree dei rioni', 'M3 17v-5l2.5-5.5h13L21 12v5zM3 12h18M6 17v2.5m12-2.5v2.5M6.5 14.5h1m9 0h1'],
  classifica: ['Classifica', 'I tempi di tutti, gara per gara', 'M4 20v-7h4v7m2 0V8h4v12m2 0v-10h4v10'],
  'l-luoghi': ['Luoghi', 'I posti veri dove si corre', 'M12 21s-7-6.5-7-12a7 7 0 0 1 14 0c0 5.5-7 12-7 12zm0-9a3 3 0 1 0 0-6 3 3 0 0 0 0 6z'],
  'l-cime': ['Monti', 'Le cime che vedi mentre corri', 'M2 20 9 8l4 6 3-4 6 10z'],
  'l-tempo': ['Tempo', 'Sole, pioggia, nebbia, notte e neve', 'M7 18h10a4 4 0 0 0 0-8 6 6 0 0 0-11.5 1.5A3.3 3.3 0 0 0 7 18z'],
  'l-piloti': ['Piloti', 'Chi trovi in griglia, e chi ce l’ha con te', 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm-8 9a8 8 0 0 1 16 0'],
  'l-premi': ['Premi', 'Cosa si vince e si monta in officina', 'M12 3l2.6 5.5 6 .8-4.4 4.2 1.1 6L12 16.6 6.7 19.5l1.1-6L3.4 9.3l6-.8z'],
}
const vocetendina = (v: string) => { const [nome, riga, d] = VOCI[v]; return `<button ${v === 'classifica' ? 'data-classifica' : `data-vai="${v}"`}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg><span><b>${nome}</b><small>${riga}</small></span></button>` }

const APRI = '<button class="l-apri" aria-haspopup="dialog" aria-label="Menu"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 5h18M3 12h18M3 19h18"/></svg><span>Menu</span></button>'

export function apriLanding(vaiInGara: (tappa?: string) => void): Landing {
  // la prima volta che si corre si passa dal proprio pilota; se si salta non lo si chiede più
  const entra = (tappa?: string) => chiediPilota(el, { classifica: conClassifica }, () => vaiInGara(tappa))
  const el = document.getElementById('landing')!
  el.hidden = false
  el.innerHTML = `
    <header class="l-barra" inert><div><button class="l-su" aria-label="Torna all’inizio">${scritta()}</button>
      <nav aria-label="Sezioni">${SEZIONI.map(([s, n]) => `<button data-vai="${s}">${n}</button>`).join('')}</nav>${conClassifica ? '<button class="l-classifica" data-classifica>Classifica</button>' : ''}${bottoneMio()}${APRI}<button class="l-gioca">Corri</button></div></header>
    <div class="l-tendina" role="dialog" aria-modal="true" aria-label="Menu" hidden><div class="capo">${scritta()}<button class="chiudi" aria-label="Chiudi il menu"><svg viewBox="0 0 24 24"><path d="M4 4 20 20M20 4 4 20"/></svg></button></div>
      <div class="corpo">${bottoneMio('t-mio')}${IN_FONDO.map(([titolo, voci], g) => `<h3>${titolo}</h3><div class="t-gruppo">${voci.map((v) => vocetendina(v)).join('')}${g === 0 && conClassifica ? vocetendina('classifica') : ''}</div>`).join('')}
        <div class="t-altro"><button class="l-installa" hidden>Installa sul telefono</button><button data-info="gioco">Come si gioca</button><button class="l-condividi">Condividi</button><button data-info="crediti">Crediti</button></div></div>
      <button class="l-gioca">Corri</button></div>
    <section class="l-eroe">
      <div class="l-foto"></div><video class="l-film" muted loop playsinline disablepictureinpicture preload="auto" tabindex="-1" aria-hidden="true"></video>
      <nav>${bottoneMio()}${conClassifica ? '<button data-classifica>Classifica</button>' : ''}<button class="l-installa" hidden>Installa</button><button class="l-condividi">Condividi</button><button data-info="gioco">Come si gioca</button><button data-info="crediti">Crediti</button>${APRI}</nav>
      ${suggerisciIOS() ? '<p class="l-ios"><span>Per averlo come un’app: tocca <b>Condividi</b> e poi <b>Aggiungi alla schermata Home</b>.</span><button aria-label="Chiudi il suggerimento">×</button></p>' : ''}
      <p class="l-dove"><b>Santo Stefano</b><span>Gara a 8 auto in riva al lago</span></p>
      <h1>${logo()}</h1>
      <div class="l-invito"><p>Si corre a Lecco, sulle strade vere: ${GARE.length} gare tra i rioni, il lago dei Promessi Sposi e i tornanti della Grigna.</p><button class="l-gioca">Corri</button></div>
    </section>
    <section class="l-programma">
      <div class="l-carta"><div class="citta">
        <img src="./landing/mappa-giro.webp" alt="Carta in rilievo di Lecco, tra il lago e le montagne, con i percorsi delle gare in città" width="1500" height="1935" loading="lazy" decoding="async">
        <svg viewBox="0 0 1000 1290" aria-hidden="true">${programma.map((t) => `<path class="bordo" d="${t.m}"/>`).join('')}${programma.map((t) => `<path class="via" data-i="${posto(t)}" d="${t.m}"/>`).join('')}
          <path class="bordo scelta"/><path class="scelta" pathLength="1"/>
          ${programma.map((t) => numero(posto(t), t.n)).join('')}</svg>
      </div><div class="territorio">
        <img src="./landing/mappa-territorio.webp" alt="Carta in rilievo del lago da Colico a Lecco, della Valsassina, della Brianza e dell’Adda, con i percorsi delle gare lunghe" width="1200" height="1552" loading="lazy" decoding="async">
        <svg viewBox="0 0 1000 1290" aria-hidden="true">${LUNGHE.map((t) => `<path class="bordo" d="${t.m}"/>`).join('')}${LUNGHE.map((t) => `<path class="via" data-i="${posto(t)}" d="${t.m}"/>`).join('')}
          <path class="bordo scelta"/><path class="scelta" pathLength="1"/>
          ${PAESI.map(([n, x, y, fine]) => `<text class="paese" x="${x}" y="${y}"${fine ? ' style="text-anchor:end"' : ''}>${n}</text>`).join('')}
          ${LUNGHE.map((t, i) => numero(posto(t), [[555, 940], [551, 726], [448, 700], [537, 871], [450, 901], [415, 929], [603, 747], [316, 742], [594, 966], [321, 953], [435, 887], [374, 489], [664, 716], [589, 900], [337, 591], [673, 1039], [450, 1214], [401, 207], [406, 260], [398, 405], [598, 1205], [460, 1039], [248, 478], [402, 798]][i] ?? null)).join('')}</svg>
      </div></div>
      <div class="l-elenco"><h2>Le ${GARE.length} gare</h2>
        ${[false, true].map((extra) => `${extra ? '<h3>Extra, le più lunghe</h3>' : ''}<ol>${GARE.map((t, i) => t.lunga !== extra ? '' : `<li><button class="riga" data-i="${i}" aria-expanded="false" aria-controls="gara-${t.id}"><b>${t.numero}</b><strong>${esc(t.nome)}</strong><span>${String(t.km).replace('.', ',')} km</span></button>
          <div class="dentro" id="gara-${t.id}" hidden>
            <svg viewBox="0 ${76 - alto(t)} 300 ${alto(t) + 2}" style="height:${Math.round(alto(t) * 1.35) + 3}px" preserveAspectRatio="none" role="img" aria-label="Altimetria: da ${t.quote[0]} a ${t.quote[1]} metri"><path d="${t.alt}L300 78L0 78Z"/></svg>
            <p class="quote">Da ${t.quote[0]} a ${t.quote[1]} m di quota. Contro 7 avversari o a cronometro${vinte(t.id)}</p><p>${elenco(t.luoghi)}</p>
            <button class="corri" data-t="${t.id}">Corri ${t.lunga ? 'questa gara' : aDove(esc(t.nome))}</button></div></li>`).join('')}</ol>`).join('')}</div></section>
    ${fasciaLanding(suColore)}
    ${conClassifica ? `<section class="l-generale" hidden><svg class="l-generale-monti" viewBox="40 40 920 ${LOGO.monte - 40}" preserveAspectRatio="none" aria-hidden="true"><path d="${LOGO.cresta}"/><rect x="0" y="${LOGO.monte - 4}" width="1000" height="60"/></svg>
      <div class="l-generale-testo"><p class="l-generale-etichetta">Classifica</p><h2>Chi è davanti a tutti</h2>
      <p>I tre piloti veri con più punti. Ogni arrivo contro i piloti del computer ne vale, di più ai livelli difficili, e nelle coppe il triplo: conta il risultato migliore di ogni gara. A pari punti passa avanti chi ha vinto di più.</p>
      <p class="l-generale-quanti"></p><p class="l-generale-mese" hidden></p><button class="l-generale-tutta" data-classifica>Classifica completa</button></div><ol class="cl-podio" aria-label="Il podio della classifica a punti"></ol></section>` : ''}
    <section class="l-coppe"><div class="l-coppe-testa"><h2>Una gara dopo l’altra</h2><p>Undici coppe contro gli stessi sette avversari. Punti a ogni arrivo, chi è in testa riparte dal fondo e l’ultima gara vale doppio.</p></div>
      ${[['In città', 'I rioni di Lecco e i monti sopra', COPPE.filter((c) => IN_CITTÀ.has(c.id))], ['Fuori città', 'Il lago, le valli, la Brianza e l’Adda', COPPE.filter((c) => !IN_CITTÀ.has(c.id))]].map(([t, sotto, cc]) => `<div class="l-coppe-gruppo"><h3>${t}<small>${sotto}</small></h3><div class="gruppo" style="--n:${(cc as typeof COPPE).length}">${(cc as typeof COPPE).map((c) => `<button data-t="${SCELTA_COPPA}${c.id}">${disegnoCoppa(c.id)}<div class="gradino"><b>${esc(c.nome)}</b><ol>${(c.gare.length > 5 ? [c.gare[0], c.gare[1], c.gare[2]] : c.gare).map((g) => `<li>${esc(g.nome)}</li>`).join('')}${c.gare.length > 5 ? `<li class="ancora">e gli altri ${c.gare.length - 3} rioni</li>` : ''}</ol><span>${c.gare.length} gare, ${String(Math.round(c.gare.reduce((s, g) => s + g.km, 0) * 10) / 10).replace('.', ',')} km${vinteCoppa(c.id) ? '. Già vinta' : ''}</span><i class="si-corre">Corri</i></div></button>`).join('')}</div></div>`).join('')}</div></section>
    <section class="l-piloti"><h2>Chi trovi in griglia</h2><p>Sono venti e in ogni gara se ne presentano sette, a sorte. Uno ce l’ha con te finché non lo batti. L’ottavo posto è il tuo. Tocca un pilota per la sua scheda: come guida, cosa dice e il suo garage.</p>
      ${bottoneMio('l-mio')}
      <ul>${NOMI.map((n) => `<li><button data-rivale="${esc(n)}" aria-label="La scheda di ${esc(n)}">${voltoDi(n)}<b>${n.charAt(0).toUpperCase() + n.slice(1)}</b><span>${esc(PERSONE[n].mestiere)}</span><q>${esc(PERSONE[n].motto)}</q></button></li>`).join('')}</ul></section>
    <section class="l-luoghi"><h2>Dal lago ai tornanti</h2><p>Il lungolago e i rioni di Lecco, la riva fino a Colico, le gallerie della 36, i tornanti sopra Varenna e ai Resinelli, le colline della Brianza: ${GARE.length} gare, tutte su strade vere.</p>
      <div>${LUOGHI.map(([id, f, cosa]) => { const g = GARE.find((t) => t.id === id)!; return `<button data-t="${id}"><img src="./landing/luogo-${f}.webp" alt="${cosa}" width="${f === 'resinelli' ? 1500 : 1100}" height="${f === 'resinelli' ? 938 : 688}" loading="lazy" decoding="async"><span><b>${esc(g.nome)}</b><i>${String(g.km).replace('.', ',')} km, fino a ${g.quote[1]} m</i></span></button>` }).join('')}</div></section>
    ${sezioneCime((id) => esc(GARE.find((g) => g.id === id)!.nome))}
    <section class="l-premi"><div class="l-premi-testo"><h2>Vinci e ridipingi l’auto</h2><p>Ogni gara ha il suo disegno. La vinci, e lo metti sull’auto che vuoi. In officina trovi anche neon, cerchi, fumo colorato, fiamme e una lucia da portare sul tetto. Chi vince in centro a Lecco si porta a casa la bluceleste, con lo scudo del Resegone sul cofano. C’è anche una cartolina, da mandare a chi è arrivato dietro.</p></div>
      <ul>${LIVREE.map((id) => `<li><img src="./landing/livrea-${id}.webp" alt="Un’auto con il disegno di ${esc(GARE.find((t) => t.id === id)!.nome)}" width="640" height="400" loading="lazy" decoding="async"><b>${esc(GARE.find((t) => t.id === id)!.nome)}</b></li>`).join('')}</ul>
      <img class="l-cartolina" src="./landing/cartolina.webp" alt="La cartolina di una vittoria a Pescarenico, al tramonto" width="1000" height="813" loading="lazy" decoding="async"></section>
    <section class="l-tempo"><div class="l-cielo"><img src="./landing/tempo-sole.webp" alt="La strada sul lago a Santo Stefano nel gioco: sole" width="1600" height="800" loading="lazy" decoding="async"></div>
      <div class="l-cieli"><h2>Stessa strada, altro cielo</h2>${CIELI.map(([n, v]) => `<div role="group" aria-label="${n}">${v.map(([f, t]) => `<button data-cielo="${f}" aria-pressed="${f === 'sole'}">${t}</button>`).join('')}</div>`).join('')}</div></section>
    <section class="l-auto"><h2>Le ${FORME.length} auto</h2><p>In carriera si parte con quattro e le altre si vincono. In libera ci sono tutte da subito.</p>
      <ul>${FORME.map((f) => `<li><button data-auto="${f}" style="--c:${AUTO[f].tinta};--sc:${suColore(AUTO[f].tinta)}" aria-label="Guarda da vicino ${esc(AUTO[f].nome)}"><img src="./auto/${f}.webp" alt="" width="480" height="300" loading="lazy" decoding="async"><b>${AUTO[f].nome}</b> ${AUTO[f].tipo}</button></li>`).join('')}</ul></section>
    <footer>
      <svg class="l-profilo" viewBox="0 ${76 - alto(SALITA)} 300 ${alto(SALITA) + 2}" preserveAspectRatio="none" aria-hidden="true"><path d="${SALITA.alt}L300 84L0 84Z"/></svg>
      <div class="l-fondo"><div class="l-firma">${logo()}</div>
        <div class="l-via"><button class="l-gioca">Corri</button></div>
        <nav aria-label="In fondo alla pagina">${IN_FONDO.map(([titolo, voci]) => `<div><h3>${titolo}</h3><ul>${voci.map((k) => `<li><button data-vai="${k}">${SEZIONI.find(([s]) => s === k)![1]}</button></li>`).join('')}</ul></div>`).join('')}
          <div><h3>Le pagine</h3><ul><li><a href="./gare/">Tutte le gare</a></li><li><a href="./giorno/">La sfida del giorno</a></li><li><a href="./classifica/">La classifica</a></li></ul></div>
          <div><h3>Il gioco</h3><ul><li><button data-pilota>Il tuo pilota</button></li><li><button data-info="gioco">Come si gioca</button></li><li><button class="l-condividi">Condividi</button></li><li><button data-info="crediti">Crediti</button></li>${conContatto ? '<li><button data-info="locali">Il tuo locale</button></li>' : ''}</ul></div></nav></div>
      <div class="l-note"><p>Nel gioco le strade sono chiuse. In città si va piano.</p><p>Mappa © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a></p><p>Realizzato da Skaffo. © 2026 Skaffo</p><button class="l-su">Torna in cima</button></div></footer>`
  el.scrollTop = 0
  const foto = el.querySelector<HTMLElement>('.l-foto')!, eroe = el.querySelector<HTMLElement>('.l-eroe')!
  el.querySelectorAll<HTMLElement>('[data-info]').forEach((b) => b.addEventListener('click', () => apriInfo(el, b.dataset.info as Scheda)))
  el.querySelectorAll<HTMLElement>('[data-rivale]').forEach((b) => b.addEventListener('click', () => void import('./pilota-grande').then((m) => m.apriPilota(el, b.dataset.rivale!))))
  el.querySelectorAll<HTMLElement>('[data-auto]').forEach((b) => b.addEventListener('click', () => void import('./auto-grande').then((m) => m.apriAuto(el, b.dataset.auto as Forma))))
  el.querySelectorAll('.l-gioca:not([data-t])').forEach((b) => b.addEventListener('click', () => entra()))
  el.querySelectorAll<HTMLElement>('[data-t]').forEach((b) => b.addEventListener('click', () => entra(b.dataset.t)))
  attivaCime(el)
  el.querySelectorAll('[data-classifica]').forEach((b) => b.addEventListener('click', () => void import('./classifiche').then((m) => m.apriClassifiche(el))))
  el.querySelectorAll('[data-mio], [data-pilota]').forEach((b) => b.addEventListener('click', () => apriGiocatore(el, { classifica: conClassifica })))
  // il cielo: la foto nuova entra di taglio sopra la vecchia, solo quando è pronta. Le altre si scaricano quando si arriva lì
  const cielo = el.querySelector<HTMLElement>('.l-cielo')!, bottoni = [...el.querySelectorAll<HTMLElement>('[data-cielo]')], pronte = new Map<string, HTMLImageElement>()
  const prendi = (f: string, nome: string) => {
    let i = pronte.get(f)
    if (!i) { i = new Image(); i.src = `./landing/tempo-${f}.webp`; i.alt = `La strada sul lago a Santo Stefano nel gioco: ${nome.toLowerCase()}`; pronte.set(f, i) }
    return i
  }
  let voluto = 'sole'
  for (const b of bottoni) b.addEventListener('click', async () => {
    const f = b.dataset.cielo!, i = prendi(f, b.textContent!)
    if (f === voluto) return
    voluto = f
    for (const x of bottoni) x.setAttribute('aria-pressed', String(x === b))
    await i.decode().catch(() => {})
    if (voluto !== f) return
    i.classList.remove('entra'); cielo.append(i); void i.offsetWidth; i.classList.add('entra')
    while (cielo.children.length > 2) cielo.firstElementChild!.remove()
  })
  const arriva = new IntersectionObserver((v) => {
    if (!v.some((x) => x.isIntersecting)) return
    arriva.disconnect()
    if (!(navigator as { connection?: { saveData?: boolean } }).connection?.saveData) for (const b of bottoni) prendi(b.dataset.cielo!, b.textContent!)
  }, { root: el })
  arriva.observe(cielo)
  // la barra: scende quando la prima schermata sta per finire e segna in che sezione si è
  const barra = el.querySelector<HTMLElement>('.l-barra')!, calmo = matchMedia('(prefers-reduced-motion: reduce)').matches
  const voci = SEZIONI.map(([s]) => ({ b: barra.querySelector<HTMLElement>(`[data-vai="${s}"]`)!, s: el.querySelector<HTMLElement>(`.${s}`)! }))
  const segna = () => {
    const y = el.scrollTop, giù = y > eroe.offsetHeight * 0.6, qui = voci.filter((v) => v.s.offsetTop <= y + el.clientHeight * 0.4).pop()
    barra.classList.toggle('giu', giù); barra.inert = !giù
    for (const v of voci) if (v === qui) v.b.setAttribute('aria-current', 'true'); else v.b.removeAttribute('aria-current')
  }
  el.addEventListener('scroll', segna, { passive: true })
  const vai = (y: number) => el.scrollTo({ top: y, behavior: calmo ? 'auto' : 'smooth' })
  // la tendina: un tocco apre tutte le voci insieme, e si chiude da sola quando se ne sceglie una
  const tendina = el.querySelector<HTMLElement>('.l-tendina')!, chiudiT = () => { tendina.hidden = true; removeEventListener('keydown', escT) }, escT = (e: KeyboardEvent) => { if (e.key === 'Escape') chiudiT() }
  el.querySelectorAll('.l-apri').forEach((b) => b.addEventListener('click', () => { tendina.hidden = false; addEventListener('keydown', escT); tendina.querySelector<HTMLElement>('.chiudi')!.focus() }))
  tendina.addEventListener('click', (e) => { if ((e.target as HTMLElement).closest('button:not(.l-condividi)')) chiudiT() })
  el.querySelectorAll('.l-su').forEach((b) => b.addEventListener('click', () => vai(0)))
  el.querySelectorAll<HTMLElement>('[data-vai]').forEach((b) => b.addEventListener('click', () => vai(el.querySelector<HTMLElement>(`.${b.dataset.vai}`)!.offsetTop - barra.firstElementChild!.clientHeight + 1)))
  // le gare: una aperta alla volta, la stessa accesa in rosso sulla carta. Per quelle fuori città la carta si allarga fino alla Valsassina
  const prog = el.querySelector<HTMLElement>('.l-programma')!, carta = prog.querySelector<HTMLElement>('.l-carta')!
  // sul computer la carta resta accanto all'elenco e si sposta finché il percorso scelto è in mezzo alla parte che si vede
  const affianco = matchMedia('(min-width: 901px), (min-width: 641px) and (orientation: landscape)')
  let scelta = 0
  const inquadra = () => {
    for (const foglio of carta.querySelectorAll<HTMLElement>(':scope > div')) {
      const via = foglio.querySelector<SVGPathElement>(`.via[data-i="${scelta}"]`)
      if (!via) continue
      const r = via.getBBox(), alta = foglio.offsetHeight, vista = carta.clientHeight, sopra = affianco.matches ? 58 : 0
      const y = Math.max(vista - alta, Math.min(0, sopra + (vista - sopra) / 2 - ((r.y + r.height / 2) / 1290) * alta))
      // sul telefono il foglio è più largo dello schermo: ci si sposta anche di lato
      const largo = foglio.offsetWidth, x = Math.max(carta.clientWidth - largo, Math.min(0, carta.clientWidth / 2 - ((r.x + r.width / 2) / 1000) * largo))
      foglio.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`
    }
  }
  const misura = new ResizeObserver(() => { prog.style.setProperty('--barra', `${barra.firstElementChild!.clientHeight}px`); inquadra() }); misura.observe(carta)
  /** La gara scelta si vede tutta. Dall'elenco la riga resta sotto il puntatore, anche se sopra se ne chiude un'altra. */
  const mostra = (i: number, daRiga: boolean) => {
    const riga = prog.querySelectorAll<HTMLElement>('.riga')[i], prima = riga.getBoundingClientRect().top
    apri(i)
    if (daRiga) el.scrollTop += riga.getBoundingClientRect().top - prima
    // sul telefono la carta sta ferma in alto, sotto la barra, e la gara aperta le finisce subito sotto
    const alto = affianco.matches ? 74 : barra.firstElementChild!.clientHeight + carta.offsetHeight + 6
    // prima la sezione riempie lo schermo (così la carta si vede intera), poi la gara aperta ci sta tutta
    const P = prog.getBoundingClientRect(), fondo = P.bottom - el.clientHeight
    let d = !affianco.matches ? 0 : P.top > 0 ? P.top : fondo < 0 ? fondo : 0
    const a = riga.getBoundingClientRect().top - alto - d, b = riga.parentElement!.getBoundingClientRect().bottom - el.clientHeight + 16 - d
    if (a < 0) d += a; else if (b > 0) d += Math.min(a, b)
    if (Math.abs(d) > 1) vai(el.scrollTop + d)
  }
  // sul telefono si guarda una gara alla volta, con le frecce o strisciando sulla carta; l'elenco intero si apre a richiesta
  const scorri = document.createElement('div'); scorri.className = 'l-scorri'
  scorri.innerHTML = `<button data-verso="-1" aria-label="Gara precedente"><svg viewBox="0 0 24 24"><path d="M15 4 7 12l8 8"/></svg></button><p aria-live="polite"></p><button data-verso="1" aria-label="Gara successiva"><svg viewBox="0 0 24 24"><path d="m9 4 8 8-8 8"/></svg></button>`
  carta.after(scorri)
  const tutte = document.createElement('button'); tutte.className = 'l-tutte'; tutte.setAttribute('aria-expanded', 'false'); tutte.textContent = `Elenco delle ${GARE.length} gare`
  prog.querySelector('.l-elenco')!.append(tutte)
  const unaAllaVolta = () => !affianco.matches && !prog.classList.contains('aperto'), accanto = (n: number) => apri((scelta + n + GARE.length) % GARE.length)
  scorri.querySelectorAll<HTMLElement>('button').forEach((b) => b.addEventListener('click', () => accanto(Number(b.dataset.verso))))
  tutte.addEventListener('click', () => { const si = prog.classList.toggle('aperto'); tutte.setAttribute('aria-expanded', String(si)); tutte.textContent = si ? 'Chiudi l’elenco' : `Elenco delle ${GARE.length} gare`; if (si) mostra(scelta, false); else vai(prog.offsetTop - barra.firstElementChild!.clientHeight + 1) })
  let dito: [number, number] | null = null
  carta.addEventListener('touchstart', (e) => { dito = e.touches.length === 1 ? [e.touches[0].clientX, e.touches[0].clientY] : null }, { passive: true })
  carta.addEventListener('touchend', (e) => { if (!dito || !unaAllaVolta()) return; const dx = e.changedTouches[0].clientX - dito[0], dy = e.changedTouches[0].clientY - dito[1]; if (Math.abs(dx) > 44 && Math.abs(dx) > Math.abs(dy) * 1.6) accanto(dx < 0 ? 1 : -1) }, { passive: true })
  const apri = (i: number) => {
    scelta = i
    scorri.querySelector('p')!.innerHTML = `<b>${GARE[i].numero}</b><strong>${esc(GARE[i].nome)}</strong><span>${String(GARE[i].km).replace('.', ',')} km</span>`
    prog.querySelectorAll<HTMLElement>('.riga').forEach((b, k) => { b.setAttribute('aria-expanded', String(k === i)); (b.nextElementSibling as HTMLElement).hidden = k !== i })
    prog.querySelectorAll<SVGElement>('g[data-i]').forEach((g) => g.classList.toggle('accesa', Number(g.dataset.i) === i))
    carta.classList.toggle('larga', GARE[i].lunga)
    carta.querySelectorAll(`.${GARE[i].lunga ? 'territorio' : 'citta'} .scelta`).forEach((p) => { p.setAttribute('d', GARE[i].m); p.classList.remove('corre'); void p.getBoundingClientRect(); p.classList.add('corre') })
    inquadra()
  }
  prog.querySelectorAll<HTMLElement | SVGElement>('[data-i]').forEach((b) => {
    const i = Number(b.dataset.i), sopra = (sì: boolean) => prog.querySelectorAll(`[data-i="${i}"]`).forEach((x) => x.classList.toggle('sopra', sì))
    b.addEventListener('click', () => { if (unaAllaVolta()) apri(i); else mostra(i, b.classList.contains('riga')) })
    b.addEventListener('pointerenter', () => sopra(true)); b.addEventListener('pointerleave', () => sopra(false))
  })
  apri(Math.max(0, GARE.findIndex((t) => t.id === (memoria.leggi('giro.tappa') ?? 'centro'))))
  // gioco installabile: pulsante «Installa» quando il browser lo offre, suggerimento una volta sola su iPhone
  // (su iPhone il pulsante resta sempre e riapre il suggerimento, che da solo si mostra una volta sola)
  const inst = el.querySelectorAll<HTMLButtonElement>('.l-installa'), suIOS = installabileIOS()
  const stacca = quandoInstallabile((si) => inst.forEach((b) => { b.hidden = !si && !suIOS }))
  const suggerimento = () => {
    let ios = el.querySelector<HTMLElement>('.l-ios')
    if (!ios) {
      ios = document.createElement('p'); ios.className = 'l-ios'
      ios.innerHTML = '<span>Per averlo come un’app: tocca <b>Condividi</b> e poi <b>Aggiungi alla schermata Home</b>.</span><button aria-label="Chiudi il suggerimento">×</button>'
      el.querySelector('.l-eroe')!.appendChild(ios)
    }
    const c = ios; suggerimentoVisto(); c.querySelector('button')!.addEventListener('click', () => c.remove())
  }
  inst.forEach((b) => b.addEventListener('click', () => {
    if (!tendina.hidden) chiudiT()
    void installa().then((fatto) => { if (!fatto && suIOS) suggerimento() })
  }))
  if (el.querySelector('.l-ios')) suggerimento()
  el.querySelectorAll<HTMLButtonElement>('.l-condividi').forEach((cond) => cond.addEventListener('click', async () => mostraEsito(cond, await condividi({ testo: 'Una gara in 3D sulle strade vere di Lecco: tra i rioni, lungo il lago e su per le montagne. Si gioca nel browser, anche sul telefono.' }))))
  avviaServiceWorker()
  const manca = el.querySelector<HTMLElement>('[data-manca]')!, orologio = setInterval(() => { manca.textContent = tempoMancante(msAllaProssima()) }, 1000)
  // il più veloce di oggi: si chiede solo quando la fascia sta per vedersi
  const primo = el.querySelector<HTMLElement>('.l-sfida-primo')!, guarda = new IntersectionObserver((v) => {
    if (!v.some((x) => x.isIntersecting)) return
    guarda.disconnect()
    const p = provaDiOggi()
    dispatchEvent(new CustomEvent('giro:arriva', { detail: p.tappa })) // la strada di oggi si scarica già (main.ts)
    if (conClassifica) leggiClassifica(p.tappa, p.n, 1).then(([r]) => { if (r) { primo.innerHTML = `Da battere: <b>${esc(r.nome)}</b>, ${tempoTesto(Number(r.tempo))}`; primo.hidden = false } }).catch(() => {})
  }, { root: el, rootMargin: '300px' })
  guarda.observe(primo.parentElement!)
  // il podio della classifica a punti (classifica_punti, la prima scheda della classifica online): si chiede quando sta per vedersi;
  // senza rete, senza piloti o col database vecchio la fascia resta nascosta
  const generale = el.querySelector<HTMLElement>('.l-generale')
  if (generale) {
    const vede = new IntersectionObserver((v) => {
      if (!v.some((x) => x.isIntersecting)) return
      vede.disconnect()
      type Riga = { posizione: number; nome: string; volto: string; punti: number; vittorie: number; gare: number; mio: boolean; piloti: number }
      chiama<Riga[]>('classifica_punti', { p_quanti: 3, p_codice: iscritto() }).then((righe) => {
        const tre = (righe ?? []).filter((r) => Number(r.posizione) <= 3).slice(0, 3) // oltre i tre c'è solo la riga di chi guarda
        if (!tre.length) return
        const punti = (n: number) => `${n.toLocaleString('it-IT')} ${n === 1 ? 'punto' : 'punti'}`
        generale.querySelector('.cl-podio')!.innerHTML = tre.map((r, i) => `<li class="g${i + 1} ${r.mio ? 'tu' : ''}" data-classifica role="button" tabindex="0" aria-label="${Number(r.posizione)}° ${esc(r.nome)}: ${punti(Number(r.punti))}, ${Number(r.vittorie)} vittorie in ${Number(r.gare)} gare. Apri la classifica">
          ${voltoGiocatore(r.volto || (r.mio ? codiceVolto() : ''), r.nome)}<b>${esc(r.nome)}</b><span>${punti(Number(r.punti))}</span><i>${Number(r.posizione)}</i></li>`).join('')
        const n = Number(tre[0].piloti)
        generale.querySelector('.l-generale-quanti')!.textContent = n > 3 ? `Su ${n} piloti in classifica.` : ''
        generale.querySelectorAll<HTMLElement>('li[data-classifica]').forEach((li) => {
          const apri = () => void import('./classifiche').then((m) => m.apriClassifiche(el))
          li.addEventListener('click', apri); li.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); apri() } })
        })
        generale.hidden = false
        // il campionato del mese (supabase/mese.sql): chi è in testa adesso e chi ha vinto il mese prima; senza, la riga non c'è
        void import('./classifiche').then(async ({ nomeMese, mesePrima }) => {
          const m = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Rome', year: 'numeric', month: '2-digit' }).format(Date.now()).slice(0, 7), zitto = () => null
          const [ora, prima] = await Promise.all([chiama<Riga[]>('classifica_mese', { p_mese: m, p_quanti: 1 }).catch(zitto), chiama<Riga[]>('classifica_mese', { p_mese: mesePrima(m), p_quanti: 1 }).catch(zitto)])
          if (!ora) return
          const a = ora[0], b = prima?.[0], riga = generale.querySelector<HTMLElement>('.l-generale-mese')!
          riga.innerHTML = `<b>Campionato di ${nomeMese(m)}</b>: ${a ? `in testa ${esc(a.nome)} con ${punti(Number(a.punti))}.` : 'nessuno ha ancora punti, il primo posto è libero.'}${b ? ` A ${nomeMese(mesePrima(m))} ha vinto ${esc(b.nome)}.` : ''}`
          riga.hidden = false
        })
      }).catch(() => {})
    }, { root: el, rootMargin: '400px' })
    vede.observe(generale.previousElementSibling ?? generale)
  }
  // il filmato: pezzi di gare diverse girati nel gioco (scripts/film.mjs). Chi vuole meno movimento tiene la foto; se il telefono non
  // lo fa partire (risparmio di energia, risparmio dati) resta il volo dal vivo sulla propria tappa
  const film = el.querySelector<HTMLVideoElement>('.l-film')!, risparmia = (navigator as { connection?: { saveData?: boolean } }).connection?.saveData, inPiedi = matchMedia('(orientation: portrait)')
  let gira = false, qualeRipresa = -1
  const dove = (citta: string, posto: string) => { const d = el.querySelector('.l-dove'); if (d) d.innerHTML = `<b>${esc(citta)}</b><span>${esc(posto)}</span>` }
  const didascalia = () => {
    let i = riprese.length - 1; while (i && film.currentTime < Number(riprese[i][0])) i--
    if (gira && i !== qualeRipresa) { qualeRipresa = i; dove(String(riprese[i][1]), String(riprese[i][2])) }
  }
  const senza = () => { gira = false; film.remove() }
  // sul telefono il filmato leggero (540×1080 e 1280×720): metà dei dati
  const carica = () => { const t = film.currentTime; film.src = `./landing/film-${inPiedi.matches ? 'alto' : 'largo'}${telefono() ? '-tel' : ''}.mp4`; film.currentTime = t; film.play().catch((e: Error) => { if (e.name !== 'AbortError') senza() }) }
  const vista = new IntersectionObserver(([v]) => { if (!film.isConnected || !film.src) return; if (v.isIntersecting) void film.play().catch(() => {}); else film.pause() }, { root: el })
  if (calmo || risparmia) film.remove()
  else {
    film.muted = true
    film.addEventListener('playing', () => { gira = true; film.classList.add('va'); didascalia() })
    film.addEventListener('timeupdate', didascalia); film.addEventListener('error', senza)
    inPiedi.addEventListener('change', carica); carica(); vista.observe(eroe)
  }
  let scritto = ''
  return {
    film: () => gira,
    inVista: () => el.scrollTop < eroe.offsetHeight,
    copri: (q) => { const v = q.toFixed(2); if (v !== scritto) foto.style.opacity = scritto = v },
    dove: (citta, posto) => { if (!gira) dove(citta, posto) },
    chiudi: () => { gira = false; inPiedi.removeEventListener('change', carica); vista.disconnect(); film.pause(); film.removeAttribute('src'); film.load(); clearInterval(orologio); guarda.disconnect(); misura.disconnect(); stacca(); arriva.disconnect(); el.removeEventListener('scroll', segna); el.hidden = true; el.innerHTML = '' },
  }
}
