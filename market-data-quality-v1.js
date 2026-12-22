'use strict';

(function attachMarketDataQuality(root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.SahambanMarketDataQualityV1 = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function createMarketDataQuality() {
  const MAX_DAILY_ROWS = 10000;
  const MAX_CSV_ROWS = 20000;
  const MAX_CSV_CHARS = 1024 * 1024;

  function normalizeDigits(value) {
    return String(value ?? '')
      .replace(/[۰-۹]/g, digit => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(digit)))
      .replace(/[٠-٩]/g, digit => String('٠١٢٣٤٥٦٧٨٩'.indexOf(digit)));
  }

  function normalizeSymbol(value) {
    return String(value ?? '')
      .normalize('NFKC')
      .replace(/[\u200c\u200e\u200f\uFEFF\s]/g, '')
      .replace(/ي/g, 'ی')
      .replace(/ك/g, 'ک')
      .toUpperCase();
  }

  const JALALI_BREAKS = [-61, 9, 38, 199, 426, 686, 756, 818, 1111, 1181, 1210, 1635, 2060, 2097, 2192, 2262, 2324, 2394, 2456, 3178];

  function jalaliDiv(value, divisor) { return Math.trunc(value / divisor); }
  function jalaliMod(value, divisor) { return value - jalaliDiv(value, divisor) * divisor; }

  function jalaliCalendar(year) {
    if (!Number.isSafeInteger(year) || year < 1200 || year > 1499) throw new Error('MARKET_HISTORY_INVALID_DATE');
    const gregorianYear = year + 621;
    let leapJ = -14;
    let previousBreak = JALALI_BREAKS[0];
    let currentBreak;
    let jump;
    for (let index = 1; index < JALALI_BREAKS.length; index++) {
      currentBreak = JALALI_BREAKS[index];
      jump = currentBreak - previousBreak;
      if (year < currentBreak) break;
      leapJ += jalaliDiv(jump, 33) * 8 + jalaliDiv(jalaliMod(jump, 33), 4);
      previousBreak = currentBreak;
    }
    let n = year - previousBreak;
    leapJ += jalaliDiv(n, 33) * 8 + jalaliDiv(jalaliMod(n, 33) + 3, 4);
    if (jalaliMod(jump, 33) === 4 && jump - n === 4) leapJ++;
    const leapG = jalaliDiv(gregorianYear, 4) - jalaliDiv((jalaliDiv(gregorianYear, 100) + 1) * 3, 4) - 150;
    const march = 20 + leapJ - leapG;
    if (jump - n < 6) n = n - jump + jalaliDiv(jump + 4, 33) * 33;
    let leap = jalaliMod(jalaliMod(n + 1, 33) - 1, 4);
    if (leap === -1) leap = 4;
    return { gregorianYear, march, leap };
  }

  function jalaliDateToGregorian(year, month, day) {
    const calendar = jalaliCalendar(year);
    const maxDay = month <= 6 ? 31 : month <= 11 ? 30 : calendar.leap === 0 ? 30 : 29;
    if (month < 1 || month > 12 || day < 1 || day > maxDay) throw new Error('MARKET_HISTORY_INVALID_DATE');
    const daysBeforeMonth = month <= 6 ? (month - 1) * 31 : 186 + (month - 7) * 30;
    const stamp = new Date(Date.UTC(calendar.gregorianYear, 2, calendar.march + daysBeforeMonth + day - 1));
    if (!Number.isFinite(stamp.getTime())) throw new Error('MARKET_HISTORY_INVALID_DATE');
    return String(stamp.getUTCFullYear()) + String(stamp.getUTCMonth() + 1).padStart(2, '0') + String(stamp.getUTCDate()).padStart(2, '0');
  }

  function normalizeDate(value) {
    let source = normalizeDigits(value).trim();
    const separated = source.match(/^(\d{4})[\/-](\d{1,2})[\/-](\d{1,2})$/);
    if (separated) {
      const year = Number(separated[1]);
      if (year >= 1200 && year <= 1499) return jalaliDateToGregorian(year, Number(separated[2]), Number(separated[3]));
    }
    if (/^(?:12|13|14)\d{6}$/.test(source)) throw new Error('MARKET_HISTORY_AMBIGUOUS_DATE_CALENDAR');
    if (/^\d{4}-\d{2}-\d{2}$/.test(source)) source = source.replaceAll('-', '');
    if (!/^\d{8}$/.test(source)) throw new Error('MARKET_HISTORY_INVALID_DATE');
    const year = Number(source.slice(0, 4));
    const month = Number(source.slice(4, 6));
    const day = Number(source.slice(6, 8));
    const stamp = new Date(Date.UTC(year, month - 1, day));
    if (stamp.getUTCFullYear() !== year || stamp.getUTCMonth() !== month - 1 || stamp.getUTCDate() !== day) {
      throw new Error('MARKET_HISTORY_INVALID_DATE');
    }
    return source;
  }

  function normalizeDailyHistory(payload, {
    expectedInsCode = null,
    minRows = 1,
    maxRows = MAX_DAILY_ROWS
  } = {}) {
    if (!Array.isArray(payload) ||
        !Number.isSafeInteger(minRows) || minRows < 1 ||
        !Number.isSafeInteger(maxRows) || maxRows < minRows ||
        payload.length < minRows || payload.length > maxRows) {
      throw new Error('MARKET_HISTORY_EMPTY_OR_OUT_OF_RANGE');
    }

    const seen = new Set();
    const rows = payload.map((item, index) => {
      if (!item || typeof item !== 'object' || Array.isArray(item)) {
        throw new Error('MARKET_HISTORY_ROW_INVALID_' + index);
      }
      const dateValues = [item.dEven, item.date].filter(value => value !== null && value !== undefined);
      if (!dateValues.length) throw new Error('MARKET_HISTORY_INVALID_DATE');
      const normalizedDates = dateValues.map(normalizeDate);
      if (new Set(normalizedDates).size > 1) throw new Error('MARKET_HISTORY_CONFLICTING_DATE_FIELDS');
      const date = normalizedDates[0];
      if (expectedInsCode !== null && expectedInsCode !== undefined &&
          item.insCode !== null && item.insCode !== undefined &&
          String(item.insCode) !== String(expectedInsCode)) {
        throw new Error('MARKET_HISTORY_INSCODE_MISMATCH');
      }
      if (seen.has(date)) throw new Error('MARKET_HISTORY_DUPLICATE_DATE');
      seen.add(date);
      const closeValues = [item.pClosing, item.close, item.price].filter(value => value !== null && value !== undefined);
      if (!closeValues.length) throw new Error('MARKET_HISTORY_INVALID_CLOSE');
      const closeNumbers = closeValues.map(Number);
      if (closeNumbers.some(price => !Number.isFinite(price) || price <= 0)) {
        throw new Error('MARKET_HISTORY_INVALID_CLOSE');
      }
      if (new Set(closeNumbers).size > 1) throw new Error('MARKET_HISTORY_CONFLICTING_CLOSE_FIELDS');
      const price = closeNumbers[0];
      return { date, close: price };
    });

    const sourceDates = rows.map(row => row.date);
    rows.sort((left, right) => left.date.localeCompare(right.date));
    return {
      rows,
      rowCount: rows.length,
      firstDate: rows[0].date,
      lastDate: rows.at(-1).date,
      reordered: sourceDates.some((date, index) => date !== rows[index].date)
    };
  }

  function parsePriceCsv(raw, {
    minRows = 15,
    maxRows = MAX_CSV_ROWS,
    maxChars = MAX_CSV_CHARS
  } = {}) {
    const source = String(raw ?? '').replace(/^\uFEFF/, '').trim();
    if (!source || source.length > maxChars) throw new Error('PRICE_CSV_EMPTY_OR_TOO_LARGE');

    const lines = source.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
    if (!lines.length) throw new Error('PRICE_CSV_EMPTY');
    const separator = lines[0].includes(';') ? ';' : lines[0].includes('\t') ? '\t' : ',';
    const cells = line => {
      const result = [];
      let value = '';
      let inQuotes = false;
      let afterQuote = false;
      for (let index = 0; index < line.length; index++) {
        const character = line[index];
        if (inQuotes) {
          if (character === '"') {
            if (line[index + 1] === '"') {
              value += '"';
              index++;
            } else {
              inQuotes = false;
              afterQuote = true;
            }
          } else {
            value += character;
          }
          continue;
        }
        if (afterQuote) {
          if (character === separator) {
            result.push(value.trim());
            value = '';
            afterQuote = false;
          } else if (character.trim() === '') {
            continue;
          } else {
            throw new Error('PRICE_CSV_QUOTE_INVALID');
          }
          continue;
        }
        if (character === separator) {
          result.push(value.trim());
          value = '';
          continue;
        }
        if (character === '"') {
          if (value.trim()) throw new Error('PRICE_CSV_QUOTE_INVALID');
          value = '';
          inQuotes = true;
          continue;
        }
        value += character;
      }
      if (inQuotes) throw new Error('PRICE_CSV_QUOTE_UNCLOSED');
      result.push(value.trim());
      return result;
    };
    const header = cells(lines[0]);
    const normalizedHeader = header.map(value => value.toLowerCase().replace(/[_\s-]/g, ''));
    const closeAliases = ['close', 'closingprice', 'closerial', 'closingpricerial', 'closetoman', 'closingpricetoman', 'قیمتپایانی', 'پایانی'];
    const adjustedCloseAliases = ['adjclose', 'adjustedclose', 'adjustedclosingprice'];
    const dateAliases = ['date', 'marketdate', 'deven', 'تاریخ'];
    const closeColumns = normalizedHeader.reduce((columns, value, index) => {
      if (closeAliases.includes(value)) columns.push(index);
      return columns;
    }, []);
    if (closeColumns.length > 1) throw new Error('PRICE_CSV_AMBIGUOUS_CLOSE_COLUMNS');
    let closeColumn = closeColumns[0] ?? -1;
    const adjustedCloseColumn = normalizedHeader.findIndex(value => adjustedCloseAliases.includes(value));
    const dateColumns = normalizedHeader.reduce((columns, value, index) => {
      if (dateAliases.includes(value)) columns.push(index);
      return columns;
    }, []);
    if (dateColumns.length > 1) throw new Error('PRICE_CSV_AMBIGUOUS_DATE_COLUMNS');
    const dateColumn = dateColumns[0] ?? -1;
    if (closeColumn < 0 && adjustedCloseColumn >= 0) {
      throw new Error('PRICE_CSV_ADJUSTED_CLOSE_BASIS_UNVERIFIED');
    }
    let firstDataLine = 0;
    if (closeColumn >= 0) {
      firstDataLine = 1;
    } else {
      if (header.length > 1) {
        throw new Error('برای CSV چندستونی، ستون close یا قیمت پایانی لازم است.');
      }
      closeColumn = 0;
    }
    if (dateColumn >= 0 && dateColumn === closeColumn) {
      throw new Error('PRICE_CSV_CLOSE_COLUMN_MISSING');
    }

    const parsed = [];
    const seenDates = new Set();
    for (let index = firstDataLine; index < lines.length; index++) {
      const row = cells(lines[index]);
      if (row.every(value => !value)) continue;
      if (row.length !== header.length) {
        throw new Error('PRICE_CSV_COLUMN_COUNT_MISMATCH_' + (index + 1));
      }
      const rawPrice = row[closeColumn];
      if (rawPrice === undefined || !rawPrice.trim()) {
        throw new Error('PRICE_CSV_ROW_INCOMPLETE_' + (index + 1));
      }
      const digits = normalizeDigits(rawPrice).replace(/[٬,]/g, '').replace(/٫/g, '.');
      const close = Number(digits);
      if (!Number.isFinite(close) || close <= 0) {
        throw new Error('قیمت نامعتبر در سطر ' + (index + 1));
      }

      let date = null;
      if (dateColumn >= 0) {
        if (row[dateColumn] === undefined || !row[dateColumn].trim()) {
          throw new Error('PRICE_CSV_DATE_MISSING_' + (index + 1));
        }
        date = normalizeDate(row[dateColumn]);
        if (seenDates.has(date)) throw new Error('PRICE_CSV_DUPLICATE_DATE');
        seenDates.add(date);
      }
      parsed.push({ date, close });
      if (parsed.length > maxRows) throw new Error('PRICE_CSV_TOO_MANY_ROWS');
    }

    if (parsed.length < minRows) {
      throw new Error('برای RSI حداقل ۱۵ قیمت پایانی معتبر لازم است.');
    }
    const sourceDates = parsed.map(row => row.date);
    if (dateColumn >= 0) parsed.sort((left, right) => left.date.localeCompare(right.date));
    Object.defineProperties(parsed, {
      hasDateColumn: { value: dateColumn >= 0, enumerable: false },
      dateSorted: { value: dateColumn >= 0 && parsed.some((row, index) => row.date !== sourceDates[index]), enumerable: false }
    });
    return parsed;
  }

  function detectPriceCsvUnit(raw) {
    const source = String(raw ?? '').replace(/^\uFEFF/, '');
    const line = source.split(/\r?\n/, 1)[0] || '';
    const separator = line.includes(';') ? ';' : line.includes('\t') ? '\t' : ',';
    const headers = [];
    let value = '';
    let quoted = false;
    for (let index = 0; index < line.length; index++) {
      const character = line[index];
      if (quoted) {
        if (character === '"' && line[index + 1] === '"') {
          value += '"';
          index++;
        } else if (character === '"') {
          quoted = false;
        } else {
          value += character;
        }
      } else if (character === separator) {
        headers.push(value.trim());
        value = '';
      } else if (character === '"' && !value.trim()) {
        quoted = true;
      } else {
        value += character;
      }
    }
    headers.push(value.trim());
    const normalized = headers.map(item => item.toLowerCase().replace(/[_\s-]/g, ''));
    const hasRial = normalized.some(item => ['closerial', 'closingpricerial'].includes(item));
    const hasToman = normalized.some(item => ['closetoman', 'closingpricetoman'].includes(item));
    if (hasRial === hasToman) return 'UNKNOWN';
    return hasRial ? 'RIAL' : 'TOMAN';
  }

  function classifyFetchFailure(error) {
    const code = error?.cause?.code || error?.code || null;
    const message = String(error?.message || '');
    const statusMatch = typeof code === 'string' ? code.match(/^TSETMC_HTTP_(\d{3})$/) : null;
    const httpStatus = Number(error?.status || statusMatch?.[1] || 0) || null;
    if (httpStatus === 403) return { status: 'UNVERIFIED_ACCESS_DENIED', category: 'ACCESS_DENIED', code, httpStatus };
    if (httpStatus === 429) return { status: 'UNVERIFIED_RATE_LIMITED', category: 'RATE_LIMIT', code, httpStatus };
    if (code === 'TSETMC_NON_JSON_RESPONSE' || message === 'TSETMC_NON_JSON_RESPONSE') {
      return { status: 'UNVERIFIED_NON_JSON_RESPONSE', category: 'INVALID_RESPONSE', code, httpStatus };
    }
    if (code === 'TSETMC_JSON_INVALID' || message === 'TSETMC_JSON_INVALID') {
      return { status: 'UNVERIFIED_INVALID_JSON', category: 'INVALID_RESPONSE', code, httpStatus };
    }
    if (['ENOTFOUND', 'EAI_AGAIN', 'EAI_FAIL', 'ENODATA'].includes(code)) {
      return { status: 'UNVERIFIED_DNS_ERROR', category: 'DNS', code, httpStatus };
    }
    if (typeof code === 'string' &&
        (/^ERR_TLS_/.test(code) || /^ERR_SSL_/.test(code) ||
         /^CERT_/.test(code) || ['DEPTH_ZERO_SELF_SIGNED_CERT', 'UNABLE_TO_VERIFY_LEAF_SIGNATURE'].includes(code))) {
      return { status: 'UNVERIFIED_TLS_ERROR', category: 'TLS', code, httpStatus };
    }
    if (error?.name === 'AbortError' ||
        ['UND_ERR_CONNECT_TIMEOUT', 'UND_ERR_HEADERS_TIMEOUT', 'ETIMEDOUT', 'ECONNREFUSED',
         'ECONNRESET', 'ENETUNREACH', 'EHOSTUNREACH', 'EPIPE'].includes(code) ||
        error instanceof TypeError && !httpStatus) {
      return { status: 'UNVERIFIED_NETWORK', category: 'NETWORK', code, httpStatus };
    }
    if (httpStatus) return { status: 'UNVERIFIED_UPSTREAM_HTTP_ERROR', category: 'HTTP', code, httpStatus };
    return { status: 'UNVERIFIED_UPSTREAM_ERROR', category: 'UPSTREAM', code, httpStatus };
  }

  return {
    MAX_DAILY_ROWS,
    MAX_CSV_ROWS,
    normalizeDate,
    normalizeSymbol,
    normalizeDailyHistory,
    parsePriceCsv,
    detectPriceCsvUnit,
    classifyFetchFailure
  };
});
