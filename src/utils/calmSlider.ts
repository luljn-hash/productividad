export type CalmFocusState = 'enfoque' | 'apagado';

export interface CalmSliderLevel {
  id: string;
  label: string;
  color: string;
}

export interface CalmSliderEntry {
  id: string;
  dateKey: string;
  timestampMs: number;
  value: number;
  focusState: CalmFocusState;
}

export interface CalmSliderState {
  value: number;
  dateKey: string;
  focusState: CalmFocusState;
  levels: CalmSliderLevel[];
  entries: CalmSliderEntry[];
}

export const CALM_REMINDER_INTERVAL_MS = 60 * 60 * 1000;

export const CALM_FOCUS_LABELS: Record<CalmFocusState, string> = {
  enfoque: 'En enfoque y forma',
  apagado: 'Apagado, distraído y sin forma',
};

export const DEFAULT_CALM_SLIDER_LEVELS: ReadonlyArray<CalmSliderLevel> = [
  { id: 'level-1', label: 'Estrés total', color: '#D14B4B' },
  { id: 'level-2', label: 'Desbordado', color: '#DE7A38' },
  { id: 'level-3', label: 'Requiero parar', color: '#D4A72C' },
  { id: 'level-4', label: 'Vamos bien', color: '#5EA372' },
  { id: 'level-5', label: 'Como al amanecer', color: '#5B93C7' },
];

export const DEFAULT_CALM_SLIDER_INDEX = 3;
const MAX_STORED_ENTRIES = 600;

function isValidHexColor(value: string): boolean {
  return /^#[0-9a-f]{6}$/i.test(value.trim());
}

export function createDefaultCalmSliderLevels(): CalmSliderLevel[] {
  return DEFAULT_CALM_SLIDER_LEVELS.map((level) => ({ ...level }));
}

export function clampCalmSliderIndex(value: unknown): number {
  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(num)) return DEFAULT_CALM_SLIDER_INDEX;
  return Math.max(0, Math.min(4, Math.round(num)));
}

export function sanitizeCalmFocusState(value: unknown): CalmFocusState {
  return value === 'apagado' ? 'apagado' : 'enfoque';
}

export function sanitizeCalmSliderLevels(raw: unknown): CalmSliderLevel[] {
  const defaults = createDefaultCalmSliderLevels();
  if (!Array.isArray(raw)) return defaults;

  return defaults.map((fallback, idx) => {
    const candidate = raw[idx];
    if (!candidate || typeof candidate !== 'object') return fallback;
    const obj = candidate as Partial<CalmSliderLevel>;
    const label =
      typeof obj.label === 'string' && obj.label.trim()
        ? obj.label.trim().slice(0, 40)
        : fallback.label;
    const color =
      typeof obj.color === 'string' && isValidHexColor(obj.color)
        ? obj.color.trim()
        : fallback.color;
    return { id: fallback.id, label, color };
  });
}

export function sanitizeCalmSliderEntries(raw: unknown): CalmSliderEntry[] {
  if (!Array.isArray(raw)) return [];
  const out: CalmSliderEntry[] = [];
  const seenIds = new Set<string>();
  for (let i = 0; i < raw.length; i += 1) {
    const item = raw[i];
    if (!item || typeof item !== 'object') continue;
    const obj = item as Partial<CalmSliderEntry>;
    const dateKey =
      typeof obj.dateKey === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(obj.dateKey.trim())
        ? obj.dateKey.trim()
        : '';
    const timestampMs =
      typeof obj.timestampMs === 'number' && Number.isFinite(obj.timestampMs) && obj.timestampMs > 0
        ? obj.timestampMs
        : 0;
    if (!dateKey || !timestampMs) continue;
    let id =
      typeof obj.id === 'string' && obj.id.trim()
        ? obj.id.trim()
        : `cs-${timestampMs}-${i}`;
    while (seenIds.has(id)) {
      id = `${id}-${i}`;
    }
    seenIds.add(id);
    out.push({
      id,
      dateKey,
      timestampMs,
      value: clampCalmSliderIndex(obj.value),
      focusState: sanitizeCalmFocusState(obj.focusState),
    });
  }
  out.sort((a, b) => a.timestampMs - b.timestampMs);
  return out.length > MAX_STORED_ENTRIES ? out.slice(-MAX_STORED_ENTRIES) : out;
}

export function createDefaultCalmSliderState(todayKey: string): CalmSliderState {
  return {
    value: DEFAULT_CALM_SLIDER_INDEX,
    dateKey: todayKey,
    focusState: 'enfoque',
    levels: createDefaultCalmSliderLevels(),
    entries: [],
  };
}

export function sanitizeCalmSliderState(
  raw: unknown,
  todayKey: string
): CalmSliderState {
  if (!raw || typeof raw !== 'object') {
    return createDefaultCalmSliderState(todayKey);
  }
  const obj = raw as Partial<CalmSliderState>;
  const levels = sanitizeCalmSliderLevels(obj.levels);
  const value = clampCalmSliderIndex(obj.value);
  const focusState = sanitizeCalmFocusState(obj.focusState);
  const entries = sanitizeCalmSliderEntries(obj.entries);
  return {
    value,
    dateKey: typeof obj.dateKey === 'string' && obj.dateKey.trim() ? obj.dateKey.trim() : todayKey,
    focusState,
    levels,
    entries,
  };
}

export function recordCalmSliderEntry(
  state: CalmSliderState,
  todayKey: string,
  nowMs: number = Date.now()
): CalmSliderState {
  const entry: CalmSliderEntry = {
    id: `cs-${nowMs}-${Math.random().toString(36).slice(2, 6)}`,
    dateKey: todayKey,
    timestampMs: nowMs,
    value: clampCalmSliderIndex(state.value),
    focusState: sanitizeCalmFocusState(state.focusState),
  };
  const nextEntries = [...state.entries, entry];
  return {
    ...state,
    dateKey: todayKey,
    entries: nextEntries.length > MAX_STORED_ENTRIES ? nextEntries.slice(-MAX_STORED_ENTRIES) : nextEntries,
  };
}

export interface CalmSliderDaySummary {
  dateKey: string;
  count: number;
  averageScore: number | null;
  averageIndex: number | null;
  averageLevel: CalmSliderLevel | null;
  entries: CalmSliderEntry[];
  lastTimestampMs: number | null;
  enfoqueCount: number;
  apagadoCount: number;
}

export function getCalmSliderDaySummary(
  state: CalmSliderState,
  dateKey: string
): CalmSliderDaySummary {
  const levels = sanitizeCalmSliderLevels(state.levels);
  const dayEntries = state.entries.filter((e) => e.dateKey === dateKey);
  if (dayEntries.length === 0) {
    return {
      dateKey,
      count: 0,
      averageScore: null,
      averageIndex: null,
      averageLevel: null,
      entries: [],
      lastTimestampMs: null,
      enfoqueCount: 0,
      apagadoCount: 0,
    };
  }
  let scoreSum = 0;
  let lastTimestampMs = 0;
  let enfoqueCount = 0;
  let apagadoCount = 0;
  for (const e of dayEntries) {
    scoreSum += clampCalmSliderIndex(e.value) + 1;
    if (e.timestampMs > lastTimestampMs) lastTimestampMs = e.timestampMs;
    if (e.focusState === 'apagado') apagadoCount += 1;
    else enfoqueCount += 1;
  }
  const averageScore = Math.round((scoreSum / dayEntries.length) * 10) / 10;
  const averageIndex = clampCalmSliderIndex(averageScore - 1);
  return {
    dateKey,
    count: dayEntries.length,
    averageScore,
    averageIndex,
    averageLevel: levels[averageIndex] ?? levels[DEFAULT_CALM_SLIDER_INDEX],
    entries: dayEntries,
    lastTimestampMs,
    enfoqueCount,
    apagadoCount,
  };
}

export function isCalmSliderOverdue(
  state: CalmSliderState,
  todayKey: string,
  nowMs: number = Date.now(),
  intervalMs: number = CALM_REMINDER_INTERVAL_MS
): boolean {
  const today = getCalmSliderDaySummary(state, todayKey);
  if (today.lastTimestampMs === null) return true;
  return nowMs - today.lastTimestampMs >= intervalMs;
}

export function getCalmSliderRecentDayAverages(
  state: CalmSliderState,
  maxDays: number = 7
): CalmSliderDaySummary[] {
  const uniqueDates = Array.from(new Set(state.entries.map((e) => e.dateKey))).sort();
  const sliced = uniqueDates.slice(-Math.max(1, maxDays));
  return sliced.map((dk) => getCalmSliderDaySummary(state, dk));
}

export function buildCalmSliderGradient(levels: ReadonlyArray<CalmSliderLevel>): string {
  const safe = levels.length === 5 ? levels : DEFAULT_CALM_SLIDER_LEVELS;
  const stops = safe.map((lvl, idx) => `${lvl.color} ${idx * 25}%`).join(', ');
  return `linear-gradient(90deg, ${stops})`;
}
