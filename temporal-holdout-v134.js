'use strict';
/* v134: fixed, chronological 60/40 holdout diagnostic of unchanged entry rules.
 * Never tunes model weights on training observations, never calls future closes
 * in signal generation, excludes trades crossing split boundary. Not a proof
 * of predictive skill or an investable strategy.
 */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;if(root)root.SahambanHoldoutV134=api;})(typeof globalThis!=='undefined'?globalThis:null,function(){
 const validDate=s=>/^\d{8}$/.test(s)&&(()=>{const d=new Date(Date.UTC(+s.slice(0,4),+s.slice(4,6)-1,+s.slice(6,8)));return d.toISOString().slice(0,10).replaceAll('-','')===s;})();
 // Wilson-score interval is a descriptive illustration of small-sample
 // uncertainty. Daily stock returns are NOT IID; this is not a calibrated
 // forecast, formal statistical significance, or proof of predictive power.
 const wilson95=(wins,n)=>{
  if(n===0)return {lowerPct:null,upperPct:null,method:'DESCRIPTIVE_WILSON_95_NON_IID_NOT_VALIDATED'};
  const z=1.96,z2=z*z,p=wins/n,denominator=1+z2/n,
   center=(p+z2/(2*n))/denominator,
   half=z*Math.sqrt((p*(1-p)+z2/(4*n))/n)/denominator;
  return {lowerPct:Math.max(0,(center-half)*100),
   upperPct:Math.min(100,(center+half)*100),
   method:'DESCRIPTIVE_WILSON_95_NON_IID_NOT_VALIDATED'};
 };
 const stats=(arr,costPct)=>{
  const n=arr.length,net=arr.map(x=>x.netReturnPct),gross=arr.map(x=>x.grossReturnPct),
   positive=net.filter(x=>x>0).length,stressCostPct=Math.min(5,costPct+1),
   stressNet=gross.map(x=>x-stressCostPct),mean=a=>n?a.reduce((x,y)=>x+y,0)/n:null;
  return {count:n,meanNetReturnPct:mean(net),meanGrossReturnPct:mean(gross),
   netPositivePct:n?positive/n*100:null,positiveRateUncertainty:wilson95(positive,n),
   adequateSample:n>=10,stressCostPct,stressMeanNetReturnPct:mean(stressNet),
   stressPositivePct:n?stressNet.filter(x=>x>0).length/n*100:null,
   evidenceStatus:n<10?'INSUFFICIENT_EVENTS':mean(net)<=0?'NONPOSITIVE_NET_RETURN':
    mean(stressNet)<=0?'FRAGILE_TO_COSTS':'DIAGNOSTIC_ONLY_NOT_VALIDATED'};
 };
 function evaluate(quote,{holdingDays=10,costPct=1,trainingShare=.6,verifyHistoryPriceBasis}={}){
  if(holdingDays!==10||trainingShare!==.6)throw new RangeError('تقسیم زمانی ثابت ۶۰/۴۰ و افق ۱۰ جلسه قابل تغییر نیستند.');
  if(!Number.isFinite(costPct)||costPct<0||costPct>5)throw new RangeError('هزینه فرضی باید بین صفر تا ۵ درصد باشد.');
  if(!globalThis.SahambanDecisionV129?.analyze)throw new Error('موتور سیگنال در دسترس نیست.');
  if(!globalThis.SahambanDecisionV129?.requireHistoryPriceBasis)throw new Error('دروازه تأیید مبنای قیمت در دسترس نیست.');
  globalThis.SahambanDecisionV129.requireHistoryPriceBasis(quote,verifyHistoryPriceBasis);
  // The full source snapshot is attested once; only prefixes created below inherit this run-scoped capability.
  const verifiedPrefixes=new WeakSet();
  const raw=quote?.history;if(!Array.isArray(raw))throw new RangeError('برای جداسازی زمانی حداقل ۲۰۰ جلسه قیمت پایانی معتبر لازم است.');
  const rawDates=raw.map(x=>String(x?.date??'')),rawPrices=raw.map(x=>Number(x?.close));
  if(rawDates.some((d,i)=>!validDate(d)||(i&&d<=rawDates[i-1]))||rawPrices.some(p=>!Number.isFinite(p)||p<=0))throw new RangeError('داده تاریخی نامعتبر، تکراری یا نامرتب است.');
  const tagged=raw.some(x=>x&&Object.hasOwn(x,'tradeActivity'));
  const selection=tagged?globalThis.SahambanTechnicalV50?.selectTradingHistory?.(raw):{history:raw};
  if(!selection)throw new Error('اعتبارسنجی جلسات دارای معامله در دسترس نیست.');
  const h=selection.history;
  if(h.length<200)throw new RangeError('برای جداسازی زمانی حداقل ۲۰۰ جلسه قیمت پایانی معتبر'+(tagged?' دارای معامله':'')+' لازم است.');
  const dates=h.map(x=>String(x?.date??'')),prices=h.map(x=>Number(x?.close));
  const cut=Math.floor(h.length*trainingShare),training=[],holdout=[],excludedBoundary=[],evaluations={training:0,holdout:0};let skipped=0;
  const maxSignal=h.length-2-holdingDays;
  for(let i=59;i<=maxSignal;i++){
   const entryIndex=i+1,exitIndex=entryIndex+holdingDays;
   // Crossing-window exclusion prevents contaminating training outcomes with holdout prices.
   if(i<cut&&exitIndex>=cut){excludedBoundary.push(dates[i]);continue;}
   const phase=i<cut?'training':'holdout';
   let signal;try{const prefix={...quote,history:h.slice(0,i+1)};verifiedPrefixes.add(prefix);signal=globalThis.SahambanDecisionV129.analyze(prefix,{today:dates[i],maxAgeDays:0,verifyHistoryPriceBasis:candidate=>verifiedPrefixes.has(candidate)});}catch(e){skipped++;continue;}
   evaluations[phase]++;
   if(signal.code!=='ENTRY_CANDIDATE')continue;
   const gross=(prices[exitIndex]/prices[entryIndex]-1)*100,event={signalDate:dates[i],entryDate:dates[entryIndex],exitDate:dates[exitIndex],signalIndex:i,entryIndex,exitIndex,grossReturnPct:gross,netReturnPct:gross-costPct,phase};
   (phase==='training'?training:holdout).push(event);
   i=exitIndex-1;
  }
  // Passive same-symbol, same-horizon comparison on a FIXED grid of
  // non-overlapping windows; independent of whether the rule emits a signal.
  // It is not a market-index benchmark, nor matched for time in market.
  const passive=[];
  for(let entryIndex=cut+1;entryIndex+holdingDays<h.length;entryIndex+=holdingDays+1){
   const exitIndex=entryIndex+holdingDays,grossReturnPct=(prices[exitIndex]/prices[entryIndex]-1)*100;
   passive.push({entryDate:dates[entryIndex],exitDate:dates[exitIndex],entryIndex,exitIndex,grossReturnPct,netReturnPct:grossReturnPct-costPct});
  }
  const train=stats(training,costPct),test=stats(holdout,costPct),passiveStats=stats(passive,costPct);
  const comparison={method:'fixed-grid passive same-symbol 10-session windows in holdout; different market exposure; diagnostic only',
    ...passiveStats,events:passive,excessMeanNetReturnPct:test.count&&passiveStats.count?test.meanNetReturnPct-passiveStats.meanNetReturnPct:null};
  return {symbol:quote.symbol,historyCount:h.length,splitIndex:cut,splitDate:dates[cut],training:{...train,events:training,signalDaysEvaluated:evaluations.training},holdout:{...test,events:holdout,signalDaysEvaluated:evaluations.holdout},passiveComparison:comparison,skipped,embargoedSignalDays:excludedBoundary.length,costPct,holdingDays,validity:'fixed-rules temporal diagnostic only',sufficientToClaimSkill:false};
 }
 return Object.freeze({evaluate});
});
