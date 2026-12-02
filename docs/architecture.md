# Architecture

Two programs on the rider's Windows PC, one datagram between them.

```
                 ┌──────────────────────── apps/bridge (Node 24) ────────────────────────┐
 Bluetooth ──► dashboard page (Web Bluetooth) ──POST /api/sample──┐                       │
 ANT+ stick ─► sources/ant-source ─────────────────────────────────┤                       │
 simulator ──► sources/sim-source ─────────────────────────────────┤                       │
                 │                                                 ▼                       │
                 │                              Bridge.tick() every 20–50 ms               │
                 │                   CadenceFilter ► cadenceToKmh ► RideStats              │
                 │                         │                          │                    │
                 │            outputs/udp-output              outputs/keyboard-output      │
                 └─────────────────────────┼──────────────────────────┼────────────────────┘
                                           │ UDP 127.0.0.1:47820      │ SendInput (scan code W)
                                           ▼                          ▼
                 ┌──────── apps/plugin: PedalSA.asi inside gta_sa.exe ┐   the focused game window
                 │ UdpReceiver ► ComputeControl ► pad + m_vecMoveSpeed │
                 │ HUD line                                            │
                 └─────────────────────────────────────────────────────┘
```

## apps/bridge

What the rider runs. It owns the sensor and the speed.

- `domain/`: pure rules, no I/O. The virtual drivetrain (`speed.ts`), smoothing and
  staleness (`cadence-filter.ts`), ride totals (`ride-stats.ts`), the keyboard rhythm
  (`pedal-key.ts`), the wire format (`packet.ts`) and the scripted ride (`simulated-ride.ts`).
- `sources/`: where cadence comes from. The browser source has no module: the dashboard page
  talks Web Bluetooth (the only Bluetooth stack that works on Windows without native modules)
  and posts samples to the HTTP API.
- `outputs/`: where it goes. UDP datagrams for the plugin; key presses through a PowerShell
  agent that calls `SendInput` with scan codes (DirectInput ignores virtual-key events).
- `http/`: the dashboard and its JSON API, on 127.0.0.1 only. Commands must be JSON from a
  local origin, so a web page open in the same browser cannot drive the bike.
- `bridge.ts` ties them together; `main.ts` wires the process; `config.ts` is the only reader
  of the environment.

ESLint enforces the layering: the domain imports nothing outside itself and no Node module;
sources, outputs and http never import each other.

## apps/plugin

What the game loads. It owns the bicycle and nothing else.

- Built against [plugin-sdk](https://github.com/DK22Pac/plugin-sdk) for GTA San Andreas 1.0 US,
  pinned in `scripts/build-plugin.sh`. CMake builds the SDK's static library from its sources.
- `Events::processScriptsEvent` runs once per frame after the mission scripts and before the
  world is simulated. There the plugin reads the newest datagram, and if CJ is on a bicycle
  (`VEHICLE_BMX` subclass: BMX, Bike, Mountain Bike) and the controls are his:
  - holds the accelerate input (`ButtonCross`) so the legs move, unless the bike is already
    faster than the cadence asks;
  - moves the speed component along the bike's heading toward the target, within
    `AccelMps2`/`DecelMps2`, slowed on climbs by `HillFactor`, never fighting the brake or a
    descent. Steering, gravity and crashes stay with the game.
- `bike_control.h`, `packet.h` and `hud_text.h` hold everything testable and have no game
  types; `apps/plugin/test` runs them with the host compiler.

## The datagram

24 bytes, little-endian, written by `apps/bridge/src/domain/packet.ts` and read by
`apps/plugin/src/packet.h`:

| Offset | Type | Field                      |
| ------ | ---- | -------------------------- |
| 0      | u32  | magic `PSA1`               |
| 4      | u32  | sequence number            |
| 8      | f32  | cadence, rpm               |
| 12     | f32  | target speed, km/h         |
| 16     | f32  | power, W (NaN when absent) |
| 20     | u8   | flags, bit 0: sensor fresh |
| 21     | 3 B  | reserved, zero             |

Both test suites check the same golden bytes, so a change on one side fails the other.

## Units

The game stores velocity in metres per game step (1/50 s): m/s = `m_vecMoveSpeed` × 50, and
km/h = × 180. The bridge computes km/h from rpm × gear ratio × wheel circumference × 0.06.
