import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildDailySummaryText,
  clampPomodoroMinutes,
  getActiveHourlyHabit,
  getActivePriorityHabit,
  getLocalDateKey,
  parseTimeToMinutes,
  shouldAutoRolloverDay,
  sortHourlyHabits,
} from './habitsAndExport';
import { createDefaultCompass } from './anclaLogic';

test('getActivePriorityHabit shows only the first pending habit or allDone state', () => {
  const habits = [
    { id: '1', text: 'Agua', done: true },
    { id: '2', text: 'Movimiento', done: false },
    { id: '3', text: 'Lectura', done: false },
  ];
  const res = getActivePriorityHabit(habits);
  assert.equal(res.habit?.id, '2');
  assert.equal(res.doneCount, 1);
  assert.equal(res.totalCount, 3);
  assert.equal(res.allDone, false);

  const doneRes = getActivePriorityHabit(habits.map((h) => ({ ...h, done: true })));
  assert.equal(doneRes.allDone, true);
  assert.equal(doneRes.doneCount, 3);
});

test('getActiveHourlyHabit picks the due/current pending habit or next upcoming one', () => {
  const habits = [
    { id: 'h3', timeHHMM: '14:00', text: 'Comida', done: false },
    { id: 'h1', timeHHMM: '08:00', text: 'Luz', done: true },
    { id: 'h2', timeHHMM: '11:00', text: 'Pausa', done: false },
    { id: 'h4', timeHHMM: '20:00', text: 'Pantallas', done: false },
  ];

  // Sorted order check
  assert.deepEqual(
    sortHourlyHabits(habits).map((h) => h.id),
    ['h1', 'h2', 'h3', 'h4']
  );

  // At 06:30 -> upcoming pending is 11:00 (h2)
  assert.equal(getActiveHourlyHabit(habits, 6 * 60 + 30).habit?.id, 'h2');

  // At 10:45 (within 30 min of 11:00) -> h2
  assert.equal(getActiveHourlyHabit(habits, 10 * 60 + 45).habit?.id, 'h2');

  // At 15:00 -> latest due/past pending is 14:00 (h3)
  assert.equal(getActiveHourlyHabit(habits, 15 * 60).habit?.id, 'h3');
});

test('parseTimeToMinutes and getLocalDateKey handle normal values', () => {
  assert.equal(parseTimeToMinutes('08:30'), 510);
  assert.equal(parseTimeToMinutes('20:00'), 1200);
  assert.equal(getLocalDateKey(new Date(2026, 11, 18, 9, 5)), '2026-12-18');
});

test('shouldAutoRolloverDay detects day change accurately', () => {
  assert.equal(shouldAutoRolloverDay(null, '2026-12-18'), false);
  assert.equal(shouldAutoRolloverDay('2026-12-18', '2026-12-18'), false);
  assert.equal(shouldAutoRolloverDay('2026-12-17', '2026-12-18'), true);
});

test('clampPomodoroMinutes bounds duration between 1 and 120 minutes', () => {
  assert.equal(clampPomodoroMinutes(25), 25);
  assert.equal(clampPomodoroMinutes(0), 1);
  assert.equal(clampPomodoroMinutes(200), 120);
  assert.equal(clampPomodoroMinutes(NaN), 25);
});

test('buildDailySummaryText exports Spanish report with goals, habits, fasting, and notes', () => {
  const compass = createDefaultCompass();
  compass.objective = 'Entregar prototipo';
  compass.objectiveDone = true;

  const text = buildDailySummaryText({
    dateKey: '2026-12-18',
    compass,
    plan: { priority: 'Enfoque total', optional1: 'Leer', optional2: '' },
    fasting: { active: true, targetTimeHHMM: '12:00', targetTimestampMs: null },
    priorityHabits: [{ id: 'p1', text: 'Agua', done: true }],
    hourlyHabits: [{ id: 'h1', timeHHMM: '08:00', text: 'Luz', done: true }],
    notes: [
      {
        id: 'n1',
        text: 'Simplificar pantallas',
        sentAtISO: '2026-12-18T10:00:00.000Z',
        mailtoHref: 'mailto:a@b.com',
      },
    ],
  });

  assert.ok(text.includes('ANCLA — Resumen del día 2026-12-18'));
  assert.ok(text.includes('[x] Entregar prototipo'));
  assert.ok(text.includes('12:00 PM'));
  assert.ok(text.includes('[x] Agua'));
  assert.ok(text.includes('[x] 8:00 AM · Luz'));
  assert.ok(text.includes('Simplificar pantallas'));
});
