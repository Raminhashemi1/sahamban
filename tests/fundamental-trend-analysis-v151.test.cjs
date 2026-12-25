'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {analyzeFinancialTrends}=require('../fundamental-trend-analysis-v151.js');
function report({start='1404/01/01',end='1404/03/31',publication='1404/04/15',serial='12345',
 revenue=800,costOfRevenue=null,grossProfit=null,operatingProfit=100,financeCosts=null,profitBeforeTax=null,incomeTaxExpense=null,netIncome=100,operatingCashFlow=90,investingCashFlow=null,financingCashFlow=null,capexPpe=null,assets=1800,beginningAssets=null,beginningEquity=null,beginningParentEquity=null,liabilities=900,
 equity=900,currentAssets=800,currentLiabilities=500,inventory=100,prepaids=50,cash=150,
 audit='UNAUDITED',assurance='UNKNOWN',basis='STANDALONE',unit='MILLION_IRR',includeRevenue=true}={}){
 const fields={
  operating_profit:{amount:operatingProfit,source_row:'سود عملیاتی',source_page:4},
  net_income:{amount:netIncome,source_row:'سود خالص',source_page:4},
  net_income_attributable_to_parent:{amount:netIncome,source_row:'سود خالص متعلق به مالکان شرکت اصلی',source_page:4},
  operating_cash_flow:{amount:operatingCashFlow,source_row:'جریان نقد عملیاتی',source_page:6},
  total_assets:{amount:assets,source_row:'جمع دارایی‌ها',source_page:3},
  ...(beginningAssets===null?{}:{beginning_total_assets:{amount:beginningAssets,measurement_date:start,source_row:'جمع دارایی‌ها ابتدای دوره',source_page:3}}),
  total_liabilities:{amount:liabilities,source_row:'جمع بدهی‌ها',source_page:3},
  equity:{amount:equity,source_row:'حقوق مالکانه',source_page:3},
  equity_attributable_to_parent:{amount:equity,source_row:'حقوق مالکانه متعلق به مالکان شرکت اصلی',source_page:3},
  ...(beginningEquity===null?{}:{beginning_equity:{amount:beginningEquity,measurement_date:start,source_row:'حقوق صاحبان سهام ابتدای دوره',source_page:3}}),
  ...(beginningParentEquity===null?{}:{beginning_equity_attributable_to_parent:{amount:beginningParentEquity,measurement_date:start,source_row:'حقوق مالکانه قابل انتساب ابتدای دوره',source_page:3}}),
  current_assets:{amount:currentAssets,source_row:'دارایی‌های جاری',source_page:3},
  current_liabilities:{amount:currentLiabilities,source_row:'بدهی‌های جاری',source_page:3},
  inventories:{amount:inventory,source_row:'موجودی مواد و کالا',source_page:3},
  prepaid_expenses:{amount:prepaids,source_row:'پیش‌پرداخت‌ها',source_page:3},
  cash_and_cash_equivalents:{amount:cash,source_row:'نقد و معادل نقد',source_page:3},
  shares_outstanding:{amount:1000000,unit:'SHARES',source_row:'تعداد سهام',source_page:2},
  weighted_average_shares:{amount:1000000,unit:'SHARES',source_row:'میانگین موزون سهام',source_page:2}
 };
 if(includeRevenue)fields.revenue={amount:revenue,source_row:'درآمدهای عملیاتی',source_page:4};
 if(grossProfit!==null)fields.gross_profit={amount:grossProfit,source_row:'سود ناخالص',source_page:4};
 if(costOfRevenue!==null)fields.cost_of_revenue={amount:costOfRevenue,reported_amount:-costOfRevenue,sign_convention:'EXPENSE_POSITIVE',source_row:'بهای تمام‌شده',source_page:4};
 if(financeCosts!==null)fields.finance_costs={amount:financeCosts,reported_amount:-financeCosts,sign_convention:'EXPENSE_POSITIVE',source_row:'هزینه‌های مالی',source_page:5};
 if(profitBeforeTax!==null)fields.profit_before_tax={amount:profitBeforeTax,source_row:'سود قبل از مالیات',source_page:5};
 if(incomeTaxExpense!==null)fields.income_tax_expense={amount:incomeTaxExpense,source_row:'مالیات بر درآمد',source_page:5};
 if(investingCashFlow!==null)fields.investing_cash_flow={amount:investingCashFlow,source_row:'خالص جریان نقد سرمایه‌گذاری',source_page:7};
 if(financingCashFlow!==null)fields.financing_cash_flow={amount:financingCashFlow,source_row:'خالص جریان نقد تأمین مالی',source_page:8};
 if(capexPpe!==null)fields.capital_expenditures_ppe={amount:capexPpe,reported_amount:-capexPpe,sign_convention:'OUTFLOW_POSITIVE',source_row:'خرید دارایی ثابت مشهود',source_page:6};
 return {symbol:'ونوين',tracing_no:serial,letter_serial:serial,
  report_url:'https://www.codal.ir/Reports/Decision.aspx?LetterSerial='+serial,
  publication_date:publication,period_start:start,period_end:end,unit,audit_status:audit,
  assurance_conclusion:assurance,statement_basis:basis,document_sha256:serial.padStart(64,'a').slice(-64),
  original_document_read:true,fields};
}
test('matches same-duration prior-year periods and calculates flow, balance-sheet and ratio changes',()=>{
 const prior=report({start:'1404/01/01',end:'1404/03/31',publication:'1404/04/15',serial:'12345',revenue:800,operatingProfit:100,netIncome:100,operatingCashFlow:90,assets:1800,liabilities:900,equity:900,currentAssets:800});
 const current=report({start:'1405/01/01',end:'1405/03/31',publication:'1405/04/15',serial:'12346',revenue:1000,operatingProfit:150,netIncome:120,operatingCashFlow:60,assets:2000,liabilities:1000,equity:1000,currentAssets:900});
 const result=analyzeFinancialTrends([current,prior],'ونوين');
 assert.equal(result.status,'FUNDAMENTAL_TREND_READY_FOR_REVIEW');
 assert.equal(result.periods.length,2);
 const comparison=result.comparisons.find(x=>x.periodEnd==='1405/03/31');
 assert.equal(comparison.status,'YEAR_OVER_YEAR_MATCHED_PERIODS');
 assert.equal(comparison.flowChanges.revenue.changePct,25);
 assert.equal(comparison.flowChanges.operating_profit.changePct,50);
 assert.equal(comparison.flowChanges.operating_cash_flow.interpretation,'DECREASED');
 assert.ok(Math.abs(comparison.balanceSheetChanges.total_assets.changePct-(200/1800*100))<1e-10);
 assert.equal(comparison.ratioChanges.currentRatio.unit,'MULTIPLE');
 assert.ok(comparison.ratioChanges.currentRatio.change>0);
});
test('compares derived free cash flow only when both periods have normalized PPE capex',()=>{
 const prior=report({start:'1404/01/01',end:'1404/03/31',publication:'1404/04/15',serial:'12345',operatingCashFlow:100,capexPpe:80});
 const current=report({start:'1405/01/01',end:'1405/03/31',publication:'1405/04/15',serial:'12346',operatingCashFlow:130,capexPpe:100});
 const result=analyzeFinancialTrends([prior,current],'ونوين');
 const comparison=result.comparisons.find(x=>x.periodEnd==='1405/03/31');
 assert.equal(comparison.flowChanges.free_cash_flow.status,'READY_FOR_REVIEW');
 assert.equal(comparison.flowChanges.free_cash_flow.prior,20000000);
 assert.equal(comparison.flowChanges.free_cash_flow.current,30000000);
 assert.equal(comparison.flowChanges.free_cash_flow.changePct,50);
 assert.equal(comparison.ratioChanges.freeCashFlowMarginPct.status,'READY_FOR_REVIEW');
});
test('compares accrual-intensity and free-cash-flow conversion ratio changes for matched periods',()=>{
 const prior=report({start:'1404/01/01',end:'1404/03/31',publication:'1404/04/15',serial:'12345',netIncome:100,operatingCashFlow:90,assets:1800,beginningAssets:1700,capexPpe:80});
 const current=report({start:'1405/01/01',end:'1405/03/31',publication:'1405/04/15',serial:'12346',netIncome:120,operatingCashFlow:60,assets:2000,equity:1100,beginningAssets:1900,capexPpe:100});
 const result=analyzeFinancialTrends([prior,current],'ونوين');
 const comparison=result.comparisons.find(x=>x.periodEnd==='1405/03/31');
 assert.equal(comparison.ratioChanges.accrualsToAverageAssetsPct.status,'READY_FOR_REVIEW');
 assert.equal(comparison.ratioChanges.accrualsToAverageAssetsPct.unit,'PERCENTAGE_POINTS');
 assert.ok(comparison.ratioChanges.accrualsToAverageAssetsPct.change>0);
 assert.equal(comparison.ratioChanges.freeCashFlowToNetIncomePct.status,'READY_FOR_REVIEW');
});
test('does not compare different-duration cumulative interim reports',()=>{
 const prior=report({start:'1404/01/01',end:'1404/03/31',publication:'1404/04/15',serial:'12345'});
 const current=report({start:'1405/01/01',end:'1405/06/31',publication:'1405/07/15',serial:'12346'});
 const result=analyzeFinancialTrends([prior,current],'ونوين');
 const comparison=result.comparisons.find(x=>x.periodEnd==='1405/06/31');
 assert.equal(comparison.status,'NO_MATCHED_PRIOR_YEAR_PERIOD');
 assert.equal(comparison.flowChanges.revenue,undefined);
});
test('requires a valid period start even though the single-period evidence checker does not',()=>{
 const prior=report({serial:'12345'}),current=report({start:'1405/01/01',end:'1405/03/31',publication:'1405/04/15',serial:'12346'});
 delete prior.period_start;
 const result=analyzeFinancialTrends([prior,current],'ونوين');
 assert.equal(result.status,'INSUFFICIENT_EVIDENCE');
 assert.ok(result.errors.some(x=>x.code==='INVALID_OR_MISSING_PERIOD_START_OR_END'));
});
test('rejects duplicate periods, mixed currency and mixed statement bases',()=>{
 const a=report({serial:'12345'}),b=report({serial:'12346',start:'1405/01/01',end:'1405/03/31',publication:'1405/04/15'});
 assert.ok(analyzeFinancialTrends([a,{...a,tracing_no:'12347',letter_serial:'12347',report_url:'https://www.codal.ir/Reports/Decision.aspx?LetterSerial=12347'}],'ونوين').errors.some(x=>x.code==='DUPLICATE_FINANCIAL_PERIOD'));
 const persianDigits={...a,tracing_no:'12348',letter_serial:'12348',report_url:'https://www.codal.ir/Reports/Decision.aspx?LetterSerial=12348',period_start:'۱۴۰۴/۰۱/۰۱',period_end:'۱۴۰۴/۰۳/۳۱'};
 assert.ok(analyzeFinancialTrends([a,persianDigits],'ونوين').errors.some(x=>x.code==='DUPLICATE_FINANCIAL_PERIOD'));
 const mixedUnit={...b,unit:'IRR'};
 assert.ok(analyzeFinancialTrends([a,mixedUnit],'ونوين').errors.includes('MIXED_CURRENCY_UNITS_ACROSS_PERIODS'));
 const mixedBasis={...b,statement_basis:'CONSOLIDATED'};
 assert.ok(analyzeFinancialTrends([a,mixedBasis],'ونوين').errors.includes('MIXED_STANDALONE_AND_CONSOLIDATED_BASIS'));
});
test('withholds year-over-year comparison when audit status or assurance changes',()=>{
 const prior=report({serial:'12345',audit:'UNAUDITED'});
 const current=report({start:'1405/01/01',end:'1405/03/31',publication:'1405/04/15',serial:'12346',audit:'LIMITED_REVIEW'});
 const result=analyzeFinancialTrends([prior,current],'ونوين');
 const comparison=result.comparisons.find(x=>x.periodEnd==='1405/03/31');
 assert.equal(comparison.status,'COMPARISON_WITHHELD_AUDIT_BASIS_CHANGED');
 assert.deepEqual(comparison.flowChanges,{});
});
test('missing financial metrics are never imputed as zero',()=>{
 const prior=report({serial:'12345',revenue:800});
 const current=report({start:'1405/01/01',end:'1405/03/31',publication:'1405/04/15',serial:'12346',includeRevenue:false});
 const result=analyzeFinancialTrends([prior,current],'ونوين');
 const change=result.comparisons.find(x=>x.periodEnd==='1405/03/31').flowChanges.revenue;
 assert.equal(change.status,'INSUFFICIENT_EVIDENCE');
 assert.equal(change.current,null);
 assert.equal(change.prior,800000000);
 assert.equal(change.changePct,null);
});
test('negative or zero prior earnings do not produce misleading percentage growth',()=>{
 const prior=report({serial:'12345',netIncome:-50});
 const current=report({start:'1405/01/01',end:'1405/03/31',publication:'1405/04/15',serial:'12346',netIncome:25});
 const result=analyzeFinancialTrends([prior,current],'ونوين');
 const change=result.comparisons.find(x=>x.periodEnd==='1405/03/31').flowChanges.net_income;
 assert.equal(change.changePct,null);
 assert.equal(change.interpretation,'TURNED_POSITIVE_FROM_NEGATIVE');
 const positive=report({serial:'12348',netIncome:50});
 const loss=report({start:'1405/01/01',end:'1405/03/31',publication:'1405/04/15',serial:'12349',netIncome:-25});
 const reversed=analyzeFinancialTrends([positive,loss],'ونوين').comparisons.find(x=>x.periodEnd==='1405/03/31').flowChanges.net_income;
 assert.equal(reversed.changePct,null);
 assert.equal(reversed.interpretation,'TURNED_NEGATIVE_PERCENT_CHANGE_WITHHELD');
});
test('ambiguous prior-year matches are withheld instead of selecting arbitrarily',()=>{
 const a=report({start:'1404/01/01',end:'1404/03/31',publication:'1404/04/15',serial:'12345'});
 const b=report({start:'1404/01/02',end:'1404/04/01',publication:'1404/04/15',serial:'12347'});
 const c=report({start:'1405/01/01',end:'1405/03/31',publication:'1405/04/15',serial:'12346'});
 const result=analyzeFinancialTrends([a,b,c],'ونوين');
 const comparison=result.comparisons.find(x=>x.periodEnd==='1405/03/31');
 assert.equal(comparison.status,'AMBIGUOUS_PRIOR_YEAR_MATCH');
});
test('enforces bounded period count and expected symbol',()=>{
 const a=report({serial:'12345'}),b=report({start:'1405/01/01',end:'1405/03/31',publication:'1405/04/15',serial:'12346'});
 assert.equal(analyzeFinancialTrends([a],'ونوين').errors[0],'AT_LEAST_TWO_FINANCIAL_PERIODS_REQUIRED');
 assert.equal(analyzeFinancialTrends([a,b],'').errors[0],'EXPECTED_SYMBOL_REQUIRED');
 assert.equal(analyzeFinancialTrends(Array(13).fill(a),'ونوين').errors[0],'FINANCIAL_PERIOD_LIMIT_EXCEEDED');
 assert.equal(analyzeFinancialTrends([a,b],'فولاد').status,'INSUFFICIENT_EVIDENCE');
});


test('retains worksheet and cell provenance for opening assets and report identity',()=>{
 const prior=report({start:'1404/01/01',end:'1404/03/31',publication:'1404/04/15',serial:'12345',beginningAssets:1700,beginningEquity:800});
 const current=report({start:'1405/01/01',end:'1405/03/31',publication:'1405/04/15',serial:'12346',beginningAssets:1900,beginningEquity:900});
 for(const doc of [prior,current]){
  for(const name of ['revenue','beginning_total_assets','beginning_equity']){
   const row=doc.fields[name];delete row.source_page;
   Object.assign(row,{source_sheet_index:1,source_sheet_name:'صورت مالی',source_label_cell:name==='revenue'?'A1':name==='beginning_total_assets'?'A2':'A3',source_value_cell:name==='revenue'?'B1':name==='beginning_total_assets'?'B2':'B3'});
  }
 }
 const result=analyzeFinancialTrends([prior,current],'ونوين');
 const period=result.periods.find(x=>x.periodEnd==='1405/03/31');
 assert.equal(period.tracingNo,'12346');
 assert.equal(period.letterSerial,'12346');
 assert.equal(period.reportUrl.includes('LetterSerial=12346'),true);
 assert.equal(period.documentSha256,'12346'.padStart(64,'a'));
 assert.equal(period.metrics.revenue.source.sheetName,'صورت مالی');
 assert.equal(period.metrics.beginning_total_assets.source.labelCell,'A2');
 assert.equal(period.metrics.beginning_total_assets.source.valueCell,'B2');
 assert.equal(period.metrics.beginning_equity.source.measurementDate,'1405/01/01');
 assert.equal(period.metrics.beginning_equity.source.labelCell,'A3');
 assert.equal(period.metrics.beginning_equity.source.valueCell,'B3');
  assert.deepEqual(period.sources.find(x=>x.metric==='revenue'),
   {metric:'revenue',row:'درآمدهای عملیاتی',sheetIndex:1,sheetName:'صورت مالی',labelCell:'A1',valueCell:'B1'});
  assert.deepEqual(period.sources.find(x=>x.metric==='beginning_total_assets'),
   {metric:'beginning_total_assets',row:'جمع دارایی‌ها ابتدای دوره',sheetIndex:1,sheetName:'صورت مالی',labelCell:'A2',valueCell:'B2',measurementDate:'1405/01/01'});
  assert.deepEqual(period.sources.find(x=>x.metric==='beginning_equity'),
   {metric:'beginning_equity',row:'حقوق صاحبان سهام ابتدای دوره',sheetIndex:1,sheetName:'صورت مالی',labelCell:'A3',valueCell:'B3',measurementDate:'1405/01/01'});
  assert.ok(period.earningsQuality);
});
test('enforces the 12-period hard limit even if a caller requests a larger limit',()=>{
 const a=report({serial:'12345'});
 assert.equal(analyzeFinancialTrends(Array(13).fill(a),'ونوين',{maxPeriods:24}).errors[0],'FINANCIAL_PERIOD_LIMIT_EXCEEDED');
});

test('matches gross-profit margin and preserves signed investing and financing cash-flow trends',()=>{
 const prior=report({start:'1404/01/01',end:'1404/03/31',publication:'1404/04/15',serial:'12345',
  revenue:800,grossProfit:200,investingCashFlow:-50,financingCashFlow:20});
 const current=report({start:'1405/01/01',end:'1405/03/31',publication:'1405/04/15',serial:'12346',
  revenue:1000,grossProfit:300,investingCashFlow:-100,financingCashFlow:30});
 const result=analyzeFinancialTrends([prior,current],'ونوين');
 assert.equal(result.status,'FUNDAMENTAL_TREND_READY_FOR_REVIEW');
 const period=result.periods.find(x=>x.periodEnd==='1405/03/31');
 assert.equal(period.metrics.gross_profit.value,300000000);
 assert.equal(period.metrics.investing_cash_flow.value,-100000000);
 assert.equal(period.metrics.financing_cash_flow.value,30000000);
 const comparison=result.comparisons.find(x=>x.periodEnd==='1405/03/31');
 assert.equal(comparison.flowChanges.gross_profit.changePct,50);
 assert.equal(comparison.flowChanges.investing_cash_flow.changePct,null);
 assert.equal(comparison.flowChanges.investing_cash_flow.interpretation,'BOTH_PERIODS_NEGATIVE_PERCENT_CHANGE_NOT_MEANINGFUL');
 assert.equal(comparison.flowChanges.financing_cash_flow.changePct,50);
 assert.equal(comparison.ratioChanges.grossMarginPct.change,5);
 assert.equal(comparison.ratioChanges.grossMarginPct.unit,'PERCENTAGE_POINTS');
});


test('compares cost structure, finance-cost coverage and effective tax rate on matched periods',()=>{
 const prior=report({start:'1404/01/01',end:'1404/03/31',publication:'1404/04/15',serial:'12345',
  revenue:800,costOfRevenue:600,grossProfit:200,operatingProfit:100,financeCosts:20,profitBeforeTax:80,incomeTaxExpense:16});
 const current=report({start:'1405/01/01',end:'1405/03/31',publication:'1405/04/15',serial:'12346',
  revenue:1000,costOfRevenue:700,grossProfit:300,operatingProfit:150,financeCosts:25,profitBeforeTax:125,incomeTaxExpense:25});
 const result=analyzeFinancialTrends([prior,current],'ونوين');
 assert.equal(result.status,'FUNDAMENTAL_TREND_READY_FOR_REVIEW');
 const period=result.periods.find(x=>x.periodEnd==='1405/03/31');
 assert.equal(period.metrics.cost_of_revenue.value,700000000);
 assert.equal(period.metrics.cost_of_revenue.reportedAmount,-700);
 assert.equal(period.metrics.cost_of_revenue.signConvention,'EXPENSE_POSITIVE');
 assert.equal(period.metrics.finance_costs.value,25000000);
 assert.equal(period.metrics.profit_before_tax.value,125000000);
 assert.equal(period.metrics.income_tax_expense.value,25000000);
 const comparison=result.comparisons.find(x=>x.periodEnd==='1405/03/31');
 assert.ok(Math.abs(comparison.flowChanges.cost_of_revenue.changePct-(100/600*100))<1e-10);
 assert.equal(comparison.flowChanges.finance_costs.changePct,25);
 assert.equal(comparison.flowChanges.profit_before_tax.changePct,56.25);
 assert.equal(comparison.flowChanges.income_tax_expense.changePct,56.25);
 assert.equal(comparison.ratioChanges.costOfRevenuePct.change,-5);
 assert.equal(comparison.ratioChanges.operatingProfitToFinanceCosts.change,1);
 assert.equal(comparison.ratioChanges.effectiveTaxRatePct.change,0);
 assert.equal(comparison.ratioChanges.effectiveTaxRatePct.unit,'PERCENTAGE_POINTS');
});
