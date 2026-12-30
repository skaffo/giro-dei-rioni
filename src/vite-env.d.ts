/// <reference types="vite/client" />
interface ImportMetaEnv { readonly VITE_MAPILLARY_TOKEN?: string; readonly VITE_SUPABASE_URL?: string; readonly VITE_SUPABASE_KEY?: string }

// n8ao (CC0) non ha i tipi: qui solo quello che usa src/effetti.ts
declare module 'n8ao' {
  import type { Pass } from 'postprocessing'
  import type { Camera, Scene } from 'three'
  export class N8AOPostPass extends Pass {
    constructor(scene: Scene, camera: Camera, width?: number, height?: number)
    configuration: Record<string, unknown>
    setQualityMode(mode: 'Performance' | 'Low' | 'Medium' | 'High' | 'Ultra'): void
  }
}
