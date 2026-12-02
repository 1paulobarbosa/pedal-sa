#!/usr/bin/env bash
# Builds dist/PedalSA.asi with Docker (clang + MinGW-w64), on Linux, macOS or CI.
# The plugin-sdk checkout is pinned and cached in .cache/plugin-sdk.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
IMAGE="pedal-sa-mingw"
export SDK_REPO="https://github.com/DK22Pac/plugin-sdk.git"
export SDK_REF="${PLUGIN_SDK_REF:-15f15b60bbf74c106e1b496ff92c98764abf4605}"

if ! command -v docker >/dev/null 2>&1; then
  echo "Docker não encontrado. No Windows, compile com o Visual Studio (veja o README)." >&2
  exit 1
fi

docker build -q -t "$IMAGE" -f "$ROOT/docker/mingw.Dockerfile" "$ROOT/docker" >/dev/null

docker run --rm -v "$ROOT":/src -e SDK_REPO -e SDK_REF "$IMAGE" bash -euo pipefail -c '
  SDK=/src/.cache/plugin-sdk
  if [ ! -d "$SDK/.git" ]; then
    git init -q "$SDK"
    git -C "$SDK" remote add origin "$SDK_REPO"
  fi
  if [ "$(git -C "$SDK" rev-parse HEAD 2>/dev/null || true)" != "$SDK_REF" ]; then
    echo "Baixando plugin-sdk ${SDK_REF:0:7}..."
    git -C "$SDK" fetch -q --depth 1 origin "$SDK_REF"
    git -C "$SDK" checkout -q --detach FETCH_HEAD
  fi
  cmake -S apps/plugin -B .cache/build-plugin -G Ninja -DCMAKE_BUILD_TYPE=Release \
    -DCMAKE_TOOLCHAIN_FILE=/src/apps/plugin/cmake/toolchain-clang-mingw-i686.cmake \
    -DPLUGIN_SDK_DIR="$SDK" >/dev/null
  cmake --build .cache/build-plugin
  mkdir -p dist
  cp .cache/build-plugin/PedalSA.asi apps/plugin/PedalSA.ini dist/
'

echo "Pronto: dist/PedalSA.asi e dist/PedalSA.ini"
