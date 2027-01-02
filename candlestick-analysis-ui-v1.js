'use strict';
(function(root){
 const MAX_BYTES=1024*1024;
 const PATTERN_INFO=Object.freeze({
  DOJI:{label:'دوجی',description:'بدنه نسبت به دامنه روز کوچک است؛ نشانه تردید یا تعادل موقت، نه جهت قطعی.'},
  HAMMER:{label:'چکش',description:'سایه پایینی بلند پس از روند نزولی؛ احتمال بازگشت فقط با بررسی زمینه و تأیید بعدی معنا پیدا می‌کند.'},
  HANGING_MAN:{label:'مرد آویزان',description:'شکل چکش پس از روند صعودی؛ می‌تواند نشانه ضعف باشد و به‌تنهایی سیگنال فروش نیست.'},
  SHOOTING_STAR:{label:'ستاره دنباله‌دار',description:'سایه بالایی بلند پس از روند صعودی؛ نشانه احتمالی فشار فروش، نیازمند بررسی زمینه.'},
  INVERTED_HAMMER:{label:'چکش وارونه',description:'سایه بالایی بلند پس از روند نزولی؛ نشانه احتمالی بازگشت صعودی که به تأیید کندل بعدی و بررسی زمینه نیاز دارد.'},
  BULLISH_ENGULFING:{label:'پوشای صعودی',description:'بدنه صعودی کندل جدید، بدنه نزولی قبلی را می‌پوشاند.'},
  BEARISH_ENGULFING:{label:'پوشای نزولی',description:'بدنه نزولی کندل جدید، بدنه صعودی قبلی را می‌پوشاند.'},
  BULLISH_HARAMI:{label:'هارامی صعودی',description:'بدنه کوچک صعودی درون بدنه بزرگ نزولی، پس از روند نزولی.'},
  BEARISH_HARAMI:{label:'هارامی نزولی',description:'بدنه کوچک نزولی درون بدنه بزرگ صعودی، پس از روند صعودی.'},
  PIERCING_LINE:{label:'خط نفوذی',description:'کندل صعودی با گپ نزولی که بالاتر از نیمه بدنه قبلی بسته می‌شود.'},
  DARK_CLOUD_COVER:{label:'پوشش ابر تیره',description:'کندل نزولی با گپ صعودی که پایین‌تر از نیمه بدنه قبلی بسته می‌شود.'},
  MORNING_STAR:{label:'ستاره صبحگاهی',description:'الگوی سه‌کندلی بازگشتی صعودی پس از روند نزولی.'},
  EVENING_STAR:{label:'ستاره شامگاهی',description:'الگوی سه‌کندلی بازگشتی نزولی پس از روند صعودی.'},
  THREE_WHITE_SOLDIERS:{label:'سه سرباز سفید',description:'سه کندل صعودی متوالی پس از روند نزولی.'},
  THREE_BLACK_CROWS:{label:'سه کلاغ سیاه',description:'سه کندل نزولی متوالی پس از روند صعودی.'}
 });
 const STRENGTH_LABELS=Object.freeze({
  LIMITED_CONTEXT:'زمینه ناقص؛ اعتبار نسبی محدود',
  NEUTRAL_CONTEXT_AVAILABLE:'زمینه موجود؛ الگوی خنثی',
  CONTEXT_CONFIRMED:'زمینه کامل و تأییدشده با کندل بعدی',
  CONTEXT_PENDING_CONFIRMATION:'زمینه کامل؛ در انتظار کندل بعدی',
  CONTEXT_NOT_CONFIRMED:'زمینه کامل؛ کندل بعدی الگو را تأیید نکرد'
 });
 const TREND_LABELS=Object.freeze({UP:'صعودی',DOWN:'نزولی',SIDEWAYS:'خنثی',UNKNOWN:'نامشخص'});
 const CONFIRMATION_LABELS=Object.freeze({
  CONFIRMED:'تأیید شد',NOT_CONFIRMED:'تأیید نشد',
  PENDING_NEXT_FINALIZED_CANDLE:'در انتظار کندل بعدی نهایی',
  NOT_APPLICABLE:'برای الگوی خنثی کاربرد ندارد'
 });
 function renderSummary(result){
  if(!result||result.status!=='CANDLESTICK_REVIEW_READY'){
   const errors=Array.isArray(result?.errors)?result.errors.join('، '):'اطلاعات کافی ارائه نشده است.';
   return 'تحلیل کندل تکمیل نشد.\nدلایل: '+errors;
  }
  const lines=[
   'خلاصه فارسی تحلیل کندل روزانه',
   'نماد: '+String(result.instrument?.symbol??'نامشخص'),
   'بازه داده: '+String(result.coverage?.firstDate??'نامشخص')+' تا '+String(result.coverage?.lastDate??'نامشخص'),
   'مبنای قیمت: '+String(result.priceBasis??'نامشخص')+' (اظهاری و تأییدنشده)',
   'واحد و ضریب قیمت: '+(result.priceUnit==='IRR'?'ریال':result.priceUnit==='TOMAN'?'تومان':'نامشخص')+' × '+String(result.priceScale??'نامشخص')+' (اظهاری و تأییدنشده)',
   'مبنای حجم: '+String(result.volumeBasis??'نامشخص')+' (اظهاری و تأییدنشده)',
   'وضعیت تقویم معاملاتی تهران: متصل نیست'
  ];
  const priceEvidence=result.priceBasisEvidence,volumeEvidence=result.volumeBasisEvidence;
  lines.push('مرجع مبنای قیمت: '+String(priceEvidence?.reference??'ناموجود')+' | پوشش: '+
   String(priceEvidence?.coverageStart??'نامعلوم')+' تا '+String(priceEvidence?.coverageEnd??'نامعلوم')+' (اظهاری و تأییدنشده)');
  lines.push('مرجع مبنای حجم: '+String(volumeEvidence?.reference??'ناموجود')+' | پوشش: '+
   String(volumeEvidence?.coverageStart??'نامعلوم')+' تا '+String(volumeEvidence?.coverageEnd??'نامعلوم')+' (اظهاری و تأییدنشده)');
  if(!Array.isArray(result.patterns)||result.patterns.length===0)
   lines.push('در این داده، الگوی پشتیبانی‌شده‌ای شناسایی نشد.');
  for(const p of result.patterns||[]){
   const info=PATTERN_INFO[p.patternId]||{label:String(p.patternId??'الگوی ناشناخته'),description:'توضیح در کاتالوگ موجود نیست.'};
   const direction=p.direction==='BULLISH'?'صعودی':p.direction==='BEARISH'?'نزولی':'خنثی';
   const strength=STRENGTH_LABELS[p.reviewStrength?.status]||'وضعیت زمینه مشخص نیست';
   const trend=TREND_LABELS[p.context?.priorTrend?.direction]||'نامشخص';
   const rel=p.context?.relativeVolume;
   const volumeClass=p.reviewStrength?.factors?.relativeVolumeVsMean==='AT_OR_ABOVE_PRIOR_MEAN'?'؛ بالاتر یا برابر میانگین':p.reviewStrength?.factors?.relativeVolumeVsMean==='BELOW_PRIOR_MEAN'?'؛ پایین‌تر از میانگین':'';
   const relativeVolume=Number.isFinite(rel)?rel.toFixed(2)+' برابر میانگین دوره مرجع'+volumeClass:'در دسترس نیست؛ تاریخچه کافی وجود ندارد';
   const confirmation=CONFIRMATION_LABELS[p.confirmation?.status]||'نامشخص';
   lines.push('');
   lines.push(info.label+' — '+direction+' — تاریخ: '+String(p.date??'نامشخص'));
   lines.push('توضیح: '+info.description);
   lines.push('قدرت زمینه‌ای (کیفی): '+strength);
   lines.push('روند پیشین: '+trend);
   const efficiency=p.context?.priorTrend?.directionalEfficiency;
   lines.push('کارایی جهت روند: '+(Number.isFinite(efficiency)?(efficiency*100).toFixed(0)+'٪':'ناموجود')+
    ' (نسبت جابه‌جایی خالص به مجموع تغییرات قیمت؛ نه احتمال موفقیت)');
   lines.push('حمایت: '+(p.context?.support??'در دسترس نیست')+' | مقاومت: '+(p.context?.resistance??'در دسترس نیست'));
   lines.push('حجم نسبی: '+relativeVolume);
   lines.push('تأیید کندل بعدی: '+confirmation);
  }
  lines.push('');
  lines.push('محدودیت مهم: قدرت زمینه‌ای فقط کامل‌بودن شواهد روند/حمایت‌ومقاومت/حجم و وضعیت تأیید را توصیف می‌کند؛ احتمال موفقیت یا بازده را اندازه‌گیری نمی‌کند.');
  lines.push('این الگوها به‌تنهایی سیگنال خرید یا فروش نیستند. اصالت منبع، مبنای قیمت و نهایی‌شدن مستقل جلسه تأیید نشده و هشدار/معامله خودکار غیرفعال است.');
  return lines.join('\n');
 }
 let attached=false;
 function attach(){
  const doc=root?.document;if(!doc||attached)return false;
  const input=doc.getElementById('candlestickFileV1');
  const attestation=doc.getElementById('candlestickAttestationV1');
  const button=doc.getElementById('candlestickRunV1');
  const status=doc.getElementById('candlestickStatusV1');
  const detail=doc.getElementById('candlestickDetailV1');
  if(!input||!attestation||!button||!status||!detail)return false;
  attached=true;
  input.addEventListener('change',()=>{detail.textContent='';status.textContent=input.files?.[0]?'فایل انتخاب شد؛ پردازش فقط روی همین دستگاه انجام می‌شود.':'فایلی انتخاب نشده است.';});
  button.addEventListener('click',async()=>{
   detail.textContent='';
   const file=input.files?.[0];
   if(!file){status.textContent='ابتدا فایل روزانه OHLCV را انتخاب کنید.';return;}
   if(!attestation.checked){status.textContent='اعلام کنید فایل برای نماد دقیق و کندل‌های روزانه نهایی است؛ این فقط اظهار شماست و تقویم معاملاتی تهران یا نهایی‌شدن مستقل جلسه را احراز نمی‌کند.';return;}
   if(!Number.isFinite(file.size)||file.size<=0||file.size>MAX_BYTES){status.textContent='حجم فایل باید بیشتر از صفر و حداکثر یک مگابایت باشد.';return;}
   if(typeof file.text!=='function'){status.textContent='مرورگر امکان خواندن محلی فایل را فراهم نکرد.';return;}
   button.disabled=true;status.textContent='در حال تحلیل کندل‌ها؛ هیچ درخواست شبکه‌ای انجام نمی‌شود...';
   try{
    const parsed=JSON.parse(await file.text()),engine=root.SahambanCandlestickV1;
    if(!parsed||parsed.schema!=='sahamban.candlestick.daily-ohlcv.v2')throw new Error('schema فایل معتبر نیست.');
    if(!engine||typeof engine.analyzeDailyCandles!=='function')throw new Error('موتور کندل‌شناسی در دسترس نیست.');
    const result=engine.analyzeDailyCandles(parsed);
    status.textContent=result.status==='CANDLESTICK_REVIEW_READY'?
     'تحلیل محلی پایان یافت؛ '+result.patterns.length+' الگوی قابل بررسی پیدا شد. هشدار و سیگنال معاملاتی غیرفعال است.':
     'شواهد برای تحلیل کافی نیست؛ جزئیات خطاها را بررسی کنید.';
    detail.textContent=renderSummary(result)+'\n\nجزئیات فنی قابل ممیزی:\n'+JSON.stringify(result,null,2);
   }catch(error){status.textContent='تحلیل انجام نشد: '+String(error?.message||'خطای نامشخص').slice(0,240);detail.textContent='';}
   finally{button.disabled=false;}
  });
  return true;
 }
 const api={attach,renderSummary};
 if(root)root.SahambanCandlestickUIV1=api;
 if(root?.document){if(root.document.readyState==='loading')root.document.addEventListener('DOMContentLoaded',attach,{once:true});else attach();}
})(typeof globalThis!=='undefined'?globalThis:null);
