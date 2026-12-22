'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const {
  INSTRUMENT, CANDIDATES, EVENT_DATES, MAX_WINDOW_CANDIDATES, API_HOSTS, MAX_FILE_BYTES,
  safePath, normalizePreparedRow, normalizeAttachments, request,
  shiftDate, dateKeyFromPublished, discoverEventWindowCandidates
} = require('./codal-tsetmc-mirror-candidate-probe-v1.cjs');

const jsonResponse = (body, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { 'content-type': 'application/json', 'content-length': String(Buffer.byteLength(JSON.stringify(body))) }
});
const pdfBytes = Buffer.from('%PDF-1.7\nmirror fixture');

test('fixed instrument and candidate tracing numbers cover all fourteen event periods', () => {
  assert.equal(INSTRUMENT.insCode, '46348559193224090');
  assert.equal(CANDIDATES.length, 32);
  assert.ok(CANDIDATES.some(x => x.tracingNo === '921899'));
  assert.ok(CANDIDATES.some(x => x.tracingNo === '921904'));
  assert.ok(CANDIDATES.some(x => x.tracingNo === '922050'));
  assert.ok(CANDIDATES.some(x => x.tracingNo === '944069'));
  assert.ok(CANDIDATES.some(x => x.tracingNo === '948692' && x.expectedLetterType === 'CAPITAL_INCREASE_REGISTRATION'));
  assert.ok(CANDIDATES.some(x => x.tracingNo === '1004878'));
  assert.ok(CANDIDATES.some(x => x.tracingNo === '1319725'));
  assert.deepEqual(API_HOSTS, ['https://cdn.tsetmc.com', 'https://cdn10.tsetmc.com']);
});

test('only allowlisted TSETMC Codal mirror paths are accepted', () => {
  assert.equal(safePath('/api/Codal/GetPreparedDataByInsCode/2000/46348559193224090'),
    '/api/Codal/GetPreparedDataByInsCode/2000/46348559193224090');
  assert.throws(() => safePath('/api/Instrument/GetInstrumentInfo/1'), /PATH_REJECTED/);
  assert.throws(() => safePath('//attacker.example/file'), /PATH_REJECTED/);
  assert.throws(() => safePath('/api/Codal/GetAttachmentContentFileByTracingNoAndRowOrder/921899/1?x=1'), /PATH_REJECTED/);
});

test('prepared data rows are normalized without promoting mirror data to official evidence', () => {
  const row = normalizePreparedRow({
    tracingNo: 921899, symbol: 'فولاد', title: 'تصمیمات مجمع',
    publishDateTime_Gregorian: '2022-08-02T10:00:00Z', hasPDFReport: 1
  });
  assert.equal(row.tracingNo, '921899');
  assert.equal(row.symbol, 'فولاد');
  assert.equal(row.hasPdf, true);
  assert.equal(normalizePreparedRow({ tracingNo: 'not-numeric' }), null);
});

test('attachment metadata accepts only safe row orders and PDF/XLS extensions', () => {
  const rows = normalizeAttachments({ fileAttachment: [
    { rowOrder: 0, fileName: 'minutes.pdf', fileExtension: 'pdf' },
    { rowOrder: 1, fileName: 'data.xlsx', fileExtension: 'xlsx' },
    { rowOrder: -1, fileName: 'bad.pdf', fileExtension: 'pdf' },
    { rowOrder: 2, fileName: 'script.exe', fileExtension: 'exe' }
  ] }, '921899');
  assert.equal(rows.length, 1);
  assert.equal(rows[0].tracingNo, '921899');
  assert.equal(rows[0].extension, 'pdf');
  assert.throws(() => normalizeAttachments({ fileAttachment: 'bad' }, '921899'), /SCHEMA_INVALID/);
});

test('request fetches only allowlisted HTTPS mirror and records JSON payload', async () => {
  let seen;
  const result = await request('/api/Codal/GetFileAttachmentByTracingNo/921899', {
    fetchImpl: async (url, options) => {
      seen = { url, options };
      return jsonResponse({ fileAttachment: [] });
    }
  });
  assert.equal(result.status, 'JSON_CAPTURED');
  assert.equal(new URL(seen.url).origin, API_HOSTS[0]);
  assert.equal(seen.options.method, 'GET');
  assert.equal(seen.options.redirect, 'error');
  assert.equal(seen.options.headers['user-agent'], 'Mozilla/5.0');
});

test('primary network failure uses only one fixed secondary CDN host', async () => {
  const seen = [];
  const result = await request('/api/Codal/GetFileAttachmentByTracingNo/922050', {
    fetchImpl: async url => {
      seen.push(url);
      if (seen.length === 1) throw Object.assign(new Error('timeout'), { cause: { code: 'UND_ERR_CONNECT_TIMEOUT' } });
      return jsonResponse({ fileAttachment: [] });
    }
  });
  assert.equal(result.status, 'JSON_CAPTURED');
  assert.deepEqual(seen.map(x => new URL(x).origin), [...API_HOSTS]);
});

test('403 and 429 are terminal and never fail over or bypass access controls', async () => {
  for (const status of [403, 429]) {
    let calls = 0;
    const result = await request('/api/Codal/GetFileAttachmentByTracingNo/921899', {
      fetchImpl: async () => { calls += 1; return new Response('blocked', { status }); }
    });
    assert.equal(result.status, 'ACCESS_RESTRICTED');
    assert.equal(result.httpStatus, status);
    assert.equal(calls, 1);
  }
});

test('invalid JSON content type is rejected', async () => {
  const result = await request('/api/Codal/GetFileAttachmentByTracingNo/921899', {
    fetchImpl: async () => new Response('<html>blocked</html>', {
      status: 200, headers: { 'content-type': 'text/html' }
    })
  });
  assert.equal(result.status, 'UNVERIFIED_CONTENT_TYPE');
  assert.equal(result.body, undefined);
});

test('PDF is captured only when MIME and magic bytes both match', async () => {
  const result = await request('/api/Codal/GetAttachmentContentFileByTracingNoAndRowOrder/921899/0', {
    kind: 'pdf',
    fetchImpl: async () => new Response(pdfBytes, {
      status: 200, headers: { 'content-type': 'application/pdf' }
    })
  });
  assert.equal(result.status, 'MIRROR_PDF_BYTES_CAPTURED');
  assert.equal(result.bytes.subarray(0, 5).toString(), '%PDF-');
  assert.equal(crypto.createHash('sha256').update(result.bytes).digest('hex').length, 64);
});

test('HTML or incorrect MIME is never saved as a PDF', async () => {
  const result = await request('/api/Codal/GetAttachmentContentFileByTracingNoAndRowOrder/921899/0', {
    kind: 'pdf',
    fetchImpl: async () => new Response('<html>challenge</html>', {
      status: 200, headers: { 'content-type': 'text/html' }
    })
  });
  assert.equal(result.status, 'UNVERIFIED_CONTENT_TYPE');
  assert.equal(result.bytes, undefined);
});

test('oversized response is rejected before file bytes can be retained', async () => {
  const result = await request('/api/Codal/GetAttachmentContentFileByTracingNoAndRowOrder/921899/0', {
    kind: 'pdf',
    fetchImpl: async () => new Response(new Uint8Array(0), {
      status: 200, headers: { 'content-type': 'application/pdf', 'content-length': String(MAX_FILE_BYTES + 1) }
    })
  });
  assert.equal(result.status, 'RESPONSE_SIZE_LIMIT');
  assert.equal(result.bytes, undefined);
});

test('event windows use the required 180-day lookback and 60-day lookahead', () => {
  assert.equal(shiftDate('20220803', -180), '20220204');
  assert.equal(shiftDate('20220803', 60), '20221002');
  assert.equal(EVENT_DATES.length, 14);
  assert.throws(() => shiftDate('20220230', 0), /DATE_INVALID/);
});

test('published Gregorian dates are parsed strictly', () => {
  assert.equal(dateKeyFromPublished('2022-08-03T16:09:21'), '20220803');
  assert.equal(dateKeyFromPublished('20220803'), '20220803');
  assert.equal(dateKeyFromPublished('not-a-date'), null);
  assert.equal(dateKeyFromPublished('20220230'), null);
});

test('event-window discovery links the two mirror documents to distinct event types without claiming legal verification', () => {
  const rows = [
    { tracingNo: '921899', symbol: 'فولاد', title: 'تصمیمات مجمع عمومی فوق العاده', publishDateTimeGregorian: '2022-08-02T23:06:36', hasPdf: true },
    { tracingNo: '922050', symbol: 'فولاد', title: 'تصمیمات مجمع عمومی عادی سالیانه', publishDateTimeGregorian: '2022-08-03T16:09:21', hasPdf: true },
    { tracingNo: '123456', symbol: 'فولاد', title: 'گزارش فعالیت ماهانه', publishDateTimeGregorian: '2022-08-03T12:00:00', hasPdf: true },
    { tracingNo: '654321', symbol: 'فولادخوزستان', title: 'تصمیمات مجمع عمومی فوق العاده', publishDateTimeGregorian: '2022-08-02T12:00:00', hasPdf: true }
  ];
  const result = discoverEventWindowCandidates(rows, {
    events: [{ date: '20220803', type: 'PRICE_ADJUSTMENT' }, { date: '20220809', type: 'SHARE_CHANGE' }]
  });
  assert.equal(result.eventWindowCount, 2);
  assert.equal(result.windows[0].candidates[0].tracingNo, '922050');
  assert.equal(result.windows[1].candidates[0].tracingNo, '921899');
  assert.deepEqual(result.uniqueCandidateTracingNos, ['921899', '922050']);
  assert.equal(result.officialCodalOriginVerified, false);
  assert.equal(result.legalEventVerified, false);
  assert.equal(result.windows[0].candidates[0].evidenceStatus, 'TEMPORAL_AND_TITLE_CANDIDATE_ONLY');
});

test('event-window discovery rejects wrong issuer, irrelevant titles and invalid input', () => {
  const rows = [
    { tracingNo: '1', symbol: 'فولادخوزستان', title: 'تصمیمات مجمع عمومی عادی سالیانه', publishDateTimeGregorian: '2022-08-03' },
    { tracingNo: '2', symbol: 'فولاد', title: 'گزارش فعالیت ماهانه', publishDateTimeGregorian: '2022-08-03' },
    { tracingNo: '3', symbol: 'فولاد', title: 'تصمیمات مجمع عمومی عادی سالیانه', publishDateTimeGregorian: '2024-01-01' }
  ];
  const result = discoverEventWindowCandidates(rows, { events: [{ date: '20220803', type: 'PRICE_ADJUSTMENT' }] });
  assert.equal(result.issuerFilteredRows, 2);
  assert.equal(result.windows[0].candidateCount, 0);
  assert.throws(() => discoverEventWindowCandidates(rows, { events: [{ date: '20220803', type: 'UNKNOWN' }] }), /TYPE_INVALID/);
});
