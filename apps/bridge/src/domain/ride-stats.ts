export interface RideSnapshot {
  distanceKm: number;
  movingSeconds: number;
  avgRpm: number;
  maxKmh: number;
}

/** A gap longer than this is a pause (laptop asleep, process stalled), not riding. */
const MAX_STEP_MS = 2000;

/** Distance, moving time and averages of the current ride. */
export class RideStats {
  private distanceM = 0;
  private movingMs = 0;
  private rpmTimesMs = 0;
  private maxKmh = 0;

  update(stepMs: number, kmh: number, rpm: number): void {
    if (!(stepMs > 0) || stepMs > MAX_STEP_MS) return;
    if (rpm <= 0 && kmh <= 0) return;
    this.distanceM += (kmh / 3.6) * (stepMs / 1000);
    this.movingMs += stepMs;
    this.rpmTimesMs += rpm * stepMs;
    this.maxKmh = Math.max(this.maxKmh, kmh);
  }

  snapshot(): RideSnapshot {
    return {
      distanceKm: this.distanceM / 1000,
      movingSeconds: this.movingMs / 1000,
      avgRpm: this.movingMs > 0 ? this.rpmTimesMs / this.movingMs : 0,
      maxKmh: this.maxKmh,
    };
  }

  reset(): void {
    this.distanceM = 0;
    this.movingMs = 0;
    this.rpmTimesMs = 0;
    this.maxKmh = 0;
  }
}
