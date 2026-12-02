/**
 * The virtual bike: a fixed gear and a wheel. A spin bike only knows cadence,
 * so the speed CJ rides at comes from this drivetrain.
 */
export interface Drivetrain {
  /** Chainring teeth / cog teeth. 44/16 = 2.75. */
  gearRatio: number;
  /** Wheel circumference in metres. 700x25c is about 2.105 m. */
  wheelCircumferenceM: number;
}

export const DEFAULT_DRIVETRAIN: Drivetrain = { gearRatio: 2.75, wheelCircumferenceM: 2.105 };

/** Cadence (rpm) to road speed (km/h): revolutions x ratio x circumference, per hour. */
export function cadenceToKmh(rpm: number, drivetrain: Drivetrain): number {
  if (!Number.isFinite(rpm) || rpm <= 0) return 0;
  return rpm * drivetrain.gearRatio * drivetrain.wheelCircumferenceM * 0.06;
}
