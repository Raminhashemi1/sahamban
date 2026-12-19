'use strict';

const test=require('node:test');
const assert=require('node:assert/strict');
const {normalize,isIsoDate,normalizeAgahHistoryRows,parseAgahCandle,summarizeCandleRows}=require('./live-broker-market-connectivity.cjs');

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

test('summarizes only bounded first/last intraday candle samples and time fields',()=>{
 const rows=[
  {dateTime:'2026-12-16T09:00:00',open:5900,close:5920,meta:{x:1}},
  {dateTime:'2026-12-16T12:25:00',open:5980,close:6000,volume:120}
 ];
 const result=summarizeCandleRows(rows);
 assert.equal(result.count,2);
 assert.equal(result.first.dateTime,'2026-12-16T09:00:00');
 assert.equal(result.last.close,6000);
 assert.equal(result.lastCandle,null);
 assert.deepEqual(result.lastTimeFields,{dateTime:'2026-12-16T12:25:00'});
 assert.equal(result.last.meta,undefined);
 const parsedCandles=summarizeCandleRows(['09:00|6030','12:30|5880']);
 assert.equal(parsedCandles.count,2);
 assert.deepEqual(parsedCandles.lastCandle,{time:'12:30',closePriceRial:5880});
 assert.deepEqual(summarizeCandleRows(null),{count:0,first:null,last:null,lastCandle:null,lastTimeFields:{}});
 assert.deepEqual(parseAgahCandle('12:30|5880'),{time:'12:30',closePriceRial:5880});
 assert.equal(parseAgahCandle('bad'),null);
 assert.equal(parseAgahCandle('25:61|0'),null);
});
