'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const crypto=require('node:crypto');
const {buildRelayRoot,officialPdfUrl,boundedResponseBytes,isFixedCandidateSet,MAX_DOCUMENT_BYTES,captureDocuments}=require('./codal-iran-relay-document-capture-v1.cjs');
const {MEETING_CANDIDATES}=require('./codal-original-candidate-probe-v1.cjs');
const CANDIDATES=MEETING_CANDIDATES;
const TOKEN='test-relay-token-0123456789-abcdef';
const PDF=Buffer.from('%PDF-1.7 relay-capture-test');
const SHA=crypto.createHash('sha256').update(PDF).digest('hex');

function tempDir(){return fs.mkdtempSync(path.join(os.tmpdir(),'codal-relay-capture-'));}
function okResponse(sourceUrl,overrides={}){
 return new Response(PDF,{status:200,headers:{
  'content-type':'application/pdf',
  'x-sahamban-relay-transport':'iran',
  'x-sahamban-relay-source':'CODAL_DIRECT',
  'x-sahamban-relay-upstream-status':'200',
  'x-sahamban-relay-upstream-url':new URL(sourceUrl).href,
  'x-sahamban-relay-document-format':'PDF',
  'x-sahamban-relay-document-sha256':SHA,
  ...overrides
 }});
}

test('constructs only the dedicated HTTPS Liara app origin',()=>{
 assert.equal(buildRelayRoot('sahamban-codal-relay'),'https://sahamban-codal-relay.liara.run');
 assert.equal(buildRelayRoot('sahamban-codal-relay-a1b2'),'https://sahamban-codal-relay-a1b2.liara.run');
 assert.throws(()=>buildRelayRoot('other-app'),/LIARA_APP_NAME_INVALID/);
 assert.throws(()=>buildRelayRoot('sahamban-codal-relay.example.com'),/LIARA_APP_NAME_INVALID/);
});

test('accepts only HTTPS official CODAL report download URLs',()=>{
 for(const candidate of CANDIDATES){
  assert.ok(officialPdfUrl(candidate.pdfUrl));
  assert.ok(officialPdfUrl(candidate.minutesUrl));
 }
 assert.equal(officialPdfUrl('https://evil.example/DownloadFile.aspx?id=12345678'),null);
 assert.equal(officialPdfUrl('http://codal.ir/DownloadFile.aspx?id=12345678'),null);
 assert.equal(officialPdfUrl('https://codal.ir/Reports/Decision.aspx?LetterSerial=ABCDEFGH'),null);
 assert.equal(officialPdfUrl('https://codal.ir/DownloadFile.aspx'),null);
});

test('captures all six official PDF byte streams only after relay provenance and SHA-256 checks',async()=>{
 const dir=tempDir();
 try{
  let calls=0;
  const report=await captureDocuments({
   appName:'sahamban-codal-relay',token:TOKEN,outputDir:path.join(dir,'pdfs'),
   reportPath:path.join(dir,'manifest.json'),delayMs:0,
   fetchImpl:async requestUrl=>{
    calls++;
    const request=new URL(requestUrl);
    assert.equal(request.hostname,'sahamban-codal-relay.liara.run');
    const sourceUrl=request.searchParams.get('url');
    return okResponse(sourceUrl);
   }
  });
  assert.equal(calls,6);
  assert.equal(report.status,'ALL_SIX_OFFICIAL_PDF_BYTES_CAPTURED');
  assert.equal(report.capturedPdfDocumentCount,6);
  assert.equal(report.documents.every(x=>x.reportedSha256Matches===true),true);
  assert.equal(fs.readdirSync(path.join(dir,'pdfs')).length,6);
  assert.equal(JSON.stringify(report).includes(TOKEN),false);
  assert.equal(report.originalReportVerified,false);
  assert.equal(report.legalEventVerified,false);
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
});

test('provenance mismatch never writes PDF bytes and does not retry',async()=>{
 const dir=tempDir();
 try{
  let calls=0;
  const report=await captureDocuments({
   appName:'sahamban-codal-relay',token:TOKEN,outputDir:path.join(dir,'pdfs'),
   reportPath:path.join(dir,'manifest.json'),delayMs:0,
   fetchImpl:async requestUrl=>{
    calls++;
    const sourceUrl=new URL(requestUrl).searchParams.get('url');
    return okResponse(sourceUrl,{'x-sahamban-relay-transport':'unknown'});
   }
  });
  assert.equal(calls,6);
  assert.equal(report.capturedPdfDocumentCount,0);
  assert.equal(report.documents.every(x=>x.status==='RELAY_PROVENANCE_MISMATCH'),true);
  assert.equal(fs.readdirSync(path.join(dir,'pdfs')).length,0);
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
});

test('403 and 429 are terminal per request and never retried or bypassed',async()=>{
 const dir=tempDir();
 try{
  let calls=0;
  const report=await captureDocuments({
   appName:'sahamban-codal-relay',token:TOKEN,outputDir:path.join(dir,'pdfs'),
   reportPath:path.join(dir,'manifest.json'),delayMs:0,
   fetchImpl:async()=>{
    calls++;
    return new Response('denied',{status:calls===1?403:429});
   }
  });
  assert.equal(calls,6);
  assert.equal(report.documents[0].status,'HTTP_403_FORBIDDEN');
  assert.equal(report.documents.slice(1).every(x=>x.status==='HTTP_429_RATE_LIMITED'),true);
  assert.equal(report.capturedPdfDocumentCount,0);
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
});

test('HTML challenge and wrong MIME or format never become captured documents',async()=>{
 const dir=tempDir();
 try{
  let calls=0;
  const report=await captureDocuments({
   appName:'sahamban-codal-relay',token:TOKEN,outputDir:path.join(dir,'pdfs'),
   reportPath:path.join(dir,'manifest.json'),delayMs:0,
   fetchImpl:async requestUrl=>{
    calls++;
    const sourceUrl=new URL(requestUrl).searchParams.get('url');
    if(calls===1)return okResponse(sourceUrl,{'content-type':'text/html'});
    if(calls===2)return okResponse(sourceUrl,{'x-sahamban-relay-document-format':'XLS'});
    return okResponse(sourceUrl);
   }
  });
  assert.equal(calls,6);
  assert.equal(report.documents[0].status,'UNVERIFIED_DOCUMENT_CONTENT_TYPE_OR_FORMAT');
  assert.equal(report.documents[1].status,'UNVERIFIED_DOCUMENT_CONTENT_TYPE_OR_FORMAT');
  assert.equal(report.capturedPdfDocumentCount,4);
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
});

test('candidate set is pinned to the three reviewed official filing records',()=>{
 assert.equal(isFixedCandidateSet(CANDIDATES),true);
 const changed=CANDIDATES.map(item=>({...item}));
 changed[0].pdfUrl='https://codal.ir/DownloadFile.aspx?id=unreviewed';
 assert.equal(isFixedCandidateSet(changed),false);
 assert.equal(isFixedCandidateSet(CANDIDATES.slice(0,2)),false);
});

test('document body is streamed and capped before exceeding 15 MiB',async()=>{
 const body=new ReadableStream({
  start(controller){
   controller.enqueue(new Uint8Array(MAX_DOCUMENT_BYTES));
   controller.enqueue(new Uint8Array(1));
   controller.close();
  }
 });
 const response={headers:new Headers(),body};
 assert.equal(await boundedResponseBytes(response),null);
});

test('rejects invalid or oversized declared lengths without reading the body',async()=>{
 let reads=0;
 const body={getReader(){reads++;throw new Error('BODY_MUST_NOT_BE_READ');},cancel:async()=>{}};
 assert.equal(await boundedResponseBytes({headers:new Headers({'content-length':'not-a-number'}),body}),null);
 assert.equal(await boundedResponseBytes({headers:new Headers({'content-length':String(MAX_DOCUMENT_BYTES+1)}),body}),null);
 assert.equal(reads,0);
});

test('rejects a declared length that differs from streamed bytes',async()=>{
 const response=new Response(Buffer.from('%PDF-1.7'),{headers:{'content-length':'99'}});
 assert.equal(await boundedResponseBytes(response),null);
});

test('rejects short tokens before any request',async()=>{
 let calls=0;
 await assert.rejects(()=>captureDocuments({
  appName:'sahamban-codal-relay',token:'short',delayMs:0,fetchImpl:async()=>{calls++;}
 }),/CODAL_RELAY_TOKEN_INVALID/);
 assert.equal(calls,0);
});
