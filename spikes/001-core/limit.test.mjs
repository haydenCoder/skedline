import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseGrid, buildSkedPlan, serializePlanCsv, MAX_PLANS} from './geo.mjs';

const a = parseGrid('JN58gx');
const b = parseGrid('IO91wm');

test('MAX_PLANS is a bounded exported constant (100)', () => {
  assert.equal(MAX_PLANS, 100);
});

test('serializing more than MAX_PLANS plans is rejected with the limit named', () => {
  const plans = [];
  for (let i = 0; i < MAX_PLANS + 1; i += 1) {
    const p = buildSkedPlan({band: '20m', utcMinutes: i, from: a, to: b, utcDate: '2027-01-01', id: 'p' + i});
    plans.push(p.plan);
  }
  const r = serializePlanCsv(plans);
  assert.equal(r.ok, false);
  assert.match(r.reason, /100/);
});

test('exactly MAX_PLANS plans serialize fine', () => {
  const plans = [];
  for (let i = 0; i < MAX_PLANS; i += 1) {
    const p = buildSkedPlan({band: '20m', utcMinutes: i, from: a, to: b, utcDate: '2027-01-01', id: 'p' + i});
    plans.push(p.plan);
  }
  const r = serializePlanCsv(plans);
  assert.equal(r.ok, true, r.reason || '');
  const lines = r.csv.trimEnd().split('\n');
  assert.equal(lines.length, MAX_PLANS + 1);
});
