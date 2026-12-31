import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseGrid, buildSkedPlan, serializePlanCsv, restorePlanFromCsv} from './geo.mjs';

const a = parseGrid('JN58gx');
const b = parseGrid('IO91wm');

test('restorePlanFromCsv reads back the exact plans from the serialized CSV', () => {
  const p1 = buildSkedPlan({band: '20m', utcMinutes: 600, from: a, to: b, utcDate: '2027-01-01', id: 'sked-1'});
  const p2 = buildSkedPlan({band: '40m', utcMinutes: 1200, from: a, to: b, utcDate: '2027-01-01', id: 'sked-2'});
  const csv = serializePlanCsv([p1.plan, p2.plan]).csv;
  const r = restorePlanFromCsv(csv);
  assert.equal(r.ok, true, r.reason || '');
  assert.equal(r.plans.length, 2);
  assert.equal(r.plans[0].id, 'sked-1');
  assert.equal(r.plans[0].utcMinutes, 600);
  assert.equal(r.plans[0].band, '20m');
  assert.equal(r.plans[0].distanceKm, p1.plan.distanceKm);
  assert.equal(r.plans[1].utcMinutes, 1200);
});

test('malformed CSV lines are rejected with the line number', () => {
  const r = restorePlanFromCsv('id,utc_date,utc_minutes,band,distance_km,bearing_deg,from_day_night,to_day_night\nbad-line');
  assert.equal(r.ok, false);
  assert.match(r.reason, /line 2/i);
});

test('unknown header is rejected', () => {
  const r = restorePlanFromCsv('wrong,header\nskeds-1,2027-01-01,600,20m,808.455,294.488,day,day\n');
  assert.equal(r.ok, false);
  assert.match(r.reason, /header/i);
});

test('non-string input rejected without coercion', () => {
  assert.equal(restorePlanFromCsv(null).ok, false);
  assert.equal(restorePlanFromCsv(42).ok, false);
});
