'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const rows=require('../codal-source-rows-v139.js');
const sample=()=>({fingerprint:{
 status:'LOCAL_FILE_FINGERPRINT_ONLY',sha256:'a'.repeat(64),
 filing:{symbol:'ونوین',tracingNo:'12345',published:'۱۴۰۵/۰۸/۱۳ ۱۰:۳۰:۰۰',reportUrl:'https://www.codal.ir/Reports/X.aspx?a=1'},
 format:'PDF',fileSizeBytes:100,originVerified:false,originalDocumentRead:false},
 periodEnd:'۱۴۰۵/۰۶/۳۱',unit:'MILLION_IRR',auditStatus:'UNAUDITED',assuranceConclusion:'UNKNOWN',statementBasis:'STANDALONE',
 rows:[{metric:'net_income',amount:'-۱۲۳۴',page:'۴',sourceRow:'سود (زیان) خالص'}]});
test('local row annotations carry source and hash but never certify financial figures',()=>{
 const r=rows.review(sample());
 assert.equal(r.status,'LOCAL_ROW_REFERENCES_UNVERIFIED');
 assert.equal(r.evidence.fields[0].amount,-1234);
 assert.equal(r.evidence.fields[0].sourcePage,4);
 assert.equal(r.evidence.documentSha256,'a'.repeat(64));
 assert.equal(r.evidence.source,'USER_ENTERED_NOT_AUTOMATICALLY_EXTRACTED');
 assert.equal(r.evidence.originVerified,false);
 assert.equal(r.tradingSignalsEnabled,false);
 assert.ok(!('eps' in r.evidence));
});
test('local row packet preserves TSETMC mirror provenance without authenticating the selected file',()=>{
 const x=sample();
 x.fingerprint.filing={symbol:'ونوین',tracingNo:'12345',published:'۱۴۰۵/۰۸/۱۳',
  reportUrl:null,metadataSource:'TSETMC_CODAL_MIRROR',
  metadataSourceUrl:'https://cdn.tsetmc.com/api/Codal/GetPreparedDataByInsCode/50/12345678901234567'};
 const r=rows.auditPacket(x);
 assert.equal(r.status,'LOCAL_ROW_REFERENCES_UNVERIFIED');
 assert.equal(r.packet.document.reportUrl,null);
 assert.equal(r.packet.document.metadataSource,'TSETMC_CODAL_MIRROR');
 assert.equal(r.packet.document.metadataSourceUrl,x.fingerprint.filing.metadataSourceUrl);
 assert.equal(r.packet.document.originVerified,false);
 assert.equal(r.packet.financialEvidence,'INSUFFICIENT_EVIDENCE');
 assert.equal(r.packet.tradingSignalsEnabled,false);
});
test('HTML-based CODAL .xls fingerprint can produce only an unverified manual row packet',()=>{
 const x=sample();x.fingerprint.format='HTML_XLS_COMPAT_UNINSPECTED';
 const packet=rows.auditPacket(x);
 assert.equal(packet.status,'LOCAL_ROW_REFERENCES_UNVERIFIED');
 assert.equal(packet.packet.document.format,'HTML_XLS_COMPAT_UNINSPECTED');
 assert.equal(packet.packet.financialEvidence,'INSUFFICIENT_EVIDENCE');
 assert.equal(packet.packet.document.originVerified,false);
 assert.equal(packet.packet.tradingSignalsEnabled,false);
});
test('rejects missing original hash and forged verification flags',()=>{
 for(const fingerprint of [null,{...sample().fingerprint,sha256:'z'.repeat(64)},
 {...sample().fingerprint,originVerified:true},{...sample().fingerprint,originalDocumentRead:true}]){
  const r=rows.review({...sample(),fingerprint});assert.equal(r.status,'INSUFFICIENT_EVIDENCE');
  assert.equal(r.fields.length,0);
 }
});
test('rejects period after publication and impossible Jalali date',()=>{
 for(const periodEnd of ['۱۴۰۵/۰۹/۰۱','۱۴۰۵/۱۳/۰۱','۱۴۰۵/۰۸/۳۱','garbage']){
  const r=rows.review({...sample(),periodEnd});assert.ok(r.errors.includes('INVALID_PERIOD'));
 }
});
test('rejects invalid unit, audit basis and no rows',()=>{
 const x=sample();x.unit='USD';x.auditStatus='invalid';x.statementBasis='other';x.rows=[];
 const r=rows.review(x);
 for(const err of ['INVALID_UNIT','INVALID_AUDIT_STATUS','INVALID_STATEMENT_BASIS','INVALID_ROWS_COUNT'])assert.ok(r.errors.includes(err));
});
test('duplicate and unsupported metrics fail closed',()=>{
 const x=sample();x.rows.push({...x.rows[0],amount:'2'});
 assert.equal(rows.review(x).status,'INSUFFICIENT_EVIDENCE');
 const y=sample();y.rows[0].metric='fake';assert.ok(rows.review(y).errors.includes('INVALID_OR_DUPLICATE_ROW'));
});
test('bad source page and label are rejected',()=>{
 for(const change of [{page:'0'},{page:'1.5'},{page:'NaN'},{sourceRow:''},{sourceRow:'a'.repeat(161)}]){
  const x=sample();x.rows[0]={...x.rows[0],...change};
  assert.equal(rows.review(x).status,'INSUFFICIENT_EVIDENCE');
 }
});
test('Persian and Arabic digits parse but comma grouped numbers do not',()=>{
 assert.equal(rows.parseAmount('۱۲۳۴.۵'),'1234.5'*1);
 assert.equal(rows.parseAmount('١٠٠'),100);
 for(const invalid of ['1,000','۱٬۰۰۰','12e3','Infinity','  ','.2','--1'])assert.equal(rows.parseAmount(invalid),null);
});

test('rejects fractional amounts that lose precision during Number conversion',()=>{
 for(const value of ['9007199254740991.1','9007199254740991.2'])
  assert.equal(rows.parseAmount(value),null);
 assert.equal(rows.parseAmount('9007199254740991.0'),9007199254740991);
 const x=sample();x.rows[0].amount='9007199254740991.1';
 assert.equal(rows.review(x).status,'INSUFFICIENT_EVIDENCE');
});

test('module loaded in PWA and has no storage/network/exfiltration',()=>{
 const js=fs.readFileSync('codal-source-rows-v139.js','utf8');
 const html=fs.readFileSync('index.html','utf8'),sw=fs.readFileSync('sw.js','utf8');
 new vm.Script(js);
 for(const id of ['codalRowsV139','codalRowsPeriodV139','codalRowsUnitV139','codalRowsAuditV139','codalRowsConclusionV139','codalRowsBasisV139','codalRowsMeasurementDateV139','codalRowsAddV139','codalRowsCheckV139'])
  assert.ok(html.includes('id="'+id+'"'),id);
 assert.ok(sw.includes('codal-source-rows-v139.js?v=139.24'));
 assert.ok(html.indexOf('codal-source-rows-v139.js?v=139.24')<html.indexOf('codal-original-intake-v138.js?v=138.6'));
 assert.doesNotMatch(js,/localStorage|sessionStorage|XMLHttpRequest|sendBeacon|fetch\(/);
});

test('download packet is allowlisted, immutable by input extras, and unmistakably unverified',()=>{
 const input=sample();
 input.fingerprint.privateBrokerHoldings='DO_NOT_EXPORT';
 input.unknownSecret='DO_NOT_EXPORT';
 input.rows[0].privateAccount='DO_NOT_EXPORT';
 const r=rows.auditPacket(input);
 assert.equal(r.status,'LOCAL_ROW_REFERENCES_UNVERIFIED');
 assert.equal(r.packet.schema,'sahamban.codal.row-audit.v1');
 assert.equal(r.packet.financialEvidence,'INSUFFICIENT_EVIDENCE');
 assert.equal(r.packet.tradingSignalsEnabled,false);
 assert.equal(r.packet.document.originVerified,false);
 assert.equal(r.packet.document.originalDocumentRead,false);
 assert.equal(r.packet.fields.length,1);
 assert.equal(r.packet.fields[0].amount,-1234);
 const dumped=JSON.stringify(r.packet);
 assert.doesNotMatch(dumped,/DO_NOT_EXPORT|privateBrokerHoldings|privateAccount|unknownSecret/);
 assert.ok(!('holdings' in r.packet));
 assert.ok(!('verified' in r.packet));
});
test('no audit packet is exported on invalid row, missing SHA, or bad period',()=>{
 for(const change of [{rows:[{metric:'net_income',amount:'abc',page:'4',sourceRow:'سود خالص'}]},
 {fingerprint:null},{periodEnd:'۱۴۰۵/۱۲/۳۰'}]){
  const r=rows.auditPacket({...sample(),...change});
  assert.equal(r.status,'INSUFFICIENT_EVIDENCE');assert.equal(r.packet,null);
 }
});
test('local export button is present and app code contains no network access',()=>{
 const html=fs.readFileSync('index.html','utf8');
 const src=fs.readFileSync('codal-source-rows-v139.js','utf8');
 const sw=fs.readFileSync('sw.js','utf8');
 assert.ok(html.includes('id="codalRowsExportV139"'));
 assert.ok(html.includes('codal-source-rows-v139.js?v=139.24'));
 assert.ok(sw.includes('codal-source-rows-v139.js?v=139.24'));
 assert.match(src,/createObjectURL/);
 assert.match(src,/revokeObjectURL/);
 assert.doesNotMatch(src,/localStorage|sessionStorage|XMLHttpRequest|sendBeacon|fetch\(/);
});

test('local CODAL row intake accepts Esfand 30 only in leap years',()=>{
 assert.equal(rows.date('۱۴۰۳/۱۲/۳۰'),'1403/12/30');
 assert.equal(rows.date('۱۴۰۵/۱۲/۳۰'),null);
 assert.equal(rows.date('۱۴۰۵/۱۲/۲۹'),'1405/12/29');
});
test('local CODAL row intake covers the 1399 to 1400 leap-year boundary',()=>{
 assert.equal(rows.date('۱۳۹۹/۱۲/۳۰'),'1399/12/30');
 assert.equal(rows.date('۱۴۰۰/۱۲/۳۰'),null);
});

test('EPS source rows distinguish share counts from monetary filing units',()=>{
 const x=sample();
 x.rows=[
  {metric:'net_income_attributable_to_parent',amount:'۲۰۰۰',page:'4',sourceRow:'سود قابل انتساب به مالکان اصلی'},
  {metric:'weighted_average_shares',amount:'۱۰۰۰۰۰۰۰۰',page:'5',sourceRow:'میانگین موزون سهام'},
  {metric:'shares_outstanding',amount:'۱۲۰۰۰۰۰۰۰',page:'5',sourceRow:'تعداد سهام پایان دوره'}
 ];
 const r=rows.review(x);
 assert.equal(r.status,'LOCAL_ROW_REFERENCES_UNVERIFIED');
 assert.equal(r.evidence.fields.find(v=>v.metric==='net_income_attributable_to_parent').unit,'MILLION_IRR');
 assert.equal(r.evidence.fields.find(v=>v.metric==='weighted_average_shares').unit,'SHARES');
 assert.equal(r.evidence.fields.find(v=>v.metric==='shares_outstanding').unit,'SHARES');
 const packet=rows.auditPacket(x).packet;
 assert.equal(packet.fields.find(v=>v.metric==='weighted_average_shares').unit,'SHARES');
 assert.equal(packet.financialEvidence,'INSUFFICIENT_EVIDENCE');
});

test('AGM dividend provenance is allowlisted and requires approval and record-date source rows',()=>{
 const x=sample();x.rows=[
  {metric:'cash_dividend_approved_total',amount:'۱۰۰۰',page:'8',sourceRow:'کل سود نقدی مصوب'},
  {metric:'dividend_eligible_shares',amount:'۱۰۰۰۰۰۰۰۰',page:'9',sourceRow:'سهام مشمول دریافت سود'}
 ];
 const missing=rows.auditPacket({...x,dividendEvidence:{status:'APPROVED_BY_AGM'}});
 assert.equal(missing.status,'INSUFFICIENT_EVIDENCE');
 const good=rows.auditPacket({...x,dividendEvidence:{status:'APPROVED_BY_AGM',recordDate:'۱۴۰۵/۰۸/۱۰',
  approvalSourceRow:'مصوبه مجمع عمومی عادی',approvalSourcePage:'10',
  recordDateSourceRow:'تاریخ ثبت جهت دریافت سود',recordDateSourcePage:'11'}});
 assert.equal(good.status,'LOCAL_ROW_REFERENCES_UNVERIFIED');
 assert.equal(good.packet.dividendEvidence.status,'APPROVED_BY_AGM');
 assert.equal(good.packet.dividendEvidence.recordDate,'1405/08/10');
 assert.equal(good.packet.dividendEvidence.approvalSourcePage,10);
 assert.equal(good.packet.financialEvidence,'INSUFFICIENT_EVIDENCE');
});

test('financial period start is validated and preserved in export and both browser handlers',()=>{
 const input={...sample(),periodStart:'۱۴۰۵/۰۱/۰۱'};
 assert.equal(rows.auditPacket(input).packet.document.periodStart,'1405/01/01');
 assert.equal(rows.auditPacket({...input,periodStart:'۱۴۰۵/۰۷/۰۱'}).packet,null);
 const source=fs.readFileSync('codal-source-rows-v139.js','utf8');
 assert.match(source,/const result=review\(\{fingerprint,periodStart:controls.start.value,periodEnd:controls.end.value/);
 assert.match(source,/const result=auditPacket\(\{fingerprint,periodStart:controls.start.value,periodEnd:controls.end.value/);
});


test('limited review and assurance conclusion are stored separately and remain unverified',()=>{
 const x=sample();x.auditStatus='LIMITED_REVIEW';x.assuranceConclusion='QUALIFIED';
 const r=rows.review(x);assert.equal(r.status,'LOCAL_ROW_REFERENCES_UNVERIFIED');assert.equal(r.evidence.auditStatus,'LIMITED_REVIEW');
 assert.equal(r.evidence.assuranceConclusion,'QUALIFIED');assert.equal(r.tradingSignalsEnabled,false);
 const packet=rows.auditPacket(x).packet;assert.equal(packet.document.auditStatus,'LIMITED_REVIEW');
 assert.equal(packet.document.assuranceConclusion,'QUALIFIED');assert.equal(packet.financialEvidence,'INSUFFICIENT_EVIDENCE');
});
test('unknown assurance conclusion values are rejected',()=>{const x=sample();x.assuranceConclusion='FULL_AUDIT';assert.ok(rows.review(x).errors.includes('INVALID_ASSURANCE_CONCLUSION'));});

 
test('manual XLSX row intake enforces Excel worksheet row and column limits',()=>{
 const make=(label,value)=>{
  const x=sample();
  x.rows[0].page='';
  x.rows[0].sourceSheetIndex='1';
  x.rows[0].sourceSheetName='Sheet 1';
  x.rows[0].sourceLabelCell=label;
  x.rows[0].sourceValueCell=value;
  return x;
 };
 assert.equal(rows.review(make('XFC1048576','XFD1048576')).status,'LOCAL_ROW_REFERENCES_UNVERIFIED');
 for(const [label,value] of [
  ['XFE17','XFD17'],
  ['A1048577','B1048577'],
  ['ZZZ17','ZZY17']
 ]){
  const result=rows.review(make(label,value));
  assert.equal(result.status,'INSUFFICIENT_EVIDENCE');
  assert.ok(result.errors.includes('INVALID_OR_DUPLICATE_ROW'));
 }
 const invalidExport=rows.auditPacket(make('XFE17','XFD17'));
 assert.equal(invalidExport.status,'INSUFFICIENT_EVIDENCE');
 assert.equal(invalidExport.packet,null);
});

test('XLSX row references use exact worksheet and label/value cells instead of a fake PDF page',()=>{
 const x=sample();x.rows[0].page='';
 x.rows[0].sourceSheetIndex='۲';x.rows[0].sourceSheetName='صورت مالی تلفیقی';
 x.rows[0].sourceLabelCell='A17';x.rows[0].sourceValueCell='D17';
 const r=rows.review(x);
 assert.equal(r.status,'LOCAL_ROW_REFERENCES_UNVERIFIED');
 assert.equal(r.evidence.fields[0].sourcePage,undefined);
 assert.equal(r.evidence.fields[0].sourceSheetIndex,2);
 assert.equal(r.evidence.fields[0].sourceSheetName,'صورت مالی تلفیقی');
 assert.equal(r.evidence.fields[0].sourceLabelCell,'A17');
 assert.equal(r.evidence.fields[0].sourceValueCell,'D17');
 const packet=rows.auditPacket(x).packet;
 assert.equal(packet.fields[0].sourceSheetIndex,2);
 assert.equal(packet.fields[0].sourceLabelCell,'A17');
 assert.equal(packet.fields[0].sourceValueCell,'D17');
 assert.equal(packet.financialEvidence,'INSUFFICIENT_EVIDENCE');
 assert.equal(packet.tradingSignalsEnabled,false);
});

test('incomplete or conflicting XLSX worksheet locations fail closed',()=>{
 for(const patch of [
  {sourceSheetIndex:'1'},
  {sourceSheetIndex:'1.0',sourceSheetName:'Sheet 1',sourceLabelCell:'A1',sourceValueCell:'B1'},
  {sourceSheetIndex:'1e0',sourceSheetName:'Sheet 1',sourceLabelCell:'A1',sourceValueCell:'B1'},
  {sourceSheetIndex:'1',sourceSheetName:'Sheet 1',sourceLabelCell:'A1'},
  {sourceSheetIndex:'1',sourceSheetName:'Sheet 1',sourceLabelCell:'A1',sourceValueCell:'A1'},
  {sourceSheetIndex:'1',sourceSheetName:'Sheet 1',sourceLabelCell:'A1',sourceValueCell:'B2'},
  {sourceSheetIndex:'21',sourceSheetName:'Sheet 1',sourceLabelCell:'A1',sourceValueCell:'B1'},
  {sourceSheetIndex:'1',sourceSheetName:'Sheet'+String.fromCharCode(1),sourceLabelCell:'A1',sourceValueCell:'B1'},
  {page:'4',sourceSheetIndex:'1',sourceSheetName:'Sheet 1',sourceLabelCell:'A1',sourceValueCell:'B1'},
  {page:'1e0'}
 ]){
  const x=sample();x.rows[0].page='';x.rows[0]={...x.rows[0],...patch};
  assert.equal(rows.review(x).status,'INSUFFICIENT_EVIDENCE');
 }
});

test('local row intake supports the five liquidity statement lines consumed by the fundamental evidence engine',()=>{
 const x=sample();
 x.rows=[
  {metric:'current_assets',amount:'۸۰۰۰',measurementDate:'۱۴۰۵/۰۶/۳۱',page:'۳',sourceRow:'دارایی‌های جاری'},
  {metric:'current_liabilities',amount:'۵۰۰۰',measurementDate:'۱۴۰۵/۰۶/۳۱',page:'۳',sourceRow:'بدهی‌های جاری'},
  {metric:'inventories',amount:'۱۲۰۰',measurementDate:'۱۴۰۵/۰۶/۳۱',page:'۳',sourceRow:'موجودی مواد و کالا'},
  {metric:'prepaid_expenses',amount:'۳۰۰',measurementDate:'۱۴۰۵/۰۶/۳۱',page:'۳',sourceRow:'پیش‌پرداخت‌ها'},
  {metric:'cash_and_cash_equivalents',amount:'۹۰۰',measurementDate:'۱۴۰۵/۰۶/۳۱',page:'۳',sourceRow:'وجه نقد و معادل وجه نقد'}
 ];
 const reviewed=rows.review(x);
 assert.equal(reviewed.status,'LOCAL_ROW_REFERENCES_UNVERIFIED');
 assert.deepEqual(reviewed.evidence.fields.map(row=>row.metric),[
  'current_assets','current_liabilities','inventories','prepaid_expenses','cash_and_cash_equivalents'
 ]);
 assert.ok(reviewed.evidence.fields.every(row=>row.unit==='MILLION_IRR'&&row.sourcePage===3));
 const packet=rows.auditPacket(x).packet;
 assert.deepEqual(packet.fields.map(row=>row.metric),[
  'current_assets','current_liabilities','inventories','prepaid_expenses','cash_and_cash_equivalents'
 ]);
 assert.equal(packet.financialEvidence,'INSUFFICIENT_EVIDENCE');
 assert.equal(packet.document.originVerified,false);
 assert.equal(packet.tradingSignalsEnabled,false);
 assert.doesNotMatch(JSON.stringify(packet),/currentRatio|quickRatio|cashRatio|entryEligible/);
});
test('PWA CODAL row selector exposes liquidity, opening balances, equity and PPE capex inputs',()=>{
 const html=fs.readFileSync('index.html','utf8'),js=fs.readFileSync('codal-source-rows-v139.js','utf8');
 assert.ok(js.includes('const detail=rowDetail(r);'));
 for(const metric of ['current_assets','current_liabilities','inventories','beginning_inventories','prepaid_expenses','cash_and_cash_equivalents','beginning_total_assets','beginning_inventories','beginning_equity','beginning_equity_attributable_to_parent','capital_expenditures_ppe','gross_profit','investing_cash_flow','financing_cash_flow','net_change_in_cash','exchange_rate_effect_on_cash','cost_of_revenue','trade_receivables','beginning_trade_receivables','trade_payables','beginning_trade_payables','finance_costs','profit_before_tax','income_tax_expense'])
  assert.ok(html.includes('<option value="'+metric+'">'),metric);
 assert.ok(html.includes('id="codalRowsMeasurementDateV139"'));
 assert.ok(html.includes('id="codalRowsTaxSignConventionV139"'));
 assert.ok(html.includes('codal-source-rows-v139.js?v=139.24'));
});


test('local row intake preserves opening-assets date and raw signed PPE capex without asserting origin',()=>{
 const x={...sample(),periodStart:'۱۴۰۵/۰۱/۰۱',rows:[
  {metric:'beginning_total_assets',amount:'۱۰۰۰۰',measurementDate:'۱۴۰۵/۰۱/۰۱',page:'۳',sourceRow:'جمع دارایی‌ها ابتدای دوره'},
  {metric:'capital_expenditures_ppe',amount:'-۲۵۰۰',page:'۸',sourceRow:'خرید دارایی‌های ثابت مشهود'}
 ]};
 const reviewed=rows.review(x);
 assert.equal(reviewed.status,'LOCAL_ROW_REFERENCES_UNVERIFIED');
 const opening=reviewed.evidence.fields.find(row=>row.metric==='beginning_total_assets');
 const capex=reviewed.evidence.fields.find(row=>row.metric==='capital_expenditures_ppe');
 assert.equal(opening.amount,10000);assert.equal(opening.measurementDate,'1405/01/01');
 assert.equal(capex.amount,2500);assert.equal(capex.reportedAmount,-2500);assert.equal(capex.signConvention,'OUTFLOW_POSITIVE');
 const packet=rows.auditPacket(x).packet;
 assert.equal(packet.fields.find(row=>row.metric==='beginning_total_assets').measurementDate,'1405/01/01');
 assert.equal(packet.fields.find(row=>row.metric==='capital_expenditures_ppe').reportedAmount,-2500);
 assert.equal(packet.financialEvidence,'INSUFFICIENT_EVIDENCE');assert.equal(packet.tradingSignalsEnabled,false);
});

test('opening assets require a positive amount and exact period-start measurement date',()=>{
 for(const patch of [
  {periodStart:undefined,measurementDate:'1405/01/01'},
  {periodStart:'1405/01/01',measurementDate:'1405/01/02'},
  {periodStart:'1405/01/01',measurementDate:''},
  {periodStart:'1405/01/01',measurementDate:'1405/13/01'},
  {periodStart:'1405/01/01',measurementDate:'1405/01/01',amount:'0'}
 ]){
  const x={...sample(),periodStart:patch.periodStart,rows:[{metric:'beginning_total_assets',amount:patch.amount||'10000',
   measurementDate:patch.measurementDate,page:'3',sourceRow:'جمع دارایی‌ها ابتدای دوره'}]};
  assert.equal(rows.review(x).status,'INSUFFICIENT_EVIDENCE');
 }
});

test('local CODAL row intake accepts all 40 supported metrics within the expanded 40-row contract',()=>{
 const x=sample();x.periodStart='۱۴۰۵/۰۱/۰۱';
 const metrics=[
  'revenue','gross_profit','operating_profit','net_income','net_income_attributable_to_parent',
  'total_assets','total_liabilities','current_assets','current_liabilities','current_borrowings','non_current_borrowings','current_lease_liabilities','non_current_lease_liabilities','inventories','prepaid_expenses',
  'cash_and_cash_equivalents','beginning_total_assets','beginning_inventories','beginning_equity','beginning_equity_attributable_to_parent','capital_expenditures_ppe','equity',
  'equity_attributable_to_parent','operating_cash_flow','investing_cash_flow','financing_cash_flow','net_change_in_cash','exchange_rate_effect_on_cash','cost_of_revenue','trade_receivables','beginning_trade_receivables','trade_payables','beginning_trade_payables','finance_costs','profit_before_tax','income_tax_expense',
  'shares_outstanding','weighted_average_shares','cash_dividend_approved_total','dividend_eligible_shares'
 ];
 x.rows=metrics.map(metric=>({metric,amount:metric==='income_tax_expense'?'-150':['capital_expenditures_ppe','cost_of_revenue','finance_costs'].includes(metric)?'-5':metric==='net_change_in_cash'?'-2':
  metric==='beginning_trade_receivables'?'100':metric==='trade_receivables'?'150':metric==='beginning_trade_payables'?'80':metric==='trade_payables'?'120':
  ['shares_outstanding','weighted_average_shares','dividend_eligible_shares'].includes(metric)?'100':'10',
  page:'۳',sourceRow:'ردیف '+metric,taxSignConvention:metric==='income_tax_expense'?'EXPENSE_NEGATIVE_BENEFIT_POSITIVE':'',
  ...(['beginning_total_assets','beginning_equity','beginning_equity_attributable_to_parent','beginning_trade_receivables','beginning_trade_payables','beginning_inventories'].includes(metric)?{measurementDate:'۱۴۰۵/۰۱/۰۱'}:{}),
  ...(['total_assets','total_liabilities','current_assets','current_liabilities','current_borrowings','non_current_borrowings','current_lease_liabilities','non_current_lease_liabilities','inventories','prepaid_expenses','cash_and_cash_equivalents','equity','equity_attributable_to_parent','trade_receivables','trade_payables'].includes(metric)?{measurementDate:'۱۴۰۵/۰۶/۳۱'}:{})}));
 const reviewed=rows.review(x);
 assert.equal(reviewed.status,'LOCAL_ROW_REFERENCES_UNVERIFIED');
 assert.equal(reviewed.evidence.fields.length,40);
 assert.equal(reviewed.evidence.fields.find(row=>row.metric==='capital_expenditures_ppe').amount,5);
 assert.equal(reviewed.evidence.fields.find(row=>row.metric==='gross_profit').amount,10);
 assert.equal(reviewed.evidence.fields.find(row=>row.metric==='investing_cash_flow').amount,10);
 assert.equal(reviewed.evidence.fields.find(row=>row.metric==='financing_cash_flow').amount,10);
 assert.equal(reviewed.evidence.fields.find(row=>row.metric==='net_change_in_cash').amount,-2);
 assert.equal(reviewed.evidence.fields.find(row=>row.metric==='exchange_rate_effect_on_cash').amount,10);
 assert.equal(reviewed.evidence.fields.find(row=>row.metric==='cost_of_revenue').amount,5);
 assert.equal(reviewed.evidence.fields.find(row=>row.metric==='cost_of_revenue').signConvention,'EXPENSE_POSITIVE');
 assert.equal(reviewed.evidence.fields.find(row=>row.metric==='beginning_trade_receivables').measurementDate,'1405/01/01');
 assert.equal(reviewed.evidence.fields.find(row=>row.metric==='trade_receivables').measurementDate,'1405/06/31');
 assert.equal(reviewed.evidence.fields.find(row=>row.metric==='finance_costs').amount,5);
 assert.equal(reviewed.evidence.fields.find(row=>row.metric==='finance_costs').signConvention,'EXPENSE_POSITIVE');
 assert.equal(reviewed.evidence.fields.find(row=>row.metric==='profit_before_tax').amount,10);
 assert.equal(reviewed.evidence.fields.find(row=>row.metric==='income_tax_expense').amount,150);
 assert.equal(reviewed.evidence.fields.find(row=>row.metric==='income_tax_expense').reportedAmount,-150);
 assert.equal(reviewed.evidence.fields.find(row=>row.metric==='income_tax_expense').signConvention,'EXPENSE_POSITIVE_BENEFIT_NEGATIVE');
 assert.equal(reviewed.evidence.fields.find(row=>row.metric==='income_tax_expense').reportedSignConvention,'EXPENSE_NEGATIVE_BENEFIT_POSITIVE');
 const packet=rows.auditPacket(x).packet;
 assert.equal(packet.fields.length,40);
 assert.equal(packet.financialEvidence,'INSUFFICIENT_EVIDENCE');
 assert.equal(packet.tradingSignalsEnabled,false);
});

test('all closing balance-sheet rows require exact period-end dates in manual PDF/XLSX intake',()=>{
 const metrics=['total_assets','total_liabilities','current_assets','current_liabilities','current_borrowings','non_current_borrowings','current_lease_liabilities','non_current_lease_liabilities','inventories','prepaid_expenses','cash_and_cash_equivalents','equity','equity_attributable_to_parent','trade_receivables','trade_payables'];
 for(const metric of metrics){
  const good={...sample(),rows:[{metric,amount:'100',measurementDate:'۱۴۰۵/۰۶/۳۱',page:'۳',sourceRow:'ردیف '+metric}]};
  const reviewed=rows.review(good);
  assert.equal(reviewed.status,'LOCAL_ROW_REFERENCES_UNVERIFIED',metric);
  assert.equal(reviewed.evidence.fields[0].measurementDate,'1405/06/31',metric);
  assert.equal(rows.auditPacket(good).packet.fields[0].measurementDate,'1405/06/31',metric);
  for(const measurementDate of ['', '۱۴۰۵/۰۶/۳۰']){
   const bad={...good,rows:[{...good.rows[0],measurementDate}]};
   assert.equal(rows.review(bad).status,'INSUFFICIENT_EVIDENCE',metric+' '+measurementDate);
  }
 }
});
test('debt and lease intake requires nonnegative balances dated exactly at period end',()=>{
 const x={...sample(),periodStart:'۱۴۰۵/۰۱/۰۱',rows:[
  {metric:'current_borrowings',amount:'۲۰۰',measurementDate:'۱۴۰۵/۰۶/۳۱',page:'۳',sourceRow:'تسهیلات جاری'},
  {metric:'non_current_borrowings',amount:'۳۰۰',measurementDate:'۱۴۰۵/۰۶/۳۱',page:'۳',sourceRow:'تسهیلات غیرجاری'},
  {metric:'current_lease_liabilities',amount:'۵۰',measurementDate:'۱۴۰۵/۰۶/۳۱',page:'۳',sourceRow:'بدهی اجاره جاری'},
  {metric:'non_current_lease_liabilities',amount:'۱۰۰',measurementDate:'۱۴۰۵/۰۶/۳۱',page:'۳',sourceRow:'بدهی اجاره غیرجاری'}
 ]};
 const checked=rows.review(x);
 assert.equal(checked.status,'LOCAL_ROW_REFERENCES_UNVERIFIED');
 assert.equal(checked.evidence.fields.length,4);
 assert.ok(checked.evidence.fields.every(row=>row.measurementDate==='1405/06/31'));
 for(const bad of [
  {...x,rows:[{...x.rows[0],measurementDate:'۱۴۰۵/۰۶/۳۰'}]},
  {...x,rows:[{...x.rows[0],amount:'-۱'}]}
 ])assert.equal(rows.review(bad).status,'INSUFFICIENT_EVIDENCE');
});
test('opening equity intake preserves signed balances and requires exact period-start dates',()=>{
 const x={...sample(),periodStart:'۱۴۰۵/۰۱/۰۱',rows:[
  {metric:'beginning_equity',amount:'-۱۰۰',measurementDate:'۱۴۰۵/۰۱/۰۱',page:'۳',sourceRow:'حقوق صاحبان سهام ابتدای دوره'},
  {metric:'beginning_equity_attributable_to_parent',amount:'-۲۰۰',measurementDate:'۱۴۰۵/۰۱/۰۱',page:'۳',sourceRow:'حقوق مالکانه قابل انتساب ابتدای دوره'}
 ]};
 const checked=rows.review(x);
 assert.equal(checked.status,'LOCAL_ROW_REFERENCES_UNVERIFIED');
 assert.equal(checked.evidence.fields[0].amount,-100);
 assert.equal(checked.evidence.fields[1].amount,-200);
 assert.equal(checked.evidence.fields[0].measurementDate,'1405/01/01');
 for(const bad of [
  {...x,rows:[{...x.rows[0],measurementDate:'۱۴۰۵/۰۱/۰۲'}]},
  {...x,periodStart:undefined},
  {...x,rows:[{...x.rows[1],measurementDate:''}]}
 ])assert.equal(rows.review(bad).status,'INSUFFICIENT_EVIDENCE');
});


test('row-list details preserve raw and normalized signs plus all dated balance references',()=>{
 assert.equal(rows.rowDetail({metric:'capital_expenditures_ppe',amount:'-2500'}),
  ' | مبلغ خام -2500 | مبلغ نرمال‌شده 2500 | قرارداد علامت OUTFLOW_POSITIVE');
 assert.equal(rows.rowDetail({metric:'cost_of_revenue',amount:'-600'}),
  ' | مبلغ خام -600 | مبلغ نرمال‌شده 600 | قرارداد علامت EXPENSE_POSITIVE');
 assert.equal(rows.rowDetail({metric:'finance_costs',amount:'-30'}),
  ' | مبلغ خام -30 | مبلغ نرمال‌شده 30 | قرارداد علامت EXPENSE_POSITIVE');
 assert.equal(rows.rowDetail({metric:'income_tax_expense',amount:'-150',taxSignConvention:'EXPENSE_NEGATIVE_BENEFIT_POSITIVE'}),
  ' | مبلغ خام -150 | مبلغ نرمال‌شده 150 | قرارداد علامت EXPENSE_NEGATIVE_BENEFIT_POSITIVE');
 assert.equal(rows.rowDetail({metric:'income_tax_expense',amount:'100',taxSignConvention:'EXPENSE_NEGATIVE_BENEFIT_POSITIVE'}),
  ' | مبلغ خام 100 | مبلغ نرمال‌شده -100 | قرارداد علامت EXPENSE_NEGATIVE_BENEFIT_POSITIVE');
 for(const metric of ['beginning_total_assets','beginning_equity','beginning_equity_attributable_to_parent',
  'beginning_trade_receivables','beginning_trade_payables','beginning_inventories','total_assets','total_liabilities','current_assets','current_liabilities','current_borrowings','non_current_borrowings','current_lease_liabilities','non_current_lease_liabilities','inventories','prepaid_expenses','cash_and_cash_equivalents','equity','equity_attributable_to_parent','trade_receivables','trade_payables']){
  assert.equal(rows.rowDetail({metric,measurementDate:'1405/01/01'}),
   ' | تاریخ اندازه‌گیری 1405/01/01',metric);
 }
 assert.equal(rows.rowDetail({metric:'revenue',amount:'100'}),'');
});

test('row export retains unverified legal issuer metadata and rejects an inconsistent selection',()=>{
 const x=sample(),name='شرکت فولاد مبارکه اصفهان';
 Object.assign(x.fingerprint.filing,{symbol:'فولاد',issuerName:'شرکت فولاد مباركه اصفهان',expectedIssuerName:name});
 const result=rows.auditPacket(x);
 assert.equal(result.status,'LOCAL_ROW_REFERENCES_UNVERIFIED');
 assert.equal(result.packet.document.issuerName,name);
 assert.equal(result.packet.document.expectedIssuerName,name);
 assert.equal(result.packet.document.originVerified,false);
 x.fingerprint.filing.issuerName='صندوق پژوهش فولاد مبارکه اصفهان';
 assert.equal(rows.auditPacket(x).status,'INSUFFICIENT_EVIDENCE');
 delete x.fingerprint.filing.issuerName;
 assert.equal(rows.auditPacket(x).status,'INSUFFICIENT_EVIDENCE');
});
