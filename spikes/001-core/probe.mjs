import {mkdir,writeFile} from 'node:fs/promises';
import {parseGrid,haversineDistanceKm,initialBearingDeg,midpointOf,gridFromLatLon,dayNightFlag,SOLAR_APPROXIMATION} from './geo.mjs';

// Deterministic probe of the documented example pair. Every number here is
// grid-center geometry on entered strings; nothing is measured on air.
const a = parseGrid('IO91WM'), b = parseGrid('FN42AA');
const mid = midpointOf(a, b);
const midGrid = gridFromLatLon(mid.latDeg, mid.lonDeg, 6);
const windowStart = new Date('2026-01-03T14:00:00Z');
const slots = [];
for (let index = 0; index < 4; index++) {
  const at = new Date(windowStart.getTime() + index * 15 * 60000);
  slots.push({
    utcSlot: at.toISOString().replace('.000Z', 'Z'),
    bearingAtoBDeg: Number(initialBearingDeg(a, b).toFixed(4)),
    bearingBtoADeg: Number(initialBearingDeg(b, a).toFixed(4)),
    dayNightA: dayNightFlag(a.latDeg, a.lonDeg, at).flag,
    dayNightB: dayNightFlag(b.latDeg, b.lonDeg, at).flag,
  });
}
const evidence = {
  model: 'skedline-geometry-probe',
  schema: 'skedline.sked.1',
  source: 'deterministic Maidenhead grid-center geometry on entered strings, not a measurement',
  gridA: a.text, gridB: b.text,
  centerA: {latDeg: a.latDeg, lonDeg: a.lonDeg},
  centerB: {latDeg: b.latDeg, lonDeg: b.lonDeg},
  distanceKm: Number(haversineDistanceKm(a, b).toFixed(6)),
  bearingAtoBDeg: Number(initialBearingDeg(a, b).toFixed(6)),
  bearingBtoADeg: Number(initialBearingDeg(b, a).toFixed(6)),
  midpoint: {latDeg: Number(mid.latDeg.toFixed(6)), lonDeg: Number(mid.lonDeg.toFixed(6)), grid: midGrid},
  exampleSlots: slots,
  solarMethod: SOLAR_APPROXIMATION,
  limitations: 'Great-circle and grid-square arithmetic on entered grid strings and UTC instants. Not a propagation prediction, coverage map, on-air claim, license statement or authorization to transmit.',
};
const out = new URL('../../docs/evidence/sked-core.json', import.meta.url);
await mkdir(new URL('./', out), {recursive: true});
await writeFile(out, JSON.stringify(evidence, null, 2) + '\n');
console.log(JSON.stringify(evidence, null, 2));
