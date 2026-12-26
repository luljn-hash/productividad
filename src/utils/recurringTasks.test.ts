import assert from 'node:assert/strict';
import test from 'node:test';
import { generateHalfHourSlots, PLANNER_TODAY_KEY } from './dayPlanner';
import {
  addRecurringTask,
  applyRecurringTasksToPlanner,
  formatRecurringDaysLabel,
  getWeekdayFromDateKey,
  isRecurringTaskDueOnDate,
  isRecurringTaskExpired,
  removeRecurringTask,
  sanitizeRecurringTasks,
  toggleRecurringTaskActive,
  updateRecurringTask,
} from './recurringTasks';

test('getWeekdayFromDateKey and formatRecurringDaysLabel handle local dates cleanly', () => {
  // 2026-12-24 is Thursday (4)
  assert.equal(getWeekdayFromDateKey('2026-12-24'), 4);
  assert.equal(getWeekdayFromDateKey('2026-12-27'), 0); // Sunday
  assert.equal(formatRecurringDaysLabel([1, 2, 3, 4, 5]), 'Lun–Vie');
  assert.equal(formatRecurringDaysLabel([0, 1, 2, 3, 4, 5, 6]), 'Todos los días');
  assert.equal(formatRecurringDaysLabel([6, 0]), 'Fines de semana');
  assert.equal(formatRecurringDaysLabel([1, 3, 5]), 'Lun, Mié, Vie');
});

test('isRecurringTaskDueOnDate respects active flag, weekdays, startDate, and endDate', () => {
  let tasks = addRecurringTask(
    [],
    {
      text: 'Revisar calendario',
      timeSlot: '09:00',
      mode: 'facil',
      daysOfWeek: [1, 4], // Mon, Thu
      startDate: '2026-12-20',
      endDate: '2026-12-31',
    },
    'rec-1'
  );
  assert.equal(isRecurringTaskDueOnDate(tasks[0], '2026-12-24'), true); // Thu
  assert.equal(isRecurringTaskDueOnDate(tasks[0], '2026-12-25'), false); // Fri
  assert.equal(isRecurringTaskDueOnDate(tasks[0], '2026-12-17'), false); // before start
  assert.equal(isRecurringTaskDueOnDate(tasks[0], '2027-01-04'), false); // expired
  assert.equal(isRecurringTaskExpired(tasks[0], '2027-01-04'), true);

  tasks = toggleRecurringTaskActive(tasks, 'rec-1');
  assert.equal(isRecurringTaskDueOnDate(tasks[0], '2026-12-24'), false);
  tasks = removeRecurringTask(tasks, 'rec-1');
  assert.equal(tasks.length, 0);
});

test('applyRecurringTasksToPlanner fills open slots, avoids duplicates, and never overwrites user tasks', () => {
  const slots = generateHalfHourSlots(6, 22);
  const tasks = sanitizeRecurringTasks([
    {
      id: 'r1',
      text: 'Inglés 20 min',
      timeSlot: '09:00',
      mode: 'focus',
      daysOfWeek: [4],
      active: true,
    },
    {
      id: 'r2',
      text: 'Estirar espalda',
      timeSlot: '09:00',
      mode: 're',
      daysOfWeek: [4],
      active: true,
    },
    {
      id: 'r3',
      text: 'Ya existente',
      timeSlot: '11:00',
      daysOfWeek: [4],
      active: true,
    },
    {
      id: 'r4',
      text: 'Expirada',
      timeSlot: '12:00',
      daysOfWeek: [4],
      endDate: '2026-12-23',
      active: true,
    },
    {
      id: 'r5',
      text: 'Abrir ventanas',
      timeSlot: PLANNER_TODAY_KEY,
      daysOfWeek: [4],
      active: true,
    },
  ]);

  const applied = applyRecurringTasksToPlanner(
    { '10:00': { text: 'ya existente', done: false } },
    tasks,
    '2026-12-24',
    slots
  );
  assert.equal(applied.addedCount, 3);
  assert.equal(applied.entries['09:00'].text, 'Inglés 20 min');
  assert.equal(applied.entries['09:00'].mode, 'focus');
  assert.equal(applied.entries['09:30'].text, 'Estirar espalda');
  assert.equal(applied.entries['10:00'].text, 'ya existente');
  assert.equal(applied.entries['11:00'], undefined);
  assert.equal(applied.entries['12:00'], undefined);
  assert.equal(applied.entries[PLANNER_TODAY_KEY].text, 'Abrir ventanas');

  // Re-applying on the same day adds 0 duplicates
  const second = applyRecurringTasksToPlanner(applied.entries, tasks, '2026-12-24', slots);
  assert.equal(second.addedCount, 0);
});

test('updateRecurringTask edits text, slot, mode, weekdays, and dates cleanly', () => {
  let tasks = addRecurringTask(
    [],
    {
      text: 'Leer',
      timeSlot: '08:00',
      mode: 'habitos',
      daysOfWeek: [1, 2, 3],
      endDate: '2026-12-31',
    },
    'rec-edit'
  );
  tasks = updateRecurringTask(tasks, 'rec-edit', {
    text: 'Leer 20 minutos',
    timeSlot: '21:00',
    mode: 're',
    hasModePatch: true,
    daysOfWeek: [1, 3, 5],
    startDate: '2026-12-26',
    endDate: '',
  });
  assert.equal(tasks[0].text, 'Leer 20 minutos');
  assert.equal(tasks[0].timeSlot, '21:00');
  assert.equal(tasks[0].mode, 're');
  assert.deepEqual(tasks[0].daysOfWeek, [1, 3, 5]);
  assert.equal(tasks[0].startDate, '2026-12-26');
  assert.equal(tasks[0].endDate, undefined);

  // Clearing mode works when hasModePatch is true
  tasks = updateRecurringTask(tasks, 'rec-edit', {
    mode: undefined,
    hasModePatch: true,
  });
  assert.equal(tasks[0].mode, undefined);
});

