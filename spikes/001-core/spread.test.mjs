import {test} from 'node:test';
import assert from 'node:assert/strict';
import {planSpreadSummary} from './geo.mjs';

const plans = [
  { id: 'a', utcDate: '2027-01-01', utcMinutes: 600, band: '20m', distanceKm: 808.455, bearingDeg: 294.488, fromDayNight: 'day', toDayNight: 'day' },
  { id: 'b', utcDate: '2027-01-01', utcMinutes: 660, band: '20m', distanceKm: 808.455, bearingDeg: 294.488, fromDayNight: 'day', toDayNight: 'day' },
  { id: 'c', utcDate: '2027-01-02', utcMinutes: 600, band: '40m', distanceKm: 808.455, bearingDeg: 294.488, fromDayNight: 'night', toDayNight: 'night' },
];

test('planSpreadSummary buckets plans per date with the slot spread', () => {
  const r = planSpreadSummary(plans);
  assert.equal(r.ok, true, r.reason || '');
  assert.equal(r.rows.length, 2);
  const d1 = r.rows.find(x => x.utcDate === '2027-01-01');
  assert.equal(d1.count, 2);
  assert.equal(d1.firstMinutes, 600);
  assert.equal(d1.lastMinutes, 660);
  assert.equal(d1.spreadMinutes, 60);
  const d2 = r.rows.find(x => x.utcDate === '2027-01-02');
  assert.equal(d2.count, 1);
  assert.equal(d2.spreadMinutes, 0);
});

test('invalid plans rejected without coercion', () => {
  assert.equal(planSpreadSummary('nope').ok, false);
  assert.equal(planSpreadSummary([null]).ok, false);
});
