// L'indirizzo a cui scrive chi vuole il suo locale o la sua pubblicità nel gioco. Va messo qui, diviso in due pezzi: nella pagina
// non compare mai e si compone solo quando si tocca il pulsante, così i programmi che raccolgono indirizzi non lo trovano scritto.
// Finché è vuoto, la voce «Il tuo locale nel gioco» non si vede.
const CASELLA = '' // la parte prima della chiocciola
const DOMINIO = '' // la parte dopo la chiocciola

export const conContatto = !!CASELLA && !!DOMINIO || import.meta.env.DEV
export function scrivi() {
  if (!CASELLA || !DOMINIO) return false
  const oggetto = encodeURIComponent('Il mio locale in Quel Ramo')
  const testo = encodeURIComponent('Nome dell’attività:\nDove si trova:\nChe cosa vorrei (cartellone o locale sulla strada):\nCome ricontattarmi:\n')
  location.href = `mailto:${CASELLA}@${DOMINIO}?subject=${oggetto}&body=${testo}`
  return true
}
