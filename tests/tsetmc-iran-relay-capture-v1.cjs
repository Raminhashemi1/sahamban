'use strict';
// Capture fixed official Folad responses from the existing temporary Iran relay.
// Transport success is distinct from freshness, legal adjustment and physical-device acceptance.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { buildRelayRoot, boundedResponseBytes } = require('./codal-iran-relay-document-capture-v1.cjs');
const quality = require('../market-data-quality-v1.js');
const { classifyTehranQuoteFreshness } = require('./market-freshness-v111.cjs');
const code = '46348559193224090';
const origin = 'https://cdn.tsetmc.com';
const targets = {
  search: ['/api/Instrument/GetInstrumentSearch/' + encodeURIComponent('فولاد'), 'instrumentSearch'],
  quote: ['/api/ClosingPrice/GetClosingPriceInfo/' + code, 'closingPriceInfo'],
  history: ['/api/ClosingPrice/GetClosingPriceDailyList/' + code + '/0', 'closingPriceDaily'],
  adjustments: ['/api/ClosingPrice/GetPriceAdjustList/' + code, 'priceAdjust'],
  shares: ['/api/Instrument/GetInstrumentShareChange/' + code, 'instrumentShareChange']
};
async function run({ appName = process.env.LIARA_APP_NAME, token = process.env.CODAL_RELAY_TOKEN,
  fetchImpl = globalThis.fetch, outputDir = path.join('test-artifacts','tsetmc-iran-relay-v1') } = {}) {
  const root = buildRelayRoot(appName);
  if (typeof token !== 'string' || token.length < 32) throw Error('RELAY_TOKEN_INVALID');
  fs.mkdirSync(outputDir,{recursive:true});
  const report = { schema:'sahamban.tsetmc.iran.capture.v1', startedAt:new Date().toISOString(),
    symbol:'فولاد', insCode:code, requests:[], transportStatus:'INCOMPLETE',
    quoteAcceptance:'UNVERIFIED', physicalDeviceAccepted:false, priceAdjustmentAllowed:false, totalReturnApproved:false };
  const payloads = {};
  for (const [role,[suffix,key]] of Object.entries(targets)) {
    const upstreamUrl=origin+suffix;
    const record={role,upstreamUrl,checkedAt:new Date().toISOString(),status:'INCOMPLETE'};
    report.requests.push(record);
    try {
      const response=await fetchImpl(root+'/v1/tsetmc/folad/'+role,{
        method:'GET',redirect:'error',cache:'no-store',signal:AbortSignal.timeout(20000),
        headers:{Authorization:'Bearer '+token,Accept:'application/json'}
      });
      record.httpStatus=response.status;
      if(response.status!==200) {
        // Only retain a known local error label, never an arbitrary response body.
        const type=response.headers.get('content-type')||'';
        const length=response.headers.get('content-length');
        if (/json/i.test(type) && /^\d+$/.test(length||'') && Number(length)<=4096) {
          const detail=await response.json().catch(()=>null);
          if (typeof detail?.error==='string' && /^(?:NOT_FOUND|TSETMC_[A-Z_]{1,60}|UNAUTHORIZED|RELAY_RATE_LIMITED)$/.test(detail.error)) record.relayError=detail.error;
        }
        throw Error('RELAY_HTTP_'+response.status);
      }
      if(response.redirected || response.headers.get('x-sahamban-relay-transport')!=='iran' ||
        response.headers.get('x-sahamban-relay-source')!=='TSETMC_DIRECT' ||
        response.headers.get('x-sahamban-relay-upstream-status')!=='200' ||
        response.headers.get('x-sahamban-relay-upstream-url')!==upstreamUrl ||
        !/json/i.test(response.headers.get('content-type')||'')) throw Error('PROVENANCE_UNVERIFIED');
      const bytes=await boundedResponseBytes(response);
      if(!bytes||bytes.length>2*1024*1024) throw Error('PAYLOAD_SIZE_INVALID');
      const hash=crypto.createHash('sha256').update(bytes).digest('hex');
      if(response.headers.get('x-sahamban-relay-payload-sha256')!==hash) throw Error('HASH_MISMATCH');
      record.file=role+'.json';record.sha256=hash;record.byteCount=bytes.length;
      fs.writeFileSync(path.join(outputDir,record.file),bytes);
      const data=JSON.parse(bytes.toString('utf8'))?.[key];
      if(role==='quote' ? (!data||typeof data!=='object'||Array.isArray(data)) : !Array.isArray(data)) throw Error('SCHEMA_UNVERIFIED');
      record.status='OFFICIAL_PAYLOAD_CAPTURED';record.rowCount=Array.isArray(data)?data.length:1;
      payloads[role]=data;
    } catch (e) {
      record.error=String(e?.message||e).slice(0,160);
      // Do not continue if the source explicitly denies access or rate limits.
      if([401,403,404,429].includes(record.httpStatus)) break;
    }
  }
  report.transportStatus=report.requests.length===5&&report.requests.every(x=>x.status==='OFFICIAL_PAYLOAD_CAPTURED')
    ? 'ALL_FIVE_OFFICIAL_PAYLOADS_CAPTURED':'INCOMPLETE';
  try {
    if(!Array.isArray(payloads.search)||!payloads.quote||!Array.isArray(payloads.history)) throw Error('REQUIRED_MARKET_PAYLOADS_MISSING');
    const exact=payloads.search.filter(x=>quality.normalizeSymbol(x.lVal18AFC)==='فولاد');
    if(exact.length!==1||String(exact[0].insCode)!==code) throw Error('INSTRUMENT_IDENTITY_UNVERIFIED');
    const q=payloads.quote;
    if(q.insCode!==undefined&&String(q.insCode)!==code) throw Error('QUOTE_IDENTITY_MISMATCH');
    const price=Number(q.pClosing??q.pc);
    if(!Number.isFinite(price)||price<=0) throw Error('QUOTE_PRICE_INVALID');
    const date=quality.normalizeDate(q.dEven??q.date??q.lastDate);
    const h=quality.normalizeDailyHistory(payloads.history,{expectedInsCode:code,minRows:15});
    const same=h.rows.filter(x=>x.date===date);
    const baseline=h.rows.find(x=>x.date==='20261215');
    report.quote={date,closingPriceRial:price,lastTradeTime:q.lastHEven??null,
      historyRows:h.rowCount,latestHistoryDate:h.lastDate,sameDayClose:same.length===1?same[0].close:null,
      workbookBaselineDate:'20261215',workbookBaselineClose:5950,officialBaselineClose:baseline?.close??null,
      workbookBaselineReread:false};
    const freshness=classifyTehranQuoteFreshness({marketDate:date,lastTradeTime:q.lastHEven,now:new Date(),maxAgeMinutes:15});
    report.quote.freshness=freshness;
    report.quoteAcceptance=same.length!==1||same[0].close!==price?'UNVERIFIED_HISTORY_MISMATCH':
      freshness.status==='FRESH'?'AUTOMATED_QUOTE_CHECK_PASSED':freshness.status;
  }catch(e){report.quoteError=String(e?.message||e).slice(0,160);}
  report.finishedAt=new Date().toISOString();
  fs.writeFileSync(path.join(outputDir,'capture.json'),JSON.stringify(report,null,2)+'\n');
  console.log('TSETMC_IRAN_CAPTURE: '+JSON.stringify(report));
  return report;
}
if(require.main===module)run().then(r=>{if(r.transportStatus!=='ALL_FIVE_OFFICIAL_PAYLOADS_CAPTURED')process.exitCode=1;})
  .catch(e=>{console.error('TSETMC_IRAN_CAPTURE_FATAL: '+String(e?.message||e).slice(0,160));process.exitCode=1;});
module.exports={run};
