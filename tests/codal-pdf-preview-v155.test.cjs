'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const pdf = require('../codal-pdf-preview-v155.js');

function fixtureFile(name = 'report.pdf', bytes = Buffer.from('%PDF-1.7\nfixture')) {
  return { name, size: bytes.length, async arrayBuffer() { return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength); } };
}
function mockPdfjs(pageItems, { numPages = Object.keys(pageItems).length, onDestroy } = {}) {
  return {
    getDocument(options) {
      assert.equal(options.isEvalSupported, false);
      assert.equal(options.useSystemFonts, true);
      assert.equal(options.disableWorker, false);
      assert.ok(options.data instanceof Uint8Array);
      return {
        promise: Promise.resolve({
          numPages,
          async getPage(number) {
            return {
              async getTextContent() { return { items: pageItems[number] || [] }; },
              cleanup() {}
            };
          },
          async cleanup() {}
        }),
        async destroy() { onDestroy?.(); }
      };
    }
  };
}

test('PDF.js version and worker URLs are pinned to one release', () => {
  assert.equal(pdf.PDFJS_VERSION, '4.10.38');
  assert.match(pdf.PDFJS_MODULE, /pdfjs-dist@4\.10\.38\/build\/pdf\.min\.mjs$/);
  assert.match(pdf.PDFJS_WORKER, /pdfjs-dist@4\.10\.38\/build\/pdf\.worker\.min\.mjs$/);
});

test('local PDF extraction returns bounded text preview and explicitly unverified evidence', async () => {
  let destroyed = false, progress = 0;
  const engine = mockPdfjs({
    1: [{ str: 'صفحه عنوان' }, { str: 'بانک' }],
    2: [{ str: 'صورت‌های مالی', hasEOL: true }, { str: 'سود خالص', hasEOL: true }, { str: '12345' }],
    3: [{ str: 'درآمد' }, { str: 'دارایی' }]
  }, { onDestroy() { destroyed = true; } });
  const result = await pdf.extract(fixtureFile(), {
    pdfjs: engine,
    onProgress() { progress++; }
  });
  assert.equal(result.status, 'LOCAL_PDF_TEXT_PREVIEW_UNVERIFIED');
  assert.equal(result.pageCount, 3);
  assert.equal(result.pagesWithText, 3);
  assert.equal(result.textItems, 7);
  assert.equal(result.originVerified, false);
  assert.equal(result.figuresVerified, false);
  assert.equal(result.tradingSignalsEnabled, false);
  assert.equal(result.financialEvidence, 'INSUFFICIENT_EVIDENCE');
  assert.ok(result.previewPages.some(p => p.page === 2 && p.keywords.includes('سود خالص')));
  assert.match(result.previewPages.find(p => p.page === 2).text, /سود خالص\n12345/);
  assert.equal(progress, 3);
  assert.equal(destroyed, true);
});

test('empty or image-only PDF text layer is not treated as a successful extraction', async () => {
  const result = await pdf.extract(fixtureFile(), { pdfjs: mockPdfjs({ 1: [], 2: [] }, { numPages: 2 }) });
  assert.equal(result.status, 'PDF_TEXT_LAYER_EMPTY');
  assert.equal(result.pagesWithoutText, 2);
  assert.equal(result.ocrRequiredCount, 2);
  assert.equal(result.tradingSignalsEnabled, false);
});

test('invalid file type, size and PDF signature fail closed', async () => {
  assert.equal((await pdf.extract(fixtureFile('report.xlsx'), { pdfjs: mockPdfjs({ 1: [] }) })).reason,
    'PDF_FILE_REQUIRED_OR_SIZE_INVALID');
  const oversized = { name: 'large.pdf', size: pdf.MAX_FILE + 1, async arrayBuffer() { return new ArrayBuffer(8); } };
  assert.equal((await pdf.extract(oversized, { pdfjs: mockPdfjs({ 1: [] }) })).reason,
    'PDF_FILE_REQUIRED_OR_SIZE_INVALID');
  assert.equal((await pdf.extract(fixtureFile('broken.pdf', Buffer.from('not a pdf')), { pdfjs: mockPdfjs({ 1: [] }) })).reason,
    'PDF_SIGNATURE_INVALID');
  assert.equal((await pdf.extract(fixtureFile(), {})).reason, 'PDFJS_NOT_AVAILABLE');
});

test('page, item and text limits stop extraction without partial financial acceptance', async () => {
  const tooManyPages = await pdf.extract(fixtureFile(), {
    pdfjs: mockPdfjs({}, { numPages: pdf.MAX_PAGES + 1 })
  });
  assert.equal(tooManyPages.reason, 'PDF_PAGE_COUNT_INVALID');
  const limited = await pdf.extract(fixtureFile(), {
    pdfjs: mockPdfjs({ 1: [{ str: 'x'.repeat(2048) }] }),
    maxTextChars: 512
  });
  assert.equal(limited.reason, 'INVALID_EXTRACTION_LIMITS');
  const overflow = await pdf.extract(fixtureFile(), {
    pdfjs: mockPdfjs({ 1: [{ str: 'x'.repeat(3000) }] }),
    maxTextChars: 1024 * 2
  });
  assert.equal(overflow.reason, 'PDF_TEXT_EXTRACTION_LIMIT');
  assert.equal(overflow.tradingSignalsEnabled, false);
});

test('PDF page cap rejects a document above configured processing limit', async () => {
  const result = await pdf.extract(fixtureFile(), {
    pdfjs: mockPdfjs({}, { numPages: 10 }),
    maxPages: 5
  });
  assert.equal(result.reason, 'PDF_PAGE_LIMIT_EXCEEDED');
  assert.equal(result.pageCount, 10);
});
