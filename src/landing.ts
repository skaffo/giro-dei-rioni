// La pagina di presentazione, prima del gioco: la prima schermata è la città vera del gioco ripresa in volo (la disegna
// main.ts dietro la pagina), poi il programma delle tappe e il parco auto. Il gioco si carica mentre si legge.

import { AUTO, FORME } from './auto'
import { apriInfo, type Scheda } from './info'
import { logo } from './marchio'
import { suColore } from './menu'
import programma from './tracciati.json'

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)
const elenco = (v: string[]) => v.map(esc).join(', ')

export interface Landing {
  /** la prima schermata si vede ancora: altrimenti è inutile disegnare il 3D */
  inVista(): boolean
  /** 0 = si vede il 3D, 1 = coperto dalla foto (prima del caricamento e negli stacchi) */
  copri(quanto: number): void
  chiudi(): void
}

export function apriLanding(entra: (tappa?: string) => void): Landing {
  const el = document.getElementById('landing')!
  el.hidden = false
  el.innerHTML = `
    <section class="l-eroe">
      <div class="l-foto"></div>
      <nav><button data-info="gioco">Come si gioca</button><button data-info="crediti">Crediti</button></nav>
      <h1>${logo()}</h1>
      <div class="l-invito"><p>Dodici gare sulle strade vere di Lecco, dal lungolago ai tornanti di Laorca.</p><button class="l-gioca">Gioca</button></div>
    </section>
    <section class="l-tappe"><h2>Il programma</h2>
      <ol>${programma.map((t) => `<li><button data-t="${t.id}" style="--c:${t.colore};--sc:${suColore(t.colore)}" aria-label="Corri la tappa ${t.numero}, ${esc(t.nome)}">
        <b>${t.numero}</b><strong>${esc(t.nome)}</strong><span class="l-luoghi">${elenco(t.luoghi)}</span>
        <svg viewBox="-6 -6 ${t.w + 12} ${t.h + 12}" aria-hidden="true"><path d="${t.d}"/></svg>
        <span class="l-misure">${String(t.km).replace('.', ',')} km<i>, </i><br>${t.salita} m di salita</span></button></li>`).join('')}</ol></section>
    <section class="l-tempo"><h2>Si corre con ogni tempo</h2>
      <div>${[['sole', 'Sole'], ['pioggia', 'Pioggia'], ['notte', 'Notte'], ['neve', 'Neve']].map(([f, n]) => `<figure><img src="./landing/${f}.webp" alt="La stessa strada del gioco: ${n.toLowerCase()}" width="960" height="1080" loading="lazy" decoding="async"><figcaption>${n}</figcaption></figure>`).join('')}</div></section>
    <section class="l-auto"><h2>Le ${FORME.length} auto</h2>
      <ul>${FORME.map((f) => `<li><img src="./auto/${f}.webp" alt="" width="480" height="300" loading="lazy" decoding="async"><b>${AUTO[f].nome}</b> ${AUTO[f].tipo}</li>`).join('')}</ul></section>
    <footer><button class="l-gioca">Gioca</button><p>Nel gioco le strade sono chiuse. In città si va piano.</p>
      <p>Mappa © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a>. <button data-info="crediti">Tutti i crediti</button></p></footer>`
  el.scrollTop = 0
  const foto = el.querySelector<HTMLElement>('.l-foto')!, eroe = el.querySelector<HTMLElement>('.l-eroe')!
  el.querySelectorAll<HTMLElement>('[data-info]').forEach((b) => b.addEventListener('click', () => apriInfo(el, b.dataset.info as Scheda)))
  el.querySelectorAll('.l-gioca').forEach((b) => b.addEventListener('click', () => entra()))
  el.querySelectorAll<HTMLElement>('[data-t]').forEach((b) => b.addEventListener('click', () => entra(b.dataset.t)))
  let scritto = ''
  return {
    inVista: () => el.scrollTop < eroe.offsetHeight,
    copri: (q) => { const v = q.toFixed(2); if (v !== scritto) foto.style.opacity = scritto = v },
    chiudi: () => { el.hidden = true; el.innerHTML = '' },
  }
}
