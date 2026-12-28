'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {evaluateFundamentalGate}=require('../fundamental-decision-gate-v150.js');
const sample=()=>({symbol:'ونوین',tracing_no:'۱۲۳۴۵',
 report_url:'https://www.codal.ir/Reports/Decision.aspx?LetterSerial=12345',
 publication_date:'۱۴۰۵/۰۸/۱۲',period_end:'۱۴۰۵/۰۶/۳۱',unit:'MILLION_IRR',
 audit_status:'AUDITED',assurance_conclusion:'UNMODIFIED',statement_basis:'CONSOLIDATED',document_sha256:'a'.repeat(64),
 original_document_read:true,fields:{
  net_income_attributable_to_parent:{amount:2000,source_row:'سود خالص قابل انتساب به مالکان شرکت اصلی',source_page:4},
  weighted_average_shares:{amount:100000000,unit:'SHARES',source_row:'میانگین موزون سهام',source_page:5}
 }});
test('audited same-symbol evidence with positive attributable EPS passes minimum fundamental screen',()=>{
 const r=evaluateFundamentalGate(sample(),'ونوین');
 assert.equal(r.status,'FUNDAMENTAL_REVIEW_READY');
 assert.equal(r.entryEligible,false);
 assert.equal(r.originStatus,'UNVERIFIED_USER_SUPPLIED');
 assert.ok(r.entryBlockReasons.includes('CODAL_SOURCE_NOT_INDEPENDENTLY_VERIFIED'));

 assert.equal(r.epsStatus,'EPS_READY_FOR_REVIEW');
 assert.equal(r.epsRialPerShare,20);
 assert.equal(r.auditStatus,'AUDITED');
 assert.equal(r.statementBasis,'CONSOLIDATED');
 assert.match(r.note,/No valuation or investment recommendation/);
});
test('unaudited evidence cannot pass the entry prerequisite',()=>{
 const a=sample();a.audit_status='UNAUDITED';
 const r=evaluateFundamentalGate(a,'ونوین');
 assert.equal(r.status,'FUNDAMENTAL_REVIEW_BLOCKED');
 assert.ok(r.reasons.includes('AUDITED_STATEMENT_REQUIRED_FOR_ENTRY_REVIEW'));
 assert.equal(r.entryEligible,false);
 assert.equal(r.financialAnalysisStatus,'READY_FOR_REVIEW');
 assert.equal(r.ratioStatus,'FINANCIAL_RATIOS_READY_FOR_REVIEW');
 assert.ok(r.financialRatios);
});
test('wrong issuer, missing attributable earnings or invalid weighted shares fail closed',()=>{
 const wrong=sample();wrong.symbol='فولاد';
 assert.equal(evaluateFundamentalGate(wrong,'ونوین').status,'FUNDAMENTAL_REVIEW_BLOCKED');
 const noIncome=sample();delete noIncome.fields.net_income_attributable_to_parent;
 assert.ok(evaluateFundamentalGate(noIncome,'ونوین').reasons.includes('EPS_REQUIRES_PARENT_ATTRIBUTABLE_NET_INCOME_AND_WEIGHTED_AVERAGE_SHARES'));
 const noShares=sample();delete noShares.fields.weighted_average_shares;
 assert.ok(evaluateFundamentalGate(noShares,'ونوین').reasons.includes('EPS_REQUIRES_PARENT_ATTRIBUTABLE_NET_INCOME_AND_WEIGHTED_AVERAGE_SHARES'));
});
test('negative EPS is visible but blocks a positive-EPS entry prerequisite',()=>{
 const a=sample();a.fields.net_income_attributable_to_parent.amount=-2000;
 const r=evaluateFundamentalGate(a,'ونوین');
 assert.equal(r.status,'FUNDAMENTAL_REVIEW_BLOCKED');
 assert.ok(r.reasons.includes('NON_POSITIVE_EPS_BLOCKS_ENTRY_CANDIDATE'));
 assert.equal(r.epsRialPerShare,-20);
 assert.equal(r.entryEligible,false);
 assert.equal(r.financialAnalysisStatus,'READY_FOR_REVIEW');
 assert.ok(r.financialRatios);
});
test('a declared dividend without approved AGM evidence remains disclosed as insufficient',()=>{
 const a=sample();a.dividend_status='PROPOSED_BY_BOARD';a.dividend_record_date='۱۴۰۵/۰۸/۱۰';
 const r=evaluateFundamentalGate(a,'ونوین');
 assert.equal(r.status,'FUNDAMENTAL_REVIEW_READY');
 assert.equal(r.dpsStatus,'INSUFFICIENT_EVIDENCE');
 assert.ok(r.dpsErrors.includes('DIVIDEND_NOT_APPROVED_BY_AGM'));
});

test('minimum fundamental gate exposes average-balance returns and fresh market multiples',()=>{
 const a=sample();a.period_start='۱۴۰۵/۰۱/۰۱';
 Object.assign(a.fields,{
  revenue:{amount:8000,source_row:'درآمد عملیاتی',source_page:3},
  operating_profit:{amount:1600,source_row:'سود عملیاتی',source_page:4},
  net_income:{amount:1900,source_row:'سود خالص',source_page:5},
  total_assets:{amount:10000,measurement_date:'۱۴۰۵/۰۶/۳۱',source_row:'جمع دارایی‌ها',source_page:7},
  total_liabilities:{amount:6000,measurement_date:'۱۴۰۵/۰۶/۳۱',source_row:'جمع بدهی‌ها',source_page:7},
  equity:{amount:4000,measurement_date:'۱۴۰۵/۰۶/۳۱',source_row:'حقوق مالکانه',source_page:7},
  equity_attributable_to_parent:{amount:4000,measurement_date:'۱۴۰۵/۰۶/۳۱',source_row:'حقوق مالکانه قابل انتساب',source_page:7},
  beginning_total_assets:{amount:8000,measurement_date:'۱۴۰۵/۰۱/۰۱',source_row:'جمع دارایی‌ها ابتدای دوره',source_page:7},
  beginning_equity_attributable_to_parent:{amount:3000,measurement_date:'۱۴۰۵/۰۱/۰۱',source_row:'حقوق مالکانه قابل انتساب ابتدای دوره',source_page:7},
  operating_cash_flow:{amount:1000,source_row:'جریان نقد عملیاتی',source_page:9},
  shares_outstanding:{amount:100000000,unit:'SHARES',source_row:'تعداد سهام',source_page:2}
 });
 const r=evaluateFundamentalGate(a,'ونوین',{
  marketPriceEvidence:{status:'VERIFIED_MARKET_CLOSE',symbol:'ونوین',closeRialPerShare:1000,marketDate:'20261105',source:'VERIFIED_HISTORICAL_QUOTE_EVENT'},
  asOfDate:'20261106'
 });
 assert.equal(r.status,'FUNDAMENTAL_REVIEW_READY');
 assert.equal(r.financialRatios.ratios.operatingMarginPct,20);
 assert.ok(Math.abs(r.financialRatios.ratios.roePct-(2000/3500*100))<1e-12);
 assert.ok(Math.abs(r.financialRatios.ratios.roaPct-(1900/9000*100))<1e-12);
 assert.equal(r.financialRatios.valuation.pe,null);
 assert.equal(r.financialRatios.valuation.pb,null);
 assert.equal(r.financialRatios.valuation.ps,null);
 assert.ok(r.financialRatios.flags.includes('PB_PS_REQUIRE_DATED_MARKET_SHARE_BASIS'));
});

test('self-reported CODAL verification and local attestation cannot authorize entry review',()=>{
 for(const patch of [
  {origin_verified:true},
  {origin_verified:true,source:'VERIFIED_OFFICIAL_CODAL'},
  {origin_verified:true,source:'CODAL',attested_by_user:true,figures_verified:true},
  {origin_verified:false,source:'USER_ENTERED_LOCAL_PACKET_REQUIRES_HUMAN_ATTESTATION'}
 ]){
  const r=evaluateFundamentalGate({...sample(),...patch},'ونوین');
  assert.equal(r.status,'FUNDAMENTAL_REVIEW_READY');
  assert.equal(r.entryEligible,false);
  assert.deepEqual(r.entryBlockReasons,['CODAL_SOURCE_NOT_INDEPENDENTLY_VERIFIED']);
 }
});

test('real fundamental gate cannot authorize technical entry on a self-certified CODAL file',()=>{
 const {decisionPlan}=require('../decision-support-v129.js');
 const financial={...sample(),origin_verified:true,source:'VERIFIED_OFFICIAL_CODAL'};
 const review=evaluateFundamentalGate(financial,'ونوین');
 const technical={symbol:'ونوین',code:'ENTRY_CANDIDATE',marketDate:'20261106',
  last:1200,stop:1000,priorHigh:1100,priorLow:1000};
 const plan=decisionPlan(technical,{fundamentalReview:review});
 assert.equal(plan.decision,'NO_ACTION');
 assert.equal(plan.condition,'FUNDAMENTAL_EVIDENCE_REQUIRED');
 assert.equal(plan.fundamentalGate,'BLOCKED');
});

test('fundamental gate requires matching independent market-price and point-in-time share bases',()=>{
 const a=sample();
 Object.assign(a.fields,{
  revenue:{amount:8000,source_row:'درآمد عملیاتی',source_page:3},
  equity:{amount:4000,measurement_date:'۱۴۰۵/۰۶/۳۱',source_row:'حقوق مالکانه',source_page:7},
  equity_attributable_to_parent:{amount:4000,measurement_date:'۱۴۰۵/۰۶/۳۱',source_row:'حقوق مالکانه قابل انتساب',source_page:7},
  shares_outstanding:{amount:100000000,unit:'SHARES',source_row:'سهام پایان دوره',source_page:2}
 });
 const options={
  marketPriceEvidence:{status:'VERIFIED_MARKET_CLOSE',symbol:'ونوین',closeRialPerShare:1000,marketDate:'20261105',priceBasis:'RAW',source:'VERIFIED_HISTORICAL_QUOTE_EVENT'},
  asOfDate:'20261106',
  valuationShareBasis:{symbol:'ونوین',sharesOutstanding:200000000,unit:'SHARES',asOfDate:'20261105',priceBasis:'RAW',sourceRow:'تعداد سهام در تاریخ قیمت',sourcePage:8}
 };
 const valid=evaluateFundamentalGate(a,'ونوین',options);
 assert.equal(valid.status,'FUNDAMENTAL_REVIEW_READY');
 assert.equal(valid.financialRatios.valuation.pe,null);
 assert.equal(valid.financialRatios.valuation.pb,50);
 assert.equal(valid.financialRatios.valuation.ps,null);
 assert.equal(valid.financialRatios.valuation.valuationSharesAsOfDate,'20261105');
 const quoteWithoutBasis={...options.marketPriceEvidence};delete quoteWithoutBasis.priceBasis;
 const unverified=evaluateFundamentalGate(a,'ونوین',{...options,marketPriceEvidence:quoteWithoutBasis});
 assert.equal(unverified.financialRatios.valuation.pb,null);
 assert.equal(unverified.financialRatios.valuation.ps,null);
 assert.ok(unverified.financialRatios.flags.includes('PB_PS_REQUIRE_MATCHING_PRICE_AND_SHARE_BASES'));
 const mismatch=evaluateFundamentalGate(a,'ونوین',{...options,valuationShareBasis:{...options.valuationShareBasis,priceBasis:'ADJUSTED'}});
 assert.equal(mismatch.financialRatios.valuation.pb,null);
 assert.equal(mismatch.financialRatios.valuation.ps,null);
 assert.ok(mismatch.financialRatios.flags.includes('PB_PS_REQUIRE_MATCHING_PRICE_AND_SHARE_BASES'));
 const invalid=evaluateFundamentalGate(a,'ونوین',{...options,valuationShareBasis:{...options.valuationShareBasis,asOfDate:'20261104'}});
 assert.equal(invalid.financialRatios.valuation.pe,null);
 assert.equal(invalid.financialRatios.valuation.pb,null);
 assert.equal(invalid.financialRatios.valuation.ps,null);
 assert.ok(invalid.financialRatios.flags.includes('PB_PS_REQUIRE_DATED_MARKET_SHARE_BASIS'));
});


test('limited review and non-unmodified assurance conclusions block entry distinctly',()=>{
 const limited=sample();limited.audit_status='LIMITED_REVIEW';limited.assurance_conclusion='QUALIFIED';
 const r=evaluateFundamentalGate(limited,'ونوین');assert.equal(r.status,'FUNDAMENTAL_REVIEW_BLOCKED');
 assert.ok(r.reasons.includes('LIMITED_REVIEW_IS_NOT_A_FULL_AUDIT'));assert.equal(r.auditStatus,'LIMITED_REVIEW');assert.equal(r.assuranceConclusion,'QUALIFIED');
 assert.equal(r.financialAnalysisStatus,'READY_FOR_REVIEW');assert.ok(r.financialRatios);assert.equal(r.entryEligible,false);
 const qualified=sample();qualified.assurance_conclusion='QUALIFIED';
 const q=evaluateFundamentalGate(qualified,'ونوین');assert.equal(q.status,'FUNDAMENTAL_REVIEW_BLOCKED');
 assert.ok(q.reasons.includes('QUALIFIED_ASSURANCE_CONCLUSION_BLOCKS_ENTRY_REVIEW'));
 assert.equal(q.financialAnalysisStatus,'READY_FOR_REVIEW');assert.ok(q.financialRatios);assert.equal(q.entryEligible,false);
 const unknown=sample();delete unknown.assurance_conclusion;assert.ok(evaluateFundamentalGate(unknown,'ونوین').reasons.includes('ASSURANCE_CONCLUSION_NOT_CONFIRMED'));
 const adverse=sample();adverse.assurance_conclusion='ADVERSE';assert.ok(evaluateFundamentalGate(adverse,'ونوین').reasons.includes('ADVERSE_OR_DISCLAIMER_ASSURANCE_BLOCKS_ENTRY_REVIEW'));
});

test('approved AGM DPS is blocked until record-date shares reconcile with capital actions',()=>{
 const a=sample();
 a.dividend_status='APPROVED_BY_AGM';a.dividend_record_date='۱۴۰۵/۰۸/۱۵';
 a.dividend_approval_source_row='مصوبه سود نقدی';a.dividend_approval_source_page=8;
 a.dividend_record_date_source_row='تاریخ ثبت';a.dividend_record_date_source_page=9;
 a.fields.cash_dividend_approved_total={amount:1500,source_row:'مبلغ مصوب',source_page:8};
 a.fields.dividend_eligible_shares={amount:1500000,unit:'SHARES',source_row:'سهام مشمول',source_page:9};
 const missing=evaluateFundamentalGate(a,'ونوین');
 assert.equal(missing.dpsStatus,'INSUFFICIENT_EVIDENCE');
 assert.ok(missing.dpsErrors.includes('DIVIDEND_CAPITAL_ACTION_RECONCILIATION_REQUIRED'));

 const action={symbol:'ونوین',tracing_no:'۱۲۳۴۵',
  report_url:'https://www.codal.ir/Reports/Decision.aspx?LetterSerial=12345',
  effective_date:'۱۴۰۵/۰۸/۱۲',document_sha256:'b'.repeat(64),original_document_read:true,
  source_row:'مصوبه افزایش سرمایه',source_page:6,action_type:'BONUS_ISSUE',
  pre_action_shares:1000000,post_action_shares:1500000};
 const reconciliation={
  openingShares:1000000,openingDate:'۱۴۰۵/۰۸/۰۱',openingSource:{row:'تعداد سهام در تاریخ مبنا',page:2},
  capitalActions:[action],coverageEvidence:{completeThroughRecordDate:true,sourceRow:'فهرست رویدادهای سرمایه',sourcePage:5}
 };
 const matched=evaluateFundamentalGate(a,'ونوین',{dividendCapitalReconciliation:reconciliation});
 assert.equal(matched.dpsStatus,'DPS_RECONCILED_FOR_REVIEW');
 assert.equal(matched.dpsRialPerShare,1000);
 assert.equal(matched.dpsCapitalReconciliation.comparison,'MATCH');

 const wrong={...a,fields:{...a.fields,dividend_eligible_shares:{...a.fields.dividend_eligible_shares,amount:1400000}}};
 const mismatch=evaluateFundamentalGate(wrong,'ونوین',{dividendCapitalReconciliation:reconciliation});
 assert.equal(mismatch.dpsStatus,'INSUFFICIENT_EVIDENCE');
 assert.ok(mismatch.dpsErrors.includes('DIVIDEND_SHARE_RECONCILIATION_REQUIRED'));
 assert.equal(mismatch.dpsCapitalReconciliation.comparison,'MISMATCH');
});

test('unaudited negative-earnings statements retain descriptive margins and returns while the entry gate stays blocked',()=>{
 const a=sample();a.audit_status='UNAUDITED';a.period_start='۱۴۰۵/۰۱/۰۱';
 a.fields.net_income_attributable_to_parent.amount=-2000;
 Object.assign(a.fields,{
  revenue:{amount:8000,source_row:'درآمد عملیاتی',source_page:3},
  operating_profit:{amount:-100,source_row:'زیان عملیاتی',source_page:4},
  net_income:{amount:-1900,source_row:'زیان خالص',source_page:5},
  total_assets:{amount:10000,measurement_date:'۱۴۰۵/۰۶/۳۱',source_row:'جمع دارایی‌ها',source_page:7},
  total_liabilities:{amount:6000,measurement_date:'۱۴۰۵/۰۶/۳۱',source_row:'جمع بدهی‌ها',source_page:7},
  equity:{amount:4000,measurement_date:'۱۴۰۵/۰۶/۳۱',source_row:'حقوق مالکانه',source_page:7},
  equity_attributable_to_parent:{amount:4000,measurement_date:'۱۴۰۵/۰۶/۳۱',source_row:'حقوق مالکانه قابل انتساب',source_page:7},
  beginning_total_assets:{amount:8000,measurement_date:'۱۴۰۵/۰۱/۰۱',source_row:'جمع دارایی‌ها ابتدای دوره',source_page:7},
  beginning_equity_attributable_to_parent:{amount:3000,measurement_date:'۱۴۰۵/۰۱/۰۱',source_row:'حقوق مالکانه قابل انتساب ابتدای دوره',source_page:7}
 });
 const r=evaluateFundamentalGate(a,'ونوین');
 assert.equal(r.status,'FUNDAMENTAL_REVIEW_BLOCKED');
 assert.ok(r.reasons.includes('AUDITED_STATEMENT_REQUIRED_FOR_ENTRY_REVIEW'));
 assert.equal(r.epsRialPerShare,-20);
 assert.equal(r.financialAnalysisStatus,'READY_FOR_REVIEW');
 assert.equal(r.financialRatios.ratios.operatingMarginPct,-1.25);
 assert.equal(r.financialRatios.ratios.netMarginPct,-23.75);
 assert.equal(r.entryEligible,false);
});
test('invalid financial evidence still blocks both analysis and entry rather than exposing partial ratios',()=>{
 const a=sample();a.symbol='فولاد';
 const r=evaluateFundamentalGate(a,'ونوين');
 assert.equal(r.status,'FUNDAMENTAL_REVIEW_BLOCKED');
 assert.equal(r.financialAnalysisStatus,'BLOCKED_INVALID_EVIDENCE');
 assert.equal(r.financialRatios,null);
 assert.equal(r.entryEligible,false);
});

test('normalized IRR overflow exposes only an exact review preview and keeps the entry gate blocked',()=>{
 const a=sample();a.period_start='۱۴۰۵/۰۱/۰۱';
 Object.assign(a.fields,{
  total_assets:{amount:9580000000,measurement_date:'۱۴۰۵/۰۶/۳۱',source_row:'جمع دارایی‌ها',source_page:7},
  total_liabilities:{amount:4450000000,measurement_date:'۱۴۰۵/۰۶/۳۱',source_row:'جمع بدهی‌ها',source_page:7},
  equity:{amount:5130000000,measurement_date:'۱۴۰۵/۰۶/۳۱',source_row:'حقوق مالکانه',source_page:7},
  beginning_total_assets:{amount:8420000000,measurement_date:'۱۴۰۵/۰۱/۰۱',source_row:'دارایی ابتدای دوره',source_page:7},
  equity_attributable_to_parent:{amount:4700000000,measurement_date:'۱۴۰۵/۰۶/۳۱',source_row:'حقوق مالکانه قابل انتساب',source_page:7},
  beginning_equity_attributable_to_parent:{amount:4500000000,measurement_date:'۱۴۰۵/۰۱/۰۱',source_row:'حقوق مالکانه قابل انتساب ابتدای دوره',source_page:7},
  net_income:{amount:1420000000,source_row:'سود خالص',source_page:5},
  revenue:{amount:5000000000,source_row:'درآمد',source_page:3},
  operating_cash_flow:{amount:1320000000,source_row:'جریان نقد عملیاتی',source_page:8},
  capital_expenditures_ppe:{amount:620000000,reported_amount:-620000000,sign_convention:'OUTFLOW_POSITIVE',source_row:'خرید دارایی',source_page:8}
 });
 const r=evaluateFundamentalGate(a,'ونوین');
 assert.equal(r.status,'FUNDAMENTAL_REVIEW_BLOCKED');
 assert.equal(r.financialEvidence,'INSUFFICIENT_EVIDENCE');
 assert.equal(r.financialAnalysisStatus,'EXACT_REVIEW_READY_NOT_LEGACY');
 assert.equal(r.ratioStatus,'EXACT_REVIEW_ONLY');
 assert.equal(r.financialRatios,null);
 assert.equal(r.exactFinancialSummary.status,'EXACT_FINANCIAL_SUMMARY_READY_FOR_REVIEW');
 assert.equal(r.exactFinancialSummary.moneyRial.total_assets,'9580000000000000');
 assert.equal(r.entryEligible,false);
 assert.ok(r.entryBlockReasons.includes('UNSAFE_NORMALIZED_FINANCIAL_AMOUNT'));
 assert.ok(r.entryBlockReasons.includes('CODAL_SOURCE_NOT_INDEPENDENTLY_VERIFIED'));
});
test('exact preview is not offered when any non-precision evidence error is present',()=>{
 const a=sample();a.fields.total_assets={amount:9580000000,measurement_date:'۱۴۰۵/۰۶/۳۱',source_row:'دارایی',source_page:7};
 a.report_url='https://codal.ir.fake.test/Reports/Decision.aspx?x=1';
 const r=evaluateFundamentalGate(a,'ونوین');
 assert.equal(r.status,'FUNDAMENTAL_REVIEW_BLOCKED');
 assert.equal(r.exactFinancialSummary,undefined);
 assert.equal(r.financialAnalysisStatus,'BLOCKED_INVALID_EVIDENCE');
});
