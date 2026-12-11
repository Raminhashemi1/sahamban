'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const html = fs.readFileSync('codal-mobile-origin-test.html', 'utf8');
const scripts = [...html.matchAll(/<script>([\\s\\S]*?)<\\/script>/gi)];
test('mobile-origin probe JavaScript parses and has no external script dependency', () => {
  assert.equal(scripts.length, 1);
  assert.doesNotThrow(() => new vm.Script(scripts[0][1]));
  assert.doesNotMatch(html, /<script\\s+src=/i);
});
test('probe is read-only, fixed-host, bounded and does not touch portfolio or browser storage', () => {
  assert.ok(html.includes("const HOSTS=['https://cdn.tsetmc.com','https://cdn10.tsetmc.com']"));
  assert.ok(html.includes("method:'GET'"));
  assert.ok(html.includes("mode:'cors'"));
  assert.ok(html.includes("credentials:'omit'"));
  assert.ok(html.includes("redirect:'error'"));
  assert.ok(html.includes('MAX_FILE=15728640'));
  assert.ok(html.includes('GetInstrumentSearch/'));
  assert.ok(html.includes('GetPreparedDataByInsCode/50/'));
  assert.ok(html.includes('GetFileAttachmentByTracingNo/'));
  assert.ok(html.includes('GetAttachmentContentFileByTracingNoAndRowOrder/'));
  assert.ok(html.includes("b[i]===v"));
  assert.doesNotMatch(html, /localStorage|sessionStorage|sendBeacon|XMLHttpRequest|method:\\s*['\"](?:POST|PUT|DELETE)/i);
  assert.doesNotMatch(html, /https?:\\/\\/(?!cdn(?:10)?\\.tsetmc\\.com)/i);
});
