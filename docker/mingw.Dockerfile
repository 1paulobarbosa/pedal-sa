# Toolchain to cross-compile PedalSA.asi (32-bit Windows) on any machine with Docker.
FROM ubuntu:24.04

RUN apt-get update \
  && DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends \
     ca-certificates git cmake ninja-build clang lld mingw-w64 \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /src
