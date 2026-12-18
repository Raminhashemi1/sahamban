'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const search = require('../module-3-codal-event-search-v165.js');

const events = [
  { eventId: 'TSETMC_INSTRUMENT_SHARE_CHANGE:20260330', date: '20260330' },
  { eventId: 'TSETMC_PRICE_ADJUST_LIST:20260803', date: '20260803' }
];

test('minimum-interval gate serializes concurrent CODAL requests', async () => {
  let clock = 0;
  const waits = [];
  const gate = search.createMinimumIntervalGate({
    minimumIntervalMs: 2200,
    now: () => clock,
    sleep: async milliseconds => {
      waits.push(milliseconds);
      clock += milliseconds;
    }
  });
  await Promise.all([gate(), gate(), gate()]);
  assert.deepEqual(waits, [2200, 2200]);
  assert.equal(clock, 4400);
});

test('minimum-interval gate rejects invalid timing dependencies', () => {
  assert.throws(() => search.createMinimumIntervalGate({ minimumIntervalMs: -1 }), {
    message: 'CODAL_REQUEST_INTERVAL_INVALID'
  });
  assert.throws(() => search.createMinimumIntervalGate({ now: 1 }), {
    message: 'CODAL_REQUEST_INTERVAL_INVALID'
  });
});

function filing(tracingNo, title, published = '1405/01/10') {
  return {
    symbol: 'فولاد',
    tracingNo: String(tracingNo),
    title,
    published,
    hasPdf: true,
    hasExcel: false,
    reportUrl: 'https://www.codal.ir/Reports/Decision.aspx?LetterSerial=abc',
    attachmentUrl: 'https://www.codal.ir/Reports/Attachment.aspx?LetterSerial=abc',
    excelUrl: null
  };
}

test('does not attempt CODAL when the TSETMC review packet has no event rows', async () => {
  let calls = 0;
  const result = await search.searchReviewPacketEvents({
    reviewPacket: null,
    searchEventWindows: async () => {
      calls++;
      throw new Error('CODAL_SEARCH_MUST_NOT_RUN');
    }
  });
  assert.deepEqual(result, {
    attempted: false,
    reason: 'TSETMC_EVENT_ROWS_UNAVAILABLE',
    result: null
  });
  assert.equal(calls, 0);
});

test('passes the review packet TSETMC event identities to the CODAL searcher', async () => {
  let received;
  const result = await search.searchReviewPacketEvents({
    reviewPacket: {
      events: [
        { eventId: 'TSETMC_INSTRUMENT_SHARE_CHANGE:20260330', tsetmc: { eventDate: '20260330' } },
        { eventId: 'TSETMC_PRICE_ADJUST_LIST:20260803', tsetmc: { eventDate: '20260803' } }
      ]
    },
    searchEventWindows: async rows => {
      received = rows;
      return { status: 'TEST_SEARCH_RESULT' };
    }
  });
  assert.equal(result.attempted, true);
  assert.equal(result.reason, null);
  assert.deepEqual(received, events);
  assert.deepEqual(result.result, { status: 'TEST_SEARCH_RESULT' });
});

test('builds bounded Jalali date windows around each distinct TSETMC event date', () => {
  const windows = search.buildEventDateWindows(events, { lookbackDays: 180, lookaheadDays: 60 });
  assert.equal(windows.length, 2);
  assert.deepEqual(windows[0], {
    windowId: 'TSETMC_EVENT_WINDOW:20260330',
    eventDate: '20260330',
    eventIds: ['TSETMC_INSTRUMENT_SHARE_CHANGE:20260330'],
    fromGregorian: '20251001',
    toGregorian: '20260529',
    fromDate: '1404/07/09',
    toDate: '1405/03/08',
    lookbackDays: 180,
    lookaheadDays: 60
  });
  assert.equal(windows[1].eventDate, '20260803');
  assert.equal(windows[1].eventIds[0], 'TSETMC_PRICE_ADJUST_LIST:20260803');
});

test('groups same-day events but preserves their distinct event identifiers', () => {
  const windows = search.buildEventDateWindows([
    { eventId: 'price:20220803', date: '20220803' },
    { eventId: 'share:20220803', date: '20220803' }
  ]);
  assert.equal(windows.length, 1);
  assert.deepEqual(windows[0].eventIds, ['price:20220803', 'share:20220803']);
});

test('builds official CODAL search URLs with Jalali FromDate and ToDate filters', () => {
  const url = new URL(search.buildSearchUrl({
    symbol: 'فولاد',
    pageNumber: 2,
    fromDate: '1404/07/09',
    toDate: '1405/03/08'
  }));
  assert.equal(url.origin, 'https://search.codal.ir');
  assert.equal(url.pathname, '/api/search/v2/q');
  assert.equal(url.searchParams.get('Symbol'), 'فولاد');
  assert.equal(url.searchParams.get('PageNumber'), '2');
  assert.equal(url.searchParams.get('FromDate'), '1404/07/09');
  assert.equal(url.searchParams.get('ToDate'), '1405/03/08');
  assert.equal(url.searchParams.get('LetterType'), '-1');
});

test('searches each event window, paginates within the cap and deduplicates candidate metadata', async () => {
  const calls = [];
  const result = await search.searchEventWindows({
    symbol: 'فولاد',
    events,
    maxPagesPerWindow: 2,
    fetchPage: async args => {
      calls.push(args);
      if (args.eventDate === '20260330' && args.pageNumber === 1) {
        return { pageNumber: 1, total: 3, returned: 2, rejected: 0, accepted: [
          filing('1001', 'آگهی ثبت افزایش سرمایه'),
          filing('1002', 'تصمیمات مجمع عمومی عادی سالیانه')
        ] };
      }
      if (args.eventDate === '20260330' && args.pageNumber === 2) {
        return { pageNumber: 2, total: 3, returned: 1, rejected: 0, accepted: [
          filing('1003', 'پرداخت سود نقدی')
        ] };
      }
      if (args.eventDate === '20260803') {
        return { pageNumber: 1, total: 1, returned: 1, rejected: 0, accepted: [
          filing('1003', 'پرداخت سود نقدی')
        ] };
      }
      throw new Error('UNEXPECTED_TEST_PAGE');
    }
  });
  assert.equal(result.status, 'DIRECT_CODAL_EVENT_WINDOWS_COMPLETE');
  assert.equal(result.complete, true);
  assert.equal(result.directCodal, true);
  assert.equal(result.eventWindowCount, 2);
  assert.equal(result.eventCandidates.length, 3);
  assert.equal(calls.length, 3);
  const shared = result.eventCandidates.find(item => item.tracingNo === '1003');
  assert.deepEqual(shared.candidateEventIds, [
    'TSETMC_INSTRUMENT_SHARE_CHANGE:20260330',
    'TSETMC_PRICE_ADJUST_LIST:20260803'
  ]);
  assert.equal(shared.candidateAssociationStatus, 'DATE_WINDOW_ONLY_UNVERIFIED');
});

test('page caps and rejected rows keep a window explicitly incomplete', async () => {
  const result = await search.searchEventWindows({
    symbol: 'فولاد',
    events: [events[0]],
    maxPagesPerWindow: 1,
    fetchPage: async () => ({
      pageNumber: 1, total: 41, returned: 20, rejected: 1,
      accepted: [filing('1001', 'افزایش سرمایه')]
    })
  });
  assert.equal(result.status, 'DIRECT_CODAL_EVENT_WINDOWS_PARTIAL');
  assert.equal(result.complete, false);
  assert.equal(result.eventWindows[0].pageCount, 3);
  assert.equal(result.eventWindows[0].pagesFetched, 1);
  assert.equal(result.eventWindows[0].complete, false);
  assert.equal(result.eventWindows[0].rejected, 1);
});

test('an upstream failure is preserved while every independent event window is attempted', async () => {
  const calls = [];
  const result = await search.searchEventWindows({
    symbol: 'فولاد',
    events,
    fetchPage: async args => {
      calls.push(args);
      if (args.eventDate === events[0].date) {
        throw Object.assign(new Error('EAI_AGAIN'), { code: 'EAI_AGAIN', networkCategory: 'DNS', networkDiagnostic: { networkCategory: 'DNS', errorName: 'TypeError', causeCode: 'EAI_AGAIN' } });
      }
      return {
        pageNumber: 1, total: 1, returned: 1, rejected: 0,
        accepted: [filing('2002', 'آگهی ثبت افزایش سرمایه')]
      };
    }
  });
  assert.equal(result.status, 'DIRECT_CODAL_EVENT_WINDOWS_PARTIAL');
  assert.equal(result.complete, false);
  assert.equal(result.directCodal, true);
  assert.equal(result.eventWindowCount, 2);
  assert.equal(result.attemptedWindowCount, 2);
  assert.equal(result.notAttemptedWindowCount, 0);
  assert.equal(result.failedWindowCount, 1);
  assert.equal(calls.length, 2);
  assert.deepEqual(calls.map(call => call.eventDate), events.map(event => event.date));
  assert.equal(result.eventWindows[0].status, 'WINDOW_FETCH_FAILED');
  assert.equal(result.eventWindows[0].error, 'EAI_AGAIN');
  assert.equal(result.eventWindows[1].status, 'DIRECT_CODAL_WINDOW_COMPLETE');
  assert.equal(result.eventWindows[1].complete, true);
  assert.equal(result.eventCandidateCount, 1);
  assert.equal(result.eventWindows[0].networkCategory, 'DNS');
  assert.deepEqual(result.eventWindows[0].networkDiagnostic, { networkCategory: 'DNS', errorName: 'TypeError', causeCode: 'EAI_AGAIN' });
  assert.equal(result.networkDiagnostics.length, 1);
  assert.equal(result.networkDiagnostics[0].eventDate, events[0].date);
  assert.deepEqual(result.networkCategories, ['DNS']);
  assert.equal(result.firstFailure, 'EAI_AGAIN');
});

test('a pagination failure marks only its own event window incomplete and does not stop later windows', async () => {
  const calls = [];
  const result = await search.searchEventWindows({
    symbol: 'فولاد',
    events,
    maxPagesPerWindow: 2,
    fetchPage: async args => {
      calls.push(args);
      if (args.eventDate === events[0].date && args.pageNumber === 1) {
        return {
          pageNumber: 1, total: 2, returned: 1, rejected: 0,
          accepted: [filing('3001', 'آگهی ثبت افزایش سرمایه')]
        };
      }
      if (args.eventDate === events[0].date && args.pageNumber === 2) {
        throw Object.assign(new Error('UND_ERR_CONNECT_TIMEOUT'), { code: 'UND_ERR_CONNECT_TIMEOUT', networkCategory: 'CONNECT_TIMEOUT', networkDiagnostic: { networkCategory: 'CONNECT_TIMEOUT', errorName: 'TypeError', causeCode: 'UND_ERR_CONNECT_TIMEOUT' } });
      }
      return {
        pageNumber: 1, total: 1, returned: 1, rejected: 0,
        accepted: [filing('3002', 'پرداخت سود نقدی')]
      };
    }
  });
  assert.equal(result.status, 'DIRECT_CODAL_EVENT_WINDOWS_PARTIAL');
  assert.equal(result.complete, false);
  assert.equal(result.attemptedWindowCount, 2);
  assert.equal(result.notAttemptedWindowCount, 0);
  assert.equal(result.failedWindowCount, 1);
  assert.deepEqual(calls.map(call => [call.eventDate, call.pageNumber]), [
    [events[0].date, 1], [events[0].date, 2], [events[1].date, 1]
  ]);
  assert.equal(result.eventWindows[0].status, 'DIRECT_CODAL_WINDOW_PARTIAL');
  assert.equal(result.eventWindows[0].error, 'UND_ERR_CONNECT_TIMEOUT');
  assert.equal(result.eventWindows[0].networkCategory, 'CONNECT_TIMEOUT');
  assert.deepEqual(result.eventWindows[0].networkDiagnostic, { networkCategory: 'CONNECT_TIMEOUT', errorName: 'TypeError', causeCode: 'UND_ERR_CONNECT_TIMEOUT' });
  assert.deepEqual(result.networkCategories, ['CONNECT_TIMEOUT']);
  assert.equal(result.eventWindows[0].pagesFetched, 1);
  assert.equal(result.eventWindows[1].status, 'DIRECT_CODAL_WINDOW_COMPLETE');
  assert.equal(result.eventCandidateCount, 2);
});

test('document selection gives each event window one candidate before filling remaining slots', () => {
  const a = filing('1001', 'گزارش فعالیت ماهانه');
  const b = filing('1002', 'آگهی ثبت افزایش سرمایه');
  const c = filing('1003', 'تصمیمات مجمع عمومی');
  const result = search.selectCandidatesForDocumentFetch({
    eventCandidates: [a, b, c],
    eventWindows: [
      { candidateTracingNos: ['1001', '1002'] },
      { candidateTracingNos: ['1003'] }
    ]
  }, 2);
  assert.deepEqual(result.map(item => item.tracingNo), ['1002', '1003']);
});

test('rejects invalid event dates, duplicate event IDs and reversed search dates', () => {
  assert.throws(() => search.buildEventDateWindows([{ eventId: 'bad', date: '20260230' }]), {
    message: 'CODAL_EVENT_DATE_INVALID'
  });
  assert.throws(() => search.buildEventDateWindows([
    { eventId: 'same', date: '20260330' },
    { eventId: 'same', date: '20260803' }
  ]), { message: 'CODAL_EVENT_ID_INVALID' });
  assert.throws(() => search.buildSearchUrl({
    symbol: 'فولاد', pageNumber: 1, fromDate: '1405/03/08', toDate: '1404/07/09'
  }), { message: 'CODAL_SEARCH_DATE_RANGE_INVALID' });
});


test('reports per-window progress without allowing callback errors to change search results', async () => {
  const progress = [];
  const result = await search.searchEventWindows({
    symbol: 'فولاد',
    events,
    fetchPage: async () => ({ pageNumber: 1, total: 0, returned: 0, rejected: 0, accepted: [] }),
    onProgress: item => {
      progress.push(item);
      if (item.phase === 'started') throw new Error('UI_CALLBACK_ONLY');
    }
  });
  assert.equal(result.complete, true);
  assert.equal(progress.filter(item => item.phase === 'started').length, 2);
  assert.equal(progress.filter(item => item.phase === 'completed').length, 2);
  assert.ok(progress.every(item => item.eventWindowCount === 2));
});


test('TSETMC mirror event-window discovery returns clearly unverified candidates for separate price and share events', async () => {
  const calls = [];
  const events = [
    { eventId: 'TSETMC_PRICE_ADJUST_LIST:20220803', date: '20220803', source: 'TSETMC_PRICE_ADJUST_LIST' },
    { eventId: 'TSETMC_INSTRUMENT_SHARE_CHANGE:20220809', date: '20220809', source: 'TSETMC_INSTRUMENT_SHARE_CHANGE' }
  ];
  const fetchImpl = async input => {
    const url = new URL(input);
    calls.push(url);
    let body;
    if (url.pathname.includes('/Instrument/GetInstrumentSearch/')) {
      body = { instrumentSearch: [{ insCode: '12345678901234567', lVal18AFC: 'فولاد', lVal30: 'فولاد مبارکه' }] };
    } else if (url.pathname.includes('/Codal/GetPreparedDataByInsCode/')) {
      body = { preparedData: [
        { tracingNo: '921899', symbol: 'فولاد', title: 'تصمیمات مجمع عمومی فوق العاده', publishDateTime_Gregorian: '2022-08-02T23:06:36', hasPDFReport: 1 },
        { tracingNo: '921904', symbol: 'فولاد', title: 'تصمیمات مجمع عمومی عادی سالیانه', publishDateTime_Gregorian: '2022-08-02T23:06:36', hasPDFReport: 1 },
        { tracingNo: '922050', symbol: 'فولاد', title: 'تصمیمات مجمع عمومی عادی سالیانه', publishDateTime_Gregorian: '2022-08-03T16:09:21', hasPDFReport: 1 },
        { tracingNo: '999999', symbol: 'فولادخوزستان', title: 'تصمیمات مجمع عمومی فوق العاده', publishDateTime_Gregorian: '2022-08-02T12:00:00', hasPDFReport: 1 },
        { tracingNo: '888888', symbol: 'فولاد', title: 'گزارش فعالیت ماهانه', publishDateTime_Gregorian: '2022-08-03T12:00:00', hasPDFReport: 1 }
      ] };
    } else throw new Error('UNEXPECTED_MIRROR_PATH');
    return new Response(JSON.stringify(body), { status: 200, headers: { 'content-type': 'application/json' } });
  };
  const result = await search.searchMirrorEventWindows({
    symbol: 'فولاد', events, fetchImpl, minimumIntervalMs: 1
  });
  assert.equal(result.status, 'TSETMC_MIRROR_EVENT_WINDOWS_COMPLETE');
  assert.equal(result.source, 'TSETMC_CODAL_MIRROR');
  assert.equal(result.directCodal, false);
  assert.equal(result.originVerified, false);
  assert.equal(result.originalReportVerified, false);
  assert.equal(result.legalEventVerified, false);
  assert.equal(result.attestationIssued, false);
  assert.equal(result.preparedDataRows, 5);
  assert.equal(result.exactIssuerRows, 4);
  assert.equal(result.eventWindowCount, 2);
  assert.equal(result.eventWindows[0].candidateTracingNos[0], '922050');
  assert.equal(result.eventWindows[1].candidateTracingNos[0], '921899');
  assert.deepEqual(result.eventCandidates.map(item => item.tracingNo).sort(), ['921899', '921904', '922050']);
  assert.equal(result.eventCandidates[0].tracingNo, '922050');
  assert.equal(result.eventCandidates[0].candidateDistanceDays, 0);
  assert.deepEqual(result.eventCandidates.find(item => item.tracingNo === '921904').candidateEventIds,
    ['TSETMC_PRICE_ADJUST_LIST:20220803']);
  assert.deepEqual(result.eventCandidates.find(item => item.tracingNo === '921899').candidateEventIds,
    ['TSETMC_INSTRUMENT_SHARE_CHANGE:20220809']);
  assert.ok(result.eventCandidates.every(item => item.metadataSource === 'TSETMC_CODAL_MIRROR'));
  assert.ok(result.eventCandidates.every(item => item.candidateAssociationStatus === 'TEMPORAL_AND_TITLE_CANDIDATE_ONLY'));
  assert.ok(result.eventCandidates.every(item => item.originalUrl === null && item.excelUrl === null));
  assert.equal(calls.length, 2);
  assert.ok(calls[0].pathname.includes('/Instrument/GetInstrumentSearch/'));
  assert.ok(calls[1].pathname.includes('/Codal/GetPreparedDataByInsCode/2000/12345678901234567'));
});

test('TSETMC mirror event search rejects ambiguous instruments and restricted responses without host fallback', async () => {
  let calls = 0;
  await assert.rejects(() => search.searchMirrorEventWindows({
    symbol: 'فولاد', events, minimumIntervalMs: 1,
    fetchImpl: async () => {
      calls++;
      return new Response(JSON.stringify({ instrumentSearch: [
        { insCode: '12345678901234567', lVal18AFC: 'فولاد' },
        { insCode: '22345678901234567', lVal18AFC: 'فولاد' }
      ] }), { status: 200, headers: { 'content-type': 'application/json' } });
    }
  }), /TSETMC_MIRROR_INSTRUMENT_AMBIGUOUS/);
  assert.equal(calls, 1);
  calls = 0;
  await assert.rejects(() => search.searchMirrorEventWindows({
    symbol: 'فولاد', events, minimumIntervalMs: 1,
    fetchImpl: async () => {
      calls++;
      return new Response('{}', { status: 403, headers: { 'content-type': 'application/json' } });
    }
  }), /TSETMC_MIRROR_ACCESS_RESTRICTED/);
  assert.equal(calls, 1);
});

test('selected CODAL candidate transport can cover all event windows without downloading every date-window candidate', () => {
  const candidates = [
    { tracingNo: '1001', title: 'تصمیمات مجمع عمومی عادی' },
    { tracingNo: '1002', title: 'تصمیمات مجمع عمومی فوق العاده' },
    { tracingNo: '1003', title: 'تصمیمات مجمع عمومی عادی' },
    { tracingNo: '1004', title: 'تصمیمات مجمع عمومی فوق العاده' },
    { tracingNo: '1005', title: 'تصمیمات مجمع عمومی عادی' }
  ];
  const searchResult = {
    complete: true,
    directCodal: true,
    originVerified: true,
    fallbackUsed: false,
    eventCandidates: candidates,
    eventWindows: [
      { windowId: 'w1', eventDate: '20200104', eventIds: ['e1'], status: 'DIRECT_CODAL_WINDOW_COMPLETE',
        complete: true, candidateTracingNos: ['1001', '1002'] },
      { windowId: 'w2', eventDate: '20210104', eventIds: ['e2'], status: 'DIRECT_CODAL_WINDOW_COMPLETE',
        complete: true, candidateTracingNos: ['1003'] },
      { windowId: 'w3', eventDate: '20220104', eventIds: ['e3'], status: 'DIRECT_CODAL_WINDOW_COMPLETE',
        complete: true, candidateTracingNos: ['1004', '1005'] }
    ]
  };
  const selected = [candidates[0], candidates[2], candidates[3]];
  const results = selected.map(item => ({ tracingNo: item.tracingNo, originVerified: true }));
  const coverage = search.assessSelectedCandidateDocumentCoverage(searchResult, selected, results);

  assert.equal(coverage.status, 'SELECTED_CODAL_CANDIDATE_TRANSPORT_COMPLETE');
  assert.equal(coverage.candidatePoolCount, 5);
  assert.equal(coverage.selectedCandidateCount, 3);
  assert.equal(coverage.verifiedSelectedDocumentCount, 3);
  assert.equal(coverage.candidateSelectionTruncated, true);
  assert.equal(coverage.allCandidatePoolDocumentsFetched, false);
  assert.equal(coverage.eventWindowCount, 3);
  assert.equal(coverage.coveredEventWindowCount, 3);
  assert.equal(coverage.eventWindowCoverageComplete, true);
  assert.equal(coverage.selectedCandidateTransportComplete, true);
  assert.equal(coverage.legalEventMappingComplete, false);
});

test('selected CODAL candidate transport remains incomplete for failed documents, uncovered windows, or unverified search', () => {
  const candidates = [
    { tracingNo: '2001', title: 'تصمیمات مجمع عمومی عادی' },
    { tracingNo: '2002', title: 'تصمیمات مجمع عمومی فوق العاده' }
  ];
  const base = {
    complete: true, directCodal: true, originVerified: true, fallbackUsed: false,
    eventCandidates: candidates,
    eventWindows: [
      { windowId: 'w1', eventDate: '20200104', eventIds: ['e1'], status: 'DIRECT_CODAL_WINDOW_COMPLETE',
        complete: true, candidateTracingNos: ['2001'] },
      { windowId: 'w2', eventDate: '20210104', eventIds: ['e2'], status: 'DIRECT_CODAL_WINDOW_COMPLETE',
        complete: true, candidateTracingNos: ['2002'] }
    ]
  };
  const selected = candidates;
  const failedDocument = search.assessSelectedCandidateDocumentCoverage(base, selected, [
    { tracingNo: '2001', originVerified: true },
    { tracingNo: '2002', originVerified: false }
  ]);
  assert.equal(failedDocument.selectedCandidateTransportComplete, false);
  assert.equal(failedDocument.coveredEventWindowCount, 1);

  const uncovered = structuredClone(base);
  uncovered.eventWindows[1].candidateTracingNos = [];
  const uncoveredResult = search.assessSelectedCandidateDocumentCoverage(uncovered, selected, [
    { tracingNo: '2001', originVerified: true },
    { tracingNo: '2002', originVerified: true }
  ]);
  assert.equal(uncoveredResult.selectedCandidateTransportComplete, false);
  assert.equal(uncoveredResult.eventWindowCoverageComplete, false);
  assert.equal(uncoveredResult.windows[1].status, 'NO_CANDIDATE_FOR_WINDOW');

  const mirrorSearch = { ...base, directCodal: false, originVerified: false };
  const unverified = search.assessSelectedCandidateDocumentCoverage(mirrorSearch, selected, [
    { tracingNo: '2001', originVerified: true },
    { tracingNo: '2002', originVerified: true }
  ]);
  assert.equal(unverified.selectedCandidateTransportComplete, false);
});

test('selected CODAL candidate transport rejects duplicate or out-of-pool document results', () => {
  const candidate = { tracingNo: '3001', title: 'تصمیمات مجمع عمومی عادی' };
  const searchResult = {
    complete: true, directCodal: true, originVerified: true, fallbackUsed: false,
    eventCandidates: [candidate],
    eventWindows: [{ windowId: 'w1', eventDate: '20200104', eventIds: ['e1'],
      status: 'DIRECT_CODAL_WINDOW_COMPLETE', complete: true, candidateTracingNos: ['3001'] }]
  };
  assert.throws(() => search.assessSelectedCandidateDocumentCoverage(searchResult, [candidate], [
    { tracingNo: '3001', originVerified: true }, { tracingNo: '3001', originVerified: true }
  ]), { message: 'CODAL_DOCUMENT_RESULT_SELECTION_MISMATCH' });
  assert.throws(() => search.assessSelectedCandidateDocumentCoverage(searchResult, [candidate], [
    { tracingNo: '3999', originVerified: true }
  ]), { message: 'CODAL_DOCUMENT_RESULT_SELECTION_MISMATCH' });
});
