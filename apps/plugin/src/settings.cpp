#include <windows.h>

#include <algorithm>
#include <cstdlib>

#include "settings.h"

namespace pedalsa {
namespace {

constexpr const char* kSection = "PedalSA";

bool ReadRaw(const char* path, const char* key, char* buf, DWORD size) {
    GetPrivateProfileStringA(kSection, key, "", buf, size, path);
    return buf[0] != '\0';
}

float ReadFloat(const char* path, const char* key, float fallback, float lo, float hi) {
    char buf[64];
    if (!ReadRaw(path, key, buf, sizeof buf)) return fallback;
    char* end = nullptr;
    const float value = std::strtof(buf, &end);
    return end != buf ? std::clamp(value, lo, hi) : fallback;
}

long ReadInt(const char* path, const char* key, long fallback, long lo, long hi) {
    char buf[32];
    if (!ReadRaw(path, key, buf, sizeof buf)) return fallback;
    char* end = nullptr;
    const long value = std::strtol(buf, &end, 0);  // base 0: "0x76" and "118" both work
    return end != buf ? std::clamp(value, lo, hi) : fallback;
}

}  // namespace

Settings LoadSettings(const char* path) {
    Settings s;
    s.port = static_cast<unsigned short>(ReadInt(path, "Port", s.port, 1, 65535));
    s.toggleVk = static_cast<int>(ReadInt(path, "ToggleKey", s.toggleVk, 1, 0xFE));
    s.startEnabled = ReadInt(path, "StartEnabled", 1, 0, 1) != 0;
    s.showHud = ReadInt(path, "ShowHud", 1, 0, 1) != 0;
    s.linkTimeoutMs = static_cast<unsigned int>(ReadInt(path, "LinkTimeoutMs", s.linkTimeoutMs, 200, 10000));

    ControlParams& c = s.control;
    c.minRpm = ReadFloat(path, "MinRpm", c.minRpm, 0.0f, 60.0f);
    c.accelMps2 = ReadFloat(path, "AccelMps2", c.accelMps2, 0.1f, 10.0f);
    c.decelMps2 = ReadFloat(path, "DecelMps2", c.decelMps2, 0.1f, 10.0f);
    c.maxKmh = ReadFloat(path, "MaxKmh", c.maxKmh, 5.0f, 120.0f);
    c.hillFactor = ReadFloat(path, "HillFactor", c.hillFactor, 0.0f, 5.0f);
    return s;
}

}  // namespace pedalsa
