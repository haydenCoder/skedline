import {test} from 'node:test';
import assert from 'node:assert/strict';
import {filterPlansByDistance} from './geo.mjs';

const plans = [
  { id: 'a', utcDate: '2027-01-01', utcMinutes: 600, band: '20m', distanceKm: 808.455, bearingDeg: 294.488, fromDayNight: 'day', toDayNight: 'day' },
  { id: 'b', utcDate: '2027-01-01', utcMinutes: 660, band: '20m', distanceKm: 150.2, bearingDeg: 100, fromDayNight: 'day', toDayNight: 'day' },
  { id: 'c', utcDate: '2027-01-02', utcMinutes: 600, band: '40m', distanceKm: 2400.5, bearingDeg: 45, fromDayNight: 'night', toDayNight: 'night' },
];

test('min/max bounds are inclusive', () => {
  const r = filterPlansByDistance(plans, { minKm: 150.2, maxKm: 2400.5 });
  assert.equal(r.ok, true, r.reason || '');
  assert.deepEqual(r.plans.map(p => p.id), ['a', 'b', 'c']);
});

test('a min-only bound keeps everything at or above it', () => {
  const r = filterPlansByDistance(plans, { minKm: 1000 });
  assert.equal(r.ok, true);
  // machine-verified: 808.455 is below the 1000 km bound, so only 'c' (2400.5) remains
  assert.deepEqual(r.plans.map(p => p.id), ['c']);
});

test('negative or reversed bounds rejected without coercion', () => {
  assert.equal(filterPlansByDistance(plans, { minKm: -1 }).ok, false);
  assert.equal(filterPlansByDistance(plans, { minKm: 100, maxKm: 50 }).ok, false);
  assert.equal(filterPlansByDistance('nope', {}).ok, false);
});
