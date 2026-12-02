import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CadenceFilter } from '../src/domain/cadence-filter.ts';
import { decodePacket, encodePacket, PACKET_SIZE } from '../src/domain/packet.ts';
import { isKeyDown, planPedalKey } from '../src/domain/pedal-key.ts';
import { RideStats } from '../src/domain/ride-stats.ts';
import { simulatedRpm } from '../src/domain/simulated-ride.ts';
import { cadenceToKmh, DEFAULT_DRIVETRAIN } from '../src/domain/speed.ts';

const near = (actual: number, expected: number, tolerance = 0.01) =>
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} is not within ${tolerance} of ${expected}`);

test('speed: 90 rpm on 44/16 with a 700c wheel is about 31 km/h', () => {
  near(cadenceToKmh(90, DEFAULT_DRIVETRAIN), 31.26, 0.01);
  near(cadenceToKmh(60, { gearRatio: 2, wheelCircumferenceM: 2 }), 14.4);
});

test('speed: no cadence, no speed (including garbage)', () => {
  assert.equal(cadenceToKmh(0, DEFAULT_DRIVETRAIN), 0);
  assert.equal(cadenceToKmh(-10, DEFAULT_DRIVETRAIN), 0);
  assert.equal(cadenceToKmh(Number.NaN, DEFAULT_DRIVETRAIN), 0);
});

test('cadence filter: smooths, then drops to zero when the sensor goes quiet', () => {
  const f = new CadenceFilter({ staleMs: 3000, smoothing: 0.5, floorRpm: 5 });
  assert.deepEqual(f.read(0), { rpm: 0, powerW: null, fresh: false });
  f.push(80, 200, 0);
  assert.equal(f.read(100).rpm, 80, 'first sample after silence is taken as is');
  f.push(100, 210, 250);
  assert.equal(f.read(300).rpm, 90);
  assert.equal(f.read(300).powerW, 210);
  assert.deepEqual(f.read(3251), { rpm: 0, powerW: null, fresh: false });
});

test('cadence filter: small values snap to zero and wild values are clamped', () => {
  const f = new CadenceFilter({ smoothing: 1 });
  f.push(3, null, 0);
  assert.equal(f.read(0).rpm, 0);
  f.push(900, null, 10);
  assert.equal(f.read(10).rpm, 250);
});

test('ride stats: distance, moving time and average cadence', () => {
  const s = new RideStats();
  for (let i = 0; i < 60; i++) s.update(1000, 36, 90); // one minute at 10 m/s
  s.update(1000, 0, 0); // stopped: not moving time
  s.update(10_000, 36, 90); // a 10 s gap is a pause, not riding
  const snap = s.snapshot();
  near(snap.distanceKm, 0.6);
  assert.equal(snap.movingSeconds, 60);
  near(snap.avgRpm, 90);
  assert.equal(snap.maxKmh, 36);
  s.reset();
  assert.equal(s.snapshot().distanceKm, 0);
});

test('pedal key: release, hold, then faster taps as cadence rises', () => {
  assert.deepEqual(planPedalKey(10), { kind: 'release' });
  assert.deepEqual(planPedalKey(60), { kind: 'hold' });
  const slow = planPedalKey(80);
  const fast = planPedalKey(150);
  assert.equal(slow.kind, 'tap');
  assert.equal(fast.kind, 'tap');
  if (slow.kind === 'tap' && fast.kind === 'tap') {
    assert.equal(slow.periodMs, 400);
    assert.equal(fast.periodMs, 140);
    assert.equal(fast.downMs, 60);
  }
});

test('pedal key: tap cycle is down at the start of each period', () => {
  const plan = { kind: 'tap', periodMs: 200, downMs: 60 } as const;
  assert.equal(isKeyDown(plan, 0), true);
  assert.equal(isKeyDown(plan, 59), true);
  assert.equal(isKeyDown(plan, 60), false);
  assert.equal(isKeyDown(plan, 210), true);
  assert.equal(isKeyDown({ kind: 'hold' }, 999), true);
  assert.equal(isKeyDown({ kind: 'release' }, 0), false);
});

test('packet: round trip, layout and rejection of foreign data', () => {
  const bytes = encodePacket({ seq: 7, rpm: 88.5, targetKmh: 30.75, powerW: null, sensorFresh: true });
  assert.equal(bytes.byteLength, PACKET_SIZE);
  assert.deepEqual([...bytes.slice(0, 4)], [0x50, 0x53, 0x41, 0x31], 'magic reads "PSA1"');
  assert.deepEqual(decodePacket(bytes), {
    seq: 7,
    rpm: 88.5,
    targetKmh: 30.75,
    powerW: null,
    sensorFresh: true,
  });
  const withPower = decodePacket(
    encodePacket({ seq: 1, rpm: 0, targetKmh: 0, powerW: 250, sensorFresh: false }),
  );
  assert.equal(withPower?.powerW, 250);
  assert.equal(withPower?.sensorFresh, false);
  assert.equal(decodePacket(new Uint8Array(10)), null);
  assert.equal(decodePacket(new Uint8Array(PACKET_SIZE)), null);
});

test('packet: matches the golden bytes the plugin test decodes', () => {
  // apps/plugin/test/plugin_test.cpp decodes these exact bytes; keep them in step.
  const hex = (b: Uint8Array) => Buffer.from(b).toString('hex');
  assert.equal(
    hex(encodePacket({ seq: 7, rpm: 88.5, targetKmh: 30.75, powerW: null, sensorFresh: true })),
    '50534131070000000000b1420000f6410000c07f01000000',
  );
  assert.equal(
    hex(encodePacket({ seq: 258, rpm: 0, targetKmh: 0, powerW: 250, sensorFresh: false })),
    '5053413102010000000000000000000000007a4300000000',
  );
});

test('simulated ride: stopped, warm-up, cruise and sprint', () => {
  assert.equal(simulatedRpm(1000), 0);
  near(simulatedRpm(9000), 62.5);
  const cruise = simulatedRpm(60_000);
  assert.ok(cruise >= 77 && cruise <= 93);
  assert.equal(simulatedRpm(105_000), 110);
});
