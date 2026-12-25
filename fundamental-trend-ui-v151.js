'use strict';
(function(root){
 const SCHEMA='sahamban.fundamental.period-series.v1';
 const MAX_BYTES=512*1024;
 let attached=false;
 function attach(){
  const doc=root?.document;
  if(!doc||attached)return attached;
  const input=doc.getElementById('fundamentalTrendEvidenceFileV151');
  const attestation=doc.getElementById('fundamentalTrendOriginalAttestationV151');
  const button=doc.getElementById('fundamentalTrendReviewRunV151');
  const status=doc.getElementById('fundamentalTrendStatusV151');
  const detail=doc.getElementById('fundamentalTrendDetailV151');
  if(!input||!attestation||!button||!status||!detail)return false;
  attached=true;
  input.addEventListener('change',()=>{
   detail.textContent='';
   const file=input.files?.[0];
   status.textContent=file?'فایل انتخاب شد؛ پس از تأیید بررسی اصل گزارش‌ها، تحلیل را اجرا کنید.':'فایلی انتخاب نشده است.';
  });
  button.addEventListener('click',async()=>{
   detail.textContent='';
   if(button.disabled)return;
   const file=input.files?.[0];
   if(!file){status.textContent='ابتدا فایل JSON گزارش‌های مالی را انتخاب کنید.';return;}
   if(!attestation.checked){status.textContent='برای ادامه، تأیید بررسی جداگانه اصل همه گزارش‌ها الزامی است.';return;}
   if(!Number.isFinite(file.size)||file.size<=0||file.size>MAX_BYTES){
    status.textContent='حجم فایل باید بیشتر از صفر و حداکثر ۵۱۲ کیلوبایت باشد.';return;
   }
   if(typeof file.text!=='function'){status.textContent='مرورگر امکان خواندن محلی فایل را فراهم نکرد.';return;}
   button.disabled=true;
   status.textContent='در حال بررسی محلی گزارش‌ها؛ هیچ فایلی ارسال نمی‌شود...';
   try{
    const parsed=JSON.parse(await file.text());
    let periods,symbol;
    if(Array.isArray(parsed)){
     periods=parsed;
     symbol=periods[0]?.symbol;
    }else if(parsed&&typeof parsed==='object'&&!Array.isArray(parsed)&&parsed.schema===SCHEMA){
     periods=parsed.periods;
     symbol=parsed.symbol;
    }else throw new Error('ساختار فایل باید آرایه گزارش‌ها یا envelope معتبر سری مالی باشد.');
    if(!Array.isArray(periods)||periods.length<2||periods.length>12)
     throw new Error('فایل باید شامل ۲ تا ۱۲ گزارش مالی باشد.');
    if(typeof symbol!=='string'||!symbol.trim())
     throw new Error('نماد مورد انتظار در فایل مشخص نشده است.');
    if(periods.some(period=>!period||typeof period!=='object'||Array.isArray(period)))
     throw new Error('ساختار یکی از گزارش‌های مالی معتبر نیست.');
    const engine=root.SahambanFundamentalTrendV151;
    if(!engine||typeof engine.analyzeFinancialTrends!=='function')
     throw new Error('موتور تحلیل روند در دسترس نیست.');
    const result=engine.analyzeFinancialTrends(periods,symbol.trim());
    if(!result||typeof result!=='object')throw new Error('موتور تحلیل خروجی معتبری برنگرداند.');
    const matched=Array.isArray(result.comparisons)?
     result.comparisons.filter(item=>item?.status==='YEAR_OVER_YEAR_MATCHED_PERIODS').length:0;
    status.textContent=result.status==='FUNDAMENTAL_TREND_READY_FOR_REVIEW'?
     `تحلیل برای بازبینی آماده شد؛ ${periods.length} دوره و ${matched} مقایسه سال‌به‌سال هم‌دوره.`:
     'شواهد برای تحلیل کامل کافی نیست؛ جزئیات خطاها و موارد ناقص را بررسی کنید.';
    detail.textContent=JSON.stringify(result,null,2);
   }catch(error){
    status.textContent='تحلیل انجام نشد: '+String(error?.message||'خطای نامشخص').slice(0,240);
    detail.textContent='';
   }finally{
    button.disabled=false;
   }
  });
  return true;
 }
 const api={attach};
 if(root)root.SahambanFundamentalTrendUIV151=api;
 if(root?.document){
  if(root.document.readyState==='loading')root.document.addEventListener('DOMContentLoaded',attach,{once:true});
  else attach();
 }
})(typeof globalThis!=='undefined'?globalThis:null);
