'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {checkFinancialEvidence,calculateEPS,calculateDPS,calculateFinancialRatios}=require('../fundamental-evidence.js');
const sample=()=>({symbol:'ونوين',tracing_no:'۱۲۳۴۵',report_url:'https://www.codal.ir/Reports/Decision.aspx?LetterSerial=12345',
 publication_date:'۱۴۰۵/۰۸/۱۲',period_end:'۱۴۰۵/۰۶/۳۱',unit:'MILLION_IRR',audit_status:'UNAUDITED',
 statement_basis:'STANDALONE',document_sha256:'a'.repeat(64),original_document_read:true,
 fields:{net_income:{amount:2000,source_row:'سود خالص',source_page:4}}});
test('listing metadata alone never authorizes financial analysis',()=>{
 const r=checkFinancialEvidence({symbol:'ونوین',tracing_no:12345},'ونوین');
 assert.equal(r.status,'INSUFFICIENT_EVIDENCE');assert.equal(r.fields.length,0);
});
test('well-formed synthetic evidence is only ready for review',()=>{
 const r=checkFinancialEvidence(sample(),'ونوین');
 assert.equal(r.status,'READY_FOR_REVIEW');assert.equal(r.fields[0].unit,'MILLION_IRR');
});
test('rejects wrong issuer, spoofed host, missing original',()=>{
 const a=sample();a.symbol='فولاد';a.report_url='https://codal.ir.fake.test/Reports/A.aspx?x=1';a.original_document_read=false;
 const r=checkFinancialEvidence(a,'ونوین');assert.equal(r.status,'INSUFFICIENT_EVIDENCE');
 assert.ok(r.errors.includes('SYMBOL_MISMATCH'));assert.ok(r.errors.includes('INVALID_REPORT_URL'));
 assert.ok(r.errors.includes('ORIGINAL_DOCUMENT_NOT_READ'));
});
test('rejects missing audit, unit, financial period, digest or traceable source row',()=>{
 const a=sample();a.audit_status='';a.unit='ریال';a.period_end='۱۴۰۵/۰۹/۰۱';
 a.document_sha256='';a.fields.net_income.source_page=0;
 const r=checkFinancialEvidence(a,'ونوین');
 assert.ok(r.errors.includes('INVALID_AUDIT_STATUS'));assert.ok(r.errors.includes('INVALID_UNIT'));
 assert.ok(r.errors.includes('PERIOD_AFTER_PUBLICATION'));
 assert.ok(r.errors.includes('MISSING_OR_INVALID_SHA256'));
 assert.ok(r.errors.includes('UNTRACEABLE_FIELD'));
});
test('rejects malformed or reversed financial period start dates',()=>{
 const malformed=sample();malformed.period_start='۱۴۰۵/۱۳/۰۱';
 assert.ok(checkFinancialEvidence(malformed,'ونوین').errors.includes('INVALID_PERIOD_START'));
 const reversed=sample();reversed.period_start='۱۴۰۵/۰۷/۰۱';
 reversed.fields.total_assets={amount:10000,source_row:'جمع دارایی‌ها پایان دوره',source_page:7};
 reversed.fields.beginning_total_assets={amount:9000,measurement_date:'۱۴۰۵/۰۷/۰۱',source_row:'جمع دارایی‌ها ابتدای دوره',source_page:7};
 const checked=checkFinancialEvidence(reversed,'ونوین');
 assert.equal(checked.status,'INSUFFICIENT_EVIDENCE');
 assert.ok(checked.errors.includes('PERIOD_START_AFTER_END'));
});

test('rejects unrecognized metrics and strings as numeric amounts',()=>{
 const a=sample();a.fields.net_income.amount='2000';a.fields.fake_metric={amount:5,source_page:1,source_row:'x'};
 const r=checkFinancialEvidence(a,'ونوین');
 assert.ok(r.errors.includes('UNSUPPORTED_METRIC'));assert.ok(r.errors.includes('UNTRACEABLE_FIELD'));
});

test('rejects negative balance-sheet totals and non-positive share counts',()=>{
 const negativeAssets=sample();negativeAssets.fields.total_assets={amount:-1,source_row:'جمع دارایی‌ها',source_page:3};
 assert.ok(checkFinancialEvidence(negativeAssets,'ونوین').errors.includes('NEGATIVE_BALANCE_SHEET_TOTAL'));
 const zeroShares=sample();zeroShares.fields.shares_outstanding={amount:0,unit:'SHARES',source_row:'تعداد سهام',source_page:2};
 assert.ok(checkFinancialEvidence(zeroShares,'ونوین').errors.includes('INVALID_SHARES_OUTSTANDING'));
 const negativeShares=sample();negativeShares.fields.shares_outstanding={amount:-10,unit:'SHARES',source_row:'تعداد سهام',source_page:2};
 assert.ok(checkFinancialEvidence(negativeShares,'ونوین').errors.includes('INVALID_SHARES_OUTSTANDING'));
});
test('checks balance-sheet equation with a documented rounding tolerance',()=>{
 const a=sample();
 a.fields.total_assets={amount:1000,measurement_date:'۱۴۰۵/۰۶/۳۱',source_row:'جمع دارایی‌ها',source_page:3};
 a.fields.total_liabilities={amount:600,measurement_date:'۱۴۰۵/۰۶/۳۱',source_row:'جمع بدهی‌ها',source_page:3};
 a.fields.equity={amount:400,measurement_date:'۱۴۰۵/۰۶/۳۱',source_row:'حقوق صاحبان سهام',source_page:3};
 const pass=checkFinancialEvidence(a,'ونوین');
 assert.equal(pass.status,'READY_FOR_REVIEW');
 assert.equal(pass.accountingCheck.status,'PASS_WITH_ROUNDING_TOLERANCE');
 a.fields.equity.amount=350;
 const fail=checkFinancialEvidence(a,'ونوین');
 assert.equal(fail.status,'INSUFFICIENT_EVIDENCE');
 assert.ok(fail.errors.includes('BALANCE_SHEET_EQUATION_MISMATCH'));
 assert.equal(fail.fields.length,0);
});
test('reconciles gross profit to revenue less cost of revenue with a filing-unit tolerance',()=>{
 const a=sample();
 a.fields.revenue={amount:1000,source_row:'درآمد',source_page:4};
 a.fields.cost_of_revenue={amount:600,reported_amount:-600,sign_convention:'EXPENSE_POSITIVE',source_row:'بهای تمام‌شده',source_page:4};
 a.fields.gross_profit={amount:401,source_row:'سود ناخالص',source_page:4};
 const pass=checkFinancialEvidence(a,'ونوین');
 assert.equal(pass.status,'READY_FOR_REVIEW');
 assert.equal(pass.incomeStatementCheck.status,'PASS_WITH_ROUNDING_TOLERANCE');
 assert.equal(pass.incomeStatementCheck.formula,'gross_profit = revenue - cost_of_revenue');
 a.fields.gross_profit.amount=450;
 const fail=checkFinancialEvidence(a,'ونوین');
 assert.ok(fail.errors.includes('GROSS_PROFIT_RECONCILIATION_MISMATCH'));
 assert.equal(fail.fields.length,0);
});
test('caps balance-sheet and gross-profit reconciliation at two reported units for large statements',()=>{
 const balance=sample();
 balance.fields={
  total_assets:{amount:8000000000,measurement_date:'۱۴۰۵/۰۶/۳۱',source_row:'جمع دارایی‌ها',source_page:3},
  total_liabilities:{amount:3500000000,measurement_date:'۱۴۰۵/۰۶/۳۱',source_row:'جمع بدهی‌ها',source_page:3},
  equity:{amount:4499000000,measurement_date:'۱۴۰۵/۰۶/۳۱',source_row:'حقوق صاحبان سهام',source_page:3}
 };
 const balanceResult=checkFinancialEvidence(balance,'ونوین');
 assert.ok(balanceResult.errors.includes('BALANCE_SHEET_EQUATION_MISMATCH'));
 const income=sample();
 income.fields={
  revenue:{amount:8000000000,source_row:'درآمد',source_page:4},
  cost_of_revenue:{amount:4000000000,reported_amount:-4000000000,sign_convention:'EXPENSE_POSITIVE',source_row:'بهای تمام‌شده',source_page:4},
  gross_profit:{amount:3999000000,source_row:'سود ناخالص',source_page:4}
 };
 const incomeResult=checkFinancialEvidence(income,'ونوین');
 assert.ok(incomeResult.errors.includes('GROSS_PROFIT_RECONCILIATION_MISMATCH'));
});

test('cost-of-revenue ratio requires positive revenue and tax benefits are explicitly flagged',()=>{
 const a=sample();
 a.fields={
  revenue:{amount:1000,source_row:'درآمد',source_page:4},
  cost_of_revenue:{amount:600,reported_amount:-600,sign_convention:'EXPENSE_POSITIVE',source_row:'بهای تمام‌شده',source_page:4},
  profit_before_tax:{amount:500,source_row:'سود قبل از مالیات',source_page:5},
  income_tax_expense:{amount:-100,reported_amount:100,sign_convention:'EXPENSE_POSITIVE_BENEFIT_NEGATIVE',
   reported_sign_convention:'EXPENSE_NEGATIVE_BENEFIT_POSITIVE',source_row:'منفعت مالیات بر درآمد',source_page:5}
 };
 const checked=checkFinancialEvidence(a,'ونوین');
 assert.equal(checked.status,'READY_FOR_REVIEW');
 const ratios=calculateFinancialRatios(a,'ونوین');
 assert.equal(ratios.ratios.costOfRevenuePct,60);
 assert.equal(ratios.ratios.effectiveTaxRatePct,-20);
 assert.ok(ratios.flags.includes('INCOME_TAX_BENEFIT_REPORTED'));
 a.fields.revenue.amount=0;
 const noRevenue=calculateFinancialRatios(a,'ونوین');
 assert.equal(noRevenue.ratios.costOfRevenuePct,undefined);
 assert.ok(noRevenue.flags.includes('COST_OF_REVENUE_RATIO_REQUIRES_POSITIVE_REVENUE'));
});
test('rounding tolerance does not silently accept a material balance-sheet difference',()=>{
 const a=sample();
 a.fields.total_assets={amount:100000,measurement_date:'۱۴۰۵/۰۶/۳۱',source_row:'جمع دارایی‌ها',source_page:3};
 a.fields.total_liabilities={amount:60000,measurement_date:'۱۴۰۵/۰۶/۳۱',source_row:'جمع بدهی‌ها',source_page:3};
 a.fields.equity={amount:39800,measurement_date:'۱۴۰۵/۰۶/۳۱',source_row:'حقوق صاحبان سهام',source_page:3};
 const r=checkFinancialEvidence(a,'ونوین');
 assert.ok(r.errors.includes('BALANCE_SHEET_EQUATION_MISMATCH'));
});
test('share counts carry a distinct unit and cannot inherit a currency unit',()=>{
 const a=sample();
 a.fields.shares_outstanding={amount:1000000,unit:'SHARES',source_row:'تعداد سهام',source_page:2};
 const r=checkFinancialEvidence(a,'ونوین');
 assert.equal(r.status,'READY_FOR_REVIEW');
 assert.equal(r.fields.find(x=>x.name==='shares_outstanding').unit,'SHARES');
 a.fields.shares_outstanding.unit='MILLION_IRR';
 assert.ok(checkFinancialEvidence(a,'ونوین').errors.includes('INVALID_FIELD_UNIT'));
});
test('monetary fields cannot override the filing currency unit',()=>{
 const a=sample();a.fields.net_income.unit='SHARES';
 assert.ok(checkFinancialEvidence(a,'ونوین').errors.includes('INVALID_FIELD_UNIT'));
});

test('CODAL LetterSerial is distinct from TracingNo and only matches its own declared field',()=>{
 const distinct=sample();distinct.tracing_no='۱۶۴۶۲۹۰';distinct.letter_serial='۹۹۹۹۹';
 distinct.report_url='https://www.codal.ir/Reports/Decision.aspx?LetterSerial=99999';
 assert.equal(checkFinancialEvidence(distinct,'ونوین').status,'READY_FOR_REVIEW');
 const mismatch={...distinct,letter_serial:'۸۸۸۸۸'};
 assert.ok(checkFinancialEvidence(mismatch,'ونوین').errors.includes('REPORT_LETTER_SERIAL_MISMATCH'));
 const invalid={...distinct,letter_serial:'not-a-serial'};
 assert.ok(checkFinancialEvidence(invalid,'ونوین').errors.includes('INVALID_LETTER_SERIAL'));
 const missing={...distinct,report_url:'https://www.codal.ir/Reports/Decision.aspx?OtherId=12345'};
 assert.ok(checkFinancialEvidence(missing,'ونوین').errors.includes('REPORT_LETTER_SERIAL_MISSING'));
 // READY_FOR_REVIEW remains review-only; it does not authenticate CODAL origin.
});

test('EPS selects the correct earnings numerator for standalone and consolidated statements',()=>{
 const a=sample();
 a.fields.net_income_attributable_to_parent={amount:1500,source_row:'سود قابل انتساب به مالکان شرکت اصلی',source_page:5};
 a.fields.weighted_average_shares={amount:500000000,unit:'SHARES',source_row:'میانگین موزون تعداد سهام',source_page:8};
 const standalone=calculateEPS(a,'ونوین');
 assert.equal(standalone.status,'EPS_READY_FOR_REVIEW');
 assert.equal(standalone.eps.valueRialPerShare,4);
 assert.equal(standalone.eps.incomeMetric,'net_income');
 assert.deepEqual(standalone.eps.netIncomeSource,{row:'سود خالص',page:4});
 assert.equal(standalone.eps.formula,'net_income_in_IRR / weighted_average_shares');
 a.statement_basis='CONSOLIDATED';
 const consolidated=calculateEPS(a,'ونوین');
 assert.equal(consolidated.status,'EPS_READY_FOR_REVIEW');
 assert.equal(consolidated.eps.valueRialPerShare,3);
 assert.equal(consolidated.eps.incomeMetric,'net_income_attributable_to_parent');
 assert.deepEqual(consolidated.eps.netIncomeSource,{row:'سود قابل انتساب به مالکان شرکت اصلی',page:5});
 assert.equal(consolidated.eps.formula,'net_income_attributable_to_parent_in_IRR / weighted_average_shares');
 const missingParent={...a,fields:{...a.fields}};delete missingParent.fields.net_income_attributable_to_parent;
 assert.ok(calculateEPS(missingParent,'ونوين').errors.includes('EPS_REQUIRES_PARENT_ATTRIBUTABLE_NET_INCOME_AND_WEIGHTED_AVERAGE_SHARES'));
 const missingStandalone={...a,statement_basis:'STANDALONE',fields:{...a.fields}};delete missingStandalone.fields.net_income;
 assert.ok(calculateEPS(missingStandalone,'ونوين').errors.includes('EPS_REQUIRES_NET_INCOME_AND_WEIGHTED_AVERAGE_SHARES'));
});
test('EPS scales filing units correctly and preserves standalone losses as negative EPS',()=>{
 const a=sample();a.fields.net_income={amount:-2,source_row:'زیان خالص',source_page:4};
 a.fields.weighted_average_shares={amount:1000000,unit:'SHARES',source_row:'میانگین موزون سهام',source_page:8};
 const r=calculateEPS(a,'ونوين');
 assert.equal(r.status,'EPS_READY_FOR_REVIEW');
 assert.equal(r.eps.valueRialPerShare,-2);
});
test('EPS rejects missing or invalid weighted-average share evidence',()=>{
 const a=sample();a.fields.net_income={amount:2500,source_row:'سود خالص',source_page:4};
 a.fields.weighted_average_shares={amount:0,unit:'SHARES',source_row:'میانگین موزون سهام',source_page:8};
 const r=calculateEPS(a,'ونوين');
 assert.equal(r.status,'INSUFFICIENT_EVIDENCE');
 assert.ok(r.errors.includes('INVALID_WEIGHTED_AVERAGE_SHARES'));
 assert.equal(r.eps,null);
});
test('EPS never substitutes closing shares outstanding for weighted-average shares',()=>{
 const a=sample();a.fields.net_income={amount:2500,source_row:'سود خالص',source_page:4};
 a.fields.shares_outstanding={amount:500000000,unit:'SHARES',source_row:'تعداد سهام پایان دوره',source_page:8};
 const r=calculateEPS(a,'ونوين');
 assert.equal(r.status,'INSUFFICIENT_EVIDENCE');
 assert.ok(r.errors.includes('EPS_REQUIRES_NET_INCOME_AND_WEIGHTED_AVERAGE_SHARES'));
});
test('EPS requires monetary income unit to match the filing unit',()=>{
 const a=sample();a.fields.net_income={amount:2500,unit:'IRR',source_row:'سود خالص',source_page:4};
 a.fields.weighted_average_shares={amount:500000000,unit:'SHARES',source_row:'میانگین موزون سهام',source_page:8};
 const r=calculateEPS(a,'ونوين');
 assert.equal(r.status,'INSUFFICIENT_EVIDENCE');
 assert.ok(r.errors.includes('INVALID_FIELD_UNIT'));
});
test('DPS requires AGM-approved total cash dividend and record-date eligible shares',()=>{
 const {calculateDPS}=require('../fundamental-evidence.js');
 const a=sample();a.dividend_status='APPROVED_BY_AGM';a.dividend_record_date='۱۴۰۵/۰۸/۱۰';
 a.dividend_approval_source_row='مصوبه مجمع عمومی عادی';a.dividend_approval_source_page=11;
 a.dividend_record_date_source_row='تاریخ ثبت جهت دریافت سود نقدی';a.dividend_record_date_source_page=11;
 a.fields.cash_dividend_approved_total={amount:1000,source_row:'مبلغ سود نقدی مصوب مجمع',source_page:12};
 a.fields.dividend_eligible_shares={amount:100000000,unit:'SHARES',source_row:'تعداد سهام مشمول سود در تاریخ ثبت',source_page:13};
 const r=calculateDPS(a,'ونوین');
 assert.equal(r.status,'DPS_READY_FOR_REVIEW');
 assert.equal(r.dps.valueRialPerShare,10);
 assert.equal(r.dps.currency,'IRR');
 assert.equal(r.dps.recordDate,a.dividend_record_date);
 assert.match(r.note,/not independently verified/);
});
test('DPS refuses proposed or paid-only status and invalid record dates',()=>{
 const {calculateDPS}=require('../fundamental-evidence.js');
 const a=sample();a.dividend_status='PROPOSED_BY_BOARD';a.dividend_record_date='۱۴۰۵/۰۸/۱۰';
 a.dividend_approval_source_row='پیشنهاد هیئت‌مدیره';a.dividend_approval_source_page=11;
 a.dividend_record_date_source_row='تاریخ ثبت پیشنهادی';a.dividend_record_date_source_page=11;
 a.fields.cash_dividend_approved_total={amount:1000,source_row:'پیشنهاد سود نقدی',source_page:12};
 a.fields.dividend_eligible_shares={amount:100000000,unit:'SHARES',source_row:'سهام مشمول',source_page:13};
 assert.ok(calculateDPS(a,'ونوین').errors.includes('DIVIDEND_NOT_APPROVED_BY_AGM'));
 a.dividend_status='APPROVED_BY_AGM';a.dividend_record_date='۱۴۰۵/۱۳/۰۱';
 assert.ok(calculateDPS(a,'ونوین').errors.includes('INVALID_DIVIDEND_RECORD_DATE'));
});
test('DPS never substitutes closing shares outstanding for record-date eligible shares',()=>{
 const {calculateDPS}=require('../fundamental-evidence.js');
 const a=sample();a.dividend_status='APPROVED_BY_AGM';a.dividend_record_date='۱۴۰۵/۰۸/۱۰';
 a.fields.cash_dividend_approved_total={amount:1000,source_row:'سود نقدی مصوب',source_page:12};
 a.fields.shares_outstanding={amount:100000000,unit:'SHARES',source_row:'تعداد سهام پایان دوره',source_page:13};
 const r=calculateDPS(a,'ونوین');
 assert.equal(r.status,'INSUFFICIENT_EVIDENCE');
 assert.ok(r.errors.includes('DPS_REQUIRES_APPROVED_CASH_DIVIDEND_TOTAL_AND_RECORD_DATE_ELIGIBLE_SHARES'));
});
test('DPS rejects negative approved dividend totals and currency-unit mismatch',()=>{
 const {calculateDPS}=require('../fundamental-evidence.js');
 const a=sample();a.dividend_status='APPROVED_BY_AGM';a.dividend_record_date='۱۴۰۵/۰۸/۱۰';
 a.fields.cash_dividend_approved_total={amount:-1,source_row:'سود نقدی مصوب',source_page:12};
 a.fields.dividend_eligible_shares={amount:100000000,unit:'SHARES',source_row:'سهام مشمول',source_page:13};
 assert.ok(calculateDPS(a,'ونوین').errors.includes('NEGATIVE_FINANCIAL_AMOUNT'));
 a.fields.cash_dividend_approved_total.amount=1000;a.fields.cash_dividend_approved_total.unit='IRR';
 assert.ok(calculateDPS(a,'ونوین').errors.includes('INVALID_FIELD_UNIT'));
});

test('DPS requires traceable AGM resolution and official record-date rows',()=>{
 const {calculateDPS}=require('../fundamental-evidence.js');
 const a=sample();a.dividend_status='APPROVED_BY_AGM';a.dividend_record_date='۱۴۰۵/۰۸/۱۰';
 a.fields.cash_dividend_approved_total={amount:1000,source_row:'سود نقدی مصوب',source_page:12};
 a.fields.dividend_eligible_shares={amount:100000000,unit:'SHARES',source_row:'سهام مشمول',source_page:13};
 assert.ok(calculateDPS(a,'ونوین').errors.includes('UNTRACEABLE_DIVIDEND_APPROVAL_OR_RECORD_DATE'));
 a.dividend_approval_source_row='مصوبه مجمع';a.dividend_approval_source_page=11;
 a.dividend_record_date_source_row='تاریخ ثبت';a.dividend_record_date_source_page=11;
 const r=calculateDPS(a,'ونوین');
 assert.equal(r.status,'DPS_READY_FOR_REVIEW');
 assert.equal(r.dps.approvalSource.page,11);
 assert.equal(r.dps.recordDateSource.page,11);
});

test('financial ratios disclose margins, returns, leverage and cash conversion from traceable fields',()=>{
 const {calculateFinancialRatios}=require('../fundamental-evidence.js');
 const a=sample();a.audit_status='AUDITED';a.statement_basis='CONSOLIDATED';a.period_start='۱۴۰۵/۰۱/۰۱';
 a.fields={
  revenue:{amount:8000,source_row:'درآمدهای عملیاتی',source_page:3},
  operating_profit:{amount:1600,source_row:'سود عملیاتی',source_page:4},
  net_income:{amount:1900,source_row:'سود خالص',source_page:5},
  net_income_attributable_to_parent:{amount:2000,source_row:'سود قابل انتساب به مالکان اصلی',source_page:5},
  total_assets:{amount:10000,measurement_date:'۱۴۰۵/۰۶/۳۱',source_row:'جمع دارایی‌ها',source_page:7},
  total_liabilities:{amount:6000,measurement_date:'۱۴۰۵/۰۶/۳۱',source_row:'جمع بدهی‌ها',source_page:7},
  equity:{amount:4000,measurement_date:'۱۴۰۵/۰۶/۳۱',source_row:'حقوق مالکانه',source_page:7},
  equity_attributable_to_parent:{amount:4000,measurement_date:'۱۴۰۵/۰۶/۳۱',source_row:'حقوق مالکانه قابل انتساب به مالکان شرکت اصلی',source_page:7},
  beginning_total_assets:{amount:8000,measurement_date:'۱۴۰۵/۰۱/۰۱',source_row:'جمع دارایی‌ها ابتدای دوره',source_page:7},
  beginning_equity_attributable_to_parent:{amount:3000,measurement_date:'۱۴۰۵/۰۱/۰۱',source_row:'حقوق مالکانه قابل انتساب ابتدای دوره',source_page:7},
  operating_cash_flow:{amount:1000,source_row:'جریان نقد عملیاتی',source_page:9},
  shares_outstanding:{amount:100000000,unit:'SHARES',source_row:'تعداد سهام پایان دوره',source_page:2},
  weighted_average_shares:{amount:100000000,unit:'SHARES',source_row:'میانگین موزون سهام',source_page:2}
 };
 const price={status:'VERIFIED_MARKET_CLOSE',symbol:'ونوین',closeRialPerShare:1000,marketDate:'۱۴۰۵/۰۸/۱۱',priceBasis:'RAW',source:'VERIFIED_DAILY_MARKET_HISTORY'};
 const r=calculateFinancialRatios(a,'ونوین',{marketPriceEvidence:price,asOfDate:'۱۴۰۵/۰۸/۱۲'});
 assert.equal(r.status,'FINANCIAL_RATIOS_READY_FOR_REVIEW');
 assert.equal(r.ratios.operatingMarginPct,20);
 assert.equal(r.ratios.netMarginPct,23.75);
 assert.ok(Math.abs(r.ratios.roePct-(2000/3500*100))<1e-12);
 assert.ok(Math.abs(r.ratios.roaPct-(1900/9000*100))<1e-12);
 const parentOnly={...a,fields:{...a.fields}};delete parentOnly.fields.net_income;
 const parentOnlyRatios=calculateFinancialRatios(parentOnly,'ونوین');
 assert.equal(parentOnlyRatios.ratios.netMarginPct,undefined);
 assert.equal(parentOnlyRatios.ratios.roaPct,undefined);
 assert.ok(parentOnlyRatios.flags.includes('ROA_REQUIRES_TOTAL_NET_INCOME_AND_BEGINNING_AND_ENDING_ASSETS'));
 assert.equal(r.ratios.liabilitiesToAssetsPct,60);
 assert.equal(r.ratios.liabilitiesToEquity,1.5);
 assert.ok(Math.abs(r.ratios.operatingCashFlowToNetIncome-(1000/1900))<1e-12);
 assert.equal(r.valuation.pe,null);
 assert.equal(r.valuation.pb,null);
 assert.equal(r.valuation.ps,null);
 assert.ok(r.flags.includes('PB_PS_REQUIRE_DATED_MARKET_SHARE_BASIS'));
 assert.ok(r.flags.includes('LOW_OPERATING_CASH_FLOW_CONVERSION'));
});
test('liquidity ratios require traceable same-unit current assets, liabilities, inventory and cash',()=>{
 const {calculateFinancialRatios}=require('../fundamental-evidence.js');
 const a=sample();
 a.fields={
  current_assets:{amount:900,measurement_date:'۱۴۰۵/۰۶/۳۱',source_row:'جمع دارایی‌های جاری',source_page:7},
  current_liabilities:{amount:600,measurement_date:'۱۴۰۵/۰۶/۳۱',source_row:'جمع بدهی‌های جاری',source_page:7},
  inventories:{amount:180,measurement_date:'۱۴۰۵/۰۶/۳۱',source_row:'موجودی مواد و کالا',source_page:7},
  prepaid_expenses:{amount:60,measurement_date:'۱۴۰۵/۰۶/۳۱',source_row:'پیش‌پرداخت‌ها',source_page:7},
  cash_and_cash_equivalents:{amount:120,measurement_date:'۱۴۰۵/۰۶/۳۱',source_row:'موجودی نقد و بانک',source_page:7}
 };
 const r=calculateFinancialRatios(a,'ونوین');
 assert.equal(r.status,'FINANCIAL_RATIOS_READY_FOR_REVIEW');
 assert.equal(r.liquidity.status,'READY_FOR_REVIEW');
 assert.equal(r.ratios.currentRatio,1.5);
 assert.equal(r.ratios.quickRatio,1.1);
 assert.equal(r.ratios.cashRatio,0.2);
 assert.deepEqual(r.liquidity.missingInputs,[]);
});
test('missing inventory or cash is never silently treated as zero in liquidity ratios',()=>{
 const {calculateFinancialRatios}=require('../fundamental-evidence.js');
 const a=sample();
 a.fields={
  current_assets:{amount:900,measurement_date:'۱۴۰۵/۰۶/۳۱',source_row:'جمع دارایی‌های جاری',source_page:7},
  current_liabilities:{amount:600,measurement_date:'۱۴۰۵/۰۶/۳۱',source_row:'جمع بدهی‌های جاری',source_page:7}
 };
 const r=calculateFinancialRatios(a,'ونوین');
 assert.equal(r.ratios.currentRatio,1.5);
 assert.equal(r.ratios.quickRatio,undefined);
 assert.equal(r.ratios.cashRatio,undefined);
 assert.deepEqual(r.liquidity.missingInputs,['inventories','prepaid_expenses','cash_and_cash_equivalents']);
 assert.ok(r.flags.includes('QUICK_RATIO_REQUIRES_CURRENT_ASSETS_INVENTORIES_PREPAIDS_AND_LIABILITIES'));
 assert.ok(r.flags.includes('CASH_RATIO_REQUIRES_CASH_AND_CURRENT_LIABILITIES'));
});
test('liquidity ratios fail closed when current liabilities are zero',()=>{
 const {calculateFinancialRatios}=require('../fundamental-evidence.js');
 const a=sample();
 a.fields={
  current_assets:{amount:900,measurement_date:'۱۴۰۵/۰۶/۳۱',source_row:'جمع دارایی‌های جاری',source_page:7},
  current_liabilities:{amount:0,measurement_date:'۱۴۰۵/۰۶/۳۱',source_row:'جمع بدهی‌های جاری',source_page:7},
  inventories:{amount:180,measurement_date:'۱۴۰۵/۰۶/۳۱',source_row:'موجودی مواد و کالا',source_page:7},
  cash_and_cash_equivalents:{amount:120,measurement_date:'۱۴۰۵/۰۶/۳۱',source_row:'موجودی نقد و بانک',source_page:7}
 };
 const r=calculateFinancialRatios(a,'ونوین');
 assert.equal(r.liquidity.status,'INSUFFICIENT_EVIDENCE');
 assert.equal(r.liquidity.currentRatio,null);
 assert.equal(r.liquidity.quickRatio,null);
 assert.equal(r.liquidity.cashRatio,null);
 assert.ok(r.flags.includes('LIQUIDITY_RATIOS_UNAVAILABLE_NON_POSITIVE_CURRENT_LIABILITIES'));
});
test('liquidity evidence rejects negative components and impossible balance-sheet subsets',()=>{
 const {checkFinancialEvidence}=require('../fundamental-evidence.js');
 const negative=sample();
 negative.fields={
  current_assets:{amount:900,measurement_date:'۱۴۰۵/۰۶/۳۱',source_row:'جمع دارایی‌های جاری',source_page:7},
  current_liabilities:{amount:600,measurement_date:'۱۴۰۵/۰۶/۳۱',source_row:'جمع بدهی‌های جاری',source_page:7},
  inventories:{amount:-1,measurement_date:'۱۴۰۵/۰۶/۳۱',source_row:'موجودی مواد و کالا',source_page:7}
 };
 assert.ok(checkFinancialEvidence(negative,'ونوین').errors.includes('NEGATIVE_FINANCIAL_AMOUNT'));
 const impossible=sample();
 impossible.fields={
  total_assets:{amount:1000,measurement_date:'۱۴۰۵/۰۶/۳۱',source_row:'جمع دارایی‌ها',source_page:7},
  current_assets:{amount:900,measurement_date:'۱۴۰۵/۰۶/۳۱',source_row:'جمع دارایی‌های جاری',source_page:7},
  current_liabilities:{amount:600,measurement_date:'۱۴۰۵/۰۶/۳۱',source_row:'جمع بدهی‌های جاری',source_page:7},
  inventories:{amount:950,measurement_date:'۱۴۰۵/۰۶/۳۱',source_row:'موجودی مواد و کالا',source_page:7},
  cash_and_cash_equivalents:{amount:920,measurement_date:'۱۴۰۵/۰۶/۳۱',source_row:'موجودی نقد و بانک',source_page:7}
 };
 const result=checkFinancialEvidence(impossible,'ونوین');
 assert.ok(result.errors.includes('INVENTORIES_EXCEED_CURRENT_ASSETS'));
 assert.ok(result.errors.includes('CASH_EXCEEDS_CURRENT_ASSETS'));
 assert.equal(result.status,'INSUFFICIENT_EVIDENCE');
 const overlap=sample();
 overlap.fields={
  current_assets:{amount:900,measurement_date:'۱۴۰۵/۰۶/۳۱',source_row:'جمع دارایی‌های جاری',source_page:7},
  inventories:{amount:850,measurement_date:'۱۴۰۵/۰۶/۳۱',source_row:'موجودی مواد و کالا',source_page:7},
  prepaid_expenses:{amount:100,measurement_date:'۱۴۰۵/۰۶/۳۱',source_row:'پیش‌پرداخت‌ها',source_page:7}
 };
 assert.ok(checkFinancialEvidence(overlap,'ونوین').errors.includes('INVENTORY_AND_PREPAID_EXCEED_CURRENT_ASSETS'));
});
test('all disclosed current-asset components reconcile to current assets',()=>{
 const {checkFinancialEvidence}=require('../fundamental-evidence.js');
 const a=sample();
 a.fields={
  current_assets:{amount:900,measurement_date:'۱۴۰۵/۰۶/۳۱',source_row:'جمع دارایی‌های جاری',source_page:7},
  inventories:{amount:400,measurement_date:'۱۴۰۵/۰۶/۳۱',source_row:'موجودی مواد و کالا',source_page:7},
  prepaid_expenses:{amount:200,measurement_date:'۱۴۰۵/۰۶/۳۱',source_row:'پیش‌پرداخت‌ها',source_page:7},
  cash_and_cash_equivalents:{amount:400,measurement_date:'۱۴۰۵/۰۶/۳۱',source_row:'موجودی نقد و بانک',source_page:7}
 };
 assert.ok(checkFinancialEvidence(a,'ونوین').errors.includes('DISCLOSED_CURRENT_ASSET_COMPONENTS_EXCEED_CURRENT_ASSETS'));
});
test('free cash flow requires explicit positive-outflow normalization and traceable PPE capex',()=>{
 const {checkFinancialEvidence,calculateFinancialRatios,marketOrdinal}=require('../fundamental-evidence.js');
test('exports a shared market date ordinal for Jalali and compact Gregorian dates',()=>{
 assert.equal(typeof marketOrdinal,'function');
 assert.equal(marketOrdinal('1405/04/19'),marketOrdinal('20260710'));
 assert.equal(marketOrdinal('20260230'),null);
});
 const a=sample();
 a.fields.revenue={amount:1000,source_row:'درآمد عملیاتی',source_page:4};
 a.fields.operating_cash_flow={amount:100,source_row:'جریان نقد عملیاتی',source_page:6};
 a.fields.capital_expenditures_ppe={amount:20,reported_amount:-20,sign_convention:'OUTFLOW_POSITIVE',source_row:'خرید دارایی ثابت مشهود',source_page:6};
 const checked=checkFinancialEvidence(a,'ونوين');
 assert.equal(checked.status,'READY_FOR_REVIEW');
 const ratios=calculateFinancialRatios(a,'ونوين');
 assert.equal(ratios.cashFlowQuality.status,'READY_FOR_REVIEW');
 assert.equal(ratios.cashFlowQuality.freeCashFlowRial,80000000);
 assert.equal(ratios.ratios.freeCashFlowMarginPct,8);
});
test('free cash flow is withheld when capex sign normalization is missing or inconsistent',()=>{
 const {checkFinancialEvidence}=require('../fundamental-evidence.js');
 const a=sample();
 a.fields.capital_expenditures_ppe={amount:20,reported_amount:-15,source_row:'خرید دارایی ثابت مشهود',source_page:6};
 assert.ok(checkFinancialEvidence(a,'ونوين').errors.includes('INVALID_CAPEX_SIGN_NORMALIZATION'));
 a.fields.capital_expenditures_ppe={amount:-20,reported_amount:-20,sign_convention:'OUTFLOW_POSITIVE',source_row:'خرید دارایی ثابت مشهود',source_page:6};
 assert.ok(checkFinancialEvidence(a,'ونوين').errors.includes('NEGATIVE_FINANCIAL_AMOUNT'));
});
test('free cash flow is not imputed when the PPE capex row is missing',()=>{
 const {calculateFinancialRatios}=require('../fundamental-evidence.js');
 const a=sample();a.fields.operating_cash_flow={amount:100,source_row:'جریان نقد عملیاتی',source_page:6};
 const ratios=calculateFinancialRatios(a,'ونوين');
 assert.equal(ratios.cashFlowQuality.status,'INSUFFICIENT_EVIDENCE');
 assert.equal(ratios.cashFlowQuality.freeCashFlowRial,null);
 assert.deepEqual(ratios.cashFlowQuality.missingInputs,['capital_expenditures_ppe']);
 assert.equal(ratios.ratios.freeCashFlowMarginPct,undefined);
});
test('earnings quality calculates accrual intensity only from dated opening and closing assets',()=>{
 const {checkFinancialEvidence,calculateFinancialRatios}=require('../fundamental-evidence.js');
 const a=sample();a.period_start='۱۴۰۵/۰۱/۰۱';
 Object.assign(a.fields,{
  net_income:{amount:1900,source_row:'سود خالص',source_page:5},
  operating_cash_flow:{amount:1000,source_row:'جریان نقد عملیاتی',source_page:9},
  total_assets:{amount:10000,measurement_date:'۱۴۰۵/۰۶/۳۱',source_row:'جمع دارایی‌ها پایان دوره',source_page:7},
  beginning_total_assets:{amount:9000,measurement_date:'۱۴۰۵/۰۱/۰۱',source_row:'جمع دارایی‌ها ابتدای دوره',source_page:7},
  capital_expenditures_ppe:{amount:200,reported_amount:-200,sign_convention:'OUTFLOW_POSITIVE',source_row:'خرید دارایی ثابت مشهود',source_page:9}
 });
 assert.equal(checkFinancialEvidence(a,'ونوين').status,'READY_FOR_REVIEW');
 const r=calculateFinancialRatios(a,'ونوين');
 assert.equal(r.earningsQuality.status,'READY_FOR_REVIEW');
 assert.equal(r.earningsQuality.accrualQuality.accrualsRial,900000000);
 assert.ok(Math.abs(r.ratios.accrualsToAverageAssetsPct-(900/9500*100))<1e-10);
 assert.equal(r.ratios.freeCashFlowToNetIncomePct,800/1900*100);
 assert.equal(r.earningsQuality.accrualQuality.interpretation,'NET_INCOME_EXCEEDS_OPERATING_CASH_FLOW');
});
test('earnings quality withholds accrual intensity when opening assets are undated or not at period start',()=>{
 const {checkFinancialEvidence}=require('../fundamental-evidence.js');
 const a=sample();a.period_start='۱۴۰۵/۰۱/۰۱';
 a.fields.total_assets={amount:10000,measurement_date:'۱۴۰۵/۰۶/۳۱',source_row:'جمع دارایی‌ها پایان دوره',source_page:7};
 a.fields.beginning_total_assets={amount:9000,measurement_date:'۱۴۰۴/۱۲/۲۹',source_row:'جمع دارایی‌ها ابتدای دوره',source_page:7};
 assert.ok(checkFinancialEvidence(a,'ونوين').errors.includes('BEGINNING_ASSETS_DATE_MISMATCH'));
 delete a.fields.beginning_total_assets.measurement_date;
 assert.ok(checkFinancialEvidence(a,'ونوين').errors.includes('BEGINNING_ASSETS_DATE_MISMATCH'));
 delete a.period_start;
 assert.ok(checkFinancialEvidence(a,'ونوين').errors.includes('BEGINNING_ASSETS_REQUIRES_VALID_PERIOD_START'));
});
test('earnings quality reports partial evidence and never imputes opening assets',()=>{
 const {calculateFinancialRatios}=require('../fundamental-evidence.js');
 const a=sample();a.fields.operating_cash_flow={amount:100,source_row:'جریان نقد عملیاتی',source_page:9};
 a.fields.capital_expenditures_ppe={amount:20,reported_amount:-20,sign_convention:'OUTFLOW_POSITIVE',source_row:'خرید دارایی ثابت مشهود',source_page:9};
 const r=calculateFinancialRatios(a,'ونوين');
 assert.equal(r.earningsQuality.status,'PARTIAL_EVIDENCE');
 assert.equal(r.earningsQuality.accrualQuality.status,'INSUFFICIENT_EVIDENCE');
 assert.deepEqual(r.earningsQuality.accrualQuality.missingInputs,['beginning_total_assets','total_assets']);
 assert.equal(r.ratios.accrualsToAverageAssetsPct,undefined);
});
test('valuation multiples are withheld for stale, unverified or wrong-symbol market prices',()=>{
 const {calculateFinancialRatios}=require('../fundamental-evidence.js');
 const a=sample();a.fields.weighted_average_shares={amount:100000000,unit:'SHARES',source_row:'میانگین موزون',source_page:2};
 a.fields.net_income_attributable_to_parent={amount:2000,source_row:'سود منتسب',source_page:4};
 const price={status:'VERIFIED_MARKET_CLOSE',symbol:'ونوین',closeRialPerShare:1000,marketDate:'۱۴۰۵/۰۷/۰۱',source:'VERIFIED_DAILY_MARKET_HISTORY'};
 const stale=calculateFinancialRatios(a,'ونوین',{marketPriceEvidence:price,asOfDate:'۱۴۰۵/۰۸/۱۲'});
 assert.equal(stale.valuation.status,'INSUFFICIENT_MARKET_PRICE_EVIDENCE');
 const wrong=calculateFinancialRatios(a,'ونوین',{marketPriceEvidence:{...price,symbol:'فولاد',marketDate:'۱۴۰۵/۰۸/۱۱'},asOfDate:'۱۴۰۵/۰۸/۱۲'});
 assert.equal(wrong.valuation.status,'INSUFFICIENT_MARKET_PRICE_EVIDENCE');
 assert.ok(wrong.flags.includes('VALUATION_MULTIPLES_WITHHELD_STALE_OR_UNVERIFIED_PRICE'));
});

test('valuation multiples accept verified Gregorian market-history dates and reject future closes',()=>{
 const {calculateFinancialRatios}=require('../fundamental-evidence.js');
 const a=sample();a.fields.weighted_average_shares={amount:100000000,unit:'SHARES',source_row:'میانگین موزون',source_page:2};
 a.fields.net_income_attributable_to_parent={amount:2000,source_row:'سود منتسب',source_page:4};
 const base={status:'VERIFIED_MARKET_CLOSE',symbol:'ونوین',closeRialPerShare:1000,source:'VERIFIED_HISTORICAL_QUOTE_EVENT'};
 const ok=calculateFinancialRatios(a,'ونوین',{marketPriceEvidence:{...base,marketDate:'20261105'},asOfDate:'20261106'});
 assert.equal(ok.valuation.status,'VALUATION_MULTIPLES_READY_FOR_REVIEW');
 const future=calculateFinancialRatios(a,'ونوین',{marketPriceEvidence:{...base,marketDate:'20261107'},asOfDate:'20261106'});
 assert.equal(future.valuation.status,'INSUFFICIENT_MARKET_PRICE_EVIDENCE');
});

test('P/B and P/S require matching independent market-price and point-in-time share bases',()=>{
 const {calculateFinancialRatios}=require('../fundamental-evidence.js');
 const a=sample();a.audit_status='AUDITED';a.statement_basis='STANDALONE';
 Object.assign(a.fields,{
  revenue:{amount:8000,source_row:'درآمد',source_page:4},
  equity:{amount:4000,measurement_date:'۱۴۰۵/۰۶/۳۱',source_row:'حقوق مالکانه',source_page:7},
  net_income_attributable_to_parent:{amount:2000,source_row:'سود منتسب',source_page:5},
  weighted_average_shares:{amount:100000000,unit:'SHARES',source_row:'میانگین موزون',source_page:3},
  shares_outstanding:{amount:100000000,unit:'SHARES',source_row:'تعداد پایان دوره',source_page:3}
 });
 const options={marketPriceEvidence:{status:'VERIFIED_MARKET_CLOSE',symbol:'ونوین',closeRialPerShare:1000,marketDate:'۱۴۰۵/۰۸/۱۱',priceBasis:'RAW',source:'VERIFIED_DAILY_MARKET_HISTORY'},asOfDate:'۱۴۰۵/۰۸/۱۲'};
 const absent=calculateFinancialRatios(a,'ونوین',options);
 assert.equal(absent.valuation.pe,null);assert.equal(absent.valuation.pb,null);assert.equal(absent.valuation.ps,null);
 const basis={symbol:'ونوین',sharesOutstanding:200000000,unit:'SHARES',asOfDate:'۱۴۰۵/۰۸/۱۱',priceBasis:'RAW',sourceRow:'تعداد سهام تاریخ قیمت',sourcePage:9};
 const valid=calculateFinancialRatios(a,'ونوین',{...options,valuationShareBasis:basis});
 assert.equal(valid.valuation.pe,null);assert.equal(valid.valuation.pb,50);assert.equal(valid.valuation.ps,null);
 assert.equal(valid.valuation.priceBasis,'RAW');
 assert.equal(valid.valuation.valuationSharesAsOfDate,'۱۴۰۵/۰۸/۱۱');
 const quoteWithoutBasis={...options.marketPriceEvidence};delete quoteWithoutBasis.priceBasis;
 const unverifiedQuoteBasis=calculateFinancialRatios(a,'ونوین',{...options,marketPriceEvidence:quoteWithoutBasis,valuationShareBasis:basis});
 assert.equal(unverifiedQuoteBasis.valuation.pb,null);assert.equal(unverifiedQuoteBasis.valuation.ps,null);
 assert.ok(unverifiedQuoteBasis.flags.includes('PB_PS_REQUIRE_MATCHING_PRICE_AND_SHARE_BASES'));
 const mismatch=calculateFinancialRatios(a,'ونوین',{...options,valuationShareBasis:{...basis,priceBasis:'ADJUSTED'}});
 assert.equal(mismatch.valuation.pb,null);assert.equal(mismatch.valuation.ps,null);
 assert.ok(mismatch.flags.includes('PB_PS_REQUIRE_MATCHING_PRICE_AND_SHARE_BASES'));
 for(const invalid of [{...basis,symbol:'فولاد'},{...basis,asOfDate:'۱۴۰۵/۰۸/۱۰'},{...basis,sourceRow:''},{...basis,sharesOutstanding:1.5}]){
  const bad=calculateFinancialRatios(a,'ونوین',{...options,valuationShareBasis:invalid});
  assert.equal(bad.valuation.pb,null);assert.equal(bad.valuation.ps,null);assert.equal(bad.valuation.pe,null);
 }
});

test('P/E and P/S only use complete 12-month financial flows; P/B remains a dated balance-sheet multiple',()=>{
 const {calculateFinancialRatios}=require('../fundamental-evidence.js');
 const a=sample();a.audit_status='AUDITED';a.statement_basis='STANDALONE';
 Object.assign(a.fields,{
  revenue:{amount:8000,source_row:'فروش',source_page:4},
  equity:{amount:4000,measurement_date:'۱۴۰۵/۰۶/۳۱',source_row:'حقوق مالکانه',source_page:7},
  net_income_attributable_to_parent:{amount:2000,source_row:'سود منتسب',source_page:5},
  weighted_average_shares:{amount:100000000,unit:'SHARES',source_row:'میانگین موزون',source_page:3}
 });
 const options={marketPriceEvidence:{status:'VERIFIED_MARKET_CLOSE',symbol:'ونوین',closeRialPerShare:1000,marketDate:'۱۴۰۵/۰۸/۱۱',priceBasis:'RAW',source:'VERIFIED_DAILY_MARKET_HISTORY'},asOfDate:'۱۴۰۵/۰۸/۱۲',
  valuationShareBasis:{symbol:'ونوین',sharesOutstanding:200000000,unit:'SHARES',asOfDate:'۱۴۰۵/۰۸/۱۱',priceBasis:'RAW',sourceRow:'تعداد سهام',sourcePage:9}};
 const interim=calculateFinancialRatios({...a,period_start:'۱۴۰۵/۰۱/۰۱'},'ونوین',options);
 assert.equal(interim.valuation.pe,null);assert.equal(interim.valuation.ps,null);
 assert.equal(interim.valuation.pb,50);
 assert.ok(interim.flags.includes('PE_PS_REQUIRE_COMPLETE_TWELVE_MONTH_EARNINGS_AND_REVENUE'));
 const annual=calculateFinancialRatios({...a,period_start:'۱۴۰۴/۰۷/۰۱'},'ونوین',options);
 assert.equal(annual.valuation.pe,50);assert.equal(annual.valuation.ps,25);assert.equal(annual.valuation.pb,50);
 assert.ok([365,366].includes(annual.valuation.financialFlowCoverageDays));
 const undocumented=calculateFinancialRatios(a,'ونوین',options);
 assert.equal(undocumented.valuation.pe,null);assert.equal(undocumented.valuation.ps,null);
 assert.equal(undocumented.valuation.pb,50);
});


test('limited review remains distinct from full audit and validates assurance conclusion',()=>{
 const x=sample();x.audit_status='LIMITED_REVIEW';x.assurance_conclusion='QUALIFIED';
 const r=checkFinancialEvidence(x,'ونوین');assert.equal(r.status,'READY_FOR_REVIEW');assert.equal(r.assuranceConclusion,'QUALIFIED');
 x.assurance_conclusion='FULL_AUDIT';assert.ok(checkFinancialEvidence(x,'ونوین').errors.includes('INVALID_ASSURANCE_CONCLUSION'));
});

 
test('exact XLSX worksheet/cell traceability is accepted only for review',()=>{
 const a=sample();a.fields.net_income={amount:2000,source_row:'سود خالص',
  source_sheet_index:2,source_sheet_name:'صورت مالی',source_label_cell:'A17',source_value_cell:'D17'};
 const r=checkFinancialEvidence(a,'ونوین');
 assert.equal(r.status,'READY_FOR_REVIEW');
 assert.equal(r.fields[0].source_page,undefined);
 assert.equal(r.fields[0].source_sheet_index,2);
 assert.equal(r.fields[0].source_sheet_name,'صورت مالی');
 assert.equal(r.fields[0].source_label_cell,'A17');
 assert.equal(r.fields[0].source_value_cell,'D17');
 assert.match(r.note,/does not authenticate/);
});

test('rejects reused XLSX numeric source cells across metrics but allows identical addresses on different sheets',()=>{
 const make=secondSheetIndex=>{
  const a=sample();
  a.fields={
   revenue:{amount:8000,source_row:'درآمد',source_sheet_index:1,source_sheet_name:'صورت مالی',
    source_label_cell:'A1',source_value_cell:'D1'},
   net_income:{amount:2000,source_row:'سود خالص',source_sheet_index:secondSheetIndex,
    source_sheet_name:secondSheetIndex===1?'صورت مالی':'سود و زیان',
    source_label_cell:'B1',source_value_cell:'D1'}
  };
  return a;
 };
 const duplicate=checkFinancialEvidence(make(1),'ونوین');
 assert.equal(duplicate.status,'INSUFFICIENT_EVIDENCE');
 assert.ok(duplicate.errors.includes('DUPLICATE_XLSX_VALUE_CELL_REFERENCE'));
 const separateSheets=checkFinancialEvidence(make(2),'ونوین');
 assert.equal(separateSheets.status,'READY_FOR_REVIEW');
});

test('incomplete, conflicting or malformed XLSX cell references remain untraceable',()=>{
 for(const patch of [
  {source_sheet_index:1},
  {source_sheet_index:1,source_sheet_name:'Sheet 1',source_label_cell:'A1'},
  {source_sheet_index:1,source_sheet_name:'Sheet 1',source_label_cell:'A1',source_value_cell:'A1'},
  {source_sheet_index:1,source_sheet_name:'Sheet 1',source_label_cell:'A1',source_value_cell:'B2'},
  {source_sheet_index:21,source_sheet_name:'Sheet 1',source_label_cell:'A1',source_value_cell:'B1'},
  {source_sheet_index:1,source_sheet_name:'Sheet'+String.fromCharCode(1),source_label_cell:'A1',source_value_cell:'B1'},
  {source_page:4,source_sheet_index:1,source_sheet_name:'Sheet 1',source_label_cell:'A1',source_value_cell:'B1'}
 ]){
  const a=sample();a.fields.net_income={amount:2000,source_row:'سود خالص',...patch};
  assert.ok(checkFinancialEvidence(a,'ونوین').errors.includes('UNTRACEABLE_FIELD'));
 }
});

test('XLSX source coordinates respect Excel worksheet row and column limits',()=>{
 const make=(label,value)=>{
  const a=sample();
  a.fields.net_income={amount:2000,source_row:'سود خالص',
   source_sheet_index:2,source_sheet_name:'صورت مالی',
   source_label_cell:label,source_value_cell:value};
  return a;
 };
 const boundary=checkFinancialEvidence(make('XFC1048576','XFD1048576'),'ونوین');
 assert.equal(boundary.status,'READY_FOR_REVIEW');
 for(const [label,value] of [
  ['XFE17','XFD17'],
  ['A1048577','B1048577'],
  ['ZZZ17','ZZY17']
 ]){
  const result=checkFinancialEvidence(make(label,value),'ونوین');
  assert.equal(result.status,'INSUFFICIENT_EVIDENCE');
  assert.ok(result.errors.includes('UNTRACEABLE_FIELD'));
 }
});

test('derived EPS, DPS and ratio outputs preserve exact XLSX source coordinates',()=>{
 const x=sample();x.statement_basis='CONSOLIDATED';
 x.fields.net_income_attributable_to_parent={amount:2000,source_row:'سود منتسب',
  source_sheet_index:2,source_sheet_name:'صورت مالی',source_label_cell:'A17',source_value_cell:'D17'};
 x.fields.weighted_average_shares={amount:100000000,unit:'SHARES',source_row:'میانگین موزون سهام',
  source_sheet_index:2,source_sheet_name:'صورت مالی',source_label_cell:'A18',source_value_cell:'D18'};
 const eps=calculateEPS(x,'ونوین');
 assert.equal(eps.status,'EPS_READY_FOR_REVIEW');
 assert.deepEqual(eps.eps.netIncomeSource,{row:'سود منتسب',sheetIndex:2,sheetName:'صورت مالی',labelCell:'A17',valueCell:'D17'});
 assert.deepEqual(eps.eps.weightedAverageSharesSource,{row:'میانگین موزون سهام',sheetIndex:2,sheetName:'صورت مالی',labelCell:'A18',valueCell:'D18'});

 const d=sample();
 d.dividend_status='APPROVED_BY_AGM';d.dividend_record_date='۱۴۰۵/۰۷/۱۵';
 d.dividend_approval_source_row='مصوبه مجمع';d.dividend_approval_source_page=10;
 d.dividend_record_date_source_row='تاریخ ثبت';d.dividend_record_date_source_page=11;
 d.fields.cash_dividend_approved_total={amount:1000,source_row:'کل سود نقدی مصوب',
  source_sheet_index:3,source_sheet_name:'تصمیم مجمع',source_label_cell:'B8',source_value_cell:'F8'};
 d.fields.dividend_eligible_shares={amount:100000000,unit:'SHARES',source_row:'سهام مشمول سود',
  source_sheet_index:3,source_sheet_name:'تصمیم مجمع',source_label_cell:'B9',source_value_cell:'F9'};
 const dps=calculateDPS(d,'ونوین');
 assert.equal(dps.status,'DPS_READY_FOR_REVIEW');
 assert.deepEqual(dps.dps.totalDividendSource,{row:'کل سود نقدی مصوب',sheetIndex:3,sheetName:'تصمیم مجمع',labelCell:'B8',valueCell:'F8'});
 assert.deepEqual(dps.dps.eligibleSharesSource,{row:'سهام مشمول سود',sheetIndex:3,sheetName:'تصمیم مجمع',labelCell:'B9',valueCell:'F9'});

 const ratiosInput=sample();
 ratiosInput.fields.revenue={amount:8000,source_row:'درآمد',
  source_sheet_index:1,source_sheet_name:'سود و زیان',source_label_cell:'A2',source_value_cell:'D2'};
 const ratios=calculateFinancialRatios(ratiosInput,'ونوین');
 assert.equal(ratios.status,'FINANCIAL_RATIOS_READY_FOR_REVIEW');
 assert.deepEqual(ratios.sources.find(x=>x.metric==='revenue'),
  {metric:'revenue',row:'درآمد',sheetIndex:1,sheetName:'سود و زیان',labelCell:'A2',valueCell:'D2'});
 assert.deepEqual(ratios.sources.find(x=>x.metric==='net_income'),
  {metric:'net_income',row:'سود خالص',page:4});
});

test('earnings quality does not substitute parent-attributable net income for missing total net income',()=>{
 const {calculateFinancialRatios}=require('../fundamental-evidence.js');
 const a=sample();a.statement_basis='CONSOLIDATED';delete a.fields.net_income;
 a.period_start='۱۴۰۵/۰۱/۰۱';
 a.fields.net_income_attributable_to_parent={amount:1900,source_row:'سود خالص قابل انتساب به مالکان شرکت اصلی',source_page:5};
 a.fields.operating_cash_flow={amount:1000,source_row:'جریان نقد عملیاتی',source_page:9};
 a.fields.total_assets={amount:10000,measurement_date:'۱۴۰۵/۰۶/۳۱',source_row:'جمع دارایی‌ها پایان دوره',source_page:7};
 a.fields.beginning_total_assets={amount:9000,measurement_date:a.period_start,source_row:'جمع دارایی‌ها ابتدای دوره',source_page:7};
 a.fields.capital_expenditures_ppe={amount:200,reported_amount:-200,sign_convention:'OUTFLOW_POSITIVE',source_row:'خرید دارایی ثابت مشهود',source_page:9};
 const r=calculateFinancialRatios(a,'ونوين');
 assert.equal(r.earningsQuality.status,'INSUFFICIENT_EVIDENCE');
 assert.equal(r.earningsQuality.accrualQuality.status,'INSUFFICIENT_EVIDENCE');
 assert.ok(r.earningsQuality.accrualQuality.missingInputs.includes('net_income'));
 assert.equal(r.earningsQuality.cashConversion.status,'INSUFFICIENT_EVIDENCE');
 assert.equal(r.earningsQuality.freeCashFlowConversion.status,'INSUFFICIENT_EVIDENCE');
 assert.equal(r.ratios.operatingCashFlowToNetIncome,undefined);
 assert.equal(r.ratios.accrualsToAverageAssetsPct,undefined);
 assert.equal(r.ratios.freeCashFlowToNetIncomePct,undefined);
});

test('gross profit and signed investing/financing cash flows are accepted with traceable provenance',()=>{
 const a=sample();
 a.fields={
  revenue:{amount:10000,source_row:'درآمدهای عملیاتی',source_page:3},
  gross_profit:{amount:2500,source_row:'سود ناخالص',source_page:4},
  investing_cash_flow:{amount:-600,source_row:'خالص جریان نقد فعالیت‌های سرمایه‌گذاری',source_page:8},
  financing_cash_flow:{amount:200,source_row:'خالص جریان نقد فعالیت‌های تأمین مالی',source_page:9}
 };
 const checked=checkFinancialEvidence(a,'ونوین');
 assert.equal(checked.status,'READY_FOR_REVIEW');
 assert.equal(checked.fields.find(x=>x.name==='investing_cash_flow').amount,-600);
 assert.equal(checked.fields.find(x=>x.name==='financing_cash_flow').amount,200);
 const ratios=calculateFinancialRatios(a,'ونوین');
 assert.equal(ratios.ratios.grossMarginPct,25);
});
test('gross margin is withheld when revenue is absent or non-positive',()=>{
 const a=sample();
 a.fields={gross_profit:{amount:50,source_row:'سود ناخالص',source_page:4}};
 const r=calculateFinancialRatios(a,'ونوین');
 assert.equal(r.ratios.grossMarginPct,undefined);
 assert.ok(r.flags.includes('GROSS_MARGIN_REQUIRES_POSITIVE_REVENUE'));
 a.fields.revenue={amount:0,source_row:'درآمد عملیاتی',source_page:3};
 const zero=calculateFinancialRatios(a,'ونوین');
 assert.equal(zero.ratios.grossMarginPct,undefined);
 assert.ok(zero.flags.includes('GROSS_MARGIN_REQUIRES_POSITIVE_REVENUE'));
});
test('all 40 supported CODAL metrics fit the evidence contract with dated opening and closing balances',()=>{
 const a=sample();a.period_start='۱۴۰۵/۰۱/۰۱';a.period_end='۱۴۰۵/۰۶/۳۱';
 const rows={
  revenue:1000,operating_profit:100,net_income:70,net_income_attributable_to_parent:60,
  total_assets:1000,total_liabilities:400,current_assets:300,current_liabilities:100,
  current_borrowings:20,non_current_borrowings:30,current_lease_liabilities:5,non_current_lease_liabilities:10,inventories:50,beginning_inventories:40,
  prepaid_expenses:20,cash_and_cash_equivalents:100,capital_expenditures_ppe:30,
  beginning_total_assets:900,beginning_equity:500,beginning_equity_attributable_to_parent:400,
  equity:600,equity_attributable_to_parent:450,operating_cash_flow:80,shares_outstanding:100000,
  weighted_average_shares:100000,cash_dividend_approved_total:10,dividend_eligible_shares:100000,
  gross_profit:300,investing_cash_flow:-20,financing_cash_flow:10,net_change_in_cash:65,
  exchange_rate_effect_on_cash:-5,cost_of_revenue:700,trade_receivables:20,
  beginning_trade_receivables:10,trade_payables:30,beginning_trade_payables:20,
  finance_costs:5,profit_before_tax:90,income_tax_expense:20
 };
 a.fields=Object.fromEntries(Object.entries(rows).map(([name,amount])=>[name,{
  amount,source_row:'ردیف '+name,source_page:3,
  ...(['shares_outstanding','weighted_average_shares','dividend_eligible_shares'].includes(name)?{unit:'SHARES'}:{}),
  ...(['beginning_total_assets','beginning_equity','beginning_equity_attributable_to_parent','beginning_trade_receivables','beginning_trade_payables','beginning_inventories'].includes(name)?{measurement_date:'۱۴۰۵/۰۱/۰۱'}:{}),
  ...(['total_assets','total_liabilities','current_assets','current_liabilities','current_borrowings','non_current_borrowings','current_lease_liabilities','non_current_lease_liabilities','inventories','prepaid_expenses','cash_and_cash_equivalents','equity','equity_attributable_to_parent','trade_receivables','trade_payables'].includes(name)?{measurement_date:'۱۴۰۵/۰۶/۳۱'}:{}),
  ...(name==='capital_expenditures_ppe'?{reported_amount:-30,sign_convention:'OUTFLOW_POSITIVE'}:{}),
  ...(name==='cost_of_revenue'?{reported_amount:-700,sign_convention:'EXPENSE_POSITIVE'}:{}),
  ...(name==='finance_costs'?{reported_amount:-5,sign_convention:'EXPENSE_POSITIVE'}:{}),
  ...(name==='income_tax_expense'?{reported_amount:-20,sign_convention:'EXPENSE_POSITIVE_BENEFIT_NEGATIVE',reported_sign_convention:'EXPENSE_NEGATIVE_BENEFIT_POSITIVE'}:{})
 }]));
 assert.equal(Object.keys(a.fields).length,40);
 const checked=checkFinancialEvidence(a,'ونوین');
 assert.equal(checked.status,'READY_FOR_REVIEW',JSON.stringify(checked.errors));
 assert.equal(checked.fields.length,40);
 assert.equal(checked.incomeStatementCheck.status,'PASS_WITH_ROUNDING_TOLERANCE');
 assert.equal(checked.accountingCheck.status,'PASS_WITH_ROUNDING_TOLERANCE');
});
test('fundamental evidence bounds accepted financial fields to the 39-row intake contract',()=>{
 const a=sample();
 for(let i=0;i<41;i++)a.fields['unknown_'+i]={amount:1,source_row:'ردیف '+i,source_page:1};
 const r=checkFinancialEvidence(a,'ونوین');
 assert.ok(r.errors.includes('TOO_MANY_FINANCIAL_FIELDS'));
 assert.equal(r.fields.length,0);
});

test('dated debt analysis calculates leverage, current classification share and cash-offset proxy',()=>{
 const a=sample();a.period_start='۱۴۰۵/۰۱/۰۱';
 a.fields={
  total_assets:{amount:2000,measurement_date:'۱۴۰۵/۰۶/۳۱',source_row:'جمع دارایی‌ها',source_page:3},
  total_liabilities:{amount:1000,measurement_date:'۱۴۰۵/۰۶/۳۱',source_row:'جمع بدهی‌ها',source_page:3},
  current_liabilities:{amount:400,measurement_date:'۱۴۰۵/۰۶/۳۱',source_row:'بدهی‌های جاری',source_page:3},
  equity:{amount:1000,measurement_date:'۱۴۰۵/۰۶/۳۱',source_row:'حقوق مالکانه',source_page:3},
  cash_and_cash_equivalents:{amount:200,measurement_date:'۱۴۰۵/۰۶/۳۱',source_row:'وجه نقد',source_page:3},
  current_borrowings:{amount:200,measurement_date:'۱۴۰۵/۰۶/۳۱',source_row:'تسهیلات جاری',source_page:3},
  non_current_borrowings:{amount:300,measurement_date:'۱۴۰۵/۰۶/۳۱',source_row:'تسهیلات غیرجاری',source_page:3},
  current_lease_liabilities:{amount:50,measurement_date:'۱۴۰۵/۰۶/۳۱',source_row:'بدهی اجاره جاری',source_page:3},
  non_current_lease_liabilities:{amount:100,measurement_date:'۱۴۰۵/۰۶/۳۱',source_row:'بدهی اجاره غیرجاری',source_page:3}
 };
 const checked=checkFinancialEvidence(a,'ونوین');
 assert.equal(checked.status,'READY_FOR_REVIEW',JSON.stringify(checked.errors));
 const ratios=calculateFinancialRatios(a,'ونوین');
 assert.equal(ratios.debtAnalysis.status,'READY_FOR_REVIEW');
 assert.equal(ratios.debtAnalysis.borrowingsTotalRial,500000000);
 assert.equal(ratios.debtAnalysis.leaseLiabilitiesTotalRial,150000000);
 assert.equal(ratios.debtAnalysis.grossDebtIncludingLeaseRial,650000000);
 assert.equal(ratios.ratios.grossDebtToEquity,0.65);
 assert.equal(ratios.ratios.grossDebtToAssetsPct,32.5);
 assert.ok(Math.abs(ratios.ratios.currentClassifiedDebtSharePct-(250/650*100))<1e-12);
 assert.equal(ratios.debtAnalysis.netDebtCashOffsetProxyRial,450000000);
});
test('debt rows require exact period-end dates and cannot exceed their balance-sheet classifications',()=>{
 const base=sample();base.period_start='۱۴۰۵/۰۱/۰۱';
 base.fields={
  total_assets:{amount:2000,measurement_date:'۱۴۰۵/۰۶/۳۱',source_row:'جمع دارایی‌ها',source_page:3},
  total_liabilities:{amount:1000,measurement_date:'۱۴۰۵/۰۶/۳۱',source_row:'جمع بدهی‌ها',source_page:3},
  current_liabilities:{amount:400,measurement_date:'۱۴۰۵/۰۶/۳۱',source_row:'بدهی جاری',source_page:3},
  current_borrowings:{amount:200,measurement_date:'۱۴۰۵/۰۶/۳۰',source_row:'تسهیلات جاری',source_page:3}
 };
 assert.ok(checkFinancialEvidence(base,'ونوین').errors.includes('CLOSING_DEBT_BALANCE_DATE_MISMATCH'));
 base.fields.current_borrowings.measurement_date='۱۴۰۵/۰۶/۳۱';
 base.fields.current_lease_liabilities={amount:250,measurement_date:'۱۴۰۵/۰۶/۳۱',source_row:'اجاره جاری',source_page:3};
 assert.ok(checkFinancialEvidence(base,'ونوین').errors.includes('CURRENT_DEBT_COMPONENTS_EXCEED_CURRENT_LIABILITIES'));
});
test('partial debt disclosures remain partial and never treat missing classifications as zero',()=>{
 const a=sample();
 a.fields.current_borrowings={amount:100,measurement_date:'۱۴۰۵/۰۶/۳۱',source_row:'تسهیلات جاری',source_page:3};
 const ratios=calculateFinancialRatios(a,'ونوین');
 assert.equal(ratios.debtAnalysis.status,'PARTIAL_EVIDENCE');
 assert.equal(ratios.debtAnalysis.grossDebtIncludingLeaseRial,null);
 assert.equal(ratios.debtAnalysis.missingInputs.length,3);
});
test('cash-flow statement reconciliation preserves signed components and checks the reported net change',()=>{
 const a=sample();
 a.fields={
  operating_cash_flow:{amount:100,source_row:'خالص جریان نقد عملیاتی',source_page:7},
  investing_cash_flow:{amount:-50,source_row:'خالص جریان نقد سرمایه‌گذاری',source_page:8},
  financing_cash_flow:{amount:20,source_row:'خالص جریان نقد تأمین مالی',source_page:9},
  exchange_rate_effect_on_cash:{amount:-5,source_row:'اثر تغییر نرخ ارز بر وجه نقد',source_page:9},
  net_change_in_cash:{amount:65,source_row:'خالص افزایش وجه نقد',source_page:9}
 };
 const checked=checkFinancialEvidence(a,'ونوین');
 assert.equal(checked.status,'READY_FOR_REVIEW');
 const result=calculateFinancialRatios(a,'ونوین');
 assert.equal(result.cashFlowReconciliation.status,'PASS_WITH_ROUNDING_TOLERANCE');
 assert.equal(result.cashFlowReconciliation.calculatedNetChangeRial,65000000);
 assert.equal(result.cashFlowReconciliation.differenceRial,0);
 assert.deepEqual(result.cashFlowReconciliation.missingInputs,[]);
 assert.equal(checked.fields.find(x=>x.name==='investing_cash_flow').amount,-50);
 assert.equal(checked.fields.find(x=>x.name==='exchange_rate_effect_on_cash').amount,-5);
});
test('cash-flow reconciliation mismatch is surfaced and missing components fail closed',()=>{
 const a=sample();
 a.fields={
  operating_cash_flow:{amount:100,source_row:'جریان نقد عملیاتی',source_page:7},
  investing_cash_flow:{amount:-50,source_row:'جریان نقد سرمایه‌گذاری',source_page:8},
  financing_cash_flow:{amount:20,source_row:'جریان نقد تأمین مالی',source_page:9},
  exchange_rate_effect_on_cash:{amount:-5,source_row:'اثر نرخ ارز',source_page:9},
  net_change_in_cash:{amount:70,source_row:'خالص تغییر وجه نقد',source_page:9}
 };
 const mismatch=calculateFinancialRatios(a,'ونوين');
 assert.equal(mismatch.cashFlowReconciliation.status,'MISMATCH');
 assert.equal(mismatch.cashFlowReconciliation.differenceRial,5000000);
 assert.ok(mismatch.flags.includes('CASH_FLOW_RECONCILIATION_MISMATCH'));
 delete a.fields.exchange_rate_effect_on_cash;
 const missing=calculateFinancialRatios(a,'ونوين');
 assert.equal(missing.cashFlowReconciliation.status,'INSUFFICIENT_EVIDENCE');
 assert.ok(missing.cashFlowReconciliation.missingInputs.includes('exchange_rate_effect_on_cash'));
 assert.equal(missing.cashFlowReconciliation.calculatedNetChangeRial,null);
});

test('cash-flow reconciliation allows at most three reported units, independent of statement size',()=>{
 const makeResult=reportedNetChange=>{
  const a=sample();
  a.fields={
   operating_cash_flow:{amount:9000000000,source_row:'جریان نقد عملیاتی',source_page:7},
   investing_cash_flow:{amount:-3000000000,source_row:'جریان نقد سرمایه‌گذاری',source_page:8},
   financing_cash_flow:{amount:2000000000,source_row:'جریان نقد تأمین مالی',source_page:9},
   exchange_rate_effect_on_cash:{amount:-1000000000,source_row:'اثر نرخ ارز',source_page:9},
   net_change_in_cash:{amount:reportedNetChange,source_row:'خالص تغییر وجه نقد',source_page:9}
  };
  return calculateFinancialRatios(a,'ونوین').cashFlowReconciliation;
 };
 const within=makeResult(7000000003);
 assert.equal(within.status,'PASS_WITH_ROUNDING_TOLERANCE');
 assert.equal(within.toleranceRial,3000000);
 assert.equal(within.differenceRial,3000000);
 const beyond=makeResult(7000000004);
 assert.equal(beyond.status,'MISMATCH');
 assert.equal(beyond.toleranceRial,3000000);
 assert.equal(beyond.differenceRial,4000000);
});

test('working-capital ratios require dated opening and closing balances and positive denominators',()=>{
 const a=sample();
 a.period_start='۱۴۰۵/۰۱/۰۱';a.period_end='۱۴۰۵/۰۳/۳۱';
 a.fields={
  revenue:{amount:1000,source_row:'درآمدهای عملیاتی',source_page:4},
  cost_of_revenue:{amount:600,reported_amount:-600,sign_convention:'EXPENSE_POSITIVE',source_row:'بهای تمام‌شده',source_page:4},
  beginning_inventories:{amount:200,measurement_date:'۱۴۰۵/۰۱/۰۱',source_row:'موجودی کالا ابتدای دوره',source_page:3},
  inventories:{amount:300,measurement_date:'۱۴۰۵/۰۳/۳۱',source_row:'موجودی کالا پایان دوره',source_page:3},
  beginning_trade_receivables:{amount:100,measurement_date:'۱۴۰۵/۰۱/۰۱',source_row:'دریافتنی تجاری ابتدای دوره',source_page:3},
  trade_receivables:{amount:150,measurement_date:'۱۴۰۵/۰۳/۳۱',source_row:'دریافتنی تجاری پایان دوره',source_page:3},
  beginning_trade_payables:{amount:80,measurement_date:'۱۴۰۵/۰۱/۰۱',source_row:'پرداختنی تجاری ابتدای دوره',source_page:3},
  trade_payables:{amount:120,measurement_date:'۱۴۰۵/۰۳/۳۱',source_row:'پرداختنی تجاری پایان دوره',source_page:3}
 };
 const checked=checkFinancialEvidence(a,'ونوین');
 assert.equal(checked.status,'READY_FOR_REVIEW');
 assert.equal(checked.fields.find(x=>x.name==='cost_of_revenue').amount,600);
 assert.equal(checked.fields.find(x=>x.name==='cost_of_revenue').reported_amount,-600);
 const result=calculateFinancialRatios(a,'ونوین');
 assert.equal(result.workingCapital.status,'READY_FOR_REVIEW');
 assert.equal(result.workingCapital.periodDurationDays,93);
 assert.equal(result.workingCapital.averageTradeReceivablesRial,125000000);
 assert.equal(result.workingCapital.averageInventoriesRial,250000000);
 assert.equal(result.workingCapital.averageTradePayablesRial,100000000);
 assert.equal(result.ratios.daysSalesOutstandingRevenueProxy,11.625);
 assert.equal(result.ratios.daysInventoryOutstandingCostOfRevenueProxy,38.75);
 assert.equal(result.ratios.daysPayablesOutstandingCostOfRevenueProxy,15.5);
 assert.equal(result.workingCapital.cashConversionCycleProxyDays,34.875);
 assert.equal(result.ratios.cashConversionCycleProxyDays,34.875);
 assert.match(result.workingCapital.note,/proxy/);
});
test('DIO and cash-conversion-cycle proxies require an explicitly dated closing inventory balance',()=>{
 const a=sample();a.period_start='۱۴۰۵/۰۱/۰۱';a.period_end='۱۴۰۵/۰۳/۳۱';
 a.fields={
  revenue:{amount:1000,source_row:'درآمد',source_page:4},
  cost_of_revenue:{amount:600,reported_amount:-600,sign_convention:'EXPENSE_POSITIVE',source_row:'بهای تمام‌شده',source_page:4},
  beginning_inventories:{amount:200,measurement_date:'۱۴۰۵/۰۱/۰۱',source_row:'موجودی ابتدای دوره',source_page:3},
  inventories:{amount:300,measurement_date:'۱۴۰۵/۰۶/۳۱',source_row:'موجودی پایان دوره',source_page:3},
  beginning_trade_receivables:{amount:100,measurement_date:'۱۴۰۵/۰۱/۰۱',source_row:'دریافتنی ابتدای دوره',source_page:3},
  trade_receivables:{amount:150,measurement_date:'۱۴۰۵/۰۳/۳۱',source_row:'دریافتنی پایان دوره',source_page:3},
  beginning_trade_payables:{amount:80,measurement_date:'۱۴۰۵/۰۱/۰۱',source_row:'پرداختنی ابتدای دوره',source_page:3},
  trade_payables:{amount:120,measurement_date:'۱۴۰۵/۰۳/۳۱',source_row:'پرداختنی پایان دوره',source_page:3}
 };
 const missingDate=calculateFinancialRatios(a,'ونوین');
 assert.equal(missingDate.status,'INSUFFICIENT_EVIDENCE');
 assert.ok(missingDate.errors.includes('CLOSING_INVENTORIES_DATE_MISMATCH'));
 a.fields.inventories.measurement_date='۱۴۰۵/۰۳/۳۰';
 assert.ok(checkFinancialEvidence(a,'ونوین').errors.includes('CLOSING_INVENTORIES_DATE_MISMATCH'));
 a.fields.inventories.measurement_date='۱۴۰۵/۰۳/۳۱';
 assert.equal(checkFinancialEvidence(a,'ونوین').status,'READY_FOR_REVIEW');
 a.fields.beginning_inventories.measurement_date='۱۴۰۵/۰۱/۰۲';
 assert.ok(checkFinancialEvidence(a,'ونوین').errors.includes('OPENING_BALANCE_DATE_MISMATCH'));
});
test('working-capital evidence fails closed on date mismatches and invalid expense sign metadata',()=>{
 const a=sample();a.period_start='۱۴۰۵/۰۱/۰۱';a.period_end='۱۴۰۵/۰۳/۳۱';
 a.fields={
  revenue:{amount:1000,source_row:'درآمد',source_page:4},
  cost_of_revenue:{amount:600,reported_amount:-600,sign_convention:'OUTFLOW_POSITIVE',source_row:'بهای تمام‌شده',source_page:4},
  beginning_trade_receivables:{amount:100,measurement_date:'۱۴۰۵/۰۱/۰۲',source_row:'دریافتنی ابتدای دوره',source_page:3},
  trade_receivables:{amount:150,measurement_date:'۱۴۰۵/۰۳/۳۱',source_row:'دریافتنی پایان دوره',source_page:3}
 };
 const badSign=checkFinancialEvidence(a,'ونوین');
 assert.ok(badSign.errors.includes('INVALID_COST_OF_REVENUE_SIGN_NORMALIZATION'));
 assert.ok(badSign.errors.includes('OPENING_BALANCE_DATE_MISMATCH'));
 a.fields.cost_of_revenue.sign_convention='EXPENSE_POSITIVE';
 const goodSignBadDate=checkFinancialEvidence(a,'ونوین');
 assert.ok(goodSignBadDate.errors.includes('OPENING_BALANCE_DATE_MISMATCH'));
 assert.equal(goodSignBadDate.status,'INSUFFICIENT_EVIDENCE');
});

test('working-capital day proxies are withheld for non-positive denominators and closing-date mismatches',()=>{
 const a=sample();a.period_start='۱۴۰۵/۰۱/۰۱';a.period_end='۱۴۰۵/۰۳/۳۱';
 a.fields={
  revenue:{amount:0,source_row:'درآمد',source_page:4},
  cost_of_revenue:{amount:0,reported_amount:0,sign_convention:'EXPENSE_POSITIVE',source_row:'بهای تمام‌شده',source_page:4},
  beginning_trade_receivables:{amount:100,measurement_date:'۱۴۰۵/۰۱/۰۱',source_row:'دریافتنی ابتدای دوره',source_page:3},
  trade_receivables:{amount:150,measurement_date:'۱۴۰۵/۰۳/۳۱',source_row:'دریافتنی پایان دوره',source_page:3},
  beginning_trade_payables:{amount:80,measurement_date:'۱۴۰۵/۰۱/۰۱',source_row:'پرداختنی ابتدای دوره',source_page:3},
  trade_payables:{amount:120,measurement_date:'۱۴۰۵/۰۳/۳۱',source_row:'پرداختنی پایان دوره',source_page:3}
 };
 const result=calculateFinancialRatios(a,'ونوين');
 assert.equal(result.workingCapital.status,'INSUFFICIENT_EVIDENCE');
 assert.equal(result.ratios.daysSalesOutstandingRevenueProxy,undefined);
 assert.equal(result.ratios.daysPayablesOutstandingCostOfRevenueProxy,undefined);
 assert.ok(result.flags.includes('DAYS_SALES_OUTSTANDING_NON_POSITIVE_BALANCE_OR_REVENUE'));
 assert.ok(result.flags.includes('DAYS_PAYABLES_OUTSTANDING_NON_POSITIVE_BALANCE_OR_COST_OF_REVENUE'));
 a.fields.trade_receivables.measurement_date='۱۴۰۵/۰۳/۳۰';
 assert.ok(checkFinancialEvidence(a,'ونوين').errors.includes('CLOSING_WORKING_CAPITAL_DATE_MISMATCH'));
});

test('finance-cost coverage uses explicit positive expense magnitude and preserves reported sign',()=>{
 const a=sample();
 a.fields={
  operating_profit:{amount:1000,source_row:'سود عملیاتی',source_page:4},
  finance_costs:{amount:250,reported_amount:-250,sign_convention:'EXPENSE_POSITIVE',source_row:'هزینه‌های مالی',source_page:5},
  profit_before_tax:{amount:750,source_row:'سود قبل از مالیات',source_page:5}
 };
 const checked=checkFinancialEvidence(a,'ونوین');
 assert.equal(checked.status,'READY_FOR_REVIEW');
 const finance=checked.fields.find(x=>x.name==='finance_costs');
 assert.equal(finance.amount,250);
 assert.equal(finance.reported_amount,-250);
 assert.equal(finance.sign_convention,'EXPENSE_POSITIVE');
 const result=calculateFinancialRatios(a,'ونوین');
 assert.equal(result.ratios.operatingProfitToFinanceCosts,4);
});
test('finance-cost coverage is withheld when finance costs are zero or sign metadata is invalid',()=>{
 const a=sample();
 a.fields={
  operating_profit:{amount:1000,source_row:'سود عملیاتی',source_page:4},
  finance_costs:{amount:0,reported_amount:0,sign_convention:'EXPENSE_POSITIVE',source_row:'هزینه‌های مالی',source_page:5}
 };
 const zero=calculateFinancialRatios(a,'ونوین');
 assert.equal(zero.ratios.operatingProfitToFinanceCosts,undefined);
 assert.ok(zero.flags.includes('FINANCE_COST_COVERAGE_REQUIRES_POSITIVE_FINANCE_COSTS'));
 a.fields.finance_costs.sign_convention='OUTFLOW_POSITIVE';
 assert.ok(checkFinancialEvidence(a,'ونوین').errors.includes('INVALID_FINANCE_COST_SIGN_NORMALIZATION'));
});

test('effective tax rate normalizes expense and benefit signs explicitly',()=>{
 const expense=sample();
 expense.fields={
  profit_before_tax:{amount:750,source_row:'سود قبل از مالیات',source_page:5},
  income_tax_expense:{amount:150,reported_amount:-150,sign_convention:'EXPENSE_POSITIVE_BENEFIT_NEGATIVE',
   reported_sign_convention:'EXPENSE_NEGATIVE_BENEFIT_POSITIVE',source_row:'هزینه مالیات بر درآمد',source_page:5}
 };
 const checked=checkFinancialEvidence(expense,'ونوین');
 assert.equal(checked.status,'READY_FOR_REVIEW');
 const tax=checked.fields.find(x=>x.name==='income_tax_expense');
 assert.equal(tax.amount,150);
 assert.equal(tax.reported_amount,-150);
 assert.equal(tax.reported_sign_convention,'EXPENSE_NEGATIVE_BENEFIT_POSITIVE');
 assert.equal(calculateFinancialRatios(expense,'ونوین').ratios.effectiveTaxRatePct,20);
 const benefit=sample();
 benefit.fields={
  profit_before_tax:{amount:500,source_row:'سود قبل از مالیات',source_page:5},
  income_tax_expense:{amount:-100,reported_amount:100,sign_convention:'EXPENSE_POSITIVE_BENEFIT_NEGATIVE',
   reported_sign_convention:'EXPENSE_NEGATIVE_BENEFIT_POSITIVE',source_row:'منفعت مالیات بر درآمد',source_page:5}
 };
 assert.equal(checkFinancialEvidence(benefit,'ونوین').status,'READY_FOR_REVIEW');
 assert.equal(calculateFinancialRatios(benefit,'ونوین').ratios.effectiveTaxRatePct,-20);
});
test('effective tax rate fails closed on invalid source sign and non-positive pre-tax profit',()=>{
 const a=sample();
 a.fields={
  profit_before_tax:{amount:0,source_row:'سود قبل از مالیات',source_page:5},
  income_tax_expense:{amount:100,reported_amount:-100,sign_convention:'EXPENSE_POSITIVE_BENEFIT_NEGATIVE',
   reported_sign_convention:'EXPENSE_POSITIVE_BENEFIT_NEGATIVE',source_row:'هزینه مالیات',source_page:5}
 };
 assert.ok(checkFinancialEvidence(a,'ونوین').errors.includes('INVALID_TAX_EFFECT_SIGN_NORMALIZATION'));
 a.fields.income_tax_expense.reported_amount=100;
 const valid=calculateFinancialRatios(a,'ونوین');
 assert.equal(valid.ratios.effectiveTaxRatePct,undefined);
 assert.ok(valid.flags.includes('EFFECTIVE_TAX_RATE_REQUIRES_POSITIVE_PRE_TAX_PROFIT'));
});

test('standalone ROA and ROE use average dated opening and closing balances and fail closed when opening equity is missing',()=>{
 const a=sample();a.period_start='۱۴۰۵/۰۱/۰۱';
 a.fields={
  net_income:{amount:200,source_row:'سود خالص',source_page:4},
  total_assets:{amount:11000,measurement_date:'۱۴۰۵/۰۶/۳۱',source_row:'جمع دارایی‌ها پایان دوره',source_page:3},
  beginning_total_assets:{amount:9000,measurement_date:'۱۴۰۵/۰۱/۰۱',source_row:'جمع دارایی‌ها ابتدای دوره',source_page:3},
  equity:{amount:6000,measurement_date:'۱۴۰۵/۰۶/۳۱',source_row:'حقوق صاحبان سهام پایان دوره',source_page:7},
  beginning_equity:{amount:4000,measurement_date:'۱۴۰۵/۰۱/۰۱',source_row:'حقوق صاحبان سهام ابتدای دوره',source_page:7}
 };
 const r=calculateFinancialRatios(a,'ونوین');
 assert.equal(r.ratios.roaPct,2);
 assert.equal(r.ratios.roePct,4);
 const missing={...a,fields:{...a.fields}};delete missing.fields.beginning_equity;
 const withheld=calculateFinancialRatios(missing,'ونوین');
 assert.equal(withheld.ratios.roePct,undefined);
 assert.ok(withheld.flags.includes('ROE_REQUIRES_NET_INCOME_AND_BEGINNING_AND_ENDING_EQUITY'));
 a.fields.beginning_equity.measurement_date='۱۴۰۵/۰۱/۰۲';
 assert.ok(checkFinancialEvidence(a,'ونوین').errors.includes('BEGINNING_EQUITY_DATE_MISMATCH'));
});

test('computes exact average balances beyond safe sum range and withholds unrepresentable half-unit averages',()=>{
 const max=Number.MAX_SAFE_INTEGER;
 const makeResult=openingDifference=>{
  const a=sample();a.unit='IRR';a.period_start='۱۴۰۵/۰۱/۰۱';
  const end='۱۴۰۵/۰۶/۳۱',opening=max-openingDifference;
  a.fields={
   revenue:{amount:4000,source_row:'درآمد',source_page:4},
   net_income:{amount:1000,source_row:'سود خالص',source_page:4},
   operating_cash_flow:{amount:800,source_row:'جریان نقد عملیاتی',source_page:5},
   total_assets:{amount:max,measurement_date:end,source_row:'جمع دارایی‌ها پایان دوره',source_page:3},
   beginning_total_assets:{amount:opening,measurement_date:'۱۴۰۵/۰۱/۰۱',source_row:'جمع دارایی‌ها ابتدای دوره',source_page:3},
   equity:{amount:max,measurement_date:end,source_row:'حقوق مالکانه پایان دوره',source_page:7},
   beginning_equity:{amount:opening,measurement_date:'۱۴۰۵/۰۱/۰۱',source_row:'حقوق مالکانه ابتدای دوره',source_page:7},
   trade_receivables:{amount:max,measurement_date:end,source_row:'دریافتنی پایان دوره',source_page:3},
   beginning_trade_receivables:{amount:opening,measurement_date:'۱۴۰۵/۰۱/۰۱',source_row:'دریافتنی ابتدای دوره',source_page:3},
   trade_payables:{amount:max,measurement_date:end,source_row:'پرداختنی پایان دوره',source_page:3},
   beginning_trade_payables:{amount:opening,measurement_date:'۱۴۰۵/۰۱/۰۱',source_row:'پرداختنی ابتدای دوره',source_page:3},
   inventories:{amount:max,measurement_date:end,source_row:'موجودی پایان دوره',source_page:3},
   beginning_inventories:{amount:opening,measurement_date:'۱۴۰۵/۰۱/۰۱',source_row:'موجودی ابتدای دوره',source_page:3},
   cost_of_revenue:{amount:100,reported_amount:-100,sign_convention:'EXPENSE_POSITIVE',source_row:'بهای تمام‌شده',source_page:4}
  };
  return calculateFinancialRatios(a,'ونوین');
 };
 const equalBalances=makeResult(0);
 assert.equal(equalBalances.status,'FINANCIAL_RATIOS_READY_FOR_REVIEW');
 assert.ok(Number.isFinite(equalBalances.ratios.roaPct));
 assert.ok(Number.isFinite(equalBalances.ratios.roePct));
 assert.equal(equalBalances.dupontAnalysis.averageTotalAssetsRial,max);
 assert.equal(equalBalances.dupontAnalysis.averageEquityRial,max);
 assert.equal(equalBalances.workingCapital.averageTradeReceivablesRial,max);
 assert.equal(equalBalances.workingCapital.averageTradePayablesRial,max);
 assert.equal(equalBalances.workingCapital.averageInventoriesRial,max);
 assert.equal(equalBalances.earningsQuality.accrualQuality.averageAssetsRial,max);
 assert.equal(equalBalances.earningsQuality.accrualQuality.status,'READY_FOR_REVIEW');
 const exactIntegerAverage=makeResult(2);
 assert.equal(exactIntegerAverage.dupontAnalysis.averageTotalAssetsRial,max-1);
 assert.equal(exactIntegerAverage.dupontAnalysis.averageEquityRial,max-1);
 assert.equal(exactIntegerAverage.workingCapital.averageTradeReceivablesRial,max-1);
 const unrepresentableHalf=makeResult(1);
 assert.equal(unrepresentableHalf.ratios.roaPct,undefined);
 assert.equal(unrepresentableHalf.ratios.roePct,undefined);
 assert.equal(unrepresentableHalf.dupontAnalysis.averageTotalAssetsRial,null);
 assert.equal(unrepresentableHalf.workingCapital.averageTradeReceivablesRial,null);
 assert.ok(unrepresentableHalf.flags.includes('ROA_AVERAGE_TOTAL_ASSETS_OUT_OF_SAFE_RANGE'));
 assert.ok(unrepresentableHalf.flags.includes('ROE_AVERAGE_EQUITY_OUT_OF_SAFE_RANGE'));
 assert.ok(unrepresentableHalf.earningsQuality.accrualQuality.missingInputs.includes('SAFE_AVERAGE_TOTAL_ASSETS'));
});
test('standalone DuPont decomposition reconciles to direct ROE using average dated balances',()=>{
 const a=sample();a.period_start='۱۴۰۵/۰۱/۰۱';
 a.fields={
  revenue:{amount:2000,source_row:'درآمد',source_page:4},
  net_income:{amount:200,source_row:'سود خالص',source_page:4},
  total_assets:{amount:11000,measurement_date:'۱۴۰۵/۰۶/۳۱',source_row:'جمع دارایی‌ها پایان دوره',source_page:3},
  beginning_total_assets:{amount:9000,measurement_date:'۱۴۰۵/۰۱/۰۱',source_row:'جمع دارایی‌ها ابتدای دوره',source_page:3},
  equity:{amount:6000,measurement_date:'۱۴۰۵/۰۶/۳۱',source_row:'حقوق صاحبان سهام پایان دوره',source_page:7},
  beginning_equity:{amount:4000,measurement_date:'۱۴۰۵/۰۱/۰۱',source_row:'حقوق صاحبان سهام ابتدای دوره',source_page:7}
 };
 const r=calculateFinancialRatios(a,'ونوین'),d=r.dupontAnalysis;
 assert.equal(d.status,'READY_FOR_REVIEW');
 assert.equal(d.profitMarginPct,10);
 assert.equal(d.assetTurnover,0.2);
 assert.equal(d.equityMultiplier,2);
 assert.equal(d.roePct,4);
 assert.equal(d.directRoePct,4);
 assert.ok(Math.abs(d.reconciliationDifferencePctPoints)<1e-10);
 assert.equal(d.annualized,false);
 assert.equal(d.profitNumeratorMetric,'net_income');
 assert.equal(d.equityDenominatorMetric,'equity');
});
test('consolidated DuPont uses parent-attributable earnings and equity and reconciles to parent ROE',()=>{
 const a=sample();a.statement_basis='CONSOLIDATED';a.period_start='۱۴۰۵/۰۱/۰۱';
 a.fields={
  revenue:{amount:2000,source_row:'درآمد تلفیقی',source_page:4},
  net_income:{amount:240,source_row:'سود خالص تلفیقی',source_page:4},
  net_income_attributable_to_parent:{amount:120,source_row:'سود قابل انتساب به مالکان شرکت اصلی',source_page:4},
  total_assets:{amount:11000,measurement_date:'۱۴۰۵/۰۶/۳۱',source_row:'جمع دارایی‌های تلفیقی پایان دوره',source_page:3},
  beginning_total_assets:{amount:9000,measurement_date:'۱۴۰۵/۰۱/۰۱',source_row:'جمع دارایی‌های تلفیقی ابتدای دوره',source_page:3},
  equity_attributable_to_parent:{amount:3500,measurement_date:'۱۴۰۵/۰۶/۳۱',source_row:'حقوق مالکانه منتسب به مالکان شرکت اصلی پایان دوره',source_page:7},
  beginning_equity_attributable_to_parent:{amount:2500,measurement_date:'۱۴۰۵/۰۱/۰۱',source_row:'حقوق مالکانه منتسب به مالکان شرکت اصلی ابتدای دوره',source_page:7}
 };
 const r=calculateFinancialRatios(a,'ونوین'),d=r.dupontAnalysis;
 assert.equal(r.ratios.roaPct,2.4);
 assert.equal(r.ratios.roePct,4);
 assert.equal(d.status,'READY_FOR_REVIEW');
 assert.equal(d.profitMarginPct,6);
 assert.equal(d.assetTurnover,0.2);
 assert.equal(d.equityMultiplier,10/3);
 assert.ok(Math.abs(d.roePct-4)<1e-10);
 assert.ok(Math.abs(d.reconciliationDifferencePctPoints)<1e-10);
 assert.equal(d.profitNumeratorMetric,'net_income_attributable_to_parent');
 assert.equal(d.equityDenominatorMetric,'equity_attributable_to_parent');
 assert.match(d.note,/not the conventional total-equity leverage multiplier/);
});
test('DuPont withholds the full decomposition when opening balances or positive denominators are unavailable',()=>{
 const a=sample();a.period_start='۱۴۰۵/۰۱/۰۱';
 a.fields={
  revenue:{amount:2000,source_row:'درآمد',source_page:4},
  net_income:{amount:200,source_row:'سود خالص',source_page:4},
  total_assets:{amount:11000,measurement_date:'۱۴۰۵/۰۶/۳۱',source_row:'جمع دارایی‌ها پایان دوره',source_page:3},
  equity:{amount:6000,measurement_date:'۱۴۰۵/۰۶/۳۱',source_row:'حقوق صاحبان سهام پایان دوره',source_page:7}
 };
 const r=calculateFinancialRatios(a,'ونوین');
 assert.equal(r.dupontAnalysis.status,'PARTIAL_EVIDENCE');
 assert.equal(r.dupontAnalysis.assetTurnover,null);
 assert.equal(r.dupontAnalysis.equityMultiplier,null);
 assert.ok(r.dupontAnalysis.missingInputs.includes('beginning_total_assets'));
 assert.ok(r.dupontAnalysis.missingInputs.includes('beginning_equity'));
 const nonPositive={...a,fields:{...a.fields,revenue:{...a.fields.revenue,amount:0},
  beginning_total_assets:{amount:9000,measurement_date:'۱۴۰۵/۰۱/۰۱',source_row:'دارایی ابتدای دوره',source_page:3},
  beginning_equity:{amount:4000,measurement_date:'۱۴۰۵/۰۱/۰۱',source_row:'حقوق مالکانه ابتدای دوره',source_page:7}}};
 const withheld=calculateFinancialRatios(nonPositive,'ونوین');
 assert.equal(withheld.dupontAnalysis.profitMarginPct,null);
 assert.equal(withheld.dupontAnalysis.assetTurnover,null);
 assert.equal(withheld.dupontAnalysis.equityMultiplier,2);
 assert.equal(withheld.dupontAnalysis.status,'PARTIAL_EVIDENCE');
 assert.ok(withheld.dupontAnalysis.missingInputs.includes('POSITIVE_REVENUE'));
});
test('closing balance-sheet metrics require exact period-end measurement dates before any calculation',()=>{
 const metrics=['total_assets','total_liabilities','current_assets','current_liabilities','current_borrowings','non_current_borrowings','current_lease_liabilities','non_current_lease_liabilities','inventories','prepaid_expenses','cash_and_cash_equivalents','equity','equity_attributable_to_parent','trade_receivables','trade_payables'];
 for(const metric of metrics){
  const valid=sample();valid.fields[metric]={amount:100,measurement_date:'۱۴۰۵/۰۶/۳۱',source_row:'ردیف '+metric,source_page:7};
  const checked=checkFinancialEvidence(valid,'ونوین');
  assert.equal(checked.status,'READY_FOR_REVIEW',metric+': '+JSON.stringify(checked.errors));
  assert.equal(checked.fields.find(field=>field.name===metric).measurement_date,'1405/06/31',metric);
  for(const date of [undefined,'۱۴۰۵/۰۶/۳۰']){
   const bad={...valid,fields:{...valid.fields,[metric]:{...valid.fields[metric]}}};
   if(date===undefined)delete bad.fields[metric].measurement_date;else bad.fields[metric].measurement_date=date;
   assert.equal(checkFinancialEvidence(bad,'ونوین').status,'INSUFFICIENT_EVIDENCE',metric+' '+date);
  }
 }
});
test('40-metric CODAL allowlists stay aligned across intake, audit review and calculation',()=>{
 const fs=require('node:fs');
 const definitions=[
  {path:'../fundamental-evidence.js',pattern:/const METRICS=new Set\(\[([\s\S]*?)\]\)/},
  {path:'../codal-source-rows-v139.js',pattern:/const METRICS=new Set\(\[([\s\S]*?)\]\)/},
  {path:'../codal-audit-review-v159.js',pattern:/const metrics=new Set\(\[([\s\S]*?)\]\)/}
 ];
 const sets=definitions.map(definition=>{
  const content=fs.readFileSync(require.resolve(definition.path),'utf8');
  const match=content.match(definition.pattern);
  assert.ok(match,'metric allowlist missing in '+definition.path);
  return [...match[1].matchAll(/'([^']+)'/g)].map(item=>item[1]);
 });
 assert.equal(sets[0].length,40);
 for(const values of sets)assert.equal(new Set(values).size,40);
 const sorted=sets.map(values=>values.slice().sort());
 assert.deepEqual(sorted[1],sorted[0]);
 assert.deepEqual(sorted[2],sorted[0]);
});


test('rejects monetary amounts that exceed safe integer precision after IRR normalization',()=>{
 const cases=[
  {unit:'IRR',amount:9007199254740992},
  {unit:'THOUSAND_IRR',amount:9100000000000},
  {unit:'MILLION_IRR',amount:9100000000}
 ];
 for(const item of cases){
  const data=sample();data.unit=item.unit;data.fields.net_income.amount=item.amount;
  const result=checkFinancialEvidence(data,'ونوين');
  assert.equal(result.status,'INSUFFICIENT_EVIDENCE',item.unit);
  assert.ok(result.errors.includes('UNSAFE_NORMALIZED_FINANCIAL_AMOUNT'),item.unit);
  assert.equal(result.fields.length,0,item.unit);
  assert.equal(calculateEPS(data,'ونوين').status,'INSUFFICIENT_EVIDENCE',item.unit);
  assert.equal(calculateDPS(data,'ونوين').status,'INSUFFICIENT_EVIDENCE',item.unit);
  assert.equal(calculateFinancialRatios(data,'ونوين').status,'INSUFFICIENT_EVIDENCE',item.unit);
 }
 const valid=sample();valid.fields.net_income.amount=2000;
 assert.equal(checkFinancialEvidence(valid,'ونوين').status,'READY_FOR_REVIEW');
});

test('derived cash-flow and gross-debt aggregates fail closed beyond safe integer precision',()=>{
 const fcf=sample();fcf.unit='IRR';fcf.fields={
  operating_cash_flow:{amount:-Number.MAX_SAFE_INTEGER,source_page:1,source_row:'CFO'},
  capital_expenditures_ppe:{amount:Number.MAX_SAFE_INTEGER,reported_amount:-Number.MAX_SAFE_INTEGER,
   sign_convention:'OUTFLOW_POSITIVE',source_page:2,source_row:'PPE'}
 };
 const fcfResult=calculateFinancialRatios(fcf,'ونوين');
 assert.equal(fcfResult.cashFlowQuality.status,'INSUFFICIENT_EVIDENCE');
 assert.equal(fcfResult.cashFlowQuality.freeCashFlowRial,null);
 assert.ok(fcfResult.flags.includes('FREE_CASH_FLOW_OUT_OF_RANGE'));

 const reconciliation=sample();reconciliation.unit='IRR';reconciliation.fields={
  operating_cash_flow:{amount:Number.MAX_SAFE_INTEGER,source_page:1,source_row:'CFO'},
  investing_cash_flow:{amount:Number.MAX_SAFE_INTEGER,source_page:2,source_row:'CFI'},
  financing_cash_flow:{amount:-Number.MAX_SAFE_INTEGER,source_page:3,source_row:'CFF'},
  exchange_rate_effect_on_cash:{amount:0,source_page:4,source_row:'FX'},
  net_change_in_cash:{amount:Number.MAX_SAFE_INTEGER,source_page:5,source_row:'Net change'}
 };
 const reconciliationResult=calculateFinancialRatios(reconciliation,'ونوين');
 assert.equal(reconciliationResult.cashFlowReconciliation.status,'INSUFFICIENT_EVIDENCE');
 assert.equal(reconciliationResult.cashFlowReconciliation.calculatedNetChangeRial,null);
 assert.ok(reconciliationResult.flags.includes('CASH_FLOW_RECONCILIATION_OUT_OF_RANGE'));

 const debt=sample();debt.unit='IRR';debt.period_end='1405/06/31';debt.fields={};
 for(const metric of ['current_borrowings','non_current_borrowings','current_lease_liabilities','non_current_lease_liabilities'])
  debt.fields[metric]={amount:Number.MAX_SAFE_INTEGER,measurement_date:debt.period_end,source_page:6,source_row:metric};
 const debtResult=calculateFinancialRatios(debt,'ونوين');
 assert.equal(debtResult.debtAnalysis.status,'PARTIAL_EVIDENCE');
 assert.equal(debtResult.debtAnalysis.grossDebtIncludingLeaseRial,null);
 assert.ok(debtResult.flags.includes('GROSS_DEBT_AGGREGATE_OUT_OF_SAFE_INTEGER_RANGE'));
});

test('exact review handles a large synthetic consolidated issuer without enabling legacy calculation',()=>{
 const {calculateExactFinancialSummary}=require('../fundamental-evidence.js');
 const data={...sample(),statement_basis:'CONSOLIDATED',period_start:'1405/01/01',fields:{}};
 const add=(metric,amount,extra={})=>{data.fields[metric]={amount,source_page:1,source_row:metric,...extra};};
 for(const [metric,amount] of Object.entries({total_assets:9580000000,total_liabilities:4450000000,equity:5130000000,current_assets:4980000000,current_liabilities:3560000000}))
  add(metric,amount,{measurement_date:'1405/06/31'});
 add('beginning_total_assets',8420000000,{measurement_date:'1405/01/01'});
 add('net_income',1420000000);add('net_income_attributable_to_parent',1240000000);
 add('weighted_average_shares',2000000000000,{unit:'SHARES'});
 add('operating_cash_flow',1320000000);add('capital_expenditures_ppe',620000000,{reported_amount:-620000000,sign_convention:'OUTFLOW_POSITIVE'});
 const result=calculateExactFinancialSummary(data,'ونوین');
 assert.equal(result.status,'EXACT_FINANCIAL_SUMMARY_READY_FOR_REVIEW');
 assert.equal(result.moneyRial.total_assets,'9580000000000000');
 assert.equal(result.accountingCheck.status,'PASS_WITH_ROUNDING_TOLERANCE');
 assert.deepEqual(result.ratios.currentRatio,{numerator:'249',denominator:'178'});
 assert.deepEqual(result.ratios.liabilitiesToAssetsPct,{numerator:'22250',denominator:'479'});
 assert.deepEqual(result.ratios.roaPct,{numerator:'142',denominator:'9'});
 assert.deepEqual(result.eps.valueRialPerShare,{numerator:'620',denominator:'1'});
 assert.equal(result.eps.incomeMetric,'net_income_attributable_to_parent');
 assert.equal(result.freeCashFlowRial,'700000000000000');
 assert.equal(result.grossDebtIncludingLeaseRial,null);
 assert.equal(result.ratios.quickRatio,null);
 assert.equal(result.originVerified,false);assert.equal(result.entryEligible,false);assert.equal(result.tradingSignalsEnabled,false);
 assert.deepEqual(JSON.parse(JSON.stringify(result)),result);
 assert.equal(checkFinancialEvidence(data,'ونوین').status,'INSUFFICIENT_EVIDENCE');
 assert.equal(calculateFinancialRatios(data,'ونوین').status,'INSUFFICIENT_EVIDENCE');
 const mismatch={...data,fields:{...data.fields,equity:{...data.fields.equity,amount:4000000000}}};
 assert.ok(calculateExactFinancialSummary(mismatch,'ونوین').errors.includes('BALANCE_SHEET_EQUATION_MISMATCH'));
 const belowRelativeTolerance={...data,fields:{...data.fields,equity:{...data.fields.equity,amount:5129000000}}};
 assert.ok(calculateExactFinancialSummary(belowRelativeTolerance,'ونوین').errors.includes('BALANCE_SHEET_EQUATION_MISMATCH'));
 const wrongDate={...data,fields:{...data.fields,total_assets:{...data.fields.total_assets,measurement_date:'1405/06/30'}}};
 assert.ok(calculateExactFinancialSummary(wrongDate,'ونوین').errors.includes('CLOSING_BALANCE_DATE_MISMATCH'));
});
test('exact review retains one reported unit after large cancellation and rejects unsupported numeric input',()=>{
 const {calculateExactFinancialSummary}=require('../fundamental-evidence.js');
 const data={...sample(),fields:{
  operating_cash_flow:{amount:Number.MAX_SAFE_INTEGER,source_page:1,source_row:'CFO'},
  capital_expenditures_ppe:{amount:Number.MAX_SAFE_INTEGER-1,reported_amount:-(Number.MAX_SAFE_INTEGER-1),sign_convention:'OUTFLOW_POSITIVE',source_page:1,source_row:'PPE'}
 }};
 assert.equal(calculateExactFinancialSummary(data,'ونوین').freeCashFlowRial,'1000000');
 const reverse={...data,fields:{...data.fields,operating_cash_flow:{...data.fields.operating_cash_flow,amount:Number.MAX_SAFE_INTEGER-2}}};
 assert.equal(calculateExactFinancialSummary(reverse,'ونوین').freeCashFlowRial,'-1000000');
 for(const amount of [Number.MAX_SAFE_INTEGER+1]){
  const altered={...data,fields:{...data.fields,operating_cash_flow:{...data.fields.operating_cash_flow,amount}}};
  assert.ok(calculateExactFinancialSummary(altered,'ونوین').errors.includes('EXACT_REVIEW_REQUIRES_SAFE_REPORTED_INTEGER'));
 }
 assert.equal(calculateExactFinancialSummary(data,'فولاد').status,'INSUFFICIENT_EVIDENCE');
});
test('exact review converts decimal reported money to whole IRR without floating-point multiplication',()=>{
 const {calculateExactFinancialSummary}=require('../fundamental-evidence.js');
 const data={...sample(),statement_basis:'CONSOLIDATED',period_start:'1405/01/01',fields:{}};
 const add=(metric,amount,extra={})=>{data.fields[metric]={amount,source_page:1,source_row:metric,...extra};};
 for(const [metric,amount] of Object.entries({total_assets:10.25,total_liabilities:4.25,equity:6,current_assets:4.5,current_liabilities:2.25}))
  add(metric,amount,{measurement_date:'1405/06/31'});
 add('beginning_total_assets',8.25,{measurement_date:'1405/01/01'});
 add('net_income',1.5);add('net_income_attributable_to_parent',1.25);
 add('weighted_average_shares',2000000000,{unit:'SHARES'});
 add('operating_cash_flow',1.75);
 add('capital_expenditures_ppe',0.5,{reported_amount:-0.5,sign_convention:'OUTFLOW_POSITIVE'});
 const result=calculateExactFinancialSummary(data,'ونوین');
 assert.equal(result.status,'EXACT_FINANCIAL_SUMMARY_READY_FOR_REVIEW');
 assert.equal(result.moneyRial.total_assets,'10250000');
 assert.equal(result.freeCashFlowRial,'1250000');
 assert.deepEqual(result.ratios.currentRatio,{numerator:'2',denominator:'1'});
 assert.deepEqual(result.eps.valueRialPerShare,{numerator:'1',denominator:'1600'});
 assert.equal(result.accountingCheck.status,'PASS_WITH_ROUNDING_TOLERANCE');
 assert.equal(result.accountingCheck.differenceRial,'0');
 const fractionalRial={...sample(),unit:'IRR',fields:{net_income:{...sample().fields.net_income,amount:1.25}}};
 assert.ok(calculateExactFinancialSummary(fractionalRial,'ونوین').errors.includes('EXACT_REVIEW_REQUIRES_EXACT_RIAL_AMOUNT'));
 const oneRial={...sample(),fields:{net_income:{...sample().fields.net_income,amount:0.000001}}};
 assert.equal(calculateExactFinancialSummary(oneRial,'ونوین').moneyRial.net_income,'1');
 assert.ok(result.limitations.includes('NOT_USED_BY_LEGACY_NUMBER_CALCULATION_PATH'));
 assert.ok(!result.limitations.includes('NOT_CONNECTED_TO_LEGACY_GATE_OR_UI'));
});

test('exact review does not lose a one-unit overflow when adding current asset components',()=>{
 const {calculateExactFinancialSummary}=require('../fundamental-evidence.js');
 const data={...sample(),fields:{}};
 for(const [metric,amount] of Object.entries({current_assets:Number.MAX_SAFE_INTEGER,inventories:Number.MAX_SAFE_INTEGER-1,prepaid_expenses:2,cash_and_cash_equivalents:0}))
  data.fields[metric]={amount,measurement_date:'1405/06/31',source_page:1,source_row:metric};
 assert.ok(calculateExactFinancialSummary(data,'ونوین').errors.includes('INVENTORY_AND_PREPAID_EXCEED_CURRENT_ASSETS'));
});

test('reported share metrics reject unsafe magnitude before EPS, DPS or financial ratios',()=>{
 for(const metric of ['shares_outstanding','weighted_average_shares','dividend_eligible_shares']){
  const data=sample();
  data.fields[metric]={amount:Number.MAX_SAFE_INTEGER+1,unit:'SHARES',source_page:4,source_row:metric};
  const checked=checkFinancialEvidence(data,'ونوین');
  assert.equal(checked.status,'INSUFFICIENT_EVIDENCE',metric);
  assert.ok(checked.errors.includes('UNSAFE_REPORTED_SHARE_AMOUNT'),metric);
  assert.equal(calculateEPS(data,'ونوین').status,'INSUFFICIENT_EVIDENCE',metric);
  assert.equal(calculateDPS(data,'ونوین').status,'INSUFFICIENT_EVIDENCE',metric);
  assert.equal(calculateFinancialRatios(data,'ونوین').status,'INSUFFICIENT_EVIDENCE',metric);
  data.fields[metric].amount=Number.MAX_SAFE_INTEGER;
  assert.equal(checkFinancialEvidence(data,'ونوین').status,'READY_FOR_REVIEW',metric);
 }
});
test('whole share counts reject fractions while legacy weighted averages retain valid fractions',()=>{
 for(const metric of ['shares_outstanding','dividend_eligible_shares']){
  const data=sample();
  data.fields[metric]={amount:1000.5,unit:'SHARES',source_page:4,source_row:metric};
  assert.ok(checkFinancialEvidence(data,'ونوین').errors.includes('UNSAFE_REPORTED_SHARE_AMOUNT'),metric);
 }
 const data=sample();
 data.fields.weighted_average_shares={amount:1000.5,unit:'SHARES',source_page:4,source_row:'weighted average'};
 assert.equal(checkFinancialEvidence(data,'ونوین').status,'READY_FOR_REVIEW');
 assert.equal(calculateEPS(data,'ونوین').status,'EPS_READY_FOR_REVIEW');
 assert.equal(require('../fundamental-evidence.js').calculateExactFinancialSummary(data,'ونوین').status,'INSUFFICIENT_EVIDENCE');
});
test('adjusted weighted-average share basis rejects unsafe magnitude without blocking valid fractions',()=>{
 const data=sample();data.period_start='1405/01/01';
 const basis={status:'CAPITAL_ADJUSTED_WA_SHARES_READY_FOR_REVIEW',symbol:'ونوین',
  periodStart:'1405/01/01',periodEnd:'1405/06/31',unit:'SHARES',
  weightedAverageShares:Number.MAX_SAFE_INTEGER+1,source:{row:'adjusted shares',page:4}};
 const invalid=calculateEPS(data,'ونوین',basis);
 assert.equal(invalid.status,'INSUFFICIENT_EVIDENCE');
 assert.ok(invalid.errors.includes('INVALID_OR_MISMATCHED_CAPITAL_ADJUSTED_SHARE_BASIS'));
 assert.equal(calculateEPS(data,'ونوین',{...basis,weightedAverageShares:1000.5}).status,'EPS_READY_FOR_REVIEW');
});
