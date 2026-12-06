import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { filterModulePreloadDeps, resolveManualChunk } from '../../../vite.config';

const EMOJI_OR_DINGBAT_REGEX = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;

describe('Wave 19A T=0 Lean Bundle & Preload Hygiene', () => {
  it('1. strips Three.js, post-processing, QR, Docs drawer, and secondary workspace chunks from eager modulePreload', () => {
    const sampleDeps = [
      'assets/react-vendor-abc123.js',
      'assets/workbench-core-def456.js',
      'assets/three-999aaa.js',
      'assets/three-postprocessing-bbb111.js',
      'assets/graphics-aaa-ccc222.js',
      'assets/qrcode-vendor-ddd333.js',
      'assets/ProjectDocsDrawer-eee444.js',
      'assets/KdsWorkspace-fff555.js',
      'assets/AnalyticsWorkspace-ggg666.js',
      'assets/MenuEngineeringLab-hhh777.js',
      'assets/KitchenQueueLab-iii888.js',
      'assets/PaymentModal-jjj999.js',
      'assets/TableQrSimulatorModal-kkk000.js',
      'assets/ThermalReceiptModal-lll111.js',
      'assets/RoasteryFloor3DStage-mmm222.js',
    ];

    const kept = filterModulePreloadDeps(sampleDeps);
    expect(kept).toEqual([
      'assets/react-vendor-abc123.js',
      'assets/workbench-core-def456.js',
    ]);
  });

  it('2. isolates Three post-processing, 3D Living World actors, QR engine, and Docs outside eager workbench-core', () => {
    expect(
      resolveManualChunk('/repo/node_modules/three/examples/jsm/postprocessing/UnrealBloomPass.js'),
    ).toBe('three-postprocessing');
    expect(resolveManualChunk('/repo/src/graphics/postBloomPipeline.ts')).toBe(
      'three-postprocessing',
    );
    expect(resolveManualChunk('/repo/node_modules/three/build/three.module.js')).toBe('three');
    expect(resolveManualChunk('/repo/src/engines/livingRoasteryActors.ts')).toBe('graphics-aaa');
    expect(resolveManualChunk('/repo/src/engines/roasterySceneBuilder.ts')).toBe('graphics-aaa');
    expect(resolveManualChunk('/repo/src/engines/roastery3dEngine.ts')).toBe('graphics-aaa');
    expect(resolveManualChunk('/repo/src/engines/roasteryTourEngine.ts')).toBe('graphics-aaa');
    expect(resolveManualChunk('/repo/src/engines/roasteryAudioFoley.ts')).toBe('graphics-aaa');
    expect(resolveManualChunk('/repo/src/engines/vietQrEngine.ts')).toBe('qrcode-vendor');
    expect(resolveManualChunk('/repo/node_modules/qrcode/lib/browser.js')).toBe('qrcode-vendor');

    // Docs & secondary MenuEngineering / KitchenQueue engines stay inside their own lazy chunks
    expect(resolveManualChunk('/repo/src/docs/projectDocsCatalog.ts')).toBeUndefined();
    expect(resolveManualChunk('/repo/src/engines/menuEngineeringEngine.ts')).toBeUndefined();
    expect(resolveManualChunk('/repo/src/engines/kitchenQueueEngine.ts')).toBeUndefined();

    // Shared core store engines stay in lean workbench-core
    expect(resolveManualChunk('/repo/src/engines/pricingEngine.ts')).toBe('workbench-core');
    expect(resolveManualChunk('/repo/node_modules/react/index.js')).toBe('react-vendor');
  });

  it('3. enforces zero static EffectComposer imports in studioStageRuntime and zero backdrop-filter or UI emojis in stage modules', () => {
    const root = resolve(__dirname, '../../..');
    const runtimeSrc = readFileSync(resolve(root, 'src/graphics/studioStageRuntime.ts'), 'utf8');
    const stageSrc = readFileSync(resolve(root, 'src/components/RoasteryFloor3DStage.tsx'), 'utf8');
    const appSrc = readFileSync(resolve(root, 'src/App.tsx'), 'utf8');
    const foleySrc = readFileSync(resolve(root, 'src/engines/roasteryAudioFoley.ts'), 'utf8');
    const tourSrc = readFileSync(resolve(root, 'src/engines/roasteryTourEngine.ts'), 'utf8');

    expect(runtimeSrc).not.toMatch(/import\s+\{[^}]*EffectComposer/);
    expect(runtimeSrc).not.toMatch(/import\s+\{[^}]*UnrealBloomPass/);
    expect(runtimeSrc).toContain("import('./postBloomPipeline')");

    // App.tsx must not eagerly prefetch ProjectDocsDrawer or secondary workspaces via boot timers
    expect(appSrc).not.toMatch(/setTimeout[\s\S]{0,140}ProjectDocsDrawer/);
    expect(appSrc).not.toMatch(/void\s+import\('\.\/components\/KdsWorkspace'\)/);

    for (const src of [stageSrc, foleySrc, tourSrc]) {
      expect(src).not.toMatch(/backdrop-blur|backdrop-filter/i);
      expect(EMOJI_OR_DINGBAT_REGEX.test(src)).toBe(false);
    }
  });
});
