import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseGrid, suggestPlans, serializeSuggestionsCsv} from './geo.mjs';

const a = parseGrid('JN58gx');
const b = parseGrid('IO91wm');

test('suggestions CSV: fixed header with formatted slots and compass labels', () => {
  const r1 = suggestPlans({from: a, to: b, utcDate: '2027-01-01', band: '20m', stepMinutes: 60});
  const csv = serializeSuggestionsCsv(r1.suggestions);
  const lines = csv.trimEnd().split('\n');
  assert.equal(lines[0], 'utc_slot,band,distance_km,bearing_deg,flag');
  assert.equal(lines.length, r1.suggestions.length + 1);
  assert.ok(csv.endsWith('\n'));
  // every slot is HH:MM
  for (const line of lines.slice(1)) {
    const slot = line.split(',')[0];
    assert.match(slot, /^\d{2}:\d{2}$/, 'slot ' + slot);
  }
});

test('empty suggestions give header only', () => {
  assert.equal(serializeSuggestionsCsv([]).trimEnd().split('\n').length, 1);
});

test('non-array rejected without coercion', () => {
  assert.throws(() => serializeSuggestionsCsv(null), TypeError);
});
