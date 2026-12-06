import { describe, expect, it } from 'vitest';
import {
  DEFAULT_ROASTERY_ACTIVITY_PHASE,
  MAX_DIRECTOR_DT_SEC,
  ROASTERY_ACTIVITY_PHASES,
  createRoasteryDirectorState,
  evaluateRoasteryChoreography,
  getNextRoasteryPhase,
  getRoasteryPhaseMeta,
  selectRoasteryActivityPhase,
  stepRoasteryDirector,
  toggleRoasteryAutoCycle,
} from '../roasteryActivityDirector';

const EMOJI_OR_DINGBAT_REGEX = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;

describe('roasteryActivityDirector (Wave 18 Living World Choreography)', () => {
  it('1. defines exactly 4 bilingual specialty roastery phases with zero UI emojis', () => {
    expect(ROASTERY_ACTIVITY_PHASES).toHaveLength(4);
    expect(ROASTERY_ACTIVITY_PHASES.map((p) => p.id)).toEqual([
      'morning-roast',
      'espresso-pull',
      'nfc-rush',
      'table-service',
    ]);
    expect(ROASTERY_ACTIVITY_PHASES.map((p) => p.labelEn)).toEqual([
      'Morning Roast',
      'Espresso Pull',
      'NFC Rush',
      'Table Service',
    ]);
    expect(ROASTERY_ACTIVITY_PHASES.map((p) => p.labelVi)).toEqual([
      'Rang Mẻ Sáng',
      'Chiết Xuất & Latte',
      'Thanh Toán NFC',
      'Phục Vụ Tận Bàn',
    ]);

    for (const p of ROASTERY_ACTIVITY_PHASES) {
      expect(EMOJI_OR_DINGBAT_REGEX.test(p.labelEn)).toBe(false);
      expect(EMOJI_OR_DINGBAT_REGEX.test(p.labelVi)).toBe(false);
      expect(EMOJI_OR_DINGBAT_REGEX.test(p.captionEn)).toBe(false);
      expect(EMOJI_OR_DINGBAT_REGEX.test(p.captionVi)).toBe(false);
      expect(p.durationSec).toBeGreaterThan(5);
    }
  });

  it('2. creates default director state on Morning Roast with Auto-Cycle enabled', () => {
    const s = createRoasteryDirectorState();
    expect(s.activePhase).toBe(DEFAULT_ROASTERY_ACTIVITY_PHASE);
    expect(s.autoCycle).toBe(true);
    expect(s.phaseElapsedSec).toBe(0);
    expect(s.cycleCount).toBe(0);
  });

  it('3. locks manual selection and resets phase elapsed timer on phase click', () => {
    let s = createRoasteryDirectorState('morning-roast', true);
    s = stepRoasteryDirector(s, 0.05);
    expect(s.phaseElapsedSec).toBeCloseTo(0.05, 5);

    const picked = selectRoasteryActivityPhase(s, 'espresso-pull');
    expect(picked.activePhase).toBe('espresso-pull');
    expect(picked.autoCycle).toBe(false);
    expect(picked.phaseElapsedSec).toBe(0);

    const toggled = toggleRoasteryAutoCycle(picked);
    expect(toggled.autoCycle).toBe(true);
  });

  it('4. clamps dt strictly to MAX_DIRECTOR_DT_SEC (0.05s) and rejects invalid dt values', () => {
    const s0 = createRoasteryDirectorState('morning-roast', true);
    const sHuge = stepRoasteryDirector(s0, 12.0);
    expect(sHuge.phaseElapsedSec).toBeCloseTo(MAX_DIRECTOR_DT_SEC, 6);

    const sNeg = stepRoasteryDirector(s0, -5);
    expect(sNeg).toEqual(s0);

    const sNan = stepRoasteryDirector(s0, Number.NaN);
    expect(sNan).toEqual(s0);
  });

  it('5. cycles cleanly through all 4 phases and increments cycleCount on full wraparound', () => {
    expect(getNextRoasteryPhase('morning-roast')).toBe('espresso-pull');
    expect(getNextRoasteryPhase('espresso-pull')).toBe('nfc-rush');
    expect(getNextRoasteryPhase('nfc-rush')).toBe('table-service');
    expect(getNextRoasteryPhase('table-service')).toBe('morning-roast');

    let s = createRoasteryDirectorState('morning-roast', true);
    const seen = new Set<string>([s.activePhase]);

    // Step 0.05s ticks across ~42s total (exceeds sum of 4 phase durations: 39s)
    for (let i = 0; i < 840; i++) {
      s = stepRoasteryDirector(s, 0.05);
      seen.add(s.activePhase);
    }

    expect(seen.size).toBe(4);
    expect(s.cycleCount).toBeGreaterThanOrEqual(1);
  });

  it('6. stays on manually selected phase indefinitely when Auto-Cycle is disabled', () => {
    let s = selectRoasteryActivityPhase(createRoasteryDirectorState(), 'nfc-rush');
    for (let i = 0; i < 400; i++) {
      s = stepRoasteryDirector(s, 0.05);
    }
    expect(s.activePhase).toBe('nfc-rush');
    expect(s.autoCycle).toBe(false);
    expect(s.phaseElapsedSec).toBeCloseTo(20.0, 2);
  });

  it('7. maximizes copper roaster drum glow and rotation speed in Morning Roast', () => {
    const morning = evaluateRoasteryChoreography(
      createRoasteryDirectorState('morning-roast', false),
      1.0,
      false,
    );
    const nfc = evaluateRoasteryChoreography(
      createRoasteryDirectorState('nfc-rush', false),
      1.0,
      false,
    );

    expect(morning.roasterDrumGlow).toBeGreaterThan(nfc.roasterDrumGlow);
    expect(morning.roasterDrumSpeedScale).toBeGreaterThan(1.5);
    expect(morning.baristaPortafilterPull).toBeGreaterThan(0.5);
  });

  it('8. surges barista latte art pour and volumetric steam boost in Espresso Pull', () => {
    const espresso = evaluateRoasteryChoreography(
      createRoasteryDirectorState('espresso-pull', false),
      1.2,
      false,
    );
    const morning = evaluateRoasteryChoreography(
      createRoasteryDirectorState('morning-roast', false),
      1.2,
      false,
    );

    expect(espresso.baristaLattePour).toBeGreaterThan(0.65);
    expect(espresso.baristaSteamBoost).toBeGreaterThan(morning.baristaSteamBoost);
    expect(espresso.pickupPassPulse).toBeGreaterThan(0.5);
  });

  it('9. drives NFC card tap reach, emerald confirmation glow, and receipt printing in NFC Rush', () => {
    const nfc = evaluateRoasteryChoreography(
      createRoasteryDirectorState('nfc-rush', false),
      2.4,
      false,
    );
    const morning = evaluateRoasteryChoreography(
      createRoasteryDirectorState('morning-roast', false),
      2.4,
      false,
    );

    expect(nfc.nfcTapReach).toBeGreaterThan(0.5);
    expect(nfc.nfcConfirmPulse).toBeGreaterThan(morning.nfcConfirmPulse + 0.3);
    expect(nfc.receiptPrintProgress).toBeGreaterThan(0.25);
  });

  it('10. guides floor server cleanly through open aisle to sunlit oak table T08 and raises guest latte cup in Table Service', () => {
    const meta = getRoasteryPhaseMeta('table-service');
    const startState = {
      activePhase: 'table-service' as const,
      autoCycle: false,
      phaseElapsedSec: 0.2,
      cycleCount: 0,
    };
    const serveState = {
      activePhase: 'table-service' as const,
      autoCycle: false,
      phaseElapsedSec: meta.durationSec * 0.62,
      cycleCount: 0,
    };

    const atStart = evaluateRoasteryChoreography(startState, 1.0, false, { x: 0.45, z: 1.55 });
    const atTable = evaluateRoasteryChoreography(serveState, 6.5, false, { x: 0.45, z: 1.55 });

    // Server starts near bar pass (z ~ -2.0) and arrives cleanly beside oak table T08 (z ~ 1.43, x ~ 1.57)
    expect(atStart.serverPose.z).toBeLessThan(-1.5);
    expect(atTable.serverPose.z).toBeGreaterThan(1.1);
    expect(atTable.serverPose.x).toBeGreaterThan(1.3);
    expect(atTable.serverPose.x).toBeLessThan(2.2);
    expect(atTable.serverTrayServeTilt).toBeGreaterThan(0.5);
    expect(atTable.seatedGuestCupRaise).toBeGreaterThan(0.55);
  });
});
