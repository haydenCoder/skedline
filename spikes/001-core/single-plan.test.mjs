import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseGrid, buildSkedPlan, serializeSinglePlanJson, restorePlanFromJson} from './geo.mjs';

const a = parseGrid('JN58gx');
const b = parseGrid('IO91wm');

test('serializeSinglePlanJson wraps one plan with schema plans-single.1', () => {
  const p = buildSkedPlan({band: '20m', utcMinutes: 600, from: a, to: b, utcDate: '2027-01-01', id: 'x'});
  const r = serializeSinglePlanJson(p.plan, {});
  assert.equal(r.ok, true, r.reason || '');
  assert.equal(r.json.schema, 'skedline.plan-single.1');
  assert.equal(r.json.plan.id, 'x');
  assert.ok(r.json.limitations.some(l => /not a propagation forecast/i.test(l)));
});

test('restorePlanFromJson reads the single plan back', () => {
  const p = buildSkedPlan({band: '20m', utcMinutes: 600, from: a, to: b, utcDate: '2027-01-01', id: 'x'});
  const exported = serializeSinglePlanJson(p.plan, {});
  const r = restorePlanFromJson(JSON.stringify(exported.json));
  assert.equal(r.ok, true, r.reason || '');
  assert.equal(r.plan.id, 'x');
  assert.equal(r.plan.utcMinutes, 600);
});

test('a plan payload without a plan object is rejected', () => {
  const r = restorePlanFromJson(JSON.stringify({schema: 'skedline.plan-single.1'}));
  assert.equal(r.ok, false);
  assert.match(r.reason, /plan/i);
});
