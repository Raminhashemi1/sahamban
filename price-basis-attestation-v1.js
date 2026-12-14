'use strict';
/*
 * Signed price-basis attestation verifier for Module 3.
 *
 * The production trust registry is intentionally empty until the owner approves
 * an independent attestor and pins its public key. TSETMC payload flags, hashes,
 * caller booleans and browser-supplied status strings are never trust anchors.
 *
 * Envelope:
 * { payload: {schema, policyVersion, keyId, status, symbol, insCode,
 *   marketDate, priceBasis, historySha256, firstDate, lastDate, rowCount,
 *   sourceId, corporateActionCoverage, corporateActionEvidenceSha256,
 *   issuedAt, expiresAt}, signature: base64url(Ed25519 signature) }
 */
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(root)root.SahambanPriceBasisV1=api;
})(typeof globalThis!=='undefined'?globalThis:null,function(){
 const SCHEMA='sahamban.price-basis-attestation.v1';
 const POLICY='sahamban-price-basis-policy-v1';
 const MAX_ROWS=2000,MAX_TTL_MS=7*24*60*60*1000;
 const BASES=new Set(['RAW_UNADJUSTED','ADJUSTED_CAPITAL_ONLY','ADJUSTED_CAPITAL_AND_DIVIDENDS']);
 const PAYLOAD_KEYS=[
  'schema','policyVersion','keyId','status','symbol','insCode','marketDate',
  'priceBasis','historySha256','firstDate','lastDate','rowCount','sourceId',
  'corporateActionCoverage','corporateActionEvidenceSha256','issuedAt','expiresAt'
 ].sort();
 // Do not add a key without documented owner approval and independent key custody.
 const TRUSTED_KEYS=Object.freeze({});
 const fail=reason=>Object.freeze({ok:false,reason,code:reason});
 const plain=x=>!!x&&typeof x==='object'&&!Array.isArray(x)&&
  (Object.getPrototypeOf(x)===Object.prototype||Object.getPrototypeOf(x)===null);
 function canonicalize(value){
  if(value===null||typeof value==='string'||typeof value==='boolean')return JSON.stringify(value);
  if(typeof value==='number'){if(!Number.isFinite(value))throw Error('NON_CANONICAL_NUMBER');return JSON.stringify(value);}
  if(Array.isArray(value))return '['+value.map(canonicalize).join(',')+']';
  if(!plain(value))throw Error('NON_CANONICAL_OBJECT');
  const keys=Object.keys(value).sort();
  if(keys.some(k=>value[k]===undefined))throw Error('UNDEFINED_CANONICAL_FIELD');
  return '{'+keys.map(k=>JSON.stringify(k)+':'+canonicalize(value[k])).join(',')+'}';
 }
 function validDay(s){
  if(typeof s!=='string'||!/^\\d{8}$/.test(s))return false;
  const y=+s.slice(0,4),m=+s.slice(4,6),d=+s.slice(6,8),x=new Date(Date.UTC(y,m-1,d));
  return y>=1900&&x.getUTCFullYear()===y&&x.getUTCMonth()+1===m&&x.getUTCDate()===d;
 }
 function parseTime(s){
  if(typeof s!=='string'||!/^\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}:\\d{2}\\.\\d{3}Z$/.test(s))return null;
  const t=Date.parse(s);return Number.isFinite(t)&&new Date(t).toISOString()===s?t:null;
 }
 function b64urlBytes(s){
  if(typeof s!=='string'||! /^[A-Za-z0-9_-]+$/.test(s))return null;
  try{
   const base64=s.replace(/-/g,'+').replace(/_/g,'/')+'='.repeat((4-s.length%4)%4);
   if(typeof atob==='function')return Uint8Array.from(atob(base64),c=>c.charCodeAt(0));
   if(typeof Buffer!=='undefined')return new Uint8Array(Buffer.from(base64,'base64'));
  }catch(_){}
  return null;
 }
 function normalizeHistory(history){
  if(!Array.isArray(history)||history.length<60||history.length>MAX_ROWS)throw Error('HISTORY_LENGTH_INVALID');
  let previous='';
  return history.map(row=>{
   if(!plain(row))throw Error('HISTORY_ROW_INVALID');
   const allowed=['date','close','tradedValue','tradeCount','tradeVolume','tradeActivity'];
   if(Object.keys(row).some(k=>!allowed.includes(k)))throw Error('HISTORY_ROW_FIELD_UNSUPPORTED');
   if(!validDay(row.date)||row.date<=previous||!Number.isSafeInteger(row.close)||row.close<=0)
    throw Error('HISTORY_DATE_OR_CLOSE_INVALID');
   previous=row.date;
   const out={date:row.date,close:row.close};
   for(const k of ['tradedValue','tradeCount','tradeVolume']){
    if(Object.hasOwn(row,k)){
     const v=row[k];
     if(v!==null&&(!Number.isSafeInteger(v)||v<0))throw Error('HISTORY_ACTIVITY_VALUE_INVALID');
     out[k]=v;
    }
   }
   if(Object.hasOwn(row,'tradeActivity')){
    if(!['TRADED','NO_TRADE','UNKNOWN'].includes(row.tradeActivity))throw Error('HISTORY_ACTIVITY_INVALID');
    out.tradeActivity=row.tradeActivity;
   }
   return out;
  });
 }
 function bytesToHex(bytes){return Array.from(bytes,x=>x.toString(16).padStart(2,'0')).join('');}
 async function sha256(text,subtle){
  const digest=await subtle.digest('SHA-256',new TextEncoder().encode(text));
  return bytesToHex(new Uint8Array(digest));
 }
 function createVerifier({trustedKeys=TRUSTED_KEYS,subtle=globalThis.crypto?.subtle,now=()=>Date.now()}={}){
  async function verify(quote){
   try{
    if(!Object.keys(trustedKeys||{}).length)return fail('TRUST_ANCHOR_NOT_CONFIGURED');
    if(!subtle||typeof subtle.importKey!=='function'||typeof subtle.verify!=='function')return fail('WEBCRYPTO_UNAVAILABLE');
    if(!plain(quote)||typeof quote.symbol!=='string'||!quote.symbol.trim()||
       !/^\\d{8,25}$/.test(String(quote.insCode??''))||!validDay(quote.marketDate))return fail('QUOTE_IDENTITY_INVALID');
    const envelope=quote.historyPriceBasisAttestation;
    if(!plain(envelope)||!plain(envelope.payload)||typeof envelope.signature!=='string')return fail('ATTESTATION_MISSING');
    const p=envelope.payload;
    if(Object.keys(p).sort().join('|')!==PAYLOAD_KEYS.join('|'))return fail('ATTESTATION_SCHEMA_INVALID');
    if(p.schema!==SCHEMA||p.policyVersion!==POLICY||p.status!=='ATTESTED')return fail('ATTESTATION_POLICY_INVALID');
    if(typeof p.keyId!=='string'||!p.keyId||typeof p.sourceId!=='string'||!p.sourceId.trim())return fail('ATTESTATION_ISSUER_INVALID');
    if(p.symbol!==quote.symbol||p.insCode!==String(quote.insCode)||p.marketDate!==quote.marketDate)return fail('ATTESTATION_QUOTE_BINDING_MISMATCH');
    if(!BASES.has(p.priceBasis)||quote.historyPriceBasis!==p.priceBasis)return fail('PRICE_BASIS_MISMATCH');
    if(!validDay(p.firstDate)||!validDay(p.lastDate)||p.firstDate>=p.lastDate||
       !Number.isSafeInteger(p.rowCount)||p.rowCount<60||p.rowCount>MAX_ROWS)return fail('ATTESTATION_COVERAGE_INVALID');
    if(p.corporateActionCoverage!=='COMPLETE'&&
       !(p.priceBasis==='RAW_UNADJUSTED'&&p.corporateActionCoverage==='NOT_APPLICABLE'))return fail('CORPORATE_ACTION_COVERAGE_INCOMPLETE');
    if(!/^[a-f0-9]{64}$/.test(p.corporateActionEvidenceSha256)||!/^[a-f0-9]{64}$/.test(p.historySha256))return fail('ATTESTATION_DIGEST_INVALID');
    const issued=parseTime(p.issuedAt),expires=parseTime(p.expiresAt),current=now();
    if(issued===null||expires===null||!Number.isFinite(current)||issued>current||expires<=current||
       expires<=issued||expires-issued>MAX_TTL_MS)return fail('ATTESTATION_TIME_INVALID');
    const rows=normalizeHistory(quote.history);
    if(rows.length!==p.rowCount||rows[0].date!==p.firstDate||rows.at(-1).date!==p.lastDate||
       rows.at(-1).date!==quote.marketDate)return fail('ATTESTATION_HISTORY_COVERAGE_MISMATCH');
    const digest=await sha256(canonicalize(rows),subtle);
    if(digest!==p.historySha256)return fail('ATTESTATION_HISTORY_DIGEST_MISMATCH');
    const keyValue=trustedKeys?.[p.keyId];
    const rawKey=b64urlBytes(keyValue),signature=b64urlBytes(envelope.signature);
    if(!rawKey||rawKey.length!==32||!signature||signature.length!==64)return fail('ATTESTATION_KEY_OR_SIGNATURE_INVALID');
    const key=await subtle.importKey('raw',rawKey,{name:'Ed25519'},false,['verify']);
    const valid=await subtle.verify({name:'Ed25519'},key,signature,new TextEncoder().encode(canonicalize(p)));
    if(!valid)return fail('ATTESTATION_SIGNATURE_INVALID');
    return Object.freeze({ok:true,code:'PRICE_BASIS_ATTESTED',keyId:p.keyId,sourceId:p.sourceId,
     priceBasis:p.priceBasis,marketDate:p.marketDate,historySha256:digest,
     corporateActionCoverage:p.corporateActionCoverage,expiresAt:p.expiresAt});
   }catch(error){return fail(error?.message||'ATTESTATION_VERIFICATION_FAILED');}
  }
  return Object.freeze({verify});
 }
 function attachPack(quotes,pack){
  if(!Array.isArray(quotes)||quotes.length>100||!plain(pack)||
     pack.schema!=='sahamban.price-basis-attestation-pack.v1'||
     !Array.isArray(pack.attestations)||!pack.attestations.length||pack.attestations.length>100)
   throw Error('ATTESTATION_PACK_SCHEMA_INVALID');
  const available=new Map();
  for(const quote of quotes){
   if(!plain(quote)||typeof quote.symbol!=='string')throw Error('QUOTE_IDENTITY_INVALID');
   if(!/^\\d{8,25}$/.test(String(quote.insCode??'')))continue;
   const key=quote.symbol+'\\0'+quote.insCode;
   if(available.has(key))throw Error('QUOTE_IDENTITY_DUPLICATE');
   available.set(key,quote);
  }
  const supplied=new Map();
  for(const item of pack.attestations){
   if(!plain(item)||typeof item.symbol!=='string'||!/^\\d{8,25}$/.test(String(item.insCode??''))||
      !plain(item.attestation)||!plain(item.attestation.payload)||typeof item.attestation.signature!=='string')
    throw Error('ATTESTATION_PACK_ENTRY_INVALID');
   const key=item.symbol+'\\0'+item.insCode;
   if(supplied.has(key))throw Error('ATTESTATION_PACK_DUPLICATE_ENTRY');
   if(!available.has(key))throw Error('ATTESTATION_PACK_UNKNOWN_QUOTE');
   if(item.attestation.payload.symbol!==item.symbol||String(item.attestation.payload.insCode)!==item.insCode)
    throw Error('ATTESTATION_PACK_IDENTITY_MISMATCH');
   supplied.set(key,item.attestation);
  }
  return quotes.map(quote=>{
   const attestation=supplied.get(quote.symbol+'\\0'+quote.insCode);
   if(!attestation)return quote;
   return {...quote,historyPriceBasis:attestation.payload.priceBasis,
    historyPriceBasisAttestation:attestation};
  });
 }
 const production=createVerifier({trustedKeys:TRUSTED_KEYS});
 return Object.freeze({
  schema:SCHEMA,policyVersion:POLICY,trustStatus:Object.keys(TRUSTED_KEYS).length?'CONFIGURED':'TRUST_ANCHOR_NOT_CONFIGURED',
  trustedKeyIds:Object.freeze(Object.keys(TRUSTED_KEYS)),verify:production.verify,createVerifier,attachPack,
  canonicalize,normalizeHistory
 });
});
