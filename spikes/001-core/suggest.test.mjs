import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseGrid, suggestPlans} from './geo.mjs';

const a = parseGrid('JN58gx');
const b = parseGrid('IO91wm');

test('suggestions come from real windows with computed distances and flags', () => {
  const r = suggestPlans({from: a, to: b, utcDate: '2027-01-01', band: '20m', maxSuggestions: 3, stepMinutes: 60});
  assert.equal(r.ok, true, r.reason || '');
  assert.ok(r.suggestions.length >= 1 && r.suggestions.length <= 3);
  for (const s of r.suggestions) {
    assert.ok(s.utcMinutes >= 0 && s.utcMinutes < 1440);
    assert.equal(s.band, '20m');
    assert.ok(s.distanceKm > 700 && s.distanceKm < 900, 'distance ' + s.distanceKm);
    assert.ok(['day', 'night'].includes(s.flag), 'suggested flag is day or night, never mixed');
    assert.equal(s.utcDate, '2027-01-01');
  }
});

test('maxSuggestions is bounded 1-10 and defaults to 3', () => {
  const r1 = suggestPlans({from: a, to: b, utcDate: '2027-01-01', band: '20m', maxSuggestions: 0, stepMinutes: 60});
  assert.equal(r1.ok, false);
  const r2 = suggestPlans({from: a, to: b, utcDate: '2027-01-01', band: '20m', maxSuggestions: 11, stepMinutes: 60});
  assert.equal(r2.ok, false);
  const r3 = suggestPlans({from: a, to: b, utcDate: '2027-01-01', band: '20m', stepMinutes: 60});
  assert.equal(r3.ok, true);
  assert.equal(r3.suggestions.length, 3);
});

test('suggestions avoid duplicate utcMinutes', () => {
  const r = suggestPlans({from: a, to: b, utcDate: '2027-01-01', band: '20m', maxSuggestions: 5, stepMinutes: 60});
  const minutes = r.suggestions.map(s => s.utcMinutes);
  assert.equal(new Set(minutes).size, minutes.length);
});

test('invalid band or date rejected without coercion', () => {
  assert.equal(suggestPlans({from: a, to: b, utcDate: '2027-01-01', band: '', stepMinutes: 60}).ok, false);
  assert.equal(suggestPlans({from: a, to: b, utcDate: 'bad', band: '20m', stepMinutes: 60}).ok, false);
});
