'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {comparePeerGroup,SCHEMA}=require('../fundamental-peer-comparison-v1.js');

function report(symbol,serial,{revenue=1000,operatingProfit=200,netIncome=150,assets=2000,liabilities=800,
 equity=1200,currentAssets=900,currentLiabilities=500,inventory=100,prepaids=50,cash=200,
 operatingCashFlow=130,capex=40,audit='AUDITED',assurance='UNMODIFIED',basis='STANDALONE',unit='MILLION_IRR',
 start='1405/01/01',end='1405/03/31'}={}){
 const fields={
  revenue:{amount:revenue,source_row:'درآمد عملیاتی',source_page:3},
  operating_profit:{amount:operatingProfit,source_row:'سود عملیاتی',source_page:4},
  net_income:{amount:netIncome,source_row:'سود خالص',source_page:4},
  net_income_attributable_to_parent:{amount:netIncome,source_row:'سود خالص متعلق به مالکان',source_page:4},
  total_assets:{amount:assets,measurement_date:end,source_row:'جمع دارایی‌ها',source_page:5},
  total_liabilities:{amount:liabilities,measurement_date:end,source_row:'جمع بدهی‌ها',source_page:5},
  equity:{amount:equity,measurement_date:end,source_row:'حقوق مالکانه',source_page:5},
  equity_attributable_to_parent:{amount:equity,measurement_date:end,source_row:'حقوق مالکانه متعلق به مالکان',source_page:5},
  current_assets:{amount:currentAssets,measurement_date:end,source_row:'دارایی جاری',source_page:5},
  current_liabilities:{amount:currentLiabilities,measurement_date:end,source_row:'بدهی جاری',source_page:5},
  inventories:{amount:inventory,measurement_date:end,source_row:'موجودی',source_page:5},
  prepaid_expenses:{amount:prepaids,measurement_date:end,source_row:'پیش‌پرداخت',source_page:5},
  cash_and_cash_equivalents:{amount:cash,measurement_date:end,source_row:'نقد',source_page:5},
  operating_cash_flow:{amount:operatingCashFlow,source_row:'جریان نقد عملیاتی',source_page:6},
  capital_expenditures_ppe:{amount:capex,reported_amount:-capex,sign_convention:'OUTFLOW_POSITIVE',source_row:'خرید دارایی ثابت مشهود',source_page:6},
  shares_outstanding:{amount:1000000,unit:'SHARES',source_row:'تعداد سهام',source_page:2},
  weighted_average_shares:{amount:1000000,unit:'SHARES',source_row:'میانگین موزون سهام',source_page:2}
 };
 return {symbol,tracing_no:serial,letter_serial:serial,
  report_url:'https://www.codal.ir/Reports/Decision.aspx?LetterSerial='+serial,
  publication_date:'1405/04/15',period_start:start,period_end:end,unit,
  audit_status:audit,assurance_conclusion:assurance,statement_basis:basis,
  document_sha256:String(serial).padStart(64,'a').slice(-64),original_document_read:true,fields};
}
function industryClassification(symbol,patch={}){
 return {scheme:'TSE_INDUSTRY',code:'31',source:'https://example.com/issuer/'+encodeURIComponent(symbol)+'/industry',
  asOfDate:'1405/04/20',...patch};
}
function input(overrides={}){
 const companies={
  target:{symbol:'هدف',industryClassification:industryClassification('هدف'),financialData:report('هدف','12345')},
  peers:[
   {symbol:'همتا۱',industryClassification:industryClassification('همتا۱'),financialData:report('همتا۱','12346',{revenue:1000,operatingProfit:100,netIncome:80})},
   {symbol:'همتا۲',industryClassification:industryClassification('همتا۲'),financialData:report('همتا۲','12347',{revenue:1000,operatingProfit:150,netIncome:100})},
   {symbol:'همتا۳',industryClassification:industryClassification('همتا۳'),financialData:report('همتا۳','12348',{revenue:1000,operatingProfit:125,netIncome:120})},
   {symbol:'همتا۴',industryClassification:industryClassification('همتا۴'),financialData:report('همتا۴','12349',{revenue:1000,operatingProfit:110,netIncome:60})},
   {symbol:'همتا۵',industryClassification:industryClassification('همتا۵'),financialData:report('همتا۵','12350',{revenue:1000,operatingProfit:140,netIncome:80})}
  ]
 };
 return {schema:SCHEMA,asOfDate:'1405/04/20',
  industry:{scheme:'TSE_INDUSTRY',code:'31',source:'https://example.com/industry/31',asOfDate:'1405/04/20'},
  ...companies,...overrides};
}
test('compares same-period same-basis peer ratios with an unweighted median',()=>{
 const result=comparePeerGroup(input());
 assert.equal(result.status,'PEER_COMPARISON_READY_FOR_REVIEW');
 assert.equal(result.target.symbol,'هدف');
 assert.equal(result.peers.length,5);
 assert.equal(result.metrics.operatingMarginPct.status,'READY_FOR_REVIEW');
 assert.equal(result.metrics.operatingMarginPct.targetValue,20);
 assert.equal(result.metrics.operatingMarginPct.peerMedian,12.5);
 assert.equal(result.metrics.operatingMarginPct.differenceFromMedian,7.5);
 assert.equal(result.target.ratios.operatingMarginPct,20);
 assert.equal(result.peers[0].ratios.operatingMarginPct,10);
 assert.equal(result.peers[1].ratios.operatingMarginPct,15);
 assert.equal(result.target.valuationMultiples.peerComparisonEligible.pb,false);
 assert.equal(result.industryClassificationStatus,'USER_SUPPLIED_UNVERIFIED');
 assert.equal(result.sourceStatus,'USER_SUPPLIED_UNVERIFIED');
 assert.equal(result.target.industryClassification.code,'31');
 assert.ok(result.target.financialSources.some(x=>x.metric==='revenue'));
 assert.equal(result.target.epsEvidence.status,'EPS_READY_FOR_REVIEW');
 assert.equal(result.target.epsEvidence.eps.shareBasisType,'REPORTED_WEIGHTED_AVERAGE_SHARES');
 assert.equal(result.target.valuationEvidence.status,'NOT_PROVIDED');
 assert.ok(result.peers.every(x=>x.industryClassification.code==='31'&&Array.isArray(x.financialSources)));
 assert.equal(result.entryEligible,false);
 assert.equal(result.tradingSignalsEnabled,false);
});
test('compares P/B only with same-date market prices and a dated share-count basis',()=>{
 const payload=input();
 payload.industry.asOfDate='1405/04/18';
 const companies=[payload.target,...payload.peers];
 const balance=[
  {assets:2000,liabilities:800,equity:1200},
  {assets:1600,liabilities:800,equity:800},
  {assets:2400,liabilities:800,equity:1600},
  {assets:2000,liabilities:800,equity:1200},
  {assets:1760,liabilities:800,equity:960},
  {assets:1800,liabilities:800,equity:1000}
 ];
 companies.forEach((company,index)=>{
  company.industryClassification.asOfDate='1405/04/18';
  const fields=company.financialData.fields,values=balance[index];
  fields.total_assets.amount=values.assets;
  fields.total_liabilities.amount=values.liabilities;
  fields.equity.amount=values.equity;
  fields.equity_attributable_to_parent.amount=values.equity;
  company.marketPriceEvidence={status:'VERIFIED_MARKET_CLOSE',symbol:company.symbol,
   closeRialPerShare:2400,marketDate:'1405/04/19',priceBasis:'RAW',source:'SYNTHETIC_TEST_FIXTURE'};
  company.valuationShareBasis={symbol:company.symbol,sharesOutstanding:1000000,unit:'SHARES',priceBasis:'RAW',
   asOfDate:'1405/04/19',sourceRow:'تعداد سهام در تاریخ قیمت',sourcePage:8};
 });
 const sameDate=comparePeerGroup(payload);
 assert.equal(sameDate.metrics.pb.status,'READY_FOR_REVIEW');
 assert.equal(sameDate.metrics.pb.peerMedian,2.4);
 assert.equal(sameDate.target.valuationMultiples.pb,2);
 assert.equal(sameDate.peers[0].valuationMultiples.pb,3);
 assert.equal(sameDate.peers[1].valuationMultiples.pb,1.5);
 assert.equal(sameDate.target.valuationMultiples.peerComparisonEligible.pb,true);
 assert.equal(sameDate.target.valuationEvidence.priceBasis,'RAW');
 assert.equal(sameDate.metrics.pe.status,'VALUATION_COMPARISON_WITHHELD');
 const mixedDate=input();
 mixedDate.industry.asOfDate='1405/04/18';
 for(const company of [mixedDate.target,...mixedDate.peers]){
  company.industryClassification.asOfDate='1405/04/18';
  company.marketPriceEvidence={status:'VERIFIED_MARKET_CLOSE',symbol:company.symbol,
   closeRialPerShare:2400,marketDate:'1405/04/19',priceBasis:'RAW',source:'SYNTHETIC_TEST_FIXTURE'};
  company.valuationShareBasis={symbol:company.symbol,sharesOutstanding:1000000,unit:'SHARES',priceBasis:'RAW',
   asOfDate:'1405/04/19',sourceRow:'تعداد سهام در تاریخ قیمت',sourcePage:8};
 }
 mixedDate.peers[0].marketPriceEvidence.marketDate='1405/04/18';
 mixedDate.peers[0].valuationShareBasis.asOfDate='1405/04/18';
 const withheld=comparePeerGroup(mixedDate);
 assert.equal(withheld.metrics.pb.status,'VALUATION_COMPARISON_WITHHELD');
 assert.equal(withheld.marketDate,null);
 const mixedBasis=input();
 mixedBasis.industry.asOfDate='1405/04/18';
 for(const company of [mixedBasis.target,...mixedBasis.peers]){
  company.industryClassification.asOfDate='1405/04/18';
  company.marketPriceEvidence={status:'VERIFIED_MARKET_CLOSE',symbol:company.symbol,
   closeRialPerShare:2400,marketDate:'1405/04/19',priceBasis:'RAW',source:'SYNTHETIC_TEST_FIXTURE'};
  company.valuationShareBasis={symbol:company.symbol,sharesOutstanding:1000000,unit:'SHARES',priceBasis:'RAW',
   asOfDate:'1405/04/19',sourceRow:'تعداد سهام در تاریخ قیمت',sourcePage:8};
 }
 mixedBasis.peers[0].marketPriceEvidence.priceBasis='ADJUSTED';
 const basisWithheld=comparePeerGroup(mixedBasis);
 assert.equal(basisWithheld.metrics.pb.status,'VALUATION_COMPARISON_WITHHELD');
 assert.equal(basisWithheld.marketDate,null);
});
test('calculates P/E and P/S only from a full-year flow period with aligned dated price and share bases',()=>{
 const payload=input();
 payload.asOfDate='1404/01/20';
 payload.industry.asOfDate='1404/01/18';
 for(const company of [payload.target,...payload.peers]){
  company.financialData.period_start='1403/01/01';
  company.financialData.period_end='1403/12/30';
  for(const metric of ['total_assets','total_liabilities','equity','equity_attributable_to_parent','current_assets','current_liabilities','inventories','prepaid_expenses','cash_and_cash_equivalents'])company.financialData.fields[metric].measurement_date='1403/12/30';
  company.financialData.publication_date='1404/01/10';
  company.industryClassification.asOfDate='1404/01/18';
  company.marketPriceEvidence={status:'VERIFIED_MARKET_CLOSE',symbol:company.symbol,
   closeRialPerShare:2400,marketDate:'1404/01/19',priceBasis:'RAW',source:'SYNTHETIC_TEST_FIXTURE'};
  company.valuationShareBasis={symbol:company.symbol,sharesOutstanding:1000000,unit:'SHARES',
   priceBasis:'RAW',asOfDate:'1404/01/19',sourceRow:'تعداد سهام در تاریخ قیمت',sourcePage:8};
 }
 const fullYear=comparePeerGroup(payload);
 assert.equal(fullYear.status,'PEER_COMPARISON_READY_FOR_REVIEW');
 assert.equal(fullYear.metrics.pe.status,'READY_FOR_REVIEW');
 assert.equal(fullYear.metrics.pe.targetValue,16);
 assert.equal(fullYear.metrics.pe.peerMedian,30);
 assert.equal(fullYear.metrics.ps.status,'READY_FOR_REVIEW');
 assert.equal(fullYear.metrics.ps.targetValue,2.4);
 assert.equal(fullYear.metrics.ps.peerMedian,2.4);
 assert.equal(fullYear.target.valuationMultiples.pe,16);
 assert.equal(fullYear.target.valuationMultiples.ps,2.4);
 assert.equal(fullYear.target.epsEvidence.eps.shareBasisType,'REPORTED_WEIGHTED_AVERAGE_SHARES');
 const interim=input();
 interim.asOfDate='1405/04/20';
 interim.industry.asOfDate='1405/04/18';
 for(const company of [interim.target,...interim.peers]){
  company.industryClassification.asOfDate='1405/04/18';
  company.marketPriceEvidence={status:'VERIFIED_MARKET_CLOSE',symbol:company.symbol,
   closeRialPerShare:2400,marketDate:'1405/04/19',priceBasis:'RAW',source:'SYNTHETIC_TEST_FIXTURE'};
  company.valuationShareBasis={symbol:company.symbol,sharesOutstanding:1000000,unit:'SHARES',
   priceBasis:'RAW',asOfDate:'1405/04/19',sourceRow:'تعداد سهام در تاریخ قیمت',sourcePage:8};
 }
 const interimResult=comparePeerGroup(interim);
 assert.equal(interimResult.metrics.pe.status,'VALUATION_COMPARISON_WITHHELD');
 assert.equal(interimResult.metrics.ps.status,'VALUATION_COMPARISON_WITHHELD');
 assert.equal(interimResult.target.valuationMultiples.pe,null);
 assert.equal(interimResult.target.valuationMultiples.ps,null);
 assert.ok(interimResult.target.flags.includes('PE_PS_REQUIRE_COMPLETE_TWELVE_MONTH_EARNINGS_AND_REVENUE'));
});
test('withholds P/B and P/S when dated share-count basis does not match the market quote basis',()=>{
 const payload=input();
 payload.industry.asOfDate='1405/04/18';
 const companies=[payload.target,...payload.peers];
 const balance=[
  {assets:2000,liabilities:800,equity:1200},
  {assets:1600,liabilities:800,equity:800},
  {assets:2400,liabilities:800,equity:1600},
  {assets:2000,liabilities:800,equity:1200},
  {assets:1760,liabilities:800,equity:960},
  {assets:1800,liabilities:800,equity:1000}
 ];
 companies.forEach((company,index)=>{
  company.industryClassification.asOfDate='1405/04/18';
  const fields=company.financialData.fields,values=balance[index];
  fields.total_assets.amount=values.assets;
  fields.total_liabilities.amount=values.liabilities;
  fields.equity.amount=values.equity;
  fields.equity_attributable_to_parent.amount=values.equity;
  company.marketPriceEvidence={status:'VERIFIED_MARKET_CLOSE',symbol:company.symbol,
   closeRialPerShare:2400,marketDate:'1405/04/19',priceBasis:'RAW',source:'SYNTHETIC_TEST_FIXTURE'};
  company.valuationShareBasis={symbol:company.symbol,sharesOutstanding:1000000,unit:'SHARES',
   asOfDate:'1405/04/19',priceBasis:'RAW',sourceRow:'تعداد سهام در تاریخ قیمت',sourcePage:8};
 });
 payload.peers[0].valuationShareBasis.priceBasis='ADJUSTED';
 const result=comparePeerGroup(payload);
 assert.equal(result.metrics.pb.status,'VALUATION_COMPARISON_WITHHELD');
 assert.equal(result.target.valuationMultiples.peerComparisonEligible.pb,false);
 assert.equal(result.peers[0].valuationMultiples.pb,null);
 assert.equal(result.peers[0].valuationEvidence.shareBasisMatchesPrice,false);
 assert.ok(result.peers[0].flags.includes('PB_PS_REQUIRE_MATCHING_PRICE_AND_SHARE_BASES'));
});
test('compares compact Gregorian market dates against Jalali analysis and industry dates',()=>{
 const payload=input();
 payload.industry.asOfDate='1405/04/18';
 const companies=[payload.target,...payload.peers];
 const balance=[
  {assets:2000,liabilities:800,equity:1200},
  {assets:1600,liabilities:800,equity:800},
  {assets:2400,liabilities:800,equity:1600},
  {assets:2000,liabilities:800,equity:1200},
  {assets:1760,liabilities:800,equity:960},
  {assets:1800,liabilities:800,equity:1000}
 ];
 companies.forEach((company,index)=>{
  company.industryClassification.asOfDate='1405/04/18';
  const fields=company.financialData.fields,values=balance[index];
  fields.total_assets.amount=values.assets;
  fields.total_liabilities.amount=values.liabilities;
  fields.equity.amount=values.equity;
  fields.equity_attributable_to_parent.amount=values.equity;
  company.marketPriceEvidence={status:'VERIFIED_MARKET_CLOSE',symbol:company.symbol,
   closeRialPerShare:2400,marketDate:'20260710',priceBasis:'RAW',source:'SYNTHETIC_TEST_FIXTURE'};
  company.valuationShareBasis={symbol:company.symbol,sharesOutstanding:1000000,unit:'SHARES',priceBasis:'RAW',
   asOfDate:'20260710',sourceRow:'تعداد سهام در تاریخ قیمت',sourcePage:8};
 });
 const result=comparePeerGroup(payload);
 assert.equal(result.status,'PEER_COMPARISON_READY_FOR_REVIEW');
 assert.equal(result.marketDate,'20260710');
 assert.equal(result.metrics.pb.status,'READY_FOR_REVIEW');
 assert.equal(result.metrics.pb.peerMedian,2.4);
});
test('withholds a valuation median when any peer lacks that multiple',()=>{
 const base=input();
 const payload={...base,peers:[...base.peers,
  {symbol:'همتا۶',industryClassification:industryClassification('همتا۶'),financialData:report('همتا۶','12351')}]};
 const companies=[payload.target,...payload.peers];
 const balances=[
  {assets:2000,liabilities:800,equity:1200},
  {assets:1600,liabilities:800,equity:800},
  {assets:2400,liabilities:800,equity:1600},
  {assets:2000,liabilities:800,equity:1200},
  {assets:1760,liabilities:800,equity:960},
  {assets:1800,liabilities:800,equity:1000},
  {assets:1000,liabilities:1000,equity:0}
 ];
 payload.industry.asOfDate='1405/04/18';
 companies.forEach((company,index)=>{
  company.industryClassification.asOfDate='1405/04/18';
  const fields=company.financialData.fields,values=balances[index];
  fields.total_assets.amount=values.assets;
  fields.total_liabilities.amount=values.liabilities;
  fields.equity.amount=values.equity;
  fields.equity_attributable_to_parent.amount=values.equity;
  company.marketPriceEvidence={status:'VERIFIED_MARKET_CLOSE',symbol:company.symbol,
   closeRialPerShare:2400,marketDate:'1405/04/19',priceBasis:'RAW',source:'SYNTHETIC_TEST_FIXTURE'};
  company.valuationShareBasis={symbol:company.symbol,sharesOutstanding:1000000,unit:'SHARES',priceBasis:'RAW',
   asOfDate:'1405/04/19',sourceRow:'تعداد سهام در تاریخ قیمت',sourcePage:8};
 });
 const result=comparePeerGroup(payload);
 assert.equal(result.status,'PEER_COMPARISON_READY_FOR_REVIEW');
 assert.equal(result.metrics.pb.status,'VALUATION_COMPARISON_WITHHELD');
 assert.equal(result.metrics.pb.peerCount,5);
 assert.equal(result.metrics.pb.peerMedian,null);
 assert.equal(result.metrics.pb.reason,'TARGET_AND_EVERY_PEER_REQUIRE_A_POSITIVE_PB_MULTIPLE');
 assert.equal(result.target.valuationMultiples.peerComparisonEligible.pb,false);
 assert.equal(result.peers[5].valuationMultiples.pb,null);
});
test('requires dated issuer-level industry membership matching the peer-group classification',()=>{
 const missing=input();delete missing.peers[0].industryClassification;
 assert.ok(comparePeerGroup(missing).errors.includes('INDUSTRY_CLASSIFICATION_EVIDENCE_INCOMPLETE_همتا۱'));
 const wrongCode=input();wrongCode.peers[0].industryClassification.code='32';
 assert.ok(comparePeerGroup(wrongCode).errors.includes('INDUSTRY_CLASSIFICATION_MISMATCH_همتا۱'));
 const stale=input();stale.peers[0].industryClassification.asOfDate='1405/04/19';
 assert.ok(comparePeerGroup(stale).errors.includes('INDUSTRY_CLASSIFICATION_ASOF_MISMATCH_همتا۱'));
});
test('uses dated capital-adjusted weighted-average shares when supplied for EPS evidence',()=>{
 const payload=input();
 for(const company of [payload.target,...payload.peers]){
  company.adjustedShareBasis={status:'CAPITAL_ADJUSTED_WA_SHARES_READY_FOR_REVIEW',
   symbol:company.symbol,periodStart:'1405/01/01',periodEnd:'1405/03/31',
   unit:'SHARES',weightedAverageShares:500000,
   source:{row:'میانگین موزون سهام پس از اعمال افزایش سرمایه',page:9}};
 }
 const result=comparePeerGroup(payload);
 assert.equal(result.status,'PEER_COMPARISON_READY_FOR_REVIEW');
 assert.equal(result.target.epsEvidence.status,'EPS_READY_FOR_REVIEW');
 assert.equal(result.target.epsEvidence.eps.shareBasisType,'CAPITAL_ACTION_RESTATED_WEIGHTED_AVERAGE_SHARES');
 assert.equal(result.target.epsEvidence.eps.weightedAverageSharesSource.row,'Restated weighted-average shares: میانگین موزون سهام پس از اعمال افزایش سرمایه');
});
test('rejects financial reports published after the requested analysis as-of date',()=>{
 const future=input();
 future.target.financialData.publication_date='1405/04/21';
 assert.ok(comparePeerGroup(future).errors.includes('FINANCIAL_DOCUMENT_PUBLISHED_AFTER_AS_OF_DATE_هدف'));
 const invalidDate=input();
 invalidDate.peers[0].financialData.publication_date='invalid';
 assert.ok(comparePeerGroup(invalidDate).errors.some(x=>typeof x==='object'&&x.symbol==='همتا۱'&&x.code==='FINANCIAL_EVIDENCE_REJECTED'));
});
test('withholds every issuer valuation multiple when the report is not public before the quote date',()=>{
 const payload=input();
 payload.asOfDate='1405/04/20';
 payload.industry.asOfDate='1405/04/12';
 for(const company of [payload.target,...payload.peers]){
  company.industryClassification.asOfDate='1405/04/12';
  company.marketPriceEvidence={status:'VERIFIED_MARKET_CLOSE',symbol:company.symbol,
   closeRialPerShare:2400,marketDate:'1405/04/14',priceBasis:'RAW',source:'SYNTHETIC_TEST_FIXTURE'};
  company.valuationShareBasis={symbol:company.symbol,sharesOutstanding:1000000,unit:'SHARES',
   priceBasis:'RAW',asOfDate:'1405/04/14',sourceRow:'تعداد سهام در تاریخ قیمت',sourcePage:8};
 }
 const afterQuote=input({...payload});
 afterQuote.target.financialData.publication_date='1405/04/15';
 const afterQuoteResult=comparePeerGroup(afterQuote);
 assert.equal(afterQuoteResult.status,'PEER_COMPARISON_READY_FOR_REVIEW');
 assert.equal(afterQuoteResult.metrics.pb.status,'VALUATION_COMPARISON_WITHHELD');
 assert.equal(afterQuoteResult.metrics.pb.reason,'FINANCIAL_REPORT_PUBLICATION_MUST_PRE_DATE_MARKET_DATE');
 assert.equal(afterQuoteResult.target.valuationEvidence.status,'VALUATION_MULTIPLES_WITHHELD_POINT_IN_TIME');
 assert.equal(afterQuoteResult.target.valuationMultiples.status,'VALUATION_MULTIPLES_WITHHELD_POINT_IN_TIME');
 assert.equal(afterQuoteResult.target.valuationMultiples.pe,null);
 assert.equal(afterQuoteResult.target.valuationMultiples.pb,null);
 assert.equal(afterQuoteResult.target.valuationMultiples.ps,null);
 assert.equal(afterQuoteResult.target.valuationMultiples.pointInTimeReason,'FINANCIAL_REPORT_PUBLICATION_MUST_PRE_DATE_MARKET_DATE');
 assert.equal(afterQuoteResult.target.report.publicationDate,'1405/04/15');
 const sameDay=input({...payload});
 sameDay.target.financialData.publication_date='1405/04/14';
 const sameDayResult=comparePeerGroup(sameDay);
 assert.equal(sameDayResult.target.valuationMultiples.status,'VALUATION_MULTIPLES_WITHHELD_POINT_IN_TIME');
 assert.equal(sameDayResult.target.valuationMultiples.pe,null);
});
test('withholds per-company multiples when industry membership is not known before the quote date',()=>{
 const payload=input();
 payload.asOfDate='1405/04/20';
 payload.industry.asOfDate='1405/04/19';
 for(const company of [payload.target,...payload.peers]){
  company.industryClassification.asOfDate='1405/04/19';
  company.marketPriceEvidence={status:'VERIFIED_MARKET_CLOSE',symbol:company.symbol,
   closeRialPerShare:2400,marketDate:'1405/04/19',priceBasis:'RAW',source:'SYNTHETIC_TEST_FIXTURE'};
  company.valuationShareBasis={symbol:company.symbol,sharesOutstanding:1000000,unit:'SHARES',
   priceBasis:'RAW',asOfDate:'1405/04/19',sourceRow:'تعداد سهام در تاریخ قیمت',sourcePage:8};
 }
 const result=comparePeerGroup(payload);
 assert.equal(result.status,'PEER_COMPARISON_READY_FOR_REVIEW');
 assert.equal(result.metrics.pb.status,'VALUATION_COMPARISON_WITHHELD');
 assert.equal(result.metrics.pb.reason,'INDUSTRY_CLASSIFICATION_MUST_PRE_DATE_THE_MARKET_DATE');
 assert.equal(result.target.valuationMultiples.status,'VALUATION_MULTIPLES_WITHHELD_POINT_IN_TIME');
 assert.equal(result.target.valuationMultiples.pe,null);
 assert.equal(result.target.valuationMultiples.pb,null);
 assert.equal(result.target.valuationMultiples.ps,null);
});
test('rejects future industry classifications and withholds multiples when classification post-dates the market close',()=>{
 const futureGroup=input();futureGroup.asOfDate='1405/04/19';
 assert.ok(comparePeerGroup(futureGroup).errors.includes('INDUSTRY_CLASSIFICATION_AFTER_COMPARISON_DATE'));
 const futureForQuote=input();
 for(const company of [futureForQuote.target,...futureForQuote.peers]){
  company.marketPriceEvidence={status:'VERIFIED_MARKET_CLOSE',symbol:company.symbol,
   closeRialPerShare:2400,marketDate:'1405/04/19',priceBasis:'RAW',source:'SYNTHETIC_TEST_FIXTURE'};
  company.valuationShareBasis={symbol:company.symbol,sharesOutstanding:1000000,unit:'SHARES',priceBasis:'RAW',
   asOfDate:'1405/04/19',sourceRow:'تعداد سهام در تاریخ قیمت',sourcePage:8};
 }
 const result=comparePeerGroup(futureForQuote);
 assert.equal(result.metrics.pb.status,'VALUATION_COMPARISON_WITHHELD');
 assert.equal(result.metrics.pb.reason,'INDUSTRY_CLASSIFICATION_MUST_PRE_DATE_THE_MARKET_DATE');
 const sameDay=input();sameDay.industry.asOfDate='1405/04/19';
 for(const company of [sameDay.target,...sameDay.peers]){
  company.industryClassification.asOfDate='1405/04/19';
  company.marketPriceEvidence={status:'VERIFIED_MARKET_CLOSE',symbol:company.symbol,
   closeRialPerShare:2400,marketDate:'1405/04/19',priceBasis:'RAW',source:'SYNTHETIC_TEST_FIXTURE'};
  company.valuationShareBasis={symbol:company.symbol,sharesOutstanding:1000000,unit:'SHARES',priceBasis:'RAW',
   asOfDate:'1405/04/19',sourceRow:'تعداد سهام در تاریخ قیمت',sourcePage:8};
 }
 const sameDayResult=comparePeerGroup(sameDay);
 assert.equal(sameDayResult.metrics.pb.status,'VALUATION_COMPARISON_WITHHELD');
 assert.equal(sameDayResult.metrics.pb.reason,'INDUSTRY_CLASSIFICATION_MUST_PRE_DATE_THE_MARKET_DATE');
});
test('requires five eligible peers plus dated industry classification',()=>{
 const four=comparePeerGroup({...input(),peers:input().peers.slice(0,4)});
 assert.equal(four.status,'INSUFFICIENT_PEER_SAMPLE');
 assert.equal(four.requiredPeerCount,5);
 const oneIneligible=input();oneIneligible.peers[4].financialData.symbol='نماد دیگر';
 const insufficient=comparePeerGroup(oneIneligible);
 assert.equal(insufficient.status,'INSUFFICIENT_PEER_SAMPLE');
 assert.equal(insufficient.eligiblePeerCount,4);
 assert.ok(comparePeerGroup({...input(),industry:{scheme:'TSE',code:'31',source:'http://example.com',asOfDate:'1405/04/20'}}).errors.includes('INDUSTRY_CLASSIFICATION_SOURCE_AND_DATE_REQUIRED'));
});
test('rejects mismatched periods, statement bases, units and assurance basis',()=>{
 const a=input();a.asOfDate='1405/08/16';a.peers[0].financialData.period_end='1405/07/30';a.peers[0].financialData.publication_date='1405/08/15';
 for(const metric of ['total_assets','total_liabilities','equity','equity_attributable_to_parent','current_assets','current_liabilities','inventories','prepaid_expenses','cash_and_cash_equivalents'])a.peers[0].financialData.fields[metric].measurement_date='1405/07/30';
 const mismatchResult=comparePeerGroup(a);
 assert.ok(mismatchResult.errors.some(x=>String(x).startsWith('PEER_FINANCIAL_PERIOD_MISMATCH_')),JSON.stringify(mismatchResult.errors));
 const b=input();b.peers[0].financialData.statement_basis='CONSOLIDATED';
 assert.ok(comparePeerGroup(b).errors.some(x=>String(x).startsWith('PEER_STATEMENT_BASIS_MISMATCH_')));
 const c=input();c.peers[0].financialData.unit='IRR';
 assert.ok(comparePeerGroup(c).errors.some(x=>String(x).startsWith('PEER_CURRENCY_UNIT_MISMATCH_')));
 const d=input();d.peers[0].financialData.assurance_conclusion='QUALIFIED';
 assert.ok(comparePeerGroup(d).errors.some(x=>String(x).startsWith('PEER_AUDIT_ASSURANCE_BASIS_MISMATCH_')));
});
test('rejects duplicate symbols and financial documents belonging to another issuer',()=>{
 const duplicate=input();duplicate.peers[1].symbol='هدف';
 assert.ok(comparePeerGroup(duplicate).errors.includes('DUPLICATE_COMPANY_SYMBOL'));
 const wrong=input();wrong.peers[0].financialData.symbol='نماد دیگر';
 assert.ok(comparePeerGroup(wrong).errors.some(x=>String(x).startsWith('FINANCIAL_DOCUMENT_SYMBOL_MISMATCH_')));
});
test('missing financial metrics remain unavailable rather than becoming zero',()=>{
 const value=input();delete value.peers[0].financialData.fields.operating_profit;
 delete value.peers[1].financialData.fields.operating_profit;
 const result=comparePeerGroup(value);
 assert.equal(result.status,'PEER_COMPARISON_READY_FOR_REVIEW');
 assert.equal(result.metrics.operatingMarginPct.status,'INSUFFICIENT_PEER_COVERAGE');
 assert.equal(result.metrics.operatingMarginPct.peerMedian,null);
 assert.equal(result.peers[0].ratios.operatingMarginPct,null);
});


test('peer ROA and ROE use dated average opening and closing balances from the evidence engine',()=>{
 const payload=input();
 for(const company of [payload.target,...payload.peers]){
  const fields=company.financialData.fields;
  fields.beginning_total_assets={amount:fields.total_assets.amount*0.8,
   measurement_date:company.financialData.period_start,source_row:'دارایی کل ابتدای دوره',source_page:7};
  fields.beginning_equity={amount:fields.equity.amount*0.8,
   measurement_date:company.financialData.period_start,source_row:'حقوق مالکانه ابتدای دوره',source_page:7};
 }
 const result=comparePeerGroup(payload);
 assert.equal(result.status,'PEER_COMPARISON_READY_FOR_REVIEW');
 const expectedRoa=150/((2000*0.8+2000)/2)*100;
 const expectedRoe=150/((1200*0.8+1200)/2)*100;
 assert.ok(Math.abs(result.target.ratios.roaPct-expectedRoa)<1e-12);
 assert.ok(Math.abs(result.target.ratios.roePct-expectedRoe)<1e-12);
 assert.equal(result.metrics.roaPct.targetValue,result.target.ratios.roaPct);
 assert.equal(result.metrics.roePct.targetValue,result.target.ratios.roePct);
 assert.match(result.methodology.ratioBasis,/average dated opening and closing/);
 assert.match(result.methodology.ratioBasis,/measurement dates must equal period_start/);
});
