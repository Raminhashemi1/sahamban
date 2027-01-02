'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawnSync } = require('node:child_process');
const {
  SCHEMA,
  MAX_CAPTURE_BYTES,
  parseArgs,
  auditCaptureBuffer,
  readPrivateCaptureFile,
  exitCodeForReport
} = require('../tools/audit-tse-industry-capture-v1.cjs');

const RETRIEVED_AT = '2026-12-30T12:30:00+03:30';

function row(patch = {}) {
  return {
    instrumentId: 'IRO1FOLD0001',
    instrumentName: 'فولاد',
    companyNamePersian: 'فولاد مبارکه اصفهان',
    industryid: 31,
    industryname: 'فلزات اساسی',
    industrysubid: 3101,
    industrysubname: 'تولید فولاد',
    marketid: 20,
    marketname: 'بورس',
    markettypeid: 1,
    markettypename: 'بازار نقد',
    stateid: 1,
    statename: 'مجاز',
    ...patch
  };
}

function captureBuffer(items = [row()]) {
  return Buffer.from(JSON.stringify({ Items: items }) + '\n', 'utf8');
}

function metadata(patch = {}) {
  return { retrievedAt: RETRIEVED_AT, sourceUpdatedAt: null, ...patch };
}

test('requires a local input path and an explicit timezone-aware retrieval timestamp', () => {
  assert.throws(() => parseArgs([]), /INPUT_PATH_REQUIRED/);
  assert.throws(() => parseArgs(['--input', 'capture.json']), /RETRIEVED_AT_REQUIRED/);
  assert.throws(() => parseArgs(['--input', 'capture.json', '--retrieved-at']), /ARGUMENT_VALUE_REQUIRED/);
  assert.throws(() => parseArgs(['--input', 'a', '--input', 'b', '--retrieved-at', RETRIEVED_AT]), /DUPLICATE_ARGUMENT/);
  assert.throws(() => parseArgs(['--input', 'a', '--retrieved-at', RETRIEVED_AT, '--unknown', 'x']), /UNKNOWN_ARGUMENT/);
  assert.deepEqual(parseArgs(['--input', 'capture.json', '--retrieved-at', RETRIEVED_AT]), {
    inputPath: 'capture.json', retrievedAt: RETRIEVED_AT, sourceUpdatedAt: null
  });
});

test('computes SHA-256 from the exact raw bytes and passes that digest into normalization', () => {
  const bytes = captureBuffer();
  const report = auditCaptureBuffer(bytes, metadata());
  const expected = crypto.createHash('sha256').update(bytes).digest('hex');
  assert.equal(report.schema, SCHEMA);
  assert.equal(report.status, 'NORMALIZED_REVIEW_ONLY');
  assert.equal(report.capture.sha256, expected);
  assert.equal(report.capture.byteLength, bytes.length);
  assert.equal(report.capture.sha256ComputedFromExactInputBytes, true);
  assert.equal(report.normalization.source.responseSha256, expected);
  assert.equal(report.normalization.source.hashVerificationStatus, 'FORMAT_ONLY_NOT_RECOMPUTED');
  assert.equal(report.capture.rawInputModified, false);
  assert.equal(report.capture.rawInputCopiedByTool, false);
});

test('keeps normalized evidence review-only and never grants peer eligibility', () => {
  const report = auditCaptureBuffer(captureBuffer(), metadata());
  assert.equal(report.acceptance.manualReviewRequired, true);
  assert.equal(report.acceptance.sourceAuthenticated, false);
  assert.equal(report.acceptance.issuerIdentityVerified, false);
  assert.equal(report.acceptance.ordinaryShareEligibilityVerified, false);
  assert.equal(report.acceptance.classificationEffectiveDateVerified, false);
  assert.equal(report.acceptance.peerUniverseEligible, false);
  assert.equal(report.acceptance.tradingSignalsEnabled, false);
  assert.equal(report.normalization.records[0].peerEligible, false);
  assert.equal(report.normalization.peerUniverseEligible, false);
  assert.equal(report.capture.transportAuthenticity, 'NOT_VERIFIED_BY_OFFLINE_TOOL');
});

test('does not echo the raw response envelope or mutate the caller buffer', () => {
  const bytes = captureBuffer();
  const before = Buffer.from(bytes);
  const report = auditCaptureBuffer(bytes, metadata());
  const serialized = JSON.stringify(report);
  assert.deepEqual(bytes, before);
  assert.equal(serialized.includes('"Items"'), false);
  assert.equal(serialized.includes('"instrumentName"'), false);
  assert.equal(serialized.includes('"companyNamePersian"'), false);
  assert.equal(serialized.includes('"industryid"'), false);
});

test('rejects empty and oversized capture buffers before parsing', () => {
  assert.equal(auditCaptureBuffer(Buffer.alloc(0), metadata()).status, 'INVALID_CAPTURE_SIZE');
  assert.equal(auditCaptureBuffer(Buffer.alloc(MAX_CAPTURE_BYTES + 1), metadata()).status, 'INVALID_CAPTURE_SIZE');
});

test('rejects malformed UTF-8 and malformed JSON with distinct error states', () => {
  const utf8 = auditCaptureBuffer(Buffer.from([0xff, 0xfe, 0x80]), metadata());
  assert.equal(utf8.status, 'INVALID_CAPTURE_UTF8');
  assert.equal(utf8.capture.sha256.length, 64);
  const json = auditCaptureBuffer(Buffer.from('{"Items":', 'utf8'), metadata());
  assert.equal(json.status, 'INVALID_CAPTURE_JSON');
  assert.equal(json.capture.sha256.length, 64);
});

test('preserves partial-row and duplicate-symbol review states as nonzero exit results', () => {
  const partial = auditCaptureBuffer(captureBuffer([
    row(),
    row({ instrumentId: 'IRO1ABCD0002', industrysubid: null })
  ]), metadata());
  assert.equal(partial.status, 'PARTIAL_NEEDS_REVIEW');
  assert.equal(exitCodeForReport(partial), 1);

  const collision = auditCaptureBuffer(captureBuffer([
    row(),
    row({ instrumentId: 'IRO1ABCD0002', instrumentName: ' فولاد ' })
  ]), metadata());
  assert.equal(collision.status, 'REVIEW_REQUIRED_SYMBOL_COLLISIONS');
  assert.equal(exitCodeForReport(collision), 1);
});

test('invalid retrieval or source-update timestamps fail closed', () => {
  const noZone = auditCaptureBuffer(captureBuffer(), metadata({ retrievedAt: '2026-12-30T12:30:00' }));
  assert.equal(noZone.status, 'INVALID_SNAPSHOT');
  assert.ok(noZone.errors.includes('RETRIEVED_AT_MUST_BE_ISO8601_WITH_TIMEZONE'));

  const badSourceTime = auditCaptureBuffer(captureBuffer(), metadata({ sourceUpdatedAt: '2026-12-30' }));
  assert.equal(badSourceTime.status, 'INVALID_SNAPSHOT');
  assert.ok(badSourceTime.errors.includes('SOURCE_UPDATED_AT_MUST_BE_ISO8601_WITH_TIMEZONE'));
});

test('returns help without attempting to open a capture', () => {
  const script = path.resolve(__dirname, '../tools/audit-tse-industry-capture-v1.cjs');
  const result = spawnSync(process.execPath, [script, '--help'], { encoding: 'utf8' });
  assert.equal(result.status, 0);
  assert.match(result.stdout, /--input/);
  assert.match(result.stdout, /no network requests/i);
});

test('runs end-to-end against a local response body without changing the source file', () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'sahamban-tse-capture-'));
  try {
    const inputPath = path.join(directory, 'market-watch-cash.json');
    const bytes = captureBuffer();
    fs.writeFileSync(inputPath, bytes);
    const script = path.resolve(__dirname, '../tools/audit-tse-industry-capture-v1.cjs');
    const result = spawnSync(process.execPath, [
      script, '--input', inputPath, '--retrieved-at', RETRIEVED_AT
    ], { encoding: 'utf8' });
    assert.equal(result.status, 0, result.stderr);
    const report = JSON.parse(result.stdout);
    assert.equal(report.status, 'NORMALIZED_REVIEW_ONLY');
    assert.equal(report.capture.sha256, crypto.createHash('sha256').update(bytes).digest('hex'));
    assert.deepEqual(fs.readFileSync(inputPath), bytes);
    assert.equal(report.acceptance.peerUniverseEligible, false);
  } finally {
    fs.rmSync(directory, { recursive: true, force: true });
  }
});

test('reads capture bytes through a non-following descriptor and rejects non-regular paths', () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'sahamban-tse-capture-fd-'));
  try {
    const actual = path.join(directory, 'actual.json');
    const link = path.join(directory, 'linked.json');
    const bytes = captureBuffer();
    fs.writeFileSync(actual, bytes);

    assert.deepEqual(readPrivateCaptureFile(actual), bytes);
    fs.symlinkSync(actual, link);
    assert.throws(
      () => readPrivateCaptureFile(link),
      error => error && error.code === 'REGULAR_NON_SYMLINK_FILE_REQUIRED'
    );
    assert.throws(
      () => readPrivateCaptureFile(directory),
      error => error && error.code === 'REGULAR_NON_SYMLINK_FILE_REQUIRED'
    );
  } finally {
    fs.rmSync(directory, { recursive: true, force: true });
  }
});

test('rejects empty and oversized on-disk capture files before reading', () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'sahamban-tse-capture-size-'));
  try {
    const empty = path.join(directory, 'empty.json');
    const oversized = path.join(directory, 'oversized.json');
    fs.writeFileSync(empty, Buffer.alloc(0));
    fs.writeFileSync(oversized, Buffer.from('x'));
    fs.truncateSync(oversized, MAX_CAPTURE_BYTES + 1);

    assert.throws(
      () => readPrivateCaptureFile(empty),
      error => error && error.code === 'CAPTURE_SIZE_OUT_OF_RANGE'
    );
    assert.throws(
      () => readPrivateCaptureFile(oversized),
      error => error && error.code === 'CAPTURE_SIZE_OUT_OF_RANGE'
    );
  } finally {
    fs.rmSync(directory, { recursive: true, force: true });
  }
});

test('rejects a capture modified between descriptor validation and byte read', () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'sahamban-tse-capture-race-'));
  const input = path.join(directory, 'capture.json');
  const originalReadFileSync = fs.readFileSync;
  let mutationInjected = false;
  try {
    fs.writeFileSync(input, captureBuffer());
    fs.readFileSync = function (fileOrFd, ...args) {
      if (typeof fileOrFd === 'number' && !mutationInjected) {
        mutationInjected = true;
        fs.appendFileSync(input, Buffer.from('tamper', 'utf8'));
      }
      return originalReadFileSync.call(fs, fileOrFd, ...args);
    };

    assert.throws(
      () => readPrivateCaptureFile(input),
      error => error && error.code === 'CAPTURE_CHANGED_DURING_READ'
    );
    assert.equal(mutationInjected, true);
  } finally {
    fs.readFileSync = originalReadFileSync;
    fs.rmSync(directory, { recursive: true, force: true });
  }
});

test('rejects symbolic links and directories as capture inputs', () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'sahamban-tse-capture-path-'));
  try {
    const actual = path.join(directory, 'actual.json');
    const link = path.join(directory, 'linked.json');
    fs.writeFileSync(actual, captureBuffer());
    fs.symlinkSync(actual, link);
    const script = path.resolve(__dirname, '../tools/audit-tse-industry-capture-v1.cjs');
    const linked = spawnSync(process.execPath, [
      script, '--input', link, '--retrieved-at', RETRIEVED_AT
    ], { encoding: 'utf8' });
    assert.equal(linked.status, 2);
    assert.match(linked.stderr, /REGULAR_NON_SYMLINK_FILE_REQUIRED/);
    const directoryInput = spawnSync(process.execPath, [
      script, '--input', directory, '--retrieved-at', RETRIEVED_AT
    ], { encoding: 'utf8' });
    assert.equal(directoryInput.status, 2);
  } finally {
    fs.rmSync(directory, { recursive: true, force: true });
  }
});

test('contains no network, browser-storage or application-persistence operations', () => {
  const source = fs.readFileSync(path.resolve(__dirname, '../tools/audit-tse-industry-capture-v1.cjs'), 'utf8');
  assert.equal(source.includes('fetch('), false);
  assert.equal(source.includes('XMLHttpRequest'), false);
  assert.equal(source.includes('sendBeacon'), false);
  assert.equal(source.includes('localStorage'), false);
  assert.equal(source.includes('indexedDB'), false);
  assert.equal(source.includes('writeFileSync'), false);
});
