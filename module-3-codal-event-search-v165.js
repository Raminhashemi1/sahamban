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

  const TSETMC_API_HOSTS = Object.freeze(['https://cdn.tsetmc.com', 'https://cdn10.tsetmc.com']);
  const MAX_MIRROR_PREPARED_ROWS = 2000;
  const MAX_MIRROR_RESPONSE_BYTES = 12 * 1024 * 1024;

  function normalizeMirrorSymbol(value) {
    return String(value ?? '').normalize('NFKC')
      .replace(/[\s\u200c\u200e\u200f\ufeff]/g, '')
      .replace(/ي/g, 'ی').replace(/ك/g, 'ک').toUpperCase();
  }

  function calendarDayDistance(left, right) {
    const a = parseGregorianDate(left).getTime();
    const b = parseGregorianDate(right).getTime();
    return Math.abs(a - b) / 86400000;
  }

  function dateKeyFromPublished(value) {
    const match = String(value ?? '').trim().match(/^(\d{4})[-\x2f]?(\d{2})[-\x2f]?(\d{2})/);
    if (!match) return null;
    const key = match.slice(1).join('');
    try { parseGregorianDate(key); return key; } catch (_) { return null; }
  }

  function mirrorPreparedRow(row) {
    const tracingNo = String(row?.tracingNo ?? '').trim();
    const symbol = String(row?.symbol ?? '').trim();
    const title = String(row?.title ?? '').trim();
    const publishedGregorian = dateKeyFromPublished(
      row?.publishDateTime_Gregorian ?? row?.publishDateTime_DEven ?? ''
    );
    if (!/^\d{1,20}$/.test(tracingNo) || !title || title.length > 500 || !publishedGregorian) return null;
    return {
      symbol, tracingNo, title, publishedGregorian, published: jalaliDate(publishedGregorian),
      hasPdf: Number(row?.hasPDFReport) > 0,
      hasExcel: Number(row?.hasExcelReport) > 0
    };
  }

  function mirrorTitleMatches(title, eventTypes) {
    const value = String(title ?? '');
    const matches = [];
    if (!eventTypes.size || eventTypes.has('SHARE_CHANGE')) {
      matches.push(/افزایش\s*سرمایه|ثبت.{0,16}سرمایه|تصمیمات.{0,40}مجمع.{0,20}فوق|مجمع.{0,20}فوق/i);
    }
    if (!eventTypes.size || eventTypes.has('PRICE_ADJUSTMENT')) {
      matches.push(/سود.{0,12}(?:نقدی|تقسیمی)|تقسیم.{0,12}سود|پرداخت.{0,12}سود|تصمیمات.{0,40}مجمع.{0,20}عادی|مجمع.{0,20}عادی.{0,20}سالیانه/i);
    }
    return matches.some(pattern => pattern.test(value));
  }

  function mirrorCandidatePriority(title, eventTypes) {
    const value = String(title ?? '');
    if (eventTypes.has('SHARE_CHANGE')) {
      if (/آگهی\s*ثبت\s*تصمیمات|ثبت.{0,16}سرمایه/i.test(value)) return 0;
      if (/افزایش\s*سرمایه/i.test(value)) return 1;
      if (/مجمع.{0,20}فوق|تصمیمات.{0,40}فوق/i.test(value)) return 2;
    }
    if (eventTypes.has('PRICE_ADJUSTMENT')) {
      if (/سود.{0,12}(?:نقدی|تقسیمی)|تقسیم.{0,12}سود|پرداخت.{0,12}سود/i.test(value)) return 0;
      if (/مجمع.{0,20}عادی|تصمیمات.{0,40}عادی/i.test(value)) return 1;
    }
    return candidatePriority(value);
  }

  async function readBoundedResponseText(response, maximumBytes) {
    const length = response.headers?.get?.('content-length');
    if (length !== null && length !== undefined &&
        (!/^\d+$/.test(length) || Number(length) > maximumBytes)) {
      throw new Error('TSETMC_MIRROR_RESPONSE_TOO_LARGE');
    }
    if (!response.body?.getReader) {
      const raw = await response.text();
      if (new TextEncoder().encode(raw).byteLength > maximumBytes) {
        throw new Error('TSETMC_MIRROR_RESPONSE_TOO_LARGE');
      }
      return raw;
    }
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let bytes = 0;
    let raw = '';
    try {
      while (true) {
        const part = await reader.read();
        if (part.done) break;
        bytes += part.value.byteLength;
        if (bytes > maximumBytes) {
          try { await reader.cancel(); } catch (_) {}
          throw new Error('TSETMC_MIRROR_RESPONSE_TOO_LARGE');
        }
        raw += decoder.decode(part.value, { stream: true });
      }
      return raw + decoder.decode();
    } finally {
      try { reader.releaseLock(); } catch (_) {}
    }
  }

  async function fetchTsetmcMirrorJson(pathname, { fetchImpl, waitForSlot, timeoutMs = 12000 } = {}) {
    if (typeof fetchImpl !== 'function') throw new Error('TSETMC_MIRROR_FETCH_UNAVAILABLE');
    if (typeof pathname !== 'string' || !pathname.startsWith('/api/') ||
        pathname.length > 500 || /[\u0000-\u001f\u007f]/.test(pathname)) {
      throw new Error('TSETMC_MIRROR_PATH_INVALID');
    }
    let lastError = null;
    for (const host of TSETMC_API_HOSTS) {
      let timer;
      try {
        if (typeof waitForSlot === 'function') await waitForSlot();
        const controller = new AbortController();
        timer = setTimeout(() => controller.abort(), timeoutMs);
        const response = await fetchImpl(host + pathname, {
          method: 'GET', mode: 'cors', credentials: 'omit', cache: 'no-store', redirect: 'error',
          signal: controller.signal, headers: { Accept: 'application/json' }
        });
        if (response.redirected === true) throw new Error('TSETMC_MIRROR_REDIRECT_REJECTED');
        if ([401, 403, 429].includes(response.status)) {
          const error = new Error('TSETMC_MIRROR_ACCESS_RESTRICTED');
          error.status = response.status;
          throw error;
        }
        if (!response.ok) {
          const error = new Error('TSETMC_MIRROR_HTTP_' + response.status);
          error.status = response.status;
          if (response.status < 500) throw error;
          lastError = error;
          continue;
        }
        const contentType = response.headers?.get?.('content-type') || '';
        if (!/json/i.test(contentType)) throw new Error('TSETMC_MIRROR_CONTENT_TYPE_INVALID');
        const raw = await readBoundedResponseText(response, MAX_MIRROR_RESPONSE_BYTES);
        let body;
        try { body = JSON.parse(raw); } catch (_) { throw new Error('TSETMC_MIRROR_JSON_INVALID'); }
        return { body, host, sourceUrl: host + pathname };
      } catch (error) {
        if ([401, 403, 429].includes(Number(error?.status))) throw error;
        lastError = error;
      } finally {
        if (timer) clearTimeout(timer);
      }
    }
    const failure = new Error(String(lastError?.message || 'TSETMC_MIRROR_NETWORK_ERROR'));
    failure.code = 'TSETMC_MIRROR_FETCH_FAILED';
    failure.cause = lastError || undefined;
    throw failure;
  }

  async function searchMirrorEventWindows({
    symbol, events, fetchImpl = globalThis.fetch,
    lookbackDays = 180, lookaheadDays = 60,
    maxPreparedRows = MAX_MIRROR_PREPARED_ROWS, maxCandidatesPerWindow = 50,
    minimumIntervalMs = 300, onProgress
  } = {}) {
    const cleanSymbol = String(symbol ?? '').trim();
    if (!cleanSymbol || cleanSymbol.length > 40 || /[\u0000-\u001f\u007f]/.test(cleanSymbol)) {
      throw new Error('TSETMC_MIRROR_SYMBOL_INVALID');
    }
    if (!Number.isInteger(maxPreparedRows) || maxPreparedRows < 1 ||
        maxPreparedRows > MAX_MIRROR_PREPARED_ROWS ||
        !Number.isInteger(maxCandidatesPerWindow) || maxCandidatesPerWindow < 1 ||
        maxCandidatesPerWindow > 50 ||
        (onProgress !== undefined && typeof onProgress !== 'function')) {
      throw new Error('TSETMC_MIRROR_SEARCH_LIMIT_INVALID');
    }
    const windows = buildEventDateWindows(events, { lookbackDays, lookaheadDays });
    const normalized = normalizeEvents(events);
    const sourceById = new Map();
    for (const event of events) {
      const id = String(event?.eventId ?? event?.id ??
        (String(event?.source ?? event?.tsetmc?.source ?? 'TSETMC') + ':' + String(event?.date ?? ''))).trim();
      sourceById.set(id, String(event?.source ?? event?.tsetmc?.source ?? id));
    }
    const notify = phase => {
      if (typeof onProgress !== 'function') return;
      try { onProgress({ phase, eventWindowCount: windows.length }); } catch (_) {}
    };
    const waitForSlot = createMinimumIntervalGate({ minimumIntervalMs });
    notify('instrument-search');
    const instrumentResult = await fetchTsetmcMirrorJson(
      '/api/Instrument/GetInstrumentSearch/' + encodeURIComponent(cleanSymbol),
      { fetchImpl, waitForSlot }
    );
    const instruments = instrumentResult.body?.instrumentSearch;
    if (!Array.isArray(instruments) || instruments.length > 2000) {
      throw new Error('TSETMC_MIRROR_INSTRUMENT_SCHEMA_INVALID');
    }
    const exactInstruments = instruments.filter(item =>
      normalizeMirrorSymbol(item?.lVal18AFC ?? item?.lVal18) === normalizeMirrorSymbol(cleanSymbol) &&
      typeof item?.insCode === 'string' && /^\d{8,25}$/.test(item.insCode)
    );
    if (exactInstruments.length !== 1) {
      throw new Error(exactInstruments.length ? 'TSETMC_MIRROR_INSTRUMENT_AMBIGUOUS' : 'TSETMC_MIRROR_INSTRUMENT_NOT_FOUND');
    }
    const instrument = exactInstruments[0];
    const insCode = instrument.insCode;
    notify('prepared-data');
    const preparedPath = '/api/Codal/GetPreparedDataByInsCode/' + maxPreparedRows + '/' + insCode;
    const preparedResult = await fetchTsetmcMirrorJson(preparedPath, { fetchImpl, waitForSlot });
    const preparedData = preparedResult.body?.preparedData;
    if (!Array.isArray(preparedData) || preparedData.length > maxPreparedRows) {
      throw new Error('TSETMC_MIRROR_PREPARED_DATA_SCHEMA_INVALID');
    }
    const normalizedRows = [];
    let rejectedRows = 0;
    for (const row of preparedData) {
      const normalizedRow = mirrorPreparedRow(row);
      if (!normalizedRow) { rejectedRows++; continue; }
      if (normalizeMirrorSymbol(normalizedRow.symbol) === normalizeMirrorSymbol(cleanSymbol)) {
        normalizedRows.push(normalizedRow);
      }
    }
    const candidates = new Map();
    const windowResults = [];
    const preparedDataTruncated = preparedData.length === maxPreparedRows;
    for (const window of windows) {
      const eventTypes = new Set(window.eventIds.map(id => {
        const source = sourceById.get(id) || id;
        if (/SHARE_CHANGE/.test(source)) return 'SHARE_CHANGE';
        if (/PRICE_ADJUST/.test(source)) return 'PRICE_ADJUSTMENT';
        return null;
      }).filter(Boolean));
      const matches = normalizedRows.filter(row =>
        row.publishedGregorian >= window.fromGregorian &&
        row.publishedGregorian <= window.toGregorian &&
        mirrorTitleMatches(row.title, eventTypes)
      );
      matches.sort((a, b) =>
        mirrorCandidatePriority(a.title, eventTypes) - mirrorCandidatePriority(b.title, eventTypes) ||
        Math.abs(Number(a.publishedGregorian) - Number(window.eventDate)) -
          Math.abs(Number(b.publishedGregorian) - Number(window.eventDate)) ||
        a.tracingNo.localeCompare(b.tracingNo)
      );
      const uniqueWindow = new Map();
      for (const item of matches) if (!uniqueWindow.has(item.tracingNo)) uniqueWindow.set(item.tracingNo, item);
      const windowCandidates = [...uniqueWindow.values()].slice(0, maxCandidatesPerWindow);
      for (const item of windowCandidates) {
        if (!candidates.has(item.tracingNo)) {
          candidates.set(item.tracingNo, {
            symbol: cleanSymbol,
            tracingNo: item.tracingNo,
            title: item.title,
            published: item.published,
            publishedGregorian: item.publishedGregorian,
            hasPdf: item.hasPdf,
            hasExcel: item.hasExcel,
            originalUrl: null,
            excelUrl: null,
            metadataSource: 'TSETMC_CODAL_MIRROR',
            metadataSourceUrl: preparedResult.sourceUrl,
            candidateEventIds: [],
            candidateWindowIds: [],
            candidateDistanceDays: calendarDayDistance(item.publishedGregorian, window.eventDate),
            candidateAssociationStatus: 'TEMPORAL_AND_TITLE_CANDIDATE_ONLY',
            evidenceStatus: 'TEMPORAL_AND_TITLE_CANDIDATE_ONLY'
          });
        }
        const candidate = candidates.get(item.tracingNo);
        candidate.candidateEventIds = [...new Set([...candidate.candidateEventIds, ...window.eventIds])].sort();
        candidate.candidateWindowIds = [...new Set([...candidate.candidateWindowIds, window.windowId])].sort();
        candidate.candidateDistanceDays = Math.min(candidate.candidateDistanceDays,
          calendarDayDistance(item.publishedGregorian, window.eventDate));
      }
      windowResults.push({
        ...window,
        source: 'TSETMC_CODAL_MIRROR',
        status: windowCandidates.length ? 'MIRROR_CANDIDATES_FOUND' : 'MIRROR_NO_CANDIDATES',
        candidateCount: windowCandidates.length,
        candidateTracingNos: windowCandidates.map(item => item.tracingNo),
        totalTitleAndDateMatches: uniqueWindow.size,
        truncated: uniqueWindow.size > maxCandidatesPerWindow,
        complete: rejectedRows === 0 && !preparedDataTruncated && uniqueWindow.size <= maxCandidatesPerWindow
      });
    }
    const eventCandidates = [...candidates.values()].sort((a, b) =>
      a.candidateDistanceDays - b.candidateDistanceDays ||
      candidatePriority(a.title) - candidatePriority(b.title) ||
      a.publishedGregorian.localeCompare(b.publishedGregorian) || a.tracingNo.localeCompare(b.tracingNo));
    const complete = !preparedDataTruncated && rejectedRows === 0 &&
      windowResults.length === windows.length && windowResults.every(item => item.complete);
    return {
      schema: 'sahamban.module3.tsetmc-mirror-event-windows.v1',
      status: complete ? 'TSETMC_MIRROR_EVENT_WINDOWS_COMPLETE' : 'TSETMC_MIRROR_EVENT_WINDOWS_PARTIAL',
      source: 'TSETMC_CODAL_MIRROR',
      sourceHost: preparedResult.host,
      sourceUrl: preparedResult.sourceUrl,
      instrument: { symbol: cleanSymbol, insCode, name: String(instrument?.lVal30 ?? '') },
      preparedDataRows: preparedData.length,
      exactIssuerRows: normalizedRows.length,
      rejectedRows,
      preparedDataTruncated,
      eventWindowCount: windows.length,
      eventWindows: windowResults,
      eventCandidates,
      eventCandidateCount: eventCandidates.length,
      uniqueCandidateCount: eventCandidates.length,
      complete,
      directCodal: false,
      originVerified: false,
      fallbackUsed: false,
      originalReportVerified: false,
      legalEventVerified: false,
      attestationIssued: false
    };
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


  function assessSelectedCandidateDocumentCoverage(search, selected, results) {
    if (!search || !Array.isArray(search.eventCandidates) || !Array.isArray(search.eventWindows) ||
        !Array.isArray(selected) || !Array.isArray(results)) {
      throw new Error('CODAL_DOCUMENT_COVERAGE_INPUT_INVALID');
    }

    const candidateByTracing = new Map();
    for (const candidate of search.eventCandidates) {
      const tracingNo = String(candidate?.tracingNo ?? '');
      if (!/^\\d{1,25}$/.test(tracingNo) || candidateByTracing.has(tracingNo)) {
        throw new Error('CODAL_DOCUMENT_CANDIDATE_ID_INVALID');
      }
      candidateByTracing.set(tracingNo, candidate);
    }

    const selectedByTracing = new Map();
    for (const candidate of selected) {
      const tracingNo = String(candidate?.tracingNo ?? '');
      if (!candidateByTracing.has(tracingNo) || selectedByTracing.has(tracingNo)) {
        throw new Error('CODAL_DOCUMENT_SELECTION_NOT_IN_CANDIDATE_POOL');
      }
      selectedByTracing.set(tracingNo, candidate);
    }

    const resultByTracing = new Map();
    for (const result of results) {
      const tracingNo = String(result?.tracingNo ?? '');
      if (!selectedByTracing.has(tracingNo) || resultByTracing.has(tracingNo)) {
        throw new Error('CODAL_DOCUMENT_RESULT_SELECTION_MISMATCH');
      }
      resultByTracing.set(tracingNo, result);
    }

    const verifiedTracingNos = [...selectedByTracing.keys()].filter(tracingNo =>
      resultByTracing.get(tracingNo)?.originVerified === true);
    const selectedDocumentsFetched = selected.length > 0 &&
      results.length === selected.length &&
      verifiedTracingNos.length === selected.length;

    const windows = search.eventWindows.map((window, index) => {
      const candidateTracingNos = [...new Set(
        (Array.isArray(window?.candidateTracingNos) ? window.candidateTracingNos : [])
          .map(value => String(value))
          .filter(value => /^\\d{1,25}$/.test(value))
      )];
      const selectedTracingNos = candidateTracingNos.filter(tracingNo =>
        selectedByTracing.has(tracingNo));
      const verifiedDocumentTracingNos = selectedTracingNos.filter(tracingNo =>
        resultByTracing.get(tracingNo)?.originVerified === true);
      const complete = window?.complete === true &&
        window?.status === 'DIRECT_CODAL_WINDOW_COMPLETE' &&
        selectedTracingNos.length > 0 &&
        verifiedDocumentTracingNos.length > 0;
      return {
        windowId: typeof window?.windowId === 'string' ? window.windowId : null,
        eventDate: typeof window?.eventDate === 'string' ? window.eventDate : null,
        eventIds: Array.isArray(window?.eventIds) ? [...window.eventIds] : [],
        status: complete ? 'SELECTED_CANDIDATE_DOCUMENT_ORIGIN_VERIFIED' :
          candidateTracingNos.length === 0 ? 'NO_CANDIDATE_FOR_WINDOW' :
          selectedTracingNos.length === 0 ? 'NO_SELECTED_CANDIDATE_FOR_WINDOW' :
          'SELECTED_CANDIDATE_DOCUMENT_NOT_VERIFIED',
        candidateCount: candidateTracingNos.length,
        selectedCandidateTracingNos: selectedTracingNos,
        verifiedDocumentTracingNos,
        complete
      };
    });

    const coveredEventWindowCount = windows.filter(window => window.complete).length;
    const eventWindowCoverageComplete = windows.length > 0 &&
      coveredEventWindowCount === windows.length;
    const officialSearchVerified = search.complete === true &&
      search.directCodal === true &&
      search.originVerified === true &&
      search.fallbackUsed === false;
    const selectedCandidateTransportComplete = officialSearchVerified &&
      selectedDocumentsFetched &&
      eventWindowCoverageComplete;

    return {
      status: selectedCandidateTransportComplete
        ? 'SELECTED_CODAL_CANDIDATE_TRANSPORT_COMPLETE'
        : 'SELECTED_CODAL_CANDIDATE_TRANSPORT_INCOMPLETE',
      candidatePoolCount: candidateByTracing.size,
      selectedCandidateCount: selected.length,
      verifiedSelectedDocumentCount: verifiedTracingNos.length,
      candidateSelectionTruncated: selected.length < candidateByTracing.size,
      allCandidatePoolDocumentsFetched: selected.length === candidateByTracing.size &&
        selectedDocumentsFetched,
      eventWindowCount: windows.length,
      coveredEventWindowCount,
      eventWindowCoverageComplete,
      selectedCandidateTransportComplete,
      legalEventMappingComplete: false,
      windows
    };
  }

  return Object.freeze({
    API_URL,
    EVENT_TITLE,
    createMinimumIntervalGate,
    buildEventDateWindows,
    buildSearchUrl,
    searchEventWindows,
    searchMirrorEventWindows,
    fetchTsetmcMirrorJson,
    TSETMC_API_HOSTS,
    eventRowsFromReviewPacket,
    searchReviewPacketEvents,
    selectCandidatesForDocumentFetch,
    assessSelectedCandidateDocumentCoverage
  });
});
