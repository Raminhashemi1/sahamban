'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const source=fs.readFileSync(require('node:path').resolve(__dirname,'../candlestick-analysis-ui-v1.js'),'utf8');
require('../candlestick-analysis-ui-v1.js');
const {renderSummary}=globalThis.SahambanCandlestickUIV1;
test('candlestick UI reads bounded local JSON only and does not fetch live market data',()=>{
 assert.ok(source.includes('file.text()'));
 assert.ok(source.includes('MAX_BYTES'));
 assert.ok(source.includes('sahamban.candlestick.daily-ohlcv.v2'));
 assert.ok(!source.includes('fetch(')&&!source.includes('XMLHttpRequest')&&!source.includes('sendBeacon'));
 assert.ok(source.includes('تقویم معاملاتی تهران'));
 assert.ok(source.includes("detail.textContent=renderSummary(result)+'\\n\\nجزئیات فنی قابل ممیزی:\\n'+JSON.stringify(result,null,2);"));
});

test('renders Persian explanations, context strength, volume and confirmation without implying a signal',()=>{
 const summary=renderSummary({
  status:'CANDLESTICK_REVIEW_READY',instrument:{symbol:'فولاد'},
  coverage:{firstDate:'20261201',lastDate:'20261222'},
  priceBasis:'RAW',priceUnit:'IRR',priceScale:1,volumeBasis:'RAW_SHARES',
  patterns:[{patternId:'HAMMER',date:'20261221',direction:'BULLISH',
   reviewStrength:{status:'CONTEXT_CONFIRMED'},
   context:{priorTrend:{direction:'DOWN',directionalEfficiency:0.72},support:179,resistance:201,relativeVolume:1.8},
   confirmation:{status:'CONFIRMED'}}]
 });
 assert.ok(summary.includes('چکش'));
 assert.ok(summary.includes('واحد و ضریب قیمت: ریال × 1'));
 assert.ok(summary.split('\n').length>5);
 assert.ok(summary.includes('قدرت زمینه‌ای (کیفی)'));
 assert.ok(summary.includes('کارایی جهت روند: 72٪'));
 assert.ok(summary.includes('1.80 برابر'));
 assert.ok(summary.includes('تأیید شد'));
 assert.ok(summary.includes('احتمال موفقیت یا بازده را اندازه‌گیری نمی‌کند'));
 assert.ok(summary.includes('سیگنال خرید یا فروش نیست'));
});

test('renders the inverted-hammer Persian explanation',()=>{
 const summary=renderSummary({status:'CANDLESTICK_REVIEW_READY',instrument:{symbol:'فولاد'},coverage:{firstDate:'20261201',lastDate:'20261222'},priceBasis:'RAW',priceUnit:'IRR',priceScale:1,volumeBasis:'RAW_SHARES',patterns:[{patternId:'INVERTED_HAMMER',date:'20261221',direction:'BULLISH',reviewStrength:{status:'LIMITED_CONTEXT'},context:{priorTrend:{direction:'DOWN'},support:null,resistance:null,relativeVolume:null},confirmation:{status:'PENDING_NEXT_FINALIZED_CANDLE'}}]});
 assert.ok(summary.includes('چکش وارونه'));
 assert.ok(summary.includes('تأیید کندل بعدی'));
});

test('renders price and volume basis references and coverage while keeping both explicitly unverified',()=>{
 const summary=renderSummary({
  status:'CANDLESTICK_REVIEW_READY',instrument:{symbol:'فولاد'},coverage:{firstDate:'20261201',lastDate:'20261222'},
  priceBasis:'RAW',priceUnit:'IRR',priceScale:1,volumeBasis:'RAW_SHARES',
  priceBasisEvidence:{reference:'TSE raw-price note',coverageStart:'20261201',coverageEnd:'20261222',status:'UNVERIFIED_USER_SUPPLIED'},
  volumeBasisEvidence:{reference:'TSE raw-volume note',coverageStart:'20261201',coverageEnd:'20261222',status:'UNVERIFIED_USER_SUPPLIED'},
  patterns:[]
 });
 assert.match(summary,/مرجع مبنای قیمت: TSE raw-price note/);
 assert.match(summary,/مرجع مبنای حجم: TSE raw-volume note/);
 assert.equal((summary.match(/اظهاری و تأییدنشده/g)||[]).length,5);
});
