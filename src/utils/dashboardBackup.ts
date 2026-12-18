import { DailyCompass, DailyPlan, ThoughtNote, TtsConfig } from './anclaLogic';
import { PlannerEntries } from './dayPlanner';
import { HourlyHabit, PriorityHabit } from './habitsAndExport';
import { escapeXml, formatTagsCell, parseTagsInput } from './notesExport';

export type ThemeMode = 'light' | 'dark';

export interface GoalItem {
  text: string;
  done: boolean;
}

export interface YearlyGoals {
  weekly: Record<string, Record<string, GoalItem>>;
  monthly: Record<string, Record<string, GoalItem>>;
}

export interface DailyHistoryEntry {
  dateKey: string;
  objective: string;
  objectiveDone: boolean;
  priorityDone: number;
  priorityTotal: number;
  hourlyDone: number;
  hourlyTotal: number;
  pomodoros: number;
  breathingCycles: number;
  notesCount: number;
}

export interface DashboardMetrics {
  pomodoroCount: number;
  breathingCycles: number;
  todayPomodoros: number;
  todayBreathingCycles: number;
  dailyHistory: DailyHistoryEntry[];
}

export interface AnclaBackupPayload {
  version: number;
  exportedAtISO: string;
  theme: ThemeMode;
  activeDate: string;
  recipientEmail: string;
  pomodoroMinutes: number;
  compass: DailyCompass;
  plan: DailyPlan;
  ttsConfig: TtsConfig;
  priorityHabits: PriorityHabit[];
  hourlyHabits: HourlyHabit[];
  notes: ThoughtNote[];
  plannerEntries: PlannerEntries;
  yearlyGoals: YearlyGoals;
  metrics: DashboardMetrics;
}

export const MONTH_NAMES_ES = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
] as const;

export function createEmptyYearlyGoals(): YearlyGoals {
  return { weekly: {}, monthly: {} };
}

export function createDefaultMetrics(): DashboardMetrics {
  return {
    pomodoroCount: 0,
    breathingCycles: 0,
    todayPomodoros: 0,
    todayBreathingCycles: 0,
    dailyHistory: [],
  };
}

export function getISOWeekNumber(date: Date = new Date()): number {
  const target = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNr = (target.getUTCDay() + 6) % 7;
  target.setUTCDate(target.getUTCDate() - dayNr + 3);
  const firstThursday = new Date(Date.UTC(target.getUTCFullYear(), 0, 4));
  const diff = target.getTime() - firstThursday.getTime();
  return 1 + Math.round(diff / (7 * 24 * 60 * 60 * 1000));
}

export function getQuarterForWeek(weekNum: number): 1 | 2 | 3 | 4 {
  if (weekNum <= 13) return 1;
  if (weekNum <= 26) return 2;
  if (weekNum <= 39) return 3;
  return 4;
}

export function getWeeksInQuarter(quarter: 1 | 2 | 3 | 4): number[] {
  const start = (quarter - 1) * 13 + 1;
  const weeks: number[] = [];
  for (let w = start; w < start + 13 && w <= 52; w += 1) {
    weeks.push(w);
  }
  return weeks;
}

export function getWeekDateRangeLabel(year: number, weekNum: number): string {
  const jan4 = new Date(Date.UTC(year, 0, 4));
  const jan4Day = (jan4.getUTCDay() + 6) % 7;
  const monday = new Date(jan4);
  monday.setUTCDate(jan4.getUTCDate() - jan4Day + (weekNum - 1) * 7);
  const sunday = new Date(monday);
  sunday.setUTCDate(monday.getUTCDate() + 6);

  const fmt = (d: Date) =>
    `${d.getUTCDate()} ${MONTH_NAMES_ES[d.getUTCMonth()].slice(0, 3).toLowerCase()}`;
  return `${fmt(monday)} – ${fmt(sunday)}`;
}

export function upsertDailyHistoryEntry(
  history: DailyHistoryEntry[],
  entry: DailyHistoryEntry
): DailyHistoryEntry[] {
  const filtered = history.filter((item) => item.dateKey !== entry.dateKey);
  return [entry, ...filtered]
    .sort((a, b) => b.dateKey.localeCompare(a.dateKey))
    .slice(0, 365);
}

export function countYearlyGoalsProgress(
  goals: YearlyGoals,
  year: number
): {
  weeklyFilled: number;
  weeklyDone: number;
  monthlyFilled: number;
  monthlyDone: number;
} {
  const yearKey = String(year);
  const weeklyMap = goals.weekly[yearKey] ?? {};
  const monthlyMap = goals.monthly[yearKey] ?? {};

  let weeklyFilled = 0;
  let weeklyDone = 0;
  for (const item of Object.values(weeklyMap)) {
    if (item.text.trim().length > 0) {
      weeklyFilled += 1;
      if (item.done) weeklyDone += 1;
    }
  }

  let monthlyFilled = 0;
  let monthlyDone = 0;
  for (const item of Object.values(monthlyMap)) {
    if (item.text.trim().length > 0) {
      monthlyFilled += 1;
      if (item.done) monthlyDone += 1;
    }
  }

  return { weeklyFilled, weeklyDone, monthlyFilled, monthlyDone };
}

function xmlCell(value: string | number | boolean, styleId?: string): string {
  const text = String(value);
  const type = typeof value === 'number' && Number.isFinite(value) ? 'Number' : 'String';
  const styleAttr = styleId ? ` ss:StyleID="${styleId}"` : '';
  return `<Cell${styleAttr}><Data ss:Type="${type}">${escapeXml(text)}</Data></Cell>`;
}

function xmlRow(cells: string[]): string {
  return `      <Row>${cells.join('')}</Row>`;
}

function buildWorksheetXml(
  name: string,
  colWidths: number[],
  headers: string[],
  rows: string[][]
): string {
  const colsXml = colWidths.map((w) => `      <Column ss:Width="${w}"/>`).join('\n');
  const headerXml = xmlRow(headers.map((h) => xmlCell(h, 'Header')));
  const bodyXml = rows.map((r) => r.join('')).join('\n');
  return `  <Worksheet ss:Name="${escapeXml(name)}">
    <Table>
${colsXml}
${headerXml}
${bodyXml}
    </Table>
  </Worksheet>`;
}

export function buildFullBackupXlsContent(payload: AnclaBackupPayload): string {
  const summaryRows: Array<Array<string | number>> = [
    ['version', payload.version],
    ['exportedAtISO', payload.exportedAtISO],
    ['activeDate', payload.activeDate],
    ['theme', payload.theme],
    ['pomodoroCount', payload.metrics.pomodoroCount],
    ['breathingCycles', payload.metrics.breathingCycles],
    ['todayPomodoros', payload.metrics.todayPomodoros],
    ['todayBreathingCycles', payload.metrics.todayBreathingCycles],
    ['priorityHabitsDone', payload.priorityHabits.filter((h) => h.done).length],
    ['priorityHabitsTotal', payload.priorityHabits.length],
    ['hourlyHabitsDone', payload.hourlyHabits.filter((h) => h.done).length],
    ['hourlyHabitsTotal', payload.hourlyHabits.length],
    ['notesCount', payload.notes.length],
    ['dailyHistoryCount', payload.metrics.dailyHistory.length],
  ];

  const historyRows = payload.metrics.dailyHistory.map((h) => [
    xmlRow([
      xmlCell(h.dateKey),
      xmlCell(h.objective),
      xmlCell(h.objectiveDone ? '1' : '0'),
      xmlCell(h.priorityDone),
      xmlCell(h.priorityTotal),
      xmlCell(h.hourlyDone),
      xmlCell(h.hourlyTotal),
      xmlCell(h.pomodoros),
      xmlCell(h.breathingCycles),
      xmlCell(h.notesCount),
    ]),
  ]);

  const goalRows: string[][] = [];
  for (const [yearKey, map] of Object.entries(payload.yearlyGoals.monthly)) {
    for (const [period, item] of Object.entries(map)) {
      if (item.text.trim() || item.done) {
        goalRows.push([
          xmlRow([
            xmlCell('mensual'),
            xmlCell(yearKey),
            xmlCell(period),
            xmlCell(item.done ? '1' : '0'),
            xmlCell(item.text),
          ]),
        ]);
      }
    }
  }
  for (const [yearKey, map] of Object.entries(payload.yearlyGoals.weekly)) {
    for (const [period, item] of Object.entries(map)) {
      if (item.text.trim() || item.done) {
        goalRows.push([
          xmlRow([
            xmlCell('semanal'),
            xmlCell(yearKey),
            xmlCell(period),
            xmlCell(item.done ? '1' : '0'),
            xmlCell(item.text),
          ]),
        ]);
      }
    }
  }

  const habitRows: string[][] = [
    ...payload.priorityHabits.map((h) => [
      xmlRow([
        xmlCell('prioritario'),
        xmlCell(h.id),
        xmlCell(''),
        xmlCell(h.done ? '1' : '0'),
        xmlCell(h.text),
      ]),
    ]),
    ...payload.hourlyHabits.map((h) => [
      xmlRow([
        xmlCell('por_hora'),
        xmlCell(h.id),
        xmlCell(h.timeHHMM),
        xmlCell(h.done ? '1' : '0'),
        xmlCell(h.text),
      ]),
    ]),
  ];

  const noteRows = payload.notes.map((n) => [
    xmlRow([
      xmlCell(n.id),
      xmlCell(n.sentAtISO),
      xmlCell(formatTagsCell(n.tags)),
      xmlCell(n.text),
      xmlCell(n.dailyObjective ?? ''),
      xmlCell(n.mailtoHref ?? ''),
    ]),
  ]);

  const plannerRows = Object.entries(payload.plannerEntries)
    .filter(([, entry]) => entry.text.trim() || entry.done)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([timeHHMM, entry]) => [
      xmlRow([
        xmlCell(timeHHMM),
        xmlCell(entry.done ? '1' : '0'),
        xmlCell(entry.text),
      ]),
    ]);

  const configRows: Array<[string, string]> = [
    ['recipientEmail', payload.recipientEmail],
    ['pomodoroMinutes', String(payload.pomodoroMinutes)],
    ['ttsEnabled', payload.ttsConfig.enabled ? '1' : '0'],
    ['ttsHalfway', payload.ttsConfig.halfwayMessage],
    ['ttsEnd', payload.ttsConfig.endMessage],
    ['compassObjective', payload.compass.objective],
    ['compassObjectiveDone', payload.compass.objectiveDone ? '1' : '0'],
    ['sec1Text', payload.compass.secondaryGoals[0]?.text ?? ''],
    ['sec1Done', payload.compass.secondaryGoals[0]?.done ? '1' : '0'],
    ['sec2Text', payload.compass.secondaryGoals[1]?.text ?? ''],
    ['sec2Done', payload.compass.secondaryGoals[1]?.done ? '1' : '0'],
    ['sec3Text', payload.compass.secondaryGoals[2]?.text ?? ''],
    ['sec3Done', payload.compass.secondaryGoals[2]?.done ? '1' : '0'],
    ['planPriority', payload.plan.priority],
    ['planOptional1', payload.plan.optional1],
    ['planOptional2', payload.plan.optional2],
  ];

  return `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
  <Styles>
    <Style ss:ID="Default" ss:Name="Normal">
      <Alignment ss:Vertical="Top" ss:WrapText="1"/>
      <Font ss:FontName="Calibri" ss:Size="11"/>
    </Style>
    <Style ss:ID="Header">
      <Font ss:FontName="Calibri" ss:Size="11" ss:Bold="1"/>
      <Interior ss:Color="#ECF2EE" ss:Pattern="Solid"/>
    </Style>
  </Styles>
${buildWorksheetXml(
  'Resumen',
  [180, 220],
  ['Clave', 'Valor'],
  summaryRows.map(([k, v]) => [xmlRow([xmlCell(k), xmlCell(v)])])
)}
${buildWorksheetXml(
  'Historial Diario',
  [90, 220, 60, 80, 80, 80, 80, 80, 90, 70],
  [
    'Fecha',
    'Objetivo',
    'ObjHecho',
    'ClaveHechos',
    'ClaveTotal',
    'HoraHechos',
    'HoraTotal',
    'Pomodoros',
    'Respiracion',
    'Notas',
  ],
  historyRows
)}
${buildWorksheetXml(
  'Objetivos Anuales',
  [90, 60, 70, 60, 320],
  ['Tipo', 'Anio', 'Periodo', 'Hecho', 'Texto'],
  goalRows
)}
${buildWorksheetXml(
  'Habitos',
  [90, 120, 70, 60, 300],
  ['Tipo', 'ID', 'Hora', 'Hecho', 'Texto'],
  habitRows
)}
${buildWorksheetXml(
  'Textos',
  [120, 160, 150, 360, 180, 220],
  ['ID', 'FechaISO', 'Etiquetas', 'Texto', 'ObjetivoDiario', 'Mailto'],
  noteRows
)}
${buildWorksheetXml(
  'Planeador',
  [70, 60, 300],
  ['Hora', 'Hecho', 'Texto'],
  plannerRows
)}
${buildWorksheetXml(
  'Configuracion',
  [170, 360],
  ['Clave', 'Valor'],
  configRows.map(([k, v]) => [xmlRow([xmlCell(k), xmlCell(v)])])
)}
</Workbook>`;
}

function unescapeXml(value: string): string {
  return value
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&');
}

function parseWorksheetRows(xml: string, sheetName: string): string[][] {
  const escapedName = sheetName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const sheetMatch = xml.match(
    new RegExp(`<Worksheet[^>]*ss:Name="${escapedName}"[^>]*>([\\s\\S]*?)<\\/Worksheet>`, 'i')
  );
  if (!sheetMatch) return [];
  const tableContent = sheetMatch[1];
  const rowMatches = tableContent.match(/<Row[^>]*>[\s\S]*?<\/Row>/gi) ?? [];
  const rows: string[][] = [];

  for (const rowXml of rowMatches) {
    const cellMatches = rowXml.match(/<Cell[^>]*>[\s\S]*?<\/Cell>/gi) ?? [];
    const values: string[] = [];
    for (const cellXml of cellMatches) {
      const dataMatch = cellXml.match(/<Data[^>]*>([\s\S]*?)<\/Data>/i);
      values.push(dataMatch ? unescapeXml(dataMatch[1]) : '');
    }
    rows.push(values);
  }
  // Skip header row if present
  return rows.length > 0 ? rows.slice(1) : [];
}

function toInt(raw: string | undefined, fallback = 0): number {
  const n = Number(raw);
  return Number.isFinite(n) ? Math.max(0, Math.round(n)) : fallback;
}

function toBool(raw: string | undefined): boolean {
  const clean = (raw ?? '').trim().toLowerCase();
  return clean === '1' || clean === 'true' || clean === 'si' || clean === 'sí';
}

export function parseFullBackupXlsContent(xml: string): AnclaBackupPayload {
  if (!xml.includes('<Workbook') || !xml.includes('ss:Name="Resumen"')) {
    throw new Error(
      'Este archivo no es un respaldo Excel (.xls) generado por ANCLA.'
    );
  }

  const summaryMap = new Map<string, string>();
  for (const row of parseWorksheetRows(xml, 'Resumen')) {
    if (row[0]) summaryMap.set(row[0].trim(), row[1] ?? '');
  }

  const configMap = new Map<string, string>();
  for (const row of parseWorksheetRows(xml, 'Configuracion')) {
    if (row[0]) configMap.set(row[0].trim(), row[1] ?? '');
  }

  const dailyHistory: DailyHistoryEntry[] = [];
  for (const row of parseWorksheetRows(xml, 'Historial Diario')) {
    if (!row[0]) continue;
    dailyHistory.push({
      dateKey: row[0].trim(),
      objective: row[1] ?? '',
      objectiveDone: toBool(row[2]),
      priorityDone: toInt(row[3]),
      priorityTotal: toInt(row[4]),
      hourlyDone: toInt(row[5]),
      hourlyTotal: toInt(row[6]),
      pomodoros: toInt(row[7]),
      breathingCycles: toInt(row[8]),
      notesCount: toInt(row[9]),
    });
  }

  const yearlyGoals = createEmptyYearlyGoals();
  for (const row of parseWorksheetRows(xml, 'Objetivos Anuales')) {
    const tipo = (row[0] ?? '').trim().toLowerCase();
    const yearKey = (row[1] ?? '').trim();
    const period = (row[2] ?? '').trim();
    const done = toBool(row[3]);
    const text = row[4] ?? '';
    if (!yearKey || !period) continue;
    if (tipo === 'mensual') {
      yearlyGoals.monthly[yearKey] = yearlyGoals.monthly[yearKey] ?? {};
      yearlyGoals.monthly[yearKey][period] = { text, done };
    } else if (tipo === 'semanal') {
      yearlyGoals.weekly[yearKey] = yearlyGoals.weekly[yearKey] ?? {};
      yearlyGoals.weekly[yearKey][period] = { text, done };
    }
  }

  const priorityHabits: PriorityHabit[] = [];
  const hourlyHabits: HourlyHabit[] = [];
  for (const row of parseWorksheetRows(xml, 'Habitos')) {
    const tipo = (row[0] ?? '').trim().toLowerCase();
    const id = (row[1] ?? '').trim() || `imp-${Math.random().toString(36).slice(2, 8)}`;
    const timeHHMM = (row[2] ?? '').trim() || '08:00';
    const done = toBool(row[3]);
    const text = row[4] ?? '';
    if (!text.trim()) continue;
    if (tipo === 'prioritario') {
      priorityHabits.push({ id, text, done });
    } else if (tipo === 'por_hora') {
      hourlyHabits.push({ id, timeHHMM, text, done });
    }
  }

  const notes: ThoughtNote[] = [];
  for (const row of parseWorksheetRows(xml, 'Textos')) {
    const text = row[3] ?? '';
    if (!text.trim()) continue;
    const tags = parseTagsInput(row[2] ?? '');
    notes.push({
      id: (row[0] ?? '').trim() || `note-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      sentAtISO: (row[1] ?? '').trim() || new Date().toISOString(),
      tags: tags.length > 0 ? tags : undefined,
      text,
      dailyObjective: (row[4] ?? '').trim() || undefined,
      mailtoHref: row[5] ?? '',
    });
  }

  const plannerEntries: PlannerEntries = {};
  for (const row of parseWorksheetRows(xml, 'Planeador')) {
    const timeHHMM = (row[0] ?? '').trim();
    if (!/^\d{2}:\d{2}$/.test(timeHHMM)) continue;
    plannerEntries[timeHHMM] = {
      done: toBool(row[1]),
      text: row[2] ?? '',
    };
  }

  const rawTheme = (summaryMap.get('theme') ?? 'light').trim().toLowerCase();
  const theme: ThemeMode = rawTheme === 'dark' ? 'dark' : 'light';
  const pomodoroMinutes = Math.min(
    120,
    Math.max(1, toInt(configMap.get('pomodoroMinutes'), 25))
  );

  return {
    version: toInt(summaryMap.get('version'), 1),
    exportedAtISO: summaryMap.get('exportedAtISO') ?? new Date().toISOString(),
    theme,
    activeDate: summaryMap.get('activeDate') ?? '',
    recipientEmail: configMap.get('recipientEmail') ?? '',
    pomodoroMinutes,
    compass: {
      objective: configMap.get('compassObjective') ?? '',
      objectiveDone: toBool(configMap.get('compassObjectiveDone')),
      secondaryGoals: [
        {
          id: 'sec-1',
          text: configMap.get('sec1Text') ?? '',
          done: toBool(configMap.get('sec1Done')),
        },
        {
          id: 'sec-2',
          text: configMap.get('sec2Text') ?? '',
          done: toBool(configMap.get('sec2Done')),
        },
        {
          id: 'sec-3',
          text: configMap.get('sec3Text') ?? '',
          done: toBool(configMap.get('sec3Done')),
        },
      ],
    },
    plan: {
      priority: configMap.get('planPriority') ?? '',
      optional1: configMap.get('planOptional1') ?? '',
      optional2: configMap.get('planOptional2') ?? '',
    },
    ttsConfig: {
      enabled: configMap.has('ttsEnabled') ? toBool(configMap.get('ttsEnabled')) : true,
      halfwayMessage: configMap.get('ttsHalfway') ?? '',
      endMessage: configMap.get('ttsEnd') ?? '',
    },
    priorityHabits,
    hourlyHabits,
    notes,
    plannerEntries,
    yearlyGoals,
    metrics: {
      pomodoroCount: toInt(summaryMap.get('pomodoroCount')),
      breathingCycles: toInt(summaryMap.get('breathingCycles')),
      todayPomodoros: toInt(summaryMap.get('todayPomodoros')),
      todayBreathingCycles: toInt(summaryMap.get('todayBreathingCycles')),
      dailyHistory,
    },
  };
}
