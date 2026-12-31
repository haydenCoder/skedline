import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseGrid, buildSkedPlan, planWindowLabel} from './geo.mjs';

const a = parseGrid('JN58gx');
const b = parseGrid('IO91wm');

test('a matching plan labels the window as the shared flag', () => {
  const p = buildSkedPlan({band: '20m', utcMinutes: 600, from: a, to: b, utcDate: '2027-01-01', id: 'x'});
  const label = planWindowLabel(p.plan);
  assert.equal(label, 'day/day');
});

test('a mixed plan labels both flags', () => {
  // machine: minute 460 is day at A, night at B (the dawn boundary)
  const p = buildSkedPlan({band: '20m', utcMinutes: 460, from: a, to: b, utcDate: '2027-01-01', id: 'x'});
  const label = planWindowLabel(p.plan);
  assert.equal(label, 'day/night');
});

test('invalid plan rejected without coercion', () => {
  assert.equal(planWindowLabel(null), '(invalid plan)');
  assert.equal(planWindowLabel({}), '(invalid plan)');
});
