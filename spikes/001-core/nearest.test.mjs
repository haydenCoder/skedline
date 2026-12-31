import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseGrid, nearestMatchingSlot} from './geo.mjs';

const a = parseGrid('JN58gx');
const b = parseGrid('IO91wm');

test('nearestMatchingSlot finds the next slot where both stations share a flag', () => {
  const r = nearestMatchingSlot({from: a, to: b, utcDate: '2027-01-01', afterMinutes: 0});
  assert.equal(r.ok, true, r.reason || '');
  assert.equal(r.utcMinutes, 0);  // machine: slot 0 is night at both
  assert.equal(r.flag, 'night');
  const r2 = nearestMatchingSlot({from: a, to: b, utcDate: '2027-01-01', afterMinutes: 460});
  assert.equal(r2.ok, true);
  // machine-derived: after 07:40 the first matching minute is 490 (08:10, day at both)
  assert.equal(r2.utcMinutes, 490);
  assert.equal(r2.flag, 'day');
});

test('afterMinutes validation', () => {
  assert.equal(nearestMatchingSlot({from: a, to: b, utcDate: '2027-01-01', afterMinutes: -1}).ok, false);
  assert.equal(nearestMatchingSlot({from: a, to: b, utcDate: '2027-01-01', afterMinutes: 1440}).ok, false);
  assert.equal(nearestMatchingSlot({from: a, to: b, utcDate: '2027-01-01', afterMinutes: 1.5}).ok, false);
});

test('a search from the last minute still returns a same-day slot (wraps none, finds none is explicit)', () => {
  const r = nearestMatchingSlot({from: a, to: b, utcDate: '2027-01-01', afterMinutes: 1439});
  assert.equal(r.ok, true);
  // slot 1439 is night/night per the machine windows -> found
  assert.equal(r.utcMinutes, 1439);
});
