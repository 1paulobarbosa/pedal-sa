import { parseArgs } from 'node:util';
import { z } from 'zod';

const port = z.coerce.number().int().min(1).max(65535);

const ConfigSchema = z.object({
  /** Where the cadence comes from. */
  source: z.enum(['browser', 'ant', 'sim']),
  /** How the game is driven: the ASI plugin over UDP, keyboard presses, or both. */
  output: z.enum(['plugin', 'keys', 'both']),
  httpPort: port,
  udpHost: z.string().min(1),
  udpPort: port,
  gearRatio: z.coerce.number().min(0.5).max(6),
  wheelCircumferenceM: z.coerce.number().min(1).max(3),
  /** Scan code of the accelerate key for the keyboard output. W = 0x11. */
  keyScanCode: z.coerce.number().int().min(1).max(0xff),
  /** Virtual-key code that arms/disarms the keyboard output. F8 = 0x77. */
  toggleVk: z.coerce.number().int().min(1).max(0xfe),
  /** ANT+ device number to follow; the first sensor seen when absent. */
  antDevice: z.coerce.number().int().min(1).optional(),
  sendHz: z.coerce.number().int().min(5).max(60),
});

export type Config = z.infer<typeof ConfigSchema>;

export class ConfigError extends Error {}

/** Each setting: its command-line flag and its environment variable. */
const SETTINGS = {
  source: { flag: 'source', env: 'PEDAL_SOURCE', fallback: 'browser' },
  output: { flag: 'output', env: 'PEDAL_OUTPUT', fallback: 'plugin' },
  httpPort: { flag: 'port', env: 'PEDAL_HTTP_PORT', fallback: '47821' },
  udpHost: { flag: 'udp-host', env: 'PEDAL_UDP_HOST', fallback: '127.0.0.1' },
  udpPort: { flag: 'udp-port', env: 'PEDAL_UDP_PORT', fallback: '47820' },
  gearRatio: { flag: 'gear', env: 'PEDAL_GEAR_RATIO', fallback: '2.75' },
  wheelCircumferenceM: { flag: 'wheel', env: 'PEDAL_WHEEL_M', fallback: '2.105' },
  keyScanCode: { flag: 'key-scancode', env: 'PEDAL_KEY_SCANCODE', fallback: '0x11' },
  toggleVk: { flag: 'toggle-vk', env: 'PEDAL_TOGGLE_VK', fallback: '0x77' },
  antDevice: { flag: 'ant-device', env: 'PEDAL_ANT_DEVICE', fallback: undefined },
  sendHz: { flag: 'send-hz', env: 'PEDAL_SEND_HZ', fallback: '20' },
} as const;

export function loadConfig(
  argv: readonly string[] = process.argv.slice(2),
  env: NodeJS.ProcessEnv = process.env,
): Config {
  const options = Object.fromEntries(
    Object.values(SETTINGS).map(({ flag }) => [flag, { type: 'string' as const }]),
  );
  let flags: Record<string, string | boolean | undefined>;
  try {
    flags = parseArgs({ args: [...argv], options, allowPositionals: false }).values;
  } catch (err) {
    throw new ConfigError(err instanceof Error ? err.message : String(err));
  }

  const raw = Object.fromEntries(
    Object.entries(SETTINGS).map(([key, { flag, env: name, fallback }]) => {
      const value = flags[flag] ?? env[name] ?? fallback;
      return [key, value === '' ? undefined : value];
    }),
  );

  const parsed = ConfigSchema.safeParse(raw);
  if (!parsed.success) {
    const lines = parsed.error.issues.map((issue) => {
      const key = String(issue.path[0]) as keyof typeof SETTINGS;
      const setting = SETTINGS[key];
      return `  --${setting.flag} (${setting.env}): ${issue.message}`;
    });
    throw new ConfigError(`Configuração inválida:\n${lines.join('\n')}`);
  }
  return parsed.data;
}
