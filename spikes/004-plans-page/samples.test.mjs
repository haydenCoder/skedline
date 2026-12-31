import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {restorePlanFromCsv} from '../001-core/geo.mjs';

test('the committed plan fixture restores deterministically', () => {
  const csv = readFileSync(new URL('../../samples/demo-plans.csv', import.meta.url), 'utf8');
  const r = restorePlanFromCsv(csv);
  assert.equal(r.ok, true, r.reason || '');
  assert.equal(r.plans.length, 2);
  assert.equal(r.plans[0].id, 'sked-1');
  assert.equal(r.plans[0].distanceKm, 808.455);
  assert.equal(r.plans[0].fromDayNight, 'day');
  assert.equal(r.plans[1].utcMinutes, 1200);
});
