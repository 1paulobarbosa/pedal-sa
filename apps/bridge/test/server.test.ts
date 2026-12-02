import assert from 'node:assert/strict';
import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import { after, before, test } from 'node:test';
import { Bridge, type BridgeState } from '../src/bridge.ts';
import { DEFAULT_DRIVETRAIN } from '../src/domain/speed.ts';
import { createDashboardServer } from '../src/http/server.ts';

const bridge = new Bridge({
  source: 'browser',
  output: 'plugin',
  drivetrain: DEFAULT_DRIVETRAIN,
  pluginTarget: '127.0.0.1:47820',
});
const devices: Array<string | undefined> = [];
const server = createDashboardServer({
  bridge,
  acceptSamples: true,
  onSampleDevice: (device) => devices.push(device),
});
let base = '';

before(async () => {
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

after(() => server.close());

const postJson = (path: string, body: unknown, headers: Record<string, string> = {}) =>
  fetch(`${base}${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body: JSON.stringify(body),
  });

test('serves the dashboard and nothing outside it', async () => {
  const page = await fetch(`${base}/`);
  assert.equal(page.status, 200);
  assert.match(await page.text(), /Pedal SA/);
  assert.equal((await fetch(`${base}/ble-parse.js`)).status, 200);
  assert.equal((await fetch(`${base}/../package.json`)).status, 404);
  assert.equal((await fetch(`${base}/main.ts`)).status, 404);
});

test('a valid sample reaches the bridge', async () => {
  const res = await postJson('/api/sample', { rpm: 82, powerW: 190, device: 'CooSpo' });
  assert.equal(res.status, 200);
  bridge.tick();
  const state = (await (await fetch(`${base}/api/state`)).json()) as BridgeState;
  assert.ok(Math.abs(state.rpm - 82) < 0.001);
  assert.equal(state.powerW, 190);
  assert.equal(devices.at(-1), 'CooSpo');
});

test('invalid bodies are refused', async () => {
  assert.equal((await postJson('/api/sample', { rpm: 900 })).status, 400);
  assert.equal((await postJson('/api/sample', { rpm: 'fast' })).status, 400);
  const broken = await fetch(`${base}/api/sample`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: '{',
  });
  assert.equal(broken.status, 400);
});

test('other web pages cannot drive the bridge', async () => {
  const foreign = await postJson('/api/keys', { armed: true }, { origin: 'https://example.com' });
  assert.equal(foreign.status, 403);
  const plainText = await fetch(`${base}/api/sample`, {
    method: 'POST',
    headers: { 'content-type': 'text/plain' },
    body: JSON.stringify({ rpm: 90 }),
  });
  assert.equal(plainText.status, 403);
  const local = await postJson('/api/reset', {}, { origin: 'http://localhost:47821' });
  assert.equal(local.status, 200);
});
