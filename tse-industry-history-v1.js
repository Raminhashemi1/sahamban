'use strict';
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(root)root.SahambanTseIndustryHistoryV1=api;
})(typeof globalThis!=='undefined'?globalThis:null,function(){
 const LEDGER_SCHEMA='sahamban.tse-industry-history-ledger.v1';
 const OBSERVATION_SCHEMA='sahamban.tse-industry-observation.v1';
 const SNAPSHOT_SCHEMA='sahamban.tse-industry-snapshot.v1';
 const MAX_OBSERVATIONS=100000;
 const MAX_SNAPSHOT_RECORDS=10000;
 const SOURCE_URL='https://webgw.tse.ir/InstrumentProvider/api/v1/MarketWatch/MarketWatchCash/fa';
 const ISIN_PATTERN=/^IR[A-Z0-9]{10}$/;
 const HASH_PATTERN=/^[a-f0-9]{64}$/i;
 const ISO_WITH_ZONE=/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d{1,3})?(?:Z|[+-](?:0\d|1\d|2[0-3]):[0-5]\d)$/;

 function isObject(value){
  if(!value||typeof value!=='object'||Array.isArray(value))return false;
  const proto=Object.getPrototypeOf(value);
  return proto===Object.prototype||proto===null;
 }
 function cleanText(value,max=200){
  if(typeof value!=='string')return false;
  const normalized=value.normalize('NFKC').trim().replace(/\s+/g,' ');
  return normalized.length>0&&normalized.length<=max&&!/[\u0000-\u001f\u007f]/.test(normalized);
 }
 function validCode(value){
  return typeof value==='string'&&value.length<=40&&/^[A-Za-z0-9][A-Za-z0-9._-]{0,39}$/.test(value)&&!/^0+$/.test(value);
 }
 function validIsoWithZone(value){
  if(typeof value!=='string'||!ISO_WITH_ZONE.test(value)||!Number.isFinite(Date.parse(value)))return false;
  const match=value.match(/^(\d{4})-(\d{2})-(\d{2})T/);
  if(!match)return false;
  const year=Number(match[1]),month=Number(match[2]),day=Number(match[3]);
  const date=new Date(Date.UTC(year,month-1,day));
  return date.getUTCFullYear()===year&&date.getUTCMonth()===month-1&&date.getUTCDate()===day;
 }
 function createEmptyLedger(){
  return {schema:LEDGER_SCHEMA,observations:[]};
 }
 function fail(errors){
  return {status:'INVALID_HISTORY_UPDATE',errors:[...new Set(errors)]};
 }
 function validateSource(source){
  const errors=[];
  if(!isObject(source)){return ['SOURCE_OBJECT_REQUIRED'];}
  if(source.url!==SOURCE_URL)errors.push('UNAPPROVED_CAPTURE_SOURCE');
  if(!validIsoWithZone(source.retrievedAt))errors.push('RETRIEVED_AT_INVALID');
  if(source.sourceUpdatedAt!==null&&source.sourceUpdatedAt!==undefined&&!validIsoWithZone(source.sourceUpdatedAt))
   errors.push('SOURCE_UPDATED_AT_INVALID');
  if(typeof source.responseSha256!=='string'||!HASH_PATTERN.test(source.responseSha256))
   errors.push('CAPTURE_HASH_FORMAT_INVALID');
  if(source.hashVerificationStatus!=='FORMAT_ONLY_NOT_RECOMPUTED')
   errors.push('CAPTURE_HASH_MUST_REMAIN_UNVERIFIED');
  return errors;
 }
 function validateObservation(value,expectedSequence){
  const errors=[];
  if(!isObject(value))return ['OBSERVATION_OBJECT_REQUIRED'];
  if(value.schema!==OBSERVATION_SCHEMA)errors.push('OBSERVATION_SCHEMA_INVALID');
  if(value.sequence!==expectedSequence)errors.push('OBSERVATION_SEQUENCE_INVALID');
  if(typeof value.instrumentId!=='string'||!ISIN_PATTERN.test(value.instrumentId))
   errors.push('INSTRUMENT_ISIN_INVALID');
  if(!cleanText(value.symbol,80))errors.push('SYMBOL_INVALID');
  if(!cleanText(value.issuerName,200))errors.push('ISSUER_DISPLAY_NAME_INVALID');
  for(const key of ['industry','subIndustry']){
   const item=value[key];
   if(!isObject(item)||!validCode(item.code)||!cleanText(item.name,200))
    errors.push(key.toUpperCase()+'_INVALID');
  }
  if(!validIsoWithZone(value.observedAt))errors.push('OBSERVED_AT_INVALID');
  if(value.effectiveFrom!==null||value.effectiveTo!==null)
   errors.push('UNVERIFIED_EFFECTIVE_DATES_FORBIDDEN');
  if(value.effectiveDateStatus!=='NOT_PROVIDED_BY_CAPTURED_CONTRACT')
   errors.push('EFFECTIVE_DATE_STATUS_INVALID');
  errors.push(...validateSource(value.source));
  if(value.source&&value.observedAt!==value.source.retrievedAt)
   errors.push('OBSERVED_AT_MUST_MATCH_CAPTURE_RETRIEVAL_TIME');
  if(value.sourceStatus!=='UNVERIFIED_COMMUNITY_DOCUMENTED_GATEWAY')
   errors.push('SOURCE_STATUS_MUST_REMAIN_UNVERIFIED');
  if(value.classificationStatus!=='OBSERVED_UNVERIFIED')
   errors.push('CLASSIFICATION_STATUS_MUST_REMAIN_UNVERIFIED');
  if(value.issuerIdentityStatus!=='INSTRUMENT_ONLY_LEGAL_ISSUER_NOT_VERIFIED')
   errors.push('ISSUER_IDENTITY_MUST_REMAIN_UNVERIFIED');
  if(value.securityTypeStatus!=='NOT_VERIFIED_BY_FEED_CONTRACT')
   errors.push('SECURITY_TYPE_MUST_REMAIN_UNVERIFIED');
  if(value.peerEligible!==false)errors.push('PEER_ELIGIBILITY_MUST_REMAIN_FALSE');
  return errors;
 }
 function validateLedger(ledger){
  if(!isObject(ledger)||ledger.schema!==LEDGER_SCHEMA||!Array.isArray(ledger.observations))
   return ['LEDGER_SCHEMA_INVALID'];
  if(ledger.observations.length>MAX_OBSERVATIONS)return ['LEDGER_SIZE_LIMIT_EXCEEDED'];
  const errors=[],keys=new Set();
  for(let i=0;i<ledger.observations.length;i++){
   const observation=ledger.observations[i];
   errors.push(...validateObservation(observation,i+1));
   if(isObject(observation)&&typeof observation.instrumentId==='string'&&
    typeof observation.observedAt==='string'&&isObject(observation.source)){
    const key=observationKey(observation);
    if(keys.has(key))errors.push('DUPLICATE_LEDGER_OBSERVATION');
    keys.add(key);
   }
  }
  return [...new Set(errors)];
 }
 function validateSnapshot(snapshot){
  const errors=[];
  if(!isObject(snapshot)||snapshot.schema!==SNAPSHOT_SCHEMA)return ['NORMALIZED_SNAPSHOT_SCHEMA_INVALID'];
  if(!['NORMALIZED_REVIEW_ONLY','REVIEW_REQUIRED_SYMBOL_COLLISIONS'].includes(snapshot.status))
   errors.push('SNAPSHOT_MUST_BE_COMPLETE_AND_REVIEW_ONLY');
  if(snapshot.sourceStatus!=='UNVERIFIED_COMMUNITY_DOCUMENTED_GATEWAY')
   errors.push('SOURCE_STATUS_MUST_REMAIN_UNVERIFIED');
  if(snapshot.industryClassificationStatus!=='OBSERVED_UNVERIFIED')
   errors.push('CLASSIFICATION_STATUS_MUST_REMAIN_UNVERIFIED');
  if(snapshot.temporalStatus!=='OBSERVED_AT_ONLY_NO_EFFECTIVE_DATES')
   errors.push('TEMPORAL_STATUS_MUST_REMAIN_OBSERVED_ONLY');
  if(snapshot.peerUniverseEligible!==false||snapshot.entryEligible!==false||snapshot.tradingSignalsEnabled!==false)
   errors.push('ALL_ELIGIBILITY_FLAGS_MUST_REMAIN_FALSE');
  if(!Array.isArray(snapshot.records)||snapshot.records.length===0)
   errors.push('SNAPSHOT_RECORDS_REQUIRED');
  if(Array.isArray(snapshot.records)&&snapshot.records.length>MAX_SNAPSHOT_RECORDS)
   errors.push('SNAPSHOT_RECORD_LIMIT_EXCEEDED');
  if(!isObject(snapshot.counts)||snapshot.counts.received!==snapshot.records?.length||
   snapshot.counts.normalized!==snapshot.records?.length||snapshot.counts.rejected!==0)
   errors.push('PARTIAL_OR_INCONSISTENT_SNAPSHOT_FORBIDDEN');
  errors.push(...validateSource(snapshot.source));
  if(Array.isArray(snapshot.records)){
   const seen=new Set();
   for(const record of snapshot.records){
    if(!isObject(record)){errors.push('SNAPSHOT_RECORD_OBJECT_REQUIRED');continue;}
    if(typeof record.instrumentId!=='string'||!ISIN_PATTERN.test(record.instrumentId)){
     errors.push('INSTRUMENT_ISIN_INVALID');continue;
    }
    if(!cleanText(record.symbol,80))errors.push('SYMBOL_INVALID');
    if(!cleanText(record.issuerName,200))errors.push('ISSUER_DISPLAY_NAME_INVALID');
    for(const key of ['industry','subIndustry']){
     const item=record[key];
     if(!isObject(item)||!validCode(item.code)||!cleanText(item.name,200))
      errors.push(key.toUpperCase()+'_INVALID');
    }
    if(seen.has(record.instrumentId))errors.push('DUPLICATE_SNAPSHOT_INSTRUMENT_ID');
    seen.add(record.instrumentId);
    if(record.observedAt!==snapshot.source?.retrievedAt)
     errors.push('OBSERVED_AT_MUST_MATCH_CAPTURE_RETRIEVAL_TIME');
    if(record.effectiveFrom!==null||record.effectiveTo!==null||
     record.effectiveDateStatus!=='NOT_PROVIDED_BY_CAPTURED_CONTRACT')
     errors.push('UNVERIFIED_EFFECTIVE_DATES_FORBIDDEN');
    if(record.issuerIdentityStatus!=='INSTRUMENT_ONLY_LEGAL_ISSUER_NOT_VERIFIED')
     errors.push('ISSUER_IDENTITY_MUST_REMAIN_UNVERIFIED');
    if(record.securityTypeStatus!=='NOT_VERIFIED_BY_FEED_CONTRACT')
     errors.push('SECURITY_TYPE_MUST_REMAIN_UNVERIFIED');
    if(record.peerEligible!==false)errors.push('PEER_ELIGIBILITY_MUST_REMAIN_FALSE');
   }
  }
  return [...new Set(errors)];
 }
 function observationKey(value){
  return [value.instrumentId,value.observedAt,value.source?.responseSha256?.toLowerCase()].join('|');
 }
 function observationFingerprint(value){
  const copy={...value};
  delete copy.sequence;
  return JSON.stringify(copy);
 }
 function toObservation(record,snapshot,sequence){
  return {
   schema:OBSERVATION_SCHEMA,sequence,
   instrumentId:record.instrumentId,symbol:record.symbol,issuerName:record.issuerName,
   industry:{code:record.industry.code,name:record.industry.name},
   subIndustry:{code:record.subIndustry.code,name:record.subIndustry.name},
   observedAt:record.observedAt,effectiveFrom:null,effectiveTo:null,
   effectiveDateStatus:'NOT_PROVIDED_BY_CAPTURED_CONTRACT',
   source:{
    url:snapshot.source.url,retrievedAt:snapshot.source.retrievedAt,
    sourceUpdatedAt:snapshot.source.sourceUpdatedAt??null,
    responseSha256:snapshot.source.responseSha256.toLowerCase(),
    hashVerificationStatus:'FORMAT_ONLY_NOT_RECOMPUTED'
   },
   sourceStatus:'UNVERIFIED_COMMUNITY_DOCUMENTED_GATEWAY',
   classificationStatus:'OBSERVED_UNVERIFIED',
   issuerIdentityStatus:'INSTRUMENT_ONLY_LEGAL_ISSUER_NOT_VERIFIED',
   securityTypeStatus:'NOT_VERIFIED_BY_FEED_CONTRACT',
   peerEligible:false
  };
 }
 function isLaterObservation(candidate,previous){
  const nextTime=Date.parse(candidate.observedAt),previousTime=Date.parse(previous.observedAt);
  return nextTime>previousTime||(nextTime===previousTime&&candidate.sequence>previous.sequence);
 }
 function classificationChanged(previous,next){
  return previous.industry.code!==next.industry.code||
   previous.industry.name!==next.industry.name||
   previous.subIndustry.code!==next.subIndustry.code||
   previous.subIndustry.name!==next.subIndustry.name;
 }
 function appendSnapshot(ledger,snapshot){
  const ledgerErrors=validateLedger(ledger);
  if(ledgerErrors.length)return fail(ledgerErrors);
  const snapshotErrors=validateSnapshot(snapshot);
  if(snapshotErrors.length)return fail(snapshotErrors);
  const observations=ledger.observations.slice();
  const existingByKey=new Map(observations.map(item=>[observationKey(item),item]));
  const additions=[],changes=[],latestByInstrument=new Map();
  for(const item of observations){
   const previous=latestByInstrument.get(item.instrumentId);
   if(!previous||isLaterObservation(item,previous))latestByInstrument.set(item.instrumentId,item);
  }
  let duplicateCount=0;
  for(const record of snapshot.records){
   const candidate=toObservation(record,snapshot,observations.length+additions.length+1);
   const key=observationKey(candidate);
   const existing=existingByKey.get(key);
   if(existing){
    if(observationFingerprint(existing)!==observationFingerprint(candidate))
     return fail(['CAPTURE_IDENTITY_CONTENT_CONFLICT']);
    duplicateCount++;
    continue;
   }
   if(observations.length+additions.length>=MAX_OBSERVATIONS)
    return fail(['LEDGER_SIZE_LIMIT_EXCEEDED']);
   const previous=latestByInstrument.get(candidate.instrumentId);
   if(previous&&Date.parse(candidate.observedAt)>=Date.parse(previous.observedAt)&&
    classificationChanged(previous,candidate)){
    changes.push({
     instrumentId:candidate.instrumentId,
     previousSequence:previous.sequence,nextSequence:candidate.sequence,
     changeType:'OBSERVED_CLASSIFICATION_CHANGE_NOT_EFFECTIVE_DATE',
     previous:{industry:previous.industry,subIndustry:previous.subIndustry},
     next:{industry:candidate.industry,subIndustry:candidate.subIndustry},
     effectiveDateVerified:false,effectiveFrom:null
    });
   }
   additions.push(candidate);
   existingByKey.set(key,candidate);
   if(!previous||isLaterObservation(candidate,previous))latestByInstrument.set(candidate.instrumentId,candidate);
  }
  const nextLedger={schema:LEDGER_SCHEMA,observations:observations.concat(additions)};
  return {
   status:additions.length?'APPENDED_REVIEW_ONLY':'NO_NEW_OBSERVATIONS',
   ledger:nextLedger,
   counts:{before:observations.length,added:additions.length,duplicates:duplicateCount,after:nextLedger.observations.length},
   observedChanges:changes,
   peerUniverseEligible:false,classificationEffectiveDatesVerified:false,tradingSignalsEnabled:false,
   note:'Append-only observations only. Capture time is not an effective date; source, issuer identity and classification remain unverified.'
  };
 }
 return Object.freeze({
  LEDGER_SCHEMA,OBSERVATION_SCHEMA,SNAPSHOT_SCHEMA,MAX_OBSERVATIONS,MAX_SNAPSHOT_RECORDS,SOURCE_URL,
  createEmptyLedger,validateLedger,validateSnapshot,appendSnapshot
 });
});
