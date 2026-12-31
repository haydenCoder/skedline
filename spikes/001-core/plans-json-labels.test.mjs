import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseGrid, buildSkedPlan, serializePlanJsonWithLabels} from './geo.mjs';

const a = parseGrid('JN58gx');
const b = parseGrid('IO91wm');

test('the labeled plans JSON pins schema 3 with windowLabel per plan', () => {
  const p = buildSkedPlan({band: '20m', utcMinutes: 600, from: a, to: b, utcDate: '2027-01-01', id: 'x'});
  const r = serializePlanJsonWithLabels([p.plan], {});
  assert.equal(r.ok, true, r.reason || '');
  assert.equal(r.json.schema, 'skedline.plans.3');
  assert.equal(r.json.plans[0].windowLabel, 'day/day');
  assert.ok(r.json.limitations.some(l => /not a propagation forecast/i.test(l)));
});

test('rejects non-array input without coercion', () => {
  assert.equal(serializePlanJsonWithLabels('nope', {}).ok, false);
  assert.equal(serializePlanJsonWithLabels(null, {}).ok, false);
});

test('the JSON survives a stringify round trip', () => {
  const p = buildSkedPlan({band: '40m', utcMinutes: 1200, from: a, to: b, utcDate: '2027-01-01', id: 'y'});
  const j = serializePlanJsonWithLabels([p.plan], {}).json;
  assert.deepEqual(JSON.parse(JSON.stringify(j)), j);
});
