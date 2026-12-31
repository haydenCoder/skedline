import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseGrid, buildSkedPlan, planInCommonWindow} from './geo.mjs';

const a = parseGrid('JN58gx');
const b = parseGrid('IO91wm');

test('a plan at 600 minutes falls inside the machine day window', () => {
  const p = buildSkedPlan({band: '20m', utcMinutes: 600, from: a, to: b, utcDate: '2027-01-01', id: 'x'});
  const r = planInCommonWindow(p.plan, { from: a, to: b, stepMinutes: 60 });
  assert.equal(r.ok, true, r.reason || '');
  assert.equal(r.inWindow, true);
  assert.equal(r.windowFlag, 'day');
});

test('a plan in a mixed slot is not in any window', () => {
  // machine: minute 460 is day/night (mixed at minute granularity)
  const p = buildSkedPlan({band: '20m', utcMinutes: 460, from: a, to: b, utcDate: '2027-01-01', id: 'x'});
  const r = planInCommonWindow(p.plan, { from: a, to: b, stepMinutes: 30 });
  assert.equal(r.ok, true);
  // at 460 with 30-min steps the slot bucket 450-480 is mixed per the machine windows
  assert.equal(r.inWindow, false);
});

test('invalid plans rejected without coercion', () => {
  assert.equal(planInCommonWindow(null, { from: a, to: b }).ok, false);
  assert.equal(planInCommonWindow({}, { from: a, to: b }).ok, false);
});
