import assert from 'node:assert/strict';
import test from 'node:test';
import {
  EVENING_REMINDER_MESSAGE,
  PLANNER_TODAY_KEY,
  PLANNER_TOMORROW_KEY,
  countPlannerEntries,
  formatPlannerEntriesForExport,
  generateHalfHourSlots,
  getCurrentHalfHourKey,
  getTimeOverrideMinutesFromSearch,
  pushPlannerForward30Min,
  reorderPlannerRows,
  rolloverPlannerForNewDay,
  shouldShowEveningReminder,
} from './dayPlanner';

test('generateHalfHourSlots generates 6 AM to 10 PM inclusive and full 24h cleanly', () => {
  const daySlots = generateHalfHourSlots(6, 22);
  assert.equal(daySlots[0], '06:00');
  assert.equal(daySlots[1], '06:30');
  assert.equal(daySlots[daySlots.length - 1], '22:00');
  assert.equal(daySlots.length, 33);

  const fullSlots = generateHalfHourSlots(0, 23);
  assert.equal(fullSlots[0], '00:00');
  assert.equal(fullSlots[fullSlots.length - 1], '23:30');
  assert.equal(fullSlots.length, 48);
});

test('getCurrentHalfHourKey snaps minutes down to :00 or :30', () => {
  assert.equal(getCurrentHalfHourKey(9 * 60 + 12), '09:00');
  assert.equal(getCurrentHalfHourKey(9 * 60 + 42), '09:30');
  assert.equal(getCurrentHalfHourKey(16 * 60), '16:00');
  assert.equal(getCurrentHalfHourKey(23 * 60 + 59), '23:30');
});

test('shouldShowEveningReminder activates strictly at 4:00 PM (16:00) and later', () => {
  assert.equal(shouldShowEveningReminder(15 * 60 + 59), false);
  assert.equal(shouldShowEveningReminder(16 * 60), true);
  assert.equal(shouldShowEveningReminder(21 * 60 + 30), true);
  assert.equal(
    EVENING_REMINDER_MESSAGE,
    'El objetivo es estar listo mañana temprano.'
  );
});

test('getTimeOverrideMinutesFromSearch parses valid hour and timeHHMM params', () => {
  assert.equal(getTimeOverrideMinutesFromSearch('?hour=16'), 16 * 60);
  assert.equal(getTimeOverrideMinutesFromSearch('?timeHHMM=14:30'), 14 * 60 + 30);
  assert.equal(getTimeOverrideMinutesFromSearch('?hour=25'), null);
  assert.equal(getTimeOverrideMinutesFromSearch(''), null);
});

test('countPlannerEntries and formatPlannerEntriesForExport summarize Para hoy, slots, and Mañana', () => {
  const entries = {
    [PLANNER_TODAY_KEY]: { text: 'De ayer', done: false },
    '14:30': { text: 'Revisar notas', done: false },
    '08:00': { text: 'Planificar mañana', done: true },
    '10:00': { text: '   ', done: false },
    [PLANNER_TOMORROW_KEY]: { text: 'Llevar libro', done: false },
  };
  assert.deepEqual(countPlannerEntries(entries), { filled: 4, done: 1 });
  assert.deepEqual(formatPlannerEntriesForExport(entries), [
    '[ ] Para hoy · De ayer',
    '[x] 8:00 AM · Planificar mañana',
    '[ ] 2:30 PM · Revisar notas',
    '[ ] Mañana · Llevar libro',
  ]);
});

test('pushPlannerForward30Min shifts tasks from current slot onward and overflows into Mañana', () => {
  const slots = ['19:00', '19:30', '20:00'];
  const entries = {
    '18:30': { text: 'Antes de ahora', done: true },
    '19:00': { text: 'Cena', done: false },
    '19:30': { text: 'Leer', done: false },
    '20:00': { text: 'Preparar ropa', done: false },
  };

  const pushed = pushPlannerForward30Min(entries, slots, '19:00');
  assert.equal(pushed.overflowedToTomorrow, true);
  assert.equal(pushed.movedCount, 3);
  assert.equal(pushed.entries['18:30'].text, 'Antes de ahora');
  assert.equal(pushed.entries['19:00'], undefined);
  assert.equal(pushed.entries['19:30'].text, 'Cena');
  assert.equal(pushed.entries['20:00'].text, 'Leer');
  assert.equal(pushed.entries[PLANNER_TOMORROW_KEY].text, 'Preparar ropa');

  // Overflow appends instead of overwriting existing Mañana text
  const pushedAgain = pushPlannerForward30Min(pushed.entries, slots, '19:30');
  assert.equal(
    pushedAgain.entries[PLANNER_TOMORROW_KEY].text,
    'Preparar ropa · Leer'
  );
});

test('rolloverPlannerForNewDay moves Mañana to Para hoy and clears slots', () => {
  const rolled = rolloverPlannerForNewDay({
    [PLANNER_TODAY_KEY]: { text: 'Viejo pendiente', done: true },
    '10:00': { text: 'Tarea de hoy', done: false },
    [PLANNER_TOMORROW_KEY]: { text: 'Traer cargador · Leer 10 min', done: false },
  });
  assert.deepEqual(rolled, {
    [PLANNER_TODAY_KEY]: { text: 'Traer cargador · Leer 10 min', done: false },
  });

  assert.deepEqual(rolloverPlannerForNewDay({ '10:00': { text: 'Solo hoy', done: true } }), {});
});

test('reorderPlannerRows reorders entries cleanly on drag-and-drop without losing tasks', () => {
  const orderedKeys = [PLANNER_TODAY_KEY, '08:00', '08:30', '09:00', PLANNER_TOMORROW_KEY];
  const entries = {
    '08:00': { text: 'A', done: false },
    '08:30': { text: 'B', done: false },
    '09:00': { text: 'C', done: false },
  };
  const down = reorderPlannerRows(entries, orderedKeys, '08:00', '09:00');
  assert.equal(down['08:00'].text, 'B');
  assert.equal(down['08:30'].text, 'C');
  assert.equal(down['09:00'].text, 'A');

  const toToday = reorderPlannerRows(down, orderedKeys, '09:00', PLANNER_TODAY_KEY);
  assert.equal(toToday[PLANNER_TODAY_KEY].text, 'A');
  assert.equal(toToday['08:00'], undefined);
  assert.equal(toToday['08:30'].text, 'B');
  assert.equal(toToday['09:00'].text, 'C');
});
