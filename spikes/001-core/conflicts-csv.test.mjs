import {test} from 'node:test';
import assert from 'node:assert/strict';
import {findPlanConflicts, serializeConflictsCsv} from './geo.mjs';

const plans = [
  { id: 'a', utcDate: '2027-01-01', utcMinutes: 600, band: '20m', distanceKm: 808.455, bearingDeg: 294.488, fromDayNight: 'day', toDayNight: 'day' },
  { id: 'b', utcDate: '2027-01-01', utcMinutes: 600, band: '40m', distanceKm: 808.455, bearingDeg: 294.488, fromDayNight: 'day', toDayNight: 'day' },
];

test('conflicts CSV: fixed header with semicolon-joined ids', () => {
  const conflicts = findPlanConflicts(plans);
  const csv = serializeConflictsCsv(conflicts.conflicts);
  const lines = csv.trimEnd().split('\n');
  assert.equal(lines[0], 'utc_date,utc_minutes,ids');
  assert.equal(lines.length, 2);
  assert.ok(csv.endsWith('\n'));
  assert.ok(lines[1].endsWith('a;b'));
});

test('no conflicts give header only', () => {
  const csv = serializeConflictsCsv([]);
  assert.equal(csv.trimEnd().split('\n').length, 1);
});

test('non-array rejected without coercion', () => {
  assert.throws(() => serializeConflictsCsv(null), TypeError);
});
