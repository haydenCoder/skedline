import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseGrid, buildSkedPlan, planElevationRows} from './geo.mjs';

const a = parseGrid('JN58gx');
const b = parseGrid('IO91wm');

test('planElevationRows returns both stations elevations at the plan slot', () => {
  const p = buildSkedPlan({band: '20m', utcMinutes: 600, from: a, to: b, utcDate: '2027-01-01', id: 'x'});
  const r = planElevationRows(p.plan, { from: a, to: b });
  assert.equal(r.ok, true, r.reason || '');
  assert.equal(r.rows.length, 2);
  const rowA = r.rows.find(x => x.station === 'A');
  const rowB = r.rows.find(x => x.station === 'B');
  assert.ok(Number.isFinite(rowA.elevationDeg), 'A elevation finite');
  assert.ok(Number.isFinite(rowB.elevationDeg), 'B elevation finite');
  assert.equal(rowA.utcDate, '2027-01-01');
  assert.equal(rowA.utcMinutes, 600);
});

test('missing grids rejected without coercion', () => {
  const p = buildSkedPlan({band: '20m', utcMinutes: 600, from: a, to: b, utcDate: '2027-01-01', id: 'x'});
  assert.equal(planElevationRows(p.plan, {}).ok, false);
  assert.equal(planElevationRows(null, { from: a, to: b }).ok, false);
});
