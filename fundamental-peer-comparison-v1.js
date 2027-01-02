'use strict';
(function(root,factory){
 const evidence=typeof module==='object'&&module.exports?require('./fundamental-evidence.js'):root?.SahambanFundamentalEvidenceV150;
 const api=factory(evidence);
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(root)root.SahambanFundamentalPeerV1=api;
})(typeof globalThis!=='undefined'?globalThis:null,function(evidence){
 const SCHEMA='sahamban.fundamental.peer-group.v1';
 const RATIO_METRICS=[
  'operatingMarginPct','netMarginPct','roePct','roaPct','liabilitiesToAssetsPct',
  'liabilitiesToEquity','currentRatio','quickRatio','cashRatio',
  'operatingCashFlowToNetIncome','freeCashFlowMarginPct','accrualsToAverageAssetsPct'
 ];
 const VALUATION_METRICS=['pe','pb','ps'];
 const MINIMUM_ELIGIBLE_PEERS=5;
 function normalizeDate(value){
  if(!evidence||typeof evidence.toAsciiDigits!=='function'||typeof evidence.validPublicationDate!=='function')return null;
  const s=evidence.toAsciiDigits(value).trim();
  if(!evidence.validPublicationDate(s))return null;
  const m=s.match(/^(1[34]\d\d)[/\-](\d\d?)[/\-](\d\d?)/);
  return m?[m[1],m[2].padStart(2,'0'),m[3].padStart(2,'0')].join('/'):null;
 }
 function dateOrdinal(value){return typeof evidence?.marketOrdinal==='function'?evidence.marketOrdinal(value):null;}
 function dateLabel(value){return normalizeDate(value)||String(value??'').trim();}
 function safeHttps(raw){
  if(typeof raw!=='string'||raw.length>2048||!raw.trim())return null;
  try{
   const u=new URL(raw);
   if(u.protocol!=='https:'||u.username||u.password||u.port)return null;
   return u.href;
  }catch{return null;}
 }
 function median(values){
  const sorted=values.slice().sort((a,b)=>a-b),mid=Math.floor(sorted.length/2);
  return sorted.length%2?sorted[mid]:(sorted[mid-1]+sorted[mid])/2;
 }
 function valuationEvidence(record){
  const value=record.valuation||{};
  return {status:value.pointInTimeStatus==='WITHHELD'?'VALUATION_MULTIPLES_WITHHELD_POINT_IN_TIME':value.status??'NOT_PROVIDED',
   marketDate:value.marketDate??null,
   priceBasis:record.marketPriceBasis??null,
   shareBasisPriceBasis:record.valuationSharePriceBasis??null,
   shareBasisMatchesPrice:['RAW','ADJUSTED'].includes(record.marketPriceBasis)&&record.valuationSharePriceBasis===record.marketPriceBasis,
   marketPriceRialPerShare:Number.isFinite(value.marketPriceRialPerShare)?value.marketPriceRialPerShare:null,
   priceSource:typeof value.source==='string'?value.source:null,
   financialFlowCoverageDays:value.financialFlowCoverageDays??null,
   financialFlowPeriodStart:value.financialFlowPeriodStart??null,
   financialFlowPeriodEnd:value.financialFlowPeriodEnd??null,
   valuationSharesAsOfDate:value.valuationSharesAsOfDate??null,
   valuationSharesSource:value.valuationSharesSource??null,
   pointInTimeStatus:value.pointInTimeStatus??'NOT_EVALUATED',
   pointInTimeReason:value.pointInTimeReason??null,
   provenanceStatus:'USER_SUPPLIED_UNVERIFIED'};
 }
 function valuationMultiples(record,comparisonEligibility){
  const value=record.valuation||{};
  return {status:value.pointInTimeStatus==='WITHHELD'?'VALUATION_MULTIPLES_WITHHELD_POINT_IN_TIME':value.status??'NOT_PROVIDED',
   pointInTimeStatus:value.pointInTimeStatus??'NOT_EVALUATED',
   pointInTimeReason:value.pointInTimeReason??null,marketDate:value.marketDate??null,
   priceBasis:record.marketPriceBasis??null,
   shareBasisPriceBasis:record.valuationSharePriceBasis??null,
   shareBasisMatchesPrice:['RAW','ADJUSTED'].includes(record.marketPriceBasis)&&record.valuationSharePriceBasis===record.marketPriceBasis,
   pe:Number.isFinite(value.pe)?value.pe:null,
   pb:Number.isFinite(value.pb)?value.pb:null,
   ps:Number.isFinite(value.ps)?value.ps:null,
   peerComparisonEligible:{...comparisonEligibility},
   provenanceStatus:'USER_SUPPLIED_UNVERIFIED'};
 }
 function ratioSummary(record){
  return Object.fromEntries(RATIO_METRICS.map(name=>[
   name,Number.isFinite(record.ratios?.[name])?record.ratios[name]:null
  ]));
 }
 function invalid(errors){
  return {status:'INSUFFICIENT_EVIDENCE',schema:SCHEMA,errors:[...new Set(errors)],target:null,
   peers:[],metrics:{},industryClassificationStatus:'UNVERIFIED_USER_SUPPLIED',
   sourceStatus:'UNVERIFIED_USER_SUPPLIED',entryEligible:false,tradingSignalsEnabled:false,
   note:'Peer comparison is a descriptive arithmetic review only. User-supplied classification and CODAL metadata are not independently authenticated.'};
 }
 function insufficientPeerSample(errors=[],eligiblePeerCount=0,submittedPeerCount=null){
  return {status:'INSUFFICIENT_PEER_SAMPLE',schema:SCHEMA,
   errors:[...new Set(['FIVE_ELIGIBLE_PEERS_REQUIRED',...errors])],
   requiredPeerCount:MINIMUM_ELIGIBLE_PEERS,eligiblePeerCount,submittedPeerCount,
   target:null,peers:[],metrics:{},industryClassificationStatus:'UNVERIFIED_USER_SUPPLIED',
   sourceStatus:'UNVERIFIED_USER_SUPPLIED',entryEligible:false,tradingSignalsEnabled:false,
   note:'At least five eligible peer companies are required before peer medians can be calculated. Classification and CODAL evidence remain user-supplied and unauthenticated.'};
 }
 function comparePeerGroup(input){
  const errors=[];
  if(!input||typeof input!=='object'||Array.isArray(input)||input.schema!==SCHEMA)
   return invalid(['INVALID_OR_UNSUPPORTED_PEER_GROUP_SCHEMA']);
  const target=input.target,peers=input.peers,industry=input.industry;
  if(!target||typeof target!=='object'||Array.isArray(target)||!Array.isArray(peers)||peers.length>20)
   return invalid(['TARGET_AND_ONE_TO_TWENTY_PEERS_REQUIRED']);
  if(peers.length<MINIMUM_ELIGIBLE_PEERS)
   return insufficientPeerSample([],0,peers.length);
  if(!industry||typeof industry!=='object'||typeof industry.scheme!=='string'||!industry.scheme.trim()||industry.scheme.length>80||
   typeof industry.code!=='string'||!industry.code.trim()||industry.code.length>120||!safeHttps(industry.source)||
   dateOrdinal(industry.asOfDate)===null)
   return invalid(['INDUSTRY_CLASSIFICATION_SOURCE_AND_DATE_REQUIRED']);
  const industryAsOfOrdinal=dateOrdinal(industry.asOfDate);
  const comparisonAsOfOrdinal=dateOrdinal(input.asOfDate);
  if(comparisonAsOfOrdinal===null)return invalid(['PEER_COMPARISON_AS_OF_DATE_REQUIRED']);
  if(industryAsOfOrdinal>comparisonAsOfOrdinal)return invalid(['INDUSTRY_CLASSIFICATION_AFTER_COMPARISON_DATE']);
  const all=[target,...peers],seen=new Set(),records=[];
  let periodStart=null,periodEnd=null,statementBasis=null,unit=null,auditStatus=null,assuranceConclusion=null;
  for(let index=0;index<all.length;index++){
   const company=all[index];
   if(!company||typeof company!=='object'||Array.isArray(company)){
    errors.push('INVALID_COMPANY_RECORD_'+index);continue;
   }
   const symbol=evidence?.normalizeSymbol?.(company.symbol);
   const financialData=company.financialData;
   if(!symbol||seen.has(symbol)){errors.push(seen.has(symbol)?'DUPLICATE_COMPANY_SYMBOL':'INVALID_COMPANY_SYMBOL');continue;}
   seen.add(symbol);
   const companyIndustry=company.industryClassification;
   if(!companyIndustry||typeof companyIndustry!=='object'||Array.isArray(companyIndustry)||
    typeof companyIndustry.scheme!=='string'||typeof companyIndustry.code!=='string'||
    !companyIndustry.scheme.trim()||!companyIndustry.code.trim()||!safeHttps(companyIndustry.source)||
    dateOrdinal(companyIndustry.asOfDate)===null){
    errors.push('INDUSTRY_CLASSIFICATION_EVIDENCE_INCOMPLETE_'+symbol);continue;
   }
   if(companyIndustry.scheme.trim()!==industry.scheme.trim()||companyIndustry.code.trim()!==industry.code.trim()){
    errors.push('INDUSTRY_CLASSIFICATION_MISMATCH_'+symbol);continue;
   }
   if(dateOrdinal(companyIndustry.asOfDate)!==industryAsOfOrdinal){
    errors.push('INDUSTRY_CLASSIFICATION_ASOF_MISMATCH_'+symbol);continue;
   }
   if(!financialData||typeof financialData!=='object'||Array.isArray(financialData)||
    evidence.normalizeSymbol(financialData.symbol)!==symbol){
    errors.push('FINANCIAL_DOCUMENT_SYMBOL_MISMATCH_'+symbol);continue;
   }
   const checked=evidence.checkFinancialEvidence(financialData,symbol);
   if(checked.status!=='READY_FOR_REVIEW'){
    errors.push({index,symbol,code:'FINANCIAL_EVIDENCE_REJECTED',reasons:checked.errors});continue;
   }
   const publicationOrdinal=dateOrdinal(financialData.publication_date);
   if(publicationOrdinal===null||publicationOrdinal>comparisonAsOfOrdinal){
    errors.push('FINANCIAL_DOCUMENT_PUBLISHED_AFTER_AS_OF_DATE_'+symbol);continue;
   }
   const start=normalizeDate(financialData.period_start),end=normalizeDate(financialData.period_end);
   if(!start||!end||start>end){errors.push('INVALID_OR_MISSING_FINANCIAL_PERIOD_'+symbol);continue;}
   const currentBasis=financialData.statement_basis,currentUnit=financialData.unit,
    currentAudit=financialData.audit_status,currentAssurance=financialData.assurance_conclusion??'UNKNOWN';
   if(periodStart===null){
    periodStart=start;periodEnd=end;statementBasis=currentBasis;unit=currentUnit;
    auditStatus=currentAudit;assuranceConclusion=currentAssurance;
   }else{
    if(start!==periodStart||end!==periodEnd)errors.push('PEER_FINANCIAL_PERIOD_MISMATCH_'+symbol);
    if(currentBasis!==statementBasis)errors.push('PEER_STATEMENT_BASIS_MISMATCH_'+symbol);
    if(currentUnit!==unit)errors.push('PEER_CURRENCY_UNIT_MISMATCH_'+symbol);
    if(currentAudit!==auditStatus||currentAssurance!==assuranceConclusion)errors.push('PEER_AUDIT_ASSURANCE_BASIS_MISMATCH_'+symbol);
   }
   const ratioResult=evidence.calculateFinancialRatios(financialData,symbol,{
    marketPriceEvidence:company.marketPriceEvidence,
    asOfDate:input.asOfDate,
    adjustedShareBasis:company.adjustedShareBasis,
    valuationShareBasis:company.valuationShareBasis
   });
   if(ratioResult.status!=='FINANCIAL_RATIOS_READY_FOR_REVIEW'){
    errors.push('FINANCIAL_RATIOS_UNAVAILABLE_'+symbol);continue;
   }
   const quotePriceBasis=company.marketPriceEvidence?.priceBasis??null;
   const sharePriceBasis=company.valuationShareBasis?.priceBasis??null;
   const shareBasisMatchesPrice=['RAW','ADJUSTED'].includes(quotePriceBasis)&&sharePriceBasis===quotePriceBasis;
   const valuation={...(ratioResult.valuation||{status:'NOT_PROVIDED'})};
   const companyFlags=[...(ratioResult.flags||[])];
   const quoteDateOrdinal=dateOrdinal(company.marketPriceEvidence?.marketDate);
   const reportKnownBeforeQuote=quoteDateOrdinal!==null&&publicationOrdinal<quoteDateOrdinal;
   const industryKnownBeforeQuote=quoteDateOrdinal!==null&&industryAsOfOrdinal<quoteDateOrdinal;
   if(valuation.status==='VALUATION_MULTIPLES_READY_FOR_REVIEW'&&(!reportKnownBeforeQuote||!industryKnownBeforeQuote)){
    valuation.pe=null;valuation.pb=null;valuation.ps=null;
    valuation.pointInTimeStatus='WITHHELD';
    valuation.pointInTimeReason=!reportKnownBeforeQuote?
     'FINANCIAL_REPORT_PUBLICATION_MUST_PRE_DATE_MARKET_DATE':
     'INDUSTRY_CLASSIFICATION_MUST_PRE_DATE_MARKET_DATE';
    companyFlags.push(valuation.pointInTimeReason);
   }else if(valuation.status==='VALUATION_MULTIPLES_READY_FOR_REVIEW'){
    valuation.pointInTimeStatus='READY_FOR_REVIEW';valuation.pointInTimeReason=null;
   }
   if(valuation.status==='VALUATION_MULTIPLES_READY_FOR_REVIEW'&&!shareBasisMatchesPrice){
    valuation.pb=null;valuation.ps=null;
    if(!companyFlags.includes('PB_PS_REQUIRE_MATCHING_PRICE_AND_SHARE_BASES'))
     companyFlags.push('PB_PS_REQUIRE_MATCHING_PRICE_AND_SHARE_BASES');
   }
   records.push({
    symbol,periodStart:start,periodEnd:end,publicationOrdinal,
    valuationMarketDate:valuation.status==='VALUATION_MULTIPLES_READY_FOR_REVIEW'?valuation.marketDate:null,
    statementBasis:currentBasis,unit:currentUnit,
    auditStatus:currentAudit,assuranceConclusion:currentAssurance,
    marketPriceBasis:quotePriceBasis,valuationSharePriceBasis:sharePriceBasis,
    industryClassification:{scheme:companyIndustry.scheme.trim(),code:companyIndustry.code.trim(),
     source:safeHttps(companyIndustry.source),asOfDate:dateLabel(companyIndustry.asOfDate)},
    ratios:ratioResult.ratios||{},valuation,
    epsEvidence:evidence.calculateEPS(financialData,symbol,company.adjustedShareBasis),
    financialSources:ratioResult.sources||[],flags:companyFlags,
    report:{tracingNo:String(financialData.tracing_no),letterSerial:financialData.letter_serial??null,
     reportUrl:financialData.report_url,publicationDate:dateLabel(financialData.publication_date),
     documentSha256:financialData.document_sha256}
   });
  }
  if(errors.length){
   const expectedTargetSymbol=evidence?.normalizeSymbol?.(target.symbol);
   const eligiblePeerCount=records[0]?.symbol===expectedTargetSymbol?records.length-1:0;
   if(eligiblePeerCount<MINIMUM_ELIGIBLE_PEERS&&peers.length>=MINIMUM_ELIGIBLE_PEERS)
    return insufficientPeerSample(errors,eligiblePeerCount,peers.length);
   return invalid(errors);
  }
  const targetRecord=records[0],peerRecords=records.slice(1);
  const valuationDates=records.map(x=>x.valuationMarketDate??null);
  const valuationDate=valuationDates[0];
  const valuationOrdinals=valuationDates.map(dateOrdinal);
  const valuationBases=records.map(x=>x.marketPriceBasis);
  const sameMarketDate=valuationOrdinals[0]!==null&&valuationOrdinals.every(x=>x===valuationOrdinals[0]);
  const samePriceBasis=['RAW','ADJUSTED'].includes(valuationBases[0])&&valuationBases.every(x=>x===valuationBases[0]);
  const industryKnownByMarketDate=sameMarketDate&&industryAsOfOrdinal<valuationOrdinals[0];
  const financialReportsKnownByMarketDate=sameMarketDate&&records.every(x=>x.publicationOrdinal<valuationOrdinals[0]);
  const valuationComparable=sameMarketDate&&samePriceBasis&&industryKnownByMarketDate&&financialReportsKnownByMarketDate;
  const valuationComparisonEligibility=Object.fromEntries(VALUATION_METRICS.map(name=>[
   name,valuationComparable&&Number.isFinite(targetRecord.valuation?.[name])&&targetRecord.valuation[name]>0&&
    peerRecords.every(x=>Number.isFinite(x.valuation?.[name])&&x.valuation[name]>0)
  ]));
  const metrics={};
  for(const name of RATIO_METRICS){
   const values=peerRecords.filter(x=>Number.isFinite(x.ratios[name])).map(x=>x.ratios[name]);
   const targetValue=Number.isFinite(targetRecord.ratios[name])?targetRecord.ratios[name]:null;
   if(values.length<MINIMUM_ELIGIBLE_PEERS){
    metrics[name]={status:'INSUFFICIENT_PEER_COVERAGE',targetValue,peerMedian:null,peerCount:values.length,
     differenceFromMedian:null,differenceFromMedianPct:null,unit:name.endsWith('Pct')?'PERCENT':'MULTIPLE',
     reason:'FIVE_ELIGIBLE_PEER_METRICS_REQUIRED'};
    continue;
   }
   const peerMedian=median(values),difference=targetValue===null?null:targetValue-peerMedian;
   metrics[name]={status:targetValue===null?'TARGET_METRIC_UNAVAILABLE':'READY_FOR_REVIEW',
    targetValue,peerMedian,peerCount:values.length,differenceFromMedian:difference,
    differenceFromMedianPct:difference!==null&&peerMedian>0?difference/peerMedian*100:null,
    unit:name.endsWith('Pct')?'PERCENT':'MULTIPLE'};
  }
  for(const name of VALUATION_METRICS){
   const values=valuationComparable?peerRecords.filter(x=>Number.isFinite(x.valuation?.[name])&&x.valuation[name]>0).map(x=>x.valuation[name]):[];
   const targetValue=valuationComparable&&Number.isFinite(targetRecord.valuation?.[name])&&targetRecord.valuation[name]>0?
    targetRecord.valuation[name]:null;
   const completeMultipleCoverage=targetValue!==null&&values.length===peerRecords.length;
   if(!valuationComparable||!completeMultipleCoverage){
    metrics[name]={status:'VALUATION_COMPARISON_WITHHELD',targetValue,peerMedian:null,peerCount:values.length,
     differenceFromMedian:null,differenceFromMedianPct:null,unit:'MULTIPLE',
     reason:!sameMarketDate?'ALL_COMPANIES_REQUIRE_MULTIPLES_ON_THE_SAME_MARKET_DATE':
       !samePriceBasis?'ALL_COMPANIES_REQUIRE_THE_SAME_EXPLICIT_RAW_OR_ADJUSTED_PRICE_BASIS':
       !industryKnownByMarketDate?'INDUSTRY_CLASSIFICATION_MUST_PRE_DATE_THE_MARKET_DATE':
       !financialReportsKnownByMarketDate?'FINANCIAL_REPORT_PUBLICATION_MUST_PRE_DATE_MARKET_DATE':
       !completeMultipleCoverage?'TARGET_AND_EVERY_PEER_REQUIRE_A_POSITIVE_'+name.toUpperCase()+'_MULTIPLE':'AT_LEAST_FIVE_PEER_MULTIPLES_REQUIRED'};
    continue;
   }
   const peerMedian=median(values),difference=targetValue===null?null:targetValue-peerMedian;
   metrics[name]={status:targetValue===null?'TARGET_VALUATION_MULTIPLE_UNAVAILABLE':'READY_FOR_REVIEW',
    targetValue,peerMedian,peerCount:values.length,differenceFromMedian:difference,
    differenceFromMedianPct:difference!==null&&peerMedian>0?difference/peerMedian*100:null,
    unit:'MULTIPLE',marketDate:valuationDate};
  }
  return {
   status:'PEER_COMPARISON_READY_FOR_REVIEW',schema:SCHEMA,
   target:{symbol:targetRecord.symbol,periodStart,periodEnd,statementBasis,unit,
    auditStatus,assuranceConclusion,report:targetRecord.report,ratios:ratioSummary(targetRecord),
    industryClassification:targetRecord.industryClassification,financialSources:targetRecord.financialSources,
    epsEvidence:targetRecord.epsEvidence,valuationEvidence:valuationEvidence(targetRecord),
    valuationMultiples:valuationMultiples(targetRecord,valuationComparisonEligibility),flags:targetRecord.flags},
   peers:peerRecords.map(x=>({symbol:x.symbol,report:x.report,ratios:ratioSummary(x),
    industryClassification:x.industryClassification,financialSources:x.financialSources,epsEvidence:x.epsEvidence,
    valuationEvidence:valuationEvidence(x),valuationMultiples:valuationMultiples(x,valuationComparisonEligibility),flags:x.flags})),
   industry:{scheme:industry.scheme.trim(),code:industry.code.trim(),source:safeHttps(industry.source),asOfDate:dateLabel(industry.asOfDate)},
   industryClassificationStatus:'USER_SUPPLIED_UNVERIFIED',
   sourceStatus:'USER_SUPPLIED_UNVERIFIED',financialSourceStatus:'USER_SUPPLIED_UNVERIFIED',
   marketDate:valuationComparable?valuationDate:null,
   metrics,
   methodology:{minimumPeers:5,period:'Exact matching start/end dates',statementBasis:'Exact match required',
    currency:'Exact reported unit required; no implicit currency conversion',
    audit:'Audit status and assurance conclusion must match across target and peers',
    aggregation:'Unweighted median of available peer ratios; missing metrics are never imputed as zero',
    ratioBasis:'ROE uses period net income attributable to parent divided by average dated opening and closing parent-attributable equity (or reported equity for standalone statements); ROA uses period net income divided by average dated opening and closing total assets. Opening-balance measurement dates must equal period_start. Period returns are not annualized.',
    valuation:'P/E, P/B and P/S are withheld per issuer unless the financial report publication date and industry classification date both strictly pre-date that issuer market quote date. Date-only publication evidence on the same day is insufficient to establish intraday ordering. P/B and P/S additionally require a dated share-count basis whose explicit priceBasis matches the quote priceBasis. Peer medians are shown only when every company has a positive review-ready multiple on the same market date and explicit RAW/ADJUSTED price basis. No intrinsic value or fair-value target is calculated',
    industry:'Each issuer must supply a dated industry membership record matching the group scheme/code and classification date; membership remains user-supplied and unverified',
    provenance:'Per-issuer CODAL line-item references and market/share-basis valuation metadata are returned for human audit; they are not independently authenticated',
    limitations:'Industry classification, CODAL origin and financial figures remain user-supplied and independently unverified. No sector adjustment, outlier winsorization, scoring or recommendation is applied.'},
   entryEligible:false,tradingSignalsEnabled:false,
   note:'Descriptive peer comparison for human review only. A higher or lower multiple is not inherently favorable; no investment recommendation or trading signal is produced.'
  };
 }
 return Object.freeze({SCHEMA,comparePeerGroup});
});
