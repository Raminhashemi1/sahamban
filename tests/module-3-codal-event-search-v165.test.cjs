'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const search = require('../module-3-codal-event-search-v165.js');
const foladMirrorEvidence = require('./fixtures/module-3-folad-mirror-evidence-reconciliation-v1.json');

const foladTsetmcEvents = [
  ...foladMirrorEvidence.tsetmc.capitalEvents.map(item => ({
    eventId: 'TSETMC_INSTRUMENT_SHARE_CHANGE:' + item.date,
    date: item.date
  })),
  ...foladMirrorEvidence.tsetmc.dividendEvents.map(item => ({
    eventId: 'TSETMC_PRICE_ADJUST_LIST:' + item.date,
    date: item.date
  }))
].sort((a, b) => a.date.localeCompare(b.date));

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

test('wires all fourteen Folad TSETMC event dates into independent Jalali CODAL search windows', async () => {
  assert.equal(foladTsetmcEvents.length, 14);
  const reviewPacket = {
    events: foladTsetmcEvents.map(event => ({
      eventId: event.eventId,
      tsetmc: { eventDate: event.date }
    }))
  };
  const calls = [];
  const outcome = await search.searchReviewPacketEvents({
    reviewPacket,
    searchEventWindows: rows => search.searchEventWindows({
      symbol: 'فولاد',
      events: rows,
      lookbackDays: 180,
      lookaheadDays: 60,
      maxPagesPerWindow: 3,
      fetchPage: async args => {
        calls.push(args);
        const url = new URL(search.buildSearchUrl({
          symbol: args.symbol,
          pageNumber: args.pageNumber,
          fromDate: args.fromDate,
          toDate: args.toDate
        }));
        assert.equal(url.searchParams.get('FromDate'), args.fromDate);
        assert.equal(url.searchParams.get('ToDate'), args.toDate);
        assert.equal(url.searchParams.get('PageNumber'), String(args.pageNumber));
        return { pageNumber: args.pageNumber, total: 0, returned: 0, rejected: 0, accepted: [] };
      }
    })
  });

  assert.equal(outcome.attempted, true);
  assert.equal(outcome.result.eventWindowCount, 14);
  assert.equal(outcome.result.attemptedWindowCount, 14);
  assert.equal(outcome.result.complete, true);
  assert.deepEqual(outcome.result.windowCounts, {
    successful: 14, incomplete: 0, failed: 0, partial: 0, notAttempted: 0
  });
  assert.equal(outcome.result.successfulWindowCount, 14);
  assert.equal(outcome.result.incompleteWindowCount, 0);
  assert.equal(outcome.result.failedWindowCount, 0);
  assert.equal(outcome.result.partialWindowCount, 0);
  assert.equal(calls.length, 14);

  const expectedWindows = search.buildEventDateWindows(foladTsetmcEvents, {
    lookbackDays: 180,
    lookaheadDays: 60
  });
  assert.deepEqual(calls.map(call => call.eventDate), expectedWindows.map(window => window.eventDate));
  assert.deepEqual(
    calls.map(call => [call.fromDate, call.toDate]),
    expectedWindows.map(window => [window.fromDate, window.toDate])
  );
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
  assert.equal(result.successfulWindowCount, 1);
  assert.equal(result.incompleteWindowCount, 0);
  assert.deepEqual(result.windowCounts, {
    successful: 1, incomplete: 0, failed: 1, partial: 0, notAttempted: 0
  });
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
  assert.equal(result.failedWindowCount, 0);
  assert.equal(result.successfulWindowCount, 1);
  assert.equal(result.incompleteWindowCount, 1);
  assert.equal(result.partialWindowCount, 1);
  assert.deepEqual(result.windowCounts, {
    successful: 1, incomplete: 1, failed: 0, partial: 1, notAttempted: 0
  });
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
  assert.equal(result.successfulWindowCount, 2);
  assert.deepEqual(result.windowCounts, {
    successful: 2, incomplete: 0, failed: 0, partial: 0, notAttempted: 0
  });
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
