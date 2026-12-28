// La pagina di presentazione, prima del gioco: la prima schermata è la città vera del gioco ripresa in volo (la disegna
// main.ts dietro la pagina), poi il programma delle tappe e il parco auto. Il gioco si carica mentre si legge.

import { AUTO, FORME, type Forma } from './auto'
import { apriInfo, type Scheda } from './info'
import { logo } from './marchio'
import { suColore } from './menu'
import { RALLY } from './rally'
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
  const porteRally = RALLY.map((r) => `<button class="l-gioca l-gioca-rally" data-t="${r.prove[0].id}">Rally</button>`).join('')
  el.innerHTML = `
    <section class="l-eroe">
      <div class="l-foto"></div>
      <nav><button data-info="gioco">Come si gioca</button><button data-info="crediti">Crediti</button></nav>
      <h1>${logo()}</h1>
      <div class="l-invito"><p>Dodici gare sulle strade vere di Lecco e un rally da Somasca a Maggiana, lungo il lago.</p><div class="l-porte"><button class="l-gioca">Giro dei Rioni</button>${porteRally}</div></div>
    </section>
    <section class="l-tappe"><h2>Il programma</h2>
      <ol>${programma.map((t) => `<li><button data-t="${t.id}" style="--c:${t.colore};--sc:${suColore(t.colore)}" aria-label="Corri la tappa ${t.numero}, ${esc(t.nome)}">
        <b>${t.numero}</b><strong>${esc(t.nome)}</strong><span class="l-luoghi">${elenco(t.luoghi)}</span>
        <svg viewBox="-6 -6 ${t.w + 12} ${t.h + 12}" aria-hidden="true"><path d="${t.d}"/></svg>
        <span class="l-misure">${String(t.km).replace('.', ',')} km<i>, </i><br>${t.salita} m di salita</span></button></li>`).join('')}</ol></section>
    ${RALLY.map((r) => `<section class="l-tappe l-rally" style="--c:${r.colore};--sc:${suColore(r.colore)}"><h2>${esc(r.nome)}</h2><p>Un rally vero: si parte da soli, contro il cronometro, e vince chi ha il tempo più basso. ${esc(r.prove[0].sottotitolo)}</p>
      <ol>${r.prove.map((t, i) => `<li><button data-t="${r.prove[0].id}" aria-label="Corri il rally ${esc(r.nome)}">
        <b>${i + 1}</b><strong>${esc(t.nome)}</strong><span class="l-luoghi">${elenco(t.luoghi.filter((l) => l !== 'Metà salita'))}</span>
        <svg viewBox="-6 -6 ${t.w + 12} ${t.h + 12}" aria-hidden="true"><path d="${t.d}"/></svg>
        <span class="l-misure">${String(t.km).replace('.', ',')} km<i>, </i><br>${t.salita} m di dislivello</span></button></li>`).join('')}</ol></section>`).join('')}
    <section class="l-tempo"><h2>Si corre con ogni tempo</h2>
      <div>${[['sole', 'Sole'], ['pioggia', 'Pioggia'], ['notte', 'Notte'], ['neve', 'Neve']].map(([f, n]) => `<figure><img src="./landing/${f}.webp" alt="La stessa strada del gioco: ${n.toLowerCase()}" width="960" height="1080" loading="lazy" decoding="async"><figcaption>${n}</figcaption></figure>`).join('')}</div></section>
    <section class="l-auto"><h2>Le ${FORME.length} auto</h2>
      <ul>${FORME.map((f) => `<li><button data-auto="${f}" style="--c:${AUTO[f].tinta};--sc:${suColore(AUTO[f].tinta)}" aria-label="Guarda da vicino ${esc(AUTO[f].nome)}"><img src="./auto/${f}.webp" alt="" width="480" height="300" loading="lazy" decoding="async"><b>${AUTO[f].nome}</b> ${AUTO[f].tipo}</button></li>`).join('')}</ul></section>
    <footer><div class="l-porte"><button class="l-gioca">Giro dei Rioni</button>${porteRally}</div><p>Nel gioco le strade sono chiuse. In città si va piano.</p>
      <p>Mappa © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a>. <button data-info="crediti">Tutti i crediti</button></p>
      <p>Realizzato da Skaffo. © 2026 Skaffo</p></footer>`
  el.scrollTop = 0
  const foto = el.querySelector<HTMLElement>('.l-foto')!, eroe = el.querySelector<HTMLElement>('.l-eroe')!
  el.querySelectorAll<HTMLElement>('[data-info]').forEach((b) => b.addEventListener('click', () => apriInfo(el, b.dataset.info as Scheda)))
  el.querySelectorAll<HTMLElement>('[data-auto]').forEach((b) => b.addEventListener('click', () => void import('./auto-grande').then((m) => m.apriAuto(el, b.dataset.auto as Forma))))
  el.querySelectorAll('.l-gioca:not([data-t])').forEach((b) => b.addEventListener('click', () => entra()))
  el.querySelectorAll<HTMLElement>('[data-t]').forEach((b) => b.addEventListener('click', () => entra(b.dataset.t)))
  let scritto = ''
  return {
    inVista: () => el.scrollTop < eroe.offsetHeight,
    copri: (q) => { const v = q.toFixed(2); if (v !== scritto) foto.style.opacity = scritto = v },
    chiudi: () => { el.hidden = true; el.innerHTML = '' },
  }
}
