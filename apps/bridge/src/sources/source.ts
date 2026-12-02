import type { SourceStatus } from '../bridge.ts';

/** What a sensor source reports to the bridge. */
export interface SourceListener {
  sample(rpm: number, powerW: number | null): void;
  status(status: SourceStatus): void;
}

export interface SensorSource {
  start(): Promise<void>;
  stop(): Promise<void>;
}
