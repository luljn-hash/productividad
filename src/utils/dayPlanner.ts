import { formatTime12Hour } from './anclaLogic';

export type PlannerEnergyMode =
  | 'focus'
  | 'facil'
  | 're'
  | 'personas'
  | 'habitos'
  | 'urgente';

export interface PlannerEntry {
  text: string;
  done: boolean;
  mode?: PlannerEnergyMode;
  recurring?: boolean;
  note?: string;
}

export type PlannerEntries = Record<string, PlannerEntry>;

export const PLANNER_MODE_ORDER: PlannerEnergyMode[] = [
  'focus',
  'facil',
  're',
  'personas',
  'habitos',
  'urgente',
];

export const PLANNER_MODE_META: Record<
  PlannerEnergyMode,
  {
    label: string;
    shortLabel: string;
    dotColor: string;
    rowClass: string;
    activePillClass: string;
    badgeTextClass: string;
  }
> = {
  focus: {
    label: 'Focus',
    shortLabel: 'Focus',
    dotColor: '#8B6FC2',
    rowClass: 'bg-[#EFE8F8] hover:bg-[#E7DDF4]',
    activePillClass: 'bg-[#D9CCF0] text-[#3F2E5E] border-[#BFAADF]',
    badgeTextClass: 'text-[#5A4285]',
  },
  facil: {
    label: 'Fácil',
    shortLabel: 'Fácil',
    dotColor: '#5B93C7',
    rowClass: 'bg-[#E6F0FA] hover:bg-[#DBE8F6]',
    activePillClass: 'bg-[#C8DFF4] text-[#234766] border-[#A7CAE9]',
    badgeTextClass: 'text-[#315E85]',
  },
  re: {
    label: 'RE',
    shortLabel: 'RE',
    dotColor: '#5EA372',
    rowClass: 'bg-[#E4F4E7] hover:bg-[#D8EEDC]',
    activePillClass: 'bg-[#C4E5CA] text-[#224A2E] border-[#A1D1AA]',
    badgeTextClass: 'text-[#30633F]',
  },
  personas: {
    label: 'Con otras personas',
    shortLabel: 'Personas',
    dotColor: '#D4A72C',
    rowClass: 'bg-[#FBF3D6] hover:bg-[#F5E9BF]',
    activePillClass: 'bg-[#F5E19E] text-[#5C450A] border-[#E0C46A]',
    badgeTextClass: 'text-[#7A5C0C]',
  },
  habitos: {
    label: 'Hábitos',
    shortLabel: 'Hábitos',
    dotColor: '#8C6244',
    rowClass: 'bg-[#EFE5DC] hover:bg-[#E7D8CB]',
    activePillClass: 'bg-[#DFC9B6] text-[#4A3222] border-[#C9AA90]',
    badgeTextClass: 'text-[#684730]',
  },
  urgente: {
    label: 'Urgente',
    shortLabel: 'Urgente',
    dotColor: '#D14B4B',
    rowClass: 'bg-[#FBEAEA] hover:bg-[#F5DADA]',
    activePillClass: 'bg-[#F6D2D2] text-[#7A1F1F] border-[#E5A3A3]',
    badgeTextClass: 'text-[#9B2C2C]',
  },
};

export function parsePlannerEnergyMode(
  raw: string | undefined
): PlannerEnergyMode | undefined {
  const clean = (raw ?? '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  if (clean === 'focus') return 'focus';
  if (clean === 'facil') return 'facil';
  if (clean === 're') return 're';
  if (clean === 'personas' || clean === 'con otras personas' || clean === 'gente') {
    return 'personas';
  }
  if (clean === 'habitos' || clean === 'habito') return 'habitos';
  if (clean === 'urgente' || clean === 'urgentes' || clean === 'urgent') {
    return 'urgente';
  }
  return undefined;
}

export const EVENING_REMINDER_MESSAGE =
  'El objetivo es estar listo mañana temprano.';

export function generateHalfHourSlots(startHour = 6, endHour = 22): string[] {
  const safeStart = Math.max(0, Math.min(23, Math.floor(startHour)));
  const safeEnd = Math.max(safeStart, Math.min(23, Math.floor(endHour)));
  const slots: string[] = [];

  for (let hour = safeStart; hour <= safeEnd; hour += 1) {
    const hh = String(hour).padStart(2, '0');
    slots.push(`${hh}:00`);
    if (hour < 23 || endHour === 23) {
      if (hour < safeEnd || endHour === 23) {
        slots.push(`${hh}:30`);
      }
    }
  }
  return slots;
}

export function getCurrentHalfHourKey(minutesOfDay: number): string {
  const clamped = Math.max(0, Math.min(1439, Math.floor(minutesOfDay)));
  const hour = Math.floor(clamped / 60);
  const minute = clamped % 60 >= 30 ? 30 : 0;
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

export interface PlannerWindowSlot {
  slotKey: string;
  offset: number;
  isCurrent: boolean;
}

/**
 * Returns a slice of half-hour slots centered around the current half-hour
 * (default radius = 2 => 2 before, current, 2 after = 5 slots), shifting
 * smoothly if near 00:00 or 23:30 so 5 unique valid slots are always returned.
 */
export function getPlannerWindowSlots(
  minutesOfDay: number,
  radius = 2
): PlannerWindowSlot[] {
  const allSlots = generateHalfHourSlots(0, 23);
  const currentKey = getCurrentHalfHourKey(minutesOfDay);
  const currentIdx = Math.max(0, allSlots.indexOf(currentKey));
  const safeRadius = Math.max(0, Math.floor(radius));
  const totalCount = safeRadius * 2 + 1;
  let startIdx = currentIdx - safeRadius;
  if (startIdx < 0) startIdx = 0;
  if (startIdx + totalCount > allSlots.length) {
    startIdx = Math.max(0, allSlots.length - totalCount);
  }
  const endIdx = Math.min(allSlots.length, startIdx + totalCount);
  const result: PlannerWindowSlot[] = [];
  for (let i = startIdx; i < endIdx; i += 1) {
    result.push({
      slotKey: allSlots[i],
      offset: i - currentIdx,
      isCurrent: i === currentIdx,
    });
  }
  return result;
}

export function shouldShowEveningReminder(minutesOfDay: number): boolean {
  return minutesOfDay >= 16 * 60;
}

export function getTimeOverrideMinutesFromSearch(search: string): number | null {
  const params = new URLSearchParams(search);
  const rawHHMM = params.get('timeHHMM');
  if (rawHHMM && /^\d{1,2}:\d{2}$/.test(rawHHMM.trim())) {
    const [hStr, mStr] = rawHHMM.trim().split(':');
    const h = Number(hStr);
    const m = Number(mStr);
    if (h >= 0 && h <= 23 && m >= 0 && m <= 59) {
      return h * 60 + m;
    }
  }
  const rawHour = params.get('hour');
  if (rawHour !== null && /^\d{1,2}$/.test(rawHour.trim())) {
    const h = Number(rawHour.trim());
    if (h >= 0 && h <= 23) {
      return h * 60;
    }
  }
  return null;
}

export const PLANNER_TODAY_KEY = 'para_hoy';
export const PLANNER_TODAY_PREFIX = 'para_hoy_';
export const PLANNER_TOMORROW_KEY = 'manana';
export const PLANNER_YESTERDAY_PREFIX = 'ayer_';

export function isTodayPlannerKey(key: string): boolean {
  return key === PLANNER_TODAY_KEY || /^para_hoy_\d+$/i.test(key);
}

export function getTodayPlannerSlotIndex(key: string): number {
  if (key === PLANNER_TODAY_KEY) return 1;
  const suffix = Number(key.slice(PLANNER_TODAY_PREFIX.length));
  return Number.isFinite(suffix) && suffix >= 2 ? suffix : 9999;
}

export function getTodayPlannerKeys(entries: PlannerEntries): string[] {
  const extras = Object.keys(entries)
    .filter((key) => key !== PLANNER_TODAY_KEY && isTodayPlannerKey(key))
    .sort((a, b) => getTodayPlannerSlotIndex(a) - getTodayPlannerSlotIndex(b));
  return [PLANNER_TODAY_KEY, ...extras];
}

export function getNextTodayPlannerKey(entries: PlannerEntries): string {
  const existing = getTodayPlannerKeys(entries);
  let maxIndex = 1;
  for (const key of existing) {
    const idx = getTodayPlannerSlotIndex(key);
    if (idx < 9999 && idx > maxIndex) maxIndex = idx;
  }
  return `${PLANNER_TODAY_PREFIX}${maxIndex + 1}`;
}

export function ensureExtraTodayPlannerSlot(entries: PlannerEntries): {
  entries: PlannerEntries;
  newKey: string;
} {
  // First check if the single base row exists without empty trailing extras:
  // adding a slot creates para_hoy_2 (or next index) with an empty entry object
  // Wait — hasEntryData would be false, so keep a placeholder empty entry on the key.
  const keys = getTodayPlannerKeys(entries);
  const newKey = getNextTodayPlannerKey(entries);
  const next: PlannerEntries = { ...entries };
  if (!next[PLANNER_TODAY_KEY]) {
    next[PLANNER_TODAY_KEY] = { text: '', done: false };
  }
  // Ensure existing keys stay present
  for (const k of keys) {
    if (!next[k]) next[k] = { text: '', done: false };
  }
  next[newKey] = { text: '', done: false };
  return { entries: next, newKey };
}

/**
 * Compacts all "Para hoy" rows:
 * - Preserves every row that has text or mode starting from para_hoy, para_hoy_2, ...
 * - Removes empty extra rows so when 0 or 1 active items remain, only para_hoy stays.
 */
export function compactTodayPlannerEntries(entries: PlannerEntries): PlannerEntries {
  const existingKeys = getTodayPlannerKeys(entries);
  const active: PlannerEntry[] = [];
  for (const key of existingKeys) {
    const item = entries[key];
    if (hasEntryData(item)) {
      active.push({ ...item });
    }
  }

  const next: PlannerEntries = { ...entries };
  for (const key of existingKeys) {
    delete next[key];
  }

  if (active.length === 0) {
    return next;
  }

  active.forEach((item, idx) => {
    const key = idx === 0 ? PLANNER_TODAY_KEY : `${PLANNER_TODAY_PREFIX}${idx + 1}`;
    next[key] = item;
  });

  return next;
}

export interface SyncableTodayTask {
  text: string;
  mode?: PlannerEnergyMode;
  done?: boolean;
}

/**
 * Pulls scheduled tasks for today into the "Para hoy" slots without duplicating
 * tasks that already exist anywhere in today's planner (Para hoy, timed slots, or Ayer).
 * Creates extra para_hoy_2, para_hoy_3... slots automatically when needed.
 */
export function syncScheduledTasksIntoToday(
  entries: PlannerEntries,
  items: ReadonlyArray<SyncableTodayTask>
): { entries: PlannerEntries; addedCount: number; addedTexts: string[] } {
  if (items.length === 0) {
    return { entries, addedCount: 0, addedTexts: [] };
  }

  const existingTexts = new Set<string>();
  for (const [key, entry] of Object.entries(entries)) {
    if (key === PLANNER_TOMORROW_KEY) continue;
    const clean = entry?.text?.trim().toLowerCase();
    if (clean) existingTexts.add(clean);
  }

  const next: PlannerEntries = { ...entries };
  let addedCount = 0;
  const addedTexts: string[] = [];

  for (const item of items) {
    const trimmed = item.text.trim();
    if (!trimmed) continue;
    const normalized = trimmed.toLowerCase();
    if (existingTexts.has(normalized)) continue;

    // Try filling the first empty existing Para hoy slot first
    const todayKeys = getTodayPlannerKeys(next);
    let targetKey = todayKeys.find((k) => !next[k]?.text?.trim());
    if (!targetKey) {
      targetKey = getNextTodayPlannerKey(next);
    }

    next[targetKey] = {
      text: trimmed,
      done: Boolean(item.done),
      ...(item.mode ? { mode: item.mode } : {}),
    };
    existingTexts.add(normalized);
    addedCount += 1;
    addedTexts.push(trimmed);
  }

  if (addedCount === 0) {
    return { entries, addedCount: 0, addedTexts: [] };
  }

  return { entries: next, addedCount, addedTexts };
}

export function isYesterdayPlannerKey(key: string): boolean {
  return /^ayer_[a-z0-9_-]+$/i.test(key);
}

export function getYesterdayPlannerKeys(entries: PlannerEntries): string[] {
  return Object.keys(entries)
    .filter((key) => {
      if (!isYesterdayPlannerKey(key)) return false;
      const entry = entries[key];
      return Boolean(entry && entry.text.trim().length > 0);
    })
    .sort((a, b) => {
      const numA = Number(a.slice(PLANNER_YESTERDAY_PREFIX.length));
      const numB = Number(b.slice(PLANNER_YESTERDAY_PREFIX.length));
      if (Number.isFinite(numA) && Number.isFinite(numB)) return numA - numB;
      return a.localeCompare(b);
    });
}

export function isSpecialPlannerKey(key: string): boolean {
  return (
    isTodayPlannerKey(key) ||
    key === PLANNER_TOMORROW_KEY ||
    isYesterdayPlannerKey(key)
  );
}

function hasEntryData(entry: PlannerEntry | undefined): entry is PlannerEntry {
  return Boolean(
    entry &&
      (entry.text.trim().length > 0 ||
        entry.done ||
        entry.mode ||
        (entry.note && entry.note.trim().length > 0))
  );
}

function formatModeSuffix(mode: PlannerEnergyMode | undefined): string {
  if (!mode) return '';
  return ` (${PLANNER_MODE_META[mode].label})`;
}

export function countPlannerEntries(entries: PlannerEntries): {
  filled: number;
  done: number;
} {
  let filled = 0;
  let done = 0;
  for (const value of Object.values(entries)) {
    if (value && value.text.trim().length > 0) {
      filled += 1;
      if (value.done) done += 1;
    }
  }
  return { filled, done };
}

export function formatPlannerEntriesForExport(entries: PlannerEntries): string[] {
  const formatNoteSuffix = (note: string | undefined) => {
    const clean = (note ?? '').trim().replace(/\s+/g, ' ');
    return clean ? ` — Nota: ${clean}` : '';
  };
  const lines: string[] = [];
  for (const key of getTodayPlannerKeys(entries)) {
    const todayEntry = entries[key];
    if (todayEntry && todayEntry.text.trim().length > 0) {
      lines.push(
        `[${todayEntry.done ? 'x' : ' '}] Para hoy · ${todayEntry.text.trim()}${formatModeSuffix(todayEntry.mode)}${formatNoteSuffix(todayEntry.note)}`
      );
    }
  }

  const slotLines = Object.entries(entries)
    .filter(([key, entry]) => !isSpecialPlannerKey(key) && entry && entry.text.trim().length > 0)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(
      ([timeHHMM, entry]) =>
        `[${entry.done ? 'x' : ' '}] ${formatTime12Hour(timeHHMM)} · ${entry.text.trim()}${formatModeSuffix(entry.mode)}${formatNoteSuffix(entry.note)}`
    );
  lines.push(...slotLines);

  const yesterdayLines = getYesterdayPlannerKeys(entries).map((key) => {
    const entry = entries[key];
    return `[${entry.done ? 'x' : ' '}] Ayer · ${entry.text.trim()}${formatModeSuffix(entry.mode)}${formatNoteSuffix(entry.note)}`;
  });
  lines.push(...yesterdayLines);

  const tomorrowEntry = entries[PLANNER_TOMORROW_KEY];
  if (tomorrowEntry && tomorrowEntry.text.trim().length > 0) {
    lines.push(
      `[${tomorrowEntry.done ? 'x' : ' '}] Mañana · ${tomorrowEntry.text.trim()}${formatModeSuffix(tomorrowEntry.mode)}${formatNoteSuffix(tomorrowEntry.note)}`
    );
  }

  return lines;
}

function isRecurringEntry(
  entry: PlannerEntry | undefined,
  recurringTexts?: ReadonlySet<string>
): boolean {
  if (!entry) return false;
  if (entry.recurring) return true;
  if (!recurringTexts || recurringTexts.size === 0) return false;
  const trimmed = entry.text.trim().toLowerCase();
  return trimmed.length > 0 && recurringTexts.has(trimmed);
}

function normalizeRecurringTextSet(
  texts?: ReadonlyArray<string>
): ReadonlySet<string> | undefined {
  if (!texts || texts.length === 0) return undefined;
  const set = new Set<string>();
  for (const t of texts) {
    const clean = t.trim().toLowerCase();
    if (clean) set.add(clean);
  }
  return set.size > 0 ? set : undefined;
}

function appendOverflowToTomorrow(
  next: PlannerEntries,
  lastEntry: PlannerEntry | undefined,
  recurringTexts?: ReadonlySet<string>
): boolean {
  if (!lastEntry || lastEntry.text.trim().length === 0) return false;
  if (isRecurringEntry(lastEntry, recurringTexts)) return false;
  const existingTomorrow = next[PLANNER_TOMORROW_KEY]?.text.trim() ?? '';
  const overflowText = lastEntry.text.trim();
  const combinedText = existingTomorrow
    ? `${existingTomorrow} · ${overflowText}`
    : overflowText;
  const nextMode = existingTomorrow
    ? next[PLANNER_TOMORROW_KEY]?.mode
    : lastEntry.mode;
  const existingNote = next[PLANNER_TOMORROW_KEY]?.note?.trim() ?? '';
  const overflowNote = lastEntry.note?.trim() ?? '';
  const combinedNote = existingNote && overflowNote
    ? `${existingNote}\n${overflowNote}`
    : existingNote || overflowNote;
  next[PLANNER_TOMORROW_KEY] = {
    text: combinedText,
    done: false,
    ...(nextMode ? { mode: nextMode } : {}),
    ...(combinedNote ? { note: combinedNote } : {}),
  };
  return true;
}

export function pushPlannerForward30Min(
  entries: PlannerEntries,
  slots: string[],
  currentSlotKey: string,
  recurringTaskTexts?: ReadonlyArray<string>
): {
  entries: PlannerEntries;
  movedCount: number;
  overflowedToTomorrow: boolean;
} {
  if (slots.length === 0) {
    return { entries, movedCount: 0, overflowedToTomorrow: false };
  }
  const recurringSet = normalizeRecurringTextSet(recurringTaskTexts);

  let startIdx = slots.indexOf(currentSlotKey);
  if (startIdx === -1) {
    if (currentSlotKey < slots[0]) {
      startIdx = 0;
    } else {
      return { entries, movedCount: 0, overflowedToTomorrow: false };
    }
  }

  const next: PlannerEntries = { ...entries };
  let movedCount = 0;
  let overflowedToTomorrow = false;

  // Handle overflow from the last visible slot into "Mañana"
  const lastSlotKey = slots[slots.length - 1];
  const lastEntry = entries[lastSlotKey];
  if (appendOverflowToTomorrow(next, lastEntry, recurringSet)) {
    overflowedToTomorrow = true;
    movedCount += 1;
  }

  // Shift every slot from the end down to startIdx forward by 1 half-hour step
  for (let i = slots.length - 2; i >= startIdx; i -= 1) {
    const sourceKey = slots[i];
    const targetKey = slots[i + 1];
    const sourceEntry = entries[sourceKey];
    if (hasEntryData(sourceEntry)) {
      next[targetKey] = { ...sourceEntry };
      if (sourceEntry.text.trim().length > 0) {
        movedCount += 1;
      }
    } else {
      delete next[targetKey];
    }
  }

  // Free the current slot so the user gets immediate breathing room
  delete next[slots[startIdx]];

  return { entries: next, movedCount, overflowedToTomorrow };
}

export function duplicatePlannerSlotAndPush(
  entries: PlannerEntries,
  slots: string[],
  sourceKey: string,
  recurringTaskTexts?: ReadonlyArray<string>
): {
  entries: PlannerEntries;
  targetKey: string | null;
  overflowedToTomorrow: boolean;
} {
  if (slots.length === 0 || sourceKey === PLANNER_TOMORROW_KEY) {
    return { entries, targetKey: null, overflowedToTomorrow: false };
  }
  const recurringSet = normalizeRecurringTextSet(recurringTaskTexts);

  const sourceEntry = entries[sourceKey];
  if (!hasEntryData(sourceEntry)) {
    return { entries, targetKey: null, overflowedToTomorrow: false };
  }

  const insertIdx =
    isTodayPlannerKey(sourceKey) ? 0 : slots.indexOf(sourceKey) + 1;

  if (insertIdx < 0) {
    return { entries, targetKey: null, overflowedToTomorrow: false };
  }

  const next: PlannerEntries = { ...entries };

  // If duplicating the very last visible slot, send the copy to "Mañana"
  if (insertIdx >= slots.length) {
    const overflowed = appendOverflowToTomorrow(next, sourceEntry, recurringSet);
    return {
      entries: next,
      targetKey: overflowed ? PLANNER_TOMORROW_KEY : null,
      overflowedToTomorrow: overflowed,
    };
  }

  // Overflow the last visible slot into "Mañana" before shifting down
  const lastSlotKey = slots[slots.length - 1];
  const overflowedToTomorrow = appendOverflowToTomorrow(
    next,
    entries[lastSlotKey],
    recurringSet
  );

  // Shift slots from end down to insertIdx forward by 1 half-hour step
  for (let i = slots.length - 2; i >= insertIdx; i -= 1) {
    const fromKey = slots[i];
    const toKey = slots[i + 1];
    const moving = entries[fromKey];
    if (hasEntryData(moving)) {
      next[toKey] = { ...moving };
    } else {
      delete next[toKey];
    }
  }

  const duplicated: PlannerEntry = {
    text: sourceEntry.text,
    done: false,
    ...(sourceEntry.mode ? { mode: sourceEntry.mode } : {}),
    ...(sourceEntry.note?.trim() ? { note: sourceEntry.note } : {}),
  };
  next[slots[insertIdx]] = duplicated;

  return {
    entries: next,
    targetKey: slots[insertIdx],
    overflowedToTomorrow,
  };
}

/**
 * Explicitly moves a task from any slot (timed, Para hoy, or Ayer) to the pinned
 * "Mañana" row, preserving text, mode, and note. Unlike automatic overflow, this
 * honors explicit user intent even if the entry was originally created from a
 * recurring task template. Extra empty "Para hoy" slots collapse automatically.
 */
export function movePlannerSlotToTomorrow(
  entries: PlannerEntries,
  sourceKey: string
): { entries: PlannerEntries; moved: PlannerEntry | null } {
  if (sourceKey === PLANNER_TOMORROW_KEY) {
    return { entries, moved: null };
  }
  const sourceEntry = entries[sourceKey];
  if (!sourceEntry || sourceEntry.text.trim().length === 0) {
    return { entries, moved: null };
  }

  const cleanEntry: PlannerEntry = {
    text: sourceEntry.text.trim(),
    done: false,
    ...(sourceEntry.mode ? { mode: sourceEntry.mode } : {}),
    ...(sourceEntry.note?.trim() ? { note: sourceEntry.note.trim() } : {}),
  };

  const next: PlannerEntries = { ...entries };
  delete next[sourceKey];
  appendOverflowToTomorrow(next, cleanEntry);
  const finalEntries = isTodayPlannerKey(sourceKey)
    ? compactTodayPlannerEntries(next)
    : next;

  return { entries: finalEntries, moved: cleanEntry };
}

/**
 * Clears a planner slot after explicitly scheduling its task on a future
 * calendar date (beyond tomorrow), returning the cleaned task payload.
 */
export function clearPlannerSlotAfterReschedule(
  entries: PlannerEntries,
  sourceKey: string
): { entries: PlannerEntries; removed: PlannerEntry | null } {
  if (sourceKey === PLANNER_TOMORROW_KEY) {
    return { entries, removed: null };
  }
  const sourceEntry = entries[sourceKey];
  if (!sourceEntry || sourceEntry.text.trim().length === 0) {
    return { entries, removed: null };
  }

  const removed: PlannerEntry = {
    text: sourceEntry.text.trim(),
    done: false,
    ...(sourceEntry.mode ? { mode: sourceEntry.mode } : {}),
    ...(sourceEntry.note?.trim() ? { note: sourceEntry.note.trim() } : {}),
  };

  const next: PlannerEntries = { ...entries };
  delete next[sourceKey];
  const finalEntries = isTodayPlannerKey(sourceKey)
    ? compactTodayPlannerEntries(next)
    : next;

  return { entries: finalEntries, removed };
}

/**
 * Deletes a planner entry completely (text, done, mode, note, recurring flag).
 * If the key is a "Para hoy" row, compacts remaining extra para_hoy_* rows.
 */
export function deletePlannerEntry(
  entries: PlannerEntries,
  slotKey: string
): PlannerEntries {
  if (!(slotKey in entries)) return entries;
  const next: PlannerEntries = { ...entries };
  delete next[slotKey];
  return isTodayPlannerKey(slotKey)
    ? compactTodayPlannerEntries(next)
    : next;
}

/**
 * Swaps two planner entries (preserving text, done, mode, note, and recurring).
 * Used in the compact "Ahora en tu día" strip so dragging between visible
 * half-hour slots never unexpectedly shifts unrelated blocks.
 */
export function swapPlannerSlots(
  entries: PlannerEntries,
  fromKey: string,
  toKey: string
): PlannerEntries {
  if (fromKey === toKey) return entries;
  const fromEntry = entries[fromKey];
  const toEntry = entries[toKey];
  const fromHasData = hasEntryData(fromEntry);
  const toHasData = hasEntryData(toEntry);
  if (!fromHasData && !toHasData) return entries;

  const next: PlannerEntries = { ...entries };
  if (fromHasData) {
    next[toKey] = { ...fromEntry };
  } else {
    delete next[toKey];
  }
  if (toHasData) {
    next[fromKey] = { ...toEntry };
  } else {
    delete next[fromKey];
  }
  return next;
}

export function rolloverPlannerForNewDay(
  entries: PlannerEntries,
  recurringTaskTexts?: ReadonlyArray<string>
): PlannerEntries {
  const next: PlannerEntries = {};
  const recurringSet = normalizeRecurringTextSet(recurringTaskTexts);

  const tomorrow = entries[PLANNER_TOMORROW_KEY];
  if (tomorrow && tomorrow.text.trim().length > 0 && !isRecurringEntry(tomorrow, recurringSet)) {
    next[PLANNER_TODAY_KEY] = {
      text: tomorrow.text.trim(),
      done: false,
      ...(tomorrow.mode ? { mode: tomorrow.mode } : {}),
      ...(tomorrow.note?.trim() ? { note: tomorrow.note.trim() } : {}),
    };
  }

  const seenTexts = new Set<string>();
  const carryOver: PlannerEntry[] = [];
  const addCarryOver = (entry: PlannerEntry | undefined) => {
    if (!entry || entry.done) return;
    if (isRecurringEntry(entry, recurringSet)) return;
    const trimmed = entry.text.trim();
    if (!trimmed) return;
    const normalized = trimmed.toLowerCase();
    if (seenTexts.has(normalized)) return;
    seenTexts.add(normalized);
    carryOver.push({
      text: trimmed,
      done: false,
      ...(entry.mode ? { mode: entry.mode } : {}),
      ...(entry.note?.trim() ? { note: entry.note.trim() } : {}),
    });
  };

  // Preserve unfinished tasks from all Para hoy slots, timed slots (chronological), and prior Ayer tasks
  for (const key of getTodayPlannerKeys(entries)) {
    addCarryOver(entries[key]);
  }
  const timedKeys = Object.keys(entries)
    .filter((key) => !isSpecialPlannerKey(key))
    .sort((a, b) => a.localeCompare(b));
  for (const key of timedKeys) {
    addCarryOver(entries[key]);
  }
  for (const key of getYesterdayPlannerKeys(entries)) {
    addCarryOver(entries[key]);
  }

  carryOver.forEach((entry, idx) => {
    next[`${PLANNER_YESTERDAY_PREFIX}${idx + 1}`] = entry;
  });

  return next;
}

export function reorderPlannerRows(
  entries: PlannerEntries,
  orderedKeys: string[],
  fromKey: string,
  toKey: string
): PlannerEntries {
  if (fromKey === toKey) return entries;
  const fromIsYesterday = isYesterdayPlannerKey(fromKey);
  const toIsYesterday = isYesterdayPlannerKey(toKey);
  const fromIsToday = isTodayPlannerKey(fromKey);
  const toIsToday = isTodayPlannerKey(toKey);

  // Dragging a "Para hoy" row into a timed slot moves it cleanly into that hour
  // (shifting occupied timed slots down if needed) and collapses extra empty "Para hoy" rows.
  if (fromIsToday && !toIsToday && !toIsYesterday && toKey !== PLANNER_TOMORROW_KEY) {
    const sourceEntry = entries[fromKey];
    if (!hasEntryData(sourceEntry)) return entries;

    const timedKeys = orderedKeys.filter((key) => !isSpecialPlannerKey(key));
    const targetIdx = timedKeys.indexOf(toKey);
    if (targetIdx === -1) return entries;

    const next: PlannerEntries = { ...entries };
    delete next[fromKey];

    if (!hasEntryData(next[toKey])) {
      next[toKey] = { ...sourceEntry };
      return compactTodayPlannerEntries(next);
    }

    // Shift occupied timed slots down into the next free slot (or overflow the last slot to Mañana)
    let emptyIdx = -1;
    for (let i = targetIdx + 1; i < timedKeys.length; i += 1) {
      if (!hasEntryData(next[timedKeys[i]])) {
        emptyIdx = i;
        break;
      }
    }

    if (emptyIdx === -1) {
      const lastKey = timedKeys[timedKeys.length - 1];
      appendOverflowToTomorrow(next, entries[lastKey]);
      emptyIdx = timedKeys.length - 1;
    }

    for (let i = emptyIdx - 1; i >= targetIdx; i -= 1) {
      const moveFrom = timedKeys[i];
      const moveTo = timedKeys[i + 1];
      const moving = entries[moveFrom];
      if (hasEntryData(moving)) {
        next[moveTo] = { ...moving };
      } else {
        delete next[moveTo];
      }
    }

    next[toKey] = { ...sourceEntry };
    return compactTodayPlannerEntries(next);
  }

  // Dragging an "Ayer" row up into the planner (timed slot, Para hoy, or Mañana)
  if (fromIsYesterday && !toIsYesterday) {
    const sourceEntry = entries[fromKey];
    if (!hasEntryData(sourceEntry)) return entries;

    const next: PlannerEntries = { ...entries };
    delete next[fromKey];

    if (toKey === PLANNER_TOMORROW_KEY) {
      appendOverflowToTomorrow(next, sourceEntry);
      return next;
    }

    if (toIsToday) {
      const displaced = next[toKey];
      next[toKey] = { ...sourceEntry };
      if (hasEntryData(displaced)) {
        next[fromKey] = { ...displaced };
      }
      return next;
    }

    const timedKeys = orderedKeys.filter((key) => !isSpecialPlannerKey(key));
    const targetIdx = timedKeys.indexOf(toKey);
    if (targetIdx === -1) return entries;

    if (!hasEntryData(next[toKey])) {
      next[toKey] = { ...sourceEntry };
      return next;
    }

    // Shift occupied timed slots down into the next free slot (or overflow the last slot to Mañana)
    let emptyIdx = -1;
    for (let i = targetIdx + 1; i < timedKeys.length; i += 1) {
      if (!hasEntryData(next[timedKeys[i]])) {
        emptyIdx = i;
        break;
      }
    }

    if (emptyIdx === -1) {
      const lastKey = timedKeys[timedKeys.length - 1];
      appendOverflowToTomorrow(next, entries[lastKey]);
      emptyIdx = timedKeys.length - 1;
    }

    for (let i = emptyIdx - 1; i >= targetIdx; i -= 1) {
      const moveFrom = timedKeys[i];
      const moveTo = timedKeys[i + 1];
      const moving = entries[moveFrom];
      if (hasEntryData(moving)) {
        next[moveTo] = { ...moving };
      } else {
        delete next[moveTo];
      }
    }

    next[toKey] = { ...sourceEntry };
    return next;
  }

  // Dragging a planner row down onto an "Ayer" row swaps them without shifting other hours
  if (!fromIsYesterday && toIsYesterday) {
    if (!orderedKeys.includes(fromKey) || !orderedKeys.includes(toKey)) {
      return entries;
    }
    const next: PlannerEntries = { ...entries };
    const fromEntry = entries[fromKey];
    const toEntry = entries[toKey];
    if (hasEntryData(fromEntry)) next[toKey] = { ...fromEntry };
    else delete next[toKey];
    if (hasEntryData(toEntry)) next[fromKey] = { ...toEntry };
    else delete next[fromKey];
    return fromIsToday ? compactTodayPlannerEntries(next) : next;
  }

  // Dragging a Para hoy row to Mañana moves it and compacts extra empty Para hoy slots
  if (fromIsToday && toKey === PLANNER_TOMORROW_KEY) {
    const sourceEntry = entries[fromKey];
    if (!hasEntryData(sourceEntry)) return entries;
    const next: PlannerEntries = { ...entries };
    delete next[fromKey];
    appendOverflowToTomorrow(next, sourceEntry);
    return compactTodayPlannerEntries(next);
  }

  // Reorder strictly within its own section so timed slots never spill into Ayer rows
  const sectionKeys =
    fromIsYesterday && toIsYesterday
      ? orderedKeys.filter((key) => isYesterdayPlannerKey(key))
      : fromIsToday && toIsToday
        ? orderedKeys.filter((key) => isTodayPlannerKey(key))
        : orderedKeys.filter((key) => !isYesterdayPlannerKey(key));

  const fromIdx = sectionKeys.indexOf(fromKey);
  const toIdx = sectionKeys.indexOf(toKey);
  if (fromIdx === -1 || toIdx === -1) return entries;

  const list = sectionKeys.map((key) => {
    const item = entries[key];
    return item ? { ...item } : { text: '', done: false };
  });

  const [moved] = list.splice(fromIdx, 1);
  list.splice(toIdx, 0, moved);

  const next: PlannerEntries = { ...entries };
  sectionKeys.forEach((key, idx) => {
    const item = list[idx];
    if (hasEntryData(item)) {
      next[key] = item;
    } else {
      delete next[key];
    }
  });
  return next;
}

export interface PlannerEnergySummary {
  focusSlots: number;
  facilSlots: number;
  reSlots: number;
  personasSlots: number;
  habitosSlots: number;
  urgenteSlots: number;
  focusMinutes: number;
  facilMinutes: number;
  reMinutes: number;
  personasMinutes: number;
  habitosMinutes: number;
  urgenteMinutes: number;
  totalTaggedMinutes: number;
}

export function getModeMinutesFromSummary(
  summary: PlannerEnergySummary,
  mode: PlannerEnergyMode
): number {
  switch (mode) {
    case 'focus':
      return summary.focusMinutes;
    case 'facil':
      return summary.facilMinutes;
    case 're':
      return summary.reMinutes;
    case 'personas':
      return summary.personasMinutes;
    case 'habitos':
      return summary.habitosMinutes;
    case 'urgente':
      return summary.urgenteMinutes;
  }
}

export function computePlannerEnergySummary(
  entries: PlannerEntries
): PlannerEnergySummary {
  let focusSlots = 0;
  let facilSlots = 0;
  let reSlots = 0;
  let personasSlots = 0;
  let habitosSlots = 0;
  let urgenteSlots = 0;

  for (const [key, entry] of Object.entries(entries)) {
    if (isSpecialPlannerKey(key) || !entry?.mode) continue;
    if (entry.mode === 'focus') focusSlots += 1;
    else if (entry.mode === 'facil') facilSlots += 1;
    else if (entry.mode === 're') reSlots += 1;
    else if (entry.mode === 'personas') personasSlots += 1;
    else if (entry.mode === 'habitos') habitosSlots += 1;
    else if (entry.mode === 'urgente') urgenteSlots += 1;
  }

  const focusMinutes = focusSlots * 30;
  const facilMinutes = facilSlots * 30;
  const reMinutes = reSlots * 30;
  const personasMinutes = personasSlots * 30;
  const habitosMinutes = habitosSlots * 30;
  const urgenteMinutes = urgenteSlots * 30;

  return {
    focusSlots,
    facilSlots,
    reSlots,
    personasSlots,
    habitosSlots,
    urgenteSlots,
    focusMinutes,
    facilMinutes,
    reMinutes,
    personasMinutes,
    habitosMinutes,
    urgenteMinutes,
    totalTaggedMinutes:
      focusMinutes +
      facilMinutes +
      reMinutes +
      personasMinutes +
      habitosMinutes +
      urgenteMinutes,
  };
}

export function formatDurationEs(minutes: number): string {
  const safe = Math.max(0, Math.round(minutes));
  if (safe < 60) return `${safe} min`;
  const hours = safe / 60;
  return Number.isInteger(hours) ? `${hours} h` : `${hours.toFixed(1)} h`;
}

export interface ActivePlannerBlock {
  slotKey: string;
  label: string;
  text: string;
  mode?: PlannerEnergyMode;
}

export function getActivePlannerBlock(
  entries: PlannerEntries,
  currentMinutesOfDay: number
): ActivePlannerBlock | null {
  const slotKey = getCurrentHalfHourKey(currentMinutesOfDay);
  const entry = entries[slotKey];
  if (!entry || entry.text.trim().length === 0) return null;
  return {
    slotKey,
    label: formatTime12Hour(slotKey),
    text: entry.text.trim(),
    ...(entry.mode ? { mode: entry.mode } : {}),
  };
}

export function pickNextEasyPlannerTask(
  entries: PlannerEntries
): { slotKey: string; text: string } | null {
  const sortedKeys = Object.keys(entries).sort((a, b) => {
    if (a === PLANNER_TODAY_KEY) return -1;
    if (b === PLANNER_TODAY_KEY) return 1;
    if (a === PLANNER_TOMORROW_KEY) return 1;
    if (b === PLANNER_TOMORROW_KEY) return -1;
    const aY = isYesterdayPlannerKey(a);
    const bY = isYesterdayPlannerKey(b);
    if (aY && !bY) return 1;
    if (!aY && bY) return -1;
    return a.localeCompare(b);
  });

  for (const key of sortedKeys) {
    if (key === PLANNER_TOMORROW_KEY) continue;
    const entry = entries[key];
    if (entry && entry.mode === 'facil' && !entry.done && entry.text.trim().length > 0) {
      return { slotKey: key, text: entry.text.trim() };
    }
  }
  return null;
}

