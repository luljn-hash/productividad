export interface PlannerTaskItem {
  id: string;
  text: string;
  done: boolean;
}

export interface PeriodPlannerState {
  /** Tasks keyed by local date YYYY-MM-DD — shared between Weekly and Monthly views */
  byDate: Record<string, PlannerTaskItem[]>;
  /** Extra priorities keyed by YYYY-MM */
  monthPriorities: Record<string, PlannerTaskItem[]>;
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

export function createEmptyPeriodPlannerState(): PeriodPlannerState {
  return { byDate: {}, monthPriorities: {} };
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

  return empty;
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
