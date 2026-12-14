'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {generateKeyPairSync,sign,createHash,webcrypto}=require('node:crypto');
const api=require('../price-basis-attestation-v1.js');
const {publicKey,privateKey}=generateKeyPairSync('ed25519');
const raw=publicKey.export({format:'der',type:'spki'}).subarray(-32);
const keyId='test-only-ed25519';
const trustedKeys={[keyId]:raw.toString('base64url')};
const day=i=>{const d=new Date(Date.UTC(2026,0,1+i));return d.toISOString().slice(0,10).replaceAll('-','');};
function fixture(){
 const history=Array.from({length:60},(_,i)=>({date:day(i),close:1000+i,
  tradedValue:100000+i,tradeCount:10+i,tradeVolume:1000+i,tradeActivity:'TRADED'}));
 const quote={symbol:'TEST',insCode:'12345678901234567',marketDate:history.at(-1).date,
  history,historyPriceBasis:'RAW_UNADJUSTED'};
 const rows=api.normalizeHistory(history);
 const historySha256=createHash('sha256').update(api.canonicalize(rows)).digest('hex');
 const payload={
  schema:api.schema,policyVersion:api.policyVersion,keyId,status:'ATTESTED',
  symbol:quote.symbol,insCode:quote.insCode,marketDate:quote.marketDate,
  priceBasis:'RAW_UNADJUSTED',historySha256,firstDate:history[0].date,
  lastDate:history.at(-1).date,rowCount:history.length,sourceId:'independent-reviewer-v1',
  corporateActionCoverage:'NOT_APPLICABLE',
  corporateActionEvidenceSha256:createHash('sha256').update('raw-basis-source-record').digest('hex'),
  issuedAt:'2026-03-01T00:00:00.000Z',expiresAt:'2026-03-07T00:00:00.000Z'
 };
 const signature=sign(null,Buffer.from(api.canonicalize(payload)),privateKey).toString('base64url');
 quote.historyPriceBasisAttestation={payload,signature};
 return quote;
}
const verifier=()=>api.createVerifier({trustedKeys,subtle:webcrypto.subtle,now:()=>Date.parse('2026-03-02T00:00:00.000Z')});
test('production verifier remains closed until an owner-approved key is pinned',async()=>{
 assert.equal(api.trustStatus,'TRUST_ANCHOR_NOT_CONFIGURED');
 assert.deepEqual(api.trustedKeyIds,[]);
 assert.equal((await api.verify(fixture())).ok,false);
 assert.equal((await api.verify(fixture())).reason,'TRUST_ANCHOR_NOT_CONFIGURED');
});
test('accepts a correctly signed attestation bound to exact symbol, instrument, date and history',async()=>{
 const result=await verifier().verify(fixture());
 assert.equal(result.ok,true);
 assert.equal(result.code,'PRICE_BASIS_ATTESTED');
 assert.equal(result.priceBasis,'RAW_UNADJUSTED');
 assert.equal(result.historySha256,fixture().historyPriceBasisAttestation.payload.historySha256);
});
test('rejects absent and caller-self-asserted basis metadata',async()=>{
 const q=fixture();delete q.historyPriceBasisAttestation;
 assert.equal((await verifier().verify(q)).reason,'ATTESTATION_MISSING');
 q.historyPriceBasisAttestation={payload:{status:'ATTESTED'},signature:'abc'};
 assert.equal((await verifier().verify(q)).reason,'ATTESTATION_SCHEMA_INVALID');
});
test('rejects altered price rows after signature issuance',async()=>{
 const q=fixture();q.history[30].close++;
 assert.equal((await verifier().verify(q)).reason,'ATTESTATION_HISTORY_DIGEST_MISMATCH');
});
test('rejects quote identity, date and basis substitution',async()=>{
 for(const alter of [
  q=>{q.symbol='OTHER';},
  q=>{q.insCode='12345678901234568';},
  q=>{q.marketDate='20260228';},
  q=>{q.historyPriceBasis='ADJUSTED_CAPITAL_ONLY';}
 ]){
  const q=fixture();alter(q);
  const result=await verifier().verify(q);
  assert.equal(result.ok,false);
 }
});
test('rejects invalid time windows, stale attestations and excessive validity',async()=>{
 const q=fixture();q.historyPriceBasisAttestation.payload.expiresAt='2026-03-01T12:00:00.000Z';
 let result=await verifier().verify(q);assert.equal(result.reason,'ATTESTATION_TIME_INVALID');
 const q2=fixture();q2.historyPriceBasisAttestation.payload.expiresAt='2026-03-20T00:00:00.000Z';
 result=await verifier().verify(q2);assert.equal(result.reason,'ATTESTATION_TIME_INVALID');
});
test('rejects adjusted prices without complete corporate-action coverage',async()=>{
 const q=fixture(),p=q.historyPriceBasisAttestation.payload;
 q.historyPriceBasis='ADJUSTED_CAPITAL_ONLY';p.priceBasis='ADJUSTED_CAPITAL_ONLY';
 p.corporateActionCoverage='NOT_APPLICABLE';
 p.historySha256=createHash('sha256').update(api.canonicalize(api.normalizeHistory(q.history))).digest('hex');
 q.historyPriceBasisAttestation.signature=sign(null,Buffer.from(api.canonicalize(p)),privateKey).toString('base64url');
 assert.equal((await verifier().verify(q)).reason,'CORPORATE_ACTION_COVERAGE_INCOMPLETE');
});
test('rejects tampered signature and unknown issuer key',async()=>{
 const q=fixture();q.historyPriceBasisAttestation.signature='A'.repeat(86);
 assert.equal((await verifier().verify(q)).reason,'ATTESTATION_SIGNATURE_INVALID');
 const q2=fixture();q2.historyPriceBasisAttestation.payload.keyId='untrusted-key';
 q2.historyPriceBasisAttestation.signature=sign(null,Buffer.from(api.canonicalize(q2.historyPriceBasisAttestation.payload)),privateKey).toString('base64url');
 assert.equal((await verifier().verify(q2)).reason,'ATTESTATION_KEY_OR_SIGNATURE_INVALID');
});

test('local attestation pack binds proofs to exact current symbol and InsCode without mutating quotes',()=>{
 const quote=fixture(),before=JSON.stringify(quote);
 const pack={schema:'sahamban.price-basis-attestation-pack.v1',attestations:[{
  symbol:quote.symbol,insCode:quote.insCode,attestation:quote.historyPriceBasisAttestation
 }]};
 const failed={symbol:'FAILED',marketDate:null,history:null,error:'network'};
 const attached=api.attachPack([quote,failed],pack);
 assert.notEqual(attached[0],quote);
 assert.equal(attached[1],failed,'failed symbols remain present and unmatched');
 assert.equal(attached[0].historyPriceBasis,'RAW_UNADJUSTED');
 assert.equal(attached[0].historyPriceBasisAttestation,quote.historyPriceBasisAttestation);
 assert.equal(JSON.stringify(quote),before);
 assert.throws(()=>api.attachPack([quote],{...pack,attestations:[...pack.attestations,...pack.attestations]}),/ATTESTATION_PACK_DUPLICATE_ENTRY/);
 assert.throws(()=>api.attachPack([quote],{...pack,attestations:[{...pack.attestations[0],insCode:'12345678901234568'}]}),/ATTESTATION_PACK_UNKNOWN_QUOTE/);
});
