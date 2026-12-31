import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseGrid, buildSkedPlan, serializeValidationJson} from './geo.mjs';

const a = parseGrid('JN58gx');
const b = parseGrid('IO91wm');

test('validation JSON pins the schema with per-plan validity', () => {
  const p1 = buildSkedPlan({band: '20m', utcMinutes: 600, from: a, to: b, utcDate: '2027-01-01', id: 'x'});
  const r = serializeValidationJson([p1.plan], {});
  assert.equal(r.ok, true, r.reason || '');
  assert.equal(r.json.schema, 'skedline.validation.1');
  assert.equal(r.json.validations.length, 1);
  assert.equal(r.json.validations[0].id, 'x');
  assert.equal(r.json.validations[0].valid, true);
  assert.equal(r.json.validations[0].flagA, 'day');
  assert.ok(r.json.limitations.some(l => /no propagation claim/i.test(l)));
});

test('rejects non-array input without coercion', () => {
  assert.equal(serializeValidationJson('nope', {}).ok, false);
});

test('the JSON survives a stringify round trip', () => {
  const p = buildSkedPlan({band: '40m', utcMinutes: 1200, from: a, to: b, utcDate: '2027-01-01', id: 'y'});
  const j = serializeValidationJson([p.plan], {}).json;
  assert.deepEqual(JSON.parse(JSON.stringify(j)), j);
});
