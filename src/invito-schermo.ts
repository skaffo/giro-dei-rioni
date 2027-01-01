// Sul telefono il gioco rende molto di più a schermo intero: un invito piccolo nel menu, finché non lo si usa
// o lo si chiude due volte. Il tocco sul pulsante è il gesto che il browser chiede per aprirlo.

import { alternaSchermoIntero, schermoInteroPossibile, telefono } from './comandi'
import { memoria } from './memoria'
import { installabileIOS, installato } from './pwa'

const CHIAVE = 'giro.schermo.invito'
let chiusoOra = false

const giàPieno = () => !!(document.fullscreenElement || (document as Document & { webkitFullscreenElement?: Element }).webkitFullscreenElement)

export function invitaSchermoIntero(dove: HTMLElement) {
  if (chiusoOra || !telefono() || installato() || giàPieno() || Number(memoria.leggi(CHIAVE) || 0) >= 2) return
  const android = schermoInteroPossibile(), ios = !android && installabileIOS()
  if (!android && !ios) return
  dove.querySelector('.invito-schermo')?.remove()
  const el = document.createElement('div')
  el.className = `invito-schermo ${android ? 'android' : 'ios'}`; el.setAttribute('role', 'note')
  el.innerHTML = android
    ? '<span><b>Si gioca meglio a schermo intero</b>Più strada davanti, niente barre del browser.</span><button class="si">⛶ Schermo intero</button><button class="no" aria-label="Non ora">✕</button>'
    : '<span><b>Schermo intero su iPhone</b>Tocca <b>Condividi</b> e poi <b>Aggiungi alla schermata Home</b>: aperto da lì, il gioco occupa tutto lo schermo.</span><button class="no" aria-label="Ho capito">✕</button>'
  const via = () => { chiusoOra = true; el.remove() }
  el.querySelector('.si')?.addEventListener('click', () => { via(); memoria.scrivi(CHIAVE, '9'); void alternaSchermoIntero() })
  el.querySelector('.no')!.addEventListener('click', () => { via(); memoria.scrivi(CHIAVE, String(Number(memoria.leggi(CHIAVE) || 0) + 1)) })
  dove.append(el)
}
