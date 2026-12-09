'use strict';
// Discovery only: fixed public issuer, no credentials, no portfolio, no attachment fetch, no claims of authenticity.
const fs=require('node:fs');
const {boundedText,networkEvidence}=require('./codal-transport-diagnostic.cjs');
const API='https://cdn.tsetmc.com/api',SYMBOL='ونوین';
const norm=v=>String(v??'').replace(/[\s\u200c\u200e\u200f]/g,'').replace(/ي/g,'ی').replace(/ك/g,'ک');
const exactCode=v=>typeof v==='string'&&/^\d{8,25}$/.test(v);
async function get(path){
 try{
 const res=await fetch(API+path,{method:'GET',redirect:'error',cache:'no-store',signal:AbortSignal.timeout(12000),headers:{Accept:'application/json',Origin:'https://raminhashemi1.github.io','User-Agent':'Mozilla/5.0 (compatible; SahambanReadOnlyCheck/1.0)'}});
 const httpStatus=res.status,contentType=res.headers.get('content-type')||'';
 if(!res.ok)return {status:'UNVERIFIED_HTTP',httpStatus};
 if(!/json/i.test(contentType))return {status:'UNVERIFIED_CONTENT_TYPE',httpStatus,contentType};
 const raw=await boundedText(res);
 if(raw===null)return {status:'UNVERIFIED_RESPONSE_SIZE',httpStatus};
 try{return {status:'JSON_RECEIVED',httpStatus,allowOrigin:res.headers.get('access-control-allow-origin'),data:JSON.parse(raw)}}catch{return {status:'UNVERIFIED_JSON',httpStatus}}
 }catch(e){return {status:'UNVERIFIED_NETWORK',...networkEvidence(e)}}
}
const limit=v=>typeof v==='string'?v.slice(0,400):typeof v==='number'&&Number.isSafeInteger(v)?v:null;
// One fixed audited filing discovered in previous run 48401280366.
// Public attachment API: no authentication, alternate origins, or bypass.
const {createHash}=require('node:crypto');
const {spawnSync}=require('node:child_process');
const os=require('node:os'),path=require('node:path');
const {detect}=require('./codal-official-document-v143.cjs');
const TRACE='1646290',ROW='782795',CODE='47302318535715632';
const MAX=15*1024*1024;
async function binary(resource){
 try{
 const res=await fetch(API+resource,{method:'GET',redirect:'error',cache:'no-store',signal:AbortSignal.timeout(15000),headers:{Accept:'application/pdf,application/octet-stream,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','User-Agent':'Mozilla/5.0 (compatible; SahambanReadOnlyCheck/1.0)'}});
 const httpStatus=res.status,contentType=res.headers.get('content-type')||'',length=res.headers.get('content-length');
 if(!res.ok)return {status:'UNVERIFIED_HTTP',httpStatus};
 if(length!==null&&(!/^\d+$/.test(length)||Number(length)>MAX))return {status:'UNVERIFIED_SIZE',httpStatus};
 const reader=res.body?.getReader();if(!reader)return {status:'UNVERIFIED_STREAM'};
 const hash=createHash('sha256'),parts=[];let bytes=0,prefix=Buffer.alloc(0);
 try{while(true){const {done,value}=await reader.read();if(done)break;bytes+=value.byteLength;if(bytes>MAX)return {status:'UNVERIFIED_SIZE',httpStatus};hash.update(value);parts.push(Buffer.from(value));if(prefix.length<2048)prefix=Buffer.concat([prefix,Buffer.from(value.subarray(0,2048-prefix.length))]);}}
 finally{try{await reader.cancel();}catch{}reader.releaseLock();}
 const format=detect(prefix,contentType);
 if(!['PDF_UNINSPECTED','XLSX_OR_ZIP_UNINSPECTED','XLS_OLE_UNINSPECTED'].includes(format)||/html|json|xml/i.test(contentType)&&!/spreadsheetml/.test(contentType))return {status:'UNVERIFIED_FORMAT',httpStatus,contentType,bytes,format};
 const result={status:'EXCHANGE_ATTACHMENT_BYTES_HASHED_UNVERIFIED',httpStatus,contentType,bytes,format,sha256:hash.digest('hex')};
 // Local ephemeral structural inspection only. No raw financial document uploaded.
 if(format==='PDF_UNINSPECTED'){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'sahmino-public-filing-'));
 try{
 const file=path.join(dir,'source.pdf');fs.writeFileSync(file,Buffer.concat(parts));
 const info=spawnSync('pdfinfo',[file],{encoding:'utf8',timeout:8000,maxBuffer:65536});
 const pages=Number(info.stdout?.match(/^Pages:\s+(\d+)/m)?.[1]);
 const txt=spawnSync('pdftotext',['-layout','-f','1','-l',String(Math.min(Number.isSafeInteger(pages)&&pages>0?pages:1,12)),file,'-'],{encoding:'utf8',timeout:12000,maxBuffer:1024*1024});
 const body=txt.status===0?txt.stdout||'':'';
 const renderPrefix=path.join('test-artifacts','codal-cover-'+resource.split('/').at(-1));
 fs.mkdirSync('test-artifacts',{recursive:true});
 const render=spawnSync('pdftoppm',['-f','1','-l','1','-r','110','-jpeg','-singlefile',file,renderPrefix],{timeout:10000,maxBuffer:65536});
 const normalized=norm(body).replace(/[۰-۹]/g,c=>String(c.charCodeAt(0)-1776)).replace(/[٠-٩]/g,c=>String(c.charCodeAt(0)-1632));
 if(resource.endsWith('/2')&&info.status===0&&Number.isSafeInteger(pages)&&pages>=2){
 // The public report is a scanned PDF. Render a limited initial section for visual review; no OCR or financial values are promoted.
 const sample=spawnSync('pdftoppm',['-f','2','-l',String(Math.min(pages,16)),'-r','150','-jpeg','-jpegopt','quality=82',file,path.join('test-artifacts','codal-sample')],{timeout:45000,maxBuffer:65536});
 result.sampleRendering={ok:sample.status===0,firstPage:2,lastPage:Math.min(pages,16)};
 }
 result.pdfInspection={parserAvailable:!info.error&&!txt.error,structuralParse:info.status===0&&Number.isSafeInteger(pages)&&pages>0,pages:Number.isSafeInteger(pages)&&pages>0?pages:null,textExtracted:txt.status===0&&body.trim().length>20,inspectedPages:Number.isSafeInteger(pages)&&pages>0?Math.min(pages,12):null,textChars:body.length,coverRendered:render.status===0&&fs.existsSync(renderPrefix+'.jpg'),issuerTokenPresent:/اقتصادنوین/.test(normalized),periodTokenPresent:/1405[\/.-]0?6[\/.-]31|14050631/.test(normalized),financialStatementTokenPresent:/صورتهای?مالی|صورتوضعیتمالی/.test(normalized),note:'Text token matches are diagnostic only; Persian PDF extraction may reorder glyphs and numbers. No financial row or audit conclusion verified.'};
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
 }
 return result;
 }catch(e){return {status:'UNVERIFIED_NETWORK',...networkEvidence(e)}}
}
async function main(){
 const report={checkedAt:new Date().toISOString(),symbol:SYMBOL,source:API,scope:'Exchange disclosure and attachment discovery; no original CODAL authentication or financial figure verification',originalReportVerified:false,figuresVerified:false,tradingSignalsEnabled:false,financialEvidence:'INSUFFICIENT_EVIDENCE'};
 const index=await get('/Codal/GetPreparedDataByInsCode/20/'+CODE);
 const exact=Array.isArray(index.data?.preparedData)?index.data.preparedData.filter(x=>norm(x.symbol)===norm(SYMBOL)&&String(x.tracingNo)===TRACE&&String(x.mainTableRowID)===ROW):[];
 report.index={status:index.status,allowOrigin:index.allowOrigin??null,matchedRows:exact.length,rows:exact.slice(0,5).map(x=>Object.fromEntries(['symbol','title','tracingNo','mainTableRowID','publishDateTime_Gregorian','attachmentID','contentType','fileName','fileExtension'].map(k=>[k,limit(x[k])])))};
 if(exact.length){
 const byTrace=await get('/Codal/GetFileAttachmentByTracingNo/'+TRACE);
 const byRow=await get('/Codal/GetFileAttachmentByMainTableRowId/'+ROW);
 const project=a=>({status:a.status,httpStatus:a.httpStatus??null,keys:Object.keys(a.data||{}),rows:Array.isArray(a.data?.fileAttachment)?a.data.fileAttachment.slice(0,10).map(x=>Object.fromEntries(['id','tracingNo','mainTableRowID','rowOrder','fileName','fileExtension','contentType'].map(k=>[k,limit(x[k])]))):[]});
 report.attachments={byTrace:project(byTrace),byRow:project(byRow)};
 // The two observed attachments have distinct IDs, names and row orders.
 // Match the exact public index and both metadata routes; do not guess a row order.
 const traceRows=Array.isArray(byTrace.data?.fileAttachment)?byTrace.data.fileAttachment:[];
 const rowRows=Array.isArray(byRow.data?.fileAttachment)?byRow.data.fileAttachment:[];
 const chosen=traceRows.filter(x=>[693628,693629].includes(x.id)&&String(x.tracingNo)===TRACE&&Number.isSafeInteger(x.rowOrder)&&x.rowOrder>=0&&x.rowOrder<=100&&/^\.?pdf$/i.test(String(x.fileExtension||''))&&exact.some(y=>y.attachmentID===x.id&&y.fileName===x.fileName)&&rowRows.some(y=>y.id===x.id&&y.fileName===x.fileName&&y.fileExtension===x.fileExtension));
 if(chosen.length===2&&new Set(chosen.map(x=>x.id)).size===2&&new Set(chosen.map(x=>x.rowOrder)).size===2){
 report.documents=[];for(const x of chosen){const outcome=await binary('/Codal/GetAttachmentContentFileByTracingNoAndRowOrder/'+TRACE+'/'+x.rowOrder);report.documents.push({id:x.id,rowOrder:x.rowOrder,fileName:x.fileName,...outcome});}
 report.document={status:report.documents.some(x=>x.status==='EXCHANGE_ATTACHMENT_BYTES_HASHED_UNVERIFIED')?'EXCHANGE_ATTACHMENTS_RECEIVED_UNVERIFIED':'EXCHANGE_ATTACHMENTS_NOT_RECEIVED'};
 }else report.document={status:'ATTACHMENT_IDENTITY_NOT_CORROBORATED',candidates:chosen.length};
 }else report.document={status:'FILING_NOT_CORROBORATED_IN_INDEX'};
 report.status=report.document?.status||'UNVERIFIED';
 fs.mkdirSync('test-artifacts',{recursive:true});fs.writeFileSync('test-artifacts/tsetmc-codal-discovery-v165.json',JSON.stringify(report,null,2)+'\n');console.log('TSETMC_CODAL_DISCOVERY '+JSON.stringify(report));
}
main().catch(e=>{console.error('DIAGNOSTIC_ERROR '+String(e.name));process.exitCode=1;});
