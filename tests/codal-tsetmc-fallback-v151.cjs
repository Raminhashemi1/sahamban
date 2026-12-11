'use strict';
// Low-frequency, read-only CODAL metadata/file retrieval probe through TSETMC CDN.
// One public issuer only; no portfolio data, credentials, or user files are accessed.
const fs=require('node:fs');
const crypto=require('node:crypto');
const API='https://cdn.tsetmc.com/api';
const SYMBOL='ونوین';
const HEADERS={
  Accept:'application/json, text/plain, */*',
  'Accept-Language':'fa-IR,fa;q=0.9,en;q=0.8',
  'User-Agent':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  Referer:'https://www.tsetmc.com/',
  Origin:'https://www.tsetmc.com'
};
const MAX_JSON=2*1024*1024,MAX_FILE=12*1024*1024;
const report={
  checkedAt:new Date().toISOString(),
  symbol:SYMBOL,
  source:'TSETMC CDN Codal mirror (not direct search.codal.ir)',
  scope:'One exact public issuer; instrument lookup, Codal filing metadata, attachment metadata and one bounded public attachment read. No user portfolio or private data.',
  status:'RUNNING'
};
const norm=s=>String(s??'').replace(/[\s\u200c\u200e\u200f\ufeff]/g,'').replace(/ي/g,'ی').replace(/ك/g,'ک').toUpperCase();
function fileNameKey(value){
  return String(value??'').trim().replace(/^"(.*)"$/,'$1').replace(/\s+/g,' ').replace(/ي/g,'ی').replace(/ك/g,'ک');
}
function extensionKey(value){
  return String(value??'').trim().replace(/^\./,'').toLowerCase();
}
function detectAttachmentMagic(bytes,contentType=''){
  const buffer=Buffer.from(bytes??[]);
  if(buffer.length>=5&&buffer.subarray(0,5).toString('ascii')==='%PDF-')return 'PDF';
  if(buffer.length>=4&&buffer[0]===0x50&&buffer[1]===0x4b&&buffer[2]===0x03&&buffer[3]===0x04)return 'ZIP_OR_XLSX';
  if(buffer.length>=8&&buffer.subarray(0,8).equals(Buffer.from([0xd0,0xcf,0x11,0xe0,0xa1,0xb1,0x1a,0xe1])))return 'OLE_XLS';
  if(/text\/html/i.test(String(contentType)))return 'HTML_DOCUMENT';
  return 'UNCLASSIFIED_BYTES';
}
// rowOrder is authoritative only on the tracing-number endpoint. The main-row
// endpoint corroborates attachment identity but returns rowOrder=0.
function selectAttachment(traceRows,rowRows,latest,tracingNo){
  if(!Array.isArray(traceRows)||!Array.isArray(rowRows)||!latest)return null;
  const id=Number(latest.attachmentID),name=fileNameKey(latest.fileName),ext=extensionKey(latest.fileExtension);
  if(!Number.isSafeInteger(id)||id<=0||!name||!['pdf','xls','xlsx'].includes(ext))return null;
  const matches=traceRows.filter(x=>Number(x?.id)===id&&String(x?.tracingNo)===tracingNo&&
    fileNameKey(x?.fileName)===name&&extensionKey(x?.fileExtension)===ext);
  const corroborated=rowRows.filter(x=>Number(x?.id)===id&&
    fileNameKey(x?.fileName)===name&&extensionKey(x?.fileExtension)===ext);
  if(matches.length!==1||corroborated.length!==1)return null;
  const rowOrder=Number(matches[0].rowOrder);
  if(!Number.isSafeInteger(rowOrder)||rowOrder<1||rowOrder>100)return null;
  return {id,rowOrder,fileName:String(matches[0].fileName??''),fileExtension:ext};
}
async function readBounded(response,maxBytes){
  const length=response.headers.get('content-length');
  if(length!==null&&(!/^\d+$/.test(length)||Number(length)>maxBytes))return null;
  const reader=response.body?.getReader();
  if(!reader)return new Uint8Array();
  const chunks=[];let total=0;
  try{
    while(true){
      const {done,value}=await reader.read();
      if(done)break;
      total+=value.byteLength;
      if(total>maxBytes){await reader.cancel().catch(()=>{});return null;}
      chunks.push(value);
    }
  }finally{try{reader.releaseLock();}catch{}}
  const out=new Uint8Array(total);let offset=0;
  for(const chunk of chunks){out.set(chunk,offset);offset+=chunk.byteLength;}
  return out;
}
async function getJson(path,label,base=API){
  const response=await fetch(base+path,{
    method:'GET',cache:'no-store',headers:HEADERS,signal:AbortSignal.timeout(15000)
  });
  const type=response.headers.get('content-type')||'';
  if(!response.ok)throw Object.assign(Error(label+'_HTTP_'+response.status),{httpStatus:response.status,step:label,contentType:type});
  const bytes=await readBounded(response,MAX_JSON);
  if(bytes===null)throw Object.assign(Error(label+'_RESPONSE_TOO_LARGE'),{step:label});
  let body;
  try{body=JSON.parse(new TextDecoder().decode(bytes));}
  catch{throw Object.assign(Error(label+'_INVALID_JSON'),{step:label,contentType:type});}
  return {body,httpStatus:response.status,contentType:type};
}
function finish(status,extra={}){
  Object.assign(report,extra);report.status=status;
  fs.mkdirSync('test-artifacts',{recursive:true});
  fs.writeFileSync('test-artifacts/codal-tsetmc-fallback-v151.json',JSON.stringify(report,null,2)+'\n');
  console.log('CODAL_TSETMC_FALLBACK_STATUS: '+status);
  console.log('CODAL_TSETMC_FALLBACK_EVIDENCE: '+JSON.stringify(report));
}
async function main(){
  try{
    const search=await getJson('/Instrument/GetInstrumentSearch/'+encodeURIComponent(SYMBOL),'instrumentSearch');
    const candidates=Array.isArray(search.body?.instrumentSearch)
      ?search.body.instrumentSearch.filter(x=>norm(x?.lVal18AFC||x?.lVal18)===norm(SYMBOL)&&/^\d{8,25}$/.test(String(x?.insCode??'')))
      :[];
    if(!candidates.length){
      finish('UNVERIFIED_NO_EXACT_INSTRUMENT',{instrumentSearchHttpStatus:search.httpStatus,topLevelKeys:Object.keys(search.body||{})});
      return;
    }
    const selected=[];
    let prepared=null,insCode=null;
    for(const candidate of candidates.slice(0,3)){
      const code=String(candidate.insCode);
      const result=await getJson('/Codal/GetPreparedDataByInsCode/50/'+code,'codalPreparedData');
      const rows=Array.isArray(result.body?.preparedData)?result.body.preparedData:[];
      const exact=rows.filter(x=>norm(x?.symbol)===norm(SYMBOL)&&/^\d{1,20}$/.test(String(x?.tracingNo??''))&&BigInt(String(x.tracingNo))>0n);
      selected.push({insCode:code,rows:rows.length,exactIssuerRows:exact.length,httpStatus:result.httpStatus});
      if(exact.length){prepared={...result,rows:exact};insCode=code;break;}
    }
    if(!prepared){
      finish('UNVERIFIED_NO_VALID_CODAL_METADATA',{instrumentSearchHttpStatus:search.httpStatus,candidates:selected});
      return;
    }
    const rows=prepared.rows;
    const latest=rows[0];
    const mainTableRowID=String(latest.mainTableRowID??'');
    const tracingNo=String(latest.tracingNo);
    report.instrumentSearchHttpStatus=search.httpStatus;
    report.instrumentCandidates=selected;
    report.instrumentCode=insCode;
    report.preparedDataHttpStatus=prepared.httpStatus;
    report.preparedDataRows=prepared.body.preparedData.length;
    report.exactIssuerRows=rows.length;
    report.latestFiling={
      symbol:latest.symbol,title:String(latest.title||'').slice(0,240),
      tracingNo,publishDateTimeGregorian:latest.publishDateTime_Gregorian||null,
      publishDateTimeDEven:latest.publishDateTime_DEven??null,
      mainTableRowID:mainTableRowID||null,
      hasExcelReport:latest.hasExcelReport??null,hasPDFReport:latest.hasPDFReport??null,
      fileName:latest.fileName||null,fileExtension:latest.fileExtension||null,
      attachmentID:latest.attachmentID??null
    };
    if(!/^\d+$/.test(mainTableRowID)||BigInt(mainTableRowID)<=0n){
      finish('TSETMC_CODAL_METADATA_VERIFIED_NO_ROW_ID');
      return;
    }
    const byTraceResult=await getJson('/Codal/GetFileAttachmentByTracingNo/'+tracingNo,'attachmentByTracingNo');
    const byRowResult=await getJson('/Codal/GetFileAttachmentByMainTableRowId/'+mainTableRowID,'attachmentByRowId');
    const traceAttachments=Array.isArray(byTraceResult.body?.fileAttachment)?byTraceResult.body.fileAttachment:[];
    const rowAttachments=Array.isArray(byRowResult.body?.fileAttachment)?byRowResult.body.fileAttachment:[];
    const selectedAttachment=selectAttachment(traceAttachments,rowAttachments,latest,tracingNo);
    const summarize=rows=>rows.slice(0,8).map(x=>({
      id:x.id??null,tracingNo:x.tracingNo??null,rowOrder:x.rowOrder??null,
      fileName:String(x.fileName||'').slice(0,180),
      fileExtension:String(x.fileExtension||'').slice(0,20)
    }));
    report.attachmentMetadata={
      lookup:'tracingNo+mainTableRowID',
      byTracing:{httpStatus:byTraceResult.httpStatus,count:traceAttachments.length,items:summarize(traceAttachments)},
      byMainRow:{httpStatus:byRowResult.httpStatus,count:rowAttachments.length,items:summarize(rowAttachments)},
      selected:selectedAttachment,
      rowOrderSource:'GetFileAttachmentByTracingNo'
    };
    if(!selectedAttachment){
      finish('TSETMC_CODAL_ATTACHMENT_METADATA_UNVERIFIED');
      return;
    }
    // Inspect the TSETMC statement-content route as a separate fallback.
    let statementEvidence={status:'NOT_TESTED'};
    try{
      const statement=await getJson('/Codal/GetStatementContentByInsCode/12/0/-1/'+insCode,'codalStatement');
      const value=statement.body;
      const statementRows=Array.isArray(value?.statemetnContent)?value.statemetnContent:[];
      const first=statementRows[0]&&typeof statementRows[0]==='object'?statementRows[0]:{};
      const preview=Object.fromEntries(Object.entries(first).slice(0,12).map(([k,v])=>[
        k,typeof v==='string'?v.slice(0,160):v===null?null:typeof v==='number'||typeof v==='boolean'?v:Array.isArray(v)?'array':typeof v
      ]));
      statementEvidence={
        status:'HTTP_200',httpStatus:statement.httpStatus,
        topLevelKeys:Object.keys(value||{}).slice(0,20),
        payloadTypes:Object.fromEntries(Object.entries(value||{}).slice(0,10).map(([k,v])=>[k,Array.isArray(v)?'array':typeof v])),
        payloadBytes:Buffer.byteLength(JSON.stringify(value||{})),
        statementRows:statementRows.length,firstRowKeys:Object.keys(first).slice(0,30),firstRowPreview:preview
      };
    }catch(error){
      statementEvidence={status:'UNVERIFIED',httpStatus:error?.httpStatus??null,networkCode:error?.cause?.code||error?.code||null,errorName:error?.name||null};
    }
    report.statementContent=statementEvidence;

    const rowOrder=String(selectedAttachment.rowOrder);
    if(!/^[1-9][0-9]{0,2}$/.test(rowOrder)){
      finish('TSETMC_CODAL_ATTACHMENT_METADATA_INVALID');
      return;
    }
    const downloadAttempts=[];
    for(const host of ['https://cdn.tsetmc.com/api','https://cdn10.tsetmc.com/api']){
      try{
        const fileResponse=await fetch(host+'/Codal/GetAttachmentContentFileByTracingNoAndRowOrder/'+tracingNo+'/'+rowOrder,{
          method:'GET',cache:'no-store',headers:{...HEADERS,Accept:'*/*'},signal:AbortSignal.timeout(20000)
        });
        const fileType=fileResponse.headers.get('content-type')||'';
        downloadAttempts.push({host,httpStatus:fileResponse.status,contentType:fileType});
        if(!fileResponse.ok)continue;
        const bytes=await readBounded(fileResponse,MAX_FILE);
        if(bytes===null){
          finish('TSETMC_CODAL_ATTACHMENT_DOWNLOAD_TOO_LARGE',{downloadAttempts,attachmentContentType:fileType});
          return;
        }
        const magic=detectAttachmentMagic(bytes,fileType);
        finish('TSETMC_CODAL_ATTACHMENT_BYTES_RECEIVED',{
          downloadAttempts,attachmentContentType:fileType,attachmentBytes:bytes.length,
          attachmentSha256:crypto.createHash('sha256').update(bytes).digest('hex'),
          attachmentMagic:magic,attachmentRowOrder:rowOrder,attachmentId:selectedAttachment.id,attachmentFileName:selectedAttachment.fileName,
          note:'This verifies TSETMC CDN transport and a mirrored public attachment only. It does not certify direct CODAL origin authenticity or financial figures.'
        });
        return;
      }catch(error){
        downloadAttempts.push({host,errorName:error?.name||null,networkCode:error?.cause?.code||error?.code||null});
      }
    }
    finish('TSETMC_CODAL_ATTACHMENT_DOWNLOAD_HTTP_FAILED',{
      downloadAttempts,statementContent:statementEvidence
    });
  }catch(error){
    finish(error?.name==='TimeoutError'||error?.name==='AbortError'?'UNVERIFIED_TIMEOUT':'UNVERIFIED_NETWORK',{
      failedStep:error?.step||null,httpStatus:error?.httpStatus??null,
      contentType:error?.contentType||null,errorName:error?.name||null,
      networkCode:error?.cause?.code||error?.code||null,
      safeError:String(error?.message||error).slice(0,160)
    });
    process.exitCode=0;
  }
}
if(require.main===module)main().catch(error=>{finish('UNVERIFIED_DIAGNOSTIC_ERROR',{safeError:String(error?.message||error).slice(0,160)});});
module.exports={fileNameKey,extensionKey,selectAttachment,detectAttachmentMagic};
