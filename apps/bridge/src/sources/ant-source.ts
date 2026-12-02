import { createRequire } from 'node:module';
import type { SensorSource, SourceListener } from './source.ts';

// The slice of incyclist-ant-plus this source uses. The library is an optional
// dependency: it needs a USB ANT+ stick and, on Windows, the WinUSB driver.
interface AntSensorState {
  Cadence?: number;
  CalculatedCadence?: number;
  Power?: number;
  CalculatedPower?: number;
}
interface AntChannel {
  on(event: 'data', cb: (profile: string, deviceId: number, state: AntSensorState) => void): void;
  attach(sensor: object): void;
  startScanner(): Promise<unknown>;
  stopScanner?(): Promise<unknown>;
}
interface AntDevice {
  open(): Promise<boolean>;
  close(): Promise<unknown>;
  getChannel(): AntChannel | null;
}
interface AntLib {
  CadenceSensor: new () => object;
  SpeedCadenceSensor: new () => object;
  BicyclePowerSensor: new () => object;
}
interface AntBindings {
  AntDevice: new (options: { startupTimeout: number }) => AntDevice;
}

const require = createRequire(import.meta.url);

/**
 * Follows one ANT+ cadence, speed/cadence or power sensor through a USB stick.
 * Locks onto `deviceId`, or onto the first sensor heard when none is given.
 * Retries while the stick is missing, so it can be plugged in later.
 */
export class AntSource implements SensorSource {
  private readonly listener: SourceListener;
  private readonly retryMs: number;
  private lockedDevice: number | null;
  private device: AntDevice | null = null;
  private channel: AntChannel | null = null;
  private timer: NodeJS.Timeout | null = null;
  private stopped = false;

  constructor(
    listener: SourceListener,
    { deviceId, retryMs = 8000 }: { deviceId?: number; retryMs?: number },
  ) {
    this.listener = listener;
    this.retryMs = retryMs;
    this.lockedDevice = deviceId ?? null;
  }

  async start(): Promise<void> {
    this.stopped = false;
    let lib: AntLib;
    let bindings: AntBindings;
    try {
      lib = require('incyclist-ant-plus') as AntLib;
      bindings = require('incyclist-ant-plus/lib/bindings') as AntBindings;
    } catch {
      this.listener.status({
        state: 'error',
        message: 'Biblioteca ANT+ não instalada: rode "pnpm install" de novo',
      });
      return;
    }
    await this.open(lib, bindings);
  }

  private async open(lib: AntLib, bindings: AntBindings): Promise<void> {
    if (this.stopped) return;
    try {
      const device = new bindings.AntDevice({ startupTimeout: 2000 });
      if (!(await device.open())) {
        this.retry(lib, bindings, 'Pendrive ANT+ não encontrado: conecte e aguarde');
        return;
      }
      const channel = device.getChannel();
      if (!channel) {
        await device.close();
        this.retry(lib, bindings, 'Pendrive ANT+ sem canal livre');
        return;
      }
      channel.on('data', (profile, deviceId, state) => this.onData(profile, deviceId, state));
      channel.attach(new lib.CadenceSensor());
      channel.attach(new lib.SpeedCadenceSensor());
      channel.attach(new lib.BicyclePowerSensor());
      channel.startScanner().catch((err: unknown) => {
        this.retry(lib, bindings, `Leitura ANT+ parou: ${err instanceof Error ? err.message : String(err)}`);
      });
      this.device = device;
      this.channel = channel;
      this.listener.status({
        state: 'waiting',
        message: 'Pendrive ANT+ conectado: pedale para acordar o sensor',
      });
    } catch (err) {
      this.retry(lib, bindings, `Falha no ANT+: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  private onData(profile: string, deviceId: number, state: AntSensorState): void {
    if (this.lockedDevice === null) this.lockedDevice = deviceId;
    if (deviceId !== this.lockedDevice) return;
    const isPower = profile === 'PWR';
    const rpm = isPower ? (state.Cadence ?? state.CalculatedCadence ?? 0) : (state.CalculatedCadence ?? 0);
    const power = isPower ? (state.Power ?? state.CalculatedPower ?? null) : null;
    this.listener.status({ state: 'ok', message: `Sensor ANT+ ${deviceId} (${profile})` });
    this.listener.sample(rpm, power);
  }

  private retry(lib: AntLib, bindings: AntBindings, message: string): void {
    this.listener.status({ state: 'waiting', message });
    if (this.stopped) return;
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => void this.open(lib, bindings), this.retryMs);
  }

  async stop(): Promise<void> {
    this.stopped = true;
    if (this.timer) clearTimeout(this.timer);
    await this.channel?.stopScanner?.().catch(() => undefined);
    await this.device?.close().catch(() => undefined);
  }
}
