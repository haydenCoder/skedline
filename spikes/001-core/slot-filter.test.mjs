import {test} from 'node:test';
import assert from 'node:assert/strict';
import {filterPlansBySlot} from './geo.mjs';

const plans = [
  { id: 'a', utcDate: '2027-01-01', utcMinutes: 300, band: '20m', distanceKm: 808.455, bearingDeg: 294.488, fromDayNight: 'day', toDayNight: 'day' },
  { id: 'b', utcDate: '2027-01-01', utcMinutes: 720, band: '20m', distanceKm: 808.455, bearingDeg: 294.488, fromDayNight: 'day', toDayNight: 'day' },
  { id: 'c', utcDate: '2027-01-01', utcMinutes: 1200, band: '40m', distanceKm: 808.455, bearingDeg: 294.488, fromDayNight: 'night', toDayNight: 'night' },
];

test('inclusive slot bounds keep the endpoints', () => {
  const r = filterPlansBySlot(plans, { startMinutes: 300, endMinutes: 1200 });
  assert.equal(r.ok, true, r.reason || '');
  assert.deepEqual(r.plans.map(p => p.id), ['a', 'b', 'c']);
});

test('a narrow range selects only the middle plan', () => {
  const r = filterPlansBySlot(plans, { startMinutes: 600, endMinutes: 900 });
  assert.equal(r.ok, true);
  assert.deepEqual(r.plans.map(p => p.id), ['b']);
});

test('invalid ranges rejected without coercion', () => {
  assert.equal(filterPlansBySlot(plans, { startMinutes: -1, endMinutes: 600 }).ok, false);
  assert.equal(filterPlansBySlot(plans, { startMinutes: 600, endMinutes: 1440 }).ok, false);
  assert.equal(filterPlansBySlot(plans, { startMinutes: 900, endMinutes: 600 }).ok, false);
  assert.equal(filterPlansBySlot('nope', {}).ok, false);
});
