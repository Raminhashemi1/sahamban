'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const codal=require('../codal-disclosure-v137.js');
const WORKER=codal.WORKER_ROOT;
const SYMBOL='ونوین';
const INS_CODE='47302318535715632';
const TRACING='1646290';
function jsonResponse(body,status=200){
 return new Response(JSON.stringify(body),{status,headers:{'content-type':'application/json; charset=utf-8'}});
}
function workerFailure(status=502,error='UPSTREAM_NETWORK_ERROR'){
 return jsonResponse({error},status);
}
function instrumentBody(symbol=SYMBOL){
 return {instrumentSearch:[{lVal18AFC:symbol,lVal18:symbol,insCode:INS_CODE}]};
}
function preparedBody(){
 return {preparedData:[{
  symbol:'ونوين',title:'اطلاعات و صورت‌های مالی میاندوره‌ای دوره ۶ ماهه',
  tracingNo:TRACING,publishDateTime_Gregorian:'2026-12-06T22:41:34',
  hasExcelReport:1,hasPDFReport:2,mainTableRowID:'782795'
 }]};
}
function attachmentBody(){
 return {fileAttachment:[
  {id:693628,rowOrder:1,fileName:'گزارش تفسیری مدیریت.pdf',fileExtension:'pdf'},
  {id:693629,rowOrder:2,fileName:'\"نسخه نهایی افشا.pdf\"',fileExtension:'pdf'}
 ]};
}
function assertBrowserGet(url,options){
 const parsed=new URL(url);
 assert.ok(['https://cdn.tsetmc.com','https://cdn10.tsetmc.com'].includes(parsed.origin),parsed.origin);
 assert.equal(options.method,'GET');
 assert.equal(options.mode,'cors');
 assert.equal(options.credentials,'omit');
 assert.equal(options.cache,'no-store');
 assert.equal(options.redirect,'error');
 assert.equal(options.body,undefined);
 assert.ok(!('Authorization' in (options.headers||{})));
}
test('Worker upstream 502 falls back to exact-symbol TSETMC browser metadata with explicit mirror provenance',async()=>{
 const calls=[];
 const fetchImpl=async(url,options)=>{
  calls.push({url,options});
  if(url.startsWith(WORKER))return workerFailure();
  assertBrowserGet(url,options);
  const path=new URL(url).pathname;
  if(path==='/api/Instrument/GetInstrumentSearch/'+encodeURIComponent(SYMBOL))return jsonResponse(instrumentBody());
  if(path==='/api/Codal/GetPreparedDataByInsCode/50/'+INS_CODE)return jsonResponse(preparedBody());
  throw new Error('UNEXPECTED_BROWSER_URL '+url);
 };
 const result=await codal.search(SYMBOL,{fetchImpl});
 assert.equal(result.status,'SEARCH_METADATA_VALIDATED');
 assert.equal(result.items.length,1);
 assert.equal(result.items[0].tracingNo,TRACING);
 assert.equal(result.items[0].hasExcel,true);
 assert.equal(result.items[0].hasPdf,true);
 assert.equal(result.source,'TSETMC_CODAL_MIRROR');
 assert.equal(result.directCodal,false);
 assert.equal(result.originVerified,false);
 assert.equal(result.fallbackUsed,true);
 assert.equal(result.items[0].originalUrl,null);
 assert.equal(result.items[0].excelUrl,null);
 assert.equal(result.financialEvidence,'INSUFFICIENT_EVIDENCE');
 assert.equal(result.tradingSignalsEnabled,false);
 assert.equal(calls.filter(x=>x.url.startsWith(WORKER)).length,1);
 assert.equal(calls.filter(x=>/^https:\/\/cdn(?:10)?\.tsetmc\.com\//.test(x.url)).length,2);
});
test('browser mirror rejects a non-exact instrument match rather than returning an empty filing list',async()=>{
 const fetchImpl=async(url,options)=>{
  if(url.startsWith(WORKER))return workerFailure();
  assertBrowserGet(url,options);
  return jsonResponse({instrumentSearch:[{lVal18AFC:'فولاد',insCode:INS_CODE}]});
 };
 await assert.rejects(codal.search(SYMBOL,{fetchImpl}),/TSETMC_EXACT_INSTRUMENT_NOT_FOUND/);
});
test('attachment metadata falls back to the fixed TSETMC route and validates unique row orders',async()=>{
 const fetchImpl=async(url,options)=>{
  if(url.startsWith(WORKER))return workerFailure(404,'NOT_FOUND');
  assertBrowserGet(url,options);
  assert.equal(new URL(url).pathname,'/api/Codal/GetFileAttachmentByTracingNo/'+TRACING);
  return jsonResponse(attachmentBody());
 };
 const result=await codal.listAttachments(TRACING,{fetchImpl});
 assert.equal(result.source,'TSETMC_CODAL_MIRROR');
 assert.equal(result.directCodal,false);
 assert.equal(result.originVerified,false);
 assert.equal(result.attachments.length,2);
 assert.equal(result.attachments[0].rowOrder,1);
 assert.equal(result.attachments[0].ambiguousRowOrder,false);
});
test('browser mirror PDF download is bounded and validated by file signature',async()=>{
 const pdf=Buffer.from('%PDF-1.7\n1 0 obj\n<< /Type /Catalog >>\nendobj\n%%EOF','ascii');
 const fetchImpl=async(url,options)=>{
  if(url.startsWith(WORKER))return workerFailure(404,'NOT_FOUND');
  assertBrowserGet(url,options);
  assert.equal(new URL(url).pathname,'/api/Codal/GetAttachmentContentFileByTracingNoAndRowOrder/'+TRACING+'/2');
  return new Response(pdf,{status:200,headers:{'content-type':'application/pdf','content-length':String(pdf.length)}});
 };
 const result=await codal.downloadAttachment(TRACING,2,{fetchImpl,fileExtension:'pdf',fileName:'نسخه نهایی افشا.pdf'});
 assert.equal(result.source,'TSETMC_CODAL_MIRROR');
 assert.equal(result.originVerified,false);
 assert.equal(result.contentType,'application/pdf');
 assert.equal(result.fileName,'نسخه نهایی افشا.pdf');
 assert.equal(result.blob.size,pdf.length);
 assert.equal(Buffer.from(await result.blob.arrayBuffer()).subarray(0,5).toString('ascii'),'%PDF-');
});
test('browser mirror rejects a file whose signature disagrees with attachment metadata',async()=>{
 const xlsx=Buffer.from([0x50,0x4b,0x03,0x04,0x00,0x00]);
 const fetchImpl=async(url,options)=>{
  if(url.startsWith(WORKER))return workerFailure();
  assertBrowserGet(url,options);
  return new Response(xlsx,{status:200,headers:{'content-type':'application/octet-stream'}});
 };
 await assert.rejects(codal.downloadAttachment(TRACING,2,{fetchImpl,fileExtension:'pdf'}),/TSETMC_ATTACHMENT_SIGNATURE_MISMATCH/);
});
test('Worker 404 attachment routes fall back, while search 404, 429 and 403 do not bypass',async()=>{
 let missingRouteCalls=0;
 await assert.rejects(codal.search(SYMBOL,{fetchImpl:async()=>{missingRouteCalls++;return workerFailure(404,'NOT_FOUND');}}),/NOT_FOUND/);
 assert.equal(missingRouteCalls,1);
 for(const [status,error] of [[429,'UPSTREAM_RATE_LIMIT'],[403,'CODAL_ACCESS_DENIED']]){
  let calls=0;
  const fetchImpl=async()=>{calls++;return workerFailure(status,error);};
  await assert.rejects(codal.search(SYMBOL,{fetchImpl}),new RegExp(error));
  assert.equal(calls,1);
 }
});

test('browser mirror retries each fixed TSETMC host at most once', async () => {
 const attempted=[];
 const fetchImpl=async(url,options)=>{
  if(url.startsWith(WORKER))return workerFailure();
  attempted.push(new URL(url).origin);
  assertBrowserGet(url,options);
  throw new TypeError('simulated browser network failure');
 };
 await assert.rejects(codal.search(SYMBOL,{fetchImpl}),/TSETMC_BROWSER_FETCH_FAILED/);
 assert.deepEqual(attempted,['https://cdn.tsetmc.com','https://cdn10.tsetmc.com']);
 assert.equal(new Set(attempted).size,attempted.length);
});
