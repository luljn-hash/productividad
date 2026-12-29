import { PlannerEnergyMode, parsePlannerEnergyMode } from './dayPlanner';

export interface PlannerTaskItem {
  id: string;
  text: string;
  done: boolean;
  mode?: PlannerEnergyMode;
}

export type MatrixAccentColor =
  | 'sage'
  | 'sky'
  | 'lavender'
  | 'amber'
  | 'terracotta'
  | 'stone';

export const MATRIX_ACCENT_ORDER: ReadonlyArray<MatrixAccentColor> = [
  'sage',
  'sky',
  'lavender',
  'amber',
  'terracotta',
  'stone',
];

export interface MatrixBacklogItem {
  id: string;
  text: string;
  mode?: PlannerEnergyMode;
  note?: string;
  done: boolean;
}

export interface MonthlyMatrixRow {
  id: string;
  /** Cell text keyed by 'asap', 'relax', or local date 'YYYY-MM-DD' */
  cells: Record<string, string>;
  /** Optional energy-mode tags keyed by the same cell key */
  cellModes?: Record<string, PlannerEnergyMode>;
}

export interface MonthlyMatrixGroup {
  id: string;
  emoji: string;
  label: string;
  color: MatrixAccentColor;
  rows: MonthlyMatrixRow[];
  /** Master list of activities for this area (backed up to Google Sheets Tareas_Areas) */
  backlog?: MatrixBacklogItem[];
}

export interface MonthlyMatrixState {
  groups: MonthlyMatrixGroup[];
}

export type MonthlyViewMode = 'calendar' | 'matrix';

export interface PeriodPlannerState {
  /** Tasks keyed by local date YYYY-MM-DD — shared between Weekly and Monthly views */
  byDate: Record<string, PlannerTaskItem[]>;
  /** Main daily objective keyed by local date YYYY-MM-DD (pinned first row in Matriz mensual) */
  dailyObjectives?: Record<string, string>;
  /** Extra priorities keyed by YYYY-MM */
  monthPriorities: Record<string, PlannerTaskItem[]>;
  /** Horizontal spreadsheet-style monthly matrix grouped by category/project */
  matrix?: MonthlyMatrixState;
  /** Last chosen sub-view inside the Monthly planner */
  preferredMonthlyView?: MonthlyViewMode;
}

export const WEEKDAY_LABELS_SHORT_ES = [
  'Lun',
  'Mar',
  'Mié',
  'Jue',
  'Vie',
  'Sáb',
  'Dom',
] as const;

export const WEEKDAY_LABELS_FULL_ES = [
  'Lunes',
  'Martes',
  'Miércoles',
  'Jueves',
  'Viernes',
  'Sábado',
  'Domingo',
] as const;

export const MONTH_LABELS_ES = [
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

export function createDefaultMonthlyMatrix(): MonthlyMatrixState {
  return {
    groups: [
      {
        id: 'grp-focus',
        emoji: '🍅',
        label: 'Enfoque',
        color: 'sage',
        rows: [{ id: 'row-focus-1', cells: {} }],
      },
      {
        id: 'grp-key',
        emoji: '🔑',
        label: 'Clave',
        color: 'amber',
        rows: [{ id: 'row-key-1', cells: {} }],
      },
      {
        id: 'grp-home',
        emoji: '🏠',
        label: 'Casa',
        color: 'sky',
        rows: [{ id: 'row-home-1', cells: {} }],
      },
      {
        id: 'grp-projects',
        emoji: '🌎',
        label: 'Proyectos',
        color: 'lavender',
        rows: [{ id: 'row-proj-1', cells: {} }],
      },
      {
        id: 'grp-personal',
        emoji: '📸',
        label: 'Personal',
        color: 'terracotta',
        rows: [{ id: 'row-pers-1', cells: {} }],
      },
    ],
  };
}

export function createEmptyPeriodPlannerState(): PeriodPlannerState {
  return {
    byDate: {},
    dailyObjectives: {},
    monthPriorities: {},
    matrix: createDefaultMonthlyMatrix(),
    preferredMonthlyView: 'matrix',
  };
}

export function formatLocalDateKey(date: Date): string {
  const yyyy = String(date.getFullYear());
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export function parseLocalDateKey(dateKey: string): Date {
  const parts = dateKey.split('-');
  if (parts.length !== 3) return new Date();
  const y = Number(parts[0]);
  const m = Number(parts[1]);
  const d = Number(parts[2]);
  if (!Number.isFinite(y) || !Number.isFinite(m) || !Number.isFinite(d)) {
    return new Date();
  }
  return new Date(y, m - 1, d);
}

export function getMonthKey(year: number, monthIndex0: number): string {
  return `${year}-${String(monthIndex0 + 1).padStart(2, '0')}`;
}

export function getMondayOfWeek(date: Date): Date {
  const copy = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const jsDay = copy.getDay(); // 0=Sun, 1=Mon...6=Sat
  const offsetToMonday = jsDay === 0 ? -6 : 1 - jsDay;
  copy.setDate(copy.getDate() + offsetToMonday);
  return copy;
}

export function addDays(date: Date, days: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

export interface WeekDayDescriptor {
  dateKey: string;
  dayNumber: number;
  monthShort: string;
  weekdayShort: string;
  weekdayFull: string;
}

export function getWeekDays(anchorDate: Date): WeekDayDescriptor[] {
  const monday = getMondayOfWeek(anchorDate);
  const days: WeekDayDescriptor[] = [];
  for (let i = 0; i < 7; i += 1) {
    const dt = addDays(monday, i);
    days.push({
      dateKey: formatLocalDateKey(dt),
      dayNumber: dt.getDate(),
      monthShort: MONTH_LABELS_ES[dt.getMonth()].slice(0, 3).toLowerCase(),
      weekdayShort: WEEKDAY_LABELS_SHORT_ES[i],
      weekdayFull: WEEKDAY_LABELS_FULL_ES[i],
    });
  }
  return days;
}

export function formatWeekRangeTitle(days: ReadonlyArray<WeekDayDescriptor>): string {
  if (days.length === 0) return '';
  const first = days[0];
  const last = days[days.length - 1];
  if (first.monthShort === last.monthShort) {
    return `${first.dayNumber} – ${last.dayNumber} ${first.monthShort}`;
  }
  return `${first.dayNumber} ${first.monthShort} – ${last.dayNumber} ${last.monthShort}`;
}

export interface MonthCalendarCell {
  dateKey: string;
  dayNumber: number;
  inCurrentMonth: boolean;
}

export function getMonthCalendarCells(
  year: number,
  monthIndex0: number
): MonthCalendarCell[] {
  const firstOfMonth = new Date(year, monthIndex0, 1);
  const lastOfMonth = new Date(year, monthIndex0 + 1, 0);
  const gridStart = getMondayOfWeek(firstOfMonth);
  const cells: MonthCalendarCell[] = [];

  const totalDaysInMonth = lastOfMonth.getDate();
  const leadingBlanks = Math.round(
    (firstOfMonth.getTime() - gridStart.getTime()) / (24 * 60 * 60 * 1000)
  );
  const totalCells = leadingBlanks + totalDaysInMonth > 35 ? 42 : 35;

  for (let i = 0; i < totalCells; i += 1) {
    const dt = addDays(gridStart, i);
    cells.push({
      dateKey: formatLocalDateKey(dt),
      dayNumber: dt.getDate(),
      inCurrentMonth:
        dt.getFullYear() === year && dt.getMonth() === monthIndex0,
    });
  }
  return cells;
}

function sanitizeTaskList(raw: unknown): PlannerTaskItem[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(
      (item): item is PlannerTaskItem =>
        Boolean(item) &&
        typeof item === 'object' &&
        typeof (item as PlannerTaskItem).id === 'string' &&
        typeof (item as PlannerTaskItem).text === 'string' &&
        typeof (item as PlannerTaskItem).done === 'boolean'
    )
    .map((item) => {
      const mode = parsePlannerEnergyMode(
        typeof item.mode === 'string' ? item.mode : undefined
      );
      return {
        id: item.id,
        text: item.text,
        done: item.done,
        ...(mode ? { mode } : {}),
      };
    });
}

const VALID_MATRIX_COLORS = new Set<string>(MATRIX_ACCENT_ORDER);

function isValidMatrixCellKey(key: string): boolean {
  return key === 'asap' || key === 'relax' || /^\d{4}-\d{2}-\d{2}$/.test(key);
}

export function isMatrixRowEmpty(row: MonthlyMatrixRow): boolean {
  return Object.values(row.cells).every((val) => !val || val.trim() === '');
}

/**
 * Enforces the spacer invariant inside a matrix group:
 * - Always keeps at least 1 empty row if the group has no active rows.
 * - Ensures EXACTLY 1 empty spacer row between consecutive active rows.
 * - Ensures EXACTLY 1 empty spacer row after the last active row.
 * - Collapses multiple consecutive empty rows into a single row (preserving existing IDs).
 */
export function normalizeMatrixGroupRows(
  rows: MonthlyMatrixRow[],
  idFactory: () => string = () => makeTaskId('mrow')
): MonthlyMatrixRow[] {
  if (rows.length === 0) {
    return [{ id: idFactory(), cells: {} }];
  }
  const hasAnyActive = rows.some((r) => !isMatrixRowEmpty(r));
  if (!hasAnyActive) {
    return [rows[0]];
  }

  const normalized: MonthlyMatrixRow[] = [];
  let pendingEmpty: MonthlyMatrixRow | null = null;
  let seenActive = false;

  for (const row of rows) {
    if (isMatrixRowEmpty(row)) {
      if (seenActive && !pendingEmpty) {
        pendingEmpty = row;
      }
      continue;
    }

    if (seenActive) {
      normalized.push(pendingEmpty ?? { id: idFactory(), cells: {} });
    }
    normalized.push(row);
    seenActive = true;
    pendingEmpty = null;
  }

  // Always end with exactly one trailing empty row so adding below is effortless
  normalized.push(pendingEmpty ?? { id: idFactory(), cells: {} });
  return normalized;
}

export function sanitizeMonthlyMatrix(raw: unknown): MonthlyMatrixState {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return createDefaultMonthlyMatrix();
  }
  const obj = raw as { groups?: unknown };
  if (!Array.isArray(obj.groups) || obj.groups.length === 0) {
    return createDefaultMonthlyMatrix();
  }

  const groups: MonthlyMatrixGroup[] = [];
  for (const rawGroup of obj.groups) {
    if (!rawGroup || typeof rawGroup !== 'object' || Array.isArray(rawGroup)) continue;
    const g = rawGroup as Partial<MonthlyMatrixGroup>;
    if (typeof g.id !== 'string' || !g.id.trim()) continue;
    const color: MatrixAccentColor =
      typeof g.color === 'string' && VALID_MATRIX_COLORS.has(g.color)
        ? (g.color as MatrixAccentColor)
        : 'sage';
    const rawRows = Array.isArray(g.rows) ? g.rows : [];
    const rows: MonthlyMatrixRow[] = [];
    for (const rawRow of rawRows) {
      if (!rawRow || typeof rawRow !== 'object' || Array.isArray(rawRow)) continue;
      const r = rawRow as Partial<MonthlyMatrixRow>;
      if (typeof r.id !== 'string' || !r.id.trim()) continue;
      const cells: Record<string, string> = {};
      if (r.cells && typeof r.cells === 'object' && !Array.isArray(r.cells)) {
        for (const [ck, cv] of Object.entries(r.cells)) {
          if (isValidMatrixCellKey(ck) && typeof cv === 'string' && cv.trim()) {
            cells[ck] = cv;
          }
        }
      }
      const cellModes: Record<string, PlannerEnergyMode> = {};
      if (
        r.cellModes &&
        typeof r.cellModes === 'object' &&
        !Array.isArray(r.cellModes)
      ) {
        for (const [ck, mv] of Object.entries(r.cellModes)) {
          if (!isValidMatrixCellKey(ck) || !cells[ck]) continue;
          const parsed = parsePlannerEnergyMode(
            typeof mv === 'string' ? mv : undefined
          );
          if (parsed) cellModes[ck] = parsed;
        }
      }
      rows.push({
        id: r.id,
        cells,
        ...(Object.keys(cellModes).length > 0 ? { cellModes } : {}),
      });
    }
    const normalizedRows = normalizeMatrixGroupRows(
      rows,
      () => `${g.id}-r-${Math.random().toString(36).slice(2, 6)}`
    );
      const rawBacklog = Array.isArray(g.backlog) ? g.backlog : [];
      const backlog: MatrixBacklogItem[] = [];
      const seenBacklogIds = new Set<string>();
      for (let bi = 0; bi < rawBacklog.length; bi += 1) {
        const b = rawBacklog[bi] as Partial<MatrixBacklogItem> | null;
        if (!b || typeof b !== 'object') continue;
        const text = typeof b.text === 'string' ? b.text.trim() : '';
        if (!text) continue;
        const rawId =
          typeof b.id === 'string' && b.id.trim()
            ? b.id.trim()
            : `${g.id}-bl-${bi + 1}`;
        const id = seenBacklogIds.has(rawId) ? `${rawId}-${bi + 1}` : rawId;
        seenBacklogIds.add(id);
        const mode = parsePlannerEnergyMode(
          typeof b.mode === 'string' ? b.mode : undefined
        );
        const note = typeof b.note === 'string' && b.note.trim() ? b.note.trim() : undefined;
        backlog.push({
          id,
          text,
          ...(mode ? { mode } : {}),
          ...(note ? { note } : {}),
          done: Boolean(b.done),
        });
      }
      groups.push({
        id: g.id,
        emoji: typeof g.emoji === 'string' ? g.emoji.slice(0, 4) : '•',
        label: typeof g.label === 'string' ? g.label.trim() || 'Grupo' : 'Grupo',
        color,
        rows: normalizedRows,
        ...(backlog.length > 0 ? { backlog } : {}),
      });
    }

  return groups.length > 0 ? { groups } : createDefaultMonthlyMatrix();
}

export function sanitizePeriodPlannerState(raw: unknown): PeriodPlannerState {
  const empty = createEmptyPeriodPlannerState();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return empty;
  const obj = raw as Partial<PeriodPlannerState>;

  if (obj.byDate && typeof obj.byDate === 'object' && !Array.isArray(obj.byDate)) {
    for (const [key, list] of Object.entries(obj.byDate)) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) continue;
      const clean = sanitizeTaskList(list);
      if (clean.length > 0) empty.byDate[key] = clean;
    }
  }

  if (
    obj.dailyObjectives &&
    typeof obj.dailyObjectives === 'object' &&
    !Array.isArray(obj.dailyObjectives)
  ) {
    const cleanObjectives: Record<string, string> = {};
    for (const [key, val] of Object.entries(obj.dailyObjectives)) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) continue;
      if (typeof val === 'string' && val.trim()) {
        cleanObjectives[key] = val.trim();
      }
    }
    empty.dailyObjectives = cleanObjectives;
  }

  if (
    obj.monthPriorities &&
    typeof obj.monthPriorities === 'object' &&
    !Array.isArray(obj.monthPriorities)
  ) {
    for (const [key, list] of Object.entries(obj.monthPriorities)) {
      if (!/^\d{4}-\d{2}$/.test(key)) continue;
      const clean = sanitizeTaskList(list);
      if (clean.length > 0) empty.monthPriorities[key] = clean;
    }
  }

  empty.matrix = obj.matrix
    ? sanitizeMonthlyMatrix(obj.matrix)
    : createDefaultMonthlyMatrix();
  empty.preferredMonthlyView =
    obj.preferredMonthlyView === 'calendar' ? 'calendar' : 'matrix';

  return empty;
}

export const MATRIX_DEFAULT_MONTHS_SPAN = 3;

export interface MonthDayDescriptor {
  dateKey: string;
  dayNumber: number;
  weekdayInitial: string;
  weekdayShort: string;
  isWeekend: boolean;
  year?: number;
  monthIndex0?: number;
  monthShort?: string;
  isMonthStart?: boolean;
}

export interface MatrixMonthSpan {
  year: number;
  monthIndex0: number;
  monthKey: string;
  label: string;
  shortLabel: string;
  days: MonthDayDescriptor[];
}

export function getDaysInMonthDescriptors(
  year: number,
  monthIndex0: number
): MonthDayDescriptor[] {
  const lastDay = new Date(year, monthIndex0 + 1, 0).getDate();
  const monthLabel = MONTH_LABELS_ES[monthIndex0];
  const monthShort = monthLabel.slice(0, 3).toLowerCase();
  const out: MonthDayDescriptor[] = [];
  for (let d = 1; d <= lastDay; d += 1) {
    const dt = new Date(year, monthIndex0, d);
    const jsDay = dt.getDay(); // 0=Sun..6=Sat
    const monIdx = jsDay === 0 ? 6 : jsDay - 1;
    const weekdayShort = WEEKDAY_LABELS_SHORT_ES[monIdx];
    out.push({
      dateKey: formatLocalDateKey(dt),
      dayNumber: d,
      weekdayInitial: weekdayShort.slice(0, 1),
      weekdayShort,
      isWeekend: jsDay === 0 || jsDay === 6,
      year,
      monthIndex0,
      monthShort,
      isMonthStart: d === 1,
    });
  }
  return out;
}

export function getMultiMonthDescriptors(
  startYear: number,
  startMonthIndex0: number,
  monthCount: number = MATRIX_DEFAULT_MONTHS_SPAN
): { spans: MatrixMonthSpan[]; days: MonthDayDescriptor[] } {
  const safeCount = Math.max(1, Math.min(12, Math.floor(monthCount)));
  const spans: MatrixMonthSpan[] = [];
  const days: MonthDayDescriptor[] = [];

  for (let offset = 0; offset < safeCount; offset += 1) {
    const cursor = new Date(startYear, startMonthIndex0 + offset, 1);
    const y = cursor.getFullYear();
    const m = cursor.getMonth();
    const label = MONTH_LABELS_ES[m];
    const monthDays = getDaysInMonthDescriptors(y, m);
    spans.push({
      year: y,
      monthIndex0: m,
      monthKey: getMonthKey(y, m),
      label,
      shortLabel: label.slice(0, 3),
      days: monthDays,
    });
    days.push(...monthDays);
  }

  return { spans, days };
}

export function formatMonthSpanTitle(spans: ReadonlyArray<MatrixMonthSpan>): string {
  if (spans.length === 0) return '';
  if (spans.length === 1) {
    return `${spans[0].label} ${spans[0].year}`;
  }
  const first = spans[0];
  const last = spans[spans.length - 1];
  if (first.year === last.year) {
    return `${first.label} – ${last.label} ${first.year}`;
  }
  return `${first.label} ${first.year} – ${last.label} ${last.year}`;
}

function makeTaskId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

export function addTaskForDate(
  state: PeriodPlannerState,
  dateKey: string,
  text: string,
  id?: string,
  mode?: PlannerEnergyMode
): PeriodPlannerState {
  const trimmed = text.trim();
  if (!trimmed) return state;
  const current = state.byDate[dateKey] ?? [];
  return {
    ...state,
    byDate: {
      ...state.byDate,
      [dateKey]: [
        ...current,
        {
          id: id?.trim() || makeTaskId('pd'),
          text: trimmed,
          done: false,
          ...(mode ? { mode } : {}),
        },
      ],
    },
  };
}

export function setTaskModeForDate(
  state: PeriodPlannerState,
  dateKey: string,
  id: string,
  mode: PlannerEnergyMode | undefined
): PeriodPlannerState {
  const current = state.byDate[dateKey];
  if (!current) return state;
  return {
    ...state,
    byDate: {
      ...state.byDate,
      [dateKey]: current.map((item) => {
        if (item.id !== id) return item;
        const next: PlannerTaskItem = {
          id: item.id,
          text: item.text,
          done: item.done,
          ...(mode ? { mode } : {}),
        };
        return next;
      }),
    },
  };
}

/**
 * Sets or clears the main daily objective for a specific date (pinned first row
 * in Matriz mensual). When syncToTasks is true (default), automatically keeps
 * a matching task entry inside byDate[dateKey] so tasks stay in sync too.
 */
export function setDailyObjective(
  state: PeriodPlannerState,
  dateKey: string,
  text: string,
  options?: { syncToTasks?: boolean }
): PeriodPlannerState {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) return state;
  const trimmed = text.trim();
  const prevObj = state.dailyObjectives?.[dateKey]?.trim() ?? '';
  const nextDailyObjectives: Record<string, string> = {
    ...(state.dailyObjectives ?? {}),
  };
  if (trimmed) {
    nextDailyObjectives[dateKey] = trimmed;
  } else {
    delete nextDailyObjectives[dateKey];
  }

  let nextByDate = state.byDate;
  if (options?.syncToTasks !== false) {
    const existing = state.byDate[dateKey] ?? [];
    const prevIdx = prevObj
      ? existing.findIndex(
          (item) => item.text.trim().toLowerCase() === prevObj.toLowerCase()
        )
      : -1;
    const sameIdx = trimmed
      ? existing.findIndex(
          (item) => item.text.trim().toLowerCase() === trimmed.toLowerCase()
        )
      : -1;

    if (!trimmed && prevIdx >= 0) {
      const filtered = existing.filter((_, idx) => idx !== prevIdx);
      nextByDate = { ...state.byDate };
      if (filtered.length === 0) delete nextByDate[dateKey];
      else nextByDate[dateKey] = filtered;
    } else if (trimmed && sameIdx === -1) {
      if (prevIdx >= 0) {
        const updated = existing.map((item, idx) =>
          idx === prevIdx ? { ...item, text: trimmed } : item
        );
        nextByDate = { ...state.byDate, [dateKey]: updated };
      } else {
        nextByDate = {
          ...state.byDate,
          [dateKey]: [
            { id: makeTaskId('obj'), text: trimmed, done: false, mode: 'focus' },
            ...existing,
          ],
        };
      }
    }
  }

  return {
    ...state,
    dailyObjectives: nextDailyObjectives,
    byDate: nextByDate,
  };
}

export function toggleTaskForDate(
  state: PeriodPlannerState,
  dateKey: string,
  id: string
): PeriodPlannerState {
  const current = state.byDate[dateKey];
  if (!current) return state;
  return {
    ...state,
    byDate: {
      ...state.byDate,
      [dateKey]: current.map((item) =>
        item.id === id ? { ...item, done: !item.done } : item
      ),
    },
  };
}

export function removeTaskForDate(
  state: PeriodPlannerState,
  dateKey: string,
  id: string
): PeriodPlannerState {
  const current = state.byDate[dateKey];
  if (!current) return state;
  const filtered = current.filter((item) => item.id !== id);
  const nextByDate = { ...state.byDate };
  if (filtered.length === 0) {
    delete nextByDate[dateKey];
  } else {
    nextByDate[dateKey] = filtered;
  }
  return { ...state, byDate: nextByDate };
}

export function addMonthPriority(
  state: PeriodPlannerState,
  monthKey: string,
  text: string,
  id?: string
): PeriodPlannerState {
  const trimmed = text.trim();
  if (!trimmed) return state;
  const current = state.monthPriorities[monthKey] ?? [];
  return {
    ...state,
    monthPriorities: {
      ...state.monthPriorities,
      [monthKey]: [
        ...current,
        { id: id?.trim() || makeTaskId('pm'), text: trimmed, done: false },
      ],
    },
  };
}

export function toggleMonthPriority(
  state: PeriodPlannerState,
  monthKey: string,
  id: string
): PeriodPlannerState {
  const current = state.monthPriorities[monthKey];
  if (!current) return state;
  return {
    ...state,
    monthPriorities: {
      ...state.monthPriorities,
      [monthKey]: current.map((item) =>
        item.id === id ? { ...item, done: !item.done } : item
      ),
    },
  };
}

export function removeMonthPriority(
  state: PeriodPlannerState,
  monthKey: string,
  id: string
): PeriodPlannerState {
  const current = state.monthPriorities[monthKey];
  if (!current) return state;
  const filtered = current.filter((item) => item.id !== id);
  const nextMap = { ...state.monthPriorities };
  if (filtered.length === 0) {
    delete nextMap[monthKey];
  } else {
    nextMap[monthKey] = filtered;
  }
  return { ...state, monthPriorities: nextMap };
}

export function getEffectiveMatrix(state: PeriodPlannerState): MonthlyMatrixState {
  return state.matrix && state.matrix.groups.length > 0
    ? state.matrix
    : createDefaultMonthlyMatrix();
}

export function setMatrixCellValue(
  state: PeriodPlannerState,
  groupId: string,
  rowId: string,
  cellKey: string,
  value: string,
  modePatch?: { mode: PlannerEnergyMode | undefined }
): PeriodPlannerState {
  if (!isValidMatrixCellKey(cellKey)) return state;
  const matrix = getEffectiveMatrix(state);
  const trimmed = value.trim();
  const groups = matrix.groups.map((group) => {
    if (group.id !== groupId) return group;
    const updatedRows = group.rows.map((row) => {
      if (row.id !== rowId) return row;
      const nextCells = { ...row.cells };
      const nextModes = { ...(row.cellModes ?? {}) };
      if (trimmed) {
        nextCells[cellKey] = value;
        if (modePatch) {
          if (modePatch.mode) nextModes[cellKey] = modePatch.mode;
          else delete nextModes[cellKey];
        }
      } else {
        delete nextCells[cellKey];
        delete nextModes[cellKey];
      }
      return {
        ...row,
        cells: nextCells,
        ...(Object.keys(nextModes).length > 0
          ? { cellModes: nextModes }
          : { cellModes: undefined }),
      };
    });
    return {
      ...group,
      rows: normalizeMatrixGroupRows(updatedRows),
    };
  });
  return { ...state, matrix: { groups } };
}

export function setMatrixCellMode(
  state: PeriodPlannerState,
  groupId: string,
  rowId: string,
  cellKey: string,
  mode: PlannerEnergyMode | undefined
): PeriodPlannerState {
  if (!isValidMatrixCellKey(cellKey)) return state;
  const matrix = getEffectiveMatrix(state);
  const groups = matrix.groups.map((group) => {
    if (group.id !== groupId) return group;
    const updatedRows = group.rows.map((row) => {
      if (row.id !== rowId) return row;
      const nextModes = { ...(row.cellModes ?? {}) };
      if (mode) nextModes[cellKey] = mode;
      else delete nextModes[cellKey];
      return {
        ...row,
        ...(Object.keys(nextModes).length > 0
          ? { cellModes: nextModes }
          : { cellModes: undefined }),
      };
    });
    return { ...group, rows: updatedRows };
  });
  return { ...state, matrix: { groups } };
}

export function addMatrixGroup(
  state: PeriodPlannerState,
  emoji: string,
  label: string,
  color: MatrixAccentColor = 'sage',
  id?: string
): PeriodPlannerState {
  const cleanLabel = label.trim();
  if (!cleanLabel) return state;
  const matrix = getEffectiveMatrix(state);
  const groupId = id?.trim() || makeTaskId('grp');
  const nextGroup: MonthlyMatrixGroup = {
    id: groupId,
    emoji: emoji.trim().slice(0, 4) || '•',
    label: cleanLabel,
    color,
    rows: [{ id: makeTaskId('mrow'), cells: {} }],
  };
  return { ...state, matrix: { groups: [...matrix.groups, nextGroup] } };
}

export function updateMatrixGroup(
  state: PeriodPlannerState,
  groupId: string,
  patch: Partial<Pick<MonthlyMatrixGroup, 'emoji' | 'label' | 'color'>>
): PeriodPlannerState {
  const matrix = getEffectiveMatrix(state);
  return {
    ...state,
    matrix: {
      groups: matrix.groups.map((group) =>
        group.id === groupId
          ? {
              ...group,
              ...(typeof patch.emoji === 'string'
                ? { emoji: patch.emoji.trim().slice(0, 4) || '•' }
                : {}),
              ...(typeof patch.label === 'string'
                ? { label: patch.label.trim() || group.label }
                : {}),
              ...(patch.color ? { color: patch.color } : {}),
            }
          : group
      ),
    },
  };
}

export function removeMatrixGroup(
  state: PeriodPlannerState,
  groupId: string
): PeriodPlannerState {
  const matrix = getEffectiveMatrix(state);
  if (matrix.groups.length <= 1) return state;
  return {
    ...state,
    matrix: { groups: matrix.groups.filter((group) => group.id !== groupId) },
  };
}

export function moveMatrixGroup(
  state: PeriodPlannerState,
  groupId: string,
  direction: 'up' | 'down'
): PeriodPlannerState {
  const matrix = getEffectiveMatrix(state);
  const idx = matrix.groups.findIndex((group) => group.id === groupId);
  if (idx < 0) return state;
  const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
  if (targetIdx < 0 || targetIdx >= matrix.groups.length) return state;
  const groups = [...matrix.groups];
  const [moved] = groups.splice(idx, 1);
  groups.splice(targetIdx, 0, moved);
  return {
    ...state,
    matrix: { groups },
  };
}

export function addMatrixRow(
  state: PeriodPlannerState,
  groupId: string,
  rowId?: string
): PeriodPlannerState {
  const matrix = getEffectiveMatrix(state);
  return {
    ...state,
    matrix: {
      groups: matrix.groups.map((group) =>
        group.id === groupId
          ? {
              ...group,
              rows: normalizeMatrixGroupRows([
                ...group.rows,
                { id: rowId?.trim() || makeTaskId('mrow'), cells: {} },
              ]),
            }
          : group
      ),
    },
  };
}

export function removeMatrixRow(
  state: PeriodPlannerState,
  groupId: string,
  rowId: string
): PeriodPlannerState {
  const matrix = getEffectiveMatrix(state);
  return {
    ...state,
    matrix: {
      groups: matrix.groups.map((group) => {
        if (group.id !== groupId || group.rows.length <= 1) return group;
        return {
          ...group,
          rows: normalizeMatrixGroupRows(
            group.rows.filter((row) => row.id !== rowId)
          ),
        };
      }),
    },
  };
}

export function moveMatrixRow(
  state: PeriodPlannerState,
  sourceGroupId: string,
  sourceRowId: string,
  targetGroupId: string,
  targetRowId: string
): PeriodPlannerState {
  if (sourceGroupId === targetGroupId && sourceRowId === targetRowId) {
    return state;
  }
  const matrix = getEffectiveMatrix(state);
  const srcGroup = matrix.groups.find((g) => g.id === sourceGroupId);
  const dstGroup = matrix.groups.find((g) => g.id === targetGroupId);
  if (!srcGroup || !dstGroup) return state;

  const srcIdx = srcGroup.rows.findIndex((r) => r.id === sourceRowId);
  const dstIdx = dstGroup.rows.findIndex((r) => r.id === targetRowId);
  if (srcIdx < 0 || dstIdx < 0) return state;

  const movedRow = srcGroup.rows[srcIdx];
  if (isMatrixRowEmpty(movedRow)) return state;

  if (sourceGroupId === targetGroupId) {
    const reordered = [...srcGroup.rows];
    reordered.splice(srcIdx, 1);
    reordered.splice(dstIdx, 0, movedRow);
    return {
      ...state,
      matrix: {
        groups: matrix.groups.map((g) =>
          g.id === sourceGroupId
            ? { ...g, rows: normalizeMatrixGroupRows(reordered) }
            : g
        ),
      },
    };
  }

  const nextSrcRows = srcGroup.rows.filter((r) => r.id !== sourceRowId);
  const nextDstRows = [...dstGroup.rows];
  nextDstRows.splice(dstIdx, 0, movedRow);

  return {
    ...state,
    matrix: {
      groups: matrix.groups.map((g) => {
        if (g.id === sourceGroupId) {
          return { ...g, rows: normalizeMatrixGroupRows(nextSrcRows) };
        }
        if (g.id === targetGroupId) {
          return { ...g, rows: normalizeMatrixGroupRows(nextDstRows) };
        }
        return g;
      }),
    },
  };
}

export interface MatrixCellCoords {
  groupId: string;
  rowId: string;
  cellKey: string;
}

/**
 * Moves a cell's text to any other cell (left, right, up, down, or across groups).
 * If the target cell already contains text, the two cells swap contents so no text is lost.
 */
export function moveMatrixCell(
  state: PeriodPlannerState,
  source: MatrixCellCoords,
  target: MatrixCellCoords
): PeriodPlannerState {
  if (
    !isValidMatrixCellKey(source.cellKey) ||
    !isValidMatrixCellKey(target.cellKey)
  ) {
    return state;
  }
  if (
    source.groupId === target.groupId &&
    source.rowId === target.rowId &&
    source.cellKey === target.cellKey
  ) {
    return state;
  }

  const matrix = getEffectiveMatrix(state);
  const srcGroup = matrix.groups.find((g) => g.id === source.groupId);
  const dstGroup = matrix.groups.find((g) => g.id === target.groupId);
  if (!srcGroup || !dstGroup) return state;

  const srcRow = srcGroup.rows.find((r) => r.id === source.rowId);
  const dstRow = dstGroup.rows.find((r) => r.id === target.rowId);
  if (!srcRow || !dstRow) return state;

  const srcText = srcRow.cells[source.cellKey] ?? '';
  if (!srcText.trim()) return state;

  const dstText = dstRow.cells[target.cellKey] ?? '';
  const hasDstText = Boolean(dstText.trim());
  const srcMode = srcRow.cellModes?.[source.cellKey];
  const dstMode = dstRow.cellModes?.[target.cellKey];

  const groups = matrix.groups.map((group) => {
    const isSrcGroup = group.id === source.groupId;
    const isDstGroup = group.id === target.groupId;
    if (!isSrcGroup && !isDstGroup) return group;

    const updatedRows = group.rows.map((row) => {
      const isSrcRow = isSrcGroup && row.id === source.rowId;
      const isDstRow = isDstGroup && row.id === target.rowId;
      if (!isSrcRow && !isDstRow) return row;

      const nextCells = { ...row.cells };
      const nextModes = { ...(row.cellModes ?? {}) };
      if (isSrcRow && isDstRow) {
        // Horizontal move/swap within the same row
        nextCells[target.cellKey] = srcText;
        if (srcMode) nextModes[target.cellKey] = srcMode;
        else delete nextModes[target.cellKey];

        if (hasDstText) {
          nextCells[source.cellKey] = dstText;
          if (dstMode) nextModes[source.cellKey] = dstMode;
          else delete nextModes[source.cellKey];
        } else {
          delete nextCells[source.cellKey];
          delete nextModes[source.cellKey];
        }
      } else if (isSrcRow) {
        if (hasDstText) {
          nextCells[source.cellKey] = dstText;
          if (dstMode) nextModes[source.cellKey] = dstMode;
          else delete nextModes[source.cellKey];
        } else {
          delete nextCells[source.cellKey];
          delete nextModes[source.cellKey];
        }
      } else if (isDstRow) {
        nextCells[target.cellKey] = srcText;
        if (srcMode) nextModes[target.cellKey] = srcMode;
        else delete nextModes[target.cellKey];
      }

      return {
        ...row,
        cells: nextCells,
        ...(Object.keys(nextModes).length > 0
          ? { cellModes: nextModes }
          : { cellModes: undefined }),
      };
    });

    return {
      ...group,
      rows: normalizeMatrixGroupRows(updatedRows),
    };
  });

  return { ...state, matrix: { groups } };
}

export interface CollectedDateTask {
  text: string;
  mode?: PlannerEnergyMode;
  done?: boolean;
  source: 'objective' | 'calendar' | 'matrix';
}

/**
 * Collects all items placed on a given date across:
 * 1) Pinned dailyObjectives[dateKey]
 * 2) Calendar/Weekly tasks (byDate[dateKey])
 * 3) Monthly matrix cells keyed by dateKey (preserving cellModes tags)
 * Deduplicates case-insensitively while preserving the richest energy tag.
 */
export function collectTasksForDate(
  state: PeriodPlannerState,
  dateKey: string
): CollectedDateTask[] {
  const byNormalized = new Map<string, CollectedDateTask>();
  const addItem = (item: CollectedDateTask) => {
    const trimmed = item.text.trim();
    if (!trimmed) return;
    const key = trimmed.toLowerCase();
    const existing = byNormalized.get(key);
    if (!existing) {
      byNormalized.set(key, { ...item, text: trimmed });
      return;
    }
    if (!existing.mode && item.mode) {
      byNormalized.set(key, { ...existing, mode: item.mode });
    }
  };

  const dateTasks = state.byDate[dateKey] ?? [];
  for (const task of dateTasks) {
    if (task.done) continue;
    addItem({
      text: task.text,
      ...(task.mode ? { mode: task.mode } : {}),
      done: task.done,
      source: 'calendar',
    });
  }

  const groups = state.matrix?.groups ?? [];
  for (const group of groups) {
    for (const row of group.rows) {
      const cellText = row.cells[dateKey];
      if (!cellText?.trim()) continue;
      const cellMode = row.cellModes?.[dateKey];
      addItem({
        text: cellText,
        ...(cellMode ? { mode: cellMode } : {}),
        source: 'matrix',
      });
    }
  }

  return Array.from(byNormalized.values());
}

/**
 * Picks the best default matrix group for a task's energy mode so sending an
 * hourly task to tomorrow or a calendar date lands in the most natural area
 * without forcing extra clicks.
 */
export function findDefaultMatrixGroupForMode(
  matrix: MonthlyMatrixState,
  mode?: PlannerEnergyMode
): string | null {
  if (matrix.groups.length === 0) return null;
  if (mode === 'focus') {
    const match = matrix.groups.find(
      (g) =>
        g.id === 'grp-focus' ||
        g.label.toLowerCase().includes('enfoque') ||
        g.label.toLowerCase().includes('focus')
    );
    if (match) return match.id;
  }
  if (mode === 'habitos') {
    const match = matrix.groups.find(
      (g) =>
        g.label.toLowerCase().includes('hábito') ||
        g.label.toLowerCase().includes('habito') ||
        g.label.toLowerCase().includes('personal')
    );
    if (match) return match.id;
  }
  if (mode === 'urgente') {
    const match = matrix.groups.find(
      (g) =>
        g.id === 'grp-key' ||
        g.label.toLowerCase().includes('clave') ||
        g.label.toLowerCase().includes('urgent')
    );
    if (match) return match.id;
  }
  return matrix.groups[0].id;
}

export interface ScheduleTaskOnDateResult {
  state: PeriodPlannerState;
  addedToByDate: boolean;
  addedToMatrix: boolean;
  matrixGroupId: string | null;
  matrixGroupLabel: string | null;
}

/**
 * Schedules a task onto a specific YYYY-MM-DD date inside byDate (for Weekly &
 * Calendar views) AND optionally reflects it directly inside the Monthly Matrix
 * Planner column for that date, avoiding case-insensitive duplicates and
 * preserving the matrix spacer-row invariant.
 */
export function scheduleTaskOnDateAndMatrix(
  state: PeriodPlannerState,
  input: {
    dateKey: string;
    text: string;
    mode?: PlannerEnergyMode;
    groupId?: string | null;
    syncToMatrix?: boolean;
  }
): ScheduleTaskOnDateResult {
  const { dateKey, mode, groupId, syncToMatrix = true } = input;
  const trimmed = input.text.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey) || !trimmed) {
    return {
      state,
      addedToByDate: false,
      addedToMatrix: false,
      matrixGroupId: null,
      matrixGroupLabel: null,
    };
  }

  const normalized = trimmed.toLowerCase();
  let nextState = state;
  let addedToByDate = false;

  const existingDateTasks = nextState.byDate[dateKey] ?? [];
  const existingIdx = existingDateTasks.findIndex(
    (item) => item.text.trim().toLowerCase() === normalized
  );
  if (existingIdx === -1) {
    nextState = addTaskForDate(nextState, dateKey, trimmed, undefined, mode);
    addedToByDate = true;
  } else if (mode && !existingDateTasks[existingIdx].mode) {
    nextState = setTaskModeForDate(
      nextState,
      dateKey,
      existingDateTasks[existingIdx].id,
      mode
    );
  }

  let addedToMatrix = false;
  let matrixGroupId: string | null = null;
  let matrixGroupLabel: string | null = null;

  if (syncToMatrix) {
    const matrix = getEffectiveMatrix(nextState);
    const chosenGroupId =
      groupId && matrix.groups.some((g) => g.id === groupId)
        ? groupId
        : findDefaultMatrixGroupForMode(matrix, mode);
    const targetGroup = chosenGroupId
      ? matrix.groups.find((g) => g.id === chosenGroupId)
      : undefined;

    if (targetGroup) {
      matrixGroupId = targetGroup.id;
      matrixGroupLabel = targetGroup.label;

      // Avoid duplicating the same text on the exact same date across any matrix group
      const alreadyInMatrixDate = matrix.groups.some((g) =>
        g.rows.some(
          (r) => (r.cells[dateKey] ?? '').trim().toLowerCase() === normalized
        )
      );

      if (!alreadyInMatrixDate) {
        const targetRow =
          targetGroup.rows.find(
            (r) => !isMatrixRowEmpty(r) && !(r.cells[dateKey] ?? '').trim()
          ) ??
          targetGroup.rows.find((r) => isMatrixRowEmpty(r)) ??
          targetGroup.rows[targetGroup.rows.length - 1];

        if (targetRow) {
          nextState = setMatrixCellValue(
            nextState,
            targetGroup.id,
            targetRow.id,
            dateKey,
            trimmed,
            mode ? { mode } : undefined
          );
          addedToMatrix = true;
        }
      }
    }
  }

  return {
    state: nextState,
    addedToByDate,
    addedToMatrix,
    matrixGroupId,
    matrixGroupLabel,
  };
}

export function setPreferredMonthlyView(
  state: PeriodPlannerState,
  view: MonthlyViewMode
): PeriodPlannerState {
  return { ...state, preferredMonthlyView: view };
}

export function addMatrixBacklogItem(
  state: PeriodPlannerState,
  groupId: string,
  input: {
    text: string;
    mode?: PlannerEnergyMode;
    note?: string;
    id?: string;
  }
): PeriodPlannerState {
  const text = input.text.trim();
  if (!text) return state;
  const matrix = getEffectiveMatrix(state);
  const newItem: MatrixBacklogItem = {
    id: input.id?.trim() || makeTaskId('bl'),
    text,
    ...(input.mode ? { mode: input.mode } : {}),
    ...(input.note?.trim() ? { note: input.note.trim() } : {}),
    done: false,
  };
  return {
    ...state,
    matrix: {
      groups: matrix.groups.map((group) =>
        group.id === groupId
          ? { ...group, backlog: [...(group.backlog ?? []), newItem] }
          : group
      ),
    },
  };
}

export function updateMatrixBacklogItem(
  state: PeriodPlannerState,
  groupId: string,
  itemId: string,
  patch: {
    text?: string;
    mode?: PlannerEnergyMode | undefined;
    hasModePatch?: boolean;
    note?: string;
    done?: boolean;
  }
): PeriodPlannerState {
  const matrix = getEffectiveMatrix(state);
  return {
    ...state,
    matrix: {
      groups: matrix.groups.map((group) => {
        if (group.id !== groupId) return group;
        const backlog = (group.backlog ?? []).map((item) => {
          if (item.id !== itemId) return item;
          const nextText =
            typeof patch.text === 'string' && patch.text.trim()
              ? patch.text.trim()
              : item.text;
          const nextMode = patch.hasModePatch ? patch.mode : item.mode;
          const nextNote =
            patch.note !== undefined
              ? patch.note.trim() || undefined
              : item.note;
          return {
            id: item.id,
            text: nextText,
            ...(nextMode ? { mode: nextMode } : {}),
            ...(nextNote ? { note: nextNote } : {}),
            done: typeof patch.done === 'boolean' ? patch.done : item.done,
          };
        });
        return { ...group, backlog };
      }),
    },
  };
}

export function toggleMatrixBacklogItem(
  state: PeriodPlannerState,
  groupId: string,
  itemId: string
): PeriodPlannerState {
  const matrix = getEffectiveMatrix(state);
  return {
    ...state,
    matrix: {
      groups: matrix.groups.map((group) =>
        group.id === groupId
          ? {
              ...group,
              backlog: (group.backlog ?? []).map((item) =>
                item.id === itemId ? { ...item, done: !item.done } : item
              ),
            }
          : group
      ),
    },
  };
}

export function removeMatrixBacklogItem(
  state: PeriodPlannerState,
  groupId: string,
  itemId: string
): PeriodPlannerState {
  const matrix = getEffectiveMatrix(state);
  return {
    ...state,
    matrix: {
      groups: matrix.groups.map((group) => {
        if (group.id !== groupId) return group;
        const filtered = (group.backlog ?? []).filter((item) => item.id !== itemId);
        return {
          ...group,
          ...(filtered.length > 0 ? { backlog: filtered } : { backlog: undefined }),
        };
      }),
    },
  };
}

/**
 * Places a backlog activity into the first available row of the given matrix
 * group for targetCellKey ('asap', 'relax', or 'YYYY-MM-DD'), preserving its
 * energy mode tag. Always ensures a clean empty spacer row remains.
 */
export function placeMatrixBacklogItemInCell(
  state: PeriodPlannerState,
  groupId: string,
  itemId: string,
  targetCellKey: string
): { state: PeriodPlannerState; placed: boolean } {
  if (!isValidMatrixCellKey(targetCellKey)) return { state, placed: false };
  const matrix = getEffectiveMatrix(state);
  const group = matrix.groups.find((g) => g.id === groupId);
  if (!group) return { state, placed: false };
  const item = (group.backlog ?? []).find((b) => b.id === itemId);
  if (!item || !item.text.trim()) return { state, placed: false };

  // Avoid adding identical text twice to the exact same group+column
  const normalized = item.text.trim().toLowerCase();
  const alreadyInCol = group.rows.some(
    (r) => (r.cells[targetCellKey] ?? '').trim().toLowerCase() === normalized
  );
  if (alreadyInCol) return { state, placed: false };

  // Prefer the first active row where targetCellKey is empty; otherwise use the trailing empty row
  const targetRow =
    group.rows.find((r) => !isMatrixRowEmpty(r) && !(r.cells[targetCellKey] ?? '').trim()) ??
    group.rows.find((r) => isMatrixRowEmpty(r)) ??
    group.rows[group.rows.length - 1];

  if (!targetRow) return { state, placed: false };

  const updated = setMatrixCellValue(
    state,
    groupId,
    targetRow.id,
    targetCellKey,
    item.text,
    { mode: item.mode }
  );
  return { state: updated, placed: true };
}

export interface SheetAreaTaskRow {
  groupId: string;
  groupLabel: string;
  id: string;
  text: string;
  mode?: PlannerEnergyMode;
  note?: string;
  done: boolean;
}

export function flattenMatrixBacklogsForSheet(
  matrix: MonthlyMatrixState
): SheetAreaTaskRow[] {
  const rows: SheetAreaTaskRow[] = [];
  for (const group of matrix.groups) {
    for (const item of group.backlog ?? []) {
      if (!item.text.trim()) continue;
      rows.push({
        groupId: group.id,
        groupLabel: group.label,
        id: item.id,
        text: item.text,
        ...(item.mode ? { mode: item.mode } : {}),
        ...(item.note ? { note: item.note } : {}),
        done: Boolean(item.done),
      });
    }
  }
  return rows;
}

export function applySheetAreaTaskRowsToMatrix(
  state: PeriodPlannerState,
  rows: ReadonlyArray<SheetAreaTaskRow>
): PeriodPlannerState {
  const matrix = getEffectiveMatrix(state);
  const byGroupId = new Map<string, MatrixBacklogItem[]>();
  const byGroupLabel = new Map<string, string>();

  for (const g of matrix.groups) {
    byGroupId.set(g.id, []);
    byGroupLabel.set(g.label.trim().toLowerCase(), g.id);
  }

  for (let i = 0; i < rows.length; i += 1) {
    const r = rows[i];
    if (!r.text.trim()) continue;
    let targetId = byGroupId.has(r.groupId) ? r.groupId : undefined;
    if (!targetId && r.groupLabel) {
      targetId = byGroupLabel.get(r.groupLabel.trim().toLowerCase());
    }
    if (!targetId && matrix.groups.length > 0) {
      targetId = matrix.groups[0].id;
    }
    if (!targetId) continue;
    const list = byGroupId.get(targetId)!;
    list.push({
      id: r.id?.trim() || `${targetId}-bl-${list.length + 1}`,
      text: r.text.trim(),
      ...(r.mode ? { mode: r.mode } : {}),
      ...(r.note?.trim() ? { note: r.note.trim() } : {}),
      done: Boolean(r.done),
    });
  }

  return {
    ...state,
    matrix: {
      groups: matrix.groups.map((group) => {
        const nextList = byGroupId.get(group.id) ?? [];
        return {
          ...group,
          ...(nextList.length > 0 ? { backlog: nextList } : { backlog: undefined }),
        };
      }),
    },
  };
}
