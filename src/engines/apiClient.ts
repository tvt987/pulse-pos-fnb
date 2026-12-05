/**
 * Zero-Error Full-Stack API Client (LIVE API | DETERMINISTIC TWIN).
 * Strictly enforces Wave 11 CSP hygiene: NEVER fires blind fetch('http://localhost:...')
 * on static GitHub Pages or local dist previews (0 failed requests, 0 CSP errors).
 * Automatically uses same-origin '/api/v1/*' ONLY when explicitly mounted behind
 * Docker Compose Nginx reverse proxy (?api=live or window.__PULSE_LIVE_API__ === true).
 */

import {
  evaluateDarcyEspresso,
  evaluateExactErlangC,
  evaluateNewsvendorPastryPar,
  type DarcyEspressoInput,
  type DarcyEspressoResult,
  type ExactErlangCInput,
  type ExactErlangCResult,
  type NewsvendorPastryInput,
  type NewsvendorPastryResult,
} from './roasteryPhysicsEngine';

export type ApiTransportMode = 'live' | 'deterministic-twin';

export interface RoasteryPhysicsBundleResponse {
  readonly mode: ApiTransportMode;
  readonly erlangC: ExactErlangCResult;
  readonly darcy: DarcyEspressoResult;
  readonly newsvendor: NewsvendorPastryResult;
}

declare global {
  interface Window {
    __PULSE_LIVE_API__?: boolean;
  }
}

export function resolveApiTransportMode(): ApiTransportMode {
  if (typeof window === 'undefined') {
    return 'deterministic-twin';
  }
  try {
    const params = new URLSearchParams(window.location.search);
    if (params.get('api') === 'live' || window.__PULSE_LIVE_API__ === true) {
      return 'live';
    }
  } catch {
    // Fallback cleanly to deterministic twin
  }
  return 'deterministic-twin';
}

export async function executeRoasteryPhysics(
  erlangInput: ExactErlangCInput,
  darcyInput: DarcyEspressoInput,
  newsvendorInput: NewsvendorPastryInput,
): Promise<RoasteryPhysicsBundleResponse> {
  const mode = resolveApiTransportMode();

  if (mode === 'live') {
    try {
      const resp = await fetch('/api/v1/operations/roastery-physics', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          erlangC: erlangInput,
          darcy: darcyInput,
          newsvendor: newsvendorInput,
        }),
      });
      if (resp.ok) {
        const data = (await resp.json()) as {
          erlangC: ExactErlangCResult;
          darcy: DarcyEspressoResult;
          newsvendor: NewsvendorPastryResult;
        };
        return {
          mode: 'live',
          erlangC: data.erlangC,
          darcy: data.darcy,
          newsvendor: data.newsvendor,
        };
      }
    } catch {
      // Graceful fallback to deterministic twin without throwing unhandled errors
    }
  }

  return {
    mode: 'deterministic-twin',
    erlangC: evaluateExactErlangC(erlangInput),
    darcy: evaluateDarcyEspresso(darcyInput),
    newsvendor: evaluateNewsvendorPastryPar(newsvendorInput),
  };
}
