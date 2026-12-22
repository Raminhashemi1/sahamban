'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const quality=require('../market-data-quality-v1.js');

test('Module 16 sorts dated CSV rows and exposes whether source order changed',()=>{
 const rows=quality.parsePriceCsv(['date,close','2026-12-03,1003','2026-12-01,1001','2026-12-02,1002'].join('\n'),{minRows:1});
 assert.deepEqual(rows.map(row=>row.close),[1001,1002,1003]);
 assert.equal(rows.hasDateColumn,true);
 assert.equal(rows.dateSorted,true);
});

test('Module 16 preserves manual order without inventing dates',()=>{
 const rows=quality.parsePriceCsv('1001\n1002\n1003',{minRows:1});
 assert.deepEqual(rows.map(row=>row.close),[1001,1002,1003]);
 assert.equal(rows.hasDateColumn,false);
 assert.equal(rows.dateSorted,false);
});

test('Module 16 rejects adjusted-close-only data and malformed CSV rows fail closed',()=>{
 assert.throws(()=>quality.parsePriceCsv(['date,Adj Close',...Array.from({length:15},(_,i)=>'202612'+String(i+1).padStart(2,'0')+','+(1000+i))].join('\n'),{minRows:1}),/PRICE_CSV_ADJUSTED_CLOSE_BASIS_UNVERIFIED/);
 assert.throws(()=>quality.parsePriceCsv('date,close\n20261201,1,234',{minRows:1}),/PRICE_CSV_COLUMN_COUNT_MISMATCH/);
});

test('Module 16 app and offline cache use the shared validator and provenance UI',()=>{
 const app=fs.readFileSync('app.js','utf8'),index=fs.readFileSync('index.html','utf8'),sw=fs.readFileSync('sw.js','utf8');
 assert.match(app,/SahambanMarketDataQualityV1/);
 assert.match(app,/function readHistoryFile\(file\)/);
 assert.match(app,/ردیف‌ها بر اساس ستون تاریخ از قدیم به جدید مرتب شدند/);
 assert.match(index,/id="historyFileStatus"/);
 assert.match(index,/market-data-quality-v1\.js\?v=1\.5/);
 assert.match(sw,/market-data-quality-v1\.js\?v=1\.5/);
 assert.match(sw,/app\.js\?v=152\.13/);
});
