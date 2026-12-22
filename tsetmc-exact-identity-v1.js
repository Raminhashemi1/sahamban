'use strict';
// Preserve the original decimal token for TSETMC instrument IDs before any
// equality comparison. Do not recover an ID by rounding a Number to a string.
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 else if(root)root.SahambanTsetmcExactIdentityV1=api;
})(typeof globalThis!=='undefined'?globalThis:null,function(){
 function exactCode(value){
  if(typeof value==='string')return /^\d{8,25}$/.test(value)?value:null;
  if(typeof value==='number'&&Number.isSafeInteger(value)&&value>=0){
   const code=String(value);return /^\d{8,25}$/.test(code)?code:null;
  }
  return null;
 }
 function parseExactIdentityJson(text){
  if(typeof text!=='string')throw Error('TSETMC_RAW_JSON_REQUIRED');
  return JSON.parse(text,(key,value,context)=>{
   if(key!=='insCode'||typeof value!=='number')return value;
   // Engines lacking JSON.parse source context must fail closed for numeric
   // IDs, rather than compare potentially rounded numbers. String IDs work.
   if(typeof context?.source!=='string')throw Error('TSETMC_NUMERIC_ID_SOURCE_UNAVAILABLE');
   if(!/^(?:0|[1-9]\d{0,24})$/.test(context.source))throw Error('TSETMC_NUMERIC_ID_TOKEN_INVALID');
   return context.source;
  });
 }
 async function readJsonResponse(response){
  if(typeof response?.text==='function')return parseExactIdentityJson(await response.text());
  // Legacy injected test/adapter objects may expose json() only. The raw
  // token is no longer available, so no unsafe numeric ID can be accepted.
  if(typeof response?.json!=='function')throw Error('TSETMC_RAW_JSON_REQUIRED');
  const body=await response.json();
  JSON.stringify(body,(key,value)=>{
   if(key==='insCode'&&typeof value==='number'&&!Number.isSafeInteger(value))
    throw Error('TSETMC_NUMERIC_ID_SOURCE_UNAVAILABLE');
   return value;
  });
  return body;
 }
 return Object.freeze({exactCode,parseExactIdentityJson,readJsonResponse});
});
