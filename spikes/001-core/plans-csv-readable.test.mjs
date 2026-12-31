import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseGrid, buildSkedPlan, serializePlanCsvReadable} from './geo.mjs';

const a = parseGrid('JN58gx');
const b = parseGrid('IO91wm');

test('readable CSV renders HH:MM slots and the window label', () => {
  const p = buildSkedPlan({band: '20m', utcMinutes: 600, from: a, to: b, utcDate: '2027-01-01', id: 'x'});
  const r = serializePlanCsvReadable([p.plan]);
  assert.equal(r.ok, true, r.reason || '');
  const lines = r.csv.trimEnd().split('\n');
  assert.equal(lines[0], 'id,utc_date,utc_slot,band,distance_km,bearing_deg,window_label');
  assert.equal(lines[1].split(',')[2], '10:00');
  assert.equal(lines[1].split(',')[6], 'day/day');
});

test('empty plans give header only', () => {
  const r = serializePlanCsvReadable([]);
  assert.equal(r.ok, true);
  assert.equal(r.csv.trimEnd().split('\n').length, 1);
});

test('non-array rejected without coercion', () => {
  assert.equal(serializePlanCsvReadable('nope').ok, false);
});
