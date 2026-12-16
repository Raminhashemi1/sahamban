'use strict';
/* v129 read-only decision assistant. Consumes only the separately verified history event. */
(()=>{const $=id=>document.getElementById(id);const root=$('decisionSupportV129');if(!root)return;
 const status=$('decisionStatusV129'),summary=$('decisionSummaryV129'),table=$('decisionTableV129'),detail=$('decisionDetailV129'),select=$('decisionSymbolV129');
 let quotes=[],reports=[],blockedReports=[],fundamentalReviews=new Map(),fundamentalRevision=0,analysisRevision=0,verifiedQuotes=new WeakSet();const exportButton=$('decisionExportV129');
 const historyPriceBasisVerifier=quote=>verifiedQuotes.has(quote);
 window.SahambanHistoryPriceBasisVerifier=historyPriceBasisVerifier;
 function cloneQuoteValue(value,seen=new WeakMap()){
  if(value===null||typeof value==='string'||typeof value==='boolean')return value;
  if(typeof value==='number'){if(!Number.isFinite(value))throw Error('QUOTE_SNAPSHOT_NON_FINITE_NUMBER');return value;}
  if(!value||typeof value!=='object')throw Error('QUOTE_SNAPSHOT_UNSUPPORTED_VALUE');
  if(seen.has(value))throw Error('QUOTE_SNAPSHOT_CYCLIC_VALUE');
  if(Array.isArray(value)){
   const copy=[];seen.set(value,copy);
   for(const item of value)copy.push(cloneQuoteValue(item,seen));
   seen.delete(value);return copy;
  }
  const proto=Object.getPrototypeOf(value);
  if(proto!==null&&Object.getPrototypeOf(proto)!==null)throw Error('QUOTE_SNAPSHOT_NON_PLAIN_OBJECT');
  const copy={};seen.set(value,copy);
  for(const key of Object.keys(value))copy[key]=cloneQuoteValue(value[key],seen);
  seen.delete(value);return copy;
 }
 function freezeQuoteValue(value,seen=new WeakSet()){
  if(value&&typeof value==='object'&&!seen.has(value)){
   seen.add(value);
   for(const key of Object.keys(value))freezeQuoteValue(value[key],seen);
   Object.freeze(value);
  }
  return value;
 }
 function immutableQuoteSnapshot(quote){return freezeQuoteValue(cloneQuoteValue(quote));}
 const fmt=n=>new Intl.NumberFormat('fa-IR',{maximumFractionDigits:2}).format(n);
 const dateTehran=()=>{const p=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Tehran',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date()).filter(x=>x.type!=='literal').map(x=>[x.type,x.value]));return p.year+p.month+p.day;};
 const pretty=d=>String(d||'').replace(/(\d{4})(\d{2})(\d{2})/,'$1/$2/$3').replace(/[0-9]/g,n=>'۰۱۲۳۴۵۶۷۸۹'[Number(n)]);
 const badge=r=>r.code==='ENTRY_CANDIDATE'?'decision-wait':r.code==='RISK_EXIT'||r.code==='EXIT_REVIEW'?'decision-exit':r.code==='AVOID'?'decision-avoid':'decision-wait';
 const visibleReports=()=>[...reports,...blockedReports];const isBlocked=r=>r.code==='DATA_UNAVAILABLE'||r.code==='DATA_BASIS_UNVERIFIED';
 function renderRows(){table.replaceChildren();const t=document.createElement('table'),head=document.createElement('tr');['نماد','امتیاز شروط','وضعیت','آخرین قیمت (ریال)','تاریخ داده'].forEach(x=>{const th=document.createElement('th');th.textContent=x;head.append(th);});const thead=document.createElement('thead');thead.append(head);const body=document.createElement('tbody');for(const r of visibleReports()){const tr=document.createElement('tr');[r.symbol,isBlocked(r)?'—':fmt(r.score)+' از ۱۰۰',r.action,isBlocked(r)?'—':fmt(r.last),pretty(r.marketDate)||'ناموجود'].forEach(v=>{const td=document.createElement('td');td.textContent=v;tr.append(td);});tr.className=badge(r);tr.tabIndex=0;tr.setAttribute('role','button');tr.setAttribute('aria-label','جزئیات '+r.symbol+'؛ '+r.action);const open=()=>{select.value=r.symbol;showDetail();};tr.addEventListener('click',open);tr.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();open();}});body.append(tr);}t.append(thead,body);table.append(t);}
 function showDetail(){const r=visibleReports().find(x=>x.symbol===select.value);detail.replaceChildren();const sizeResult=$('decisionSizeResultV129');if(sizeResult)sizeResult.textContent='';if(!r)return;const h=document.createElement('h3');h.textContent=r.symbol+' — '+r.action;detail.append(h);if(isBlocked(r)){const msg=document.createElement('p');msg.textContent=r.reason+'؛ امتیاز، سیگنال خرید یا فروش، حد ضرر، هدف و حجم معامله محاسبه نشده‌اند.';detail.append(msg);return;}const p=document.createElement('p');p.textContent=r.reason+' امتیاز شروط: '+fmt(r.score)+' از ۱۰۰ (احتمال موفقیت نیست). آخرین تاریخ: '+pretty(r.marketDate)+'.';detail.append(p);const list=document.createElement('ul');for(const x of r.reasons){const li=document.createElement('li');li.textContent=(x[1]?'✓ ':'✗ ')+x[0];list.append(li);}detail.append(list);const metrics=document.createElement('p');metrics.textContent='قیمت پایانی: '+fmt(r.last)+' ریال | SMA20: '+fmt(r.sma20)+' | SMA50: '+fmt(r.sma50)+' | RSI14: '+fmt(r.rsi)+' | MACD histogram: '+fmt(r.hist)+' | بازده ۲۰ جلسه: '+fmt(r.momentum)+'٪';detail.append(metrics);
 const evidence=document.createElement('p');
 const quote=quotes.find(x=>x.symbol===r.symbol);
 let holdout;
 try{
  if(!window.SahambanHoldoutV134?.evaluate)throw Error('ماژول ارزیابی خارج از نمونه در دسترس نیست.');
  holdout=window.SahambanHoldoutV134.evaluate(quote,{verifyHistoryPriceBasis:window.SahambanHistoryPriceBasisVerifier});
  const n=holdout?.holdout?.count??0;
  if(!holdout.holdout.adequateSample){
   evidence.textContent='اعتبار مستقل پیشنهاد: اثبات‌نشده؛ دوره خارج از نمونه فقط '+fmt(n)+' رویداد قابل ارزیابی دارد (حداقل آزمایشی ۱۰ رویداد). امتیاز بالا مجوز خرید نیست.';
  }else{
   evidence.textContent='بررسی خارج از نمونه: '+fmt(n)+' رویداد؛ میانگین بازده خالص با هزینه فرضی '+fmt(holdout.costPct)+'٪: '+fmt(holdout.holdout.meanNetReturnPct)+'٪؛ سهم نتایج مثبت: '+fmt(holdout.holdout.netPositivePct)+'٪؛ بازه توصیفی عدم‌قطعیت نرخ نتیجه مثبت (Wilson ۹۵٪؛ بدون فرض استقلال معتبر): '+fmt(holdout.holdout.positiveRateUncertainty.lowerPct)+' تا '+fmt(holdout.holdout.positiveRateUncertainty.upperPct)+'٪؛ سناریوی هزینه بیشتر ('+fmt(holdout.holdout.stressCostPct)+'٪): میانگین خالص '+fmt(holdout.holdout.stressMeanNetReturnPct)+'٪. '+(holdout.holdout.evidenceStatus==='FRAGILE_TO_COSTS'?'نتیجه به هزینه معاملات حساس است. ':holdout.holdout.evidenceStatus==='NONPOSITIVE_NET_RETURN'?'میانگین خالص آزمون مثبت نیست. ':'')+'نمونه‌های یک نماد از نظر آماری مستقل نیستند؛ بازه Wilson صرفاً توصیفی است، نه احتمال موفقیت آینده. این آزمون تشخیصی با قیمت‌های پایانی است و به‌تنهایی توان پیش‌بینی یا قابلیت اجرای معامله را اثبات نمی‌کند.';
  }
 }catch(e){
  evidence.textContent='اعتبار مستقل پیشنهاد: تأیید نشده. '+e.message+' نمایش نامزد ورود/خروج صرفاً بر مبنای قواعد تکنیکال و برای بررسی است.';
 }
 detail.append(evidence);
 const comparison=document.createElement('p');
 try{
  if(!holdout?.passiveComparison)throw Error('گزارش مقایسه موجود نیست.');
  const base=holdout.passiveComparison;
  const fmtPct=v=>v===null?'ناموجود':fmt(v)+'٪';
  comparison.textContent='مقایسه تشخیصی همان نماد: '+fmt(base.count)+' پنجره ثابت ۱۰جلسه‌ای مستقل از انتخاب سیگنال؛ میانگین خالص نگهداری فرضی '+fmtPct(base.meanNetReturnPct)+'؛ اختلاف میانگین رویدادهای نامزد ورود با آن '+fmtPct(base.excessMeanNetReturnPct)+'. این دو نمونه از نظر زمان حضور در بازار هم‌ارز نیستند؛ مقایسه با شاخص کل بازار یا اثبات برتری راهبرد نیست.';
 }catch(e){comparison.textContent='مقایسه مستقل بازده در دسترس نیست: '+e.message;}
 detail.append(comparison);
 const fundamental=fundamentalReviews.get(window.SahambanFundamentalEvidenceV150?.normalizeSymbol(r.symbol));
 if(fundamental){
  const fline=document.createElement('p');
  fline.textContent='دروازه بنیادی: '+(fundamental.entryEligible===true?'شواهد ورود قابل بررسی هستند؛ این نتیجه ارزندگی یا توصیه خرید نیست.':'ورود مسدود است؛ '+(fundamental.entryBlockReasons||fundamental.reasons||['اصالت مستقل داده کدال احراز نشده']).join('، '));
  detail.append(fline);
  if(fundamental.financialRatios){
   const ratios=fundamental.financialRatios.ratios||{},valuation=fundamental.financialRatios.valuation||{};
   const ratioLine=document.createElement('p');
   ratioLine.textContent='حاشیه عملیاتی: '+(ratios.operatingMarginPct==null?'ناموجود':fmt(ratios.operatingMarginPct)+'٪')+
    ' | حاشیه خالص: '+(ratios.netMarginPct==null?'ناموجود':fmt(ratios.netMarginPct)+'٪')+
    ' | ROE: '+(ratios.roePct==null?'ناموجود':fmt(ratios.roePct)+'٪')+
    ' | ROA: '+(ratios.roaPct==null?'ناموجود':fmt(ratios.roaPct)+'٪')+
    ' | تبدیل جریان نقد: '+(ratios.operatingCashFlowToNetIncome==null?'ناموجود':fmt(ratios.operatingCashFlowToNetIncome));
   detail.append(ratioLine);
   const valLine=document.createElement('p');
   valLine.textContent='P/E: '+(valuation.pe==null?'ناموجود':fmt(valuation.pe))+
    ' | P/B: '+(valuation.pb==null?'ناموجود':fmt(valuation.pb))+
    ' | P/S: '+(valuation.ps==null?'ناموجود':fmt(valuation.ps))+
    ' | پرچم‌های بررسی: '+(fundamental.financialRatios.flags||[]).join('، ');
   detail.append(valLine);
  }
 }else{
  const fline=document.createElement('p');fline.textContent='دروازه بنیادی هنوز برای این نماد اجرا نشده است؛ نامزد تکنیکال به‌تنهایی مجوز بررسی ورود نیست.';detail.append(fline);
 }
 const conditional=document.createElement('p');
 try{
  const plan=window.SahambanDecisionV129.decisionPlan(r,{fundamentalReview:fundamental});
  conditional.textContent='برنامه مشروط تا تاریخ '+pretty(plan.asOf)+': '+plan.when+' | شرط ابطال یا محدودیت: '+plan.invalidation+' | '+plan.dataStatus+' '+plan.evidence;
 }catch(e){conditional.textContent='برنامه اجرایی تأیید نشده: '+e.message;}
 detail.append(conditional);
 if(r.stop!==null){const plan=document.createElement('p');plan.textContent='سطح ساختاری زیر نظر: '+fmt(r.stop)+' ریال (کمترین قیمت پایانی ۲۰ جلسه قبل) | هدف آموزشی با نسبت ۲ به ۱: '+fmt(r.target)+' ریال. این سطوح تضمین اجرا یا قیمت قابل معامله نیستند.';detail.append(plan);}else{const plan=document.createElement('p');plan.textContent='سطح حد ضرر ساختاری قابل اتکا از این داده استخراج نشد؛ اندازه موقعیت محاسبه نمی‌شود.';detail.append(plan);}}
 async function importPriceBasisPack(){
  const input=$('decisionPriceBasisAttestationFileV1'),file=input?.files?.[0];
  if(!file)return;
  if(file.size<=0||file.size>256*1024){
   status.textContent='حجم بسته گواهی باید بین ۱ بایت تا ۲۵۶ کیلوبایت باشد.';
   input.value='';return;
  }
  const revision=++analysisRevision;
  try{
   if(!quotes.length)throw Error('ابتدا تاریخچه سه‌حالته TSETMC را دریافت کنید؛ سپس بسته گواهی را وارد کنید.');
   const raw=await file.text();
   if(revision!==analysisRevision)return;
   const pack=JSON.parse(raw),attestor=window.SahambanPriceBasisAttestationV1;
   if(!attestor||typeof attestor.attachPack!=='function')
    throw Error('ماژول اعتبارسنجی گواهی مبنای قیمت در برنامه بارگذاری نشده است.');
   const attached=attestor.attachPack(quotes,pack);
   if(revision!==analysisRevision)return;
   quotes=attached;reports=[];blockedReports=[];verifiedQuotes=new WeakSet();
   fundamentalRevision++;fundamentalReviews.clear();
   table.replaceChildren();detail.replaceChildren();select.replaceChildren();
   if(exportButton)exportButton.disabled=true;
   summary.textContent='بسته گواهی به نمادها و شناسه‌های ابزار منطبق متصل شد؛ هنوز هیچ امضایی تأیید نشده است.';
   status.textContent='بسته فقط در حافظه همین نشست متصل شد. برای بررسی امضا، پوشش سه سری، اسناد CODAL و اقدامات شرکتی، «تحلیل همه نمادها» را اجرا کنید. هیچ داده‌ای ذخیره یا ارسال نشد.';
  }catch(error){
   if(revision!==analysisRevision)return;
   input.value='';
   status.textContent='بسته گواهی وارد نشد: '+String(error?.message||error);
  }
 }
 async function run(){
  const revision=++analysisRevision;
  if(!quotes.length){
   status.textContent='ابتدا تاریخچه سه‌حالته TSETMC را دریافت کنید؛ سپس بسته گواهی امضاشده را وارد و تحلیل را اجرا کنید.';
   return;
  }
  reports=[];blockedReports=[];verifiedQuotes=new WeakSet();
  if(exportButton)exportButton.disabled=true;
  let snapshot;
  try{snapshot=quotes.map(immutableQuoteSnapshot);quotes=Object.freeze(snapshot);}
  catch(error){status.textContent='ساخت snapshot تغییرناپذیر برای اعتبارسنجی ممکن نشد: '+String(error?.message||error);return;}
  let productionVerifier;
  try{
   const attestor=window.SahambanPriceBasisAttestationV1;
   if(!attestor||typeof attestor.loadProductionRegistry!=='function'||typeof attestor.createVerifier!=='function')
    throw Object.assign(new Error('اعتبارسنج امضای مبنای قیمت در برنامه بارگذاری نشده است.'),{code:'DATA_BASIS_UNVERIFIED'});
   const trustRegistry=await attestor.loadProductionRegistry();
   if(revision!==analysisRevision)return;
   productionVerifier=attestor.createVerifier({trustRegistry});
  }catch(error){
   const message='دریافت سیاست کلیدهای مورد اعتماد ممکن نشد؛ تحلیل مسدود شد: '+String(error?.message||error);
   productionVerifier={verify:async()=>{throw Object.assign(new Error(message),{code:'DATA_BASIS_UNVERIFIED'});}};
  }
  for(const q of snapshot){
   try{
    const proof=await productionVerifier.verify(q);
    if(revision!==analysisRevision)return;
    if(proof?.verified!==true)
     throw Object.assign(new Error('گواهی مستقل مبنای قیمت تأیید نشد: '+String(proof?.reason||'UNKNOWN_ATTESTATION_FAILURE')),{code:'DATA_BASIS_UNVERIFIED'});
    verifiedQuotes.add(q);
    reports.push(window.SahambanDecisionV129.analyze(q,{
     today:dateTehran(),maxAgeDays:7,verifyHistoryPriceBasis:historyPriceBasisVerifier
    }));
   }catch(e){
    if(revision!==analysisRevision)return;
    const raw=Array.isArray(q.history)?q.history:[];
    const basisNote=q.priceBasisStatus==='THREE_MODE_FETCHED_FOR_REVIEW'
     ?' سه حالت TSETMC دریافت شده، اما گواهی امضاشده و تطبیق مستقل CODAL برای این نماد تأیید نشد.':'';
    const reason=(q.error?String(q.error)+'؛ ':'')+(e?.message||'تحلیل تأیید نشد')+basisNote+
     ' (تعداد رکورد خام: '+fmt(raw.length)+'؛ آخرین تاریخ رکورد خام: '+pretty(raw.at(-1)?.date||'ناموجود')+')';
    const basisBlocked=e?.code==='DATA_BASIS_UNVERIFIED';
    blockedReports.push({
     symbol:q.symbol,code:basisBlocked?'DATA_BASIS_UNVERIFIED':'DATA_UNAVAILABLE',
     action:basisBlocked?'مبنای قیمت تأییدنشده':'داده ناکافی یا تأییدنشده',reason,marketDate:''
    });
   }
  }
  if(revision!==analysisRevision)return;
  reports.sort((a,b)=>b.score-a.score);select.replaceChildren();
  for(const r of visibleReports()){
   const o=document.createElement('option');o.value=r.symbol;o.textContent=r.symbol+' — '+r.action;select.append(o);
  }
  renderRows();if(exportButton)exportButton.disabled=reports.length===0;
  if(visibleReports().length){select.value=visibleReports()[0].symbol;showDetail();}
  summary.textContent='نمادهای دارای گواهی مستقل معتبر، تاریخچه کامل و تازه: '+fmt(reports.length)+' از '+fmt(quotes.length)+
   '. نمادهای بدون تحلیل معتبر: '+fmt(blockedReports.length)+'. '+
   (blockedReports.length?'همه نمادها در جدول دیده می‌شوند؛ فایل خروجی فقط تحلیل‌های دارای گواهی معتبر را شامل می‌شود.':'همه نمادهای بررسی‌شده گواهی معتبر داشتند.');
  status.textContent=reports.length
   ?'تحلیل فقط برای تاریخچه دارای گواهی امضاشده معتبر انجام شد. هیچ سفارشی ارسال و هیچ دارایی ذخیره یا تغییر داده نشد.'
   :'هیچ تحلیل یا سیگنال قابل اتکایی تولید نشد؛ گواهی مستقل، کلید مورد اعتماد یا تطبیق اسناد برای این داده‌ها موجود یا معتبر نیست. هیچ امتیاز، نامزد ورود، حد ضرر یا هدفی تولید نشد و هیچ دارایی تغییر نکرد.';
 }
 if(exportButton)exportButton.addEventListener('click',()=>{
  if(!reports.length){status.textContent='برای دریافت گزارش، ابتدا تحلیل نمادها را اجرا کنید.';return;}
  try{
   const audit=window.SahambanDecisionV129.exportAudit(reports,{generatedAt:new Date().toISOString()});
   const blob=new Blob([JSON.stringify(audit,null,2)],{type:'application/json;charset=utf-8'});
   const url=URL.createObjectURL(blob);
   try{
    const link=document.createElement('a');
    link.href=url;link.download='sahamban-decision-audit-'+audit.generatedAt.slice(0,10)+'.json';
    document.body.append(link);link.click();link.remove();
    status.textContent='گزارش تحلیل همین نشست روی دستگاه برای دانلود آماده شد؛ ارسال به سرور انجام نشد. این گزارش توصیه قطعی معامله یا اثبات بازده نیست.';
   }finally{setTimeout(()=>URL.revokeObjectURL(url),1000);}
  }catch(e){status.textContent='تهیه گزارش مستند انجام نشد: '+e.message;}
 });
 const fundamentalFile=$('fundamentalEvidenceFileV150');
 const fundamentalStatus=$('fundamentalReviewStatusV150');
 const fundamentalDetail=$('fundamentalReviewDetailV150');
 const attestation=$('fundamentalOriginalAttestationV150');
 function clearFundamentalReview(){
  fundamentalRevision++;fundamentalReviews.clear();
  if(fundamentalFile)fundamentalFile.value='';
  if(attestation)attestation.checked=false;
  const actionInput=$('fundamentalCapitalActionsV150');if(actionInput)actionInput.value='';
   const shareInput=$('fundamentalValuationSharesV150');if(shareInput)shareInput.value='';
  if(fundamentalStatus)fundamentalStatus.textContent='بررسی بنیادی این نشست پاک شد؛ هیچ داده‌ای ذخیره یا ارسال نشده است.';
  if(fundamentalDetail)fundamentalDetail.textContent='';
  if(reports.length)showDetail();
 }
 async function runFundamentalReview(){
  const revision=++fundamentalRevision;fundamentalReviews.clear();if(reports.length)showDetail();
  if(!fundamentalFile?.files?.length){fundamentalStatus.textContent='ابتدا فایل JSON شواهد مالی را انتخاب کنید.';return;}
  if(!attestation?.checked){fundamentalStatus.textContent='برای ادامه، تطبیق شخصی اصل گزارش، ردیف‌ها و واحدها را تأیید کنید.';return;}
  const file=fundamentalFile.files[0];
  if(file.size<=0||file.size>128*1024){fundamentalStatus.textContent='حجم فایل JSON باید بین ۱ بایت تا ۱۲۸ کیلوبایت باشد.';return;}
  try{
   const raw=await file.text();
   if(revision!==fundamentalRevision)return;
   const payload=JSON.parse(raw);
   let data=payload?.financialEvidence&&typeof payload.financialEvidence==='object'?payload.financialEvidence:payload;
   if(payload?.schema==='sahamban.codal.row-audit.v1'){
    const doc=payload.document,rows=payload.fields;
    if(!doc||!Array.isArray(rows)||!rows.length)throw Error('ساختار بسته ردیف‌های کدال ناقص است.');
    const fields={};
    for(const row of rows){
     if(!row||typeof row.metric!=='string'||Object.prototype.hasOwnProperty.call(fields,row.metric))throw Error('ردیف مالی تکراری یا نامعتبر است.');
     fields[row.metric]={amount:row.amount,unit:row.unit,source_row:row.sourceRow,source_page:row.sourcePage};
    }
    data={symbol:doc.symbol,tracing_no:doc.tracingNo,report_url:doc.reportUrl,
     publication_date:doc.publicationDate,period_start:doc.periodStart,period_end:doc.periodEnd,unit:doc.unit,
     audit_status:doc.auditStatus,assurance_conclusion:doc.assuranceConclusion,statement_basis:doc.statementBasis,
     document_sha256:doc.sha256,original_document_read:true,origin_verified:false,
     source:'USER_ENTERED_LOCAL_PACKET_REQUIRES_HUMAN_ATTESTATION',fields,
     ...(payload.dividendEvidence&&typeof payload.dividendEvidence==='object'?{
      dividend_status:payload.dividendEvidence.status,
      dividend_record_date:payload.dividendEvidence.recordDate,
      dividend_approval_source_row:payload.dividendEvidence.approvalSourceRow,
      dividend_approval_source_page:payload.dividendEvidence.approvalSourcePage,
      dividend_record_date_source_row:payload.dividendEvidence.recordDateSourceRow,
      dividend_record_date_source_page:payload.dividendEvidence.recordDateSourcePage
     }:{})};
   }
   const expected=String(data?.symbol??'').trim();
   if(!expected)throw Error('نماد در فایل شواهد مالی مشخص نشده است.');
   if(!window.SahambanFundamentalGateV150?.evaluateFundamentalGate)throw Error('موتور بنیادی در مرورگر بارگذاری نشده است.');
   const norm=window.SahambanFundamentalEvidenceV150.normalizeSymbol(expected);
   const quote=quotes.find(x=>window.SahambanFundamentalEvidenceV150.normalizeSymbol(x.symbol)===norm);
   const last=quote?.history?.at(-1);
   const marketPriceEvidence=last&&Number.isFinite(Number(last.close))&&Number(last.close)>0?
    {status:'VERIFIED_MARKET_CLOSE',symbol:quote.symbol,closeRialPerShare:Number(last.close),marketDate:last.date,source:'VERIFIED_HISTORICAL_QUOTE_EVENT'}:undefined;
   const options={};
   if(marketPriceEvidence){options.marketPriceEvidence=marketPriceEvidence;options.asOfDate=last.date;}
   const actionsText=$('fundamentalCapitalActionsV150')?.value?.trim();
   if(actionsText){
    if(actionsText.length>64*1024)throw Error('حجم آرایه رویدادهای سرمایه بیش از ۶۴ کیلوبایت است.');
    options.capitalActions=JSON.parse(actionsText);
    if(!Array.isArray(options.capitalActions))throw Error('رویدادهای سرمایه باید به‌صورت آرایه JSON وارد شوند.');
   }
   const valuationSharesText=$('fundamentalValuationSharesV150')?.value?.trim();
   if(valuationSharesText){
    if(valuationSharesText.length>4096)throw Error('حجم مبنای تعداد سهام بیش از ۴ کیلوبایت است.');
    const basis=JSON.parse(valuationSharesText);
    if(!basis||typeof basis!=='object'||Array.isArray(basis))throw Error('مبنای تعداد سهام باید شیء JSON معتبر باشد.');
    options.valuationShareBasis=basis;
   }
   const review=window.SahambanFundamentalGateV150.evaluateFundamentalGate(data,expected,options);
   fundamentalReviews.set(norm,review);
   fundamentalStatus.textContent=review.status==='FUNDAMENTAL_REVIEW_READY'?
    'محاسبات بنیادی صرفاً آماده بررسی هستند. EPS: '+fmt(review.epsRialPerShare)+' ریال/سهم | DPS: '+(review.dpsRialPerShare==null?'ارائه نشده':fmt(review.dpsRialPerShare)+' ریال/سهم')+
    ' | وضعیت نسبت‌ها: '+review.ratioStatus+' | مجوز بررسی ورود: مسدود؛ اصالت مستقل داده کدال احراز نشده است.':
    'دروازه بنیادی مسدود است: '+(review.reasons||[]).join('، ');
   const parts=[];
   if(review.financialRatios){
    const rr=review.financialRatios.ratios||{},v=review.financialRatios.valuation||{};
    parts.push('حاشیه عملیاتی: '+(rr.operatingMarginPct==null?'ناموجود':fmt(rr.operatingMarginPct)+'٪'));
    parts.push('حاشیه خالص: '+(rr.netMarginPct==null?'ناموجود':fmt(rr.netMarginPct)+'٪'));
    parts.push('ROE: '+(rr.roePct==null?'ناموجود':fmt(rr.roePct)+'٪'));
    parts.push('ROA: '+(rr.roaPct==null?'ناموجود':fmt(rr.roaPct)+'٪'));
    parts.push('بدهی به حقوق مالکانه: '+(rr.liabilitiesToEquity==null?'ناموجود':fmt(rr.liabilitiesToEquity)));
    parts.push('جریان نقد عملیاتی/سود خالص: '+(rr.operatingCashFlowToNetIncome==null?'ناموجود':fmt(rr.operatingCashFlowToNetIncome)));
    parts.push('P/E: '+(v.pe==null?'ناموجود':fmt(v.pe))+' | P/B: '+(v.pb==null?'ناموجود':fmt(v.pb))+' | P/S: '+(v.ps==null?'ناموجود':fmt(v.ps)));
    if(v.valuationSharesAsOfDate)parts.push('مبنای تعداد سهام P/B و P/S: '+v.valuationSharesAsOfDate+' | ردیف سند: '+(v.valuationSharesSource?.row||'ناموجود'));
    if(review.financialRatios.flags?.length)parts.push('پرچم‌های بررسی: '+review.financialRatios.flags.join('، '));
   }
   fundamentalDetail.textContent='نماد: '+review.symbol+' | دوره: '+(review.periodEnd||'نامشخص')+' | مبنا: '+(review.statementBasis||'نامشخص')+
    ' | حسابرسی: '+(review.auditStatus||'نامشخص')+' | نتیجه گزارش: '+(review.assuranceConclusion||'نامشخص')+' | رویداد سرمایه: '+fmt(review.capitalAdjustmentCount||0)+' | EPS: '+(review.epsRialPerShare==null?'ناموجود':fmt(review.epsRialPerShare)+' ریال')+
    (parts.length?'\n'+parts.join('\n'):'')+'\nتوجه: این نتایج از داده‌های کاربر و ردیف‌های ادعاشده محاسبه شده‌اند و اصالت سند/صحت رقم را مستقل اثبات نمی‌کنند.';
   if(reports.length&&select.value&&window.SahambanFundamentalEvidenceV150.normalizeSymbol(select.value)===norm)showDetail();
  }catch(e){if(revision!==fundamentalRevision)return;fundamentalStatus.textContent='بررسی انجام نشد: '+e.message;fundamentalDetail.textContent='هیچ سیگنال یا داده‌ای تغییر نکرد.';}
 }
 function invalidateFundamentalReview(message){
  fundamentalRevision++;fundamentalReviews.clear();
  if(fundamentalStatus)fundamentalStatus.textContent=message;
  if(fundamentalDetail)fundamentalDetail.textContent='';
  if(reports.length)showDetail();
 }
 fundamentalFile?.addEventListener('change',()=>invalidateFundamentalReview('فایل شواهد تغییر کرد؛ بررسی قبلی باطل شد و اجرای مجدد لازم است.'));
 $('fundamentalCapitalActionsV150')?.addEventListener('input',()=>invalidateFundamentalReview('آرایه رویدادهای سرمایه تغییر کرد؛ بررسی قبلی باطل شد و اجرای مجدد لازم است.'));
  $('fundamentalValuationSharesV150')?.addEventListener('input',()=>invalidateFundamentalReview('مبنای تاریخ‌دار تعداد سهام تغییر کرد؛ بررسی قبلی باطل شد.'));
 attestation?.addEventListener('change',()=>{if(!attestation.checked)invalidateFundamentalReview('تأیید اصل اسناد برداشته شد؛ دروازه بنیادی مسدود است.');});
 $('fundamentalReviewRunV150')?.addEventListener('click',runFundamentalReview);
 $('fundamentalReviewClearV150')?.addEventListener('click',clearFundamentalReview);
 $('decisionPriceBasisAttestationFileV1')?.addEventListener('change',importPriceBasisPack);
 $('decisionRunV129').addEventListener('click',run);select.addEventListener('change',showDetail);$('decisionSizeV129').addEventListener('click',()=>{const r=reports.find(x=>x.symbol===select.value),out=$('decisionSizeResultV129');if(!r||r.code!=='ENTRY_CANDIDATE'||r.stop===null){out.textContent='محاسبه حجم فقط برای نامزد ورود با حد ضرر معتبر فعال است؛ ابتدا شروط ورود را بررسی کنید.';return;}try{const capital=Number($('decisionCapitalV129').value),riskPercent=Number($('decisionRiskV129').value),x=window.SahambanDecisionV129.sizePosition({capital,riskPercent,entry:r.last,stop:r.stop});out.textContent='بودجه ریسک: '+fmt(x.riskBudget)+' ریال | حداکثر تعداد قابل تأمین از سرمایه و بودجه ریسک: '+fmt(x.quantity)+' سهم | ارزش خرید نظری: '+fmt(x.estimatedCost)+' ریال | زیان نظری تا حد ضرر: '+fmt(x.maxLoss)+' ریال | محدودکننده: '+(x.limitedBy==='BOTH_LIMITS'?'سرمایه و بودجه ریسک به‌طور هم‌زمان':x.limitedBy==='AVAILABLE_CASH'?'سرمایه در دسترس':'بودجه ریسک')+'. این محاسبه پیش از کارمزد است و لغزش، صف و محدودیت نقدشوندگی لحاظ نشده‌اند؛ خرید خودکار انجام نمی‌شود.';}catch(e){out.textContent=e.message;}});
 window.addEventListener('sahamban:three-mode-price-history-v163',e=>{const a=e?.detail?.quotes;if(Array.isArray(a)){analysisRevision++;verifiedQuotes=new WeakSet();const basisFile=$('decisionPriceBasisAttestationFileV1');if(basisFile)basisFile.value='';fundamentalRevision++;quotes=a;reports=[];fundamentalReviews.clear();blockedReports=[];
  const sizeResult=$('decisionSizeResultV129');if(sizeResult)sizeResult.textContent='داده جدید دریافت شد؛ محاسبه قبلی معتبر نیست.';
  const evidenceFile=$('fundamentalEvidenceFileV150');if(evidenceFile)evidenceFile.value='';
  const evidenceAttestation=$('fundamentalOriginalAttestationV150');if(evidenceAttestation)evidenceAttestation.checked=false;
  const capitalInput=$('fundamentalCapitalActionsV150');if(capitalInput)capitalInput.value='';
  const valuationInput=$('fundamentalValuationSharesV150');if(valuationInput)valuationInput.value='';
  table.replaceChildren();detail.replaceChildren();select.replaceChildren();summary.textContent='گزارش‌های قبلی با دریافت داده جدید پاک شدند؛ تحلیل مجدد لازم است.';if(exportButton)exportButton.disabled=true;status.textContent='تاریخچه سه‌حالته جدید دریافت شد؛ بسته گواهی قبلی باطل شد. بسته امضاشده متناظر با همین تاریخچه را دوباره وارد کنید؛ تا تأیید کلید و اسناد CODAL هیچ امتیازی تولید نمی‌شود.';}});
})();
