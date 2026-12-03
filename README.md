# 🚲 Pedal SA

**Pedal for real, ride through San Andreas.** A cadence sensor on your bike reads how fast your
legs are turning, and CJ pedals at the same pace in GTA San Andreas (PC). Pedal harder and he
speeds up. Stop and he coasts. The climb up Mount Chiliad hurts.

[![ci](https://github.com/1paulobarbosa/pedal-sa/actions/workflows/ci.yml/badge.svg)](https://github.com/1paulobarbosa/pedal-sa/actions/workflows/ci.yml)
![Node 24](https://img.shields.io/badge/node-24-5fa04e)
![GTA SA 1.0 US](https://img.shields.io/badge/GTA%20SA-1.0%20US-f2994a)
![Windows](https://img.shields.io/badge/game-Windows-0078d4)
[![license MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

![The bridge dashboard: cadence, speed, ride stats and sensor connection](docs/assets/painel.png)

## How it works

```mermaid
flowchart LR
    S["Cadence sensor<br/>(Bluetooth or ANT+)"] --> B["Bridge on the PC<br/>dashboard at localhost:47821"]
    B -- "UDP, 20 times a second" --> P["PedalSA.asi<br/>inside gta_sa.exe"]
    P --> CJ(("CJ pedals<br/>at your pace"))
    B -. "keyboard mode" .-> W["W key"]
    W -.-> CJ
```

1. **The sensor** sends your cadence. It can be a Bluetooth crank sensor (CooSpo, Magene,
   Garmin…), a Bluetooth smart bike or trainer (FTMS), or an ANT+ sensor with a USB stick.
2. **The bridge** runs on the PC. It connects to the sensor through Chrome itself, turns rpm into
   speed with a virtual gear (90 rpm ≈ 31 km/h), and tracks the distance and time of your ride.
3. **The plugin** runs inside the game. When CJ is on a bicycle, it holds the pedal input so his
   legs move, and it matches the bike's speed to your cadence. You steer and brake with the
   keyboard.

## Highlights

- **No Bluetooth driver.** The sensor connects through Web Bluetooth in Chrome or Edge. There is
  no native module to install.
- **The physics stay the game's.** The plugin only touches forward speed: turning, falls, crashes
  and gravity work as usual.
- **Hills are hard.** On a 10% climb you ride 15% slower at the same cadence. On the way down,
  gravity can carry you faster than your legs.
- **You own the brake.** While you hold the brake, the plugin stays out of the way.
- **In-game HUD.** Cadence and speed at the top of the screen. F7 turns it on and off.
- **Keyboard mode.** Without the plugin (or on the Definitive Edition), the bridge presses W in
  time with your pedaling.
- **Works without a sensor too.** A simulator and a slider in the dashboard let you test
  everything without hardware.

## What you need

| Item       | Details                                                                                                                     |
| ---------- | --------------------------------------------------------------------------------------------------------------------------- |
| PC         | Windows 10 or 11, with Bluetooth (or an ANT+ USB stick)                                                                     |
| Game       | **Classic** GTA San Andreas, **version 1.0 US**. The Steam or Rockstar Launcher version must be downgraded to 1.0 US first. |
| ASI Loader | [Ultimate ASI Loader](https://github.com/ThirteenAG/Ultimate-ASI-Loader), installed for GTA SA as its README describes      |
| Node.js    | [Version 24](https://nodejs.org), on the PC that runs the game                                                              |
| Sensor     | Bluetooth cadence sensor (CSC), Bluetooth smart bike (FTMS) or ANT+ with a USB stick                                        |

## Installation

**1. Get the plugin.** Download `PedalSA.asi` and `PedalSA.ini` from the **PedalSA** artifact of
the latest [CI](https://github.com/1paulobarbosa/pedal-sa/actions/workflows/ci.yml) run, or build
it yourself (see [Build the plugin](#build-the-plugin)).

**2. Install it in the game.** Copy both files to the GTA folder (where `gta_sa.exe` lives) or to
the `scripts` folder, depending on your ASI Loader setup.

**3. Set up the bridge.** On the PC, with Node 24 installed:

```powershell
git clone https://github.com/1paulobarbosa/pedal-sa.git
cd pedal-sa
corepack enable
pnpm install
```

**4. Start the bridge and connect the sensor.**

```powershell
pnpm start
```

Open http://localhost:47821 in Chrome or Edge, spin the cranks to wake the sensor up, and click
**Conectar sensor** ("Connect sensor"; the dashboard is in Portuguese for now). Keep that tab
open.

**5. Ride.** Launch GTA, get on a BMX, Bike or Mountain Bike, and pedal.

## In the game

| Key       | What it does                                                |
| --------- | ----------------------------------------------------------- |
| **F7**    | Turns the plugin on and off ("PEDAL SA LIGADO / DESLIGADO") |
| **A / D** | Steer, as usual                                             |
| **S**     | Brake; while you brake, the plugin leaves the speed alone   |

What the HUD can show (the messages are in Portuguese):

| Message                        | Meaning                                                                                                                  |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------ |
| `88 RPM   31 KM/H`             | All good                                                                                                                 |
| `PEDAL SA: ABRA A PONTE NO PC` | "Open the bridge on the PC." The plugin is receiving nothing. Is the bridge running?                                     |
| `PEDAL SA: SENSOR SEM SINAL`   | "Sensor has no signal." The bridge is on, but the sensor stopped. Pedal, or reconnect it.                                |
| `PEDAL SA: PORTA UDP OCUPADA`  | "UDP port in use." Another program holds port 47820. Change `Port` in `PedalSA.ini` and pass `--udp-port` to the bridge. |

## Configuration

### Bridge

On the command line (`pnpm start --source ant`) or in a `.env` file at the repository root (see
[`.env.example`](.env.example)).

| Flag           | Default   | What it is                                                                       |
| -------------- | --------- | -------------------------------------------------------------------------------- |
| `--source`     | `browser` | Where cadence comes from: `browser` (Bluetooth in the dashboard), `ant` or `sim` |
| `--output`     | `plugin`  | How CJ is moved: `plugin` (UDP to the .asi), `keys` (keyboard) or `both`         |
| `--gear`       | `2.75`    | Virtual gear, chainring ÷ cog (44/16). Higher = faster                           |
| `--wheel`      | `2.105`   | Wheel circumference in meters (700x25c)                                          |
| `--port`       | `47821`   | Dashboard port (localhost only)                                                  |
| `--udp-port`   | `47820`   | Plugin port; must match `Port` in `PedalSA.ini`                                  |
| `--ant-device` | the first | ANT+ sensor number to follow                                                     |

### Plugin

In [`PedalSA.ini`](apps/plugin/PedalSA.ini), next to the `.asi`:

| Key                       | Default | What it is                                         |
| ------------------------- | ------- | -------------------------------------------------- |
| `ToggleKey`               | `0x76`  | On/off key (F7)                                    |
| `AccelMps2` / `DecelMps2` | `1.5`   | How fast the bike gains and loses speed per second |
| `MaxKmh`                  | `65`    | Speed cap                                          |
| `HillFactor`              | `1.5`   | How much climbs hurt (0 turns it off)              |
| `MinRpm`                  | `10`    | Below this, CJ coasts                              |
| `ShowHud`                 | `1`     | Shows cadence and speed on screen                  |

### Keyboard mode

For the Definitive Edition, or if you would rather not install the `.asi`:

```powershell
pnpm start --output keys
```

The bridge holds W at moderate cadence and taps it faster and faster above 80 rpm. It starts
**disarmed**: get on the bike, keep the game focused, and press **F8** (or the button in the
dashboard). It is less precise than the plugin, because the game decides the speed.

### ANT+

```powershell
pnpm start --source ant
```

On Windows the USB stick needs the WinUSB driver, installed with [Zadig](https://zadig.akeo.ie).

### No sensor

```powershell
pnpm start --source sim
```

Plays a scripted ride (warm-up, cruising pace and a sprint every two minutes). In normal mode, the
dashboard also has a slider to simulate cadence by hand.

## Development

```bash
pnpm install
pnpm typecheck && pnpm lint && pnpm test   # everything CI runs
pnpm dev                                   # bridge with the simulator, reloads on save
```

```
apps/
  bridge/   Node 24 bridge (TypeScript runs directly, no build step)
    src/domain/    pure rules: virtual gear, cadence filter, ride stats, UDP packet
    src/sources/   ANT+ and simulator (Bluetooth lives in the dashboard)
    src/outputs/   UDP to the plugin and keyboard (PowerShell agent with SendInput)
    src/http/      dashboard and API, localhost only
    public/        the dashboard
  plugin/   PedalSA.asi in C++ on top of plugin-sdk
    src/           bike control, UDP receiver, HUD, .ini
    test/          logic tests that run without the game
docs/       architecture and decisions
```

The architecture, the UDP packet format and the design decisions are in
[`docs/`](docs/architecture.md).

### Build the plugin

On any machine with Docker (Mac, Linux, CI), using clang and MinGW:

```bash
pnpm build:plugin   # dist/PedalSA.asi and dist/PedalSA.ini
```

On Windows, with Visual Studio 2022 and a checkout of [plugin-sdk](https://github.com/DK22Pac/plugin-sdk):

```powershell
cmake -S apps/plugin -B build/plugin -A Win32 -DPLUGIN_SDK_DIR=C:/dev/plugin-sdk
cmake --build build/plugin --config Release
```

## Status

- ✅ Bridge tested end to end with the simulator.
- ✅ Plugin builds for 32-bit Windows and depends only on system DLLs.
- ✅ Plugin logic covered by tests. Both sides check the packet format against the same bytes.
- ⏳ **The first in-game test is still pending.** It will show whether the feel needs tuning
  (`AccelMps2`, `DecelMps2`, `HillFactor`) and confirm the leg animation.

Next ideas: routes with checkpoints across the map (Grove Street to the top of Mount Chiliad, with
time and distance) and, on smart bikes (FTMS), turning the game's slopes into real resistance on
your legs.

## Credits

- [plugin-sdk](https://github.com/DK22Pac/plugin-sdk), by DK22Pac and the community, which makes
  the plugin possible.
- [Ultimate ASI Loader](https://github.com/ThirteenAG/Ultimate-ASI-Loader), by ThirteenAG.
- The Bluetooth sensor parsing comes from [Pedalasso](https://www.pedalasso.com.br).

## Disclaimer

A personal, non-commercial project for people who own the game. This repository contains no GTA
San Andreas files. GTA and Grand Theft Auto are trademarks of Take-Two Interactive; this project
is not affiliated with Rockstar Games or Take-Two.

## License

[MIT](LICENSE), for the code in this repository.
