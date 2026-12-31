import {test} from 'node:test';
import assert from 'node:assert/strict';
import {formatUtcSlot, formatWindowRange} from './geo.mjs';

test('formatUtcSlot renders zero-padded HH:MM', () => {
  assert.equal(formatUtcSlot(0), '00:00');
  assert.equal(formatUtcSlot(600), '10:00');
  assert.equal(formatUtcSlot(1439), '23:59');
  assert.equal(formatUtcSlot(60), '01:00');
  assert.equal(formatUtcSlot(61), '01:01');
});

test('invalid minutes return an explicit marker, never a wrapped value', () => {
  assert.equal(formatUtcSlot(-1), '(invalid)');
  assert.equal(formatUtcSlot(1440), '(invalid)');
  assert.equal(formatUtcSlot(1.5), '(invalid)');
});

test('formatWindowRange renders start-end inclusive slots', () => {
  assert.equal(formatWindowRange(450, 480), '07:30-08:00');
  assert.equal(formatWindowRange(0, 60), '00:00-01:00');
});

test('reversed or invalid ranges rejected without coercion', () => {
  assert.equal(formatWindowRange(480, 450), '(invalid range)');
  assert.equal(formatWindowRange(-5, 60), '(invalid range)');
});
