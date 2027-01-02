'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {analyzeDebtRisk,BUCKETS,INSTRUMENTS}=require('../debt-risk-analysis-v1.js');
const {calculateFinancialRatios}=require('../fundamental-evidence.js');
const END='1404/12/29';
function source(extra={}){return {source_row:'یادداشت تسهیلات و تعهدات',source_page:18,...extra};}
function base(){
 return {symbol:'ونوين',tracing_no:'12345',letter_serial:'12345',
  report_url:'https://www.codal.ir/Reports/Decision.aspx?LetterSerial=12345',
  publication_date:'1405/01/20',period_start:'1404/01/01',period_end:END,unit:'MILLION_IRR',
  audit_status:'UNAUDITED',assurance_conclusion:'UNKNOWN',statement_basis:'STANDALONE',
  document_sha256:'a'.repeat(64),original_document_read:true,
  fields:{
   total_assets:{amount:2000,measurement_date:END,source_row:'جمع دارایی‌ها',source_page:3},
   total_liabilities:{amount:1000,measurement_date:END,source_row:'جمع بدهی‌ها',source_page:3},
   equity:{amount:1000,measurement_date:END,source_row:'حقوق مالکانه',source_page:3},
   current_assets:{amount:500,measurement_date:END,source_row:'دارایی جاری',source_page:3},
   current_liabilities:{amount:300,measurement_date:END,source_row:'بدهی جاری',source_page:3},
   finance_costs:{amount:50,reported_amount:-50,sign_convention:'EXPENSE_POSITIVE',source_row:'هزینه‌های مالی',source_page:8},
   operating_cash_flow:{amount:200,source_row:'جریان نقد عملیاتی',source_page:10},
   capital_expenditures_ppe:{amount:50,reported_amount:-50,sign_convention:'OUTFLOW_POSITIVE',source_row:'خرید دارایی ثابت',source_page:10}
  }};
}
function maturityRows({zeroService=false}={}){
 const values={
  BORROWINGS:{WITHIN_1_YEAR:[zeroService?0:100,zeroService?0:20],'1_TO_2_YEARS':[80,15],'2_TO_5_YEARS':[200,40],OVER_5_YEARS:[50,10]},
  LEASES:{WITHIN_1_YEAR:[zeroService?0:10,zeroService?0:2],'1_TO_2_YEARS':[10,2],'2_TO_5_YEARS':[20,4],OVER_5_YEARS:[5,1]}
 };
 return INSTRUMENTS.flatMap(instrument=>BUCKETS.map(bucket=>({
  instrument_type:instrument,bucket,principal_amount:values[instrument][bucket][0],
  interest_amount:values[instrument][bucket][1],unit:'MILLION_IRR',measurement_date:END,
  ...source({source_row:'جدول سررسید '+instrument+' '+bucket})
 })));
}
function evidence(overrides={}){
 return {schema:'sahamban.debt-risk-evidence.v1',symbol:'ونوين',tracing_no:'12345',
  period_start:'1404/01/01',period_end:END,measurement_date:END,
  document_sha256:'a'.repeat(64),unit:'MILLION_IRR',
  maturity_schedule:{status:'COMPLETE',rows:maturityRows()},
  ebitda:{amount:500,unit:'MILLION_IRR',period_start:'1404/01/01',period_end:END,...source({source_row:'EBITDA گزارش‌شده',source_page:7})},
  contingency_disclosure:{status:'ITEMS_DISCLOSED'},
  contingent_liabilities:[
   {category:'TAX_DISPUTE',amount_basis:'MAXIMUM_EXPOSURE',amount:70,provision_amount:20,status:'DISPUTED',
    unit:'MILLION_IRR',measurement_date:END,...source({source_row:'اختلاف مالیاتی',source_page:20})},
   {category:'GUARANTEE_ISSUED',amount_basis:'MAXIMUM_EXPOSURE',amount:30,status:'OUTSTANDING',
    unit:'MILLION_IRR',measurement_date:END,...source({source_row:'ضمانت‌نامه صادره',source_page:21})}
  ],
  collateral_disclosure:{status:'ITEMS_DISCLOSED'},
  collateral:[{collateral_type:'PROPERTY',carrying_amount:300,secured_obligation_amount:200,
   unit:'MILLION_IRR',measurement_date:END,...source({source_row:'وثیقه ملکی',source_page:22})}],
  ...overrides};
}
function xlsxSource(row,roles,rowNumber,sheetIndex=1){
 const result={...row,source_sheet_index:sheetIndex,source_sheet_name:'یادداشت تسهیلات',source_label_cell:'A'+rowNumber,source_value_cells:{}};
 delete result.source_page;
 roles.forEach((role,index)=>{result.source_value_cells[role]=String.fromCharCode(66+index)+rowNumber;});
 return result;
}
function ready(){
 const data=base();data.debt_risk_evidence=evidence();
 const ratios=calculateFinancialRatios(data,'ونوين');
 assert.equal(ratios.status,'FINANCIAL_RATIOS_READY_FOR_REVIEW');
 return {data,ratios};
}
test('complete matched-period evidence calculates maturity buckets, EBITDA cost coverage and FCF debt-service proxy',()=>{
 const {data,ratios}=ready();
 const result=analyzeDebtRisk(data,'ونوين',ratios);
 assert.equal(result.status,'READY_FOR_REVIEW',JSON.stringify(result.errors));
 assert.equal(result.identity.tracingNo,'12345');
 assert.equal(result.identity.unit,'MILLION_IRR');
 assert.equal(result.maturitySchedule.status,'COMPLETE');
 assert.equal(result.maturitySchedule.next12MonthPrincipalRial,110000000);
 assert.equal(result.maturitySchedule.next12MonthInterestRial,22000000);
 assert.equal(result.maturitySchedule.next12MonthContractualDebtServiceRial,132000000);
 assert.equal(result.maturitySchedule.totalPrincipalRial,475000000);
 assert.equal(result.maturitySchedule.totalInterestRial,94000000);
 assert.ok(Math.abs(result.maturitySchedule.next12MonthPrincipalSharePct-(110/475*100))<1e-10);
 assert.equal(result.coverage.ebitdaRial,500000000);
 assert.equal(result.coverage.financeCostsRial,50000000);
 assert.equal(result.coverage.ebitdaToFinanceCostsProxy,10);
 assert.equal(result.coverage.freeCashFlowRial,150000000);
 assert.equal(result.coverage.periodDurationDays,365);
 assert.equal(result.coverage.fullYearPeriod,true);
 assert.ok(Math.abs(result.coverage.freeCashFlowToNext12MonthDebtServiceProxy-(150/132))<1e-12);
});
test('partial maturity disclosure remains partial and cannot produce a debt-service coverage proxy',()=>{
 const {data,ratios}=ready();
 data.debt_risk_evidence.maturity_schedule={status:'PARTIAL',rows:maturityRows().slice(0,2)};
 const result=analyzeDebtRisk(data,'ونوين',ratios);
 assert.equal(result.status,'PARTIAL_EVIDENCE');
 assert.equal(result.maturitySchedule.totalPrincipalRial,null);
 assert.equal(result.maturitySchedule.totalInterestRial,null);
 assert.equal(result.maturitySchedule.next12MonthContractualDebtServiceRial,null);
 assert.ok(result.maturitySchedule.disclosedPrincipalRial>0);
 assert.equal(result.coverage.freeCashFlowToNext12MonthDebtServiceProxy,null);
 assert.ok(result.missingInputs.includes('COMPLETE_CONTRACTUAL_MATURITY_SCHEDULE'));
});
test('unmatched issuer, tracing number, document hash, reporting period or unit fails closed',()=>{
 for(const patch of [
  {symbol:'فولاد'},{tracing_no:'99999'},{document_sha256:'b'.repeat(64)},
  {period_end:'1404/12/28'},{unit:'IRR'}
 ]){
  const {data,ratios}=ready();data.debt_risk_evidence={...data.debt_risk_evidence,...patch};
  const result=analyzeDebtRisk(data,'ونوين',ratios);
  assert.equal(result.status,'INSUFFICIENT_EVIDENCE');
  assert.ok(result.errors.includes('DEBT_RISK_DOCUMENT_IDENTITY_OR_PERIOD_MISMATCH'));
 }
});
test('maturity rows require exact closing dates, unique buckets and nonnegative source-traceable amounts',()=>{
 const cases=[
  rows=>{rows[0].measurement_date='1404/12/28';},
  rows=>{rows[0].principal_amount=-1;},
  rows=>{rows[1].bucket=rows[0].bucket;rows[1].instrument_type=rows[0].instrument_type;},
  rows=>{rows.pop();}
 ];
 for(const mutate of cases){
  const {data,ratios}=ready();const rows=data.debt_risk_evidence.maturity_schedule.rows.slice();mutate(rows);
  data.debt_risk_evidence.maturity_schedule={status:'COMPLETE',rows};
  const result=analyzeDebtRisk(data,'ونوين',ratios);
  assert.equal(result.status,'INSUFFICIENT_EVIDENCE');
 }
});
test('maturity schedule rejects reused source references across distinct PDF and XLSX rows',()=>{
 const pdf=ready(),pdfRows=pdf.data.debt_risk_evidence.maturity_schedule.rows;
 pdfRows[1].source_row=pdfRows[0].source_row;
 pdfRows[1].source_page=pdfRows[0].source_page;
 const pdfResult=analyzeDebtRisk(pdf.data,'ونوين');
 assert.equal(pdfResult.status,'INSUFFICIENT_EVIDENCE');
 assert.ok(pdfResult.errors.includes('DUPLICATE_MATURITY_SCHEDULE_SOURCE_REFERENCE'));

 const xlsx=ready(),xlsxEvidence=xlsx.data.debt_risk_evidence;
 xlsxEvidence.maturity_schedule.rows=xlsxEvidence.maturity_schedule.rows.map((row,index)=>
  xlsxSource(row,['principal_amount','interest_amount'],index+2));
 const first=xlsxEvidence.maturity_schedule.rows[0];
 xlsxEvidence.maturity_schedule.rows[1]={
  ...xlsxEvidence.maturity_schedule.rows[1],source_row:'برچسب متفاوت اما سلول‌های مبلغ تکراری',
  source_label_cell:first.source_label_cell,source_value_cells:{...first.source_value_cells}
 };
 const xlsxResult=analyzeDebtRisk(xlsx.data,'ونوين');
 assert.equal(xlsxResult.status,'INSUFFICIENT_EVIDENCE');
 assert.ok(xlsxResult.errors.includes('DUPLICATE_MATURITY_SCHEDULE_SOURCE_REFERENCE'));
});
test('maturity schedule rejects partially reused XLSX value cells',()=>{
 const {data}=ready();
 const rows=data.debt_risk_evidence.maturity_schedule.rows.map((row,index)=>
  xlsxSource(row,['principal_amount','interest_amount'],index+2));
 const first=rows[0],second=rows[1];
 second.source_label_cell='D2';
 second.source_value_cells={principal_amount:first.source_value_cells.principal_amount,interest_amount:'E2'};
 second.source_row='ردیف مستقل با سلول مبلغ مشترک';
 data.debt_risk_evidence.maturity_schedule.rows=rows;
 const result=analyzeDebtRisk(data,'ونوين');
 assert.equal(result.status,'INSUFFICIENT_EVIDENCE');
 assert.ok(result.errors.includes('DUPLICATE_MATURITY_SCHEDULE_SOURCE_REFERENCE'));
});

test('supplemental debt amounts must resolve to whole safe Rials for their declared unit',()=>{
 const {data}=ready();data.unit='IRR';
 const e=data.debt_risk_evidence;e.unit='IRR';
 e.maturity_schedule.rows.forEach(row=>row.unit='IRR');
 e.ebitda.unit='IRR';
 e.contingent_liabilities.forEach(row=>row.unit='IRR');
 e.collateral.forEach(row=>row.unit='IRR');
 e.maturity_schedule.rows[0].principal_amount=1.001;
 const result=analyzeDebtRisk(data,'ونوين');
 assert.equal(result.status,'INSUFFICIENT_EVIDENCE');
 assert.ok(result.errors.includes('INVALID_OR_DUPLICATE_MATURITY_SCHEDULE_ROW'));
});

test('contingency and collateral items reject reused source references',()=>{
 const contingency=ready();
 const rows=contingency.data.debt_risk_evidence.contingent_liabilities;
 rows[1].source_row=rows[0].source_row;rows[1].source_page=rows[0].source_page;
 const contingencyResult=analyzeDebtRisk(contingency.data,'ونوين');
 assert.ok(contingencyResult.errors.includes('DUPLICATE_CONTINGENT_LIABILITY_SOURCE_REFERENCE'));

 const collateral=ready();
 const row={...collateral.data.debt_risk_evidence.collateral[0]};
 collateral.data.debt_risk_evidence.collateral.push({...row});
 const collateralResult=analyzeDebtRisk(collateral.data,'ونوين');
 assert.ok(collateralResult.errors.includes('DUPLICATE_COLLATERAL_SOURCE_REFERENCE'));
});
test('partial and missing EBITDA or finance costs do not become zero coverage',()=>{
 const {data,ratios}=ready();delete data.debt_risk_evidence.ebitda;delete data.fields.finance_costs;
 const coreRatios=calculateFinancialRatios(data,'ونوين');
 const result=analyzeDebtRisk(data,'ونوين',coreRatios);
 assert.equal(result.status,'PARTIAL_EVIDENCE');
 assert.equal(result.coverage.ebitdaToFinanceCostsProxy,null);
 assert.ok(result.missingInputs.includes('EBITDA_WITH_MATCHED_PERIOD_AND_SOURCE'));
 assert.ok(result.missingInputs.includes('FINANCE_COSTS'));
});
test('contingencies are itemized without netting provisions or inventing a probability-weighted total',()=>{
 const {data,ratios}=ready();
 const result=analyzeDebtRisk(data,'ونوين',ratios);
 assert.equal(result.contingencies.status,'ITEMS_DISCLOSED');
 assert.equal(result.contingencies.items.length,2);
 assert.equal(result.contingencies.items[0].amountRial,70000000);
 assert.equal(result.contingencies.items[0].provisionRial,20000000);
 assert.equal(result.contingencies.items[0].status,'DISPUTED');
 assert.equal(Object.hasOwn(result.contingencies,'netExposureRial'),false);
 assert.equal(Object.hasOwn(result.contingencies,'expectedLossRial'),false);
});
test('an explicit no-contingency statement requires a dated source and is not inferred from an empty list',()=>{
 const {data,ratios}=ready();
 data.debt_risk_evidence.contingency_disclosure={status:'NONE_DISCLOSED',measurement_date:END,...source({source_row:'طبق یادداشت، تعهد احتمالی گزارش نشده است',source_page:20})};
 data.debt_risk_evidence.contingent_liabilities=[];
 const result=analyzeDebtRisk(data,'ونوين',ratios);
 assert.equal(result.contingencies.status,'NONE_DISCLOSED');
 assert.equal(result.contingencies.items.length,0);
 const bad={...data,debt_risk_evidence:{...data.debt_risk_evidence,
  contingency_disclosure:{status:'NONE_DISCLOSED'},contingent_liabilities:[]}};
 assert.ok(analyzeDebtRisk(bad,'ونوين',ratios).errors.includes('NONE_DISCLOSED_CONTINGENCY_REQUIRES_DATED_SOURCE_REFERENCE'));
});
test('not-assessed contingency and collateral disclosures remain explicit gaps',()=>{
 const {data,ratios}=ready();
 data.debt_risk_evidence.contingency_disclosure={status:'NOT_ASSESSED'};
 data.debt_risk_evidence.contingent_liabilities=[];
 data.debt_risk_evidence.collateral_disclosure={status:'NOT_ASSESSED'};
 data.debt_risk_evidence.collateral=[];
 const result=analyzeDebtRisk(data,'ونوين',ratios);
 assert.equal(result.status,'PARTIAL_EVIDENCE');
 assert.ok(result.missingInputs.includes('CONTINGENT_LIABILITY_DISCLOSURE_REVIEW'));
 assert.ok(result.missingInputs.includes('COLLATERAL_AND_PLEDGED_ASSET_DISCLOSURE_REVIEW'));
});
test('collateral coverage is a per-item carrying-value proxy, not a recovery valuation',()=>{
 const {data,ratios}=ready();
 const result=analyzeDebtRisk(data,'ونوين',ratios);
 assert.equal(result.collateral.items.length,1);
 assert.equal(result.collateral.items[0].carryingAmountRial,300000000);
 assert.equal(result.collateral.items[0].securedObligationRial,200000000);
 assert.equal(result.collateral.items[0].coverageProxy,1.5);
});
test('zero next-year service and non-annual periods never create a fabricated coverage ratio',()=>{
 const {data,ratios}=ready();
 data.debt_risk_evidence.maturity_schedule.rows=maturityRows({zeroService:true});
 let result=analyzeDebtRisk(data,'ونوين',ratios);
 assert.equal(result.coverage.freeCashFlowToNext12MonthDebtServiceProxy,null);
 assert.ok(result.missingInputs.includes('POSITIVE_NEXT_12_MONTH_CONTRACTUAL_DEBT_SERVICE'));
 const sixMonth=base();sixMonth.period_start='1404/01/01';sixMonth.period_end='1404/06/31';
 for(const metric of ['total_assets','total_liabilities','current_assets','current_liabilities','equity'])sixMonth.fields[metric].measurement_date='1404/06/31';
 sixMonth.debt_risk_evidence=evidence({period_end:'1404/06/31',measurement_date:'1404/06/31',
  maturity_schedule:{status:'COMPLETE',rows:maturityRows().map(row=>({...row,measurement_date:'1404/06/31'}))},
  ebitda:{...evidence().ebitda,period_end:'1404/06/31'},
  contingent_liabilities:evidence().contingent_liabilities.map(row=>({...row,measurement_date:'1404/06/31'})),
  collateral:evidence().collateral.map(row=>({...row,measurement_date:'1404/06/31'}))});
 const sixRatios=calculateFinancialRatios(sixMonth,'ونوين');
 result=analyzeDebtRisk(sixMonth,'ونوين',sixRatios);
 assert.equal(result.coverage.fullYearPeriod,false);
 assert.equal(result.coverage.freeCashFlowToNext12MonthDebtServiceProxy,null);
 assert.ok(result.missingInputs.includes('MATCHED_FULL_YEAR_CASH_FLOW_PERIOD'));
});
test('an explicitly unprovided maturity schedule returns null totals rather than zero debt',()=>{
 const {data,ratios}=ready();
 data.debt_risk_evidence.maturity_schedule={status:'NOT_PROVIDED',rows:[]};
 const result=analyzeDebtRisk(data,'ونوين',ratios);
 assert.equal(result.status,'PARTIAL_EVIDENCE');
 assert.equal(result.maturitySchedule.status,'NOT_PROVIDED');
 assert.equal(result.maturitySchedule.totalPrincipalRial,null);
 assert.equal(result.maturitySchedule.totalInterestRial,null);
 assert.equal(result.maturitySchedule.next12MonthContractualDebtServiceRial,null);
 const invalid={...data,debt_risk_evidence:{...data.debt_risk_evidence,maturity_schedule:{status:'NOT_PROVIDED',rows:'missing'}}};
 assert.ok(analyzeDebtRisk(invalid,'ونوين',ratios).errors.includes('INVALID_MATURITY_SCHEDULE_ROWS'));
});
test('missing supplementary evidence is reported as not provided, never as zero exposure',()=>{
 const data=base(),ratios=calculateFinancialRatios(data,'ونوين');
 const result=analyzeDebtRisk(data,'ونوين',ratios);
 assert.equal(result.status,'NOT_PROVIDED');
 assert.equal(result.maturitySchedule,null);
 assert.equal(result.contingencies.status,'NOT_ASSESSED');
 assert.equal(result.collateral.status,'NOT_ASSESSED');
});

test('debt coverage derives free cash flow from the current report, not a foreign ratio packet',()=>{
 const {data}=ready();
 const other=base();
 other.symbol='فولاد';
 other.document_sha256='b'.repeat(64);
 other.fields.operating_cash_flow.amount=950;
 const foreign=calculateFinancialRatios(other,'فولاد');
 assert.equal(foreign.cashFlowQuality.freeCashFlowRial,900000000);
 const actual=analyzeDebtRisk(data,'ونوين',foreign);
 assert.equal(actual.status,'READY_FOR_REVIEW');
 assert.equal(actual.coverage.freeCashFlowRial,150000000);
 assert.ok(Math.abs(actual.coverage.freeCashFlowToNext12MonthDebtServiceProxy-(150/132))<1e-12);
 assert.deepEqual(analyzeDebtRisk(data,'ونوين').coverage,actual.coverage);
});
test('stale or fabricated ratios cannot fill a missing source cash-flow row',()=>{
 const {data,ratios}=ready();
 delete data.fields.operating_cash_flow;
 const result=analyzeDebtRisk(data,'ونوين',ratios);
 assert.equal(result.coverage.freeCashFlowRial,null);
 assert.equal(result.coverage.freeCashFlowToNext12MonthDebtServiceProxy,null);
 assert.ok(result.missingInputs.includes('FREE_CASH_FLOW_FROM_MATCHED_FINANCIAL_PERIOD'));
});
test('changed source cash-flow values override cached ratios for the same report',()=>{
 const {data,ratios}=ready();
 data.fields.operating_cash_flow.amount=20;
 const result=analyzeDebtRisk(data,'ونوين',ratios);
 assert.equal(result.coverage.freeCashFlowRial,-30000000);
 assert.ok(Math.abs(result.coverage.freeCashFlowToNext12MonthDebtServiceProxy-(-30/132))<1e-12);
});

test('contractual maturity rejects a single combined principal and interest amount beyond the safe range',()=>{
 const {data}=ready();
 const rows=data.debt_risk_evidence.maturity_schedule.rows;
 rows[0].principal_amount=5000000000;
 rows[0].interest_amount=5000000000;
 const result=analyzeDebtRisk(data,'ونوين');
 assert.equal(result.status,'INSUFFICIENT_EVIDENCE');
 assert.ok(result.errors.includes('MATURITY_SCHEDULE_AMOUNT_OUT_OF_RANGE'));
});
test('combined maturity totals beyond safe range are rejected even when each row and each separate total is safe',()=>{
 for(const status of ['COMPLETE','PARTIAL']){
  const {data}=ready();
  const rows=data.debt_risk_evidence.maturity_schedule.rows.map(row=>({...row,principal_amount:0,interest_amount:0}));
  for(const index of [0,1]){rows[index].principal_amount=3000000000;rows[index].interest_amount=3000000000;}
  data.debt_risk_evidence.maturity_schedule={status,rows:status==='COMPLETE'?rows:rows.slice(0,2)};
  const result=analyzeDebtRisk(data,'ونوين');
  assert.equal(result.status,'INSUFFICIENT_EVIDENCE');
  assert.ok(result.errors.includes('MATURITY_SCHEDULE_TOTAL_OUT_OF_RANGE'));
 }
});
test('large combined maturity service inside safe range remains reviewable',()=>{
 const {data}=ready();
 const rows=data.debt_risk_evidence.maturity_schedule.rows.map(row=>({...row,principal_amount:0,interest_amount:0}));
 rows[0].principal_amount=4000000000;rows[0].interest_amount=4000000000;
 data.debt_risk_evidence.maturity_schedule={status:'COMPLETE',rows};
 const result=analyzeDebtRisk(data,'ونوين');
 assert.equal(result.status,'READY_FOR_REVIEW',JSON.stringify(result.errors));
 assert.equal(result.maturitySchedule.totalContractualDebtServiceRial,8000000000000000);
});

test('supplementary debt evidence accepts exact role-mapped XLSX cells and preserves their provenance',()=>{
 const {data}=ready(),e=data.debt_risk_evidence;
 e.maturity_schedule.rows=e.maturity_schedule.rows.map((row,index)=>xlsxSource(row,['principal_amount','interest_amount'],index+2));
 e.ebitda=xlsxSource(e.ebitda,['amount'],12);
 e.contingent_liabilities=e.contingent_liabilities.map((row,index)=>xlsxSource(row,
  row.provision_amount===undefined?['amount']:['amount','provision_amount'],14+index));
 e.collateral=e.collateral.map((row,index)=>xlsxSource(row,['carrying_amount','secured_obligation_amount'],18+index));
 const result=analyzeDebtRisk(data,'ونوين');
 assert.equal(result.status,'READY_FOR_REVIEW',JSON.stringify(result.errors));
 assert.deepEqual(result.maturitySchedule.rows[0].source,{row:'جدول سررسید BORROWINGS WITHIN_1_YEAR',
  sheetIndex:1,sheetName:'یادداشت تسهیلات',labelCell:'A2',
  valueCells:{principal_amount:'B2',interest_amount:'C2'}});
 assert.deepEqual(result.coverage.ebitdaSource,{row:'EBITDA گزارش‌شده',sheetIndex:1,
  sheetName:'یادداشت تسهیلات',labelCell:'A12',valueCells:{amount:'B12'}});
 assert.equal(result.contingencies.items[0].source.valueCells.provision_amount,'C14');
 assert.equal(result.collateral.items[0].source.valueCells.secured_obligation_amount,'C18');
});
test('XLSX NONE_DISCLOSED evidence requires one label cell and no numeric role cells',()=>{
 const {data}=ready(),e=data.debt_risk_evidence;
 e.contingency_disclosure=xlsxSource({status:'NONE_DISCLOSED',measurement_date:END,
  source_row:'طبق یادداشت، تعهد احتمالی گزارش نشده است'},[],25);
 e.contingent_liabilities=[];
 e.collateral_disclosure=xlsxSource({status:'NONE_DISCLOSED',measurement_date:END,
  source_row:'طبق یادداشت، وثیقه‌ای افشا نشده است'},[],26);
 e.collateral=[];
 const result=analyzeDebtRisk(data,'ونوين');
 assert.equal(result.status,'READY_FOR_REVIEW',JSON.stringify(result.errors));
 assert.equal(result.contingencies.status,'NONE_DISCLOSED');
 assert.equal(result.collateral.status,'NONE_DISCLOSED');
});
test('XLSX debt evidence rejects mixed PDF/XLSX, duplicate, cross-row, missing and extra role cells',()=>{
 const mutations=[
  row=>{row.source_page=18;},
  row=>{row.source_value_cells.interest_amount='C99';},
  row=>{row.source_value_cells.interest_amount='B2';},
  row=>{delete row.source_value_cells.interest_amount;},
  row=>{row.source_value_cells.unexpected='D2';},
  row=>{row.source_sheet_index=21;},
  row=>{row.source_value_cells.principal_amount='XFE2';}
 ];
 for(const mutate of mutations){
  const {data}=ready(),row=xlsxSource(data.debt_risk_evidence.maturity_schedule.rows[0],
   ['principal_amount','interest_amount'],2);
  mutate(row);data.debt_risk_evidence.maturity_schedule.rows[0]=row;
  const result=analyzeDebtRisk(data,'ونوين');
  assert.equal(result.status,'INSUFFICIENT_EVIDENCE');
  assert.ok(result.errors.includes('INVALID_OR_DUPLICATE_MATURITY_SCHEDULE_ROW'),JSON.stringify(result.errors));
 }
});


test('debt evidence rejects source references reused across maturity, contingency and collateral categories',()=>{
 const runCase=(format,category)=>{
  const {data}=ready(),e=data.debt_risk_evidence;
  if(format==='XLSX')e.maturity_schedule.rows=e.maturity_schedule.rows.map((row,index)=>
   xlsxSource(row,['principal_amount','interest_amount'],index+2));
  const first=e.maturity_schedule.rows[0];
  if(category==='CONTINGENCY'){
   const row=e.contingent_liabilities[0];
   if(format==='XLSX')e.contingent_liabilities[0]=xlsxSource(row,['amount','provision_amount'],2);
   else {row.source_page=first.source_page;row.source_row=first.source_row;}
  }else{
   const row=e.collateral[0];
   if(format==='XLSX')e.collateral[0]=xlsxSource(row,['carrying_amount','secured_obligation_amount'],2);
   else {row.source_page=first.source_page;row.source_row=first.source_row;}
  }
  const result=analyzeDebtRisk(data,'ونوين');
  const expected=category==='CONTINGENCY'?'DUPLICATE_CONTINGENT_LIABILITY_SOURCE_REFERENCE':'DUPLICATE_COLLATERAL_SOURCE_REFERENCE';
  assert.equal(result.status,'INSUFFICIENT_EVIDENCE',format+' '+category);
  assert.ok(result.errors.includes(expected),JSON.stringify(result.errors));
 };
 for(const format of ['PDF','XLSX'])for(const category of ['CONTINGENCY','COLLATERAL'])runCase(format,category);
});

test('debt evidence rejects repeated XLSX label cells across maturity rows even when value cells differ',()=>{
 const {data}=ready(),e=data.debt_risk_evidence;
 e.maturity_schedule.rows=e.maturity_schedule.rows.map((row,index)=>
  xlsxSource(row,['principal_amount','interest_amount'],index+2));
 const second=e.maturity_schedule.rows[1];
 second.source_label_cell='A2';
 second.source_value_cells={principal_amount:'D2',interest_amount:'E2'};
 const result=analyzeDebtRisk(data,'ونوين');
 assert.equal(result.status,'INSUFFICIENT_EVIDENCE');
 assert.ok(result.errors.includes('DUPLICATE_MATURITY_SCHEDULE_SOURCE_REFERENCE'),JSON.stringify(result.errors));
});

test('debt evidence rejects EBITDA provenance reused from maturity evidence in PDF and XLSX',()=>{
 for(const format of ['PDF','XLSX']){
  const {data}=ready(),e=data.debt_risk_evidence;
  if(format==='XLSX'){
   e.maturity_schedule.rows=e.maturity_schedule.rows.map((row,index)=>
    xlsxSource(row,['principal_amount','interest_amount'],index+2));
   e.ebitda=xlsxSource(e.ebitda,['amount'],2);
   e.ebitda.source_value_cells.amount='D2';
  }else{
   e.ebitda.source_page=e.maturity_schedule.rows[0].source_page;
   e.ebitda.source_row=e.maturity_schedule.rows[0].source_row;
  }
  const result=analyzeDebtRisk(data,'ونوين');
  assert.equal(result.status,'INSUFFICIENT_EVIDENCE',format);
  assert.ok(result.errors.includes('DUPLICATE_EBITDA_SOURCE_REFERENCE'),JSON.stringify(result.errors));
 }
});

test('NONE_DISCLOSED statements cannot reuse maturity source locators in PDF or XLSX',()=>{
 for(const format of ['PDF','XLSX']){
  const {data}=ready(),e=data.debt_risk_evidence;
  const first=e.maturity_schedule.rows[0];
  if(format==='XLSX'){
   e.maturity_schedule.rows=e.maturity_schedule.rows.map((row,index)=>
    xlsxSource(row,['principal_amount','interest_amount'],index+2));
   e.contingency_disclosure=xlsxSource({
    status:'NONE_DISCLOSED',measurement_date:END,source_row:'تعهد احتمالی افشا نشده است'
   },[],2);
  }else{
   e.contingency_disclosure={
    status:'NONE_DISCLOSED',measurement_date:END,
    source_page:first.source_page,source_row:first.source_row
   };
  }
  e.contingent_liabilities=[];
  const result=analyzeDebtRisk(data,'ونوين');
  assert.equal(result.status,'INSUFFICIENT_EVIDENCE',format);
  assert.ok(result.errors.includes('DUPLICATE_NONE_DISCLOSED_CONTINGENCY_SOURCE_REFERENCE'),JSON.stringify(result.errors));
 }
});

test('debt evidence cannot reuse source rows or cells already assigned to base financial metrics',()=>{
 const pdf=ready();
 const pdfFinance=pdf.data.fields.finance_costs;
 Object.assign(pdf.data.debt_risk_evidence.ebitda,{
  source_page:pdfFinance.source_page,source_row:pdfFinance.source_row
 });
 const pdfResult=analyzeDebtRisk(pdf.data,'ونوين');
 assert.equal(pdfResult.status,'INSUFFICIENT_EVIDENCE');
 assert.ok(pdfResult.errors.includes('DUPLICATE_EBITDA_SOURCE_REFERENCE'));

 const xlsx=ready();
 const xlsxFinance=xlsx.data.fields.finance_costs;
 Object.assign(xlsxFinance,{
  source_sheet_index:1,source_sheet_name:'صورت مالی',
  source_label_cell:'A8',source_value_cell:'B8'
 });
 delete xlsxFinance.source_page;
 const xlsxEbitda=xlsx.data.debt_risk_evidence.ebitda;
 Object.assign(xlsxEbitda,{
  source_sheet_index:1,source_sheet_name:'صورت مالی',
  source_label_cell:'A8',source_value_cells:{amount:'B8'}
 });
 delete xlsxEbitda.source_page;
 const xlsxResult=analyzeDebtRisk(xlsx.data,'ونوين');
 assert.equal(xlsxResult.status,'INSUFFICIENT_EVIDENCE');
 assert.ok(xlsxResult.errors.includes('DUPLICATE_EBITDA_SOURCE_REFERENCE'));
});
