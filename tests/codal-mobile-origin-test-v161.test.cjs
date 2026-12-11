'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const html = fs.readFileSync('codal-mobile-origin-test.html', 'utf8');
const start = html.indexOf('<script>');
const end = html.indexOf('</script>', start);
const script = start >= 0 && end > start ? html.slice(start + 8, end) : '';

test('mobile-origin probe JavaScript parses and has no external script dependency', () => {
  assert.ok(start >= 0 && end > start, 'one inline script must exist');
  assert.doesNotThrow(() => new vm.Script(script));
  assert.equal(html.includes('<script src='), false);
});
test('probe is read-only, fixed-host, bounded and does not touch portfolio or browser storage', () => {
  for (const required of [
    "const HOSTS=['https://cdn.tsetmc.com','https://cdn10.tsetmc.com']",
    "method:'GET'", "mode:'cors'", "credentials:'omit'", "redirect:'error'",
    "headers:{Accept:json?'application/json':'*/*'}",
    'MAX_FILE=15728640', 'GetInstrumentSearch/', 'GetPreparedDataByInsCode/50/',
    'GetFileAttachmentByTracingNo/', 'GetAttachmentContentFileByTracingNoAndRowOrder/',
    'b[i]===v'
  ]) assert.ok(html.includes(required), 'missing required safety/route marker: ' + required);
  for (const forbidden of ['localStorage', 'sessionStorage', 'sendBeacon', 'XMLHttpRequest',
    "method:'POST'", "method:'PUT'", "method:'DELETE'"]) {
    assert.equal(html.includes(forbidden), false, 'forbidden browser/data operation: ' + forbidden);
  }
  assert.equal(html.includes('https://search.codal.ir'), false);
  assert.equal(html.includes('https://www.codal.ir'), false);
});
