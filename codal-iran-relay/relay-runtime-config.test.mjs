import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveRelayRoot } from './relay-runtime-config.mjs';

test('uses an explicit HTTPS relay origin without requiring Liara configuration', () => {
  assert.equal(resolveRelayRoot({
    CODAL_RELAY_URL: 'https://sahamban-codal-relay.nsincloud.ir/',
    CODAL_RELAY_TOKEN: 'not-read-here'
  }), 'https://sahamban-codal-relay.nsincloud.ir');
});

test('rejects non-HTTPS, credentialed, path, query and fragment relay URLs', () => {
  for (const CODAL_RELAY_URL of [
    'http://relay.nsincloud.ir',
    'https://user:pass@relay.nsincloud.ir',
    'https://relay.nsincloud.ir/v1',
    'https://relay.nsincloud.ir?x=1',
    'https://relay.nsincloud.ir/#fragment',
    'not a URL'
  ]) {
    assert.throws(() => resolveRelayRoot({ CODAL_RELAY_URL }));
  }
});

test('retains the legacy Liara fallback for existing pilot callers', () => {
  assert.equal(resolveRelayRoot({
    LIARA_APP_NAME: 'sahamban-codal-relay'
  }), 'https://sahamban-codal-relay.liara.run');
});

test('fails closed when no valid relay origin is configured', () => {
  assert.throws(
    () => resolveRelayRoot({}),
    /CODAL_RELAY_URL_OR_LIARA_APP_NAME_REQUIRED/
  );
});
