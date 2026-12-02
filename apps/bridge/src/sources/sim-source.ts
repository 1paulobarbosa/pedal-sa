import { simulatedRpm } from '../domain/simulated-ride.ts';
import type { SensorSource, SourceListener } from './source.ts';

/** A fake sensor that rides the scripted profile, for testing without hardware. */
export class SimSource implements SensorSource {
  private readonly listener: SourceListener;
  private readonly intervalMs: number;
  private timer: NodeJS.Timeout | null = null;

  constructor(listener: SourceListener, intervalMs = 250) {
    this.listener = listener;
    this.intervalMs = intervalMs;
  }

  async start(): Promise<void> {
    const startedAt = performance.now();
    this.listener.status({ state: 'ok', message: 'Simulador: pedalada roteirizada' });
    this.timer = setInterval(() => {
      const rpm = simulatedRpm(performance.now() - startedAt);
      this.listener.sample(rpm, rpm > 0 ? Math.round(rpm * 2.2) : null);
    }, this.intervalMs);
  }

  async stop(): Promise<void> {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }
}
