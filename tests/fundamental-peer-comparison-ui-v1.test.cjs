'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const source=fs.readFileSync(require('node:path').resolve(__dirname,'../fundamental-peer-comparison-ui-v1.js'),'utf8');
test('peer comparison UI is local-only and exposes no network transport',()=>{
 assert.ok(source.includes('file.text()'));
 assert.ok(source.includes('MAX_BYTES'));
 assert.ok(source.includes('sahamban.fundamental.peer-group.v1'));
 assert.ok(!source.includes('fetch(')&&!source.includes('XMLHttpRequest')&&!source.includes('sendBeacon'));
});
