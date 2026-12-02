# 0001: The plugin nudges the bike's speed; the game keeps the physics

Date: 2026-12-02

## Context

Holding or tapping accelerate only moves CJ at the game's own speeds (cruise or sprint). The
rider's cadence has to map to a speed that changes smoothly with it, while steering, gravity,
collisions and falls keep working.

## Decision

Each frame the plugin changes only the component of `m_vecMoveSpeed` along the bike's heading,
toward the target speed the bridge computed, limited to a realistic acceleration. It also holds
the accelerate input so the pedalling animation plays, and releases it when the bike is already
faster than the target, because the game accelerates on its own while the input is held. It does
nothing while the rider brakes or when a descent is faster than the target.

The bridge, not the plugin, turns cadence into speed. The plugin stays small and the drivetrain
can change without rebuilding the `.asi`.

## Consequences

- Speed follows the legs within about half a metre per second; climbs slow the rider.
- The plugin writes the pad state after the pads are read and before the world is processed
  (`processScriptsEvent`). If that order is ever wrong in practice, the legs may not animate,
  but the speed control still works.
- Values to tune after the first ride live in `PedalSA.ini`.
