export interface PlannerTaskItem {
  id: string;
  text: string;
  done: boolean;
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

export interface MonthlyMatrixRow {
  id: string;
  /** Cell text keyed by 'asap', 'relax', or local date 'YYYY-MM-DD' */
  cells: Record<string, string>;
}

export interface MonthlyMatrixGroup {
  id: string;
  emoji: string;
  label: string;
  color: MatrixAccentColor;
  rows: MonthlyMatrixRow[];
}

export interface MonthlyMatrixState {
  groups: MonthlyMatrixGroup[];
}

export type MonthlyViewMode = 'calendar' | 'matrix';

export interface PeriodPlannerState {
  /** Tasks keyed by local date YYYY-MM-DD — shared between Weekly and Monthly views */
  byDate: Record<string, PlannerTaskItem[]>;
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
    .map((item) => ({ id: item.id, text: item.text, done: item.done }));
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
      rows.push({ id: r.id, cells });
    }
    const normalizedRows = normalizeMatrixGroupRows(
      rows,
      () => `${g.id}-r-${Math.random().toString(36).slice(2, 6)}`
    );
    groups.push({
      id: g.id,
      emoji: typeof g.emoji === 'string' ? g.emoji.slice(0, 4) : '•',
      label: typeof g.label === 'string' ? g.label.trim() || 'Grupo' : 'Grupo',
      color,
      rows: normalizedRows,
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
  id?: string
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
        { id: id?.trim() || makeTaskId('pd'), text: trimmed, done: false },
      ],
    },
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

function getEffectiveMatrix(state: PeriodPlannerState): MonthlyMatrixState {
  return state.matrix && state.matrix.groups.length > 0
    ? state.matrix
    : createDefaultMonthlyMatrix();
}

export function setMatrixCellValue(
  state: PeriodPlannerState,
  groupId: string,
  rowId: string,
  cellKey: string,
  value: string
): PeriodPlannerState {
  if (!isValidMatrixCellKey(cellKey)) return state;
  const matrix = getEffectiveMatrix(state);
  const trimmed = value.trim();
  const groups = matrix.groups.map((group) => {
    if (group.id !== groupId) return group;
    const updatedRows = group.rows.map((row) => {
      if (row.id !== rowId) return row;
      const nextCells = { ...row.cells };
      if (trimmed) {
        nextCells[cellKey] = value;
      } else {
        delete nextCells[cellKey];
      }
      return { ...row, cells: nextCells };
    });
    return {
      ...group,
      rows: normalizeMatrixGroupRows(updatedRows),
    };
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

export function setPreferredMonthlyView(
  state: PeriodPlannerState,
  view: MonthlyViewMode
): PeriodPlannerState {
  return { ...state, preferredMonthlyView: view };
}


