#pragma once

#include "hud_text.h"

namespace pedalsa {

// Draws the status line at the top centre of the screen. Call from the HUD event.
void DrawHud(const HudView& view);

// Draws a short notice (plugin switched on or off) below the status line.
void DrawNotice(const char* text);

}  // namespace pedalsa
