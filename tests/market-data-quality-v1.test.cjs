'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const quality = require('../market-data-quality-v1.js');

const daily = Array.from({ length: 15 }, (_, index) => ({
  insCode: '12345678901234567',
  dEven: 20261101 + index,
  pClosing: 1000 + index
}));

test('normalizes instrument identity across Arabic/Persian letters and whitespace', () => {
  assert.equal(quality.normalizeSymbol(' فولاد '), quality.normalizeSymbol('فولاد'));
  assert.equal(quality.normalizeSymbol('ونيرو'), quality.normalizeSymbol('ونیرو'));
  assert.equal(quality.normalizeSymbol('ك'), quality.normalizeSymbol('ک'));
});

test('normalizes Gregorian YYYYMMDD, ISO date and Persian digits strictly', () => {
  assert.equal(quality.normalizeDate(20261102), '20261102');
  assert.equal(quality.normalizeDate('2026-11-02'), '20261102');
  assert.equal(quality.normalizeDate('۲۰۲۶۱۱۰۲'), '20261102');
  assert.throws(() => quality.normalizeDate('20260230'), /MARKET_HISTORY_INVALID_DATE/);
  assert.equal(quality.normalizeDate('1405/09/26'), '20261217');
  assert.equal(quality.normalizeDate('1405-09-24'), '20261215');
  assert.equal(quality.normalizeDate('1387/09/16'), '20081206');
  assert.equal(quality.normalizeDate('1403/12/30'), '20250320');
  assert.throws(() => quality.normalizeDate('1404/12/30'), /MARKET_HISTORY_INVALID_DATE/);
  assert.throws(() => quality.normalizeDate('1405/07/31'), /MARKET_HISTORY_INVALID_DATE/);
  assert.throws(() => quality.normalizeDate('14050924'), /MARKET_HISTORY_AMBIGUOUS_DATE_CALENDAR/);
});

test('normalizes daily history, sorts chronologically and reports reordering', () => {
  const result = quality.normalizeDailyHistory(daily.slice().reverse(), {
    expectedInsCode: '12345678901234567',
    minRows: 15
  });
  assert.equal(result.rowCount, 15);
  assert.equal(result.firstDate, '20261101');
  assert.equal(result.lastDate, '20261115');
  assert.equal(result.reordered, true);
  assert.deepEqual(result.rows.slice(0, 2), [
    { date: '20261101', close: 1000 },
    { date: '20261102', close: 1001 }
  ]);
});

test('accepts a one-row quote/history comparison when the caller sets minRows to one', () => {
  const result = quality.normalizeDailyHistory([
    { dEven: 20261102, pClosing: 1234 }
  ], { minRows: 1 });
  assert.equal(result.lastDate, '20261102');
  assert.equal(result.rows[0].close, 1234);
});

test('rejects conflicting date and closing-price aliases instead of silently preferring one', () => {
  assert.throws(() => quality.normalizeDailyHistory([
    { dEven: 20261102, date: '2026-11-03', pClosing: 100 }
  ]), /MARKET_HISTORY_CONFLICTING_DATE_FIELDS/);
  assert.throws(() => quality.normalizeDailyHistory([
    { dEven: 20261102, pClosing: 100, close: 101 }
  ]), /MARKET_HISTORY_CONFLICTING_CLOSE_FIELDS/);
  const matching = quality.normalizeDailyHistory([
    { dEven: 20261102, date: '2026-11-02', pClosing: 100, close: '100.0' }
  ], { minRows: 1 });
  assert.equal(matching.rows[0].date, '20261102');
  assert.equal(matching.rows[0].close, 100);
});

test('rejects empty, malformed and oversized daily-history payloads', () => {
  assert.throws(() => quality.normalizeDailyHistory(null), /MARKET_HISTORY_EMPTY_OR_OUT_OF_RANGE/);
  assert.throws(() => quality.normalizeDailyHistory([]), /MARKET_HISTORY_EMPTY_OR_OUT_OF_RANGE/);
  assert.throws(() => quality.normalizeDailyHistory(daily, { minRows: 16 }), /MARKET_HISTORY_EMPTY_OR_OUT_OF_RANGE/);
  assert.throws(() => quality.normalizeDailyHistory(daily, { maxRows: 14 }), /MARKET_HISTORY_EMPTY_OR_OUT_OF_RANGE/);
});

test('rejects impossible dates, duplicate dates and malformed rows instead of silently dropping them', () => {
  assert.throws(() => quality.normalizeDailyHistory([{ dEven: 20260230, pClosing: 100 }]), /MARKET_HISTORY_INVALID_DATE/);
  assert.throws(() => quality.normalizeDailyHistory([
    { dEven: 20261102, pClosing: 100 },
    { dEven: 20261102, pClosing: 100 }
  ]), /MARKET_HISTORY_DUPLICATE_DATE/);
  assert.throws(() => quality.normalizeDailyHistory([null]), /MARKET_HISTORY_ROW_INVALID/);
});

test('rejects instrument identity mismatch and invalid/non-positive closes', () => {
  assert.throws(() => quality.normalizeDailyHistory([
    { insCode: '99999999999999999', dEven: 20261102, pClosing: 100 }
  ], { expectedInsCode: '12345678901234567' }), /MARKET_HISTORY_INSCODE_MISMATCH/);
  for (const pClosing of [0, -1, NaN, Infinity, 'invalid', null]) {
    assert.throws(() => quality.normalizeDailyHistory([
      { insCode: '12345678901234567', dEven: 20261102, pClosing }
    ], { expectedInsCode: '12345678901234567' }), /MARKET_HISTORY_INVALID_CLOSE/);
  }
});

test('parses legacy one-column price input without inventing dates', () => {
  const raw = Array.from({ length: 15 }, (_, index) => String(1000 + index)).join('\n');
  const result = quality.parsePriceCsv(raw);
  assert.equal(result.length, 15);
  assert.equal(result[0].date, null);
  assert.equal(result[0].close, 1000);
  assert.equal(result.at(-1).close, 1014);
});

test('parses dated CSV, normalizes Persian digits and aligns prices after chronological sorting', () => {
  const raw = [
    'date,close',
    '۲۰۲۶-۱۱-۰۳,۱۰۰۳',
    '2026-11-01,1001',
    '20261102,1002',
    '20261104,1004',
    '20261105,1005',
    '20261106,1006',
    '20261107,1007',
    '20261108,1008',
    '20261109,1009',
    '20261110,1010',
    '20261111,1011',
    '20261112,1012',
    '20261113,1013',
    '20261114,1014',
    '20261115,1015'
  ].join('\n');
  const result = quality.parsePriceCsv(raw);
  assert.equal(result.length, 15);
  assert.deepEqual(result.slice(0, 3), [
    { date: '20261101', close: 1001 },
    { date: '20261102', close: 1002 },
    { date: '20261103', close: 1003 }
  ]);
});

test('normalizes Jalali date columns to Gregorian keys before sorting', () => {
  const result = quality.parsePriceCsv([
    'date,close',
    '1405/09/25,101',
    '1405/09/24,100'
  ].join('\n'), { minRows: 2 });
  assert.deepEqual(result, [
    { date: '20261215', close: 100 },
    { date: '20261216', close: 101 }
  ]);
});

test('rejects duplicate, missing and impossible dates in dated CSV', () => {
  const duplicate = ['date,close', '20261101,100', '20261101,101', ...Array.from({ length: 13 }, (_, i) => `202611${String(i + 2).padStart(2, '0')},${102 + i}`)].join('\n');
  assert.throws(() => quality.parsePriceCsv(duplicate), /PRICE_CSV_DUPLICATE_DATE/);

  const missing = ['date,close', '20261101,100', ',101', ...Array.from({ length: 13 }, (_, i) => `202611${String(i + 2).padStart(2, '0')},${102 + i}`)].join('\n');
  assert.throws(() => quality.parsePriceCsv(missing), /PRICE_CSV_DATE_MISSING/);

  const impossible = ['date,close', '20260230,100', ...Array.from({ length: 14 }, (_, i) => `202603${String(i + 1).padStart(2, '0')},${101 + i}`)].join('\n');
  assert.throws(() => quality.parsePriceCsv(impossible), /MARKET_HISTORY_INVALID_DATE/);
});

test('rejects ambiguous date columns instead of silently choosing the first', () => {
  const raw = 'date,marketdate,close\n20261101,20261101,100';
  assert.throws(() => quality.parsePriceCsv(raw, { minRows: 1 }), /PRICE_CSV_AMBIGUOUS_DATE_COLUMNS/);
});

test('rejects adjusted-close-only CSV instead of silently treating it as raw close', () => {
  const adjusted = [
    'date,Adj Close',
    ...Array.from({ length: 15 }, (_, i) => '202611' + String(i + 1).padStart(2, '0') + ',' + (1000 + i))
  ].join('\n');
  assert.throws(
    () => quality.parsePriceCsv(adjusted, { minRows: 1 }),
    /PRICE_CSV_ADJUSTED_CLOSE_BASIS_UNVERIFIED/
  );
});

test('prefers the explicit close column when both adjusted and unadjusted columns exist', () => {
  const raw = [
    'date,Adj Close,Close',
    ...Array.from({ length: 15 }, (_, i) => '202611' + String(i + 1).padStart(2, '0') + ',' + (2000 + i) + ',' + (1000 + i))
  ].join('\n');
  const result = quality.parsePriceCsv(raw, { minRows: 1 });
  assert.equal(result[0].close, 1000);
  assert.equal(result.at(-1).close, 1014);
});

test('requires a closing-price column for multi-column CSV and enforces row/size limits', () => {
  assert.throws(() => quality.parsePriceCsv('date,volume\n20261101,10'), /ستون close/);
  assert.throws(() => quality.parsePriceCsv('date\n20261101\n20261102', { minRows: 1 }), /PRICE_CSV_CLOSE_COLUMN_MISSING/);
  assert.throws(() => quality.parsePriceCsv('1\n2\n3', { minRows: 15 }), /حداقل ۱۵/);
  assert.throws(() => quality.parsePriceCsv('1\n2\n3', { maxChars: 2 }), /PRICE_CSV_EMPTY_OR_TOO_LARGE/);
});

test('rejects CSV rows with extra or missing cells rather than silently truncating prices', () => {
  assert.throws(
    () => quality.parsePriceCsv('date,close\n20261101,1,234', { minRows: 1 }),
    /PRICE_CSV_COLUMN_COUNT_MISMATCH/
  );
  assert.throws(
    () => quality.parsePriceCsv('date,close,volume\n20261101,100', { minRows: 1 }),
    /PRICE_CSV_COLUMN_COUNT_MISMATCH/
  );
  assert.deepEqual(
    quality.parsePriceCsv('date;close\n20261101;1,234', { minRows: 1 }),
    [{ date: '20261101', close: 1234 }]
  );
});

test('parses valid quoted CSV fields, escaped quotes and comma thousands', () => {
  const result = quality.parsePriceCsv(
    'symbol,date,close\n"Foo, ""Bar""",20261115,"1,234"',
    { minRows: 1 }
  );
  assert.deepEqual(result, [{ date: '20261115', close: 1234 }]);
});

test('rejects malformed quoted CSV fields instead of truncating their values', () => {
  assert.throws(
    () => quality.parsePriceCsv('date,close\n20261115,"1,234', { minRows: 1 }),
    /PRICE_CSV_QUOTE_UNCLOSED/
  );
  assert.throws(
    () => quality.parsePriceCsv('date,close\n20261115,"1,234"x', { minRows: 1 }),
    /PRICE_CSV_QUOTE_INVALID/
  );
});

test('dated CSV rejects incomplete rows rather than changing the time-series alignment', () => {
  const raw = ['date,close', '20261101,100', '20261102,', ...Array.from({ length: 13 }, (_, i) => `202611${String(i + 3).padStart(2, '0')},${102 + i}`)].join('\n');
  assert.throws(() => quality.parsePriceCsv(raw), /PRICE_CSV_ROW_INCOMPLETE/);
});


test('classifies network, DNS, TLS, 403, 429 and malformed upstream responses separately', () => {
  const classify = quality.classifyFetchFailure;
  assert.equal(classify(Object.assign(new Error('timeout'), { cause: { code: 'UND_ERR_CONNECT_TIMEOUT' } })).status, 'UNVERIFIED_NETWORK');
  assert.equal(classify(Object.assign(new Error('dns'), { cause: { code: 'EAI_AGAIN' } })).status, 'UNVERIFIED_DNS_ERROR');
  assert.equal(classify(Object.assign(new Error('tls'), { cause: { code: 'ERR_TLS_CERT_ALTNAME_INVALID' } })).status, 'UNVERIFIED_TLS_ERROR');
  assert.equal(classify(Object.assign(new Error('denied'), { status: 403, code: 'TSETMC_HTTP_403' })).status, 'UNVERIFIED_ACCESS_DENIED');
  assert.equal(classify(Object.assign(new Error('limited'), { status: 429, code: 'TSETMC_HTTP_429' })).status, 'UNVERIFIED_RATE_LIMITED');
  assert.equal(classify(Object.assign(new Error('denied'), { code: 'TSETMC_HTTP_403' })).status, 'UNVERIFIED_ACCESS_DENIED');
  assert.equal(classify(Object.assign(new Error('limited'), { code: 'TSETMC_HTTP_429' })).status, 'UNVERIFIED_RATE_LIMITED');
  assert.equal(classify(new Error('TSETMC_NON_JSON_RESPONSE')).status, 'UNVERIFIED_NON_JSON_RESPONSE');
  assert.equal(classify(new Error('TSETMC_JSON_INVALID')).status, 'UNVERIFIED_INVALID_JSON');
});

test('rejects CSVs with multiple closing-price columns instead of mismatching the selected unit', () => {
  const ambiguous = 'date,close_toman,close_rial\n20261101,100,1000';
  assert.equal(quality.detectPriceCsvUnit(ambiguous), 'UNKNOWN');
  assert.throws(
    () => quality.parsePriceCsv(ambiguous, { minRows: 1 }),
    /PRICE_CSV_AMBIGUOUS_CLOSE_COLUMNS/
  );
});

test('detects explicit rial/toman units from closing-price CSV headers without guessing plain close', () => {
  assert.equal(quality.detectPriceCsvUnit('date,close_rial\n20261101,100'), 'RIAL');
  assert.equal(quality.detectPriceCsvUnit('date;closing_price_toman\n20261101;100'), 'TOMAN');
  assert.equal(quality.detectPriceCsvUnit('"date";"closing_price_toman"\n20261101;100'), 'TOMAN');
  assert.equal(quality.detectPriceCsvUnit('date\tclose_rial\n20261101\t100'), 'RIAL');
  assert.equal(quality.detectPriceCsvUnit('date,close\n20261101,100'), 'UNKNOWN');
  assert.deepEqual(
    quality.parsePriceCsv('date,close_rial\n20261101,100', { minRows: 1 }),
    [{ date: '20261101', close: 100 }]
  );
  assert.deepEqual(
    quality.parsePriceCsv('date,close_toman\n20261101,100', { minRows: 1 }),
    [{ date: '20261101', close: 100 }]
  );
});

console.log('PASS market data quality v1: strict Gregorian/Jalali dates, identity, unique daily rows and date-aware CSV chronology');


test('reports whether dated CSV rows were reordered before analysis', () => {
  const reversed = quality.parsePriceCsv([
    'date,close',
    '2026-11-03,1003',
    '2026-11-01,1001',
    '2026-11-02,1002'
  ].join('\n'), { minRows: 1 });
  assert.equal(reversed.hasDateColumn, true);
  assert.equal(reversed.dateSorted, true);
  const ordered = quality.parsePriceCsv([
    'date,close',
    '2026-11-01,1001',
    '2026-11-02,1002'
  ].join('\n'), { minRows: 1 });
  assert.equal(ordered.hasDateColumn, true);
  assert.equal(ordered.dateSorted, false);
  const manual = quality.parsePriceCsv('1001\n1002', { minRows: 1 });
  assert.equal(manual.hasDateColumn, false);
  assert.equal(manual.dateSorted, false);
});
