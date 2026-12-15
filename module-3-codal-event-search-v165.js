'use strict';

(function(root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.SahambanCodalEventSearchV165 = api;
})(typeof globalThis !== 'undefined' ? globalThis : null, function() {
  const API_URL = 'https://search.codal.ir/api/search/v2/q';
  const EVENT_TITLE = /افزایش\s*سرمایه|سود\s*(?:نقدی|تقسیمی)|تقسیم\s*سود|مجمع/i;
  const MAX_EVENTS = 100;
  const MAX_PAGES_PER_WINDOW = 10;

  function createMinimumIntervalGate({
    minimumIntervalMs = 2200,
    now = Date.now,
    sleep = milliseconds => new Promise(resolve => setTimeout(resolve, milliseconds))
  } = {}) {
    if (!Number.isSafeInteger(minimumIntervalMs) || minimumIntervalMs < 0 ||
        typeof now !== 'function' || typeof sleep !== 'function') {
      throw new Error('CODAL_REQUEST_INTERVAL_INVALID');
    }
    let nextAvailableAt = 0;
    let queue = Promise.resolve();
    return function waitForSlot() {
      const scheduled = queue.then(async () => {
        const delay = Math.max(0, nextAvailableAt - now());
        if (delay > 0) await sleep(delay);
        nextAvailableAt = now() + minimumIntervalMs;
      });
      queue = scheduled.catch(() => {});
      return scheduled;
    };
  }

  function parseGregorianDate(value) {
    const raw = String(value ?? '').trim();
    if (!/^\d{8}$/.test(raw)) throw new Error('CODAL_EVENT_DATE_INVALID');
    const year = Number(raw.slice(0, 4));
    const month = Number(raw.slice(4, 6));
    const day = Number(raw.slice(6, 8));
    const date = new Date(Date.UTC(year, month - 1, day, 12));
    if (date.getUTCFullYear() !== year || date.getUTCMonth() + 1 !== month ||
        date.getUTCDate() !== day) throw new Error('CODAL_EVENT_DATE_INVALID');
    return date;
  }

  function dateKey(date) {
    return String(date.getUTCFullYear()).padStart(4, '0') +
      String(date.getUTCMonth() + 1).padStart(2, '0') +
      String(date.getUTCDate()).padStart(2, '0');
  }

  function shiftGregorianDate(value, offsetDays) {
    const date = parseGregorianDate(value);
    date.setUTCDate(date.getUTCDate() + offsetDays);
    return dateKey(date);
  }

  function jalaliDate(value) {
    const date = parseGregorianDate(value);
    const parts = Object.fromEntries(new Intl.DateTimeFormat(
      'en-u-ca-persian-nu-latn',
      { year: 'numeric', month: '2-digit', day: '2-digit', timeZone: 'UTC' }
    ).formatToParts(date).map(part => [part.type, part.value]));
    const year = Number(parts.year);
    const month = Number(parts.month);
    const day = Number(parts.day);
    if (!Number.isInteger(year) || year < 1300 || year > 1500 ||
        !Number.isInteger(month) || month < 1 || month > 12 ||
        !Number.isInteger(day) || day < 1 || day > 31) {
      throw new Error('CODAL_JALALI_DATE_CONVERSION_FAILED');
    }
    return String(year).padStart(4, '0') + '/' +
      String(month).padStart(2, '0') + '/' + String(day).padStart(2, '0');
  }

  function normalizeEvents(events) {
    if (!Array.isArray(events) || events.length < 1 || events.length > MAX_EVENTS) {
      throw new Error('CODAL_EVENT_LIST_INVALID');
    }
    const seenIds = new Set();
    return events.map(event => {
      const date = String(event?.date ?? event?.tsetmc?.eventDate ?? '').trim();
      parseGregorianDate(date);
      const eventId = String(event?.eventId ?? event?.id ??
        (String(event?.source ?? event?.tsetmc?.source ?? 'TSETMC') + ':' + date)).trim();
      if (!eventId || eventId.length > 160 || seenIds.has(eventId)) {
        throw new Error('CODAL_EVENT_ID_INVALID');
      }
      seenIds.add(eventId);
      return { eventId, date };
    });
  }

  function buildEventDateWindows(events, {
    lookbackDays = 180,
    lookaheadDays = 60
  } = {}) {
    if (!Number.isInteger(lookbackDays) || lookbackDays < 0 || lookbackDays > 730 ||
        !Number.isInteger(lookaheadDays) || lookaheadDays < 0 || lookaheadDays > 365) {
      throw new Error('CODAL_EVENT_WINDOW_RANGE_INVALID');
    }
    const grouped = new Map();
    for (const event of normalizeEvents(events)) {
      if (!grouped.has(event.date)) grouped.set(event.date, []);
      grouped.get(event.date).push(event.eventId);
    }
    return [...grouped.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([date, eventIds]) => {
      const fromGregorian = shiftGregorianDate(date, -lookbackDays);
      const toGregorian = shiftGregorianDate(date, lookaheadDays);
      return {
        windowId: 'TSETMC_EVENT_WINDOW:' + date,
        eventDate: date,
        eventIds: [...eventIds].sort(),
        fromGregorian,
        toGregorian,
        fromDate: jalaliDate(fromGregorian),
        toDate: jalaliDate(toGregorian),
        lookbackDays,
        lookaheadDays
      };
    });
  }

  function buildSearchUrl({ symbol, pageNumber, fromDate, toDate }) {
    const cleanSymbol = String(symbol ?? '').trim();
    if (!cleanSymbol || cleanSymbol.length > 40 || /[\u0000-\u001f\u007f]/.test(cleanSymbol)) {
      throw new Error('CODAL_SEARCH_SYMBOL_INVALID');
    }
    if (!Number.isSafeInteger(pageNumber) || pageNumber < 1 || pageNumber > 10000) {
      throw new Error('CODAL_SEARCH_PAGE_INVALID');
    }
    if (!/^1[34]\d{2}\/\d{2}\/\d{2}$/.test(String(fromDate)) ||
        !/^1[34]\d{2}\/\d{2}\/\d{2}$/.test(String(toDate)) || fromDate > toDate) {
      throw new Error('CODAL_SEARCH_DATE_RANGE_INVALID');
    }
    const url = new URL(API_URL);
    url.search = new URLSearchParams({
      Symbol: cleanSymbol,
      PageNumber: String(pageNumber),
      LetterType: '-1',
      Category: '-1',
      TracingNo: '-1',
      FromDate: fromDate,
      ToDate: toDate,
      search: 'true'
    }).toString();
    return url.toString();
  }

  function validatePage(page, expectedPage) {
    if (!page || !Number.isSafeInteger(page.total) || page.total < 0 ||
        !Number.isSafeInteger(page.returned) || page.returned < 0 || page.returned > 100 ||
        !Number.isSafeInteger(page.rejected ?? 0) || (page.rejected ?? 0) < 0 ||
        !Array.isArray(page.accepted)) {
      throw new Error('CODAL_EVENT_SEARCH_PAGE_INVALID');
    }
    if (page.pageNumber !== undefined && page.pageNumber !== expectedPage) {
      throw new Error('CODAL_EVENT_SEARCH_PAGE_NUMBER_MISMATCH');
    }
    return page;
  }

  function candidatePriority(title) {
    const value = String(title ?? '');
    if (/آگهی\s*ثبت\s*افزایش\s*سرمایه/i.test(value)) return 0;
    if (/سود\s*(?:نقدی|تقسیمی)|تقسیم\s*سود/i.test(value)) return 1;
    if (/افزایش\s*سرمایه/i.test(value)) return 2;
    if (/مجمع/i.test(value)) return 3;
    return 4;
  }

  async function searchEventWindows({
    symbol,
    events,
    fetchPage,
    lookbackDays = 180,
    lookaheadDays = 60,
    maxPagesPerWindow = 3,
    onProgress
  }) {
    if (typeof fetchPage !== 'function') throw new Error('CODAL_EVENT_SEARCH_FETCHER_REQUIRED');
    if (!Number.isInteger(maxPagesPerWindow) || maxPagesPerWindow < 1 ||
        maxPagesPerWindow > MAX_PAGES_PER_WINDOW) {
      throw new Error('CODAL_EVENT_SEARCH_PAGE_LIMIT_INVALID');
    }
    if (onProgress !== undefined && typeof onProgress !== 'function') {
      throw new Error('CODAL_EVENT_SEARCH_PROGRESS_CALLBACK_INVALID');
    }
    const windows = buildEventDateWindows(events, { lookbackDays, lookaheadDays });
    const candidates = new Map();
    const results = [];
    let firstFailure = null;
    const notifyProgress = (phase, window) => {
      if (typeof onProgress !== 'function') return;
      try {
        onProgress({ phase, window, completedWindowCount: results.length, eventWindowCount: windows.length });
      } catch (_) {
        // UI progress must never alter search completeness.
      }
    };

    for (const window of windows) {
      notifyProgress('started', window);
      const pageResults = [];
      let windowError = null;
      let windowNetworkCategory = null;
      let windowNetworkDiagnostic = null;
      try {
        pageResults.push(validatePage(await fetchPage({
          symbol, pageNumber: 1, fromDate: window.fromDate, toDate: window.toDate,
          eventDate: window.eventDate, eventIds: window.eventIds, windowId: window.windowId
        }), 1));
      } catch (error) {
        windowError = String(error?.code || error?.message || 'CODAL_EVENT_WINDOW_FETCH_FAILED').slice(0, 180);
        windowNetworkCategory = typeof error?.networkCategory === 'string' ? error.networkCategory : null;
        windowNetworkDiagnostic = error?.networkDiagnostic && typeof error.networkDiagnostic === 'object' ? error.networkDiagnostic : null;
        firstFailure ||= windowError;
      }

      if (!pageResults.length) {
        results.push({
          ...window,
          status: 'WINDOW_FETCH_FAILED',
          error: windowError,
          networkCategory: windowNetworkCategory,
          networkDiagnostic: windowNetworkDiagnostic,
          totalResults: null,
          pageCount: null,
          pagesFetched: 0,
          rejected: 0,
          complete: false,
          candidateCount: 0,
          candidateTracingNos: []
        });
        notifyProgress('completed', window);
        continue;
      }

      const first = pageResults[0];
      const pageSize = first.returned || 20;
      const pageCount = Math.max(1, Math.ceil(first.total / pageSize));
      const pagesToFetch = Math.min(pageCount, maxPagesPerWindow);
      for (let pageNumber = 2; pageNumber <= pagesToFetch; pageNumber++) {
        try {
          pageResults.push(validatePage(await fetchPage({
            symbol, pageNumber, fromDate: window.fromDate, toDate: window.toDate,
            eventDate: window.eventDate, eventIds: window.eventIds, windowId: window.windowId
          }), pageNumber));
        } catch (error) {
          windowError = String(error?.code || error?.message || 'CODAL_EVENT_WINDOW_FETCH_FAILED').slice(0, 180);
          windowNetworkCategory = typeof error?.networkCategory === 'string' ? error.networkCategory : null;
          windowNetworkDiagnostic = error?.networkDiagnostic && typeof error.networkDiagnostic === 'object' ? error.networkDiagnostic : null;
          firstFailure ||= windowError;
          break;
        }
      }

      const unique = new Map();
      let rejected = 0;
      let totalsConsistent = true;
      let duplicateTracingNo = false;
      for (const page of pageResults) {
        rejected += page.rejected ?? 0;
        if (page.total !== first.total) totalsConsistent = false;
        for (const item of page.accepted) {
          const tracingNo = String(item?.tracingNo ?? '').trim();
          if (!/^\d{1,25}$/.test(tracingNo)) {
            rejected++;
            continue;
          }
          if (unique.has(tracingNo)) {
            duplicateTracingNo = true;
            continue;
          }
          unique.set(tracingNo, item);
        }
      }

      const windowCandidates = [...unique.values()].filter(item => EVENT_TITLE.test(String(item?.title ?? '')));
      for (const item of windowCandidates) {
        const tracingNo = String(item.tracingNo);
        if (!candidates.has(tracingNo)) {
          candidates.set(tracingNo, {
            ...item,
            metadataSource: 'CODAL_DIRECT',
            metadataSourceUrl: API_URL,
            candidateEventIds: [],
            candidateWindowIds: [],
            candidateAssociationStatus: 'DATE_WINDOW_ONLY_UNVERIFIED'
          });
        }
        const candidate = candidates.get(tracingNo);
        candidate.candidateEventIds = [...new Set([...candidate.candidateEventIds, ...window.eventIds])].sort();
        candidate.candidateWindowIds = [...new Set([...candidate.candidateWindowIds, window.windowId])].sort();
      }

      const complete = !windowError &&
        pageResults.length === pageCount &&
        totalsConsistent &&
        rejected === 0 &&
        !duplicateTracingNo &&
        unique.size === first.total;
      results.push({
        ...window,
        status: complete ? 'DIRECT_CODAL_WINDOW_COMPLETE' : 'DIRECT_CODAL_WINDOW_PARTIAL',
        error: windowError,
        networkCategory: windowNetworkCategory,
        networkDiagnostic: windowNetworkDiagnostic,
        totalResults: first.total,
        pageCount,
        pagesFetched: pageResults.length,
        rejected,
        totalsConsistent,
        duplicateTracingNo,
        complete,
        candidateCount: windowCandidates.length,
        candidateTracingNos: windowCandidates.map(item => String(item.tracingNo)).sort()
      });
      notifyProgress('completed', window);
    }

    const eventCandidates = [...candidates.values()].sort((a, b) =>
      String(a.published ?? '').localeCompare(String(b.published ?? '')) ||
      String(a.tracingNo).localeCompare(String(b.tracingNo)));
    const complete = results.length === windows.length && results.every(item => item.complete === true);
    const anyDirectResponse = results.some(item => item.pagesFetched > 0);
    return {
      status: complete ? 'DIRECT_CODAL_EVENT_WINDOWS_COMPLETE' :
        anyDirectResponse ? 'DIRECT_CODAL_EVENT_WINDOWS_PARTIAL' : 'DIRECT_CODAL_EVENT_WINDOWS_UNAVAILABLE',
      source: anyDirectResponse ? 'CODAL_DIRECT' : null,
      sourceUrl: API_URL,
      directCodal: anyDirectResponse,
      originVerified: anyDirectResponse,
      fallbackUsed: false,
      symbol,
      searchPolicy: {
        basis: 'TSETMC_EVENT_DATE_WINDOWS',
        lookbackDays,
        lookaheadDays,
        maxPagesPerWindow,
        eventWindowCount: windows.length,
        queryFilters: ['Symbol', 'FromDate', 'ToDate', 'PageNumber', 'LetterType=-1', 'Category=-1', 'TracingNo=-1']
      },
      eventWindowCount: windows.length,
      attemptedWindowCount: results.length,
      notAttemptedWindowCount: results.filter(item => item.status === 'NOT_ATTEMPTED_AFTER_PREVIOUS_WINDOW_FAILURE').length,
      complete,
      failedWindowCount: results.filter(item => !item.complete).length,
      firstFailure,
      networkCategories: [...new Set(results.map(item => item.networkCategory).filter(Boolean))],
      networkDiagnostics: results.filter(item => item.networkDiagnostic).map(item => ({
        eventDate: item.eventDate, ...item.networkDiagnostic
      })),
      eventWindows: results,
      eventCandidateCount: eventCandidates.length,
      eventCandidates
    };
  }

  function eventRowsFromReviewPacket(reviewPacket) {
    if (!Array.isArray(reviewPacket?.events)) return [];
    return reviewPacket.events.map(item => ({
      eventId: item?.eventId,
      date: item?.tsetmc?.eventDate
    }));
  }

  async function searchReviewPacketEvents({ reviewPacket, searchEventWindows }) {
    if (typeof searchEventWindows !== 'function') {
      throw new Error('CODAL_REVIEW_PACKET_SEARCHER_REQUIRED');
    }
    const events = eventRowsFromReviewPacket(reviewPacket);
    if (!events.length) {
      return { attempted: false, reason: 'TSETMC_EVENT_ROWS_UNAVAILABLE', result: null };
    }
    return {
      attempted: true,
      reason: null,
      result: await searchEventWindows(events)
    };
  }

  function selectCandidatesForDocumentFetch(search, maxDocuments = 14) {
    if (!search || !Array.isArray(search.eventCandidates) || !Array.isArray(search.eventWindows) ||
        !Number.isInteger(maxDocuments) || maxDocuments < 1 || maxDocuments > 100) {
      throw new Error('CODAL_DOCUMENT_SELECTION_INPUT_INVALID');
    }
    const byTracing = new Map(search.eventCandidates.map(item => [String(item.tracingNo), item]));
    const selected = new Map();
    const add = item => {
      const tracingNo = String(item?.tracingNo ?? '');
      if (!tracingNo || selected.has(tracingNo) || selected.size >= maxDocuments) return;
      selected.set(tracingNo, item);
    };
    for (const window of search.eventWindows) {
      const ranked = (window.candidateTracingNos || [])
        .map(tracingNo => byTracing.get(String(tracingNo)))
        .filter(Boolean)
        .sort((a, b) => candidatePriority(a.title) - candidatePriority(b.title) ||
          String(a.tracingNo).localeCompare(String(b.tracingNo)));
      if (ranked.length) add(ranked[0]);
    }
    const remaining = [...byTracing.values()].sort((a, b) =>
      candidatePriority(a.title) - candidatePriority(b.title) ||
      String(a.tracingNo).localeCompare(String(b.tracingNo)));
    for (const item of remaining) add(item);
    return [...selected.values()];
  }

  return Object.freeze({
    API_URL,
    EVENT_TITLE,
    createMinimumIntervalGate,
    buildEventDateWindows,
    buildSearchUrl,
    searchEventWindows,
    eventRowsFromReviewPacket,
    searchReviewPacketEvents,
    selectCandidatesForDocumentFetch
  });
});
