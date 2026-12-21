'use strict';
(function attach(root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.SahambanMarketHistoryAnalysisV1 = api;
})(typeof globalThis !== 'undefined' ? globalThis : null, function createMarketHistoryAnalysis() {
  const MAX_TEXT_CHARS = 2 * 1024 * 1024;
  const MAX_ROWS = 20001;
  const CLOSE_HEADERS = new Set(['close', 'closingprice', 'closeprice', 'adjclose', 'قیمتپایانی', 'پایانی']);
  const DATE_HEADERS = new Set(['date', 'datetime', 'marketdate', 'تاریخ', 'تاریخمعامله', 'تاریخبازار', 'deven']);
  const digits = value => String(value ?? '')
    .replace(/[۰-۹]/g, d => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, d => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
  const headerName = value => digits(value).normalize('NFKC')
    .replace(/[\u200c\u200e\u200f\ufeff]/g, '').toLowerCase().replace(/[\s_-]/g, '');
  const pad2 = value => String(value).padStart(2, '0');

  function detectDelimiter(text) {
    const counts = new Map([[',', 0], [';', 0], ['\t', 0]]);
    let quoted = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (quoted) {
        if (c === '"' && text[i + 1] === '"') { i++; continue; }
        if (c === '"') quoted = false;
        continue;
      }
      if (c === '"') { quoted = true; continue; }
      if (c === '\n' || c === '\r') break;
      if (counts.has(c)) counts.set(c, counts.get(c) + 1);
    }
    let best = null;
    for (const [delimiter, count] of counts) {
      if (count > 0 && (!best || count > counts.get(best))) best = delimiter;
    }
    return best;
  }

  function parseRows(text, delimiter) {
    const rows = [];
    let row = [], cell = '', quoted = false, afterQuote = false;
    const pushCell = () => { row.push(cell.trim()); cell = ''; afterQuote = false; };
    const pushRow = () => {
      pushCell();
      if (row.some(value => value !== '')) rows.push(row);
      row = [];
      if (rows.length > MAX_ROWS) throw new Error('حداکثر ۲۰ هزار رکورد تاریخی مجاز است.');
    };
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (quoted) {
        if (c === '"') {
          if (text[i + 1] === '"') { cell += '"'; i++; }
          else { quoted = false; afterQuote = true; }
        } else cell += c;
        continue;
      }
      if (afterQuote) {
        if (delimiter && c === delimiter) { pushCell(); continue; }
        if (c === ' ' || c === '\t') continue;
        if (c === '\n' || c === '\r') {
          if (c === '\r' && text[i + 1] === '\n') i++;
          pushRow();
          continue;
        }
        throw new Error('ساختار نقل‌قول در CSV نامعتبر است.');
      }
      if (c === '"') {
        if (cell.trim() !== '') throw new Error('نقل‌قول در محل نامعتبر CSV.');
        cell = '';
        quoted = true;
        continue;
      }
      if (delimiter && c === delimiter) { pushCell(); continue; }
      if (c === '\n' || c === '\r') {
        if (c === '\r' && text[i + 1] === '\n') i++;
        pushRow();
        continue;
      }
      cell += c;
    }
    if (quoted) throw new Error('نقل‌قول ناقص در CSV.');
    row.push(cell.trim());
    if (row.some(value => value !== '')) rows.push(row);
    if (rows.length > MAX_ROWS) throw new Error('حداکثر ۲۰ هزار رکورد تاریخی مجاز است.');
    return rows;
  }

  function parsePrice(raw, line) {
    let value = digits(raw).normalize('NFKC').trim()
      .replace(/[\s\u00a0\u202f]/g, '').replace(/٫/g, '.');
    if (!value) throw new Error('قیمت خالی در سطر ' + line + '.');
    if (value.includes('٬')) {
      if (!/^\d{1,3}(?:٬\d{3})+(?:\.\d+)?$/.test(value)) throw new Error('قیمت نامعتبر در سطر ' + line + '.');
      value = value.replace(/٬/g, '');
    }
    if (value.includes(',')) {
      if (!/^\d{1,3}(?:,\d{3})+(?:\.\d+)?$/.test(value)) throw new Error('قیمت نامعتبر در سطر ' + line + '.');
      value = value.replace(/,/g, '');
    }
    if (!/^\d+(?:\.\d+)?$/.test(value)) throw new Error('قیمت نامعتبر در سطر ' + line + '.');
    const number = Number(value);
    if (!Number.isFinite(number) || number <= 0 || number > Number.MAX_SAFE_INTEGER) {
      throw new Error('قیمت نامعتبر یا خارج از دقت امن در سطر ' + line + '.');
    }
    return number;
  }

  function jalaliToGregorian(jy, jm, jd) {
    let gy;
    if (jy > 979) { gy = 1600; jy -= 979; }
    else gy = 621;
    let days = (365 * jy) + (Math.floor(jy / 33) * 8) +
      Math.floor((jy % 33 + 3) / 4) + 78 + jd +
      (jm < 7 ? (jm - 1) * 31 : (jm - 7) * 30 + 186);
    gy += 400 * Math.floor(days / 146097);
    days %= 146097;
    if (days > 36524) {
      gy += 100 * Math.floor(--days / 36524);
      days %= 36524;
      if (days >= 365) days++;
    }
    gy += 4 * Math.floor(days / 1461);
    days %= 1461;
    if (days > 365) {
      gy += Math.floor((days - 1) / 365);
      days = (days - 1) % 365;
    }
    let gd = days + 1;
    const leap = gy % 4 === 0 && (gy % 100 !== 0 || gy % 400 === 0);
    const monthDays = [0, 31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
    let gm = 1;
    while (gm <= 12 && gd > monthDays[gm]) { gd -= monthDays[gm]; gm++; }
    return [gy, gm, gd];
  }

  function jalaliYearLength(year) {
    const start = jalaliToGregorian(year, 1, 1);
    const next = jalaliToGregorian(year + 1, 1, 1);
    const a = Date.UTC(start[0], start[1] - 1, start[2]);
    const b = Date.UTC(next[0], next[1] - 1, next[2]);
    return Math.round((b - a) / 86400000);
  }

  function parseDate(raw, line) {
    const value = digits(raw).normalize('NFKC').trim();
    let match = value.match(/^(\d{4})([-/.])(\d{1,2})\2(\d{1,2})$/);
    let year, month, day;
    if (match) {
      year = Number(match[1]); month = Number(match[3]); day = Number(match[4]);
    } else {
      match = value.match(/^(\d{4})(\d{2})(\d{2})$/);
      if (!match) throw new Error('تاریخ نامعتبر در سطر ' + line + '؛ قالب YYYY/MM/DD یا YYYY-MM-DD لازم است.');
      year = Number(match[1]); month = Number(match[2]); day = Number(match[3]);
    }
    if (year >= 1300 && year <= 1599) {
      if (month < 1 || month > 12) throw new Error('تاریخ شمسی نامعتبر در سطر ' + line + '.');
      const maxDay = month <= 6 ? 31 : month <= 11 ? 30 : jalaliYearLength(year) - 336;
      if (day < 1 || day > maxDay) throw new Error('تاریخ شمسی نامعتبر در سطر ' + line + '.');
      return { key: String(year) + pad2(month) + pad2(day), calendar: 'jalali' };
    }
    if (year >= 1900 && year <= 2200) {
      const date = new Date(Date.UTC(year, month - 1, day));
      if (month < 1 || month > 12 || day < 1 || date.getUTCFullYear() !== year ||
          date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) {
        throw new Error('تاریخ میلادی نامعتبر در سطر ' + line + '.');
      }
      return { key: String(year) + pad2(month) + pad2(day), calendar: 'gregorian' };
    }
    throw new Error('سال تاریخ در سطر ' + line + ' پشتیبانی نمی‌شود.');
  }

  function parsePrices(raw) {
    if (typeof raw !== 'string') throw new Error('داده تاریخی باید متن باشد.');
    if (raw.length > MAX_TEXT_CHARS) throw new Error('حجم داده تاریخی بیش از حد مجاز است.');
    const text = raw.replace(/^\ufeff/, '').trim();
    if (!text) throw new Error('داده‌ای وارد نشده است.');
    const delimiter = detectDelimiter(text);
    const rows = parseRows(text, delimiter);
    if (!rows.length) throw new Error('داده‌ای وارد نشده است.');
    const header = rows[0].map(headerName);
    const closeColumns = header.reduce((matches, value, index) => {
      if (CLOSE_HEADERS.has(value)) matches.push(index);
      return matches;
    }, []);
    if (closeColumns.length > 1) {
      throw new Error('CSV بیش از یک ستون قیمت پایانی دارد؛ فقط یک ستون close یا adjclose باید وجود داشته باشد.');
    }
    const dateColumns = header.reduce((matches, value, index) => {
      if (DATE_HEADERS.has(value)) matches.push(index);
      return matches;
    }, []);
    if (dateColumns.length > 1) {
      throw new Error('CSV بیش از یک ستون تاریخ دارد؛ فقط یک ستون date یا تاریخ باید وجود داشته باشد.');
    }
    const closeCol = closeColumns[0] ?? -1;
    const dateCol = dateColumns[0] ?? -1;
    const hasHeader = closeCol >= 0;
    if (!hasHeader && rows[0].length > 1) {
      throw new Error('برای CSV چندستونی، ستون close یا قیمت پایانی لازم است.');
    }
    if (hasHeader && dateCol >= 0 && dateCol === closeCol) {
      throw new Error('ستون تاریخ و قیمت پایانی باید جدا باشند.');
    }
    const valueColumn = hasHeader ? closeCol : 0;
    const dateColumn = hasHeader ? dateCol : -1;
    const dataRows = hasHeader ? rows.slice(1) : rows;
    const records = [];
    let calendar = null;
    for (let index = 0; index < dataRows.length; index++) {
      const row = dataRows[index];
      const line = index + (hasHeader ? 2 : 1);
      if (hasHeader && row.length !== rows[0].length) {
        throw new Error('تعداد ستون‌های سطر ' + line + ' با سرستون CSV برابر نیست.');
      }
      if (row.length <= valueColumn || (dateColumn >= 0 && row.length <= dateColumn)) {
        throw new Error('ستون لازم در سطر ' + line + ' وجود ندارد.');
      }
      const price = parsePrice(row[valueColumn], line);
      if (dateColumn >= 0) {
        const date = parseDate(row[dateColumn], line);
        if (calendar && calendar !== date.calendar) throw new Error('در یک فایل، تاریخ شمسی و میلادی را با هم ترکیب نکنید.');
        calendar = date.calendar;
        records.push({ price, dateKey: date.key });
      } else records.push({ price });
    }
    if (records.length > 20000) throw new Error('حداکثر ۲۰ هزار قیمت در هر تحلیل مجاز است.');
    let dateSorted = false;
    if (dateColumn >= 0) {
      const seen = new Set();
      for (const record of records) {
        if (seen.has(record.dateKey)) throw new Error('تاریخ تکراری در فایل تاریخی: ' + record.dateKey + '.');
        seen.add(record.dateKey);
      }
    }
    if (records.length < 15) throw new Error('برای RSI حداقل ۱۵ قیمت پایانی معتبر لازم است.');
    if (dateColumn >= 0) {
      const sorted = [...records].sort((a, b) => a.dateKey.localeCompare(b.dateKey));
      dateSorted = sorted.some((record, index) => record !== records[index]);
      records.splice(0, records.length, ...sorted);
    }
    return {
      values: records.map(record => record.price),
      hasDateColumn: dateColumn >= 0,
      dateSorted,
      calendar,
      count: records.length
    };
  }

  return Object.freeze({ parsePrices });
});
