import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseGrid, commonWindows} from './geo.mjs';

const a = parseGrid('JN58gx');
const b = parseGrid('IO91wm');

test('common windows list every contiguous slot pair where flags match', () => {
  const r = commonWindows({from: a, to: b, utcDate: '2027-01-01', stepMinutes: 30});
  assert.equal(r.ok, true, r.reason || '');
  // windows are {startMin, endMin, flag, slots}
  assert.ok(r.windows.length > 0, 'at least one window');
  for (const w of r.windows) {
    assert.ok(w.slots.length > 0, 'each window has slots');
    assert.ok(['day', 'night', 'mixed'].includes(w.flag), 'flag is day, night or mixed');
    for (let i = 1; i < w.slots.length; i += 1) {
      assert.equal(w.slots[i] - w.slots[i - 1], 30);
    }
  }
  // the machine-derived January structure for these grids: night, mixed, day, mixed, night
  assert.deepEqual(r.windows.map(w => w.flag), ['night', 'mixed', 'day', 'mixed', 'night']);
});

test('windows cover the full day exactly once across all flags', () => {
  const r = commonWindows({from: a, to: b, utcDate: '2027-01-01', stepMinutes: 30});
  assert.equal(r.ok, true);
  const totalSlots = r.windows.reduce((n, w) => n + w.slots.length, 0);
  assert.equal(totalSlots, 48);
});

test('step size is bounded and validated', () => {
  assert.equal(commonWindows({from: a, to: b, utcDate: '2027-01-01', stepMinutes: 0}).ok, false);
  assert.equal(commonWindows({from: a, to: b, utcDate: '2027-01-01', stepMinutes: 7}).ok, false);
  assert.equal(commonWindows({from: a, to: b, utcDate: '2027-01-01', stepMinutes: 61}).ok, false);
  const r = commonWindows({from: a, to: b, utcDate: '2027-01-01', stepMinutes: 60});
  assert.equal(r.ok, true);
  assert.equal(r.windows.reduce((n, w) => n + w.slots.length, 0), 24);
});

test('invalid grids and dates rejected without coercion', () => {
  assert.equal(commonWindows({from: null, to: b, utcDate: '2027-01-01', stepMinutes: 30}).ok, false);
  assert.equal(commonWindows({from: a, to: b, utcDate: 'bad', stepMinutes: 30}).ok, false);
});
