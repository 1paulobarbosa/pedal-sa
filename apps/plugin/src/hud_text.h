// What the on-screen line says. Pure, so it is tested without the game.
// The game font has no accents: ASCII only.
#pragma once

#include <cmath>
#include <cstddef>
#include <cstdio>

namespace pedalsa {

struct HudView {
    bool enabled = false;
    bool onBicycle = false;
    bool portOpen = false;
    bool linkUp = false;       // datagrams arriving from the bridge
    bool sensorFresh = false;  // the bridge hears the sensor
    float rpm = 0.0f;
    float targetKmh = 0.0f;
};

// Writes the line to show into `out`; returns false when nothing should show.
inline bool FormatHudLine(const HudView& v, char* out, std::size_t size) {
    if (!v.enabled || !v.onBicycle) return false;
    if (!v.portOpen) {
        std::snprintf(out, size, "PEDAL SA: PORTA UDP OCUPADA");
    } else if (!v.linkUp) {
        std::snprintf(out, size, "PEDAL SA: ABRA A PONTE NO PC");
    } else if (!v.sensorFresh) {
        std::snprintf(out, size, "PEDAL SA: SENSOR SEM SINAL");
    } else {
        std::snprintf(out, size, "%d RPM   %d KM/H", static_cast<int>(std::lround(v.rpm)),
                      static_cast<int>(std::lround(v.targetKmh)));
    }
    return true;
}

}  // namespace pedalsa
