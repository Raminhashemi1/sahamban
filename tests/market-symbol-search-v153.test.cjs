'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const test=require('node:test');

const source=fs.readFileSync(path.resolve(__dirname,'../app.js'),'utf8');
const searchStart=source.indexOf("$('marketSearch').addEventListener('click',async()=>{");
const inputStart=source.indexOf("$('marketSymbol').addEventListener('input',()=>{",searchStart);
const changeStart=source.indexOf("$('marketMatches').addEventListener('change',()=>{",inputStart);
assert.ok(searchStart>=0&&inputStart>searchStart&&changeStart>inputStart,'symbol search and input invalidation handlers must exist');
const searchHandler=source.slice(searchStart,inputStart);
const inputHandler=source.slice(inputStart,changeStart);

function element(value=''){
 return {value,textContent:'',selectedIndex:0,children:[],listeners:{},
  replaceChildren(){this.children=[];this.value='';this.selectedIndex=-1;},
  appendChild(option){this.children.push(option);},
  addEventListener(type,fn){this.listeners[type]=fn;}
 };
}
function harness({name='ونوین',records=[],error=null}={}){
 const els=new Map([
  ['marketSearch',element()],['marketSymbol',element(name)],['marketMatches',element()],
  ['marketCode',element('old-code')],['marketStatus',element()],['quoteStatus',element()]
 ]);
 const requests=[];
 const context={
  $:id=>els.get(id),
  tseStatus:message=>{els.get('marketStatus').textContent=message;},
  async tseFetch(url){
   requests.push(url);
   if(error)throw error;
   return {instrumentSearch:records};
  },
  document:{createElement:()=>({value:'',textContent:'',dataset:{}})},
  SahambanMarketDataQualityV1:{
   normalizeSymbol:value=>String(value??'').normalize('NFC').replace(/[يى]/g,'ی').replace(/ك/g,'ک').trim()
  },
  encodeURIComponent,Date,Map,Array,String,Number,Error
 };
 vm.createContext(context);
 vm.runInContext(searchHandler+inputHandler,context,{timeout:1000});
 return {els,requests,context,click:()=>els.get('marketSearch').listeners.click(),input:()=>els.get('marketSymbol').listeners.input()};
}

test('exact Persian/Arabic-normalized symbol selects one unique InsCode and deduplicates repeated records',async()=>{
 const h=harness({records:[
  {insCode:'12345678',lVal18AFC:'ونوين',lVal30:'شرکت نمونه'},
  {insCode:'12345678',lVal18AFC:'ونوین',lVal30:'تکراری'},
  {insCode:'0',lVal18AFC:'ونوین',lVal30:'شناسه sentinel'},
  {insCode:'22345678',lVal18AFC:'فولاد',lVal30:'شرکت فولاد'}
 ]});
 await h.click();
 assert.deepEqual(h.requests,['/Instrument/GetInstrumentSearch/%D9%88%D9%86%D9%88%DB%8C%D9%86']);
 assert.equal(h.els.get('marketMatches').children.length,1);
 assert.equal(h.els.get('marketMatches').value,'12345678');
 assert.equal(h.els.get('marketCode').value,'12345678');
 assert.match(h.els.get('marketStatus').textContent,/یک هویت دقیق و یکتا/);
});

test('multiple exact symbol identities require manual selection and never auto-select an InsCode',async()=>{
 const h=harness({name:'فولاد',records:[
  {insCode:'12345678',lVal18AFC:'فولاد',lVal30:'نماد اول'},
  {insCode:'22345678',lVal18AFC:'فولاد',lVal30:'نماد دوم'}
 ]});
 await h.click();
 assert.equal(h.els.get('marketMatches').children.length,2);
 assert.equal(h.els.get('marketMatches').selectedIndex,-1);
 assert.equal(h.els.get('marketCode').value,'');
 assert.match(h.els.get('marketStatus').textContent,/چند هویت دقیق/);
});

test('similar names are shown for manual selection but not treated as exact identity',async()=>{
 const h=harness({name:'فولاد',records:[
  {insCode:'12345678',lVal18AFC:'فولاد مبارکه',lVal30:'شرکت فولاد مبارکه'}
 ]});
 await h.click();
 assert.equal(h.els.get('marketMatches').children.length,1);
 assert.equal(h.els.get('marketMatches').selectedIndex,-1);
 assert.equal(h.els.get('marketCode').value,'');
 assert.match(h.els.get('marketStatus').textContent,/تطبیق دقیق نام پیدا نشد/);
 assert.match(h.els.get('marketStatus').textContent,/هیچ شناسه‌ای خودکار انتخاب نشد/);
});

test('sentinel, short and malformed InsCodes are discarded',async()=>{
 const h=harness({records:[
  {insCode:'0',lVal18AFC:'ونوین'},
  {insCode:'1234567',lVal18AFC:'ونوین'},
  {insCode:'not-a-code',lVal18AFC:'ونوین'}
 ]});
 await h.click();
 assert.equal(h.els.get('marketMatches').children.length,0);
 assert.equal(h.els.get('marketCode').value,'');
 assert.match(h.els.get('marketStatus').textContent,/نتایج دارای شناسه معتبر نبودند/);
});

test('editing the symbol invalidates the previously selected InsCode and quote status',()=>{
 const h=harness();
 h.els.get('marketCode').value='12345678';
 h.els.get('marketMatches').children.push({value:'12345678'});
 h.els.get('quoteStatus').textContent='قیمت قبلی';
 h.els.get('marketSymbol').value='فولاد';
 h.input();
 assert.equal(h.els.get('marketCode').value,'');
 assert.equal(h.els.get('marketMatches').children.length,0);
 assert.match(h.els.get('marketStatus').textContent,/شناسه قبلی باطل شد/);
 assert.match(h.els.get('quoteStatus').textContent,/قیمت قبلی دیگر به این نماد منتسب نیست/);
});

test('network failure and overlong search names do not retain a previous identity',async()=>{
 const failed=harness({error:new Error('timeout')});
 await failed.click();
 assert.equal(failed.els.get('marketCode').value,'');
 assert.match(failed.els.get('marketStatus').textContent,/جست‌وجو ناموفق: timeout/);
 const long=harness({name:'ن'.repeat(51)});
 await long.click();
 assert.equal(long.requests.length,0);
 assert.match(long.els.get('marketStatus').textContent,/حداکثر ۵۰ نویسه/);
});
