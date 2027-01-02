// Effetti d'immagine (postprocessing di pmndrs): ombreggiatura ambientale N8AO (solo qualità media e alta),
// bloom misurato su fari, stop, scintille e sole, tonemapping neutro (tiene pieni e saturi i colori
// dell'evento), un po' di contrasto e un filo di vignettatura. N8AO si scarica a parte (import dinamico): in qualità bassa e sui telefoni non pesa nulla.
// Se i fotogrammi restano pochi per qualche secondo, `alleggerisci` toglie un pezzo alla volta.
// In qualità leggera (quella dei telefoni) niente composer: si disegna diretto sullo schermo col
// tonemapping neutro di three.js, senza buffer intermedi in mezza precisione, bloom né SMAA (è la banda
// della memoria, più dei triangoli, a fermare le GPU dei telefoni).

import * as THREE from 'three'
import {
  BloomEffect, BrightnessContrastEffect, DepthOfFieldEffect, EffectComposer, EffectPass, HueSaturationEffect, Pass,
  RenderPass, SMAAEffect, SMAAPreset, ToneMappingEffect, ToneMappingMode, VignetteEffect,
} from 'postprocessing'
import { telefono } from './comandi'
import { Lente } from './lente'
import type { Qualità } from './scena'

/** Un pixel infinito o «non numero» (capita coi riflessi) basta al bloom per riempire mezzo schermo di bianco o di nero, per un
 *  fotogramma. Si ferma all'ingresso, guardando i bit: isnan e clamp i driver possono toglierli credendoli inutili. */
function fermaGuasti(bloom: BloomEffect) {
  const m = bloom.luminancePass.fullscreenMaterial as THREE.ShaderMaterial, riga = /vec4 texel\s*=\s*texture2D\(inputBuffer,\s*vUv\);/
  if (!riga.test(m.fragmentShader)) { console.warn('bloom: filtro dei pixel guasti non applicato'); return }
  m.fragmentShader = m.fragmentShader.replace(riga, (r) => `${r}
    uvec3 guasto = floatBitsToUint(texel.rgb) & uvec3(0x7f800000u);
    texel.rgb = any(equal(guasto, uvec3(0x7f800000u))) ? vec3(0.0) : clamp(texel.rgb, vec3(0.0), vec3(60.0));`)
  m.needsUpdate = true
}

export class Effetti {
  /** null in qualità leggera: si disegna diretto */
  readonly composer: EffectComposer | null = null
  private chiuso = false
  private ao: Pass | null = null
  private smaa: EffectPass | null = null
  /** gocce sulla lente e aria che tremola (lente.ts), e la sfocatura delle riprese vicine del replay: spenti se non servono */
  private lente: Lente | null = null
  private passoLente: EffectPass | null = null
  private fuoco: DepthOfFieldEffect | null = null
  private passoFuoco: EffectPass | null = null
  aoVoluta: boolean
  /** N8AO si scarica a parte: finito quando c'è (o quando si è rinunciato) */
  pronti: Promise<void> = Promise.resolve()
  /** il pixel ratio più basso a cui `alleggerisci` può arrivare */
  minimoPixel = 1
  constructor(private renderer: THREE.WebGLRenderer, private scena: THREE.Scene, private camera: THREE.Camera, q: Qualità, ao = q.nome !== 'bassa') {
    this.aoVoluta = ao && q.nome !== 'bassa'
    // sui telefoni il depth buffer può avere 16 o 24 bit: il piano vicino a 30 cm sprecava metà della precisione nei
    // primi metri e lontano strisce, scritte e pozze di luce facevano z-fighting. La camera non scende mai sotto il
    // metro e venti da terra né va più vicina di qualche metro all'auto: mezzo metro basta
    if (telefono() && camera instanceof THREE.PerspectiveCamera && camera.near < 0.5) { camera.near = 0.5; camera.updateProjectionMatrix() }
    if (q.nome === 'bassa') {
      renderer.toneMapping = THREE.NeutralToneMapping
      renderer.toneMappingExposure = 1
      return
    }
    renderer.toneMapping = THREE.NoToneMapping
    this.composer = new EffectComposer(renderer, { frameBufferType: THREE.HalfFloatType })
    this.composer.addPass(new RenderPass(scena, camera))
    const bassa = q.nome === 'media' // (la leggera non arriva qui) in media un bloom con meno livelli
    const bloom = new BloomEffect({ luminanceThreshold: 1.0, luminanceSmoothing: 0.25, intensity: 0.65, mipmapBlur: true, radius: 0.6, levels: bassa ? 4 : 6 })
    fermaGuasti(bloom)
    const tono = new ToneMappingEffect({ mode: ToneMappingMode.NEUTRAL })
    const colore = new HueSaturationEffect({ saturation: 0.1 })
    const contrasto = new BrightnessContrastEffect({ contrast: 0.05 })
    const vignetta = new VignetteEffect({ darkness: 0.3, offset: 0.3 })
    const smaa = new SMAAEffect({ preset: q.nome === 'alta' ? SMAAPreset.HIGH : SMAAPreset.MEDIUM })
    // la sfocatura del replay lavora sull'immagine ancora in HDR, prima di bloom e tonemapping
    this.fuoco = new DepthOfFieldEffect(camera, { focusDistance: 10, focusRange: 5, bokehScale: 2.2, resolutionScale: 0.5 })
    this.passoFuoco = new EffectPass(camera, this.fuoco); this.passoFuoco.enabled = false
    this.composer.addPass(this.passoFuoco)
    this.composer.addPass(new EffectPass(camera, bloom, tono, colore, contrasto, vignetta))
    this.lente = new Lente()
    this.passoLente = new EffectPass(camera, this.lente); this.passoLente.enabled = false
    this.composer.addPass(this.passoLente)
    this.smaa = new EffectPass(camera, smaa)
    this.composer.addPass(this.smaa)
    if (this.aoVoluta) this.pronti = this.ombreggiatura(scena, camera, q)
  }

  /** Tutti gli shader degli effetti, per compilarli prima di disegnare (main.ts, scalda). `schermo`: scrive sulla tela. */
  materiali(): { materiale: THREE.ShaderMaterial; schermo: boolean }[] {
    const trovati = new Map<THREE.ShaderMaterial, boolean>(), visti = new Set<unknown>()
    let strato: unknown[] = this.composer?.passes ?? []
    for (const p of strato as Pass[]) if (p.renderToScreen && p.fullscreenMaterial) trovati.set(p.fullscreenMaterial as THREE.ShaderMaterial, true)
    // a strati, dal più vicino: i passaggi stanno dentro gli effetti, che stanno dentro altri passaggi
    for (let k = 0; k < 7 && strato.length; k++) {
      const sotto: unknown[] = []
      for (const o of strato) {
        if (!o || typeof o !== 'object' || visti.has(o) || o === this.renderer || ArrayBuffer.isView(o) || (o as THREE.Texture).isTexture) continue
        visti.add(o)
        const m = o as THREE.ShaderMaterial & THREE.Mesh
        if (m.isShaderMaterial) { if (!trovati.has(m)) trovati.set(m, false) }
        else if (m.isObject3D) { if (m.isMesh && !(o === this.scena)) sotto.push(m.material) }
        else sotto.push(...(o instanceof Map || o instanceof Set ? o.values() : Object.values(o)))
      }
      strato = sotto
    }
    return [...trovati].map(([materiale, schermo]) => ({ materiale, schermo }))
  }

  /** A mezza risoluzione anche in alta: a piena costava metà di ogni fotogramma.
   *  N8AO: ombre di contatto tra auto e asfalto, sotto le gronde, negli angoli delle case. */
  private async ombreggiatura(scena: THREE.Scene, camera: THREE.Camera, q: Qualità) {
    try {
      const { N8AOPostPass } = await import('n8ao')
      if (this.chiuso || !this.aoVoluta || !this.composer) return
      const s = new THREE.Vector2()
      this.composer.getRenderer().getSize(s)
      const ao = new N8AOPostPass(scena, camera, s.x, s.y)
      ao.setQualityMode('Performance')
      Object.assign(ao.configuration, {
        aoRadius: 1.6, distanceFalloff: 0.6, intensity: q.nome === 'alta' ? 1.5 : 1.3,
        halfRes: true, gammaCorrection: false, color: new THREE.Color('#1a2030'),
      })
      // al primo disegno N8AO scopre che sa usare la profondità a livelli e rifà il suo shader, a gioco già in vista: lo si fa adesso
      const n = ao as unknown as { depthMipsSupported: boolean; configureAOPass(p: number, orto: boolean): void; configuration: { depthMips?: boolean; depthBufferType: number } }
      n.depthMipsSupported = !!n.configuration.depthMips && this.renderer.extensions.has('EXT_color_buffer_float')
      n.configureAOPass(n.configuration.depthBufferType, false)
      // subito dopo il RenderPass: lavora sull'immagine ancora in HDR, prima di bloom e tonemapping
      this.composer.addPass(ao, 1)
      this.ao = ao
    } catch (e) {
      console.warn('N8AO non disponibile', e)
    }
  }

  /** Un gradino in meno: prima N8AO, poi la risoluzione fino a 1 (tanto quanto serve, visti i fotogrammi al secondo), poi l'SMAA. */
  alleggerisci(fps = 44): string | null {
    if (this.aoVoluta) {
      this.aoVoluta = false
      if (this.ao) { this.composer?.removePass(this.ao); this.ao.dispose(); this.ao = null }
      if (fps > 36) return 'senza ombreggiatura ambientale'
    }
    const pr = this.renderer.getPixelRatio()
    // sui telefoni la risoluzione non cambia a metà gara: ogni cambio svuota la tela e la ridisegna più sgranata, e si
    // vede come un lampo. Ci pensa qualita.ts (impara), che con la corsa andata a scatti parte un gradino sotto la volta dopo
    if (telefono()) return this.smaa?.enabled ? ((this.smaa.enabled = false), 'senza SMAA') : null
    if (pr > 1.01) {
      const nuovo = Math.max(1, Math.floor(Math.min(pr - 0.2, pr * Math.sqrt(fps / 55)) * 4) / 4)
      this.pixel(nuovo)
      return `risoluzione ×${nuovo}`
    }
    if (this.smaa?.enabled) { this.smaa.enabled = false; return 'senza SMAA' }
    // ultima risorsa (telefoni lenti): un po' sotto la risoluzione dello schermo
    if (pr > this.minimoPixel + 0.01) {
      const nuovo = Math.max(this.minimoPixel, pr - 0.15)
      this.pixel(nuovo)
      return `risoluzione ×${nuovo.toFixed(2)}`
    }
    return null
  }

  private pixel(p: number) {
    this.renderer.setPixelRatio(p)
    const s = new THREE.Vector2(); this.renderer.getSize(s)
    this.composer?.setSize(s.x, s.y)
  }

  /** Gocce sulla lente (0 … 1), quanto le tira la velocità (0 … 1), aria che tremola (0 … 1). */
  obiettivo(dt: number, gocce: number, scia: number, caldo: number) {
    if (!this.lente || !this.passoLente) return
    const serve = gocce > 0.01 || caldo > 0.01
    if (this.passoLente.enabled !== serve) this.passoLente.enabled = serve
    if (serve) this.lente.regola(dt, gocce, scia, caldo)
  }

  /** La messa a fuoco del replay sul punto (di solito la propria auto); null la spegne. */
  aFuoco(punto: THREE.Vector3 | null, camera: THREE.Vector3) {
    if (!this.fuoco || !this.passoFuoco) return
    if (this.passoFuoco.enabled !== !!punto) this.passoFuoco.enabled = !!punto
    if (!punto) return
    const d = punto.distanceTo(camera), coc = this.fuoco.cocMaterial
    coc.focusDistance = d; coc.focusRange = Math.max(3, d * 0.55)
  }

  dimensioni(w: number, h: number) { this.composer?.setSize(w, h) }
  disegna(dt: number) {
    if (this.composer) this.composer.render(dt)
    else this.renderer.render(this.scena, this.camera)
  }
  libera() { this.chiuso = true; this.composer?.dispose() }
}

/** Conta i fotogrammi in corsa: se la media resta sotto la soglia per `durata` secondi chiede di alleggerire. */
export class Fluidità {
  private tempo = 0
  private fotogrammi = 0
  private sotto = 0
  private attesa = 1.5 // il primo secondo e mezzo non conta (shader che si compilano, trame che arrivano)
  constructor(private soglia = 45, private durata = 2) {}
  /** I fotogrammi al secondo quando conviene alleggerire, altrimenti 0. `durata`: per quanti secondi di fila. */
  campiona(dt: number, durata = this.durata): number {
    if (this.attesa > 0) { this.attesa -= dt; return 0 }
    this.tempo += dt; this.fotogrammi++
    if (this.tempo < 1) return 0
    const fps = this.fotogrammi / this.tempo
    this.tempo = 0; this.fotogrammi = 0
    this.sotto = fps < this.soglia ? this.sotto + 1 : 0
    if (this.sotto >= durata) { this.sotto = 0; this.attesa = 1; return fps }
    return 0
  }
  /** Dopo una pausa o un cambio di schermata si ricomincia a contare. */
  azzera() { this.tempo = 0; this.fotogrammi = 0; this.sotto = 0; this.attesa = 1.5 }
}
