import type { KeySink } from '../bridge.ts';
import { DEFAULT_PEDAL_KEY, isKeyDown, planPedalKey, type PedalKeyOptions } from '../domain/pedal-key.ts';
import type { KeyAgent } from './key-agent.ts';

/**
 * Turns the cadence into accelerate-key presses. Starts disarmed: the key only
 * moves after the rider arms it (dashboard button or hotkey), so CJ does not
 * walk off while the rider is still in a menu.
 */
export class KeyboardOutput implements KeySink {
  private readonly agent: KeyAgent;
  private readonly options: PedalKeyOptions;
  private isArmed = false;
  private keyDown = false;
  private phaseMs = 0;

  constructor(agent: KeyAgent, options: PedalKeyOptions = DEFAULT_PEDAL_KEY) {
    this.agent = agent;
    this.options = options;
    agent.onToggle(() => this.setArmed(!this.isArmed));
  }

  get available(): boolean {
    return this.agent.available;
  }

  get armed(): boolean {
    return this.isArmed;
  }

  setArmed(armed: boolean): void {
    this.isArmed = armed;
    if (!armed) this.apply(false);
  }

  update(rpm: number, stepMs: number): void {
    if (!this.isArmed) return;
    const plan = planPedalKey(rpm, this.options);
    this.phaseMs = plan.kind === 'tap' ? (this.phaseMs + stepMs) % plan.periodMs : 0;
    this.apply(isKeyDown(plan, this.phaseMs));
  }

  close(): void {
    this.apply(false);
    this.agent.close();
  }

  private apply(down: boolean): void {
    if (down === this.keyDown) return;
    this.keyDown = down;
    this.agent.press(down);
  }
}
