'use strict';
// Live, read-only integration test of the current Worker CODAL code against TSETMC.
// This imports the PR's Worker functions directly; it does not call or deploy Cloudflare.
const fs=require('node:fs');
const crypto=require('node:crypto');
const SYMBOL='ونوین';
const REPORT_PATH='test-artifacts/codal-worker-local-live-v154.json';
function finish(status,extra={},exitCode=0){
 const report={checkedAt:new Date().toISOString(),symbol:SYMBOL,
  scope:'Current local Worker code -> public TSETMC Codal mirror; read-only. No Cloudflare deployment, no direct CODAL authentication, no financial figure verification.',
  source:'TSETMC_CODAL_MIRROR',directCodal:false,originVerified:false,
  financialEvidence:'INSUFFICIENT_EVIDENCE',tradingSignalsEnabled:false,status,...extra};
 fs.mkdirSync('test-artifacts',{recursive:true});
 fs.writeFileSync(REPORT_PATH,JSON.stringify(report,null,2)+'\\n');
 console.log('CODAL_WORKER_LOCAL_LIVE_STATUS '+status);
 console.log('CODAL_WORKER_LOCAL_LIVE_EVIDENCE '+JSON.stringify(report));
 if(exitCode)process.exitCode=exitCode;
}
async function main(){
 try{
  const {proxyCodalSearch,proxyCodalAttachments,proxyCodalAttachment,proxyTsetmcRequest,codalAttachmentMagic}=
   await import('../server/worker-api.mjs');
  const search=await proxyCodalSearch(SYMBOL);
  if(search.status!==200||typeof search.body?.raw!=='string'){
   finish('UNVERIFIED_SEARCH_FAILED',{httpStatus:search.status,error:search.body?.error||null},1);return;
  }
  const payload=JSON.parse(search.body.raw);
  const rows=Array.isArray(payload?.Letters)?payload.Letters:[];
  const filing=rows.find(row=>String(row?.TracingNo||'').trim()&&
   String(row?.Symbol||'').replace(/ي/g,'ی').replace(/ك/g,'ک')===SYMBOL);
  if(!filing){finish('UNVERIFIED_NO_MATCHING_FILING',{returnedRows:rows.length},1);return;}
  const tracingNo=String(filing.TracingNo).trim().replace(/[۰-۹]/g,c=>String(c.charCodeAt(0)-1776)).replace(/[٠-٩]/g,c=>String(c.charCodeAt(0)-1632));
  // Regression probe for the previously troublesome issuer. A missing recent filing is
  // recorded as a data-availability result; ambiguous identity or transport errors fail.
  const secondarySymbol='وملل';
  const secondarySearch=await proxyCodalSearch(secondarySymbol);
  if(secondarySearch.status!==200||typeof secondarySearch.body?.raw!=='string'){
   const instrument=await proxyTsetmcRequest('instrument-search',{symbol:secondarySymbol});
   const candidates=(Array.isArray(instrument.body?.instrumentSearch)?instrument.body.instrumentSearch:[])
    .filter(item=>String(item?.lVal18AFC||item?.lVal18||'').replace(/ي/g,'ی').replace(/ك/g,'ک')===secondarySymbol)
    .map(item=>({
     insCode:String(item.insCode||''),lVal18AFC:String(item.lVal18AFC||''),
     lVal18:String(item.lVal18||''),lVal30:String(item.lVal30||''),
     cgrValCot:String(item.cgrValCot||''),cComVal:String(item.cComVal||''),
     flow:item.flow??null,flowTitle:String(item.flowTitle||''),
     yMarNSC:String(item.yMarNSC||''),instrumentType:String(item.instrumentType||''),
     lastDate:item.lastDate??null,cIsin:String(item.cIsin||''),
     instrumentID:String(item.instrumentID||''),sourceID:String(item.sourceID||''),
     cgrValCotTitle:String(item.cgrValCotTitle||''),zTitad:item.zTitad??null,baseVol:item.baseVol??null,
     insCode2:String(item.insCode2||''),insCode3:String(item.insCode3||''),insCode4:String(item.insCode4||''),
     rawFields:Object.keys(item)
    }));
   const candidateDiagnostics=[];
   for(const candidate of candidates){
    const [price,history]=await Promise.all([
     proxyTsetmcRequest('closing-price',{instrumentId:candidate.insCode}),
     proxyTsetmcRequest('daily-history',{instrumentId:candidate.insCode})
    ]);
    const priceInfo=price.body?.closingPriceInfo||{};
    const historyBody=history.body||{};
    const historyArray=Object.values(historyBody).find(Array.isArray)||[];
    candidateDiagnostics.push({...candidate,closingPriceStatus:price.status,
     closingPriceKeys:Object.keys(price.body||{}),closingPriceInfo:{
      insCode:priceInfo.insCode??null,finalLastDate:priceInfo.finalLastDate??null,
      pClosing:priceInfo.pClosing??null,last:priceInfo.last??null,
      state:priceInfo.instrumentState?.cEtavalTitle??null,tradeCount:priceInfo.zTotTran??null,
      volume:priceInfo.qTotTran5J??null,turnover:priceInfo.qTotCap??null
     },closingPricePreview:JSON.stringify(price.body||{}).slice(0,1000),
     dailyHistoryStatus:history.status,dailyHistoryKeys:Object.keys(historyBody),
     dailyHistoryCount:historyArray.length,
     dailyHistoryMatch:historyArray.filter(row=>String(row?.dEven??'')===String(priceInfo.finalLastDate??'')).slice(0,3),
     dailyHistoryRecent:historyArray.slice(0,5),
     dailyHistoryLast:historyArray.slice(-2)});
   }
   finish(secondarySearch.body?.error==='AMBIGUOUS_INSTRUMENT_ID'?'UNVERIFIED_SECONDARY_ISSUER_AMBIGUOUS':'UNVERIFIED_SECONDARY_ISSUER_SEARCH',{
    secondarySymbol,httpStatus:secondarySearch.status,error:secondarySearch.body?.error||null,
    instrumentSearchHttpStatus:instrument.status,candidateCount:candidates.length,candidates:candidateDiagnostics
   },1);return;
  }
  const secondaryPayload=JSON.parse(secondarySearch.body.raw);
  const secondaryRows=Array.isArray(secondaryPayload?.Letters)?secondaryPayload.Letters:[];
  let secondaryIssuerProbe={symbol:secondarySymbol,status:'NO_MATCHING_FILING_IN_RETURNED_WINDOW',rows:secondaryRows.length};
  const secondaryFiling=secondaryRows.find(row=>String(row?.TracingNo||'').trim());
  if(secondaryFiling){
   const secondaryTracingNo=String(secondaryFiling.TracingNo).trim()
    .replace(/[۰-۹]/g,c=>String(c.charCodeAt(0)-1776)).replace(/[٠-٩]/g,c=>String(c.charCodeAt(0)-1632));
   const secondaryMetadata=await proxyCodalAttachments(secondarySymbol,secondaryTracingNo);
   if(secondaryMetadata.status===200){
    const secondaryAttachment=secondaryMetadata.body.attachments.find(item=>item.fileExtension==='pdf')||
     secondaryMetadata.body.attachments[0];
    let secondaryDownloadEvidence=null;
    if(secondaryAttachment){
     const secondaryDownload=await proxyCodalAttachment(secondarySymbol,secondaryTracingNo,secondaryAttachment.id);
     const secondaryMagic=secondaryDownload.status===200?codalAttachmentMagic(secondaryDownload.bytes):null;
     const secondaryHeaders=secondaryDownload.headers||{};
     if(secondaryDownload.status!==200||secondaryMagic!==secondaryAttachment.fileExtension||
        secondaryHeaders['X-Sahamban-Source']!=='TSETMC_CODAL_MIRROR'||
        secondaryHeaders['X-Sahamban-Original-Verified']!=='false'||
        secondaryHeaders['X-Sahamban-File-Signature']!=='MATCHED'||
        secondaryHeaders['Content-Type']!==(secondaryAttachment.fileExtension==='pdf'?'application/pdf':secondaryAttachment.fileExtension==='xlsx'?'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet':'application/vnd.ms-excel')||
        Number(secondaryHeaders['Content-Length'])!==secondaryDownload.bytes.length){
      finish('UNVERIFIED_SECONDARY_ISSUER_DOWNLOAD',{secondarySymbol,tracingNo:secondaryTracingNo,
       attachmentId:secondaryAttachment.id,httpStatus:secondaryDownload.status,
       error:secondaryDownload.body?.error||null,magic:secondaryMagic},1);return;
     }
     secondaryDownloadEvidence={id:secondaryAttachment.id,rowOrder:secondaryAttachment.rowOrder,
      fileName:secondaryAttachment.fileName,fileExtension:secondaryAttachment.fileExtension,
      bytes:secondaryDownload.bytes.length,
      sha256:crypto.createHash('sha256').update(secondaryDownload.bytes).digest('hex'),
      signature:secondaryMagic};
    }
    secondaryIssuerProbe={symbol:secondarySymbol,status:'ATTACHMENT_BYTES_VERIFIED',
     tracingNo:secondaryTracingNo,mainTableRowID:secondaryMetadata.body.mainTableRowID,
     instrumentResolution:secondaryMetadata.body.instrumentResolution,
     attachmentCount:secondaryMetadata.body.attachments.length,download:secondaryDownloadEvidence};
   }else if(secondaryMetadata.status===404&&secondaryMetadata.body?.error==='CODAL_ATTACHMENT_NOT_FOUND'){
    secondaryIssuerProbe={symbol:secondarySymbol,status:'FILING_FOUND_NO_VERIFIABLE_ATTACHMENT',
     tracingNo:secondaryTracingNo,attachmentCount:0};
   }else{
    finish('UNVERIFIED_SECONDARY_ISSUER_ATTACHMENTS',{secondarySymbol,tracingNo:secondaryTracingNo,
     httpStatus:secondaryMetadata.status,error:secondaryMetadata.body?.error||null},1);return;
   }
  }
  const metadata=await proxyCodalAttachments(SYMBOL,tracingNo);
  if(metadata.status!==200||!Array.isArray(metadata.body?.attachments)){
   finish('UNVERIFIED_ATTACHMENT_METADATA',{tracingNo,httpStatus:metadata.status,error:metadata.body?.error||null},1);return;
  }
  const pdfAttachments=metadata.body.attachments.filter(item=>item.fileExtension==='pdf');
  if(!pdfAttachments.length){finish('UNVERIFIED_NO_PDF_ATTACHMENT',{tracingNo,attachmentCount:metadata.body.attachments.length},1);return;}
  const attachmentEvidence=[];
  for(const attachment of pdfAttachments){
   const downloaded=await proxyCodalAttachment(SYMBOL,tracingNo,attachment.id);
   if(downloaded.status!==200||!(downloaded.bytes instanceof Uint8Array)){
    finish('UNVERIFIED_ATTACHMENT_DOWNLOAD',{tracingNo,attachmentId:attachment.id,httpStatus:downloaded.status,
     error:downloaded.body?.error||null},1);return;
   }
   const magic=codalAttachmentMagic(downloaded.bytes),headers=downloaded.headers||{};
   if(headers['X-Sahamban-Source']!=='TSETMC_CODAL_MIRROR'||
      headers['X-Sahamban-Original-Verified']!=='false'||
      headers['X-Sahamban-File-Signature']!=='MATCHED'||
      headers['Content-Type']!=='application/pdf'||
      Number(headers['Content-Length'])!==downloaded.bytes.length){
    finish('UNVERIFIED_ATTACHMENT_RESPONSE_HEADERS',{tracingNo,attachmentId:attachment.id,headers},1);return;
   }
   if(magic!=='pdf'){
    finish('UNVERIFIED_ATTACHMENT_SIGNATURE',{tracingNo,attachmentId:attachment.id,magic,bytes:downloaded.bytes.length},1);return;
   }
   attachmentEvidence.push({id:attachment.id,rowOrder:attachment.rowOrder,fileName:attachment.fileName,
    fileExtension:attachment.fileExtension,bytes:downloaded.bytes.length,
    sha256:crypto.createHash('sha256').update(downloaded.bytes).digest('hex'),signature:magic});
  }
  finish('TSETMC_CODAL_WORKER_CODE_LIVE_ATTACHMENT_VERIFIED_UNAUTHENTICATED',{
   tracingNo,filingTitle:String(filing.Title||'').slice(0,240),
   attachment:attachmentEvidence[0],attachments:attachmentEvidence,
   metadataEndpointsVerified:true,attachmentBytesVerified:true,
   attachmentCount:attachmentEvidence.length,originalCodalAuthenticated:false,
   financialFiguresVerified:false,secondaryIssuerProbe
  });
 }catch(error){
  finish('UNVERIFIED_LOCAL_WORKER_LIVE_ERROR',{
   errorName:error?.name||null,error:String(error?.message||error).slice(0,180)
  },1);
 }
}
main();
