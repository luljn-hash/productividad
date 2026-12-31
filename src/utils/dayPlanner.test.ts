import assert from 'node:assert/strict';
import test from 'node:test';
import {
  EVENING_REMINDER_MESSAGE,
  PLANNER_TODAY_KEY,
  PLANNER_TOMORROW_KEY,
  clearPlannerSlotAfterReschedule,
  computePlannerEnergySummary,
  countPlannerEntries,
  deletePlannerEntry,
  duplicatePlannerSlotAndPush,
  ensureExtraTodayPlannerSlot,
  formatDurationEs,
  formatPlannerEntriesForExport,
  generateHalfHourSlots,
  getActivePlannerBlock,
  getCurrentHalfHourKey,
  getPlannerWindowSlots,
  getTimeOverrideMinutesFromSearch,
  getTodayPlannerKeys,
  getYesterdayPlannerKeys,
  isSpecialPlannerKey,
  isYesterdayPlannerKey,
  movePlannerSlotToTomorrow,
  parsePlannerEnergyMode,
  pickNextEasyPlannerTask,
  pushPlannerForward30Min,
  reorderPlannerRows,
  rolloverPlannerForNewDay,
  shouldShowEveningReminder,
  swapPlannerSlots,
  syncScheduledTasksIntoToday,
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
    '14:30': { text: 'Revisar notas', done: false, mode: 'focus' as const },
    '08:00': { text: 'Planificar mañana', done: true, mode: 'facil' as const },
    '10:00': { text: '   ', done: false },
    [PLANNER_TOMORROW_KEY]: { text: 'Llevar libro', done: false, mode: 're' as const },
  };
  assert.deepEqual(countPlannerEntries(entries), { filled: 4, done: 1 });
  assert.deepEqual(formatPlannerEntriesForExport(entries), [
    '[ ] Para hoy · De ayer',
    '[x] 8:00 AM · Planificar mañana (Fácil)',
    '[ ] 2:30 PM · Revisar notas (Focus)',
    '[ ] Mañana · Llevar libro (RE)',
  ]);
});

test('pushPlannerForward30Min shifts tasks from current slot onward and overflows into Mañana', () => {
  const slots = ['19:00', '19:30', '20:00'];
  const entries = {
    '18:30': { text: 'Antes de ahora', done: true },
    '19:00': { text: 'Cena', done: false, mode: 're' as const },
    '19:30': { text: 'Leer', done: false, mode: 'focus' as const },
    '20:00': { text: 'Preparar ropa', done: false, mode: 'facil' as const },
  };

  const pushed = pushPlannerForward30Min(entries, slots, '19:00');
  assert.equal(pushed.overflowedToTomorrow, true);
  assert.equal(pushed.movedCount, 3);
  assert.equal(pushed.entries['18:30'].text, 'Antes de ahora');
  assert.equal(pushed.entries['19:00'], undefined);
  assert.equal(pushed.entries['19:30'].text, 'Cena');
  assert.equal(pushed.entries['19:30'].mode, 're');
  assert.equal(pushed.entries['20:00'].text, 'Leer');
  assert.equal(pushed.entries['20:00'].mode, 'focus');
  assert.equal(pushed.entries[PLANNER_TOMORROW_KEY].text, 'Preparar ropa');
  assert.equal(pushed.entries[PLANNER_TOMORROW_KEY].mode, 'facil');

  // Overflow appends instead of overwriting existing Mañana text
  const pushedAgain = pushPlannerForward30Min(pushed.entries, slots, '19:30');
  assert.equal(
    pushedAgain.entries[PLANNER_TOMORROW_KEY].text,
    'Preparar ropa · Leer'
  );
});

test('rolloverPlannerForNewDay moves Mañana to Para hoy and carries unfinished tasks into Ayer', () => {
  const rolled = rolloverPlannerForNewDay({
    [PLANNER_TODAY_KEY]: { text: 'Viejo pendiente', done: true },
    '10:00': { text: 'Tarea de hoy', done: false, mode: 'facil' },
    '14:00': { text: 'Ya terminada', done: true },
    ayer_1: { text: 'Aún pendiente', done: false },
    [PLANNER_TOMORROW_KEY]: {
      text: 'Traer cargador · Leer 10 min',
      done: false,
      mode: 'focus',
    },
  });
  assert.deepEqual(rolled, {
    [PLANNER_TODAY_KEY]: {
      text: 'Traer cargador · Leer 10 min',
      done: false,
      mode: 'focus',
    },
    ayer_1: { text: 'Tarea de hoy', done: false, mode: 'facil' },
    ayer_2: { text: 'Aún pendiente', done: false },
  });

  // Deduplicates exact same unfinished text (case-insensitive)
  const deduped = rolloverPlannerForNewDay({
    '08:00': { text: 'Enviar correo', done: false },
    '12:00': { text: 'enviar correo', done: false },
  });
  assert.deepEqual(getYesterdayPlannerKeys(deduped), ['ayer_1']);
  assert.equal(isYesterdayPlannerKey('ayer_1'), true);
  assert.equal(isSpecialPlannerKey('ayer_1'), true);

  // Completed-only day clears cleanly with no Ayer rows
  assert.deepEqual(rolloverPlannerForNewDay({ '10:00': { text: 'Solo hoy', done: true } }), {});

  // Recurring entries never carry over into Ayer (by flag or matching recurring task text)
  const withoutRecurring = rolloverPlannerForNewDay(
    {
      '08:00': { text: 'Lectura diaria', done: false, recurring: true },
      '09:00': { text: 'Caminar 20 min', done: false },
      '10:00': { text: 'Pendiente único', done: false },
      [PLANNER_TOMORROW_KEY]: { text: 'Rutina nocturna', done: false, recurring: true },
    },
    ['Caminar 20 min']
  );
  assert.deepEqual(withoutRecurring, {
    ayer_1: { text: 'Pendiente único', done: false },
  });

  // Recurring entry at last visible slot does not overflow into Mañana on +30 min
  const pushWithRecurring = pushPlannerForward30Min(
    {
      '19:30': { text: 'Tarea normal', done: false },
      '20:00': { text: 'Ritual recurrente', done: false, recurring: true },
    },
    ['19:00', '19:30', '20:00'],
    '19:00'
  );
  assert.equal(pushWithRecurring.overflowedToTomorrow, false);
  assert.equal(pushWithRecurring.entries[PLANNER_TOMORROW_KEY], undefined);
  assert.equal(pushWithRecurring.entries['20:00'].text, 'Tarea normal');
});

test('reorderPlannerRows reorders entries cleanly on drag-and-drop without losing tasks', () => {
  const orderedKeys = [PLANNER_TODAY_KEY, '08:00', '08:30', '09:00', PLANNER_TOMORROW_KEY];
  const entries = {
    '08:00': { text: 'A', done: false, mode: 'focus' as const },
    '08:30': { text: 'B', done: false, mode: 'facil' as const },
    '09:00': { text: 'C', done: false, mode: 're' as const },
  };
  const down = reorderPlannerRows(entries, orderedKeys, '08:00', '09:00');
  assert.equal(down['08:00'].text, 'B');
  assert.equal(down['08:30'].text, 'C');
  assert.equal(down['09:00'].text, 'A');
  assert.equal(down['09:00'].mode, 'focus');

  const toToday = reorderPlannerRows(down, orderedKeys, '09:00', PLANNER_TODAY_KEY);
  assert.equal(toToday[PLANNER_TODAY_KEY].text, 'A');
  assert.equal(toToday['08:00'], undefined);
  assert.equal(toToday['08:30'].text, 'B');
  assert.equal(toToday['09:00'].text, 'C');
});

test('dragging an Ayer row up moves it into empty or occupied slots without spilling today into Ayer', () => {
  const orderedKeys = [
    PLANNER_TODAY_KEY,
    '08:00',
    '08:30',
    '09:00',
    'ayer_1',
    'ayer_2',
    PLANNER_TOMORROW_KEY,
  ];
  const entries = {
    '08:00': { text: 'Hoy 8', done: false, mode: 'focus' as const },
    ayer_1: { text: 'Pendiente 1', done: false, mode: 'facil' as const },
    ayer_2: { text: 'Pendiente 2', done: false },
  };

  // Into empty slot: moves straight in and removes ayer_1
  const intoEmpty = reorderPlannerRows(entries, orderedKeys, 'ayer_1', '08:30');
  assert.deepEqual(intoEmpty['08:30'], { text: 'Pendiente 1', done: false, mode: 'facil' });
  assert.equal(intoEmpty.ayer_1, undefined);
  assert.equal(intoEmpty.ayer_2.text, 'Pendiente 2');
  assert.equal(intoEmpty['08:00'].text, 'Hoy 8');

  // Into occupied slot: shifts down into next free slot and removes ayer_2
  const intoOccupied = reorderPlannerRows(intoEmpty, orderedKeys, 'ayer_2', '08:00');
  assert.equal(intoOccupied['08:00'].text, 'Pendiente 2');
  assert.equal(intoOccupied['08:30'].text, 'Hoy 8');
  assert.equal(intoOccupied['09:00'].text, 'Pendiente 1');
  assert.equal(intoOccupied.ayer_2, undefined);

  // When all slots below are full, overflow goes to Mañana (never into Ayer)
  const full = {
    '08:00': { text: 'T1', done: false },
    '08:30': { text: 'T2', done: false },
    '09:00': { text: 'T3', done: false },
    ayer_1: { text: 'Desde ayer', done: false },
  };
  const overflowed = reorderPlannerRows(full, orderedKeys, 'ayer_1', '08:00');
  assert.equal(overflowed['08:00'].text, 'Desde ayer');
  assert.equal(overflowed['08:30'].text, 'T1');
  assert.equal(overflowed['09:00'].text, 'T2');
  assert.equal(overflowed[PLANNER_TOMORROW_KEY].text, 'T3');
  assert.equal(overflowed.ayer_1, undefined);

  // Export includes Ayer rows between timed slots and Mañana
  assert.deepEqual(
    formatPlannerEntriesForExport({
      '08:00': { text: 'Hoy', done: false },
      ayer_1: { text: 'De ayer', done: false },
      [PLANNER_TOMORROW_KEY]: { text: 'Mañana', done: false },
    }),
    ['[ ] 8:00 AM · Hoy', '[ ] Ayer · De ayer', '[ ] Mañana · Mañana']
  );
});

test('parsePlannerEnergyMode normalizes accents and case safely', () => {
  assert.equal(parsePlannerEnergyMode('Focus'), 'focus');
  assert.equal(parsePlannerEnergyMode('Fácil'), 'facil');
  assert.equal(parsePlannerEnergyMode('facil'), 'facil');
  assert.equal(parsePlannerEnergyMode('re'), 're');
  assert.equal(parsePlannerEnergyMode('RE'), 're');
  assert.equal(parsePlannerEnergyMode('Con otras personas'), 'personas');
  assert.equal(parsePlannerEnergyMode('Personas'), 'personas');
  assert.equal(parsePlannerEnergyMode('Hábitos'), 'habitos');
  assert.equal(parsePlannerEnergyMode('habitos'), 'habitos');
  assert.equal(parsePlannerEnergyMode('Urgente'), 'urgente');
  assert.equal(parsePlannerEnergyMode('urgentes'), 'urgente');
  assert.equal(parsePlannerEnergyMode('otro'), undefined);
  assert.equal(parsePlannerEnergyMode(''), undefined);
});

test('duplicatePlannerSlotAndPush clones task into next slot and pushes everything down with Mañana overflow', () => {
  const slots = ['09:00', '09:30', '10:00'];
  const entries = {
    '09:00': { text: 'Deep work', done: true, mode: 'focus' as const },
    '09:30': { text: 'Correo', done: false, mode: 'facil' as const },
    '10:00': { text: 'Descanso', done: false, mode: 're' as const },
  };

  const res = duplicatePlannerSlotAndPush(entries, slots, '09:00');
  assert.equal(res.targetKey, '09:30');
  assert.equal(res.overflowedToTomorrow, true);
  assert.deepEqual(res.entries['09:00'], { text: 'Deep work', done: true, mode: 'focus' });
  assert.deepEqual(res.entries['09:30'], { text: 'Deep work', done: false, mode: 'focus' });
  assert.deepEqual(res.entries['10:00'], { text: 'Correo', done: false, mode: 'facil' });
  assert.deepEqual(res.entries[PLANNER_TOMORROW_KEY], { text: 'Descanso', done: false, mode: 're' });

  // Duplicating the last visible slot sends the copy directly into Mañana
  const lastRes = duplicatePlannerSlotAndPush(res.entries, slots, '10:00');
  assert.equal(lastRes.targetKey, PLANNER_TOMORROW_KEY);
  assert.equal(lastRes.overflowedToTomorrow, true);
  assert.equal(lastRes.entries[PLANNER_TOMORROW_KEY].text, 'Descanso · Correo');

  // Duplicating Para hoy inserts into first slot and pushes all slots down
  const fromToday = duplicatePlannerSlotAndPush(
    {
      [PLANNER_TODAY_KEY]: { text: 'Prioridad', done: false, mode: 'focus' },
      '09:00': { text: 'A', done: false },
    },
    slots,
    PLANNER_TODAY_KEY
  );
  assert.equal(fromToday.targetKey, '09:00');
  assert.equal(fromToday.entries['09:00'].text, 'Prioridad');
  assert.equal(fromToday.entries['09:30'].text, 'A');
});

test('computePlannerEnergySummary counts half-hour slots across all 6 categories excluding special rows', () => {
  const summary = computePlannerEnergySummary({
    [PLANNER_TODAY_KEY]: { text: 'De ayer', done: false, mode: 'focus' },
    '09:00': { text: 'Diseño', done: false, mode: 'focus' },
    '09:30': { text: 'Diseño', done: false, mode: 'focus' },
    '10:00': { text: 'Código', done: false, mode: 'focus' },
    '11:00': { text: 'Correo', done: false, mode: 'facil' },
    '12:00': { text: 'Caminar', done: false, mode: 're' },
    '12:30': { text: 'Siesta', done: false, mode: 're' },
    '13:00': { text: 'Comida con Ana', done: false, mode: 'personas' },
    '15:00': { text: 'Pago urgente', done: false, mode: 'urgente' },
    '20:00': { text: 'Leer', done: false, mode: 'habitos' },
    [PLANNER_TOMORROW_KEY]: { text: 'Después', done: false, mode: 're' },
  });

  assert.deepEqual(summary, {
    focusSlots: 3,
    facilSlots: 1,
    reSlots: 2,
    personasSlots: 1,
    habitosSlots: 1,
    urgenteSlots: 1,
    focusMinutes: 90,
    facilMinutes: 30,
    reMinutes: 60,
    personasMinutes: 30,
    habitosMinutes: 30,
    urgenteMinutes: 30,
    totalTaggedMinutes: 270,
  });

  assert.equal(formatDurationEs(0), '0 min');
  assert.equal(formatDurationEs(30), '30 min');
  assert.equal(formatDurationEs(60), '1 h');
  assert.equal(formatDurationEs(90), '1.5 h');
});

test('getActivePlannerBlock returns the current half-hour slot when non-empty', () => {
  const entries = {
    '09:00': { text: 'Escribir propuesta', done: false, mode: 'focus' as const },
    '09:30': { text: '   ', done: false },
  };
  assert.deepEqual(getActivePlannerBlock(entries, 9 * 60 + 18), {
    slotKey: '09:00',
    label: '9:00 AM',
    text: 'Escribir propuesta',
    mode: 'focus',
  });
  assert.equal(getActivePlannerBlock(entries, 9 * 60 + 45), null);
  assert.equal(getActivePlannerBlock(entries, 10 * 60), null);
});

test('pickNextEasyPlannerTask returns earliest pending fácil task excluding Mañana', () => {
  const entries = {
    '08:00': { text: 'Ya hecho', done: true, mode: 'facil' as const },
    '09:00': { text: 'Deep work', done: false, mode: 'focus' as const },
    '10:00': { text: 'Responder correo', done: false, mode: 'facil' as const },
    '11:00': { text: 'Ordenar escritorio', done: false, mode: 'facil' as const },
    [PLANNER_TOMORROW_KEY]: { text: 'Mañana fácil', done: false, mode: 'facil' as const },
  };
  assert.deepEqual(pickNextEasyPlannerTask(entries), {
    slotKey: '10:00',
    text: 'Responder correo',
  });
  assert.equal(
    pickNextEasyPlannerTask({
      [PLANNER_TOMORROW_KEY]: { text: 'Mañana', done: false, mode: 'facil' },
    }),
    null
  );
});

test('multiple Para hoy rows sync cleanly, preserve tags, and compact back to one when moved to a timed slot', () => {
  let entries = syncScheduledTasksIntoToday(
    {},
    [
      { text: 'Objetivo principal', mode: 'focus' },
      { text: 'Llamar a Ana', mode: 'personas' },
      { text: 'objetivo principal', mode: 'facil' }, // duplicate ignored
    ]
  ).entries;

  assert.deepEqual(getTodayPlannerKeys(entries), ['para_hoy', 'para_hoy_2']);
  assert.equal(entries['para_hoy'].text, 'Objetivo principal');
  assert.equal(entries['para_hoy_2'].text, 'Llamar a Ana');
  assert.equal(entries['para_hoy_2'].mode, 'personas');

  // Add an extra manual blank row
  const extra = ensureExtraTodayPlannerSlot(entries);
  entries = extra.entries;
  assert.deepEqual(getTodayPlannerKeys(entries), ['para_hoy', 'para_hoy_2', 'para_hoy_3']);

  const orderedKeys = [...getTodayPlannerKeys(entries), '09:00', '09:30', PLANNER_TOMORROW_KEY];

  // Move para_hoy_2 down to 09:00 -> compacts remaining Para hoy rows to just 1
  entries = reorderPlannerRows(entries, orderedKeys, 'para_hoy_2', '09:00');
  assert.equal(entries['09:00'].text, 'Llamar a Ana');
  assert.equal(entries['09:00'].mode, 'personas');
  assert.deepEqual(getTodayPlannerKeys(entries), ['para_hoy']);
  assert.equal(entries['para_hoy'].text, 'Objetivo principal');

  // Moving the last Para hoy item down to 09:30 leaves only one empty para_hoy row
  entries = reorderPlannerRows(entries, [...getTodayPlannerKeys(entries), '09:00', '09:30', PLANNER_TOMORROW_KEY], 'para_hoy', '09:30');
  assert.equal(entries['09:30'].text, 'Objetivo principal');
  assert.deepEqual(getTodayPlannerKeys(entries), ['para_hoy']);
  assert.equal(entries['para_hoy'], undefined);

  // Rollover preserves unfinished tasks from ALL Para hoy slots
  const rolled = rolloverPlannerForNewDay({
    para_hoy: { text: 'Uno', done: false },
    para_hoy_2: { text: 'Dos', done: false, mode: 'facil' },
    para_hoy_3: { text: 'Ya hecho', done: true },
  });
  assert.equal(rolled['ayer_1'].text, 'Uno');
  assert.equal(rolled['ayer_2'].text, 'Dos');
  assert.equal(rolled['ayer_2'].mode, 'facil');
  assert.equal(rolled['ayer_3'], undefined);
});

test('getPlannerWindowSlots returns 5 half-hour slots centered on now and clamped at day edges', () => {
  const midday = getPlannerWindowSlots(14 * 60 + 18, 2);
  assert.deepEqual(
    midday.map((s) => s.slotKey),
    ['13:00', '13:30', '14:00', '14:30', '15:00']
  );
  assert.equal(midday[2].isCurrent, true);
  assert.equal(midday[2].offset, 0);
  assert.equal(midday[0].offset, -2);
  assert.equal(midday[4].offset, 2);

  const startOfDay = getPlannerWindowSlots(10, 2);
  assert.deepEqual(
    startOfDay.map((s) => s.slotKey),
    ['00:00', '00:30', '01:00', '01:30', '02:00']
  );
  assert.equal(startOfDay[0].isCurrent, true);
  assert.equal(startOfDay.filter((s) => s.isCurrent).length, 1);

  const endOfDay = getPlannerWindowSlots(23 * 60 + 45, 2);
  assert.deepEqual(
    endOfDay.map((s) => s.slotKey),
    ['21:30', '22:00', '22:30', '23:00', '23:30']
  );
  assert.equal(endOfDay[4].isCurrent, true);
  assert.equal(new Set(endOfDay.map((s) => s.slotKey)).size, 5);
});

test('task notes are preserved on export, duplicate, push overflow, and rollover', () => {
  const entries = {
    '09:00': {
      text: 'Preparar reunión',
      done: false,
      mode: 'focus' as const,
      note: 'Revisar métricas Q4',
    },
    '09:30': {
      text: 'Responder mensajes',
      done: true,
    },
    [PLANNER_TOMORROW_KEY]: {
      text: 'Comprar libreta',
      done: false,
      note: 'Tamaño A5 punteada',
    },
  };

  assert.deepEqual(formatPlannerEntriesForExport(entries), [
    '[ ] 9:00 AM · Preparar reunión (Focus) — Nota: Revisar métricas Q4',
    '[x] 9:30 AM · Responder mensajes',
    '[ ] Mañana · Comprar libreta — Nota: Tamaño A5 punteada',
  ]);

  const dup = duplicatePlannerSlotAndPush(entries, ['09:00', '09:30'], '09:00');
  assert.equal(dup.entries['09:00'].note, 'Revisar métricas Q4');
  assert.equal(dup.entries['09:30'].note, 'Revisar métricas Q4');

  const rolled = rolloverPlannerForNewDay(entries);
  assert.equal(rolled[PLANNER_TODAY_KEY].note, 'Tamaño A5 punteada');
  assert.equal(rolled['ayer_1'].note, 'Revisar métricas Q4');
});

test('movePlannerSlotToTomorrow moves entry preserving mode/note, merges cleanly, and honors recurring tasks', () => {
  const entries = {
    [PLANNER_TODAY_KEY]: { text: 'Primera de hoy', done: false, mode: 'facil' as const },
    para_hoy_2: {
      text: 'Segunda de hoy',
      done: false,
      mode: 'focus' as const,
      note: 'Llevar borrador',
    },
    '10:00': {
      text: 'Revisar correos',
      done: false,
      mode: 'urgente' as const,
      recurring: true,
      note: 'Inbox cero',
    },
  };

  // Moving para_hoy_2 collapses extra para_hoy slot cleanly
  const move1 = movePlannerSlotToTomorrow(entries, 'para_hoy_2');
  assert.equal(move1.moved?.text, 'Segunda de hoy');
  assert.equal(move1.entries.para_hoy_2, undefined);
  assert.equal(move1.entries[PLANNER_TOMORROW_KEY].text, 'Segunda de hoy');
  assert.equal(move1.entries[PLANNER_TOMORROW_KEY].mode, 'focus');
  assert.equal(move1.entries[PLANNER_TOMORROW_KEY].note, 'Llevar borrador');

  // Moving a recurring instance explicitly still sends it to Mañana and appends cleanly
  const move2 = movePlannerSlotToTomorrow(move1.entries, '10:00');
  assert.equal(move2.moved?.text, 'Revisar correos');
  assert.equal(move2.entries['10:00'], undefined);
  assert.equal(
    move2.entries[PLANNER_TOMORROW_KEY].text,
    'Segunda de hoy · Revisar correos'
  );
  assert.equal(
    move2.entries[PLANNER_TOMORROW_KEY].note,
    'Llevar borrador\nInbox cero'
  );

  // Moving from Mañana itself or empty slot is a no-op
  assert.equal(movePlannerSlotToTomorrow(move2.entries, PLANNER_TOMORROW_KEY).moved, null);
  assert.equal(movePlannerSlotToTomorrow(move2.entries, '11:00').moved, null);
});

test('clearPlannerSlotAfterReschedule clears slot and compacts extra Para hoy rows', () => {
  const entries = {
    [PLANNER_TODAY_KEY]: { text: 'Uno', done: false },
    para_hoy_2: { text: 'Dos', done: true, mode: 're' as const, note: 'Nota dos' },
  };
  const cleared = clearPlannerSlotAfterReschedule(entries, PLANNER_TODAY_KEY);
  assert.equal(cleared.removed?.text, 'Uno');
  assert.equal(cleared.entries[PLANNER_TODAY_KEY].text, 'Dos');
  assert.equal(cleared.entries.para_hoy_2, undefined);
});

test('deletePlannerEntry removes timed, tomorrow, yesterday, and compacts extra Para hoy rows', () => {
  const entries = {
    [PLANNER_TODAY_KEY]: { text: 'Uno', done: false },
    para_hoy_2: { text: 'Dos', done: false, mode: 'focus' as const },
    '09:00': { text: 'Reunión', done: true, mode: 'personas' as const, note: 'Zoom' },
    ayer_1: { text: 'Ayer pendiente', done: false },
    [PLANNER_TOMORROW_KEY]: { text: 'Mañana tarea', done: false },
  };

  let next = deletePlannerEntry(entries, '09:00');
  assert.equal(next['09:00'], undefined);

  next = deletePlannerEntry(next, 'ayer_1');
  assert.equal(next.ayer_1, undefined);

  next = deletePlannerEntry(next, PLANNER_TOMORROW_KEY);
  assert.equal(next[PLANNER_TOMORROW_KEY], undefined);

  next = deletePlannerEntry(next, PLANNER_TODAY_KEY);
  assert.equal(next[PLANNER_TODAY_KEY].text, 'Dos');
  assert.equal(next.para_hoy_2, undefined);

  // Deleting nonexistent key returns same reference
  assert.equal(deletePlannerEntry(next, '14:00'), next);
});

test('swapPlannerSlots moves into empty slot, swaps occupied slots with metadata, and ignores no-ops', () => {
  const entries = {
    '09:00': {
      text: 'Preparar demo',
      done: true,
      mode: 'focus' as const,
      note: 'Abrir slides',
      recurring: true,
    },
    '10:00': {
      text: 'Revisar correos',
      done: false,
      mode: 'facil' as const,
      note: 'Inbox cero',
    },
    '10:30': { text: 'Bloque fijo', done: false },
  };

  // Same slot or two empty slots return identical reference
  assert.equal(swapPlannerSlots(entries, '09:00', '09:00'), entries);
  assert.equal(swapPlannerSlots(entries, '09:30', '11:00'), entries);

  // Move to empty slot leaves source undefined and preserves all metadata
  const moved = swapPlannerSlots(entries, '09:00', '09:30');
  assert.equal(moved['09:00'], undefined);
  assert.deepEqual(moved['09:30'], entries['09:00']);
  assert.deepEqual(moved['10:30'], entries['10:30']);

  // Swap two occupied slots leaves unrelated slots completely untouched
  const swapped = swapPlannerSlots(moved, '09:30', '10:00');
  assert.deepEqual(swapped['09:30'], entries['10:00']);
  assert.deepEqual(swapped['10:00'], entries['09:00']);
  assert.deepEqual(swapped['10:30'], entries['10:30']);
});

