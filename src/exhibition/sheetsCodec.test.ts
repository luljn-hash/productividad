import test from 'node:test';
import assert from 'node:assert/strict';
import type { ProjectData } from './types';
import {
  computeProjectDiff,
  parseHabitsFromRows,
  parseProgramMetaFromRows,
  parseReadingsFromRows,
  parseSpreadsheetId,
  parseTasksFromRows,
  rowsToCsv,
  serializeHabitsToRows,
  serializeProgramMetaToRows,
  serializeReadingsToRows,
  serializeTasksToRows,
} from './sheetsCodec';

test('parseSpreadsheetId extracts ID from full URL or raw ID', () => {
  const url =
    'https://docs.google.com/spreadsheets/d/1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms/edit#gid=0';
  assert.equal(parseSpreadsheetId(url), '1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms');
  assert.equal(
    parseSpreadsheetId('1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms'),
    '1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms'
  );
  assert.equal(parseSpreadsheetId('https://example.com/nope'), null);
  assert.equal(parseSpreadsheetId(''), null);
});

const sampleData: ProjectData = {
  meta: {
    title: 'Memorias del Agua',
    subtitle: 'Proyecto curatorial anual',
    educationalInstitution: 'Facultad de Artes',
    curatorOrTutor: 'Dra. Elena Ríos',
    academicCycleStart: '2026-01-15',
    academicCycleEnd: '2026-12-10',
    exhibitionDate: '2026-11-18',
    studentSyndromeActive: true,
    studentSyndromeFactor: 0.5,
    studentSyndromeAnchorDate: '2026-03-01',
  },
  tasks: [
    {
      id: 't1',
      title: 'Maqueta museográfica',
      description: 'Escala 1:25',
      track: 'Curaduría y espacio',
      level: 'objetivo',
      parentId: 'f1',
      startDate: '2026-04-01',
      endDate: '2026-04-20',
      effortHours: 12,
      simplicity: 2,
      status: 'en_curso',
      dependsOn: ['t0'],
      educationalLink: 'Taller de diseño espacial',
      locationOrVenue: 'Sala B',
      notes: 'Revisar iluminación',
      updatedAt: '2026-03-10T10:00:00.000Z',
    },
  ],
  habits: [
    {
      id: 'h1',
      title: 'Dibujo en cuaderno',
      area: 'Estudio',
      frequency: 'diario',
      targetPerWeek: 7,
      completedDates: ['2026-03-01', '2026-03-02'],
      notes: '30 minutos',
      updatedAt: '2026-03-02T10:00:00.000Z',
    },
  ],
  readings: [
    {
      id: 'r1',
      title: 'Poética del espacio',
      author: 'Gaston Bachelard',
      category: 'Teoría del arte',
      status: 'leyendo',
      pagesTotal: 250,
      pagesRead: 95,
      linkedTaskId: 't1',
      keyQuote: 'La casa alberga el ensueño.',
      quickNote: 'Capítulos 2 y 4',
      url: '',
      updatedAt: '2026-03-02T10:00:00.000Z',
    },
  ],
};

test('round-trip serialization preserves tasks, habits, readings, and metadata', () => {
  const tasks = parseTasksFromRows(serializeTasksToRows(sampleData.tasks));
  assert.deepEqual(tasks, sampleData.tasks);

  const habits = parseHabitsFromRows(serializeHabitsToRows(sampleData.habits));
  assert.deepEqual(habits, sampleData.habits);

  const readings = parseReadingsFromRows(serializeReadingsToRows(sampleData.readings));
  assert.deepEqual(readings, sampleData.readings);

  const meta = parseProgramMetaFromRows(
    serializeProgramMetaToRows(sampleData.meta),
    { ...sampleData.meta, title: 'Fallback' }
  );
  assert.deepEqual(meta, sampleData.meta);
});

test('computeProjectDiff accurately counts additions, modifications, and removals', () => {
  const incoming: ProjectData = {
    ...sampleData,
    tasks: [
      { ...sampleData.tasks[0], title: 'Maqueta museográfica v2' },
      {
        ...sampleData.tasks[0],
        id: 't2',
        title: 'Ficha técnica educativa',
      },
    ],
  };
  const diff = computeProjectDiff(sampleData, incoming);
  assert.equal(diff.tasksAdded, 1);
  assert.equal(diff.tasksUpdated, 1);
  assert.equal(diff.tasksRemoved, 0);
  assert.equal(diff.metaChanged, false);
});

test('rowsToCsv escapes commas and quotes properly', () => {
  const csv = rowsToCsv([
    ['Titulo', 'Nota'],
    ['Obra, "Serie A"', 'Simple'],
  ]);
  assert.equal(csv, 'Titulo,Nota\n"Obra, ""Serie A""",Simple');
});
