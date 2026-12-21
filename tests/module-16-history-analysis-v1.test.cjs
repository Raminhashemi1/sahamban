'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { parsePrices } = require('../market-history-analysis-v1.js');

test('manual price lines preserve oldest-to-newest order and Persian digits', () => {
  const raw = Array.from({ length: 15 }, (_, i) => String(1000 + i).replace(/[0-9]/g, d => '۰۱۲۳۴۵۶۷۸۹'[Number(d)])).join('\n');
  const result = parsePrices(raw);
  assert.deepEqual(result.values, Array.from({ length: 15 }, (_, i) => 1000 + i));
  assert.equal(result.hasDateColumn, false);
  assert.equal(result.dateSorted, false);
});

test('Gregorian CSV dates sort rows oldest-to-newest when source rows are reversed', () => {
  const rows = ['date,close,note'];
  for (let day = 15; day >= 1; day--) rows.push('2026-12-' + String(day).padStart(2, '0') + ',' + (1000 + day) + ',"note, ' + day + '"');
  const result = parsePrices(rows.join('\n'));
  assert.deepEqual(result.values, Array.from({ length: 15 }, (_, i) => 1001 + i));
  assert.equal(result.hasDateColumn, true);
  assert.equal(result.dateSorted, true);
  assert.equal(result.calendar, 'gregorian');
});

test('semicolon CSV accepts grouped prices and sorts Jalali dates', () => {
  const rows = ['تاریخ;قیمت پایانی'];
  for (let day = 24; day >= 10; day--) rows.push('۱۴۰۵/۰۹/' + String(day).padStart(2, '0') + ';' + (5000 + day).toLocaleString('en-US'));
  const result = parsePrices(rows.join('\n'));
  assert.deepEqual(result.values, Array.from({ length: 15 }, (_, i) => 5010 + i));
  assert.equal(result.calendar, 'jalali');
  assert.equal(result.dateSorted, true);
});

test('Jalali leap-year end date is accepted and non-leap Esfand 30 is rejected', () => {
  const leap = ['date,close', '1403/12/30,1000'];
  for (let i = 0; i < 14; i++) leap.push('1403/12/' + String(29 - i).padStart(2, '0') + ',' + (1001 + i));
  assert.equal(parsePrices(leap.join('\n')).values.length, 15);
  const nonLeap = ['date,close', '1404/12/30,1000'];
  for (let i = 0; i < 14; i++) nonLeap.push('1404/12/' + String(29 - i).padStart(2, '0') + ',' + (1001 + i));
  assert.throws(() => parsePrices(nonLeap.join('\n')), /تاریخ شمسی نامعتبر/);
});

test('duplicate dates and mixed Jalali/Gregorian calendars fail closed', () => {
  const duplicate = ['date,close'];
  for (let i = 0; i < 15; i++) duplicate.push('2026-12-01,' + (1000 + i));
  assert.throws(() => parsePrices(duplicate.join('\n')), /تاریخ تکراری/);
  const mixed = ['date,close', '1405/09/01,1000', '2026-12-02,1001'];
  for (let i = 0; i < 13; i++) mixed.push('1405/09/' + String(i + 2).padStart(2, '0') + ',' + (1002 + i));
  assert.throws(() => parsePrices(mixed.join('\n')), /شمسی و میلادی/);
});

test('invalid dates, missing close values, malformed quoting and unquoted grouping fail closed', () => {
  const invalidDate = ['date,close', '2026-02-30,1000'];
  for (let i = 0; i < 14; i++) invalidDate.push('2026-03-' + String(i + 1).padStart(2, '0') + ',' + (1001 + i));
  assert.throws(() => parsePrices(invalidDate.join('\n')), /تاریخ میلادی نامعتبر/);
  const blankClose = ['date,close'];
  for (let i = 0; i < 15; i++) blankClose.push('2026-12-' + String(i + 1).padStart(2, '0') + ',' + (i ? 1000 + i : ''));
  assert.throws(() => parsePrices(blankClose.join('\n')), /قیمت خالی/);
  const malformed = ['date,close'];
  for (let i = 0; i < 14; i++) malformed.push('2026-12-' + String(i + 1).padStart(2, '0') + ',' + (1000 + i));
  malformed.push('2026-12-15,"unfinished');
  assert.throws(() => parsePrices(malformed.join('\n')), /نقل‌قول ناقص/);
  const unquoted = ['date,close'];
  for (let i = 0; i < 15; i++) unquoted.push('2026-12-' + String(i + 1).padStart(2, '0') + ',5,' + (900 + i));
  assert.throws(() => parsePrices(unquoted.join('\n')), /تعداد ستون‌های سطر/);
});

test('TSEDB-scale 4,040-row history is accepted and chronologically sorted', () => {
  const rows = ['date,close'];
  const start = Date.UTC(2010, 0, 1);
  for (let i = 4039; i >= 0; i--) {
    const date = new Date(start + i * 86400000).toISOString().slice(0, 10);
    rows.push(date + ',' + (1000 + i));
  }
  const result = parsePrices(rows.join('\n'));
  assert.equal(result.count, 4040);
  assert.equal(result.values[0], 1000);
  assert.equal(result.values.at(-1), 5039);
  assert.equal(result.dateSorted, true);
});

test('multi-column CSV without a recognized close header is rejected', () => {
  const rows = ['date,value'];
  for (let i = 0; i < 15; i++) rows.push('2026-12-' + String(i + 1).padStart(2, '0') + ',' + (1000 + i));
  assert.throws(() => parsePrices(rows.join('\n')), /ستون close یا قیمت پایانی/);
});

test('ambiguous close/adjclose and duplicate date columns fail closed', () => {
  const ambiguousClose = ['date,close,adjclose'];
  for (let i = 0; i < 15; i++) {
    ambiguousClose.push('2026-12-' + String(i + 1).padStart(2, '0') + ',' + (1000 + i) + ',' + (2000 + i));
  }
  assert.throws(() => parsePrices(ambiguousClose.join('\n')), /بیش از یک ستون قیمت پایانی/);

  const ambiguousDate = ['date,marketdate,close'];
  for (let i = 0; i < 15; i++) {
    const date = '2026-12-' + String(i + 1).padStart(2, '0');
    ambiguousDate.push(date + ',' + date + ',' + (1000 + i));
  }
  assert.throws(() => parsePrices(ambiguousDate.join('\n')), /بیش از یک ستون تاریخ/);
});

test('minimum and maximum history sizes are enforced', () => {
  assert.throws(() => parsePrices('1\n2\n3'), /حداقل ۱۵/);
  const tooMany = Array.from({ length: 20001 }, (_, i) => String(i + 1)).join('\n');
  assert.throws(() => parsePrices(tooMany), /۲۰ هزار/);
});

test('module 16 is wired to the offline parser and describes the real CSV workflow', () => {
  const root = path.join(__dirname, '..');
  const index = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
  const hub = fs.readFileSync(path.join(root, 'module-hub-v87.js'), 'utf8');
  const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
  assert.match(index, /market-history-analysis-v1\.js\?v=1\.2/);
  assert.ok(index.indexOf('market-history-analysis-v1.js') < index.indexOf('./app.js'));
  assert.match(app, /SahambanMarketHistoryAnalysisV1/);
  assert.match(app, /function readHistoryFile\(file\)/);
  assert.match(app, /new FileReader\(\)/);
  assert.match(index, /id="historyFileStatus"/);
  assert.match(hub, /فایل CSV.*از قدیم به جدید/);
  assert.doesNotMatch(hub, /تاریخچه رسمی در صورت دسترسی شبکه دریافت می‌شود/);
  assert.match(sw, /market-history-analysis-v1\.js\?v=1\.2/);
});

