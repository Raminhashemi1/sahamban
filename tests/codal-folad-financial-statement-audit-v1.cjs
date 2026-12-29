'use strict';
// Capture one exact parent-only Folad interim filing (PDF + XLSX) through the
// official CODAL relay. Process source bytes in memory and persist only
// SHA-256/provenance plus allowlisted financial row/cell candidates.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { buildRelayRoot } = require('./codal-iran-relay-document-capture-v1.cjs');
const {
  searchByTracingNo,
  buildOfficialPdfUrl,
  captureOfficialDocument,
  normalizeFa
} = require('./codal-iran-relay-registration-notice-capture-v1.cjs');
const { extractDocumentTextInMemory } = require('./codal-folad-registration-attachment-audit-v1.cjs');
const xlsxPreview = require('../codal-xlsx-preview-v141.js');

const TOKEN_MIN_LENGTH = 32;
const SEARCH_WINDOW = Object.freeze({ fromDate: '1405/07/01', toDate: '1405/07/30' });
const EXPECTED_ISSUER = 'فولاد مبارکه اصفهان';
const TARGETS = Object.freeze([
  Object.freeze({
    tracingNo: '1612323',
    role: 'parent_only_interim_six_month',
    titleIncludes: 'صورت',
    expectedLetterSerial: 'qV4MKXMUUbQQQaQQQ9cOOObOOO8qmo3wRg==',
    expectedLetterType: 6,
    expectedPublishDate: '1405/07/30',
    capturePdf: true
  }),
  Object.freeze({
    tracingNo: '1618277',
    role: 'related_operating_profit_explanation_n26',
    titleIncludes: 'توضیحات',
    expectedLetterSerial: 'q1TwzvITsscrZmqLPHatbw==',
    expectedLetterType: 174,
    expectedPublishDate: '1405/07/30',
    capturePdf: false
  })
].map(target => Object.freeze({ ...target, window: SEARCH_WINDOW })));

const SENSITIVE = /(?:^|[\s:：])(?:کد|شناسه|نام|اسم|فامیل|شماره)(?:\s|$|[:：])|\b(?:id|name|full\s*name|account|code|username|user\s*id|customer|member|serial\s*number)\b|کد\s*ملی|شماره\s*ملی|شناسه\s*ملی|شناسنامه|تاریخ\s*تولد|نام\s*و\s*نام\s*خانوادگی|نشانی|آدرس|ادرس|موبایل|تلفن|امضا|امضاء|پست\s*الکترونیک|ایمیل|شماره\s*(?:حساب|شبا|کارت|قرارداد|پرونده|پرسنلی|تلفن|تماس|گذرنامه|پاسپورت)|حساب\s*بانکی|کد\s*اقتصادی|شناسه\s*اقتصادی|کد\s*پستی|شناسه\s*مشتری|کد\s*مشتری|کد\s*پرسنلی|شماره\s*ثبت|iban|swift|bic|bank\s*account|account\s*(?:number|no\.?)|national\s*id|passport|postal\s*code|zip\s*code|phone|mobile|email|address|signature|employee\s*id|customer\s*id/i;
const NUMERIC = /^-?(?:\d+)(?:\.\d+)?(?:[eE][+-]?\d{1,3})?$/;
const FINANCIAL_LABELS = Object.freeze([
  { id: 'operating_revenue', pattern: /درامد\s*(?:های)?\s*عملیاتی|فروش\s*خالص/ },
  { id: 'cost_of_revenue', pattern: /بهای\s*تمام\s*شده\s*(?:درامد|فروش)/ },
  { id: 'gross_profit', pattern: /سود\s*\(?زیان\)?\s*ناخالص|سود\s*ناخالص/ },
  { id: 'operating_profit', pattern: /سود\s*\(?زیان\)?\s*عملیاتی|سود\s*عملیاتی/ },
  { id: 'net_profit', pattern: /سود\s*\(?زیان\)?\s*خالص|سود\s*خالص/ },
  { id: 'finance_costs', pattern: /هزینه\s*(?:های)?\s*مالی/ },
  { id: 'operating_cash_flow', pattern: /خالص\s*جریان\s*وجه\s*نقد.*فعالیت\s*های\s*عملیاتی|جریان\s*وجه\s*نقد\s*عملیاتی/ },
  { id: 'capital_expenditure', pattern: /خرید\s*دارایی\s*های\s*ثابت\s*مشهود|پرداخت\s*بابت\s*خرید\s*دارایی\s*ثابت/ },
  { id: 'cash', pattern: /موجودی\s*نقد|وجه\s*نقد/ },
  { id: 'trade_receivables', pattern: /دریافتنی\s*های\s*تجاری|حساب\s*های\s*دریافتنی/ },
  { id: 'inventory', pattern: /موجودی\s*(?:مواد\s*و\s*)?کالا/ },
  { id: 'current_assets', pattern: /جمع\s*دارایی\s*های\s*جاری/ },
  { id: 'total_assets', pattern: /جمع\s*دارایی\s*ها/ },
  { id: 'current_liabilities', pattern: /جمع\s*بدهی\s*های\s*جاری/ },
  { id: 'total_liabilities', pattern: /جمع\s*بدهی\s*ها/ },
  { id: 'equity', pattern: /جمع\s*حقوق\s*مالکانه/ },
  { id: 'borrowings', pattern: /تسهیلات\s*مالی\s*(?:دریافتی)?|وام\s*های\s*دریافتی/ },
  { id: 'trade_payables', pattern: /پرداختنی\s*های\s*تجاری|حساب\s*های\s*پرداختنی/ }
]);

function normalizeDigits(value) {
  return String(value ?? '')
    .replace(/[۰-۹]/g, ch => String(ch.charCodeAt(0) - 1776))
    .replace(/[٠-٩]/g, ch => String(ch.charCodeAt(0) - 1632));
}
function safeCode(error) {
  return String(error?.message || error || 'UNKNOWN_ERROR')
    .toUpperCase().replace(/[^A-Z0-9_]/g, '').slice(0, 120) || 'UNKNOWN_ERROR';
}
function buildOfficialExcelUrl(letter) {
  const serial = String(letter?.letterSerial ?? '');
  if (!/^[A-Za-z0-9+/=_-]{8,256}$/.test(serial)) throw new Error('CODAL_EXCEL_LETTER_SERIAL_INVALID');
  return 'https://excel.codal.ir/service/Excel/GetAll/' + encodeURIComponent(serial) + '/0';
}
function assertExpectedMetadata(meta, target) {
  if (meta.tracingNo !== target.tracingNo || meta.symbol !== 'فولاد') throw new Error('CODAL_TRACING_IDENTITY_MISMATCH');
  if (meta.letterSerial !== target.expectedLetterSerial || meta.letterType !== target.expectedLetterType) {
    throw new Error('CODAL_LETTER_SERIAL_OR_TYPE_MISMATCH');
  }
  if (!normalizeDigits(meta.publishDateTime).replace(/[.-]/g, '/').startsWith(target.expectedPublishDate)) {
    throw new Error('CODAL_PUBLISH_DATE_MISMATCH');
  }
  if (!normalizeFa(meta.title).includes(normalizeFa(target.titleIncludes))) throw new Error('CODAL_TITLE_MISMATCH');
}
function safeMetadata(meta, target) {
  return {
    tracingNo: meta.tracingNo,
    role: target.role,
    titleVerified: true,
    symbol: meta.symbol,
    publishDateTime: normalizeDigits(meta.publishDateTime),
    letterSerial: meta.letterSerial,
    letterType: meta.letterType,
    hasPdf: meta.hasPdf,
    rawSearchPayloadSha256: meta.rawSearchPayloadSha256,
    upstreamUrl: meta.upstreamUrl,
    status: 'OFFICIAL_CODAL_SEARCH_METADATA_CAPTURED'
  };
}
function identityFacts(text) {
  const normalized = normalizeDigits(normalizeFa(text)).replace(/[.-]/g, '/');
  const issuerNamePresent = normalized.includes(normalizeFa(EXPECTED_ISSUER));
  const periodEndPresent = /(^|[^\d])1405\/06\/31([^\d]|$)/.test(normalized);
  const standaloneLabelPresent = /شرکت\s*اصلی/.test(normalized);
  const consolidatedLabelPresent = /تلفیقی/.test(normalized);
  const unauditedLabelPresent = /حسابرسی\s*نشده/.test(normalized);
  const auditedLabelPresent = /حسابرسی\s*شده/.test(normalized);
  const auditStatusAmbiguous = unauditedLabelPresent && auditedLabelPresent;
  const unitHint = /میلیون\s*ریال/.test(normalized) ? 'MILLION_IRR'
    : /هزار\s*ریال/.test(normalized) ? 'THOUSAND_IRR'
    : /ریال/.test(normalized) ? 'IRR'
    : /تومان/.test(normalized) ? 'TOMAN' : 'UNKNOWN';
  return {
    issuerNamePresent,
    periodEndPresent,
    standaloneLabelPresent,
    consolidatedLabelPresent,
    auditStatus: unauditedLabelPresent ? 'UNAUDITED' : auditedLabelPresent ? 'AUDITED' : 'UNKNOWN',
    unauditedLabelPresent,
    auditedLabelPresent,
    auditStatusAmbiguous,
    unitHint
  };
}
function containsSensitiveText(value) {
  return SENSITIVE.test(normalizeFa(value));
}

function columnNumber(ref) {
  const letters = String(ref).match(/^([A-Z]{1,3})[1-9][0-9]{0,6}$/)?.[1];
  if (!letters) return Number.MAX_SAFE_INTEGER;
  let value = 0;
  for (const ch of letters) value = value * 26 + ch.charCodeAt(0) - 64;
  return value;
}
function cellCoordinates(ref) {
  const match = String(ref || '').match(/^([A-Z]{1,3})([1-9][0-9]{0,6})$/);
  if (!match) return null;
  const column = columnNumber(String(ref));
  const row = Number(match[2]);
  return Number.isSafeInteger(column) && column <= 16384 && row <= 1048576
    ? { column, row } : null;
}
const SAFE_SHEET_NAME_CLASSES = new Map([
  ['صورت مالی', 'FINANCIAL_STATEMENT'],
  ['ترازنامه', 'BALANCE_SHEET'],
  ['صورت وضعیت مالی', 'BALANCE_SHEET'],
  ['صورت سود و زیان', 'INCOME_STATEMENT'],
  ['صورت سود و زیان جامع', 'COMPREHENSIVE_INCOME_STATEMENT'],
  ['صورت جریان وجوه نقد', 'CASH_FLOW_STATEMENT'],
  ['جریان وجوه نقد', 'CASH_FLOW_STATEMENT'],
  ['یادداشت های توضیحی', 'NOTES'],
  ['سرمایه', 'EQUITY'],
  ['balance sheet', 'BALANCE_SHEET'],
  ['income statement', 'INCOME_STATEMENT'],
  ['cash flow statement', 'CASH_FLOW_STATEMENT'],
  ['notes', 'NOTES'],
  ['equity', 'EQUITY'],
  ['assets', 'ASSETS'],
  ['liabilities', 'LIABILITIES']
].map(([name, label]) => [normalizeFa(name).toLowerCase(), label]));
function safeSheetName(value) {
  const normalized = normalizeFa(value).toLowerCase();
  return SAFE_SHEET_NAME_CLASSES.get(normalized) || 'REDACTED_SHEET_NAME';
}
function extractFinancialRows(sheets) {
  const rows = [];
  let formulaCellsExcluded = 0;
  let sensitiveColumnValuesExcluded = 0;
  let rowsTruncated = false;
  let valuesTruncated = false;
  let sensitiveMergedRangesApplied = 0;
  for (let sheetIndex = 0; sheetIndex < sheets.length; sheetIndex++) {
    const sheet = sheets[sheetIndex] || {};
    const sheetCells = Array.isArray(sheet.cells) ? sheet.cells : [];
    const sensitiveCells = sheetCells.filter(cell => containsSensitiveText(cell.text));
    const sensitiveColumns = new Set(sensitiveCells
      .map(cell => columnNumber(cell.cell))
      .filter(column => column !== Number.MAX_SAFE_INTEGER));
    const sensitiveColumnIntervals = [];
    const appliedMergedRanges = new Set();
    for (const cell of sensitiveCells) {
      const coordinate = cellCoordinates(cell.cell);
      if (!coordinate) continue;
      for (const range of Array.isArray(sheet.mergedRanges) ? sheet.mergedRanges : []) {
        const start = cellCoordinates(range.startCell || String(range.ref || '').split(':')[0]);
        const end = cellCoordinates(range.endCell || String(range.ref || '').split(':')[1]);
        if (!start || !end || start.column > end.column || start.row > end.row) continue;
        if (coordinate.column < start.column || coordinate.column > end.column ||
            coordinate.row < start.row || coordinate.row > end.row) continue;
        sensitiveColumnIntervals.push([start.column, end.column]);
        appliedMergedRanges.add(range.ref || (start.column + ':' + start.row + ':' + end.column + ':' + end.row));
      }
    }
    sensitiveColumnIntervals.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const mergedSensitiveIntervals = [];
    for (const interval of sensitiveColumnIntervals) {
      const last = mergedSensitiveIntervals[mergedSensitiveIntervals.length - 1];
      if (last && interval[0] <= last[1] + 1) last[1] = Math.max(last[1], interval[1]);
      else mergedSensitiveIntervals.push(interval.slice());
    }
    const isSensitiveColumn = column => {
      if (sensitiveColumns.has(column)) return true;
      let low = 0, high = mergedSensitiveIntervals.length - 1;
      while (low <= high) {
        const middle = (low + high) >> 1;
        const interval = mergedSensitiveIntervals[middle];
        if (column < interval[0]) high = middle - 1;
        else if (column > interval[1]) low = middle + 1;
        else return true;
      }
      return false;
    };
    const byRow = new Map();
    for (const cell of sheetCells) {
      const match = String(cell.cell || '').match(/^[A-Z]{1,3}([1-9][0-9]{0,6})$/);
      if (!match) continue;
      const rowNumber = Number(match[1]);
      if (!byRow.has(rowNumber)) byRow.set(rowNumber, []);
      byRow.get(rowNumber).push(cell);
    }
    sensitiveMergedRangesApplied += appliedMergedRanges.size;
    for (const [rowNumber, cells] of byRow) {
      if (cells.some(cell => containsSensitiveText(cell.text))) continue;
      const ordered = cells.slice().sort((a, b) => columnNumber(a.cell) - columnNumber(b.cell));
      let label = null, category = null;
      for (const cell of ordered) {
        const value = normalizeFa(cell.text);
        const found = FINANCIAL_LABELS.find(item => item.pattern.test(value));
        if (found) { label = cell; category = found.id; break; }
      }
      if (!label) continue;
      formulaCellsExcluded += ordered.filter(cell => cell.formula).length;
      const numericCandidates = ordered.filter(cell => !cell.formula && cell !== label &&
        NUMERIC.test(String(cell.text ?? '').trim()));
      const redactedNumericCells = numericCandidates.filter(cell => isSensitiveColumn(columnNumber(cell.cell)));
      sensitiveColumnValuesExcluded += redactedNumericCells.length;
      const numericCells = numericCandidates.filter(cell => !isSensitiveColumn(columnNumber(cell.cell)));
      if (numericCells.length > 12) valuesTruncated = true;
      const values = numericCells.slice(0, 12).map(cell => ({
        cell: String(cell.cell), value: String(cell.text).trim()
      }));
      if (!values.length) continue;
      rows.push({
        category,
        sheetIndex,
        sheetName: safeSheetName(sheet.name),
        row: rowNumber,
        labelCell: String(label.cell),
        values
      });
      if (rows.length >= 300) { rowsTruncated = true; break; }
    }
    if (rowsTruncated) break;
  }
  return { rows, formulaCellsExcluded, sensitiveColumnValuesExcluded, sensitiveMergedRangesApplied, rowsTruncated, valuesTruncated };
}
function safeCapture(captured, expectedFormat) {
  if (!captured || captured.format !== expectedFormat || !Buffer.isBuffer(captured.bytes) ||
      captured.bytes.length < 8 || captured.bytes.length > 15 * 1024 * 1024 ||
      !/^[a-f0-9]{64}$/.test(String(captured.sha256 || '')) ||
      captured.reportedSha256Matches !== true ||
      captured.transport !== 'iran' || captured.relaySource !== 'CODAL_DIRECT' ||
      captured.upstreamStatus !== '200' || captured.upstreamUrlMatches !== true) {
    throw new Error('CODAL_DOCUMENT_CAPTURE_UNVERIFIED');
  }
  return {
    format: captured.format,
    byteCount: captured.byteCount,
    sha256: captured.sha256,
    sourceUrl: captured.sourceUrl,
    contentType: captured.contentType,
    transportProvenanceVerified: true,
    documentBytesPersisted: false
  };
}
async function defaultParseXlsx(bytes) {
  const copy = Uint8Array.from(bytes);
  try {
    return await xlsxPreview.extract({
      name: 'codal-folad-1612323.xlsx',
      size: copy.byteLength,
      arrayBuffer: async () => copy.buffer
    }, { cellLimit: 5000, maxScannedCells: 50000 });
  } finally { copy.fill(0); }
}
async function run({
  appName = process.env.LIARA_APP_NAME,
  token = process.env.CODAL_RELAY_TOKEN,
  fetchImpl = globalThis.fetch,
  extractPdf = bytes => extractDocumentTextInMemory(bytes, { format: 'PDF', details: true }),
  parseXlsx = defaultParseXlsx,
  outputDir = path.join('test-artifacts', 'codal-folad-financial-statement-audit-v1'),
  timeoutMs = 30000
} = {}) {
  const root = buildRelayRoot(appName);
  if (typeof token !== 'string' || token.length < TOKEN_MIN_LENGTH) throw new Error('CODAL_RELAY_TOKEN_INVALID');
  if (typeof fetchImpl !== 'function' || typeof extractPdf !== 'function' || typeof parseXlsx !== 'function') {
    throw new Error('CODAL_AUDIT_DEPENDENCY_INVALID');
  }
  fs.mkdirSync(outputDir, { recursive: true });
  const report = {
    schema: 'sahamban.codal.folad-financial-statement-audit.v2',
    checkedAt: new Date().toISOString(),
    symbol: 'فولاد',
    scope: 'One exact parent-only six-month 1405/06/31 interim filing. PDF and XLSX bytes are processed in memory; only SHA-256/provenance and allowlisted financial row/cell candidates are persisted.',
    searchWindow: SEARCH_WINDOW,
    requests: [],
    pdf: null,
    xlsx: null,
    pdfIdentity: null,
    xlsxIdentity: null,
    financialRows: [],
    workbook: null,
    explanationNoticeMetadataCaptured: false,
    explanatoryAttachmentRead: false,
    rawPdfPersisted: false,
    rawXlsxPersisted: false,
    rawTextPersisted: false,
    onlySanitizedMetadataPersisted: true,
    humanReviewComplete: false,
    issuerIdentityVerified: false,
    statementScopeVerified: false,
    financialFiguresVerified: false,
    priceBasisAttested: false,
    priceAdjustmentAllowed: false,
    totalReturnApproved: false,
    entryEligible: false,
    tradingSignalsEnabled: false,
    errors: [],
    status: 'INCOMPLETE'
  };
  let interimMeta = null;
  let pdfCapture = null, xlsxCapture = null;
  try {
    for (const target of TARGETS) {
      try {
        const meta = await searchByTracingNo({
          root, token, tracingNo: target.tracingNo, target, fetchImpl, timeoutMs, window: target.window
        });
        assertExpectedMetadata(meta, target);
        const safe = safeMetadata(meta, target);
        report.requests.push(safe);
        if (target.tracingNo === '1612323') interimMeta = meta;
        else report.explanationNoticeMetadataCaptured = true;
        meta.matchedLetter = null;
      } catch (error) {
        report.errors.push({ scope: target.role, code: safeCode(error) });
        report.requests.push({ tracingNo: target.tracingNo, role: target.role, status: 'METADATA_CAPTURE_FAILED', code: safeCode(error) });
      }
    }
    if (!interimMeta) throw new Error('CODAL_INTERIM_METADATA_MISSING');
    if (interimMeta.hasPdf !== true) throw new Error('CODAL_INTERIM_PDF_NOT_ADVERTISED');
    const pdfUrl = buildOfficialPdfUrl(interimMeta);
    const excelUrl = buildOfficialExcelUrl(interimMeta);
    pdfCapture = await captureOfficialDocument({ root, token, sourceUrl: pdfUrl, fetchImpl, timeoutMs });
    report.pdf = safeCapture(pdfCapture, 'PDF');
    const extraction = await extractPdf(pdfCapture.bytes);
    if (!extraction || typeof extraction.text !== 'string' || !extraction.text.trim() ||
        !Number.isSafeInteger(extraction.pageCount) || extraction.pageCount < 1) {
      throw new Error('CODAL_PDF_TEXT_EXTRACTION_INCOMPLETE');
    }
    const pdfFacts = identityFacts(extraction.text);
    const extractedTextCharacters = extraction.text.length;
    report.pdfIdentity = {
      ...pdfFacts,
      pageCount: extraction.pageCount,
      extractionMethod: String(extraction.extractionMethod || 'UNKNOWN').slice(0, 80),
      extractedTextCharacters,
      ocrPages: Array.isArray(extraction.ocrPages) ? extraction.ocrPages.slice(0, 180) : [],
      ocrMinimumConfidence: Number.isFinite(extraction.ocrMinimumConfidence) ? extraction.ocrMinimumConfidence : null
    };
    extraction.text = '';
    pdfCapture.bytes.fill(0);
    pdfCapture = null;

    xlsxCapture = await captureOfficialDocument({ root, token, sourceUrl: excelUrl, fetchImpl, timeoutMs });
    report.xlsx = safeCapture(xlsxCapture, 'XLSX');
    const parsed = await parseXlsx(xlsxCapture.bytes);
    if (!parsed || !Array.isArray(parsed.sheets) || !parsed.sheets.length) throw new Error('CODAL_XLSX_EXTRACTION_INCOMPLETE');
    let workbookTexts = parsed.sheets.flatMap(sheet => (sheet.cells || []).map(cell => String(cell.text ?? '')));
    const workbookFacts = identityFacts(workbookTexts.join('\n'));
    const extractedRows = extractFinancialRows(parsed.sheets);
    report.xlsxIdentity = workbookFacts;
    report.workbook = {
      workbookSheetCount: Number.isSafeInteger(parsed.workbookSheetCount) ? parsed.workbookSheetCount : parsed.sheets.length,
      parsedSheetCount: parsed.sheets.length,
      truncatedSheets: parsed.truncatedSheets === true,
      totalCells: Number.isSafeInteger(parsed.totalCells) ? parsed.totalCells : null,
      anySheetTruncated: parsed.sheets.some(sheet => sheet.truncated === true),
      formulaCellsExcluded: extractedRows.formulaCellsExcluded,
      sensitiveColumnValuesExcluded: extractedRows.sensitiveColumnValuesExcluded,
      sensitiveMergedRangesApplied: extractedRows.sensitiveMergedRangesApplied,
      rowsTruncated: extractedRows.rowsTruncated,
      valuesTruncated: extractedRows.valuesTruncated,
      financialRowCount: extractedRows.rows.length
    };
    report.financialRows = extractedRows.rows;
    for (const sheet of parsed.sheets) {
      for (const cell of sheet.cells || []) cell.text = '';
      sheet.name = '';
    }
    parsed.sheets.length = 0;
    workbookTexts = '';
    xlsxCapture.bytes.fill(0);
    xlsxCapture = null;

    const unitHintMatch = report.pdfIdentity.unitHint !== 'UNKNOWN' && report.pdfIdentity.unitHint === report.xlsxIdentity.unitHint;
    const auditStatusMatch = report.pdfIdentity.auditStatus === report.xlsxIdentity.auditStatus;
    const auditStatusAgreement = report.xlsxIdentity.auditStatus === 'UNKNOWN' || auditStatusMatch;
    const auditStatusUnambiguous = report.pdfIdentity.auditStatusAmbiguous !== true &&
      report.xlsxIdentity.auditStatusAmbiguous !== true;
    const auditStatusConsistent = auditStatusAgreement && auditStatusUnambiguous &&
      report.pdfIdentity.auditStatus === 'UNAUDITED' && report.xlsxIdentity.auditStatus !== 'AUDITED';
    const identityConsistent = report.pdfIdentity.issuerNamePresent && report.xlsxIdentity.issuerNamePresent &&
      report.pdfIdentity.periodEndPresent && report.xlsxIdentity.periodEndPresent &&
      report.pdfIdentity.standaloneLabelPresent && report.xlsxIdentity.standaloneLabelPresent &&
      !report.pdfIdentity.consolidatedLabelPresent && !report.xlsxIdentity.consolidatedLabelPresent &&
      unitHintMatch && auditStatusConsistent;
    report.identityConsistency = {
      issuerNamePresentInBoth: report.pdfIdentity.issuerNamePresent && report.xlsxIdentity.issuerNamePresent,
      periodEndPresentInBoth: report.pdfIdentity.periodEndPresent && report.xlsxIdentity.periodEndPresent,
      standaloneLabelPresentInBoth: report.pdfIdentity.standaloneLabelPresent && report.xlsxIdentity.standaloneLabelPresent,
      consolidatedLabelAbsentInBoth: !report.pdfIdentity.consolidatedLabelPresent && !report.xlsxIdentity.consolidatedLabelPresent,
      unitHintMatch,
      auditStatusMatch,
      auditStatusAgreement,
      auditStatusUnambiguous,
      auditStatusConsistent,
      consistentDeclaredScope: identityConsistent
    };
    if (!auditStatusConsistent) {
      report.errors.push({ scope: 'identity', code: 'PDF_XLSX_AUDIT_STATUS_MISMATCH_OR_AMBIGUOUS' });
    }
    const ocrValid = report.pdfIdentity.ocrPages.length === 0
      ? report.pdfIdentity.ocrMinimumConfidence === null
      : Number.isFinite(report.pdfIdentity.ocrMinimumConfidence) && report.pdfIdentity.ocrMinimumConfidence >= 60;
    const extractionComplete = report.pdfIdentity.pageCount > 0 && ocrValid &&
      report.pdfIdentity.ocrPages.every(page => Number.isSafeInteger(page) && page >= 1 && page <= report.pdfIdentity.pageCount);
    const workbookComplete = report.workbook.workbookSheetCount === report.workbook.parsedSheetCount &&
      !report.workbook.truncatedSheets && !report.workbook.anySheetTruncated &&
      !report.workbook.rowsTruncated && !report.workbook.valuesTruncated;
    const ready = report.explanationNoticeMetadataCaptured &&
      report.pdfIdentity.issuerNamePresent && report.pdfIdentity.periodEndPresent &&
      report.pdfIdentity.standaloneLabelPresent && !report.pdfIdentity.consolidatedLabelPresent &&
      report.pdfIdentity.auditStatus === 'UNAUDITED' &&
      report.pdfIdentity.auditStatusAmbiguous !== true && report.xlsxIdentity.auditStatusAmbiguous !== true &&
      auditStatusConsistent &&
      report.xlsxIdentity.issuerNamePresent && report.xlsxIdentity.periodEndPresent &&
      report.xlsxIdentity.standaloneLabelPresent && !report.xlsxIdentity.consolidatedLabelPresent &&
      unitHintMatch && report.workbook.financialRowCount > 0 && extractionComplete && workbookComplete;
    report.status = ready ? 'SANITIZED_FINANCIAL_REVIEW_PACKET_READY' : 'INCOMPLETE';
    if (!ready) report.errors.push({ scope: 'acceptance', code: 'SANITIZED_FINANCIAL_REVIEW_PACKET_INCOMPLETE' });
  } catch (error) {
    report.errors.push({ scope: 'capture_or_extraction', code: safeCode(error) });
  } finally {
    if (pdfCapture?.bytes?.fill) pdfCapture.bytes.fill(0);
    if (xlsxCapture?.bytes?.fill) xlsxCapture.bytes.fill(0);
  }
  const file = path.join(outputDir, 'capture.json');
  fs.writeFileSync(file, JSON.stringify(report, null, 2) + '\n', { flag: 'w' });
  console.log('CODAL_FOLAD_FINANCIAL_STATEMENT_AUDIT: ' + JSON.stringify({
    status: report.status,
    requests: report.requests.map(item => ({ tracingNo: item.tracingNo, status: item.status || 'METADATA_CAPTURED', code: item.code })),
    pdfSha256: report.pdf?.sha256 || null,
    xlsxSha256: report.xlsx?.sha256 || null,
    financialRowCount: report.financialRows.length,
    rawPdfPersisted: report.rawPdfPersisted,
    rawXlsxPersisted: report.rawXlsxPersisted,
    rawTextPersisted: report.rawTextPersisted,
    entryEligible: report.entryEligible
  }));
  return report;
}
if (require.main === module) run().then(report => {
  if (report.status !== 'SANITIZED_FINANCIAL_REVIEW_PACKET_READY') process.exitCode = 1;
}).catch(error => {
  console.error(safeCode(error));
  process.exitCode = 1;
});
module.exports = Object.freeze({
  SEARCH_WINDOW, TARGETS, FINANCIAL_LABELS, buildOfficialExcelUrl, assertExpectedMetadata,
  identityFacts, containsSensitiveText, extractFinancialRows, safeCapture, run
});
