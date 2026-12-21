'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const { TARGETS, extractFacts, parseTesseractTsv, extractPdfTextInMemory, extractJpegTextInMemory, extractDocumentTextInMemory, capturePdfWithRetry, run } = require('./codal-folad-registration-attachment-audit-v1.cjs');
const sha = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
const sampleText = [
  'مجوز سازمان بورس و اوراق بهادار',
  'تاریخ مجمع عمومی فوق العاده: ۱۴۰۰/۰۱/۰۲',
  'تاریخ ثبت افزایش سرمایه: 1400/02/03',
  'تاریخ موثر از 1400/02/04',
  'سرمایه ثبت شده مبلغ 5,000,000,000 ریال',
  'آورده نقدی سهامداران مبلغ 1,250,000,000 ریال',
  'سود انباشته مبلغ 750,000,000 ریال',
  'تعداد سهام 12,500,000 سهم',
  'کد ملی: 0012345678 نام و نام خانوادگی: شخص نمونه',
  'تاریخ تولد: 1360/03/04'
].join('\n');
async function scenario({ failAt = -1, noTextAt = -1, jpegAt = [] } = {}) {
  const outputDir = fs.mkdtempSync(path.join(os.tmpdir(), 'folad-registration-audit-'));
  const calls = [];
  try {
    const report = await run({
      appName: 'sahamban-codal-relay',
      token: 'test-token-0123456789-abcdefghijklmnop',
      outputDir,
      capturePdf: async ({ sourceUrl }) => {
        const target = TARGETS.find(x => x.sourceUrl === sourceUrl);
        assert.ok(target);
        calls.push(sourceUrl);
        if (calls.length - 1 === failAt) throw new Error('CODAL_DOCUMENT_HTTP_403');
        const isJpeg = jpegAt.includes(calls.length - 1);
        const bytes = isJpeg
          ? Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, calls.length, 0x00])
          : Buffer.from('%PDF-1.7 synthetic ' + calls.length);
        return { bytes, format: isJpeg ? 'JPEG' : 'PDF', sha256: sha(bytes), reportedSha256Matches: true, transport: 'iran', relaySource: 'CODAL_DIRECT', upstreamStatus: '200', upstreamUrlMatches: true };
      },
      extractText: () => {
        if (calls.length - 1 === noTextAt) throw new Error('PDF_HAS_NO_SELECTABLE_TEXT');
        return sampleText;
      }
    });
    return { report, calls, files: fs.readdirSync(outputDir), saved: JSON.parse(fs.readFileSync(path.join(outputDir, 'capture.json'), 'utf8')) };
  } finally { fs.rmSync(outputDir, { recursive: true, force: true }); }
}

test('six exact CODAL registration attachments are fixed, official and uniquely identified', () => {
  assert.equal(TARGETS.length, 6);
  assert.deepEqual(TARGETS.map(x => x.tracingNo), ['32977', '32977', '32977', '32977', '176310', '232739']);
  assert.ok(TARGETS.every(x => new URL(x.sourceUrl).origin === 'https://codal.ir' && new URL(x.sourceUrl).pathname === '/Reports/DownloadFile.aspx'));
  assert.equal(new Set(TARGETS.map(x => x.sourceUrl)).size, 6);
  assert.ok(TARGETS.every(x => /^[a-f0-9]{64}$/.test(x.sourceIndexSha256)));
});

test('PII-minimized extractor keeps event dates and financial candidates but drops identity lines and raw text', () => {
  const facts = extractFacts(sampleText);
  assert.ok(facts.dateCandidates.some(x => x.jalaliDate === '1400/01/02' && x.tags.includes('agm_or_meeting')));
  assert.ok(facts.dateCandidates.some(x => x.jalaliDate === '1400/02/03' && x.tags.includes('capital_registration')));
  assert.ok(facts.amountCandidates.some(x => x.category === 'registered_or_proposed_capital_candidate' && x.valueDigits === '5000000000'));
  assert.ok(facts.amountCandidates.some(x => x.category === 'cash_or_receivables_rial_candidate' && x.valueDigits === '1250000000'));
  const serialized = JSON.stringify(facts);
  assert.ok(!serialized.includes('0012345678'));
  assert.ok(!serialized.includes('شخص نمونه'));
  assert.ok(!serialized.includes('1360/03/04'));
  assert.ok(!serialized.includes('تاریخ مجمع'));
});

test('Tesseract TSV parser reconstructs Persian lines and averages word confidence', () => {
  const tsv = [
    'level\tpage_num\tblock_num\tpar_num\tline_num\tword_num\tleft\ttop\twidth\theight\tconf\ttext',
    '5\t1\t1\t1\t1\t1\t0\t0\t10\t10\t90\tافزایش',
    '5\t1\t1\t1\t1\t2\t11\t0\t10\t10\t80\tسرمایه'
  ].join('\n');
  assert.deepEqual(parseTesseractTsv(tsv), { text: 'افزایش سرمایه', confidence: 85 });
});

test('scanned pages are OCRed in memory while selectable pages retain their text layer', () => {
  const pdf = Buffer.from('%PDF-1.7\nsynthetic');
  const png = Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    Buffer.alloc(128, 1)
  ]);
  const tsv = [
    'level\tpage_num\tblock_num\tpar_num\tline_num\tword_num\tleft\ttop\twidth\theight\tconf\ttext',
    '5\t1\t1\t1\t1\t1\t0\t0\t10\t10\t90\tافزایش',
    '5\t1\t1\t1\t1\t2\t11\t0\t10\t10\t80\tسرمایه'
  ].join('\n');
  const commands = [];
  const runner = (command, args, options) => {
    commands.push({ command, args, options });
    if (command === 'pdfinfo') return { status: 0, stdout: 'Pages: 2\n' };
    if (command === 'pdftotext') return { status: 0, stdout: 'متن لایه PDF\f\f' };
    if (command === 'pdftocairo') return { status: 0, stdout: png };
    if (command === 'tesseract') return { status: 0, stdout: tsv };
    throw new Error('UNEXPECTED_COMMAND');
  };
  const result = extractPdfTextInMemory(pdf, { runCommandImpl: runner, details: true });
  assert.equal(result.pageCount, 2);
  assert.equal(result.extractionMethod, 'PDF_TEXT_LAYER_AND_PERSIAN_OCR');
  assert.deepEqual(result.ocrPages, [2]);
  assert.equal(result.ocrMinimumConfidence, 85);
  assert.ok(result.text.includes('متن لایه PDF'));
  assert.ok(result.text.includes('افزایش سرمایه'));
  assert.equal(commands.filter(x => x.command === 'pdftotext').length, 1);
  assert.equal(commands.filter(x => x.command === 'tesseract').length, 1);
  assert.ok(commands.every(x => Buffer.isBuffer(x.options.input)));
  assert.ok(commands.every(x => !x.args.some(arg => typeof arg === 'string' && /\.pdf$|\.png$/i.test(arg))));
});

test('PDF page rendering streams PNG bytes from pdftocairo stdout and Persian OCR reads JPEG bytes directly', () => {
  const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0x01, 0x00]);
  const tsv = [
    'level\tpage_num\tblock_num\tpar_num\tline_num\tword_num\tleft\ttop\twidth\theight\tconf\ttext',
    '5\t1\t1\t1\t1\t1\t0\t0\t10\t10\t92\tآگهی',
    '5\t1\t1\t1\t1\t2\t11\t0\t10\t10\t88\tثبت'
  ].join('\n');
  const calls = [];
  const runner = (command, args, options) => {
    calls.push({ command, args, options });
    if (command === 'tesseract') return { status: 0, stdout: tsv };
    throw new Error('UNEXPECTED_COMMAND_' + command);
  };
  const result = extractDocumentTextInMemory(jpeg, {
    format: 'JPEG', runCommandImpl: runner, details: true
  });
  assert.equal(result.pageCount, 1);
  assert.equal(result.extractionMethod, 'PERSIAN_OCR_IMAGE');
  assert.deepEqual(result.ocrPages, [1]);
  assert.equal(result.ocrMinimumConfidence, 90);
  assert.equal(result.text, 'آگهی ثبت');
  assert.equal(calls.length, 1);
  assert.equal(calls[0].command, 'tesseract');
  assert.deepEqual(calls[0].options.input, jpeg);
  assert.ok(calls[0].args.includes('-c'));
  assert.ok(calls[0].args.includes('tessedit_create_tsv=1'));
  assert.ok(!calls[0].args.includes('tsv'));
});

test('low-confidence pages escalate through 450-DPI fast OCR and deskew before best-model fallback', () => {
  const pdf = Buffer.from('%PDF-1.7\nsynthetic');
  const png = Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]), Buffer.alloc(128)]);
  const tsv = confidence => [
    'level\tpage_num\tblock_num\tpar_num\tline_num\tword_num\tleft\ttop\twidth\theight\tconf\ttext',
    '5\t1\t1\t1\t1\t1\t0\t0\t10\t10\t' + confidence + '\tافزایش'
  ].join('\n');
  const renderDpis = [];
  const passes = [];
  let preprocessed = false;
  const runner = (command, args) => {
    if (command === 'pdfinfo') return { status: 0, stdout: 'Pages: 1\n' };
    if (command === 'pdftotext') return { status: 0, stdout: '' };
    if (command === 'pdftocairo') {
      renderDpis.push(Number(args[args.indexOf('-r') + 1]));
      return { status: 0, stdout: png };
    }
    if (command === 'convert') {
      preprocessed = true;
      assert.ok(args.includes('-deskew'));
      assert.ok(args.includes('-normalize'));
      return { status: 0, stdout: png };
    }
    if (command === 'tesseract') {
      const psm = args[args.indexOf('--psm') + 1];
      const language = args[args.indexOf('-l') + 1];
      const best = args.includes('--tessdata-dir');
      passes.push({ psm, language, best, preprocessed });
      const confidence = preprocessed ? (psm === '6' ? 63 : 58)
        : renderDpis.at(-1) === 300 ? ({ '6': 40, '4': 45, '11': 50 }[psm] ?? 54) : 55;
      return { status: 0, stdout: tsv(confidence) };
    }
    throw new Error('UNEXPECTED_COMMAND_' + command);
  };
  const result = extractPdfTextInMemory(pdf, {
    runCommandImpl: runner, details: true, bestTessdataDir: '/tmp/tessdata-best'
  });
  assert.equal(result.ocrMinimumConfidence, 63);
  assert.equal(result.pageMethods[0].renderDpi, 450);
  assert.equal(result.pageMethods[0].psm, '6');
  assert.equal(result.pageMethods[0].passes, 10);
  assert.equal(result.pageMethods[0].model, 'tessdata_fast');
  assert.equal(result.pageMethods[0].preprocessed, true);
  assert.deepEqual(renderDpis, [300, 450]);
  assert.equal(passes.length, 10);
  assert.equal(passes.filter(x => x.preprocessed).length, 1);
  assert.equal(passes.at(-1).best, false);
});

test('600-DPI Sauvola fallback rescues a borderline Persian scan without lowering the confidence floor', () => {
  const pdf = Buffer.from('%PDF-1.7\nsynthetic');
  const png = Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]), Buffer.alloc(128)]);
  const tsv = confidence => [
    'level\tpage_num\tblock_num\tpar_num\tline_num\tword_num\tleft\ttop\twidth\theight\tconf\ttext',
    '5\t1\t1\t1\t1\t1\t0\t0\t10\t10\t' + confidence + '\tافزایش'
  ].join('\n');
  const renderDpis = [];
  const passes = [];
  const runner = (command, args) => {
    if (command === 'pdfinfo') return { status: 0, stdout: 'Pages: 1\n' };
    if (command === 'pdftotext') return { status: 0, stdout: '' };
    if (command === 'pdftocairo') {
      renderDpis.push(Number(args[args.indexOf('-r') + 1]));
      return { status: 0, stdout: png };
    }
    if (command === 'convert') return { status: 0, stdout: png };
    if (command === 'tesseract') {
      const psm = args[args.indexOf('--psm') + 1];
      const dpi = renderDpis.at(-1);
      const sauvola = args.includes('thresholding_method=2');
      passes.push({ psm, dpi, sauvola, best: args.includes('--tessdata-dir') });
      return { status: 0, stdout: tsv(dpi === 600 ? 64 : dpi === 450 ? 55 : 40) };
    }
    throw new Error('UNEXPECTED_COMMAND_' + command);
  };
  const result = extractPdfTextInMemory(pdf, {
    runCommandImpl: runner, details: true, bestTessdataDir: '/tmp/tessdata-best'
  });
  assert.equal(result.ocrMinimumConfidence, 64);
  assert.equal(result.pageMethods[0].renderDpi, 600);
  assert.equal(result.pageMethods[0].model, 'tessdata_fast');
  assert.equal(result.pageMethods[0].psm, '6');
  assert.equal(result.pageMethods[0].passes, 14);
  assert.deepEqual(renderDpis, [300, 450, 600]);
  assert.equal(passes.length, 14);
  assert.equal(passes.at(-1).sauvola, true);
  assert.equal(passes.at(-1).best, false);
});

test('loads pinned tessdata_best from SAHAMBAN_TESSDATA_BEST_DIR when inherited from the workflow environment', () => {
  const pdf = Buffer.from('%PDF-1.7\nsynthetic');
  const png = Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), Buffer.alloc(128)]);
  const tessdataDir = '/tmp/sahamban-tessdata-best';
  const previous = process.env.SAHAMBAN_TESSDATA_BEST_DIR;
  process.env.SAHAMBAN_TESSDATA_BEST_DIR = tessdataDir;
  const calls = [];
  const tsv = confidence => [
    'level\tpage_num\tblock_num\tpar_num\tline_num\tword_num\tleft\ttop\twidth\theight\tconf\ttext',
    '5\t1\t1\t1\t1\t1\t0\t0\t10\t10\t' + confidence + '\tافزایش'
  ].join('\n');
  const runner = (command, args) => {
    if (command === 'pdfinfo') return { status: 0, stdout: 'Pages: 1\n' };
    if (command === 'pdftotext') return { status: 0, stdout: '' };
    if (command === 'pdftocairo') return { status: 0, stdout: png };
    if (command === 'convert') return { status: 0, stdout: png };
    if (command === 'tesseract') {
      const best = args.includes('--tessdata-dir');
      if (best) {
        assert.equal(args[args.indexOf('--tessdata-dir') + 1], tessdataDir);
        assert.ok(args.indexOf('--tessdata-dir') < args.indexOf('stdin'));
      }
      assert.ok(args.includes('-c'));
      assert.ok(args.includes('tessedit_create_tsv=1'));
      assert.ok(!args.includes('tsv'));
      calls.push({ best, args });
      return { status: 0, stdout: tsv(best ? 70 : 35) };
    }
    throw new Error('UNEXPECTED_COMMAND_' + command);
  };
  try {
    const result = extractPdfTextInMemory(pdf, { runCommandImpl: runner, details: true });
    assert.equal(result.pageMethods[0].model, 'tessdata_best');
    assert.equal(result.ocrMinimumConfidence, 70);
    assert.equal(calls.filter(x => x.best).length, 1);
    assert.equal(calls.length, 17);
    assert.equal(calls.at(-1).best, true);
  } finally {
    if (previous === undefined) delete process.env.SAHAMBAN_TESSDATA_BEST_DIR;
    else process.env.SAHAMBAN_TESSDATA_BEST_DIR = previous;
  }
});

test('deskewed and normalized 450-DPI fast OCR is attempted before best-model fallback', () => {
  const pdf = Buffer.from('%PDF-1.7\nsynthetic');
  const png = Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]), Buffer.alloc(128)]);
  const tsv = confidence => [
    'level\tpage_num\tblock_num\tpar_num\tline_num\tword_num\tleft\ttop\twidth\theight\tconf\ttext',
    '5\t1\t1\t1\t1\t1\t0\t0\t10\t10\t' + confidence + '\tافزایش'
  ].join('\n');
  let currentDpi = 0, preprocessed = false;
  const calls = [];
  const runner = (command, args) => {
    if (command === 'pdfinfo') return { status: 0, stdout: 'Pages: 1\n' };
    if (command === 'pdftotext') return { status: 0, stdout: '' };
    if (command === 'pdftocairo') {
      currentDpi = Number(args[args.indexOf('-r') + 1]);
      return { status: 0, stdout: png };
    }
    if (command === 'convert') {
      assert.ok(args.includes('-deskew'));
      assert.ok(args.includes('-normalize'));
      preprocessed = true;
      return { status: 0, stdout: png };
    }
    if (command === 'tesseract') {
      const psm = args[args.indexOf('--psm') + 1];
      calls.push({ psm, best: args.includes('--tessdata-dir'), currentDpi, preprocessed });
      return { status: 0, stdout: tsv(preprocessed ? 66 : 40) };
    }
    throw new Error('UNEXPECTED_COMMAND_' + command);
  };
  const result = extractPdfTextInMemory(pdf, {
    runCommandImpl: runner, details: true, bestTessdataDir: '/tmp/tessdata-best'
  });
  assert.equal(result.ocrMinimumConfidence, 66);
  assert.equal(result.pageMethods[0].renderDpi, 450);
  assert.equal(result.pageMethods[0].model, 'tessdata_fast');
  assert.equal(result.pageMethods[0].preprocessed, true);
  assert.equal(result.pageMethods[0].passes, 10);
  assert.equal(calls.length, 10);
  assert.equal(calls.at(-1).currentDpi, 450);
  assert.equal(calls.at(-1).best, false);
  assert.equal(calls.at(-1).preprocessed, true);
});

test('long text-layer PDFs pass the former 24-page boundary while preserving page count', () => {
  const pdf = Buffer.from('%PDF-1.7\nsynthetic');
  const pageCount = 40;
  const text = Array.from({ length: pageCount }, (_, index) => 'صفحه ' + (index + 1)).join('\f') + '\f';
  const runner = command => {
    if (command === 'pdfinfo') return { status: 0, stdout: 'Pages: ' + pageCount + '\n' };
    if (command === 'pdftotext') return { status: 0, stdout: text };
    throw new Error('UNEXPECTED_COMMAND');
  };
  const result = extractPdfTextInMemory(pdf, { runCommandImpl: runner, details: true });
  assert.equal(result.pageCount, 40);
  assert.equal(result.pageMethods.length, 40);
  assert.deepEqual(result.ocrPages, []);
  assert.equal(result.extractionMethod, 'PDF_TEXT_LAYER');
});

test('PDF header may occur within the first 1024 bytes and page limits report actual count', () => {
  const pdf = Buffer.concat([Buffer.alloc(128, 0x20), Buffer.from('%PDF-1.7\nsynthetic')]);
  const runner = command => ({ status: 0, stdout: command === 'pdfinfo' ? 'Pages: 181\n' : '' });
  let caught;
  try {
    extractPdfTextInMemory(pdf, { runCommandImpl: runner });
  } catch (error) {
    caught = error;
  }
  assert.match(caught?.message || '', /PDF_PAGE_LIMIT_EXCEEDED/);
  assert.equal(caught.pageCount, 181);
  assert.equal(caught.pageLimit, 180);
});

test('OCR page cap and all low-confidence OCR layouts fail closed after bounded deskew fallback', () => {
  const pdf = Buffer.from('%PDF-1.7\nsynthetic');
  const png = Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]), Buffer.alloc(128)]);
  const lowTsv = [
    'level\tpage_num\tblock_num\tpar_num\tline_num\tword_num\tleft\ttop\twidth\theight\tconf\ttext',
    '5\t1\t1\t1\t1\t1\t0\t0\t10\t10\t35\tسرمایه'
  ].join('\n');
  const passes = [];
  const renderDpis = [];
  const convertDpis = [];
  let convertCalls = 0;
  let preprocessed = false;
  const runner = (command, args) => {
    if (command === 'pdfinfo') return { status: 0, stdout: 'Pages: 1\n' };
    if (command === 'pdftotext') return { status: 0, stdout: '' };
    if (command === 'pdftocairo') {
      renderDpis.push(Number(args[args.indexOf('-r') + 1]));
      preprocessed = false;
      return { status: 0, stdout: png };
    }
    if (command === 'convert') {
      convertCalls++;
      convertDpis.push(Number(args[args.indexOf('-density') + 1]));
      preprocessed = true;
      return { status: 0, stdout: png };
    }
    if (command === 'tesseract') {
      const languageIndex = args.indexOf('-l');
      const psmIndex = args.indexOf('--psm');
      const passIndex = passes.length;
      const preprocessedForPass =
        (passIndex >= 9 && passIndex < 13) ||
        (passIndex >= 18 && passIndex < 20) ||
        (passIndex >= 20 && passIndex < 22) ||
        (passIndex >= 24 && passIndex < 26);
      passes.push({
        language: args[languageIndex + 1],
        psm: args[psmIndex + 1],
        best: args.includes('--tessdata-dir'),
        preprocessed: preprocessedForPass
      });
      return { status: 0, stdout: lowTsv };
    }
    throw new Error('UNEXPECTED_COMMAND_' + command);
  };
  assert.throws(() => extractPdfTextInMemory(pdf, {
    runCommandImpl: runner, bestTessdataDir: '/tmp/tessdata-best'
  }), error => {
    assert.match(error.message, /PDF_OCR_CONFIDENCE_BELOW_THRESHOLD/);
    assert.equal(error.ocrConfidence, 35);
    assert.equal(error.ocrPassCount, 26);
    assert.equal(error.ocrDpi, 300);
    assert.equal(error.ocrPassDiagnostics.length, 26);
    return true;
  });
  assert.deepEqual(renderDpis, [300, 450, 600]);
  assert.deepEqual(convertDpis, [450, 450, 600, 600]);
  assert.equal(convertCalls, 4);
  assert.equal(passes.length, 26);
  assert.equal(passes.filter(x => x.best).length, 8);
});

test('low-confidence scanned PDF OCR retries 300-DPI grayscale with alternate Persian layouts', () => {
  const pdf = Buffer.from('%PDF-1.7\nsynthetic');
  const png = Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), Buffer.alloc(128)]);
  const tsv = confidence => [
    'level\tpage_num\tblock_num\tpar_num\tline_num\tword_num\tleft\ttop\twidth\theight\tconf\ttext',
    '5\t1\t1\t1\t1\t1\t0\t0\t10\t10\t' + confidence + '\tافزایش'
  ].join('\n');
  const passes = [];
  const runner = (command, args) => {
    if (command === 'pdfinfo') return { status: 0, stdout: 'Pages: 1\n' };
    if (command === 'pdftotext') return { status: 0, stdout: '' };
    if (command === 'pdftocairo') {
      assert.ok(args.includes('-gray'));
      assert.deepEqual(args.slice(args.indexOf('-r'), args.indexOf('-r') + 2), ['-r', '300']);
      return { status: 0, stdout: png };
    }
    if (command === 'tesseract') {
      passes.push({ language: args[3], psm: args[7] });
      return { status: 0, stdout: args[7] === '6' ? tsv(48) : tsv(78) };
    }
    throw new Error('UNEXPECTED_COMMAND');
  };
  const result = extractPdfTextInMemory(pdf, { runCommandImpl: runner, details: true });
  assert.equal(result.text, 'افزایش');
  assert.equal(result.ocrMinimumConfidence, 78);
  assert.deepEqual(result.ocrPages, [1]);
  assert.deepEqual(passes, [
    { language: 'fas', psm: '6' },
    { language: 'fas', psm: '4' }
  ]);
  assert.equal(result.pageMethods[0].psm, '4');
  assert.equal(result.pageMethods[0].language, 'fas');
  assert.equal(result.pageMethods[0].passes, 2);
  assert.equal(result.pageMethods[0].renderDpi, 300);
});

test('transient CODAL network failures retry at bounded intervals; permanent failures do not', async () => {
  const waits = [];
  let calls = 0;
  const success = await capturePdfWithRetry({ sourceUrl: TARGETS[0].sourceUrl }, {
    maxAttempts: 3,
    wait: async ms => waits.push(ms),
    capturePdf: async () => {
      calls++;
      if (calls < 3) {
        const error = new Error('CODAL_REGISTRATION_PDF_HTTP_502_CODAL_DOCUMENT_NETWORK_ERROR');
        error.retryable = true;
        throw error;
      }
      return { bytes: Buffer.from('%PDF-1.7') };
    }
  });
  assert.equal(success.attempts, 3);
  assert.equal(calls, 3);
  assert.deepEqual(waits, [500, 1000]);

  let permanentCalls = 0;
  const permanent = new Error('CODAL_REGISTRATION_PDF_HTTP_502_CODAL_DOCUMENT_UPSTREAM_UNVERIFIED_UPSTREAM_404');
  permanent.retryable = false;
  await assert.rejects(() => capturePdfWithRetry({ sourceUrl: TARGETS[5].sourceUrl }, {
    capturePdf: async () => { permanentCalls++; throw permanent; },
    wait: async () => assert.fail('permanent CODAL 404 must not be retried')
  }), /UPSTREAM_404/);
  assert.equal(permanentCalls, 1);
});

test('unknown CODAL document format persists only bounded signature metadata', async () => {
  const outputDir = fs.mkdtempSync(path.join(os.tmpdir(), 'folad-format-diagnostic-'));
  try {
    let calls = 0;
    const report = await run({
      appName: 'sahamban-codal-relay',
      token: 'test-token-0123456789-abcdefghijklmnop',
      outputDir,
      capturePdf: async ({ sourceUrl }) => {
        calls++;
        if (sourceUrl === TARGETS[0].sourceUrl) {
          const error = new Error('CODAL_REGISTRATION_PDF_HTTP_502_CODAL_DOCUMENT_FORMAT_UNRECOGNIZED');
          error.diagnostic = {
            upstreamContentType: 'application/octet-stream',
            byteCount: 19,
            signatureHex: '255044462d6e6f742d612d706466'
          };
          throw error;
        }
        const bytes = Buffer.from('%PDF-1.7 synthetic ' + calls);
        return {
          bytes, sha256: sha(bytes), reportedSha256Matches: true,
          transport: 'iran', relaySource: 'CODAL_DIRECT',
          upstreamStatus: '200', upstreamUrlMatches: true
        };
      },
      extractText: () => sampleText
    });
    assert.equal(report.status, 'PARTIAL_OR_UNVERIFIED_DOCUMENT_AUDIT');
    assert.deepEqual(report.requests[0].documentDiagnostic, {
      upstreamContentType: 'application/octet-stream',
      byteCount: 19,
      signatureHex: '255044462d6e6f742d612d706466'
    });
    assert.equal(report.requests[0].pdfBytesPersisted, false);
    assert.equal(report.rawPdfPersisted, false);
    assert.equal(report.rawTextPersisted, false);
    const saved = fs.readFileSync(path.join(outputDir, 'capture.json'), 'utf8');
    assert.ok(!saved.includes('مجوز سازمان بورس'));
    assert.ok(!saved.includes('0012345678'));
    assert.ok(!saved.includes('شخص نمونه'));
    assert.ok(!saved.includes('%PDF-1.7'));
  } finally {
    fs.rmSync(outputDir, { recursive: true, force: true });
  }
});

test('all six PDFs are provenance/hash checked and only sanitized manifest is persisted', async () => {
  const x = await scenario();
  assert.equal(x.report.status, 'ALL_SIX_OFFICIAL_DOCUMENTS_CAPTURED_AND_TEXT_EXTRACTED');
  assert.equal(x.calls.length, 6);
  assert.equal(x.report.requests.length, 6);
  assert.deepEqual(x.files, ['capture.json']);
  assert.ok(x.report.requests.every(row => row.status === 'OFFICIAL_DOCUMENT_CAPTURED_TEXT_EXTRACTED'));
  assert.ok(x.report.requests.every(row => row.pdfBytesPersisted === false && row.rawTextPersisted === false && row.transportProvenanceVerified === true));
  assert.equal(x.report.rawPdfPersisted, false);
  assert.equal(x.report.rawDocumentPersisted, false);
  assert.equal(x.report.rawTextPersisted, false);
  assert.equal(x.report.legalEffectiveDatesVerified, false);
  assert.equal(x.report.correctionPrecedenceVerified, false);
  assert.equal(x.report.priceAdjustmentAllowed, false);
  assert.equal(x.report.totalReturnApproved, false);
  const serialized = JSON.stringify(x.saved);
  assert.ok(!serialized.includes('0012345678'));
  assert.ok(!serialized.includes('شخص نمونه'));
  assert.ok(!serialized.includes('تاریخ مجمع'));
  assert.ok(!serialized.includes('%PDF-'));
});

test('all six official attachments accept four PDFs and two JPEG scans without persisting raw bytes', async () => {
  const x = await scenario({ jpegAt: [4, 5] });
  assert.equal(x.report.status, 'ALL_SIX_OFFICIAL_DOCUMENTS_CAPTURED_AND_TEXT_EXTRACTED');
  assert.deepEqual(x.report.requests.map(row => row.documentFormat), [
    'PDF', 'PDF', 'PDF', 'PDF', 'JPEG', 'JPEG'
  ]);
  assert.ok(x.report.requests.every(row =>
    row.status === 'OFFICIAL_DOCUMENT_CAPTURED_TEXT_EXTRACTED' &&
    row.documentBytesPersisted === false &&
    row.transportProvenanceVerified === true
  ));
  assert.equal(x.report.rawDocumentPersisted, false);
  assert.deepEqual(x.files, ['capture.json']);
});

test('a CODAL denial stops later requests and leaves the audit fail-closed', async () => {
  const x = await scenario({ failAt: 1 });
  assert.equal(x.calls.length, 2);
  assert.equal(x.report.status, 'PARTIAL_OR_UNVERIFIED_DOCUMENT_AUDIT');
  assert.equal(x.report.requests[1].errorCode, 'CODAL_DOCUMENT_HTTP_403');
  assert.equal(x.report.legalEffectiveDatesVerified, false);
  assert.equal(x.report.priceAdjustmentAllowed, false);
});

test('scanned or unselectable PDFs are hash-captured but never treated as reviewed', async () => {
  const x = await scenario({ noTextAt: 0 });
  assert.equal(x.report.status, 'PARTIAL_OR_UNVERIFIED_DOCUMENT_AUDIT');
  assert.equal(x.report.requests[0].status, 'DOCUMENT_CAPTURED_TEXT_EXTRACTION_FAILED');
  assert.equal(x.report.requests[0].errorCode, 'PDF_HAS_NO_SELECTABLE_TEXT');
  assert.ok(x.report.requests[0].sha256);
  assert.equal(x.report.requests[0].pdfBytesPersisted, false);
  assert.equal(x.report.rawPdfPersisted, false);
});
