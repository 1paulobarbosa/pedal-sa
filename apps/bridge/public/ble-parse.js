// Parsers for the two Bluetooth bike profiles. No DOM here, so the same code
// runs in the browser and in the tests. Adapted from Pedalasso's race-core.
//
// CSC (Cycling Speed and Cadence, service 0x1816, characteristic 0x2A5B):
//   cadence sensors like the CooSpo BK9C or Magene S3+. They send cumulative
//   crank revolutions plus the time of the last one (1/1024 s), and the
//   cadence is computed from two consecutive packets.
// FTMS (Fitness Machine, service 0x1826, Indoor Bike Data 0x2AD2):
//   exercise bikes with built-in Bluetooth. They send cadence (and often
//   power) directly.

export const CSC_SERVICE = 0x1816;
export const CSC_MEASUREMENT = 0x2a5b;
export const FTMS_SERVICE = 0x1826;
export const FTMS_INDOOR_BIKE_DATA = 0x2ad2;

/** @typedef {{ crankRevs: number, crankTime: number }} CrankReading */
/** @typedef {{ rpm: number | null, power: number | null, kmh: number | null }} IndoorBikeData */

/**
 * Raw CSC packet to crank data, or null if it carries none.
 * @param {DataView} view
 * @returns {CrankReading | null}
 */
export function parseCsc(view) {
  const flags = view.getUint8(0);
  let o = 1;
  if (flags & 0x01) o += 6; // wheel revolutions (uint32) + wheel event time (uint16)
  if (!(flags & 0x02)) return null;
  return { crankRevs: view.getUint16(o, true), crankTime: view.getUint16(o + 2, true) };
}

/**
 * Turns consecutive CSC crank readings into rpm. Counters are 16-bit and wrap.
 * A repeated event time means no new revolution: after `idleMs` that is 0 rpm.
 */
export class CadenceFromCsc {
  /** @param {{ idleMs?: number }} [options] */
  constructor({ idleMs = 2500 } = {}) {
    this.idleMs = idleMs;
    /** @type {CrankReading | null} */
    this.last = null;
    this.rpm = 0;
    this.lastChange = 0;
  }

  /**
   * @param {CrankReading | null} reading
   * @param {number} now milliseconds
   * @returns {number} cadence in rpm
   */
  push(reading, now) {
    if (!reading) return this.rpm;
    const prev = this.last;
    this.last = reading;
    if (!prev) {
      this.lastChange = now;
      return this.rpm;
    }
    const revs = (reading.crankRevs - prev.crankRevs + 0x10000) % 0x10000;
    const ticks = (reading.crankTime - prev.crankTime + 0x10000) % 0x10000;
    if (revs > 0 && ticks > 0) {
      const rpm = (revs * 60 * 1024) / ticks;
      // Ignore garbage (a 300 rpm reading is a glitch, not a rider).
      if (rpm < 250) this.rpm = rpm;
      this.lastChange = now;
    } else if (now - this.lastChange > this.idleMs) {
      this.rpm = 0;
    }
    return this.rpm;
  }
}

/**
 * Raw FTMS Indoor Bike Data packet to cadence, power and speed. Missing fields are null.
 * @param {DataView} view
 * @returns {IndoorBikeData}
 */
export function parseIndoorBikeData(view) {
  const flags = view.getUint16(0, true);
  let o = 2;
  /** @type {IndoorBikeData} */
  const out = { rpm: null, power: null, kmh: null };
  // Bit 0 is "more data": when it is 0, instantaneous speed is present.
  if (!(flags & 0x0001)) {
    out.kmh = view.getUint16(o, true) / 100;
    o += 2;
  }
  if (flags & 0x0002) o += 2; // average speed
  if (flags & 0x0004) {
    out.rpm = view.getUint16(o, true) / 2;
    o += 2;
  }
  if (flags & 0x0008) o += 2; // average cadence
  if (flags & 0x0010) o += 3; // total distance (uint24)
  if (flags & 0x0020) o += 2; // resistance level
  if (flags & 0x0040) {
    out.power = view.getInt16(o, true);
  }
  return out;
}
