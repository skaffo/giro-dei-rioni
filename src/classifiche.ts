// La classifica online tutta insieme: i punti di gare e coppe, i tempi (la media dei posti), gara per gara e la sfida di oggi, con la propria posizione sempre in
// vista. I dati sono gli stessi del riquadro all'arrivo (classifica.ts); qui si legge soltanto, non parte niente.

import { LOGO } from './logo'
import { logo } from './marchio'
import { tempoRecord } from './fantasma'
import { AUTO, type Forma } from './auto-dati'
import { chiama, iscritto, leggiClassifica, type RigaOnline } from './classifica'
import { apriGiocatore, chiSono, codiceVolto, haGiocatore, inClassificaDaSolo, voltoGiocatore } from './giocatore'
import { dove, provaDiOggi, tempoTesto } from './giorno'
import { suColore } from './menu'
import { mandaPunti, meseDiLecco } from './punti'
import { RALLY } from './rally'
import { COPPE, ORO } from './coppa'
import { memoria } from './memoria'
import programma from './tracciati.json'

interface Generale { posizione: number; nome: string; volto: string; media: number; vittorie: number; gare: number; mio: boolean; piloti: number }
interface TempoPilota { gara: string; posizione: number; piloti: number; tempo: number; primo_tempo: number; secondo_tempo: number | null; auto: string }
interface RisultatoPilota { gara: string; posto: number; livello: number; auto: string; punti: number; quando: string }
interface Punti { posizione: number; nome: string; volto: string; punti: number; vittorie: number; gare: number; mio: boolean; piloti: number; mese?: string }
/** «gennaio» da «2027-01» */
export const nomeMese = (m: string) => ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'][Number(m.slice(5, 7)) - 1] ?? ''
/** il mese prima di «2027-01»: «2026-12» */
export const mesePrima = (m: string) => { const a = Number(m.slice(0, 4)), n = Number(m.slice(5, 7)); return n > 1 ? `${a}-${String(n - 1).padStart(2, '0')}` : `${a - 1}-12` }
interface Gara { gara: string; piloti: number; primo: string; primo_volto: string; primo_tempo: number; posizione: number | null; tempo: number | null }
const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)
const GARE = [...programma.map((t) => ({ id: t.id, nome: t.nome, numero: t.numero, colore: t.colore, w: t.w, h: t.h, d: t.d })), ...RALLY.map((r) => ({ id: r.id, nome: r.nome, numero: r.numero, colore: r.colore, w: r.prove[0].w, h: r.prove[0].h, d: r.prove[0].d }))].sort((a, b) => a.numero - b.numero)
const tracciato = (g: (typeof GARE)[number], classe = '') => { const m = Math.max(g.w, g.h) * 0.06; return `<svg class="cl-via ${classe}" viewBox="${-m} ${-m} ${g.w + 2 * m} ${g.h + 2 * m}" aria-hidden="true"><path vector-effect="non-scaling-stroke" d="${g.d}"/></svg>` }
const quante = (n: number, una: string, tante: string) => `${n} ${n === 1 ? una : tante}`

/** Quante gare servono per entrare nella media (come in supabase/schema.sql). */
const TU = 3, PUNTI = 4, GARE_MINIME = 5, conVirgola = (n: number) => Number(n).toFixed(1).replace('.', ',')

/** `subito: 'tu'` apre sulle proprie gare (dal profilo, sopra il compositore). */
export function apriClassifiche(dove_: HTMLElement, subito?: 'tu') {
  const fuoco = document.activeElement as HTMLElement | null, el = document.createElement('div'), oggi = provaDiOggi()
  const sopra = !!dove_.querySelector('.crea')
  /** la generale si propone solo se nel database c'è (l'ultima volta c'era): se no la linguetta comparirebbe e sparirebbe */
  let conGenerale = memoria.leggi('giro.generale') === 'si', conPunti = memoria.leggi('giro.generale.punti') === 'si'
  let scheda = subito ? TU : conPunti ? PUNTI : conGenerale ? 0 : 1, generale: Generale[] | null = null, punti: Punti[] | null = null, gare: Gara[] | null = null, giorno: RigaOnline[] | null = null, stato: 'carica' | 'ok' | 'vecchio' | 'rete' = 'carica'
  let toccata = false
  /** il campionato del mese (supabase/mese.sql): null finché il database non ce l'ha */
  let mese: Punti[] | null = null, campioni: Punti[] | null = null, delMese = memoria.leggi('giro.classifica.periodo') === 'mese'
  const tempi = new Map<string, RigaOnline[]>()
  const ultima = memoria.leggi('giro.tappa'); let aperta = GARE.some((g) => g.id === ultima) ? ultima! : GARE[0].id
  el.className = `classifiche ${sopra ? 'sopra' : ''}`
  el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Classifica online')
  el.innerHTML = `<svg class="cl-monti" viewBox="40 60 920 ${LOGO.monte - 60}" preserveAspectRatio="none" aria-hidden="true"><path d="${LOGO.cresta}"/></svg><header class="cl-testa"><span class="cl-logo">${logo()}</span><h2>Classifica</h2><div class="cl-schede" role="tablist">${([['Punti', PUNTI], ['Tempi', 0], ['Gare', 1], ['Oggi', 2], ['Tu', TU]] as const).map(([n, i]) => `<button role="tab" data-s="${i}">${n}</button>`).join('')}</div><button class="chiudi" aria-label="Chiudi">✕</button></header>
    <div class="cl-corpo" role="tabpanel" tabindex="0"></div><footer class="cl-io"></footer>`
  const q = <T extends HTMLElement = HTMLElement>(s: string) => el.querySelector<T>(s)!, corpo = q('.cl-corpo')

  interface Posto { posizione: number; nome: string; volto?: string; mio: boolean; /** il numero grande, e una riga sotto */ valore: string; sotto: string }
  const volto = (r: Posto) => voltoGiocatore(r.volto || (r.mio ? codiceVolto() : ''), r.nome)
  /** I primi tre sul podio, gli altri in elenco. */
  const tabellone = (l: Posto[], testa: string) => {
    if (!l.length) return `<div class="cl-tabellone vuoto">${testa}<div class="cl-podio">${[2, 1, 3].map((n) => `<div class="g${n}"><i>${n}</i></div>`).join('')}</div><p>Il podio è libero. ${scheda === PUNTI ? 'La prima vittoria' : 'Il primo tempo'} può essere ${scheda === PUNTI ? 'la tua' : 'il tuo'}.</p></div>`
    const primi = l.slice(0, 3), altri = l.slice(3)
    const tocca = (r: Posto) => r.nome ? ` data-pilota="${esc(r.nome)}" role="button" tabindex="0" aria-label="Le gare di ${esc(r.nome)}"` : ''
    return `<div class="cl-tabellone ${altri.length ? '' : 'solo'}"><div class="cl-sinistra">${testa}<ol class="cl-podio">${primi.map((r, i) => `<li class="g${i + 1} ${r.mio ? 'tu' : ''}"${tocca(r)}>${volto(r)}<b>${esc(r.nome)}</b><span>${r.valore}</span><i>${Number(r.posizione)}</i></li>`).join('')}</ol></div>
      ${altri.length ? `<ol class="cl-altri" start="4">${altri.map((r) => `<li class="${r.mio ? 'tu' : ''}"${tocca(r)}><i>${Number(r.posizione)}</i>${volto(r)}<p><b>${esc(r.nome)}</b><em>${r.sotto}</em></p><span>${r.valore}</span></li>`).join('')}</ol>` : ''}</div>`
  }
  const distacco = (r: RigaOnline, primo: RigaOnline) => `+${(Number(r.tempo) - Number(primo.tempo)).toFixed(2).replace('.', ',')}`
  /** I tempi di una gara: un elenco solo, dal primo all'ultimo, con il distacco da chi sta davanti a tutti. */
  const elenco = (l: RigaOnline[] | undefined) => !l ? '<p class="cl-vuoto" role="status">Un momento…</p>' : !l.length ? '<p class="cl-vuoto">Ancora nessun tempo. Il primo può essere il tuo.</p>'
    : `<ol class="cl-tempi">${l.map((r) => `<li class="${r.mio ? 'tu' : ''}" data-pilota="${esc(r.nome)}" role="button" tabindex="0" aria-label="La scheda di ${esc(r.nome)}"><i>${Number(r.posizione)}</i>${volto({ ...r, posizione: 0, valore: '', sotto: '' })}<p><b>${esc(r.nome)}</b><em>${esc(AUTO[r.auto as Forma]?.nome ?? '')}</em></p><span>${tempoTesto(Number(r.tempo))}<small>${r === l[0] ? '' : distacco(r, l[0])}</small></span></li>`).join('')}</ol>`

  /** La scheda di un pilota: tocca il suo nome in una classifica qualunque e si vede dove è primo, i suoi tempi gara per
   *  gara e i risultati contro i piloti del computer. */
  let pilota: string | null = null
  const schede = new Map<string, { tempi: TempoPilota[] | null; gare: RisultatoPilota[] | null } | 'rete'>()
  const LIVELLI = ['', 'Facile', 'Normale', 'Esperto']
  const nomeGara = (id: string) => COPPE.find((c) => c.id === id)?.nome ?? GARE.find((g) => g.id === id)?.nome ?? id
  const sec = (x: number) => x.toFixed(2).replace('.', ',')
  const schedaPilota = (nome: string) => {
    const d = schede.get(nome), p = punti?.find((x) => x.nome === nome), gen = generale?.find((x) => x.nome === nome)
    const v = p?.volto ?? gen?.volto ?? ''
    const sotto = [p ? `${Number(p.posizione)}° a punti · ${quante(Number(p.punti), 'punto', 'punti')}` : '', gen ? `${Number(gen.posizione)}° nella generale` : ''].filter(Boolean).join(' · ')
    const capo = `<div class="cl-capo cl-pilota"><button class="cl-indietro" aria-label="Torna alla classifica">‹</button><span class="cl-pilota-volto">${voltoGiocatore(v, nome)}</span><div><h3>${esc(nome)}</h3>${sotto ? `<p>${sotto}</p>` : ''}</div></div>`
    if (!d) return `<div class="cl-una sola">${capo}<p class="cl-vuoto" role="status">Un momento…</p></div>`
    if (d === 'rete') return `<div class="cl-una sola">${capo}<p class="cl-vuoto">La scheda di ${esc(nome)} non si legge: manca la rete, o il database va aggiornato.</p></div>`
    // i conti: le vittorie e i podi contro i piloti del computer e nelle coppe (il risultato migliore di ogni gara), e in
    // quante gare il suo tempo è il primo di tutti
    const t = d.tempi ?? [], g = d.gare ?? [], record = t.filter((x) => Number(x.posizione) === 1).length
    const vinte = g.filter((x) => Number(x.posto) === 1).length, podi = g.filter((x) => Number(x.posto) <= 3).length
    const conti = `<ul class="cl-conti"><li><strong>${vinte}</strong><span>${vinte === 1 ? 'vittoria' : 'vittorie'}</span></li><li><strong>${podi}</strong><span>sul podio</span></li><li><strong>${record}</strong><span>record di gara</span></li></ul>`
    const tempiHtml = t.length ? `<h4 class="cl-sez">I tempi, gara per gara</h4><ol class="cl-tempi cl-gare-pilota">${t.map((x) => {
      const g = GARE.find((y) => y.id === x.gara), pos = Number(x.posizione), davanti = pos === 1 && x.secondo_tempo ? `${sec(Number(x.secondo_tempo) - Number(x.tempo))} s sul secondo` : pos === 1 ? 'da solo, per ora' : `+${sec(Number(x.tempo) - Number(x.primo_tempo))} dal primo`
      return `<li class="${pos === 1 ? 'primo' : ''}" style="--c:${g?.colore ?? '#e6002e'}"><i>${pos}°<small>su ${Number(x.piloti)}</small></i><p><b>${g ? `${g.numero}. ` : ''}${esc(nomeGara(x.gara))}</b><em>${davanti} · ${esc(AUTO[x.auto as Forma]?.nome ?? x.auto)}</em></p><span>${tempoTesto(Number(x.tempo))}</span></li>`
    }).join('')}</ol>` : d.tempi ? '<p class="cl-nota">Ancora nessun tempo in classifica.</p>' : ''
    const r = d.gare ?? []
    const gareHtml = r.length ? `<h4 class="cl-sez">Contro i piloti e nelle coppe</h4><ol class="cl-tempi cl-gare-pilota">${r.map((x) => {
      const g = GARE.find((y) => y.id === x.gara), coppa = x.gara.startsWith('coppa-')
      return `<li class="${Number(x.posto) === 1 ? 'primo' : ''}" style="--c:${g?.colore ?? ORO}"><i>${Number(x.posto)}°</i><p><b>${esc(nomeGara(x.gara))}</b><em>${coppa ? 'Coppa · ' : ''}${LIVELLI[Number(x.livello)] ?? ''} · ${esc(AUTO[x.auto as Forma]?.nome ?? x.auto)} · punti</em></p><span>${Number(x.punti)}</span></li>`
    }).join('')}</ol><p class="cl-nota">Di ogni gara conta il risultato migliore: posto × livello (Esperto vale il triplo di Facile), le coppe tre volte tanto.</p>` : ''
    return `<div class="cl-una sola">${capo}${conti}${tempiHtml}${gareHtml}</div>`
  }
  const apriPilota = async (nome: string) => {
    pilota = nome; disegna(); corpo.scrollTop = 0
    if (schede.has(nome)) return
    const nulla = () => null
    const [tempi_, gare_] = await Promise.all([chiama<TempoPilota[]>('tempi_pilota', { p_nome: nome }).catch(nulla), chiama<RisultatoPilota[]>('risultati_pilota', { p_nome: nome }).catch(nulla)])
    schede.set(nome, !tempi_ && !gare_ ? 'rete' : { tempi: tempi_, gare: gare_ })
    if (el.isConnected && pilota === nome) disegna()
  }

  /** Le proprie gare: quante si guidano, quanti podi, e per ognuna il tempo, il posto e quanto manca al primo. */
  const leMie = () => {
    const righe = GARE.map((g) => {
      const s = gare?.find((x) => x.gara === g.id), posto = s?.posizione ? Number(s.posizione) : 0, casa = tempoRecord(g.id)
      return { g, s, posto, tempo: posto && s?.tempo ? Number(s.tempo) : casa ?? 0, vinte: Number(memoria.leggi(`giro.vittorie.${g.id}`) || 0) }
    })
    const online = righe.filter((r) => r.posto), corse = righe.filter((r) => r.tempo || r.vinte).length, media = online.length ? online.reduce((a, r) => a + r.posto, 0) / online.length : 0
    const conto = (n: string, t: string) => `<li><strong>${n}</strong><span>${t}</span></li>`
    return `<div class="cl-tu"><div class="cl-lato"><div class="cl-chi">${voltoGiocatore(codiceVolto(), chiSono())}<div><h3>${esc(chiSono())}</h3><button class="cl-entra">${haGiocatore() ? 'Cambia pilota' : 'Crea il tuo pilota'}</button></div></div>
      <ul class="cl-conti">${conto(String(online.filter((r) => r.posto === 1).length), 'in testa')}${conto(String(online.filter((r) => r.posto <= 3).length), 'sul podio')}${conto(`${corse}<small> su ${GARE.length}</small>`, 'gare corse')}${conto(media ? conVirgola(media) : '–', 'posto medio')}</ul></div>
      <ol class="cl-mie">${righe.map(({ g, s, posto, tempo, vinte }) => `<li><button data-g="${g.id}" class="${posto === 1 ? 'prima' : tempo || vinte ? '' : 'mai'}" style="--c:${g.colore};--cs:${suColore(g.colore)}"><i>${g.numero}</i><p><b>${esc(g.nome)}</b><em>${
        posto === 1 ? (Number(s!.piloti) > 1 ? 'Sei in testa' : 'Sei in testa, per ora da solo') : posto && s!.tempo ? `${esc(s!.primo)} è davanti di ${(tempo - Number(s!.primo_tempo)).toFixed(2).replace('.', ',')} s` : tempo ? 'Il tuo record, non ancora in classifica' : vinte ? `Vinta ${vinte === 1 ? 'una volta' : `${vinte} volte`}` : 'Ancora da correre'}</em></p>
        <span>${tempo ? tempoTesto(tempo) : ''}</span>${posto ? `<strong>${posto}°<small>su ${Number(s!.piloti)}</small></strong>` : '<strong></strong>'}</button></li>`).join('')}</ol></div>`
  }

  const disegna = () => {
    el.querySelectorAll<HTMLElement>('[role=tab]').forEach((b) => { const i = Number(b.dataset.s); b.setAttribute('aria-selected', String(i === scheda)); b.hidden = (!i && !conGenerale) || (i === PUNTI && !conPunti) })
    const gara = scheda === 1 ? GARE.find((g) => g.id === aperta) : undefined, riga = gare?.find((x) => x.gara === aperta), sua = riga?.posizione ? riga : undefined
    const attivo = document.activeElement as HTMLElement | null, passo = attivo?.dataset.passo, era = corpo.querySelector('.cl-lista')?.scrollTop ?? -1
    el.style.setProperty('--cl', gara?.colore ?? '#e6002e'); el.style.setProperty('--cls', suColore(gara?.colore ?? '#e6002e'))
    // in fondo, sempre: a che punto è chi guarda e chi ha davanti
    const k = generale?.findIndex((r) => r.mio) ?? -1, mio = generale?.[k], davanti = k > 0 ? generale![k - 1] : undefined, piè = q('.cl-io')
    const mancano = mio ? GARE_MINIME - Number(mio.gare) : 0
    const tempiGara = gara && tempi.get(gara.id), iMio = tempiGara?.findIndex((r) => r.mio) ?? -1, mioTempo = tempiGara?.[iMio], posto = sua?.posizione ?? mioTempo?.posizione, tempoMio = sua?.tempo ?? mioTempo?.tempo
    if (gara && stato === 'ok' && mio) piè.innerHTML = `${voltoGiocatore(mio.volto || codiceVolto(), mio.nome)}${posto && tempoMio ? `<strong>${Number(posto)}°<small>su ${Number(sua?.piloti ?? tempiGara?.length)}</small></strong><p><b>${tempoTesto(Number(tempoMio))} in questa gara</b>${mioTempo ? iMio ? `${esc(tempiGara![iMio - 1].nome)} è davanti di ${(Number(mioTempo.tempo) - Number(tempiGara![iMio - 1].tempo)).toFixed(2).replace('.', ',')} s` : 'Il tempo da battere è il tuo' : ''}</p>` : '<p><b>Qui non hai ancora un tempo</b>Finisci la gara e il tuo entra da solo.</p>'}`
    else if (scheda === PUNTI && stato === 'ok' && punti) {
      const lista = delMese && mese ? mese : punti, j = lista.findIndex((r) => r.mio), io = lista[j], su = j > 0 ? lista[j - 1] : undefined
      piè.innerHTML = io ? `${voltoGiocatore(io.volto || codiceVolto(), io.nome)}<strong>${Number(io.posizione)}°<small>su ${Number(io.piloti)}</small></strong><p><b>${quante(Number(io.punti), 'punto', 'punti')} in ${quante(Number(io.gare), 'corsa', 'corse')}</b>${su ? Number(su.punti) > Number(io.punti) ? `${esc(su.nome)} è davanti di ${Number(su.punti) - Number(io.punti)}` : `${esc(su.nome)} ha gli stessi punti e più vittorie` : 'Sei davanti a tutti'}</p>`
        : `${haGiocatore() ? voltoGiocatore(codiceVolto(), chiSono()) : ''}<p><b>${delMese && mese ? `Non hai ancora punti a ${nomeMese(meseDiLecco())}` : 'Non sei ancora in classifica'}</b>${inClassificaDaSolo() ? 'Corri una gara contro i piloti: i punti entrano da soli.' : 'Crea il tuo pilota, accendi la classifica e corri.'}</p>${inClassificaDaSolo() ? '' : '<button class="cl-entra">Il tuo pilota</button>'}`
    } else piè.innerHTML = mio
      ? `${voltoGiocatore(mio.volto || codiceVolto(), mio.nome)}<strong>${Number(mio.posizione)}°<small>su ${Number(mio.piloti)}</small></strong><p><b>${mancano > 0 ? `${Number(mio.gare)} ${Number(mio.gare) === 1 ? 'gara' : 'gare'} su ${GARE_MINIME}` : `Media ${conVirgola(mio.media)} in ${Number(mio.gare)} gare`}</b>${mancano > 0 ? `${mancano === 1 ? 'Ti manca una gara' : `Ti mancano ${mancano} gare`} per avere la media` : davanti ? `${esc(davanti.nome)} è davanti con ${conVirgola(davanti.media)}` : 'Sei davanti a tutti'}</p>`
      : stato === 'ok' ? `${haGiocatore() ? voltoGiocatore(codiceVolto(), chiSono()) : ''}<p><b>Non sei ancora in classifica</b>${inClassificaDaSolo() ? 'Finisci una gara e il tuo tempo entra da solo.' : 'Crea il tuo pilota, accendi la classifica e corri.'}</p>${inClassificaDaSolo() ? '' : '<button class="cl-entra">Il tuo pilota</button>'}` : ''
    piè.hidden = !piè.innerHTML || scheda === TU
    if (stato === 'carica') { corpo.innerHTML = '<p class="cl-vuoto" role="status">Un momento…</p>'; return }
    corpo.classList.remove('mie')
    if (scheda === TU) { corpo.innerHTML = leMie(); corpo.classList.remove('per-gara'); corpo.classList.add('mie'); return } // si vede anche senza rete: i record di casa ci sono sempre
    if (stato === 'rete') { corpo.innerHTML = '<div class="cl-vuoto"><p role="status">La classifica non si raggiunge. Controlla la rete.</p><button class="cl-riprova">Riprova</button></div>'; return }
    if (pilota) { corpo.innerHTML = schedaPilota(pilota); corpo.classList.remove('per-gara'); return }
    if (scheda === PUNTI) {
      // «Di sempre» o il campionato del mese, che il primo del mese riparte da zero
      const m = meseDiLecco(), nome = nomeMese(m), ilMese = delMese && !!mese, c = campioni?.[0]
      const scelta = mese ? `<div class="cl-periodo" role="radiogroup" aria-label="Quale campionato"><button role="radio" data-periodo="sempre" aria-checked="${!ilMese}">Di sempre</button><button role="radio" data-periodo="mese" aria-checked="${ilMese}">${nome.charAt(0).toUpperCase() + nome.slice(1)}</button></div>` : ''
      const nota = ilMese
        ? `<p class="cl-nota">Il campionato di ${nome}: gli stessi punti, ma contano solo le gare di questo mese, e il primo del mese si riparte tutti da zero.${c ? ` A ${nomeMese(mesePrima(m))} ha vinto <b>${esc(c.nome)}</b> con ${quante(Number(c.punti), 'punto', 'punti')}.` : ''}</p>`
        : '<p class="cl-nota">I punti delle gare contro i piloti e delle coppe. Di ognuna conta il risultato migliore, e in Esperto vale il triplo che in Facile.</p>'
      corpo.innerHTML = tabellone(((ilMese ? mese : punti) ?? []).map((r) => ({ ...r, valore: `${Number(r.punti)}`, sotto: `${quante(Number(r.gare), 'corsa', 'corse')}${Number(r.vittorie) ? `, ${quante(Number(r.vittorie), 'vittoria', 'vittorie')}` : ''}` })), scelta + nota)
    }
    else if (scheda === 0) corpo.innerHTML = generale
      ? tabellone(generale.map((r) => ({ ...r, valore: Number(r.gare) < GARE_MINIME ? `${Number(r.gare)}<small> su ${GARE_MINIME}</small>` : conVirgola(r.media), sotto: `${quante(Number(r.gare), 'gara', 'gare')}${Number(r.vittorie) ? `, ${quante(Number(r.vittorie), 'primo posto', 'primi posti')}` : ''}` })), `<p class="cl-nota">La media dei posti nelle gare a cronometro: più è bassa, più sei forte. Conta da ${GARE_MINIME} gare in su.</p>`)
      : ''
    else if (scheda === 2) corpo.innerHTML = `<div class="cl-una sola"><div class="cl-capo"><h3>Sfida del giorno ${oggi.n}</h3><p>${esc(dove(oggi))}</p></div>${elenco(giorno ?? [])}</div>`
    else if (gara) {
      const piloti = riga ? quante(Number(riga.piloti), 'pilota', 'piloti') : ''
      corpo.innerHTML = `<div class="cl-per-gara"><nav class="cl-lista" aria-label="Gare">${GARE.map((g) => {
        const s = gare?.find((x) => x.gara === g.id)
        return `<button data-g="${g.id}" ${g.id === aperta ? 'aria-current="true"' : ''} style="--c:${g.colore}"><i>${g.numero}</i><b>${esc(g.nome)}</b>${s?.posizione ? `<span aria-label="Sei ${Number(s.posizione)}°">${Number(s.posizione)}°</span>` : ''}</button>`
      }).join('')}</nav>
        <div class="cl-una"><div class="cl-capo"><button data-passo="-1" aria-label="Gara precedente">‹</button>
          <label class="cl-nome"><h3><i>${gara.numero}</i> ${esc(gara.nome)}</h3><select aria-label="Scegli la gara">${GARE.map((g) => `<option value="${g.id}" ${g.id === aperta ? 'selected' : ''}>${g.numero}. ${esc(g.nome)}</option>`).join('')}</select><p>${piloti}</p></label>
          ${tracciato(gara)}<button data-passo="1" aria-label="Gara successiva">›</button></div>${elenco(tempi.get(gara.id))}</div></div>`
      const lista = q('.cl-lista'), scelta = q('.cl-lista [aria-current]')
      if (era >= 0) lista.scrollTop = era
      if (scelta.offsetTop < lista.scrollTop || scelta.offsetTop + scelta.offsetHeight > lista.scrollTop + lista.clientHeight) lista.scrollTop = scelta.offsetTop - lista.clientHeight / 2
      if (passo) corpo.querySelector<HTMLElement>(`[data-passo="${passo}"]`)?.focus({ preventScroll: true })
      else if (attivo?.dataset.g) scelta.focus({ preventScroll: true })
    }
    corpo.classList.toggle('per-gara', scheda === 1 && !!corpo.querySelector('.cl-per-gara'))
  }
  /** Passa alla classifica di un'altra gara; i tempi già letti restano. */
  const apri = async (g: string) => {
    aperta = g; disegna(); corpo.scrollTop = 0
    if (tempi.has(g) || stato === 'carica' || stato === 'rete') return
    try { tempi.set(g, await leggiClassifica(g, 0, 50)) } catch { stato = 'rete' }
    if (el.isConnected && aperta === g && scheda === 1) disegna()
  }
  const accanto = (n: number) => apri(GARE[(GARE.findIndex((g) => g.id === aperta) + n + GARE.length) % GARE.length].id)
  const carica = async () => {
    stato = 'carica'; disegna()
    const mancante = (e: Error) => { if (/could not find the function/i.test(e.message)) return null; throw e } // database con lo schema di prima
    try {
      await mandaPunti() // quelli rimasti indietro, prima di leggere
      ;[generale, gare, giorno, punti] = await Promise.all([
        chiama<Generale[]>('classifica_generale', { p_quanti: 50, p_codice: iscritto() }).catch(mancante),
        chiama<Gara[]>('riepilogo', { p_codice: iscritto() }).catch(mancante),
        leggiClassifica(oggi.tappa, oggi.n, 50),
        chiama<Punti[]>('classifica_punti', { p_quanti: 50, p_codice: iscritto() }).catch(mancante)])
      // il campionato del mese e chi ha vinto quello prima: se il database non li ha ancora, la scelta non compare
      const m = meseDiLecco(), zitto = () => null
      ;[mese, campioni] = await Promise.all([
        chiama<Punti[]>('classifica_mese', { p_mese: m, p_quanti: 50, p_codice: iscritto() }).catch(zitto),
        chiama<Punti[]>('classifica_mese', { p_mese: mesePrima(m), p_quanti: 1 }).catch(zitto)])
      if (punti && !conPunti && !subito && !toccata) scheda = PUNTI // la prima volta che nel database ci sono
      conPunti = !!punti; memoria.scrivi('giro.generale.punti', conPunti ? 'si' : 'no'); if (!punti && scheda === PUNTI) scheda = generale ? 0 : 1
      stato = generale ? 'ok' : 'vecchio'; conGenerale = !!generale; memoria.scrivi('giro.generale', conGenerale ? 'si' : 'no'); if (!generale && scheda === 0) scheda = 1
    } catch { stato = 'rete' }
    if (el.isConnected) { if (scheda === 1) void apri(aperta); else disegna() }
  }
  el.addEventListener('change', (e) => { if ((e.target as HTMLElement).matches('.cl-nome select')) void apri((e.target as HTMLSelectElement).value) })
  el.addEventListener('click', (e) => {
    const chi = (e.target as HTMLElement).closest<HTMLElement>('[data-pilota]')
    if (chi) { void apriPilota(chi.dataset.pilota!); return }
    const b = (e.target as HTMLElement).closest<HTMLElement>('button')
    if (!b) return
    if (b.matches('.cl-indietro')) { pilota = null; disegna(); return }
    if (b.dataset.periodo) { delMese = b.dataset.periodo === 'mese'; memoria.scrivi('giro.classifica.periodo', delMese ? 'mese' : 'sempre'); disegna(); return }
    if (b.dataset.s) { pilota = null; toccata = true; scheda = Number(b.dataset.s); if (scheda === 1) void apri(aperta); else { disegna(); corpo.scrollTop = 0 } }
    else if (b.dataset.passo) void accanto(Number(b.dataset.passo))
    else if (b.dataset.g) { scheda = 1; void apri(b.dataset.g) }
    else if (b.matches('.cl-riprova')) void carica()
    else if (b.matches('.cl-entra') && sopra) chiudi()
    else if (b.matches('.cl-entra')) apriGiocatore(dove_, { classifica: true, poi: () => disegna() })
    else if (b.matches('.chiudi')) chiudi()
  })
  const chiudi = () => { el.remove(); removeEventListener('keydown', tasti, true); fuoco?.focus() }
  // i tasti del gioco qui sotto non devono scattare; se sopra c'è il compositore ci pensa lui
  const tasti = (e: KeyboardEvent) => {
    if (dove_.querySelector('.crea') && !sopra) return
    e.stopPropagation()
    if (e.key === 'Escape' && pilota) { pilota = null; disegna(); return }
    if ((e.key === 'Enter' || e.key === ' ') && (e.target as HTMLElement).dataset?.pilota) { e.preventDefault(); void apriPilota((e.target as HTMLElement).dataset.pilota!); return }
    if (e.key === 'Escape') chiudi()
    if (scheda === 1 && (e.key === 'ArrowLeft' || e.key === 'ArrowRight') && !(e.target as HTMLElement).matches('select')) { e.preventDefault(); void accanto(e.key === 'ArrowLeft' ? -1 : 1) }
    if (e.key !== 'Tab') return
    const f = [...el.querySelectorAll<HTMLElement>('button, select, [tabindex="0"]')].filter((x) => x.offsetParent), i = f.indexOf(document.activeElement as HTMLElement)
    if (e.shiftKey ? i <= 0 : i === f.length - 1) { e.preventDefault(); f[e.shiftKey ? f.length - 1 : 0].focus() }
  }
  addEventListener('keydown', tasti, true)
  dove_.appendChild(el); void carica()
  q('.chiudi').focus({ preventScroll: true })
}
