'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const {renderConfig}=require('../server/generate-pilot-deploy-config.cjs');
const id='7f425708-34cb-4d82-aeff-890123456789';
test('pilot deploy config is exact, non-secret and paid orders remain disabled',()=>{
 const str=renderConfig(id);
 for(const s of ['name = "sahamban-pro-pilot"','binding = "SAHAMBAN_DB"',
  'database_name = "sahamban-pilot"','database_id = "'+id+'"',
  'workers_dev = true','preview_urls = false','PILOT_ORDERS_ENABLED = "false"',
  'PREPAID_ORDERS_ENABLED = "false"',
  'PWA_ORIGIN = "https://raminhashemi1.github.io"',
  'name = "TSETMC_RATE_LIMITER"',
  'namespace_id = "1436179437"',
  'limit = 120',
  'period = 60'])assert.ok(str.includes(s),s);
 assert.doesNotMatch(str,/AUTH_HMAC_SECRET|API_TOKEN|PILOT_ANNUAL_PRICE_RIAL/);
});
test('rejects placeholder, injection, missing and invalid database identifiers',()=>{
 for(const bad of [undefined,'',null,'REPLACE_WITH_REAL_D1_DATABASE_ID',
  '00000000-0000-0000-0000-000000000000',12,
  id+'\nPILOT_ORDERS_ENABLED = "true"'])assert.throws(()=>renderConfig(bad),/INVALID_DATABASE_ID/);
});
test('manual release never triggers from push, requires approval and locked variables',()=>{
 const s=fs.readFileSync('.github/workflows/cloudflare-pilot-deploy.yml','utf8');
 assert.match(s,/workflow_dispatch:/);
 assert.doesNotMatch(s,/\n  push:|\n  pull_request:/);
 for(const required of ['DEPLOY_PILOT_NO_PAYMENTS','environment: cloudflare-pilot',
  'secrets.CLOUDFLARE_API_TOKEN','vars.CLOUDFLARE_ACCOUNT_ID',
  'vars.SAHAMBAN_D1_DATABASE_ID','wrangler d1 execute','--remote',
  'd1-prepaid-migration.sql','/user/tokens/verify',
  "steps.schema.outputs.mode == 'first_install'",'Remote D1 has incomplete schema',
  'Confirm live Worker rejects unauthenticated access and checkout',
  'Verify live TSETMC data through the proxy and capture private Worker diagnostics',
  '--sampling-rate 0.99',
  '/api/v1/public/tsetmc?resource=instrument-search&symbol=',
  'response.status!==200','instrumentSearch.length===0',
  'wrangler deploy --config server/wrangler.deploy.toml'])assert.ok(s.includes(required),required);
});


test('read-only Worker diagnostic compares both fixed CDNs and captures the deployed Worker tail without deployment',()=>{
 const s=fs.readFileSync('.github/workflows/cloudflare-worker-upstream-diagnostic.yml','utf8');
 assert.match(s,/workflow_dispatch:/);
 assert.match(s,/environment: cloudflare-pilot/);
 assert.ok(!s.includes('\\${{'));
 assert.match(s,/wrangler tail/);
 assert.match(s,/--sampling-rate 0\.99/);
 assert.match(s,/api\/v1\/health/);
 assert.match(s,/cdn\.tsetmc\.com/);
 assert.match(s,/cdn10\.tsetmc\.com/);
 assert.match(s,/redirect:'manual'/);
 assert.match(s,/cloudflare-worker-upstream-diagnostic-v2/);
 assert.doesNotMatch(s,/wrangler deploy|wrangler d1 execute|wrangler secret put/);
 const deploy=fs.readFileSync('.github/workflows/cloudflare-pilot-deploy.yml','utf8');
 assert.match(deploy,/const chunks=\[\]/);
 assert.match(deploy,/parsedEvents/);
 assert.match(deploy,/scriptVersionId/);
});
