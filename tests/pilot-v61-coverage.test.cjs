'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
const src=fs.readFileSync('portfolio-pilot-v61.js','utf8');
const html=fs.readFileSync('portfolio-pilot-v61.html','utf8');
assert.ok(html.includes('portfolio-pilot-v61.js?v=61.4'));
assert.ok(html.includes('دریافت و بررسی تاریخچه همه نمادهای سبد'));
assert.ok(!/۱۹ نماد|19 نماد|19 symbols/.test(html));
assert.ok(src.includes("quotes.filter(q=>q.priceKind==='آخرین معامله').length"));
assert.ok(src.includes("quotes.filter(q=>q.priceKind==='پایانی').length"));
assert.ok(src.includes("quotes.filter(q=>q.lastTradeTime==='نامشخص').length"));
assert.ok(src.includes('پوشش قیمت:'));
assert.ok(src.includes("دریافت تاریخچه مستقل برای '+fmt(holdings.length)+' نماد آغاز شد"));
console.log('PASS v61 variable-size portfolio and quote coverage');

assert.ok(src.includes('const outliers=ranked.filter(r=>Math.abs(r.pct)>=50)'));
assert.ok(src.includes('نیازمند بررسی قیمت خرید/تعدیل'));
assert.ok(src.includes('سامانه هیچ قیمت یا تعداد سهمی را خودکار اصلاح نمی‌کند'));
assert.ok(src.includes("quote.instrumentTypeCode==='300'"));
assert.ok(src.includes("quote.instrumentTypeCode==='301'"));
assert.ok(src.includes("'/Fund/GetETFByInsCode/'"));
assert.ok(src.includes("String(fund.insCode??'')===String(quote.insCode)"));
assert.ok(src.includes("verified-portfolio-asset-types-v62"));
assert.ok(src.includes("selectedCandidates.length>1&&candidateFailures.length"));
assert.ok(src.includes("candidates.length>1&&incomplete.length"));
assert.ok(src.includes("historyError"));

assert.ok(src.indexOf("if(quote.instrumentFlow===18)")<src.indexOf("else if(quote.instrumentTypeCode==='300')"));

// A saved identity with insufficient history is not automatically replaced.
assert.ok(src.includes('(age<0||age>7||selected.quote.history.length<60)&&valid.length>1'));
assert.ok(src.includes('انتخاب قبلی خودکار تغییر نکرد'));
assert.ok(src.includes('آخرین تاریخچه='));
assert.ok(src.includes('تعداد رکورد='));

assert.ok(src.includes("historyPriceBasis:'UNKNOWN_NOT_ATTESTED'"));
assert.ok(src.includes("status:'NOT_ESTABLISHED'"));
