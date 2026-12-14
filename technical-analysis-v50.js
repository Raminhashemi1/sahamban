'use strict';
/* v50.24 UI requires independent price-basis attestation before displaying historical indicators. */
(()=>{
 const $=id=>document.getElementById(id);
 const selector=$('technicalSymbolV50'),result=$('technicalResultV50'),status=$('technicalStatusV50'),copyDiagnostics=$('technicalCopyDiagnosticsV50');
 if(!selector||!result||!status)return;
 if(!window.SahambanTechnicalV50){status.textContent='کتابخانه محاسبه اندیکاتورها بارگذاری نشده است؛ فهرست نمادها پس از دریافت قیمت همچنان فعال می‌شود.';}
 let quotes=[];
 const fmt=n=>new Intl.NumberFormat('fa-IR',{maximumFractionDigits:4}).format(n);
 const latest=values=>{for(let i=values.length-1;i>=0;i--)if(values[i]!==null&&Number.isFinite(values[i]))return values[i];return null;};
 const basisError=q=>{
  const api=window.SahambanDecisionV129;
  if(!api||typeof api.requireHistoryPriceBasis!=='function')return 'گیت مستقل مبنای قیمت در دسترس نیست.';
  try{api.requireHistoryPriceBasis(q,window.SahambanHistoryPriceBasisVerifier);return '';}
  catch(e){return e?.message||'مبنای قیمت تاریخچه تأیید مستقل نشده است.';}
 };
 const diagnostics=()=>{const failed=quotes.filter(q=>!Array.isArray(q.history)||!q.history.length||basisError(q));return ['سهمینو — گزارش تشخیصی تاریخچه نمادها','نسخه گزارش: تحلیل ۵۰.۲۴ | تطبیق‌گر ۴۹.۴','تعداد نمادها: '+fmt(quotes.length),'دارای تاریخچه و مبنای قیمت تأییدشده: '+fmt(quotes.length-failed.length),'مسدود/ناموفق: '+fmt(failed.length),'',...failed.flatMap(q=>['نماد: '+q.symbol,'علت: '+(q.error||basisError(q)||'تاریخچه دریافت نشده است.'),''])].join('\n');};
 if(copyDiagnostics)copyDiagnostics.addEventListener('click',async()=>{const report=diagnostics();try{await navigator.clipboard.writeText(report);status.textContent='گزارش کامل خطاها و شناسه‌های کاندیدا کپی شد؛ آن را همین‌جا جای‌گذاری کن.';}catch(e){const area=document.createElement('textarea');area.value=report;area.setAttribute('readonly','');area.style.position='fixed';area.style.opacity='0';document.body.append(area);area.select();const ok=document.execCommand('copy');area.remove();status.textContent=ok?'گزارش کامل کپی شد؛ آن را همین‌جا جای‌گذاری کن.':'کپی خودکار ممکن نشد؛ متن گزارش خطاها را از بخش نتیجه انتخاب و کپی کن.';}});
 function show(){
  const q=quotes.find(x=>x.symbol===selector.value);
  if(!q){result.textContent='برای نمایش تحلیل، ابتدا دریافت و اعتبارسنجی قیمت پایانی همه نمادها را با موفقیت اجرا کنید.';return;}
  if(!Array.isArray(q.history)||!q.history.length){result.textContent='تاریخچه معتبر برای این نماد دریافت نشد؛ هیچ عددی حدس زده نمی‌شود.'+(q.error?'\n\nگزارش کامل سرویس و مشخصات شناسه‌ها:\n'+q.error:'\nعلت دقیق از پاسخ سرویس در دسترس نیست.');return;}
  const basisFailure=basisError(q);
  if(basisFailure){result.textContent='مبنای قیمت تاریخچه (خام/تعدیل‌شده) برای این نماد مستقلاً تأیید نشده است. تا تأیید مرجع مستقل، SMA20، RSI14، MACD و سایر محاسبات تاریخی نمایش داده نمی‌شوند.\n\n'+basisFailure;status.textContent='تاریخچه دریافت شد، اما محاسبه اندیکاتورها به‌دلیل مبنای قیمت تأییدنشده مسدود است.';return;}
  if(!window.SahambanTechnicalV50){result.textContent='نماد دریافت شد، اما کتابخانه اندیکاتورها بارگذاری نشده است. صفحه را دوباره باز کنید؛ فهرست نمادها فعال می‌ماند.';return;}
  try{
   const selection=window.SahambanTechnicalV50.selectTradingHistory(q.history);
   const activityNote=selection.tagged?'رکوردهای دریافتی: '+fmt(q.history.length)+' | دارای معامله: '+fmt(selection.tradedRows)+' | بدون معامله: '+fmt(selection.nonTradingRows)+' | وضعیت نامشخص: '+fmt(selection.unknownRows):'وضعیت انجام معامله در این داده قدیمی مشخص نیست؛ محاسبات صرفاً توصیفی هستند.';
   const seenDates=new Set(),closes=[];
   let previousDate='';
   q.history.forEach((point,index)=>{
    const date=String(point?.date??'').trim();
    if(!/^\d{8}$/.test(date))throw Error('تاریخ رکورد '+(index+1)+' معتبر نیست: '+(date||'خالی'));
    const year=Number(date.slice(0,4)),month=Number(date.slice(4,6)),day=Number(date.slice(6,8));
    const stamp=new Date(Date.UTC(year,month-1,day));
    if(stamp.getUTCFullYear()!==year||stamp.getUTCMonth()+1!==month||stamp.getUTCDate()!==day)
     throw Error('تاریخ رکورد '+(index+1)+' یک تاریخ تقویمی معتبر نیست: '+date);
    if(seenDates.has(date))throw Error('تاریخ تکراری در رکورد '+(index+1)+': '+date);
    if(previousDate&&date<=previousDate)throw Error('ترتیب تاریخچه در رکورد '+(index+1)+' صعودی نیست؛ تاریخ‌ها باید از قدیم به جدید باشند.');
    seenDates.add(date);previousDate=date;
    const raw=point?.close;
    if((typeof raw!=='number'&&typeof raw!=='string')||(typeof raw==='string'&&!raw.trim()))
     throw Error('قیمت پایانی رکورد '+(index+1)+' ('+date+') عددی نیست.');
    const close=Number(raw);
    if(!Number.isFinite(close)||close<=0)
     throw Error('قیمت پایانی رکورد '+(index+1)+' ('+date+') نامعتبر یا صفر است.');
    if(!selection.tagged||point.tradeActivity==='TRADED')closes.push(close);
   });
   if(!closes.length){result.textContent='نماد: '+q.symbol+'\n'+activityNote+'\nهیچ جلسه دارای معامله تأییدشده برای محاسبه اندیکاتورها وجود ندارد.';status.textContent='داده خام حفظ شد؛ اندیکاتورها محاسبه نشدند.';return;}
   const indicators=window.SahambanTechnicalV50.calculate(closes,{smaPeriod:20,rsiPeriod:14,macd:{fast:12,slow:26,signal:9}});
   const sma=latest(indicators.sma),rsi=latest(indicators.rsi),macd=latest(indicators.macd.macd),signal=latest(indicators.macd.signal),hist=latest(indicators.macd.histogram);
   const line=(label,value,suffix='')=>label+': '+(value===null?'تاریخچه کافی نیست':fmt(value)+suffix);
   result.textContent=[
    'نماد: '+q.symbol,
    'آخرین تاریخ رکورد دریافتی: '+String(q.marketDate||'نامشخص').replace(/[0-9]/g,d=>'۰۱۲۳۴۵۶۷۸۹'[Number(d)]),
    activityNote,
    ...(selection.tagged?['مبنای اندیکاتورها: فقط جلسات دارای معامله؛ آخرین جلسه دارای معامله: '+selection.history.at(-1).date]:[]),
    'تعداد نقاط تاریخی معتبر: '+fmt(indicators.count),
    'کفایت داده برای هر شاخص:',
    'SMA20: '+(indicators.count>=20?'قابل محاسبه':'نیازمند '+fmt(20-indicators.count)+' رکورد دیگر')+' ('+fmt(indicators.count)+' از ۲۰)',
    'RSI14: '+(indicators.count>=15?'قابل محاسبه':'نیازمند '+fmt(15-indicators.count)+' رکورد دیگر')+' ('+fmt(indicators.count)+' از ۱۵ قیمت پایانی)',
    'خط MACD(12,26): '+(indicators.count>=26?'قابل محاسبه':'نیازمند '+fmt(26-indicators.count)+' رکورد دیگر')+' ('+fmt(indicators.count)+' از ۲۶)',
    'خط سیگنال و هیستوگرام MACD(9): '+(indicators.count>=34?'قابل محاسبه':'نیازمند '+fmt(34-indicators.count)+' رکورد دیگر')+' ('+fmt(indicators.count)+' از ۳۴)',
    ...(q.resolutionNote?[q.resolutionNote]:[]),
    line(selection.tagged?'قیمت پایانی آخرین جلسه دارای معامله':'قیمت پایانی آخرین روز',indicators.lastClose,' ریال'),
    line('میانگین متحرک ساده ۲۰روزه (SMA20)',sma,' ریال'),
    line('شاخص قدرت نسبی ۱۴دوره‌ای (RSI14)',rsi),
    line('MACD (12,26)',macd,' ریال'),
    line('خط سیگنال MACD (9)',signal,' ریال'),
    line('میله‌نگار MACD',hist,' ریال'),
    indicators.count<26
     ? 'برای محاسبه MACD(12,26) حداقل ۲۶ قیمت پایانی معتبر لازم است؛ اکنون '+fmt(indicators.count)+' رکورد موجود است.'
     : indicators.count<34
      ? 'خط MACD محاسبه‌پذیر است؛ برای خط سیگنال ۹ دوره‌ای و هیستوگرام حداقل ۳۴ قیمت پایانی معتبر لازم است؛ اکنون '+fmt(indicators.count)+' رکورد موجود است.'
      : 'تعداد رکوردها برای محاسبه MACD و خط سیگنال کافی است.'
   ].join('\n');
   status.textContent='تحلیل فقط از تاریخچه دارای مبنای قیمتِ مستقل تأییدشده محاسبه شد؛ اطلاعات سبد ذخیره یا ارسال نشده است.';
  }catch(e){result.textContent='تحلیل محاسبه نشد: '+e.message;}
 }
 window.addEventListener('sahamban:portfolio-symbols-v50',event=>{
  const incoming=event?.detail?.symbols;
  if(!Array.isArray(incoming))return;
  const symbols=[...new Set(incoming.filter(s=>typeof s==='string'&&s.trim()))];
  if(!symbols.length)return;
  // The visible portfolio supplies names only. Imported/current prices are never treated as historical data.
  quotes=symbols.map(symbol=>({symbol,marketDate:null,history:null}));
  selector.replaceChildren();
  for(const symbol of symbols){
   const option=document.createElement('option');
   option.value=symbol;
   option.textContent=symbol+' — تاریخچه دریافت نشده';
   selector.append(option);
  }
  selector.disabled=false;
  selector.value=symbols[0];
  status.textContent='فهرست نمادهای سبد فعال شد؛ برای محاسبه اندیکاتورها تاریخچه با مبنای قیمتِ مستقلاً تأییدشده لازم است.';
  show();
 });

 // Independent fallback: observe the already-rendered verified portfolio table.
 // This keeps symbol selection usable even if a custom event is missed by the page lifecycle.
 const portfolioRows=$('livePortfolioRows');
 if(portfolioRows&&typeof MutationObserver!=='undefined'){
  const activateFromVisibleRows=()=>{
   if(!selector.disabled||!portfolioRows.rows.length)return;
   const symbols=[...new Set([...portfolioRows.rows].map(row=>String(row.cells[0]?.textContent||'').trim()).filter(s=>s&&s!=='—'))];
   if(!symbols.length)return;
   quotes=symbols.map(symbol=>({symbol,marketDate:null,history:null}));
   selector.replaceChildren();
   for(const symbol of symbols){
    const option=document.createElement('option');
    option.value=symbol;
    option.textContent=symbol+' — تاریخچه دریافت نشده';
    selector.append(option);
   }
   selector.disabled=false;
   selector.value=symbols[0];
   status.textContent='فهرست نمادها از جدول قیمت فعال شد؛ برای اندیکاتورها تاریخچه با مبنای قیمتِ مستقلاً تأییدشده لازم است.';
   show();
  };
  new MutationObserver(activateFromVisibleRows).observe(portfolioRows,{childList:true,subtree:true});
  activateFromVisibleRows();
 }


 selector.addEventListener('change',show);
 window.addEventListener('sahamban:verified-historical-quotes-v50',event=>{
  const incoming=event?.detail?.quotes;
  if(!Array.isArray(incoming)){status.textContent='داده تاریخی دریافت‌شده ساختار معتبر ندارد.';return;}
  status.textContent='داده تاریخچه دریافت شد؛ مبنای قیمت هر نماد جداگانه بررسی می‌شود.';
  quotes=[...new Map(incoming.filter(q=>q&&typeof q.symbol==='string'&&q.symbol.trim()).map(q=>[q.symbol,q])).values()];
  selector.replaceChildren();
  for(const q of quotes){
   const option=document.createElement('option');
   option.value=q.symbol;
   option.textContent=q.symbol+(!Array.isArray(q.history)||!q.history.length?' — تاریخچه دریافت نشد'+(q.error?'؛ علت: '+q.error.slice(0,110):''):basisError(q)?' — مبنای قیمت تأییدنشده':'');
   selector.append(option);
  }
  selector.disabled=quotes.length===0;
  const withHistory=quotes.filter(q=>Array.isArray(q.history)&&q.history.length>0&&!basisError(q)).length;
  if(quotes.length){
   selector.value=quotes[0].symbol;
   const failed=quotes.filter(q=>!Array.isArray(q.history)||!q.history.length||basisError(q));
   status.textContent='تاریخچه با مبنای قیمتِ مستقلاً تأییدشده برای '+fmt(withHistory)+' نماد از '+fmt(quotes.length)+' نماد در دسترس است.'+(failed.length?'؛ برای دیدن و کپی گزارش کامل شناسه‌های کاندیدا، نماد ناموفق را انتخاب کن و دکمه کپی گزارش را بزن.':' همه نمادها موفق بودند.');
   show();
  }else{
   result.textContent='هیچ نمادی با مبنای قیمتِ مستقلاً تأییدشده به بخش تکنیکال نرسید. دریافت تاریخچه را بررسی کنید؛ تا تأیید مبنای قیمت هیچ اندیکاتوری نمایش داده نمی‌شود.';
   status.textContent='داده قیمت تأییدشده به بخش تحلیل نرسیده است.';
  }
 });
})();
