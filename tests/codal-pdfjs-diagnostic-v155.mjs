import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs';

const file = process.argv[2] || 'test-artifacts/codal-attachment-v154-sample-2.pdf';
const output = 'test-artifacts/codal-pdfjs-diagnostic-v155.json';
const MAX_BYTES = 15 * 1024 * 1024;
const MAX_PAGES = 200;
const TERMS = ['صورت‌های مالی', 'سود خالص', 'درآمد', 'دارایی', 'بدهی', 'حقوق صاحبان سهام'];
const result = {
  checkedAt: new Date().toISOString(),
  source: 'TSETMC_CODAL_MIRROR',
  directCodal: false,
  originVerified: false,
  financialEvidence: 'INSUFFICIENT_EVIDENCE',
  tradingSignalsEnabled: false,
  status: 'RUNNING'
};

async function main() {
  let loadingTask;
  try {
    const stat = fs.statSync(file);
    if (!stat.isFile() || stat.size <= 0 || stat.size > MAX_BYTES) throw new Error('INVALID_PDF_SIZE');
    const bytes = new Uint8Array(fs.readFileSync(file));
    if (Buffer.from(bytes.subarray(0, 5)).toString() !== '%PDF-') throw new Error('INVALID_PDF_SIGNATURE');
    result.fileName = path.basename(file);
    result.fileSizeBytes = bytes.byteLength;
    result.sha256 = crypto.createHash('sha256').update(bytes).digest('hex');

    loadingTask = pdfjsLib.getDocument({
      data: bytes,
      disableWorker: true,
      useSystemFonts: true,
      isEvalSupported: false,
      stopAtErrors: true
    });
    const pdf = await loadingTask.promise;
    result.pageCount = pdf.numPages;
    if (!Number.isSafeInteger(pdf.numPages) || pdf.numPages < 1 || pdf.numPages > MAX_PAGES)
      throw new Error('PDF_PAGE_COUNT_OUT_OF_RANGE');

    let totalItems = 0, totalChars = 0, pagesWithText = 0;
    const keywordPages = [];
    let firstPagePreview = '';
    for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber++) {
      const page = await pdf.getPage(pageNumber);
      const content = await page.getTextContent({ includeMarkedContent: false });
      const items = (content.items || []).filter(item => item && typeof item.str === 'string' && item.str.trim());
      const text = items.map(item => item.str).join(' ').replace(/\s+/g, ' ').trim();
      totalItems += items.length;
      totalChars += text.length;
      if (text) pagesWithText++;
      if (pageNumber === 1) firstPagePreview = text.slice(0, 600);
      const matched = TERMS.filter(term => text.includes(term));
      if (matched.length && keywordPages.length < 30) keywordPages.push({ page: pageNumber, terms: matched });
      if (totalItems > 100000 || totalChars > 5 * 1024 * 1024) throw new Error('PDF_TEXT_EXTRACTION_LIMIT');
      page.cleanup();
    }
    await pdf.cleanup();
    result.textItems = totalItems;
    result.textCharacters = totalChars;
    result.pagesWithText = pagesWithText;
    result.firstPagePreview = firstPagePreview;
    result.keywordPages = keywordPages;
    result.status = pagesWithText ? 'PDFJS_TEXT_LAYER_AVAILABLE' : 'PDFJS_TEXT_LAYER_EMPTY';
    result.note = 'Text-layer availability only. No financial values were accepted, verified, or passed to decision logic.';
  } catch (error) {
    result.status = 'PDFJS_EXTRACTION_UNVERIFIED';
    result.errorName = error?.name || null;
    result.error = String(error?.message || error).slice(0, 180);
  } finally {
    try { await loadingTask?.destroy(); } catch (_) {}
    fs.mkdirSync('test-artifacts', { recursive: true });
    fs.writeFileSync(output, JSON.stringify(result, null, 2) + '\n');
    console.log('CODAL_PDFJS_STATUS: ' + result.status);
    console.log('CODAL_PDFJS_EVIDENCE: ' + JSON.stringify(result));
  }
}
main().catch(error => {
  result.status = 'PDFJS_DIAGNOSTIC_FAILED';
  result.error = String(error?.message || error).slice(0, 180);
  fs.mkdirSync('test-artifacts', { recursive: true });
  fs.writeFileSync(output, JSON.stringify(result, null, 2) + '\n');
  console.log('CODAL_PDFJS_STATUS: ' + result.status);
  console.log('CODAL_PDFJS_EVIDENCE: ' + JSON.stringify(result));
});
