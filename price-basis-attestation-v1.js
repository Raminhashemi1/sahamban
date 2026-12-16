'use strict';
/*
 * Browser-side verifier for the exact envelope emitted by price-basis-attestor-v1.js.
 * No production key is embedded. The app reads the owner-approved public trust
 * registry from the same-origin config file and fails closed if it is absent.
 */
(function(root,factory){
 const api=factory(root);
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(root)root.SahambanPriceBasisAttestationV1=api;
})(typeof globalThis!=='undefined'?globalThis:null,function(root){
 const ENVELOPE_SCHEMA='sahamban.price-basis-attestation.v1';
 const PAYLOAD_SCHEMA='sahamban.price-basis-payload.v1';
 const PACK_SCHEMA='sahamban.price-basis-attestation-pack.v1';
 const TRUST_SCHEMA='sahamban.price-basis-trust-anchors.v1';
 const PUBLIC_KEY_PEM=/^-----BEGIN PUBLIC KEY-----\r?\n(?:[A-Za-z0-9+/]{1,64}\r?\n)*[A-Za-z0-9+/]{1,63}={0,2}\r?\n-----END PUBLIC KEY-----\r?\n?$/;
 const PRICE_BASIS='TSETMC_ADJUSTED_PRICES_1';
 const RATIO_TOLERANCE=1e-10;
 const EVENT_TYPES=new Set(['CAPITAL_INCREASE','CASH_DIVIDEND']);
 const TSETMC_SOURCES=new Set(['TSETMC_PRICE_ADJUST_LIST','TSETMC_INSTRUMENT_SHARE_CHANGE']);
 const EMPTY_REGISTRY=Object.freeze({
  schema:TRUST_SCHEMA,status:'NOT_CONFIGURED',
  policy:'No production attestor is trusted until the project owner approves the public key fingerprint out of band.',
  algorithm:'Ed25519',keys:Object.freeze([])
 });
 const fail=(reason,status='REJECTED')=>Object.freeze({status,verified:false,reason,code:reason});
 const plain=value=>{
  if(value===null||typeof value!=='object'||Array.isArray(value))return false;
  const proto=Object.getPrototypeOf(value);
  return proto===Object.prototype||proto===null;
 };
 function exactKeys(value,expected,code){
  if(!plain(value))throw Error(code);
  const actual=Object.keys(value).sort(),wanted=[...expected].sort();
  if(actual.length!==wanted.length||actual.some((key,index)=>key!==wanted[index]))throw Error(code);
 }
 function canonicalize(value,seen=new Set()){
  if(value===null||typeof value==='string'||typeof value==='boolean')return JSON.stringify(value);
  if(typeof value==='number'){
   if(!Number.isFinite(value))throw Error('NON_FINITE_CANONICAL_NUMBER');
   return JSON.stringify(value);
  }
  if(Array.isArray(value)){
   if(seen.has(value))throw Error('CYCLIC_CANONICAL_VALUE');
   seen.add(value);
   const result='['+value.map(item=>canonicalize(item,seen)).join(',')+']';
   seen.delete(value);return result;
  }
  if(plain(value)){
   if(seen.has(value))throw Error('CYCLIC_CANONICAL_VALUE');
   seen.add(value);
   const keys=Object.keys(value).sort();
   const result='{'+keys.map(key=>{
    if(value[key]===undefined)throw Error('UNDEFINED_CANONICAL_VALUE');
    return JSON.stringify(key)+':'+canonicalize(value[key],seen);
   }).join(',')+'}';
   seen.delete(value);return result;
  }
  throw Error('UNSUPPORTED_CANONICAL_VALUE');
 }
 function validDate(value){
  const text=String(value??'');
  if(!/^\d{8}$/.test(text))return false;
  const year=Number(text.slice(0,4)),month=Number(text.slice(4,6)),day=Number(text.slice(6,8));
  const date=new Date(Date.UTC(year,month-1,day));
  return date.getUTCFullYear()===year&&date.getUTCMonth()+1===month&&date.getUTCDate()===day;
 }
 function validDateTime(value){
  return typeof value==='string'&&value.length<=64&&
   /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?(?:Z|[+-]\d{2}:\d{2})$/.test(value)&&
   Number.isFinite(Date.parse(value));
 }
 const normalizeSymbol=value=>String(value??'').normalize('NFKC')
  .replace(/[\s\u200c\u200e\u200f\ufeff]/g,'').replace(/ي/g,'ی').replace(/ك/g,'ک').toUpperCase();
 const normalizeIdentity=value=>String(value??'').normalize('NFKC')
  .replace(/[\s\u200c\u200e\u200f\ufeff]/g,'').replace(/ي/g,'ی').replace(/ك/g,'ک').toLowerCase();
 function safeCodalUrl(raw){
  if(typeof raw!=='string'||raw.length>2048||!raw.startsWith('https://')||/[\s\\\u0000-\u001f\u007f]/.test(raw))
   throw Error('ATTESTATION_CODAL_URL_INVALID');
  let url;try{url=new URL(raw);}catch(_){throw Error('ATTESTATION_CODAL_URL_INVALID');}
  const host=url.hostname.toLowerCase(),reportHost=host==='codal.ir'||host==='www.codal.ir';
  const reportPath=/^\/Reports\//i.test(url.pathname)||/^\/DownloadFile\.aspx$/i.test(url.pathname);
  const excelPath=host==='excel.codal.ir'&&/^\/service\/Excel\/GetAll\/[A-Za-z0-9%=_-]{8,256}\/\d{1,3}$/i.test(url.pathname);
  const report=reportHost&&reportPath&&url.searchParams.size>0;
  const excel=excelPath&&url.searchParams.size===0;
  if(url.protocol!=='https:'||!['codal.ir','www.codal.ir','excel.codal.ir'].includes(host)||
     url.username||url.password||url.port||url.hash||(!report&&!excel))
   throw Error('ATTESTATION_CODAL_URL_INVALID');
  return url.href;
 }
 function decodeBase64(value){
  if(typeof value!=='string'||!value||value.length%4!==0||
     !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(value))return null;
  try{
   const binary=typeof atob==='function'?atob(value):
    (typeof Buffer!=='undefined'?Buffer.from(value,'base64').toString('binary'):null);
   if(binary===null)return null;
   const bytes=Uint8Array.from(binary,char=>char.charCodeAt(0));
   return bytes;
  }catch(_){return null;}
 }
 function pemBytes(value){
  if(typeof value!=='string'||value.length>4096||!PUBLIC_KEY_PEM.test(value))return null;
  const body=value.replace(/-----BEGIN PUBLIC KEY-----|-----END PUBLIC KEY-----|\s+/g,'');
  return decodeBase64(body);
 }
 function hex(bytes){return Array.from(bytes,value=>value.toString(16).padStart(2,'0')).join('');}
 async function sha256(value,subtle){
  const bytes=typeof value==='string'?new TextEncoder().encode(value):
   value instanceof Uint8Array?value:new TextEncoder().encode(canonicalize(value));
  return hex(new Uint8Array(await subtle.digest('SHA-256',bytes)));
 }
 function calculateDocumentedRatio(calculation){
  if(!plain(calculation)||typeof calculation.method!=='string'||!calculation.method.trim()||
     calculation.method.length>120||calculation.independentlyRecomputed!==true||!plain(calculation.inputs))
   throw Error('INDEPENDENT_CALCULATION_EVIDENCE_REQUIRED');
  const input=calculation.inputs,numerator=input.numerator,denominator=input.denominator;
  if(!Number.isFinite(numerator)||numerator<=0||!Number.isFinite(denominator)||denominator<=0||
     typeof input.numeratorEvidence!=='string'||!input.numeratorEvidence.trim()||
     typeof input.denominatorEvidence!=='string'||!input.denominatorEvidence.trim()||
     typeof input.codalSymbol!=='string'||!normalizeSymbol(input.codalSymbol)||
     typeof input.codalIssuerIdentity!=='string'||!normalizeIdentity(input.codalIssuerIdentity)||
     !/^\d{1,20}$/.test(String(input.codalTracingNo??''))||!validDate(input.codalEffectiveDate)||
     !TSETMC_SOURCES.has(input.tsetmcSource))
   throw Error('INDEPENDENT_CALCULATION_INPUTS_INVALID');
  const ratio=numerator/denominator;
  if(!Number.isFinite(ratio)||ratio<=0||ratio>1000)throw Error('INDEPENDENT_CALCULATED_RATIO_OUT_OF_RANGE');
  if(!Number.isFinite(calculation.outputRatio)||calculation.outputRatio<=0||
     Math.abs(calculation.outputRatio-ratio)>RATIO_TOLERANCE)
   throw Error('INDEPENDENT_CALCULATION_RESULT_MISMATCH');
  return ratio;
 }
 function validateDocument(doc){
  exactKeys(doc,['tracingNo','originalUrl','retrievedAt','sha256','originVerified'],'ATTESTATION_SOURCE_DOCUMENT_INVALID');
  if(!/^\d{1,20}$/.test(String(doc.tracingNo??''))||
     !/^[a-f0-9]{64}$/.test(String(doc.sha256??''))||doc.originVerified!==true||
     !validDateTime(doc.retrievedAt))throw Error('ATTESTATION_SOURCE_DOCUMENT_INVALID');
  return {tracingNo:String(doc.tracingNo),originalUrl:safeCodalUrl(doc.originalUrl),
   retrievedAt:doc.retrievedAt,sha256:String(doc.sha256),originVerified:true};
 }
 function validatePayloadShape(payload){
  exactKeys(payload,['schema','attestationId','issuer','policyVersion','issuedAt','instrument','historyRange',
   'priceBasis','events','sourceDocuments','reconciliation','review'],'ATTESTATION_PAYLOAD_INVALID');
  if(payload.schema!==PAYLOAD_SCHEMA||typeof payload.attestationId!=='string'||
     payload.attestationId.length<12||payload.attestationId.length>128||
     typeof payload.issuer!=='string'||payload.issuer.trim().length<3||payload.issuer.length>160||
     typeof payload.policyVersion!=='string'||!payload.policyVersion.trim()||payload.policyVersion.length>64||
     !validDateTime(payload.issuedAt)||payload.priceBasis!==PRICE_BASIS)
   throw Error('ATTESTATION_PAYLOAD_INVALID');
  const instrument=payload.instrument;
  exactKeys(instrument,['insCode','symbol','issuerIdentity'],'ATTESTATION_INSTRUMENT_INVALID');
  if(!/^\d{8,25}$/.test(String(instrument.insCode??''))||
     typeof instrument.symbol!=='string'||!normalizeSymbol(instrument.symbol)||instrument.symbol.length>64||
     typeof instrument.issuerIdentity!=='string'||!instrument.issuerIdentity.trim()||instrument.issuerIdentity.length>160)
   throw Error('ATTESTATION_INSTRUMENT_INVALID');
  const range=payload.historyRange;
  exactKeys(range,['from','to','rowCount','rawSeriesSha256','totalReturnSeriesSha256','capitalOnlySeriesSha256'],'ATTESTATION_HISTORY_RANGE_INVALID');
  if(!validDate(range.from)||!validDate(range.to)||range.to<range.from||
     !Number.isSafeInteger(range.rowCount)||range.rowCount<1||
     !/^[a-f0-9]{64}$/.test(String(range.rawSeriesSha256??''))||
     !/^[a-f0-9]{64}$/.test(String(range.totalReturnSeriesSha256??''))||
     !/^[a-f0-9]{64}$/.test(String(range.capitalOnlySeriesSha256??'')))
   throw Error('ATTESTATION_HISTORY_RANGE_INVALID');
  if(!Array.isArray(payload.sourceDocuments)||payload.sourceDocuments.length<1||payload.sourceDocuments.length>100)
   throw Error('ATTESTATION_SOURCE_DOCUMENTS_MISSING');
  const docs=payload.sourceDocuments.map(validateDocument);
  const docsByTracing=new Map(docs.map(doc=>[doc.tracingNo,doc]));
  if(docsByTracing.size!==docs.length)throw Error('DUPLICATE_CODAL_TRACING_NO');
  if(!Array.isArray(payload.events)||payload.events.length<1||payload.events.length>500)
   throw Error('ATTESTATION_EVENTS_MISSING');
  const referenced=new Set();
  for(const event of payload.events){
   exactKeys(event,['eventId','type','effectiveDate','codalTracingNo','documentSha256','pageReferences','calculation'],'ATTESTATION_EVENT_INVALID');
   exactKeys(event.calculation,['method','inputs','outputRatio','independentlyRecomputed'],'ATTESTATION_EVENT_INVALID');
   if(typeof event.eventId!=='string'||!event.eventId.trim()||event.eventId.length>128||
      !EVENT_TYPES.has(event.type)||!validDate(event.effectiveDate)||
      !/^\d{1,20}$/.test(String(event.codalTracingNo??''))||
      !/^[a-f0-9]{64}$/.test(String(event.documentSha256??''))||
      !Array.isArray(event.pageReferences)||event.pageReferences.length<1||
      event.pageReferences.some(ref=>typeof ref!=='string'||!ref.trim()||ref.length>80))
    throw Error('ATTESTATION_EVENT_INVALID');
   const doc=docsByTracing.get(String(event.codalTracingNo));
   if(!doc||doc.sha256!==event.documentSha256)throw Error('ATTESTATION_EVENT_DOCUMENT_BINDING_INVALID');
   referenced.add(String(event.codalTracingNo));
   calculateDocumentedRatio(event.calculation);
  }
  if(referenced.size!==docs.length||docs.some(doc=>!referenced.has(doc.tracingNo)))
   throw Error('UNREFERENCED_CODAL_DOCUMENT');
  const reconciliation=payload.reconciliation;
  exactKeys(reconciliation,['allEventsCovered','unresolvedOverlaps','missingDocuments','oracleVersion','result'],'ATTESTATION_RECONCILIATION_INVALID');
  if(reconciliation.allEventsCovered!==true||reconciliation.unresolvedOverlaps!==0||
     reconciliation.missingDocuments!==0||typeof reconciliation.oracleVersion!=='string'||
     !reconciliation.oracleVersion.trim()||reconciliation.oracleVersion.length>64||
     reconciliation.result!=='PRICE_BASIS_RECONCILED_FOR_REVIEW')
   throw Error('ATTESTATION_RECONCILIATION_INVALID');
  const review=payload.review;
  exactKeys(review,['reviewerIdentity','independentOfDataProvider','reviewedAt','approved'],'ATTESTATION_INDEPENDENT_REVIEW_INVALID');
  if(typeof review.reviewerIdentity!=='string'||review.reviewerIdentity.trim().length<3||
     review.reviewerIdentity.length>160||review.independentOfDataProvider!==true||
     review.approved!==true||!validDateTime(review.reviewedAt))
   throw Error('ATTESTATION_INDEPENDENT_REVIEW_INVALID');
  return true;
 }
 function validateSeries(quote){
  if(!plain(quote)||quote.priceBasisStatus!=='THREE_MODE_FETCHED_FOR_REVIEW'||
     !plain(quote.priceBasisEvidence)||!plain(quote.priceBasisEvidence.instrument)||
     !plain(quote.priceBasisEvidence.events)||!plain(quote.priceBasisSeries))
   throw Error('TSETMC_THREE_MODE_EVIDENCE_REQUIRED');
  const streams=quote.priceBasisEvidence.events,series=quote.priceBasisSeries;
  if(streams.totalReturnAvailable!==true||!Array.isArray(streams.overlaps)||
     streams.overlaps.length!==0||Number(streams.overlapCount??streams.overlaps.length)!==0)
   throw Error('UNRESOLVED_TSETMC_OVERLAP');
  const raw=series.raw,total=series.totalReturnCandidate,capital=series.capitalOnlyAdjusted;
  if(![raw,total,capital].every(list=>Array.isArray(list)&&list.length>0&&list.length<=10000))
   throw Error('TSETMC_THREE_MODE_SERIES_INCOMPLETE');
  const dates=raw.map(row=>row?.date);
  if(dates.some((date,index)=>!validDate(date)||(index>0&&date<=dates[index-1])))
   throw Error('TSETMC_RAW_SERIES_DATE_INVALID');
  for(const list of [raw,total,capital]){
   if(list.length!==raw.length||list.some((row,index)=>row?.date!==dates[index]||
      !Number.isFinite(row?.close)||row.close<=0))
    throw Error('TSETMC_THREE_MODE_COVERAGE_MISMATCH');
  }
  if(!Array.isArray(streams.priceAdjustmentsInRange)||!Array.isArray(streams.shareChangesInRange))
   throw Error('TSETMC_EVENT_STREAMS_MISSING');
  for(const [source,list] of [
   ['TSETMC_PRICE_ADJUST_LIST',streams.priceAdjustmentsInRange],
   ['TSETMC_INSTRUMENT_SHARE_CHANGE',streams.shareChangesInRange]
  ]){
   const seen=new Set();
   for(const item of list){
    if(!plain(item)||!validDate(item.date)||item.date<dates[0]||item.date>dates.at(-1)||
       !Number.isFinite(item.ratio)||item.ratio<=0||item.ratio>1000||
       (item.source&&item.source!==source))throw Error('TSETMC_EVENT_STREAM_ROW_INVALID');
    if(seen.has(item.date))throw Error('TSETMC_EVENT_STREAM_DUPLICATE_DATE');
    seen.add(item.date);
   }
  }
  if(!validDate(quote.marketDate)||quote.marketDate!==dates.at(-1))
   throw Error('TSETMC_MARKET_DATE_MISMATCH');
  if(!Array.isArray(quote.history)||quote.history.length!==total.length||
     quote.history.some((row,index)=>!plain(row)||Object.keys(row).sort().join('|')!=='close|date'||
      row.date!==total[index].date||row.close!==total[index].close))
   throw Error('DECISION_HISTORY_NOT_ATTESTED_TOTAL_RETURN_SERIES');
  return {raw,total,capital,dates,streams};
 }
 function reconcileEvents(quote,reviewedEvents,streams){
  const instrument=quote.priceBasisEvidence.instrument;
  const issuer=String(instrument.name??instrument.issuerIdentity??'').trim();
  if(!issuer)throw Error('TSETMC_ISSUER_IDENTITY_MISSING');
  const available=[
   ...streams.priceAdjustmentsInRange.map(event=>({...event,stream:'TSETMC_PRICE_ADJUST_LIST'})),
   ...streams.shareChangesInRange.map(event=>({...event,stream:'TSETMC_INSTRUMENT_SHARE_CHANGE'}))
  ];
  const used=new Set();
  for(const event of reviewedEvents){
   const ratio=calculateDocumentedRatio(event.calculation),input=event.calculation.inputs;
   if(normalizeSymbol(input.codalSymbol)!==normalizeSymbol(quote.symbol)||
      normalizeIdentity(input.codalIssuerIdentity)!==normalizeIdentity(issuer))
    throw Error('CODAL_ISSUER_OR_SYMBOL_MISMATCH');
   if(String(input.codalTracingNo)!==String(event.codalTracingNo)||input.codalEffectiveDate!==event.effectiveDate)
    throw Error('CODAL_EVENT_IDENTITY_MISMATCH');
   const source=input.tsetmcSource;
   const matches=available.map((item,index)=>({item,index})).filter(({item,index})=>
    !used.has(index)&&item.stream===source&&item.date===event.effectiveDate);
   if(matches.length!==1)throw Error(matches.length?'TSETMC_EVENT_MATCH_AMBIGUOUS':'TSETMC_EVENT_NOT_MATCHED');
   if(Math.abs(matches[0].item.ratio-ratio)>RATIO_TOLERANCE)
    throw Error('TSETMC_EVENT_RATIO_MISMATCH');
   used.add(matches[0].index);
  }
  if(used.size!==available.length)throw Error('TSETMC_EVENT_COVERAGE_INCOMPLETE');
  return true;
 }
 function validateRegistry(registry){
  exactKeys(registry,['schema','status','policy','algorithm','keys'],'TRUST_REGISTRY_INVALID');
  if(registry.schema!==TRUST_SCHEMA||registry.algorithm!=='Ed25519'||
     typeof registry.policy!=='string'||registry.policy.trim().length<20||registry.policy.length>2000||
     !Array.isArray(registry.keys)||registry.keys.length>100)
   throw Error('TRUST_REGISTRY_INVALID');
  if(registry.status==='NOT_CONFIGURED'){
   if(registry.keys.length!==0)throw Error('TRUST_REGISTRY_INVALID');
   return false;
  }
  if(registry.status!=='CONFIGURED'||registry.keys.length===0)
   throw Error('TRUST_REGISTRY_INVALID');
  const ids=new Set();
  for(const key of registry.keys){
   exactKeys(key,['keyId','algorithm','publicKeyPem','fingerprintSha256','status',
    'validFrom','validUntil','revokedAt','scope'],'TRUST_KEY_RECORD_INVALID');
   if(typeof key.keyId!=='string'||!/^[A-Za-z0-9._:-]{8,128}$/.test(key.keyId)||
      ids.has(key.keyId)||key.algorithm!=='Ed25519'||
      typeof key.publicKeyPem!=='string'||key.publicKeyPem.length<80||key.publicKeyPem.length>4096||
      !PUBLIC_KEY_PEM.test(key.publicKeyPem)||
      !/^[a-f0-9]{64}$/.test(String(key.fingerprintSha256??''))||
      !['ACTIVE','REVOKED','RETIRED'].includes(key.status)||
      !validDateTime(key.validFrom)||!validDateTime(key.validUntil)||
      Date.parse(key.validUntil)<=Date.parse(key.validFrom)||
      !(key.revokedAt===null||validDateTime(key.revokedAt)))
    throw Error('TRUST_KEY_RECORD_INVALID');
   if((key.status==='ACTIVE'&&key.revokedAt!==null)||
      (key.status==='REVOKED'&&key.revokedAt===null))
    throw Error('TRUST_KEY_REVOCATION_STATE_INVALID');
   exactKeys(key.scope,['symbols','insCodes'],'TRUST_KEY_SCOPE_INVALID');
   if(!Array.isArray(key.scope.symbols)||key.scope.symbols.length<1||key.scope.symbols.length>100||
      !Array.isArray(key.scope.insCodes)||key.scope.insCodes.length<1||key.scope.insCodes.length>100||
      key.scope.symbols.length!==key.scope.insCodes.length||
      key.scope.symbols.some(value=>typeof value!=='string'||!value.trim()||value.length>64)||
      key.scope.insCodes.some(value=>typeof value!=='string'||!/^\d{8,25}$/.test(value))||
      new Set(key.scope.symbols.map(normalizeSymbol)).size!==key.scope.symbols.length||
      new Set(key.scope.insCodes).size!==key.scope.insCodes.length)
    throw Error('TRUST_KEY_SCOPE_INVALID');
   ids.add(key.keyId);
  }
  return true;
 }
 function createVerifier({trustRegistry=EMPTY_REGISTRY,subtle=root?.crypto?.subtle,now=()=>Date.now()}={}){
  async function verify(quote){
   try{
    const envelope=quote?.priceBasisAttestation;
    exactKeys(envelope,['schema','algorithm','keyId','payload','signature'],'ATTESTATION_ENVELOPE_INVALID');
    if(envelope.schema!==ENVELOPE_SCHEMA||envelope.algorithm!=='Ed25519'||
       typeof envelope.keyId!=='string'||!/^[A-Za-z0-9._:-]{8,128}$/.test(envelope.keyId)||
       typeof envelope.signature!=='string')throw Error('ATTESTATION_ENVELOPE_INVALID');
    validatePayloadShape(envelope.payload);
    if(!validateRegistry(trustRegistry))return fail('TRUST_REGISTRY_NOT_CONFIGURED','NOT_CONFIGURED');
    if(!subtle||typeof subtle.importKey!=='function'||typeof subtle.verify!=='function'||
       typeof subtle.digest!=='function')return fail('WEBCRYPTO_ED25519_UNAVAILABLE');
    const matches=trustRegistry.keys.filter(key=>key?.keyId===envelope.keyId);
    if(matches.length!==1)throw Error(matches.length?'TRUST_KEY_ID_AMBIGUOUS':'TRUST_KEY_NOT_FOUND');
    const trusted=matches[0];
    if(trusted.algorithm!=='Ed25519'||trusted.status!=='ACTIVE'||trusted.revokedAt)
     throw Error('TRUST_KEY_NOT_ACTIVE');
    if(!validDateTime(trusted.validFrom)||!validDateTime(trusted.validUntil))
     throw Error('TRUST_KEY_VALIDITY_INVALID');
    const nowValue=typeof now==='function'?now():now;
    const nowMs=nowValue instanceof Date?nowValue.getTime():Number(nowValue);
    if(!Number.isFinite(nowMs)||nowMs<Date.parse(trusted.validFrom)||nowMs>Date.parse(trusted.validUntil))
     throw Error('TRUST_KEY_OUTSIDE_VALIDITY_WINDOW');
    const scope=trusted.scope;
    const scopedIndex=plain(scope)&&Array.isArray(scope.symbols)
     ?scope.symbols.findIndex(symbol=>normalizeSymbol(symbol)===normalizeSymbol(envelope.payload.instrument.symbol)):-1;
    if(!plain(scope)||!Array.isArray(scope.symbols)||!Array.isArray(scope.insCodes)||
       scopedIndex<0||scope.insCodes[scopedIndex]!==envelope.payload.instrument.insCode)
     throw Error('TRUST_KEY_SCOPE_MISMATCH');
    const publicDer=pemBytes(trusted.publicKeyPem);
    const signature=decodeBase64(envelope.signature);
    if(!publicDer||!signature||signature.length!==64)throw Error('ATTESTATION_SIGNATURE_ENCODING_INVALID');
    const publicKey=await subtle.importKey('spki',publicDer,{name:'Ed25519'},false,['verify']);
    const fingerprint=await sha256(publicDer,subtle);
    if(!/^[a-f0-9]{64}$/.test(String(trusted.fingerprintSha256??''))||
       fingerprint!==trusted.fingerprintSha256)throw Error('TRUST_KEY_FINGERPRINT_MISMATCH');
    const valid=await subtle.verify({name:'Ed25519'},publicKey,signature,
     new TextEncoder().encode(canonicalize(envelope.payload)));
    if(!valid)throw Error('ATTESTATION_SIGNATURE_INVALID');
    const {raw,total,capital,dates,streams}=validateSeries(quote);
    const instrument=quote.priceBasisEvidence.instrument,payloadInstrument=envelope.payload.instrument;
    if(String(instrument.insCode)!==payloadInstrument.insCode||
       normalizeSymbol(instrument.symbol)!==normalizeSymbol(payloadInstrument.symbol)||
       normalizeSymbol(quote.symbol)!==normalizeSymbol(payloadInstrument.symbol)||
       normalizeIdentity(instrument.name??instrument.issuerIdentity)!==normalizeIdentity(payloadInstrument.issuerIdentity))
     throw Error('ATTESTATION_QUOTE_INSTRUMENT_MISMATCH');
    const range=envelope.payload.historyRange;
    if(range.from!==dates[0]||range.to!==dates.at(-1)||range.rowCount!==raw.length||
       range.rawSeriesSha256!==await sha256(raw,subtle)||
       range.totalReturnSeriesSha256!==await sha256(total,subtle)||
       range.capitalOnlySeriesSha256!==await sha256(capital,subtle))
     throw Error('ATTESTATION_QUOTE_FINGERPRINT_MISMATCH');
    reconcileEvents(quote,envelope.payload.events,streams);
    return Object.freeze({
     status:'PRICE_BASIS_ATTESTED',verified:true,keyId:envelope.keyId,
     attestationId:envelope.payload.attestationId,
     priceBasis:envelope.payload.priceBasis,
     marketDate:range.to,
     payloadSha256:await sha256(canonicalize(envelope.payload),subtle)
    });
   }catch(error){return fail(error?.message||'ATTESTATION_REJECTED');}
  }
  return Object.freeze({verify});
 }
 let productionRegistryPromise=null;
 async function loadProductionRegistry(){
  if(productionRegistryPromise)return productionRegistryPromise;
  const pending=(async()=>{
   try{
    if(!root?.fetch||!root?.location?.href)return EMPTY_REGISTRY;
    const url=new URL('./config/price-basis-trust-anchors.v1.json',root.location.href);
    if(url.origin!==root.location.origin)return EMPTY_REGISTRY;
    const response=await root.fetch(url.href,{
     method:'GET',redirect:'error',cache:'no-store',credentials:'omit',
     headers:{Accept:'application/json'}
    });
    if(!response?.ok||response.redirected===true||
       (response.url&&new URL(response.url).origin!==url.origin))return EMPTY_REGISTRY;
    const text=await response.text();
    if(!text||text.length>65536)return EMPTY_REGISTRY;
    const registry=JSON.parse(text);
    return plain(registry)?registry:EMPTY_REGISTRY;
   }catch(_){return EMPTY_REGISTRY;}
  })();
  productionRegistryPromise=pending;
  try{return await pending;}
  finally{if(productionRegistryPromise===pending)productionRegistryPromise=null;}
 }
 async function productionVerify(quote){
  const registry=await loadProductionRegistry();
  return createVerifier({trustRegistry:registry}).verify(quote);
 }
 function attachPack(quotes,pack){
  if(!Array.isArray(quotes)||quotes.length>100||!plain(pack)||
     pack.schema!==PACK_SCHEMA||
     !Array.isArray(pack.attestations)||!pack.attestations.length||pack.attestations.length>100)
   throw Error('ATTESTATION_PACK_SCHEMA_INVALID');
  exactKeys(pack,['schema','attestations'],'ATTESTATION_PACK_SCHEMA_INVALID');
  const available=new Map();
  for(const quote of quotes){
   if(!plain(quote)||typeof quote.symbol!=='string')throw Error('QUOTE_IDENTITY_INVALID');
   const insCode=String(quote.priceBasisEvidence?.instrument?.insCode??'');
   if(!/^\d{8,25}$/.test(insCode))continue;
   const key=normalizeSymbol(quote.symbol)+'|'+insCode;
   if(available.has(key))throw Error('QUOTE_IDENTITY_DUPLICATE');
   available.set(key,quote);
  }
  const supplied=new Map();
  for(const item of pack.attestations){
   exactKeys(item,['symbol','insCode','attestation'],'ATTESTATION_PACK_ENTRY_INVALID');
   if(!plain(item)||typeof item.symbol!=='string'||!/^\d{8,25}$/.test(String(item.insCode??''))||
      !plain(item.attestation))
    throw Error('ATTESTATION_PACK_ENTRY_INVALID');
   exactKeys(item.attestation,['schema','algorithm','keyId','payload','signature'],'ATTESTATION_ENVELOPE_INVALID');
   if(item.attestation.schema!==ENVELOPE_SCHEMA||item.attestation.algorithm!=='Ed25519'||
      typeof item.attestation.keyId!=='string'||!/^[A-Za-z0-9._:-]{8,128}$/.test(item.attestation.keyId))
    throw Error('ATTESTATION_ENVELOPE_INVALID');
   validatePayloadShape(item.attestation.payload);
   const packSignature=decodeBase64(item.attestation.signature);
   if(!packSignature||packSignature.length!==64)
    throw Error('ATTESTATION_SIGNATURE_ENCODING_INVALID');
   const key=normalizeSymbol(item.symbol)+'|'+String(item.insCode);
   if(supplied.has(key))throw Error('ATTESTATION_PACK_DUPLICATE_ENTRY');
   const quote=available.get(key);
   if(!quote)throw Error('ATTESTATION_PACK_UNKNOWN_QUOTE');
   const p=item.attestation.payload,ins=quote.priceBasisEvidence.instrument;
   if(normalizeSymbol(p.instrument?.symbol)!==normalizeSymbol(item.symbol)||
      String(p.instrument?.insCode)!==String(item.insCode)||
      normalizeSymbol(ins.symbol)!==normalizeSymbol(item.symbol)||
      String(ins.insCode)!==String(item.insCode))
    throw Error('ATTESTATION_PACK_IDENTITY_MISMATCH');
   supplied.set(key,item.attestation);
  }
  return quotes.map(quote=>{
   const insCode=String(quote.priceBasisEvidence?.instrument?.insCode??'');
   const envelope=supplied.get(normalizeSymbol(quote.symbol)+'|'+insCode);
   return envelope?{...quote,priceBasisAttestation:envelope}:quote;
  });
 }
 return Object.freeze({
  envelopeSchema:ENVELOPE_SCHEMA,payloadSchema:PAYLOAD_SCHEMA,packSchema:PACK_SCHEMA,
  trustStatus:'OWNER_APPROVED_KEY_REQUIRED',
  verify:productionVerify,createVerifier,attachPack,loadProductionRegistry,
  canonicalize,validatePayloadShape,validateSeries,reconcileEvents,calculateDocumentedRatio,
  safeCodalUrl
 });
});
