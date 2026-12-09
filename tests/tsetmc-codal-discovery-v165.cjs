'use strict';
// Discovery only: fixed public issuer, no credentials, no portfolio, no attachment fetch, no claims of authenticity.
const fs=require('node:fs');
const {boundedText,networkEvidence}=require('./codal-transport-diagnostic.cjs');
const API='https://cdn.tsetmc.com/api',SYMBOL='ونوین';
const norm=v=>String(v??'').replace(/[\s\u200c\u200e\u200f]/g,'').replace(/ي/g,'ی').replace(/ك/g,'ک');
const exactCode=v=>typeof v==='string'&&/^\d{8,25}$/.test(v);
async function get(path){
 try{
 const res=await fetch(API+path,{method:'GET',redirect:'error',cache:'no-store',signal:AbortSignal.timeout(12000),headers:{Accept:'application/json','User-Agent':'Mozilla/5.0 (compatible; SahambanReadOnlyCheck/1.0)'}});
 const httpStatus=res.status,contentType=res.headers.get('content-type')||'';
 if(!res.ok)return {status:'UNVERIFIED_HTTP',httpStatus};
 if(!/json/i.test(contentType))return {status:'UNVERIFIED_CONTENT_TYPE',httpStatus,contentType};
 const raw=await boundedText(res);
 if(raw===null)return {status:'UNVERIFIED_RESPONSE_SIZE',httpStatus};
 try{return {status:'JSON_RECEIVED',httpStatus,data:JSON.parse(raw)}}catch{return {status:'UNVERIFIED_JSON',httpStatus}}
 }catch(e){return {status:'UNVERIFIED_NETWORK',...networkEvidence(e)}}
}
const limit=v=>typeof v==='string'?v.slice(0,400):typeof v==='number'&&Number.isSafeInteger(v)?v:null;
// One fixed audited filing discovered in previous run 48401280366.
// Public attachment API: no authentication, alternate origins, or bypass.
const {createHash}=require('node:crypto');
const {detect}=require('./codal-official-document-v143.cjs');
const TRACE='1646290',ROW='782795',CODE='47302318535715632';
const MAX=15*1024*1024;
async function binary(path){
 try{
 const res=await fetch(API+path,{method:'GET',redirect:'error',cache:'no-store',signal:AbortSignal.timeout(15000),headers:{Accept:'application/pdf,application/octet-stream,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','User-Agent':'Mozilla/5.0 (compatible; SahambanReadOnlyCheck/1.0)'}});
 const httpStatus=res.status,contentType=res.headers.get('content-type')||'',length=res.headers.get('content-length');
 if(!res.ok)return {status:'UNVERIFIED_HTTP',httpStatus};
 if(length!==null&&(!/^\d+$/.test(length)||Number(length)>MAX))return {status:'UNVERIFIED_SIZE',httpStatus};
 const reader=res.body?.getReader();if(!reader)return {status:'UNVERIFIED_STREAM'};
 const hash=createHash('sha256');let bytes=0,prefix=Buffer.alloc(0);
 try{while(true){const {done,value}=await reader.read();if(done)break;bytes+=value.byteLength;if(bytes>MAX)return {status:'UNVERIFIED_SIZE',httpStatus};hash.update(value);if(prefix.length<2048)prefix=Buffer.concat([prefix,Buffer.from(value.subarray(0,2048-prefix.length))]);}}
 finally{try{await reader.cancel();}catch{}reader.releaseLock();}
 const format=detect(prefix,contentType);
 if(!['PDF_UNINSPECTED','XLSX_OR_ZIP_UNINSPECTED','XLS_OLE_UNINSPECTED'].includes(format)||/html|json|xml/i.test(contentType)&&!/spreadsheetml/.test(contentType))return {status:'UNVERIFIED_FORMAT',httpStatus,contentType,bytes,format};
 return {status:'EXCHANGE_ATTACHMENT_BYTES_HASHED_UNVERIFIED',httpStatus,contentType,bytes,format,sha256:hash.digest('hex')};
 }catch(e){return {status:'UNVERIFIED_NETWORK',...networkEvidence(e)}}
}
async function main(){
 const report={checkedAt:new Date().toISOString(),symbol:SYMBOL,source:API,scope:'Exchange disclosure and attachment discovery; no original CODAL authentication or financial figure verification',originalReportVerified:false,figuresVerified:false,tradingSignalsEnabled:false,financialEvidence:'INSUFFICIENT_EVIDENCE'};
 const index=await get('/Codal/GetPreparedDataByInsCode/20/'+CODE);
 const exact=Array.isArray(index.data?.preparedData)?index.data.preparedData.filter(x=>norm(x.symbol)===norm(SYMBOL)&&String(x.tracingNo)===TRACE&&String(x.mainTableRowID)===ROW):[];
 report.index={status:index.status,matchedRows:exact.length,rows:exact.slice(0,5).map(x=>Object.fromEntries(['symbol','title','tracingNo','mainTableRowID','publishDateTime_Gregorian','attachmentID','contentType','fileName','fileExtension'].map(k=>[k,limit(x[k])])))};
 if(exact.length){
 const byTrace=await get('/Codal/GetFileAttachmentByTracingNo/'+TRACE);
 const byRow=await get('/Codal/GetFileAttachmentByMainTableRowId/'+ROW);
 const project=a=>({status:a.status,httpStatus:a.httpStatus??null,keys:Object.keys(a.data||{}),rows:Array.isArray(a.data?.fileAttachment)?a.data.fileAttachment.slice(0,10).map(x=>Object.fromEntries(['id','tracingNo','mainTableRowID','rowOrder','fileName','fileExtension','contentType'].map(k=>[k,limit(x[k])]))):[]});
 report.attachments={byTrace:project(byTrace),byRow:project(byRow)};
 // Fetch only a single PDF explicitly listed by the tracing-number API. Never guess row orders.
 const pdf=Array.isArray(byTrace.data?.fileAttachment)?byTrace.data.fileAttachment.filter(x=>Number.isSafeInteger(x.rowOrder)&&x.rowOrder>=0&&x.rowOrder<=100&&(!x.tracingNo||String(x.tracingNo)===TRACE)&&/^(?:\.?)pdf$/i.test(String(x.fileExtension||''))):[];
 if(pdf.length===1){const chosen=pdf[0];report.document=await binary('/Codal/GetAttachmentContentFileByTracingNoAndRowOrder/'+TRACE+'/'+chosen.rowOrder);}
 else report.document={status:'NO_UNAMBIGUOUS_LISTED_PDF',candidates:pdf.length};
 }else report.document={status:'FILING_NOT_CORROBORATED_IN_INDEX'};
 report.status=report.document?.status||'UNVERIFIED';
 fs.mkdirSync('test-artifacts',{recursive:true});fs.writeFileSync('test-artifacts/tsetmc-codal-discovery-v165.json',JSON.stringify(report,null,2)+'\n');console.log('TSETMC_CODAL_DISCOVERY '+JSON.stringify(report));
}
main().catch(e=>{console.error('DIAGNOSTIC_ERROR '+String(e.name));process.exitCode=1;});
