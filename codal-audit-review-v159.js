'use strict';
/* v159.17: retain exact local financial row snapshots in audit-review records. */
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(root){root.SahambanCodalAuditReviewV159=api;if(root.document)api.mount(root);}
})(typeof globalThis!=='undefined'?globalThis:null,function(){
 const SCHEMA='sahamban.codal.audit-review.v159';
 const DISPOSITIONS=['UNRESOLVED','UNABLE_TO_ASSESS','RESOLVED_WITH_EVIDENCE','NOT_APPLICABLE_WITH_EVIDENCE'];
 function normalize(value){return String(value??'').normalize('NFKC').replace(/[يى]/g,'ی').replace(/ك/g,'ک')
  .replace(/[٠-٩]/g,c=>String(c.charCodeAt(0)-1632)).replace(/[۰-۹]/g,c=>String(c.charCodeAt(0)-1776))
  .replace(/[\u200c\u200e\u200f\ufeff]/g,' ').replace(/[ \t\r\n]+/g,' ').trim();}
 function validHash(value){return /^[a-f0-9]{64}$/i.test(String(value??''));}
 function normalizeDate(value){return normalize(value).replace(/[.\/-]/g,'').slice(0,8);}
 function paragraphRefsOf(finding){
  const refs=[...(Array.isArray(finding?.paragraphReferences)?finding.paragraphReferences:[]),
   ...(Array.isArray(finding?.evidence)?finding.evidence.map(x=>x?.paragraphReference):[])];
  return [...new Set(refs.filter(x=>Number.isSafeInteger(x)&&x>0&&x<=999))].sort((a,b)=>a-b);
 }
 function pagesCoverAll(value,total){
  if(!Number.isSafeInteger(total)||total<1||total>99999)return false;
  const text=normalize(value).replace(/^(?:صفحات|صفحه)\s*/,'').trim();
  if(/^\d+$/.test(text))return total===1&&Number(text)===1;
  const match=text.match(/^(\d{1,5})\s*(?:تا|الی|-)\s*(\d{1,5})$/);
  return Boolean(match&&Number(match[1])===1&&Number(match[2])===total);
 }
 function normalizeIssuerName(value){
  if(typeof value!=='string'||value.length>240||/[\u0000-\u001f\u007f]/.test(value))return '';
  return value.normalize('NFKC').replace(/[يى]/g,'ی').replace(/ك/g,'ک')
   .replace(/[\u200c\u200e\u200f\ufeff]/g,' ').replace(/\s+/g,' ').trim();
 }
 function issuerMetadataOf(record){
  const supplied=record?.issuerName!==undefined,expectedSupplied=record?.expectedIssuerName!==undefined;
  const issuerName=normalizeIssuerName(record?.issuerName),expectedIssuerName=normalizeIssuerName(record?.expectedIssuerName);
  if((supplied&&!issuerName)||(expectedSupplied&&(!expectedIssuerName||issuerName!==expectedIssuerName)))return null;
  return {...(supplied?{issuerName}:{}),...(expectedSupplied?{expectedIssuerName}:{})};
 }
 function sameIssuerMetadata(left,right){
  const a=issuerMetadataOf(left),b=issuerMetadataOf(right);
  return a!==null&&b!==null&&a.issuerName===b.issuerName&&a.expectedIssuerName===b.expectedIssuerName;
 }
 function validDeclaredBasis(value){return value===undefined||['STANDALONE','CONSOLIDATED','UNKNOWN'].includes(value);}
 function sameDeclaredBasis(left,right){return validDeclaredBasis(left)&&validDeclaredBasis(right)&&left===right;}
 function identityOf(findings){
  const filing=findings?.filingIdentity,issuerMetadata=issuerMetadataOf(filing);
  return issuerMetadata!==null&&filing&&typeof filing.symbol==='string'&&filing.symbol.trim()&&
   /^\d{1,20}$/.test(normalize(filing.tracingNo))&&validHash(findings.documentSha256)&&validDeclaredBasis(filing.statementBasis)
   ?{symbol:normalize(filing.symbol),tracingNo:normalize(filing.tracingNo),published:normalize(filing.published||''),
     auditReportSha256:String(findings.documentSha256).toLowerCase(),...issuerMetadata,
     ...(filing.statementBasis!==undefined?{statementBasis:filing.statementBasis}:{})}:null;
 }
 function validExcelCell(value){
  const match=String(value??'').trim().toUpperCase().match(/^([A-Z]{1,3})([1-9][0-9]{0,6})$/);
  if(!match)return false;
  let column=0;
  for(const character of match[1])column=column*26+character.charCodeAt(0)-64;
  const row=Number(match[2]);
  return Number.isSafeInteger(row)&&row<=1048576&&column<=16384;
 }
 function sourceLocation(row){
  const pageText=normalize(row?.sourcePage),sheetText=normalize(row?.sourceSheetIndex);
  const sheetName=String(row?.sourceSheetName??'').trim();
  const labelCell=String(row?.sourceLabelCell??'').trim().toUpperCase();
  const valueCell=String(row?.sourceValueCell??'').trim().toUpperCase();
  const hasSheet=Boolean(sheetText||sheetName||labelCell||valueCell);
  const pageNumber=Number(pageText);
  const validPage=/^[1-9][0-9]*$/.test(pageText)&&Number.isSafeInteger(pageNumber)&&pageNumber<=99999;
  if(pageText){
   if(hasSheet)return null;
   return validPage?{sourcePage:pageNumber}:null;
  }
  const sheetIndex=sheetText?Number(sheetText):NaN;
  const validSheet=/^[1-9][0-9]*$/.test(sheetText)&&Number.isSafeInteger(sheetIndex)&&sheetIndex>=1&&sheetIndex<=20&&
   sheetName.length>0&&sheetName.length<=80&&!/[\u0000-\u001f\u007f]/.test(sheetName)&&
   validExcelCell(labelCell)&&validExcelCell(valueCell)&&labelCell!==valueCell&&Number(labelCell.match(/[0-9]+$/)[0])===Number(valueCell.match(/[0-9]+$/)[0]);
  return validSheet?{sourceSheetIndex:sheetIndex,sourceSheetName:sheetName,sourceLabelCell:labelCell,sourceValueCell:valueCell}:null;
 }
 function sameSourceLocation(a,b){
  const left=sourceLocation(a),right=sourceLocation(b);
  return Boolean(left&&right&&JSON.stringify(left)===JSON.stringify(right));
 }
 function sourceLocationText(row){
  const source=sourceLocation(row);
  if(!source)return 'موقعیت منبع نامعتبر';
  return source.sourcePage?'صفحه '+source.sourcePage:'کاربرگ '+source.sourceSheetIndex+' ('+source.sourceSheetName+')، سلول عنوان '+source.sourceLabelCell+' / مبلغ '+source.sourceValueCell;
 }
 // A canonical, bounded row snapshot binds a local review to its exact financial inputs.
 // This is consistency checking, not an authenticated signature or proof of document origin.
 function canonicalDecimal(value){
  if(typeof value!=='number'&&typeof value!=='string')return null;
  const text=normalize(value);
  if(text.length>24||!/^-?(?:0|[1-9][0-9]*)(?:\.[0-9]{1,3})?$/.test(text))return null;
  const cleaned=text.includes('.')?text.replace(/0+$/,'').replace(/\.$/,''):text;
  return cleaned==='-0'?'0':cleaned;
 }
 function canonicalMeasurementDate(value){
  const text=normalize(value),match=text.match(/^(\d{4})[/-](\d{1,2})[/-](\d{1,2})$/);
  return match?match[1]+match[2].padStart(2,'0')+match[3].padStart(2,'0'):/^\d{8}$/.test(text)?text:null;
 }
 function financialRowsSnapshot(rows){
  if(!Array.isArray(rows)||rows.length<1||rows.length>40)return null;
  const seen=new Set(),out=[];
  for(const row of rows){
   const amount=canonicalDecimal(row?.amount),location=sourceLocation(row);
   if(!row||typeof row.metric!=='string'||!row.metric||row.metric.length>80||seen.has(row.metric)||
    amount===null||!location||!['IRR','THOUSAND_IRR','MILLION_IRR','SHARES'].includes(row.unit)||
    typeof row.sourceRow!=='string'||!row.sourceRow.trim()||row.sourceRow.length>240||/[\u0000-\u001f\u007f]/.test(row.sourceRow))return null;
   const record={metric:row.metric,amount,unit:row.unit,...location,sourceRow:row.sourceRow.trim()};
   if(row.reportedAmount!==undefined){
    const reportedAmount=canonicalDecimal(row.reportedAmount);if(reportedAmount===null)return null;
    record.reportedAmount=reportedAmount;
   }
   for(const key of ['signConvention','reportedSignConvention']){
    if(row[key]!==undefined){
     if(typeof row[key]!=='string'||!row[key]||row[key].length>80)return null;
     record[key]=row[key];
    }
   }
   if(row.measurementDate!==undefined){
    const measurementDate=canonicalMeasurementDate(row.measurementDate);if(!measurementDate)return null;
    record.measurementDate=measurementDate;
   }
   seen.add(row.metric);out.push(record);
  }
  return out.sort((a,b)=>a.metric<b.metric?-1:a.metric>b.metric?1:0);
 }
 function sameFinancialRows(left,right){
  const a=financialRowsSnapshot(left),b=financialRowsSnapshot(right);
  return a!==null&&b!==null&&JSON.stringify(a)===JSON.stringify(b);
 }
 function validateFinancialPacket(payload,currentFindings){
  const doc=payload?.schema==='sahamban.codal.row-audit.v1'?payload.document:null;
  const filing=currentFindings?.filingIdentity;
  if(!doc||payload.status!=='LOCAL_ROW_REFERENCES_UNVERIFIED'||!filing||
   normalize(doc.symbol)!==normalize(filing.symbol)||
   normalize(doc.tracingNo)!==normalize(filing.tracingNo)||
   !normalizeDate(doc.publicationDate)||normalizeDate(doc.publicationDate)!==normalizeDate(filing.published)||
   !validHash(doc.sha256)||!['XLSX_ZIP_CONTAINER_UNINSPECTED','XLS_OLE_CONTAINER_UNINSPECTED','HTML_XLS_COMPAT_UNINSPECTED'].includes(doc.format)||
   !Array.isArray(payload.fields)||payload.fields.length<1||payload.fields.length>40)
   return {valid:false,reason:'FINANCIAL_PACKET_NOT_LINKED_TO_SELECTED_AUDIT_NOTICE'};
  if(!sameIssuerMetadata(doc,filing))return {valid:false,reason:'ISSUER_NAME_MISMATCH_OR_UNCONFIRMED'};
  if(!validDeclaredBasis(doc.statementBasis)||!validDeclaredBasis(filing.statementBasis)||
   (filing.statementBasis!==undefined&&(!['STANDALONE','CONSOLIDATED'].includes(filing.statementBasis)||doc.statementBasis!==filing.statementBasis)))
   return {valid:false,reason:'STATEMENT_BASIS_MISMATCH_OR_INVALID'};
  const rows=[],seen=new Set();
  const metrics=new Set(['revenue','operating_profit','net_income','net_income_attributable_to_parent',
   'total_assets','total_liabilities','current_assets','current_liabilities','current_borrowings','non_current_borrowings','current_lease_liabilities','non_current_lease_liabilities','inventories','prepaid_expenses','cash_and_cash_equivalents',
   'beginning_total_assets','beginning_equity','beginning_equity_attributable_to_parent','beginning_inventories','capital_expenditures_ppe','gross_profit','investing_cash_flow','financing_cash_flow','net_change_in_cash','exchange_rate_effect_on_cash','cost_of_revenue','trade_receivables','beginning_trade_receivables','trade_payables','beginning_trade_payables','finance_costs','profit_before_tax','income_tax_expense','equity','equity_attributable_to_parent','operating_cash_flow',
   'shares_outstanding','weighted_average_shares','cash_dividend_approved_total','dividend_eligible_shares']);
  const shareMetrics=new Set(['shares_outstanding','weighted_average_shares','dividend_eligible_shares']);
  const openingMetrics=new Set(['beginning_total_assets','beginning_equity','beginning_equity_attributable_to_parent','beginning_trade_receivables','beginning_trade_payables','beginning_inventories']);
  const closingMetrics=new Set(['total_assets','total_liabilities','current_assets','current_liabilities','current_borrowings','non_current_borrowings','current_lease_liabilities','non_current_lease_liabilities','inventories','prepaid_expenses','cash_and_cash_equivalents','equity','equity_attributable_to_parent','trade_receivables','trade_payables']);
  const nonnegativeClosingMetrics=new Set(['total_assets','total_liabilities','current_assets','current_liabilities','current_borrowings','non_current_borrowings','current_lease_liabilities','non_current_lease_liabilities','inventories','prepaid_expenses','cash_and_cash_equivalents','trade_receivables','trade_payables']);
  const measurementDateMetrics=new Set([...openingMetrics,...closingMetrics]);
  for(const row of payload.fields){
   const amount=normalize(row?.amount);
   const validAmount=/^-?(?:0|[1-9][0-9]*)(?:\.[0-9]{1,3})?$/.test(amount)&&amount.length<=24&&
    Number.isFinite(Number(amount))&&Number.isSafeInteger(Math.trunc(Number(amount)));
   const reportedAmount=normalize(row?.reportedAmount);
   const validReportedAmount=/^-?(?:0|[1-9][0-9]*)(?:\.[0-9]{1,3})?$/.test(reportedAmount)&&reportedAmount.length<=24&&
    Number.isFinite(Number(reportedAmount))&&Number.isSafeInteger(Math.trunc(Number(reportedAmount)));
   const reportedSignConvention=String(row?.reportedSignConvention??'');
   const expenseMetadataValid=row?.metric==='capital_expenditures_ppe'
    ? row.signConvention==='OUTFLOW_POSITIVE'&&validReportedAmount&&Math.abs(Number(reportedAmount))===Number(amount)
    : ['cost_of_revenue','finance_costs'].includes(row?.metric)
     ? row.signConvention==='EXPENSE_POSITIVE'&&validReportedAmount&&Math.abs(Number(reportedAmount))===Number(amount)
     : row?.metric==='income_tax_expense'
      ? row.signConvention==='EXPENSE_POSITIVE_BENEFIT_NEGATIVE'&&validReportedAmount&&
       ['EXPENSE_NEGATIVE_BENEFIT_POSITIVE','EXPENSE_POSITIVE_BENEFIT_NEGATIVE'].includes(reportedSignConvention)&&
       (reportedSignConvention==='EXPENSE_NEGATIVE_BENEFIT_POSITIVE'?-Number(reportedAmount):Number(reportedAmount))===Number(amount)
      : row?.reportedAmount===undefined&&row?.signConvention===undefined&&row?.reportedSignConvention===undefined;
   const measurementDate=normalizeDate(row?.measurementDate),periodStart=normalizeDate(doc.periodStart),periodEnd=normalizeDate(doc.periodEnd);
   const stockDateMetadataValid=openingMetrics.has(row?.metric)
    ? (row.metric==='beginning_total_assets'?Number(amount)>0:['beginning_trade_receivables','beginning_trade_payables','beginning_inventories'].includes(row.metric)?Number(amount)>=0:true)&&!!measurementDate&&!!periodStart&&measurementDate===periodStart
    : closingMetrics.has(row?.metric)
     ? (!nonnegativeClosingMetrics.has(row.metric)||Number(amount)>=0)&&!!measurementDate&&!!periodEnd&&measurementDate===periodEnd
     : row?.measurementDate===undefined;
   if(!row||typeof row.metric!=='string'||!metrics.has(row.metric)||seen.has(row.metric)||
    typeof row.sourceRow!=='string'||!row.sourceRow.trim()||row.sourceRow.length>160||/[\u0000-\u001f\u007f]/.test(row.sourceRow)||
    !sourceLocation(row)||
    typeof row.unit!=='string'||!['IRR','THOUSAND_IRR','MILLION_IRR','SHARES'].includes(row.unit)||
    (shareMetrics.has(row.metric)?row.unit!=='SHARES':row.unit==='SHARES')||!validAmount||!expenseMetadataValid||!stockDateMetadataValid)
    return {valid:false,reason:'FINANCIAL_PACKET_ROW_INVALID'};
   seen.add(row.metric);
   rows.push({metric:row.metric,amount,unit:row.unit,
    ...sourceLocation(row),sourceRow:row.sourceRow.trim(),
    ...(['capital_expenditures_ppe','cost_of_revenue','finance_costs'].includes(row.metric)?{reportedAmount,signConvention:row.signConvention}:{}),
    ...(row.metric==='income_tax_expense'?{reportedAmount,signConvention:row.signConvention,reportedSignConvention}:{}),
    ...(measurementDateMetrics.has(row.metric)&&measurementDate?{measurementDate}:{})});
  }
  return {valid:true,identity:{symbol:normalize(doc.symbol),tracingNo:normalize(doc.tracingNo),
   published:normalize(doc.publicationDate),sha256:String(doc.sha256).toLowerCase(),...issuerMetadataOf(doc),
   ...(doc.statementBasis!==undefined?{statementBasis:doc.statementBasis}:{})},
   rows,unit:doc.unit||null,auditStatus:doc.auditStatus||'UNKNOWN',
   assuranceConclusion:doc.assuranceConclusion||'UNKNOWN',statementBasis:doc.statementBasis||'UNKNOWN'};
 }
 function validateEntry(entry,findingId,currentFinding=null,currentFindings=null){
  if(!entry||typeof entry!=='object'||entry.findingId!==findingId||!DISPOSITIONS.includes(entry.disposition)||
   typeof entry.reviewerNote!=='string'||!entry.reviewerNote.trim()||entry.reviewerNote.length>4000||
   typeof entry.financialRows!=='string'||entry.financialRows.length>2000||
   typeof entry.impactChannels!=='string'||entry.impactChannels.length>2000||
   typeof entry.impactAssessment!=='string'||entry.impactAssessment.length>4000||
   typeof entry.amountText!=='string'||entry.amountText.length>120||
   typeof entry.amountUnitCurrency!=='string'||entry.amountUnitCurrency.length>120||
   typeof entry.evidenceReference!=='string'||entry.evidenceReference.length>1000||
   typeof entry.reviewedAt!=='string'||!Number.isFinite(Date.parse(entry.reviewedAt)))return false;
  if(entry.amountText.trim()&&!entry.amountUnitCurrency.trim())return false;
  if(['RESOLVED_WITH_EVIDENCE','NOT_APPLICABLE_WITH_EVIDENCE'].includes(entry.disposition)&&
   (!entry.evidenceReference.trim()||!entry.impactAssessment.trim()))return false;
  if(entry.sourceParagraphs!==undefined){
   if(!Array.isArray(entry.sourceParagraphs)||entry.sourceParagraphs.length>30||
    new Set(entry.sourceParagraphs).size!==entry.sourceParagraphs.length||
    entry.sourceParagraphs.some(x=>!Number.isSafeInteger(x)||x<1||x>999)||!currentFinding||
    JSON.stringify([...entry.sourceParagraphs].sort((a,b)=>a-b))!==JSON.stringify(paragraphRefsOf(currentFinding)))return false;
  }
  if(entry.financialRowLinks!==undefined){
   if(!Array.isArray(entry.financialRowLinks)||entry.financialRowLinks.length>40||
    new Set(entry.financialRowLinks.map(x=>x?.metric)).size!==entry.financialRowLinks.length||!currentFindings||
    !Array.isArray(currentFindings.financialRows))return false;
   for(const link of entry.financialRowLinks){
    if(!link||typeof link.metric!=='string'||!Array.isArray(currentFinding?.candidateMetrics)||
     !currentFinding.candidateMetrics.includes(link.metric)||typeof link.amount!=='string'||typeof link.unit!=='string'||
     !sourceLocation(link)||typeof link.sourceRow!=='string'||!link.sourceRow.trim()||
     !currentFindings.financialRows.some(row=>row.metric===link.metric&&String(row.amount)===link.amount&&
      row.unit===link.unit&&sameSourceLocation(row,link)&&row.sourceRow===link.sourceRow&&
       normalize(row.reportedAmount)===normalize(link.reportedAmount)&&
       String(row.signConvention??'')===String(link.signConvention??'')&&
       String(row.reportedSignConvention??'')===String(link.reportedSignConvention??'')&&
       normalizeDate(row.measurementDate)===normalizeDate(link.measurementDate)))return false;
   }
  }
  return true;
 }
 function validatePackage(pkg,currentFindings){
  const identity=identityOf(currentFindings);
  if(!identity||!pkg||pkg.schema!==SCHEMA||pkg.sourceSchema!=='sahamban.codal.audit-findings.v157'||
   !pkg.identity||normalize(pkg.identity.symbol)!==identity.symbol||
   normalize(pkg.identity.tracingNo)!==identity.tracingNo||
   String(pkg.identity.auditReportSha256||'').toLowerCase()!==identity.auditReportSha256||
   normalize(pkg.identity.published||'')!==identity.published||!sameIssuerMetadata(pkg.identity,identity)||!sameDeclaredBasis(pkg.identity.statementBasis,identity.statementBasis)||
   !Array.isArray(pkg.findingReviews)||pkg.findingReviews.length>100||
   typeof pkg.crossDocumentNote!=='string'||!pkg.crossDocumentNote.trim()||pkg.crossDocumentNote.length>2000||
   pkg.reportType!==currentFindings.reportType||pkg.assuranceConclusion!==currentFindings.assuranceConclusion||
   pkg.pageCount!==currentFindings.pageCount||
   currentFindings.financialDocumentStatus!=='LOCAL_ROW_REFERENCES_UNVERIFIED'||!Array.isArray(currentFindings.financialRows)||currentFindings.financialRows.length<1||
   !pkg.financialDocumentIdentity||!currentFindings.financialDocumentIdentity||
   String(pkg.financialDocumentIdentity.sha256||'').toLowerCase()!==String(currentFindings.financialDocumentIdentity.sha256||'').toLowerCase()||
   normalize(pkg.financialDocumentIdentity.symbol)!==normalize(currentFindings.financialDocumentIdentity.symbol)||
   normalize(pkg.financialDocumentIdentity.tracingNo)!==normalize(currentFindings.financialDocumentIdentity.tracingNo)||
   normalizeDate(pkg.financialDocumentIdentity.published)!==normalizeDate(currentFindings.financialDocumentIdentity.published)||
   !sameDeclaredBasis(pkg.financialDocumentIdentity.statementBasis,currentFindings.financialDocumentIdentity.statementBasis)||
   !sameIssuerMetadata(pkg.financialDocumentIdentity,currentFindings.financialDocumentIdentity)||
   !sameIssuerMetadata(identity,currentFindings.financialDocumentIdentity)||
   (identity.statementBasis!==undefined&&(!['STANDALONE','CONSOLIDATED'].includes(identity.statementBasis)||identity.statementBasis!==currentFindings.financialDocumentIdentity.statementBasis)))return {valid:false,reason:'REVIEW_PACKAGE_IDENTITY_OR_SCHEMA_MISMATCH'};
  if(!sameFinancialRows(pkg.financialRowsSnapshot,currentFindings.financialRows))
   return {valid:false,reason:'REVIEW_FINANCIAL_ROWS_CHANGED_OR_MISSING'};
  const expected=(currentFindings.findings||[]).map(x=>String(x.id));
  const supplied=pkg.findingReviews.map(x=>String(x?.findingId||''));
  if(new Set(supplied).size!==supplied.length||supplied.some(id=>!expected.includes(id)))
   return {valid:false,reason:'REVIEW_FINDING_SET_MISMATCH'};
  for(const entry of pkg.findingReviews){
   const finding=(currentFindings.findings||[]).find(x=>String(x.id)===entry.findingId);
   if(!validateEntry(entry,entry.findingId,finding,currentFindings))return {valid:false,reason:'INVALID_OR_INCOMPLETE_FINDING_REVIEW'};
  }
  const expectedDisposition=expected.length?'FULL_REPORT_READ_WITH_FINDINGS':'FULL_REPORT_READ_NO_MATCHED_FINDINGS';
  let overallReviewComplete=false;
  if(pkg.overallReview!==null&&pkg.overallReview!==undefined){
   const overall=pkg.overallReview;
   if(!overall||typeof overall!=='object'||overall.disposition!==expectedDisposition||
    typeof overall.pagesReviewed!=='string'||typeof overall.evidenceReference!=='string'||
    typeof overall.reviewerNote!=='string'||typeof overall.reviewedAt!=='string'||
    !Number.isFinite(Date.parse(overall.reviewedAt)))
    return {valid:false,reason:'INVALID_OVERALL_REPORT_REVIEW'};
   overallReviewComplete=pagesCoverAll(overall.pagesReviewed,currentFindings.pageCount)&&
    Boolean(overall.evidenceReference.trim())&&Boolean(overall.reviewerNote.trim());
  }
  const unresolvedCount=(expected.length-pkg.findingReviews.length)+pkg.findingReviews.filter(x=>!['RESOLVED_WITH_EVIDENCE','NOT_APPLICABLE_WITH_EVIDENCE'].includes(x.disposition)).length;
  const findingsComplete=pkg.findingReviews.length===expected.length&&unresolvedCount===0;
  return {valid:true,complete:findingsComplete&&overallReviewComplete,identity,findingCount:expected.length,
   reviewedCount:pkg.findingReviews.length,unresolvedCount,overallReviewComplete,
   pageCoverageComplete:overallReviewComplete};
 }
 function createPackage(findings,entries=[],overallReview=null,crossDocumentNote=''){
  const identity=identityOf(findings);
  if(!identity)throw new Error('AUDIT_REPORT_IDENTITY_OR_SHA256_MISSING');
  return {schema:SCHEMA,sourceSchema:findings.schema,identity,
   financialDocumentIdentity:findings.financialDocumentIdentity?{...findings.financialDocumentIdentity}:null,
   financialRowsSnapshot:financialRowsSnapshot(findings.financialRows),
   reportType:findings.reportType,assuranceConclusion:findings.assuranceConclusion,
   pageCount:findings.pageCount??null,
   findingReviews:entries,overallReview,crossDocumentNote,
   exportedAt:new Date().toISOString(),
   limitations:['این بسته ثبت بررسی انسانی است و اصالت کدال یا صحت ارقام را تأیید نمی‌کند.',
    'فایل PDF گزارش حسابرس و فایل Excel صورت‌های مالی پیوست‌های مستقل‌اند؛ هش آن‌ها جداگانه نگهداری می‌شود.',
    'ثبت رفع ایراد به معنی تغییر نتیجه‌گیری حسابرس یا تأیید مستقل اطلاعات نیست.']
  };
 }
 function mount(win){
  const doc=win.document,root=doc.getElementById('codalAuditManualReviewV159');
  if(!root)return;
  const list=doc.getElementById('codalAuditManualReviewListV159');
  const status=doc.getElementById('codalAuditManualReviewStatusV159');
  const exportButton=doc.getElementById('codalAuditReviewExportV159');
  const importInput=doc.getElementById('codalAuditReviewImportV159');
  const financialInput=doc.getElementById('codalAuditFinancialRowsJsonV159');
  const linkNote=doc.getElementById('codalAuditCrossDocumentNoteV159');
  let current=null,entries=new Map(),overallReview=null,generation=0;
  const el=(tag,attrs={},text='')=>{const node=doc.createElement(tag);for(const [k,v] of Object.entries(attrs)){if(k==='className')node.className=v;else if(k==='style')node.setAttribute('style',v);else node.setAttribute(k,v);}if(text)node.textContent=text;return node;};
  function setCurrent(findings){
   generation++;current=findings||null;entries=new Map();overallReview=null;if(linkNote)linkNote.value='';if(financialInput)financialInput.value='';if(importInput)importInput.value='';
   render();
   if(status)status.textContent=current?'گزارش دریافت شد؛ بررسی انسانی هر یافته را ثبت کنید.':'گزارش انتخاب نشده یا تغییر کرده است؛ بررسی قبلی از حافظه این نشست پاک شد.';
   if(exportButton)exportButton.disabled=true;
  }
  function entryForm(finding){
   const paragraphRefs=paragraphRefsOf(finding);
   const paragraphLabel=paragraphRefs.length?' | بند '+paragraphRefs.join('، '):' | شماره بند صریح موجود نیست';
   const card=el('details',{className:'card'}),summary=el('summary',{},finding.title+' | '+finding.id+paragraphLabel);
   card.append(summary);
   for(const evidence of finding.evidence||[]){
    const para=Number.isSafeInteger(evidence.paragraphReference)?'بند '+evidence.paragraphReference+' | ':'';
    card.append(el('blockquote',{},para+(evidence.sourcePage?'صفحه '+evidence.sourcePage+' | ':'')+evidence.excerpt));
    if(evidence.paragraphExcerpt){
     const pages=(evidence.paragraphSourcePages||[]).join('، ');
     card.append(el('p',{className:'muted'},'متن استخراج‌شده بند '+evidence.paragraphReference+(pages?' | صفحات PDF '+pages:'')+' (OCR؛ نیازمند تطبیق با اصل سند)'));
     card.append(el('blockquote',{className:'audit-paragraph-excerpt'},evidence.paragraphExcerpt+(evidence.paragraphExcerptTruncated?' […] متن بند در استخراج بیش از حد مجاز بوده و ناقص است.':'')));
    }
   }
   card.append(el('p',{className:'muted'},'حوزه‌های اثر احتمالی: '+(finding.potentialFinancialChannels||[]).join('، ')));
   card.append(el('p',{className:'muted'},'سرفصل‌های کلان پیشنهادی برای جست‌وجو (نه تطبیق قطعی): '+(finding.candidateMetrics||[]).join('، ')));
   card.append(el('p',{className:'muted'},'شواهد موردنیاز: '+finding.evidenceGap));
   const fields={};
   function input(label,key,tag='input',placeholder=''){
    const wrap=el('div'),lab=el('label',{},label),control=el(tag,{});
    if(tag==='textarea')control.rows=3;
    if(placeholder)control.setAttribute('placeholder',placeholder);
    control.setAttribute('aria-label',label);
    fields[key]=control;wrap.append(lab,control);card.append(wrap);return control;
   }
   const disposition=el('select',{});
   disposition.setAttribute('aria-label','نتیجه بررسی انسانی');
   for(const [value,label] of [
    ['UNRESOLVED','ایراد همچنان حل‌نشده است'],
    ['UNABLE_TO_ASSESS','به دلیل کمبود شواهد قابل ارزیابی نیست'],
    ['RESOLVED_WITH_EVIDENCE','رفع ایراد با مستندات بررسی شد'],
    ['NOT_APPLICABLE_WITH_EVIDENCE','ایراد با مستندات، نامرتبط تشخیص داده شد']
   ])disposition.append(el('option',{value},label));
   fields.disposition=disposition;
   const dispWrap=el('div');dispWrap.append(el('label',{},'نتیجه بررسی انسانی'),disposition);card.append(dispWrap);
   const saved=entries.get(finding.id);
   const financialRowsInput=input('توضیح متنی ردیف صورت مالی (اختیاری)','financialRows','textarea','شرح تکمیلی؛ اتصال ساختاریافته را از ردیف‌های زیر انتخاب کنید.');
   let financialRowLinks=(saved?.financialRowLinks||[]).map(row=>({...row}));
   const linkStatus=el('p',{className:'muted'});
   function renderLinkedRows(){
    linkStatus.textContent=financialRowLinks.length
     ?'ردیف‌های متصل‌شده به این یافته (انتخاب انسانی، همچنان تأییدنشده): '+financialRowLinks.map(x=>x.metric+' | '+x.sourceRow+' | '+sourceLocationText(x)+' | '+x.amount+' '+x.unit).join('؛ ')
     :'هنوز ردیف مالی به‌صورت ساختاریافته به این یافته متصل نشده است.';
   }
   const suggestions=(current.financialRows||[]).filter(row=>(finding.candidateMetrics||[]).includes(row.metric));
   if(suggestions.length){
    const suggestionBox=el('div',{className:'notice'});suggestionBox.append(el('p',{},'ردیف‌های موجود در بسته Excel که فقط از نظر سرفصل ارزش بررسی دارند:'));
    for(const row of suggestions){
     const line=el('div',{}),label=el('span',{},row.metric+' | '+row.sourceRow+' | '+sourceLocationText(row)+' | '+row.amount+' '+row.unit+' ');
     const add=el('button',{type:'button',className:'secondary'},'افزودن یادداشت متنی');
     add.addEventListener('click',()=>{const ref=row.metric+' — '+row.sourceRow+' — '+sourceLocationText(row)+' — '+row.amount+' '+row.unit;financialRowsInput.value=financialRowsInput.value.trim()?financialRowsInput.value.trim()+'\n'+ref:ref;});
     const attach=el('button',{type:'button',className:'secondary'},'اتصال ساختاریافته به این بند');
     attach.addEventListener('click',()=>{
      if(financialRowLinks.some(x=>x.metric===row.metric)){status.textContent='این سرفصل قبلاً به همین یافته متصل شده است.';return;}
      if(financialRowLinks.length>=20){status.textContent='حداکثر ۲۰ ردیف برای هر یافته قابل اتصال است.';return;}
      financialRowLinks.push({metric:row.metric,amount:String(row.amount),unit:row.unit,...sourceLocation(row),sourceRow:row.sourceRow});
      renderLinkedRows();
     });
     line.append(label,add,attach);suggestionBox.append(line);
    }
    card.append(suggestionBox);
   }
   renderLinkedRows();card.append(linkStatus);
   card.append(el('p',{className:'muted'},'اتصال ساختاریافته فقط ثبت می‌کند که بازبین کدام ردیفِ بسته Excel را برای بررسی این یافته انتخاب کرده است؛ صحت رقم، دوره، واحد، طبقه‌بندی حسابداری یا اثر مالی را اثبات نمی‌کند.'));
   input('حوزه اثر مالی (سود، دارایی، بدهی، جریان نقد و ... )','impactChannels','input','فقط حوزه‌ای که با سند تطبیق داده‌اید');
   input('شرح اثر و ارزیابی شما؛ در صورت نامشخص بودن صریحاً بنویسید نامشخص','impactAssessment','textarea','هیچ اثر عددی را حدس نزنید.');
   input('مبلغ بررسی‌شده (اختیاری؛ عین رقم سند)','amountText','input','مبلغ بدون تبدیل واحد');
   input('واحد و ارز مبلغ (در صورت درج مبلغ الزامی)','amountUnitCurrency','input','مثلاً میلیون ریال');
   input('مرجع مستندات بررسی/رفع ایراد (نام سند، صفحه، بند یا شناسه)','evidenceReference','textarea','برای رفع یا نامرتبط بودن، مرجع دقیق الزامی است.');
   input('یادداشت بازبین','reviewerNote','textarea','چه چیزی را با اصل سند تطبیق دادید و چه چیزی نامشخص ماند؟');
   if(saved){for(const key of ['disposition','financialRows','impactChannels','impactAssessment','amountText','amountUnitCurrency','evidenceReference','reviewerNote'])if(fields[key])fields[key].value=saved[key]??'';}
   const save=el('button',{type:'button'},'ثبت بررسی این بند');
   save.addEventListener('click',()=>{
    if(!identityOf(current)||!current.financialDocumentIdentity){status.textContent='ثبت نهایی نیازمند هویت و هش PDF حسابرس و همچنین بسته ردیف‌های مالی Excel منطبق با همان نماد، شماره رهگیری و تاریخ انتشار است.';return;}
    const entry={findingId:finding.id,sourceParagraphs:paragraphRefs,financialRowLinks:financialRowLinks.map(x=>({...x})),
     disposition:fields.disposition.value,
     financialRows:fields.financialRows.value.trim(),impactChannels:fields.impactChannels.value.trim(),
     impactAssessment:fields.impactAssessment.value.trim(),amountText:fields.amountText.value.trim(),
     amountUnitCurrency:fields.amountUnitCurrency.value.trim(),evidenceReference:fields.evidenceReference.value.trim(),
     reviewerNote:fields.reviewerNote.value.trim(),reviewedAt:new Date().toISOString()};
    if(!validateEntry(entry,finding.id,finding,current)){status.textContent='ثبت نشد: یادداشت بازبین الزامی است؛ برای رفع/نامرتبط بودن، شرح اثر و مرجع مستند لازم است؛ مبلغ نیز باید واحد و ارز داشته باشد.';return;}
    entries.set(finding.id,entry);sync();
    status.textContent='بررسی بند «'+finding.title+'» در همین نشست ثبت شد؛ برای نگهداری، بسته JSON را صادر کنید.';
   });
   card.append(save);return card;
  }
  function overallReviewForm(){
   const box=el('div',{className:'card'});
   const pages=el('input',{}),evidence=el('input',{}),note=el('textarea',{});
   pages.setAttribute('aria-label','صفحات کامل گزارش که بازبین مطالعه کرده است');
   pages.placeholder=current.pageCount?'بازه کامل صفحات ۱ تا '+current.pageCount:'تعداد صفحات گزارش در دسترس نیست؛ بررسی کامل قابل ثبت نیست.';
   evidence.setAttribute('aria-label','مرجع سند');evidence.placeholder='اصل PDF، نسخه اطلاعیه و مرجع صفحات';
   note.setAttribute('aria-label','یادداشت مطالعه کامل گزارش');note.placeholder='تأیید کنید تمام صفحات را با اصل سند مطالعه کرده‌اید و محدودیت‌های باقی‌مانده را توضیح دهید.';
   if(overallReview){pages.value=overallReview.pagesReviewed||'';evidence.value=overallReview.evidenceReference||'';note.value=overallReview.reviewerNote||'';}
   box.append(el('h4',{},'ثبت مطالعه کامل گزارش حسابرس'),el('p',{className:'muted'},
    'این مرحله برای همه گزارش‌ها الزامی است؛ بررسی یافته‌های OCR جایگزین مطالعه تمام صفحات نیست. تعداد صفحات استخراج‌شده: '+(current.pageCount||'نامشخص')+'.'));
   box.append(el('label',{},'صفحات مطالعه‌شده'),pages,el('label',{},'مرجع مستند'),evidence,el('label',{},'یادداشت بازبین'),note);
   const save=el('button',{type:'button'},'ثبت مطالعه کامل گزارش');
   save.disabled=!Number.isSafeInteger(current.pageCount)||current.pageCount<1;
   save.addEventListener('click',()=>{
    if(!pagesCoverAll(pages.value,current.pageCount)){
     status.textContent='ثبت نشد: بازه صفحات باید تمام صفحات گزارش، از ۱ تا '+current.pageCount+' را پوشش دهد.';return;
    }
    if(!evidence.value.trim()||!note.value.trim()){
     status.textContent='برای ثبت مطالعه کامل، مرجع سند و یادداشت بازبین الزامی است.';return;
    }
    overallReview={
     disposition:current.findingCount?'FULL_REPORT_READ_WITH_FINDINGS':'FULL_REPORT_READ_NO_MATCHED_FINDINGS',
     pagesReviewed:pages.value.trim(),evidenceReference:evidence.value.trim(),
     reviewerNote:note.value.trim(),reviewedAt:new Date().toISOString()
    };
    sync();
    status.textContent=current.findingCount
     ?'مطالعه همه صفحات و ثبت یافته‌ها انجام شد؛ وضعیت هر ایراد همچنان مستقل ارزیابی می‌شود.'
     :'مطالعه همه صفحات ثبت شد؛ نبود یافته شناسایی‌شده به معنی تأیید پاک بودن گزارش نیست.';
   });
   box.append(save);return box;
  }
  function render(){
   if(!list)return;list.replaceChildren();
   if(!current){list.append(el('p',{className:'muted'},'ابتدا گزارش PDF را در بخش OCR پردازش کنید.'));return;}
   list.append(el('p',{className:'notice'},'نوع گزارش: '+current.reportType+' | نتیجه: '+current.assuranceConclusion+' | تعداد یافته‌های متنی: '+current.findingCount+' | تعداد صفحات: '+(current.pageCount||'نامشخص')+' | هش PDF حسابرس: '+(current.documentSha256||'ناموجود')));
   if(current.metadataConflict)list.append(el('p',{className:'notice'},'هشدار مهم: عنوان اطلاعیه/فراداده با متن PDF گزارش حسابرس مغایرت دارد. نوع گزارش و نتیجه‌گیری بر اساس متن سند ارزیابی می‌شود، نه صرفاً عنوان اطلاعیه.'));
   list.append(el('p',{className:current.financialDocumentIdentity?'notice':'muted'},current.financialDocumentIdentity?
    'بسته ردیف‌های مالی پیوند داده شد؛ هش مستقل Excel: '+current.financialDocumentIdentity.sha256+' | '+(current.financialRows||[]).length+' ردیفِ ورودیِ کاربر (تأییدنشده).':
    'برای فعال شدن ثبت انسانی، بسته JSON ردیف‌های مالی صادرشده از بخش Excel را انتخاب کنید. این بسته باید متعلق به همان نماد، شماره رهگیری و تاریخ انتشار باشد.'));
   if(current.findingCount){
    for(const finding of current.findings)list.append(entryForm(finding));
   }else{
    list.append(el('p',{className:'notice'},'هیچ موردی از الگوهای فعلی در متن استخراج‌شده پیدا نشد؛ این نتیجه به معنی نبود ایراد در گزارش کامل نیست.'));
   }
   list.append(overallReviewForm());
  }
  function sync(){
   if(!current)return;
   if(!identityOf(current)||!current.financialDocumentIdentity){win.SahambanCurrentAuditReviewV159=null;if(exportButton)exportButton.disabled=true;return;}
   const pkg=createPackage(current,[...entries.values()],overallReview,linkNote?.value||'');
   win.SahambanCurrentAuditReviewV159=pkg;
   if(exportButton)exportButton.disabled=(entries.size===0&&!overallReview)||!String(linkNote?.value||'').trim();
   const total=current.findingCount||0,done=entries.size;
   const unresolved=[...entries.values()].filter(x=>!['RESOLVED_WITH_EVIDENCE','NOT_APPLICABLE_WITH_EVIDENCE'].includes(x.disposition)).length;
   status.textContent='ثبت بررسی: '+done+' از '+total+' بند؛ '+unresolved+' بند حل‌نشده/نیازمند شواهد؛ مطالعه کامل صفحات: '+(overallReview&&pagesCoverAll(overallReview.pagesReviewed,current.pageCount)?'ثبت شده':'ثبت نشده')+'. این ثبت، نتیجه حسابرس را تغییر نمی‌دهد.';
  }
  exportButton?.addEventListener('click',()=>{
   if(!current||!win.SahambanCurrentAuditReviewV159)return;
   const blob=new Blob([JSON.stringify(win.SahambanCurrentAuditReviewV159,null,2)],{type:'application/json'});
   const url=win.URL.createObjectURL(blob),a=el('a',{href:url,download:'codal-audit-review-v159.json'});
   doc.body.append(a);a.click();a.remove();win.URL.revokeObjectURL(url);
   status.textContent='بسته بررسی انسانی به‌صورت محلی صادر شد؛ آن را در محل امن نگهداری کنید.';
  });
  linkNote?.addEventListener('input',()=>{if(current)sync();});
  financialInput?.addEventListener('change',async()=>{
   const stamp=++generation,file=financialInput.files?.[0];if(!file||!current)return;
   current={...current};delete current.financialDocumentIdentity;delete current.financialRows;delete current.financialDocumentStatus;
   win.SahambanCurrentAuditFindingsV157=current;entries=new Map();overallReview=null;win.SahambanCurrentAuditReviewV159=null;render();
   if(exportButton)exportButton.disabled=true;
   if(file.size<=0||file.size>128*1024){status.textContent='حجم بسته ردیف‌های Excel باید بین ۱ بایت تا ۱۲۸ کیلوبایت باشد.';financialInput.value='';return;}
   try{
    const payload=JSON.parse(await file.text());if(stamp!==generation)return;
    const result=validateFinancialPacket(payload,current);
    if(!result.valid){status.textContent='بسته Excel پذیرفته نشد: '+result.reason+'. نماد، شماره رهگیری، تاریخ انتشار و هش باید معتبر باشند.';return;}
    current={...current,financialDocumentIdentity:result.identity,financialRows:result.rows,
     financialDocumentStatus:'LOCAL_ROW_REFERENCES_UNVERIFIED'};
    win.SahambanCurrentAuditFindingsV157=current;
    entries=new Map();overallReview=null;win.SahambanCurrentAuditReviewV159=null;
    render();sync();
    status.textContent='بسته Excel با هویت همان اطلاعیه تطبیق داده شد؛ '+result.rows.length+' ردیف موجود است. مبالغ و ردیف‌ها همچنان تأییدنشده‌اند؛ هر یافته را جداگانه بررسی کنید.';
   }catch{status.textContent='خواندن بسته Excel ممکن نشد؛ فایل JSON معتبر لازم است.';}
   finally{financialInput.value='';}
  });
  importInput?.addEventListener('change',async()=>{
   const stamp=++generation,file=importInput.files?.[0];if(!file||!current)return;
   entries=new Map();overallReview=null;win.SahambanCurrentAuditReviewV159=null;render();sync();
   if(file.size<=0||file.size>128*1024){status.textContent='حجم بسته بررسی باید کمتر از ۱۲۸ کیلوبایت باشد.';return;}
   try{
    const pkg=JSON.parse(await file.text());if(stamp!==generation)return;
    const validation=validatePackage(pkg,current);
    if(!validation.valid){status.textContent='بسته وارد نشد: '+validation.reason+'. فایل و گزارش باید دقیقاً با همین نماد، شماره رهگیری و هش PDF منطبق باشند.';return;}
    entries=new Map(pkg.findingReviews.map(x=>[x.findingId,x]));overallReview=pkg.overallReview||null;
    if(linkNote)linkNote.value=pkg.crossDocumentNote;
    win.SahambanCurrentAuditReviewV159=pkg;render();sync();
    status.textContent='بسته بررسی با هویت و هش همین گزارش تطبیق داده شد؛ '+entries.size+' بند از '+(current.findingCount||0)+' بند وارد شد.';
   }catch{status.textContent='خواندن بسته بررسی ممکن نشد؛ فایل JSON معتبر لازم است.';}
   finally{importInput.value='';}
  });
  win.addEventListener('sahamban:codal-audit-findings-ready-v157',e=>setCurrent(e?.detail||win.SahambanCurrentAuditFindingsV157));
  win.addEventListener('sahamban:codal-audit-findings-cleared-v159',()=>{win.SahambanCurrentAuditReviewV159=null;setCurrent(null);});
  setCurrent(win.SahambanCurrentAuditFindingsV157||null);
 }
 return Object.freeze({SCHEMA,DISPOSITIONS,normalize,identityOf,sameIssuerMetadata,sameFinancialRows,paragraphRefsOf,validateFinancialPacket,validateEntry,validatePackage,createPackage,mount});
});
