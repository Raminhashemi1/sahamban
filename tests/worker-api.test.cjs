'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {webcrypto}=require('node:crypto');
globalThis.crypto ||= webcrypto;
const SECRET='this_is_a_private_random_64_character_test_secret_in_ci_only_2026';
const subject='pilot|account:alpha',origin='https://raminhashemi1.github.io';
const row={user_id:'u1',account_status:'ACTIVE',paid_until:'2099-11-05T07:00:00.000Z',suspended:0,auto_renew_cancelled:0};
function db(value=row){const calls=[];return {calls,prepare(q){calls.push(['sql',q]);return {bind(s){calls.push(['bound',s]);return {async first(){if(value instanceof Error)throw value;return value;}};}};}};}
function enc(x){return Buffer.from(JSON.stringify(x)).toString('base64url');}
async function signedToken(payloadPatch={},headerPatch={}){
 const now=Math.floor(Date.now()/1000);
 const header=enc({alg:'HS256',typ:'JWT',...headerPatch});
 const payload=enc({iss:'sahamban-pilot',aud:'sahamban-api',sub:subject,jti:'unique-pilot-token',iat:now-5,nbf:now-5,exp:now+300,...payloadPatch});
 const input=header+'.'+payload;
 const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(SECRET),{name:'HMAC',hash:'SHA-256'},false,['sign']);
 const signature=Buffer.from(await crypto.subtle.sign('HMAC',key,new TextEncoder().encode(input))).toString('base64url');
 return input+'.'+signature;
}
async function api(){return import('../server/worker-api.mjs');}
function req(token,path='/api/v1/me/entitlement',requestOrigin=origin,method='GET'){
 return new Request('https://worker.example'+path,{method,headers:{...(requestOrigin===null?{}:{Origin:requestOrigin}),...(token?{Authorization:'Bearer '+token}:{})}});
}
function env(DB=db(),TSETMC_RATE_LIMITER={async limit(){return {success:true};}}){return {PWA_ORIGIN:origin,AUTH_HMAC_SECRET:SECRET,SAHAMBAN_DB:DB,TSETMC_RATE_LIMITER};}
test('verified pilot JWT reads only account-bound entitlement via prepared D1 query',async()=>{
 const worker=(await api()).default,storage=db();
 const reply=await worker.fetch(req(await signedToken()),env(storage));
 assert.equal(reply.status,200);
 assert.equal(reply.headers.get('Access-Control-Allow-Origin'),origin);
 assert.match(reply.headers.get('Cache-Control'),/no-store/);
 assert.equal((await reply.json()).proEnabled,true);
 assert.deepEqual(storage.calls[1],['bound',subject]);
 assert.match(storage.calls[0][1],/WHERE u.auth_subject=\?/);
 assert.match(storage.calls[0][1],/LEFT JOIN prepaid_subscription_entitlements pe/);
});
test('missing/forged/expired/wrong issuer/wrong algorithm/long tokens all fail closed',async()=>{
 const worker=(await api()).default;
 const good=await signedToken();
 const invalid=[null,good.slice(0,-2)+'xx',await signedToken({exp:Math.floor(Date.now()/1000)-1}),
  await signedToken({aud:'someone-else'}),await signedToken({iss:'fake'}),
  await signedToken({exp:Math.floor(Date.now()/1000)+7200}),await signedToken({sub:'bad space'}),
  await signedToken({}, {alg:'none'}),await signedToken({}, {crit:'b64'}),
  'invalid','x'.repeat(6000)];
 for(const token of invalid){const storage=db();const response=await worker.fetch(req(token),env(storage));assert.equal(response.status,401);assert.equal(storage.calls.length,0);}
});
test('cross-origin CORS and query spoofing blocked before entitlement lookup',async()=>{
 const worker=(await api()).default,token=await signedToken();
 for(const request of [req(token,'/api/v1/me/entitlement','https://evil.example'),req(token,'/api/v1/me/entitlement?user=u2')]){
  const storage=db(),result=await worker.fetch(request,env(storage));assert.ok([400,403].includes(result.status));assert.equal(storage.calls.length,0);
 }
 const preflight=await worker.fetch(new Request('https://worker.example/api/v1/me/entitlement',{method:'OPTIONS',headers:{Origin:origin}}),env());
 assert.equal(preflight.status,204);
 assert.equal(preflight.headers.get('Access-Control-Allow-Origin'),origin);
});
test('no DB, suspended, expired, bad status, invalid expiration or DB failures deny paid access',async()=>{
 const worker=(await api()).default,token=await signedToken();
 const cases=[[undefined,503], [null,403],[{...row,suspended:1},403],[{...row,paid_until:'2020-01-01T00:00:00.000Z'},403],
  [{...row,account_status:'CLOSED'},403],[{...row,paid_until:'2026-02-30T00:00:00.000Z'},503],
  [{...row,auto_renew_cancelled:'0'},503],[new Error('down'),503]];
 for(const [data,status] of cases){
  const storage=data===undefined?undefined:db(data),e=env(storage);
  if(data===undefined)e.SAHAMBAN_DB=undefined;
  const reply=await worker.fetch(req(token),e);
  assert.equal(reply.status,status);
  assert.equal((await reply.json()).proEnabled,false);
 }
});
test('health only advertises disabled payments; unsupported methods and routes never accept checkout',async()=>{
 const worker=(await api()).default;
 const health=await worker.fetch(req(null,'/api/v1/health'),env());
 assert.deepEqual(await health.json(),{status:'prototype',paymentsEnabled:false,checkoutEnabled:false});
 assert.equal((await worker.fetch(req(null,'/api/v1/checkout'),env())).status,404);
 assert.equal((await worker.fetch(req(null,'/api/v1/me/entitlement',origin,'POST'),env())).status,405);
});


test('prepaid order route is disabled by default and requires pilot-authenticated identity',async()=>{
 const worker=(await api()).default,token=await signedToken();
 const disabled=await worker.fetch(new Request('https://worker.example/api/v1/me/prepaid-orders',{
  method:'POST',headers:{Origin:origin,Authorization:'Bearer '+token,'Content-Type':'application/json'},
  body:JSON.stringify({planId:'SAHAMBAN_PRO_30D'})
 }),env());
 assert.equal(disabled.status,404);
 assert.deepEqual(await disabled.json(),{error:'FEATURE_DISABLED'});
 const unauth=await worker.fetch(new Request('https://worker.example/api/v1/me/prepaid-orders',{
  method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},
  body:JSON.stringify({planId:'SAHAMBAN_PRO_30D'})
 }),{...env(),PREPAID_ORDERS_ENABLED:'true'});
 assert.equal(unauth.status,401);
});

test('prepaid order route accepts only a plan ID and takes price and order ID from server',async()=>{
 const worker=(await api()).default,token=await signedToken(),calls=[];
 const storage={prepare(sql){calls.push({sql,values:null});return {bind(...values){calls.at(-1).values=values;return {
  async run(){return {success:true,meta:{changes:1}}},
  async first(){return null;}
 };}};}};
 const response=await worker.fetch(new Request('https://worker.example/api/v1/me/prepaid-orders',{
  method:'POST',headers:{Origin:origin,Authorization:'Bearer '+token,'Content-Type':'application/json'},
  body:JSON.stringify({planId:'SAHAMBAN_PRO_60D'})
 }),{...env(storage),PREPAID_ORDERS_ENABLED:'true'});
 assert.equal(response.status,201);
 const body=await response.json();
 assert.equal(body.order.amountRial,2850000);
 assert.equal(body.checkoutEnabled,false);
 assert.equal(body.proEnabled,false);
 assert.match(body.order.id,/^ord_[a-f0-9]{32}$/);
 assert.deepEqual(calls[0].values.slice(1,3),['SAHAMBAN_PRO_60D',2850000]);
 assert.match(calls[0].values[3],/^\d{4}-\d{2}-\d{2}T/);
 assert.equal(calls[0].values[4],subject);
 assert.match(calls[0].sql,/u\.auth_subject=\?/);
});

test('prepaid order route rejects unknown fields, client prices and unsupported media types',async()=>{
 const worker=(await api()).default,token=await signedToken();
 for(const [body,type,status] of [
  [JSON.stringify({planId:'SAHAMBAN_PRO_30D',amountRial:1}),'application/json',400],
  [JSON.stringify({planId:'SAHAMBAN_PRO_30D'}),'text/plain',415],
  ['not-json','application/json',400]
 ]){
  const response=await worker.fetch(new Request('https://worker.example/api/v1/me/prepaid-orders',{
   method:'POST',headers:{Origin:origin,Authorization:'Bearer '+token,'Content-Type':type},
   body
  }),{...env({prepare(){throw Error('must not query DB');}}),PREPAID_ORDERS_ENABLED:'true'});
  assert.equal(response.status,status);
 }
});


test('prepaid overview route is disabled by default, private and read only',async()=>{
 const worker=(await api()).default,token=await signedToken();
 const disabled=await worker.fetch(req(token,'/api/v1/me/prepaid-overview'),env());
 assert.equal(disabled.status,404);
 const blocked=await worker.fetch(req(null,'/api/v1/me/prepaid-overview'),{...env(),PREPAID_ORDERS_ENABLED:'true'});
 assert.equal(blocked.status,401);
 const method=await worker.fetch(req(token,'/api/v1/me/prepaid-overview',origin,'POST'),{...env(),PREPAID_ORDERS_ENABLED:'true'});
 assert.equal(method.status,405);
 const accountDB={prepare(sql){return {bind(value){return {
  async first(){return {user_id:'u1',account_status:'ACTIVE',payment_suspended:0,paid_until:'2099-01-12T10:00:00.000Z'};},
  async all(){return {success:true,results:[{id:'order1',plan_id:'SAHAMBAN_PRO_30D',
   amount_rial:1500000,currency:'IRR',state:'SETTLED',created_at:'2026-11-12T10:00:00.000Z',
   settled_at:'2026-11-12T10:05:00.000Z'}]};}
 };}};}};
 const active=await worker.fetch(req(token,'/api/v1/me/prepaid-overview'),{...env(accountDB),PREPAID_ORDERS_ENABLED:'true'});
 assert.equal(active.status,200);
 const info=await active.json();
 assert.equal(info.proEnabled,true);
 assert.equal(info.checkoutEnabled,false);
 assert.equal(info.autoRenew,false);
 assert.equal(info.orders.length,1);
 assert.equal(info.orders[0].amountRial,1500000);
});

test('CODAL proxy route rejects foreign origins, duplicate query and non-GET methods',async()=>{
 const worker=(await api()).default;
 const blocked=await worker.fetch(new Request('https://worker.example/api/v1/public/codal-search?symbol=x',{headers:{Origin:'https://evil.example'}}),env());assert.equal(blocked.status,403);
 const duplicate=await worker.fetch(new Request('https://worker.example/api/v1/public/codal-search?symbol=a&symbol=b',{headers:{Origin:origin}}),env());assert.equal(duplicate.status,400);
 const method=await worker.fetch(new Request('https://worker.example/api/v1/public/codal-search?symbol=a',{method:'POST',headers:{Origin:origin}}),env());assert.equal(method.status,405);
});
test('CODAL proxy route fails closed without its limiter and applies a per-IP quota',async()=>{
 const worker=(await api()).default,originalFetch=globalThis.fetch;
 const keys=[];let upstreamCalls=0;
 globalThis.fetch=async(url)=>{
  upstreamCalls++;
  const parsed=new URL(url);
  if(parsed.pathname.includes('/Instrument/GetInstrumentSearch/')){
   return new Response(JSON.stringify({instrumentSearch:[{lVal18AFC:'ونوین',insCode:'12345678901234567'}]}),{
    status:200,headers:{'Content-Type':'application/json'}
   });
  }
  return new Response(JSON.stringify({preparedData:[{
   symbol:'ونوین',title:'صورت‌های مالی',tracingNo:'123456',publishDateTime_DEven:20261206,
   hasExcelReport:1,hasPDFReport:2,mainTableRowID:789,attachmentID:456
  }]}),{status:200,headers:{'Content-Type':'application/json'}});
 };
 const request=()=>new Request('https://worker.example/api/v1/public/codal-search?symbol=%D9%88%D9%86%D9%88%DB%8C%D9%86',{
  headers:{Origin:origin,'CF-Connecting-IP':'203.0.113.7'}
 });
 try{
  const missing=await worker.fetch(request(),{...env(),TSETMC_RATE_LIMITER:undefined});
  assert.equal(missing.status,503);
  assert.deepEqual(await missing.json(),{error:'RATE_LIMITER_UNAVAILABLE'});
  assert.equal(upstreamCalls,0);

  const broken=await worker.fetch(request(),{...env(),TSETMC_RATE_LIMITER:{async limit(){throw Error('limiter unavailable');}}});
  assert.equal(broken.status,503);
  assert.deepEqual(await broken.json(),{error:'RATE_LIMITER_UNAVAILABLE'});
  assert.equal(upstreamCalls,0);

  const denied=await worker.fetch(request(),{...env(),TSETMC_RATE_LIMITER:{async limit(input){keys.push(input.key);return {success:false};}}});
  assert.equal(denied.status,429);
  assert.deepEqual(await denied.json(),{error:'RATE_LIMITED'});
  assert.equal(denied.headers.get('Access-Control-Allow-Origin'),origin);
  assert.equal(upstreamCalls,0);

  const allowed=await worker.fetch(request(),{...env(),TSETMC_RATE_LIMITER:{async limit(input){keys.push(input.key);return {success:true};}}});
  assert.equal(allowed.status,200);
  assert.deepEqual(keys,['codal:203.0.113.7','codal:203.0.113.7']);
  assert.equal(upstreamCalls,2);
  const payload=await allowed.json();
  assert.equal(payload.contentType,'application/json; charset=utf-8');
  assert.equal(payload.source,'TSETMC_CODAL_MIRROR');
  assert.equal(payload.directCodal,false);
  assert.match(payload.raw,/Letters/);
 }finally{globalThis.fetch=originalFetch;}
});

test('CODAL proxy uses exact TSETMC issuer metadata and labels its mirror provenance',async()=>{
 const {proxyCodalSearch}=await api();let called=0;
 const invalid=await proxyCodalSearch('bad symbol',async()=>{called++;throw Error('must not call');});assert.equal(invalid.status,400);assert.equal(called,0);
 const good=await proxyCodalSearch('ونوین',async(url,options)=>{
  called++;
  const parsed=new URL(url);
  assert.equal(parsed.hostname,'cdn.tsetmc.com');
  assert.equal(options.method,'GET');assert.equal(options.redirect,'error');
  assert.equal(options.headers.Accept,'application/json');
  assert.match(options.headers['User-Agent'],/^Mozilla/);
  assert.equal(options.headers.Referer,'https://www.tsetmc.com/');
  if(parsed.pathname.includes('/Instrument/GetInstrumentSearch/')){
   assert.ok(decodeURIComponent(parsed.pathname).endsWith('/ونوین'));
   return new Response(JSON.stringify({instrumentSearch:[{lVal18AFC:'ونوین',insCode:'12345678901234567'}]}),{status:200,headers:{'Content-Type':'application/json'}});
  }
  assert.equal(parsed.pathname,'/api/Codal/GetPreparedDataByInsCode/50/12345678901234567');
  return new Response(JSON.stringify({preparedData:[{
   symbol:'ونوین',title:'صورت‌های مالی',tracingNo:'123456',publishDateTime_DEven:20261206,
   hasExcelReport:1,hasPDFReport:2,mainTableRowID:789,attachmentID:456
  }]}),{status:200,headers:{'Content-Type':'application/json'}});
 });
 assert.equal(good.status,200);assert.equal(called,2);
 assert.equal(good.body.source,'TSETMC_CODAL_MIRROR');assert.equal(good.body.directCodal,false);
 const payload=JSON.parse(good.body.raw);
 assert.equal(payload.Letters.length,1);assert.equal(payload.Letters[0].TracingNo,'123456');
 assert.equal(payload.Letters[0].PublishDateTime,'1405/09/15');
 assert.equal(payload.Letters[0].HasExcel,true);assert.equal(payload.Letters[0].HasPdf,true);
 const limited=await proxyCodalSearch('ونوین',async()=>new Response('',{status:429}));assert.equal(limited.status,429);
 const failed=await proxyCodalSearch('ونوین',async()=>{throw new TypeError('fetch failed',{cause:{code:'EAI_AGAIN'}});});
 assert.equal(failed.status,502);assert.equal(failed.body.error,'UPSTREAM_NETWORK_ERROR');assert.equal(failed.body.networkCategory,'DNS');
});

test('TSETMC proxy allows only fixed public resources and validates symbols/IDs before network access',async()=>{
 const {proxyTsetmcRequest}=await api();let calls=0;
 for(const [resource,params] of [
  ['instrument-search',{symbol:'bad symbol'}],
  ['instrument-search',{symbol:'فولاد/../../secret'}],
  ['closing-price',{instrumentId:'123'}],
  ['daily-history',{instrumentId:'12345678?x=1'}],
  ['codal-prepared-data',{instrumentId:'123',top:50}],
  ['codal-prepared-data',{instrumentId:'12345678901234567',top:51}],
  ['arbitrary-path',{symbol:'فولاد'}]
 ]){
  const result=await proxyTsetmcRequest(resource,params,async()=>{calls++;throw Error('must not fetch');});
  assert.equal(result.status,400);
  assert.equal(result.body.error,'INVALID_TSETMC_REQUEST');
 }
 assert.equal(calls,0);
});

test('TSETMC proxy maps each allowed resource to its fixed upstream URL and returns parsed JSON',async()=>{
 const {proxyTsetmcRequest}=await api();
 const cases=[
  ['instrument-search',{symbol:'فولاد'},'/Instrument/GetInstrumentSearch/فولاد',{instrumentSearch:[]}],
  ['closing-price',{instrumentId:'12345678901234567'},'/ClosingPrice/GetClosingPriceInfo/12345678901234567',{closingPriceInfo:{pClosing:123}}],
  ['daily-history',{instrumentId:'12345678901234567'},'/ClosingPrice/GetClosingPriceDailyList/12345678901234567/0',{closingPriceDaily:[]}],
  ['codal-prepared-data',{instrumentId:'12345678901234567',top:50},'/Codal/GetPreparedDataByInsCode/50/12345678901234567',{preparedData:[]}]
 ];
 for(const [resource,params,path,body] of cases){
  const result=await proxyTsetmcRequest(resource,params,async(url,options)=>{
   const parsed=new URL(url);
   assert.equal(parsed.origin,'https://cdn.tsetmc.com');
   assert.equal(decodeURIComponent(parsed.pathname),'/api'+path);
   assert.equal(options.method,'GET');
   assert.equal(options.cache,'no-store');
   assert.equal(options.redirect,'error');
   assert.equal(options.headers.Accept,'application/json');
   assert.ok(options.headers['User-Agent'].startsWith('Mozilla/5.0 '));
   assert.equal(options.headers.Referer,'https://www.tsetmc.com/');
   return new Response(JSON.stringify(body),{status:200,headers:{'Content-Type':'application/json; charset=utf-8'}});
  });
  assert.equal(result.status,200);
  assert.deepEqual(result.body,body);
 }
});

test('TSETMC proxy falls back to the fixed CDN mirror after transient network or server failures',async()=>{
 const {proxyTsetmcRequest}=await api();let calls=0;
 const recovered=await proxyTsetmcRequest('instrument-search',{symbol:'فولاد'},async(url)=>{
  calls++;
  if(calls===1){
   assert.equal(new URL(url).hostname,'cdn.tsetmc.com');
   throw new TypeError('Failed to fetch');
  }
  assert.equal(new URL(url).hostname,'cdn10.tsetmc.com');
  return new Response(JSON.stringify({instrumentSearch:[{insCode:'12345678901234567'}]}),{status:200,headers:{'Content-Type':'application/json'}});
 });
 assert.equal(calls,2);
 assert.equal(recovered.status,200);
 assert.equal(recovered.body.instrumentSearch.length,1);
 calls=0;
 const serverRecovered=await proxyTsetmcRequest('instrument-search',{symbol:'فولاد'},async(url)=>{
  calls++;
  if(calls===1){assert.equal(new URL(url).hostname,'cdn.tsetmc.com');return new Response('',{status:503});}
  assert.equal(new URL(url).hostname,'cdn10.tsetmc.com');
  return new Response(JSON.stringify({instrumentSearch:[]}),{status:200,headers:{'Content-Type':'application/json'}});
 });
 assert.equal(calls,2);
 assert.equal(serverRecovered.status,200);
 calls=0;
 const failed=await proxyTsetmcRequest('instrument-search',{symbol:'فولاد'},async()=>{
  calls++;throw new TypeError('network unavailable');
 });
 assert.equal(calls,2);
 assert.equal(failed.status,502);
 assert.equal(failed.body.error,'UPSTREAM_NETWORK_ERROR');
 assert.equal(failed.body.attempts,2);
});

test('TSETMC proxy rejects rate limits, invalid content type, invalid JSON and oversized responses',async()=>{
 const {proxyTsetmcRequest}=await api();
 const limited=await proxyTsetmcRequest('instrument-search',{symbol:'فولاد'},async()=>new Response('',{status:429}));
 assert.equal(limited.status,429);
 assert.equal(limited.body.error,'UPSTREAM_RATE_LIMIT');
 const contentType=await proxyTsetmcRequest('instrument-search',{symbol:'فولاد'},async()=>new Response('{}',{status:200,headers:{'Content-Type':'text/html'}}));
 assert.equal(contentType.status,502);
 assert.equal(contentType.body.error,'UPSTREAM_CONTENT_TYPE_UNVERIFIED');
 const invalid=await proxyTsetmcRequest('instrument-search',{symbol:'فولاد'},async()=>new Response('{bad',{status:200,headers:{'Content-Type':'application/json'}}));
 assert.equal(invalid.status,502);
 assert.equal(invalid.body.error,'UPSTREAM_INVALID_JSON');
 const large=await proxyTsetmcRequest('instrument-search',{symbol:'فولاد'},async()=>new Response('x'.repeat(2097153),{status:200,headers:{'Content-Type':'application/json'}}));
 assert.equal(large.status,502);
 assert.equal(large.body.error,'UPSTREAM_RESPONSE_TOO_LARGE');
});

test('TSETMC public route is GET-only, exact-origin, strict-query and read-only',async()=>{
 const worker=(await api()).default;
 const blocked=await worker.fetch(new Request('https://worker.example/api/v1/public/tsetmc?resource=instrument-search&symbol=فولاد',{
  headers:{Origin:'https://evil.example'}
 }),env());
 assert.equal(blocked.status,403);
 const missingOrigin=await worker.fetch(new Request('https://worker.example/api/v1/public/tsetmc?resource=instrument-search&symbol=فولاد'),env());
 assert.equal(missingOrigin.status,403);
 const duplicate=await worker.fetch(new Request('https://worker.example/api/v1/public/tsetmc?resource=instrument-search&symbol=فولاد&symbol=ذوب',{
  headers:{Origin:origin}
 }),env());
 assert.equal(duplicate.status,400);
 const extra=await worker.fetch(new Request('https://worker.example/api/v1/public/tsetmc?resource=instrument-search&symbol=فولاد&url=https://evil.example',{
  headers:{Origin:origin}
 }),env());
 assert.equal(extra.status,400);
 const method=await worker.fetch(new Request('https://worker.example/api/v1/public/tsetmc?resource=instrument-search&symbol=فولاد',{
  method:'POST',headers:{Origin:origin}
 }),env());
 assert.equal(method.status,405);
 const original=globalThis.fetch;
 try{
  globalThis.fetch=async()=>new Response(JSON.stringify({instrumentSearch:[{insCode:'12345678'}]}),{
   status:200,headers:{'Content-Type':'application/json'}
  });
  const good=await worker.fetch(new Request('https://worker.example/api/v1/public/tsetmc?resource=instrument-search&symbol=فولاد',{
   headers:{Origin:origin}
  }),env());
  assert.equal(good.status,200);
  assert.equal(good.headers.get('Access-Control-Allow-Origin'),origin);
  assert.match(good.headers.get('Cache-Control'),/no-store/);
  assert.deepEqual(await good.json(),{instrumentSearch:[{insCode:'12345678'}]});
 }finally{globalThis.fetch=original;}
});

test('TSETMC public route fails closed without limiter and rejects denied allowance before upstream fetch',async()=>{
 const worker=(await api()).default;
 const request=()=>new Request('https://worker.example/api/v1/public/tsetmc?resource=instrument-search&symbol=فولاد',{
  headers:{Origin:origin,'CF-Connecting-IP':'198.51.100.17'}
 });
 const missing=await worker.fetch(request(),{...env(),TSETMC_RATE_LIMITER:undefined});
 assert.equal(missing.status,503);
 assert.equal((await missing.json()).error,'RATE_LIMITER_UNAVAILABLE');
 let calls=0;
 const denied=await worker.fetch(request(),{...env(),TSETMC_RATE_LIMITER:{async limit(input){
  calls++;assert.equal(input.key,'tsetmc:198.51.100.17');return {success:false};
 }}});
 assert.equal(calls,1);
 assert.equal(denied.status,429);
 assert.equal((await denied.json()).error,'RATE_LIMITED');
});

test('TSETMC Codal rejects oversized streamed UTF-8 responses without trusting content length',async()=>{
 const {proxyCodalSearch}=await api();
 const oversized=await proxyCodalSearch('ونوین',async()=>new Response('آ'.repeat(1100000),{headers:{'Content-Type':'application/json'}}));
 assert.equal(oversized.status,502);assert.equal(oversized.body.error,'UPSTREAM_RESPONSE_TOO_LARGE');
});

function codalMirrorFixture({fileBytes=Buffer.from('%PDF-1.7\\nverified fixture'),fileType='application/pdf',fileStatus=200,rowOrder=1,
 traceRowsOverride,rowRowsOverride,contentLength,instrumentBodyOverride,preparedBodyOverride,traceBodyOverride,rowBodyOverride}={}){
 const traceRows=traceRowsOverride||[
  {id:693628,tracingNo:'1646290',rowOrder:1,fileName:'"گزارش تفسیری مدیریت(کدال)  14050631-O.pdf"',fileExtension:'pdf'},
  {id:693629,tracingNo:'1646290',rowOrder:2,fileName:'"نسخه نهایی افشا.pdf"',fileExtension:'pdf'}
 ];
 const rowRows=rowRowsOverride||[
  {id:693628,tracingNo:null,rowOrder:0,fileName:'"گزارش تفسیری مدیریت(کدال)  14050631-O.pdf"',fileExtension:'pdf'},
  {id:693629,tracingNo:null,rowOrder:0,fileName:'"نسخه نهایی افشا.pdf"',fileExtension:'pdf'}
 ];
 const calls=[];
 const fetchImpl=async(url,options={})=>{
  const parsed=new URL(url),p=parsed.pathname;calls.push({url:parsed.href,path:p,options});
  if(!['cdn.tsetmc.com','cdn10.tsetmc.com'].includes(parsed.hostname))throw Error('unapproved upstream host');
  if(options.method!=='GET'||options.redirect!=='error')throw Error('unsafe upstream request');
  if(p.includes('/Instrument/GetInstrumentSearch/'))return new Response(JSON.stringify(instrumentBodyOverride??{
   instrumentSearch:[{lVal18AFC:'ونوین',insCode:'12345678901234567'}]
  }),{status:200,headers:{'Content-Type':'application/json'}});
  if(p==='/api/Codal/GetPreparedDataByInsCode/50/12345678901234567')return new Response(JSON.stringify(preparedBodyOverride??{
   preparedData:[
    {symbol:'ونوین',tracingNo:'1646290',mainTableRowID:782795,attachmentID:693628},
    {symbol:'ونوین',tracingNo:'1646290',mainTableRowID:782795,attachmentID:693629}
   ]
  }),{status:200,headers:{'Content-Type':'application/json'}});
  if(p==='/api/Codal/GetFileAttachmentByTracingNo/1646290')return new Response(JSON.stringify(traceBodyOverride??{fileAttachment:traceRows}),{status:200,headers:{'Content-Type':'application/json'}});
  if(p==='/api/Codal/GetFileAttachmentByMainTableRowId/782795')return new Response(JSON.stringify(rowBodyOverride??{fileAttachment:rowRows}),{status:200,headers:{'Content-Type':'application/json'}});
  if(p==='/api/Codal/GetAttachmentContentFileByTracingNoAndRowOrder/1646290/'+rowOrder){
   const headers={'Content-Type':fileType};
   if(contentLength!==undefined)headers['Content-Length']=String(contentLength);
   return new Response(fileBytes,{status:fileStatus,headers});
  }
  throw Error('unexpected upstream path '+p);
 };
 return {fetchImpl,calls};
}
test('CODAL search rejects upstream schema drift instead of returning a false empty search',async()=>{
 const {proxyCodalSearch}=await api();
 const invalidInstrument=await proxyCodalSearch('ونوین',async()=>new Response(JSON.stringify({unexpected:[]}),{
  status:200,headers:{'Content-Type':'application/json'}
 }));
 assert.equal(invalidInstrument.status,502);
 assert.equal(invalidInstrument.body.error,'UPSTREAM_INSTRUMENT_SCHEMA_INVALID');

 const invalidPrepared=await proxyCodalSearch('ونوین',async url=>{
  const p=new URL(url).pathname;
  if(p.includes('/Instrument/GetInstrumentSearch/'))return new Response(JSON.stringify({
   instrumentSearch:[{lVal18AFC:'ونوین',insCode:'12345678901234567'}]
  }),{status:200,headers:{'Content-Type':'application/json'}});
  return new Response(JSON.stringify({unexpected:[]}),{status:200,headers:{'Content-Type':'application/json'}});
 });
 assert.equal(invalidPrepared.status,502);
 assert.equal(invalidPrepared.body.error,'UPSTREAM_CODAL_SCHEMA_INVALID');
});

test('CODAL attachment metadata cross-matches both TSETMC endpoints and preserves tracing rowOrder',async()=>{
 const {proxyCodalAttachments}=await api(),fixture=codalMirrorFixture();
 const result=await proxyCodalAttachments('ونوین','1646290',fixture.fetchImpl);
 assert.equal(result.status,200);
 assert.equal(result.body.source,'TSETMC_CODAL_MIRROR');
 assert.equal(result.body.directCodal,false);
 assert.equal(result.body.originVerified,false);
 assert.equal(result.body.financialEvidence,'INSUFFICIENT_EVIDENCE');
 assert.equal(result.body.attachments.length,2);
 assert.deepEqual(result.body.attachments.map(x=>[x.id,x.rowOrder]),[['693628',1],['693629',2]]);
 assert.ok(fixture.calls.some(x=>x.path==='/api/Codal/GetFileAttachmentByTracingNo/1646290'));
 assert.ok(fixture.calls.some(x=>x.path==='/api/Codal/GetFileAttachmentByMainTableRowId/782795'));
});
test('CODAL attachment lookup fails closed for ambiguous or mismatched metadata',async()=>{
 const {proxyCodalAttachments}=await api();
 const mismatch=codalMirrorFixture({rowRowsOverride:[{id:693628,rowOrder:0,fileName:'different.pdf',fileExtension:'pdf'}]});
 const rejected=await proxyCodalAttachments('ونوین','1646290',mismatch.fetchImpl);
 assert.equal(rejected.status,404);
 assert.equal(rejected.body.error,'CODAL_ATTACHMENT_NOT_FOUND');
 const ambiguous=codalMirrorFixture({traceRowsOverride:[
  {id:693628,tracingNo:'1646290',rowOrder:1,fileName:'a.pdf',fileExtension:'pdf'},
  {id:693628,tracingNo:'1646290',rowOrder:2,fileName:'a.pdf',fileExtension:'pdf'}
 ]});
 const duplicate=await proxyCodalAttachments('ونوین','1646290',ambiguous.fetchImpl);
 assert.equal(duplicate.status,404);
 assert.equal(duplicate.body.error,'CODAL_ATTACHMENT_NOT_FOUND');

 const duplicateOrder=codalMirrorFixture({
  traceRowsOverride:[
   {id:693628,tracingNo:'1646290',rowOrder:1,fileName:'a.pdf',fileExtension:'pdf'},
   {id:693629,tracingNo:'1646290',rowOrder:1,fileName:'b.pdf',fileExtension:'pdf'}
  ],
  rowRowsOverride:[
   {id:693628,rowOrder:0,fileName:'a.pdf',fileExtension:'pdf'},
   {id:693629,rowOrder:0,fileName:'b.pdf',fileExtension:'pdf'}
  ]
 });
 const rowOrderResult=await proxyCodalAttachments('ونوین','1646290',duplicateOrder.fetchImpl);
 assert.equal(rowOrderResult.status,409);
 assert.equal(rowOrderResult.body.error,'AMBIGUOUS_CODAL_ATTACHMENT_ROW_ORDER');

 const badSchema=codalMirrorFixture({traceBodyOverride:{unexpected:[]}});
 const schemaResult=await proxyCodalAttachments('ونوین','1646290',badSchema.fetchImpl);
 assert.equal(schemaResult.status,502);
 assert.equal(schemaResult.body.error,'UPSTREAM_ATTACHMENT_SCHEMA_INVALID');
});
test('CODAL attachment download uses verified tracing rowOrder and validates actual PDF signature',async()=>{
 const {proxyCodalAttachment}=await api(),fixture=codalMirrorFixture({rowOrder:1});
 const result=await proxyCodalAttachment('ونوین','1646290','693628',fixture.fetchImpl);
 assert.equal(result.status,200);
 assert.equal(Buffer.from(result.bytes).subarray(0,5).toString('ascii'),'%PDF-');
 assert.equal(result.headers['Content-Type'],'application/pdf');
 assert.equal(result.headers['X-Sahamban-Source'],'TSETMC_CODAL_MIRROR');
 assert.equal(result.headers['X-Sahamban-Original-Verified'],'false');
 assert.equal(result.headers['X-Sahamban-File-Signature'],'MATCHED');
 assert.match(result.headers['Content-Disposition'],/filename\*=UTF-8''/);
 assert.ok(fixture.calls.some(x=>x.path.endsWith('/GetAttachmentContentFileByTracingNoAndRowOrder/1646290/1')));
 assert.ok(!fixture.calls.some(x=>x.path.endsWith('/GetAttachmentContentFileByTracingNoAndRowOrder/1646290/0')));
});
test('CODAL attachment download rejects HTML, wrong signatures, oversized and unknown files',async()=>{
 const {proxyCodalAttachment}=await api();
 const html=codalMirrorFixture({fileBytes:Buffer.from('<html>blocked</html>'),fileType:'text/html'});
 const htmlResult=await proxyCodalAttachment('ونوین','1646290','693628',html.fetchImpl);
 assert.equal(htmlResult.status,502);assert.equal(htmlResult.body.error,'UPSTREAM_ATTACHMENT_NOT_A_DOCUMENT');
 const wrong=codalMirrorFixture({fileBytes:Buffer.from('not a PDF'),fileType:'application/pdf'});
 const wrongResult=await proxyCodalAttachment('ونوین','1646290','693628',wrong.fetchImpl);
 assert.equal(wrongResult.status,502);assert.equal(wrongResult.body.error,'UPSTREAM_ATTACHMENT_SIGNATURE_MISMATCH');
 const wrongMime=codalMirrorFixture({fileType:'application/json'});
 const wrongMimeResult=await proxyCodalAttachment('ونوین','1646290','693628',wrongMime.fetchImpl);
 assert.equal(wrongMimeResult.status,502);assert.equal(wrongMimeResult.body.error,'UPSTREAM_ATTACHMENT_CONTENT_TYPE_MISMATCH');
 const large=codalMirrorFixture({contentLength:25*1024*1024+1});
 const largeResult=await proxyCodalAttachment('ونوین','1646290','693628',large.fetchImpl);
 assert.equal(largeResult.status,502);assert.equal(largeResult.body.error,'UPSTREAM_ATTACHMENT_TOO_LARGE');
 const lengthMismatch=codalMirrorFixture({contentLength:1});
 const lengthResult=await proxyCodalAttachment('ونوین','1646290','693628',lengthMismatch.fetchImpl);
 assert.equal(lengthResult.status,502);assert.equal(lengthResult.body.error,'UPSTREAM_ATTACHMENT_LENGTH_MISMATCH');
 const partial=codalMirrorFixture({fileStatus:206});
 const partialResult=await proxyCodalAttachment('ونوین','1646290','693628',partial.fetchImpl);
 assert.equal(partialResult.status,502);assert.equal(partialResult.body.error,'UPSTREAM_ATTACHMENT_HTTP_ERROR');
 const streamedLarge=codalMirrorFixture({fileBytes:Buffer.alloc(25*1024*1024+1,0x41)});
 const streamedLargeResult=await proxyCodalAttachment('ونوین','1646290','693628',streamedLarge.fetchImpl);
 assert.equal(streamedLargeResult.status,502);assert.equal(streamedLargeResult.body.error,'UPSTREAM_ATTACHMENT_TOO_LARGE');
 const unknown=codalMirrorFixture();
 const unknownResult=await proxyCodalAttachment('ونوین','1646290','999999',unknown.fetchImpl);
 assert.equal(unknownResult.status,404);assert.equal(unknownResult.body.error,'CODAL_ATTACHMENT_NOT_FOUND');
});
test('CODAL attachment public routes enforce origin, query, method, limiter and binary headers',async()=>{
 const worker=(await api()).default,fixture=codalMirrorFixture(),originalFetch=globalThis.fetch,storage=db();
 globalThis.fetch=fixture.fetchImpl;
 const base='https://worker.example/api/v1/public/codal-attachments?symbol=%D9%88%D9%86%D9%88%DB%8C%D9%86&tracingNo=1646290';
 try{
  const blocked=await worker.fetch(new Request(base,{headers:{Origin:'https://evil.example'}}),env(storage));
  assert.equal(blocked.status,403);
  const extra=await worker.fetch(new Request(base+'&url=https://evil.example',{headers:{Origin:origin}}),env(storage));
  assert.equal(extra.status,400);
  const duplicate=await worker.fetch(new Request(base+'&tracingNo=999',{headers:{Origin:origin}}),env(storage));
  assert.equal(duplicate.status,400);
  let deniedKey=null;
  const denied=await worker.fetch(new Request(base,{headers:{Origin:origin,'CF-Connecting-IP':'203.0.113.45'}}),{
   ...env(storage),TSETMC_RATE_LIMITER:{async limit(input){deniedKey=input.key;return {success:false};}}
  });
  assert.equal(denied.status,429);assert.equal(deniedKey,'codal:203.0.113.45');
  const preflight=await worker.fetch(new Request(base,{method:'OPTIONS',headers:{
   Origin:origin,'Access-Control-Request-Method':'GET'
  }}),env(storage));
  assert.equal(preflight.status,204);
  assert.match(preflight.headers.get('Access-Control-Allow-Methods'),/GET/);
  const missing=await worker.fetch(new Request(base,{headers:{Origin:origin}}),{...env(storage),TSETMC_RATE_LIMITER:undefined});
  assert.equal(missing.status,503);
  const list=await worker.fetch(new Request(base,{headers:{Origin:origin,'CF-Connecting-IP':'203.0.113.44'}}),env(storage));
  assert.equal(list.status,200);assert.equal(list.headers.get('Access-Control-Allow-Origin'),origin);
  const body=await list.json();assert.equal(body.attachments.length,2);
  const binaryUrl='https://worker.example/api/v1/public/codal-attachment?symbol=%D9%88%D9%86%D9%88%DB%8C%D9%86&tracingNo=1646290&attachmentId=693628';
  const binary=await worker.fetch(new Request(binaryUrl,{headers:{Origin:origin,'CF-Connecting-IP':'203.0.113.44'}}),env(storage));
  assert.equal(binary.status,200);assert.equal(binary.headers.get('Content-Type'),'application/pdf');
  assert.equal(binary.headers.get('X-Sahamban-Original-Verified'),'false');
  assert.equal(binary.headers.get('Access-Control-Allow-Origin'),origin);
  assert.match(binary.headers.get('Access-Control-Expose-Headers'),/X-Sahamban-File-Signature/);
  assert.match(binary.headers.get('Content-Disposition'),/attachment/);
  assert.equal(Buffer.from(await binary.arrayBuffer()).subarray(0,5).toString('ascii'),'%PDF-');
  const badBinary=await worker.fetch(new Request(binaryUrl+'&redirect=https://evil.example',{headers:{Origin:origin}}),env(storage));
  assert.equal(badBinary.status,400);
  const binaryDenied=await worker.fetch(new Request(binaryUrl,{headers:{Origin:origin,'CF-Connecting-IP':'203.0.113.46'}}),{
   ...env(storage),TSETMC_RATE_LIMITER:{async limit(){return {success:false};}}
  });
  assert.equal(binaryDenied.status,429);
  const post=await worker.fetch(new Request(base,{method:'POST',headers:{Origin:origin}}),env(storage));
  assert.equal(post.status,405);
  assert.equal(storage.calls.length,0,'public CODAL reads must never touch user D1 or portfolio records');
 }finally{globalThis.fetch=originalFetch;}
});

test('CODAL search rejects multiple exact issuer instrument IDs instead of choosing the first',async()=>{
 const {proxyCodalSearch}=await api();let preparedCalled=false;
 const result=await proxyCodalSearch('ونوین',async url=>{
  const parsed=new URL(url);
  if(parsed.pathname.includes('/Instrument/GetInstrumentSearch/'))return new Response(JSON.stringify({
   instrumentSearch:[
    {lVal18AFC:'ونوین',insCode:'12345678901234567'},
    {lVal18AFC:'ونوین',insCode:'12345678901234568'}
   ]
  }),{status:200,headers:{'Content-Type':'application/json'}});
  preparedCalled=true;throw Error('must not fetch prepared data for ambiguous issuer');
 });
 assert.equal(result.status,409);
 assert.equal(result.body.error,'AMBIGUOUS_INSTRUMENT_ID');
 assert.equal(preparedCalled,false);
});
test('CODAL attachment downloads recognize XLSX and legacy XLS signatures',async()=>{
 const {proxyCodalAttachment}=await api();
 const fixtures=[
  {ext:'xlsx',bytes:Buffer.from([0x50,0x4b,0x03,0x04,0,0,0,0]),mime:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'},
  {ext:'xls',bytes:Buffer.from([0xd0,0xcf,0x11,0xe0,0xa1,0xb1,0x1a,0xe1]),mime:'application/vnd.ms-excel'}
 ];
 for(const item of fixtures){
  const trace=[{id:693628,tracingNo:'1646290',rowOrder:1,fileName:'report.'+item.ext,fileExtension:item.ext}];
  const rows=[{id:693628,tracingNo:null,rowOrder:0,fileName:'report.'+item.ext,fileExtension:item.ext}];
  const fixture=codalMirrorFixture({fileBytes:item.bytes,fileType:item.mime,
   traceRowsOverride:trace,rowRowsOverride:rows,rowOrder:1});
  const result=await proxyCodalAttachment('ونوین','1646290','693628',fixture.fetchImpl);
  assert.equal(result.status,200);
  assert.equal(result.headers['Content-Type'],item.mime);
  assert.equal(result.headers['X-Sahamban-File-Signature'],'MATCHED');
 }
});

test('duplicate TSETMC ticker resolves only from one recent active quote corroborated by daily history',async()=>{
 const {proxyCodalSearch}=await api();
 const activeId='12345678901234567',inactiveId='12345678901234568';
 const date=new Date().toISOString().slice(0,10).replaceAll('-','');
 const calls=[];
 const fetchImpl=async url=>{
  const p=new URL(url).pathname;calls.push(p);
  if(p==='/api/Instrument/GetInstrumentSearch/%D9%88%D9%85%D9%84%D9%84')return new Response(JSON.stringify({
   instrumentSearch:[
    {lVal18AFC:'وملل',insCode:activeId,lastDate:1},
    {lVal18AFC:'وملل',insCode:inactiveId,lastDate:0}
   ]
  }),{status:200,headers:{'Content-Type':'application/json'}});
  if(p==='/api/ClosingPrice/GetClosingPriceInfo/'+activeId)return new Response(JSON.stringify({
   closingPriceInfo:{insCode:'0',finalLastDate:Number(date),pClosing:4840,last:true,
    instrumentState:{cEtavalTitle:'مجاز'},zTotTran:10,qTotTran5J:100,qTotCap:484000}
  }),{status:200,headers:{'Content-Type':'application/json'}});
  if(p==='/api/ClosingPrice/GetClosingPriceDailyList/'+activeId+'/0')return new Response(JSON.stringify({
   closingPriceDaily:[{insCode:activeId,dEven:Number(date),pClosing:4840,last:true,zTotTran:10,qTotTran5J:100,qTotCap:484000}]
  }),{status:200,headers:{'Content-Type':'application/json'}});
  if(p==='/api/Codal/GetPreparedDataByInsCode/50/'+activeId)return new Response(JSON.stringify({
   preparedData:[{symbol:'وملل',tracingNo:'1646290',mainTableRowID:782795,
    title:'اطلاعات و صورت‌های مالی',publishDateTime_DEven:20261209,hasPDFReport:1}]
  }),{status:200,headers:{'Content-Type':'application/json'}});
  throw Error('unexpected path '+p);
 };
 const result=await proxyCodalSearch('وملل',fetchImpl);
 assert.equal(result.status,200);
 assert.equal(result.body.instrumentId,activeId);
 assert.equal(result.body.instrumentResolution,'UNIQUE_RECENT_ACTIVE_QUOTE_AND_HISTORY');
 assert.equal(JSON.parse(result.body.raw).Letters.length,1);
 assert.ok(calls.includes('/api/ClosingPrice/GetClosingPriceInfo/'+activeId));
 assert.ok(!calls.includes('/api/ClosingPrice/GetClosingPriceInfo/'+inactiveId));
 assert.ok(calls.includes('/api/Codal/GetPreparedDataByInsCode/50/'+activeId));
});
test('duplicate TSETMC ticker rejects mismatched quote identity, duplicate history rows and non-finite prices',async()=>{
 const {proxyCodalSearch}=await api();
 const activeId='12345678901234567',inactiveId='12345678901234568';
 const date=new Date().toISOString().slice(0,10).replaceAll('-','');
 async function run({quoteCode=activeId,duplicateHistory=false,pClosing=4840}={}){
  return proxyCodalSearch('وملل',async url=>{
   const p=new URL(url).pathname;
   if(p==='/api/Instrument/GetInstrumentSearch/%D9%88%D9%85%D9%84%D9%84')return new Response(JSON.stringify({
    instrumentSearch:[{lVal18AFC:'وملل',insCode:activeId,lastDate:1},{lVal18AFC:'وملل',insCode:inactiveId,lastDate:0}]
   }),{status:200,headers:{'Content-Type':'application/json'}});
   if(p==='/api/ClosingPrice/GetClosingPriceInfo/'+activeId)return new Response(JSON.stringify({
    closingPriceInfo:{insCode:quoteCode,finalLastDate:Number(date),pClosing,last:true,
     instrumentState:{cEtavalTitle:'مجاز'},zTotTran:10,qTotTran5J:100,qTotCap:484000}
   }),{status:200,headers:{'Content-Type':'application/json'}});
   if(p==='/api/ClosingPrice/GetClosingPriceDailyList/'+activeId+'/0'){
    const row={insCode:activeId,dEven:Number(date),pClosing:4840,last:true,zTotTran:10,qTotTran5J:100,qTotCap:484000};
    return new Response(JSON.stringify({closingPriceDaily:duplicateHistory?[row,row]:[row]}),{
     status:200,headers:{'Content-Type':'application/json'}
    });
   }
   throw Error('prepared data must not be fetched for an unverified duplicate');
  });
 }
 for(const options of [
  {quoteCode:inactiveId},
  {duplicateHistory:true},
  {pClosing:'Infinity'}
 ]){
  const result=await run(options);
  assert.equal(result.status,409);
  assert.equal(result.body.error,'AMBIGUOUS_INSTRUMENT_ID');
 }
});

test('duplicate TSETMC ticker stays ambiguous when the quote is stale or the history does not corroborate',async()=>{
 const {proxyCodalSearch}=await api();
 const activeId='12345678901234567',inactiveId='12345678901234568';
 const today=new Date().toISOString().slice(0,10).replaceAll('-','');
 const stale='20190101';
 const fetchImpl=async url=>{
  const p=new URL(url).pathname;
  if(p==='/api/Instrument/GetInstrumentSearch/%D9%88%D9%85%D9%84%D9%84')return new Response(JSON.stringify({
   instrumentSearch:[{lVal18AFC:'وملل',insCode:activeId,lastDate:1},{lVal18AFC:'وملل',insCode:inactiveId,lastDate:0}]
  }),{status:200,headers:{'Content-Type':'application/json'}});
  if(p==='/api/ClosingPrice/GetClosingPriceInfo/'+activeId)return new Response(JSON.stringify({
   closingPriceInfo:{finalLastDate:Number(stale),pClosing:4840,last:true,
    instrumentState:{cEtavalTitle:'مجاز'},zTotTran:10,qTotTran5J:100,qTotCap:484000}
  }),{status:200,headers:{'Content-Type':'application/json'}});
  if(p==='/api/ClosingPrice/GetClosingPriceDailyList/'+activeId+'/0')return new Response(JSON.stringify({
   closingPriceDaily:[{insCode:activeId,dEven:Number(today),pClosing:4840,last:true,zTotTran:10,qTotTran5J:100,qTotCap:484000}]
  }),{status:200,headers:{'Content-Type':'application/json'}});
  throw Error('prepared data must not be fetched for an unverified duplicate');
 };
 const result=await proxyCodalSearch('وملل',fetchImpl);
 assert.equal(result.status,409);
 assert.equal(result.body.error,'AMBIGUOUS_INSTRUMENT_ID');
});
