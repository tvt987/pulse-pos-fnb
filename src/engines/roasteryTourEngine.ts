import type { Vec3 } from './roastery3dEngine';
import type { RoasteryActivityPhaseId } from './roasteryActivityDirector';

export type RoasteryTourStopId =
  | 'probat-roaster'
  | 'barista-pourover'
  | 'espresso-bar'
  | 'guest-table-service';

export interface RoasteryTourStop {
  readonly id: RoasteryTourStopId;
  readonly index: number;
  readonly labelEn: string;
  readonly labelVi: string;
  readonly linkedPhase: RoasteryActivityPhaseId;
  readonly position: Vec3;
  readonly target: Vec3;
  readonly fov: number;
  readonly durationSec: number;
  readonly drift: Vec3;
}

export interface RoasteryTourState {
  readonly active: boolean;
  readonly elapsedSec: number;
  readonly stopIndex: number;
  readonly loopCount: number;
}

export interface RoasteryTourCameraSample {
  readonly stopIndex: number;
  readonly stopId: RoasteryTourStopId;
  readonly linkedPhase: RoasteryActivityPhaseId;
  readonly stopProgress: number;
  readonly totalProgress: number;
  readonly position: Vec3;
  readonly target: Vec3;
  readonly fov: number;
}

export interface MutableTourCameraTarget {
  stopIndex: number;
  stopId: RoasteryTourStopId;
  linkedPhase: RoasteryActivityPhaseId;
  stopProgress: number;
  totalProgress: number;
  posX: number;
  posY: number;
  posZ: number;
  targetX: number;
  targetY: number;
  targetZ: number;
  fov: number;
}

export const MAX_TOUR_DT_SEC = 0.05;

/**
 * 4 curated Architectural Digest tour stops gliding smoothly inside the enclosed
 * Italian-Saigon Specialty Roastery Hall:
 * Brass Probat Roaster -> Master Barista Pour-Over Counter -> Espresso Extraction Bar -> Guest Table Service
 */
export const ROASTERY_TOUR_STOPS: readonly RoasteryTourStop[] = [
  {
    id: 'probat-roaster',
    index: 0,
    labelEn: 'Brass Probat Roaster',
    labelVi: 'Máy Rang Trống Đồng Probat',
    linkedPhase: 'morning-roast',
    position: { x: 2.35, y: 2.26, z: 1.75 },
    target: { x: 5.95, y: 1.35, z: -2.05 },
    fov: 44,
    durationSec: 6.5,
    drift: { x: 0.22, y: 0.07, z: -0.16 },
  },
  {
    id: 'barista-pourover',
    index: 1,
    labelEn: 'Master Barista Pour-Over Counter',
    labelVi: 'Quầy Rót Thủ Công Barista',
    linkedPhase: 'espresso-pull',
    position: { x: 2.08, y: 2.02, z: -0.58 },
    target: { x: 0.9, y: 1.4, z: -3.28 },
    fov: 46,
    durationSec: 6.5,
    drift: { x: -0.2, y: 0.06, z: 0.12 },
  },
  {
    id: 'espresso-bar',
    index: 2,
    labelEn: 'Espresso Extraction Bar',
    labelVi: 'Quầy Chiết Xuất 9-Bar',
    linkedPhase: 'nfc-rush',
    position: { x: -2.28, y: 2.16, z: -0.4 },
    target: { x: 0.12, y: 1.42, z: -3.15 },
    fov: 48,
    durationSec: 6.5,
    drift: { x: 0.24, y: 0.07, z: 0.14 },
  },
  {
    id: 'guest-table-service',
    index: 3,
    labelEn: 'Guest Table Service',
    labelVi: 'Phục Vụ Tận Bàn Gỗ Sồi',
    linkedPhase: 'table-service',
    position: { x: 3.35, y: 2.62, z: 5.15 },
    target: { x: 0.72, y: 1.15, z: 1.25 },
    fov: 48,
    durationSec: 6.5,
    drift: { x: -0.28, y: 0.08, z: -0.14 },
  },
] as const;

export const ROASTERY_TOUR_TOTAL_DURATION_SEC = ROASTERY_TOUR_STOPS.reduce(
  (sum, stop) => sum + stop.durationSec,
  0,
);

function clamp(v: number, min: number, max: number): number {
  if (!Number.isFinite(v)) return min;
  return v < min ? min : v > max ? max : v;
}

function smootherstep(tRaw: number): number {
  const t = clamp(tRaw, 0, 1);
  return t * t * t * (t * (t * 6 - 15) + 10);
}

/**
 * Uniform Catmull-Rom scalar interpolation with tension 0.5 for silky C1 spline motion.
 */
function catmullRom(p0: number, p1: number, p2: number, p3: number, t: number): number {
  const t2 = t * t;
  const t3 = t2 * t;
  return (
    0.5 *
    (2 * p1 +
      (-p0 + p2) * t +
      (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
      (-p0 + 3 * p1 - 3 * p2 + p3) * t3)
  );
}

export function createRoasteryTourState(active = false): RoasteryTourState {
  return {
    active,
    elapsedSec: 0,
    stopIndex: 0,
    loopCount: 0,
  };
}

export function toggleRoasteryTour(state: RoasteryTourState): RoasteryTourState {
  if (state.active) {
    return {
      ...state,
      active: false,
    };
  }
  return {
    active: true,
    elapsedSec: 0,
    stopIndex: 0,
    loopCount: state.loopCount,
  };
}

export function stopRoasteryTour(state: RoasteryTourState): RoasteryTourState {
  if (!state.active) return state;
  return {
    ...state,
    active: false,
  };
}

export function getRoasteryTourStop(index: number): RoasteryTourStop {
  const n = ROASTERY_TOUR_STOPS.length;
  const safe = ((Math.floor(Number.isFinite(index) ? index : 0) % n) + n) % n;
  return ROASTERY_TOUR_STOPS[safe];
}

export function stepRoasteryTour(state: RoasteryTourState, rawDtSec: number): RoasteryTourState {
  if (!state.active) return state;
  const dt = clamp(rawDtSec, 0, MAX_TOUR_DT_SEC);
  if (dt <= 0) return state;

  let nextElapsed = state.elapsedSec + dt;
  let nextLoops = state.loopCount;
  if (nextElapsed >= ROASTERY_TOUR_TOTAL_DURATION_SEC) {
    nextElapsed %= ROASTERY_TOUR_TOTAL_DURATION_SEC;
    nextLoops += 1;
  }

  let acc = 0;
  let nextStopIndex = 0;
  for (let i = 0; i < ROASTERY_TOUR_STOPS.length; i++) {
    const end = acc + ROASTERY_TOUR_STOPS[i].durationSec;
    if (nextElapsed < end || i === ROASTERY_TOUR_STOPS.length - 1) {
      nextStopIndex = i;
      break;
    }
    acc = end;
  }

  return {
    active: true,
    elapsedSec: nextElapsed,
    stopIndex: nextStopIndex,
    loopCount: nextLoops,
  };
}

/**
 * Zero-allocation evaluator writing smooth Catmull-Rom guided tour kinematics directly
 * into a pre-allocated target object inside the 60 FPS WebGL frame loop.
 * Each stop holds an atmospheric showcase drift for 62% of its segment, then glides
 * smoothly along a C1 Catmull-Rom curve over the remaining 38% to the next landmark.
 */
export function evaluateRoasteryTourInto(
  elapsedSecRaw: number,
  out: MutableTourCameraTarget,
): MutableTourCameraTarget {
  const total = ROASTERY_TOUR_TOTAL_DURATION_SEC;
  const safeElapsed = Number.isFinite(elapsedSecRaw)
    ? ((elapsedSecRaw % total) + total) % total
    : 0;

  const n = ROASTERY_TOUR_STOPS.length;
  let acc = 0;
  let idx = 0;
  let localSec = 0;

  for (let i = 0; i < n; i++) {
    const dur = ROASTERY_TOUR_STOPS[i].durationSec;
    if (safeElapsed < acc + dur || i === n - 1) {
      idx = i;
      localSec = safeElapsed - acc;
      break;
    }
    acc += dur;
  }

  const sPrev = ROASTERY_TOUR_STOPS[(idx - 1 + n) % n];
  const sCur = ROASTERY_TOUR_STOPS[idx];
  const sNext = ROASTERY_TOUR_STOPS[(idx + 1) % n];
  const sAfter = ROASTERY_TOUR_STOPS[(idx + 2) % n];

  const stopProgress = clamp(localSec / Math.max(0.1, sCur.durationSec), 0, 1);
  const dwellFrac = 0.5;

  let glideT = 0;
  let driftEnv = 0;
  if (stopProgress <= dwellFrac) {
    const dwellU = stopProgress / dwellFrac;
    // Gentle sine arch dwell that begins and ends smoothly at 0 velocity
    driftEnv = Math.sin(dwellU * Math.PI);
    glideT = 0;
  } else {
    glideT = smootherstep((stopProgress - dwellFrac) / (1 - dwellFrac));
    driftEnv = 0;
  }

  const basePosX = catmullRom(
    sPrev.position.x,
    sCur.position.x,
    sNext.position.x,
    sAfter.position.x,
    glideT,
  );
  const basePosY = catmullRom(
    sPrev.position.y,
    sCur.position.y,
    sNext.position.y,
    sAfter.position.y,
    glideT,
  );
  const basePosZ = catmullRom(
    sPrev.position.z,
    sCur.position.z,
    sNext.position.z,
    sAfter.position.z,
    glideT,
  );

  const tgtX = catmullRom(sPrev.target.x, sCur.target.x, sNext.target.x, sAfter.target.x, glideT);
  const tgtY = catmullRom(sPrev.target.y, sCur.target.y, sNext.target.y, sAfter.target.y, glideT);
  const tgtZ = catmullRom(sPrev.target.z, sCur.target.z, sNext.target.z, sAfter.target.z, glideT);

  out.stopIndex = idx;
  out.stopId = sCur.id;
  out.linkedPhase = sCur.linkedPhase;
  out.stopProgress = stopProgress;
  out.totalProgress = clamp(safeElapsed / total, 0, 1);
  out.posX = clamp(basePosX + sCur.drift.x * driftEnv, -5.6, 5.4);
  out.posY = clamp(basePosY + sCur.drift.y * driftEnv, 1.55, 3.85);
  out.posZ = clamp(basePosZ + sCur.drift.z * driftEnv, -2.4, 8.8);
  out.targetX = tgtX;
  out.targetY = tgtY;
  out.targetZ = tgtZ;
  out.fov = clamp(sCur.fov + (sNext.fov - sCur.fov) * glideT, 40, 56);

  return out;
}

export function evaluateRoasteryTourCamera(elapsedSec: number): RoasteryTourCameraSample {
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
  evaluateRoasteryTourInto(elapsedSec, scratch);
  return {
    stopIndex: scratch.stopIndex,
    stopId: scratch.stopId,
    linkedPhase: scratch.linkedPhase,
    stopProgress: scratch.stopProgress,
    totalProgress: scratch.totalProgress,
    position: { x: scratch.posX, y: scratch.posY, z: scratch.posZ },
    target: { x: scratch.targetX, y: scratch.targetY, z: scratch.targetZ },
    fov: scratch.fov,
  };
}
