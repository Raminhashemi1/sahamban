'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const source = fs.readFileSync(path.join(__dirname, 'codal-connectivity-v136.cjs'), 'utf8');

test('direct CODAL connectivity diagnostic queries the Module 3 issuer فولاد', () => {
  assert.match(source, /const SYMBOL = 'فولاد';/);
  assert.match(source, /Symbol:\\s*SYMBOL/);
  assert.match(source, /symbol:\\s*SYMBOL/);
  assert.match(source, /verifySearchMetadata\\(body,\\s*SYMBOL\\)/);
  assert.doesNotMatch(source, /ونوین/);
});

test('direct CODAL connectivity diagnostic remains read-only and does not download filings', () => {
  assert.match(source, /search\\.codal\\.ir\\/api\\/search\\/v2\\/q/);
  assert.match(source, /method:\\s*'GET'/);
  assert.match(source, /request_scope:/);
  assert.doesNotMatch(source, /GetAttachmentContentFileByTracingNoAndRowOrder/);
  assert.doesNotMatch(source, /service\\/Excel\\/GetAll/);
});
