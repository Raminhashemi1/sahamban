'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const crypto=require('node:crypto');
const intake=require('../codal-original-intake-v138.js');
const record=()=>({symbol:'ونوین',tracingNo:'12345',published:'۱۴۰۵/۰۸/۱۳',originalUrl:'https://www.codal.ir/Reports/Decision.aspx?LetterSerial=12345'});
function file(data,name='report.pdf'){
 const b=Buffer.from(data);
 return {name,size:b.length,arrayBuffer:async()=>b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength)};
}
test('valid filing identity can be selected',()=>{
 assert.equal(intake.safeFiling(record()).tracingNo,'12345');
 assert.equal(intake.safeFiling(intake.safeFiling(record())).tracingNo,'12345');
});
test('strict selected filing preserves matched legal name and rejects mismatched or missing names',()=>{
 const expectedIssuerName='شرکت فولاد مبارکه اصفهان';
 const base={...record(),symbol:'فولاد',expectedIssuerName};
 const matched=intake.safeFiling({...base,issuerName:'شرکت فولاد مباركه اصفهان'});
 assert.equal(matched.issuerName,expectedIssuerName);
 assert.equal(matched.expectedIssuerName,expectedIssuerName);
 assert.equal(matched.issuerNameStatus,'EXACT_METADATA_NAME_MATCH_UNVERIFIED');
 assert.equal(intake.safeFiling(matched).issuerName,expectedIssuerName);
 assert.equal(intake.safeFiling({...base,issuerName:'صندوق پژوهش فولاد مبارکه اصفهان'}),null);
 assert.equal(intake.safeFiling(base),null);
});
test('invalid issuer proof and unsafe URLs are rejected',()=>{
 for(const change of [{tracingNo:'0'},{symbol:''},{published:''},{originalUrl:null},
 {originalUrl:'https://codal.ir.evil.test/Reports/A.aspx?x=1'},
 {originalUrl:'https://codal.ir/unsafe?x=1'}]){
  assert.equal(intake.safeFiling({...record(),...change}),null);
 }
});
test('TSETMC mirror metadata can be selected for local file review without inventing a CODAL URL',()=>{
 const sourceUrl='https://cdn.tsetmc.com/api/Codal/GetPreparedDataByInsCode/50/12345678901234567';
 const selected=intake.safeFiling({symbol:'ونوین',tracingNo:'12345',published:'۱۴۰۵/۰۸/۱۳',
  metadataSource:'TSETMC_CODAL_MIRROR',metadataSourceUrl:sourceUrl,instrumentId:'12345678901234567'});
 assert.ok(selected);
 assert.equal(selected.reportUrl,null);
 assert.equal(selected.metadataSource,'TSETMC_CODAL_MIRROR');
 assert.equal(selected.metadataSourceUrl,sourceUrl);
 const wideSourceUrl='https://cdn.tsetmc.com/api/Codal/GetPreparedDataByInsCode/2000/12345678901234567';
 const wideSelected=intake.safeFiling({symbol:'ونوین',tracingNo:'12345',published:'۱۴۰۵/۰۸/۱۳',
  metadataSource:'TSETMC_CODAL_MIRROR',metadataSourceUrl:wideSourceUrl,instrumentId:'12345678901234567'});
 assert.ok(wideSelected);assert.equal(wideSelected.metadataSourceUrl,wideSourceUrl);
 const cdn10Selected=intake.safeFiling({symbol:'ونوین',tracingNo:'12346',published:'۱۴۰۵/۰۸/۱۳',
  metadataSource:'TSETMC_CODAL_MIRROR',
  metadataSourceUrl:'https://cdn10.tsetmc.com/api/Codal/GetPreparedDataByInsCode/50/12345678901234567',
  instrumentId:'12345678901234567'});
 assert.ok(cdn10Selected);
 for(const change of [
  {metadataSourceUrl:'https://evil.test/api/Codal/GetPreparedDataByInsCode/50/12345678901234567'},
  {metadataSourceUrl:'http://cdn.tsetmc.com/api/Codal/GetPreparedDataByInsCode/50/12345678901234567'},
  {metadataSourceUrl:sourceUrl+'?redirect=https://evil.test'},
  {instrumentId:'12345678901234568'}
 ]){
  assert.equal(intake.safeFiling({symbol:'ونوین',tracingNo:'12345',published:'۱۴۰۵/۰۸/۱۳',
   metadataSource:'TSETMC_CODAL_MIRROR',metadataSourceUrl:sourceUrl,instrumentId:'12345678901234567',...change}),null);
 }
});
test('local mirror-file fingerprint remains explicitly unverified',async()=>{
 const sourceUrl='https://cdn.tsetmc.com/api/Codal/GetPreparedDataByInsCode/50/12345678901234567';
 const r=await intake.inspect(file('%PDF-1.7\\nmirror fixture'),{
  symbol:'ونوین',tracingNo:'12345',published:'۱۴۰۵/۰۸/۱۳',
  metadataSource:'TSETMC_CODAL_MIRROR',metadataSourceUrl:sourceUrl,instrumentId:'12345678901234567'
 },{subtle:crypto.webcrypto.subtle});
 assert.equal(r.status,'LOCAL_FILE_FINGERPRINT_ONLY');
 assert.equal(r.filing.reportUrl,null);
 assert.equal(r.filing.metadataSource,'TSETMC_CODAL_MIRROR');
 assert.equal(r.originVerified,false);assert.equal(r.originalDocumentRead,false);
 assert.equal(r.financialEvidence,'INSUFFICIENT_EVIDENCE');assert.equal(r.tradingSignalsEnabled,false);
});
test('real SHA-256 local file is never authentic financial evidence',async()=>{
 const data='%PDF-1.7\nsynthetic offline example';
 const r=await intake.inspect(file(data),record(),{subtle:crypto.webcrypto.subtle});
 assert.equal(r.status,'LOCAL_FILE_FINGERPRINT_ONLY');
 assert.equal(r.sha256,crypto.createHash('sha256').update(data).digest('hex'));
 assert.equal(r.format,'PDF');
 assert.equal(r.originalDocumentRead,false);
 assert.equal(r.originVerified,false);
 assert.equal(r.financialEvidence,'INSUFFICIENT_EVIDENCE');
 assert.equal(r.tradingSignalsEnabled,false);
 assert.ok(!('fields' in r));
});
test('bad filing rejects before file reads',async()=>{
 let reads=0;
 const a={name:'a.pdf',size:5,arrayBuffer:async()=>{reads++;return new Uint8Array([37,80,68,70,45]).buffer;}};
 const r=await intake.inspect(a,{...record(),tracingNo:'bad'},{subtle:crypto.webcrypto.subtle});
 assert.equal(r.reason,'UNVERIFIED_FILING_IDENTITY');
 assert.equal(reads,0);
});
test('oversize, empty and missing files rejected without values',async()=>{
 const oversize={name:'x.pdf',size:intake.MAX_BYTES+1,arrayBuffer:async()=>{throw Error('never read');}};
 for(const a of [null,oversize,{name:'a.pdf',size:0,arrayBuffer:async()=>new ArrayBuffer(0)}]){
  assert.equal((await intake.inspect(a,record(),{subtle:crypto.webcrypto.subtle})).reason,'INVALID_FILE_OR_SIZE');
 }
});
test('unrecognized PDF content rejected',async()=>{
 assert.equal((await intake.inspect(file('not-a-pdf'),record(),{subtle:crypto.webcrypto.subtle})).reason,'UNRECOGNIZED_DOCUMENT_FORMAT');
});
test('spreadsheet containers are labeled uninspected',async()=>{
 const xlsx=await intake.inspect(file([80,75,3,4,0,0], 'a.xlsx'),record(),{subtle:crypto.webcrypto.subtle});
 const xls=await intake.inspect(file([208,207,17,224,161,177,26,225], 'a.xls'),record(),{subtle:crypto.webcrypto.subtle});
 assert.equal(xlsx.format,'XLSX_ZIP_CONTAINER_UNINSPECTED');
 assert.equal(xls.format,'XLS_OLE_CONTAINER_UNINSPECTED');
 assert.equal(xls.originalDocumentRead,false);
});
test('recognizes CODAL Excel-compatible HTML .xls as an uninspected local attachment only',async()=>{
 const html='\n<html xmlns:x="urn:schemas-microsoft-com:office:excel"><head><meta name="Excel Workbook Frameset"></head><body><x:ExcelWorkbook></x:ExcelWorkbook><form onsubmit="return false"><table><tr><td>سود خالص</td><td>۱۲۳۴</td></tr></table></form></body></html>';
 const accepted=await intake.inspect(file(html,'codal-report.xls'),record(),{subtle:crypto.webcrypto.subtle});
 assert.equal(accepted.status,'LOCAL_FILE_FINGERPRINT_ONLY');
 assert.equal(accepted.format,'HTML_XLS_COMPAT_UNINSPECTED');
 assert.equal(accepted.originVerified,false);
 assert.equal(accepted.originalDocumentRead,false);
 assert.equal(accepted.financialEvidence,'INSUFFICIENT_EVIDENCE');
 assert.equal(accepted.tradingSignalsEnabled,false);
 for(const [data,name] of [
  ['<html><body><table>not an Excel export</table></body></html>','fake.xls'],
  [html,'report.html'],
  ['<html><head><meta name="Excel Workbook Frameset"></head><body><script>alert(1)</script><table></table></body></html>','unsafe.xls']
 ]){
  assert.equal((await intake.inspect(file(data,name),record(),{subtle:crypto.webcrypto.subtle})).reason,'UNRECOGNIZED_DOCUMENT_FORMAT');
 }
});
test('sha digest failure stays unverified',async()=>{
 const r=await intake.inspect(file('%PDF-1.4\nabc'),record(),{subtle:{digest:async()=>{throw Error('x');}}});
 assert.equal(r.reason,'SHA256_FAILED');assert.equal(r.financialEvidence,'INSUFFICIENT_EVIDENCE');
});
test('browser script parses, is before CODAL discovery and cached',()=>{
 const js=fs.readFileSync('codal-original-intake-v138.js','utf8');
 const html=fs.readFileSync('index.html','utf8'),sw=fs.readFileSync('sw.js','utf8');
 new vm.Script(js);
 for(const id of ['codalOriginalV138','codalOriginalFileV138','codalOriginalCheckV138','codalOriginalStatusV138','codalOriginalSelectedV138'])assert.ok(html.includes('id="'+id+'"'));
 assert.ok(html.indexOf('codal-original-intake-v138.js?v=138.6')<html.indexOf('codal-disclosure-v137.js?v=163.2'));
 assert.ok(sw.includes('codal-original-intake-v138.js?v=138.6'));
 assert.ok(sw.includes('codal-disclosure-v137.js?v=163.2'));
 assert.doesNotMatch(js,/localStorage|sessionStorage|XMLHttpRequest|sendBeacon/);
});

test('changing file invalidates old fingerprint and discards in-flight hashing',async()=>{
 const els={};
 for(const id of ['codalOriginalV138','codalOriginalFileV138','codalOriginalCheckV138','codalOriginalStatusV138','codalOriginalSelectedV138']){
  els[id]={id,disabled:false,value:'',textContent:'',listeners:{},
   addEventListener(n,fn){this.listeners[n]=fn;}};
 }
 let resets=0,accepts=0;
 const win={document:{getElementById:id=>els[id]||null},crypto:{subtle:crypto.webcrypto.subtle},
  SahambanCodalRowsV139:{reset(){resets++;},accept(){accepts++;}},SahambanCodalIntakeV138:{}};
 intake.mount(win);
 assert.equal(win.SahambanCodalIntakeV138.select(record()),true);
 assert.equal(resets,1);
 let release;
 els.codalOriginalFileV138.files=[{name:'x.pdf',size:10,
  arrayBuffer:()=>new Promise(resolve=>{release=resolve;})}];
 const pending=els.codalOriginalCheckV138.listeners.click();
 assert.equal(typeof release,'function','selected document should reach its file read stage');
 els.codalOriginalFileV138.listeners.change();
 assert.equal(resets,2);
 assert.equal(els.codalOriginalCheckV138.disabled,false);
 const bytes=Buffer.from('%PDF-1.4\\nX');
 release(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));
 await pending;
 assert.equal(accepts,0);
 assert.match(els.codalOriginalStatusV138.textContent,/باطل/);
});

test('filing intake rejects Esfand 30 outside leap years and accepts leap-year boundaries',()=>{
 assert.ok(intake.safeFiling({...record(),published:'۱۳۹۹/۱۲/۳۰'}));
 assert.equal(intake.safeFiling({...record(),published:'۱۴۰۰/۱۲/۳۰'}),null);
 assert.ok(intake.safeFiling({...record(),published:'۱۴۰۳/۱۲/۳۰'}));
 assert.equal(intake.safeFiling({...record(),published:'۱۴۰۵/۱۲/۳۰'}),null);
});
test('filing intake rejects impossible publication clock times',()=>{
 for(const published of ['۱۴۰۵/۰۸/۱۳ ۲۴:۰۰','۱۴۰۵/۰۸/۱۳ ۱۲:۶۰','۱۴۰۵/۰۸/۱۳ ۱۲:۳۰:۶۰'])assert.equal(intake.safeFiling({...record(),published}),null);
 assert.ok(intake.safeFiling({...record(),published:'۱۴۰۵/۰۸/۱۳ ۲۳:۵۹:۵۹'}));
});
