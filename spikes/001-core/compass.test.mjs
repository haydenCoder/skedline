import {test} from 'node:test';
import assert from 'node:assert/strict';
import {compassPoint} from './geo.mjs';

test('the 8-point compass rose maps bearing ranges to labels', () => {
  assert.equal(compassPoint(0), 'N');
  assert.equal(compassPoint(45), 'NE');
  assert.equal(compassPoint(90), 'E');
  assert.equal(compassPoint(135), 'SE');
  assert.equal(compassPoint(180), 'S');
  assert.equal(compassPoint(225), 'SW');
  assert.equal(compassPoint(270), 'W');
  assert.equal(compassPoint(315), 'NW');
  assert.equal(compassPoint(350), 'N');
});

test('negative and over-360 bearings normalize first', () => {
  assert.equal(compassPoint(-90), 'W');
  assert.equal(compassPoint(405), 'NE');
});

test('non-finite input rejected without coercion', () => {
  assert.equal(compassPoint(NaN), '(invalid)');
  assert.equal(compassPoint(null), '(invalid)');
  assert.equal(compassPoint(undefined), '(invalid)');
});
