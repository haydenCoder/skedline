import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseGrid, dayNightFlag, buildSkedPlan, serializePlanCsv, restorePlan} from './geo.mjs';

const gridA = parseGrid('JN58gx');
const gridB = parseGrid('IO91wm');

test('plan requires band, utc time inside a single day, and both grids', () => {
  const r = buildSkedPlan({band: '20m', utcMinutes: 600, from: gridA, to: gridB, utcDate: '2027-01-01'});
  assert.equal(r.ok, true, r.reason || '');
  assert.equal(buildSkedPlan({band: '', utcMinutes: 600, from: gridA, to: gridB, utcDate: '2027-01-01'}).ok, false);
  assert.equal(buildSkedPlan({band: '20m', utcMinutes: 1440, from: gridA, to: gridB, utcDate: '2027-01-01'}).ok, false);
  assert.equal(buildSkedPlan({band: '20m', utcMinutes: -1, from: gridA, to: gridB, utcDate: '2027-01-01'}).ok, false);
  assert.equal(buildSkedPlan({band: '20m', utcMinutes: 600, from: null, to: gridB, utcDate: '2027-01-01'}).ok, false);
});

test('plan records day/night at both stations from the machine solar flag', () => {
  const r = buildSkedPlan({band: '20m', utcMinutes: 600, from: gridA, to: gridB, utcDate: '2027-01-01'});
  assert.equal(r.ok, true);
  // 10:00 UTC in January: Munich is in daylight (sunrise ~7-8 UTC), London borderline day
  assert.equal(r.plan.fromDayNight.flag, dayNightFlag(gridA.latDeg, gridA.lonDeg, '2027-01-01', 600).flag);
  assert.equal(r.plan.toDayNight.flag, dayNightFlag(gridB.latDeg, gridB.lonDeg, '2027-01-01', 600).flag);
  assert.equal(r.plan.distanceKm > 700 && r.plan.distanceKm < 900, true, 'distance ' + r.plan.distanceKm);
});

test('plans get exact ids and a CSV with a fixed header', () => {
  const p1 = buildSkedPlan({band: '20m', utcMinutes: 600, from: gridA, to: gridB, utcDate: '2027-01-01', id: 'sked-1'});
  const p2 = buildSkedPlan({band: '40m', utcMinutes: 1200, from: gridA, to: gridB, utcDate: '2027-01-01', id: 'sked-2'});
  const result = serializePlanCsv([p1.plan, p2.plan]);
  assert.equal(result.ok, true, result.reason || '');
  const lines = result.csv.trimEnd().split('\n');
  assert.equal(lines[0], 'id,utc_date,utc_minutes,band,distance_km,bearing_deg,from_day_night,to_day_night');
  assert.equal(lines.length, 3);
  assert.ok(result.csv.endsWith('\n'));
});

test('restorePlan reads back the exact same plan values by id', () => {
  const p = buildSkedPlan({band: '20m', utcMinutes: 600, from: gridA, to: gridB, utcDate: '2027-01-01', id: 'sked-1'});
  const restored = restorePlan([p.plan], 'sked-1');
  assert.equal(restored.ok, true);
  assert.equal(restored.plan.id, 'sked-1');
  assert.equal(restored.plan.band, '20m');
  assert.equal(restored.plan.utcMinutes, 600);
  assert.equal(restorePlan([p.plan], 'missing').ok, false);
});

test('duplicate ids are rejected in the plan list', () => {
  const p1 = buildSkedPlan({band: '20m', utcMinutes: 600, from: gridA, to: gridB, utcDate: '2027-01-01', id: 'dup'});
  const p2 = buildSkedPlan({band: '40m', utcMinutes: 1200, from: gridA, to: gridB, utcDate: '2027-01-01', id: 'dup'});
  const dup = serializePlanCsv([p1.plan, p2.plan]);
  assert.equal(dup.ok, false);
});
