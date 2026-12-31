// Presentation and page wiring for the Skedline sked planner. Every rendered
// value is a computed geometry or astronomy number from the bounded core;
// the page claims no propagation prediction, coverage, on-air result or
// license/authorization statement anywhere.
import {buildSked, serializeSkedCsv, serializeSkedJson, MAX_SLOTS, SLOT_STEP_MINUTES, BAND_LABELS, SKED_LIMITATIONS} from './app.mjs';

function metric(doc, root, name, value) {
  const group = doc.createElement('div');
  group.className = 'measurement';
  group.appendChild(element(doc, 'dt', name));
  group.appendChild(element(doc, 'dd', value));
  root.appendChild(group);
}

function element(doc, tag, text) {
  const node = doc.createElement(tag);
  if (text !== undefined) node.textContent = String(text);
  return node;
}

// Ordinary-HTML table: one <tr> per UTC slot with labelled cells, so narrow
// screens restyle the same DOM instead of clipping a wide grid.
function slotRows(doc, table, sked) {
  const body = table.querySelector('tbody') || table;
  body.replaceChildren();
  for (const slot of sked.slots) {
    const row = doc.createElement('tr');
    const cells = [
      ['UTC slot', slot.utcSlot],
      ['Bearing A to B', slot.bearingAtoBDeg === null ? 'not defined (identical centers)' : `${slot.bearingAtoBDeg.toFixed(2)} deg`],
      ['Bearing B to A', slot.bearingBtoADeg === null ? 'not defined (identical centers)' : `${slot.bearingBtoADeg.toFixed(2)} deg`],
      ['Day/night at A (approx.)', slot.dayNightA],
      ['Day/night at B (approx.)', slot.dayNightB],
    ];
    for (const [label, value] of cells) {
      const cell = element(doc, 'td', value);
      cell.dataset.label = label;
      row.appendChild(cell);
    }
    body.appendChild(row);
  }
}

export function renderSked(doc, sked) {
  if (!sked || sked.model !== 'skedline-geometry' || !Array.isArray(sked.slots)) {
    throw new TypeError('A bounded computed sked is required to render.');
  }
  const $ = (id) => doc.getElementById(id);
  const summary = $('sked-summary');
  summary.replaceChildren();
  const table = $('sked-table');
  slotRows(doc, table, sked);
  metric(doc, summary, 'Distance between grid centers', `${sked.distanceKm.toFixed(1)} km`);
  metric(doc, summary, 'Initial bearing A to B', sked.bearingAtoBDeg === null ? 'Not defined (identical centers)' : `${sked.bearingAtoBDeg.toFixed(2)} deg`);
  metric(doc, summary, 'Initial bearing B to A', sked.bearingBtoADeg === null ? 'Not defined (identical centers)' : `${sked.bearingBtoADeg.toFixed(2)} deg`);
  metric(doc, summary, 'Midpoint grid square (6 char)', sked.midpoint.grid);
  metric(doc, summary, 'Band label', `${sked.requestedBandLabel} (label only)`);
  metric(doc, summary, 'Window (UTC)', `${sked.window.startUtc} to ${sked.window.endUtc}`);
  metric(doc, summary, 'Slots', `${sked.slotCount} of up to ${sked.maxSlots} at ${sked.slotStepMinutes} min`);
  $('sked-note').textContent =
    `Each row is one fixed-step UTC instant between ${sked.window.startUtc} and ${sked.window.endUtc}. Bearings are initial great-circle values from the grid-cell centers; the midpoint square is the six-character Maidenhead cell containing the geographic midpoint. The day/night columns use an approximate solar declination (${sked.solarMethod}). ${SKED_LIMITATIONS}`;
  $('sked-results').hidden = false;
  $('sked-csv').disabled = false;
  $('sked-json').disabled = false;
}

// The page controller keeps the last accepted sked and leaves it untouched
// when a new calculation is rejected, mirroring the other CQ prototypes.
export function wireSkedPage(doc) {
  const $ = (id) => doc.getElementById(id);
  let current = null;
  function loadExample() {
    $('grid-a').value = 'IO91WM';
    $('grid-b').value = 'FN42AA';
    // The example window straddles London's January sunset, so the table
    // shows the day/night contrast between the two stations.
    $('window-start').value = '2026-01-03T16:30';
    $('window-end').value = '2026-01-03T17:30';
    $('slot-step').value = '15';
    $('band').value = '20 m';
  }
  function calculate() {
    const previous = current;
    try {
      const sked = buildSked({
        gridA: $('grid-a').value,
        gridB: $('grid-b').value,
        windowStart: $('window-start').value,
        windowEnd: $('window-end').value,
        slotStepMinutes: Number($('slot-step').value),
        bandLabel: $('band').value,
      });
      renderSked(doc, sked);
      current = sked;
      $('sked-error').hidden = true;
      $('sked-error').textContent = '';
      return true;
    } catch (error) {
      current = previous;
      $('sked-results').hidden = previous === null;
      $('sked-error').hidden = false;
      $('sked-error').textContent = `New sked was not applied${previous ? '; last accepted sked is retained' : ''}: ${error.message}`;
      return false;
    }
  }
  function serializeCsv() {
    if (!current) throw new Error('Calculate a sked before exporting.');
    return serializeSkedCsv(current);
  }
  function serializeJson() {
    if (!current) throw new Error('Calculate a sked before exporting.');
    return serializeSkedJson(current);
  }
  return {
    calculate, loadExample, serializeCsv, serializeJson,
    get state() { return current ? {...current} : null; },
  };
}

// Self-wiring: the static page loads this module and binds the labelled
// controls to the bounded controller above.
if (typeof document !== 'undefined') {
  const page = wireSkedPage(document);
  document.getElementById('calculate').addEventListener('click', () => page.calculate());
  document.getElementById('load-example').addEventListener('click', () => page.loadExample());
  function save(name, text, type) {
    const url = URL.createObjectURL(new Blob([text], {type}));
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1200);
  }
  document.getElementById('sked-csv').addEventListener('click', () => save('skedline-sked.csv', page.serializeCsv(), 'text/csv;charset=utf-8'));
  document.getElementById('sked-json').addEventListener('click', () => save('skedline-sked.json', page.serializeJson(), 'application/json'));
}

export {MAX_SLOTS, SLOT_STEP_MINUTES, BAND_LABELS, SKED_LIMITATIONS};


import {wirePlansPage, wireWindowsPanel} from '../003-plans/plans-page.mjs';

if (typeof document !== 'undefined' && document.getElementById('plans-panel')) {
  wirePlansPage(document);
  if (document.getElementById('windows-panel')) wireWindowsPanel(document);
}
