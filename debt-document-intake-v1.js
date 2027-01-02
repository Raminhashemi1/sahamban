'use strict';
/* v1.4: distinguish an exact PDF candidate cap from actual overflow. */
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(root)root.SahambanDebtDocumentIntakeV1=api;
})(typeof globalThis!=='undefined'?globalThis:null,function(){
 const MAX_PAGES=200,MAX_TEXT=600000,MAX_CANDIDATES=400,MAX_SHEETS=20,MAX_CELLS=50000;
 const NUMBER_RX=/(?<![\p{L}\p{N}])\(?-?(?:\d{1,3}(?:[٬,،]\d{3})+|\d+)(?:[٫.][0-9]{1,3})?\)?(?![\p{L}\p{N}])/gu;
 const TYPES={
  maturity:/سررسید|بازپرداخت|اقساط|جدول\s*(?:زمانی|سررسید)|طبقه\s*سررسید/,
  ebitda:/\bEBITDA\b|سود\s*(?:قبل\s*از\s*)?(?:بهره|مالیات|استهلاک)|سود\s*عملیاتی\s*قبل\s*از\s*استهلاک/,
  contingency:/ضمانت.?نامه|تعهدات?\s*(?:احتمالی|خارج\s*از\s*ترازنامه|شرکت)|اعتبار\s*اسنادی|دعوی|دعاوی|اختلاف\s*مالیاتی|بدهی\s*مالیاتی|ذخیره\s*دعاوی/,
  collateral:/وثیقه|وثایق|رهن|دارایی\s*تضمین|تضمین\s*شده/,
  debtBalance:/تسهیلات|وام\s*(?:دریافتی|بانکی)?|بدهی\s*(?:مالی|اجاره|بلندمدت|کوتاه.?مدت)|اجاره\s*(?:پرداختنی|مالی)/
 };
 const normalize=value=>String(value??'').normalize('NFKC').replace(/[يى]/g,'ی').replace(/ك/g,'ک')
  .replace(/[\u064B-\u065F\u0670\u0640]/g,'').replace(/[\u200c\u200e\u200f\ufeff]/g,' ')
  .replace(/[٠-٩]/g,c=>String(c.charCodeAt(0)-1632)).replace(/[۰-۹]/g,c=>String(c.charCodeAt(0)-1776))
  .replace(/[ \t\r]+/g,' ').trim();
 function classify(text){
  const t=normalize(text),types=[];
  const hasBucket=/تا\s*(?:یک|1)\s*سال|کمتر\s*از\s*(?:یک|1)\s*سال|(?:۱|1|یک)\s*(?:تا|-)\s*(?:۲|2|دو)\s*سال|(?:۲|2|دو)\s*(?:تا|-)\s*(?:۵|5|پنج)\s*سال|بیش\s*از\s*(?:۵|5|پنج)\s*سال|12\s*ماه|۱۲\s*ماه/.test(t);
  if(TYPES.maturity.test(t)||hasBucket&&TYPES.debtBalance.test(t))types.push('MATURITY_SCHEDULE_ROW');
  if(TYPES.ebitda.test(t))types.push('EBITDA_DISCLOSURE');
  if(TYPES.contingency.test(t))types.push('CONTINGENT_LIABILITY');
  if(TYPES.collateral.test(t))types.push('COLLATERAL_DISCLOSURE');
  if(TYPES.debtBalance.test(t)&&!types.includes('MATURITY_SCHEDULE_ROW'))types.push('DEBT_BALANCE_DISCLOSURE');
  return types;
 }
 function suggestions(text){
  const t=normalize(text);
  let instrumentType=null,bucket=null,amountRole='UNSPECIFIED';
  if(/اجاره|لیزینگ/.test(t))instrumentType='LEASES';
  else if(/تسهیلات|وام|قرض/.test(t))instrumentType='BORROWINGS';
  if(/تا\s*(?:یک|1)\s*سال|کمتر\s*از\s*(?:یک|1)\s*سال|12\s*ماه|۱۲\s*ماه|کوتاه\s*مدت/.test(t))bucket='WITHIN_1_YEAR';
  else if(/(?:۱|1|یک)\s*(?:تا|-)\s*(?:۲|2|دو)\s*سال/.test(t))bucket='1_TO_2_YEARS';
  else if(/(?:۲|2|دو)\s*(?:تا|-)\s*(?:۵|5|پنج)\s*سال/.test(t))bucket='2_TO_5_YEARS';
  else if(/بیش\s*از\s*(?:۵|5|پنج)\s*سال/.test(t))bucket='OVER_5_YEARS';
  if(/اصل\s*(?:بدهی|تسهیلات|وام)?/.test(t))amountRole='PRINCIPAL_CANDIDATE';
  if(/سود|بهره|هزینه\s*مالی/.test(t))amountRole=amountRole==='PRINCIPAL_CANDIDATE'?'PRINCIPAL_AND_INTEREST_LABELS_PRESENT':'INTEREST_CANDIDATE';
  return {instrumentType,bucket,amountRole};
 }
 function amountTokens(text){
  const out=[],normalizedText=normalize(text).replace(/(?<![\p{L}\p{N}])\d{4}[\/-]\d{1,2}[\/-]\d{1,2}(?![\p{L}\p{N}])/gu,' ');
  for(const match of normalizedText.matchAll(NUMBER_RX)){
   const raw=match[0],parenthesized=/^\(.*\)$/.test(raw),unsigned=raw.replace(/[()]/g,'').replace(/٬|،/g,',');
   const valid=/^-?(?:(?:\d{1,3}(?:,\d{3})+)|\d+)(?:\.\d{1,3})?$/.test(unsigned);
   const compact=valid?unsigned.replace(/,/g,''):null;
   const integerPart=compact?compact.replace(/^-?/,'').split('.')[0]:null;
   const before=normalizedText.slice(Math.max(0,match.index-24),match.index);
   const possibleYear=!!compact&&/^\d{4}$/.test(compact)&&/سال(?:\s*مالی)?\s*$/.test(before);
   const safe=!!compact&&!parenthesized&&!possibleYear&&integerPart.length<=15&&Number.isFinite(Number(compact))&&
    Math.abs(Number(compact))<=Number.MAX_SAFE_INTEGER;
   out.push({raw,normalized:safe?compact:null,formatStatus:parenthesized?'PARENTHESIZED_SIGN_REQUIRES_REVIEW':possibleYear?'POSSIBLE_REPORTING_YEAR':safe?'DECIMAL_FORMAT_CANDIDATE':'AMBIGUOUS_OR_OUT_OF_RANGE'});
   if(out.length>=40)break;
  }
  return out;
 }
 function sourceExcerpt(value){return String(value??'').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g,' ').slice(0,1200);}
 function analyzePdfResult(result){
  if(!result||!['LOCAL_PDF_OCR_COMPLETE_UNVERIFIED','LOCAL_PDF_TEXT_COMPLETE_UNVERIFIED',
   'LOCAL_PDF_OCR_PARTIAL_COMPLETE_UNVERIFIED'].includes(result.status)||
   !Array.isArray(result.pageTexts)||result.pageTexts.length>MAX_PAGES||!Number.isInteger(result.pageCount)||result.pageCount<1||result.pageCount>MAX_PAGES)
   return {status:'INSUFFICIENT_SOURCE',errors:['VALID_LOCAL_PDF_EXTRACTION_RESULT_REQUIRED'],candidates:[],note:NOTE};
  let total=0,sourceCoverageComplete=true,candidateOverflow=false;const candidates=[],seenPages=new Set();
  const pages=result.pageTexts;
  for(const page of pages){
   if(!page||!Number.isInteger(page.page)||page.page<1||page.page>result.pageCount||
    !['PDF_TEXT_LAYER','LOCAL_PERSIAN_OCR'].includes(page.source)||typeof page.text!=='string'||seenPages.has(page.page)){
    sourceCoverageComplete=false;continue;
   }
   seenPages.add(page.page);
   total+=page.text.length;if(total>MAX_TEXT)return {status:'INSUFFICIENT_SOURCE',errors:['PDF_TEXT_LIMIT_EXCEEDED'],candidates:[],note:NOTE};
   const lines=page.text.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
   for(let i=0;i<lines.length&&!candidateOverflow;i++){
    const line=sourceExcerpt(lines[i]);if(!line)continue;
    const types=classify(line);if(!types.length)continue;
    if(candidates.length>=MAX_CANDIDATES){candidateOverflow=true;break;}
    const hint=suggestions(line);
    candidates.push({candidateId:'PDF:'+page.page+':'+(i+1),candidateTypes:types,
     sourceType:page.source,sourcePage:page.page,lineIndex:i+1,
     ocrConfidence:page.source==='LOCAL_PERSIAN_OCR'&&Number.isFinite(page.confidence)?page.confidence:null,
     excerpt:line,amountTokens:amountTokens(line),suggestions:hint,
     needsManualReview:true,eligibleForFinancialEvidence:false});
   }
  }
  if(seenPages.size!==result.pageCount)sourceCoverageComplete=false;
  const coverageComplete=sourceCoverageComplete&&result.ocrCoverageComplete===true&&result.status!=='LOCAL_PDF_OCR_PARTIAL_COMPLETE_UNVERIFIED';
  const candidateTruncated=candidateOverflow;
  return {status:coverageComplete&&!candidateTruncated?'CANDIDATES_FOR_MANUAL_REVIEW':'PARTIAL_CANDIDATES_FOR_MANUAL_REVIEW',
   sourceType:'PDF',fileName:String(result.fileName||'').slice(0,180),pageCount:result.pageCount,
   ocrCoverageComplete:coverageComplete,candidateCount:candidates.length,
   candidates,truncated:candidateTruncated,note:NOTE};
 }
 function cellAddress(value){
  const m=String(value??'').match(/^([A-Z]{1,3})([1-9][0-9]{0,6})$/);
  return m?{column:m[1],row:Number(m[2])}:null;
 }
 function isNumericLike(value){
  const s=normalize(value).replace(/٬|،/g,',');
  return /^(?:\(-?(?:(?:\d{1,3}(?:,\d{3})+)|\d+)(?:\.\d{1,3})?\)|-?(?:(?:\d{1,3}(?:,\d{3})+)|\d+)(?:\.\d{1,3})?)$/.test(s);
 }
 function analyzeXlsxPreview(preview){
  if(preview?.status!=='LOCAL_XLSX_CONTENT_PREVIEW_UNVERIFIED'||!Array.isArray(preview.sheets)||
   preview.sheets.length<1||preview.sheets.length>MAX_SHEETS)
   return {status:'INSUFFICIENT_SOURCE',errors:['VALID_LOCAL_XLSX_PREVIEW_REQUIRED'],candidates:[],note:NOTE};
  const candidates=[];let truncated=false;
  for(let sheetIndex=0;sheetIndex<preview.sheets.length;sheetIndex++){
   const sheet=preview.sheets[sheetIndex];
   if(!sheet||!Array.isArray(sheet.cells)||sheet.cells.length>MAX_CELLS){truncated=true;continue;}
   if(sheet.truncated)truncated=true;
   const rows=new Map(),seenCells=new Set();
   let ambiguousCellProvenance=false;
   for(const cell of sheet.cells){
    const address=cellAddress(cell?.cell);if(!address||typeof cell.text!=='string'){truncated=true;continue;}
    if(seenCells.has(cell.cell)){ambiguousCellProvenance=true;break;}
    seenCells.add(cell.cell);
    if(!rows.has(address.row))rows.set(address.row,[]);
    rows.get(address.row).push({...cell,...address});
   }
   // A repeated address may corrupt a value or its header context anywhere in the sheet.
   // Preserve candidates from other worksheets, but never choose one duplicate arbitrarily.
   if(ambiguousCellProvenance){truncated=true;continue;}
   const rowNumbers=[...rows.keys()].sort((a,b)=>a-b);
   for(const rowNumber of rowNumbers){
    const rowCells=rows.get(rowNumber).sort((a,b)=>a.column.localeCompare(b.column));
    const labelCells=rowCells.filter(c=>c.text.trim()&&!isNumericLike(c.text));
    if(!labelCells.length)continue;
    const currentText=labelCells.map(c=>c.text).join(' | ');
    const headerRows=[];
    for(const prior of rowNumbers.filter(n=>n<rowNumber&&n>=Math.max(1,rowNumber-4)).sort((a,b)=>b-a)){
     const sameColumns=rows.get(prior).filter(c=>rowCells.some(x=>x.column===c.column)&&c.text.trim());
     if(sameColumns.some(c=>isNumericLike(c.text)))break;
     if(sameColumns.length)headerRows.push({row:prior,cells:sameColumns.map(c=>({cell:c.cell,text:sourceExcerpt(c.text)}))});
    }
    const headerText=headerRows.flatMap(x=>x.cells.map(c=>c.text)).join(' | ');
    const combined=currentText+' | '+headerText;
    const types=classify(combined);if(!types.length)continue;
    if(candidates.length>=MAX_CANDIDATES){truncated=true;break;}
    const values=rowCells.filter(c=>isNumericLike(c.text)).map(c=>{
     const columnHeaders=headerRows.flatMap(h=>h.cells.filter(x=>x.cell.replace(/[0-9]/g,'')===c.column).map(x=>({row:h.row,text:x.text})));
     return {cell:c.cell,rawValue:c.text,formulaCachedValue:c.formula===true,
      columnHeaders,amountRoleHint:suggestions(columnHeaders.map(x=>x.text).join(' ')).amountRole};
    });
    candidates.push({candidateId:'XLSX:'+(sheetIndex+1)+':'+rowNumber,candidateTypes:types,
     sourceType:'XLSX',sheetIndex:sheetIndex+1,sheetName:String(sheet.name||'').slice(0,80),
     rowNumber,labelCells:labelCells.map(c=>({cell:c.cell,text:sourceExcerpt(c.text)})),
     valueCells:values,headerContext:headerRows,
     suggestions:suggestions(combined),needsManualReview:true,eligibleForFinancialEvidence:false});
   }
  }
  const hasWorkbookCounts=Object.hasOwn(preview,'workbookSheetCount')||Object.hasOwn(preview,'parsedSheetCount');
  const validWorkbookCounts=Number.isSafeInteger(preview.workbookSheetCount)&&preview.workbookSheetCount>=0&&
   Number.isSafeInteger(preview.parsedSheetCount)&&preview.parsedSheetCount>=0;
  const workbookTruncated=(Object.hasOwn(preview,'truncatedSheets')&&preview.truncatedSheets!==false)||
   (hasWorkbookCounts&&(!validWorkbookCounts||preview.workbookSheetCount!==preview.parsedSheetCount));
  const sourceTruncated=truncated||workbookTruncated||preview.sheets.some(s=>s?.truncated===true);
  return {status:sourceTruncated?'PARTIAL_CANDIDATES_FOR_MANUAL_REVIEW':'CANDIDATES_FOR_MANUAL_REVIEW',
   sourceType:'XLSX',sheetCount:preview.sheets.length,candidateCount:candidates.length,
   candidates,truncated:sourceTruncated,note:NOTE};
 }
 const NOTE='این خروجی فقط سرنخ استخراج محلی از متن PDF یا سلول‌های XLSX است. ارقام، واحد، مقیاس، تاریخ، ارتباط ستون‌ها، نوع بدهی و اصالت کدال احراز نمی‌شوند. هیچ نامزد به بسته مالی یا تحلیل بدهی منتقل نمی‌شود؛ هر ردیف باید با اصل سند، واحد، دوره، صفحه یا سلول دقیقاً تطبیق داده شود.';
 return Object.freeze({MAX_CANDIDATES,normalize,classify,suggestions,amountTokens,analyzePdfResult,analyzeXlsxPreview,NOTE});
});
