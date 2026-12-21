import { PriorityHabit } from './habitsAndExport';

export type HabitColumnKey =
  | 'cuerpo'
  | 'orden'
  | 'efectividad'
  | 'snca'
  | 'hobbies';

export interface HabitColumnItem {
  id: string;
  text: string;
  done: boolean;
}

export type HabitColumnsState = Record<HabitColumnKey, HabitColumnItem[]>;

export const HABIT_COLUMN_ORDER: ReadonlyArray<HabitColumnKey> = [
  'cuerpo',
  'orden',
  'efectividad',
  'snca',
  'hobbies',
];

export interface HabitColumnMeta {
  key: HabitColumnKey;
  label: string;
  placeholder: string;
  headerTint: string;
  dotColor: string;
  badgeClasses: string;
  progressBarColor: string;
}

export const HABIT_COLUMN_META: Record<HabitColumnKey, HabitColumnMeta> = {
  cuerpo: {
    key: 'cuerpo',
    label: 'Cuerpo',
    placeholder: 'Ej. Caminar 15 min',
    headerTint: 'bg-[#E4F4E7] border-[#A1D1AA]',
    dotColor: 'bg-[#4E8C5E]',
    badgeClasses: 'text-[#224A2E]',
    progressBarColor: 'bg-[#4E8C5E]',
  },
  orden: {
    key: 'orden',
    label: 'Orden',
    placeholder: 'Ej. Despejar escritorio',
    headerTint: 'bg-[#E6F0FA] border-[#A7CAE9]',
    dotColor: 'bg-[#4B81B4]',
    badgeClasses: 'text-[#234766]',
    progressBarColor: 'bg-[#4B81B4]',
  },
  efectividad: {
    key: 'efectividad',
    label: 'Efectividad',
    placeholder: 'Ej. Revisar bloque Focus',
    headerTint: 'bg-[#EFE8F8] border-[#BFAADF]',
    dotColor: 'bg-[#7A5DA8]',
    badgeClasses: 'text-[#3F2E5E]',
    progressBarColor: 'bg-[#7A5DA8]',
  },
  snca: {
    key: 'snca',
    label: 'SNCA',
    placeholder: 'Ej. Práctica SNCA',
    headerTint: 'bg-[#FBF3D6] border-[#E0C46A]',
    dotColor: 'bg-[#C49622]',
    badgeClasses: 'text-[#5C450A]',
    progressBarColor: 'bg-[#C49622]',
  },
  hobbies: {
    key: 'hobbies',
    label: 'Hobbies',
    placeholder: 'Ej. Leer o dibujar',
    headerTint: 'bg-[#EFE5DC] border-[#C9AA90]',
    dotColor: 'bg-[#8C6244]',
    badgeClasses: 'text-[#4A3222]',
    progressBarColor: 'bg-[#8C6244]',
  },
};

export function createEmptyHabitColumns(): HabitColumnsState {
  return {
    cuerpo: [],
    orden: [],
    efectividad: [],
    snca: [],
    hobbies: [],
  };
}

export function sanitizeHabitColumns(raw: unknown): HabitColumnsState {
  const base = createEmptyHabitColumns();
  if (!raw || typeof raw !== 'object') return base;
  const obj = raw as Record<string, unknown>;

  for (const key of HABIT_COLUMN_ORDER) {
    const arr = obj[key];
    if (!Array.isArray(arr)) continue;
    base[key] = arr.filter(
      (item): item is HabitColumnItem =>
        Boolean(item) &&
        typeof item === 'object' &&
        typeof (item as HabitColumnItem).id === 'string' &&
        typeof (item as HabitColumnItem).text === 'string' &&
        typeof (item as HabitColumnItem).done === 'boolean'
    );
  }
  return base;
}

export function addHabitToColumn(
  state: HabitColumnsState,
  key: HabitColumnKey,
  text: string,
  id?: string
): HabitColumnsState {
  const trimmed = text.trim();
  if (!trimmed) return state;
  const itemId =
    id?.trim() || `hc-${key}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  return {
    ...state,
    [key]: [...state[key], { id: itemId, text: trimmed, done: false }],
  };
}

export function toggleHabitInColumn(
  state: HabitColumnsState,
  key: HabitColumnKey,
  id: string
): HabitColumnsState {
  return {
    ...state,
    [key]: state[key].map((item) =>
      item.id === id ? { ...item, done: !item.done } : item
    ),
  };
}

export function updateHabitTextInColumn(
  state: HabitColumnsState,
  key: HabitColumnKey,
  id: string,
  text: string
): HabitColumnsState {
  const trimmed = text.trim();
  if (!trimmed) return state;
  return {
    ...state,
    [key]: state[key].map((item) =>
      item.id === id ? { ...item, text: trimmed } : item
    ),
  };
}

export function removeHabitFromColumn(
  state: HabitColumnsState,
  key: HabitColumnKey,
  id: string
): HabitColumnsState {
  return {
    ...state,
    [key]: state[key].filter((item) => item.id !== id),
  };
}

export function resetHabitColumnsChecks(
  state: HabitColumnsState
): HabitColumnsState {
  const next = createEmptyHabitColumns();
  for (const key of HABIT_COLUMN_ORDER) {
    next[key] = state[key].map((item) => ({ ...item, done: false }));
  }
  return next;
}

export function countHabitProgress(
  items: ReadonlyArray<{ done: boolean }>
): { done: number; total: number } {
  const total = items.length;
  const done = items.filter((item) => item.done).length;
  return { done, total };
}

export function countAllBoardHabitsProgress(
  priorityHabits: ReadonlyArray<PriorityHabit>,
  columns: HabitColumnsState
): { done: number; total: number } {
  let done = priorityHabits.filter((h) => h.done).length;
  let total = priorityHabits.length;
  for (const key of HABIT_COLUMN_ORDER) {
    const col = columns[key];
    total += col.length;
    done += col.filter((item) => item.done).length;
  }
  return { done, total };
}
