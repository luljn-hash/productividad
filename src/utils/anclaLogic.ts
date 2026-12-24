export type EnergyLevel = 'low' | 'normal';

export type MovementIntensity = 'gentle' | 'normal' | 'intense';

export type RoutineStep = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export interface SecondaryGoal {
  id: string;
  text: string;
  done: boolean;
}

export interface DailyCompass {
  objective: string;
  objectiveDone: boolean;
  secondaryGoals: [SecondaryGoal, SecondaryGoal, SecondaryGoal];
}

export interface FastingState {
  active: boolean;
  targetTimeHHMM: string;
  targetTimestampMs: number | null;
}

export interface DailyPlan {
  priority: string;
  optional1: string;
  optional2: string;
}

export interface ThoughtNote {
  id: string;
  text: string;
  sentAtISO: string;
  mailtoHref: string;
  tags?: string[];
  dailyObjective?: string;
}

export const DEFAULT_EMAIL = '';
export const TARGET_EMAIL = DEFAULT_EMAIL;
export const EXTERNAL_TIMER_URL = 'https://luljn-hash.github.io/timer/';

export interface TtsConfig {
  enabled: boolean;
  halfwayMessage: string;
  endMessage: string;
}

export function createDefaultTtsConfig(): TtsConfig {
  return {
    enabled: true,
    halfwayMessage: 'Vas a la mitad del tiempo. Respira hondo y sigue a tu ritmo.',
    endMessage: 'Tiempo completado. Buen trabajo, avanza cuando estés listo.',
  };
}

export function getHalfwayTargetSeconds(totalSeconds: number): number {
  if (totalSeconds < 2) {
    return 0;
  }
  return Math.floor(totalSeconds / 2);
}

export function shouldTriggerHalfwayTts(
  prevSeconds: number,
  nextSeconds: number,
  totalSeconds: number,
  alreadyTriggered: boolean
): boolean {
  if (alreadyTriggered || totalSeconds < 2 || nextSeconds <= 0) {
    return false;
  }
  const halfway = getHalfwayTargetSeconds(totalSeconds);
  return prevSeconds > halfway && nextSeconds <= halfway;
}

export function shouldTriggerEndTts(
  prevSeconds: number,
  nextSeconds: number
): boolean {
  return prevSeconds > 0 && nextSeconds === 0;
}

export function isValidEmail(email: string): boolean {
  const trimmed = email.trim();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed);
}

export const FASTING_PRESET_TIMES = [
  { value: '11:00', label: '11:00 AM' },
  { value: '12:00', label: '12:00 PM' },
  { value: '13:00', label: '1:00 PM' },
  { value: '14:00', label: '2:00 PM' },
] as const;

export const MOVEMENT_OPTIONS: Array<{
  id: MovementIntensity;
  label: string;
  baseMinutes: number;
}> = [
  { id: 'gentle', label: 'Suave', baseMinutes: 10 },
  { id: 'normal', label: 'Normal', baseMinutes: 20 },
  { id: 'intense', label: 'Intenso', baseMinutes: 30 },
];

export function getDurationSeconds(
  baseSeconds: number,
  energy: EnergyLevel
): number {
  const safeBase = Math.max(0, Math.round(baseSeconds));
  return energy === 'low' ? Math.max(1, Math.round(safeBase / 2)) : safeBase;
}

export function getMovementSeconds(
  intensity: MovementIntensity,
  energy: EnergyLevel
): number {
  const option =
    MOVEMENT_OPTIONS.find((item) => item.id === intensity) ??
    MOVEMENT_OPTIONS[0];
  return getDurationSeconds(option.baseMinutes * 60, energy);
}

export function getMovementMinutesLabel(
  baseMinutes: number,
  energy: EnergyLevel
): number {
  return energy === 'low' ? Math.round(baseMinutes / 2) : baseMinutes;
}

export function formatTimeMMSS(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(clamped / 60);
  const seconds = clamped % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function formatDurationHMS(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(clamped / 3600);
  const minutes = Math.floor((clamped % 3600) / 60);
  const seconds = clamped % 60;

  if (hours > 0) {
    return `${hours}h ${String(minutes).padStart(2, '0')}m ${String(seconds).padStart(2, '0')}s`;
  }
  return `${minutes}m ${String(seconds).padStart(2, '0')}s`;
}

export function formatTime12Hour(timeHHMM: string): string {
  const [rawH, rawM] = timeHHMM.split(':').map(Number);
  if (!Number.isFinite(rawH) || !Number.isFinite(rawM)) {
    return timeHHMM;
  }
  const period = rawH >= 12 ? 'PM' : 'AM';
  const hour12 = rawH % 12 === 0 ? 12 : rawH % 12;
  return `${hour12}:${String(rawM).padStart(2, '0')} ${period}`;
}

export function computeFastingTargetTimestamp(
  timeHHMM: string,
  nowMs: number = Date.now()
): number {
  const [rawH, rawM] = timeHHMM.split(':').map(Number);
  const hours = Number.isFinite(rawH) ? Math.min(23, Math.max(0, rawH)) : 12;
  const minutes = Number.isFinite(rawM) ? Math.min(59, Math.max(0, rawM)) : 0;

  const target = new Date(nowMs);
  target.setHours(hours, minutes, 0, 0);

  if (target.getTime() <= nowMs) {
    target.setDate(target.getDate() + 1);
  }

  return target.getTime();
}

export function computeFastingRemainingSeconds(
  targetTimestampMs: number | null,
  nowMs: number = Date.now()
): number {
  if (!targetTimestampMs) {
    return 0;
  }
  return Math.max(0, Math.ceil((targetTimestampMs - nowMs) / 1000));
}

export function buildMailtoHref(
  recipient: string,
  thoughtText: string,
  dailyObjective?: string
): string {
  const cleanText = thoughtText.trim();
  const subject = 'ANCLA · Idea o pensamiento de hoy';
  const bodyLines = [cleanText];
  if (dailyObjective && dailyObjective.trim().length > 0) {
    bodyLines.push('', `— Objetivo de hoy: ${dailyObjective.trim()}`);
  }
  const body = bodyLines.join('\n');
  return `mailto:${encodeURIComponent(recipient)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

export function getInitialStepFromSearch(search: string): RoutineStep {
  const params = new URLSearchParams(search);
  if (params.get('autostart') === '1') {
    return 1;
  }
  const stepParam = Number(params.get('step'));
  if (
    Number.isInteger(stepParam) &&
    stepParam >= 0 &&
    stepParam <= 6
  ) {
    return stepParam as RoutineStep;
  }
  return 0;
}

export interface RoutineProgressState {
  dateKey: string;
  step: RoutineStep;
  energy?: EnergyLevel;
}

export function sanitizeRoutineProgress(raw: unknown): RoutineProgressState | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Partial<RoutineProgressState>;
  if (typeof obj.dateKey !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(obj.dateKey)) {
    return null;
  }
  const stepNum = Number(obj.step);
  if (!Number.isInteger(stepNum) || stepNum < 0 || stepNum > 6) {
    return null;
  }
  const energy = obj.energy === 'low' || obj.energy === 'normal' ? obj.energy : undefined;
  return {
    dateKey: obj.dateKey,
    step: stepNum as RoutineStep,
    ...(energy ? { energy } : {}),
  };
}

export function resolveInitialRoutineStep(
  search: string,
  stored: RoutineProgressState | null,
  todayKey: string
): RoutineStep {
  const params = new URLSearchParams(search);
  if (params.get('autostart') === '1' || params.has('step')) {
    return getInitialStepFromSearch(search);
  }
  if (stored && stored.dateKey === todayKey) {
    return stored.step;
  }
  return 0;
}

export function getTimerOverrideSecondsFromSearch(search: string): number | null {
  const params = new URLSearchParams(search);
  const raw = Number(params.get('timerSeconds'));
  if (Number.isInteger(raw) && raw >= 2 && raw <= 3600) {
    return raw;
  }
  return null;
}

export function createDefaultCompass(): DailyCompass {
  return {
    objective: '',
    objectiveDone: false,
    secondaryGoals: [
      { id: 'sec-1', text: '', done: false },
      { id: 'sec-2', text: '', done: false },
      { id: 'sec-3', text: '', done: false },
    ],
  };
}
