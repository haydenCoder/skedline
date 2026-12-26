// Bounded sked window and slot arithmetic for the Skedline page. The window
// is entered as UTC wall-clock datetimes, slots are fixed-step UTC instants
// capped at 48 rows, and every output stays geometry-and-astronomy arithmetic:
// no propagation prediction, no coverage claim, no on-air statement.
import {parseGrid, haversineDistanceKm, initialBearingDeg, midpointOf, gridFromLatLon, dayNightFlag, SOLAR_APPROXIMATION} from '../001-core/geo.mjs';

export const MAX_SLOTS = 48;
export const SLOT_STEP_MINUTES = [5, 10, 15, 30];
// Labels only: the band is recorded on the sked, never turned into a
// frequency plan, allocation claim or propagation assumption.
export const BAND_LABELS = ['160 m', '80 m', '60 m', '40 m', '30 m', '20 m', '17 m', '15 m', '12 m', '10 m', '6 m', '2 m', '1.25 m', '70 cm'];
export const SKED_LIMITATIONS =
  'Great-circle distance, initial bearings, midpoint grid square and approximate sun-relative day/night flags computed from entered grid strings, a UTC window and a band label. Geometry and astronomy arithmetic only: not a propagation prediction, not a coverage map, not an on-air result and not a license or authorization claim.';
export const SKED_SCHEMA = 'skedline.sked.1';

const DATETIME_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?$/;

// A datetime-local string is interpreted as UTC wall-clock time, exactly as
// the page labels it; no local-timezone conversion happens anywhere.
export function parseUtcWindow(startText, endText) {
  for (const [name, text] of [['window start', startText], ['window end', endText]]) {
    if (typeof text !== 'string' || !DATETIME_PATTERN.test(text.trim())) {
      throw new TypeError(`The ${name} must be a UTC date and time like 2026-01-03T14:00 (datetime-local format).`);
    }
  }
  // Optional seconds are accepted but dropped: slots land on whole minutes.
  const toUtc = (text) => new Date(`${text.trim().replace(/(T\d{2}:\d{2}):\d{2}$/, '$1')}:00Z`);
  const start = toUtc(startText);
  const end = toUtc(endText);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    throw new TypeError('The window start and end must be real UTC calendar datetimes.');
  }
  if (end.getTime() < start.getTime()) {
    throw new RangeError('The window end must not be earlier than the window start.');
  }
  return {start, end, startText: startText.trim(), endText: endText.trim()};
}

export function parseSlotStep(value) {
  const minutes = Number(value);
  if (!SLOT_STEP_MINUTES.includes(minutes)) {
    throw new RangeError(`The slot step must be one of ${SLOT_STEP_MINUTES.join(', ')} minutes.`);
  }
  return minutes;
}

export function parseBandLabel(value) {
  if (typeof value !== 'string' || !BAND_LABELS.includes(value)) {
    throw new RangeError(`The band must be one of the labelled list: ${BAND_LABELS.join(', ')}.`);
  }
  return value;
}

// Builds one sked result from validated inputs. Any invalid input throws with
// an explicit message; the caller keeps its previously accepted result.
export function buildSked({gridA, gridB, windowStart, windowEnd, slotStepMinutes, bandLabel} = {}) {
  const a = parseGrid(gridA);
  const b = parseGrid(gridB);
  const window = parseUtcWindow(windowStart, windowEnd);
  const stepMinutes = parseSlotStep(slotStepMinutes);
  const band = parseBandLabel(bandLabel);
  const distanceKm = haversineDistanceKm(a, b);
  const bearingAtoBDeg = distanceKm === 0 ? null : initialBearingDeg(a, b);
  const bearingBtoADeg = distanceKm === 0 ? null : initialBearingDeg(b, a);
  const midpoint = distanceKm === 0 ? {latDeg: a.latDeg, lonDeg: a.lonDeg, grid: a.text, note: 'identical grid centers'} : (() => {
    const point = midpointOf(a, b);
    return {...point, grid: gridFromLatLon(point.latDeg, point.lonDeg, 6)};
  })();
  const stepMs = stepMinutes * 60000;
  const slotCount = Math.floor((window.end.getTime() - window.start.getTime()) / stepMs) + 1;
  if (slotCount > MAX_SLOTS) {
    throw new RangeError(`The window spans ${slotCount} slots at ${stepMinutes} minutes; the bounded table allows at most ${MAX_SLOTS} slots. Narrow the window or pick a larger step.`);
  }
  const slots = [];
  const formatUtc = (at) => `${at.getUTCFullYear()}-${String(at.getUTCMonth() + 1).padStart(2, '0')}-${String(at.getUTCDate()).padStart(2, '0')}T${String(at.getUTCHours()).padStart(2, '0')}:${String(at.getUTCMinutes()).padStart(2, '0')}Z`;
  for (let index = 0; index < slotCount; index++) {
    const at = new Date(window.start.getTime() + index * stepMs);
    const utcSlot = formatUtc(at);
    slots.push({
      index,
      utcSlot,
      bearingAtoBDeg: bearingAtoBDeg === null ? null : Number(bearingAtoBDeg.toFixed(4)),
      bearingBtoADeg: bearingBtoADeg === null ? null : Number(bearingBtoADeg.toFixed(4)),
      dayNightA: dayNightFlag(a.latDeg, a.lonDeg, at).flag,
      dayNightB: dayNightFlag(b.latDeg, b.lonDeg, at).flag,
    });
  }
  return {
    model: 'skedline-geometry',
    schema: SKED_SCHEMA,
    gridA: a.text,
    gridB: b.text,
    precisionA: a.precision,
    precisionB: b.precision,
    centerA: {latDeg: a.latDeg, lonDeg: a.lonDeg},
    centerB: {latDeg: b.latDeg, lonDeg: b.lonDeg},
    distanceKm: Number(distanceKm.toFixed(4)),
    bearingAtoBDeg: bearingAtoBDeg === null ? null : Number(bearingAtoBDeg.toFixed(4)),
    bearingBtoADeg: bearingBtoADeg === null ? null : Number(bearingBtoADeg.toFixed(4)),
    midpoint: {latDeg: midpoint.latDeg, lonDeg: midpoint.lonDeg, grid: midpoint.grid, note: midpoint.note ?? null},
    window: {startUtc: slots[0].utcSlot, endUtc: formatUtc(window.end), startText: window.startText, endText: window.endText},
    slotStepMinutes,
    requestedBandLabel: band,
    slotCount,
    maxSlots: MAX_SLOTS,
    slots,
    solarMethod: SOLAR_APPROXIMATION,
    limitations: SKED_LIMITATIONS,
  };
}

// Real CSV download: one header, one row per slot, plain LF newlines. The
// limitation string travels in the file so an exported sked stays honest
// outside the page.
export function serializeSkedCsv(sked) {
  if (!sked || sked.model !== 'skedline-geometry' || !Array.isArray(sked.slots)) {
    throw new TypeError('A bounded computed sked is required for CSV export.');
  }
  const header = 'utc_slot,bearing_a_to_b_deg,bearing_b_to_a_deg,day_night_a,day_night_b,grid_a,grid_b,distance_km,midpoint_grid,band_label,solar_method';
  const lines = sked.slots.map((slot) => [
    slot.utcSlot,
    slot.bearingAtoBDeg === null ? '' : slot.bearingAtoBDeg.toFixed(4),
    slot.bearingBtoADeg === null ? '' : slot.bearingBtoADeg.toFixed(4),
    slot.dayNightA, slot.dayNightB,
    sked.gridA, sked.gridB, sked.distanceKm.toFixed(4), sked.midpoint.grid,
    sked.requestedBandLabel,
    sked.solarMethod,
  ].join(','));
  return `${[header, ...lines].join('\n')}\n`;
}

export function serializeSkedJson(sked) {
  if (!sked || sked.model !== 'skedline-geometry' || !Array.isArray(sked.slots)) {
    throw new TypeError('A bounded computed sked is required for JSON export.');
  }
  return JSON.stringify({
    schema: sked.schema,
    exportedBy: 'skedline 0.1.0',
    sked,
    notMeasured: true,
    limitations: sked.limitations,
  }, null, 2);
}

export {parseGrid};
