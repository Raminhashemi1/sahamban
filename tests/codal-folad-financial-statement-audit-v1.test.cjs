'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const {
  TARGETS, SEARCH_WINDOW, buildOfficialExcelUrl, containsSensitiveText, extractFinancialRows, identityFacts, run
} = require('./codal-folad-financial-statement-audit-v1.cjs');
const { buildExpectedUpstreamSearchUrl } = require('./codal-iran-relay-registration-notice-capture-v1.cjs');

const TOKEN = 'test-token-0123456789-abcdefghijklmnop';
const PDF = Buffer.from('%PDF-1.7 synthetic Folad interim filing');
const XLSX = Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00, 0x00, 0x00, 0x08, 0x00, 0x00, 0x00]);
const sha = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
const SAMPLE_TEXT = [
  'شرکت فولاد مبارکه اصفهان',
  'صورت های مالی میان دوره ای شش ماهه منتهی به 1405/06/31',
  'شرکت اصلی',
  'حسابرسی نشده',
  'واحد: میلیون ریال'
].join('\n');

function tempDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'folad-financial-audit-'));
}
function searchResponse(tracingNo, overrides = {}) {
  const target = TARGETS.find(item => item.tracingNo === tracingNo);
  const letter = {
    TracingNo: tracingNo,
    Symbol: 'فولاد',
    Title: target.titleIncludes + ' شرکت فولاد مبارکه اصفهان',
    LetterSerial: target.expectedLetterSerial,
    LetterType: target.expectedLetterType,
    PublishDateTime: '1405/07/30 09:00:00',
    HasPDFReport: tracingNo === '1612323' ? 1 : 0,
    ...overrides
  };
  const upstream = buildExpectedUpstreamSearchUrl(tracingNo, SEARCH_WINDOW).href;
  return new Response(JSON.stringify({ Total: 1, Letters: [letter] }), {
    status: 200,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'x-sahamban-relay-transport': 'iran',
      'x-sahamban-relay-source': 'CODAL_DIRECT',
      'x-sahamban-relay-upstream-status': '200',
      'x-sahamban-relay-upstream-url': upstream
    }
  });
}
function documentResponse(sourceUrl) {
  const isXlsx = new URL(sourceUrl).hostname === 'excel.codal.ir';
  const bytes = isXlsx ? XLSX : PDF;
  return new Response(bytes, {
    status: 200,
    headers: {
      'content-type': isXlsx
        ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
        : 'application/pdf',
      'x-sahamban-relay-transport': 'iran',
      'x-sahamban-relay-source': 'CODAL_DIRECT',
      'x-sahamban-relay-upstream-status': '200',
      'x-sahamban-relay-upstream-url': sourceUrl,
      'x-sahamban-relay-document-format': isXlsx ? 'XLSX' : 'PDF',
      'x-sahamban-relay-document-sha256': sha(bytes)
    }
  });
}
function sampleWorkbook({ truncatedSheets = false, auditLabel = 'حسابرسی نشده' } = {}) {
  return {
    workbookSheetCount: 1,
    parsedSheetCount: 1,
    truncatedSheets,
    totalCells: 20,
    sheets: [{
      name: 'صورت مالی',
      truncated: false,
      scanned: 20,
      cells: [
        { cell: 'A1', text: 'شرکت فولاد مبارکه اصفهان', kind: 's', formula: false },
        { cell: 'A2', text: 'دوره شش ماهه منتهی به 1405/06/31', kind: 's', formula: false },
        { cell: 'A3', text: 'شرکت اصلی', kind: 's', formula: false },
        { cell: 'A4', text: 'واحد: میلیون ریال', kind: 's', formula: false },
        { cell: 'A5', text: 'درآمدهای عملیاتی', kind: 's', formula: false },
        { cell: 'B5', text: '2509422184', kind: 'numeric', formula: false },
        { cell: 'C5', text: '2300000000', kind: 'numeric', formula: false },
        { cell: 'A6', text: 'سود خالص', kind: 's', formula: false },
        { cell: 'B6', text: '591629286', kind: 'numeric', formula: false },
        { cell: 'E7', text: 'کد ملی', kind: 's', formula: false },
        { cell: 'F7', text: '0012345678', kind: 'numeric', formula: false },
        { cell: 'A8', text: 'هزینه مالی', kind: 's', formula: false },
        { cell: 'B8', text: '123456', kind: 'numeric', formula: true },
        { cell: 'A9', text: 'سود خالص', kind: 's', formula: false },
        { cell: 'B9', text: '987654', kind: 'numeric', formula: false },
        { cell: 'E9', text: 'آدرس', kind: 's', formula: false },
        { cell: 'F9', text: 'خیابان نمونه', kind: 's', formula: false },
        { cell: 'A10', text: 'بهای تمام شده درآمد', kind: 's', formula: false },
        { cell: 'B10', text: '1440000000', kind: 'numeric', formula: false },
        { cell: 'A11', text: auditLabel, kind: 's', formula: false }
      ]
    }],
  };
}
async function scenario({ interimSerial, interimTitle, explanationTitle, ocrConfidence, truncatedSheets = false, workbookAuditLabel = 'حسابرسی نشده', pdfText = SAMPLE_TEXT } = {}) {
  const outputDir = tempDir();
  const documentCalls = [];
  try {
    const report = await run({
      appName: 'sahamban-codal-relay',
      token: TOKEN,
      outputDir,
      timeoutMs: 1000,
      fetchImpl: async requestUrl => {
        const url = new URL(requestUrl);
        if (url.pathname === '/v1/codal/search') {
          const tracingNo = url.searchParams.get('tracingNo');
          const overrides = tracingNo === '1612323'
            ? { ...(interimSerial ? { LetterSerial: interimSerial } : {}),
                ...(interimTitle ? { Title: interimTitle } : {}) }
            : tracingNo === '1618277' && explanationTitle ? { Title: explanationTitle } : {};
          return searchResponse(tracingNo, overrides);
        }
        if (url.pathname === '/v1/codal/document') {
          const sourceUrl = url.searchParams.get('url');
          documentCalls.push(sourceUrl);
          return documentResponse(sourceUrl);
        }
        throw new Error('UNEXPECTED_RELAY_ROUTE');
      },
      extractPdf: async () => ({
        text: pdfText,
        pageCount: 2,
        extractionMethod: 'PDF_TEXT_LAYER',
        ocrPages: ocrConfidence === undefined ? [] : [1],
        ocrMinimumConfidence: ocrConfidence === undefined ? null : ocrConfidence
      }),
      parseXlsx: async () => sampleWorkbook({ truncatedSheets, auditLabel: workbookAuditLabel })
    });
    const files = fs.readdirSync(outputDir);
    const saved = JSON.parse(fs.readFileSync(path.join(outputDir, 'capture.json'), 'utf8'));
    return { report, files, saved, documentCalls };
  } finally {
    fs.rmSync(outputDir, { recursive: true, force: true });
  }
}

test('fixed Folad financial targets are exact, parent-only and bounded to the official 1405/07 window', () => {
  assert.deepEqual(TARGETS.map(x => x.tracingNo), ['1612323', '1618277']);
  assert.deepEqual(TARGETS.map(x => x.expectedLetterSerial), [
    'qV4MKXMUUbQQQaQQQ9cOOObOOO8qmo3wRg==', 'q1TwzvITsscrZmqLPHatbw=='
  ]);
  assert.equal(SEARCH_WINDOW.fromDate, '1405/07/01');
  assert.equal(SEARCH_WINDOW.toDate, '1405/07/30');
  assert.equal(TARGETS[0].capturePdf, true);
  assert.equal(TARGETS[1].capturePdf, false);
  assert.match(buildOfficialExcelUrl({ letterSerial: TARGETS[0].expectedLetterSerial }), /^https:\/\/excel\.codal\.ir\/service\/Excel\/GetAll\//);
});

test('identity extraction records only issuer, period, scope, audit and unit flags', () => {
  const facts = identityFacts(SAMPLE_TEXT + '\nکد ملی: 0012345678 نام و نام خانوادگی: شخص نمونه');
  assert.equal(facts.issuerNamePresent, true);
  assert.equal(facts.periodEndPresent, true);
  assert.equal(facts.standaloneLabelPresent, true);
  assert.equal(facts.consolidatedLabelPresent, false);
  assert.equal(facts.auditStatus, 'UNAUDITED');
  assert.equal(facts.unitHint, 'MILLION_IRR');
  const serialized = JSON.stringify(facts);
  assert.ok(!serialized.includes('0012345678'));
  assert.ok(!serialized.includes('شخص نمونه'));
});

test('allowlisted financial rows retain exact cell references and string values but exclude formula and PII rows', () => {
  const result = extractFinancialRows(sampleWorkbook().sheets);
  assert.deepEqual(result.rows.map(row => row.category), ['operating_revenue', 'net_profit', 'cost_of_revenue']);
  assert.deepEqual(result.rows[0].values, [
    { cell: 'B5', value: '2509422184' },
    { cell: 'C5', value: '2300000000' }
  ]);
  assert.equal(result.formulaCellsExcluded, 1);
  assert.equal(result.valuesTruncated, false);
  const serialized = JSON.stringify(result);
  assert.ok(!serialized.includes('0012345678'));
  assert.ok(!serialized.includes('کد ملی'));
  assert.ok(!serialized.includes('آدرس'));
  assert.ok(!serialized.includes('خیابان نمونه'));
});

test('free-text filing titles and financial row labels are not persisted', async () => {
  const title = 'صورت مالی میان دوره ای شرکت فولاد مبارکه اصفهان - نام مدیر عامل: علی رضایی';
  const captured = await scenario({ interimTitle: title });
  assert.equal(captured.report.status, 'SANITIZED_FINANCIAL_REVIEW_PACKET_READY');
  assert.equal(captured.report.requests[0].titleVerified, true);
  assert.equal(Object.hasOwn(captured.saved.requests[0], 'title'), false);
  assert.equal(JSON.stringify(captured.saved).includes('علی رضایی'), false);
  const rows = extractFinancialRows([{
    name: 'صورت مالی',
    cells: [
      { cell: 'A1', text: 'سود خالص - مدیرعامل: علی رضایی', kind: 's', formula: false },
      { cell: 'B1', text: '123456', kind: 'numeric', formula: false }
    ]
  }]);
  assert.equal(rows.rows[0].category, 'net_profit');
  assert.equal(Object.hasOwn(rows.rows[0], 'label'), false);
  assert.equal(JSON.stringify(rows).includes('علی رضایی'), false);
});

test('banking and tax identifiers suppress entire financial rows', () => {
  const markers = ['شماره حساب', 'شماره شبا', 'شماره کارت', 'حساب بانکی', 'کد اقتصادی', 'کد پستی', 'IBAN', 'Bank Account'];
  for (const marker of markers) {
    assert.equal(containsSensitiveText(marker), true, marker);
    const result = extractFinancialRows([{
      name: 'صورت مالی',
      cells: [
        { cell: 'A1', text: 'وجه نقد', kind: 's', formula: false },
        { cell: 'B1', text: marker, kind: 's', formula: false },
        { cell: 'C1', text: '123456', kind: 'numeric', formula: false }
      ]
    }]);
    assert.equal(result.rows.length, 0, 'sensitive row must not be emitted: ' + marker);
  }
});
test('sensitive column headers redact numeric values from later financial rows', () => {
  const result = extractFinancialRows([{
    name: 'صورت مالی',
    cells: [
      { cell: 'A1', text: 'شرح', kind: 's', formula: false },
      { cell: 'B1', text: 'کد ملی', kind: 's', formula: false },
      { cell: 'C1', text: 'مبلغ', kind: 's', formula: false },
      { cell: 'A2', text: 'سود خالص', kind: 's', formula: false },
      { cell: 'B2', text: '0012345678', kind: 'numeric', formula: false },
      { cell: 'C2', text: '123456', kind: 'numeric', formula: false }
    ]
  }]);
  assert.equal(result.rows.length, 1);
  assert.deepEqual(result.rows[0].values, [{ cell: 'C2', value: '123456' }]);
  assert.equal(result.sensitiveColumnValuesExcluded, 1);
  assert.equal(JSON.stringify(result).includes('0012345678'), false);
});
test('sensitive headers merged across columns redact every numeric column in the merged span', () => {
  const result = extractFinancialRows([{
    name: 'صورت مالی',
    mergedRanges: [{
      ref: 'D1:F1', startCell: 'D1', endCell: 'F1',
      startColumn: 4, endColumn: 6, startRow: 1, endRow: 1
    }],
    cells: [
      { cell: 'A2', text: 'سود خالص', kind: 's', formula: false },
      { cell: 'B2', text: '123456', kind: 'numeric', formula: false },
      { cell: 'D1', text: 'شماره حساب', kind: 's', formula: false },
      { cell: 'D2', text: '0012345678', kind: 'numeric', formula: false },
      { cell: 'F2', text: '0098765432', kind: 'numeric', formula: false }
    ]
  }]);
  assert.equal(result.rows.length, 1);
  assert.deepEqual(result.rows[0].values, [{ cell: 'B2', value: '123456' }]);
  assert.equal(result.sensitiveColumnValuesExcluded, 2);
  assert.equal(result.sensitiveMergedRangesApplied, 1);
  assert.equal(JSON.stringify(result).includes('0012345678'), false);
  assert.equal(JSON.stringify(result).includes('0098765432'), false);

  const allSensitive = extractFinancialRows([{
    name: 'صورت مالی',
    mergedRanges: [{
      ref: 'B1:C1', startCell: 'B1', endCell: 'C1',
      startColumn: 2, endColumn: 3, startRow: 1, endRow: 1
    }],
    cells: [
      { cell: 'A2', text: 'سود خالص', kind: 's', formula: false },
      { cell: 'B1', text: 'کد ملی', kind: 's', formula: false },
      { cell: 'B2', text: '0012345678', kind: 'numeric', formula: false },
      { cell: 'C2', text: '0098765432', kind: 'numeric', formula: false }
    ]
  }]);
  assert.equal(allSensitive.rows.length, 0);
  assert.equal(allSensitive.sensitiveColumnValuesExcluded, 2);
  assert.equal(JSON.stringify(allSensitive).includes('0012345678'), false);
  assert.equal(JSON.stringify(allSensitive).includes('0098765432'), false);
});

test('generic identifier, name and ID column headers redact numeric values', () => {
  for (const header of ['کد', 'شناسه', 'نام', 'اسم', 'فامیل', 'شماره', 'نام کاربری', 'ID', 'Name', 'Full Name', 'Account', 'Code', 'Username', 'User ID', 'Serial Number']) {
    const result = extractFinancialRows([{
      name: 'صورت مالی',
      cells: [
        { cell: 'A1', text: 'شرح', kind: 's', formula: false },
        { cell: 'B1', text: header, kind: 's', formula: false },
        { cell: 'C1', text: 'مبلغ', kind: 's', formula: false },
        { cell: 'A2', text: 'سود خالص', kind: 's', formula: false },
        { cell: 'B2', text: '0012345678', kind: 'numeric', formula: false },
        { cell: 'C2', text: '123456', kind: 'numeric', formula: false }
      ]
    }]);
    assert.deepEqual(result.rows[0].values, [{ cell: 'C2', value: '123456' }], header);
    assert.equal(result.sensitiveColumnValuesExcluded, 1, header);
    assert.equal(JSON.stringify(result).includes('0012345678'), false, header);
  }
});
test('more than twelve numeric cells in one financial row is marked truncated', () => {
  const cells = [{ cell: 'A1', text: 'سود خالص', kind: 's', formula: false }];
  for (let index = 0; index < 13; index++) {
    cells.push({ cell: String.fromCharCode(66 + index) + '1', text: String(100 + index), kind: 'numeric', formula: false });
  }
  const result = extractFinancialRows([{ name: 'صورت مالی', cells }]);
  assert.equal(result.rows.length, 1);
  assert.equal(result.rows[0].values.length, 12);
  assert.equal(result.valuesTruncated, true);
});

test('workbook sheet names map only exact generic labels and redact names appended to safe prefixes', () => {
  for (const name of ['Ali-12345', 'صورت مالی علی رضایی']) {
    const result = extractFinancialRows([{
      name,
      cells: [
        { cell: 'A1', text: 'سود خالص', kind: 's', formula: false },
        { cell: 'B1', text: '123456', kind: 'numeric', formula: false }
      ]
    }]);
    assert.equal(result.rows.length, 1);
    assert.equal(result.rows[0].sheetName, 'REDACTED_SHEET_NAME');
    assert.ok(!JSON.stringify(result).includes(name));
  }
  const generic = extractFinancialRows([{
    name: 'صورت مالی',
    cells: [
      { cell: 'A1', text: 'سود خالص', kind: 's', formula: false },
      { cell: 'B1', text: '123456', kind: 'numeric', formula: false }
    ]
  }]);
  assert.equal(generic.rows[0].sheetName, 'FINANCIAL_STATEMENT');
});

test('captures exact official PDF and XLSX in memory and persists only a sanitized review manifest', async () => {
  const result = await scenario();
  assert.equal(result.report.status, 'SANITIZED_FINANCIAL_REVIEW_PACKET_READY');
  assert.equal(result.report.schema, 'sahamban.codal.folad-financial-statement-audit.v2');
  assert.deepEqual(result.documentCalls, [
    'https://codal.ir/DownloadFile.aspx?ft=1005&hs=qV4MKXMUUbQQQaQQQ9cOOObOOO8qmo3wRg%3D%3D&let=6',
    'https://excel.codal.ir/service/Excel/GetAll/qV4MKXMUUbQQQaQQQ9cOOObOOO8qmo3wRg%3D%3D/0'
  ]);
  assert.deepEqual(result.files, ['capture.json']);
  assert.equal(result.report.pdf.sha256, sha(PDF));
  assert.equal(result.report.xlsx.sha256, sha(XLSX));
  assert.equal(result.report.pdf.transportProvenanceVerified, true);
  assert.equal(result.report.xlsx.transportProvenanceVerified, true);
  assert.equal(result.report.identityConsistency.consistentDeclaredScope, true);
  assert.equal(result.report.identityConsistency.unitHintMatch, true);
  assert.equal(result.report.pdfIdentity.auditStatus, 'UNAUDITED');
  assert.equal(result.report.xlsxIdentity.auditStatus, 'UNAUDITED');
  assert.equal(result.report.identityConsistency.auditStatusMatch, true);
  assert.equal(result.report.identityConsistency.auditStatusAgreement, true);
  assert.equal(result.report.identityConsistency.auditStatusUnambiguous, true);
  assert.equal(result.report.identityConsistency.auditStatusConsistent, true);
  assert.equal(result.report.workbook.financialRowCount, 3);
  assert.equal(result.report.requests[0].titleVerified, true);
  assert.equal(Object.hasOwn(result.saved.requests[0], 'title'), false);
  assert.equal(result.report.explanationNoticeMetadataCaptured, true);
  assert.equal(result.report.explanatoryAttachmentRead, false);
  assert.equal(result.report.rawPdfPersisted, false);
  assert.equal(result.report.rawXlsxPersisted, false);
  assert.equal(result.report.rawTextPersisted, false);
  assert.equal(result.report.onlySanitizedMetadataPersisted, true);
  assert.equal(result.report.humanReviewComplete, false);
  assert.equal(result.report.issuerIdentityVerified, false);
  assert.equal(result.report.statementScopeVerified, false);
  assert.equal(result.report.financialFiguresVerified, false);
  assert.equal(result.report.priceBasisAttested, false);
  assert.equal(result.report.priceAdjustmentAllowed, false);
  assert.equal(result.report.totalReturnApproved, false);
  assert.equal(result.report.entryEligible, false);
  assert.equal(result.report.tradingSignalsEnabled, false);
  const serialized = JSON.stringify(result.saved);
  for (const forbidden of ['matchedLetter', 'rawText', 'extractedText', 'pdfBytes', 'xlsxBytes', 'personalName', 'nationalId']) {
    assert.equal(serialized.includes('"' + forbidden + '"'), false);
  }
  assert.ok(!serialized.includes('0012345678'));
  assert.ok(!serialized.includes('شخص نمونه'));
});

test('a changed official letter serial fails closed before any PDF/XLSX download', async () => {
  const result = await scenario({ interimSerial: 'different-letter-serial' });
  assert.equal(result.report.status, 'INCOMPLETE');
  assert.equal(result.documentCalls.length, 0);
  assert.ok(result.report.errors.some(error => error.code === 'CODAL_LETTER_SERIAL_OR_TYPE_MISMATCH'));
  assert.deepEqual(result.files, ['capture.json']);
});

test('a missing N-26 explanation metadata row keeps the packet incomplete', async () => {
  const result = await scenario({ explanationTitle: 'عنوان نامرتبط' });
  assert.equal(result.report.status, 'INCOMPLETE');
  assert.equal(result.report.pdf.sha256, sha(PDF));
  assert.equal(result.report.xlsx.sha256, sha(XLSX));
  assert.equal(result.report.explanationNoticeMetadataCaptured, false);
  assert.equal(result.report.explanatoryAttachmentRead, false);
});

test('an XLSX without an audit label does not contradict the explicit PDF status', async () => {
  const result = await scenario({ workbookAuditLabel: '' });
  assert.equal(result.report.status, 'SANITIZED_FINANCIAL_REVIEW_PACKET_READY');
  assert.equal(result.report.pdfIdentity.auditStatus, 'UNAUDITED');
  assert.equal(result.report.xlsxIdentity.auditStatus, 'UNKNOWN');
  assert.equal(result.report.identityConsistency.auditStatusMatch, false);
  assert.equal(result.report.identityConsistency.auditStatusAgreement, true);
  assert.equal(result.report.identityConsistency.auditStatusAgreement, true);
  assert.equal(result.report.identityConsistency.auditStatusConsistent, true);
});

test('PDF and XLSX audit-status disagreement keeps the review packet incomplete', async () => {
  const result = await scenario({ workbookAuditLabel: 'حسابرسی شده' });
  assert.equal(result.report.status, 'INCOMPLETE');
  assert.equal(result.report.pdfIdentity.auditStatus, 'UNAUDITED');
  assert.equal(result.report.xlsxIdentity.auditStatus, 'AUDITED');
  assert.equal(result.report.identityConsistency.auditStatusMatch, false);
  assert.equal(result.report.identityConsistency.auditStatusAgreement, false);
  assert.equal(result.report.identityConsistency.auditStatusConsistent, false);
  assert.ok(result.report.errors.some(error => error.code === 'PDF_XLSX_AUDIT_STATUS_MISMATCH_OR_AMBIGUOUS'));
});

test('conflicting audited and unaudited labels in either source keep the packet incomplete', async () => {
  const pdfConflict = await scenario({ pdfText: SAMPLE_TEXT + '\nصورت مالی حسابرسی شده' });
  assert.equal(pdfConflict.report.status, 'INCOMPLETE');
  assert.equal(pdfConflict.report.pdfIdentity.auditStatusAmbiguous, true);
  assert.equal(pdfConflict.report.identityConsistency.auditStatusUnambiguous, false);
  const xlsxConflict = await scenario({ workbookAuditLabel: 'حسابرسی نشده و حسابرسی شده' });
  assert.equal(xlsxConflict.report.status, 'INCOMPLETE');
  assert.equal(xlsxConflict.report.xlsxIdentity.auditStatusAmbiguous, true);
  assert.equal(xlsxConflict.report.identityConsistency.auditStatusUnambiguous, false);
});

test('low-confidence OCR and truncated workbook coverage cannot produce a ready packet', async () => {
  const lowOcr = await scenario({ ocrConfidence: 59 });
  assert.equal(lowOcr.report.status, 'INCOMPLETE');
  const truncated = await scenario({ truncatedSheets: true });
  assert.equal(truncated.report.status, 'INCOMPLETE');
  assert.equal(truncated.report.workbook.truncatedSheets, true);
});

test('live workflow dispatch is restricted to the repository owner on main and uploads sanitized JSON only', () => {
  const workflow = fs.readFileSync(path.join(__dirname, '../.github/workflows/codal-iran-relay-pilot.yml'), 'utf8');
  assert.match(workflow, /RUN_FOLAD_FINANCIAL_STATEMENT_AUDIT\) \[\[ "\$GITHUB_EVENT_NAME" == "workflow_dispatch" && "\$GITHUB_REF" == "refs\/heads\/main" && "\$\{ACTOR,,\}" == "raminhashemi1" \]\]/);
  const summaryStep = workflow.split('      - name: Publish sanitized Folad financial statement review manifest to workflow summary\n')[1]?.split('\n      - name:')[0];
  assert.ok(summaryStep, 'expected sanitized-only workflow summary step');
  assert.match(summaryStep, /file="test-artifacts\/codal-folad-financial-statement-audit-v1\/capture\.json"/);
  assert.match(summaryStep, /cat "\$file"[\s\S]*GITHUB_STEP_SUMMARY/);
  assert.doesNotMatch(summaryStep, /actions\/upload-artifact|\.pdf|\.xlsx|rawText|extractedText/);
  const validationMarker = '      - name: Require sanitized Folad parent-only financial statement review packet';
  const validationStart = workflow.indexOf(validationMarker);
  const validationEnd = workflow.indexOf(String.fromCharCode(10) + '      - name:', validationStart + validationMarker.length);
  const validationStep = validationStart >= 0 ? workflow.slice(validationStart, validationEnd >= 0 ? validationEnd : undefined) : '';
  assert.ok(validationStep, 'expected independent manifest validation step');
  assert.match(validationStep, /containsSensitiveText/);
  assert.match(validationStep, /report\.xlsxIdentity\?\.auditStatus === 'AUDITED'/);
  assert.match(validationStep, /report\.identityConsistency\?\.auditStatusAgreement !== true/);
  assert.match(validationStep, /report\.identityConsistency\?\.auditStatusConsistent !== true/);
  assert.match(validationStep, /typeof value === 'string'/);
});

test('untrusted relay app or short token fails before any request', async () => {
  let calls = 0;
  await assert.rejects(run({
    appName: 'untrusted-app', token: TOKEN,
    fetchImpl: async () => { calls++; throw new Error('unexpected'); }
  }), /LIARA_APP_NAME_INVALID/);
  await assert.rejects(run({
    appName: 'sahamban-codal-relay', token: 'short',
    fetchImpl: async () => { calls++; throw new Error('unexpected'); }
  }), /CODAL_RELAY_TOKEN_INVALID/);
  assert.equal(calls, 0);
});
