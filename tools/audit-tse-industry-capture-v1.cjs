'use strict';

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { TextDecoder } = require('node:util');
const adapter = require('../tse-industry-classification-v1.js');

const SCHEMA = 'sahamban.tse-capture-audit.v1';
const MAX_CAPTURE_BYTES = 16 * 1024 * 1024;
const USAGE = [
  'Usage:',
  '  node tools/audit-tse-industry-capture-v1.cjs --input <response.json> --retrieved-at <ISO-8601-with-timezone> [--source-updated-at <ISO-8601-with-timezone>]',
  '',
  'Input must be the saved JSON response body for the exact MarketWatchCash endpoint.',
  'The tool reads the file locally, computes SHA-256 over its exact bytes, and writes',
  'a normalized review report to stdout. It makes no network requests and never',
  'modifies, copies, or deletes the input file. Keep raw captures and reports private.',
  '',
  'A successful normalization is NOT source authentication or peer-universe approval.'
].join('\n');

function parseArgs(argv) {
  const values = {};
  const allowed = new Set(['--input', '--retrieved-at', '--source-updated-at']);
  for (let index = 0; index < argv.length; index += 1) {
    const key = argv[index];
    if (key === '--help' || key === '-h') return { help: true };
    if (!allowed.has(key)) throw new Error('UNKNOWN_ARGUMENT');
    if (Object.prototype.hasOwnProperty.call(values, key)) throw new Error('DUPLICATE_ARGUMENT');
    const value = argv[index + 1];
    if (typeof value !== 'string' || value.length === 0 || value.startsWith('--')) {
      throw new Error('ARGUMENT_VALUE_REQUIRED');
    }
    values[key] = value;
    index += 1;
  }
  if (!values['--input']) throw new Error('INPUT_PATH_REQUIRED');
  if (!values['--retrieved-at']) throw new Error('RETRIEVED_AT_REQUIRED');
  return {
    inputPath: values['--input'],
    retrievedAt: values['--retrieved-at'],
    sourceUpdatedAt: values['--source-updated-at'] || null
  };
}

function errorReport(status, errors, capture = null) {
  return {
    schema: SCHEMA,
    status,
    errors: [...new Set(errors)],
    capture,
    normalization: null,
    acceptance: {
      manualReviewRequired: true,
      sourceAuthenticated: false,
      issuerIdentityVerified: false,
      ordinaryShareEligibilityVerified: false,
      classificationEffectiveDateVerified: false,
      peerUniverseEligible: false,
      tradingSignalsEnabled: false
    }
  };
}

function auditCaptureBuffer(buffer, metadata) {
  if (!Buffer.isBuffer(buffer)) return errorReport('INVALID_CAPTURE_INPUT', ['BUFFER_REQUIRED']);
  if (buffer.length === 0) return errorReport('INVALID_CAPTURE_SIZE', ['EMPTY_CAPTURE']);
  if (buffer.length > MAX_CAPTURE_BYTES) {
    return errorReport('INVALID_CAPTURE_SIZE', ['CAPTURE_EXCEEDS_MAX_BYTES']);
  }

  const capture = {
    sourceUrl: adapter.SOURCE_URL,
    retrievedAt: metadata && metadata.retrievedAt,
    sourceUpdatedAt: metadata && metadata.sourceUpdatedAt ? metadata.sourceUpdatedAt : null,
    byteLength: buffer.length,
    sha256: crypto.createHash('sha256').update(buffer).digest('hex'),
    sha256ComputedFromExactInputBytes: true,
    rawInputModified: false,
    rawInputCopiedByTool: false,
    transportAuthenticity: 'NOT_VERIFIED_BY_OFFLINE_TOOL'
  };

  let text;
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(buffer);
  } catch {
    return errorReport('INVALID_CAPTURE_UTF8', ['CAPTURE_MUST_BE_VALID_UTF8'], capture);
  }

  let payload;
  try {
    payload = JSON.parse(text);
  } catch {
    return errorReport('INVALID_CAPTURE_JSON', ['CAPTURE_JSON_PARSE_FAILED'], capture);
  }

  const normalization = adapter.normalizeMarketWatchCash(payload, {
    sourceUrl: adapter.SOURCE_URL,
    retrievedAt: capture.retrievedAt,
    sourceUpdatedAt: capture.sourceUpdatedAt,
    responseSha256: capture.sha256
  });

  return {
    schema: SCHEMA,
    status: normalization.status,
    errors: normalization.errors || [],
    capture,
    normalization,
    acceptance: {
      manualReviewRequired: true,
      sourceAuthenticated: false,
      issuerIdentityVerified: false,
      ordinaryShareEligibilityVerified: false,
      classificationEffectiveDateVerified: false,
      peerUniverseEligible: false,
      tradingSignalsEnabled: false
    }
  };
}

function exitCodeForReport(report) {
  if (report.status === 'NORMALIZED_REVIEW_ONLY') return 0;
  if (report.status === 'PARTIAL_NEEDS_REVIEW' ||
      report.status === 'REVIEW_REQUIRED_SYMBOL_COLLISIONS') return 1;
  return 2;
}

function captureFileError(code) {
  const error = new Error(code);
  error.code = code;
  return error;
}

function readPrivateCaptureFile(filePath) {
  const absolutePath = path.resolve(filePath);
  if (typeof fs.constants.O_NOFOLLOW !== 'number') {
    throw captureFileError('NOFOLLOW_NOT_SUPPORTED');
  }

  let fd;
  try {
    try {
      const flags = fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW | (fs.constants.O_NONBLOCK || 0);
      fd = fs.openSync(absolutePath, flags);
    } catch (error) {
      if (error && error.code === 'ELOOP') {
        throw captureFileError('REGULAR_NON_SYMLINK_FILE_REQUIRED');
      }
      throw error;
    }

    const before = fs.fstatSync(fd, { bigint: true });
    if (!before.isFile()) throw captureFileError('REGULAR_NON_SYMLINK_FILE_REQUIRED');
    if (before.size === 0n || before.size > BigInt(MAX_CAPTURE_BYTES)) {
      throw captureFileError('CAPTURE_SIZE_OUT_OF_RANGE');
    }

    const buffer = fs.readFileSync(fd);
    const after = fs.fstatSync(fd, { bigint: true });
    if (!after.isFile() ||
        after.dev !== before.dev ||
        after.ino !== before.ino ||
        after.size !== before.size ||
        after.mtimeNs !== before.mtimeNs ||
        after.ctimeNs !== before.ctimeNs ||
        BigInt(buffer.length) !== before.size) {
      throw captureFileError('CAPTURE_CHANGED_DURING_READ');
    }
    return buffer;
  } finally {
    if (fd !== undefined) fs.closeSync(fd);
  }
}

function main(argv, io = process) {
  let args;
  try {
    args = parseArgs(argv);
  } catch (error) {
    io.stderr.write(JSON.stringify({ status: 'INVALID_ARGUMENTS', error: error.message }) + '\n');
    return 2;
  }
  if (args.help) {
    io.stdout.write(USAGE + '\n');
    return 0;
  }

  let buffer;
  try {
    buffer = readPrivateCaptureFile(args.inputPath);
  } catch (error) {
    const code = error.code || 'IO_ERROR';
    if (code === 'REGULAR_NON_SYMLINK_FILE_REQUIRED') {
      io.stderr.write(JSON.stringify({ status: 'INVALID_CAPTURE_FILE', error: code }) + '\n');
    } else if (code === 'CAPTURE_SIZE_OUT_OF_RANGE') {
      io.stderr.write(JSON.stringify({ status: 'INVALID_CAPTURE_SIZE', error: code }) + '\n');
    } else {
      io.stderr.write(JSON.stringify({ status: 'CAPTURE_READ_FAILED', error: code }) + '\n');
    }
    return 2;
  }

  const report = auditCaptureBuffer(buffer, args);
  io.stdout.write(JSON.stringify(report, null, 2) + '\n');
  return exitCodeForReport(report);
}

if (require.main === module) {
  process.exitCode = main(process.argv.slice(2));
}

module.exports = Object.freeze({
  SCHEMA,
  MAX_CAPTURE_BYTES,
  USAGE,
  parseArgs,
  auditCaptureBuffer,
  readPrivateCaptureFile,
  exitCodeForReport,
  main
});
