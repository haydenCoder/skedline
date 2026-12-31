import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseGrid, suggestPlans, suggestWithCompass} from './geo.mjs';

const a = parseGrid('JN58gx');
const b = parseGrid('IO91wm');

test('suggestWithCompass adds the 8-point compass label per suggestion', () => {
  const r1 = suggestPlans({from: a, to: b, utcDate: '2027-01-01', band: '20m', stepMinutes: 60});
  const r = suggestWithCompass(r1.suggestions);
  assert.equal(r.ok, true, r.reason || '');
  assert.equal(r.suggestions.length, r1.suggestions.length);
  for (const s of r.suggestions) {
    assert.ok(['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'].includes(s.compassPoint),
      'compass ' + s.compassPoint);
    assert.ok(Math.abs(s.bearingDeg - ({N:0,NE:45,E:90,SE:135,S:180,SW:225,W:270,NW:315}[s.compassPoint])) <= 22.5 + 1,
      'bearing ' + s.bearingDeg + ' vs ' + s.compassPoint);
  }
});

test('non-array rejected without coercion', () => {
  assert.equal(suggestWithCompass('nope').ok, false);
});
