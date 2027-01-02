'use strict';
/* v150.28: enforce Excel worksheet cell bounds for financial evidence coordinates. */
/* v150.24: add isolated exact review arithmetic while retaining the legacy Number precision gate. */
(function(root,factory){
 const validation=typeof module==='object'&&module.exports?require('./tests/codal-search-quality.cjs'):{
  normalizeSymbol:value=>String(value??'').replace(/[\s\u200c\u200e\u200f\ufeff]/g,'').replace(/ي/g,'ی').replace(/ك/g,'ک').toUpperCase(),
  toAsciiDigits:value=>String(value??'').replace(/[۰-۹]/g,ch=>String(ch.charCodeAt(0)-1776)).replace(/[٠-٩]/g,ch=>String(ch.charCodeAt(0)-1632)),
  validPublicationDate:value=>{
   const s=String(value??'').replace(/[۰-۹]/g,ch=>String(ch.charCodeAt(0)-1776)).replace(/[٠-٩]/g,ch=>String(ch.charCodeAt(0)-1632)).trim();
   const m=s.match(/^(13\d\d|14\d\d)[/\-](\d\d?)[/\-](\d\d?)(?:\s+(\d\d?):(\d\d)(?::(\d\d))?)?$/);
   if(!m||Number(m[2])<1||Number(m[2])>12||Number(m[3])<1||Number(m[3])>(Number(m[2])<=6?31:30)||
    (m[4]!==undefined&&(Number(m[4])>23||Number(m[5])>59||(m[6]!==undefined&&Number(m[6])>59))))return false;
   if(Number(m[2])===12&&Number(m[3])===30){
    try{const fmt=new Intl.DateTimeFormat('en-u-ca-persian-nu-latn',{year:'numeric',month:'numeric',day:'numeric',timeZone:'UTC'});
     for(let d=18;d<=22;d++){const p=Object.fromEntries(fmt.formatToParts(new Date(Date.UTC(Number(m[1])+622,2,d))).map(x=>[x.type,x.value]));
      if(p.year===String(Number(m[1]))&&p.month==='12'&&p.day==='30')return true;}
    }catch{}return false;
   }return true;
  }
 };
 const api=factory(validation);
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(root)root.SahambanFundamentalEvidenceV150=api;
})(typeof globalThis!=='undefined'?globalThis:null,function({normalizeSymbol,toAsciiDigits,validPublicationDate}){

const UNITS=new Set(['IRR','THOUSAND_IRR','MILLION_IRR']);
const MONEY_SCALE={IRR:1,THOUSAND_IRR:1000,MILLION_IRR:1000000};
// Convert a finite, bounded decimal amount in its reported unit to whole IRR.
// Parse the canonical decimal string directly; never multiply IEEE-754 values.
function exactRialFromReportedAmount(value,unit){
 const scale=MONEY_SCALE[unit];
 if(typeof value!=='number'||!Number.isFinite(value)||Math.abs(value)>Number.MAX_SAFE_INTEGER||
  !Number.isSafeInteger(scale))return null;
 const match=String(value).match(/^([+-]?)(\d+)(?:\.(\d+))?(?:e([+-]?\d+))?$/i);
 if(!match)return null;
 const exponent=Number(match[4]??0);
 if(!Number.isSafeInteger(exponent)||Math.abs(exponent)>400)return null;
 const digits=match[2]+(match[3]??'');
 let coefficient=BigInt(digits)*(match[1]==='-'?-1n:1n);
 const decimalPlaces=(match[3]??'').length-exponent;
 coefficient*=BigInt(scale);
 if(decimalPlaces>0){
  const denominator=10n**BigInt(decimalPlaces);
  if(coefficient%denominator!==0n)return null;
  return coefficient/denominator;
 }
 return coefficient*10n**BigInt(-decimalPlaces);
}
const SHARE_UNITS=new Set(['SHARES']);
const AUDITS=new Set(['AUDITED','LIMITED_REVIEW','UNAUDITED']);
const ASSURANCE_CONCLUSIONS=new Set(['UNKNOWN','UNMODIFIED','QUALIFIED','ADVERSE','DISCLAIMER','NOT_APPLICABLE']);
const BASES=new Set(['STANDALONE','CONSOLIDATED']);
const METRICS=new Set(['revenue','operating_profit','net_income','net_income_attributable_to_parent','total_assets','total_liabilities','current_assets','current_liabilities','current_borrowings','non_current_borrowings','current_lease_liabilities','non_current_lease_liabilities','inventories','beginning_inventories','prepaid_expenses','cash_and_cash_equivalents','capital_expenditures_ppe','beginning_total_assets','beginning_equity','beginning_equity_attributable_to_parent','equity','equity_attributable_to_parent','operating_cash_flow','shares_outstanding','weighted_average_shares','cash_dividend_approved_total','dividend_eligible_shares','gross_profit','investing_cash_flow','financing_cash_flow','net_change_in_cash','exchange_rate_effect_on_cash','cost_of_revenue','trade_receivables','beginning_trade_receivables','trade_payables','beginning_trade_payables','finance_costs','profit_before_tax','income_tax_expense']);
const CLOSING_BALANCE_METRICS=new Set(['total_assets','total_liabilities','current_assets','current_liabilities','current_borrowings','non_current_borrowings','current_lease_liabilities','non_current_lease_liabilities','inventories','prepaid_expenses','cash_and_cash_equivalents','equity','equity_attributable_to_parent','trade_receivables','trade_payables']);
const MEASUREMENT_DATE_METRICS=new Set([...CLOSING_BALANCE_METRICS,'beginning_total_assets','beginning_equity','beginning_equity_attributable_to_parent','beginning_trade_receivables','beginning_trade_payables','beginning_inventories']);
function safeReportUrl(raw){
 if(typeof raw!=='string'||raw.length>2048||!raw.trim()||raw.startsWith('//')||/[\s\\\u0000-\u001f\u007f]/.test(raw))return null;
 if(!raw.startsWith('/')&&!/^https:\/\//i.test(raw))return null;
 try{
  const u=new URL(raw,'https://www.codal.ir');
  if(u.protocol!=='https:'||!['codal.ir','www.codal.ir'].includes(u.hostname.toLowerCase())||u.username||u.password||u.port||!u.searchParams.size)return null;
  if(!/^\/Reports\//i.test(u.pathname)&&!/^\/DownloadFile\.aspx$/i.test(u.pathname))return null;
  return u.href;
 }catch{return null;}
}
function day(value){
 const s=toAsciiDigits(value).trim();
 if(!validPublicationDate(s))return null;
 const m=s.match(/^(1[34]\d\d)[/\-](\d\d?)[/\-](\d\d?)/);
 return m?[m[1],m[2].padStart(2,'0'),m[3].padStart(2,'0')].join('/'):null;
}

function validExcelCell(value){
 const match=String(value??'').trim().toUpperCase().match(/^([A-Z]{1,3})([1-9][0-9]{0,6})$/);
 if(!match)return false;
 let column=0;
 for(const character of match[1])column=column*26+character.charCodeAt(0)-64;
 const row=Number(match[2]);
 return Number.isSafeInteger(row)&&row<=1048576&&column<=16384;
}
function marketOrdinal(value){
 const s=toAsciiDigits(value).trim();
 const g=s.match(/^(\d{4})(\d{2})(\d{2})$/);
 if(g){
  const d=new Date(Date.UTC(Number(g[1]),Number(g[2])-1,Number(g[3])));
  if(d.getUTCFullYear()!==Number(g[1])||d.getUTCMonth()+1!==Number(g[2])||d.getUTCDate()!==Number(g[3]))return null;
  return Math.floor(d.getTime()/86400000);
 }
 const normalized=day(s);if(!normalized)return null;
 const [year,month,dayNum]=normalized.split('/').map(Number);
 try{
  const fmt=new Intl.DateTimeFormat('en-u-ca-persian-nu-latn',{year:'numeric',month:'numeric',day:'numeric',timeZone:'UTC'});
  let start=null;
  for(let d=19;d<=22;d++){
   const candidate=new Date(Date.UTC(year+621,2,d));
   const parts=Object.fromEntries(fmt.formatToParts(candidate).map(p=>[p.type,p.value]));
   if(parts.year===String(year)&&parts.month==='1'&&parts.day==='1'){start=candidate;break;}
  }
  if(!start)return null;
  const offset=(month<=6?(month-1)*31:month<=11?186+(month-7)*30:336)+dayNum-1;
  return Math.floor(start.getTime()/86400000)+offset;
 }catch{return null;}
}
function jalaliOrdinal(value){
 const normalized=day(value);if(!normalized)return null;
 const [year,month,dayNum]=normalized.split('/').map(Number);
 try{
  const formatter=new Intl.DateTimeFormat('en-u-ca-persian-nu-latn',{year:'numeric',month:'numeric',day:'numeric',timeZone:'UTC'});
  let newYearOrdinal=null;
  for(let d=17;d<=24;d++){
   const candidate=new Date(Date.UTC(year+621,2,d));
   const parts=Object.fromEntries(formatter.formatToParts(candidate).map(p=>[p.type,p.value]));
   if(Number(parts.year)===year&&Number(parts.month)===1&&Number(parts.day)===1){
    newYearOrdinal=Math.floor(candidate.getTime()/86400000);break;
   }
  }
  if(newYearOrdinal===null)return null;
  const monthOffset=month<=6?(month-1)*31:month<=11?186+(month-7)*30:336;
  return newYearOrdinal+monthOffset+dayNum-1;
 }catch{return null;}
}
function validateFinancialEvidence(data,expectedSymbol,exactIntegerReview=false){
 const errors=[];
 if(!data||typeof data!=='object'||Array.isArray(data))return {status:'INSUFFICIENT_EVIDENCE',errors:['MISSING_DOCUMENT'],fields:[]};
 if(!normalizeSymbol(expectedSymbol)||normalizeSymbol(data.symbol)!==normalizeSymbol(expectedSymbol))errors.push('SYMBOL_MISMATCH');
 const tracing=toAsciiDigits(data.tracing_no).trim();
 if(!/^\d{1,20}$/.test(tracing)||BigInt(tracing||'0')<=0n)errors.push('INVALID_TRACING');
 const url=safeReportUrl(data.report_url);
 if(!url)errors.push('INVALID_REPORT_URL');
 else {
  const reportSerial=new URL(url).searchParams.get('LetterSerial');
  const declaredLetterSerial=toAsciiDigits(data.letter_serial).trim();
  if(!reportSerial)errors.push('REPORT_LETTER_SERIAL_MISSING');
  if(declaredLetterSerial){
   if(!/^\d{1,20}$/.test(declaredLetterSerial)||BigInt(declaredLetterSerial)<=0n)errors.push('INVALID_LETTER_SERIAL');
   else if(toAsciiDigits(reportSerial).trim()!==declaredLetterSerial)errors.push('REPORT_LETTER_SERIAL_MISMATCH');
  }
 }
 const pub=day(data.publication_date),start=day(data.period_start),end=day(data.period_end);
 if(!pub||!end)errors.push('INVALID_DATES');
 if(data.period_start!==undefined&&data.period_start!==null&&String(data.period_start).trim()!==''&&!start)errors.push('INVALID_PERIOD_START');
 if(start&&end&&start>end)errors.push('PERIOD_START_AFTER_END');
 if(pub&&end&&end>pub)errors.push('PERIOD_AFTER_PUBLICATION');
 if(!UNITS.has(data.unit))errors.push('INVALID_UNIT');
 if(!AUDITS.has(data.audit_status))errors.push('INVALID_AUDIT_STATUS');
 if(!ASSURANCE_CONCLUSIONS.has(data.assurance_conclusion??'UNKNOWN'))errors.push('INVALID_ASSURANCE_CONCLUSION');
 if(!BASES.has(data.statement_basis))errors.push('INVALID_STATEMENT_BASIS');
 if(!/^[a-f0-9]{64}$/i.test(String(data.document_sha256??'')))errors.push('MISSING_OR_INVALID_SHA256');
 if(data.original_document_read!==true)errors.push('ORIGINAL_DOCUMENT_NOT_READ');
 if(!data.fields||typeof data.fields!=='object'||Array.isArray(data.fields)||!Object.keys(data.fields).length)errors.push('MISSING_FIELDS');
 if(data.fields&&typeof data.fields==='object'&&!Array.isArray(data.fields)&&Object.keys(data.fields).length>40)errors.push('TOO_MANY_FINANCIAL_FIELDS');
 const fields=[],usedXlsxValueCells=new Set();
 for(const [name,row] of Object.entries(data.fields||{})){
  if(!METRICS.has(name)){errors.push('UNSUPPORTED_METRIC');continue;}
  const pageSource=Number.isInteger(row?.source_page)&&row.source_page>=1&&row.source_page<=99999;
  const sheetIndex=row?.source_sheet_index,sheetName=String(row?.source_sheet_name??'').trim(),
   labelCell=String(row?.source_label_cell??'').trim().toUpperCase(),
   valueCell=String(row?.source_value_cell??'').trim().toUpperCase(),
   hasSheet=sheetIndex!==undefined||row?.source_sheet_name!==undefined||
    row?.source_label_cell!==undefined||row?.source_value_cell!==undefined,
   sheetSource=Number.isInteger(sheetIndex)&&sheetIndex>=1&&sheetIndex<=20&&
    sheetName.length>0&&sheetName.length<=80&&!/[\u0000-\u001f\u007f]/.test(sheetName)&&
    validExcelCell(labelCell)&&
    validExcelCell(valueCell)&&labelCell!==valueCell&&Number(labelCell.match(/[0-9]+$/)[0])===Number(valueCell.match(/[0-9]+$/)[0]),
   locationSource=pageSource?!hasSheet:sheetSource&&
    (row?.source_page===undefined||row?.source_page===null||String(row.source_page).trim()==='');
  if(!row||typeof row.amount!=='number'||!Number.isFinite(row.amount)||
     typeof row.source_row!=='string'||!row.source_row.trim()||row.source_row.length>240||
     !locationSource){
   errors.push('UNTRACEABLE_FIELD');continue;
  }
  const fieldUnit=row.unit??(name==='shares_outstanding'?'SHARES':data.unit);
  const isShareMetric=name==='shares_outstanding'||name==='weighted_average_shares'||name==='dividend_eligible_shares';
  if(isShareMetric?!SHARE_UNITS.has(fieldUnit):fieldUnit!==data.unit){
   errors.push('INVALID_FIELD_UNIT');continue;
  }
  // Exact preview keeps share counts integral and bounded. Money may be decimal in
  // its reported unit only when its canonical decimal value resolves to whole IRR.
  if(exactIntegerReview){
   if(Math.abs(row.amount)>Number.MAX_SAFE_INTEGER){
    errors.push('EXACT_REVIEW_REQUIRES_SAFE_REPORTED_INTEGER');continue;
   }
   if(isShareMetric&&!Number.isSafeInteger(row.amount)){
    errors.push('EXACT_REVIEW_REQUIRES_SAFE_REPORTED_INTEGER');continue;
   }
   if(!isShareMetric&&exactRialFromReportedAmount(row.amount,fieldUnit)===null){
    errors.push('EXACT_REVIEW_REQUIRES_EXACT_RIAL_AMOUNT');continue;
   }
  }
  // Counts must be exact; reported weighted averages may be fractional, but not outside safe magnitude.
  if(isShareMetric&&(Math.abs(row.amount)>Number.MAX_SAFE_INTEGER||
    (name!=='weighted_average_shares'&&!Number.isSafeInteger(row.amount)))){
   errors.push('UNSAFE_REPORTED_SHARE_AMOUNT');continue;
  }
  if(!exactIntegerReview&&!isShareMetric&&!Number.isSafeInteger(row.amount*MONEY_SCALE[fieldUnit])){
   errors.push('UNSAFE_NORMALIZED_FINANCIAL_AMOUNT');continue;
  }
   if(['total_assets','total_liabilities','current_assets','current_liabilities','current_borrowings','non_current_borrowings','current_lease_liabilities','non_current_lease_liabilities','beginning_total_assets','trade_receivables','beginning_trade_receivables','trade_payables','beginning_trade_payables'].includes(name)&&row.amount<0){
    errors.push('NEGATIVE_BALANCE_SHEET_TOTAL');continue;
   }
   if(['inventories','beginning_inventories','prepaid_expenses','cash_and_cash_equivalents','capital_expenditures_ppe','cost_of_revenue','finance_costs'].includes(name)&&row.amount<0){
    errors.push('NEGATIVE_FINANCIAL_AMOUNT');continue;
   }
   if(name==='beginning_total_assets'||name==='beginning_trade_receivables'||name==='beginning_trade_payables'||name==='beginning_inventories'){
    const periodStart=day(data.period_start),measurementDate=day(row.measurement_date);
    if(name==='beginning_total_assets'&&row.amount<=0)errors.push('INVALID_BEGINNING_TOTAL_ASSETS');
    if(name!=='beginning_total_assets'&&row.amount<0)errors.push('NEGATIVE_OPENING_WORKING_CAPITAL_BALANCE');
    if(name==='beginning_total_assets'){
     if(!periodStart)errors.push('BEGINNING_ASSETS_REQUIRES_VALID_PERIOD_START');
     if(!measurementDate||measurementDate!==periodStart)errors.push('BEGINNING_ASSETS_DATE_MISMATCH');
    }else{
     if(!periodStart)errors.push('OPENING_BALANCE_REQUIRES_VALID_PERIOD_START');
     if(!measurementDate||measurementDate!==periodStart)errors.push('OPENING_BALANCE_DATE_MISMATCH');
    }
   }
   if(name==='beginning_equity'||name==='beginning_equity_attributable_to_parent'){
    const periodStart=day(data.period_start),measurementDate=day(row.measurement_date);
    if(!periodStart)errors.push('BEGINNING_EQUITY_REQUIRES_VALID_PERIOD_START');
    if(!measurementDate||measurementDate!==periodStart)errors.push('BEGINNING_EQUITY_DATE_MISMATCH');
   }
   if(CLOSING_BALANCE_METRICS.has(name)){
    const periodEnd=day(data.period_end),measurementDate=day(row.measurement_date);
    const debtMetric=['current_borrowings','non_current_borrowings','current_lease_liabilities','non_current_lease_liabilities'].includes(name);
    const workingCapitalMetric=['trade_receivables','trade_payables'].includes(name);
    if(!periodEnd)errors.push(debtMetric?'CLOSING_DEBT_BALANCE_REQUIRES_VALID_PERIOD_END':name==='inventories'?'CLOSING_INVENTORIES_REQUIRES_VALID_PERIOD_END':workingCapitalMetric?'CLOSING_WORKING_CAPITAL_REQUIRES_VALID_PERIOD_END':'CLOSING_BALANCE_REQUIRES_VALID_PERIOD_END');
    if(!measurementDate||measurementDate!==periodEnd)errors.push(debtMetric?'CLOSING_DEBT_BALANCE_DATE_MISMATCH':name==='inventories'?'CLOSING_INVENTORIES_DATE_MISMATCH':workingCapitalMetric?'CLOSING_WORKING_CAPITAL_DATE_MISMATCH':'CLOSING_BALANCE_DATE_MISMATCH');
    if(workingCapitalMetric&&row.amount<0)errors.push('NEGATIVE_CLOSING_WORKING_CAPITAL_BALANCE');
   }
   if(name==='capital_expenditures_ppe'&&(row.sign_convention!=='OUTFLOW_POSITIVE'||typeof row.reported_amount!=='number'||!Number.isFinite(row.reported_amount)||Math.abs(row.reported_amount)!==row.amount)){
    errors.push('INVALID_CAPEX_SIGN_NORMALIZATION');continue;
   }
   if(name==='cost_of_revenue'&&(row.sign_convention!=='EXPENSE_POSITIVE'||typeof row.reported_amount!=='number'||!Number.isFinite(row.reported_amount)||Math.abs(row.reported_amount)!==row.amount)){
    errors.push('INVALID_COST_OF_REVENUE_SIGN_NORMALIZATION');continue;
   }
   if(name==='finance_costs'&&(row.sign_convention!=='EXPENSE_POSITIVE'||typeof row.reported_amount!=='number'||!Number.isFinite(row.reported_amount)||Math.abs(row.reported_amount)!==row.amount)){
    errors.push('INVALID_FINANCE_COST_SIGN_NORMALIZATION');continue;
   }
   if(name==='income_tax_expense'){
    const sourceConvention=row.reported_sign_convention;
    const expected=sourceConvention==='EXPENSE_NEGATIVE_BENEFIT_POSITIVE'?-row.reported_amount:
     sourceConvention==='EXPENSE_POSITIVE_BENEFIT_NEGATIVE'?row.reported_amount:null;
    if(row.sign_convention!=='EXPENSE_POSITIVE_BENEFIT_NEGATIVE'||typeof row.reported_amount!=='number'||
      !Number.isFinite(row.reported_amount)||!Number.isFinite(expected)||expected!==row.amount){
     errors.push('INVALID_TAX_EFFECT_SIGN_NORMALIZATION');continue;
    }
   }
  if(name==='cash_dividend_approved_total'&&row.amount<0){
   errors.push('NEGATIVE_FINANCIAL_AMOUNT');continue;
  }
  if((name==='shares_outstanding'||name==='weighted_average_shares'||name==='dividend_eligible_shares')&&row.amount<=0){
   errors.push(name==='shares_outstanding'?'INVALID_SHARES_OUTSTANDING':'INVALID_WEIGHTED_AVERAGE_SHARES');continue;
  }
  if(!pageSource){
   const sourceCellKey=sheetIndex+':'+valueCell;
   if(usedXlsxValueCells.has(sourceCellKey)){
    errors.push('DUPLICATE_XLSX_VALUE_CELL_REFERENCE');continue;
   }
   usedXlsxValueCells.add(sourceCellKey);
  }
  fields.push({name,amount:row.amount,unit:fieldUnit,source_row:row.source_row,...(pageSource?{source_page:row.source_page}:{source_sheet_index:sheetIndex,source_sheet_name:sheetName,source_label_cell:labelCell,source_value_cell:valueCell}),...(['capital_expenditures_ppe','cost_of_revenue','finance_costs'].includes(name)?{reported_amount:row.reported_amount,sign_convention:row.sign_convention}:{}),
   ...(name==='income_tax_expense'?{reported_amount:row.reported_amount,sign_convention:row.sign_convention,reported_sign_convention:row.reported_sign_convention}:{}),...(MEASUREMENT_DATE_METRICS.has(name)?{measurement_date:day(row.measurement_date)}:{})});
 }
 const byName=Object.fromEntries(fields.map(x=>[x.name,exactIntegerReview?
  (x.unit==='SHARES'?BigInt(x.amount):exactRialFromReportedAmount(x.amount,x.unit)):x.amount]));
 const absInteger=n=>n<0n?-n:n;
 function reconcile(difference,reference,formula){
  if(exactIntegerReview){
   // Three independently rounded line items: cap the balance-sheet/gross-profit
   // reconciliation at two reported units. A relative tolerance can hide material errors
   // for large issuers.
   const scaledTolerance=2000n*BigInt(MONEY_SCALE[data.unit]);
   return {status:absInteger(difference)*1000n<=scaledTolerance?'PASS_WITH_ROUNDING_TOLERANCE':'MISMATCH',
    differenceRial:difference.toString(),toleranceRial:{numerator:scaledTolerance.toString(),denominator:'1000'},formula};
  }
  const tolerance=2; // Two reported units; never scale tolerance with issuer size.
  return {status:Math.abs(difference)<=tolerance?'PASS_WITH_ROUNDING_TOLERANCE':'MISMATCH',difference,tolerance,formula};
 }
 let accountingCheck=null;
 if(['total_assets','total_liabilities','equity'].every(k=>Object.hasOwn(byName,k))){
  const assets=byName.total_assets,liabilities=byName.total_liabilities,equity=byName.equity;
  const difference=assets-(liabilities+equity);
  accountingCheck=reconcile(difference,assets,'total_assets = total_liabilities + equity');
  if(accountingCheck.status==='MISMATCH')errors.push('BALANCE_SHEET_EQUATION_MISMATCH');
 }
  let incomeStatementCheck=null;
  if(['revenue','cost_of_revenue','gross_profit'].every(k=>Object.hasOwn(byName,k))){
   const revenue=byName.revenue,costOfRevenue=byName.cost_of_revenue,grossProfit=byName.gross_profit;
   const difference=grossProfit-(revenue-costOfRevenue);
   incomeStatementCheck=reconcile(difference,revenue,'gross_profit = revenue - cost_of_revenue');
   if(incomeStatementCheck.status==='MISMATCH')errors.push('GROSS_PROFIT_RECONCILIATION_MISMATCH');
  }
   if(Object.hasOwn(byName,'current_assets')){
   if(Object.hasOwn(byName,'total_assets')&&byName.current_assets>byName.total_assets)errors.push('CURRENT_ASSETS_EXCEED_TOTAL_ASSETS');
   if(Object.hasOwn(byName,'inventories')&&byName.inventories>byName.current_assets)errors.push('INVENTORIES_EXCEED_CURRENT_ASSETS');
   if(Object.hasOwn(byName,'prepaid_expenses')&&byName.prepaid_expenses>byName.current_assets)errors.push('PREPAID_EXPENSES_EXCEED_CURRENT_ASSETS');
   if(Object.hasOwn(byName,'inventories')&&Object.hasOwn(byName,'prepaid_expenses')&&byName.inventories+byName.prepaid_expenses>byName.current_assets)errors.push('INVENTORY_AND_PREPAID_EXCEED_CURRENT_ASSETS');
   if(Object.hasOwn(byName,'cash_and_cash_equivalents')&&byName.cash_and_cash_equivalents>byName.current_assets)errors.push('CASH_EXCEEDS_CURRENT_ASSETS');
   if(['inventories','prepaid_expenses','cash_and_cash_equivalents'].every(k=>Object.hasOwn(byName,k))&&
    byName.inventories+byName.prepaid_expenses+byName.cash_and_cash_equivalents>byName.current_assets)
    errors.push('DISCLOSED_CURRENT_ASSET_COMPONENTS_EXCEED_CURRENT_ASSETS');
  }
  if(Object.hasOwn(byName,'current_liabilities')&&Object.hasOwn(byName,'total_liabilities')&&byName.current_liabilities>byName.total_liabilities)
   errors.push('CURRENT_LIABILITIES_EXCEED_TOTAL_LIABILITIES');
  const currentDebtComponents=['current_borrowings','current_lease_liabilities'].filter(k=>Object.hasOwn(byName,k));
  if(currentDebtComponents.length&&Object.hasOwn(byName,'current_liabilities')&&
   currentDebtComponents.reduce((sum,k)=>sum+byName[k],exactIntegerReview?0n:0)>byName.current_liabilities)
   errors.push('CURRENT_DEBT_COMPONENTS_EXCEED_CURRENT_LIABILITIES');
  const nonCurrentDebtComponents=['non_current_borrowings','non_current_lease_liabilities'].filter(k=>Object.hasOwn(byName,k));
  if(nonCurrentDebtComponents.length&&Object.hasOwn(byName,'total_liabilities')&&Object.hasOwn(byName,'current_liabilities')&&
   nonCurrentDebtComponents.reduce((sum,k)=>sum+byName[k],exactIntegerReview?0n:0)>byName.total_liabilities-byName.current_liabilities)
   errors.push('NON_CURRENT_DEBT_COMPONENTS_EXCEED_NON_CURRENT_LIABILITIES');
return {status:errors.length?'INSUFFICIENT_EVIDENCE':'READY_FOR_REVIEW',
   errors,fields:errors.length?[]:fields,accountingCheck,incomeStatementCheck,assuranceConclusion:data.assurance_conclusion??'UNKNOWN',
   note:'READY_FOR_REVIEW does not authenticate the published report or authorize trading signals. Balance-sheet checks are arithmetic consistency checks only.'};
}
function checkFinancialEvidence(data,expectedSymbol){return validateFinancialEvidence(data,expectedSymbol);}
function sourceReference(field){
 const reference={row:field.source_row};
 if(field.source_page!==undefined&&field.source_page!==null)reference.page=field.source_page;
 else Object.assign(reference,{sheetIndex:field.source_sheet_index,sheetName:field.source_sheet_name,
  labelCell:field.source_label_cell,valueCell:field.source_value_cell});
 if(field.measurement_date!==undefined)reference.measurementDate=field.measurement_date;
 return reference;
}

/* Isolated review-only preview. Monetary inputs are parsed from their canonical
 * decimal representation and must resolve exactly to whole IRR; share counts
 * remain safe integers. BigInt is internal, and JSON output uses decimal strings
 * and reduced rational fractions. Never feed these results to Number-based
 * legacy calculations, valuation, debt stress, trading, or portfolio paths. */
function calculateExactFinancialSummary(data,expectedSymbol){
 const limitations=['USER_SUPPLIED_SOURCE_NOT_INDEPENDENTLY_VERIFIED','SAFE_REPORTED_SHARE_COUNTS_ONLY',
  'MONEY_INPUTS_MUST_RESOLVE_TO_WHOLE_RIAL','REPORTED_WEIGHTED_AVERAGE_SHARES_ONLY','PARTIAL_METRIC_COVERAGE',
  'NOT_USED_BY_LEGACY_NUMBER_CALCULATION_PATH','NO_VALUATION_OR_DEBT_STRESS'];
 const restrictions={originVerified:false,figuresVerified:false,entryEligible:false,tradingSignalsEnabled:false,limitations};
 const checked=validateFinancialEvidence(data,expectedSymbol,true);
 if(checked.status!=='READY_FOR_REVIEW')return {status:'INSUFFICIENT_EVIDENCE',errors:checked.errors,...restrictions};
 const money=new Map(),shares=new Map();
 for(const field of checked.fields){
  if(field.unit==='SHARES')shares.set(field.name,BigInt(field.amount));
  else money.set(field.name,exactRialFromReportedAmount(field.amount,field.unit));
 }
 const get=key=>money.get(key)??null;
 const sum=(...values)=>values.some(x=>x===null)?null:values.reduce((a,b)=>a+b,0n);
 const subtract=(a,b)=>a===null||b===null?null:a-b;
 const fraction=(n,d)=>{
  if(n===null||d===null||d<=0n)return null;
  let a=n<0n?-n:n,b=d;while(b!==0n){const rest=a%b;a=b;b=rest;}
  return {numerator:(n/a).toString(),denominator:(d/a).toString()};
 };
 const percent=(n,d)=>fraction(n===null?null:n*100n,d);
 const fcf=subtract(get('operating_cash_flow'),get('capital_expenditures_ppe'));
 const grossDebt=sum(get('current_borrowings'),get('non_current_borrowings'),get('current_lease_liabilities'),get('non_current_lease_liabilities'));
 const incomeMetric=data.statement_basis==='CONSOLIDATED'?'net_income_attributable_to_parent':'net_income';
 const openingEquityMetric=data.statement_basis==='CONSOLIDATED'?'beginning_equity_attributable_to_parent':'beginning_equity';
 const equityMetric=data.statement_basis==='CONSOLIDATED'?'equity_attributable_to_parent':'equity';
 const totalIncome=get('net_income'),attributableIncome=get(incomeMetric);
 const averageAssetsSum=sum(get('beginning_total_assets'),get('total_assets'));
 const averageEquitySum=sum(get(openingEquityMetric),get(equityMetric));
 const double=n=>n===null?null:n*2n;
 const stringify=n=>n===null?null:n.toString();
 return {status:'EXACT_FINANCIAL_SUMMARY_READY_FOR_REVIEW',errors:[],symbol:normalizeSymbol(expectedSymbol),
  statementBasis:data.statement_basis,periodEnd:data.period_end,periodStart:data.period_start??null,
  moneyRial:Object.fromEntries([...money].map(([key,value])=>[key,value.toString()])),
  shares:Object.fromEntries([...shares].map(([key,value])=>[key,value.toString()])),
  ratios:{
   currentRatio:fraction(get('current_assets'),get('current_liabilities')),
   quickRatio:fraction(subtract(subtract(get('current_assets'),get('inventories')),get('prepaid_expenses')),get('current_liabilities')),
   cashRatio:fraction(get('cash_and_cash_equivalents'),get('current_liabilities')),
   liabilitiesToAssetsPct:percent(get('total_liabilities'),get('total_assets')),
   liabilitiesToEquity:fraction(get('total_liabilities'),get('equity')),
   netMarginPct:percent(totalIncome,get('revenue')),
   operatingMarginPct:percent(get('operating_profit'),get('revenue')),
   roaPct:percent(double(totalIncome),averageAssetsSum),
   roePct:percent(double(attributableIncome),averageEquitySum),
   operatingCashFlowToNetIncome:fraction(get('operating_cash_flow'),totalIncome),
   freeCashFlowMarginPct:percent(fcf,get('revenue')),
   grossDebtToAssetsPct:percent(grossDebt,get('total_assets'))
  },
  eps:{incomeMetric,shareBasis:'REPORTED_WEIGHTED_AVERAGE_SHARES',valueRialPerShare:fraction(attributableIncome,shares.get('weighted_average_shares')??null)},
  freeCashFlowRial:stringify(fcf),grossDebtIncludingLeaseRial:stringify(grossDebt),
  netDebtCashOffsetProxyRial:stringify(subtract(grossDebt,get('cash_and_cash_equivalents'))),
  accountingCheck:checked.accountingCheck,incomeStatementCheck:checked.incomeStatementCheck,
  sources:checked.fields.map(x=>({metric:x.name,...sourceReference(x)})),...restrictions};
}
function calculateEPS(data,expectedSymbol,adjustedShareBasis){
 const checked=checkFinancialEvidence(data,expectedSymbol);
 if(checked.status!=='READY_FOR_REVIEW')return {status:'INSUFFICIENT_EVIDENCE',errors:checked.errors,eps:null};
 const byName=Object.fromEntries(checked.fields.map(x=>[x.name,x]));
 const incomeMetric=data.statement_basis==='STANDALONE'?'net_income':
  data.statement_basis==='CONSOLIDATED'?'net_income_attributable_to_parent':null;
 const income=incomeMetric?byName[incomeMetric]:null;
 let shares=byName.weighted_average_shares,shareBasisType='REPORTED_WEIGHTED_AVERAGE_SHARES';
 if(adjustedShareBasis!==undefined){
  const source=adjustedShareBasis?.source;
  const financialPeriodStart=day(data.period_start),financialPeriodEnd=day(data.period_end);
  const basisPeriodStart=day(adjustedShareBasis?.periodStart),basisPeriodEnd=day(adjustedShareBasis?.periodEnd);
  const validBasis=adjustedShareBasis?.status==='CAPITAL_ADJUSTED_WA_SHARES_READY_FOR_REVIEW'&&
   normalizeSymbol(adjustedShareBasis.symbol)===normalizeSymbol(expectedSymbol)&&
   financialPeriodStart!==null&&financialPeriodEnd!==null&&financialPeriodStart<=financialPeriodEnd&&
   basisPeriodStart!==null&&basisPeriodEnd!==null&&basisPeriodStart===financialPeriodStart&&basisPeriodEnd===financialPeriodEnd&&
   adjustedShareBasis.unit==='SHARES'&&
   Number.isFinite(adjustedShareBasis.weightedAverageShares)&&adjustedShareBasis.weightedAverageShares>0&&
   adjustedShareBasis.weightedAverageShares<=Number.MAX_SAFE_INTEGER&&
   source&&typeof source.row==='string'&&source.row.trim()&&Number.isInteger(source.page)&&source.page>0;
  if(!validBasis)return {status:'INSUFFICIENT_EVIDENCE',errors:['INVALID_OR_MISMATCHED_CAPITAL_ADJUSTED_SHARE_BASIS'],eps:null};
  shares={amount:adjustedShareBasis.weightedAverageShares,unit:'SHARES',
   source_row:'Restated weighted-average shares: '+source.row,source_page:source.page};
  shareBasisType=Array.isArray(adjustedShareBasis.actions)?'CAPITAL_ACTION_SEQUENCE_RESTATED_WEIGHTED_AVERAGE_SHARES':'CAPITAL_ACTION_RESTATED_WEIGHTED_AVERAGE_SHARES';
 }
 if(!income||!shares){
  const requiredIncome=incomeMetric==='net_income'?'EPS_REQUIRES_NET_INCOME_AND_WEIGHTED_AVERAGE_SHARES':
   incomeMetric==='net_income_attributable_to_parent'?'EPS_REQUIRES_PARENT_ATTRIBUTABLE_NET_INCOME_AND_WEIGHTED_AVERAGE_SHARES':
   'EPS_REQUIRES_VALID_STATEMENT_BASIS';
  return {status:'INSUFFICIENT_EVIDENCE',errors:[requiredIncome],eps:null};
 }
 if(shares.unit!=='SHARES'||!Number.isFinite(shares.amount)||shares.amount<=0)
  return {status:'INSUFFICIENT_EVIDENCE',errors:['INVALID_WEIGHTED_AVERAGE_SHARES'],eps:null};
 const scale={IRR:1,THOUSAND_IRR:1000,MILLION_IRR:1000000}[income.unit];
 if(!scale||income.unit!==data.unit)return {status:'INSUFFICIENT_EVIDENCE',errors:['EPS_UNIT_MISMATCH'],eps:null};
 const numerator=income.amount*scale;
 if(!Number.isFinite(numerator))return {status:'INSUFFICIENT_EVIDENCE',errors:['EPS_NUMERATOR_OUT_OF_RANGE'],eps:null};
 const eps=numerator/shares.amount;
 if(!Number.isFinite(eps))return {status:'INSUFFICIENT_EVIDENCE',errors:['EPS_RESULT_OUT_OF_RANGE'],eps:null};
 return {status:'EPS_READY_FOR_REVIEW',eps:{valueRialPerShare:eps,currency:'IRR',periodEnd:data.period_end,
  statementBasis:data.statement_basis,incomeMetric,netIncomeSource:sourceReference(income),
  weightedAverageSharesSource:sourceReference(shares),
  shareBasisType,
  capitalAdjustmentPeriodEnd:adjustedShareBasis?.periodEnd??null,
  capitalAdjustmentCount:Array.isArray(adjustedShareBasis?.actions)?adjustedShareBasis.actions.length:(adjustedShareBasis?1:0),
  capitalAdjustmentSources:Array.isArray(adjustedShareBasis?.sources)?adjustedShareBasis.sources:null,
  formula:incomeMetric+'_in_IRR / weighted_average_shares'},
  note:'EPS is an arithmetic derivation from user-supplied, traceable rows; it is not independently verified against CODAL and is not a trading signal.'};
}

function calculateDPS(data,expectedSymbol){
 const checked=checkFinancialEvidence(data,expectedSymbol);
 if(checked.status!=='READY_FOR_REVIEW')return {status:'INSUFFICIENT_EVIDENCE',errors:checked.errors,dps:null};
 const errors=[];
 if(data.dividend_status!=='APPROVED_BY_AGM')errors.push('DIVIDEND_NOT_APPROVED_BY_AGM');
 const recordDate=day(data.dividend_record_date);
 if(!recordDate)errors.push('INVALID_DIVIDEND_RECORD_DATE');
 const sourceOk=(row,page)=>typeof row==='string'&&row.trim().length>0&&row.length<=240&&Number.isInteger(page)&&page>0&&page<=99999;
 if(!sourceOk(data.dividend_approval_source_row,data.dividend_approval_source_page)||
    !sourceOk(data.dividend_record_date_source_row,data.dividend_record_date_source_page))
  errors.push('UNTRACEABLE_DIVIDEND_APPROVAL_OR_RECORD_DATE');
 const byName=Object.fromEntries(checked.fields.map(x=>[x.name,x]));
 const total=byName.cash_dividend_approved_total,shares=byName.dividend_eligible_shares;
 if(!total||!shares)errors.push('DPS_REQUIRES_APPROVED_CASH_DIVIDEND_TOTAL_AND_RECORD_DATE_ELIGIBLE_SHARES');
 if(errors.length)return {status:'INSUFFICIENT_EVIDENCE',errors,dps:null};
 const scale={IRR:1,THOUSAND_IRR:1000,MILLION_IRR:1000000}[total.unit];
 if(!scale||total.unit!==data.unit||shares.unit!=='SHARES')
  return {status:'INSUFFICIENT_EVIDENCE',errors:['DPS_UNIT_MISMATCH'],dps:null};
 const totalRial=total.amount*scale;
 if(!Number.isFinite(totalRial))return {status:'INSUFFICIENT_EVIDENCE',errors:['DPS_NUMERATOR_OUT_OF_RANGE'],dps:null};
 const dps=totalRial/shares.amount;
 if(!Number.isFinite(dps))return {status:'INSUFFICIENT_EVIDENCE',errors:['DPS_RESULT_OUT_OF_RANGE'],dps:null};
 return {status:'DPS_READY_FOR_REVIEW',dps:{valueRialPerShare:dps,currency:'IRR',recordDate:data.dividend_record_date,
  dividendStatus:data.dividend_status,
  approvalSource:{row:data.dividend_approval_source_row,page:data.dividend_approval_source_page},
  recordDateSource:{row:data.dividend_record_date_source_row,page:data.dividend_record_date_source_page},
  totalDividendSource:sourceReference(total),
  eligibleSharesSource:sourceReference(shares),
  formula:'AGM_approved_cash_dividend_total_in_IRR / shares_entitled_on_record_date'},
  note:'DPS is a gross arithmetic derivation from AGM-approved total cash dividends and record-date eligible shares. It is not independently verified against CODAL, does not include investor-specific tax or withholding, and is not a trading signal.'};
}

function calculateFinancialRatios(data,expectedSymbol,{marketPriceEvidence,asOfDate,maxMarketAgeDays=7,adjustedShareBasis,valuationShareBasis}={}){
 const checked=checkFinancialEvidence(data,expectedSymbol);
 if(checked.status!=='READY_FOR_REVIEW')return {status:'INSUFFICIENT_EVIDENCE',errors:checked.errors,ratios:null,flags:[]};
 const fields=Object.fromEntries(checked.fields.map(x=>[x.name,x]));
 const scale={IRR:1,THOUSAND_IRR:1000,MILLION_IRR:1000000}[data.unit];
 const amount=name=>fields[name]?fields[name].amount*scale:null;
 const revenue=amount('revenue'),operatingProfit=amount('operating_profit'),grossProfit=amount('gross_profit');
 const financeCosts=amount('finance_costs'),incomeTaxExpense=amount('income_tax_expense'),profitBeforeTax=amount('profit_before_tax');
 const netIncome=amount('net_income');
 const parentIncome=amount('net_income_attributable_to_parent');
 // Group-wide ratios must pair total net income with group-wide revenue/assets.
 const earningsNetIncome=netIncome;
 const assets=amount('total_assets'),liabilities=amount('total_liabilities'),equity=amount('equity');
 const parentEquity=amount('equity_attributable_to_parent');
 const bookEquity=data.statement_basis==='STANDALONE'?equity:data.statement_basis==='CONSOLIDATED'?parentEquity:null;
 const operatingCashFlow=amount('operating_cash_flow'),investingCashFlow=amount('investing_cash_flow'),
  financingCashFlow=amount('financing_cash_flow'),exchangeRateEffect=amount('exchange_rate_effect_on_cash'),
  netChangeInCash=amount('net_change_in_cash'),capexPpe=amount('capital_expenditures_ppe');
 const beginningAssets=amount('beginning_total_assets'),beginningEquity=amount('beginning_equity'),
  beginningParentEquity=amount('beginning_equity_attributable_to_parent');
 const costOfRevenue=amount('cost_of_revenue'),tradeReceivables=amount('trade_receivables'),
  beginningTradeReceivables=amount('beginning_trade_receivables'),tradePayables=amount('trade_payables'),
  beginningTradePayables=amount('beginning_trade_payables');
 const currentAssets=amount('current_assets'),currentLiabilities=amount('current_liabilities');
 const currentBorrowings=amount('current_borrowings'),nonCurrentBorrowings=amount('non_current_borrowings');
 const currentLeaseLiabilities=amount('current_lease_liabilities'),nonCurrentLeaseLiabilities=amount('non_current_lease_liabilities');
 const inventories=amount('inventories'),beginningInventories=amount('beginning_inventories'),prepaids=amount('prepaid_expenses'),cash=amount('cash_and_cash_equivalents');
 const shares=fields.shares_outstanding?.amount??null;
 const ratios={},flags=[];
 const ratio=(n,d)=>Number.isFinite(n)&&Number.isFinite(d)&&d!==0&&Number.isFinite(n/d)?n/d:null;
 const pct=(n,d)=>{const x=ratio(n,d);return x===null?null:x*100;};
 const safeIntegerSum=(...values)=>{
  if(values.some(value=>!Number.isSafeInteger(value)))return null;
  let sum=0;
  for(const value of values){sum+=value;if(!Number.isSafeInteger(sum))return null;}
  return sum;
 };
 const safeIntegerDifference=(left,right)=>{
  if(!Number.isSafeInteger(left)||!Number.isSafeInteger(right))return null;
  const difference=left-right;
  return Number.isSafeInteger(difference)?difference:null;
 };
 const safeAverage=(left,right)=>{
  if(!Number.isSafeInteger(left)||!Number.isSafeInteger(right))return null;
  const exactSum=BigInt(left)+BigInt(right);
  const whole=exactSum/2n,remainder=exactSum%2n;
  const wholeNumber=Number(whole);
  if(!Number.isSafeInteger(wholeNumber))return null;
  if(remainder===0n)return wholeNumber;
  if(Math.abs(wholeNumber)>=2**52)return null;
  const average=wholeNumber+Number(remainder)/2;
  return Number.isFinite(average)?average:null;
 };
 const workingCapitalMissingInputs=[];
 if(revenue===null)workingCapitalMissingInputs.push('revenue');
 if(tradeReceivables===null)workingCapitalMissingInputs.push('trade_receivables');
 if(beginningTradeReceivables===null)workingCapitalMissingInputs.push('beginning_trade_receivables');
 if(tradePayables===null)workingCapitalMissingInputs.push('trade_payables');
 if(beginningTradePayables===null)workingCapitalMissingInputs.push('beginning_trade_payables');
 if(costOfRevenue===null)workingCapitalMissingInputs.push('cost_of_revenue');
 if(inventories===null)workingCapitalMissingInputs.push('inventories');
 if(beginningInventories===null)workingCapitalMissingInputs.push('beginning_inventories');
 const periodStartOrdinal=jalaliOrdinal(data.period_start),periodEndOrdinal=jalaliOrdinal(data.period_end);
 const periodDurationDays=periodStartOrdinal!==null&&periodEndOrdinal!==null&&periodEndOrdinal>=periodStartOrdinal
  ?periodEndOrdinal-periodStartOrdinal+1:null;
 if(periodDurationDays===null)workingCapitalMissingInputs.push('VALID_PERIOD_START_AND_END');
 const averageTradeReceivables=tradeReceivables!==null&&beginningTradeReceivables!==null?safeAverage(tradeReceivables,beginningTradeReceivables):null;
 const averageTradePayables=tradePayables!==null&&beginningTradePayables!==null?safeAverage(tradePayables,beginningTradePayables):null;
 const inventoryOpeningDate=fields.beginning_inventories?.measurement_date??null;
 const inventoryClosingDate=fields.inventories?.measurement_date??null;
 const inventoryBalancesDated=inventoryOpeningDate===day(data.period_start)&&inventoryClosingDate===day(data.period_end);
 if(inventories!==null&&beginningInventories!==null&&!inventoryBalancesDated)workingCapitalMissingInputs.push('inventories_measurement_date');
 const averageInventories=inventories!==null&&beginningInventories!==null&&inventoryBalancesDated?safeAverage(inventories,beginningInventories):null;
 if(tradeReceivables!==null&&beginningTradeReceivables!==null&&averageTradeReceivables===null)workingCapitalMissingInputs.push('SAFE_AVERAGE_TRADE_RECEIVABLES');
 if(tradePayables!==null&&beginningTradePayables!==null&&averageTradePayables===null)workingCapitalMissingInputs.push('SAFE_AVERAGE_TRADE_PAYABLES');
 if(inventories!==null&&beginningInventories!==null&&inventoryBalancesDated&&averageInventories===null)workingCapitalMissingInputs.push('SAFE_AVERAGE_INVENTORIES');
 let daysSalesOutstandingRevenueProxy=null,daysInventoryOutstandingCostOfRevenueProxy=null,daysPayablesOutstandingCostOfRevenueProxy=null;
 if(averageTradeReceivables!==null&&revenue!==null&&periodDurationDays!==null){
  if(averageTradeReceivables>0&&revenue>0){
   daysSalesOutstandingRevenueProxy=averageTradeReceivables/revenue*periodDurationDays;
   if(Number.isFinite(daysSalesOutstandingRevenueProxy))ratios.daysSalesOutstandingRevenueProxy=daysSalesOutstandingRevenueProxy;
   else daysSalesOutstandingRevenueProxy=null;
  }else flags.push('DAYS_SALES_OUTSTANDING_NON_POSITIVE_BALANCE_OR_REVENUE');
 }
 if(averageInventories!==null&&costOfRevenue!==null&&periodDurationDays!==null){
  if(averageInventories>0&&costOfRevenue>0){
   daysInventoryOutstandingCostOfRevenueProxy=averageInventories/costOfRevenue*periodDurationDays;
   if(Number.isFinite(daysInventoryOutstandingCostOfRevenueProxy))ratios.daysInventoryOutstandingCostOfRevenueProxy=daysInventoryOutstandingCostOfRevenueProxy;
   else daysInventoryOutstandingCostOfRevenueProxy=null;
  }else flags.push('DAYS_INVENTORY_OUTSTANDING_NON_POSITIVE_BALANCE_OR_COST_OF_REVENUE');
 }
 if(averageTradePayables!==null&&costOfRevenue!==null&&periodDurationDays!==null){
  if(averageTradePayables>0&&costOfRevenue>0){
   daysPayablesOutstandingCostOfRevenueProxy=averageTradePayables/costOfRevenue*periodDurationDays;
   if(Number.isFinite(daysPayablesOutstandingCostOfRevenueProxy))ratios.daysPayablesOutstandingCostOfRevenueProxy=daysPayablesOutstandingCostOfRevenueProxy;
   else daysPayablesOutstandingCostOfRevenueProxy=null;
  }else flags.push('DAYS_PAYABLES_OUTSTANDING_NON_POSITIVE_BALANCE_OR_COST_OF_REVENUE');
 }
 const workingCapitalReady=[daysSalesOutstandingRevenueProxy,daysInventoryOutstandingCostOfRevenueProxy,daysPayablesOutstandingCostOfRevenueProxy].filter(Number.isFinite).length;
 const cashConversionCycleProxyDays=workingCapitalReady===3?daysSalesOutstandingRevenueProxy+daysInventoryOutstandingCostOfRevenueProxy-daysPayablesOutstandingCostOfRevenueProxy:null;
 if(cashConversionCycleProxyDays!==null&&Number.isFinite(cashConversionCycleProxyDays))ratios.cashConversionCycleProxyDays=cashConversionCycleProxyDays;
 const workingCapital={status:workingCapitalReady===3?'READY_FOR_REVIEW':workingCapitalReady>0?'PARTIAL_EVIDENCE':'INSUFFICIENT_EVIDENCE',
  periodDurationDays,averageTradeReceivablesRial:averageTradeReceivables,averageInventoriesRial:averageInventories,averageTradePayablesRial:averageTradePayables,
  daysSalesOutstandingRevenueProxy,daysInventoryOutstandingCostOfRevenueProxy,daysPayablesOutstandingCostOfRevenueProxy,
  cashConversionCycleProxyDays,missingInputs:workingCapitalMissingInputs,
  note:'DSO uses revenue as a proxy for credit sales; DIO uses cost of revenue as a proxy for inventory consumption; DPO uses cost of revenue as a proxy for credit purchases. The cash-conversion-cycle proxy is DSO + DIO − DPO. Cost of revenue is not the same as credit purchases, and seasonality, inventory write-downs, non-trade balances, cash sales, production mix and payment terms can materially distort all proxies. DIO requires an explicitly dated opening and closing inventory balance. These are descriptive estimates, not contractual collection/payment days or a cash forecast.'};
 if(revenue!==null&&revenue>0){
  if(operatingProfit!==null)ratios.operatingMarginPct=pct(operatingProfit,revenue);
  if(costOfRevenue!==null)ratios.costOfRevenuePct=pct(costOfRevenue,revenue);
  if(grossProfit!==null)ratios.grossMarginPct=pct(grossProfit,revenue);
  if(netIncome!==null)ratios.netMarginPct=pct(netIncome,revenue);
  else if(parentIncome!==null)flags.push('NET_MARGIN_REQUIRES_TOTAL_NET_INCOME');
  if(shares)ratios.salesPerShareRial=ratio(revenue,shares);
 }else if(revenue!==null)flags.push('NON_POSITIVE_REVENUE');
 if(grossProfit!==null&&(revenue===null||revenue<=0))flags.push('GROSS_MARGIN_REQUIRES_POSITIVE_REVENUE');
 if(costOfRevenue!==null&&(revenue===null||revenue<=0))flags.push('COST_OF_REVENUE_RATIO_REQUIRES_POSITIVE_REVENUE');
 if(operatingProfit!==null&&financeCosts!==null){
  if(financeCosts>0)ratios.operatingProfitToFinanceCosts=ratio(operatingProfit,financeCosts);
  else flags.push('FINANCE_COST_COVERAGE_REQUIRES_POSITIVE_FINANCE_COSTS');
 }else if(operatingProfit!==null||financeCosts!==null)flags.push('FINANCE_COST_COVERAGE_REQUIRES_OPERATING_PROFIT_AND_FINANCE_COSTS');
 if(incomeTaxExpense!==null&&profitBeforeTax!==null){
  if(profitBeforeTax>0){
   ratios.effectiveTaxRatePct=pct(incomeTaxExpense,profitBeforeTax);
   if(incomeTaxExpense<0)flags.push('INCOME_TAX_BENEFIT_REPORTED');
  }else flags.push('EFFECTIVE_TAX_RATE_REQUIRES_POSITIVE_PRE_TAX_PROFIT');
 }else if(incomeTaxExpense!==null||profitBeforeTax!==null)flags.push('EFFECTIVE_TAX_RATE_REQUIRES_TAX_AND_PRE_TAX_PROFIT');
 if(data.statement_basis==='STANDALONE'){
  if(netIncome!==null&&beginningEquity!==null&&equity!==null){
   const averageEquity=safeAverage(beginningEquity,equity);
   if(averageEquity!==null&&averageEquity>0)ratios.roePct=pct(netIncome,averageEquity);
   else flags.push(averageEquity===null?'ROE_AVERAGE_EQUITY_OUT_OF_SAFE_RANGE':'ROE_REQUIRES_POSITIVE_AVERAGE_EQUITY');
  }else if(netIncome!==null||parentIncome!==null||beginningEquity!==null||equity!==null)
   flags.push('ROE_REQUIRES_NET_INCOME_AND_BEGINNING_AND_ENDING_EQUITY');
 }else if(data.statement_basis==='CONSOLIDATED'){
  if(parentIncome!==null&&beginningParentEquity!==null&&parentEquity!==null){
   const averageParentEquity=safeAverage(beginningParentEquity,parentEquity);
   if(averageParentEquity!==null&&averageParentEquity>0)ratios.roePct=pct(parentIncome,averageParentEquity);
   else flags.push(averageParentEquity===null?'ROE_AVERAGE_PARENT_EQUITY_OUT_OF_SAFE_RANGE':'ROE_REQUIRES_POSITIVE_AVERAGE_PARENT_EQUITY');
  }else if(parentIncome!==null||beginningParentEquity!==null||parentEquity!==null)
   flags.push('ROE_REQUIRES_PARENT_INCOME_AND_BEGINNING_AND_ENDING_PARENT_EQUITY');
 }else flags.push('ROE_REQUIRES_KNOWN_STATEMENT_BASIS');
 if(netIncome!==null&&beginningAssets!==null&&assets!==null){
  const averageAssets=safeAverage(beginningAssets,assets);
  if(averageAssets!==null&&averageAssets>0)ratios.roaPct=pct(netIncome,averageAssets);
  else flags.push(averageAssets===null?'ROA_AVERAGE_TOTAL_ASSETS_OUT_OF_SAFE_RANGE':'ROA_REQUIRES_POSITIVE_AVERAGE_ASSETS');
 }else if(netIncome!==null||parentIncome!==null||beginningAssets!==null||assets!==null)
  flags.push('ROA_REQUIRES_TOTAL_NET_INCOME_AND_BEGINNING_AND_ENDING_ASSETS');
 const dupontMissingInputs=[];
 const dupontProfitMetric=data.statement_basis==='STANDALONE'?'net_income':
  data.statement_basis==='CONSOLIDATED'?'net_income_attributable_to_parent':null;
 const dupontEquityMetric=data.statement_basis==='STANDALONE'?'equity':
  data.statement_basis==='CONSOLIDATED'?'equity_attributable_to_parent':null;
 const dupontOpeningEquityMetric=data.statement_basis==='STANDALONE'?'beginning_equity':
  data.statement_basis==='CONSOLIDATED'?'beginning_equity_attributable_to_parent':null;
 const dupontProfit=dupontProfitMetric?amount(dupontProfitMetric):null;
 const dupontEndingEquity=dupontEquityMetric?amount(dupontEquityMetric):null;
 const dupontBeginningEquity=dupontOpeningEquityMetric?amount(dupontOpeningEquityMetric):null;
 if(!dupontProfitMetric)dupontMissingInputs.push('KNOWN_STANDALONE_OR_CONSOLIDATED_STATEMENT_BASIS');
 else if(dupontProfit===null)dupontMissingInputs.push(dupontProfitMetric);
 if(revenue===null)dupontMissingInputs.push('revenue');
 else if(revenue<=0)dupontMissingInputs.push('POSITIVE_REVENUE');
 if(beginningAssets===null)dupontMissingInputs.push('beginning_total_assets');
 if(assets===null)dupontMissingInputs.push('total_assets');
 if(dupontBeginningEquity===null&&dupontOpeningEquityMetric)dupontMissingInputs.push(dupontOpeningEquityMetric);
 if(dupontEndingEquity===null&&dupontEquityMetric)dupontMissingInputs.push(dupontEquityMetric);
 const dupontAverageAssets=beginningAssets!==null&&assets!==null?safeAverage(beginningAssets,assets):null;
 const dupontAverageEquity=dupontBeginningEquity!==null&&dupontEndingEquity!==null?
  safeAverage(dupontBeginningEquity,dupontEndingEquity):null;
 if(beginningAssets!==null&&assets!==null&&dupontAverageAssets===null)dupontMissingInputs.push('SAFE_AVERAGE_TOTAL_ASSETS');
 if(dupontBeginningEquity!==null&&dupontEndingEquity!==null&&dupontAverageEquity===null)dupontMissingInputs.push('SAFE_AVERAGE_EQUITY');
 if(dupontAverageAssets!==null&&dupontAverageAssets<=0)dupontMissingInputs.push('POSITIVE_AVERAGE_TOTAL_ASSETS');
 if(dupontAverageEquity!==null&&dupontAverageEquity<=0)dupontMissingInputs.push('POSITIVE_AVERAGE_EQUITY');
 const dupontProfitMarginPct=dupontProfit!==null&&revenue!==null&&revenue>0?
  pct(dupontProfit,revenue):null;
 const dupontAssetTurnover=dupontAverageAssets!==null&&dupontAverageAssets>0&&revenue!==null&&revenue>0?
  ratio(revenue,dupontAverageAssets):null;
 const dupontEquityMultiplier=dupontAverageAssets!==null&&dupontAverageAssets>0&&
  dupontAverageEquity!==null&&dupontAverageEquity>0?ratio(dupontAverageAssets,dupontAverageEquity):null;
 const dupontComponents=[dupontProfitMarginPct,dupontAssetTurnover,dupontEquityMultiplier];
 const dupontComponentCount=dupontComponents.filter(Number.isFinite).length;
 const dupontRoePct=dupontComponentCount===3?
  dupontProfitMarginPct*dupontAssetTurnover*dupontEquityMultiplier:null;
 const directRoePct=ratios.roePct??null;
 const reconciliationDifferencePctPoints=dupontRoePct!==null&&directRoePct!==null?
  dupontRoePct-directRoePct:null;
 const reconciliationTolerancePctPoints=directRoePct!==null?
  Math.max(1e-10,Math.abs(directRoePct)*1e-10):null;
 const dupontReconciles=reconciliationDifferencePctPoints!==null&&
  Math.abs(reconciliationDifferencePctPoints)<=reconciliationTolerancePctPoints;
 const dupontStatus=dupontComponentCount===3?
  (dupontReconciles?'READY_FOR_REVIEW':'RECONCILIATION_MISMATCH'):
  dupontComponentCount>0?'PARTIAL_EVIDENCE':'INSUFFICIENT_EVIDENCE';
 if(dupontStatus==='RECONCILIATION_MISMATCH')flags.push('DUPONT_ROE_RECONCILIATION_MISMATCH');
 const dupontAnalysis={status:dupontStatus,statementBasis:data.statement_basis,
  profitNumeratorMetric:dupontProfitMetric,equityDenominatorMetric:dupontEquityMetric,
  profitMarginPct:dupontProfitMarginPct,assetTurnover:dupontAssetTurnover,
  equityMultiplier:dupontEquityMultiplier,roePct:dupontRoePct,directRoePct,
  reconciliationDifferencePctPoints,reconciliationTolerancePctPoints,
  averageTotalAssetsRial:dupontAverageAssets,averageEquityRial:dupontAverageEquity,
  profitNumeratorRial:dupontProfit,revenueRial:revenue,
  periodStart:data.period_start??null,periodEnd:data.period_end,annualized:false,
  missingInputs:dupontMissingInputs,
  note:data.statement_basis==='CONSOLIDATED'?
   'Attributable DuPont decomposition: parent-attributable net income / consolidated revenue × consolidated revenue / average consolidated total assets × average consolidated total assets / average parent-attributable equity. The parent-attributable equity multiplier is deliberately used so the product reconciles to parent-attributable ROE; it is not the conventional total-equity leverage multiplier.':
   'Standalone DuPont decomposition: net income / revenue × revenue / average total assets × average total assets / average total equity. All period returns are unannualized; missing or non-positive denominators withhold the affected component.'};
 if(liabilities!==null&&assets!==null&&assets>0)ratios.liabilitiesToAssetsPct=pct(liabilities,assets);
 if(liabilities!==null&&equity!==null){
  if(equity>0)ratios.liabilitiesToEquity=ratio(liabilities,equity);
  else flags.push('LEVERAGE_RATIO_UNAVAILABLE_NON_POSITIVE_EQUITY');
 }
 if(currentAssets!==null&&currentLiabilities!==null){
  if(currentLiabilities>0)ratios.currentRatio=ratio(currentAssets,currentLiabilities);
  else flags.push('LIQUIDITY_RATIOS_UNAVAILABLE_NON_POSITIVE_CURRENT_LIABILITIES');
 }else flags.push('CURRENT_RATIO_REQUIRES_CURRENT_ASSETS_AND_LIABILITIES');
 if(currentAssets!==null&&inventories!==null&&prepaids!==null&&currentLiabilities!==null){
  if(currentLiabilities>0)ratios.quickRatio=ratio(currentAssets-inventories-prepaids,currentLiabilities);
  else if(!flags.includes('LIQUIDITY_RATIOS_UNAVAILABLE_NON_POSITIVE_CURRENT_LIABILITIES'))flags.push('LIQUIDITY_RATIOS_UNAVAILABLE_NON_POSITIVE_CURRENT_LIABILITIES');
 }else flags.push('QUICK_RATIO_REQUIRES_CURRENT_ASSETS_INVENTORIES_PREPAIDS_AND_LIABILITIES');
 if(cash!==null&&currentLiabilities!==null){
  if(currentLiabilities>0)ratios.cashRatio=ratio(cash,currentLiabilities);
  else if(!flags.includes('LIQUIDITY_RATIOS_UNAVAILABLE_NON_POSITIVE_CURRENT_LIABILITIES'))flags.push('LIQUIDITY_RATIOS_UNAVAILABLE_NON_POSITIVE_CURRENT_LIABILITIES');
 }else flags.push('CASH_RATIO_REQUIRES_CASH_AND_CURRENT_LIABILITIES');
 if(operatingCashFlow!==null&&earningsNetIncome!==null){
  if(earningsNetIncome>0){
   ratios.operatingCashFlowToNetIncome=ratio(operatingCashFlow,earningsNetIncome);
   if(ratios.operatingCashFlowToNetIncome<0)flags.push('NEGATIVE_OPERATING_CASH_FLOW_WITH_POSITIVE_EARNINGS');
   else if(ratios.operatingCashFlowToNetIncome<0.8)flags.push('LOW_OPERATING_CASH_FLOW_CONVERSION');
  }else flags.push('CASH_CONVERSION_NOT_INTERPRETABLE_WITH_NON_POSITIVE_EARNINGS');
 }
 const cashFlowMissingInputs=[];
 if(operatingCashFlow===null)cashFlowMissingInputs.push('operating_cash_flow');
 if(capexPpe===null)cashFlowMissingInputs.push('capital_expenditures_ppe');
 let cashFlowQuality={status:'INSUFFICIENT_EVIDENCE',freeCashFlowRial:null,operatingCashFlowRial:operatingCashFlow,
  capitalExpendituresPpeRial:capexPpe,missingInputs:cashFlowMissingInputs,
  formula:'operating_cash_flow - capital_expenditures_ppe',
  note:'Narrow free-cash-flow definition: operating cash flow less disclosed purchases of tangible property, plant and equipment. It excludes intangible-asset purchases, acquisitions, lease principal and financial investments.'};
 if(!cashFlowMissingInputs.length){
  const freeCashFlow=safeIntegerDifference(operatingCashFlow,capexPpe);
  if(freeCashFlow!==null){
   cashFlowQuality={...cashFlowQuality,status:'READY_FOR_REVIEW',freeCashFlowRial:freeCashFlow};
   if(revenue!==null&&revenue>0)ratios.freeCashFlowMarginPct=pct(freeCashFlow,revenue);
   else flags.push('FREE_CASH_FLOW_MARGIN_REQUIRES_POSITIVE_REVENUE');
   if(freeCashFlow<0)flags.push('NEGATIVE_FREE_CASH_FLOW_AFTER_PPE_CAPEX');
  }else flags.push('FREE_CASH_FLOW_OUT_OF_RANGE');
 }
 const cashFlowReconciliationMissingInputs=[];
 if(operatingCashFlow===null)cashFlowReconciliationMissingInputs.push('operating_cash_flow');
 if(investingCashFlow===null)cashFlowReconciliationMissingInputs.push('investing_cash_flow');
 if(financingCashFlow===null)cashFlowReconciliationMissingInputs.push('financing_cash_flow');
 if(exchangeRateEffect===null)cashFlowReconciliationMissingInputs.push('exchange_rate_effect_on_cash');
 if(netChangeInCash===null)cashFlowReconciliationMissingInputs.push('net_change_in_cash');
 let cashFlowReconciliation={status:'INSUFFICIENT_EVIDENCE',reportedNetChangeRial:netChangeInCash,
  calculatedNetChangeRial:null,differenceRial:null,toleranceRial:null,missingInputs:cashFlowReconciliationMissingInputs,
  formula:'operating_cash_flow + investing_cash_flow + financing_cash_flow + exchange_rate_effect_on_cash = net_change_in_cash',
  note:'Descriptive arithmetic cross-check only. All four components and the reported net change must be independently traceable; signs are preserved exactly as reported.'};
 if(!cashFlowReconciliationMissingInputs.length){
  const calculated=safeIntegerSum(operatingCashFlow,investingCashFlow,financingCashFlow,exchangeRateEffect);
  const difference=calculated===null?null:safeIntegerDifference(netChangeInCash,calculated);
  // Four signed components plus the reported total can contribute at most 2.5
  // reported units of rounding; allow three units, not a relative percentage.
  const tolerance=calculated===null?null:3*scale;
  if(calculated!==null&&difference!==null&&Number.isFinite(tolerance)){
   const status=Math.abs(difference)<=tolerance?'PASS_WITH_ROUNDING_TOLERANCE':'MISMATCH';
   cashFlowReconciliation={...cashFlowReconciliation,status,calculatedNetChangeRial:calculated,
    differenceRial:difference,toleranceRial:tolerance};
   if(status==='MISMATCH')flags.push('CASH_FLOW_RECONCILIATION_MISMATCH');
  }else flags.push('CASH_FLOW_RECONCILIATION_OUT_OF_RANGE');
 }
 const accrualMissingInputs=[];
 if(earningsNetIncome===null)accrualMissingInputs.push('net_income');
 if(operatingCashFlow===null)accrualMissingInputs.push('operating_cash_flow');
 if(beginningAssets===null)accrualMissingInputs.push('beginning_total_assets');
 if(assets===null)accrualMissingInputs.push('total_assets');
 const averageAssets=beginningAssets!==null&&assets!==null?safeAverage(beginningAssets,assets):null;
 if(beginningAssets!==null&&assets!==null&&averageAssets===null)accrualMissingInputs.push('SAFE_AVERAGE_TOTAL_ASSETS');
 let accrualQuality={status:'INSUFFICIENT_EVIDENCE',accrualsRial:null,averageAssetsRial:averageAssets,
  accrualsToAverageAssetsPct:null,missingInputs:accrualMissingInputs,interpretation:'NOT_AVAILABLE',
  formula:'(net_income - operating_cash_flow) / average(beginning_total_assets, ending_total_assets) × 100',
  note:'Descriptive accrual-intensity proxy only. Positive values mean reported net income exceeds operating cash flow; this alone does not establish earnings manipulation or poor quality.'};
 if(!accrualMissingInputs.length&&averageAssets!==null&&averageAssets>0){
  const accruals=safeIntegerDifference(earningsNetIncome,operatingCashFlow),accrualPct=accruals===null?null:pct(accruals,averageAssets);
  if(accruals!==null&&accrualPct!==null){
   ratios.accrualsToAverageAssetsPct=accrualPct;
   accrualQuality={...accrualQuality,status:'READY_FOR_REVIEW',accrualsRial:accruals,
    accrualsToAverageAssetsPct:accrualPct,
    interpretation:accruals>0?'NET_INCOME_EXCEEDS_OPERATING_CASH_FLOW':accruals<0?'OPERATING_CASH_FLOW_EXCEEDS_NET_INCOME':'NET_INCOME_ALIGNS_WITH_OPERATING_CASH_FLOW'};
  }else flags.push('ACCRUAL_QUALITY_OUT_OF_RANGE');
 }else if(averageAssets!==null&&averageAssets<=0)flags.push('ACCRUAL_QUALITY_REQUIRES_POSITIVE_AVERAGE_ASSETS');
 const cashConversionStatus=earningsNetIncome!==null&&earningsNetIncome>0&&operatingCashFlow!==null?'READY_FOR_REVIEW':'INSUFFICIENT_EVIDENCE';
 const freeCashFlowConversionMissing=[];
 if(earningsNetIncome===null||earningsNetIncome<=0)freeCashFlowConversionMissing.push('POSITIVE_NET_INCOME');
 if(cashFlowQuality.status!=='READY_FOR_REVIEW')freeCashFlowConversionMissing.push('free_cash_flow');
 let freeCashFlowToNetIncomePct=null;
 if(!freeCashFlowConversionMissing.length){
  freeCashFlowToNetIncomePct=pct(cashFlowQuality.freeCashFlowRial,earningsNetIncome);
  if(freeCashFlowToNetIncomePct!==null)ratios.freeCashFlowToNetIncomePct=freeCashFlowToNetIncomePct;
 }
 const earningsComponents=[accrualQuality.status==='READY_FOR_REVIEW',cashConversionStatus==='READY_FOR_REVIEW',freeCashFlowToNetIncomePct!==null];
 const earningsQuality={status:earningsComponents.every(Boolean)?'READY_FOR_REVIEW':earningsComponents.some(Boolean)?'PARTIAL_EVIDENCE':'INSUFFICIENT_EVIDENCE',
  accrualQuality,cashConversion:{status:cashConversionStatus,ratio:ratios.operatingCashFlowToNetIncome??null,
   note:'Operating cash flow / net income; shown only when net income is positive.'},
  freeCashFlowConversion:{status:freeCashFlowToNetIncomePct===null?'INSUFFICIENT_EVIDENCE':'READY_FOR_REVIEW',
   freeCashFlowToNetIncomePct,missingInputs:freeCashFlowConversionMissing,
   note:'Free cash flow / net income; shown only when both FCF evidence and positive net income are available.'},
  note:'Descriptive, non-scoring indicators. Accrual intensity is not an earnings-manipulation finding; interpret across comparable periods and industry context.'};
 if(operatingProfit!==null&&operatingProfit<0)flags.push('NEGATIVE_OPERATING_PROFIT');
 if(netIncome!==null&&netIncome<0)flags.push('NEGATIVE_NET_INCOME');
 if(ratios.liabilitiesToEquity!==undefined&&ratios.liabilitiesToEquity>2)flags.push('HIGH_LIABILITIES_TO_EQUITY_REVIEW');
 let valuation={status:'NOT_PROVIDED',pe:null,pb:null,ps:null,marketDate:null};
 if(marketPriceEvidence!==undefined){
  const price=marketPriceEvidence;
  const sourceOk=price&&price.status==='VERIFIED_MARKET_CLOSE'&&
   normalizeSymbol(price.symbol)===normalizeSymbol(expectedSymbol)&&
   Number.isFinite(price.closeRialPerShare)&&price.closeRialPerShare>0&&
   marketOrdinal(price.marketDate)!==null&&typeof price.source==='string'&&price.source.trim().length>0;
  const age=asOfDate?(()=>{const a=marketOrdinal(price.marketDate),b=marketOrdinal(asOfDate);return a!==null&&b!==null&&a<=b?b-a:null;})():null;
  if(!sourceOk||!asOfDate||marketOrdinal(asOfDate)===null||age===null||age>maxMarketAgeDays){
   valuation={status:'INSUFFICIENT_MARKET_PRICE_EVIDENCE',pe:null,pb:null,ps:null,marketDate:price?.marketDate??null};
   flags.push('VALUATION_MULTIPLES_WITHHELD_STALE_OR_UNVERIFIED_PRICE');
  }else{
   const eps=calculateEPS(data,expectedSymbol,adjustedShareBasis);
   // P/B and P/S require an explicitly dated market-date share basis; EPS uses its own denominator.
   const basis=valuationShareBasis;
   // A dated share count and the market quote must independently declare the same price basis.
   // Never infer the quote basis from the share-count input.
   const sharePriceBasisMatches=['RAW','ADJUSTED'].includes(price.priceBasis)&&basis?.priceBasis===price.priceBasis;
   const validShareBasis=basis&&typeof basis==='object'&&!Array.isArray(basis)&&
    normalizeSymbol(basis.symbol)===normalizeSymbol(expectedSymbol)&&
    Number.isSafeInteger(basis.sharesOutstanding)&&basis.sharesOutstanding>0&&basis.unit==='SHARES'&&
    sharePriceBasisMatches&&marketOrdinal(basis.asOfDate)!==null&&marketOrdinal(basis.asOfDate)===marketOrdinal(price.marketDate)&&
    typeof basis.sourceRow==='string'&&basis.sourceRow.trim().length>0&&basis.sourceRow.length<=240&&
    Number.isInteger(basis.sourcePage)&&basis.sourcePage>0&&basis.sourcePage<=99999;
   // P/E and P/S are 12-month flow multiples. Do not silently treat an interim
   // period's EPS or sales as annual/TTM results; a calendar-year equivalent
   // needs 365/366 covered days and must end no later than the market quote.
   const startOrdinal=marketOrdinal(data.period_start),endOrdinal=marketOrdinal(data.period_end),quoteOrdinal=marketOrdinal(price.marketDate);
   const coverageDays=startOrdinal!==null&&endOrdinal!==null&&endOrdinal>=startOrdinal?endOrdinal-startOrdinal+1:null;
   const isFullYearCoverage=(coverageDays===365||coverageDays===366)&&quoteOrdinal>=endOrdinal;
   if(!isFullYearCoverage)flags.push('PE_PS_REQUIRE_COMPLETE_TWELVE_MONTH_EARNINGS_AND_REVENUE');
   const datedShares=validShareBasis?basis.sharesOutstanding:null;
   const bookValuePerShare=bookEquity!==null&&datedShares?bookEquity/datedShares:null;
   const salesPerShare=revenue!==null&&datedShares?revenue/datedShares:null;
   if(!validShareBasis)flags.push('PB_PS_REQUIRE_DATED_MARKET_SHARE_BASIS');
   if(basis&&!sharePriceBasisMatches)flags.push('PB_PS_REQUIRE_MATCHING_PRICE_AND_SHARE_BASES');
   valuation={status:'VALUATION_MULTIPLES_READY_FOR_REVIEW',
    pe:isFullYearCoverage&&eps.status==='EPS_READY_FOR_REVIEW'&&eps.eps.valueRialPerShare>0?price.closeRialPerShare/eps.eps.valueRialPerShare:null,
    pb:bookValuePerShare!==null&&bookValuePerShare>0?price.closeRialPerShare/bookValuePerShare:null,
    ps:isFullYearCoverage&&salesPerShare!==null&&salesPerShare>0?price.closeRialPerShare/salesPerShare:null,
    marketPriceRialPerShare:price.closeRialPerShare,marketDate:price.marketDate,source:price.source,
    priceBasis:price.priceBasis??null,priceBasisProvenance:price.priceBasisProvenance??'USER_SUPPLIED_UNVERIFIED',
    financialFlowCoverageDays:coverageDays,financialFlowPeriodStart:data.period_start??null,financialFlowPeriodEnd:data.period_end,
    valuationSharesAsOfDate:validShareBasis?basis.asOfDate:null,valuationSharesSource:validShareBasis?{row:basis.sourceRow,page:basis.sourcePage}:null,
    note:'P/E, P/B and P/S are arithmetic multiples, not intrinsic value estimates or buy/sell thresholds.'};
   if(valuation.pe===null)flags.push('PE_UNAVAILABLE_NON_POSITIVE_OR_UNSUPPORTED_EPS');
   if(valuation.pb===null)flags.push('PB_UNAVAILABLE_NON_POSITIVE_BOOK_VALUE');
   if(valuation.ps===null)flags.push('PS_UNAVAILABLE_NON_POSITIVE_SALES_PER_SHARE');
  }
 }
 const debtInputs={current_borrowings:currentBorrowings,non_current_borrowings:nonCurrentBorrowings,
  current_lease_liabilities:currentLeaseLiabilities,non_current_lease_liabilities:nonCurrentLeaseLiabilities};
 const debtMissingInputs=Object.entries(debtInputs).filter(([,value])=>value===null).map(([name])=>name);
 const borrowingsTotalRial=currentBorrowings!==null&&nonCurrentBorrowings!==null?safeIntegerSum(currentBorrowings,nonCurrentBorrowings):null;
 const leaseLiabilitiesTotalRial=currentLeaseLiabilities!==null&&nonCurrentLeaseLiabilities!==null?safeIntegerSum(currentLeaseLiabilities,nonCurrentLeaseLiabilities):null;
 const currentClassifiedDebtRial=currentBorrowings!==null&&currentLeaseLiabilities!==null?safeIntegerSum(currentBorrowings,currentLeaseLiabilities):null;
 const nonCurrentClassifiedDebtRial=nonCurrentBorrowings!==null&&nonCurrentLeaseLiabilities!==null?safeIntegerSum(nonCurrentBorrowings,nonCurrentLeaseLiabilities):null;
 const grossDebtIncludingLeaseRial=debtMissingInputs.length===0?safeIntegerSum(currentClassifiedDebtRial,nonCurrentClassifiedDebtRial):null;
 const debtAggregateOutOfRange=debtMissingInputs.length===0&&
  [borrowingsTotalRial,leaseLiabilitiesTotalRial,currentClassifiedDebtRial,nonCurrentClassifiedDebtRial,grossDebtIncludingLeaseRial].some(value=>value===null);
 if(debtAggregateOutOfRange)flags.push('GROSS_DEBT_AGGREGATE_OUT_OF_SAFE_INTEGER_RANGE');
 if(grossDebtIncludingLeaseRial!==null){
  if(equity!==null&&equity>0)ratios.grossDebtToEquity=ratio(grossDebtIncludingLeaseRial,equity);
  else if(equity!==null)flags.push('GROSS_DEBT_TO_EQUITY_REQUIRES_POSITIVE_EQUITY');
  if(assets!==null&&assets>0)ratios.grossDebtToAssetsPct=pct(grossDebtIncludingLeaseRial,assets);
  else if(assets!==null)flags.push('GROSS_DEBT_TO_ASSETS_REQUIRES_POSITIVE_ASSETS');
  if(grossDebtIncludingLeaseRial>0&&currentClassifiedDebtRial!==null)
   ratios.currentClassifiedDebtSharePct=pct(currentClassifiedDebtRial,grossDebtIncludingLeaseRial);
  else if(grossDebtIncludingLeaseRial===0)flags.push('CURRENT_DEBT_SHARE_REQUIRES_POSITIVE_GROSS_DEBT');
 }else if(Object.values(debtInputs).some(value=>value!==null))
  flags.push('GROSS_DEBT_REQUIRES_ALL_CURRENT_AND_NON_CURRENT_BORROWINGS_AND_LEASE_LIABILITIES');
 const netDebtCashOffsetProxyRial=grossDebtIncludingLeaseRial!==null&&cash!==null?safeIntegerDifference(grossDebtIncludingLeaseRial,cash):null;
 const debtAnalysis={status:grossDebtIncludingLeaseRial!==null?'READY_FOR_REVIEW':Object.values(debtInputs).some(value=>value!==null)?'PARTIAL_EVIDENCE':'INSUFFICIENT_EVIDENCE',
  currentBorrowingsRial:currentBorrowings,nonCurrentBorrowingsRial:nonCurrentBorrowings,
  currentLeaseLiabilitiesRial:currentLeaseLiabilities,nonCurrentLeaseLiabilitiesRial:nonCurrentLeaseLiabilities,
  borrowingsTotalRial,leaseLiabilitiesTotalRial,currentClassifiedDebtRial,nonCurrentClassifiedDebtRial,
  grossDebtIncludingLeaseRial,currentClassifiedDebtSharePct:ratios.currentClassifiedDebtSharePct??null,
  grossDebtToEquity:ratios.grossDebtToEquity??null,grossDebtToAssetsPct:ratios.grossDebtToAssetsPct??null,
  netDebtCashOffsetProxyRial,missingInputs:[...debtMissingInputs,...(debtAggregateOutOfRange?['SAFE_INTEGER_DEBT_AGGREGATES']:[])],
  note:'Borrowing and lease figures are carrying amounts classified as current/non-current in the supplied statement. The current/non-current split is not a contractual undiscounted maturity ladder, instalment schedule, debt-service coverage, interest repricing, covenant or guarantee analysis. The cash-offset figure is only gross debt less reported cash and cash equivalents; restricted cash and availability are not assessed. All inputs remain user-supplied and unauthenticated.'};
 const liquidityMissingInputs=[];
 if(currentAssets===null)liquidityMissingInputs.push('current_assets');
 if(currentLiabilities===null)liquidityMissingInputs.push('current_liabilities');
 if(inventories===null)liquidityMissingInputs.push('inventories');
 if(prepaids===null)liquidityMissingInputs.push('prepaid_expenses');
 if(cash===null)liquidityMissingInputs.push('cash_and_cash_equivalents');
 return {status:'FINANCIAL_RATIOS_READY_FOR_REVIEW',symbol:normalizeSymbol(expectedSymbol),
  periodEnd:data.period_end,statementBasis:data.statement_basis,unit:'PERCENT_OR_MULTIPLE',
  ratios,liquidity:{status:[ratios.currentRatio,ratios.quickRatio,ratios.cashRatio].every(Number.isFinite)?'READY_FOR_REVIEW':[ratios.currentRatio,ratios.quickRatio,ratios.cashRatio].some(Number.isFinite)?'PARTIAL_EVIDENCE':'INSUFFICIENT_EVIDENCE',
   currentRatio:ratios.currentRatio??null,quickRatio:ratios.quickRatio??null,cashRatio:ratios.cashRatio??null,
   missingInputs:liquidityMissingInputs,
   note:'Current ratio = current assets/current liabilities; quick ratio = (current assets − inventories − prepaid expenses)/current liabilities; cash ratio = cash and cash equivalents/current liabilities. Missing line items are never treated as zero.'},
  cashFlowQuality,cashFlowReconciliation,workingCapital,earningsQuality,dupontAnalysis,debtAnalysis,valuation,flags,
  sources:checked.fields.map(x=>({metric:x.name,...sourceReference(x)})),
  note:'Ratios are calculated from one supplied reporting period and source rows. Free cash flow is narrowly defined as operating cash flow less disclosed tangible PPE purchases; intangible purchases, acquisitions, lease principal and financial investments are excluded. ROA uses total net income divided by average opening and closing total assets. Standalone ROE uses net income divided by average opening and closing total equity; consolidated ROE uses parent-attributable net income divided by average opening and closing parent equity. DuPont decomposition uses matching numerator/equity bases and reconciles algebraically to direct ROE; consolidated DuPont uses parent-attributable margin and a parent-equity multiplier, explicitly distinct from the conventional total-equity multiplier. Opening-balance dates must equal period_start. These period returns are not annualized; current/non-current borrowing and lease analysis uses disclosed carrying values only, not contractual maturity cash flows or debt-service capacity. Ratios are not normalized for seasonality, exceptional items, group structure or accounting policy. Flags are review prompts, not ratings.'};
}
  return {normalizeSymbol,toAsciiDigits,validPublicationDate,marketOrdinal,safeReportUrl,checkFinancialEvidence,calculateEPS,calculateDPS,calculateFinancialRatios,calculateExactFinancialSummary};
});
