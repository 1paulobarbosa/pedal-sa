import { CadenceFilter } from './domain/cadence-filter.ts';
import { encodePacket } from './domain/packet.ts';
import { RideStats, type RideSnapshot } from './domain/ride-stats.ts';
import { cadenceToKmh, type Drivetrain } from './domain/speed.ts';

export type SourceKind = 'browser' | 'ant' | 'sim';
export type OutputKind = 'plugin' | 'keys' | 'both';
export type LinkState = 'ok' | 'waiting' | 'error';

export interface SourceStatus {
  state: LinkState;
  message: string;
}

/** Sends the telemetry datagram to the plugin. */
export interface PacketSink {
  send(bytes: Uint8Array): void;
}

/** Drives the accelerate key from the cadence. */
export interface KeySink {
  readonly available: boolean;
  readonly armed: boolean;
  setArmed(armed: boolean): void;
  update(rpm: number, stepMs: number): void;
}

export interface BridgeState {
  source: SourceKind;
  output: OutputKind;
  sourceStatus: SourceStatus;
  rpm: number;
  powerW: number | null;
  kmh: number;
  fresh: boolean;
  ride: RideSnapshot;
  drivetrain: Drivetrain;
  plugin: { enabled: boolean; packetsSent: number; target: string };
  keys: { enabled: boolean; available: boolean; armed: boolean };
}

export interface BridgeOptions {
  source: SourceKind;
  output: OutputKind;
  drivetrain: Drivetrain;
  pluginTarget: string;
  packets?: PacketSink;
  keys?: KeySink;
  now?: () => number;
}

/**
 * The loop between the sensor and the game: takes cadence samples, turns them
 * into a speed and, on every tick, feeds the plugin and the keyboard.
 */
export class Bridge {
  private readonly options: BridgeOptions;
  private readonly filter = new CadenceFilter();
  private readonly stats = new RideStats();
  private readonly now: () => number;
  private sourceStatus: SourceStatus = { state: 'waiting', message: 'Aguardando o sensor' };
  private lastTickMs: number | null = null;
  private seq = 0;
  private current = { rpm: 0, powerW: null as number | null, kmh: 0, fresh: false };

  constructor(options: BridgeOptions) {
    this.options = options;
    this.now = options.now ?? (() => performance.now());
  }

  /** A cadence sample from the active source. */
  ingest(rpm: number, powerW: number | null = null): void {
    this.filter.push(rpm, powerW, this.now());
  }

  setSourceStatus(status: SourceStatus): void {
    this.sourceStatus = status;
  }

  setKeysArmed(armed: boolean): void {
    this.options.keys?.setArmed(armed);
  }

  resetRide(): void {
    this.stats.reset();
  }

  tick(): BridgeState {
    const now = this.now();
    const stepMs = this.lastTickMs === null ? 0 : now - this.lastTickMs;
    this.lastTickMs = now;

    const reading = this.filter.read(now);
    const kmh = cadenceToKmh(reading.rpm, this.options.drivetrain);
    this.current = { rpm: reading.rpm, powerW: reading.powerW, kmh, fresh: reading.fresh };
    this.stats.update(stepMs, kmh, reading.rpm);

    if (this.options.packets) {
      this.seq = (this.seq + 1) >>> 0;
      this.options.packets.send(
        encodePacket({
          seq: this.seq,
          rpm: reading.rpm,
          targetKmh: kmh,
          powerW: reading.powerW,
          sensorFresh: reading.fresh,
        }),
      );
    }
    this.options.keys?.update(reading.rpm, stepMs);
    return this.state();
  }

  state(): BridgeState {
    const keys = this.options.keys;
    return {
      source: this.options.source,
      output: this.options.output,
      sourceStatus: this.sourceStatus,
      ...this.current,
      ride: this.stats.snapshot(),
      drivetrain: this.options.drivetrain,
      plugin: {
        enabled: this.options.packets !== undefined,
        packetsSent: this.seq,
        target: this.options.pluginTarget,
      },
      keys: {
        enabled: keys !== undefined,
        available: keys?.available ?? false,
        armed: keys?.armed ?? false,
      },
    };
  }
}
