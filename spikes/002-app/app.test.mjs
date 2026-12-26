import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buildSked, serializeSkedCsv, serializeSkedJson, MAX_SLOTS, SLOT_STEP_MINUTES, BAND_LABELS} from './app.mjs';
import {renderSked, wireSkedPage} from './app-view.mjs';

class Element {
  constructor(tag) {
    this.tagName = tag;
    this.children = [];
    this.attributes = {};
    this.dataset = {};
    this._text = '';
    this.hidden = false;
    this.disabled = false;
    this.className = '';
    this.value = '';
  }
  get textContent() { return this._text + this.children.map((child) => child.textContent).join(' '); }
  set textContent(value) { this._text = String(value); this.children = []; }
  appendChild(child) { this.children.push(child); return child; }
  replaceChildren(...children) { this._text = ''; this.children = [...children]; }
  setAttribute(name, value) { this.attributes[name] = String(value); }
  addEventListener() {}
  get firstChild() { return this.children[0] ?? null; }
}

// Minimal querySelector so the view can find tbody inside the stubbed table
// exactly like the real DOM would.
class TableElement extends Element {
  querySelector(selector) {
    if (selector === 'tbody') return this.children.find((child) => child.attributes['data-role'] === 'tbody') ?? null;
    return null;
  }
}

function document() {
  const ids = ['sked-results', 'sked-summary', 'sked-table', 'sked-note', 'sked-csv', 'sked-json',
    'sked-error', 'calculate', 'load-example', 'grid-a', 'grid-b', 'window-start', 'window-end', 'slot-step', 'band'];
  const nodes = new Map(ids.map((id) => [id, new Element('div')]));
  const table = new TableElement('table');
  table.appendChild(Object.assign(new TableElement('thead'), {attributes: {'data-role': 'thead'}}));
  table.appendChild(Object.assign(new TableElement('tbody'), {attributes: {'data-role': 'tbody'}}));
  nodes.set('sked-table', table);
  return {
    defaultView: {innerWidth: 1440},
    createElement: (tag) => new Element(tag),
    getElementById: (id) => {
      if (!nodes.has(id)) throw new Error('missing ' + id);
      return nodes.get(id);
    },
  };
}

function exampleInputs() {
  return {
    gridA: 'IO91WM', gridB: 'FN42AA',
    // Mid-January 16:30-17:30 UTC: London is already dark (sunset near
    // 16:05 UTC) while Boston is still in afternoon light.
    windowStart: '2026-01-03T16:30', windowEnd: '2026-01-03T17:30',
    slotStepMinutes: 15, bandLabel: '20 m',
  };
}

test('a bounded window builds one slot per step with bearings and day/night flags', () => {
  const sked = buildSked(exampleInputs());
  assert.equal(sked.model, 'skedline-geometry');
  assert.equal(sked.schema, 'skedline.sked.1');
  assert.equal(sked.slotCount, 5);
  assert.equal(sked.slots.length, 5);
  assert.equal(sked.slots[0].utcSlot, '2026-01-03T16:30Z');
  assert.equal(sked.slots[4].utcSlot, '2026-01-03T17:30Z');
  assert.ok(sked.distanceKm > 5300 && sked.distanceKm < 5420, `distance ${sked.distanceKm}`);
  assert.ok(sked.bearingAtoBDeg > 270 && sked.bearingAtoBDeg < 310);
  assert.ok(sked.bearingBtoADeg > 40 && sked.bearingBtoADeg < 70);
  assert.equal(sked.midpoint.grid, 'HO02DP');
  for (const slot of sked.slots) {
    assert.ok(['day', 'night'].includes(slot.dayNightA));
    assert.ok(['day', 'night'].includes(slot.dayNightB));
  }
  assert.equal(sked.slots[0].dayNightA, 'night', 'London sits in darkness after its 16:05 UTC sunset');
  assert.equal(sked.slots[0].dayNightB, 'day', 'Boston is still in afternoon light at 16:30 UTC');
  assert.match(sked.limitations, /not a propagation prediction/);
  assert.match(sked.solarMethod, /low-precision solar declination/);
});

test('invalid grids, windows, steps and bands are rejected with explicit messages', () => {
  assert.throws(() => buildSked({...exampleInputs(), gridA: 'IO9'}), /4, 6 or 8 characters/);
  assert.throws(() => buildSked({...exampleInputs(), gridB: 'IO91WMX'}), /4, 6 or 8 characters/);
  assert.throws(() => buildSked({...exampleInputs(), windowStart: '03/01/2026 2pm'}), /datetime-local format/);
  assert.throws(() => buildSked({...exampleInputs(), windowEnd: '2026-01-03T13:00'}), /earlier than the window start/);
  assert.throws(() => buildSked({...exampleInputs(), slotStepMinutes: 7}), /5, 10, 15, 30/);
  assert.throws(() => buildSked({...exampleInputs(), slotStepMinutes: 'abc'}), /5, 10, 15, 30/);
  assert.throws(() => buildSked({...exampleInputs(), bandLabel: '23 cm'}), /labelled list/);
  assert.throws(() => buildSked(undefined), /must be a string|grid/i);
});

test('the slot table is capped at 48 rows with an explicit window error', () => {
  assert.equal(MAX_SLOTS, 48);
  assert.deepEqual(SLOT_STEP_MINUTES, [5, 10, 15, 30]);
  // One hour at 5 minutes is 13 slots: accepted.
  assert.equal(buildSked({...exampleInputs(), slotStepMinutes: 5}).slotCount, 13);
  // A 235-minute window at 5 minutes fills exactly 48 slots; one more minute spills over.
  assert.equal(buildSked({...exampleInputs(), windowEnd: '2026-01-03T20:25', slotStepMinutes: 5}).slotCount, 48);
  assert.throws(() => buildSked({...exampleInputs(), windowEnd: '2026-01-03T20:30', slotStepMinutes: 5}), /at most 48 slots/);
  // Exactly 48 slots at the largest step (1410 minutes from 16:30) is accepted.
  const full = buildSked({...exampleInputs(), windowEnd: '2026-01-04T16:00', slotStepMinutes: 30});
  assert.equal(full.slotCount, 48);
  assert.equal(full.slots.length, MAX_SLOTS);
  assert.throws(() => buildSked({...exampleInputs(), windowEnd: '2026-01-04T16:30', slotStepMinutes: 30}), /at most 48 slots/);
});

test('CSV export carries a header, one row per slot and the limitation string context', () => {
  const sked = buildSked(exampleInputs());
  const csv = serializeSkedCsv(sked);
  const lines = csv.split('\n');
  assert.equal(lines[lines.length - 1], '', 'the file ends with a single trailing newline');
  const rows = csv.trimEnd().split('\n');
  assert.equal(rows.length, 1 + sked.slotCount);
  assert.equal(rows[0], 'utc_slot,bearing_a_to_b_deg,bearing_b_to_a_deg,day_night_a,day_night_b,grid_a,grid_b,distance_km,midpoint_grid,band_label,solar_method');
  assert.match(rows[1], /^2026-01-03T16:30Z,288\.\d{4},52\.\d{4},night,day,IO91WM,FN42AA,5345\.\d{4},HO02DP,20 m,/);
  assert.throws(() => serializeSkedCsv(null), /bounded computed sked/);
  assert.throws(() => serializeSkedCsv({model: 'other', slots: []}), /bounded computed sked/);
  const json = JSON.parse(serializeSkedJson(sked));
  assert.equal(json.schema, 'skedline.sked.1');
  assert.equal(json.notMeasured, true);
  assert.equal(json.sked.slotCount, sked.slotCount);
  assert.match(json.limitations, /not a license or authorization claim/);
  assert.throws(() => serializeSkedJson({}), /bounded computed sked/);
});

test('the page renders the sked, then retains it when a new calculation fails', () => {
  const doc = document();
  const page = wireSkedPage(doc);
  page.loadExample();
  assert.equal(doc.getElementById('grid-a').value, 'IO91WM');
  assert.equal(doc.getElementById('grid-b').value, 'FN42AA');
  assert.equal(doc.getElementById('slot-step').value, '15');
  assert.equal(doc.getElementById('band').value, '20 m');
  assert.equal(page.calculate(), true);
  assert.equal(doc.getElementById('sked-results').hidden, false);
  const rows = doc.getElementById('sked-table').querySelector('tbody').children;
  assert.equal(rows.length, 5);
  const cells = rows[0].children.map((cell) => cell.textContent);
  assert.equal(cells[0], '2026-01-03T16:30Z');
  assert.match(cells[1], /^288\.\d{2} deg$/);
  assert.match(cells[2], /^52\.\d{2} deg$/);
  assert.equal(cells[3], 'night');
  assert.equal(cells[4], 'day');
  const labels = rows[0].children.map((cell) => cell.dataset.label);
  assert.deepEqual(labels, ['UTC slot', 'Bearing A to B', 'Bearing B to A', 'Day/night at A (approx.)', 'Day/night at B (approx.)']);
  const summary = doc.getElementById('sked-summary').children.map((entry) => entry.textContent).join(' ');
  assert.match(summary, /Distance between grid centers 5345\.7 km/);
  assert.match(summary, /Midpoint grid square \(6 char\) HO02DP/);
  assert.match(summary, /Slots 5 of up to 48 at 15 min/);
  assert.match(doc.getElementById('sked-note').textContent, /not a propagation prediction/);
  assert.equal(doc.getElementById('sked-csv').disabled, false);
  assert.equal(doc.getElementById('sked-json').disabled, false);
  // A new invalid grid must not touch the accepted table, summary or exports.
  const before = doc.getElementById('sked-table').querySelector('tbody').children.map((row) => row.textContent);
  doc.getElementById('grid-b').value = 'XX00';
  assert.equal(page.calculate(), false);
  assert.equal(doc.getElementById('sked-error').hidden, false);
  assert.match(doc.getElementById('sked-error').textContent, /New sked was not applied; last accepted sked is retained/);
  const after = doc.getElementById('sked-table').querySelector('tbody').children.map((row) => row.textContent);
  assert.deepEqual(after, before, 'the accepted sked table stays unchanged after a rejected calculation');
  assert.equal(page.serializeCsv().trimEnd().split('\n').length, 6);
  // A failing export before any accepted sked throws honestly.
  const fresh = wireSkedPage(document());
  assert.throws(() => fresh.serializeCsv(), /Calculate a sked before exporting/);
});

test('renderSked rejects malformed skeds without touching the drawn table', () => {
  const doc = document();
  const page = wireSkedPage(doc);
  page.loadExample();
  page.calculate();
  const table = doc.getElementById('sked-table').querySelector('tbody');
  const before = table.children.map((row) => row.textContent);
  assert.throws(() => renderSked(doc, null));
  assert.throws(() => renderSked(doc, {model: 'skedline-geometry', slots: 'broken'}));
  assert.deepEqual(table.children.map((row) => row.textContent), before);
});

test('the shipped page, workflow and exports stay wired together', () => {
  const html = readFileSync(new URL('../../index.html', import.meta.url), 'utf8');
  for (const id of ['sked-form', 'sked-error', 'sked-results', 'sked-summary', 'sked-table', 'sked-note', 'sked-csv', 'sked-json', 'calculate', 'load-example', 'grid-a', 'grid-b', 'window-start', 'window-end', 'slot-step', 'band']) {
    assert.match(html, new RegExp(`id="${id}"`), id);
  }
  assert.match(html, /type="datetime-local"/);
  assert.match(html, /Load example \(IO91WM and FN42AA\)/);
  assert.match(html, /does not predict propagation/);
  const workflow = readFileSync(new URL('../../.github/workflows/deploy.yml', import.meta.url), 'utf8');
  assert.ok(workflow.includes('cp index.html style.css site/'), 'the workflow must ship the page and stylesheet');
  assert.ok(workflow.includes('cp -R spikes docs site/'), 'the workflow must ship the module spikes and evidence');
  assert.ok(workflow.includes('configure-pages'));
  assert.ok(workflow.includes('deploy-pages@v4'));
  for (const label of BAND_LABELS) assert.ok(html.includes(`>${label}<`), `band label ${label} is selectable on the page`);
});
