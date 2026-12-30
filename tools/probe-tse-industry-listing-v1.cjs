'use strict';

const crypto = require('node:crypto');
const { TextDecoder } = require('node:util');

const SCHEMA = 'sahamban.tse-industry-official-listing-probe.v1';
const OFFICIAL_LISTING_URL = 'https://new.tse.ir/listing.html';
const ROOT_DOMAIN = 'tse.ir';
const MAX_REDIRECTS = 3;
const MAX_RESPONSE_BYTES = 2 * 1024 * 1024;
const DEFAULT_TIMEOUT_MS = 15000;
const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308]);
const HTML_CONTENT_TYPES = new Set(['text/html', 'application/xhtml+xml']);
const USAGE = [
  'Usage:',
  '  node tools/probe-tse-industry-listing-v1.cjs',
  '',
  'Performs one read-only GET of the TSE listing page historically referenced by the TSE channel.',
  'Only HTTPS URLs on the tse.ir domain are followed, with at most three redirects.',
  'The response is size-bounded and summarized; raw HTML is never printed or persisted.',
  'No cookies, credentials, POST requests, automated schedule, or history-ledger writes are used.',
  '',
  'Run from a network that can reach the TSE website. The result is a diagnostic, not source authentication.'
].join('\n');

function isAllowedHost(hostname) {
  const host = String(hostname || '').toLowerCase();
  return host === ROOT_DOMAIN || host.endsWith('.' + ROOT_DOMAIN);
}

function safeOfficialUrl(value, base) {
  let url;
  try {
    url = new URL(value, base);
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' || !isAllowedHost(url.hostname) ||
      url.username || url.password || (url.port && url.port !== '443')) {
    return null;
  }
  url.hash = '';
  return url;
}

function safeDisplayUrl(value) {
  const url = safeOfficialUrl(value);
  return url ? url.origin + url.pathname : null;
}

function headerValue(headers, name, maxLength = 200) {
  const value = headers && typeof headers.get === 'function' ? headers.get(name) : null;
  if (typeof value !== 'string') return null;
  return value.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, maxLength) || null;
}

function decodeHtmlText(value) {
  return String(value || '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&#(\d+);/g, (_, n) => {
      const code = Number(n);
      return code >= 0 && code <= 0x10ffff ? String.fromCodePoint(code) : ' ';
    })
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => {
      const code = Number.parseInt(n, 16);
      return code >= 0 && code <= 0x10ffff ? String.fromCodePoint(code) : ' ';
    })
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 200);
}

function getAttribute(tag, name) {
  const value = String(tag);
  const doubleQuoted = value.match(new RegExp(name + '\\\\s*=\\\\s*"([^"]*)"', 'i'));
  if (doubleQuoted) return doubleQuoted[1];
  const singleQuoted = value.match(new RegExp(name + "\\\\s*=\\\\s*'([^']*)'", 'i'));
  if (singleQuoted) return singleQuoted[1];
  const unquoted = value.match(new RegExp(name + '\\\\s*=\\\\s*([^\\\\s>]+)', 'i'));
  return unquoted ? unquoted[1] : null;
}
function extractHtmlSignals(html, baseUrl) {
  const titleMatch = html.match(/<title\b[^>]*>([\s\S]*?)<\/title\s*>/i);
  const htmlTag = html.match(/<html\b[^>]*>/i)?.[0] || '';
  const lang = getAttribute(htmlTag, 'lang');
  const metaTags = [...html.matchAll(/<meta\b[^>]*>/gi)].map(match => match[0]);
  let generator = null;
  for (const tag of metaTags) {
    if ((getAttribute(tag, 'name') || '').toLowerCase() === 'generator') {
      generator = decodeHtmlText(getAttribute(tag, 'content'));
      break;
    }
  }
  let canonicalUrl = null;
  for (const tag of [...html.matchAll(/<link\b[^>]*>/gi)].map(match => match[0])) {
    if ((getAttribute(tag, 'rel') || '').toLowerCase().split(/\s+/).includes('canonical')) {
      const href = getAttribute(tag, 'href');
      const canonical = href ? safeOfficialUrl(href, baseUrl) : null;
      canonicalUrl = canonical ? canonical.origin + canonical.pathname : null;
      break;
    }
  }
  const headerCells = [...html.matchAll(/<th\b[^>]*>([\s\S]*?)<\/th\s*>/gi)]
    .slice(0, 40)
    .map(match => decodeHtmlText(match[1]))
    .filter(Boolean);
  const scriptPaths = [];
  const externalScriptHosts = new Set();
  for (const match of html.matchAll(/<script\b[^>]*>/gi)) {
    const src = getAttribute(match[0], 'src');
    if (!src || scriptPaths.length >= 40) continue;
    const scriptUrl = safeOfficialUrl(src, baseUrl);
    if (scriptUrl) {
      scriptPaths.push(scriptUrl.pathname);
    } else {
      try {
        const parsed = new URL(src, baseUrl);
        if (parsed.protocol === 'https:' && parsed.hostname) externalScriptHosts.add(parsed.hostname.toLowerCase());
      } catch {}
    }
  }
  const uniqueHeaders = [...new Set(headerCells)].slice(0, 20);
  return {
    title: titleMatch ? decodeHtmlText(titleMatch[1]) : null,
    language: lang ? lang.slice(0, 24) : null,
    generator,
    canonicalUrl,
    tableCount: (html.match(/<table\b/gi) || []).length,
    rowTagCount: (html.match(/<tr\b/gi) || []).length,
    headerCellCount: (html.match(/<th\b/gi) || []).length,
    tableHeaders: uniqueHeaders,
    anchorCount: (html.match(/<a\b/gi) || []).length,
    scriptCount: (html.match(/<script\b/gi) || []).length,
    sameDomainScriptPaths: scriptPaths,
    externalScriptHosts: [...externalScriptHosts].sort().slice(0, 20),
    hasIndustryKeyword: /صنعت|گروه صنعت|industry/i.test(html),
    hasSymbolKeyword: /نماد|symbol/i.test(html),
    hasCompanyKeyword: /شرکت|company/i.test(html),
    hasApiPathHint: /\/api\//i.test(html),
    hasMarketWatchCashHint: /MarketWatchCash/i.test(html),
    frameworkHints: {
      angular: /ng-app|angular\.js/i.test(html),
      react: /react(?:-dom)?(?:\.min)?\.js|__REACT_DEVTOOLS_GLOBAL_HOOK__/i.test(html),
      vue: /vue(?:\.runtime)?(?:\.min)?\.js|data-v-[a-f0-9]+/i.test(html),
      next: /__NEXT_DATA__/i.test(html)
    }
  };
}

async function readBoundedBody(response, maxBytes) {
  const declaredLength = headerValue(response.headers, 'content-length', 32);
  if (declaredLength && /^\d+$/.test(declaredLength) && Number(declaredLength) > maxBytes) {
    try { await response.body?.cancel(); } catch {}
    throw new Error('RESPONSE_TOO_LARGE');
  }
  if (!response.body) return Buffer.alloc(0);
  const chunks = [];
  let total = 0;
  try {
    for await (const chunk of response.body) {
      const buffer = Buffer.from(chunk);
      total += buffer.length;
      if (total > maxBytes) {
        try { await response.body.cancel(); } catch {}
        throw new Error('RESPONSE_TOO_LARGE');
      }
      chunks.push(buffer);
    }
  } catch (error) {
    if (error && error.message === 'RESPONSE_TOO_LARGE') throw error;
    throw new Error('RESPONSE_READ_FAILED');
  }
  return Buffer.concat(chunks, total);
}

function baseReport(status, fields = {}) {
  return {
    schema: SCHEMA,
    status,
    sourceUrl: OFFICIAL_LISTING_URL,
    sourceStatus: 'OFFICIAL_TSE_LISTING_REFERENCE_ONLY_CURRENT_CONTENT_UNVERIFIED',
    checkedAt: new Date().toISOString(),
    redirects: [],
    response: null,
    page: null,
    requestPolicy: {
      method: 'GET',
      httpsOnly: true,
      allowedHostSuffix: ROOT_DOMAIN,
      maxRedirects: MAX_REDIRECTS,
      maxResponseBytes: MAX_RESPONSE_BYTES,
      cookiesSent: false,
      credentialsSent: false,
      rawHtmlEmitted: false,
      rawHtmlPersisted: false
    },
    automatedIngestionEnabled: false,
    historyAppendAllowed: false,
    peerUniverseEligible: false,
    tradingSignalsEnabled: false,
    ...fields
  };
}

async function probeOfficialListing(options = {}) {
  const fetchImpl = options.fetchImpl || globalThis.fetch;
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const maxBytes = options.maxBytes ?? MAX_RESPONSE_BYTES;
  if (typeof fetchImpl !== 'function') return baseReport('FETCH_UNAVAILABLE');
  if (!Number.isSafeInteger(timeoutMs) || timeoutMs < 1000 || timeoutMs > 60000) {
    return baseReport('INVALID_TIMEOUT');
  }
  if (!Number.isSafeInteger(maxBytes) || maxBytes < 1024 || maxBytes > MAX_RESPONSE_BYTES) {
    return baseReport('INVALID_RESPONSE_LIMIT');
  }
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  const redirects = [];
  let current = safeOfficialUrl(OFFICIAL_LISTING_URL);
  if (!current) {
    clearTimeout(timeout);
    return baseReport('CONFIGURED_SOURCE_URL_INVALID');
  }
  try {
    for (let redirectCount = 0; ; redirectCount += 1) {
      let response;
      try {
        response = await fetchImpl(current.href, {
          method: 'GET',
          redirect: 'manual',
          cache: 'no-store',
          credentials: 'omit',
          referrerPolicy: 'no-referrer',
          signal: controller.signal,
          headers: {
            Accept: 'text/html,application/xhtml+xml;q=0.9',
            'Accept-Language': 'fa-IR,fa;q=0.9,en;q=0.7',
            'User-Agent': 'Sahamban-TSE-Listing-Probe/1.0'
          }
        });
      } catch (error) {
        return baseReport(controller.signal.aborted ? 'NETWORK_TIMEOUT' : 'NETWORK_REQUEST_FAILED', {
          redirects,
          errorType: error && typeof error.name === 'string' ? error.name.slice(0, 80) : 'UNKNOWN'
        });
      }
      if (!response || !Number.isInteger(response.status)) {
        return baseReport('INVALID_FETCH_RESPONSE', { redirects });
      }
      if (response.url) {
        const actualUrl = safeOfficialUrl(response.url);
        if (!actualUrl || actualUrl.href !== current.href) {
          try { await response.body?.cancel(); } catch {}
          return baseReport('AUTOMATIC_OR_UNSAFE_REDIRECT_DETECTED', { redirects });
        }
      }
      if (REDIRECT_STATUSES.has(response.status)) {
        const location = headerValue(response.headers, 'location', 2048);
        try { await response.body?.cancel(); } catch {}
        if (!location) return baseReport('REDIRECT_LOCATION_MISSING', { redirects });
        if (redirectCount >= MAX_REDIRECTS) return baseReport('REDIRECT_LIMIT_EXCEEDED', { redirects });
        const next = safeOfficialUrl(location, current);
        if (!next) return baseReport('UNSAFE_REDIRECT_TARGET', { redirects });
        redirects.push({ status: response.status, from: current.origin + current.pathname, to: next.origin + next.pathname });
        current = next;
        continue;
      }
      const contentType = headerValue(response.headers, 'content-type', 160);
      let body;
      try {
        body = await readBoundedBody(response, maxBytes);
      } catch (error) {
        return baseReport(error.message === 'RESPONSE_TOO_LARGE' ? 'RESPONSE_TOO_LARGE' : (controller.signal.aborted ? 'NETWORK_TIMEOUT' : 'RESPONSE_READ_FAILED'), {
          redirects,
          response: { status: response.status, contentType, finalUrl: current.origin + current.pathname }
        });
      }
      const responseSummary = {
        status: response.status,
        contentType,
        byteLength: body.length,
        bodySha256: crypto.createHash('sha256').update(body).digest('hex'),
        hashScope: 'FETCH_DECODED_ENTITY_BODY_BYTES',
        finalUrl: current.origin + current.pathname,
        lastModified: headerValue(response.headers, 'last-modified', 120),
        etag: headerValue(response.headers, 'etag', 200),
        cacheControl: headerValue(response.headers, 'cache-control', 200),
        date: headerValue(response.headers, 'date', 120)
      };
      if (response.status < 200 || response.status >= 300) {
        return baseReport('HTTP_NON_SUCCESS', { redirects, response: responseSummary });
      }
      const mediaType = (contentType || '').split(';', 1)[0].trim().toLowerCase();
      if (!HTML_CONTENT_TYPES.has(mediaType)) {
        return baseReport('UNEXPECTED_CONTENT_TYPE', { redirects, response: responseSummary });
      }
      if (body.length === 0) return baseReport('EMPTY_HTML_BODY', { redirects, response: responseSummary });
      let html;
      try {
        html = new TextDecoder('utf-8', { fatal: true }).decode(body);
      } catch {
        return baseReport('HTML_INVALID_UTF8', { redirects, response: responseSummary });
      }
      return baseReport('OFFICIAL_PAGE_CAPTURED_REVIEW_ONLY', {
        redirects,
        response: responseSummary,
        page: extractHtmlSignals(html, current.href)
      });
    }
  } finally {
    clearTimeout(timeout);
  }
}

function parseArgs(argv) {
  if (!Array.isArray(argv)) throw new Error('ARGUMENTS_ARRAY_REQUIRED');
  if (argv.length === 0) return { help: false };
  if (argv.length === 1 && (argv[0] === '--help' || argv[0] === '-h')) return { help: true };
  throw new Error('NO_ARGUMENTS_SUPPORTED');
}

function exitCodeForReport(report) {
  return report && report.status === 'OFFICIAL_PAGE_CAPTURED_REVIEW_ONLY' ? 0 : 1;
}

async function main(argv, io = process, fetchImpl = globalThis.fetch) {
  let args;
  try {
    args = parseArgs(argv);
  } catch (error) {
    io.stderr.write(JSON.stringify({ status: 'INVALID_ARGUMENTS', error: error.message }) + '\n');
    return 2;
  }
  if (args.help) {
    io.stdout.write(USAGE + '\n');
    return 0;
  }
  const report = await probeOfficialListing({ fetchImpl });
  io.stdout.write(JSON.stringify(report) + '\n');
  return exitCodeForReport(report);
}

if (require.main === module) {
  main(process.argv.slice(2)).then(code => { process.exitCode = code; }).catch(() => {
    process.stderr.write(JSON.stringify({ status: 'UNEXPECTED_PROBE_FAILURE' }) + '\n');
    process.exitCode = 1;
  });
}

module.exports = Object.freeze({
  SCHEMA,
  OFFICIAL_LISTING_URL,
  ROOT_DOMAIN,
  MAX_REDIRECTS,
  MAX_RESPONSE_BYTES,
  DEFAULT_TIMEOUT_MS,
  USAGE,
  isAllowedHost,
  safeOfficialUrl,
  extractHtmlSignals,
  readBoundedBody,
  probeOfficialListing,
  parseArgs,
  exitCodeForReport,
  main
});
