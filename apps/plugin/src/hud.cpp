#include "hud.h"

#include "plugin.h"
#include "CFont.h"
#include "CRGBA.h"

using namespace plugin;

namespace pedalsa {
namespace {

void PrintCentered(const char* text, float top, float scale, CRGBA color) {
    CFont::SetBackground(false, false);
    CFont::SetOrientation(ALIGN_CENTER);
    CFont::SetProportional(true);
    CFont::SetJustify(false);
    CFont::SetFontStyle(FONT_SUBTITLES);
    CFont::SetCentreSize(SCREEN_WIDTH);
    CFont::SetDropShadowPosition(1);
    CFont::SetDropColor(CRGBA(0, 0, 0, 200));
    CFont::SetColor(color);
    CFont::SetScale(SCREEN_MULTIPLIER(0.55f * scale), SCREEN_MULTIPLIER(1.1f * scale));
    CFont::PrintString(SCREEN_COORD_CENTER_X, SCREEN_COORD_TOP(top), text);
}

}  // namespace

void DrawHud(const HudView& view) {
    char line[64];
    if (!FormatHudLine(view, line, sizeof line)) return;
    const bool healthy = view.portOpen && view.linkUp && view.sensorFresh;
    PrintCentered(line, 18.0f, 1.0f, healthy ? CRGBA(242, 153, 74, 255) : CRGBA(235, 87, 87, 255));
}

void DrawNotice(const char* text) {
    PrintCentered(text, 48.0f, 0.8f, CRGBA(236, 234, 228, 255));
}

}  // namespace pedalsa
