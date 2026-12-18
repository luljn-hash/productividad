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
  return Object.entries(entries)
    .filter(([, entry]) => entry && entry.text.trim().length > 0)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(
      ([timeHHMM, entry]) =>
        `[${entry.done ? 'x' : ' '}] ${formatTime12Hour(timeHHMM)} · ${entry.text.trim()}`
    );
}
