import { formatTime12Hour } from './anclaLogic';

export interface PlannerEntry {
  text: string;
  done: boolean;
}

export type PlannerEntries = Record<string, PlannerEntry>;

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
export const PLANNER_TOMORROW_KEY = 'manana';

export function isSpecialPlannerKey(key: string): boolean {
  return key === PLANNER_TODAY_KEY || key === PLANNER_TOMORROW_KEY;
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
  const lines: string[] = [];
  const todayEntry = entries[PLANNER_TODAY_KEY];
  if (todayEntry && todayEntry.text.trim().length > 0) {
    lines.push(`[${todayEntry.done ? 'x' : ' '}] Para hoy · ${todayEntry.text.trim()}`);
  }

  const slotLines = Object.entries(entries)
    .filter(([key, entry]) => !isSpecialPlannerKey(key) && entry && entry.text.trim().length > 0)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(
      ([timeHHMM, entry]) =>
        `[${entry.done ? 'x' : ' '}] ${formatTime12Hour(timeHHMM)} · ${entry.text.trim()}`
    );
  lines.push(...slotLines);

  const tomorrowEntry = entries[PLANNER_TOMORROW_KEY];
  if (tomorrowEntry && tomorrowEntry.text.trim().length > 0) {
    lines.push(`[${tomorrowEntry.done ? 'x' : ' '}] Mañana · ${tomorrowEntry.text.trim()}`);
  }

  return lines;
}

export function pushPlannerForward30Min(
  entries: PlannerEntries,
  slots: string[],
  currentSlotKey: string
): {
  entries: PlannerEntries;
  movedCount: number;
  overflowedToTomorrow: boolean;
} {
  if (slots.length === 0) {
    return { entries, movedCount: 0, overflowedToTomorrow: false };
  }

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
  if (lastEntry && lastEntry.text.trim().length > 0) {
    const existingTomorrow = next[PLANNER_TOMORROW_KEY]?.text.trim() ?? '';
    const overflowText = lastEntry.text.trim();
    const combinedText = existingTomorrow
      ? `${existingTomorrow} · ${overflowText}`
      : overflowText;
    next[PLANNER_TOMORROW_KEY] = { text: combinedText, done: false };
    overflowedToTomorrow = true;
    movedCount += 1;
  }

  // Shift every slot from the end down to startIdx forward by 1 half-hour step
  for (let i = slots.length - 2; i >= startIdx; i -= 1) {
    const sourceKey = slots[i];
    const targetKey = slots[i + 1];
    const sourceEntry = entries[sourceKey];
    if (sourceEntry && (sourceEntry.text.trim().length > 0 || sourceEntry.done)) {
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

export function rolloverPlannerForNewDay(entries: PlannerEntries): PlannerEntries {
  const tomorrow = entries[PLANNER_TOMORROW_KEY];
  if (tomorrow && tomorrow.text.trim().length > 0) {
    return {
      [PLANNER_TODAY_KEY]: {
        text: tomorrow.text.trim(),
        done: false,
      },
    };
  }
  return {};
}

export function reorderPlannerRows(
  entries: PlannerEntries,
  orderedKeys: string[],
  fromKey: string,
  toKey: string
): PlannerEntries {
  if (fromKey === toKey) return entries;
  const fromIdx = orderedKeys.indexOf(fromKey);
  const toIdx = orderedKeys.indexOf(toKey);
  if (fromIdx === -1 || toIdx === -1) return entries;

  const list = orderedKeys.map((key) => {
    const item = entries[key];
    return item ? { ...item } : { text: '', done: false };
  });

  const [moved] = list.splice(fromIdx, 1);
  list.splice(toIdx, 0, moved);

  const next: PlannerEntries = { ...entries };
  orderedKeys.forEach((key, idx) => {
    const item = list[idx];
    if (item.text.trim().length > 0 || item.done) {
      next[key] = item;
    } else {
      delete next[key];
    }
  });
  return next;
}
