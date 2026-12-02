// The datagram the bridge sends, 24 bytes, little-endian.
// apps/bridge/src/domain/packet.ts writes the same layout; change both together.
//
//    0  u32  magic "PSA1"
//    4  u32  sequence number
//    8  f32  cadence, rpm
//   12  f32  target speed, km/h
//   16  f32  power, W (NaN when absent)
//   20  u8   flags (bit 0: sensor fresh)
//   21  3 bytes reserved
#pragma once

#include <cmath>
#include <cstddef>
#include <cstdint>
#include <cstring>

namespace pedalsa {

constexpr std::uint32_t kPacketMagic = 0x31415350u;
constexpr std::size_t kPacketSize = 24;
constexpr std::uint8_t kFlagSensorFresh = 0x01;

struct Telemetry {
    std::uint32_t seq = 0;
    float rpm = 0.0f;
    float targetKmh = 0.0f;
    float powerW = NAN;
    bool sensorFresh = false;
};

namespace detail {
inline std::uint32_t ReadU32(const unsigned char* p) {
    return static_cast<std::uint32_t>(p[0]) | (static_cast<std::uint32_t>(p[1]) << 8) |
           (static_cast<std::uint32_t>(p[2]) << 16) | (static_cast<std::uint32_t>(p[3]) << 24);
}

inline float ReadF32(const unsigned char* p) {
    const std::uint32_t bits = ReadU32(p);
    float value;
    std::memcpy(&value, &bits, sizeof value);
    return value;
}
}  // namespace detail

// Parses a datagram. Rejects foreign data and values no rider produces, so a
// stray packet on the port cannot launch CJ across the map.
inline bool DecodePacket(const unsigned char* data, std::size_t size, Telemetry& out) {
    if (data == nullptr || size < kPacketSize) return false;
    if (detail::ReadU32(data) != kPacketMagic) return false;

    Telemetry t;
    t.seq = detail::ReadU32(data + 4);
    t.rpm = detail::ReadF32(data + 8);
    t.targetKmh = detail::ReadF32(data + 12);
    t.powerW = detail::ReadF32(data + 16);
    t.sensorFresh = (data[20] & kFlagSensorFresh) != 0;

    if (!std::isfinite(t.rpm) || t.rpm < 0.0f || t.rpm > 250.0f) return false;
    if (!std::isfinite(t.targetKmh) || t.targetKmh < 0.0f || t.targetKmh > 150.0f) return false;
    out = t;
    return true;
}

}  // namespace pedalsa
