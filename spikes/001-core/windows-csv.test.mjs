import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseGrid, commonWindows, serializeWindowsCsv} from './geo.mjs';

const a = parseGrid('JN58gx');
const b = parseGrid('IO91wm');

test('windows CSV: fixed header with formatted slot ranges', () => {
  const windows = commonWindows({from: a, to: b, utcDate: '2027-01-01', stepMinutes: 30});
  const csv = serializeWindowsCsv(windows.windows);
  const lines = csv.trimEnd().split('\n');
  assert.equal(lines[0], 'flag,first_slot,last_slot,slot_count');
  assert.equal(lines.length, windows.windows.length + 1);
  assert.ok(csv.endsWith('\n'));
  // the first window is night, first slot 00:00
  assert.ok(lines[1].startsWith('night,00:00,'));
});

test('empty windows give header only', () => {
  assert.equal(serializeWindowsCsv([]).trimEnd().split('\n').length, 1);
});

test('non-array rejected without coercion', () => {
  assert.throws(() => serializeWindowsCsv(null), TypeError);
});
