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
 const parts=good.split('.');
 const forgedSignature=(parts[2][0]==='A'?'B':'A')+parts[2].slice(1);
 const invalid=[
  ['missing',null],
  ['forged signature',parts[0]+'.'+parts[1]+'.'+forgedSignature],
  ['expired',await signedToken({exp:Math.floor(Date.now()/1000)-1})],
  ['wrong audience',await signedToken({aud:'someone-else'})],
  ['wrong issuer',await signedToken({iss:'fake'})],
  ['excessive lifetime',await signedToken({exp:Math.floor(Date.now()/1000)+7200})],
  ['invalid subject',await signedToken({sub:'bad space'})],
  ['wrong algorithm',await signedToken({}, {alg:'none'})],
  ['unsupported critical header',await signedToken({}, {crit:'b64'})],
  ['malformed token','invalid'],
  ['oversized token','x'.repeat(6000)]
 ];
 for(const [label,token] of invalid){
  const storage=db(),response=await worker.fetch(req(token),env(storage));
  assert.equal(response.status,401,label);
  assert.equal(storage.calls.length,0,label);
 }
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
  if(parsed.hostname==='search.codal.ir')return new Response('temporary unavailable',{status:503});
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
  assert.match(payload.raw,/Letters/);
 }finally{globalThis.fetch=originalFetch;}
});

test('CODAL proxy prefers official XML and labels its source accurately',async()=>{
 const {proxyCodalSearch,proxyOfficialCodalSearch}=await api();let called=0;
 const invalid=await proxyCodalSearch('bad symbol',async()=>{called++;throw Error('must not call');});
 assert.equal(invalid.status,400);assert.equal(called,0);
 const xml='<SearchReportListDto><Total>1</Total><Page>1</Page><Letters><CodalLetterHeaderDto><Symbol>ونوین</Symbol><Title>گزارش رسمی</Title><TracingNo>123456</TracingNo><PublishDateTime>1405/09/15</PublishDateTime><HasExcel>true</HasExcel><HasPdf>true</HasPdf><Url>/Reports/Decision.aspx?LetterSerial=ABCDEFGH</Url><ExcelUrl>/service/Excel/GetAll/ABCDEFGH/0</ExcelUrl></CodalLetterHeaderDto></Letters></SearchReportListDto>';
 const good=await proxyCodalSearch('ونوین',async(url,options)=>{
  called++;
  const parsed=new URL(url);
  assert.equal(parsed.hostname,'search.codal.ir');
  assert.equal(parsed.pathname,'/api/search/v2/q');
  assert.equal(parsed.searchParams.get('Symbol'),'ونوین');
  assert.equal(options.method,'GET');assert.equal(options.redirect,'manual');
  assert.equal(options.headers.Accept,'application/json, application/xml, text/xml;q=0.9');
  return new Response(xml,{status:200,headers:{'Content-Type':'application/xml; charset=utf-8'}});
 });
 assert.equal(good.status,200);assert.equal(called,1);
 assert.equal(good.body.source,'CODAL_DIRECT');assert.equal(good.body.directCodal,true);
 assert.equal(good.body.originVerified,true);assert.equal(good.body.fallbackUsed,false);
 assert.equal(good.body.contentType,'application/xml; charset=utf-8');
 assert.match(good.body.raw,/SearchReportListDto/);
 const direct=await proxyOfficialCodalSearch('ونوین',async()=>new Response('<html>blocked</html>',{
  status:200,headers:{'Content-Type':'text/html'}
 }));
 assert.equal(direct.status,502);assert.equal(direct.body.error,'CODAL_RESPONSE_UNVERIFIED');
});
test('CODAL proxy uses TSETMC only after transient official CODAL failure',async()=>{
 const {proxyCodalSearch}=await api();let called=0;
 const fallback=await proxyCodalSearch('ونوین',async(url,options)=>{
  called++;
  const parsed=new URL(url);
  if(parsed.hostname==='search.codal.ir')throw new TypeError('fetch failed',{cause:{code:'EAI_AGAIN'}});
  assert.equal(parsed.hostname,'cdn.tsetmc.com');
  assert.equal(options.method,'GET');assert.equal(options.redirect,'manual');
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
 assert.equal(fallback.status,200);assert.equal(called,3);
 assert.equal(fallback.body.source,'TSETMC_CODAL_MIRROR');assert.equal(fallback.body.directCodal,false);
 assert.equal(fallback.body.fallbackUsed,true);assert.equal(fallback.body.fallbackReason,'CODAL_NETWORK_ERROR');
 const payload=JSON.parse(fallback.body.raw);
 assert.equal(payload.Letters.length,1);assert.equal(payload.Letters[0].TracingNo,'123456');
 assert.equal(payload.Letters[0].PublishDateTime,'1405/09/15');
 assert.equal(payload.Letters[0].HasExcel,true);assert.equal(payload.Letters[0].HasPdf,true);
});
test('CODAL 403, 429 and unverified challenge pages do not trigger mirror bypass',async()=>{
 const {proxyCodalSearch}=await api();let calls=0;
 const denied=await proxyCodalSearch('ونوین',async()=>{calls++;return new Response('',{status:403});});
 assert.equal(denied.status,403);assert.equal(denied.body.error,'CODAL_ACCESS_DENIED');assert.equal(calls,1);
 const limited=await proxyCodalSearch('ونوین',async()=>{calls++;return new Response('',{status:429});});
 assert.equal(limited.status,429);assert.equal(limited.body.error,'CODAL_RATE_LIMITED');assert.equal(calls,2);
 const challenge=await proxyCodalSearch('ونوین',async()=>{calls++;return new Response('<html>challenge</html>',{status:200,headers:{'Content-Type':'text/html'}});});
 assert.equal(challenge.status,502);assert.equal(challenge.body.error,'CODAL_RESPONSE_UNVERIFIED');assert.equal(calls,3);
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
  ['closing-price',{instrumentId:'12345678901234567'},'/ClosingPrice/GetClosingPriceInfo/12345678901234567',{closingPriceInfo:{insCode:'12345678901234567',pClosing:123}}],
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
   assert.equal(options.redirect,'manual');
   assert.equal(options.headers.Accept,'application/json');
   assert.ok(options.headers['User-Agent'].startsWith('Mozilla/5.0 '));
   assert.equal(options.headers.Referer,'https://www.tsetmc.com/');
   return new Response(JSON.stringify(body),{status:200,headers:{'Content-Type':'application/json; charset=utf-8'}});
  });
  assert.equal(result.status,200);
  assert.deepEqual(result.body,body);
 }
});



test('TSETMC quote and daily-history responses require exact string instrument identity',async()=>{
 const {proxyTsetmcRequest}=await api();
 const id='12345678901234567';
 for(const insCode of [undefined,'0','12345678901234568',Number(id),null]){
  const body={closingPriceInfo:{pClosing:123}};
  if(insCode!==undefined)body.closingPriceInfo.insCode=insCode;
  const result=await proxyTsetmcRequest('closing-price',{instrumentId:id},async()=>new Response(JSON.stringify(body),{
   status:200,headers:{'Content-Type':'application/json'}
  }));
  assert.equal(result.status,502);
  assert.equal(result.body.error,'UPSTREAM_INSTRUMENT_IDENTITY_UNVERIFIED');
 }
 const valid=await proxyTsetmcRequest('closing-price',{instrumentId:id},async()=>new Response(
  JSON.stringify({closingPriceInfo:{insCode:id,pClosing:123}}),{
   status:200,headers:{'Content-Type':'application/json'}
  }));
 assert.equal(valid.status,200);
 const dailyCases=[
  [{insCode:id,dEven:20261220,pClosing:123}],
  [{dEven:20261220,pClosing:123}],
  [{insCode:'0',dEven:20261220,pClosing:123}],
  [{insCode:Number(id),dEven:20261220,pClosing:123}],
  [{insCode:'12345678901234568',dEven:20261220,pClosing:123}]
 ];
 for(const rows of dailyCases.slice(1)){
  const result=await proxyTsetmcRequest('daily-history',{instrumentId:id},async()=>new Response(
   JSON.stringify({closingPriceDaily:rows}),{status:200,headers:{'Content-Type':'application/json'}}
  ));
  assert.equal(result.status,502);
  assert.equal(result.body.error,'UPSTREAM_INSTRUMENT_IDENTITY_UNVERIFIED');
 }
 const daily=await proxyTsetmcRequest('daily-history',{instrumentId:id},async()=>new Response(
  JSON.stringify({closingPriceDaily:dailyCases[0]}),{status:200,headers:{'Content-Type':'application/json'}}
 ));
 assert.equal(daily.status,200);
});

test('optional Iran relay is server-to-server, allowlisted, authenticated and verifies provenance plus payload hash',async()=>{
 const {proxyTsetmcRequest}=await api();
 const id='46348559193224090';
 const token='relay-test-token-0123456789-abcdefghijklmnopqrstuvwxyz';
 const env={TSETMC_IRAN_RELAY_URL:'https://sahamban-codal-relay.liara.run',TSETMC_IRAN_RELAY_TOKEN:token};
 const raw=JSON.stringify({closingPriceInfo:{insCode:id,dEven:20261222,pClosing:5860,pDrCotVal:5950}});
 const {createHash}=require('node:crypto');
 let calls=0;
 const result=await proxyTsetmcRequest('closing-price',{instrumentId:id},async(url,options)=>{
  calls++;
  assert.equal(url,'https://sahamban-codal-relay.liara.run/v1/tsetmc/folad/quote');
  assert.equal(options.method,'GET');
  assert.equal(options.cache,'no-store');
  assert.equal(options.redirect,'manual');
  assert.equal(options.headers.Accept,'application/json');
  assert.equal(options.headers.Authorization,'Bearer '+token);
  assert.equal(options.headers.Origin,undefined);
  return new Response(raw,{status:200,headers:{
   'content-type':'application/json',
   'x-sahamban-relay-transport':'iran',
   'x-sahamban-relay-source':'TSETMC_DIRECT',
   'x-sahamban-relay-upstream-status':'200',
   'x-sahamban-relay-upstream-url':'https://cdn.tsetmc.com/api/ClosingPrice/GetClosingPriceInfo/'+id,
   'x-sahamban-relay-payload-sha256':createHash('sha256').update(raw).digest('hex')
  }});
 },env);
 assert.equal(calls,1);
 assert.equal(result.status,200);
 assert.equal(result.transport,'IRAN_RELAY');
 assert.deepEqual(result.body.closingPriceInfo,{insCode:id,dEven:20261222,pClosing:5860,pDrCotVal:5950});
});

test('Iran relay fails closed for partial/invalid configuration, bad provenance, bad hashes and denied access',async()=>{
 const {proxyTsetmcRequest}=await api();
 const id='46348559193224090';
 const token='relay-test-token-0123456789-abcdefghijklmnopqrstuvwxyz';
 let calls=0;
 const fetchImpl=async()=>{calls++;throw Error('must not fetch');};
 for(const env of [
  {TSETMC_IRAN_RELAY_URL:'https://sahamban-codal-relay.liara.run'},
  {TSETMC_IRAN_RELAY_TOKEN:token},
  {TSETMC_IRAN_RELAY_URL:'https://evil.example',TSETMC_IRAN_RELAY_TOKEN:token},
  {TSETMC_IRAN_RELAY_URL:'http://sahamban-codal-relay.liara.run',TSETMC_IRAN_RELAY_TOKEN:token},
  {TSETMC_IRAN_RELAY_URL:'https://user@sahamban-codal-relay.liara.run',TSETMC_IRAN_RELAY_TOKEN:token},
  {TSETMC_IRAN_RELAY_URL:'https://sahamban-codal-relay.liara.run/path',TSETMC_IRAN_RELAY_TOKEN:token}
 ]){
  const result=await proxyTsetmcRequest('closing-price',{instrumentId:id},fetchImpl,env);
  assert.equal(result.status,503);
  assert.equal(result.body.error,'IRAN_RELAY_CONFIGURATION_INVALID');
 }
 assert.equal(calls,0);
 const env={TSETMC_IRAN_RELAY_URL:'https://sahamban-codal-relay.liara.run',TSETMC_IRAN_RELAY_TOKEN:token};
 const raw=JSON.stringify({closingPriceInfo:{insCode:id,pClosing:1}});
 const {createHash}=require('node:crypto');
 const headers={
  'content-type':'application/json',
  'x-sahamban-relay-transport':'iran',
  'x-sahamban-relay-source':'TSETMC_DIRECT',
  'x-sahamban-relay-upstream-status':'200',
  'x-sahamban-relay-upstream-url':'https://cdn.tsetmc.com/api/ClosingPrice/GetClosingPriceInfo/'+id,
  'x-sahamban-relay-payload-sha256':createHash('sha256').update(raw).digest('hex')
 };
 for(const [status,extra,expected] of [
  [200,{'x-sahamban-relay-source':'CODAL_DIRECT'},'IRAN_RELAY_PROVENANCE_UNVERIFIED'],
  [200,{'x-sahamban-relay-payload-sha256':'0'.repeat(64)},'IRAN_RELAY_PAYLOAD_HASH_MISMATCH'],
  [200,{'x-sahamban-relay-upstream-url':'https://evil.example/quote'},'IRAN_RELAY_PROVENANCE_UNVERIFIED'],
  [403,{},'IRAN_RELAY_AUTH_FAILED'],
  [429,{},'IRAN_RELAY_RATE_LIMITED'],
  [302,{},'IRAN_RELAY_UPSTREAM_UNVERIFIED']
 ]){
  const result=await proxyTsetmcRequest('closing-price',{instrumentId:id},async()=>new Response(raw,{status,headers:{...headers,...extra}}),env);
  assert.equal(result.body.error,expected);
 }
 assert.equal(calls,0);
});

test('Iran relay is used only for the fixed Folad symbol/code and never falls back after relay failure',async()=>{
 const {proxyTsetmcRequest}=await api();
 const token='relay-test-token-0123456789-abcdefghijklmnopqrstuvwxyz';
 const env={TSETMC_IRAN_RELAY_URL:'https://sahamban-codal-relay.liara.run',TSETMC_IRAN_RELAY_TOKEN:token};
 let calls=[];
 const other=await proxyTsetmcRequest('closing-price',{instrumentId:'12345678901234567'},async(url)=>{
  calls.push(String(url));
  return new Response(JSON.stringify({closingPriceInfo:{insCode:'12345678901234567',pClosing:123}}),{
   status:200,headers:{'content-type':'application/json'}
  });
 },env);
 assert.equal(other.status,200);
 assert.deepEqual(calls,['https://cdn.tsetmc.com/api/ClosingPrice/GetClosingPriceInfo/12345678901234567']);
 calls=[];
 const denied=await proxyTsetmcRequest('closing-price',{instrumentId:'46348559193224090'},async(url)=>{
  calls.push(String(url));return new Response('denied',{status:403});
 },env);
 assert.equal(denied.status,503);
 assert.equal(denied.body.error,'IRAN_RELAY_AUTH_FAILED');
 assert.deepEqual(calls,['https://sahamban-codal-relay.liara.run/v1/tsetmc/folad/quote']);
});

test('TSETMC proxy rejects redirects in manual mode without following or retrying them',async()=>{
 const {proxyTsetmcRequest}=await api();let calls=0;
 const result=await proxyTsetmcRequest('instrument-search',{symbol:'فولاد'},async(url,options)=>{
  calls++;
  assert.equal(new URL(url).origin,'https://cdn.tsetmc.com');
  assert.equal(options.redirect,'manual');
  return new Response('',{status:302,headers:{Location:'https://evil.example/redirect'}});
 });
 assert.equal(calls,1);
 assert.equal(result.status,502);
 assert.equal(result.body.error,'UPSTREAM_HTTP_ERROR');
 assert.equal(result.body.upstreamStatus,302);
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
  calls++;throw new TypeError('fetch failed',{cause:{code:'UND_ERR_CONNECT_TIMEOUT'}});
 });
 assert.equal(calls,2);
 assert.equal(failed.status,502);
 assert.equal(failed.body.error,'UPSTREAM_NETWORK_ERROR');
 assert.equal(failed.body.attempts,2);
 assert.equal(failed.body.networkCategory,'CONNECT_TIMEOUT');
 assert.equal(failed.body.errorName,'TypeError');
 assert.equal(failed.body.causeCode,'UND_ERR_CONNECT_TIMEOUT');
 calls=0;
 const unclassified=await proxyTsetmcRequest('instrument-search',{symbol:'فولاد'},async()=>{
  calls++;throw new TypeError('fetch failed');
 });
 assert.equal(calls,2);
 assert.equal(unclassified.status,502);
 assert.equal(unclassified.body.networkCategory,'FETCH_FAILED_UNCLASSIFIED');
 assert.equal(unclassified.body.errorName,'TypeError');
 assert.equal(unclassified.body.causeCode,null);
});



test('TSETMC access denial never retries the secondary CDN mirror',async()=>{
 const {proxyTsetmcRequest}=await api();
 for(const status of [401,403]){
  let calls=0;
  const result=await proxyTsetmcRequest('instrument-search',{symbol:'فولاد'},async url=>{
   calls++;assert.equal(new URL(url).hostname,'cdn.tsetmc.com');
   return new Response('private denial body',{status});
  });
  assert.equal(calls,1);
  assert.equal(result.status,502);
  assert.equal(result.body.error,'UPSTREAM_ACCESS_DENIED');
  assert.equal(result.body.upstreamStatus,status);
 }
});

test('Iran relay timeout is bounded and returned without direct-CDN fallback',async()=>{
 const {proxyTsetmcRequest}=await api();
 const env={TSETMC_IRAN_RELAY_URL:'https://sahamban-codal-relay.liara.run',
  TSETMC_IRAN_RELAY_TOKEN:'relay-test-token-0123456789-abcdefghijklmnopqrstuvwxyz'};
 let calls=0;
 const result=await proxyTsetmcRequest('closing-price',{instrumentId:'46348559193224090'},async()=>{
  calls++;throw new DOMException('relay timeout','AbortError');
 },env);
 assert.equal(calls,1);
 assert.equal(result.status,504);
 assert.equal(result.body.error,'IRAN_RELAY_TIMEOUT');
});

test('TSETMC upstream diagnostic logs expose only bounded redacted error hints',async()=>{
 const {proxyTsetmcRequest}=await api();
 const originalConsoleError=console.error,logs=[];
 console.error=(...args)=>logs.push(args.join(' '));
 let result;
 try{
  result=await proxyTsetmcRequest('instrument-search',{symbol:'فولاد'},async()=>{
   throw new TypeError('fetch failed',{cause:Object.assign(
    new Error('connect timeout for https://cdn.tsetmc.com/api?token=secret 192.0.2.1'),
    {code:'UND_ERR_CONNECT_TIMEOUT'}
   )});
  });
 }finally{console.error=originalConsoleError;}
 assert.equal(result.status,502);
 assert.equal(result.body.networkCategory,'CONNECT_TIMEOUT');
 assert.equal(result.body.messageHints,undefined);
 assert.equal(logs.length,2);
 const first=JSON.parse(logs[0]),second=JSON.parse(logs[1]);
 assert.equal(first.event,'TSETMC_UPSTREAM_NETWORK_FAILURE');
 assert.equal(first.host,'cdn.tsetmc.com');
 assert.equal(first.attempt,1);
 assert.equal(first.networkCategory,'CONNECT_TIMEOUT');
 assert.deepEqual(first.messageHints,['fetch failed','connect timeout for [url] [ip]']);
 assert.equal(second.host,'cdn10.tsetmc.com');
 assert.equal(second.attempt,2);
 assert.deepEqual(second.messageHints,['fetch failed','connect timeout for [url] [ip]']);
 assert.doesNotMatch(logs.join(' '),/secret|192\.0\.2\.1|https?:\/\//);
});

test('TSETMC upstream HTTP failures log bounded Cloudflare metadata without exposing response bodies',async()=>{
 const {proxyTsetmcRequest}=await api();
 const originalConsoleError=console.error,logs=[];
 console.error=(...args)=>logs.push(args.join(' '));
 let result,calls=0;
 try{
  result=await proxyTsetmcRequest('instrument-search',{symbol:'فولاد'},async()=>{
   calls++;
   if(calls===1)throw new TypeError('fetch failed');
   return new Response('<html><head><title>Cloudflare Error 1016: Origin DNS error</title></head><body>secret token=abc</body></html>',{
    status:530,headers:{
     'Content-Type':'text/html; charset=UTF-8',
     'Server':'cloudflare',
     'CF-Ray':'abc123-FRA',
     'CF-Error-Type':'1xxx',
     'CF-Error-Origin':'origin'
    }
   });
  });
 }finally{console.error=originalConsoleError;}
 assert.equal(result.status,502);
 assert.equal(result.body.error,'UPSTREAM_HTTP_ERROR');
 assert.equal(result.body.upstreamStatus,530);
 assert.equal(result.body.attempts,2);
 assert.deepEqual(result.body.upstreamDiagnostics,{
  host:'cdn10.tsetmc.com',attempt:2,upstreamStatus:530,
  server:'cloudflare',contentType:'text/html; charset=UTF-8',
  cfRay:'abc123-FRA',cfErrorType:'1xxx',cfErrorOrigin:'origin',
  errorCode:'1016',errorTitle:'Cloudflare Error 1016: Origin DNS error'
 });
 assert.equal(logs.length,2);
 const networkRecord=logs.map(line=>JSON.parse(line)).find(item=>item.event==='TSETMC_UPSTREAM_NETWORK_FAILURE');
 assert.equal(networkRecord.host,'cdn.tsetmc.com');
 assert.equal(networkRecord.attempt,1);
 const record=logs.map(line=>JSON.parse(line)).find(item=>item.event==='TSETMC_UPSTREAM_HTTP_FAILURE');
 assert.equal(record.host,'cdn10.tsetmc.com');
 assert.equal(record.attempt,2);
 assert.equal(record.upstreamStatus,530);
 assert.equal(record.server,'cloudflare');
 assert.equal(record.cfRay,'abc123-FRA');
 assert.equal(record.cfErrorType,'1xxx');
 assert.equal(record.cfErrorOrigin,'origin');
 assert.equal(record.errorCode,'1016');
 assert.equal(record.errorTitle,'Cloudflare Error 1016: Origin DNS error');
 assert.doesNotMatch(logs.join(' '),/secret|token=abc|https?:\/\//);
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



test('TSETMC public route forwards Folad only through the private relay when both bindings are present',async()=>{
 const worker=(await api()).default;
 const id='46348559193224090',token='relay-test-token-0123456789-abcdefghijklmnopqrstuvwxyz';
 const raw=JSON.stringify({closingPriceInfo:{insCode:id,pClosing:5860,pDrCotVal:5950}});
 const {createHash}=require('node:crypto');
 const original=globalThis.fetch;let calls=0;
 try{
  globalThis.fetch=async(url,options)=>{
   calls++;assert.equal(url,'https://sahamban-codal-relay.liara.run/v1/tsetmc/folad/quote');
   assert.equal(options.headers.Authorization,'Bearer '+token);
   assert.equal(options.headers.Origin,undefined);
   return new Response(raw,{status:200,headers:{
    'content-type':'application/json','x-sahamban-relay-transport':'iran',
    'x-sahamban-relay-source':'TSETMC_DIRECT','x-sahamban-relay-upstream-status':'200',
    'x-sahamban-relay-upstream-url':'https://cdn.tsetmc.com/api/ClosingPrice/GetClosingPriceInfo/'+id,
    'x-sahamban-relay-payload-sha256':createHash('sha256').update(raw).digest('hex')
   }});
  };
  const response=await worker.fetch(new Request('https://worker.example/api/v1/public/tsetmc?resource=closing-price&instrumentId='+id,{
   headers:{Origin:origin}
  }),{...env(),TSETMC_IRAN_RELAY_URL:'https://sahamban-codal-relay.liara.run',TSETMC_IRAN_RELAY_TOKEN:token});
  assert.equal(response.status,200);
  assert.equal(response.headers.get('Access-Control-Allow-Origin'),origin);
  assert.deepEqual(await response.json(),JSON.parse(raw));
  assert.equal(calls,1);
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
 const oversized=await proxyCodalSearch('ونوین',async(url)=>new URL(url).hostname==='search.codal.ir'
  ?new Response('',{status:503})
  :new Response('آ'.repeat(2200000),{headers:{'Content-Type':'application/json'}}));
 assert.equal(oversized.status,502);assert.equal(oversized.body.error,'UPSTREAM_RESPONSE_TOO_LARGE');
});


test('historical CODAL event search validates a bounded Jalali window and preserves official query filters',async()=>{
 const {proxyOfficialCodalEventSearch}=await api();let calls=0;
 const result=await proxyOfficialCodalEventSearch('فولاد',{
  pageNumber:2,fromDate:'1404/07/09',toDate:'1405/03/08'
 },async(url,options)=>{
  calls++;
  const parsed=new URL(url);
  assert.equal(parsed.origin,'https://search.codal.ir');
  assert.equal(parsed.pathname,'/api/search/v2/q');
  assert.equal(parsed.searchParams.get('Symbol'),'فولاد');
  assert.equal(parsed.searchParams.get('PageNumber'),'2');
  assert.equal(parsed.searchParams.get('FromDate'),'1404/07/09');
  assert.equal(parsed.searchParams.get('ToDate'),'1405/03/08');
  assert.equal(parsed.searchParams.get('LetterType'),'-1');
  assert.equal(options.method,'GET');
  assert.equal(options.redirect,'manual');
  return new Response(JSON.stringify({Total:0,Page:2,Letters:[]}),{
   status:200,headers:{'Content-Type':'application/json; charset=utf-8'}
  });
 });
 assert.equal(calls,1);assert.equal(result.status,200);
 assert.equal(result.body.source,'CODAL_DIRECT');
 assert.equal(result.body.directCodal,true);
 assert.equal(result.body.originVerified,true);
 assert.equal(result.body.fallbackUsed,false);
});

test('historical CODAL event search rejects invalid dates, reversed windows and page overflow before network access',async()=>{
 const {proxyOfficialCodalEventSearch}=await api();let calls=0;
 const fetcher=async()=>{calls++;throw Error('must not fetch');};
 for(const query of [
  {pageNumber:1,fromDate:'1405/13/01',toDate:'1405/13/02'},
  {pageNumber:1,fromDate:'1405/03/09',toDate:'1405/03/08'},
  {pageNumber:11,fromDate:'1404/07/09',toDate:'1405/03/08'},
  {pageNumber:1,fromDate:'1404/07/31',toDate:'1405/03/08'},
  {pageNumber:1,fromDate:'1404/07/09',toDate:'1405/03/08',extra:'bad'}
 ]){
  const result=await proxyOfficialCodalEventSearch('فولاد',query,fetcher);
  assert.equal(result.status,400);
 }
 assert.equal(calls,0);
 const badSymbol=await proxyOfficialCodalEventSearch('bad symbol',{
  pageNumber:1,fromDate:'1404/07/09',toDate:'1405/03/08'
 },fetcher);
 assert.equal(badSymbol.status,400);assert.equal(calls,0);
});

test('historical CODAL event search never falls back to recent TSETMC mirror metadata',async()=>{
 const {proxyOfficialCodalEventSearch}=await api();let calls=0;
 const result=await proxyOfficialCodalEventSearch('فولاد',{
  pageNumber:1,fromDate:'1404/07/09',toDate:'1405/03/08'
 },async()=>{calls++;throw new TypeError('fetch failed',{cause:{code:'EAI_AGAIN'}});});
 assert.equal(calls,1);
 assert.equal(result.status,502);
 assert.equal(result.body.error,'CODAL_NETWORK_ERROR');
 assert.equal(result.body.networkCategory,'DNS');
 assert.equal(result.body.errorName,'TypeError');
 assert.equal(result.body.causeCode,'EAI_AGAIN');
 assert.notEqual(result.body.source,'TSETMC_CODAL_MIRROR');
 const unclassified=await proxyOfficialCodalEventSearch('فولاد',{
  pageNumber:1,fromDate:'1404/07/09',toDate:'1405/03/08'
 },async()=>{throw new TypeError('fetch failed');});
 assert.equal(unclassified.status,502);
 assert.equal(unclassified.body.networkCategory,'FETCH_FAILED_UNCLASSIFIED');
 assert.equal(unclassified.body.errorName,'TypeError');
 assert.equal(unclassified.body.causeCode,null);
});

test('CODAL historical event-search route is exact-origin, GET-only, rate-limited and strict-query',async()=>{
 const worker=(await api()).default;
 const path='/api/v1/public/codal-event-search?symbol=%D9%81%D9%88%D9%84%D8%A7%D8%AF&pageNumber=1&fromDate=1404%2F07%2F09&toDate=1405%2F03%2F08';
 const request=(originValue=origin,method='GET',suffix='')=>new Request('https://worker.example'+path+suffix,{
  method,headers:{...(originValue?{Origin:originValue}:{}),'CF-Connecting-IP':'203.0.113.17'}
 });
 assert.equal((await worker.fetch(request('https://evil.example'),env())).status,403);
 assert.equal((await worker.fetch(request(null),env())).status,403);
 assert.equal((await worker.fetch(request(origin,'POST'),env())).status,405);
 assert.equal((await worker.fetch(request(origin,'GET','&symbol=%D8%B0%D9%88%D8%A8'),env())).status,400);
 assert.equal((await worker.fetch(request(origin,'GET','&other=1'),env())).status,400);
 let upstreamCalls=0;
 const denied=await worker.fetch(request(),{...env(),TSETMC_RATE_LIMITER:{async limit(input){
  assert.equal(input.key,'codal-events:203.0.113.17');return {success:false};
 }}});
 assert.equal(denied.status,429);
 const original=globalThis.fetch;
 try{
  globalThis.fetch=async(url)=>{
   upstreamCalls++;
   const parsed=new URL(url);
   assert.equal(parsed.searchParams.get('FromDate'),'1404/07/09');
   assert.equal(parsed.searchParams.get('ToDate'),'1405/03/08');
   return new Response(JSON.stringify({Total:0,Page:1,Letters:[]}),{
    status:200,headers:{'Content-Type':'application/json'}
   });
  };
  const good=await worker.fetch(request(),env());
  assert.equal(good.status,200);assert.equal(good.headers.get('Access-Control-Allow-Origin'),origin);
  assert.equal((await good.json()).source,'CODAL_DIRECT');
 }finally{globalThis.fetch=original;}
 assert.equal(upstreamCalls,1);
});

test('official CODAL document proxy accepts only fixed HTTPS CODAL hosts and verifies PDF bytes and SHA-256',async()=>{
 const {proxyOfficialCodalDocument}=await api();let calls=0;
 const originalUrl='https://www.codal.ir/Reports/Attachment.aspx?LetterSerial=ABCDEFGH';
 const pdf=new Uint8Array(Buffer.from('%PDF-1.7\nsynthetic isolated PDF fixture'));
 const result=await proxyOfficialCodalDocument(originalUrl,async(url,options)=>{
  calls++;assert.equal(url,originalUrl);assert.equal(options.method,'GET');
  assert.equal(options.redirect,'manual');assert.equal(options.credentials,'omit');
  return new Response(pdf,{status:200,headers:{'Content-Type':'application/pdf','Content-Length':String(pdf.length)}});
 });
 assert.equal(calls,1);assert.equal(result.status,200);
 assert.equal(result.body.format,'PDF');assert.equal(result.body.source,'CODAL_DIRECT');
 assert.equal(result.body.originVerified,true);assert.equal(result.body.originalUrl,originalUrl);
 assert.equal(result.body.bytes.length,pdf.length);assert.match(result.body.sha256,/^[a-f0-9]{64}$/);
});

test('official CODAL document proxy rejects unsafe hosts, redirects and non-document payloads',async()=>{
 const {proxyOfficialCodalDocument}=await api();let calls=0;
 const fetcher=async()=>{calls++;return new Response(Buffer.from('%PDF-1.7'));};
 for(const url of [
  'https://evil.example/Reports/Attachment.aspx?LetterSerial=ABCDEFGH',
  'http://www.codal.ir/Reports/Attachment.aspx?LetterSerial=ABCDEFGH',
  'https://www.codal.ir/Reports/Attachment.aspx',
  'https://www.codal.ir.evil.example/Reports/Attachment.aspx?LetterSerial=ABCDEFGH',
  'https://www.codal.ir:444/Reports/Attachment.aspx?LetterSerial=ABCDEFGH',
  'https://excel.codal.ir/service/Excel/GetAll/ABCDEFGH/0?x=1'
 ]){
  const result=await proxyOfficialCodalDocument(url,fetcher);
  assert.equal(result.status,400);
 }
 assert.equal(calls,0);
 const redirect=await proxyOfficialCodalDocument('https://www.codal.ir/Reports/Attachment.aspx?LetterSerial=ABCDEFGH',
  async()=>new Response('',{status:302,headers:{Location:'https://evil.example/file'}}));
 assert.equal(redirect.status,502);
 assert.equal(redirect.body.error,'CODAL_DOCUMENT_HTTP_ERROR');
 const html=await proxyOfficialCodalDocument('https://www.codal.ir/Reports/Attachment.aspx?LetterSerial=ABCDEFGH',
  async()=>new Response('<html>challenge</html>',{status:200,headers:{'Content-Type':'text/html'}}));
 assert.equal(html.status,502);assert.equal(html.body.error,'CODAL_DOCUMENT_FORMAT_UNRECOGNIZED');
});

test('official CODAL document route returns bounded verified binary with exact CORS and rate-limit controls',async()=>{
 const worker=(await api()).default;
 const originalUrl='https://www.codal.ir/Reports/Attachment.aspx?LetterSerial=ABCDEFGH';
 const path='/api/v1/public/codal-document?url='+encodeURIComponent(originalUrl);
 const request=(originValue=origin,method='GET',suffix='')=>new Request('https://worker.example'+path+suffix,{
  method,headers:{...(originValue?{Origin:originValue}:{}),'CF-Connecting-IP':'198.51.100.44'}
 });
 assert.equal((await worker.fetch(request('https://evil.example'),env())).status,403);
 assert.equal((await worker.fetch(request(null),env())).status,403);
 assert.equal((await worker.fetch(request(origin,'POST'),env())).status,405);
 assert.equal((await worker.fetch(request(origin,'GET','&url='+encodeURIComponent(originalUrl)),env())).status,400);
 let upstreamCalls=0;
 const denied=await worker.fetch(request(),{...env(),TSETMC_RATE_LIMITER:{async limit(input){
  assert.equal(input.key,'codal-document:198.51.100.44');return {success:false};
 }}});
 assert.equal(denied.status,429);assert.equal(upstreamCalls,0);
 const originalFetch=globalThis.fetch;
 try{
  globalThis.fetch=async(url,options)=>{
   upstreamCalls++;assert.equal(url,originalUrl);assert.equal(options.redirect,'manual');
   return new Response(Buffer.from('%PDF-1.7\nverified bytes'),{
    status:200,headers:{'Content-Type':'application/pdf'}
   });
  };
  const response=await worker.fetch(request(),env());
  assert.equal(response.status,200);
  assert.equal(response.headers.get('Access-Control-Allow-Origin'),origin);
  const exposedHeaders=(response.headers.get('Access-Control-Expose-Headers')||'').split(',').map(value=>value.trim().toLowerCase());
  for(const name of ['content-disposition','x-sahamban-source','x-sahamban-origin-verified','x-sahamban-original-url','x-sahamban-document-format','x-sahamban-document-sha256']){
   assert.ok(exposedHeaders.includes(name),'browser clients must be able to inspect '+name);
  }
  assert.equal(response.headers.get('X-Sahamban-Source'),'CODAL_DIRECT');
  assert.equal(response.headers.get('X-Sahamban-Origin-Verified'),'true');
  assert.equal(response.headers.get('X-Sahamban-Original-URL'),originalUrl);
  assert.match(response.headers.get('X-Sahamban-Document-SHA256'),/^[a-f0-9]{64}$/);
  assert.equal(String.fromCharCode(...new Uint8Array(await response.arrayBuffer()).slice(0,5)),'%PDF-');
 }finally{globalThis.fetch=originalFetch;}
 assert.equal(upstreamCalls,1);
});
