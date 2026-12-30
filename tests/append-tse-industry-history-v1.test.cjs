'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const {
 SOURCE_URL,normalizeMarketWatchCash
}=require('../tse-industry-classification-v1.js');
const {
 MAX_SNAPSHOT_BYTES,parseArgs,main
}=require('../tools/append-tse-industry-history-v1.cjs');

function row(patch={}){
 return {
  instrumentId:'IRO1FOLD0001',instrumentName:'فولاد',
  companyNamePersian:'فولاد مبارکه اصفهان',
  industryid:31,industryname:'فلزات اساسی',
  industrysubid:3101,industrysubname:'تولید فولاد',
  marketid:20,marketname:'بورس',markettypeid:1,markettypename:'بازار نقد',
  stateid:1,statename:'مجاز',...patch
 };
}
function snapshot({at='2026-12-30T12:30:00+03:30',hash='a'.repeat(64),items=[row()]}={}){
 return normalizeMarketWatchCash({Items:items},{
  sourceUrl:SOURCE_URL,retrievedAt:at,sourceUpdatedAt:null,responseSha256:hash
 });
}
function tempDir(){
 return fs.mkdtempSync(path.join(os.tmpdir(),'sahamban-industry-history-'));
}
function run(argv){
 let stdout='',stderr='';
 const io={stdout:{write(value){stdout+=value;}},stderr:{write(value){stderr+=value;}}};
 return {code:main(argv,io),stdout,stderr};
}
function writeJson(file,value){fs.writeFileSync(file,JSON.stringify(value)+'\\n',{mode:0o600});}

test('requires a local snapshot and a new output path',()=>{
 assert.throws(()=>parseArgs([]),/INPUT_PATH_REQUIRED/);
 assert.throws(()=>parseArgs(['--input','snapshot.json']),/OUTPUT_PATH_REQUIRED/);
 assert.throws(()=>parseArgs(['--input','a','--input','b','--output','c']),/DUPLICATE_ARGUMENT/);
 assert.throws(()=>parseArgs(['--input','a','--output','a']),/INPUT_OUTPUT_PATH_MUST_DIFFER/);
 assert.throws(()=>parseArgs(['--input','a','--ledger','b','--output','b']),/LEDGER_OUTPUT_PATH_MUST_DIFFER/);
 assert.throws(()=>parseArgs(['--input','a','--output','b','--other','c']),/UNKNOWN_ARGUMENT/);
});

test('prints help without reading or writing files',()=>{
 const result=run(['--help']);
 assert.equal(result.code,0);
 assert.match(result.stdout,/output path must not already exist/i);
 assert.equal(result.stderr,'');
});

test('writes a new private ledger version and leaves the normalized snapshot unchanged',()=>{
 const dir=tempDir();
 try{
  const input=path.join(dir,'snapshot.json'),output=path.join(dir,'history-v1.json');
  const data=snapshot(),raw=JSON.stringify(data)+'\\n';
  fs.writeFileSync(input,raw,{mode:0o600});
  const result=run(['--input',input,'--output',output]);
  assert.equal(result.code,0,result.stderr);
  assert.equal(fs.readFileSync(input,'utf8'),raw);
  const ledger=JSON.parse(fs.readFileSync(output,'utf8'));
  assert.equal(ledger.schema,'sahamban.tse-industry-history-ledger.v1');
  assert.equal(ledger.observations.length,1);
  assert.equal(ledger.observations[0].instrumentId,'IRO1FOLD0001');
  assert.equal(ledger.observations[0].effectiveFrom,null);
  assert.equal(fs.statSync(output).mode&0o777,0o600);
  const report=JSON.parse(result.stdout);
  assert.equal(report.status,'APPENDED_REVIEW_ONLY');
  assert.equal(report.peerUniverseEligible,false);
  assert.equal(report.tradingSignalsEnabled,false);
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
});

test('appends a later observation to a prior ledger without modifying the prior version',()=>{
 const dir=tempDir();
 try{
  const firstInput=path.join(dir,'snapshot-1.json'),firstOutput=path.join(dir,'history-1.json');
  const secondInput=path.join(dir,'snapshot-2.json'),secondOutput=path.join(dir,'history-2.json');
  writeJson(firstInput,snapshot());
  assert.equal(run(['--input',firstInput,'--output',firstOutput]).code,0);
  const prior=fs.readFileSync(firstOutput,'utf8');
  writeJson(secondInput,snapshot({
   at:'2026-12-31T12:30:00+03:30',hash:'b'.repeat(64),
   items:[row({industryid:32,industryname:'محصولات شیمیایی',industrysubid:3201,industrysubname:'مواد شیمیایی'})]
  }));
  const result=run(['--input',secondInput,'--ledger',firstOutput,'--output',secondOutput]);
  assert.equal(result.code,0,result.stderr);
  assert.equal(fs.readFileSync(firstOutput,'utf8'),prior);
  const ledger=JSON.parse(fs.readFileSync(secondOutput,'utf8'));
  assert.equal(ledger.observations.length,2);
  assert.equal(ledger.observations[0].industry.code,'31');
  assert.equal(ledger.observations[1].industry.code,'32');
  assert.equal(JSON.parse(result.stdout).observedChanges[0].effectiveDateVerified,false);
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
});

test('never overwrites an existing output ledger',()=>{
 const dir=tempDir();
 try{
  const input=path.join(dir,'snapshot.json'),output=path.join(dir,'history.json');
  writeJson(input,snapshot());fs.writeFileSync(output,'keep-me',{mode:0o600});
  const result=run(['--input',input,'--output',output]);
  assert.equal(result.code,2);
  assert.equal(fs.readFileSync(output,'utf8'),'keep-me');
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
});

test('does not create an output for a partial normalized capture',()=>{
 const dir=tempDir();
 try{
  const input=path.join(dir,'partial.json'),output=path.join(dir,'history.json');
  writeJson(input,snapshot({items:[row(),row({instrumentId:'IRO1ABCD0002',industryid:null})]}));
  const result=run(['--input',input,'--output',output]);
  assert.equal(result.code,1);
  assert.equal(fs.existsSync(output),false);
  assert.match(result.stderr,/SNAPSHOT_MUST_BE_COMPLETE_AND_REVIEW_ONLY/);
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
});

test('rejects symlink inputs without following them',()=>{
 const dir=tempDir();
 try{
  const real=path.join(dir,'real.json'),link=path.join(dir,'link.json'),output=path.join(dir,'history.json');
  writeJson(real,snapshot());fs.symlinkSync(real,link);
  const result=run(['--input',link,'--output',output]);
  assert.equal(result.code,2);
  assert.equal(fs.existsSync(output),false);
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
});

test('rejects empty and oversized snapshot files before JSON parsing',()=>{
 const dir=tempDir();
 try{
  const empty=path.join(dir,'empty.json'),large=path.join(dir,'large.json'),out1=path.join(dir,'empty-out.json'),out2=path.join(dir,'large-out.json');
  fs.writeFileSync(empty,'');fs.writeFileSync(large,'x');fs.truncateSync(large,MAX_SNAPSHOT_BYTES+1);
  assert.equal(run(['--input',empty,'--output',out1]).code,2);
  assert.equal(run(['--input',large,'--output',out2]).code,2);
  assert.equal(fs.existsSync(out1),false);assert.equal(fs.existsSync(out2),false);
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
});

test('rejects invalid UTF-8 and malformed JSON without echoing input bytes',()=>{
 const dir=tempDir();
 try{
  const input=path.join(dir,'bad.json'),output=path.join(dir,'history.json');
  fs.writeFileSync(input,Buffer.from([0xff,0xfe,0xfd]));
  const result=run(['--input',input,'--output',output]);
  assert.equal(result.code,2);
  assert.doesNotMatch(result.stderr,/\\xff|\\xfe|\\xfd/);
  fs.writeFileSync(input,'{bad json}');
  const malformed=run(['--input',input,'--output',output]);
  assert.equal(malformed.code,2);
  assert.equal(fs.existsSync(output),false);
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
});

test('rejects malformed existing ledgers and leaves output absent',()=>{
 const dir=tempDir();
 try{
  const input=path.join(dir,'snapshot.json'),ledger=path.join(dir,'bad-ledger.json'),output=path.join(dir,'next.json');
  writeJson(input,snapshot());writeJson(ledger,{schema:'wrong',observations:[]});
  const result=run(['--input',input,'--ledger',ledger,'--output',output]);
  assert.equal(result.code,1);
  assert.equal(fs.existsSync(output),false);
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
});

test('rejects an output path that aliases an input through a symlinked destination',()=>{
 const dir=tempDir();
 try{
  const input=path.join(dir,'snapshot.json'),alias=path.join(dir,'alias.json');
  writeJson(input,snapshot());fs.symlinkSync(input,alias);
  const result=run(['--input',input,'--output',alias]);
  assert.equal(result.code,2);
  assert.equal(fs.readFileSync(input,'utf8').startsWith('{'),true);
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
});

test('keeps the CLI local-only and avoids network access',()=>{
 const source=fs.readFileSync(path.resolve(__dirname,'../tools/append-tse-industry-history-v1.cjs'),'utf8');
 assert.ok(!source.includes('fetch('));
 assert.ok(!source.includes('XMLHttpRequest'));
 assert.ok(!source.includes('sendBeacon'));
});
