import type { RoasteryActivityPhaseId } from './roasteryActivityDirector';

export type RoasteryBellCue = 'pos-confirm' | 'kds-bump' | 'nfc-tap';

export interface RoasteryFoleyMixInput {
  readonly phase: RoasteryActivityPhaseId;
  readonly steamIntensity: number;
  readonly rushActive: boolean;
}

export interface RoasteryFoleyMix {
  readonly steamGain: number;
  readonly steamCutoffHz: number;
  readonly roasterHumGain: number;
  readonly roasterHumFreqHz: number;
}

export interface RoasteryFoleyStatus {
  readonly enabled: boolean;
  readonly lifecyclePaused: boolean;
  readonly audible: boolean;
  readonly supported: boolean;
  readonly disposed: boolean;
  readonly lastCue: RoasteryBellCue | 'cup-clink' | 'steam-burst' | null;
}

export interface WebAudioContextLike {
  readonly state?: string;
  readonly currentTime: number;
  readonly sampleRate: number;
  readonly destination: AudioNode;
  createGain(): GainNode;
  createBiquadFilter(): BiquadFilterNode;
  createOscillator(): OscillatorNode;
  createBuffer(channels: number, length: number, sampleRate: number): AudioBuffer;
  createBufferSource(): AudioBufferSourceNode;
  resume?: () => Promise<void> | void;
  suspend?: () => Promise<void> | void;
  close?: () => Promise<void> | void;
}

export type AudioContextCtor = new () => WebAudioContextLike;

export interface RoasteryAudioFoleyOptions {
  readonly audioContextCtor?: AudioContextCtor | null;
  readonly maxMasterGain?: number;
}

function clamp(v: number, min: number, max: number): number {
  if (!Number.isFinite(v)) return min;
  return v < min ? min : v > max ? max : v;
}

function resolveDefaultAudioContextCtor(): AudioContextCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    AudioContext?: AudioContextCtor;
    webkitAudioContext?: AudioContextCtor;
  };
  return w.AudioContext ?? w.webkitAudioContext ?? null;
}

/**
 * Pure deterministic synthesizer mix mapping active Living World phase & steam load
 * to warm cafe espresso steam hiss + subtle Probat copper drum ambient warmth.
 */
export function computeRoasteryFoleyMix(input: RoasteryFoleyMixInput): RoasteryFoleyMix {
  const steam = clamp(input.steamIntensity, 0, 1);
  const rush = input.rushActive ? 1 : 0;

  let phaseSteamBias = 0.032;
  let phaseCutoffBias = 1950;
  let phaseRoasterGain = 0.015;
  let phaseRoasterFreq = 74;

  switch (input.phase) {
    case 'morning-roast':
      phaseSteamBias = 0.028;
      phaseCutoffBias = 1800;
      phaseRoasterGain = 0.026;
      phaseRoasterFreq = 79;
      break;
    case 'espresso-pull':
      phaseSteamBias = 0.056;
      phaseCutoffBias = 2550;
      phaseRoasterGain = 0.016;
      phaseRoasterFreq = 75;
      break;
    case 'nfc-rush':
      phaseSteamBias = 0.038;
      phaseCutoffBias = 2200;
      phaseRoasterGain = 0.014;
      phaseRoasterFreq = 74;
      break;
    case 'table-service':
      phaseSteamBias = 0.026;
      phaseCutoffBias = 1750;
      phaseRoasterGain = 0.012;
      phaseRoasterFreq = 72;
      break;
  }

  return {
    steamGain: clamp(phaseSteamBias + steam * 0.03 + rush * 0.012, 0.015, 0.1),
    steamCutoffHz: clamp(phaseCutoffBias + steam * 580 + rush * 260, 1400, 3600),
    roasterHumGain: clamp(phaseRoasterGain + rush * 0.005, 0.008, 0.04),
    roasterHumFreqHz: clamp(phaseRoasterFreq + rush * 3.5, 68, 88),
  };
}

/**
 * Opt-in Procedural Web Audio Specialty Coffee Roastery Foley Engine.
 * - Strictly muted by default (zero AudioContext created until user clicks Sound: ON)
 * - Synthesizes warm cafe espresso steam hiss + Probat roaster hum + ceramic cup / POS bell cues
 * - Auto-silences cleanly on tvt:pause-bg-webgl, document.hidden, Docs modal open, and unmount
 * - Safe no-op fallback whenever Web Audio API is unavailable
 */
export class RoasteryAudioFoleyEngine {
  private readonly ctor: AudioContextCtor | null;
  private readonly maxMasterGain: number;

  private ctx: WebAudioContextLike | null = null;
  private masterGain: GainNode | null = null;
  private steamGainNode: GainNode | null = null;
  private steamFilterNode: BiquadFilterNode | null = null;
  private roasterGainNode: GainNode | null = null;
  private roasterOscNode: OscillatorNode | null = null;
  private steamSourceNode: AudioBufferSourceNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private enabled = false;
  private lifecyclePaused = false;
  private supported: boolean;
  private disposed = false;
  private lastCue: RoasteryFoleyStatus['lastCue'] = null;
  private currentMix: RoasteryFoleyMix = computeRoasteryFoleyMix({
    phase: 'morning-roast',
    steamIntensity: 0.55,
    rushActive: false,
  });

  public constructor(options: RoasteryAudioFoleyOptions = {}) {
    this.ctor =
      options.audioContextCtor !== undefined
        ? options.audioContextCtor
        : resolveDefaultAudioContextCtor();
    this.maxMasterGain = clamp(options.maxMasterGain ?? 0.65, 0.05, 1.0);
    this.supported = typeof this.ctor === 'function';
  }

  public getStatus(): RoasteryFoleyStatus {
    return {
      enabled: this.enabled,
      lifecyclePaused: this.lifecyclePaused,
      audible: this.enabled && !this.lifecyclePaused && !this.disposed && this.supported,
      supported: this.supported,
      disposed: this.disposed,
      lastCue: this.lastCue,
    };
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public setEnabled(nextEnabled: boolean): RoasteryFoleyStatus {
    if (this.disposed) return this.getStatus();
    if (!nextEnabled) {
      this.enabled = false;
      this.syncOutputGain(true);
      return this.getStatus();
    }

    if (!this.ensureGraphInitialized()) {
      this.enabled = false;
      return this.getStatus();
    }

    this.enabled = true;
    this.syncOutputGain(false);
    if (!this.lifecyclePaused) {
      this.playOrderBell('pos-confirm');
    }
    return this.getStatus();
  }

  public toggle(): RoasteryFoleyStatus {
    return this.setEnabled(!this.enabled);
  }

  public setLifecyclePaused(paused: boolean): RoasteryFoleyStatus {
    if (this.disposed) return this.getStatus();
    if (this.lifecyclePaused === paused) return this.getStatus();
    this.lifecyclePaused = paused;
    this.syncOutputGain(paused);
    return this.getStatus();
  }

  public updateAtmosphere(input: RoasteryFoleyMixInput): void {
    this.currentMix = computeRoasteryFoleyMix(input);
    if (this.disposed || !this.ctx || !this.enabled || this.lifecyclePaused) return;
    const now = this.ctx.currentTime;
    try {
      this.steamGainNode?.gain.setTargetAtTime(this.currentMix.steamGain, now, 0.22);
      this.steamFilterNode?.frequency.setTargetAtTime(this.currentMix.steamCutoffHz, now, 0.25);
      this.roasterGainNode?.gain.setTargetAtTime(this.currentMix.roasterHumGain, now, 0.3);
      this.roasterOscNode?.frequency.setTargetAtTime(this.currentMix.roasterHumFreqHz, now, 0.35);
    } catch {
      // Defensive guard for minimal mock audio graphs
    }
  }

  /**
   * Plays a subtle warm brass POS confirmation bell or KDS pass service chime.
   */
  public playOrderBell(cue: RoasteryBellCue = 'pos-confirm'): boolean {
    if (this.disposed || !this.enabled || this.lifecyclePaused || !this.ctx || !this.masterGain) {
      return false;
    }
    this.lastCue = cue;
    try {
      const now = this.ctx.currentTime;
      const notes =
        cue === 'kds-bump'
          ? [
              { freq: 1318.5, delay: 0, gain: 0.065, decay: 0.32 },
              { freq: 1975.5, delay: 0.045, gain: 0.042, decay: 0.36 },
            ]
          : cue === 'nfc-tap'
            ? [
                { freq: 987.8, delay: 0, gain: 0.055, decay: 0.16 },
                { freq: 1480.0, delay: 0.075, gain: 0.062, decay: 0.28 },
              ]
            : [
                { freq: 1046.5, delay: 0, gain: 0.062, decay: 0.38 },
                { freq: 1568.0, delay: 0.012, gain: 0.032, decay: 0.42 },
                { freq: 2637.0, delay: 0.018, gain: 0.014, decay: 0.24 },
              ];

      for (const note of notes) {
        const osc = this.ctx.createOscillator();
        const env = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(note.freq, now + note.delay);
        env.gain.setValueAtTime(0.0001, now + note.delay);
        env.gain.exponentialRampToValueAtTime(note.gain, now + note.delay + 0.012);
        env.gain.exponentialRampToValueAtTime(0.0001, now + note.delay + note.decay);

        osc.connect(env);
        env.connect(this.masterGain);
        osc.start(now + note.delay);
        osc.stop(now + note.delay + note.decay + 0.02);
        osc.onended = () => {
          try {
            osc.disconnect();
            env.disconnect();
          } catch {
            // ignore disconnect race
          }
        };
      }
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Synthesizes a delicate porcelain espresso cup-on-saucer clink.
   */
  public playCupClink(): boolean {
    if (this.disposed || !this.enabled || this.lifecyclePaused || !this.ctx || !this.masterGain) {
      return false;
    }
    this.lastCue = 'cup-clink';
    try {
      const now = this.ctx.currentTime;
      const partials = [
        { freq: 2340, gain: 0.038, decay: 0.11 },
        { freq: 3560, gain: 0.022, decay: 0.085 },
      ];
      for (const p of partials) {
        const osc = this.ctx.createOscillator();
        const env = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(p.freq, now);
        env.gain.setValueAtTime(0.0001, now);
        env.gain.exponentialRampToValueAtTime(p.gain, now + 0.005);
        env.gain.exponentialRampToValueAtTime(0.0001, now + p.decay);
        osc.connect(env);
        env.connect(this.masterGain);
        osc.start(now);
        osc.stop(now + p.decay + 0.015);
        osc.onended = () => {
          try {
            osc.disconnect();
            env.disconnect();
          } catch {
            // ignore
          }
        };
      }
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Synthesizes a brief warm espresso steam wand hiss burst.
   */
  public playSteamBurst(intensity = 0.7): boolean {
    if (
      this.disposed ||
      !this.enabled ||
      this.lifecyclePaused ||
      !this.ctx ||
      !this.masterGain ||
      !this.noiseBuffer
    ) {
      return false;
    }
    this.lastCue = 'steam-burst';
    try {
      const now = this.ctx.currentTime;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(2800, now);
      filter.frequency.exponentialRampToValueAtTime(1750, now + 0.42);
      filter.Q.setValueAtTime(1.2, now);

      const env = this.ctx.createGain();
      const peak = clamp(0.035 + intensity * 0.045, 0.02, 0.085);
      env.gain.setValueAtTime(0.0001, now);
      env.gain.exponentialRampToValueAtTime(peak, now + 0.05);
      env.gain.exponentialRampToValueAtTime(0.0001, now + 0.44);

      src.connect(filter);
      filter.connect(env);
      env.connect(this.masterGain);
      src.start(now, 0, 0.46);
      src.onended = () => {
        try {
          src.disconnect();
          filter.disconnect();
          env.disconnect();
        } catch {
          // ignore
        }
      };
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Connects browser visibilitychange + tvt:pause-bg-webgl (Docs/modal open) auto-silencing.
   * Returns a clean detach callback for React useEffect cleanup.
   */
  public attachLifecycleGuards(): () => void {
    if (typeof window === 'undefined' || typeof document === 'undefined') {
      return () => undefined;
    }

    let hiddenPaused = document.hidden;
    let externalPaused = false;

    const applyCombined = (): void => {
      this.setLifecyclePaused(hiddenPaused || externalPaused);
    };

    const onVisibility = (): void => {
      hiddenPaused = document.hidden;
      applyCombined();
    };

    const onExternalPause = (ev: Event): void => {
      const detail = (ev as CustomEvent<boolean | { paused?: boolean }>).detail;
      externalPaused =
        typeof detail === 'boolean'
          ? detail
          : typeof detail === 'object' && detail !== null && typeof detail.paused === 'boolean'
            ? detail.paused
            : Boolean(detail);
      applyCombined();
    };

    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('tvt:pause-bg-webgl', onExternalPause as EventListener);
    applyCombined();

    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('tvt:pause-bg-webgl', onExternalPause as EventListener);
    };
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.enabled = false;
    try {
      this.steamSourceNode?.stop();
      this.steamSourceNode?.disconnect();
    } catch {
      // ignore stop race
    }
    try {
      this.roasterOscNode?.stop();
      this.roasterOscNode?.disconnect();
    } catch {
      // ignore stop race
    }
    try {
      this.steamFilterNode?.disconnect();
      this.steamGainNode?.disconnect();
      this.roasterGainNode?.disconnect();
      this.masterGain?.disconnect();
    } catch {
      // ignore disconnect race
    }
    if (this.ctx?.close) {
      try {
        const res = this.ctx.close();
        if (res && typeof (res as Promise<void>).catch === 'function') {
          void (res as Promise<void>).catch(() => undefined);
        }
      } catch {
        // ignore close failure
      }
    }
    this.steamSourceNode = null;
    this.roasterOscNode = null;
    this.steamFilterNode = null;
    this.steamGainNode = null;
    this.roasterGainNode = null;
    this.masterGain = null;
    this.noiseBuffer = null;
    this.ctx = null;
  }

  private ensureGraphInitialized(): boolean {
    if (this.ctx) return true;
    if (!this.ctor) {
      this.supported = false;
      return false;
    }

    try {
      const ctx = new this.ctor();
      const master = ctx.createGain();
      master.gain.setValueAtTime(0, ctx.currentTime);
      master.connect(ctx.destination);

      // Build seamless 2-second warm pink-tilted noise buffer for espresso steam hiss
      const sampleRate = Math.max(8000, ctx.sampleRate || 44100);
      const bufferLen = Math.floor(sampleRate * 2.0);
      const buffer = ctx.createBuffer(1, bufferLen, sampleRate);
      const data = buffer.getChannelData(0);
      let b0 = 0;
      let b1 = 0;
      let b2 = 0;
      let seed = 1337;
      for (let i = 0; i < bufferLen; i++) {
        // Deterministic LCG PRNG -> zero Math.random jitter & reproducible test behavior
        seed = (seed * 1664525 + 1013904223) >>> 0;
        const white = (seed / 0xffffffff) * 2 - 1;
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.95 * b2 + white * 0.048;
        data[i] = clamp((b0 + b1 + b2 + white * 0.14) * 0.72, -1, 1);
      }

      const steamSource = ctx.createBufferSource();
      steamSource.buffer = buffer;
      steamSource.loop = true;

      const steamFilter = ctx.createBiquadFilter();
      steamFilter.type = 'bandpass';
      steamFilter.frequency.setValueAtTime(this.currentMix.steamCutoffHz, ctx.currentTime);
      steamFilter.Q.setValueAtTime(1.05, ctx.currentTime);

      const steamGain = ctx.createGain();
      steamGain.gain.setValueAtTime(this.currentMix.steamGain, ctx.currentTime);

      steamSource.connect(steamFilter);
      steamFilter.connect(steamGain);
      steamGain.connect(master);
      steamSource.start(ctx.currentTime);

      // Subtle low-frequency Probat roaster drum resonance
      const roasterOsc = ctx.createOscillator();
      roasterOsc.type = 'triangle';
      roasterOsc.frequency.setValueAtTime(this.currentMix.roasterHumFreqHz, ctx.currentTime);

      const roasterFilter = ctx.createBiquadFilter();
      roasterFilter.type = 'lowpass';
      roasterFilter.frequency.setValueAtTime(145, ctx.currentTime);

      const roasterGain = ctx.createGain();
      roasterGain.gain.setValueAtTime(this.currentMix.roasterHumGain, ctx.currentTime);

      roasterOsc.connect(roasterFilter);
      roasterFilter.connect(roasterGain);
      roasterGain.connect(master);
      roasterOsc.start(ctx.currentTime);

      this.ctx = ctx;
      this.masterGain = master;
      this.noiseBuffer = buffer;
      this.steamSourceNode = steamSource;
      this.steamFilterNode = steamFilter;
      this.steamGainNode = steamGain;
      this.roasterOscNode = roasterOsc;
      this.roasterGainNode = roasterGain;
      this.supported = true;
      return true;
    } catch {
      this.supported = false;
      return false;
    }
  }

  private syncOutputGain(forceSilence: boolean): void {
    if (!this.ctx || !this.masterGain) return;
    const shouldPlay = this.enabled && !this.lifecyclePaused && !forceSilence && !this.disposed;
    const now = this.ctx.currentTime;
    try {
      this.masterGain.gain.setTargetAtTime(shouldPlay ? this.maxMasterGain : 0, now, 0.045);
      if (shouldPlay && this.ctx.resume) {
        const res = this.ctx.resume();
        if (res && typeof (res as Promise<void>).catch === 'function') {
          void (res as Promise<void>).catch(() => undefined);
        }
      } else if (!shouldPlay && this.ctx.suspend) {
        const res = this.ctx.suspend();
        if (res && typeof (res as Promise<void>).catch === 'function') {
          void (res as Promise<void>).catch(() => undefined);
        }
      }
    } catch {
      // ignore resume/suspend exceptions on strict browsers
    }
  }
}
