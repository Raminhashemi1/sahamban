'use strict';
(function(root,factory){
 const core=typeof module==='object'&&module.exports?require('./fundamental-evidence.js'):root?.SahambanFundamentalEvidenceV150;
 const api=factory(core);
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(root)root.SahambanDebtRiskV1=api;
})(typeof globalThis!=='undefined'?globalThis:null,function(core){
 const BUCKETS=['WITHIN_1_YEAR','1_TO_2_YEARS','2_TO_5_YEARS','OVER_5_YEARS'];
 const INSTRUMENTS=['BORROWINGS','LEASES'];
 const CONTINGENCY_CATEGORIES=['TAX_DISPUTE','LEGAL_CLAIM','GUARANTEE_ISSUED','LETTERS_OF_CREDIT','COMMITMENTS','RELATED_PARTY_GUARANTEE','OTHER'];
 const AMOUNT_BASES=['MAXIMUM_EXPOSURE','CLAIMED_AMOUNT','COMMITMENT_AMOUNT'];
 const EXPOSURE_STATUSES=['OUTSTANDING','DISPUTED','CALLED','RELEASED','SETTLED','UNKNOWN'];
 const COLLATERAL_TYPES=['PROPERTY','EQUIPMENT','INVENTORY','RECEIVABLES','CASH_DEPOSIT','SHARES','OTHER'];
 const DISCLOSURE_STATUSES=['ITEMS_DISCLOSED','NONE_DISCLOSED','NOT_ASSESSED'];
 const UNIT_SCALE={IRR:1,THOUSAND_IRR:1000,MILLION_IRR:1000000};
 const NOTE='تمام مقادیر تکمیلی، ورودی کاربر و احرازنشده‌اند. جدول سررسید، جریان نقد قراردادی افشاشده است و با ارزش دفتری بدهی برابر فرض نمی‌شود. نسبت پوشش جریان نقد آزاد به خدمت بدهی، DSCR رسمی نیست؛ مالیات نقدی، سرمایه در گردش، مخارج نگهداشت، محدودیت وجه نقد، شروط وام و زمان‌بندی دقیق پرداخت‌ها ممکن است متفاوت باشند. طبقه‌بندی بهره پرداختی در صورت جریان وجوه نقد نیز می‌تواند بر هم‌پوشانی جریان نقد آزاد و خدمت بدهی اثر بگذارد و باید جداگانه بررسی شود. مبلغ تضمین، دعوی و تعهد با یکدیگر جمع یا با ذخیره تهاتر نمی‌شوند؛ احتمال وقوع و زیان مورد انتظار برآورد نمی‌شود. ارزش وثیقه، ارزش قابل بازیافت یا اولویت حقوقی طلبکار را نشان نمی‌دهد.';
 function ascii(value){return core?.toAsciiDigits?core.toAsciiDigits(value):String(value??'').replace(/[۰-۹]/g,c=>String(c.charCodeAt(0)-1776)).replace(/[٠-٩]/g,c=>String(c.charCodeAt(0)-1632));}
 function normalizedDate(value){
  const s=ascii(value).trim();
  if(!core?.validPublicationDate||!core.validPublicationDate(s))return null;
  const m=s.match(/^(1[34]\d{2})[/\-](\d{1,2})[/\-](\d{1,2})$/);
  return m?[m[1],m[2].padStart(2,'0'),m[3].padStart(2,'0')].join('/'):null;
 }
 function safeAmount(value,unit,{negative=false}={}){
  const scale=UNIT_SCALE[unit],rialValue=typeof value==='number'&&Number.isFinite(value)?value*scale:NaN;
  const scaled=typeof value==='number'?value*1000:NaN;
  return Number.isSafeInteger(scale)&&typeof value==='number'&&Number.isFinite(value)&&Math.abs(value)<=Number.MAX_SAFE_INTEGER&&
   Number.isSafeInteger(Math.round(scaled))&&Math.abs(scaled-Math.round(scaled))<1e-7&&
   Number.isSafeInteger(rialValue)&&(negative||value>=0);
 }
 function cellReference(value){
  const match=typeof value==='string'?value.match(/^([A-Z]{1,3})([1-9][0-9]{0,6})$/):null;
  if(!match)return null;
  let column=0;
  for(const char of match[1])column=column*26+char.charCodeAt(0)-64;
  const row=Number(match[2]);
  return column<=16384&&row<=1048576?{cell:value,row}:null;
 }
 function sourceValid(row,roles=[]){
  if(!row||typeof row.source_row!=='string'||row.source_row.trim().length===0||row.source_row.length>240||
   /[\u0000-\u001f\u007f]/.test(row.source_row)||!Array.isArray(roles)||new Set(roles).size!==roles.length)return false;
  const xlsxKeys=['source_sheet_index','source_sheet_name','source_label_cell','source_value_cells'];
  const hasPage=Object.hasOwn(row,'source_page'),hasXlsx=xlsxKeys.some(key=>Object.hasOwn(row,key));
  if(hasPage===hasXlsx)return false;
  if(hasPage)return Number.isInteger(row.source_page)&&row.source_page>=1&&row.source_page<=99999;
  if(!xlsxKeys.every(key=>Object.hasOwn(row,key))||!Number.isInteger(row.source_sheet_index)||
   row.source_sheet_index<1||row.source_sheet_index>20||typeof row.source_sheet_name!=='string'||
   !row.source_sheet_name.trim()||row.source_sheet_name.length>80||/[\u0000-\u001f\u007f]/.test(row.source_sheet_name)||
   !row.source_value_cells||typeof row.source_value_cells!=='object'||Array.isArray(row.source_value_cells))return false;
  const expected=[...roles].sort(),actual=Object.keys(row.source_value_cells).sort();
  if(JSON.stringify(expected)!==JSON.stringify(actual))return false;
  const label=cellReference(row.source_label_cell);
  if(!label)return false;
  const refs=[label];
  for(const role of expected){
   const ref=cellReference(row.source_value_cells[role]);
   if(!ref||ref.row!==label.row)return false;
   refs.push(ref);
  }
  return new Set(refs.map(ref=>ref.cell)).size===refs.length;
 }
 function source(row,roles=[]){
  if(Object.hasOwn(row,'source_page'))return {row:row.source_row.trim(),page:row.source_page};
  return {row:row.source_row.trim(),sheetIndex:row.source_sheet_index,sheetName:row.source_sheet_name.trim(),
   labelCell:row.source_label_cell,valueCells:Object.fromEntries(roles.map(role=>[role,row.source_value_cells[role]]))};
 }
 function sourceKeys(row,roles=[]){
  if(Object.hasOwn(row,'source_page'))return [JSON.stringify(['PDF',row.source_page,row.source_row.trim().replace(/\s+/g,' ')])];
  const label=cellReference(row.source_label_cell);
  return [
   JSON.stringify(['XLSX',row.source_sheet_index,label.cell]),
   ...roles.map(role=>JSON.stringify(['XLSX',row.source_sheet_index,cellReference(row.source_value_cells[role]).cell]))
  ];
 }
 function baseFinancialSourceKeys(row){
  if(Object.hasOwn(row,'source_page'))
   return [JSON.stringify(['PDF',row.source_page,String(row.source_row??'').trim().replace(/\s+/g,' ')])];
  const label=cellReference(String(row.source_label_cell??'').trim().toUpperCase());
  const value=cellReference(String(row.source_value_cell??'').trim().toUpperCase());
  if(!label||!value)return [];
  return [
   JSON.stringify(['XLSX',row.source_sheet_index,label.cell]),
   JSON.stringify(['XLSX',row.source_sheet_index,value.cell])
  ];
 }
 function rial(amount,unit){const scale=UNIT_SCALE[unit],value=amount*scale;return Number.isSafeInteger(value)?value:null;}
 function fail(errors){return {status:'INSUFFICIENT_EVIDENCE',errors,missingInputs:[],note:NOTE};}
 function analyzeDebtRisk(data,expectedSymbol){
  if(!core?.checkFinancialEvidence||!core?.marketOrdinal)return fail(['FUNDAMENTAL_EVIDENCE_ENGINE_UNAVAILABLE']);
  const base=core.checkFinancialEvidence(data,expectedSymbol);
  if(base.status!=='READY_FOR_REVIEW')return fail(['BASE_FINANCIAL_EVIDENCE_NOT_READY',...(base.errors||[])]);
  const e=data?.debt_risk_evidence;
  if(e===undefined||e===null)return {status:'NOT_PROVIDED',errors:[],missingInputs:['debt_risk_evidence'],maturitySchedule:null,
   coverage:null,contingencies:{status:'NOT_ASSESSED',items:[]},collateral:{status:'NOT_ASSESSED',items:[]},note:NOTE};
  const errors=[];
  const baseStart=normalizedDate(data.period_start),baseEnd=normalizedDate(data.period_end);
  const symbol=core.normalizeSymbol(expectedSymbol),tracing=ascii(data.tracing_no).trim();
  const identityOk=e&&e.schema==='sahamban.debt-risk-evidence.v1'&&
   core.normalizeSymbol(e.symbol)===symbol&&ascii(e.tracing_no).trim()===tracing&&
   normalizedDate(e.period_start)===baseStart&&normalizedDate(e.period_end)===baseEnd&&
   String(e.document_sha256??'').toLowerCase()===String(data.document_sha256??'').toLowerCase()&&
   e.unit===data.unit;
  if(!identityOk)errors.push('DEBT_RISK_DOCUMENT_IDENTITY_OR_PERIOD_MISMATCH');
  if(!baseStart||!baseEnd||!UNIT_SCALE[data.unit])errors.push('DEBT_RISK_BASE_PERIOD_OR_UNIT_INVALID');
  const measurementDate=normalizedDate(e?.measurement_date);
  if(!measurementDate||measurementDate!==baseEnd)errors.push('DEBT_RISK_MEASUREMENT_DATE_MISMATCH');

  const schedule=e?.maturity_schedule;
  const scheduleStatus=schedule?.status;
  if(!Array.isArray(schedule?.rows))errors.push('INVALID_MATURITY_SCHEDULE_ROWS');
  const scheduleRows=Array.isArray(schedule?.rows)?schedule.rows:[];
  if(!['COMPLETE','PARTIAL','NOT_PROVIDED'].includes(scheduleStatus))errors.push('INVALID_MATURITY_SCHEDULE_STATUS');
  if(scheduleRows.length>8)errors.push('TOO_MANY_MATURITY_SCHEDULE_ROWS');
  if(scheduleStatus==='NOT_PROVIDED'&&scheduleRows.length)errors.push('UNEXPECTED_ROWS_FOR_UNPROVIDED_MATURITY_SCHEDULE');
  if(scheduleStatus==='PARTIAL'&&(!scheduleRows.length||scheduleRows.length>8))errors.push('INVALID_PARTIAL_MATURITY_SCHEDULE');
  if(scheduleStatus==='COMPLETE'&&scheduleRows.length!==8)errors.push('COMPLETE_MATURITY_SCHEDULE_REQUIRES_EIGHT_INSTRUMENT_BUCKET_ROWS');
  const seen=new Set(),debtEvidenceSourceRefs=new Set(base.fields.flatMap(baseFinancialSourceKeys)),normalizedRows=[];
  for(const row of scheduleRows.slice(0,8)){
   const key=String(row?.instrument_type??'')+'|'+String(row?.bucket??'');
   const roles=['principal_amount','interest_amount'];
   const principal=row?.principal_amount,interest=row?.interest_amount;
   if(!row||!INSTRUMENTS.includes(row.instrument_type)||!BUCKETS.includes(row.bucket)||seen.has(key)||
    !safeAmount(principal,row.unit)||!safeAmount(interest,row.unit)||row.unit!==data.unit||
    normalizedDate(row.measurement_date)!==baseEnd||!sourceValid(row,roles)){
    errors.push('INVALID_OR_DUPLICATE_MATURITY_SCHEDULE_ROW');continue;
   }
   const referenceKeys=sourceKeys(row,roles);
   if(referenceKeys.some(referenceKey=>debtEvidenceSourceRefs.has(referenceKey))){
    errors.push('DUPLICATE_MATURITY_SCHEDULE_SOURCE_REFERENCE');continue;
   }
   referenceKeys.forEach(referenceKey=>debtEvidenceSourceRefs.add(referenceKey));
   seen.add(key);
   const principalRial=rial(principal,row.unit),interestRial=rial(interest,row.unit);
   if(principalRial===null||interestRial===null||principalRial>Number.MAX_SAFE_INTEGER-interestRial){
    errors.push('MATURITY_SCHEDULE_AMOUNT_OUT_OF_RANGE');continue;
   }
   normalizedRows.push({instrumentType:row.instrument_type,bucket:row.bucket,principalRial,interestRial,
    contractualDebtServiceRial:principalRial+interestRial,source:source(row,['principal_amount','interest_amount'])});
  }
  if(scheduleStatus==='COMPLETE'){
   for(const instrument of INSTRUMENTS)for(const bucket of BUCKETS)
    if(!seen.has(instrument+'|'+bucket))errors.push('COMPLETE_MATURITY_SCHEDULE_BUCKET_MISSING');
  }
  const bucketTotals=BUCKETS.map(bucket=>{
   const rows=normalizedRows.filter(row=>row.bucket===bucket);
   const disclosedPrincipalRial=rows.reduce((sum,row)=>sum+row.principalRial,0);
   const disclosedInterestRial=rows.reduce((sum,row)=>sum+row.interestRial,0);
   const complete=scheduleStatus==='COMPLETE';
   return {bucket,complete,disclosedRows:rows.length,
    disclosedPrincipalRial:rows.length?disclosedPrincipalRial:null,
    disclosedInterestRial:rows.length?disclosedInterestRial:null,
    principalRial:complete?disclosedPrincipalRial:null,
    interestRial:complete?disclosedInterestRial:null,
    contractualDebtServiceRial:complete?disclosedPrincipalRial+disclosedInterestRial:null,
    borrowingsPrincipalRial:complete?rows.filter(row=>row.instrumentType==='BORROWINGS').reduce((s,row)=>s+row.principalRial,0):null,
    leasePrincipalRial:complete?rows.filter(row=>row.instrumentType==='LEASES').reduce((s,row)=>s+row.principalRial,0):null};
  });
  const disclosedPrincipalRial=bucketTotals.reduce((s,row)=>s+(row.disclosedPrincipalRial??0),0);
  const disclosedInterestRial=bucketTotals.reduce((s,row)=>s+(row.disclosedInterestRial??0),0);
  const completeSchedule=scheduleStatus==='COMPLETE';
  const totalPrincipalRial=completeSchedule?disclosedPrincipalRial:null;
  const totalInterestRial=completeSchedule?disclosedInterestRial:null;
  const totalContractualDebtServiceRial=completeSchedule?disclosedPrincipalRial+disclosedInterestRial:null;
  const withinOneYear=bucketTotals.find(row=>row.bucket==='WITHIN_1_YEAR');
  if(scheduleStatus!=='NOT_PROVIDED'&&[
   disclosedPrincipalRial,disclosedInterestRial,...bucketTotals.map(row=>row.disclosedPrincipalRial??0),
   ...bucketTotals.map(row=>row.disclosedInterestRial??0)
  ].some(value=>!Number.isFinite(value)||Math.abs(value)>Number.MAX_SAFE_INTEGER))errors.push('MATURITY_SCHEDULE_TOTAL_OUT_OF_RANGE');
  // Principal and interest can each be in range while their combined service is not.
  if(scheduleStatus!=='NOT_PROVIDED'&&(
   disclosedPrincipalRial>Number.MAX_SAFE_INTEGER-disclosedInterestRial||
   bucketTotals.some(row=>(row.disclosedPrincipalRial??0)>Number.MAX_SAFE_INTEGER-(row.disclosedInterestRial??0))
  ))errors.push('MATURITY_SCHEDULE_TOTAL_OUT_OF_RANGE');
  const maturitySchedule={status:scheduleStatus||'NOT_PROVIDED',rows:normalizedRows,buckets:bucketTotals,
   totalPrincipalRial,totalInterestRial,totalContractualDebtServiceRial,
   disclosedPrincipalRial:scheduleStatus==='NOT_PROVIDED'?null:disclosedPrincipalRial,
   disclosedInterestRial:scheduleStatus==='NOT_PROVIDED'?null:disclosedInterestRial,
   disclosedNext12MonthPrincipalRial:withinOneYear?.disclosedPrincipalRial??null,
   disclosedNext12MonthInterestRial:withinOneYear?.disclosedInterestRial??null,
   disclosedNext12MonthContractualDebtServiceRial:withinOneYear?.disclosedPrincipalRial==null?null:withinOneYear.disclosedPrincipalRial+withinOneYear.disclosedInterestRial,
   next12MonthPrincipalRial:completeSchedule?withinOneYear.principalRial:null,
   next12MonthInterestRial:completeSchedule?withinOneYear.interestRial:null,
   next12MonthContractualDebtServiceRial:completeSchedule?withinOneYear.contractualDebtServiceRial:null,
   next12MonthPrincipalSharePct:totalPrincipalRial>0&&completeSchedule?withinOneYear.principalRial/totalPrincipalRial*100:null,
   note:'مبالغ سررسید، جریان‌های نقد قراردادی اعلام‌شده‌اند؛ ارزش دفتری، مبلغ تسویه زودهنگام یا برنامه قطعی پرداخت را اثبات نمی‌کنند.'};

  const ebitda=e?.ebitda;
  let ebitdaRial=null,financeCostsRial=null,ebitdaToFinanceCostsProxy=null;
  const missingInputs=[];
  if(!ebitda)missingInputs.push('EBITDA_WITH_MATCHED_PERIOD_AND_SOURCE');
  else{
   if(!safeAmount(ebitda.amount,ebitda.unit,{negative:true})||ebitda.unit!==data.unit||
    normalizedDate(ebitda.period_start)!==baseStart||normalizedDate(ebitda.period_end)!==baseEnd||!sourceValid(ebitda,['amount']))
    errors.push('INVALID_OR_UNMATCHED_EBITDA_EVIDENCE');
   else{
    const referenceKeys=sourceKeys(ebitda,['amount']);
    if(referenceKeys.some(referenceKey=>debtEvidenceSourceRefs.has(referenceKey))){
     errors.push('DUPLICATE_EBITDA_SOURCE_REFERENCE');
    }else{
     referenceKeys.forEach(referenceKey=>debtEvidenceSourceRefs.add(referenceKey));
    }
    ebitdaRial=rial(ebitda.amount,ebitda.unit);
    if(ebitdaRial===null)errors.push('EBITDA_AMOUNT_OUT_OF_RANGE');
   }
  }
  const financeField=base.fields.find(row=>row.name==='finance_costs');
  if(financeField){
   financeCostsRial=rial(financeField.amount,financeField.unit);
   if(financeCostsRial===null)errors.push('FINANCE_COSTS_AMOUNT_OUT_OF_RANGE');
  }
  else missingInputs.push('FINANCE_COSTS');
  if(ebitdaRial!==null&&financeCostsRial!==null){
   if(financeCostsRial>0)ebitdaToFinanceCostsProxy=ebitdaRial/financeCostsRial;
   else missingInputs.push('POSITIVE_FINANCE_COSTS');
  }
  const startOrdinal=core.marketOrdinal(data.period_start),endOrdinal=core.marketOrdinal(data.period_end);
  const periodDurationDays=startOrdinal!==null&&endOrdinal!==null&&endOrdinal>=startOrdinal?endOrdinal-startOrdinal+1:null;
  const fullYearPeriod=periodDurationDays===365||periodDurationDays===366;
  // Derive FCF from this exact validated report, never a caller-supplied ratio
  // packet that may belong to another issuer, statement basis or reporting period.
  const cashFlowQuality=core.calculateFinancialRatios?.(data,expectedSymbol)?.cashFlowQuality;
  const freeCashFlowRial=cashFlowQuality?.status==='READY_FOR_REVIEW'&&
   Number.isSafeInteger(cashFlowQuality.freeCashFlowRial)?cashFlowQuality.freeCashFlowRial:null;
  let freeCashFlowToNext12MonthDebtServiceProxy=null;
  if(scheduleStatus!=='COMPLETE')missingInputs.push('COMPLETE_CONTRACTUAL_MATURITY_SCHEDULE');
  if(!fullYearPeriod)missingInputs.push('MATCHED_FULL_YEAR_CASH_FLOW_PERIOD');
  if(freeCashFlowRial===null)missingInputs.push('FREE_CASH_FLOW_FROM_MATCHED_FINANCIAL_PERIOD');
  if(scheduleStatus==='COMPLETE'&&fullYearPeriod&&freeCashFlowRial!==null){
   const service=withinOneYear.contractualDebtServiceRial;
   if(service>0)freeCashFlowToNext12MonthDebtServiceProxy=freeCashFlowRial/service;
   else missingInputs.push('POSITIVE_NEXT_12_MONTH_CONTRACTUAL_DEBT_SERVICE');
  }

  function disclosure(name,items,kind){
   const record=e?.[name],status=record?.status;
   if(!DISCLOSURE_STATUSES.includes(status)){errors.push('INVALID_'+kind+'_DISCLOSURE_STATUS');return {status:'INVALID',items:[]};}
   if(!Array.isArray(items)||items.length>(kind==='CONTINGENCY'?100:100)){errors.push('INVALID_'+kind+'_DISCLOSURE_ROWS');return {status:'INVALID',items:[]};}
   if(status==='NOT_ASSESSED'&&items.length)errors.push('UNEXPECTED_'+kind+'_ROWS_FOR_NOT_ASSESSED_DISCLOSURE');
   if(status==='NONE_DISCLOSED'){
    if(items.length||!sourceValid(record,[])||normalizedDate(record.measurement_date)!==baseEnd){
     errors.push('NONE_DISCLOSED_'+kind+'_REQUIRES_DATED_SOURCE_REFERENCE');
    }else{
     const referenceKeys=sourceKeys(record,[]);
     if(referenceKeys.some(referenceKey=>debtEvidenceSourceRefs.has(referenceKey))){
      errors.push('DUPLICATE_NONE_DISCLOSED_'+kind+'_SOURCE_REFERENCE');
     }else{
      referenceKeys.forEach(referenceKey=>debtEvidenceSourceRefs.add(referenceKey));
     }
    }
   }
   if(status==='ITEMS_DISCLOSED'&&!items.length)errors.push('ITEMS_DISCLOSED_'+kind+'_REQUIRES_ROWS');
   return {status,items};
  }
  const contingencyDisclosure=disclosure('contingency_disclosure',e?.contingent_liabilities,'CONTINGENCY');
  const contingencyItems=[];
  const contingencyRows=Array.isArray(e?.contingent_liabilities)?e.contingent_liabilities:[];
  for(const row of contingencyRows.slice(0,100)){
   const roles=row?.provision_amount===undefined?['amount']:['amount','provision_amount'];
   if(!row||!CONTINGENCY_CATEGORIES.includes(row.category)||!AMOUNT_BASES.includes(row.amount_basis)||
    !EXPOSURE_STATUSES.includes(row.status)||!safeAmount(row.amount,row.unit)||row.unit!==data.unit||
    (row.provision_amount!==undefined&&!safeAmount(row.provision_amount,row.unit))||
    normalizedDate(row.measurement_date)!==baseEnd||!sourceValid(row,roles)){
    errors.push('INVALID_CONTINGENT_LIABILITY_ROW');continue;
   }
   const referenceKeys=sourceKeys(row,roles);
   if(referenceKeys.some(referenceKey=>debtEvidenceSourceRefs.has(referenceKey))){
    errors.push('DUPLICATE_CONTINGENT_LIABILITY_SOURCE_REFERENCE');continue;
   }
   referenceKeys.forEach(referenceKey=>debtEvidenceSourceRefs.add(referenceKey));
   const amountRial=rial(row.amount,row.unit),provisionRial=row.provision_amount===undefined?null:rial(row.provision_amount,row.unit);
   if(amountRial===null||(row.provision_amount!==undefined&&provisionRial===null)){
    errors.push('CONTINGENT_LIABILITY_AMOUNT_OUT_OF_RANGE');continue;
   }
   contingencyItems.push({category:row.category,amountBasis:row.amount_basis,status:row.status,
    amountRial,provisionRial,source:source(row,roles)});
  }
  const collateralDisclosure=disclosure('collateral_disclosure',e?.collateral,'COLLATERAL');
  const collateralItems=[];
  const collateralRows=Array.isArray(e?.collateral)?e.collateral:[];
  for(const row of collateralRows.slice(0,100)){
   const roles=['carrying_amount','secured_obligation_amount'];
   if(!row||!COLLATERAL_TYPES.includes(row.collateral_type)||!safeAmount(row.carrying_amount,row.unit)||
    !safeAmount(row.secured_obligation_amount,row.unit)||row.unit!==data.unit||
    normalizedDate(row.measurement_date)!==baseEnd||!sourceValid(row,roles)){
    errors.push('INVALID_COLLATERAL_ROW');continue;
   }
   const referenceKeys=sourceKeys(row,roles);
   if(referenceKeys.some(referenceKey=>debtEvidenceSourceRefs.has(referenceKey))){
    errors.push('DUPLICATE_COLLATERAL_SOURCE_REFERENCE');continue;
   }
   referenceKeys.forEach(referenceKey=>debtEvidenceSourceRefs.add(referenceKey));
   const carryingRial=rial(row.carrying_amount,row.unit),securedRial=rial(row.secured_obligation_amount,row.unit);
   if(carryingRial===null||securedRial===null){errors.push('COLLATERAL_AMOUNT_OUT_OF_RANGE');continue;}
   collateralItems.push({collateralType:row.collateral_type,carryingAmountRial:carryingRial,
    securedObligationRial:securedRial,coverageProxy:securedRial>0?carryingRial/securedRial:null,
    source:source(row,roles)});
  }
  if(contingencyDisclosure.status==='NOT_ASSESSED')missingInputs.push('CONTINGENT_LIABILITY_DISCLOSURE_REVIEW');
  if(collateralDisclosure.status==='NOT_ASSESSED')missingInputs.push('COLLATERAL_AND_PLEDGED_ASSET_DISCLOSURE_REVIEW');
  if(errors.length)return fail([...new Set(errors)]);
  const status=scheduleStatus==='COMPLETE'&&ebitdaRial!==null&&financeCostsRial!==null&&
   contingencyDisclosure.status!=='NOT_ASSESSED'&&collateralDisclosure.status!=='NOT_ASSESSED'
   ?'READY_FOR_REVIEW':'PARTIAL_EVIDENCE';
  return {status,errors:[],identity:{symbol,tracingNo:tracing,periodStart:baseStart,periodEnd:baseEnd,documentSha256:String(e.document_sha256).toLowerCase(),unit:data.unit},
   maturitySchedule,coverage:{ebitdaRial,financeCostsRial,ebitdaToFinanceCostsProxy,
    ebitdaSource:ebitda?source(ebitda,['amount']):null,
    freeCashFlowRial,periodDurationDays,fullYearPeriod,freeCashFlowToNext12MonthDebtServiceProxy,
    note:'EBITDA / هزینه‌های مالی یک نسبت پوشش تقریبی است، نه پوشش بهره خالص؛ هزینه مالی ممکن است شامل اقلامی غیر از بهره باشد. نسبت جریان نقد آزاد به خدمت بدهی نیز DSCR رسمی نیست و فقط برای دوره کامل ۳۶۵/۳۶۶ روزه و جدول سررسید کامل محاسبه می‌شود. اگر بهره پرداختی در جریان نقد عملیاتی طبقه‌بندی شده باشد، ممکن است در FCF منظور شده باشد؛ آزمون تنش برای جلوگیری از دوباره‌شماری، طبقه‌بندی بهره را جداگانه مطالبه می‌کند.'},
   contingencies:{status:contingencyDisclosure.status,items:contingencyItems},
   collateral:{status:collateralDisclosure.status,items:collateralItems},
   missingInputs:[...new Set(missingInputs)],note:NOTE};
 }
 return {analyzeDebtRisk,isValidSource:sourceValid,normalizeSource:source,BUCKETS,INSTRUMENTS,CONTINGENCY_CATEGORIES,AMOUNT_BASES,EXPOSURE_STATUSES,COLLATERAL_TYPES};
});
