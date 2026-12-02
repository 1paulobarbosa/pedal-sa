import { spawn } from 'node:child_process';
import path from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';

/** Presses and releases one key in the focused window, and reports the toggle hotkey. */
export interface KeyAgent {
  readonly available: boolean;
  press(down: boolean): void;
  onToggle(cb: () => void): void;
  close(): void;
}

const AGENT_SCRIPT = path.join(path.dirname(fileURLToPath(import.meta.url)), 'keypress-agent.ps1');

/**
 * Windows: a long-lived PowerShell process that calls SendInput with scan
 * codes (GTA San Andreas reads the keyboard through DirectInput, which ignores
 * virtual-key events) and watches the toggle hotkey.
 */
export function startPowerShellAgent(scanCode: number, toggleVk: number): KeyAgent {
  const child = spawn(
    'powershell.exe',
    [
      '-NoProfile',
      '-NonInteractive',
      '-ExecutionPolicy',
      'Bypass',
      '-File',
      AGENT_SCRIPT,
      '-ScanCode',
      String(scanCode),
      '-ToggleVk',
      String(toggleVk),
    ],
    { stdio: ['pipe', 'pipe', 'inherit'], windowsHide: true },
  );
  let alive = true;
  const toggles: Array<() => void> = [];
  child.on('exit', () => {
    alive = false;
  });
  createInterface({ input: child.stdout }).on('line', (line) => {
    if (line.trim() === 'toggle') toggles.forEach((cb) => cb());
  });
  return {
    get available() {
      return alive;
    },
    press(down) {
      if (alive) child.stdin.write(down ? 'down\n' : 'up\n');
    },
    onToggle(cb) {
      toggles.push(cb);
    },
    close() {
      if (!alive) return;
      child.stdin.end('up\nquit\n');
    },
  };
}

/** Anywhere else: log the presses, so the keyboard output can be tried on a Mac. */
export function startDryRunAgent(log: (line: string) => void): KeyAgent {
  return {
    available: false,
    press(down) {
      log(`[teclado simulado] tecla ${down ? 'apertada' : 'solta'}`);
    },
    onToggle() {},
    close() {},
  };
}
