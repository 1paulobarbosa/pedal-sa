# Pedal SA: agent guide

Personal, non-commercial mod: a cadence sensor drives CJ's bicycle in GTA San Andreas (PC).
Two apps: `apps/bridge` (Node 24, TypeScript run by Node's type stripping) and `apps/plugin`
(C++ ASI on plugin-sdk). See `docs/architecture.md`.

## Rules that are true only here

- **No game files, ever.** Nothing from GTA San Andreas (models, textures, maps, audio, scripts,
  executables) enters this repository, and the project is not used in Pedalasso or anything
  sold. Rockstar's mod policy covers single-player, non-commercial mods inside the game only.
- The datagram layout lives in two places, `apps/bridge/src/domain/packet.ts` and
  `apps/plugin/src/packet.h`. Change both and the golden bytes in both test suites together.
- The plugin targets GTA SA **1.0 US, 32-bit** only. plugin-sdk is pinned by commit in
  `scripts/build-plugin.sh`; bump it deliberately and rebuild.
- Plugin logic that can be tested without the game goes in a header with no game types
  (`bike_control.h`, `packet.h`, `hud_text.h`) and gets a check in `apps/plugin/test`.
- Text drawn in the game is ASCII only: the game font has no accents.
- TypeScript must stay erasable (no enums, no parameter properties, no namespaces) because Node
  runs it directly. Imports use the `.ts` extension.

## Differences from the singularity skeleton

- No api/web/site apps, database or e2e: a local bridge and a game plugin.
- Tests: `node:test` in the bridge, a dependency-free C++ runner in the plugin.
- `pnpm build:plugin` needs Docker (clang + MinGW). On Windows the same CMake project builds
  with Visual Studio (`-A Win32`).

## Commands

- `pnpm typecheck && pnpm lint && pnpm test`
- `pnpm dev` (bridge with the simulator), `pnpm start --source sim|browser|ant --output plugin|keys|both`
- `pnpm build:plugin` writes `dist/PedalSA.asi` and `dist/PedalSA.ini`

## Vocabulary

- **Bridge** (ponte): the Node process on the PC. **Dashboard** (painel): its page.
- **Plugin**: `PedalSA.asi`. **Target speed**: the km/h the bridge derives from cadence.
- **Fresh**: a sensor sample arrived within the stale window (3 s in the bridge).
