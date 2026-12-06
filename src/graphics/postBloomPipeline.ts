import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import type { HalfResBloomOptions, StagePostProcessor } from './studioStageRuntime';

/**
 * Strictly lazy-loaded half-resolution (0.5x) selective HDR bloom pipeline.
 * Dynamically imported ONLY on discrete high-GPU hardware; NEVER fetched or
 * instantiated on SwiftShader / software WebGL or integrated laptop GPUs.
 */
export function createHalfResBloomPipeline(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.Camera,
  options: HalfResBloomOptions = {},
): StagePostProcessor {
  const scale = options.resolutionScale ?? 0.5;
  const size = renderer.getSize(new THREE.Vector2());
  const composer = new EffectComposer(renderer);
  const renderPass = new RenderPass(scene, camera);
  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(
      Math.max(1, Math.floor(size.x * scale)),
      Math.max(1, Math.floor(size.y * scale)),
    ),
    options.strength ?? 0.28,
    options.radius ?? 0.45,
    options.threshold ?? 1.05,
  );
  const outputPass = new OutputPass();

  composer.addPass(renderPass);
  composer.addPass(bloomPass);
  composer.addPass(outputPass);

  return {
    render(dt: number): void {
      composer.render(dt);
    },
    setSize(width: number, height: number): void {
      composer.setSize(width, height);
      bloomPass.resolution.set(
        Math.max(1, Math.floor(width * scale)),
        Math.max(1, Math.floor(height * scale)),
      );
    },
    dispose(): void {
      bloomPass.dispose();
      outputPass.dispose();
      composer.dispose();
    },
  };
}
