import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CALM_REMINDER_INTERVAL_MS,
  DEFAULT_CALM_SLIDER_INDEX,
  DEFAULT_CALM_SLIDER_LEVELS,
  buildCalmSliderGradient,
  clampCalmSliderIndex,
  createDefaultCalmSliderState,
  getCalmSliderDaySummary,
  getCalmSliderRecentDayAverages,
  isCalmSliderOverdue,
  recordCalmSliderEntry,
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

test('recordCalmSliderEntry computes daily average score, focus counts, and 1-hour overdue reminder', () => {
  const t0 = Date.UTC(2026, 11, 24, 15, 0, 0);
  let state = createDefaultCalmSliderState('2026-12-24');

  // Empty today -> overdue immediately so the circle invites an initial reading
  assert.equal(isCalmSliderOverdue(state, '2026-12-24', t0), true);
  assert.equal(getCalmSliderDaySummary(state, '2026-12-24').averageScore, null);

  state = { ...state, value: 4, focusState: 'enfoque' };
  state = recordCalmSliderEntry(state, '2026-12-24', t0);
  assert.equal(isCalmSliderOverdue(state, '2026-12-24', t0 + 30 * 60 * 1000), false);
  assert.equal(
    isCalmSliderOverdue(state, '2026-12-24', t0 + CALM_REMINDER_INTERVAL_MS),
    true
  );

  // Record a second lower reading while apagado; slider value stays at 2
  state = { ...state, value: 2, focusState: 'apagado' };
  state = recordCalmSliderEntry(state, '2026-12-24', t0 + CALM_REMINDER_INTERVAL_MS + 1000);
  assert.equal(state.value, 2);
  assert.equal(
    isCalmSliderOverdue(state, '2026-12-24', t0 + CALM_REMINDER_INTERVAL_MS + 5000),
    false
  );

  const summary = getCalmSliderDaySummary(state, '2026-12-24');
  assert.equal(summary.count, 2);
  // Scores are (4+1)=5 and (2+1)=3 -> avg 4.0
  assert.equal(summary.averageScore, 4);
  assert.equal(summary.averageIndex, 3);
  assert.equal(summary.averageLevel?.label, 'Vamos bien');
  assert.equal(summary.enfoqueCount, 1);
  assert.equal(summary.apagadoCount, 1);
});

test('sanitizeCalmSliderState, recent averages, and buildCalmSliderGradient handle normal and malformed states', () => {
  const t1 = Date.UTC(2026, 11, 23, 14, 0, 0);
  const t2 = Date.UTC(2026, 11, 24, 14, 0, 0);
  const state = sanitizeCalmSliderState(
    {
      value: 4,
      dateKey: '2026-12-24',
      focusState: 'apagado',
      levels: DEFAULT_CALM_SLIDER_LEVELS,
      entries: [
        { id: 'a', dateKey: '2026-12-23', timestampMs: t1, value: 1, focusState: 'apagado' },
        { id: 'b', dateKey: '2026-12-24', timestampMs: t2, value: 4, focusState: 'enfoque' },
        { id: 'bad', dateKey: 'invalid', timestampMs: 0, value: 2 },
      ],
    },
    '2026-12-24'
  );
  assert.equal(state.value, 4);
  assert.equal(state.focusState, 'apagado');
  assert.equal(state.entries.length, 2);

  const recent = getCalmSliderRecentDayAverages(state, 7);
  assert.equal(recent.length, 2);
  assert.equal(recent[0].averageScore, 2);
  assert.equal(recent[1].averageScore, 5);

  const grad = buildCalmSliderGradient(state.levels);
  assert.match(grad, /^linear-gradient\(90deg,/);
  assert.ok(grad.includes('0%'));
  assert.ok(grad.includes('100%'));

  const fallback = sanitizeCalmSliderState(null, '2026-12-24');
  assert.equal(fallback.value, DEFAULT_CALM_SLIDER_INDEX);
  assert.equal(fallback.focusState, 'enfoque');
  assert.deepEqual(fallback.entries, []);
});
