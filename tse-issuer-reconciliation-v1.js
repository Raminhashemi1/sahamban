'use strict';
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(root)root.SahambanTseIssuerReconciliationV1=api;
})(typeof globalThis!=='undefined'?globalThis:null,function(){
 const SCHEMA='sahamban.tse-issuer-reconciliation.v1';
 const MAX_EVIDENCE=12;
 const MAX_REVIEWERS=2;
 const ISIN_PATTERN=/^IR[A-Z0-9]{10}$/;
 const HASH_PATTERN=/^[a-f0-9]{64}$/i;
 const NATIONAL_ID_PATTERN=/^\d{11}$/;
 const ISO_WITH_ZONE=/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d{1,3})?(?:Z|[+-](?:0\d|1\d|2[0-3]):[0-5]\d)$/;
 const DATE_PATTERN=/^\d{4}-\d{2}-\d{2}$/;
 const SECURITY_TYPES=Object.freeze([
  'ORDINARY_SHARE','PREFERRED_SHARE','RIGHTS','ETF','DEBT_SECURITY',
  'DEPOSIT_CERTIFICATE','DERIVATIVE','FUND_UNIT','OTHER','UNKNOWN'
 ]);
 const SECURITY_TYPE_SET=new Set(SECURITY_TYPES);
 const EVIDENCE_HOSTS=Object.freeze({
  CODAL_ISSUER_DISCLOSURE:Object.freeze(['codal.ir','www.codal.ir']),
  TSE_INSTRUMENT_PROFILE:Object.freeze(['tse.ir','www.tse.ir','new.tse.ir','tsetmc.com','www.tsetmc.com']),
  TSE_SECURITY_TYPE:Object.freeze(['tse.ir','www.tse.ir','new.tse.ir','tsetmc.com','www.tsetmc.com','seo.ir','www.seo.ir']),
  TSE_INDUSTRY_CLASSIFICATION:Object.freeze(['tse.ir','www.tse.ir','new.tse.ir','tsetmc.com','www.tsetmc.com'])
 });
 const EVIDENCE_HOST_LOOKUPS=Object.freeze(Object.fromEntries(
  Object.entries(EVIDENCE_HOSTS).map(([kind,hosts])=>[kind,new Set(hosts)])
 ));
 const REQUIRED_EVIDENCE=Object.freeze(Object.keys(EVIDENCE_HOSTS));
 function isObject(value){
  if(!value||typeof value!=='object'||Array.isArray(value))return false;
  const proto=Object.getPrototypeOf(value);
  return proto===Object.prototype||proto===null;
 }
 function cleanText(value,max=200){
  if(typeof value!=='string')return null;
  const text=value.normalize('NFKC').trim().replace(/\s+/g,' ');
  if(!text||text.length>max||/[\u0000-\u001f\u007f]/.test(text))return null;
  return text;
 }
 function normalizeIsin(value){
  if(typeof value!=='string')return null;
  const id=value.trim().toUpperCase();
  return ISIN_PATTERN.test(id)?id:null;
 }
 function validIsoWithZone(value){
  if(typeof value!=='string'||!ISO_WITH_ZONE.test(value)||!Number.isFinite(Date.parse(value)))return false;
  const match=value.match(/^(\d{4})-(\d{2})-(\d{2})T/);
  if(!match)return false;
  const year=Number(match[1]),month=Number(match[2]),day=Number(match[3]);
  const date=new Date(Date.UTC(year,month-1,day));
  return date.getUTCFullYear()===year&&date.getUTCMonth()===month-1&&date.getUTCDate()===day;
 }
 function validDate(value){
  if(typeof value!=='string'||!DATE_PATTERN.test(value))return false;
  const [year,month,day]=value.split('-').map(Number);
  const date=new Date(Date.UTC(year,month-1,day));
  return date.getUTCFullYear()===year&&date.getUTCMonth()===month-1&&date.getUTCDate()===day;
 }
 function normalizeIndustryCode(value){
  if(typeof value!=='string'&&typeof value!=='number')return null;
  if(typeof value==='number'&&!Number.isSafeInteger(value))return null;
  const code=String(value).trim();
  return /^[A-Za-z0-9][A-Za-z0-9._-]{0,39}$/.test(code)&&!/^0+$/.test(code)?code:null;
 }
 function normalizedComparable(value){
  const text=cleanText(value,200);
  return text===null?null:text
   .replace(/[يى]/g,'ی').replace(/ك/g,'ک')
   .replace(/[\u200c\u200e\u200f\ufeff]/g,' ')
   .replace(/\s+/g,' ').trim().toLocaleUpperCase('en');
 }
 function fail(status,errors,checks={}){
  return {
   schema:SCHEMA,status,errors:[...new Set(errors)],
   checks,
   evidenceReferences:[],
   reviewSummary:{reviewers:0,independentReviewers:0,attestationComplete:false},
   assurance:{
    evidenceHostAllowlistChecked:true,
    evidenceContentFetched:false,
    evidenceContentAuthenticated:false,
    issuerIdentityVerified:false,
    ordinaryShareEligibilityVerified:false,
    classificationEffectiveDateVerified:false,
    peerUniverseEligible:false,
    tradingSignalsEnabled:false
   }
  };
 }
 function validateEvidence(entry,instrumentId){
  const errors=[];
  if(!isObject(entry))return {errors:['EVIDENCE_ENTRY_MUST_BE_OBJECT']};
  const kind=entry.kind;
  if(!REQUIRED_EVIDENCE.includes(kind))errors.push('EVIDENCE_KIND_UNSUPPORTED');
  const evidenceIsin=normalizeIsin(entry.instrumentId);
  if(!evidenceIsin||evidenceIsin!==instrumentId)errors.push('EVIDENCE_INSTRUMENT_ID_MISMATCH');
  if(!validIsoWithZone(entry.capturedAt))errors.push('EVIDENCE_CAPTURED_AT_INVALID');
  let parsed=null;
  if(typeof entry.url!=='string'||entry.url.length>2048){
   errors.push('EVIDENCE_URL_INVALID');
  }else{
   try{parsed=new URL(entry.url);}catch{}
  }
  if(!parsed||parsed.protocol!=='https:'||parsed.username||parsed.password||parsed.port||
   parsed.hostname!==parsed.hostname.toLowerCase()||parsed.pathname==='/'){
   errors.push('EVIDENCE_URL_INVALID');
  }else if(REQUIRED_EVIDENCE.includes(kind)&&!EVIDENCE_HOST_LOOKUPS[kind].has(parsed.hostname)){
   errors.push('EVIDENCE_HOST_NOT_ALLOWED_FOR_KIND');
  }
  let documentSha256=null;
  if(entry.documentSha256!==undefined&&entry.documentSha256!==null){
   if(typeof entry.documentSha256!=='string'||!HASH_PATTERN.test(entry.documentSha256))
    errors.push('EVIDENCE_DOCUMENT_SHA256_INVALID');
   else documentSha256=entry.documentSha256.toLowerCase();
  }
  return {
   errors,
   reference:errors.length?null:{
    kind,instrumentId:evidenceIsin,host:parsed.hostname,
    url:parsed.href,capturedAt:entry.capturedAt,
    documentSha256,
    contentStatus:'URL_AND_HASH_FORMAT_ONLY_CONTENT_NOT_FETCHED'
   }
  };
 }
 function reconcile(snapshotRecord,input){
  if(!isObject(snapshotRecord)||!isObject(input))
   return fail('INVALID_RECONCILIATION',['SNAPSHOT_RECORD_AND_RECONCILIATION_OBJECTS_REQUIRED']);
  const errors=[],checks={};
  const instrumentId=normalizeIsin(snapshotRecord.instrumentId);
  const suppliedId=normalizeIsin(input.instrumentId);
  checks.instrumentIdMatches=Boolean(instrumentId&&suppliedId&&instrumentId===suppliedId);
  if(!checks.instrumentIdMatches)errors.push('INSTRUMENT_ID_MISMATCH');

  const symbol=cleanText(snapshotRecord.symbol,80);
  const suppliedSymbol=cleanText(input.symbol,80);
  checks.symbolMatches=Boolean(symbol&&suppliedSymbol&&normalizedComparable(symbol)===normalizedComparable(suppliedSymbol));
  if(!checks.symbolMatches)errors.push('SYMBOL_MISMATCH');

  const feedIssuerName=cleanText(snapshotRecord.issuerName,200);
  const suppliedFeedIssuerName=cleanText(input.feedIssuerName,200);
  checks.feedIssuerNameMatches=Boolean(feedIssuerName&&suppliedFeedIssuerName&&
   normalizedComparable(feedIssuerName)===normalizedComparable(suppliedFeedIssuerName));
  if(!checks.feedIssuerNameMatches)errors.push('FEED_ISSUER_NAME_MISMATCH');

  const industryCode=normalizeIndustryCode(snapshotRecord.industry&&snapshotRecord.industry.code);
  const subIndustryCode=normalizeIndustryCode(snapshotRecord.subIndustry&&snapshotRecord.subIndustry.code);
  const suppliedIndustryCode=normalizeIndustryCode(input.industryCode);
  const suppliedSubIndustryCode=normalizeIndustryCode(input.subIndustryCode);
  checks.industryCodesMatch=Boolean(industryCode&&subIndustryCode&&
   industryCode===suppliedIndustryCode&&subIndustryCode===suppliedSubIndustryCode);
  if(!checks.industryCodesMatch)errors.push('INDUSTRY_CODE_MISMATCH');

  const legalIssuerName=cleanText(input.legalIssuerName,200);
  if(!legalIssuerName)errors.push('LEGAL_ISSUER_NAME_REQUIRED');
  const issuerNationalId=typeof input.issuerNationalId==='string'?input.issuerNationalId.trim():null;
  if(!issuerNationalId||!NATIONAL_ID_PATTERN.test(issuerNationalId))
   errors.push('ISSUER_NATIONAL_ID_MUST_BE_11_DIGITS_FORMAT_ONLY');

  const securityType=typeof input.securityType==='string'?input.securityType:null;
  if(!SECURITY_TYPE_SET.has(securityType))errors.push('SECURITY_TYPE_UNSUPPORTED');
  if(!validDate(input.classificationAsOf))errors.push('CLASSIFICATION_AS_OF_INVALID');

  if(!Array.isArray(input.evidence)||input.evidence.length<REQUIRED_EVIDENCE.length||input.evidence.length>MAX_EVIDENCE){
   errors.push('REQUIRED_EVIDENCE_SET_INCOMPLETE');
  }
  const evidenceReferences=[],seenKinds=new Set();
  const evidenceRows=Array.isArray(input.evidence)?input.evidence.slice(0,MAX_EVIDENCE):[];
  for(const entry of evidenceRows){
   const result=validateEvidence(entry,instrumentId);
   errors.push(...result.errors);
   if(result.reference){
    if(seenKinds.has(result.reference.kind))errors.push('DUPLICATE_EVIDENCE_KIND');
    seenKinds.add(result.reference.kind);
    evidenceReferences.push(result.reference);
   }
  }
  for(const kind of REQUIRED_EVIDENCE)if(!seenKinds.has(kind))errors.push('MISSING_EVIDENCE_'+kind);

  const reviews=Array.isArray(input.reviews)?input.reviews:[];
  if(reviews.length<1||reviews.length>MAX_REVIEWERS)errors.push('ONE_OR_TWO_REVIEW_ATTESTATIONS_REQUIRED');
  const reviewerIds=new Set(),validReviews=[];
  for(const review of reviews.slice(0,MAX_REVIEWERS)){
   if(!isObject(review)){errors.push('REVIEW_ENTRY_MUST_BE_OBJECT');continue;}
   const reviewerId=cleanText(review.reviewerId,80)?.toLocaleLowerCase('en');
   if(!reviewerId){errors.push('REVIEWER_ID_REQUIRED');continue;}
   if(reviewerIds.has(reviewerId))errors.push('REVIEWERS_MUST_BE_INDEPENDENT');
   reviewerIds.add(reviewerId);
   if(!validIsoWithZone(review.reviewedAt))errors.push('REVIEWED_AT_INVALID');
   if(!['APPROVE_CANDIDATE','REJECT','NEEDS_CLARIFICATION'].includes(review.decision))
    errors.push('REVIEW_DECISION_INVALID');
   else validReviews.push({reviewerId,decision:review.decision,reviewedAt:review.reviewedAt});
  }
  const rejected=validReviews.some(review=>review.decision==='REJECT');
  const clarification=validReviews.some(review=>review.decision==='NEEDS_CLARIFICATION');
  if(rejected)return fail('REJECTED_BY_HUMAN_REVIEW',['HUMAN_REVIEW_REJECTED'],checks);
  if(clarification)return fail('NEEDS_CLARIFICATION',['HUMAN_REVIEW_REQUIRES_CLARIFICATION'],checks);
  const uniqueErrors=[...new Set(errors)];
  if(uniqueErrors.length)return fail('NEEDS_REVIEW',uniqueErrors,checks);
  if(securityType!=='ORDINARY_SHARE'){
   return fail('NON_ORDINARY_SECURITY',['SECURITY_TYPE_IS_NOT_ORDINARY_SHARE'],checks);
  }
  const approvals=validReviews.filter(review=>review.decision==='APPROVE_CANDIDATE');
  if(approvals.length!==reviews.length)return fail('NEEDS_REVIEW',['ALL_REVIEWERS_MUST_APPROVE_CANDIDATE'],checks);
  const twoPersonAttestation=approvals.length===2&&reviewerIds.size===2;
  return {
   schema:SCHEMA,
   status:twoPersonAttestation?'MANUAL_ATTESTATION_COMPLETE_PENDING_ALLOWLIST':'READY_FOR_SECOND_REVIEW',
   errors:[],
   checks,
   instrument:{
    instrumentId,symbol,feedIssuerName,
    legalIssuerName,issuerNationalId,
    issuerNationalIdValidation:'LENGTH_AND_DIGITS_FORMAT_ONLY_NO_CHECKSUM_OR_REGISTRY_LOOKUP',
    securityType,
    industry:{code:industryCode,subIndustryCode},
    classificationAsOf:input.classificationAsOf,
    classificationEffectiveDateStatus:'HUMAN_ATTESTED_NOT_INDEPENDENTLY_VERIFIED'
   },
   evidenceReferences,
   warnings:snapshotRecord.symbolCollision?['SNAPSHOT_SYMBOL_COLLISION_INSTRUMENT_ID_USED']:[],
   reviewSummary:{
    reviewers:approvals.length,
    distinctReviewerIds:reviewerIds.size,
    reviewerIdentityAuthenticated:false,
    attestationComplete:twoPersonAttestation,
    decisions:approvals.map(review=>({reviewerId:review.reviewerId,reviewedAt:review.reviewedAt,decision:review.decision}))
   },
   assurance:{
    evidenceHostAllowlistChecked:true,
    evidenceContentFetched:false,
    evidenceContentAuthenticated:false,
    issuerIdentityVerified:false,
    ordinaryShareEligibilityVerified:false,
    classificationEffectiveDateVerified:false,
    peerUniverseEligible:false,
    tradingSignalsEnabled:false
   },
   note:'This validator checks consistency, evidence URL host allowlists, and caller-supplied reviewer-ID structure only. Reviewer identities are not authenticated; distinct IDs do not prove distinct people. It does not fetch or authenticate evidence, verify issuer registry identity, verify ordinary-share status, establish effective dates, or approve peer-universe inclusion.'
  };
 }
 return Object.freeze({
  SCHEMA,MAX_EVIDENCE,MAX_REVIEWERS,REQUIRED_EVIDENCE,
  EVIDENCE_HOSTS,SECURITY_TYPES,
  validIsoWithZone,validDate,reconcile
 });
});
