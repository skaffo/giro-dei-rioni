// Lo schermo resta acceso mentre si corre (Screen Wake Lock: Chrome, Safari da iOS 16.4). Guidando inclinando il telefono non
// si tocca mai lo schermo, e dopo mezzo minuto il telefono lo abbasserebbe o lo spegnerebbe a metà gara. Fuori dalla corsa si
// lascia andare. Dove il browser non lo permette non succede niente.

type Blocco = { release(): Promise<void>; addEventListener(t: 'release', f: () => void): void }
let blocco: Blocco | null = null, voluto = false

async function prendi() {
  const wl = (navigator as Navigator & { wakeLock?: { request(t: 'screen'): Promise<Blocco> } }).wakeLock
  if (!wl || blocco || document.hidden) return
  try { blocco = await wl.request('screen'); blocco.addEventListener('release', () => { blocco = null }) } catch { /* batteria scarica, permesso negato: pazienza */ }
}

/** true: in corsa, lo schermo non si spegne; false: torna come vuole il telefono. */
export function schermoAcceso(si: boolean) {
  voluto = si
  if (si) void prendi()
  else { const b = blocco; blocco = null; void b?.release().catch(() => {}) }
}

// tornando nell'app il blocco è stato tolto dal sistema: lo si riprende se serve ancora
document.addEventListener('visibilitychange', () => { if (!document.hidden && voluto) void prendi() })
