'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

function parseCsv(source) {
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;

  for (let i = 0; i < source.length; i++) {
    const ch = source[i];
    if (quoted) {
      if (ch === '"' && source[i + 1] === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        quoted = false;
      } else {
        field += ch;
      }
    } else if (ch === '"' && field.length === 0) {
      quoted = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\n') {
      row.push(field.replace(/\r$/, ''));
      if (row.some(value => value.length > 0)) rows.push(row);
      row = [];
      field = '';
    } else if (ch !== '\r') {
      field += ch;
    }
  }

  assert.equal(quoted, false, 'CSV must not end inside a quoted field');
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  const headers = rows.shift();
  assert.ok(Array.isArray(headers) && headers.length > 0, 'CSV header row is required');
  assert.equal(new Set(headers).size, headers.length, 'CSV headers must be unique');

  return rows.map((cells, index) => {
    assert.equal(cells.length, headers.length, 'column count mismatch on CSV data row ' + (index + 2));
    return Object.fromEntries(headers.map((header, i) => [header, cells[i]]));
  });
}

const ledgerPath = path.join(__dirname, '..', 'data', 'market', 'folad', 'pre2020-secondary-event-ledger.csv');
const rows = parseCsv(fs.readFileSync(ledgerPath, 'utf8'));
const close = (a, b, tolerance = 1e-10) => Math.abs(a - b) <= tolerance;

test('pre-2020 Folad evidence ledger has 16 unique, explicitly classified leads', () => {
  assert.equal(rows.length, 16);
  assert.equal(new Set(rows.map(row => row.event_id)).size, 16);
  assert.equal(rows.filter(row => row.candidate_class === 'capital_increase_lead').length, 5);
  assert.equal(rows.filter(row => row.candidate_class === 'dps_amount_lead').length, 11);
  for (const row of rows) {
    assert.match(row.secondary_adjustment_date_jalali, /^\d{4}-\d{2}-\d{2}$/);
    assert.ok(row.event_id.startsWith('FOLAD-PRE2020-'));
  }
});

test('all eleven DPS rows match only the displayed amount, not an authorized event factor', () => {
  const dpsRows = rows.filter(row => row.candidate_class === 'dps_amount_lead');
  for (const row of dpsRows) {
    const displayedDifferenceToman = Number(row.displayed_difference_toman);
    const reportedDpsRial = Number(row.reported_dps_rial);
    assert.ok(Number.isFinite(displayedDifferenceToman));
    assert.ok(Number.isFinite(reportedDpsRial));
    assert.equal(displayedDifferenceToman * 10, reportedDpsRial, row.event_id + ' amount-only cross-check');
    assert.equal(row.dps_amount_crosscheck, 'MATCH_AMOUNT_ONLY');
  }
  assert.equal(dpsRows.length, 11);
});

test('all five capital rows preserve the separate share-count ratio', () => {
  const capitalRows = rows.filter(row => row.candidate_class === 'capital_increase_lead');
  for (const row of capitalRows) {
    const before = Number(row.shares_before);
    const after = Number(row.shares_after);
    const factor = Number(row.share_factor_before_over_after);
    assert.ok(Number.isFinite(before) && before > 0);
    assert.ok(Number.isFinite(after) && after > before);
    assert.ok(close(before / after, factor), row.event_id + ' share ratio mismatch');
    assert.equal(row.dps_amount_crosscheck, 'NOT_APPLICABLE');
  }
  assert.equal(capitalRows.length, 5);
});

test('the 1392 dual-meeting window is kept compound and separate from the capital event', () => {
  const dividend = rows.find(row => row.secondary_adjustment_date_jalali === '1392-04-31');
  const capital = rows.find(row => row.secondary_adjustment_date_jalali === '1392-05-05');
  assert.ok(dividend && capital);
  assert.equal(dividend.compound_action_window, 'identified');
  assert.equal(capital.compound_action_window, 'identified');
  assert.equal(dividend.reported_dps_rial, '650');
  assert.equal(capital.shares_before, '25800000000');
  assert.equal(capital.shares_after, '36000000000');
});

test('only the two earliest DPS leads lack a direct CODAL AGM decision; evidence does not authorize dates or adjustments', () => {
  const uncapturedIds = ['FOLAD-PRE2020-001', 'FOLAD-PRE2020-002'];
  const uncaptured = rows.filter(row => row.official_codal_original_captured === 'false');
  const captured = rows.filter(row => row.official_codal_original_captured === 'true');

  assert.deepEqual(uncaptured.map(row => row.event_id), uncapturedIds);
  assert.equal(captured.length, 14);

  for (const row of rows) {
    const expectedCaptured = !uncapturedIds.includes(row.event_id);
    assert.equal(row.official_codal_original_captured, expectedCaptured ? 'true' : 'false', row.event_id);
    if (expectedCaptured) {
      assert.match(row.source_bundle, /CODAL_DIRECT/, row.event_id + ' must reference a direct CODAL capture');
    }
    assert.equal(row.official_effective_date_jalali, '', row.event_id);
    assert.equal(row.official_ex_date_jalali, '', row.event_id);
    assert.equal(row.adjustment_factor_authorized, 'false', row.event_id);
    assert.equal(row.total_return_approved, 'false', row.event_id);
  }
});
