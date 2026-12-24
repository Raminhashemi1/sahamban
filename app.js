'use strict';
const $ = id => document.getElementById(id);
const n = id => Number(String($(id).value).replace(/[۰-۹]/g,d=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/٫/g,'.'));
const fmt = value => new Intl.NumberFormat('fa-IR',{maximumFractionDigits:2}).format(value);
// Release guardrails: amounts are integer rials, share count is whole shares.
// These generous product limits keep every quantity × price difference below MAX_SAFE_INTEGER.
const POSITION_SIZE_LIMITS=Object.freeze({maxCapitalRial:100_000_000_000_000,maxBudgetRial:100_000_000_000_000,maxPriceRial:9_000_000,maxQuantity:1_000_000_000,maxRiskFractionDigits:4});
$('calculate').addEventListener('click',()=>{
 const [capital,risk,entry,stop,target,budget]=['capital','risk','entry','stop','target','budget'].map(n);
 const fail=message=>{$('calcResult').textContent=message;};
 const riskText=String($('risk').value).replace(/[۰-۹]/g,d=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/٫/g,'.').trim();
 const riskMatch=riskText.match(/^(?:(\d+)(?:\.(\d*))?|\.(\d+))$/);
 if(!Number.isFinite(risk)||risk<=0||risk>100||!riskMatch)return fail('درصد ریسک باید بیشتر از صفر و حداکثر ۱۰۰ باشد.');
 if(![capital,entry,stop,target,budget].every(Number.isSafeInteger))return fail('مبالغ ریالی باید عدد صحیح در محدوده دقیق محاسبات باشند.');
 if(capital>POSITION_SIZE_LIMITS.maxCapitalRial||budget>POSITION_SIZE_LIMITS.maxBudgetRial)return fail('حداکثر سرمایه و بودجه مجاز ۱۰۰٬۰۰۰٬۰۰۰٬۰۰۰٬۰۰۰ ریال است.');
 if(entry>POSITION_SIZE_LIMITS.maxPriceRial||stop>POSITION_SIZE_LIMITS.maxPriceRial||target>POSITION_SIZE_LIMITS.maxPriceRial)return fail('حداکثر قیمت ورود، حد ضرر و حد سود ۹٬۰۰۰٬۰۰۰ ریال است.');
 if(capital<=0||budget<=0||entry<=0)return fail('سرمایه، بودجه و قیمت ورود باید مثبت باشند.');
 if(stop<0||stop>=entry)return fail('حد ضرر باید نامنفی و کمتر از قیمت ورود باشد.');
 if(target<=entry)return fail('حد سود باید بیشتر از قیمت ورود باشد.');
 const riskWhole=riskMatch[1]??'0',riskFraction=riskMatch[2]??riskMatch[3]??'';
 if(riskFraction.length>POSITION_SIZE_LIMITS.maxRiskFractionDigits)return fail('درصد ریسک حداکثر تا چهار رقم اعشار پشتیبانی می‌شود.');
 const riskScale=10n**BigInt(riskFraction.length),riskNumerator=BigInt(riskWhole+riskFraction);
 if(riskNumerator<=0n||riskNumerator>100n*riskScale)return fail('درصد ریسک باید بیشتر از صفر و حداکثر ۱۰۰ باشد.');
 // Floor the monetary risk allowance exactly; do not let binary floating-point rounding add one rial.
 const allowed=Number((BigInt(capital)*riskNumerator)/(100n*riskScale)),delta=entry-stop,limit=Math.min(budget,capital);
 let qty=Math.max(0,Math.floor(Math.min(allowed/delta,limit/entry)));
 if(!Number.isSafeInteger(qty)||!Number.isFinite(allowed))return fail('تعداد سهام خارج از محدوده دقیق محاسبات است.');
 if(qty>POSITION_SIZE_LIMITS.maxQuantity)return fail('تعداد محاسبه‌شده از سقف مجاز یک میلیارد سهم بیشتر است؛ سرمایه، بودجه یا قیمت‌ها را بررسی کنید.');
 if(qty*delta>allowed||qty*entry>limit)qty--;
 const loss=qty*delta,gain=qty*(target-entry),value=qty*entry,ratio=(target-entry)/delta;
 if(![qty,loss,gain,value].every(Number.isSafeInteger)||!Number.isFinite(ratio)||qty<0||loss>allowed||value>limit)return fail('نتیجه خارج از محدوده دقیق محاسبات است.');
 $('calcResult').textContent=`سقف خرید محاسباتی: ${fmt(qty)} سهم | ارزش خرید: ${fmt(value)} ریال | زیان نظری تا حد ضرر: ${fmt(loss)} ریال | سود نظری تا حد سود: ${fmt(gain)} ریال | نسبت سود به زیان: ${fmt(ratio)}`;
});
function playBeep(){try{const C=window.AudioContext||window.webkitAudioContext;if(!C)return;const c=new C();c.resume().then(()=>{const o=c.createOscillator(),g=c.createGain();o.type='sine';o.frequency.value=880;g.gain.value=.3;o.connect(g);g.connect(c.destination);o.start();o.stop(c.currentTime+.45);o.onended=()=>c.close()}).catch(()=>{})}catch(e){}}
function speak(s){
 const out=$('alertAudioStatus');
 const mode=localStorage.getItem('sahamban-alert-voice')||'dilara';
 if(mode==='beep'){playBeep();if(out)out.textContent='بوق کوتاه آماده پخش شد.';return;}
 let src='./alert-voice.mp3?v=2',label='صدای دیلارا در حال پخش است.';
 if(mode==='recorded'){
  const saved=localStorage.getItem('sahamban-recorded-alert');
  if(!saved){if(out)out.textContent='هنوز صدای شخصی ضبط نشده است؛ ابتدا صدای خودتان را ضبط کنید.';return;}
  src=saved;label='صدای ضبط‌شده شما در حال پخش است.';
 }
 const audio=new Audio(src);audio.preload='auto';audio.volume=1;
 audio.onplaying=()=>{if(out)out.textContent=label};
 audio.onerror=()=>{playBeep();if(out)out.textContent='پخش صدا ممکن نشد؛ بوق کوتاه جایگزین شد.'};
 audio.play().catch(()=>{playBeep();if(out)out.textContent='پخش صدا ممکن نشد؛ بوق کوتاه جایگزین شد.'});
}
const voiceSelect=$('voiceMode');
if(voiceSelect){
 const savedMode=localStorage.getItem('sahamban-alert-voice')||'dilara';
 voiceSelect.value=savedMode;
 voiceSelect.addEventListener('change',()=>{localStorage.setItem('sahamban-alert-voice',voiceSelect.value);$('alertAudioStatus').textContent='انتخاب صدای هشدار روی همین گوشی ذخیره شد.';});
}
$('recordDelete').addEventListener('click',()=>{localStorage.removeItem('sahamban-recorded-alert');if(voiceSelect&&voiceSelect.value==='recorded'){voiceSelect.value='dilara';localStorage.setItem('sahamban-alert-voice','dilara');} $('alertAudioStatus').textContent='صدای ضبط‌شده از این گوشی پاک شد.';});

let sbRecorder=null,sbStream=null,sbChunks=[];
$('recordStart').addEventListener('click',async()=>{const out=$('alerts');if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder){out.textContent='این مرورگر امکان ضبط صدا ندارد.';return;}try{sbStream=await navigator.mediaDevices.getUserMedia({audio:true});sbChunks=[];sbRecorder=new MediaRecorder(sbStream);sbRecorder.ondataavailable=e=>{if(e.data.size)sbChunks.push(e.data)};sbRecorder.onstop=()=>{const blob=new Blob(sbChunks,{type:sbRecorder.mimeType||'audio/webm'});const reader=new FileReader();reader.onload=()=>{try{localStorage.setItem('sahamban-recorded-alert',reader.result);out.textContent='صدای فارسی روی همین گوشی ذخیره شد. با «آزمایش صدا» امتحانش کن.'}catch(e){out.textContent='فضای ذخیره گوشی کافی نیست. یک پیام کوتاه‌تر ضبط کن.'}};reader.readAsDataURL(blob);sbStream?.getTracks().forEach(t=>t.stop());sbStream=null};sbRecorder.start();out.textContent='در حال ضبط... بگو: هشدار سهام‌بان. بعد «پایان ضبط» را بزن.'}catch(e){out.textContent='اجازه میکروفون داده نشد یا میکروفون در دسترس نیست.';}});
$('recordStop').addEventListener('click',()=>{if(sbRecorder?.state==='recording'){sbRecorder.stop()}else{$('alerts').textContent='ابتدا «ضبط هشدار فارسی» را بزن.'}});
$('speech').addEventListener('click',()=>speak('آزمایش هشدار صوتی سهام بان'));
$('voicePreview').addEventListener('click',()=>speak('توجه بفرمایید؛ نماد موردنظر شما به محدوده قیمتی تعیین‌شده رسیده است. لطفاً وضعیت سهم را بررسی بفرمایید.'));
$('check').addEventListener('click',()=>{
 const symbol=$('symbol').value.trim().slice(0,35)||'سهم',price=n('price'),stop=n('aStop'),target=n('aTarget'),el=$('alerts');
 $('alertAudioStatus').textContent='';el.replaceChildren();if(![price,stop,target].every(Number.isFinite)||price<0||stop<0||target<=stop){el.textContent='قیمت‌ها را معتبر وارد کنید و حد سود را بیشتر از حد ضرر بگذارید.';return;}
 const message=price<=stop?`هشدار حد ضرر: قیمت ${symbol} به ${fmt(price)} ریال رسیده است.`:price>=target?`هشدار حد سود: قیمت ${symbol} به ${fmt(price)} ریال رسیده است.`:`برای ${symbol} در قیمت ${fmt(price)} ریال، حد سود یا ضرر فعال نشده است.`;
 const p=document.createElement('div');p.className=price<=stop||price>=target?'alarm':'result';p.textContent=message;el.appendChild(p);if(price<=stop||price>=target)speak(message);
});
const fields=['symbol','aStop','aTarget'];
$('save').addEventListener('click',()=>{const obj={};for(const id of fields)obj[id]=$(id).value;localStorage.setItem('sahamban-v1',JSON.stringify(obj));$('alerts').textContent='تنظیمات هشدار روی همین دستگاه ذخیره شد.';});
try{const saved=JSON.parse(localStorage.getItem('sahamban-v1')||'null');if(saved)for(const id of fields)if(typeof saved[id]==='string')$(id).value=saved[id];}catch(e){}
if('serviceWorker' in navigator)window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(()=>{}));

// تحلیل محلی تاریخچه؛ هیچ درخواست شبکه‌ای انجام نمی‌شود.
let lastHistoryParseMetadata={hasDateColumn:false,dateSorted:false};
function parsePrices(raw){
 const quality=globalThis.SahambanMarketDataQualityV1;
 if(!quality||typeof quality.parsePriceCsv!=='function')throw Error('اعتبارسنج تاریخچه بازار بارگذاری نشده است.');
 const rows=quality.parsePriceCsv(raw);
 lastHistoryParseMetadata={hasDateColumn:rows.hasDateColumn===true,dateSorted:rows.dateSorted===true};
 return rows.map(row=>row.close);
}
function sma(a,n){return a.length>=n?a.slice(-n).reduce((s,v)=>s+v,0)/n:null;}
function rsi(a,n=14){if(a.length<n+1)return null;let gain=0,loss=0;
 for(let i=1;i<=n;i++){let d=a[i]-a[i-1];gain+=Math.max(d,0);loss+=Math.max(-d,0);}
 gain/=n;loss/=n;
 for(let i=n+1;i<a.length;i++){let d=a[i]-a[i-1];gain=(gain*(n-1)+Math.max(d,0))/n;loss=(loss*(n-1)+Math.max(-d,0))/n;}
 return loss===0?(gain===0?50:100):100-100/(1+gain/loss);
}
function validateHistoryUnitDeclaration(){
 const quality=globalThis.SahambanMarketDataQualityV1;
 const detected=quality?.detectPriceCsvUnit?.($('historyText').value)||'UNKNOWN';
 const selected=$('historyUnit').value||'UNKNOWN';
 if(detected!=='UNKNOWN'&&selected!=='UNKNOWN'&&detected!==selected){
  throw Error('واحد انتخاب‌شده با سرستون صریح CSV سازگار نیست؛ واحد '+(detected==='RIAL'?'ریال':'تومان')+' لازم است.');
 }
 if(detected!=='UNKNOWN')$('historyUnit').value=detected;
}
function historyMetadata(){
 const unit=$('historyUnit')?.value||'UNKNOWN';
 const basis=$('historyBasis')?.value||'UNKNOWN';
 const source=String($('historySource')?.value||'').trim();
 const unitLabel={RIAL:'ریال',TOMAN:'تومان',UNKNOWN:'نامشخص'}[unit]||'نامشخص';
 const basisLabel={RAW:'خام / تعدیل‌نشده',ADJUSTED:'تعدیل‌شده',CAPITAL_ONLY:'فقط تعدیل افزایش سرمایه',TOTAL_RETURN:'کل‌بازده',UNKNOWN:'نامشخص'}[basis]||'نامشخص';
 const complete=unit!=='UNKNOWN'&&basis!=='UNKNOWN'&&Boolean(source);
 const tseDbSchemaMapped=source.startsWith('TSEDB XLSX:')&&unit==='RIAL'&&basis==='RAW';
 const provenance=tseDbSchemaMapped
  ? 'نگاشت سرستون فایل TSEDB؛ قیمت پایانی خام با اثر حجم مبنا. مبدأ فایل و استقلال مرجع تأیید نشده'
  : complete?'اعلام‌شده، اما تأیید مستقل نشده':'ناقص/نامشخص؛ تأییدنشده';
 const text='واحد: '+unitLabel+' | مبنا: '+basisLabel+' | منبع/فایل: '+(source||'نامشخص')+
  ' | وضعیت منشأ و مبنا: '+provenance+
  '. این نگاشت، اصالت فایل یا استقلال منبع را اثبات نمی‌کند.';
 return {unit,basis,source,unitLabel,basisLabel,complete,tseDbSchemaMapped,text};
}
function renderHistoryMetadata(){const node=$('historyProvenanceStatus');if(node)node.textContent=historyMetadata().text;}
function invalidateHistoryAnalysis(){
 renderHistoryMetadata();
 $('analysisResult').textContent='داده یا فراداده تغییر کرده است؛ برای به‌روزرسانی نتیجه، «تحلیل داده‌ها» را بزنید.';
 $('priceChart').replaceChildren();
}
['historyUnit','historyBasis','historySource'].forEach(id=>$(id)?.addEventListener(id==='historySource'?'input':'change',invalidateHistoryAnalysis));
let historyImportGeneration=0;
$('historyText').addEventListener('input',()=>{
 historyImportGeneration++;
 if($('historyImportSummary'))$('historyImportSummary').textContent='';
 $('historyUnit').value='UNKNOWN';$('historyBasis').value='UNKNOWN';
 $('historySource').value='ورودی دستی؛ منبع اعلام نشده';
 if($('historyFileStatus'))$('historyFileStatus').textContent='ورودی دستی؛ فایل قبلی برای تحلیل استفاده نمی‌شود.';
 invalidateHistoryAnalysis();
});
function chart(a,unitLabel=''){
 let last=a.slice(-150),min=Math.min(...last),max=Math.max(...last),range=max-min||1;
 let points=last.map((v,i)=>(i*680/Math.max(1,last.length-1)).toFixed(1)+','+(155-(v-min)/range*135).toFixed(1)).join(' ');
 $('priceChart').innerHTML='<svg viewBox="0 0 700 190" width="100%" aria-hidden="true" style="background:#0a1a2f;border-radius:12px;margin-top:12px"><line x1="10" y1="165" x2="690" y2="165" stroke="#49627a"/><polyline transform="translate(10 0)" points="'+points+'" fill="none" stroke="#35c7aa" stroke-width="2.5" stroke-linejoin="round"/><text x="12" y="185" font-size="14" fill="#c6d8e5">'+fmt(min)+' تا '+fmt(max)+' '+unitLabel+' — آخرین '+last.length+' رکورد</text></svg>';
}
function analyze(a,meta={}){
 validateHistoryUnitDeclaration();
 let last=a.at(-1),m20=sma(a,20),m50=sma(a,50),r=rsi(a),chg=(last/a[0]-1)*100;
 const metadata=historyMetadata();
 const parsedMeta={...lastHistoryParseMetadata,...meta};
 const orderNote=meta.demo?'داده نمایشی است.':parsedMeta.hasDateColumn
  ?(parsedMeta.dateSorted?'ردیف‌ها بر اساس ستون تاریخ از قدیم به جدید مرتب شدند.':'ستون تاریخ کنترل شد و ترتیب از قدیم به جدید بود.')
  :'ستون تاریخ وجود ندارد؛ ترتیب ورودی حفظ شد و باید از قدیم به جدید باشد.';
 const basisNote=metadata.basis==='UNKNOWN'
  ?'مبنای خام یا تعدیل‌شده قیمت از روی این فایل تأیید نمی‌شود.'
  :'مبنای قیمت فقط بر اساس metadata اعلام‌شده است و تأیید مستقل نشده است.';
 let observations=[];
 if(m20!==null)observations.push(last>m20?'قیمت بالاتر از میانگین ۲۰ دوره است.':last<m20?'قیمت پایین‌تر از میانگین ۲۰ دوره است.':'قیمت برابر میانگین ۲۰ دوره است.');
 if(m50!==null&&m20!==null)observations.push(m20>m50?'میانگین ۲۰ دوره بالاتر از ۵۰ دوره است.':'میانگین ۲۰ دوره بالاتر از ۵۰ دوره نیست.');
 observations.push(r>70?'RSI بالای ۷۰ است؛ امکان اشباع خرید مطرح می‌شود.':r<30?'RSI زیر ۳۰ است؛ امکان اشباع فروش مطرح می‌شود.':'RSI بین ۳۰ و ۷۰ است.');
 $('analysisResult').textContent='تعداد رکورد: '+fmt(a.length)+' | آخرین قیمت: '+fmt(last)+' '+metadata.unitLabel+
  ' | تغییر کل بازه: '+fmt(chg)+'٪ | SMA20: '+(m20===null?'داده ناکافی':fmt(m20)+' '+metadata.unitLabel)+
  ' | SMA50: '+(m50===null?'داده ناکافی':fmt(m50)+' '+metadata.unitLabel)+' | RSI14: '+fmt(r)+'. '+
  observations.join(' ')+' '+orderNote+' '+basisNote+' '+metadata.text+' این مشاهدات به‌تنهایی سیگنال معامله نیستند.';
 renderHistoryMetadata();chart(a,metadata.unitLabel);
}
async function readHistoryFile(file){
 const failures=[];
 if(typeof FileReader!=='undefined'){
  try{
   const text=await new Promise((resolve,reject)=>{
    const reader=new FileReader();
    reader.onload=()=>resolve(typeof reader.result==='string'?reader.result:'');
    reader.onerror=()=>reject(reader.error||new Error('خطای خواندن فایل در مرورگر.'));
    reader.onabort=()=>reject(new Error('خواندن فایل لغو شد.'));
    try{reader.readAsText(file,'UTF-8');}catch(error){reject(error);}
   });
   if(typeof text==='string'&&text.trim())return text;
   failures.push('FileReader محتوای خالی برگرداند');
  }catch(error){failures.push(error.message||String(error));}
 }
 if(file&&typeof file.text==='function'){
  try{
   const text=await file.text();
   if(typeof text==='string'&&text.trim())return text;
   failures.push('Blob.text محتوای خالی برگرداند');
  }catch(error){failures.push(error.message||String(error));}
 }
 if(!Number(file&&file.size))throw new Error('فایل انتخاب‌شده خالی است یا مرورگر آن را با حجم صفر دریافت کرده است.');
 throw new Error('مرورگر نام فایل را دریافت کرد، اما محتوای آن را نخواند. حجم فایل: '+file.size+' بایت. '+failures.join('؛ '));
}
$('analyze').addEventListener('click',()=>{try{analyze(parsePrices($('historyText').value));}catch(e){$('analysisResult').textContent=e.message;$('priceChart').replaceChildren();}});
$('historyFile').addEventListener('change',async e=>{
 const f=e.target.files?.[0];if(!f)return;
 const generation=++historyImportGeneration;
 const summary=$('historyImportSummary');
 const status=$('historyFileStatus');
 let contentRead=false,raw=null;
 if(status)status.textContent='فایل انتخاب شد: '+f.name+'؛ در حال بررسی ساختار فایل…';
 $('analysisResult').textContent='در حال خواندن فایل تاریخچه…';
 $('priceChart').replaceChildren();
 $('historyText').value='';
 $('historyUnit').value='UNKNOWN';$('historyBasis').value='UNKNOWN';$('historySource').value='';
 if(summary)summary.textContent='در حال بررسی ساختار فایل و هویت نماد…';
 try{
  if(f.size>5*1024*1024)throw Error('حجم فایل باید کمتر از پنج مگابایت باشد.');
  if(/\.xlsx$/i.test(f.name||'')){
   const importer=globalThis.SahambanMarketHistoryXlsxV1;
   if(!importer?.extractTseDbHistory)throw Error('مبدل امن XLSX تاریخچه بازار بارگذاری نشده است.');
   const expectedSymbol=$('marketSymbol')?.value?.trim()||'';
   const result=await importer.extractTseDbHistory(f,{expectedSymbol,minRows:15});
   if(generation!==historyImportGeneration)return;
   contentRead=true;
   const csv=['date,close',...result.tradingRows.map(row=>row.date+','+row.close)].join('\n');
   $('historyText').value=csv;
   $('historyUnit').value=result.unit||'UNKNOWN';$('historyBasis').value=result.basis||'UNKNOWN';
   $('historySource').value='TSEDB XLSX: '+f.name+' ('+result.symbol+')';
   if(summary)summary.textContent=[
    'نماد شناسایی‌شده: '+result.symbol+' | کاربرگ: '+result.sheet,
    'کل رکوردها: '+fmt(result.rowCount)+' | روزهای دارای معامله: '+fmt(result.tradingDayCount)+' | بدون معامله: '+fmt(result.nonTradingDayCount),
    'بازه: '+result.firstDate+' تا '+result.lastDate+' ('+(result.calendar==='JALALI'?'شمسی':'میلادی')+'؛ تاریخ پایان نرمال‌شده: '+result.lastDateKey+')',
     'اثر انگشت فایل: SHA-256 '+result.fileSha256+' (محاسبه محلی؛ اصالت و مبدأ فایل را اثبات نمی‌کند).',
    'آخرین روز معاملاتی: '+result.lastTradingRow.date+' | پایانی: '+fmt(result.lastTradingRow.close)+' | حجم: '+fmt(result.lastTradingRow.volume)+' | ارزش: '+fmt(result.lastTradingRow.value)+' | تعداد معاملات: '+fmt(result.lastTradingRow.tradeCount),
    'قیمت پایانی در '+fmt(result.closeOutsideRangeCount)+' روز بیرون از دامنه قیمت‌های معامله‌شده بود؛ این مورد به‌تنهایی خطای داده نیست و می‌تواند از اثر حجم مبنا ناشی شود.',
    'واحد/مبنا از نگاشت سرستون TSEDB: ریال / خام (قیمت پایانی رسمی با اثر حجم مبنا). مبدأ فایل و مرجع مستقل تأیید نشده‌اند؛ سیگنال معاملاتی فعال نیست.',
    'فایل تفکیک حقیقی/حقوقی ندارد؛ ورود پول حقیقی/حقوقی یا رفتار قطعی خریدار/فروشنده از آن قابل استنتاج نیست.'
   ].join('\n');
   renderHistoryMetadata();
   analyze(parsePrices(csv));
   if(status)status.textContent='خواندن فایل XLSX موفق بود: '+f.name+'؛ '+fmt(result.tradingDayCount)+' روز معاملاتی معتبر.';
   return;
  }
  if(!/\.(csv|txt)$/i.test(f.name||''))throw Error('فقط CSV یا فایل XLSX خروجی TSEDB پذیرفته می‌شود.');
  if(f.size>1024*1024)throw Error('حجم CSV باید کمتر از یک مگابایت باشد.');
  raw=await readHistoryFile(f);
  if(generation!==historyImportGeneration)return;
  contentRead=true;
  $('historyText').value=raw;
  const quality=globalThis.SahambanMarketDataQualityV1;
  const detected=quality?.detectPriceCsvUnit?.(raw)||'UNKNOWN';
  $('historyUnit').value=detected;$('historyBasis').value='UNKNOWN';
  $('historySource').value='فایل محلی: '+f.name;
  if(summary)summary.textContent='CSV محلی بارگذاری شد. واحد و مبنای قیمت فقط در صورت اعلام صریح سرستون قابل تشخیص‌اند؛ اصالت و مبنا تأیید مستقل نشده است.';
  renderHistoryMetadata();analyze(parsePrices(raw));
  if(status)status.textContent='خواندن فایل CSV موفق بود: '+f.name+'؛ داده‌ها با موفقیت اعتبارسنجی شدند.';
 }catch(err){
  if(generation!==historyImportGeneration)return;
  $('historyText').value='';
  $('historyUnit').value='UNKNOWN';$('historyBasis').value='UNKNOWN';$('historySource').value='';
  if(summary)summary.textContent='ورود فایل ناموفق بود؛ داده قبلی پاک شد و هیچ نتیجه‌ای حفظ نشد.';
  if(status)status.textContent=(contentRead?'فایل خوانده شد، اما داده‌های آن معتبر نیستند: ':'فایل پذیرفته نشد: ')+f.name+' — '+err.message;
  renderHistoryMetadata();
  $('analysisResult').textContent=err.message;
  $('priceChart').replaceChildren();
 }
});
$('demo').addEventListener('click',()=>{
 historyImportGeneration++;
 if($('historyImportSummary'))$('historyImportSummary').textContent='داده نمایشی ساختگی است و نباید به‌عنوان داده بازار تفسیر شود.';
 let a=Array.from({length:90},(_,i)=>Math.round(1000+i*2+45*Math.sin(i*.24)));
 $('historyText').value=a.join('\n');$('historyUnit').value='UNKNOWN';$('historyBasis').value='UNKNOWN';
 $('historySource').value='داده نمایشی ساختگی';renderHistoryMetadata();analyze(a,{demo:true});
});


// گزارش محلی ریسک سبد؛ بدون ارسال داده به اینترنت و بدون ذخیره سبد.
let latestPortfolioReport=null;
let portfolioReportSnapshot=null;
function invalidatePortfolioReport(){
 if(latestPortfolioReport){$('portfolioSummary').textContent='اطلاعات سبد تغییر کرده است. برای دیدن اعداد جدید، «محاسبه گزارش سبد» را بزنید.';$('portfolioDetails').replaceChildren();}
 latestPortfolioReport=null;portfolioReportSnapshot=null;
}
function portfolioNumber(v,line){
 const digits=String(v).trim().replace(/[۰-۹]/g,d=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[٬،,\s]/g,'').replace(/٫/g,'.');
 const val=Number(digits);
 if(digits===''||!Number.isFinite(val))throw Error('عدد نامعتبر در سطر '+line);
 if(Number.isInteger(val)&&!Number.isSafeInteger(val))throw Error('عدد خارج از دقت امن محاسبات مالی در سطر '+line);
 return val;
}
// Mobile paste guard: when the empty textarea caret is accidentally on line 2,
// place the clipboard payload at the beginning instead of preserving a blank first row.
const portfolioPasteField=$('portfolioData');
portfolioPasteField?.addEventListener('paste',event=>{
 const clipboard=event.clipboardData?.getData('text/plain');
 if(typeof clipboard!=='string'||!clipboard.length)return;
 const current=portfolioPasteField.value;
 const onlyInvisible=!current.replace(/[\s\u200B\u200C\u200D\uFEFF\u200E\u200F]/g,'');
 if(!onlyInvisible)return;
 event.preventDefault();
 const cleaned=clipboard.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n').replace(/[\u200B\u200C\u200D\u200E\u200F]/g,'').replace(/^(?:[\t \u00A0]*\n)+/,'');
 portfolioPasteField.value=cleaned;
 const end=cleaned.length;
 portfolioPasteField.setSelectionRange(end,end);
 portfolioPasteField.dispatchEvent(new Event('input',{bubbles:true}));
});

function parsePortfolio(raw){
 const lines=raw.trim().split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
 if(!lines.length)throw Error('دست‌کم یک سهم وارد کنید.');
 if(lines.length>100)throw Error('حداکثر ۱۰۰ سهم پشتیبانی می‌شود.');
 const names=new Set();
 const positions=lines.map((line,i)=>{
   // پشتیبانی از CSV معمولی، جداکننده‌های صریح ; و Tab و اعداد دارای جداکننده هزارگان.
   const splitExplicit=line.split(/[;\t|]/).map(s=>s.trim());
   let cols=splitExplicit.length===6?splitExplicit:line.split(/[,،]/).map(s=>s.trim());
   if(cols.length!==6){
    const symbol=cols.shift();
    const groups=cols.map(s=>s.replace(/[۰-۹]/g,d=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[\s٬]/g,''));
    if(!symbol||groups.length<5||groups.some(s=>!/^\d+$/.test(s)))throw Error(`در سطر ${i+1} باید نماد و پنج عدد وارد شود. برای اعداد دارای جداکننده هزارگان، ستون‌ها را با ; یا Tab جدا کنید.`);
    const candidates=[];
    const build=(field,start,values)=>{
     if(candidates.length>1)return;
     if(field===5){if(start===groups.length)candidates.push([symbol,...values]);return;}
     for(let end=start+1;end<=groups.length-(4-field);end++){
      const parts=groups.slice(start,end);
      if(parts[0].length<1||parts[0].length>3||parts.slice(1).some(x=>x.length!==3))continue;
      build(field+1,end,[...values,parts.join('')]);
     }
    };
    build(0,0,[]);
    const valid=candidates.filter(c=>{
     const nums=c.slice(1).map(Number);
     return nums.every(Number.isFinite)&&Number.isSafeInteger(nums[0])&&nums[0]>0&&nums.slice(1).every(x=>x>0)&&nums[3]<nums[1]&&nums[4]>nums[1];
    });
    if(valid.length===1)cols=valid[0];
    else if(valid.length>1)throw Error(`جداکننده‌های سطر ${i+1} مبهم‌اند. ستون‌ها را با ; یا Tab جدا کنید.`);
    else throw Error(`در سطر ${i+1} شش مقدار قابل تشخیص نیست. ستون‌ها را با ; یا Tab جدا کنید و برای هزارگان از ٬ استفاده کنید.`);
   }
   const symbol=cols[0];
   if(!symbol||symbol.length>35||names.has(symbol))throw Error(`نام نماد خالی، تکراری یا نامعتبر در سطر ${i+1}`);
   names.add(symbol);
   const [qty,buy,current,stop,target]=cols.slice(1).map(v=>portfolioNumber(v,i+1));
   if(!Number.isSafeInteger(qty)||qty<=0||[buy,current,stop,target].some(v=>v<=0)||stop>=buy||target<=buy)throw Error(`مقادیر نامعتبر در سطر ${i+1}: تعداد باید عدد صحیح مثبت، حد ضرر کمتر از میانگین خرید و حد سود بیشتر از میانگین خرید باشد.`);
   const stopBreached=current<=stop,targetReached=current>=target;
   const computed={value:qty*current,cost:qty*buy,pnl:qty*(current-buy),atRisk:qty*Math.max(0,current-stop),upside:qty*Math.max(0,target-current)};
   if(!Object.values(computed).every(Number.isFinite)||Object.values(computed).some(v=>Math.abs(v)>Number.MAX_SAFE_INTEGER))throw Error(`مقادیر بسیار بزرگ یا خارج از دقت امن محاسبات مالی در سطر ${i+1}.`);
   return {symbol,qty,buy,current,stop,target,stopBreached,targetReached,...computed};
 });
 for(const key of ['value','cost','pnl','atRisk','upside']){
  const total=positions.reduce((sum,p)=>sum+p[key],0);
  if(!Number.isFinite(total)||Math.abs(total)>Number.MAX_SAFE_INTEGER)throw Error('جمع ارزش‌ها یا ریسک سبد از محدوده دقت امن محاسبات مالی خارج است.');
 }
 return positions;
}

const portfolioImportFile=$('portfolioImportFile');
portfolioImportFile?.addEventListener('change',async()=>{
 const file=portfolioImportFile.files?.[0];
 if(!file)return;
 const status=$('portfolioImportStatus');
 if(file.size>100000){status.textContent='حجم فایل باید کمتر از ۱۰۰ کیلوبایت باشد.';portfolioImportFile.value='';return;}
 try{
  let cleaned=(await file.text()).replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n').replace(/[\u200B\u200C\u200D\u200E\u200F]/g,'').trim();
  if(!cleaned)throw Error('فایل خالی است.');
  const positions=parsePortfolio(cleaned);
  $('portfolioData').value=cleaned;
  $('portfolioData').dispatchEvent(new Event('input',{bubbles:true}));
  reportPortfolio();
  status.textContent='ورود موفق: '+positions.length+' نماد از فایل خوانده شد. هر ۶ ستون هر نماد اعتبارسنجی شد؛ برای نگهداری دائمی «ذخیره سبد روی گوشی» را بزنید.';
 }catch(e){status.textContent='فایل وارد نشد و اطلاعات قبلی تغییر نکرد: '+e.message;}
});

function portfolioRewardRisk(upside,risk){return risk>0&&Number.isFinite(upside/risk)?upside/risk:null;}
function reportPortfolio(){
 const summary=$('portfolioSummary'),details=$('portfolioDetails');
 try{
  const positions=parsePortfolio($('portfolioData').value);
  const baseText=$('portfolioCapital').value.trim();
  const capital=baseText===''?null:portfolioNumber(baseText,'سرمایه');
  const riskCap=portfolioNumber($('portfolioRiskCap').value,'سقف ریسک');
  const stress=portfolioNumber($('portfolioStress').value,'افت فرضی');
  const concentrationCap=portfolioNumber($('portfolioConcentration').value,'سقف تمرکز');
  if(concentrationCap<1||concentrationCap>100)throw Error('سقف تمرکز باید بین ۱ تا ۱۰۰ درصد باشد.');
  if(stress<0||stress>100)throw Error('افت فرضی باید بین صفر و ۱۰۰ درصد باشد.');
  if((capital!==null&&capital<=0)||riskCap<=0||riskCap>100)throw Error('سرمایه مبنا باید مثبت و درصد سقف زیان بین صفر و ۱۰۰ باشد.');
  const sum=k=>positions.reduce((a,x)=>a+x[k],0),value=sum('value'),cost=sum('cost'),pnl=sum('pnl'),atRisk=sum('atRisk'),upside=sum('upside');
  if(![value,cost,pnl,atRisk,upside].every(Number.isFinite))throw Error('اعداد بیش از حد بزرگ هستند.');
  const grossGains=positions.reduce((total,x)=>total+Math.max(0,x.pnl),0);
  const grossLosses=positions.reduce((total,x)=>total+Math.max(0,-x.pnl),0);
  const topGainer=positions.filter(x=>x.pnl>0).sort((a,b)=>b.pnl-a.pnl)[0]??null;
  const topLoser=positions.filter(x=>x.pnl<0).sort((a,b)=>a.pnl-b.pnl)[0]??null;
  const largestRisk=positions.reduce((a,b)=>a.atRisk>=b.atRisk?a:b);
  const rewardRisk=portfolioRewardRisk(upside,atRisk);
  const lowRewardRisk=positions.filter(x=>{const ratio=portfolioRewardRisk(x.upside,x.atRisk);return ratio!==null&&ratio<1;});
  const strongest=positions.reduce((a,b)=>a.value>b.value?a:b);
  const concentrated=strongest.value/value*100;
  const overConcentrated=positions.map(x=>({...x,weight:100*x.value/value})).filter(x=>x.weight>concentrationCap);
  const riskPercent=capital===null?null:atRisk/capital*100;
  const outside=capital!==null&&value>capital;
  const stressLoss=value*stress/100;
  const stressValue=value-stressLoss;
  const stressOnCapital=capital===null?'':`، معادل ${fmt(stressLoss/capital*100)}٪ سرمایه مبنا`;
  const exceeds=riskPercent!==null&&riskPercent>riskCap;
  summary.textContent=`تعداد نماد: ${fmt(positions.length)} | ارزش روز سبد: ${fmt(value)} ریال | بهای خرید: ${fmt(cost)} ریال | سود/زیان تحقق‌نیافته: ${fmt(pnl)} ریال (${fmt(cost?100*pnl/cost:0)}٪) | زیان نظری از قیمت جاری تا حد ضرر: ${fmt(atRisk)} ریال${riskPercent===null?'':` (${fmt(riskPercent)}٪ سرمایه مبنا)`} | سود نظری تا اهداف: ${fmt(upside)} ریال | بیشترین تمرکز: ${strongest.symbol}، ${fmt(concentrated)}٪ ارزش سبد.${exceeds?' هشدار: زیان نظری سبد بیشتر از سقف تعیین‌شده است.':''}${outside?' هشدار: ارزش روز سهام از سرمایه مبنای ثبت‌شده بیشتر است؛ این الزاماً خطا نیست و ممکن است به دلیل سود یا تأمین مالی باشد.':''} این اعداد بدون کارمزد و لغزش هستند.`;
  summary.textContent+=overConcentrated.length?` | هشدار تمرکز: ${fmt(overConcentrated.length)} نماد بیش از سقف ${fmt(concentrationCap)}٪ هستند: ${overConcentrated.map(x=>x.symbol+' ('+fmt(x.weight)+'٪)').join('، ')}. این شاخص فقط تمرکز را نشان می‌دهد و توصیه خرید یا فروش نیست.`:` | تمرکز سبد: هیچ نمادی بالاتر از سقف ${fmt(concentrationCap)}٪ نیست.`;
  summary.textContent+=` | سهم‌های سودده: ${fmt(grossGains)} ریال سود ناخالصِ تحقق‌نیافته${topGainer?`؛ بیشترین سود: ${topGainer.symbol} (${fmt(topGainer.pnl)} ریال)`:'؛ هیچ سهم سوددهی ثبت نشده'} | سهم‌های زیان‌ده: ${fmt(grossLosses)} ریال زیان ناخالصِ تحقق‌نیافته${topLoser?`؛ بیشترین زیان: ${topLoser.symbol} (${fmt(-topLoser.pnl)} ریال)`:'؛ هیچ سهم زیان‌دهی ثبت نشده'}. سهم هر نماد از سودها یا زیان‌ها جداگانه محاسبه می‌شود، نه از سود خالص سبد.`;
  summary.textContent+=` | بیشترین سهم از ریسک حد ضرر: ${largestRisk.symbol} با ${fmt(largestRisk.atRisk)} ریال${atRisk>0?` (${fmt(largestRisk.atRisk/atRisk*100)}٪ ریسک نظری کل سبد)`:' (ریسک نظری صفر)'}. این شاخص با سهم از ارزش سبد متفاوت است.`;
  summary.textContent+=` | نسبت سود نظری تا هدف به زیان نظری تا حد ضرر: ${rewardRisk===null?'نامشخص':fmt(rewardRisk)+' به ۱'}. ${lowRewardRisk.length?fmt(lowRewardRisk.length)+' نماد نسبت کمتر از ۱ دارند: '+lowRewardRisk.map(x=>x.symbol).join('، ')+'.':'هیچ نمادی نسبت کمتر از ۱ ندارد.'} این نسبت صرفاً فاصله قیمت‌ها را مقایسه می‌کند و احتمال رسیدن به هدف یا حد ضرر را لحاظ نمی‌کند.`;
  summary.textContent+=` | آزمون افت فرضی ${fmt(stress)}٪ همه نمادها: کاهش ارزش ${fmt(stressLoss)} ریال${stressOnCapital}؛ ارزش سبد پس از افت ${fmt(stressValue)} ریال. این صرفاً یک سناریوی ریاضی است، نه پیش‌بینی بازار.`;
  const stopBreaches=positions.filter(x=>x.stopBreached),targetReached=positions.filter(x=>x.targetReached);
  summary.textContent+=` | وضعیت حدود: ${stopBreaches.length?`عبور از حد ضرر در ${fmt(stopBreaches.length)} نماد: ${stopBreaches.map(x=>x.symbol).join('، ')}`:'هیچ نمادی پایین‌تر از حد ضرر نیست'}؛ ${targetReached.length?`رسیدن به حد سود در ${fmt(targetReached.length)} نماد: ${targetReached.map(x=>x.symbol).join('، ')}`:'هیچ نمادی به حد سود نرسیده است'}.`;
  const table=document.createElement('table');table.style.cssText='width:100%;min-width:700px;border-collapse:collapse;font-size:13px;text-align:right';
  const tr=document.createElement('tr');['نماد','تعداد','ارزش روز (ریال)','سود/زیان (ریال)','زیان تا حد ضرر','سهم از سبد','سهم از ریسک حد ضرر','سهم از سودها / زیان‌ها','نسبت سود به ریسک','وضعیت حدود'].forEach(name=>{const th=document.createElement('th');th.textContent=name;th.style.cssText='padding:9px;border-bottom:1px solid #49627a';tr.appendChild(th);});table.appendChild(tr);
  const sortMode=$('portfolioSort').value;
  const sortFields={risk:'atRisk',value:'value',loss:'pnl',gain:'pnl'};
  const displayPositions=positions.slice();
  if(Object.prototype.hasOwnProperty.call(sortFields,sortMode)){
   const field=sortFields[sortMode],direction=sortMode==='loss'?1:-1;
   displayPositions.sort((a,b)=>direction*(a[field]-b[field]));
  }
  displayPositions.forEach(x=>{const row=document.createElement('tr');[x.symbol,fmt(x.qty),fmt(x.value),fmt(x.pnl),fmt(x.atRisk),fmt(100*x.value/value)+'٪'+(100*x.value/value>concentrationCap?' — بیش از سقف':''),atRisk>0?fmt(100*x.atRisk/atRisk)+'٪':'۰٪',x.pnl>0?(grossGains>0?fmt(100*x.pnl/grossGains)+'٪ از سودها':'—'):x.pnl<0?(grossLosses>0?fmt(100*(-x.pnl)/grossLosses)+'٪ از زیان‌ها':'—') :'بدون سود و زیان',portfolioRewardRisk(x.upside,x.atRisk)===null?'نامشخص':fmt(portfolioRewardRisk(x.upside,x.atRisk))+' به ۱',x.stopBreached?'عبور از حد ضرر':x.targetReached?'رسیدن به حد سود':'داخل محدوده'].forEach(t=>{const td=document.createElement('td');td.textContent=t;td.style.cssText='padding:9px;border-bottom:1px solid #2c4861';row.appendChild(td);});table.appendChild(row);});
  details.replaceChildren(table);latestPortfolioReport={positions,capital,riskCap,value,cost,pnl,atRisk,upside,concentrationCap};portfolioReportSnapshot=JSON.stringify(portfolioSnapshot());
 }catch(e){summary.textContent=e.message;details.replaceChildren();latestPortfolioReport=null;portfolioReportSnapshot=null;}
}
const portfolioDemo='فولاد,1000,5000,5400,4700,6500\nخودرو,2000,2800,2600,2350,3200';
let portfolioEditingSymbol=null;
let portfolioPendingDelete=null;
let portfolioLastDeletion=null;
function portfolioUndoAvailability(){$('pfUndo').disabled=!portfolioLastDeletion;}
function resetPortfolioDelete(){portfolioPendingDelete=null;const b=$('pfDelete');b.textContent='حذف سهم انتخابی از سبد';}
function portfolioRowsForEditing(){
 const raw=$('portfolioData').value.trim();
 if(!raw)return [];
 return parsePortfolio(raw);
}
function refreshPortfolioChoices(preferred=''){
 const menu=$('pfExisting');
 const current=preferred||menu.value;
 menu.replaceChildren();
 const first=document.createElement('option');first.value='';first.textContent='یک نماد انتخاب کنید';menu.appendChild(first);
 try{for(const p of portfolioRowsForEditing()){const opt=document.createElement('option');opt.value=p.symbol;opt.textContent=p.symbol;menu.appendChild(opt);}}catch(e){$('pfStatus').textContent='اطلاعات سبد نامعتبر است؛ ابتدا سطرها را اصلاح کنید: '+e.message;}
 if([...menu.options].some(x=>x.value===current))menu.value=current;
 else portfolioEditingSymbol=null;
}
$('pfEdit').addEventListener('click',()=>{
 resetPortfolioDelete();
 try{
  const symbol=$('pfExisting').value;
  if(!symbol)throw Error('ابتدا نماد را از فهرست انتخاب کنید.');
  const p=portfolioRowsForEditing().find(x=>x.symbol===symbol);
  if(!p)throw Error('نماد انتخاب‌شده دیگر در سبد نیست.');
  portfolioEditingSymbol=p.symbol;
  for(const [id,value] of [['pfSymbol',p.symbol],['pfQty',p.qty],['pfBuy',p.buy],['pfCurrent',p.current],['pfStop',p.stop],['pfTarget',p.target]])$(id).value=value;
  $('pfStatus').textContent='اطلاعات '+symbol+' در فرم قرار گرفت. پس از اصلاح، «افزودن / به‌روزرسانی سهم» را بزنید.';
 }catch(e){$('pfStatus').textContent='ویرایش ممکن نشد: '+e.message;}
});
$('pfDelete').addEventListener('click',()=>{
 try{
  const symbol=$('pfExisting').value;
  if(!symbol)throw Error('ابتدا نماد را انتخاب کنید.');
  const rows=portfolioRowsForEditing();
  if(!rows.some(x=>x.symbol===symbol))throw Error('نماد در سبد پیدا نشد.');
  if(portfolioPendingDelete!==symbol){portfolioPendingDelete=symbol;$('pfDelete').textContent='تأیید حذف '+symbol;$('pfStatus').textContent='برای حذف '+symbol+' یک بار دیگر همین دکمه را بزنید. هنوز چیزی حذف نشده است.';return;}
  const remaining=rows.filter(x=>x.symbol!==symbol);
  const beforeDelete=$('portfolioData').value;
  resetPortfolioDelete();
  if(portfolioEditingSymbol===symbol)portfolioEditingSymbol=null;
  $('portfolioData').value=remaining.map(x=>[x.symbol,x.qty,x.buy,x.current,x.stop,x.target].join(',')).join('\n');
  portfolioLastDeletion={before:beforeDelete,after:$('portfolioData').value,symbol};
  refreshPortfolioSaveState();
  portfolioUndoAvailability();
  refreshPortfolioChoices();
  if(remaining.length){reportPortfolio();}else{$('portfolioSummary').textContent='سبد خالی شد. برای محاسبه گزارش، سهم جدید اضافه کنید.';$('portfolioDetails').replaceChildren();latestPortfolioReport=null;}
  $('pfStatus').textContent='نماد '+symbol+' از سبد فعلی حذف شد. نسخه ذخیره‌شده روی گوشی تغییر نکرد.';
 }catch(e){$('pfStatus').textContent='حذف انجام نشد: '+e.message;}
});
$('pfUndo').addEventListener('click',()=>{
 try{
  const item=portfolioLastDeletion;
  if(!item)throw Error('حذف قابل‌بازگشتی وجود ندارد.');
  if($('portfolioData').value!==item.after)throw Error('اطلاعات سبد پس از حذف تغییر کرده است؛ برای جلوگیری از بازنویسی تغییرات، بازیابی متوقف شد.');
  $('portfolioData').value=item.before;
  refreshPortfolioSaveState();
  portfolioLastDeletion=null;portfolioUndoAvailability();resetPortfolioDelete();portfolioEditingSymbol=null;
  refreshPortfolioChoices(item.symbol);
  reportPortfolio();
  $('pfStatus').textContent='نماد '+item.symbol+' به سبد فعلی برگشت. نسخه ذخیره‌شده روی گوشی تغییر نکرد.';
 }catch(e){$('pfStatus').textContent='برگرداندن حذف انجام نشد: '+e.message;}
});
$('portfolioData').addEventListener('input',()=>{portfolioEditingSymbol=null;resetPortfolioDelete();portfolioLastDeletion=null;portfolioUndoAvailability();refreshPortfolioChoices();refreshPortfolioSaveState();invalidatePortfolioReport();});
$('pfExisting').addEventListener('change',()=>{portfolioEditingSymbol=null;resetPortfolioDelete();});
refreshPortfolioChoices();
$('pfAdd').addEventListener('click',()=>{
 resetPortfolioDelete();
 const status=$('pfStatus');
 try{
  const symbol=$('pfSymbol').value.trim();
  if(!symbol||symbol.length>35||/[,،;\t\r\n]/.test(symbol))throw Error('نام نماد معتبر و بدون کاما وارد کنید.');
  const ids=['pfQty','pfBuy','pfCurrent','pfStop','pfTarget'];
  const numbers=ids.map(id=>portfolioNumber($(id).value,'فرم افزودن سهم'));
  const [qty,buy,current,stop,target]=numbers;
  if(!Number.isSafeInteger(qty)||qty<=0||[buy,current,stop,target].some(x=>x<=0)||stop>=buy||target<=buy)throw Error('تعداد باید عدد صحیح مثبت باشد؛ حد ضرر کمتر از میانگین خرید و حد سود بیشتر از میانگین خرید باشد.');
  const input=$('portfolioData');const raw=input.value.trim();
  const lines=raw?raw.split(/\r?\n/).filter(Boolean):[];
  const symbols=lines.map(line=>line.split(/[,،;\t]/)[0].trim());
  const editingIndex=portfolioEditingSymbol?symbols.indexOf(portfolioEditingSymbol):-1;
  if(portfolioEditingSymbol&&editingIndex<0)throw Error('سهم انتخاب‌شده برای ویرایش دیگر در سبد موجود نیست. دوباره انتخاب کنید.');
  const duplicateIndex=symbols.indexOf(symbol);
  if(editingIndex>=0&&duplicateIndex>=0&&duplicateIndex!==editingIndex)throw Error('نماد جدید از قبل در سبد وجود دارد؛ نام دیگری انتخاب کنید.');
  const index=editingIndex>=0?editingIndex:duplicateIndex;
  const newLine=[symbol,...numbers].join(',');
  const nextLines=lines.slice();
  if(index>=0)nextLines[index]=newLine;
  else{if(nextLines.length>=100)throw Error('حداکثر ۱۰۰ نماد قابل ثبت است.');nextLines.push(newLine);}
  parsePortfolio(nextLines.join('\n'));
  input.value=nextLines.join('\n');
  refreshPortfolioSaveState();
  portfolioLastDeletion=null;portfolioUndoAvailability();
  portfolioEditingSymbol=null;
  status.textContent=(index>=0?'اطلاعات نماد به‌روزرسانی شد.':'نماد به سبد اضافه شد.')+' گزارش جدید در پایین محاسبه شد. قیمت‌ها دستی هستند، نه زنده.';
  reportPortfolio();
  refreshPortfolioChoices(symbol);
 }catch(e){status.textContent='خطا: '+e.message;}
});
const PORTFOLIO_STORAGE_KEY='sahamban-portfolio-local-v1';
// Storage v1 and backup v1 used toman; convert on read without touching saved originals.
function convertLegacyPortfolio(record){
 if(record.version!==1)return record;
 const data=record.data.split(/\r?\n/).map(line=>{
  const fields=line.split(/[,،;\t]/);
  if(fields.length!==6)throw Error('ساختار سبد قدیمی معتبر نیست.');
  return [fields[0],fields[1],...fields.slice(2).map((v,i)=>String(portfolioNumber(v,'فایل قدیمی')*10))].join(',');
 }).join('\n');
 const capital=record.capital?String(portfolioNumber(record.capital,'سرمایه قدیمی')*10):'';
 return {...record,version:2,data,capital};
}

function portfolioSnapshot(){
 return {data:$('portfolioData').value.trim(),capital:$('portfolioCapital').value.trim(),riskCap:$('portfolioRiskCap').value.trim(),stress:$('portfolioStress').value.trim(),concentration:$('portfolioConcentration').value.trim()};
}
function refreshPortfolioSaveState(){
 const status=$('portfolioSaveState');
 try{
  const raw=localStorage.getItem(PORTFOLIO_STORAGE_KEY);
  if(!raw){status.textContent='این سبد روی گوشی ذخیره نشده است. برای نگه‌داشتن اطلاعات، «ذخیره سبد روی گوشی» را بزنید.';return;}
  const record=validatePortfolioBackup(JSON.parse(raw)),now=portfolioSnapshot();
  const matched=['data','capital','riskCap','stress'].every(field=>record[field]===now[field])&&record.concentration===now.concentration;
  status.textContent=matched?'تغییرات فعلی سبد روی همین مرورگر ذخیره شده‌اند.':'تغییرات سبد هنوز ذخیره نشده‌اند. برای حفظ تغییرات، «ذخیره سبد روی گوشی» را بزنید.';
 }catch(e){status.textContent='وضعیت ذخیره‌سازی مشخص نیست؛ داده‌های مرورگر قابل خواندن نیستند.';}
}
function portfolioStoreNotice(message){$('portfolioStoreStatus').textContent=message;}
function portfolioSavedState(){
 const raw=localStorage.getItem(PORTFOLIO_STORAGE_KEY);
 if(!raw)throw Error('هیچ نسخه ذخیره‌شده‌ای در این مرورگر وجود ندارد.');
 return validatePortfolioBackup(JSON.parse(raw));
}
$('portfolioSave').addEventListener('click',()=>{
 try{
  const data=$('portfolioData').value.trim();
  parsePortfolio(data);
  const capital=$('portfolioCapital').value.trim(),riskCap=$('portfolioRiskCap').value.trim(),stress=$('portfolioStress').value.trim(),concentration=$('portfolioConcentration').value.trim();
  if(capital&&(portfolioNumber(capital,'سرمایه')<=0))throw Error('سرمایه مبنا باید مثبت باشد.');
  if(portfolioNumber(riskCap,'سقف ریسک')<=0||portfolioNumber(riskCap,'سقف ریسک')>100)throw Error('سقف ریسک باید بین صفر و ۱۰۰ باشد.');
  if(portfolioNumber(stress,'افت فرضی')<0||portfolioNumber(stress,'افت فرضی')>100)throw Error('افت فرضی باید بین صفر و ۱۰۰ باشد.');
  if(portfolioNumber(concentration,'تمرکز')<1||portfolioNumber(concentration,'تمرکز')>100)throw Error('سقف تمرکز باید بین ۱ تا ۱۰۰ درصد باشد.');
  localStorage.setItem(PORTFOLIO_STORAGE_KEY,JSON.stringify({version:2,data,capital,riskCap,stress,concentration,savedAt:new Date().toISOString()}));
  refreshPortfolioSaveState();
  portfolioStoreNotice('سبد روی همین مرورگر ذخیره شد. با «بازیابی سبد ذخیره‌شده» می‌توانی آن را برگردانی.');
 }catch(e){portfolioStoreNotice('ذخیره انجام نشد: '+e.message);}
});
$('portfolioLoad').addEventListener('click',()=>{
 resetPortfolioDelete();
 try{
  const record=portfolioSavedState();
  portfolioEditingSymbol=null;
  portfolioLastDeletion=null;portfolioUndoAvailability();
  $('portfolioData').value=record.data;
  $('portfolioCapital').value=record.capital;
  $('portfolioRiskCap').value=record.riskCap;
  $('portfolioStress').value=record.stress;
  $('portfolioConcentration').value=record.concentration??'30';
  reportPortfolio();
  refreshPortfolioChoices();
  refreshPortfolioSaveState();
  portfolioStoreNotice('سبد ذخیره‌شده بازیابی شد. اطلاعات فقط متعلق به همین مرورگر است.');
 }catch(e){portfolioStoreNotice('بازیابی انجام نشد: '+e.message);}
});
$('portfolioForget').addEventListener('click',()=>{
 try{
  localStorage.removeItem(PORTFOLIO_STORAGE_KEY);
  refreshPortfolioSaveState();
  portfolioStoreNotice('نسخه ذخیره‌شده حذف شد؛ اطلاعات فعلی روی صفحه پاک نشده‌اند.');
 }catch(e){portfolioStoreNotice('حذف نسخه ذخیره‌شده ممکن نشد: '+e.message);}
});
for(const id of ['portfolioCapital','portfolioRiskCap','portfolioStress','portfolioConcentration'])$(id).addEventListener('input',()=>{refreshPortfolioSaveState();invalidatePortfolioReport();});
refreshPortfolioSaveState();
let pendingPortfolioBackup=null;
function validatePortfolioBackup(record){
 if(!record||(record.version!==1&&record.version!==2)||typeof record.data!=='string'||record.data.length>25000)throw Error('ساختار فایل پشتیبان معتبر نیست.');
 record=convertLegacyPortfolio(record);
 const parsedPositions=parsePortfolio(record.data);
 if(record.symbolCount!==undefined&&record.symbolCount!==parsedPositions.length)throw Error('تعداد نمادهای فایل پشتیبان با محتوای آن یکسان نیست.');
 for(const key of ['capital','riskCap','stress'])if(typeof record[key]!=='string'||record[key].length>60)throw Error('فیلدهای فایل کامل نیستند.');
 const concentration=record.concentration??'30';
 if(typeof concentration!=='string'||concentration.length>60)throw Error('سقف تمرکز فایل معتبر نیست.');
 if(record.capital&&portfolioNumber(record.capital,'سرمایه')<=0)throw Error('سرمایه مبنا نامعتبر است.');
 const risk=portfolioNumber(record.riskCap,'سقف ریسک'),stress=portfolioNumber(record.stress,'افت فرضی'),cap=portfolioNumber(concentration,'تمرکز');
 if(risk<=0||risk>100||stress<0||stress>100||cap<1||cap>100)throw Error('تنظیمات ریسک یا تمرکز فایل معتبر نیستند.');
 return {version:2,data:record.data,capital:record.capital,riskCap:record.riskCap,stress:record.stress,concentration,symbolCount:parsedPositions.length};
}
$('portfolioBackup').addEventListener('click',()=>{
 try{
  const snapshot=portfolioSnapshot();
  const valid=validatePortfolioBackup({version:2,...snapshot});
  const blob=new Blob([JSON.stringify({format:'sahamban-portfolio',version:2,...valid,exportedAt:new Date().toISOString()},null,2)],{type:'application/json;charset=utf-8'});
  const url=URL.createObjectURL(blob),link=document.createElement('a');
  link.href=url;link.download='sahamban-portfolio-backup.json';
  document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
  $('portfolioBackupStatus').textContent='فایل پشتیبان شامل '+valid.symbolCount+' نماد آماده دانلود شد. تعداد نمادها در خود فایل نیز ثبت و هنگام بازیابی کنترل می‌شود.';
 }catch(e){$('portfolioBackupStatus').textContent='پشتیبان‌گیری انجام نشد: '+e.message;}
});
$('portfolioBackupFile').addEventListener('change',async()=>{
 pendingPortfolioBackup=null;$('portfolioBackupApply').disabled=true;
 const file=$('portfolioBackupFile').files?.[0];
 if(!file)return;
 if(file.size>30000){$('portfolioBackupStatus').textContent='حجم فایل نباید بیشتر از ۳۰ کیلوبایت باشد.';return;}
 try{
  const record=JSON.parse(await file.text());
  if($('portfolioBackupFile').files?.[0]!==file)return;
  if(record.format!=='sahamban-portfolio')throw Error('این فایل متعلق به نسخه پشتیبان سبد سهام‌بان نیست.');
  pendingPortfolioBackup=validatePortfolioBackup(record);
  $('portfolioBackupApply').disabled=false;
  $('portfolioBackupStatus').textContent='فایل معتبر است؛ '+parsePortfolio(pendingPortfolioBackup.data).length+' نماد پیدا شد. فقط با «تأیید بازیابی فایل» اطلاعات فعلی صفحه جایگزین می‌شوند. نسخه ذخیره‌شده مرورگر تغییر نمی‌کند.';
 }catch(e){if($('portfolioBackupFile').files?.[0]===file)$('portfolioBackupStatus').textContent='فایل پذیرفته نشد: '+e.message;}
});
$('portfolioBackupApply').addEventListener('click',()=>{
 if(!pendingPortfolioBackup){$('portfolioBackupStatus').textContent='ابتدا یک فایل معتبر انتخاب کنید.';return;}
 const record=pendingPortfolioBackup;
 pendingPortfolioBackup=null;$('portfolioBackupApply').disabled=true;$('portfolioBackupFile').value='';
 resetPortfolioDelete();portfolioEditingSymbol=null;portfolioLastDeletion=null;portfolioUndoAvailability();
 for(const [id,key] of [['portfolioData','data'],['portfolioCapital','capital'],['portfolioRiskCap','riskCap'],['portfolioStress','stress'],['portfolioConcentration','concentration']])$(id).value=record[key];
 refreshPortfolioChoices();reportPortfolio();refreshPortfolioSaveState();
 $('portfolioBackupStatus').textContent='اطلاعات فایل روی صفحه بازیابی شد. برای نگه‌داشتن آنها در مرورگر، دکمه «ذخیره سبد روی گوشی» را بزنید.';
});
$('portfolioSort').addEventListener('change',reportPortfolio);
$('portfolioAnalyze').addEventListener('click',()=>{reportPortfolio();$('portfolioSummary').scrollIntoView({behavior:'smooth',block:'center'});});
$('portfolioClear').addEventListener('click',()=>{resetPortfolioDelete();portfolioEditingSymbol=null;portfolioLastDeletion=null;portfolioUndoAvailability();$('portfolioData').value='';refreshPortfolioSaveState();refreshPortfolioChoices();$('portfolioSummary').textContent='اطلاعات سبد از این صفحه پاک شد.';$('portfolioDetails').replaceChildren();latestPortfolioReport=null;});
function portfolioCsvCell(value){
 const text=String(value);
 const safe=typeof value==='number'&&Number.isFinite(value)?text:/^[\s\u200e\u200f\ufeff]*[=+@\-]/u.test(text)?"'"+text:text;
 return '"'+safe.replace(/"/g,'""')+'"';
}
$('portfolioExport').addEventListener('click',()=>{
 if(!latestPortfolioReport||portfolioReportSnapshot!==JSON.stringify(portfolioSnapshot())){invalidatePortfolioReport();$('portfolioSummary').textContent='گزارش فعلی موجود نیست یا اطلاعات تغییر کرده است؛ ابتدا «محاسبه گزارش سبد» را بزنید، سپس فایل CSV بگیرید.';return;}
 const header=['symbol','quantity','buy_price_rial','current_price_rial','stop_rial','target_rial','value_rial','unrealized_pnl_rial','risk_to_stop_rial','potential_gain_rial','portfolio_weight_percent','risk_contribution_percent','reward_risk_ratio'];
 const report=latestPortfolioReport;
 const rows=report.positions.map(x=>{
  const ratio=portfolioRewardRisk(x.upside,x.atRisk);
  return [x.symbol,x.qty,x.buy,x.current,x.stop,x.target,x.value,x.pnl,x.atRisk,x.upside,100*x.value/report.value,report.atRisk>0?100*x.atRisk/report.atRisk:0,ratio===null?'':ratio].map(portfolioCsvCell).join(',');
 });
 const blob=new Blob(['\uFEFF'+[header.join(','),...rows].join('\r\n')],{type:'text/csv;charset=utf-8'});
 const url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download='sahamban_portfolio_report.csv';document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
});


// ارتباط آزمایشی با داده بازار؛ عدم موفقیت هرگز به معنای قیمت روز نیست.
const TSE_BASE='https://cdn.tsetmc.com/api';
function marketDateCheck(raw){
 const value=String(raw??'').trim();
 if(!/^\d{8}$/.test(value))return {ok:false,text:'تاریخ بازار نامشخص است'};
 const year=Number(value.slice(0,4)),month=Number(value.slice(4,6)),day=Number(value.slice(6,8));
 const date=new Date(Date.UTC(year,month-1,day));
 if(date.getUTCFullYear()!==year||date.getUTCMonth()!==month-1||date.getUTCDate()!==day)return {ok:false,text:'تاریخ بازار نامعتبر است'};
 const parts=new Intl.DateTimeFormat('en-US',{timeZone:'Asia/Tehran',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());
 const local=Object.fromEntries(parts.filter(x=>x.type!=='literal').map(x=>[x.type,x.value]));
 const todayUTC=Date.UTC(Number(local.year),Number(local.month)-1,Number(local.day));
 const age=Math.round((todayUTC-date.getTime())/86400000);
 if(age<0)return {ok:false,text:'تاریخ بازار در آینده است'};
 if(age>7)return {ok:false,text:'داده قدیمی است ('+fmt(age)+' روز پیش)'};
 return {ok:true,text:'تاریخ بازار: '+value+' میلادی؛ فاصله تقویمی: '+fmt(age)+' روز'};
}
function tseStatus(msg){$('marketStatus').textContent=msg;}
async function tseFetch(path){
 const ctrl=new AbortController();const timeout=setTimeout(()=>ctrl.abort(),12000);
 try{
  const res=await fetch(TSE_BASE+path,{signal:ctrl.signal,cache:'no-store',headers:{'Accept':'application/json'}});
  if(!res.ok)throw Error('پاسخ HTTP '+res.status);
  const type=res.headers.get('content-type')||'';
  if(!type.includes('json'))throw Error('پاسخ غیر JSON یا صفحه مسدودسازی');
  return await res.json();
 }finally{clearTimeout(timeout);}
}
$('marketSearch').addEventListener('click',async()=>{
 const name=$('marketSymbol').value.trim();const select=$('marketMatches');
 select.replaceChildren();$('marketCode').value='';
 if(!name||name.length>50){tseStatus('نام نماد معتبر، حداکثر ۵۰ نویسه، وارد کنید.');return;}
 tseStatus('در حال درخواست جست‌وجوی نماد؛ نتیجه هنوز تأیید نشده است...');
 try{
  const data=await tseFetch('/Instrument/GetInstrumentSearch/'+encodeURIComponent(name));
  const records=data.instrumentSearch;
  if(!Array.isArray(records)||!records.length)throw Error('هیچ نمادی بازگردانده نشد؛ ممکن است منبع محدود باشد.');
  const quality=globalThis.SahambanMarketDataQualityV1;
  if(!quality||typeof quality.normalizeSymbol!=='function')throw Error('اعتبارسنج هویت نماد بارگذاری نشده است.');
  const unique=[...new Map(records.filter(x=>/^\d{8,25}$/.test(String(x?.insCode??''))).map(x=>[String(x.insCode),x])).values()].slice(0,70);
  const exact=unique.filter(x=>quality.normalizeSymbol(x.lVal18AFC??'')===quality.normalizeSymbol(name));
  const visible=exact.length?exact:unique;
  let count=0;
  for(const x of visible){
    const code=String(x.insCode);
    const option=document.createElement('option');option.value=code;
    option.dataset.symbol=String(x.lVal18AFC||'');
    option.textContent=(x.lVal18AFC||x.lVal30||'نماد')+' — '+(x.lVal30||'')+' — '+code;
    select.appendChild(option);count++;
  }
  if(!count)throw Error('نتایج دارای شناسه معتبر نبودند.');
  if(exact.length===1){
    select.value=String(exact[0].insCode);
    $('marketCode').value=select.value;
    tseStatus('یک هویت دقیق و یکتا برای نماد پیدا شد. شناسه انتخاب شد؛ تاریخچه را جداگانه بارگیری کنید. دریافت در '+new Date().toLocaleString('fa-IR')+' (زمان دستگاه).');
  }else{
    select.selectedIndex=-1;
    $('marketCode').value='';
    tseStatus((exact.length>1?'چند هویت دقیق برای این نام پیدا شد؛ انتخاب دستی لازم است. ':'تطبیق دقیق نام پیدا نشد؛ موارد مشابه فقط برای انتخاب دستی نمایش داده شدند. ')+count+' گزینه نمایش داده شد. هیچ شناسه‌ای خودکار انتخاب نشد.');
  }
 }catch(e){tseStatus('جست‌وجو ناموفق: '+e.message+'. می‌توانید از فایل CSV یا XLSX خروجی TSEDB آفلاین استفاده کنید.');}
});
$('marketSymbol').addEventListener('input',()=>{
 $('marketCode').value='';
 $('marketMatches').replaceChildren();
 tseStatus('نام نماد تغییر کرده است؛ شناسه قبلی باطل شد. برای ادامه، دوباره جست‌وجو و انتخاب کنید.');
 $('quoteStatus').textContent='نام نماد تغییر کرده است؛ قیمت قبلی دیگر به این نماد منتسب نیست.';
});
$('marketMatches').addEventListener('change',()=>{
 const code=$('marketMatches').value;
 $('marketCode').value=code;
 const selected=$('marketMatches').selectedOptions?.[0];
 const symbol=selected?.dataset?.symbol||'';
 const quality=globalThis.SahambanMarketDataQualityV1;
 if(!symbol||!quality||typeof quality.normalizeSymbol!=='function'||!/^[0-9]{8,25}$/.test(code))return;
 try{
  const key='sahamban-instrument-mappings-v1';
  const saved=JSON.parse(localStorage.getItem(key)||'{}');
  if(!saved||typeof saved!=='object'||Array.isArray(saved))throw Error('ساختار نگاشت قبلی معتبر نیست.');
  saved[quality.normalizeSymbol(symbol)]=code;
  const serialized=JSON.stringify(saved);
  localStorage.setItem(key,serialized);
  if(localStorage.getItem(key)!==serialized)throw Error('ذخیره شناسه روی این دستگاه تأیید نشد.');
  tseStatus('شناسه انتخاب‌شده '+symbol+' برای همگام‌سازی‌های بعدی روی همین دستگاه ذخیره شد. انتخاب فقط با تغییر دستی فهرست ثبت می‌شود.');
 }catch(error){tseStatus('شناسه انتخاب شد اما ذخیره نگاشت انجام نشد: '+error.message);}
});
$('marketHistory').addEventListener('click',async()=>{
 historyImportGeneration++;if($('historyImportSummary'))$('historyImportSummary').textContent='';
 const code=$('marketCode').value.trim();if(!/^\d{8,25}$/.test(code)){tseStatus('ابتدا شناسه معتبر نماد را از جست‌وجو انتخاب یا وارد کنید.');return;}
 tseStatus('در حال درخواست داده تاریخی از منبع؛ هنوز داده‌ای دریافت نشده است...');
 try{
  const data=await tseFetch('/ClosingPrice/GetClosingPriceDailyList/'+code+'/0');
  const rows=data.closingPriceDaily;
  const quality=globalThis.SahambanMarketDataQualityV1;
  if(!quality||typeof quality.normalizeDailyHistory!=='function')throw Error('اعتبارسنج تاریخچه بازار بارگذاری نشده است.');
  const normalized=quality.normalizeDailyHistory(rows,{expectedInsCode:code,minRows:15});
  const last=normalized.rows.at(-1);
  const prices=normalized.rows.map(x=>x.close);
  $('historyText').value=['date,close',...normalized.rows.map(x=>x.date+','+x.close)].join('\n');
  $('historyUnit').value='RIAL';
  $('historyBasis').value='UNKNOWN'; // TSETMC pClosing basis is not independently established here.
  $('historySource').value='TSETMC GetClosingPriceDailyList / pClosing (اعلام منبع؛ تأیید مستقل نشده)';
  renderHistoryMetadata();
  analyze(prices,{hasDateColumn:true,dateSorted:normalized.reordered});
  tseStatus('تاریخچه '+normalized.rowCount+' رکورد معتبر و یکتا دریافت شد. آخرین تاریخ معامله ثبت‌شده در پاسخ: '+last.date+' (میلادی YYYYMMDD). آخرین قیمت پایانی: '+fmt(last.close)+' ریال.'+(normalized.reordered?' ترتیب ورودی اصلاح و بر اساس تاریخ مرتب شد.':'')+' زمان دریافت: '+new Date().toLocaleString('fa-IR')+' (دستگاه). این قیمت، قیمت لحظه‌ای نیست.');
 }catch(e){tseStatus('تاریخچه دریافت نشد: '+e.message+'. داده قدیمی به‌عنوان قیمت روز نشان داده نمی‌شود؛ از CSV یا XLSX خروجی TSEDB آفلاین استفاده کنید.');}
});


// نسخه ۵: دریافت دستی قیمت پایانی مرجع و ارزیابی حدهای ریالی؛ بدون پایش پس‌زمینه.
let quoteInFlight=false;
$('marketRetry').addEventListener('click',()=>{if(quoteInFlight){$('quoteStatus').textContent='درخواست قبلی هنوز در حال اجراست.';return;}$('marketQuote').click();});
$('marketQuote').addEventListener('click',async()=>{
 const output=$('quoteStatus');output.textContent='در حال درخواست تازه؛ نتیجه قبلی معتبر نیست.';
 const code=$('marketCode').value.trim();
 const stopText=$('liveStop').value.trim(),targetText=$('liveTarget').value.trim();
 const stop=Number(stopText),target=Number(targetText);
 if(!/^\d{8,25}$/.test(code)){output.textContent='ابتدا نماد و شناسه معتبر آن را انتخاب کنید.';return;}
 if(!stopText||!targetText||!Number.isFinite(stop)||!Number.isFinite(target)||stop<=0||target<=stop){output.textContent='حد پایین و بالا را به ریال وارد کنید؛ حد بالا باید بیشتر باشد.';return;}
 if(quoteInFlight){output.textContent='درخواست قبلی هنوز به پایان نرسیده است.';return;}
 quoteInFlight=true;$('marketQuote').disabled=true;
 try{
  const result=await tseFetch('/ClosingPrice/GetClosingPriceInfo/'+code);
  const info=result.closingPriceInfo;
  if(!info||typeof info!=='object')throw Error('ساختار پاسخ قیمت شناسایی نشد');
  if(info.insCode!==undefined&&String(info.insCode)!==code)throw Error('شناسه ابزار پاسخ قیمت با درخواست تطبیق ندارد');
  const price=Number(info.pClosing??info.pc);
  if(!Number.isFinite(price)||price<=0)throw Error('قیمت پایانی معتبر دریافت نشد');
  const quality=globalThis.SahambanMarketDataQualityV1;
  if(!quality||typeof quality.normalizeDailyHistory!=='function')throw Error('اعتبارسنج تاریخچه بازار بارگذاری نشده است.');
  const quoteDate=quality.normalizeDate(info.dEven??info.date??info.lastDate);
  const dateFreshness=marketDateCheck(quoteDate);
  const freshnessApi=globalThis.SahambanMarketFreshnessV111;
  const sessionFreshness=typeof freshnessApi?.classifyTehranQuoteFreshness==='function'
   ?freshnessApi.classifyTehranQuoteFreshness({marketDate:quoteDate,lastTradeTime:info.lastHEven,now:new Date(),maxAgeMinutes:15})
   :{status:'UNVERIFIED_FRESHNESS_VALIDATOR_MISSING',reason:'shared_freshness_validator_unavailable'};
  const alertFreshnessOk=dateFreshness.ok&&sessionFreshness.status==='FRESH';
  let verification={ok:false,note:'تأیید قیمت با تاریخچه انجام نشد؛ هشدار صوتی غیرفعال است.'};
  try{
   const history=await tseFetch('/ClosingPrice/GetClosingPriceDailyList/'+code+'/0');
   const rows=history.closingPriceDaily;
   const normalized=quality.normalizeDailyHistory(rows,{expectedInsCode:code,minRows:1});
   const last=normalized.rows.at(-1);
   const diff=Math.abs(last.close-price)/last.close*100;
   if(quoteDate!==last.date){
    const q=marketDateCheck(quoteDate),h=marketDateCheck(last.date);
    const qMs=Date.parse(quoteDate.slice(0,4)+'-'+quoteDate.slice(4,6)+'-'+quoteDate.slice(6,8)+'T00:00:00Z');
    const hMs=Date.parse(last.date.slice(0,4)+'-'+last.date.slice(4,6)+'-'+last.date.slice(6,8)+'T00:00:00Z');
    const lag=q.ok&&hMs&&Number.isFinite(qMs)&&Number.isFinite(hMs)?Math.round((qMs-hMs)/86400000):null;
    if(lag===1)verification={ok:false,note:'قیمت تکی مربوط به یک روز بعد از آخرین رکورد تاریخچه است ('+quoteDate+' در برابر '+last.date+'). احتمال تأخیر در انتشار تاریخچه وجود دارد، اما قطعی نیست. دکمه «بررسی دوباره» را بعداً بزنید. هشدار صوتی غیرفعال است.'};
    else if(lag!==null&&lag>1)verification={ok:false,note:'قیمت تکی '+fmt(lag)+' روز جدیدتر از تاریخچه است ('+quoteDate+' در برابر '+last.date+'). نیاز به بررسی مجدد؛ هشدار صوتی غیرفعال است.'};
    else if(lag!==null&&lag<0)verification={ok:false,note:'رکورد تاریخچه از تاریخ قیمت تکی جدیدتر است ('+last.date+' در برابر '+quoteDate+'). قیمت تکی ممکن است قدیمی باشد؛ هشدار صوتی غیرفعال است.'};
    else verification={ok:false,note:'تاریخ دو پاسخ سازگار نیست یا نامعتبر است ('+quoteDate+' در برابر '+last.date+'). هشدار صوتی غیرفعال است.'};
   }
   else if(diff>0.01)verification={ok:false,note:'اختلاف قیمت در یک تاریخ! قیمت تکی '+fmt(price)+' و تاریخچه '+fmt(last.close)+' ریال (اختلاف '+fmt(diff)+'٪)؛ هشدار صوتی غیرفعال است.'};
   else verification={ok:true,note:'قیمت و تاریخ با آخرین رکورد تاریخچه همان نماد تطبیق داده شد.'};
  }catch(err){verification={ok:false,invalid:/^MARKET_HISTORY_/.test(String(err.message||'')),note:'تطبیق با تاریخچه ناموفق: '+(err.name==='AbortError'?'مهلت درخواست تمام شد':err.message)+'؛ هشدار صوتی غیرفعال است.'};}
  const validationState=!dateFreshness.ok||verification.invalid?'نامعتبر':verification.ok&&alertFreshnessOk?'تأییدشده':verification.ok?'تأییدنشده':verification.note.startsWith('اختلاف قیمت در یک تاریخ')?'نامعتبر':'در انتظار تطبیق';
  const label=$('marketSymbol').value.trim()||'نماد انتخابی';
  const state=price<=stop?'عبور از حد پایین':price>=target?'عبور از حد بالا':'بدون عبور از حدود';
  const freshnessText=dateFreshness.text+'؛ تازگی جلسه: '+sessionFreshness.status+
   (Number.isFinite(sessionFreshness.ageMinutes)?' ('+fmt(sessionFreshness.ageMinutes)+' دقیقه از آخرین معامله)':'')+
   '؛ هشدار فقط در جلسه رسمی تهران و با معامله حداکثر ۱۵ دقیقه قبل مجاز است.';
  const message=`وضعیت اعتبار: ${validationState} | ${label}؛ قیمت پایانی گزارش‌شده ${fmt(price)} ریال؛ ${freshnessText}؛ نتیجه مقایسه: ${state}. ${alertFreshnessOk?'قیمت از نظر تاریخ و تازگی جلسه واجد شرط هشدار است.':'هشدار صوتی به دلیل تاریخ/زمان معامله نامعتبر، خارج از جلسه یا قدیمی غیرفعال است.'} ${verification.note} زمان دریافت روی دستگاه: ${new Date().toLocaleString('fa-IR')}. این قیمت لحظه‌ای نیست.`;
  output.textContent=message;
  if(alertFreshnessOk&&verification.ok&&(price<=stop||price>=target)){output.classList.add('alarm');speak(`هشدار سهام بان. ${label}. ${state}. قیمت پایانی ${fmt(price)} ریال.`);try{navigator.vibrate?.([150,90,150]);}catch(e){}}
  else output.classList.remove('alarm');
 }catch(e){output.classList.remove('alarm');output.textContent='دریافت قیمت ناموفق: '+(e.name==='AbortError'?'مهلت اتصال به پایان رسید':e.message)+'. هیچ هشدار معتبری صادر نشد؛ ممکن است دسترسی شبکه یا CORS محدود باشد.';}
 finally{quoteInFlight=false;$('marketQuote').disabled=false;}
});


async function verifyWatchQuote(code,info,price){
 const dateFreshness=marketDateCheck(info?.dEven??info?.date??info?.lastDate);
 if(!dateFreshness.ok)return {state:'نامعتبر',ok:false,note:dateFreshness.text};
 if(info?.insCode!==undefined&&String(info.insCode)!==String(code))return {state:'نامعتبر',ok:false,note:'شناسه ابزار پاسخ قیمت با درخواست تطبیق ندارد'};
 const quality=globalThis.SahambanMarketDataQualityV1;
 if(!quality||typeof quality.normalizeDailyHistory!=='function')return {state:'نامعتبر',ok:false,note:'اعتبارسنج تاریخچه بازار بارگذاری نشده است.'};
 const quoteDate=quality.normalizeDate(info?.dEven??info?.date??info?.lastDate);
 const freshnessApi=globalThis.SahambanMarketFreshnessV111;
 const sessionFreshness=typeof freshnessApi?.classifyTehranQuoteFreshness==='function'
  ?freshnessApi.classifyTehranQuoteFreshness({marketDate:quoteDate,lastTradeTime:info?.lastHEven,now:new Date(),maxAgeMinutes:15})
  :{status:'UNVERIFIED_FRESHNESS_VALIDATOR_MISSING'};
 if(sessionFreshness.status!=='FRESH')return {
  state:'تأییدنشده',ok:false,note:'تازگی معامله تأیید نشد: '+sessionFreshness.status+
   '. هشدار فقط در جلسه رسمی تهران و با معامله حداکثر ۱۵ دقیقه قبل مجاز است.'
 };
 try{
  const data=await tseFetch('/ClosingPrice/GetClosingPriceDailyList/'+code+'/0');
  const rows=data.closingPriceDaily;
  const history=quality.normalizeDailyHistory(rows,{expectedInsCode:code,minRows:1}).rows;
  const last=history.at(-1);
  if(last.date!==quoteDate)return {state:'در انتظار تطبیق',ok:false,note:'تاریخ قیمت تکی '+quoteDate+' و آخرین تاریخچه '+last.date+' متفاوت است'};
  const difference=Math.abs(price-last.close)/last.close*100;
  if(difference>0.01)return {state:'نامعتبر',ok:false,note:'اختلاف قیمت یک روز: تکی '+fmt(price)+'، تاریخچه '+fmt(last.close)+' ریال'};
  return {state:'تأییدشده',ok:true,note:'تاریخ و قیمت با آخرین رکورد تاریخچه تطبیق دارند؛ تازگی جلسه و معامله نیز تأیید شد'};
 }catch(e){const invalid=/^MARKET_HISTORY_/.test(String(e.message||''));return {state:invalid?'نامعتبر':'در انتظار تطبیق',ok:false,note:'تطبیق تاریخچه ممکن نشد: '+(e.name==='AbortError'?'پایان مهلت درخواست':e.message)};}
}
// نسخه شش: بررسی دستی چند نماد؛ هیچ پایش خودکار یا زمان‌بندی در پس‌زمینه ندارد.
const WATCH_KEY='sahamban-watchlist-v6';
let watchlist=[];let watchBusy=false;let watchSyncBusy=false;
function watchHasValidLimits(item){const noStop=item.stop===null||item.stop===undefined||item.stop==='';const noTarget=item.target===null||item.target===undefined||item.target==='';if(noStop&&noTarget)return true;if(noStop||noTarget)return false;return Number.isFinite(item.stop)&&Number.isFinite(item.target)&&item.stop>0&&item.target>item.stop;}
function watchHasConfiguredLimits(item){return watchHasValidLimits(item)&&item.stop!==null&&item.stop!==undefined&&item.stop!==''&&item.target!==null&&item.target!==undefined&&item.target!=='';}
try { const value=JSON.parse(localStorage.getItem(WATCH_KEY)||'[]');if(Array.isArray(value))watchlist=value.filter(x=>x&&typeof x==='object'&&/^[0-9]{8,25}$/.test(String(x.code))&&typeof x.name==='string'&&x.name.trim().length>0&&x.name.length<=35&&watchHasValidLimits(x)).slice(0,20); }catch(e){}
function watchSave(){try{localStorage.setItem(WATCH_KEY,JSON.stringify(watchlist));}catch(e){$('watchStatus').textContent='ذخیره فهرست در مرورگر ممکن نشد.';}}
function watchRender(){const node=$('watchTable');node.replaceChildren();if(!watchlist.length){node.textContent='هنوز نمادی ثبت نشده است.';return;}
 for(const [i,x] of watchlist.entries()){const row=document.createElement('div');row.style='padding:8px 0;border-bottom:1px solid #33516b';const hasLimits=watchHasConfiguredLimits(x);const label=document.createElement('span');label.textContent=hasLimits?`${x.name} | ${x.code} | پایین: ${fmt(x.stop)} ریال | بالا: ${fmt(x.target)} ریال `:`${x.name} | ${x.code} | حدود: تعیین نشده؛ هشدار غیرفعال `;row.appendChild(label);const btn=document.createElement('button');btn.className='secondary';btn.textContent='حذف';btn.setAttribute('aria-label','حذف '+x.name);btn.addEventListener('click',()=>{if(watchBusy||watchSyncBusy)return;watchlist.splice(i,1);watchSave();watchRender();});row.appendChild(btn);const limits=document.createElement('div');limits.className='row';limits.style.marginTop='7px';const stopInput=document.createElement('input');stopInput.type='number';stopInput.min='1';stopInput.placeholder='حد ضرر واقعی (ریال)';stopInput.setAttribute('aria-label','حد ضرر واقعی '+x.name);stopInput.value=hasLimits?String(x.stop):'';const targetInput=document.createElement('input');targetInput.type='number';targetInput.min='1';targetInput.placeholder='حد سود واقعی (ریال)';targetInput.setAttribute('aria-label','حد سود واقعی '+x.name);targetInput.value=hasLimits?String(x.target):'';const saveLimits=document.createElement('button');saveLimits.className='secondary';saveLimits.textContent='ثبت حدود';saveLimits.addEventListener('click',()=>{if(watchBusy||watchSyncBusy)return;const stop=Number(stopInput.value),target=Number(targetInput.value);if(!stopInput.value.trim()||!targetInput.value.trim()||!Number.isFinite(stop)||!Number.isFinite(target)||stop<=0||target<=stop){$('watchStatus').textContent='برای '+x.name+' حد ضرر و حد سود واقعی و معتبر وارد کنید؛ حد سود باید بالاتر از حد ضرر باشد.';return;}watchlist[i]={...watchlist[i],stop,target};watchSave();watchRender();$('watchStatus').textContent='حدود واقعی '+x.name+' ذخیره شد؛ اکنون بررسی هشدار برای این نماد فعال است.';});limits.append(stopInput,targetInput,saveLimits);row.appendChild(limits);const res=document.createElement('div');res.id='watch-result-'+i;res.className='muted';res.textContent='هنوز بررسی نشده است.';row.appendChild(res);node.appendChild(row);}}
$('watchFromSelected').addEventListener('click',()=>{$('watchName').value=$('marketSymbol').value.trim();$('watchCode').value=$('marketCode').value.trim();$('watchStop').value=$('liveStop').value;$('watchTarget').value=$('liveTarget').value;});
$('watchAdd').addEventListener('click',()=>{if(watchBusy)return;const name=$('watchName').value.trim().slice(0,35),code=$('watchCode').value.trim(),stop=Number($('watchStop').value),target=Number($('watchTarget').value);if(!name||!/^[0-9]{8,25}$/.test(code)||!Number.isFinite(stop)||!Number.isFinite(target)||stop<=0||target<=stop){$('watchStatus').textContent='نام، شناسه ۸ تا ۲۵ رقمی و دو حد معتبر به ریال وارد کنید.';return;}if(watchlist.some(x=>x.code===code)){$('watchStatus').textContent='این شناسه قبلاً ثبت شده است؛ برای تغییر، مورد قبلی را حذف کنید.';return;}if(watchlist.length>=20){$('watchStatus').textContent='حداکثر ۲۰ نماد در این نسخه پشتیبانی می‌شود.';return;}watchlist.push({name,code,stop,target});watchSave();watchRender();$('watchStatus').textContent='نماد ثبت شد. برای بررسی قیمت باید دکمه «بررسی همه» را بزنید.';});
// Import the user's existing risk portfolio into the independent multi-symbol alert list.
// Never invent stop/target values: use only the six-column portfolio rows already validated by parsePortfolio.
function normalizeWatchSymbol(value){
 return String(value??'').replace(/[\u200c\u200e\u200f\uFEFF\s]/g,'').replace(/ي/g,'ی').replace(/ك/g,'ک').toUpperCase();
}
function readBrokerHoldingsForWatchSync(){
 try{
  const raw=localStorage.getItem('sahamban-broker-holdings-v1');
  if(raw===null)return null;
  const record=JSON.parse(raw);
  if(!record||![1,2].includes(record.version)||!Array.isArray(record.holdings))throw Error('ساختار دارایی‌های واردشده کارگزاری معتبر نیست.');
  if(record.holdings.length>100)throw Error('تعداد دارایی‌های کارگزاری از سقف پشتیبانی بیشتر است.');
  const seen=new Set();
  const holdings=record.holdings.map((item,index)=>{
   const symbol=String(item?.symbol??'').trim(),key=normalizeWatchSymbol(symbol);
   if(!symbol||symbol.length>35||seen.has(key))throw Error('نماد خالی یا تکراری در ردیف '+(index+1)+' دارایی‌های کارگزاری.');
   if(!Number.isSafeInteger(item.quantity)||item.quantity<=0||![item.buy,item.current].every(v=>Number.isFinite(v)&&v>0))throw Error('تعداد یا قیمت نامعتبر برای '+symbol+' در دارایی‌های کارگزاری.');
   seen.add(key);return {symbol,key};
  });
  return holdings;
 }catch(error){throw Error('پیش‌بررسی دارایی‌های کارگزاری ناموفق است: '+error.message);}
}
function portfolioSyncFingerprint(data){
 try{
  return parsePortfolio(data).map(position=>JSON.stringify([normalizeWatchSymbol(position.symbol),position.qty,position.buy,position.current,position.stop,position.target])).sort().join('\n');
 }catch(e){return null;}
}
function chooseWatchSyncSource(currentData,savedData,brokerHoldingsOrReader,demoData){
 const demoFingerprint=portfolioSyncFingerprint(demoData);
 const isRealPortfolio=data=>typeof data==='string'&&data.trim().length>0&&portfolioSyncFingerprint(data)!==demoFingerprint;
 if(isRealPortfolio(currentData))return {type:'portfolio-current',data:currentData.trim()};
 if(isRealPortfolio(savedData))return {type:'portfolio-saved',data:savedData.trim()};
 // Broker storage is only a fallback. Do not let corrupt unused broker data block a valid risk portfolio.
 const brokerHoldings=typeof brokerHoldingsOrReader==='function'?brokerHoldingsOrReader():brokerHoldingsOrReader;
 if(Array.isArray(brokerHoldings)&&brokerHoldings.length)return {type:'broker',holdings:brokerHoldings};
 throw Error('سبد واقعی یا دارایی کارگزاری برای همگام‌سازی پیدا نشد؛ اطلاعات نمونه به فهرست هشدار منتقل نمی‌شود.');
}
function mergeWatchSyncItems(existing,resolved){
 const next=existing.map(item=>({...item}));let added=0,preserved=0,updated=0;const unresolved=[];
 for(const item of resolved){
  const sameCode=next.find(value=>String(value.code)===String(item.code));
  const sameName=next.find(value=>normalizeWatchSymbol(value.name)===normalizeWatchSymbol(item.name));
  if(sameName&&String(sameName.code)!==String(item.code)){unresolved.push(item.name+': از قبل با شناسه متفاوت در فهرست هشدار ثبت شده است؛ مورد قبلی حفظ شد.');continue;}
  if(sameCode){
   const existingHasLimits=watchHasConfiguredLimits(sameCode);
   const incomingHasLimits=watchHasConfiguredLimits(item);
   if(!existingHasLimits&&incomingHasLimits){sameCode.name=item.name;sameCode.stop=item.stop;sameCode.target=item.target;updated++;}
   else preserved++;
   continue;
  }
  next.push({...item});added++;
 }
 return {next,added,preserved,updated,unresolved};
}
function readSavedWatchMappings(){
 try{
  const value=JSON.parse(localStorage.getItem('sahamban-instrument-mappings-v1')||'{}');
  return value&&typeof value==='object'&&!Array.isArray(value)?value:{};
 }catch(e){return {};}
}
async function getWatchInstrumentCandidates(symbol){
 const key=normalizeWatchSymbol(symbol),response=await tseFetch('/Instrument/GetInstrumentSearch/'+encodeURIComponent(symbol)),rows=response?.instrumentSearch;
 if(!Array.isArray(rows))throw Error('پاسخ جست‌وجوی شناسه برای '+symbol+' معتبر نیست.');
 return [...new Map(rows.filter(item=>normalizeWatchSymbol(item.lVal18AFC??'')===key&&/^[0-9]{8,25}$/.test(String(item.insCode??''))).map(item=>[String(item.insCode),item])).values()];
}
function renderWatchInstrumentResolution(items){
 const host=$('watchSyncStatus');host.textContent='برای '+items.length+' نماد چند شناسه هم‌نام پیدا شده است. گزینه‌ها را با مشخصات دارایی و بازار تطبیق دهید؛ تا انتخاب صریح شما هیچ شناسه‌ای ثبت نمی‌شود.';
 const wrap=document.createElement('div');wrap.className='card';wrap.style.marginTop='12px';
 const title=document.createElement('h3');title.textContent='تطبیق گروهی شناسه نمادهای مبهم';wrap.appendChild(title);
 const note=document.createElement('p');note.className='muted';note.textContent='برای هر نماد شناسه و مشخصات بازار را بررسی کنید. اگر از تطبیق مطمئن نیستید انتخاب نکنید. حدود ریسک تغییر نمی‌کند.';wrap.appendChild(note);
 const selects=[];
 for(const item of items){
  const label=document.createElement('label');label.style.display='block';label.style.margin='12px 0 4px';label.textContent=item.symbol+' — '+item.options.length+' شناسه پیدا شد';wrap.appendChild(label);
  const select=document.createElement('select');select.dataset.symbol=item.symbol;select.style.width='100%';
  const empty=document.createElement('option');empty.value='';empty.textContent='برای '+item.symbol+' شناسه صحیح را انتخاب کنید';select.appendChild(empty);
  for(const row of item.options){const option=document.createElement('option');option.value=String(row.insCode);const details=[row.lVal30,row.cIsin?'ISIN: '+row.cIsin:'',row.flow?'تابلو/جریان: '+row.flow:'',row.cgrValCot?'گروه: '+row.cgrValCot:'',row.yMarNSC?'بازار: '+row.yMarNSC:'','InsCode: '+row.insCode].filter(Boolean);option.textContent=details.join(' | ');select.appendChild(option);}
  wrap.appendChild(select);selects.push(select);
 }
 const save=document.createElement('button');save.type='button';save.textContent='ذخیره انتخاب‌های تأییدشده و همگام‌سازی دوباره';save.style.marginTop='12px';
 save.addEventListener('click',()=>{const chosen=selects.filter(x=>x.value);if(!chosen.length){host.appendChild(document.createTextNode(' هیچ شناسه‌ای انتخاب نشده است.'));return;}const mappings=readSavedWatchMappings();for(const select of chosen)mappings[select.dataset.symbol]=select.value;try{const key='sahamban-instrument-mappings-v1',serialized=JSON.stringify(mappings);localStorage.setItem(key,serialized);if(localStorage.getItem(key)!==serialized)throw Error('ذخیره انتخاب‌ها روی دستگاه تأیید نشد.');host.textContent=chosen.length+' شناسه با انتخاب صریح ذخیره شد؛ همگام‌سازی دوباره آغاز می‌شود.';$('watchSyncPortfolio').click();}catch(error){host.textContent='ذخیره انتخاب‌ها ناموفق بود: '+error.message;}});
 wrap.appendChild(save);host.appendChild(wrap);
}
async function resolveWatchInstrumentCode(position,mappings){
 const symbol=String(position.symbol??'').trim(),key=normalizeWatchSymbol(symbol);
 const response=await tseFetch('/Instrument/GetInstrumentSearch/'+encodeURIComponent(symbol));
 const rows=response?.instrumentSearch;
 if(!Array.isArray(rows))throw Error('پاسخ جست‌وجوی شناسه برای '+symbol+' معتبر نیست.');
 const exact=[...new Map(rows.filter(item=>normalizeWatchSymbol(item.lVal18AFC??'')===key&&/^[0-9]{8,25}$/.test(String(item.insCode??''))).map(item=>[String(item.insCode),item])).values()];
 if(!exact.length)throw Error('شناسه دقیق '+symbol+' در بورس پیدا نشد.');
 const saved=String(mappings[symbol]??Object.entries(mappings).find(([name])=>normalizeWatchSymbol(name)===key)?.[1]??'');
 if(saved){
  if(exact.some(item=>String(item.insCode)===saved))return saved;
  throw Error('شناسه ذخیره‌شده '+symbol+' با نتایج جست‌وجوی فعلی تطبیق ندارد؛ برای جلوگیری از هشدار اشتباه، وارد نشد.');
 }
 if(exact.length!==1)throw Error('برای '+symbol+' چند شناسه هم‌نام وجود دارد؛ انتخاب دقیق لازم است و انتخاب خودکار انجام نشد.');
 return String(exact[0].insCode);
}
$('watchSyncPortfolio').addEventListener('click',async()=>{
 if(watchBusy||watchSyncBusy)return;
 watchSyncBusy=true;const button=$('watchSyncPortfolio');button.disabled=true;
 try{
  let savedData='';
  try{savedData=portfolioSavedState().data;}catch(e){}
  const source=chooseWatchSyncSource($('portfolioData').value,savedData,readBrokerHoldingsForWatchSync,portfolioDemo);
  let candidates,sourceLabel;
  if(source.type==='broker'){candidates=source.holdings.map(item=>({symbol:item.symbol,stop:null,target:null}));sourceLabel='دارایی‌های کارگزاری';}
  else{const positions=parsePortfolio(source.data);candidates=positions.map(position=>({symbol:position.symbol,stop:position.stop,target:position.target}));sourceLabel=source.type==='portfolio-saved'?'سبد ذخیره‌شده تحلیل ریسک':'سبد تحلیل ریسک';}
  if(!candidates.length)throw Error('هیچ نمادی برای همگام‌سازی پیدا نشد.');
  if(candidates.length>20)throw Error('هشدار چندنماد حداکثر ۲۰ نماد را پشتیبانی می‌کند؛ تعداد نمادهای منبع '+candidates.length+' است.');
  const mappings=readSavedWatchMappings(),resolved=[],unresolved=[],ambiguous=[];
  $('watchSyncStatus').textContent='در حال تطبیق شناسه بورسی '+candidates.length+' نماد از '+sourceLabel+'؛ برای نمادهای فاقد حدود، هیچ حدی ساخته نمی‌شود.';
  for(let i=0;i<candidates.length;i++){
   const position=candidates[i];$('watchSyncStatus').textContent='در حال تطبیق نماد '+(i+1)+' از '+candidates.length+': '+position.symbol;
   try{const code=await resolveWatchInstrumentCode(position,mappings);resolved.push({name:position.symbol,code,stop:position.stop??null,target:position.target??null});}
   catch(error){const message=error?.message||String(error);if(message.includes('چند شناسه هم‌نام')){try{const options=await getWatchInstrumentCandidates(position.symbol);ambiguous.push({symbol:position.symbol,options});}catch(candidateError){unresolved.push(position.symbol+': '+candidateError.message);}}else unresolved.push(position.symbol+': '+message);}
  }
  const merged=mergeWatchSyncItems(watchlist,resolved),next=merged.next,added=merged.added,preserved=merged.preserved,updated=merged.updated;unresolved.push(...merged.unresolved);
  if(next.length>20)throw Error('با افزودن نمادهای معتبر، تعداد فهرست از سقف ۲۰ بیشتر می‌شود. هیچ تغییری ذخیره نشد. ابتدا چند نماد را از فهرست هشدار حذف کنید.');
  const serialized=JSON.stringify(next);localStorage.setItem(WATCH_KEY,serialized);if(localStorage.getItem(WATCH_KEY)!==serialized)throw Error('ذخیره فهرست هشدار روی همین گوشی تأیید نشد.');
  watchlist=next;watchRender();const withoutLimits=resolved.filter(item=>!watchHasConfiguredLimits(item)).length;
  const summary='همگام‌سازی پایان یافت: '+candidates.length+' نماد از '+sourceLabel+' بررسی شد؛ '+added+' نماد جدید اضافه شد؛ '+preserved+' نماد قبلی حفظ شد؛ '+updated+' نماد با حدود ریسک موجود تکمیل شد؛ '+withoutLimits+' نماد بدون حدود ریسک ثبت شد؛ '+unresolved.length+' نماد نیازمند بررسی است؛ مجموع فهرست هشدار '+next.length+' نماد است.';
  if(ambiguous.length){$('watchSyncStatus').style.whiteSpace='normal';$('watchSyncStatus').textContent=summary+' برای تکمیل، شناسه‌های مبهم را در فرم گروهی زیر انتخاب کنید.';renderWatchInstrumentResolution(ambiguous);}else{$('watchSyncStatus').style.whiteSpace='pre-line';$('watchSyncStatus').textContent=summary+(unresolved.length?'\\nموارد ناموفق یا حل‌نشده:\\n'+unresolved.map((v,i)=>(i+1)+') '+v).join('\\n'):' همه نمادهای قابل تطبیق ثبت شدند.')+' برای فعال‌سازی هشدار هر نماد، حد ضرر و حد سود واقعی را در همان ردیف وارد و «ثبت حدود» را بزنید.';}
  $('watchStatus').textContent='فهرست هشدار به‌روزرسانی شد؛ دارایی‌های کارگزاری و سبد ریسک تغییر نکردند. نمادهای بدون حدود فقط ثبت می‌شوند و هشدار صوتی ندارند.';
 }catch(error){$('watchSyncStatus').textContent='همگام‌سازی انجام نشد و فهرست هشدار تغییر نکرد: '+(error?.message||String(error));}
 finally{watchSyncBusy=false;button.disabled=false;}
});
$('watchCheck').addEventListener('click',async()=>{if(watchBusy||!watchlist.length)return;watchBusy=true;$('watchCheck').disabled=true;$('watchAdd').disabled=true;watchRender();let triggered=0,failed=0,checked=0;const triggeredItems=[],inRangeItems=[],unverifiedItems=[],unconfiguredItems=[],failedItems=[],newAlertNames=[];let priorKeys=[];try{priorKeys=JSON.parse(localStorage.getItem('sahamban-active-alerts-v1')||'[]');if(!Array.isArray(priorKeys))priorKeys=[];}catch(e){priorKeys=[];}const nextKeys=new Set(priorKeys);const checkedAt=new Date().toLocaleString('fa-IR');$('watchReport').textContent='در حال بررسی؛ گزارش نهایی پس از دریافت همه قیمت‌ها نمایش داده می‌شود.';$('watchStatus').textContent='در حال دریافت جداگانه قیمت نمادها؛ نتیجه پیشین معتبر نیست.';
 try{for(const [i,x] of watchlist.entries()){const row=$('watch-result-'+i);row.textContent='در حال دریافت قیمت...';try{const data=await tseFetch('/ClosingPrice/GetClosingPriceInfo/'+x.code);const info=data.closingPriceInfo;const price=Number(info?.pClosing??info?.pc);if(!Number.isFinite(price)||price<=0)throw Error('قیمت پایانی معتبر وجود ندارد');checked++;if(!watchHasConfiguredLimits(x)){unconfiguredItems.push(x.name+': قیمت پایانی '+fmt(price)+' ریال؛ حد ضرر و حد سود تعیین نشده‌اند.');row.textContent='قیمت پایانی: '+fmt(price)+' ریال | حدود تعیین نشده؛ هشدار صادر نمی‌شود.';row.classList.remove('alarm');nextKeys.delete(String(x.code)+':low');nextKeys.delete(String(x.code)+':high');continue;}const verification=await verifyWatchQuote(x.code,info,price);const signal=price<=x.stop?'عبور از حد پایین':price>=x.target?'عبور از حد بالا':'در محدوده تعریف‌شده';const detail=`${x.name}: ${signal}؛ قیمت پایانی ${fmt(price)} ریال؛ حد پایین ${fmt(x.stop)}؛ حد بالا ${fmt(x.target)} ریال`;row.textContent=`وضعیت: ${verification.state} | قیمت پایانی: ${fmt(price)} ریال | ${signal} | ${verification.note}${verification.ok?'':' | هشدار صوتی غیرفعال'}`;if(!verification.ok){unverifiedItems.push(`${x.name}: ${verification.state}؛ ${verification.note}`);}else if(price<=x.stop||price>=x.target){triggered++;row.classList.add('alarm');triggeredItems.push(detail);const side=price<=x.stop?'low':'high',key=String(x.code)+':'+side;if(!nextKeys.has(key)){newAlertNames.push(x.name);nextKeys.add(key);}}else{inRangeItems.push(detail);nextKeys.delete(String(x.code)+':low');nextKeys.delete(String(x.code)+':high');}}catch(e){failed++;const msg=`${x.name}: دریافت ناموفق؛ ${e.name==='AbortError'?'اتمام مهلت درخواست':e.message}`;failedItems.push(msg);row.textContent=msg;}}
 try{localStorage.setItem('sahamban-active-alerts-v1',JSON.stringify([...nextKeys]));}catch(e){}const reportLines=[`گزارش بررسی: ${checkedAt}`,`تعداد نمادهای ثبت‌شده: ${watchlist.length}`,`قیمت‌های دریافت‌شده: ${checked}`,`هشدارهای تأییدشده: ${triggered}`, `نمادهای در محدوده: ${inRangeItems.length}`,`نمادهای بدون حدود ریسک: ${unconfiguredItems.length}`,`درخواست‌های ناموفق: ${failed}`,...(unconfiguredItems.length?['--- نمادهای بدون حدود؛ بدون هشدار صوتی ---',...unconfiguredItems]:[]),...(triggeredItems.length?['--- جزئیات هشدارها ---',...triggeredItems.map((v,i)=>`${i+1}) ${v}`)]:[]),...(inRangeItems.length?['--- نمادهای بدون هشدار ---',...inRangeItems]:[]),...(unverifiedItems.length?['--- قیمت‌های دریافت‌شده ولی تأییدنشده؛ بدون هشدار صوتی ---',...unverifiedItems]:[]),...(failedItems.length?['--- نمادهای با خطای دریافت ---',...failedItems]:[])];$('watchReport').textContent=reportLines.join('\n');$('watchStatus').textContent=`بررسی دستی پایان یافت: ${checked} قیمت دریافت شد؛ ${triggered} هشدار تأییدشده؛ ${inRangeItems.length} نماد در محدوده؛ ${unconfiguredItems.length} نماد بدون حدود؛ ${unverifiedItems.length} مورد تأییدنشده؛ ${failed} درخواست ناموفق. فقط هشدارهای تأییدشده صوت دارند. نتیجه لحظه‌ای نیست و اعلان پس‌زمینه وجود ندارد.`;if(newAlertNames.length)speak('هشدار جدید سهمینو برای '+newAlertNames.join('، '));}finally{watchBusy=false;$('watchCheck').disabled=false;$('watchAdd').disabled=false;} });
// پایش دوره‌ای فقط تا وقتی صفحه باز و قابل مشاهده است؛ برای پس‌زمینه به Push/سرور نیاز است.
let watchAutoTimer=null;
$('watchAutoStart').addEventListener('click',()=>{if(watchAutoTimer||!watchlist.length){$('watchAutoStatus').textContent=watchlist.length?'پایش خودکار از قبل فعال است.':'ابتدا حداقل یک نماد ثبت کنید.';return;}if(!('speechSynthesis'in window))$('watchAutoStatus').textContent='پایش فعال شد؛ مرورگر گفتار فارسی را پشتیبانی نمی‌کند.';else $('watchAutoStatus').textContent='پایش خودکار هر ۵ دقیقه فعال است. صفحه سهمینو را باز و قابل مشاهده نگه دارید.';$('watchAutoStart').disabled=true;$('watchAutoStop').disabled=false;$('watchCheck').click();watchAutoTimer=setInterval(()=>{if(document.visibilityState==='visible'&&!watchBusy)$('watchCheck').click();},300000);});
$('watchAutoStop').addEventListener('click',()=>{if(watchAutoTimer)clearInterval(watchAutoTimer);watchAutoTimer=null;$('watchAutoStart').disabled=false;$('watchAutoStop').disabled=true;$('watchAutoStatus').textContent='پایش خودکار متوقف شد.';});
document.addEventListener('visibilitychange',()=>{if(watchAutoTimer&&document.visibilityState==='hidden')$('watchAutoStatus').textContent='صفحه پنهان است؛ بررسی موقتاً متوقف می‌شود و پس از بازگشت ادامه می‌یابد.';else if(watchAutoTimer)$('watchAutoStatus').textContent='پایش خودکار هر ۵ دقیقه فعال است.';});

watchRender();
