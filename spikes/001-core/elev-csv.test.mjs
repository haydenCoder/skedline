import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseGrid, solarElevationAt, serializeElevationCsv} from './geo.mjs';

const a = parseGrid('JN58gx');
const b = parseGrid('IO91wm');

test('elevation CSV for two grids across slots: fixed header, deterministic rows', () => {
  const rows = [];
  for (const grid of [a, b]) {
    for (const m of [0, 720, 1439]) {
      const e = solarElevationAt({ grid, utcDate: '2027-01-01', utcMinutes: m });
      rows.push({ gridText: grid.text, utcMinutes: m, elevationDeg: e.elevationDeg });
    }
  }
  const csv = serializeElevationCsv(rows);
  const lines = csv.trimEnd().split('\n');
  assert.equal(lines[0], 'grid,utc_minutes,elevation_deg');
  assert.equal(lines.length, 7);
  assert.ok(csv.endsWith('\n'));
  assert.ok(lines[1].startsWith('JN58GX,0,'));
});

test('empty rows produce header only', () => {
  const csv = serializeElevationCsv([]);
  assert.equal(csv.trimEnd().split('\n').length, 1);
});

test('non-array rejected without coercion', () => {
  assert.throws(() => serializeElevationCsv(null), TypeError);
});
