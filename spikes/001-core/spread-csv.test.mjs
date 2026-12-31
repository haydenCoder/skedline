import {test} from 'node:test';
import assert from 'node:assert/strict';
import {planSpreadSummary, serializeSpreadCsv} from './geo.mjs';

const plans = [
  { id: 'a', utcDate: '2027-01-01', utcMinutes: 600, band: '20m', distanceKm: 808.455, bearingDeg: 294.488, fromDayNight: 'day', toDayNight: 'day' },
  { id: 'b', utcDate: '2027-01-01', utcMinutes: 660, band: '20m', distanceKm: 808.455, bearingDeg: 294.488, fromDayNight: 'day', toDayNight: 'day' },
];

test('spread CSV: fixed header with formatted slots', () => {
  const spread = planSpreadSummary(plans);
  const csv = serializeSpreadCsv(spread.rows);
  const lines = csv.trimEnd().split('\n');
  assert.equal(lines[0], 'utc_date,count,first_slot,last_slot,spread_minutes');
  assert.equal(lines.length, 2);
  assert.ok(csv.endsWith('\n'));
  assert.ok(lines[1].startsWith('2027-01-01,2,10:00,11:00,60'));
});

test('empty rows give header only', () => {
  assert.equal(serializeSpreadCsv([]).trimEnd().split('\n').length, 1);
});

test('non-array rejected without coercion', () => {
  assert.throws(() => serializeSpreadCsv(null), TypeError);
});
