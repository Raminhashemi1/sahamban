'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const api=require('../local-backup-v148.js');
const broker={version:2,created:'2026-11-04',holdings:[{symbol:'فولاد',quantity:10,buy:1200.5,current:1350.5}]};
const risk={version:2,data:'فولاد,10,1200,1350,1100,1550',capital:'20000',riskCap:'5',stress:'10',concentration:'30'};
const watch=[{name:'فولاد',code:'12345678',stop:1100,target:1500}];
const alert={symbol:'فولاد',aStop:'1100',aTarget:'1550'};
function storage(pairs={}){
 const m=new Map(Object.entries(pairs));let failAt=0,attempts=0;
 return {getItem:k=>m.has(k)?m.get(k):null,
  setItem(k,v){attempts++;if(failAt&&attempts===failAt)throw Error('mock quota error');m.set(k,String(v));},
  removeItem:k=>m.delete(k),failOnNthWrite(n){failAt=n;attempts=0;},dump(){return Object.fromEntries(m);}};
}
test('exports exact allowlisted local holdings/risk/watch/alerts and leaves unknown keys untouched',()=>{
 const original=storage({
 'sahamban-broker-holdings-v1':JSON.stringify(broker),
 'sahamban-portfolio-local-v1':JSON.stringify(risk),
 'sahamban-watchlist-v6':JSON.stringify(watch),
 'sahamban-v1':JSON.stringify(alert),
 'some-third-party-token':'PRIVATE_NEVER_EXPORTED'
 });
 const snap=api.createSnapshot(original);
 assert.equal(snap.schema,1);assert.equal(snap.format,api.FORMAT);
 assert.deepEqual(Object.keys(snap.items),api.KEYS.filter(k=>original.getItem(k)!==null));
 assert.equal(JSON.stringify(snap).includes('PRIVATE_NEVER_EXPORTED'),false);
 assert.equal(snap.items['sahamban-broker-holdings-v1'],JSON.stringify(broker));
 assert.equal(snap.items['sahamban-portfolio-local-v1'],JSON.stringify(risk));
 const destination=storage({'unrelated':'keep','sahamban-broker-holdings-v1':JSON.stringify({...broker,created:'old'})});
 assert.equal(api.restoreSnapshot(destination,snap),4);
 for(const [k,v] of Object.entries(snap.items))assert.equal(destination.getItem(k),v);
 assert.equal(destination.getItem('unrelated'),'keep');
});
test('refuses tampered backup schema, unexpected keys and invalid financial values before writing',()=>{
 const original=storage({'sahamban-v1':JSON.stringify(alert)}),base=api.createSnapshot(original);
 for(const corrupt of [
  {...base,schema:99},{...base,format:'not-sahamban'},
  {...base,items:{...base.items,password:'secret'}},
  {...base,items:{'sahamban-broker-holdings-v1':JSON.stringify({...broker,holdings:[{symbol:'فولاد',quantity:0,buy:12,current:20}]})}},
  {...base,items:{'sahamban-portfolio-local-v1':JSON.stringify({...risk,data:'فولاد,0,1200,1350,1100,1550'})}},
  {...base,items:{'sahamban-watchlist-v6':JSON.stringify([...watch,...watch])}}
 ]){
  const dest=storage({'existing':'untouched'});
  assert.throws(()=>api.restoreSnapshot(dest,corrupt));
  assert.deepEqual(dest.dump(),{'existing':'untouched'});
 }
});
test('rollback restores all previous values on storage quota failure without partial data',()=>{
 const original=storage({'sahamban-v1':JSON.stringify(alert),'sahamban-watchlist-v6':JSON.stringify(watch)});
 const snap=api.createSnapshot(original);
 const dest=storage({'sahamban-v1':'OLD','sahamban-watchlist-v6':'OLD_WATCH','third-party':'untouched'});
 const before=dest.dump();
 dest.failOnNthWrite(2);
 assert.throws(()=>api.restoreSnapshot(dest,snap),/بازیابی انجام نشد/);
 assert.deepEqual(dest.dump(),before);
});
test('legacy broker and portfolio data are accepted without silent schema migration or mutation',()=>{
 const legacyBroker={version:1,holdings:[{symbol:'فولاد',quantity:3,buy:100,current:110}]};
 const legacyRisk={...risk,version:1,data:'فولاد,10,120,135,110,155'};
 const store=storage({'sahamban-broker-holdings-v1':JSON.stringify(legacyBroker),
  'sahamban-portfolio-local-v1':JSON.stringify(legacyRisk)});
 const snapshot=api.createSnapshot(store);
 assert.equal(api.restoreSnapshot(storage(),snapshot),2);
 assert.equal(snapshot.items['sahamban-broker-holdings-v1'],JSON.stringify(legacyBroker));
 assert.equal(snapshot.items['sahamban-portfolio-local-v1'],JSON.stringify(legacyRisk));
});
test('rejects unsupported overlong or corrupt local settings rather than generating misleading backups',()=>{
 for(const [key,raw] of [
  ['sahamban-broker-holdings-v1','{"version":3,"holdings":[]}'],
  ['sahamban-v1','"wrong schema"'],
  ['sahamban-watchlist-v6','[{"name":"bad","code":"x","stop":1,"target":2}]'],
  ['sahamban-portfolio-local-v1',JSON.stringify({...risk,riskCap:'500'})]
 ])assert.throws(()=>api.createSnapshot(storage({[key]:raw})));
});

test('accepts valid Persian-number portfolio snapshots without editing source bytes',()=>{
 const risk={version:2,data:'فولاد,۱۰,۱۲۰۰,۱۳۵۰,۱۱۰۰,۱۵۵۰',
  capital:'۲۰۰۰۰',riskCap:'۵',stress:'۱۰',concentration:'۳۰'};
 const raw=JSON.stringify(risk),snap=api.createSnapshot(storage({'sahamban-portfolio-local-v1':raw}));
 assert.equal(snap.items['sahamban-portfolio-local-v1'],raw);
 const target=storage();api.restoreSnapshot(target,snap);
 assert.equal(target.getItem('sahamban-portfolio-local-v1'),raw);
});
test('rejects risk totals that would exceed safe monetary arithmetic bounds',()=>{
 const oversized={version:2,data:'فولاد,9007199254740991,100,110,90,130',
  capital:'',riskCap:'5',stress:'10',concentration:'30'};
 assert.throws(()=>api.createSnapshot(storage({'sahamban-portfolio-local-v1':JSON.stringify(oversized)})));
});
test('web HTML and service worker use the same locally cached backup module',()=>{
 const fs=require('node:fs');
 const html=fs.readFileSync('index.html','utf8');
 const sw=fs.readFileSync('sw.js','utf8');
 assert.match(html,/id="sb148LocalBackup"/);
 for(const id of ['sb148Export','sb148File','sb148Restore','sb148Status'])assert.ok(html.includes('id="'+id+'"'));
 const htmlBackupVersion=html.match(/local-backup-v148\.js\?v=([0-9.]+)/);
 const swBackupVersion=sw.match(/local-backup-v148\.js\?v=([0-9.]+)/);
 assert.ok(htmlBackupVersion,'HTML must load the local backup module');
 assert.ok(swBackupVersion,'service worker must cache the local backup module');
 assert.equal(htmlBackupVersion[1],swBackupVersion[1],'HTML and service worker must use the same backup module version');
 assert.match(html,/رمزگذاری نشده/);
});

function uiHarness(initial={},nativeBridge=null){
 const state=storage(initial),nodes=new Map(),confirms=[];
 const element=id=>{if(!nodes.has(id))nodes.set(id,{id,textContent:'',disabled:id==='sb148Restore',files:[],
  actions:{},addEventListener(name,cb){this.actions[name]=cb;}});return nodes.get(id);};
 const fakeWin={
  document:{getElementById:element},
  localStorage:state,
  ...(nativeBridge?{sahambanNativeBackup:nativeBridge}:{}),
  confirm(message){confirms.push(message);return true;}
 };
 api.mount(fakeWin);
 return {state,element,confirms,fakeWin,fire:(id,kind='click')=>element(id).actions[kind]()};
}
test('UI requires validated preview and explicit user consent before local restore',async()=>{
 const live=JSON.stringify(alert),newAlert=JSON.stringify({...alert,symbol:'مخابرات'});
 const h=uiHarness({'sahamban-v1':live});
 const snap={format:api.FORMAT,schema:api.SCHEMA,items:{'sahamban-v1':newAlert}};
 assert.equal(h.element('sb148Restore').disabled,true);
 h.element('sb148File').files=[{size:100,text:async()=>JSON.stringify(snap)}];
 await h.fire('sb148File','change');
 assert.equal(h.state.getItem('sahamban-v1'),live);
 assert.equal(h.element('sb148Restore').disabled,false);
 assert.match(h.element('sb148Status').textContent,/هنوز جایگزین نشده/);
 h.fakeWin.confirm=()=>false;
 h.fire('sb148Restore');
 assert.equal(h.state.getItem('sahamban-v1'),live);
 assert.match(h.element('sb148Status').textContent,/لغو شد/);
 h.element('sb148File').files=[{size:100,text:async()=>JSON.stringify(snap)}];
 await h.fire('sb148File','change');
 h.fakeWin.confirm=()=>true;
 h.fire('sb148Restore');
 assert.equal(h.state.getItem('sahamban-v1'),newAlert);
 assert.match(h.element('sb148Status').textContent,/بازیابی شد/);
});
test('UI ignores stale backup file and rejects malformed backup before enabling restore',async()=>{
 const h=uiHarness(),old={};old.promise=new Promise(resolve=>{old.resolve=resolve;});
 h.element('sb148File').files=[{size:100,text:()=>old.promise}];
 const first=h.fire('sb148File','change');
 h.element('sb148File').files=[{size:100,text:async()=>JSON.stringify({format:api.FORMAT,schema:99,items:{}})}];
 await h.fire('sb148File','change');
 assert.equal(h.element('sb148Restore').disabled,true);
 old.resolve(JSON.stringify({format:api.FORMAT,schema:api.SCHEMA,items:{'sahamban-v1':JSON.stringify(alert)}}));
 await first;
 assert.equal(h.element('sb148Restore').disabled,true);
 assert.match(h.element('sb148Status').textContent,/پذیرفته نشد/);
});

test('rolls back failing key when storage writes new bytes and then throws',()=>{
 const original=storage({'sahamban-v1':JSON.stringify(alert),'sahamban-watchlist-v6':JSON.stringify(watch)});
 const snapshot=api.createSnapshot(original);
 const destination=storage({'sahamban-v1':'ORIGINAL_ALERT','sahamban-watchlist-v6':'ORIGINAL_WATCH','unrelated':'preserve'});
 const prior=destination.dump();
 const normalSet=destination.setItem.bind(destination);
 let calls=0;
 destination.setItem=(key,value)=>{
  normalSet(key,value);
  if(++calls===2)throw Error('write completed but wrapper threw');
 };
 assert.throws(()=>api.restoreSnapshot(destination,snapshot),/بازیابی انجام نشد/);
 assert.deepEqual(destination.dump(),prior);
});
test('detects and reports rollback failure instead of claiming atomic success',()=>{
 const snapshot=api.createSnapshot(storage({'sahamban-v1':JSON.stringify(alert)}));
 const destination=storage({'sahamban-v1':'BEFORE'});
 destination.setItem=()=>{throw Error('write denied');};
 assert.throws(()=>api.restoreSnapshot(destination,snapshot),/بازگردانی خودکار موفق نشد/);
 assert.equal(destination.getItem('sahamban-v1'),'BEFORE');
});
test('rejects oversized direct backup objects before mutating storage',()=>{
 const snapshot={format:api.FORMAT,schema:api.SCHEMA,items:{'sahamban-v1':JSON.stringify(alert)},
  extra:'X'.repeat(270000)};
 const destination=storage({'sahamban-v1':'UNCHANGED'});
 assert.throws(()=>api.restoreSnapshot(destination,snapshot),/از حد مجاز بزرگ‌تر است/);
 assert.equal(destination.getItem('sahamban-v1'),'UNCHANGED');
});

test('Android WebView export uses the native save picker bridge and reports completion',()=>{
 const sent=[],listeners={};
 const bridge={
  postMessage(raw){sent.push(JSON.parse(raw));},
  addEventListener(name,callback){listeners[name]=callback;}
 };
 const h=uiHarness({'sahamban-v1':JSON.stringify(alert)},bridge);
 h.fire('sb148Export');
 assert.equal(sent.length,1);
 assert.equal(sent[0].type,'save-local-backup');
 assert.match(sent[0].filename,/^sahamban-local-backup-v1-\d{8}T\d{6}Z\.json$/);
 assert.equal(sent[0].mimeType,'application/json');
 const exported=JSON.parse(sent[0].content);
 assert.equal(exported.format,api.FORMAT);
 assert.equal(exported.items['sahamban-v1'],JSON.stringify(alert));
 assert.match(h.element('sb148Status').textContent,/درخواست ذخیره به Android ارسال شد/);
 listeners.message({data:JSON.stringify({type:'save-result',status:'saved'})});
 assert.match(h.element('sb148Status').textContent,/با موفقیت/);
});

test('Android native export cancellation, failure, unavailable and denial are never reported as saved',()=>{
 const statuses=['cancelled','failed','unavailable','denied','invalid','busy'];
 for(const status of statuses){
  const listeners={},sent=[];
  const bridge={postMessage(raw){sent.push(JSON.parse(raw));},addEventListener(name,fn){listeners[name]=fn;}};
  const h=uiHarness({'sahamban-v1':JSON.stringify(alert)},bridge);
  h.fire('sb148Export');
  listeners.message({data:JSON.stringify({type:'save-result',status})});
  assert.doesNotMatch(h.element('sb148Status').textContent,/با موفقیت/);
  assert.equal(h.state.getItem('sahamban-v1'),JSON.stringify(alert));
  assert.equal(sent.length,1);
 }
});

test('Android native export request contains only the allowlisted snapshot and a unique timestamped filename',()=>{
 const listeners={},sent=[];
 const bridge={postMessage(raw){sent.push(JSON.parse(raw));},addEventListener(name,fn){listeners[name]=fn;}};
 const privateValue='DO_NOT_EXPORT_TOKEN_987';
 const h=uiHarness({'sahamban-v1':JSON.stringify(alert),'third-party-secret':privateValue},bridge);
 h.fire('sb148Export');
 assert.equal(sent.length,1);
 assert.deepEqual(Object.keys(sent[0]).sort(),['content','filename','mimeType','type'].sort());
 assert.match(sent[0].filename,/^sahamban-local-backup-v1-\d{8}T\d{6}Z\.json$/);
 assert.equal(sent[0].mimeType,'application/json');
 assert.equal(JSON.stringify(sent[0]).includes(privateValue),false);
 assert.deepEqual(Object.keys(JSON.parse(sent[0].content).items),['sahamban-v1']);
 assert.equal(h.state.getItem('third-party-secret'),privateValue);
});


test('native export reports broker holdings presence and includes stored broker data',()=>{
 const sent=[],listeners={};
 const bridge={postMessage(raw){sent.push(JSON.parse(raw));},addEventListener(name,fn){listeners[name]=fn;}};
 const broker={version:2,created:'2026-11-29',holdings:[{symbol:'فولاد',quantity:2,buy:100,current:110}]};
 const h=uiHarness({'sahamban-broker-holdings-v1':JSON.stringify(broker),'sahamban-v1':JSON.stringify(alert)},bridge);
 h.fire('sb148Export');
 const payload=JSON.parse(sent[0].content);
 assert.equal(payload.items['sahamban-broker-holdings-v1'],JSON.stringify(broker));
 assert.match(h.element('sb148Status').textContent,/دارایی کارگزاری: در فایل موجود است/);
 assert.match(sent[0].filename,/^sahamban-local-backup-v1-\d{8}T\d{6}Z\.json$/);
});

test('native export explicitly warns when broker holdings are absent from this WebView storage',()=>{
 const sent=[],listeners={};
 const bridge={postMessage(raw){sent.push(JSON.parse(raw));},addEventListener(name,fn){listeners[name]=fn;}};
 const h=uiHarness({'sahamban-v1':JSON.stringify(alert)},bridge);
 h.fire('sb148Export');
 assert.match(h.element('sb148Status').textContent,/دارایی کارگزاری: در حافظه این صفحه پیدا نشد/);
});

test('oversized selected backup reports measured size and refuses before parsing or changing storage',async()=>{
 const h=uiHarness({'sahamban-v1':JSON.stringify(alert)});
 let parsed=false;
 h.element('sb148File').files=[{size:757*1024,text:async()=>{parsed=true;return '{}';}}];
 await h.fire('sb148File','change');
 assert.equal(parsed,false);
 assert.match(h.element('sb148Status').textContent,/757/);
 assert.match(h.element('sb148Status').textContent,/۲۵۶/);
 assert.match(h.element('sb148Status').textContent,/هیچ داده‌ای تغییر نکرد/);
 assert.equal(h.state.getItem('sahamban-v1'),JSON.stringify(alert));
 assert.equal(h.element('sb148Restore').disabled,true);
});
