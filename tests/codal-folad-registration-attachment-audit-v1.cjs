'use strict';
// Fetch six exact CODAL registration attachments through the Iran relay, extract
// text in memory, and persist only a PII-minimized fact manifest. Never write PDFs
// or raw extracted text to disk, logs, or workflow artifacts.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawnSync } = require('node:child_process');
function buildRelayRoot(appName) {
  if (typeof appName !== 'string' || !/^sahamban-codal-relay(?:-[a-z0-9]{3,8})?$/.test(appName)) throw new Error('LIARA_APP_NAME_INVALID');
  return 'https://' + appName + '.liara.run';
}
function defaultCapturePdf(args) {
  return require('./codal-iran-relay-registration-notice-capture-v1.cjs').captureOfficialPdf(args);
}

const TARGETS = Object.freeze([
  { tracingNo: '32977', attachmentOrdinal: 1, sourceIndexSha256: '38f068c50f24c725af9243be178b8d5f06b3b0121a29462c793db8f369567075', sourceUrl: 'https://codal.ir/Reports/DownloadFile.aspx?id=hGRZmr5BxANyf3tmcDTWpg%3d%3d' },
  { tracingNo: '32977', attachmentOrdinal: 2, sourceIndexSha256: '38f068c50f24c725af9243be178b8d5f06b3b0121a29462c793db8f369567075', sourceUrl: 'https://codal.ir/Reports/DownloadFile.aspx?id=w8cOOObOOOFplnAcKZQKCmp9RjTw%3d%3d' },
  { tracingNo: '32977', attachmentOrdinal: 3, sourceIndexSha256: '38f068c50f24c725af9243be178b8d5f06b3b0121a29462c793db8f369567075', sourceUrl: 'https://codal.ir/Reports/DownloadFile.aspx?id=YLqzY0mv4MbVSa3VcYiF8A%3d%3d' },
  { tracingNo: '32977', attachmentOrdinal: 4, sourceIndexSha256: '38f068c50f24c725af9243be178b8d5f06b3b0121a29462c793db8f369567075', sourceUrl: 'https://codal.ir/Reports/DownloadFile.aspx?id=QQQaQQQDwBefYLpcXOiDCoW9f3rQ%3d%3d' },
  { tracingNo: '176310', attachmentOrdinal: 1, sourceIndexSha256: '4e7c88d615fe65789e591b424cd9a913fc934a2494fa71bb05b34aa9ff25dd5e', sourceUrl: 'https://codal.ir/Reports/DownloadFile.aspx?id=BAJQQQaQQQ5zrQUbGepDUmOqiY2A%3d%3d' },
  { tracingNo: '232739', attachmentOrdinal: 1, sourceIndexSha256: '4c5fbd1bddfa4e50b6082cf11c1653501b44d31767299a5b1c1d827787b7bacf', sourceUrl: 'https://codal.ir/Reports/DownloadFile.aspx?id=RzQQQaQQQpvaA6AVrbIPSQQQaQQQPb9Cdw%3d%3d' }
].map(item => Object.freeze({ ...item })));

const SENSITIVE_LINE = /کد\s*ملی|شماره\s*ملی|شناسه\s*ملی|شناسنامه|تاریخ\s*تولد|تولد|نام\s*و\s*نام\s*خانوادگی|نشانی|آدرس|موبایل|تلفن|امضا|امضاء|شماره\s*ثبت|شناسه\s*شخصی|پست\s*الکترونیک/i;
const DATE_RE = /(?<!\d)((?:13|14)\d{2})\s*[./-]\s*(\d{1,2})\s*[./-]\s*(\d{1,2})(?!\d)/g;
const NUMBER_RE = /(?<!\d)(?:\d{1,3}(?:[,،٬]\d{3})+|\d{3,20})(?!\d)/g;

function normalizeDigits(value) {
  return String(value).replace(/[۰-۹٠-٩]/g, ch => String(ch.charCodeAt(0) >= 0x660 && ch.charCodeAt(0) <= 0x669 ? ch.charCodeAt(0) - 0x660 : ch.charCodeAt(0) - 0x6f0));
}
function normalizeFa(value) {
  return String(value).normalize('NFKC').replace(/ي/g, 'ی').replace(/ك/g, 'ک').replace(/[\u200c\u200d]/g, ' ').replace(/\s+/g, ' ').trim();
}
function unique(items, key) {
  const seen = new Set();
  return items.filter(item => { const value = key(item); if (seen.has(value)) return false; seen.add(value); return true; });
}
function extractFacts(rawText) {
  if (typeof rawText !== 'string') throw new Error('PDF_TEXT_INVALID');
  const lines = rawText.split(/\r?\n/).map(line => normalizeFa(normalizeDigits(line))).filter(Boolean);
  const dateCandidates = [];
  const amountCandidates = [];
  const flags = {
    permitOrRegulatorReference: false,
    registrationStatementReference: false,
    explanatoryReportReference: false,
    capitalIncreaseReference: false,
    registrationReference: false,
    agmReference: false,
    shareRightsReference: false,
    cashContributionReference: false,
    retainedEarningsReference: false,
    effectiveDateLanguagePresent: false
  };
  for (const line of lines) {
    if (/مجوز|سازمان بورس/.test(line)) flags.permitOrRegulatorReference = true;
    if (/بیانیه\s*ثبت/.test(line)) flags.registrationStatementReference = true;
    if (/گزارش\s*توجیهی/.test(line)) flags.explanatoryReportReference = true;
    if (/افزایش\s*سرمایه/.test(line)) flags.capitalIncreaseReference = true;
    if (/ثبت\s*سرمایه|آگهی\s*ثبت/.test(line)) flags.registrationReference = true;
    if (/مجمع\s*عمومی|مجمع/.test(line)) flags.agmReference = true;
    if (/حق\s*تقدم/.test(line)) flags.shareRightsReference = true;
    if (/آورده\s*نقدی|مطالبات/.test(line)) flags.cashContributionReference = true;
    if (/سود\s*انباشته/.test(line)) flags.retainedEarningsReference = true;
    if (/تاریخ\s*(موثر|مؤثر)|موثر\s*از|مؤثر\s*از/.test(line)) flags.effectiveDateLanguagePresent = true;
    if (SENSITIVE_LINE.test(line)) continue;

    const dateTags = [];
    if (/مجمع/.test(line)) dateTags.push('agm_or_meeting');
    if (/تصویب|مصوب|مجوز/.test(line)) dateTags.push('approval_or_permit');
    if ((/ثبت/.test(line) && /سرمایه/.test(line)) || /آگهی\s*ثبت/.test(line)) dateTags.push('capital_registration');
    if (/موثر|مؤثر/.test(line)) dateTags.push('effective_date_candidate');
    if (/افزایش\s*سرمایه/.test(line)) dateTags.push('capital_increase');
    if (/انتشار|منتشر/.test(line)) dateTags.push('publication');
    if (dateTags.length) {
      DATE_RE.lastIndex = 0;
      for (const match of line.matchAll(DATE_RE)) {
        const month = Number(match[2]), day = Number(match[3]);
        if (month >= 1 && month <= 12 && day >= 1 && day <= (month <= 6 ? 31 : 30)) {
          dateCandidates.push({ jalaliDate: match[1] + '/' + String(month).padStart(2, '0') + '/' + String(day).padStart(2, '0'), tags: dateTags });
        }
      }
    }

    const category = /آورده\s*نقدی|مطالبات/.test(line) ? 'cash_or_receivables_rial_candidate'
      : /سود\s*انباشته/.test(line) ? 'retained_earnings_rial_candidate'
      : /سود\s*نقدی|سود\s*هر\s*سهم|تقسیم\s*سود/.test(line) ? 'dividend_rial_candidate'
      : /سهام|سهم/.test(line) ? 'share_count_or_share_value_candidate'
      : /سرمایه/.test(line) ? 'registered_or_proposed_capital_candidate' : null;
    if (!category || !(/ریال|سهم|سهام|درصد/.test(line))) continue;
    const withoutDates = line.replace(DATE_RE, ' ');
    NUMBER_RE.lastIndex = 0;
    for (const match of withoutDates.matchAll(NUMBER_RE)) {
      const digits = match[0].replace(/[,،٬]/g, '');
      if (digits.length < 3 || digits.length > 20) continue;
      amountCandidates.push({ category, valueDigits: digits, unitHint: /ریال/.test(line) ? 'rial' : /درصد/.test(line) ? 'percent' : 'share_or_unspecified' });
    }
  }
  return {
    pageCount: Math.max(0, rawText.split('\f').filter(page => page.trim()).length),
    extractedTextCharacters: rawText.length,
    flags,
    dateCandidates: unique(dateCandidates, x => x.jalaliDate + '|' + x.tags.join(',')).slice(0, 40),
    amountCandidates: unique(amountCandidates, x => x.category + '|' + x.valueDigits + '|' + x.unitHint).slice(0, 40)
  };
}
function extractPdfTextInMemory(bytes) {
  const result = spawnSync('pdftotext', ['-layout', '-enc', 'UTF-8', '-', '-'], {
    input: bytes, encoding: 'utf8', maxBuffer: 8 * 1024 * 1024, timeout: 30000, windowsHide: true
  });
  if (result.error?.code === 'ENOENT') throw new Error('PDF_TEXT_EXTRACTOR_UNAVAILABLE');
  if (result.error?.code === 'ETIMEDOUT') throw new Error('PDF_TEXT_EXTRACTION_TIMEOUT');
  if (result.status !== 0) throw new Error('PDF_TEXT_EXTRACTION_FAILED');
  if (typeof result.stdout !== 'string' || !result.stdout.trim()) throw new Error('PDF_HAS_NO_SELECTABLE_TEXT');
  return result.stdout;
}
function sha256(bytes) { return crypto.createHash('sha256').update(bytes).digest('hex'); }

async function run({
  appName = process.env.LIARA_APP_NAME,
  token = process.env.CODAL_RELAY_TOKEN,
  fetchImpl = globalThis.fetch,
  capturePdf = defaultCapturePdf,
  extractText = extractPdfTextInMemory,
  outputDir = path.join('test-artifacts', 'codal-folad-registration-attachment-audit-v1')
} = {}) {
  const root = buildRelayRoot(appName);
  if (typeof token !== 'string' || token.length < 32) throw new Error('CODAL_RELAY_TOKEN_INVALID');
  if (TARGETS.length !== 6 || TARGETS.map(x => x.tracingNo).join(',') !== '32977,32977,32977,32977,176310,232739') throw new Error('TARGET_INVENTORY_INVALID');
  fs.mkdirSync(outputDir, { recursive: true });
  const report = {
    schema: 'sahamban.codal.folad-registration-attachment-audit.v1',
    checkedAt: new Date().toISOString(),
    sourceIndexCaptureRun: 33,
    sourceIndexArtifactId: 17467189373,
    scope: 'Six exact official CODAL DownloadFile URLs advertised by three captured attachment index pages. PDF bytes and extracted text are processed in memory only; output contains PII-minimized facts and hashes only.',
    requests: [],
    status: 'INCOMPLETE',
    rawPdfPersisted: false,
    rawTextPersisted: false,
    onlySanitizedMetadataPersisted: true,
    legalEffectiveDatesVerified: false,
    correctionPrecedenceVerified: false,
    priceAdjustmentAllowed: false,
    totalReturnApproved: false
  };
  let denied = false;
  for (const target of TARGETS) {
    if (denied) break;
    const row = { ...target, status: 'INCOMPLETE', pdfBytesPersisted: false, rawTextPersisted: false };
    report.requests.push(row);
    try {
      const captured = await capturePdf({ root, token, sourceUrl: target.sourceUrl, fetchImpl, timeoutMs: 30000 });
      if (!captured || !Buffer.isBuffer(captured.bytes) || captured.bytes.length < 5 || captured.bytes.subarray(0, 5).toString('ascii') !== '%PDF-') throw new Error('PDF_BYTES_UNVERIFIED');
      const actualSha = sha256(captured.bytes);
      if (captured.sha256 !== actualSha || captured.reportedSha256Matches !== true) throw new Error('PDF_SHA256_UNVERIFIED');
      row.byteCount = captured.bytes.length;
      row.sha256 = actualSha;
      row.transportProvenanceVerified = captured.transport === 'iran' && captured.relaySource === 'CODAL_DIRECT' && captured.upstreamStatus === '200' && captured.upstreamUrlMatches === true;
      if (!row.transportProvenanceVerified) throw new Error('PDF_TRANSPORT_PROVENANCE_UNVERIFIED');
      const text = extractText(captured.bytes);
      const facts = extractFacts(text);
      row.pageCount = facts.pageCount;
      row.extractedTextCharacters = facts.extractedTextCharacters;
      row.documentHints = facts.flags;
      row.dateCandidates = facts.dateCandidates;
      row.amountCandidates = facts.amountCandidates;
      row.status = 'OFFICIAL_PDF_CAPTURED_TEXT_EXTRACTED';
      // Do not retain the PDF bytes or extracted text beyond this iteration.
    } catch (error) {
      row.errorCode = String(error?.message || error).replace(/[^A-Z0-9_]/g, '').slice(0, 80) || 'CAPTURE_FAILED';
      row.status = row.sha256 ? 'PDF_CAPTURED_TEXT_EXTRACTION_FAILED' : 'PDF_CAPTURE_FAILED';
      if (/HTTP_(401|403|429)|ACCESS_DENIED|RATE_LIMITED/.test(row.errorCode)) denied = true;
    }
  }
  report.status = report.requests.length === TARGETS.length && report.requests.every(x => x.status === 'OFFICIAL_PDF_CAPTURED_TEXT_EXTRACTED')
    ? 'ALL_SIX_PDFS_CAPTURED_AND_TEXT_EXTRACTED' : 'PARTIAL_OR_UNVERIFIED_PDF_AUDIT';
  fs.writeFileSync(path.join(outputDir, 'capture.json'), JSON.stringify(report, null, 2) + '\n', { flag: 'w' });
  console.log('CODAL_FOLAD_REGISTRATION_ATTACHMENT_AUDIT: ' + JSON.stringify(report));
  return report;
}

if (require.main === module) run().then(report => {
  if (report.status !== 'ALL_SIX_PDFS_CAPTURED_AND_TEXT_EXTRACTED') process.exitCode = 1;
}).catch(error => { console.error(String(error?.message || error).replace(/[^A-Z0-9_]/g, '').slice(0, 120)); process.exitCode = 1; });

module.exports = { TARGETS, extractFacts, extractPdfTextInMemory, run };
