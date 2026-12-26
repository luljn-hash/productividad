import test from 'node:test';
import assert from 'node:assert/strict';
import {
  FULL_SHEET_TAB_NAMES,
  buildFullSheetWorkbookXml,
} from './fullSheetExport';
import { createDefaultCompass, createDefaultTtsConfig } from './anclaLogic';
import {
  createDefaultMetrics,
  createEmptyYearlyGoals,
} from './dashboardBackup';
import { createDefaultDayReviewState } from './dayReview';
import { createEmptyHabitColumns } from './habitColumns';
import { createEmptyPeriodPlannerState } from './periodPlanner';
import { AnclaSyncSnapshot } from './sheetsSync';

function createSampleSnapshot(): AnclaSyncSnapshot {
  const periodPlanner = createEmptyPeriodPlannerState();
  const group = periodPlanner.matrix!.groups[0];
  const row = group.rows[0];
  row.cells['2026-12-26'] = 'Revisar presupuesto <final>';
  row.cellModes = { '2026-12-26': 'focus' };
  group.backlog = [
    {
      id: 'bl-1',
      text: '=SUM(A1:A2) peligroso',
      mode: 'facil',
      note: 'Verificar fórmula',
      done: false,
    },
  ];

  return {
    version: 1,
    updatedAtISO: '2026-12-26T10:00:00.000Z',
    activeDate: '2026-12-26',
    theme: 'light',
    recipientEmail: '',
    pomodoroMinutes: 25,
    compass: {
      ...createDefaultCompass(),
      objective: 'Cerrar entregable',
      objectiveDone: true,
    },
    plan: { priority: 'Enfoque', optional1: '', optional2: '' },
    ttsConfig: createDefaultTtsConfig(),
    priorityHabits: [{ id: 'ph-1', text: 'Meditar 10 min', done: true }],
    hourlyHabits: [{ id: 'hh-1', timeHHMM: '10:00', text: 'Pausa visual', done: false }],
    notes: [
      {
        id: 'n-1',
        text: 'Nota con & caracteres <especiales>',
        sentAtISO: '2026-12-26T09:00:00.000Z',
        mailtoHref: '',
        tags: ['enfoque'],
      },
    ],
    plannerEntries: {
      '09:00': { text: 'Bloque deep', done: true, mode: 'focus', recurring: true },
    },
    yearlyGoals: {
      ...createEmptyYearlyGoals(),
      monthly: { '2026': { '12': { text: 'Consolidar hábitos', done: false } } },
    },
    metrics: {
      ...createDefaultMetrics(),
      pomodoroCount: 12,
      todayPomodoros: 2,
    },
    sundayChecklist: [{ id: 'sun-1', text: 'Revisar semana', done: true }],
    dayReview: createDefaultDayReviewState('2026-12-26'),
    habitColumns: createEmptyHabitColumns(),
    dialogueRows: [
      { id: 'd-1', speaker: 'Speaker 1:', portuguese: 'Olá', spanish: 'Hola', translation: 'Oi' },
    ],
    scriptRows: [
      { id: 's-1', speaker: 'Speaker 2:', portuguese: 'Tudo bem', spanish: 'Todo bien', translation: 'Tudo bem' },
    ],
    periodPlanner,
    learningObjectives: [
      {
        id: 'l-1',
        dimension: 'nuevos',
        text: 'Aprender atajos',
        tags: ['tech'],
        done: false,
        createdAtISO: '2026-12-26T09:00:00.000Z',
      },
    ],
    recurringTasks: [
      {
        id: 'r-1',
        text: 'Lectura matinal',
        timeSlot: '08:00',
        mode: 'habitos',
        daysOfWeek: [1, 3, 5],
        active: true,
      },
    ],
    focusTasks: [{ id: 'f-1', text: 'Escribir guion', mode: 'focus' }],
    planningTips: [{ id: 'tip-1', title: 'Respirar', body: 'Antes de abrir correo', color: '#6B8E78' }],
    planningTipsChecks: { dateKey: '2026-12-26', checkedIds: ['tip-1'] },
    dayClosingItems: [{ id: 'close-1', text: 'Dejar audios listos', note: 'Para mañana' }],
    dayClosingChecks: { dateKey: '2026-12-26', checkedIds: ['close-1'] },
    growthAreas: [
      {
        id: 'area-snca',
        title: 'SNCA',
        status: 'trabajando',
        linkedHabitIds: ['ph-1', 'hh-1'],
        items: [{ id: 'i-1', text: 'Silencio 1 hora', status: 'expandiendo', note: 'Sin móvil' }],
      },
    ],
  };
}

test('buildFullSheetWorkbookXml includes every ANCLA tab and resolves data', () => {
  const snapshot = createSampleSnapshot();
  const xml = buildFullSheetWorkbookXml(snapshot);

  assert.match(xml, /^<\?xml version="1\.0" encoding="UTF-8"\?>/);
  assert.match(xml, /<Workbook /);

  for (const tabName of FULL_SHEET_TAB_NAMES) {
    assert.ok(
      xml.includes(`<Worksheet ss:Name="${tabName}">`),
      `Missing worksheet tab: ${tabName}`
    );
  }

  // Matrix cell, backlog task, closing checklist, tips, growth area linked habits
  assert.ok(xml.includes('Revisar presupuesto &lt;final&gt;'));
  assert.ok(xml.includes('Dejar audios listos'));
  assert.ok(xml.includes('Antes de abrir correo'));
  assert.ok(xml.includes('Meditar 10 min, 10:00 Pausa visual'));
  assert.ok(xml.includes('Silencio 1 hora'));
  assert.ok(xml.includes('Nota con &amp; caracteres &lt;especiales&gt;'));
  assert.ok(xml.includes('Lectura matinal'));
  assert.ok(xml.includes('Escribir guion'));
  assert.ok(xml.includes('Revisar semana'));
});

test('buildFullSheetWorkbookXml neutralizes formula injection and omits secrets', () => {
  const snapshot = createSampleSnapshot() as AnclaSyncSnapshot & {
    token?: string;
    endpointUrl?: string;
  };
  snapshot.token = 'super_secret_token_value';
  snapshot.endpointUrl = 'https://script.google.com/macros/s/secret/exec';

  const xml = buildFullSheetWorkbookXml(snapshot);

  assert.ok(xml.includes("&apos;=SUM(A1:A2) peligroso") || xml.includes("&#39;=SUM(A1:A2) peligroso") || xml.includes("'=SUM(A1:A2) peligroso"));
  assert.ok(!xml.includes('super_secret_token_value'));
  assert.ok(!xml.includes('script.google.com/macros/s/secret'));
});
