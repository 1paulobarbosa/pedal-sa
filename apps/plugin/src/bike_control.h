// How the plugin moves the bicycle. Pure arithmetic, no game types, so it is
// tested on any machine (apps/plugin/test).
//
// The game keeps doing the physics: steering, gravity, collisions, falls. Each
// frame the plugin only nudges the bicycle's speed along its heading toward
// the speed the rider's cadence asks for, within a realistic acceleration, and
// holds the pedal input so CJ's legs move.
#pragma once

#include <algorithm>

namespace pedalsa {

struct ControlParams {
    float minRpm = 10.0f;          // below this the rider is coasting
    float accelMps2 = 1.5f;        // how fast the bike may gain speed
    float decelMps2 = 1.5f;        // how fast it may lose speed when the cadence drops
    float maxKmh = 65.0f;          // ceiling, whatever the cadence
    float hillFactor = 1.5f;       // a 10% climb costs 15% of the target speed
    float minHillScale = 0.3f;     // the steepest climb still leaves 30% of it
    float downhillSlope = 0.03f;   // from this descent on, gravity may exceed the target
    float pedalMarginMps = 0.5f;   // above target + margin CJ stops pushing the pedals
};

struct ControlInput {
    float currentMps = 0.0f;  // speed along the heading, m/s (negative when rolling back)
    float targetKmh = 0.0f;   // from the bridge
    float rpm = 0.0f;         // from the bridge
    float slope = 0.0f;       // sine of the pitch: + climbing, - descending
    bool braking = false;     // the rider is on the brake
};

struct ControlOutput {
    float newMps = 0.0f;
    bool pressPedal = false;
};

inline float EffectiveTargetMps(const ControlInput& in, const ControlParams& p) {
    float target = std::min(std::max(in.targetKmh, 0.0f), p.maxKmh) / 3.6f;
    if (in.slope > 0.0f) target *= std::max(p.minHillScale, 1.0f - p.hillFactor * in.slope);
    return target;
}

inline ControlOutput ComputeControl(const ControlInput& in, const ControlParams& p, float dtSeconds) {
    ControlOutput out;
    out.newMps = in.currentMps;

    // Coasting or braking: the game's own physics decide.
    if (in.rpm < p.minRpm || in.braking) return out;

    const float target = EffectiveTargetMps(in, p);
    // Holding the pedal makes the game accelerate on its own, so it is released
    // when the bike is already faster than the legs ask for.
    out.pressPedal = in.currentMps <= target + p.pedalMarginMps;

    if (dtSeconds <= 0.0f) return out;
    const float dt = std::min(dtSeconds, 0.1f);

    // Going downhill faster than the legs ask for: let gravity win.
    if (in.slope <= -p.downhillSlope && in.currentMps > target) return out;

    const float diff = target - in.currentMps;
    const float step = diff > 0.0f ? std::min(diff, p.accelMps2 * dt) : std::max(diff, -p.decelMps2 * dt);
    out.newMps = in.currentMps + step;
    return out;
}

}  // namespace pedalsa
