'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');

const source=fs.readFileSync('broker-import.js','utf8');
const numberStart=source.indexOf('function num(v){');
const delimiterStart=source.indexOf('function detectCsvDelimiter(text){');
const csvStart=source.indexOf('function csv(text){');
const csvEnd=source.indexOf('\n// Read modern .xlsx',csvStart);
const numberEnd=source.indexOf('\nfunction detectCsvDelimiter(text){',numberStart);
assert.ok(numberStart>=0&&numberEnd>numberStart,'numeric parser must exist');
assert.ok(delimiterStart>=0&&csvStart>delimiterStart&&csvEnd>csvStart,'CSV delimiter and parser functions must exist');
const context=vm.createContext({Number,String,Error});
vm.runInContext(source.slice(numberStart,numberEnd)+'\n'+source.slice(delimiterStart,csvEnd),context);
const parse=text=>Array.from(context.csv(text),row=>Array.from(row));
const number=context.num;

test('CSV parser preserves quoted delimiters and escaped double quotes',()=>{
 assert.deepEqual(parse('Symbol,Note,Qty\nفولاد,"گزارش, گروه الف",10'),[
  ['Symbol','Note','Qty'],['فولاد','گزارش, گروه الف','10']
 ]);
 assert.deepEqual(parse('Symbol,Note,Qty\nفولاد,"گزارش ""ویژه""; تایید",10'),[
  ['Symbol','Note','Qty'],['فولاد','گزارش "ویژه"; تایید','10']
 ]);
});

test('CSV parser accepts semicolon and tab separated files without rewriting quoted content',()=>{
 assert.deepEqual(parse('Symbol;Note;Qty\nفولاد;"کارمزد; مالیات";10'),[
  ['Symbol','Note','Qty'],['فولاد','کارمزد; مالیات','10']
 ]);
 assert.deepEqual(parse('Symbol;Qty;Buy;Current\nفولاد;10;1,000;1,100'),[
  ['Symbol','Qty','Buy','Current'],['فولاد','10','1,000','1,100']
 ]);
 assert.deepEqual(parse('Symbol\tQty\tBuy\tCurrent\nفولاد\t10\t1,000\t1,100'),[
  ['Symbol','Qty','Buy','Current'],['فولاد','10','1,000','1,100']
 ]);
 assert.deepEqual(parse('\nSymbol;Qty;Buy;Current\nفولاد;10;1,000;1,100'),[
  ['Symbol','Qty','Buy','Current'],['فولاد','10','1,000','1,100']
 ]);
 assert.equal(number(parse('Symbol;Qty;Buy;Current\nفولاد;10;1,000;1,100')[1][2]),1000);
});

test('CSV parser preserves non-selected separators and ignores quoted delimiters during detection',()=>{
 assert.deepEqual(parse('Symbol,Note,Qty\nفولاد,کارمزد; مالیات,10'),[
  ['Symbol','Note','Qty'],['فولاد','کارمزد; مالیات','10']
 ]);
 assert.deepEqual(parse('Symbol;Note;Qty\nفولاد;کارمزد, مالیات;10'),[
  ['Symbol','Note','Qty'],['فولاد','کارمزد, مالیات','10']
 ]);
 assert.deepEqual(parse('Symbol\tNote\tQty\nفولاد\tکارمزد, مالیات; اضافی\t10'),[
  ['Symbol','Note','Qty'],['فولاد','کارمزد, مالیات; اضافی','10']
 ]);
 assert.deepEqual(parse('"Symbol, ID";Qty;Buy\n"فولاد, الف";10;1,000'),[
  ['Symbol, ID','Qty','Buy'],['فولاد, الف','10','1,000']
 ]);
});

test('CSV parser handles CRLF, trailing newlines, blank rows and quoted line breaks',()=>{
 assert.deepEqual(parse('Symbol,Qty\r\nفولاد,10\r\n\r\nخودرو,20\r\n'),[
  ['Symbol','Qty'],['فولاد','10'],['خودرو','20']
 ]);
 assert.deepEqual(parse('Symbol,Note,Qty\nفولاد,"خط اول\nخط دوم",10'),[
  ['Symbol','Note','Qty'],['فولاد','خط اول\nخط دوم','10']
 ]);
});

test('CSV import does not globally rewrite semicolons inside quoted data',()=>{
 assert.doesNotMatch(source,/data\.replace\(\/;\/g,','\)/);
});

test('CSV parser rejects quotes inside unquoted fields and trailing text after a closing quote',()=>{
 assert.throws(()=>parse('Symbol,Qty\nfoo"bar",10'),/نقل‌قول/);
 assert.throws(()=>parse('Symbol,Qty\n"فولاد"junk,10'),/ساختار نقل‌قول/);
});

test('CSV parser rejects unterminated quoted fields instead of returning corrupted rows',()=>{
 assert.throws(()=>parse('Symbol,Note,Qty\nفولاد,"گزارش ناقص,10'),/نقل‌قول ناقص/);
});

test('broker numeric parser normalizes Persian/Arabic digits and localized separators',()=>{
 assert.equal(number('۱٬۲۳۴٫۵'),1234.5);
 assert.equal(number('١,٢٣٤.٥'),1234.5);
 assert.equal(number('1,234.50'),1234.5);
 assert.ok(Number.isNaN(number('')));
 assert.ok(Number.isNaN(number('نامعتبر')));
});
