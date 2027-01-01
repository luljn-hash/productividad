const MONTH_NAMES_SHORT = [
  'ene', 'feb', 'mar', 'abr', 'may', 'jun',
  'jul', 'ago', 'sep', 'oct', 'nov', 'dic',
];

const MONTH_NAMES_FULL = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
];

const DAY_NAMES_SHORT = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];

export function todayISO(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function isValidISO(dateStr: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false;
  const d = parseISO(dateStr);
  return !Number.isNaN(d.getTime());
}

export function parseISO(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(y, (m || 1) - 1, d || 1));
}

export function formatISO(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysISO(dateStr: string, days: number): string {
  const d = parseISO(dateStr);
  d.setUTCDate(d.getUTCDate() + Math.round(days));
  return formatISO(d);
}

export function diffDaysISO(startStr: string, endStr: string): number {
  const ms = parseISO(endStr).getTime() - parseISO(startStr).getTime();
  return Math.round(ms / 86400000);
}

export function clampDateISO(dateStr: string, minStr: string, maxStr: string): string {
  if (dateStr < minStr) return minStr;
  if (dateStr > maxStr) return maxStr;
  return dateStr;
}

export function formatDateShort(dateStr: string): string {
  if (!isValidISO(dateStr)) return dateStr;
  const d = parseISO(dateStr);
  const day = d.getUTCDate();
  const month = MONTH_NAMES_SHORT[d.getUTCMonth()];
  return `${day} ${month}`;
}

export function formatDateFull(dateStr: string): string {
  if (!isValidISO(dateStr)) return dateStr;
  const d = parseISO(dateStr);
  const day = d.getUTCDate();
  const month = MONTH_NAMES_SHORT[d.getUTCMonth()];
  const year = d.getUTCFullYear();
  return `${day} ${month} ${year}`;
}

export function getMonthLabel(year: number, monthIndex: number): string {
  return `${MONTH_NAMES_FULL[monthIndex]} ${year}`;
}

export function getMonthShort(monthIndex: number): string {
  return MONTH_NAMES_SHORT[monthIndex].toUpperCase();
}

export function getDayShort(dateStr: string): string {
  const d = parseISO(dateStr);
  return DAY_NAMES_SHORT[d.getUTCDay()];
}

export function getRecentDatesISO(count: number, endDateStr: string = todayISO()): string[] {
  const dates: string[] = [];
  for (let i = count - 1; i >= 0; i--) {
    dates.push(addDaysISO(endDateStr, -i));
  }
  return dates;
}

export function startOfMonthISO(year: number, monthIndex: number): string {
  return formatISO(new Date(Date.UTC(year, monthIndex, 1)));
}

export function endOfMonthISO(year: number, monthIndex: number): string {
  return formatISO(new Date(Date.UTC(year, monthIndex + 1, 0)));
}
