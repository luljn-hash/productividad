import { formatTime12Hour } from './anclaLogic';

export type PlannerEnergyMode = 'focus' | 'facil' | 're' | 'personas' | 'habitos';

export interface PlannerEntry {
  text: string;
  done: boolean;
  mode?: PlannerEnergyMode;
}

export type PlannerEntries = Record<string, PlannerEntry>;

export const PLANNER_MODE_ORDER: PlannerEnergyMode[] = [
  'focus',
  'facil',
  're',
  'personas',
  'habitos',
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

function hasEntryData(entry: PlannerEntry | undefined): entry is PlannerEntry {
  return Boolean(
    entry && (entry.text.trim().length > 0 || entry.done || entry.mode)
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
  const lines: string[] = [];
  const todayEntry = entries[PLANNER_TODAY_KEY];
  if (todayEntry && todayEntry.text.trim().length > 0) {
    lines.push(
      `[${todayEntry.done ? 'x' : ' '}] Para hoy · ${todayEntry.text.trim()}${formatModeSuffix(todayEntry.mode)}`
    );
  }

  const slotLines = Object.entries(entries)
    .filter(([key, entry]) => !isSpecialPlannerKey(key) && entry && entry.text.trim().length > 0)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(
      ([timeHHMM, entry]) =>
        `[${entry.done ? 'x' : ' '}] ${formatTime12Hour(timeHHMM)} · ${entry.text.trim()}${formatModeSuffix(entry.mode)}`
    );
  lines.push(...slotLines);

  const tomorrowEntry = entries[PLANNER_TOMORROW_KEY];
  if (tomorrowEntry && tomorrowEntry.text.trim().length > 0) {
    lines.push(
      `[${tomorrowEntry.done ? 'x' : ' '}] Mañana · ${tomorrowEntry.text.trim()}${formatModeSuffix(tomorrowEntry.mode)}`
    );
  }

  return lines;
}

function appendOverflowToTomorrow(
  next: PlannerEntries,
  lastEntry: PlannerEntry | undefined
): boolean {
  if (!lastEntry || lastEntry.text.trim().length === 0) return false;
  const existingTomorrow = next[PLANNER_TOMORROW_KEY]?.text.trim() ?? '';
  const overflowText = lastEntry.text.trim();
  const combinedText = existingTomorrow
    ? `${existingTomorrow} · ${overflowText}`
    : overflowText;
  const nextMode = existingTomorrow
    ? next[PLANNER_TOMORROW_KEY]?.mode
    : lastEntry.mode;
  next[PLANNER_TOMORROW_KEY] = {
    text: combinedText,
    done: false,
    ...(nextMode ? { mode: nextMode } : {}),
  };
  return true;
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
  if (appendOverflowToTomorrow(next, lastEntry)) {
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
  sourceKey: string
): {
  entries: PlannerEntries;
  targetKey: string | null;
  overflowedToTomorrow: boolean;
} {
  if (slots.length === 0 || sourceKey === PLANNER_TOMORROW_KEY) {
    return { entries, targetKey: null, overflowedToTomorrow: false };
  }

  const sourceEntry = entries[sourceKey];
  if (!hasEntryData(sourceEntry)) {
    return { entries, targetKey: null, overflowedToTomorrow: false };
  }

  const insertIdx =
    sourceKey === PLANNER_TODAY_KEY ? 0 : slots.indexOf(sourceKey) + 1;

  if (insertIdx < 0) {
    return { entries, targetKey: null, overflowedToTomorrow: false };
  }

  const next: PlannerEntries = { ...entries };

  // If duplicating the very last visible slot, send the copy to "Mañana"
  if (insertIdx >= slots.length) {
    const overflowed = appendOverflowToTomorrow(next, sourceEntry);
    return {
      entries: next,
      targetKey: overflowed ? PLANNER_TOMORROW_KEY : null,
      overflowedToTomorrow: overflowed,
    };
  }

  // Overflow the last visible slot into "Mañana" before shifting down
  const lastSlotKey = slots[slots.length - 1];
  const overflowedToTomorrow = appendOverflowToTomorrow(next, entries[lastSlotKey]);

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
  };
  next[slots[insertIdx]] = duplicated;

  return {
    entries: next,
    targetKey: slots[insertIdx],
    overflowedToTomorrow,
  };
}

export function rolloverPlannerForNewDay(entries: PlannerEntries): PlannerEntries {
  const tomorrow = entries[PLANNER_TOMORROW_KEY];
  if (tomorrow && tomorrow.text.trim().length > 0) {
    return {
      [PLANNER_TODAY_KEY]: {
        text: tomorrow.text.trim(),
        done: false,
        ...(tomorrow.mode ? { mode: tomorrow.mode } : {}),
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
  focusMinutes: number;
  facilMinutes: number;
  reMinutes: number;
  personasMinutes: number;
  habitosMinutes: number;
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

  for (const [key, entry] of Object.entries(entries)) {
    if (isSpecialPlannerKey(key) || !entry?.mode) continue;
    if (entry.mode === 'focus') focusSlots += 1;
    else if (entry.mode === 'facil') facilSlots += 1;
    else if (entry.mode === 're') reSlots += 1;
    else if (entry.mode === 'personas') personasSlots += 1;
    else if (entry.mode === 'habitos') habitosSlots += 1;
  }

  const focusMinutes = focusSlots * 30;
  const facilMinutes = facilSlots * 30;
  const reMinutes = reSlots * 30;
  const personasMinutes = personasSlots * 30;
  const habitosMinutes = habitosSlots * 30;

  return {
    focusSlots,
    facilSlots,
    reSlots,
    personasSlots,
    habitosSlots,
    focusMinutes,
    facilMinutes,
    reMinutes,
    personasMinutes,
    habitosMinutes,
    totalTaggedMinutes:
      focusMinutes + facilMinutes + reMinutes + personasMinutes + habitosMinutes,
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

