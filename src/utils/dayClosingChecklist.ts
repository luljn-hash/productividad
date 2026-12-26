export interface DayClosingItem {
  id: string;
  text: string;
  note: string;
}

export interface DayClosingCheckState {
  dateKey: string;
  checkedIds: string[];
}

export const DEFAULT_DAY_CLOSING_ITEMS: ReadonlyArray<DayClosingItem> = [
  {
    id: 'close-1',
    text: 'Dejar todo listo para mañana',
    note: 'Ropa, escritorio y lo esencial preparado para arrancar sin fricción.',
  },
  {
    id: 'close-2',
    text: 'Tener audios listos para mañana',
    note: 'Descargar o dejar a mano los audios que vas a escuchar.',
  },
  {
    id: 'close-3',
    text: 'Revisar el planeador de mañana',
    note: 'Elegir tu primer bloque claro y despejar el resto.',
  },
  {
    id: 'close-4',
    text: 'Dejar el celular cargando lejos antes de dormir',
    note: 'Bajar el ruido y cuidar tu descanso.',
  },
];

export function cloneDefaultDayClosingItems(): DayClosingItem[] {
  return DEFAULT_DAY_CLOSING_ITEMS.map((item) => ({ ...item }));
}

export function sanitizeDayClosingItems(raw: unknown): DayClosingItem[] {
  if (!Array.isArray(raw)) return cloneDefaultDayClosingItems();
  const out: DayClosingItem[] = [];
  const seenIds = new Set<string>();
  for (let i = 0; i < raw.length; i += 1) {
    const item = raw[i];
    if (!item || typeof item !== 'object') continue;
    const obj = item as Partial<DayClosingItem>;
    const text = typeof obj.text === 'string' ? obj.text.trim() : '';
    const note = typeof obj.note === 'string' ? obj.note.trim() : '';
    if (!text && !note) continue;
    let rawId =
      typeof obj.id === 'string' && obj.id.trim()
        ? obj.id.trim()
        : `close-${out.length + 1}`;
    while (seenIds.has(rawId)) {
      rawId = `${rawId}-${out.length + 1}`;
    }
    seenIds.add(rawId);
    out.push({ id: rawId, text: text || note, note: text ? note : '' });
  }
  return out.length > 0 ? out : cloneDefaultDayClosingItems();
}

export function sanitizeDayClosingChecks(
  raw: unknown,
  todayKey: string
): DayClosingCheckState {
  if (!raw || typeof raw !== 'object') {
    return { dateKey: todayKey, checkedIds: [] };
  }
  const obj = raw as Partial<DayClosingCheckState>;
  if (typeof obj.dateKey !== 'string' || obj.dateKey !== todayKey) {
    return { dateKey: todayKey, checkedIds: [] };
  }
  const checkedIds = Array.isArray(obj.checkedIds)
    ? Array.from(
        new Set(
          obj.checkedIds.filter(
            (id): id is string => typeof id === 'string' && id.trim().length > 0
          )
        )
      )
    : [];
  return { dateKey: todayKey, checkedIds };
}

export function toggleDayClosingCheck(
  checkedIds: ReadonlyArray<string>,
  itemId: string
): string[] {
  if (checkedIds.includes(itemId)) {
    return checkedIds.filter((id) => id !== itemId);
  }
  return [...checkedIds, itemId];
}

export function moveDayClosingItem(
  items: ReadonlyArray<DayClosingItem>,
  id: string,
  direction: 'up' | 'down'
): DayClosingItem[] {
  const idx = items.findIndex((item) => item.id === id);
  if (idx === -1) return [...items];
  const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
  if (targetIdx < 0 || targetIdx >= items.length) return [...items];
  const next = [...items];
  const [moved] = next.splice(idx, 1);
  next.splice(targetIdx, 0, moved);
  return next;
}

export function countCompletedDayClosing(
  items: ReadonlyArray<DayClosingItem>,
  checkedIds: ReadonlyArray<string>
): { done: number; total: number; allDone: boolean } {
  const checked = new Set(checkedIds);
  const done = items.filter((item) => checked.has(item.id)).length;
  const total = items.length;
  return { done, total, allDone: total > 0 && done === total };
}
