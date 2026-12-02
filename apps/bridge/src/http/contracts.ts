import { z } from 'zod';

/** POST /api/sample: a cadence reading from the dashboard's Bluetooth connection. */
export const SampleBody = z.object({
  rpm: z.number().min(0).max(250),
  powerW: z.number().min(0).max(3000).nullable().default(null),
  device: z.string().max(80).optional(),
});
export type SampleBody = z.infer<typeof SampleBody>;

/** POST /api/keys: arm or disarm the keyboard output. */
export const KeysBody = z.object({ armed: z.boolean() });
export type KeysBody = z.infer<typeof KeysBody>;
