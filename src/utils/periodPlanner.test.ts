import assert from 'node:assert/strict';
import test from 'node:test';
import {
  addMonthPriority,
  addTaskForDate,
  createEmptyPeriodPlannerState,
  formatWeekRangeTitle,
  getMonthCalendarCells,
  getMondayOfWeek,
  getWeekDays,
  removeMonthPriority,
  removeTaskForDate,
  sanitizePeriodPlannerState,
  toggleMonthPriority,
  toggleTaskForDate,
} from './periodPlanner';

test('getMondayOfWeek and getWeekDays return Monday-Sunday in local calendar', () => {
  // Dec 22, 2026 is a Tuesday
  const tuesday = new Date(2026, 11, 22);
  const monday = getMondayOfWeek(tuesday);
  assert.equal(monday.getFullYear(), 2026);
  assert.equal(monday.getMonth(), 11);
  assert.equal(monday.getDate(), 21);

  const days = getWeekDays(tuesday);
  assert.equal(days.length, 7);
  assert.equal(days[0].dateKey, '2026-12-21');
  assert.equal(days[0].weekdayFull, 'Lunes');
  assert.equal(days[6].dateKey, '2026-12-27');
  assert.equal(days[6].weekdayFull, 'Domingo');
  assert.equal(formatWeekRangeTitle(days), '21 – 27 dic');

  // Sunday rolls back to same week's Monday
  const sunday = new Date(2026, 11, 27);
  assert.equal(getWeekDays(sunday)[0].dateKey, '2026-12-21');
});

test('getMonthCalendarCells builds complete Monday-aligned grid for December 2026', () => {
  const cells = getMonthCalendarCells(2026, 11);
  assert.equal(cells.length % 7, 0);
  // Dec 1, 2026 is Tuesday -> index 1
  assert.equal(cells[0].inCurrentMonth, false);
  assert.equal(cells[0].dateKey, '2026-11-30');
  assert.equal(cells[1].inCurrentMonth, true);
  assert.equal(cells[1].dateKey, '2026-12-01');
  const dec31 = cells.find((c) => c.dateKey === '2026-12-31');
  assert.ok(dec31?.inCurrentMonth);
});

test('task and month priority CRUD work cleanly and prune empty keys', () => {
  let state = createEmptyPeriodPlannerState();
  state = addTaskForDate(state, '2026-12-22', 'Preparar presentación', 't1');
  assert.equal(state.byDate['2026-12-22'].length, 1);

  state = toggleTaskForDate(state, '2026-12-22', 't1');
  assert.equal(state.byDate['2026-12-22'][0].done, true);

  state = removeTaskForDate(state, '2026-12-22', 't1');
  assert.equal(state.byDate['2026-12-22'], undefined);

  state = addMonthPriority(state, '2026-12', 'Cerrar proyectos clave', 'm1');
  state = toggleMonthPriority(state, '2026-12', 'm1');
  assert.equal(state.monthPriorities['2026-12'][0].done, true);
  state = removeMonthPriority(state, '2026-12', 'm1');
  assert.equal(state.monthPriorities['2026-12'], undefined);
});

test('sanitizePeriodPlannerState discards invalid keys and malformed entries', () => {
  const clean = sanitizePeriodPlannerState({
    byDate: {
      '2026-12-22': [{ id: 'a', text: 'Ok', done: false }, { bad: true }],
      'bad-date': [{ id: 'b', text: 'Drop', done: false }],
    },
    monthPriorities: {
      '2026-12': [{ id: 'm', text: 'Meta', done: true }],
      '2026': [{ id: 'x', text: 'Drop', done: false }],
    },
  });
  assert.equal(clean.byDate['2026-12-22'].length, 1);
  assert.equal(clean.byDate['bad-date'], undefined);
  assert.equal(clean.monthPriorities['2026-12'].length, 1);
  assert.equal(clean.monthPriorities['2026'], undefined);
});
