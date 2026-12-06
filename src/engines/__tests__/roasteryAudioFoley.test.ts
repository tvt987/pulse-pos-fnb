import { describe, expect, it, vi } from 'vitest';
import {
  RoasteryAudioFoleyEngine,
  computeRoasteryFoleyMix,
  type WebAudioContextLike,
} from '../roasteryAudioFoley';

function createMockAudioContext() {
  const createdOscillators: Array<{ stop: ReturnType<typeof vi.fn>; disconnect: ReturnType<typeof vi.fn> }> = [];
  const createdBuffers: Array<{ stop: ReturnType<typeof vi.fn>; disconnect: ReturnType<typeof vi.fn> }> = [];
  const gainTargets: number[] = [];

  const makeAudioParam = () => ({
    value: 0,
    setValueAtTime: vi.fn((val: number) => {
      gainTargets.push(val);
    }),
    setTargetAtTime: vi.fn((val: number) => {
      gainTargets.push(val);
    }),
    exponentialRampToValueAtTime: vi.fn(),
  });

  const ctx: WebAudioContextLike & {
    resume: ReturnType<typeof vi.fn>;
    suspend: ReturnType<typeof vi.fn>;
    close: ReturnType<typeof vi.fn>;
  } = {
    state: 'running',
    currentTime: 1.0,
    sampleRate: 22050,
    destination: {} as AudioNode,
    createGain: vi.fn(
      () =>
        ({
          gain: makeAudioParam(),
          connect: vi.fn(),
          disconnect: vi.fn(),
        }) as unknown as GainNode,
    ),
    createBiquadFilter: vi.fn(
      () =>
        ({
          type: 'bandpass',
          frequency: makeAudioParam(),
          Q: makeAudioParam(),
          connect: vi.fn(),
          disconnect: vi.fn(),
        }) as unknown as BiquadFilterNode,
    ),
    createOscillator: vi.fn(() => {
      const osc = {
        type: 'sine',
        frequency: makeAudioParam(),
        connect: vi.fn(),
        disconnect: vi.fn(),
        start: vi.fn(),
        stop: vi.fn(),
        onended: null as null | (() => void),
      };
      createdOscillators.push(osc);
      return osc as unknown as OscillatorNode;
    }),
    createBuffer: vi.fn((_ch: number, len: number) => {
      const data = new Float32Array(len);
      return {
        getChannelData: () => data,
      } as unknown as AudioBuffer;
    }),
    createBufferSource: vi.fn(() => {
      const src = {
        buffer: null as AudioBuffer | null,
        loop: false,
        connect: vi.fn(),
        disconnect: vi.fn(),
        start: vi.fn(),
        stop: vi.fn(),
        onended: null as null | (() => void),
      };
      createdBuffers.push(src);
      return src as unknown as AudioBufferSourceNode;
    }),
    resume: vi.fn(() => Promise.resolve()),
    suspend: vi.fn(() => Promise.resolve()),
    close: vi.fn(() => Promise.resolve()),
  };

  class MockAudioContext {
    constructor() {
      return ctx;
    }
  }

  return {
    MockAudioContext: MockAudioContext as unknown as new () => WebAudioContextLike,
    ctx,
    createdOscillators,
    createdBuffers,
    gainTargets,
  };
}

describe('roasteryAudioFoley (Wave 19C Procedural Web Audio Foley)', () => {
  it('1. starts strictly muted by default and creates zero AudioContext until user opt-in', () => {
    const ctorSpy = vi.fn();
    const engine = new RoasteryAudioFoleyEngine({
      audioContextCtor: ctorSpy as unknown as new () => WebAudioContextLike,
    });

    expect(engine.isEnabled()).toBe(false);
    expect(engine.getStatus().audible).toBe(false);
    expect(ctorSpy).not.toHaveBeenCalled();

    // Cues remain silent no-ops while muted
    expect(engine.playOrderBell('pos-confirm')).toBe(false);
    expect(engine.playCupClink()).toBe(false);
    expect(engine.playSteamBurst(0.8)).toBe(false);
    expect(ctorSpy).not.toHaveBeenCalled();
  });

  it('2. falls back safely with zero errors when Web Audio API is unavailable or throws', () => {
    const missingEngine = new RoasteryAudioFoleyEngine({ audioContextCtor: null });
    expect(missingEngine.getStatus().supported).toBe(false);
    expect(missingEngine.setEnabled(true).enabled).toBe(false);
    expect(missingEngine.playOrderBell('kds-bump')).toBe(false);
    expect(missingEngine.playCupClink()).toBe(false);
    expect(missingEngine.playSteamBurst()).toBe(false);
    expect(() => missingEngine.dispose()).not.toThrow();

    const throwingCtor = function ThrowingAudioContext() {
      throw new Error('NotAllowedError');
    } as unknown as new () => WebAudioContextLike;
    const blockedEngine = new RoasteryAudioFoleyEngine({ audioContextCtor: throwingCtor });
    expect(blockedEngine.setEnabled(true).enabled).toBe(false);
    expect(blockedEngine.getStatus().supported).toBe(false);
    expect(() => blockedEngine.dispose()).not.toThrow();
  });

  it('3. computes deterministic cafe mix peaking steam hiss in Espresso Pull and roaster warmth in Morning Roast', () => {
    const roastMix = computeRoasteryFoleyMix({
      phase: 'morning-roast',
      steamIntensity: 0.5,
      rushActive: false,
    });
    const espressoMix = computeRoasteryFoleyMix({
      phase: 'espresso-pull',
      steamIntensity: 0.9,
      rushActive: true,
    });
    const serviceMix = computeRoasteryFoleyMix({
      phase: 'table-service',
      steamIntensity: 0.4,
      rushActive: false,
    });

    expect(espressoMix.steamGain).toBeGreaterThan(roastMix.steamGain);
    expect(espressoMix.steamCutoffHz).toBeGreaterThan(serviceMix.steamCutoffHz);
    expect(roastMix.roasterHumGain).toBeGreaterThan(serviceMix.roasterHumGain);
    expect(espressoMix.steamGain).toBeLessThanOrEqual(0.1);
  });

  it('4. synthesizes espresso steam hiss, POS confirmation bell, and cup clink when enabled, then auto-silences on lifecycle pause', () => {
    const { MockAudioContext, ctx, createdOscillators, createdBuffers } = createMockAudioContext();
    const engine = new RoasteryAudioFoleyEngine({ audioContextCtor: MockAudioContext });

    const onStatus = engine.toggle();
    expect(onStatus.enabled).toBe(true);
    expect(onStatus.audible).toBe(true);
    expect(onStatus.lastCue).toBe('pos-confirm');
    expect(createdBuffers.length).toBeGreaterThanOrEqual(1);
    expect(createdOscillators.length).toBeGreaterThanOrEqual(2);

    engine.updateAtmosphere({ phase: 'espresso-pull', steamIntensity: 0.85, rushActive: false });
    expect(engine.playSteamBurst(0.8)).toBe(true);
    expect(engine.playOrderBell('kds-bump')).toBe(true);
    expect(engine.playCupClink()).toBe(true);
    expect(engine.getStatus().lastCue).toBe('cup-clink');

    // Auto-silence on document.hidden / tvt:pause-bg-webgl / Docs drawer open
    const pausedStatus = engine.setLifecyclePaused(true);
    expect(pausedStatus.enabled).toBe(true);
    expect(pausedStatus.lifecyclePaused).toBe(true);
    expect(pausedStatus.audible).toBe(false);
    expect(ctx.suspend).toHaveBeenCalled();
    expect(engine.playOrderBell('nfc-tap')).toBe(false);

    // Resumes smoothly once unpaused
    const resumedStatus = engine.setLifecyclePaused(false);
    expect(resumedStatus.audible).toBe(true);
    expect(ctx.resume).toHaveBeenCalled();
    expect(engine.playOrderBell('nfc-tap')).toBe(true);

    // Clean disposal closes AudioContext and stops active nodes
    engine.dispose();
    expect(engine.getStatus().disposed).toBe(true);
    expect(engine.getStatus().enabled).toBe(false);
    expect(ctx.close).toHaveBeenCalledTimes(1);
  });
});
