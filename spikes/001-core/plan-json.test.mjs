import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseGrid, buildSkedPlan, serializePlanJson} from './geo.mjs';

const a = parseGrid('JN58gx');
const b = parseGrid('IO91wm');

test('plan JSON pins the schema and embeds plans with their scope', () => {
  const p1 = buildSkedPlan({band: '20m', utcMinutes: 600, from: a, to: b, utcDate: '2027-01-01', id: 'sked-1'});
  const p2 = buildSkedPlan({band: '40m', utcMinutes: 1200, from: a, to: b, utcDate: '2027-01-01', id: 'sked-2'});
  const r = serializePlanJson([p1.plan, p2.plan], {page: 'skedline-app'});
  assert.equal(r.ok, true, r.reason || '');
  assert.equal(r.json.schema, 'skedline.plans.2');
  assert.equal(r.json.plans.length, 2);
  assert.equal(r.json.plans[0].id, 'sked-1');
  assert.ok(r.json.limitations.some(l => /not a propagation forecast/i.test(l)));
});

test('empty plan list exports an empty plans array, not an error', () => {
  const r = serializePlanJson([], {});
  assert.equal(r.ok, true);
  assert.deepEqual(r.json.plans, []);
});

test('rejects non-array input without coercion', () => {
  assert.equal(serializePlanJson('nope', {}).ok, false);
  assert.equal(serializePlanJson(null, {}).ok, false);
});

test('the JSON is stable under stringify round trip', () => {
  const p = buildSkedPlan({band: '20m', utcMinutes: 600, from: a, to: b, utcDate: '2027-01-01', id: 'x'});
  const j = serializePlanJson([p.plan], {}).json;
  assert.deepEqual(JSON.parse(JSON.stringify(j)), j);
});
