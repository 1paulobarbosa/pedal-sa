import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ConfigError, loadConfig } from '../src/config.ts';

test('config: defaults', () => {
  const config = loadConfig([], {});
  assert.equal(config.source, 'browser');
  assert.equal(config.output, 'plugin');
  assert.equal(config.httpPort, 47821);
  assert.equal(config.udpPort, 47820);
  assert.equal(config.keyScanCode, 0x11);
  assert.equal(config.toggleVk, 0x77);
  assert.equal(config.antDevice, undefined);
});

test('config: flags win over the environment', () => {
  const config = loadConfig(['--source', 'sim', '--gear', '3'], {
    PEDAL_SOURCE: 'ant',
    PEDAL_OUTPUT: 'both',
  });
  assert.equal(config.source, 'sim');
  assert.equal(config.output, 'both');
  assert.equal(config.gearRatio, 3);
});

test('config: a bad value names the flag and the variable', () => {
  assert.throws(
    () => loadConfig(['--source', 'garmin'], {}),
    (err: unknown) => err instanceof ConfigError && /--source \(PEDAL_SOURCE\)/.test(err.message),
  );
  assert.throws(() => loadConfig(['--nope'], {}), ConfigError);
});
