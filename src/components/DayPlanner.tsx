import { DragEvent, FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDownToLine,
  ArrowRight,
  CalendarDays,
  Check,
  CopyPlus,
  GripVertical,
  MoreHorizontal,
  Pencil,
  Plus,
  Repeat,
  SlidersHorizontal,
  StickyNote,
  Target,
  Timer,
  Trash2,
  X,
} from 'lucide-react';
import { formatTime12Hour } from '../utils/anclaLogic';
import {
  PLANNER_MODE_META,
  PLANNER_MODE_ORDER,
  PLANNER_TODAY_KEY,
  PLANNER_TOMORROW_KEY,
  PlannerEnergyMode,
  PlannerEntries,
  computePlannerEnergySummary,
  countPlannerEntries,
  formatDurationEs,
  generateHalfHourSlots,
  getCurrentHalfHourKey,
  getModeMinutesFromSummary,
  getTodayPlannerKeys,
  getYesterdayPlannerKeys,
} from '../utils/dayPlanner';
import {
  FocusTaskTemplate,
  getFocusTasksForMode,
  sortFocusTasksForSlot,
} from '../utils/focusTasks';
import {
  DEFAULT_WEEKDAYS,
  RecurringTask,
  WEEKDAY_OPTIONS,
  formatRecurringDaysLabel,
  isRecurringTaskExpired,
} from '../utils/recurringTasks';
import {
  addDays,
  formatLocalDateKey,
  getMondayOfWeek,
  parseLocalDateKey,
} from '../utils/periodPlanner';
import {
  EXTERNAL_DRAG_MIME,
  EXTERNAL_DRAG_TEXT_PREFIX,
  ExternalPlannerDragPayload,
  parseExternalDragPayload,
} from '../utils/plannerBacklog';

function pickDefaultMatrixAreaId(
  groups: ReadonlyArray<{ id: string; emoji: string; label: string }>,
  mode?: PlannerEnergyMode
): string {
  if (groups.length === 0) return '';
  if (mode === 'focus') {
    const match = groups.find(
      (g) =>
        g.id === 'grp-focus' ||
        g.label.toLowerCase().includes('enfoque') ||
        g.label.toLowerCase().includes('focus')
    );
    if (match) return match.id;
  }
  if (mode === 'habitos') {
    const match = groups.find(
      (g) =>
        g.label.toLowerCase().includes('hábito') ||
        g.label.toLowerCase().includes('habito') ||
        g.label.toLowerCase().includes('personal')
    );
    if (match) return match.id;
  }
  if (mode === 'urgente') {
    const match = groups.find(
      (g) =>
        g.id === 'grp-key' ||
        g.label.toLowerCase().includes('clave') ||
        g.label.toLowerCase().includes('urgent')
    );
    if (match) return match.id;
  }
  return groups[0].id;
}

interface DayPlannerProps {
  entries: PlannerEntries;
  currentMinutesOfDay: number;
  forceOpenModesToken?: number;
  onChangeText: (slotKey: string, text: string) => void;
  onChangeNote?: (slotKey: string, note: string) => void;
  onToggleDone: (slotKey: string) => void;
  onChangeMode: (slotKey: string, mode: PlannerEnergyMode | undefined) => void;
  onDuplicateAndPush: (slots: string[], sourceKey: string) => void;
  onSendToPomodoro: (slotKey: string, text: string, mode?: PlannerEnergyMode) => void;
  onPushForward30Min: (slots: string[], currentSlotKey: string) => void;
  onReorderRows: (orderedKeys: string[], fromKey: string, toKey: string) => void;
  mainObjectiveText?: string;
  secondaryGoals?: ReadonlyArray<{ id: string; text: string; done: boolean }>;
  onSetAsMainGoal?: (slotKey: string, text: string) => void;
  onSetAsSecondaryGoal?: (slotKey: string, text: string, targetIndex: 0 | 1 | 2) => void;
  focusTasks?: FocusTaskTemplate[];
  onAddFocusTask?: (text: string, mode: PlannerEnergyMode) => void;
  onRemoveFocusTask?: (id: string) => void;
  recurringTasks?: RecurringTask[];
  todayKey?: string;
  onAddRecurringTask?: (input: {
    text: string;
    timeSlot: string;
    mode?: PlannerEnergyMode;
    daysOfWeek: number[];
    startDate?: string;
    endDate?: string;
  }) => void;
  onUpdateRecurringTask?: (
    id: string,
    patch: {
      text: string;
      timeSlot: string;
      mode?: PlannerEnergyMode;
      daysOfWeek: number[];
      startDate?: string;
      endDate?: string;
    }
  ) => void;
  onToggleRecurringTask?: (id: string) => void;
  onRemoveRecurringTask?: (id: string) => void;
  onApplyRecurringToday?: () => void;
  onAddTodaySlot?: () => void;
  matrixGroups?: ReadonlyArray<{ id: string; emoji: string; label: string }>;
  onSendToTomorrow?: (
    slotKey: string,
    options?: { groupId?: string | null; syncToMatrix?: boolean }
  ) => void;
  onSendToDate?: (
    slotKey: string,
    targetDateKey: string,
    options: { groupId: string | null; syncToMatrix: boolean }
  ) => void;
  onDeleteEntry?: (slotKey: string) => void;
  onDropExternalTask?: (
    targetSlotKey: string,
    payload: ExternalPlannerDragPayload,
    orderedSlots: string[]
  ) => void;
}

export function DayPlanner({
  entries,
  currentMinutesOfDay,
  forceOpenModesToken,
  onChangeText,
  onChangeNote,
  onToggleDone,
  onChangeMode,
  onDuplicateAndPush,
  onSendToPomodoro,
  onPushForward30Min,
  onReorderRows,
  mainObjectiveText = '',
  secondaryGoals = [],
  onSetAsMainGoal,
  onSetAsSecondaryGoal,
  focusTasks = [],
  onAddFocusTask,
  onRemoveFocusTask,
  recurringTasks = [],
  todayKey = '',
  onAddRecurringTask,
  onUpdateRecurringTask,
  onToggleRecurringTask,
  onRemoveRecurringTask,
  onApplyRecurringToday,
  onAddTodaySlot,
  matrixGroups = [],
  onSendToTomorrow,
  onSendToDate,
  onDeleteEntry,
  onDropExternalTask,
}: DayPlannerProps) {
  const [showFullDay, setShowFullDay] = useState(false);
  const [showAllModesMenu, setShowAllModesMenu] = useState(false);
  const [openRowMenuKey, setOpenRowMenuKey] = useState<string | null>(null);
  const [openNoteKey, setOpenNoteKey] = useState<string | null>(null);
  const [openScheduleKey, setOpenScheduleKey] = useState<string | null>(null);
  const [scheduleDateDraft, setScheduleDateDraft] = useState('');
  const [scheduleAreaDraft, setScheduleAreaDraft] = useState('');
  const [editingModeKey, setEditingModeKey] = useState<string | null>(null);
  const [activeFocusDrawerMode, setActiveFocusDrawerMode] =
    useState<PlannerEnergyMode | null>(null);
  const [focusDrawerShowAll, setFocusDrawerShowAll] = useState(false);
  const [focusTaskDraft, setFocusTaskDraft] = useState('');
  const [recurringDrawerOpen, setRecurringDrawerOpen] = useState(false);
  const [recText, setRecText] = useState('');
  const [recSlot, setRecSlot] = useState('09:00');
  const [recMode, setRecMode] = useState<PlannerEnergyMode | ''>('');
  const [recDays, setRecDays] = useState<number[]>(() => [...DEFAULT_WEEKDAYS]);
  const [recStartDate, setRecStartDate] = useState('');
  const [recEndDate, setRecEndDate] = useState('');
  const [editingRecId, setEditingRecId] = useState<string | null>(null);
  const [editRecText, setEditRecText] = useState('');
  const [editRecSlot, setEditRecSlot] = useState('09:00');
  const [editRecMode, setEditRecMode] = useState<PlannerEnergyMode | ''>('');
  const [editRecDays, setEditRecDays] = useState<number[]>(() => [...DEFAULT_WEEKDAYS]);
  const [editRecStartDate, setEditRecStartDate] = useState('');
  const [editRecEndDate, setEditRecEndDate] = useState('');
  const [draggingKey, setDraggingKey] = useState<string | null>(null);
  const [dragOverKey, setDragOverKey] = useState<string | null>(null);
  const [isExternalDrag, setIsExternalDrag] = useState(false);
  const sectionRef = useRef<HTMLElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);
  const currentRowRef = useRef<HTMLDivElement | null>(null);
  const inputRefs = useRef<Record<string, HTMLInputElement | null>>({});
  const focusTaskInputRef = useRef<HTMLInputElement | null>(null);
  const autoScrolledRef = useRef(false);

  useEffect(() => {
    if (!forceOpenModesToken) return;
    setShowAllModesMenu(true);
    setOpenRowMenuKey(null);
    setEditingModeKey(null);
    sectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [forceOpenModesToken]);

  const slots = useMemo(
    () => (showFullDay ? generateHalfHourSlots(0, 23) : generateHalfHourSlots(6, 22)),
    [showFullDay]
  );

  const todayKeys = useMemo(
    () => getTodayPlannerKeys(entries),
    [entries]
  );

  const yesterdayKeys = useMemo(
    () => getYesterdayPlannerKeys(entries),
    [entries]
  );

  const orderedKeys = useMemo(
    () => [...todayKeys, ...slots, ...yesterdayKeys, PLANNER_TOMORROW_KEY],
    [todayKeys, slots, yesterdayKeys]
  );

  const currentSlotKey = getCurrentHalfHourKey(currentMinutesOfDay);
  const { filled, done } = useMemo(() => countPlannerEntries(entries), [entries]);
  const energySummary = useMemo(() => computePlannerEnergySummary(entries), [entries]);

  // Gently scroll the planner list once on load so the current half hour is visible
  useEffect(() => {
    if (autoScrolledRef.current) return;
    const container = listRef.current;
    const row = currentRowRef.current;
    if (!container || !row) return;
    autoScrolledRef.current = true;
    const offset = row.offsetTop - container.clientHeight / 2 + row.clientHeight / 2;
    container.scrollTop = Math.max(0, offset);
  }, [currentSlotKey, slots]);

  const quickScheduleDates = useMemo(() => {
    const base = todayKey ? parseLocalDateKey(todayKey) : new Date();
    const tomorrow = formatLocalDateKey(addDays(base, 1));
    const inTwoDays = formatLocalDateKey(addDays(base, 2));
    const nextMonday = formatLocalDateKey(addDays(getMondayOfWeek(base), 7));
    return { tomorrow, inTwoDays, nextMonday };
  }, [todayKey]);

  const openScheduleDrawerForRow = (rowKey: string, mode?: PlannerEnergyMode) => {
    setOpenScheduleKey((prev) => {
      if (prev === rowKey) return null;
      setOpenNoteKey(null);
      setOpenRowMenuKey(null);
      setScheduleDateDraft(quickScheduleDates.tomorrow);
      setScheduleAreaDraft(pickDefaultMatrixAreaId(matrixGroups, mode));
      return rowKey;
    });
  };

  // Close individual row menu, note drawer, schedule drawer, focus drawer, or expanded mode switch on Escape
  useEffect(() => {
    if (
      !openRowMenuKey &&
      !openNoteKey &&
      !openScheduleKey &&
      !editingModeKey &&
      !activeFocusDrawerMode
    ) {
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenRowMenuKey(null);
        setOpenNoteKey(null);
        setOpenScheduleKey(null);
        setEditingModeKey(null);
        setActiveFocusDrawerMode(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [openRowMenuKey, openNoteKey, openScheduleKey, editingModeKey, activeFocusDrawerMode]);

  const drawerTasks = useMemo(() => {
    if (!activeFocusDrawerMode) return [];
    return getFocusTasksForMode(
      focusTasks,
      focusDrawerShowAll ? 'all' : activeFocusDrawerMode
    );
  }, [activeFocusDrawerMode, focusDrawerShowAll, focusTasks]);

  const handleOpenFocusDrawer = (mode: PlannerEnergyMode) => {
    setActiveFocusDrawerMode((prev) => {
      if (prev === mode) return null;
      setFocusDrawerShowAll(false);
      window.requestAnimationFrame(() => focusTaskInputRef.current?.focus());
      return mode;
    });
  };

  const handleSubmitFocusTask = (e: FormEvent) => {
    e.preventDefault();
    if (!activeFocusDrawerMode || !onAddFocusTask) return;
    const trimmed = focusTaskDraft.trim();
    if (!trimmed) return;
    onAddFocusTask(trimmed, activeFocusDrawerMode);
    setFocusTaskDraft('');
    focusTaskInputRef.current?.focus();
  };

  const handleAssignTaskToNextEmptySlot = (task: FocusTaskTemplate) => {
    const startIdx = Math.max(0, slots.indexOf(currentSlotKey));
    let targetSlot = slots.slice(startIdx).find(
      (k) => !(entries[k]?.text?.trim())
    );
    if (!targetSlot) {
      targetSlot = slots.find((k) => !(entries[k]?.text?.trim())) ?? currentSlotKey;
    }
    onChangeText(targetSlot, task.text);
    onChangeMode(targetSlot, task.mode);
    window.requestAnimationFrame(() => {
      inputRefs.current[targetSlot]?.focus();
      inputRefs.current[targetSlot]?.scrollIntoView({ block: 'nearest' });
    });
  };

  const handleDragStart = (e: DragEvent<HTMLElement>, key: string) => {
    setDraggingKey(key);
    setDragOverKey(key);
    e.dataTransfer.effectAllowed = 'move';
    try {
      e.dataTransfer.setData('text/plain', key);
    } catch {
      // Ignore synthetic drag environments
    }
  };

  const handleDragOver = (e: DragEvent<HTMLDivElement>, key: string) => {
    const types = Array.from(e.dataTransfer?.types ?? []);
    const external =
      !draggingKey &&
      (types.includes(EXTERNAL_DRAG_MIME) || types.includes('text/plain'));
    e.preventDefault();
    e.dataTransfer.dropEffect = external ? 'copy' : 'move';
    if (isExternalDrag !== external) {
      setIsExternalDrag(external);
    }
    if (dragOverKey !== key) {
      setDragOverKey(key);
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>, targetKey: string) => {
    e.preventDefault();
    let rawCustom = '';
    let rawText = '';
    try {
      rawCustom = e.dataTransfer.getData(EXTERNAL_DRAG_MIME);
      rawText = e.dataTransfer.getData('text/plain');
    } catch {
      // Ignore synthetic drag environments
    }

    const extPayload = parseExternalDragPayload(rawCustom || rawText);
    if (extPayload && onDropExternalTask) {
      onDropExternalTask(targetKey, extPayload, orderedKeys);
      setDraggingKey(null);
      setDragOverKey(null);
      setIsExternalDrag(false);
      return;
    }

    const sourceKey = draggingKey || rawText;
    if (
      sourceKey &&
      sourceKey !== targetKey &&
      !sourceKey.startsWith('backlog_heading:') &&
      !sourceKey.startsWith(EXTERNAL_DRAG_TEXT_PREFIX)
    ) {
      onReorderRows(orderedKeys, sourceKey, targetKey);
    }
    setDraggingKey(null);
    setDragOverKey(null);
    setIsExternalDrag(false);
  };

  const handleDragEnd = () => {
    setDraggingKey(null);
    setDragOverKey(null);
    setIsExternalDrag(false);
  };

  const renderRow = (
    rowKey: string,
    options?: { isSpecial?: 'today' | 'tomorrow' | 'yesterday' }
  ) => {
    const entry = entries[rowKey] ?? { text: '', done: false };
    const hasText = entry.text.trim().length > 0;
    const hasNote = Boolean(entry.note && entry.note.trim().length > 0);
    const isNoteOpen = openNoteKey === rowKey;
    const isScheduleOpen = openScheduleKey === rowKey;
    const isSpecial = options?.isSpecial;
    const canSchedule = Boolean(
      hasText && isSpecial !== 'tomorrow' && (onSendToTomorrow || onSendToDate)
    );
    const canDuplicate = Boolean(
      isSpecial !== 'tomorrow' && isSpecial !== 'yesterday' && (hasText || entry.mode)
    );
    const isExtraTodaySlot = isSpecial === 'today' && rowKey !== PLANNER_TODAY_KEY;
    const canDelete = Boolean(
      onDeleteEntry && (hasText || entry.mode || hasNote || entry.done || isExtraTodaySlot)
    );
    const isCurrent = !isSpecial && rowKey === currentSlotKey;
    const isDragging = draggingKey === rowKey;
    const isDragOver =
      dragOverKey === rowKey &&
      (isExternalDrag || (draggingKey !== null && draggingKey !== rowKey));
    const modeMeta = entry.mode ? PLANNER_MODE_META[entry.mode] : null;
    const isRowMenuVisible = showAllModesMenu || openRowMenuKey === rowKey;
    const isFullSwitchExpanded = editingModeKey === rowKey || showAllModesMenu;
    const showQuickDots = !entry.mode && !isFullSwitchExpanded;
    const trimmedText = entry.text.trim();
    const isMainGoalMatch =
      hasText &&
      mainObjectiveText.trim().length > 0 &&
      mainObjectiveText.trim().toLowerCase() === trimmedText.toLowerCase();
    const matchedSecondaryIdx = hasText
      ? secondaryGoals.findIndex(
          (g) =>
            g.text.trim().length > 0 &&
            g.text.trim().toLowerCase() === trimmedText.toLowerCase()
        )
      : -1;

    const label =
      isSpecial === 'today'
        ? 'Para hoy'
        : isSpecial === 'tomorrow'
          ? 'Mañana'
          : isSpecial === 'yesterday'
            ? 'Ayer'
            : formatTime12Hour(rowKey);

    const placeholder =
      isSpecial === 'today'
        ? 'Pendiente traído de ayer...'
        : isSpecial === 'tomorrow'
          ? 'Se llena si empujas al final...'
          : isSpecial === 'yesterday'
            ? 'Arrastra hacia arriba para hoy...'
            : 'Una tarea...';

    const rowBgClass = isDragOver
      ? 'ring-2 ring-[#6B8E78] bg-[#ECF2EE]'
      : modeMeta
        ? `${modeMeta.rowClass}${isCurrent ? ' ring-1 ring-[#6B8E78]/50' : ''}`
        : isSpecial === 'today'
          ? 'bg-[#F5F8F6]'
          : isSpecial === 'yesterday'
            ? 'bg-[#FAF0EC] border border-[#E4C2B7]'
            : isSpecial === 'tomorrow'
              ? 'bg-[#F2EFE7]/75'
              : isCurrent
                ? 'bg-[#ECF2EE]/80'
                : 'hover:bg-[#FAF8F4]/80';

    return (
      <div
        key={rowKey}
        ref={isCurrent ? currentRowRef : undefined}
        data-slot={rowKey}
        data-current={isCurrent ? 'true' : undefined}
        data-mode={entry.mode ?? undefined}
        draggable
        onDragStart={(e) => handleDragStart(e, rowKey)}
        onDragOver={(e) => handleDragOver(e, rowKey)}
        onDrop={(e) => handleDrop(e, rowKey)}
        onDragEnd={handleDragEnd}
        className={`py-1.5 px-1 sm:px-1.5 -mx-0.5 rounded-xl transition-colors ${
          isDragging ? 'opacity-45' : ''
        } ${rowBgClass}`}
      >
        <div className="flex items-center gap-1 min-w-0">
          <span
            title="Arrastra para reordenar"
            aria-hidden="true"
            className="hidden sm:inline-flex items-center justify-center w-3.5 h-6 text-[#A39E93] hover:text-[#587864] cursor-grab active:cursor-grabbing shrink-0"
          >
            <GripVertical className="w-3.5 h-3.5" />
          </span>

          <button
            type="button"
            onClick={() => onToggleDone(rowKey)}
            disabled={!hasText}
            aria-pressed={entry.done}
            aria-label={
              entry.done ? `Marcar pendiente ${label}` : `Completar tarea de ${label}`
            }
            className={`min-h-[26px] min-w-[26px] flex items-center justify-center rounded-full shrink-0 transition-colors ${
              hasText ? 'cursor-pointer' : 'cursor-default opacity-45'
            }`}
          >
            <span
              className={`w-4 h-4 rounded-full border flex items-center justify-center transition-colors ${
                entry.done && hasText
                  ? 'bg-[#6B8E78] border-[#6B8E78] text-white'
                  : 'border-[#CFCAC0] bg-[#FAF8F4]'
              }`}
            >
              {entry.done && hasText ? (
                <Check className="w-2.5 h-2.5" strokeWidth={2.75} />
              ) : null}
            </span>
          </button>

          <span
            className={`text-[10.5px] sm:text-[11px] w-[50px] sm:w-[58px] shrink-0 whitespace-nowrap ${
              isSpecial === 'yesterday'
                ? 'font-semibold text-[#7A3220]'
                : isSpecial
                  ? 'font-semibold text-[#587864]'
                  : isCurrent
                    ? 'font-mono tabular-nums font-semibold text-[#2F4A39]'
                    : 'font-mono tabular-nums text-[#757C77]'
            }`}
          >
            {label}
          </span>

          <input
            ref={(el) => {
              inputRefs.current[rowKey] = el;
            }}
            type="text"
            value={entry.text}
            onChange={(e) => onChangeText(rowKey, e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                const currentIdx = orderedKeys.indexOf(rowKey);
                if (currentIdx >= 0 && currentIdx + 1 < orderedKeys.length) {
                  const nextKey = orderedKeys[currentIdx + 1];
                  const nextInput = inputRefs.current[nextKey];
                  if (nextInput) {
                    nextInput.focus();
                    nextInput.scrollIntoView({ block: 'nearest' });
                  }
                } else {
                  e.currentTarget.blur();
                }
              }
            }}
            onDragStart={(e) => e.stopPropagation()}
            aria-label={`Tarea para ${label}`}
            placeholder={placeholder}
            className={`flex-1 min-w-0 bg-transparent text-[13px] placeholder:text-[#A39E93] focus:outline-none py-1 px-1.5 rounded-lg focus:bg-white/90 focus:ring-1 focus:ring-[#6B8E78]/40 ${
              entry.done && hasText
                ? 'line-through text-[#8A8F8B]'
                : 'text-[#2D312E]'
            }`}
          />

          {isMainGoalMatch ? (
            <span
              data-testid={`planner-main-badge-${rowKey}`}
              title="Objetivo principal de hoy"
              className="inline-flex items-center gap-0.5 rounded-full bg-[#6B8E78] text-white px-1.5 py-0.5 text-[9.5px] font-semibold shrink-0 whitespace-nowrap"
            >
              <Target className="w-2.5 h-2.5" aria-hidden="true" />
              <span>Meta</span>
            </span>
          ) : matchedSecondaryIdx >= 0 ? (
            <span
              data-testid={`planner-sec-badge-${rowKey}`}
              title={`Objetivo secundario ${matchedSecondaryIdx + 1}`}
              className="inline-flex items-center rounded-full bg-[#ECF2EE] border border-[#C9D9CE] text-[#2F4A39] px-1.5 py-0.5 text-[9.5px] font-semibold shrink-0 whitespace-nowrap"
            >
              S{matchedSecondaryIdx + 1}
            </span>
          ) : null}

          {/* Direct 5-dot quick category picker on unassigned rows (1 click -> collapses to labeled pill) */}
          {showQuickDots ? (
            <div
              role="group"
              aria-label={`Elegir categoría para ${label}`}
              data-slot-mode-dots={rowKey}
              className="hidden sm:inline-flex items-center rounded-full bg-white/75 border border-[#DFD8C8] px-1 py-0.5 gap-1 shrink-0"
            >
              {PLANNER_MODE_ORDER.map((modeKey) => {
                const meta = PLANNER_MODE_META[modeKey];
                return (
                  <button
                    key={modeKey}
                    type="button"
                    aria-label={`${meta.label} (${label})`}
                    title={meta.label}
                    onClick={() => {
                      onChangeMode(rowKey, modeKey);
                      setEditingModeKey(null);
                    }}
                    className="w-4 h-4 rounded-full inline-flex items-center justify-center hover:scale-115 hover:bg-black/5 transition-transform cursor-pointer shrink-0"
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: meta.dotColor }}
                      aria-hidden="true"
                    />
                  </button>
                );
              })}
            </div>
          ) : null}

          {/* Compact collapsed pill when a category is selected (click to expand full switch) */}
          {!isFullSwitchExpanded && modeMeta ? (
            <button
              type="button"
              data-slot-mode-badge={rowKey}
              aria-expanded={false}
              aria-label={`Modo ${modeMeta.label} en ${label}. Toca para cambiar`}
              title={`${modeMeta.label} — toca para cambiar o quitar`}
              onClick={() => setEditingModeKey(rowKey)}
              className={`min-h-[22px] inline-flex items-center gap-1 rounded-full border px-2 text-[10px] font-medium transition-colors cursor-pointer shrink-0 whitespace-nowrap ${modeMeta.activePillClass}`}
            >
              <span
                className="w-1.5 h-1.5 rounded-full shrink-0"
                style={{ backgroundColor: modeMeta.dotColor }}
                aria-hidden="true"
              />
              <span>{modeMeta.shortLabel}</span>
            </button>
          ) : null}

          {onChangeNote ? (
            <button
              type="button"
              data-testid={`planner-note-btn-${rowKey}`}
              onClick={() => {
                setOpenScheduleKey(null);
                setOpenNoteKey((prev) => (prev === rowKey ? null : rowKey));
              }}
              aria-expanded={isNoteOpen}
              aria-label={
                hasNote
                  ? `Ver o editar nota de ${label}`
                  : `Agregar nota a ${label}`
              }
              title={hasNote ? 'Ver o editar nota' : 'Agregar nota'}
              className={`min-h-[24px] w-6 inline-flex items-center justify-center rounded-full border transition-colors cursor-pointer shrink-0 ${
                hasNote || isNoteOpen
                  ? 'border-[#C9D9CE] bg-[#ECF2EE] text-[#2F4A39]'
                  : 'border-transparent text-[#8A8F8B] hover:text-[#2D312E] hover:bg-black/5'
              }`}
            >
              <StickyNote
                className="w-3.5 h-3.5 shrink-0"
                fill={hasNote ? 'currentColor' : 'none'}
                fillOpacity={hasNote ? 0.18 : 0}
                aria-hidden="true"
              />
            </button>
          ) : null}

          {canSchedule ? (
            <button
              type="button"
              data-testid={`planner-schedule-btn-${rowKey}`}
              onClick={() => openScheduleDrawerForRow(rowKey, entry.mode)}
              aria-expanded={isScheduleOpen}
              aria-label={`Enviar tarea de ${label} a mañana o elegir fecha`}
              title="Enviar a mañana o a una fecha (refleja en Matriz)"
              className={`hidden sm:inline-flex min-h-[24px] w-6 items-center justify-center rounded-full border transition-colors cursor-pointer shrink-0 ${
                isScheduleOpen
                  ? 'border-[#C9D9CE] bg-[#ECF2EE] text-[#2F4A39]'
                  : 'border-transparent text-[#8A8F8B] hover:text-[#2D312E] hover:bg-black/5'
              }`}
            >
              <CalendarDays className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            </button>
          ) : null}

          <button
            type="button"
            onClick={() =>
              setOpenRowMenuKey((prev) => (prev === rowKey ? null : rowKey))
            }
            aria-expanded={openRowMenuKey === rowKey}
            aria-label={`Opciones de ${label}`}
            title="Enviar a Pomodoro o duplicar"
            className={`min-h-[24px] w-6 inline-flex items-center justify-center rounded-full transition-colors cursor-pointer shrink-0 ${
              openRowMenuKey === rowKey
                ? 'bg-[#ECE8DF] text-[#2D312E]'
                : 'text-[#8A8F8B] hover:text-[#2D312E] hover:bg-black/5'
            }`}
          >
            <MoreHorizontal className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          </button>
        </div>

        {/* Expandable task note drawer */}
        {isNoteOpen && onChangeNote ? (
          <div
            data-testid={`planner-note-drawer-${rowKey}`}
            onDragStart={(e) => e.stopPropagation()}
            className="mt-1.5 ml-2 sm:ml-[42px] mr-1 rounded-xl border border-[#C9D9CE] bg-white/95 p-2 space-y-1.5"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#2F4A39]">
                <StickyNote className="w-3 h-3 shrink-0" aria-hidden="true" />
                <span>Nota · {label}</span>
              </span>
              <div className="flex items-center gap-1.5">
                {hasNote ? (
                  <button
                    type="button"
                    onClick={() => onChangeNote(rowKey, '')}
                    className="text-[10px] text-[#8A8F8B] hover:text-[#9A422B] cursor-pointer"
                  >
                    Limpiar
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={() => setOpenNoteKey(null)}
                  className="text-[10px] font-medium text-[#587864] hover:text-[#2D312E] cursor-pointer"
                >
                  Cerrar
                </button>
              </div>
            </div>
            <textarea
              autoFocus
              rows={2}
              data-testid={`planner-note-input-${rowKey}`}
              value={entry.note ?? ''}
              onChange={(e) => onChangeNote(rowKey, e.target.value)}
              onDragStart={(e) => e.stopPropagation()}
              placeholder="Escribe notas, enlaces o contexto para esta tarea..."
              className="w-full resize-y rounded-lg border border-[#E2DDD2] bg-[#FAF8F4] px-2.5 py-1.5 text-xs text-[#2D312E] placeholder:text-[#A39E93] focus:outline-none focus:bg-white focus:ring-1 focus:ring-[#6B8E78]"
            />
          </div>
        ) : null}

        {/* Expandable schedule / send-to-tomorrow & calendar drawer */}
        {isScheduleOpen && canSchedule ? (
          <form
            data-testid={`planner-schedule-drawer-${rowKey}`}
            onDragStart={(e) => e.stopPropagation()}
            onSubmit={(e) => {
              e.preventDefault();
              const chosenDate = scheduleDateDraft || quickScheduleDates.tomorrow;
              if (!chosenDate) return;
              const syncToMatrix = scheduleAreaDraft !== '';
              const groupId = syncToMatrix ? scheduleAreaDraft : null;
              if (onSendToDate) {
                onSendToDate(rowKey, chosenDate, { groupId, syncToMatrix });
              } else if (
                onSendToTomorrow &&
                chosenDate === quickScheduleDates.tomorrow
              ) {
                onSendToTomorrow(rowKey, { groupId, syncToMatrix });
              }
              setOpenScheduleKey(null);
            }}
            className="mt-1.5 ml-2 sm:ml-[42px] mr-1 rounded-xl border border-[#C9D9CE] bg-white/95 p-2.5 space-y-2"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[10.5px] font-semibold text-[#2F4A39]">
                <CalendarDays className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Enviar tarea · {label}</span>
              </span>
              <button
                type="button"
                onClick={() => setOpenScheduleKey(null)}
                className="text-[10px] font-medium text-[#587864] hover:text-[#2D312E] cursor-pointer"
              >
                Cerrar
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {onSendToTomorrow ? (
                <button
                  type="button"
                  data-testid={`planner-quick-tomorrow-${rowKey}`}
                  onClick={() => {
                    const syncToMatrix = scheduleAreaDraft !== '';
                    onSendToTomorrow(rowKey, {
                      groupId: syncToMatrix ? scheduleAreaDraft : null,
                      syncToMatrix,
                    });
                    setOpenScheduleKey(null);
                  }}
                  className="min-h-[28px] inline-flex items-center gap-1 rounded-full bg-[#6B8E78] hover:bg-[#587864] px-2.5 text-[10.5px] font-medium text-white transition-colors cursor-pointer whitespace-nowrap"
                >
                  <span>A mañana</span>
                  <ArrowRight className="w-3 h-3 shrink-0" aria-hidden="true" />
                </button>
              ) : null}

              <button
                type="button"
                onClick={() => setScheduleDateDraft(quickScheduleDates.inTwoDays)}
                className={`min-h-[28px] rounded-full border px-2.5 text-[10.5px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  scheduleDateDraft === quickScheduleDates.inTwoDays
                    ? 'border-[#6B8E78] bg-[#ECF2EE] text-[#2F4A39]'
                    : 'border-[#DFD8C8] bg-[#FAF8F4] hover:bg-[#EFECE4] text-[#4B514D]'
                }`}
              >
                Pasado mañana
              </button>

              <button
                type="button"
                onClick={() => setScheduleDateDraft(quickScheduleDates.nextMonday)}
                className={`min-h-[28px] rounded-full border px-2.5 text-[10.5px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  scheduleDateDraft === quickScheduleDates.nextMonday
                    ? 'border-[#6B8E78] bg-[#ECF2EE] text-[#2F4A39]'
                    : 'border-[#DFD8C8] bg-[#FAF8F4] hover:bg-[#EFECE4] text-[#4B514D]'
                }`}
              >
                Próx. lunes
              </button>
            </div>

            <div className="flex flex-wrap sm:flex-nowrap items-center gap-1.5">
              <input
                type="date"
                data-testid={`planner-schedule-date-${rowKey}`}
                aria-label={`Fecha para mover la tarea de ${label}`}
                value={scheduleDateDraft}
                onChange={(e) => setScheduleDateDraft(e.target.value)}
                onDragStart={(e) => e.stopPropagation()}
                className="min-h-[30px] rounded-lg border border-[#DFD8C8] bg-[#FAF8F4] px-2 text-[11px] text-[#2D312E] focus:outline-none focus:bg-white focus:ring-1 focus:ring-[#6B8E78] flex-1 min-w-[130px]"
              />
              {matrixGroups.length > 0 ? (
                <select
                  data-testid={`planner-schedule-area-${rowKey}`}
                  aria-label="Área en matriz mensual"
                  value={scheduleAreaDraft}
                  onChange={(e) => setScheduleAreaDraft(e.target.value)}
                  className="min-h-[30px] rounded-lg border border-[#DFD8C8] bg-[#FAF8F4] px-2 text-[11px] text-[#2D312E] focus:outline-none focus:bg-white focus:ring-1 focus:ring-[#6B8E78] cursor-pointer flex-1 min-w-[130px]"
                >
                  {matrixGroups.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.emoji} {g.label}
                    </option>
                  ))}
                  <option value="">Solo calendario (sin matriz)</option>
                </select>
              ) : null}
              <button
                type="submit"
                data-testid={`planner-schedule-submit-${rowKey}`}
                disabled={!scheduleDateDraft}
                className="min-h-[30px] rounded-full bg-[#2D312E] hover:bg-[#1F2220] disabled:opacity-40 px-3 text-[11px] font-medium text-[#F7F5F0] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                Enviar
              </button>
            </div>

            <p className="text-[10px] text-[#757C77]">
              {scheduleAreaDraft !== ''
                ? 'Se reflejará en la columna de esa fecha en Matriz mensual y en el calendario.'
                : 'Se guardará solo en el calendario y vista semanal.'}
            </p>
          </form>
        ) : null}

        {/* Full labeled 5-category switch (shown when clicking a collapsed pill or toggling Modos) */}
        {isFullSwitchExpanded ? (
          <div
            role="group"
            aria-label={`Tipo de bloque para ${label}`}
            data-slot-mode-switch={rowKey}
            className="mt-1.5 ml-2 sm:ml-[42px] mr-1 flex flex-wrap items-center gap-1"
          >
            <div className="inline-flex flex-wrap items-center rounded-2xl sm:rounded-full bg-white/75 border border-[#DFD8C8] p-0.5 gap-0.5">
              {PLANNER_MODE_ORDER.map((modeKey) => {
                const meta = PLANNER_MODE_META[modeKey];
                const isSelected = entry.mode === modeKey;
                return (
                  <button
                    key={modeKey}
                    type="button"
                    aria-pressed={isSelected}
                    title={meta.label}
                    onClick={() => {
                      onChangeMode(rowKey, isSelected ? undefined : modeKey);
                      setEditingModeKey(null);
                    }}
                    className={`min-h-[22px] inline-flex items-center gap-1 rounded-full px-2 text-[10px] font-medium transition-colors cursor-pointer whitespace-nowrap border ${
                      isSelected
                        ? meta.activePillClass
                        : 'border-transparent text-[#656C67] hover:text-[#2D312E] hover:bg-black/5'
                    }`}
                  >
                    <span
                      className="w-1.5 h-1.5 rounded-full shrink-0"
                      style={{ backgroundColor: meta.dotColor }}
                      aria-hidden="true"
                    />
                    <span>{meta.shortLabel}</span>
                  </button>
                );
              })}
            </div>
          </div>
        ) : null}

        {/* Row action bar: Metas, Pomodoro, Duplicar ↓ arriba & Lista para considerar abajo */}
        {isRowMenuVisible ? (
          <div
            data-slot-menu={rowKey}
            className="mt-1.5 ml-2 sm:ml-[42px] mr-1 space-y-1.5 pt-1.5 border-t border-black/5"
          >
            <div className="flex flex-wrap items-center justify-end gap-1.5">
            {hasText && onSetAsMainGoal ? (
              <button
                type="button"
                data-testid={`planner-set-main-${rowKey}`}
                onClick={() => {
                  onSetAsMainGoal(rowKey, trimmedText);
                  setOpenRowMenuKey(null);
                }}
                title="Establecer como objetivo principal de hoy"
                className={`min-h-[26px] inline-flex items-center gap-1 rounded-full border px-2 text-[10px] font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  isMainGoalMatch
                    ? 'border-[#6B8E78] bg-[#6B8E78] text-white'
                    : 'border-[#C9D9CE] bg-[#ECF2EE] hover:bg-[#DFEBE3] text-[#2F4A39]'
                }`}
              >
                <Target className="w-3 h-3 shrink-0" aria-hidden="true" />
                <span>Principal</span>
              </button>
            ) : null}

            {hasText && onSetAsSecondaryGoal ? (
              <div
                role="group"
                aria-label="Asignar como meta secundaria"
                className="inline-flex items-center gap-0.5 rounded-full border border-[#DFD8C8] bg-white/80 p-0.5 shrink-0"
              >
                {([0, 1, 2] as const).map((idx) => {
                  const isActive = matchedSecondaryIdx === idx;
                  return (
                    <button
                      key={idx}
                      type="button"
                      data-testid={`planner-set-sec-${idx + 1}-${rowKey}`}
                      onClick={() => {
                        onSetAsSecondaryGoal(rowKey, trimmedText, idx);
                        setOpenRowMenuKey(null);
                      }}
                      title={`Enviar a objetivo secundario ${idx + 1}`}
                      className={`min-h-[22px] rounded-full px-1.5 text-[9.5px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                        isActive
                          ? 'bg-[#2D312E] text-[#F7F5F0]'
                          : 'text-[#4B514D] hover:bg-[#EFECE4]'
                      }`}
                    >
                      Sec {idx + 1}
                    </button>
                  );
                })}
              </div>
            ) : null}

            {canSchedule && onSendToTomorrow ? (
              <button
                type="button"
                data-testid={`planner-send-tomorrow-${rowKey}`}
                onClick={() => {
                  const defaultArea = pickDefaultMatrixAreaId(matrixGroups, entry.mode);
                  onSendToTomorrow(rowKey, {
                    groupId: defaultArea || null,
                    syncToMatrix: defaultArea !== '',
                  });
                  setOpenRowMenuKey(null);
                }}
                title="Enviar esta tarea a Mañana y reflejar en Matriz mensual"
                className="min-h-[26px] inline-flex items-center gap-1 rounded-full border border-[#C9D9CE] bg-[#ECF2EE] hover:bg-[#DFEBE3] px-2 text-[10px] font-medium text-[#2F4A39] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <span>Mañana</span>
                <ArrowRight className="w-3 h-3 shrink-0" aria-hidden="true" />
              </button>
            ) : null}

            {canSchedule ? (
              <button
                type="button"
                data-testid={`planner-open-calendar-${rowKey}`}
                onClick={() => openScheduleDrawerForRow(rowKey, entry.mode)}
                title="Elegir fecha en el calendario y área de la Matriz"
                className="min-h-[26px] inline-flex items-center gap-1 rounded-full border border-[#DFD8C8] bg-white/80 hover:bg-[#EFECE4] px-2 text-[10px] font-medium text-[#2D312E] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <CalendarDays className="w-3 h-3 shrink-0" aria-hidden="true" />
                <span>Fecha…</span>
              </button>
            ) : null}

            {hasText ? (
              <button
                type="button"
                onClick={() => onSendToPomodoro(rowKey, trimmedText, entry.mode)}
                title="Llevar esta tarea al objetivo del Pomodoro"
                className="min-h-[26px] inline-flex items-center gap-1 rounded-full border border-[#C9D9CE] bg-[#ECF2EE] hover:bg-[#DFEBE3] px-2 text-[10px] font-medium text-[#2F4A39] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Timer className="w-3 h-3 shrink-0" aria-hidden="true" />
                <span>Pomodoro</span>
              </button>
            ) : null}

            {isSpecial === 'yesterday' ? (
              <button
                type="button"
                data-testid={`planner-promote-yesterday-${rowKey}`}
                onClick={() => {
                  const startIdx = Math.max(0, slots.indexOf(currentSlotKey));
                  const targetSlot =
                    slots.slice(startIdx).find((k) => !(entries[k]?.text?.trim())) ??
                    slots.find((k) => !(entries[k]?.text?.trim())) ??
                    currentSlotKey;
                  onReorderRows(orderedKeys, rowKey, targetSlot);
                  setOpenRowMenuKey(null);
                }}
                title="Subir al siguiente espacio libre de hoy"
                className="min-h-[26px] inline-flex items-center gap-1 rounded-full border border-[#E4C2B7] bg-white hover:bg-[#FAF0EC] px-2 text-[10px] font-medium text-[#7A3220] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <span>Subir a hoy ↑</span>
              </button>
            ) : isSpecial !== 'tomorrow' ? (
              <button
                type="button"
                disabled={!canDuplicate}
                onClick={() => onDuplicateAndPush(slots, rowKey)}
                title="Duplicar esta tarea en la siguiente media hora y empujar todo hacia abajo"
                className="min-h-[26px] inline-flex items-center gap-1 rounded-full border border-[#DFD8C8] bg-white/80 hover:bg-[#EFECE4] disabled:opacity-40 px-2 text-[10px] font-medium text-[#2D312E] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <CopyPlus className="w-3 h-3 shrink-0" aria-hidden="true" />
                <span>Duplicar ↓</span>
              </button>
            ) : null}

            {onDeleteEntry && (canDelete || openRowMenuKey === rowKey) ? (
              <button
                type="button"
                data-testid={`planner-delete-btn-${rowKey}`}
                disabled={!canDelete}
                onClick={() => {
                  onDeleteEntry(rowKey);
                  setOpenRowMenuKey(null);
                  if (openNoteKey === rowKey) setOpenNoteKey(null);
                  if (openScheduleKey === rowKey) setOpenScheduleKey(null);
                  if (editingModeKey === rowKey) setEditingModeKey(null);
                }}
                aria-label={`Borrar tarea de ${label}`}
                title="Borrar texto, etiqueta y nota de esta actividad"
                className="min-h-[26px] inline-flex items-center gap-1 rounded-full border border-[#E4C2B7] bg-white/80 hover:bg-[#FAF0EC] disabled:opacity-40 px-2 text-[10px] font-medium text-[#7A3220] transition-colors cursor-pointer disabled:cursor-default whitespace-nowrap shrink-0"
              >
                <Trash2 className="w-3 h-3 shrink-0" aria-hidden="true" />
                <span>Borrar</span>
              </button>
            ) : null}
            </div>

            {/* Quick picker from Focus Task List below row actions */}
            {openRowMenuKey === rowKey ? (
              <div
                data-testid={`slot-focus-picker-${rowKey}`}
                className="flex flex-wrap items-center gap-1 pt-1.5 border-t border-black/5"
              >
                <span className="text-[9.5px] font-medium text-[#656C67] mr-0.5 shrink-0">
                  Considerar:
                </span>
                {focusTasks.length > 0 ? (
                  sortFocusTasksForSlot(focusTasks, entry.mode).map((task) => {
                    const tMeta = PLANNER_MODE_META[task.mode];
                    return (
                      <button
                        key={task.id}
                        type="button"
                        data-testid={`slot-pick-focus-${rowKey}-${task.id}`}
                        onClick={() => {
                          onChangeText(rowKey, task.text);
                          onChangeMode(rowKey, task.mode);
                          setOpenRowMenuKey(null);
                        }}
                        title={`Usar "${task.text}" (${tMeta.label})`}
                        className="min-h-[24px] max-w-[200px] inline-flex items-center gap-1 rounded-full border border-[#DFD8C8] bg-white hover:bg-[#ECF2EE] hover:border-[#C9D9CE] px-2 text-[10px] font-medium text-[#2D312E] transition-colors cursor-pointer"
                      >
                        <span
                          className="w-1.5 h-1.5 rounded-full shrink-0"
                          style={{ backgroundColor: tMeta.dotColor }}
                          aria-hidden="true"
                        />
                        <span className="truncate">{task.text}</span>
                      </button>
                    );
                  })
                ) : onAddFocusTask ? (
                  <button
                    type="button"
                    data-testid={`slot-open-focus-setup-${rowKey}`}
                    onClick={() => {
                      const targetMode = entry.mode ?? 'focus';
                      setOpenRowMenuKey(null);
                      setActiveFocusDrawerMode(targetMode);
                      setFocusDrawerShowAll(false);
                      window.requestAnimationFrame(() =>
                        focusTaskInputRef.current?.focus()
                      );
                    }}
                    className="min-h-[24px] inline-flex items-center gap-1 rounded-full border border-dashed border-[#C9D9CE] bg-[#FAF8F4] hover:bg-[#ECF2EE] px-2 text-[10px] font-medium text-[#466351] cursor-pointer"
                  >
                    <Plus className="w-2.5 h-2.5 shrink-0" aria-hidden="true" />
                    <span>Programar lista en botones de arriba</span>
                  </button>
                ) : null}
              </div>
            ) : null}
          </div>
        ) : null}
      </div>
    );
  };

  return (
    <section
      ref={sectionRef}
      aria-label="Planeador del día por media hora"
      className="bg-white rounded-3xl border border-[#E7E3DA] p-3.5 sm:p-6 shadow-[0_2px_16px_rgba(45,49,46,0.03)] space-y-2.5 sm:space-y-3"
    >
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2 sm:gap-2.5">
        <div className="space-y-0.5 min-w-0">
          <h2
            className="font-display text-lg font-medium text-[#2D312E]"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Planeador del día
          </h2>
          <p className="text-xs text-[#656C67] leading-relaxed">
            {filled > 0
              ? `${done}/${filled} completadas · toca ··· para opciones`
              : 'Arrastra o toca ··· para modo y opciones.'}
          </p>
        </div>

        <div className="flex flex-nowrap sm:flex-wrap items-center gap-1.5 overflow-x-auto no-scrollbar -mx-1 px-1 max-w-full">
          {onAddRecurringTask ? (
            <button
              type="button"
              data-testid="planner-recurring-toggle-btn"
              aria-expanded={recurringDrawerOpen}
              onClick={() => setRecurringDrawerOpen((prev) => !prev)}
              title="Programar tareas recurrentes por día de la semana y fecha de caducidad"
              className={`min-h-[32px] inline-flex items-center gap-1 rounded-full border px-2.5 text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                recurringDrawerOpen
                  ? 'border-[#C9D9CE] bg-[#ECF2EE] text-[#2F4A39]'
                  : 'border-[#E2DDD2] bg-[#FAF8F4] hover:bg-[#EFECE4] text-[#4B514D]'
              }`}
            >
              <Repeat className="w-3 h-3 shrink-0" aria-hidden="true" />
              <span>Recurrentes</span>
              {recurringTasks.length > 0 ? (
                <span className="ml-0.5 rounded-full bg-white border border-black/10 px-1 text-[9.5px] font-mono tabular-nums leading-[14px]">
                  {recurringTasks.length}
                </span>
              ) : null}
            </button>
          ) : null}

          <button
            type="button"
            onClick={() => {
              setShowAllModesMenu((prev) => !prev);
              setOpenRowMenuKey(null);
              setEditingModeKey(null);
            }}
            aria-pressed={showAllModesMenu}
            title="Expandir todos los modos y acciones de duplicar o Pomodoro"
            className={`min-h-[32px] inline-flex items-center gap-1 rounded-full border px-2.5 text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
              showAllModesMenu
                ? 'border-[#BFAADF] bg-[#EFE8F8] text-[#3F2E5E]'
                : 'border-[#E2DDD2] bg-[#FAF8F4] hover:bg-[#EFECE4] text-[#4B514D]'
            }`}
          >
            <SlidersHorizontal className="w-3 h-3 shrink-0" aria-hidden="true" />
            <span>Modos</span>
          </button>

          <button
            type="button"
            onClick={() => onPushForward30Min(slots, currentSlotKey)}
            title="Empujar tareas desde la hora actual media hora hacia abajo"
            className="min-h-[32px] inline-flex items-center gap-1 rounded-full border border-[#C9D9CE] bg-[#ECF2EE] hover:bg-[#DFEBE3] px-2.5 text-[11px] font-medium text-[#2F4A39] transition-colors cursor-pointer whitespace-nowrap"
          >
            <ArrowDownToLine className="w-3 h-3 shrink-0" aria-hidden="true" />
            <span>+30 min</span>
          </button>

          <button
            type="button"
            onClick={() => {
              autoScrolledRef.current = false;
              setShowFullDay((prev) => !prev);
            }}
            className="min-h-[32px] rounded-full border border-[#E2DDD2] bg-[#FAF8F4] hover:bg-[#EFECE4] px-2.5 text-[11px] font-medium text-[#4B514D] transition-colors cursor-pointer whitespace-nowrap"
          >
            {showFullDay ? '6 AM – 10 PM' : 'Ver 24 h'}
          </button>
        </div>
      </div>

      {/* Collapsible Recurring Tasks Scheduler */}
      {recurringDrawerOpen && onAddRecurringTask ? (
        <div
          data-testid="recurring-tasks-drawer"
          className="rounded-2xl bg-[#FAF8F4] border border-[#E2DDD2] p-3 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <Repeat className="w-3.5 h-3.5 text-[#587864]" aria-hidden="true" />
              <span className="text-xs font-semibold text-[#2D312E]">
                Tareas recurrentes
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              {onApplyRecurringToday && recurringTasks.length > 0 ? (
                <button
                  type="button"
                  data-testid="recurring-apply-today-btn"
                  onClick={onApplyRecurringToday}
                  className="min-h-[26px] rounded-full border border-[#C9D9CE] bg-[#ECF2EE] hover:bg-[#DFEBE3] px-2.5 text-[10.5px] font-medium text-[#2F4A39] cursor-pointer whitespace-nowrap"
                >
                  Aplicar hoy
                </button>
              ) : null}
              <button
                type="button"
                aria-label="Cerrar tareas recurrentes"
                onClick={() => setRecurringDrawerOpen(false)}
                className="min-h-[26px] min-w-[26px] inline-flex items-center justify-center rounded-full text-[#656C67] hover:bg-[#ECE8DF] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              const trimmed = recText.trim();
              if (!trimmed || recDays.length === 0) return;
              onAddRecurringTask({
                text: trimmed,
                timeSlot: recSlot,
                ...(recMode ? { mode: recMode } : {}),
                daysOfWeek: recDays,
                ...(recStartDate ? { startDate: recStartDate } : {}),
                ...(recEndDate ? { endDate: recEndDate } : {}),
              });
              setRecText('');
              setRecStartDate('');
              setRecEndDate('');
            }}
            className="space-y-2"
          >
            <div className="flex flex-wrap sm:flex-nowrap gap-1.5">
              <input
                type="text"
                data-testid="recurring-text-input"
                value={recText}
                onChange={(e) => setRecText(e.target.value)}
                placeholder="Ej. Revisar presupuesto semanal..."
                className="w-full sm:w-auto sm:flex-1 sm:min-w-[160px] min-h-[34px] rounded-xl border border-[#DFD8C8] bg-white px-3 text-xs text-[#2D312E] placeholder:text-[#A39E93] focus:outline-none focus:border-[#6B8E78]"
              />
              <select
                aria-label="Hora de la tarea recurrente"
                data-testid="recurring-slot-select"
                value={recSlot}
                onChange={(e) => setRecSlot(e.target.value)}
                className="min-h-[34px] rounded-xl border border-[#DFD8C8] bg-white px-2 text-xs text-[#2D312E] cursor-pointer"
              >
                <option value={PLANNER_TODAY_KEY}>Para hoy</option>
                {slots.map((slot) => (
                  <option key={slot} value={slot}>
                    {formatTime12Hour(slot)}
                  </option>
                ))}
              </select>
              <select
                aria-label="Modo de energía recurrente"
                value={recMode}
                onChange={(e) =>
                  setRecMode(e.target.value as PlannerEnergyMode | '')
                }
                className="min-h-[34px] rounded-xl border border-[#DFD8C8] bg-white px-2 text-xs text-[#2D312E] cursor-pointer"
              >
                <option value="">Sin modo</option>
                {PLANNER_MODE_ORDER.map((m) => (
                  <option key={m} value={m}>
                    {PLANNER_MODE_META[m].shortLabel}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Días de la semana">
                {WEEKDAY_OPTIONS.map((d) => {
                  const selected = recDays.includes(d.id);
                  return (
                    <button
                      key={d.id}
                      type="button"
                      aria-pressed={selected}
                      aria-label={d.label}
                      data-testid={`recurring-day-${d.id}`}
                      onClick={() =>
                        setRecDays((prev) =>
                          prev.includes(d.id)
                            ? prev.filter((x) => x !== d.id)
                            : [...prev, d.id]
                        )
                      }
                      className={`w-7 h-7 rounded-full border text-[10.5px] font-medium transition-colors cursor-pointer ${
                        selected
                          ? 'bg-[#6B8E78] border-[#6B8E78] text-white'
                          : 'bg-white border-[#DFD8C8] text-[#4B514D] hover:bg-[#EFECE4]'
                      }`}
                    >
                      {d.short}
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => setRecDays([1, 2, 3, 4, 5])}
                  className="min-h-[26px] rounded-full border border-[#E2DDD2] bg-white px-2 text-[10px] text-[#656C67] hover:bg-[#EFECE4] cursor-pointer"
                >
                  L–V
                </button>
                <button
                  type="button"
                  onClick={() => setRecDays([1, 2, 3, 4, 5, 6, 0])}
                  className="min-h-[26px] rounded-full border border-[#E2DDD2] bg-white px-2 text-[10px] text-[#656C67] hover:bg-[#EFECE4] cursor-pointer"
                >
                  Todos
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 text-[10.5px] text-[#656C67]">
                <label className="inline-flex items-center gap-1">
                  <span>Desde</span>
                  <input
                    type="date"
                    aria-label="Fecha de inicio"
                    value={recStartDate}
                    onChange={(e) => setRecStartDate(e.target.value)}
                    className="min-h-[28px] rounded-lg border border-[#DFD8C8] bg-white px-1.5 text-[10.5px] text-[#2D312E]"
                  />
                </label>
                <label className="inline-flex items-center gap-1">
                  <span>Caduca</span>
                  <input
                    type="date"
                    aria-label="Fecha de caducidad"
                    data-testid="recurring-end-date-input"
                    value={recEndDate}
                    onChange={(e) => setRecEndDate(e.target.value)}
                    className="min-h-[28px] rounded-lg border border-[#DFD8C8] bg-white px-1.5 text-[10.5px] text-[#2D312E]"
                  />
                </label>
                <button
                  type="submit"
                  data-testid="recurring-add-btn"
                  disabled={!recText.trim() || recDays.length === 0}
                  className="min-h-[30px] inline-flex items-center gap-1 rounded-full bg-[#6B8E78] hover:bg-[#587864] disabled:opacity-40 text-white text-[11px] font-medium px-3 cursor-pointer whitespace-nowrap"
                >
                  <Plus className="w-3 h-3" aria-hidden="true" />
                  <span>Programar</span>
                </button>
              </div>
            </div>
          </form>

          {recurringTasks.length > 0 ? (
            <div className="space-y-1.5 pt-1 border-t border-[#E7E3DA]">
              {recurringTasks.map((task) => {
                const expired = Boolean(todayKey && isRecurringTaskExpired(task, todayKey));
                const tMeta = task.mode ? PLANNER_MODE_META[task.mode] : null;
                const slotText =
                  task.timeSlot === PLANNER_TODAY_KEY
                    ? 'Para hoy'
                    : formatTime12Hour(task.timeSlot);
                const isEditingThis = editingRecId === task.id;

                if (isEditingThis && onUpdateRecurringTask) {
                  return (
                    <form
                      key={task.id}
                      data-testid={`recurring-edit-form-${task.id}`}
                      onSubmit={(e) => {
                        e.preventDefault();
                        const trimmed = editRecText.trim();
                        if (!trimmed || editRecDays.length === 0) return;
                        onUpdateRecurringTask(task.id, {
                          text: trimmed,
                          timeSlot: editRecSlot,
                          mode: editRecMode || undefined,
                          daysOfWeek: editRecDays,
                          startDate: editRecStartDate,
                          endDate: editRecEndDate,
                        });
                        setEditingRecId(null);
                      }}
                      className="rounded-xl border border-[#6B8E78] bg-[#F5F8F6] p-2.5 space-y-2 text-xs"
                    >
                      <div className="flex flex-wrap sm:flex-nowrap gap-1.5">
                        <input
                          type="text"
                          autoFocus
                          data-testid={`recurring-edit-text-${task.id}`}
                          aria-label="Editar texto de tarea recurrente"
                          value={editRecText}
                          onChange={(e) => setEditRecText(e.target.value)}
                          className="w-full sm:w-auto sm:flex-1 sm:min-w-[140px] min-h-[32px] rounded-xl border border-[#C9D9CE] bg-white px-2.5 text-xs text-[#2D312E] focus:outline-none focus:border-[#6B8E78]"
                        />
                        <select
                          aria-label="Editar hora de tarea recurrente"
                          data-testid={`recurring-edit-slot-${task.id}`}
                          value={editRecSlot}
                          onChange={(e) => setEditRecSlot(e.target.value)}
                          className="min-h-[32px] rounded-xl border border-[#C9D9CE] bg-white px-2 text-xs text-[#2D312E] cursor-pointer"
                        >
                          <option value={PLANNER_TODAY_KEY}>Para hoy</option>
                          {slots.map((slot) => (
                            <option key={slot} value={slot}>
                              {formatTime12Hour(slot)}
                            </option>
                          ))}
                        </select>
                        <select
                          aria-label="Editar modo de tarea recurrente"
                          value={editRecMode}
                          onChange={(e) =>
                            setEditRecMode(e.target.value as PlannerEnergyMode | '')
                          }
                          className="min-h-[32px] rounded-xl border border-[#C9D9CE] bg-white px-2 text-xs text-[#2D312E] cursor-pointer"
                        >
                          <option value="">Sin modo</option>
                          {PLANNER_MODE_ORDER.map((m) => (
                            <option key={m} value={m}>
                              {PLANNER_MODE_META[m].shortLabel}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Editar días de la semana">
                          {WEEKDAY_OPTIONS.map((d) => {
                            const selected = editRecDays.includes(d.id);
                            return (
                              <button
                                key={d.id}
                                type="button"
                                aria-pressed={selected}
                                aria-label={d.label}
                                onClick={() =>
                                  setEditRecDays((prev) =>
                                    prev.includes(d.id)
                                      ? prev.filter((x) => x !== d.id)
                                      : [...prev, d.id]
                                  )
                                }
                                className={`w-6 h-6 rounded-full border text-[10px] font-medium cursor-pointer ${
                                  selected
                                    ? 'bg-[#6B8E78] border-[#6B8E78] text-white'
                                    : 'bg-white border-[#DFD8C8] text-[#4B514D]'
                                }`}
                              >
                                {d.short}
                              </button>
                            );
                          })}
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-[#656C67]">
                          <label className="inline-flex items-center gap-1">
                            <span>Desde</span>
                            <input
                              type="date"
                              aria-label="Editar fecha de inicio"
                              value={editRecStartDate}
                              onChange={(e) => setEditRecStartDate(e.target.value)}
                              className="min-h-[26px] rounded-lg border border-[#C9D9CE] bg-white px-1.5 text-[10px] text-[#2D312E]"
                            />
                          </label>
                          <label className="inline-flex items-center gap-1">
                            <span>Caduca</span>
                            <input
                              type="date"
                              aria-label="Editar fecha de caducidad"
                              value={editRecEndDate}
                              onChange={(e) => setEditRecEndDate(e.target.value)}
                              className="min-h-[26px] rounded-lg border border-[#C9D9CE] bg-white px-1.5 text-[10px] text-[#2D312E]"
                            />
                          </label>
                        </div>
                      </div>

                      <div className="flex items-center justify-end gap-1.5 pt-0.5">
                        <button
                          type="button"
                          onClick={() => setEditingRecId(null)}
                          className="min-h-[28px] rounded-full border border-[#DFD8C8] bg-white hover:bg-[#EFECE4] px-3 text-[10.5px] font-medium text-[#4B514D] cursor-pointer"
                        >
                          Cancelar
                        </button>
                        <button
                          type="submit"
                          data-testid={`recurring-edit-save-${task.id}`}
                          disabled={!editRecText.trim() || editRecDays.length === 0}
                          className="min-h-[28px] rounded-full bg-[#6B8E78] hover:bg-[#587864] disabled:opacity-40 px-3 text-[10.5px] font-medium text-white cursor-pointer"
                        >
                          Guardar
                        </button>
                      </div>
                    </form>
                  );
                }

                return (
                  <div
                    key={task.id}
                    data-testid={`recurring-item-${task.id}`}
                    className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-2.5 py-2 text-xs ${
                      expired || !task.active
                        ? 'bg-[#F2EFE7] border-[#E2DDD2] opacity-75'
                        : 'bg-white border-[#E5E1D8]'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        {tMeta ? (
                          <span
                            className="w-2 h-2 rounded-full shrink-0"
                            style={{ backgroundColor: tMeta.dotColor }}
                            aria-hidden="true"
                          />
                        ) : null}
                        <span
                          className={`font-medium truncate ${
                            expired || !task.active
                              ? 'line-through text-[#757C77]'
                              : 'text-[#2D312E]'
                          }`}
                        >
                          {task.text}
                        </span>
                        {expired ? (
                          <span className="rounded-full bg-[#FAF0EC] border border-[#E4C2B7] text-[#7A3220] px-1.5 py-0.5 text-[9.5px] font-medium shrink-0">
                            Caducada
                          </span>
                        ) : !task.active ? (
                          <span className="rounded-full bg-[#ECE8DF] text-[#656C67] px-1.5 py-0.5 text-[9.5px] font-medium shrink-0">
                            Pausada
                          </span>
                        ) : null}
                      </div>
                      <p className="text-[10.5px] text-[#656C67] mt-0.5">
                        {formatRecurringDaysLabel(task.daysOfWeek)} · {slotText}
                        {task.startDate ? ` · desde ${task.startDate}` : ''}
                        {task.endDate ? ` · hasta ${task.endDate}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {onUpdateRecurringTask ? (
                        <button
                          type="button"
                          data-testid={`recurring-edit-btn-${task.id}`}
                          aria-label={`Editar tarea recurrente "${task.text}"`}
                          onClick={() => {
                            setEditingRecId(task.id);
                            setEditRecText(task.text);
                            setEditRecSlot(task.timeSlot);
                            setEditRecMode(task.mode ?? '');
                            setEditRecDays([...task.daysOfWeek]);
                            setEditRecStartDate(task.startDate ?? '');
                            setEditRecEndDate(task.endDate ?? '');
                          }}
                          className="min-h-[26px] inline-flex items-center gap-1 rounded-full border border-[#C9D9CE] bg-[#ECF2EE] hover:bg-[#DFEBE3] px-2 text-[10px] font-medium text-[#2F4A39] cursor-pointer"
                        >
                          <Pencil className="w-2.5 h-2.5" aria-hidden="true" />
                          <span>Editar</span>
                        </button>
                      ) : null}
                      {onToggleRecurringTask ? (
                        <button
                          type="button"
                          onClick={() => onToggleRecurringTask(task.id)}
                          className="min-h-[26px] rounded-full border border-[#DFD8C8] bg-[#FAF8F4] hover:bg-[#EFECE4] px-2 text-[10px] font-medium text-[#4B514D] cursor-pointer"
                        >
                          {task.active ? 'Pausar' : 'Activar'}
                        </button>
                      ) : null}
                      {onRemoveRecurringTask ? (
                        <button
                          type="button"
                          aria-label={`Eliminar tarea recurrente "${task.text}"`}
                          onClick={() => {
                            if (editingRecId === task.id) setEditingRecId(null);
                            onRemoveRecurringTask(task.id);
                          }}
                          className="min-h-[26px] min-w-[26px] inline-flex items-center justify-center rounded-full text-[#757C77] hover:text-[#7A3220] hover:bg-[#FAF0EC] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-[11px] text-[#757C77]">
              Programa hábitos o pendientes que se repitan ciertos días de la semana y opcionalmente hasta una fecha de caducidad.
            </p>
          )}
        </div>
      ) : null}

      {/* Interactive Focus / Fácil / RE / Personas / Hábitos buttons — click to manage Focus Task List */}
      <div className="space-y-2">
        <div
          data-testid="planner-energy-summary"
          className="flex flex-nowrap sm:flex-wrap items-center gap-1.5 text-[10px] overflow-x-auto no-scrollbar -mx-1 px-1 max-w-full"
        >
          {PLANNER_MODE_ORDER.map((modeKey) => {
            const meta = PLANNER_MODE_META[modeKey];
            const mins = getModeMinutesFromSummary(energySummary, modeKey);
            const savedCount = getFocusTasksForMode(focusTasks, modeKey).length;
            const isDrawerOpen = activeFocusDrawerMode === modeKey;
            return (
              <button
                key={modeKey}
                type="button"
                data-testid={`focus-list-btn-${modeKey}`}
                aria-pressed={isDrawerOpen}
                aria-expanded={isDrawerOpen}
                onClick={() => handleOpenFocusDrawer(modeKey)}
                title={`Programar lista de tareas de ${meta.label}`}
                className={`min-h-[26px] inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-medium whitespace-nowrap transition-colors cursor-pointer ${
                  isDrawerOpen
                    ? meta.activePillClass
                    : mins > 0
                      ? `${meta.rowClass} border-transparent ${meta.badgeTextClass} hover:opacity-90`
                      : 'bg-[#FAF8F4] border-[#EDE9DF] text-[#656C67] hover:bg-[#EFECE4]'
                }`}
              >
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: meta.dotColor }}
                  aria-hidden="true"
                />
                <span>{meta.shortLabel}</span>
                <span className="font-mono tabular-nums opacity-80">
                  {formatDurationEs(mins)}
                </span>
                {savedCount > 0 ? (
                  <span
                    className="ml-0.5 inline-flex items-center justify-center rounded-full bg-white/75 border border-black/10 px-1 text-[9px] font-mono tabular-nums leading-[14px]"
                    title={`${savedCount} en lista`}
                  >
                    {savedCount}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>

        {/* Collapsible Focus Task List Editor */}
        {activeFocusDrawerMode && onAddFocusTask ? (
          <div
            data-testid="focus-task-drawer"
            className="rounded-2xl bg-[#FAF8F4] border border-[#E2DDD2] p-3 space-y-2.5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{
                    backgroundColor: PLANNER_MODE_META[activeFocusDrawerMode].dotColor,
                  }}
                  aria-hidden="true"
                />
                <span className="text-xs font-semibold text-[#2D312E] truncate">
                  Lista para considerar · {PLANNER_MODE_META[activeFocusDrawerMode].label}
                </span>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setFocusDrawerShowAll((prev) => !prev)}
                  className="min-h-[24px] rounded-full border border-[#DFD8C8] bg-white px-2 text-[10px] font-medium text-[#4B514D] hover:bg-[#EFECE4] cursor-pointer whitespace-nowrap"
                >
                  {focusDrawerShowAll ? 'Solo este modo' : `Ver todas (${focusTasks.length})`}
                </button>
                <button
                  type="button"
                  aria-label="Cerrar lista de enfoque"
                  onClick={() => setActiveFocusDrawerMode(null)}
                  className="min-h-[24px] min-w-[24px] inline-flex items-center justify-center rounded-full text-[#656C67] hover:bg-[#ECE8DF] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>

            <form onSubmit={handleSubmitFocusTask} className="flex items-center gap-1.5">
              <input
                ref={focusTaskInputRef}
                type="text"
                data-testid="focus-task-input"
                value={focusTaskDraft}
                onChange={(e) => setFocusTaskDraft(e.target.value)}
                placeholder={`Agregar tarea para ${PLANNER_MODE_META[activeFocusDrawerMode].shortLabel}...`}
                className="flex-1 min-w-0 min-h-[34px] rounded-xl border border-[#DFD8C8] bg-white px-3 text-xs text-[#2D312E] placeholder:text-[#A39E93] focus:outline-none focus:border-[#6B8E78]"
              />
              <button
                type="submit"
                data-testid="focus-task-add-btn"
                disabled={!focusTaskDraft.trim()}
                className="min-h-[34px] inline-flex items-center gap-1 rounded-full bg-[#6B8E78] hover:bg-[#587864] disabled:opacity-40 text-white text-xs font-medium px-3 cursor-pointer shrink-0 whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Añadir</span>
              </button>
            </form>

            {drawerTasks.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {drawerTasks.map((task) => {
                  const tMeta = PLANNER_MODE_META[task.mode];
                  return (
                    <div
                      key={task.id}
                      data-testid={`focus-task-chip-${task.id}`}
                      className="inline-flex items-center gap-1 rounded-full border border-[#DFD8C8] bg-white pl-2 pr-1 py-0.5 text-[11px] text-[#2D312E]"
                    >
                      <button
                        type="button"
                        onClick={() => handleAssignTaskToNextEmptySlot(task)}
                        title="Tocar para colocar en el siguiente espacio libre de hoy"
                        className="inline-flex items-center gap-1 cursor-pointer hover:text-[#2F4A39]"
                      >
                        <span
                          className="w-1.5 h-1.5 rounded-full shrink-0"
                          style={{ backgroundColor: tMeta.dotColor }}
                          aria-hidden="true"
                        />
                        <span>{task.text}</span>
                      </button>
                      {onRemoveFocusTask ? (
                        <button
                          type="button"
                          onClick={() => onRemoveFocusTask(task.id)}
                          aria-label={`Quitar "${task.text}" de la lista`}
                          className="p-0.5 rounded-full text-[#8A8F8B] hover:text-[#9A422B] cursor-pointer"
                        >
                          <X className="w-3 h-3" aria-hidden="true" />
                        </button>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-[11px] text-[#757C77]">
                Agrega tus tareas clave aquí; luego podrás elegirlas rápido desde los tres puntitos de cualquier bloque del día.
              </p>
            )}
          </div>
        ) : null}
      </div>

      {/* Special pinned first section: Para hoy (supports multiple rows; moving one to an hour compacts back down) */}
      <div
        data-testid="planner-today-section"
        className="space-y-1 border-t border-[#F0ECE3] pt-2"
      >
        {todayKeys.map((key) => renderRow(key, { isSpecial: 'today' }))}
        {onAddTodaySlot ? (
          <div className="flex justify-end pr-1 pt-0.5">
            <button
              type="button"
              data-testid="planner-add-today-slot-btn"
              onClick={onAddTodaySlot}
              className="min-h-[24px] inline-flex items-center gap-1 rounded-full border border-dashed border-[#C9D9CE] bg-[#F5F8F6] hover:bg-[#ECF2EE] px-2.5 text-[10.5px] font-medium text-[#466351] transition-colors cursor-pointer"
            >
              <Plus className="w-3 h-3" aria-hidden="true" />
              <span>Otro «Para hoy»</span>
            </button>
          </div>
        ) : null}
      </div>

      {/* Scrollable half-hour slots */}
      <div
        ref={listRef}
        onDragLeave={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
            setDragOverKey(null);
            setIsExternalDrag(false);
          }
        }}
        className="relative max-h-[370px] overflow-y-auto pr-1 divide-y divide-[#F2EEE5] border-y border-[#F0ECE3]"
      >
        {slots.map((timeHHMM) => renderRow(timeHHMM))}
      </div>

      {/* Unfinished tasks carried over from previous days — right after 10 PM, draggable up */}
      {yesterdayKeys.length > 0 ? (
        <div
          data-testid="planner-yesterday-section"
          aria-label="Pendientes de ayer"
          className="space-y-1.5 pt-1"
        >
          <p className="text-[10.5px] font-medium text-[#7A3220] px-1">
            De ayer · {yesterdayKeys.length}{' '}
            {yesterdayKeys.length === 1 ? 'pendiente' : 'pendientes'} (arrastra hacia arriba)
          </p>
          <div className="space-y-1">
            {yesterdayKeys.map((key) =>
              renderRow(key, { isSpecial: 'yesterday' })
            )}
          </div>
        </div>
      ) : null}

      {/* Special pinned last row: Mañana (collects overflow and carries over to Para hoy) */}
      <div className="space-y-1">
        {renderRow(PLANNER_TOMORROW_KEY, { isSpecial: 'tomorrow' })}
      </div>
    </section>
  );
}
