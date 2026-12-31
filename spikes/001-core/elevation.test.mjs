import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseGrid, solarElevationAt} from './geo.mjs';

const a = parseGrid('JN58gx');

test('solarElevationAt returns a bounded elevation and the model label', () => {
  const r = solarElevationAt({ grid: a, utcDate: '2027-01-01', utcMinutes: 720 });
  assert.equal(r.ok, true, r.reason || '');
  assert.ok(r.elevationDeg > -90 && r.elevationDeg < 90, 'elevation ' + r.elevationDeg);
  assert.ok(/low-precision/i.test(r.method));
  // machine-derived: +17.386 deg at noon UTC for Munich (this repo's low-precision model;
  // note gridgain's variant model differs — each suite pins its own)
  assert.ok(Math.abs(r.elevationDeg - 17.386) < 0.01, 'elevation ' + r.elevationDeg);
});

test('invalid inputs rejected without coercion', () => {
  assert.equal(solarElevationAt({ grid: null, utcDate: '2027-01-01', utcMinutes: 720 }).ok, false);
  assert.equal(solarElevationAt({ grid: a, utcDate: 'bad', utcMinutes: 720 }).ok, false);
  assert.equal(solarElevationAt({ grid: a, utcDate: '2027-01-01', utcMinutes: 1440 }).ok, false);
});
