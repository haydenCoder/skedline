import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseGrid, buildSkedPlan, serializePlanJson, restorePlansFromJson} from './geo.mjs';

const a = parseGrid('JN58gx');
const b = parseGrid('IO91wm');

test('restorePlansFromJson reads back plans from the exported JSON', () => {
  const p1 = buildSkedPlan({band: '20m', utcMinutes: 600, from: a, to: b, utcDate: '2027-01-01', id: 'sked-1'});
  const exported = serializePlanJson([p1.plan], {page: 'skedline-app'});
  const payload = JSON.stringify(exported.json);
  const r = restorePlansFromJson(payload);
  assert.equal(r.ok, true, r.reason || '');
  assert.equal(r.plans.length, 1);
  assert.equal(r.plans[0].id, 'sked-1');
  assert.equal(r.plans[0].utcMinutes, 600);
  assert.equal(r.plans[0].band, '20m');
  assert.equal(r.plans[0].distanceKm, p1.plan.distanceKm);
});

test('wrong schema or broken JSON rejected with a clear reason', () => {
  assert.equal(restorePlansFromJson('not json').ok, false);
  const r = restorePlansFromJson(JSON.stringify({schema: 'wrong.schema', plans: []}));
  assert.equal(r.ok, false);
  assert.match(r.reason, /schema/i);
});

test('a JSON with non-object plans rejected without coercion', () => {
  const r = restorePlansFromJson(JSON.stringify({schema: 'skedline.plans.2', plans: ['x']}));
  assert.equal(r.ok, false);
  assert.match(r.reason, /plan/i);
});

test('the restored plans survive a second serialize unchanged (round trip)', () => {
  const p = buildSkedPlan({band: '20m', utcMinutes: 600, from: a, to: b, utcDate: '2027-01-01', id: 'x'});
  const first = serializePlanJson([p.plan], {}).json;
  const restored = restorePlansFromJson(JSON.stringify(first)).plans;
  const second = serializePlanJson(restored, {}).json;
  assert.deepEqual(second, first);
});
