// Effetti d'immagine (postprocessing di pmndrs): ombreggiatura ambientale N8AO (solo qualità media e alta),
// bloom misurato su fari, stop, scintille e sole, tonemapping AgX, un po' di colore e la vignettatura
// da cartolina. N8AO si scarica a parte (import dinamico): in qualità bassa non pesa nulla.

import * as THREE from 'three'
import {
  BloomEffect, BrightnessContrastEffect, EffectComposer, EffectPass, HueSaturationEffect,
  RenderPass, SMAAEffect, SMAAPreset, ToneMappingEffect, ToneMappingMode, VignetteEffect,
} from 'postprocessing'
import type { Qualità } from './scena'

export class Effetti {
  readonly composer: EffectComposer
  private chiuso = false
  constructor(renderer: THREE.WebGLRenderer, scena: THREE.Scene, camera: THREE.Camera, q: Qualità) {
    this.composer = new EffectComposer(renderer, { frameBufferType: THREE.HalfFloatType })
    this.composer.addPass(new RenderPass(scena, camera))
    const bassa = q.nome === 'bassa'
    const bloom = new BloomEffect({ luminanceThreshold: 1.0, luminanceSmoothing: 0.25, intensity: bassa ? 0.5 : 0.65, mipmapBlur: true, radius: 0.6, levels: bassa ? 4 : 6 })
    const tono = new ToneMappingEffect({ mode: ToneMappingMode.AGX })
    const colore = new HueSaturationEffect({ saturation: 0.12 })
    const contrasto = new BrightnessContrastEffect({ contrast: 0.07 })
    const vignetta = new VignetteEffect({ darkness: 0.42, offset: 0.32 })
    const smaa = new SMAAEffect({ preset: q.nome === 'alta' ? SMAAPreset.HIGH : SMAAPreset.MEDIUM })
    this.composer.addPass(new EffectPass(camera, bloom, tono, colore, contrasto, vignetta))
    this.composer.addPass(new EffectPass(camera, smaa))
    if (!bassa) void this.ombreggiatura(scena, camera, q)
  }

  /** N8AO: ombre di contatto tra auto e asfalto, sotto le gronde, negli angoli delle case. */
  private async ombreggiatura(scena: THREE.Scene, camera: THREE.Camera, q: Qualità) {
    try {
      const { N8AOPostPass } = await import('n8ao')
      if (this.chiuso) return
      const s = new THREE.Vector2()
      this.composer.getRenderer().getSize(s)
      const ao = new N8AOPostPass(scena, camera, s.x, s.y)
      ao.setQualityMode(q.nome === 'alta' ? 'Medium' : 'Performance')
      Object.assign(ao.configuration, {
        aoRadius: 2.2, distanceFalloff: 0.6, intensity: q.nome === 'alta' ? 2.2 : 1.8,
        halfRes: q.nome !== 'alta', gammaCorrection: false, color: new THREE.Color('#1a2030'),
      })
      // subito dopo il RenderPass: lavora sull'immagine ancora in HDR, prima di bloom e tonemapping
      this.composer.addPass(ao, 1)
    } catch (e) {
      console.warn('N8AO non disponibile', e)
    }
  }

  dimensioni(w: number, h: number) { this.composer.setSize(w, h) }
  disegna(dt: number) { this.composer.render(dt) }
  libera() { this.chiuso = true; this.composer.dispose() }
}
