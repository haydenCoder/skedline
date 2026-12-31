import {test} from 'node:test';
import assert from 'node:assert/strict';
import {planBandCounts} from './geo.mjs';

const plans = [
  { id: 'a', utcDate: '2027-01-01', utcMinutes: 600, band: '20m', distanceKm: 808.455, bearingDeg: 294.488, fromDayNight: 'day', toDayNight: 'day' },
  { id: 'b', utcDate: '2027-01-01', utcMinutes: 660, band: '20m', distanceKm: 808.455, bearingDeg: 294.488, fromDayNight: 'day', toDayNight: 'day' },
  { id: 'c', utcDate: '2027-01-01', utcMinutes: 1200, band: '40m', distanceKm: 808.455, bearingDeg: 294.488, fromDayNight: 'night', toDayNight: 'night' },
];

test('planBandCounts counts plans per band, sorted by count then band', () => {
  const r = planBandCounts(plans);
  assert.equal(r.ok, true, r.reason || '');
  assert.deepEqual(r.rows, [
    { band: '20m', count: 2 },
    { band: '40m', count: 1 },
  ]);
  assert.equal(r.totalPlans, 3);
  assert.equal(r.distinctBands, 2);
});

test('invalid input rejected without coercion', () => {
  assert.equal(planBandCounts('nope').ok, false);
  assert.equal(planBandCounts(null).ok, false);
});
