export type RoasteryActivityPhaseId =
  | 'morning-roast'
  | 'espresso-pull'
  | 'nfc-rush'
  | 'table-service';

export interface RoasteryActivityPhaseMeta {
  readonly id: RoasteryActivityPhaseId;
  readonly index: number;
  readonly labelEn: string;
  readonly labelVi: string;
  readonly captionEn: string;
  readonly captionVi: string;
  readonly accentHex: string;
  readonly durationSec: number;
}

export const ROASTERY_ACTIVITY_PHASES: readonly RoasteryActivityPhaseMeta[] = [
  {
    id: 'morning-roast',
    index: 0,
    labelEn: 'Morning Roast',
    labelVi: 'Rang Mẻ Sáng',
    captionEn: 'Amber drum glow · barista preps portafilter',
    captionVi: 'Lồng rang rực hổ phách · barista nén cà phê',
    accentHex: '#d97706',
    durationSec: 9.5,
  },
  {
    id: 'espresso-pull',
    index: 1,
    labelEn: 'Espresso Pull',
    labelVi: 'Chiết Xuất & Latte',
    captionEn: '9-bar pull & steaming latte art at the bar',
    captionVi: 'Chiết xuất 9 bar & rót latte art bốc khói',
    accentHex: '#c85a32',
    durationSec: 9.5,
  },
  {
    id: 'nfc-rush',
    index: 2,
    labelEn: 'NFC Rush',
    labelVi: 'Thanh Toán NFC',
    captionEn: 'Guest taps NFC card · emerald POS & receipt',
    captionVi: 'Chạm thẻ NFC · vòng xanh xác nhận & in bill',
    accentHex: '#10b981',
    durationSec: 9.5,
  },
  {
    id: 'table-service',
    index: 3,
    labelEn: 'Table Service',
    labelVi: 'Phục Vụ Tận Bàn',
    captionEn: 'Server glides espresso tray to sunlit oak table',
    captionVi: 'Phục vụ bưng khay espresso ra bàn gỗ sồi',
    accentHex: '#d4a66a',
    durationSec: 10.5,
  },
] as const;

export const DEFAULT_ROASTERY_ACTIVITY_PHASE: RoasteryActivityPhaseId = 'morning-roast';
export const MAX_DIRECTOR_DT_SEC = 0.05;

export interface RoasteryDirectorState {
  readonly activePhase: RoasteryActivityPhaseId;
  readonly autoCycle: boolean;
  readonly phaseElapsedSec: number;
  readonly cycleCount: number;
}

export interface ActorPoseXZ {
  readonly x: number;
  readonly z: number;
  readonly yaw: number;
}

export interface RoasteryChoreographySnapshot {
  readonly phase: RoasteryActivityPhaseId;
  readonly phaseNormalized: number;
  readonly roasterDrumGlow: number;
  readonly roasterDrumSpeedScale: number;
  readonly baristaX: number;
  readonly baristaYaw: number;
  readonly baristaPortafilterPull: number;
  readonly baristaLattePour: number;
  readonly baristaSteamBoost: number;
  readonly baristaGreetNod: number;
  readonly counterGuestPose: ActorPoseXZ;
  readonly counterGuestWalkSpeed: number;
  readonly nfcTapReach: number;
  readonly nfcConfirmPulse: number;
  readonly receiptPrintProgress: number;
  readonly pickupPassPulse: number;
  readonly serverPose: ActorPoseXZ;
  readonly serverWalkSpeed: number;
  readonly serverTrayServeTilt: number;
  readonly seatedGuestLaptopType: number;
  readonly seatedGuestCupRaise: number;
}

const PHASE_BY_ID: Record<RoasteryActivityPhaseId, RoasteryActivityPhaseMeta> = {
  'morning-roast': ROASTERY_ACTIVITY_PHASES[0],
  'espresso-pull': ROASTERY_ACTIVITY_PHASES[1],
  'nfc-rush': ROASTERY_ACTIVITY_PHASES[2],
  'table-service': ROASTERY_ACTIVITY_PHASES[3],
};

function clamp(v: number, min: number, max: number): number {
  if (!Number.isFinite(v)) return min;
  return v < min ? min : v > max ? max : v;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  if (edge1 <= edge0) return x >= edge1 ? 1 : 0;
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * clamp(t, 0, 1);
}

function lerpAngle(a: number, b: number, t: number): number {
  let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * clamp(t, 0, 1);
}

export function getRoasteryPhaseMeta(phaseId: RoasteryActivityPhaseId): RoasteryActivityPhaseMeta {
  return PHASE_BY_ID[phaseId] ?? ROASTERY_ACTIVITY_PHASES[0];
}

export function getNextRoasteryPhase(phaseId: RoasteryActivityPhaseId): RoasteryActivityPhaseId {
  const current = getRoasteryPhaseMeta(phaseId);
  const nextIndex = (current.index + 1) % ROASTERY_ACTIVITY_PHASES.length;
  return ROASTERY_ACTIVITY_PHASES[nextIndex].id;
}

export function createRoasteryDirectorState(
  initialPhase: RoasteryActivityPhaseId = DEFAULT_ROASTERY_ACTIVITY_PHASE,
  autoCycle = true,
): RoasteryDirectorState {
  const safePhase = PHASE_BY_ID[initialPhase] ? initialPhase : DEFAULT_ROASTERY_ACTIVITY_PHASE;
  return {
    activePhase: safePhase,
    autoCycle,
    phaseElapsedSec: 0,
    cycleCount: 0,
  };
}

export function selectRoasteryActivityPhase(
  state: RoasteryDirectorState,
  phaseId: RoasteryActivityPhaseId,
): RoasteryDirectorState {
  const safePhase = PHASE_BY_ID[phaseId] ? phaseId : state.activePhase;
  return {
    ...state,
    activePhase: safePhase,
    autoCycle: false,
    phaseElapsedSec: 0,
  };
}

export function toggleRoasteryAutoCycle(state: RoasteryDirectorState): RoasteryDirectorState {
  return {
    ...state,
    autoCycle: !state.autoCycle,
  };
}

export function stepRoasteryDirector(
  state: RoasteryDirectorState,
  rawDtSec: number,
): RoasteryDirectorState {
  const dt = clamp(rawDtSec, 0, MAX_DIRECTOR_DT_SEC);
  if (dt <= 0) return state;

  const meta = getRoasteryPhaseMeta(state.activePhase);
  const nextElapsed = state.phaseElapsedSec + dt;

  if (state.autoCycle && nextElapsed >= meta.durationSec) {
    const nextPhase = getNextRoasteryPhase(state.activePhase);
    const wrappedCycle = nextPhase === ROASTERY_ACTIVITY_PHASES[0].id;
    return {
      activePhase: nextPhase,
      autoCycle: true,
      phaseElapsedSec: nextElapsed - meta.durationSec,
      cycleCount: wrappedCycle ? state.cycleCount + 1 : state.cycleCount,
    };
  }

  return {
    ...state,
    phaseElapsedSec: nextElapsed,
  };
}

/**
 * Samples a clear, collision-free floor server path between the Espresso Bar Pickup Pass
 * (x=1.74, z=-1.78), the T05/T06 aisle (x=1.52, z=-0.95), the sunlit Oak Hall promenade
 * (x=2.04, z=0.32 — keeping the Head Specialty Barista 100% unobstructed in hero framing!),
 * and the Sunlit Oak Table T08 service point (x=tableX+1.14, z=tableZ-0.11).
 */
function sampleServerPath(
  uRaw: number,
  tableX: number,
  tableZ: number,
): { x: number; z: number; yaw: number; walkSpeed: number } {
  const u = clamp(uRaw, 0, 1);

  const p0x = 1.74;
  const p0z = -1.78;
  const p1x = 1.52;
  const p1z = -0.95;
  const p2x = 2.04;
  const p2z = 0.32;
  const p3x = clamp(tableX + 1.14, 1.42, 2.15);
  const p3z = clamp(tableZ - 0.11, 0.75, 2.35);

  let x: number;
  let z: number;
  let dx: number;
  let dz: number;

  if (u <= 0.28) {
    const segT = smoothstep(0, 0.28, u);
    x = lerp(p0x, p1x, segT);
    z = lerp(p0z, p1z, segT);
    dx = p1x - p0x;
    dz = p1z - p0z;
  } else if (u <= 0.65) {
    const segT = smoothstep(0.28, 0.65, u);
    x = lerp(p1x, p2x, segT);
    z = lerp(p1z, p2z, segT);
    dx = p2x - p1x;
    dz = p2z - p1z;
  } else {
    const segT = smoothstep(0.65, 1.0, u);
    x = lerp(p2x, p3x, segT);
    z = lerp(p2z, p3z, segT);
    dx = p3x - p2x;
    dz = p3z - p2z;
  }

  const moveYaw = Math.atan2(dx, dz);
  const barYaw = -0.18;
  const serveYaw = -Math.PI * 0.54;

  let yaw = moveYaw;
  if (u < 0.08) {
    yaw = lerpAngle(barYaw, moveYaw, u / 0.08);
  } else if (u > 0.84) {
    yaw = lerpAngle(moveYaw, serveYaw, (u - 0.84) / 0.16);
  }

  const movingEnvelope = smoothstep(0.02, 0.1, u) * (1 - smoothstep(0.88, 0.98, u));
  return { x, z, yaw, walkSpeed: movingEnvelope };
}

/**
 * Pure deterministic evaluator producing bounded actor poses & emissive signals
 * for all 4 Living World phases. Zero allocations beyond the returned snapshot.
 */
export function evaluateRoasteryChoreography(
  state: RoasteryDirectorState,
  globalElapsedSec: number,
  rushActive = false,
  targetTableXZ: { readonly x: number; readonly z: number } = { x: 0.45, z: 1.55 },
): RoasteryChoreographySnapshot {
  const meta = getRoasteryPhaseMeta(state.activePhase);
  const t = Number.isFinite(globalElapsedSec) ? Math.max(0, globalElapsedSec) : 0;
  const phaseElapsed = Math.max(0, state.phaseElapsedSec);
  const phaseNorm = clamp((phaseElapsed % meta.durationSec) / meta.durationSec, 0, 1);
  const rushBoost = rushActive ? 0.16 : 0;

  let roasterDrumGlow = 0.46 + 0.08 * Math.sin(t * 2.2) + rushBoost;
  let roasterDrumSpeedScale = 0.9 + (rushActive ? 0.45 : 0);

  // Head Specialty Barista stands in the unobstructed marble show window (x=0.72..0.98)
  let baristaX = 0.84 + Math.sin(t * 0.9) * 0.05;
  let baristaYaw = 0.08 + Math.sin(t * 0.7) * 0.1;
  let baristaPortafilterPull = 0.25 + 0.12 * Math.sin(t * 2.0);
  let baristaLattePour = 0.22 + 0.1 * Math.sin(t * 1.5);
  let baristaSteamBoost = 0.16 + rushBoost * 0.6;
  let baristaGreetNod = 0.15 + 0.1 * Math.sin(t * 1.6);

  // Counter Guest positioned right at the front-right POS NFC corner (face 3/4 visible to Hero camera!)
  let guestX = 3.22;
  let guestZ = -2.20;
  let guestYaw = -0.92;
  let guestWalkSpeed = 0;
  let nfcTapReach = 0.08;
  let nfcConfirmPulse = 0.08;
  let receiptPrintProgress = 0.08;
  let pickupPassPulse = 0.35 + 0.15 * Math.sin(t * 2.8);

  // Floor Server smoothly moving along the open aisle between Bar Pass and Table T08
  let serverPathU = 0.18 + 0.12 * (0.5 + 0.5 * Math.sin(t * 0.55));
  let serverTrayServeTilt = 0.08;

  // Two Seated Guests at Sunlit Oak Table T08
  let seatedGuestLaptopType = 0.65 + 0.2 * Math.sin(t * 3.1);
  let seatedGuestCupRaise = 0.24 + 0.12 * Math.sin(t * 1.1);

  switch (state.activePhase) {
    case 'morning-roast': {
      // Roaster drum radiates warm amber convection glow; barista preps portafilter; guest walks up
      roasterDrumGlow = clamp(0.84 + 0.16 * Math.sin(t * 4.2), 0.72, 1.0);
      roasterDrumSpeedScale = 1.68 + (rushActive ? 0.25 : 0);

      baristaX = 0.76 + Math.sin(t * 1.4) * 0.06;
      baristaYaw = -0.18 + Math.sin(t * 1.1) * 0.12;
      baristaPortafilterPull = clamp(0.68 + 0.28 * Math.sin(t * 2.6), 0.35, 1.0);
      baristaLattePour = 0.18 + 0.1 * Math.sin(t * 1.4);
      baristaSteamBoost = 0.28 + 0.12 * Math.sin(t * 2.2) + rushBoost * 0.5;
      baristaGreetNod = clamp(0.45 + 0.35 * Math.sin(t * 1.8), 0.1, 0.9);

      // Guest arrives gracefully from entry lounge toward POS counter
      const arriveT = smoothstep(0.0, 0.55, phaseNorm);
      guestX = lerp(3.86, 3.24, arriveT);
      guestZ = lerp(-1.55, -2.20, arriveT);
      guestYaw = lerpAngle(-0.55, -0.96, arriveT);
      guestWalkSpeed = smoothstep(0.02, 0.15, phaseNorm) * (1 - smoothstep(0.42, 0.58, phaseNorm));
      nfcTapReach = 0.08;
      nfcConfirmPulse = 0.12;
      receiptPrintProgress = 0.06;
      pickupPassPulse = 0.32 + 0.18 * Math.sin(t * 2.4);

      serverPathU = 0.58 + 0.08 * (0.5 + 0.5 * Math.sin(t * 0.8));
      serverTrayServeTilt = 0.06;
      seatedGuestLaptopType = 0.78 + 0.18 * Math.sin(t * 3.8);
      seatedGuestCupRaise = 0.22 + 0.12 * Math.sin(t * 1.2);
      break;
    }

    case 'espresso-pull': {
      // Head Barista pulls rich 9-bar shot & pours steaming tulip latte art with fragrant rising plumes!
      roasterDrumGlow = 0.58 + 0.12 * Math.sin(t * 2.8) + rushBoost * 0.5;
      roasterDrumSpeedScale = 1.08 + (rushActive ? 0.3 : 0);

      baristaX = 0.86 + Math.sin(t * 1.6) * 0.04;
      baristaYaw = 0.06 + Math.sin(t * 1.4) * 0.08;
      baristaPortafilterPull = clamp(0.78 + 0.22 * Math.sin(t * 3.1), 0.55, 1.0);
      baristaLattePour = clamp(0.82 + 0.18 * Math.sin(t * 2.4 + 0.4), 0.62, 1.0);
      baristaSteamBoost = clamp(0.48 + 0.09 * Math.sin(t * 3.6) + rushBoost * 0.3, 0.4, 0.58);
      baristaGreetNod = 0.25 + 0.15 * Math.sin(t * 2.1);

      guestX = 3.22;
      guestZ = -2.20;
      guestYaw = -0.82 + Math.sin(t * 1.1) * 0.08;
      guestWalkSpeed = 0;
      nfcTapReach = 0.2 + 0.08 * Math.sin(t * 1.8);
      nfcConfirmPulse = 0.18;
      receiptPrintProgress = 0.1;
      pickupPassPulse = clamp(0.78 + 0.22 * Math.sin(t * 4.5), 0.58, 1.0);

      // Server glides smoothly along the open oak hall aisle, keeping Head Barista 100% unobstructed!
      serverPathU = 0.66 + 0.08 * (0.5 + 0.5 * Math.sin(t * 1.0));
      serverTrayServeTilt = 0.12;
      seatedGuestLaptopType = 0.68 + 0.2 * Math.sin(t * 3.4);
      seatedGuestCupRaise = 0.35 + 0.16 * Math.sin(t * 1.5);
      break;
    }

    case 'nfc-rush': {
      // Counter guest taps contactless card onto POS NFC reader; emerald ring flashes & thermal receipt prints!
      roasterDrumGlow = 0.5 + 0.1 * Math.sin(t * 2.5) + rushBoost * 0.6;
      roasterDrumSpeedScale = 1.02 + (rushActive ? 0.35 : 0);

      baristaX = 0.94 + Math.sin(t * 1.2) * 0.04;
      baristaYaw = 0.42 + Math.sin(t * 1.5) * 0.1;
      baristaPortafilterPull = 0.35 + 0.15 * Math.sin(t * 2.1);
      baristaLattePour = 0.32 + 0.14 * Math.sin(t * 1.8);
      baristaSteamBoost = 0.24 + 0.08 * Math.sin(t * 2.4) + rushBoost * 0.4;
      baristaGreetNod = clamp(0.68 + 0.28 * Math.sin(t * 3.2), 0.4, 1.0);

      guestX = 3.16;
      guestZ = -2.25;
      guestYaw = -1.04 + Math.sin(t * 1.6) * 0.05;
      guestWalkSpeed = 0;

      // Repeating crisp tap -> emerald confirm -> receipt print wave so it's ALWAYS visually vivid!
      const tapWave = 0.5 + 0.5 * Math.sin(t * 2.6 - 0.6);
      nfcTapReach = clamp(0.58 + 0.42 * tapWave, 0.45, 1.0);
      nfcConfirmPulse = clamp(0.65 + 0.35 * Math.sin(t * 5.2), 0.45, 1.0);
      receiptPrintProgress = clamp(0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * 1.8 - 0.8)), 0.25, 1.0);
      pickupPassPulse = clamp(0.62 + 0.28 * Math.sin(t * 4.0), 0.35, 0.95);

      serverPathU = 0.54 + 0.1 * (0.5 + 0.5 * Math.sin(t * 0.9));
      serverTrayServeTilt = 0.08;
      seatedGuestLaptopType = 0.74 + 0.18 * Math.sin(t * 3.6);
      seatedGuestCupRaise = 0.28 + 0.14 * Math.sin(t * 1.3);
      break;
    }

    case 'table-service': {
      // Server glides smoothly along the oak hall aisle to T08 & serves steaming lattes; guests raise cups!
      roasterDrumGlow = 0.52 + 0.1 * Math.sin(t * 2.2) + rushBoost * 0.5;
      roasterDrumSpeedScale = 0.95 + (rushActive ? 0.35 : 0);

      baristaX = 0.86 + Math.sin(t * 1.1) * 0.05;
      baristaYaw = 0.14 + Math.sin(t * 0.9) * 0.1;
      baristaPortafilterPull = 0.32 + 0.15 * Math.sin(t * 1.9);
      baristaLattePour = 0.46 + 0.22 * Math.sin(t * 1.8);
      baristaSteamBoost = 0.3 + 0.1 * Math.sin(t * 2.5) + rushBoost * 0.4;
      baristaGreetNod = 0.38 + 0.2 * Math.sin(t * 1.7);

      guestX = 3.34;
      guestZ = -2.14;
      guestYaw = -0.68 + Math.sin(t * 1.0) * 0.08;
      guestWalkSpeed = 0;
      nfcTapReach = 0.14;
      nfcConfirmPulse = 0.22;
      receiptPrintProgress = 0.85;
      pickupPassPulse = clamp(0.68 + 0.26 * Math.sin(t * 3.6), 0.4, 0.95);

      // Smooth forward glide to T08, hold to present tray, then gentle return ready for next loop
      if (phaseNorm < 0.46) {
        serverPathU = smoothstep(0.0, 0.46, phaseNorm);
        serverTrayServeTilt = 0.12;
      } else if (phaseNorm < 0.82) {
        serverPathU = 1.0;
        const holdU = (phaseNorm - 0.46) / 0.36;
        serverTrayServeTilt = clamp(0.45 + 0.55 * Math.sin(holdU * Math.PI), 0.35, 1.0);
      } else {
        serverPathU = 1.0 - smoothstep(0.82, 1.0, phaseNorm) * 0.65;
        serverTrayServeTilt = 0.15;
      }

      seatedGuestLaptopType = 0.42 + 0.15 * Math.sin(t * 2.4);
      seatedGuestCupRaise = clamp(
        0.58 + 0.42 * smoothstep(0.32, 0.65, phaseNorm) * (0.75 + 0.25 * Math.sin(t * 2.5)),
        0.45,
        1.0,
      );
      break;
    }
  }

  const serverSample = sampleServerPath(serverPathU, targetTableXZ.x, targetTableXZ.z);

  return {
    phase: state.activePhase,
    phaseNormalized: phaseNorm,
    roasterDrumGlow: clamp(roasterDrumGlow, 0, 1),
    roasterDrumSpeedScale: clamp(roasterDrumSpeedScale, 0.5, 2.2),
    baristaX,
    baristaYaw,
    baristaPortafilterPull: clamp(baristaPortafilterPull, 0, 1),
    baristaLattePour: clamp(baristaLattePour, 0, 1),
    baristaSteamBoost: clamp(baristaSteamBoost, 0, 0.6),
    baristaGreetNod: clamp(baristaGreetNod, 0, 1),
    counterGuestPose: { x: guestX, z: guestZ, yaw: guestYaw },
    counterGuestWalkSpeed: clamp(guestWalkSpeed, 0, 1),
    nfcTapReach: clamp(nfcTapReach, 0, 1),
    nfcConfirmPulse: clamp(nfcConfirmPulse, 0, 1),
    receiptPrintProgress: clamp(receiptPrintProgress, 0, 1),
    pickupPassPulse: clamp(pickupPassPulse, 0, 1),
    serverPose: { x: serverSample.x, z: serverSample.z, yaw: serverSample.yaw },
    serverWalkSpeed: clamp(serverSample.walkSpeed, 0, 1),
    serverTrayServeTilt: clamp(serverTrayServeTilt, 0, 1),
    seatedGuestLaptopType: clamp(seatedGuestLaptopType, 0, 1),
    seatedGuestCupRaise: clamp(seatedGuestCupRaise, 0, 1),
  };
}
