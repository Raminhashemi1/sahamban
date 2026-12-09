'use strict';
// Diagnostic only. Do not retry, bypass access controls or promote transport to financial evidence.
const MAX_SEARCH_BYTES=1048576;
const codes=new Map([
 ['ENOTFOUND','DNS'],['EAI_AGAIN','DNS'],['ENODATA','DNS'],
 ['UND_ERR_CONNECT_TIMEOUT','CONNECT_TIMEOUT'],['ETIMEDOUT','CONNECT_TIMEOUT'],
 ['ECONNREFUSED','CONNECT_REFUSED'],['ENETUNREACH','NETWORK_UNREACHABLE'],['EHOSTUNREACH','NETWORK_UNREACHABLE'],
 ['ECONNRESET','CONNECTION_RESET'],['UND_ERR_SOCKET','CONNECTION_RESET'],
 ['UND_ERR_HEADERS_TIMEOUT','HTTP_TIMEOUT'],['UND_ERR_BODY_TIMEOUT','HTTP_TIMEOUT'],
 ['ERR_TLS_CERT_ALTNAME_INVALID','TLS'],['CERT_HAS_EXPIRED','TLS'],['DEPTH_ZERO_SELF_SIGNED_CERT','TLS'],
 ['UNABLE_TO_VERIFY_LEAF_SIGNATURE','TLS'],['SELF_SIGNED_CERT_IN_CHAIN','TLS'],['UNABLE_TO_GET_ISSUER_CERT_LOCALLY','TLS'],['ERR_SSL_WRONG_VERSION_NUMBER','TLS']
]);
function networkEvidence(error){
 const found=new Set(),visited=new Set();
 function visit(e,depth=0){if(!e||typeof e!=='object'||depth>4||visited.has(e))return;visited.add(e);
  if(e.name==='AbortError'||e.name==='TimeoutError')found.add('REQUEST_TIMEOUT');
  if(codes.has(e.code))found.add(e.code);
  visit(e.cause,depth+1);
  if(Array.isArray(e.errors))for(const nested of e.errors.slice(0,8))visit(nested,depth+1);
 }
 visit(error);const networkCodes=[...found];const categories=[...new Set(networkCodes.map(c=>c==='REQUEST_TIMEOUT'?c:codes.get(c)))];
 return {networkCodes,networkCategories:categories.length?categories:['UNKNOWN'],timeout:found.has('REQUEST_TIMEOUT')};
}
async function boundedText(response,maxBytes=MAX_SEARCH_BYTES){
 const length=response.headers?.get('content-length');
 if(length!=null&&(!/^\d+$/.test(length)||Number(length)>maxBytes))return null;
 const reader=response.body?.getReader();
 if(!reader)return '';
 let bytes=0,text='';const decoder=new TextDecoder();
 try{while(true){const {done,value}=await reader.read();if(done)break;
  bytes+=value.byteLength;if(bytes>maxBytes){try{await reader.cancel();}catch{}return null;}
  text+=decoder.decode(value,{stream:true});
 }return text+decoder.decode();}finally{reader.releaseLock();}
}
module.exports={MAX_SEARCH_BYTES,networkEvidence,boundedText};
