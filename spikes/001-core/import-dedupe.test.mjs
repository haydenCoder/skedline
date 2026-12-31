import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseGrid, buildSkedPlan, serializePlanCsv, restorePlanFromCsv, importPlansFromCsv} from './geo.mjs';

const a = parseGrid('JN58gx');
const b = parseGrid('IO91wm');

test('importPlansFromCsv restores AND dedupes in one bounded step', () => {
  const p1 = buildSkedPlan({band: '20m', utcMinutes: 600, from: a, to: b, utcDate: '2027-01-01', id: 'first'});
  const p2 = buildSkedPlan({band: '20m', utcMinutes: 600, from: a, to: b, utcDate: '2027-01-01', id: 'second'});
  const csv = serializePlanCsv([p1.plan, p2.plan]).csv;
  const r = importPlansFromCsv(csv);
  assert.equal(r.ok, true, r.reason || '');
  // dedupePlans keys on date+minutes+band (not id): same slot+band collapses, first id wins
  assert.equal(r.plans.length, 1);
  assert.equal(r.plans[0].id, 'first');
  assert.equal(r.removed, 1);
});

test('identical date+minutes+band rows collapse keeping the first id', () => {
  // craft a CSV with two rows differing only in id
  const p1 = buildSkedPlan({band: '20m', utcMinutes: 600, from: a, to: b, utcDate: '2027-01-01', id: 'first'});
  const csv = serializePlanCsv([p1.plan]).csv;
  const secondRow = csv.trimEnd().split('\n')[1].replace('first,', 'second,');
  const doubled = csv.trimEnd() + '\n' + secondRow + '\n';
  const r = importPlansFromCsv(doubled);
  assert.equal(r.ok, true, r.reason || '');
  assert.equal(r.plans.length, 1);
  assert.equal(r.plans[0].id, 'first');
  assert.equal(r.removed, 1);
});

test('invalid CSV rejected without coercion', () => {
  assert.equal(importPlansFromCsv('bad,header').ok, false);
  assert.equal(importPlansFromCsv(null).ok, false);
});
