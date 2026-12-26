import { DailyCompass } from './anclaLogic';
import {
  PlannerEntries,
  getCurrentHalfHourKey,
} from './dayPlanner';
import { HABIT_COLUMN_ORDER, HabitColumnsState } from './habitColumns';
import { HourlyHabit, PriorityHabit } from './habitsAndExport';

export const DEFAULT_DAILY_GOAL = 10;
export const DEFAULT_PRE_CLOSE_HOUR = 13;
export const MAX_HISTORY_DAYS = 180;

export type DailyYesNoAnswer = 'yes' | 'no' | null;

export interface GamificationRules {
  dailyObjective: number;
  secondaryGoal: number;
  habit: number;
  pomodoro: number;
  pomodoroChecklist: number;
  noiseDistraction: number;
  monsterAffected: number;
  offPlan: number;
  lateSleep: number;
  noPreClose: number;
}

export const DEFAULT_GAMIFICATION_RULES: GamificationRules = {
  dailyObjective: 3,
  secondaryGoal: 1,
  habit: 1,
  pomodoro: 1,
  pomodoroChecklist: 1,
  noiseDistraction: -1,
  monsterAffected: -1,
  offPlan: -1,
  lateSleep: -1,
  noPreClose: -1,
};

export interface HourlyCheckInEntry {
  hourKey: string;
  noise: boolean;
  monster: boolean;
  offPlan: boolean;
  plannedTaskText: string;
  savedAtISO: string;
}

export interface GamificationTodayState {
  dateKey: string;
  pomodorosCompleted: number;
  checklistsCompleted: number;
  checklistRewardedForCycle: boolean;
  lateSleep: boolean;
  noPreClose: boolean;
  earlySleepAnswer: DailyYesNoAnswer;
  preCloseAnswer: DailyYesNoAnswer;
  hourlyCheckIns: Record<string, HourlyCheckInEntry>;
}

export interface GamificationBreakdown {
  dailyObjectivePoints: number;
  dailyObjectiveDone: boolean;
  secondaryGoalsCount: number;
  secondaryGoalsPoints: number;
  priorityHabitsDone: number;
  hourlyHabitsDone: number;
  columnHabitsDone: number;
  habitsCount: number;
  habitsPoints: number;
  pomodorosCount: number;
  pomodorosPoints: number;
  checklistsCount: number;
  checklistsPoints: number;
  noiseCount: number;
  noisePoints: number;
  monsterCount: number;
  monsterPoints: number;
  offPlanCount: number;
  offPlanPoints: number;
  lateSleep: boolean;
  earlySleepAnswer?: DailyYesNoAnswer;
  lateSleepPoints: number;
  noPreClose: boolean;
  preCloseAnswer?: DailyYesNoAnswer;
  noPreClosePoints: number;
  hoursCheckedCount: number;
  positiveTotal: number;
  negativeTotal: number;
  total: number;
}

export interface GamificationHistoryEntry {
  dateKey: string;
  score: number;
  goal: number;
  positivePoints: number;
  negativePoints: number;
  hoursChecked: number;
  breakdown: GamificationBreakdown;
  updatedAtISO: string;
}

export interface GamificationState {
  dailyGoal: number;
  preCloseHour: number;
  rules: GamificationRules;
  today: GamificationTodayState;
  history: Record<string, GamificationHistoryEntry>;
}

export type DailyPenaltyKey = 'lateSleep' | 'noPreClose';

export interface GamificationLiveInputs {
  compass: DailyCompass;
  priorityHabits: PriorityHabit[];
  hourlyHabits: HourlyHabit[];
  habitColumns?: HabitColumnsState;
}

const RULE_BOUNDS: Record<keyof GamificationRules, [number, number]> = {
  dailyObjective: [0, 20],
  secondaryGoal: [0, 10],
  habit: [0, 10],
  pomodoro: [0, 10],
  pomodoroChecklist: [0, 10],
  noiseDistraction: [-10, 0],
  monsterAffected: [-10, 0],
  offPlan: [-10, 0],
  lateSleep: [-10, 0],
  noPreClose: [-10, 0],
};

function isDateKey(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value);
}

function isHourKey(value: string): boolean {
  return /^(?:[01]\d|2[0-3]):00$/.test(value);
}

export function clampDailyGoal(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_DAILY_GOAL;
  return Math.max(1, Math.min(200, Math.round(value)));
}

export function clampPreCloseHour(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_PRE_CLOSE_HOUR;
  return Math.max(6, Math.min(22, Math.round(value)));
}

export function clampRuleValue(
  key: keyof GamificationRules,
  value: number
): number {
  const [min, max] = RULE_BOUNDS[key];
  if (!Number.isFinite(value)) return DEFAULT_GAMIFICATION_RULES[key];
  return Math.max(min, Math.min(max, Math.round(value)));
}

export function createEmptyGamificationToday(
  dateKey: string
): GamificationTodayState {
  return {
    dateKey,
    pomodorosCompleted: 0,
    checklistsCompleted: 0,
    checklistRewardedForCycle: false,
    lateSleep: false,
    noPreClose: false,
    earlySleepAnswer: null,
    preCloseAnswer: null,
    hourlyCheckIns: {},
  };
}

export function createDefaultGamificationState(
  todayKey: string
): GamificationState {
  return {
    dailyGoal: DEFAULT_DAILY_GOAL,
    preCloseHour: DEFAULT_PRE_CLOSE_HOUR,
    rules: { ...DEFAULT_GAMIFICATION_RULES },
    today: createEmptyGamificationToday(todayKey),
    history: {},
  };
}

export function sanitizeGamificationRules(raw: unknown): GamificationRules {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_GAMIFICATION_RULES };
  }
  const obj = raw as Partial<Record<keyof GamificationRules, unknown>>;
  const result = { ...DEFAULT_GAMIFICATION_RULES };
  for (const key of Object.keys(
    DEFAULT_GAMIFICATION_RULES
  ) as Array<keyof GamificationRules>) {
    const candidate = Number(obj[key]);
    if (Number.isFinite(candidate)) {
      result[key] = clampRuleValue(key, candidate);
    }
  }
  return result;
}

export function sanitizeHourlyCheckIns(
  raw: unknown
): Record<string, HourlyCheckInEntry> {
  const out: Record<string, HourlyCheckInEntry> = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (!isHourKey(key) || !value || typeof value !== 'object') continue;
    const item = value as Partial<HourlyCheckInEntry>;
    out[key] = {
      hourKey: key,
      noise: Boolean(item.noise),
      monster: Boolean(item.monster),
      offPlan: Boolean(item.offPlan),
      plannedTaskText:
        typeof item.plannedTaskText === 'string'
          ? item.plannedTaskText.slice(0, 240)
          : '',
      savedAtISO:
        typeof item.savedAtISO === 'string' && item.savedAtISO.trim()
          ? item.savedAtISO
          : new Date().toISOString(),
    };
  }
  return out;
}

export function sanitizeGamificationToday(
  raw: unknown,
  fallbackDateKey: string
): GamificationTodayState {
  if (!raw || typeof raw !== 'object') {
    return createEmptyGamificationToday(fallbackDateKey);
  }
  const obj = raw as Partial<GamificationTodayState>;
  const safeDateKey =
    typeof obj.dateKey === 'string' && isDateKey(obj.dateKey)
      ? obj.dateKey
      : fallbackDateKey;
  const pomodorosCompleted = Math.max(
    0,
    Math.min(100, Math.floor(Number(obj.pomodorosCompleted) || 0))
  );
  const checklistsCompleted = Math.max(
    0,
    Math.min(100, Math.floor(Number(obj.checklistsCompleted) || 0))
  );

  const rawEarlySleep = obj.earlySleepAnswer;
  const earlySleepAnswer: DailyYesNoAnswer =
    rawEarlySleep === 'yes' || rawEarlySleep === 'no'
      ? rawEarlySleep
      : obj.lateSleep
        ? 'no'
        : null;

  const rawPreClose = obj.preCloseAnswer;
  const preCloseAnswer: DailyYesNoAnswer =
    rawPreClose === 'yes' || rawPreClose === 'no'
      ? rawPreClose
      : obj.noPreClose
        ? 'no'
        : null;

  return {
    dateKey: safeDateKey,
    pomodorosCompleted,
    checklistsCompleted,
    checklistRewardedForCycle: Boolean(obj.checklistRewardedForCycle),
    lateSleep: earlySleepAnswer === 'no',
    noPreClose: preCloseAnswer === 'no',
    earlySleepAnswer,
    preCloseAnswer,
    hourlyCheckIns: sanitizeHourlyCheckIns(obj.hourlyCheckIns),
  };
}

function sanitizeBreakdown(
  raw: unknown,
  fallbackScore: number,
  fallbackPositive: number,
  fallbackNegative: number,
  fallbackHours: number
): GamificationBreakdown {
  const b = (raw && typeof raw === 'object' ? raw : {}) as Partial<GamificationBreakdown>;
  const num = (v: unknown, def = 0) => (Number.isFinite(Number(v)) ? Number(v) : def);
  return {
    dailyObjectivePoints: num(b.dailyObjectivePoints),
    dailyObjectiveDone: Boolean(b.dailyObjectiveDone),
    secondaryGoalsCount: num(b.secondaryGoalsCount),
    secondaryGoalsPoints: num(b.secondaryGoalsPoints),
    priorityHabitsDone: num(b.priorityHabitsDone),
    hourlyHabitsDone: num(b.hourlyHabitsDone),
    columnHabitsDone: num(b.columnHabitsDone),
    habitsCount: num(b.habitsCount),
    habitsPoints: num(b.habitsPoints),
    pomodorosCount: num(b.pomodorosCount),
    pomodorosPoints: num(b.pomodorosPoints),
    checklistsCount: num(b.checklistsCount),
    checklistsPoints: num(b.checklistsPoints),
    noiseCount: num(b.noiseCount),
    noisePoints: num(b.noisePoints),
    monsterCount: num(b.monsterCount),
    monsterPoints: num(b.monsterPoints),
    offPlanCount: num(b.offPlanCount),
    offPlanPoints: num(b.offPlanPoints),
    lateSleep: Boolean(b.lateSleep),
    lateSleepPoints: num(b.lateSleepPoints),
    noPreClose: Boolean(b.noPreClose),
    noPreClosePoints: num(b.noPreClosePoints),
    hoursCheckedCount: num(b.hoursCheckedCount, fallbackHours),
    positiveTotal: num(b.positiveTotal, fallbackPositive),
    negativeTotal: num(b.negativeTotal, fallbackNegative),
    total: num(b.total, fallbackScore),
  };
}

function trimHistory(
  history: Record<string, GamificationHistoryEntry>
): Record<string, GamificationHistoryEntry> {
  const keys = Object.keys(history).sort();
  if (keys.length <= MAX_HISTORY_DAYS) return history;
  const keptKeys = keys.slice(keys.length - MAX_HISTORY_DAYS);
  const out: Record<string, GamificationHistoryEntry> = {};
  for (const key of keptKeys) {
    out[key] = history[key];
  }
  return out;
}

export function sanitizeGamificationState(
  raw: unknown,
  todayKey: string
): GamificationState {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return createDefaultGamificationState(todayKey);
  }
  const obj = raw as Partial<GamificationState>;
  const rawHistory =
    obj.history && typeof obj.history === 'object' && !Array.isArray(obj.history)
      ? (obj.history as Record<string, unknown>)
      : {};
  const history: Record<string, GamificationHistoryEntry> = {};

  for (const [key, value] of Object.entries(rawHistory)) {
    if (!isDateKey(key) || !value || typeof value !== 'object') continue;
    const item = value as Partial<GamificationHistoryEntry>;
    const score = Number.isFinite(Number(item.score)) ? Math.round(Number(item.score)) : 0;
    const positivePoints = Number.isFinite(Number(item.positivePoints))
      ? Math.round(Number(item.positivePoints))
      : Math.max(0, score);
    const negativePoints = Number.isFinite(Number(item.negativePoints))
      ? Math.round(Number(item.negativePoints))
      : Math.min(0, score);
    const hoursChecked = Math.max(0, Math.floor(Number(item.hoursChecked) || 0));
    history[key] = {
      dateKey: key,
      score,
      goal: clampDailyGoal(Number(item.goal) || DEFAULT_DAILY_GOAL),
      positivePoints,
      negativePoints,
      hoursChecked,
      breakdown: sanitizeBreakdown(
        item.breakdown,
        score,
        positivePoints,
        negativePoints,
        hoursChecked
      ),
      updatedAtISO:
        typeof item.updatedAtISO === 'string' && item.updatedAtISO.trim()
          ? item.updatedAtISO
          : new Date().toISOString(),
    };
  }

  return {
    dailyGoal: clampDailyGoal(Number(obj.dailyGoal ?? DEFAULT_DAILY_GOAL)),
    preCloseHour: clampPreCloseHour(
      Number(obj.preCloseHour ?? DEFAULT_PRE_CLOSE_HOUR)
    ),
    rules: sanitizeGamificationRules(obj.rules),
    today: sanitizeGamificationToday(obj.today, todayKey),
    history: trimHistory(history),
  };
}

export function computeGamificationBreakdown(
  state: GamificationState,
  inputs: GamificationLiveInputs
): GamificationBreakdown {
  const { rules, today } = state;
  const dailyObjectiveDone = Boolean(inputs.compass.objectiveDone);
  const dailyObjectivePoints = dailyObjectiveDone ? rules.dailyObjective : 0;

  const secondaryGoalsCount = inputs.compass.secondaryGoals.filter((g) =>
    Boolean(g.done)
  ).length;
  const secondaryGoalsPoints = secondaryGoalsCount * rules.secondaryGoal;

  const priorityHabitsDone = inputs.priorityHabits.filter((h) => h.done).length;
  const hourlyHabitsDone = inputs.hourlyHabits.filter((h) => h.done).length;
  let columnHabitsDone = 0;
  if (inputs.habitColumns) {
    for (const colKey of HABIT_COLUMN_ORDER) {
      const items = inputs.habitColumns[colKey];
      if (Array.isArray(items)) {
        columnHabitsDone += items.filter((item) => item.done).length;
      }
    }
  }
  const habitsCount = priorityHabitsDone + hourlyHabitsDone + columnHabitsDone;
  const habitsPoints = habitsCount * rules.habit;

  const pomodorosCount = today.pomodorosCompleted;
  const pomodorosPoints = pomodorosCount * rules.pomodoro;

  const checklistsCount = today.checklistsCompleted;
  const checklistsPoints = checklistsCount * rules.pomodoroChecklist;

  const checkIns = Object.values(today.hourlyCheckIns);
  const hoursCheckedCount = checkIns.length;
  const noiseCount = checkIns.filter((entry) => entry.noise).length;
  const monsterCount = checkIns.filter((entry) => entry.monster).length;
  const offPlanCount = checkIns.filter((entry) => entry.offPlan).length;

  const noisePoints = noiseCount * rules.noiseDistraction;
  const monsterPoints = monsterCount * rules.monsterAffected;
  const offPlanPoints = offPlanCount * rules.offPlan;

  const earlySleepPoints =
    today.earlySleepAnswer === 'yes'
      ? Math.abs(rules.lateSleep)
      : today.earlySleepAnswer === 'no'
        ? rules.lateSleep
        : today.lateSleep
          ? rules.lateSleep
          : 0;
  const preClosePoints =
    today.preCloseAnswer === 'yes'
      ? Math.abs(rules.noPreClose)
      : today.preCloseAnswer === 'no'
        ? rules.noPreClose
        : today.noPreClose
          ? rules.noPreClose
          : 0;

  const positiveTotal =
    dailyObjectivePoints +
    secondaryGoalsPoints +
    habitsPoints +
    pomodorosPoints +
    checklistsPoints +
    (earlySleepPoints > 0 ? earlySleepPoints : 0) +
    (preClosePoints > 0 ? preClosePoints : 0);
  const negativeTotal =
    noisePoints +
    monsterPoints +
    offPlanPoints +
    (earlySleepPoints < 0 ? earlySleepPoints : 0) +
    (preClosePoints < 0 ? preClosePoints : 0);

  return {
    dailyObjectivePoints,
    dailyObjectiveDone,
    secondaryGoalsCount,
    secondaryGoalsPoints,
    priorityHabitsDone,
    hourlyHabitsDone,
    columnHabitsDone,
    habitsCount,
    habitsPoints,
    pomodorosCount,
    pomodorosPoints,
    checklistsCount,
    checklistsPoints,
    noiseCount,
    noisePoints,
    monsterCount,
    monsterPoints,
    offPlanCount,
    offPlanPoints,
    lateSleep: today.earlySleepAnswer === 'no' || today.lateSleep,
    earlySleepAnswer: today.earlySleepAnswer,
    lateSleepPoints: earlySleepPoints,
    noPreClose: today.preCloseAnswer === 'no' || today.noPreClose,
    preCloseAnswer: today.preCloseAnswer,
    noPreClosePoints: preClosePoints,
    hoursCheckedCount,
    positiveTotal,
    negativeTotal,
    total: positiveTotal + negativeTotal,
  };
}

export function getHourKeyFromMinutes(minutesOfDay: number): string {
  const clamped = Math.max(0, Math.min(1439, Math.floor(minutesOfDay)));
  const hour = Math.floor(clamped / 60);
  return `${String(hour).padStart(2, '0')}:00`;
}

export function getPlannedTaskForHour(
  plannerEntries: PlannerEntries,
  minutesOfDay: number,
  targetHourKey?: string
): string {
  const hourKey =
    targetHourKey && isHourKey(targetHourKey)
      ? targetHourKey
      : getHourKeyFromMinutes(minutesOfDay);
  const hourPrefix = hourKey.slice(0, 2);
  const currentHalfHour = getCurrentHalfHourKey(minutesOfDay);

  if (currentHalfHour.startsWith(`${hourPrefix}:`)) {
    const currentText = plannerEntries[currentHalfHour]?.text?.trim();
    if (currentText) return currentText;
  }

  const slot00 = plannerEntries[`${hourPrefix}:00`]?.text?.trim();
  if (slot00) return slot00;
  const slot30 = plannerEntries[`${hourPrefix}:30`]?.text?.trim();
  if (slot30) return slot30;

  return '';
}

export function isCurrentHourCheckInPending(
  today: GamificationTodayState,
  minutesOfDay: number
): boolean {
  const currentHourKey = getHourKeyFromMinutes(minutesOfDay);
  return !today.hourlyCheckIns[currentHourKey];
}

export function isEarlySleepPromptActive(
  today: GamificationTodayState
): boolean {
  return today.earlySleepAnswer === null;
}

export function isPreCloseReminderActive(
  today: GamificationTodayState,
  minutesOfDay: number,
  preCloseHour: number
): boolean {
  return (
    minutesOfDay >= clampPreCloseHour(preCloseHour) * 60 &&
    today.preCloseAnswer === null
  );
}

export function upsertHourlyCheckIn(
  state: GamificationState,
  input: {
    hourKey: string;
    noise: boolean;
    monster: boolean;
    offPlan: boolean;
    plannedTaskText: string;
    savedAtISO?: string;
  }
): GamificationState {
  if (!isHourKey(input.hourKey)) return state;
  const entry: HourlyCheckInEntry = {
    hourKey: input.hourKey,
    noise: Boolean(input.noise),
    monster: Boolean(input.monster),
    offPlan: Boolean(input.offPlan),
    plannedTaskText: input.plannedTaskText.trim().slice(0, 240),
    savedAtISO: input.savedAtISO ?? new Date().toISOString(),
  };
  return {
    ...state,
    today: {
      ...state.today,
      hourlyCheckIns: {
        ...state.today.hourlyCheckIns,
        [input.hourKey]: entry,
      },
    },
  };
}

export function recordPomodoroCompleted(
  state: GamificationState
): GamificationState {
  return {
    ...state,
    today: {
      ...state.today,
      pomodorosCompleted: state.today.pomodorosCompleted + 1,
    },
  };
}

export function recordClosingChecklistCompleted(
  state: GamificationState
): { state: GamificationState; awarded: boolean } {
  if (state.today.checklistRewardedForCycle) {
    return { state, awarded: false };
  }
  return {
    awarded: true,
    state: {
      ...state,
      today: {
        ...state.today,
        checklistsCompleted: state.today.checklistsCompleted + 1,
        checklistRewardedForCycle: true,
      },
    },
  };
}

export function resetClosingChecklistCycle(
  state: GamificationState
): GamificationState {
  if (!state.today.checklistRewardedForCycle) return state;
  return {
    ...state,
    today: {
      ...state.today,
      checklistRewardedForCycle: false,
    },
  };
}

export function answerEarlySleep(
  state: GamificationState,
  answer: DailyYesNoAnswer
): GamificationState {
  return {
    ...state,
    today: {
      ...state.today,
      earlySleepAnswer: answer,
      lateSleep: answer === 'no',
    },
  };
}

export function answerPreClose(
  state: GamificationState,
  answer: DailyYesNoAnswer
): GamificationState {
  return {
    ...state,
    today: {
      ...state.today,
      preCloseAnswer: answer,
      noPreClose: answer === 'no',
    },
  };
}

export function toggleDailyPenalty(
  state: GamificationState,
  key: DailyPenaltyKey
): GamificationState {
  if (key === 'lateSleep') {
    const next: DailyYesNoAnswer =
      state.today.earlySleepAnswer === 'no' ? null : 'no';
    return answerEarlySleep(state, next);
  }
  const next: DailyYesNoAnswer =
    state.today.preCloseAnswer === 'no' ? null : 'no';
  return answerPreClose(state, next);
}

export function updateGamificationRule(
  state: GamificationState,
  key: keyof GamificationRules,
  value: number
): GamificationState {
  return {
    ...state,
    rules: {
      ...state.rules,
      [key]: clampRuleValue(key, value),
    },
  };
}

export function updateGamificationDailyGoal(
  state: GamificationState,
  dailyGoal: number
): GamificationState {
  return {
    ...state,
    dailyGoal: clampDailyGoal(dailyGoal),
  };
}

export function updateGamificationPreCloseHour(
  state: GamificationState,
  preCloseHour: number
): GamificationState {
  return {
    ...state,
    preCloseHour: clampPreCloseHour(preCloseHour),
  };
}

export function resetGamificationRulesToDefault(
  state: GamificationState
): GamificationState {
  return {
    ...state,
    dailyGoal: DEFAULT_DAILY_GOAL,
    preCloseHour: DEFAULT_PRE_CLOSE_HOUR,
    rules: { ...DEFAULT_GAMIFICATION_RULES },
  };
}

export function hasGamificationDayActivity(
  state: GamificationState,
  breakdown: GamificationBreakdown
): boolean {
  return (
    breakdown.total !== 0 ||
    breakdown.positiveTotal !== 0 ||
    breakdown.negativeTotal !== 0 ||
    breakdown.hoursCheckedCount > 0 ||
    state.today.pomodorosCompleted > 0 ||
    state.today.checklistsCompleted > 0 ||
    state.today.lateSleep ||
    state.today.noPreClose ||
    state.today.earlySleepAnswer !== null ||
    state.today.preCloseAnswer !== null
  );
}

export function archiveDayIntoHistory(
  state: GamificationState,
  dateKey: string,
  breakdown: GamificationBreakdown,
  updatedAtISO?: string
): GamificationState {
  if (!isDateKey(dateKey)) return state;
  const entry: GamificationHistoryEntry = {
    dateKey,
    score: breakdown.total,
    goal: state.dailyGoal,
    positivePoints: breakdown.positiveTotal,
    negativePoints: breakdown.negativeTotal,
    hoursChecked: breakdown.hoursCheckedCount,
    breakdown,
    updatedAtISO: updatedAtISO ?? new Date().toISOString(),
  };
  return {
    ...state,
    history: trimHistory({
      ...state.history,
      [dateKey]: entry,
    }),
  };
}

export function rolloverGamificationForNewDay(
  state: GamificationState,
  nextDateKey: string,
  prevBreakdown: GamificationBreakdown
): GamificationState {
  if (state.today.dateKey === nextDateKey) return state;
  let nextState = state;
  if (hasGamificationDayActivity(state, prevBreakdown)) {
    nextState = archiveDayIntoHistory(state, state.today.dateKey, prevBreakdown);
  }
  return {
    ...nextState,
    today: createEmptyGamificationToday(nextDateKey),
  };
}

export function formatSignedPoints(value: number): string {
  const rounded = Math.round(value);
  if (rounded > 0) return `+${rounded}`;
  return String(rounded);
}

export function getGamificationStatusLabel(
  score: number,
  dailyGoal: number
): 'Bajo cero' | 'Meta lograda' | 'Por empezar' | 'En ritmo' {
  if (score < 0) return 'Bajo cero';
  if (score >= dailyGoal) return 'Meta lograda';
  if (score === 0) return 'Por empezar';
  return 'En ritmo';
}

export function getSortedHourlyCheckIns(
  today: GamificationTodayState
): HourlyCheckInEntry[] {
  return Object.values(today.hourlyCheckIns).sort((a, b) =>
    a.hourKey.localeCompare(b.hourKey)
  );
}

export interface GamificationSeriesPoint {
  dateKey: string;
  label: string;
  score: number | null;
  goal: number;
  isToday: boolean;
  hitGoal: boolean;
}

export interface GamificationHistorySeries {
  points: GamificationSeriesPoint[];
  averageScore: number | null;
  goalHitCount: number;
  trackedDays: number;
  goalStreak: number;
  maxAbsValue: number;
}

function addDaysToDateKey(dateKey: string, deltaDays: number): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  dt.setDate(dt.getDate() + deltaDays);
  const yy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const dd = String(dt.getDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

function formatShortDayLabel(dateKey: string): string {
  const [, m, d] = dateKey.split('-');
  return `${Number(d)}/${Number(m)}`;
}

export function buildGamificationHistorySeries(
  state: GamificationState,
  todayKey: string,
  todayScore: number,
  days: number
): GamificationHistorySeries {
  const safeDays = Math.max(1, Math.min(90, Math.floor(days)));
  const points: GamificationSeriesPoint[] = [];
  let sum = 0;
  let trackedDays = 0;
  let goalHitCount = 0;
  let maxAbsValue = Math.max(1, state.dailyGoal);

  for (let offset = safeDays - 1; offset >= 0; offset -= 1) {
    const dateKey = addDaysToDateKey(todayKey, -offset);
    const isToday = dateKey === todayKey;
    const historyEntry = state.history[dateKey];
    let score: number | null = null;
    let goal = state.dailyGoal;

    if (isToday) {
      score = todayScore;
      goal = state.dailyGoal;
    } else if (historyEntry) {
      score = historyEntry.score;
      goal = historyEntry.goal;
    }

    const hitGoal = score !== null && score >= goal;
    if (score !== null) {
      sum += score;
      trackedDays += 1;
      if (hitGoal) goalHitCount += 1;
      maxAbsValue = Math.max(maxAbsValue, Math.abs(score), goal);
    }

    points.push({
      dateKey,
      label: formatShortDayLabel(dateKey),
      score,
      goal,
      isToday,
      hitGoal,
    });
  }

  // Consecutive days hitting goal ending at today (or yesterday if today not yet hit)
  let goalStreak = 0;
  for (let i = 0; i < MAX_HISTORY_DAYS; i += 1) {
    const dk = addDaysToDateKey(todayKey, -i);
    if (i === 0) {
      if (todayScore >= state.dailyGoal) {
        goalStreak += 1;
        continue;
      }
      // Still allow streak from yesterday if today is still in progress
      continue;
    }
    const entry = state.history[dk];
    if (entry && entry.score >= entry.goal) {
      goalStreak += 1;
    } else {
      break;
    }
  }

  return {
    points,
    averageScore: trackedDays > 0 ? sum / trackedDays : null,
    goalHitCount,
    trackedDays,
    goalStreak,
    maxAbsValue,
  };
}
