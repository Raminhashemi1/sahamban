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
  if(parsed.hostname==='search.codal.ir')return new Response('',{status:503});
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
  assert.equal(upstreamCalls,3);
  const payload=await allowed.json();
  assert.equal(payload.contentType,'application/json; charset=utf-8');
  assert.equal(payload.source,'TSETMC_CODAL_MIRROR');
  assert.equal(payload.directCodal,false);
  assert.equal(payload.fallbackUsed,true);
  assert.equal(payload.fallbackReason,'CODAL_HTTP_ERROR');
  assert.match(payload.raw,/Letters/);
 }finally{globalThis.fetch=originalFetch;}
});

test('CODAL proxy prefers the official search host and does not call the mirror on valid results',async()=>{
 const {proxyCodalSearch,codalDirectPayloadValid}=await api();let calls=0;
 const invalid=await proxyCodalSearch('bad symbol',async()=>{calls++;throw Error('must not call');});
 assert.equal(invalid.status,400);assert.equal(calls,0);
 const directBody={Total:1,Page:1,Letters:[{
  Symbol:'ونوین',Title:'صورت‌های مالی',TracingNo:'123456',
  PublishDateTime:'1405/09/15',HasExcel:true,HasPdf:true
 }]};
 const direct=await proxyCodalSearch('ونوین',async(url,options)=>{
  calls++;
  const parsed=new URL(url);
  assert.equal(parsed.origin,'https://search.codal.ir');
  assert.equal(parsed.pathname,'/api/search/v2/q');
  assert.equal(parsed.searchParams.get('Symbol'),'ونوین');
  assert.equal(parsed.searchParams.get('PageNumber'),'1');
  assert.equal(options.method,'GET');assert.equal(options.cache,'no-store');
  assert.equal(options.redirect,'error');assert.equal(options.headers.Accept,'application/json');
  return new Response(JSON.stringify(directBody),{status:200,headers:{'Content-Type':'application/json; charset=utf-8'}});
 });
 assert.equal(calls,1);
 assert.equal(direct.status,200);
 assert.equal(direct.body.source,'CODAL_DIRECT');
 assert.equal(direct.body.directCodal,true);
 assert.equal(direct.body.originVerified,true);
 assert.equal(direct.body.fallbackUsed,false);
 assert.equal(JSON.parse(direct.body.raw).Letters[0].TracingNo,'123456');
 const empty=await proxyCodalSearch('ونوین',async()=>new Response(JSON.stringify({Total:0,Page:1,Letters:[]}),{
  status:200,headers:{'Content-Type':'application/json'}
 }));
 assert.equal(empty.body.source,'CODAL_DIRECT');
 assert.equal(empty.body.fallbackUsed,false);
 const xml='<SearchReportListDto><Total>0</Total><Page>1</Page></SearchReportListDto>';
 assert.equal(codalDirectPayloadValid(xml,'application/xml'),true);
 assert.equal(codalDirectPayloadValid('<html>blocked</html>','text/html'),false);
});

test('CODAL proxy uses TSETMC only after transient direct-source failure and keeps provenance',async()=>{
 const {proxyCodalSearch}=await api();let called=0;
 const good=await proxyCodalSearch('ونوین',async(url,options)=>{
  called++;
  const parsed=new URL(url);
  if(parsed.hostname==='search.codal.ir'){
   assert.equal(parsed.pathname,'/api/search/v2/q');
   throw new TypeError('fetch failed',{cause:{code:'EAI_AGAIN'}});
  }
  assert.equal(parsed.hostname,'cdn.tsetmc.com');
  assert.equal(options.method,'GET');assert.equal(options.redirect,'error');
  assert.equal(options.headers.Accept,'application/json');
  assert.match(options.headers['User-Agent'],/^Mozilla/);
  assert.equal(options.headers.Referer,'https://www.tsetmc.com/');
  if(parsed.pathname.includes('/Instrument/GetInstrumentSearch/')){
   assert.ok(decodeURIComponent(parsed.pathname).endsWith('/ونوین'));
   return new Response(JSON.stringify({instrumentSearch:[{lVal18AFC:'ونوین',insCode:'12345678901234567'}]}),{
    status:200,headers:{'Content-Type':'application/json'}
   });
  }
  assert.equal(parsed.pathname,'/api/Codal/GetPreparedDataByInsCode/50/12345678901234567');
  return new Response(JSON.stringify({preparedData:[{
   symbol:'ونوین',title:'صورت‌های مالی',tracingNo:'123456',publishDateTime_DEven:20261206,
   hasExcelReport:1,hasPDFReport:2,mainTableRowID:789,attachmentID:456
  }]}),{status:200,headers:{'Content-Type':'application/json'}});
 });
 assert.equal(good.status,200);assert.equal(called,3);
 assert.equal(good.body.source,'TSETMC_CODAL_MIRROR');assert.equal(good.body.directCodal,false);
 assert.equal(good.body.originVerified,false);assert.equal(good.body.fallbackUsed,true);
 assert.equal(good.body.fallbackReason,'CODAL_NETWORK_ERROR');
 assert.equal(good.body.primaryFailure,'CODAL_NETWORK_ERROR');
 const payload=JSON.parse(good.body.raw);
 assert.equal(payload.Letters.length,1);assert.equal(payload.Letters[0].TracingNo,'123456');
 assert.equal(payload.Letters[0].PublishDateTime,'1405/09/15');
 assert.equal(payload.Letters[0].HasExcel,true);assert.equal(payload.Letters[0].HasPdf,true);
 let limitedCalls=0;
 const limited=await proxyCodalSearch('ونوین',async()=>{limitedCalls++;return new Response('',{status:429});});
 assert.equal(limited.status,429);assert.equal(limitedCalls,1);
 let deniedCalls=0;
 const denied=await proxyCodalSearch('ونوین',async()=>{deniedCalls++;return new Response('',{status:403});});
 assert.equal(denied.status,403);assert.equal(deniedCalls,1);
 const failed=await proxyCodalSearch('ونوین',async()=>{throw new TypeError('fetch failed',{cause:{code:'EAI_AGAIN'}});});
 assert.equal(failed.status,502);assert.equal(failed.body.error,'UPSTREAM_NETWORK_ERROR');
 assert.equal(failed.body.fallbackUsed,true);assert.equal(failed.body.primaryFailure,'CODAL_NETWORK_ERROR');
 assert.equal(failed.body.networkCategory,'DNS');assert.equal(failed.body.networkErrorType,'TypeError');
 let timeoutCalls=0;
 const timeout=await proxyCodalSearch('ونوین',async()=>{
  timeoutCalls++;throw new TypeError('fetch failed',{cause:{code:'UND_ERR_CONNECT_TIMEOUT'}});
 });
 assert.equal(timeoutCalls,3);
 assert.equal(timeout.status,502);assert.equal(timeout.body.error,'UPSTREAM_NETWORK_ERROR');
 assert.equal(timeout.body.attempts,2);assert.equal(timeout.body.networkCategory,'CONNECT_TIMEOUT');
 assert.equal(timeout.body.networkErrorType,'TypeError');
 assert.equal(timeout.body.primaryFailure,'CODAL_NETWORK_ERROR');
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
 assert.equal(failed.body.networkCategory,'UNKNOWN');
 assert.equal(failed.body.networkErrorType,'TypeError');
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
