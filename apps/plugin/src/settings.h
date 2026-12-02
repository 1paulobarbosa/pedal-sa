#pragma once

#include "bike_control.h"

namespace pedalsa {

// Read from PedalSA.ini next to the .asi. Missing keys keep these defaults.
struct Settings {
    unsigned short port = 47820;
    int toggleVk = 0x76;  // F7
    bool startEnabled = true;
    bool showHud = true;
    unsigned int linkTimeoutMs = 1500;  // no datagram for this long: the bridge is gone
    ControlParams control;
};

Settings LoadSettings(const char* iniPath);

}  // namespace pedalsa
