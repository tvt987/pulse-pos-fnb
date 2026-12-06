import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const LAZY_PRELOAD_EXCLUSION_RE =
  /(^|\/)(three|three-postprocessing|graphics-aaa|postBloomPipeline|qrcode-vendor|ProjectDocsDrawer|KdsWorkspace|AnalyticsWorkspace|MenuEngineeringLab|KitchenQueueLab|PaymentModal|TableQrSimulatorModal|ThermalReceiptModal|FloorplanDesignerModal|SplitBillModal|ModifierModal|CommandPalette|RoasteryFloor3DStage|RoasteryInspectorRail|PosWorkspace|QrCodeSvg)/i;

/**
 * Strips heavy 3D WebGL, post-processing, QR generation, docs drawer, and secondary
 * workspace/modal chunks from Vite's eager T=0 <link rel="modulepreload"> manifest.
 */
export function filterModulePreloadDeps(deps: readonly string[]): string[] {
  return deps.filter((dep) => !LAZY_PRELOAD_EXCLUSION_RE.test(dep));
}

/**
 * Strict chunk boundary policy ensuring zero accidental transitive imports from
 * eager workbench-core into Three.js, Three post-processing, QRCode, or Docs.
 */
export function resolveManualChunk(id: string): string | undefined {
  const normalized = id.replace(/\\/g, '/');

  if (normalized.includes('node_modules')) {
    if (
      normalized.includes('three/examples/jsm/postprocessing') ||
      normalized.includes('three/examples/jsm/shaders')
    ) {
      return 'three-postprocessing';
    }
    if (normalized.includes('/three/')) {
      return 'three';
    }
    if (normalized.includes('/lucide-react/')) {
      return 'icons-vendor';
    }
    if (
      normalized.includes('/qrcode/') ||
      normalized.includes('/dijkstrajs/') ||
      normalized.includes('/encode-utf8/')
    ) {
      return 'qrcode-vendor';
    }
    if (
      normalized.includes('node_modules/react/') ||
      normalized.includes('node_modules/react-dom/') ||
      normalized.includes('node_modules/scheduler/')
    ) {
      return 'react-vendor';
    }
    return undefined;
  }

  if (normalized.includes('/src/graphics/postBloomPipeline')) {
    return 'three-postprocessing';
  }

  if (
    normalized.includes('/src/graphics/') ||
    normalized.includes('/src/engines/roasterySceneBuilder') ||
    normalized.includes('/src/engines/roastery3dEngine') ||
    normalized.includes('/src/engines/livingRoasteryActors') ||
    normalized.includes('/src/engines/roasteryActivityDirector') ||
    normalized.includes('/src/engines/roasteryTourEngine') ||
    normalized.includes('/src/engines/roasteryAudioFoley')
  ) {
    return 'graphics-aaa';
  }

  if (normalized.includes('/src/engines/vietQrEngine')) {
    return 'qrcode-vendor';
  }

  if (
    normalized.includes('/src/engines/menuEngineeringEngine') ||
    normalized.includes('/src/engines/kitchenQueueEngine') ||
    normalized.includes('/src/docs/')
  ) {
    return undefined;
  }

  if (normalized.includes('/src/data/') || normalized.includes('/src/engines/')) {
    return 'workbench-core';
  }

  return undefined;
}

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
  build: {
    chunkSizeWarningLimit: 700,
    modulePreload: {
      resolveDependencies(_filename, deps) {
        return filterModulePreloadDeps(deps);
      },
    },
    rollupOptions: {
      output: {
        manualChunks: resolveManualChunk,
      },
    },
  },
});
