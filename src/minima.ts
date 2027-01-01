// La grafica minima (telefoni vecchi o deboli): la imposta qualita.ts quando sceglie la qualità, la leggono i pezzi
// della scena che in minima si semplificano o restano a casa (lago, prati, montagne, gente, parcheggi, tralicci…).

export let minima = false
/** la leggera (minima compresa): per esempio le auto senza la vernice trasparente sopra, che raddoppia il conto della luce */
export let leggera = false
export function impostaMinima(v: boolean, l = v) { minima = v; leggera = l }
