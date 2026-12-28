// Effetti d'immagine (postprocessing di pmndrs): ombreggiatura ambientale N8AO (solo qualità media e alta),
// bloom misurato su fari, stop, scintille e sole, tonemapping neutro (tiene pieni e saturi i colori
// dell'evento), un po' di contrasto e un filo di vignettatura. N8AO si scarica a parte (import dinamico): in qualità bassa e sui telefoni non pesa nulla.
// Se i fotogrammi restano pochi per qualche secondo, `alleggerisci` toglie un pezzo alla volta.
// In qualità leggera (quella dei telefoni) niente composer: si disegna diretto sullo schermo col
// tonemapping neutro di three.js, senza buffer intermedi in mezza precisione, bloom né SMAA (è la banda
// della memoria, più dei triangoli, a fermare le GPU dei telefoni).

import * as THREE from 'three'
import {
  BloomEffect, BrightnessContrastEffect, EffectComposer, EffectPass, HueSaturationEffect, Pass,
  RenderPass, SMAAEffect, SMAAPreset, ToneMappingEffect, ToneMappingMode, VignetteEffect,
} from 'postprocessing'
import type { Qualità } from './scena'

export class Effetti {
  /** null in qualità leggera: si disegna diretto */
  readonly composer: EffectComposer | null = null
  private chiuso = false
  private ao: Pass | null = null
  private smaa: EffectPass | null = null
  private aoVoluta: boolean
  /** il pixel ratio più basso a cui `alleggerisci` può arrivare */
  minimoPixel = 1
  constructor(private renderer: THREE.WebGLRenderer, private scena: THREE.Scene, private camera: THREE.Camera, q: Qualità, ao = q.nome !== 'bassa') {
    this.aoVoluta = ao && q.nome !== 'bassa'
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
    const tono = new ToneMappingEffect({ mode: ToneMappingMode.NEUTRAL })
    const colore = new HueSaturationEffect({ saturation: 0.1 })
    const contrasto = new BrightnessContrastEffect({ contrast: 0.05 })
    const vignetta = new VignetteEffect({ darkness: 0.3, offset: 0.3 })
    const smaa = new SMAAEffect({ preset: q.nome === 'alta' ? SMAAPreset.HIGH : SMAAPreset.MEDIUM })
    this.composer.addPass(new EffectPass(camera, bloom, tono, colore, contrasto, vignetta))
    this.smaa = new EffectPass(camera, smaa)
    this.composer.addPass(this.smaa)
    if (this.aoVoluta) void this.ombreggiatura(scena, camera, q)
  }

  /** N8AO: ombre di contatto tra auto e asfalto, sotto le gronde, negli angoli delle case. */
  private async ombreggiatura(scena: THREE.Scene, camera: THREE.Camera, q: Qualità) {
    try {
      const { N8AOPostPass } = await import('n8ao')
      if (this.chiuso || !this.aoVoluta || !this.composer) return
      const s = new THREE.Vector2()
      this.composer.getRenderer().getSize(s)
      const ao = new N8AOPostPass(scena, camera, s.x, s.y)
      ao.setQualityMode(q.nome === 'alta' ? 'Medium' : 'Performance')
      Object.assign(ao.configuration, {
        aoRadius: 1.6, distanceFalloff: 0.6, intensity: q.nome === 'alta' ? 1.5 : 1.3,
        halfRes: q.nome !== 'alta', gammaCorrection: false, color: new THREE.Color('#1a2030'),
      })
      // subito dopo il RenderPass: lavora sull'immagine ancora in HDR, prima di bloom e tonemapping
      this.composer.addPass(ao, 1)
      this.ao = ao
    } catch (e) {
      console.warn('N8AO non disponibile', e)
    }
  }

  /** Un gradino in meno: prima N8AO, poi la risoluzione fino a 1, poi l'SMAA. Falso se non resta nulla. */
  alleggerisci(): string | null {
    if (this.aoVoluta) {
      this.aoVoluta = false
      if (this.ao) { this.composer?.removePass(this.ao); this.ao.dispose(); this.ao = null }
      return 'senza ombreggiatura ambientale'
    }
    const pr = this.renderer.getPixelRatio()
    if (pr > 1.01) {
      const nuovo = Math.max(1, Math.round((pr - 0.25) * 4) / 4)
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
  /** Vero quando conviene alleggerire. */
  campiona(dt: number): boolean {
    if (this.attesa > 0) { this.attesa -= dt; return false }
    this.tempo += dt; this.fotogrammi++
    if (this.tempo < 1) return false
    const fps = this.fotogrammi / this.tempo
    this.tempo = 0; this.fotogrammi = 0
    this.sotto = fps < this.soglia ? this.sotto + 1 : 0
    if (this.sotto >= this.durata) { this.sotto = 0; this.attesa = 1; return true }
    return false
  }
  /** Dopo una pausa o un cambio di schermata si ricomincia a contare. */
  azzera() { this.tempo = 0; this.fotogrammi = 0; this.sotto = 0; this.attesa = 1.5 }
}
