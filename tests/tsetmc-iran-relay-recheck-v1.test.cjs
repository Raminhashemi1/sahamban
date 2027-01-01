'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {assessRecheck,assessTrades,run,summarizeCodalAttachmentMetadata,safeOfficialCodalPdfUrl}=require('./tsetmc-iran-relay-capture-v1.cjs');
const code='46348559193224090';
const sample={dEven:20261219,hEven:121003,pClosing:6180,pDrCotVal:6160,priceYesterday:6000,zTotTran:26885,qTotTran5J:2609832043};
function fixture(){
  return {instrument:{insCode:code,lVal18AFC:'فولاد',instrumentID:'IRO1FOLD0001'},
    'daily-20261219':{insCode:code,dEven:20261219,pClosing:6190,zTotTran:30000},
    'intraday-20261219':[{insCode:code,...sample}]};
}
test('exact separately identified historical observations corroborate only archived fields, not live acceptance',()=>{
  const r=assessRecheck(fixture());
  assert.equal(r.snapshotCorroboration,'EXACT_FIELDS_CORROBORATED_BY_SEPARATE_ENDPOINTS');
  assert.equal(r.datedCloseRial,6190);
  assert.equal(r.quoteAcceptance,'UNVERIFIED');
  for(const k of ['liveAcceptance','physicalDeviceAccepted','priceAdjustmentAllowed','totalReturnApproved'])assert.equal(r[k],false);
});
test('sentinels, unsafe numbers, wrong instrument/date/time, duplicate rows and differing fields fail closed',()=>{
  for(const change of [
    p=>p.instrument.insCode='0',p=>p.instrument.insCode=Number(code),p=>p.instrument.instrumentID='OTHER',
    p=>p['daily-20261219'].insCode='0',p=>p['daily-20261219'].dEven=20261220,
    p=>p['intraday-20261219'][0].insCode=Number(code),p=>p['intraday-20261219'][0].insCode='0',
    p=>p['intraday-20261219'][0].pClosing=6181,p=>p['intraday-20261219'][0].hEven=121004,
    p=>p['intraday-20261219'][0].dEven=20261218,
    p=>p['intraday-20261219'].push({...p['intraday-20261219'][0]}),
    p=>delete p['intraday-20261219']
  ]){
    const p=fixture();change(p);
    assert.equal(assessRecheck(p).snapshotCorroboration,'UNVERIFIED');
  }
  assert.equal(assessRecheck({}).quoteAcceptance,'UNVERIFIED');
});


test('trade time-price pair never authenticates the archived quote or live market',()=>{
 const row={insCode:code,dEven:20261219,hEven:121003,pTran:6160,qTitTran:50,canceled:false};
 const r=assessTrades([row]);assert.equal(r.candidatePairStatus,'IDENTIFIED_NONCANCELED_TIME_PRICE_PAIR_PRESENT');assert.equal(r.explicitlyIdentifiedSampleRows,1);
 for(const key of ['completeTradeSequenceVerified','quoteSnapshotVerified','liveAcceptance','physicalDeviceAccepted','priceAdjustmentAllowed','totalReturnApproved'])assert.equal(r[key],false);
 for(const change of [{insCode:'0'},{insCode:null},{insCode:Number(code)},{dEven:20261220},{canceled:true},{canceled:null},{qTitTran:0}]){
  const x=assessTrades([{...row,...change}]);assert.equal(x.explicitlyIdentifiedSampleRows,0);assert.equal(x.candidatePairStatus,'TIME_PRICE_PAIR_WITHOUT_COMPLETE_IDENTITY_DATE_OR_CANCELLATION');
 }
 assert.equal(assessTrades([]).candidatePairStatus,'PAIR_NOT_FOUND');
});
test('one fixed trade GET preserves raw numeric ID and never promotes historical observations',async()=>{
 const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),crypto=require('node:crypto');
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'folad-trade-'));let calls=0;
 const raw='{"tradeHistory":[{"insCode":46348559193224090,"dEven":20261219,"hEven":121003,"pTran":6160,"qTitTran":50,"canceled":false}]}';
 try{
  const r=await run({appName:'sahamban-codal-relay',token:'test-token-0123456789-abcdefghijklmnop',mode:'trades',outputDir:dir,fetchImpl:async url=>{
   calls++;assert.equal(new URL(url).pathname,'/v1/tsetmc/folad/trades-20261219');
   return new Response(raw,{headers:{'content-type':'application/json','x-sahamban-relay-transport':'iran','x-sahamban-relay-source':'TSETMC_DIRECT','x-sahamban-relay-upstream-status':'200','x-sahamban-relay-upstream-url':'https://cdn.tsetmc.com/api/Trade/GetTradeHistory/46348559193224090/20261219/true','x-sahamban-relay-payload-sha256':crypto.createHash('sha256').update(raw).digest('hex')}});
  }});
  assert.equal(calls,1);assert.equal(r.transportStatus,'DATED_TRADE_PAYLOAD_CAPTURED');assert.equal(r.tradeDiagnostic.explicitlyIdentifiedSampleRows,1);assert.equal(r.quoteAcceptance,'UNVERIFIED');assert.equal(fs.readFileSync(path.join(dir,'trades-20261219.json'),'utf8'),raw);
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
});


test('fixed live session and dated trade corroboration cannot promote final acceptance',()=>{
 const {sessionOpen,assessSession}=require('./tsetmc-iran-relay-capture-v1.cjs');
 const now=new Date('2026-12-20T07:00:00Z');
 assert.equal(sessionOpen(now),true);
 for(const iso of ['2026-12-20T05:29:59Z','2026-12-20T09:00:00Z','2026-12-21T07:00:00Z'])assert.equal(sessionOpen(new Date(iso)),false);
 const q={insCode:code,dEven:20261220,lastHEven:102959,pClosing:6200,pDrCotVal:6190,zTotTran:25};
 const day={insCode:code,dEven:20261220,hEven:103000,pClosing:6200};
 const trade={insCode:code,dEven:20261220,hEven:102959,pTran:6190,qTitTran:50,nTran:25,canceled:0};
 const fixture=()=>({quote:{...q},'daily-20261220':{...day},'trades-20261220':[{...trade}]});
 const good=assessSession(fixture(),now);assert.equal(good.strictDatedEvidenceMatched,true);assert.equal(good.quoteAcceptance,'UNVERIFIED');assert.equal(good.liveAcceptance,false);
 for(const change of [p=>p.quote.insCode='0',p=>p.quote.lastHEven=100000,p=>p['daily-20261220'].insCode=null,p=>p['daily-20261220'].dEven=20261219,p=>p['daily-20261220'].pClosing=6199,p=>p['trades-20261220'][0].insCode=null,p=>p['trades-20261220'][0].dEven=0,p=>p['trades-20261220'][0].canceled=1,p=>p['trades-20261220'].push({...trade})]){const p=fixture();change(p);assert.equal(assessSession(p,now).strictDatedEvidenceMatched,false);}
});
test('session20 refuses network calls outside its fixed day and regular session',async()=>{
 let calls=0;
 await assert.rejects(run({mode:'session20',clock:()=>new Date('2026-12-20T09:00:00Z'),fetchImpl:async()=>{calls++;throw Error('unexpected');}}),/OUTSIDE_FIXED_TEHRAN_SESSION/);
 assert.equal(calls,0);
});


test('watch diagnostic requires unique exact identity and never treats hEven as lastHEven',()=>{
 const {assessWatch}=require('./tsetmc-iran-relay-capture-v1.cjs');
 const now=new Date('2026-12-20T07:00:00Z');
 const row={lva:'فولاد',insCode:code,dEven:20261220,hEven:102959,pcl:6200,pdv:6190};
 const trade={insCode:code,dEven:20261220,hEven:102959,pTran:6190,qTitTran:50,nTran:25,canceled:0};
 const fixture=()=>({'marketwatch-session':[{...row}],'trades-current':[{...trade}]});
 let p=fixture(),v=assessWatch(p,now);assert.equal(v.symbolAndCodeMatched,true);assert.equal(v.recordTime,102959);assert.equal(v.lastTradeTime,null);assert.equal(v.matchingIdentifiedTrade,false);
 p['marketwatch-session'][0].lastHEven=102959;v=assessWatch(p,now);assert.equal(v.matchingIdentifiedTrade,true);assert.equal(v.liveAcceptance,false);assert.equal(v.quoteAcceptance,'UNVERIFIED');
 for(const change of [p=>p['marketwatch-session'].push({...row}),p=>p['marketwatch-session'][0].insCode=Number(code),p=>p['marketwatch-session'][0].insCode='46348559193224089',p=>delete p['marketwatch-session'][0].dEven,p=>p['marketwatch-session'][0].pDrCotVal=6191,p=>p['trades-current'][0].insCode=null,p=>p['trades-current'][0].dEven=0]){
  p=fixture();p['marketwatch-session'][0].lastHEven=102959;change(p);assert.equal(assessWatch(p,now).matchingIdentifiedTrade,false);
 }
});
test('watch20 outside fixed session refuses all network calls',async()=>{
 let calls=0;
 await assert.rejects(run({mode:'watch20',clock:()=>new Date('2026-12-20T09:00:00Z'),fetchImpl:async()=>{calls++;throw Error('unexpected');}}),/OUTSIDE_FIXED_TEHRAN_SESSION/);
 assert.equal(calls,0);
});

test('diagnostic corroboration rejects an anonymous duplicate pair and missing closing price',()=>{
 const {assessSession,assessWatch}=require('./tsetmc-iran-relay-capture-v1.cjs');
 const now=new Date('2026-12-20T07:00:00Z');
 const trade={insCode:code,dEven:20261220,hEven:102959,pTran:6190,qTitTran:50,nTran:25,canceled:0};
 const q={insCode:code,dEven:20261220,lastHEven:102959,pClosing:6200,pDrCotVal:6190};
 const session={quote:q,'daily-20261220':{insCode:code,dEven:20261220,pClosing:6200},'trades-20261220':[trade,{...trade,insCode:null}]};
 assert.equal(assessSession(session,now).strictDatedEvidenceMatched,false);
 const watch={'marketwatch-session':[{...q,lva:'فولاد'}],'trades-current':[trade]};
 assert.equal(assessWatch(watch,now).matchingIdentifiedTrade,true);
 delete watch['marketwatch-session'][0].pClosing;
 assert.equal(assessWatch(watch,now).matchingIdentifiedTrade,false);
 assert.equal(assessWatch(watch,now).liveAcceptance,false);
});


test('followup captures exact recent history and detailed trades but only counts old CODAL metadata',async()=>{
 const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),crypto=require('node:crypto');
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'folad-followup-'));
 const routes={
  'recent-history-12':['/api/ClosingPrice/GetClosingPriceDailyList/'+code+'/12', '{"closingPriceDaily":[{"insCode":'+code+',"dEven":20261220,"pClosing":6200,"pDrCotVal":6190,"hEven":122959}]}'],
  'trades-20261220-detail':['/api/Trade/GetTradeHistory/'+code+'/20261220/false','{"tradeHistory":[{"insCode":'+code+',"dEven":20261220,"hEven":122958,"pTran":6190,"qTitTran":100,"nTran":10,"canceled":0}]}'],
  'codal-13663-attachment-metadata':['/api/Codal/GetFileAttachmentByTracingNo/13663','{"fileAttachment":[{"privateField":"DO_NOT_PERSIST_ME","url":"https://untrusted.invalid/"}]}']
 };
 const calls=[];
 try{
  const result=await run({appName:'sahamban-codal-relay',token:'test-token-0123456789-abcdefghijklmnop',mode:'followup20',outputDir:dir,fetchImpl:async url=>{
   const role=new URL(url).pathname.split('/').at(-1);calls.push(role);
   const [suffix,body]=routes[role];
   return new Response(body,{headers:{'content-type':'application/json','x-sahamban-relay-transport':'iran','x-sahamban-relay-source':'TSETMC_DIRECT','x-sahamban-relay-upstream-status':'200','x-sahamban-relay-upstream-url':'https://cdn.tsetmc.com'+suffix,'x-sahamban-relay-payload-sha256':crypto.createHash('sha256').update(body).digest('hex')}});
  }});
  assert.deepEqual(calls,Object.keys(routes));
  assert.equal(result.transportStatus,'FOLLOWUP_TRANSPORT_COMPLETE');
  assert.equal(result.followupDiagnostic.identifiedDatedClose,true);
  assert.equal(result.followupDiagnostic.numericLastPriceCorroborated,true);
  assert.equal(result.followupDiagnostic.attachmentMetadataRows,1);
  assert.equal(result.followupDiagnostic.directDecisionVerified,false);
  assert.equal(result.followupDiagnostic.liveAcceptance,false);
  assert.deepEqual(fs.readdirSync(dir).sort(),['capture.json','recent-history-12.json','trades-20261220-detail.json']);
  assert.ok(!fs.readFileSync(path.join(dir,'capture.json'),'utf8').includes('DO_NOT_PERSIST_ME'));
  assert.ok(!fs.readFileSync(path.join(dir,'capture.json'),'utf8').includes('untrusted.invalid'));
  const {assessFollowup}=require('./tsetmc-iran-relay-capture-v1.cjs');
  for(const identity of [null,'0',Number(code),'46348559193224089']){
   assert.equal(assessFollowup({'recent-history-12':[{insCode:identity,dEven:20261220,pClosing:6200,pDrCotVal:6190}]}).identifiedDatedClose,false);
  }
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
});


test('13663 uses one fixed TSETMC attachment-metadata GET and persists only a safe allowlisted summary',async()=>{
 const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),crypto=require('node:crypto');
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'folad-13663-attachment-'));
 const upstream='https://cdn.tsetmc.com/api/Codal/GetFileAttachmentByTracingNo/13663';
 const official='https://codal.ir/Reports/DownloadFile.aspx?id=AbCdEf123456%3D%3D';
 const raw=JSON.stringify({fileAttachment:[{fileId:'R3gWQQQaQQQZ9tP0924FBrkxtaWQ==',fileName:'تصمیمات مجمع.pdf',fileSize:12345,contentType:'application/pdf',downloadUrl:official,personalName:'PRIVATE PERSON',nationalCode:'00123456789',url:'https://untrusted.invalid/private'}]});
 let calls=0;
 const logged=[];
 const originalLog=console.log;
 try{
  console.log=(...args)=>logged.push(args.join(' '));
  const result=await run({appName:'sahamban-codal-relay',token:'test-token-0123456789-abcdefghijklmnop',mode:'attachment13663',outputDir:dir,fetchImpl:async url=>{
   calls++;assert.equal(new URL(url).pathname,'/v1/tsetmc/folad/codal-13663-attachment-metadata');
   return new Response(raw,{headers:{'content-type':'application/json','x-sahamban-relay-transport':'iran','x-sahamban-relay-source':'TSETMC_DIRECT','x-sahamban-relay-upstream-status':'200','x-sahamban-relay-upstream-url':upstream,'x-sahamban-relay-payload-sha256':crypto.createHash('sha256').update(raw).digest('hex')}});
  }});
  assert.equal(calls,1);
  assert.equal(result.transportStatus,'CODAL_13663_ATTACHMENT_METADATA_CAPTURED');
  assert.equal(result.requests.length,1);
  assert.equal(result.requests[0].rawPersisted,false);
  assert.equal(result.attachmentDiagnostic.rowCount,1);
  assert.equal(result.attachmentDiagnostic.fileKind,'PDF');
  assert.equal(result.attachmentDiagnostic.fileSizeBytes,12345);
  assert.deepEqual(result.attachmentDiagnostic.fileNameExtensions,['pdf']);
  assert.deepEqual(result.attachmentDiagnostic.officialDownloadUrls,[official]);
  assert.equal(result.attachmentDiagnostic.identifiers[0].value,'R3gWQQQaQQQZ9tP0924FBrkxtaWQ==');
  const saved=fs.readFileSync(path.join(dir,'capture.json'),'utf8');
  assert.ok(!saved.includes('PRIVATE PERSON'));
  assert.ok(!saved.includes('00123456789'));
  assert.ok(!saved.includes('untrusted.invalid'));
  assert.ok(!saved.includes('تصمیمات مجمع'));
  assert.deepEqual(fs.readdirSync(dir),['capture.json']);
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
});
test('13663 empty metadata is captured as an explicit no-attachment result, not a schema failure',async()=>{
 const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),crypto=require('node:crypto');
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'folad-13663-empty-'));
 const raw='{"fileAttachment":[]}';let calls=0;
 try{
  const result=await run({appName:'sahamban-codal-relay',token:'test-token-0123456789-abcdefghijklmnop',mode:'attachment13663',outputDir:dir,fetchImpl:async url=>{
   calls++;assert.equal(new URL(url).pathname,'/v1/tsetmc/folad/codal-13663-attachment-metadata');
   return new Response(raw,{headers:{'content-type':'application/json','x-sahamban-relay-transport':'iran','x-sahamban-relay-source':'TSETMC_DIRECT','x-sahamban-relay-upstream-status':'200','x-sahamban-relay-upstream-url':'https://cdn.tsetmc.com/api/Codal/GetFileAttachmentByTracingNo/13663','x-sahamban-relay-payload-sha256':crypto.createHash('sha256').update(raw).digest('hex')}});
  }});
  assert.equal(calls,1);
  assert.equal(result.transportStatus,'CODAL_13663_ATTACHMENT_METADATA_EMPTY');
  assert.equal(result.requests[0].status,'ATTACHMENT_METADATA_EMPTY');
  assert.equal(result.requests[0].rowCount,0);
  assert.equal(result.attachmentDiagnostic.rowCount,0);
  assert.deepEqual(result.attachmentDiagnostic.officialDownloadUrls,[]);
  assert.equal(result.attachmentDiagnostic.rawPersisted,false);
  assert.deepEqual(fs.readdirSync(dir),['capture.json']);
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
});
test('13663 attachment sanitizer rejects duplicate, non-CODAL and non-DownloadFile URLs and ambiguous rows',()=>{
 assert.equal(safeOfficialCodalPdfUrl('https://evil.invalid/Reports/DownloadFile.aspx?id=AbCdEf123456'),null);
 assert.equal(safeOfficialCodalPdfUrl('http://codal.ir/Reports/DownloadFile.aspx?id=AbCdEf123456'),null);
 assert.equal(safeOfficialCodalPdfUrl('https://codal.ir/Reports/Attachment.aspx?id=AbCdEf123456'),null);
 assert.equal(safeOfficialCodalPdfUrl('https://codal.ir/Reports/DownloadFile.aspx?id=AbCdEf123456&id=Other123456'),null);
 assert.equal(summarizeCodalAttachmentMetadata([]).rowCount,0);
 assert.equal(summarizeCodalAttachmentMetadata([]).fileKind,'NONE');
 assert.throws(()=>summarizeCodalAttachmentMetadata([{},{}]),/ROW_COUNT_UNEXPECTED/);
});


test('next-session 2027-01-02 is accepted only during the approved live Tehran session',()=>{
 const {nextSessionWindowOpen}=require('./tsetmc-iran-relay-capture-v1.cjs');
 assert.equal(nextSessionWindowOpen(new Date('2027-01-02T06:30:00Z')),true); // Saturday 10:00 Tehran
 assert.equal(nextSessionWindowOpen(new Date('2027-01-02T09:29:59Z')),true); // 12:59:59 Tehran
 assert.equal(nextSessionWindowOpen(new Date('2027-01-02T09:30:00Z')),false); // 13:00 Tehran, regular session closed
 for(const iso of ['2027-01-02T05:29:59Z','2027-01-02T09:30:00Z','2027-01-02T09:30:01Z','2026-12-26T06:30:00Z','2026-12-27T06:30:00Z']){
  assert.equal(nextSessionWindowOpen(new Date(iso)),false);
 }
});

test('next-session cross-endpoint evidence requires exact identity, date, close, last price and one matching trade',()=>{
 const {assessNextSession}=require('./tsetmc-iran-relay-capture-v1.cjs');
 const now=new Date('2027-01-02T06:30:00Z');
 const fixture=()=>({
  instrument:{insCode:code,lVal18AFC:'فولاد',instrumentID:'IRO1FOLD0001'},
  'daily-20270102':{insCode:code,dEven:20270102,pClosing:6000,pDrCotVal:6010},
  quote:{insCode:code,dEven:20270102,lastHEven:100000,pClosing:6000,pDrCotVal:6010},
  'marketwatch-session':[{lva:'فولاد',insCode:code,dEven:20270102,hEven:100000,lastHEven:100000,pcl:6000,pdv:6010}],
  'trades-current':[{insCode:code,dEven:20270102,hEven:100000,pTran:6010,qTitTran:50,nTran:10,canceled:0}]
 });
 const good=assessNextSession(fixture(),now);
 assert.equal(good.instrumentMetadataVerified,true);
 assert.equal(good.dailyRecordVerified,true);
 assert.equal(good.quoteIdentityVerified,true);
 assert.equal(good.marketwatch.matchingIdentifiedTrade,true);
 assert.equal(good.quoteLastTradeTimeMatchesMarketwatch,true);
 assert.equal(good.strictLiveEvidenceMatched,true);
 assert.equal(good.quoteAcceptance,'UNVERIFIED');
 assert.equal(good.liveAcceptance,false);
 for(const change of [
  p=>p.instrument.insCode='0',
  p=>p.instrument.instrumentID='OTHER',
  p=>p['daily-20270102'].insCode='0',
  p=>p['daily-20270102'].dEven=20261225,
  p=>p['daily-20270102'].pClosing=6001,
  p=>p.quote.insCode='0',
  p=>p.quote.dEven=20261225,
  p=>p.quote.pClosing=6001,
  p=>p.quote.pDrCotVal=6011,
  p=>p.quote.lastHEven=100001,
  p=>p.quote.lastHEven=0,
  p=>p.quote.lastHEven='100000',
  p=>delete p.quote.lastHEven,
  p=>p['marketwatch-session'][0].insCode='0',
  p=>p['marketwatch-session'][0].dEven=20261225,
  p=>delete p['marketwatch-session'][0].lastHEven,
  p=>p['trades-current'][0].insCode='0',
  p=>p['trades-current'][0].canceled=1,
  p=>p['trades-current'].push({...p['trades-current'][0]}),
  p=>p['marketwatch-session'].push({...p['marketwatch-session'][0]})
 ]){
  const payloads=fixture();change(payloads);
  assert.equal(assessNextSession(payloads,now).strictLiveEvidenceMatched,false);
 }
});

test('public next-session manifest is an explicit metadata/hash allowlist with no quote values or payload fields',()=>{
 const {createPublicNextSessionManifest}=require('./tsetmc-iran-relay-capture-v1.cjs');
 const report={
  mode:'nextsession20270102',
  finishedAt:'2027-01-02T06:31:00.000Z',
  transportStatus:'NEXT_SESSION_FIVE_PAYLOADS_CAPTURED',
  requests:[{
   role:'quote',status:'OFFICIAL_PAYLOAD_CAPTURED',httpStatus:200,
   sha256:'a'.repeat(64),byteCount:321,rowCount:1,
   upstreamUrl:'https://cdn.tsetmc.com/private?sentinel=987654321',
   file:'quote.json',rawResponse:'RAW_RESPONSE_SENTINEL'
  }],
  nextSessionDiagnostic:{
   instrumentMetadataVerified:true,dailyRecordVerified:true,quoteIdentityVerified:true,
   quoteClosingMatchesDaily:true,quoteClosingMatchesMarketwatch:true,
   quoteLastMatchesMarketwatch:true,quoteLastTradeTimeMatchesMarketwatch:true,
   dailyClosingMatchesMarketwatch:true,strictLiveEvidenceMatched:true,
   quoteClosingPriceRial:987654321,dailyClosingPriceRial:987654321,
   quoteLastPriceRial:987654322,quoteLastTradeTime:123456,
   marketwatch:{
    symbolAndCodeMatched:true,matchingIdentifiedTrade:true,
    closingPriceRial:987654321,lastPriceRial:987654322,
    recordTime:123456,lastTradeTime:123456,freshness:{status:'FRESH'}
   }
  },
  rawPayloads:{quote:{price:987654321}}
 };
 const manifest=createPublicNextSessionManifest(report);
 assert.equal(manifest.schema,'sahamban.tsetmc.public-market-manifest.v1');
 assert.equal(manifest.rawPayloadsIncluded,false);
 assert.equal(manifest.checks.strictLiveEvidenceMatched,true);
 assert.equal(manifest.acceptance.liveAcceptance,false);
 assert.deepEqual(Object.keys(manifest.requests[0]).sort(),
  ['role','status','httpStatus','sha256','byteCount','rowCount'].sort());
 const json=JSON.stringify(manifest);
 for(const forbidden of [
  '987654321','987654322','123456','cdn.tsetmc.com',
  'RAW_RESPONSE_SENTINEL','rawResponse','quoteClosingPriceRial',
  'freshness','upstreamUrl'
 ]) assert.equal(json.includes(forbidden),false,forbidden);
});

test('next-session mode performs only five fixed Iran-relay GETs and preserves raw payload hashes',async()=>{
 const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),crypto=require('node:crypto');
 const {run}=require('./tsetmc-iran-relay-capture-v1.cjs');
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'folad-next-session-'));
 const now=new Date('2027-01-02T06:30:00Z');
 const targets={
  instrument:'/api/Instrument/GetInstrumentInfo/'+code,
  'daily-20270102':'/api/ClosingPrice/GetClosingPriceDaily/'+code+'/20270102',
  quote:'/api/ClosingPrice/GetClosingPriceInfo/'+code,
  'marketwatch-session':'/api/ClosingPrice/GetMarketWatch?market=0&industrialGroup=&paperTypes%5B0%5D=1&paperTypes%5B1%5D=2&paperTypes%5B2%5D=3&paperTypes%5B3%5D=4&paperTypes%5B4%5D=5&paperTypes%5B5%5D=6&paperTypes%5B6%5D=7&paperTypes%5B7%5D=8&paperTypes%5B8%5D=9&showTraded=false&withBestLimits=false&hEven=0&RefID=0',
  'trades-current':'/api/Trade/GetTrade/'+code
 };
 const bodies={
  instrument:{instrumentInfo:{insCode:code,lVal18AFC:'فولاد',instrumentID:'IRO1FOLD0001'}},
  'daily-20270102':{closingPriceDaily:{insCode:code,dEven:20270102,pClosing:6000,pDrCotVal:6010}},
  quote:{closingPriceInfo:{insCode:code,dEven:20270102,lastHEven:100000,pClosing:6000,pDrCotVal:6010}},
  'marketwatch-session':{marketwatch:[{lva:'فولاد',insCode:code,dEven:20270102,hEven:100000,lastHEven:100000,pcl:6000,pdv:6010}]},
  'trades-current':{trade:[{insCode:code,dEven:20270102,hEven:100000,pTran:6010,qTitTran:50,nTran:10,canceled:0}]}
 };
 let calls=0;
 const logged=[];
 const originalLog=console.log;
 try{
  console.log=(...args)=>logged.push(args.join(' '));
  const result=await run({appName:'sahamban-codal-relay',token:'test-token-0123456789-abcdefghijklmnop',
   mode:'nextsession20270102',clock:()=>now,outputDir:dir,fetchImpl:async url=>{
    calls++;
    const role=new URL(url).pathname.split('/').pop();
    assert.ok(Object.hasOwn(targets,role),role);
    const raw=JSON.stringify(bodies[role]);
    return new Response(raw,{headers:{
     'content-type':'application/json',
     'x-sahamban-relay-transport':'iran',
     'x-sahamban-relay-source':'TSETMC_DIRECT',
     'x-sahamban-relay-upstream-status':'200',
     'x-sahamban-relay-upstream-url':'https://cdn.tsetmc.com'+targets[role],
     'x-sahamban-relay-payload-sha256':crypto.createHash('sha256').update(raw).digest('hex')
    }});
   }});
  console.log=originalLog;
  assert.equal(logged.length,1);
  assert.ok(logged[0].startsWith('TSETMC_IRAN_PUBLIC_CAPTURE_MANIFEST:'));
  assert.equal(logged[0].includes('TSETMC_IRAN_CAPTURE:'),false);
  assert.equal(logged[0].includes('"quoteClosingPriceRial"'),false);
  assert.equal(logged[0].includes('"lastTradeTime"'),false);
  assert.equal(logged[0].includes('6000'),false);
  assert.equal(logged[0].includes('6010'),false);
  assert.equal(logged[0].includes('100000'),false);
  assert.equal(calls,5);
  assert.equal(result.transportStatus,'NEXT_SESSION_FIVE_PAYLOADS_CAPTURED');
  assert.equal(result.nextSessionDiagnostic.strictLiveEvidenceMatched,true);
  assert.equal(result.quoteAcceptance,'UNVERIFIED');
  for(const name of ['instrument.json','daily-20270102.json','quote.json','marketwatch-session.json','trades-current.json']){
   assert.ok(fs.existsSync(path.join(dir,name)),name);
  }
  const manifest=JSON.parse(fs.readFileSync(path.join(dir,'capture.json'),'utf8'));
  assert.equal(manifest.requests.length,5);
  assert.ok(manifest.requests.every(x=>/^[a-f0-9]{64}$/.test(x.sha256)));
  const publicManifestPath=path.join(dir,'public-manifest.json');
  assert.ok(fs.existsSync(publicManifestPath));
  const publicManifest=JSON.parse(fs.readFileSync(publicManifestPath,'utf8'));
  assert.equal(publicManifest.requests.length,5);
  assert.equal(publicManifest.checks.strictLiveEvidenceMatched,true);
  assert.equal(publicManifest.rawPayloadsIncluded,false);
  assert.equal(Object.hasOwn(publicManifest,'nextSessionDiagnostic'),false);
 }finally{console.log=originalLog;fs.rmSync(dir,{recursive:true,force:true});}
});

test('next-session mode refuses every network request outside the approved date or regular session',async()=>{
 const {run}=require('./tsetmc-iran-relay-capture-v1.cjs');
 let calls=0;
 await assert.rejects(run({mode:'nextsession20270102',clock:()=>new Date('2027-01-02T05:29:59Z'),fetchImpl:async()=>{calls++;throw Error('unexpected');}}),/OUTSIDE_APPROVED_NEXT_TEHRAN_SESSION/);
 await assert.rejects(run({mode:'nextsession20270102',clock:()=>new Date('2026-12-26T06:30:00Z'),fetchImpl:async()=>{calls++;throw Error('unexpected');}}),/OUTSIDE_APPROVED_NEXT_TEHRAN_SESSION/);
 await assert.rejects(run({mode:'nextsession20270102',clock:()=>new Date('2027-01-02T09:30:01Z'),fetchImpl:async()=>{calls++;throw Error('unexpected');}}),/OUTSIDE_APPROVED_NEXT_TEHRAN_SESSION/);
 await assert.rejects(run({mode:'nextsession20270102',clock:()=>new Date('2026-12-27T06:30:00Z'),fetchImpl:async()=>{calls++;throw Error('unexpected');}}),/OUTSIDE_APPROVED_NEXT_TEHRAN_SESSION/);
 assert.equal(calls,0);
});
