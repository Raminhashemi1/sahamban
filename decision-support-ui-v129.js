'use strict';
/* v129.52: describe exact decimal-money preview and preserve blocked entry status. */
/* v129.45 read-only decision assistant; includes evidence-gated working-capital proxies. */
(()=>{const $=id=>document.getElementById(id);const root=$('decisionSupportV129');if(!root)return;
 const status=$('decisionStatusV129'),summary=$('decisionSummaryV129'),table=$('decisionTableV129'),detail=$('decisionDetailV129'),select=$('decisionSymbolV129');
 let quotes=[],reports=[],blockedReports=[],fundamentalReviews=new Map(),fundamentalRevision=0,fundamentalTrendRevision=0,lastFundamentalReviewSymbol=null;const exportButton=$('decisionExportV129');
 const fmt=n=>new Intl.NumberFormat('fa-IR',{maximumFractionDigits:2}).format(n);
 const fmtExactMoney=value=>{try{return typeof value==='string'&&/^-?\d+$/.test(value)?new Intl.NumberFormat('fa-IR').format(BigInt(value)):'ناموجود';}catch{return 'ناموجود';}};
 const fmtExactFraction=value=>{try{
  if(!value||typeof value.numerator!=='string'||typeof value.denominator!=='string'||! /^-?\d+$/.test(value.numerator)||! /^\d+$/.test(value.denominator))return 'ناموجود';
  const n=BigInt(value.numerator),d=BigInt(value.denominator);if(d<=0n)return 'ناموجود';
  const abs=n<0n?-n:n,scaled=(abs*100n+d/2n)/d;
  return (n<0n?'−':'')+new Intl.NumberFormat('fa-IR').format(scaled/100n)+'٫'+
   new Intl.NumberFormat('fa-IR',{useGrouping:false,minimumIntegerDigits:2}).format(scaled%100n);
 }catch{return 'ناموجود';}};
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
   const liquidity=fundamental.financialRatios.liquidity||{};
   const liquidityLine=document.createElement('p');
   liquidityLine.textContent='نسبت جاری: '+(liquidity.currentRatio==null?'ناموجود':fmt(liquidity.currentRatio))+
    ' | نسبت آنی: '+(liquidity.quickRatio==null?'ناموجود':fmt(liquidity.quickRatio))+
    ' | نسبت نقد: '+(liquidity.cashRatio==null?'ناموجود':fmt(liquidity.cashRatio))+
    ' | پوشش داده: '+(liquidity.status||'نامشخص');
   detail.append(liquidityLine);
   const valLine=document.createElement('p');
   valLine.textContent='P/E: '+(valuation.pe==null?'ناموجود':fmt(valuation.pe))+
    ' | P/B: '+(valuation.pb==null?'ناموجود':fmt(valuation.pb))+
    ' | P/S: '+(valuation.ps==null?'ناموجود':fmt(valuation.ps))+
    ' | پرچم‌های بررسی: '+(fundamental.financialRatios.flags||[]).join('، ');
   detail.append(valLine);
   const risk=fundamental.financialRatios.debtRiskAnalysis||{};
   const riskLine=document.createElement('p');
   riskLine.textContent='ریسک سررسید و تعهدات: '+(risk.status||'NOT_PROVIDED')+
    ' | خدمت قراردادی ۱۲ماهه: '+(risk.maturitySchedule?.next12MonthContractualDebtServiceRial==null?'ناموجود':fmt(risk.maturitySchedule.next12MonthContractualDebtServiceRial)+' ریال')+
    ' | EBITDA/هزینه مالی: '+(risk.coverage?.ebitdaToFinanceCostsProxy==null?'ناموجود':fmt(risk.coverage.ebitdaToFinanceCostsProxy))+
    ' | جریان نقد آزاد/خدمت بدهی (نمایه): '+(risk.coverage?.freeCashFlowToNext12MonthDebtServiceProxy==null?'ناموجود':fmt(risk.coverage.freeCashFlowToNext12MonthDebtServiceProxy))+
    ' | دعاوی و ضمانت‌ها: '+(risk.contingencies?.status||'NOT_ASSESSED')+' ('+fmt(risk.contingencies?.items?.length||0)+')'+
    ' | وثایق: '+(risk.collateral?.status||'NOT_ASSESSED')+' ('+fmt(risk.collateral?.items?.length||0)+')';
   detail.append(riskLine);
   const formatDebtSource=source=>{
    if(Number.isInteger(source?.page))return 'صفحه '+source.page;
    if(Number.isInteger(source?.sheetIndex)&&source.sheetName&&source.labelCell){
     const values=Object.entries(source.valueCells||{}).map(([role,cell])=>role+': '+cell).join('، ');
     return 'برگه '+source.sheetIndex+' ('+source.sheetName+')!'+source.labelCell+(values?' ['+values+']':'');
    }
    return null;
   };
   const sourceRefs=[...(risk.maturitySchedule?.rows||[]).map(row=>row.source),risk.coverage?.ebitdaSource,
    ...(risk.contingencies?.items||[]).map(item=>item.source),...(risk.collateral?.items||[]).map(item=>item.source)]
    .map(formatDebtSource).filter(Boolean);
   const sourceLine=document.createElement('p');
   sourceLine.textContent='ارجاعات منبع صفحه/سلول ('+sourceRefs.length+'): '+(sourceRefs.join(' | ')||'ناموجود')+
    ' | این ارجاع‌ها توسط کاربر ارائه شده‌اند و اصالت سند را مستقلاً احراز نمی‌کنند.';
   detail.append(sourceLine);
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
 function run(){
  if(!quotes.length){status.textContent='هنوز تاریخچه تأییدشده‌ای دریافت نشده است. به بخش «تحلیل تکنیکال تاریخی» بروید و «دریافت تاریخچه تأییدشده همه نمادها» را اجرا کنید؛ سپس به این ماژول برگردید.';return;}
  reports=[];blockedReports=[];if(exportButton)exportButton.disabled=true;
  for(const q of quotes){
   try{reports.push(window.SahambanDecisionV129.analyze(q,{today:dateTehran(),maxAgeDays:7,verifyHistoryPriceBasis:window.SahambanHistoryPriceBasisVerifier}));}
   catch(e){
    const raw=Array.isArray(q.history)?q.history:[];
    const basisNote=q.priceBasisStatus==='THREE_MODE_FETCHED_FOR_REVIEW'?' سه حالت TSETMC دریافت و تطبیق خام/حالت صفر انجام شد، اما رویدادهای تعدیل هنوز با اصل اسناد CODAL تطبیق مستقل نشده‌اند.':'';
    const reason=(q.error?String(q.error)+'؛ ':'')+(e?.message||'تحلیل تأیید نشد')+basisNote+' (تعداد رکورد خام: '+fmt(raw.length)+'؛ آخرین تاریخ رکورد خام: '+pretty(raw.at(-1)?.date||'ناموجود')+')';
    const basisBlocked=e?.code==='DATA_BASIS_UNVERIFIED';
    blockedReports.push({symbol:q.symbol,code:basisBlocked?'DATA_BASIS_UNVERIFIED':'DATA_UNAVAILABLE',action:basisBlocked?'مبنای قیمت تأییدنشده':'داده ناکافی یا تأییدنشده',reason,marketDate:''});
   }
  }
  reports.sort((a,b)=>b.score-a.score);select.replaceChildren();
  for(const r of visibleReports()){const o=document.createElement('option');o.value=r.symbol;o.textContent=r.symbol+' — '+r.action;select.append(o);}
  renderRows();if(exportButton)exportButton.disabled=reports.length===0;
  if(visibleReports().length){select.value=visibleReports()[0].symbol;showDetail();}
  summary.textContent='نمادهای دارای تاریخچه کافی و تازه: '+fmt(reports.length)+' از '+fmt(quotes.length)+'. نمادهای بدون تحلیل معتبر: '+fmt(blockedReports.length)+'. '+(blockedReports.length?'همه نمادها در جدول دیده می‌شوند؛ برای علت، ردیف نماد را انتخاب کنید. فایل خروجی فقط تحلیل‌های معتبر را شامل می‌شود.':'همه نمادهای بررسی‌شده داده معتبر داشتند.');
  status.textContent=reports.length?'تحلیل انجام شد؛ فقط تاریخچه دارای تأیید مستقل مبنای قیمت تحلیل شد. هیچ سفارشی ارسال و هیچ دارایی ذخیره یا تغییر داده نشد.':'هیچ تحلیل یا سیگنال قابل اتکایی تولید نشد؛ مبنای قیمت تاریخچه با مرجع مستقل تأیید نشده است. هیچ امتیاز، نامزد ورود، حد ضرر یا هدفی تولید نشد و هیچ دارایی تغییر نکرد.';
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
 const debtRiskFile=$('fundamentalDebtRiskEvidenceFileV1');
 const debtRiskAttestation=$('fundamentalDebtRiskAttestationV1');
 const fundamentalStatus=$('fundamentalReviewStatusV150');
 const fundamentalDetail=$('fundamentalReviewDetailV150');
 const attestation=$('fundamentalOriginalAttestationV150');
 const trendFile=$('fundamentalTrendEvidenceFileV151'),trendAttestation=$('fundamentalTrendOriginalAttestationV151');
 const trendStatus=$('fundamentalTrendStatusV151'),trendDetail=$('fundamentalTrendDetailV151');
 const debtDocButton=$('fundamentalDebtDocumentExtractV1'),debtDocStatus=$('fundamentalDebtDocumentStatusV1'),
  debtDocDetail=$('fundamentalDebtDocumentDetailV1'),debtDocDownload=$('fundamentalDebtDocumentDownloadV1');
 const debtStressFile=$('fundamentalDebtStressFileV1'),debtStressAttestation=$('fundamentalDebtStressAttestationV1'),
  debtStressRun=$('fundamentalDebtStressRunV1'),debtStressStatus=$('fundamentalDebtStressStatusV1'),
  debtStressDetail=$('fundamentalDebtStressDetailV1');
 let debtDocRevision=0,debtDocCandidates=null,debtStressRevision=0;
 function clearDebtStressResult(message='نتیجه آزمون تنش پاک شد؛ تحلیل بنیادی را دوباره اجرا کنید.'){
  debtStressRevision++;if(debtStressStatus)debtStressStatus.textContent=message;
  if(debtStressDetail)debtStressDetail.textContent='';
 }
 function invalidateDebtDocument(message='فایل اصل تغییر کرد؛ نامزدهای استخراج قبلی باطل شدند.'){
  debtDocRevision++;debtDocCandidates=null;if(debtDocStatus)debtDocStatus.textContent=message;
  if(debtDocDetail)debtDocDetail.textContent='';if(debtDocDownload)debtDocDownload.disabled=true;
 }
 async function runDebtDocumentExtraction(){
  const stamp=++debtDocRevision;
  const file=window.SahambanCodalIntakeV138?.getSelectedFile?.()||$('codalOriginalFileV138')?.files?.[0]||null;
  if(!file){debtDocStatus.textContent='ابتدا اصل PDF یا XLSX را در بخش دریافت و اثرانگشت فایل کدال انتخاب کنید.';return;}
  if(!Number.isSafeInteger(file.size)||file.size<=0||file.size>15*1024*1024){debtDocStatus.textContent='حجم فایل باید بین ۱ بایت تا ۱۵ مگابایت باشد.';return;}
  if(debtDocButton)debtDocButton.disabled=true;
  debtDocStatus.textContent='در حال استخراج محلی نامزدهای یادداشت بدهی؛ هیچ ردیفی به شواهد مالی منتقل نمی‌شود.';
  try{
   if(!window.SahambanDebtDocumentIntakeV1)throw Error('موتور استخراج نامزدهای بدهی بارگذاری نشده است.');
   let candidateResult=null;
   if(/\.pdf$/i.test(file.name||'')){
    const pdfjs=await window.SahambanCodalPdfV155?.loadPdfJs?.(window);
    if(stamp!==debtDocRevision)return;
    if(!pdfjs||!window.SahambanCodalPdfOcrV156?.extractAndOcr)throw Error('موتور PDF/OCR در دسترس نیست.');
    const pageInput=$('codalPdfOcrPagesV156')?.value?.trim()||'';
    const selectedPages=pageInput?window.SahambanCodalPdfOcrV156.parsePageSelection(pageInput):null;
    if(pageInput&&!selectedPages)throw Error('بازه صفحات OCR نامعتبر است؛ حداکثر ۲۴ صفحه یکتا وارد کنید.');
    const extraction=await window.SahambanCodalPdfOcrV156.extractAndOcr(file,{pdfjs,win:window,selectedOcrPages:selectedPages});
    if(stamp!==debtDocRevision)return;
    if(extraction.status==='LOCAL_PDF_OCR_FAILED')throw Error('استخراج PDF/OCR انجام نشد: '+extraction.reason+'. اگر بیش از ۲۴ صفحه اسکن‌شده وجود دارد، صفحات مرتبط را در کنترل OCR انتخاب کنید.');
    candidateResult=window.SahambanDebtDocumentIntakeV1.analyzePdfResult(extraction);
   }else if(/\.xlsx$/i.test(file.name||'')){
    if(!window.SahambanCodalXlsxV141?.extract)throw Error('موتور خواندن XLSX در دسترس نیست.');
    const preview=await window.SahambanCodalXlsxV141.extract(file);
    if(stamp!==debtDocRevision)return;
    candidateResult=window.SahambanDebtDocumentIntakeV1.analyzeXlsxPreview(preview);
   }else throw Error('فقط فایل PDF یا XLSX پشتیبانی می‌شود.');
   if(stamp!==debtDocRevision)return;
   const filing=window.SahambanCodalIntakeV138?.getSelectedFiling?.()||null;
   let fingerprint=null;
   try{fingerprint=await window.SahambanCodalIntakeV138?.inspectSelected?.()||null;}catch(_){}
   if(stamp!==debtDocRevision)return;
   debtDocCandidates={schema:'sahamban.debt-document-candidates.v1',fileName:String(file.name||'').slice(0,180),
    fileSizeBytes:file.size,filingIdentity:filing?{symbol:filing.symbol,tracingNo:filing.tracingNo,published:filing.published}:null,
    localDocumentSha256:fingerprint?.status==='LOCAL_FILE_FINGERPRINT_ONLY'?fingerprint.sha256:null,
    candidateReview:candidateResult,eligibleForFinancialEvidence:false};
   debtDocStatus.textContent=(candidateResult.status||'UNKNOWN')+' | '+fmt(candidateResult.candidateCount||0)+' نامزد برای بازبینی دستی. '+
    (candidateResult.truncated?'پیش‌نمایش منبع یا فهرست نامزدها ناقص است. ':'')+
    'مقیاس، واحد، تاریخ و ساختار جدول باید با اصل سند تطبیق داده شوند؛ انتقال خودکار غیرفعال است.';
   debtDocDetail.textContent=JSON.stringify(debtDocCandidates,null,2);
   if(debtDocDownload)debtDocDownload.disabled=!candidateResult.candidateCount;
  }catch(error){if(stamp===debtDocRevision){debtDocStatus.textContent='استخراج نامزدها انجام نشد: '+error.message;debtDocDetail.textContent='هیچ رقم مالی تأیید یا به تحلیل بدهی منتقل نشد.';}}
  finally{if(stamp===debtDocRevision&&debtDocButton)debtDocButton.disabled=false;}
 }
 function downloadDebtDocumentCandidates(){
  if(!debtDocCandidates||!debtDocCandidates.candidateReview?.candidateCount){debtDocStatus.textContent='نامزد قابل دریافت وجود ندارد.';return;}
  const blob=new Blob([JSON.stringify(debtDocCandidates,null,2)],{type:'application/json;charset=utf-8'}),url=URL.createObjectURL(blob);
  try{const link=document.createElement('a');link.href=url;link.download='sahamban-debt-document-candidates.json';document.body.append(link);link.click();link.remove();}
  finally{setTimeout(()=>URL.revokeObjectURL(url),1000);}
  debtDocStatus.textContent+=' فایل نامزدها به‌صورت محلی برای دریافت آماده شد؛ فایل خروجی شواهد مالی معتبر نیست.';
 }
 async function runDebtStressReview(){
  const stamp=++debtStressRevision;
  if(!debtStressFile?.files?.length){debtStressStatus.textContent='ابتدا فایل JSON سناریوهای تنش را انتخاب کنید.';return;}
  if(!debtStressAttestation?.checked){debtStressStatus.textContent='برای ادامه، منبع مانده نرخ شناور، وجه نقد آزاد و مفروضات سناریو را جداگانه تأیید کنید.';return;}
  const file=debtStressFile.files[0];
  if(file.size<=0||file.size>64*1024){debtStressStatus.textContent='حجم فایل سناریو باید بین ۱ بایت تا ۶۴ کیلوبایت باشد.';return;}
  try{
   const raw=await file.text();if(stamp!==debtStressRevision)return;
   const packet=JSON.parse(raw);
   const selected=String(select?.value||lastFundamentalReviewSymbol||'').trim();
   if(!selected)throw Error('ابتدا نماد را در دستیار انتخاب کنید یا بررسی بنیادی آن را اجرا کنید.');
   const norm=window.SahambanFundamentalEvidenceV150.normalizeSymbol(selected);
   const review=fundamentalReviews.get(norm),risk=review?.financialRatios?.debtRiskAnalysis;
   if(!risk)throw Error('برای نماد انتخابی، ابتدا بررسی بنیادی و جدول سررسید کامل را اجرا کنید.');
   if(!window.SahambanDebtStressV1?.analyzeDebtStress)throw Error('موتور آزمون تنش بدهی بارگذاری نشده است.');
   const result=window.SahambanDebtStressV1.analyzeDebtStress(risk,packet);
   if(stamp!==debtStressRevision)return;
   if(result.status!=='STRESS_ANALYSIS_READY_FOR_REVIEW'){
    debtStressStatus.textContent='آزمون تنش انجام نشد؛ شواهد پایه یا مفروضات ناسازگار است: '+(result.errors||[]).join('، ');
    debtStressDetail.textContent='هیچ احتمال نکول، امتیاز اعتباری یا سیگنال معاملاتی محاسبه نشد.';return;
   }
   const lines=['نماد: '+result.identity.symbol+' | دوره: '+result.identity.periodStart+' تا '+result.identity.periodEnd,
    'اصل سررسید ۱۲ماهه: '+fmt(result.base.next12MonthPrincipalRial)+' ریال | بهره قراردادی: '+fmt(result.base.next12MonthInterestRial)+' ریال | خدمت بدهی: '+fmt(result.base.next12MonthContractualDebtServiceRial)+' ریال',
    'مانده شناور اعلام‌شده: '+fmt(result.base.floatingRateExposureRial)+' ریال | وجه نقد آزاد اعلام‌شده: '+fmt(result.base.openingUnrestrictedCashRial)+' ریال | طبقه‌بندی بهره پرداختی: '+result.base.cashInterestTreatment];
   const stressSourceLabels={floatingRateExposure:'مواجهه نرخ شناور',openingUnrestrictedCash:'وجه نقد آزاد',cashInterestTreatment:'طبقه‌بندی بهره پرداختی'};
   const stressSourceLines=Object.entries(result.base.sourceReferences||{}).map(([key,source])=>{
    let reference='ارجاع ناموجود';
    if(Number.isInteger(source?.page))reference='صفحه '+source.page;
    else if(Number.isInteger(source?.sheetIndex)&&source.sheetName&&source.labelCell){
     const values=Object.entries(source.valueCells||{}).map(([role,cell])=>role+': '+cell).join('، ');
     reference='برگه '+source.sheetName+'!'+source.labelCell+(values?' ['+values+']':'');
    }
    return (stressSourceLabels[key]||key)+': '+reference+(typeof source?.row==='string'?' — '+source.row:'');
   });
   lines.push('ارجاع منبع مفروضات تنش: '+(stressSourceLines.join(' | ')||'ناموجود'));
   lines.push('این ارجاع‌ها توسط کاربر ارائه شده‌اند و اصالت فایل، محتوا یا مبالغ را مستقلاً احراز نمی‌کنند.');
   for(const scenario of result.scenarios){const o=scenario.outputs;
    lines.push('سناریو '+scenario.id+' — '+scenario.label+': EBITDA تنش‌یافته '+fmt(o.stressedEbitdaRial)+' ریال | هزینه مالی تنش‌یافته '+fmt(o.stressedFinanceCostsRial)+' ریال | EBITDA/هزینه مالی '+(o.ebitdaToFinanceCostsProxy==null?'ناموجود':fmt(o.ebitdaToFinanceCostsProxy))+
     ' | جریان نقد آزاد تنش‌یافته '+fmt(o.stressedFreeCashFlowRial)+' ریال | جریان نقد آزاد/خدمت بدهی (نمایه) '+(o.freeCashFlowToDebtServiceProxy==null?'ناموجود':fmt(o.freeCashFlowToDebtServiceProxy))+
     ' | اصل بدون تمدید '+fmt(o.unrefinancedPrincipalRial)+' ریال | شکاف تأمین مالی '+fmt(o.fundingGapRial)+' ریال | حاشیه نقدینگی '+fmt(o.fundingHeadroomRial)+' ریال');
   }
   lines.push(result.note);
   debtStressStatus.textContent='آزمون تنش برای '+fmt(result.scenarios.length)+' سناریوی قطعی آماده بررسی شد؛ هیچ احتمال وقوع یا احتمال نکول محاسبه نشده است.';
   debtStressDetail.textContent=lines.join('\n')+'\n\nخروجی ساختاریافته:\n'+JSON.stringify(result,null,2);
  }catch(error){if(stamp===debtStressRevision){debtStressStatus.textContent='آزمون تنش انجام نشد: '+error.message;debtStressDetail.textContent='هیچ داده‌ای ذخیره یا ارسال نشد.';}}
 }
 function clearFundamentalReview(){
  fundamentalRevision++;fundamentalReviews.clear();lastFundamentalReviewSymbol=null;
  clearDebtStressResult('بررسی بنیادی پاک شد؛ آزمون تنش قبلی نیز باطل شد.');
  if(fundamentalFile)fundamentalFile.value='';
  if(debtRiskFile)debtRiskFile.value='';
  if(debtRiskAttestation)debtRiskAttestation.checked=false;
  if(debtStressFile)debtStressFile.value='';if(debtStressAttestation)debtStressAttestation.checked=false;
  invalidateDebtDocument('بررسی این نشست پاک شد؛ نامزدهای سند قبلی نیز باطل شدند.');
  fundamentalTrendRevision++;if(trendFile)trendFile.value='';if(trendAttestation)trendAttestation.checked=false;
  if(trendStatus)trendStatus.textContent='بررسی روند چنددوره‌ای این نشست پاک شد.';if(trendDetail)trendDetail.textContent='';
  if(attestation)attestation.checked=false;
  const actionInput=$('fundamentalCapitalActionsV150');if(actionInput)actionInput.value='';
   const shareInput=$('fundamentalValuationSharesV150');if(shareInput)shareInput.value='';
  if(fundamentalStatus)fundamentalStatus.textContent='بررسی بنیادی این نشست پاک شد؛ هیچ داده‌ای ذخیره یا ارسال نشده است.';
  if(fundamentalDetail)fundamentalDetail.textContent='';
  if(reports.length)showDetail();
 }
 async function runFundamentalReview(){
  const revision=++fundamentalRevision;fundamentalReviews.clear();lastFundamentalReviewSymbol=null;
  clearDebtStressResult('بررسی بنیادی در حال اجراست؛ آزمون تنش قبلی باطل شد.');if(reports.length)showDetail();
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
     const location=Number.isInteger(row.sourcePage)?{source_page:row.sourcePage}:{
      source_sheet_index:row.sourceSheetIndex,source_sheet_name:row.sourceSheetName,
      source_label_cell:row.sourceLabelCell,source_value_cell:row.sourceValueCell};
     fields[row.metric]={amount:row.amount,unit:row.unit,source_row:row.sourceRow,...location,
      ...(['capital_expenditures_ppe','cost_of_revenue','finance_costs'].includes(row.metric)?{reported_amount:row.reportedAmount,sign_convention:row.signConvention}:{}),
      ...(row.metric==='income_tax_expense'?{reported_amount:row.reportedAmount,sign_convention:row.signConvention,reported_sign_convention:row.reportedSignConvention}:{}),
      ...(row.measurementDate?{measurement_date:row.measurementDate}:{})};
    }
    data={symbol:doc.symbol,tracing_no:doc.tracingNo,report_url:doc.reportUrl,
     ...(doc.issuerName!==undefined?{issuer_name:doc.issuerName}:{}),
     ...(doc.expectedIssuerName!==undefined?{expected_issuer_name:doc.expectedIssuerName}:{}),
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
   let debtRiskEvidence=payload?.debt_risk_evidence??payload?.debtRiskEvidence??data?.debt_risk_evidence??null;
   if(debtRiskFile?.files?.length){
    if(!debtRiskAttestation?.checked)throw Error('برای شواهد سررسید، ضمانت‌ها و وثایق، تطبیق اصل یادداشت‌ها را جداگانه تأیید کنید.');
    const riskFile=debtRiskFile.files[0];
    if(riskFile.size<=0||riskFile.size>64*1024)throw Error('حجم فایل تکمیلی ریسک بدهی باید بین ۱ بایت تا ۶۴ کیلوبایت باشد.');
    const riskPayload=JSON.parse(await riskFile.text());
    if(revision!==fundamentalRevision)return;
    debtRiskEvidence=riskPayload?.debt_risk_evidence??riskPayload?.debtRiskEvidence??riskPayload;
   }
   if(debtRiskEvidence){
    if(!debtRiskAttestation?.checked)throw Error('برای تحلیل تکمیلی، تأیید جداگانه اصل جدول سررسید و یادداشت تعهدات الزامی است.');
    data.debt_risk_evidence=debtRiskEvidence;
   }else{
    delete data.debt_risk_evidence;
    if(debtRiskAttestation?.checked)throw Error('ابتدا فایل JSON شواهد تکمیلی ریسک بدهی را انتخاب کنید.');
   }
   const expected=String(data?.symbol??'').trim();
   if(!expected)throw Error('نماد در فایل شواهد مالی مشخص نشده است.');
   if(!window.SahambanFundamentalGateV150?.evaluateFundamentalGate)throw Error('موتور بنیادی در مرورگر بارگذاری نشده است.');
   const norm=window.SahambanFundamentalEvidenceV150.normalizeSymbol(expected);
   // Three-mode TSETMC history is technical-review input, not independently attested
   // valuation quote evidence. Keep all market multiples withheld until a separate
   // quote source and its RAW/ADJUSTED price basis are independently verified.
   const options={};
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
    if(!['RAW','ADJUSTED'].includes(basis.priceBasis))
     throw Error('برای P/B و P/S، priceBasis در مبنای تعداد سهام باید RAW یا ADJUSTED باشد؛ مبنای مظنه بازار جداگانه و مستقل احراز می‌شود و از این فیلد استنتاج نمی‌شود.');
    // Keep share-count basis separate; never copy it onto market-price evidence.
    options.valuationShareBasis=basis;
   }
   const review=window.SahambanFundamentalGateV150.evaluateFundamentalGate(data,expected,options);
   if(review.financialRatios&&window.SahambanDebtRiskV1?.analyzeDebtRisk)
    review.financialRatios.debtRiskAnalysis=window.SahambanDebtRiskV1.analyzeDebtRisk(data,expected,review.financialRatios);
   else if(data.debt_risk_evidence)throw Error('موتور تحلیل ریسک بدهی در مرورگر بارگذاری نشده است.');
   fundamentalReviews.set(norm,review);lastFundamentalReviewSymbol=norm;
   fundamentalStatus.textContent=review.status==='FUNDAMENTAL_REVIEW_READY'?
    'محاسبات بنیادی صرفاً آماده بررسی هستند. EPS: '+fmt(review.epsRialPerShare)+' ریال/سهم | DPS: '+(review.dpsRialPerShare==null?'ارائه نشده':fmt(review.dpsRialPerShare)+' ریال/سهم')+
    ' | وضعیت نسبت‌ها: '+review.ratioStatus+' | مجوز بررسی ورود: مسدود؛ اصالت مستقل داده کدال احراز نشده است.':
    review.exactFinancialSummary?.status==='EXACT_FINANCIAL_SUMMARY_READY_FOR_REVIEW'?
     'پیش‌نمایش محاسبات دقیق اعداد بزرگ آماده بررسی است؛ گیت ورود و معامله همچنان مسدود است: '+(review.reasons||[]).join('، '):
    review.financialRatios?
     'محاسبات مالی برای بررسی آماده است؛ گیت ورود مسدود است: '+(review.reasons||[]).join('، '):
     'دروازه بنیادی مسدود است: '+(review.reasons||[]).join('، ');
   const parts=[];
   if(review.financialRatios){
    const rr=review.financialRatios.ratios||{},v=review.financialRatios.valuation||{};
    parts.push('حاشیه عملیاتی: '+(rr.operatingMarginPct==null?'ناموجود':fmt(rr.operatingMarginPct)+'٪'));
    parts.push('حاشیه خالص: '+(rr.netMarginPct==null?'ناموجود':fmt(rr.netMarginPct)+'٪'));
    parts.push('ROE: '+(rr.roePct==null?'ناموجود':fmt(rr.roePct)+'٪'));
    const dupont=review.financialRatios.dupontAnalysis||{};
    parts.push('تجزیه سه‌عاملی دوپونت: '+(dupont.status||'INSUFFICIENT_EVIDENCE'));
    parts.push('حاشیه سود مبنای دوپونت: '+(dupont.profitMarginPct==null?'ناموجود':fmt(dupont.profitMarginPct)+'٪')+
     ' | گردش دارایی‌ها: '+(dupont.assetTurnover==null?'ناموجود':fmt(dupont.assetTurnover))+
     ' | ضریب حقوق مالکانه: '+(dupont.equityMultiplier==null?'ناموجود':fmt(dupont.equityMultiplier)));
    parts.push('ROE حاصل از دوپونت: '+(dupont.roePct==null?'ناموجود':fmt(dupont.roePct)+'٪')+
     ' | ROE مستقیم: '+(dupont.directRoePct==null?'ناموجود':fmt(dupont.directRoePct)+'٪')+
     ' | اختلاف: '+(dupont.reconciliationDifferencePctPoints==null?'ناموجود':fmt(dupont.reconciliationDifferencePctPoints)+' واحد درصد'));
    if(dupont.missingInputs?.length)parts.push('اقلام لازم برای تکمیل دوپونت: '+dupont.missingInputs.join('، '));
    if(dupont.note)parts.push(dupont.note);
    parts.push('ROA: '+(rr.roaPct==null?'ناموجود':fmt(rr.roaPct)+'٪'));
    const workingCapital=review.financialRatios.workingCapital||{};
    parts.push('سرمایه در گردش (نمایه): '+(workingCapital.status||'INSUFFICIENT_EVIDENCE'));
    parts.push('روزهای وصول مطالبات (نمایه درآمد): '+(workingCapital.daysSalesOutstandingRevenueProxy==null?'ناموجود':fmt(workingCapital.daysSalesOutstandingRevenueProxy)+' روز')+
     ' | روزهای نگهداری موجودی (نمایه بهای تمام‌شده): '+(workingCapital.daysInventoryOutstandingCostOfRevenueProxy==null?'ناموجود':fmt(workingCapital.daysInventoryOutstandingCostOfRevenueProxy)+' روز'));
    parts.push('روزهای پرداختنی (نمایه بهای تمام‌شده): '+(workingCapital.daysPayablesOutstandingCostOfRevenueProxy==null?'ناموجود':fmt(workingCapital.daysPayablesOutstandingCostOfRevenueProxy)+' روز')+
     ' | چرخه تبدیل وجه نقد (نمایه): '+(workingCapital.cashConversionCycleProxyDays==null?'ناموجود':fmt(workingCapital.cashConversionCycleProxyDays)+' روز'));
    if(workingCapital.missingInputs?.length)parts.push('اقلام لازم برای تکمیل چرخه سرمایه در گردش: '+workingCapital.missingInputs.join('، '));
    if(workingCapital.note)parts.push(workingCapital.note);
    parts.push('بدهی به حقوق مالکانه: '+(rr.liabilitiesToEquity==null?'ناموجود':fmt(rr.liabilitiesToEquity)));
    parts.push('جریان نقد عملیاتی/سود خالص: '+(rr.operatingCashFlowToNetIncome==null?'ناموجود':fmt(rr.operatingCashFlowToNetIncome)));
    const cashFlowQuality=review.financialRatios.cashFlowQuality||{};
    parts.push('جریان نقد آزاد پس از مخارج سرمایه‌ای مشهود: '+(cashFlowQuality.freeCashFlowRial==null?'ناموجود':fmt(cashFlowQuality.freeCashFlowRial)+' ریال')+
     ' | حاشیه جریان نقد آزاد: '+(rr.freeCashFlowMarginPct==null?'ناموجود':fmt(rr.freeCashFlowMarginPct)+'٪'));
    if(cashFlowQuality.missingInputs?.length)parts.push('اقلام لازم برای جریان نقد آزاد: '+cashFlowQuality.missingInputs.join('، '));
    const earningsQuality=review.financialRatios.earningsQuality||{},accrualQuality=earningsQuality.accrualQuality||{},fcfConversion=earningsQuality.freeCashFlowConversion||{};
    parts.push('اقلام تعهدی به متوسط دارایی‌ها: '+(accrualQuality.accrualsToAverageAssetsPct==null?'ناموجود':fmt(accrualQuality.accrualsToAverageAssetsPct)+'٪')+
     ' | جریان نقد آزاد به سود خالص: '+(fcfConversion.freeCashFlowToNetIncomePct==null?'ناموجود':fmt(fcfConversion.freeCashFlowToNetIncomePct)+'٪'));
    if(accrualQuality.missingInputs?.length)parts.push('اقلام لازم برای سنجش اقلام تعهدی: '+accrualQuality.missingInputs.join('، '));
    const liquidity=review.financialRatios.liquidity||{};
    parts.push('نسبت جاری: '+(liquidity.currentRatio==null?'ناموجود':fmt(liquidity.currentRatio))+
     ' | نسبت آنی: '+(liquidity.quickRatio==null?'ناموجود':fmt(liquidity.quickRatio))+
     ' | نسبت نقد: '+(liquidity.cashRatio==null?'ناموجود':fmt(liquidity.cashRatio)));
    if(liquidity.missingInputs?.length)parts.push('اقلام نقدینگی ارائه‌نشده: '+liquidity.missingInputs.join('، '));
    const debt=review.financialRatios.debtAnalysis||{};
    parts.push('بدهی ناخالص بهره‌دار و اجاره‌ای (مبنای ارزش دفتری): '+(debt.grossDebtIncludingLeaseRial==null?'ناموجود':fmt(debt.grossDebtIncludingLeaseRial)+' ریال'));
    parts.push('بدهی جاری طبقه‌بندی‌شده: '+(debt.currentClassifiedDebtRial==null?'ناموجود':fmt(debt.currentClassifiedDebtRial)+' ریال')+
     ' | بدهی غیرجاری طبقه‌بندی‌شده: '+(debt.nonCurrentClassifiedDebtRial==null?'ناموجود':fmt(debt.nonCurrentClassifiedDebtRial)+' ریال'));
    parts.push('بدهی بهره‌دار به حقوق مالکانه: '+(debt.grossDebtToEquity==null?'ناموجود':fmt(debt.grossDebtToEquity))+
     ' | بدهی به دارایی‌ها: '+(debt.grossDebtToAssetsPct==null?'ناموجود':fmt(debt.grossDebtToAssetsPct)+'٪')+
     ' | سهم طبقه جاری: '+(debt.currentClassifiedDebtSharePct==null?'ناموجود':fmt(debt.currentClassifiedDebtSharePct)+'٪'));
    parts.push('بدهی ناخالص پس از کسر وجه نقد گزارش‌شده (نمایه، نه مانده نقد آزاد): '+(debt.netDebtCashOffsetProxyRial==null?'ناموجود':fmt(debt.netDebtCashOffsetProxyRial)+' ریال'));
    if(debt.missingInputs?.length)parts.push('اقلام لازم برای تحلیل بدهی: '+debt.missingInputs.join('، '));
    if(debt.note)parts.push(debt.note);
    const risk=review.financialRatios.debtRiskAnalysis||{};
    parts.push('تحلیل تکمیلی سررسید و تعهدات: '+(risk.status||'NOT_PROVIDED'));
    if(risk.maturitySchedule?.status==='COMPLETE'){
     parts.push('اصل قراردادی سررسیدشونده: '+fmt(risk.maturitySchedule.totalPrincipalRial)+' ریال | هزینه مالی قراردادی آتی افشاشده: '+fmt(risk.maturitySchedule.totalInterestRial)+' ریال | خدمت بدهی ۱۲ماهه: '+fmt(risk.maturitySchedule.next12MonthContractualDebtServiceRial)+' ریال');
     parts.push('تمرکز اصل سررسیدشونده در ۱۲ ماه: '+(risk.maturitySchedule.next12MonthPrincipalSharePct==null?'ناموجود':fmt(risk.maturitySchedule.next12MonthPrincipalSharePct)+'٪'));
    }else if(risk.maturitySchedule?.status==='PARTIAL'){
     parts.push('جدول سررسید ناقص است؛ جمع زیر فقط مجموع ردیف‌های ارائه‌شده است، نه کل بدهی قراردادی: اصل '+fmt(risk.maturitySchedule.disclosedPrincipalRial)+' ریال | هزینه مالی '+fmt(risk.maturitySchedule.disclosedInterestRial)+' ریال | خدمت افشاشده ۱۲ماهه '+(risk.maturitySchedule.disclosedNext12MonthContractualDebtServiceRial==null?'ناموجود':fmt(risk.maturitySchedule.disclosedNext12MonthContractualDebtServiceRial)+' ریال'));
    }else if(risk.maturitySchedule?.status==='NOT_PROVIDED')parts.push('جدول سررسید قراردادی ارائه نشده است؛ هیچ مبلغی صفر فرض نمی‌شود.');
    if(risk.coverage){
     parts.push('EBITDA/هزینه‌های مالی (نمایه پوشش): '+(risk.coverage.ebitdaToFinanceCostsProxy==null?'ناموجود':fmt(risk.coverage.ebitdaToFinanceCostsProxy))+
      ' | جریان نقد آزاد/خدمت قراردادی ۱۲ماهه (نمایه، نه DSCR): '+(risk.coverage.freeCashFlowToNext12MonthDebtServiceProxy==null?'ناموجود':fmt(risk.coverage.freeCashFlowToNext12MonthDebtServiceProxy)));
    }
    if(risk.contingencies){
     parts.push('وضعیت افشای دعاوی، مالیات و ضمانت‌ها: '+risk.contingencies.status+' | تعداد موارد: '+fmt(risk.contingencies.items?.length||0));
     for(const item of risk.contingencies.items||[])parts.push('تعهد '+item.category+' | مبنا: '+item.amountBasis+' | وضعیت: '+item.status+' | مبلغ: '+fmt(item.amountRial)+' ریال | ذخیره جداگانه: '+(item.provisionRial==null?'ارائه نشده':fmt(item.provisionRial)+' ریال')+' | منبع: '+item.source.row+'، صفحه '+fmt(item.source.page));
    }
    if(risk.collateral){
     parts.push('وضعیت افشای وثایق: '+risk.collateral.status+' | تعداد موارد: '+fmt(risk.collateral.items?.length||0));
     for(const item of risk.collateral.items||[])parts.push('وثیقه '+item.collateralType+' | ارزش دفتری: '+fmt(item.carryingAmountRial)+' ریال | تعهد تضمین‌شده: '+fmt(item.securedObligationRial)+' ریال | نسبت پوشش دفتری: '+(item.coverageProxy==null?'ناموجود':fmt(item.coverageProxy))+' | منبع: '+item.source.row+'، صفحه '+fmt(item.source.page));
    }
    if(risk.missingInputs?.length)parts.push('اقلام تکمیلی ریسک بدهی ارائه‌نشده: '+risk.missingInputs.join('، '));
    if(risk.errors?.length)parts.push('خطاهای اعتبارسنجی شواهد تکمیلی: '+risk.errors.join('، '));
    if(risk.note)parts.push(risk.note);
    parts.push('P/E: '+(v.pe==null?'ناموجود':fmt(v.pe))+' | P/B: '+(v.pb==null?'ناموجود':fmt(v.pb))+' | P/S: '+(v.ps==null?'ناموجود':fmt(v.ps)));
    if(v.status==='NOT_PROVIDED'||v.status==='INSUFFICIENT_MARKET_PRICE_EVIDENCE')
     parts.push('مبنای مظنه بازار به‌طور مستقل احراز نشده است؛ تاریخچه سه‌حالته TSETMC به‌تنهایی برای محاسبه P/E، P/B یا P/S کافی نیست.');
    if(v.valuationSharesAsOfDate)parts.push('مبنای تعداد سهام P/B و P/S: '+v.valuationSharesAsOfDate+' | ردیف سند: '+(v.valuationSharesSource?.row||'ناموجود'));
    if(review.financialRatios.flags?.length)parts.push('پرچم‌های بررسی: '+review.financialRatios.flags.join('، '));
   }
   if(review.exactFinancialSummary?.status==='EXACT_FINANCIAL_SUMMARY_READY_FOR_REVIEW'){
    const exact=review.exactFinancialSummary,m=exact.moneyRial||{},r=exact.ratios||{},eps=exact.eps||{};
    parts.push('پیش‌نمایش مستقل محاسبات دقیق اعداد بزرگ — صرفاً برای بررسی؛ این مسیر به گیت حسابرس، ارزش‌گذاری، آزمون تنش یا مجوز ورود متصل نیست.');
    parts.push('دارایی‌ها: '+fmtExactMoney(m.total_assets)+' ریال | بدهی‌ها: '+fmtExactMoney(m.total_liabilities)+' ریال | حقوق مالکانه: '+fmtExactMoney(m.equity)+' ریال');
    parts.push('نسبت جاری: '+fmtExactFraction(r.currentRatio)+' | بدهی به دارایی: '+fmtExactFraction(r.liabilitiesToAssetsPct)+'٪ | حاشیه خالص: '+fmtExactFraction(r.netMarginPct)+'٪');
    parts.push('ROA: '+fmtExactFraction(r.roaPct)+'٪ | ROE: '+fmtExactFraction(r.roePct)+'٪ | EPS ('+(eps.incomeMetric||'نامشخص')+'): '+fmtExactFraction(eps.valueRialPerShare)+' ریال/سهم');
    parts.push('جریان نقد آزاد: '+fmtExactMoney(exact.freeCashFlowRial)+' ریال | بدهی ناخالص بهره‌دار/اجاره‌ای: '+fmtExactMoney(exact.grossDebtIncludingLeaseRial)+' ریال');
    parts.push('تطبیق معادله ترازنامه: '+(exact.accountingCheck?.status||'انجام‌نشده')+' | تطبیق سود ناخالص: '+(exact.incomeStatementCheck?.status||'انجام‌نشده'));
    if(exact.limitations?.length)parts.push('محدودیت‌های این پیش‌نمایش: '+exact.limitations.join('، '));
    parts.push('مبالغ از نمایش ده‌دهی گزارش‌شده به ریال صحیح نرمال شده‌اند و تعداد سهام باید عدد صحیح امن باشد؛ اصالت سند، صحت رقم، میانگین موزون سهام مستقل یا قابلیت معامله را تأیید نمی‌کنند.');
   }
   fundamentalDetail.textContent='نماد: '+review.symbol+' | دوره: '+(review.periodEnd||'نامشخص')+' | مبنا: '+(review.statementBasis||'نامشخص')+
    ' | حسابرسی: '+(review.auditStatus||'نامشخص')+' | نتیجه گزارش: '+(review.assuranceConclusion||'نامشخص')+
    ' | وضعیت محاسبات: '+(review.financialAnalysisStatus||'نامشخص')+' | وضعیت گیت ورود: '+(review.status==='FUNDAMENTAL_REVIEW_READY'?'بررسی بنیادی آماده؛ ورود همچنان مسدود':'مسدود')+
    ' | رویداد سرمایه: '+fmt(review.capitalAdjustmentCount||0)+' | EPS: '+(review.epsRialPerShare==null?'ناموجود':fmt(review.epsRialPerShare)+' ریال')+
    (parts.length?'\n'+parts.join('\n'):'')+'\nتوجه: این نتایج از داده‌های کاربر و ردیف‌های ادعاشده محاسبه شده‌اند و اصالت سند/صحت رقم را مستقل اثبات نمی‌کنند.';
   if(reports.length&&select.value&&window.SahambanFundamentalEvidenceV150.normalizeSymbol(select.value)===norm)showDetail();
  }catch(e){if(revision!==fundamentalRevision)return;fundamentalStatus.textContent='بررسی انجام نشد: '+e.message;fundamentalDetail.textContent='هیچ سیگنال یا داده‌ای تغییر نکرد.';}
 }
 async function runFundamentalTrendReview(){
  const revision=++fundamentalTrendRevision;
  if(!trendFile?.files?.length){if(trendStatus)trendStatus.textContent='ابتدا فایل JSON آرایه دوره‌های مالی را انتخاب کنید.';return;}
  if(!trendAttestation?.checked){trendStatus.textContent='برای ادامه، اصل همه گزارش‌ها و تطبیق دوره‌ها را تأیید کنید.';return;}
  const file=trendFile.files[0];
  if(file.size<=0||file.size>512*1024){trendStatus.textContent='حجم فایل روند باید بین ۱ بایت تا ۵۱۲ کیلوبایت باشد.';return;}
  try{
   const raw=await file.text();if(revision!==fundamentalTrendRevision)return;
   const payload=JSON.parse(raw);
   const periods=Array.isArray(payload)?payload:
    payload?.schema==='sahamban.fundamental.period-series.v1'&&Array.isArray(payload.periods)?payload.periods:null;
   if(!Array.isArray(periods)||periods.length<2||periods.length>12)throw Error('فایل باید آرایه‌ای از ۲ تا ۱۲ گزارش مالی هم‌نماد باشد.');
   const declared=String(payload?.symbol||periods[0]?.symbol||'').trim();
   const selected=String(select?.value||'').trim();
   const expected=selected||declared;
   if(!expected)throw Error('نماد مورد انتظار در فایل یا انتخابگر برنامه مشخص نشده است.');
   if(selected&&declared&&window.SahambanFundamentalEvidenceV150.normalizeSymbol(selected)!==window.SahambanFundamentalEvidenceV150.normalizeSymbol(declared))
    throw Error('نماد فایل روند با نماد انتخاب‌شده در برنامه یکسان نیست.');
   if(!window.SahambanFundamentalTrendV151?.analyzeFinancialTrends)throw Error('موتور تحلیل روند چنددوره‌ای بارگذاری نشده است.');
   const result=window.SahambanFundamentalTrendV151.analyzeFinancialTrends(periods,expected);
   if(revision!==fundamentalTrendRevision)return;
   if(result.status!=='FUNDAMENTAL_TREND_READY_FOR_REVIEW'){
    trendStatus.textContent='تحلیل روند انجام نشد؛ شواهد کافی یا سازگار نیست: '+JSON.stringify(result.errors||[]);
    trendDetail.textContent='هیچ مقدار مفقودی صفر فرض نشده و هیچ نتیجه‌ای برای تصمیم معامله تولید نشده است.';return;
   }
   const labels={revenue:'درآمد',operating_profit:'سود عملیاتی',net_income:'سود خالص',net_income_attributable_to_parent:'سود قابل انتساب به مالکان شرکت اصلی',operating_cash_flow:'جریان نقد عملیاتی',capital_expenditures_ppe:'مخارج سرمایه‌ای دارایی‌های مشهود',free_cash_flow:'جریان نقد آزاد پس از مخارج سرمایه‌ای مشهود',weighted_average_shares:'میانگین موزون سهام'};
   const stockLabels={beginning_total_assets:'دارایی کل ابتدای دوره',total_assets:'دارایی کل',total_liabilities:'بدهی کل',equity:'حقوق مالکانه',equity_attributable_to_parent:'حقوق مالکانه مالکان شرکت اصلی',current_assets:'دارایی جاری',current_liabilities:'بدهی جاری',inventories:'موجودی کالا',prepaid_expenses:'پیش‌پرداخت‌ها',cash_and_cash_equivalents:'نقد و معادل نقد',shares_outstanding:'تعداد سهام'};
   const lines=['نماد: '+result.symbol+' | مبنا: '+result.statementBasis+' | واحد ورودی: '+result.unit,
    'گزارش‌های معتبر از نظر ساختار و ردیابی: '+fmt(result.periods.length),
    'مقایسه فقط با دوره متناظر سال قبل و طول دوره مشابه انجام می‌شود؛ مقایسه فصلی متوالی از داده‌های تجمعی ساخته نمی‌شود.'];
   for(const comparison of result.comparisons){
    if(comparison.status==='YEAR_OVER_YEAR_MATCHED_PERIODS'){
     const changes=Object.entries(comparison.flowChanges).filter(([,v])=>v.status==='READY_FOR_REVIEW')
      .map(([k,v])=>labels[k]+' '+(v.changePct===null?'درصد تغییر نامعتبر؛ تغییر ریالی '+fmt(v.absoluteChange):fmt(v.changePct)+'٪')).join(' | ');
     const stocks=Object.entries(comparison.balanceSheetChanges).filter(([,v])=>v.status==='READY_FOR_REVIEW')
      .map(([k,v])=>stockLabels[k]+' '+(v.changePct===null?'تغییر مطلق '+fmt(v.absoluteChange):fmt(v.changePct)+'٪')).join(' | ');
     const ratioLabels={accrualsToAverageAssetsPct:'اقلام تعهدی به متوسط دارایی‌ها',freeCashFlowToNetIncomePct:'جریان نقد آزاد به سود خالص',freeCashFlowMarginPct:'حاشیه جریان نقد آزاد',operatingMarginPct:'حاشیه عملیاتی',netMarginPct:'حاشیه خالص',roePct:'بازده حقوق مالکانه',roaPct:'بازده دارایی‌ها'};
     const ratios=Object.entries(comparison.ratioChanges).filter(([,v])=>v.status==='READY_FOR_REVIEW')
      .map(([k,v])=>(ratioLabels[k]||k)+': '+(v.unit==='PERCENTAGE_POINTS'?fmt(v.change)+' واحد درصد':fmt(v.change))).join(' | ');
     lines.push(comparison.periodStart+' تا '+comparison.periodEnd+' در مقایسه با '+comparison.comparedTo.periodStart+' تا '+comparison.comparedTo.periodEnd+': '+(changes||'اقلام جریانی قابل مقایسه ارائه نشده‌اند.')+(stocks?' | تغییر ترازنامه: '+stocks:'')+(ratios?' | تغییر نسبت‌ها: '+ratios:''));
     const dupont=comparison.dupontChanges;
     if(dupont?.status==='READY_FOR_REVIEW'){
      const c=dupont.componentChanges||{},a=dupont.contributionsPctPoints||{};
      lines.push('تغییر عوامل دوپونت: حاشیه سود '+fmt(c.profitMarginPct.change)+' واحد درصد | گردش دارایی‌ها '+fmt(c.assetTurnover.change)+' | ضریب حقوق مالکانه '+fmt(c.equityMultiplier.change));
      lines.push('تخصیص متقارن تغییر ROE به روش Shapley (تجزیه ریاضی، نه رابطه علّی): اثر حاشیه سود '+fmt(a.profitMargin)+' واحد درصد | اثر گردش دارایی '+fmt(a.assetTurnover)+' واحد درصد | اثر ضریب حقوق مالکانه '+fmt(a.equityMultiplier)+' واحد درصد | تغییر ROE '+fmt(dupont.roeChangePctPoints)+' واحد درصد | کنترل جمع آثار: '+(dupont.contributionReconciles?'PASS':'FAIL'));
     }else if(dupont?.status)lines.push('تجزیه روند دوپونت ارائه نشد: '+(dupont.reason||dupont.status));
    }else lines.push(comparison.periodStart+' تا '+comparison.periodEnd+': مقایسه سال‌به‌سال انجام نشد ('+comparison.status+').');
   }
   for(const period of result.periods){
    const refs=(period.sources||[]).map(source=>{
     const location=Number.isInteger(source.page)?'صفحه '+fmt(source.page):
      'برگ '+source.sheetName+' '+source.labelCell+'/'+source.valueCell;
     return (labels[source.metric]||stockLabels[source.metric]||source.metric)+': '+source.row+' ('+location+')';
    });
    if(period.dupontAnalysis){
     const d=period.dupontAnalysis;
     lines.push('دوپونت دوره '+period.periodStart+' تا '+period.periodEnd+': '+d.status+' | حاشیه سود '+(d.profitMarginPct==null?'ناموجود':fmt(d.profitMarginPct)+'٪')+' | گردش دارایی '+(d.assetTurnover==null?'ناموجود':fmt(d.assetTurnover))+' | ضریب حقوق مالکانه '+(d.equityMultiplier==null?'ناموجود':fmt(d.equityMultiplier))+' | ROE '+(d.roePct==null?'ناموجود':fmt(d.roePct)+'٪')+(d.missingInputs?.length?' | اقلام مفقود: '+d.missingInputs.join('، '):''));
    }
    if(refs.length)lines.push('ردیابی منابع '+period.periodStart+' تا '+period.periodEnd+': '+refs.join('؛ '));
   }
   lines.push('محدودیت: نتیجه صرفاً محاسبه توصیفی بر پایه ورودی کاربر است؛ اصالت کدال یا صحت ارقام مستقل احراز نشده و هیچ رتبه‌بندی، ارزش‌گذاری یا سیگنال خرید/فروش تولید نمی‌شود.');
   trendStatus.textContent='تحلیل روند آماده بررسی است؛ '+fmt(result.comparisons.filter(x=>x.status==='YEAR_OVER_YEAR_MATCHED_PERIODS').length)+' مقایسه هم‌دوره سال‌به‌سال معتبر.';
   trendDetail.textContent=lines.join('\n');
  }catch(e){if(revision!==fundamentalTrendRevision)return;trendStatus.textContent='تحلیل روند انجام نشد: '+e.message;trendDetail.textContent='هیچ داده‌ای ذخیره یا ارسال نشد.';}
 }
 function invalidateFundamentalTrend(message){
  fundamentalTrendRevision++;
  if(trendStatus)trendStatus.textContent=message;
  if(trendDetail)trendDetail.textContent='';
 }
 function invalidateFundamentalReview(message){
  fundamentalRevision++;fundamentalReviews.clear();lastFundamentalReviewSymbol=null;
  clearDebtStressResult('شواهد بنیادی تغییر کرد؛ نتیجه آزمون تنش قبلی باطل شد.');
  if(fundamentalStatus)fundamentalStatus.textContent=message;
  if(fundamentalDetail)fundamentalDetail.textContent='';
  if(reports.length)showDetail();
 }
 debtDocButton?.addEventListener('click',runDebtDocumentExtraction);
 debtDocDownload?.addEventListener('click',downloadDebtDocumentCandidates);
 $('codalOriginalFileV138')?.addEventListener('change',()=>invalidateDebtDocument());
 debtStressFile?.addEventListener('change',()=>{if(debtStressAttestation)debtStressAttestation.checked=false;clearDebtStressResult('فایل سناریو تغییر کرد؛ تأیید قبلی برداشته شد و تحلیل دوباره لازم است.');});
 debtStressAttestation?.addEventListener('change',()=>{if(!debtStressAttestation.checked)clearDebtStressResult('تأیید مفروضات آزمون تنش برداشته شد؛ نتیجه قبلی باطل است.');});
 debtStressRun?.addEventListener('click',runDebtStressReview);
 select?.addEventListener('change',()=>clearDebtStressResult('نماد انتخابی تغییر کرد؛ برای جلوگیری از نمایش نتیجه نماد دیگر، آزمون تنش پاک شد.'));
 fundamentalFile?.addEventListener('change',()=>{if(debtRiskAttestation)debtRiskAttestation.checked=false;invalidateFundamentalReview('فایل شواهد تغییر کرد؛ بررسی قبلی باطل شد و اجرای مجدد لازم است.');});
 debtRiskFile?.addEventListener('change',()=>{if(debtRiskAttestation)debtRiskAttestation.checked=false;invalidateFundamentalReview('فایل تکمیلی ریسک بدهی تغییر کرد؛ تأیید آن برداشته شد و بررسی قبلی باطل شد.');});
 debtRiskAttestation?.addEventListener('change',()=>{if(!debtRiskAttestation.checked)invalidateFundamentalReview('تأیید شواهد تکمیلی سررسید و تعهدات برداشته شد؛ تحلیل قبلی باطل است.');});
 $('fundamentalCapitalActionsV150')?.addEventListener('input',()=>invalidateFundamentalReview('آرایه رویدادهای سرمایه تغییر کرد؛ بررسی قبلی باطل شد و اجرای مجدد لازم است.'));
  $('fundamentalValuationSharesV150')?.addEventListener('input',()=>invalidateFundamentalReview('مبنای تاریخ‌دار تعداد سهام تغییر کرد؛ بررسی قبلی باطل شد.'));
 attestation?.addEventListener('change',()=>{if(!attestation.checked)invalidateFundamentalReview('تأیید اصل اسناد برداشته شد؛ دروازه بنیادی مسدود است.');});
 trendFile?.addEventListener('change',()=>{if(trendAttestation)trendAttestation.checked=false;invalidateFundamentalTrend('فایل گزارش‌های چنددوره‌ای تغییر کرد؛ تأیید اصل گزارش‌ها برداشته شد و تحلیل قبلی باطل شد.');});
 trendAttestation?.addEventListener('change',()=>{if(!trendAttestation.checked)invalidateFundamentalTrend('تأیید اصل همه گزارش‌ها برداشته شد؛ تحلیل روند باطل است.');});
 $('fundamentalTrendReviewRunV151')?.addEventListener('click',runFundamentalTrendReview);
 select?.addEventListener('change',()=>invalidateFundamentalTrend('نماد انتخابی تغییر کرد؛ برای جلوگیری از نمایش نتیجه نماد قبلی، تحلیل روند پاک شد.'));
 $('fundamentalReviewRunV150')?.addEventListener('click',runFundamentalReview);
 $('fundamentalReviewClearV150')?.addEventListener('click',clearFundamentalReview);
 $('decisionRunV129').addEventListener('click',run);select.addEventListener('change',showDetail);$('decisionSizeV129').addEventListener('click',()=>{const r=reports.find(x=>x.symbol===select.value),out=$('decisionSizeResultV129');if(!r||r.code!=='ENTRY_CANDIDATE'||r.stop===null){out.textContent='محاسبه حجم فقط برای نامزد ورود با حد ضرر معتبر فعال است؛ ابتدا شروط ورود را بررسی کنید.';return;}try{const capital=Number($('decisionCapitalV129').value),riskPercent=Number($('decisionRiskV129').value),x=window.SahambanDecisionV129.sizePosition({capital,riskPercent,entry:r.last,stop:r.stop});out.textContent='بودجه ریسک: '+fmt(x.riskBudget)+' ریال | حداکثر تعداد قابل تأمین از سرمایه و بودجه ریسک: '+fmt(x.quantity)+' سهم | ارزش خرید نظری: '+fmt(x.estimatedCost)+' ریال | زیان نظری تا حد ضرر: '+fmt(x.maxLoss)+' ریال | محدودکننده: '+(x.limitedBy==='BOTH_LIMITS'?'سرمایه و بودجه ریسک به‌طور هم‌زمان':x.limitedBy==='AVAILABLE_CASH'?'سرمایه در دسترس':'بودجه ریسک')+'. این محاسبه پیش از کارمزد است و لغزش، صف و محدودیت نقدشوندگی لحاظ نشده‌اند؛ خرید خودکار انجام نمی‌شود.';}catch(e){out.textContent=e.message;}});
 window.addEventListener('sahamban:three-mode-price-history-v163',e=>{const a=e?.detail?.quotes;if(Array.isArray(a)){fundamentalRevision++;quotes=a;reports=[];fundamentalReviews.clear();lastFundamentalReviewSymbol=null;clearDebtStressResult('داده بازار جدید دریافت شد؛ آزمون تنش قبلی باطل شد.');if(debtStressFile)debtStressFile.value='';if(debtStressAttestation)debtStressAttestation.checked=false;blockedReports=[];
  const sizeResult=$('decisionSizeResultV129');if(sizeResult)sizeResult.textContent='داده جدید دریافت شد؛ محاسبه قبلی معتبر نیست.';
  const evidenceFile=$('fundamentalEvidenceFileV150');if(evidenceFile)evidenceFile.value='';
  const debtRiskEvidenceFile=$('fundamentalDebtRiskEvidenceFileV1');if(debtRiskEvidenceFile)debtRiskEvidenceFile.value='';
  const debtRiskEvidenceAttestation=$('fundamentalDebtRiskAttestationV1');if(debtRiskEvidenceAttestation)debtRiskEvidenceAttestation.checked=false;
  const evidenceAttestation=$('fundamentalOriginalAttestationV150');if(evidenceAttestation)evidenceAttestation.checked=false;
  const capitalInput=$('fundamentalCapitalActionsV150');if(capitalInput)capitalInput.value='';
  const valuationInput=$('fundamentalValuationSharesV150');if(valuationInput)valuationInput.value='';
  table.replaceChildren();detail.replaceChildren();select.replaceChildren();summary.textContent='گزارش‌های قبلی با دریافت داده جدید پاک شدند؛ تحلیل مجدد لازم است.';if(exportButton)exportButton.disabled=true;status.textContent='تاریخچه سه‌حالته دریافت شد؛ مبنای قیمت هنوز با اسناد CODAL تأیید مستقل نشده است. تحلیل فقط در صورت وجود verifier معتبر مجاز خواهد بود.';}});
})();
