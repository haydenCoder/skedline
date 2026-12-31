import {test} from 'node:test';
import assert from 'node:assert/strict';
import {serializeBandCountsCsv, planBandCounts} from './geo.mjs';
import {parseGrid, buildSkedPlan} from './geo.mjs';

const a = parseGrid('JN58gx');
const b = parseGrid('IO91wm');
const plans = [
  buildSkedPlan({band: '20m', utcMinutes: 600, from: a, to: b, utcDate: '2027-01-01', id: 'a'}).plan,
  buildSkedPlan({band: '20m', utcMinutes: 660, from: a, to: b, utcDate: '2027-01-01', id: 'b'}).plan,
  buildSkedPlan({band: '40m', utcMinutes: 1200, from: a, to: b, utcDate: '2027-01-01', id: 'c'}).plan,
];

test('band counts CSV: fixed header sorted by count then band', () => {
  const counts = planBandCounts(plans);
  const csv = serializeBandCountsCsv(counts.rows);
  const lines = csv.trimEnd().split('\n');
  assert.equal(lines[0], 'band,count');
  assert.equal(lines.length, 3);
  assert.ok(csv.endsWith('\n'));
  assert.ok(lines[1].startsWith('20m,'));
});

test('empty rows give header only', () => {
  assert.equal(serializeBandCountsCsv([]).trimEnd().split('\n').length, 1);
});

test('non-array rejected without coercion', () => {
  assert.throws(() => serializeBandCountsCsv(null), TypeError);
});
