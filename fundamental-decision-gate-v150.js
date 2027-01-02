'use strict';
/* v150.8: surfaces BigInt review-only previews with exact decimal-money normalization for normalized-IRR overflow; legacy entry remains blocked. */
/* v150: separates descriptive financial analysis from the conservative technical-entry prerequisite.
   Financial arithmetic remains review-only; this gate never authorizes an entry or a trade. */
(function(root,factory){
 const evidence=typeof module==='object'&&module.exports?require('./fundamental-evidence.js'):root?.SahambanFundamentalEvidenceV150;
 const capital=typeof module==='object'&&module.exports?require('./capital-adjustments.js'):root?.SahambanCapitalAdjustmentsV150;
 const api=factory(evidence,capital);
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(root)root.SahambanFundamentalGateV150=api;
})(typeof globalThis!=='undefined'?globalThis:null,function(evidence,capital){
 const {normalizeSymbol,checkFinancialEvidence,calculateEPS,calculateDPS,calculateFinancialRatios,calculateExactFinancialSummary}=evidence;
 const NOTE='Financial arithmetic is review-only. Neither a user-entered origin_verified flag, a file hash, nor a checked attestation proves official CODAL provenance. Entry review remains blocked until independently verified source evidence exists. No valuation or investment recommendation is made.';
 function dividendReview(data,expectedSymbol,byName,dividendCapitalReconciliation){
  let dps={status:'NOT_PROVIDED',valueRialPerShare:null,errors:[],capitalReconciliation:null};
  if(data.dividend_status!==undefined||byName.cash_dividend_approved_total||byName.dividend_eligible_shares){
   let result;
   if(data.dividend_status!=='APPROVED_BY_AGM')result=calculateDPS(data,expectedSymbol);
   else if(!dividendCapitalReconciliation||typeof dividendCapitalReconciliation!=='object')
    result={status:'INSUFFICIENT_EVIDENCE',errors:['DIVIDEND_CAPITAL_ACTION_RECONCILIATION_REQUIRED'],dps:null,reconciliation:null};
   else result=capital.reviewDPSWithCapitalReconciliation(data,expectedSymbol,dividendCapitalReconciliation);
   dps={status:result.status,valueRialPerShare:result.dps?.valueRialPerShare??null,
    errors:result.errors||[],capitalReconciliation:result.reconciliation||null};
  }
  return dps;
 }
 function analysisFields(data,checked,ratios,eps,dps,adjustedShareBasis,capitalActionErrors){
  const ratiosReady=ratios?.status==='FINANCIAL_RATIOS_READY_FOR_REVIEW';
  return {
   financialEvidence:checked.status,auditStatus:data.audit_status,
   assuranceConclusion:data.assurance_conclusion??'UNKNOWN',statementBasis:data.statement_basis,
   periodEnd:data.period_end,periodStart:data.period_start??null,
   financialAnalysisStatus:ratiosReady?'READY_FOR_REVIEW':'INSUFFICIENT_EVIDENCE',
   epsStatus:eps?.status??'NOT_COMPUTED',epsRialPerShare:eps?.eps?.valueRialPerShare??null,
   capitalAdjustmentCount:adjustedShareBasis?.actions?.length??0,capitalAdjustmentBasis:adjustedShareBasis??null,
   capitalActionErrors:capitalActionErrors??[],epsSource:eps?.eps?.netIncomeSource??null,
   weightedAverageSharesSource:eps?.eps?.weightedAverageSharesSource??null,
   dpsStatus:dps.status,dpsRialPerShare:dps.valueRialPerShare,dpsErrors:dps.errors,
   dpsCapitalReconciliation:dps.capitalReconciliation,
   accountingCheck:checked.accountingCheck,incomeStatementCheck:checked.incomeStatementCheck,
   financialRatios:ratiosReady?ratios:null,ratioStatus:ratios?.status??'NOT_COMPUTED',ratioErrors:ratios?.errors||[],
   originStatus:'UNVERIFIED_USER_SUPPLIED',entryEligible:false,
   entryBlockReasons:['CODAL_SOURCE_NOT_INDEPENDENTLY_VERIFIED']
  };
 }
 function blocked(symbol,reasons,fields={},extra={}){
  const unique=[...new Set(reasons)];
  return {status:'FUNDAMENTAL_REVIEW_BLOCKED',symbol,reasons:unique,...fields,...extra,
   entryEligible:false,
   entryBlockReasons:[...new Set([...(fields.entryBlockReasons||[]),...unique,'CODAL_SOURCE_NOT_INDEPENDENTLY_VERIFIED'])],
   note:NOTE};
 }
 function evaluateFundamentalGate(data,expectedSymbol,{marketPriceEvidence,asOfDate,capitalActions,valuationShareBasis,dividendCapitalReconciliation}={}){
  const symbol=normalizeSymbol(expectedSymbol),checked=checkFinancialEvidence(data,expectedSymbol);
  if(checked.status!=='READY_FOR_REVIEW'){
   // Only a normalized-IRR safe-integer overflow may use the isolated exact preview.
   // Every other evidence error remains fail-closed; the legacy Number gate is unchanged.
   const exactOnly=checked.errors.length>0&&checked.errors.every(error=>error==='UNSAFE_NORMALIZED_FINANCIAL_AMOUNT');
   const exact=exactOnly&&typeof calculateExactFinancialSummary==='function'?
    calculateExactFinancialSummary(data,expectedSymbol):null;
   const exactReady=exact?.status==='EXACT_FINANCIAL_SUMMARY_READY_FOR_REVIEW';
   return blocked(symbol,checked.errors,{financialEvidence:checked.status,
    financialAnalysisStatus:exactReady?'EXACT_REVIEW_READY_NOT_LEGACY':'BLOCKED_INVALID_EVIDENCE',
    financialRatios:null,ratioStatus:exactReady?'EXACT_REVIEW_ONLY':'NOT_COMPUTED',
    ...(exactReady?{exactFinancialSummary:exact}:{}),
    exactFinancialSummaryErrors:exact?.errors||[],
    ratioErrors:checked.errors||[],auditStatus:data?.audit_status??null,
    assuranceConclusion:data?.assurance_conclusion??'UNKNOWN',originStatus:'UNVERIFIED_USER_SUPPLIED'});
  }
  const byName=Object.fromEntries(checked.fields.map(x=>[x.name,x]));
  let ratios=calculateFinancialRatios(data,expectedSymbol,{marketPriceEvidence,asOfDate,valuationShareBasis});
  let eps=calculateEPS(data,expectedSymbol);
  let adjustedShareBasis=null,capitalActionErrors=[];
  if(capitalActions!==undefined){
   if(!Array.isArray(capitalActions)||!capitalActions.length||capitalActions.length>20||
      !evidence.validPublicationDate(data.period_start)){
    capitalActionErrors.push({index:null,errors:['INVALID_CAPITAL_ACTION_SEQUENCE_OR_PERIOD_START']});
   }else{
    const actionResults=capitalActions.map(action=>capital.calculateCapitalAdjustment(action,expectedSymbol));
    actionResults.forEach((result,index)=>{if(result.status!=='CAPITAL_ADJUSTMENT_READY_FOR_REVIEW')
     capitalActionErrors.push({index,errors:result.errors||['INVALID_CAPITAL_ACTION']});});
    if(!capitalActionErrors.length){
     adjustedShareBasis=capital.calculateMultiActionWeightedAverageShares(actionResults,
      {periodStart:data.period_start,periodEnd:data.period_end});
     if(adjustedShareBasis.status!=='CAPITAL_ADJUSTED_WA_SHARES_READY_FOR_REVIEW'){
      capitalActionErrors.push({index:null,errors:adjustedShareBasis.errors||['CAPITAL_ADJUSTED_SHARE_BASIS_INSUFFICIENT']});
      adjustedShareBasis=null;
     }
    }
   }
   if(!capitalActionErrors.length&&adjustedShareBasis){
    eps=calculateEPS(data,expectedSymbol,adjustedShareBasis);
    ratios=calculateFinancialRatios(data,expectedSymbol,
     {marketPriceEvidence,asOfDate,adjustedShareBasis,valuationShareBasis});
   }
  }
  const dps=dividendReview(data,expectedSymbol,byName,dividendCapitalReconciliation);
  const fields=analysisFields(data,checked,ratios,eps,dps,adjustedShareBasis,capitalActionErrors);
  const gateReasons=[];
  if(data.audit_status==='LIMITED_REVIEW')gateReasons.push('LIMITED_REVIEW_IS_NOT_A_FULL_AUDIT');
  else if(data.audit_status!=='AUDITED')gateReasons.push('AUDITED_STATEMENT_REQUIRED_FOR_ENTRY_REVIEW');
  const assurance=data.assurance_conclusion??'UNKNOWN';
  if(assurance!=='UNMODIFIED'){
   gateReasons.push(assurance==='QUALIFIED'?'QUALIFIED_ASSURANCE_CONCLUSION_BLOCKS_ENTRY_REVIEW':
    ['ADVERSE','DISCLAIMER'].includes(assurance)?'ADVERSE_OR_DISCLAIMER_ASSURANCE_BLOCKS_ENTRY_REVIEW':
    'ASSURANCE_CONCLUSION_NOT_CONFIRMED');
  }
  if(capitalActionErrors.length)gateReasons.push('CAPITAL_ACTION_EVIDENCE_INSUFFICIENT');
  if(eps.status!=='EPS_READY_FOR_REVIEW')gateReasons.push(...(eps.errors||['EPS_EVIDENCE_INSUFFICIENT']));
  else if(!(eps.eps.valueRialPerShare>0))gateReasons.push('NON_POSITIVE_EPS_BLOCKS_ENTRY_CANDIDATE');
  if(gateReasons.length)return blocked(symbol,gateReasons,fields,{capitalActionErrors,epsErrors:eps.errors||[]});
  return {status:'FUNDAMENTAL_REVIEW_READY',symbol,...fields,
   epsStatus:eps.status,epsRialPerShare:eps.eps.valueRialPerShare,
   capitalAdjustmentCount:adjustedShareBasis?.actions?.length??0,capitalAdjustmentBasis:adjustedShareBasis,
   epsSource:eps.eps.netIncomeSource,weightedAverageSharesSource:eps.eps.weightedAverageSharesSource,
   originStatus:'UNVERIFIED_USER_SUPPLIED',entryEligible:false,
   entryBlockReasons:['CODAL_SOURCE_NOT_INDEPENDENTLY_VERIFIED'],note:NOTE};
 }
 return {evaluateFundamentalGate};
});
