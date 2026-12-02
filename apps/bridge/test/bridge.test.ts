import assert from 'node:assert/strict';
import dgram from 'node:dgram';
import type { AddressInfo } from 'node:net';
import { once } from 'node:events';
import { test } from 'node:test';
import { Bridge } from '../src/bridge.ts';
import { decodePacket } from '../src/domain/packet.ts';
import { DEFAULT_DRIVETRAIN } from '../src/domain/speed.ts';
import type { KeyAgent } from '../src/outputs/key-agent.ts';
import { KeyboardOutput } from '../src/outputs/keyboard-output.ts';
import { UdpOutput } from '../src/outputs/udp-output.ts';

function fakeClock(start = 0) {
  let t = start;
  return { now: () => t, advance: (ms: number) => (t += ms) };
}

function fakeAgent() {
  const presses: boolean[] = [];
  let toggle: () => void = () => undefined;
  const agent: KeyAgent = {
    available: true,
    press: (down) => presses.push(down),
    onToggle: (cb) => (toggle = cb),
    close: () => undefined,
  };
  return { agent, presses, toggle: () => toggle() };
}

test('bridge: a sample becomes a packet with the cadence and the target speed', () => {
  const clock = fakeClock();
  const sent: Uint8Array[] = [];
  const bridge = new Bridge({
    source: 'sim',
    output: 'plugin',
    drivetrain: DEFAULT_DRIVETRAIN,
    pluginTarget: '127.0.0.1:47820',
    packets: { send: (b) => sent.push(b) },
    now: clock.now,
  });

  bridge.ingest(90, 200);
  clock.advance(50);
  const state = bridge.tick();

  assert.equal(state.rpm, 90);
  assert.ok(Math.abs(state.kmh - 31.26) < 0.01);
  assert.equal(state.plugin.packetsSent, 1);
  const packet = sent[0] && decodePacket(sent[0]);
  assert.equal(packet?.seq, 1);
  assert.equal(packet?.rpm, 90);
  assert.equal(packet?.powerW, 200);
  assert.equal(packet?.sensorFresh, true);
  assert.ok(Math.abs((packet?.targetKmh ?? 0) - 31.26) < 0.01);
});

test('bridge: a silent sensor sends zero and marks the packet stale', () => {
  const clock = fakeClock();
  const sent: Uint8Array[] = [];
  const bridge = new Bridge({
    source: 'sim',
    output: 'plugin',
    drivetrain: DEFAULT_DRIVETRAIN,
    pluginTarget: 'x',
    packets: { send: (b) => sent.push(b) },
    now: clock.now,
  });
  bridge.ingest(90);
  clock.advance(5000);
  bridge.tick();
  const packet = sent[0] && decodePacket(sent[0]);
  assert.equal(packet?.rpm, 0);
  assert.equal(packet?.targetKmh, 0);
  assert.equal(packet?.sensorFresh, false);
});

test('bridge: ride distance accumulates across ticks', () => {
  const clock = fakeClock();
  const bridge = new Bridge({
    source: 'sim',
    output: 'plugin',
    drivetrain: { gearRatio: 2, wheelCircumferenceM: 2.5 }, // 60 rpm = 18 km/h = 5 m/s
    pluginTarget: 'x',
    now: clock.now,
  });
  bridge.tick();
  for (let i = 0; i < 100; i++) {
    bridge.ingest(60);
    clock.advance(100);
    bridge.tick();
  }
  assert.ok(Math.abs(bridge.state().ride.distanceKm - 0.05) < 0.001);
  bridge.resetRide();
  assert.equal(bridge.state().ride.distanceKm, 0);
});

test('keyboard: nothing is pressed until armed, and disarming releases the key', () => {
  const { agent, presses } = fakeAgent();
  const keys = new KeyboardOutput(agent);
  keys.update(60, 20);
  assert.deepEqual(presses, []);
  keys.setArmed(true);
  keys.update(60, 20);
  keys.update(60, 20);
  assert.deepEqual(presses, [true], 'held, pressed once');
  keys.setArmed(false);
  assert.deepEqual(presses, [true, false]);
});

test('keyboard: the hotkey toggles arming', () => {
  const { agent, toggle } = fakeAgent();
  const keys = new KeyboardOutput(agent);
  toggle();
  assert.equal(keys.armed, true);
  toggle();
  assert.equal(keys.armed, false);
});

test('keyboard: a sprint cadence taps the key', () => {
  const { agent, presses } = fakeAgent();
  const keys = new KeyboardOutput(agent);
  keys.setArmed(true);
  for (let i = 0; i < 40; i++) keys.update(120, 20); // 800 ms at the fastest tap rate (140 ms)
  const downs = presses.filter((p) => p).length;
  assert.ok(downs >= 5 && downs <= 6, `expected about 6 taps, got ${downs}`);
  assert.ok(
    presses.every((p, i) => i === 0 || p !== presses[i - 1]),
    'alternates down and up',
  );
});

test('udp output: the plugin port receives a decodable datagram', async () => {
  const receiver = dgram.createSocket('udp4');
  receiver.bind(0, '127.0.0.1');
  await once(receiver, 'listening');
  const { port } = receiver.address() as AddressInfo;

  const udp = new UdpOutput('127.0.0.1', port);
  const bridge = new Bridge({
    source: 'sim',
    output: 'plugin',
    drivetrain: DEFAULT_DRIVETRAIN,
    pluginTarget: `127.0.0.1:${port}`,
    packets: udp,
  });
  bridge.ingest(75);
  const message = once(receiver, 'message');
  bridge.tick();
  const [data] = (await message) as [Buffer];
  udp.close();
  receiver.close();

  const packet = decodePacket(new Uint8Array(data));
  assert.equal(packet?.rpm, 75);
  assert.equal(packet?.sensorFresh, true);
});
