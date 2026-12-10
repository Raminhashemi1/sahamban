'use strict';
/* v137: Read-only CODAL disclosure discovery. Listing metadata is NOT financial evidence. */
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(root&&root.document){root.SahambanCodalV137=api;api.mount(root);}
})(typeof globalThis!=='undefined'?globalThis:null,function(){
 function norm(v){return String(v??'').replace(/[\s\u200c\u200e\u200f\ufeff]/g,'').replace(/ي/g,'ی').replace(/ك/g,'ک').toUpperCase();}
 function ascii(v){return String(v??'').replace(/[۰-۹]/g,c=>String(c.charCodeAt(0)-1776)).replace(/[٠-٩]/g,c=>String(c.charCodeAt(0)-1632));}
 function dateValid(value){
  const m=ascii(value).trim().match(/^(13\d\d|14\d\d)[/-](\d\d?)[/-](\d\d?)(?:\s+\d\d?:\d\d(?::\d\d)?)?$/);
  if(!m)return false;
  const mon=Number(m[2]),day=Number(m[3]);
  return mon>=1&&mon<=12&&day>=1&&day<=(mon<=6?31:30);
 }
 function reportUrl(raw){
  if(typeof raw!=='string'||raw.length>2048||!raw.trim()||raw.startsWith('//')||/[\s\\\u0000-\u001f\u007f]/.test(raw)||(!raw.startsWith('/')&&!/^https:\/\//i.test(raw)))return null;
  try{const u=new URL(raw,'https://www.codal.ir');
   if(u.protocol!=='https:'||!['codal.ir','www.codal.ir'].includes(u.hostname.toLowerCase())||u.username||u.password||u.port||!u.searchParams.size)return null;
   if(!/^\/Reports\//i.test(u.pathname)&&!/^\/DownloadFile\.aspx$/i.test(u.pathname))return null;
   return u.href;
  }catch{return null;}
 }
 function review(body,target){
  if(!norm(target)||norm(target).length>20||!body||typeof body!=='object'||!Array.isArray(body.Letters)||body.Letters.length>100
   ||!Number.isSafeInteger(Number(body.Total))||Number(body.Total)<0||body.Letters.length>Number(body.Total)
   ||!Number.isSafeInteger(Number(body.Page??1))||Number(body.Page??1)<1)
   return {status:'UNVERIFIED_SEARCH_SCHEMA',items:[],rejected:0,financialEvidence:'INSUFFICIENT_EVIDENCE',tradingSignalsEnabled:false};
  const items=[],seen=new Set();let rejected=0;
  for(const x of body.Letters){
   const symbol=norm(x?.Symbol),title=String(x?.Title??'').trim(),tracing=ascii(x?.TracingNo).trim(),pub=String(x?.PublishDateTime||x?.SentDateTime||'');
   if(symbol!==norm(target)||!title||title.length>500||!/^[0-9]{1,20}$/.test(tracing)||BigInt(tracing)<=0n||!dateValid(pub)||seen.has(tracing)){rejected++;continue;}
   seen.add(tracing);
   items.push({symbol,title,tracingNo:tracing,published:pub,originalUrl:reportUrl(x?.Url)});
  }
  return {status:items.length?'SEARCH_METADATA_VALIDATED':body.Letters.length?'UNVERIFIED_NO_VALID_LETTERS':'UNVERIFIED_EMPTY_SEARCH',
   items,rejected,financialEvidence:'INSUFFICIENT_EVIDENCE',tradingSignalsEnabled:false};
 }
 async function search(symbol,{fetchImpl=fetch,timeoutMs=15000}={}){
  if(!norm(symbol)||String(symbol).trim().length>20)throw new Error('INVALID_SYMBOL');
  const endpoint=new URL('https://search.codal.ir/api/search/v2/q');
  endpoint.search=new URLSearchParams({Symbol:String(symbol).trim(),PageNumber:'1',LetterType:'-1',Category:'-1',TracingNo:'-1',search:'true'}).toString();
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),timeoutMs);
  try{
   const response=await fetchImpl(endpoint.toString(),{method:'GET',cache:'no-store',signal:controller.signal,headers:{Accept:'application/json'}});
   if(response.status===429)throw new Error('RATE_LIMIT_429');
   if(!response.ok)throw new Error('HTTP_'+response.status);
   const type=response.headers?.get?.('content-type')||'';
   if(!/json/i.test(type))throw new Error('UNVERIFIED_CONTENT_TYPE');
   const body=await response.json();
   return review(body,symbol);
  }finally{clearTimeout(timer);}
 }
 // Separate, opt-in metadata discovery from the exchange. Never promote to CODAL verification.
 const EXCHANGE='https://cdn.tsetmc.com/api',TSETMC_WORKER='https://sahamban-pro-pilot.rhashemi284.workers.dev/api/v1/public/tsetmc',MAX_INDEX_BYTES=1048576;
 const validTicker=s=>typeof s==='string'&&/^[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFFA-Za-z0-9‌‍]{1,20}$/u.test(s)&&!/[\s\u0000-\u001f\u007f]/u.test(s);
 const validInstrumentCode=s=>typeof s==='string'&&/^\d{8,25}$/.test(s);
 function dateGregorian(s,day){
  if(typeof s!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/.test(s)||!/^\d{8}$/.test(String(day)))return false;
  const stamp=Date.parse(s+'Z');return Number.isFinite(stamp)&&new Date(stamp).toISOString().slice(0,19)===s&&s.slice(0,10).replaceAll('-','')===String(day);
 }
 function exchangeResult(status,items=[],extra={}){
  return {status,items,source:'TSETMC_DISCLOSURE_INDEX',financialEvidence:'INSUFFICIENT_EVIDENCE',originalReportVerified:false,figuresVerified:false,tradingSignalsEnabled:false,...extra};
 }
 function attachmentMetadata(x){
  const id=x?.attachmentID;
  const rawName=typeof x?.fileName==='string'?x.fileName.trim():'';
  const fileName=rawName.replace(/^"(.*)"$/,'$1').trim();
  const fileExtension=String(x?.fileExtension??'').trim().replace(/^\./,'').toLowerCase();
  if(!Number.isSafeInteger(id)||id<=0||!fileName||fileName.length>255||
   /[\u0000-\u001f\u007f\/\\]/.test(fileName)||!['pdf','xlsx','xls'].includes(fileExtension))return null;
  return {id,fileName,fileExtension};
 }
 function reviewExchange(body,target){
  if(!validTicker(target)||!Array.isArray(body?.preparedData)||body.preparedData.length>20)return exchangeResult('UNVERIFIED_EXCHANGE_SCHEMA');
  let rejected=0,duplicates=0,attachmentRejected=0;const byTrace=new Map(),conflicts=new Set();
  for(const x of body.preparedData){
   const tracing=x?.tracingNo,title=typeof x?.title==='string'?x.title.trim():'',symbol=norm(x?.symbol),row=x?.mainTableRowID;
   if(symbol!==norm(target)||!title||title.length>500||typeof tracing!=='string'||!/^\d{1,20}$/.test(tracing)||BigInt(tracing)<=0n||!Number.isSafeInteger(row)||row<=0||!dateGregorian(x?.publishDateTime_Gregorian,x?.publishDateTime_DEven)){rejected++;continue;}
   const attachment=attachmentMetadata(x);
   if(x?.attachmentID!==undefined&&x?.attachmentID!==null&&!attachment)attachmentRejected++;
   const item={symbol,title,tracingNo:tracing,publishedGregorian:x.publishDateTime_Gregorian,mainTableRowId:row,originalUrl:null,attachments:[]};
   if(attachment)item.attachments.push(attachment);
   const prev=byTrace.get(tracing);
   if(prev){
    if(prev.title!==item.title||prev.publishedGregorian!==item.publishedGregorian||prev.mainTableRowId!==row){conflicts.add(tracing);continue;}
    if(attachment){
     const prior=prev.attachments.find(a=>a.id===attachment.id);
     if(prior){
      if(prior.fileName!==attachment.fileName||prior.fileExtension!==attachment.fileExtension)conflicts.add(tracing);
      else duplicates++;
     }else prev.attachments.push(attachment);
    }else duplicates++;
    continue;
   }
   byTrace.set(tracing,item);
  }
  for(const key of conflicts){byTrace.delete(key);rejected++;}
  const items=[...byTrace.values()].sort((a,b)=>b.publishedGregorian.localeCompare(a.publishedGregorian));
  return exchangeResult(items.length?'EXCHANGE_INDEX_METADATA_DISCOVERED_UNVERIFIED':'UNVERIFIED_EXCHANGE_EMPTY_OR_INVALID',items,{rejected,duplicates,conflicts:conflicts.size,attachmentRejected});
 }
 async function boundedExchangeJson(response){
  if(!response.ok)throw Error(response.status===429?'EXCHANGE_RATE_LIMIT_429':'EXCHANGE_HTTP_'+response.status);
  if(!/json/i.test(response.headers?.get?.('content-type')||''))throw Error('EXCHANGE_CONTENT_TYPE');
  const length=response.headers?.get?.('content-length');
  if(length!=null&&(!/^\d+$/.test(length)||Number(length)>MAX_INDEX_BYTES))throw Error('EXCHANGE_RESPONSE_SIZE');
  const reader=response.body?.getReader();if(!reader)throw Error('EXCHANGE_NO_STREAM');
  let bytes=0,raw='';const decoder=new TextDecoder();
  try{while(true){const {done,value}=await reader.read();if(done)break;bytes+=value.byteLength;
   if(bytes>MAX_INDEX_BYTES){try{await reader.cancel();}catch{}throw Error('EXCHANGE_RESPONSE_SIZE');}
   raw+=decoder.decode(value,{stream:true});
  }raw+=decoder.decode();return JSON.parse(raw);}finally{reader.releaseLock();}
 }
 async function searchExchange(symbol,{fetchImpl=fetch,timeoutMs=20000}={}){
  const target=String(symbol??'').trim();
  if(!validTicker(target))throw Error('INVALID_SYMBOL');
  async function requestJson(url,limit=timeoutMs){
   const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),limit);
   try{return await boundedExchangeJson(await fetchImpl(url,{method:'GET',cache:'no-store',redirect:'error',credentials:'omit',referrerPolicy:'no-referrer',signal:controller.signal,headers:{Accept:'application/json'}}));}
   finally{clearTimeout(timer);}
  }
  async function get(path,resource,params){
   const query=new URLSearchParams({resource,...params});
   try{return await requestJson(TSETMC_WORKER+'?'+query.toString());}
   catch(error){
    const code=String(error?.message||'');
    const mayUseDirect=['EXCHANGE_HTTP_400','EXCHANGE_HTTP_404','EXCHANGE_HTTP_502','EXCHANGE_HTTP_503','EXCHANGE_HTTP_504'].some(x=>code.startsWith(x))||
      error?.name==='AbortError'||error instanceof TypeError;
    if(!mayUseDirect)throw error;
    return requestJson(EXCHANGE+path,Math.min(timeoutMs,12000));
   }
  }
  const found=await get('/Instrument/GetInstrumentSearch/'+encodeURIComponent(target),'instrument-search',{symbol:target});
  if(!Array.isArray(found?.instrumentSearch)||found.instrumentSearch.length>100)return exchangeResult('UNVERIFIED_INSTRUMENT_SCHEMA');
  const exact=found.instrumentSearch.filter(x=>norm(x?.lVal18AFC)===norm(target));
  if(exact.some(x=>!validInstrumentCode(x.insCode)))return exchangeResult('UNVERIFIED_INSTRUMENT_IDENTITY');
  const codes=[...new Set(exact.map(x=>x.insCode))];
  if(codes.length!==1)return exchangeResult(codes.length?'AMBIGUOUS_INSTRUMENT':'UNVERIFIED_INSTRUMENT_IDENTITY');
  const response=await get('/Codal/GetPreparedDataByInsCode/20/'+codes[0],'disclosure-index',{instrumentId:codes[0]});
  const reviewed=reviewExchange(response,target);
  return {...reviewed,instrumentCode:codes[0],items:reviewed.items.map(item=>({...item,instrumentCode:codes[0]}))};
 }
 function mount(win){
  const doc=win.document,root=doc.getElementById('codalEvidenceV137');if(!root)return;
  const input=doc.getElementById('codalEvidenceSymbolV137'),button=doc.getElementById('codalEvidenceRunV137');
  const status=doc.getElementById('codalEvidenceStatusV137'),results=doc.getElementById('codalEvidenceResultsV137');
  if(!input||!button||!status||!results)return;
  const exchangeButton=doc.getElementById('codalExchangeRunV166');
  button.addEventListener('click',async()=>{
   results.replaceChildren();const symbol=input.value.trim();
   if(!symbol||symbol.length>20){status.textContent='نماد معتبر وارد کنید.';return;}
   button.disabled=true;if(exchangeButton)exchangeButton.disabled=true;status.textContent='در حال جست‌وجوی فقط‌خواندنی؛ نتیجه هنوز تأیید نشده است.';
   try{
    const response=await search(symbol);
    if(response.status!=='SEARCH_METADATA_VALIDATED'){status.textContent='اطلاعیه قابل بررسی تأیید نشد: '+response.status+'. این وضعیت به معنی نبود اطلاعیه نیست. تحلیل بنیادی: اطلاعات ناکافی.';return;}
    status.textContent='مشخصات '+response.items.length+' اطلاعیه با نماد تطبیق یافت؛ اصل اسناد دریافت یا تأیید نشده است. تحلیل بنیادی: اطلاعات ناکافی. هیچ سیگنال مالی صادر نمی‌شود.';
    for(const item of response.items.slice(0,5)){
     const p=doc.createElement('p'),title=doc.createElement('strong'),meta=doc.createElement('small');
     title.textContent=item.title;meta.textContent=' | نماد: '+item.symbol+' | تاریخ انتشار: '+item.published+' | رهگیری: '+item.tracingNo;
     p.append(title,meta);
     if(item.originalUrl){const a=doc.createElement('a');a.href=item.originalUrl;a.target='_blank';a.rel='noopener noreferrer nofollow';a.textContent=' مشاهده اصل اطلاعیه در کدال';p.append(a);}
     if(item.originalUrl&&win.SahambanCodalIntakeV138?.select){
      const choose=doc.createElement('button');choose.type='button';choose.className='secondary';
      choose.textContent='انتخاب برای اثرانگشت سند اصلی (بدون تأیید محتوا)';
      choose.addEventListener('click',()=>{if(win.SahambanCodalIntakeV138.select(item))win.location.hash='codalOriginalV138';});
      p.append(choose);
     }
     results.append(p);
    }
   }catch(error){
    const code=String(error?.message||error);
    status.textContent='اتصال یا اعتبار پاسخ کدال تأیید نشد ('+(error?.name==='AbortError'?'TIMEOUT':code)+'). این خطا به معنی نبود اطلاعیه نیست. هیچ عدد مالی تولید نشد.';
   }finally{button.disabled=false;if(exchangeButton)exchangeButton.disabled=false;}
  });
  exchangeButton?.addEventListener('click',async()=>{
   results.replaceChildren();const symbol=input.value.trim();
   if(!validTicker(symbol)){status.textContent='نماد معتبر وارد کنید.';return;}
   button.disabled=true;exchangeButton.disabled=true;
   status.textContent='در حال بررسی فهرست عمومی بورس؛ این مسیر اصل گزارش کدال نیست.';
   try{
    const response=await searchExchange(symbol);
    if(response.status!=='EXCHANGE_INDEX_METADATA_DISCOVERED_UNVERIFIED'){status.textContent='فهرست بورس تأیید نشد: '+response.status+'. این وضعیت به معنی نبود اطلاعیه نیست. تحلیل بنیادی: اطلاعات ناکافی.';return;}
    status.textContent='فهرست بورس (TSETMC): '+response.items.length+' اطلاعیه یکتا؛ اصل کدال و ارقام مالی تأیید نشده‌اند. تحلیل بنیادی: اطلاعات ناکافی. هیچ سیگنال مالی صادر نمی‌شود.';
    for(const item of response.items.slice(0,10)){
     const p=doc.createElement('p'),title=doc.createElement('strong'),meta=doc.createElement('small');
     title.textContent=item.title;meta.textContent=' | نماد: '+item.symbol+' | انتشار میلادی (زمان اعلام‌شده): '+item.publishedGregorian.replace('T',' ')+' | رهگیری: '+item.tracingNo;
     p.append(title,meta);
     if(item.attachments?.length&&win.SahambanCodalAttachmentV167?.appendControls)
      win.SahambanCodalAttachmentV167.appendControls(p,item,{win,doc});
     results.append(p);
    }
   }catch(error){status.textContent='اتصال به فهرست بورس یا اعتبار پاسخ تأیید نشد. هیچ عدد مالی تولید نشد.';}
   finally{button.disabled=false;exchangeButton.disabled=false;}
  });
 }
 return Object.freeze({norm,ascii,dateValid,reportUrl,review,search,reviewExchange,searchExchange,mount});
});
