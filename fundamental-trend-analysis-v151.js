'use strict';
(function(root,factory){
 const evidence=typeof module==='object'&&module.exports?require('./fundamental-evidence.js'):root?.SahambanFundamentalEvidenceV150;
 const api=factory(evidence);
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(root)root.SahambanFundamentalTrendV151=api;
})(typeof globalThis!=='undefined'?globalThis:null,function(evidence){
 const FLOW_METRICS=['revenue','gross_profit','operating_profit','net_income','net_income_attributable_to_parent','operating_cash_flow','investing_cash_flow','financing_cash_flow','capital_expenditures_ppe','net_change_in_cash','exchange_rate_effect_on_cash','cost_of_revenue','finance_costs','profit_before_tax','income_tax_expense','weighted_average_shares'];
 const STOCK_METRICS=['total_assets','total_liabilities','current_assets','current_liabilities','current_borrowings','non_current_borrowings','current_lease_liabilities','non_current_lease_liabilities','inventories','beginning_inventories','prepaid_expenses','cash_and_cash_equivalents','trade_receivables','beginning_trade_receivables','trade_payables','beginning_trade_payables','equity','equity_attributable_to_parent','shares_outstanding'];
 const MONEY_SCALE={IRR:1,THOUSAND_IRR:1000,MILLION_IRR:1000000};
 const DAY_MS=86400000;
 const formatter=(()=>{
  try{return new Intl.DateTimeFormat('en-u-ca-persian-nu-latn',{year:'numeric',month:'numeric',day:'numeric',timeZone:'UTC'});}
  catch{return null;}
 })();
 function parseJalaliDay(value){
  if(!evidence||typeof evidence.toAsciiDigits!=='function'||typeof evidence.validPublicationDate!=='function')return null;
  const s=evidence.toAsciiDigits(value).trim();
  if(!evidence.validPublicationDate(s))return null;
  const m=s.match(/^(1[34]\d\d)[/\-](\d\d?)[/\-](\d\d?)/);
  if(!m)return null;
  return {year:Number(m[1]),month:Number(m[2]),day:Number(m[3]),normalized:[m[1],m[2].padStart(2,'0'),m[3].padStart(2,'0')].join('/')};
 }
 function jalaliOrdinal(value){
  const p=parseJalaliDay(value);
  if(!p||!formatter)return null;
  let newYearOrdinal=null;
  for(let d=17;d<=24;d++){
   const candidate=new Date(Date.UTC(p.year+621,2,d));
   const parts=Object.fromEntries(formatter.formatToParts(candidate).map(x=>[x.type,x.value]));
   if(Number(parts.year)===p.year&&Number(parts.month)===1&&Number(parts.day)===1){
    newYearOrdinal=Math.floor(candidate.getTime()/DAY_MS);break;
   }
  }
  if(newYearOrdinal===null)return null;
  const monthOffset=p.month<=6?(p.month-1)*31:p.month<=11?186+(p.month-7)*30:336;
  return newYearOrdinal+monthOffset+p.day-1;
 }
 function metricValue(fields,name,unit){
  const row=fields[name];
  if(!row)return null;
  const scale=row.unit==='SHARES'?1:MONEY_SCALE[unit];
  if(!scale)return null;
  const value=row.amount*scale;
  return Number.isFinite(value)?value:null;
 }
 function fieldSource(row){
  const source={row:row.source_row};
  if(row.source_page!==undefined&&row.source_page!==null)source.page=row.source_page;
  else Object.assign(source,{sheetIndex:row.source_sheet_index,sheetName:row.source_sheet_name,labelCell:row.source_label_cell,valueCell:row.source_value_cell});
  if(row.measurement_date!==undefined)source.measurementDate=row.measurement_date;
  return source;
 }
 function changeRecord(current,prior,unit){
  if(current===null||prior===null)return {status:'INSUFFICIENT_EVIDENCE',current,prior,absoluteChange:null,changePct:null,unit,reason:'METRIC_MISSING_IN_ONE_OR_BOTH_PERIODS'};
  const absoluteChange=current-prior;
  if(!Number.isFinite(absoluteChange)||Math.abs(absoluteChange)>Number.MAX_SAFE_INTEGER||
   (unit!=='SHARES'&&!Number.isSafeInteger(absoluteChange)))
   return {status:'INSUFFICIENT_EVIDENCE',current,prior,absoluteChange:null,changePct:null,unit,reason:'CHANGE_OUT_OF_RANGE'};
  let changePct=null,interpretation='PERCENT_CHANGE_WITHHELD_NON_POSITIVE_BASE';
  if(prior>0&&current>=0){
   changePct=(current/prior-1)*100;
   interpretation=current===0?'FELL_TO_ZERO':changePct>0?'INCREASED':changePct<0?'DECREASED':'UNCHANGED';
  }else if(prior>0&&current<0)interpretation='TURNED_NEGATIVE_PERCENT_CHANGE_WITHHELD';
  else if(prior<0&&current>0)interpretation='TURNED_POSITIVE_FROM_NEGATIVE';
  else if(prior<0&&current<0)interpretation='BOTH_PERIODS_NEGATIVE_PERCENT_CHANGE_NOT_MEANINGFUL';
  else if(prior===0&&current>0)interpretation='TURNED_POSITIVE_FROM_ZERO';
  else if(prior===0&&current<0)interpretation='TURNED_NEGATIVE_FROM_ZERO';
  if(changePct!==null&&!Number.isFinite(changePct))changePct=null;
  return {status:'READY_FOR_REVIEW',current,prior,absoluteChange,changePct,unit,interpretation};
 }
 function dupontTrendComparison(current,prior){
  const c=current??null,p=prior??null;
  const currentStatus=c?.status??'INSUFFICIENT_EVIDENCE';
  const priorStatus=p?.status??'INSUFFICIENT_EVIDENCE';
  const method='SHAPLEY_THREE_FACTOR';
  if(currentStatus!=='READY_FOR_REVIEW'||priorStatus!=='READY_FOR_REVIEW')
   return {status:'INSUFFICIENT_EVIDENCE',method,currentStatus,priorStatus,
    reason:'BOTH_PERIODS_REQUIRE_FULL_RECONCILED_DUPONT_DECOMPOSITION',
    componentChanges:null,contributionsPctPoints:null,roeChangePctPoints:null};
  const keys=['profitMarginPct','assetTurnover','equityMultiplier'];
  const currentFactors=keys.map(key=>c[key]),priorFactors=keys.map(key=>p[key]);
  if([...currentFactors,...priorFactors,c.roePct,p.roePct,c.directRoePct,p.directRoePct].some(x=>!Number.isFinite(x)))
   return {status:'INSUFFICIENT_EVIDENCE',method,currentStatus,priorStatus,
    reason:'DUPONT_COMPONENT_OR_RECONCILED_ROE_MISSING',
    componentChanges:null,contributionsPctPoints:null,roeChangePctPoints:null};
  const currentTolerance=Number.isFinite(c.reconciliationTolerancePctPoints)?c.reconciliationTolerancePctPoints:Math.max(1e-10,Math.abs(c.directRoePct)*1e-10);
  const priorTolerance=Number.isFinite(p.reconciliationTolerancePctPoints)?p.reconciliationTolerancePctPoints:Math.max(1e-10,Math.abs(p.directRoePct)*1e-10);
  if(Math.abs(c.roePct-c.directRoePct)>currentTolerance||Math.abs(p.roePct-p.directRoePct)>priorTolerance)
   return {status:'RECONCILIATION_MISMATCH',method,currentStatus,priorStatus,
    reason:'DIRECT_AND_DUPONT_ROE_DO_NOT_RECONCILE_IN_BOTH_PERIODS',
    componentChanges:null,contributionsPctPoints:null,roeChangePctPoints:null};
  const componentChanges={
   profitMarginPct:{prior:p.profitMarginPct,current:c.profitMarginPct,change:c.profitMarginPct-p.profitMarginPct,unit:'PERCENTAGE_POINTS'},
   assetTurnover:{prior:p.assetTurnover,current:c.assetTurnover,change:c.assetTurnover-p.assetTurnover,unit:'MULTIPLE'},
   equityMultiplier:{prior:p.equityMultiplier,current:c.equityMultiplier,change:c.equityMultiplier-p.equityMultiplier,unit:'MULTIPLE'}
  };
  const permutations=[[0,1,2],[0,2,1],[1,0,2],[1,2,0],[2,0,1],[2,1,0]];
  const contributions=[0,0,0];
  const product=values=>values[0]*values[1]*values[2];
  for(const order of permutations){
   const factors=[...priorFactors];
   let previousProduct=product(factors);
   for(const index of order){
    factors[index]=currentFactors[index];
    const nextProduct=product(factors);
    contributions[index]+=nextProduct-previousProduct;
    previousProduct=nextProduct;
   }
  }
  const normalized=contributions.map(value=>value/permutations.length);
  const contributionSumPctPoints=normalized.reduce((sum,value)=>sum+value,0);
  const roeChangePctPoints=c.roePct-p.roePct;
  const contributionReconciliationDifferencePctPoints=contributionSumPctPoints-roeChangePctPoints;
  const contributionReconciliationTolerancePctPoints=Math.max(1e-10,Math.abs(roeChangePctPoints)*1e-10);
  const contributionReconciles=Math.abs(contributionReconciliationDifferencePctPoints)<=contributionReconciliationTolerancePctPoints;
  return {status:contributionReconciles?'READY_FOR_REVIEW':'RECONCILIATION_MISMATCH',method,
   currentStatus,priorStatus,currentRoePct:c.roePct,priorRoePct:p.roePct,roeChangePctPoints,
   componentChanges,
   contributionsPctPoints:{profitMargin:normalized[0],assetTurnover:normalized[1],equityMultiplier:normalized[2]},
   contributionSumPctPoints,contributionReconciliationDifferencePctPoints,
   contributionReconciliationTolerancePctPoints,contributionReconciles,
   reason:contributionReconciles?null:'SHAPLEY_CONTRIBUTIONS_DO_NOT_RECONCILE_TO_DUPONT_ROE_CHANGE',
   note:'Order-independent three-factor Shapley attribution. Contributions add to the DuPont ROE change; this is a mathematical accounting bridge, not evidence of causal relationships.'};
 }
 function analyzeFinancialTrends(periodDocuments,expectedSymbol,{maxPeriods=12}={}){
  const errors=[];
  if(!Array.isArray(periodDocuments)||periodDocuments.length<2)return {status:'INSUFFICIENT_EVIDENCE',errors:['AT_LEAST_TWO_FINANCIAL_PERIODS_REQUIRED'],periods:[],comparisons:[]};
  if(!Number.isInteger(maxPeriods)||maxPeriods<2||maxPeriods>12||periodDocuments.length>Math.min(maxPeriods,12))
   return {status:'INSUFFICIENT_EVIDENCE',errors:['FINANCIAL_PERIOD_LIMIT_EXCEEDED'],periods:[],comparisons:[]};
  if(!evidence||typeof evidence.checkFinancialEvidence!=='function'||typeof evidence.calculateFinancialRatios!=='function')
   return {status:'INSUFFICIENT_EVIDENCE',errors:['FUNDAMENTAL_EVIDENCE_ENGINE_UNAVAILABLE'],periods:[],comparisons:[]};
  const symbol=evidence.normalizeSymbol(expectedSymbol);
  if(!symbol)return {status:'INSUFFICIENT_EVIDENCE',errors:['EXPECTED_SYMBOL_REQUIRED'],periods:[],comparisons:[]};
  const rows=[];
  const units=new Set(),bases=new Set(),periodKeys=new Set();
  periodDocuments.forEach((doc,index)=>{
   const checked=evidence.checkFinancialEvidence(doc,expectedSymbol);
   if(checked.status!=='READY_FOR_REVIEW'){
    errors.push({index,code:'FINANCIAL_EVIDENCE_REJECTED',reasons:checked.errors});return;
   }
   const startParts=parseJalaliDay(doc.period_start),endParts=parseJalaliDay(doc.period_end);
   const start=jalaliOrdinal(doc.period_start),end=jalaliOrdinal(doc.period_end);
   if(!startParts||!endParts||start===null||end===null||start>end){
    errors.push({index,code:'INVALID_OR_MISSING_PERIOD_START_OR_END'});return;
   }
   const durationDays=end-start+1;
   if(durationDays<1||durationDays>400){
    errors.push({index,code:'UNSUPPORTED_FINANCIAL_PERIOD_DURATION'});return;
   }
   const key=startParts.normalized+'|'+endParts.normalized;
   if(periodKeys.has(key)){errors.push({index,code:'DUPLICATE_FINANCIAL_PERIOD'});return;}
   periodKeys.add(key);units.add(doc.unit);bases.add(doc.statement_basis);
   const fields=Object.fromEntries(checked.fields.map(row=>[row.name,row]));
   const ratios=evidence.calculateFinancialRatios(doc,expectedSymbol);
   rows.push({
    index,symbol:evidence.normalizeSymbol(doc.symbol),periodStart:startParts.normalized,periodEnd:endParts.normalized,
    startOrdinal:start,endOrdinal:end,durationDays,publicationDate:doc.publication_date,
    tracingNo:doc.tracing_no,letterSerial:doc.letter_serial??null,reportUrl:doc.report_url,documentSha256:doc.document_sha256,
    unit:doc.unit,statementBasis:doc.statement_basis,auditStatus:doc.audit_status,
    assuranceConclusion:doc.assurance_conclusion??'UNKNOWN',fields,
    incomeStatementCheck:checked.incomeStatementCheck??null,
    ratioSnapshot:ratios.status==='FINANCIAL_RATIOS_READY_FOR_REVIEW'?ratios:null
   });
  });
  if(units.size>1)errors.push('MIXED_CURRENCY_UNITS_ACROSS_PERIODS');
  if(bases.size>1)errors.push('MIXED_STANDALONE_AND_CONSOLIDATED_BASIS');
  if(errors.length)return {status:'INSUFFICIENT_EVIDENCE',symbol,errors,periods:[],comparisons:[]};
  rows.sort((a,b)=>a.endOrdinal-b.endOrdinal||a.startOrdinal-b.startOrdinal);
  const periods=rows.map(row=>{
   const metrics={};
   for(const name of [...FLOW_METRICS,...STOCK_METRICS,'beginning_total_assets','beginning_equity','beginning_equity_attributable_to_parent']){
    if(row.fields[name]){
     const unit=row.fields[name].unit==='SHARES'?'SHARES':'IRR';
     metrics[name]={value:metricValue(row.fields,name,row.unit),unit,sourceRow:row.fields[name].source_row,sourcePage:row.fields[name].source_page,source:fieldSource(row.fields[name]),
      ...(row.fields[name].reported_amount!==undefined?{reportedAmount:row.fields[name].reported_amount,reportedAmountUnit:row.fields[name].unit,signConvention:row.fields[name].sign_convention,
       ...(row.fields[name].reported_sign_convention!==undefined?{reportedSignConvention:row.fields[name].reported_sign_convention}:{})}:{}),
      ...(row.fields[name].measurement_date?{measurementDate:row.fields[name].measurement_date}:{})};
    }
   }
   return {symbol:row.symbol,periodStart:row.periodStart,periodEnd:row.periodEnd,durationDays:row.durationDays,
    publicationDate:row.publicationDate,statementBasis:row.statementBasis,auditStatus:row.auditStatus,
    assuranceConclusion:row.assuranceConclusion,tracingNo:row.tracingNo,letterSerial:row.letterSerial,
    reportUrl:row.reportUrl,documentSha256:row.documentSha256,metrics,
    ratios:row.ratioSnapshot?.ratios??{},incomeStatementCheck:row.incomeStatementCheck,
    liquidity:row.ratioSnapshot?.liquidity??null,
    cashFlowQuality:row.ratioSnapshot?.cashFlowQuality??null,cashFlowReconciliation:row.ratioSnapshot?.cashFlowReconciliation??null,
    workingCapital:row.ratioSnapshot?.workingCapital??null,
    debtAnalysis:row.ratioSnapshot?.debtAnalysis??null,
    earningsQuality:row.ratioSnapshot?.earningsQuality??null,
    dupontAnalysis:row.ratioSnapshot?.dupontAnalysis??null,
    sources:Object.values(row.fields).map(field=>({metric:field.name,...fieldSource(field)}))};
  });
  const comparisons=rows.map(current=>{
   const matches=rows.filter(prior=>prior!==current&&prior.startOrdinal<current.startOrdinal&&
    current.startOrdinal-prior.startOrdinal>=364&&current.startOrdinal-prior.startOrdinal<=367&&
    current.endOrdinal-prior.endOrdinal>=364&&current.endOrdinal-prior.endOrdinal<=367&&
    Math.abs(current.durationDays-prior.durationDays)<=1);
   if(!matches.length)return {periodStart:current.periodStart,periodEnd:current.periodEnd,status:'NO_MATCHED_PRIOR_YEAR_PERIOD',
    comparedTo:null,flowChanges:{},balanceSheetChanges:{},ratioChanges:{},
    dupontChanges:{status:'NOT_COMPUTED',reason:'NO_MATCHED_PRIOR_YEAR_PERIOD'},flags:['NO_PRIOR_YEAR_PERIOD_WITH_MATCHED_START_END_AND_DURATION']};
   if(matches.length>1)return {periodStart:current.periodStart,periodEnd:current.periodEnd,status:'AMBIGUOUS_PRIOR_YEAR_MATCH',
    comparedTo:null,flowChanges:{},balanceSheetChanges:{},ratioChanges:{},
    dupontChanges:{status:'NOT_COMPUTED',reason:'AMBIGUOUS_PRIOR_YEAR_MATCH'},flags:['MULTIPLE_PRIOR_YEAR_PERIOD_MATCHES']};
   const prior=matches[0];
   if(current.auditStatus!==prior.auditStatus||current.assuranceConclusion!==prior.assuranceConclusion)
    return {periodStart:current.periodStart,periodEnd:current.periodEnd,status:'COMPARISON_WITHHELD_AUDIT_BASIS_CHANGED',
     comparedTo:{periodStart:prior.periodStart,periodEnd:prior.periodEnd},flowChanges:{},balanceSheetChanges:{},ratioChanges:{},
     dupontChanges:{status:'NOT_COMPUTED',reason:'AUDIT_STATUS_OR_ASSURANCE_CONCLUSION_CHANGED'},
     flags:['AUDIT_STATUS_OR_ASSURANCE_CONCLUSION_CHANGED']};
   const build=(names)=>{
    const out={};
    for(const name of names){
     const currentValue=metricValue(current.fields,name,current.unit),priorValue=metricValue(prior.fields,name,prior.unit);
     const unit=(current.fields[name]?.unit??prior.fields[name]?.unit)==='SHARES'?'SHARES':'IRR';
     out[name]=changeRecord(currentValue,priorValue,unit);
    }
    return out;
   };
   const flowChanges=build(FLOW_METRICS);
   const currentFcf=current.ratioSnapshot?.cashFlowQuality?.freeCashFlowRial??null;
   const priorFcf=prior.ratioSnapshot?.cashFlowQuality?.freeCashFlowRial??null;
   flowChanges.free_cash_flow=changeRecord(currentFcf,priorFcf,'IRR');
   const currentRatios=current.ratioSnapshot?.ratios??{},priorRatios=prior.ratioSnapshot?.ratios??{};
   const ratioChanges={};
   for(const name of new Set([...Object.keys(currentRatios),...Object.keys(priorRatios)])){
    const c=Number.isFinite(currentRatios[name])?currentRatios[name]:null;
    const p=Number.isFinite(priorRatios[name])?priorRatios[name]:null;
    const unit=name.toLowerCase().includes('days')?'DAYS':name.endsWith('Pct')?'PERCENTAGE_POINTS':'MULTIPLE';
    ratioChanges[name]=c===null||p===null?{status:'INSUFFICIENT_EVIDENCE',current:c,prior:p,change:null,unit,reason:'RATIO_MISSING_IN_ONE_OR_BOTH_PERIODS'}:
     {status:'READY_FOR_REVIEW',current:c,prior:p,change:c-p,unit};
   }
   const dupontChanges=dupontTrendComparison(current.ratioSnapshot?.dupontAnalysis,prior.ratioSnapshot?.dupontAnalysis);
   return {periodStart:current.periodStart,periodEnd:current.periodEnd,status:'YEAR_OVER_YEAR_MATCHED_PERIODS',
    comparedTo:{periodStart:prior.periodStart,periodEnd:prior.periodEnd,durationDays:prior.durationDays},
    durationDays:current.durationDays,
    flowChanges,balanceSheetChanges:build(STOCK_METRICS),ratioChanges,dupontChanges,
    flags:[]};
  });
  return {status:'FUNDAMENTAL_TREND_READY_FOR_REVIEW',symbol,statementBasis:[...bases][0],unit:[...units][0],
   periods,comparisons,
   methodology:{comparison:'Same-symbol, same statement basis and currency; prior-year periods must have matching start and end dates shifted by 364–367 days and duration within one day.',flowMetrics:FLOW_METRICS,stockMetrics:STOCK_METRICS,
    excluded:'No quarter-on-quarter subtraction, no conversion of cumulative interim reports into standalone quarters, no annualization, no peer ranking, no intrinsic valuation and no buy/sell signal.',
    audit:'A year-over-year pair is withheld when audit status or assurance conclusion differs.',
    units:'Monetary amounts are normalized to IRR; share counts remain SHARES. Missing metrics are never imputed as zero.',
    dupont:'A year-over-year comparison is emitted only when both matched periods have a full three-factor decomposition and direct-ROE reconciliation. ROE change is allocated with the order-independent three-factor Shapley method; contributions sum to the DuPont ROE change and are descriptive accounting attribution, not causal inference. No period is annualized.',
    provenance:'READY_FOR_REVIEW only confirms schema and arithmetic consistency. It does not authenticate CODAL origin or the underlying amounts.'},
   note:'Trend comparisons are descriptive review outputs only; they are not ratings, forecasts, valuation conclusions or investment recommendations.'};
 }
 return {analyzeFinancialTrends};
});
