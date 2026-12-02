/**
 * Keyboard fallback: how the accelerate key should move for a cadence.
 * On a bicycle in GTA San Andreas, holding accelerate pedals at a cruise and
 * tapping it pedals harder, so a high cadence becomes taps that get faster.
 */
export interface PedalKeyOptions {
  /** Below this the key is released. */
  minRpm: number;
  /** From this cadence on the key is tapped instead of held. */
  sprintRpm: number;
  /** Cadence at which taps reach their fastest rate. */
  maxRpm: number;
  /** Time the key stays down in each tap. */
  tapDownMs: number;
  /** Tap period at `sprintRpm` (slowest taps). */
  slowTapPeriodMs: number;
  /** Tap period at `maxRpm` and above (fastest taps). */
  fastTapPeriodMs: number;
}

export const DEFAULT_PEDAL_KEY: PedalKeyOptions = {
  minRpm: 15,
  sprintRpm: 80,
  maxRpm: 120,
  tapDownMs: 60,
  slowTapPeriodMs: 400,
  fastTapPeriodMs: 140,
};

export type PedalKeyPlan =
  { kind: 'release' } | { kind: 'hold' } | { kind: 'tap'; periodMs: number; downMs: number };

export function planPedalKey(rpm: number, options: PedalKeyOptions = DEFAULT_PEDAL_KEY): PedalKeyPlan {
  if (!(rpm >= options.minRpm)) return { kind: 'release' };
  if (rpm < options.sprintRpm) return { kind: 'hold' };
  const t = Math.min(1, (rpm - options.sprintRpm) / (options.maxRpm - options.sprintRpm));
  const periodMs = options.slowTapPeriodMs + t * (options.fastTapPeriodMs - options.slowTapPeriodMs);
  return { kind: 'tap', periodMs, downMs: Math.min(options.tapDownMs, periodMs / 2) };
}

/** Whether the key is down `phaseMs` into the plan's cycle. */
export function isKeyDown(plan: PedalKeyPlan, phaseMs: number): boolean {
  switch (plan.kind) {
    case 'release':
      return false;
    case 'hold':
      return true;
    case 'tap':
      return phaseMs % plan.periodMs < plan.downMs;
  }
}
