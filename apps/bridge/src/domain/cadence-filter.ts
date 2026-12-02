export interface CadenceReading {
  rpm: number;
  powerW: number | null;
  /** True when a sample arrived within the stale window. */
  fresh: boolean;
}

export interface CadenceFilterOptions {
  /** Without a sample for this long the rider is treated as stopped. */
  staleMs: number;
  /** Weight of a new sample in the moving average, 0..1. */
  smoothing: number;
  /** Below this the smoothed value snaps to zero instead of creeping down. */
  floorRpm: number;
}

const DEFAULTS: CadenceFilterOptions = { staleMs: 3000, smoothing: 0.4, floorRpm: 5 };
const MAX_RPM = 250;

/**
 * Smooths the raw cadence and drops it to zero when the sensor goes quiet:
 * cadence sensors stop sending when the crank stops, and a dropped Bluetooth
 * link looks the same.
 */
export class CadenceFilter {
  private readonly options: CadenceFilterOptions;
  private rpm = 0;
  private powerW: number | null = null;
  private lastAtMs: number | null = null;

  constructor(options: Partial<CadenceFilterOptions> = {}) {
    this.options = { ...DEFAULTS, ...options };
  }

  push(rawRpm: number, powerW: number | null, atMs: number): void {
    const rpm = Number.isFinite(rawRpm) ? Math.min(Math.max(rawRpm, 0), MAX_RPM) : 0;
    const smoothed = this.isStale(atMs) ? rpm : this.rpm + this.options.smoothing * (rpm - this.rpm);
    this.rpm = smoothed < this.options.floorRpm ? 0 : smoothed;
    this.powerW = powerW !== null && Number.isFinite(powerW) ? powerW : null;
    this.lastAtMs = atMs;
  }

  read(nowMs: number): CadenceReading {
    if (this.isStale(nowMs)) return { rpm: 0, powerW: null, fresh: false };
    return { rpm: this.rpm, powerW: this.powerW, fresh: true };
  }

  private isStale(nowMs: number): boolean {
    return this.lastAtMs === null || nowMs - this.lastAtMs > this.options.staleMs;
  }
}
