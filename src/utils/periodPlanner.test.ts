import assert from 'node:assert/strict';
import test from 'node:test';
import {
  addMatrixGroup,
  addMatrixRow,
  addMonthPriority,
  addTaskForDate,
  createEmptyPeriodPlannerState,
  formatWeekRangeTitle,
  getDaysInMonthDescriptors,
  getMonthCalendarCells,
  getMondayOfWeek,
  getWeekDays,
  removeMatrixGroup,
  removeMatrixRow,
  removeMonthPriority,
  removeTaskForDate,
  sanitizePeriodPlannerState,
  setMatrixCellValue,
  setPreferredMonthlyView,
  toggleMonthPriority,
  toggleTaskForDate,
  updateMatrixGroup,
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
  assert.ok(clean.matrix && clean.matrix.groups.length >= 1);
  assert.equal(clean.preferredMonthlyView, 'calendar');
});

test('monthly matrix descriptors and group/row/cell CRUD work cleanly', () => {
  const days = getDaysInMonthDescriptors(2026, 11);
  assert.equal(days.length, 31);
  assert.equal(days[0].dateKey, '2026-12-01');
  assert.equal(days[30].dateKey, '2026-12-31');

  let state = createEmptyPeriodPlannerState();
  state = setPreferredMonthlyView(state, 'matrix');
  assert.equal(state.preferredMonthlyView, 'matrix');

  state = addMatrixGroup(state, '🇧🇷', 'UBERBAU', 'lavender', 'grp-u');
  const grp = state.matrix!.groups.find((g) => g.id === 'grp-u');
  assert.ok(grp);
  const firstRowId = grp!.rows[0].id;

  state = setMatrixCellValue(state, 'grp-u', firstRowId, 'asap', 'SUBIR DIAGRAMAS');
  state = setMatrixCellValue(state, 'grp-u', firstRowId, '2026-12-23', 'Revisar');
  state = setMatrixCellValue(state, 'grp-u', firstRowId, 'bad-key', 'Ignored');
  assert.equal(
    state.matrix!.groups.find((g) => g.id === 'grp-u')!.rows[0].cells.asap,
    'SUBIR DIAGRAMAS'
  );
  assert.equal(
    state.matrix!.groups.find((g) => g.id === 'grp-u')!.rows[0].cells['bad-key'],
    undefined
  );

  state = updateMatrixGroup(state, 'grp-u', { label: 'UBERBAU BR' });
  assert.equal(
    state.matrix!.groups.find((g) => g.id === 'grp-u')!.label,
    'UBERBAU BR'
  );

  state = addMatrixRow(state, 'grp-u', 'row-u2');
  assert.equal(state.matrix!.groups.find((g) => g.id === 'grp-u')!.rows.length, 2);
  state = removeMatrixRow(state, 'grp-u', 'row-u2');
  assert.equal(state.matrix!.groups.find((g) => g.id === 'grp-u')!.rows.length, 1);

  const sanitized = sanitizePeriodPlannerState(state);
  assert.equal(sanitized.preferredMonthlyView, 'matrix');
  assert.equal(
    sanitized.matrix!.groups.find((g) => g.id === 'grp-u')!.rows[0].cells['2026-12-23'],
    'Revisar'
  );

  state = removeMatrixGroup(state, 'grp-u');
  assert.equal(state.matrix!.groups.find((g) => g.id === 'grp-u'), undefined);
});
