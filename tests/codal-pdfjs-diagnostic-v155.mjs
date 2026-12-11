import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';
import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs';
const require = createRequire(import.meta.url);
const codalPdf = require('../codal-pdf-preview-v155.js');

const file = process.argv[2] || 'test-artifacts/codal-attachment-v154-sample-2.pdf';
const output = 'test-artifacts/codal-pdfjs-diagnostic-v155.json';
const MAX_BYTES = 15 * 1024 * 1024;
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
  try {
    const stat = fs.statSync(file);
    if (!stat.isFile() || stat.size <= 0 || stat.size > MAX_BYTES) throw new Error('INVALID_PDF_SIZE');
    const bytes = new Uint8Array(fs.readFileSync(file));
    if (Buffer.from(bytes.subarray(0, 5)).toString() !== '%PDF-') throw new Error('INVALID_PDF_SIGNATURE');
    result.fileName = path.basename(file);
    result.fileSizeBytes = bytes.byteLength;
    result.sha256 = crypto.createHash('sha256').update(bytes).digest('hex');
    const extracted = await codalPdf.extract({
      name: path.basename(file),
      size: bytes.byteLength,
      async arrayBuffer() { return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength); }
    }, { pdfjs: pdfjsLib, disableWorker: true });
    result.status = extracted.status === 'LOCAL_PDF_TEXT_PREVIEW_UNVERIFIED'
      ? 'PDFJS_TEXT_LAYER_AVAILABLE'
      : extracted.status === 'PDF_TEXT_LAYER_EMPTY' ? 'PDFJS_TEXT_LAYER_EMPTY' : 'PDFJS_EXTRACTION_UNVERIFIED';
    result.pageCount = extracted.pageCount ?? null;
    result.pagesWithText = extracted.pagesWithText ?? 0;
    result.pagesWithoutText = extracted.pagesWithoutText ?? null;
    result.textItems = extracted.textItems ?? 0;
    result.textCharacters = extracted.textCharacters ?? 0;
    result.firstPagePreview = extracted.previewPages?.find(page => page.page === 1)?.text || '';
    result.keywordPages = (extracted.pageSummaries || [])
      .filter(page => page.keywords?.length).slice(0, 30)
      .map(page => ({ page: page.page, terms: page.keywords }));
    result.ocrRequiredCount = extracted.ocrRequiredCount ?? null;
    result.note = extracted.note || extracted.reason || 'Text-layer availability only; financial values are not accepted or verified.';
  } catch (error) {
    result.status = 'PDFJS_EXTRACTION_UNVERIFIED';
    result.errorName = error?.name || null;
    result.error = String(error?.message || error).slice(0, 180);
  } finally {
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
