// La carreggiata d'asfalto. Ogni via ha il suo manto (chiaro e vecchio, scuro e rifatto da poco), con una giunta dove cambia;
// i bordi si sbriciolano, le righe si consumano dove passano le ruote e dentro le curve, prima delle curve strette c'è la gomma
// di chi ha frenato, e l'acqua si ferma nelle conche. Vie, curve e conche vengono dai dati della tappa: niente file in più.

import * as THREE from 'three'
import type { Pista } from './pista'
import * as T from './trame'

/** Che cosa succede in ogni punto della pista: serve allo shader e a chi alza gli spruzzi. */
export interface Fondo { tinta: Float32Array; usura: Float32Array; curva: Float32Array; gomma: Float32Array; conca: Float32Array; taglio: Uint8Array; unico: Uint8Array
  /** segnaletica: via principale (provinciale, statale: righe di bordo), fuori dall'abitato (tratti lunghi), riga di mezzo continua */
  principale: Uint8Array; fuori: Uint8Array; continua: Uint8Array }

const caso = (n: number) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x) }
const fra = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x))
/** Quanto è vissuto il manto secondo il tipo di via (OpenStreetMap). */
const VISSUTO: Record<string, number> = { primary: 0.3, secondary: 0.42, tertiary: 0.55, residential: 0.68, unclassified: 0.72 }

export function fondoDi(p: Pista): Fondo {
  const n = p.n, tinta = new Float32Array(n), usura = new Float32Array(n), curva = new Float32Array(n), gomma = new Float32Array(n), conca = new Float32Array(n), taglio = new Uint8Array(n), unico = new Uint8Array(n)
  // le vie una dopo l'altra; quelle lunghe si dividono ancora, perché l'asfalto si rifà a pezzi
  const vie = (p.dati as { vie?: [string, number, string][] }).vie ?? [], tot = vie.reduce((s, v) => s + v[1], 0) || 1
  const pezzi: { fino: number; tinta: number; usura: number }[] = []
  const classi: { fino: number; principale: boolean }[] = []
  let seme = [...p.dati.id].reduce((s, c) => s * 31 + c.charCodeAt(0), 7) % 9973, s = 0
  for (const [, metri, tipo] of vie.length ? vie : [['', p.lunghezza, 'residential'] as [string, number, string]]) {
    const lungo = (metri / (vie.length ? tot : p.lunghezza)) * p.lunghezza, quanti = Math.max(1, Math.round(lungo / 420))
    classi.push({ fino: s + lungo, principale: tipo === 'primary' || tipo === 'secondary' || tipo === 'tertiary' || tipo === 'trunk' })
    for (let k = 0; k < quanti; k++) {
      seme++
      s += lungo / quanti
      const u = fra((VISSUTO[tipo] ?? 0.6) + (caso(seme) - 0.5) * 0.7, 0.05, 1)
      // nuovo = scuro, vecchio = chiaro e un po' più caldo; mai tanto chiaro da abbagliare
      pezzi.push({ fino: s, tinta: 0.74 + 0.36 * u + (caso(seme + 50) - 0.5) * 0.08, usura: u })
    }
  }
  // un pezzo più corto di trenta metri sembrerebbe un errore: si unisce al vicino
  const buoni = pezzi.filter((q, i) => q.fino - (pezzi[i - 1]?.fino ?? 0) > 30 || i === pezzi.length - 1)
  let q = 0
  for (let i = 0; i < n; i++) {
    while (q < buoni.length - 1 && p.S[i] > buoni[q].fino) { q++; taglio[i] = 1 }
    tinta[i] = buoni[q].tinta; usura[i] = buoni[q].usura
    // curva con segno: positiva se piega a destra (dove d è positivo)
    const a = Math.max(0, i - 3), b = Math.min(n - 1, i + 3), ds = p.S[b] - p.S[a] || 1
    curva[i] = Math.asin(fra(p.TX[a] * p.TZ[b] - p.TZ[a] * p.TX[b], -1, 1)) / ds
    // conca: quanto il punto sta sotto a quelli dodici metri prima e dopo
    const c = Math.max(0, i - 6), d = Math.min(n - 1, i + 6)
    conca[i] = c < d ? fra(((p.Y[c] + p.Y[d]) / 2 - p.Y[i]) / 0.12, 0, 1) : 0
  }
  // le frenate: la velocità che si può tenere in ogni punto, all'indietro con sette metri al secondo quadrato
  const v = new Float32Array(n)
  for (let i = n - 1; i >= 0; i--) v[i] = Math.min(32, Math.sqrt(9 / Math.max(Math.abs(curva[i]), 0.004)), i < n - 1 ? Math.sqrt(v[i + 1] ** 2 + 14 * (p.S[i + 1] - p.S[i])) : 32)
  for (let i = 0; i < n - 1; i++) if (v[i] - v[i + 1] > 0.12) gomma[i] = 1
  for (let giro = 0; giro < 3; giro++) for (let i = 1; i < n - 1; i++) gomma[i] = (gomma[i - 1] + 2 * gomma[i] + gomma[i + 1]) / 4
  // a senso unico (OpenStreetMap): in città la riga di mezzo non c'è
  for (const [a, b] of p.dati.unico ?? []) for (let i = 0; i < n; i++) if (p.S[i] >= a && p.S[i] <= b) unico[i] = 1
  // che strada è, per la segnaletica (Codice della strada): le vie di quartiere in città senza righe di bordo; fuori
  // dall'abitato (meno di quattro case entro 40 m) la mezzeria a tratti lunghi; nelle curve strette delle strade
  // principali la mezzeria continua, da 25 m prima a 25 m dopo
  const principale = new Uint8Array(n), fuori = new Uint8Array(n), continua = new Uint8Array(n)
  const K = 40, case_ = new Map<string, number[]>()
  for (const e of p.dati.edifici) {
    let cx = 0, cz = 0; for (const [x, z] of e.p) { cx += x; cz += z }
    cx /= e.p.length; cz /= e.p.length
    const k = `${Math.floor(cx / K)},${Math.floor(cz / K)}`; if (!case_.has(k)) case_.set(k, []); case_.get(k)!.push(cx, cz)
  }
  const abitato = new Float32Array(n)
  for (let i = 0; i < n; i += 5) {
    let c = 0
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
      const v = case_.get(`${Math.floor(p.X[i] / K) + a},${Math.floor(p.Z[i] / K) + b}`) ?? []
      for (let q2 = 0; q2 < v.length; q2 += 2) if (Math.hypot(v[q2] - p.X[i], v[q2 + 1] - p.Z[i]) < K) c++
    }
    for (let j = i; j < Math.min(n, i + 5); j++) abitato[j] = c
  }
  // l'abitato comincia e finisce a tratti lunghi: si guarda 60 m avanti e indietro, così non si accende e si spegne
  let c = 0
  for (let i = 0; i < n; i++) {
    while (c < classi.length - 1 && p.S[i] > classi[c].fino) c++
    principale[i] = classi[c]?.principale ? 1 : 0
    let mx = 0; for (let j = i; j >= 0 && p.S[i] - p.S[j] < 60; j -= 3) mx = Math.max(mx, abitato[j])
    for (let j = i; j < n && p.S[j] - p.S[i] < 60; j += 3) mx = Math.max(mx, abitato[j])
    fuori[i] = mx < 4 ? 1 : 0
  }
  for (let i = 0; i < n; i++) if (principale[i] || fuori[i]) {
    const raggio = 1 / Math.max(Math.abs(curva[i]), 1e-4)
    if (raggio < (fuori[i] ? 120 : 70)) for (let j = i; j >= 0 && p.S[i] - p.S[j] < 25; j--) continua[j] = 1
    if (continua[i]) for (let j = i; j < n && p.S[j] - p.S[i] < 25; j++) continua[j] = 1
  }
  return { tinta, usura, curva, gomma, conca, taglio, unico, principale, fuori, continua }
}

/** La strada pronta da mettere in scena; il meteo ci aggiunge acqua e neve (cerca `vStrada`, `vLarg` e `vForma`). */
export function fareStrada(p: Pista, f: Fondo, diPietra: (s: number) => boolean, qualita: string): THREE.Mesh {
  // ogni tratto ha i suoi quattro vertici: dove cambia via il colore cambia di netto, sulla giunta
  const P: number[] = [], N: number[] = [], U: number[] = [], L: number[] = [], M: number[] = [], F: number[] = [], G: number[] = [], I: number[] = []
  const norma = (i: number) => { const a = Math.max(0, i - 1), b = Math.min(p.n - 1, i + 1), k = (p.Y[b] - p.Y[a]) / (p.S[b] - p.S[a] || 1), l = Math.hypot(1, k); return [(-k * p.TX[i]) / l, 1 / l, (-k * p.TZ[i]) / l] }
  for (let i = 0; i < p.n - 1; i++) {
    if (diPietra(p.S[i]) || diPietra(p.S[i + 1])) continue
    const base = P.length / 3
    for (const j of [i, i + 1]) {
      const nx = -p.TZ[j], nz = p.TX[j], w = p.W[j] / 2, no = norma(j)
      // distanza dalla giunta più vicina, per disegnarla
      const giunta = f.taglio[i] && j === i ? 0 : f.taglio[i + 1] && j === i + 1 ? 0 : 1
      for (const lato of [-1, 1]) {
        P.push(p.X[j] + nx * w * lato, p.Y[j] + 0.02, p.Z[j] + nz * w * lato); N.push(...no)
        U.push(lato * w, p.S[j]); L.push(2 * w); M.push(f.tinta[i], f.usura[i], f.gomma[j], giunta * (p.S[i + 1] - p.S[i])); F.push(f.curva[j], f.conca[j], f.unico[j]); G.push(f.principale[j], f.fuori[j], f.continua[j])
      }
    }
    I.push(base, base + 1, base + 2, base + 1, base + 3, base + 2)
  }
  const g = new THREE.BufferGeometry()
  for (const [nome, dati, k] of [['position', P, 3], ['normal', N, 3], ['uv', U, 2], ['larg', L, 1], ['manto', M, 4], ['forma', F, 3], ['segni', G, 3]] as const) g.setAttribute(nome, new THREE.Float32BufferAttribute(dati, k))
  g.setIndex(I)
  const A = T.asfaltoVero()
  for (const t of [A.colore, A.normali]) t.repeat.set(0.25, 0.25)
  const m = new THREE.MeshStandardMaterial({ map: A.colore, normalMap: A.normali, normalScale: new THREE.Vector2(0.3, 0.3), roughness: 0.88, color: '#716d68', envMapIntensity: 0.8 })
  const bassa = qualita === 'bassa', alta = qualita === 'alta'
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float larg; attribute vec4 manto; attribute vec3 forma; attribute vec3 segni;\nvarying vec2 vStrada; varying float vLarg; varying vec4 vManto; varying vec3 vForma; varying vec3 vSegni;')
      .replace('#include <uv_vertex>', '#include <uv_vertex>\nvStrada = uv; vLarg = larg; vManto = manto; vForma = forma; vSegni = segni;')
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec2 vStrada; varying float vLarg; varying vec4 vManto; varying vec3 vForma; varying vec3 vSegni;\nfloat strRuote = 0.0, strRiga = 0.0;
float strH(vec2 p) { return fract(sin(dot(p, vec2(63.7, 157.3))) * 31415.927); }
float strR(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(strH(i), strH(i + vec2(1.0, 0.0)), f.x), mix(strH(i + vec2(0.0, 1.0)), strH(i + 1.0), f.x), f.y); }`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        {
          float x = vStrada.x, d = abs(x), s = vStrada.y, W = vLarg, vecchio = vManto.y;
          float aa = fwidth(d) * 1.2 + 0.004, px = fwidth(x) + fwidth(s) * 0.5;
          // il manto della via: scuro se rifatto, chiaro e caldo se vecchio, con i sassolini più in vista
          diffuseColor.rgb *= vManto.x * mix(vec3(0.97, 0.985, 1.02), vec3(1.03, 1.0, 0.955), vecchio);
          // righe da 12 cm in città e 15 fuori; quelle di bordo solo sulle strade principali e fuori dall'abitato
          float fuori = vSegni.y, mr = mix(0.06, 0.075, fuori), conBordo = max(vSegni.x, fuori);
          float bordo = step(4.2, W) * conBordo * (1.0 - smoothstep(mr - aa, mr + aa, abs(d - (W * 0.5 - 0.3))));
          // a senso unico niente riga di mezzo, se non è larga per due corsie: allora le divide la riga tratteggiata.
          // Tratti di 3 m ogni 7,5 in città, di 4,5 ogni 12 fuori; continua nelle curve strette
          float periodo = mix(7.5, 12.0, fuori), tratto = max(step(fract(s / periodo), 0.4 - 0.025 * fuori), step(0.5, vSegni.z));
          float mezzo = step(5.6, W) * (1.0 - step(0.5, vForma.z) * (1.0 - step(8.5, W))) * tratto * (1.0 - smoothstep(mr - aa, mr + aa, d));
          // quanto è consumata la vernice: più sulle vie vecchie, e sul bordo interno delle curve, che tutti tagliano
          float interno = smoothstep(0.008, 0.035, abs(vForma.x)) * step(0.0, x * vForma.x);
          float via = clamp(0.16 + 0.5 * vecchio + 0.45 * interno * step(1.0, d), 0.0, 0.92);
          float lungoBordo = smoothstep(W * 0.5 - 0.55, W * 0.5, d);
          float ruote = exp(-pow((d - W * 0.25) / 0.45, 2.0));
          diffuseColor.rgb *= (1.0 - 0.14 * lungoBordo) * (1.0 - (0.05 + 0.08 * vecchio) * ruote) * (1.0 + 0.06 * sin(s * 0.043) * sin(x * 0.6 + s * 0.011));
          ${bassa ? `float riga = clamp(bordo + mezzo, 0.0, 1.0) * (1.0 - 0.6 * via);
          diffuseColor.rgb *= 1.0 - 0.3 * vManto.z * exp(-pow((abs(d - 0.2 * W) - 0.72) / 0.12, 2.0));` : `
          float grana = strR(vec2(x, s) * 11.0), chiazza = strR(vec2(x * 1.7, s * 0.6) + 31.0);
          // da lontano la grana è più fine dei pixel: resta la sua media, senza sfarfallio
          float fine = 1.0 - smoothstep(0.03, 0.11, px);
          float resta = mix(1.0 - via * 0.72, smoothstep(via - 0.22, via + 0.16, 0.55 * mix(0.5, grana, fine) + 0.45 * chiazza + 0.1), 0.35 + 0.65 * fine);
          float riga = clamp(bordo + mezzo, 0.0, 1.0) * resta;
          // rappezzi: dove hanno scavato, un rettangolo più scuro col bordo di bitume. Quasi nessuno sulle vie rifatte
          vec2 cR = floor(vec2(x / 2.3 + 0.5, s / 9.0)), qR = (fract(vec2(x / 2.3 + 0.5, s / 9.0)) - 0.5) * vec2(2.3, 9.0);
          float hR = strH(cR + 3.0), lR = 0.7 + 3.2 * strH(cR + 8.0), dR = max(abs(qR.x) - 0.85, abs(qR.y) - lR * 0.5);
          if (hR > 0.97 - 0.24 * vecchio) { float qui = 1.0 - smoothstep(-px, px, dR); diffuseColor.rgb *= mix(1.0, 0.76 + 0.12 * strH(cR + 5.0), qui); diffuseColor.rgb *= 1.0 - 0.24 * (1.0 - smoothstep(0.03, 0.04 + px, abs(dR))); riga *= 1.0 - 0.85 * qui; }
          // crepe sigillate: linee di bitume che vagano, solo a tratti
          float dove = smoothstep(0.62 - 0.2 * vecchio, 0.74 - 0.2 * vecchio, strR(vec2(s * 0.031, 4.0)));
          if (dove > 0.0 && px < 0.12) {
            // distanza in metri dalla linea (valore diviso pendenza): così la crepa è larga uguale dappertutto
            vec2 pc = vec2(x, s) + (vec2(strR(vec2(x, s) * 3.7), strR(vec2(s, x) * 3.7 + 9.0)) - 0.5) * 0.34;
            vec2 kc = vec2(0.75, 0.17); float c0 = strR(pc * kc + 20.0);
            vec2 gc = vec2(strR((pc + vec2(0.05, 0.0)) * kc + 20.0) - c0, strR((pc + vec2(0.0, 0.05)) * kc + 20.0) - c0) / 0.05;
            float mc = abs(c0 - 0.5) / max(length(gc), 0.12);
            diffuseColor.rgb *= 1.0 - 0.27 * dove * (1.0 - smoothstep(0.012, 0.022 + px, mc)) * (1.0 - smoothstep(0.03, 0.12, px));
          }
          ${alta ? `// asfalto stanco, a pelle di coccodrillo, dove passano le ruote sulle vie più vecchie
          float stanco = smoothstep(0.55, 0.8, vecchio) * smoothstep(0.5, 0.68, strR(vec2(x * 0.5, s * 0.13) + 60.0)) * ruote * (1.0 - smoothstep(0.015, 0.05, px));
          if (stanco > 0.02) {
            vec2 qc = vec2(x, s) * 5.5, ic = floor(qc); float a1 = 9.0, a2 = 9.0;
            for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 o = vec2(float(i), float(j)), k = ic + o; float t = length(o + vec2(strH(k), strH(k + 17.0)) - fract(qc)); if (t < a1) { a2 = a1; a1 = t; } else a2 = min(a2, t); }
            diffuseColor.rgb *= 1.0 - 0.42 * stanco * (1.0 - smoothstep(0.03, 0.1, a2 - a1));
          }` : ''}
          // la gomma di chi ha frenato prima della curva: coppie di strisce che cominciano leggere e finiscono nere
          if (vManto.z > 0.02) for (int j = 0; j < 3; j++) {
            float fj = float(j), kS = floor(s / 26.0 + fj * 0.37), qS = fract(s / 26.0 + fj * 0.37);
            float c0 = (strH(vec2(kS, 3.0 + fj)) - 0.5) * W * 0.5 + (strR(vec2(s * 0.05, fj * 9.0)) - 0.5) * 0.7;
            float lS = 0.35 + 0.6 * strH(vec2(kS, 9.0 + fj)), forza = smoothstep(0.0, lS * 0.8, qS) * (1.0 - smoothstep(lS * 0.94, lS, qS));
            float riS = 1.0 - smoothstep(0.075 - px * 0.5, 0.105 + px, abs(abs(x - c0) - 0.72));
            diffuseColor.rgb *= 1.0 - 0.46 * vManto.z * forza * riS * (0.65 + 0.35 * mix(0.5, grana, fine)); riga *= 1.0 - 0.4 * vManto.z * forza * riS;
          }
          // macchie d'olio al centro della corsia
          float olio = smoothstep(0.7, 0.9, strR(vec2(x * 1.4, s * 0.55))) * exp(-pow((d - W * 0.25) / 0.5, 2.0));
          diffuseColor.rgb *= 1.0 - 0.22 * olio;
          // tombini di ghisa: uno ogni ventina di metri, tondi, col loro collare di cemento
          float kT = floor(s / 21.0), hT = strH(vec2(kT, 7.0)); vec2 qT = vec2(x - (hT - 0.5) * W * 0.55, s - (kT + 0.2 + 0.6 * strH(vec2(kT, 2.0))) * 21.0);
          float rT = length(qT);
          if (rT < 0.6 && strH(vec2(kT, 11.0)) > 0.25) {
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.3, 0.29, 0.275), (1.0 - smoothstep(0.42, 0.42 + px + 0.01, rT)) * 0.75);
            vec2 g2 = abs(fract(qT * 11.0) - 0.5); float rilievo = step(0.2, max(g2.x, g2.y)) * (1.0 - smoothstep(0.02, 0.08, px));
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.1, 0.098, 0.1) * (1.0 + 0.7 * rilievo), 1.0 - smoothstep(0.32, 0.32 + px + 0.008, rT));
            diffuseColor.rgb *= 1.0 - 0.6 * (1.0 - smoothstep(0.012, 0.02 + px, abs(rT - 0.325)));
            riga *= smoothstep(0.32, 0.34, rT);
          }
          // il bordo: mangiato e irregolare, con la ghiaia e la terra che le ruote spingono di lato
          float morso = 0.1 + (0.12 + 0.3 * vecchio) * strR(vec2(s * 0.9, x > 0.0 ? 5.0 : 11.0)) + 0.1 * strR(vec2(s * 4.0, x > 0.0 ? 2.0 : 8.0));
          float ghiaia = smoothstep(W * 0.5 - morso - 0.05 - px, W * 0.5 - morso * 0.45, d);
          ghiaia *= mix(0.25, 1.0, fuori); // in città il bordo è il cordolo: poca terra
          diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.115, 0.1, 0.08), vec3(0.27, 0.245, 0.205), mix(0.5, strR(vec2(x, s) * 26.0), fine)), ghiaia * (0.35 + 0.4 * vecchio));
          riga *= 1.0 - 0.75 * ghiaia;
          // in città, lungo il marciapiede delle vie di quartiere, la cunetta di cemento (35 cm) con la caditoia a griglia
          // ogni 18 m circa, un lato sì e uno no
          float cunetta = (1.0 - fuori) * (1.0 - vSegni.x) * step(5.0, W);
          if (cunetta > 0.5) {
            float dc = W * 0.5 - d, inC = 1.0 - smoothstep(0.35 - px, 0.35 + px, dc);
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.47, 0.46, 0.43) * (0.9 + 0.15 * mix(0.5, grana, fine)) * (0.85 + 0.3 * chiazza), inC * 0.9);
            diffuseColor.rgb *= 1.0 - 0.3 * (1.0 - smoothstep(0.01, 0.02 + px, abs(dc - 0.35)));
            float kC = floor(s / 18.0), lato = step(0.5, strH(vec2(kC, 21.0))) * 2.0 - 1.0;
            vec2 qC = vec2(dc - 0.2, s - (kC + 0.5) * 18.0);
            if (x * lato > 0.0 && abs(qC.x) < 0.2 && abs(qC.y) < 0.32) {
              float sbarra = step(0.45, fract(qC.y * 14.0)) * (1.0 - smoothstep(0.02, 0.08, px));
              diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.12, 0.115, 0.11) * (1.0 + 1.2 * sbarra), 0.95);
            }
            riga *= 1.0 - inC;
          }
          // la conca, da asciutta: il velo chiaro di limo che lascia la pozza
          diffuseColor.rgb *= 1.0 + 0.12 * vForma.y * smoothstep(0.4, 0.6, chiazza);
          // la giunta fra un asfalto e l'altro: un nastro di bitume
          diffuseColor.rgb *= 1.0 - 0.5 * (1.0 - smoothstep(0.05, 0.07 + px, vManto.w));`}
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.84, 0.835, 0.8), riga * 0.96);
          strRuote = ruote * (0.6 + 0.4 * vecchio); strRiga = riga;
        }`)
      // dove passano le ruote l'asfalto si lucida (col sole basso luccica), la vernice è più liscia dell'asfalto
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor *= (1.0 - 0.16 * strRuote) * (1.0 - 0.22 * strRiga);`)
  }
  m.customProgramCacheKey = () => `asfalto-${qualita}`
  const mesh = new THREE.Mesh(g, m)
  mesh.receiveShadow = true
  mesh.name = 'asfalto'
  return mesh
}
