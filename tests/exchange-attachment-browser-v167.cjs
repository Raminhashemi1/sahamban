'use strict';
// Live, read-only browser-origin test of TSETMC attachment metadata and PDF bytes.
// Fixed, previously reviewed issuer/filing only. No raw PDF is saved or uploaded.
const {chromium}=require('playwright');
const fs=require('node:fs');
const API='https://cdn.tsetmc.com/api';
const SYMBOL='ونوین',TRACE='1646290',ROW='782795';
const EXPECTED=[
 {id:693628,fileName:'"گزارش تفسیری مدیریت(کدال)  14050631-O.pdf"',fileExtension:'pdf'},
 {id:693629,fileName:'"نسخه نهایی افشا.pdf"',fileExtension:'pdf'}
];
const MAX_BYTES=15*1024*1024;
const norm=v=>String(v??'').replace(/[\s\u200c\u200e\u200f]/g,'').replace(/ي/g,'ی').replace(/ك/g,'ک');
const failSafe={originalReportVerified:false,figuresVerified:false,financialEvidence:'INSUFFICIENT_EVIDENCE',tradingSignalsEnabled:false};
async function main(){
 const browser=await chromium.launch({headless:true});
 const report={checkedAt:new Date().toISOString(),symbol:SYMBOL,source:'TSETMC',status:'UNVERIFIED_BROWSER',...failSafe,metadata:{},attachments:[]};
 try{
  const context=await browser.newContext({serviceWorkers:'block'});
  const page=await context.newPage();
  const url='https://raminhashemi1.github.io/sahamban/__exchange_attachment_diagnostic__';
  await page.route(url,route=>route.fulfill({status:200,contentType:'text/html',body:'<!doctype html><html><body></body></html>'}));
  await page.goto(url);
  const outcome=await page.evaluate(async({API,SYMBOL,TRACE,ROW,MAX_BYTES,EXPECTED})=>{
   const norm=v=>String(v??'').replace(/[\s\u200c\u200e\u200f]/g,'').replace(/ي/g,'ی').replace(/ك/g,'ک');
   const out={metadata:{},attachments:[],originalReportVerified:false,figuresVerified:false,financialEvidence:'INSUFFICIENT_EVIDENCE',tradingSignalsEnabled:false};
   let stage='ATTACHMENTS_BY_TRACING';
   const readJson=async(path)=>{
    const response=await fetch(API+path,{method:'GET',mode:'cors',credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(45000),headers:{Accept:'application/json'}});
    if(!response.ok)throw Error('HTTP_'+response.status);
    if(!/json/i.test(response.headers.get('content-type')||''))throw Error('CONTENT_TYPE');
    const reader=response.body?.getReader();if(!reader)throw Error('JSON_NO_STREAM');
    const chunks=[];let bytes=0;
    try{while(true){const {done,value}=await reader.read();if(done)break;bytes+=value.byteLength;if(bytes>1024*1024){await reader.cancel();throw Error('JSON_SIZE_LIMIT');}chunks.push(value);}}
    finally{reader.releaseLock();}
    const all=new Uint8Array(bytes);let offset=0;for(const c of chunks){all.set(c,offset);offset+=c.length;}
    return {data:JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(all)),allowOrigin:response.headers.get('access-control-allow-origin')};
   };
   try{
    const exact=EXPECTED;
    out.metadata.index={rows:exact.length,provenance:'fixed attachment identities from the prior bounded Node discovery run',attachments:exact};
    const byTrace=await readJson('/Codal/GetFileAttachmentByTracingNo/'+TRACE);
    stage='ATTACHMENTS_BY_MAIN_ROW';
    const byRow=await readJson('/Codal/GetFileAttachmentByMainTableRowId/'+ROW);
    const traceRows=byTrace.data?.fileAttachment,rowRows=byRow.data?.fileAttachment;
    if(!Array.isArray(traceRows)||!Array.isArray(rowRows)||traceRows.length>100||rowRows.length>100)throw Error('ATTACHMENT_SCHEMA');
    const summarize=x=>({
     id:Number.isSafeInteger(x?.id)?x.id:(typeof x?.id==='string'?x.id.slice(0,24):null),
     tracingNo:typeof x?.tracingNo==='string'?x.tracingNo.slice(0,24):null,
     rowOrder:Number.isSafeInteger(x?.rowOrder)?x.rowOrder:null,
     fileName:typeof x?.fileName==='string'?x.fileName.slice(0,160):null,
     fileExtension:typeof x?.fileExtension==='string'?x.fileExtension.slice(0,12):null
    });
    out.metadata.byTracing={rows:traceRows.length,allowOrigin:byTrace.allowOrigin,items:traceRows.slice(0,100).map(summarize)};
    out.metadata.byMainRow={rows:rowRows.length,allowOrigin:byRow.allowOrigin,items:rowRows.slice(0,100).map(summarize)};
    out.metadata.crossMatch=[];
    for(const entry of exact){
     const matches=traceRows.filter(x=>x.id===entry.attachmentID&&String(x.tracingNo)===TRACE&&x.fileName===entry.fileName&&String(x.fileExtension).toLowerCase()==='pdf');
     const corroborated=rowRows.filter(x=>x.id===entry.attachmentID&&x.fileName===entry.fileName&&String(x.fileExtension).toLowerCase()==='pdf');
     out.metadata.crossMatch.push({attachmentId:entry.attachmentID,byTracingMatches:matches.length,byMainRowMatches:corroborated.length});
     if(matches.length!==1||corroborated.length!==1||!Number.isSafeInteger(matches[0].rowOrder)||matches[0].rowOrder<1||matches[0].rowOrder>100)throw Error('ATTACHMENT_IDENTITY_NOT_CORROBORATED');
     const rowOrder=matches[0].rowOrder;
     stage='ATTACHMENT_BYTES_'+entry.attachmentID;
     const response=await fetch(API+'/Codal/GetAttachmentContentFileByTracingNoAndRowOrder/'+TRACE+'/'+rowOrder,{
      method:'GET',mode:'cors',credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',
      signal:AbortSignal.timeout(60000),headers:{Accept:'application/pdf, application/octet-stream'}
     });
     const contentType=response.headers.get('content-type')||'';
     if(!response.ok)throw Error('PDF_HTTP_'+response.status);
     if(!/application\/pdf/i.test(contentType))throw Error('PDF_CONTENT_TYPE');
     const length=response.headers.get('content-length');
     if(length!==null&&(!/^\d+$/.test(length)||Number(length)>MAX_BYTES))throw Error('PDF_SIZE_HEADER');
     const reader=response.body?.getReader();if(!reader)throw Error('PDF_NO_STREAM');
     const chunks=[];let bytes=0,prefix=new Uint8Array(0);
     try{
      while(true){const {done,value}=await reader.read();if(done)break;bytes+=value.byteLength;if(bytes>MAX_BYTES){await reader.cancel();throw Error('PDF_SIZE_LIMIT');}
       chunks.push(value);if(prefix.length<8){const next=new Uint8Array(Math.min(8,prefix.length+value.length));next.set(prefix);next.set(value.subarray(0,8-prefix.length),prefix.length);prefix=next;}
      }
     }finally{reader.releaseLock();}
     const all=new Uint8Array(bytes);let offset=0;for(const c of chunks){all.set(c,offset);offset+=c.length;}
     if(bytes<8||String.fromCharCode(...prefix.slice(0,5))!=='%PDF-')throw Error('PDF_MAGIC_MISMATCH');
     const digest=new Uint8Array(await crypto.subtle.digest('SHA-256',all));
     const sha256=[...digest].map(x=>x.toString(16).padStart(2,'0')).join('');
     out.attachments.push({id:entry.attachmentID,rowOrder,fileName:entry.fileName,contentType,bytes,sha256,pdfMagic:true,allowOrigin:response.headers.get('access-control-allow-origin')});
    }
    out.status='EXCHANGE_ATTACHMENTS_BROWSER_FETCHED_UNVERIFIED';
   }catch(error){out.status='UNVERIFIED_BROWSER_ATTACHMENT_ACCESS';out.error=stage+':'+String(error?.name||'Error')+':'+String(error?.message||error).slice(0,100);}
   return out;
  },{API,SYMBOL,TRACE,ROW,MAX_BYTES,EXPECTED});
  Object.assign(report,outcome);
 }finally{
  await browser.close();fs.mkdirSync('test-artifacts',{recursive:true});
  fs.writeFileSync('test-artifacts/exchange-attachment-browser-v167.json',JSON.stringify(report,null,2)+'\n');
  console.log('EXCHANGE_ATTACHMENT_BROWSER_EVIDENCE '+JSON.stringify(report));
 }
 if(report.tradingSignalsEnabled!==false||report.financialEvidence!=='INSUFFICIENT_EVIDENCE')throw Error('unsafe evidence promotion');
}
main().catch(e=>{console.error('attachment browser probe failed safely',e?.name);process.exitCode=1;});
