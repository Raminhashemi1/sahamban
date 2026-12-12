'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {selectAttachment,fileNameKey,detectAttachmentMagic}=require('./codal-tsetmc-fallback-v151.cjs');

const latest={attachmentID:693628,fileName:'"گزارش تفسیری مدیریت(کدال)  14050631-O.pdf"',fileExtension:'pdf'};
const byTrace=[{id:693628,tracingNo:'1646290',rowOrder:1,
 fileName:'"گزارش تفسیری مدیریت(کدال)  14050631-O.pdf"',fileExtension:'pdf'}];
const byMainRow=[{id:693628,tracingNo:null,rowOrder:0,
 fileName:'"گزارش تفسیری مدیریت(کدال)  14050631-O.pdf"',fileExtension:'pdf'}];

test('uses rowOrder from tracing-number metadata, never the main-row placeholder zero',()=>{
 const selected=selectAttachment(byTrace,byMainRow,latest,'1646290');
 assert.deepEqual(selected,{id:693628,rowOrder:1,
  fileName:'"گزارش تفسیری مدیریت(کدال)  14050631-O.pdf"',fileExtension:'pdf'});
});

test('rejects zero, missing, or out-of-range tracing rowOrder',()=>{
 for(const rowOrder of [0,-1,101,NaN,null,undefined]){
  assert.equal(selectAttachment([{...byTrace[0],rowOrder}],byMainRow,latest,'1646290'),null);
 }
});

test('requires a unique match in both metadata endpoints',()=>{
 assert.equal(selectAttachment(byTrace,[],latest,'1646290'),null);
 assert.equal(selectAttachment([...byTrace,{...byTrace[0]}],byMainRow,latest,'1646290'),null);
 assert.equal(selectAttachment(byTrace,[{...byMainRow,fileName:'other.pdf'}],latest,'1646290'),null);
 assert.equal(selectAttachment([{...byTrace[0],tracingNo:'1646291'}],byMainRow,latest,'1646290'),null);
});

test('normalizes quoted filenames, repeated whitespace, and Arabic/Persian kaf',()=>{
 assert.equal(fileNameKey('"گزارش  كدال.pdf"'),'گزارش کدال.pdf');
});

test('classifies PDF, XLSX, XLS and HTML bytes using their actual signatures',()=>{
 assert.equal(detectAttachmentMagic(Buffer.from('%PDF-1.7\\n')),'PDF');
 assert.equal(detectAttachmentMagic(Buffer.from([0x50,0x4b,0x03,0x04,0,0,0,0])),'ZIP_OR_XLSX');
 assert.equal(detectAttachmentMagic(Buffer.from([0xd0,0xcf,0x11,0xe0,0xa1,0xb1,0x1a,0xe1])),'OLE_XLS');
 assert.equal(detectAttachmentMagic(Buffer.from('<html>blocked</html>'),'text/html'),'HTML_DOCUMENT');
 assert.equal(detectAttachmentMagic(Buffer.from('not a document')),'UNCLASSIFIED_BYTES');
});
