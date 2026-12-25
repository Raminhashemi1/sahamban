'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const test=require('node:test');

const source=fs.readFileSync(path.resolve(__dirname,'../app.js'),'utf8');
const start=source.indexOf("$('watchCheck').addEventListener('click',async()=>{");
const end=source.indexOf("\n$('watchAutoStart')",start);
assert.ok(start>=0&&end>start,'manual check-all handler must exist');
const handler=source.slice(start,end);

function makeElement(){
 return {disabled:false,textContent:'',classList:{add(){},remove(){}},listeners:{},
  addEventListener(type,fn){this.listeners[type]=fn;}};
}
async function runCheck({items,prices,verification={},active=[]}){
 const elements=new Map();
 for(const id of ['watchCheck','watchAdd','watchReport','watchStatus'])elements.set(id,makeElement());
 items.forEach((_,i)=>elements.set('watch-result-'+i,makeElement()));
 const store=new Map([['sahamban-active-alerts-v1',JSON.stringify(active)]]);
 const calls=[],verified=[],spoken=[];
 const context={
  watchlist:items.map(x=>({...x})),watchBusy:false,watchSyncBusy:false,
  watchRender(){},
  watchHasConfiguredLimits(item){return Number.isFinite(item.stop)&&Number.isFinite(item.target)&&item.stop>0&&item.target>item.stop;},
  async tseFetch(url){
   calls.push(url);
   const code=url.split('/').pop(),result=prices[code];
   if(result instanceof Error)throw result;
   return {closingPriceInfo:{pClosing:result}};
  },
  async verifyWatchQuote(code,info,price){
   verified.push({code,price});
   return verification[code]||{ok:true,state:'VERIFIED',note:'synthetic verified quote'};
  },
  fmt:value=>String(value),
  speak:value=>spoken.push(value),
  localStorage:{
   getItem:key=>store.has(key)?store.get(key):null,
   setItem:(key,value)=>store.set(key,String(value))
  },
  $(id){if(!elements.has(id))elements.set(id,makeElement());return elements.get(id);}
 };
 vm.createContext(context);
 vm.runInContext(handler,context,{timeout:1000});
 const button=context.$('watchCheck');
 assert.equal(typeof button.listeners.click,'function');
 await button.listeners.click();
 return {context,elements,store,calls,verified,spoken};
}

test('manual check-all visits every symbol, isolates failures and never alerts without configured limits',async()=>{
 const items=[
  {name:'فولاد',code:'12345678',stop:90,target:120},
  {name:'فملی',code:'22345678',stop:90,target:120},
  {name:'نماد بدون حدود',code:'32345678',stop:null,target:null},
  {name:'نماد با خطا',code:'42345678',stop:90,target:120}
 ];
 const r=await runCheck({items,prices:{
  '12345678':80,'22345678':100,'32345678':110,'42345678':new Error('network down')
 }});
 assert.deepEqual(r.calls,items.map(x=>'/ClosingPrice/GetClosingPriceInfo/'+x.code));
 assert.deepEqual(r.verified.map(x=>x.code),['12345678','22345678']);
 assert.equal(r.spoken.length,1);
 assert.match(r.spoken[0],/فولاد/);
 assert.match(r.elements.get('watchReport').textContent,/قیمت‌های دریافت‌شده: 3/);
 assert.match(r.elements.get('watchReport').textContent,/هشدارهای تأییدشده: 1/);
 assert.match(r.elements.get('watchReport').textContent,/نمادهای در محدوده: 1/);
 assert.match(r.elements.get('watchReport').textContent,/نمادهای بدون حدود ریسک: 1/);
 assert.match(r.elements.get('watchReport').textContent,/درخواست‌های ناموفق: 1/);
 assert.match(r.elements.get('watchReport').textContent,/نماد بدون حدود/);
 assert.match(r.elements.get('watchReport').textContent,/network down/);
 assert.equal(r.context.watchBusy,false);
 assert.equal(r.elements.get('watchCheck').disabled,false);
 assert.equal(r.elements.get('watchAdd').disabled,false);
 const active=JSON.parse(r.store.get('sahamban-active-alerts-v1'));
 assert.ok(active.includes('12345678:low'));
 assert.ok(!active.includes('22345678:low'));
});

test('a threshold crossing with an unverified quote produces no alert and no speech',async()=>{
 const items=[{name:'فولاد',code:'12345678',stop:90,target:120}];
 const r=await runCheck({items,prices:{'12345678':80},verification:{
  '12345678':{ok:false,state:'UNVERIFIED',note:'identity mismatch'}
 }});
 assert.equal(r.spoken.length,0);
 assert.match(r.elements.get('watchReport').textContent,/هشدارهای تأییدشده: 0/);
 assert.match(r.elements.get('watchReport').textContent,/قیمت‌های دریافت‌شده ولی تأییدنشده/);
 assert.match(r.elements.get('watchReport').textContent,/identity mismatch/);
 assert.deepEqual(JSON.parse(r.store.get('sahamban-active-alerts-v1')),[]);
});

test('an already-active verified alert is reported but not spoken again',async()=>{
 const items=[{name:'فولاد',code:'12345678',stop:90,target:120}];
 const r=await runCheck({items,prices:{'12345678':80},active:['12345678:low']});
 assert.equal(r.spoken.length,0);
 assert.match(r.elements.get('watchReport').textContent,/هشدارهای تأییدشده: 1/);
 assert.deepEqual(JSON.parse(r.store.get('sahamban-active-alerts-v1')),['12345678:low']);
});

test('manual check-all is sequential and explicitly not a background notification service',()=>{
 assert.match(source,/for\(const \[i,x\] of watchlist\.entries\(\)\)/);
 assert.match(source,/setInterval\(\(\)=>\{if\(document\.visibilityState==='visible'&&!watchBusy\)/);
 assert.match(source,/نتیجه لحظه‌ای نیست و اعلان پس‌زمینه وجود ندارد/);
});
