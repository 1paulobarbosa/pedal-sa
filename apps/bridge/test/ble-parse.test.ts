import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CadenceFromCsc, parseCsc, parseIndoorBikeData } from '../public/ble-parse.js';

function cscPacket({ wheel = false, crank = true, revs = 0, time = 0 }) {
  const bytes: number[] = [(wheel ? 1 : 0) | (crank ? 2 : 0)];
  if (wheel) bytes.push(10, 0, 0, 0, 5, 0);
  if (crank) bytes.push(revs & 0xff, revs >> 8, time & 0xff, time >> 8);
  return new DataView(new Uint8Array(bytes).buffer);
}

test('CSC: crank data with and without wheel data', () => {
  assert.deepEqual(parseCsc(cscPacket({ revs: 300, time: 5000 })), { crankRevs: 300, crankTime: 5000 });
  assert.deepEqual(parseCsc(cscPacket({ wheel: true, revs: 7, time: 1024 })), {
    crankRevs: 7,
    crankTime: 1024,
  });
  assert.equal(parseCsc(cscPacket({ crank: false, wheel: true })), null);
});

test('CSC: cadence from consecutive packets, including counter wrap', () => {
  const c = new CadenceFromCsc();
  c.push({ crankRevs: 100, crankTime: 0 }, 0);
  assert.ok(Math.abs(c.push({ crankRevs: 103, crankTime: 2048 }, 2000) - 90) < 0.01);
  const w = new CadenceFromCsc();
  w.push({ crankRevs: 65535, crankTime: 65000 }, 0);
  assert.ok(Math.abs(w.push({ crankRevs: 1, crankTime: (65000 + 1365) % 65536 }, 1000) - 90) < 0.1);
});

test('CSC: stopping pedaling falls to zero after the idle time', () => {
  const c = new CadenceFromCsc({ idleMs: 2500 });
  c.push({ crankRevs: 10, crankTime: 0 }, 0);
  c.push({ crankRevs: 11, crankTime: 683 }, 700);
  assert.ok(c.rpm > 80);
  c.push({ crankRevs: 11, crankTime: 683 }, 2000);
  assert.ok(c.rpm > 80, 'still pedaling for a short pause');
  c.push({ crankRevs: 11, crankTime: 683 }, 3300);
  assert.equal(c.rpm, 0);
});

test('FTMS: indoor bike data with speed, cadence and power', () => {
  const v = new DataView(new ArrayBuffer(8));
  v.setUint16(0, 0x0004 | 0x0040, true);
  v.setUint16(2, 3250, true);
  v.setUint16(4, 170, true);
  v.setInt16(6, 180, true);
  assert.deepEqual(parseIndoorBikeData(v), { kmh: 32.5, rpm: 85, power: 180 });
});

test('FTMS: skips optional fields it does not use', () => {
  const v = new DataView(new ArrayBuffer(11));
  v.setUint16(0, 0x0001 | 0x0004 | 0x0010 | 0x0020 | 0x0040, true);
  v.setUint16(2, 180, true);
  v.setUint8(4, 1);
  v.setInt16(7, 5, true);
  v.setInt16(9, 210, true);
  assert.deepEqual(parseIndoorBikeData(v), { kmh: null, rpm: 90, power: 210 });
});
