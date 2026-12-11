'use strict';
// Read-only reachability probe for the official CODAL ReportList web page.
// This does not bypass DDoS controls, solve CAPTCHAs, or treat HTML as financial data.
const fs=require('node:fs');
const {boundedText,networkEvidence}=require('./codal-transport-diagnostic.cjs');
const MAX_BYTES=2*1024*1024;
function buildUrl(){
 const url=new URL('https://www.codal.ir/ReportList.aspx');
 url.search='search&'+new URLSearchParams({
  PageNumber:'1',Symbol:'ونوین',LetterType:'-1',Category:'-1',
  Audited:'true',NotAudited:'true',Consolidatable:'true',
  NotConsolidatable:'true',Childs:'false',Mains:'true',Publisher:'false'
 }).toString();
 return url;
}
function classify({status,contentType,body}){
 const type=String(contentType||'').toLowerCase(),html=String(body||'').trim();
 if(status===429)return 'UNVERIFIED_RATE_LIMIT';
 if(status===401||status===403)return 'UNVERIFIED_ACCESS_DENIED';
 if(status<200||status>=300)return 'UNVERIFIED_HTTP';
 if(!/text\\/html|application\\/xhtml\\+xml/i.test(type))return 'UNVERIFIED_CONTENT_TYPE';
 if(!/^<(?:!doctype\\s+html|html\\b)/i.test(html))return 'UNVERIFIED_NOT_HTML';
 if(!/codal|reportlist|__viewstate|search\\.codal\\.ir/i.test(html))return 'UNVERIFIED_UNRECOGNIZED_PAGE';
 return 'OFFICIAL_REPORT_LIST_HTML_RECEIVED_UNVERIFIED';
}
async function probe({fetchImpl=globalThis.fetch,timeoutMs=15000}={}){
 const url=buildUrl(),controller=new AbortController(),timer=setTimeout(()=>controller.abort(),timeoutMs);
 try{
  const response=await fetchImpl(url.toString(),{
   method:'GET',cache:'no-store',redirect:'error',signal:controller.signal,
   headers:{
    Accept:'text/html,application/xhtml+xml;q=0.9,*/*;q=0.1',
    'Accept-Language':'fa-IR,fa;q=0.9,en;q=0.5',
    'User-Agent':'Mozilla/5.0 (compatible; SahambanCODALReadOnlyProbe/1.0)'
   }
  });
  const contentType=(response.headers?.get('content-type')||'').slice(0,160);
  if(response.status===429)return {status:'UNVERIFIED_RATE_LIMIT',source:url.origin,url:url.href,httpStatus:429};
  if(!response.ok)return {status:response.status===401||response.status===403?'UNVERIFIED_ACCESS_DENIED':'UNVERIFIED_HTTP',
   source:url.origin,url:url.href,httpStatus:response.status,contentType};
  const body=await boundedText(response,MAX_BYTES);
  if(body===null)return {status:'UNVERIFIED_RESPONSE_SIZE',source:url.origin,url:url.href,httpStatus:response.status,contentType};
  const status=classify({status:response.status,contentType,body});
  return {status,source:url.origin,url:url.href,httpStatus:response.status,contentType,
   responseBytes:Buffer.byteLength(body,'utf8'),
   pageMarkers:{reportList:/reportlist/i.test(body),viewState:/__viewstate/i.test(body),codal:/codal/i.test(body)},
   note:'Official HTML page reachability only. No filing metadata, original file, or financial figure is authenticated by this probe.'};
 }catch(error){
  const evidence=networkEvidence(error);
  return {status:evidence.timeout?'UNVERIFIED_TIMEOUT':'UNVERIFIED_NETWORK',source:url.origin,url:url.href,...evidence};
 }finally{clearTimeout(timer);}
}
async function main(){
 const result={checkedAt:new Date().toISOString(),...(await probe())};
 fs.mkdirSync('test-artifacts',{recursive:true});
 fs.writeFileSync('test-artifacts/codal-official-web-v158.json',JSON.stringify(result,null,2)+'\\n');
 console.log('CODAL_OFFICIAL_WEB_STATUS: '+result.status);
 console.log('CODAL_OFFICIAL_WEB_EVIDENCE: '+JSON.stringify(result));
}
if(require.main===module)main().catch(error=>{console.error('official CODAL web probe failed safely',error?.name);process.exitCode=1;});
module.exports={MAX_BYTES,buildUrl,classify,probe};
