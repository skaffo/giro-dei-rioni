// Effetti di immagine (postprocessing di pmndrs): bloom su fari e lampioni, antialiasing SMAA,
// tonemapping cinematografico, un po' di colore in più e la vignettatura da cartolina.

import * as THREE from 'three'
import {
  BloomEffect, BrightnessContrastEffect, EffectComposer, EffectPass, HueSaturationEffect,
  RenderPass, SMAAEffect, SMAAPreset, ToneMappingEffect, ToneMappingMode, VignetteEffect,
} from 'postprocessing'
import type { Qualità } from './scena'

export class Effetti {
  readonly composer: EffectComposer
  constructor(renderer: THREE.WebGLRenderer, scena: THREE.Scene, camera: THREE.Camera, q: Qualità) {
    this.composer = new EffectComposer(renderer, { frameBufferType: THREE.HalfFloatType })
    this.composer.addPass(new RenderPass(scena, camera))
    const bloom = new BloomEffect({ luminanceThreshold: 0.92, luminanceSmoothing: 0.2, intensity: 0.8, mipmapBlur: true, radius: 0.7 })
    const tono = new ToneMappingEffect({ mode: ToneMappingMode.AGX })
    const colore = new HueSaturationEffect({ saturation: 0.12 })
    const contrasto = new BrightnessContrastEffect({ contrast: 0.06 })
    const vignetta = new VignetteEffect({ darkness: 0.42, offset: 0.32 })
    const smaa = new SMAAEffect({ preset: q.nome === 'alta' ? SMAAPreset.HIGH : SMAAPreset.MEDIUM })
    this.composer.addPass(new EffectPass(camera, bloom, tono, colore, contrasto, vignetta))
    this.composer.addPass(new EffectPass(camera, smaa))
  }
  dimensioni(w: number, h: number) { this.composer.setSize(w, h) }
  disegna(dt: number) { this.composer.render(dt) }
}
