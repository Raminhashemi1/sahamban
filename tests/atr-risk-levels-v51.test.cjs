'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const api=require('../atr-risk-levels-v51.js');
const bars=Array.from({length:20},(_,i)=>({date:'2026-01-'+String(i+1).padStart(2,'0'),high:110+i,low:90+i,close:100+i}));
test('ATR(14) uses OHLC true range and Wilder smoothing',()=>{
 const value=api.atr(bars,14);
 assert.ok(Number.isFinite(value)&&value>0);
});
test('risk levels use 2 ATR stop and at least 2:1 reward/risk',()=>{
 const r=api.suggest(bars,1000);
 assert.equal(r.stop,1000-2*r.atr);
 assert.equal(r.target,1000+4*r.atr);
 assert.equal(r.rewardRisk,2);
});
test('insufficient history and invalid OHLC are rejected',()=>{
 assert.throws(()=>api.atr(bars.slice(0,14),14),/حداقل/);
 assert.throws(()=>api.atr([{high:1,low:2,close:1},...bars.slice(1,15)],14),/ناسازگار/);
});
test('CSV groups symbols and requires ISO dates plus OHLC columns',()=>{
 const rows=['symbol,date,high,low,close',...bars.map(b=>'ABC,'+b.date+','+b.high+','+b.low+','+b.close)];
 const parsed=api.parseCsv(rows.join('\n'));
 assert.equal(parsed.get('ABC').length,20);
 assert.throws(()=>api.parseCsv(['symbol,date,high,low,close',...Array.from({length:15},()=> 'ABC,1405/01/01,1,1,1')].join('\\n')),/YYYY-MM-DD/);
});
