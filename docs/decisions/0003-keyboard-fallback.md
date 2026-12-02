# 0003: A keyboard output for games without the plugin

Date: 2026-12-02

## Context

The `.asi` needs the classic 1.0 US executable. The Definitive Edition, or a rider who does not
want to downgrade, cannot load it.

## Decision

The bridge can also press the accelerate key itself (`--output keys`): released below 15 rpm,
held up to 80 rpm, tapped faster and faster above that, as GTA San Andreas pedals harder when the
key is tapped. A PowerShell agent sends scan codes with `SendInput`, which DirectInput games
accept. The output starts disarmed and is armed from the dashboard or with F8, so CJ does not walk
off while the rider is in a menu.

## Consequences

- Works with any version of the game, with no files added to it.
- Speed is only roughly tied to cadence: the game decides how fast holding and tapping go.
- The game window must have focus for the key presses to reach it.
