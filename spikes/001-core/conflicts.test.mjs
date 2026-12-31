import {test} from 'node:test';
import assert from 'node:assert/strict';
import {findPlanConflicts} from './geo.mjs';

const plans = [
  { id: 'a', utcDate: '2027-01-01', utcMinutes: 600, band: '20m', distanceKm: 808.455, bearingDeg: 294.488, fromDayNight: 'day', toDayNight: 'day' },
  { id: 'b', utcDate: '2027-01-01', utcMinutes: 600, band: '40m', distanceKm: 808.455, bearingDeg: 294.488, fromDayNight: 'day', toDayNight: 'day' },
  { id: 'c', utcDate: '2027-01-01', utcMinutes: 700, band: '20m', distanceKm: 808.455, bearingDeg: 294.488, fromDayNight: 'day', toDayNight: 'day' },
];

test('conflicts report pairs sharing date+minutes regardless of band', () => {
  const r = findPlanConflicts(plans);
  assert.equal(r.ok, true, r.reason || '');
  assert.equal(r.conflicts.length, 1);
  assert.deepEqual(r.conflicts[0].ids.sort(), ['a', 'b']);
  assert.equal(r.conflicts[0].utcDate, '2027-01-01');
  assert.equal(r.conflicts[0].utcMinutes, 600);
});

test('no conflicts gives an empty list', () => {
  const r = findPlanConflicts([plans[0], plans[2]]);
  assert.equal(r.ok, true);
  assert.equal(r.conflicts.length, 0);
});

test('invalid input rejected without coercion', () => {
  assert.equal(findPlanConflicts('nope').ok, false);
  assert.equal(findPlanConflicts(null).ok, false);
});
