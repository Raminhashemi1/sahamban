'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  DOCS_URL, sameOriginUrl, extractLinkedAssets, extractSpecUrls,
  classifyNetworkError, summarizeSpec
} = require('./tsetmc-official-rest-discovery-v1.cjs');

test('only HTTPS resources on the official TSETMC API documentation origin are accepted', () => {
  assert.equal(sameOriginUrl('/swagger/v1/swagger.json'), 'https://api.tsetmc.com/swagger/v1/swagger.json');
  assert.equal(sameOriginUrl('https://api.tsetmc.com/docs/app.js'), 'https://api.tsetmc.com/docs/app.js');
  assert.equal(sameOriginUrl('https://evil.example/swagger.json'), null);
  assert.equal(sameOriginUrl('http://api.tsetmc.com/swagger.json'), null);
  assert.equal(sameOriginUrl('https://api.tsetmc.com.evil.example/swagger.json'), null);
  assert.equal(sameOriginUrl('https://user:pass@api.tsetmc.com/swagger.json'), null);
  assert.equal(new URL(DOCS_URL).origin, 'https://api.tsetmc.com');
});

test('linked JavaScript and JSON assets are discovered only from same-origin HTML attributes', () => {
  const html = '<html><script src="/docs/swagger-initializer.js"></script>' +
    '<script src="https://evil.example/payload.js"></script>' +
    '<link href="/openapi.json" rel="preload">' +
    '<script src="/styles.css"></script></html>';
  assert.deepEqual(extractLinkedAssets(html), [
    'https://api.tsetmc.com/docs/swagger-initializer.js',
    'https://api.tsetmc.com/openapi.json'
  ]);
});

test('OpenAPI specification URLs are extracted from documented UI configuration only on the official origin', () => {
  const source = 'const ui = SwaggerUIBundle({ url: "/swagger/v1/swagger.json" }); ' +
    'const evil = "https://evil.example/openapi.json";';
  assert.deepEqual(extractSpecUrls(source), ['https://api.tsetmc.com/swagger/v1/swagger.json']);
});

test('relevant official REST operations expose their exact documented paths and parameter names', () => {
  const spec = {
    openapi: '3.0.1',
    info: { title: 'TSETMC REST', version: '1.0' },
    servers: [{ url: 'https://api.tsetmc.com' }],
    paths: {
      '/api/instruments/search': {
        get: { operationId: 'InstrumentSearch', summary: 'Search instrument by symbol',
          parameters: [{ name: 'symbol', in: 'query', required: true, schema: { type: 'string' } }] }
      },
      '/api/quotes/{insCode}': {
        get: { operationId: 'ClosingPriceInfo', summary: 'Get current quote',
          parameters: [{ name: 'insCode', in: 'path', required: true, schema: { type: 'string' } }] }
      },
      '/api/history/{insCode}': {
        get: { operationId: 'DailyHistory', summary: 'Get daily history',
          parameters: [{ name: 'insCode', in: 'path', required: true, schema: { type: 'string' } }] }
      },
      '/api/auth/login': { post: { operationId: 'Login', summary: 'Login' } }
    }
  };
  const result = summarizeSpec(spec);
  assert.equal(result.pathCount, 4);
  assert.equal(result.instrumentSearch[0].path, '/api/instruments/search');
  assert.equal(result.instrumentSearch[0].parameters[0].name, 'symbol');
  assert.equal(result.quote[0].operationId, 'ClosingPriceInfo');
  assert.equal(result.history[0].operationId, 'DailyHistory');
  assert.equal(result.relevantOperationCount, 3);
});

test('DNS, TLS and connection timeout failures are classified without raw exception messages', () => {
  assert.equal(classifyNetworkError(new TypeError('fetch failed', { cause: { code: 'EAI_AGAIN' } })), 'DNS');
  assert.equal(classifyNetworkError(Object.assign(new Error('TLS'), { code: 'ERR_TLS_CERT_ALTNAME_INVALID' })), 'TLS');
  assert.equal(classifyNetworkError(Object.assign(new Error('timeout'), { cause: { code: 'UND_ERR_CONNECT_TIMEOUT' } })), 'CONNECT_TIMEOUT');
});
