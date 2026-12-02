# 0002: Bluetooth through the dashboard page, not a native module

Date: 2026-12-02

## Context

Node's Bluetooth LE libraries need native builds and, on Windows, often a driver swap. Chrome and
Edge on Windows 10+ speak Bluetooth LE natively through Web Bluetooth, and Pedalasso already has
tested parsers for CSC sensors and FTMS bikes.

## Decision

The dashboard page connects to the sensor with Web Bluetooth (parsers adapted from Pedalasso's
`race-core/ble-parse.js`) and posts the cadence to the bridge four times a second. ANT+ stays a
native source in the bridge, through the optional `incyclist-ant-plus` package, as in Pedalasso.

## Consequences

- No native module for the common case; `pnpm install` works on any Windows PC.
- The dashboard tab must stay open while riding. If it closes, the bridge marks the sensor as
  silent within three seconds and CJ coasts.
- The HTTP API accepts commands only as JSON from a localhost origin.
