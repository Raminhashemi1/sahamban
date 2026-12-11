'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {selectAttachment,fileNameKey}=require('./codal-tsetmc-fallback-v151.cjs');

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

test('normalizes quoted filenames, whitespace, and Persian/Arabic letter variants',()=>{
 assert.equal(fileNameKey('"  گزارش  كدال.pdf  "'),'گزارش كدال.pdf');
 assert.equal(selectAttachment(
  [{...byTrace[0],fileName:'گزارش تفسیری مدیریت(کدال) 14050631-O.pdf'}],
  [{...byMainRow,fileName:'"گزارش تفسیری مدیریت(کدال) 14050631-O.pdf"'}],
  latest,'1646290'
 ).rowOrder,1);
});
