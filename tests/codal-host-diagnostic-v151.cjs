'use strict';
// v151: read-only host/DNS differential for CODAL. One request per host, no proxy bypass.
const fs=require('node:fs');
const dns=require('node:dns').promises;
const {networkEvidence,boundedText}=require('./codal-transport-diagnostic.cjs');
const SYMBOL='ونوین';
const TIMEOUT_MS=10000;
const UA='Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const headers={Accept:'text/html,application/json,application/xml,text/xml;q=0.9,*/*;q=0.8','User-Agent':UA,'Accept-Language':'fa-IR,fa;q=0.9,en;q=0.8',Referer:'https://www.codal.ir/'};
async function lookup(host){
 try{return {host,addresses:(await dns.lookup(host,{all:true,verbatim:true})).map(x=>({address:x.address,family:x.family}))};}
 catch(error){return {host,errorCategory:'DNS',code:['EAI_AGAIN','ENOTFOUND','ENODATA'].includes(error?.code)?error.code:'DNS_LOOKUP_FAILED'};}
}
async function probe(name,url,extraHeaders={}){
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),TIMEOUT_MS);
 const started=Date.now();
 try{
  const response=await fetch(url,{method:'GET',cache:'no-store',redirect:'follow',signal:controller.signal,headers:{...headers,...extraHeaders}});
  const body=await boundedText(response,65536);
  return {name,httpStatus:response.status,contentType:response.headers.get('content-type')||'',
   finalHost:new URL(response.url).hostname,bodyBytes:body===null?null:Buffer.byteLength(body),
   bodyPrefix:typeof body==='string'?body.slice(0,100).replace(/[\r\n\t]+/g,' '):null,
   elapsedMs:Date.now()-started};
 }catch(error){
  const e=networkEvidence(error);
  return {name,errorCategory:e.timeout?'TIMEOUT':'NETWORK_ERROR',networkCodes:e.networkCodes,
   networkCategories:e.networkCategories,elapsedMs:Date.now()-started};
 }finally{clearTimeout(timer);}
}
async function doh(host){
 const url='https://cloudflare-dns.com/dns-query?name='+encodeURIComponent(host)+'&type=A';
 const r=await probe('cloudflare_doh_'+host,url,{Accept:'application/dns-json'});
 return r;
}
async function main(){
 const search=new URL('https://search.codal.ir/api/search/v2/q');
 search.search=new URLSearchParams({Symbol:SYMBOL,PageNumber:'1',LetterType:'-1',Category:'-1',TracingNo:'-1',search:'true'}).toString();
 const reportList=new URL('https://www.codal.ir/Reports/ReportList.aspx');
 reportList.search=new URLSearchParams({search:'',PageNumber:'1',Symbol:SYMBOL,LetterType:'-1',Category:'-1'}).toString();
 const hosts=['search.codal.ir','www.codal.ir','codal.ir','excel.codal.ir'];
 const report={checkedAt:new Date().toISOString(),symbol:SYMBOL,scope:'Read-only DNS and one-request-per-official-host connectivity check; no alternate proxy or access-control bypass.'};
 report.dns=await Promise.all(hosts.map(lookup));
 report.doh=await Promise.all(['search.codal.ir','www.codal.ir','excel.codal.ir'].map(doh));
 report.http=await Promise.all([
  probe('codal_search_api_browser_headers',search.toString(),{Origin:'https://www.codal.ir'}),
  probe('codal_official_report_list',reportList.toString(),{Origin:'https://www.codal.ir'}),
  probe('codal_official_homepage','https://www.codal.ir/'),
  probe('codal_excel_host','https://excel.codal.ir/')
 ]);
 const working=report.http.filter(x=>Number.isInteger(x.httpStatus)&&x.httpStatus>=200&&x.httpStatus<400);
 report.verdict=working.length?'AT_LEAST_ONE_OFFICIAL_HOST_REACHABLE':'OFFICIAL_CODAL_HOSTS_UNREACHABLE_FROM_RUNNER';
 fs.mkdirSync('test-artifacts',{recursive:true});
 fs.writeFileSync('test-artifacts/codal-host-diagnostic-v151.json',JSON.stringify(report,null,2)+'\n');
 console.log('CODAL_HOST_V151: '+report.verdict);
 console.log('CODAL_HOST_EVIDENCE: '+JSON.stringify(report));
}
main().catch(error=>{
 const report={checkedAt:new Date().toISOString(),verdict:'DIAGNOSTIC_ERROR',errorName:String(error?.name||'Error').slice(0,80)};
 fs.mkdirSync('test-artifacts',{recursive:true});
 fs.writeFileSync('test-artifacts/codal-host-diagnostic-v151.json',JSON.stringify(report,null,2)+'\n');
 console.log('CODAL_HOST_V151: DIAGNOSTIC_ERROR');
 console.log('CODAL_HOST_EVIDENCE: '+JSON.stringify(report));
});
