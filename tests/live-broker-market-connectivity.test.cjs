'use strict';

const test=require('node:test');
const assert=require('node:assert/strict');
const {normalize,isIsoDate,normalizeAgahHistoryRows}=require('./live-broker-market-connectivity.cjs');

test('normalizes Persian symbols and invisible spacing for exact identity matching',()=>{
 assert.equal(normalize(' فولاد\u200c'),normalize('فولاد'));
 assert.equal(normalize('ك'),normalize('ک'));
});

test('accepts only real ISO calendar dates and sorts Agah history chronologically',()=>{
 assert.equal(isIsoDate('2026-12-15'),true);
 assert.equal(isIsoDate('2026-02-30'),false);
 assert.equal(isIsoDate('1405/09/24'),false);
 const result=normalizeAgahHistoryRows([
  {dateOnly:'2026-12-16',closePrice:6000},
  {dateOnly:'invalid',closePrice:1},
  {dateOnly:'2026-12-15',closePrice:5950},
  {dateOnly:'2026-12-16',closePrice:6001}
 ]);
 assert.deepEqual(result.rows.map(row=>row.dateOnly),['2026-12-15','2026-12-16','2026-12-16']);
 assert.equal(result.invalidDateRowCount,1);
 assert.equal(result.duplicateDateCount,1);
});

test('preserves no-row response as an explicit empty normalized history',()=>{
 assert.deepEqual(normalizeAgahHistoryRows({data:[]}),{rows:[],invalidDateRowCount:0,duplicateDateCount:0});
});
