'use strict';
(function(root){
 const MAX_BYTES=1024*1024;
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
    if(!parsed||parsed.schema!=='sahamban.candlestick.daily-ohlcv.v1')throw new Error('schema فایل معتبر نیست.');
    if(!engine||typeof engine.analyzeDailyCandles!=='function')throw new Error('موتور کندل‌شناسی در دسترس نیست.');
    const result=engine.analyzeDailyCandles(parsed);
    status.textContent=result.status==='CANDLESTICK_REVIEW_READY'?
     'تحلیل محلی پایان یافت؛ '+result.patterns.length+' الگوی قابل بررسی پیدا شد. هشدار و سیگنال معاملاتی غیرفعال است.':
     'شواهد برای تحلیل کافی نیست؛ جزئیات خطاها را بررسی کنید.';
    detail.textContent=JSON.stringify(result,null,2);
   }catch(error){status.textContent='تحلیل انجام نشد: '+String(error?.message||'خطای نامشخص').slice(0,240);detail.textContent='';}
   finally{button.disabled=false;}
  });
  return true;
 }
 const api={attach};
 if(root)root.SahambanCandlestickUIV1=api;
 if(root?.document){if(root.document.readyState==='loading')root.document.addEventListener('DOMContentLoaded',attach,{once:true});else attach();}
})(typeof globalThis!=='undefined'?globalThis:null);
