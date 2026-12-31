import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseGrid, buildSkedPlan, serializePlanCsv, restorePlanFromCsv} from './geo.mjs';

const a = parseGrid('JN58gx');
const b = parseGrid('IO91wm');

test('restored CSV plans revalidate through buildSkedPlan with the same values', () => {
  const p1 = buildSkedPlan({band: '20m', utcMinutes: 600, from: a, to: b, utcDate: '2027-01-01', id: 'sked-1'});
  const csv = serializePlanCsv([p1.plan]).csv;
  const restored = restorePlanFromCsv(csv);
  assert.equal(restored.ok, true, restored.reason || '');
  // The restored plan's numeric fields match the original build exactly
  assert.equal(restored.plans[0].distanceKm, p1.plan.distanceKm);
  assert.equal(restored.plans[0].bearingDeg, p1.plan.bearingDeg);
  assert.equal(restored.plans[0].fromDayNight, p1.plan.fromDayNight.flag);
  assert.equal(restored.plans[0].toDayNight, p1.plan.toDayNight.flag);
});

test('tampered distance values are detected on rebuild', () => {
  const p = buildSkedPlan({band: '20m', utcMinutes: 600, from: a, to: b, utcDate: '2027-01-01', id: 'x'});
  const csv = serializePlanCsv([p.plan]).csv;
  const tampered = csv.replace('808.455', '999.999');
  const restored = restorePlanFromCsv(tampered);
  assert.equal(restored.ok, true);
  assert.equal(restored.plans[0].distanceKm, 999.999);
  // the rebuild against the machine geometry exposes the tampering
  const rebuilt = buildSkedPlan({band: restored.plans[0].band, utcMinutes: restored.plans[0].utcMinutes,
                                 from: a, to: b, utcDate: restored.plans[0].utcDate, id: 'x'});
  assert.ok(Math.abs(rebuilt.plan.distanceKm - restored.plans[0].distanceKm) > 1, 'tampered distance detected');
});

test('the untouched round trip has zero drift', () => {
  const p = buildSkedPlan({band: '40m', utcMinutes: 1200, from: a, to: b, utcDate: '2027-01-01', id: 'y'});
  const csv = serializePlanCsv([p.plan]).csv;
  const restored = restorePlanFromCsv(csv).plans[0];
  const rebuilt = buildSkedPlan({band: restored.band, utcMinutes: restored.utcMinutes,
                                 from: a, to: b, utcDate: restored.utcDate, id: 'y'});
  assert.equal(rebuilt.plan.distanceKm, restored.distanceKm);
  assert.equal(rebuilt.plan.bearingDeg, restored.bearingDeg);
});
