'use strict';
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(root)root.SahambanTseIndustryClassificationV1=api;
})(typeof globalThis!=='undefined'?globalThis:null,function(){
 const SCHEMA='sahamban.tse-industry-snapshot.v1';
 const ADAPTER_VERSION='1.0.0';
 const SOURCE_URL='https://webgw.tse.ir/InstrumentProvider/api/v1/MarketWatch/MarketWatchCash/fa';
 const MAX_ITEMS=10000;
 const ISIN_PATTERN=/^IR[A-Z0-9]{10}$/;
 const HASH_PATTERN=/^[a-f0-9]{64}$/i;
 const ISO_WITH_ZONE=/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d{1,3})?(?:Z|[+-](?:0\d|1\d|2[0-3]):[0-5]\d)$/;
 function isObject(value){
  if(!value||typeof value!=='object'||Array.isArray(value))return false;
  const proto=Object.getPrototypeOf(value);
  return proto===Object.prototype||proto===null;
 }
 function unwrap(value){
  if(isObject(value)&&Object.prototype.hasOwnProperty.call(value,'value')&&
   Object.keys(value).every(key=>key==='value'||key==='state'))return value.value;
  return value;
 }
 function cleanText(value,max=200){
  value=unwrap(value);
  if(typeof value!=='string')return null;
  const text=value.normalize('NFKC').trim().replace(/\s+/g,' ');
  if(!text||text.length>max||/[\u0000-\u001f\u007f]/.test(text))return null;
  return text;
 }
 function normalizeCode(value){
  value=unwrap(value);
  let code;
  if(typeof value==='number'){
   if(!Number.isSafeInteger(value)||value<0)return null;
   code=String(value);
  }else if(typeof value==='string')code=value.trim();
  else return null;
  if(!/^[A-Za-z0-9][A-Za-z0-9._-]{0,39}$/.test(code)||/^0+$/.test(code))return null;
  return code;
 }
 function normalizeInstrumentId(value){
  value=unwrap(value);
  if(typeof value!=='string')return null;
  const id=value.trim().toUpperCase();
  return ISIN_PATTERN.test(id)?id:null;
 }
 function validIsoWithZone(value){
  if(typeof value!=='string'||!ISO_WITH_ZONE.test(value)||!Number.isFinite(Date.parse(value)))return false;
  const match=value.match(/^(\\d{4})-(\\d{2})-(\\d{2})T/);
  if(!match)return false;
  const year=Number(match[1]),month=Number(match[2]),day=Number(match[3]);
  const calendarDate=new Date(Date.UTC(year,month-1,day));
  return calendarDate.getUTCFullYear()===year&&calendarDate.getUTCMonth()===month-1&&calendarDate.getUTCDate()===day;
 }
 function symbolKey(value){
  return value.normalize('NFKC').replace(/[۰-۹]/g,d=>String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
   .replace(/[٠-٩]/g,d=>String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))).replace(/\s+/g,' ').trim().toLocaleUpperCase('en');
 }
 function fail(errors){
  return {status:'INVALID_SNAPSHOT',schema:SCHEMA,errors:[...new Set(errors)],records:[],rejectedRows:[],
   sourceStatus:'UNVERIFIED_COMMUNITY_DOCUMENTED_GATEWAY',
   industryClassificationStatus:'UNVERIFIED',issuerIdentityStatus:'NOT_VERIFIED_LEGAL_ISSUER',
   securityTypeStatus:'NOT_VERIFIED_BY_FEED_CONTRACT',temporalStatus:'OBSERVED_AT_ONLY_NO_EFFECTIVE_DATES',
   peerUniverseEligible:false,entryEligible:false,tradingSignalsEnabled:false};
 }
 function validateProvenance(value){
  const errors=[];
  if(!isObject(value)){return {errors:['PROVENANCE_OBJECT_REQUIRED']};}
  let sourceUrl=null;
  try{
   const url=new URL(value.sourceUrl);
   if(url.protocol!=='https:'||url.hostname!=='webgw.tse.ir'||url.port||url.username||url.password||
    url.pathname!=='/InstrumentProvider/api/v1/MarketWatch/MarketWatchCash/fa'||url.search||url.hash)
    errors.push('UNAPPROVED_SOURCE_URL');
   else sourceUrl=SOURCE_URL;
  }catch{errors.push('UNAPPROVED_SOURCE_URL');}
  if(!validIsoWithZone(value.retrievedAt))errors.push('RETRIEVED_AT_MUST_BE_ISO8601_WITH_TIMEZONE');
  if(value.sourceUpdatedAt!==undefined&&value.sourceUpdatedAt!==null&&!validIsoWithZone(value.sourceUpdatedAt))
   errors.push('SOURCE_UPDATED_AT_MUST_BE_ISO8601_WITH_TIMEZONE');
  if(typeof value.responseSha256!=='string'||!HASH_PATTERN.test(value.responseSha256))
   errors.push('RESPONSE_SHA256_FORMAT_INVALID');
  return {errors,sourceUrl};
 }
 function readOptionalPair(row,idKey,nameKey){
  const id=normalizeCode(row[idKey]),name=cleanText(row[nameKey],200);
  return {id,name,complete:id!==null&&name!==null};
 }
 function normalizeMarketWatchCash(payload,provenance){
  const source=validateProvenance(provenance);
  if(source.errors.length)return fail(source.errors);
  if(!isObject(payload)||!Array.isArray(payload.Items))return fail(['MARKET_WATCH_ITEMS_ARRAY_REQUIRED']);
  if(payload.Items.length===0||payload.Items.length>MAX_ITEMS)return fail(['MARKET_WATCH_ITEM_COUNT_OUT_OF_RANGE']);
  const records=[],rejectedRows=[],seenInstrumentIds=new Set(),warnings=[];
  for(let index=0;index<payload.Items.length;index++){
   const row=payload.Items[index];
   if(!isObject(row)){rejectedRows.push({index,code:'ROW_MUST_BE_OBJECT'});continue;}
   const instrumentId=normalizeInstrumentId(row.instrumentId);
   if(!instrumentId){rejectedRows.push({index,code:'INSTRUMENT_ISIN_INVALID'});continue;}
   if(seenInstrumentIds.has(instrumentId))return fail(['DUPLICATE_INSTRUMENT_ID']);
   seenInstrumentIds.add(instrumentId);
   const symbol=cleanText(row.instrumentName,80);
   const issuerName=cleanText(row.companyNamePersian,200);
   const industryCode=normalizeCode(row.industryid);
   const industryName=cleanText(row.industryname,200);
   const subIndustryCode=normalizeCode(row.industrysubid);
   const subIndustryName=cleanText(row.industrysubname,200);
   const missing=[];
   if(!symbol)missing.push('INSTRUMENT_NAME_INVALID');
   if(!issuerName)missing.push('COMPANY_NAME_INVALID');
   if(!industryCode)missing.push('INDUSTRY_ID_INVALID');
   if(!industryName)missing.push('INDUSTRY_NAME_INVALID');
   if(!subIndustryCode)missing.push('SUBINDUSTRY_ID_INVALID');
   if(!subIndustryName)missing.push('SUBINDUSTRY_NAME_INVALID');
   if(missing.length){for(const code of missing)rejectedRows.push({index,code});continue;}
   const market=readOptionalPair(row,'marketid','marketname');
   const marketType=readOptionalPair(row,'markettypeid','markettypename');
   const state=readOptionalPair(row,'stateid','statename');
   if(!market.complete||!marketType.complete)warnings.push('MARKET_METADATA_INCOMPLETE');
   records.push({
    instrumentId,symbol,issuerName,
    industry:{code:industryCode,name:industryName},
    subIndustry:{code:subIndustryCode,name:subIndustryName},
    market:{id:market.id,name:market.name,typeId:marketType.id,typeName:marketType.name},
    state:{id:state.id,name:state.name},
    observedAt:provenance.retrievedAt,
    effectiveFrom:null,effectiveTo:null,effectiveDateStatus:'NOT_PROVIDED_BY_CAPTURED_CONTRACT',
    issuerIdentityStatus:'INSTRUMENT_ONLY_LEGAL_ISSUER_NOT_VERIFIED',
    securityTypeStatus:'NOT_VERIFIED_BY_FEED_CONTRACT',
    symbolCollision:false,peerEligible:false
   });
  }
  if(records.length===0)return fail(['NO_VALID_INSTRUMENT_ROWS',...rejectedRows.map(row=>row.code)]);
  const symbolCounts=new Map();
  for(const record of records){
   const key=symbolKey(record.symbol);
   symbolCounts.set(key,(symbolCounts.get(key)||0)+1);
  }
  for(const record of records){
   if(symbolCounts.get(symbolKey(record.symbol))>1)record.symbolCollision=true;
  }
  if(records.some(record=>record.symbolCollision))warnings.push('DUPLICATE_SYMBOLS_REQUIRE_INSTRUMENT_LEVEL_REVIEW');
  const uniqueWarnings=[...new Set(warnings)];
  return {
   status:rejectedRows.length?'PARTIAL_NEEDS_REVIEW':
    records.some(record=>record.symbolCollision)?'REVIEW_REQUIRED_SYMBOL_COLLISIONS':'NORMALIZED_REVIEW_ONLY',
   schema:SCHEMA,adapterVersion:ADAPTER_VERSION,
   source:{
    url:source.sourceUrl,retrievedAt:provenance.retrievedAt,
    sourceUpdatedAt:provenance.sourceUpdatedAt??null,
    responseSha256:provenance.responseSha256.toLowerCase(),
    hashVerificationStatus:'FORMAT_ONLY_NOT_RECOMPUTED'
   },
   sourceStatus:'UNVERIFIED_COMMUNITY_DOCUMENTED_GATEWAY',
   industryClassificationStatus:'OBSERVED_UNVERIFIED',
   issuerIdentityStatus:'NOT_VERIFIED_LEGAL_ISSUER',
   securityTypeStatus:'NOT_VERIFIED_BY_FEED_CONTRACT',
   temporalStatus:'OBSERVED_AT_ONLY_NO_EFFECTIVE_DATES',
   counts:{received:payload.Items.length,normalized:records.length,rejected:rejectedRows.length,
    symbolCollisions:records.filter(record=>record.symbolCollision).length},
   records,rejectedRows,warnings:uniqueWarnings,
   peerUniverseEligible:false,entryEligible:false,tradingSignalsEnabled:false,
   note:'This offline adapter normalizes a community-documented MarketWatchCash response only. It does not authenticate the source, prove legal issuer identity or ordinary-share eligibility, establish effective dates, or authorize peer comparison.'
  };
 }
 return Object.freeze({SCHEMA,ADAPTER_VERSION,SOURCE_URL,MAX_ITEMS,normalizeMarketWatchCash});
});
