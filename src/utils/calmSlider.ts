export interface CalmSliderLevel {
  id: string;
  label: string;
  color: string;
}

export interface CalmSliderState {
  value: number;
  dateKey: string;
  levels: CalmSliderLevel[];
}

export const DEFAULT_CALM_SLIDER_LEVELS: ReadonlyArray<CalmSliderLevel> = [
  { id: 'level-1', label: 'Estrés total', color: '#D14B4B' },
  { id: 'level-2', label: 'Desbordado', color: '#DE7A38' },
  { id: 'level-3', label: 'Requiero parar', color: '#D4A72C' },
  { id: 'level-4', label: 'Vamos bien', color: '#5EA372' },
  { id: 'level-5', label: 'Como al amanecer', color: '#5B93C7' },
];

export const DEFAULT_CALM_SLIDER_INDEX = 3;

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

export function createDefaultCalmSliderState(todayKey: string): CalmSliderState {
  return {
    value: DEFAULT_CALM_SLIDER_INDEX,
    dateKey: todayKey,
    levels: createDefaultCalmSliderLevels(),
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
  return {
    value,
    dateKey: typeof obj.dateKey === 'string' && obj.dateKey.trim() ? obj.dateKey.trim() : todayKey,
    levels,
  };
}

export function buildCalmSliderGradient(levels: ReadonlyArray<CalmSliderLevel>): string {
  const safe = levels.length === 5 ? levels : DEFAULT_CALM_SLIDER_LEVELS;
  const stops = safe.map((lvl, idx) => `${lvl.color} ${idx * 25}%`).join(', ');
  return `linear-gradient(90deg, ${stops})`;
}
