'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const source=fs.readFileSync(require.resolve('../broker-import.js'),'utf8');
test('broker bulk transfer keeps existing risk limits and requires explicit limits for new symbols',()=>{
 assert.match(source,/const rows=preview\.map\(h=>\(\{h,old:existing\.get\(normal\(h\.symbol\)\)\|\|null\}\)\)/);
 assert.match(source,/const stop=old\?\.stop\?\?/);
 assert.match(source,/const target=old\?\.target\?\?/);
 assert.match(source,/حد ضرر و حد سود واقعی/);
 assert.match(source,/parsePortfolio\(data\)/);
 assert.match(source,/el\('portfolioData'\)\.dispatchEvent\(new Event\('input'/);
});
test('bulk transfer preserves risk symbols not present in broker holdings',()=>{
 assert.match(source,/for\(const p of existing\.values\(\)\)if\(!rows\.some/);
});
test('bulk transfer does not invent stop or target values',()=>{
 assert.doesNotMatch(source,/stop\s*[:=]\s*(?:0|[0-9]{2,})\s*[,;]/);
 assert.doesNotMatch(source,/target\s*[:=]\s*(?:0|[0-9]{2,})\s*[,;]/);
});
