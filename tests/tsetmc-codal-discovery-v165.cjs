'use strict';
// Discovery only: fixed public issuer, no credentials, no portfolio, no attachment fetch, no claims of authenticity.
const fs=require('node:fs');
const {boundedText,networkEvidence}=require('./codal-transport-diagnostic.cjs');
const API='https://cdn.tsetmc.com/api',SYMBOL='ونوین';
const norm=v=>String(v??'').replace(/[\s\u200c\u200e\u200f]/g,'').replace(/ي/g,'ی').replace(/ك/g,'ک');
const exactCode=v=>typeof v==='string'&&/^\d{8,25}$/.test(v);
async function get(path){
 try{
 const res=await fetch(API+path,{method:'GET',redirect:'error',cache:'no-store',signal:AbortSignal.timeout(12000),headers:{Accept:'application/json','User-Agent':'Mozilla/5.0 (compatible; SahambanReadOnlyCheck/1.0)'}});
 const httpStatus=res.status,contentType=res.headers.get('content-type')||'';
 if(!res.ok)return {status:'UNVERIFIED_HTTP',httpStatus};
 if(!/json/i.test(contentType))return {status:'UNVERIFIED_CONTENT_TYPE',httpStatus,contentType};
 const raw=await boundedText(res);
 if(raw===null)return {status:'UNVERIFIED_RESPONSE_SIZE',httpStatus};
 try{return {status:'JSON_RECEIVED',httpStatus,data:JSON.parse(raw)}}catch{return {status:'UNVERIFIED_JSON',httpStatus}}
 }catch(e){return {status:'UNVERIFIED_NETWORK',...networkEvidence(e)}}
}
const limit=v=>typeof v==='string'?v.slice(0,400):typeof v==='number'&&Number.isSafeInteger(v)?v:null;
async function main(){
 const report={checkedAt:new Date().toISOString(),symbol:SYMBOL,source:API,scope:'Exchange disclosure index discovery only; not official document or financial figure verification',originalReportVerified:false,figuresVerified:false,tradingSignalsEnabled:false,results:[]};
 const search=await get('/Instrument/GetInstrumentSearch/'+encodeURIComponent(SYMBOL));
 const rows=search.data?.instrumentSearch;
 const exact=Array.isArray(rows)?rows.filter(x=>norm(x.lVal18AFC)===norm(SYMBOL)&&exactCode(x.insCode)):[];
 const codes=[...new Set(exact.map(x=>x.insCode))];
 report.search={status:search.status,httpStatus:search.httpStatus??null,networkCategories:search.networkCategories??[],exactCodes:codes};
 if(codes.length>0&&codes.length<=3){
 for(const code of codes){
  const found=await get('/Codal/GetPreparedDataByInsCode/20/'+code);
  const items=found.data?.preparedData;
  const accepted=Array.isArray(items)?items.filter(x=>norm(x.symbol)===norm(SYMBOL)&&/^\d{1,20}$/.test(String(x.tracingNo??''))&&(typeof x.tracingNo==='string'||Number.isSafeInteger(x.tracingNo))&&typeof x.title==='string'&&x.title.trim()&&typeof x.publishDateTime_Gregorian==='string'&&x.publishDateTime_Gregorian.trim()):[];
  report.results.push({code,status:found.status,httpStatus:found.httpStatus??null,networkCategories:found.networkCategories??[],schemaKeys:found.data&&typeof found.data==='object'?Object.keys(found.data):[],rows:Array.isArray(items)?items.length:null,matchingMetadata:accepted.length,sample:accepted.slice(0,5).map(x=>Object.fromEntries(['symbol','title','tracingNo','publishDateTime_Gregorian','publishDateTime_DEven','hasExcelReport','hasPDFReport','mainTableRowID'].map(k=>[k,limit(x[k])]))),firstRowKeys:Array.isArray(items)&&items[0]?Object.keys(items[0]):[]});
 }
 }
 report.status=report.results.some(x=>x.matchingMetadata>0)?'EXCHANGE_INDEX_METADATA_DISCOVERED_UNVERIFIED':'EXCHANGE_INDEX_DISCOVERY_UNVERIFIED';
 fs.mkdirSync('test-artifacts',{recursive:true});fs.writeFileSync('test-artifacts/tsetmc-codal-discovery-v165.json',JSON.stringify(report,null,2)+'\n');console.log('TSETMC_CODAL_DISCOVERY '+JSON.stringify(report));
}
main().catch(e=>{console.error('DIAGNOSTIC_ERROR '+String(e.name));process.exitCode=1;});
