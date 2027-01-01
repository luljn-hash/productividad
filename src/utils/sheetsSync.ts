import {
  DailyCompass,
  DailyPlan,
  ThoughtNote,
  TtsConfig,
  createDefaultCompass,
  createDefaultTtsConfig,
} from './anclaLogic';
import {
  DashboardMetrics,
  ThemeMode,
  YearlyGoals,
  createDefaultMetrics,
  createEmptyYearlyGoals,
} from './dashboardBackup';
import {
  PLANNER_MODE_META,
  PLANNER_MODE_ORDER,
  PlannerEntries,
  isSpecialPlannerKey,
  parsePlannerEnergyMode,
} from './dayPlanner';
import {
  DayReviewState,
  createDefaultDayReviewState,
  sanitizeDayReviewState,
} from './dayReview';
import {
  HabitColumnsState,
  createEmptyHabitColumns,
  sanitizeHabitColumns,
} from './habitColumns';
import {
  DEFAULT_PRIORITY_HABITS,
  HourlyHabit,
  PriorityHabit,
  clampPomodoroMinutes,
  sanitizePriorityHabits,
} from './habitsAndExport';
import {
  DialogueRow,
  createDefaultDialogueRows,
  sanitizeDialogueRows,
} from './dialogueTable';
import {
  PeriodPlannerState,
  SheetAreaTaskRow,
  createEmptyPeriodPlannerState,
  sanitizePeriodPlannerState,
} from './periodPlanner';
import {
  LearningObjective,
  getLearningDimensionLabel,
  sanitizeLearningObjectives,
} from './learningObjectives';
import {
  GrowthAreaColumn,
  sanitizeGrowthAreas,
} from './growthAreas';
import {
  DEFAULT_PLANNING_TIPS,
  PlanningTip,
  PlanningTipsCheckState,
  sanitizePlanningTips,
  sanitizePlanningTipsChecks,
} from './planningTips';
import {
  FocusTaskTemplate,
  sanitizeFocusTaskTemplates,
} from './focusTasks';
import {
  RecurringTask,
  formatRecurringDaysLabel,
  sanitizeRecurringTasks,
} from './recurringTasks';
import {
  GamificationState,
  sanitizeGamificationState,
} from './gamification';
import {
  DEFAULT_DAY_CLOSING_ITEMS,
  DayClosingCheckState,
  DayClosingItem,
  sanitizeDayClosingChecks,
  sanitizeDayClosingItems,
} from './dayClosingChecklist';
import {
  DEFAULT_REGULATION_TEXTS,
  RegulationChecklistItem,
  RegulationChecklistState,
  sanitizeRegulationState,
} from './regulationChecklist';
import {
  PresenceState,
  sanitizePresenceState,
} from './presenceTracker';
import {
  FriendshipsState,
  sanitizeFriendshipsState,
} from './friendships';
import {
  PeladitasState,
  sanitizePeladitasState,
} from './peladitas';
import { SundayChecklistItem } from './sundayChecklist';
import {
  PlannerBacklogItem,
  sanitizePlannerBacklog,
} from './plannerBacklog';
import type { ProgramMeta, ProjectData } from '../exhibition/types';
import { createEmptyProject } from '../exhibition/template';
import {
  HABIT_HEADERS,
  PROGRAM_HEADERS,
  READING_HEADERS,
  SHEET_TABS,
  TASK_HEADERS,
  parseHabitsFromRows,
  parseProgramMetaFromRows,
  parseReadingsFromRows,
  parseTasksFromRows,
  sanitizeExhibitionNodePositions,
  sanitizeExhibitionProject,
  serializeHabitsToRows,
  serializeProgramMetaToRows,
  serializeReadingsToRows,
  serializeTasksToRows,
} from '../exhibition/sheetsCodec';

export interface SheetsSyncConfig {
  endpointUrl: string;
  token: string;
  sheetUrl?: string;
  autoPushEnabled: boolean;
  autoPullEnabled: boolean;
  lastPushISO: string | null;
  lastPullISO: string | null;
  lastRemoteUpdatedAtISO: string | null;
  lastLocalEditISO: string | null;
}

export interface AnclaSyncSnapshot {
  version: number;
  updatedAtISO: string;
  activeDate: string;
  theme: ThemeMode;
  recipientEmail: string;
  pomodoroMinutes: number;
  compass: DailyCompass;
  plan: DailyPlan;
  ttsConfig: TtsConfig;
  priorityHabits: PriorityHabit[];
  hourlyHabits: HourlyHabit[];
  notes: ThoughtNote[];
  plannerEntries: PlannerEntries;
  yearlyGoals: YearlyGoals;
  metrics: DashboardMetrics;
  sundayChecklist: SundayChecklistItem[];
  dayReview: DayReviewState;
  habitColumns: HabitColumnsState;
  dialogueRows?: DialogueRow[];
  scriptRows?: DialogueRow[];
  periodPlanner?: PeriodPlannerState;
  learningObjectives?: LearningObjective[];
  recurringTasks?: RecurringTask[];
  focusTasks?: FocusTaskTemplate[];
  planningTips?: PlanningTip[];
  planningTipsChecks?: PlanningTipsCheckState;
  dayClosingItems?: DayClosingItem[];
  dayClosingChecks?: DayClosingCheckState;
  gamification?: GamificationState;
  growthAreas?: GrowthAreaColumn[];
  regulationChecklist?: RegulationChecklistState;
  presenceState?: PresenceState;
  friendshipsState?: FriendshipsState;
  peladitasState?: PeladitasState;
  plannerBacklog?: PlannerBacklogItem[];
  exhibitionNotebook?: ProjectData;
  exhibitionNodePositions?: Record<string, { x: number; y: number }>;
}

export const SHEETS_TOKEN_PLACEHOLDER = 'PON_TU_TOKEN_AQUI';
export const SHEETS_CHUNK_SIZE = 40000;

export function createDefaultSheetsSyncConfig(): SheetsSyncConfig {
  return {
    endpointUrl: '',
    token: '',
    sheetUrl: '',
    autoPushEnabled: true,
    autoPullEnabled: false,
    lastPushISO: null,
    lastPullISO: null,
    lastRemoteUpdatedAtISO: null,
    lastLocalEditISO: null,
  };
}

export function isValidAppsScriptUrl(rawUrl: string): boolean {
  const trimmed = rawUrl.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    const isGoogleScriptHost =
      host === 'script.google.com' || host === 'script.googleusercontent.com';
    if (!isGoogleScriptHost) return false;
    return parsed.pathname.startsWith('/macros/');
  } catch {
    return false;
  }
}

export function isValidGoogleSheetUrl(rawUrl: string): boolean {
  const trimmed = rawUrl.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return false;
    return (
      parsed.hostname.toLowerCase() === 'docs.google.com' &&
      parsed.pathname.startsWith('/spreadsheets/')
    );
  } catch {
    return false;
  }
}

export function isSheetsSyncConfigured(config: SheetsSyncConfig): boolean {
  return (
    isValidAppsScriptUrl(config.endpointUrl) &&
    config.token.trim().length >= 8 &&
    config.token.trim() !== SHEETS_TOKEN_PLACEHOLDER
  );
}

export function generateSecureToken(byteLength = 24): string {
  const len = Math.max(16, Math.min(64, Math.round(byteLength)));
  const bytes = new Uint8Array(len);
  const cryptoObj = globalThis.crypto;
  if (cryptoObj && typeof cryptoObj.getRandomValues === 'function') {
    cryptoObj.getRandomValues(bytes);
  } else {
    throw new Error('Tu navegador no permite generar tokens seguros.');
  }
  let out = '';
  for (let i = 0; i < bytes.length; i += 1) {
    out += bytes[i].toString(16).padStart(2, '0');
  }
  return `ancla_${out}`;
}

export function sanitizeSheetsSyncConfig(raw: unknown): SheetsSyncConfig {
  const defaults = createDefaultSheetsSyncConfig();
  if (!raw || typeof raw !== 'object') return defaults;
  const obj = raw as Partial<SheetsSyncConfig>;
  return {
    endpointUrl:
      typeof obj.endpointUrl === 'string' ? obj.endpointUrl.trim() : '',
    token: typeof obj.token === 'string' ? obj.token.trim() : '',
    sheetUrl:
      typeof obj.sheetUrl === 'string' && isValidGoogleSheetUrl(obj.sheetUrl)
        ? obj.sheetUrl.trim()
        : '',
    autoPushEnabled:
      typeof obj.autoPushEnabled === 'boolean'
        ? obj.autoPushEnabled
        : defaults.autoPushEnabled,
    autoPullEnabled:
      typeof obj.autoPullEnabled === 'boolean'
        ? obj.autoPullEnabled
        : defaults.autoPullEnabled,
    lastPushISO:
      typeof obj.lastPushISO === 'string' && obj.lastPushISO.trim()
        ? obj.lastPushISO
        : null,
    lastPullISO:
      typeof obj.lastPullISO === 'string' && obj.lastPullISO.trim()
        ? obj.lastPullISO
        : null,
    lastRemoteUpdatedAtISO:
      typeof obj.lastRemoteUpdatedAtISO === 'string' &&
      obj.lastRemoteUpdatedAtISO.trim()
        ? obj.lastRemoteUpdatedAtISO
        : null,
    lastLocalEditISO:
      typeof obj.lastLocalEditISO === 'string' && obj.lastLocalEditISO.trim()
        ? obj.lastLocalEditISO
        : null,
  };
}

function parseIsoMs(iso: string | null | undefined): number | null {
  if (!iso || typeof iso !== 'string') return null;
  const ms = Date.parse(iso);
  return Number.isFinite(ms) ? ms : null;
}

export function shouldApplyRemoteSnapshot(args: {
  remoteUpdatedAtISO: string | null;
  lastSyncedRemoteISO: string | null;
  lastLocalEditISO: string | null;
  hasPendingLocalPush: boolean;
  isPushing: boolean;
  isFirstDeviceSync?: boolean;
}): boolean {
  if (args.isPushing || args.hasPendingLocalPush) return false;
  if (args.isFirstDeviceSync) return true;
  const remoteMs = parseIsoMs(args.remoteUpdatedAtISO);
  if (remoteMs === null) return false;

  const syncedMs = parseIsoMs(args.lastSyncedRemoteISO);
  if (syncedMs !== null && remoteMs <= syncedMs) {
    return false;
  }

  const localEditMs = parseIsoMs(args.lastLocalEditISO);
  if (localEditMs !== null && remoteMs <= localEditMs) {
    return false;
  }

  return true;
}

export function canAutoPush(args: {
  isConfigured: boolean;
  autoPushEnabled: boolean;
  autoPullEnabled: boolean;
  remoteSyncReady: boolean;
  isCheckingRemote: boolean;
  hasRealLocalEdit: boolean;
}): boolean {
  if (!args.isConfigured || !args.autoPushEnabled) return false;
  if (!args.hasRealLocalEdit) return false;
  if (args.isCheckingRemote) return false;
  if (args.autoPullEnabled && !args.remoteSyncReady) return false;
  return true;
}

export const SYNC_HASH_PREFIX = 'ancla_sync=';

function utf8ToBase64Url(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToUtf8(input: string): string {
  const normalized = input.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

export function buildShareableSyncLink(
  baseUrl: string,
  config: Pick<SheetsSyncConfig, 'endpointUrl' | 'token' | 'sheetUrl'>
): string | null {
  const trimmedEndpoint = config.endpointUrl.trim();
  const trimmedToken = config.token.trim();
  if (
    !isValidAppsScriptUrl(trimmedEndpoint) ||
    trimmedToken.length < 8 ||
    trimmedToken === SHEETS_TOKEN_PLACEHOLDER
  ) {
    return null;
  }
  try {
    const url = new URL(baseUrl);
    const payload: { e: string; t: string; s?: string } = {
      e: trimmedEndpoint,
      t: trimmedToken,
    };
    const trimmedSheet = typeof config.sheetUrl === 'string' ? config.sheetUrl.trim() : '';
    if (trimmedSheet && isValidGoogleSheetUrl(trimmedSheet)) {
      payload.s = trimmedSheet;
    }
    url.hash = `${SYNC_HASH_PREFIX}${utf8ToBase64Url(JSON.stringify(payload))}`;
    return url.toString();
  } catch {
    return null;
  }
}

export function parseShareableSyncHash(
  hash: string
): { endpointUrl: string; token: string; sheetUrl?: string } | null {
  const cleanHash = hash.startsWith('#') ? hash.slice(1) : hash;
  if (!cleanHash.startsWith(SYNC_HASH_PREFIX)) return null;
  const encoded = cleanHash.slice(SYNC_HASH_PREFIX.length).trim();
  if (!encoded) return null;
  try {
    const parsed = JSON.parse(base64UrlToUtf8(encoded)) as {
      e?: unknown;
      t?: unknown;
      s?: unknown;
    };
    const endpointUrl = typeof parsed.e === 'string' ? parsed.e.trim() : '';
    const token = typeof parsed.t === 'string' ? parsed.t.trim() : '';
    if (
      !isValidAppsScriptUrl(endpointUrl) ||
      token.length < 8 ||
      token === SHEETS_TOKEN_PLACEHOLDER
    ) {
      return null;
    }
    const rawSheet = typeof parsed.s === 'string' ? parsed.s.trim() : '';
    const sheetUrl =
      rawSheet && isValidGoogleSheetUrl(rawSheet) ? rawSheet : undefined;
    return {
      endpointUrl,
      token,
      ...(sheetUrl ? { sheetUrl } : {}),
    };
  } catch {
    return null;
  }
}

export function chunkJsonString(
  json: string,
  chunkSize: number = SHEETS_CHUNK_SIZE
): string[] {
  const size = Math.max(1, Math.floor(chunkSize));
  if (!json) return [''];
  const chunks: string[] = [];
  for (let i = 0; i < json.length; i += size) {
    chunks.push(json.slice(i, i + size));
  }
  return chunks;
}

export function unchunkJsonString(chunks: ReadonlyArray<string>): string {
  return chunks.join('');
}

export function buildSheetsSyncPayload(
  action: 'ping' | 'version' | 'push' | 'pull',
  token: string,
  snapshot?: AnclaSyncSnapshot
): {
  action: 'ping' | 'version' | 'push' | 'pull';
  app: 'ANCLA';
  token: string;
  updatedAtISO: string;
  state?: AnclaSyncSnapshot;
} {
  const cleanToken = token.trim();
  const payload: {
    action: 'ping' | 'version' | 'push' | 'pull';
    app: 'ANCLA';
    token: string;
    updatedAtISO: string;
    state?: AnclaSyncSnapshot;
  } = {
    action,
    app: 'ANCLA',
    token: cleanToken,
    updatedAtISO: snapshot?.updatedAtISO ?? new Date().toISOString(),
  };

  if (action === 'push' && snapshot) {
    // Strip any accidental credential keys before transmitting snapshot state
    const cleanSnapshot = { ...(snapshot as unknown as Record<string, unknown>) };
    delete cleanSnapshot.token;
    delete cleanSnapshot.endpointUrl;
    delete cleanSnapshot.sheetsSync;
    payload.state = cleanSnapshot as unknown as AnclaSyncSnapshot;
  }

  return payload;
}

function sanitizeCompass(raw: unknown): DailyCompass {
  const fallback = createDefaultCompass();
  if (!raw || typeof raw !== 'object') return fallback;
  const obj = raw as Partial<DailyCompass>;
  const sec = Array.isArray(obj.secondaryGoals) ? obj.secondaryGoals : [];
  return {
    objective: typeof obj.objective === 'string' ? obj.objective : '',
    objectiveDone: Boolean(obj.objectiveDone),
    secondaryGoals: [
      {
        id: 'sec-1',
        text: String(sec[0]?.text ?? ''),
        done: Boolean(sec[0]?.done),
      },
      {
        id: 'sec-2',
        text: String(sec[1]?.text ?? ''),
        done: Boolean(sec[1]?.done),
      },
      {
        id: 'sec-3',
        text: String(sec[2]?.text ?? ''),
        done: Boolean(sec[2]?.done),
      },
    ],
  };
}

function sanitizePlannerEntries(raw: unknown): PlannerEntries {
  const cleaned: PlannerEntries = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return cleaned;
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (
      (/^\d{2}:\d{2}$/.test(key) || isSpecialPlannerKey(key)) &&
      value &&
      typeof value === 'object' &&
      typeof (value as { text?: unknown }).text === 'string'
    ) {
      const parsedMode = parsePlannerEnergyMode(
        typeof (value as { mode?: unknown }).mode === 'string'
          ? (value as { mode: string }).mode
          : undefined
      );
      cleaned[key] = {
        text: (value as { text: string }).text,
        done: Boolean((value as { done?: unknown }).done),
        ...(parsedMode ? { mode: parsedMode } : {}),
        ...((value as { recurring?: unknown }).recurring === true
          ? { recurring: true }
          : {}),
        ...(typeof (value as { note?: unknown }).note === 'string' &&
        (value as { note: string }).note.trim().length > 0
          ? { note: (value as { note: string }).note }
          : {}),
      };
    }
  }
  return cleaned;
}

function sanitizeGoalsMap(
  raw: unknown
): Record<string, Record<string, { text: string; done: boolean }>> {
  const out: Record<string, Record<string, { text: string; done: boolean }>> = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  for (const [yearKey, periods] of Object.entries(raw as Record<string, unknown>)) {
    if (!/^\d{4}$/.test(yearKey)) continue;
    if (!periods || typeof periods !== 'object' || Array.isArray(periods)) continue;
    const cleanPeriods: Record<string, { text: string; done: boolean }> = {};
    for (const [periodKey, item] of Object.entries(periods as Record<string, unknown>)) {
      if (!item || typeof item !== 'object') continue;
      const obj = item as { text?: unknown; done?: unknown };
      cleanPeriods[periodKey] = {
        text: typeof obj.text === 'string' ? obj.text : '',
        done: Boolean(obj.done),
      };
    }
    out[yearKey] = cleanPeriods;
  }
  return out;
}

export function sanitizeImportedSyncState(
  raw: unknown,
  todayKey: string
): AnclaSyncSnapshot | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;

  const hasKnownShape =
    'compass' in obj ||
    'plannerEntries' in obj ||
    'priorityHabits' in obj ||
    'dayReview' in obj ||
    'habitColumns' in obj ||
    'dialogueRows' in obj ||
    'scriptRows' in obj ||
    'periodPlanner' in obj ||
    'learningObjectives' in obj ||
    'recurringTasks' in obj ||
    'focusTasks' in obj ||
    'planningTips' in obj ||
    'planningTipsChecks' in obj ||
    'dayClosingItems' in obj ||
    'dayClosingChecks' in obj ||
    'regulationChecklist' in obj ||
    'presenceState' in obj ||
    'friendshipsState' in obj ||
    'peladitasState' in obj ||
    'plannerBacklog' in obj ||
    'exhibitionNotebook' in obj ||
    'exhibitionNodePositions' in obj ||
    'gamification' in obj ||
    'growthAreas' in obj;
  if (!hasKnownShape) return null;

  const defaultTts = createDefaultTtsConfig();
  const rawTts = (obj.ttsConfig ?? {}) as Partial<TtsConfig>;

  const rawPlan = (obj.plan ?? {}) as Partial<DailyPlan>;
  const rawMetrics = (obj.metrics ?? {}) as Partial<DashboardMetrics>;
  const defaultMetrics = createDefaultMetrics();

  const priorityHabits: PriorityHabit[] = Array.isArray(obj.priorityHabits)
    ? obj.priorityHabits
        .filter(
          (h): h is PriorityHabit =>
            Boolean(h) &&
            typeof h === 'object' &&
            typeof (h as PriorityHabit).id === 'string' &&
            typeof (h as PriorityHabit).text === 'string' &&
            typeof (h as PriorityHabit).done === 'boolean'
        )
        .map((h) => ({ id: h.id, text: h.text, done: h.done }))
    : [];

  const hourlyHabits: HourlyHabit[] = Array.isArray(obj.hourlyHabits)
    ? obj.hourlyHabits
        .filter(
          (h): h is HourlyHabit =>
            Boolean(h) &&
            typeof h === 'object' &&
            typeof (h as HourlyHabit).id === 'string' &&
            typeof (h as HourlyHabit).timeHHMM === 'string' &&
            typeof (h as HourlyHabit).text === 'string' &&
            typeof (h as HourlyHabit).done === 'boolean'
        )
        .map((h) => ({
          id: h.id,
          timeHHMM: h.timeHHMM,
          text: h.text,
          done: h.done,
        }))
    : [];

  const notes: ThoughtNote[] = Array.isArray(obj.notes)
    ? obj.notes
        .filter(
          (item): item is Record<string, unknown> =>
            Boolean(item) &&
            typeof item === 'object' &&
            typeof (item as { id?: unknown }).id === 'string' &&
            typeof (item as { text?: unknown }).text === 'string'
        )
        .map((item) => ({
          id: item.id as string,
          text: item.text as string,
          sentAtISO:
            typeof item.sentAtISO === 'string'
              ? item.sentAtISO
              : new Date().toISOString(),
          mailtoHref:
            typeof item.mailtoHref === 'string' ? item.mailtoHref : '',
          tags: Array.isArray(item.tags)
            ? item.tags.filter((t): t is string => typeof t === 'string')
            : undefined,
          dailyObjective:
            typeof item.dailyObjective === 'string'
              ? item.dailyObjective
              : undefined,
        }))
    : [];

  const sundayChecklist: SundayChecklistItem[] = Array.isArray(obj.sundayChecklist)
    ? obj.sundayChecklist
        .filter(
          (item): item is SundayChecklistItem =>
            Boolean(item) &&
            typeof item === 'object' &&
            typeof (item as SundayChecklistItem).id === 'string' &&
            typeof (item as SundayChecklistItem).text === 'string' &&
            typeof (item as SundayChecklistItem).done === 'boolean'
        )
        .map((item) => ({ id: item.id, text: item.text, done: item.done }))
    : [];

  const rawYearlyGoals = (obj.yearlyGoals ?? createEmptyYearlyGoals()) as Partial<YearlyGoals>;

  return {
    version: 1,
    updatedAtISO:
      typeof obj.updatedAtISO === 'string'
        ? obj.updatedAtISO
        : new Date().toISOString(),
    activeDate:
      typeof obj.activeDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(obj.activeDate)
        ? obj.activeDate
        : todayKey,
    theme: obj.theme === 'dark' ? 'dark' : 'light',
    recipientEmail:
      typeof obj.recipientEmail === 'string' ? obj.recipientEmail : '',
    pomodoroMinutes: clampPomodoroMinutes(
      typeof obj.pomodoroMinutes === 'number' ? obj.pomodoroMinutes : 25
    ),
    compass: sanitizeCompass(obj.compass),
    plan: {
      priority: typeof rawPlan.priority === 'string' ? rawPlan.priority : '',
      optional1: typeof rawPlan.optional1 === 'string' ? rawPlan.optional1 : '',
      optional2: typeof rawPlan.optional2 === 'string' ? rawPlan.optional2 : '',
    },
    ttsConfig: {
      enabled:
        typeof rawTts.enabled === 'boolean'
          ? rawTts.enabled
          : defaultTts.enabled,
      halfwayMessage:
        typeof rawTts.halfwayMessage === 'string'
          ? rawTts.halfwayMessage
          : defaultTts.halfwayMessage,
      endMessage:
        typeof rawTts.endMessage === 'string'
          ? rawTts.endMessage
          : defaultTts.endMessage,
    },
    priorityHabits,
    hourlyHabits,
    notes,
    plannerEntries: sanitizePlannerEntries(obj.plannerEntries),
    yearlyGoals: {
      weekly: sanitizeGoalsMap(rawYearlyGoals.weekly),
      monthly: sanitizeGoalsMap(rawYearlyGoals.monthly),
    },
    metrics: {
      pomodoroCount:
        typeof rawMetrics.pomodoroCount === 'number' && rawMetrics.pomodoroCount >= 0
          ? Math.round(rawMetrics.pomodoroCount)
          : defaultMetrics.pomodoroCount,
      breathingCycles:
        typeof rawMetrics.breathingCycles === 'number' &&
        rawMetrics.breathingCycles >= 0
          ? Math.round(rawMetrics.breathingCycles)
          : defaultMetrics.breathingCycles,
      todayPomodoros:
        typeof rawMetrics.todayPomodoros === 'number' && rawMetrics.todayPomodoros >= 0
          ? Math.round(rawMetrics.todayPomodoros)
          : defaultMetrics.todayPomodoros,
      todayBreathingCycles:
        typeof rawMetrics.todayBreathingCycles === 'number' &&
        rawMetrics.todayBreathingCycles >= 0
          ? Math.round(rawMetrics.todayBreathingCycles)
          : defaultMetrics.todayBreathingCycles,
      dailyHistory: Array.isArray(rawMetrics.dailyHistory)
        ? rawMetrics.dailyHistory.filter(
            (d) =>
              Boolean(d) &&
              typeof d === 'object' &&
              typeof (d as { dateKey?: unknown }).dateKey === 'string'
          )
        : [],
    },
    sundayChecklist,
    dayReview: obj.dayReview
      ? sanitizeDayReviewState(obj.dayReview, todayKey)
      : createDefaultDayReviewState(todayKey),
    habitColumns: obj.habitColumns
      ? sanitizeHabitColumns(obj.habitColumns)
      : createEmptyHabitColumns(),
    dialogueRows: obj.dialogueRows
      ? sanitizeDialogueRows(obj.dialogueRows)
      : createDefaultDialogueRows(),
    scriptRows: obj.scriptRows
      ? sanitizeDialogueRows(obj.scriptRows)
      : createDefaultDialogueRows(),
    periodPlanner: obj.periodPlanner
      ? sanitizePeriodPlannerState(obj.periodPlanner)
      : createEmptyPeriodPlannerState(),
    learningObjectives: sanitizeLearningObjectives(obj.learningObjectives),
    recurringTasks: sanitizeRecurringTasks(obj.recurringTasks),
    focusTasks: obj.focusTasks
      ? sanitizeFocusTaskTemplates(obj.focusTasks)
      : undefined,
    planningTips: obj.planningTips
      ? sanitizePlanningTips(obj.planningTips)
      : undefined,
    planningTipsChecks: obj.planningTipsChecks
      ? sanitizePlanningTipsChecks(obj.planningTipsChecks, todayKey)
      : undefined,
    dayClosingItems: obj.dayClosingItems
      ? sanitizeDayClosingItems(obj.dayClosingItems)
      : undefined,
    dayClosingChecks: obj.dayClosingChecks
      ? sanitizeDayClosingChecks(obj.dayClosingChecks, todayKey)
      : undefined,
    gamification: obj.gamification
      ? sanitizeGamificationState(obj.gamification, todayKey)
      : undefined,
    growthAreas: obj.growthAreas
      ? sanitizeGrowthAreas(obj.growthAreas)
      : undefined,
    regulationChecklist: obj.regulationChecklist
      ? sanitizeRegulationState(obj.regulationChecklist)
      : undefined,
    presenceState: obj.presenceState
      ? sanitizePresenceState(obj.presenceState)
      : undefined,
    friendshipsState: obj.friendshipsState
      ? sanitizeFriendshipsState(obj.friendshipsState)
      : undefined,
    peladitasState: obj.peladitasState
      ? sanitizePeladitasState(obj.peladitasState)
      : undefined,
    plannerBacklog: obj.plannerBacklog
      ? sanitizePlannerBacklog(obj.plannerBacklog)
      : undefined,
    exhibitionNotebook: obj.exhibitionNotebook
      ? sanitizeExhibitionProject(obj.exhibitionNotebook, createEmptyProject())
      : undefined,
    exhibitionNodePositions: obj.exhibitionNodePositions
      ? sanitizeExhibitionNodePositions(obj.exhibitionNodePositions)
      : undefined,
  };
}

export function buildAppsScriptCode(token?: string): string {
  const effectiveToken = token?.trim() || SHEETS_TOKEN_PLACEHOLDER;
  const escapedTokenLiteral = JSON.stringify(effectiveToken);

  return `// ANCLA · Conector para Google Sheets (Apps Script)
// 1. Pega este código en tu Google Sheet -> Extensiones -> Apps Script.
// 2. Verifica que SECRET_TOKEN coincida con el token de ANCLA.
// 3. Implementar -> Nueva implementación -> Tipo: Aplicación web
//    Ejecutar como: Yo | Quién tiene acceso: Cualquier persona
// 4. Copia el enlace /exec y pégalo en Configuración -> Google Sheets dentro de ANCLA.

const SECRET_TOKEN = ${escapedTokenLiteral};
const STATE_SHEET = '_ANCLA_ESTADO';
const CHUNK_SIZE = ${SHEETS_CHUNK_SIZE};

function doPost(e) {
  try {
    if (!SECRET_TOKEN || SECRET_TOKEN === ('PON_TU_' + 'TOKEN_AQUI')) {
      return jsonResponse_({ ok: false, error: 'Configura SECRET_TOKEN en Apps Script antes de usar.' });
    }

    const body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    if (!tokensEqual_(String(body.token || ''), SECRET_TOKEN)) {
      return jsonResponse_({ ok: false, error: 'Token inválido.' });
    }

    const action = String(body.action || '');
    if (action === 'translate') {
      const rawText = typeof body.text === 'string' ? body.text.trim() : '';
      if (!rawText) {
        return jsonResponse_({ ok: true, translation: '' });
      }
      if (rawText.length > 2000) {
        return jsonResponse_({ ok: false, error: 'El texto es demasiado largo (máximo 2000 caracteres).' });
      }
      const sourceLang = typeof body.sl === 'string' && /^[a-z-]{2,8}$/i.test(body.sl) ? body.sl : 'es';
      const targetLang = typeof body.tl === 'string' && /^[a-z-]{2,8}$/i.test(body.tl) ? body.tl : 'pt';
      const translation = LanguageApp.translate(rawText, sourceLang, targetLang);
      return jsonResponse_({ ok: true, translation: String(translation || '').trim() });
    }

    if (action === 'version') {
      const ssFast = SpreadsheetApp.getActiveSpreadsheet();
      const updatedAt = loadRawUpdatedAt_(ssFast);
      return jsonResponse_({
        ok: true,
        empty: updatedAt === null,
        updatedAtISO: updatedAt || '',
        spreadsheetUrl: ssFast.getUrl(),
      });
    }

    const lock = LockService.getScriptLock();
    if (!lock.tryLock(10000)) {
      return jsonResponse_({ ok: false, error: 'Hoja ocupada, intenta de nuevo.' });
    }

    try {
      const ss = SpreadsheetApp.getActiveSpreadsheet();
      const spreadsheetUrl = ss.getUrl();
      if (action === 'ping') {
        ensureSheet_(ss, STATE_SHEET);
        return jsonResponse_({
          ok: true,
          message: 'Conexión verificada con ' + ss.getName(),
          spreadsheetUrl: spreadsheetUrl,
          serverTimeISO: new Date().toISOString(),
        });
      }

      if (action === 'push') {
        const state = body.state;
        if (!state || typeof state !== 'object') {
          return jsonResponse_({ ok: false, error: 'Estado vacío.' });
        }
        const nowISO = String(body.updatedAtISO || new Date().toISOString());
        saveRawState_(ss, state, nowISO);
        writeReadableSheets_(ss, state, nowISO);
        return jsonResponse_({
          ok: true,
          updatedAtISO: nowISO,
          spreadsheetUrl: spreadsheetUrl,
        });
      }

      if (action === 'pull') {
        const saved = loadRawState_(ss);
        const tips = readTipsSheet_(ss);
        const dayClosing = readDayClosingSheet_(ss);
        const emergency = readEmergencySheet_(ss);
        const priorityHabits = readPriorityHabitsSheet_(ss);
        if (!saved) {
          return jsonResponse_({
            ok: true,
            empty: true,
            state: null,
            tips: tips,
            dayClosing: dayClosing,
            emergency: emergency,
            priorityHabits: priorityHabits,
            spreadsheetUrl: spreadsheetUrl,
          });
        }
        return jsonResponse_({
          ok: true,
          updatedAtISO: saved.updatedAtISO,
          spreadsheetUrl: spreadsheetUrl,
          state: saved.state,
          tips: tips,
          dayClosing: dayClosing,
          emergency: emergency,
          priorityHabits: priorityHabits,
        });
      }

      if (action === 'pullTips') {
        ensureTipsSheetSeeded_(ss);
        return jsonResponse_({
          ok: true,
          tips: readTipsSheet_(ss),
          spreadsheetUrl: spreadsheetUrl,
        });
      }

      if (action === 'saveTips') {
        const savedTips = writeTipsSheet_(ss, body.tips, body.checks);
        return jsonResponse_({
          ok: true,
          tips: savedTips,
          spreadsheetUrl: spreadsheetUrl,
        });
      }

      if (action === 'pullDayClosing') {
        ensureDayClosingSheetSeeded_(ss);
        return jsonResponse_({
          ok: true,
          items: readDayClosingSheet_(ss),
          spreadsheetUrl: spreadsheetUrl,
        });
      }

      if (action === 'saveDayClosing') {
        const savedClosing = writeDayClosingSheet_(ss, body.items, body.checks);
        return jsonResponse_({
          ok: true,
          items: savedClosing,
          spreadsheetUrl: spreadsheetUrl,
        });
      }

      if (action === 'pullEmergency') {
        ensureEmergencySheetSeeded_(ss);
        return jsonResponse_({
          ok: true,
          items: readEmergencySheet_(ss),
          spreadsheetUrl: spreadsheetUrl,
        });
      }

      if (action === 'saveEmergency') {
        const savedEmergency = writeEmergencySheet_(ss, body.items);
        return jsonResponse_({
          ok: true,
          items: savedEmergency,
          spreadsheetUrl: spreadsheetUrl,
        });
      }

      if (action === 'pullPriorityHabits') {
        ensurePriorityHabitsSheetSeeded_(ss);
        return jsonResponse_({
          ok: true,
          items: readPriorityHabitsSheet_(ss),
          spreadsheetUrl: spreadsheetUrl,
        });
      }

      if (action === 'savePriorityHabits') {
        const savedPriorityHabits = writePriorityHabitsSheet_(ss, body.items);
        return jsonResponse_({
          ok: true,
          items: savedPriorityHabits,
          spreadsheetUrl: spreadsheetUrl,
        });
      }

      if (action === 'pullAreaTasks') {
        ensureAreaTasksSheet_(ss);
        return jsonResponse_({
          ok: true,
          rows: readAreaTasksSheet_(ss),
          spreadsheetUrl: spreadsheetUrl,
        });
      }

      if (action === 'saveAreaTasks') {
        const savedAreaRows = writeAreaTasksSheet_(ss, body.rows);
        return jsonResponse_({
          ok: true,
          rows: savedAreaRows,
          spreadsheetUrl: spreadsheetUrl,
        });
      }

      if (action === 'pullExhibition') {
        return jsonResponse_({
          ok: true,
          tabs: readExhibitionSheets_(ss),
          spreadsheetUrl: spreadsheetUrl,
        });
      }

      if (action === 'saveExhibition') {
        writeExhibitionSheets_(ss, body.tabs || null);
        return jsonResponse_({
          ok: true,
          spreadsheetUrl: spreadsheetUrl,
        });
      }

      return jsonResponse_({ ok: false, error: 'Acción no reconocida.' });
    } finally {
      lock.releaseLock();
    }
  } catch (err) {
    return jsonResponse_({ ok: false, error: String(err && err.message ? err.message : err) });
  }
}

function tokensEqual_(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  if (a.length !== b.length || a.length === 0) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

function jsonResponse_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function safeCell_(val) {
  if (typeof val === 'number' || typeof val === 'boolean') return val;
  const s = String(val == null ? '' : val);
  return /^[=+\\-@\\t\\r]/.test(s) ? "'" + s : s;
}

function ensureSheet_(ss, name) {
  let sheet = ss.getSheetByName(name);
  if (!sheet) sheet = ss.insertSheet(name);
  return sheet;
}

function saveRawState_(ss, state, updatedAtISO) {
  const sheet = ensureSheet_(ss, STATE_SHEET);
  const raw = JSON.stringify(state);
  const rows = [['clave', 'valor', 'actualizado_en']];
  for (let i = 0; i < raw.length; i += CHUNK_SIZE) {
    rows.push(['chunk_' + rows.length, raw.slice(i, i + CHUNK_SIZE), updatedAtISO]);
  }
  sheet.clearContents();
  sheet.getRange(1, 1, rows.length, 3).setValues(rows);
}

function loadRawUpdatedAt_(ss) {
  const sheet = ss.getSheetByName(STATE_SHEET);
  if (!sheet || sheet.getLastRow() < 2) return null;
  const val = sheet.getRange(2, 3).getValue();
  if (!val) return '';
  if (val instanceof Date && typeof val.toISOString === 'function') {
    return val.toISOString();
  }
  return String(val);
}

function loadRawState_(ss) {
  const sheet = ss.getSheetByName(STATE_SHEET);
  if (!sheet) return null;
  const values = sheet.getDataRange().getValues();
  if (values.length < 2) return null;
  let joined = '';
  let updatedAtISO = '';
  for (let i = 1; i < values.length; i++) {
    joined += String(values[i][1] || '');
    if (!updatedAtISO && values[i][2]) updatedAtISO = String(values[i][2]);
  }
  if (!joined) return null;
  return { state: JSON.parse(joined), updatedAtISO: updatedAtISO };
}

function writeTable_(ss, name, rows) {
  const sheet = ensureSheet_(ss, name);
  sheet.clearContents();
  if (rows.length > 0) {
    sheet.getRange(1, 1, rows.length, rows[0].length).setValues(rows);
  }
}

function writeReadableSheets_(ss, state, updatedAtISO) {
  const compass = state.compass || {};
  const sec = Array.isArray(compass.secondaryGoals) ? compass.secondaryGoals : [];
  const metrics = state.metrics || {};

  // 1. Resumen_Hoy
  writeTable_(ss, 'Resumen_Hoy', [
    ['Campo', 'Valor'],
    ['Fecha activa', safeCell_(state.activeDate || '')],
    ['Última sincronización', safeCell_(updatedAtISO)],
    ['Objetivo diario', safeCell_(compass.objective || '')],
    ['Objetivo completado', compass.objectiveDone ? 'Sí' : 'No'],
    ['Secundario 1', safeCell_((sec[0] && sec[0].text) || '')],
    ['Secundario 2', safeCell_((sec[1] && sec[1].text) || '')],
    ['Secundario 3', safeCell_((sec[2] && sec[2].text) || '')],
    ['Pomodoros totales', Number(metrics.pomodoroCount || 0)],
    ['Pomodoros hoy', Number(metrics.todayPomodoros || 0)],
    ['Respiración total', Number(metrics.breathingCycles || 0)],
    ['Respiración hoy', Number(metrics.todayBreathingCycles || 0)],
  ]);

  // 2. Planeador
  const planner = state.plannerEntries || {};
  const plannerRows = [['Bloque', 'Tarea', 'Completada', 'Categoría', 'Nota']];
  Object.keys(planner).sort().forEach(function(key) {
    const entry = planner[key] || {};
    if (!entry.text && !entry.mode && !entry.note) return;
    plannerRows.push([
      safeCell_(key),
      safeCell_(entry.text || ''),
      entry.done ? 'Sí' : 'No',
      safeCell_(entry.mode || ''),
      safeCell_(entry.note || ''),
    ]);
  });
  writeTable_(ss, 'Planeador', plannerRows);

  // 3. Habitos
  const habitRows = [['Grupo', 'Horario', 'Hábito', 'Hecho']];
  (state.priorityHabits || []).forEach(function(h) {
    habitRows.push(['Prioritarios', '', safeCell_(h.text), h.done ? 'Sí' : 'No']);
  });
  (state.hourlyHabits || []).forEach(function(h) {
    habitRows.push(['Por hora', safeCell_(h.timeHHMM), safeCell_(h.text), h.done ? 'Sí' : 'No']);
  });
  const cols = state.habitColumns || {};
  const colLabels = { cuerpo: 'Cuerpo', orden: 'Orden', efectividad: 'Efectividad', snca: 'SNCA', hobbies: 'Hobbies' };
  Object.keys(colLabels).forEach(function(k) {
    (cols[k] || []).forEach(function(item) {
      habitRows.push([colLabels[k], '', safeCell_(item.text), item.done ? 'Sí' : 'No']);
    });
  });
  writeTable_(ss, 'Habitos', habitRows);

  // 4. Revision_Diaria
  const review = state.dayReview || {};
  const questions = Array.isArray(review.questions) ? review.questions : [];
  const historyMap = review.history || {};
  const header = ['Fecha'].concat(questions.map(function(q) { return safeCell_(q.label); })).concat(['Promedio', 'Actualizado']);
  const reviewRows = [header];
  Object.keys(historyMap).sort().reverse().forEach(function(dateKey) {
    const entry = historyMap[dateKey] || {};
    const vals = entry.values || {};
    let sum = 0;
    let count = 0;
    const colsVals = questions.map(function(q) {
      const v = vals[q.id];
      if (typeof v === 'number') { sum += v; count++; return v; }
      return '';
    });
    const avg = count > 0 ? Math.round((sum / count) * 10) / 10 : '';
    reviewRows.push([safeCell_(dateKey)].concat(colsVals).concat([avg, safeCell_(entry.updatedAtISO || '')]));
  });
  writeTable_(ss, 'Revision_Diaria', reviewRows);

  // 5. Notas
  const noteRows = [['Fecha', 'Objetivo', 'Etiquetas', 'Texto']];
  (state.notes || []).forEach(function(n) {
    noteRows.push([
      safeCell_(n.sentAtISO || ''),
      safeCell_(n.dailyObjective || ''),
      safeCell_(Array.isArray(n.tags) ? n.tags.join(', ') : ''),
      safeCell_(n.text || ''),
    ]);
  });
  writeTable_(ss, 'Notas', noteRows);

  // 6. Historial
  const histRows = [['Fecha', 'Objetivo', 'Hecho', 'Fundamentales', 'Por hora', 'Pomodoros', 'Respiración', 'Notas']];
  (metrics.dailyHistory || []).forEach(function(d) {
    histRows.push([
      safeCell_(d.dateKey || ''),
      safeCell_(d.objective || ''),
      d.objectiveDone ? 'Sí' : 'No',
      safeCell_((d.priorityDone || 0) + '/' + (d.priorityTotal || 0)),
      safeCell_((d.hourlyDone || 0) + '/' + (d.hourlyTotal || 0)),
      Number(d.pomodoros || 0),
      Number(d.breathingCycles || 0),
      Number(d.notesCount || 0),
    ]);
  });
  writeTable_(ss, 'Historial', histRows);

  // 7. Guion_PT_ES
  const dlgRows = [['Speaker', 'Portugués', 'Español', 'Traducción (ES -> PT)']];
  (state.dialogueRows || []).forEach(function(r) {
    if (!r) return;
    if (!String(r.portuguese || '').trim() && !String(r.spanish || '').trim() && !String(r.translation || '').trim()) return;
    dlgRows.push([
      safeCell_(r.speaker || 'Speaker 1:'),
      safeCell_(r.portuguese || ''),
      safeCell_(r.spanish || ''),
      safeCell_(r.translation || ''),
    ]);
  });
  writeTable_(ss, 'Guion_PT_ES', dlgRows);

  // 8. Aprendizaje
  const dimLabels = { nuevos: 'Nuevos', consolidar: 'A consolidar', repaso: 'Repaso' };
  const learnRows = [['Dimensión', 'Objetivo', 'Tags', 'Hecho']];
  (state.learningObjectives || []).forEach(function(item) {
    if (!item || !String(item.text || '').trim()) return;
    learnRows.push([
      safeCell_(dimLabels[item.dimension] || 'Nuevos'),
      safeCell_(item.text || ''),
      safeCell_(Array.isArray(item.tags) ? item.tags.join(', ') : ''),
      item.done ? 'Sí' : 'No',
    ]);
  });
  writeTable_(ss, 'Aprendizaje', learnRows);

  // Lookup de nombres de hábitos para la pestaña Areas
  const habitLabelMap = {};
  (state.priorityHabits || []).forEach(function(h) {
    if (h && h.id && h.text) habitLabelMap[h.id] = h.text;
  });
  (state.hourlyHabits || []).forEach(function(h) {
    if (h && h.id && h.text) habitLabelMap[h.id] = (h.timeHHMM ? h.timeHHMM + ' ' : '') + h.text;
  });
  const colsForAreas = state.habitColumns || {};
  const areaColLabels = { cuerpo: 'Cuerpo', orden: 'Orden', efectividad: 'Efectividad', snca: 'SNCA', hobbies: 'Hobbies' };
  Object.keys(areaColLabels).forEach(function(k) {
    (colsForAreas[k] || []).forEach(function(item) {
      if (item && item.id && item.text) {
        habitLabelMap[item.id] = areaColLabels[k] + ': ' + item.text;
      }
    });
  });

  // 8b. Areas
  const areaStatusLabels = {
    por_empezar: 'Por empezar',
    trabajando: 'Trabajando',
    expandiendo: 'Expandiendo',
    integrado: 'Integrado',
  };
  const areaRows = [['Área', 'Etapa área', 'Elemento', 'Etapa elemento', 'Nota', 'Hábitos ligados']];
  (state.growthAreas || []).forEach(function(col) {
    if (!col || !String(col.title || '').trim()) return;
    const habitNames = Array.isArray(col.linkedHabitIds)
      ? col.linkedHabitIds.map(function(id) { return habitLabelMap[id] || id; }).join(', ')
      : '';
    const colStatus = areaStatusLabels[col.status] || 'Por empezar';
    const items = Array.isArray(col.items) ? col.items : [];
    if (items.length === 0) {
      areaRows.push([safeCell_(col.title), safeCell_(colStatus), '', '', '', safeCell_(habitNames)]);
    } else {
      items.forEach(function(it) {
        if (!it || !String(it.text || '').trim()) return;
        areaRows.push([
          safeCell_(col.title),
          safeCell_(colStatus),
          safeCell_(it.text),
          safeCell_(areaStatusLabels[it.status] || 'Por empezar'),
          safeCell_(it.note || ''),
          safeCell_(habitNames),
        ]);
      });
    }
  });
  writeTable_(ss, 'Areas', areaRows);

  // 8c. Planeador_Matriz y Tareas_Areas
  const matrix = state.periodPlanner && state.periodPlanner.matrix ? state.periodPlanner.matrix : null;
  const matrixGroups = matrix && Array.isArray(matrix.groups) ? matrix.groups : [];
  const matrixExportRows = [['Área', 'Fila', 'Fecha', 'Tarea', 'Modo']];
  const areaBacklogExportRows = [];
  matrixGroups.forEach(function(group) {
    if (!group) return;
    const gLabel = String(group.label || group.id || '');
    (group.rows || []).forEach(function(row, rowIdx) {
      if (!row || !row.cells) return;
      Object.keys(row.cells).sort().forEach(function(dateKey) {
        const text = String(row.cells[dateKey] || '').trim();
        const mode = row.cellModes && row.cellModes[dateKey] ? String(row.cellModes[dateKey]) : '';
        if (!text && !mode) return;
        matrixExportRows.push([
          safeCell_(gLabel),
          rowIdx + 1,
          safeCell_(dateKey),
          safeCell_(text),
          safeCell_(mode),
        ]);
      });
    });
    (group.backlog || []).forEach(function(item) {
      if (!item || !String(item.text || '').trim()) return;
      areaBacklogExportRows.push({
        groupId: String(group.id || ''),
        groupLabel: gLabel,
        id: String(item.id || ''),
        text: String(item.text || ''),
        mode: String(item.mode || ''),
        note: String(item.note || ''),
        done: Boolean(item.done),
      });
    });
  });
  writeTable_(ss, 'Planeador_Matriz', matrixExportRows);
  writeAreaTasksSheet_(ss, areaBacklogExportRows);

  // 8d. Domingo
  const sundayRows = [['ID', 'Hecho', 'Texto']];
  (state.sundayChecklist || []).forEach(function(item) {
    if (!item || !String(item.text || '').trim()) return;
    sundayRows.push([
      safeCell_(item.id || ''),
      item.done ? 'Sí' : 'No',
      safeCell_(item.text || ''),
    ]);
  });
  writeTable_(ss, 'Domingo', sundayRows);

  // 9. Guion
  const scriptSheetRows = [['Speaker', 'Portugués', 'Español', 'Traducción (ES -> PT)']];
  (state.scriptRows || []).forEach(function(r) {
    if (!r) return;
    if (!String(r.portuguese || '').trim() && !String(r.spanish || '').trim() && !String(r.translation || '').trim()) return;
    scriptSheetRows.push([
      safeCell_(r.speaker || 'Speaker 1:'),
      safeCell_(r.portuguese || ''),
      safeCell_(r.spanish || ''),
      safeCell_(r.translation || ''),
    ]);
  });
  writeTable_(ss, 'Guion', scriptSheetRows);

  // 10. Recurrentes
  const recRows = [['Tarea', 'Hora', 'Modo', 'Días', 'Desde', 'Caduca', 'Activa']];
  const dayNames = { 1: 'Lun', 2: 'Mar', 3: 'Mié', 4: 'Jue', 5: 'Vie', 6: 'Sáb', 0: 'Dom' };
  (state.recurringTasks || []).forEach(function(t) {
    if (!t || !String(t.text || '').trim()) return;
    const days = Array.isArray(t.daysOfWeek)
      ? t.daysOfWeek.map(function(d) { return dayNames[d] || ''; }).filter(Boolean).join(', ')
      : '';
    recRows.push([
      safeCell_(t.text || ''),
      safeCell_(t.timeSlot === 'para_hoy' ? 'Para hoy' : (t.timeSlot || '')),
      safeCell_(t.mode || ''),
      safeCell_(days),
      safeCell_(t.startDate || ''),
      safeCell_(t.endDate || ''),
      t.active === false ? 'No' : 'Sí',
    ]);
  });
  writeTable_(ss, 'Recurrentes', recRows);

  // 11. Lista_Considerar (una columna por etiqueta: Focus, Fácil, RE, Personas, Hábitos, Urgente)
  const considerOrder = ${JSON.stringify(PLANNER_MODE_ORDER)};
  const considerHeaders = ${JSON.stringify(
    PLANNER_MODE_ORDER.map((m) => PLANNER_MODE_META[m].shortLabel)
  )};
  const considerBuckets = {};
  considerOrder.forEach(function(key) { considerBuckets[key] = []; });
  (state.focusTasks || []).forEach(function(item) {
    if (!item || !String(item.text || '').trim()) return;
    const mode = considerBuckets[item.mode] ? item.mode : 'focus';
    considerBuckets[mode].push(safeCell_(String(item.text).trim()));
  });
  let maxConsiderRows = 0;
  considerOrder.forEach(function(key) {
    if (considerBuckets[key].length > maxConsiderRows) {
      maxConsiderRows = considerBuckets[key].length;
    }
  });
  const considerRows = [considerHeaders];
  for (let r = 0; r < maxConsiderRows; r++) {
    considerRows.push(considerOrder.map(function(key) {
      return considerBuckets[key][r] || '';
    }));
  }
  writeTable_(ss, 'Lista_Considerar', considerRows);

  // 12. Tips (editable en Sheets: conserva Título/Texto/Color y actualiza solo Hecho hoy/Fecha)
  syncTipsChecksToSheet_(ss, state.planningTipsChecks, state.activeDate);

  // 13. Cierre_Dia (editable en Sheets: conserva Tarea/Nota y actualiza solo Hecho hoy/Fecha)
  syncDayClosingChecksToSheet_(ss, state.dayClosingChecks, state.activeDate);

  // 14. Emergencia (editable en Sheets: pasos de regulación rápida)
  if (state.regulationChecklist && Array.isArray(state.regulationChecklist.items)) {
    writeEmergencySheet_(ss, state.regulationChecklist.items);
  } else {
    ensureEmergencySheetSeeded_(ss);
  }

  // 15. Habitos_Prioritarios (respaldo y orden editable en Sheets)
  if (Array.isArray(state.priorityHabits)) {
    writePriorityHabitsSheet_(ss, state.priorityHabits);
  } else {
    ensurePriorityHabitsSheetSeeded_(ss);
  }

  // 16. Presencia (sesiones del contador de presencia)
  const pres = state.presenceState || {};
  const presSessions = Array.isArray(pres.sessions) ? pres.sessions : [];
  const presRows = [['Fecha', 'Tipo', 'Segundos', 'Duración', 'Checklist', 'Nota']];
  presSessions.forEach(function(s) {
    const secs = Math.max(0, Math.round(Number(s.durationSeconds) || 0));
    const mm = Math.floor(secs / 60);
    const ssRem = secs % 60;
    const formatted = (mm < 10 ? '0' : '') + mm + ':' + (ssRem < 10 ? '0' : '') + ssRem;
    const tipoLabel = s.type === 'practica' ? 'Práctica' : 'Mini renovación';
    presRows.push([
      safeCell_(s.dateKey || ''),
      safeCell_(tipoLabel),
      secs,
      formatted,
      safeCell_((s.checkedCount || 0) + '/' + (s.checklistTotal || 0)),
      safeCell_(s.note || ''),
    ]);
  });
  writeTable_(ss, 'Presencia', presRows);

  // 17. Amistades (administrador de personas, mensajes pendientes y recordatorios)
  const fr = state.friendshipsState || {};
  const frPeople = Array.isArray(fr.people) ? fr.people : [];
  const frRows = [['Nombre', 'Círculo', 'Importante', 'Contacto', 'Mensaje pendiente', 'Recordatorio', 'Nota recordatorio', 'Último contacto', 'Notas']];
  frPeople.forEach(function(p) {
    frRows.push([
      safeCell_(p.name || ''),
      safeCell_(p.circle || 'amigo'),
      p.important ? 'Sí' : 'No',
      safeCell_(p.contact || ''),
      safeCell_(p.pendingMessage || ''),
      safeCell_(p.reminderDate || ''),
      safeCell_(p.reminderNote || ''),
      safeCell_(p.lastContactDate || ''),
      safeCell_(p.notes || ''),
    ]);
  });
  writeTable_(ss, 'Amistades', frRows);

  // 18. Peladitas
  const pel = state.peladitasState || {};
  const pelItems = Array.isArray(pel.items) ? pel.items : [];
  const pelRows = [['Fecha', 'Categoría', 'Favorita', 'Hecha', 'Texto']];
  pelItems.forEach(function(it) {
    pelRows.push([
      safeCell_(it.dateKey || ''),
      safeCell_(it.category || 'momento'),
      it.favorite ? 'Sí' : 'No',
      it.done ? 'Sí' : 'No',
      safeCell_(it.text || ''),
    ]);
  });
  writeTable_(ss, 'Peladitas', pelRows);

  // 19. Cuaderno de Exposición (4 pestañas dedicadas Expo_*)
  if (state.exhibitionNotebook && typeof state.exhibitionNotebook === 'object') {
    writeExhibitionProject_(ss, state.exhibitionNotebook);
  }

  // 20. Backlog_Planeador (Mi lista lateral con títulos y colores)
  const pbItems = Array.isArray(state.plannerBacklog) ? state.plannerBacklog : [];
  const pbRows = [['Tipo', 'Color', 'Hecho', 'Modo', 'Texto']];
  pbItems.forEach(function(it) {
    if (!it || typeof it !== 'object') return;
    pbRows.push([
      it.kind === 'heading' ? 'Título' : 'Tarea',
      safeCell_(it.color || 'sage'),
      it.kind === 'task' ? (it.done ? 'Sí' : 'No') : '',
      safeCell_(it.mode || ''),
      safeCell_(it.text || ''),
    ]);
  });
  writeTable_(ss, 'Backlog_Planeador', pbRows);
}

function ensureTipsSheetSeeded_(ss) {
  let sheet = ss.getSheetByName('Tips');
  if (!sheet) sheet = ss.insertSheet('Tips');
  if (sheet.getLastRow() >= 2) {
    const h4 = String(sheet.getRange(1, 4).getValue() || '').trim();
    const h5 = String(sheet.getRange(1, 5).getValue() || '').trim();
    if (!h4 || !h5) {
      sheet.getRange(1, 4, 1, 2).setValues([['Hecho hoy', 'Fecha']]);
    }
    return sheet;
  }
  const seed = [
    ['Título', 'Texto', 'Color', 'Hecho hoy', 'Fecha'],
    ${DEFAULT_PLANNING_TIPS.map(
      (t) =>
        `[${JSON.stringify(t.title)}, ${JSON.stringify(t.body)}, ${JSON.stringify(t.color)}, 'No', '']`
    ).join(',\n    ')},
  ];
  sheet.clearContents();
  sheet.getRange(1, 1, seed.length, 5).setValues(seed);
  return sheet;
}

function readTipsSheet_(ss) {
  const sheet = ensureTipsSheetSeeded_(ss);
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return [];
  const values = sheet.getRange(2, 1, lastRow - 1, 3).getValues();
  const out = [];
  for (let i = 0; i < values.length; i++) {
    const title = String(values[i][0] || '').trim();
    const body = String(values[i][1] || '').trim();
    const color = String(values[i][2] || '').trim();
    if (!title && !body) continue;
    out.push({ id: 'tip-' + (out.length + 1), title: title, body: body, color: color });
  }
  return out;
}

function syncTipsChecksToSheet_(ss, checks, fallbackDate) {
  const sheet = ensureTipsSheetSeeded_(ss);
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return;
  const values = sheet.getRange(2, 1, lastRow - 1, 2).getValues();
  const dateKey = (checks && checks.dateKey) ? String(checks.dateKey) : String(fallbackDate || '');
  const checkedSet = {};
  if (checks && Array.isArray(checks.checkedIds)) {
    checks.checkedIds.forEach(function(id) {
      if (id) checkedSet[String(id)] = true;
    });
  }
  const out = [];
  let tipIndex = 0;
  for (let i = 0; i < values.length; i++) {
    const title = String(values[i][0] || '').trim();
    const body = String(values[i][1] || '').trim();
    if (!title && !body) {
      out.push(['', '']);
      continue;
    }
    tipIndex += 1;
    const tipId = 'tip-' + tipIndex;
    out.push([checkedSet[tipId] ? 'Sí' : 'No', dateKey]);
  }
  sheet.getRange(1, 4, 1, 2).setValues([['Hecho hoy', 'Fecha']]);
  sheet.getRange(2, 4, out.length, 2).setValues(out);
}

function writeTipsSheet_(ss, rawTips, checks) {
  let sheet = ss.getSheetByName('Tips');
  if (!sheet) sheet = ss.insertSheet('Tips');
  const rows = [['Título', 'Texto', 'Color', 'Hecho hoy', 'Fecha']];
  const saved = [];
  const dateKey = (checks && checks.dateKey) ? String(checks.dateKey) : '';
  const checkedSet = {};
  if (checks && Array.isArray(checks.checkedIds)) {
    checks.checkedIds.forEach(function(id) {
      if (id) checkedSet[String(id)] = true;
    });
  }
  if (Array.isArray(rawTips)) {
    for (let i = 0; i < rawTips.length; i++) {
      const item = rawTips[i];
      if (!item || typeof item !== 'object') continue;
      const title = String(item.title || '').trim();
      const body = String(item.body || '').trim();
      const color = String(item.color || '#6B8E78').trim();
      if (!title && !body) continue;
      const nextId = 'tip-' + (saved.length + 1);
      const isDone = Boolean(checkedSet[nextId] || (item.id && checkedSet[String(item.id)]));
      rows.push([safeCell_(title), safeCell_(body), safeCell_(color), isDone ? 'Sí' : 'No', safeCell_(dateKey)]);
      saved.push({ id: nextId, title: title, body: body, color: color });
    }
  }
  sheet.clearContents();
  sheet.getRange(1, 1, rows.length, 5).setValues(rows);
  return saved;
}

function ensureDayClosingSheetSeeded_(ss) {
  let sheet = ss.getSheetByName('Cierre_Dia');
  if (!sheet) sheet = ss.insertSheet('Cierre_Dia');
  if (sheet.getLastRow() >= 2) {
    const h3 = String(sheet.getRange(1, 3).getValue() || '').trim();
    const h4 = String(sheet.getRange(1, 4).getValue() || '').trim();
    if (!h3 || !h4) {
      sheet.getRange(1, 3, 1, 2).setValues([['Hecho hoy', 'Fecha']]);
    }
    return sheet;
  }
  const seed = [
    ['Tarea', 'Nota', 'Hecho hoy', 'Fecha'],
    ${DEFAULT_DAY_CLOSING_ITEMS.map(
      (item) =>
        `[${JSON.stringify(item.text)}, ${JSON.stringify(item.note)}, 'No', '']`
    ).join(',\n    ')},
  ];
  sheet.clearContents();
  sheet.getRange(1, 1, seed.length, 4).setValues(seed);
  return sheet;
}

function readDayClosingSheet_(ss) {
  const sheet = ensureDayClosingSheetSeeded_(ss);
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return [];
  const values = sheet.getRange(2, 1, lastRow - 1, 2).getValues();
  const out = [];
  for (let i = 0; i < values.length; i++) {
    const text = String(values[i][0] || '').trim();
    const note = String(values[i][1] || '').trim();
    if (!text && !note) continue;
    out.push({ id: 'close-' + (out.length + 1), text: text || note, note: text ? note : '' });
  }
  return out;
}

function syncDayClosingChecksToSheet_(ss, checks, fallbackDate) {
  const sheet = ensureDayClosingSheetSeeded_(ss);
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return;
  const values = sheet.getRange(2, 1, lastRow - 1, 2).getValues();
  const dateKey = (checks && checks.dateKey) ? String(checks.dateKey) : String(fallbackDate || '');
  const checkedSet = {};
  if (checks && Array.isArray(checks.checkedIds)) {
    checks.checkedIds.forEach(function(id) {
      if (id) checkedSet[String(id)] = true;
    });
  }
  const out = [];
  let idx = 0;
  for (let i = 0; i < values.length; i++) {
    const text = String(values[i][0] || '').trim();
    const note = String(values[i][1] || '').trim();
    if (!text && !note) {
      out.push(['', '']);
      continue;
    }
    idx += 1;
    const itemId = 'close-' + idx;
    out.push([checkedSet[itemId] ? 'Sí' : 'No', dateKey]);
  }
  sheet.getRange(1, 3, 1, 2).setValues([['Hecho hoy', 'Fecha']]);
  sheet.getRange(2, 3, out.length, 2).setValues(out);
}

function writeDayClosingSheet_(ss, rawItems, checks) {
  let sheet = ss.getSheetByName('Cierre_Dia');
  if (!sheet) sheet = ss.insertSheet('Cierre_Dia');
  const rows = [['Tarea', 'Nota', 'Hecho hoy', 'Fecha']];
  const saved = [];
  const dateKey = (checks && checks.dateKey) ? String(checks.dateKey) : '';
  const checkedSet = {};
  if (checks && Array.isArray(checks.checkedIds)) {
    checks.checkedIds.forEach(function(id) {
      if (id) checkedSet[String(id)] = true;
    });
  }
  if (Array.isArray(rawItems)) {
    for (let i = 0; i < rawItems.length; i++) {
      const item = rawItems[i];
      if (!item || typeof item !== 'object') continue;
      const text = String(item.text || '').trim();
      const note = String(item.note || '').trim();
      if (!text && !note) continue;
      const nextId = 'close-' + (saved.length + 1);
      const isDone = Boolean(checkedSet[nextId] || (item.id && checkedSet[String(item.id)]));
      rows.push([safeCell_(text || note), safeCell_(text ? note : ''), isDone ? 'Sí' : 'No', safeCell_(dateKey)]);
      saved.push({ id: nextId, text: text || note, note: text ? note : '' });
    }
  }
  sheet.clearContents();
  sheet.getRange(1, 1, rows.length, 4).setValues(rows);
  return saved;
}

function ensureEmergencySheetSeeded_(ss) {
  let sheet = ss.getSheetByName('Emergencia');
  if (!sheet) sheet = ss.insertSheet('Emergencia');
  if (sheet.getLastRow() >= 2) {
    return sheet;
  }
  const seed = [
    ['Paso', 'Hecho'],
    ${DEFAULT_REGULATION_TEXTS.map(
      (text) => `[${JSON.stringify(text)}, 'No']`
    ).join(',\n    ')},
  ];
  sheet.clearContents();
  sheet.getRange(1, 1, seed.length, 2).setValues(seed);
  return sheet;
}

function readEmergencySheet_(ss) {
  const sheet = ensureEmergencySheetSeeded_(ss);
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return [];
  const values = sheet.getRange(2, 1, lastRow - 1, 2).getValues();
  const out = [];
  for (let i = 0; i < values.length; i++) {
    const text = String(values[i][0] || '').trim();
    if (!text) continue;
    const doneRaw = String(values[i][1] || '').trim().toLowerCase();
    const checked = doneRaw === 'sí' || doneRaw === 'si' || doneRaw === 'true' || doneRaw === '1' || doneRaw === 'x' || values[i][1] === true;
    out.push({ id: 'reg-' + (out.length + 1), text: text, checked: checked });
  }
  return out;
}

function writeEmergencySheet_(ss, rawItems) {
  let sheet = ss.getSheetByName('Emergencia');
  if (!sheet) sheet = ss.insertSheet('Emergencia');
  const rows = [['Paso', 'Hecho']];
  const saved = [];
  if (Array.isArray(rawItems)) {
    for (let i = 0; i < rawItems.length; i++) {
      const item = rawItems[i];
      if (!item || typeof item !== 'object') continue;
      const text = String(item.text || '').trim();
      if (!text) continue;
      const checked = Boolean(item.checked);
      const nextId = 'reg-' + (saved.length + 1);
      rows.push([safeCell_(text), checked ? 'Sí' : 'No']);
      saved.push({ id: nextId, text: text, checked: checked });
    }
  }
  sheet.clearContents();
  sheet.getRange(1, 1, rows.length, 2).setValues(rows);
  return saved;
}

function ensurePriorityHabitsSheetSeeded_(ss) {
  let sheet = ss.getSheetByName('Habitos_Prioritarios');
  if (!sheet) sheet = ss.insertSheet('Habitos_Prioritarios');
  if (sheet.getLastRow() >= 2) {
    return sheet;
  }
  const seed = [
    ['Orden', 'ID', 'Hábito', 'Hecho'],
    ${DEFAULT_PRIORITY_HABITS.map(
      (h, idx) => `[${idx + 1}, ${JSON.stringify(h.id)}, ${JSON.stringify(h.text)}, 'No']`
    ).join(',\n    ')},
  ];
  sheet.clearContents();
  sheet.getRange(1, 1, seed.length, 4).setValues(seed);
  return sheet;
}

function readPriorityHabitsSheet_(ss) {
  const sheet = ensurePriorityHabitsSheetSeeded_(ss);
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return [];
  const values = sheet.getRange(2, 1, lastRow - 1, 4).getValues();
  const out = [];
  for (let i = 0; i < values.length; i++) {
    const idRaw = String(values[i][1] || '').trim();
    const text = String(values[i][2] || '').trim();
    if (!text) continue;
    const doneRaw = String(values[i][3] || '').trim().toLowerCase();
    const done = doneRaw === 'sí' || doneRaw === 'si' || doneRaw === 'true' || doneRaw === '1' || doneRaw === 'x' || values[i][3] === true;
    out.push({
      id: idRaw || ('ph-sheet-' + (out.length + 1)),
      text: text,
      done: done,
    });
  }
  return out;
}

function writePriorityHabitsSheet_(ss, rawItems) {
  let sheet = ss.getSheetByName('Habitos_Prioritarios');
  if (!sheet) sheet = ss.insertSheet('Habitos_Prioritarios');
  const rows = [['Orden', 'ID', 'Hábito', 'Hecho']];
  const saved = [];
  if (Array.isArray(rawItems)) {
    for (let i = 0; i < rawItems.length; i++) {
      const item = rawItems[i];
      if (!item || typeof item !== 'object') continue;
      const text = String(item.text || '').trim();
      if (!text) continue;
      const id = String(item.id || '').trim() || ('ph-sheet-' + (saved.length + 1));
      const done = Boolean(item.done);
      rows.push([saved.length + 1, safeCell_(id), safeCell_(text), done ? 'Sí' : 'No']);
      saved.push({ id: id, text: text, done: done });
    }
  }
  sheet.clearContents();
  sheet.getRange(1, 1, rows.length, 4).setValues(rows);
  return saved;
}

function ensureAreaTasksSheet_(ss) {
  let sheet = ss.getSheetByName('Tareas_Areas');
  if (!sheet) sheet = ss.insertSheet('Tareas_Areas');
  if (sheet.getLastRow() >= 1) return sheet;
  sheet.getRange(1, 1, 1, 7).setValues([
    ['ID_Grupo', 'Area', 'ID_Tarea', 'Actividad', 'Modo', 'Nota', 'Hecho'],
  ]);
  return sheet;
}

function readAreaTasksSheet_(ss) {
  const sheet = ensureAreaTasksSheet_(ss);
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return [];
  const values = sheet.getRange(2, 1, lastRow - 1, 7).getValues();
  const out = [];
  for (let i = 0; i < values.length; i++) {
    const groupId = String(values[i][0] || '').trim();
    const groupLabel = String(values[i][1] || '').trim();
    const id = String(values[i][2] || '').trim();
    const text = String(values[i][3] || '').trim();
    const mode = String(values[i][4] || '').trim();
    const note = String(values[i][5] || '').trim();
    const doneRaw = String(values[i][6] || '').trim().toLowerCase();
    if (!text) continue;
    const done = doneRaw === 'sí' || doneRaw === 'si' || doneRaw === 'true' || doneRaw === '1' || doneRaw === 'x' || values[i][6] === true;
    out.push({
      groupId: groupId,
      groupLabel: groupLabel,
      id: id || ('area-bl-' + (out.length + 1)),
      text: text,
      mode: mode,
      note: note,
      done: done,
    });
  }
  return out;
}

function writeAreaTasksSheet_(ss, rawRows) {
  let sheet = ss.getSheetByName('Tareas_Areas');
  if (!sheet) sheet = ss.insertSheet('Tareas_Areas');
  const rows = [['ID_Grupo', 'Area', 'ID_Tarea', 'Actividad', 'Modo', 'Nota', 'Hecho']];
  const saved = [];
  if (Array.isArray(rawRows)) {
    for (let i = 0; i < rawRows.length; i++) {
      const r = rawRows[i];
      if (!r || typeof r !== 'object') continue;
      const text = String(r.text || '').trim();
      if (!text) continue;
      const groupId = String(r.groupId || '').trim();
      const groupLabel = String(r.groupLabel || '').trim();
      const id = String(r.id || ('area-bl-' + (saved.length + 1))).trim();
      const mode = String(r.mode || '').trim();
      const note = String(r.note || '').trim();
      const done = Boolean(r.done);
      rows.push([
        safeCell_(groupId),
        safeCell_(groupLabel),
        safeCell_(id),
        safeCell_(text),
        safeCell_(mode),
        safeCell_(note),
        done ? 'Sí' : 'No',
      ]);
      saved.push({
        groupId: groupId,
        groupLabel: groupLabel,
        id: id,
        text: text,
        mode: mode,
        note: note,
        done: done,
      });
    }
  }
  sheet.clearContents();
  sheet.getRange(1, 1, rows.length, 7).setValues(rows);
  return saved;
}

function readExhibitionSheets_(ss) {
  function readTab_(name) {
    const sh = ss.getSheetByName(name);
    if (!sh) return [];
    const lastRow = sh.getLastRow();
    const lastCol = sh.getLastColumn();
    if (lastRow < 1 || lastCol < 1) return [];
    return sh.getRange(1, 1, lastRow, lastCol).getValues();
  }
  return {
    tasks: readTab_(${JSON.stringify(SHEET_TABS.TASKS)}),
    habits: readTab_(${JSON.stringify(SHEET_TABS.HABITS)}),
    readings: readTab_(${JSON.stringify(SHEET_TABS.READINGS)}),
    program: readTab_(${JSON.stringify(SHEET_TABS.PROGRAM)}),
  };
}

function writeExhibitionTable_(ss, name, rows) {
  let sheet = ss.getSheetByName(name);
  if (!sheet) sheet = ss.insertSheet(name);
  sheet.clearContents();
  if (!Array.isArray(rows) || rows.length === 0) return;
  const maxCols = rows.reduce(function(acc, r) {
    return Math.max(acc, Array.isArray(r) ? r.length : 0);
  }, 1);
  const normalized = rows.map(function(r) {
    const arr = Array.isArray(r) ? r.slice() : [];
    const out = [];
    for (let i = 0; i < maxCols; i++) {
      out.push(safeCell_(i < arr.length && arr[i] !== null && arr[i] !== undefined ? String(arr[i]) : ''));
    }
    return out;
  });
  sheet.getRange(1, 1, normalized.length, maxCols).setValues(normalized);
}

function writeExhibitionSheets_(ss, tabs) {
  if (!tabs || typeof tabs !== 'object') return;
  if (Array.isArray(tabs.tasks)) writeExhibitionTable_(ss, ${JSON.stringify(SHEET_TABS.TASKS)}, tabs.tasks);
  if (Array.isArray(tabs.habits)) writeExhibitionTable_(ss, ${JSON.stringify(SHEET_TABS.HABITS)}, tabs.habits);
  if (Array.isArray(tabs.readings)) writeExhibitionTable_(ss, ${JSON.stringify(SHEET_TABS.READINGS)}, tabs.readings);
  if (Array.isArray(tabs.program)) writeExhibitionTable_(ss, ${JSON.stringify(SHEET_TABS.PROGRAM)}, tabs.program);
}

function writeExhibitionProject_(ss, project) {
  if (!project || typeof project !== 'object') return;
  const meta = project.meta || {};
  const tasks = Array.isArray(project.tasks) ? project.tasks : [];
  const habits = Array.isArray(project.habits) ? project.habits : [];
  const readings = Array.isArray(project.readings) ? project.readings : [];

  const taskRows = [${JSON.stringify(TASK_HEADERS)}];
  tasks.forEach(function(t) {
    if (!t || !t.title) return;
    taskRows.push([
      t.id || '', t.title || '', t.description || '', t.track || '', t.level || 'tarea',
      t.parentId || '', t.startDate || '', t.endDate || '', String(t.effortHours || 0),
      String(t.simplicity || 2), t.status || 'pendiente',
      Array.isArray(t.dependsOn) ? t.dependsOn.join(',') : '',
      t.educationalLink || '', t.locationOrVenue || '', t.notes || '', t.updatedAt || '',
    ]);
  });

  const habitRows = [${JSON.stringify(HABIT_HEADERS)}];
  habits.forEach(function(h) {
    if (!h || !h.title) return;
    habitRows.push([
      h.id || '', h.title || '', h.area || 'Estudio', h.frequency || 'diario',
      String(h.targetPerWeek || 5),
      Array.isArray(h.completedDates) ? h.completedDates.join(',') : '',
      h.notes || '', h.updatedAt || '',
    ]);
  });

  const readingRows = [${JSON.stringify(READING_HEADERS)}];
  readings.forEach(function(r) {
    if (!r || !r.title) return;
    readingRows.push([
      r.id || '', r.title || '', r.author || '', r.category || 'Teoría del arte',
      r.status || 'por_leer', String(r.pagesTotal || 0), String(r.pagesRead || 0),
      r.linkedTaskId || '', r.keyQuote || '', r.quickNote || '', r.url || '', r.updatedAt || '',
    ]);
  });

  const programRows = [
    ${JSON.stringify(PROGRAM_HEADERS)},
    ['title', String(meta.title || '')],
    ['subtitle', String(meta.subtitle || '')],
    ['educationalInstitution', String(meta.educationalInstitution || '')],
    ['curatorOrTutor', String(meta.curatorOrTutor || '')],
    ['academicCycleStart', String(meta.academicCycleStart || '')],
    ['academicCycleEnd', String(meta.academicCycleEnd || '')],
    ['exhibitionDate', String(meta.exhibitionDate || '')],
    ['studentSyndromeActive', String(Boolean(meta.studentSyndromeActive))],
    ['studentSyndromeFactor', String(meta.studentSyndromeFactor || 0.5)],
    ['studentSyndromeAnchorDate', String(meta.studentSyndromeAnchorDate || '')],
  ];

  writeExhibitionTable_(ss, ${JSON.stringify(SHEET_TABS.TASKS)}, taskRows);
  writeExhibitionTable_(ss, ${JSON.stringify(SHEET_TABS.HABITS)}, habitRows);
  writeExhibitionTable_(ss, ${JSON.stringify(SHEET_TABS.READINGS)}, readingRows);
  writeExhibitionTable_(ss, ${JSON.stringify(SHEET_TABS.PROGRAM)}, programRows);
}
`;
}

async function postToAppsScript(
  endpointUrl: string,
  payload: Record<string, unknown>
): Promise<Record<string, unknown>> {
  let response: Response;
  try {
    response = await fetch(endpointUrl.trim(), {
      method: 'POST',
      redirect: 'follow',
      // text/plain avoids CORS OPTIONS preflight which Google Apps Script rejects
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload),
    });
  } catch (err) {
    if (err instanceof TypeError) {
      throw new Error(
        'No se pudo conectar con /exec. Revisa que en Apps Script esté «Quién tiene acceso: Cualquier persona», que el enlace termine en /exec y tu conexión.'
      );
    }
    throw err;
  }

  if (!response.ok) {
    throw new Error(`Google Sheets respondió con error (${response.status}).`);
  }

  const text = await response.text();
  try {
    return JSON.parse(text) as Record<string, unknown>;
  } catch {
    throw new Error(
      'La respuesta no es JSON válido. Revisa que el enlace termine en /exec y permita acceso.'
    );
  }
}

export async function pingSheetsEndpoint(config: SheetsSyncConfig): Promise<{
  ok: boolean;
  message: string;
  serverTimeISO?: string;
  spreadsheetUrl?: string;
}> {
  if (!isValidAppsScriptUrl(config.endpointUrl)) {
    return {
      ok: false,
      message: 'Usa un enlace válido de Google Apps Script (https://script.google.com/macros/s/.../exec).',
    };
  }
  if (config.token.trim().length < 8) {
    return {
      ok: false,
      message: 'Escribe o genera un token de al menos 8 caracteres.',
    };
  }

  try {
    const payload = buildSheetsSyncPayload('ping', config.token);
    const data = await postToAppsScript(config.endpointUrl, payload);
    if (!data.ok) {
      return {
        ok: false,
        message:
          typeof data.error === 'string'
            ? data.error
            : 'No se pudo validar la conexión.',
      };
    }
    const spreadsheetUrl =
      typeof data.spreadsheetUrl === 'string' && isValidGoogleSheetUrl(data.spreadsheetUrl)
        ? data.spreadsheetUrl.trim()
        : undefined;
    return {
      ok: true,
      message:
        typeof data.message === 'string'
          ? data.message
          : 'Conexión exitosa con Google Sheets.',
      serverTimeISO:
        typeof data.serverTimeISO === 'string' ? data.serverTimeISO : undefined,
      spreadsheetUrl,
    };
  } catch (err) {
    return {
      ok: false,
      message:
        err instanceof Error
          ? err.message
          : 'No se pudo conectar con Google Sheets.',
    };
  }
}

export async function checkSheetsVersion(config: SheetsSyncConfig): Promise<{
  ok: boolean;
  empty?: boolean;
  updatedAtISO?: string;
  unsupported?: boolean;
  spreadsheetUrl?: string;
  message?: string;
}> {
  if (!isSheetsSyncConfigured(config)) {
    return { ok: false, message: 'Configura enlace y token antes de sincronizar.' };
  }
  try {
    const payload = buildSheetsSyncPayload('version', config.token);
    const data = await postToAppsScript(config.endpointUrl, payload);
    if (!data.ok) {
      const serverErr = typeof data.error === 'string' ? data.error.trim() : '';
      if (
        /no reconocida|no soportada|desconocida|unknown action|invalid action/i.test(
          serverErr
        )
      ) {
        return { ok: false, unsupported: true, message: serverErr };
      }
      return {
        ok: false,
        message: serverErr || 'No se pudo comprobar la versión remota.',
      };
    }
    const spreadsheetUrl =
      typeof data.spreadsheetUrl === 'string' && isValidGoogleSheetUrl(data.spreadsheetUrl)
        ? data.spreadsheetUrl.trim()
        : undefined;
    return {
      ok: true,
      empty: Boolean(data.empty),
      updatedAtISO:
        typeof data.updatedAtISO === 'string' && data.updatedAtISO.trim()
          ? data.updatedAtISO.trim()
          : undefined,
      spreadsheetUrl,
    };
  } catch (err) {
    return {
      ok: false,
      message:
        err instanceof Error
          ? err.message
          : 'No se pudo comprobar la versión en Google Sheets.',
    };
  }
}

export async function pushSnapshotToSheets(
  config: SheetsSyncConfig,
  snapshot: AnclaSyncSnapshot
): Promise<{
  ok: boolean;
  message: string;
  updatedAtISO?: string;
  spreadsheetUrl?: string;
}> {
  if (!isSheetsSyncConfigured(config)) {
    return { ok: false, message: 'Configura enlace y token antes de sincronizar.' };
  }

  try {
    const payload = buildSheetsSyncPayload('push', config.token, snapshot);
    const data = await postToAppsScript(config.endpointUrl, payload);
    if (!data.ok) {
      return {
        ok: false,
        message:
          typeof data.error === 'string'
            ? data.error
            : 'Error al guardar en Google Sheets.',
      };
    }
    const spreadsheetUrl =
      typeof data.spreadsheetUrl === 'string' && isValidGoogleSheetUrl(data.spreadsheetUrl)
        ? data.spreadsheetUrl.trim()
        : undefined;
    return {
      ok: true,
      message: 'Cambios guardados en Google Sheets.',
      updatedAtISO:
        typeof data.updatedAtISO === 'string'
          ? data.updatedAtISO
          : snapshot.updatedAtISO,
      spreadsheetUrl,
    };
  } catch (err) {
    return {
      ok: false,
      message:
        err instanceof Error
          ? err.message
          : 'No se pudo enviar cambios a Google Sheets.',
    };
  }
}

export async function pullSnapshotFromSheets(
  config: SheetsSyncConfig,
  todayKey: string
): Promise<{
  ok: boolean;
  empty?: boolean;
  message: string;
  snapshot?: AnclaSyncSnapshot;
  updatedAtISO?: string;
  spreadsheetUrl?: string;
}> {
  if (!isSheetsSyncConfigured(config)) {
    return { ok: false, message: 'Configura enlace y token antes de leer la hoja.' };
  }

  try {
    const payload = buildSheetsSyncPayload('pull', config.token);
    const data = await postToAppsScript(config.endpointUrl, payload);
    if (!data.ok) {
      return {
        ok: false,
        message:
          typeof data.error === 'string'
            ? data.error
            : 'No se pudo leer desde Google Sheets.',
      };
    }
    const spreadsheetUrl =
      typeof data.spreadsheetUrl === 'string' && isValidGoogleSheetUrl(data.spreadsheetUrl)
        ? data.spreadsheetUrl.trim()
        : undefined;
    if (data.empty || !data.state) {
      return {
        ok: false,
        empty: true,
        message: 'La hoja aún no tiene datos guardados de ANCLA.',
        spreadsheetUrl,
      };
    }
    const sanitized = sanitizeImportedSyncState(data.state, todayKey);
    if (!sanitized) {
      return {
        ok: false,
        message: 'El respaldo guardado en la hoja no tiene un formato válido.',
        spreadsheetUrl,
      };
    }
    return {
      ok: true,
      message: 'Datos cargados desde Google Sheets.',
      snapshot: sanitized,
      updatedAtISO:
        typeof data.updatedAtISO === 'string'
          ? data.updatedAtISO
          : sanitized.updatedAtISO,
      spreadsheetUrl,
    };
  } catch (err) {
    return {
      ok: false,
      message:
        err instanceof Error
          ? err.message
          : 'No se pudo leer desde Google Sheets.',
    };
  }
}

export async function translateTextViaAppsScript(
  config: SheetsSyncConfig,
  text: string,
  sourceLang = 'es',
  targetLang = 'pt'
): Promise<{ ok: true; translation: string } | { ok: false; error: string }> {
  const trimmed = text.trim();
  if (!trimmed) return { ok: true, translation: '' };
  if (!isSheetsSyncConfigured(config)) {
    return {
      ok: false,
      error: 'Configura Google Sheets para usar la traducción literal de respaldo.',
    };
  }
  try {
    const data = await postToAppsScript(config.endpointUrl, {
      action: 'translate',
      app: 'ANCLA',
      token: config.token.trim(),
      text: trimmed,
      sl: sourceLang,
      tl: targetLang,
    });
    if (!data.ok) {
      const serverErr = typeof data.error === 'string' ? data.error.trim() : '';
      if (/no reconocida|no soportada/i.test(serverErr)) {
        return {
          ok: false,
          error:
            'Actualiza el código de Google Apps Script desde Configuración → Google Sheets (Nueva implementación) para activar la traducción literal.',
        };
      }
      return {
        ok: false,
        error: serverErr || 'No se pudo traducir usando Google Sheets.',
      };
    }
    const translation =
      typeof data.translation === 'string' ? data.translation.trim() : '';
    if (!translation) {
      return {
        ok: false,
        error: 'Google Sheets devolvió una traducción vacía.',
      };
    }
    return { ok: true, translation };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : 'No se pudo conectar con Google Apps Script para traducir.',
    };
  }
}

export async function pullTipsFromSheets(config: SheetsSyncConfig): Promise<{
  ok: boolean;
  message: string;
  tips?: PlanningTip[];
  spreadsheetUrl?: string;
}> {
  if (!isSheetsSyncConfigured(config)) {
    return {
      ok: false,
      message: 'Configura Google Sheets primero para leer tus tips editables.',
    };
  }
  try {
    const data = await postToAppsScript(config.endpointUrl, {
      action: 'pullTips',
      app: 'ANCLA',
      token: config.token.trim(),
    });
    if (!data.ok) {
      const serverErr = typeof data.error === 'string' ? data.error.trim() : '';
      if (/no reconocida|no soportada/i.test(serverErr)) {
        return {
          ok: false,
          message:
            'Actualiza e implementa nuevamente tu Google Apps Script desde Configuración → Google Sheets para leer la pestaña Tips.',
        };
      }
      return {
        ok: false,
        message: serverErr || 'No se pudieron cargar los tips desde Google Sheets.',
      };
    }
    const spreadsheetUrl =
      typeof data.spreadsheetUrl === 'string' && isValidGoogleSheetUrl(data.spreadsheetUrl)
        ? data.spreadsheetUrl.trim()
        : undefined;
    const tips = sanitizePlanningTips(data.tips);
    return {
      ok: true,
      message: `Tips actualizados desde la pestaña «Tips» (${tips.length}).`,
      tips,
      spreadsheetUrl,
    };
  } catch (err) {
    return {
      ok: false,
      message:
        err instanceof Error
          ? err.message
          : 'No se pudo conectar con Google Sheets para actualizar los tips.',
    };
  }
}

export async function saveTipsToSheets(
  config: SheetsSyncConfig,
  tips: ReadonlyArray<PlanningTip>,
  checks?: PlanningTipsCheckState
): Promise<{
  ok: boolean;
  message: string;
  tips?: PlanningTip[];
  spreadsheetUrl?: string;
}> {
  if (!isSheetsSyncConfigured(config)) {
    return {
      ok: false,
      message: 'Guardado solo en este navegador (Google Sheets no está configurado).',
    };
  }
  try {
    const clean = sanitizePlanningTips(tips);
    const data = await postToAppsScript(config.endpointUrl, {
      action: 'saveTips',
      app: 'ANCLA',
      token: config.token.trim(),
      tips: clean,
      ...(checks ? { checks } : {}),
    });
    if (!data.ok) {
      const serverErr = typeof data.error === 'string' ? data.error.trim() : '';
      if (/no reconocida|no soportada/i.test(serverErr)) {
        return {
          ok: false,
          message:
            'Guardado localmente. Para sincronizar la pestaña Tips, actualiza e implementa nuevamente el script desde Configuración → Google Sheets.',
        };
      }
      return {
        ok: false,
        message: serverErr || 'No se pudieron guardar los tips en Google Sheets.',
      };
    }
    const spreadsheetUrl =
      typeof data.spreadsheetUrl === 'string' && isValidGoogleSheetUrl(data.spreadsheetUrl)
        ? data.spreadsheetUrl.trim()
        : undefined;
    const saved = Array.isArray(data.tips) ? sanitizePlanningTips(data.tips) : clean;
    return {
      ok: true,
      message: `Checklist guardado en la pestaña «Tips» (${saved.length}).`,
      tips: saved,
      spreadsheetUrl,
    };
  } catch (err) {
    return {
      ok: false,
      message:
        err instanceof Error
          ? err.message
          : 'No se pudo guardar en Google Sheets (quedó guardado en este navegador).',
    };
  }
}

export async function pullDayClosingFromSheets(config: SheetsSyncConfig): Promise<{
  ok: boolean;
  message: string;
  items?: DayClosingItem[];
  spreadsheetUrl?: string;
}> {
  if (!isSheetsSyncConfigured(config)) {
    return {
      ok: false,
      message: 'Configura Google Sheets primero para leer la pestaña «Cierre_Dia».',
    };
  }
  try {
    const data = await postToAppsScript(config.endpointUrl, {
      action: 'pullDayClosing',
      app: 'ANCLA',
      token: config.token.trim(),
    });
    if (!data.ok) {
      const serverErr = typeof data.error === 'string' ? data.error.trim() : '';
      if (/no reconocida|no soportada/i.test(serverErr)) {
        return {
          ok: false,
          message:
            'Actualiza e implementa nuevamente tu Google Apps Script desde Configuración → Google Sheets para leer la pestaña Cierre_Dia.',
        };
      }
      return {
        ok: false,
        message:
          serverErr || 'No se pudo cargar el cierre de día desde Google Sheets.',
      };
    }
    const spreadsheetUrl =
      typeof data.spreadsheetUrl === 'string' && isValidGoogleSheetUrl(data.spreadsheetUrl)
        ? data.spreadsheetUrl.trim()
        : undefined;
    const items = sanitizeDayClosingItems(data.items);
    return {
      ok: true,
      message: `Cierre de día actualizado desde «Cierre_Dia» (${items.length}).`,
      items,
      spreadsheetUrl,
    };
  } catch (err) {
    return {
      ok: false,
      message:
        err instanceof Error
          ? err.message
          : 'No se pudo conectar con Google Sheets para actualizar el cierre de día.',
    };
  }
}

export async function saveDayClosingToSheets(
  config: SheetsSyncConfig,
  items: ReadonlyArray<DayClosingItem>,
  checks?: DayClosingCheckState
): Promise<{
  ok: boolean;
  message: string;
  items?: DayClosingItem[];
  spreadsheetUrl?: string;
}> {
  if (!isSheetsSyncConfigured(config)) {
    return {
      ok: false,
      message: 'Guardado solo en este navegador (Google Sheets no está configurado).',
    };
  }
  try {
    const clean = sanitizeDayClosingItems(items);
    const data = await postToAppsScript(config.endpointUrl, {
      action: 'saveDayClosing',
      app: 'ANCLA',
      token: config.token.trim(),
      items: clean,
      ...(checks ? { checks } : {}),
    });
    if (!data.ok) {
      const serverErr = typeof data.error === 'string' ? data.error.trim() : '';
      if (/no reconocida|no soportada/i.test(serverErr)) {
        return {
          ok: false,
          message:
            'Guardado localmente. Para sincronizar la pestaña Cierre_Dia, actualiza e implementa nuevamente el script desde Configuración → Google Sheets.',
        };
      }
      return {
        ok: false,
        message:
          serverErr || 'No se pudo guardar el cierre de día en Google Sheets.',
      };
    }
    const spreadsheetUrl =
      typeof data.spreadsheetUrl === 'string' && isValidGoogleSheetUrl(data.spreadsheetUrl)
        ? data.spreadsheetUrl.trim()
        : undefined;
    const saved = Array.isArray(data.items)
      ? sanitizeDayClosingItems(data.items)
      : clean;
    return {
      ok: true,
      message: `Checklist guardado en la pestaña «Cierre_Dia» (${saved.length}).`,
      items: saved,
      spreadsheetUrl,
    };
  } catch (err) {
    return {
      ok: false,
      message:
        err instanceof Error
          ? err.message
          : 'No se pudo guardar en Google Sheets (quedó guardado en este navegador).',
    };
  }
}

export async function pullEmergencyFromSheets(config: SheetsSyncConfig): Promise<{
  ok: boolean;
  message: string;
  items?: RegulationChecklistItem[];
  spreadsheetUrl?: string;
}> {
  if (!isSheetsSyncConfigured(config)) {
    return {
      ok: false,
      message: 'Configura Google Sheets primero para leer la pestaña «Emergencia».',
    };
  }
  try {
    const data = await postToAppsScript(config.endpointUrl, {
      action: 'pullEmergency',
      app: 'ANCLA',
      token: config.token.trim(),
    });
    if (!data.ok) {
      const serverErr = typeof data.error === 'string' ? data.error.trim() : '';
      if (/no reconocida|no soportada|desconocida|unknown action/i.test(serverErr)) {
        return {
          ok: false,
          message:
            'Actualiza e implementa nuevamente tu Google Apps Script desde Configuración → Google Sheets para leer la pestaña Emergencia.',
        };
      }
      return {
        ok: false,
        message:
          serverErr || 'No se pudo cargar la lista de emergencia desde Google Sheets.',
      };
    }
    const spreadsheetUrl =
      typeof data.spreadsheetUrl === 'string' && isValidGoogleSheetUrl(data.spreadsheetUrl)
        ? data.spreadsheetUrl.trim()
        : undefined;
    const clean = sanitizeRegulationState({ items: data.items });
    return {
      ok: true,
      message: `Lista de emergencia actualizada desde «Emergencia» (${clean.items.length}).`,
      items: clean.items,
      spreadsheetUrl,
    };
  } catch (err) {
    return {
      ok: false,
      message:
        err instanceof Error
          ? err.message
          : 'No se pudo conectar con Google Sheets para actualizar la lista de emergencia.',
    };
  }
}

export async function saveEmergencyToSheets(
  config: SheetsSyncConfig,
  items: ReadonlyArray<RegulationChecklistItem>
): Promise<{
  ok: boolean;
  message: string;
  items?: RegulationChecklistItem[];
  spreadsheetUrl?: string;
}> {
  if (!isSheetsSyncConfigured(config)) {
    return {
      ok: false,
      message: 'Guardado solo en este navegador (Google Sheets no está configurado).',
    };
  }
  try {
    const clean = sanitizeRegulationState({ items });
    const data = await postToAppsScript(config.endpointUrl, {
      action: 'saveEmergency',
      app: 'ANCLA',
      token: config.token.trim(),
      items: clean.items,
    });
    if (!data.ok) {
      const serverErr = typeof data.error === 'string' ? data.error.trim() : '';
      if (/no reconocida|no soportada|desconocida|unknown action/i.test(serverErr)) {
        return {
          ok: false,
          message:
            'Guardado localmente. Para sincronizar la pestaña Emergencia, actualiza e implementa nuevamente el script desde Configuración → Google Sheets.',
        };
      }
      return {
        ok: false,
        message:
          serverErr || 'No se pudo guardar la lista de emergencia en Google Sheets.',
      };
    }
    const spreadsheetUrl =
      typeof data.spreadsheetUrl === 'string' && isValidGoogleSheetUrl(data.spreadsheetUrl)
        ? data.spreadsheetUrl.trim()
        : undefined;
    const saved = Array.isArray(data.items)
      ? sanitizeRegulationState({ items: data.items }).items
      : clean.items;
    return {
      ok: true,
      message: `Lista guardada en la pestaña «Emergencia» (${saved.length}).`,
      items: saved,
      spreadsheetUrl,
    };
  } catch (err) {
    return {
      ok: false,
      message:
        err instanceof Error
          ? err.message
          : 'No se pudo guardar en Google Sheets (quedó guardado en este navegador).',
    };
  }
}

export async function pullPriorityHabitsFromSheets(config: SheetsSyncConfig): Promise<{
  ok: boolean;
  message: string;
  items?: PriorityHabit[];
  spreadsheetUrl?: string;
}> {
  if (!isSheetsSyncConfigured(config)) {
    return {
      ok: false,
      message: 'Configura Google Sheets primero para leer «Habitos_Prioritarios».',
    };
  }
  try {
    const data = await postToAppsScript(config.endpointUrl, {
      action: 'pullPriorityHabits',
      app: 'ANCLA',
      token: config.token.trim(),
    });
    if (!data.ok) {
      const serverErr = typeof data.error === 'string' ? data.error.trim() : '';
      if (/no reconocida|no soportada|desconocida|unknown action/i.test(serverErr)) {
        return {
          ok: false,
          message:
            'Actualiza e implementa nuevamente tu Google Apps Script desde Configuración → Google Sheets para leer la pestaña Habitos_Prioritarios.',
        };
      }
      return {
        ok: false,
        message:
          serverErr || 'No se pudieron cargar los hábitos prioritarios desde Google Sheets.',
      };
    }
    const spreadsheetUrl =
      typeof data.spreadsheetUrl === 'string' && isValidGoogleSheetUrl(data.spreadsheetUrl)
        ? data.spreadsheetUrl.trim()
        : undefined;
    const clean = sanitizePriorityHabits(data.items);
    return {
      ok: true,
      message: `Hábitos prioritarios cargados desde «Habitos_Prioritarios» (${clean.length}).`,
      items: clean,
      spreadsheetUrl,
    };
  } catch (err) {
    return {
      ok: false,
      message:
        err instanceof Error
          ? err.message
          : 'No se pudo conectar con Google Sheets para actualizar los hábitos prioritarios.',
    };
  }
}

export async function savePriorityHabitsToSheets(
  config: SheetsSyncConfig,
  items: ReadonlyArray<PriorityHabit>
): Promise<{
  ok: boolean;
  message: string;
  items?: PriorityHabit[];
  spreadsheetUrl?: string;
}> {
  if (!isSheetsSyncConfigured(config)) {
    return {
      ok: false,
      message: 'Guardado solo en este navegador (Google Sheets no está configurado).',
    };
  }
  try {
    const clean = sanitizePriorityHabits(items);
    const data = await postToAppsScript(config.endpointUrl, {
      action: 'savePriorityHabits',
      app: 'ANCLA',
      token: config.token.trim(),
      items: clean,
    });
    if (!data.ok) {
      const serverErr = typeof data.error === 'string' ? data.error.trim() : '';
      if (/no reconocida|no soportada|desconocida|unknown action/i.test(serverErr)) {
        return {
          ok: false,
          message:
            'Guardado localmente. Para respaldar en «Habitos_Prioritarios», actualiza e implementa nuevamente el script desde Configuración → Google Sheets.',
        };
      }
      return {
        ok: false,
        message:
          serverErr || 'No se pudieron respaldar los hábitos prioritarios en Google Sheets.',
      };
    }
    const spreadsheetUrl =
      typeof data.spreadsheetUrl === 'string' && isValidGoogleSheetUrl(data.spreadsheetUrl)
        ? data.spreadsheetUrl.trim()
        : undefined;
    const saved = Array.isArray(data.items)
      ? sanitizePriorityHabits(data.items)
      : clean;
    return {
      ok: true,
      message: `Hábitos prioritarios respaldados en «Habitos_Prioritarios» (${saved.length}).`,
      items: saved,
      spreadsheetUrl,
    };
  } catch (err) {
    return {
      ok: false,
      message:
        err instanceof Error
          ? err.message
          : 'No se pudo respaldar en Google Sheets (quedó guardado en este navegador).',
    };
  }
}

export function sanitizeSheetAreaTaskRows(raw: unknown): SheetAreaTaskRow[] {
  if (!Array.isArray(raw)) return [];
  const out: SheetAreaTaskRow[] = [];
  for (let i = 0; i < raw.length; i += 1) {
    const item = raw[i];
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const text = typeof obj.text === 'string' ? obj.text.trim() : '';
    if (!text) continue;
    const groupId = typeof obj.groupId === 'string' ? obj.groupId.trim() : '';
    const groupLabel = typeof obj.groupLabel === 'string' ? obj.groupLabel.trim() : '';
    const id =
      typeof obj.id === 'string' && obj.id.trim()
        ? obj.id.trim()
        : `area-bl-${out.length + 1}`;
    const mode = parsePlannerEnergyMode(
      typeof obj.mode === 'string' ? obj.mode : undefined
    );
    const note = typeof obj.note === 'string' ? obj.note.trim() : '';
    const doneRaw = obj.done;
    const done =
      doneRaw === true ||
      (typeof doneRaw === 'string' &&
        /^(sí|si|true|1|x)$/i.test(doneRaw.trim()));
    out.push({
      groupId,
      groupLabel,
      id,
      text,
      ...(mode ? { mode } : {}),
      ...(note ? { note } : {}),
      done,
    });
  }
  return out;
}

export async function pullAreaTasksFromSheets(config: SheetsSyncConfig): Promise<{
  ok: boolean;
  message: string;
  rows?: SheetAreaTaskRow[];
  spreadsheetUrl?: string;
}> {
  if (!isSheetsSyncConfigured(config)) {
    return {
      ok: false,
      message: 'Configura Google Sheets primero para leer la pestaña «Tareas_Areas».',
    };
  }
  try {
    const data = await postToAppsScript(config.endpointUrl, {
      action: 'pullAreaTasks',
      app: 'ANCLA',
      token: config.token.trim(),
    });
    if (!data.ok) {
      const serverErr = typeof data.error === 'string' ? data.error.trim() : '';
      if (/no reconocida|no soportada/i.test(serverErr)) {
        return {
          ok: false,
          message:
            'Actualiza e implementa nuevamente tu Google Apps Script desde Configuración → Google Sheets para leer la pestaña Tareas_Areas.',
        };
      }
      return {
        ok: false,
        message:
          serverErr || 'No se pudieron cargar las actividades por área desde Google Sheets.',
      };
    }
    const spreadsheetUrl =
      typeof data.spreadsheetUrl === 'string' && isValidGoogleSheetUrl(data.spreadsheetUrl)
        ? data.spreadsheetUrl.trim()
        : undefined;
    const rows = sanitizeSheetAreaTaskRows(data.rows);
    return {
      ok: true,
      message: `Actividades por área actualizadas desde «Tareas_Areas» (${rows.length}).`,
      rows,
      spreadsheetUrl,
    };
  } catch (err) {
    return {
      ok: false,
      message:
        err instanceof Error
          ? err.message
          : 'No se pudo conectar con Google Sheets para actualizar las actividades por área.',
    };
  }
}

export async function saveAreaTasksToSheets(
  config: SheetsSyncConfig,
  rows: ReadonlyArray<SheetAreaTaskRow>
): Promise<{
  ok: boolean;
  message: string;
  rows?: SheetAreaTaskRow[];
  spreadsheetUrl?: string;
}> {
  if (!isSheetsSyncConfigured(config)) {
    return {
      ok: false,
      message: 'Guardado solo en este navegador (Google Sheets no está configurado).',
    };
  }
  try {
    const clean = sanitizeSheetAreaTaskRows(rows);
    const data = await postToAppsScript(config.endpointUrl, {
      action: 'saveAreaTasks',
      app: 'ANCLA',
      token: config.token.trim(),
      rows: clean,
    });
    if (!data.ok) {
      const serverErr = typeof data.error === 'string' ? data.error.trim() : '';
      if (/no reconocida|no soportada/i.test(serverErr)) {
        return {
          ok: false,
          message:
            'Guardado localmente. Para respaldar la pestaña Tareas_Areas, actualiza e implementa nuevamente el script desde Configuración → Google Sheets.',
        };
      }
      return {
        ok: false,
        message:
          serverErr || 'No se pudieron guardar las actividades por área en Google Sheets.',
      };
    }
    const spreadsheetUrl =
      typeof data.spreadsheetUrl === 'string' && isValidGoogleSheetUrl(data.spreadsheetUrl)
        ? data.spreadsheetUrl.trim()
        : undefined;
    const saved = Array.isArray(data.rows)
      ? sanitizeSheetAreaTaskRows(data.rows)
      : clean;
    return {
      ok: true,
      message: `Respaldado en la pestaña «Tareas_Areas» (${saved.length}).`,
      rows: saved,
      spreadsheetUrl,
    };
  } catch (err) {
    return {
      ok: false,
      message:
        err instanceof Error
          ? err.message
          : 'No se pudo guardar en Google Sheets (quedó guardado en este navegador).',
    };
  }
}

export async function pullExhibitionFromSheets(
  config: SheetsSyncConfig,
  fallbackMeta: ProgramMeta
): Promise<{
  ok: boolean;
  message: string;
  project?: ProjectData;
  hasAnyRows?: boolean;
  spreadsheetUrl?: string;
}> {
  if (!isSheetsSyncConfigured(config)) {
    return {
      ok: false,
      message: 'Configura Google Sheets en ANCLA primero para sincronizar el cuaderno.',
    };
  }
  try {
    const data = await postToAppsScript(config.endpointUrl, {
      action: 'pullExhibition',
      app: 'ANCLA',
      token: config.token.trim(),
    });
    if (!data.ok) {
      const serverErr = typeof data.error === 'string' ? data.error.trim() : '';
      if (/no reconocida|no soportada|desconocida|unknown action/i.test(serverErr)) {
        return {
          ok: false,
          message:
            'Actualiza tu Google Apps Script a una nueva versión desde Configuración → Google Sheets en ANCLA para habilitar las pestañas Expo_*.',
        };
      }
      return {
        ok: false,
        message: serverErr || 'No se pudo leer el Cuaderno de Exposición desde Google Sheets.',
      };
    }
    const spreadsheetUrl =
      typeof data.spreadsheetUrl === 'string' && isValidGoogleSheetUrl(data.spreadsheetUrl)
        ? data.spreadsheetUrl.trim()
        : undefined;
    const rawTabs = (data.tabs && typeof data.tabs === 'object'
      ? (data.tabs as Record<string, unknown>)
      : {}) as Record<string, unknown>;
    const taskRows = Array.isArray(rawTabs.tasks) ? (rawTabs.tasks as unknown[][]) : [];
    const habitRows = Array.isArray(rawTabs.habits) ? (rawTabs.habits as unknown[][]) : [];
    const readingRows = Array.isArray(rawTabs.readings) ? (rawTabs.readings as unknown[][]) : [];
    const programRows = Array.isArray(rawTabs.program) ? (rawTabs.program as unknown[][]) : [];

    const hasAnyRows =
      taskRows.length > 1 ||
      habitRows.length > 1 ||
      readingRows.length > 1 ||
      programRows.length > 1;

    const project: ProjectData = {
      meta: parseProgramMetaFromRows(programRows, fallbackMeta),
      tasks: parseTasksFromRows(taskRows),
      habits: parseHabitsFromRows(habitRows),
      readings: parseReadingsFromRows(readingRows),
    };

    return {
      ok: true,
      message: hasAnyRows
        ? `Leído desde tu hoja (${project.tasks.length} tareas, ${project.habits.length} hábitos, ${project.readings.length} lecturas).`
        : 'Las pestañas Expo_* todavía están vacías en tu hoja.',
      project,
      hasAnyRows,
      spreadsheetUrl,
    };
  } catch (err) {
    return {
      ok: false,
      message:
        err instanceof Error
          ? err.message
          : 'No se pudo conectar con Google Sheets para leer el cuaderno.',
    };
  }
}

export async function saveExhibitionToSheets(
  config: SheetsSyncConfig,
  project: ProjectData
): Promise<{
  ok: boolean;
  message: string;
  spreadsheetUrl?: string;
}> {
  if (!isSheetsSyncConfigured(config)) {
    return {
      ok: false,
      message: 'Guardado solo localmente (Google Sheets no está configurado en ANCLA).',
    };
  }
  try {
    const data = await postToAppsScript(config.endpointUrl, {
      action: 'saveExhibition',
      app: 'ANCLA',
      token: config.token.trim(),
      tabs: {
        tasks: serializeTasksToRows(project.tasks),
        habits: serializeHabitsToRows(project.habits),
        readings: serializeReadingsToRows(project.readings),
        program: serializeProgramMetaToRows(project.meta),
      },
    });
    if (!data.ok) {
      const serverErr = typeof data.error === 'string' ? data.error.trim() : '';
      if (/no reconocida|no soportada|desconocida|unknown action/i.test(serverErr)) {
        return {
          ok: false,
          message:
            'Guardado localmente. Actualiza tu Apps Script a una nueva versión desde Configuración → Google Sheets en ANCLA para sincronizar las pestañas Expo_*.',
        };
      }
      return {
        ok: false,
        message: serverErr || 'No se pudo guardar el cuaderno en Google Sheets.',
      };
    }
    const spreadsheetUrl =
      typeof data.spreadsheetUrl === 'string' && isValidGoogleSheetUrl(data.spreadsheetUrl)
        ? data.spreadsheetUrl.trim()
        : undefined;
    return {
      ok: true,
      message: `Cuaderno guardado en Expo_Tareas, Expo_Habitos, Expo_Lecturas y Expo_Programa.`,
      spreadsheetUrl,
    };
  } catch (err) {
    return {
      ok: false,
      message:
        err instanceof Error
          ? err.message
          : 'No se pudo guardar el cuaderno en Google Sheets.',
    };
  }
}

// Re-export helpers used by callers formatting exports
export { getLearningDimensionLabel, formatRecurringDaysLabel };


