// Page wiring for the Skedline plan builder: named sked plans with exact ids,
// a fixed-header CSV export and an exact-id JSON restore. Every rendered value is a
// bounded core computation; no propagation prediction or on-air claim is made.
import {buildSkedPlan, serializePlanCsv, serializePlanJson, restorePlan, parseGrid, commonWindows, suggestPlans, validatePlanWindows, formatUtcSlot, planElevationRows} from '../001-core/geo.mjs';

function element(doc, tag, text) {
  const node = doc.createElement(tag);
  if (text !== undefined) node.textContent = String(text);
  return node;
}

export function wirePlansPage(doc) {
  const $ = id => doc.getElementById(id);
  const state = {plans: []};

  function render() {
    const tbody = $('plans-table').querySelector('tbody');
    tbody.replaceChildren();
    for (const p of state.plans) {
      const row = doc.createElement('tr');
      const validation = validatePlanWindows(p);
      const cells = [
        ['Plan id', p.id],
        ['UTC date', p.utcDate],
        ['UTC slot', formatUtcSlot(p.utcMinutes)],
        ['Band', p.band],
        ['Distance', `${p.distanceKm.toFixed(1)} km`],
        ['Day/night A', p.fromDayNight.flag],
        ['Day/night B', p.toDayNight.flag],
        ['Window', validation.ok ? (validation.valid ? 'matching' : 'mixed') : 'unknown'],
      ];
      for (const [label, value] of cells) {
        const cell = element(doc, 'td', value);
        cell.dataset.label = label;
        row.appendChild(cell);
      }
      tbody.appendChild(row);
    }
    $('plans-table').hidden = state.plans.length === 0;
    $('plans-count').textContent = String(state.plans.length);
    $('plans-csv').disabled = state.plans.length === 0;
    $('plans-json').disabled = state.plans.length === 0;
  }

  $('plan-add').addEventListener('click', () => {
    let from, to;
    try {
      from = parseGrid($('plan-grid-a').value);
      to = parseGrid($('plan-grid-b').value);
    } catch (error) {
      $('plans-error').hidden = false;
      $('plans-error').textContent = error.message;
      return;
    }
    const hours = Number($('plan-hour').value);
    const minutes = Number($('plan-minute').value);
    if (!Number.isInteger(hours) || !Number.isInteger(minutes) || hours < 0 || hours > 23 || minutes < 0 || minutes > 59) {
      $('plans-error').hidden = false;
      $('plans-error').textContent = 'UTC time must be two integer fields: hours 0-23, minutes 0-59.';
      return;
    }
    const result = buildSkedPlan({
      id: $('plan-id').value.trim(),
      band: $('plan-band').value.trim(),
      utcMinutes: hours * 60 + minutes,
      utcDate: $('plan-date').value.trim(),
      from, to
    });
    if (!result.ok) {
      $('plans-error').hidden = false;
      $('plans-error').textContent = result.reason;
      return;
    }
    if (state.plans.some(p => p.id === result.plan.id)) {
      $('plans-error').hidden = false;
      $('plans-error').textContent = 'A plan with this id already exists.';
      return;
    }
    $('plans-error').hidden = true;
    state.plans = [...state.plans, result.plan];
    render();
  });

  $('plans-csv').addEventListener('click', () => {
    const result = serializePlanCsv(state.plans);
    if (!result.ok) {
      $('plans-error').hidden = false;
      $('plans-error').textContent = result.reason;
      return;
    }
    const url = URL.createObjectURL(new Blob([result.csv], {type: 'text/csv;charset=utf-8'}));
    const link = doc.createElement('a');
    link.href = url;
    link.download = 'skedline-plans.csv';
    doc.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1200);
  });

  $('windows-suggest').addEventListener('click', () => {
    try {
      const from = parseGrid($('plan-grid-a').value);
      const to = parseGrid($('plan-grid-b').value);
      const result = suggestPlans({
        from, to,
        utcDate: $('plan-date').value.trim() || '2027-01-01',
        band: $('plan-band').value.trim() || '20m',
        stepMinutes: 60
      });
      if (!result.ok) {
        $('plans-error').hidden = false;
        $('plans-error').textContent = result.reason;
        return;
      }
      $('plans-error').hidden = true;
      const tbody = $('suggestions-table').querySelector('tbody');
      tbody.replaceChildren();
      for (const s of result.suggestions) {
        const row = doc.createElement('tr');
        const cells = [
          ['UTC slot', formatUtcSlot(s.utcMinutes)],
          ['Band', s.band],
          ['Distance', `${s.distanceKm.toFixed(1)} km`],
          ['Flag', s.flag],
        ];
        for (const [label, value] of cells) {
          const cell = doc.createElement('td');
          cell.textContent = String(value);
          cell.dataset.label = label;
          row.appendChild(cell);
        }
        tbody.appendChild(row);
      }
      $('suggestions-table').hidden = false;
    } catch (error) {
      $('plans-error').hidden = false;
      $('plans-error').textContent = error.message;
    }
  });

  $('plans-json').addEventListener('click', () => {
    const result = serializePlanJson(state.plans, {page: 'skedline-app'});
    if (!result.ok) {
      $('plans-error').hidden = false;
      $('plans-error').textContent = result.reason;
      return;
    }
    const url = URL.createObjectURL(new Blob([JSON.stringify(result.json, null, 2) + '\n'], {type: 'application/json'}));
    const link = doc.createElement('a');
    link.href = url;
    link.download = 'skedline-plans.json';
    doc.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1200);
  });

  $('plan-elevations').addEventListener('click', () => {
    try {
      const from = parseGrid($('plan-grid-a').value);
      const to = parseGrid($('plan-grid-b').value);
      const date = $('plan-date').value.trim() || '2027-01-01';
      const hours = Number($('plan-hour').value);
      const minutes = Number($('plan-minute').value);
      const utcMinutes = hours * 60 + minutes;
      const rows = planElevationRows(
        { utcDate: date, utcMinutes, fromDayNight: {flag: 'x'}, toDayNight: {flag: 'x'} },
        { from, to });
      if (!rows.ok) {
        $('plans-error').hidden = false;
        $('plans-error').textContent = rows.reason;
        return;
      }
      $('plans-error').hidden = true;
      const tbody = $('elevations-table').querySelector('tbody');
      tbody.replaceChildren();
      for (const row of rows.rows) {
        const tr = doc.createElement('tr');
        for (const [label, value] of [['Station', row.station], ['Grid', row.gridText],
             ['Elevation', row.elevationDeg.toFixed(2) + ' deg']]) {
          const cell = doc.createElement('td');
          cell.textContent = String(value);
          cell.dataset.label = label;
          tr.appendChild(cell);
        }
        tbody.appendChild(tr);
      }
      $('elevations-table').hidden = false;
    } catch (error) {
      $('plans-error').hidden = false;
      $('plans-error').textContent = error.message;
    }
  });

  $('plans-restore').addEventListener('click', () => {
    const id = $('plan-restore-id').value.trim();
    const result = restorePlan(state.plans, id);
    if (!result.ok) {
      $('plans-error').hidden = false;
      $('plans-error').textContent = result.reason;
      return;
    }
    $('plans-error').hidden = true;
    $('plan-id').value = result.plan.id;
    $('plan-band').value = result.plan.band;
    $('plan-date').value = result.plan.utcDate;
    $('plan-hour').value = String(Math.floor(result.plan.utcMinutes / 60));
    $('plan-minute').value = String(result.plan.utcMinutes % 60);
  });

  render();
  return {
    get plans() {
      return [...state.plans];
    },
    addPlanForTest(input) {
      const from = parseGrid(input.from);
      const to = parseGrid(input.to);
      const result = buildSkedPlan({...input, from, to});
      if (!result.ok) return result;
      state.plans = [...state.plans, result.plan];
      render();
      return result;
    }
  };
}


export function wireWindowsPanel(doc) {
  const $ = id => doc.getElementById(id);
  $('windows-calc').addEventListener('click', () => {
    try {
      const from = parseGrid($('plan-grid-a').value);
      const to = parseGrid($('plan-grid-b').value);
      const result = commonWindows({from, to, utcDate: $('plan-date').value.trim() || '2027-01-01'});
      if (!result.ok) {
        $('plans-error').hidden = false;
        $('plans-error').textContent = result.reason;
        return;
      }
      $('plans-error').hidden = true;
      const tbody = $('windows-table').querySelector('tbody');
      tbody.replaceChildren();
      for (const w of result.windows) {
        const row = doc.createElement('tr');
        const cells = [
          ['Flag', w.flag],
          ['UTC slots', w.slots.join(', ')],
          ['Slot count', String(w.slots.length)],
        ];
        for (const [label, value] of cells) {
          const cell = doc.createElement('td');
          cell.textContent = String(value);
          cell.dataset.label = label;
          row.appendChild(cell);
        }
        tbody.appendChild(row);
      }
      $('windows-table').hidden = false;
      $('windows-count').textContent = String(result.windows.length);
    } catch (error) {
      $('plans-error').hidden = false;
      $('plans-error').textContent = error.message;
    }
  });
}
