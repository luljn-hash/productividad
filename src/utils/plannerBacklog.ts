import {
  PLANNER_MODE_ORDER,
  PLANNER_TODAY_KEY,
  PlannerEnergyMode,
  PlannerEntries,
  PlannerEntry,
} from './dayPlanner';

export type BacklogColorKey =
  | 'sage'
  | 'lavender'
  | 'sky'
  | 'forest'
  | 'amber'
  | 'terracotta'
  | 'rose';

export interface BacklogColorMeta {
  key: BacklogColorKey;
  label: string;
  dot: string;
  lightBg: string;
  lightBorder: string;
  lightText: string;
  darkBg: string;
  darkBorder: string;
  darkText: string;
  plannerMode?: PlannerEnergyMode;
}

export const BACKLOG_COLOR_ORDER: BacklogColorKey[] = [
  'sage',
  'lavender',
  'sky',
  'forest',
  'amber',
  'terracotta',
  'rose',
];

export const BACKLOG_COLOR_META: Record<BacklogColorKey, BacklogColorMeta> = {
  sage: {
    key: 'sage',
    label: 'Salvia',
    dot: '#6B8E78',
    lightBg: '#F2F6F3',
    lightBorder: '#C9D9CE',
    lightText: '#2F4A39',
    darkBg: '#1F2C24',
    darkBorder: '#3B5244',
    darkText: '#B7D4C2',
  },
  lavender: {
    key: 'lavender',
    label: 'Focus',
    dot: '#8B6BB8',
    lightBg: '#EFE8F8',
    lightBorder: '#D4C2EC',
    lightText: '#3F2E5E',
    darkBg: '#2E243B',
    darkBorder: '#5E497E',
    darkText: '#D7C6F4',
    plannerMode: 'focus',
  },
  sky: {
    key: 'sky',
    label: 'Fácil',
    dot: '#5B96C9',
    lightBg: '#E6F0FA',
    lightBorder: '#BBD6EE',
    lightText: '#234766',
    darkBg: '#1F2F40',
    darkBorder: '#436689',
    darkText: '#B4D4F2',
    plannerMode: 'facil',
  },
  forest: {
    key: 'forest',
    label: 'RE',
    dot: '#5EA372',
    lightBg: '#E4F4E7',
    lightBorder: '#B5DBBD',
    lightText: '#224A2E',
    darkBg: '#1E3324',
    darkBorder: '#3E6B4A',
    darkText: '#B2E0BE',
    plannerMode: 're',
  },
  amber: {
    key: 'amber',
    label: 'Personas',
    dot: '#D4A738',
    lightBg: '#FBF3D6',
    lightBorder: '#E5CE80',
    lightText: '#5C450A',
    darkBg: '#362D18',
    darkBorder: '#75602B',
    darkText: '#F5DF9A',
    plannerMode: 'personas',
  },
  terracotta: {
    key: 'terracotta',
    label: 'Hábitos',
    dot: '#B87D55',
    lightBg: '#EFE5DC',
    lightBorder: '#D5B9A2',
    lightText: '#4A3222',
    darkBg: '#2F251E',
    darkBorder: '#6B4F3B',
    darkText: '#E8CBB3',
    plannerMode: 'habitos',
  },
  rose: {
    key: 'rose',
    label: 'Urgente',
    dot: '#D15B5B',
    lightBg: '#FBEAEA',
    lightBorder: '#EAB8B8',
    lightText: '#7A1F1F',
    darkBg: '#3A1F21',
    darkBorder: '#7E3C40',
    darkText: '#F7B3B3',
    plannerMode: 'urgente',
  },
};

export type PlannerBacklogItemKind = 'task' | 'heading';

export interface PlannerBacklogItem {
  id: string;
  kind: PlannerBacklogItemKind;
  text: string;
  color: BacklogColorKey;
  done?: boolean;
  mode?: PlannerEnergyMode;
}

export interface ExternalPlannerDragPayload {
  source: 'focus' | 'custom';
  id: string;
  text: string;
  mode?: PlannerEnergyMode;
  color?: BacklogColorKey;
}

export interface PlannerRowDragPayload {
  slotKey: string;
  text: string;
  mode?: PlannerEnergyMode;
  done?: boolean;
}

export const PLANNER_BACKLOG_STORAGE_KEY = 'ancla_planner_backlog_v1';
export const EXTERNAL_DRAG_MIME = 'application/x-ancla-backlog';
export const EXTERNAL_DRAG_TEXT_PREFIX = '__ancla_ext__:';
export const PLANNER_ROW_DRAG_MIME = 'application/x-ancla-planner-row';

const VALID_COLORS = new Set<string>(BACKLOG_COLOR_ORDER);
const VALID_MODES = new Set<string>(PLANNER_MODE_ORDER);

function makeBacklogId(kind: PlannerBacklogItemKind): string {
  const prefix = kind === 'heading' ? 'pbh' : 'pbt';
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

export function sanitizePlannerBacklog(raw: unknown): PlannerBacklogItem[] {
  if (!Array.isArray(raw)) return [];
  const out: PlannerBacklogItem[] = [];
  const seenIds = new Set<string>();
  for (const item of raw) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
    const obj = item as Partial<PlannerBacklogItem>;
    const kind: PlannerBacklogItemKind = obj.kind === 'heading' ? 'heading' : 'task';
    const text = typeof obj.text === 'string' ? obj.text.slice(0, 140) : '';
    if (!text.trim()) continue;
    const rawId =
      typeof obj.id === 'string' && obj.id.trim() ? obj.id.trim() : makeBacklogId(kind);
    const id = seenIds.has(rawId) ? makeBacklogId(kind) : rawId;
    seenIds.add(id);
    const color: BacklogColorKey =
      typeof obj.color === 'string' && VALID_COLORS.has(obj.color)
        ? (obj.color as BacklogColorKey)
        : 'sage';
    const mode: PlannerEnergyMode | undefined =
      typeof obj.mode === 'string' && VALID_MODES.has(obj.mode)
        ? (obj.mode as PlannerEnergyMode)
        : undefined;
    out.push({
      id,
      kind,
      text,
      color,
      ...(kind === 'task' ? { done: Boolean(obj.done) } : {}),
      ...(mode ? { mode } : {}),
    });
  }
  return out;
}

export function addPlannerBacklogItem(
  list: PlannerBacklogItem[],
  input: {
    kind: PlannerBacklogItemKind;
    text: string;
    color?: BacklogColorKey;
    mode?: PlannerEnergyMode;
    id?: string;
  }
): PlannerBacklogItem[] {
  const cleanText = input.text.trim().slice(0, 140);
  if (!cleanText) return list;
  const color: BacklogColorKey =
    input.color && VALID_COLORS.has(input.color) ? input.color : 'sage';
  const mappedMode =
    input.kind === 'task'
      ? input.mode ?? BACKLOG_COLOR_META[color].plannerMode
      : undefined;
  return [
    ...list,
    {
      id: input.id?.trim() || makeBacklogId(input.kind),
      kind: input.kind,
      text: cleanText,
      color,
      ...(input.kind === 'task' ? { done: false } : {}),
      ...(mappedMode ? { mode: mappedMode } : {}),
    },
  ];
}

export function updatePlannerBacklogItem(
  list: PlannerBacklogItem[],
  id: string,
  patch: Partial<Pick<PlannerBacklogItem, 'text' | 'color' | 'done' | 'mode' | 'kind'>>
): PlannerBacklogItem[] {
  return list.map((item) => {
    if (item.id !== id) return item;
    const nextColor =
      patch.color && VALID_COLORS.has(patch.color) ? patch.color : item.color;
    const nextKind = patch.kind ?? item.kind;
    const nextText =
      typeof patch.text === 'string' ? patch.text.slice(0, 140) : item.text;
    const nextDone =
      nextKind === 'task' ? (patch.done !== undefined ? patch.done : item.done) : undefined;
    const nextMode =
      nextKind === 'task'
        ? patch.mode !== undefined
          ? patch.mode
          : patch.color
            ? BACKLOG_COLOR_META[nextColor].plannerMode
            : item.mode
        : undefined;
    return {
      id: item.id,
      kind: nextKind,
      text: nextText,
      color: nextColor,
      ...(nextKind === 'task' ? { done: Boolean(nextDone) } : {}),
      ...(nextMode ? { mode: nextMode } : {}),
    };
  });
}

export function finalizePlannerBacklog(list: PlannerBacklogItem[]): PlannerBacklogItem[] {
  return list
    .map((item) => ({ ...item, text: item.text.trim() }))
    .filter((item) => item.text.length > 0);
}

export function removePlannerBacklogItem(
  list: PlannerBacklogItem[],
  id: string
): PlannerBacklogItem[] {
  return list.filter((item) => item.id !== id);
}

export function reorderPlannerBacklogItems(
  list: PlannerBacklogItem[],
  fromId: string,
  toId: string
): PlannerBacklogItem[] {
  if (!fromId || !toId || fromId === toId) return list;
  const fromIdx = list.findIndex((item) => item.id === fromId);
  const toIdx = list.findIndex((item) => item.id === toId);
  if (fromIdx === -1 || toIdx === -1) return list;
  const next = [...list];
  const [moved] = next.splice(fromIdx, 1);
  next.splice(toIdx, 0, moved);
  return next;
}

export function serializeExternalDragPayload(payload: ExternalPlannerDragPayload): string {
  return JSON.stringify(payload);
}

export function parseExternalDragPayload(raw: string): ExternalPlannerDragPayload | null {
  if (!raw || typeof raw !== 'string') return null;
  const jsonStr = raw.startsWith(EXTERNAL_DRAG_TEXT_PREFIX)
    ? raw.slice(EXTERNAL_DRAG_TEXT_PREFIX.length)
    : raw;
  try {
    const obj = JSON.parse(jsonStr) as Partial<ExternalPlannerDragPayload>;
    if (!obj || typeof obj !== 'object') return null;
    if (obj.source !== 'focus' && obj.source !== 'custom') return null;
    if (typeof obj.id !== 'string' || !obj.id.trim()) return null;
    if (typeof obj.text !== 'string' || !obj.text.trim()) return null;
    const mode =
      typeof obj.mode === 'string' && VALID_MODES.has(obj.mode)
        ? (obj.mode as PlannerEnergyMode)
        : undefined;
    const color =
      typeof obj.color === 'string' && VALID_COLORS.has(obj.color)
        ? (obj.color as BacklogColorKey)
        : undefined;
    return {
      source: obj.source,
      id: obj.id.trim(),
      text: obj.text.trim(),
      ...(mode ? { mode } : {}),
      ...(color ? { color } : {}),
    };
  } catch {
    return null;
  }
}

export function resolveBacklogMode(
  item: Pick<PlannerBacklogItem, 'color' | 'mode'>
): PlannerEnergyMode | undefined {
  if (item.mode && VALID_MODES.has(item.mode)) return item.mode;
  return BACKLOG_COLOR_META[item.color]?.plannerMode;
}

/**
 * Places a dragged backlog/focus task directly onto targetSlotKey without silently losing
 * any existing task already sitting in that slot. If occupied, shifts the previous entry
 * to the next free slot below (or Para hoy if none remain).
 */
export function placeExternalTaskInPlannerSlot(
  entries: PlannerEntries,
  targetSlotKey: string,
  task: { text: string; mode?: PlannerEnergyMode },
  orderedSlots: ReadonlyArray<string>
): { entries: PlannerEntries; placedKey: string; displacedToKey: string | null } {
  const cleanText = task.text.trim();
  if (!cleanText) {
    return { entries, placedKey: targetSlotKey, displacedToKey: null };
  }
  const next: PlannerEntries = { ...entries };
  const incomingEntry: PlannerEntry = {
    text: cleanText,
    done: false,
    ...(task.mode ? { mode: task.mode } : {}),
  };

  const existing = next[targetSlotKey];
  const existingHasText = Boolean(existing && existing.text.trim().length > 0);
  if (!existingHasText) {
    next[targetSlotKey] = {
      ...incomingEntry,
      ...(existing?.mode && !incomingEntry.mode ? { mode: existing.mode } : {}),
    };
    return { entries: next, placedKey: targetSlotKey, displacedToKey: null };
  }

  // Occupied: keep existing task safe by moving it to the next empty slot below
  const startIdx = orderedSlots.indexOf(targetSlotKey);
  let freeKey: string | null = null;
  if (startIdx >= 0) {
    for (let i = startIdx + 1; i < orderedSlots.length; i++) {
      const k = orderedSlots[i];
      if (!next[k]?.text?.trim()) {
        freeKey = k;
        break;
      }
    }
  }
  if (!freeKey && !next[PLANNER_TODAY_KEY]?.text?.trim() && targetSlotKey !== PLANNER_TODAY_KEY) {
    freeKey = PLANNER_TODAY_KEY;
  }
  if (!freeKey) {
    // Fallback: create a unique extra "Para hoy" slot
    let idx = 2;
    while (next[`hoy_${idx}`]?.text?.trim()) {
      idx += 1;
    }
    freeKey = `hoy_${idx}`;
  }

  next[freeKey] = { ...existing };
  next[targetSlotKey] = incomingEntry;
  return { entries: next, placedKey: targetSlotKey, displacedToKey: freeKey };
}

export function serializePlannerRowDragPayload(
  payload: PlannerRowDragPayload
): string {
  return JSON.stringify(payload);
}

export function parsePlannerRowDragPayload(
  raw: string
): PlannerRowDragPayload | null {
  if (!raw || typeof raw !== 'string') return null;
  try {
    const obj = JSON.parse(raw) as Partial<PlannerRowDragPayload>;
    if (!obj || typeof obj !== 'object') return null;
    if (typeof obj.slotKey !== 'string' || !obj.slotKey.trim()) return null;
    if (typeof obj.text !== 'string' || !obj.text.trim()) return null;
    const mode =
      typeof obj.mode === 'string' && VALID_MODES.has(obj.mode)
        ? (obj.mode as PlannerEnergyMode)
        : undefined;
    return {
      slotKey: obj.slotKey.trim(),
      text: obj.text.trim(),
      ...(mode ? { mode } : {}),
      ...(obj.done ? { done: true } : {}),
    };
  } catch {
    return null;
  }
}

export function colorForPlannerMode(mode?: PlannerEnergyMode): BacklogColorKey {
  if (!mode) return 'sage';
  for (const key of BACKLOG_COLOR_ORDER) {
    if (BACKLOG_COLOR_META[key].plannerMode === mode) {
      return key;
    }
  }
  return 'sage';
}

/**
 * Removes completed tasks while keeping all section headings and pending tasks.
 */
export function clearDonePlannerBacklogItems(
  list: PlannerBacklogItem[]
): PlannerBacklogItem[] {
  return list.filter((item) => item.kind === 'heading' || !item.done);
}

export function insertPlannerBacklogItemBefore(
  list: PlannerBacklogItem[],
  input: {
    text: string;
    color?: BacklogColorKey;
    mode?: PlannerEnergyMode;
    done?: boolean;
    id?: string;
  },
  beforeItemId?: string
): PlannerBacklogItem[] {
  const cleanText = input.text.trim().slice(0, 140);
  if (!cleanText) return list;
  const color: BacklogColorKey =
    input.color && VALID_COLORS.has(input.color)
      ? input.color
      : colorForPlannerMode(input.mode);
  const newItem: PlannerBacklogItem = {
    id: input.id?.trim() || makeBacklogId('task'),
    kind: 'task',
    text: cleanText,
    color,
    done: Boolean(input.done),
    ...(input.mode && VALID_MODES.has(input.mode) ? { mode: input.mode } : {}),
  };
  if (beforeItemId) {
    const idx = list.findIndex((item) => item.id === beforeItemId);
    if (idx >= 0) {
      const next = [...list];
      next.splice(idx, 0, newItem);
      return next;
    }
  }
  return [...list, newItem];
}

/**
 * Moves a planner slot entry into the next available ayer_N slot and empties the source slot.
 */
export function movePlannerSlotToYesterday(
  entries: PlannerEntries,
  slotKey: string
): PlannerEntries {
  if (!slotKey || slotKey.startsWith('ayer_')) return entries;
  const existing = entries[slotKey];
  if (!existing || !existing.text.trim()) return entries;

  const next: PlannerEntries = { ...entries };
  let idx = 1;
  while (next[`ayer_${idx}`]?.text?.trim()) {
    idx += 1;
  }
  next[`ayer_${idx}`] = {
    text: existing.text.trim(),
    done: Boolean(existing.done),
    ...(existing.mode ? { mode: existing.mode } : {}),
    ...(existing.note?.trim() ? { note: existing.note.trim() } : {}),
  };
  delete next[slotKey];
  return next;
}

export function mergeFocusTasksIntoBacklog(
  backlog: PlannerBacklogItem[],
  focusTasks: ReadonlyArray<{
    id: string;
    text: string;
    mode: PlannerEnergyMode;
    done?: boolean;
  }>
): PlannerBacklogItem[] {
  if (!focusTasks || focusTasks.length === 0) return backlog;
  const seenTexts = new Set(
    backlog
      .filter((i) => i.kind === 'task')
      .map((i) => i.text.trim().toLowerCase())
  );
  const seenIds = new Set(backlog.map((i) => i.id));
  const additions: PlannerBacklogItem[] = [];
  for (const ft of focusTasks) {
    const clean = typeof ft.text === 'string' ? ft.text.trim().slice(0, 140) : '';
    if (!clean) continue;
    const norm = clean.toLowerCase();
    if (seenTexts.has(norm)) continue;
    seenTexts.add(norm);
    const id = ft.id && !seenIds.has(ft.id) ? ft.id : makeBacklogId('task');
    seenIds.add(id);
    additions.push({
      id,
      kind: 'task',
      text: clean,
      color: colorForPlannerMode(ft.mode),
      mode: VALID_MODES.has(ft.mode) ? ft.mode : 'focus',
      done: Boolean(ft.done),
    });
  }
  return additions.length > 0 ? [...backlog, ...additions] : backlog;
}

export function deriveFocusTasksFromBacklog(
  backlog: PlannerBacklogItem[]
): Array<{ id: string; text: string; mode: PlannerEnergyMode; done?: boolean }> {
  return backlog
    .filter((item) => item.kind === 'task' && !item.done && item.text.trim().length > 0)
    .map((item) => ({
      id: item.id,
      text: item.text.trim(),
      mode: resolveBacklogMode(item) ?? 'focus',
    }));
}
