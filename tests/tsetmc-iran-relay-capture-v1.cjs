'use strict';
// Capture fixed official Folad responses from the existing temporary Iran relay.
// Transport success is distinct from freshness, legal adjustment and physical-device acceptance.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { buildRelayRoot, boundedResponseBytes } = require('./codal-iran-relay-document-capture-v1.cjs');
const quality = require('../market-data-quality-v1.js');
const { classifyTehranQuoteFreshness,tehranParts } = require('./market-freshness-v111.cjs');
const {parseExactIdentityJson,exactCode}=require('../tsetmc-exact-identity-v1.js');
const code = '46348559193224090';
const origin = 'https://cdn.tsetmc.com';
const initialTargets = {
  search: ['/api/Instrument/GetInstrumentSearch/' + encodeURIComponent('فولاد'), 'instrumentSearch'],
  quote: ['/api/ClosingPrice/GetClosingPriceInfo/' + code, 'closingPriceInfo'],
  history: ['/api/ClosingPrice/GetClosingPriceDailyList/' + code + '/0', 'closingPriceDaily'],
  adjustments: ['/api/ClosingPrice/GetPriceAdjustList/' + code, 'priceAdjust'],
  shares: ['/api/Instrument/GetInstrumentShareChange/' + code, 'instrumentShareChange']
};
const recheckTargets = Object.freeze({
  instrument: ['/api/Instrument/GetInstrumentInfo/' + code, 'instrumentInfo'],
  'daily-20261219': ['/api/ClosingPrice/GetClosingPriceDaily/' + code + '/20261219', 'closingPriceDaily'],
  'intraday-20261219': ['/api/ClosingPrice/GetClosingPriceHistory/' + code + '/20261219', 'closingPriceHistory']
});
const tradeTargets = Object.freeze({
  'trades-20261219': ['/api/Trade/GetTradeHistory/' + code + '/20261219/true', 'tradeHistory']
});
const sessionDay=20261220;
const nextSessionDate=20270102;
const sessionTargets=Object.freeze({
  quote:initialTargets.quote,
  'daily-20261220':['/api/ClosingPrice/GetClosingPriceDaily/'+code+'/20261220','closingPriceDaily'],
  'trades-20261220':['/api/Trade/GetTradeHistory/'+code+'/20261220/true','tradeHistory']
});
const watchTargets=Object.freeze({
  'marketwatch-session':['/api/ClosingPrice/GetMarketWatch?market=0&industrialGroup=&paperTypes%5B0%5D=1&paperTypes%5B1%5D=2&paperTypes%5B2%5D=3&paperTypes%5B3%5D=4&paperTypes%5B4%5D=5&paperTypes%5B5%5D=6&paperTypes%5B6%5D=7&paperTypes%5B7%5D=8&paperTypes%5B8%5D=9&showTraded=false&withBestLimits=false&hEven=0&RefID=0','marketwatch'],
  'trades-current':['/api/Trade/GetTrade/'+code,'trade']
});
const nextSessionTargets=Object.freeze({
  instrument:recheckTargets.instrument,
  'daily-20270102':['/api/ClosingPrice/GetClosingPriceDaily/'+code+'/20270102','closingPriceDaily'],
  quote:initialTargets.quote,
  'marketwatch-session':watchTargets['marketwatch-session'],
  'trades-current':watchTargets['trades-current']
});
const followupTargets=Object.freeze({
  'recent-history-12':['/api/ClosingPrice/GetClosingPriceDailyList/'+code+'/12','closingPriceDaily'],
  'trades-20261220-detail':['/api/Trade/GetTradeHistory/'+code+'/20261220/false','tradeHistory'],
  'codal-13663-attachment-metadata':['/api/Codal/GetFileAttachmentByTracingNo/13663','fileAttachment']
});
const attachment13663Targets=Object.freeze({
  'codal-13663-attachment-metadata':followupTargets['codal-13663-attachment-metadata']
});
function safeOfficialCodalPdfUrl(value){
  if(typeof value!=='string'||value.length>2048||/[\s\\\u0000-\u001f\u007f]/.test(value))return null;
  let url;try{url=new URL(value,'https://codal.ir');}catch{return null;}
  if(url.protocol!=='https:'||url.origin!=='https://codal.ir'||url.username||url.password||url.hash||
    url.pathname.toLowerCase()!=='/reports/downloadfile.aspx'||url.searchParams.size!==1||
    url.searchParams.getAll('id').length!==1||!/^[A-Za-z0-9+/_=-]{8,256}$/.test(url.searchParams.get('id')||''))return null;
  return url.href;
}
function summarizeCodalAttachmentMetadata(rows){
  if(!Array.isArray(rows))throw Error('ATTACHMENT_METADATA_SCHEMA_UNVERIFIED');
  if(rows.length===0)return {rowCount:0,rowKeys:[],fieldInventory:[],identifiers:[],fileSizeBytes:null,
    fileKind:'NONE',fileNameExtensions:[],officialDownloadUrls:[],rawPersisted:false};
  if(rows.length!==1)throw Error('ATTACHMENT_METADATA_ROW_COUNT_UNEXPECTED');
  const row=rows[0];
  if(!row||typeof row!=='object'||Array.isArray(row))throw Error('ATTACHMENT_METADATA_ROW_SCHEMA_UNVERIFIED');
  const rowKeys=Object.keys(row).filter(k=>/^[A-Za-z][A-Za-z0-9_]{0,63}$/.test(k)).sort();
  const fieldInventory=rowKeys.map(key=>{
    const value=row[key];
    return {key,type:value===null?'null':Array.isArray(value)?'array':typeof value,
      stringLength:typeof value==='string'?value.length:null};
  });
  const identifiers=[];
  for(const key of rowKeys){
    if(!/^(?:fileId|attachmentId|documentId|fileGuid)$/i.test(key))continue;
    const value=row[key];
    if(typeof value==='string'&&/^[A-Za-z0-9+/_=-]{6,256}$/.test(value))identifiers.push({field:key,value});
    else if(typeof value==='number'&&Number.isSafeInteger(value)&&value>0)identifiers.push({field:key,value:String(value)});
  }
  const sizes=rowKeys.filter(k=>/^(?:fileSize|size|byteCount)$/i.test(k)).map(k=>row[k])
    .filter(v=>Number.isSafeInteger(v)&&v>0&&v<=20*1024*1024);
  const kindValues=rowKeys.filter(k=>/^(?:fileType|fileExtension|extension|contentType|mimeType)$/i.test(k))
    .map(k=>row[k]).filter(v=>typeof v==='string').map(v=>v.toLowerCase());
  const fileKind=kindValues.some(v=>v.includes('pdf'))?'PDF':kindValues.length?'OTHER':'UNKNOWN';
  const fileNameFields=rowKeys.filter(k=>/^(?:fileName|attachmentName|name)$/i.test(k)).map(k=>row[k]).filter(v=>typeof v==='string'&&v.length<=256);
  const extensions=[...new Set(fileNameFields.map(v=>/\.([A-Za-z0-9]{1,8})$/.exec(v)?.[1]?.toLowerCase()).filter(Boolean))];
  const officialDownloadUrls=[...new Set(rowKeys.filter(k=>/^(?:url|fileUrl|downloadUrl|downloadLink|filePath)$/i.test(k))
    .map(k=>safeOfficialCodalPdfUrl(row[k])).filter(Boolean))];
  return {rowCount:1,rowKeys,fieldInventory,identifiers,fileSizeBytes:sizes.length===1?sizes[0]:null,
    fileKind,fileNameExtensions:extensions,officialDownloadUrls,rawPersisted:false};
}
function assessFollowup(payloads){
  const history=Array.isArray(payloads['recent-history-12'])?payloads['recent-history-12']:[];
  const trades=Array.isArray(payloads['trades-20261220-detail'])?payloads['trades-20261220-detail']:[];
  const positive=v=>Number.isSafeInteger(v)&&v>0;
  const validTime=t=>positive(t)&&t<240000&&Math.floor(t/100)%100<60&&t%100<60;
  const dayRows=history.filter(r=>r?.dEven===sessionDay);
  const day=dayRows.length===1&&exactCode(dayRows[0].insCode)===code&&positive(dayRows[0].pClosing)&&positive(dayRows[0].pDrCotVal)?dayRows[0]:null;
  const identified=trades.filter(r=>exactCode(r?.insCode)===code&&r.dEven===sessionDay&&validTime(r.hEven)&&positive(r.pTran)&&positive(r.qTitTran)&&positive(r.nTran)&&(r.canceled===false||r.canceled===0));
  const latest=identified.reduce((a,b)=>!a||b.hEven>a.hEven||b.hEven===a.hEven&&b.nTran>a.nTran?b:a,null);
  return {marketDate:sessionDay,historyRows:history.length,exactDateRows:dayRows.length,identifiedDatedClose:day!==null,
    closingPriceRial:day?.pClosing??null,lastPriceRial:day?.pDrCotVal??null,recordTime:day&&validTime(day.hEven)?day.hEven:null,
    tradeRows:trades.length,identifiedNonCanceledTradeRows:identified.length,latestIdentifiedTradeTime:latest?.hEven??null,
    numericLastPriceCorroborated:!!day&&!!latest&&day.pDrCotVal===latest.pTran,
    attachmentMetadataRows:payloads['codal-13663-attachment-metadata']?.rowCount??null,
    directDecisionVerified:false,quoteAcceptance:'UNVERIFIED',liveAcceptance:false,completeTradeSequenceVerified:false,physicalDeviceAccepted:false,priceAdjustmentAllowed:false,totalReturnApproved:false};
}
function assessWatch(payloads,now,expectedDate=sessionDay){
  const expectedDay=Number(expectedDate);
  const rows=Array.isArray(payloads['marketwatch-session'])?payloads['marketwatch-session']:[];
  const trades=Array.isArray(payloads['trades-current'])?payloads['trades-current']:[];
  const symbols=rows.filter(x=>quality.normalizeSymbol(x?.lva)==='فولاد');
  const ids=rows.filter(x=>exactCode(x?.insCode)===code);
  const row=symbols.length===1&&ids.length===1&&symbols[0]===ids[0]?ids[0]:null;
  const positive=v=>Number.isSafeInteger(v)&&v>0;
  // Accept observed aliases only when all supplied values agree. Do not infer date or time.
  const agree=(x,keys)=>{
    const values=keys.filter(k=>Object.hasOwn(x||{},k)).map(k=>x[k]);
    return values.length&&values.every(v=>positive(v)&&v===values[0])?values[0]:null;
  };
  const last=agree(row,['pDrCotVal','pdv']),close=agree(row,['pClosing','pcl']);
  const date=agree(row,['dEven','deven']);
  const recordTime=agree(row,['hEven','heven']);
  const tradeTime=agree(row,['lastHEven']);
  const freshness=classifyTehranQuoteFreshness({marketDate:date,lastTradeTime:tradeTime,now,maxAgeMinutes:15});
  const candidates=trades.filter(x=>last!==null&&tradeTime!==null&&x?.hEven===tradeTime&&x.pTran===last&&positive(x.qTitTran)&&positive(x.nTran)&&(x.canceled===0||x.canceled===false));
  const identified=candidates.filter(x=>exactCode(x.insCode)===code&&x.dEven===expectedDay);
  const open=sessionOpen(now,expectedDay);
  return {marketDate:expectedDay,sessionOpen:open,marketwatchRows:rows.length,exactSymbolRows:symbols.length,exactCodeRows:ids.length,
    symbolAndCodeMatched:!!row,explicitMarketDateMatched:date===expectedDay,recordTime,lastTradeTime:tradeTime,
    closingPriceRial:close,lastPriceRial:last,freshness,tradeRows:trades.length,timePriceCandidateRows:candidates.length,explicitIdentityDateCandidateRows:identified.length,
    matchingIdentifiedTrade:!!row&&date===expectedDay&&close!==null&&last!==null&&open&&freshness.status==='FRESH'&&identified.length===1&&candidates.length===1,
    // Market-watch record time is not automatically last trade time, and the experimental schema has no approved contract.
    quoteAcceptance:'UNVERIFIED',liveAcceptance:false,completeTradeSequenceVerified:false,physicalDeviceAccepted:false,priceAdjustmentAllowed:false,totalReturnApproved:false};
}
function sessionOpen(now=new Date(),expectedDate=sessionDay){
  const p=tehranParts(now);
  return p.date===String(expectedDate)&&classifyTehranQuoteFreshness({
    marketDate:p.date,lastTradeTime:p.hour*10000+p.minute*100+p.second,now,maxAgeMinutes:0
  }).status==='FRESH';
}
function nextSessionWindowOpen(now=new Date()){
  return sessionOpen(now,nextSessionDate);
}
function nextSessionManualFallbackOpen(now=new Date()){
  const p=tehranParts(now);
  return sessionOpen(now,nextSessionDate)&&p.secondsOfDay>=11*60*60+10*60;
}
function assessNextSession(payloads,now){
  const positive=v=>Number.isSafeInteger(v)&&v>0;
  const single=value=>Array.isArray(value)?(value.length===1?value[0]:null):value;
  const instrument=single(payloads.instrument);
  const daily=single(payloads['daily-20270102']);
  const quote=single(payloads.quote);
  const instrumentMetadataVerified=!!instrument&&exactCode(instrument.insCode)===code&&
    quality.normalizeSymbol(instrument.lVal18AFC)==='فولاد'&&instrument.instrumentID==='IRO1FOLD0001';
  const dailyRecordVerified=!!daily&&exactCode(daily.insCode)===code&&daily.dEven===nextSessionDate&&positive(daily.pClosing);
  const quoteIdentityVerified=!!quote&&exactCode(quote.insCode)===code&&quote.dEven===nextSessionDate&&
    positive(quote.pClosing)&&positive(quote.pDrCotVal);
  const watch=assessWatch(payloads,now,nextSessionDate);
  const quoteClosingMatchesDaily=!!quote&&!!daily&&positive(quote.pClosing)&&quote.pClosing===daily.pClosing;
  const quoteClosingMatchesMarketwatch=!!quote&&positive(quote.pClosing)&&quote.pClosing===watch.closingPriceRial;
  const quoteLastMatchesMarketwatch=!!quote&&positive(quote.pDrCotVal)&&quote.pDrCotVal===watch.lastPriceRial;
  // A matching last price alone is insufficient if the quote snapshot and
  // MarketWatch refer to different trades. Require the exact trade timestamp too.
  const quoteLastTradeTimeMatchesMarketwatch=!!quote&&positive(quote.lastHEven)&&
    quote.lastHEven===watch.lastTradeTime;
  const dailyClosingMatchesMarketwatch=!!daily&&positive(daily.pClosing)&&daily.pClosing===watch.closingPriceRial;
  const strictLiveEvidenceMatched=nextSessionWindowOpen(now)&&instrumentMetadataVerified&&dailyRecordVerified&&
    quoteIdentityVerified&&quoteClosingMatchesDaily&&quoteClosingMatchesMarketwatch&&
    quoteLastMatchesMarketwatch&&quoteLastTradeTimeMatchesMarketwatch&&
    dailyClosingMatchesMarketwatch&&watch.matchingIdentifiedTrade;
  return {marketDate:nextSessionDate,instrumentMetadataVerified,dailyRecordVerified,quoteIdentityVerified,
    quoteDate:quote?.dEven??null,dailyDate:daily?.dEven??null,
    quoteClosingPriceRial:positive(quote?.pClosing)?quote.pClosing:null,
    dailyClosingPriceRial:positive(daily?.pClosing)?daily.pClosing:null,
    quoteLastPriceRial:positive(quote?.pDrCotVal)?quote.pDrCotVal:null,
    quoteLastTradeTime:quote?.lastHEven??null,
    quoteClosingMatchesDaily,quoteClosingMatchesMarketwatch,quoteLastMatchesMarketwatch,
    quoteLastTradeTimeMatchesMarketwatch,dailyClosingMatchesMarketwatch,marketwatch:watch,strictLiveEvidenceMatched,
    quoteAcceptance:'UNVERIFIED',liveAcceptance:false,completeTradeSequenceVerified:false,
    physicalDeviceAccepted:false,priceAdjustmentAllowed:false,totalReturnApproved:false};
}
function assessSession(payloads,now){
  const q=payloads.quote;
  const rawDaily=payloads['daily-20261220'];
  const day=Array.isArray(rawDaily)?(rawDaily.length===1?rawDaily[0]:null):rawDaily;
  const rows=Array.isArray(payloads['trades-20261220'])?payloads['trades-20261220']:[];
  const positive=v=>Number.isSafeInteger(v)&&v>0;
  const quoteIdentity=exactCode(q?.insCode)===code&&q?.dEven===sessionDay;
  const dailyIdentity=exactCode(day?.insCode)===code&&day?.dEven===sessionDay;
  const closeMatches=positive(q?.pClosing)&&q.pClosing===day?.pClosing;
  const fresh=classifyTehranQuoteFreshness({marketDate:q?.dEven,lastTradeTime:q?.lastHEven,now,maxAgeMinutes:15});
  // Integer cancellation flag 0 observed in Run23; not a verified provider contract.
  const pairs=rows.filter(x=>x?.hEven===q?.lastHEven&&positive(q?.pDrCotVal)&&x?.pTran===q.pDrCotVal&&positive(x?.qTitTran)&&positive(x?.nTran)&&(x.canceled===0||x.canceled===false));
  const identified=pairs.filter(x=>exactCode(x.insCode)===code&&x.dEven===sessionDay);
  return {marketDate:sessionDay,sessionOpen:sessionOpen(now),quoteIdentity,dailyIdentity,closeMatches,freshness:fresh,
    tradeRows:rows.length,timePriceCandidateRows:pairs.length,explicitIdentityDateCandidateRows:identified.length,
    quoteLastTime:q?.lastHEven??null,quoteClosingPriceRial:q?.pClosing??null,dailyRecordTime:day?.hEven??null,
    quoteLastPriceRial:q?.pDrCotVal??null,
    numericTradeNumberMatchesQuoteCount:pairs.length===1&&pairs[0].nTran===q?.zTotTran,
    strictDatedEvidenceMatched:sessionOpen(now)&&quoteIdentity&&dailyIdentity&&closeMatches&&fresh.status==='FRESH'&&identified.length===1&&pairs.length===1,
    quoteAcceptance:'UNVERIFIED',liveAcceptance:false,completeTradeSequenceVerified:false,physicalDeviceAccepted:false,priceAdjustmentAllowed:false,totalReturnApproved:false};
}
function assessTrades(rows) {
  // A dated trade-time/price diagnostic only. Summary semantics, cancellation
  // completeness and the quote snapshot are not established by this endpoint.
  const day=20261219, sampleTime=121003, samplePrice=6160;
  const list=Array.isArray(rows)?rows:[];
  const validTime=t=>Number.isSafeInteger(t)&&t>0&&t<240000&&Math.floor(t/100)%100<60&&t%100<60;
  const positive=v=>Number.isSafeInteger(v)&&v>0;
  const valid=r=>r&&exactCode(r.insCode)===code&&r.dEven===day&&validTime(r.hEven)&&positive(r.pTran)&&positive(r.qTitTran)&&r.canceled===false;
  const verified=list.filter(valid);
  const candidates=list.filter(r=>r?.hEven===sampleTime&&r?.pTran===samplePrice);
  const exact=verified.filter(r=>r.hEven===sampleTime&&r.pTran===samplePrice);
  const latest=verified.length?Math.max(...verified.map(r=>r.hEven)):null;
  return {marketDate:day,summaryRequested:true,rowCount:list.length,explicitIdentityDateAndNonCancellationRows:verified.length,
    sampleTime,samplePriceRial:samplePrice,timePriceCandidateRows:candidates.length,explicitlyIdentifiedSampleRows:exact.length,
    candidatePairStatus:exact.length?'IDENTIFIED_NONCANCELED_TIME_PRICE_PAIR_PRESENT':candidates.length?'TIME_PRICE_PAIR_WITHOUT_COMPLETE_IDENTITY_DATE_OR_CANCELLATION':'PAIR_NOT_FOUND',
    latestExplicitlyIdentifiedTradeTime:latest,
    completeTradeSequenceVerified:false,quoteSnapshotVerified:false,quoteAcceptance:'UNVERIFIED',
    liveAcceptance:false,physicalDeviceAccepted:false,priceAdjustmentAllowed:false,totalReturnApproved:false};
}
function assessRecheck(payloads) {
  // A diagnostic only: endpoint agreement is not an independent provider or contract.
  // Never coerce unsafe numeric identifiers to strings.
  const date = 20261219;
  const sample = { dEven:date, hEven:121003, pClosing:6180, pDrCotVal:6160,
    priceYesterday:6000, zTotTran:26885, qTotTran5J:2609832043 };
  const exactId = x => typeof x === 'string' && x === code;
  const m = payloads.instrument;
  const meta = !!m && exactId(m.insCode) && quality.normalizeSymbol(m.lVal18AFC)==='فولاد' &&
    m.instrumentID==='IRO1FOLD0001';
  const single = value => Array.isArray(value) ? (value.length===1 ? value[0] : null) : value;
  const daily = single(payloads['daily-20261219']);
  const dayVerified = !!daily && exactId(daily.insCode) && daily.dEven===date &&
    typeof daily.pClosing==='number' && Number.isFinite(daily.pClosing) && daily.pClosing>0 &&
    typeof daily.zTotTran==='number' && daily.zTotTran>0;
  const rows = payloads['intraday-20261219'];
  const candidates = Array.isArray(rows) ? rows.filter(x=>x?.hEven===sample.hEven) : [];
  const exactSample = candidates.length===1 && exactId(candidates[0].insCode) &&
    Object.keys(sample).every(key=>candidates[0][key]===sample[key]);
  return { marketDate:date, sample, instrumentMetadataVerified:meta,
    datedRecordVerified:dayVerified, datedCloseRial:dayVerified?daily.pClosing:null,
    intradayRows:Array.isArray(rows)?rows.length:null, sameTimestampRows:candidates.length,
    archivedSnapshotFieldsAndIdentityMatched:exactSample,
    snapshotCorroboration:meta&&dayVerified&&exactSample?'EXACT_FIELDS_CORROBORATED_BY_SEPARATE_ENDPOINTS':'UNVERIFIED',
    quoteAcceptance:'UNVERIFIED', liveAcceptance:false, physicalDeviceAccepted:false,
    priceAdjustmentAllowed:false,totalReturnApproved:false };
}
function createPublicNextSessionManifest(report) {
  if (!report || report.mode !== 'nextsession20270102' || !Array.isArray(report.requests)) {
    throw Error('PUBLIC_MARKET_MANIFEST_SOURCE_INVALID');
  }
  const diagnostic = report.nextSessionDiagnostic && typeof report.nextSessionDiagnostic === 'object'
    ? report.nextSessionDiagnostic : {};
  const marketwatch = diagnostic.marketwatch && typeof diagnostic.marketwatch === 'object'
    ? diagnostic.marketwatch : {};
  const safeCount = value => Number.isSafeInteger(value) && value >= 0 ? value : null;
  const safeStatus = value => value === 'OFFICIAL_PAYLOAD_CAPTURED' ? value : 'INCOMPLETE';
  const safeHash = value => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value) ? value : null;

  return {
    schema: 'sahamban.tsetmc.public-market-manifest.v1',
    captureDate: String(nextSessionDate),
    generatedAt: typeof report.finishedAt === 'string' ? report.finishedAt : null,
    mode: 'nextsession20270102',
    transportStatus: report.transportStatus === 'NEXT_SESSION_FIVE_PAYLOADS_CAPTURED'
      ? 'NEXT_SESSION_FIVE_PAYLOADS_CAPTURED' : 'INCOMPLETE',
    requestCount: report.requests.length,
    requests: report.requests.map(record => ({
      role: typeof record?.role === 'string' && /^[a-z0-9-]{1,64}$/.test(record.role)
        ? record.role : 'UNKNOWN',
      status: safeStatus(record?.status),
      httpStatus: Number.isInteger(record?.httpStatus) && record.httpStatus >= 100 && record.httpStatus <= 599
        ? record.httpStatus : null,
      sha256: safeHash(record?.sha256),
      byteCount: safeCount(record?.byteCount),
      rowCount: safeCount(record?.rowCount)
    })),
    checks: {
      instrumentMetadataVerified: diagnostic.instrumentMetadataVerified === true,
      dailyRecordVerified: diagnostic.dailyRecordVerified === true,
      quoteIdentityVerified: diagnostic.quoteIdentityVerified === true,
      quoteClosingMatchesDaily: diagnostic.quoteClosingMatchesDaily === true,
      quoteClosingMatchesMarketwatch: diagnostic.quoteClosingMatchesMarketwatch === true,
      quoteLastMatchesMarketwatch: diagnostic.quoteLastMatchesMarketwatch === true,
      quoteLastTradeTimeMatchesMarketwatch: diagnostic.quoteLastTradeTimeMatchesMarketwatch === true,
      dailyClosingMatchesMarketwatch: diagnostic.dailyClosingMatchesMarketwatch === true,
      marketwatchSymbolAndCodeMatched: marketwatch.symbolAndCodeMatched === true,
      matchingIdentifiedTrade: marketwatch.matchingIdentifiedTrade === true,
      strictLiveEvidenceMatched: diagnostic.strictLiveEvidenceMatched === true
    },
    acceptance: {
      quoteAcceptance: 'UNVERIFIED',
      liveAcceptance: false,
      completeTradeSequenceVerified: false,
      physicalDeviceAccepted: false,
      priceAdjustmentAllowed: false,
      totalReturnApproved: false
    },
    rawPayloadsIncluded: false
  };
}

async function run({ appName = process.env.LIARA_APP_NAME, token = process.env.CODAL_RELAY_TOKEN,
  fetchImpl = globalThis.fetch, mode = 'initial', clock=()=>new Date(), outputDir = path.join('test-artifacts',mode==='attachment13663'?'tsetmc-folad-13663-attachment-v1':mode==='followup20'?'tsetmc-iran-folad-followup-20261220-v1':mode==='nextsession20270102'?'tsetmc-iran-folad-live-20270102-v1':mode==='watch20'?'tsetmc-iran-folad-watch-20261220-v1':mode==='session20'?'tsetmc-iran-folad-session-20261220-v1':mode==='trades'?'tsetmc-iran-folad-trades-v1':mode==='recheck'?'tsetmc-iran-folad-recheck-v1':'tsetmc-iran-relay-v1') } = {}) {
  if(!['initial','recheck','trades','session20','watch20','nextsession20270102','followup20','attachment13663'].includes(mode)) throw Error('INVALID_CAPTURE_MODE');
   if((mode==='session20'||mode==='watch20')&&!sessionOpen(clock()))throw Error('OUTSIDE_FIXED_TEHRAN_SESSION');
   if(mode==='nextsession20270102'&&!nextSessionWindowOpen(clock()))throw Error('OUTSIDE_APPROVED_NEXT_TEHRAN_SESSION');
  const targets=mode==='attachment13663'?attachment13663Targets:mode==='followup20'?followupTargets:mode==='nextsession20270102'?nextSessionTargets:mode==='watch20'?watchTargets:mode==='session20'?sessionTargets:mode==='trades'?tradeTargets:mode==='recheck'?recheckTargets:initialTargets;
  const root = buildRelayRoot(appName);
  if (typeof token !== 'string' || token.length < 32) throw Error('RELAY_TOKEN_INVALID');
  fs.mkdirSync(outputDir,{recursive:true});
  const report = { schema:'sahamban.tsetmc.iran.capture.v1', startedAt:new Date().toISOString(),
    symbol:'فولاد', insCode:code, mode, requests:[], transportStatus:'INCOMPLETE',
    quoteAcceptance:'UNVERIFIED', physicalDeviceAccepted:false, priceAdjustmentAllowed:false, totalReturnApproved:false };
  const payloads = {};
  for (const [role,[suffix,key]] of Object.entries(targets)) {
    const upstreamUrl=origin+suffix;
    const record={role,upstreamUrl,checkedAt:clock().toISOString(),status:'INCOMPLETE'};
    report.requests.push(record);
    try {
      if((mode==='session20'||mode==='watch20')&&!sessionOpen(clock()))throw Error('OUTSIDE_FIXED_TEHRAN_SESSION');
       if(mode==='nextsession20270102'&&!nextSessionWindowOpen(clock()))throw Error('OUTSIDE_APPROVED_NEXT_TEHRAN_SESSION');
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
          if (typeof detail?.error==='string' && /^(?:NOT_FOUND|INVALID_TSETMC_FIXED_TARGET|TSETMC_[A-Z_]{1,60}|UNAUTHORIZED|RELAY_RATE_LIMITED)$/.test(detail.error)) record.relayError=detail.error;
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
      // CODAL attachment metadata may contain personal fields or untrusted URLs.
      // Keep only a fixed-size digest and count; do not log or persist the raw metadata.
      if(role==='codal-13663-attachment-metadata'){
        record.sha256=hash;record.byteCount=bytes.length;record.rawPersisted=false;
        let metadata;
        try{metadata=parseExactIdentityJson(bytes.toString('utf8'))?.[key];}catch{throw Error('ATTACHMENT_METADATA_SCHEMA_UNVERIFIED');}
        if(!Array.isArray(metadata))throw Error('ATTACHMENT_METADATA_SCHEMA_UNVERIFIED');
        record.rowCount=metadata.length;
        if(mode==='attachment13663'){
          const summary=summarizeCodalAttachmentMetadata(metadata);
          record.status=metadata.length===0?'ATTACHMENT_METADATA_EMPTY':'ATTACHMENT_METADATA_SANITIZED';
          record.metadataSummary=summary;payloads[role]=summary;
        }else{
          record.status='ATTACHMENT_METADATA_COUNT_CAPTURED';
          payloads[role]={rowCount:metadata.length};
        }
        continue;
      }
      record.file=role+'.json';record.sha256=hash;record.byteCount=bytes.length;
      fs.writeFileSync(path.join(outputDir,record.file),bytes);
      const data=parseExactIdentityJson(bytes.toString('utf8'))?.[key];
      const object=!!data&&typeof data==='object'&&!Array.isArray(data);
      if(role==='quote'||role==='instrument') {
        if(!object) throw Error('SCHEMA_UNVERIFIED');
      }else if(role==='daily-20261219'||role==='daily-20261220'||role==='daily-20270102') {
        if(!object&&!Array.isArray(data)) throw Error('SCHEMA_UNVERIFIED');
      }else if(!Array.isArray(data)) throw Error('SCHEMA_UNVERIFIED');
      record.status='OFFICIAL_PAYLOAD_CAPTURED';record.rowCount=Array.isArray(data)?data.length:1;
      payloads[role]=data;
    } catch (e) {
      record.error=String(e?.message||e).slice(0,160);
      // Do not continue if the source explicitly denies access or rate limits.
      if([401,403,404,429].includes(record.httpStatus)) break;
    }
  }
  const attachmentMetadataRecord=report.requests.find(x=>x.role==='codal-13663-attachment-metadata');
  report.transportStatus=report.requests.length===Object.keys(targets).length&&report.requests.every(x=>x.status==='OFFICIAL_PAYLOAD_CAPTURED'||x.role==='codal-13663-attachment-metadata'&&['ATTACHMENT_METADATA_COUNT_CAPTURED','ATTACHMENT_METADATA_SANITIZED','ATTACHMENT_METADATA_EMPTY'].includes(x.status))
    ? (mode==='attachment13663'?(attachmentMetadataRecord?.status==='ATTACHMENT_METADATA_EMPTY'?'CODAL_13663_ATTACHMENT_METADATA_EMPTY':'CODAL_13663_ATTACHMENT_METADATA_CAPTURED'):mode==='followup20'?'FOLLOWUP_TRANSPORT_COMPLETE':mode==='watch20'?'WATCH_TWO_PAYLOADS_CAPTURED':mode==='session20'?'SESSION_THREE_PAYLOADS_CAPTURED':mode==='trades'?'DATED_TRADE_PAYLOAD_CAPTURED':mode==='recheck'?'ALL_THREE_RECHECK_PAYLOADS_CAPTURED':mode==='nextsession20270102'?'NEXT_SESSION_FIVE_PAYLOADS_CAPTURED':'ALL_FIVE_OFFICIAL_PAYLOADS_CAPTURED'):'INCOMPLETE';
  if(mode==='attachment13663') report.attachmentDiagnostic=payloads['codal-13663-attachment-metadata']||null;
  else if(mode==='followup20') report.followupDiagnostic=assessFollowup(payloads);
  else if(mode==='watch20') report.watchDiagnostic=assessWatch(payloads,clock());
   else if(mode==='nextsession20270102') report.nextSessionDiagnostic=assessNextSession(payloads,clock());
  else if(mode==='session20') report.sessionDiagnostic=assessSession(payloads,clock());
  else if(mode==='trades') report.tradeDiagnostic=assessTrades(payloads['trades-20261219']);
  else if(mode==='recheck') report.recheck=assessRecheck(payloads);
  else try {
    if(!Array.isArray(payloads.search)||!payloads.quote||!Array.isArray(payloads.history)) throw Error('REQUIRED_MARKET_PAYLOADS_MISSING');
    const exact=payloads.search.filter(x=>quality.normalizeSymbol(x.lVal18AFC)==='فولاد');
    if(exact.length!==1||exactCode(exact[0].insCode)!==code) throw Error('INSTRUMENT_IDENTITY_UNVERIFIED');
    const q=payloads.quote;
    if(exactCode(q.insCode)!==code) throw Error('QUOTE_IDENTITY_MISMATCH');
    const price=Number(q.pClosing??q.pc);
    if(!Number.isFinite(price)||price<=0) throw Error('QUOTE_PRICE_INVALID');
    const date=quality.normalizeDate(q.dEven??q.date??q.lastDate);
    if(payloads.history.some(row=>exactCode(row?.insCode)!==code))throw Error('HISTORY_IDENTITY_UNVERIFIED');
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
  if (mode === 'nextsession20270102') {
    const publicManifest = createPublicNextSessionManifest(report);
    fs.writeFileSync(path.join(outputDir,'public-manifest.json'),JSON.stringify(publicManifest,null,2)+'\n');
    console.log('TSETMC_IRAN_PUBLIC_CAPTURE_MANIFEST: '+JSON.stringify(publicManifest));
  } else {
    console.log('TSETMC_IRAN_CAPTURE: '+JSON.stringify(report));
  }
  return report;
}
if(require.main===module)run({mode:process.argv[2]||'initial'}).then(r=>{if(!['ALL_FIVE_OFFICIAL_PAYLOADS_CAPTURED','ALL_THREE_RECHECK_PAYLOADS_CAPTURED','DATED_TRADE_PAYLOAD_CAPTURED','SESSION_THREE_PAYLOADS_CAPTURED','WATCH_TWO_PAYLOADS_CAPTURED','NEXT_SESSION_FIVE_PAYLOADS_CAPTURED','FOLLOWUP_TRANSPORT_COMPLETE','CODAL_13663_ATTACHMENT_METADATA_CAPTURED','CODAL_13663_ATTACHMENT_METADATA_EMPTY'].includes(r.transportStatus))process.exitCode=1;})
  .catch(e=>{console.error('TSETMC_IRAN_CAPTURE_FATAL: '+String(e?.message||e).slice(0,160));process.exitCode=1;});
module.exports={run,assessRecheck,assessTrades,sessionOpen,nextSessionWindowOpen,nextSessionManualFallbackOpen,assessNextSession,assessSession,assessWatch,assessFollowup,summarizeCodalAttachmentMetadata,safeOfficialCodalPdfUrl,createPublicNextSessionManifest};
