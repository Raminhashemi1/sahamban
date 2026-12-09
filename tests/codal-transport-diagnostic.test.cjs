'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {networkEvidence,boundedText}=require('./codal-transport-diagnostic.cjs');
test('preserves bounded allowlisted DNS, TLS and connect evidence from nested causes',()=>{
 const err=new TypeError('private message',{cause:new AggregateError([{code:'ENOTFOUND'},{code:'UND_ERR_CONNECT_TIMEOUT'},{code:'CERT_HAS_EXPIRED'},{code:'private-token'}])});
 assert.deepEqual(networkEvidence(err),{networkCodes:['ENOTFOUND','UND_ERR_CONNECT_TIMEOUT','CERT_HAS_EXPIRED'],networkCategories:['DNS','CONNECT_TIMEOUT','TLS'],timeout:false});
 assert.deepEqual(networkEvidence({name:'TimeoutError'}),{networkCodes:['REQUEST_TIMEOUT'],networkCategories:['REQUEST_TIMEOUT'],timeout:true});
 assert.deepEqual(networkEvidence(new Error('unknown')), {networkCodes:[],networkCategories:['UNKNOWN'],timeout:false});
});
test('bounds actual UTF-8 bytes, including missing or dishonest length',async()=>{
 assert.equal(await boundedText(new Response('آ'.repeat(6)),10),null);
 assert.equal(await boundedText(new Response('آ'.repeat(6),{headers:{'content-length':'1'}}),10),null);
 assert.equal(await boundedText(new Response('آ'.repeat(5)),10),'آ'.repeat(5));
 assert.equal(await boundedText(new Response('x',{headers:{'content-length':'11'}}),10),null);
});
