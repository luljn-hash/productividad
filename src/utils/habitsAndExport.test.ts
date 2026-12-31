import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_HOURLY_HABITS,
  DEFAULT_PRIORITY_HABITS,
  buildDailySummaryText,
  clampPomodoroMinutes,
  getActiveHourlyHabit,
  getActivePriorityHabit,
  getLocalDateKey,
  isLegacyDefaultHourlyHabits,
  isLegacyDefaultPriorityHabits,
  parseTimeToMinutes,
  movePriorityHabitByOffset,
  reorderPriorityHabits,
  sanitizePriorityHabits,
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

test('default habits include fundamentals, language swap, dance, and 8pm shower reminder', () => {
  assert.equal(DEFAULT_PRIORITY_HABITS.length, 9);
  assert.ok(DEFAULT_PRIORITY_HABITS.some((h) => h.text.includes('Cargar libro')));
  assert.ok(DEFAULT_PRIORITY_HABITS.some((h) => h.text.includes('Mover el cuerpo')));
  assert.ok(DEFAULT_PRIORITY_HABITS.some((h) => h.text.includes('Ocheando (15 minutos)')));

  assert.equal(DEFAULT_HOURLY_HABITS.length, 5);
  assert.ok(
    DEFAULT_HOURLY_HABITS.some((h) => h.text.includes('Cambiar insta por 5 minutos de idioma'))
  );
  assert.ok(DEFAULT_HOURLY_HABITS.some((h) => h.text.includes('Paso de baile (5 minutos)')));
  const showerHabit = DEFAULT_HOURLY_HABITS.find((h) => h.text.includes('Pensar en bañarme'));
  assert.ok(showerHabit);
  assert.equal(showerHabit?.timeHHMM, '20:00');
});

test('legacy default detection upgrades untouched old defaults without overwriting edits', () => {
  const oldPriority = [
    { id: 'ph-1', text: 'Hidratarme al despertar (un vaso de agua)', done: true },
    { id: 'ph-2', text: 'Avanzar 1 bloque de enfoque sin distracciones', done: false },
    { id: 'ph-3', text: 'Mover el cuerpo al menos 20 minutos', done: false },
    { id: 'ph-4', text: 'Caminar o respirar sin teléfono', done: false },
    { id: 'ph-5', text: 'Preparar un descanso tranquilo (7–8 h)', done: false },
  ];
  assert.equal(isLegacyDefaultPriorityHabits(oldPriority), true);
  assert.equal(
    isLegacyDefaultPriorityHabits([{ ...oldPriority[0], text: 'Personalizado' }, ...oldPriority.slice(1)]),
    false
  );
  assert.equal(isLegacyDefaultPriorityHabits(DEFAULT_PRIORITY_HABITS), false);

  const oldHourly = [
    { id: 'hh-1', timeHHMM: '08:00', text: 'Luz natural y agua fresca', done: false },
    { id: 'hh-2', timeHHMM: '11:00', text: 'Pausa visual y estirar hombros', done: true },
    { id: 'hh-3', timeHHMM: '14:00', text: 'Comida con calma, sin pantallas', done: false },
    { id: 'hh-4', timeHHMM: '17:00', text: 'Cierre ligero y revisar pendientes', done: false },
    { id: 'hh-5', timeHHMM: '20:00', text: 'Bajar luces y soltar el teléfono', done: false },
  ];
  assert.equal(isLegacyDefaultHourlyHabits(oldHourly), true);
  assert.equal(
    isLegacyDefaultHourlyHabits([{ ...oldHourly[0], timeHHMM: '09:00' }, ...oldHourly.slice(1)]),
    false
  );
  assert.equal(isLegacyDefaultHourlyHabits(DEFAULT_HOURLY_HABITS), false);
});

test('reorderPriorityHabits, movePriorityHabitByOffset, and sanitizePriorityHabits work cleanly', () => {
  const list = [
    { id: 'a', text: 'Primero', done: false },
    { id: 'b', text: 'Segundo', done: true },
    { id: 'c', text: 'Tercero', done: false },
  ];

  // Reorder forward
  assert.deepEqual(
    reorderPriorityHabits(list, 'a', 'c').map((h) => h.id),
    ['b', 'c', 'a']
  );
  // Reorder backward
  assert.deepEqual(
    reorderPriorityHabits(list, 'c', 'a').map((h) => h.id),
    ['c', 'a', 'b']
  );
  // Same or unknown ids leave order untouched
  assert.deepEqual(
    reorderPriorityHabits(list, 'b', 'b').map((h) => h.id),
    ['a', 'b', 'c']
  );
  assert.deepEqual(
    reorderPriorityHabits(list, 'missing', 'a').map((h) => h.id),
    ['a', 'b', 'c']
  );
  // Move by offset
  assert.deepEqual(
    movePriorityHabitByOffset(list, 'b', -1).map((h) => h.id),
    ['b', 'a', 'c']
  );
  assert.deepEqual(
    movePriorityHabitByOffset(list, 'a', -1).map((h) => h.id),
    ['a', 'b', 'c']
  );
  assert.deepEqual(
    movePriorityHabitByOffset(list, 'c', 1).map((h) => h.id),
    ['a', 'b', 'c']
  );
  // Original array not mutated
  assert.deepEqual(
    list.map((h) => h.id),
    ['a', 'b', 'c']
  );

  // Sanitize preserves IDs, deduplicates, trims, drops blanks, and parses Spanish booleans
  const clean = sanitizePriorityHabits([
    { id: 'ph-1', text: '  Agua fresca  ', done: 'Sí' },
    { id: 'ph-1', text: 'Duplicado', done: false },
    { id: '', text: 'Sin id', done: true },
    { id: 'blank', text: '   ', done: false },
  ]);
  assert.equal(clean.length, 3);
  assert.deepEqual(clean[0], { id: 'ph-1', text: 'Agua fresca', done: true });
  assert.equal(clean[1].id, 'ph-1-2');
  assert.equal(clean[2].id, 'ph-sheet-3');
  assert.equal(clean[2].done, true);
});


