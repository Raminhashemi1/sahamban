'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const app = fs.readFileSync('app.js', 'utf8');
const start = app.indexOf("const $ = id => document.getElementById(id);");
const end = app.indexOf('function playBeep()', start);
if (start < 0 || end < 0) throw new Error('Could not isolate the position-size calculator.');
const calculatorSource = app.slice(start, end);

function element(value = '') {
  return { value: String(value), textContent: '', listeners: {},
    addEventListener(event, callback) { this.listeners[event] = callback; } };
}
function calculator(values) {
  const elements = Object.fromEntries(Object.entries(values).map(([k, v]) => [k, element(v)]));
  for (const id of ['calculate', 'calcResult']) if (!elements[id]) elements[id] = element();
  const context = vm.createContext({
    document: { getElementById: id => elements[id] || null },
    Intl, Number, String, Math
  });
  vm.runInContext(calculatorSource, context, { filename: 'app.js#position-size' });
  return { run: () => elements.calculate.listeners.click(), output: () => elements.calcResult.textContent };
}
function latin(text) {
  return String(text)
    .replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d))
    .replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d))
    .replace(/٬/g, ',').replace(/٫/g, '.');
}
function numberFrom(output, label) {
  const m = latin(output).match(new RegExp(label + ':\\s*([0-9,]+)'));
  assert.ok(m, 'Missing ' + label + ' in: ' + output);
  return Number(m[1].replace(/,/g, ''));
}
const valid = { capital: '1000000', risk: '1', entry: '100', stop: '90', target: '130', budget: '500000' };

test('grouped Persian UI inputs feed canonical numbers into the real calculator', () => {
  const ui = fs.readFileSync('persian-ui.js', 'utf8');
  const blockStart = ui.indexOf(' const persian=s=>');
  const blockEnd = ui.indexOf(' const skip=new Set', blockStart);
  assert.ok(blockStart >= 0 && blockEnd > blockStart, 'Could not isolate Persian input formatter');
  class FakeInput {
    constructor(id, value) {
      this.id = id; this.tagName = 'INPUT'; this.type = 'number';
      this.dataset = { moneyFormat: 'grouped' };
      this._value = String(value); this.listeners = {};
      this.selectionStart = this._value.length; this.selectionEnd = this._value.length;
    }
    get value() { return this._value; }
    set value(v) { this._value = String(v); }
    addEventListener(name, fn) { this.listeners[name] = fn; }
    setSelectionRange(a, b) { this.selectionStart = a; this.selectionEnd = b; }
  }
  const ids = {
    capital: new FakeInput('capital','1000000'),
    risk: new FakeInput('risk','1'),
    entry: new FakeInput('entry','100'),
    stop: new FakeInput('stop','90'),
    target: new FakeInput('target','130'),
    budget: new FakeInput('budget','500000')
  };
  const calcButton = { listeners:{}, addEventListener(name,fn){this.listeners[name]=fn;} };
  const result = { textContent:'' };
  const context = vm.createContext({
    document: {
      querySelectorAll: () => Object.values(ids),
      getElementById: id => ids[id] || (id==='calculate'?calcButton:id==='calcResult'?result:null)
    },
    HTMLInputElement: FakeInput, Intl, Number, String, Math
  });
  vm.runInContext(ui.slice(blockStart,blockEnd), context, {filename:'persian-ui.js#money-inputs'});
  assert.equal(ids.capital.type, 'text');
  assert.equal(ids.capital.value, '1000000');
  assert.equal(ids.capital._value, '۱٬۰۰۰٬۰۰۰');
  // Simulate the user entering a grouped Persian numeral in the visible input.
  Object.getOwnPropertyDescriptor(FakeInput.prototype,'value').set.call(ids.capital,'۲٬۵۰۰٬۰۰۰');
  ids.capital.listeners.input();
  assert.equal(ids.capital.value, '2500000');
  assert.equal(ids.capital._value, '۲٬۵۰۰٬۰۰۰');

  const start = app.indexOf("const $ = id => document.getElementById(id);");
  const end = app.indexOf('function playBeep()', start);
  vm.runInContext(app.slice(start,end), context, {filename:'app.js#position-size'});
  calcButton.listeners.click();
  assert.match(result.textContent, /سقف خرید محاسباتی/);
  const match = result.textContent.match(/سقف خرید محاسباتی: ([^ ]+)/);
  assert.ok(match, result.textContent);
  assert.equal(Number(latin(match[1]).replace(/,/g,'')), 2500);
});
test('valid sizing respects both risk and budget caps', () => {
  const h = calculator(valid); h.run();
  assert.equal(numberFrom(h.output(), 'سقف خرید محاسباتی'), 1000);
  assert.equal(numberFrom(h.output(), 'ارزش خرید'), 100000);
  assert.equal(numberFrom(h.output(), 'زیان نظری تا حد ضرر'), 10000);
  assert.equal(numberFrom(h.output(), 'سود نظری تا حد سود'), 30000);
});
test('Persian and Arabic-Indic digits are accepted', () => {
  const h = calculator({ capital:'۱۰۰۰۰۰۰', risk:'۱', entry:'۱۰۰', stop:'۹۰', target:'۱۳۰', budget:'۵۰۰۰۰۰' });
  h.run(); assert.equal(numberFrom(h.output(), 'سقف خرید محاسباتی'), 1000);
});
test('Arabic-Indic digits are accepted', () => {
  const h = calculator({ capital:'١٠٠٠٠٠٠', risk:'١', entry:'١٠٠', stop:'٩٠', target:'١٣٠', budget:'٥٠٠٠٠٠' });
  h.run(); assert.equal(numberFrom(h.output(), 'سقف خرید محاسباتی'), 1000);
});
test('fractional risk percentage is accepted while monetary fields remain integral', () => {
  const h = calculator({ ...valid, risk:'0.5' }); h.run();
  assert.equal(numberFrom(h.output(), 'سقف خرید محاسباتی'), 500);
});
test('risk percentage must be greater than zero and at most 100', () => {
  for (const risk of ['0', '-1', '100.01', 'NaN', 'Infinity']) {
    const h = calculator({ ...valid, risk }); h.run();
    assert.match(h.output(), /درصد ریسک/);
  }
});
test('monetary inputs reject fractions, NaN and unsafe integers', () => {
  for (const [field, value] of [['capital','1000.5'],['entry','NaN'],['stop','Infinity'],['target',String(Number.MAX_SAFE_INTEGER + 1)],['budget','10.25']]) {
    const h = calculator({ ...valid, [field]: value }); h.run();
    assert.match(h.output(), /عدد صحیح در محدوده دقیق/);
  }
});
test('capital, budget and entry must be positive', () => {
  for (const [field, value] of [['capital','0'],['capital','-1'],['budget','0'],['budget','-1'],['entry','0'],['entry','-1']]) {
    const h = calculator({ ...valid, [field]: value }); h.run();
    assert.match(h.output(), /باید مثبت/);
  }
});
test('accepts a zero stop only when the remaining inputs are valid', () => {
  const ui = calculator({ ...valid, stop: '0' });
  ui.run();
  assert.equal(numberFrom(ui.output(), 'سقف خرید محاسباتی'), 100);
  assert.equal(numberFrom(ui.output(), 'ارزش خرید'), 10000);
  assert.equal(numberFrom(ui.output(), 'زیان نظری تا حد ضرر'), 10000);
});

test('stop must be nonnegative and strictly below entry', () => {
  for (const stop of ['-1','100','101']) {
    const h = calculator({ ...valid, stop }); h.run();
    assert.match(h.output(), /حد ضرر/);
  }
});
test('target must be strictly above entry', () => {
  for (const target of ['100','99']) {
    const h = calculator({ ...valid, target }); h.run();
    assert.match(h.output(), /حد سود/);
  }
});
test('quantity is rounded down and never breaches risk or capital budget', () => {
  const h = calculator({ capital:'1000000', risk:'1', entry:'100', stop:'97', target:'110', budget:'1000000' });
  h.run();
  assert.equal(numberFrom(h.output(), 'سقف خرید محاسباتی'), 3333);
  assert.equal(numberFrom(h.output(), 'زیان نظری تا حد ضرر'), 9999);
});
test('rejects capital above the approved domain ceiling before sizing', () => {
  const h = calculator({ ...valid, capital:String(Number.MAX_SAFE_INTEGER) });
  h.run();
  assert.match(h.output(), /حداکثر سرمایه و بودجه/);
  assert.doesNotMatch(h.output(), /سقف خرید محاسباتی/);
});
test('fractional risk budget is floored exactly at safe-integer magnitudes', () => {
  const capital='743201206';
  const h=calculator({
    capital, risk:'35.1', entry:'2', stop:'1', target:'3',
    budget:capital
  });
  h.run();
  assert.equal(numberFrom(h.output(),'سقف خرید محاسباتی'),260863623);
  assert.equal(numberFrom(h.output(),'زیان نظری تا حد ضرر'),260863623);
});

test('enforces approved capital, budget and per-share price ceilings', () => {
  for (const [field,value,pattern] of [
    ['capital','100000000000001',/حداکثر سرمایه و بودجه/],
    ['budget','100000000000001',/حداکثر سرمایه و بودجه/],
    ['entry','9000001',/حداکثر قیمت/],
    ['stop','9000001',/حداکثر قیمت/],
    ['target','9000001',/حداکثر قیمت/]
  ]) {
    const h=calculator({ ...valid, [field]:value }); h.run();
    assert.match(h.output(),pattern,field+' must be bounded');
    assert.doesNotMatch(h.output(),/سقف خرید محاسباتی/);
  }
});
test('accepts the exact capital, budget and price ceilings', () => {
  const h=calculator({
    capital:'100000000000000',budget:'100000000000000',
    risk:'1',entry:'8999999',stop:'8999998',target:'9000000'
  });
  h.run();
  assert.match(h.output(),/سقف خرید محاسباتی/);
  assert.ok(numberFrom(h.output(),'ارزش خرید')<=100000000000000);
});
test('rejects a calculated quantity above one billion shares', () => {
  const h=calculator({
    capital:'2000000000',budget:'2000000000',
    risk:'100',entry:'1',stop:'0',target:'2'
  });
  h.run();
  assert.match(h.output(),/سقف مجاز یک میلیارد سهم/);
  assert.doesNotMatch(h.output(),/سقف خرید محاسباتی/);
});
test('accepts the one-billion-share boundary with the maximum supported target price', () => {
  const h=calculator({
    capital:'1000000000',budget:'1000000000',
    risk:'100',entry:'1',stop:'0',target:'9000000'
  });
  h.run();
  assert.equal(numberFrom(h.output(),'سقف خرید محاسباتی'),1000000000);
  assert.equal(numberFrom(h.output(),'سود نظری تا حد سود'),8999999000000000);
});
test('risk percentage supports four decimal places and rejects finer precision', () => {
  const accepted=calculator({
    capital:'10000000000',budget:'10000000000',
    risk:'0.0001',entry:'2',stop:'1',target:'3'
  });
  accepted.run();
  assert.equal(numberFrom(accepted.output(),'سقف خرید محاسباتی'),10000);
  const rejected=calculator({ ...valid,risk:'0.00001' });
  rejected.run();
  assert.match(rejected.output(),/حداکثر تا چهار رقم اعشار/);
});
test('independent reference model matches 100 deterministic position-sizing cases', () => {
  for (let i=1;i<=100;i++) {
    const capital=100000+i*17321;
    const entry=500+i*37;
    const stop=Math.max(0,entry-(1+(i*19)%Math.max(2,Math.floor(entry/2))));
    const target=entry+1+(i*13)%500;
    const risk=[0.1,0.25,0.5,1,1.5,2,3,5][i%8];
    const budget=10000+(i*7919)%(capital*2);
    const riskText=String(risk);
    const [riskWhole,riskFraction='']=riskText.split('.');
    const riskScale=10n**BigInt(riskFraction.length);
    const allowed=Number((BigInt(capital)*BigInt(riskWhole+riskFraction))/(100n*riskScale));
    const limit=Math.min(budget,capital);
    const expected=Math.max(0,Math.floor(Math.min(allowed/(entry-stop),limit/entry)));
    const h=calculator({capital,risk,entry,stop,target,budget});
    h.run();
    assert.equal(numberFrom(h.output(),'سقف خرید محاسباتی'),expected,'quantity case '+i);
    assert.ok(expected*(entry-stop)<=allowed,'risk cap case '+i);
    assert.ok(expected*entry<=limit,'cash cap case '+i);
  }
});
test('zero-sized position remains valid when budget cannot buy one share', () => {
  const h = calculator({ ...valid, budget:'99' }); h.run();
  assert.equal(numberFrom(h.output(), 'سقف خرید محاسباتی'), 0);
  assert.equal(numberFrom(h.output(), 'ارزش خرید'), 0);
});
