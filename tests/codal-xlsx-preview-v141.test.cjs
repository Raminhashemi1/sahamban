'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const zlib=require('node:zlib');
const extractor=require('../codal-xlsx-preview-v141.js');
const {compare}=require('../codal-xlsx-match-v142.js');
const intake=require('../debt-document-intake-v1.js');
function crc32(data){let crc=0xffffffff;for(const byte of data){crc^=byte;for(let bit=0;bit<8;bit++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}return (crc^0xffffffff)>>>0;}
function zip(files,{deflate=true}={}){
 const local=[],central=[];let offset=0;
 const u16=(b,o,v)=>b.writeUInt16LE(v,o),u32=(b,o,v)=>b.writeUInt32LE(v>>>0,o);
 for(const [name,text] of Object.entries(files)){
  const n=Buffer.from(name),raw=Buffer.from(text,'utf8'),compressed=deflate?zlib.deflateRawSync(raw):raw;
  const method=deflate?8:0,lh=Buffer.alloc(30),ch=Buffer.alloc(46);
  u32(lh,0,0x04034b50);u16(lh,8,method);u32(lh,14,crc32(raw));u32(lh,18,compressed.length);u32(lh,22,raw.length);u16(lh,26,n.length);
  u32(ch,0,0x02014b50);u16(ch,10,method);u32(ch,16,crc32(raw));u32(ch,20,compressed.length);u32(ch,24,raw.length);
  u16(ch,28,n.length);u32(ch,42,offset);
  local.push(lh,n,compressed);central.push(ch,n);offset+=lh.length+n.length+compressed.length;
 }
 const c=Buffer.concat(central),e=Buffer.alloc(22);
 u32(e,0,0x06054b50);u16(e,8,Object.keys(files).length);u16(e,10,Object.keys(files).length);
 u32(e,12,c.length);u32(e,16,offset);
 return Buffer.concat([...local,c,e]);
}
const base=()=>({
 'xl/workbook.xml':'<?xml version="1.0"?><workbook><sheets><sheet name="صورت مالی" sheetId="1"/></sheets></workbook>',
 'xl/sharedStrings.xml':'<sst><si><t>سود خالص</t></si><si><t>مبلغ &amp; رشد</t></si></sst>',
 'xl/worksheets/sheet1.xml':'<worksheet><sheetData><row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1"><v>123456</v></c><c r="C1" t="inlineStr"><is><t>بانک</t></is></c><c r="D1" t="s"><v>1</v></c></row></sheetData></worksheet>'
});
const file=(raw,name='report.xlsx')=>{
 const b=Buffer.from(raw);
 return {name,size:b.length,arrayBuffer:async()=>b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength)};
};
test('actually extracts text and raw amount from deflated XLSX without network',async()=>{
 const r=await extractor.extract(file(zip(base())));
 assert.equal(r.status,'LOCAL_XLSX_CONTENT_PREVIEW_UNVERIFIED');
 assert.equal(r.sheets.length,1);
 assert.equal(r.workbookSheetCount,1);assert.equal(r.parsedSheetCount,1);assert.equal(r.truncatedSheets,false);
 assert.equal(r.sheets[0].name,'صورت مالی');
 assert.deepEqual(r.sheets[0].cells.map(c=>c.text),['سود خالص','123456','بانک','مبلغ & رشد']);
 assert.equal(r.originVerified,false);assert.equal(r.figuresVerified,false);
 assert.equal(r.financialEvidence,'INSUFFICIENT_EVIDENCE');assert.equal(r.tradingSignalsEnabled,false);
});
test('handles uncompressed ZIP and stored formula results as not recalculated',async()=>{
 const files=base();files['xl/worksheets/sheet1.xml']='<worksheet><sheetData><c r="A1"><f>SUM(1,2)</f><v>3</v></c></sheetData></worksheet>';
 const r=await extractor.extract(file(zip(files,{deflate:false})));
 assert.deepEqual(r.sheets[0].cells.map(c=>c.text),['3']);
 assert.equal(r.sheets[0].cells[0].formula,true);
});
test('end-to-end XLSX formula cached amount is rejected by the cell matcher',async()=>{
 const files=base();
 files['xl/worksheets/sheet1.xml']='<worksheet><sheetData><row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1"><f>SUM(1,2)</f><v>123456</v></c></row></sheetData></worksheet>';
 const preview=await extractor.extract(file(zip(files)));
 assert.equal(preview.sheets[0].cells.find(c=>c.cell==='B1').formula,true);
 const result=compare(preview,{sheetIndex:'1',labelCell:'A1',valueCell:'B1',expectedLabel:'سود خالص',expectedAmount:'123456'});
 assert.equal(result.status,'LOCAL_CELL_MATCH_UNVERIFIED_FAILED');
 assert.equal(result.reason,'FORMULA_CACHED_VALUE_NOT_RECALCULATED');
 assert.equal(result.figuresVerified,false);
 assert.equal(result.financialEvidence,'INSUFFICIENT_EVIDENCE');
});
test('end-to-end shared-formula follower with self-closing f tag is rejected by matcher',async()=>{
 const files=base();
 files['xl/worksheets/sheet1.xml']='<worksheet><sheetData><row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1"><f t="shared" si="0"/><v>123456</v></c></row></sheetData></worksheet>';
 const preview=await extractor.extract(file(zip(files)));
 const formulaCell=preview.sheets[0].cells.find(c=>c.cell==='B1');
 assert.equal(formulaCell.formula,true);
 const result=compare(preview,{sheetIndex:'1',labelCell:'A1',valueCell:'B1',expectedLabel:'سود خالص',expectedAmount:'123456'});
 assert.equal(result.status,'LOCAL_CELL_MATCH_UNVERIFIED_FAILED');
 assert.equal(result.reason,'FORMULA_CACHED_VALUE_NOT_RECALCULATED');
 assert.equal(result.figuresVerified,false);
 assert.equal(result.financialEvidence,'INSUFFICIENT_EVIDENCE');
});
test('blank worksheet cells do not falsely mark an otherwise complete XLSX preview partial',async()=>{
 const files=base(),cells=[];
 cells.push('<c r="A1" t="inlineStr"><is><t>EBITDA</t></is></c>','<c r="B1"><v>100</v></c>');
 for(let row=2;row<=900;row++)cells.push('<c r="A'+row+'"/>');
 files['xl/worksheets/sheet1.xml']='<worksheet><sheetData>'+cells.join('')+'</sheetData></worksheet>';
 const preview=await extractor.extract(file(zip(files)),{cellLimit:800,maxScannedCells:1000});
 assert.equal(preview.sheets[0].scanned,901);
 assert.equal(preview.sheets[0].cells.length,2);
 assert.equal(preview.sheets[0].truncated,false);
 assert.equal(intake.analyzeXlsxPreview(preview).status,'CANDIDATES_FOR_MANUAL_REVIEW');
});
test('XLSX preview marks actual omitted content and uncached formulas partial',async()=>{
 const files=base(),cells=[];
 for(let row=1;row<=801;row++)cells.push('<c r="A'+row+'"><v>'+row+'</v></c>');
 files['xl/worksheets/sheet1.xml']='<worksheet><sheetData>'+cells.join('')+'</sheetData></worksheet>';
 const overflow=await extractor.extract(file(zip(files)),{cellLimit:800,maxScannedCells:1000});
 assert.equal(overflow.sheets[0].cells.length,800);
 assert.equal(overflow.sheets[0].truncated,true);
 const uncached=base();
 uncached['xl/worksheets/sheet1.xml']='<worksheet><sheetData><c r="A1"><f>SUM(1,2)</f></c></sheetData></worksheet>';
 const formula=await extractor.extract(file(zip(uncached)));
 assert.equal(formula.sheets[0].cells.length,0);
 assert.equal(formula.sheets[0].truncated,true);
});
test('rejects masquerading extensions, invalid ZIP and unsupported old XLS',async()=>{
 for(const f of [file('bad'),file(zip(base()),'bad.xls'),file(zip(base()),'other.pdf')])
  await assert.rejects(extractor.extract(f));
});
test('rejects oversized ZIP member claims before decompression',async()=>{
 const raw=zip(base());const b=Buffer.from(raw);
 const off=b.indexOf(Buffer.from([0x50,0x4b,0x01,0x02]));
 b.writeUInt32LE(7*1024*1024,off+24);
 await assert.rejects(extractor.extract(file(b)),/ZIP_ENTRY_UNSAFE|ZIP_EXPANSION_LIMIT/);
});
test('disallows zip traversal and never treats it as report content',async()=>{
 const entries=base();entries['xl/worksheets/../evil.xml']='danger';
 await assert.rejects(extractor.extract(file(zip(entries))),/ZIP_ENTRY_UNSAFE/);
});
test('rejects text document attack and inflated nonworksheet content',async()=>{
 const a=base();a['xl/worksheets/sheet1.xml']='<!DOCTYPE worksheet [<!ENTITY x SYSTEM "file:///etc/passwd">]><worksheet/>';
 await assert.rejects(extractor.extract(file(zip(a))),/INVALID_WORKSHEET_XML|UNSUPPORTED_XML_DIRECTIVE/);
});
test('no numeric ratios, no holdings access, and UI + PWA caching connected',()=>{
 const source=fs.readFileSync('codal-xlsx-preview-v141.js','utf8');
 const html=fs.readFileSync('index.html','utf8'),sw=fs.readFileSync('sw.js','utf8');
 new vm.Script(source);
 for(const id of ['codalXlsxPreviewV141','codalXlsxFileV141','codalXlsxRunV141','codalXlsxStatusV141','codalXlsxCellsV141'])assert.ok(html.includes('id="'+id+'"'));
 assert.ok(html.includes('codal-xlsx-preview-v141.js?v=141.12'));
 assert.ok(sw.includes('codal-xlsx-preview-v141.js?v=141.12'));
 assert.doesNotMatch(source,/localStorage|sessionStorage|XMLHttpRequest|sendBeacon|fetch\(/);
 assert.match(source,/getSelectedFile/,'preview can reuse the selected local CODAL intake file');
});

test('rejects local ZIP header filename disagreement with central directory',async()=>{
 const archive=zip(base(),{deflate:false});
 const changed=Buffer.from(archive);
 const nameLength=changed.readUInt16LE(26);
 assert.ok(nameLength>0);
 changed[30]^=1;
 await assert.rejects(extractor.extract(file(changed)),/ZIP_LOCAL_HEADER_MISMATCH/);
});
test('rejects local ZIP size disagreement with central directory',async()=>{
 const changed=Buffer.from(zip(base(),{deflate:false}));
 changed.writeUInt32LE(changed.readUInt32LE(22)+1,22);
 await assert.rejects(extractor.extract(file(changed)),/ZIP_LOCAL_SIZE_MISMATCH/);
});
test('rejects even a single member whose inflated bytes differ from declared size',async()=>{
 const changed=Buffer.from(zip(base()));
 const out=await extractor.extract(file(changed),{inflate:async(comp)=>{
  const actual=zlib.inflateRawSync(Buffer.from(comp));
  return Buffer.concat([actual,Buffer.from('tamper')]);
 }}).then(()=>null,e=>e);
 assert.match(out.message,/ZIP_UNCOMPRESSED_MISMATCH/);
});

test('resolves nonsequential worksheet targets using XLSX workbook relationships',async()=>{
 const files=base();
 files['xl/workbook.xml']='<workbook xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="تلفیقی" sheetId="7" r:id="rId10"/><sheet name="جداگانه" sheetId="1" r:id="rId2"/></sheets></workbook>';
 files['xl/_rels/workbook.xml.rels']='<Relationships><Relationship Id="rId10" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet9.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>';
 files['xl/worksheets/sheet9.xml']='<worksheet><sheetData><c r="A1" t="inlineStr"><is><t>تلفیقی واقعی</t></is></c></sheetData></worksheet>';
 const r=await extractor.extract(file(zip(files)));
 assert.deepEqual(r.sheets.map(s=>s.name),['تلفیقی','جداگانه']);
 assert.deepEqual(r.sheets.map(s=>s.path),['xl/worksheets/sheet9.xml','xl/worksheets/sheet1.xml']);
 assert.equal(r.sheets[0].cells[0].text,'تلفیقی واقعی');
 assert.equal(r.sheets[1].cells[0].text,'سود خالص');
});
test('never silently maps a missing workbook relationship to sheet1',async()=>{
 const files=base();
 files['xl/workbook.xml']='<workbook><sheets><sheet name="ناشناس" sheetId="1" r:id="rId42"/></sheets></workbook>';
 await assert.rejects(extractor.extract(file(zip(files))),/UNRESOLVED_WORKSHEET_RELATIONSHIP/);
});
test('rejects traversal and external-style workbook worksheet targets',async()=>{
 for(const target of ['../custom.xml','https://example.org/external.xml','worksheets/../sheet1.xml']){
  const files=base();
  files['xl/workbook.xml']='<workbook><sheets><sheet name="A" sheetId="1" r:id="rId1"/></sheets></workbook>';
  files['xl/_rels/workbook.xml.rels']='<Relationships><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="'+target+'"/></Relationships>';
  await assert.rejects(extractor.extract(file(zip(files))),/UNSAFE_WORKSHEET_TARGET/);
 }
});

 
test('fingerprinted CODAL intake file takes precedence over a separately selected XLSX preview file',()=>{
 const source=fs.readFileSync('codal-xlsx-preview-v141.js','utf8');
 assert.ok(source.includes('win.SahambanCodalIntakeV138?.getSelectedFile?.()||input.files?.[0]'));
});

test('non-empty cells with missing, malformed or out-of-bounds references make the worksheet incomplete',async()=>{
 const invalidCells=[
  '<c t="inlineStr"><is><t>کد ملی</t></is></c>',
  '<c r="A0" t="inlineStr"><is><t>شماره حساب</t></is></c>',
  '<c r="XFE1"><v>123456</v></c>',
  '<c r="a1" t="inlineStr"><is><t>National ID</t></is></c>'
 ];
 for(const invalidCell of invalidCells){
  const files=base();
  files['xl/worksheets/sheet1.xml']='<worksheet><sheetData><row r="1"><c r="A1" t="inlineStr"><is><t>درآمد عملیاتی</t></is></c>'+invalidCell+'<c r="B2"><v>500</v></c></row></sheetData></worksheet>';
  const preview=await extractor.extract(file(zip(files)));
  assert.equal(preview.sheets[0].truncated,true,invalidCell);
 }
});

test('duplicate worksheet cell references fail even beyond the preview limit or with empty/invalid values',async()=>{
 for(const second of ['<c r="B1"><v>999</v></c>','<c r="B1"><v>123456</v></c>','<c r="B1"/>','<c r="B1" t="e"><v>#REF!</v></c>']){
  const files=base();
  files['xl/worksheets/sheet1.xml']=files['xl/worksheets/sheet1.xml'].replace('</row>',second+'</row>');
  for(const cellLimit of [1,800])await assert.rejects(extractor.extract(file(zip(files)),{cellLimit}),/DUPLICATE_WORKSHEET_CELL_REFERENCE/);
 }
});
test('identical addresses in separate worksheets remain independent',async()=>{
 const files=base();
 files['xl/workbook.xml']='<workbook><sheets><sheet name="A" sheetId="1"/><sheet name="B" sheetId="2"/></sheets></workbook>';
 files['xl/worksheets/sheet2.xml']=files['xl/worksheets/sheet1.xml'];
 const preview=await extractor.extract(file(zip(files)));
 const {compare}=require('../codal-xlsx-match-v142.js');
 for(const sheetIndex of ['1','2'])assert.equal(compare(preview,{sheetIndex,labelCell:'A1',valueCell:'B1',expectedLabel:'سود خالص',expectedAmount:'123456'}).status,'LOCAL_XLSX_CELL_MATCH_UNVERIFIED');
});

test('rejects central and local ZIP CRC corruption even when declared sizes still match',async()=>{
 const changed=Buffer.from(zip(base(),{deflate:true}));
 const central=changed.indexOf(Buffer.from([0x50,0x4b,0x01,0x02]));
 assert.ok(central>0);
 const bad=(changed.readUInt32LE(central+16)^1)>>>0;
 changed.writeUInt32LE(bad,14);
 changed.writeUInt32LE(bad,central+16);
 await assert.rejects(extractor.extract(file(changed)),/ZIP_CRC_MISMATCH/);
});
test('rejects local versus central directory CRC disagreement',async()=>{
 const changed=Buffer.from(zip(base(),{deflate:false}));
 changed.writeUInt32LE(changed.readUInt32LE(14)^1,14);
 await assert.rejects(extractor.extract(file(changed)),/ZIP_LOCAL_CRC_MISMATCH/);
});
test('CRC32 implementation matches the standard ZIP test vector',()=>{
 assert.equal(crc32(Buffer.from('123456789')).toString(16),'cbf43926');
});

test('two declared worksheets cannot alias the same physical XML target',async()=>{
 for(const secondId of ['rId1','rId2']){
  const files=base();
  files['xl/workbook.xml']='<workbook><sheets><sheet name="A" sheetId="1" r:id="rId1"/><sheet name="B" sheetId="2" r:id="'+secondId+'"/></sheets></workbook>';
  files['xl/_rels/workbook.xml.rels']='<Relationships><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="/xl/worksheets/sheet1.xml"/></Relationships>';
  await assert.rejects(extractor.extract(file(zip(files))),/DUPLICATE_WORKSHEET_TARGET/);
 }
});
test('a missing declared worksheet without a relationship ID cannot silently shift later sheet indices',async()=>{
 const files=base();
 files['xl/workbook.xml']='<workbook><sheets><sheet name="A" sheetId="1"/><sheet name="Missing" sheetId="2"/><sheet name="C" sheetId="3"/></sheets></workbook>';
 files['xl/worksheets/sheet3.xml']=files['xl/worksheets/sheet1.xml'];
 await assert.rejects(extractor.extract(file(zip(files))),/MISSING_WORKSHEET_TARGET/);
});


test('missing or blank worksheet names cannot shift the next worksheet provenance',async()=>{
 for(const first of ['<sheet sheetId="1"/>','<sheet name="" sheetId="1"/>','<sheet name=" " sheetId="1"/>']){
  const files=base();
  files['xl/workbook.xml']='<workbook><sheets>'+first+'<sheet name="Second" sheetId="2"/></sheets></workbook>';
  files['xl/worksheets/sheet2.xml']='<worksheet><sheetData><c r="A1"><v>200</v></c></sheetData></worksheet>';
  await assert.rejects(extractor.extract(file(zip(files))),/INVALID_WORKSHEET_NAME/);
 }
});
test('valid worksheet names preserve original indices and distinct values',async()=>{
 const files=base();
 files['xl/workbook.xml']='<workbook><sheets><sheet name="First" sheetId="1"/><sheet name="Second" sheetId="2"/></sheets></workbook>';
 files['xl/worksheets/sheet2.xml']='<worksheet><sheetData><c r="A1"><v>200</v></c></sheetData></worksheet>';
 const result=await extractor.extract(file(zip(files)));
 assert.deepEqual(result.sheets.map(s=>[s.name,s.path,s.cells[0].text]),[['First','xl/worksheets/sheet1.xml','سود خالص'],['Second','xl/worksheets/sheet2.xml','200']]);
 assert.equal(result.figuresVerified,false);
});

 test('worksheet limit never silently omits a declared sheet or reports complete candidates',async()=>{
  const workbook=count=>{
   const files=base();
   files['xl/workbook.xml']='<workbook><sheets>'+Array.from({length:count},(_,i)=>'<sheet name="Sheet '+(i+1)+'" sheetId="'+(i+1)+'"/>').join('')+'</sheets></workbook>';
   for(let i=1;i<=count;i++)files['xl/worksheets/sheet'+i+'.xml']='<worksheet><sheetData><c r="A1" t="inlineStr"><is><t>EBITDA</t></is></c><c r="B1"><v>'+i+'</v></c></sheetData></worksheet>';
   return file(zip(files));
  };
  for(const count of [19,20]){
   const preview=await extractor.extract(workbook(count));
   assert.equal(preview.sheets.length,count);
   assert.equal(preview.workbookSheetCount,count);
   assert.equal(preview.parsedSheetCount,count);
   assert.equal(preview.truncatedSheets,false);
   const result=intake.analyzeXlsxPreview(preview);
   assert.equal(result.status,'CANDIDATES_FOR_MANUAL_REVIEW');
   assert.equal(result.candidateCount,count);
   assert.equal(result.truncated,false);
  }
  await assert.rejects(extractor.extract(workbook(21)),/WORKSHEET_LIMIT_EXCEEDED/);
 });

test('preserves validated merged-cell ranges for downstream privacy redaction',async()=>{
 const files=base();
 files['xl/worksheets/sheet1.xml']='<worksheet><mergeCells count="2"><mergeCell ref="B1:C1"/><mergeCell ref="D2:F4"/></mergeCells><sheetData><c r="A1" t="inlineStr"><is><t>عنوان</t></is></c></sheetData></worksheet>';
 const preview=await extractor.extract(file(zip(files)));
 assert.deepEqual(preview.sheets[0].mergedRanges,[
  {ref:'B1:C1',startCell:'B1',endCell:'C1',startColumn:2,endColumn:3,startRow:1,endRow:1},
  {ref:'D2:F4',startCell:'D2',endCell:'F4',startColumn:4,endColumn:6,startRow:2,endRow:4}
 ]);
});
test('malformed, duplicated, reversed and count-mismatched merged ranges fail closed',async()=>{
 const invalid=[
  '<mergeCells count="1"><mergeCell ref="B1:C1"></mergeCell></mergeCells>',
  '<mergeCells count="1"><mergeCell ref="B1:C1"/><mergeCell ref="B1:C1"/></mergeCells>',
  '<mergeCells count="1"><mergeCell ref="C1:B1"/></mergeCells>',
  '<mergeCells count="2"><mergeCell ref="B1:C1"/></mergeCells>',
  '<mergeCells count="1"><mergeCell ref="XFE1:XFF1"/></mergeCells>',
  '<mergeCells count="1"><mergeCell ref="A1048577:B1048578"/></mergeCells>'
 ];
 for(const mergeXml of invalid){
  const files=base();
  files['xl/worksheets/sheet1.xml']='<worksheet>'+mergeXml+'<sheetData/></worksheet>';
  await assert.rejects(extractor.extract(file(zip(files))));
 }
});
