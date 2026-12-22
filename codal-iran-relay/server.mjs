import { createServer } from 'node:http';
import { createHash, timingSafeEqual } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { readFileSync } from 'node:fs';

// Fingerprint the actual deployed source, not a caller-supplied release label.
const SOURCE_SHA256 = createHash('sha256').update(readFileSync(new URL(import.meta.url))).digest('hex');

const MAX_SEARCH_BYTES = 2 * 1024 * 1024;
const MAX_DOCUMENT_BYTES = 15 * 1024 * 1024;
const SEARCH_HOST = 'search.codal.ir';
const TOKEN_MIN_LENGTH = 32;
// Exact links from the official 1502445 search response, Run 12.
const CODAL_1502445_PAGES = Object.freeze({
  decision: 'https://codal.ir/Reports/Decision.aspx?LetterSerial=tF9P6ksoYoJWPgsT7jNMEg%3d%3d&rt=0&let=22&ct=0&ft=-1',
  attachments: 'https://codal.ir/Reports/Attachment.aspx?LetterSerial=tF9P6ksoYoJWPgsT7jNMEg%3d%3d'
});
// Exact three attachment-index URLs advertised by official Run 18.
const CODAL_OLD_ATTACHMENT_PAGES = Object.freeze({
  "13632": "https://codal.ir/Reports/Attachment.aspx?LetterSerial=uYqTRFGCT1aQ27KtmhOOObOOODgw%3d%3d",
  "13663": "https://codal.ir/Reports/Attachment.aspx?LetterSerial=uCAk69mXmmr0j7VzTOk37g%3d%3d",
  "19587": "https://codal.ir/Reports/Attachment.aspx?LetterSerial=6UWqUQQQaQQQCDn2KGO8AKMgAAPg%3d%3d"
});
// Three exact, previously identified Module 16 issuer-commitment/registration attachment pages.
const CODAL_FOLAD_REGISTRATION_ATTACHMENT_PAGES = Object.freeze({
  "32977": "https://codal.ir/Reports/Attachment.aspx?LetterSerial=OtpLh0jgrHExOL4o1IcXJw%3d%3d",
  "176310": "https://codal.ir/Reports/Attachment.aspx?LetterSerial=CISNncEQQQaQQQM37FqmQSu6hEWw%3d%3d",
  "232739": "https://codal.ir/Reports/Attachment.aspx?LetterSerial=gDkWQDMprhO4F52wJwPKwQ%3d%3d"
});
const TSETMC_ORIGIN = 'https://cdn.tsetmc.com';
const FOLAD_INSCODE = '46348559193224090';
const TSETMC_TARGETS = Object.freeze({
  search: '/api/Instrument/GetInstrumentSearch/' + encodeURIComponent('فولاد'),
  quote: '/api/ClosingPrice/GetClosingPriceInfo/' + FOLAD_INSCODE,
  history: '/api/ClosingPrice/GetClosingPriceDailyList/' + FOLAD_INSCODE + '/0',
  adjustments: '/api/ClosingPrice/GetPriceAdjustList/' + FOLAD_INSCODE,
  shares: '/api/Instrument/GetInstrumentShareChange/' + FOLAD_INSCODE,
  instrument: '/api/Instrument/GetInstrumentInfo/' + FOLAD_INSCODE,
  'daily-20261219': '/api/ClosingPrice/GetClosingPriceDaily/' + FOLAD_INSCODE + '/20261219',
  'intraday-20261219': '/api/ClosingPrice/GetClosingPriceHistory/' + FOLAD_INSCODE + '/20261219',
  'trades-20261219': '/api/Trade/GetTradeHistory/' + FOLAD_INSCODE + '/20261219/true',
  'daily-20261220': '/api/ClosingPrice/GetClosingPriceDaily/' + FOLAD_INSCODE + '/20261220',
  'daily-20261226': '/api/ClosingPrice/GetClosingPriceDaily/' + FOLAD_INSCODE + '/20261226',
  'trades-20261220': '/api/Trade/GetTradeHistory/' + FOLAD_INSCODE + '/20261220/true',
  'marketwatch-session': '/api/ClosingPrice/GetMarketWatch?market=0&industrialGroup=&paperTypes%5B0%5D=1&paperTypes%5B1%5D=2&paperTypes%5B2%5D=3&paperTypes%5B3%5D=4&paperTypes%5B4%5D=5&paperTypes%5B5%5D=6&paperTypes%5B6%5D=7&paperTypes%5B7%5D=8&paperTypes%5B8%5D=9&showTraded=false&withBestLimits=false&hEven=0&RefID=0',
  'trades-current': '/api/Trade/GetTrade/' + FOLAD_INSCODE,
  'recent-history-12': '/api/ClosingPrice/GetClosingPriceDailyList/' + FOLAD_INSCODE + '/12',
  'trades-20261220-detail': '/api/Trade/GetTradeHistory/' + FOLAD_INSCODE + '/20261220/false',
  'codal-13663-attachment-metadata': '/api/Codal/GetFileAttachmentByTracingNo/13663'
});

function json(res, status, value, extra = {}) {
  const body = Buffer.from(JSON.stringify(value));
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'content-length': String(body.length),
    'cache-control': 'no-store, max-age=0',
    'x-content-type-options': 'nosniff',
    'referrer-policy': 'no-referrer',
    ...extra
  });
  res.end(body);
}

function safeTokenEqual(received, expected) {
  if (typeof received !== 'string' || typeof expected !== 'string') return false;
  const a = Buffer.from(received);
  const b = Buffer.from(expected);
  return a.length === b.length && a.length >= TOKEN_MIN_LENGTH && timingSafeEqual(a, b);
}

function validSymbol(value) {
  return typeof value === 'string' &&
    /^[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFFA-Za-z0-9‌‍]{1,20}$/u.test(value) &&
    !/[\s\u0000-\u001F\u007F]/u.test(value);
}

function validJalaliDate(value) {
  const match = /^(13|14)\d{2}\/(\d{2})\/(\d{2})$/.exec(String(value ?? ''));
  if (!match) return false;
  const month = Number(match[2]), day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > (month <= 6 ? 31 : 30)) return false;
  return true;
}

function officialDocumentUrl(raw) {
  if (typeof raw !== 'string' || raw.length > 2048 ||
      !raw.startsWith('https://') || /[\s\\\u0000-\u001F\u007F]/.test(raw)) return null;
  let url;
  try { url = new URL(raw); } catch { return null; }
  const host = url.hostname.toLowerCase();
  const reportHost = host === 'codal.ir' || host === 'www.codal.ir';
  const reportPath = /^\/Reports\//i.test(url.pathname) || /^\/DownloadFile\.aspx$/i.test(url.pathname);
  const excelPath = host === 'excel.codal.ir' &&
    /^\/service\/Excel\/GetAll\/[A-Za-z0-9%=_-]{8,256}\/\d{1,3}$/i.test(url.pathname);
  const officialReport = reportHost && reportPath && url.searchParams.size > 0;
  const officialExcel = excelPath && url.searchParams.size === 0;
  if (!['codal.ir', 'www.codal.ir', 'excel.codal.ir'].includes(host) ||
      url.username || url.password || url.port || url.hash ||
      (!officialReport && !officialExcel)) return null;
  return url.href;
}

async function boundedBytes(response, limit, onReject = () => {}) {
  const reject = reason => { onReject(reason); return null; };
  const length = response.headers.get('content-length');
  if (length !== null && !/^\d+$/.test(length)) return reject('INVALID_CONTENT_LENGTH');
  if (length !== null && Number(length) > limit) return reject('ADVERTISED_SIZE_LIMIT');
  const reader = response.body?.getReader?.();
  if (!reader) {
    const bytes = Buffer.from(await response.arrayBuffer());
    if (!bytes.length) return reject('EMPTY_BODY');
    if (bytes.length > limit) return reject('BODY_SIZE_LIMIT');
    return bytes;
  }
  const chunks = [];
  let total = 0;
  try {
    while (true) {
      const part = await reader.read();
      if (part.done) break;
      total += part.value?.byteLength || 0;
      if (total > limit) {
        await reader.cancel().catch(() => {});
        return reject('BODY_SIZE_LIMIT');
      }
      chunks.push(Buffer.from(part.value));
    }
  } finally {
    try { reader.releaseLock(); } catch {}
  }
  if (!total) return reject('EMPTY_BODY');
  return Buffer.concat(chunks, total);
}

function pdfHeaderOffset(bytes) {
  if (!Buffer.isBuffer(bytes)) return -1;
  const offset = bytes.indexOf(Buffer.from('%PDF-', 'ascii'));
  // ISO 32000 permits readers to locate the PDF header within the first 1024 bytes.
  return offset >= 0 && offset < 1024 ? offset : -1;
}

function documentFormat(bytes) {
  if (!Buffer.isBuffer(bytes)) return null;
  if (pdfHeaderOffset(bytes) >= 0) return 'PDF';
  // CODAL sometimes serves scanned registration attachments as JPEG images
  // from DownloadFile.aspx. Accept only the binary JPEG SOI/signature prefix.
  if (bytes.length >= 4 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'JPEG';
  if (bytes.length >= 4 && bytes[0] === 0x50 && bytes[1] === 0x4b &&
      bytes[2] === 0x03 && bytes[3] === 0x04) return 'XLSX';
  if (bytes.length >= 8 && [0xd0,0xcf,0x11,0xe0,0xa1,0xb1,0x1a,0xe1].every((v,i) => bytes[i] === v)) return 'XLS';
  return null;
}

function relayHeaders(sourceUrl, upstreamStatus, contentType, extra = {}) {
  return {
    'content-type': contentType || 'application/octet-stream',
    'cache-control': 'no-store, max-age=0',
    'x-content-type-options': 'nosniff',
    'referrer-policy': 'no-referrer',
    'x-sahamban-relay-transport': 'iran',
    'x-sahamban-relay-source': 'CODAL_DIRECT',
    'x-sahamban-relay-upstream-url': sourceUrl,
    'x-sahamban-relay-upstream-status': String(upstreamStatus),
    ...extra
  };
}

function buildSearchUrl(params) {
  const keys = [...params.keys()];
  if (keys.some(key => !['symbol', 'pageNumber', 'fromDate', 'toDate', 'tracingNo'].includes(key))) return null;
  if (params.getAll('symbol').length !== 1) return null;
  const symbol = params.get('symbol');
  if (!validSymbol(symbol)) return null;
  const tracingNoValues = params.getAll('tracingNo');
  if (tracingNoValues.length > 1) return null;
  const tracingNo = tracingNoValues[0] ?? '-1';
  if (tracingNo !== '-1' && !/^[1-9]\d{5,11}$/.test(tracingNo)) return null;
  const pageRaw = params.get('pageNumber') ?? '1';
  if (!/^[1-9]\d?$/.test(pageRaw)) return null;
  const pageNumber = Number(pageRaw);
  if (pageNumber > 10 || params.getAll('pageNumber').length > 1) return null;
  const from = params.get('fromDate'), to = params.get('toDate');
  if ((from === null) !== (to === null) ||
      params.getAll('fromDate').length > 1 || params.getAll('toDate').length > 1 ||
      (from !== null && (!validJalaliDate(from) || !validJalaliDate(to) || from > to))) return null;
  const url = new URL('https://' + SEARCH_HOST + '/api/search/v2/q');
  url.search = new URLSearchParams({
    Symbol: symbol, PageNumber: String(pageNumber), LetterType: '-1',
    Category: '-1', TracingNo: tracingNo, search: 'true',
    ...(from !== null ? { FromDate: from, ToDate: to } : {})
  }).toString();
  return url;
}

function createHandler({ token, fetchImpl = fetch, now = () => Date.now() }) {
  if (typeof token !== 'string' || token.length < TOKEN_MIN_LENGTH) {
    throw new Error('CODAL_RELAY_TOKEN must contain at least 32 characters');
  }
  let windowStarted = now(), windowCount = 0;

  return async function handler(req, res) {
    const requestUrl = new URL(req.url || '/', 'http://relay.internal');
    const path = requestUrl.pathname;
    const common = { 'cache-control': 'no-store, max-age=0', 'x-content-type-options': 'nosniff' };

    if (req.method !== 'GET') return json(res, 405, { error: 'METHOD_NOT_ALLOWED' }, { ...common, allow: 'GET' });
    if (req.headers.origin) return json(res, 403, { error: 'BROWSER_ORIGIN_NOT_ALLOWED' }, common);

    if (path === '/healthz') return json(res, 200, {
      status: 'ok', service: 'sahamban-codal-iran-relay', version: 1,
      sourceSha256: SOURCE_SHA256
    }, common);

    const auth = req.headers.authorization || '';
    if (!auth.startsWith('Bearer ') || !safeTokenEqual(auth.slice(7), token)) {
      return json(res, 401, { error: 'UNAUTHORIZED' }, { ...common, 'www-authenticate': 'Bearer' });
    }

    const nowMs = now();
    if (nowMs - windowStarted >= 60_000) { windowStarted = nowMs; windowCount = 0; }
    windowCount += 1;
    if (windowCount > 60) return json(res, 429, { error: 'RELAY_RATE_LIMITED' }, common);

    // Fixed public-data diagnostic only: no caller-supplied host, symbol, code or query.
    if (path.startsWith('/v1/tsetmc/folad/')) {
      const role = path.slice('/v1/tsetmc/folad/'.length);
      if (!Object.hasOwn(TSETMC_TARGETS, role) || requestUrl.search) {
        return json(res, 400, { error: 'INVALID_TSETMC_FIXED_TARGET' }, common);
      }
      const sourceUrl = TSETMC_ORIGIN + TSETMC_TARGETS[role];
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 12_000);
      try {
        const upstream = await fetchImpl(sourceUrl, {
          method: 'GET', cache: 'no-store', redirect: 'error', signal: controller.signal,
          headers: { Accept: 'application/json' }
        });
        if (upstream.status === 401 || upstream.status === 403 || upstream.status === 429) {
          return json(res, upstream.status, { error: 'TSETMC_ACCESS_DENIED_OR_RATE_LIMITED', upstreamStatus: upstream.status }, common);
        }
        if (upstream.status !== 200 || upstream.redirected === true ||
            (upstream.url && upstream.url !== sourceUrl)) {
          return json(res, 502, { error: 'TSETMC_UPSTREAM_UNVERIFIED', upstreamStatus: upstream.status }, common);
        }
        const contentType = upstream.headers.get('content-type') || '';
        if (!/json/i.test(contentType)) return json(res, 502, { error: 'TSETMC_NON_JSON_RESPONSE' }, common);
        let sizeError = 'TSETMC_RESPONSE_TOO_LARGE_OR_EMPTY';
        const bytes = await boundedBytes(upstream, MAX_SEARCH_BYTES, reason => { sizeError = 'TSETMC_' + reason; });
        if (!bytes) return json(res, 502, { error: sizeError }, common);
        try { JSON.parse(bytes.toString('utf8')); }
        catch { return json(res, 502, { error: 'TSETMC_INVALID_JSON' }, common); }
        res.writeHead(200, relayHeaders(sourceUrl, 200, 'application/json', {
          'x-sahamban-relay-source': 'TSETMC_DIRECT',
          'x-sahamban-relay-payload-sha256': createHash('sha256').update(bytes).digest('hex'),
          'content-length': String(bytes.length)
        }));
        res.end(bytes);
      } catch (error) {
        const timedOut = error?.name === 'AbortError' || error?.name === 'TimeoutError';
        return json(res, timedOut ? 504 : 502, {
          error: timedOut ? 'TSETMC_UPSTREAM_TIMEOUT' : 'TSETMC_UPSTREAM_NETWORK_ERROR'
        }, common);
      } finally { clearTimeout(timer); }
      return;
    }

    // Fixed advertised HTML pages only; return inert bytes, never execute HTML.
    if (path.startsWith('/v1/codal/1502445/') || path.startsWith('/v1/codal/old-attachments/') || path.startsWith('/v1/codal/registration-attachments/')) {
      const registration = path.startsWith('/v1/codal/registration-attachments/');
      const old = path.startsWith('/v1/codal/old-attachments/');
      const prefix = registration ? '/v1/codal/registration-attachments/' : old ? '/v1/codal/old-attachments/' : '/v1/codal/1502445/';
      const allowed = registration ? CODAL_FOLAD_REGISTRATION_ATTACHMENT_PAGES : old ? CODAL_OLD_ATTACHMENT_PAGES : CODAL_1502445_PAGES;
      const role = path.slice(prefix.length);
      if (!Object.hasOwn(allowed, role) || requestUrl.search) {
        return json(res, 400, {error:'INVALID_CODAL_FIXED_PAGE'}, common);
      }
      const sourceUrl = allowed[role];
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 15_000);
      try {
        const upstream = await fetchImpl(sourceUrl, {
          method:'GET', cache:'no-store', redirect:'error', signal:controller.signal,
          headers:{Accept:'text/html, application/xhtml+xml'}
        });
        if ([401,403,429].includes(upstream.status)) {
          return json(res,upstream.status,{error:'CODAL_ACCESS_DENIED_OR_RATE_LIMITED'},common);
        }
        if (upstream.status !== 200 || upstream.redirected === true ||
            (upstream.url && upstream.url !== sourceUrl)) {
          return json(res,502,{error:'CODAL_FIXED_PAGE_UPSTREAM_UNVERIFIED',upstreamStatus:upstream.status},common);
        }
        const type = (upstream.headers.get('content-type')||'').split(';')[0].trim().toLowerCase();
        if (!['text/html','application/xhtml+xml'].includes(type)) {
          return json(res,502,{error:'CODAL_FIXED_PAGE_CONTENT_TYPE'},common);
        }
        const bytes = await boundedBytes(upstream,MAX_SEARCH_BYTES);
        if (!bytes) return json(res,502,{error:'CODAL_FIXED_PAGE_SIZE'},common);
        res.writeHead(200,relayHeaders(sourceUrl,200,'application/octet-stream',{
          'content-length':String(bytes.length),
          'content-disposition':'attachment; filename="codal-'+(registration?'registration-':old?'old-':'1502445-')+role+'.html"',
          'x-sahamban-relay-original-content-type':type,
          'x-sahamban-relay-payload-sha256':createHash('sha256').update(bytes).digest('hex'),
          'content-security-policy':"default-src 'none'; sandbox"
        }));
        res.end(bytes);
      } catch {
        return json(res,502,{error:'CODAL_FIXED_PAGE_NETWORK_ERROR'},common);
      } finally {clearTimeout(timer);}
      return;
    }

    if (path === '/v1/codal/search') {
      const upstreamUrl = buildSearchUrl(requestUrl.searchParams);
      if (!upstreamUrl) return json(res, 400, { error: 'INVALID_CODAL_SEARCH_QUERY' }, common);
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 12_000);
      try {
        const upstream = await fetchImpl(upstreamUrl, {
          method: 'GET', cache: 'no-store', redirect: 'error', signal: controller.signal,
          headers: { Accept: 'application/json, application/xml, text/xml;q=0.9' }
        });
        if (upstream.status === 401 || upstream.status === 403) {
          return json(res, upstream.status, { error: 'CODAL_ACCESS_DENIED', upstreamStatus: upstream.status }, common);
        }
        if (upstream.status === 429) return json(res, 429, { error: 'CODAL_RATE_LIMITED' }, common);
        if (upstream.redirected === true || (upstream.url && upstream.url !== upstreamUrl.href)) {
          return json(res, 502, { error: 'CODAL_UPSTREAM_REDIRECT_REJECTED' }, common);
        }
        if (!upstream.ok) return json(res, 502, {
          error: 'CODAL_UPSTREAM_HTTP_ERROR', upstreamStatus: upstream.status
        }, common);
        const contentType = (upstream.headers.get('content-type') || '').slice(0, 160);
        const isJson = /json/i.test(contentType);
        const isXml = /(?:application|text)\/(?:[\w.+-]*\+)?xml/i.test(contentType);
        if (!isJson && !isXml) return json(res, 502, { error: 'CODAL_RESPONSE_UNVERIFIED' }, common);
        const bytes = await boundedBytes(upstream, MAX_SEARCH_BYTES);
        if (!bytes) return json(res, 502, { error: 'CODAL_RESPONSE_TOO_LARGE_OR_EMPTY' }, common);
        const raw = bytes.toString('utf8');
        if (isJson) {
          let parsed;
          try { parsed = JSON.parse(raw); } catch { return json(res, 502, { error: 'CODAL_INVALID_JSON' }, common); }
          if (!parsed || !Array.isArray(parsed.Letters) || !Number.isFinite(Number(parsed.Total))) {
            return json(res, 502, { error: 'CODAL_INVALID_SCHEMA' }, common);
          }
        } else if (!/<(?:[\w.-]+:)?SearchReportListDto(?:\s|>)/i.test(raw) &&
                   !/<(?:[\w.-]+:)?CodalLetterHeaderDto(?:\s|>)/i.test(raw)) {
          return json(res, 502, { error: 'CODAL_INVALID_XML_SCHEMA' }, common);
        }
        res.writeHead(200, relayHeaders(upstreamUrl.href, upstream.status, contentType, {
          'content-length': String(bytes.length)
        }));
        res.end(bytes);
      } catch (error) {
        const timedOut = error?.name === 'AbortError' || error?.name === 'TimeoutError';
        return json(res, timedOut ? 504 : 502, {
          error: timedOut ? 'CODAL_UPSTREAM_TIMEOUT' : 'CODAL_UPSTREAM_NETWORK_ERROR'
        }, common);
      } finally {
        clearTimeout(timer);
      }
      return;
    }

    if (path === '/v1/codal/document') {
      if (requestUrl.searchParams.getAll('url').length !== 1 ||
          [...requestUrl.searchParams.keys()].some(key => key !== 'url')) {
        return json(res, 400, { error: 'INVALID_CODAL_DOCUMENT_QUERY' }, common);
      }
      const sourceUrl = officialDocumentUrl(requestUrl.searchParams.get('url'));
      if (!sourceUrl) return json(res, 400, { error: 'CODAL_DOCUMENT_URL_NOT_ALLOWED' }, common);
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 25_000);
      try {
        const upstream = await fetchImpl(sourceUrl, {
          method: 'GET', cache: 'no-store', redirect: 'error', signal: controller.signal,
          headers: { Accept: 'application/pdf, image/jpeg, image/pjpeg, application/vnd.ms-excel, application/vnd.openxmlformats-officedocument.spreadsheetml.sheet, application/octet-stream' }
        });
        if (upstream.status === 401 || upstream.status === 403) {
          return json(res, upstream.status, { error: 'CODAL_ACCESS_DENIED', upstreamStatus: upstream.status }, common);
        }
        if (upstream.status === 429) return json(res, 429, { error: 'CODAL_RATE_LIMITED' }, common);
        if (!upstream.ok || upstream.redirected === true ||
            (upstream.url && upstream.url !== sourceUrl)) {
          return json(res, 502, { error: 'CODAL_DOCUMENT_UPSTREAM_UNVERIFIED', upstreamStatus: upstream.status }, common);
        }
        const contentType = (upstream.headers.get('content-type') || '').slice(0, 160);
        if (/text\/html|application\/json|application\/xml/i.test(contentType)) {
          return json(res, 502, { error: 'CODAL_DOCUMENT_CONTENT_TYPE_UNVERIFIED' }, common);
        }
        const bytes = await boundedBytes(upstream, MAX_DOCUMENT_BYTES);
        if (!bytes) return json(res, 502, { error: 'CODAL_DOCUMENT_SIZE_INVALID' }, common);
        const format = documentFormat(bytes);
        if (!format) return json(res, 502, {
          error: 'CODAL_DOCUMENT_FORMAT_UNRECOGNIZED',
          diagnostic: {
            upstreamContentType: contentType.slice(0, 80),
            byteCount: bytes.length,
            signatureHex: bytes.subarray(0, 16).toString('hex')
          }
        }, common);
        const sha256 = createHash('sha256').update(bytes).digest('hex');
        const mime = format === 'PDF' ? 'application/pdf' :
          format === 'JPEG' ? 'image/jpeg' :
          format === 'XLS' ? 'application/vnd.ms-excel' :
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
        res.writeHead(200, relayHeaders(sourceUrl, upstream.status, mime, {
          'content-length': String(bytes.length),
          'content-disposition': 'attachment; filename="codal-original.' + format.toLowerCase() + '"',
          'x-sahamban-relay-document-format': format,
          'x-sahamban-relay-document-sha256': sha256
        }));
        res.end(bytes);
      } catch (error) {
        const timedOut = error?.name === 'AbortError' || error?.name === 'TimeoutError';
        return json(res, timedOut ? 504 : 502, {
          error: timedOut ? 'CODAL_DOCUMENT_TIMEOUT' : 'CODAL_DOCUMENT_NETWORK_ERROR'
        }, common);
      } finally {
        clearTimeout(timer);
      }
      return;
    }

    return json(res, 404, { error: 'NOT_FOUND' }, common);
  };
}

export { createHandler, buildSearchUrl, officialDocumentUrl, documentFormat, pdfHeaderOffset };

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const token = process.env.CODAL_RELAY_TOKEN;
  if (typeof token !== 'string' || token.length < TOKEN_MIN_LENGTH) {
    process.stderr.write('CODAL_RELAY_TOKEN is missing or too short; refusing to start.\n');
    process.exit(1);
  }
  const port = Number(process.env.PORT || 8080);
  if (!Number.isSafeInteger(port) || port < 1 || port > 65535) {
    process.stderr.write('PORT is invalid.\n');
    process.exit(1);
  }
  createServer(createHandler({ token })).listen(port, '0.0.0.0', () => {
    process.stdout.write('Sahamban CODAL relay listening on port ' + port + '\n');
  });
}
