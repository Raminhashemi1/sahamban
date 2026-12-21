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
  return require('./codal-iran-relay-registration-notice-capture-v1.cjs').captureOfficialDocument(args);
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
const MAX_DOCUMENT_BYTES = 15 * 1024 * 1024;
const MAX_PDF_PAGES = 180;
const MAX_OCR_PAGES = 80;
const MAX_EXTRACTION_MS = 240000;
const MAX_EXTRACTED_TEXT_CHARS = 600000;
const MIN_PERSIAN_OCR_CONFIDENCE = 60;

function hasPdfHeader(bytes) {
  if (!Buffer.isBuffer(bytes)) return false;
  const offset = bytes.indexOf(Buffer.from('%PDF-', 'ascii'));
  return offset >= 0 && offset < 1024;
}
function hasJpegHeader(bytes) {
  return Buffer.isBuffer(bytes) && bytes.length >= 4 &&
    bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
}

function extractionError(code, details = {}) {
  const error = new Error(code);
  Object.assign(error, details);
  return error;
}

function runPdfCommand(runCommandImpl, command, args, {
  input, encoding = 'utf8', maxBuffer = 8 * 1024 * 1024, timeout = 30000
} = {}) {
  const result = runCommandImpl(command, args, {
    input, encoding, maxBuffer, timeout, windowsHide: true
  });
  if (result.error?.code === 'ENOENT') throw new Error(command.toUpperCase() + '_UNAVAILABLE');
  if (result.error?.code === 'ETIMEDOUT') throw new Error(command.toUpperCase() + '_TIMEOUT');
  if (result.status !== 0) throw new Error(command.toUpperCase() + '_FAILED');
  return result.stdout;
}

function parseTesseractTsv(tsv) {
  const lines = new Map();
  let confidenceTotal = 0;
  let confidenceCount = 0;
  for (const row of String(tsv || '').split(/\r?\n/).slice(1)) {
    const columns = row.split('\t');
    if (columns.length < 12 || columns[0] !== '5') continue;
    const word = columns.slice(11).join('\t').trim();
    const confidence = Number(columns[10]);
    if (!word || !Number.isFinite(confidence) || confidence < 0) continue;
    const key = columns.slice(1, 5).join(':');
    if (!lines.has(key)) lines.set(key, []);
    lines.get(key).push(word);
    confidenceTotal += confidence;
    confidenceCount++;
  }
  return {
    text: [...lines.values()].map(words => words.join(' ')).join('\n').trim(),
    confidence: confidenceCount
      ? Math.round((confidenceTotal / confidenceCount) * 10) / 10
      : null
  };
}

function renderPdfPage(bytes, pageNumber, dpi, runCommandImpl, timeoutMs) {
  const maxBuffer = dpi >= 600 ? 64 * 1024 * 1024 : dpi >= 450 ? 48 * 1024 * 1024 : 32 * 1024 * 1024;
  const image = runPdfCommand(runCommandImpl, 'pdftocairo', [
    '-f', String(pageNumber), '-l', String(pageNumber),
    '-singlefile', '-png', '-gray', '-r', String(dpi), '-', '-'
  ], { input: bytes, encoding: null, maxBuffer, timeout: Math.min(60000, timeoutMs) });
  const pngSignature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  if (!Buffer.isBuffer(image) || image.length < 100 ||
      image.length > maxBuffer || !image.subarray(0, 8).equals(pngSignature)) {
    throw extractionError('PDF_PAGE_RENDER_FAILED', { failedPage: pageNumber, renderDpi: dpi });
  }
  return image;
}

function preprocessPdfPage(image, runCommandImpl, timeoutMs, pageNumber, dpi = 450) {
  const maxBuffer = 48 * 1024 * 1024;
  const processed = runPdfCommand(runCommandImpl, 'convert', [
    'png:-',
    '-colorspace', 'Gray',
    '-normalize',
    '-deskew', '40%',
    '-despeckle',
    '-sharpen', '0x1',
    '-units', 'PixelsPerInch',
    '-density', String(dpi),
    'png:-'
  ], {
    input: image,
    encoding: null,
    maxBuffer,
    timeout: Math.min(60000, timeoutMs)
  });
  const pngSignature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  if (!Buffer.isBuffer(processed) || processed.length < 100 ||
      processed.length > maxBuffer || !processed.subarray(0, 8).equals(pngSignature)) {
    throw extractionError('PDF_PAGE_PREPROCESS_FAILED', { failedPage: pageNumber });
  }
  return processed;
}

function recognizePdfPage(bytes, {
  runCommandImpl,
  startedAt,
  maxExtractionMs,
  pageCount,
  pageNumber,
  minOcrConfidence,
  bestTessdataDir = process.env.SAHAMBAN_TESSDATA_BEST_DIR || null
}) {
  // Preserve the 60% confidence floor. Try tessdata_fast at 300 DPI,
  // 450 DPI, deskewed 450 DPI, 600-DPI Sauvola, then matching 600-DPI
  // deskew and best-model fallbacks. Never relax the confidence floor.
  const profiles = [
    {
      dpi: 300,
      passes: [
        { psm: '6', language: 'fas' },
        { psm: '4', language: 'fas' },
        { psm: '11', language: 'fas' },
        { psm: '3', language: 'fas+eng' },
        { psm: '11', language: 'fas+eng' }
      ]
    },
    {
      dpi: 450,
      passes: [
        { psm: '6', language: 'fas' },
        { psm: '4', language: 'fas' },
        { psm: '11', language: 'fas+eng' },
        { psm: '3', language: 'fas+eng' }
      ]
    },
    {
      dpi: 450,
      preprocess: true,
      passes: [
        { psm: '6', language: 'fas' },
        { psm: '4', language: 'fas' },
        { psm: '11', language: 'fas+eng' },
        { psm: '3', language: 'fas+eng' }
      ]
    },
    {
      dpi: 600,
      passes: [
        { psm: '6', language: 'fas', thresholdingMethod: 2 },
        { psm: '4', language: 'fas', thresholdingMethod: 2 },
        { psm: '11', language: 'fas+eng', thresholdingMethod: 2 }
      ]
    },
    {
      dpi: 450,
      passes: [
        { psm: '6', language: 'fas', model: 'best' },
        { psm: '4', language: 'fas', model: 'best' }
      ]
    },
    {
      dpi: 450,
      preprocess: true,
      passes: [
        { psm: '6', language: 'fas', model: 'best' },
        { psm: '4', language: 'fas', model: 'best' }
      ]
    },
    {
      dpi: 600,
      preprocess: true,
      passes: [
        { psm: '6', language: 'fas' },
        { psm: '4', language: 'fas' }
      ]
    },
    {
      dpi: 600,
      passes: [
        { psm: '6', language: 'fas', model: 'best', thresholdingMethod: 2 },
        { psm: '4', language: 'fas', model: 'best', thresholdingMethod: 2 }
      ]
    },
    {
      dpi: 600,
      preprocess: true,
      passes: [
        { psm: '6', language: 'fas', model: 'best', thresholdingMethod: 2 },
        { psm: '4', language: 'fas', model: 'best', thresholdingMethod: 2 }
      ]
    }
  ];
  let best = null;
  let totalPasses = 0;
  const diagnostics = [];
  const renderedImages = new Map();
  for (const profile of profiles) {
    let remainingMs = maxExtractionMs - (Date.now() - startedAt);
    if (remainingMs < 1000) {
      throw extractionError('PDF_EXTRACTION_TIME_LIMIT_EXCEEDED', {
        pageCount, failedPage: pageNumber, ocrPassCount: totalPasses,
        ocrPassDiagnostics: diagnostics
      });
    }
    let baseImage = renderedImages.get(profile.dpi);
    if (!baseImage) {
      baseImage = renderPdfPage(bytes, pageNumber, profile.dpi, runCommandImpl, remainingMs);
      renderedImages.set(profile.dpi, baseImage);
    }
    const image = profile.preprocess
      ? preprocessPdfPage(baseImage, runCommandImpl, remainingMs, pageNumber, profile.dpi)
      : baseImage;
    for (const pass of profile.passes) {
      remainingMs = maxExtractionMs - (Date.now() - startedAt);
      if (remainingMs < 1000) {
        throw extractionError('PDF_EXTRACTION_TIME_LIMIT_EXCEEDED', {
          pageCount, failedPage: pageNumber, ocrPassCount: totalPasses,
          ocrPassDiagnostics: diagnostics
        });
      }
      const useBestModel = pass.model === 'best';
      if (useBestModel && !bestTessdataDir) {
        throw extractionError('PDF_OCR_BEST_MODEL_UNAVAILABLE', {
          pageCount, failedPage: pageNumber, ocrPassCount: totalPasses
        });
      }
      const tesseractArgs = [];
      // Tesseract expects --tessdata-dir before the input/output operands.
      if (useBestModel) tesseractArgs.push('--tessdata-dir', bestTessdataDir);
      tesseractArgs.push('stdin', 'stdout', '-l', pass.language, '--oem', '1', '--psm', pass.psm);
      if (pass.thresholdingMethod !== undefined) {
        tesseractArgs.push('-c', 'thresholding_method=' + String(pass.thresholdingMethod));
      }
      // A custom tessdata_best directory contains traineddata only, not the
      // distro's configs/tsv file. Enable TSV directly instead of loading it.
      tesseractArgs.push('-c', 'tessedit_create_tsv=1');
      const tsv = runPdfCommand(runCommandImpl, 'tesseract', tesseractArgs, {
        input: image,
        encoding: 'utf8',
        maxBuffer: 8 * 1024 * 1024,
        timeout: Math.min(60000, remainingMs)
      });
      totalPasses++;
      const parsed = parseTesseractTsv(tsv);
      const candidate = {
        text: parsed.text,
        confidence: parsed.confidence,
        psm: pass.psm,
        language: pass.language,
        passCount: totalPasses,
        renderDpi: profile.dpi,
        model: useBestModel ? 'tessdata_best' : 'tessdata_fast',
        preprocessed: profile.preprocess === true
      };
      diagnostics.push({
        renderDpi: profile.dpi, psm: pass.psm, language: pass.language,
        model: candidate.model, confidence: parsed.confidence,
        textCharacters: parsed.text.length, preprocessed: candidate.preprocessed
      });
      if (candidate.text && (!best ||
          (Number.isFinite(candidate.confidence) ? candidate.confidence : -1) >
          (Number.isFinite(best.confidence) ? best.confidence : -1))) {
        best = candidate;
      }
      if (candidate.text && Number.isFinite(candidate.confidence) &&
          candidate.confidence >= minOcrConfidence) return candidate;
    }
  }
  if (!best?.text) {
    throw extractionError('PDF_OCR_NO_TEXT', {
      pageCount, failedPage: pageNumber, ocrPassCount: totalPasses,
      ocrPassDiagnostics: diagnostics
    });
  }
  throw extractionError('PDF_OCR_CONFIDENCE_BELOW_THRESHOLD', {
    pageCount,
    failedPage: pageNumber,
    ocrConfidence: best.confidence,
    ocrPsm: best.psm,
    ocrLanguage: best.language,
    ocrPassCount: totalPasses,
    ocrDpi: best.renderDpi,
    ocrModel: best.model,
    ocrPassDiagnostics: diagnostics
  });
}

// Read the text layer in one bounded Poppler pass. OCR is invoked only for
// pages with no selectable text, with strict page-count, OCR-page and wall-clock
// budgets. All PDF/image/text data stays in process memory.
function extractPdfTextInMemory(bytes, {
  runCommandImpl = spawnSync,
  details = false,
  maxPages = MAX_PDF_PAGES,
  maxOcrPages = MAX_OCR_PAGES,
  maxExtractionMs = MAX_EXTRACTION_MS,
  minOcrConfidence = MIN_PERSIAN_OCR_CONFIDENCE,
  bestTessdataDir = process.env.SAHAMBAN_TESSDATA_BEST_DIR || null
} = {}) {
  if (!hasPdfHeader(bytes) || bytes.length < 8) {
    throw new Error('PDF_BYTES_UNVERIFIED');
  }
  if (!Number.isSafeInteger(maxPages) || maxPages < 1 || maxPages > MAX_PDF_PAGES ||
      !Number.isSafeInteger(maxOcrPages) || maxOcrPages < 0 || maxOcrPages > MAX_OCR_PAGES ||
      !Number.isSafeInteger(maxExtractionMs) || maxExtractionMs < 1000 || maxExtractionMs > MAX_EXTRACTION_MS ||
      !Number.isFinite(minOcrConfidence) || minOcrConfidence < 0 || minOcrConfidence > 100) {
    throw new Error('PDF_EXTRACTION_LIMITS_INVALID');
  }
  const startedAt = Date.now();
  const info = runPdfCommand(runCommandImpl, 'pdfinfo', ['-'], {
    input: bytes, encoding: 'utf8', maxBuffer: 1024 * 1024, timeout: 30000
  });
  const pageMatch = String(info).match(/^Pages:\s*(\d+)\s*$/m);
  const pageCount = pageMatch ? Number(pageMatch[1]) : NaN;
  if (!Number.isSafeInteger(pageCount) || pageCount < 1) {
    throw extractionError('PDF_PAGE_COUNT_UNVERIFIED');
  }
  if (pageCount > maxPages) {
    throw extractionError('PDF_PAGE_LIMIT_EXCEEDED', { pageCount, pageLimit: maxPages });
  }

  const textLayerOutput = runPdfCommand(runCommandImpl, 'pdftotext', [
    '-layout', '-enc', 'UTF-8', '-', '-'
  ], { input: bytes, encoding: 'utf8', maxBuffer: 8 * 1024 * 1024, timeout: 60000 });
  if (typeof textLayerOutput !== 'string') throw new Error('PDF_TEXT_LAYER_OUTPUT_INVALID');
  const splitText = textLayerOutput.split('\f');
  while (splitText.length > pageCount && splitText[splitText.length - 1].trim() === '') splitText.pop();
  while (splitText.length < pageCount) splitText.push('');

  const pageTexts = [];
  const pageMethods = [];
  const ocrPages = [];
  const ocrConfidences = [];
  let totalTextChars = 0;

  for (let index = 0; index < pageCount; index++) {
    const pageNumber = index + 1;
    const textLayer = String(splitText[index] || '').trim();
    if (textLayer) {
      pageTexts.push(textLayer);
      pageMethods.push({ page: pageNumber, method: 'PDF_TEXT_LAYER' });
      totalTextChars += textLayer.length;
    } else {
      if (ocrPages.length >= maxOcrPages) {
        throw extractionError('PDF_OCR_PAGE_LIMIT_EXCEEDED', {
          pageCount, ocrPageCount: ocrPages.length + 1, ocrPageLimit: maxOcrPages
        });
      }
      if (Date.now() - startedAt >= maxExtractionMs) {
        throw extractionError('PDF_EXTRACTION_TIME_LIMIT_EXCEEDED', {
          pageCount, ocrPageCount: ocrPages.length
        });
      }
      const recognized = recognizePdfPage(bytes, {
        runCommandImpl, startedAt, maxExtractionMs, pageCount, pageNumber, minOcrConfidence,
        bestTessdataDir
      });
      pageTexts.push(recognized.text);
      pageMethods.push({
        page: pageNumber,
        method: 'PERSIAN_OCR',
        confidence: recognized.confidence,
        psm: recognized.psm,
        language: recognized.language,
        passes: recognized.passCount,
        renderDpi: recognized.renderDpi,
        model: recognized.model,
        preprocessed: recognized.preprocessed
      });
      ocrPages.push(pageNumber);
      ocrConfidences.push(recognized.confidence);
      totalTextChars += recognized.text.length;
    }
    if (totalTextChars > MAX_EXTRACTED_TEXT_CHARS) {
      throw extractionError('PDF_TEXT_LIMIT_EXCEEDED', { pageCount, extractedTextCharacters: totalTextChars });
    }
  }

  const result = {
    text: pageTexts.join('\n\f\n'),
    pageCount,
    extractionMethod: ocrPages.length
      ? (ocrPages.length === pageCount ? 'PERSIAN_OCR' : 'PDF_TEXT_LAYER_AND_PERSIAN_OCR')
      : 'PDF_TEXT_LAYER',
    pageMethods,
    ocrPages,
    ocrMinimumConfidence: ocrConfidences.length ? Math.min(...ocrConfidences) : null,
    extractionDurationMs: Date.now() - startedAt
  };
  return details ? result : result.text;
}

function extractJpegTextInMemory(bytes, {
  runCommandImpl = spawnSync,
  details = false,
  maxExtractionMs = MAX_EXTRACTION_MS,
  minOcrConfidence = MIN_PERSIAN_OCR_CONFIDENCE
} = {}) {
  if (!hasJpegHeader(bytes) || bytes.length < 8 || bytes.length > MAX_DOCUMENT_BYTES) {
    throw new Error('JPEG_BYTES_UNVERIFIED');
  }
  if (!Number.isSafeInteger(maxExtractionMs) || maxExtractionMs < 1000 ||
      maxExtractionMs > MAX_EXTRACTION_MS ||
      !Number.isFinite(minOcrConfidence) || minOcrConfidence < 0 || minOcrConfidence > 100) {
    throw new Error('IMAGE_OCR_LIMITS_INVALID');
  }
  const startedAt = Date.now();
  const tsv = runPdfCommand(runCommandImpl, 'tesseract', [
    'stdin', 'stdout', '-l', 'fas', '--oem', '1', '--psm', '6',
    '-c', 'tessedit_create_tsv=1'
  ], { input: bytes, encoding: 'utf8', maxBuffer: 8 * 1024 * 1024, timeout: Math.min(60000, maxExtractionMs) });
  const recognized = parseTesseractTsv(tsv);
  if (!recognized.text) throw new Error('IMAGE_OCR_NO_TEXT');
  if (!Number.isFinite(recognized.confidence) || recognized.confidence < minOcrConfidence) {
    throw extractionError('IMAGE_OCR_CONFIDENCE_BELOW_THRESHOLD', {
      ocrConfidence: recognized.confidence
    });
  }
  if (recognized.text.length > MAX_EXTRACTED_TEXT_CHARS) {
    throw extractionError('IMAGE_TEXT_LIMIT_EXCEEDED', {
      extractedTextCharacters: recognized.text.length
    });
  }
  if (Date.now() - startedAt > maxExtractionMs) {
    throw new Error('IMAGE_OCR_TIME_LIMIT_EXCEEDED');
  }
  const result = {
    text: recognized.text,
    pageCount: 1,
    extractionMethod: 'PERSIAN_OCR_IMAGE',
    pageMethods: [{ page: 1, method: 'PERSIAN_OCR_IMAGE', confidence: recognized.confidence }],
    ocrPages: [1],
    ocrMinimumConfidence: recognized.confidence,
    extractionDurationMs: Date.now() - startedAt
  };
  return details ? result : result.text;
}

function extractDocumentTextInMemory(bytes, { format, ...options } = {}) {
  const resolvedFormat = format || (hasPdfHeader(bytes) ? 'PDF' : hasJpegHeader(bytes) ? 'JPEG' : null);
  if (resolvedFormat === 'PDF') return extractPdfTextInMemory(bytes, options);
  if (resolvedFormat === 'JPEG') return extractJpegTextInMemory(bytes, options);
  throw new Error('DOCUMENT_BYTES_UNVERIFIED');
}

function waitForRetry(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function capturePdfWithRetry(args, {
  capturePdf = defaultCapturePdf,
  maxAttempts = 3,
  wait = waitForRetry
} = {}) {
  if (!Number.isSafeInteger(maxAttempts) || maxAttempts < 1 || maxAttempts > 3 ||
      typeof wait !== 'function') throw new Error('PDF_CAPTURE_RETRY_LIMIT_INVALID');
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return { captured: await capturePdf(args), attempts: attempt };
    } catch (error) {
      if (error && typeof error === 'object') error.captureAttempts = attempt;
      if (error?.retryable !== true || attempt === maxAttempts) throw error;
      await wait(500 * attempt);
    }
  }
  throw new Error('PDF_CAPTURE_RETRY_EXHAUSTED');
}
function sha256(bytes) { return crypto.createHash('sha256').update(bytes).digest('hex'); }

async function run({
  appName = process.env.LIARA_APP_NAME,
  token = process.env.CODAL_RELAY_TOKEN,
  fetchImpl = globalThis.fetch,
  capturePdf = defaultCapturePdf,
  extractText = extractDocumentTextInMemory,
  maxCaptureAttempts = 3,
  wait = waitForRetry,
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
    scope: 'Six exact official CODAL DownloadFile URLs advertised by three captured attachment index pages. PDF and JPEG bytes are processed in memory; extracted text is never persisted and only PII-minimized facts and hashes are retained.',
    requests: [],
    status: 'INCOMPLETE',
    rawPdfPersisted: false,
    rawDocumentPersisted: false,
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
      const captureResult = await capturePdfWithRetry(
        { root, token, sourceUrl: target.sourceUrl, fetchImpl, timeoutMs: 30000 },
        { capturePdf, maxAttempts: maxCaptureAttempts, wait }
      );
      const captured = captureResult.captured;
      row.captureAttempts = captureResult.attempts;
      if (!captured || !Buffer.isBuffer(captured.bytes) || captured.bytes.length < 8 ||
          captured.bytes.length > MAX_DOCUMENT_BYTES) throw new Error('DOCUMENT_BYTES_UNVERIFIED');
      const documentFormat = captured.format ||
        (hasPdfHeader(captured.bytes) ? 'PDF' : hasJpegHeader(captured.bytes) ? 'JPEG' : null);
      if ((documentFormat === 'PDF' && !hasPdfHeader(captured.bytes)) ||
          (documentFormat === 'JPEG' && !hasJpegHeader(captured.bytes)) ||
          !['PDF', 'JPEG'].includes(documentFormat)) throw new Error('DOCUMENT_FORMAT_UNVERIFIED');
      const actualSha = sha256(captured.bytes);
      if (captured.sha256 !== actualSha || captured.reportedSha256Matches !== true) throw new Error('PDF_SHA256_UNVERIFIED');
      row.byteCount = captured.bytes.length;
      row.sha256 = actualSha;
      row.documentFormat = documentFormat;
      row.documentBytesPersisted = false;
      row.transportProvenanceVerified = captured.transport === 'iran' && captured.relaySource === 'CODAL_DIRECT' && captured.upstreamStatus === '200' && captured.upstreamUrlMatches === true;
      if (!row.transportProvenanceVerified) throw new Error('PDF_TRANSPORT_PROVENANCE_UNVERIFIED');
      const extracted = extractText(captured.bytes, { details: true, format: documentFormat });
      const extraction = typeof extracted === 'string' ? { text: extracted } : extracted;
      if (!extraction || typeof extraction.text !== 'string' || !extraction.text.trim()) {
        throw new Error('PDF_TEXT_INVALID');
      }
      const facts = extractFacts(extraction.text);
      row.pageCount = Number.isSafeInteger(extraction.pageCount) ? extraction.pageCount : facts.pageCount;
      row.extractionMethod = extraction.extractionMethod || 'PDF_TEXT_LAYER';
      row.ocrPages = Array.isArray(extraction.ocrPages) ? extraction.ocrPages : [];
      row.ocrPageMethods = Array.isArray(extraction.pageMethods)
        ? extraction.pageMethods.filter(item => item && /PERSIAN_OCR/.test(item.method || '')).map(item => ({
          page: item.page, confidence: item.confidence, psm: item.psm,
          language: item.language, passes: item.passes, renderDpi: item.renderDpi,
          model: item.model, preprocessed: item.preprocessed
        })) : [];
      row.ocrMinimumConfidence = Number.isFinite(extraction.ocrMinimumConfidence)
        ? extraction.ocrMinimumConfidence : null;
      row.extractedTextCharacters = facts.extractedTextCharacters;
      row.documentHints = facts.flags;
      row.dateCandidates = facts.dateCandidates;
      row.amountCandidates = facts.amountCandidates;
      row.status = 'OFFICIAL_DOCUMENT_CAPTURED_TEXT_EXTRACTED';
      // Do not retain the PDF bytes or extracted text beyond this iteration.
    } catch (error) {
      row.captureAttempts = Number.isSafeInteger(error?.captureAttempts) ? error.captureAttempts : 1;
      row.errorCode = String(error?.message || error).replace(/[^A-Z0-9_]/g, '').slice(0, 120) || 'CAPTURE_FAILED';
      if (Number.isSafeInteger(error?.pageCount)) row.pageCount = error.pageCount;
      if (Number.isSafeInteger(error?.pageLimit)) row.pageLimit = error.pageLimit;
      if (Number.isSafeInteger(error?.ocrPageCount)) row.ocrPageCount = error.ocrPageCount;
      if (Number.isSafeInteger(error?.ocrPageLimit)) row.ocrPageLimit = error.ocrPageLimit;
      if (Number.isSafeInteger(error?.failedPage)) row.failedPage = error.failedPage;
      if (Number.isFinite(error?.ocrConfidence)) row.ocrConfidence = error.ocrConfidence;
      if (/^(6|4|11)$/.test(String(error?.ocrPsm || ''))) row.ocrPsm = Number(error.ocrPsm);
      if (['fas', 'fas+eng'].includes(error?.ocrLanguage)) row.ocrLanguage = error.ocrLanguage;
      if (Number.isSafeInteger(error?.ocrPassCount)) row.ocrPassCount = error.ocrPassCount;
      if (Number.isSafeInteger(error?.ocrDpi)) row.ocrDpi = error.ocrDpi;
      if (['tessdata_fast', 'tessdata_best'].includes(error?.ocrModel)) row.ocrModel = error.ocrModel;
      if (Array.isArray(error?.ocrPassDiagnostics)) row.ocrPassDiagnostics = error.ocrPassDiagnostics.slice(0, 20);
      if (error?.diagnostic && typeof error.diagnostic === 'object') {
        row.documentDiagnostic = error.diagnostic;
      }
      row.status = row.sha256 ? 'DOCUMENT_CAPTURED_TEXT_EXTRACTION_FAILED' : 'DOCUMENT_CAPTURE_FAILED';
      if (/HTTP_(401|403|429)|ACCESS_DENIED|RATE_LIMITED/.test(row.errorCode)) denied = true;
    }
  }
  report.status = report.requests.length === TARGETS.length && report.requests.every(x => x.status === 'OFFICIAL_DOCUMENT_CAPTURED_TEXT_EXTRACTED')
    ? 'ALL_SIX_OFFICIAL_DOCUMENTS_CAPTURED_AND_TEXT_EXTRACTED' : 'PARTIAL_OR_UNVERIFIED_DOCUMENT_AUDIT';
  fs.writeFileSync(path.join(outputDir, 'capture.json'), JSON.stringify(report, null, 2) + '\n', { flag: 'w' });
  console.log('CODAL_FOLAD_REGISTRATION_ATTACHMENT_AUDIT: ' + JSON.stringify(report));
  return report;
}

if (require.main === module) run().then(report => {
  if (report.status !== 'ALL_SIX_OFFICIAL_DOCUMENTS_CAPTURED_AND_TEXT_EXTRACTED') process.exitCode = 1;
}).catch(error => { console.error(String(error?.message || error).replace(/[^A-Z0-9_]/g, '').slice(0, 120)); process.exitCode = 1; });

module.exports = {
  TARGETS, extractFacts, parseTesseractTsv, extractPdfTextInMemory,
  extractJpegTextInMemory, extractDocumentTextInMemory,
  capturePdfWithRetry, run
};
