'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const app = fs.readFileSync('app.js', 'utf8');
const start = app.indexOf('const $ = id => document.getElementById(id);');
const end = app.indexOf('function playBeep()', start);
if (start < 0 || end < 0) throw new Error('Could not isolate the existing position-size calculator block.');
const calculatorSource = app.slice(start, end);

function makeElement(value = '') {
  return {
    value: String(value),
    textContent: '',
    listeners: {},
    addEventListener(event, callback) { this.listeners[event] = callback; }
  };
}

function createCalculator(values) {
  const elements = Object.fromEntries(
    Object.entries(values).map(([id, value]) => [id, makeElement(value)])
  );
  for (const id of ['calculate', 'calcResult']) {
    if (!elements[id]) elements[id] = makeElement();
  }
  const context = vm.createContext({
    document: { getElementById: id => elements[id] || null },
    Intl, Number, String, Math
  });
  vm.runInContext(calculatorSource, context, { filename: 'app.js#position-size-v87' });
  return {
    elements,
    calculate() { elements.calculate.listeners.click(); },
    result() { return elements.calcResult.textContent; }
  };
}

function latinDigits(value) {
  return String(value)
    .replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d))
    .replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d))
    .replace(/[٬،]/g, ',')
    .replace(/٫/g, '.');
}

function numericResult(text, label) {
  const normalized = latinDigits(text);
  const match = normalized.match(new RegExp(label + ':\\s*([0-9,]+)'));
  assert.ok(match, `Missing "${label}" in result: ${text}`);
  return Number(match[1].replace(/,/g, ''));
}

const valid = {
  capital: '100000000',
  risk: '1',
  entry: '10000',
  stop: '9000',
  target: '12000',
  budget: '20000000'
};

test('uses the existing app.js calculator and computes the nominal case', () => {
  const h = createCalculator(valid);
  h.calculate();
  assert.equal(numericResult(h.result(), 'سقف خرید محاسباتی'), 1000);
  assert.equal(numericResult(h.result(), 'ارزش خرید'), 10000000);
  assert.equal(numericResult(h.result(), 'زیان نظری تا حد ضرر'), 1000000);
  assert.equal(numericResult(h.result(), 'سود نظری تا حد سود'), 2000000);
  assert.match(latinDigits(h.result()), /نسبت سود به زیان: 3/);
});

test('caps quantity by the risk budget when risk is the binding constraint', () => {
  const h = createCalculator({ ...valid, risk: '0.5' });
  h.calculate();
  assert.equal(numericResult(h.result(), 'سقف خرید محاسباتی'), 500);
  assert.equal(numericResult(h.result(), 'زیان نظری تا حد ضرر'), 500000);
});

test('caps quantity by the transaction budget when capital risk permits more', () => {
  const h = createCalculator({ ...valid, risk: '10', budget: '5000000' });
  h.calculate();
  assert.equal(numericResult(h.result(), 'سقف خرید محاسباتی'), 500);
  assert.equal(numericResult(h.result(), 'ارزش خرید'), 5000000);
});

test('rounds quantity down so theoretical loss does not exceed the allowed risk', () => {
  const h = createCalculator({
    capital: '1000000', risk: '1', entry: '100',
    stop: '97', target: '110', budget: '1000000'
  });
  h.calculate();
  assert.equal(numericResult(h.result(), 'سقف خرید محاسباتی'), 3333);
  assert.equal(numericResult(h.result(), 'زیان نظری تا حد ضرر'), 9999);
});

test('accepts a zero stop only when the rest of the inputs are valid', () => {
  const h = createCalculator({ ...valid, stop: '0' });
  h.calculate();
  assert.equal(numericResult(h.result(), 'سقف خرید محاسباتی'), 1000);
  assert.equal(numericResult(h.result(), 'زیان نظری تا حد ضرر'), 10000000);
});

test('returns zero shares when the budget cannot buy one share', () => {
  const h = createCalculator({ ...valid, budget: '9999' });
  h.calculate();
  assert.equal(numericResult(h.result(), 'سقف خرید محاسباتی'), 0);
  assert.equal(numericResult(h.result(), 'ارزش خرید'), 0);
});

test('parses Persian and Arabic-Indic digits from the calculator inputs', () => {
  const h = createCalculator({
    capital: '۱۰۰۰۰۰۰۰۰', risk: '۱', entry: '۱۰۰۰۰',
    stop: '۹۰۰۰', target: '۱۲۰۰۰', budget: '۲۰۰۰۰۰۰۰'
  });
  h.calculate();
  assert.equal(numericResult(h.result(), 'سقف خرید محاسباتی'), 1000);
});

test('rejects invalid boundary inputs without producing a calculated position', async t => {
  const invalidCases = [
    ['zero capital', { capital: '0' }],
    ['negative capital', { capital: '-1' }],
    ['zero risk', { risk: '0' }],
    ['risk above 100 percent', { risk: '100.01' }],
    ['zero entry', { entry: '0' }],
    ['negative stop', { stop: '-1' }],
    ['stop equal to entry', { stop: '10000' }],
    ['stop above entry', { stop: '10001' }],
    ['target equal to entry', { target: '10000' }],
    ['target below entry', { target: '9999' }],
    ['zero transaction budget', { budget: '0' }],
    ['negative transaction budget', { budget: '-1' }],
    ['non-numeric entry', { entry: 'not-a-number' }]
  ];
  for (const [name, override] of invalidCases) {
    await t.test(name, () => {
      const h = createCalculator({ ...valid, ...override });
      h.calculate();
      assert.match(h.result(), /مقادیر معتبر وارد کنید/);
      assert.doesNotMatch(h.result(), /سقف خرید محاسباتی/);
    });
  }
});

test.todo('add a safe-integer/overflow guard before allowing extremely large quantities to be reported');
