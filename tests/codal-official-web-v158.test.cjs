'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {ReadableStream}=require('node:stream/web');
const {buildUrl,classify,probe,MAX_BYTES}=require('./codal-official-web-v158.cjs');
function response(body,options={}){
 const {status=200,type='text/html; charset=utf-8'}=options;
 const bytes=Buffer.from(body);
 return {ok:status>=200&&status<300,status,
  headers:{get:key=>key==='content-type'?type:key==='content-length'?(Object.hasOwn(options,'length')?options.length:String(bytes.length)):null},
  body:new ReadableStream({start(controller){controller.enqueue(new Uint8Array(bytes));controller.close();}})};
}
test('ReportList URL is fixed to official CODAL and scopes one public issuer',()=>{
 const url=buildUrl();
 assert.equal(url.origin,'https://www.codal.ir');
 assert.equal(url.pathname,'/ReportList.aspx');
 assert.equal(url.searchParams.get('Symbol'),'ونوین');
 assert.equal(url.searchParams.get('PageNumber'),'1');
 assert.equal(url.searchParams.get('LetterType'),'-1');
 assert.equal(url.searchParams.has('search'),true);
});
test('recognizes only bounded official-looking ReportList HTML as unverified reachability',()=>{
 const html='<!doctype html><html><head><title>Codal ReportList</title></head><body>codal ReportList</body></html>';
 assert.equal(classify({status:200,contentType:'text/html',body:html}),'OFFICIAL_REPORT_LIST_HTML_RECEIVED_UNVERIFIED');
 assert.equal(classify({status:200,contentType:'application/json',body:'{}'}),'UNVERIFIED_CONTENT_TYPE');
 assert.equal(classify({status:200,contentType:'text/html',body:'<html>generic page</html>'}),'UNVERIFIED_UNRECOGNIZED_PAGE');
 assert.equal(classify({status:403,contentType:'text/html',body:html}),'UNVERIFIED_ACCESS_DENIED');
 assert.equal(classify({status:429,contentType:'text/html',body:html}),'UNVERIFIED_RATE_LIMIT');
});
test('probe uses one GET to fixed official host and rejects redirects',async()=>{
 let called=0;
 const result=await probe({fetchImpl:async(url,options)=>{
  called++;assert.equal(new URL(url).origin,'https://www.codal.ir');
  assert.equal(options.method,'GET');assert.equal(options.redirect,'error');
  assert.equal(options.body,undefined);assert.equal(options.headers.Cookie,undefined);
  return response('<!doctype html><html><title>Codal ReportList</title></html>');
 }});
 assert.equal(called,1);
 assert.equal(result.status,'OFFICIAL_REPORT_LIST_HTML_RECEIVED_UNVERIFIED');
 assert.equal(result.httpStatus,200);
});
test('probe fails closed for oversize and network errors',async()=>{
 const huge=new Uint8Array(MAX_BYTES+1);huge.set(Buffer.from('<html>codal</html>'));
 const size=await probe({fetchImpl:async()=>response(huge,{length:null})});
 assert.equal(size.status,'UNVERIFIED_RESPONSE_SIZE');
 const offline=await probe({fetchImpl:async()=>{throw Object.assign(new TypeError('fetch failed'),{cause:{code:'ENOTFOUND'}});}});
 assert.equal(offline.status,'UNVERIFIED_NETWORK');
 assert.deepEqual(offline.networkCategories,['DNS']);
});
