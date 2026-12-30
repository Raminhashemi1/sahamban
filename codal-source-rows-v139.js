'use strict';
/* v139.25: enforce Excel worksheet cell bounds in manual row references. */
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(root&&root.document){root.SahambanCodalRowsV139=api;api.mount(root);}
})(typeof globalThis!=='undefined'?globalThis:null,function(){
 const UNITS=new Set(['IRR','THOUSAND_IRR','MILLION_IRR']);
 const AUDITS=new Set(['AUDITED','LIMITED_REVIEW','UNAUDITED','UNKNOWN']);
 const ASSURANCE_CONCLUSIONS=new Set(['UNKNOWN','UNMODIFIED','QUALIFIED','ADVERSE','DISCLAIMER','NOT_APPLICABLE']);
 const BASES=new Set(['STANDALONE','CONSOLIDATED','UNKNOWN']);
 const METRICS=new Set(['revenue','operating_profit','net_income','net_income_attributable_to_parent','total_assets','total_liabilities','current_assets','current_liabilities','current_borrowings','non_current_borrowings','current_lease_liabilities','non_current_lease_liabilities','inventories','beginning_inventories','prepaid_expenses','cash_and_cash_equivalents','beginning_total_assets','beginning_equity','beginning_equity_attributable_to_parent','capital_expenditures_ppe','equity','equity_attributable_to_parent','operating_cash_flow','shares_outstanding','weighted_average_shares','cash_dividend_approved_total','dividend_eligible_shares','gross_profit','investing_cash_flow','financing_cash_flow','net_change_in_cash','exchange_rate_effect_on_cash','cost_of_revenue','trade_receivables','beginning_trade_receivables','trade_payables','beginning_trade_payables','finance_costs','profit_before_tax','income_tax_expense']);
 const SHARE_METRICS=new Set(['shares_outstanding','weighted_average_shares','dividend_eligible_shares']);
 const CLOSING_BALANCE_METRICS=new Set(['total_assets','total_liabilities','current_assets','current_liabilities','current_borrowings','non_current_borrowings','current_lease_liabilities','non_current_lease_liabilities','inventories','prepaid_expenses','cash_and_cash_equivalents','equity','equity_attributable_to_parent','trade_receivables','trade_payables']);
 const NONNEGATIVE_CLOSING_BALANCE_METRICS=new Set(['total_assets','total_liabilities','current_assets','current_liabilities','current_borrowings','non_current_borrowings','current_lease_liabilities','non_current_lease_liabilities','inventories','prepaid_expenses','cash_and_cash_equivalents','trade_receivables','trade_payables']);
 const MEASUREMENT_DATE_METRICS=new Set([...CLOSING_BALANCE_METRICS,'beginning_total_assets','beginning_equity','beginning_equity_attributable_to_parent','beginning_trade_receivables','beginning_trade_payables','beginning_inventories']);
 const ascii=value=>String(value??'').replace(/[۰-۹]/g,ch=>String(ch.charCodeAt(0)-1776)).replace(/[٠-٩]/g,ch=>String(ch.charCodeAt(0)-1632));
 function date(value){
  const match=ascii(value).trim().match(/^(13\d\d|14\d\d)[/-](\d\d?)[/-](\d\d?)$/);
  if(!match)return null;
  const m=Number(match[2]),d=Number(match[3]);
  if(m<1||m>12||d<1||d>(m<=6?31:30))return null;
  if(m===12&&d===30){
   // Esfand 30 exists only in Persian leap years; fail closed if calendar data is unavailable.
   try{
    const formatter=new Intl.DateTimeFormat('en-u-ca-persian-nu-latn',{year:'numeric',month:'numeric',day:'numeric',timeZone:'UTC'});
    let leap=false;
    for(let day=18;day<=22;day++){
     const parts=Object.fromEntries(formatter.formatToParts(new Date(Date.UTC(Number(match[1])+622,2,day))).map(p=>[p.type,p.value]));
     if(parts.year===String(Number(match[1]))&&parts.month==='12'&&parts.day==='30'){leap=true;break;}
    }
    if(!leap)return null;
   }catch{return null;}
  }
  return match[1]+'/'+String(m).padStart(2,'0')+'/'+String(d).padStart(2,'0');
 }
 function parseAmount(value){
  const raw=ascii(value).trim();
  if(!/^-?(?:0|[1-9][0-9]*)(?:\.[0-9]{1,3})?$/.test(raw)||raw.length>24)return null;
  const n=Number(raw),places=raw.includes('.')?raw.length-raw.indexOf('.')-1:0;
  return Number.isFinite(n)&&Number.isSafeInteger(Math.trunc(n))&&n.toFixed(places)===raw?n:null;
 }
function validExcelCell(value){
 const match=String(value??'').trim().toUpperCase().match(/^([A-Z]{1,3})([1-9][0-9]{0,6})$/);
 if(!match)return false;
 let column=0;
 for(const character of match[1])column=column*26+character.charCodeAt(0)-64;
 const row=Number(match[2]);
 return Number.isSafeInteger(row)&&row<=1048576&&column<=16384;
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
 function review({fingerprint,periodStart,periodEnd,unit,auditStatus,assuranceConclusion='UNKNOWN',statementBasis,rows,dividendEvidence}={}){
  const errors=[];
  if(!fingerprint||fingerprint.status!=='LOCAL_FILE_FINGERPRINT_ONLY'||
     !/^[a-f0-9]{64}$/.test(String(fingerprint.sha256??''))||
     !fingerprint.filing||fingerprint.originVerified!==false||fingerprint.originalDocumentRead!==false)
    errors.push('FILE_FINGERPRINT_REQUIRED');
  const issuerMetadata=issuerMetadataOf(fingerprint?.filing);
  if(issuerMetadata===null)errors.push('ISSUER_NAME_MISMATCH_OR_INVALID');
  const start=periodStart?date(periodStart):null,end=date(periodEnd),published=date(ascii(fingerprint?.filing?.published||'').slice(0,10));
  if(!end||!published||end>published||(periodStart&&(!start||start>end)))errors.push('INVALID_PERIOD');
  if(!UNITS.has(unit))errors.push('INVALID_UNIT');
  if(!AUDITS.has(auditStatus))errors.push('INVALID_AUDIT_STATUS');
  if(!ASSURANCE_CONCLUSIONS.has(assuranceConclusion))errors.push('INVALID_ASSURANCE_CONCLUSION');
  if(!BASES.has(statementBasis))errors.push('INVALID_STATEMENT_BASIS');
  if(!Array.isArray(rows)||rows.length===0||rows.length>40)errors.push('INVALID_ROWS_COUNT');
  const fields=[],seen=new Set();
  if(Array.isArray(rows))for(const r of rows.slice(0,40)){
   const name=String(r?.metric||''),reportedAmount=parseAmount(r?.amount),taxSignConvention=String(r?.taxSignConvention||''),
    amount=name==='income_tax_expense'&&reportedAmount!==null
     ?taxSignConvention==='EXPENSE_NEGATIVE_BENEFIT_POSITIVE'?-reportedAmount:taxSignConvention==='EXPENSE_POSITIVE_BENEFIT_NEGATIVE'?reportedAmount:null
     :['capital_expenditures_ppe','cost_of_revenue','finance_costs'].includes(name)&&reportedAmount!==null?Math.abs(reportedAmount):reportedAmount,
    pageRaw=ascii(r?.page).trim(),page=pageRaw?Number(pageRaw):null,label=String(r?.sourceRow||'').trim(),
    sheetIndexRaw=ascii(r?.sourceSheetIndex).trim(),sheetIndex=sheetIndexRaw?Number(sheetIndexRaw):null,
    sheetName=String(r?.sourceSheetName||'').trim(),labelCell=String(r?.sourceLabelCell||'').trim().toUpperCase(),
    valueCell=String(r?.sourceValueCell||'').trim().toUpperCase(),
    measurementDateRaw=String(r?.measurementDate||'').trim(),measurementDate=measurementDateRaw?date(measurementDateRaw):null,
    hasSheet=Boolean(sheetIndexRaw||sheetName||labelCell||valueCell),
    validPage=Number.isSafeInteger(page)&&page>=1&&page<=99999&&/^[1-9][0-9]*$/.test(pageRaw),
    validSheet=Number.isSafeInteger(sheetIndex)&&sheetIndex>=1&&sheetIndex<=20&&/^[1-9][0-9]*$/.test(sheetIndexRaw)&&sheetName.length>0&&sheetName.length<=80&&!/[\u0000-\u001f\u007f]/.test(sheetName)&&
     validExcelCell(labelCell)&&validExcelCell(valueCell)&&labelCell!==valueCell&&Number(labelCell.match(/[0-9]+$/)[0])===Number(valueCell.match(/[0-9]+$/)[0]),
    validLocation=pageRaw?validPage&&!hasSheet:validSheet;
   const metricMetadataValid=name==='income_tax_expense'
    ? reportedAmount!==null&&!measurementDateRaw&&['EXPENSE_NEGATIVE_BENEFIT_POSITIVE','EXPENSE_POSITIVE_BENEFIT_NEGATIVE'].includes(taxSignConvention)
    : ['capital_expenditures_ppe','cost_of_revenue','finance_costs'].includes(name)
     ? reportedAmount!==null&&!measurementDateRaw
    : ['beginning_total_assets','beginning_trade_receivables','beginning_trade_payables','beginning_inventories'].includes(name)
     ? !!start&&!!measurementDate&&measurementDate===start&&(name==='beginning_total_assets'?amount>0:amount>=0)
     : ['beginning_equity','beginning_equity_attributable_to_parent'].includes(name)
      ? !!start&&!!measurementDate&&measurementDate===start
     : CLOSING_BALANCE_METRICS.has(name)
      ? !!end&&!!measurementDate&&measurementDate===end&&(!NONNEGATIVE_CLOSING_BALANCE_METRICS.has(name)||amount>=0)
      : !measurementDateRaw;
   if(!METRICS.has(name)||seen.has(name)||amount===null||!validLocation||!metricMetadataValid||
      !label||label.length>160||/[\u0000-\u001f\u007f]/.test(label)){
    errors.push('INVALID_OR_DUPLICATE_ROW');continue;
   }
   seen.add(name);fields.push({metric:name,amount,...(validPage?{sourcePage:page}:{sourceSheetIndex:sheetIndex,sourceSheetName:sheetName,sourceLabelCell:labelCell,sourceValueCell:valueCell}),sourceRow:label,unit:SHARE_METRICS.has(name)?'SHARES':unit,
    ...(['capital_expenditures_ppe','cost_of_revenue','finance_costs'].includes(name)?{reportedAmount,signConvention:name==='capital_expenditures_ppe'?'OUTFLOW_POSITIVE':'EXPENSE_POSITIVE'}:{}),
    ...(name==='income_tax_expense'?{reportedAmount,signConvention:'EXPENSE_POSITIVE_BENEFIT_NEGATIVE',reportedSignConvention:taxSignConvention}:{}),
    ...(MEASUREMENT_DATE_METRICS.has(name)?{measurementDate}:{})});
  }
  let dividend=null;
  if(dividendEvidence!==undefined&&dividendEvidence!==null){
   const d=dividendEvidence;
   const sourceOk=(row,page)=>typeof row==='string'&&row.trim().length>0&&row.length<=160&&Number.isSafeInteger(Number(page))&&Number(page)>=1&&Number(page)<=99999;
   if(!d||!['NOT_DECLARED','PROPOSED_BY_BOARD','APPROVED_BY_AGM'].includes(d.status))
    errors.push('INVALID_DIVIDEND_STATUS');
   else if(d.status!=='NOT_DECLARED'){
    const recordDate=date(d.recordDate);
    if(!recordDate||!sourceOk(d.recordDateSourceRow,d.recordDateSourcePage))errors.push('INVALID_OR_UNTRACEABLE_DIVIDEND_RECORD_DATE');
    if(!sourceOk(d.approvalSourceRow,d.approvalSourcePage))errors.push('INVALID_OR_UNTRACEABLE_DIVIDEND_APPROVAL');
    dividend={status:d.status,recordDate,approvalSourceRow:String(d.approvalSourceRow).trim(),
     approvalSourcePage:Number(d.approvalSourcePage),recordDateSourceRow:String(d.recordDateSourceRow).trim(),
     recordDateSourcePage:Number(d.recordDateSourcePage)};
   }else dividend={status:d.status};
  }
  if(errors.length)return {status:'INSUFFICIENT_EVIDENCE',errors:[...new Set(errors)],fields:[],tradingSignalsEnabled:false};
  const filing=fingerprint.filing;
  return {status:'LOCAL_ROW_REFERENCES_UNVERIFIED',errors:[],tradingSignalsEnabled:false,
   evidence:{symbol:filing.symbol,tracingNo:filing.tracingNo,reportUrl:filing.reportUrl,...issuerMetadata,
    metadataSource:filing.metadataSource||'CODAL_OFFICIAL_REPORT_LINK',
    metadataSourceUrl:filing.metadataSourceUrl||null,
    publicationDate:published,periodStart:start,periodEnd:end,unit,auditStatus,assuranceConclusion,statementBasis,
    documentSha256:fingerprint.sha256,format:fingerprint.format,fileSizeBytes:fingerprint.fileSizeBytes,
    ...(dividend?{dividendEvidence:dividend}:{}),source:'USER_ENTERED_NOT_AUTOMATICALLY_EXTRACTED',originVerified:false,originalDocumentRead:false,fields},
   warning:'Values were manually entered and have not been independently checked against original CODAL content. This packet remains unverified and cannot independently authorize ratios or trade signals.'};
 }
 function auditPacket(data){
  const checked=review(data);
  if(checked.status!=='LOCAL_ROW_REFERENCES_UNVERIFIED')return {status:'INSUFFICIENT_EVIDENCE',errors:checked.errors||[],packet:null};
  const e=checked.evidence;
  // Explicit allowlist: never include raw file bytes, portfolio state, session values, or unknown input fields.
  const packet={schema:'sahamban.codal.row-audit.v1',status:'LOCAL_ROW_REFERENCES_UNVERIFIED',
   financialEvidence:'INSUFFICIENT_EVIDENCE',verifiedMarketPrice:false,tradingSignalsEnabled:false,
   document:{symbol:e.symbol,tracingNo:e.tracingNo,reportUrl:e.reportUrl,...issuerMetadataOf(e),
    metadataSource:e.metadataSource,metadataSourceUrl:e.metadataSourceUrl,
    publicationDate:e.publicationDate,periodStart:e.periodStart,periodEnd:e.periodEnd,unit:e.unit,auditStatus:e.auditStatus,assuranceConclusion:e.assuranceConclusion,statementBasis:e.statementBasis,
    sha256:e.documentSha256,format:e.format,fileSizeBytes:e.fileSizeBytes,
    originVerified:false,originalDocumentRead:false},
   source:'USER_ENTERED_NOT_AUTOMATICALLY_EXTRACTED',
   fields:e.fields.map(row=>({metric:row.metric,amount:row.amount,unit:row.unit,
    ...(row.sourcePage!==undefined?{sourcePage:row.sourcePage}:{sourceSheetIndex:row.sourceSheetIndex,sourceSheetName:row.sourceSheetName,sourceLabelCell:row.sourceLabelCell,sourceValueCell:row.sourceValueCell}),sourceRow:row.sourceRow,
    ...(row.reportedAmount!==undefined?{reportedAmount:row.reportedAmount,signConvention:row.signConvention}:{}),
    ...(row.reportedSignConvention!==undefined?{reportedSignConvention:row.reportedSignConvention}:{}),
    ...(row.measurementDate?{measurementDate:row.measurementDate}:{})})),
   warning:'UNVERIFIED USER-ENTERED FIGURES. Compare against the original CODAL filing independently. This packet alone does not authenticate figures or authorize financial analysis.'};
  if(e.dividendEvidence)packet.dividendEvidence=e.dividendEvidence;
  return {status:'LOCAL_ROW_REFERENCES_UNVERIFIED',errors:[],packet};
 }
 function rowDetail(row){
  const details=[];
  if(['capital_expenditures_ppe','cost_of_revenue','finance_costs','income_tax_expense'].includes(row?.metric)){
   const reported=String(row.amount??''),parsed=parseAmount(row.amount);
   const normalized=parsed===null?null:row.metric==='income_tax_expense'
    ?row.taxSignConvention==='EXPENSE_NEGATIVE_BENEFIT_POSITIVE'?-parsed
     :row.taxSignConvention==='EXPENSE_POSITIVE_BENEFIT_NEGATIVE'?parsed:null
    :Math.abs(parsed);
   details.push('مبلغ خام '+reported);
   if(normalized!==null)details.push('مبلغ نرمال‌شده '+String(normalized));
   const convention=row.metric==='income_tax_expense'?String(row.taxSignConvention??'')
    :row.metric==='capital_expenditures_ppe'?'OUTFLOW_POSITIVE':'EXPENSE_POSITIVE';
   if(convention)details.push('قرارداد علامت '+convention);
  }
  if(row?.measurementDate)details.push('تاریخ اندازه‌گیری '+String(row.measurementDate));
  return details.length?' | '+details.join(' | '):'';
 }
 function mount(win){
  const doc=win.document,root=doc.getElementById('codalRowsV139');if(!root)return;
  const input=id=>doc.getElementById(id);
  const controls={start:input('codalRowsPeriodStartV139'),end:input('codalRowsPeriodV139'),unit:input('codalRowsUnitV139'),
   audit:input('codalRowsAuditV139'),conclusion:input('codalRowsConclusionV139'),basis:input('codalRowsBasisV139'),
   metric:input('codalRowsMetricV139'),amount:input('codalRowsAmountV139'),measurementDate:input('codalRowsMeasurementDateV139'),
   taxSignConvention:input('codalRowsTaxSignConventionV139'),
   page:input('codalRowsPageV139'),label:input('codalRowsLabelV139'),
   sheetIndex:input('codalRowsSheetIndexV139'),sheetName:input('codalRowsSheetNameV139'),
   labelCell:input('codalRowsLabelCellV139'),valueCell:input('codalRowsValueCellV139'),
   add:input('codalRowsAddV139'),run:input('codalRowsCheckV139'),export:input('codalRowsExportV139'),
   summary:input('codalRowsSummaryV139'),rows:input('codalRowsListV139'),dividendStatus:input('codalRowsDividendStatusV139'),
   dividendDate:input('codalRowsDividendDateV139'),dividendApprovalRow:input('codalRowsDividendApprovalRowV139'),
   dividendApprovalPage:input('codalRowsDividendApprovalPageV139'),dividendRecordRow:input('codalRowsDividendRecordRowV139'),
   dividendRecordPage:input('codalRowsDividendRecordPageV139')};
  if(Object.values(controls).some(v=>!v))return;
  let fingerprint=null,rows=[];
  function render(){
   controls.rows.replaceChildren();
   rows.forEach((r,i)=>{const li=doc.createElement('li');
    const location=String(r.page??'').trim()?'صفحه '+r.page:'کاربرگ '+r.sourceSheetIndex+' ('+r.sourceSheetName+') '+r.sourceLabelCell+'/'+r.sourceValueCell;
    const detail=rowDetail(r);
    li.textContent=r.metric+' | '+r.amount+' | '+location+' | ردیف: '+r.sourceRow+detail+' ';
    const del=doc.createElement('button');del.type='button';del.textContent='حذف';
    del.addEventListener('click',()=>{rows.splice(i,1);render();});li.append(del);controls.rows.append(li);});
   controls.add.disabled=!fingerprint;controls.run.disabled=!fingerprint||!rows.length;
   controls.export.disabled=!fingerprint||!rows.length;
  }
  function reset(){
   fingerprint=null;rows=[];
   controls.start.value='';controls.end.value='';controls.unit.value='IRR';
   controls.audit.value='UNKNOWN';controls.conclusion.value='UNKNOWN';controls.basis.value='UNKNOWN';
   controls.metric.selectedIndex=0;controls.amount.value='';controls.measurementDate.value='';controls.page.value='';controls.label.value='';
   controls.sheetIndex.value='';controls.sheetName.value='';controls.labelCell.value='';controls.valueCell.value='';
   controls.dividendStatus.value='NOT_DECLARED';controls.dividendDate.value='';
   controls.dividendApprovalRow.value='';controls.dividendApprovalPage.value='';
   controls.dividendRecordRow.value='';controls.dividendRecordPage.value='';
   controls.summary.textContent='برای ثبت ردیف، ابتدا فایل اطلاعیه را در بخش قبل اثرانگشت‌گذاری کنید.';
   render();
  }
  function accept(result){
   reset();
   if(result?.status!=='LOCAL_FILE_FINGERPRINT_ONLY')return false;
   fingerprint=result;controls.summary.textContent='هش محلی فایل دریافت شد. ارقام را فقط با مشاهده مستقیم گزارش در کدال وارد کنید؛ هنوز هیچ عددی تأیید نشده است.';
   render();return true;
  }
  controls.add.addEventListener('click',()=>{
   if(!fingerprint||rows.length>=40){controls.summary.textContent='ابتدا فایل معتبر انتخاب کنید یا سقف ۴۰ ردیف رعایت شود.';return;}
   const candidate={metric:controls.metric.value,amount:controls.amount.value,measurementDate:controls.measurementDate.value,taxSignConvention:controls.taxSignConvention.value,page:controls.page.value,sourceRow:controls.label.value,
     sourceSheetIndex:controls.sheetIndex.value,sourceSheetName:controls.sheetName.value,sourceLabelCell:controls.labelCell.value,sourceValueCell:controls.valueCell.value};
   const current=[...rows,candidate];
   const r=review({fingerprint,periodStart:controls.start.value,periodEnd:controls.end.value,unit:controls.unit.value,auditStatus:controls.audit.value,assuranceConclusion:controls.conclusion.value,statementBasis:controls.basis.value,rows:current});
   if(r.errors.includes('INVALID_OR_DUPLICATE_ROW')||r.errors.includes('INVALID_ROWS_COUNT')){
    controls.summary.textContent='ردیف نامعتبر است. برای PDF شماره صفحه، یا برای XLSX شماره و نام کاربرگ به‌همراه سلول عنوان و مبلغ لازم است؛ مقدار و عنوان نیز باید دقیق باشند.';return;
   }
   rows=current;controls.amount.value='';controls.measurementDate.value='';controls.taxSignConvention.value='';controls.page.value='';controls.label.value='';controls.sheetIndex.value='';controls.sheetName.value='';controls.labelCell.value='';controls.valueCell.value='';controls.summary.textContent='ردیف به پیش‌نویس محلی اضافه شد؛ تأیید بنیادی انجام نشده است.';render();
  });
  controls.run.addEventListener('click',()=>{
   const result=review({fingerprint,periodStart:controls.start.value,periodEnd:controls.end.value,unit:controls.unit.value,
    auditStatus:controls.audit.value,assuranceConclusion:controls.conclusion.value,statementBasis:controls.basis.value,rows,
    dividendEvidence:controls.dividendStatus.value==='NOT_DECLARED'?{status:'NOT_DECLARED'}:{
     status:controls.dividendStatus.value,recordDate:controls.dividendDate.value,
     approvalSourceRow:controls.dividendApprovalRow.value,approvalSourcePage:controls.dividendApprovalPage.value,
     recordDateSourceRow:controls.dividendRecordRow.value,recordDateSourcePage:controls.dividendRecordPage.value}});
   if(result.status!=='LOCAL_ROW_REFERENCES_UNVERIFIED'){
    controls.summary.textContent='اطلاعات ناکافی یا نامعتبر: '+result.errors.join('، ')+'. هیچ سیگنال یا نسبت مالی صادر نشد.';return;
   }
   controls.summary.textContent='پیش‌نویس ارجاع ردیف‌ها ایجاد شد: '+result.evidence.fields.length+
    ' ردیف. وضعیت: بررسی‌نشده و نیازمند تطبیق مستقل با اصل گزارش. هیچ سود، EPS، NAV یا سیگنالی محاسبه نشده است.';
  });
  controls.export.addEventListener('click',()=>{
   const result=auditPacket({fingerprint,periodStart:controls.start.value,periodEnd:controls.end.value,unit:controls.unit.value,
    auditStatus:controls.audit.value,assuranceConclusion:controls.conclusion.value,statementBasis:controls.basis.value,rows,
    dividendEvidence:controls.dividendStatus.value==='NOT_DECLARED'?{status:'NOT_DECLARED'}:{
     status:controls.dividendStatus.value,recordDate:controls.dividendDate.value,
     approvalSourceRow:controls.dividendApprovalRow.value,approvalSourcePage:controls.dividendApprovalPage.value,
     recordDateSourceRow:controls.dividendRecordRow.value,recordDateSourcePage:controls.dividendRecordPage.value}});
   if(!result.packet){
    controls.summary.textContent='خروجی ساخته نشد: '+result.errors.join('، ')+'. ابتدا اطلاعات را اصلاح کنید.';
    return;
   }
   if(!win.Blob||!win.URL?.createObjectURL||!win.URL?.revokeObjectURL){
    controls.summary.textContent='مرورگر امکان دانلود محلی امن را فراهم نکرد. هیچ داده‌ای ارسال نشد.';return;
   }
   const packet=result.packet,blob=new win.Blob([JSON.stringify(packet,null,2)],{type:'application/json;charset=utf-8'});
   const url=win.URL.createObjectURL(blob);
   try{
    const link=doc.createElement('a');
    link.href=url;link.download='sahamban-codal-unverified-'+packet.document.tracingNo+'.json';
    link.hidden=true;root.append(link);link.click();link.remove();
    controls.summary.textContent='فایل JSON پیش‌نویس تأییدنشده برای بررسی مستقل آماده شد؛ هیچ اطلاعاتی به شبکه ارسال نشد.';
   }finally{win.setTimeout(()=>win.URL.revokeObjectURL(url),0);}
  });
  reset();
  win.SahambanCodalRowsV139.accept=accept;win.SahambanCodalRowsV139.reset=reset;
 }
 return {parseAmount,date,review,auditPacket,mount,rowDetail};
});
