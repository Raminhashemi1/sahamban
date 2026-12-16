'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const crypto=require('node:crypto');
const attestor=require('../price-basis-attestor-v1.js');
const api=require('../price-basis-attestation-v1.js');

const NOW='2026-12-14T10:00:00.000Z';
const SYMBOL='فولاد';
const INSCODE='12345678901234567';
const CODAL_URL='https://codal.ir/Reports/Decision.aspx?LetterSerial=123456789';
const PDF_BYTES=Buffer.from('%PDF-1.4\nSYNTHETIC TEST FIXTURE ONLY\n');

function quoteFixture(){
 const raw=[
  {date:'20200102',close:1000},
  {date:'20200103',close:1010},
  {date:'20200104',close:900}
 ];
 const total=[
  {date:'20200102',close:900},
  {date:'20200103',close:909},
  {date:'20200104',close:900}
 ];
 const capital=[
  {date:'20200102',close:1000},
  {date:'20200103',close:1010},
  {date:'20200104',close:900}
 ];
 return {
  symbol:SYMBOL,marketDate:'20200104',history:total.map(row=>({...row})),
  priceBasisStatus:'THREE_MODE_FETCHED_FOR_REVIEW',
  priceBasisSeries:{raw,totalReturnCandidate:total,capitalOnlyAdjusted:capital},
  priceBasisEvidence:{
   instrument:{symbol:SYMBOL,insCode:INSCODE,name:'Synthetic issuer; not a real market record'},
   events:{
    totalReturnAvailable:true,overlapCount:0,overlaps:[],
    priceAdjustmentsInRange:[{date:'20200104',ratio:0.9,source:'TSETMC_PRICE_ADJUST_LIST'}],
    shareChangesInRange:[]
   }
  }
 };
}
function eventFixture(){
 return {
  eventId:'synthetic-event-001',type:'CASH_DIVIDEND',effectiveDate:'20200104',
  codalTracingNo:'123456789',pageReferences:['page 2','table 1'],
  calculation:{
   method:'REVIEWER_DOCUMENTED_NUMERATOR_OVER_DENOMINATOR',
   inputs:{
    numerator:9,denominator:10,
    numeratorEvidence:'Synthetic CODAL page 2; test-only value',
    denominatorEvidence:'Synthetic TSETMC reference; test-only value',
    codalSymbol:SYMBOL,codalIssuerIdentity:'Synthetic issuer; not a real market record',
    codalTracingNo:'123456789',codalEffectiveDate:'20200104',
    tsetmcSource:'TSETMC_PRICE_ADJUST_LIST'
   },
   outputRatio:0.9,independentlyRecomputed:true
  }
 };
}
function fetchFixture(){
 return async url=>({
  ok:true,status:200,url,redirected:false,
  headers:{get:()=> 'application/pdf'},
  async arrayBuffer(){return Uint8Array.from(PDF_BYTES).buffer;}
 });
}
async function documentFixture(){
 return attestor.fetchOfficialCodalDocument({
  tracingNo:'123456789',originalUrl:CODAL_URL,fetchImpl:fetchFixture(),retrievedAt:NOW
 });
}
function keyFixture(){
 const pair=crypto.generateKeyPairSync('ed25519');
 const publicKeyPem=pair.publicKey.export({type:'spki',format:'pem'}).toString();
 const fingerprintSha256=attestor.sha256(pair.publicKey.export({type:'spki',format:'der'}));
 const registry={
  schema:attestor.TRUST_SCHEMA,status:'CONFIGURED',algorithm:'Ed25519',
  policy:'Synthetic owner-approved test trust registry; never used in production.',
  keys:[{
   keyId:'synthetic-test-key-001',algorithm:'Ed25519',publicKeyPem,fingerprintSha256,
   status:'ACTIVE',validFrom:'2026-01-01T00:00:00.000Z',
   validUntil:'2027-01-01T00:00:00.000Z',revokedAt:null,
   scope:{symbols:[SYMBOL],insCodes:[INSCODE]}
  }]
 };
 return {...pair,registry};
}
async function signedFixture(){
 const quote=quoteFixture(),document=await documentFixture(),keys=keyFixture();
 const payload=attestor.buildAttestationPayload({
  quote,events:[eventFixture()],documents:[document],
  review:{reviewerIdentity:'Independent test reviewer',independentOfDataProvider:true,reviewedAt:NOW,approved:true},
  issuer:'Synthetic independent attestor for tests only',
  policyVersion:'test-policy-v1',issuedAt:NOW,
  attestationId:'synthetic-attestation-0001',oracleVersion:'synthetic-oracle-v1'
 });
 const envelope=attestor.signAttestation(payload,{keyId:'synthetic-test-key-001',privateKey:keys.privateKey});
 quote.priceBasisAttestation=envelope;
 return {quote,envelope,...keys};
}
const verifier=(registry,now=()=>Date.parse(NOW))=>
 api.createVerifier({trustRegistry:registry,subtle:crypto.webcrypto.subtle,now});

test('production verifier fails closed while the owner-approved trust registry is empty',async()=>{
 const {quote}=await signedFixture();
 const result=await api.verify(quote);
 assert.equal(result.verified,false);
 assert.equal(result.status,'NOT_CONFIGURED');
 assert.equal(result.reason,'TRUST_REGISTRY_NOT_CONFIGURED');
});

test('accepts a server-attestor envelope bound to all three live series and reviewed CODAL events',async()=>{
 const fixture=await signedFixture();
 const result=await verifier(fixture.registry).verify(fixture.quote);
 assert.equal(result.verified,true);
 assert.equal(result.status,'PRICE_BASIS_ATTESTED');
 assert.equal(result.priceBasis,'TSETMC_ADJUSTED_PRICES_1');
 assert.equal(result.marketDate,'20200104');
 assert.equal(result.attestationId,'synthetic-attestation-0001');
});

test('rejects a decision history that is not exactly the attested total-return series',async()=>{
 const fixture=await signedFixture();
 fixture.quote.history[1].close++;
 const result=await verifier(fixture.registry).verify(fixture.quote);
 assert.equal(result.reason,'DECISION_HISTORY_NOT_ATTESTED_TOTAL_RETURN_SERIES');
});

test('rejects a changed total-return series even when decision history is changed to match it',async()=>{
 const fixture=await signedFixture();
 fixture.quote.history[1].close++;
 fixture.quote.priceBasisSeries.totalReturnCandidate[1].close++;
 const result=await verifier(fixture.registry).verify(fixture.quote);
 assert.equal(result.reason,'ATTESTATION_QUOTE_FINGERPRINT_MISMATCH');
});

test('rejects a changed raw or capital-only series fingerprint',async()=>{
 for(const key of ['raw','capitalOnlyAdjusted']){
  const fixture=await signedFixture();
  fixture.quote.priceBasisSeries[key][0].close++;
  const result=await verifier(fixture.registry).verify(fixture.quote);
  assert.equal(result.reason,'ATTESTATION_QUOTE_FINGERPRINT_MISMATCH');
 }
});

test('rejects unresolved overlaps and unavailable total-return data before verification',async()=>{
 const fixture=await signedFixture();
 fixture.quote.priceBasisEvidence.events.overlaps=[{shareDate:'20200104',matchingPriceAdjustments:['20200104']}];
 fixture.quote.priceBasisEvidence.events.overlapCount=1;
 assert.equal((await verifier(fixture.registry).verify(fixture.quote)).reason,'UNRESOLVED_TSETMC_OVERLAP');
 const second=await signedFixture();
 second.quote.priceBasisEvidence.events.totalReturnAvailable=false;
 assert.equal((await verifier(second.registry).verify(second.quote)).reason,'UNRESOLVED_TSETMC_OVERLAP');
});

test('rejects a reviewed attestation that omits one live TSETMC corporate-action event',async()=>{
 const fixture=await signedFixture();
 fixture.quote.priceBasisEvidence.events.shareChangesInRange=[
  {date:'20200103',ratio:0.5,oldShares:1000,newShares:2000,source:'TSETMC_INSTRUMENT_SHARE_CHANGE'}
 ];
 const result=await verifier(fixture.registry).verify(fixture.quote);
 assert.equal(result.reason,'TSETMC_EVENT_COVERAGE_INCOMPLETE');
});

test('rejects an attestation scoped to a different symbol or instrument code',async()=>{
 const fixture=await signedFixture();
 fixture.registry.keys[0].scope.symbols=['نماد دیگر'];
 assert.equal((await verifier(fixture.registry).verify(fixture.quote)).reason,'TRUST_KEY_SCOPE_MISMATCH');
 const other=await signedFixture();
 other.quote.priceBasisEvidence.instrument.insCode='12345678901234568';
 assert.equal((await verifier(other.registry).verify(other.quote)).reason,'ATTESTATION_QUOTE_INSTRUMENT_MISMATCH');
});

test('rejects a changed public-key fingerprint, expired key and tampered signature',async()=>{
 const fingerprint=await signedFixture();
 fingerprint.registry.keys[0].fingerprintSha256='0'.repeat(64);
 assert.equal((await verifier(fingerprint.registry).verify(fingerprint.quote)).reason,'TRUST_KEY_FINGERPRINT_MISMATCH');
 const expired=await signedFixture();
 expired.registry.keys[0].validUntil='2026-12-13T00:00:00.000Z';
 assert.equal((await verifier(expired.registry).verify(expired.quote)).reason,'TRUST_KEY_OUTSIDE_VALIDITY_WINDOW');
 const tampered=await signedFixture();
 tampered.quote.priceBasisAttestation.signature=Buffer.alloc(64).toString('base64');
 assert.equal((await verifier(tampered.registry).verify(tampered.quote)).reason,'ATTESTATION_SIGNATURE_INVALID');
});

test('attestation pack binds exact symbol and InsCode without mutating source quotes',async()=>{
 const fixture=await signedFixture();
 const before=JSON.stringify(fixture.quote);
 const failed={symbol:'FAILED',history:null,error:'network',priceBasisEvidence:null};
 const pack={schema:'sahamban.price-basis-attestation-pack.v1',attestations:[{
  symbol:SYMBOL,insCode:INSCODE,attestation:fixture.envelope
 }]};
 const attached=api.attachPack([fixture.quote,failed],pack);
 assert.notEqual(attached[0],fixture.quote);
 assert.equal(attached[0].priceBasisAttestation,fixture.envelope);
 assert.equal(attached[1],failed);
 assert.equal(JSON.stringify(fixture.quote),before);
 assert.throws(()=>api.attachPack([fixture.quote],{
  ...pack,attestations:[...pack.attestations,...pack.attestations]
 }),/ATTESTATION_PACK_DUPLICATE_ENTRY/);
 assert.throws(()=>api.attachPack([fixture.quote],{
  ...pack,attestations:[{...pack.attestations[0],insCode:'12345678901234568'}]
 }),/ATTESTATION_PACK_UNKNOWN_QUOTE/);
});

test('rejects unofficial CODAL URLs inside a signed payload shape',async()=>{
 const fixture=await signedFixture();
 fixture.envelope.payload.sourceDocuments[0].originalUrl='https://example.com/fake.pdf';
 assert.throws(()=>api.validatePayloadShape(fixture.envelope.payload),/ATTESTATION_CODAL_URL_INVALID/);
});


test('rejects unauthenticated tradeActivity or tradedValue fields on decision history rows',async()=>{
 for(const field of ['tradeActivity','tradedValue']){
  const fixture=await signedFixture();
  fixture.quote.history[1][field]=field==='tradeActivity'?'NO_TRADE':999999;
  const result=await verifier(fixture.registry).verify(fixture.quote);
  assert.equal(result.reason,'DECISION_HISTORY_NOT_ATTESTED_TOTAL_RETURN_SERIES');
 }
});


test('rejects extension fields in the local attestation pack and its entries',async()=>{
 const fixture=await signedFixture();
 const entry={symbol:SYMBOL,insCode:INSCODE,attestation:fixture.envelope};
 assert.throws(()=>api.attachPack([fixture.quote],{
  schema:'sahamban.price-basis-attestation-pack.v1',attestations:[entry],untrustedExtra:true
 }),/ATTESTATION_PACK_SCHEMA_INVALID/);
 assert.throws(()=>api.attachPack([fixture.quote],{
  schema:'sahamban.price-basis-attestation-pack.v1',
  attestations:[{...entry,untrustedExtra:true}]
 }),/ATTESTATION_PACK_ENTRY_INVALID/);
});


test('browser verifier rejects malformed, extended and ambiguous trust registries',async()=>{
 const fixture=await signedFixture();
 const extended={...fixture.registry,unexpected:true};
 assert.equal((await verifier(extended).verify(fixture.quote)).reason,'TRUST_REGISTRY_INVALID');
 const duplicate={...fixture.registry,keys:[...fixture.registry.keys,{...fixture.registry.keys[0]}]};
 assert.equal((await verifier(duplicate).verify(fixture.quote)).reason,'TRUST_KEY_RECORD_INVALID');
 const badScope={...fixture.registry,keys:[{
  ...fixture.registry.keys[0],scope:{symbols:[SYMBOL,SYMBOL],insCodes:[INSCODE]}
 }]};
 assert.equal((await verifier(badScope).verify(fixture.quote)).reason,'TRUST_KEY_SCOPE_INVALID');
 const badRevocation={...fixture.registry,keys:[{
  ...fixture.registry.keys[0],revokedAt:'2026-12-01T00:00:00.000Z'
 }]};
 assert.equal((await verifier(badRevocation).verify(fixture.quote)).reason,'TRUST_KEY_REVOCATION_STATE_INVALID');
});


test('owner trust-anchor JSON schema is strict and matches the verifier registry contract',()=>{
 const fs=require('node:fs');
 const schema=JSON.parse(fs.readFileSync('schemas/price-basis-trust-anchors-v1.schema.json','utf8'));
 assert.equal(schema.additionalProperties,false);
 assert.deepEqual(schema.required,['schema','status','policy','algorithm','keys']);
 assert.equal(schema.properties.schema.const,'sahamban.price-basis-trust-anchors.v1');
 assert.equal(schema.properties.algorithm.const,'Ed25519');
 assert.equal(schema.$defs.key.additionalProperties,false);
 assert.ok(schema.$defs.key.properties.fingerprintSha256.pattern.includes('64'));
 assert.deepEqual(schema.$defs.key.properties.scope.required,['symbols','insCodes']);
});


test('server and browser trust-registry validators reject the same malformed trust records',async()=>{
 const fixture=await signedFixture();
 const cases=[
  ['extra registry property',registry=>({...registry,extra:true}),'TRUST_REGISTRY_INVALID'],
  ['duplicate key id',registry=>({...registry,keys:[...registry.keys,{...registry.keys[0]}]}),'TRUST_KEY_RECORD_INVALID'],
  ['short PEM key',registry=>({...registry,keys:[{...registry.keys[0],publicKeyPem:'-----BEGIN PUBLIC KEY-----'+String.fromCharCode(10)+'AQ=='+String.fromCharCode(10)+'-----END PUBLIC KEY-----'}]}),'TRUST_KEY_RECORD_INVALID'],
  ['duplicate normalized symbol',registry=>({...registry,keys:[{
   ...registry.keys[0],scope:{symbols:[SYMBOL,' فولاد '],insCodes:[INSCODE]}
  }]}),'TRUST_KEY_SCOPE_INVALID'],
  ['active key with revocation timestamp',registry=>({...registry,keys:[{
   ...registry.keys[0],revokedAt:NOW
  }]}),'TRUST_KEY_REVOCATION_STATE_INVALID']
 ];
 for(const [label,mutate,reason] of cases){
  const registry=mutate(fixture.registry);
  assert.throws(()=>attestor.validateTrustRegistry(registry),{code:reason},label);
  const result=await api.createVerifier({
   trustRegistry:registry,subtle:crypto.webcrypto.subtle,now:()=>Date.parse(NOW)
  }).verify(fixture.quote);
  assert.equal(result.reason,reason,label);
 }
});


test('local pack attachment rejects malformed or extended Ed25519 envelopes before analysis',async()=>{
 const fixture=await signedFixture();
 const entry={symbol:SYMBOL,insCode:INSCODE,attestation:fixture.envelope};
 assert.throws(()=>api.attachPack([fixture.quote],{
  schema:'sahamban.price-basis-attestation-pack.v1',
  attestations:[{...entry,attestation:{...fixture.envelope,extra:true}}]
 }),/ATTESTATION_ENVELOPE_INVALID/);
 assert.throws(()=>api.attachPack([fixture.quote],{
  schema:'sahamban.price-basis-attestation-pack.v1',
  attestations:[{...entry,attestation:{...fixture.envelope,signature:'not-base64'}}]
 }),/ATTESTATION_SIGNATURE_ENCODING_INVALID/);
});


test('browser trust scope does not accept a cross-paired symbol and InsCode',async()=>{
 const fixture=await signedFixture();
 const crossed=structuredClone(fixture.registry);
 crossed.keys[0].scope={
  symbols:[SYMBOL,'نماد دیگر'],
  insCodes:['99999999999999999',INSCODE]
 };
 const result=await verifier(crossed).verify(fixture.quote);
 assert.equal(result.reason,'TRUST_KEY_SCOPE_MISMATCH');
 const unequal=structuredClone(fixture.registry);
 unequal.keys[0].scope.symbols=[SYMBOL,'نماد دیگر'];
 assert.equal((await verifier(unequal).verify(fixture.quote)).reason,'TRUST_KEY_SCOPE_INVALID');
});


test('server and browser reject non-canonical or extended PEM trust-anchor encodings',async()=>{
 const fixture=await signedFixture();
 const malformed=structuredClone(fixture.registry);
 malformed.keys[0].publicKeyPem+='junk';
 assert.throws(()=>attestor.validateTrustRegistry(malformed),{code:'TRUST_KEY_RECORD_INVALID'});
 const result=await api.createVerifier({
  trustRegistry:malformed,subtle:crypto.webcrypto.subtle,now:()=>Date.parse(NOW)
 }).verify(fixture.quote);
 assert.equal(result.reason,'TRUST_KEY_RECORD_INVALID');
 const schema=JSON.parse(require('node:fs').readFileSync('schemas/price-basis-trust-anchors-v1.schema.json','utf8'));
 assert.match(fixture.registry.keys[0].publicKeyPem,new RegExp(schema.$defs.key.properties.publicKeyPem.pattern));
});


test('service worker never falls back to or caches a stale trust registry',async()=>{
 const fs=require('node:fs'),vm=require('node:vm');
 const source=fs.readFileSync('sw.js','utf8');
 const core=source.match(/const CORE=\[(.*?)\];const OPTIONAL=/s);
 assert.ok(core,'service worker core asset list must be present');
 assert.doesNotMatch(core[1],/price-basis-trust-anchors/,'trust registry must not be precached');
 const listeners={};
 let cacheMatches=0,cacheOpens=0,networkCalls=0;
 class MockResponse{
  constructor(body='',options={}){this.body=body;this.status=options.status??200;this.ok=this.status>=200&&this.status<300;
   this.type=options.type??'basic';this.redirected=options.redirected??false;this.headers=options.headers??{};}
  clone(){return this;}
 }
 const caches={
  match:async()=>{cacheMatches++;return new MockResponse('stale configured key',{status:200});},
  open:async()=>{cacheOpens++;return {put:async()=>{},addAll:async()=>{}};}
 };
 const self={
  location:{origin:'https://example.test',href:'https://example.test/sw.js'},
  addEventListener:(name,handler)=>{listeners[name]=handler;},
  skipWaiting:async()=>{},clients:{claim:async()=>{}}
 };
 vm.runInNewContext(source,{
  self,caches,URL,Response:MockResponse,Promise,
  fetch:async()=>{networkCalls++;throw Error('offline');}
 });
 let pending;
 listeners.fetch({
  request:{method:'GET',url:'https://example.test/config/price-basis-trust-anchors.v1.json',mode:'cors'},
  respondWith:value=>{pending=value;}
 });
 const response=await pending;
 assert.equal(response.status,503);
 assert.equal(networkCalls,1);
 assert.equal(cacheMatches,0);
 assert.equal(cacheOpens,0);
});


test('production trust registry fetches are coalesced only while in flight and refreshed next time',async()=>{
 const fetchDescriptor=Object.getOwnPropertyDescriptor(globalThis,'fetch');
 const locationDescriptor=Object.getOwnPropertyDescriptor(globalThis,'location');
 let calls=0;
 const pending=[];
 const registry={
  schema:'sahamban.price-basis-trust-anchors.v1',
  status:'NOT_CONFIGURED',
  policy:'No production attestor is trusted until independent owner approval.',
  algorithm:'Ed25519',
  keys:[]
 };
 const response=()=>({
  ok:true,redirected:false,url:'https://example.test/config/price-basis-trust-anchors.v1.json',
  text:async()=>JSON.stringify(registry)
 });
 try{
  Object.defineProperty(globalThis,'location',{
   configurable:true,value:{href:'https://example.test/index.html',origin:'https://example.test'}
  });
  Object.defineProperty(globalThis,'fetch',{
   configurable:true,writable:true,value:(url,options)=>{
    calls++;
    assert.equal(String(url),'https://example.test/config/price-basis-trust-anchors.v1.json');
    assert.equal(options.cache,'no-store');
    assert.equal(options.credentials,'omit');
    assert.equal(options.redirect,'error');
    return new Promise(resolve=>pending.push(()=>resolve(response())));
   }
  });
  const first=api.loadProductionRegistry();
  const concurrent=api.loadProductionRegistry();
  assert.equal(calls,1);
  pending.shift()();
  const [a,b]=await Promise.all([first,concurrent]);
  assert.equal(a.status,'NOT_CONFIGURED');
  assert.equal(b.status,'NOT_CONFIGURED');
  const next=api.loadProductionRegistry();
  assert.equal(calls,2,'a completed fetch must not remain cached in memory');
  pending.shift()();
  assert.equal((await next).status,'NOT_CONFIGURED');
 }finally{
  if(fetchDescriptor)Object.defineProperty(globalThis,'fetch',fetchDescriptor);else delete globalThis.fetch;
  if(locationDescriptor)Object.defineProperty(globalThis,'location',locationDescriptor);else delete globalThis.location;
 }
});


test('index and service worker pin the refreshed verifier and decision UI assets',()=>{
 const fs=require('node:fs');
 const html=fs.readFileSync('index.html','utf8');
 const worker=fs.readFileSync('sw.js','utf8');
 for(const asset of [
  './price-basis-attestation-v1.js?v=1.1',
  './decision-support-ui-v129.js?v=129.28'
 ]){
  assert.ok(html.includes(asset),'index.html must load '+asset);
  assert.ok(worker.includes(asset),'service worker must precache '+asset);
 }
 assert.match(worker,/sahamban-static-v150-79/);
});
