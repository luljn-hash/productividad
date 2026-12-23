import assert from 'node:assert/strict';
import test from 'node:test';
import {
  AnclaBackupPayload,
  DailyHistoryEntry,
  buildFullBackupXlsContent,
  buildHabitDailySeries,
  computeHabitStreaks,
  countYearlyGoalsProgress,
  evaluateHabitEstablishment,
  evaluateIndividualHabitEstablishment,
  getISOWeekNumber,
  getQuarterForWeek,
  getWeekDateRangeLabel,
  getWeeksInQuarter,
  parseFullBackupXlsContent,
  upsertDailyHistoryEntry,
} from './dashboardBackup';

test('getISOWeekNumber, quarters, and date range labels work cleanly', () => {
  const dec18 = new Date(Date.UTC(2026, 11, 18));
  assert.equal(getISOWeekNumber(dec18), 51);
  assert.equal(getQuarterForWeek(1), 1);
  assert.equal(getQuarterForWeek(51), 4);
  assert.equal(getWeeksInQuarter(1).length, 13);
  assert.equal(getWeeksInQuarter(4)[12], 52);
  assert.match(getWeekDateRangeLabel(2026, 1), /dic|ene/);
});

test('upsertDailyHistoryEntry replaces same dateKey and sorts newest first', () => {
  const initial = [
    {
      dateKey: '2026-12-17',
      objective: 'Ayer',
      objectiveDone: true,
      priorityDone: 3,
      priorityTotal: 5,
      hourlyDone: 2,
      hourlyTotal: 5,
      pomodoros: 2,
      breathingCycles: 1,
      notesCount: 1,
    },
  ];
  const updated = upsertDailyHistoryEntry(initial, {
    dateKey: '2026-12-18',
    objective: 'Hoy',
    objectiveDone: false,
    priorityDone: 4,
    priorityTotal: 5,
    hourlyDone: 3,
    hourlyTotal: 5,
    pomodoros: 4,
    breathingCycles: 2,
    notesCount: 2,
  });
  assert.equal(updated.length, 2);
  assert.equal(updated[0].dateKey, '2026-12-18');
  const replaced = upsertDailyHistoryEntry(updated, {
    ...updated[0],
    pomodoros: 5,
  });
  assert.equal(replaced.length, 2);
  assert.equal(replaced[0].pomodoros, 5);
});

test('countYearlyGoalsProgress counts filled and completed weekly and monthly goals', () => {
  const counts = countYearlyGoalsProgress(
    {
      weekly: {
        '2026': {
          '1': { text: 'Cerrar propuesta', done: true },
          '2': { text: 'Revisar notas', done: false },
          '3': { text: '   ', done: false },
        },
      },
      monthly: {
        '2026': {
          '12': { text: 'Terminar libro', done: true },
        },
      },
    },
    2026
  );
  assert.deepEqual(counts, {
    weeklyFilled: 2,
    weeklyDone: 1,
    monthlyFilled: 1,
    monthlyDone: 1,
  });
});

test('buildFullBackupXlsContent and parseFullBackupXlsContent round-trip all data losslessly', () => {
  const sample: AnclaBackupPayload = {
    version: 1,
    exportedAtISO: '2026-12-18T15:00:00.000Z',
    theme: 'dark',
    activeDate: '2026-12-18',
    recipientEmail: 'persona@correo.com',
    pomodoroMinutes: 30,
    compass: {
      objective: 'Terminar respaldo <completo> & calma',
      objectiveDone: true,
      secondaryGoals: [
        { id: 'sec-1', text: 'Leer 20 min', done: true },
        { id: 'sec-2', text: '', done: false },
        { id: 'sec-3', text: 'Caminar', done: false },
      ],
    },
    plan: {
      priority: 'Respaldo Excel',
      optional1: 'Ordenar escritorio',
      optional2: '',
    },
    ttsConfig: {
      enabled: true,
      halfwayMessage: 'Mitad del bloque',
      endMessage: 'Cierre listo',
    },
    priorityHabits: [{ id: 'ph-1', text: 'Agua al despertar', done: true }],
    hourlyHabits: [{ id: 'hh-1', timeHHMM: '08:00', text: 'Luz natural', done: false }],
    notes: [
      {
        id: 'n-1',
        text: 'Nota con acentos: café, mañana & calma.\nSegunda línea.',
        sentAtISO: '2026-12-18T10:00:00.000Z',
        mailtoHref: '',
        tags: ['bol', 'diario'],
        dailyObjective: 'Terminar respaldo',
      },
    ],
    plannerEntries: {
      '10:00': { text: 'Bloque profundo', done: false, mode: 'focus' },
      '16:00': { text: 'Cerrar día', done: true, mode: 'facil' },
      '19:00': { text: 'Caminar tranquilo', done: false, mode: 're' },
    },
    yearlyGoals: {
      weekly: {
        '2026': {
          '51': { text: 'Publicar versión final', done: false },
        },
      },
      monthly: {
        '2026': {
          '12': { text: 'Consolidar hábitos', done: true },
        },
      },
    },
    metrics: {
      pomodoroCount: 14,
      breathingCycles: 9,
      todayPomodoros: 3,
      todayBreathingCycles: 1,
      dailyHistory: [
        {
          dateKey: '2026-12-17',
          objective: 'Avanzar diseño',
          objectiveDone: true,
          priorityDone: 4,
          priorityTotal: 5,
          hourlyDone: 3,
          hourlyTotal: 5,
          pomodoros: 4,
          breathingCycles: 2,
          notesCount: 3,
        },
      ],
    },
  };

  const xls = buildFullBackupXlsContent(sample);
  assert.match(xls, /ss:Name="Resumen"/);
  assert.match(xls, /ss:Name="Objetivos Anuales"/);
  assert.match(xls, /ss:Name="Historial Diario"/);

  const parsed = parseFullBackupXlsContent(xls);
  assert.deepEqual(parsed, sample);
});

test('parseFullBackupXlsContent throws clear error for invalid files', () => {
  assert.throws(
    () => parseFullBackupXlsContent('hello world'),
    /respaldo Excel/
  );
});

test('evaluateHabitEstablishment interprets collecting, established, forming, and needs_support states', () => {
  const mkDay = (
    dateKey: string,
    pDone: number,
    pTot: number,
    hDone: number,
    hTot: number,
    completedHabitIds?: string[]
  ): DailyHistoryEntry => ({
    dateKey,
    objective: '',
    objectiveDone: false,
    priorityDone: pDone,
    priorityTotal: pTot,
    hourlyDone: hDone,
    hourlyTotal: hTot,
    pomodoros: 1,
    breathingCycles: 1,
    notesCount: 0,
    ...(completedHabitIds ? { completedHabitIds } : {}),
  });

  // Collecting (< 3 days)
  const collecting = evaluateHabitEstablishment([mkDay('2026-12-17', 5, 5, 4, 5)]);
  assert.equal(collecting.overall.status, 'collecting');

  // Established (>= 7 days, >= 75% avg, >= 5 consistent days)
  const strongHistory = Array.from({ length: 7 }, (_, i) =>
    mkDay(`2026-12-0${i + 1}`, 8, 9, 4, 5, ['ph-f1', 'hh-t5'])
  );
  const established = evaluateHabitEstablishment(strongHistory);
  assert.equal(established.overall.status, 'established');
  assert.equal(established.priority.status, 'established');
  assert.equal(established.hourly.status, 'established');

  // Forming with upward trend
  const risingHistory = [
    mkDay('2026-12-01', 1, 9, 1, 5),
    mkDay('2026-12-02', 2, 9, 1, 5),
    mkDay('2026-12-03', 4, 9, 2, 5),
    mkDay('2026-12-04', 5, 9, 3, 5),
  ];
  const rising = evaluateHabitEstablishment(risingHistory);
  assert.equal(rising.overall.trend, 'up');
  assert.equal(rising.overall.status, 'forming');

  // Needs support (< 50%, steady/down)
  const lowHistory = [
    mkDay('2026-12-01', 2, 9, 1, 5),
    mkDay('2026-12-02', 1, 9, 1, 5),
    mkDay('2026-12-03', 2, 9, 0, 5),
    mkDay('2026-12-04', 1, 9, 1, 5),
  ];
  const low = evaluateHabitEstablishment(lowHistory);
  assert.equal(low.overall.status, 'needs_support');

  // Individual habits
  const individual = evaluateIndividualHabitEstablishment(
    [
      { id: 'ph-f1', text: 'Silencio', done: true },
      { id: 'ph-f2', text: 'Arte', done: false },
    ],
    strongHistory,
    '2026-12-18'
  );
  assert.equal(individual[0].status, 'established');
  assert.equal(individual[0].doneDays, 8);
  assert.equal(individual[1].status, 'needs_support');
  assert.equal(individual[1].doneDays, 0);
});

test('completedHabitIds round-trips cleanly through Excel backup', () => {
  const sample: AnclaBackupPayload = {
    version: 1,
    exportedAtISO: '2026-12-18T15:00:00.000Z',
    theme: 'light',
    activeDate: '2026-12-18',
    recipientEmail: '',
    pomodoroMinutes: 25,
    compass: {
      objective: '',
      objectiveDone: false,
      secondaryGoals: [
        { id: 'sec-1', text: '', done: false },
        { id: 'sec-2', text: '', done: false },
        { id: 'sec-3', text: '', done: false },
      ],
    },
    plan: { priority: '', optional1: '', optional2: '' },
    ttsConfig: { enabled: true, halfwayMessage: 'Mitad', endMessage: 'Fin' },
    priorityHabits: [{ id: 'ph-f1', text: 'Silencio', done: true }],
    hourlyHabits: [{ id: 'hh-t5', timeHHMM: '20:00', text: 'Bañarme', done: false }],
    notes: [],
    plannerEntries: {},
    yearlyGoals: { weekly: {}, monthly: {} },
    metrics: {
      pomodoroCount: 1,
      breathingCycles: 1,
      todayPomodoros: 1,
      todayBreathingCycles: 1,
      dailyHistory: [
        {
          dateKey: '2026-12-17',
          objective: 'Día',
          objectiveDone: true,
          priorityDone: 1,
          priorityTotal: 1,
          hourlyDone: 0,
          hourlyTotal: 1,
          pomodoros: 1,
          breathingCycles: 1,
          notesCount: 0,
          completedHabitIds: ['ph-f1', 'hh-t5'],
        },
      ],
    },
  };
  const parsed = parseFullBackupXlsContent(buildFullBackupXlsContent(sample));
  assert.deepEqual(parsed.metrics.dailyHistory[0].completedHabitIds, ['ph-f1', 'hh-t5']);
});

test('computeHabitStreaks computes longest and current consecutive day streaks accurately', () => {
  const mk = (dateKey: string, ids: string[]): DailyHistoryEntry => ({
    dateKey,
    objective: '',
    objectiveDone: false,
    priorityDone: ids.length,
    priorityTotal: 2,
    hourlyDone: 0,
    hourlyTotal: 0,
    pomodoros: 0,
    breathingCycles: 0,
    notesCount: 0,
    completedHabitIds: ids,
  });

  const history = [
    mk('2026-12-10', ['h1']),
    mk('2026-12-11', ['h1']),
    mk('2026-12-12', ['h1']),
    mk('2026-12-13', ['h1']), // 4-day longest streak
    mk('2026-12-14', []),     // gap
    mk('2026-12-19', ['h1']),
    mk('2026-12-20', ['h1']),
  ];

  // Not yet checked today (2026-12-21): keeps 2-day active streak from yesterday
  assert.deepEqual(computeHabitStreaks('h1', history, false, '2026-12-21'), {
    currentStreak: 2,
    longestStreak: 4,
  });

  // Checked today (2026-12-21): grows active streak to 3 while longest stays 4
  assert.deepEqual(computeHabitStreaks('h1', history, true, '2026-12-21'), {
    currentStreak: 3,
    longestStreak: 4,
  });

  // No completions at all
  assert.deepEqual(computeHabitStreaks('missing', history, false, '2026-12-21'), {
    currentStreak: 0,
    longestStreak: 0,
  });
});

test('buildHabitDailySeries builds chronological points with tracked, done, and live today flags', () => {
  const mk = (dateKey: string, ids: string[]): DailyHistoryEntry => ({
    dateKey,
    objective: '',
    objectiveDone: false,
    priorityDone: ids.length,
    priorityTotal: 1,
    hourlyDone: 0,
    hourlyTotal: 0,
    pomodoros: 0,
    breathingCycles: 0,
    notesCount: 0,
    completedHabitIds: ids,
  });

  const history = [
    mk('2026-12-20', ['h1']),
    mk('2026-12-21', []),
    mk('2026-12-22', ['h1']),
  ];

  const series = buildHabitDailySeries('h1', history, 7, '2026-12-23', true);
  assert.equal(series.length, 7);
  assert.equal(series[0].dateKey, '2026-12-17');
  assert.equal(series[0].tracked, false);
  assert.equal(series[0].done, false);
  assert.equal(series[3].dateKey, '2026-12-20');
  assert.equal(series[3].tracked, true);
  assert.equal(series[3].done, true);
  assert.equal(series[4].dateKey, '2026-12-21');
  assert.equal(series[4].tracked, true);
  assert.equal(series[4].done, false);
  assert.equal(series[6].dateKey, '2026-12-23');
  assert.equal(series[6].isToday, true);
  assert.equal(series[6].done, true);
  assert.equal(series[6].tracked, true);
});

