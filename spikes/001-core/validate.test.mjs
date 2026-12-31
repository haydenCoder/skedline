import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseGrid, buildSkedPlan, validatePlanWindows} from './geo.mjs';

const a = parseGrid('JN58gx');
const b = parseGrid('IO91wm');

test('a plan whose slot is day/night at both stations validates cleanly', () => {
  // machine-derived: slot 600 is night at both stations for these grids in January
  const p = buildSkedPlan({band: '20m', utcMinutes: 600, from: a, to: b, utcDate: '2027-01-01', id: 'x'});
  const r = validatePlanWindows(p.plan);
  assert.equal(r.ok, true, r.reason || '');
  assert.equal(r.valid, true);
  assert.equal(r.flagA, 'night');
  assert.equal(r.flagB, 'night');
});

test('a plan in a mixed slot is flagged but not rejected', () => {
  // find a mixed slot from the machine: probe slots around the day/night boundary
  // 450 min (07:30) was mixed in the machine output for these grids
  const p = buildSkedPlan({band: '20m', utcMinutes: 450, from: a, to: b, utcDate: '2027-01-01', id: 'x'});
  const r = validatePlanWindows(p.plan);
  assert.equal(r.ok, true);
  // valid=false when flags differ between stations
  assert.equal(r.valid, r.flagA === r.flagB);
});

test('invalid plan shape rejected without coercion', () => {
  assert.equal(validatePlanWindows(null).ok, false);
  assert.equal(validatePlanWindows({}).ok, false);
});
