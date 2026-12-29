'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {compare}=require('../codal-xlsx-match-v142.js');
const source=()=>({status:'LOCAL_XLSX_CONTENT_PREVIEW_UNVERIFIED',sheets:[
 {name:'صورت مالی',cells:[{cell:'A1',text:'سود خالص'},{cell:'B1',text:'123456.50'},{cell:'C1',text:'بانک'}]}]});
const claim=()=>({sheetIndex:'۱',labelCell:'a1',valueCell:'B1',expectedLabel:'سود خالص',expectedAmount:'۱۲۳۴۵۶.۵۰'});
test('exact worksheet cells match user-entered label and number without certifying financial evidence',()=>{
 const r=compare(source(),claim());
 assert.equal(r.status,'LOCAL_XLSX_CELL_MATCH_UNVERIFIED');
 assert.equal(r.sheet,'صورت مالی');assert.equal(r.sheetIndex,1);assert.equal(r.valueCell,'B1');
  assert.equal(r.labelText,'سود خالص');assert.equal(r.rawAmount,'123456.50');
 assert.equal(r.figuresVerified,false);assert.equal(r.originVerified,false);
 assert.equal(r.tradingSignalsEnabled,false);assert.equal(r.financialEvidence,'INSUFFICIENT_EVIDENCE');
});
test('changed numbers, dates or labels do not match',()=>{
 for(const patch of [{expectedAmount:'123456.40'},{expectedLabel:'دارایی'},
  {sheetIndex:'2'},{sheetIndex:'1.0'},{sheetIndex:'1e0'},{labelCell:'Z20000'},{valueCell:'A1'}]){
  const r=compare(source(),{...claim(),...patch});assert.notEqual(r.status,'LOCAL_XLSX_CELL_MATCH_UNVERIFIED');
 }
});
test('label and numeric value must be in the same worksheet row',()=>{
 const preview=source();preview.sheets[0].cells.push({cell:'B2',text:'123456.50'});
 const result=compare(preview,{...claim(),valueCell:'B2'});
 assert.equal(result.status,'LOCAL_CELL_MATCH_UNVERIFIED_FAILED');
 assert.equal(result.reason,'LABEL_VALUE_ROW_MISMATCH');
 assert.equal(result.figuresVerified,false);
});
test('unsupported formats and ambiguous numbers fail closed',()=>{
 for(const amount of ['1,234.50','12e3','Infinity','','١٢٬٣٤٥']){
  assert.notEqual(compare(source(),{...claim(),expectedAmount:amount}).status,'LOCAL_XLSX_CELL_MATCH_UNVERIFIED');
 }
});

test('decimal values that lose precision during Number conversion fail closed',()=>{
 const colliding=source();colliding.sheets[0].cells[1].text='9007199254740991.2';
 assert.notEqual(compare(colliding,{...claim(),expectedAmount:'9007199254740991.1'}).status,'LOCAL_XLSX_CELL_MATCH_UNVERIFIED');
 const sameUnsafe=source();sameUnsafe.sheets[0].cells[1].text='9007199254740991.1';
 assert.notEqual(compare(sameUnsafe,{...claim(),expectedAmount:'9007199254740991.1'}).status,'LOCAL_XLSX_CELL_MATCH_UNVERIFIED');
 const exactInteger=source();exactInteger.sheets[0].cells[1].text='9007199254740991.0';
 assert.equal(compare(exactInteger,{...claim(),expectedAmount:'9007199254740991.0'}).status,'LOCAL_XLSX_CELL_MATCH_UNVERIFIED');
});

test('formula cached values are not accepted as recalculated amounts',()=>{
 for(const patch of [{cell:'B1',text:'123456.50',formula:true},{cell:'A1',text:'سود خالص',formula:true}]){
  const preview=source();const index=patch.cell==='A1'?0:1;preview.sheets[0].cells[index]=patch;
  const result=compare(preview,claim());
  assert.equal(result.status,'LOCAL_CELL_MATCH_UNVERIFIED_FAILED');
  assert.equal(result.reason,'FORMULA_CACHED_VALUE_NOT_RECALCULATED');
  assert.equal(result.figuresVerified,false);
  assert.equal(result.financialEvidence,'INSUFFICIENT_EVIDENCE');
 }
});
test('missing source preview never matches',()=>{
 assert.equal(compare(null,claim()).status,'LOCAL_CELL_MATCH_UNVERIFIED_FAILED');
});
function fakeElement(id,value=''){
 return {id,value,disabled:false,textContent:'',files:[],listeners:{},
  addEventListener(type,fn){(this.listeners[type]??=[]).push(fn);},
  async dispatch(type){for(const fn of this.listeners[type]||[])await fn({target:this});}
 };
}
test('explicit transfer only fills the unverified draft form and never adds a row automatically',async()=>{
 const ids=['codalXlsxFileV141','codalXlsxCompareV142','codalXlsxTransferV142','codalXlsxCompareStatusV142',
  'codalXlsxSheetV142','codalXlsxLabelCellV142','codalXlsxValueCellV142','codalXlsxExpectedLabelV142','codalXlsxExpectedAmountV142',
  'codalOriginalFileV138','codalRowsAddV139','codalRowsAmountV139','codalRowsLabelV139','codalRowsPageV139',
  'codalRowsSheetIndexV139','codalRowsSheetNameV139','codalRowsLabelCellV139','codalRowsValueCellV139'];
 const elements=Object.fromEntries(ids.map(id=>[id,fakeElement(id)]));
 elements.codalRowsAddV139.clickCount=0;
 const originalFile={name:'fingerprinted-codal.xlsx'};
 let extractedFile=null;
 const context={
  document:{getElementById:id=>elements[id]??null},
  SahambanCodalXlsxV141:{extract:async file=>{extractedFile=file;return source();},normalize:value=>String(value??'').trim().normalize('NFC')},
  SahambanCodalIntakeV138:{getSelectedFile:()=>originalFile}
 };
 context.globalThis=context;
 vm.runInNewContext(fs.readFileSync('codal-xlsx-match-v142.js','utf8'),context);
 elements.codalXlsxSheetV142.value='1';
 elements.codalXlsxLabelCellV142.value='A1';
 elements.codalXlsxValueCellV142.value='B1';
 elements.codalXlsxExpectedLabelV142.value='سود خالص';
 elements.codalXlsxExpectedAmountV142.value='123456.50';
 await elements.codalXlsxCompareV142.dispatch('click');
 assert.equal(extractedFile,originalFile,'preview must use the fingerprinted intake file');
 assert.equal(elements.codalXlsxTransferV142.disabled,false,elements.codalXlsxCompareStatusV142.textContent);
 assert.equal(elements.codalRowsAddV139.clickCount,0);
 await elements.codalXlsxTransferV142.dispatch('click');
 assert.equal(elements.codalRowsAmountV139.value,'123456.50');
 assert.equal(elements.codalRowsLabelV139.value,'سود خالص');
 assert.equal(elements.codalRowsPageV139.value,'');
 assert.equal(elements.codalRowsSheetIndexV139.value,'1');
 assert.equal(elements.codalRowsSheetNameV139.value,'صورت مالی');
 assert.equal(elements.codalRowsLabelCellV139.value,'A1');
 assert.equal(elements.codalRowsValueCellV139.value,'B1');
 assert.equal(elements.codalRowsAddV139.clickCount,0,'transfer must not submit/add the row');
 assert.equal(elements.codalXlsxTransferV142.disabled,true);
 await elements.codalXlsxCompareV142.dispatch('click');
 assert.equal(elements.codalXlsxTransferV142.disabled,false);
 await elements.codalXlsxExpectedAmountV142.dispatch('input');
 assert.equal(elements.codalXlsxTransferV142.disabled,true,'changed comparison input invalidates pending transfer');
});
test('browser UI and local cache available without portfolio or external network access',()=>{
 const code=fs.readFileSync('codal-xlsx-match-v142.js','utf8');
 const html=fs.readFileSync('index.html','utf8'),sw=fs.readFileSync('sw.js','utf8');
 new vm.Script(code);
 for(const id of ['codalXlsxCompareV142','codalXlsxTransferV142','codalXlsxSheetV142','codalXlsxLabelCellV142','codalXlsxValueCellV142','codalXlsxExpectedLabelV142','codalXlsxExpectedAmountV142','codalXlsxCompareStatusV142'])
 assert.ok(html.includes('id="'+id+'"'),id);
 for(const id of ['codalRowsSheetIndexV139','codalRowsSheetNameV139','codalRowsLabelCellV139','codalRowsValueCellV139'])assert.ok(html.includes('id="'+id+'"'),id);
 assert.ok(html.includes('codal-source-rows-v139.js?v=139.24'));
 assert.ok(sw.includes('codal-source-rows-v139.js?v=139.24'));
 assert.ok(html.includes('fundamental-evidence.js?v=150.27'));
 assert.ok(sw.includes('fundamental-evidence.js?v=150.27'));
 assert.ok(sw.includes('codal-xlsx-match-v142.js?v=142.6'));
 const previewIndex=html.indexOf('codal-xlsx-preview-v141.js?v=141.12');
 const matcherIndex=html.indexOf('codal-xlsx-match-v142.js?v=142.6');
 assert.ok(previewIndex>=0&&matcherIndex>previewIndex,'PWA must load the current XLSX parser before the matcher');
 const cachedPreviewIndex=sw.indexOf('codal-xlsx-preview-v141.js?v=141.12');
 const cachedMatcherIndex=sw.indexOf('codal-xlsx-match-v142.js?v=142.6');
 assert.ok(cachedPreviewIndex>=0&&cachedMatcherIndex>cachedPreviewIndex,'Service Worker must cache the current XLSX parser before the matcher');
 assert.doesNotMatch(code,/localStorage|sessionStorage|XMLHttpRequest|sendBeacon|fetch\(/);
 assert.match(code,/getSelectedFile/,'cell matching can reuse the selected local CODAL intake file');
  assert.match(code,/getSelectedFile\?\.\(\)\|\|source\.files/,'cell matching must prefer the fingerprinted original file');
});

test('ambiguous duplicate label, value or other cell references cannot match a local claim',()=>{
 for(const duplicate of [{cell:'B1',text:'999'},{cell:'B1',text:'123456.50'},{cell:'A1',text:'دارایی'},{cell:'C1',text:'بانک'}]){
  const preview=source();preview.sheets[0].cells.push(duplicate);
  const result=compare(preview,claim());
  assert.equal(result.status,'LOCAL_CELL_MATCH_UNVERIFIED_FAILED');
  assert.equal(result.reason,'DUPLICATE_WORKSHEET_CELL_REFERENCE');
  assert.equal(result.figuresVerified,false);
 }
});
test('malformed worksheet cells return a structured failure instead of throwing',()=>{
 for(const cells of [null,{},[null],[{cell:'B1',text:123}],[{cell:'bad',text:'123'}]]){
  const preview=source();preview.sheets[0].cells=cells;
  assert.equal(compare(preview,claim()).reason,'INVALID_WORKSHEET_CELLS');
 }
});
