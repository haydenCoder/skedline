import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parseGrid, gridFromLatLon, haversineDistanceKm, initialBearingDeg,
  midpointOf, dayNightFlag, solarDeclinationDeg, SOLAR_APPROXIMATION,
} from './geo.mjs';

// Reference centers for the documented example pair: the IO91WM subsquare
// spans lat 51.5..51.5416667 and lon -0.1666667..-0.0833333, so its center
// sits at (51.5208333, -0.125); FN42AA centers on (42.0208333, -71.9583333).
const IO91WM = { latDeg: 51.520833333333336, lonDeg: -0.125 };
const FN42AA = { latDeg: 42.020833333333336, lonDeg: -71.95833333333333 };

test('a 6-character grid parses to its cell-center coordinates', () => {
  const grid = parseGrid('IO91WM');
  assert.equal(grid.text, 'IO91WM');
  assert.equal(grid.precision, 6);
  assert.ok(Math.abs(grid.latDeg - IO91WM.latDeg) < 1e-12);
  assert.ok(Math.abs(grid.lonDeg - IO91WM.lonDeg) < 1e-12);
  assert.ok(Math.abs(grid.cellLonDeg - 2 / 24) < 1e-15);
  assert.ok(Math.abs(grid.cellLatDeg - 1 / 24) < 1e-15);
});

test('lowercase input is accepted and normalized to uppercase', () => {
  assert.equal(parseGrid('io91wm').text, 'IO91WM');
  assert.equal(parseGrid(' fn42aa ').text, 'FN42AA');
});

test('a 4-character grid reports the square center and its coarser cell', () => {
  const grid = parseGrid('IO91');
  // IO91 spans lon -2..0, lat 51..52, so its center is (51.5, -1).
  assert.ok(Math.abs(grid.latDeg - 51.5) < 1e-12);
  assert.ok(Math.abs(grid.lonDeg - -1) < 1e-12);
  assert.equal(grid.cellLonDeg, 2);
  assert.equal(grid.cellLatDeg, 1);
});

test('an 8-character grid resolves to the finer extended-square center', () => {
  const grid = parseGrid('IO91WM67');
  assert.equal(grid.precision, 8);
  // The extended cell (index 6 of 10 east, 7 of 10 north) stays inside the
  // parent WM subsquare, which spans lat 51.5..51.5416667, lon -0.1666667..-0.0833333.
  assert.ok(grid.latDeg > 51 + 12 * (1 / 24) && grid.latDeg < 51 + 13 * (1 / 24), `lat ${grid.latDeg}`);
  assert.ok(grid.lonDeg > -2 + 22 * (2 / 24) && grid.lonDeg < -2 + 23 * (2 / 24), `lon ${grid.lonDeg}`);
  assert.ok(Math.abs(grid.cellLonDeg - 2 / 240) < 1e-18);
  assert.ok(Math.abs(grid.cellLatDeg - 1 / 240) < 1e-18);
});

test('malformed grids are rejected with explicit reasons', () => {
  assert.throws(() => parseGrid('IO9'), /4, 6 or 8 characters/);
  assert.throws(() => parseGrid('IO91W'), /4, 6 or 8 characters/);
  assert.throws(() => parseGrid('IO91WM7'), /4, 6 or 8 characters/);
  assert.throws(() => parseGrid('IZ91WM'), /field letters A through X/);
  assert.throws(() => parseGrid('IO9AWM'), /square digits 0 through 9/);
  assert.throws(() => parseGrid('IO91ZM'), /subsquare letters A through X/);
  assert.throws(() => parseGrid('IO91WMX9'), /extended-square digits/);
  assert.throws(() => parseGrid('IO9!WM'), /field letters|square digits/);
  assert.throws(() => parseGrid(''), /empty/);
  assert.throws(() => parseGrid(null), /must be a string/);
});

test('the documented pair is a transatlantic great-circle distance', () => {
  const a = parseGrid('IO91WM'), b = parseGrid('FN42AA');
  const distance = haversineDistanceKm(a, b);
  // Computed center-to-center value for this pair is about 5346 km; the
  // assertion keeps an honest band around that geometry, not a rounded claim.
  assert.ok(distance > 5300 && distance < 5420, `distance ${distance} km`);
  assert.ok(Math.abs(distance - 5345.74) < 1, 'distance stays within 1 km of the documented reference computation');
});

test('distance is symmetric and exactly zero for identical grids', () => {
  const a = parseGrid('IO91WM'), b = parseGrid('FN42AA');
  assert.ok(Math.abs(haversineDistanceKm(a, b) - haversineDistanceKm(b, a)) < 1e-9);
  assert.equal(haversineDistanceKm(a, a), 0);
});

test('initial bearings run west-northwest out and east-southeast back', () => {
  const a = parseGrid('IO91WM'), b = parseGrid('FN42AA');
  const ab = initialBearingDeg(a, b), ba = initialBearingDeg(b, a);
  assert.ok(ab > 270 && ab < 310, `bearing A->B ${ab}`);
  assert.ok(ba > 40 && ba < 70, `bearing B->A ${ba}`);
  assert.ok(Math.abs(ab - 288.43) < 0.5, `bearing A->B stays near the documented 288.43 deg: ${ab}`);
  assert.ok(Math.abs(ba - 52.62) < 0.5, `bearing B->A stays near the documented 52.62 deg: ${ba}`);
  // Great-circle bearings are not exact reciprocals.
  assert.ok(Math.abs(ab + ba - 360) > 0.1);
  assert.ok(initialBearingDeg(a, a) >= 0 && initialBearingDeg(a, a) < 360);
});

test('bearings reject out-of-range points explicitly', () => {
  assert.throws(() => initialBearingDeg({ latDeg: 91, lonDeg: 0 }, FN42AA), /within latitude/);
  assert.throws(() => haversineDistanceKm(IO91WM, { latDeg: 0, lonDeg: 181 }), /within latitude/);
  assert.throws(() => initialBearingDeg(null, FN42AA), /finite latDeg/);
});

test('the midpoint of an east-west equatorial pair lies halfway in longitude', () => {
  const mid = midpointOf({ latDeg: 0, lonDeg: 10 }, { latDeg: 0, lonDeg: 30 });
  assert.ok(Math.abs(mid.latDeg) < 1e-9);
  assert.ok(Math.abs(mid.lonDeg - 20) < 1e-9);
});

test('the midpoint grid round-trips within one six-character cell', () => {
  const a = parseGrid('IO91WM'), b = parseGrid('FN42AA');
  const mid = midpointOf(a, b);
  const midGrid = gridFromLatLon(mid.latDeg, mid.lonDeg, 6);
  assert.equal(midGrid, 'HO02DP');
  const reparsed = parseGrid(midGrid);
  // The grid cell center sits within the 2/24 by 1/24-degree cell, so the
  // round trip must stay well inside a quarter degree.
  assert.ok(Math.abs(reparsed.latDeg - mid.latDeg) < 0.25, `${reparsed.latDeg} vs ${mid.latDeg}`);
  assert.ok(Math.abs(reparsed.lonDeg - mid.lonDeg) < 0.25, `${reparsed.lonDeg} vs ${mid.lonDeg}`);
});

test('antipodal centers have no defined midpoint and say so', () => {
  assert.throws(() => midpointOf({ latDeg: 0, lonDeg: 0 }, { latDeg: 0, lonDeg: 180 }), /antipodal/);
  assert.throws(() => midpointOf({ latDeg: 10, lonDeg: 0 }, { latDeg: -10, lonDeg: 180 }), /antipodal/);
});

test('gridFromLatLon maps known positions and clamps the poles', () => {
  assert.equal(gridFromLatLon(51.520833333333336, -0.125, 6), 'IO91WM');
  assert.equal(gridFromLatLon(0, 0, 4), 'JJ00');
  assert.equal(gridFromLatLon(90, 179.9, 4), gridFromLatLon(89.999, 179.9, 4));
  assert.throws(() => gridFromLatLon(91, 0), /between -90 and 90/);
  assert.throws(() => gridFromLatLon(0, 181), /between -180 and 180/);
  assert.throws(() => gridFromLatLon(0, 0, 5), /4, 6 or 8/);
});

test('solar declination tracks the seasons in the documented approximation', () => {
  const juneSolstice = solarDeclinationDeg(new Date('2026-06-21T12:00:00Z'));
  const decemberSolstice = solarDeclinationDeg(new Date('2026-12-21T12:00:00Z'));
  assert.ok(juneSolstice > 23 && juneSolstice < 24, `June declination ${juneSolstice}`);
  assert.ok(decemberSolstice < -23 && decemberSolstice > -24, `December declination ${decemberSolstice}`);
  assert.equal(solarDeclinationDeg(new Date('2026-03-20T12:00:00Z')) < 1, true, 'near the equinox the declination is small');
});

test('day/night flags follow the sun for the example grids', () => {
  const a = parseGrid('IO91WM');
  assert.equal(dayNightFlag(a.latDeg, a.lonDeg, new Date('2026-06-21T12:00:00Z')).flag, 'day');
  assert.equal(dayNightFlag(a.latDeg, a.lonDeg, new Date('2026-06-21T00:00:00Z')).flag, 'night');
  assert.equal(dayNightFlag(a.latDeg, a.lonDeg, new Date('2026-12-21T12:00:00Z')).flag, 'day', 'the low winter sun is still up at noon');
  // Polar night: 80 N at the December solstice noon stays below the horizon.
  assert.equal(dayNightFlag(80, 0, new Date('2026-12-21T12:00:00Z')).flag, 'night');
  // Longitude moves the local hour angle: at 17:30 UTC in January the New
  // England grid (west) is still in afternoon light while London (the prime
  // meridian) is dark, and 06:00 UTC is local noon at 90 degrees east.
  assert.equal(dayNightFlag(42.020833333333336, -71.95833333333333, new Date('2026-01-03T17:30:00Z')).flag, 'day');
  assert.equal(dayNightFlag(51.520833333333336, -0.125, new Date('2026-01-03T17:30:00Z')).flag, 'night');
  assert.equal(dayNightFlag(42.020833333333336, 90, new Date('2026-01-03T06:00:00Z')).flag, 'day');
  assert.throws(() => dayNightFlag(91, 0, new Date('2026-06-21T12:00:00Z')), /between -90 and 90/);
  assert.throws(() => dayNightFlag(0, 0, 'not-a-date'), /valid UTC date/);
  assert.match(dayNightFlag(a.latDeg, a.lonDeg, new Date('2026-06-21T12:00:00Z')).method, /low-precision solar declination/);
  assert.match(SOLAR_APPROXIMATION, /no refraction/);
});
