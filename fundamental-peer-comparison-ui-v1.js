'use strict';
(function(root){
 const MAX_BYTES=1024*1024;
 const PEER_COMPARISON_ENABLED=false;
 const PEER_COMPARISON_BLOCK_REASON='OFFICIAL_TIME_AWARE_INDUSTRY_SOURCE_NOT_APPROVED';
 let attached=false;
 function attach(){
  const doc=root?.document;if(!doc||attached)return false;
  const input=doc.getElementById('fundamentalPeerFileV1');
  const attestation=doc.getElementById('fundamentalPeerAttestationV1');
  const button=doc.getElementById('fundamentalPeerRunV1');
  const status=doc.getElementById('fundamentalPeerStatusV1');
  const detail=doc.getElementById('fundamentalPeerDetailV1');
  if(!input||!attestation||!button||!status||!detail)return false;
  attached=true;
  if(!PEER_COMPARISON_ENABLED){
   input.disabled=true;attestation.disabled=true;button.disabled=true;
   status.textContent='مقایسه هم‌گروه تا تأیید منبع رسمی و زمان‌مند طبقه‌بندی صنعت غیرفعال است؛ هیچ میانه، رتبه‌بندی یا مضرب هم‌گروهی نمایش داده نمی‌شود.';
   detail.textContent=PEER_COMPARISON_BLOCK_REASON;
   return true;
  }
  input.addEventListener('change',()=>{detail.textContent='';status.textContent=input.files?.[0]?'فایل انتخاب شد؛ داده‌ها فقط در همین دستگاه خوانده می‌شوند.':'فایلی انتخاب نشده است.';});
  button.addEventListener('click',async()=>{
   detail.textContent='';
   const file=input.files?.[0];
   if(!file){status.textContent='ابتدا فایل JSON گروه هم‌صنعت را انتخاب کنید.';return;}
   if(!attestation.checked){status.textContent='برای ادامه، تأیید بررسی انسانی دوره‌ها و گروه صنعت لازم است؛ این تأیید اصالت سند را ثابت نمی‌کند.';return;}
   if(!Number.isFinite(file.size)||file.size<=0||file.size>MAX_BYTES){status.textContent='حجم فایل باید بیشتر از صفر و حداکثر یک مگابایت باشد.';return;}
   if(typeof file.text!=='function'){status.textContent='مرورگر امکان خواندن محلی فایل را فراهم نکرد.';return;}
   button.disabled=true;status.textContent='در حال مقایسه محلی؛ هیچ داده‌ای ارسال نمی‌شود...';
   try{
    const parsed=JSON.parse(await file.text()),engine=root.SahambanFundamentalPeerV1;
    if(!parsed||parsed.schema!=='sahamban.fundamental.peer-group.v1')throw new Error('schema فایل معتبر نیست.');
    if(!engine||typeof engine.comparePeerGroup!=='function')throw new Error('موتور مقایسه هم‌گروه در دسترس نیست.');
    const result=engine.comparePeerGroup(parsed);
    status.textContent=result.status==='PEER_COMPARISON_READY_FOR_REVIEW'?
     'مقایسه برای بازبینی آماده شد؛ '+result.peers.length+' شرکت هم‌گروه بررسی شدند. منشأ اسناد و طبقه‌بندی صنعت مستقلاً احراز نشده است.':
     'شواهد برای مقایسه کافی نیست؛ جزئیات خطاها را بررسی کنید.';
    detail.textContent=JSON.stringify(result,null,2);
   }catch(error){status.textContent='مقایسه انجام نشد: '+String(error?.message||'خطای نامشخص').slice(0,240);detail.textContent='';}
   finally{button.disabled=false;}
  });
  return true;
 }
 const api={attach};
 if(root)root.SahambanFundamentalPeerUIV1=api;
 if(root?.document){if(root.document.readyState==='loading')root.document.addEventListener('DOMContentLoaded',attach,{once:true});else attach();}
})(typeof globalThis!=='undefined'?globalThis:null);
