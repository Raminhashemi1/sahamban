'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const codal=require('../codal-disclosure-v137.js');
const excel='https://excel.codal.ir/service/Excel/GetAll/ABCDEF1234567890%3D%3D/0';
const row=(extra={})=>({Symbol:'ونوين',Title:'صورت وضعیت مالی نمونه',TracingNo:'۱۲۳۴۵',
 PublishDateTime:'۱۴۰۵/۰۸/۱۳ ۱۰:۳۰:۰۰',Url:'/Reports/Decision.aspx?LetterSerial=12345',
 ExcelUrl:excel,HasExcel:true,HasPdf:false,...extra});
const body=(rows=[row()])=>({Total:rows.length,Page:1,Letters:rows});
function workerResponse(raw,contentType='application/json',status=200,error=null,metadata={}){
 return {ok:status>=200&&status<300,status,headers:{get:()=> 'application/json; charset=utf-8'},
  json:async()=>status>=200&&status<300?{raw,contentType,...metadata}:{error:error||'UPSTREAM_NETWORK_ERROR'}};
}
test('exact Persian and Arabic symbol match yields metadata only',()=>{
 const r=codal.review(body(),'ونوین');
 assert.equal(r.status,'SEARCH_METADATA_VALIDATED');
 assert.equal(r.items.length,1);
 assert.equal(r.financialEvidence,'INSUFFICIENT_EVIDENCE');
 assert.equal(r.tradingSignalsEnabled,false);
 assert.equal(r.items[0].tracingNo,'12345');
 assert.equal(r.items[0].hasExcel,true);
 assert.equal(r.items[0].hasPdf,false);
 assert.equal(r.items[0].excelUrl,excel);
});
test('strict issuer-name filter rejects same-symbol subsidiary and missing names without claiming source authenticity',()=>{
 const name='شرکت فولاد مبارکه اصفهان';
 const records=[row({Symbol:'فولاد',CompanyName:'شرکت فولاد مباركه اصفهان',TracingNo:'1'}),row({Symbol:'فولاد',CompanyName:'صندوق پژوهش فولاد مبارکه اصفهان',TracingNo:'2'}),row({Symbol:'فولاد',TracingNo:'3'})];
 const r=codal.review(body(records),'فولاد',{expectedIssuerName:name});
 assert.equal(r.items.length,1);assert.equal(r.issuerRejected,2);
 assert.equal(r.items[0].issuerName,name);
 assert.equal(r.items[0].expectedIssuerName,name);
 assert.equal(r.items[0].issuerNameStatus,'EXACT_METADATA_NAME_MATCH_UNVERIFIED');
 assert.equal(r.financialEvidence,'INSUFFICIENT_EVIDENCE');
 assert.equal(r.tradingSignalsEnabled,false);
 const legacy=codal.review(body(records),'فولاد');
 assert.equal(legacy.items.length,3);assert.equal(legacy.items[0].issuerNameStatus,undefined);
 const xml='<SearchReportListDto><Total>1</Total><CodalLetterHeaderDto><Symbol>فولاد</Symbol><CompanyName>شرکت فولاد مبارکه اصفهان</CompanyName><TracingNo>1</TracingNo><Title>گزارش</Title><PublishDateTime>1405/08/12</PublishDateTime></CodalLetterHeaderDto></SearchReportListDto>';
 assert.equal(codal.review(codal.parsePayload(xml,'application/xml'),'فولاد',{expectedIssuerName:name}).items.length,1);
});
test('wrong symbol cannot be accepted',()=>{
 const r=codal.review(body([row({Symbol:'فولاد'})]),'ونوین');
 assert.equal(r.items.length,0);assert.equal(r.status,'UNVERIFIED_NO_VALID_LETTERS');
});
test('duplicate tracing number cannot be counted twice',()=>{
 const r=codal.review(body([row(),row({Title:'duplicate'})]),'ونوین');
 assert.equal(r.items.length,1);assert.equal(r.rejected,1);
});
test('invalid date, missing title and bad tracing are rejected',()=>{
 const r=codal.review(body([row({PublishDateTime:'۱۴۰۵/۱۳/۰۱'}),row({Title:' '}),
  row({TracingNo:'0'}),row({TracingNo:'5e2'})]),'ونوین');
 assert.equal(r.items.length,0);assert.equal(r.rejected,4);
});
test('Esfand 30 is accepted only in Persian leap years and invalid times are rejected',()=>{
 assert.equal(codal.dateValid('۱۴۰۳/۱۲/۳۰'),true);
 assert.equal(codal.dateValid('۱۴۰۵/۱۲/۳۰'),false);
 assert.equal(codal.dateValid('۱۴۰۵/۱۲/۲۹'),true);
 assert.equal(codal.dateValid('۱۴۰۵/۰۸/۱۲ ۲۴:۰۰'),false);
 assert.equal(codal.dateValid('۱۴۰۵/۰۸/۱۲ ۲۳:۵۹:۵۹'),true);
});
test('invalid response schemas fail closed',()=>{
 for(const b of [null,{}, {Letters:[],Total:-1,Page:1},{Letters:[row()],Total:0,Page:1},
  {Letters:[],Total:0,Page:0},{Letters:Array.from({length:101},()=>row()),Total:101,Page:1}]){
  assert.equal(codal.review(b,'ونوین').status,'UNVERIFIED_SEARCH_SCHEMA');
 }
});
test('empty search is not evidence of absence',()=>assert.equal(codal.review(body([]),'ونوین').status,'UNVERIFIED_EMPTY_SEARCH'));
test('only allowlisted original Codal URLs are used',()=>{
 assert.match(codal.reportUrl('/Reports/Decision.aspx?LetterSerial=12345'),/^https:\/\/www\.codal\.ir\//);
 for(const x of ['https://codal.ir.fake.test/Reports/A.aspx?x=1','http://codal.ir/Reports/A.aspx?x=1',
  'javascript:alert(1)','//codal.ir/Reports/A.aspx?x=1','https://codal.ir/other?x=1',
  'https://user@codal.ir/Reports/A.aspx?x=1']){
  assert.equal(codal.reportUrl(x),null);
 }
});
test('Excel download URL is restricted to the official Excel service path',()=>{
 assert.equal(codal.excelUrl('/service/Excel/GetAll/ABCDEF1234567890%3D%3D/0'),excel);
 for(const x of ['https://excel.codal.ir.evil.test/service/Excel/GetAll/ABCDEF1234567890/0',
  'http://excel.codal.ir/service/Excel/GetAll/ABCDEF1234567890/0',
  'https://excel.codal.ir/other/ABCDEF1234567890',
  'https://user@excel.codal.ir/service/Excel/GetAll/ABCDEF1234567890/0',
  'https://excel.codal.ir/service/Excel/GetAll/ABCDEF1234567890/0?redirect=https://evil.test']){
  assert.equal(codal.excelUrl(x),null);
 }
});
test('valid row with unsafe report or Excel URL has no clickable link',()=>{
 const r=codal.review(body([row({Url:'https://evil.test/Reports/A.aspx?x=1',ExcelUrl:'https://evil.test/file.xlsx'})]),'ونوین');
 assert.equal(r.items.length,1);assert.equal(r.items[0].originalUrl,null);assert.equal(r.items[0].excelUrl,null);
});
test('parses JSON envelope payload and normalizes metadata',()=>{
 const parsed=codal.parsePayload(JSON.stringify(body()),'application/json');
 assert.equal(parsed.Total,1);assert.equal(parsed.Letters[0].Symbol,'ونوين');
});
test('parses CODAL XML, namespaced tags and encoded report links',()=>{
 const xml='<?xml version="1.0"?><x:SearchReportListDto><x:Total>1</x:Total><x:Page>1</x:Page><x:Letters><x:CodalLetterHeaderDto>'+
  '<x:TracingNo>۱۲۳۴۵</x:TracingNo><x:Symbol>ونوين</x:Symbol><x:Title>صورت‌های مالی &amp; گزارش حسابرس</x:Title>'+
  '<x:PublishDateTime>۱۴۰۵/۰۸/۱۳ ۱۰:۳۰:۰۰</x:PublishDateTime><x:HasExcel>true</x:HasExcel><x:HasPdf>false</x:HasPdf>'+
  '<x:Url>/Reports/Decision.aspx?LetterSerial=12345&amp;sheetId=1</x:Url>'+
  '<x:ExcelUrl>https://excel.codal.ir/service/Excel/GetAll/ABCDEF1234567890%3D%3D/0</x:ExcelUrl>'+
  '</x:CodalLetterHeaderDto></x:Letters></x:SearchReportListDto>';
 const parsed=codal.parsePayload(xml,'application/xml');
 assert.equal(parsed.Total,1);assert.equal(parsed.Letters.length,1);
 assert.equal(parsed.Letters[0].Title,'صورت‌های مالی & گزارش حسابرس');
 assert.equal(parsed.Letters[0].HasExcel,true);
 assert.equal(codal.review(parsed,'ونوین').items[0].originalUrl,'https://www.codal.ir/Reports/Decision.aspx?LetterSerial=12345&sheetId=1');
});
test('rejects empty, malformed and unrelated JSON/XML payloads',()=>{
 assert.throws(()=>codal.parsePayload('','application/json'),/EMPTY_UPSTREAM_BODY/);
 assert.throws(()=>codal.parsePayload('{bad','application/json'));
 assert.throws(()=>codal.parsePayload('<html>blocked</html>','text/html'),/UNRECOGNIZED_CODAL_XML/);
 assert.throws(()=>codal.parsePayload('plain text','text/plain'),/UNSUPPORTED_UPSTREAM_FORMAT/);
});
test('search uses the fixed Worker route and transmits only the requested public symbol',async()=>{
 let called=0;
 const fetchImpl=async(url,options)=>{
  called++;
  assert.match(url,/^https:\/\/sahamban-pro-pilot\.rhashemi284\.workers\.dev\/api\/v1\/public\/codal-search\?/);
  assert.equal(new URL(url).searchParams.get('symbol'),'ونوین');
  assert.equal(options.method,'GET');assert.equal(options.cache,'no-store');
  assert.equal(options.redirect,'error');assert.equal(options.body,undefined);
  assert.deepEqual(options.headers,{Accept:'application/json'});
  return workerResponse(JSON.stringify(body()),'application/json',200,null,
   {source:'CODAL_DIRECT',directCodal:true,originVerified:true,fallbackUsed:false});
 };
 const r=await codal.search('ونوین',{fetchImpl});
 assert.equal(called,1);assert.equal(r.status,'SEARCH_METADATA_VALIDATED');
 assert.equal(r.source,'CODAL_DIRECT');assert.equal(r.directCodal,true);
 assert.equal(r.financialEvidence,'INSUFFICIENT_EVIDENCE');
});
function mockNativeCodal(responseFactory){
 const listeners=new Set();
 return {
  addEventListener(type,listener){if(type==='message')listeners.add(listener);},
  removeEventListener(type,listener){if(type==='message')listeners.delete(listener);},
  postMessage(raw){
   const request=JSON.parse(raw);
   queueMicrotask(()=>{for(const listener of [...listeners]){
    listener({data:JSON.stringify(responseFactory(request))});
   }});
  }
 };
}
test('Android native bridge uses official CODAL metadata before the Worker',async()=>{
 let workerCalls=0;
 const bridge=mockNativeCodal(request=>({
  type:'codal-search-result',requestId:request.requestId,status:200,
  contentType:'application/json; charset=utf-8',raw:JSON.stringify(body()),
  source:'CODAL_DIRECT',directCodal:true,originVerified:true,fallbackUsed:false
 }));
 const result=await codal.search('ونوین',{nativeBridge:bridge,fetchImpl:async()=>{
  workerCalls++;throw new Error('Worker must not be called after native direct success');
 }});
 assert.equal(workerCalls,0);
 assert.equal(result.status,'SEARCH_METADATA_VALIDATED');
 assert.equal(result.source,'CODAL_DIRECT');
 assert.equal(result.transport,'ANDROID_NATIVE');
 assert.equal(result.directCodal,true);assert.equal(result.originVerified,true);
 assert.equal(result.fallbackUsed,false);
 assert.equal(result.items[0].metadataSource,'CODAL_DIRECT');
 assert.equal(result.financialEvidence,'INSUFFICIENT_EVIDENCE');
 assert.equal(result.tradingSignalsEnabled,false);
});
test('Android native 403/429 do not bypass official access controls',async()=>{
 let workerCalls=0;
 for(const [status,error] of [[403,'CODAL_ACCESS_DENIED'],[429,'CODAL_RATE_LIMITED']]){
  const bridge=mockNativeCodal(request=>({type:'codal-search-result',requestId:request.requestId,status,error}));
  await assert.rejects(codal.search('ونوین',{nativeBridge:bridge,fetchImpl:async()=>{
   workerCalls++;return workerResponse(JSON.stringify(body()));
  }}),new RegExp(error));
 }
 assert.equal(workerCalls,0);
});
test('Android native network timeout may continue through the existing Worker policy',async()=>{
 let workerCalls=0;
 const bridge=mockNativeCodal(request=>({type:'codal-search-result',requestId:request.requestId,status:0,error:'TIMEOUT'}));
 const result=await codal.search('ونوین',{nativeBridge:bridge,fetchImpl:async()=>{
  workerCalls++;return workerResponse(JSON.stringify(body()),'application/json',200,null,
   {source:'CODAL_DIRECT',directCodal:true,originVerified:true,fallbackUsed:false});
 }});
 assert.equal(workerCalls,1);assert.equal(result.source,'CODAL_DIRECT');
 assert.equal(result.transport,undefined);
});
test('TSETMC mirror metadata carries explicit provenance and remains link-free',async()=>{
 const sourceUrl='https://cdn.tsetmc.com/api/Codal/GetPreparedDataByInsCode/50/12345678901234567';
 const mirrorBody=body([row({Url:'',ExcelUrl:'',HasExcel:true,HasPdf:true})]);
 const r=await codal.search('ونوین',{fetchImpl:async()=>workerResponse(JSON.stringify(mirrorBody),
  'application/json',200,null,{source:'TSETMC_CODAL_MIRROR',sourceUrl,instrumentId:'12345678901234567',
   directCodal:false,originVerified:false})});
 assert.equal(r.source,'TSETMC_CODAL_MIRROR');
 assert.equal(r.directCodal,false);assert.equal(r.originVerified,false);
 assert.equal(r.items[0].metadataSource,'TSETMC_CODAL_MIRROR');
 assert.equal(r.items[0].metadataSourceUrl,sourceUrl);
 assert.equal(r.items[0].instrumentId,'12345678901234567');
 assert.equal(r.items[0].originalUrl,null);assert.equal(r.items[0].excelUrl,null);
 assert.equal(r.financialEvidence,'INSUFFICIENT_EVIDENCE');
 assert.equal(r.tradingSignalsEnabled,false);
});
test('search accepts XML returned by the Worker envelope',async()=>{
 const xml='<SearchReportListDto><Total>1</Total><Page>1</Page><CodalLetterHeaderDto>'+
  '<TracingNo>12345</TracingNo><Symbol>ونوین</Symbol><Title>گزارش</Title><PublishDateTime>۱۴۰۵/۰۸/۱۳</PublishDateTime>'+
  '<Url>/Reports/Decision.aspx?LetterSerial=12345</Url></CodalLetterHeaderDto></SearchReportListDto>';
 const r=await codal.search('ونوین',{fetchImpl:async()=>workerResponse(xml,'application/xml',200,null,{source:'CODAL_DIRECT',directCodal:true,originVerified:true,fallbackUsed:false})});
 assert.equal(r.status,'SEARCH_METADATA_VALIDATED');assert.equal(r.items.length,1);
});
test('rate limits do not bypass the Worker; failed browser mirror transport remains unverified',async()=>{
 await assert.rejects(codal.search('ونوین',{fetchImpl:async()=>workerResponse('', 'application/json',429,'UPSTREAM_RATE_LIMIT')}),/UPSTREAM_RATE_LIMIT/);
 await assert.rejects(codal.search('ونوین',{fetchImpl:async()=>workerResponse('', 'application/json',502,'UPSTREAM_NETWORK_ERROR')}),/TSETMC_BROWSER_FETCH_FAILED/);
});
test('invalid Worker envelopes and invalid symbols fail closed',async()=>{
 await assert.rejects(codal.search('ونوین',{fetchImpl:async()=>({ok:true,status:200,json:async()=>({raw:12,contentType:'application/xml'})})}),/INVALID_WORKER_ENVELOPE/);
 let called=false;
 await assert.rejects(codal.search(' ',{fetchImpl:async()=>{called=true;}}),/INVALID_SYMBOL/);
 assert.equal(called,false);
});
test('browser script uses Worker, not direct CODAL fetch, and is wired to PWA precache',()=>{
 const js=fs.readFileSync('codal-disclosure-v137.js','utf8');
 const html=fs.readFileSync('index.html','utf8');
 const sw=fs.readFileSync('sw.js','utf8');
 new vm.Script(js);
 for(const id of ['codalEvidenceV137','codalEvidenceSymbolV137','codalEvidenceRunV137','codalEvidenceStatusV137','codalEvidenceResultsV137'])assert.ok(html.includes('id="'+id+'"'));
 assert.ok(html.includes('./codal-disclosure-v137.js?v=163.2'));
 assert.ok(sw.includes('./codal-disclosure-v137.js?v=163.2'));
 assert.doesNotMatch(js,/fetch(?:Impl)?\([^)]*search\.codal\.ir/);
 assert.match(js,/sahambanNativeCodal/);assert.match(js,/ANDROID_NATIVE/);
 assert.doesNotMatch(js,/localStorage|sessionStorage|sahamban-broker-holdings|dispatchEvent\(/);
});
