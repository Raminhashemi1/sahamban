'use strict';
(function(root,factory){
 const core=typeof module==='object'&&module.exports?require('./fundamental-evidence.js'):root?.SahambanFundamentalEvidenceV150;
 const provenance=typeof module==='object'&&module.exports?require('./debt-risk-analysis-v1.js'):root?.SahambanDebtRiskV1;
 const api=factory(core,provenance);
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(root)root.SahambanDebtStressV1=api;
})(typeof globalThis!=='undefined'?globalThis:null,function(core,provenance){
 const SCALE={IRR:1,THOUSAND_IRR:1000,MILLION_IRR:1000000};
 const MAX_SCENARIOS=12;
 const NOTE='آزمون تنش، سناریوی قطعی و بدون احتمال وقوع است. شوک نرخ بهره به‌صورت ساده برای ۱۲ ماه روی کل مانده شناور اعلام‌شده اعمال می‌شود؛ زمان بازقیمت‌گذاری، کاهش مانده، سقف نرخ و پوشش‌های قراردادی مدل نشده‌اند. طبقه‌بندی بهره پرداختی در جریان نقد عملیاتی باید صریح باشد تا افزایش بهره نه دوباره‌شماری شود و نه حذف. نرخ تمدید فرض کاربر است و دسترسی واقعی به تأمین مالی را اثبات نمی‌کند. نسبت جریان نقد آزاد به خدمت بدهی، DSCR رسمی نیست. خروجی پیش‌بینی یا توصیه سرمایه‌گذاری نیست.';
 const ascii=value=>String(value??'').replace(/[۰-۹]/g,c=>String(c.charCodeAt(0)-1776)).replace(/[٠-٩]/g,c=>String(c.charCodeAt(0)-1632));
 const norm=value=>ascii(value).normalize('NFKC').replace(/[يى]/g,'ی').replace(/ك/g,'ک').trim();
 const safeAmount=(value,unit)=>{
  const scale=SCALE[unit],rialValue=typeof value==='number'&&Number.isFinite(value)?value*scale:NaN;
  const milli=typeof value==='number'?value*1000:NaN;
  return Number.isSafeInteger(scale)&&typeof value==='number'&&Number.isFinite(value)&&value>=0&&value<=Number.MAX_SAFE_INTEGER&&
   Number.isSafeInteger(Math.round(milli))&&Math.abs(milli-Math.round(milli))<1e-7&&Number.isSafeInteger(rialValue);
 };
 const safeSigned=value=>Number.isSafeInteger(value);
 // Base amounts have already been converted to whole, safe IRR; do not apply the raw input scale a second time.
 const safeRial=value=>safeSigned(value)&&value>=0;
 const validSource=(row,roles=[])=>provenance?.isValidSource?.(row,roles)===true;
 const date=value=>{
  const s=norm(value),m=s.match(/^(1[34]\d{2})[/\-](\d{1,2})[/\-](\d{1,2})$/);
  return m&&core?.validPublicationDate?.(s)?[m[1],m[2].padStart(2,'0'),m[3].padStart(2,'0')].join('/'):null;
 };
 const scaleAmount=(amount,unit)=>{
  const scale=SCALE[unit],value=amount*scale;
  return Number.isSafeInteger(scale)&&Number.isSafeInteger(value)?value:null;
 };
 // Calculate a basis-point shock from the original three-decimal input using
 // integer fixed-point arithmetic; Number multiplication can round by one Rial
 // near MAX_SAFE_INTEGER even when the final result is still safe.
 const calculateIncrementalInterestRial=(amount,unit,rateShockBps)=>{
  if(!safeAmount(amount,unit)||!Object.hasOwn(SCALE,unit)||!Number.isInteger(rateShockBps)||
   rateShockBps<0||rateShockBps>5000)return null;
  const amountMilli=BigInt(Math.round(amount*1000));
  const numerator=amountMilli*BigInt(SCALE[unit])*BigInt(rateShockBps);
  const denominator=10000000n; // 1,000 input milli-units × 10,000 basis points.
  const rounded=(numerator+denominator/2n)/denominator;
  return rounded<=BigInt(Number.MAX_SAFE_INTEGER)?Number(rounded):null;
 };
 const fail=(errors,missingInputs=[])=>({status:'INSUFFICIENT_EVIDENCE',errors:[...new Set(errors)],missingInputs:[...new Set(missingInputs)],scenarios:[],note:NOTE});
 function analyzeDebtStress(debtRisk,packet){
  const errors=[],missing=[];
  if(!debtRisk||debtRisk.status!=='READY_FOR_REVIEW')return fail(['BASE_DEBT_RISK_REVIEW_NOT_READY']);
  const maturity=debtRisk.maturitySchedule,coverage=debtRisk.coverage,identity=debtRisk.identity;
  if(maturity?.status!=='COMPLETE')errors.push('COMPLETE_MATURITY_SCHEDULE_REQUIRED');
  if(!identity||!identity.symbol||!identity.tracingNo||!identity.periodStart||!identity.periodEnd||
   typeof identity.documentSha256!=='string'||!(/^[a-f0-9]{64}$/i.test(identity.documentSha256))||
   !date(identity.periodStart)||!date(identity.periodEnd)||!Object.hasOwn(SCALE,identity.unit))errors.push('BASE_DEBT_RISK_IDENTITY_INCOMPLETE');
  if(coverage?.fullYearPeriod!==true)errors.push('MATCHED_FULL_YEAR_PERIOD_REQUIRED_NO_ANNUALIZATION');
  if(!coverage||!safeSigned(coverage.ebitdaRial)||!safeRial(coverage.financeCostsRial)||
   !safeSigned(coverage.freeCashFlowRial))errors.push('MATCHED_EBITDA_FINANCE_COSTS_AND_FREE_CASH_FLOW_REQUIRED');
  if(!safeRial(maturity?.totalPrincipalRial)||!safeRial(maturity?.totalInterestRial)||
   !safeRial(maturity?.next12MonthPrincipalRial)||!safeRial(maturity?.next12MonthInterestRial)||
   !safeRial(maturity?.next12MonthContractualDebtServiceRial)||maturity.next12MonthContractualDebtServiceRial<=0)
   errors.push('VALID_POSITIVE_NEXT_12_MONTH_CONTRACTUAL_DEBT_SERVICE_REQUIRED');
  if(!safeRial(maturity?.totalContractualDebtServiceRial))
   errors.push('VALID_TOTAL_CONTRACTUAL_DEBT_SERVICE_REQUIRED');
  if(errors.length)return fail(errors);
  // A complete schedule must reconcile before scenario arithmetic is performed.
  if(maturity.totalPrincipalRial>Number.MAX_SAFE_INTEGER-maturity.totalInterestRial||
   maturity.next12MonthPrincipalRial>Number.MAX_SAFE_INTEGER-maturity.next12MonthInterestRial||
   maturity.totalContractualDebtServiceRial!==maturity.totalPrincipalRial+maturity.totalInterestRial||
   maturity.next12MonthContractualDebtServiceRial!==maturity.next12MonthPrincipalRial+maturity.next12MonthInterestRial||
   maturity.next12MonthPrincipalRial>maturity.totalPrincipalRial||
   maturity.next12MonthInterestRial>maturity.totalInterestRial)
   return fail(['CONTRACTUAL_DEBT_SERVICE_TOTALS_INCONSISTENT']);
  if(!packet||packet.schema!=='sahamban.debt-stress-scenarios.v1')errors.push('INVALID_STRESS_PACKET_SCHEMA');
  const matches=packet&&norm(packet.symbol)===norm(identity.symbol)&&
   norm(packet.tracing_no)===norm(identity.tracingNo)&&
   date(packet.period_start)===date(identity.periodStart)&&date(packet.period_end)===date(identity.periodEnd)&&
   date(packet.measurement_date)===date(identity.periodEnd)&&
   String(packet.document_sha256??'').toLowerCase()===String(identity.documentSha256).toLowerCase()&&
   packet.unit===identity.unit;
  if(!matches)errors.push('STRESS_PACKET_IDENTITY_PERIOD_OR_UNIT_MISMATCH');
  const floating=packet?.floating_rate_exposure,cash=packet?.opening_unrestricted_cash,
   interestTreatment=packet?.cash_interest_treatment;
  for(const [name,row] of [['FLOATING_RATE_EXPOSURE',floating],['OPENING_UNRESTRICTED_CASH',cash]]){
   if(!row||!safeAmount(row.amount,row.unit)||row.unit!==identity.unit||date(row.measurement_date)!==date(identity.periodEnd)||!validSource(row,['amount']))
    errors.push('INVALID_'+name+'_EVIDENCE');
  }
  const floatingRial=floating&&safeAmount(floating.amount,floating.unit)&&floating.unit===identity.unit?scaleAmount(floating.amount,floating.unit):null;
  const openingCashRial=cash&&safeAmount(cash.amount,cash.unit)&&cash.unit===identity.unit?scaleAmount(cash.amount,cash.unit):null;
  if(floatingRial===null||floatingRial>maturity.totalPrincipalRial)errors.push('FLOATING_RATE_EXPOSURE_EXCEEDS_DISCLOSED_CONTRACTUAL_PRINCIPAL_OR_RANGE');
  if(openingCashRial===null)errors.push('OPENING_UNRESTRICTED_CASH_OUT_OF_RANGE');
  if(!interestTreatment||!['INCLUDED_IN_OPERATING_CASH_FLOW','EXCLUDED_FROM_OPERATING_CASH_FLOW'].includes(interestTreatment.status)||
   date(interestTreatment.measurement_date)!==date(identity.periodEnd)||!validSource(interestTreatment,[]))
   errors.push('CASH_INTEREST_CASH_FLOW_CLASSIFICATION_REQUIRED_WITH_SOURCE');
  const scenarios=packet?.scenarios;
  if(!Array.isArray(scenarios)||scenarios.length<1||scenarios.length>MAX_SCENARIOS)errors.push('ONE_TO_TWELVE_STRESS_SCENARIOS_REQUIRED');
  const ids=new Set(),validScenarios=[];
  for(const scenario of Array.isArray(scenarios)?scenarios.slice(0,MAX_SCENARIOS):[]){
   const id=String(scenario?.id??'').trim(),label=String(scenario?.label??'').trim();
   if(!/^[A-Z0-9_]{1,32}$/.test(id)||ids.has(id)||!label||label.length>100||
    !Number.isFinite(scenario?.ebitda_shock_pct)||scenario.ebitda_shock_pct<0||scenario.ebitda_shock_pct>100||
    !Number.isFinite(scenario?.free_cash_flow_shock_pct)||scenario.free_cash_flow_shock_pct<0||scenario.free_cash_flow_shock_pct>100||
    !Number.isInteger(scenario?.rate_shock_bps)||scenario.rate_shock_bps<0||scenario.rate_shock_bps>5000||
    !Number.isFinite(scenario?.rollover_rate_pct)||scenario.rollover_rate_pct<0||scenario.rollover_rate_pct>100){
    errors.push('INVALID_OR_DUPLICATE_STRESS_SCENARIO');continue;
   }
   ids.add(id);validScenarios.push({id,label,ebitdaShockPct:scenario.ebitda_shock_pct,
    freeCashFlowShockPct:scenario.free_cash_flow_shock_pct,rateShockBps:scenario.rate_shock_bps,
    rolloverRatePct:scenario.rollover_rate_pct});
  }
  if(errors.length)return fail(errors);
  const baseEbitda=coverage.ebitdaRial,baseFinanceCosts=coverage.financeCostsRial,baseFcf=coverage.freeCashFlowRial;
  const nextPrincipal=maturity.next12MonthPrincipalRial,nextInterest=maturity.next12MonthInterestRial,
   baseDebtService=maturity.next12MonthContractualDebtServiceRial;
  const results=[];
  for(const scenario of validScenarios){
   const stressedEbitda=baseEbitda-Math.abs(baseEbitda)*scenario.ebitdaShockPct/100;
   const stressedFcfBeforeInterestShock=baseFcf-Math.abs(baseFcf)*scenario.freeCashFlowShockPct/100;
   const incrementalInterest=calculateIncrementalInterestRial(floating.amount,floating.unit,scenario.rateShockBps);
   if(incrementalInterest===null)return fail(['STRESS_SCENARIO_AMOUNT_OUT_OF_RANGE']);
   const stressedFcf=stressedFcfBeforeInterestShock-
    (interestTreatment.status==='INCLUDED_IN_OPERATING_CASH_FLOW'?incrementalInterest:0);
   const stressedFinanceCosts=baseFinanceCosts+incrementalInterest;
   const stressedDebtService=baseDebtService+incrementalInterest;
   const unrefinancedPrincipal=nextPrincipal*(1-scenario.rolloverRatePct/100);
   const refinancedPrincipal=nextPrincipal-unrefinancedPrincipal;
   const stressedInterestDue=nextInterest+incrementalInterest;
   const liquiditySources=openingCashRial+stressedFcf;
   const liquidityUses=unrefinancedPrincipal+
    (interestTreatment.status==='EXCLUDED_FROM_OPERATING_CASH_FLOW'?stressedInterestDue:0);
   const liquidityHeadroom=liquiditySources-liquidityUses;
   const values=[stressedEbitda,stressedFcf,incrementalInterest,stressedFinanceCosts,stressedDebtService,
    unrefinancedPrincipal,refinancedPrincipal,stressedInterestDue,liquiditySources,liquidityUses,liquidityHeadroom];
   if(values.some(value=>!Number.isFinite(value)||Math.abs(value)>Number.MAX_SAFE_INTEGER))
    return fail(['STRESS_SCENARIO_AMOUNT_OUT_OF_RANGE']);
   results.push({id:scenario.id,label:scenario.label,assumptions:{
    ebitdaShockPct:scenario.ebitdaShockPct,freeCashFlowShockPct:scenario.freeCashFlowShockPct,
    rateShockBps:scenario.rateShockBps,rolloverRatePct:scenario.rolloverRatePct,
    floatingRateExposureRial:floatingRial,openingUnrestrictedCashRial:openingCashRial
   },outputs:{stressedEbitdaRial:stressedEbitda,incrementalAnnualInterestRial:incrementalInterest,
    stressedFinanceCostsRial:stressedFinanceCosts,ebitdaToFinanceCostsProxy:stressedFinanceCosts>0?stressedEbitda/stressedFinanceCosts:null,
    stressedFreeCashFlowRial:stressedFcf,stressedNext12MonthDebtServiceRial:stressedDebtService,
    freeCashFlowToDebtServiceProxy:interestTreatment.status==='EXCLUDED_FROM_OPERATING_CASH_FLOW'&&stressedDebtService>0?stressedFcf/stressedDebtService:null,
    freeCashFlowToDebtServiceStatus:interestTreatment.status==='INCLUDED_IN_OPERATING_CASH_FLOW'?'WITHHELD_INTEREST_ALREADY_INCLUDED_IN_OPERATING_CASH_FLOW':'PROXY_ONLY_NOT_FORMAL_DSCR',
    refinancedPrincipalAssumedRial:refinancedPrincipal,unrefinancedPrincipalRial:unrefinancedPrincipal,
    stressedInterestDueRial:stressedInterestDue,cashInterestTreatment:interestTreatment.status,
    liquiditySourcesRial:liquiditySources,liquidityUsesRial:liquidityUses,
    liquidityHeadroomRial:liquidityHeadroom,fundingGapRial:Math.max(0,-liquidityHeadroom),
    fundingHeadroomRial:Math.max(0,liquidityHeadroom)}});
  }
  return {status:'STRESS_ANALYSIS_READY_FOR_REVIEW',errors:[],missingInputs:[],
   identity:{symbol:identity.symbol,tracingNo:identity.tracingNo,periodStart:identity.periodStart,periodEnd:identity.periodEnd,
    documentSha256:identity.documentSha256,unit:identity.unit},
   base:{ebitdaRial:baseEbitda,financeCostsRial:baseFinanceCosts,freeCashFlowRial:baseFcf,
    next12MonthPrincipalRial:nextPrincipal,next12MonthInterestRial:nextInterest,
    next12MonthContractualDebtServiceRial:baseDebtService,
    floatingRateExposureRial:floatingRial,openingUnrestrictedCashRial:openingCashRial,
    cashInterestTreatment:interestTreatment.status,
    sourceReferences:{floatingRateExposure:provenance.normalizeSource(floating,['amount']),
     openingUnrestrictedCash:provenance.normalizeSource(cash,['amount']),
     cashInterestTreatment:provenance.normalizeSource(interestTreatment,[])}},
   scenarios:results,note:NOTE};
 }
 return Object.freeze({analyzeDebtStress,MAX_SCENARIOS,NOTE});
});
