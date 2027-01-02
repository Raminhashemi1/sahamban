'use strict';
/* v159.4: require a confirmed unmodified auditor conclusion and bind distinct CODAL auditor-PDF and financial-XLSX attachments to one notice identity; require a source-bound human review. */
(function(root,factory){
 const gate=typeof module==='object'&&module.exports?require('./fundamental-decision-gate-v150.js'):root?.SahambanFundamentalGateV150;
 const evidence=typeof module==='object'&&module.exports?require('./fundamental-evidence.js'):root?.SahambanFundamentalEvidenceV150;
 const reviewApi=typeof module==='object'&&module.exports?require('./codal-audit-review-v159.js'):root?.SahambanCodalAuditReviewV159;
 const api=factory(gate,evidence,reviewApi,root);
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(root){root.SahambanFundamentalGateV150=api.gate;root.SahambanAuditFindingsGateV159=api;}
})(typeof globalThis!=='undefined'?globalThis:null,function(gate,evidence,reviewApi,root){
 if(!gate?.evaluateFundamentalGate||!evidence?.normalizeSymbol||!evidence?.toAsciiDigits||!reviewApi?.validatePackage||!reviewApi?.sameIssuerMetadata||!reviewApi?.sameFinancialRows)
  throw new Error('FUNDAMENTAL_AUDIT_REVIEW_DEPENDENCY_MISSING');
 const original=gate.evaluateFundamentalGate.bind(gate);
 const digits=value=>evidence.toAsciiDigits(String(value??'')).replace(/\s/g,'');
 const date=value=>digits(value).replace(/[.\/-]/g,'').slice(0,8);
 function matchFundamentalRows(data,reviewedRows){
  const fields=data?.fields;
  if(!fields||typeof fields!=='object'||Array.isArray(fields))return false;
  const entries=Object.entries(fields);
  if(entries.length<1||entries.length>40||entries.some(([,row])=>!row||typeof row.amount!=='number'||!Number.isFinite(row.amount)))return false;
  const rows=entries.map(([metric,row])=>({
   metric,amount:row.amount,unit:row.unit??(metric==='shares_outstanding'?'SHARES':data.unit),
   sourcePage:row.source_page,sourceSheetIndex:row.source_sheet_index,sourceSheetName:row.source_sheet_name,
   sourceLabelCell:row.source_label_cell,sourceValueCell:row.source_value_cell,sourceRow:row.source_row,
   reportedAmount:row.reported_amount,signConvention:row.sign_convention,reportedSignConvention:row.reported_sign_convention,
   measurementDate:row.measurement_date
  }));
  return reviewApi.sameFinancialRows(rows,reviewedRows);
 }
 function checkAuditFindingsLink(data,expectedSymbol,auditFindings,auditReview){
  if(auditFindings===undefined||auditFindings===null)return null;
  const filing=auditFindings?.filingIdentity;
  const symbolMatches=Boolean(filing&&evidence.normalizeSymbol(filing.symbol)===evidence.normalizeSymbol(expectedSymbol)&&
   evidence.normalizeSymbol(data?.symbol)===evidence.normalizeSymbol(expectedSymbol));
  const tracingMatches=Boolean(filing&&digits(filing.tracingNo)&&digits(filing.tracingNo)===digits(data?.tracing_no));
  const publicationDateMatches=Boolean(filing&&date(filing.published)&&date(data?.publication_date)&&
   date(filing.published)===date(data?.publication_date));
  const auditReportHash=String(auditFindings?.documentSha256??'').toLowerCase();
  const financialDocumentHash=String(data?.document_sha256??'').toLowerCase();
  const auditHashValid=/^[a-f0-9]{64}$/.test(auditReportHash);
  const financialHashValid=/^[a-f0-9]{64}$/.test(financialDocumentHash);
  const financialIdentity=auditFindings?.financialDocumentIdentity;
  // These names describe selected filing metadata, not authenticated document contents.
  const issuerNameMatches=reviewApi.sameIssuerMetadata(filing,financialIdentity)&&
   reviewApi.sameIssuerMetadata(filing,{issuerName:data?.issuer_name,expectedIssuerName:data?.expected_issuer_name});
  // New row packets carry a declared statement basis. Legacy packets lacking it remain review-only.
  const basisDeclared=filing?.statementBasis!==undefined||financialIdentity?.statementBasis!==undefined;
  const statementBasisMatches=!basisDeclared||(['STANDALONE','CONSOLIDATED'].includes(financialIdentity?.statementBasis)&&
   financialIdentity.statementBasis===data?.statement_basis&&
   (filing?.statementBasis===undefined||filing.statementBasis===financialIdentity.statementBasis));
  const financialDocumentMatches=Boolean(auditFindings?.financialDocumentStatus==='LOCAL_ROW_REFERENCES_UNVERIFIED'&&
   Array.isArray(auditFindings?.financialRows)&&auditFindings.financialRows.length>0&&financialIdentity&&
   evidence.normalizeSymbol(financialIdentity.symbol)===evidence.normalizeSymbol(expectedSymbol)&&
   digits(financialIdentity.tracingNo)===digits(data?.tracing_no)&&
   date(financialIdentity.published)===date(data?.publication_date)&&
   String(financialIdentity.sha256||'').toLowerCase()===financialDocumentHash);
  const financialRowsMatch=matchFundamentalRows(data,auditFindings?.financialRows);
  const schemaValid=auditFindings?.schema==='sahamban.codal.audit-findings.v157'&&
   ['STRUCTURED_FINDINGS_UNVERIFIED','NO_STRUCTURED_FINDINGS'].includes(auditFindings.status)&&
   Array.isArray(auditFindings.findings)&&Number.isInteger(auditFindings.findingCount)&&
   auditFindings.findingCount===auditFindings.findings.length&&
   auditFindings.manualReviewRequired===true&&auditFindings.originVerified===false&&
   auditFindings.figuresVerified===false&&auditFindings.tradingSignalsEnabled===false&&
   auditFindings.textCoverage==='ALL_PAGES_HAVE_EXTRACTED_TEXT'&&auditFindings.ocrConfidenceGate==='PASS';
  const linked=schemaValid&&symbolMatches&&tracingMatches&&publicationDateMatches&&auditHashValid&&financialHashValid&&financialDocumentMatches&&statementBasisMatches&&issuerNameMatches&&financialRowsMatch;
  if(!linked)return {
   linked:false,reasons:['AUDIT_FINDINGS_NOT_LINKED_TO_FINANCIAL_STATEMENT',...(!statementBasisMatches?['STATEMENT_BASIS_MISMATCH_OR_UNCONFIRMED']:[]),...(!issuerNameMatches?['ISSUER_NAME_MISMATCH_OR_UNCONFIRMED']:[]),...(!financialRowsMatch?['AUDIT_FINANCIAL_ROWS_MISMATCH']:[])],
   linkStatus:'UNLINKED_OR_INVALID',symbolMatches,tracingMatches,publicationDateMatches,
   auditHashValid,financialHashValid,financialDocumentMatches,schemaValid,metadataConflict:auditFindings.metadataConflict===true,
   findingIds:Array.isArray(auditFindings?.findings)?auditFindings.findings.map(x=>String(x?.id||'UNKNOWN').slice(0,80)):[],
   findingCount:Array.isArray(auditFindings?.findings)?auditFindings.findings.length:null
  };
  const validation=auditReview?reviewApi.validatePackage(auditReview,auditFindings):{valid:false,reason:'HUMAN_REVIEW_NOT_RECORDED'};
  const unresolvedCount=validation.valid?validation.unresolvedCount:
   (auditFindings.findings?.length||0);
  const reviewComplete=Boolean(validation.valid&&validation.complete&&unresolvedCount===0);
  return {
   linked:true,reasons:reviewComplete?[]:['AUDITOR_FINDINGS_REVIEW_INCOMPLETE',...(validation.reason==='REVIEW_FINANCIAL_ROWS_CHANGED_OR_MISSING'?[validation.reason]:[])],
   linkStatus:reviewComplete?'LINKED_AND_HUMAN_REVIEW_COMPLETE':'LINKED_BUT_REVIEW_INCOMPLETE',
   symbolMatches,tracingMatches,publicationDateMatches,auditHashValid,financialHashValid,financialDocumentMatches,
   documentHashRelation:'SEPARATE_ATTACHMENTS_EXPECTED',
   auditReportSha256:auditReportHash,financialDocumentSha256:financialDocumentHash,
   schemaValid,findingIds:auditFindings.findings.map(x=>String(x?.id||'UNKNOWN').slice(0,80)),
   findingCount:auditFindings.findingCount,reviewComplete,unresolvedCount,
   reviewValidation:validation,
   reportType:auditFindings.reportType,assuranceConclusion:auditFindings.assuranceConclusion,
   fullAuditOpinionExpressed:auditFindings.fullAuditOpinionExpressed,metadataConflict:auditFindings.metadataConflict===true
  };
 }
 function blocked(data,expectedSymbol,linked,reasons){
  return {
   status:'FUNDAMENTAL_REVIEW_BLOCKED',symbol:evidence.normalizeSymbol(expectedSymbol),
   reasons,financialEvidence:'AUDIT_FINDINGS_REVIEW_REQUIRED',
   auditFindingsSummary:{
    linkStatus:linked.linkStatus,findingCount:linked.findingCount,findingIds:linked.findingIds,
    manualReviewComplete:Boolean(linked.reviewComplete),unresolvedCount:linked.unresolvedCount??linked.findingCount,
    reportType:linked.reportType??null,assuranceConclusion:linked.assuranceConclusion??null,metadataConflict:Boolean(linked.metadataConflict),
    documentHashRelation:linked.documentHashRelation??null,
    auditReportSha256:linked.auditReportSha256??null,
    financialDocumentSha256:linked.financialDocumentSha256??null,financialDocumentMatches:Boolean(linked.financialDocumentMatches)
   },
   entryEligible:false,tradingSignalsEnabled:false,
   note:'گزارش حسابرس و فایل صورت مالی به‌عنوان دو پیوست مستقل با نماد، شماره رهگیری و تاریخ انتشار یک اطلاعیه مرتبط شده‌اند. هش‌ها جداگانه‌اند و اصالت هیچ‌کدام را اثبات نمی‌کنند. ثبت بررسی انسانی نتیجه حسابرس را تغییر نمی‌دهد و مجوز معامله ایجاد نمی‌کند.'
  };
 }
 function evaluateFundamentalGate(data,expectedSymbol,options={}){
  const auditFindings=options?.auditFindings??root?.SahambanCurrentAuditFindingsV157;
  const auditReview=options?.auditReview??root?.SahambanCurrentAuditReviewV159;
  const linked=checkAuditFindingsLink(data,expectedSymbol,auditFindings,auditReview);
  if(!linked)return original(data,expectedSymbol,options);
  if(!linked.linked)return blocked(data,expectedSymbol,linked,linked.reasons);
  if(!linked.reviewComplete)return blocked(data,expectedSymbol,linked,linked.reasons);
  const assuranceReasons=[];
  if(linked.metadataConflict)assuranceReasons.push('CODAL_METADATA_TITLE_CONFLICTS_WITH_REPORT_TEXT');
  if(linked.reportType==='LIMITED_REVIEW')assuranceReasons.push('LIMITED_REVIEW_IS_NOT_A_FULL_AUDIT');
  else if(linked.reportType!=='AUDIT_REPORT_CANDIDATE')assuranceReasons.push('AUDIT_REPORT_TYPE_UNCONFIRMED');
  if(linked.assuranceConclusion==='QUALIFIED')assuranceReasons.push('QUALIFIED_ASSURANCE_CONCLUSION_BLOCKS_ENTRY_REVIEW');
  else if(['ADVERSE','DISCLAIMER'].includes(linked.assuranceConclusion))assuranceReasons.push('ADVERSE_OR_DISCLAIMER_ASSURANCE_BLOCKS_ENTRY_REVIEW');
  else if(linked.assuranceConclusion!=='UNMODIFIED')assuranceReasons.push('ASSURANCE_CONCLUSION_NOT_CONFIRMED');
  if(linked.fullAuditOpinionExpressed!==true)assuranceReasons.push('FULL_AUDIT_OPINION_NOT_CONFIRMED');
  if(assuranceReasons.length)return blocked(data,expectedSymbol,linked,assuranceReasons);
  const result=original(data,expectedSymbol,options);
  return {...result,auditFindingsSummary:{
   linkStatus:linked.linkStatus,findingCount:linked.findingCount,findingIds:linked.findingIds,
   manualReviewComplete:true,unresolvedCount:0,documentHashRelation:linked.documentHashRelation,
   auditReportSha256:linked.auditReportSha256,financialDocumentSha256:linked.financialDocumentSha256
  }};
 }
 gate.evaluateFundamentalGate=evaluateFundamentalGate;
 return Object.freeze({gate,evaluateFundamentalGate,checkAuditFindingsLink});
});
