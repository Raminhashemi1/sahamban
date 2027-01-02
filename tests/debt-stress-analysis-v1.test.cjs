'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {analyzeDebtRisk,BUCKETS,INSTRUMENTS}=require('../debt-risk-analysis-v1.js');
const {analyzeDebtStress}=require('../debt-stress-analysis-v1.js');
const {calculateFinancialRatios,marketOrdinal}=require('../fundamental-evidence.js');
const END='1404/12/29';
const src=(source_row,source_page=18)=>({source_row,source_page});
function xlsxSource(row,roles,rowNumber){
 const result={...row,source_sheet_index:1,source_sheet_name:'یادداشت تنش',source_label_cell:'A'+rowNumber,source_value_cells:{}};
 delete result.source_page;
 roles.forEach((role,index)=>{result.source_value_cells[role]=String.fromCharCode(66+index)+rowNumber;});
 return result;
}
function base(){
 return {symbol:'ونوين',tracing_no:'12345',letter_serial:'12345',
  report_url:'https://www.codal.ir/Reports/Decision.aspx?LetterSerial=12345',
  publication_date:'1405/01/20',period_start:'1404/01/01',period_end:END,unit:'MILLION_IRR',
  audit_status:'UNAUDITED',assurance_conclusion:'UNKNOWN',statement_basis:'STANDALONE',
  document_sha256:'a'.repeat(64),original_document_read:true,
  fields:{
   total_assets:{amount:2000,measurement_date:END,...src('جمع دارایی‌ها',3)},
   total_liabilities:{amount:1000,measurement_date:END,...src('جمع بدهی‌ها',3)},
   equity:{amount:1000,measurement_date:END,...src('حقوق مالکانه',3)},
   current_assets:{amount:500,measurement_date:END,...src('دارایی جاری',3)},
   current_liabilities:{amount:300,measurement_date:END,...src('بدهی جاری',3)},
   finance_costs:{amount:50,reported_amount:-50,sign_convention:'EXPENSE_POSITIVE',...src('هزینه‌های مالی',8)},
   operating_cash_flow:{amount:200,...src('جریان نقد عملیاتی',10)},
   capital_expenditures_ppe:{amount:50,reported_amount:-50,sign_convention:'OUTFLOW_POSITIVE',...src('خرید دارایی ثابت',10)}
  }};
}
function maturityRows(){
 const values={BORROWINGS:[[100,20],[80,15],[200,40],[50,10]],LEASES:[[10,2],[10,2],[20,4],[5,1]]};
 return INSTRUMENTS.flatMap(instrument=>BUCKETS.map((bucket,index)=>({
  instrument_type:instrument,bucket,principal_amount:values[instrument][index][0],
  interest_amount:values[instrument][index][1],unit:'MILLION_IRR',measurement_date:END,
  ...src('جدول سررسید '+instrument+' '+bucket)
 })));
}
function debtRisk(){
 const data=base();
 data.debt_risk_evidence={schema:'sahamban.debt-risk-evidence.v1',symbol:'ونوين',tracing_no:'12345',
  period_start:'1404/01/01',period_end:END,measurement_date:END,document_sha256:'a'.repeat(64),unit:'MILLION_IRR',
  maturity_schedule:{status:'COMPLETE',rows:maturityRows()},
  ebitda:{amount:500,unit:'MILLION_IRR',period_start:'1404/01/01',period_end:END,...src('EBITDA گزارش‌شده',7)},
  contingency_disclosure:{status:'NONE_DISCLOSED',measurement_date:END,...src('یادداشت تعهدات احتمالی',20)},
  contingent_liabilities:[],
  collateral_disclosure:{status:'NONE_DISCLOSED',measurement_date:END,...src('یادداشت وثایق',21)},
  collateral:[]};
 const ratios=calculateFinancialRatios(data,'ونوين');
 const result=analyzeDebtRisk(data,'ونوين',ratios);
 assert.equal(result.status,'READY_FOR_REVIEW',JSON.stringify(result.errors));
 return result;
}
function packet(overrides={}){
 return {schema:'sahamban.debt-stress-scenarios.v1',symbol:'ونوين',tracing_no:'12345',
  period_start:'1404/01/01',period_end:END,measurement_date:END,
  document_sha256:'a'.repeat(64),unit:'MILLION_IRR',
  floating_rate_exposure:{amount:100,unit:'MILLION_IRR',measurement_date:END,...src('مانده تسهیلات با نرخ شناور',23)},
  opening_unrestricted_cash:{amount:50,unit:'MILLION_IRR',measurement_date:END,...src('وجه نقد آزاد قابل تخصیص به بدهی',24)},
  cash_interest_treatment:{status:'EXCLUDED_FROM_OPERATING_CASH_FLOW',measurement_date:END,...src('طبقه‌بندی بهره پرداختی در صورت جریان وجوه نقد',25)},
  scenarios:[
   {id:'MODERATE',label:'فشار متوسط',ebitda_shock_pct:10,free_cash_flow_shock_pct:20,rate_shock_bps:200,rollover_rate_pct:75},
   {id:'SEVERE',label:'فشار شدید',ebitda_shock_pct:25,free_cash_flow_shock_pct:40,rate_shock_bps:400,rollover_rate_pct:50}
  ],...overrides};
}
test('matched stress packet calculates EBITDA, interest, cash-flow and refinancing sensitivities',()=>{
 const result=analyzeDebtStress(debtRisk(),packet());
 assert.equal(result.status,'STRESS_ANALYSIS_READY_FOR_REVIEW');
 assert.equal(result.identity.tracingNo,'12345');
 assert.equal(result.base.floatingRateExposureRial,100000000);
 const moderate=result.scenarios[0];
 assert.equal(moderate.outputs.stressedEbitdaRial,450000000);
 assert.equal(moderate.outputs.incrementalAnnualInterestRial,2000000);
 assert.equal(moderate.outputs.stressedFinanceCostsRial,52000000);
 assert.ok(Math.abs(moderate.outputs.ebitdaToFinanceCostsProxy-(450/52))<1e-12);
 assert.equal(moderate.outputs.stressedFreeCashFlowRial,120000000);
 assert.equal(moderate.outputs.stressedNext12MonthDebtServiceRial,134000000);
 assert.ok(Math.abs(moderate.outputs.freeCashFlowToDebtServiceProxy-(120/134))<1e-12);
 assert.equal(moderate.outputs.refinancedPrincipalAssumedRial,82500000);
 assert.equal(moderate.outputs.unrefinancedPrincipalRial,27500000);
 assert.equal(moderate.outputs.stressedInterestDueRial,24000000);
 assert.equal(moderate.outputs.liquiditySourcesRial,170000000);
 assert.equal(moderate.outputs.liquidityUsesRial,51500000);
 assert.equal(moderate.outputs.liquidityHeadroomRial,118500000);
 assert.equal(Object.hasOwn(moderate,'probability'),false);
 assert.equal(Object.hasOwn(result,'expectedLossRial'),false);
});
test('rate-shock rounding remains exact near the safe-integer boundary',()=>{
 const risk=debtRisk();
 const exposureRial=2143410626739000;
 risk.identity.unit='THOUSAND_IRR';
 Object.assign(risk.maturitySchedule,{
  totalPrincipalRial:exposureRial,totalInterestRial:0,
  totalContractualDebtServiceRial:exposureRial,
  next12MonthPrincipalRial:exposureRial,next12MonthInterestRial:0,
  next12MonthContractualDebtServiceRial:exposureRial
 });
 const p=packet({
  unit:'THOUSAND_IRR',
  floating_rate_exposure:{amount:2143410626739,unit:'THOUSAND_IRR',measurement_date:END,...src('مانده تسهیلات با نرخ شناور',23)},
  opening_unrestricted_cash:{amount:50,unit:'THOUSAND_IRR',measurement_date:END,...src('وجه نقد آزاد قابل تخصیص به بدهی',24)},
  scenarios:[{id:'PRECISION',label:'آزمون دقت',ebitda_shock_pct:0,free_cash_flow_shock_pct:0,rate_shock_bps:4786,rollover_rate_pct:100}]
 });
 const result=analyzeDebtStress(risk,p);
 assert.equal(result.status,'STRESS_ANALYSIS_READY_FOR_REVIEW',JSON.stringify(result.errors));
 assert.equal(result.scenarios[0].outputs.incrementalAnnualInterestRial,1025836325957285);
});

test('cash interest included in operating cash flow is deducted once and not added again to liquidity uses',()=>{
 const p=packet({cash_interest_treatment:{status:'INCLUDED_IN_OPERATING_CASH_FLOW',measurement_date:END,...src('بهره پرداختی طبقه‌بندی‌شده در جریان عملیاتی',25)}});
 const result=analyzeDebtStress(debtRisk(),p);
 assert.equal(result.status,'STRESS_ANALYSIS_READY_FOR_REVIEW');
 const output=result.scenarios[0].outputs;
 assert.equal(output.stressedFreeCashFlowRial,118000000);
 assert.equal(output.stressedInterestDueRial,24000000);
 assert.equal(output.liquidityUsesRial,27500000);
 assert.equal(output.liquiditySourcesRial,168000000);
 assert.equal(output.freeCashFlowToDebtServiceProxy,null);
 assert.equal(output.freeCashFlowToDebtServiceStatus,'WITHHELD_INTEREST_ALREADY_INCLUDED_IN_OPERATING_CASH_FLOW');
 assert.equal(output.cashInterestTreatment,'INCLUDED_IN_OPERATING_CASH_FLOW');
});
test('severe rollover and cash-flow shocks surface a funding gap without a default probability',()=>{
 const p=packet({opening_unrestricted_cash:{amount:0,unit:'MILLION_IRR',measurement_date:END,...src('وجه نقد آزاد',24)},
  scenarios:[{id:'SEVERE',label:'عدم تمدید و افت نقدینگی',ebitda_shock_pct:30,free_cash_flow_shock_pct:100,
   rate_shock_bps:500,rollover_rate_pct:0}]});
 const result=analyzeDebtStress(debtRisk(),p);
 assert.equal(result.status,'STRESS_ANALYSIS_READY_FOR_REVIEW');
 const output=result.scenarios[0].outputs;
 assert.equal(output.stressedFreeCashFlowRial,0);
 assert.equal(output.unrefinancedPrincipalRial,110000000);
 assert.ok(output.fundingGapRial>0);
 assert.equal(output.fundingHeadroomRial,0);
});
test('identity, period, hash and unit mismatches fail closed',()=>{
 const risk=debtRisk();
 for(const patch of [{symbol:'فولاد'},{tracing_no:'99999'},{period_end:'1404/12/28'},
  {measurement_date:'1404/12/28'},{document_sha256:'b'.repeat(64)},{unit:'IRR'}]){
  const result=analyzeDebtStress(risk,packet(patch));
  assert.equal(result.status,'INSUFFICIENT_EVIDENCE');
  assert.ok(result.errors.includes('STRESS_PACKET_IDENTITY_PERIOD_OR_UNIT_MISMATCH'));
 }
});
test('floating-rate exposure cannot exceed matched contractual principal and every input needs source provenance',()=>{
 const risk=debtRisk();
 const tooHigh=analyzeDebtStress(risk,packet({floating_rate_exposure:{amount:999999999,unit:'MILLION_IRR',
  measurement_date:END,...src('مانده شناور',23)}}));
 assert.ok(tooHigh.errors.includes('FLOATING_RATE_EXPOSURE_EXCEEDS_DISCLOSED_CONTRACTUAL_PRINCIPAL_OR_RANGE'));
 const noSource=analyzeDebtStress(risk,packet({opening_unrestricted_cash:{amount:50,unit:'MILLION_IRR',measurement_date:END}}));
 assert.ok(noSource.errors.includes('INVALID_OPENING_UNRESTRICTED_CASH_EVIDENCE'));
 const noInterestClass=analyzeDebtStress(risk,packet({cash_interest_treatment:{status:'UNKNOWN',measurement_date:END,...src('طبقه‌بندی بهره',25)}}));
 assert.ok(noInterestClass.errors.includes('CASH_INTEREST_CASH_FLOW_CLASSIFICATION_REQUIRED_WITH_SOURCE'));
});
test('fractional Rial base outputs and supplemental stress amounts fail closed',()=>{
 const fractionalBase=debtRisk();fractionalBase.coverage.ebitdaRial=1.001;
 const baseResult=analyzeDebtStress(fractionalBase,packet());
 assert.equal(baseResult.status,'INSUFFICIENT_EVIDENCE');
 assert.ok(baseResult.errors.includes('MATCHED_EBITDA_FINANCE_COSTS_AND_FREE_CASH_FLOW_REQUIRED'));

 const risk=debtRisk();risk.identity.unit='IRR';
 const fractionalPacket=packet({unit:'IRR',
  floating_rate_exposure:{amount:1.001,unit:'IRR',measurement_date:END,...src('مانده شناور کسری',23)},
  opening_unrestricted_cash:{amount:50,unit:'IRR',measurement_date:END,...src('وجه نقد آزاد',24)}
 });
 const packetResult=analyzeDebtStress(risk,fractionalPacket);
 assert.equal(packetResult.status,'INSUFFICIENT_EVIDENCE');
 assert.ok(packetResult.errors.includes('INVALID_FLOATING_RATE_EXPOSURE_EVIDENCE'));
});

test('invalid, duplicate, excessive and malformed stress assumptions fail closed',()=>{
 const risk=debtRisk();
 const cases=[
  [null],
  [{id:'BAD',label:'bad',ebitda_shock_pct:101,free_cash_flow_shock_pct:0,rate_shock_bps:0,rollover_rate_pct:100}],
  [{id:'DUP',label:'one',ebitda_shock_pct:0,free_cash_flow_shock_pct:0,rate_shock_bps:0,rollover_rate_pct:100},
   {id:'DUP',label:'two',ebitda_shock_pct:0,free_cash_flow_shock_pct:0,rate_shock_bps:0,rollover_rate_pct:100}],
  Array.from({length:13},(_,i)=>({id:'S'+i,label:'scenario',ebitda_shock_pct:0,free_cash_flow_shock_pct:0,rate_shock_bps:0,rollover_rate_pct:100}))
 ];
 for(const scenarios of cases){
  const result=analyzeDebtStress(risk,packet({scenarios}));
  assert.equal(result.status,'INSUFFICIENT_EVIDENCE');
 }
});
test('negative EBITDA and negative free cash flow remain signed and worsen under a shock',()=>{
 const risk=debtRisk();risk.coverage.ebitdaRial=-100000000;risk.coverage.freeCashFlowRial=-50000000;
 const p=packet({scenarios:[{id:'DOWNTURN',label:'افت عمیق',ebitda_shock_pct:20,free_cash_flow_shock_pct:25,rate_shock_bps:100,rollover_rate_pct:50}]});
 const result=analyzeDebtStress(risk,p);
 assert.equal(result.status,'STRESS_ANALYSIS_READY_FOR_REVIEW');
 assert.equal(result.scenarios[0].outputs.stressedEbitdaRial,-120000000);
 assert.equal(result.scenarios[0].outputs.stressedFreeCashFlowRial,-62500000);
});
test('interim reporting periods are not annualized into a twelve-month stress base',()=>{
 const risk=debtRisk();risk.coverage.fullYearPeriod=false;
 const result=analyzeDebtStress(risk,packet());
 assert.ok(result.errors.includes('MATCHED_FULL_YEAR_PERIOD_REQUIRED_NO_ANNUALIZATION'));
});
test('re-derives full-year eligibility from the report dates instead of trusting a supplied flag',()=>{
 const risk=debtRisk();
 const interimEnd='1404/06/31';
 const duration=marketOrdinal(interimEnd)-marketOrdinal('1404/01/01')+1;
 assert.equal(duration,186);
 risk.identity.periodEnd=interimEnd;
 risk.coverage.fullYearPeriod=true;
 risk.coverage.periodDurationDays=duration;
 const p=packet();
 p.period_end=interimEnd;
 p.measurement_date=interimEnd;
 p.floating_rate_exposure.measurement_date=interimEnd;
 p.opening_unrestricted_cash.measurement_date=interimEnd;
 p.cash_interest_treatment.measurement_date=interimEnd;
 const result=analyzeDebtStress(risk,p);
 assert.equal(result.status,'INSUFFICIENT_EVIDENCE');
 assert.ok(result.errors.includes('MATCHED_FULL_YEAR_PERIOD_REQUIRED_NO_ANNUALIZATION'));
});

test('base evidence must be fully ready and include a positive contractual service schedule',()=>{
 const risk=debtRisk();risk.status='PARTIAL_EVIDENCE';
 assert.ok(analyzeDebtStress(risk,packet()).errors.includes('BASE_DEBT_RISK_REVIEW_NOT_READY'));
 const missing=debtRisk();missing.coverage.freeCashFlowRial=null;
 assert.ok(analyzeDebtStress(missing,packet()).errors.includes('MATCHED_EBITDA_FINANCE_COSTS_AND_FREE_CASH_FLOW_REQUIRED'));
});
test('module contains no network, persistent storage, probabilities or automated trading hooks',()=>{
 const code=require('node:fs').readFileSync(require.resolve('../debt-stress-analysis-v1.js'),'utf8');
 assert.doesNotMatch(code,/fetch\(|XMLHttpRequest|sendBeacon|localStorage|sessionStorage|probability|expectedLoss|placeOrder|tradeSignal/);
});

test('stress rejects inconsistent principal, interest and contractual service summaries',()=>{
 for(const patch of [
  {next12MonthContractualDebtServiceRial:1},
  {totalContractualDebtServiceRial:1},
  {next12MonthPrincipalRial:500000000,next12MonthContractualDebtServiceRial:522000000},
  {next12MonthInterestRial:100000000,next12MonthContractualDebtServiceRial:210000000}
 ]){
  const risk=debtRisk();Object.assign(risk.maturitySchedule,patch);
  const result=analyzeDebtStress(risk,packet());
  assert.equal(result.status,'INSUFFICIENT_EVIDENCE');
  assert.ok(result.errors.includes('CONTRACTUAL_DEBT_SERVICE_TOTALS_INCONSISTENT'));
  assert.deepEqual(result.scenarios,[]);
 }
});
test('large already-scaled rial balances within the safe range do not fail a raw-input scale limit',()=>{
 const risk=debtRisk(),factor=100000;
 for(const key of ['totalPrincipalRial','totalInterestRial','totalContractualDebtServiceRial','next12MonthPrincipalRial','next12MonthInterestRial','next12MonthContractualDebtServiceRial'])risk.maturitySchedule[key]*=factor;
 for(const key of ['ebitdaRial','financeCostsRial','freeCashFlowRial'])risk.coverage[key]*=factor;
 const result=analyzeDebtStress(risk,packet());
 assert.equal(result.status,'STRESS_ANALYSIS_READY_FOR_REVIEW',JSON.stringify(result.errors));
 assert.equal(result.base.next12MonthContractualDebtServiceRial,13200000000000);
 assert.equal(result.scenarios[0].outputs.stressedNext12MonthDebtServiceRial,13200002000000);
});
test('unsafe aggregate contractual service is rejected before scenario arithmetic',()=>{
 const risk=debtRisk();
 Object.assign(risk.maturitySchedule,{totalPrincipalRial:5000000000000000,totalInterestRial:5000000000000000,totalContractualDebtServiceRial:10000000000000000});
 const result=analyzeDebtStress(risk,packet());
 assert.equal(result.status,'INSUFFICIENT_EVIDENCE');
 assert.ok(result.errors.includes('VALID_TOTAL_CONTRACTUAL_DEBT_SERVICE_REQUIRED'));
 assert.deepEqual(result.scenarios,[]);
});


test('matching invalid base and stress hashes or Persian dates are rejected independently',()=>{
 const badHash=debtRisk();badHash.identity.documentSha256='not-a-hash';
 const invalidHash=analyzeDebtStress(badHash,packet({document_sha256:'not-a-hash'}));
 assert.equal(invalidHash.status,'INSUFFICIENT_EVIDENCE');assert.deepEqual(invalidHash.scenarios,[]);
 for(const date of ['bad','1404/13/01','1404/07/31','1404/12/30']){
  const risk=debtRisk();risk.identity.periodEnd=date;
  const p=packet({period_end:date,measurement_date:date});
  for(const key of ['floating_rate_exposure','opening_unrestricted_cash','cash_interest_treatment'])p[key].measurement_date=date;
  const result=analyzeDebtStress(risk,p);
  assert.equal(result.status,'INSUFFICIENT_EVIDENCE');assert.deepEqual(result.scenarios,[]);
 }
 assert.equal(analyzeDebtStress(debtRisk(),packet({document_sha256:'A'.repeat(64)})).status,'STRESS_ANALYSIS_READY_FOR_REVIEW');
});

test('stress packet accepts role-mapped XLSX cells and retains source references in the result',()=>{
 const p=packet();
 p.floating_rate_exposure=xlsxSource(p.floating_rate_exposure,['amount'],2);
 p.opening_unrestricted_cash=xlsxSource(p.opening_unrestricted_cash,['amount'],3);
 p.cash_interest_treatment=xlsxSource(p.cash_interest_treatment,[],4);
 const result=analyzeDebtStress(debtRisk(),p);
 assert.equal(result.status,'STRESS_ANALYSIS_READY_FOR_REVIEW',JSON.stringify(result.errors));
 assert.deepEqual(result.base.sourceReferences,{
  floatingRateExposure:{row:'مانده تسهیلات با نرخ شناور',sheetIndex:1,sheetName:'یادداشت تنش',labelCell:'A2',valueCells:{amount:'B2'}},
  openingUnrestrictedCash:{row:'وجه نقد آزاد قابل تخصیص به بدهی',sheetIndex:1,sheetName:'یادداشت تنش',labelCell:'A3',valueCells:{amount:'B3'}},
  cashInterestTreatment:{row:'طبقه‌بندی بهره پرداختی در صورت جریان وجوه نقد',sheetIndex:1,sheetName:'یادداشت تنش',labelCell:'A4',valueCells:{}}
 });
});
test('stress packet rejects malformed XLSX cell roles and mixed source locations',()=>{
 const p=packet();
 p.floating_rate_exposure=xlsxSource(p.floating_rate_exposure,['amount'],2);
 p.floating_rate_exposure.source_value_cells.amount='B3';
 const result=analyzeDebtStress(debtRisk(),p);
 assert.equal(result.status,'INSUFFICIENT_EVIDENCE');
 assert.ok(result.errors.includes('INVALID_FLOATING_RATE_EXPOSURE_EVIDENCE'));
});


test('fractional percentage shocks and rollover produce only whole safe Rials',()=>{
 const risk=debtRisk();
 risk.coverage.ebitdaRial=500000001;
 risk.coverage.freeCashFlowRial=150000001;
 Object.assign(risk.maturitySchedule,{
  totalPrincipalRial:475000001,totalContractualDebtServiceRial:569000001,
  next12MonthPrincipalRial:110000001,next12MonthContractualDebtServiceRial:132000001
 });
 const p=packet({scenarios:[{
  id:'FRACTIONAL',label:'شوک اعشاری',ebitda_shock_pct:33.3333,
  free_cash_flow_shock_pct:12.3457,rate_shock_bps:200,rollover_rate_pct:33.3333
 }]});
 const result=analyzeDebtStress(risk,p);
 assert.equal(result.status,'STRESS_ANALYSIS_READY_FOR_REVIEW',JSON.stringify(result.errors));
 const out=result.scenarios[0].outputs;
 assert.equal(out.stressedEbitdaRial,333333501);
 assert.equal(out.stressedFreeCashFlowRial,131481451);
 assert.equal(out.unrefinancedPrincipalRial,73333371);
 assert.equal(out.refinancedPrincipalAssumedRial,36666630);
 assert.equal(out.stressedNext12MonthDebtServiceRial,134000001);
 assert.equal(out.stressedInterestDueRial,24000000);
 assert.equal(out.liquiditySourcesRial,181481451);
 assert.equal(out.liquidityUsesRial,97333371);
 assert.equal(out.liquidityHeadroomRial,84148080);
 for(const key of [
  'stressedEbitdaRial','incrementalAnnualInterestRial','stressedFinanceCostsRial',
  'stressedFreeCashFlowRial','stressedNext12MonthDebtServiceRial','refinancedPrincipalAssumedRial',
  'unrefinancedPrincipalRial','stressedInterestDueRial','liquiditySourcesRial','liquidityUsesRial',
  'liquidityHeadroomRial','fundingGapRial','fundingHeadroomRial'
 ])assert.equal(Number.isSafeInteger(out[key]),true,key);
});

test('half-Rial scenario amounts round half-up and excessive percentage precision is rejected',()=>{
 const risk=debtRisk();
 risk.coverage.ebitdaRial=500000;
 risk.coverage.freeCashFlowRial=500000;
 Object.assign(risk.maturitySchedule,{
  totalPrincipalRial:500000,totalInterestRial:0,totalContractualDebtServiceRial:500000,
  next12MonthPrincipalRial:500000,next12MonthInterestRial:0,next12MonthContractualDebtServiceRial:500000
 });
 const p=packet({scenarios:[{
  id:'HALF_RIAL',label:'نیم ریال',ebitda_shock_pct:0.0001,
  free_cash_flow_shock_pct:0.0001,rate_shock_bps:0,rollover_rate_pct:99.9999
 }]});
 p.floating_rate_exposure.amount=0.001;
 const rounded=analyzeDebtStress(risk,p);
 assert.equal(rounded.status,'STRESS_ANALYSIS_READY_FOR_REVIEW',JSON.stringify(rounded.errors));
 const out=rounded.scenarios[0].outputs;
 assert.equal(out.stressedEbitdaRial,499999);
 assert.equal(out.stressedFreeCashFlowRial,499999);
 assert.equal(out.unrefinancedPrincipalRial,1);
 assert.equal(out.refinancedPrincipalAssumedRial,499999);
 for(const value of [
  out.stressedEbitdaRial,out.stressedFreeCashFlowRial,out.unrefinancedPrincipalRial,
  out.refinancedPrincipalAssumedRial,out.liquidityHeadroomRial
 ])assert.equal(Number.isSafeInteger(value),true);

 const invalid=analyzeDebtStress(debtRisk(),packet({scenarios:[{
  id:'TOO_PRECISE',label:'دقت بیش از حد',ebitda_shock_pct:10.00001,
  free_cash_flow_shock_pct:10,rate_shock_bps:0,rollover_rate_pct:50
 }]}));
 assert.equal(invalid.status,'INSUFFICIENT_EVIDENCE');
 assert.ok(invalid.errors.includes('INVALID_OR_DUPLICATE_STRESS_SCENARIO'));
 assert.deepEqual(invalid.scenarios,[]);
});
