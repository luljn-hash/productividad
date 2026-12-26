import {
  PLANNER_TODAY_KEY,
  PLANNER_TOMORROW_KEY,
  PlannerEnergyMode,
  PlannerEntries,
  parsePlannerEnergyMode,
} from './dayPlanner';

export interface RecurringTask {
  id: string;
  text: string;
  timeSlot: string; // 'para_hoy' or 'HH:MM'
  mode?: PlannerEnergyMode;
  daysOfWeek: number[]; // 0=Dom .. 6=Sáb
  startDate?: string; // YYYY-MM-DD
  endDate?: string; // YYYY-MM-DD (expiration / caducidad)
  active: boolean;
}

export const WEEKDAY_OPTIONS: ReadonlyArray<{ id: number; short: string; label: string }> = [
  { id: 1, short: 'L', label: 'Lunes' },
  { id: 2, short: 'M', label: 'Martes' },
  { id: 3, short: 'X', label: 'Miércoles' },
  { id: 4, short: 'J', label: 'Jueves' },
  { id: 5, short: 'V', label: 'Viernes' },
  { id: 6, short: 'S', label: 'Sábado' },
  { id: 0, short: 'D', label: 'Domingo' },
];

export const DEFAULT_WEEKDAYS: number[] = [1, 2, 3, 4, 5];

function isValidDateKey(value: unknown): value is string {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value.trim());
}

function isValidSlot(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  return trimmed === PLANNER_TODAY_KEY || /^\d{2}:\d{2}$/.test(trimmed);
}

export function normalizeDaysOfWeek(raw: unknown): number[] {
  if (!Array.isArray(raw)) return [...DEFAULT_WEEKDAYS];
  const unique = new Set<number>();
  for (const val of raw) {
    const num = Number(val);
    if (Number.isInteger(num) && num >= 0 && num <= 6) {
      unique.add(num);
    }
  }
  const order = [1, 2, 3, 4, 5, 6, 0];
  return order.filter((d) => unique.has(d));
}

export function getWeekdayFromDateKey(dateKey: string): number {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey.trim());
  if (!match) return new Date().getDay();
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  return new Date(year, month - 1, day).getDay();
}

export function isRecurringTaskExpired(
  task: Pick<RecurringTask, 'endDate'>,
  dateKey: string
): boolean {
  return Boolean(task.endDate && isValidDateKey(task.endDate) && dateKey > task.endDate);
}

export function isRecurringTaskDueOnDate(
  task: RecurringTask,
  dateKey: string
): boolean {
  if (!task.active || !task.text.trim()) return false;
  if (task.startDate && isValidDateKey(task.startDate) && dateKey < task.startDate) {
    return false;
  }
  if (isRecurringTaskExpired(task, dateKey)) {
    return false;
  }
  const weekday = getWeekdayFromDateKey(dateKey);
  return task.daysOfWeek.includes(weekday);
}

export function formatRecurringDaysLabel(daysOfWeek: ReadonlyArray<number>): string {
  const set = new Set(daysOfWeek);
  if (set.size === 0) return 'Sin días';
  if (set.size === 7) return 'Todos los días';
  const isWeekdays =
    set.size === 5 && [1, 2, 3, 4, 5].every((d) => set.has(d));
  if (isWeekdays) return 'Lun–Vie';
  const isWeekend = set.size === 2 && set.has(6) && set.has(0);
  if (isWeekend) return 'Fines de semana';

  const shortMap: Record<number, string> = {
    1: 'Lun',
    2: 'Mar',
    3: 'Mié',
    4: 'Jue',
    5: 'Vie',
    6: 'Sáb',
    0: 'Dom',
  };
  return [1, 2, 3, 4, 5, 6, 0]
    .filter((d) => set.has(d))
    .map((d) => shortMap[d])
    .join(', ');
}

export function sanitizeRecurringTasks(raw: unknown): RecurringTask[] {
  if (!Array.isArray(raw)) return [];
  const seenIds = new Set<string>();
  const out: RecurringTask[] = [];
  for (let i = 0; i < raw.length; i += 1) {
    const item = raw[i];
    if (!item || typeof item !== 'object') continue;
    const obj = item as Partial<RecurringTask>;
    const text = typeof obj.text === 'string' ? obj.text.trim() : '';
    if (!text) continue;
    const rawId =
      typeof obj.id === 'string' && obj.id.trim()
        ? obj.id.trim()
        : `rec-${i + 1}`;
    const id = seenIds.has(rawId) ? `${rawId}-${i + 1}` : rawId;
    seenIds.add(id);
    const daysOfWeek = normalizeDaysOfWeek(obj.daysOfWeek);
    if (daysOfWeek.length === 0) continue;
    const mode = parsePlannerEnergyMode(
      typeof obj.mode === 'string' ? obj.mode : undefined
    );
    out.push({
      id,
      text,
      timeSlot: isValidSlot(obj.timeSlot) ? obj.timeSlot.trim() : '09:00',
      ...(mode ? { mode } : {}),
      daysOfWeek,
      ...(isValidDateKey(obj.startDate) ? { startDate: obj.startDate.trim() } : {}),
      ...(isValidDateKey(obj.endDate) ? { endDate: obj.endDate.trim() } : {}),
      active: typeof obj.active === 'boolean' ? obj.active : true,
    });
  }
  return out;
}

export function addRecurringTask(
  tasks: ReadonlyArray<RecurringTask>,
  input: {
    text: string;
    timeSlot: string;
    mode?: PlannerEnergyMode;
    daysOfWeek: number[];
    startDate?: string;
    endDate?: string;
  },
  id?: string
): RecurringTask[] {
  const text = input.text.trim();
  const daysOfWeek = normalizeDaysOfWeek(input.daysOfWeek);
  if (!text || daysOfWeek.length === 0) return [...tasks];
  const newId =
    id?.trim() || `rec-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const startDate = isValidDateKey(input.startDate)
    ? input.startDate.trim()
    : undefined;
  const endDate = isValidDateKey(input.endDate) ? input.endDate.trim() : undefined;
  return [
    ...tasks,
    {
      id: newId,
      text,
      timeSlot: isValidSlot(input.timeSlot) ? input.timeSlot.trim() : '09:00',
      ...(input.mode ? { mode: input.mode } : {}),
      daysOfWeek,
      ...(startDate ? { startDate } : {}),
      ...(endDate ? { endDate } : {}),
      active: true,
    },
  ];
}

export function updateRecurringTask(
  tasks: ReadonlyArray<RecurringTask>,
  id: string,
  patch: {
    text?: string;
    timeSlot?: string;
    mode?: PlannerEnergyMode | undefined;
    hasModePatch?: boolean;
    daysOfWeek?: number[];
    startDate?: string;
    endDate?: string;
  }
): RecurringTask[] {
  return tasks.map((task) => {
    if (task.id !== id) return task;
    const nextText =
      typeof patch.text === 'string' && patch.text.trim()
        ? patch.text.trim()
        : task.text;
    const nextDays =
      patch.daysOfWeek !== undefined
        ? normalizeDaysOfWeek(patch.daysOfWeek)
        : task.daysOfWeek;
    const safeDays = nextDays.length > 0 ? nextDays : task.daysOfWeek;
    const nextSlot =
      typeof patch.timeSlot === 'string' && isValidSlot(patch.timeSlot)
        ? patch.timeSlot.trim()
        : task.timeSlot;
    const nextMode = patch.hasModePatch ? patch.mode : task.mode;
    const nextStart =
      patch.startDate !== undefined
        ? isValidDateKey(patch.startDate)
          ? patch.startDate.trim()
          : undefined
        : task.startDate;
    const nextEnd =
      patch.endDate !== undefined
        ? isValidDateKey(patch.endDate)
          ? patch.endDate.trim()
          : undefined
        : task.endDate;

    return {
      id: task.id,
      text: nextText,
      timeSlot: nextSlot,
      ...(nextMode ? { mode: nextMode } : {}),
      daysOfWeek: safeDays,
      ...(nextStart ? { startDate: nextStart } : {}),
      ...(nextEnd ? { endDate: nextEnd } : {}),
      active: task.active,
    };
  });
}

export function toggleRecurringTaskActive(
  tasks: ReadonlyArray<RecurringTask>,
  id: string
): RecurringTask[] {
  return tasks.map((task) =>
    task.id === id ? { ...task, active: !task.active } : task
  );
}

export function removeRecurringTask(
  tasks: ReadonlyArray<RecurringTask>,
  id: string
): RecurringTask[] {
  return tasks.filter((task) => task.id !== id);
}

export function applyRecurringTasksToPlanner(
  entries: PlannerEntries,
  tasks: ReadonlyArray<RecurringTask>,
  dateKey: string,
  slots: ReadonlyArray<string>
): { entries: PlannerEntries; addedCount: number } {
  const due = tasks.filter((task) => isRecurringTaskDueOnDate(task, dateKey));
  if (due.length === 0) {
    return { entries, addedCount: 0 };
  }

  const next: PlannerEntries = { ...entries };
  const existingTexts = new Set<string>();
  for (const [key, entry] of Object.entries(next)) {
    if (key === PLANNER_TOMORROW_KEY) continue;
    const trimmed = entry?.text?.trim().toLowerCase();
    if (trimmed) existingTexts.add(trimmed);
  }

  let addedCount = 0;
  for (const task of due) {
    const normalizedText = task.text.trim().toLowerCase();
    if (existingTexts.has(normalizedText)) continue;

    let targetSlot: string | null = null;
    if (task.timeSlot === PLANNER_TODAY_KEY) {
      if (!next[PLANNER_TODAY_KEY]?.text?.trim()) {
        targetSlot = PLANNER_TODAY_KEY;
      } else {
        targetSlot = slots.find((s) => !next[s]?.text?.trim()) ?? null;
      }
    } else if (!next[task.timeSlot]?.text?.trim()) {
      targetSlot = task.timeSlot;
    } else {
      const idx = slots.indexOf(task.timeSlot);
      if (idx >= 0) {
        targetSlot = slots.slice(idx + 1).find((s) => !next[s]?.text?.trim()) ?? null;
      }
    }

    if (!targetSlot) continue;
    next[targetSlot] = {
      text: task.text.trim(),
      done: false,
      recurring: true,
      ...(task.mode ? { mode: task.mode } : {}),
    };
    existingTexts.add(normalizedText);
    addedCount += 1;
  }

  return { entries: next, addedCount };
}
