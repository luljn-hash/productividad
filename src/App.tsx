import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { HabitListTab } from './components/ActiveHabitsStrip';
import { DashboardPanel } from './components/DashboardPanel';
import { DailyPlannerWindowStrip } from './components/DailyPlannerWindowStrip';
import { DayClosingPanel } from './components/DayClosingPanel';
import { DayPlanner } from './components/DayPlanner';
import { DayReviewBar } from './components/DayReviewBar';
import { DialogueTablePanel } from './components/DialogueTablePanel';
import { EmergencyRegulationModal } from './components/EmergencyRegulationModal';
import { FriendshipsPanel } from './components/FriendshipsPanel';
import { PeladitasPanel } from './components/PeladitasPanel';
import { PresenceCounterModal } from './components/PresenceCounterModal';
import { FloatingAnchor } from './components/FloatingAnchor';
import { HabitColumnsBoard } from './components/HabitColumnsBoard';
import { HabitsModal } from './components/HabitsModal';
import { LearningObjectivesPanel } from './components/LearningObjectivesPanel';
import { MobileBottomNav } from './components/MobileBottomNav';
import { DesktopNavBar, DesktopNavViewMode } from './components/DesktopNavBar';
import { PeriodPlannerPanel } from './components/PeriodPlannerPanel';
import { PlannerBacklogSidebar } from './components/PlannerBacklogSidebar';
import {
  PomodoroCard,
  PomodoroClosingChecklist,
  PomodoroSessionKind,
} from './components/PomodoroCard';
import { PomodoroTopStrip } from './components/PomodoroTopStrip';
import { CalmSliderStrip } from './components/CalmSliderStrip';
import { PointsBar } from './components/PointsBar';
import { RoutineStepCard } from './components/RoutineStepCard';
import { SettingsModal } from './components/SettingsModal';
import { SundayChecklistPanel } from './components/SundayChecklistPanel';
import { ThoughtBox } from './components/ThoughtBox';
import { OfflineIndicator } from './components/OfflineIndicator';
import { ToastBanner } from './components/ToastBanner';
import { TopBarAndCompass } from './components/TopBarAndCompass';
import { TtsMessagesPanel } from './components/TtsMessagesPanel';
import { GrowthAreasPanel } from './components/GrowthAreasPanel';
import {
  GrowthAreaColumn,
  addGrowthAreaColumn,
  addGrowthAreaItem,
  createDefaultGrowthAreas,
  moveGrowthAreaColumn,
  moveLinkedHabitBetweenAreas,
  removeGrowthAreaColumn,
  removeGrowthAreaItem,
  sanitizeGrowthAreas,
  toggleLinkedHabitOnArea,
  updateGrowthAreaColumn,
  updateGrowthAreaItem,
} from './utils/growthAreas';
import {
  DEFAULT_EMAIL,
  DailyCompass,
  DailyPlan,
  EnergyLevel,
  FastingState,
  MovementIntensity,
  RoutineStep,
  ThoughtNote,
  TtsConfig,
  computeFastingRemainingSeconds,
  computeFastingTargetTimestamp,
  createDefaultCompass,
  createDefaultTtsConfig,
  formatTime12Hour,
  getDurationSeconds,
  getMovementSeconds,
  getTimerOverrideSecondsFromSearch,
  resolveInitialRoutineStep,
  sanitizeRoutineProgress,
  shouldTriggerEndTts,
  shouldTriggerHalfwayTts,
} from './utils/anclaLogic';
import {
  HourlyHabit,
  PriorityHabit,
  buildDailySummaryText,
  clampPomodoroMinutes,
  cloneDefaultHourlyHabits,
  cloneDefaultPriorityHabits,
  getActiveHourlyHabit,
  getActivePriorityHabit,
  getCurrentMinutesOfDay,
  getLocalDateKey,
  hasAnyDayActivity,
  isLegacyDefaultHourlyHabits,
  isLegacyDefaultPriorityHabits,
  reorderPriorityHabits,
  shouldAutoRolloverDay,
  triggerTextFileDownload,
} from './utils/habitsAndExport';
import { ExhibitionNotebookApp } from './exhibition/ExhibitionNotebookApp';
import { createEmptyProject } from './exhibition/template';
import {
  sanitizeExhibitionNodePositions,
  sanitizeExhibitionProject,
} from './exhibition/sheetsCodec';
import type { ProjectData as ExhibitionProjectData } from './exhibition/types';

import {
  PLANNER_BACKLOG_STORAGE_KEY,
  PlannerBacklogItem,
  ExternalPlannerDragPayload,
  PlannerRowDragPayload,
  addPlannerBacklogItem,
  clearDonePlannerBacklogItems,
  colorForPlannerMode,
  deriveFocusTasksFromBacklog,
  finalizePlannerBacklog,
  insertPlannerBacklogItemBefore,
  mergeFocusTasksIntoBacklog,
  movePlannerSlotToYesterday,
  placeExternalTaskInPlannerSlot,
  removePlannerBacklogItem,
  reorderPlannerBacklogItems,
  sanitizePlannerBacklog,
  updatePlannerBacklogItem,
} from './utils/plannerBacklog';

const EXHIBITION_PROJECT_STORAGE_KEY = 'cuaderno_exposicion_project_v1';
const EXHIBITION_NODES_STORAGE_KEY = 'cuaderno_exposicion_node_pos_v1';

function readStoredPlannerBacklog(): PlannerBacklogItem[] {
  try {
    const raw = window.localStorage.getItem(PLANNER_BACKLOG_STORAGE_KEY);
    if (!raw) return [];
    return sanitizePlannerBacklog(JSON.parse(raw));
  } catch {
    return [];
  }
}

function readStoredExhibitionProject(): ExhibitionProjectData {
  const fallback = createEmptyProject();
  try {
    const raw = window.localStorage.getItem(EXHIBITION_PROJECT_STORAGE_KEY);
    if (!raw) return fallback;
    return sanitizeExhibitionProject(JSON.parse(raw), fallback);
  } catch {
    return fallback;
  }
}

function readStoredExhibitionNodePositions(): Record<string, { x: number; y: number }> {
  try {
    const raw = window.localStorage.getItem(EXHIBITION_NODES_STORAGE_KEY);
    if (!raw) return {};
    return sanitizeExhibitionNodePositions(JSON.parse(raw));
  } catch {
    return {};
  }
}
import {
  PLANNER_MODE_META,
  PLANNER_TODAY_KEY,
  PLANNER_TOMORROW_KEY,
  PlannerEntries,
  clearPlannerSlotAfterReschedule,
  computePlannerEnergySummary,
  deletePlannerEntry,
  duplicatePlannerSlotAndPush,
  ensureExtraTodayPlannerSlot,
  generateHalfHourSlots,
  getActivePlannerBlock,
  getTimeOverrideMinutesFromSearch,
  getTodayPlannerKeys,
  getYesterdayPlannerKeys,
  isSpecialPlannerKey,
  movePlannerSlotToTomorrow,
  parsePlannerEnergyMode,
  pickNextEasyPlannerTask,
  pushPlannerForward30Min,
  reorderPlannerRows,
  rolloverPlannerForNewDay,
  shouldShowEveningReminder,
  swapPlannerSlots,
  syncScheduledTasksIntoToday,
} from './utils/dayPlanner';
import {
  SundayChecklistItem,
  cloneDefaultSundayChecklist,
  isSundayDate,
  moveSundayItem,
  shouldAutoOpenSundayTab,
} from './utils/sundayChecklist';
import {
  DashboardMetrics,
  ThemeMode,
  YearlyGoals,
  buildFullBackupXlsContent,
  createDefaultMetrics,
  createEmptyYearlyGoals,
  parseFullBackupXlsContent,
  upsertDailyHistoryEntry,
} from './utils/dashboardBackup';
import {
  DocumentPipApiLike,
  DocumentPipWindowLike,
  getActiveFloatingTimer,
  isDocumentPipSupported,
} from './utils/floatingWidget';
import { triggerFileDownload } from './utils/notesExport';
import {
  FULL_SHEET_TAB_NAMES,
  buildFullSheetWorkbookXml,
} from './utils/fullSheetExport';
import {
  DayReviewState,
  addDayReviewQuestion,
  createDefaultDayReviewState,
  removeDayReviewQuestion,
  resetDayReviewQuestions,
  rolloverDayReviewState,
  sanitizeDayReviewState,
  updateDayReviewQuestionLabel,
  updateDayReviewValueForDate,
} from './utils/dayReview';
import {
  HabitColumnsState,
  addHabitToColumn,
  createEmptyHabitColumns,
  removeHabitFromColumn,
  resetHabitColumnsChecks,
  sanitizeHabitColumns,
  toggleHabitInColumn,
  updateHabitTextInColumn,
} from './utils/habitColumns';
import {
  AnclaSyncSnapshot,
  SheetsSyncConfig,
  canAutoPush,
  checkSheetsVersion,
  createDefaultSheetsSyncConfig,
  isSheetsSyncConfigured,
  parseShareableSyncHash,
  pullAreaTasksFromSheets,
  pullDayClosingFromSheets,
  pullEmergencyFromSheets,
  pullPriorityHabitsFromSheets,
  pullSnapshotFromSheets,
  pullTipsFromSheets,
  pushSnapshotToSheets,
  sanitizeSheetsSyncConfig,
  saveAreaTasksToSheets,
  saveDayClosingToSheets,
  saveEmergencyToSheets,
  savePriorityHabitsToSheets,
  saveTipsToSheets,
  shouldApplyRemoteSnapshot,
} from './utils/sheetsSync';
import {
  REGULATION_STORAGE_KEY,
  RegulationChecklistState,
  addRegulationItem,
  createDefaultRegulationState,
  finalizeRegulationState,
  removeRegulationItem,
  resetRegulationChecks,
  restoreDefaultRegulationItems,
  sanitizeRegulationState,
  toggleRegulationItem,
  updateRegulationItem,
} from './utils/regulationChecklist';
import {
  PRESENCE_STORAGE_KEY,
  PresenceState,
  addPresenceChecklistItem,
  addPresenceSession,
  createDefaultPresenceState,
  finalizePresenceChecklist,
  removePresenceChecklistItem,
  removePresenceSession,
  resetPresenceChecklistChecks,
  restoreDefaultPresenceChecklist,
  sanitizePresenceState,
  setPresenceSelectedType,
  togglePresenceChecklistItem,
  updatePresenceChecklistItem,
} from './utils/presenceTracker';
import {
  FRIENDSHIPS_STORAGE_KEY,
  FriendshipsState,
  addFriendshipPerson,
  clearFriendshipPendingMessage,
  computeFriendshipStats,
  createDefaultFriendshipsState,
  finalizeFriendshipsState,
  markFriendshipContactedToday,
  removeFriendshipPerson,
  sanitizeFriendshipsState,
  toggleFriendshipImportant,
  updateFriendshipPerson,
} from './utils/friendships';
import {
  PELADITAS_STORAGE_KEY,
  PeladitasState,
  addPeladitaItem,
  createDefaultPeladitasState,
  finalizePeladitasState,
  removePeladitaItem,
  sanitizePeladitasState,
  togglePeladitaDone,
  togglePeladitaFavorite,
  updatePeladitaItem,
} from './utils/peladitas';
import {
  DayClosingItem,
  cloneDefaultDayClosingItems,
  sanitizeDayClosingChecks,
  sanitizeDayClosingItems,
  toggleDayClosingCheck,
} from './utils/dayClosingChecklist';
import {
  DialogueRow,
  addDialogueRow,
  clearDialogueRowsText,
  createDefaultDialogueRows,
  moveDialogueRowByOffset,
  removeDialogueRow,
  reorderDialogueRows,
  sanitizeDialogueRows,
} from './utils/dialogueTable';
import {
  MONTH_LABELS_ES,
  PeriodPlannerState,
  addDays,
  addMatrixBacklogItem,
  addMatrixGroup,
  addMatrixRow,
  addMonthPriority,
  addTaskForDate,
  applySheetAreaTaskRowsToMatrix,
  collectTasksForDate,
  createEmptyPeriodPlannerState,
  flattenMatrixBacklogsForSheet,
  formatLocalDateKey,
  getEffectiveMatrix,
  moveMatrixCell,
  moveMatrixGroup,
  moveMatrixRow,
  parseLocalDateKey,
  placeMatrixBacklogItemInCell,
  removeMatrixBacklogItem,
  removeMatrixGroup,
  removeMatrixRow,
  removeMonthPriority,
  removeTaskForDate,
  sanitizePeriodPlannerState,
  scheduleTaskOnDateAndMatrix,
  setDailyObjective,
  setMatrixCellMode,
  setMatrixCellValue,
  setPreferredMonthlyView,
  setTaskModeForDate,
  toggleMatrixBacklogItem,
  toggleMonthPriority,
  toggleTaskForDate,
  updateMatrixBacklogItem,
  updateMatrixGroup,
} from './utils/periodPlanner';
import {
  FocusTaskTemplate,
  addFocusTaskTemplate,
  clearDoneFocusTasks,
  removeFocusTaskTemplate,
  sanitizeFocusTaskTemplates,
  toggleFocusTaskDone,
} from './utils/focusTasks';
import {
  PlanningTip,
  cloneDefaultPlanningTips,
  sanitizePlanningTips,
  sanitizePlanningTipsChecks,
  togglePlanningTipCheck,
} from './utils/planningTips';
import {
  CalmSliderState,
  createDefaultCalmSliderState,
  recordCalmSliderEntry,
  sanitizeCalmSliderState,
} from './utils/calmSlider';
import {
  GamificationState,
  answerEarlySleep,
  answerPreClose,
  computeGamificationBreakdown,
  createDefaultGamificationState,
  formatSignedPoints,
  isEarlySleepPromptActive,
  recordClosingChecklistCompleted,
  recordPomodoroCompleted,
  resetClosingChecklistCycle,
  resetGamificationRulesToDefault,
  rolloverGamificationForNewDay,
  sanitizeGamificationState,
  updateGamificationDailyGoal,
  updateGamificationPreCloseHour,
  updateGamificationRule,
  upsertHourlyCheckIn,
} from './utils/gamification';
import {
  RecurringTask,
  addRecurringTask,
  applyRecurringTasksToPlanner,
  removeRecurringTask,
  sanitizeRecurringTasks,
  toggleRecurringTaskActive,
  updateRecurringTask,
} from './utils/recurringTasks';
import {
  LearningObjective,
  addLearningObjective,
  moveLearningObjectiveDimension,
  removeLearningObjective,
  sanitizeLearningObjectives,
  toggleLearningObjectiveDone,
  toggleLearningObjectiveTag,
} from './utils/learningObjectives';
import { cancelSpeech, speakMessageSpanish } from './utils/tts';

const STORAGE_KEYS = {
  compass: 'ancla_compass_v1',
  notes: 'ancla_notes_v1',
  fasting: 'ancla_fasting_v1',
  recipientEmail: 'ancla_recipient_email_v1',
  tts: 'ancla_tts_v1',
  priorityHabits: 'ancla_priority_habits_v1',
  hourlyHabits: 'ancla_hourly_habits_v1',
  plan: 'ancla_plan_v1',
  activeDate: 'ancla_active_date_v1',
  pomodoroMinutes: 'ancla_pomodoro_minutes_v1',
  pendingExport: 'ancla_pending_export_v1',
  dayPlanner: 'ancla_day_planner_v1',
  pomodoroSession: 'ancla_pomodoro_session_v1',
  yearlyGoals: 'ancla_yearly_goals_v1',
  metrics: 'ancla_metrics_v1',
  theme: 'ancla_theme_v1',
  sundayChecklist: 'ancla_sunday_checklist_v1',
  dayReview: 'ancla_day_review_v1',
  habitColumns: 'ancla_habit_columns_v1',
  sheetsSync: 'ancla_sheets_sync_v1',
  dialogueTable: 'ancla_dialogue_table_v1',
  scriptTable: 'ancla_script_table_v1',
  periodPlanner: 'ancla_period_planner_v1',
  learningObjectives: 'ancla_learning_objectives_v1',
  focusTasks: 'ancla_focus_tasks_v1',
  recurringTasks: 'ancla_recurring_tasks_v1',
  recurringAppliedDate: 'ancla_recurring_applied_date_v1',
  planningTips: 'ancla_planning_tips_v1',
  planningTipsChecks: 'ancla_planning_tips_checks_v1',
  dayClosingItems: 'ancla_day_closing_items_v1',
  dayClosingChecks: 'ancla_day_closing_checks_v1',
  routineProgress: 'ancla_routine_progress_v1',
  calmSlider: 'ancla_calm_slider_v1',
  gamification: 'ancla_gamification_v1',
  growthAreas: 'ancla_growth_areas_v1',
  regulationChecklist: REGULATION_STORAGE_KEY,
  presence: PRESENCE_STORAGE_KEY,
  friendships: FRIENDSHIPS_STORAGE_KEY,
  peladitas: PELADITAS_STORAGE_KEY,
} as const;

interface PomodoroSession {
  objective: string;
  closingNote: string;
  selectedHabitRef: string;
  closingChecklist: PomodoroClosingChecklist;
}

const createEmptyClosingChecklist = (): PomodoroClosingChecklist => ({
  todoEnOrden: false,
  minihabito: false,
  silencio: false,
  siguienteAccion: false,
  saltar: false,
});

const createEmptyPomodoroSession = (): PomodoroSession => ({
  objective: '',
  closingNote: '',
  selectedHabitRef: '',
  closingChecklist: createEmptyClosingChecklist(),
});

type MainViewMode =
  | 'planner'
  | 'routine'
  | 'pomodoro'
  | 'habits'
  | 'areas'
  | 'dashboard'
  | 'closing'
  | 'sunday'
  | 'dialogue'
  | 'script'
  | 'friendships'
  | 'peladitas';

function readStoredCompass(): DailyCompass {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.compass);
    if (!raw) return createDefaultCompass();
    const parsed = JSON.parse(raw) as Partial<DailyCompass>;
    if (
      typeof parsed.objective === 'string' &&
      Array.isArray(parsed.secondaryGoals) &&
      parsed.secondaryGoals.length === 3
    ) {
      return {
        objective: parsed.objective,
        objectiveDone: Boolean(parsed.objectiveDone),
        secondaryGoals: [
          {
            id: 'sec-1',
            text: String(parsed.secondaryGoals[0]?.text ?? ''),
            done: Boolean(parsed.secondaryGoals[0]?.done),
          },
          {
            id: 'sec-2',
            text: String(parsed.secondaryGoals[1]?.text ?? ''),
            done: Boolean(parsed.secondaryGoals[1]?.done),
          },
          {
            id: 'sec-3',
            text: String(parsed.secondaryGoals[2]?.text ?? ''),
            done: Boolean(parsed.secondaryGoals[2]?.done),
          },
        ],
      };
    }
  } catch {
    // Ignore invalid storage
  }
  return createDefaultCompass();
}

function readStoredPlan(): DailyPlan {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.plan);
    if (!raw) return { priority: '', optional1: '', optional2: '' };
    const parsed = JSON.parse(raw) as Partial<DailyPlan>;
    return {
      priority: typeof parsed.priority === 'string' ? parsed.priority : '',
      optional1: typeof parsed.optional1 === 'string' ? parsed.optional1 : '',
      optional2: typeof parsed.optional2 === 'string' ? parsed.optional2 : '',
    };
  } catch {
    return { priority: '', optional1: '', optional2: '' };
  }
}

function readStoredNotes(): ThoughtNote[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.notes);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed
        .filter(
          (item): item is Record<string, unknown> =>
            Boolean(item) &&
            typeof item.id === 'string' &&
            typeof item.text === 'string'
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
        }));
    }
  } catch {
    // Ignore invalid storage
  }
  return [];
}

function getNotesForDateKey(notes: ThoughtNote[], dateKey: string): ThoughtNote[] {
  return notes.filter((note) => {
    const parsed = new Date(note.sentAtISO);
    if (Number.isNaN(parsed.getTime())) return false;
    return getLocalDateKey(parsed) === dateKey;
  });
}

function readStoredFasting(): FastingState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.fasting);
    if (!raw) {
      return {
        active: false,
        targetTimeHHMM: '12:00',
        targetTimestampMs: null,
      };
    }
    const parsed = JSON.parse(raw) as Partial<FastingState>;
    return {
      active: Boolean(parsed.active),
      targetTimeHHMM:
        typeof parsed.targetTimeHHMM === 'string' ? parsed.targetTimeHHMM : '12:00',
      targetTimestampMs:
        typeof parsed.targetTimestampMs === 'number'
          ? parsed.targetTimestampMs
          : null,
    };
  } catch {
    return {
      active: false,
      targetTimeHHMM: '12:00',
      targetTimestampMs: null,
    };
  }
}

function readStoredRecipientEmail(): string {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.recipientEmail);
    if (raw !== null) {
      return raw;
    }
  } catch {
    // Ignore invalid storage
  }
  return DEFAULT_EMAIL;
}

function readStoredTtsConfig(): TtsConfig {
  const defaults = createDefaultTtsConfig();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.tts);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<TtsConfig>;
    return {
      enabled: typeof parsed.enabled === 'boolean' ? parsed.enabled : defaults.enabled,
      halfwayMessage:
        typeof parsed.halfwayMessage === 'string'
          ? parsed.halfwayMessage
          : defaults.halfwayMessage,
      endMessage:
        typeof parsed.endMessage === 'string'
          ? parsed.endMessage
          : defaults.endMessage,
    };
  } catch {
    return defaults;
  }
}

function readStoredPriorityHabits(): PriorityHabit[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.priorityHabits);
    if (!raw) return cloneDefaultPriorityHabits();
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      const valid = parsed.filter(
        (h): h is PriorityHabit =>
          Boolean(h) &&
          typeof h.id === 'string' &&
          typeof h.text === 'string' &&
          typeof h.done === 'boolean'
      );
      if (isLegacyDefaultPriorityHabits(valid)) {
        return cloneDefaultPriorityHabits();
      }
      return valid;
    }
  } catch {
    // Ignore invalid storage
  }
  return cloneDefaultPriorityHabits();
}

function readStoredHourlyHabits(): HourlyHabit[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.hourlyHabits);
    if (!raw) return cloneDefaultHourlyHabits();
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      const valid = parsed.filter(
        (h): h is HourlyHabit =>
          Boolean(h) &&
          typeof h.id === 'string' &&
          typeof h.timeHHMM === 'string' &&
          typeof h.text === 'string' &&
          typeof h.done === 'boolean'
      );
      if (isLegacyDefaultHourlyHabits(valid)) {
        return cloneDefaultHourlyHabits();
      }
      return valid;
    }
  } catch {
    // Ignore invalid storage
  }
  return cloneDefaultHourlyHabits();
}

function readStoredPomodoroMinutes(): number {
  try {
    const raw = Number(window.localStorage.getItem(STORAGE_KEYS.pomodoroMinutes));
    if (Number.isFinite(raw) && raw >= 1) {
      return clampPomodoroMinutes(raw);
    }
  } catch {
    // Ignore invalid storage
  }
  return 25;
}

function readStoredPlannerEntries(): PlannerEntries {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.dayPlanner);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      const cleaned: PlannerEntries = {};
      for (const [key, value] of Object.entries(parsed)) {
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
          const rawNote =
            typeof (value as { note?: unknown }).note === 'string'
              ? (value as { note: string }).note
              : '';
          cleaned[key] = {
            text: (value as { text: string }).text,
            done: Boolean((value as { done?: unknown }).done),
            ...(parsedMode ? { mode: parsedMode } : {}),
            ...(rawNote.trim().length > 0 ? { note: rawNote } : {}),
          };
        }
      }
      return cleaned;
    }
  } catch {
    // Ignore invalid storage
  }
  return {};
}

function readStoredFocusTasks(): FocusTaskTemplate[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.focusTasks);
    if (!raw) return [];
    return sanitizeFocusTaskTemplates(JSON.parse(raw));
  } catch {
    return [];
  }
}

function readStoredPomodoroSession(): PomodoroSession {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.pomodoroSession);
    if (!raw) return createEmptyPomodoroSession();
    const parsed = JSON.parse(raw) as Partial<PomodoroSession>;
    const cl = parsed.closingChecklist;
    return {
      objective: typeof parsed.objective === 'string' ? parsed.objective : '',
      closingNote:
        typeof parsed.closingNote === 'string' ? parsed.closingNote : '',
      selectedHabitRef:
        typeof parsed.selectedHabitRef === 'string'
          ? parsed.selectedHabitRef
          : '',
      closingChecklist: {
        todoEnOrden: Boolean(cl?.todoEnOrden),
        minihabito: Boolean(cl?.minihabito),
        silencio: Boolean(cl?.silencio),
        siguienteAccion: Boolean(cl?.siguienteAccion),
        saltar: Boolean(cl?.saltar),
      },
    };
  } catch {
    return createEmptyPomodoroSession();
  }
}

function readStoredTheme(): ThemeMode {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.theme);
    if (raw === 'dark' || raw === 'light') return raw;
  } catch {
    // Ignore storage errors
  }
  return 'light';
}

function readStoredYearlyGoals(): YearlyGoals {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.yearlyGoals);
    if (!raw) return createEmptyYearlyGoals();
    const parsed = JSON.parse(raw) as Partial<YearlyGoals>;
    return {
      weekly:
        parsed.weekly && typeof parsed.weekly === 'object' ? parsed.weekly : {},
      monthly:
        parsed.monthly && typeof parsed.monthly === 'object'
          ? parsed.monthly
          : {},
    };
  } catch {
    return createEmptyYearlyGoals();
  }
}

function readStoredMetrics(): DashboardMetrics {
  const defaults = createDefaultMetrics();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.metrics);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<DashboardMetrics>;
    return {
      pomodoroCount:
        typeof parsed.pomodoroCount === 'number' && parsed.pomodoroCount >= 0
          ? Math.round(parsed.pomodoroCount)
          : 0,
      breathingCycles:
        typeof parsed.breathingCycles === 'number' &&
        parsed.breathingCycles >= 0
          ? Math.round(parsed.breathingCycles)
          : 0,
      todayPomodoros:
        typeof parsed.todayPomodoros === 'number' && parsed.todayPomodoros >= 0
          ? Math.round(parsed.todayPomodoros)
          : 0,
      todayBreathingCycles:
        typeof parsed.todayBreathingCycles === 'number' &&
        parsed.todayBreathingCycles >= 0
          ? Math.round(parsed.todayBreathingCycles)
          : 0,
      dailyHistory: Array.isArray(parsed.dailyHistory)
        ? parsed.dailyHistory
        : [],
    };
  } catch {
    return defaults;
  }
}

function readStoredHabitColumns(): HabitColumnsState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.habitColumns);
    if (!raw) return createEmptyHabitColumns();
    return sanitizeHabitColumns(JSON.parse(raw));
  } catch {
    return createEmptyHabitColumns();
  }
}

function readStoredDayReview(todayKey: string): DayReviewState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.dayReview);
    if (!raw) return createDefaultDayReviewState(todayKey);
    return sanitizeDayReviewState(JSON.parse(raw), todayKey);
  } catch {
    return createDefaultDayReviewState(todayKey);
  }
}

function readStoredSheetsSyncConfig(): SheetsSyncConfig {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.sheetsSync);
    if (!raw) return createDefaultSheetsSyncConfig();
    const parsed = sanitizeSheetsSyncConfig(JSON.parse(raw));
    const migrationKey = 'ancla_sheets_autopull_off_v1';
    if (!window.localStorage.getItem(migrationKey)) {
      window.localStorage.setItem(migrationKey, '1');
      if (parsed.autoPullEnabled) {
        const migrated = { ...parsed, autoPullEnabled: false };
        window.localStorage.setItem(
          STORAGE_KEYS.sheetsSync,
          JSON.stringify(migrated)
        );
        return migrated;
      }
    }
    return parsed;
  } catch {
    return createDefaultSheetsSyncConfig();
  }
}

function readStoredDialogueRows(): DialogueRow[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.dialogueTable);
    if (!raw) return createDefaultDialogueRows();
    return sanitizeDialogueRows(JSON.parse(raw));
  } catch {
    return createDefaultDialogueRows();
  }
}

function readStoredScriptRows(): DialogueRow[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.scriptTable);
    if (!raw) return createDefaultDialogueRows();
    return sanitizeDialogueRows(JSON.parse(raw));
  } catch {
    return createDefaultDialogueRows();
  }
}

function readStoredPeriodPlanner(): PeriodPlannerState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.periodPlanner);
    if (!raw) return createEmptyPeriodPlannerState();
    return sanitizePeriodPlannerState(JSON.parse(raw));
  } catch {
    return createEmptyPeriodPlannerState();
  }
}

function readStoredLearningObjectives(): LearningObjective[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.learningObjectives);
    if (!raw) return [];
    return sanitizeLearningObjectives(JSON.parse(raw));
  } catch {
    return [];
  }
}

function readStoredRecurringTasks(): RecurringTask[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.recurringTasks);
    if (!raw) return [];
    return sanitizeRecurringTasks(JSON.parse(raw));
  } catch {
    return [];
  }
}

function readStoredPlanningTips(): PlanningTip[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.planningTips);
    if (!raw) return cloneDefaultPlanningTips();
    return sanitizePlanningTips(JSON.parse(raw));
  } catch {
    return cloneDefaultPlanningTips();
  }
}

function readStoredPlanningTipsCheckedIds(todayKey: string): string[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.planningTipsChecks);
    if (!raw) return [];
    return sanitizePlanningTipsChecks(JSON.parse(raw), todayKey).checkedIds;
  } catch {
    return [];
  }
}

function readStoredDayClosingItems(): DayClosingItem[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.dayClosingItems);
    if (!raw) return cloneDefaultDayClosingItems();
    return sanitizeDayClosingItems(JSON.parse(raw));
  } catch {
    return cloneDefaultDayClosingItems();
  }
}

function readStoredDayClosingCheckedIds(todayKey: string): string[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.dayClosingChecks);
    if (!raw) return [];
    return sanitizeDayClosingChecks(JSON.parse(raw), todayKey).checkedIds;
  } catch {
    return [];
  }
}

function readStoredGrowthAreas(): GrowthAreaColumn[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.growthAreas);
    if (!raw) return createDefaultGrowthAreas();
    return sanitizeGrowthAreas(JSON.parse(raw));
  } catch {
    return createDefaultGrowthAreas();
  }
}

function readStoredRoutineProgress() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.routineProgress);
    if (!raw) return null;
    return sanitizeRoutineProgress(JSON.parse(raw));
  } catch {
    return null;
  }
}

function readStoredCalmSlider(todayKey: string): CalmSliderState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.calmSlider);
    if (!raw) return createDefaultCalmSliderState(todayKey);
    return sanitizeCalmSliderState(JSON.parse(raw), todayKey);
  } catch {
    return createDefaultCalmSliderState(todayKey);
  }
}

function readStoredRegulationChecklist(): RegulationChecklistState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.regulationChecklist);
    if (!raw) return createDefaultRegulationState();
    return sanitizeRegulationState(JSON.parse(raw));
  } catch {
    return createDefaultRegulationState();
  }
}

function readStoredPresenceState(): PresenceState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.presence);
    if (!raw) return createDefaultPresenceState();
    return sanitizePresenceState(JSON.parse(raw));
  } catch {
    return createDefaultPresenceState();
  }
}

function readStoredFriendshipsState(): FriendshipsState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.friendships);
    if (!raw) return createDefaultFriendshipsState();
    return sanitizeFriendshipsState(JSON.parse(raw));
  } catch {
    return createDefaultFriendshipsState();
  }
}

function readStoredPeladitasState(): PeladitasState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.peladitas);
    if (!raw) return createDefaultPeladitasState();
    return sanitizePeladitasState(JSON.parse(raw));
  } catch {
    return createDefaultPeladitasState();
  }
}

function readStoredGamification(todayKey: string): GamificationState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.gamification);
    if (!raw) return createDefaultGamificationState(todayKey);
    return sanitizeGamificationState(JSON.parse(raw), todayKey);
  } catch {
    return createDefaultGamificationState(todayKey);
  }
}

function readStoredSundayChecklist(): SundayChecklistItem[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.sundayChecklist);
    if (!raw) return cloneDefaultSundayChecklist();
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.filter(
        (item): item is SundayChecklistItem =>
          Boolean(item) &&
          typeof item.id === 'string' &&
          typeof item.text === 'string' &&
          typeof item.done === 'boolean'
      );
    }
  } catch {
    // Ignore invalid storage
  }
  return cloneDefaultSundayChecklist();
}

function getInitialViewMode(): MainViewMode {
  const params = new URLSearchParams(window.location.search);
  const mode = params.get('mode');
  if (mode === 'planner') return 'planner';
  if (mode === 'pomodoro') return 'pomodoro';
  if (mode === 'habits') return 'habits';
  if (mode === 'areas') return 'areas';
  if (mode === 'dashboard') return 'dashboard';
  if (mode === 'closing') return 'closing';
  if (mode === 'dialogue') return 'dialogue';
  if (mode === 'script') return 'script';
  if (mode === 'friendships') return 'friendships';
  if (mode === 'peladitas') return 'peladitas';
  if (mode === 'routine') return 'routine';
  if (shouldAutoOpenSundayTab(window.location.search)) return 'sunday';
  return 'routine';
}

export default function App() {
  const timerOverrideSeconds = getTimerOverrideSecondsFromSearch(
    window.location.search
  );
  const initialSeconds = timerOverrideSeconds ?? getDurationSeconds(180, 'normal');
  const initialPomodoroMinutes = readStoredPomodoroMinutes();
  const initialPomodoroSeconds =
    timerOverrideSeconds ?? initialPomodoroMinutes * 60;

  const [viewMode, setViewMode] = useState<MainViewMode>(() =>
    getInitialViewMode()
  );
  const [step, setStep] = useState<RoutineStep>(() =>
    resolveInitialRoutineStep(
      window.location.search,
      readStoredRoutineProgress(),
      getLocalDateKey()
    )
  );
  const [energy, setEnergy] = useState<EnergyLevel>(() => {
    const stored = readStoredRoutineProgress();
    return stored && stored.dateKey === getLocalDateKey() && stored.energy
      ? stored.energy
      : 'normal';
  });
  const [movementIntensity, setMovementIntensity] =
    useState<MovementIntensity>('normal');

  const [secondsLeft, setSecondsLeft] = useState<number>(initialSeconds);
  const [totalSeconds, setTotalSeconds] = useState<number>(initialSeconds);
  const [isRunning, setIsRunning] = useState<boolean>(false);

  // Adjustable Pomodoro timer state
  const [pomodoroMinutes, setPomodoroMinutes] = useState<number>(
    initialPomodoroMinutes
  );
  const [pomodoroSecondsLeft, setPomodoroSecondsLeft] = useState<number>(
    initialPomodoroSeconds
  );
  const [pomodoroTotalSeconds, setPomodoroTotalSeconds] = useState<number>(
    initialPomodoroSeconds
  );
  const [pomodoroRunning, setPomodoroRunning] = useState<boolean>(false);

  const [fasting, setFasting] = useState<FastingState>(() => readStoredFasting());
  const [selectedFastingTime, setSelectedFastingTime] = useState<string>(
    () => readStoredFasting().targetTimeHHMM
  );
  const [fastingRemainingSeconds, setFastingRemainingSeconds] = useState<number>(() =>
    computeFastingRemainingSeconds(readStoredFasting().targetTimestampMs)
  );

  const [compass, setCompass] = useState<DailyCompass>(() => readStoredCompass());
  const [plan, setPlan] = useState<DailyPlan>(() => readStoredPlan());
  const [notes, setNotes] = useState<ThoughtNote[]>(() => readStoredNotes());
  const [recipientEmail, setRecipientEmail] = useState<string>(() =>
    readStoredRecipientEmail()
  );
  const [ttsConfig, setTtsConfig] = useState<TtsConfig>(() =>
    readStoredTtsConfig()
  );

  // Two priority habit lists (one shown per list on main screen)
  const [priorityHabits, setPriorityHabits] = useState<PriorityHabit[]>(() =>
    readStoredPriorityHabits()
  );
  const [hourlyHabits, setHourlyHabits] = useState<HourlyHabit[]>(() =>
    readStoredHourlyHabits()
  );
  const [habitsModalOpen, setHabitsModalOpen] = useState<boolean>(false);
  const [habitsModalTab, setHabitsModalTab] = useState<HabitListTab>('priority');
  const [currentMinutesOfDay, setCurrentMinutesOfDay] = useState<number>(() =>
    getCurrentMinutesOfDay()
  );

  const [plannerEntries, setPlannerEntries] = useState<PlannerEntries>(() =>
    readStoredPlannerEntries()
  );
  const [focusTasks, setFocusTasks] = useState<FocusTaskTemplate[]>(() =>
    readStoredFocusTasks()
  );
  const [pomodoroSession, setPomodoroSession] = useState<PomodoroSession>(() =>
    readStoredPomodoroSession()
  );
  const [yearlyGoals, setYearlyGoals] = useState<YearlyGoals>(() =>
    readStoredYearlyGoals()
  );
  const [metrics, setMetrics] = useState<DashboardMetrics>(() =>
    readStoredMetrics()
  );
  const [theme, setTheme] = useState<ThemeMode>(() => readStoredTheme());
  const [sundayChecklist, setSundayChecklist] = useState<SundayChecklistItem[]>(() =>
    readStoredSundayChecklist()
  );
  const [dayReview, setDayReview] = useState<DayReviewState>(() =>
    readStoredDayReview(getLocalDateKey())
  );
  const [habitColumns, setHabitColumns] = useState<HabitColumnsState>(() =>
    readStoredHabitColumns()
  );
  const [sheetsSyncConfig, setSheetsSyncConfig] = useState<SheetsSyncConfig>(() =>
    readStoredSheetsSyncConfig()
  );
  const [dialogueRows, setDialogueRows] = useState<DialogueRow[]>(() =>
    readStoredDialogueRows()
  );
  const [scriptRows, setScriptRows] = useState<DialogueRow[]>(() =>
    readStoredScriptRows()
  );
  const [periodPlanner, setPeriodPlanner] = useState<PeriodPlannerState>(() =>
    readStoredPeriodPlanner()
  );
  const [learningObjectives, setLearningObjectives] = useState<LearningObjective[]>(() =>
    readStoredLearningObjectives()
  );
  const [recurringTasks, setRecurringTasks] = useState<RecurringTask[]>(() =>
    readStoredRecurringTasks()
  );
  const [planningTips, setPlanningTips] = useState<PlanningTip[]>(() =>
    readStoredPlanningTips()
  );
  const [planningTipsCheckedIds, setPlanningTipsCheckedIds] = useState<string[]>(() =>
    readStoredPlanningTipsCheckedIds(getLocalDateKey())
  );
  const [isRefreshingTips, setIsRefreshingTips] = useState<boolean>(false);
  const [isSavingTips, setIsSavingTips] = useState<boolean>(false);
  const [dayClosingItems, setDayClosingItems] = useState<DayClosingItem[]>(() =>
    readStoredDayClosingItems()
  );
  const [dayClosingCheckedIds, setDayClosingCheckedIds] = useState<string[]>(() =>
    readStoredDayClosingCheckedIds(getLocalDateKey())
  );
  const [isRefreshingDayClosing, setIsRefreshingDayClosing] = useState<boolean>(false);
  const [isSavingDayClosing, setIsSavingDayClosing] = useState<boolean>(false);
  const [areaTasksSyncBusy, setAreaTasksSyncBusy] = useState<boolean>(false);
  const [growthAreas, setGrowthAreas] = useState<GrowthAreaColumn[]>(() =>
    readStoredGrowthAreas()
  );
  const [calmSlider, setCalmSlider] = useState<CalmSliderState>(() =>
    readStoredCalmSlider(getLocalDateKey())
  );
  const [gamification, setGamification] = useState<GamificationState>(() =>
    readStoredGamification(getLocalDateKey())
  );
  const [settingsModalOpen, setSettingsModalOpen] = useState<boolean>(false);
  const settingsModalOpenRef = useRef<boolean>(false);
  settingsModalOpenRef.current = settingsModalOpen;
  const [emergencyModalOpen, setEmergencyModalOpen] = useState<boolean>(false);
  const [regulationState, setRegulationState] = useState<RegulationChecklistState>(() =>
    readStoredRegulationChecklist()
  );
  const [presenceModalOpen, setPresenceModalOpen] = useState<boolean>(false);
  const [presenceState, setPresenceState] = useState<PresenceState>(() =>
    readStoredPresenceState()
  );
  const [friendshipsState, setFriendshipsState] = useState<FriendshipsState>(() =>
    readStoredFriendshipsState()
  );
  const [peladitasState, setPeladitasState] = useState<PeladitasState>(() =>
    readStoredPeladitasState()
  );
  const [plannerBacklog, setPlannerBacklog] = useState<PlannerBacklogItem[]>(() =>
    mergeFocusTasksIntoBacklog(readStoredPlannerBacklog(), readStoredFocusTasks())
  );
  const unifiedFocusTasks = useMemo(
    () => deriveFocusTasksFromBacklog(plannerBacklog),
    [plannerBacklog]
  );
  const [exhibitionOpen, setExhibitionOpen] = useState<boolean>(false);
  const [exhibitionProject, setExhibitionProject] = useState<ExhibitionProjectData>(() =>
    readStoredExhibitionProject()
  );
  const [exhibitionNodePositions, setExhibitionNodePositions] = useState<
    Record<string, { x: number; y: number }>
  >(() => readStoredExhibitionNodePositions());
  const [presenceRunning, setPresenceRunning] = useState<boolean>(false);
  const [presenceElapsedSeconds, setPresenceElapsedSeconds] = useState<number>(0);
  const presenceStartMsRef = useRef<number | null>(null);
  const presenceAccumulatedMsRef = useRef<number>(0);
  const [isRefreshingEmergency, setIsRefreshingEmergency] = useState<boolean>(false);
  const [isSavingEmergency, setIsSavingEmergency] = useState<boolean>(false);
  const [isRefreshingPriorityHabits, setIsRefreshingPriorityHabits] = useState<boolean>(false);
  const [isSavingPriorityHabits, setIsSavingPriorityHabits] = useState<boolean>(false);
  const [isSheetsSyncing, setIsSheetsSyncing] = useState<boolean>(false);
  const [remoteSyncBlocked, setRemoteSyncBlocked] = useState<boolean>(false);
  const [remoteSyncError, setRemoteSyncError] = useState<string | null>(null);
  const isTodaySunday = useMemo(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('day') === 'sunday' || params.get('mode') === 'sunday') return true;
    return isSundayDate();
  }, []);

  const [openModesToken, setOpenModesToken] = useState<number>(0);
  const [pomodoroCheckInOpen, setPomodoroCheckInOpen] = useState<boolean>(false);
  const [pomodoroKind, setPomodoroKind] = useState<PomodoroSessionKind>('focus');
  const effectiveMinutesOfDay =
    getTimeOverrideMinutesFromSearch(window.location.search) ?? currentMinutesOfDay;
  const activePlannerBlock = useMemo(
    () => getActivePlannerBlock(plannerEntries, effectiveMinutesOfDay),
    [plannerEntries, effectiveMinutesOfDay]
  );
  const plannerEnergySummary = useMemo(
    () => computePlannerEnergySummary(plannerEntries),
    [plannerEntries]
  );

  const [floatingExpanded, setFloatingExpanded] = useState<boolean>(false);
  const [pipWindow, setPipWindow] = useState<DocumentPipWindowLike | null>(null);
  const pipSupported = useMemo(() => isDocumentPipSupported(), []);

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const halfwaySpokenRef = useRef<boolean>(false);
  const prevSecondsRef = useRef<number>(initialSeconds);
  const pomodoroHalfwaySpokenRef = useRef<boolean>(false);
  const pomodoroPrevSecondsRef = useRef<number>(initialPomodoroSeconds);
  const rolloverCheckedRef = useRef<boolean>(false);
  const syncInitializedRef = useRef<boolean>(false);
  const skipNextAutoPushRef = useRef<boolean>(false);
  const skipAutoPushTimerRef = useRef<number | null>(null);
  const lastSyncErrorToastMsRef = useRef<number>(0);
  const sheetsSyncConfigRef = useRef<SheetsSyncConfig>(sheetsSyncConfig);
  const isPushingRef = useRef<boolean>(false);
  const hasPendingLocalPushRef = useRef<boolean>(false);
  const isCheckingRemoteRef = useRef<boolean>(false);
  const remoteSyncReadyRef = useRef<boolean>(false);
  const lastKnownFingerprintRef = useRef<string | null>(null);
  const syncDataFingerprintRef = useRef<string>('');
  const versionCheckUnsupportedRef = useRef<boolean>(false);
  const lastSyncedRemoteISORef = useRef<string | null>(
    sheetsSyncConfig.lastRemoteUpdatedAtISO
  );
  const lastLocalEditISORef = useRef<string | null>(
    sheetsSyncConfig.lastLocalEditISO
  );
  const autoPushTimerRef = useRef<number | null>(null);

  useEffect(() => {
    sheetsSyncConfigRef.current = sheetsSyncConfig;
  }, [sheetsSyncConfig]);

  useEffect(() => {
    return () => {
      if (skipAutoPushTimerRef.current !== null) {
        window.clearTimeout(skipAutoPushTimerRef.current);
      }
      if (autoPushTimerRef.current !== null) {
        window.clearTimeout(autoPushTimerRef.current);
      }
    };
  }, []);

  const showToast = useCallback((message: string) => {
    setToastMessage(message);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
    }, 3600);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  // Keep current minute updated so the hourly habit follows the clock
  useEffect(() => {
    const id = window.setInterval(() => {
      setCurrentMinutesOfDay(getCurrentMinutesOfDay());
    }, 30000);
    return () => window.clearInterval(id);
  }, []);

  // Automatic day-rollover detection & export
  useEffect(() => {
    if (rolloverCheckedRef.current) return;
    rolloverCheckedRef.current = true;

    const todayKey = getLocalDateKey();
    let storedDate: string | null = null;
    try {
      storedDate = window.localStorage.getItem(STORAGE_KEYS.activeDate);
    } catch {
      return;
    }

    if (shouldAutoRolloverDay(storedDate, todayKey)) {
      const snapshot = {
        dateKey: storedDate!,
        compass,
        plan,
        fasting,
        priorityHabits,
        hourlyHabits,
        notes: getNotesForDateKey(notes, storedDate!),
        plannerEntries,
      };
      if (hasAnyDayActivity(snapshot)) {
        try {
          window.localStorage.removeItem(STORAGE_KEYS.pendingExport);
        } catch {
          // Ignore quota error
        }
      }

      // Archive the day's summary into Dashboard history before resetting daily checkboxes
      if (hasAnyDayActivity(snapshot) || metrics.todayPomodoros > 0 || metrics.todayBreathingCycles > 0) {
        setMetrics((prev) => ({
          ...prev,
          todayPomodoros: 0,
          todayBreathingCycles: 0,
          dailyHistory: upsertDailyHistoryEntry(prev.dailyHistory, {
            dateKey: storedDate!,
            objective: compass.objective.trim(),
            objectiveDone: compass.objectiveDone,
            priorityDone: priorityHabits.filter((h) => h.done).length,
            priorityTotal: priorityHabits.length,
            hourlyDone: hourlyHabits.filter((h) => h.done).length,
            hourlyTotal: hourlyHabits.length,
            pomodoros: prev.todayPomodoros,
            breathingCycles: prev.todayBreathingCycles,
            notesCount: getNotesForDateKey(notes, storedDate!).length,
            completedHabitIds: [
              ...priorityHabits.filter((h) => h.done).map((h) => h.id),
              ...hourlyHabits.filter((h) => h.done).map((h) => h.id),
            ],
          }),
        }));
      }

      // Softly reset daily checkboxes while preserving custom lists, notes archive, goals, metrics, email, and TTS
      setCompass(createDefaultCompass());
      setPlan({ priority: '', optional1: '', optional2: '' });
      setPlannerEntries((prev) => {
        const rolled = rolloverPlannerForNewDay(
          prev,
          recurringTasks.map((t) => t.text)
        );
        const applied = applyRecurringTasksToPlanner(
          rolled,
          recurringTasks,
          todayKey,
          generateHalfHourSlots(6, 22)
        );
        return applied.entries;
      });
      setPlannerBacklog((prev) => clearDonePlannerBacklogItems(prev));
      setFocusTasks((prev) => clearDoneFocusTasks(prev));
      try {
        window.localStorage.setItem(STORAGE_KEYS.recurringAppliedDate, todayKey);
      } catch {
        // Ignore quota error
      }
      setPomodoroSession(createEmptyPomodoroSession());
      setPomodoroCheckInOpen(false);
      setPomodoroKind('focus');
      // Keep `notes` intact across days so all saved texts stay available for .xls/.txt export.
      setFasting({ active: false, targetTimeHHMM: '12:00', targetTimestampMs: null });
      setPriorityHabits((prev) => prev.map((h) => ({ ...h, done: false })));
      setHourlyHabits((prev) => prev.map((h) => ({ ...h, done: false })));
      setSundayChecklist((prev) => prev.map((item) => ({ ...item, done: false })));
      setHabitColumns((prev) => resetHabitColumnsChecks(prev));
      setDayReview((prev) => rolloverDayReviewState(prev, todayKey));
      setGamification((prev) =>
        rolloverGamificationForNewDay(
          prev,
          todayKey,
          computeGamificationBreakdown(prev, {
            compass,
            priorityHabits,
            hourlyHabits,
            habitColumns,
          })
        )
      );
      setPlanningTipsCheckedIds([]);
      setDayClosingCheckedIds([]);
      setEnergy('normal');
      setStep(0);
      try {
        window.localStorage.setItem(
          STORAGE_KEYS.routineProgress,
          JSON.stringify({ dateKey: todayKey, step: 0, energy: 'normal' })
        );
        window.localStorage.setItem(
          STORAGE_KEYS.planningTipsChecks,
          JSON.stringify({ dateKey: todayKey, checkedIds: [] })
        );
        window.localStorage.setItem(
          STORAGE_KEYS.dayClosingChecks,
          JSON.stringify({ dateKey: todayKey, checkedIds: [] })
        );
      } catch {
        // Ignore quota error
      }
    }

    try {
      window.localStorage.setItem(STORAGE_KEYS.activeDate, todayKey);
    } catch {
      // Ignore quota error
    }
  }, [
    compass,
    plan,
    fasting,
    priorityHabits,
    hourlyHabits,
    notes,
    plannerEntries,
    recurringTasks,
    metrics.todayPomodoros,
    metrics.todayBreathingCycles,
    showToast,
  ]);

  // Persist today's morning routine progress & energy so reloading stays on the current step
  useEffect(() => {
    try {
      window.localStorage.setItem(
        STORAGE_KEYS.routineProgress,
        JSON.stringify({ dateKey: getLocalDateKey(), step, energy })
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [step, energy]);

  // Apply due recurring tasks once per day on initial open (never re-adding deleted tasks the same day)
  useEffect(() => {
    if (recurringTasks.length === 0) return;
    const todayKey = getLocalDateKey();
    let appliedDate: string | null = null;
    try {
      appliedDate = window.localStorage.getItem(STORAGE_KEYS.recurringAppliedDate);
    } catch {
      return;
    }
    if (appliedDate === todayKey) return;
    setPlannerEntries((prev) => {
      const res = applyRecurringTasksToPlanner(
        prev,
        recurringTasks,
        todayKey,
        generateHalfHourSlots(6, 22)
      );
      return res.addedCount > 0 ? res.entries : prev;
    });
    try {
      window.localStorage.setItem(STORAGE_KEYS.recurringAppliedDate, todayKey);
    } catch {
      // Ignore quota error
    }
  }, [recurringTasks]);

  // Persistence effects
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.compass, JSON.stringify(compass));
    } catch {
      // Ignore storage quota errors
    }
  }, [compass]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.plan, JSON.stringify(plan));
    } catch {
      // Ignore storage quota errors
    }
  }, [plan]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.notes, JSON.stringify(notes));
    } catch {
      // Ignore storage quota errors
    }
  }, [notes]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.fasting, JSON.stringify(fasting));
    } catch {
      // Ignore storage quota errors
    }
  }, [fasting]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.recipientEmail, recipientEmail);
    } catch {
      // Ignore storage quota errors
    }
  }, [recipientEmail]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.tts, JSON.stringify(ttsConfig));
    } catch {
      // Ignore storage quota errors
    }
  }, [ttsConfig]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        STORAGE_KEYS.priorityHabits,
        JSON.stringify(priorityHabits)
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [priorityHabits]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        STORAGE_KEYS.hourlyHabits,
        JSON.stringify(hourlyHabits)
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [hourlyHabits]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        STORAGE_KEYS.pomodoroMinutes,
        String(pomodoroMinutes)
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [pomodoroMinutes]);

  const configureTimerForStep = useCallback(
    (
      targetStep: RoutineStep,
      energyLevel: EnergyLevel,
      intensity: MovementIntensity
    ) => {
      cancelSpeech();
      halfwaySpokenRef.current = false;
      if (targetStep === 1) {
        const secs = timerOverrideSeconds ?? getDurationSeconds(180, energyLevel);
        prevSecondsRef.current = secs;
        setSecondsLeft(secs);
        setTotalSeconds(secs);
        setIsRunning(false);
      } else if (targetStep === 2) {
        const secs = timerOverrideSeconds ?? getDurationSeconds(600, energyLevel);
        prevSecondsRef.current = secs;
        setSecondsLeft(secs);
        setTotalSeconds(secs);
        setIsRunning(false);
      } else if (targetStep === 3) {
        const secs = timerOverrideSeconds ?? getMovementSeconds(intensity, energyLevel);
        prevSecondsRef.current = secs;
        setSecondsLeft(secs);
        setTotalSeconds(secs);
        setIsRunning(false);
      } else if (targetStep === 5) {
        const secs = timerOverrideSeconds ?? getDurationSeconds(300, energyLevel);
        prevSecondsRef.current = secs;
        setSecondsLeft(secs);
        setTotalSeconds(secs);
        setIsRunning(true);
      } else {
        setIsRunning(false);
      }
    },
    [timerOverrideSeconds]
  );

  // Active routine step countdown tick
  useEffect(() => {
    if (!isRunning) {
      return;
    }
    const intervalId = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setIsRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(intervalId);
  }, [isRunning]);

  // TTS halfway and completion milestones + automatic breathing cycle counter
  useEffect(() => {
    const prev = prevSecondsRef.current;
    prevSecondsRef.current = secondsLeft;

    const ended = shouldTriggerEndTts(prev, secondsLeft);
    if (ended && step === 1) {
      setMetrics((m) => ({
        ...m,
        breathingCycles: m.breathingCycles + 1,
        todayBreathingCycles: m.todayBreathingCycles + 1,
      }));
    }

    if (!ttsConfig.enabled) {
      return;
    }

    if (
      shouldTriggerHalfwayTts(
        prev,
        secondsLeft,
        totalSeconds,
        halfwaySpokenRef.current
      )
    ) {
      halfwaySpokenRef.current = true;
      const msg = ttsConfig.halfwayMessage.trim();
      if (msg) {
        speakMessageSpanish(msg);
        showToast(`Mitad del tiempo: "${msg}"`);
      }
    } else if (ended) {
      const msg = ttsConfig.endMessage.trim();
      if (msg) {
        speakMessageSpanish(msg);
        showToast(`Tiempo finalizado: "${msg}"`);
      }
    }
  }, [secondsLeft, totalSeconds, step, ttsConfig, showToast]);

  // Adjustable Pomodoro countdown tick
  useEffect(() => {
    if (!pomodoroRunning) {
      return;
    }
    const intervalId = window.setInterval(() => {
      setPomodoroSecondsLeft((prev) => {
        if (prev <= 1) {
          setPomodoroRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(intervalId);
  }, [pomodoroRunning]);

  // TTS halfway and completion milestones + automatic Pomodoro counter
  useEffect(() => {
    const prev = pomodoroPrevSecondsRef.current;
    pomodoroPrevSecondsRef.current = pomodoroSecondsLeft;

    const ended = shouldTriggerEndTts(prev, pomodoroSecondsLeft);
    if (ended) {
      setPomodoroCheckInOpen(true);
      if (pomodoroKind !== 'walk') {
        setMetrics((m) => ({
          ...m,
          pomodoroCount: m.pomodoroCount + 1,
          todayPomodoros: m.todayPomodoros + 1,
        }));
        setGamification((g) => recordPomodoroCompleted(g));
      }
    }

    if (!ttsConfig.enabled) {
      return;
    }

    if (
      shouldTriggerHalfwayTts(
        prev,
        pomodoroSecondsLeft,
        pomodoroTotalSeconds,
        pomodoroHalfwaySpokenRef.current
      )
    ) {
      pomodoroHalfwaySpokenRef.current = true;
      const msg = ttsConfig.halfwayMessage.trim();
      if (msg) {
        speakMessageSpanish(msg);
        showToast(`Pomodoro (mitad): "${msg}"`);
      }
    } else if (ended) {
      const msg =
        pomodoroKind === 'walk'
          ? 'Caminata lista. ¿Cómo te sientes?'
          : ttsConfig.endMessage.trim();
      if (msg) {
        speakMessageSpanish(msg);
        showToast(
          pomodoroKind === 'walk'
            ? msg
            : `Pomodoro finalizado: "${msg}"`
        );
      }
    }
  }, [
    pomodoroSecondsLeft,
    pomodoroTotalSeconds,
    pomodoroKind,
    ttsConfig,
    showToast,
  ]);

  // Background fasting countdown tick
  useEffect(() => {
    if (!fasting.active || !fasting.targetTimestampMs) {
      setFastingRemainingSeconds(0);
      return;
    }
    const updateRemaining = () => {
      setFastingRemainingSeconds(
        computeFastingRemainingSeconds(fasting.targetTimestampMs)
      );
    };
    updateRemaining();
    const intervalId = window.setInterval(updateRemaining, 1000);
    return () => window.clearInterval(intervalId);
  }, [fasting.active, fasting.targetTimestampMs]);

  const goToStep = useCallback(
    (nextStep: RoutineStep) => {
      setToastMessage(null);
      if (nextStep === 5) {
        setPlan((prev) =>
          prev.priority.trim() === '' && compass.objective.trim() !== ''
            ? { ...prev, priority: compass.objective.trim() }
            : prev
        );
      }
      configureTimerForStep(nextStep, energy, movementIntensity);
      setStep(nextStep);
    },
    [compass.objective, configureTimerForStep, energy, movementIntensity]
  );

  useEffect(() => {
    try {
      window.localStorage.setItem(
        STORAGE_KEYS.dayPlanner,
        JSON.stringify(plannerEntries)
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [plannerEntries]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        STORAGE_KEYS.focusTasks,
        JSON.stringify(unifiedFocusTasks)
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [unifiedFocusTasks]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        STORAGE_KEYS.sundayChecklist,
        JSON.stringify(sundayChecklist)
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [sundayChecklist]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        STORAGE_KEYS.dayReview,
        JSON.stringify(dayReview)
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [dayReview]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        STORAGE_KEYS.habitColumns,
        JSON.stringify(habitColumns)
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [habitColumns]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        STORAGE_KEYS.pomodoroSession,
        JSON.stringify(pomodoroSession)
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [pomodoroSession]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        STORAGE_KEYS.yearlyGoals,
        JSON.stringify(yearlyGoals)
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [yearlyGoals]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.metrics, JSON.stringify(metrics));
    } catch {
      // Ignore storage quota errors
    }
  }, [metrics]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    try {
      window.localStorage.setItem(STORAGE_KEYS.theme, theme);
    } catch {
      // Ignore storage quota errors
    }
  }, [theme]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        STORAGE_KEYS.sheetsSync,
        JSON.stringify(sheetsSyncConfig)
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [sheetsSyncConfig]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        STORAGE_KEYS.regulationChecklist,
        JSON.stringify(regulationState)
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [regulationState]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        STORAGE_KEYS.presence,
        JSON.stringify(presenceState)
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [presenceState]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        STORAGE_KEYS.friendships,
        JSON.stringify(friendshipsState)
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [friendshipsState]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        STORAGE_KEYS.peladitas,
        JSON.stringify(peladitasState)
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [peladitasState]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        PLANNER_BACKLOG_STORAGE_KEY,
        JSON.stringify(plannerBacklog)
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [plannerBacklog]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        EXHIBITION_PROJECT_STORAGE_KEY,
        JSON.stringify(exhibitionProject)
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [exhibitionProject]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        EXHIBITION_NODES_STORAGE_KEY,
        JSON.stringify(exhibitionNodePositions)
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [exhibitionNodePositions]);

  useEffect(() => {
    if (!presenceRunning) return;
    const tick = () => {
      const start = presenceStartMsRef.current;
      if (start === null) return;
      const totalMs = presenceAccumulatedMsRef.current + Math.max(0, Date.now() - start);
      setPresenceElapsedSeconds(Math.floor(totalMs / 1000));
    };
    tick();
    const id = window.setInterval(tick, 250);
    return () => window.clearInterval(id);
  }, [presenceRunning]);

  const handleStartPresence = useCallback(() => {
    if (presenceRunning) return;
    presenceStartMsRef.current = Date.now();
    setPresenceRunning(true);
  }, [presenceRunning]);

  const handleStopPresence = useCallback((): number => {
    const start = presenceStartMsRef.current;
    const extraMs = start !== null ? Math.max(0, Date.now() - start) : 0;
    const totalMs = presenceAccumulatedMsRef.current + extraMs;
    presenceAccumulatedMsRef.current = totalMs;
    presenceStartMsRef.current = null;
    const capturedSeconds = Math.floor(totalMs / 1000);
    setPresenceElapsedSeconds(capturedSeconds);
    setPresenceRunning(false);
    return capturedSeconds;
  }, []);

  const handleResetPresenceTimer = useCallback(() => {
    presenceStartMsRef.current = null;
    presenceAccumulatedMsRef.current = 0;
    setPresenceElapsedSeconds(0);
    setPresenceRunning(false);
  }, []);

  // 1-tap iPhone / Mac setup via #ancla_sync=... URL hash (never sent to HTTP servers)
  useEffect(() => {
    const parsed = parseShareableSyncHash(window.location.hash);
    if (!parsed) return;
    window.history.replaceState(
      null,
      '',
      `${window.location.pathname}${window.location.search}`
    );
    if (autoPushTimerRef.current !== null) {
      window.clearTimeout(autoPushTimerRef.current);
      autoPushTimerRef.current = null;
    }
    remoteSyncReadyRef.current = false;
    versionCheckUnsupportedRef.current = false;
    hasPendingLocalPushRef.current = false;
    lastSyncedRemoteISORef.current = null;
    lastLocalEditISORef.current = null;
    setRemoteSyncBlocked(false);
    setRemoteSyncError(null);
    setSheetsSyncConfig((prev) => ({
      ...prev,
      endpointUrl: parsed.endpointUrl,
      token: parsed.token,
      sheetUrl: parsed.sheetUrl ?? prev.sheetUrl ?? '',
      autoPushEnabled: true,
      autoPullEnabled: false,
      lastRemoteUpdatedAtISO: null,
      lastLocalEditISO: null,
    }));
    showToast('Google Sheets vinculado. Usa «Traer desde Sheets» si quieres traer datos de otro dispositivo.');
  }, [showToast]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        STORAGE_KEYS.dialogueTable,
        JSON.stringify(dialogueRows)
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [dialogueRows]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        STORAGE_KEYS.scriptTable,
        JSON.stringify(scriptRows)
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [scriptRows]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        STORAGE_KEYS.periodPlanner,
        JSON.stringify(periodPlanner)
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [periodPlanner]);

  // Automatically pull new/updated tasks & daily objective scheduled for today
  // from Matriz mensual / Calendario / Semanal into "Para hoy" (preserving tags).
  const lastSyncedTodaySigRef = useRef<string>('');
  useEffect(() => {
    const todayKey = getLocalDateKey();
    const scheduled = collectTasksForDate(periodPlanner, todayKey);
    const sig = JSON.stringify({
      todayKey,
      items: scheduled.map((i) => ({ text: i.text.toLowerCase(), mode: i.mode ?? '' })),
    });
    if (sig === lastSyncedTodaySigRef.current) return;
    lastSyncedTodaySigRef.current = sig;
    if (scheduled.length === 0) return;

    setPlannerEntries((prev) => {
      const res = syncScheduledTasksIntoToday(prev, scheduled);
      return res.addedCount > 0 ? res.entries : prev;
    });
  }, [periodPlanner]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        STORAGE_KEYS.learningObjectives,
        JSON.stringify(learningObjectives)
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [learningObjectives]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        STORAGE_KEYS.recurringTasks,
        JSON.stringify(recurringTasks)
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [recurringTasks]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        STORAGE_KEYS.planningTips,
        JSON.stringify(planningTips)
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [planningTips]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        STORAGE_KEYS.planningTipsChecks,
        JSON.stringify({
          dateKey: getLocalDateKey(),
          checkedIds: planningTipsCheckedIds,
        })
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [planningTipsCheckedIds]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        STORAGE_KEYS.dayClosingItems,
        JSON.stringify(dayClosingItems)
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [dayClosingItems]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        STORAGE_KEYS.dayClosingChecks,
        JSON.stringify({
          dateKey: getLocalDateKey(),
          checkedIds: dayClosingCheckedIds,
        })
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [dayClosingCheckedIds]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        STORAGE_KEYS.growthAreas,
        JSON.stringify(growthAreas)
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [growthAreas]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        STORAGE_KEYS.calmSlider,
        JSON.stringify(calmSlider)
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [calmSlider]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        STORAGE_KEYS.gamification,
        JSON.stringify(gamification)
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [gamification]);

  const gamificationBreakdown = useMemo(
    () =>
      computeGamificationBreakdown(gamification, {
        compass,
        priorityHabits,
        hourlyHabits,
        habitColumns,
      }),
    [gamification, compass, priorityHabits, hourlyHabits, habitColumns]
  );

  const buildCurrentSyncSnapshot = useCallback((): AnclaSyncSnapshot => {
    return {
      version: 1,
      updatedAtISO: new Date().toISOString(),
      activeDate: getLocalDateKey(),
      theme,
      recipientEmail,
      pomodoroMinutes,
      compass,
      plan,
      ttsConfig,
      priorityHabits,
      hourlyHabits,
      notes,
      plannerEntries,
      yearlyGoals,
      metrics,
      sundayChecklist,
      dayReview,
      habitColumns,
      dialogueRows,
      scriptRows,
      periodPlanner,
      learningObjectives,
      recurringTasks,
      focusTasks: unifiedFocusTasks,
      planningTips,
      planningTipsChecks: {
        dateKey: getLocalDateKey(),
        checkedIds: planningTipsCheckedIds,
      },
      dayClosingItems,
      dayClosingChecks: {
        dateKey: getLocalDateKey(),
        checkedIds: dayClosingCheckedIds,
      },
      gamification,
      growthAreas,
      regulationChecklist: finalizeRegulationState(regulationState),
      presenceState: finalizePresenceChecklist(presenceState),
      friendshipsState: finalizeFriendshipsState(friendshipsState),
      peladitasState: finalizePeladitasState(peladitasState),
      plannerBacklog: finalizePlannerBacklog(plannerBacklog),
      exhibitionNotebook: exhibitionProject,
      exhibitionNodePositions,
    };
  }, [
    theme,
    recipientEmail,
    pomodoroMinutes,
    compass,
    plan,
    ttsConfig,
    priorityHabits,
    hourlyHabits,
    notes,
    plannerEntries,
    yearlyGoals,
    metrics,
    sundayChecklist,
    dayReview,
    habitColumns,
    dialogueRows,
    scriptRows,
    periodPlanner,
    learningObjectives,
    recurringTasks,
    unifiedFocusTasks,
    planningTips,
    planningTipsCheckedIds,
    dayClosingItems,
    dayClosingCheckedIds,
    gamification,
    growthAreas,
    regulationState,
    presenceState,
    friendshipsState,
    peladitasState,
    plannerBacklog,
    exhibitionProject,
    exhibitionNodePositions,
  ]);

  const syncDataFingerprint = useMemo(
    () =>
      JSON.stringify({
        theme,
        recipientEmail,
        pomodoroMinutes,
        compass,
        plan,
        ttsConfig,
        priorityHabits,
        hourlyHabits,
        notes,
        plannerEntries,
        yearlyGoals,
        metrics,
        sundayChecklist,
        dayReview,
        habitColumns,
        dialogueRows,
        scriptRows,
        periodPlanner,
        learningObjectives,
        recurringTasks,
        focusTasks: unifiedFocusTasks,
        planningTips,
        planningTipsCheckedIds,
        dayClosingItems,
        dayClosingCheckedIds,
        gamification,
        growthAreas,
        presenceState: finalizePresenceChecklist(presenceState),
        friendshipsState: finalizeFriendshipsState(friendshipsState),
        peladitasState: finalizePeladitasState(peladitasState),
        plannerBacklog: finalizePlannerBacklog(plannerBacklog),
        exhibitionNotebook: exhibitionProject,
        exhibitionNodePositions,
      }),
    [
      theme,
      recipientEmail,
      pomodoroMinutes,
      compass,
      plan,
      ttsConfig,
      priorityHabits,
      hourlyHabits,
      notes,
      plannerEntries,
      yearlyGoals,
      metrics,
      sundayChecklist,
      dayReview,
      habitColumns,
      dialogueRows,
      scriptRows,
      periodPlanner,
      learningObjectives,
      recurringTasks,
      unifiedFocusTasks,
      planningTips,
      planningTipsCheckedIds,
      dayClosingItems,
      dayClosingCheckedIds,
      gamification,
      growthAreas,
      presenceState,
      friendshipsState,
      peladitasState,
      plannerBacklog,
      exhibitionProject,
      exhibitionNodePositions,
    ]
  );

  syncDataFingerprintRef.current = syncDataFingerprint;

  const applyRemoteSnapshot = useCallback(
    (snap: AnclaSyncSnapshot) => {
      skipNextAutoPushRef.current = true;
      if (skipAutoPushTimerRef.current !== null) {
        window.clearTimeout(skipAutoPushTimerRef.current);
      }
      // Fallback clear in case the pulled snapshot is identical and fingerprint doesn't re-run
      skipAutoPushTimerRef.current = window.setTimeout(() => {
        skipNextAutoPushRef.current = false;
        skipAutoPushTimerRef.current = null;
      }, 500);
      setTheme(snap.theme);
      setRecipientEmail(snap.recipientEmail);
      setPomodoroMinutes(snap.pomodoroMinutes);
      setPomodoroSecondsLeft(snap.pomodoroMinutes * 60);
      setPomodoroTotalSeconds(snap.pomodoroMinutes * 60);
      setCompass(snap.compass);
      setPlan(snap.plan);
      setTtsConfig(snap.ttsConfig);
      if (snap.priorityHabits.length > 0) setPriorityHabits(snap.priorityHabits);
      if (snap.hourlyHabits.length > 0) setHourlyHabits(snap.hourlyHabits);
      setNotes(snap.notes);
      setPlannerEntries(snap.plannerEntries);
      setYearlyGoals(snap.yearlyGoals);
      setMetrics(snap.metrics);
      if (snap.sundayChecklist.length > 0) {
        setSundayChecklist(snap.sundayChecklist);
      }
      setDayReview(snap.dayReview);
      setHabitColumns(snap.habitColumns);
      if (snap.dialogueRows) setDialogueRows(snap.dialogueRows);
      if (snap.scriptRows) setScriptRows(snap.scriptRows);
      if (snap.periodPlanner) setPeriodPlanner(snap.periodPlanner);
      if (snap.learningObjectives) setLearningObjectives(snap.learningObjectives);
      if (snap.recurringTasks) setRecurringTasks(snap.recurringTasks);
      if (snap.focusTasks) setFocusTasks(snap.focusTasks);
      if (snap.planningTips) setPlanningTips(snap.planningTips);
      if (snap.planningTipsChecks) {
        setPlanningTipsCheckedIds(snap.planningTipsChecks.checkedIds);
      }
      if (snap.dayClosingItems) setDayClosingItems(snap.dayClosingItems);
      if (snap.dayClosingChecks) {
        setDayClosingCheckedIds(snap.dayClosingChecks.checkedIds);
      }
      if (snap.gamification) {
        setGamification(snap.gamification);
      }
      if (snap.growthAreas) {
        setGrowthAreas(snap.growthAreas);
      }
      if (snap.regulationChecklist) {
        setRegulationState(snap.regulationChecklist);
      }
      if (snap.presenceState) {
        setPresenceState(snap.presenceState);
      }
      if (snap.friendshipsState) {
        setFriendshipsState(snap.friendshipsState);
      }
      if (snap.peladitasState) {
        setPeladitasState(snap.peladitasState);
      }
      if (snap.plannerBacklog || snap.focusTasks) {
        setPlannerBacklog((prev) =>
          mergeFocusTasksIntoBacklog(
            snap.plannerBacklog ?? prev,
            snap.focusTasks ?? []
          )
        );
      }
      if (snap.exhibitionNotebook) {
        setExhibitionProject(snap.exhibitionNotebook);
      }
      if (snap.exhibitionNodePositions) {
        setExhibitionNodePositions(snap.exhibitionNodePositions);
      }
    },
    []
  );

  const handlePlaceTaskInPlannerSlot = useCallback(
    (
      targetSlotKey: string,
      payload: ExternalPlannerDragPayload,
      orderedSlots: string[]
    ) => {
      const formatSlotLabel = (key: string) => {
        if (key === PLANNER_TODAY_KEY || key.startsWith('hoy_')) return 'Para hoy';
        if (key.startsWith('ayer_')) return 'De ayer';
        if (key === PLANNER_TOMORROW_KEY) return 'Mañana';
        return formatTime12Hour(key);
      };

      const res = placeExternalTaskInPlannerSlot(
        plannerEntries,
        targetSlotKey,
        { text: payload.text, mode: payload.mode },
        orderedSlots
      );
      setPlannerEntries(res.entries);

      if (payload.source === 'custom') {
        setPlannerBacklog((prev) => removePlannerBacklogItem(prev, payload.id));
      }

      const targetLabel = formatSlotLabel(res.placedKey);
      if (res.displacedToKey) {
        showToast(
          `Agregada a ${targetLabel}. Lo anterior pasó a ${formatSlotLabel(res.displacedToKey)}.`
        );
      } else {
        showToast(`Agregada a ${targetLabel}.`);
      }
    },
    [plannerEntries, showToast]
  );

  const handleQuickSendBacklogToPlanner = useCallback(
    (payload: ExternalPlannerDragPayload) => {
      const halfHourSlots = generateHalfHourSlots(6, 22);
      const todayKeys = getTodayPlannerKeys(plannerEntries);
      const yesterdayKeys = getYesterdayPlannerKeys(plannerEntries);
      const orderedSlots = [
        ...todayKeys,
        ...halfHourSlots,
        ...yesterdayKeys,
        PLANNER_TOMORROW_KEY,
      ];
      const firstEmpty =
        halfHourSlots.find((slot) => !plannerEntries[slot]?.text?.trim()) ??
        PLANNER_TODAY_KEY;
      handlePlaceTaskInPlannerSlot(firstEmpty, payload, orderedSlots);
    },
    [plannerEntries, handlePlaceTaskInPlannerSlot]
  );

  const handlePromoteYesterdayToToday = useCallback(
    (yesterdayKey: string) => {
      const halfHourSlots = generateHalfHourSlots(6, 22);
      const todayKeys = getTodayPlannerKeys(plannerEntries);
      const yesterdayKeys = getYesterdayPlannerKeys(plannerEntries);
      const orderedKeys = [
        ...todayKeys,
        ...halfHourSlots,
        ...yesterdayKeys,
        PLANNER_TOMORROW_KEY,
      ];
      const targetKey =
        !plannerEntries[PLANNER_TODAY_KEY]?.text?.trim()
          ? PLANNER_TODAY_KEY
          : (halfHourSlots.find((slot) => !plannerEntries[slot]?.text?.trim()) ??
            PLANNER_TODAY_KEY);
      setPlannerEntries((prev) =>
        reorderPlannerRows(prev, orderedKeys, yesterdayKey, targetKey)
      );
      showToast(
        targetKey === PLANNER_TODAY_KEY
          ? 'Pendiente traído a «Para hoy».'
          : `Pendiente movido a ${formatTime12Hour(targetKey)}.`
      );
    },
    [plannerEntries, showToast]
  );

  const scheduleAutoPush = useCallback(
    (delayMs: number) => {
      if (autoPushTimerRef.current !== null) {
        window.clearTimeout(autoPushTimerRef.current);
      }
      autoPushTimerRef.current = window.setTimeout(async () => {
        autoPushTimerRef.current = null;
        const cfg = sheetsSyncConfigRef.current;
        if (!cfg.autoPushEnabled || !isSheetsSyncConfigured(cfg)) {
          hasPendingLocalPushRef.current = false;
          return;
        }
        // Pull-first lock: never auto-push while remote check is running or hasn't succeeded yet
        if (isCheckingRemoteRef.current) {
          scheduleAutoPush(1000);
          return;
        }
        if (
          !canAutoPush({
            isConfigured: isSheetsSyncConfigured(cfg),
            autoPushEnabled: cfg.autoPushEnabled,
            autoPullEnabled: cfg.autoPullEnabled,
            remoteSyncReady: remoteSyncReadyRef.current,
            isCheckingRemote: isCheckingRemoteRef.current,
            hasRealLocalEdit: hasPendingLocalPushRef.current,
          })
        ) {
          return;
        }
        const editISO = lastLocalEditISORef.current ?? new Date().toISOString();
        const snapshot = { ...buildCurrentSyncSnapshot(), updatedAtISO: editISO };
        isPushingRef.current = true;
        setIsSheetsSyncing(true);
        const res = await pushSnapshotToSheets(cfg, snapshot);
        isPushingRef.current = false;
        setIsSheetsSyncing(false);
        if (res.ok) {
          const confirmedISO = res.updatedAtISO ?? editISO;
          // Only clear pending flag if user didn't make a newer edit while pushing
          if (lastLocalEditISORef.current === editISO) {
            hasPendingLocalPushRef.current = false;
          }
          lastSyncedRemoteISORef.current = confirmedISO;
          setSheetsSyncConfig((prev) => ({
            ...prev,
            lastPushISO: confirmedISO,
            lastRemoteUpdatedAtISO: confirmedISO,
            lastLocalEditISO: lastLocalEditISORef.current ?? confirmedISO,
            ...(res.spreadsheetUrl ? { sheetUrl: res.spreadsheetUrl } : {}),
          }));
        } else {
          const now = Date.now();
          if (now - lastSyncErrorToastMsRef.current > 20000) {
            lastSyncErrorToastMsRef.current = now;
            showToast(`Google Sheets: ${res.message}`);
          }
        }
      }, delayMs);
    },
    [buildCurrentSyncSnapshot, showToast]
  );

  // Automatic push to Google Sheets ONLY on genuine local data edits (never on credential changes).
  useEffect(() => {
    if (!syncInitializedRef.current) {
      syncInitializedRef.current = true;
      lastKnownFingerprintRef.current = syncDataFingerprint;
      return;
    }
    if (syncDataFingerprint === lastKnownFingerprintRef.current) {
      return;
    }
    lastKnownFingerprintRef.current = syncDataFingerprint;

    if (skipNextAutoPushRef.current) {
      skipNextAutoPushRef.current = false;
      if (skipAutoPushTimerRef.current !== null) {
        window.clearTimeout(skipAutoPushTimerRef.current);
        skipAutoPushTimerRef.current = null;
      }
      return;
    }
    const cfg = sheetsSyncConfigRef.current;
    if (!cfg.autoPushEnabled || !isSheetsSyncConfigured(cfg)) {
      return;
    }
    // Pull-first guard: before this device has verified the remote sheet at least once,
    // never mark local state as pending push (otherwise fresh devices overwrite the cloud).
    if (
      cfg.autoPullEnabled &&
      !remoteSyncReadyRef.current &&
      lastSyncedRemoteISORef.current === null
    ) {
      return;
    }

    lastLocalEditISORef.current = new Date().toISOString();
    hasPendingLocalPushRef.current = true;
    scheduleAutoPush(1500);
  }, [syncDataFingerprint, scheduleAutoPush]);

  const checkAndPullIfNewer = useCallback(
    async (options?: { showToastOnUpdate?: boolean; showToastOnError?: boolean }) => {
      const cfg = sheetsSyncConfigRef.current;
      if (!cfg.autoPullEnabled || !isSheetsSyncConfigured(cfg)) return;
      if (isCheckingRemoteRef.current || isPushingRef.current) return;

      const isFirstDeviceSync = lastSyncedRemoteISORef.current === null;
      if (hasPendingLocalPushRef.current && !isFirstDeviceSync) {
        return;
      }

      isCheckingRemoteRef.current = true;
      if (isFirstDeviceSync) {
        setIsSheetsSyncing(true);
      }
      try {
        let shouldFetchFull = true;
        let remoteVersionISO: string | null = null;

        if (!versionCheckUnsupportedRef.current) {
          const ver = await checkSheetsVersion(cfg);
          if (ver.unsupported) {
            versionCheckUnsupportedRef.current = true;
          } else if (ver.ok) {
            if (ver.spreadsheetUrl && ver.spreadsheetUrl !== cfg.sheetUrl) {
              setSheetsSyncConfig((prev) => ({
                ...prev,
                sheetUrl: ver.spreadsheetUrl,
              }));
            }
            if (ver.empty) {
              // Sheet is genuinely blank: safe to unlock auto-push for future edits
              remoteSyncReadyRef.current = true;
              setRemoteSyncBlocked(false);
              setRemoteSyncError(null);
              return;
            }
            remoteVersionISO = ver.updatedAtISO ?? null;
            shouldFetchFull = shouldApplyRemoteSnapshot({
              remoteUpdatedAtISO: remoteVersionISO,
              lastSyncedRemoteISO: lastSyncedRemoteISORef.current,
              lastLocalEditISO: lastLocalEditISORef.current,
              hasPendingLocalPush: isFirstDeviceSync ? false : hasPendingLocalPushRef.current,
              isPushing: isPushingRef.current,
              isFirstDeviceSync,
            });
          } else {
            // Network/CORS/server error: keep auto-push locked so we never wipe the cloud
            const reason =
              ver.message?.trim() || 'No se pudo comprobar la hoja.';
            if (!remoteSyncReadyRef.current) {
              setRemoteSyncBlocked(true);
              setRemoteSyncError(reason);
            }
            if ((options?.showToastOnError || isFirstDeviceSync) && !settingsModalOpenRef.current) {
              const now = Date.now();
              if (now - lastSyncErrorToastMsRef.current > 20000) {
                lastSyncErrorToastMsRef.current = now;
                showToast(
                  `Google Sheets: ${reason} (subida en pausa para proteger tu hoja).`
                );
              }
            }
            return;
          }
        }

        if (!shouldFetchFull) {
          remoteSyncReadyRef.current = true;
          setRemoteSyncBlocked(false);
          setRemoteSyncError(null);
          return;
        }

        const todayKey = getLocalDateKey();
        const res = await pullSnapshotFromSheets(cfg, todayKey);
        if (!res.ok) {
          if (res.empty) {
            // Confirmed genuinely empty sheet on legacy script
            remoteSyncReadyRef.current = true;
            setRemoteSyncBlocked(false);
            setRemoteSyncError(null);
            return;
          }
          const reason =
            res.message?.trim() || 'No se pudo leer la hoja.';
          if (!remoteSyncReadyRef.current) {
            setRemoteSyncBlocked(true);
            setRemoteSyncError(reason);
          }
          if ((options?.showToastOnError || isFirstDeviceSync) && !settingsModalOpenRef.current) {
            const now = Date.now();
            if (now - lastSyncErrorToastMsRef.current > 20000) {
              lastSyncErrorToastMsRef.current = now;
              showToast(
                `Google Sheets: ${reason} (subida en pausa para proteger tu hoja).`
              );
            }
          }
          return;
        }
        if (!res.snapshot) {
          return;
        }

        const resolvedRemoteISO =
          res.updatedAtISO ?? res.snapshot.updatedAtISO ?? remoteVersionISO;
        if (
          !shouldApplyRemoteSnapshot({
            remoteUpdatedAtISO: resolvedRemoteISO,
            lastSyncedRemoteISO: lastSyncedRemoteISORef.current,
            lastLocalEditISO: lastLocalEditISORef.current,
            hasPendingLocalPush: isFirstDeviceSync ? false : hasPendingLocalPushRef.current,
            isPushing: isPushingRef.current,
            isFirstDeviceSync,
          })
        ) {
          remoteSyncReadyRef.current = true;
          setRemoteSyncBlocked(false);
          setRemoteSyncError(null);
          return;
        }

        hasPendingLocalPushRef.current = false;
        if (isFirstDeviceSync) {
          lastLocalEditISORef.current = null;
        }
        applyRemoteSnapshot(res.snapshot);
        lastSyncedRemoteISORef.current = resolvedRemoteISO;
        remoteSyncReadyRef.current = true;
        setRemoteSyncBlocked(false);
        setRemoteSyncError(null);
        setSheetsSyncConfig((prev) => ({
          ...prev,
          lastPullISO: new Date().toISOString(),
          lastRemoteUpdatedAtISO: resolvedRemoteISO,
          ...(isFirstDeviceSync ? { lastLocalEditISO: null } : {}),
          ...(res.spreadsheetUrl ? { sheetUrl: res.spreadsheetUrl } : {}),
        }));
        if (options?.showToastOnUpdate) {
          showToast('Actualizado desde Google Sheets.');
        }
      } finally {
        isCheckingRemoteRef.current = false;
        if (isFirstDeviceSync) {
          setIsSheetsSyncing(false);
        }
      }
    },
    [applyRemoteSnapshot, showToast]
  );

  // Near real-time auto-pull: on open, on tab focus/visibility return, and every 12s while visible.
  useEffect(() => {
    if (
      !sheetsSyncConfig.autoPullEnabled ||
      !isSheetsSyncConfigured(sheetsSyncConfig)
    ) {
      setRemoteSyncBlocked(false);
      setRemoteSyncError(null);
      return;
    }

    // Immediate pull-first check on open / after connecting a device
    void checkAndPullIfNewer({ showToastOnUpdate: true, showToastOnError: true });

    const onVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        void checkAndPullIfNewer({ showToastOnUpdate: true });
      }
    };

    const intervalId = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void checkAndPullIfNewer({ showToastOnUpdate: false });
      }
    }, 12000);

    window.addEventListener('focus', onVisibilityOrFocus);
    document.addEventListener('visibilitychange', onVisibilityOrFocus);

    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener('focus', onVisibilityOrFocus);
      document.removeEventListener('visibilitychange', onVisibilityOrFocus);
    };
  }, [
    sheetsSyncConfig.autoPullEnabled,
    sheetsSyncConfig.endpointUrl,
    sheetsSyncConfig.token,
    checkAndPullIfNewer,
  ]);

  const handlePushToSheetsNow = useCallback(
    async (overrideConfig?: SheetsSyncConfig) => {
      const target = overrideConfig ?? sheetsSyncConfig;
      const pushISO = new Date().toISOString();
      lastLocalEditISORef.current = pushISO;
      isPushingRef.current = true;
      setIsSheetsSyncing(true);
      const res = await pushSnapshotToSheets(target, {
        ...buildCurrentSyncSnapshot(),
        updatedAtISO: pushISO,
      });
      isPushingRef.current = false;
      setIsSheetsSyncing(false);
      if (res.ok) {
        const confirmedISO = res.updatedAtISO ?? pushISO;
        hasPendingLocalPushRef.current = false;
        lastSyncedRemoteISORef.current = confirmedISO;
        remoteSyncReadyRef.current = true;
        setRemoteSyncBlocked(false);
        setRemoteSyncError(null);
        setSheetsSyncConfig((prev) => ({
          ...prev,
          ...target,
          lastPushISO: confirmedISO,
          lastRemoteUpdatedAtISO: confirmedISO,
          lastLocalEditISO: confirmedISO,
          ...(res.spreadsheetUrl ? { sheetUrl: res.spreadsheetUrl } : {}),
        }));
      }
      return { ok: res.ok, message: res.message };
    },
    [sheetsSyncConfig, buildCurrentSyncSnapshot]
  );

  const handlePullFromSheetsNow = useCallback(
    async (overrideConfig?: SheetsSyncConfig) => {
      const target = overrideConfig ?? sheetsSyncConfig;
      const todayKey = getLocalDateKey();
      setIsSheetsSyncing(true);
      const res = await pullSnapshotFromSheets(target, todayKey);
      setIsSheetsSyncing(false);
      if (!res.ok) {
        if (res.empty) {
          remoteSyncReadyRef.current = true;
          setRemoteSyncBlocked(false);
          setRemoteSyncError(null);
        }
        return { ok: false, message: res.message };
      }
      if (!res.snapshot) {
        return { ok: false, message: res.message };
      }

      const resolvedISO = res.updatedAtISO ?? res.snapshot.updatedAtISO;
      hasPendingLocalPushRef.current = false;
      lastSyncedRemoteISORef.current = resolvedISO;
      lastLocalEditISORef.current = null;
      remoteSyncReadyRef.current = true;
      setRemoteSyncBlocked(false);
      setRemoteSyncError(null);
      applyRemoteSnapshot(res.snapshot);
      setSheetsSyncConfig((prev) => ({
        ...prev,
        ...target,
        lastPullISO: new Date().toISOString(),
        lastRemoteUpdatedAtISO: resolvedISO,
        lastLocalEditISO: null,
        ...(res.spreadsheetUrl ? { sheetUrl: res.spreadsheetUrl } : {}),
      }));
      showToast('Datos cargados desde Google Sheets.');
      return { ok: true, message: 'Datos cargados desde Google Sheets.' };
    },
    [sheetsSyncConfig, applyRemoteSnapshot, showToast]
  );

  const handleRefreshTipsFromSheets = useCallback(async () => {
    setIsRefreshingTips(true);
    const res = await pullTipsFromSheets(sheetsSyncConfig);
    setIsRefreshingTips(false);
    if (res.ok && res.tips) {
      skipNextAutoPushRef.current = true;
      setPlanningTips(res.tips);
      if (res.spreadsheetUrl) {
        setSheetsSyncConfig((prev) => ({ ...prev, sheetUrl: res.spreadsheetUrl }));
      }
    }
    showToast(res.message);
  }, [sheetsSyncConfig, showToast]);

  const handleTogglePlanningTip = useCallback((tipId: string) => {
    setPlanningTipsCheckedIds((prev) => togglePlanningTipCheck(prev, tipId));
  }, []);

  const handleSavePlanningTips = useCallback(
    async (nextTips: PlanningTip[]) => {
      const clean = sanitizePlanningTips(nextTips);
      const nextCheckedIds = planningTipsCheckedIds.filter((id) =>
        clean.some((tip) => tip.id === id)
      );
      setPlanningTips(clean);
      setPlanningTipsCheckedIds(nextCheckedIds);
      if (!isSheetsSyncConfigured(sheetsSyncConfig)) {
        showToast('Checklist actualizado y guardado en este navegador.');
        return;
      }
      setIsSavingTips(true);
      const res = await saveTipsToSheets(sheetsSyncConfig, clean, {
        dateKey: getLocalDateKey(),
        checkedIds: nextCheckedIds,
      });
      setIsSavingTips(false);
      if (res.ok && res.tips) {
        skipNextAutoPushRef.current = true;
        setPlanningTips(res.tips);
        if (res.spreadsheetUrl) {
          setSheetsSyncConfig((prev) => ({ ...prev, sheetUrl: res.spreadsheetUrl }));
        }
      }
      showToast(res.message);
    },
    [sheetsSyncConfig, planningTipsCheckedIds, showToast]
  );

  const handleRefreshDayClosingFromSheets = useCallback(async () => {
    setIsRefreshingDayClosing(true);
    const res = await pullDayClosingFromSheets(sheetsSyncConfig);
    setIsRefreshingDayClosing(false);
    if (res.ok && res.items) {
      skipNextAutoPushRef.current = true;
      setDayClosingItems(res.items);
      if (res.spreadsheetUrl) {
        setSheetsSyncConfig((prev) => ({ ...prev, sheetUrl: res.spreadsheetUrl }));
      }
    }
    showToast(res.message);
  }, [sheetsSyncConfig, showToast]);

  const handleToggleDayClosingItem = useCallback((itemId: string) => {
    setDayClosingCheckedIds((prev) => toggleDayClosingCheck(prev, itemId));
  }, []);

  const handleSaveDayClosingItems = useCallback(
    async (nextItems: DayClosingItem[]) => {
      const clean = sanitizeDayClosingItems(nextItems);
      const nextCheckedIds = dayClosingCheckedIds.filter((id) =>
        clean.some((item) => item.id === id)
      );
      setDayClosingItems(clean);
      setDayClosingCheckedIds(nextCheckedIds);
      if (!isSheetsSyncConfigured(sheetsSyncConfig)) {
        showToast('Checklist de cierre actualizado y guardado en este navegador.');
        return;
      }
      setIsSavingDayClosing(true);
      const res = await saveDayClosingToSheets(sheetsSyncConfig, clean, {
        dateKey: getLocalDateKey(),
        checkedIds: nextCheckedIds,
      });
      setIsSavingDayClosing(false);
      if (res.ok && res.items) {
        skipNextAutoPushRef.current = true;
        setDayClosingItems(res.items);
        if (res.spreadsheetUrl) {
          setSheetsSyncConfig((prev) => ({ ...prev, sheetUrl: res.spreadsheetUrl }));
        }
      }
      showToast(res.message);
    },
    [sheetsSyncConfig, dayClosingCheckedIds, showToast]
  );

  const handleRefreshEmergencyFromSheets = useCallback(async () => {
    setIsRefreshingEmergency(true);
    const res = await pullEmergencyFromSheets(sheetsSyncConfig);
    setIsRefreshingEmergency(false);
    if (res.ok && res.items) {
      skipNextAutoPushRef.current = true;
      setRegulationState({ items: res.items });
      if (res.spreadsheetUrl) {
        setSheetsSyncConfig((prev) => ({ ...prev, sheetUrl: res.spreadsheetUrl }));
      }
    }
    showToast(res.message);
  }, [sheetsSyncConfig, showToast]);

  const handleSaveEmergencyToSheets = useCallback(
    async (nextState?: RegulationChecklistState) => {
      const clean = finalizeRegulationState(nextState ?? regulationState);
      setRegulationState(clean);
      if (!isSheetsSyncConfigured(sheetsSyncConfig)) {
        showToast('Lista de emergencia guardada en este dispositivo.');
        return;
      }
      setIsSavingEmergency(true);
      const res = await saveEmergencyToSheets(sheetsSyncConfig, clean.items);
      setIsSavingEmergency(false);
      if (res.ok && res.items) {
        skipNextAutoPushRef.current = true;
        setRegulationState({ items: res.items });
        if (res.spreadsheetUrl) {
          setSheetsSyncConfig((prev) => ({ ...prev, sheetUrl: res.spreadsheetUrl }));
        }
      }
      showToast(res.message);
    },
    [regulationState, sheetsSyncConfig, showToast]
  );

  const handleReorderPriorityHabits = useCallback(
    (draggedId: string, targetId: string) => {
      setPriorityHabits((prev) => reorderPriorityHabits(prev, draggedId, targetId));
    },
    []
  );

  const handleRefreshPriorityHabitsFromSheets = useCallback(async () => {
    setIsRefreshingPriorityHabits(true);
    const res = await pullPriorityHabitsFromSheets(sheetsSyncConfig);
    setIsRefreshingPriorityHabits(false);
    if (res.ok && res.items) {
      skipNextAutoPushRef.current = true;
      setPriorityHabits(res.items);
      if (res.spreadsheetUrl) {
        setSheetsSyncConfig((prev) => ({ ...prev, sheetUrl: res.spreadsheetUrl }));
      }
    }
    showToast(res.message);
  }, [sheetsSyncConfig, showToast]);

  const handleSavePriorityHabitsToSheets = useCallback(async () => {
    if (!isSheetsSyncConfigured(sheetsSyncConfig)) {
      showToast('Configura Google Sheets primero para respaldar tus hábitos prioritarios.');
      return;
    }
    setIsSavingPriorityHabits(true);
    const res = await savePriorityHabitsToSheets(sheetsSyncConfig, priorityHabits);
    setIsSavingPriorityHabits(false);
    if (res.ok) {
      skipNextAutoPushRef.current = true;
      if (res.items) {
        setPriorityHabits(res.items);
      }
      if (res.spreadsheetUrl) {
        setSheetsSyncConfig((prev) => ({ ...prev, sheetUrl: res.spreadsheetUrl }));
      }
    }
    showToast(res.message);
  }, [priorityHabits, sheetsSyncConfig, showToast]);

  const handlePullAreaTasksFromSheet = useCallback(async () => {
    setAreaTasksSyncBusy(true);
    const res = await pullAreaTasksFromSheets(sheetsSyncConfig);
    setAreaTasksSyncBusy(false);
    if (res.ok && res.rows) {
      skipNextAutoPushRef.current = true;
      setPeriodPlanner((prev) => applySheetAreaTaskRowsToMatrix(prev, res.rows!));
      if (res.spreadsheetUrl) {
        setSheetsSyncConfig((prev) => ({ ...prev, sheetUrl: res.spreadsheetUrl }));
      }
    }
    showToast(res.message);
  }, [sheetsSyncConfig, showToast]);

  const handleSaveAreaTasksToSheet = useCallback(async () => {
    if (!isSheetsSyncConfigured(sheetsSyncConfig)) {
      showToast('Guardado en este navegador. Configura Google Sheets para respaldar en «Tareas_Areas».');
      return;
    }
    setAreaTasksSyncBusy(true);
    const rows = flattenMatrixBacklogsForSheet(getEffectiveMatrix(periodPlanner));
    const res = await saveAreaTasksToSheets(sheetsSyncConfig, rows);
    setAreaTasksSyncBusy(false);
    if (res.ok && res.spreadsheetUrl) {
      setSheetsSyncConfig((prev) => ({ ...prev, sheetUrl: res.spreadsheetUrl }));
    }
    showToast(res.message);
  }, [sheetsSyncConfig, periodPlanner, showToast]);

  const handlePlaceBacklogItem = useCallback(
    (groupId: string, itemId: string, cellKey: string) => {
      const todayKey = getLocalDateKey();
      const result = placeMatrixBacklogItemInCell(periodPlanner, groupId, itemId, cellKey);
      if (!result.placed) {
        showToast('Esa actividad ya está en esa columna.');
        return;
      }
      setPeriodPlanner(result.state);
      const colLabel =
        cellKey === 'asap'
          ? 'ASAP'
          : cellKey === 'relax'
            ? 'Relax'
            : cellKey === todayKey
              ? 'Hoy (y se sumó a «Para hoy»)'
              : cellKey;
      showToast(`Enviada a ${colLabel}.`);
    },
    [periodPlanner, showToast]
  );

  const handleExportFullBackup = useCallback(() => {
    const todayKey = getLocalDateKey();
    const content = buildFullBackupXlsContent({
      version: 1,
      exportedAtISO: new Date().toISOString(),
      theme,
      activeDate: todayKey,
      recipientEmail,
      pomodoroMinutes,
      compass,
      plan,
      ttsConfig,
      priorityHabits,
      hourlyHabits,
      notes,
      plannerEntries,
      yearlyGoals,
      metrics,
      sundayChecklist,
    });
    const ok = triggerFileDownload(
      `ancla-respaldo-completo-${todayKey}.xls`,
      content,
      'application/vnd.ms-excel;charset=utf-8'
    );
    showToast(
      ok
        ? 'Respaldo Excel completo descargado. Guárdalo para no perder tu avance.'
        : 'No se pudo iniciar la descarga en este navegador.'
    );
  }, [
    theme,
    recipientEmail,
    pomodoroMinutes,
    compass,
    plan,
    ttsConfig,
    priorityHabits,
    hourlyHabits,
    notes,
    plannerEntries,
    yearlyGoals,
    metrics,
    sundayChecklist,
    showToast,
  ]);

  const handleExportFullSheet = useCallback((): {
    ok: boolean;
    message: string;
  } => {
    const todayKey = getLocalDateKey();
    const xml = buildFullSheetWorkbookXml(buildCurrentSyncSnapshot());
    const ok = triggerFileDownload(
      `ancla-sheet-completo-${todayKey}.xls`,
      xml,
      'application/vnd.ms-excel;charset=utf-8'
    );
    const message = ok
      ? `Sheet completo exportado (${FULL_SHEET_TAB_NAMES.length} pestañas) en ancla-sheet-completo-${todayKey}.xls.`
      : 'No se pudo iniciar la descarga en este navegador.';
    showToast(message);
    return { ok, message };
  }, [buildCurrentSyncSnapshot, showToast]);

  const handleImportFullBackup = useCallback(
    (xmlContent: string) => {
      try {
        const imported = parseFullBackupXlsContent(xmlContent);
        setTheme(imported.theme);
        setRecipientEmail(imported.recipientEmail);
        setPomodoroMinutes(imported.pomodoroMinutes);
        setPomodoroSecondsLeft(imported.pomodoroMinutes * 60);
        setPomodoroTotalSeconds(imported.pomodoroMinutes * 60);
        setCompass(imported.compass);
        setPlan(imported.plan);
        setTtsConfig(imported.ttsConfig);
        if (imported.priorityHabits.length > 0) {
          setPriorityHabits(imported.priorityHabits);
        }
        if (imported.hourlyHabits.length > 0) {
          setHourlyHabits(imported.hourlyHabits);
        }
        setNotes(imported.notes);
        setPlannerEntries(imported.plannerEntries);
        setYearlyGoals(imported.yearlyGoals);
        setMetrics(imported.metrics);
        if (imported.sundayChecklist && imported.sundayChecklist.length > 0) {
          setSundayChecklist(imported.sundayChecklist);
        }
        showToast(
          `Respaldo importado: ${imported.notes.length} textos, ${imported.metrics.pomodoroCount} pomodoros, ${imported.metrics.breathingCycles} ciclos y ${imported.metrics.dailyHistory.length} días.`
        );
      } catch (err) {
        showToast(
          err instanceof Error
            ? err.message
            : 'No se pudo importar este archivo Excel.'
        );
      }
    },
    [showToast]
  );

  const exportCurrentDayToDownloads = useCallback((): boolean => {
    const todayKey = getLocalDateKey();
    const content = buildDailySummaryText({
      dateKey: todayKey,
      compass,
      plan,
      fasting,
      priorityHabits,
      hourlyHabits,
      notes: getNotesForDateKey(notes, todayKey),
      plannerEntries,
    });
    const filename = `ancla-resumen-${todayKey}.txt`;
    return triggerTextFileDownload(filename, content);
  }, [compass, plan, fasting, priorityHabits, hourlyHabits, notes, plannerEntries]);

  const handleExportNow = () => {
    const ok = exportCurrentDayToDownloads();
    showToast(
      ok
        ? 'Resumen descargado en tu carpeta de Descargas.'
        : 'No se pudo iniciar la descarga automática en este navegador.'
    );
  };

  const handleFinishDayAndExport = () => {
    const ok = exportCurrentDayToDownloads();
    const todayKey = getLocalDateKey();
    try {
      window.localStorage.setItem(STORAGE_KEYS.activeDate, todayKey);
      window.localStorage.removeItem(STORAGE_KEYS.pendingExport);
    } catch {
      // Ignore storage error
    }

    // Record today's snapshot in Dashboard history before resetting daily checkmarks
    setMetrics((prev) => ({
      ...prev,
      todayPomodoros: 0,
      todayBreathingCycles: 0,
      dailyHistory: upsertDailyHistoryEntry(prev.dailyHistory, {
        dateKey: todayKey,
        objective: compass.objective.trim(),
        objectiveDone: compass.objectiveDone,
        priorityDone: priorityHabits.filter((h) => h.done).length,
        priorityTotal: priorityHabits.length,
        hourlyDone: hourlyHabits.filter((h) => h.done).length,
        hourlyTotal: hourlyHabits.length,
        pomodoros: prev.todayPomodoros,
        breathingCycles: prev.todayBreathingCycles,
        notesCount: getNotesForDateKey(notes, todayKey).length,
        completedHabitIds: [
          ...priorityHabits.filter((h) => h.done).map((h) => h.id),
          ...hourlyHabits.filter((h) => h.done).map((h) => h.id),
        ],
      }),
    }));

    // Reset daily checkmarks & fields while keeping editable habits, notes archive, goals, metrics, TTS, and email
    setCompass(createDefaultCompass());
    setPlan({ priority: '', optional1: '', optional2: '' });
    setPlannerEntries((prev) =>
      rolloverPlannerForNewDay(
        prev,
        recurringTasks.map((t) => t.text)
      )
    );
    setPlannerBacklog((prev) => clearDonePlannerBacklogItems(prev));
    setFocusTasks((prev) => clearDoneFocusTasks(prev));
    setDayClosingCheckedIds([]);
    setPomodoroSession(createEmptyPomodoroSession());
    setPomodoroCheckInOpen(false);
    setPomodoroKind('focus');
    // Keep `notes` intact across days so all saved texts remain available for .xls/.txt export.
    setFasting({ active: false, targetTimeHHMM: '12:00', targetTimestampMs: null });
    setPriorityHabits((prev) => prev.map((h) => ({ ...h, done: false })));
    setHourlyHabits((prev) => prev.map((h) => ({ ...h, done: false })));
    setSundayChecklist((prev) => prev.map((item) => ({ ...item, done: false })));
    setHabitColumns((prev) => resetHabitColumnsChecks(prev));
    setDayReview((prev) => rolloverDayReviewState(prev, todayKey));
    setIsRunning(false);
    setPomodoroRunning(false);
    setStep(0);
    setHabitsModalOpen(false);

    showToast(
      ok
        ? 'Resumen exportado y guardado en tu Dashboard. Nuevo día listo.'
        : 'Nuevo día iniciado. Tu historial, textos y objetivos se conservaron.'
    );
  };

  const handleChangePomodoroMinutes = (minutes: number) => {
    const clamped = clampPomodoroMinutes(minutes);
    cancelSpeech();
    pomodoroHalfwaySpokenRef.current = false;
    setPomodoroMinutes(clamped);
    const secs = clamped * 60;
    pomodoroPrevSecondsRef.current = secs;
    setPomodoroSecondsLeft(secs);
    setPomodoroTotalSeconds(secs);
    setPomodoroRunning(false);
    setPomodoroCheckInOpen(false);
    setPomodoroKind('focus');
  };

  const handleResetPomodoro = () => {
    cancelSpeech();
    pomodoroHalfwaySpokenRef.current = false;
    const secs = timerOverrideSeconds ?? pomodoroMinutes * 60;
    pomodoroPrevSecondsRef.current = secs;
    setPomodoroSecondsLeft(secs);
    setPomodoroTotalSeconds(secs);
    setPomodoroRunning(false);
    setPomodoroCheckInOpen(false);
    setPomodoroKind('focus');
  };

  const handleCheckInWalk = () => {
    cancelSpeech();
    pomodoroHalfwaySpokenRef.current = false;
    const secs = 5 * 60;
    pomodoroPrevSecondsRef.current = secs;
    setPomodoroSecondsLeft(secs);
    setPomodoroTotalSeconds(secs);
    setPomodoroKind('walk');
    setPomodoroCheckInOpen(false);
    setPomodoroSession((prev) => ({
      ...prev,
      objective: 'Caminar y despejar la mente',
      closingChecklist: createEmptyClosingChecklist(),
    }));
    setGamification((g) => resetClosingChecklistCycle(g));
    setPomodoroRunning(true);
    showToast('Caminemos 5 min para despejar la mente.');
  };

  const handleCheckInEasy = () => {
    cancelSpeech();
    pomodoroHalfwaySpokenRef.current = false;
    const easyTask = pickNextEasyPlannerTask(plannerEntries);
    const secs = 15 * 60;
    pomodoroPrevSecondsRef.current = secs;
    setPomodoroMinutes(15);
    setPomodoroSecondsLeft(secs);
    setPomodoroTotalSeconds(secs);
    setPomodoroKind('facil');
    setPomodoroCheckInOpen(false);
    setPomodoroSession((prev) => ({
      ...prev,
      objective: easyTask ? easyTask.text : 'Bloque fácil y ligero',
      closingChecklist: createEmptyClosingChecklist(),
    }));
    setGamification((g) => resetClosingChecklistCycle(g));
    setPomodoroRunning(false);
    showToast(
      easyTask
        ? `Bloque fácil de 15 min listo: ${easyTask.text}.`
        : 'Listo para un bloque fácil de 15 min.'
    );
  };

  const handleCheckInReorganize = () => {
    setPomodoroCheckInOpen(false);
    setOpenModesToken((n) => n + 1);
    showToast('Reorganiza tu día con calma en el planeador.');
  };

  const handleCheckInContinue = () => {
    cancelSpeech();
    pomodoroHalfwaySpokenRef.current = false;
    const nextMinutes = pomodoroKind === 'walk' ? 25 : pomodoroMinutes;
    const secs = nextMinutes * 60;
    pomodoroPrevSecondsRef.current = secs;
    setPomodoroMinutes(nextMinutes);
    setPomodoroSecondsLeft(secs);
    setPomodoroTotalSeconds(secs);
    setPomodoroKind('focus');
    setPomodoroCheckInOpen(false);
    setPomodoroSession((prev) => ({
      ...prev,
      closingChecklist: createEmptyClosingChecklist(),
    }));
    setGamification((g) => resetClosingChecklistCycle(g));
    setPomodoroRunning(true);
    showToast(`Seguimos con un nuevo bloque de ${nextMinutes} min.`);
  };

  const priorityActive = useMemo(
    () => getActivePriorityHabit(priorityHabits),
    [priorityHabits]
  );

  const hourlyActive = useMemo(
    () => getActiveHourlyHabit(hourlyHabits, currentMinutesOfDay),
    [hourlyHabits, currentMinutesOfDay]
  );

  const floatingTimer = useMemo(
    () =>
      getActiveFloatingTimer({
        viewMode: viewMode === 'pomodoro' ? 'pomodoro' : 'routine',
        step,
        routineRunning: isRunning,
        routineSecondsLeft: secondsLeft,
        pomodoroRunning,
        pomodoroSecondsLeft,
        pomodoroMinutes,
      }),
    [
      viewMode,
      step,
      isRunning,
      secondsLeft,
      pomodoroRunning,
      pomodoroSecondsLeft,
      pomodoroMinutes,
    ]
  );

  // Close PiP window cleanly if main app unmounts
  useEffect(() => {
    return () => {
      if (pipWindow && !pipWindow.closed) {
        pipWindow.close();
      }
    };
  }, [pipWindow]);

  const handleTogglePipWindow = useCallback(async () => {
    if (pipWindow && !pipWindow.closed) {
      pipWindow.close();
      setPipWindow(null);
      return;
    }

    if (!isDocumentPipSupported(window)) {
      setFloatingExpanded(true);
      showToast(
        'Tu navegador no permite ventanas sobre otras apps; activamos la vista mini aquí.'
      );
      return;
    }

    try {
      const api = (
        window as unknown as { documentPictureInPicture: DocumentPipApiLike }
      ).documentPictureInPicture;
      const opened = await api.requestWindow({ width: 300, height: 270 });
      opened.addEventListener('pagehide', () => {
        setPipWindow(null);
      });
      setPipWindow(opened);
      setFloatingExpanded(false);
    } catch {
      setFloatingExpanded(true);
      showToast(
        'No se pudo abrir la ventana externa aquí; usa la vista mini flotante en la esquina.'
      );
    }
  }, [pipWindow, showToast]);

  const handleToggleFloatingTimer = useCallback(() => {
    if (floatingTimer.mode === 'pomodoro') {
      setPomodoroRunning((prev) => !prev);
      return;
    }
    setIsRunning((prev) => !prev);
  }, [floatingTimer.mode]);

  const handleStartPomodoroQuick = useCallback(() => {
    setViewMode('pomodoro');
    setPomodoroRunning(true);
  }, []);

  const handleUpdateMonthlyGoal = useCallback(
    (
      year: number,
      monthIndex: number,
      patch: { text?: string; done?: boolean }
    ) => {
      const yearKey = String(year);
      const periodKey = String(monthIndex);
      setYearlyGoals((prev) => {
        const prevYear = prev.monthly[yearKey] ?? {};
        const current = prevYear[periodKey] ?? { text: '', done: false };
        return {
          ...prev,
          monthly: {
            ...prev.monthly,
            [yearKey]: {
              ...prevYear,
              [periodKey]: {
                text: patch.text ?? current.text,
                done: patch.done ?? current.done,
              },
            },
          },
        };
      });
    },
    []
  );

  const handleUpdateWeeklyGoal = useCallback(
    (
      year: number,
      weekNum: number,
      patch: { text?: string; done?: boolean }
    ) => {
      const yearKey = String(year);
      const periodKey = String(weekNum);
      setYearlyGoals((prev) => {
        const prevYear = prev.weekly[yearKey] ?? {};
        const current = prevYear[periodKey] ?? { text: '', done: false };
        return {
          ...prev,
          weekly: {
            ...prev.weekly,
            [yearKey]: {
              ...prevYear,
              [periodKey]: {
                text: patch.text ?? current.text,
                done: patch.done ?? current.done,
              },
            },
          },
        };
      });
    },
    []
  );

  const handleSelectPomodoroTab = useCallback(() => {
    setViewMode('pomodoro');
    if (pomodoroSession.objective.trim() === '' && activePlannerBlock) {
      setPomodoroSession((prev) => ({
        ...prev,
        objective: activePlannerBlock.text,
      }));
      showToast(
        `Objetivo cargado desde tu bloque de ${activePlannerBlock.label}.`
      );
    }
  }, [activePlannerBlock, pomodoroSession.objective, showToast]);

  const handlePlannerChangeText = useCallback((slotKey: string, text: string) => {
    setPlannerEntries((prev) => {
      const existing = prev[slotKey];
      return {
        ...prev,
        [slotKey]: {
          text,
          done: existing?.done ?? false,
          ...(existing?.mode ? { mode: existing.mode } : {}),
          ...(existing?.recurring ? { recurring: true } : {}),
          ...(existing?.note && existing.note.trim().length > 0
            ? { note: existing.note }
            : {}),
        },
      };
    });
  }, []);

  const handlePlannerToggleDone = useCallback((slotKey: string) => {
    setPlannerEntries((prev) => {
      const existing = prev[slotKey];
      if (!existing || !existing.text.trim()) return prev;
      return {
        ...prev,
        [slotKey]: {
          ...existing,
          done: !existing.done,
        },
      };
    });
  }, []);

  const handlePlannerChangeNote = useCallback((slotKey: string, note: string) => {
    setPlannerEntries((prev) => {
      const existing = prev[slotKey] ?? { text: '', done: false };
      const hasNote = note.trim().length > 0;
      const next = { ...prev };
      if (
        !hasNote &&
        !existing.text.trim() &&
        !existing.done &&
        !existing.mode &&
        !existing.recurring
      ) {
        delete next[slotKey];
        return next;
      }
      next[slotKey] = {
        text: existing.text,
        done: existing.done,
        ...(existing.mode ? { mode: existing.mode } : {}),
        ...(existing.recurring ? { recurring: true } : {}),
        ...(hasNote ? { note } : {}),
      };
      return next;
    });
  }, []);

  const handleOpenFullPlanner = useCallback(() => {
    const scrollToPlanner = () => {
      const el = document.querySelector<HTMLElement>(
        '[aria-label="Planeador del día por media hora"]'
      );
      el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    };
    if (
      document.querySelector('[aria-label="Planeador del día por media hora"]')
    ) {
      scrollToPlanner();
      return;
    }
    setViewMode('pomodoro');
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(scrollToPlanner);
    });
  }, []);

  const friendshipsBadgeCount = useMemo(() => {
    const s = computeFriendshipStats(friendshipsState, getLocalDateKey());
    return s.pendingMessagesCount + s.dueRemindersCount;
  }, [friendshipsState]);

  const sharedTopBarProps = {
    currentStep: step,
    fastingActive: fasting.active,
    fastingTargetTimeHHMM: fasting.targetTimeHHMM,
    fastingRemainingSeconds,
    onStopFasting: () =>
      setFasting((prev) => ({ ...prev, active: false, targetTimestampMs: null })),
    compass,
    onChangeObjective: (value: string) => {
      setCompass((prev) => ({ ...prev, objective: value }));
      const todayKey = getLocalDateKey();
      setPeriodPlanner((prev) =>
        setDailyObjective(prev, todayKey, value, { syncToTasks: false })
      );
    },
    onToggleObjectiveDone: () =>
      setCompass((prev) => ({ ...prev, objectiveDone: !prev.objectiveDone })),
    onChangeSecondaryGoal: (id: string, value: string) =>
      setCompass((prev) => ({
        ...prev,
        secondaryGoals: prev.secondaryGoals.map((g) =>
          g.id === id ? { ...g, text: value } : g
        ) as DailyCompass['secondaryGoals'],
      })),
    onToggleSecondaryDone: (id: string) =>
      setCompass((prev) => ({
        ...prev,
        secondaryGoals: prev.secondaryGoals.map((g) =>
          g.id === id ? { ...g, done: !g.done } : g
        ) as DailyCompass['secondaryGoals'],
      })),
    priorityActive,
    hourlyActive,
    onTogglePriorityHabit: (id: string) =>
      setPriorityHabits((prev) =>
        prev.map((h) => (h.id === id ? { ...h, done: !h.done } : h))
      ),
    onToggleHourlyHabit: (id: string) =>
      setHourlyHabits((prev) =>
        prev.map((h) => (h.id === id ? { ...h, done: !h.done } : h))
      ),
    onOpenHabitsModal: (tab: HabitListTab) => {
      setHabitsModalTab(tab);
      setHabitsModalOpen(true);
    },
    onFinishDayAndExport: handleFinishDayAndExport,
    isPipOpen: Boolean(pipWindow),
    onToggleFloating: handleTogglePipWindow,
    showEveningReminder: shouldShowEveningReminder(
      getTimeOverrideMinutesFromSearch(window.location.search) ??
        currentMinutesOfDay
    ),
    theme,
    onToggleTheme: () =>
      setTheme((prev) => (prev === 'dark' ? 'light' : 'dark')),
    onOpenSettings: () => setSettingsModalOpen(true),
    onExportFullSheet: handleExportFullSheet,
    onOpenEmergency: () => setEmergencyModalOpen(true),
    onOpenExhibition: () => setExhibitionOpen(true),
    onOpenPresence: () => setPresenceModalOpen(true),
    presenceRunning,
    presenceElapsedSeconds,
    sheetUrl: sheetsSyncConfig.sheetUrl,
  };

  const handleSelectDesktopView = (nextView: DesktopNavViewMode) => {
    const alreadyOnSame = viewMode === nextView;
    if (nextView === 'pomodoro') {
      handleSelectPomodoroTab();
    } else {
      setViewMode(nextView);
    }
    window.requestAnimationFrame(() => {
      if (nextView === 'routine' && alreadyOnSame) {
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      const anchor = document.getElementById('main-view-anchor');
      if (anchor) {
        anchor.scrollIntoView({ behavior: 'smooth', block: 'start' });
      } else {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    });
  };

  return (
    <>
    {exhibitionOpen ? (
      <ExhibitionNotebookApp
        project={exhibitionProject}
        nodePositions={exhibitionNodePositions}
        darkMode={theme === 'dark'}
        sheetsSyncConfig={sheetsSyncConfig}
        onChangeProject={setExhibitionProject}
        onChangeNodePositions={setExhibitionNodePositions}
        onToggleDarkMode={() =>
          setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))
        }
        onOpenSheetsSettings={() => setSettingsModalOpen(true)}
        onUpdateSheetsUrl={(sheetUrl) =>
          setSheetsSyncConfig((current) => ({ ...current, sheetUrl }))
        }
        onClose={() => setExhibitionOpen(false)}
      />
    ) : null}
    <div
      className={
        exhibitionOpen
          ? 'hidden'
          : 'min-h-screen bg-[#F7F5F0] text-[#2D312E] flex flex-col'
      }
      data-step={step}
      data-energy={energy}
      data-mode={viewMode}
    >
      <TopBarAndCompass {...sharedTopBarProps} section="bar" />

      <div
        className="sticky top-0 z-30 w-full px-3.5 sm:px-6 pt-1 pb-1.5 bg-[#F7F5F0]/95 backdrop-blur-xl"
        data-testid="desktop-nav-sticky-wrapper"
      >
        <div className="max-w-6xl mx-auto space-y-1.5">
          <DesktopNavBar
            activeView={viewMode}
            pomodoroRunning={pomodoroRunning}
            isTodaySunday={isTodaySunday}
            friendshipsBadgeCount={friendshipsBadgeCount}
            onSelectView={handleSelectDesktopView}
          />
          <PomodoroTopStrip
            compact
            durationMinutes={pomodoroMinutes}
            secondsLeft={pomodoroSecondsLeft}
            totalSeconds={pomodoroTotalSeconds}
            isRunning={pomodoroRunning}
            objective={pomodoroSession.objective}
            isPomodoroTabActive={viewMode === 'pomodoro'}
            onToggleRun={() => setPomodoroRunning((prev) => !prev)}
            onReset={handleResetPomodoro}
            onChangeDurationMinutes={handleChangePomodoroMinutes}
            onOpenPomodoroTab={() => handleSelectDesktopView('pomodoro')}
          />
        </div>
      </div>

      <TopBarAndCompass {...sharedTopBarProps} section="compass" />

      <main className="flex-1 w-full max-w-6xl mx-auto px-3.5 sm:px-6 py-3 sm:py-6 pb-24 md:pb-28 space-y-2.5 sm:space-y-3">
        <DailyPlannerWindowStrip
          entries={plannerEntries}
          minutesOfDay={effectiveMinutesOfDay}
          onChangeText={handlePlannerChangeText}
          onToggleDone={handlePlannerToggleDone}
          onChangeNote={handlePlannerChangeNote}
          onSwapSlots={(fromSlotKey, toSlotKey) => {
            if (fromSlotKey === toSlotKey) return;
            const next = swapPlannerSlots(plannerEntries, fromSlotKey, toSlotKey);
            if (next === plannerEntries) return;
            const targetHadContent = Boolean(
              plannerEntries[toSlotKey] &&
                (plannerEntries[toSlotKey].text.trim().length > 0 ||
                  plannerEntries[toSlotKey].mode ||
                  plannerEntries[toSlotKey].note?.trim())
            );
            setPlannerEntries(next);
            showToast(
              targetHadContent
                ? `Intercambiado: ${formatTime12Hour(fromSlotKey)} ↔ ${formatTime12Hour(toSlotKey)}.`
                : `Movido a ${formatTime12Hour(toSlotKey)}.`
            );
          }}
          onOpenFullPlanner={handleOpenFullPlanner}
        />

        <PointsBar
          state={gamification}
          breakdown={gamificationBreakdown}
          plannerEntries={plannerEntries}
          minutesOfDay={effectiveMinutesOfDay}
          onSaveHourlyCheckIn={(input) => {
            setGamification((prev) => upsertHourlyCheckIn(prev, input));
            showToast('Revisión de la hora guardada.');
          }}
          onAnswerEarlySleep={(answer) =>
            setGamification((prev) => answerEarlySleep(prev, answer))
          }
          onAnswerPreClose={(answer) => {
            setGamification((prev) => answerPreClose(prev, answer));
            if (answer === 'yes') {
              showToast(`Pre-cierre registrado (+${Math.abs(gamification.rules.noPreClose)} pt).`);
            } else if (answer === 'no') {
              showToast(`Pre-cierre registrado (${gamification.rules.noPreClose} pt).`);
            }
          }}
          onUpdateRule={(key, value) =>
            setGamification((prev) => updateGamificationRule(prev, key, value))
          }
          onUpdateDailyGoal={(goal) =>
            setGamification((prev) => updateGamificationDailyGoal(prev, goal))
          }
          onUpdatePreCloseHour={(hour) =>
            setGamification((prev) => updateGamificationPreCloseHour(prev, hour))
          }
          onResetRules={() => {
            setGamification((prev) => resetGamificationRulesToDefault(prev));
            showToast('Reglas de puntos restauradas a valores por defecto.');
          }}
        />

        <CalmSliderStrip
          value={calmSlider.value}
          focusState={calmSlider.focusState}
          levels={calmSlider.levels}
          entries={calmSlider.entries}
          todayKey={getLocalDateKey()}
          onChangeValue={(value) =>
            setCalmSlider((prev) => ({
              ...prev,
              dateKey: getLocalDateKey(),
              value,
            }))
          }
          onChangeFocusState={(focusState) =>
            setCalmSlider((prev) => ({
              ...prev,
              dateKey: getLocalDateKey(),
              focusState,
            }))
          }
          onSaveCheckIn={() => {
            const todayKey = getLocalDateKey();
            setCalmSlider((prev) => recordCalmSliderEntry(prev, todayKey));
            showToast('Lectura de calma guardada.');
          }}
          onSaveLevels={(levels) => {
            setCalmSlider((prev) => ({
              ...prev,
              levels,
            }));
            showToast('Slider de calma actualizado.');
          }}
        />

        {/* Anchor used by both DesktopNavBar and MobileBottomNav smooth scrolling */}
        <div id="main-view-anchor" className="scroll-mt-20 md:scroll-mt-36" />

        {/* Clean segmented toggle: single scrollable row on mobile (desktop uses DesktopNavBar above) */}
        <div className="md:hidden mb-3.5 sm:mb-4 -mx-3.5 px-3.5 sm:mx-0 sm:px-0 overflow-x-auto no-scrollbar">
          <div
            className="inline-flex flex-nowrap sm:flex-wrap items-center gap-1 p-1 rounded-full sm:rounded-3xl bg-[#ECE8DF] border border-[#E2DDD2]"
            role="tablist"
            aria-label="Modo de enfoque"
          >
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'planner'}
              onClick={() => setViewMode('planner')}
              className={`shrink-0 min-h-[36px] sm:min-h-[38px] rounded-full px-3 sm:px-3.5 py-1.5 text-xs sm:text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                viewMode === 'planner'
                  ? 'bg-white text-[#2D312E] shadow-xs'
                  : 'text-[#656C67] hover:text-[#2D312E]'
              }`}
            >
              Planeador
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'routine'}
              onClick={() => setViewMode('routine')}
              className={`shrink-0 min-h-[36px] sm:min-h-[38px] rounded-full px-3 sm:px-3.5 py-1.5 text-xs sm:text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                viewMode === 'routine'
                  ? 'bg-white text-[#2D312E] shadow-xs'
                  : 'text-[#656C67] hover:text-[#2D312E]'
              }`}
            >
              Rutina matutina
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'pomodoro'}
              onClick={handleSelectPomodoroTab}
              className={`shrink-0 min-h-[36px] sm:min-h-[38px] rounded-full px-3 sm:px-3.5 py-1.5 text-xs sm:text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                viewMode === 'pomodoro'
                  ? 'bg-white text-[#2D312E] shadow-xs'
                  : 'text-[#656C67] hover:text-[#2D312E]'
              }`}
            >
              Pomodoro ({pomodoroMinutes} min)
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'habits'}
              onClick={() => setViewMode('habits')}
              className={`shrink-0 min-h-[36px] sm:min-h-[38px] rounded-full px-3 sm:px-3.5 py-1.5 text-xs sm:text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                viewMode === 'habits'
                  ? 'bg-white text-[#2D312E] shadow-xs'
                  : 'text-[#656C67] hover:text-[#2D312E]'
              }`}
            >
              Hábitos
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'areas'}
              onClick={() => setViewMode('areas')}
              className={`shrink-0 min-h-[36px] sm:min-h-[38px] rounded-full px-3 sm:px-3.5 py-1.5 text-xs sm:text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                viewMode === 'areas'
                  ? 'bg-white text-[#2D312E] shadow-xs'
                  : 'text-[#656C67] hover:text-[#2D312E]'
              }`}
            >
              🌱 Áreas
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'dashboard'}
              onClick={() => setViewMode('dashboard')}
              className={`shrink-0 min-h-[36px] sm:min-h-[38px] rounded-full px-3 sm:px-3.5 py-1.5 text-xs sm:text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                viewMode === 'dashboard'
                  ? 'bg-white text-[#2D312E] shadow-xs'
                  : 'text-[#656C67] hover:text-[#2D312E]'
              }`}
            >
              Dashboard
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'closing'}
              onClick={() => setViewMode('closing')}
              className={`shrink-0 min-h-[36px] sm:min-h-[38px] rounded-full px-3 sm:px-3.5 py-1.5 text-xs sm:text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                viewMode === 'closing'
                  ? 'bg-white text-[#2D312E] shadow-xs'
                  : 'text-[#656C67] hover:text-[#2D312E]'
              }`}
            >
              Cierre de día
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'sunday'}
              onClick={() => setViewMode('sunday')}
              className={`shrink-0 min-h-[36px] sm:min-h-[38px] inline-flex items-center gap-1.5 rounded-full px-3 sm:px-3.5 py-1.5 text-xs sm:text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                viewMode === 'sunday'
                  ? 'bg-white text-[#2D312E] shadow-xs'
                  : 'text-[#656C67] hover:text-[#2D312E]'
              }`}
            >
              <span>Domingo</span>
              {isTodaySunday ? (
                <span
                  aria-hidden="true"
                  className="w-1.5 h-1.5 rounded-full bg-[#6B8E78]"
                />
              ) : null}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'dialogue'}
              onClick={() => setViewMode('dialogue')}
              className={`shrink-0 min-h-[36px] sm:min-h-[38px] rounded-full px-3 sm:px-3.5 py-1.5 text-xs sm:text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                viewMode === 'dialogue'
                  ? 'bg-white text-[#2D312E] shadow-xs'
                  : 'text-[#656C67] hover:text-[#2D312E]'
              }`}
            >
              Portugués
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'script'}
              onClick={() => setViewMode('script')}
              className={`shrink-0 min-h-[36px] sm:min-h-[38px] rounded-full px-3 sm:px-3.5 py-1.5 text-xs sm:text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                viewMode === 'script'
                  ? 'bg-white text-[#2D312E] shadow-xs'
                  : 'text-[#656C67] hover:text-[#2D312E]'
              }`}
            >
              Guion
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'friendships'}
              onClick={() => setViewMode('friendships')}
              className={`shrink-0 min-h-[36px] sm:min-h-[38px] rounded-full px-3 sm:px-3.5 py-1.5 text-xs sm:text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                viewMode === 'friendships'
                  ? 'bg-white text-[#2D312E] shadow-xs'
                  : 'text-[#656C67] hover:text-[#2D312E]'
              }`}
            >
              Amistades
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'peladitas'}
              onClick={() => setViewMode('peladitas')}
              className={`shrink-0 min-h-[36px] sm:min-h-[38px] rounded-full px-3 sm:px-3.5 py-1.5 text-xs sm:text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                viewMode === 'peladitas'
                  ? 'bg-white text-[#2D312E] shadow-xs'
                  : 'text-[#656C67] hover:text-[#2D312E]'
              }`}
            >
              Peladitas
            </button>
          </div>
        </div>

        {viewMode === 'planner' ? (
          <div className="space-y-4">
          <PeriodPlannerPanel
            state={periodPlanner}
            yearlyGoals={yearlyGoals}
            todayKey={getLocalDateKey()}
            todayObjectiveFallback={compass.objective}
            onUpdateWeeklyGoal={handleUpdateWeeklyGoal}
            onUpdateMonthlyGoal={handleUpdateMonthlyGoal}
            onAddDayTask={(dateKey, text) =>
              setPeriodPlanner((prev) => addTaskForDate(prev, dateKey, text))
            }
            onToggleDayTask={(dateKey, id) =>
              setPeriodPlanner((prev) => toggleTaskForDate(prev, dateKey, id))
            }
            onSetDayTaskMode={(dateKey, id, mode) =>
              setPeriodPlanner((prev) =>
                setTaskModeForDate(prev, dateKey, id, mode)
              )
            }
            onRemoveDayTask={(dateKey, id) =>
              setPeriodPlanner((prev) => removeTaskForDate(prev, dateKey, id))
            }
            onAddMonthPriority={(monthKey, text) =>
              setPeriodPlanner((prev) => addMonthPriority(prev, monthKey, text))
            }
            onToggleMonthPriority={(monthKey, id) =>
              setPeriodPlanner((prev) =>
                toggleMonthPriority(prev, monthKey, id)
              )
            }
            onRemoveMonthPriority={(monthKey, id) =>
              setPeriodPlanner((prev) =>
                removeMonthPriority(prev, monthKey, id)
              )
            }
            onSetMonthlyViewMode={(mode) =>
              setPeriodPlanner((prev) => setPreferredMonthlyView(prev, mode))
            }
            onSetDailyObjective={(dateKey, value) => {
              const todayKey = getLocalDateKey();
              setPeriodPlanner((prev) => setDailyObjective(prev, dateKey, value));
              if (dateKey === todayKey) {
                setCompass((prev) => ({
                  ...prev,
                  objective: value.trim(),
                  ...(value.trim() ? {} : { objectiveDone: false }),
                }));
                if (value.trim()) {
                  showToast('Objetivo principal y tareas de hoy actualizados.');
                }
              }
            }}
            onSetMatrixCell={(groupId, rowId, cellKey, value) =>
              setPeriodPlanner((prev) =>
                setMatrixCellValue(prev, groupId, rowId, cellKey, value)
              )
            }
            onSetMatrixCellMode={(groupId, rowId, cellKey, mode) =>
              setPeriodPlanner((prev) =>
                setMatrixCellMode(prev, groupId, rowId, cellKey, mode)
              )
            }
            onAddMatrixGroup={(emoji, label, color) =>
              setPeriodPlanner((prev) =>
                addMatrixGroup(prev, emoji, label, color)
              )
            }
            onUpdateMatrixGroup={(groupId, patch) =>
              setPeriodPlanner((prev) => updateMatrixGroup(prev, groupId, patch))
            }
            onRemoveMatrixGroup={(groupId) =>
              setPeriodPlanner((prev) => removeMatrixGroup(prev, groupId))
            }
            onMoveMatrixGroup={(groupId, direction) =>
              setPeriodPlanner((prev) =>
                moveMatrixGroup(prev, groupId, direction)
              )
            }
            onAddMatrixRow={(groupId) =>
              setPeriodPlanner((prev) => addMatrixRow(prev, groupId))
            }
            onRemoveMatrixRow={(groupId, rowId) =>
              setPeriodPlanner((prev) => removeMatrixRow(prev, groupId, rowId))
            }
            onMoveMatrixRow={(sourceGroupId, sourceRowId, targetGroupId, targetRowId) =>
              setPeriodPlanner((prev) =>
                moveMatrixRow(
                  prev,
                  sourceGroupId,
                  sourceRowId,
                  targetGroupId,
                  targetRowId
                )
              )
            }
            onMoveMatrixCell={(source, target) =>
              setPeriodPlanner((prev) => moveMatrixCell(prev, source, target))
            }
            onAddBacklogItem={(groupId, input) =>
              setPeriodPlanner((prev) => addMatrixBacklogItem(prev, groupId, input))
            }
            onUpdateBacklogItem={(groupId, itemId, patch) =>
              setPeriodPlanner((prev) =>
                updateMatrixBacklogItem(prev, groupId, itemId, patch)
              )
            }
            onToggleBacklogItem={(groupId, itemId) =>
              setPeriodPlanner((prev) => toggleMatrixBacklogItem(prev, groupId, itemId))
            }
            onRemoveBacklogItem={(groupId, itemId) =>
              setPeriodPlanner((prev) => removeMatrixBacklogItem(prev, groupId, itemId))
            }
            onPlaceBacklogItem={handlePlaceBacklogItem}
            onPullAreaTasksFromSheet={handlePullAreaTasksFromSheet}
            onSaveAreaTasksToSheet={handleSaveAreaTasksToSheet}
            sheetConfigured={isSheetsSyncConfigured(sheetsSyncConfig)}
            sheetUrl={sheetsSyncConfig.sheetUrl || undefined}
            areaSyncBusy={areaTasksSyncBusy}
            onSetAsMainGoal={(text) => {
              const todayKey = getLocalDateKey();
              setCompass((prev) => ({
                ...prev,
                objective: text,
                objectiveDone: false,
              }));
              setPeriodPlanner((prev) => setDailyObjective(prev, todayKey, text));
              showToast('Objetivo principal actualizado desde el Planeador.');
            }}
            onSetAsSecondaryGoal={(text, targetIndex) => {
              setCompass((prev) => {
                const next = [
                  ...prev.secondaryGoals,
                ] as DailyCompass['secondaryGoals'];
                next[targetIndex] = {
                  ...next[targetIndex],
                  text,
                  done: false,
                };
                return { ...prev, secondaryGoals: next };
              });
              showToast(
                `Objetivo secundario ${targetIndex + 1} actualizado.`
              );
            }}
          />
          <LearningObjectivesPanel
            items={learningObjectives}
            onAddObjective={(input) =>
              setLearningObjectives((prev) => addLearningObjective(prev, input))
            }
            onMoveDimension={(id, dimension) =>
              setLearningObjectives((prev) =>
                moveLearningObjectiveDimension(prev, id, dimension)
              )
            }
            onToggleDone={(id) =>
              setLearningObjectives((prev) =>
                toggleLearningObjectiveDone(prev, id)
              )
            }
            onToggleTag={(id, tag) =>
              setLearningObjectives((prev) =>
                toggleLearningObjectiveTag(prev, id, tag)
              )
            }
            onRemoveObjective={(id) =>
              setLearningObjectives((prev) => removeLearningObjective(prev, id))
            }
          />
          </div>
        ) : viewMode === 'dialogue' ? (
          <DialogueTablePanel
            key="dialogue-table"
            rows={dialogueRows}
            sheetsSyncConfig={sheetsSyncConfig}
            onChangeSpeaker={(id, speaker) =>
              setDialogueRows((prev) =>
                prev.map((row) => (row.id === id ? { ...row, speaker } : row))
              )
            }
            onChangePortuguese={(id, text) =>
              setDialogueRows((prev) =>
                prev.map((row) =>
                  row.id === id ? { ...row, portuguese: text } : row
                )
              )
            }
            onChangeSpanish={(id, text) =>
              setDialogueRows((prev) =>
                prev.map((row) =>
                  row.id === id ? { ...row, spanish: text } : row
                )
              )
            }
            onSetTranslation={(id, translation) =>
              setDialogueRows((prev) =>
                prev.map((row) =>
                  row.id === id ? { ...row, translation } : row
                )
              )
            }
            onReorderRows={(fromId, toId) =>
              setDialogueRows((prev) => reorderDialogueRows(prev, fromId, toId))
            }
            onMoveRow={(id, offset) =>
              setDialogueRows((prev) =>
                moveDialogueRowByOffset(prev, id, offset)
              )
            }
            onAddRow={() => setDialogueRows((prev) => addDialogueRow(prev))}
            onRemoveRow={(id) =>
              setDialogueRows((prev) => removeDialogueRow(prev, id))
            }
            onClearTexts={() =>
              setDialogueRows((prev) => clearDialogueRowsText(prev))
            }
            onShowToast={showToast}
          />
        ) : viewMode === 'script' ? (
          <DialogueTablePanel
            key="script-table"
            rows={scriptRows}
            sheetsSyncConfig={sheetsSyncConfig}
            testIdPrefix="script"
            eyebrowPrefix="Guion independiente"
            title="Guion"
            description="Elige Speaker 1 o Speaker 2, escribe en español y la cuarta columna traduce automáticamente al portugués. Arrastra las filas arriba o abajo para reordenarlas."
            ariaLabel="Tabla de guion independiente"
            onChangeSpeaker={(id, speaker) =>
              setScriptRows((prev) =>
                prev.map((row) => (row.id === id ? { ...row, speaker } : row))
              )
            }
            onChangePortuguese={(id, text) =>
              setScriptRows((prev) =>
                prev.map((row) =>
                  row.id === id ? { ...row, portuguese: text } : row
                )
              )
            }
            onChangeSpanish={(id, text) =>
              setScriptRows((prev) =>
                prev.map((row) =>
                  row.id === id ? { ...row, spanish: text } : row
                )
              )
            }
            onSetTranslation={(id, translation) =>
              setScriptRows((prev) =>
                prev.map((row) =>
                  row.id === id ? { ...row, translation } : row
                )
              )
            }
            onReorderRows={(fromId, toId) =>
              setScriptRows((prev) => reorderDialogueRows(prev, fromId, toId))
            }
            onMoveRow={(id, offset) =>
              setScriptRows((prev) =>
                moveDialogueRowByOffset(prev, id, offset)
              )
            }
            onAddRow={() => setScriptRows((prev) => addDialogueRow(prev))}
            onRemoveRow={(id) =>
              setScriptRows((prev) => removeDialogueRow(prev, id))
            }
            onClearTexts={() =>
              setScriptRows((prev) => clearDialogueRowsText(prev))
            }
            onShowToast={showToast}
          />
        ) : viewMode === 'friendships' ? (
          <FriendshipsPanel
            state={friendshipsState}
            todayKey={getLocalDateKey()}
            onAddPerson={(input) => {
              setFriendshipsState((prev) => addFriendshipPerson(prev, input));
              showToast('Persona guardada en Amistades.');
            }}
            onUpdatePerson={(id, patch) =>
              setFriendshipsState((prev) =>
                updateFriendshipPerson(prev, id, patch)
              )
            }
            onFinalizeEdits={() =>
              setFriendshipsState((prev) => finalizeFriendshipsState(prev))
            }
            onToggleImportant={(id) =>
              setFriendshipsState((prev) => toggleFriendshipImportant(prev, id))
            }
            onMarkContactedToday={(id) => {
              setFriendshipsState((prev) =>
                markFriendshipContactedToday(prev, id, getLocalDateKey())
              );
              showToast('Contacto registrado para hoy.');
            }}
            onClearPendingMessage={(id) => {
              setFriendshipsState((prev) =>
                clearFriendshipPendingMessage(prev, id, getLocalDateKey())
              );
              showToast('Mensaje pendiente marcado como enviado.');
            }}
            onRemovePerson={(id) =>
              setFriendshipsState((prev) => removeFriendshipPerson(prev, id))
            }
          />
        ) : viewMode === 'peladitas' ? (
          <PeladitasPanel
            state={peladitasState}
            todayKey={getLocalDateKey()}
            onAddItem={(input) => {
              setPeladitasState((prev) => addPeladitaItem(prev, input));
              showToast('Peladita guardada.');
            }}
            onUpdateItem={(id, patch) =>
              setPeladitasState((prev) => updatePeladitaItem(prev, id, patch))
            }
            onFinalizeEdits={() =>
              setPeladitasState((prev) => finalizePeladitasState(prev))
            }
            onToggleDone={(id) =>
              setPeladitasState((prev) => togglePeladitaDone(prev, id))
            }
            onToggleFavorite={(id) =>
              setPeladitasState((prev) => togglePeladitaFavorite(prev, id))
            }
            onRemoveItem={(id) =>
              setPeladitasState((prev) => removePeladitaItem(prev, id))
            }
          />
        ) : viewMode === 'habits' ? (
          <HabitColumnsBoard
            priorityHabits={priorityHabits}
            columns={habitColumns}
            onTogglePriority={(id) =>
              setPriorityHabits((prev) =>
                prev.map((h) => (h.id === id ? { ...h, done: !h.done } : h))
              )
            }
            onUpdatePriorityText={(id, text) =>
              setPriorityHabits((prev) =>
                prev.map((h) => (h.id === id ? { ...h, text } : h))
              )
            }
            onAddPriority={(text) =>
              setPriorityHabits((prev) => [
                ...prev,
                {
                  id: `ph-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                  text,
                  done: false,
                },
              ])
            }
            onDeletePriority={(id) =>
              setPriorityHabits((prev) => prev.filter((h) => h.id !== id))
            }
            onReorderPriority={handleReorderPriorityHabits}
            sheetsConfigured={isSheetsSyncConfigured(sheetsSyncConfig)}
            sheetsUrl={sheetsSyncConfig.sheetUrl || ''}
            isRefreshingPriorityFromSheets={isRefreshingPriorityHabits}
            isSavingPriorityToSheets={isSavingPriorityHabits}
            onRefreshPriorityFromSheets={() => {
              void handleRefreshPriorityHabitsFromSheets();
            }}
            onSavePriorityToSheets={() => {
              void handleSavePriorityHabitsToSheets();
            }}
            onToggleColumnItem={(columnKey, id) =>
              setHabitColumns((prev) =>
                toggleHabitInColumn(prev, columnKey, id)
              )
            }
            onUpdateColumnItemText={(columnKey, id, text) =>
              setHabitColumns((prev) =>
                updateHabitTextInColumn(prev, columnKey, id, text)
              )
            }
            onAddColumnItem={(columnKey, text) =>
              setHabitColumns((prev) => addHabitToColumn(prev, columnKey, text))
            }
            onDeleteColumnItem={(columnKey, id) =>
              setHabitColumns((prev) =>
                removeHabitFromColumn(prev, columnKey, id)
              )
            }
            onResetAllChecks={() => {
              setPriorityHabits((prev) => prev.map((h) => ({ ...h, done: false })));
              setHabitColumns((prev) => resetHabitColumnsChecks(prev));
              showToast('Checks del tablero reiniciados para hoy.');
            }}
          />
        ) : viewMode === 'areas' ? (
          <GrowthAreasPanel
            columns={growthAreas}
            priorityHabits={priorityHabits}
            hourlyHabits={hourlyHabits}
            habitColumns={habitColumns}
            onAddColumn={(title, status) =>
              setGrowthAreas((prev) => addGrowthAreaColumn(prev, title, status))
            }
            onUpdateColumn={(columnId, patch) =>
              setGrowthAreas((prev) =>
                updateGrowthAreaColumn(prev, columnId, patch)
              )
            }
            onMoveColumn={(columnId, direction) =>
              setGrowthAreas((prev) =>
                moveGrowthAreaColumn(prev, columnId, direction)
              )
            }
            onRemoveColumn={(columnId) =>
              setGrowthAreas((prev) => removeGrowthAreaColumn(prev, columnId))
            }
            onToggleLinkedHabit={(columnId, habitId) =>
              setGrowthAreas((prev) =>
                toggleLinkedHabitOnArea(prev, columnId, habitId)
              )
            }
            onMoveLinkedHabit={(fromColumnId, toColumnId, habitId) =>
              setGrowthAreas((prev) =>
                moveLinkedHabitBetweenAreas(prev, fromColumnId, toColumnId, habitId)
              )
            }
            onAddItem={(columnId, input) =>
              setGrowthAreas((prev) => addGrowthAreaItem(prev, columnId, input))
            }
            onUpdateItem={(columnId, itemId, patch) =>
              setGrowthAreas((prev) =>
                updateGrowthAreaItem(prev, columnId, itemId, patch)
              )
            }
            onRemoveItem={(columnId, itemId) =>
              setGrowthAreas((prev) =>
                removeGrowthAreaItem(prev, columnId, itemId)
              )
            }
            onToggleHabitDone={(opt) => {
              if (opt.group === 'fundamental') {
                setPriorityHabits((prev) =>
                  prev.map((h) => (h.id === opt.id ? { ...h, done: !h.done } : h))
                );
              } else if (opt.group === 'hourly') {
                setHourlyHabits((prev) =>
                  prev.map((h) => (h.id === opt.id ? { ...h, done: !h.done } : h))
                );
              } else if (opt.group === 'column' && opt.columnKey) {
                setHabitColumns((prev) =>
                  toggleHabitInColumn(prev, opt.columnKey!, opt.id)
                );
              }
            }}
          />
        ) : (
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_1fr] gap-6 items-stretch">
          <div className="order-3 lg:order-none lg:col-start-1 lg:row-start-2 self-start min-w-0">

            {viewMode === 'closing' ? (
              <DayClosingPanel
                items={dayClosingItems}
                checkedIds={dayClosingCheckedIds}
                sheetsConfigured={isSheetsSyncConfigured(sheetsSyncConfig)}
                isRefreshing={isRefreshingDayClosing}
                isSaving={isSavingDayClosing}
                onToggleItem={handleToggleDayClosingItem}
                onSaveItems={handleSaveDayClosingItems}
                onRefreshFromSheets={handleRefreshDayClosingFromSheets}
                onResetChecks={() => setDayClosingCheckedIds([])}
              />
            ) : viewMode === 'sunday' ? (
              <SundayChecklistPanel
                items={sundayChecklist}
                isTodaySunday={isTodaySunday}
                onToggleItem={(id) =>
                  setSundayChecklist((prev) =>
                    prev.map((item) =>
                      item.id === id ? { ...item, done: !item.done } : item
                    )
                  )
                }
                onUpdateText={(id, text) =>
                  setSundayChecklist((prev) =>
                    prev.map((item) => (item.id === id ? { ...item, text } : item))
                  )
                }
                onAddItem={(text) =>
                  setSundayChecklist((prev) => [
                    ...prev,
                    {
                      id: `sun-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                      text,
                      done: false,
                    },
                  ])
                }
                onDeleteItem={(id) =>
                  setSundayChecklist((prev) => prev.filter((item) => item.id !== id))
                }
                onMoveItem={(id, direction) =>
                  setSundayChecklist((prev) => moveSundayItem(prev, id, direction))
                }
                onResetChecks={() =>
                  setSundayChecklist((prev) =>
                    prev.map((item) => ({ ...item, done: false }))
                  )
                }
                onRestoreDefaults={() =>
                  setSundayChecklist(cloneDefaultSundayChecklist())
                }
              />
            ) : viewMode === 'dashboard' ? (
              <DashboardPanel
                metrics={metrics}
                priorityHabits={priorityHabits}
                hourlyHabits={hourlyHabits}
                plannerEntries={plannerEntries}
                notesCount={notes.length}
                yearlyGoals={yearlyGoals}
                habitColumns={habitColumns}
                calmSlider={calmSlider}
                gamification={gamification}
                gamificationBreakdown={gamificationBreakdown}
                onUpdateMonthlyGoal={handleUpdateMonthlyGoal}
                onUpdateWeeklyGoal={handleUpdateWeeklyGoal}
                onAdjustPomodoroCount={(delta) =>
                  setMetrics((prev) => ({
                    ...prev,
                    pomodoroCount: Math.max(0, prev.pomodoroCount + delta),
                    todayPomodoros: Math.max(0, prev.todayPomodoros + delta),
                  }))
                }
                onAdjustBreathingCycles={(delta) =>
                  setMetrics((prev) => ({
                    ...prev,
                    breathingCycles: Math.max(0, prev.breathingCycles + delta),
                    todayBreathingCycles: Math.max(
                      0,
                      prev.todayBreathingCycles + delta
                    ),
                  }))
                }
                onExportFullBackup={handleExportFullBackup}
                onImportFullBackup={handleImportFullBackup}
                onShowToast={showToast}
              />
            ) : viewMode === 'routine' ? (
              <RoutineStepCard
                step={step}
                energy={energy}
                onSelectEnergy={setEnergy}
                onStartMorning={() => goToStep(1)}
                earlySleepPromptVisible={isEarlySleepPromptActive(gamification.today)}
                earlySleepYesPoints={Math.abs(gamification.rules.lateSleep)}
                earlySleepNoPoints={gamification.rules.lateSleep}
                onAnswerEarlySleep={(answer) => {
                  setGamification((prev) => answerEarlySleep(prev, answer));
                  showToast(
                    answer === 'yes'
                      ? `Dormiste temprano (+${Math.abs(gamification.rules.lateSleep)} pt).`
                      : `Registrado (${gamification.rules.lateSleep} pt).`
                  );
                }}
                secondsLeft={secondsLeft}
                totalSeconds={totalSeconds}
                isRunning={isRunning}
                onToggleRun={() => setIsRunning((prev) => !prev)}
                onAddTwoMinutes={() => {
                  setSecondsLeft((prev) => prev + 120);
                  setTotalSeconds((prev) => Math.max(prev + 120, secondsLeft + 120));
                }}
                onNextStep={() => goToStep((step + 1) as RoutineStep)}
                onSkipStep={() => goToStep((step + 1) as RoutineStep)}
                movementIntensity={movementIntensity}
                onSelectMovement={(intensity) => {
                  cancelSpeech();
                  halfwaySpokenRef.current = false;
                  setMovementIntensity(intensity);
                  const secs =
                    timerOverrideSeconds ?? getMovementSeconds(intensity, energy);
                  prevSecondsRef.current = secs;
                  setSecondsLeft(secs);
                  setTotalSeconds(secs);
                  setIsRunning(false);
                }}
                selectedFastingTime={selectedFastingTime}
                onSelectFastingTime={setSelectedFastingTime}
                onConfirmFasting={() => {
                  const targetTimestampMs =
                    computeFastingTargetTimestamp(selectedFastingTime);
                  setFasting({
                    active: true,
                    targetTimeHHMM: selectedFastingTime,
                    targetTimestampMs,
                  });
                  setFastingRemainingSeconds(
                    computeFastingRemainingSeconds(targetTimestampMs)
                  );
                  goToStep(5);
                }}
                onNoFastingToday={() => {
                  setFasting({
                    active: false,
                    targetTimeHHMM: selectedFastingTime,
                    targetTimestampMs: null,
                  });
                  goToStep(5);
                }}
                fastingActive={fasting.active}
                fastingTargetTimeHHMM={fasting.targetTimeHHMM}
                fastingRemainingSeconds={fastingRemainingSeconds}
                plan={plan}
                secondaryGoals={compass.secondaryGoals}
                plannerSummary={plannerEnergySummary}
                onChangeSecondaryGoal={(index, text) =>
                  setCompass((prev) => {
                    const next = [...prev.secondaryGoals] as DailyCompass['secondaryGoals'];
                    next[index] = { ...next[index], text };
                    return { ...prev, secondaryGoals: next };
                  })
                }
                onFocusPlanner={() => setOpenModesToken((n) => n + 1)}
                onChangePlan={(field, value) =>
                  setPlan((prev) => ({ ...prev, [field]: value }))
                }
                onFinishRoutine={() => {
                  if (
                    compass.objective.trim() === '' &&
                    plan.priority.trim() !== ''
                  ) {
                    setCompass((prev) => ({
                      ...prev,
                      objective: plan.priority.trim(),
                    }));
                  }
                  goToStep(6);
                }}
                onRestartRoutine={() => {
                  setToastMessage(null);
                  setIsRunning(false);
                  setStep(0);
                }}
                onShowToast={showToast}
                planningTips={planningTips}
                planningTipsCheckedIds={planningTipsCheckedIds}
                onTogglePlanningTip={handleTogglePlanningTip}
                onSavePlanningTips={handleSavePlanningTips}
                isSavingTips={isSavingTips}
                sheetsUrl={sheetsSyncConfig.sheetUrl || ''}
                sheetsConfigured={isSheetsSyncConfigured(sheetsSyncConfig)}
                isRefreshingTips={isRefreshingTips}
                onRefreshTipsFromSheets={() => void handleRefreshTipsFromSheets()}
                onOpenSheetsSettings={() => setSettingsModalOpen(true)}
              />
            ) : (
              <PomodoroCard
                durationMinutes={pomodoroMinutes}
                secondsLeft={pomodoroSecondsLeft}
                totalSeconds={pomodoroTotalSeconds}
                isRunning={pomodoroRunning}
                ttsEnabled={ttsConfig.enabled}
                halfwayMessage={ttsConfig.halfwayMessage}
                endMessage={ttsConfig.endMessage}
                objective={pomodoroSession.objective}
                closingNote={pomodoroSession.closingNote}
                closingChecklist={pomodoroSession.closingChecklist}
                showCheckIn={pomodoroCheckInOpen}
                sessionKind={pomodoroKind}
                selectedHabitRef={pomodoroSession.selectedHabitRef}
                priorityHabits={priorityHabits}
                hourlyHabits={hourlyHabits}
                activeBlock={activePlannerBlock}
                onUseActiveBlock={() => {
                  if (!activePlannerBlock) return;
                  setPomodoroSession((prev) => ({
                    ...prev,
                    objective: activePlannerBlock.text,
                  }));
                  showToast(
                    `Objetivo actualizado desde ${activePlannerBlock.label}.`
                  );
                }}
                onChangeObjective={(value) =>
                  setPomodoroSession((prev) => ({ ...prev, objective: value }))
                }
                onChangeClosingNote={(value) =>
                  setPomodoroSession((prev) => ({ ...prev, closingNote: value }))
                }
                onToggleClosingCheck={(key) => {
                  const nextChecklist = {
                    ...pomodoroSession.closingChecklist,
                    [key]: !pomodoroSession.closingChecklist[key],
                  };
                  setPomodoroSession((prev) => ({
                    ...prev,
                    closingChecklist: nextChecklist,
                  }));
                  if (Object.values(nextChecklist).every(Boolean)) {
                    const result = recordClosingChecklistCompleted(gamification);
                    if (result.awarded) {
                      setGamification(result.state);
                      showToast(
                        `Checklist de cierre completado (${formatSignedPoints(gamification.rules.pomodoroChecklist)} pts).`
                      );
                    }
                  }
                }}
                onResetClosingChecklist={() => {
                  setPomodoroSession((prev) => ({
                    ...prev,
                    closingChecklist: createEmptyClosingChecklist(),
                  }));
                  setGamification((g) => resetClosingChecklistCycle(g));
                }}
                onOpenCheckIn={() => {
                  setPomodoroRunning(false);
                  setPomodoroCheckInOpen(true);
                }}
                onCheckInWalk={handleCheckInWalk}
                onCheckInEasy={handleCheckInEasy}
                onCheckInReorganize={handleCheckInReorganize}
                onCheckInContinue={handleCheckInContinue}
                onChangeSelectedHabitRef={(ref) =>
                  setPomodoroSession((prev) => ({
                    ...prev,
                    selectedHabitRef: ref,
                  }))
                }
                onToggleSelectedHabit={() => {
                  const ref = pomodoroSession.selectedHabitRef;
                  if (ref.startsWith('priority:')) {
                    const id = ref.slice('priority:'.length);
                    setPriorityHabits((prev) =>
                      prev.map((h) => (h.id === id ? { ...h, done: !h.done } : h))
                    );
                  } else if (ref.startsWith('hourly:')) {
                    const id = ref.slice('hourly:'.length);
                    setHourlyHabits((prev) =>
                      prev.map((h) => (h.id === id ? { ...h, done: !h.done } : h))
                    );
                  }
                }}
                onChangeDurationMinutes={handleChangePomodoroMinutes}
                onToggleRun={() => setPomodoroRunning((prev) => !prev)}
                onReset={handleResetPomodoro}
              />
            )}
          </div>

          <div className="order-1 lg:order-none lg:col-start-1 lg:row-start-1 lg:relative min-h-0 min-w-0">
            <div className="lg:absolute lg:inset-0 flex flex-col min-h-0">
              <PlannerBacklogSidebar
                entries={plannerEntries}
                backlogItems={plannerBacklog}
                onPromoteYesterday={handlePromoteYesterdayToToday}
                onToggleYesterdayDone={handlePlannerToggleDone}
                onDeleteYesterday={(yesterdayKey) => {
                  setPlannerEntries((prev) => deletePlannerEntry(prev, yesterdayKey));
                  showToast('Pendiente de ayer eliminado.');
                }}
                onQuickSendToPlanner={handleQuickSendBacklogToPlanner}
                onAddBacklogItem={(input) =>
                  setPlannerBacklog((prev) => addPlannerBacklogItem(prev, input))
                }
                onUpdateBacklogItem={(id, patch) =>
                  setPlannerBacklog((prev) => updatePlannerBacklogItem(prev, id, patch))
                }
                onRemoveBacklogItem={(id) =>
                  setPlannerBacklog((prev) => removePlannerBacklogItem(prev, id))
                }
                onReorderBacklogItems={(fromId, toId) =>
                  setPlannerBacklog((prev) => reorderPlannerBacklogItems(prev, fromId, toId))
                }
                onDropPlannerRowToYesterday={(payload: PlannerRowDragPayload) => {
                  if (payload.slotKey.startsWith('ayer_')) return;
                  setPlannerEntries((prev) =>
                    movePlannerSlotToYesterday(prev, payload.slotKey)
                  );
                  showToast('Movida a «De ayer».');
                }}
                onDropPlannerRowToConsider={(
                  payload: PlannerRowDragPayload,
                  beforeItemId?: string
                ) => {
                  setPlannerBacklog((prev) =>
                    insertPlannerBacklogItemBefore(
                      prev,
                      {
                        text: payload.text,
                        mode: payload.mode,
                        done: payload.done,
                      },
                      beforeItemId
                    )
                  );
                  setPlannerEntries((prev) => deletePlannerEntry(prev, payload.slotKey));
                  showToast('Movida a «Tareas por considerar».');
                }}
              />
            </div>
          </div>

          <div className="order-2 lg:order-none lg:col-start-2 lg:row-start-1 min-w-0">
            <DayPlanner
              entries={plannerEntries}
              currentMinutesOfDay={effectiveMinutesOfDay}
              forceOpenModesToken={openModesToken}
              mainObjectiveText={compass.objective}
              secondaryGoals={compass.secondaryGoals}
              focusTasks={unifiedFocusTasks}
              onAddFocusTask={(text, mode) =>
                setPlannerBacklog((prev) =>
                  addPlannerBacklogItem(prev, {
                    kind: 'task',
                    text,
                    color: colorForPlannerMode(mode),
                    mode,
                  })
                )
              }
              onRemoveFocusTask={(id) =>
                setPlannerBacklog((prev) => removePlannerBacklogItem(prev, id))
              }
              recurringTasks={recurringTasks}
              todayKey={getLocalDateKey()}
              onAddRecurringTask={(input) => {
                const todayKey = getLocalDateKey();
                const updated = addRecurringTask(recurringTasks, input);
                setRecurringTasks(updated);
                const applied = applyRecurringTasksToPlanner(
                  plannerEntries,
                  updated,
                  todayKey,
                  generateHalfHourSlots(6, 22)
                );
                if (applied.addedCount > 0) {
                  setPlannerEntries(applied.entries);
                  showToast('Tarea recurrente programada y agregada al planeador de hoy.');
                } else {
                  showToast('Tarea recurrente programada.');
                }
              }}
              onUpdateRecurringTask={(id, patch) => {
                const previous = recurringTasks.find((t) => t.id === id);
                setRecurringTasks((prev) =>
                  updateRecurringTask(prev, id, {
                    ...patch,
                    hasModePatch: true,
                  })
                );
                if (previous) {
                  setPlannerEntries((prev) => {
                    const prevLower = previous.text.trim().toLowerCase();
                    const nextEntries = { ...prev };
                    let updated = false;
                    for (const [slotKey, entry] of Object.entries(nextEntries)) {
                      if (
                        entry &&
                        (entry.recurring ||
                          entry.text.trim().toLowerCase() === prevLower) &&
                        entry.text.trim().toLowerCase() === prevLower
                      ) {
                        const updatedEntry = {
                          ...entry,
                          text: patch.text.trim(),
                          recurring: true,
                          ...(patch.mode ? { mode: patch.mode } : {}),
                        };
                        if (!patch.mode) delete updatedEntry.mode;
                        if (
                          patch.timeSlot !== slotKey &&
                          !nextEntries[patch.timeSlot]?.text?.trim()
                        ) {
                          delete nextEntries[slotKey];
                          nextEntries[patch.timeSlot] = updatedEntry;
                        } else {
                          nextEntries[slotKey] = updatedEntry;
                        }
                        updated = true;
                        break;
                      }
                    }
                    return updated ? nextEntries : prev;
                  });
                }
                showToast('Tarea recurrente actualizada.');
              }}
              onToggleRecurringTask={(id) =>
                setRecurringTasks((prev) => toggleRecurringTaskActive(prev, id))
              }
              onRemoveRecurringTask={(id) =>
                setRecurringTasks((prev) => removeRecurringTask(prev, id))
              }
              onAddTodaySlot={() =>
                setPlannerEntries((prev) => ensureExtraTodayPlannerSlot(prev).entries)
              }
              matrixGroups={getEffectiveMatrix(periodPlanner).groups.map((g) => ({
                id: g.id,
                emoji: g.emoji,
                label: g.label,
              }))}
              onSendToTomorrow={(slotKey, options) => {
                const todayKey = getLocalDateKey();
                const tomorrowKey = formatLocalDateKey(
                  addDays(parseLocalDateKey(todayKey), 1)
                );
                const movedRes = movePlannerSlotToTomorrow(plannerEntries, slotKey);
                if (!movedRes.moved) return;
                const syncToMatrix = options?.syncToMatrix ?? true;
                const matrixRes = scheduleTaskOnDateAndMatrix(periodPlanner, {
                  dateKey: tomorrowKey,
                  text: movedRes.moved.text,
                  mode: movedRes.moved.mode,
                  groupId: options?.groupId ?? null,
                  syncToMatrix,
                });
                setPlannerEntries(movedRes.entries);
                setPeriodPlanner(matrixRes.state);
                if (syncToMatrix && matrixRes.matrixGroupLabel) {
                  showToast(
                    matrixRes.addedToMatrix
                      ? `Enviada a Mañana y reflejada en Matriz (${matrixRes.matrixGroupLabel}).`
                      : `Enviada a Mañana (ya estaba en Matriz para mañana).`
                  );
                } else {
                  showToast('Enviada a Mañana y al calendario.');
                }
              }}
              onSendToDate={(slotKey, targetDateKey, options) => {
                if (!/^\d{4}-\d{2}-\d{2}$/.test(targetDateKey)) return;
                const todayKey = getLocalDateKey();
                const tomorrowKey = formatLocalDateKey(
                  addDays(parseLocalDateKey(todayKey), 1)
                );
                const sourceEntry = plannerEntries[slotKey];
                if (!sourceEntry || !sourceEntry.text.trim()) return;

                if (targetDateKey === tomorrowKey) {
                  const movedRes = movePlannerSlotToTomorrow(plannerEntries, slotKey);
                  if (!movedRes.moved) return;
                  const matrixRes = scheduleTaskOnDateAndMatrix(periodPlanner, {
                    dateKey: tomorrowKey,
                    text: movedRes.moved.text,
                    mode: movedRes.moved.mode,
                    groupId: options.groupId,
                    syncToMatrix: options.syncToMatrix,
                  });
                  setPlannerEntries(movedRes.entries);
                  setPeriodPlanner(matrixRes.state);
                  if (options.syncToMatrix && matrixRes.matrixGroupLabel) {
                    showToast(
                      matrixRes.addedToMatrix
                        ? `Enviada a Mañana y reflejada en Matriz (${matrixRes.matrixGroupLabel}).`
                        : 'Enviada a Mañana (ya estaba en Matriz para mañana).'
                    );
                  } else {
                    showToast('Enviada a Mañana y al calendario.');
                  }
                  return;
                }

                const parsedTarget = parseLocalDateKey(targetDateKey);
                const friendlyDate = `${parsedTarget.getDate()} de ${MONTH_LABELS_ES[parsedTarget.getMonth()].toLowerCase()}`;

                if (targetDateKey > todayKey) {
                  const cleared = clearPlannerSlotAfterReschedule(plannerEntries, slotKey);
                  if (!cleared.removed) return;
                  const matrixRes = scheduleTaskOnDateAndMatrix(periodPlanner, {
                    dateKey: targetDateKey,
                    text: cleared.removed.text,
                    mode: cleared.removed.mode,
                    groupId: options.groupId,
                    syncToMatrix: options.syncToMatrix,
                  });
                  setPlannerEntries(cleared.entries);
                  setPeriodPlanner(matrixRes.state);
                  if (options.syncToMatrix && matrixRes.matrixGroupLabel) {
                    showToast(
                      matrixRes.addedToMatrix
                        ? `Enviada al ${friendlyDate} y reflejada en Matriz (${matrixRes.matrixGroupLabel}).`
                        : `Enviada al ${friendlyDate} (ya estaba en Matriz).`
                    );
                  } else {
                    showToast(`Enviada al ${friendlyDate} en el calendario.`);
                  }
                  return;
                }

                // Today or past date: reflect in matrix/calendar without erasing today's hourly block
                const matrixRes = scheduleTaskOnDateAndMatrix(periodPlanner, {
                  dateKey: targetDateKey,
                  text: sourceEntry.text.trim(),
                  mode: sourceEntry.mode,
                  groupId: options.groupId,
                  syncToMatrix: options.syncToMatrix,
                });
                setPeriodPlanner(matrixRes.state);
                if (options.syncToMatrix && matrixRes.matrixGroupLabel) {
                  showToast(
                    matrixRes.addedToMatrix
                      ? `Reflejada el ${friendlyDate} en Matriz (${matrixRes.matrixGroupLabel}).`
                      : `Esa tarea ya estaba el ${friendlyDate} en Matriz.`
                  );
                } else {
                  showToast(`Guardada el ${friendlyDate} en el calendario.`);
                }
              }}
              onApplyRecurringToday={() => {
                const res = applyRecurringTasksToPlanner(
                  plannerEntries,
                  recurringTasks,
                  getLocalDateKey(),
                  generateHalfHourSlots(6, 22)
                );
                if (res.addedCount > 0) {
                  setPlannerEntries(res.entries);
                  showToast(
                    res.addedCount === 1
                      ? 'Se agregó 1 tarea recurrente a hoy.'
                      : `Se agregaron ${res.addedCount} tareas recurrentes a hoy.`
                  );
                } else {
                  showToast('No hay tareas recurrentes pendientes por agregar hoy.');
                }
              }}
              onSetAsMainGoal={(_slotKey, text) => {
                const todayKey = getLocalDateKey();
                setCompass((prev) => ({
                  ...prev,
                  objective: text,
                  objectiveDone: false,
                }));
                setPeriodPlanner((prev) => setDailyObjective(prev, todayKey, text));
                showToast('Marcada como objetivo principal de hoy.');
              }}
              onSetAsSecondaryGoal={(_slotKey, text, targetIndex) => {
                setCompass((prev) => {
                  const next = [
                    ...prev.secondaryGoals,
                  ] as DailyCompass['secondaryGoals'];
                  next[targetIndex] = {
                    ...next[targetIndex],
                    text,
                    done: false,
                  };
                  return { ...prev, secondaryGoals: next };
                });
                showToast(`Enviada a objetivo secundario ${targetIndex + 1}.`);
              }}
              onSendToPomodoro={(_slotKey, text, mode) => {
                setPomodoroSession((prev) => ({ ...prev, objective: text }));
                setViewMode('pomodoro');
                showToast(
                  `Bloque cargado en Pomodoro${
                    mode ? ` (${PLANNER_MODE_META[mode].shortLabel})` : ''
                  }.`
                );
              }}
              onChangeText={handlePlannerChangeText}
              onChangeNote={handlePlannerChangeNote}
              onToggleDone={handlePlannerToggleDone}
              onDeleteEntry={(slotKey) => {
                const existed = slotKey in plannerEntries;
                if (!existed) return;
                setPlannerEntries((prev) => deletePlannerEntry(prev, slotKey));
                showToast('Actividad borrada del planeador.');
              }}
              onChangeMode={(slotKey, mode) =>
                setPlannerEntries((prev) => {
                  const existing = prev[slotKey] ?? { text: '', done: false };
                  const hasNote = Boolean(existing.note && existing.note.trim().length > 0);
                  const next = { ...prev };
                  if (mode) {
                    next[slotKey] = {
                      text: existing.text,
                      done: existing.done,
                      mode,
                      ...(existing.recurring ? { recurring: true } : {}),
                      ...(hasNote ? { note: existing.note } : {}),
                    };
                  } else if (
                    existing.text.trim().length > 0 ||
                    existing.done ||
                    hasNote
                  ) {
                    next[slotKey] = {
                      text: existing.text,
                      done: existing.done,
                      ...(existing.recurring ? { recurring: true } : {}),
                      ...(hasNote ? { note: existing.note } : {}),
                    };
                  } else {
                    delete next[slotKey];
                  }
                  return next;
                })
              }
              onDuplicateAndPush={(slots, sourceKey) => {
                setPlannerEntries((prev) => {
                  const res = duplicatePlannerSlotAndPush(
                    prev,
                    slots,
                    sourceKey,
                    recurringTasks.map((t) => t.text)
                  );
                  if (!res.targetKey) {
                    showToast('Escribe una tarea o elige un modo antes de duplicar.');
                  } else if (res.overflowedToTomorrow) {
                    showToast(
                      'Se duplicó la tarea y el último pendiente pasó a Mañana.'
                    );
                  } else {
                    showToast(
                      'Se duplicó la tarea en la siguiente media hora y se recorrió todo.'
                    );
                  }
                  return res.entries;
                });
              }}
              onPushForward30Min={(slots, currentSlotKey) => {
                setPlannerEntries((prev) => {
                  const res = pushPlannerForward30Min(
                    prev,
                    slots,
                    currentSlotKey,
                    recurringTasks.map((t) => t.text)
                  );
                  if (res.movedCount === 0) {
                    showToast('No hay tareas desde la hora actual para empujar.');
                  } else if (res.overflowedToTomorrow) {
                    showToast(
                      'Todo se recorrió +30 min y el último pendiente pasó a Mañana.'
                    );
                  } else {
                    showToast('Todo se recorrió media hora desde la hora actual.');
                  }
                  return res.entries;
                });
              }}
              onReorderRows={(orderedKeys, fromKey, toKey) => {
                setPlannerEntries((prev) =>
                  reorderPlannerRows(prev, orderedKeys, fromKey, toKey)
                );
              }}
              onDropExternalTask={handlePlaceTaskInPlannerSlot}
            />
          </div>

          <div className="order-4 lg:order-none lg:col-start-2 lg:row-start-2 space-y-6 self-start min-w-0">
            <TtsMessagesPanel
              config={ttsConfig}
              onToggleEnabled={() =>
                setTtsConfig((prev) => {
                  const nextEnabled = !prev.enabled;
                  if (!nextEnabled) cancelSpeech();
                  return { ...prev, enabled: nextEnabled };
                })
              }
              onChangeHalfwayMessage={(value) =>
                setTtsConfig((prev) => ({ ...prev, halfwayMessage: value }))
              }
              onChangeEndMessage={(value) =>
                setTtsConfig((prev) => ({ ...prev, endMessage: value }))
              }
              onTestMessage={(message) => {
                const trimmed = message.trim();
                if (!trimmed) {
                  showToast('Escribe un mensaje primero para probarlo.');
                  return;
                }
                const res = speakMessageSpanish(trimmed);
                showToast(
                  res.spoken
                    ? `Leyendo en voz alta: "${trimmed}"`
                    : `Vista previa del aviso: "${trimmed}"`
                );
              }}
            />

            <ThoughtBox
              recipientEmail={recipientEmail}
              onChangeRecipientEmail={setRecipientEmail}
              dailyObjective={compass.objective || plan.priority}
              notes={notes}
              onSaveAndSendNote={(note) => setNotes((prev) => [note, ...prev])}
              onUpdateNoteTags={(id, tags) =>
                setNotes((prev) =>
                  prev.map((n) => (n.id === id ? { ...n, tags } : n))
                )
              }
              onDeleteNote={(id) =>
                setNotes((prev) => prev.filter((n) => n.id !== id))
              }
              onShowToast={showToast}
            />
          </div>
        </div>
        )}

        <DayReviewBar
          state={dayReview}
          todayKey={getLocalDateKey()}
          onChangeValueForDate={(targetDateKey, questionId, value) =>
            setDayReview((prev) =>
              updateDayReviewValueForDate(
                prev,
                targetDateKey,
                questionId,
                value,
                getLocalDateKey()
              )
            )
          }
          onUpdateLabel={(questionId, label) =>
            setDayReview((prev) =>
              updateDayReviewQuestionLabel(prev, questionId, label)
            )
          }
          onAddQuestion={(label) =>
            setDayReview((prev) => addDayReviewQuestion(prev, label))
          }
          onRemoveQuestion={(questionId) =>
            setDayReview((prev) => removeDayReviewQuestion(prev, questionId))
          }
          onResetDefaults={() =>
            setDayReview((prev) => resetDayReviewQuestions(prev))
          }
        />
      </main>

      <HabitsModal
        isOpen={habitsModalOpen}
        initialTab={habitsModalTab}
        priorityHabits={priorityHabits}
        hourlyHabits={hourlyHabits}
        onClose={() => setHabitsModalOpen(false)}
        onTogglePriority={(id) =>
          setPriorityHabits((prev) =>
            prev.map((h) => (h.id === id ? { ...h, done: !h.done } : h))
          )
        }
        onUpdatePriorityText={(id, text) =>
          setPriorityHabits((prev) =>
            prev.map((h) => (h.id === id ? { ...h, text } : h))
          )
        }
        onAddPriority={(text) =>
          setPriorityHabits((prev) => [
            ...prev,
            {
              id: `ph-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              text,
              done: false,
            },
          ])
        }
        onDeletePriority={(id) =>
          setPriorityHabits((prev) => prev.filter((h) => h.id !== id))
        }
        onReorderPriority={handleReorderPriorityHabits}
        sheetsConfigured={isSheetsSyncConfigured(sheetsSyncConfig)}
        sheetsUrl={sheetsSyncConfig.sheetUrl || ''}
        isRefreshingPriorityFromSheets={isRefreshingPriorityHabits}
        isSavingPriorityToSheets={isSavingPriorityHabits}
        onRefreshPriorityFromSheets={() => {
          void handleRefreshPriorityHabitsFromSheets();
        }}
        onSavePriorityToSheets={() => {
          void handleSavePriorityHabitsToSheets();
        }}
        onToggleHourly={(id) =>
          setHourlyHabits((prev) =>
            prev.map((h) => (h.id === id ? { ...h, done: !h.done } : h))
          )
        }
        onUpdateHourly={(id, patch) =>
          setHourlyHabits((prev) =>
            prev.map((h) => (h.id === id ? { ...h, ...patch } : h))
          )
        }
        onAddHourly={(timeHHMM, text) =>
          setHourlyHabits((prev) => [
            ...prev,
            {
              id: `hh-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              timeHHMM,
              text,
              done: false,
            },
          ])
        }
        onDeleteHourly={(id) =>
          setHourlyHabits((prev) => prev.filter((h) => h.id !== id))
        }
        onExportNow={handleExportNow}
        onFinishAndStartNewDay={handleFinishDayAndExport}
      />

      <FloatingAnchor
        expanded={floatingExpanded}
        onSetExpanded={setFloatingExpanded}
        timer={floatingTimer}
        onToggleTimer={handleToggleFloatingTimer}
        onStartPomodoroQuick={handleStartPomodoroQuick}
        fastingActive={fasting.active}
        fastingTargetTimeHHMM={fasting.targetTimeHHMM}
        fastingRemainingSeconds={fastingRemainingSeconds}
        dailyObjective={compass.objective || plan.priority}
        showEveningReminder={shouldShowEveningReminder(
          getTimeOverrideMinutesFromSearch(window.location.search) ??
            currentMinutesOfDay
        )}
        priorityActive={priorityActive}
        hourlyActive={hourlyActive}
        onTogglePriorityHabit={(id) =>
          setPriorityHabits((prev) =>
            prev.map((h) => (h.id === id ? { ...h, done: !h.done } : h))
          )
        }
        onToggleHourlyHabit={(id) =>
          setHourlyHabits((prev) =>
            prev.map((h) => (h.id === id ? { ...h, done: !h.done } : h))
          )
        }
        plannerEntries={plannerEntries}
        currentMinutesOfDay={effectiveMinutesOfDay}
        onPlannerChangeText={(timeHHMM, text) =>
          setPlannerEntries((prev) => ({
            ...prev,
            [timeHHMM]: {
              text,
              done: prev[timeHHMM]?.done ?? false,
              ...(prev[timeHHMM]?.mode ? { mode: prev[timeHHMM].mode } : {}),
            },
          }))
        }
        onPlannerToggleDone={(timeHHMM) =>
          setPlannerEntries((prev) => {
            const existing = prev[timeHHMM];
            if (!existing || !existing.text.trim()) return prev;
            return {
              ...prev,
              [timeHHMM]: {
                ...existing,
                done: !existing.done,
              },
            };
          })
        }
        pipSupported={pipSupported}
        pipWindow={pipWindow}
        onTogglePipWindow={handleTogglePipWindow}
      />

      <EmergencyRegulationModal
        isOpen={emergencyModalOpen}
        state={regulationState}
        sheetsConfigured={isSheetsSyncConfigured(sheetsSyncConfig)}
        sheetsUrl={sheetsSyncConfig.sheetUrl || ''}
        isRefreshingFromSheets={isRefreshingEmergency}
        isSavingToSheets={isSavingEmergency}
        onClose={() => {
          setRegulationState((prev) => finalizeRegulationState(prev));
          setEmergencyModalOpen(false);
        }}
        onToggleItem={(id) =>
          setRegulationState((prev) => toggleRegulationItem(prev, id))
        }
        onAddItem={(text) =>
          setRegulationState((prev) => addRegulationItem(prev, text))
        }
        onUpdateItem={(id, text) =>
          setRegulationState((prev) => updateRegulationItem(prev, id, text))
        }
        onRemoveItem={(id) =>
          setRegulationState((prev) => removeRegulationItem(prev, id))
        }
        onResetChecks={() =>
          setRegulationState((prev) => resetRegulationChecks(prev))
        }
        onRestoreDefaults={() =>
          setRegulationState(restoreDefaultRegulationItems())
        }
        onRefreshFromSheets={handleRefreshEmergencyFromSheets}
        onFinishEdit={() => {
          void handleSaveEmergencyToSheets();
        }}
      />

      <PresenceCounterModal
        isOpen={presenceModalOpen}
        state={presenceState}
        isRunning={presenceRunning}
        elapsedSeconds={presenceElapsedSeconds}
        onClose={() => {
          setPresenceState((prev) => finalizePresenceChecklist(prev));
          setPresenceModalOpen(false);
        }}
        onChangeType={(type) =>
          setPresenceState((prev) => setPresenceSelectedType(prev, type))
        }
        onStart={handleStartPresence}
        onStop={handleStopPresence}
        onResetTimer={handleResetPresenceTimer}
        onSaveSession={(durationSeconds, note, type) => {
          setPresenceState((prev) =>
            addPresenceSession(prev, { durationSeconds, note, type })
          );
          showToast('Sesión de presencia guardada.');
        }}
        onDeleteSession={(sessionId) =>
          setPresenceState((prev) => removePresenceSession(prev, sessionId))
        }
        onToggleChecklistItem={(id) =>
          setPresenceState((prev) => togglePresenceChecklistItem(prev, id))
        }
        onAddChecklistItem={(text) =>
          setPresenceState((prev) => addPresenceChecklistItem(prev, text))
        }
        onUpdateChecklistItem={(id, text) =>
          setPresenceState((prev) => updatePresenceChecklistItem(prev, id, text))
        }
        onRemoveChecklistItem={(id) =>
          setPresenceState((prev) => removePresenceChecklistItem(prev, id))
        }
        onResetChecklistChecks={() =>
          setPresenceState((prev) => resetPresenceChecklistChecks(prev))
        }
        onRestoreChecklistDefaults={() =>
          setPresenceState((prev) => restoreDefaultPresenceChecklist(prev))
        }
      />

      <MobileBottomNav
        activeView={viewMode}
        pomodoroRunning={pomodoroRunning}
        onSelectView={(nextView) => {
          const alreadyOnSame = viewMode === nextView;
          if (nextView === 'pomodoro') {
            handleSelectPomodoroTab();
          } else {
            setViewMode(nextView);
          }
          window.requestAnimationFrame(() => {
            if (nextView === 'routine' && alreadyOnSame) {
              window.scrollTo({ top: 0, behavior: 'smooth' });
              return;
            }
            const anchor = document.getElementById('main-view-anchor');
            if (anchor) {
              anchor.scrollIntoView({ behavior: 'smooth', block: 'start' });
            } else {
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }
          });
        }}
      />
      <OfflineIndicator />
    </div>

    <SettingsModal
      isOpen={settingsModalOpen}
      config={sheetsSyncConfig}
      isSyncing={isSheetsSyncing}
      remoteSyncBlocked={remoteSyncBlocked}
      remoteSyncError={remoteSyncError}
      onClose={() => setSettingsModalOpen(false)}
      onSaveConfig={(patch) => {
        const prev = sheetsSyncConfigRef.current;
        const nextUrl =
          typeof patch.endpointUrl === 'string'
            ? patch.endpointUrl
            : prev.endpointUrl;
        const nextToken =
          typeof patch.token === 'string' ? patch.token : prev.token;
        const credentialsChanged =
          nextUrl !== prev.endpointUrl || nextToken !== prev.token;
        if (credentialsChanged) {
          if (autoPushTimerRef.current !== null) {
            window.clearTimeout(autoPushTimerRef.current);
            autoPushTimerRef.current = null;
          }
          remoteSyncReadyRef.current = false;
          hasPendingLocalPushRef.current = false;
          lastSyncedRemoteISORef.current = null;
          lastLocalEditISORef.current = null;
          versionCheckUnsupportedRef.current = false;
          setRemoteSyncBlocked(false);
          setRemoteSyncError(null);
          lastKnownFingerprintRef.current = syncDataFingerprintRef.current;
        }
        setSheetsSyncConfig((current) => ({
          ...current,
          ...patch,
          ...(credentialsChanged
            ? { lastRemoteUpdatedAtISO: null, lastLocalEditISO: null }
            : {}),
        }));
      }}
      onDisconnect={() => {
        if (autoPushTimerRef.current !== null) {
          window.clearTimeout(autoPushTimerRef.current);
          autoPushTimerRef.current = null;
        }
        hasPendingLocalPushRef.current = false;
        lastSyncedRemoteISORef.current = null;
        lastLocalEditISORef.current = null;
        versionCheckUnsupportedRef.current = false;
        remoteSyncReadyRef.current = false;
        setRemoteSyncBlocked(false);
        setRemoteSyncError(null);
        setSheetsSyncConfig(createDefaultSheetsSyncConfig());
      }}
      onPushNow={handlePushToSheetsNow}
      onPullNow={handlePullFromSheetsNow}
      onRetryRemoteCheck={() => {
        lastSyncErrorToastMsRef.current = 0;
        void checkAndPullIfNewer({
          showToastOnUpdate: true,
          showToastOnError: true,
        });
      }}
      onExportFullSheet={handleExportFullSheet}
    />

    <ToastBanner
      message={toastMessage}
      position={emergencyModalOpen || presenceModalOpen ? 'top' : 'bottom'}
      onDismiss={() => setToastMessage(null)}
    />
    </>
  );
}
