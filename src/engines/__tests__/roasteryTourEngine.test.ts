import { describe, expect, it } from 'vitest';
import {
  MAX_TOUR_DT_SEC,
  ROASTERY_TOUR_STOPS,
  ROASTERY_TOUR_TOTAL_DURATION_SEC,
  createRoasteryTourState,
  evaluateRoasteryTourCamera,
  evaluateRoasteryTourInto,
  stepRoasteryTour,
  stopRoasteryTour,
  toggleRoasteryTour,
  type MutableTourCameraTarget,
} from '../roasteryTourEngine';

const EMOJI_OR_DINGBAT_REGEX = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;

describe('roasteryTourEngine (Wave 19C Guided Cinematic Camera Tour)', () => {
  it('1. defines the exact 4 bilingual Roastery landmarks in sequence with zero UI emojis', () => {
    expect(ROASTERY_TOUR_STOPS.map((s) => s.id)).toEqual([
      'probat-roaster',
      'barista-pourover',
      'espresso-bar',
      'guest-table-service',
    ]);
    expect(ROASTERY_TOUR_STOPS.map((s) => s.labelEn)).toEqual([
      'Brass Probat Roaster',
      'Master Barista Pour-Over Counter',
      'Espresso Extraction Bar',
      'Guest Table Service',
    ]);
    expect(ROASTERY_TOUR_TOTAL_DURATION_SEC).toBeCloseTo(26, 4);

    for (const stop of ROASTERY_TOUR_STOPS) {
      expect(EMOJI_OR_DINGBAT_REGEX.test(stop.labelEn)).toBe(false);
      expect(EMOJI_OR_DINGBAT_REGEX.test(stop.labelVi)).toBe(false);
      expect(stop.durationSec).toBeGreaterThan(3);
      expect(stop.fov).toBeGreaterThanOrEqual(40);
      expect(stop.fov).toBeLessThanOrEqual(56);
    }
  });

  it('2. starts inactive by default, toggles cleanly, and steps through all 4 stops with clamped dt', () => {
    let state = createRoasteryTourState();
    expect(state.active).toBe(false);
    expect(stepRoasteryTour(state, 0.05)).toEqual(state);

    state = toggleRoasteryTour(state);
    expect(state.active).toBe(true);
    expect(state.stopIndex).toBe(0);

    // Clamp huge dt spikes strictly to MAX_TOUR_DT_SEC (0.05s)
    const spiked = stepRoasteryTour(state, 4.5);
    expect(spiked.elapsedSec).toBeCloseTo(MAX_TOUR_DT_SEC, 6);

    // Reject negative / NaN dt
    expect(stepRoasteryTour(spiked, -1)).toEqual(spiked);
    expect(stepRoasteryTour(spiked, Number.NaN)).toEqual(spiked);

    // Walk full loop in 0.05s ticks and verify all 4 stops are visited + loopCount increments
    const visited = new Set<number>([state.stopIndex]);
    for (let i = 0; i < 540; i++) {
      state = stepRoasteryTour(state, 0.05);
      visited.add(state.stopIndex);
    }
    expect(visited.size).toBe(4);
    expect(state.loopCount).toBeGreaterThanOrEqual(1);

    // Clean disengagement on manual orbit / camera preset
    const stopped = stopRoasteryTour(state);
    expect(stopped.active).toBe(false);
  });

  it('3. produces smooth C1 Catmull-Rom motion strictly inside enclosed roastery bounds without teleports', () => {
    const dt = 0.05;
    let prev = evaluateRoasteryTourCamera(0);

    for (let t = dt; t <= ROASTERY_TOUR_TOTAL_DURATION_SEC + dt; t += dt) {
      const cur = evaluateRoasteryTourCamera(t);

      // Finite & inside enclosed Italian-Saigon roastery hall interior bounds
      expect(Number.isFinite(cur.position.x)).toBe(true);
      expect(Number.isFinite(cur.position.y)).toBe(true);
      expect(Number.isFinite(cur.position.z)).toBe(true);
      expect(cur.position.x).toBeGreaterThanOrEqual(-5.6);
      expect(cur.position.x).toBeLessThanOrEqual(5.4);
      expect(cur.position.y).toBeGreaterThanOrEqual(1.55);
      expect(cur.position.y).toBeLessThanOrEqual(3.85);
      expect(cur.position.z).toBeGreaterThanOrEqual(-2.4);
      expect(cur.position.z).toBeLessThanOrEqual(8.8);

      // Smooth velocity continuity across every frame including wrap-around
      const stepDist = Math.hypot(
        cur.position.x - prev.position.x,
        cur.position.y - prev.position.y,
        cur.position.z - prev.position.z,
      );
      expect(stepDist).toBeLessThan(0.38);
      prev = cur;
    }
  });

  it('4. zero-allocation mutable writer matches pure evaluator identically', () => {
    const scratch: MutableTourCameraTarget = {
      stopIndex: 0,
      stopId: 'probat-roaster',
      linkedPhase: 'morning-roast',
      stopProgress: 0,
      totalProgress: 0,
      posX: 0,
      posY: 0,
      posZ: 0,
      targetX: 0,
      targetY: 0,
      targetZ: 0,
      fov: 46,
    };

    for (const sampleTime of [0, 4.2, 11.7, 18.4, 24.9]) {
      const pure = evaluateRoasteryTourCamera(sampleTime);
      evaluateRoasteryTourInto(sampleTime, scratch);
      expect(scratch.stopId).toBe(pure.stopId);
      expect(scratch.posX).toBeCloseTo(pure.position.x, 6);
      expect(scratch.posY).toBeCloseTo(pure.position.y, 6);
      expect(scratch.posZ).toBeCloseTo(pure.position.z, 6);
      expect(scratch.targetX).toBeCloseTo(pure.target.x, 6);
      expect(scratch.targetY).toBeCloseTo(pure.target.y, 6);
      expect(scratch.targetZ).toBeCloseTo(pure.target.z, 6);
      expect(scratch.fov).toBeCloseTo(pure.fov, 6);
    }
  });
});
