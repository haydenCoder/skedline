import {test} from 'node:test';
import assert from 'node:assert/strict';
import {findPlanConflicts, serializeConflictsJson} from './geo.mjs';

const plans = [
  { id: 'a', utcDate: '2027-01-01', utcMinutes: 600, band: '20m', distanceKm: 808.455, bearingDeg: 294.488, fromDayNight: 'day', toDayNight: 'day' },
  { id: 'b', utcDate: '2027-01-01', utcMinutes: 600, band: '40m', distanceKm: 808.455, bearingDeg: 294.488, fromDayNight: 'day', toDayNight: 'day' },
];

test('conflicts JSON pins the schema', () => {
  const conflicts = findPlanConflicts(plans);
  const r = serializeConflictsJson(conflicts.conflicts);
  assert.equal(r.ok, true, r.reason || '');
  assert.equal(r.json.schema, 'skedline.conflicts.1');
  assert.equal(r.json.conflicts.length, 1);
  assert.ok(r.json.limitations.some(l => /not a propagation forecast/i.test(l)));
});

test('empty conflicts export an empty array', () => {
  const r = serializeConflictsJson([]);
  assert.equal(r.ok, true);
  assert.deepEqual(r.json.conflicts, []);
});

test('the JSON survives a stringify round trip', () => {
  const j = serializeConflictsJson([]).json;
  assert.deepEqual(JSON.parse(JSON.stringify(j)), j);
});
