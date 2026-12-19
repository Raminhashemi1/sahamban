'use strict';
// One bounded, read-only discovery request to the official Tehran Stock Exchange
// public database landing page. It does not authenticate, download market data,
// enumerate arbitrary links, or access user/portfolio data.
const fs=require('node:fs');
const crypto=require('node:crypto');

const TARGET='https://www.tse.ir/tsedb/main-page';
const MAX_BYTES=512*1024;
const report={
 schema:'sahamban.tse-db-public-portal-probe.v1',
 checked_at:new Date().toISOString(),
 url:TARGET,
 scope:'Single bounded GET to the official TSE database landing page; no credentials, no data export, no account creation, no user data.',
 status:'RUNNING'
};

function write(status,details={}){
 report.status=status;
 Object.assign(report,details);
 fs.mkdirSync('test-artifacts',{recursive:true});
 fs.writeFileSync('test-artifacts/tse-db-public-portal-probe-v1.json',JSON.stringify(report,null,2)+'\n');
 console.log('TSEDB_PUBLIC_PORTAL_STATUS: '+status);
}
function classify(error){
 const code=error?.cause?.code||error?.code||null;
 if(error?.name==='AbortError'||error?.name==='TimeoutError'||code==='UND_ERR_CONNECT_TIMEOUT'||code==='UND_ERR_HEADERS_TIMEOUT'||code==='ETIMEDOUT')
  return {status:'UNVERIFIED_NETWORK_TIMEOUT',errorName:error?.name||null,errorCode:code};
 if(['ENOTFOUND','EAI_AGAIN','EAI_FAIL','ENODATA'].includes(code))
  return {status:'UNVERIFIED_DNS',errorName:error?.name||null,errorCode:code};
 if(typeof code==='string'&&(/TLS|SSL|CERT/.test(code)))
  return {status:'UNVERIFIED_TLS',errorName:error?.name||null,errorCode:code};
 return {status:'UNVERIFIED_NETWORK',errorName:error?.name||null,errorCode:code};
}
async function readBounded(response){
 const reader=response.body?.getReader();
 if(!reader)return '';
 const decoder=new TextDecoder();
 let total=0,text='';
 try{
  for(;;){
   const part=await reader.read();
   if(part.done)break;
   total+=part.value?.byteLength||0;
   if(total>MAX_BYTES){await reader.cancel().catch(()=>{});throw Error('TSEDB_PAGE_TOO_LARGE');}
   text+=decoder.decode(part.value,{stream:true});
  }
  return text+decoder.decode();
 }finally{try{reader.releaseLock();}catch(_){}}
}
function safePaths(attribute,tag,html){
 const patterns=[
  new RegExp('<'+tag+'\\b[^>]*?\\b'+attribute+'\\s*=\\s*"([^"]{1,500})"','gi'),
  new RegExp("<"+tag+"\\b[^>]*?\\b"+attribute+"\\s*=\\s*'([^']{1,500})'","gi")
 ];
 const values=[];
 for(const re of patterns){
  for(const match of html.matchAll(re)){
   const value=match[1].trim();
   if(!value||value.startsWith('//'))continue;
   try{
    const url=new URL(value,TARGET);
    if(url.origin==='https://www.tse.ir')values.push(url.pathname);
   }catch(_){}
   if(values.length>=30)break;
  }
 }
 return [...new Set(values)].slice(0,30);
}
(async()=>{
 try{
  const response=await fetch(TARGET,{
   method:'GET',cache:'no-store',redirect:'manual',
   headers:{Accept:'text/html,application/xhtml+xml;q=0.9,*/*;q=0.1','User-Agent':'Mozilla/5.0 (compatible; SahambanReadOnlyAudit/1.0)'},
   signal:AbortSignal.timeout(9000)
  });
  const location=response.headers.get('location');
  if(response.status>=300&&response.status<400){
   let host=null;
   try{host=location?new URL(location,TARGET).host:null;}catch(_){}
   write('UNVERIFIED_REDIRECT_NOT_FOLLOWED',{http_status:response.status,redirect_host:host});
   return;
  }
  const contentType=response.headers.get('content-type')||'';
  const declared=Number(response.headers.get('content-length')||0);
  if(declared>MAX_BYTES){write('UNVERIFIED_PAGE_TOO_LARGE',{http_status:response.status,content_type:contentType,declared_bytes:declared});return;}
  const html=await readBounded(response);
  const title=html.match(/<title[^>]*>([\s\S]{0,300}?)<\/title>/i)?.[1]?.replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim()||null;
  const scripts=safePaths('src','script',html);
  const forms=safePaths('action','form',html);
  const apiHints=[...new Set((html.match(/(?:\/api\/[A-Za-z0-9_./{}-]{2,160}|https:\/\/www\.tse\.ir\/[A-Za-z0-9_./{}-]*api[A-Za-z0-9_./{}-]*)/gi)||[]).slice(0,20))];
  const base={
   http_status:response.status,ok:response.ok,content_type:contentType,
   body_bytes:Buffer.byteLength(html),body_sha256:crypto.createHash('sha256').update(html).digest('hex'),
   page_title:title,script_paths:scripts,form_paths:forms,api_path_hints:apiHints
  };
  if(!response.ok){write('UNVERIFIED_HTTP_RESPONSE',base);return;}
  if(!/html|xhtml/i.test(contentType)){write('UNVERIFIED_UNEXPECTED_CONTENT_TYPE',base);return;}
  if(!title&&!scripts.length&&!forms.length){write('UNVERIFIED_UNRECOGNIZED_PAGE',base);return;}
  write('LANDING_PAGE_FETCHED_SCHEMA_DISCOVERY_ONLY',base);
 }catch(error){
  const failure=classify(error);
  write(failure.status,{error_name:failure.errorName,error_code:failure.errorCode});
 }
})().catch(error=>write('UNVERIFIED_PROBE_ERROR',{error_name:error?.name||null,error_code:error?.code||null}));
