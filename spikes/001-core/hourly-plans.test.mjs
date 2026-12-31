import {test} from 'node:test';
import assert from 'node:assert/strict';
import {hourlyPlanHistogram} from './geo.mjs';

const plans = [
  { id: 'a', utcDate: '2027-01-01', utcMinutes: 600, band: '20m', distanceKm: 808.455, bearingDeg: 294.488, fromDayNight: 'day', toDayNight: 'day' },
  { id: 'b', utcDate: '2027-01-01', utcMinutes: 630, band: '20m', distanceKm: 808.455, bearingDeg: 294.488, fromDayNight: 'day', toDayNight: 'day' },
  { id: 'c', utcDate: '2027-01-01', utcMinutes: 1200, band: '40m', distanceKm: 808.455, bearingDeg: 294.488, fromDayNight: 'night', toDayNight: 'night' },
];

test('hourlyPlanHistogram counts plans per UTC hour', () => {
  const r = hourlyPlanHistogram(plans);
  assert.equal(r.ok, true, r.reason || '');
  assert.equal(r.rows.length, 2);
  const h10 = r.rows.find(x => x.hour === 10);
  assert.equal(h10.count, 2);
  const h20 = r.rows.find(x => x.hour === 20);
  assert.equal(h20.count, 1);
});

test('rows sorted by hour ascending', () => {
  const r = hourlyPlanHistogram(plans);
  assert.deepEqual(r.rows.map(x => x.hour), [10, 20]);
});

test('invalid input rejected without coercion', () => {
  assert.equal(hourlyPlanHistogram('nope').ok, false);
  assert.equal(hourlyPlanHistogram(null).ok, false);
});
