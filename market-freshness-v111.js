'use strict';

(function attachMarketFreshness(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(root)root.SahambanMarketFreshnessV111=api;
})(typeof globalThis!=='undefined'?globalThis:this,function createMarketFreshness(){
 const TIME_ZONE='Asia/Tehran';
 const TRADING_WEEKDAYS=new Set(['Sat','Sun','Mon','Tue','Wed']);
 const SESSION_START_SECONDS=9*60*60;
 const LEGACY_SESSION_END_SECONDS=12*60*60+30*60;
 // TSE announced 09:00-13:00 continuous trading from 1405/10/08 (2026-12-29).
 // The 13:15-13:30 TAL phase is intentionally excluded from regular-session freshness.
 const EXTENDED_SESSION_EFFECTIVE_DATE='20261229';
 const EXTENDED_SESSION_END_SECONDS=13*60*60;

 function regularSessionEndSeconds(tehranDate){
  return String(tehranDate)>=EXTENDED_SESSION_EFFECTIVE_DATE
   ? EXTENDED_SESSION_END_SECONDS : LEGACY_SESSION_END_SECONDS;
 }
 function formatClockTime(seconds){
  return [Math.floor(seconds/3600),Math.floor(seconds/60)%60,seconds%60]
   .map(value=>String(value).padStart(2,'0')).join(':');
 }

 function tehranParts(value=new Date()){
  const instant=value instanceof Date?value:new Date(value);
  if(!Number.isFinite(instant.getTime()))throw new TypeError('Invalid timestamp');
  const parts=Object.fromEntries(new Intl.DateTimeFormat('en-US',{
   timeZone:TIME_ZONE,weekday:'short',year:'numeric',month:'2-digit',day:'2-digit',
   hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'
  }).formatToParts(instant).filter(part=>part.type!=='literal').map(part=>[part.type,part.value]));
  const date=parts.year+parts.month+parts.day;
  const hour=Number(parts.hour),minute=Number(parts.minute),second=Number(parts.second);
  return {date,weekday:parts.weekday,hour,minute,second,secondsOfDay:hour*3600+minute*60+second,
   time:[parts.hour,parts.minute,parts.second].join(':')};
 }

 function parseTradeTime(value){
  // Accept only primitive decimal HHMMSS values; never coerce objects or alternate numeric syntax.
  if(typeof value!=='number'&&(typeof value!=='string'||value.length<1||value.length>6||/[^0-9]/.test(value)))return null;
  const number=Number(value);
  if(!Number.isFinite(number)||number<0||!Number.isInteger(number))return null;
  const digits=String(number).padStart(6,'0');
  if(digits.length!==6)return null;
  const hour=Number(digits.slice(0,2)),minute=Number(digits.slice(2,4)),second=Number(digits.slice(4,6));
  if(hour>23||minute>59||second>59)return null;
  return {digits,hour,minute,second,secondsOfDay:hour*3600+minute*60+second,
   time:digits.slice(0,2)+':'+digits.slice(2,4)+':'+digits.slice(4,6)};
 }

 function classifyTehranQuoteFreshness({marketDate,lastTradeTime,now=new Date(),maxAgeMinutes=15}){
  if(!Number.isFinite(maxAgeMinutes)||maxAgeMinutes<0)throw new TypeError('maxAgeMinutes must be a non-negative number');
  const local=tehranParts(now);
  const sessionEndSeconds=regularSessionEndSeconds(local.date);
  const inRegularSession=TRADING_WEEKDAYS.has(local.weekday)&&
   local.secondsOfDay>=SESSION_START_SECONDS&&local.secondsOfDay<sessionEndSeconds;
  const base={marketDate:String(marketDate??''),tehranDate:local.date,tehranTime:local.time,
   regularSessionStartTime:formatClockTime(SESSION_START_SECONDS),
   regularSessionEndTime:formatClockTime(sessionEndSeconds),maxAgeMinutes};
  if(!inRegularSession)return {status:'UNVERIFIED_OUTSIDE_SESSION',reason:'outside_regular_tehran_trading_session',...base};
  if(String(marketDate??'')!==local.date)return {status:'UNVERIFIED_STALE_SESSION_DATE',reason:'quote_date_is_not_current_tehran_trading_date',...base};
  const trade=parseTradeTime(lastTradeTime);
  if(!trade)return {status:'UNVERIFIED_MISSING_TRADE_TIME',reason:'official_last_trade_time_missing_or_invalid',...base};
  if(trade.secondsOfDay<SESSION_START_SECONDS||trade.secondsOfDay>=sessionEndSeconds){
   return {status:'UNVERIFIED_TRADE_OUTSIDE_SESSION',reason:'last_trade_time_is_outside_regular_tehran_session',lastTradeTime:trade.time,...base};
  }
  const ageSeconds=local.secondsOfDay-trade.secondsOfDay;
  if(ageSeconds<0||ageSeconds>maxAgeMinutes*60)return {
   status:'UNVERIFIED_STALE_TRADE',reason:'last_trade_time_is_outside_freshness_window',
   ageMinutes:ageSeconds/60,lastTradeTime:trade.time,...base
  };
  return {status:'FRESH',reason:'current_session_quote_and_recent_trade_time_verified',
   ageMinutes:ageSeconds/60,lastTradeTime:trade.time,...base};
 }

 return {TIME_ZONE,tehranParts,parseTradeTime,classifyTehranQuoteFreshness};
});
