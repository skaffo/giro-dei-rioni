// Le sei coppe disegnate, a facce piatte come le auto e il logo: oro in quattro toni, uno smalto e la base scura.
// Niente gradienti né ritagli con id: lo stesso disegno sta più volte nella pagina (presentazione, menu, arrivo).

import programma from './tracciati.json'

const L = '#f8dc85', M = '#e3b03a', D = '#b07c17', S = '#7a520c', NERO = '#0c0d10', BASE = '#2c2f37', BASE2 = '#191b20'
const p = (d: string, f: string, extra = '') => `<path d="${d}" fill="${f}" ${extra}/>`
const tratto = (d: string, c: string, w: number, extra = '') => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round" ${extra}/>`
/** Un manico e il suo specchio: scuro sotto, chiaro sopra. */
const manici = (d: string, w = 11) => [1, -1].map((k) => `<g transform="${k < 0 ? 'matrix(-1 0 0 1 200 0)' : ''}">${tratto(d, k > 0 ? M : D, w)}${tratto(d, k > 0 ? L : M, w * 0.34)}</g>`).join('')
/** Gambo, nodo e piede, da `y` in giù fino a 214. */
const gambo = (y: number, w = 11) => p(`M${100 - w} ${y}H100V196H${100 - w - 5}Z`, M) + p(`M100 ${y}H${100 + w}L${105 + w} 196H100Z`, S)
  + p(`M${84 - w / 2} ${y + 17}L100 ${y + 11}V${y + 35}L${84 - w / 2} ${y + 29}Z`, L) + p(`M${116 + w / 2} ${y + 17}L100 ${y + 11}V${y + 35}L${116 + w / 2} ${y + 29}Z`, D)
  + p('M64 212L78 194H100V212Z', M) + p('M136 212L122 194H100V212Z', D)
const base = p('M54 212H146L154 246H46Z', BASE) + p('M100 212H146L154 246H100Z', BASE2)

const onda = (y: number, x0: number, x1: number, h = 5) => { let d = `M${x0} ${y}`; for (let x = x0; x < x1 - 1; x += 16) d += `q4 ${-h} 8 0t8 0`; return d }
const lago = manici('M42 54C4 38 -4 92 26 100C46 104 50 84 36 80', 10)
  + gambo(132)
  + p('M30 38H170C170 92 142 132 100 138C58 132 30 92 30 38Z', M) + p('M100 38H170C170 92 142 132 100 138Z', D) + p('M44 38H62C62 82 72 112 88 134C60 122 44 84 44 38Z', L)
  + p('M36 74q8 -9 16 0t16 0t16 0t16 0t16 0t16 0t16 0t16 0C156 108 134 132 100 138C66 132 44 108 36 74Z', '#1c7494') + p('M100 74q8 9 16 0t16 0t16 0t16 0C156 108 134 132 100 138Z', '#125570')
  + tratto(onda(91, 52, 148), '#cfeaf2', 3.4) + tratto(onda(106, 68, 132), '#cfeaf2', 3) + tratto(onda(119, 84, 116, 4), '#cfeaf2', 2.6)
  + p('M24 28H176V42H24Z', L) + p('M100 28H176V42H100Z', M) + base

const ferro = p('M100 0C112 14 124 20 118 40H84C76 26 88 22 90 12C95 16 96 20 97 24C102 18 103 8 100 0Z', '#d8432a') + p('M102 20C108 26 112 32 108 40H94C92 32 98 30 102 20Z', '#ffc35a')
  + manici('M44 58L12 62L18 98L58 106', 10) + gambo(134, 13)
  + p('M36 38H164L168 62L140 118L118 138H82L60 118L32 62Z', M) + p('M100 38H164L168 62L140 118L118 138H100Z', D) + p('M44 38H66L62 62L84 138H82L60 118L38 62Z', L)
  + p('M35 66H165L148 102H52Z', '#3b3f49') + p('M100 66H165L148 102H100Z', '#282b33')
  + tratto('M42 68L62 100L78 68L94 100L106 68L122 100L138 68L150 98M38 68H162M53 100H147', L, 3.4)
  + p('M30 32H170V46H30Z', L) + p('M100 32H170V46H100Z', M) + [42, 61, 81, 100, 119, 139, 158].map((x) => `<circle cx="${x}" cy="39" r="2.600" fill="${S}"/>`).join('') + base

// la strada sale a tornanti e si stringe verso la cima, sul verde del bosco
const monti = manici('M50 76C16 66 16 124 62 122', 10) + gambo(136)
  + p('M40 66L52 44L60 54L72 24L82 42L98 6L112 38L122 22L134 48L144 38L160 66L146 116L100 142L54 116Z', M)
  + p('M98 6L112 38L122 22L134 48L144 38L160 66L146 116L100 142L104 96L94 60Z', D)
  + p('M72 24L82 42L86 62L66 58Z', L) + p('M40 66L52 44L56 62L50 80Z', L)
  + p('M98 6L108 29L101 26L96 36L90 24Z', '#dfe9ef') + p('M72 24L79 36L73 35L69 42L66 38Z', '#dfe9ef') + p('M122 22L129 37L123 35L118 41L116 32Z', '#c3d2db')
  + p('M45 82L62 70L76 78L94 64L112 76L128 68L155 82L146 116L100 142L54 116Z', '#2f6b45') + p('M100 68L112 76L128 68L155 82L146 116L100 142Z', '#1f4c31')
  + p('M88 135L112 135L132 117L122 109L80 106L83 101L118 98L112 91L92 89L95 86L108 84L103 78L99 78L101 82L84 86L83 92L104 96L72 100L68 109L112 115Z', '#f6ecd0')
  + base

const scudo = (x: number, y: number, c: string) => p(`M${x - 4.6} ${y}H${x + 4.6}V${y + 7}L${x} ${y + 12}L${x - 4.6} ${y + 7}Z`, c)
const colori = programma.map((t) => t.colore)
const rioni = manici('M46 48C-2 34 2 104 34 112C52 116 66 112 70 122', 11) + manici('M44 62C22 62 24 92 48 96', 6)
  + gambo(140, 12) + p('M88 18L100 2L112 18L106 30H94Z', L) + p('M100 2L112 18L106 30H100Z', D)
  + p('M56 40C60 24 80 26 100 26V40Z', M) + p('M144 40C140 24 120 26 100 26V40Z', S)
  + p('M40 40H160C160 78 150 100 130 122L116 144H84L70 122C50 100 40 78 40 40Z', M) + p('M100 40H160C160 78 150 100 130 122L116 144H100Z', D) + p('M50 40H68C68 82 74 112 90 144H84L70 122C54 100 50 78 50 40Z', L)
  + p('M44 66H156C154 82 150 92 144 102H56C50 92 46 82 44 66Z', NERO) + colori.map((c, i) => scudo(58 + (i % 8) * 12, i < 8 ? 69 : 85, c)).join('')
  + p('M34 36H166V48H34Z', L) + p('M100 36H166V48H100Z', M)
  + p('M92 112L100 108L108 112L106 126L100 132L94 126Z', L) + base + p('M66 222H134V237H66Z', M) + p('M100 222H134V237H100Z', D)

// la cresta a denti del Resegone, accesa dal tramonto, sopra i prati di Bonacina e Acquate
const DENTI = 'L48 62L56 36L62 50L70 24L78 42L86 14L93 36L101 10L109 34L117 18L124 42L133 26L140 48L148 38L156 64'
const resegone = manici('M48 70C10 58 10 116 58 118', 10) + gambo(136)
  + p(`M40 74${DENTI}L162 74C158 104 136 130 100 142C64 130 44 104 40 74Z`, '#c65a36') + p('M101 10L109 34L117 18L124 42L133 26L140 48L148 38L156 64L162 74L128 84L108 62Z', '#8e3722')
  + p('M56 36L62 50L60 66L50 66ZM70 24L78 42L74 62L66 54ZM86 14L93 36L88 58L80 48Z', '#f0956a')
  + p('M36 72H164C162 106 138 132 100 142C62 132 38 106 36 72Z', M) + p('M100 72H164C162 106 138 132 100 142Z', D) + p('M44 72H62C66 100 76 120 90 138C62 126 46 100 44 72Z', L)
  + p('M44 88L64 80L84 90L104 80L126 90L157 82C152 104 142 118 126 128L74 128C58 118 48 104 44 88Z', '#2f6b45') + p('M100 82L104 80L126 90L157 82C152 104 142 118 126 128H100Z', '#1f4c31')
  + p('M32 66H168V78H32Z', L) + p('M100 66H168V78H100Z', M) + base

// una coppa larga e bassa col lago in mezzo ai monti e la strada che gira tutto intorno
const territorio = manici('M40 58C-6 50 6 118 50 112', 11) + gambo(130, 12)
  + p('M26 46H174C172 92 144 126 100 136C56 126 28 92 26 46Z', M) + p('M100 46H174C172 92 144 126 100 136Z', D) + p('M36 46H56C60 82 72 108 88 132C58 120 38 88 36 46Z', L)
  + p('M36 60H164C158 90 138 114 100 124C62 114 42 90 36 60Z', '#8fc7e0') + p('M36 60L38 70L60 62L78 78L92 66L104 80L126 60L144 74L161 66L164 60Z', '#cfe6ef')
  + p('M38 72L58 60L76 78L88 90L44 88Z', '#3f7d4f') + p('M58 60L76 78L88 90L64 88Z', '#2b5a39') + p('M160 74L128 58L108 82L100 92L154 88Z', '#3f7d4f') + p('M160 74L128 58L132 90L154 88Z', '#2b5a39')
  + p('M44 87H156C146 106 128 117 100 124C72 117 54 106 44 87Z', '#1c7494') + p('M100 87H156C146 106 128 117 100 124Z', '#125570')
  + tratto('M56 98Q100 84 144 98Q124 114 100 118Q76 114 56 98', '#f6ecd0', 4)
  + p('M22 38H178V50H22Z', L) + p('M100 38H178V50H100Z', M) + base

const DISEGNI: Record<string, string> = { 'coppa-resegone': resegone, 'coppa-territorio': territorio, 'coppa-lago': lago, 'coppa-ferro': ferro, 'coppa-monti': monti, 'coppa-rioni': rioni }
export const disegnoCoppa = (id: string) => `<svg class="coppa-disegno" viewBox="0 -2 200 248" aria-hidden="true">${DISEGNI[id] ?? ''}</svg>`
