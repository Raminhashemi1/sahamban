'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const source=fs.readFileSync(require('node:path').resolve(__dirname,'../candlestick-analysis-ui-v1.js'),'utf8');
test('candlestick UI reads bounded local JSON only and does not fetch live market data',()=>{
 assert.ok(source.includes('file.text()'));
 assert.ok(source.includes('MAX_BYTES'));
 assert.ok(source.includes('sahamban.candlestick.daily-ohlcv.v1'));
 assert.ok(!source.includes('fetch(')&&!source.includes('XMLHttpRequest')&&!source.includes('sendBeacon'));
 assert.ok(source.includes('تقویم معاملاتی تهران'));
});
