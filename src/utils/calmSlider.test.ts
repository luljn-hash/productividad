import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_CALM_SLIDER_INDEX,
  DEFAULT_CALM_SLIDER_LEVELS,
  buildCalmSliderGradient,
  clampCalmSliderIndex,
  sanitizeCalmSliderLevels,
  sanitizeCalmSliderState,
} from './calmSlider';

test('default calm slider has 5 levels from red to blue with expected labels', () => {
  assert.equal(DEFAULT_CALM_SLIDER_LEVELS.length, 5);
  assert.deepEqual(
    DEFAULT_CALM_SLIDER_LEVELS.map((l) => l.label),
    [
      'Estrés total',
      'Desbordado',
      'Requiero parar',
      'Vamos bien',
      'Como al amanecer',
    ]
  );
  assert.equal(DEFAULT_CALM_SLIDER_INDEX, 3);
});

test('clampCalmSliderIndex bounds values safely to 0..4', () => {
  assert.equal(clampCalmSliderIndex(-2), 0);
  assert.equal(clampCalmSliderIndex(2.6), 3);
  assert.equal(clampCalmSliderIndex(99), 4);
  assert.equal(clampCalmSliderIndex(NaN), DEFAULT_CALM_SLIDER_INDEX);
});

test('sanitizeCalmSliderLevels preserves valid custom values and falls back on invalid inputs', () => {
  const cleaned = sanitizeCalmSliderLevels([
    { label: 'Al límite', color: '#AA0000' },
    { label: '   ', color: 'not-hex' },
    null,
  ]);
  assert.equal(cleaned.length, 5);
  assert.equal(cleaned[0].label, 'Al límite');
  assert.equal(cleaned[0].color, '#AA0000');
  assert.equal(cleaned[1].label, 'Desbordado');
  assert.equal(cleaned[1].color, DEFAULT_CALM_SLIDER_LEVELS[1].color);
  assert.equal(cleaned[4].label, 'Como al amanecer');
});

test('sanitizeCalmSliderState and buildCalmSliderGradient handle normal and malformed states', () => {
  const state = sanitizeCalmSliderState(
    {
      value: 4,
      dateKey: '2026-12-24',
      levels: DEFAULT_CALM_SLIDER_LEVELS,
    },
    '2026-12-24'
  );
  assert.equal(state.value, 4);
  assert.equal(state.levels.length, 5);

  const grad = buildCalmSliderGradient(state.levels);
  assert.match(grad, /^linear-gradient\(90deg,/);
  assert.ok(grad.includes('0%'));
  assert.ok(grad.includes('100%'));

  const fallback = sanitizeCalmSliderState(null, '2026-12-24');
  assert.equal(fallback.value, DEFAULT_CALM_SLIDER_INDEX);
  assert.equal(fallback.dateKey, '2026-12-24');
});
