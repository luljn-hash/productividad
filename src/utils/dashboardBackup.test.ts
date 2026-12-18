import assert from 'node:assert/strict';
import test from 'node:test';
import {
  AnclaBackupPayload,
  buildFullBackupXlsContent,
  countYearlyGoalsProgress,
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
      '16:00': { text: 'Cerrar día', done: true },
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
