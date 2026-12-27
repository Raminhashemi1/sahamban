'use strict';
(function(root,factory){
 const quality=typeof module==='object'&&module.exports?require('./market-data-quality-v1.js'):root?.SahambanMarketDataQualityV1;
 const api=factory(quality);
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(root)root.SahambanCandlestickV1=api;
})(typeof globalThis!=='undefined'?globalThis:null,function(quality){
 const SCHEMA='sahamban.candlestick.daily-ohlcv.v2';
 const RULE_VERSION='1.5.0';
 const MAX_ROWS=10000;
 const PATTERN_NAMES=['DOJI','HAMMER','HANGING_MAN','SHOOTING_STAR','INVERTED_HAMMER','BULLISH_ENGULFING','BEARISH_ENGULFING',
  'BULLISH_HARAMI','BEARISH_HARAMI','PIERCING_LINE','DARK_CLOUD_COVER',
  'MORNING_STAR','EVENING_STAR','THREE_WHITE_SOLDIERS','THREE_BLACK_CROWS'];
 function fail(errors){
  return {status:'INSUFFICIENT_EVIDENCE',schema:SCHEMA,errors:[...new Set(errors)],
   patternCatalog:PATTERN_NAMES.slice(),patterns:[],alertCandidates:[],alertsEnabled:false,tradingSignalsEnabled:false,
   sourceStatus:'UNVERIFIED_USER_SUPPLIED',priceBasisStatus:'UNVERIFIED_USER_SUPPLIED',
   note:'No source authentication, price-basis attestation, external notification or trading signal is provided.'};
 }
 function validHttps(value){
  if(typeof value!=='string'||value.length>2048||!value.trim())return false;
  try{const u=new URL(value);return u.protocol==='https:'&&!u.username&&!u.password&&!u.port;}
  catch{return false;}
 }
 function validTimestamp(value){
  if(typeof value!=='string')return false;
  const match=value.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d{1,3})?(Z|([+-])(\d{2}):(\d{2}))$/);
  if(!match)return false;
  const year=Number(match[1]),month=Number(match[2]),day=Number(match[3]);
  const hour=Number(match[4]),minute=Number(match[5]),second=Number(match[6]);
  if(year<1||month<1||month>12||hour>23||minute>59||second>59)return false;
  const leap=year%4===0&&(year%100!==0||year%400===0);
  const days=[31,leap?29:28,31,30,31,30,31,31,30,31,30,31];
  if(day<1||day>days[month-1])return false;
  if(match[8]&&(Number(match[9])>14||Number(match[10])>59||
   (Number(match[9])===14&&Number(match[10])!==0)))return false;
  return Number.isFinite(Date.parse(value));
 }
 function finitePositive(value){return typeof value==='number'&&Number.isFinite(value)&&value>0;}
 function validPriceScale(value){return Number.isSafeInteger(value)&&value>=1&&value<=1000000&&/^10{0,6}$/.test(String(value));}
 function metrics(row){
  const range=row.high-row.low,body=Math.abs(row.close-row.open);
  return {range,body,bodyToRange:range>0?body/range:null,
   upperShadow:row.high-Math.max(row.open,row.close),
   lowerShadow:Math.min(row.open,row.close)-row.low,
   bullish:row.close>row.open,bearish:row.close<row.open};
 }
 function median(values){const s=values.slice().sort((a,b)=>a-b),m=Math.floor(s.length/2);return s.length%2?s[m]:(s[m-1]+s[m])/2;}
 function longBodyWithShortShadows(value){
  return value.range>0&&value.bodyToRange>=0.5&&
   value.upperShadow<=value.range*0.25&&value.lowerShadow<=value.range*0.25;
 }
 function analyzeDailyCandles(input,options={}){
  const errors=[];
  if(!input||typeof input!=='object'||Array.isArray(input)||input.schema!==SCHEMA)
   return fail(['INVALID_OR_UNSUPPORTED_CANDLE_SCHEMA']);
  const symbol=quality?.normalizeSymbol?.(input.symbol),insCode=String(input.insCode??'');
  if(!symbol)errors.push('EXPECTED_SYMBOL_REQUIRED');
  if(!/^\d{8,25}$/.test(insCode))errors.push('INVALID_INSTRUMENT_CODE');
  if(typeof input.market!=='string'||!input.market.trim()||input.market.length>80)errors.push('MARKET_REQUIRED');
  if(!['IRR','TOMAN'].includes(input.priceUnit))errors.push('INVALID_PRICE_UNIT');
  if(!validPriceScale(input.priceScale))errors.push('INVALID_PRICE_SCALE');
  if(!['RAW','ADJUSTED'].includes(input.priceBasis))errors.push('INVALID_PRICE_BASIS');
  if(!['RAW_SHARES','ADJUSTED_SHARES'].includes(input.volumeBasis))errors.push('INVALID_VOLUME_BASIS');
  if(input.sessionFinalized!==true)errors.push('LATEST_DAILY_SESSION_NOT_FINALIZED');
  const source=input.sourceEvidence,basis=input.priceBasisEvidence;
  if(!source||typeof source!=='object'||!source.sourceId||!validHttps(source.sourceUrl)||
   !validTimestamp(source.retrievedAt)||!/^[a-f0-9]{64}$/i.test(String(source.contentSha256??'')))
   errors.push('SOURCE_EVIDENCE_METADATA_INCOMPLETE');
  if(!basis||typeof basis!=='object'||Array.isArray(basis)||basis.basis!==input.priceBasis||
   basis.priceUnit!==input.priceUnit||basis.priceScale!==input.priceScale||
   typeof basis.reference!=='string'||!basis.reference.trim()||basis.reference.length>240||
   !quality||typeof quality.normalizeDate!=='function')
   errors.push('PRICE_BASIS_EVIDENCE_INCOMPLETE');
  const volumeEvidence=input.volumeBasisEvidence;
  if(!volumeEvidence||typeof volumeEvidence!=='object'||Array.isArray(volumeEvidence)||volumeEvidence.basis!==input.volumeBasis||
   typeof volumeEvidence.reference!=='string'||!volumeEvidence.reference.trim()||volumeEvidence.reference.length>240)
   errors.push('VOLUME_BASIS_EVIDENCE_INCOMPLETE');
  if(!Array.isArray(input.rows)||input.rows.length<3||input.rows.length>MAX_ROWS)
   errors.push('DAILY_CANDLE_ROW_COUNT_OUT_OF_RANGE');
  if(errors.length)return fail(errors);
  const rows=[],seen=new Set();let priorDate=null;
  for(let index=0;index<input.rows.length;index++){
   const raw=input.rows[index];
   if(!raw||typeof raw!=='object'||Array.isArray(raw)){errors.push('INVALID_CANDLE_ROW_'+index);continue;}
   let date;
   try{date=quality.normalizeDate(raw.date);}catch{errors.push('INVALID_CANDLE_DATE_'+index);continue;}
   if(seen.has(date)){errors.push('DUPLICATE_CANDLE_DATE_'+date);continue;}
   if(priorDate!==null&&date<=priorDate){errors.push('CANDLE_DATES_NOT_STRICTLY_ASCENDING_'+date);continue;}
   seen.add(date);priorDate=date;
   if(quality.normalizeSymbol(raw.symbol)!==symbol||String(raw.insCode??'')!==insCode)
    errors.push('CANDLE_INSTRUMENT_IDENTITY_MISMATCH_'+date);
   if(raw.priceBasis!==input.priceBasis)errors.push('MIXED_OR_MISSING_CANDLE_PRICE_BASIS_'+date);
   if(raw.priceUnit!==input.priceUnit||raw.priceScale!==input.priceScale)
    errors.push('MIXED_OR_MISSING_CANDLE_PRICE_UNIT_OR_SCALE_'+date);
   if(raw.volumeBasis!==input.volumeBasis)errors.push('MIXED_OR_MISSING_CANDLE_VOLUME_BASIS_'+date);
   if(raw.traded===false){
    if(raw.volume!==0||![raw.open,raw.high,raw.low,raw.close].every(v=>v===null||v===undefined))
     errors.push('INVALID_NO_TRADE_ROW_'+date);
    else rows.push({date,traded:false,volume:0});
    continue;
   }
   if(raw.traded!==true){errors.push('CANDLE_TRADE_STATUS_REQUIRED_'+date);continue;}
   const values=[raw.open,raw.high,raw.low,raw.close];
   if(values.some(v=>!finitePositive(v))){errors.push('INVALID_OHLC_VALUE_'+date);continue;}
   if(raw.low>Math.min(raw.open,raw.close)||raw.high<Math.max(raw.open,raw.close)||raw.high<raw.low)
    errors.push('INVALID_OHLC_RANGE_'+date);
   if(!Number.isSafeInteger(raw.volume)||raw.volume<=0)errors.push('INVALID_TRADED_VOLUME_'+date);
   rows.push({date,symbol,insCode,priceBasis:input.priceBasis,priceUnit:input.priceUnit,priceScale:input.priceScale,open:raw.open,high:raw.high,low:raw.low,
    close:raw.close,volume:raw.volume,traded:true});
  }
  if(errors.length)return fail(errors);
  const tradingRows=rows.filter(x=>x.traded);
  if(tradingRows.length<3)return fail(['AT_LEAST_THREE_TRADED_DAILY_CANDLES_REQUIRED']);
  let firstDate,lastDate;
  try{firstDate=quality.normalizeDate(input.rows[0].date);lastDate=quality.normalizeDate(input.rows.at(-1).date);}
  catch{return fail(['INVALID_CANDLE_COVERAGE_DATES']);}
  const coverageStart=(()=>{try{return quality.normalizeDate(basis.coverageStart);}catch{return null;}})();
  const coverageEnd=(()=>{try{return quality.normalizeDate(basis.coverageEnd);}catch{return null;}})();
  if(!coverageStart||!coverageEnd||coverageStart>firstDate||coverageEnd<lastDate)
   return fail(['PRICE_BASIS_EVIDENCE_DOES_NOT_COVER_FULL_HISTORY']);
  const volumeCoverageStart=(()=>{try{return quality.normalizeDate(volumeEvidence.coverageStart);}catch{return null;}})();
  const volumeCoverageEnd=(()=>{try{return quality.normalizeDate(volumeEvidence.coverageEnd);}catch{return null;}})();
  if(!volumeCoverageStart||!volumeCoverageEnd||volumeCoverageStart>firstDate||volumeCoverageEnd<lastDate)
   return fail(['VOLUME_BASIS_EVIDENCE_DOES_NOT_COVER_FULL_HISTORY']);
  const trendLookback=options.trendLookback??5,contextLookback=options.contextLookback??20;
  const trendThresholdPct=options.trendThresholdPct??1.5;
  const trendEfficiencyThreshold=options.trendEfficiencyThreshold??0.35;
  const dojiMaxBodyToRange=options.dojiMaxBodyToRange??0.1;
  if(!Number.isInteger(trendLookback)||trendLookback<3||trendLookback>20||
   !Number.isInteger(contextLookback)||contextLookback<5||contextLookback>60||
   !Number.isFinite(trendThresholdPct)||trendThresholdPct<0.1||trendThresholdPct>20||
   !Number.isFinite(trendEfficiencyThreshold)||trendEfficiencyThreshold<0.1||trendEfficiencyThreshold>1||
   !Number.isFinite(dojiMaxBodyToRange)||dojiMaxBodyToRange<=0||dojiMaxBodyToRange>=0.3)
   return fail(['INVALID_PATTERN_RULE_OPTIONS']);
  const bars=tradingRows;
  function trendBefore(index){
   if(index<trendLookback)return {status:'INSUFFICIENT_HISTORY',direction:'UNKNOWN',changePct:null};
   const sample=bars.slice(index-trendLookback,index),first=sample[0].close,last=sample.at(-1).close;
   const changePct=(last/first-1)*100;
   const pathLength=sample.slice(1).reduce((sum,row,i)=>sum+Math.abs(row.close-sample[i].close),0);
   const directionalEfficiency=Number.isFinite(pathLength)&&pathLength>0?
    Math.min(1,Math.abs(last-first)/pathLength):0;
   const direction=Number.isFinite(changePct)&&directionalEfficiency>=trendEfficiencyThreshold?
    changePct>=trendThresholdPct?'UP':changePct<=-trendThresholdPct?'DOWN':'SIDEWAYS':'SIDEWAYS';
   return {status:'READY_FOR_REVIEW',direction,changePct,directionalEfficiency,
    directionalEfficiencyThreshold:trendEfficiencyThreshold};
  }
  function contextBefore(index,endIndex){
   const previous=bars.slice(Math.max(0,index-contextLookback),index);
   const support=previous.length>=contextLookback?Math.min(...previous.map(x=>x.low)):null;
   const resistance=previous.length>=contextLookback?Math.max(...previous.map(x=>x.high)):null;
   const volumeHistory=bars.slice(Math.max(0,index-contextLookback),index);
   const averageVolume=volumeHistory.length>=contextLookback?
    volumeHistory.reduce((sum,x)=>sum+x.volume,0)/volumeHistory.length:null;
   const relativeVolume=averageVolume&&averageVolume>0?bars[endIndex].volume/averageVolume:null;
   return {support,resistance,averageVolume,relativeVolume,
    supportResistanceStatus:support!==null&&resistance!==null?'READY_FOR_REVIEW':'INSUFFICIENT_HISTORY',
    relativeVolumeStatus:relativeVolume!==null?'READY_FOR_REVIEW':'INSUFFICIENT_HISTORY'};
  }
  const found=[];
  function add(id,direction,start,end){
   const selected=bars.slice(start,end+1),high=Math.max(...selected.map(x=>x.high)),low=Math.min(...selected.map(x=>x.low));
   const trend=trendBefore(start),context=contextBefore(start,end),endBar=bars[end],shape=metrics(endBar);
   let confirmation={status:'NOT_APPLICABLE',nextDate:null};
   if(direction!=='NEUTRAL'){
    if(end+1>=bars.length)confirmation={status:'PENDING_NEXT_FINALIZED_CANDLE',nextDate:null};
    else{
     const next=bars[end+1],confirmed=direction==='BULLISH'?next.close>high:next.close<low;
     confirmation={status:confirmed?'CONFIRMED':'NOT_CONFIRMED',nextDate:next.date,close:next.close,threshold:direction==='BULLISH'?high:low};
    }
   }
   const contextComplete=trend.status==='READY_FOR_REVIEW'&&context.support!==null&&context.resistance!==null&&context.relativeVolume!==null;
   const relativeVolumeVsMean=context.relativeVolume===null?'UNAVAILABLE':
    context.relativeVolume>=1?'AT_OR_ABOVE_PRIOR_MEAN':'BELOW_PRIOR_MEAN';
   const reviewStrengthStatus=!contextComplete?'LIMITED_CONTEXT':
    direction==='NEUTRAL'?'NEUTRAL_CONTEXT_AVAILABLE':
    confirmation.status==='CONFIRMED'?'CONTEXT_CONFIRMED':
    confirmation.status==='PENDING_NEXT_FINALIZED_CANDLE'?'CONTEXT_PENDING_CONFIRMATION':'CONTEXT_NOT_CONFIRMED';
   const reviewStrength={
    status:reviewStrengthStatus,
    factors:{priorTrendAvailable:trend.status==='READY_FOR_REVIEW',
     supportResistanceAvailable:context.support!==null&&context.resistance!==null,
     relativeVolumeAvailable:context.relativeVolume!==null,relativeVolumeVsMean,
     nextCandleConfirmation:confirmation.status},
    note:'Qualitative context completeness only; not a probability, forecast, expected return or trade recommendation.'
   };
   found.push({patternId:id,direction,ruleVersion:RULE_VERSION,reviewStrength,startDate:bars[start].date,date:endBar.date,
    geometry:{open:endBar.open,high:endBar.high,low:endBar.low,close:endBar.close,body:shape.body,
     range:shape.range,upperShadow:shape.upperShadow,lowerShadow:shape.lowerShadow,bodyToRange:shape.bodyToRange,
     patternHigh:high,patternLow:low},
    context:{priorTrend:trend,support:context.support,resistance:context.resistance,
     averagePriorVolume:context.averageVolume,relativeVolume:context.relativeVolume,
     status:contextComplete?'CONTEXT_COMPLETE_FOR_REVIEW':'PARTIAL_CONTEXT'},
    confirmation,alertKey:[symbol,insCode,id,endBar.date,RULE_VERSION].join('|'),
    alertEligible:false,blockedBy:['OHLCV_SOURCE_NOT_INDEPENDENTLY_AUTHENTICATED','PRICE_BASIS_NOT_INDEPENDENTLY_ATTESTED','ALERT_DELIVERY_GATE_NOT_CONNECTED']});
  }
  for(let i=0;i<bars.length;i++){
   const c=bars[i],m=metrics(c),trend=trendBefore(i);
   if(m.range>0&&m.bodyToRange!==null&&m.bodyToRange<=dojiMaxBodyToRange)add('DOJI','NEUTRAL',i,i);
   if(trend.direction==='DOWN'&&m.body>0&&m.lowerShadow>=2*m.body&&
    m.upperShadow<=0.25*m.range&&Math.max(c.open,c.close)>=c.low+0.6*m.range)
    add('HAMMER','BULLISH',i,i);
   if(trend.direction==='UP'&&m.body>0&&m.lowerShadow>=2*m.body&&
    m.upperShadow<=0.25*m.range&&Math.max(c.open,c.close)>=c.low+0.6*m.range)
    add('HANGING_MAN','BEARISH',i,i);
   if(trend.direction==='UP'&&m.body>0&&m.upperShadow>=2*m.body&&
    m.lowerShadow<=0.25*m.range&&Math.min(c.open,c.close)<=c.low+0.4*m.range)
    add('SHOOTING_STAR','BEARISH',i,i);
   if(trend.direction==='DOWN'&&m.body>0&&m.upperShadow>=2*m.body&&
    m.lowerShadow<=0.25*m.range&&Math.min(c.open,c.close)<=c.low+0.4*m.range)
    add('INVERTED_HAMMER','BULLISH',i,i);
   if(i>=1){
    const p=bars[i-1],pm=metrics(p),priorTrend=trendBefore(i-1);
    const previousBodyHigh=Math.max(p.open,p.close),previousBodyLow=Math.min(p.open,p.close);
    if(priorTrend.direction==='DOWN'&&pm.bearish&&m.bullish&&
     c.open<=p.close&&c.close>=p.open&&m.body>pm.body)
     add('BULLISH_ENGULFING','BULLISH',i-1,i);
    if(priorTrend.direction==='UP'&&pm.bullish&&m.bearish&&
     c.open>=p.close&&c.close<=p.open&&m.body>pm.body)
     add('BEARISH_ENGULFING','BEARISH',i-1,i);
    if(priorTrend.direction==='DOWN'&&pm.bearish&&pm.bodyToRange>=0.5&&m.bullish&&m.body>0&&
     m.body<=pm.body*0.35&&Math.min(c.open,c.close)>=previousBodyLow&&
     Math.max(c.open,c.close)<=previousBodyHigh)
     add('BULLISH_HARAMI','BULLISH',i-1,i);
    if(priorTrend.direction==='UP'&&pm.bullish&&pm.bodyToRange>=0.5&&m.bearish&&m.body>0&&
     m.body<=pm.body*0.35&&Math.min(c.open,c.close)>=previousBodyLow&&
     Math.max(c.open,c.close)<=previousBodyHigh)
     add('BEARISH_HARAMI','BEARISH',i-1,i);
    if(priorTrend.direction==='DOWN'&&pm.bearish&&pm.bodyToRange>=0.5&&m.bullish&&
     c.open<p.low&&c.close>(p.open+p.close)/2&&c.close<p.open)
     add('PIERCING_LINE','BULLISH',i-1,i);
    if(priorTrend.direction==='UP'&&pm.bullish&&pm.bodyToRange>=0.5&&m.bearish&&
     c.open>p.high&&c.close<(p.open+p.close)/2&&c.close>p.open)
     add('DARK_CLOUD_COVER','BEARISH',i-1,i);
   }
   if(i>=2){
    const a=bars[i-2],b=bars[i-1],am=metrics(a),bm=metrics(b),priorTrend=trendBefore(i-2);
    if(priorTrend.direction==='DOWN'&&am.bearish&&am.bodyToRange>=0.5&&
     bm.body<=am.body*0.35&&m.bullish&&c.close>=(a.open+a.close)/2)
     add('MORNING_STAR','BULLISH',i-2,i);
    if(priorTrend.direction==='UP'&&am.bullish&&am.bodyToRange>=0.5&&
     bm.body<=am.body*0.35&&m.bearish&&c.close<=(a.open+a.close)/2)
     add('EVENING_STAR','BEARISH',i-2,i);
   }
   if(i>=2){
    const a=bars[i-2],b=bars[i-1],am=metrics(a),bm=metrics(b);
    if(trendBefore(i-2).direction==='DOWN'&&am.bullish&&bm.bullish&&m.bullish&&
     b.close>a.close&&c.close>b.close&&b.open>=Math.min(a.open,a.close)&&b.open<=Math.max(a.open,a.close)&&
     c.open>=Math.min(b.open,b.close)&&c.open<=Math.max(b.open,b.close)&&
     longBodyWithShortShadows(am)&&longBodyWithShortShadows(bm)&&longBodyWithShortShadows(m))
     add('THREE_WHITE_SOLDIERS','BULLISH',i-2,i);
    if(trendBefore(i-2).direction==='UP'&&am.bearish&&bm.bearish&&m.bearish&&
     b.close<a.close&&c.close<b.close&&b.open>=Math.min(a.open,a.close)&&b.open<=Math.max(a.open,a.close)&&
     c.open>=Math.min(b.open,b.close)&&c.open<=Math.max(b.open,b.close)&&
     longBodyWithShortShadows(am)&&longBodyWithShortShadows(bm)&&longBodyWithShortShadows(m))
     add('THREE_BLACK_CROWS','BEARISH',i-2,i);
   }
  }
  found.sort((a,b)=>a.date.localeCompare(b.date)||a.patternId.localeCompare(b.patternId));
  return {status:'CANDLESTICK_REVIEW_READY',schema:SCHEMA,ruleVersion:RULE_VERSION,
   patternCatalog:PATTERN_NAMES.slice(),instrument:{symbol,insCode,market:input.market.trim()},
   coverage:{firstDate,lastDate,tradedRows:bars.length,noTradeRows:rows.length-bars.length},
   priceBasis:input.priceBasis,priceUnit:input.priceUnit,priceScale:input.priceScale,
   priceBasisStatus:'UNVERIFIED_USER_SUPPLIED',
   priceBasisEvidence:{basis:input.priceBasis,priceUnit:input.priceUnit,priceScale:input.priceScale,
    reference:basis.reference.trim(),coverageStart,coverageEnd,status:'UNVERIFIED_USER_SUPPLIED'},
   volumeBasis:input.volumeBasis,volumeBasisStatus:'UNVERIFIED_USER_SUPPLIED',
   volumeBasisEvidence:{basis:input.volumeBasis,reference:volumeEvidence.reference.trim(),
    coverageStart:volumeCoverageStart,coverageEnd:volumeCoverageEnd,status:'UNVERIFIED_USER_SUPPLIED'},
   source:{sourceId:String(source.sourceId).slice(0,120),sourceUrl:source.sourceUrl,
    retrievedAt:source.retrievedAt,contentSha256:String(source.contentSha256).toLowerCase(),
    status:'UNVERIFIED_USER_SUPPLIED'},
   sessionStatus:'FINALIZED_AS_DECLARED_BY_INPUT',tradingCalendarStatus:'NOT_CONNECTED',
   patterns:found,alertCandidates:found.map(x=>({key:x.alertKey,patternId:x.patternId,date:x.date,
    direction:x.direction,eligible:false,reason:'SOURCE_AND_PRICE_BASIS_GATES_NOT_AUTHENTICATED'})),
   alertsEnabled:false,tradingSignalsEnabled:false,
   methodology:{trendLookback,trendThresholdPct,trendEfficiencyThreshold,contextLookback,dojiMaxBodyToRange,
    trend:'Uses only traded candles before the pattern start date; requires both the net-change threshold and minimum directional efficiency (absolute net displacement divided by total absolute close-to-close path length)',
    supportResistance:'Rolling min low/max high from prior traded sessions only; omitted when lookback is incomplete',
    relativeVolume:'Pattern-ending candle volume divided by the mean of prior traded-session volume using one declared volume basis across the full covered history; omitted when lookback is incomplete. Volume-basis provenance remains unverified.',
    priceScale:'Input OHLC values multiplied by priceScale are expressed in priceUnit; unit and scale must match every row and the basis evidence',
    confirmation:'Uses the next later finalized bar only as a separate confirmation field; never changes the original pattern date',
    noTradeRows:'Retained in coverage counts and excluded from pattern calculations; no missing candle is interpolated',
    limitations:'No Tehran trading-calendar binding or independent session-finalization check; no source authentication, corporate-action attestation, probability, profitability claim, buy/sell signal or automatic order.'},
   note:'Session finalization is only declared by the input; no Tehran trading calendar or independent finalization evidence is connected. Patterns are deterministic chart observations for human review, not trading signals; alerts remain disabled.'};
 }
 return Object.freeze({SCHEMA,RULE_VERSION,PATTERN_NAMES,analyzeDailyCandles});
});
