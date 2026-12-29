'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const zlib = require('node:zlib');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function crc32(bytes) {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
  }
  return (crc ^ 0xffffffff) >>> 0;
}
const importer = require('../market-history-xlsx-v1.js');
const quality = require('../market-data-quality-v1.js');

function crc32(data) {
  let crc = 0xffffffff;
  for (const byte of data) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function zip(files) {
  const local = [], central = [];
  let offset = 0;
  const u16 = (buffer, at, value) => buffer.writeUInt16LE(value, at);
  const u32 = (buffer, at, value) => buffer.writeUInt32LE(value >>> 0, at);
  for (const [name, text] of Object.entries(files)) {
    const nameBytes = Buffer.from(name);
    const raw = Buffer.from(text, 'utf8');
    const compressed = zlib.deflateRawSync(raw);
    const crc = crc32(raw);
    const localHeader = Buffer.alloc(30);
    const centralHeader = Buffer.alloc(46);
    u32(localHeader, 0, 0x04034b50);
    u16(localHeader, 8, 8);
    u32(localHeader, 14, crc);
    u32(localHeader, 14, crc32(raw));
    u32(localHeader, 18, compressed.length);
    u32(localHeader, 22, raw.length);
    u16(localHeader, 26, nameBytes.length);
    u32(centralHeader, 0, 0x02014b50);
    u16(centralHeader, 10, 8);
    u32(centralHeader, 16, crc);
    u32(centralHeader, 16, crc32(raw));
    u32(centralHeader, 20, compressed.length);
    u32(centralHeader, 24, raw.length);
    u16(centralHeader, 28, nameBytes.length);
    u32(centralHeader, 42, offset);
    local.push(localHeader, nameBytes, compressed);
    central.push(centralHeader, nameBytes);
    offset += localHeader.length + nameBytes.length + compressed.length;
  }
  const directory = Buffer.concat(central);
  const end = Buffer.alloc(22);
  u32(end, 0, 0x06054b50);
  u16(end, 8, Object.keys(files).length);
  u16(end, 10, Object.keys(files).length);
  u32(end, 12, directory.length);
  u32(end, 16, offset);
  return Buffer.concat([...local, directory, end]);
}

const xmlEscape = value => String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const colName = number => {
  let value = '', n = number;
  while (n > 0) { const rem = (n - 1) % 26; value = String.fromCharCode(65 + rem) + value; n = Math.floor((n - 1) / 26); }
  return value;
};
const inlineCell = (ref, value) => '<x:c r="' + ref + '" t="inlineStr"><x:is><x:t>' + xmlEscape(value) + '</x:t></x:is></x:c>';
const numericCell = (ref, value) => '<x:c r="' + ref + '"><x:v>' + value + '</x:v></x:c>';

function buildTseDbWorkbook({ rowCount = 15, noTradeCount = 1, jalaliDates = false, closeOutsideRange = false } = {}) {
  const rows = [];
  const headers = [
    'تاریخ', 'متغیرهای قیمت_فولاد', 'متغیرهای قیمت_فولاد', 'ارزش_فولاد', 'تعداد_فولاد',
    'حجم_فولاد', 'متغیرهای قیمت_فولاد', 'متغیرهای قیمت_فولاد', 'متغیرهای قیمت_فولاد'
  ];
  const descriptions = [
    '', 'بالاترین قیمت / بازار اول و دوم', 'پایین ترین قیمت / بازار اول و دوم',
    'آمار معاملات / ارزش', 'آمار معاملات / تعداد معاملات', 'آمار معاملات / حجم',
    'قیمت آخرین معامله / بازار اول و دوم', 'قیمت اولین معامله / بازار اول و دوم',
    'قیمت پایانی / بازار اول و دوم'
  ];
  rows.push('<x:row r="3">' + headers.map((v, i) => inlineCell(colName(i + 1) + '3', v)).join('') + '</x:row>');
  rows.push('<x:row r="4">' + descriptions.map((v, i) => v ? inlineCell(colName(i + 1) + '4', v) : '').join('') + '</x:row>');
  for (let i = 0; i < rowCount; i++) {
    const rowNumber = i + 5;
    const date = jalaliDates
      ? '1405/09/' + String(i + 1).padStart(2, '0')
      : new Date(Date.UTC(2020, 0, 1 + i)).toISOString().slice(0, 10);
    const noTrade = i < noTradeCount;
    const high = noTrade ? 0 : 1100;
    const low = noTrade ? 0 : 900;
    const value = noTrade ? 0 : 100000;
    const trades = noTrade ? 0 : 10;
    const volume = noTrade ? 0 : 100;
    const last = noTrade ? 0 : 1000;
    const open = noTrade ? 0 : 1000;
    const close = closeOutsideRange && i === 0 ? 1200 : 1000 + (i % 7);
    const values = [date, high, low, value, trades, volume, last, open, close];
    rows.push('<x:row r="' + rowNumber + '">' + values.map((v, index) =>
      index === 0 ? inlineCell(colName(index + 1) + rowNumber, v) : numericCell(colName(index + 1) + rowNumber, v)
    ).join('') + '</x:row>');
  }
  const sheet = '<?xml version="1.0" encoding="UTF-8"?><x:worksheet xmlns:x="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><x:sheetData>' + rows.join('') + '</x:sheetData></x:worksheet>';
  return zip({
    'xl/workbook.xml': '<?xml version="1.0"?><x:workbook xmlns:x="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><x:sheets><x:sheet name="TSD Data" sheetId="1" r:id="rId1"/></x:sheets></x:workbook>',
    'xl/_rels/workbook.xml.rels': '<Relationships><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>',
    'xl/worksheets/sheet1.xml': sheet,
    '[Content_Types].xml': '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="xml" ContentType="application/xml"/></Types>'
  });
}

const asFile = (buffer, name = 'TSDBtablereport.xlsx') => ({
  name,
  size: buffer.length,
  arrayBuffer: async () => buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength)
});

test('imports a full TSEDB XLSX with bounded parsing and fingerprints the exact bytes parsed', async () => {
  const buffer = buildTseDbWorkbook({ rowCount: 4040, noTradeCount: 104 });
  const file = asFile(buffer);
  let readCount = 0;
  const read = file.arrayBuffer;
  file.arrayBuffer = async () => { readCount++; return read(); };
  const result = await importer.extractTseDbHistory(file, { expectedSymbol: 'فولاد' });
  assert.equal(readCount, 1);
  assert.equal(result.fileSha256, crypto.createHash('sha256').update(buffer).digest('hex'));
  assert.equal(result.fileFingerprintStatus, 'LOCAL_SHA256_COMPUTED');
  assert.equal(result.fileSize, buffer.length);
  assert.equal(result.rowCount, 4040);
  assert.equal(result.tradingDayCount, 3936);
  assert.equal(result.nonTradingDayCount, 104);
  assert.equal(result.lastTradingRow.close, 1000);
  assert.equal(result.unit, 'RIAL');
  assert.equal(result.basis, 'RAW');
  assert.equal(result.unitBasisEvidence, 'TSEDB_FIELD_SCHEMA_CROSSCHECKED_AGAINST_PUBLISHED_TSETMC_ROWS');
  assert.equal(result.closingPriceSemantics, 'RAW_TSETMC_CLOSE_WITH_BASE_VOLUME');
  assert.equal(result.originVerified, false);
  assert.equal(result.independentReference, false);
  assert.equal(result.tradingSignalsEnabled, false);
});

test('computes the same workbook fingerprint through the browser WebCrypto path', async () => {
  const cells = [];
  const headers = [
    ['A3', 'تاریخ'],
    ['B3', 'متغیرهای قیمت_فولاد'], ['C3', 'متغیرهای قیمت_فولاد'],
    ['D3', 'ارزش_فولاد'], ['E3', 'تعداد_فولاد'], ['F3', 'حجم_فولاد'],
    ['G3', 'متغیرهای قیمت_فولاد'], ['H3', 'متغیرهای قیمت_فولاد'], ['I3', 'متغیرهای قیمت_فولاد'],
    ['B4', 'بالاترین قیمت'], ['C4', 'پایین ترین قیمت'], ['D4', 'ارزش'],
    ['E4', 'تعداد معاملات'], ['F4', 'حجم'], ['G4', 'قیمت آخرین معامله'],
    ['H4', 'قیمت اولین معامله'], ['I4', 'قیمت پایانی']
  ];
  for (const [cell, text] of headers) cells.push({ cell, text, formula: false });
  for (let i = 0; i < 15; i++) {
    const row = i + 5;
    const date = '2026-01-' + String(i + 1).padStart(2, '0');
    const values = [date, '1100', '900', '100000', '10', '100', '1000', '1000', '1000'];
    values.forEach((value, index) => {
      cells.push({ cell: String.fromCharCode(65 + index) + row, text: value, formula: false });
    });
  }
  const bytes = Buffer.from('same-bytes-are-hashed-and-parsed');
  const sheet = { name: 'TSD Data', cells };
  const sandbox = {
    ArrayBuffer,
    Uint8Array,
    crypto: crypto.webcrypto,
    SahambanCodalXlsxV141: {
      extract: async () => ({ status: 'LOCAL_XLSX_CONTENT_PREVIEW_UNVERIFIED', sheets: [sheet] })
    },
    SahambanMarketDataQualityV1: {
      normalizeDate(value) {
        const date = String(value).replace(/-/g, '');
        if (!/^\d{8}$/.test(date)) throw new Error('MARKET_HISTORY_INVALID_DATE');
        return date;
      }
    }
  };
  vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../market-history-xlsx-v1.js'), 'utf8'), sandbox);
  const file = asFile(bytes);
  const result = await sandbox.SahambanMarketHistoryXlsxV1.extractTseDbHistory(file, { expectedSymbol: 'فولاد' });
  assert.equal(result.fileSha256, crypto.createHash('sha256').update(bytes).digest('hex'));
  assert.equal(result.fileFingerprintStatus, 'LOCAL_SHA256_COMPUTED');
  assert.equal(result.originVerified, false);
});

test('rejects XLSX bytes whose length differs from the declared file size before parsing', async () => {
  const buffer = buildTseDbWorkbook({ rowCount: 15, noTradeCount: 0 });
  const file = asFile(buffer);
  file.size += 1;
  await assert.rejects(
    importer.extractTseDbHistory(file, { expectedSymbol: 'فولاد' }),
    /TSEDB_XLSX_FILE_SIZE_MISMATCH/
  );
});

test('treats a close outside the executed high/low range as a surfaced observation, not an invalid row', async () => {
  const buffer = buildTseDbWorkbook({ rowCount: 15, noTradeCount: 0, closeOutsideRange: true });
  const result = await importer.extractTseDbHistory(asFile(buffer), { expectedSymbol: 'فولاد' });
  assert.equal(result.status, 'TSEDB_XLSX_HISTORY_PARSED_UNVERIFIED');
  assert.equal(result.closeOutsideRangeCount, 1);
  assert.equal(result.tradingRows[0].closeOutsideRange, true);
  assert.equal(result.tradingRows[0].close, 1200);
  assert.equal(result.unit, 'RIAL');
  assert.equal(result.basis, 'RAW');
  assert.equal(result.originVerified, false);
  assert.equal(result.independentReference, false);
  assert.equal(result.tradingSignalsEnabled, false);
});

test('converts Jalali TSEDB dates to Gregorian keys for chronological comparison', async () => {
  const buffer = buildTseDbWorkbook({ rowCount: 15, noTradeCount: 0, jalaliDates: true });
  const result = await importer.extractTseDbHistory(asFile(buffer), { expectedSymbol: 'فولاد' });
  assert.equal(result.calendar, 'JALALI');
  assert.equal(result.firstDate, '1405/09/01');
  assert.equal(result.lastDate, '1405/09/15');
  assert.equal(result.firstDateKey, quality.normalizeDate('1405/09/01'));
  assert.equal(result.lastDateKey, quality.normalizeDate('1405/09/15'));
});

test('rejects wrong symbol, duplicate dates and inconsistent trading-activity fields', () => {
  const factory = importer.createMarketHistoryXlsx;
  assert.equal(typeof factory, 'function');
  const cells = [];
  const put = (cell, text) => cells.push({ cell, text: String(text), formula: false });
  const header = ['تاریخ', 'متغیرهای قیمت_فولاد', 'متغیرهای قیمت_فولاد', 'ارزش_فولاد', 'تعداد_فولاد', 'حجم_فولاد', 'متغیرهای قیمت_فولاد', 'متغیرهای قیمت_فولاد', 'متغیرهای قیمت_فولاد'];
  const desc = ['', 'بالاترین قیمت', 'پایین ترین قیمت', 'ارزش', 'تعداد معاملات', 'حجم', 'قیمت آخرین معامله', 'قیمت اولین معامله', 'قیمت پایانی'];
  header.forEach((v, i) => put(colName(i + 1) + '3', v));
  desc.forEach((v, i) => { if (v) put(colName(i + 1) + '4', v); });
  for (let i = 0; i < 15; i++) {
    const row = i + 5;
    const values = ['1405/09/' + String(i + 1).padStart(2, '0'), 1100, 900, 100000, 10, 100, 1000, 1000, 1000];
    values.forEach((v, j) => put(colName(j + 1) + row, v));
  }
  const sheet = { name: 'TSD Data', cells };
  const api = factory({ extract: async () => ({ status: 'LOCAL_XLSX_CONTENT_PREVIEW_UNVERIFIED', sheets: [sheet] }) }, quality);
  assert.throws(() => api.parseTseDbSheets([sheet], { expectedSymbol: 'شتران' }), /TSEDB_SYMBOL_MISMATCH/);
  const duplicate = structuredClone(sheet);
  duplicate.cells.find(x => x.cell === 'A19').text = '1405/09/14';
  assert.throws(() => api.parseTseDbSheets([duplicate], { expectedSymbol: 'فولاد' }), /TSEDB_DUPLICATE_DATE/);
  const inconsistent = structuredClone(sheet);
  inconsistent.cells.find(x => x.cell === 'E5').text = '0';
  assert.throws(() => api.parseTseDbSheets([inconsistent], { expectedSymbol: 'فولاد' }), /TSEDB_INCONSISTENT_TRADE_ACTIVITY/);
});

test('rejects formula-based history cells and malformed Jalali dates', () => {
  const factory = importer.createMarketHistoryXlsx;
  const fakeSheet = { name: 'TSD Data', cells: [] };
  const header = ['تاریخ', 'متغیرهای قیمت_فولاد', 'متغیرهای قیمت_فولاد', 'ارزش_فولاد', 'تعداد_فولاد', 'حجم_فولاد', 'متغیرهای قیمت_فولاد', 'متغیرهای قیمت_فولاد', 'متغیرهای قیمت_فولاد'];
  const desc = ['', 'بالاترین قیمت', 'پایین ترین قیمت', 'ارزش', 'تعداد معاملات', 'حجم', 'قیمت آخرین معامله', 'قیمت اولین معامله', 'قیمت پایانی'];
  header.forEach((v, i) => fakeSheet.cells.push({ cell: colName(i + 1) + '3', text: v }));
  desc.forEach((v, i) => { if (v) fakeSheet.cells.push({ cell: colName(i + 1) + '4', text: v }); });
  for (let i = 0; i < 15; i++) {
    const row = i + 5;
    const values = ['1405/09/' + String(i + 1).padStart(2, '0'), 1100, 900, 100000, 10, 100, 1000, 1000, 1000];
    values.forEach((v, j) => fakeSheet.cells.push({ cell: colName(j + 1) + row, text: String(v), formula: j === 8 && i === 0 }));
  }
  const api = factory({ extract: async () => ({ status: 'LOCAL_XLSX_CONTENT_PREVIEW_UNVERIFIED', sheets: [fakeSheet] }) }, quality);
  assert.throws(() => api.parseTseDbSheets([fakeSheet], { expectedSymbol: 'فولاد' }), /TSEDB_FORMULA_UNVERIFIED_CLOSE/);
  const badDate = structuredClone(fakeSheet);
  badDate.cells.find(x => x.cell === 'A5').text = '1405/07/31';
  badDate.cells.find(x => x.cell === 'I5').formula = false;
  assert.throws(() => api.parseTseDbSheets([badDate], { expectedSymbol: 'فولاد' }), /TSEDB_DATE_INVALID_ROW_5/);
});

test('Module 16 UI accepts TSEDB XLSX, loads the parser after its dependency and caches it offline', () => {
  const html = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8');
  const app = fs.readFileSync(path.join(__dirname, '../app.js'), 'utf8');
  const worker = fs.readFileSync(path.join(__dirname, '../sw.js'), 'utf8');
  assert.match(html, /id="historyFile"[^>]*\.xlsx/);
  assert.match(html, /id="historyImportSummary"/);
  const previewIndex=html.indexOf('codal-xlsx-preview-v141.js?v=141.10'),historyIndex=html.indexOf('market-history-xlsx-v1.js?v=1.2');
  assert.ok(previewIndex>=0 && historyIndex>previewIndex, 'current XLSX preview must exist and load before market history');
  assert.match(app, /extractTseDbHistory/);
  assert.match(app, /tradingRows\.map/);
  assert.match(app, /historyImportSummary/);
  assert.match(app, /result\.fileSha256/);
  assert.match(app, /اثر انگشت فایل/);
  const cacheGeneration = worker.match(/const CACHE='sahamban-static-v150-(\d+)'/);
  assert.ok(cacheGeneration, 'versioned static cache must be declared');
  assert.ok(Number(cacheGeneration[1]) >= 87, 'cache generation must include the Module 11 timestamp fix');
  assert.match(worker, /market-history-xlsx-v1\.js\?v=1\.2/);
  assert.match(worker, /codal-xlsx-preview-v141\.js\?v=141\.10','\.\/market-history-xlsx-v1\.js\?v=1\.2/);
});

console.log('PASS Module 16 TSEDB XLSX: bounded workbook parsing, Jalali dates, trade-day filtering and fail-closed provenance');