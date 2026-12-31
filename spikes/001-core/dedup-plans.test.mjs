import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseGrid, buildSkedPlan, dedupePlans} from './geo.mjs';

const a = parseGrid('JN58gx');
const b = parseGrid('IO91wm');

test('plans with identical date+minutes+band collapse, first id wins', () => {
  const p1 = buildSkedPlan({band: '20m', utcMinutes: 600, from: a, to: b, utcDate: '2027-01-01', id: 'first'});
  const p2 = buildSkedPlan({band: '20m', utcMinutes: 600, from: a, to: b, utcDate: '2027-01-01', id: 'second'});
  const p3 = buildSkedPlan({band: '40m', utcMinutes: 600, from: a, to: b, utcDate: '2027-01-01', id: 'third'});
  const r = dedupePlans([p1.plan, p2.plan, p3.plan]);
  assert.equal(r.ok, true, r.reason || '');
  assert.equal(r.plans.length, 2);
  assert.equal(r.removed, 1);
  assert.ok(r.plans.some(p => p.id === 'first'));
  assert.ok(!r.plans.some(p => p.id === 'second'));
});

test('different minutes or bands are never collapsed', () => {
  const p1 = buildSkedPlan({band: '20m', utcMinutes: 600, from: a, to: b, utcDate: '2027-01-01', id: 'a'});
  const p2 = buildSkedPlan({band: '20m', utcMinutes: 601, from: a, to: b, utcDate: '2027-01-01', id: 'b'});
  const r = dedupePlans([p1.plan, p2.plan]);
  assert.equal(r.removed, 0);
  assert.equal(r.plans.length, 2);
});

test('invalid input rejected without coercion', () => {
  assert.equal(dedupePlans('nope').ok, false);
  assert.equal(dedupePlans(null).ok, false);
});
