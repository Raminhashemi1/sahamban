'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const probe = fs.readFileSync('tests/tsetmc-worker-live-v1.cjs', 'utf8');
const workflow = fs.readFileSync('.github/workflows/smoke-tests.yml', 'utf8');
const diagnosticWorkflow = fs.readFileSync('.github/workflows/cloudflare-worker-upstream-diagnostic.yml', 'utf8');

test('TSETMC Worker probe uses only the deployed fixed public read-only route', () => {
  assert.match(probe, /https:\/\/sahamban-pro-pilot\.rhashemi284\.workers\.dev\/api\/v1\/public\/tsetmc/);
  assert.match(probe, /resource: 'instrument-search'/);
  assert.match(probe, /resource: 'closing-price'/);
  assert.match(probe, /resource: 'daily-history'/);
  assert.doesNotMatch(probe, /cdn\.tsetmc\.com|cdn10\.tsetmc\.com/);
});

test('TSETMC Worker probe supplies the exact PWA Origin and verifies CORS response', () => {
  assert.match(probe, /https:\/\/raminhashemi1\.github\.io/);
  assert.match(probe, /Origin: PWA_ORIGIN/);
  assert.match(probe, /access-control-allow-origin/);
});

test('TSETMC Worker probe is GET-only and does not access user storage or holdings', () => {
  assert.match(probe, /method: 'GET'/);
  assert.match(probe, /redirect: 'error'/);
  assert.doesNotMatch(probe, /method:\s*['"](?:POST|PUT|PATCH|DELETE)['"]/i);
  assert.doesNotMatch(probe, /localStorage|sessionStorage|indexedDB/i);
});

test('TSETMC Worker probe requires exact instrument identity, unique dated history and fresh quote', () => {
  assert.match(probe, /quality\.normalizeSymbol/);
  assert.match(probe, /candidateCount/);
  assert.match(probe, /quality\.normalizeDailyHistory/);
  assert.match(probe, /parseExactIdentityJson/);
  assert.match(probe, /exactCode\(quote\.insCode\) !== instrumentId/);
  assert.match(probe, /historyPayload\.closingPriceDaily\.some/);
  assert.match(probe, /classifyTehranQuoteFreshness/);
  assert.match(probe, /WORKER_QUOTE_HISTORY_FRESH_MATCH/);
  assert.match(probe, /UNVERIFIED_HISTORY_NOT_PUBLISHED/);
  assert.match(probe, /upstreamCauseCode: error\.details\?\.causeCode/);
  assert.match(probe, /upstreamErrorName: error\.details\?\.errorName/);
  assert.match(probe, /workerDiagnostics: typeof error\.details\?\.networkCategory/);
  assert.match(probe, /UNAVAILABLE_OR_LEGACY/);
});

test('push/PR smoke keeps the Worker contract test offline and leaves live probing explicit', () => {
  assert.match(workflow, /node --check tests\/tsetmc-worker-live-v1\.cjs/);
  assert.match(workflow, /node --test tests\/tsetmc-worker-live-v1\.test\.cjs/);
  assert.doesNotMatch(workflow, /node tests\/tsetmc-worker-live-v1\.cjs/);
  assert.doesNotMatch(workflow, /sahamban-tsetmc-worker-live-v1-outcome/);
  assert.doesNotMatch(workflow, /test-artifacts\/tsetmc-worker-live-v1\.json/);
  assert.match(diagnosticWorkflow, /workflow_dispatch:/);
});
