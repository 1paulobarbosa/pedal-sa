// Tests for the parts of the plugin that do not touch the game: the wire
// format, the speed control and the HUD text. Built with any C++17 compiler:
//   c++ -std=c++17 -I src test/plugin_test.cpp -o build/plugin_test && build/plugin_test
#include <cmath>
#include <cstdio>
#include <cstring>
#include <string>
#include <vector>

#include "bike_control.h"
#include "hud_text.h"
#include "packet.h"

using namespace pedalsa;

namespace {

int failures = 0;
int checks = 0;

void Check(bool ok, const char* what, int line) {
    ++checks;
    if (!ok) {
        ++failures;
        std::printf("FAIL line %d: %s\n", line, what);
    }
}

#define CHECK(expr) Check((expr), #expr, __LINE__)
#define CHECK_NEAR(a, b, tol) Check(std::fabs((a) - (b)) <= (tol), #a " ~= " #b, __LINE__)

std::vector<unsigned char> FromHex(const char* hex) {
    std::vector<unsigned char> out;
    for (std::size_t i = 0; hex[i] && hex[i + 1]; i += 2) {
        unsigned int byte = 0;
        std::sscanf(hex + i, "%2x", &byte);
        out.push_back(static_cast<unsigned char>(byte));
    }
    return out;
}

// Golden datagrams written by the bridge's encoder (apps/bridge/src/domain/packet.ts).
// If either side changes the layout, this test and packet.test.ts disagree.
void TestPacketMatchesBridge() {
    const auto fresh = FromHex("50534131070000000000b1420000f6410000c07f01000000");
    Telemetry t;
    CHECK(DecodePacket(fresh.data(), fresh.size(), t));
    CHECK(t.seq == 7);
    CHECK_NEAR(t.rpm, 88.5f, 1e-4f);
    CHECK_NEAR(t.targetKmh, 30.75f, 1e-4f);
    CHECK(std::isnan(t.powerW));
    CHECK(t.sensorFresh);

    const auto stale = FromHex("5053413102010000000000000000000000007a4300000000");
    CHECK(DecodePacket(stale.data(), stale.size(), t));
    CHECK(t.seq == 258);
    CHECK_NEAR(t.powerW, 250.0f, 1e-4f);
    CHECK(!t.sensorFresh);
}

void TestPacketRejectsForeignData() {
    Telemetry t;
    t.seq = 99;
    auto bytes = FromHex("50534131070000000000b1420000f6410000c07f01000000");
    CHECK(!DecodePacket(bytes.data(), 10, t));
    CHECK(!DecodePacket(nullptr, 24, t));
    bytes[0] = 'X';
    CHECK(!DecodePacket(bytes.data(), bytes.size(), t));
    // 1000 rpm: impossible, refused.
    auto wild = FromHex("505341310700000000007a440000f6410000c07f01000000");
    CHECK(!DecodePacket(wild.data(), wild.size(), t));
    CHECK(t.seq == 99);  // untouched on failure
}

ControlInput Riding(float currentMps, float targetKmh, float rpm = 90.0f) {
    ControlInput in;
    in.currentMps = currentMps;
    in.targetKmh = targetKmh;
    in.rpm = rpm;
    return in;
}

void TestAcceleratesTowardTarget() {
    const ControlParams p;
    const ControlOutput out = ComputeControl(Riding(0.0f, 36.0f), p, 0.02f);
    CHECK(out.pressPedal);
    CHECK_NEAR(out.newMps, 0.03f, 1e-5f);  // 1.5 m/s^2 for 20 ms

    // Close to the target: lands on it, no overshoot.
    const ControlOutput near = ComputeControl(Riding(9.99f, 36.0f), p, 0.02f);
    CHECK_NEAR(near.newMps, 10.0f, 1e-5f);
}

void TestSlowsWhenCadenceDrops() {
    const ControlParams p;
    const ControlOutput out = ComputeControl(Riding(10.0f, 18.0f), p, 0.1f);
    CHECK_NEAR(out.newMps, 9.85f, 1e-5f);
    CHECK(!out.pressPedal);  // faster than the legs: stop pushing so the game does not accelerate
}

void TestCoastingAndBrakingLeaveTheGameAlone() {
    const ControlParams p;
    const ControlOutput coast = ComputeControl(Riding(8.0f, 30.0f, 4.0f), p, 0.02f);
    CHECK(!coast.pressPedal);
    CHECK(coast.newMps == 8.0f);

    ControlInput braking = Riding(8.0f, 30.0f);
    braking.braking = true;
    const ControlOutput brake = ComputeControl(braking, p, 0.02f);
    CHECK(!brake.pressPedal);
    CHECK(brake.newMps == 8.0f);
}

void TestHillsAndDescents() {
    const ControlParams p;
    ControlInput climb = Riding(0.0f, 36.0f);
    climb.slope = 0.10f;
    CHECK_NEAR(EffectiveTargetMps(climb, p), 8.5f, 1e-4f);  // 15% slower on a 10% climb
    climb.slope = 0.9f;
    CHECK_NEAR(EffectiveTargetMps(climb, p), 3.0f, 1e-4f);  // floor at 30%

    ControlInput descent = Riding(14.0f, 36.0f);
    descent.slope = -0.08f;
    const ControlOutput out = ComputeControl(descent, p, 0.02f);
    CHECK(out.newMps == 14.0f);  // gravity may exceed the target
}

void TestCeilingAndBadTimeSteps() {
    const ControlParams p;
    CHECK_NEAR(EffectiveTargetMps(Riding(0.0f, 200.0f), p), 65.0f / 3.6f, 1e-4f);
    CHECK(ComputeControl(Riding(5.0f, 30.0f), p, 0.0f).newMps == 5.0f);
    CHECK_NEAR(ComputeControl(Riding(0.0f, 100.0f), p, 5.0f).newMps, 0.15f, 1e-5f);  // dt clamped to 0.1 s
}

void TestHudLine() {
    char line[64];
    HudView v;
    CHECK(!FormatHudLine(v, line, sizeof line));  // off and on foot: nothing

    v.enabled = true;
    v.onBicycle = true;
    CHECK(FormatHudLine(v, line, sizeof line));
    CHECK(std::string(line) == "PEDAL SA: PORTA UDP OCUPADA");

    v.portOpen = true;
    FormatHudLine(v, line, sizeof line);
    CHECK(std::string(line) == "PEDAL SA: ABRA A PONTE NO PC");

    v.linkUp = true;
    FormatHudLine(v, line, sizeof line);
    CHECK(std::string(line) == "PEDAL SA: SENSOR SEM SINAL");

    v.sensorFresh = true;
    v.rpm = 87.6f;
    v.targetKmh = 30.4f;
    FormatHudLine(v, line, sizeof line);
    CHECK(std::string(line) == "88 RPM   30 KM/H");
}

}  // namespace

int main() {
    TestPacketMatchesBridge();
    TestPacketRejectsForeignData();
    TestAcceleratesTowardTarget();
    TestSlowsWhenCadenceDrops();
    TestCoastingAndBrakingLeaveTheGameAlone();
    TestHillsAndDescents();
    TestCeilingAndBadTimeSteps();
    TestHudLine();
    std::printf("%d checks, %d failed\n", checks, failures);
    return failures == 0 ? 0 : 1;
}
