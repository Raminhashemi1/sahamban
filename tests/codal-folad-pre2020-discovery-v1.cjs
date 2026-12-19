'use strict';
// Discovery only. No guessed tracing numbers, no PDF requests or financial acceptance.
const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
const {buildRelayRoot,boundedResponseBytes}=require('./codal-iran-relay-document-capture-v1.cjs');
const {normalizeFa}=require('./codal-iran-relay-registration-notice-capture-v1.cjs');
const WINDOWS=Object.freeze([
  Object.freeze({marketDate:20110214,fromDate:'1389/10/01',toDate:'1389/12/29',oldShares:15800000000,newShares:25800000000}),
  Object.freeze({marketDate:20130727,fromDate:'1392/04/01',toDate:'1392/06/31',oldShares:25800000000,newShares:36000000000}),
  Object.freeze({marketDate:20140806,fromDate:'1393/04/01',toDate:'1393/06/31',oldShares:36000000000,newShares:50000000000}),
  Object.freeze({marketDate:20151018,fromDate:'1394/05/01',toDate:'1394/08/30',oldShares:50000000000,newShares:75000000000}),
  Object.freeze({marketDate:20190219,fromDate:'1397/10/01',toDate:'1398/01/31',oldShares:75000000000,newShares:130000000000})
]);
const COVERAGE=require("../docs/evidence/2026-12-19/folad-event-coverage-v1.json");
const GAP_WINDOWS=Object.freeze(COVERAGE.adjustments.filter(x=>x.classification==="UNATTRIBUTED_PRICE_ADJUSTMENT").map(x=>Object.freeze({marketDate:x.date,...x.discoveryWindow,observedPriceDifferenceRial:x.before-x.after})));
const PAGE_CAP=3;
function targets(root,window,page){
  const u=new URL('/v1/codal/search',root);
  u.searchParams.set('symbol','فولاد');u.searchParams.set('pageNumber',String(page));
  u.searchParams.set('fromDate',window.fromDate);u.searchParams.set('toDate',window.toDate);
  const source=new URL('https://search.codal.ir/api/search/v2/q');
  source.search=new URLSearchParams({Symbol:'فولاد',PageNumber:String(page),LetterType:'-1',Category:'-1',TracingNo:'-1',search:'true',FromDate:window.fromDate,ToDate:window.toDate}).toString();
  return {relay:u.href,source:source.href};
}
function classify(title){
  const t=normalizeFa(title);
  if(t.includes('افزایش سرمایه')||t.includes('مجمع عمومی فوق العاده'))return 'CAPITAL_CANDIDATE';
  if(t.includes('مجمع عمومی عادی سالیانه'))return 'DIVIDEND_CANDIDATE';
  return 'OTHER';
}
async function run({appName=process.env.LIARA_APP_NAME,token=process.env.CODAL_RELAY_TOKEN,fetchImpl=globalThis.fetch,mode='capital',outputDir=path.join('test-artifacts',mode==='gaps'?'codal-folad-old-adjustment-gaps-v1':'codal-folad-pre2020-discovery-v1')}={}){
  if(!['capital','gaps'].includes(mode))throw Error('DISCOVERY_MODE_INVALID');
  const windows=mode==='gaps'?GAP_WINDOWS:WINDOWS;
  const root=buildRelayRoot(appName);
  if(typeof token!=='string'||token.length<32)throw Error('CODAL_RELAY_TOKEN_INVALID');
  fs.mkdirSync(outputDir,{recursive:true});
  const report={schema:mode==='gaps'?'sahamban.codal.folad-old-adjustment-gaps.v1':'sahamban.codal.folad-pre2020-discovery.v1',symbol:'فولاد',checkedAt:new Date().toISOString(),windows:[],status:'INCOMPLETE',allHistoryCovered:false,legalEffectiveDatesVerified:false,priceAdjustmentAllowed:false,totalReturnApproved:false};
  let denied=false;
  for(const window of windows){
    if(denied)break;
    const result={...window,pages:[],candidates:[],status:'INCOMPLETE'};
    report.windows.push(result);
    const seen=new Set();let total=null,stable=true;
    for(let page=1;page<=PAGE_CAP;page++){
      const target=targets(root,window,page);
      const row={page,sourceUrl:target.source,status:'INCOMPLETE'};result.pages.push(row);
      try{
        const response=await fetchImpl(target.relay,{method:'GET',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(20000),headers:{Authorization:'Bearer '+token,Accept:'application/json'}});
        row.httpStatus=response.status;
        if(response.status!==200)throw Error('RELAY_HTTP_'+response.status);
        const h=response.headers;
        if(response.redirected||h.get('x-sahamban-relay-transport')!=='iran'||h.get('x-sahamban-relay-source')!=='CODAL_DIRECT'||h.get('x-sahamban-relay-upstream-status')!=='200'||h.get('x-sahamban-relay-upstream-url')!==target.source||!String(h.get('content-type')||'').includes('application/json'))throw Error('PROVENANCE_UNVERIFIED');
        const bytes=await boundedResponseBytes(response);
        if(!bytes||bytes.length>2*1024*1024)throw Error('SEARCH_BYTES_UNVERIFIED');
        row.file=window.marketDate+'-page-'+page+'.json';row.byteCount=bytes.length;row.sha256=crypto.createHash('sha256').update(bytes).digest('hex');
        fs.writeFileSync(path.join(outputDir,row.file),bytes);
        const payload=JSON.parse(bytes.toString('utf8'));
        if(!Array.isArray(payload?.Letters)||!Number.isSafeInteger(Number(payload.Total))||payload.Total===null||Number(payload.Total)<0)throw Error('SEARCH_SCHEMA_UNVERIFIED');
        const n=Number(payload.Total);
        if(total===null)total=n;else if(total!==n)stable=false;
        row.total=n;row.rows=payload.Letters.length;
        for(const letter of payload.Letters){
          const id=String(letter?.TracingNo??'');
          if(!/^[1-9]\d{0,11}$/.test(id)||normalizeFa(letter?.Symbol)!=='فولاد'||typeof letter.Title!=='string')throw Error('SEARCH_ROW_IDENTITY_UNVERIFIED');
          if(seen.has(id)){stable=false;continue;}
          seen.add(id);
          const kind=classify(letter.Title);
          if(kind!=='OTHER')result.candidates.push({tracingNo:id,title:letter.Title,publishDateTime:letter.PublishDateTime??null,kind,hasPdf:letter.HasPdf===true,hasHtml:letter.HasHtml===true});
        }
        row.status='OFFICIAL_SEARCH_BYTES_CAPTURED';
        if(stable&&seen.size===total){result.status='WINDOW_SEARCH_COMPLETE';break;}
        if(!payload.Letters.length){result.status='PAGINATION_INCOMPLETE';break;}
      }catch(error){row.error=String(error?.message||error).slice(0,160);if([401,403,429].includes(row.httpStatus))denied=true;break;}
    }
    result.uniqueRows=seen.size;result.reportedTotal=total;
    if(result.status==='INCOMPLETE'&&result.pages.length===PAGE_CAP&&result.pages.every(x=>x.status==='OFFICIAL_SEARCH_BYTES_CAPTURED'))result.status='PAGE_CAP_OR_UNSTABLE_PAGINATION';
  }
  report.status=report.windows.length===windows.length&&report.windows.every(x=>x.status==='WINDOW_SEARCH_COMPLETE')?(mode==='gaps'?'EIGHT_BOUNDED_GAP_WINDOWS_COMPLETE':'FIVE_BOUNDED_WINDOWS_COMPLETE'):'PARTIAL_DISCOVERY';
  fs.writeFileSync(path.join(outputDir,'capture.json'),JSON.stringify(report,null,2)+'\n');
  console.log((mode==='gaps'?'CODAL_FOLAD_OLD_ADJUSTMENT_GAPS: ':'CODAL_FOLAD_PRE2020: ')+JSON.stringify(report));
  return report;
}
if(require.main===module)run({mode:process.argv[2]||'capital'}).then(r=>{if(!['FIVE_BOUNDED_WINDOWS_COMPLETE','EIGHT_BOUNDED_GAP_WINDOWS_COMPLETE'].includes(r.status))process.exitCode=1;}).catch(e=>{console.error(String(e?.message||e).slice(0,160));process.exitCode=1;});
module.exports={WINDOWS,GAP_WINDOWS,PAGE_CAP,targets,classify,run};
