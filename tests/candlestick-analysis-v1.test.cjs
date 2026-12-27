'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {analyzeDailyCandles,SCHEMA,PATTERN_NAMES,RULE_VERSION}=require('../candlestick-analysis-v1.js');
function bar(day,open,high,low,close,volume=1000,extra={}){
 return {date:'202612'+String(day).padStart(2,'0'),symbol:'فولاد',insCode:'12345678',
  priceBasis:'RAW',priceUnit:'IRR',priceScale:1,volumeBasis:'RAW_SHARES',traded:true,open,high,low,close,volume,...extra};
}
function input(rows,patch={}){
 return {schema:SCHEMA,symbol:'فولاد',insCode:'12345678',market:'TSE',
  priceBasis:'RAW',priceUnit:'IRR',priceScale:1,volumeBasis:'RAW_SHARES',sessionFinalized:true,
  sourceEvidence:{sourceId:'LOCAL_FIXTURE',sourceUrl:'https://example.com/daily',
   retrievedAt:'2026-12-26T08:00:00.000Z',contentSha256:'a'.repeat(64)},
  priceBasisEvidence:{basis:'RAW',priceUnit:'IRR',priceScale:1,reference:'fixture-only',coverageStart:'20261201',coverageEnd:'20261231'},
  volumeBasisEvidence:{basis:'RAW_SHARES',reference:'fixture-only',coverageStart:'20261201',coverageEnd:'20261231'},
  rows,...patch};
}
function downtrend(){
 return [bar(1,101,102,99,100),bar(2,99,100,96,97),bar(3,98,99,94,95),
  bar(4,96,97,92,93),bar(5,94,95,90,91)];
}
function uptrend(){
 return [bar(1,99,101,98,100),bar(2,101,104,100,103),bar(3,104,106,103,105),
  bar(4,106,109,105,108),bar(5,109,112,108,111)];
}
test('requires explicit matching price unit and scale in packet, basis evidence and every candle',()=>{
 const rows=[bar(1,100,102,99,101),bar(2,101,103,100,102),bar(3,102,104,101,103)];
 const missingUnit=input(rows);delete missingUnit.priceUnit;
 assert.ok(analyzeDailyCandles(missingUnit).errors.includes('INVALID_PRICE_UNIT'));
 const invalidScale=input(rows,{priceScale:3});
 assert.ok(analyzeDailyCandles(invalidScale).errors.includes('INVALID_PRICE_SCALE'));
 const wrongBasis=input(rows,{priceBasisEvidence:{...input(rows).priceBasisEvidence,priceScale:1000}});
 assert.ok(analyzeDailyCandles(wrongBasis).errors.includes('PRICE_BASIS_EVIDENCE_INCOMPLETE'));
 const mixedRows=rows.map((row,index)=>index===1?{...row,priceUnit:'TOMAN'}:row);
 assert.ok(analyzeDailyCandles(input(mixedRows)).errors.some(x=>x.startsWith('MIXED_OR_MISSING_CANDLE_PRICE_UNIT_OR_SCALE_')));
 const scaled=input(rows,{priceScale:1000,priceBasisEvidence:{basis:'RAW',priceUnit:'IRR',priceScale:1000,reference:'fixture-scaled',coverageStart:'20261201',coverageEnd:'20261231'},rows:rows.map(row=>({...row,priceScale:1000}))});
 assert.equal(analyzeDailyCandles(scaled).status,'CANDLESTICK_REVIEW_READY');
});
test('detects doji and keeps the result review-only with no enabled alerts',()=>{
 const rows=[bar(1,100,110,90,100),bar(2,100,110,90,100.5),bar(3,100,111,99,105)];
 const result=analyzeDailyCandles(input(rows));
 assert.equal(result.status,'CANDLESTICK_REVIEW_READY');
 assert.equal(result.priceUnit,'IRR');
 assert.equal(result.priceScale,1);
 assert.ok(result.patterns.some(x=>x.patternId==='DOJI'&&x.date==='20261202'));
 assert.equal(result.alertsEnabled,false);
 assert.equal(result.tradingSignalsEnabled,false);
 assert.equal(result.sessionStatus,'FINALIZED_AS_DECLARED_BY_INPUT');
 assert.equal(result.tradingCalendarStatus,'NOT_CONNECTED');
 assert.ok(result.alertCandidates.every(x=>x.eligible===false));
});
test('detects hammer only after a prior downtrend',()=>{
 const rows=[...downtrend(),bar(6,92,96,80,95),bar(7,95,100,94,99)];
 const result=analyzeDailyCandles(input(rows));
 assert.ok(result.patterns.some(x=>x.patternId==='HAMMER'&&x.direction==='BULLISH'));
});
test('detects shooting star only after a prior uptrend',()=>{
 const rows=[...uptrend(),bar(6,111,130,109,113),bar(7,113,116,110,112)];
 const result=analyzeDailyCandles(input(rows));
 assert.ok(result.patterns.some(x=>x.patternId==='SHOOTING_STAR'&&x.direction==='BEARISH'));
});
test('detects bullish and bearish engulfing with the required prior trend',()=>{
 const bull=[...downtrend(),bar(6,93,94,89,90),bar(7,89,96,88,95),bar(8,95,97,94,96)];
 const bear=[...uptrend(),bar(6,109,112,108,111),bar(7,112,113,105,106),bar(8,106,108,104,105)];
 assert.ok(analyzeDailyCandles(input(bull)).patterns.some(x=>x.patternId==='BULLISH_ENGULFING'));
 assert.ok(analyzeDailyCandles(input(bear)).patterns.some(x=>x.patternId==='BEARISH_ENGULFING'));
});
test('detects morning star and evening star on three closed daily candles',()=>{
 const morning=[...downtrend(),bar(6,93,94,87,88,10000),bar(7,87.5,89,86.5,87.8,15000),bar(8,88,93,87.5,92,20000),bar(9,92,94,91,93)];
 const evening=[...uptrend(),bar(6,110,113,109,112),bar(7,112.2,113,111,112),bar(8,112,113,108,109),bar(9,109,110,107,108)];
 assert.ok(analyzeDailyCandles(input(morning)).patterns.some(x=>x.patternId==='MORNING_STAR'));
 const contextual=analyzeDailyCandles(input(morning.slice(0,8)),{contextLookback:5});
 const morningPattern=contextual.patterns.find(x=>x.patternId==='MORNING_STAR');
 assert.ok(morningPattern);
 assert.equal(morningPattern.context.averagePriorVolume,1000);
 assert.equal(morningPattern.context.relativeVolume,20);
 assert.ok(analyzeDailyCandles(input(evening)).patterns.some(x=>x.patternId==='EVENING_STAR'));
});
test('detects three white soldiers and three black crows after opposite prior trends',()=>{
 const soldiers=[...downtrend(),bar(6,91,95,90,94),bar(7,92,97,91.5,96),bar(8,94,99,93.5,98),bar(9,98,100,97,99)];
 const crows=[...uptrend(),bar(6,111,111.5,106,107),bar(7,109,109.5,104,105),bar(8,107,107.5,102,103),bar(9,103,104,101,102)];
 assert.ok(analyzeDailyCandles(input(soldiers)).patterns.some(x=>x.patternId==='THREE_WHITE_SOLDIERS'));
 assert.ok(analyzeDailyCandles(input(crows)).patterns.some(x=>x.patternId==='THREE_BLACK_CROWS'));
});
test('three white soldiers and three black crows require long bodies and short shadows on every candle',()=>{
 const weakSoldiers=[...downtrend(),bar(6,91,93.5,80,93.5),bar(7,92,94,91.5,93.5),bar(8,93,95,92.5,94.5),bar(9,94.5,96,94,95)];
 const weakCrows=[...uptrend(),bar(6,111,125,108,108),bar(7,109,109.5,107.5,108),bar(8,108,108.5,106.5,107),bar(9,107,108,106,106.5)];
 const soldierResult=analyzeDailyCandles(input(weakSoldiers));
 const crowResult=analyzeDailyCandles(input(weakCrows));
 assert.ok(!soldierResult.patterns.some(x=>x.patternId==='THREE_WHITE_SOLDIERS'));
 assert.ok(!crowResult.patterns.some(x=>x.patternId==='THREE_BLACK_CROWS'));
});
test('rejects invalid OHLC, noninteger volume, duplicate/out-of-order dates and wrong instrument',()=>{
 const invalid=input([bar(1,100,90,80,95),bar(2,100,110,90,105),bar(3,100,110,90,105)]);
 assert.ok(analyzeDailyCandles(invalid).errors.includes('INVALID_OHLC_RANGE_20261201'));
 const volume=input([bar(1,100,110,90,105,1.5),bar(2,100,110,90,105),bar(3,100,110,90,105)]);
 assert.ok(analyzeDailyCandles(volume).errors.includes('INVALID_TRADED_VOLUME_20261201'));
 const outOfOrder=input([bar(2,100,110,90,105),bar(1,100,110,90,105),bar(3,100,110,90,105)]);
 assert.ok(analyzeDailyCandles(outOfOrder).errors.includes('CANDLE_DATES_NOT_STRICTLY_ASCENDING_20261201'));
 const duplicate=input([bar(1,100,110,90,105),bar(1,100,110,90,105),bar(2,100,110,90,105)]);
 assert.ok(analyzeDailyCandles(duplicate).errors.includes('DUPLICATE_CANDLE_DATE_20261201'));
 const wrong=bar(2,100,110,90,105);wrong.insCode='99999999';
 assert.ok(analyzeDailyCandles(input([bar(1,100,110,90,105),wrong,bar(3,100,110,90,105)])).errors.some(x=>String(x).startsWith('CANDLE_INSTRUMENT_IDENTITY_MISMATCH_')));
});
test('requires finalized sessions, source metadata, price-basis coverage and consistent row basis',()=>{
 const rows=[bar(1,100,110,90,105),bar(2,100,110,90,105),bar(3,100,110,90,105)];
 assert.ok(analyzeDailyCandles(input(rows,{sessionFinalized:false})).errors.includes('LATEST_DAILY_SESSION_NOT_FINALIZED'));
 assert.ok(analyzeDailyCandles(input(rows,{sourceEvidence:{}})).errors.includes('SOURCE_EVIDENCE_METADATA_INCOMPLETE'));
 assert.ok(analyzeDailyCandles(input(rows,{volumeBasisEvidence:{}})).errors.includes('VOLUME_BASIS_EVIDENCE_INCOMPLETE'));
 assert.ok(analyzeDailyCandles(input(rows,{priceBasisEvidence:{basis:'RAW',priceUnit:'IRR',priceScale:1,reference:'fixture-only',coverageStart:'20261202',coverageEnd:'20261231'}})).errors.includes('PRICE_BASIS_EVIDENCE_DOES_NOT_COVER_FULL_HISTORY'));
 const mixed=rows.map(x=>({...x}));mixed[1].priceBasis='ADJUSTED';
 assert.ok(analyzeDailyCandles(input(mixed)).errors.some(x=>String(x).startsWith('MIXED_OR_MISSING_CANDLE_PRICE_BASIS_')));
 const mixedVolume=rows.map(x=>({...x}));mixedVolume[1].volumeBasis='ADJUSTED_SHARES';
 assert.ok(analyzeDailyCandles(input(mixedVolume)).errors.some(x=>String(x).startsWith('MIXED_OR_MISSING_CANDLE_VOLUME_BASIS_')));
});
test('retains explicit no-trade rows without interpolating or feeding them to patterns',()=>{
 const rows=[bar(1,100,110,90,105),{date:'20261202',symbol:'فولاد',insCode:'12345678',
  priceBasis:'RAW',priceUnit:'IRR',priceScale:1,volumeBasis:'RAW_SHARES',traded:false,volume:0,open:null,high:null,low:null,close:null},bar(3,100,110,90,105),bar(4,100,110,90,105)];
 const result=analyzeDailyCandles(input(rows));
 assert.equal(result.status,'CANDLESTICK_REVIEW_READY');
 assert.equal(result.coverage.noTradeRows,1);
 assert.equal(result.coverage.tradedRows,3);
});
test('uses later finalized candles only as a separate confirmation and never enables alerts',()=>{
 const rows=[...downtrend(),bar(6,92,96,80,95),bar(7,95,101,94,100)];
 const result=analyzeDailyCandles(input(rows));
 const hammer=result.patterns.find(x=>x.patternId==='HAMMER');
 assert.ok(hammer);
 assert.equal(hammer.confirmation.status,'CONFIRMED');
 assert.equal(hammer.date,'20261206');
 assert.equal(hammer.alertEligible,false);
});

test('detects inverted hammer only after a prior downtrend',()=>{
 const down=[...downtrend(),bar(6,94,112,92,95),bar(7,95,98,91,92)];
 const downResult=analyzeDailyCandles(input(down));
 assert.ok(downResult.patterns.some(x=>x.patternId==='INVERTED_HAMMER'&&x.direction==='BULLISH'));
 const up=[...uptrend(),bar(6,111,130,109,113),bar(7,113,116,110,112)];
 assert.ok(!analyzeDailyCandles(input(up)).patterns.some(x=>x.patternId==='INVERTED_HAMMER'));
});
test('detects hanging man only after a prior uptrend',()=>{
 const rows=[...uptrend(),bar(6,111,113,104,112),bar(7,112,115,111,114)];
 const result=analyzeDailyCandles(input(rows));
 assert.ok(result.patterns.some(x=>x.patternId==='HANGING_MAN'&&x.direction==='BEARISH'));
 assert.ok(!result.patterns.some(x=>x.patternId==='HAMMER'&&x.date==='20261206'));
 const downRows=[...downtrend(),bar(6,92,94,83,93),bar(7,93,96,92,95)];
 assert.ok(!analyzeDailyCandles(input(downRows)).patterns.some(x=>x.patternId==='HANGING_MAN'));
});
test('detects bullish and bearish harami only within the prior long real body and trend',()=>{
 const bullish=[...downtrend(),bar(6,94,95,89,90),bar(7,91,93,90,92),bar(8,92,94,91,93)];
 const bearish=[...uptrend(),bar(6,109,115,108,114),bar(7,112.5,113,111,111.5),bar(8,111,112,110,110.5)];
 assert.ok(analyzeDailyCandles(input(bullish)).patterns.some(x=>x.patternId==='BULLISH_HARAMI'&&x.direction==='BULLISH'));
 assert.ok(analyzeDailyCandles(input(bearish)).patterns.some(x=>x.patternId==='BEARISH_HARAMI'&&x.direction==='BEARISH'));
});
test('detects piercing line and dark cloud cover only with the required gap and prior trend',()=>{
 const piercing=[...downtrend(),bar(6,90,91,85,86),bar(7,84,90,83,89),bar(8,89,92,88,91)];
 const darkCloud=[...uptrend(),bar(6,109,115,108,114),bar(7,116,117,109,109.5),bar(8,109.5,111,108,110)];
 assert.ok(analyzeDailyCandles(input(piercing)).patterns.some(x=>x.patternId==='PIERCING_LINE'&&x.direction==='BULLISH'));
 assert.ok(analyzeDailyCandles(input(darkCloud)).patterns.some(x=>x.patternId==='DARK_CLOUD_COVER'&&x.direction==='BEARISH'));
});
test('filters choppy price paths from directional trend context using directional efficiency',()=>{
 const rows=[
  bar(1,99,111,98,100),bar(2,100,111,99,110),bar(3,110,111,94,95),
  bar(4,95,109,94,108),bar(5,108,109,102,103),bar(6,100,110,90,100.2)
 ];
 const result=analyzeDailyCandles(input(rows));
 const doji=result.patterns.find(x=>x.patternId==='DOJI'&&x.date==='20261206');
 assert.ok(doji);
 assert.ok(doji.context.priorTrend.changePct>1.5);
 assert.ok(doji.context.priorTrend.directionalEfficiency<0.35);
 assert.equal(doji.context.priorTrend.direction,'SIDEWAYS');
 assert.equal(doji.context.priorTrend.directionalEfficiencyThreshold,0.35);
 const invalid=analyzeDailyCandles(input(rows),{trendEfficiencyThreshold:1.1});
 assert.ok(invalid.errors.includes('INVALID_PATTERN_RULE_OPTIONS'));
});
test('publishes the supported classical pattern catalog and increments the rule version',()=>{
 for(const id of ['DOJI','HAMMER','HANGING_MAN','SHOOTING_STAR','INVERTED_HAMMER','BULLISH_ENGULFING','BEARISH_ENGULFING',
  'BULLISH_HARAMI','BEARISH_HARAMI','PIERCING_LINE','DARK_CLOUD_COVER','MORNING_STAR','EVENING_STAR',
  'THREE_WHITE_SOLDIERS','THREE_BLACK_CROWS'])assert.ok(PATTERN_NAMES.includes(id),id);
 assert.equal(RULE_VERSION,'1.5.0');
 const result=analyzeDailyCandles(input([bar(1,100,110,90,100),bar(2,100,110,90,100.5),bar(3,100,111,99,105)]));
 assert.deepEqual(result.patternCatalog,PATTERN_NAMES);
});
test('reports qualitative context strength separately from confirmation and never as a probability',()=>{
 const history=Array.from({length:20},(_,i)=>bar(i+1,200-i,201-i,198-i,199-i,1000));
 const hammer=bar(21,181,183,174,182,1800);
 const pending=analyzeDailyCandles(input([...history,hammer]));
 const pendingHammer=pending.patterns.find(x=>x.patternId==='HAMMER');
 assert.ok(pendingHammer);
 assert.equal(pendingHammer.reviewStrength.status,'CONTEXT_PENDING_CONFIRMATION');
 assert.equal(pendingHammer.reviewStrength.factors.relativeVolumeVsMean,'AT_OR_ABOVE_PRIOR_MEAN');
 assert.equal(pendingHammer.context.relativeVolume,1.8);
 assert.ok(pendingHammer.reviewStrength.note.includes('not a probability'));
 const confirmed=analyzeDailyCandles(input([...history,hammer,bar(22,182,190,181,189,1200)]));
 const confirmedHammer=confirmed.patterns.find(x=>x.patternId==='HAMMER');
 assert.equal(confirmedHammer.reviewStrength.status,'CONTEXT_CONFIRMED');
 assert.equal(confirmedHammer.confirmation.status,'CONFIRMED');
});
test('does not classify a zero-range flat candle as a doji',()=>{
 const rows=[bar(1,100,100,100,100),bar(2,100,110,90,100),bar(3,100,110,90,105)];
 const result=analyzeDailyCandles(input(rows));
 assert.equal(result.status,'CANDLESTICK_REVIEW_READY');
 assert.ok(!result.patterns.some(x=>x.patternId==='DOJI'&&x.date==='20261201'));
});


test('requires an unambiguous ISO-8601 source retrieval timestamp with an explicit timezone',()=>{
 const rows=[bar(1,100,110,90,105),bar(2,100,110,90,105),bar(3,100,110,90,105)];
 const noZone=input(rows,{sourceEvidence:{...input(rows).sourceEvidence,retrievedAt:'2026-12-26T08:00:00'}});
 assert.ok(analyzeDailyCandles(noZone).errors.includes('SOURCE_EVIDENCE_METADATA_INCOMPLETE'));
 const invalidDate=input(rows,{sourceEvidence:{...input(rows).sourceEvidence,retrievedAt:'2026-13-26T08:00:00Z'}});
 assert.ok(analyzeDailyCandles(invalidDate).errors.includes('SOURCE_EVIDENCE_METADATA_INCOMPLETE'));
 for(const impossible of ['2026-02-31T08:00:00Z','2025-02-29T08:00:00Z','2026-04-31T08:00:00Z',
  '2026-12-27T25:00:00Z','2026-12-27T11:30:00+14:01']){
  const invalid=input(rows,{sourceEvidence:{...input(rows).sourceEvidence,retrievedAt:impossible}});
  assert.ok(analyzeDailyCandles(invalid).errors.includes('SOURCE_EVIDENCE_METADATA_INCOMPLETE'),impossible);
 }
 const leapDay=input(rows,{sourceEvidence:{...input(rows).sourceEvidence,retrievedAt:'2024-02-29T08:00:00Z'}});
 assert.equal(analyzeDailyCandles(leapDay).status,'CANDLESTICK_REVIEW_READY');
 const offset=input(rows,{sourceEvidence:{...input(rows).sourceEvidence,retrievedAt:'2026-12-26T11:30:00+03:30'}});
 assert.equal(analyzeDailyCandles(offset).status,'CANDLESTICK_REVIEW_READY');
});

test('retains price and volume basis references and normalized coverage as unverified evidence',()=>{
 const result=analyzeDailyCandles(input([bar(1,100,110,90,105),bar(2,100,110,90,105),bar(3,100,110,90,105)]));
 assert.deepEqual(result.priceBasisEvidence,{
  basis:'RAW',priceUnit:'IRR',priceScale:1,reference:'fixture-only',
  coverageStart:'20261201',coverageEnd:'20261231',status:'UNVERIFIED_USER_SUPPLIED'
 });
 assert.deepEqual(result.volumeBasisEvidence,{
  basis:'RAW_SHARES',reference:'fixture-only',
  coverageStart:'20261201',coverageEnd:'20261231',status:'UNVERIFIED_USER_SUPPLIED'
 });
 assert.equal(result.priceBasisStatus,'UNVERIFIED_USER_SUPPLIED');
 assert.equal(result.volumeBasisStatus,'UNVERIFIED_USER_SUPPLIED');
});
test('rejects oversized price or volume basis references',()=>{
 const rows=[bar(1,100,110,90,105),bar(2,100,110,90,105),bar(3,100,110,90,105)];
 const price=input(rows,{priceBasisEvidence:{...input(rows).priceBasisEvidence,reference:'x'.repeat(241)}});
 assert.ok(analyzeDailyCandles(price).errors.includes('PRICE_BASIS_EVIDENCE_INCOMPLETE'));
 const volume=input(rows,{volumeBasisEvidence:{...input(rows).volumeBasisEvidence,reference:'x'.repeat(241)}});
 assert.ok(analyzeDailyCandles(volume).errors.includes('VOLUME_BASIS_EVIDENCE_INCOMPLETE'));
});
