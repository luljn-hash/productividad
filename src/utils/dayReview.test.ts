import assert from 'node:assert/strict';
import test from 'node:test';
import {
  addDayReviewQuestion,
  computeAverageScore,
  createDefaultDayReviewState,
  getDayReviewValuesForDate,
  getPreviousDateKey,
  getSortedDayReviewHistory,
  removeDayReviewQuestion,
  resetDayReviewQuestions,
  rolloverDayReviewState,
  sanitizeDayReviewState,
  updateDayReviewQuestionLabel,
  updateDayReviewValue,
  updateDayReviewValueForDate,
} from './dayReview';

test('default day review contains the 5 requested questions', () => {
  const state = createDefaultDayReviewState('2026-12-21');
  assert.equal(state.questions.length, 5);
  assert.deepEqual(
    state.questions.map((q) => q.label),
    [
      'Regulación / enfoque',
      'Apego a lista',
      'Sentido de avance',
      'Fuera de mi cabeza',
      'Conexión bonita',
    ]
  );
  assert.equal(state.hasTodayChanges, false);
  assert.equal(state.todayValues.regulacion, 3);
});

test('updating a slider clamps value to 0..5 and immediately stores today snapshot', () => {
  let state = createDefaultDayReviewState('2026-12-21');
  state = updateDayReviewValue(
    state,
    'regulacion',
    4,
    '2026-12-21',
    '2026-12-21T20:00:00.000Z'
  );
  state = updateDayReviewValue(
    state,
    'conexion',
    14,
    '2026-12-21',
    '2026-12-21T21:00:00.000Z'
  );

  assert.equal(state.hasTodayChanges, true);
  assert.equal(state.todayValues.regulacion, 4);
  assert.equal(state.todayValues.conexion, 5);

  const saved = state.history['2026-12-21'];
  assert.ok(saved);
  assert.equal(saved.values.regulacion, 4);
  assert.equal(saved.values.conexion, 5);
  assert.equal(saved.labels.regulacion, 'Regulación / enfoque');
  assert.equal(saved.updatedAtISO, '2026-12-21T21:00:00.000Z');
});

test('day rollover commits previous day final values and resets today sliders', () => {
  let state = createDefaultDayReviewState('2026-12-21');
  state = updateDayReviewValue(
    state,
    'avance',
    4,
    '2026-12-21',
    '2026-12-21T22:00:00.000Z'
  );

  const rolled = rolloverDayReviewState(
    state,
    '2026-12-22',
    '2026-12-22T07:00:00.000Z'
  );

  assert.equal(rolled.activeDateKey, '2026-12-22');
  assert.equal(rolled.hasTodayChanges, false);
  assert.equal(rolled.todayValues.avance, 3);
  assert.equal(rolled.history['2026-12-21'].values.avance, 4);
});

test('sanitizeDayReviewState rolls over stale date, clamps legacy >5 scores, and ignores invalid history', () => {
  const raw = {
    activeDateKey: '2026-12-20',
    hasTodayChanges: true,
    questions: [{ id: 'a', label: 'Energía' }],
    todayValues: { a: 7 },
    history: {
      '2026-12-19': { dateKey: '2026-12-19', values: { a: 9 }, labels: { a: 'Energía' } },
      bad: { dateKey: 'bad', values: { a: 2 } },
    },
  };
  const next = sanitizeDayReviewState(
    raw,
    '2026-12-21',
    '2026-12-21T08:00:00.000Z'
  );
  assert.equal(next.activeDateKey, '2026-12-21');
  assert.equal(next.hasTodayChanges, false);
  assert.equal(next.todayValues.a, 3);
  assert.equal(next.history['2026-12-20'].values.a, 5);
  assert.equal(next.history['2026-12-19'].values.a, 5);
  assert.equal(next.history['2026-12-20'].labels.a, 'Energía');
  assert.equal(next.history.bad, undefined);
});

test('configure actions edit, add, remove, and reset questions safely', () => {
  let state = createDefaultDayReviewState('2026-12-21');
  state = updateDayReviewQuestionLabel(state, 'apego', 'Disciplina suave');
  assert.equal(
    state.questions.find((q) => q.id === 'apego')?.label,
    'Disciplina suave'
  );

  state = addDayReviewQuestion(state, 'Descanso', 'descanso');
  assert.equal(state.questions.length, 6);
  assert.equal(state.todayValues.descanso, 3);

  state = removeDayReviewQuestion(state, 'descanso');
  assert.equal(state.questions.length, 5);
  assert.equal(state.todayValues.descanso, undefined);

  // Prevent removing the last remaining question
  let single = createDefaultDayReviewState('2026-12-21');
  for (const q of [...single.questions]) {
    single = removeDayReviewQuestion(single, q.id);
  }
  assert.equal(single.questions.length, 1);

  state = resetDayReviewQuestions(state);
  assert.equal(
    state.questions.find((q) => q.id === 'apego')?.label,
    'Apego a lista'
  );
});

test('average and sorted history helpers order newest first', () => {
  assert.equal(computeAverageScore({ a: 5, b: 3, c: 4 }), 4);
  const sorted = getSortedDayReviewHistory({
    '2026-12-19': {
      dateKey: '2026-12-19',
      values: { a: 2 },
      labels: { a: 'A' },
      updatedAtISO: '2026-12-19T22:00:00.000Z',
    },
    '2026-12-21': {
      dateKey: '2026-12-21',
      values: { a: 5 },
      labels: { a: 'A' },
      updatedAtISO: '2026-12-21T22:00:00.000Z',
    },
  });
  assert.deepEqual(
    sorted.map((e) => e.dateKey),
    ['2026-12-21', '2026-12-19']
  );
});

test('getPreviousDateKey handles month and year boundaries in local calendar', () => {
  assert.equal(getPreviousDateKey('2026-12-22'), '2026-12-21');
  assert.equal(getPreviousDateKey('2026-03-01'), '2026-02-28');
  assert.equal(getPreviousDateKey('2026-01-01'), '2025-12-31');
});

test('updateDayReviewValueForDate updates yesterday without modifying today', () => {
  let state = createDefaultDayReviewState('2026-12-22');
  state = updateDayReviewValue(
    state,
    'regulacion',
    4,
    '2026-12-22',
    '2026-12-22T09:00:00.000Z'
  );

  const yesterday = getPreviousDateKey('2026-12-22');
  assert.equal(getDayReviewValuesForDate(state, yesterday, '2026-12-22').hasSaved, false);

  state = updateDayReviewValueForDate(
    state,
    yesterday,
    'conexion',
    5,
    '2026-12-22',
    '2026-12-22T09:05:00.000Z'
  );

  assert.equal(state.todayValues.regulacion, 4);
  assert.equal(state.todayValues.conexion, 3);
  assert.equal(state.hasTodayChanges, true);

  const yesterdaySnapshot = getDayReviewValuesForDate(state, yesterday, '2026-12-22');
  assert.equal(yesterdaySnapshot.hasSaved, true);
  assert.equal(yesterdaySnapshot.values.conexion, 5);
  assert.equal(yesterdaySnapshot.values.regulacion, 3);
  assert.equal(state.history[yesterday].labels.conexion, 'Conexión bonita');
});

