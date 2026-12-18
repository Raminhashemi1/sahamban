'use strict';

(function attachMarketHistoryXlsx(root, factory) {
  const xlsx = typeof module === 'object' && module.exports ? require('./codal-xlsx-preview-v141.js') : root?.SahambanCodalXlsxV141;
  const quality = typeof module === 'object' && module.exports ? require('./market-data-quality-v1.js') : root?.SahambanMarketDataQualityV1;
  const api = factory(xlsx, quality);
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.SahambanMarketHistoryXlsxV1 = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function createMarketHistoryXlsx(xlsx, quality) {
  const MAX_FILE_BYTES = 5 * 1024 * 1024;
  const MAX_ROWS = 5000;
  const MAX_CELLS = 50000;
  const fail = code => { throw new Error(code); };

  function ascii(value) {
    return String(value ?? '')
      .replace(/[۰-۹]/g, digit => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(digit)))
      .replace(/[٠-٩]/g, digit => String('٠١٢٣٤٥٦٧٨٩'.indexOf(digit)))
      .replace(/٫/g, '.')
      .replace(/[٬,]/g, '');
  }

  function norm(value) {
    return String(value ?? '').normalize('NFKC').replace(/[ي]/g, 'ی').replace(/[ك]/g, 'ک')
      .replace(/[\u200c\u200e\u200f\uFEFF\s_\-\/\\:؛،,.()[\]]/g, '').toLowerCase();
  }

  function columnNumber(letters) {
    let value = 0;
    for (const char of letters) value = value * 26 + char.charCodeAt(0) - 64;
    return value;
  }

  function parseCellMap(sheet) {
    if (!sheet || !Array.isArray(sheet.cells)) fail('TSEDB_WORKSHEET_CELLS_MISSING');
    const rows = new Map();
    for (const cell of sheet.cells) {
      const match = String(cell?.cell ?? '').match(/^([A-Z]{1,3})([1-9][0-9]{0,6})$/);
      if (!match) continue;
      const row = Number(match[2]);
      const col = columnNumber(match[1]);
      if (!rows.has(row)) rows.set(row, new Map());
      rows.get(row).set(col, { text: String(cell.text ?? ''), formula: cell.formula === true, kind: String(cell.kind ?? '') });
    }
    return rows;
  }

  function parseNumber(cell, field, row, { integer = false, allowZero = true } = {}) {
    if (!cell || cell.formula) fail('TSEDB_' + (cell?.formula ? 'FORMULA_UNVERIFIED' : 'CELL_MISSING') + '_' + field.toUpperCase() + '_ROW_' + row);
    const raw = ascii(cell.text).trim();
    if (!/^(?:0|[1-9][0-9]*)(?:\.[0-9]+)?$/.test(raw)) fail('TSEDB_NUMBER_INVALID_' + field.toUpperCase() + '_ROW_' + row);
    const value = Number(raw);
    if (!Number.isFinite(value) || value < 0 || (!allowZero && value <= 0) || (integer && !Number.isSafeInteger(value))) {
      fail('TSEDB_NUMBER_OUT_OF_RANGE_' + field.toUpperCase() + '_ROW_' + row);
    }
    return value;
  }

  function findUniqueColumn(columnHeaders, field, predicate) {
    const matches = [...columnHeaders.entries()].filter(([, text]) => predicate(norm(text)));
    if (matches.length !== 1) fail('TSEDB_' + (matches.length ? 'AMBIGUOUS' : 'MISSING') + '_HEADER_' + field.toUpperCase());
    return matches[0][0];
  }

  function parseSheet(sheet, { expectedSymbol = '', minRows = 15, maxRows = MAX_ROWS } = {}) {
    if (!Number.isSafeInteger(minRows) || minRows < 1 || !Number.isSafeInteger(maxRows) || maxRows < minRows || maxRows > MAX_ROWS) fail('TSEDB_ROW_LIMIT_INVALID');
    const grid = parseCellMap(sheet);
    const dateMatches = [];
    for (const [row, cols] of grid) {
      if (row > 12) continue;
      for (const [col, cell] of cols) {
        const value = norm(cell.text);
        if (value === 'تاریخ' || value === 'date' || value === 'marketdate') dateMatches.push({ row, col });
      }
    }
    if (dateMatches.length !== 1) fail('TSEDB_DATE_HEADER_NOT_UNIQUE');
    const dateHeader = dateMatches[0];

    const closeMatches = [];
    for (const [row, cols] of grid) {
      if (row > 12) continue;
      for (const [col, cell] of cols) {
        const value = norm(cell.text);
        if (value.includes('قیمتپایانی') || value === 'closingprice' || value === 'close') closeMatches.push({ row, col });
      }
    }
    if (closeMatches.length !== 1) fail('TSEDB_CLOSE_HEADER_NOT_UNIQUE');
    const closeHeader = closeMatches[0];
    const dataStartRow = Math.max(dateHeader.row, closeHeader.row) + 1;
    const headerRows = [...grid.keys()].filter(row => row < dataStartRow).sort((a, b) => a - b);
    const columnHeaders = new Map();
    for (const row of headerRows) {
      for (const [col, cell] of grid.get(row) || []) columnHeaders.set(col, (columnHeaders.get(col) || '') + ' ' + cell.text);
    }

    const closeHeaderText = columnHeaders.get(closeHeader.col) || '';
    const symbolHeader = headerRows.map(row => grid.get(row)?.get(closeHeader.col)?.text || '').find(text => text.includes('_') || text.includes('ـ')) || closeHeaderText;
    const symbolSuffix = String(symbolHeader).split('_').at(-1).split('ـ').at(-1).trim();
    const symbol = symbolSuffix || String(expectedSymbol || '').trim();
    if (!symbol) fail('TSEDB_SYMBOL_NOT_IDENTIFIED');
    if (expectedSymbol && norm(symbol) !== norm(expectedSymbol)) fail('TSEDB_SYMBOL_MISMATCH');

    const symbolNorm = norm(expectedSymbol || symbol);
    for (const [col, text] of columnHeaders) {
      if (col === dateHeader.col) continue;
      const normalized = norm(text);
      const isDataColumn = normalized.includes('قیمت') || normalized.includes('ارزش') || normalized.includes('تعداد') || normalized.includes('حجم') ||
        ['highestprice', 'lowestprice', 'tradingvalue', 'tradecount', 'volume', 'lastprice', 'firstprice', 'openprice', 'closingprice', 'close'].some(x => normalized.includes(x));
      if (isDataColumn && !normalized.includes(symbolNorm)) fail('TSEDB_SYMBOL_COLUMN_MISMATCH');
    }

    const fields = {
      high: findUniqueColumn(columnHeaders, 'HIGH', value => value.includes('بالاترینقیمت') || value.includes('highestprice')),
      low: findUniqueColumn(columnHeaders, 'LOW', value => value.includes('پایینترینقیمت') || value.includes('lowestprice')),
      value: findUniqueColumn(columnHeaders, 'VALUE', value => value.includes('ارزش') || value.includes('tradingvalue')),
      tradeCount: findUniqueColumn(columnHeaders, 'TRADE_COUNT', value => value.includes('تعداد') || value.includes('tradecount') || value.includes('numberoftrades')),
      volume: findUniqueColumn(columnHeaders, 'VOLUME', value => value.includes('حجم') || value.includes('volume')),
      last: findUniqueColumn(columnHeaders, 'LAST', value => value.includes('قیمتآخرینمعامله') || value.includes('lastprice')),
      open: findUniqueColumn(columnHeaders, 'OPEN', value => value.includes('قیمتاولینمعامله') || value.includes('firstprice') || value.includes('openprice')),
      close: closeHeader.col
    };

    const rows = [];
    const sourceOrder = [];
    for (const rowNumber of [...grid.keys()].filter(row => row >= dataStartRow).sort((a, b) => a - b)) {
      const cells = grid.get(rowNumber);
      const dateCell = cells.get(dateHeader.col);
      const relevantCols = [fields.high, fields.low, fields.value, fields.tradeCount, fields.volume, fields.last, fields.open, fields.close];
      const hasAnyData = relevantCols.some(col => cells.has(col));
      if (!dateCell && !hasAnyData) continue;
      if (!dateCell || dateCell.formula) fail('TSEDB_DATE_MISSING_OR_FORMULA_ROW_' + rowNumber);
      const displayDate = ascii(dateCell.text).trim();
      let dateKey;
      try { dateKey = quality.normalizeDate(displayDate); }
      catch { fail('TSEDB_DATE_INVALID_ROW_' + rowNumber); }
      const calendar = /^(?:13|14)[0-9]{2}[\/-]/.test(displayDate) ? 'JALALI' : 'GREGORIAN';
      const prices = {
        high: parseNumber(cells.get(fields.high), 'high', rowNumber),
        low: parseNumber(cells.get(fields.low), 'low', rowNumber),
        last: parseNumber(cells.get(fields.last), 'last', rowNumber),
        open: parseNumber(cells.get(fields.open), 'open', rowNumber),
        close: parseNumber(cells.get(fields.close), 'close', rowNumber, { allowZero: false })
      };
      const value = parseNumber(cells.get(fields.value), 'value', rowNumber, { integer: true });
      const tradeCount = parseNumber(cells.get(fields.tradeCount), 'tradeCount', rowNumber, { integer: true });
      const volume = parseNumber(cells.get(fields.volume), 'volume', rowNumber, { integer: true });
      const activity = [value > 0, tradeCount > 0, volume > 0];
      if (!(activity.every(Boolean) || activity.every(flag => !flag))) fail('TSEDB_INCONSISTENT_TRADE_ACTIVITY_ROW_' + rowNumber);
      const traded = activity.every(Boolean);
      if (traded && (prices.high <= 0 || prices.low <= 0 || prices.last <= 0 || prices.open <= 0 || prices.high < prices.low)) {
        fail('TSEDB_INVALID_TRADED_PRICE_RANGE_ROW_' + rowNumber);
      }
      rows.push({ rowNumber, date: displayDate, dateKey, calendar, ...prices, value, tradeCount, volume, traded, closeOutsideRange: traded && (prices.close < prices.low || prices.close > prices.high) });
      sourceOrder.push(dateKey);
      if (rows.length > maxRows) fail('TSEDB_TOO_MANY_ROWS');
    }

    if (rows.length < minRows) fail('TSEDB_TOO_FEW_ROWS');
    if (new Set(rows.map(row => row.dateKey)).size !== rows.length) fail('TSEDB_DUPLICATE_DATE');
    const calendars = new Set(rows.map(row => row.calendar));
    if (calendars.size !== 1) fail('TSEDB_MIXED_DATE_CALENDARS');
    const sorted = rows.slice().sort((a, b) => a.dateKey.localeCompare(b.dateKey));
    const tradingRows = sorted.filter(row => row.traded);
    const nonTradingRows = sorted.filter(row => !row.traded);
    if (tradingRows.length < minRows) fail('TSEDB_TOO_FEW_TRADING_ROWS');
    const lastTradingRow = tradingRows.at(-1);
    return {
      status: 'TSEDB_XLSX_HISTORY_PARSED_UNVERIFIED', symbol, sheet: sheet.name || 'TSEDB data', calendar: [...calendars][0],
      rowCount: sorted.length, tradingDayCount: tradingRows.length, nonTradingDayCount: nonTradingRows.length,
      firstDate: sorted[0].date, lastDate: sorted.at(-1).date, firstDateKey: sorted[0].dateKey, lastDateKey: sorted.at(-1).dateKey,
      lastTradingRow, rows: sorted, tradingRows, nonTradingRows,
      reordered: sourceOrder.some((date, index) => date !== sorted[index].dateKey),
      closeOutsideRangeCount: tradingRows.filter(row => row.closeOutsideRange).length,
      closeOutsideRangeSample: tradingRows.filter(row => row.closeOutsideRange).slice(0, 10).map(row => ({ date: row.date, high: row.high, low: row.low, close: row.close })),
      unit: 'RIAL', basis: 'RAW',
      unitBasisEvidence: 'TSEDB_FIELD_SCHEMA_CROSSCHECKED_AGAINST_PUBLISHED_TSETMC_ROWS',
      closingPriceSemantics: 'RAW_TSETMC_CLOSE_WITH_BASE_VOLUME',
      closeOutsideRangeMeaning: 'NOT_A_DATA_ERROR_BY_ITSELF_BASE_VOLUME_CAN_SEPARATE_CLOSE_FROM_EXECUTED_RANGE',
      originVerified: false, independentReference: false, tradingSignalsEnabled: false,
      financialEvidence: 'INSUFFICIENT_EVIDENCE', headerMapping: { date: dateHeader.col, ...fields }
    };
  }

  function parseTseDbSheets(sheets, options = {}) {
    if (!Array.isArray(sheets) || !sheets.length) fail('TSEDB_NO_WORKSHEETS');
    const successes = [];
    const failures = [];
    for (const sheet of sheets) {
      try { successes.push(parseSheet(sheet, options)); }
      catch (error) { failures.push(error); }
    }
    if (successes.length === 1) return successes[0];
    if (successes.length > 1) fail('TSEDB_MULTIPLE_MATCHING_WORKSHEETS');
    throw failures[0] || new Error('TSEDB_WORKSHEET_NOT_RECOGNIZED');
  }

  async function sha256Hex(bytes) {
    if (typeof module === 'object' && module.exports) {
      return require('node:crypto').createHash('sha256').update(Buffer.from(bytes)).digest('hex');
    }
    const subtle = globalThis.crypto?.subtle;
    if (!subtle || typeof subtle.digest !== 'function') fail('TSEDB_SHA256_UNAVAILABLE');
    const digest = await subtle.digest('SHA-256', bytes);
    return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
  }

  async function extractTseDbHistory(file, options = {}) {
    if (!file || !Number.isSafeInteger(file.size) || file.size < 22 || file.size > MAX_FILE_BYTES || !/\\.xlsx$/i.test(file.name || '') || typeof file.arrayBuffer !== 'function') {
      fail('TSEDB_XLSX_FILE_REQUIRED');
    }
    if (!xlsx || typeof xlsx.extract !== 'function') fail('TSEDB_XLSX_PARSER_UNAVAILABLE');
    const bytes = await file.arrayBuffer();
    if (!(bytes instanceof ArrayBuffer) || bytes.byteLength !== file.size) fail('TSEDB_XLSX_FILE_SIZE_MISMATCH');
    const fileSha256 = await sha256Hex(bytes);
    const parserFile = { name: file.name, size: file.size, arrayBuffer: async () => bytes.slice(0) };
    const preview = await xlsx.extract(parserFile, { cellLimit: MAX_CELLS, maxScannedCells: MAX_CELLS });
    if (preview?.status !== 'LOCAL_XLSX_CONTENT_PREVIEW_UNVERIFIED' || !Array.isArray(preview.sheets)) fail('TSEDB_XLSX_PREVIEW_UNAVAILABLE');
    const result = parseTseDbSheets(preview.sheets, options);
    return {
      ...result,
      fileName: String(file.name || '').slice(0, 160),
      fileSize: file.size,
      fileSha256,
      fileFingerprintStatus: 'LOCAL_SHA256_COMPUTED',
      source: 'TSEDB XLSX export (local file; origin and price basis unverified)'
    };
  }

  return { MAX_FILE_BYTES, MAX_ROWS, MAX_CELLS, parseTseDbSheets, extractTseDbHistory, createMarketHistoryXlsx };
});