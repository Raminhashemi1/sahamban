'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {webcrypto,createHash}=require('node:crypto');
globalThis.crypto ||= webcrypto;
const api=require('../codal-exchange-attachment-v167.js');
const item={symbol:'ونوین',tracingNo:'1646290',mainTableRowId:782795,attachments:[{id:693628,fileName:'گزارش.pdf',fileExtension:'pdf'}]};
const pdf=Buffer.from('%PDF-1.7\nsynthetic-only');
const rows={
 trace:{fileAttachment:[{id:693628,tracingNo:'1646290',rowOrder:1,fileName:'"گزارش.pdf"',fileExtension:'pdf'}]},
 main:{fileAttachment:[{id:693628,rowOrder:0,fileName:'"گزارش.pdf"',fileExtension:'pdf'}]}
};
function fakeFetch({trace=rows.trace,main=rows.main,binary=pdf,mime='application/pdf',status=200}={}){
 const calls=[];
 const fetchImpl=async(url,options)=>{
  const u=new URL(url);calls.push({url:u,options});
  assert.equal(u.origin,'https://sahamban-pro-pilot.rhashemi284.workers.dev');
  assert.equal(u.pathname,'/api/v1/public/tsetmc');
  assert.equal(options.method,'GET');assert.equal(options.credentials,'omit');assert.equal(options.redirect,'error');
  assert.ok(options.headers.Accept.length<=128,'Accept must remain CORS-safelisted');
  const resource=u.searchParams.get('resource');
  if(resource==='attachment-by-tracing')return new Response(JSON.stringify(trace),{headers:{'Content-Type':'application/json'}});
  if(resource==='attachment-by-main-row')return new Response(JSON.stringify(main),{headers:{'Content-Type':'application/json'}});
  if(resource==='attachment-content')return new Response(binary,{status,headers:{'Content-Type':mime,'Content-Length':String(binary.length)}});
  throw Error('unexpected resource '+resource);
 };
 return {fetchImpl,calls};
}
test('exact dual metadata match downloads bounded PDF, hashes it and keeps financial evidence unverified',async()=>{
 const {fetchImpl,calls}=fakeFetch();
 const result=await api.fetchAttachments(item,{fetchImpl});
 assert.equal(result.status,'EXCHANGE_ATTACHMENTS_RECEIVED_UNVERIFIED');
 assert.equal(result.attachments.length,1);assert.equal(calls.length,3);
 const f=result.attachments[0];
 assert.equal(f.id,693628);assert.equal(f.rowOrder,1);assert.equal(f.format,'pdf');
 assert.equal(f.bytes,pdf.length);assert.equal(f.sha256,createHash('sha256').update(pdf).digest('hex'));
 assert.equal(await f.blob.text(),pdf.toString());
 assert.equal(result.originalReportVerified,false);assert.equal(result.figuresVerified,false);
 assert.equal(result.financialEvidence,'INSUFFICIENT_EVIDENCE');assert.equal(result.tradingSignalsEnabled,false);
});
test('wrong tracing number, filename or main-row metadata blocks the binary request',async()=>{
 for(const overrides of [
  {trace:{fileAttachment:[{...rows.trace.fileAttachment[0],tracingNo:'999'}]}},
  {trace:{fileAttachment:[{...rows.trace.fileAttachment[0],fileName:'other.pdf'}]}},
  {main:{fileAttachment:[{...rows.main.fileAttachment[0],id:999}]}}
 ]){
  const {fetchImpl,calls}=fakeFetch(overrides);
  await assert.rejects(api.fetchAttachments(item,{fetchImpl}),/TSETMC_ATTACHMENT_IDENTITY_MISMATCH/);
  assert.equal(calls.length,2);
 }
});
test('binary content type and PDF signature must agree',async()=>{
 const {fetchImpl:octetFetch}=fakeFetch({mime:'application/octet-stream'});
 const accepted=await api.fetchAttachments(item,{fetchImpl:octetFetch});
 assert.equal(accepted.attachments[0].format,'pdf');
 const {fetchImpl}=fakeFetch({mime:'text/html'});
 await assert.rejects(api.fetchAttachments(item,{fetchImpl}),/TSETMC_ATTACHMENT_FORMAT_UNVERIFIED/);
 const bad=Buffer.from('not a PDF file');
 const {fetchImpl:badFetch}=fakeFetch({binary:bad});
 await assert.rejects(api.fetchAttachments(item,{fetchImpl:badFetch}),/TSETMC_ATTACHMENT_FORMAT_UNVERIFIED/);
});
test('attachment size is bounded before parsing and oversized metadata is rejected',async()=>{
 const huge=new Response('x',{headers:{'Content-Type':'application/pdf','Content-Length':String(15*1024*1024+1)}});
 const {fetchImpl}=fakeFetch();
 const original=fetchImpl;
 const over=async(url,options)=>{
  if(new URL(url).searchParams.get('resource')==='attachment-content')return huge;
  return original(url,options);
 };
 await assert.rejects(api.fetchAttachments(item,{fetchImpl:over}),/TSETMC_ATTACHMENT_SIZE/);
});
test('invalid filing, unsafe filename, duplicate IDs and unsupported extensions fail before fetch',async()=>{
 let calls=0;const never=async()=>{calls++;throw Error('must not fetch');};
 await assert.rejects(api.fetchAttachments({...item,tracingNo:'1646290/../x'},{fetchImpl:never}),/INVALID_EXCHANGE_FILING/);
 await assert.rejects(api.fetchAttachments({...item,attachments:[{...item.attachments[0],fileName:'../x.pdf'}]},{fetchImpl:never}),/INVALID_ATTACHMENT_METADATA/);
 await assert.rejects(api.fetchAttachments({...item,attachments:[item.attachments[0],item.attachments[0]]},{fetchImpl:never}),/INVALID_ATTACHMENT_METADATA/);
 await assert.rejects(api.fetchAttachments({...item,attachments:[{...item.attachments[0],fileExtension:'html'}]},{fetchImpl:never}),/INVALID_ATTACHMENT_METADATA/);
 assert.equal(calls,0);
});
test('download filenames are safe and never expose path components',()=>{
 assert.equal(api.safeDownloadName('../private\\report.pdf'),'.._private_report.pdf');
 assert.equal(api.safeDownloadName('"نسخه نهایی.pdf"'),'نسخه نهایی.pdf');
});
test('module does not read or write browser storage or promote financial signals',()=>{
 const fs=require('node:fs').readFileSync('codal-exchange-attachment-v167.js','utf8');
 assert.doesNotMatch(fs,/localStorage|sessionStorage|sahamban-broker-holdings|tradingSignalsEnabled\s*=\s*true/);
});
