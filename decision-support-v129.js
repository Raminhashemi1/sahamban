'use strict';
/* v129 transparent decision-support rules. Verified daily closes only; no trading, prediction, storage or network. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;if(root)root.SahambanDecisionV129=api;})(typeof globalThis!=='undefined'?globalThis:null,function(){
 const validDate=s=>/^\d{8}$/.test(String(s||''))&&(()=>{const x=String(s),d=new Date(Date.UTC(+x.slice(0,4),+x.slice(4,6)-1,+x.slice(6,8)));return d.getUTCFullYear()===+x.slice(0,4)&&d.getUTCMonth()+1===+x.slice(4,6)&&d.getUTCDate()===+x.slice(6,8);})();
 const dayNumber=s=>Date.UTC(+s.slice(0,4),+s.slice(4,6)-1,+s.slice(6,8))/86400000;
 const normalizeSymbol=s=>String(s??'').replace(/[\s\u200c\u200e\u200f\ufeff]/g,'').replace(/ي/g,'ی').replace(/ك/g,'ک').toUpperCase();
 const sma=(a,n)=>a.slice(-n).reduce((x,y)=>x+y,0)/n;
 function requireHistoryPriceBasis(quote,verifier){
  // Production callers must inject only an app-owned verifier backed by an owner-approved trust policy.
  // A market-payload flag or a caller-supplied boolean is not an attestation.
  if(typeof verifier!=='function'){
   const error=new Error('مبنای قیمت (خام/تعدیل‌شده) تاریخچه برای این نماد با مرجع مستقل تأیید نشده است؛ امتیاز، نامزد ورود، حد ضرر و هدف تولید نشد.');
   error.code='DATA_BASIS_UNVERIFIED';throw error;
  }
  let verified=false;try{verified=verifier(quote)===true;}catch(_){verified=false;}
  if(!verified){const error=new Error('اعتبارسنجی مستقل مبنای قیمت تاریخچه ناموفق بود؛ خروجی تصمیم‌یار مسدود شد.');error.code='DATA_BASIS_UNVERIFIED';throw error;}
  return true;
 }
 function analyze(q,{today,maxAgeDays=7,verifyHistoryPriceBasis}={}){
  if(!q||typeof q.symbol!=='string'||!Array.isArray(q.history))throw new TypeError('نماد و تاریخچه معتبر لازم است.');
  requireHistoryPriceBasis(q,verifyHistoryPriceBasis);
  const raw=q.history.map(x=>({...x,date:String(x?.date||''),close:Number(x?.close),tradedValue:x?.tradedValue==null?null:Number(x.tradedValue)}));
  if(raw.some(x=>!validDate(x.date)||!Number.isFinite(x.close)||x.close<=0)||raw.some((x,i)=>i&&x.date<=raw[i-1].date))throw new RangeError('تاریخچه باید معتبر، یکتا و از قدیم به جدید مرتب باشد.');
  const tagged=raw.some(x=>Object.hasOwn(x,'tradeActivity'));
  const selection=tagged?globalThis.SahambanTechnicalV50?.selectTradingHistory?.(raw):{history:raw};
  if(!selection)throw new Error('اعتبارسنجی جلسات دارای معامله در دسترس نیست؛ سیگنال صادر نشد.');
  const h=selection.history;
  if(h.length<60)throw new RangeError(tagged?'برای تحلیل روند میان‌مدت حداقل ۶۰ جلسه دارای معامله لازم است؛ '+h.length+' از '+raw.length+' رکورد قابل استفاده است.':'برای تحلیل روند میان‌مدت حداقل ۶۰ قیمت پایانی معتبر لازم است.');
  if(!validDate(today))throw new RangeError('تاریخ مبنای بازار معتبر نیست.');
  const age=dayNumber(today)-dayNumber(h.at(-1).date);
  const lastDate=h.at(-1).date,rawDate=raw.at(-1).date,kind=tagged?'آخرین جلسه دارای معامله':'آخرین داده بازار';
  const dateLabel=date=>date.slice(0,4)+'/'+date.slice(4,6)+'/'+date.slice(6,8);
  const freshnessDetail=kind+': '+dateLabel(lastDate)+'؛ تاریخ مبنا: '+dateLabel(today)+'؛ آخرین رکورد خام: '+dateLabel(rawDate)+'؛ '+(tagged?'جلسات دارای معامله: '+h.length+' از '+raw.length+'؛ ':'');
  if(age<0)throw new RangeError(freshnessDetail+'تاریخ داده در آینده است ('+(-age)+' روز)؛ سیگنال صادر نشد.');
  if(age>maxAgeDays)throw new RangeError(freshnessDetail+'داده بیش از حد قدیمی است (سن داده: '+age+' روز؛ حداکثر مجاز: '+maxAgeDays+' روز)؛ سیگنال صادر نشد.');
  const closes=h.map(x=>x.close),ind=globalThis.SahambanTechnicalV50?.calculate(closes,{smaPeriod:20,rsiPeriod:14,macd:{fast:12,slow:26,signal:9}});
  if(!ind)throw new Error('کتابخانه اندیکاتورهای معتبر در دسترس نیست.');
  const last=closes.at(-1),s20=ind.sma.at(-1),s50=sma(closes,50),rsi=ind.rsi.at(-1),macd=ind.macd.macd.at(-1),hist=ind.macd.histogram.at(-1),prevHist=ind.macd.histogram.at(-2),momentum=(last/closes.at(-21)-1)*100,priorHigh=Math.max(...closes.slice(-21,-1)),priorLow=Math.min(...closes.slice(-21,-1));
  if([s20,s50,rsi,macd,hist,prevHist,momentum,priorHigh,priorLow].some(x=>!Number.isFinite(x)))throw new RangeError('برای محاسبه همه مؤلفه‌ها داده کافی وجود ندارد.');
  const trend=last>s20&&s20>s50,healthyRsi=rsi>=50&&rsi<=68,positiveMacd=hist>0&&hist>prevHist,positiveMomentum=momentum>0,breakout=last>priorHigh;
  const points={trend:trend?30:0,rsi:healthyRsi?15:0,macd:positiveMacd?25:0,momentum:positiveMomentum?15:0,breakout:breakout?15:0};
  const score=Object.values(points).reduce((a,b)=>a+b,0),broken20=last<priorLow,weakTrend=last<s20&&s20<s50,negativeMomentum=momentum<0,negativeMacd=hist<0&&hist<prevHist;
  let action='صبر و پایش',code='WAIT',reason='هنوز همه شروط ورود هم‌زمان برقرار نیستند.';
  if(broken20){action='بررسی فوری حد ضرر',code='RISK_EXIT',reason='قیمت پایانی زیر کمترین قیمت پایانی ۲۰ جلسه قبل بسته شده؛ حد ضرر و امکان خروج را بررسی کنید.';}
  else if(weakTrend&&negativeMomentum&&negativeMacd&&rsi<45){action='بررسی خروج / کاهش ریسک',code='EXIT_REVIEW',reason='روند، مومنتوم و MACD هم‌زمان ضعیف‌اند؛ خروج قطعی نیست و باید با حد ضرر و وضعیت موقعیت بررسی شود.';}
  else if(score>=80&&breakout&&!healthyRsi){action='صبر و پایش؛ شرط RSI برقرار نیست',code='WAIT',reason='با وجود امتیاز بالا و شکست سقف، RSI خارج از بازه ۵۰ تا ۶۸ است. ورود تا تأیید مجدد شروط بررسی نمی‌شود.';}
  else if(score>=80&&breakout&&healthyRsi){action='نامزد ورود؛ نیازمند تأیید',code='ENTRY_CANDIDATE',reason='امتیاز قواعد دست‌کم ۸۰ است و شکست سقف ۲۰ جلسه رخ داده؛ مؤلفه‌های موافق و مخالف پایین نمایش داده می‌شوند. این نامزد صرفاً نیازمند ارزیابی مستقل است، نه دستور خرید.';}
  else if(score<40){action='فعلاً عدم ورود',code='AVOID',reason='امتیاز شروط روند و مومنتوم پایین است؛ برای ورود عجله نکنید.';}
  const stop=priorLow,riskPerShare=last-stop,target=last+2*riskPerShare;
  const reasons=[['روند صعودی (قیمت بالاتر از SMA20 و SMA20 بالاتر از SMA50)',trend],['RSI در بازه ۵۰ تا ۶۸',healthyRsi],['MACD مثبت و رو به تقویت',positiveMacd],['بازده ۲۰ جلسه مثبت',positiveMomentum],['شکست سقف ۲۰ جلسه قبل',breakout]];
  return {symbol:q.symbol,marketDate:h.at(-1).date,ageDays:age,last,sma20:s20,sma50:s50,rsi,macd,hist,momentum,priorHigh,priorLow,score,points,action,code,reason,stop:stop<last?stop:null,target:stop<last?target:null,riskPerShare:stop<last?riskPerShare:null,reasons,priceBasis:q.priceBasisAttestation?.payload?.priceBasis??null,priceBasisAttestation:q.priceBasisAttestation??null};
 }
 function sizePosition({capital,riskPercent,entry,stop}){
  for(const [k,v] of Object.entries({capital,riskPercent,entry,stop}))
   if(!Number.isFinite(v)||v<=0)throw new RangeError('همه مقادیر باید مثبت و معتبر باشند.');
  if(!Number.isSafeInteger(capital)||!Number.isSafeInteger(entry)||!Number.isSafeInteger(stop))
   throw new RangeError('مبالغ ریالی باید عدد صحیح در محدوده دقت امن باشند.');
  if(riskPercent>5||stop>=entry)throw new RangeError('ریسک هر معامله باید حداکثر ۵٪ و حد ضرر کمتر از ورود باشد.');
  const riskPerShare=entry-stop,riskBudget=capital*riskPercent/100;
  const byRisk=Math.floor(riskBudget/riskPerShare),byCash=Math.floor(capital/entry);
  const quantity=Math.min(byRisk,byCash);
  if(!Number.isSafeInteger(quantity)||quantity<0)throw new RangeError('تعداد سهام خارج از محدوده امن است.');
  const estimatedCost=quantity*entry,estimatedLoss=quantity*riskPerShare;
  if(!Number.isSafeInteger(estimatedCost)||!Number.isSafeInteger(estimatedLoss))
   throw new RangeError('مبلغ یا ریسک محاسبه‌شده خارج از محدوده امن است.');
  return {riskBudget,quantity,maxLoss:estimatedLoss,estimatedCost,limitedBy:byCash===byRisk?'BOTH_LIMITS':byCash<byRisk?'AVAILABLE_CASH':'RISK_BUDGET'};
 }
 // A conditional, date-stamped interpretation of rule output, not an order.
 // No user holdings, brokerage access, execution or network calls.
 function decisionPlan(r,{fundamentalReview}={}){
  if(!r||!['ENTRY_CANDIDATE','WAIT','AVOID','EXIT_REVIEW','RISK_EXIT'].includes(r.code)||
    !validDate(r.marketDate)||!Number.isFinite(r.last)||r.last<=0||
    !Number.isFinite(r.priorHigh)||r.priorHigh<=0||
    !Number.isFinite(r.priorLow)||r.priorLow<=0)
   throw new TypeError('گزارش تحلیلی معتبر برای برنامه مشروط لازم است.');
  const common={symbol:r.symbol,asOf:r.marketDate,automaticTrade:false,
   dataStatus:'قیمت پایانی تاریخ ذکرشده؛ لزوماً قیمت لحظه‌ای یا قابل معامله نیست.',
   evidence:'این فقط ارزیابی قواعد تکنیکال است؛ اعتبار بنیادی و برتری آماری راهبرد جداگانه باید اثبات شود.'};
  if(r.code==='ENTRY_CANDIDATE'){
   const sameSymbol=normalizeSymbol(fundamentalReview?.symbol)===normalizeSymbol(r.symbol);
   const fundamentalReady=fundamentalReview?.status==='FUNDAMENTAL_REVIEW_READY'&&
    fundamentalReview.entryEligible===true&&sameSymbol&&fundamentalReview.financialEvidence==='READY_FOR_REVIEW'&&
    fundamentalReview.auditStatus==='AUDITED'&&fundamentalReview.epsStatus==='EPS_READY_FOR_REVIEW'&&
    Number.isFinite(fundamentalReview.epsRialPerShare)&&fundamentalReview.epsRialPerShare>0;
   if(!fundamentalReady)return {...common,decision:'NO_ACTION',
    when:'این فقط نامزد تکنیکال است. تا ارائه شواهد بنیادی حسابرسی‌شده، هم‌نماد و دارای EPS مثبت، بررسی ورود متوقف می‌ماند.',
    invalidation:'تطبیق نماد، دوره، اصل صورت مالی، مبنای تلفیقی/جداگانه و محاسبه EPS باید مستقل بررسی شوند؛ عبور از این دروازه به‌تنهایی به معنی ارزندگی نیست.',
    condition:'FUNDAMENTAL_EVIDENCE_REQUIRED',fundamentalGate:'BLOCKED'};
   if(!Number.isFinite(r.stop)||r.stop<=0||r.stop>=r.last)
    return {...common,decision:'NO_ACTION',when:'تا داشتن حد ریسک معتبر و بررسی شواهد مستقل هیچ ورودی مجاز نیست.',invalidation:'',condition:'NO_VALID_RISK_LEVEL'};
   return {...common,decision:'REVIEW_ENTRY',
    when:'فقط در صورت تأیید هویت نماد، تاریخ و قیمت تازه، نقدشوندگی و پابرجابودن شکست سقف '+r.priorHigh+' ریال در داده مستقل، ورود را بررسی کنید.',
    invalidation:'اگر مبنای روند نقض شود یا قیمت به زیر سطح ساختاری '+r.stop+' ریال برسد، فرضیه ورود باطل و خطر خروج باید دوباره بررسی شود.',
    condition:'VERIFY_FRESH_QUOTE_AND_LIQUIDITY',fundamentalGate:'PASSED_MINIMUM_SCREEN',
    fundamentalContext:{auditStatus:fundamentalReview.auditStatus,statementBasis:fundamentalReview.statementBasis,
     periodEnd:fundamentalReview.periodEnd,epsRialPerShare:fundamentalReview.epsRialPerShare,
     dpsStatus:fundamentalReview.dpsStatus??'NOT_PROVIDED'}};
  }
  if(r.code==='RISK_EXIT')return {...common,decision:'REVIEW_EXIT_URGENT',
   when:'قیمت پایانی در تاریخ گزارش به زیر کف ۲۰ جلسه قبل رسیده است؛ اگر سهم را دارید، ریسک خروج و امکان معامله را فوراً بررسی کنید.',
   invalidation:'خروج بدون دانستن قیمت خرید، اندازه موقعیت، نقدشوندگی و محدودیت‌های معاملاتی به‌طور خودکار توصیه نمی‌شود.',
   condition:'REVIEW_HOLDING_AND_EXECUTION'};
  if(r.code==='EXIT_REVIEW')return {...common,decision:'REVIEW_REDUCE',
   when:'ضعف هم‌زمان روند و مومنتوم هشدار بررسی کاهش ریسک است؛ بر اساس حد زیان و شواهد مستقل تصمیم بگیرید.',
   invalidation:'بدون داده معتبر از موقعیت واقعی کاربر نمی‌توان فروش مشخصی تعیین کرد.',
   condition:'REVIEW_HOLDING_AND_EXECUTION'};
  return {...common,decision:'NO_ACTION',
   when:r.code==='AVOID'?'با داده حاضر ورود تازه قابل دفاع نیست.':'شرایط لازم برای ورود یا خروج مشخص برقرار نیست؛ پایش کنید.',
   invalidation:'اگر شرایط بازار یا داده تغییر کرد، تحلیل جدید با تاریخ جدید لازم است.',
   condition:'WAIT_FOR_NEW_EVIDENCE'};
 }
 function exportAudit(reports,{generatedAt}={}){
  if(!Array.isArray(reports)||reports.length>100)throw new RangeError('تعداد گزارش‌ها خارج از محدوده مجاز است.');
  const stamp=String(generatedAt??'');
  if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/.test(stamp)||!Number.isFinite(Date.parse(stamp))||new Date(stamp).toISOString().slice(0,19)!==stamp.slice(0,19))
   throw new TypeError('زمان تولید گزارش معتبر نیست.');
  const results=reports.map(r=>{
   const plan=decisionPlan(r);
   if(typeof r.symbol!=='string'||r.symbol.length<1||r.symbol.length>35||
      !Number.isFinite(r.score)||r.score<0||r.score>100||
      !Array.isArray(r.reasons)||r.reasons.length!==5)
    throw new TypeError('ردیف گزارش تحلیلی معتبر نیست.');
   return {
    symbol:r.symbol,marketDate:r.marketDate,closingPriceRial:r.last,
    priceBasis:r.priceBasis??null,priceBasisAttestation:r.priceBasisAttestation??null,
    ruleScore:r.score,classification:r.code,description:r.reason,
    indicators:r.reasons.map(x=>({name:String(x[0]),satisfied:x[1]===true})),
    conditionalDecision:plan.decision,reviewCondition:plan.when,
    invalidation:plan.invalidation,requiresIndependentVerification:true,
    automatedOrder:false
   };
  });
  return {schema:'sahamban-decision-audit-v1',generatedAt:stamp,
   evidenceScope:'technical daily-close rule assessment; not an independent live quote, fundamental valuation or validated predictive recommendation',
   noTradingOrders:true,results};
 }
 return Object.freeze({analyze,sizePosition,decisionPlan,exportAudit,requireHistoryPriceBasis});
});
