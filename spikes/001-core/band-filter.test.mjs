import {test} from 'node:test';
import assert from 'node:assert/strict';
import {filterPlansByBand} from './geo.mjs';

const plans = [
  { id: 'a', utcDate: '2027-01-01', utcMinutes: 600, band: '20m', distanceKm: 808.455, bearingDeg: 294.488, fromDayNight: 'day', toDayNight: 'day' },
  { id: 'b', utcDate: '2027-01-01', utcMinutes: 660, band: '40m', distanceKm: 150.2, bearingDeg: 100, fromDayNight: 'day', toDayNight: 'day' },
  { id: 'c', utcDate: '2027-01-02', utcMinutes: 600, band: '20m', distanceKm: 2400.5, bearingDeg: 45, fromDayNight: 'night', toDayNight: 'night' },
];

test('band filter keeps case-insensitive exact matches', () => {
  const r = filterPlansByBand(plans, '20M');
  assert.equal(r.ok, true, r.reason || '');
  assert.deepEqual(r.plans.map(p => p.id), ['a', 'c']);
});

test('no match yields an empty list, not an error', () => {
  const r = filterPlansByBand(plans, '2m');
  assert.equal(r.ok, true);
  assert.deepEqual(r.plans, []);
});

test('empty or non-string band rejected without coercion', () => {
  assert.equal(filterPlansByBand(plans, '').ok, false);
  assert.equal(filterPlansByBand(plans, null).ok, false);
  assert.equal(filterPlansByBand('nope', '20m').ok, false);
});
