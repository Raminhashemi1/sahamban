'use strict';
/* v158: bind extracted auditor findings to the exact local financial-evidence document and fail closed. */
(function(root,factory){
 const gate=typeof module==='object'&&module.exports?require('./fundamental-decision-gate-v150.js'):root?.SahambanFundamentalGateV150;
 const evidence=typeof module==='object'&&module.exports?require('./fundamental-evidence.js'):root?.SahambanFundamentalEvidenceV150;
 const api=factory(gate,evidence,root);
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(root){root.SahambanFundamentalGateV150=api.gate;root.SahambanAuditFindingsGateV158=api;}
})(typeof globalThis!=='undefined'?globalThis:null,function(gate,evidence,root){
 if(!gate?.evaluateFundamentalGate||!evidence?.normalizeSymbol||!evidence?.toAsciiDigits)
  throw new Error('FUNDAMENTAL_AUDIT_FINDINGS_DEPENDENCY_MISSING');
 const original=gate.evaluateFundamentalGate.bind(gate);
 function checkAuditFindingsLink(data,expectedSymbol,auditFindings){
  if(auditFindings===undefined||auditFindings===null)return null;
  const filing=auditFindings?.filingIdentity;
  const symbolMatches=Boolean(filing&&evidence.normalizeSymbol(filing.symbol)===evidence.normalizeSymbol(expectedSymbol)&&
   evidence.normalizeSymbol(data?.symbol)===evidence.normalizeSymbol(expectedSymbol));
  const digits=value=>evidence.toAsciiDigits(String(value??'')).replace(/\s/g,'');
  const tracingMatches=Boolean(filing&&digits(filing.tracingNo)&&digits(filing.tracingNo)===digits(data?.tracing_no));
  const suppliedHash=String(auditFindings?.documentSha256??'').toLowerCase();
  const dataHash=String(data?.document_sha256??'').toLowerCase();
  const hashMatches=/^[a-f0-9]{64}$/.test(suppliedHash)&&suppliedHash===dataHash;
  const schemaValid=auditFindings?.schema==='sahamban.codal.audit-findings.v157'&&
   ['STRUCTURED_FINDINGS_UNVERIFIED','NO_STRUCTURED_FINDINGS'].includes(auditFindings.status)&&
   Array.isArray(auditFindings.findings)&&Number.isInteger(auditFindings.findingCount)&&
   auditFindings.findingCount===auditFindings.findings.length&&
   auditFindings.manualReviewRequired===true&&auditFindings.originVerified===false&&
   auditFindings.figuresVerified===false&&auditFindings.tradingSignalsEnabled===false;
  if(!schemaValid||!symbolMatches||!tracingMatches||!hashMatches){
   return {
    reasons:['AUDIT_FINDINGS_NOT_LINKED_TO_FINANCIAL_STATEMENT'],
    linkStatus:'UNLINKED_OR_INVALID',
    symbolMatches,tracingMatches,hashMatches,schemaValid,
    findingIds:Array.isArray(auditFindings?.findings)?auditFindings.findings.map(x=>String(x?.id||'UNKNOWN').slice(0,80)):[],
    findingCount:Array.isArray(auditFindings?.findings)?auditFindings.findings.length:null
   };
  }
  const ids=auditFindings.findings.map(x=>String(x?.id||'UNKNOWN').slice(0,80));
  return {
   reasons:[ids.length?'UNRESOLVED_AUDITOR_FINDINGS_REQUIRE_MANUAL_REVIEW':'AUDIT_REPORT_WITH_NO_DETECTED_FINDINGS_REQUIRES_MANUAL_REVIEW'],
   linkStatus:'LINKED_BUT_UNREVIEWED',
   symbolMatches,tracingMatches,hashMatches,schemaValid,
   findingIds:ids,findingCount:ids.length
  };
 }
 function evaluateFundamentalGate(data,expectedSymbol,options={}){
  const auditFindings=options?.auditFindings??root?.SahambanCurrentAuditFindingsV157;
  const linked=checkAuditFindingsLink(data,expectedSymbol,auditFindings);
  if(linked){
   return {
    status:'FUNDAMENTAL_REVIEW_BLOCKED',
    symbol:evidence.normalizeSymbol(expectedSymbol),
    reasons:linked.reasons,
    financialEvidence:'AUDIT_FINDINGS_REVIEW_REQUIRED',
    auditFindingsSummary:{
     linkStatus:linked.linkStatus,findingCount:linked.findingCount,
     findingIds:linked.findingIds,documentSha256:auditFindings?.documentSha256??null
    },
    entryEligible:false,tradingSignalsEnabled:false,
    note:'Auditor findings are bound to the selected local document but remain unverified and not manually resolved. No financial ratios or entry review are produced until a separate documented human review is completed.'
   };
  }
  return original(data,expectedSymbol,options);
 }
 gate.evaluateFundamentalGate=evaluateFundamentalGate;
 return Object.freeze({gate,evaluateFundamentalGate,checkAuditFindingsLink});
});
