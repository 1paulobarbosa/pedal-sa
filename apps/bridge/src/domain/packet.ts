/**
 * The datagram the bridge sends to the ASI plugin, 24 bytes, little-endian.
 * apps/plugin/src/packet.h reads the same layout; change both together.
 *
 *   0  u32  magic "PSA1"
 *   4  u32  sequence number
 *   8  f32  cadence, rpm
 *  12  f32  target speed, km/h
 *  16  f32  power, W (NaN when the sensor does not report it)
 *  20  u8   flags (bit 0: sensor fresh)
 *  21  3 bytes reserved, zero
 */
export const PACKET_MAGIC = 0x31415350;
export const PACKET_SIZE = 24;
export const FLAG_SENSOR_FRESH = 0x01;

export interface TelemetryPacket {
  seq: number;
  rpm: number;
  targetKmh: number;
  powerW: number | null;
  sensorFresh: boolean;
}

export function encodePacket(packet: TelemetryPacket): Uint8Array {
  const bytes = new Uint8Array(PACKET_SIZE);
  const view = new DataView(bytes.buffer);
  view.setUint32(0, PACKET_MAGIC, true);
  view.setUint32(4, packet.seq >>> 0, true);
  view.setFloat32(8, packet.rpm, true);
  view.setFloat32(12, packet.targetKmh, true);
  view.setFloat32(16, packet.powerW ?? Number.NaN, true);
  view.setUint8(20, packet.sensorFresh ? FLAG_SENSOR_FRESH : 0);
  return bytes;
}

export function decodePacket(bytes: Uint8Array): TelemetryPacket | null {
  if (bytes.byteLength < PACKET_SIZE) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (view.getUint32(0, true) !== PACKET_MAGIC) return null;
  const power = view.getFloat32(16, true);
  return {
    seq: view.getUint32(4, true),
    rpm: view.getFloat32(8, true),
    targetKmh: view.getFloat32(12, true),
    powerW: Number.isNaN(power) ? null : power,
    sensorFresh: (view.getUint8(20) & FLAG_SENSOR_FRESH) !== 0,
  };
}
