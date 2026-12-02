// PedalSA.asi: CJ pedals at the rider's real cadence.
//
// Every game frame, right after the mission scripts run and before the world
// (and the bicycle) is simulated, the plugin reads the newest datagram from the
// bridge and, if CJ is on a bicycle, holds the pedal input and nudges the
// bike's speed toward the speed the cadence asks for. The rider steers and
// brakes with the keyboard as usual.
#include "plugin.h"
#include "common.h"
#include "CPad.h"
#include "CTimer.h"
#include "CVehicle.h"

#include <cstdint>

#include "bike_control.h"
#include "hud.h"
#include "settings.h"
#include "udp_receiver.h"

using namespace plugin;
using namespace pedalsa;

namespace {

// CPhysical::m_vecMoveSpeed is in metres per game step (1/50 s).
constexpr float kStepsPerSecond = 50.0f;
constexpr std::uint32_t kNoticeMs = 2500;
constexpr std::uint32_t kReopenMs = 5000;

class PedalSA {
public:
    PedalSA() {
        settings_ = LoadSettings(paths::GetPluginDirRelativePathA("PedalSA.ini"));
        enabled_ = settings_.startEnabled;

        // Sockets are opened once the game starts, never from DllMain.
        Events::initGameEvent += [this] { TryOpen(GetTickCount()); };
        Events::processScriptsEvent += [this] { Update(); };
        Events::drawHudEvent += [this] { Draw(); };
        Events::shutdownRwEvent += [this] { receiver_.Close(); };
    }

private:
    void TryOpen(std::uint32_t now) {
        lastOpenTry_ = now;
        receiver_.Open(settings_.port);
    }

    void Update() {
        const std::uint32_t now = GetTickCount();
        if (!receiver_.IsOpen() && now - lastOpenTry_ > kReopenMs) TryOpen(now);
        receiver_.Poll(now);
        HandleToggle(now);

        CVehicle* vehicle = FindPlayerVehicle(-1, false);
        const bool onBicycle = vehicle != nullptr && vehicle->m_nVehicleSubClass == VEHICLE_BMX;
        const Telemetry& telemetry = receiver_.Latest();

        view_.enabled = enabled_;
        view_.onBicycle = onBicycle;
        view_.portOpen = receiver_.IsOpen();
        view_.linkUp = receiver_.HasRecent(now, settings_.linkTimeoutMs);
        view_.sensorFresh = view_.linkUp && telemetry.sensorFresh;
        view_.rpm = view_.sensorFresh ? telemetry.rpm : 0.0f;
        view_.targetKmh = view_.sensorFresh ? telemetry.targetKmh : 0.0f;

        if (!enabled_ || !onBicycle || !view_.sensorFresh) return;

        CPad* pad = CPad::GetPad(0);
        if (pad == nullptr || pad->DisablePlayerControls) return;  // cutscenes, scripted moments

        // The heading; its z is the sine of the bike's pitch (+ climbing).
        const CVector forward = vehicle->GetForward();
        const float currentMps = vehicle->m_vecMoveSpeed.Dot(forward) * kStepsPerSecond;

        ControlInput in;
        in.currentMps = currentMps;
        in.targetKmh = telemetry.targetKmh;
        in.rpm = telemetry.rpm;
        in.slope = forward.z;
        in.braking = pad->NewState.ButtonSquare != 0;

        const ControlOutput out = ComputeControl(in, settings_.control, CTimer::ms_fTimeStep / kStepsPerSecond);
        if (out.pressPedal) pad->NewState.ButtonCross = 255;

        const float delta = (out.newMps - currentMps) / kStepsPerSecond;
        if (delta != 0.0f) vehicle->m_vecMoveSpeed += delta * forward;
    }

    void HandleToggle(std::uint32_t now) {
        const bool down = (GetAsyncKeyState(settings_.toggleVk) & 0x8000) != 0;
        if (down && !toggleWasDown_) {
            enabled_ = !enabled_;
            notice_ = enabled_ ? "PEDAL SA LIGADO" : "PEDAL SA DESLIGADO";
            noticeUntil_ = now + kNoticeMs;
        }
        toggleWasDown_ = down;
    }

    void Draw() {
        if (settings_.showHud) DrawHud(view_);
        if (notice_ != nullptr && static_cast<std::int32_t>(noticeUntil_ - GetTickCount()) > 0) {
            DrawNotice(notice_);
        }
    }

    Settings settings_;
    UdpReceiver receiver_;
    HudView view_;
    bool enabled_ = true;
    bool toggleWasDown_ = false;
    const char* notice_ = nullptr;
    std::uint32_t noticeUntil_ = 0;
    std::uint32_t lastOpenTry_ = 0;
} gPedalSA;

}  // namespace
