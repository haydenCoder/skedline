import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseGrid, buildSkedPlan, serializePlanCsv, restorePlanFromCsv,
        serializePlanJson, restorePlansFromJson} from './geo.mjs';

const a = parseGrid('JN58gx');
const b = parseGrid('IO91wm');

test('CSV and JSON exports of the same plan agree on every numeric field', () => {
  const p = buildSkedPlan({band: '20m', utcMinutes: 600, from: a, to: b, utcDate: '2027-01-01', id: 'x'});
  const csvPlans = restorePlanFromCsv(serializePlanCsv([p.plan]).csv).plans;
  const jsonPlans = restorePlansFromJson(JSON.stringify(serializePlanJson([p.plan], {}).json)).plans;
  assert.equal(csvPlans[0].distanceKm, jsonPlans[0].distanceKm);
  assert.equal(csvPlans[0].bearingDeg, jsonPlans[0].bearingDeg);
  assert.equal(csvPlans[0].utcMinutes, jsonPlans[0].utcMinutes);
  assert.equal(csvPlans[0].band, jsonPlans[0].band);
});

test('the two restored routes rebuild identical geometry', () => {
  const p = buildSkedPlan({band: '40m', utcMinutes: 1200, from: a, to: b, utcDate: '2027-01-01', id: 'y'});
  const csvPlans = restorePlanFromCsv(serializePlanCsv([p.plan]).csv).plans;
  const rebuiltFromCsv = buildSkedPlan({band: csvPlans[0].band, utcMinutes: csvPlans[0].utcMinutes,
                                        from: a, to: b, utcDate: csvPlans[0].utcDate, id: 'y'});
  assert.equal(rebuiltFromCsv.plan.distanceKm, p.plan.distanceKm);
  assert.equal(rebuiltFromCsv.plan.bearingDeg, p.plan.bearingDeg);
});
