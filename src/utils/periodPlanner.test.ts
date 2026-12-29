import assert from 'node:assert/strict';
import test from 'node:test';
import {
  addMatrixBacklogItem,
  addMatrixGroup,
  addMatrixRow,
  addMonthPriority,
  addTaskForDate,
  applySheetAreaTaskRowsToMatrix,
  collectTasksForDate,
  createEmptyPeriodPlannerState,
  findDefaultMatrixGroupForMode,
  flattenMatrixBacklogsForSheet,
  formatMonthSpanTitle,
  formatWeekRangeTitle,
  scheduleTaskOnDateAndMatrix,
  getDaysInMonthDescriptors,
  getMonthCalendarCells,
  getMondayOfWeek,
  getMultiMonthDescriptors,
  getWeekDays,
  isMatrixRowEmpty,
  moveMatrixCell,
  moveMatrixGroup,
  moveMatrixRow,
  normalizeMatrixGroupRows,
  placeMatrixBacklogItemInCell,
  removeMatrixBacklogItem,
  removeMatrixGroup,
  removeMatrixRow,
  removeMonthPriority,
  removeTaskForDate,
  sanitizePeriodPlannerState,
  setDailyObjective,
  setMatrixCellMode,
  setMatrixCellValue,
  setPreferredMonthlyView,
  setTaskModeForDate,
  toggleMatrixBacklogItem,
  toggleMonthPriority,
  toggleTaskForDate,
  updateMatrixBacklogItem,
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
  assert.equal(clean.preferredMonthlyView, 'matrix');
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

  // Auto-spacer invariant: filling the sole row spawns an empty row right below
  assert.equal(state.matrix!.groups.find((g) => g.id === 'grp-u')!.rows.length, 2);
  assert.equal(
    isMatrixRowEmpty(state.matrix!.groups.find((g) => g.id === 'grp-u')!.rows[1]),
    true
  );

  // Adding an extra empty row collapses duplicates to a single empty row
  state = addMatrixRow(state, 'grp-u', 'row-u2');
  assert.equal(state.matrix!.groups.find((g) => g.id === 'grp-u')!.rows.length, 2);

  // Filling the trailing empty row spawns a new empty row below (active, empty, active, empty)
  const spacerId = state.matrix!.groups.find((g) => g.id === 'grp-u')!.rows[1].id;
  state = setMatrixCellValue(state, 'grp-u', spacerId, 'asap', 'SEGUNDA TAREA');
  const rowsAfterSecond = state.matrix!.groups.find((g) => g.id === 'grp-u')!.rows;
  assert.equal(rowsAfterSecond.length, 4);
  assert.equal(rowsAfterSecond[0].cells.asap, 'SUBIR DIAGRAMAS');
  assert.equal(isMatrixRowEmpty(rowsAfterSecond[1]), true);
  assert.equal(rowsAfterSecond[2].cells.asap, 'SEGUNDA TAREA');
  assert.equal(isMatrixRowEmpty(rowsAfterSecond[3]), true);

  // Reorder active row 2 above active row 0 within same group
  state = moveMatrixRow(state, 'grp-u', rowsAfterSecond[2].id, 'grp-u', rowsAfterSecond[0].id);
  const rowsAfterMove = state.matrix!.groups.find((g) => g.id === 'grp-u')!.rows;
  assert.equal(rowsAfterMove.length, 4);
  assert.equal(rowsAfterMove[0].cells.asap, 'SEGUNDA TAREA');
  assert.equal(isMatrixRowEmpty(rowsAfterMove[1]), true);
  assert.equal(rowsAfterMove[2].cells.asap, 'SUBIR DIAGRAMAS');
  assert.equal(isMatrixRowEmpty(rowsAfterMove[3]), true);

  // Cross-group drag moves active row and normalizes both source and target groups
  const targetGroup = state.matrix!.groups.find((g) => g.id !== 'grp-u')!;
  const targetFirstRowId = targetGroup.rows[0].id;
  state = moveMatrixRow(state, 'grp-u', rowsAfterMove[0].id, targetGroup.id, targetFirstRowId);
  const updatedSrc = state.matrix!.groups.find((g) => g.id === 'grp-u')!;
  const updatedDst = state.matrix!.groups.find((g) => g.id === targetGroup.id)!;
  assert.equal(updatedSrc.rows.length, 2);
  assert.equal(updatedSrc.rows[0].cells.asap, 'SUBIR DIAGRAMAS');
  assert.equal(updatedDst.rows.length, 2);
  assert.equal(updatedDst.rows[0].cells.asap, 'SEGUNDA TAREA');
  assert.equal(isMatrixRowEmpty(updatedDst.rows[1]), true);

  // Clearing an active row collapses consecutive empty rows
  state = setMatrixCellValue(state, 'grp-u', updatedSrc.rows[0].id, 'asap', '');
  state = setMatrixCellValue(state, 'grp-u', updatedSrc.rows[0].id, '2026-12-23', '');
  assert.equal(state.matrix!.groups.find((g) => g.id === 'grp-u')!.rows.length, 1);

  const sanitized = sanitizePeriodPlannerState(state);
  assert.equal(sanitized.preferredMonthlyView, 'matrix');

  state = removeMatrixGroup(state, 'grp-u');
  assert.equal(state.matrix!.groups.find((g) => g.id === 'grp-u'), undefined);
});

test('moveMatrixGroup reorders entire areas with all rows, modes, and backlog safely', () => {
  let state = createEmptyPeriodPlannerState();
  state = addMatrixGroup(state, '🧪', 'Alpha', 'sage', 'g-a');
  state = addMatrixGroup(state, '🚀', 'Beta', 'sky', 'g-b');
  const alphaFirstRow = state.matrix!.groups.find((g) => g.id === 'g-a')!.rows[0].id;
  state = setMatrixCellValue(state, 'g-a', alphaFirstRow, 'asap', 'Tarea Alpha 1');
  state = setMatrixCellMode(state, 'g-a', alphaFirstRow, 'asap', 'focus');
  state = addMatrixBacklogItem(state, 'g-a', { text: 'Backlog Alpha' });

  const initialOrder = state.matrix!.groups.map((g) => g.id);
  const alphaIdx = initialOrder.indexOf('g-a');
  assert.equal(alphaIdx >= 0, true);

  // Move Alpha down past Beta
  state = moveMatrixGroup(state, 'g-a', 'down');
  assert.equal(state.matrix!.groups.map((g) => g.id).indexOf('g-a'), alphaIdx + 1);
  const movedAlpha = state.matrix!.groups.find((g) => g.id === 'g-a')!;
  assert.equal(movedAlpha.rows[0].cells.asap, 'Tarea Alpha 1');
  assert.equal(movedAlpha.rows[0].cellModes?.asap, 'focus');
  assert.equal(movedAlpha.backlog?.[0].text, 'Backlog Alpha');

  // Move Alpha back up
  state = moveMatrixGroup(state, 'g-a', 'up');
  assert.equal(state.matrix!.groups.map((g) => g.id).indexOf('g-a'), alphaIdx);

  // Clamp at edges
  const firstId = state.matrix!.groups[0].id;
  const lastId = state.matrix!.groups[state.matrix!.groups.length - 1].id;
  assert.equal(moveMatrixGroup(state, firstId, 'up'), state);
  assert.equal(moveMatrixGroup(state, lastId, 'down'), state);
  assert.equal(moveMatrixGroup(state, 'nonexistent', 'up'), state);
});

test('normalizeMatrixGroupRows collapses double empties and inserts missing spacers', () => {
  let seq = 0;
  const nextId = () => `gen-${++seq}`;
  const res = normalizeMatrixGroupRows(
    [
      { id: 'e0', cells: {} },
      { id: 'a1', cells: { asap: 'Uno' } },
      { id: 'e1', cells: {} },
      { id: 'e2', cells: {} },
      { id: 'a2', cells: { relax: 'Dos' } },
      { id: 'a3', cells: { '2026-12-23': 'Tres' } },
    ],
    nextId
  );
  assert.deepEqual(
    res.map((r) => r.id),
    ['a1', 'e1', 'a2', 'gen-1', 'a3', 'gen-2']
  );

  const allEmpty = normalizeMatrixGroupRows(
    [
      { id: 'e1', cells: {} },
      { id: 'e2', cells: { asap: '   ' } },
    ],
    nextId
  );
  assert.deepEqual(
    allEmpty.map((r) => r.id),
    ['e1']
  );
});

test('getMultiMonthDescriptors spans 3 rolling months across year rollover and leap year', () => {
  // Dec 2026 -> Jan 2027 -> Feb 2027 (31 + 31 + 28 = 90 days)
  const crossYear = getMultiMonthDescriptors(2026, 11, 3);
  assert.equal(crossYear.spans.length, 3);
  assert.deepEqual(
    crossYear.spans.map((s) => s.monthKey),
    ['2026-12', '2027-01', '2027-02']
  );
  assert.equal(crossYear.days.length, 90);
  assert.equal(crossYear.days[0].dateKey, '2026-12-01');
  assert.equal(crossYear.days[0].isMonthStart, true);
  assert.equal(crossYear.days[31].dateKey, '2027-01-01');
  assert.equal(crossYear.days[31].isMonthStart, true);
  assert.equal(crossYear.days[31].monthShort, 'ene');
  assert.equal(crossYear.days[62].dateKey, '2027-02-01');
  assert.equal(crossYear.days[89].dateKey, '2027-02-28');
  assert.equal(
    formatMonthSpanTitle(crossYear.spans),
    'Diciembre 2026 – Febrero 2027'
  );

  // Jan 2028 -> Feb 2028 (leap year, 29 days) -> Mar 2028 (31 + 29 + 31 = 91 days)
  const leapYear = getMultiMonthDescriptors(2028, 0, 3);
  assert.equal(leapYear.days.length, 91);
  assert.equal(formatMonthSpanTitle(leapYear.spans), 'Enero – Marzo 2028');
});

test('moveMatrixCell mueve contenido hacia los lados, arriba/abajo, entre grupos e intercambia si la celda destino está ocupada', () => {
  let state = createEmptyPeriodPlannerState();
  state = setMatrixCellValue(state, 'grp-focus', 'row-focus-1', 'asap', 'Planear mes');
  state = setMatrixCellValue(state, 'grp-focus', 'row-focus-1', '2026-12-25', 'Navidad');

  // Move horizontally right within same row (asap -> relax)
  state = moveMatrixCell(
    state,
    { groupId: 'grp-focus', rowId: 'row-focus-1', cellKey: 'asap' },
    { groupId: 'grp-focus', rowId: 'row-focus-1', cellKey: 'relax' }
  );
  const focusRow = state.matrix!.groups[0].rows[0];
  assert.equal(focusRow.cells['asap'], undefined);
  assert.equal(focusRow.cells['relax'], 'Planear mes');

  // Swap horizontally (relax <-> 2026-12-25)
  state = moveMatrixCell(
    state,
    { groupId: 'grp-focus', rowId: 'row-focus-1', cellKey: 'relax' },
    { groupId: 'grp-focus', rowId: 'row-focus-1', cellKey: '2026-12-25' }
  );
  const focusRowSwapped = state.matrix!.groups[0].rows[0];
  assert.equal(focusRowSwapped.cells['relax'], 'Navidad');
  assert.equal(focusRowSwapped.cells['2026-12-25'], 'Planear mes');

  // Move down across groups to another cell (grp-focus -> grp-key)
  state = moveMatrixCell(
    state,
    { groupId: 'grp-focus', rowId: 'row-focus-1', cellKey: '2026-12-25' },
    { groupId: 'grp-key', rowId: 'row-key-1', cellKey: '2026-12-26' }
  );
  assert.equal(state.matrix!.groups[0].rows[0].cells['2026-12-25'], undefined);
  assert.equal(state.matrix!.groups[1].rows[0].cells['2026-12-26'], 'Planear mes');

  // Spacer row invariant still holds (empty row after populated row)
  assert.equal(isMatrixRowEmpty(state.matrix!.groups[1].rows.at(-1)!), true);

  // Moving an empty cell is a no-op
  const unchanged = moveMatrixCell(
    state,
    { groupId: 'grp-home', rowId: 'row-home-1', cellKey: 'asap' },
    { groupId: 'grp-key', rowId: 'row-key-1', cellKey: '2026-12-26' }
  );
  assert.equal(unchanged, state);
});

test('dailyObjectives, cellModes y collectTasksForDate mantienen etiquetas y tareas sincronizadas', () => {
  let state = createEmptyPeriodPlannerState();
  state = setDailyObjective(state, '2026-12-26', 'Lanzar versión 2');
  assert.equal(state.dailyObjectives?.['2026-12-26'], 'Lanzar versión 2');
  assert.equal(state.byDate['2026-12-26']?.[0].text, 'Lanzar versión 2');
  assert.equal(state.byDate['2026-12-26']?.[0].mode, 'focus');

  // Updating the objective replaces the synced task instead of duplicating
  state = setDailyObjective(state, '2026-12-26', 'Lanzar versión 2 final');
  assert.equal(state.byDate['2026-12-26']?.length, 1);
  assert.equal(state.byDate['2026-12-26']?.[0].text, 'Lanzar versión 2 final');

  // Add a calendar task and set its energy tag
  state = addTaskForDate(state, '2026-12-26', 'Responder correo', 'cal-1');
  state = setTaskModeForDate(state, '2026-12-26', 'cal-1', 'facil');

  // Add a matrix cell with energy tag and move it -> tag follows!
  state = setMatrixCellValue(state, 'grp-focus', 'row-focus-1', '2026-12-25', 'Revisar métricas');
  state = setMatrixCellMode(state, 'grp-focus', 'row-focus-1', '2026-12-25', 'urgente');
  state = moveMatrixCell(
    state,
    { groupId: 'grp-focus', rowId: 'row-focus-1', cellKey: '2026-12-25' },
    { groupId: 'grp-key', rowId: 'row-key-1', cellKey: '2026-12-26' }
  );
  assert.equal(state.matrix!.groups[1].rows[0].cellModes?.['2026-12-26'], 'urgente');

  // Sanitization keeps cellModes and dailyObjectives intact
  const clean = sanitizePeriodPlannerState(state);
  assert.equal(clean.dailyObjectives?.['2026-12-26'], 'Lanzar versión 2 final');
  assert.equal(clean.matrix!.groups[1].rows[0].cellModes?.['2026-12-26'], 'urgente');

  // collectTasksForDate returns objective task + calendar task + matrix task with modes
  const collected = collectTasksForDate(clean, '2026-12-26');
  assert.equal(collected.length, 3);
  assert.deepEqual(
    collected.map((i) => ({ text: i.text, mode: i.mode })),
    [
      { text: 'Lanzar versión 2 final', mode: 'focus' },
      { text: 'Responder correo', mode: 'facil' },
      { text: 'Revisar métricas', mode: 'urgente' },
    ]
  );
});

test('area backlog CRUD, envío a celda con etiqueta y mapeo ida/vuelta con Sheet funcionan correctamente', () => {
  let state = createEmptyPeriodPlannerState();
  state = addMatrixBacklogItem(state, 'grp-focus', {
    id: 'bl-1',
    text: 'Escribir propuesta',
    mode: 'focus',
    note: 'Revisar KPIs',
  });
  state = addMatrixBacklogItem(state, 'grp-focus', {
    id: 'bl-2',
    text: 'Mandar invoice',
    mode: 'facil',
  });

  // Update item
  state = updateMatrixBacklogItem(state, 'grp-focus', 'bl-1', {
    text: 'Escribir propuesta final',
    note: 'Enviar al equipo',
  });
  assert.equal(state.matrix!.groups[0].backlog?.[0].text, 'Escribir propuesta final');
  assert.equal(state.matrix!.groups[0].backlog?.[0].mode, 'focus');
  assert.equal(state.matrix!.groups[0].backlog?.[0].note, 'Enviar al equipo');

  // Toggle done
  state = toggleMatrixBacklogItem(state, 'grp-focus', 'bl-2');
  assert.equal(state.matrix!.groups[0].backlog?.[1].done, true);

  // Place into Hoy cell preserving mode tag & avoid duplicate in same column
  const placed1 = placeMatrixBacklogItemInCell(state, 'grp-focus', 'bl-1', '2026-12-26');
  assert.equal(placed1.placed, true);
  assert.equal(placed1.state.matrix!.groups[0].rows[0].cells['2026-12-26'], 'Escribir propuesta final');
  assert.equal(placed1.state.matrix!.groups[0].rows[0].cellModes?.['2026-12-26'], 'focus');

  const dup = placeMatrixBacklogItemInCell(placed1.state, 'grp-focus', 'bl-1', '2026-12-26');
  assert.equal(dup.placed, false);

  // Also place into ASAP
  const placedAsap = placeMatrixBacklogItemInCell(placed1.state, 'grp-focus', 'bl-2', 'asap');
  assert.equal(placedAsap.placed, true);
  assert.equal(placedAsap.state.matrix!.groups[0].rows[0].cells['asap'], 'Mandar invoice');
  assert.equal(placedAsap.state.matrix!.groups[0].rows[0].cellModes?.['asap'], 'facil');

  // Sanitization preserves backlog
  const clean = sanitizePeriodPlannerState(placedAsap.state);
  assert.equal(clean.matrix!.groups[0].backlog?.length, 2);

  // Flatten -> apply round-trip (matches by id OR area label)
  const sheetRows = flattenMatrixBacklogsForSheet(clean.matrix!);
  assert.equal(sheetRows.length, 2);
  assert.equal(sheetRows[0].groupId, 'grp-focus');
  assert.equal(sheetRows[1].done, true);

  const reapplied = applySheetAreaTaskRowsToMatrix(createEmptyPeriodPlannerState(), [
    ...sheetRows,
    {
      groupId: 'missing-id',
      groupLabel: clean.matrix!.groups[1].label,
      id: 'bl-from-sheet',
      text: 'Agregada desde Sheet',
      mode: 'urgente',
      done: false,
    },
  ]);
  assert.equal(reapplied.matrix!.groups[0].backlog?.length, 2);
  assert.equal(reapplied.matrix!.groups[1].backlog?.[0].text, 'Agregada desde Sheet');
  assert.equal(reapplied.matrix!.groups[1].backlog?.[0].mode, 'urgente');

  // Remove item
  const afterRemove = removeMatrixBacklogItem(reapplied, 'grp-focus', 'bl-2');
  assert.equal(afterRemove.matrix!.groups[0].backlog?.length, 1);
});

test('scheduleTaskOnDateAndMatrix reflects task in byDate and matrix without duplicates and preserves spacer invariant', () => {
  let state = createEmptyPeriodPlannerState();
  assert.equal(findDefaultMatrixGroupForMode(state.matrix!, 'focus'), 'grp-focus');
  assert.equal(findDefaultMatrixGroupForMode(state.matrix!, 'urgente'), 'grp-key');

  // Schedule with mode focus -> lands in Enfoque + byDate
  const res1 = scheduleTaskOnDateAndMatrix(state, {
    dateKey: '2026-12-30',
    text: 'Escribir reporte trimestral',
    mode: 'focus',
  });
  assert.equal(res1.addedToByDate, true);
  assert.equal(res1.addedToMatrix, true);
  assert.equal(res1.matrixGroupId, 'grp-focus');
  assert.equal(res1.state.byDate['2026-12-30']?.[0].text, 'Escribir reporte trimestral');
  assert.equal(res1.state.byDate['2026-12-30']?.[0].mode, 'focus');

  const focusGroup = res1.state.matrix!.groups.find((g) => g.id === 'grp-focus')!;
  assert.equal(focusGroup.rows[0].cells['2026-12-30'], 'Escribir reporte trimestral');
  assert.equal(focusGroup.rows[0].cellModes?.['2026-12-30'], 'focus');
  // Spacer row invariant maintained
  assert.equal(isMatrixRowEmpty(focusGroup.rows[focusGroup.rows.length - 1]), true);

  // Re-scheduling same task (different case) does not duplicate
  const resDup = scheduleTaskOnDateAndMatrix(res1.state, {
    dateKey: '2026-12-30',
    text: 'escribir reporte trimestral',
    mode: 'focus',
    groupId: 'grp-home',
  });
  assert.equal(resDup.addedToByDate, false);
  assert.equal(resDup.addedToMatrix, false);
  assert.equal(resDup.state.byDate['2026-12-30']?.length, 1);

  // Scheduling explicitly into Casa with syncToMatrix: true places it there
  const resHome = scheduleTaskOnDateAndMatrix(res1.state, {
    dateKey: '2026-12-31',
    text: 'Comprar despensa',
    groupId: 'grp-home',
    mode: 'facil',
  });
  assert.equal(resHome.addedToMatrix, true);
  assert.equal(resHome.matrixGroupId, 'grp-home');
  const homeGroup = resHome.state.matrix!.groups.find((g) => g.id === 'grp-home')!;
  assert.equal(homeGroup.rows[0].cells['2026-12-31'], 'Comprar despensa');
  assert.equal(homeGroup.rows[0].cellModes?.['2026-12-31'], 'facil');

  // syncToMatrix: false updates only byDate (calendar/weekly)
  const resCalOnly = scheduleTaskOnDateAndMatrix(resHome.state, {
    dateKey: '2027-01-02',
    text: 'Llamar dentista',
    syncToMatrix: false,
  });
  assert.equal(resCalOnly.addedToByDate, true);
  assert.equal(resCalOnly.addedToMatrix, false);
  assert.equal(resCalOnly.state.byDate['2027-01-02']?.[0].text, 'Llamar dentista');
});


