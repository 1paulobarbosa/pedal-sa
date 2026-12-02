/**
 * A scripted ride for testing without a sensor: a short stop, a warm-up, a
 * cruise that drifts around 85 rpm and a sprint every two minutes.
 */
export function simulatedRpm(elapsedMs: number): number {
  const s = elapsedMs / 1000;
  if (s < 3) return 0;
  if (s < 15) return 40 + ((s - 3) / 12) * 45;
  const inCycle = s % 120;
  if (inCycle >= 100 && inCycle < 112) return 110;
  return 85 + 8 * Math.sin((2 * Math.PI * s) / 30);
}
