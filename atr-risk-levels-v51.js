'use strict';
/* ATR(14) risk levels. Pure/local-only: consumes verified OHLC rows supplied by the user.
 * Rows must be oldest-first. No market data is fetched or fabricated. */
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(root)root.SahambanAtrRiskV51=api;
})(typeof globalThis!=='undefined'?globalThis:null,function(){
 function positive(value,label){
  const n=Number(value);
  if(!Number.isFinite(n)||n<=0)throw new RangeError(label+' باید عددی مثبت و معتبر باشد.');
  return n;
 }
 function atr(ohlc,period=14){
  if(!Number.isInteger(period)||period<2||period>100)throw new RangeError('دوره ATR نامعتبر است.');
  if(!Array.isArray(ohlc)||ohlc.length<period+1)throw new RangeError('برای ATR('+period+') حداقل '+(period+1)+' کندل روزانه لازم است.');
  const bars=ohlc.map((bar,i)=>{
   const high=positive(bar.high,'بیشینه کندل '+(i+1));
   const low=positive(bar.low,'کمینه کندل '+(i+1));
   const close=positive(bar.close,'قیمت پایانی کندل '+(i+1));
   if(high<low||close>high||close<low)throw new RangeError('دامنه OHLC کندل '+(i+1)+' ناسازگار است.');
   return {high,low,close};
  });
  const trs=[];
  for(let i=1;i<bars.length;i++){
   const b=bars[i],prev=bars[i-1].close;
   trs.push(Math.max(b.high-b.low,Math.abs(b.high-prev),Math.abs(b.low-prev)));
  }
  let value=trs.slice(0,period).reduce((a,b)=>a+b,0)/period;
  for(let i=period;i<trs.length;i++)value=((value*(period-1))+trs[i])/period;
  if(!Number.isFinite(value)||value<=0)throw new RangeError('ATR معتبر از تاریخچه محاسبه نشد.');
  return value;
 }
 function suggest(ohlc,entry,options={}){
  const period=options.period??14,multiple=options.stopMultiple??2,rewardRisk=options.rewardRisk??2;
  const buy=positive(entry,'قیمت خرید');
  if(!Number.isFinite(multiple)||multiple<=0||!Number.isFinite(rewardRisk)||rewardRisk<2)
   throw new RangeError('ضرایب ریسک باید معتبر باشند و نسبت سود به ریسک حداقل ۲ باشد.');
  const value=atr(ohlc,period),risk=value*multiple,stop=buy-risk,target=buy+(risk*rewardRisk);
  if(stop<=0)throw new RangeError('حد ضرر محاسباتی صفر یا منفی است؛ این نماد نیازمند بررسی دستی است.');
  return Object.freeze({period,atr:value,entry:buy,stop,target,stopMultiple:multiple,rewardRisk,method:'Wilder ATR(14); stop=entry-2*ATR; target=entry+4*ATR',requiresReview:true});
 }
 function parseCsv(text){
  if(typeof text!=='string'||text.length>2*1024*1024)throw new RangeError('فایل تاریخچه خالی یا بیش از حد بزرگ است.');
  const lines=text.replace(/^\uFEFF/,'').trim().split(/\r?\n/);
  if(lines.length<16)throw new RangeError('CSV باید سرستون و حداقل ۱۵ ردیف OHLC داشته باشد.');
  const split=line=>line.split(/[;,\t]/).map(x=>x.trim().replace(/^"|"$/g,''));
  const headers=split(lines[0]).map(x=>x.toLowerCase().replace(/[\s_\-]/g,''));
  const find=names=>headers.findIndex(h=>names.includes(h));
  const si=find(['symbol','ticker','نماد']),di=find(['date','تاریخ']),hi=find(['high','max','بیشینه','بالاترین']),li=find(['low','min','کمینه','پایینترین']),ci=find(['close','closing','قیمتپایانی','پایانی']);
  if([si,di,hi,li,ci].some(i=>i<0))throw new Error('ستون‌های لازم: symbol,date,high,low,close');
  const digit=s=>String(s).replace(/[۰-۹]/g,d=>String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d))).replace(/[٠-٩]/g,d=>String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))).replace(/٬/g,'').replace(/٫/g,'.');
  const groups=new Map();
  for(let i=1;i<lines.length;i++){
   const cells=split(lines[i]);if(cells.length<=Math.max(si,di,hi,li,ci))continue;
   const symbol=cells[si].trim(),date=cells[di].trim();
   if(!symbol||!/^\d{4}-\d{2}-\d{2}$/.test(digit(date)))throw new Error('تاریخ ردیف '+(i+1)+' باید به شکل YYYY-MM-DD باشد.');
   const bar={date:digit(date),high:Number(digit(cells[hi])),low:Number(digit(cells[li])),close:Number(digit(cells[ci]))};
   if(!groups.has(symbol))groups.set(symbol,[]);
   groups.get(symbol).push(bar);
  }
  for(const [symbol,bars] of groups){
   bars.sort((a,b)=>a.date.localeCompare(b.date));
   for(let i=1;i<bars.length;i++)if(bars[i].date===bars[i-1].date)throw new Error('تاریخ تکراری برای نماد '+symbol);
   atr(bars,14);
  }
  return groups;
 }
 return Object.freeze({atr,suggest,parseCsv});
});
