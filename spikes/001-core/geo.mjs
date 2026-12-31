// Bounded Maidenhead grid geometry for sked planning. Everything here is
// great-circle and grid-square arithmetic on entered grid strings and UTC
// instants: no propagation prediction, no coverage map, no on-air claim and
// no license or authorization statement of any kind.
const EARTH_RADIUS_KM = 6371.0088;
const DEG = Math.PI / 180;
// Maidenhead fields span 20 degrees of longitude and 10 of latitude, squares
// 2 x 1, subsquares 2/24 x 1/24 (5 x 2.5 arc minutes) and extended squares
// divide both by ten again.
const GRID_PRECISIONS = [4, 6, 8];
const CELL_LON_DEG = { 4: 2, 6: 2 / 24, 8: 2 / 240 };
const CELL_LAT_DEG = { 4: 1, 6: 1 / 24, 8: 1 / 240 };

// Low-precision solar declination: 23.44-degree obliquity cosine by day of
// year. No refraction, equation-of-time, altitude or horizon-dip correction.
const SOLAR_APPROXIMATION =
  'day/night from a low-precision solar declination cosine by day of year with the 15 deg/hour UTC hour angle plus the station longitude; no refraction, equation-of-time or altitude correction';

function invalidGrid(value, reason) {
  return new TypeError(`Grid square "${value}" is not accepted: ${reason}`);
}

// Accepts 4, 6 or 8 character Maidenhead strings (case-insensitive). Odd
// lengths and out-of-range characters are rejected with explicit messages
// rather than silently clamped.
export function parseGrid(value) {
  if (typeof value !== 'string') throw invalidGrid(String(value), 'the input must be a string.');
  const text = value.trim().toUpperCase();
  if (text.length === 0) throw invalidGrid(value, 'the input is empty.');
  if (!GRID_PRECISIONS.includes(text.length)) {
    throw invalidGrid(value, 'grid squares must be 4, 6 or 8 characters (two letters, two digits, then optional letter and digit pairs).');
  }
  const fieldLon = text.charCodeAt(0) - 65;
  const fieldLat = text.charCodeAt(1) - 65;
  if (!/[A-X]{2}/.test(text.slice(0, 2))) {
    throw invalidGrid(value, 'the first two characters must be the field letters A through X.');
  }
  if (!/^\d{2}$/.test(text.slice(2, 4))) {
    throw invalidGrid(value, 'characters 3 and 4 must be the square digits 0 through 9.');
  }
  if (text.length >= 6 && !/[A-X]{2}/.test(text.slice(4, 6))) {
    throw invalidGrid(value, 'characters 5 and 6 must be the subsquare letters A through X.');
  }
  if (text.length === 8 && !/^\d{2}$/.test(text.slice(6, 8))) {
    throw invalidGrid(value, 'characters 7 and 8 must be the extended-square digits 0 through 9.');
  }
  const lonCorner = -180 + fieldLon * 20 + Number(text[2]) * 2 + (text.length >= 6 ? (text.charCodeAt(4) - 65) * CELL_LON_DEG[6] : 0) + (text.length === 8 ? Number(text[6]) * CELL_LON_DEG[8] : 0);
  const latCorner = -90 + fieldLat * 10 + Number(text[3]) * 1 + (text.length >= 6 ? (text.charCodeAt(5) - 65) * CELL_LAT_DEG[6] : 0) + (text.length === 8 ? Number(text[5 + 2]) * CELL_LAT_DEG[8] : 0);
  return {
    text,
    precision: text.length,
    latCornerDeg: latCorner,
    lonCornerDeg: lonCorner,
    cellLatDeg: CELL_LAT_DEG[text.length],
    cellLonDeg: CELL_LON_DEG[text.length],
    // The reported position is the cell center, not a station location.
    latDeg: latCorner + CELL_LAT_DEG[text.length] / 2,
    lonDeg: lonCorner + CELL_LON_DEG[text.length] / 2,
  };
}

// Floor arithmetic back to a Maidenhead string at the requested precision
// (4, 6 or 8 characters). Latitude is clamped into [-90, 90) and longitude
// into [-180, 180) so poles and the antimeridian stay representable.
export function gridFromLatLon(latDeg, lonDeg, precision = 6) {
  if (!Number.isFinite(latDeg) || latDeg < -90 || latDeg > 90) throw new RangeError('Latitude must stay between -90 and 90 degrees.');
  if (!Number.isFinite(lonDeg) || lonDeg < -180 || lonDeg > 180) throw new RangeError('Longitude must stay between -180 and 180 degrees.');
  if (!GRID_PRECISIONS.includes(precision)) throw new RangeError('Grid precision must be 4, 6 or 8 characters.');
  const letter = (index) => String.fromCharCode(65 + index);
  let lat = Math.min(Math.max(latDeg, -90), 90 - 1e-9);
  let lon = Math.min(Math.max(lonDeg, -180), 180 - 1e-9);
  const fieldLon = Math.floor((lon + 180) / 20);
  const fieldLat = Math.floor((lat + 90) / 10);
  lon -= -180 + fieldLon * 20;
  lat -= -90 + fieldLat * 10;
  let text = letter(fieldLon) + letter(fieldLat) + String(Math.floor(lon / 2)) + String(Math.floor(lat / 1));
  lon -= Math.floor(lon / 2) * 2;
  lat -= Math.floor(lat / 1) * 1;
  if (precision >= 6) {
    text += letter(Math.floor(lon / CELL_LON_DEG[6])) + letter(Math.floor(lat / CELL_LAT_DEG[6]));
    lon -= Math.floor(lon / CELL_LON_DEG[6]) * CELL_LON_DEG[6];
    lat -= Math.floor(lat / CELL_LAT_DEG[6]) * CELL_LAT_DEG[6];
  }
  if (precision === 8) {
    text += String(Math.floor(lon / CELL_LON_DEG[8])) + String(Math.floor(lat / CELL_LAT_DEG[8]));
  }
  return text;
}

// Haversine great-circle distance between two entered points on the mean
// Earth radius. This is geometry between grid-cell centers, not a path
// prediction, signal range or coverage radius.
export function haversineDistanceKm(from, to) {
  const a = asPoint(from, 'from'), b = asPoint(to, 'to');
  const dLat = (b.latDeg - a.latDeg) * DEG;
  const dLon = (b.lonDeg - a.lonDeg) * DEG;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.latDeg * DEG) * Math.cos(b.latDeg * DEG) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

// Initial great-circle bearing, degrees clockwise from true north. Bearings
// are spherical geometry; they are not antenna headings measured on a mast.
export function initialBearingDeg(from, to) {
  const a = asPoint(from, 'from'), b = asPoint(to, 'to');
  const dLon = (b.lonDeg - a.lonDeg) * DEG;
  const y = Math.sin(dLon) * Math.cos(b.latDeg * DEG);
  const x = Math.cos(a.latDeg * DEG) * Math.sin(b.latDeg * DEG) - Math.sin(a.latDeg * DEG) * Math.cos(b.latDeg * DEG) * Math.cos(dLon);
  return (Math.atan2(y, x) / DEG + 360) % 360;
}

// Geographic midpoint of two points (great-circle). Antipodal pairs have no
// unique midpoint and are rejected with an explicit error.
export function midpointOf(from, to) {
  const a = asPoint(from, 'from'), b = asPoint(to, 'to');
  const p1 = a.latDeg * DEG, p2 = b.latDeg * DEG;
  const dLon = (b.lonDeg - a.lonDeg) * DEG;
  const Bx = Math.cos(p2) * Math.cos(dLon);
  const By = Math.cos(p2) * Math.sin(dLon);
  const denomX = Math.cos(p1) + Bx;
  const denom = Math.hypot(denomX, By);
  if (!(denom > 1e-12)) {
    throw new RangeError('The midpoint is undefined for antipodal (exact opposite) grid centers.');
  }
  const latDeg = Math.atan2(Math.sin(p1) + Math.sin(p2), denom) / DEG;
  const lonDeg = (a.lonDeg * DEG + Math.atan2(By, denomX)) / DEG;
  return { latDeg, lonDeg };
}

export function solarDeclinationDeg(utcDate) {
  const date = asUtcDate(utcDate);
  const start = Date.UTC(date.getUTCFullYear(), 0, 1);
  const dayOfYear = Math.floor((date.getTime() - start) / 86400000) + 1;
  return -23.44 * Math.cos(2 * Math.PI * (dayOfYear + 10) / 365.24);
}

// Day or night from the low-precision declination and the local solar hour
// angle: 15 deg/hour from UTC plus the east-positive longitude, so a station
// keeps its own position of the sun rather than the prime meridian's.
export function dayNightFlag(latDeg, lonDeg, utcDate, utcMinutes = null) {
  if (!Number.isFinite(latDeg) || Math.abs(latDeg) > 90) throw new RangeError('Latitude must stay between -90 and 90 degrees.');
  if (!Number.isFinite(lonDeg) || Math.abs(lonDeg) > 180) throw new RangeError('Longitude must stay between -180 and 180 degrees.');
  const date = asUtcDate(utcDate);
  let hourFloat;
  if (utcMinutes === null) {
    hourFloat = date.getUTCHours() + date.getUTCMinutes() / 60 + date.getUTCSeconds() / 3600;
  } else {
    if (!Number.isInteger(utcMinutes) || utcMinutes < 0 || utcMinutes >= 1440) {
      throw new RangeError('utcMinutes must be an integer between 0 and 1439.');
    }
    hourFloat = utcMinutes / 60;
  }
  const declination = solarDeclinationDeg(date) * DEG;
  const hourAngleDeg = 15 * (hourFloat - 12) + lonDeg;
  const cosZenith = Math.sin(latDeg * DEG) * Math.sin(declination) + Math.cos(latDeg * DEG) * Math.cos(declination) * Math.cos(hourAngleDeg * DEG);
  const flag = cosZenith > 0 ? 'day' : 'night';
  return { flag, method: SOLAR_APPROXIMATION };
}

function asPoint(value, name) {
  if (!value || !Number.isFinite(value.latDeg) || !Number.isFinite(value.lonDeg)) {
    throw new TypeError(`The ${name} point needs finite latDeg and lonDeg degrees.`);
  }
  if (Math.abs(value.latDeg) > 90 || Math.abs(value.lonDeg) > 180) {
    throw new RangeError(`The ${name} point must stay within latitude -90..90 and longitude -180..180 degrees.`);
  }
  return value;
}

function asUtcDate(value) {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) throw new TypeError('A valid UTC date/time is required.');
  return date;
}

export { EARTH_RADIUS_KM, SOLAR_APPROXIMATION };


export function buildSkedPlan({id, band, utcMinutes, utcDate, from, to} = {}) {
  if (typeof band !== 'string' || !band.trim()) return {ok: false, reason: 'band is required.'};
  if (!Number.isInteger(utcMinutes) || utcMinutes < 0 || utcMinutes >= 1440) {
    return {ok: false, reason: 'utcMinutes must be an integer between 0 and 1439.'};
  }
  if (typeof utcDate !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(utcDate)) {
    return {ok: false, reason: 'utcDate must be YYYY-MM-DD.'};
  }
  if (!from || !to || !Number.isFinite(from.latDeg) || !Number.isFinite(to.latDeg)) {
    return {ok: false, reason: 'two parsed grid points are required.'};
  }
  const trimmedId = typeof id === 'string' && id.trim() ? id.trim() : null;
  const distanceKm = haversineDistanceKm(from, to);
  const bearingDeg = initialBearingDeg(from, to);
  return {
    ok: true,
    plan: {
      id: trimmedId,
      utcDate,
      utcMinutes,
      band: band.trim(),
      distanceKm: Number(distanceKm.toFixed(3)),
      bearingDeg: Number(bearingDeg.toFixed(3)),
      fromDayNight: dayNightFlag(from.latDeg, from.lonDeg, utcDate, utcMinutes),
      toDayNight: dayNightFlag(to.latDeg, to.lonDeg, utcDate, utcMinutes)
    }
  };
}

const PLAN_CSV_HEADER = 'id,utc_date,utc_minutes,band,distance_km,bearing_deg,from_day_night,to_day_night';

export const MAX_PLANS = 100;

export function serializePlanCsv(plans) {
  if (!Array.isArray(plans)) return {ok: false, reason: 'plans must be an array.'};
  if (plans.length > MAX_PLANS) {
    return {ok: false, reason: 'plan lists are bounded to ' + MAX_PLANS + ' plans before export.'};
  }
  const ids = new Set();
  for (const p of plans) {
    if (!p || typeof p.id !== 'string' || !p.id.trim()) {
      return {ok: false, reason: 'every plan needs a non-empty id before export.'};
    }
    if (ids.has(p.id)) return {ok: false, reason: 'duplicate plan id ' + p.id + '.'};
    ids.add(p.id);
    if (/[",\r\n]/.test(p.id) || /[",\r\n]/.test(p.band)) {
      return {ok: false, reason: 'plan ids and bands must stay comma-free, quote-free plain text.'};
    }
  }
  const lines = plans.map(p => [
    p.id, p.utcDate, p.utcMinutes, p.band, p.distanceKm.toFixed(3), p.bearingDeg.toFixed(3),
    typeof p.fromDayNight === 'object' && p.fromDayNight !== null ? p.fromDayNight.flag : p.fromDayNight,
    typeof p.toDayNight === 'object' && p.toDayNight !== null ? p.toDayNight.flag : p.toDayNight
  ].join(','));
  return {ok: true, csv: PLAN_CSV_HEADER + '\n' + lines.join('\n') + (lines.length ? '\n' : '')};
}

export function restorePlan(plans, id) {
  if (!Array.isArray(plans)) return {ok: false, reason: 'plans must be an array.'};
  const plan = plans.find(p => p && p.id === id);
  if (!plan) return {ok: false, reason: 'no plan with id ' + String(id) + '.'};
  return {ok: true, plan};
}


export function commonWindows({from, to, utcDate, stepMinutes = 30} = {}) {
  if (!from || !Number.isFinite(from.latDeg) || !to || !Number.isFinite(to.latDeg)) {
    return {ok: false, reason: 'two parsed grid points are required.'};
  }
  if (typeof utcDate !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(utcDate)) {
    return {ok: false, reason: 'utcDate must be YYYY-MM-DD.'};
  }
  if (!Number.isInteger(stepMinutes) || stepMinutes < 1 || stepMinutes > 60 || 1440 % stepMinutes !== 0) {
    return {ok: false, reason: 'stepMinutes must divide 1440 evenly (1-60).'};
  }
  const windows = [];
  let current = null;
  for (let m = 0; m < 1440; m += stepMinutes) {
    const flagA = dayNightFlag(from.latDeg, from.lonDeg, utcDate, m);
    const flagB = dayNightFlag(to.latDeg, to.lonDeg, utcDate, m);
    const flag = flagA.flag === flagB.flag ? flagA.flag : 'mixed';
    if (current && current.flag === flag) {
      current.slots.push(m);
    } else {
      if (current) windows.push(current);
      current = {flag, slots: [m]};
    }
  }
  if (current) windows.push(current);
  return {ok: true, windows, utcDate, stepMinutes,
          scope: 'day/night agreement per slot from the same low-precision solar model; mixed slots start no window'};
}


export function serializePlanJson(plans, meta = {}) {
  if (!Array.isArray(plans)) return {ok: false, reason: 'plans must be an array.'};
  if (plans.length > MAX_PLANS) {
    return {ok: false, reason: 'plan lists are bounded to ' + MAX_PLANS + ' plans before export.'};
  }
  const ids = new Set();
  for (const p of plans) {
    if (!p || typeof p.id !== 'string' || !p.id.trim()) {
      return {ok: false, reason: 'every plan needs a non-empty id before export.'};
    }
    if (ids.has(p.id)) return {ok: false, reason: 'duplicate plan id ' + p.id + '.'};
    ids.add(p.id);
  }
  return {
    ok: true,
    json: {
      schema: 'skedline.plans.2',
      page: typeof meta.page === 'string' ? meta.page : 'skedline-app',
      plans,
      limitations: [
        'Bounded planning arithmetic on entered values.',
        'Not a propagation forecast, a coverage map or a promise any sked completes.',
        'Grid centers, not station locations; solar flags are a low-precision approximation.'
      ]
    }
  };
}


export function suggestPlans({from, to, utcDate, band, maxSuggestions = 3, stepMinutes = 60} = {}) {
  if (typeof band !== 'string' || !band.trim()) {
    return {ok: false, reason: 'band is required.'};
  }
  if (!Number.isInteger(maxSuggestions) || maxSuggestions < 1 || maxSuggestions > 10) {
    return {ok: false, reason: 'maxSuggestions must be an integer between 1 and 10.'};
  }
  const windows = commonWindows({from, to, utcDate, stepMinutes});
  if (!windows.ok) return windows;
  const candidates = windows.windows.filter(w => w.flag === 'day' || w.flag === 'night');
  // spread across windows: pick the middle slot of each window in order, then wrap
  const suggestions = [];
  let round = 0;
  while (suggestions.length < maxSuggestions) {
    let added = false;
    for (const w of candidates) {
      if (suggestions.length >= maxSuggestions) break;
      const index = Math.min(round, w.slots.length - 1);
      const utcMinutes = w.slots[index];
      if (suggestions.some(s => s.utcMinutes === utcMinutes)) continue;
      const flagA = dayNightFlag(from.latDeg, from.lonDeg, utcDate, utcMinutes);
      suggestions.push({
        utcDate,
        utcMinutes,
        band: band.trim(),
        flag: flagA.flag,
        distanceKm: Number(haversineDistanceKm(from, to).toFixed(3)),
        bearingDeg: Number(initialBearingDeg(from, to).toFixed(3))
      });
      added = true;
    }
    if (!added) break;
    round += 1;
  }
  return {ok: true, suggestions, utcDate, stepMinutes,
          scope: 'suggestions from the computed common windows; no propagation prediction or completion promise'};
}


export function restorePlanFromCsv(csv) {
  if (typeof csv !== 'string') return {ok: false, reason: 'the CSV payload must be text.'};
  const lines = csv.replace(/\r\n/g, '\n').split('\n').filter((l, i, arr) => !(l === '' && i === arr.length - 1));
  if (!lines.length) return {ok: false, reason: 'the CSV payload is empty.'};
  if (lines[0] !== PLAN_CSV_HEADER) {
    return {ok: false, reason: 'unexpected header; expected ' + PLAN_CSV_HEADER};
  }
  const plans = [];
  for (let i = 1; i < lines.length; i += 1) {
    const parts = lines[i].split(',');
    if (parts.length !== 8) {
      return {ok: false, reason: 'line ' + (i + 1) + ' must have 8 comma-separated fields.'};
    }
    const [id, utcDate, utcMinutes, band, distanceKm, bearingDeg, fromDayNight, toDayNight] = parts;
    if (!id.trim()) return {ok: false, reason: 'line ' + (i + 1) + ' has an empty id.'};
    if (!/^\d{4}-\d{2}-\d{2}$/.test(utcDate)) {
      return {ok: false, reason: 'line ' + (i + 1) + ': utcDate must be YYYY-MM-DD.'};
    }
    const minutes = Number(utcMinutes);
    if (!Number.isInteger(minutes) || minutes < 0 || minutes >= 1440) {
      return {ok: false, reason: 'line ' + (i + 1) + ': utcMinutes must be an integer 0-1439.'};
    }
    const dist = Number(distanceKm);
    const bear = Number(bearingDeg);
    if (!Number.isFinite(dist) || !Number.isFinite(bear)) {
      return {ok: false, reason: 'line ' + (i + 1) + ': distance and bearing must be finite numbers.'};
    }
    if (!['day', 'night', 'mixed'].includes(fromDayNight) || !['day', 'night', 'mixed'].includes(toDayNight)) {
      return {ok: false, reason: 'line ' + (i + 1) + ': day/night flags must be day, night or mixed.'};
    }
    plans.push({
      id: id.trim(), utcDate, utcMinutes: minutes, band,
      distanceKm: dist, bearingDeg: bear, fromDayNight, toDayNight
    });
  }
  return {ok: true, plans, scope: 'exact-id restore from the fixed-header plans CSV'};
}


export function restorePlansFromJson(payload) {
  if (typeof payload !== 'string') return {ok: false, reason: 'the JSON payload must be text.'};
  let parsed;
  try {
    parsed = JSON.parse(payload);
  } catch (error) {
    return {ok: false, reason: 'the JSON payload does not parse: ' + error.message};
  }
  if (!parsed || parsed.schema !== 'skedline.plans.2' || !Array.isArray(parsed.plans)) {
    return {ok: false, reason: 'unexpected schema; expected skedline.plans.2 with a plans array.'};
  }
  const plans = [];
  for (const p of parsed.plans) {
    if (!p || typeof p !== 'object' || Array.isArray(p)) {
      return {ok: false, reason: 'every plan must be an object.'};
    }
    plans.push(p);
  }
  return {ok: true, plans, scope: 'exact-id restore from the pinned plans JSON'};
}


export function validatePlanWindows(plan) {
  if (!plan || typeof plan !== 'object' ||
      !Number.isInteger(plan.utcMinutes) || typeof plan.utcDate !== 'string' ||
      typeof plan.fromDayNight === 'undefined') {
    return {ok: false, reason: 'a built sked plan is required.'};
  }
  const flagA = typeof plan.fromDayNight === 'object' && plan.fromDayNight !== null ? plan.fromDayNight.flag : plan.fromDayNight;
  const flagB = typeof plan.toDayNight === 'object' && plan.toDayNight !== null ? plan.toDayNight.flag : plan.toDayNight;
  return {
    ok: true,
    valid: flagA === flagB,
    flagA,
    flagB,
    scope: 'day/night agreement at the plan slot from the stored flags; no propagation claim'
  };
}


export function formatUtcSlot(utcMinutes) {
  if (!Number.isInteger(utcMinutes) || utcMinutes < 0 || utcMinutes >= 1440) {
    return '(invalid)';
  }
  const hh = String(Math.floor(utcMinutes / 60)).padStart(2, '0');
  const mm = String(utcMinutes % 60).padStart(2, '0');
  return hh + ':' + mm;
}

export function formatWindowRange(startMinutes, endMinutes) {
  if (!Number.isInteger(startMinutes) || !Number.isInteger(endMinutes) ||
      startMinutes < 0 || endMinutes < 0 || startMinutes > endMinutes || endMinutes >= 1440) {
    return '(invalid range)';
  }
  return formatUtcSlot(startMinutes) + '-' + formatUtcSlot(endMinutes);
}


export function nearestMatchingSlot({from, to, utcDate, afterMinutes = 0} = {}) {
  if (!from || !Number.isFinite(from.latDeg) || !to || !Number.isFinite(to.latDeg)) {
    return {ok: false, reason: 'two parsed grid points are required.'};
  }
  if (typeof utcDate !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(utcDate)) {
    return {ok: false, reason: 'utcDate must be YYYY-MM-DD.'};
  }
  if (!Number.isInteger(afterMinutes) || afterMinutes < 0 || afterMinutes >= 1440) {
    return {ok: false, reason: 'afterMinutes must be an integer between 0 and 1439.'};
  }
  for (let m = afterMinutes; m < 1440; m += 1) {
    const flagA = dayNightFlag(from.latDeg, from.lonDeg, utcDate, m);
    const flagB = dayNightFlag(to.latDeg, to.lonDeg, utcDate, m);
    if (flagA.flag === flagB.flag) {
      return {ok: true, utcMinutes: m, flag: flagA.flag,
              scope: 'first minute at or after afterMinutes where both stations share the same solar flag'};
    }
  }
  return {ok: false, reason: 'no matching slot at or after ' + afterMinutes + ' on ' + utcDate + '.'};
}


export function dedupePlans(plans) {
  if (!Array.isArray(plans)) return {ok: false, reason: 'plans must be an array.'};
  const seen = new Map();
  const out = [];
  let removed = 0;
  for (const p of plans) {
    if (!p || typeof p !== 'object' || !p.utcDate || !Number.isInteger(p.utcMinutes) || typeof p.band !== 'string') {
      return {ok: false, reason: 'every plan needs utcDate, integer utcMinutes and a band string.'};
    }
    const key = p.utcDate + '\u0000' + p.utcMinutes + '\u0000' + p.band;
    if (seen.has(key)) {
      removed += 1;
      continue;
    }
    seen.set(key, true);
    out.push(p);
  }
  return {ok: true, plans: out, removed,
          scope: 'plans deduplicated by utcDate+utcMinutes+band; the first id wins'};
}


export function solarElevationAt({grid, utcDate, utcMinutes} = {}) {
  if (!grid || !Number.isFinite(grid.latDeg) || !Number.isFinite(grid.lonDeg)) {
    return {ok: false, reason: 'a parsed grid point is required.'};
  }
  if (typeof utcDate !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(utcDate)) {
    return {ok: false, reason: 'utcDate must be YYYY-MM-DD.'};
  }
  if (!Number.isInteger(utcMinutes) || utcMinutes < 0 || utcMinutes >= 1440) {
    return {ok: false, reason: 'utcMinutes must be an integer between 0 and 1439.'};
  }
  const date = asUtcDate(utcDate);
  const declination = solarDeclinationDeg(date) * DEG;
  const hourAngleDeg = 15 * (utcMinutes / 60 - 12) + grid.lonDeg;
  const sinAlt = Math.sin(grid.latDeg * DEG) * Math.sin(declination) +
                 Math.cos(grid.latDeg * DEG) * Math.cos(declination) * Math.cos(hourAngleDeg * DEG);
  const elevationDeg = Math.asin(Math.max(-1, Math.min(1, sinAlt))) / DEG;
  return {ok: true, elevationDeg: Number(elevationDeg.toFixed(3)), method: SOLAR_APPROXIMATION,
          scope: 'low-precision solar elevation at the grid center and minute'};
}


export function serializeElevationCsv(rows) {
  if (!Array.isArray(rows)) throw new TypeError('elevation rows are required.');
  const header = 'grid,utc_minutes,elevation_deg';
  const lines = rows.map(r => [r.gridText, r.utcMinutes, r.elevationDeg.toFixed(3)].join(','));
  return header + '\n' + lines.join('\n') + (lines.length ? '\n' : '');
}


export function planWindowLabel(plan) {
  if (!plan || typeof plan !== 'object' ||
      typeof plan.fromDayNight === 'undefined' || typeof plan.toDayNight === 'undefined') {
    return '(invalid plan)';
  }
  const flagA = typeof plan.fromDayNight === 'object' && plan.fromDayNight !== null ? plan.fromDayNight.flag : plan.fromDayNight;
  const flagB = typeof plan.toDayNight === 'object' && plan.toDayNight !== null ? plan.toDayNight.flag : plan.toDayNight;
  return flagA + '/' + flagB;
}


export function planSpreadSummary(plans) {
  if (!Array.isArray(plans)) return {ok: false, reason: 'plans must be an array.'};
  const groups = new Map();
  for (const p of plans) {
    if (!p || typeof p !== 'object' || !p.utcDate || !Number.isInteger(p.utcMinutes)) {
      return {ok: false, reason: 'every plan needs utcDate and integer utcMinutes.'};
    }
    if (!groups.has(p.utcDate)) groups.set(p.utcDate, []);
    groups.get(p.utcDate).push(p.utcMinutes);
  }
  const rows = [];
  for (const [utcDate, minutes] of groups) {
    const sorted = [...minutes].sort((x, y) => x - y);
    rows.push({
      utcDate,
      count: sorted.length,
      firstMinutes: sorted[0],
      lastMinutes: sorted[sorted.length - 1],
      spreadMinutes: sorted[sorted.length - 1] - sorted[0]
    });
  }
  rows.sort((x, y) => x.utcDate.localeCompare(y.utcDate));
  return {ok: true, rows, scope: 'per-date slot spread over the stored plans'};
}


export function importPlansFromCsv(csv) {
  const restored = restorePlanFromCsv(csv);
  if (!restored.ok) return restored;
  const deduped = dedupePlans(restored.plans);
  if (!deduped.ok) return deduped;
  return { ok: true, plans: deduped.plans, removed: deduped.removed,
           scope: 'restore + dedupe in one bounded step (dedupePlans semantics: first id wins)' };
}


export function filterPlansByDistance(plans, {minKm = null, maxKm = null} = {}) {
  if (!Array.isArray(plans)) return {ok: false, reason: 'plans must be an array.'};
  const min = minKm === null ? null : Number(minKm);
  const max = maxKm === null ? null : Number(maxKm);
  if (min !== null && (!Number.isFinite(min) || min < 0)) {
    return {ok: false, reason: 'minKm must be a non-negative finite number or null.'};
  }
  if (max !== null && (!Number.isFinite(max) || max < 0)) {
    return {ok: false, reason: 'maxKm must be a non-negative finite number or null.'};
  }
  if (min !== null && max !== null && min > max) {
    return {ok: false, reason: 'minKm must not exceed maxKm.'};
  }
  const kept = plans.filter(p => {
    if (!p || !Number.isFinite(p.distanceKm)) return false;
    if (min !== null && p.distanceKm < min) return false;
    if (max !== null && p.distanceKm > max) return false;
    return true;
  });
  return {ok: true, plans: kept,
          scope: 'inclusive distance bounds over the stored plans; plans without finite distances are dropped'};
}


export function serializePlanJsonWithLabels(plans, meta = {}) {
  if (!Array.isArray(plans)) return {ok: false, reason: 'plans must be an array.'};
  if (plans.length > MAX_PLANS) {
    return {ok: false, reason: 'plan lists are bounded to ' + MAX_PLANS + ' plans before export.'};
  }
  const labeled = plans.map(p => ({ ...p, windowLabel: planWindowLabel(p) }));
  return {
    ok: true,
    json: {
      schema: 'skedline.plans.3',
      page: typeof meta.page === 'string' ? meta.page : 'skedline-app',
      plans: labeled,
      limitations: [
        'Bounded planning arithmetic on entered values.',
        'Not a propagation forecast, a coverage map or a promise any sked completes.',
        'windowLabel is the day/night flag pair from the plan record itself.'
      ]
    }
  };
}


export function serializeValidationJson(plans, meta = {}) {
  if (!Array.isArray(plans)) return {ok: false, reason: 'plans must be an array.'};
  const validations = plans.map(p => {
    const v = validatePlanWindows(p);
    return {
      id: p && p.id ? p.id : null,
      valid: v.ok ? v.valid : null,
      flagA: v.ok ? v.flagA : null,
      flagB: v.ok ? v.flagB : null
    };
  });
  return {
    ok: true,
    json: {
      schema: 'skedline.validation.1',
      page: typeof meta.page === 'string' ? meta.page : 'skedline-app',
      validations,
      limitations: [
        'Day/night agreement from the stored plan flags.',
        'No propagation claim, coverage map or completion promise.'
      ]
    }
  };
}


const COMPASS_8 = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];

export function compassPoint(bearingDeg) {
  if (bearingDeg === null || bearingDeg === undefined || typeof bearingDeg === 'boolean') {
    return '(invalid)';
  }
  const b = Number(bearingDeg);
  if (!Number.isFinite(b)) return '(invalid)';
  const normalized = ((b % 360) + 360) % 360;
  const index = Math.round(normalized / 45) % 8;
  return COMPASS_8[index];
}


export function filterPlansByBand(plans, band) {
  if (!Array.isArray(plans)) return {ok: false, reason: 'plans must be an array.'};
  if (typeof band !== 'string' || !band.trim()) {
    return {ok: false, reason: 'band must be a non-empty string.'};
  }
  const target = band.trim().toUpperCase();
  const kept = plans.filter(p => p && typeof p.band === 'string' && p.band.trim().toUpperCase() === target);
  return {ok: true, plans: kept,
          scope: 'case-insensitive exact band match over the stored plans'};
}


export function filterPlansBySlot(plans, {startMinutes = 0, endMinutes = 1439} = {}) {
  if (!Array.isArray(plans)) return {ok: false, reason: 'plans must be an array.'};
  if (!Number.isInteger(startMinutes) || startMinutes < 0 || startMinutes >= 1440) {
    return {ok: false, reason: 'startMinutes must be an integer between 0 and 1439.'};
  }
  if (!Number.isInteger(endMinutes) || endMinutes < 0 || endMinutes >= 1440) {
    return {ok: false, reason: 'endMinutes must be an integer between 0 and 1439.'};
  }
  if (startMinutes > endMinutes) {
    return {ok: false, reason: 'startMinutes must not exceed endMinutes.'};
  }
  const kept = plans.filter(p => p && Number.isInteger(p.utcMinutes) &&
    p.utcMinutes >= startMinutes && p.utcMinutes <= endMinutes);
  return {ok: true, plans: kept,
          scope: 'inclusive UTC slot bounds over the stored plans'};
}


export function planElevationRows(plan, {from, to} = {}) {
  if (!plan || typeof plan !== 'object' || !Number.isInteger(plan.utcMinutes) ||
      typeof plan.utcDate !== 'string') {
    return {ok: false, reason: 'a built sked plan is required.'};
  }
  if (!from || !to || !Number.isFinite(from.latDeg) || !Number.isFinite(to.latDeg)) {
    return {ok: false, reason: 'both parsed grid points are required.'};
  }
  const eA = solarElevationAt({ grid: from, utcDate: plan.utcDate, utcMinutes: plan.utcMinutes });
  const eB = solarElevationAt({ grid: to, utcDate: plan.utcDate, utcMinutes: plan.utcMinutes });
  if (!eA.ok) return {ok: false, reason: 'station A elevation failed: ' + eA.reason};
  if (!eB.ok) return {ok: false, reason: 'station B elevation failed: ' + eB.reason};
  return {
    ok: true,
    rows: [
      { station: 'A', gridText: from.text, utcDate: plan.utcDate, utcMinutes: plan.utcMinutes, elevationDeg: eA.elevationDeg },
      { station: 'B', gridText: to.text, utcDate: plan.utcDate, utcMinutes: plan.utcMinutes, elevationDeg: eB.elevationDeg }
    ],
    scope: 'low-precision solar elevations at both grid centers for the plan slot'
  };
}


export function planInCommonWindow(plan, {from, to, stepMinutes = 30} = {}) {
  if (!plan || typeof plan !== 'object' || !Number.isInteger(plan.utcMinutes) ||
      typeof plan.utcDate !== 'string') {
    return {ok: false, reason: 'a built sked plan is required.'};
  }
  if (!from || !to || !Number.isFinite(from.latDeg) || !Number.isFinite(to.latDeg)) {
    return {ok: false, reason: 'both parsed grid points are required.'};
  }
  const windows = commonWindows({from, to, utcDate: plan.utcDate, stepMinutes});
  if (!windows.ok) return windows;
  const slot = Math.floor(plan.utcMinutes / stepMinutes) * stepMinutes;
  for (const w of windows.windows) {
    if (w.flag !== 'mixed' && w.slots.includes(slot)) {
      return {ok: true, inWindow: true, windowFlag: w.flag, slotMinutes: slot,
              scope: 'the plan slot bucket lies inside a common day/night window'};
    }
  }
  return {ok: true, inWindow: false, windowFlag: null, slotMinutes: slot,
          scope: 'the plan slot bucket lies outside every common window (mixed or unmatched)'};
}


export function serializePlanCsvReadable(plans) {
  if (!Array.isArray(plans)) return {ok: false, reason: 'plans must be an array.'};
  if (plans.length > MAX_PLANS) {
    return {ok: false, reason: 'plan lists are bounded to ' + MAX_PLANS + ' plans before export.'};
  }
  const header = 'id,utc_date,utc_slot,band,distance_km,bearing_deg,window_label';
  const lines = [header];
  for (const p of plans) {
    if (!p || typeof p.id !== 'string' || !p.id.trim()) {
      return {ok: false, reason: 'every plan needs a non-empty id before export.'};
    }
    lines.push([
      p.id, p.utcDate, formatUtcSlot(p.utcMinutes), p.band,
      p.distanceKm.toFixed(3), p.bearingDeg.toFixed(3), planWindowLabel(p)
    ].join(','));
  }
  return {ok: true, csv: lines.join('\n') + '\n'};
}


export function serializeSuggestionsCsv(suggestions) {
  if (!Array.isArray(suggestions)) throw new TypeError('suggestions are required.');
  const header = 'utc_slot,band,distance_km,bearing_deg,flag';
  const lines = suggestions.map(s => [
    formatUtcSlot(s.utcMinutes), s.band, s.distanceKm.toFixed(3),
    s.bearingDeg.toFixed(3), s.flag
  ].join(','));
  return header + '\n' + lines.join('\n') + (lines.length ? '\n' : '');
}


export function suggestWithCompass(suggestions) {
  if (!Array.isArray(suggestions)) return {ok: false, reason: 'suggestions must be an array.'};
  return {
    ok: true,
    suggestions: suggestions.map(s => ({ ...s, compassPoint: compassPoint(s.bearingDeg) })),
    scope: 'suggestions annotated with the 8-point compass label of the computed bearing'
  };
}


export function findPlanConflicts(plans) {
  if (!Array.isArray(plans)) return {ok: false, reason: 'plans must be an array.'};
  const groups = new Map();
  for (const p of plans) {
    if (!p || typeof p !== 'object' || !p.utcDate || !Number.isInteger(p.utcMinutes) ||
        typeof p.id !== 'string' || !p.id.trim()) {
      return {ok: false, reason: 'every plan needs an id, utcDate and integer utcMinutes.'};
    }
    const key = p.utcDate + '\u0000' + p.utcMinutes;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(p);
  }
  const conflicts = [];
  for (const [key, group] of groups) {
    if (group.length > 1) {
      conflicts.push({
        utcDate: group[0].utcDate,
        utcMinutes: group[0].utcMinutes,
        ids: group.map(p => p.id)
      });
    }
  }
  conflicts.sort((x, y) => x.utcDate.localeCompare(y.utcDate) || x.utcMinutes - y.utcMinutes);
  return {ok: true, conflicts,
          scope: 'plans sharing the same UTC date and minute conflict regardless of band'};
}


export function serializeConflictsCsv(conflicts) {
  if (!Array.isArray(conflicts)) throw new TypeError('conflicts are required.');
  const header = 'utc_date,utc_minutes,ids';
  const lines = conflicts.map(c => [c.utcDate, c.utcMinutes, c.ids.join(';')].join(','));
  return header + '\n' + lines.join('\n') + (lines.length ? '\n' : '');
}


export function serializeSinglePlanJson(plan, meta = {}) {
  if (!plan || typeof plan !== 'object' || typeof plan.id !== 'string' || !plan.id.trim()) {
    return {ok: false, reason: 'a built sked plan with a non-empty id is required.'};
  }
  return {
    ok: true,
    json: {
      schema: 'skedline.plan-single.1',
      page: typeof meta.page === 'string' ? meta.page : 'skedline-app',
      plan,
      limitations: [
        'Bounded planning arithmetic on entered values.',
        'Not a propagation forecast, a coverage map or a promise any sked completes.'
      ]
    }
  };
}

export function restorePlanFromJson(payload) {
  if (typeof payload !== 'string') return {ok: false, reason: 'the JSON payload must be text.'};
  let parsed;
  try {
    parsed = JSON.parse(payload);
  } catch (error) {
    return {ok: false, reason: 'the JSON payload does not parse: ' + error.message};
  }
  if (!parsed || parsed.schema !== 'skedline.plan-single.1' ||
      !parsed.plan || typeof parsed.plan !== 'object') {
    return {ok: false, reason: 'unexpected schema; expected skedline.plan-single.1 with a plan object.'};
  }
  return {ok: true, plan: parsed.plan, scope: 'exact restore from the single-plan JSON'};
}


export function serializeWindowsCsv(windows) {
  if (!Array.isArray(windows)) throw new TypeError('windows are required.');
  const header = 'flag,first_slot,last_slot,slot_count';
  const lines = windows.map(w => [
    w.flag, formatUtcSlot(w.slots[0]), formatUtcSlot(w.slots[w.slots.length - 1]),
    String(w.slots.length)
  ].join(','));
  return header + '\n' + lines.join('\n') + (lines.length ? '\n' : '');
}


export function hourlyPlanHistogram(plans) {
  if (!Array.isArray(plans)) return {ok: false, reason: 'plans must be an array.'};
  const counts = new Map();
  for (const p of plans) {
    if (!p || !Number.isInteger(p.utcMinutes) || p.utcMinutes < 0 || p.utcMinutes >= 1440) {
      return {ok: false, reason: 'every plan needs an integer utcMinutes between 0 and 1439.'};
    }
    const hour = Math.floor(p.utcMinutes / 60);
    counts.set(hour, (counts.get(hour) || 0) + 1);
  }
  const rows = Array.from(counts.entries())
    .map(([hour, count]) => ({ hour, count }))
    .sort((a, b) => a.hour - b.hour);
  return {ok: true, rows, totalPlans: plans.length,
          scope: 'plans per UTC hour over the stored plans'};
}


export function planBandCounts(plans) {
  if (!Array.isArray(plans)) return {ok: false, reason: 'plans must be an array.'};
  const counts = new Map();
  for (const p of plans) {
    if (!p || typeof p.band !== 'string' || !p.band.trim()) {
      return {ok: false, reason: 'every plan needs a non-empty band string.'};
    }
    const band = p.band.trim();
    counts.set(band, (counts.get(band) || 0) + 1);
  }
  const rows = Array.from(counts.entries())
    .map(([band, count]) => ({ band, count }))
    .sort((a, b) => b.count - a.count || a.band.localeCompare(b.band));
  return {ok: true, rows, totalPlans: plans.length, distinctBands: counts.size,
          scope: 'plans per band over the stored plans'};
}


export function serializeBandCountsCsv(rows) {
  if (!Array.isArray(rows)) throw new TypeError('band count rows are required.');
  const header = 'band,count';
  const lines = rows.map(r => [r.band, String(r.count)].join(','));
  return header + '\n' + lines.join('\n') + (lines.length ? '\n' : '');
}


export function serializeConflictsJson(conflicts, meta = {}) {
  if (!Array.isArray(conflicts)) return {ok: false, reason: 'conflicts must be an array.'};
  return {
    ok: true,
    json: {
      schema: 'skedline.conflicts.1',
      page: typeof meta.page === 'string' ? meta.page : 'skedline-app',
      conflicts,
      limitations: [
        'Plans sharing the same UTC date and minute conflict regardless of band.',
        'Not a propagation forecast, a coverage map or a promise any sked completes.'
      ]
    }
  };
}


export function serializeSpreadCsv(rows) {
  if (!Array.isArray(rows)) throw new TypeError('spread rows are required.');
  const header = 'utc_date,count,first_slot,last_slot,spread_minutes';
  const lines = rows.map(r => [
    r.utcDate, String(r.count), formatUtcSlot(r.firstMinutes),
    formatUtcSlot(r.lastMinutes), String(r.spreadMinutes)
  ].join(','));
  return header + '\n' + lines.join('\n') + (lines.length ? '\n' : '');
}
