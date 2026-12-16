import test from 'node:test';
import assert from 'node:assert/strict';
import { verifyIranDockerApp, verifyLiaraAppStopped } from './liara-preflight.mjs';

const appName = 'sahamban-codal-relay';
const planId = 'g2-iran-small';
const iranPlans = [{ Plan: planId }];

function app(overrides = {}) {
  return { Name: appName, Platform: 'docker', planID: planId, Scale: 0, ...overrides };
}

test('Iran preflight accepts exactly one stopped Docker app on an allowlisted Iran plan', () => {
  assert.deepEqual(
    verifyIranDockerApp([app()], iranPlans, appName),
    { name: appName, plan: planId, scale: 0 }
  );
});

test('Iran preflight accepts documented lower-case aliases and a numeric zero string', () => {
  assert.deepEqual(
    verifyIranDockerApp(
      [{ name: appName, platform: 'Docker', plan: planId, scale: '0' }],
      [{ plan: planId }],
      appName
    ),
    { name: appName, plan: planId, scale: 0 }
  );
});

test('Iran preflight rejects malformed input, missing apps and ambiguous app names', () => {
  assert.throws(() => verifyIranDockerApp({}, iranPlans, appName), /LIARA_PREFLIGHT_INPUT_INVALID/);
  assert.throws(() => verifyIranDockerApp([], iranPlans, appName), /LIARA_APP_NOT_FOUND_OR_AMBIGUOUS/);
  assert.throws(() => verifyIranDockerApp([app(), app()], iranPlans, appName), /LIARA_APP_NOT_FOUND_OR_AMBIGUOUS/);
});

test('Iran preflight rejects non-Docker apps and plans not verified as Iran plans', () => {
  assert.throws(() => verifyIranDockerApp([app({ Platform: 'node' })], iranPlans, appName), /LIARA_APP_PLATFORM_NOT_DOCKER/);
  assert.throws(() => verifyIranDockerApp([app({ planID: 'unknown-plan' })], iranPlans, appName), /LIARA_APP_PLAN_NOT_VERIFIED_AS_IRAN/);
  assert.throws(() => verifyIranDockerApp([app({ planID: '' })], iranPlans, appName), /LIARA_APP_PLAN_NOT_VERIFIED_AS_IRAN/);
});

test('Iran preflight rejects nonzero, missing, null, empty and whitespace-only scale values', () => {
  for (const scale of [1, '1', undefined, null, '', '   ', 'not-a-number', false, true, [], {}]) {
    assert.throws(
      () => verifyIranDockerApp([app({ Scale: scale, scale: undefined })], iranPlans, appName),
      /LIARA_APP_MUST_BE_STOPPED_BEFORE_PILOT/
    );
  }
});

test('stop verification accepts only an explicit zero scale', () => {
  assert.deepEqual(verifyLiaraAppStopped([app()], appName), { name: appName, scale: 0 });
  assert.deepEqual(verifyLiaraAppStopped([app({ Scale: '0' })], appName), { name: appName, scale: 0 });
});

test('stop verification rejects missing or ambiguous app records', () => {
  assert.throws(() => verifyLiaraAppStopped({}, appName), /LIARA_STOP_VERIFY_INPUT_INVALID/);
  assert.throws(() => verifyLiaraAppStopped([], appName), /LIARA_APP_NOT_FOUND_OR_AMBIGUOUS/);
  assert.throws(() => verifyLiaraAppStopped([app(), app()], appName), /LIARA_APP_NOT_FOUND_OR_AMBIGUOUS/);
});

test('stop verification rejects nonzero, missing, null, empty and whitespace-only scale values', () => {
  for (const scale of [1, '1', undefined, null, '', '   ', 'not-a-number', false, true, [], {}]) {
    assert.throws(
      () => verifyLiaraAppStopped([app({ Scale: scale, scale: undefined })], appName),
      /LIARA_APP_STOP_NOT_CONFIRMED/
    );
  }
});
