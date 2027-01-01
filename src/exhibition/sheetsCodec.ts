import type {
  HabitArea,
  HabitFrequency,
  HabitItem,
  ProgramMeta,
  ProjectData,
  ProjectTrack,
  ReadingCategory,
  ReadingItem,
  ReadingStatus,
  SheetDiffSummary,
  SimplicityLevel,
  TaskItem,
  TaskLevel,
  TaskStatus,
} from './types';
import { todayISO } from './dates';

export const SHEET_TABS = {
  TASKS: 'Expo_Tareas',
  HABITS: 'Expo_Habitos',
  READINGS: 'Expo_Lecturas',
  PROGRAM: 'Expo_Programa',
} as const;

export const TASK_HEADERS = [
  'ID',
  'Titulo',
  'Descripcion',
  'Eje',
  'Nivel',
  'PadreID',
  'Inicio',
  'Fin',
  'Horas',
  'Simplicidad',
  'Estado',
  'Dependencias',
  'VinculoEducativo',
  'Lugar',
  'Notas',
  'Actualizado',
];

export const HABIT_HEADERS = [
  'ID',
  'Titulo',
  'Area',
  'Frecuencia',
  'MetaSemanal',
  'FechasCompletadas',
  'Notas',
  'Actualizado',
];

export const READING_HEADERS = [
  'ID',
  'Titulo',
  'Autor',
  'Categoria',
  'Estado',
  'PaginasTotal',
  'PaginasLeidas',
  'TareaVinculadaID',
  'CitaClave',
  'NotaRapida',
  'URL',
  'Actualizado',
];

export const PROGRAM_HEADERS = ['Clave', 'Valor'];

/**
 * Extracts a Google Sheets spreadsheet ID from a full URL or raw ID.
 */
export function parseSpreadsheetId(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  const urlMatch = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]{15,})/);
  if (urlMatch) return urlMatch[1];
  if (/^[a-zA-Z0-9-_]{15,}$/.test(trimmed)) return trimmed;
  return null;
}

function asStr(value: unknown): string {
  return value === null || value === undefined ? '' : String(value).trim();
}

const VALID_TRACKS: ProjectTrack[] = [
  'Producción artística',
  'Programa educativo',
  'Curaduría y espacio',
  'Investigación',
  'Difusión y catálogo',
];

const VALID_LEVELS: TaskLevel[] = ['exposicion', 'fase', 'objetivo', 'tarea'];
const VALID_STATUSES: TaskStatus[] = ['pendiente', 'en_curso', 'bloqueada', 'completada'];
const VALID_HABIT_AREAS: HabitArea[] = ['Estudio', 'Investigación', 'Pedagogía', 'Documentación', 'Bienestar'];
const VALID_HABIT_FREQ: HabitFrequency[] = ['diario', '3x semana', 'semanal'];
const VALID_READING_STATUS: ReadingStatus[] = ['por_leer', 'leyendo', 'leida'];
const VALID_READING_CAT: ReadingCategory[] = [
  'Teoría del arte',
  'Pedagogía',
  'Referencia técnica',
  'Catálogo',
  'Ensayo',
];

export function serializeTasksToRows(tasks: TaskItem[]): string[][] {
  return [
    TASK_HEADERS,
    ...tasks.map((t) => [
      t.id,
      t.title,
      t.description,
      t.track,
      t.level,
      t.parentId || '',
      t.startDate,
      t.endDate,
      String(t.effortHours),
      String(t.simplicity),
      t.status,
      t.dependsOn.join(','),
      t.educationalLink,
      t.locationOrVenue,
      t.notes,
      t.updatedAt,
    ]),
  ];
}

export function parseTasksFromRows(rows: unknown[][]): TaskItem[] {
  if (!rows || rows.length < 2) return [];
  const tasks: TaskItem[] = [];
  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    if (!r || r.length === 0) continue;
    const title = asStr(r[1]);
    if (!title) continue;
    const id = asStr(r[0]) || `t-row-${i}`;
    const trackRaw = asStr(r[3]) as ProjectTrack;
    const levelRaw = asStr(r[4]).toLowerCase() as TaskLevel;
    const statusRaw = asStr(r[10]).toLowerCase() as TaskStatus;
    const simpNum = Number(r[9]);
    const simplicity: SimplicityLevel = simpNum === 1 ? 1 : simpNum === 3 ? 3 : 2;
    const effortRaw = Number(r[8]);
    const deps = asStr(r[11])
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const startDate = asStr(r[6]) || todayISO();
    const endDate = asStr(r[7]) || startDate;

    tasks.push({
      id,
      title,
      description: asStr(r[2]),
      track: VALID_TRACKS.includes(trackRaw) ? trackRaw : 'Producción artística',
      level: VALID_LEVELS.includes(levelRaw) ? levelRaw : 'tarea',
      parentId: asStr(r[5]) || null,
      startDate,
      endDate,
      effortHours: Number.isFinite(effortRaw) && effortRaw >= 0 ? effortRaw : 2,
      simplicity,
      status: VALID_STATUSES.includes(statusRaw) ? statusRaw : 'pendiente',
      dependsOn: deps,
      educationalLink: asStr(r[12]),
      locationOrVenue: asStr(r[13]),
      notes: asStr(r[14]),
      updatedAt: asStr(r[15]) || new Date().toISOString(),
    });
  }
  return tasks;
}

export function serializeHabitsToRows(habits: HabitItem[]): string[][] {
  return [
    HABIT_HEADERS,
    ...habits.map((h) => [
      h.id,
      h.title,
      h.area,
      h.frequency,
      String(h.targetPerWeek),
      h.completedDates.join(','),
      h.notes,
      h.updatedAt,
    ]),
  ];
}

export function parseHabitsFromRows(rows: unknown[][]): HabitItem[] {
  if (!rows || rows.length < 2) return [];
  const habits: HabitItem[] = [];
  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    if (!r || r.length === 0) continue;
    const title = asStr(r[1]);
    if (!title) continue;
    const areaRaw = asStr(r[2]) as HabitArea;
    const freqRaw = asStr(r[3]) as HabitFrequency;
    const targetNum = Number(r[4]);
    const dates = asStr(r[5])
      .split(',')
      .map((s) => s.trim())
      .filter((s) => /^\d{4}-\d{2}-\d{2}$/.test(s));

    habits.push({
      id: asStr(r[0]) || `h-row-${i}`,
      title,
      area: VALID_HABIT_AREAS.includes(areaRaw) ? areaRaw : 'Estudio',
      frequency: VALID_HABIT_FREQ.includes(freqRaw) ? freqRaw : 'diario',
      targetPerWeek: Number.isFinite(targetNum) && targetNum > 0 ? targetNum : 5,
      completedDates: Array.from(new Set(dates)).sort(),
      notes: asStr(r[6]),
      updatedAt: asStr(r[7]) || new Date().toISOString(),
    });
  }
  return habits;
}

export function serializeReadingsToRows(readings: ReadingItem[]): string[][] {
  return [
    READING_HEADERS,
    ...readings.map((b) => [
      b.id,
      b.title,
      b.author,
      b.category,
      b.status,
      String(b.pagesTotal),
      String(b.pagesRead),
      b.linkedTaskId || '',
      b.keyQuote,
      b.quickNote,
      b.url,
      b.updatedAt,
    ]),
  ];
}

export function parseReadingsFromRows(rows: unknown[][]): ReadingItem[] {
  if (!rows || rows.length < 2) return [];
  const readings: ReadingItem[] = [];
  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    if (!r || r.length === 0) continue;
    const title = asStr(r[1]);
    if (!title) continue;
    const catRaw = asStr(r[3]) as ReadingCategory;
    const statusRaw = asStr(r[4]) as ReadingStatus;
    const pagesTotal = Number(r[5]);
    const pagesRead = Number(r[6]);

    readings.push({
      id: asStr(r[0]) || `r-row-${i}`,
      title,
      author: asStr(r[2]),
      category: VALID_READING_CAT.includes(catRaw) ? catRaw : 'Teoría del arte',
      status: VALID_READING_STATUS.includes(statusRaw) ? statusRaw : 'por_leer',
      pagesTotal: Number.isFinite(pagesTotal) && pagesTotal >= 0 ? pagesTotal : 0,
      pagesRead: Number.isFinite(pagesRead) && pagesRead >= 0 ? pagesRead : 0,
      linkedTaskId: asStr(r[7]) || null,
      keyQuote: asStr(r[8]),
      quickNote: asStr(r[9]),
      url: asStr(r[10]),
      updatedAt: asStr(r[11]) || new Date().toISOString(),
    });
  }
  return readings;
}

export function serializeProgramMetaToRows(meta: ProgramMeta): string[][] {
  return [
    PROGRAM_HEADERS,
    ['title', meta.title],
    ['subtitle', meta.subtitle],
    ['educationalInstitution', meta.educationalInstitution],
    ['curatorOrTutor', meta.curatorOrTutor],
    ['academicCycleStart', meta.academicCycleStart],
    ['academicCycleEnd', meta.academicCycleEnd],
    ['exhibitionDate', meta.exhibitionDate],
    ['studentSyndromeActive', String(meta.studentSyndromeActive)],
    ['studentSyndromeFactor', String(meta.studentSyndromeFactor)],
    ['studentSyndromeAnchorDate', meta.studentSyndromeAnchorDate],
  ];
}

export function parseProgramMetaFromRows(
  rows: unknown[][],
  fallback: ProgramMeta
): ProgramMeta {
  if (!rows || rows.length < 2) return fallback;
  const map = new Map<string, string>();
  for (let i = 1; i < rows.length; i++) {
    const k = asStr(rows[i]?.[0]);
    if (k) map.set(k, asStr(rows[i]?.[1]));
  }
  const factorNum = Number(map.get('studentSyndromeFactor'));
  return {
    title: map.get('title') || fallback.title,
    subtitle: map.get('subtitle') ?? fallback.subtitle,
    educationalInstitution: map.get('educationalInstitution') ?? fallback.educationalInstitution,
    curatorOrTutor: map.get('curatorOrTutor') ?? fallback.curatorOrTutor,
    academicCycleStart: map.get('academicCycleStart') || fallback.academicCycleStart,
    academicCycleEnd: map.get('academicCycleEnd') || fallback.academicCycleEnd,
    exhibitionDate: map.get('exhibitionDate') || fallback.exhibitionDate,
    studentSyndromeActive: map.has('studentSyndromeActive')
      ? map.get('studentSyndromeActive') === 'true'
      : fallback.studentSyndromeActive,
    studentSyndromeFactor:
      Number.isFinite(factorNum) && factorNum > 0 && factorNum < 1
        ? factorNum
        : fallback.studentSyndromeFactor,
    studentSyndromeAnchorDate:
      map.get('studentSyndromeAnchorDate') || fallback.studentSyndromeAnchorDate,
  };
}

function taskSignature(t: TaskItem): string {
  return JSON.stringify([
    t.title,
    t.description,
    t.track,
    t.level,
    t.parentId || '',
    t.startDate,
    t.endDate,
    t.effortHours,
    t.simplicity,
    t.status,
    [...t.dependsOn].sort().join(','),
    t.educationalLink,
    t.locationOrVenue,
    t.notes,
  ]);
}

function habitSignature(h: HabitItem): string {
  return JSON.stringify([
    h.title,
    h.area,
    h.frequency,
    h.targetPerWeek,
    [...h.completedDates].sort().join(','),
    h.notes,
  ]);
}

function readingSignature(r: ReadingItem): string {
  return JSON.stringify([
    r.title,
    r.author,
    r.category,
    r.status,
    r.pagesTotal,
    r.pagesRead,
    r.linkedTaskId || '',
    r.keyQuote,
    r.quickNote,
    r.url,
  ]);
}

/**
 * Computes a human-readable diff summary when replacing `current` with `incoming`.
 */
export function computeProjectDiff(current: ProjectData, incoming: ProjectData): SheetDiffSummary {
  const details: string[] = [];

  const curTasks = new Map(current.tasks.map((t) => [t.id, t]));
  const incTasks = new Map(incoming.tasks.map((t) => [t.id, t]));

  let tasksAdded = 0;
  let tasksUpdated = 0;
  let tasksRemoved = 0;

  for (const [id, inc] of incTasks) {
    const cur = curTasks.get(id);
    if (!cur) {
      tasksAdded++;
      if (details.length < 8) details.push(`+ Tarea: ${inc.title}`);
    } else if (taskSignature(cur) !== taskSignature(inc)) {
      tasksUpdated++;
      if (details.length < 8) details.push(`~ Tarea modificada: ${inc.title}`);
    }
  }
  for (const [id, cur] of curTasks) {
    if (!incTasks.has(id)) {
      tasksRemoved++;
      if (details.length < 8) details.push(`− Tarea quitada: ${cur.title}`);
    }
  }

  const curHabits = new Map(current.habits.map((h) => [h.id, h]));
  const incHabits = new Map(incoming.habits.map((h) => [h.id, h]));
  let habitsChanged = 0;
  for (const [id, inc] of incHabits) {
    const cur = curHabits.get(id);
    if (!cur || habitSignature(cur) !== habitSignature(inc)) habitsChanged++;
  }
  for (const id of curHabits.keys()) {
    if (!incHabits.has(id)) habitsChanged++;
  }

  const curReads = new Map(current.readings.map((r) => [r.id, r]));
  const incReads = new Map(incoming.readings.map((r) => [r.id, r]));
  let readingsChanged = 0;
  for (const [id, inc] of incReads) {
    const cur = curReads.get(id);
    if (!cur || readingSignature(cur) !== readingSignature(inc)) readingsChanged++;
  }
  for (const id of curReads.keys()) {
    if (!incReads.has(id)) readingsChanged++;
  }

  const metaChanged = JSON.stringify(current.meta) !== JSON.stringify(incoming.meta);

  return {
    tasksAdded,
    tasksUpdated,
    tasksRemoved,
    habitsChanged,
    readingsChanged,
    metaChanged,
    details,
  };
}

export function rowsToCsv(rows: string[][]): string {
  return rows
    .map((row) =>
      row
        .map((cell) => {
          const val = cell ?? '';
          if (/[",\n\r]/.test(val)) {
            return `"${val.replace(/"/g, '""')}"`;
          }
          return val;
        })
        .join(',')
    )
    .join('\n');
}

export function sanitizeExhibitionProject(
  raw: unknown,
  fallback: ProjectData
): ProjectData {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return fallback;
  }
  const obj = raw as Record<string, unknown>;
  const rawMeta =
    obj.meta && typeof obj.meta === 'object' && !Array.isArray(obj.meta)
      ? (obj.meta as Record<string, unknown>)
      : {};

  const factorNum = Number(rawMeta.studentSyndromeFactor);
  const meta: ProgramMeta = {
    title:
      typeof rawMeta.title === 'string' && rawMeta.title.trim()
        ? rawMeta.title.trim()
        : fallback.meta.title,
    subtitle:
      typeof rawMeta.subtitle === 'string'
        ? rawMeta.subtitle
        : fallback.meta.subtitle,
    educationalInstitution:
      typeof rawMeta.educationalInstitution === 'string'
        ? rawMeta.educationalInstitution
        : fallback.meta.educationalInstitution,
    curatorOrTutor:
      typeof rawMeta.curatorOrTutor === 'string'
        ? rawMeta.curatorOrTutor
        : fallback.meta.curatorOrTutor,
    academicCycleStart:
      typeof rawMeta.academicCycleStart === 'string' &&
      /^\d{4}-\d{2}-\d{2}$/.test(rawMeta.academicCycleStart)
        ? rawMeta.academicCycleStart
        : fallback.meta.academicCycleStart,
    academicCycleEnd:
      typeof rawMeta.academicCycleEnd === 'string' &&
      /^\d{4}-\d{2}-\d{2}$/.test(rawMeta.academicCycleEnd)
        ? rawMeta.academicCycleEnd
        : fallback.meta.academicCycleEnd,
    exhibitionDate:
      typeof rawMeta.exhibitionDate === 'string' &&
      /^\d{4}-\d{2}-\d{2}$/.test(rawMeta.exhibitionDate)
        ? rawMeta.exhibitionDate
        : fallback.meta.exhibitionDate,
    studentSyndromeActive:
      typeof rawMeta.studentSyndromeActive === 'boolean'
        ? rawMeta.studentSyndromeActive
        : fallback.meta.studentSyndromeActive,
    studentSyndromeFactor:
      Number.isFinite(factorNum) && factorNum > 0 && factorNum < 1
        ? factorNum
        : fallback.meta.studentSyndromeFactor,
    studentSyndromeAnchorDate:
      typeof rawMeta.studentSyndromeAnchorDate === 'string' &&
      /^\d{4}-\d{2}-\d{2}$/.test(rawMeta.studentSyndromeAnchorDate)
        ? rawMeta.studentSyndromeAnchorDate
        : fallback.meta.studentSyndromeAnchorDate,
  };

  const tasks: TaskItem[] = Array.isArray(obj.tasks)
    ? parseTasksFromRows([
        TASK_HEADERS,
        ...obj.tasks
          .filter((t): t is Record<string, unknown> => Boolean(t) && typeof t === 'object')
          .map((t) => [
            asStr(t.id),
            asStr(t.title),
            asStr(t.description),
            asStr(t.track),
            asStr(t.level),
            asStr(t.parentId),
            asStr(t.startDate),
            asStr(t.endDate),
            String(t.effortHours ?? 2),
            String(t.simplicity ?? 2),
            asStr(t.status),
            Array.isArray(t.dependsOn) ? t.dependsOn.map(asStr).join(',') : asStr(t.dependsOn),
            asStr(t.educationalLink),
            asStr(t.locationOrVenue),
            asStr(t.notes),
            asStr(t.updatedAt),
          ]),
      ])
    : [];

  const habits: HabitItem[] = Array.isArray(obj.habits)
    ? parseHabitsFromRows([
        HABIT_HEADERS,
        ...obj.habits
          .filter((h): h is Record<string, unknown> => Boolean(h) && typeof h === 'object')
          .map((h) => [
            asStr(h.id),
            asStr(h.title),
            asStr(h.area),
            asStr(h.frequency),
            String(h.targetPerWeek ?? 5),
            Array.isArray(h.completedDates)
              ? h.completedDates.map(asStr).join(',')
              : asStr(h.completedDates),
            asStr(h.notes),
            asStr(h.updatedAt),
          ]),
      ])
    : [];

  const readings: ReadingItem[] = Array.isArray(obj.readings)
    ? parseReadingsFromRows([
        READING_HEADERS,
        ...obj.readings
          .filter((r): r is Record<string, unknown> => Boolean(r) && typeof r === 'object')
          .map((r) => [
            asStr(r.id),
            asStr(r.title),
            asStr(r.author),
            asStr(r.category),
            asStr(r.status),
            String(r.pagesTotal ?? 0),
            String(r.pagesRead ?? 0),
            asStr(r.linkedTaskId),
            asStr(r.keyQuote),
            asStr(r.quickNote),
            asStr(r.url),
            asStr(r.updatedAt),
          ]),
      ])
    : [];

  return { meta, tasks, habits, readings };
}

export function sanitizeExhibitionNodePositions(
  raw: unknown
): Record<string, { x: number; y: number }> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const out: Record<string, { x: number; y: number }> = {};
  for (const [key, val] of Object.entries(raw as Record<string, unknown>)) {
    if (!key || !val || typeof val !== 'object') continue;
    const rec = val as { x?: unknown; y?: unknown };
    const x = Number(rec.x);
    const y = Number(rec.y);
    if (Number.isFinite(x) && Number.isFinite(y)) {
      out[key] = { x: Math.round(x), y: Math.round(y) };
    }
  }
  return out;
}

