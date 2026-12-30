'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
test('fundamental evidence and decision gate load as browser globals without CommonJS or network',()=>{
 const context=vm.createContext({URL});
 for(const path of ['fundamental-evidence.js','capital-adjustments.js','fundamental-decision-gate-v150.js','codal-audit-review-v159.js','fundamental-audit-findings-gate-v159.js','debt-risk-analysis-v1.js','debt-document-intake-v1.js','debt-stress-analysis-v1.js']){
  new vm.Script(fs.readFileSync(path,'utf8'),{filename:path}).runInContext(context);
 }
 const gate=context.SahambanFundamentalGateV150;
 assert.equal(typeof gate.evaluateFundamentalGate,'function');
 assert.equal(typeof context.SahambanDebtDocumentIntakeV1.analyzePdfResult,'function');
 assert.equal(typeof context.SahambanDebtDocumentIntakeV1.analyzeXlsxPreview,'function');
 assert.equal(typeof context.SahambanDebtStressV1.analyzeDebtStress,'function');
 assert.equal(typeof context.SahambanDebtRiskV1.isValidSource,'function');
 assert.equal(typeof context.SahambanDebtRiskV1.normalizeSource,'function');
 const data={symbol:'ونوین',tracing_no:'12345',
  report_url:'https://www.codal.ir/Reports/Decision.aspx?LetterSerial=12345',
  publication_date:'1405/08/12',period_start:'1405/01/01',period_end:'1405/06/31',unit:'MILLION_IRR',
  audit_status:'AUDITED',assurance_conclusion:'UNMODIFIED',statement_basis:'CONSOLIDATED',document_sha256:'a'.repeat(64),
  original_document_read:true,fields:{
   revenue:{amount:8000,source_row:'درآمد عملیاتی',source_page:3},
   operating_profit:{amount:1600,source_row:'سود عملیاتی',source_page:4},
   gross_profit:{amount:4000,source_row:'سود ناخالص',source_page:4},
   finance_costs:{amount:100,reported_amount:-100,sign_convention:'EXPENSE_POSITIVE',source_row:'هزینه‌های مالی',source_page:5},
   profit_before_tax:{amount:1500,source_row:'سود قبل از مالیات',source_page:5},
   income_tax_expense:{amount:300,reported_amount:-300,sign_convention:'EXPENSE_POSITIVE_BENEFIT_NEGATIVE',reported_sign_convention:'EXPENSE_NEGATIVE_BENEFIT_POSITIVE',source_row:'هزینه مالیات بر درآمد',source_page:5},
   cost_of_revenue:{amount:4000,reported_amount:-4000,sign_convention:'EXPENSE_POSITIVE',source_row:'بهای تمام‌شده',source_page:4},
   beginning_inventories:{amount:1500,measurement_date:'1405/01/01',source_row:'موجودی مواد و کالا ابتدای دوره',source_page:7},
   inventories:{amount:2000,measurement_date:'1405/06/31',source_row:'موجودی مواد و کالا پایان دوره',source_page:7},
   beginning_trade_receivables:{amount:1000,measurement_date:'1405/01/01',source_row:'دریافتنی تجاری ابتدای دوره',source_page:7},
   trade_receivables:{amount:1200,measurement_date:'1405/06/31',source_row:'دریافتنی تجاری پایان دوره',source_page:7},
   beginning_trade_payables:{amount:800,measurement_date:'1405/01/01',source_row:'پرداختنی تجاری ابتدای دوره',source_page:7},
   trade_payables:{amount:1000,measurement_date:'1405/06/31',source_row:'پرداختنی تجاری پایان دوره',source_page:7},
   investing_cash_flow:{amount:-300,source_row:'جریان نقد سرمایه‌گذاری',source_page:10},
   financing_cash_flow:{amount:100,source_row:'جریان نقد تأمین مالی',source_page:11},
   net_income:{amount:1900,source_row:'سود خالص',source_page:5},
   net_income_attributable_to_parent:{amount:2000,source_row:'سود قابل انتساب',source_page:5},
   total_assets:{amount:10000,measurement_date:'1405/06/31',source_row:'جمع دارایی',source_page:7},
   total_liabilities:{amount:6000,measurement_date:'1405/06/31',source_row:'جمع بدهی',source_page:7},
   equity:{amount:4000,measurement_date:'1405/06/31',source_row:'حقوق مالکانه',source_page:7},
   equity_attributable_to_parent:{amount:4000,measurement_date:'1405/06/31',source_row:'حقوق مالکانه قابل انتساب',source_page:7},
   operating_cash_flow:{amount:1000,source_row:'جریان نقد عملیاتی',source_page:9},
   investing_cash_flow:{amount:-300,source_row:'جریان نقد سرمایه‌گذاری',source_page:10},
   financing_cash_flow:{amount:100,source_row:'جریان نقد تأمین مالی',source_page:11},
   exchange_rate_effect_on_cash:{amount:-50,source_row:'اثر نرخ ارز',source_page:11},
   net_change_in_cash:{amount:750,source_row:'خالص تغییر وجه نقد',source_page:11},
   shares_outstanding:{amount:100000000,unit:'SHARES',source_row:'تعداد سهام',source_page:2},
   weighted_average_shares:{amount:100000000,unit:'SHARES',source_row:'میانگین موزون سهام',source_page:2}
  }};
 const review=gate.evaluateFundamentalGate(data,'ونوین',{
  marketPriceEvidence:{status:'VERIFIED_MARKET_CLOSE',symbol:'ونوین',closeRialPerShare:1000,marketDate:'1405/08/11',source:'VERIFIED_HISTORICAL_QUOTE_EVENT'},
  asOfDate:'1405/08/12'
 });
 assert.equal(review.status,'FUNDAMENTAL_REVIEW_READY');
 assert.equal(review.entryEligible,false);
 assert.equal(review.originStatus,'UNVERIFIED_USER_SUPPLIED');
 assert.equal(review.epsRialPerShare,20);
 assert.equal(review.financialRatios.valuation.pe,null);
 assert.equal(review.financialRatios.ratios.operatingMarginPct,20);
 assert.equal(review.financialRatios.ratios.grossMarginPct,50);
 assert.equal(review.incomeStatementCheck.status,'PASS_WITH_ROUNDING_TOLERANCE');
 assert.equal(review.financialRatios.ratios.costOfRevenuePct,50);
 assert.equal(review.financialRatios.ratios.operatingProfitToFinanceCosts,16);
 assert.equal(review.financialRatios.ratios.effectiveTaxRatePct,20);
 assert.equal(review.financialRatios.cashFlowReconciliation.status,'PASS_WITH_ROUNDING_TOLERANCE');
 assert.equal(review.financialRatios.workingCapital.status,'READY_FOR_REVIEW');
 assert.equal(review.financialRatios.workingCapital.periodDurationDays,186);
 assert.ok(Math.abs(review.financialRatios.ratios.daysSalesOutstandingRevenueProxy-25.575)<1e-9);
 assert.ok(Math.abs(review.financialRatios.ratios.daysPayablesOutstandingCostOfRevenueProxy-41.85)<1e-9);
 assert.ok(Math.abs(review.financialRatios.ratios.daysInventoryOutstandingCostOfRevenueProxy-81.375)<1e-9);
 assert.equal(review.financialRatios.workingCapital.cashConversionCycleProxyDays,65.1);
});
test('browser global validation still rejects non-leap Esfand 30 and invalid CODAL host',()=>{
 const context=vm.createContext({URL});
 new vm.Script(fs.readFileSync('fundamental-evidence.js','utf8')).runInContext(context);
 const api=context.SahambanFundamentalEvidenceV150;
 assert.equal(api.validPublicationDate('1405/12/30'),false);
 assert.equal(api.validPublicationDate('1403/12/30'),true);
 assert.equal(api.safeReportUrl('https://codal.ir.attacker.test/Reports/X.aspx?a=1'),null);
});

test('fundamental intake is wired into the PWA and decision detail without persistent storage',()=>{
 const html=fs.readFileSync('index.html','utf8'),sw=fs.readFileSync('sw.js','utf8');
 const ui=fs.readFileSync('decision-support-ui-v129.js','utf8');
 for(const id of ['fundamentalReviewPanelV150','fundamentalEvidenceFileV150','fundamentalDebtRiskEvidenceFileV1','fundamentalDebtRiskAttestationV1','fundamentalValuationSharesV150','fundamentalOriginalAttestationV150','fundamentalReviewRunV150','fundamentalReviewStatusV150','fundamentalReviewDetailV150','fundamentalDebtDocumentExtractV1','fundamentalDebtDocumentDownloadV1','fundamentalDebtDocumentStatusV1','fundamentalDebtDocumentDetailV1','fundamentalDebtStressFileV1','fundamentalDebtStressAttestationV1','fundamentalDebtStressRunV1','fundamentalDebtStressStatusV1','fundamentalDebtStressDetailV1'])
  assert.ok(html.includes('id="'+id+'"'),id);
 assert.ok(html.indexOf('fundamental-evidence.js?v=150.27')<html.indexOf('debt-risk-analysis-v1.js?v=1.4'));
 assert.ok(html.indexOf('debt-risk-analysis-v1.js?v=1.4')<html.indexOf('debt-document-intake-v1.js?v=1.5'));
 assert.ok(html.indexOf('debt-document-intake-v1.js?v=1.5')<html.indexOf('debt-stress-analysis-v1.js?v=1.5'));
 assert.ok(html.indexOf('debt-stress-analysis-v1.js?v=1.5')<html.indexOf('fundamental-decision-gate-v150.js?v=150.8'));
 assert.ok(ui.includes('runDebtDocumentExtraction'));
 assert.ok(ui.includes('runDebtStressReview'));
 assert.ok(html.includes('schema برابر sahamban.debt-stress-scenarios.v1'));
 assert.ok(sw.includes('debt-document-intake-v1.js?v=1.5'));
 assert.ok(sw.includes('debt-stress-analysis-v1.js?v=1.5'));
 assert.ok(sw.includes('sahamban-static-v150-181'));
 assert.ok(ui.includes('SahambanDebtRiskV1?.analyzeDebtRisk'));
 assert.ok(ui.includes('fundamentalDebtRiskEvidenceFileV1'));
 assert.ok(ui.includes('debtRiskAttestation.checked'));
 assert.ok(ui.includes('source_sheet_index:row.sourceSheetIndex'));
 assert.ok(ui.includes('measurement_date:row.measurementDate'));
 assert.ok(html.includes('schema برابر sahamban.debt-risk-evidence.v1'));
 assert.ok(sw.includes('debt-risk-analysis-v1.js?v=1.4'));
 assert.ok(sw.includes('sahamban-static-v150-181'));
 assert.ok(html.indexOf('codal-audit-review-v159.js?v=159.17')<html.indexOf('fundamental-audit-findings-gate-v159.js?v=159.4'));
 assert.ok(html.indexOf('fundamental-decision-gate-v150.js?v=150.8')<html.indexOf('fundamental-audit-findings-gate-v159.js?v=159.4'));
 assert.ok(html.indexOf('fundamental-audit-findings-gate-v159.js?v=159.4')<html.indexOf('decision-support-ui-v129.js?v=129.52'));
 assert.ok(sw.includes('fundamental-evidence.js?v=150.27'));
 assert.ok(sw.includes('decision-support-ui-v129.js?v=129.52'));
 assert.ok(sw.includes('capital-adjustments.js?v=150.2'));
 assert.ok(ui.includes('period_start:doc.periodStart'));
 assert.ok(ui.includes('assurance_conclusion:doc.assuranceConclusion'));
 assert.ok(ui.includes("review.assuranceConclusion||'نامشخص'"));
 assert.ok(ui.includes("actionInput.value='';"));
 assert.ok(sw.includes('fundamental-decision-gate-v150.js?v=150.8'));
 assert.ok(sw.includes('fundamental-audit-findings-gate-v159.js?v=159.4'));
 assert.ok(sw.includes('codal-audit-review-v159.js?v=159.17'));
 assert.ok(html.includes('codalAuditManualReviewV159'));
 assert.ok(html.includes('codalAuditCrossDocumentNoteV159'));
 assert.ok(html.includes('codalAuditFinancialRowsJsonV159'));
 assert.ok(fs.readFileSync('codal-audit-review-v159.js','utf8').includes('validateFinancialPacket'));
 assert.ok(fs.readFileSync('fundamental-audit-findings-gate-v159.js','utf8').includes('financialDocumentMatches'));

 assert.ok(fs.readFileSync('codal-original-intake-v138.js','utf8').includes('getSelectedFiling'));
 assert.ok(fs.readFileSync('codal-pdf-ocr-v156.js','utf8').includes('SahambanCurrentAuditFindingsV157=auditFindingsRecord'));
 assert.ok(fs.readFileSync('fundamental-audit-findings-gate-v159.js','utf8').includes('root?.SahambanCurrentAuditFindingsV157'));
 assert.ok(fs.readFileSync('fundamental-audit-findings-gate-v159.js','utf8').includes('SEPARATE_ATTACHMENTS_EXPECTED'));
 assert.ok(fs.readFileSync('codal-audit-review-v159.js','utf8').includes('sahamban.codal.audit-review.v159'));
 assert.match(ui,/decisionPlan\(r,\{fundamentalReview:fundamental\}\)/);
 assert.doesNotMatch(ui,/VERIFIED_HISTORICAL_QUOTE_EVENT|status:'VERIFIED_MARKET_CLOSE'/);
 assert.doesNotMatch(ui,/options\\.asOfDate=last\\.date/);
 assert.ok(ui.includes('Three-mode TSETMC history is technical-review input, not independently attested'));
 assert.ok(ui.includes('fundamental.entryEligible===true'));
 assert.ok(ui.includes('اصالت مستقل داده کدال احراز نشده است'));
 assert.match(ui,/fundamentalFile\?\.addEventListener\('change'/);
 assert.ok(ui.includes("$('fundamentalCapitalActionsV150')?.addEventListener('input'"));
 assert.match(ui,/function clearFundamentalReview\(\)\{[\s\S]*?fundamentalReviews\.clear\(\);[\s\S]*?if\(reports\.length\)showDetail\(\);/);
 assert.doesNotMatch(ui,/localStorage|sessionStorage|sendBeacon|fetch\(/);
});

test('browser gate applies a verified corporate-action sequence to EPS and P/E',()=>{
 const context=vm.createContext({URL});
 for(const path of ['fundamental-evidence.js','capital-adjustments.js','fundamental-decision-gate-v150.js'])
  new vm.Script(fs.readFileSync(path,'utf8'),{filename:path}).runInContext(context);
 const data={symbol:'ونوین',tracing_no:'12345',report_url:'https://www.codal.ir/Reports/Decision.aspx?LetterSerial=12345',
  publication_date:'1405/08/12',period_start:'1405/01/01',period_end:'1405/06/31',
  unit:'MILLION_IRR',audit_status:'AUDITED',assurance_conclusion:'UNMODIFIED',statement_basis:'CONSOLIDATED',
  document_sha256:'a'.repeat(64),original_document_read:true,fields:{
   net_income_attributable_to_parent:{amount:2000,source_row:'سود قابل انتساب',source_page:4},
   weighted_average_shares:{amount:100000000,unit:'SHARES',source_row:'میانگین موزون',source_page:5}
  }};
 const action={symbol:'ونوین',tracing_no:'54321',report_url:'https://www.codal.ir/Reports/Decision.aspx?LetterSerial=54321',
  effective_date:'1405/04/01',document_sha256:'b'.repeat(64),original_document_read:true,
  source_row:'مصوبه افزایش سرمایه',source_page:6,action_type:'BONUS_ISSUE',
  pre_action_shares:100000000,post_action_shares:150000000};
 const r=context.SahambanFundamentalGateV150.evaluateFundamentalGate(data,'ونوین',{capitalActions:[action]});
 assert.equal(r.status,'FUNDAMENTAL_REVIEW_READY');
 assert.equal(r.entryEligible,false);
 assert.equal(r.capitalAdjustmentCount,1);
 assert.equal(r.epsRialPerShare,2000*1000000/150000000);
 assert.equal(r.capitalAdjustmentBasis.status,'CAPITAL_ADJUSTED_WA_SHARES_READY_FOR_REVIEW');
});

test('dated valuation share input is forwarded, invalidates prior review and clears with new market data',()=>{
 const fs=require('node:fs');
 const html=fs.readFileSync('index.html','utf8'),ui=fs.readFileSync('decision-support-ui-v129.js','utf8');
 assert.ok(html.includes('id="fundamentalValuationSharesV150"'));
 assert.ok(ui.includes('options.valuationShareBasis=basis'));
 assert.ok(ui.includes("if(!['RAW','ADJUSTED'].includes(basis.priceBasis))"));
 assert.ok(!ui.includes('marketPriceEvidence.priceBasis=basis.priceBasis'));
 assert.ok(ui.includes('مبنای مظنه بازار جداگانه و مستقل احراز می‌شود'));
 assert.ok(ui.includes(" $('fundamentalValuationSharesV150')?.addEventListener('input'"));
 assert.ok(ui.includes("if(shareInput)shareInput.value=''"));
 assert.ok(ui.includes("if(valuationInput)valuationInput.value=''"));
});


test('Module 8 trend panel loads offline after the evidence engine and preserves Module 9 XLSX controls',()=>{
 const html=fs.readFileSync('index.html','utf8'),sw=fs.readFileSync('sw.js','utf8');
 assert.ok(html.includes('fundamentalTrendPanelV151'));
 assert.ok(html.includes('fundamentalTrendEvidenceFileV151'));
 assert.ok(html.includes('codalRowsSheetIndexV139'));
 assert.ok(html.includes('codalXlsxTransferV142'));
 assert.ok(html.indexOf('fundamental-evidence.js?v=150.27')<html.indexOf('fundamental-trend-analysis-v151.js?v=151.13'));
 assert.ok(html.indexOf('fundamental-trend-analysis-v151.js?v=151.13')<html.indexOf('fundamental-decision-gate-v150.js?v=150.8'));
 assert.ok(html.indexOf('fundamental-trend-analysis-v151.js?v=151.13')<html.indexOf('fundamental-trend-ui-v151.js?v=151.1'));
 assert.ok(html.indexOf('fundamental-trend-ui-v151.js?v=151.1')<html.indexOf('fundamental-decision-gate-v150.js?v=150.8'));
 assert.ok(sw.includes('fundamental-trend-analysis-v151.js?v=151.13'));
 assert.ok(sw.includes('fundamental-trend-ui-v151.js?v=151.1'));
 assert.ok(sw.includes('decision-support-ui-v129.js?v=129.52'));
});
