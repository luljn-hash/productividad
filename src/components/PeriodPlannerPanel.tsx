import { FormEvent, useMemo, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  MoreHorizontal,
  Plus,
  Target,
  Trash2,
} from 'lucide-react';
import { YearlyGoals, getISOWeekNumber } from '../utils/dashboardBackup';
import {
  MATRIX_DEFAULT_MONTHS_SPAN,
  MONTH_LABELS_ES,
  MatrixAccentColor,
  MatrixCellCoords,
  MonthlyViewMode,
  PeriodPlannerState,
  WEEKDAY_LABELS_SHORT_ES,
  addDays,
  createDefaultMonthlyMatrix,
  formatLocalDateKey,
  formatMonthSpanTitle,
  formatWeekRangeTitle,
  getMonthCalendarCells,
  getMonthKey,
  getMultiMonthDescriptors,
  getWeekDays,
  parseLocalDateKey,
} from '../utils/periodPlanner';
import {
  PLANNER_MODE_META,
  PLANNER_MODE_ORDER,
  PlannerEnergyMode,
} from '../utils/dayPlanner';
import { MonthlyMatrixPlanner } from './MonthlyMatrixPlanner';

interface PeriodPlannerPanelProps {
  state: PeriodPlannerState;
  yearlyGoals: YearlyGoals;
  todayKey: string;
  todayObjectiveFallback?: string;
  onUpdateWeeklyGoal: (
    year: number,
    weekNum: number,
    patch: { text?: string; done?: boolean }
  ) => void;
  onUpdateMonthlyGoal: (
    year: number,
    monthIndex: number,
    patch: { text?: string; done?: boolean }
  ) => void;
  onAddDayTask: (dateKey: string, text: string) => void;
  onToggleDayTask: (dateKey: string, id: string) => void;
  onSetDayTaskMode?: (
    dateKey: string,
    id: string,
    mode: PlannerEnergyMode | undefined
  ) => void;
  onRemoveDayTask: (dateKey: string, id: string) => void;
  onAddMonthPriority: (monthKey: string, text: string) => void;
  onToggleMonthPriority: (monthKey: string, id: string) => void;
  onRemoveMonthPriority: (monthKey: string, id: string) => void;
  onSetMonthlyViewMode?: (mode: MonthlyViewMode) => void;
  onSetDailyObjective?: (dateKey: string, value: string) => void;
  onSetMatrixCell?: (
    groupId: string,
    rowId: string,
    cellKey: string,
    value: string
  ) => void;
  onSetMatrixCellMode?: (
    groupId: string,
    rowId: string,
    cellKey: string,
    mode: PlannerEnergyMode | undefined
  ) => void;
  onAddMatrixGroup?: (emoji: string, label: string, color: MatrixAccentColor) => void;
  onUpdateMatrixGroup?: (
    groupId: string,
    patch: { emoji?: string; label?: string; color?: MatrixAccentColor }
  ) => void;
  onRemoveMatrixGroup?: (groupId: string) => void;
  onMoveMatrixGroup?: (groupId: string, direction: 'up' | 'down') => void;
  onAddMatrixRow?: (groupId: string) => void;
  onRemoveMatrixRow?: (groupId: string, rowId: string) => void;
  onMoveMatrixRow?: (
    sourceGroupId: string,
    sourceRowId: string,
    targetGroupId: string,
    targetRowId: string
  ) => void;
  onMoveMatrixCell?: (source: MatrixCellCoords, target: MatrixCellCoords) => void;
  onAddBacklogItem?: (
    groupId: string,
    input: { text: string; mode?: PlannerEnergyMode; note?: string }
  ) => void;
  onUpdateBacklogItem?: (
    groupId: string,
    itemId: string,
    patch: {
      text?: string;
      mode?: PlannerEnergyMode | undefined;
      hasModePatch?: boolean;
      note?: string;
    }
  ) => void;
  onToggleBacklogItem?: (groupId: string, itemId: string) => void;
  onRemoveBacklogItem?: (groupId: string, itemId: string) => void;
  onPlaceBacklogItem?: (groupId: string, itemId: string, cellKey: string) => void;
  onPullAreaTasksFromSheet?: () => void;
  onSaveAreaTasksToSheet?: () => void;
  sheetConfigured?: boolean;
  sheetUrl?: string;
  areaSyncBusy?: boolean;
  onSetAsMainGoal?: (text: string) => void;
  onSetAsSecondaryGoal?: (text: string, targetIndex: 0 | 1 | 2) => void;
}

type PlannerSubView = 'weekly' | 'monthly';

export function PeriodPlannerPanel({
  state,
  yearlyGoals,
  todayKey,
  todayObjectiveFallback = '',
  onUpdateWeeklyGoal,
  onUpdateMonthlyGoal,
  onAddDayTask,
  onToggleDayTask,
  onSetDayTaskMode,
  onRemoveDayTask,
  onAddMonthPriority,
  onToggleMonthPriority,
  onRemoveMonthPriority,
  onSetMonthlyViewMode,
  onSetDailyObjective,
  onSetMatrixCell,
  onSetMatrixCellMode,
  onAddMatrixGroup,
  onUpdateMatrixGroup,
  onRemoveMatrixGroup,
  onMoveMatrixGroup,
  onAddMatrixRow,
  onRemoveMatrixRow,
  onMoveMatrixRow,
  onMoveMatrixCell,
  onAddBacklogItem,
  onUpdateBacklogItem,
  onToggleBacklogItem,
  onRemoveBacklogItem,
  onPlaceBacklogItem,
  onPullAreaTasksFromSheet,
  onSaveAreaTasksToSheet,
  sheetConfigured = false,
  sheetUrl,
  areaSyncBusy = false,
  onSetAsMainGoal,
  onSetAsSecondaryGoal,
}: PeriodPlannerPanelProps) {
  const [subView, setSubView] = useState<PlannerSubView>('monthly');
  const [localMonthlyView, setLocalMonthlyView] = useState<MonthlyViewMode>('matrix');
  const [openTaskMenuId, setOpenTaskMenuId] = useState<string | null>(null);
  const [anchorDate, setAnchorDate] = useState<Date>(() =>
    parseLocalDateKey(todayKey)
  );
  const [selectedMonthDateKey, setSelectedMonthDateKey] = useState<string>(todayKey);
  const [dayDrafts, setDayDrafts] = useState<Record<string, string>>({});
  const [monthPriorityDraft, setMonthPriorityDraft] = useState('');
  const [calendarDayDraft, setCalendarDayDraft] = useState('');

  const monthlyView: MonthlyViewMode = localMonthlyView;
  const effectiveMatrix = useMemo(
    () =>
      state.matrix && state.matrix.groups.length > 0
        ? state.matrix
        : createDefaultMonthlyMatrix(),
    [state.matrix]
  );

  const handleSelectMonthlyView = (mode: MonthlyViewMode) => {
    setLocalMonthlyView(mode);
  };

  const weekDays = useMemo(() => getWeekDays(anchorDate), [anchorDate]);
  const weekNum = useMemo(() => getISOWeekNumber(anchorDate), [anchorDate]);
  const weekYear = anchorDate.getFullYear();
  const weeklyGoalEntry = yearlyGoals.weekly[String(weekYear)]?.[String(weekNum)] ?? {
    text: '',
    done: false,
  };

  const monthYear = anchorDate.getFullYear();
  const monthIndex0 = anchorDate.getMonth();
  const monthNum1 = monthIndex0 + 1;
  const monthKey = getMonthKey(monthYear, monthIndex0);
  const monthlyGoalEntry = yearlyGoals.monthly[String(monthYear)]?.[String(monthNum1)] ?? {
    text: '',
    done: false,
  };
  const monthCells = useMemo(
    () => getMonthCalendarCells(monthYear, monthIndex0),
    [monthYear, monthIndex0]
  );
  const matrixSpanTitle = useMemo(() => {
    const { spans } = getMultiMonthDescriptors(
      monthYear,
      monthIndex0,
      MATRIX_DEFAULT_MONTHS_SPAN
    );
    return formatMonthSpanTitle(spans);
  }, [monthYear, monthIndex0]);
  const monthPriorities = state.monthPriorities[monthKey] ?? [];
  const selectedDayTasks = state.byDate[selectedMonthDateKey] ?? [];

  const handleShiftPeriod = (delta: -1 | 1) => {
    if (subView === 'weekly') {
      setAnchorDate((prev) => addDays(prev, delta * 7));
    } else {
      setAnchorDate(
        (prev) => new Date(prev.getFullYear(), prev.getMonth() + delta, 1)
      );
    }
  };

  const handleGoToday = () => {
    const today = parseLocalDateKey(todayKey);
    setAnchorDate(today);
    setSelectedMonthDateKey(todayKey);
  };

  const handleDaySubmit = (e: FormEvent, dateKey: string) => {
    e.preventDefault();
    const draft = (dayDrafts[dateKey] ?? '').trim();
    if (!draft) return;
    onAddDayTask(dateKey, draft);
    setDayDrafts((prev) => ({ ...prev, [dateKey]: '' }));
  };

  const handleMonthPrioritySubmit = (e: FormEvent) => {
    e.preventDefault();
    const draft = monthPriorityDraft.trim();
    if (!draft) return;
    onAddMonthPriority(monthKey, draft);
    setMonthPriorityDraft('');
  };

  const handleCalendarDaySubmit = (e: FormEvent) => {
    e.preventDefault();
    const draft = calendarDayDraft.trim();
    if (!draft) return;
    onAddDayTask(selectedMonthDateKey, draft);
    setCalendarDayDraft('');
  };

  const isSelectedMonthDayToday = selectedMonthDateKey === todayKey;

  return (
    <section
      data-testid="period-planner-panel"
      aria-label="Planeador semanal y mensual"
      className="min-w-0 max-w-full overflow-hidden bg-white rounded-3xl border border-[#E7E3DA] p-4 sm:p-6 shadow-[0_4px_24px_rgba(45,49,46,0.04)] animate-gentle-in space-y-5"
    >
      {/* Top header & view switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="space-y-0.5">
          <p className="text-xs font-medium text-[#6B8E78] tracking-wide">
            Visión amplia
          </p>
          <h1
            className="font-display text-2xl sm:text-[26px] font-medium text-[#2D312E] leading-tight"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Planeador {subView === 'weekly' ? 'semanal' : 'mensual'}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            role="tablist"
            aria-label="Vista del planeador"
            className="inline-flex items-center gap-1 p-1 rounded-full bg-[#ECE8DF] border border-[#E2DDD2]"
          >
            <button
              type="button"
              role="tab"
              data-testid="planner-subtab-weekly"
              aria-selected={subView === 'weekly'}
              onClick={() => setSubView('weekly')}
              className={`min-h-[34px] rounded-full px-3.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                subView === 'weekly'
                  ? 'bg-white text-[#2D312E] shadow-xs'
                  : 'text-[#656C67] hover:text-[#2D312E]'
              }`}
            >
              Semanal
            </button>
            <button
              type="button"
              role="tab"
              data-testid="planner-subtab-monthly"
              aria-selected={subView === 'monthly'}
              onClick={() => setSubView('monthly')}
              className={`min-h-[34px] rounded-full px-3.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                subView === 'monthly'
                  ? 'bg-white text-[#2D312E] shadow-xs'
                  : 'text-[#656C67] hover:text-[#2D312E]'
              }`}
            >
              Mensual
            </button>
          </div>

          <div className="inline-flex items-center gap-1">
            <button
              type="button"
              onClick={() => handleShiftPeriod(-1)}
              aria-label={subView === 'weekly' ? 'Semana anterior' : 'Mes anterior'}
              className="min-h-[34px] min-w-[34px] inline-flex items-center justify-center rounded-full border border-[#E2DDD2] bg-[#FAF8F4] hover:bg-[#EFECE4] text-[#2D312E] cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={handleGoToday}
              className="min-h-[34px] rounded-full border border-[#E2DDD2] bg-[#FAF8F4] hover:bg-[#EFECE4] px-3 text-xs font-medium text-[#4B514D] cursor-pointer whitespace-nowrap"
            >
              Hoy
            </button>
            <button
              type="button"
              onClick={() => handleShiftPeriod(1)}
              aria-label={subView === 'weekly' ? 'Semana siguiente' : 'Mes siguiente'}
              className="min-h-[34px] min-w-[34px] inline-flex items-center justify-center rounded-full border border-[#E2DDD2] bg-[#FAF8F4] hover:bg-[#EFECE4] text-[#2D312E] cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>

      {/* Period title & synced main goal */}
      {subView === 'weekly' ? (
        <div className="rounded-2xl bg-[#ECF2EE] border border-[#C9D9CE] p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center gap-3">
          <div className="shrink-0">
            <p className="text-[11px] font-semibold text-[#466351] uppercase tracking-wide">
              Semana {weekNum}
            </p>
            <p className="font-mono text-xs text-[#2F4A39] tabular-nums">
              {formatWeekRangeTitle(weekDays)}
            </p>
          </div>
          <div className="flex-1 min-w-0 flex items-center gap-2.5 bg-white/80 rounded-xl border border-[#C9D9CE] px-3 py-1.5">
            <button
              type="button"
              disabled={!weeklyGoalEntry.text.trim()}
              onClick={() =>
                onUpdateWeeklyGoal(weekYear, weekNum, {
                  done: !weeklyGoalEntry.done,
                })
              }
              aria-pressed={weeklyGoalEntry.done}
              aria-label="Completar objetivo de esta semana"
              className="min-h-[28px] min-w-[28px] flex items-center justify-center rounded-full cursor-pointer disabled:opacity-40 shrink-0"
            >
              <span
                className={`w-4 h-4 rounded-full border flex items-center justify-center ${
                  weeklyGoalEntry.done && weeklyGoalEntry.text.trim()
                    ? 'bg-[#6B8E78] border-[#6B8E78] text-white'
                    : 'border-[#CFCAC0] bg-white'
                }`}
              >
                {weeklyGoalEntry.done && weeklyGoalEntry.text.trim() ? (
                  <Check className="w-2.5 h-2.5" strokeWidth={2.75} />
                ) : null}
              </span>
            </button>
            <input
              type="text"
              data-testid="weekly-goal-input"
              aria-label="Objetivo principal de la semana"
              value={weeklyGoalEntry.text}
              onChange={(e) =>
                onUpdateWeeklyGoal(weekYear, weekNum, { text: e.target.value })
              }
              placeholder="Objetivo principal de esta semana (se sincroniza con tu Dashboard)..."
              className={`w-full bg-transparent text-xs sm:text-sm placeholder:text-[#8A8F8B] focus:outline-none py-0.5 ${
                weeklyGoalEntry.done && weeklyGoalEntry.text.trim()
                  ? 'line-through text-[#8A8F8B]'
                  : 'text-[#2D312E]'
              }`}
            />
          </div>
        </div>
      ) : (
        <div className="rounded-2xl bg-[#ECF2EE] border border-[#C9D9CE] p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center gap-3">
          <div className="shrink-0">
            <p className="text-[11px] font-semibold text-[#466351] uppercase tracking-wide">
              {monthlyView === 'matrix'
                ? '3 meses corridos'
                : MONTH_LABELS_ES[monthIndex0]}
            </p>
            <p className="font-mono text-xs text-[#2F4A39] tabular-nums">
              {monthlyView === 'matrix' ? matrixSpanTitle : monthYear}
            </p>
          </div>
          <div className="flex-1 min-w-0 flex items-center gap-2.5 bg-white/80 rounded-xl border border-[#C9D9CE] px-3 py-1.5">
            <button
              type="button"
              disabled={!monthlyGoalEntry.text.trim()}
              onClick={() =>
                onUpdateMonthlyGoal(monthYear, monthNum1, {
                  done: !monthlyGoalEntry.done,
                })
              }
              aria-pressed={monthlyGoalEntry.done}
              aria-label="Completar objetivo de este mes"
              className="min-h-[28px] min-w-[28px] flex items-center justify-center rounded-full cursor-pointer disabled:opacity-40 shrink-0"
            >
              <span
                className={`w-4 h-4 rounded-full border flex items-center justify-center ${
                  monthlyGoalEntry.done && monthlyGoalEntry.text.trim()
                    ? 'bg-[#6B8E78] border-[#6B8E78] text-white'
                    : 'border-[#CFCAC0] bg-white'
                }`}
              >
                {monthlyGoalEntry.done && monthlyGoalEntry.text.trim() ? (
                  <Check className="w-2.5 h-2.5" strokeWidth={2.75} />
                ) : null}
              </span>
            </button>
            <input
              type="text"
              data-testid="monthly-goal-input"
              aria-label="Objetivo principal del mes"
              value={monthlyGoalEntry.text}
              onChange={(e) =>
                onUpdateMonthlyGoal(monthYear, monthNum1, { text: e.target.value })
              }
              placeholder="Objetivo principal del mes (se sincroniza con tu Dashboard)..."
              className={`w-full bg-transparent text-xs sm:text-sm placeholder:text-[#8A8F8B] focus:outline-none py-0.5 ${
                monthlyGoalEntry.done && monthlyGoalEntry.text.trim()
                  ? 'line-through text-[#8A8F8B]'
                  : 'text-[#2D312E]'
              }`}
            />
          </div>
        </div>
      )}

      {/* WEEKLY VIEW */}
      {subView === 'weekly' ? (
        <div
          data-testid="weekly-planner-grid"
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7 gap-2.5"
        >
          {weekDays.map((day) => {
            const isToday = day.dateKey === todayKey;
            const tasks = state.byDate[day.dateKey] ?? [];
            const draft = dayDrafts[day.dateKey] ?? '';

            return (
              <div
                key={day.dateKey}
                data-week-day={day.dateKey}
                className={`rounded-2xl border p-2.5 flex flex-col gap-2 min-h-[210px] ${
                  isToday
                    ? 'bg-[#F5F8F6] border-[#6B8E78]/60'
                    : 'bg-[#FAF8F4] border-[#EDE9DF]'
                }`}
              >
                <div className="flex items-baseline justify-between gap-1 border-b border-[#EDE9DF] pb-1.5">
                  <span
                    className={`text-xs font-semibold ${
                      isToday ? 'text-[#2F4A39]' : 'text-[#2D312E]'
                    }`}
                  >
                    {day.weekdayFull}
                  </span>
                  <span className="font-mono tabular-nums text-[10.5px] text-[#757C77]">
                    {day.dayNumber} {day.monthShort}
                  </span>
                </div>

                <ul className="flex-1 space-y-1.5">
                  {tasks.map((task) => {
                    const taskMeta = task.mode ? PLANNER_MODE_META[task.mode] : null;
                    return (
                    <li
                      key={task.id}
                      style={
                        taskMeta
                          ? { borderLeft: `3px solid ${taskMeta.dotColor}` }
                          : undefined
                      }
                      className="group rounded-xl bg-white border border-[#EDE9DF] px-2 py-1.5 text-xs space-y-1.5"
                    >
                      <div className="flex items-start gap-1.5">
                        <button
                          type="button"
                          onClick={() => onToggleDayTask(day.dateKey, task.id)}
                          aria-pressed={task.done}
                          aria-label={
                            task.done
                              ? `Desmarcar "${task.text}"`
                              : `Completar "${task.text}"`
                          }
                          className="mt-0.5 shrink-0 cursor-pointer"
                        >
                          <span
                            className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center ${
                              task.done
                                ? 'bg-[#6B8E78] border-[#6B8E78] text-white'
                                : 'border-[#CFCAC0] bg-[#FAF8F4]'
                            }`}
                          >
                            {task.done ? (
                              <Check className="w-2.5 h-2.5" strokeWidth={2.75} />
                            ) : null}
                          </span>
                        </button>
                        <span
                          className={`flex-1 min-w-0 leading-snug break-words ${
                            task.done
                              ? 'line-through text-[#8A8F8B]'
                              : 'text-[#2D312E]'
                          }`}
                        >
                          {task.text}
                        </span>
                        {onSetDayTaskMode || onSetAsMainGoal || onSetAsSecondaryGoal ? (
                          <button
                            type="button"
                            onClick={() =>
                              setOpenTaskMenuId((prev) =>
                                prev === task.id ? null : task.id
                              )
                            }
                            aria-label={`Opciones de "${task.text}"`}
                            className="p-0.5 rounded-full text-[#8A8F8B] hover:text-[#2D312E] cursor-pointer shrink-0"
                          >
                            <MoreHorizontal className="w-3 h-3" aria-hidden="true" />
                          </button>
                        ) : null}
                        <button
                          type="button"
                          onClick={() => onRemoveDayTask(day.dateKey, task.id)}
                          aria-label={`Eliminar "${task.text}"`}
                          className="p-0.5 rounded-full text-[#8A8F8B] hover:text-[#9A422B] cursor-pointer shrink-0 opacity-70 sm:opacity-0 sm:group-hover:opacity-100 sm:focus:opacity-100 transition-opacity"
                        >
                          <Trash2 className="w-3 h-3" aria-hidden="true" />
                        </button>
                      </div>

                      {openTaskMenuId === task.id ? (
                        <div className="flex flex-wrap items-center gap-1 pt-1 border-t border-[#F0ECE3]">
                          {onSetDayTaskMode ? (
                            <div className="inline-flex items-center gap-0.5 mr-1">
                              {PLANNER_MODE_ORDER.map((modeKey) => {
                                const m = PLANNER_MODE_META[modeKey];
                                const active = task.mode === modeKey;
                                return (
                                  <button
                                    key={modeKey}
                                    type="button"
                                    title={m.label}
                                    aria-label={`Etiqueta ${m.label}`}
                                    aria-pressed={active}
                                    onClick={() =>
                                      onSetDayTaskMode(
                                        day.dateKey,
                                        task.id,
                                        active ? undefined : modeKey
                                      )
                                    }
                                    className={`w-4 h-4 rounded-full inline-flex items-center justify-center cursor-pointer ${
                                      active
                                        ? 'ring-2 ring-offset-1 ring-[#2D312E]/40 scale-110'
                                        : 'opacity-70 hover:opacity-100'
                                    }`}
                                  >
                                    <span
                                      className="w-2.5 h-2.5 rounded-full"
                                      style={{ backgroundColor: m.dotColor }}
                                      aria-hidden="true"
                                    />
                                  </button>
                                );
                              })}
                            </div>
                          ) : null}
                          {onSetAsMainGoal ? (
                            <button
                              type="button"
                              onClick={() => {
                                onSetAsMainGoal(task.text);
                                setOpenTaskMenuId(null);
                              }}
                              className="min-h-[22px] inline-flex items-center gap-0.5 rounded-full border border-[#C9D9CE] bg-[#ECF2EE] px-1.5 text-[9.5px] font-medium text-[#2F4A39] cursor-pointer"
                            >
                              <Target className="w-2.5 h-2.5" aria-hidden="true" />
                              <span>Principal</span>
                            </button>
                          ) : null}
                          {onSetAsSecondaryGoal
                            ? ([0, 1, 2] as const).map((idx) => (
                                <button
                                  key={idx}
                                  type="button"
                                  onClick={() => {
                                    onSetAsSecondaryGoal(task.text, idx);
                                    setOpenTaskMenuId(null);
                                  }}
                                  className="min-h-[22px] rounded-full border border-[#DFD8C8] bg-[#FAF8F4] px-1.5 text-[9.5px] font-medium text-[#4B514D] cursor-pointer"
                                >
                                  S{idx + 1}
                                </button>
                              ))
                            : null}
                        </div>
                      ) : null}
                    </li>
                    );
                  })}
                </ul>

                <form
                  onSubmit={(e) => handleDaySubmit(e, day.dateKey)}
                  className="flex items-center gap-1 pt-1"
                >
                  <input
                    type="text"
                    value={draft}
                    aria-label={`Agregar tarea para ${day.weekdayFull} ${day.dayNumber}`}
                    onChange={(e) =>
                      setDayDrafts((prev) => ({
                        ...prev,
                        [day.dateKey]: e.target.value,
                      }))
                    }
                    placeholder="Agregar..."
                    className="flex-1 min-w-0 rounded-xl border border-[#E5E1D8] bg-white px-2 py-1 text-[11.5px] text-[#2D312E] placeholder:text-[#A39E93] focus:outline-none focus:border-[#6B8E78]"
                  />
                  <button
                    type="submit"
                    disabled={!draft.trim()}
                    aria-label={`Añadir a ${day.weekdayFull} ${day.dayNumber}`}
                    className="w-6 h-6 rounded-full bg-[#6B8E78] hover:bg-[#587864] disabled:opacity-35 text-white inline-flex items-center justify-center shrink-0 cursor-pointer"
                  >
                    <Plus className="w-3 h-3" aria-hidden="true" />
                  </button>
                </form>
              </div>
            );
          })}
        </div>
      ) : (
        /* MONTHLY VIEW: toggles cleanly between Calendario and horizontal Matriz */
        <div data-testid="monthly-planner-view" className="min-w-0 max-w-full space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div
              role="tablist"
              aria-label="Formato del planeador mensual"
              className="inline-flex items-center gap-1 p-1 rounded-full bg-[#ECE8DF] border border-[#E2DDD2]"
            >
              <button
                type="button"
                role="tab"
                data-testid="monthly-mode-matrix"
                aria-selected={monthlyView === 'matrix'}
                onClick={() => handleSelectMonthlyView('matrix')}
                className={`min-h-[30px] rounded-full px-3 text-[11.5px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  monthlyView === 'matrix'
                    ? 'bg-white text-[#2D312E] shadow-xs'
                    : 'text-[#656C67] hover:text-[#2D312E]'
                }`}
              >
                Matriz mensual
              </button>
              <button
                type="button"
                role="tab"
                data-testid="monthly-mode-calendar"
                aria-selected={monthlyView === 'calendar'}
                onClick={() => handleSelectMonthlyView('calendar')}
                className={`min-h-[30px] rounded-full px-3 text-[11.5px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  monthlyView === 'calendar'
                    ? 'bg-white text-[#2D312E] shadow-xs'
                    : 'text-[#656C67] hover:text-[#2D312E]'
                }`}
              >
                Calendario
              </button>
            </div>
          </div>

          {monthlyView === 'matrix' ? (
            <MonthlyMatrixPlanner
              matrix={effectiveMatrix}
              monthYear={monthYear}
              monthIndex0={monthIndex0}
              monthsSpan={MATRIX_DEFAULT_MONTHS_SPAN}
              todayKey={todayKey}
              dailyObjectives={state.dailyObjectives}
              todayObjectiveFallback={todayObjectiveFallback}
              onSetDailyObjective={onSetDailyObjective}
              onSetCell={(groupId, rowId, cellKey, value) =>
                onSetMatrixCell?.(groupId, rowId, cellKey, value)
              }
              onSetCellMode={onSetMatrixCellMode}
              onAddGroup={(emoji, label, color) =>
                onAddMatrixGroup?.(emoji, label, color)
              }
              onUpdateGroup={(groupId, patch) =>
                onUpdateMatrixGroup?.(groupId, patch)
              }
              onRemoveGroup={(groupId) => onRemoveMatrixGroup?.(groupId)}
              onMoveGroup={onMoveMatrixGroup}
              onAddRow={(groupId) => onAddMatrixRow?.(groupId)}
              onRemoveRow={(groupId, rowId) => onRemoveMatrixRow?.(groupId, rowId)}
              onMoveRow={onMoveMatrixRow}
              onMoveCell={onMoveMatrixCell}
              onAddBacklogItem={onAddBacklogItem}
              onUpdateBacklogItem={onUpdateBacklogItem}
              onToggleBacklogItem={onToggleBacklogItem}
              onRemoveBacklogItem={onRemoveBacklogItem}
              onPlaceBacklogItem={onPlaceBacklogItem}
              onPullAreaTasksFromSheet={onPullAreaTasksFromSheet}
              onSaveAreaTasksToSheet={onSaveAreaTasksToSheet}
              sheetConfigured={sheetConfigured}
              sheetUrl={sheetUrl}
              areaSyncBusy={areaSyncBusy}
            />
          ) : (
        <div className="grid grid-cols-1 lg:grid-cols-[1.5fr_0.9fr] gap-4 items-start">
          {/* Calendar grid */}
          <div className="space-y-2">
            <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-[#656C67]">
              {WEEKDAY_LABELS_SHORT_ES.map((lbl) => (
                <div key={lbl} className="py-1">
                  {lbl}
                </div>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-1">
              {monthCells.map((cell) => {
                const count = state.byDate[cell.dateKey]?.length ?? 0;
                const doneCount =
                  state.byDate[cell.dateKey]?.filter((t) => t.done).length ?? 0;
                const isToday = cell.dateKey === todayKey;
                const isSelected = cell.dateKey === selectedMonthDateKey;

                return (
                  <button
                    key={cell.dateKey}
                    type="button"
                    data-month-day={cell.dateKey}
                    onClick={() => setSelectedMonthDateKey(cell.dateKey)}
                    className={`min-h-[58px] sm:min-h-[68px] rounded-xl border p-1.5 text-left flex flex-col justify-between transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#ECF2EE] border-[#6B8E78] ring-1 ring-[#6B8E78]/40'
                        : isToday
                          ? 'bg-[#F5F8F6] border-[#C9D9CE]'
                          : cell.inCurrentMonth
                            ? 'bg-[#FAF8F4] border-[#EDE9DF] hover:bg-[#EFECE4]'
                            : 'bg-white/60 border-[#F2EEE5] opacity-55 hover:opacity-85'
                    }`}
                  >
                    <span
                      className={`font-mono tabular-nums text-[11px] font-semibold ${
                        isToday || isSelected
                          ? 'text-[#2F4A39]'
                          : 'text-[#4B514D]'
                      }`}
                    >
                      {cell.dayNumber}
                    </span>
                    {count > 0 ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-white border border-[#DCE5DF] px-1.5 py-0.5 font-mono tabular-nums text-[9.5px] font-medium text-[#466351] w-fit">
                        {doneCount}/{count}
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right sidebar: selected day tasks + monthly priorities */}
          <div className="space-y-4">
            <div className="rounded-2xl bg-[#FAF8F4] border border-[#EDE9DF] p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-xs font-semibold text-[#2D312E]">
                  {isSelectedMonthDayToday
                    ? `Hoy (${selectedMonthDateKey})`
                    : `Día ${selectedMonthDateKey}`}
                </h2>
                <span className="font-mono tabular-nums text-[10.5px] text-[#757C77]">
                  {selectedDayTasks.length}{' '}
                  {selectedDayTasks.length === 1 ? 'tarea' : 'tareas'}
                </span>
              </div>

              {selectedDayTasks.length > 0 ? (
                <ul className="space-y-1.5">
                  {selectedDayTasks.map((task) => {
                    const taskMeta = task.mode ? PLANNER_MODE_META[task.mode] : null;
                    return (
                    <li
                      key={task.id}
                      style={
                        taskMeta
                          ? { borderLeft: `3px solid ${taskMeta.dotColor}` }
                          : undefined
                      }
                      className="rounded-xl bg-white border border-[#EDE9DF] px-2.5 py-1.5 text-xs space-y-1"
                    >
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            onToggleDayTask(selectedMonthDateKey, task.id)
                          }
                          aria-pressed={task.done}
                          className="shrink-0 cursor-pointer"
                        >
                          <span
                            className={`w-4 h-4 rounded-full border flex items-center justify-center ${
                              task.done
                                ? 'bg-[#6B8E78] border-[#6B8E78] text-white'
                                : 'border-[#CFCAC0] bg-[#FAF8F4]'
                            }`}
                          >
                            {task.done ? (
                              <Check className="w-2.5 h-2.5" strokeWidth={2.75} />
                            ) : null}
                          </span>
                        </button>
                        <span
                          className={`flex-1 min-w-0 break-words ${
                            task.done
                              ? 'line-through text-[#8A8F8B]'
                              : 'text-[#2D312E]'
                          }`}
                        >
                          {task.text}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            onRemoveDayTask(selectedMonthDateKey, task.id)
                          }
                          aria-label={`Eliminar "${task.text}"`}
                          className="p-1 rounded-full text-[#8A8F8B] hover:text-[#9A422B] cursor-pointer shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                      {onSetDayTaskMode ? (
                        <div className="flex items-center gap-1 pl-6">
                          {PLANNER_MODE_ORDER.map((modeKey) => {
                            const m = PLANNER_MODE_META[modeKey];
                            const active = task.mode === modeKey;
                            return (
                              <button
                                key={modeKey}
                                type="button"
                                title={m.label}
                                aria-label={`Etiqueta ${m.label}`}
                                aria-pressed={active}
                                onClick={() =>
                                  onSetDayTaskMode(
                                    selectedMonthDateKey,
                                    task.id,
                                    active ? undefined : modeKey
                                  )
                                }
                                className={`w-3.5 h-3.5 rounded-full inline-flex items-center justify-center cursor-pointer ${
                                  active
                                    ? 'ring-2 ring-offset-1 ring-[#2D312E]/40 scale-110'
                                    : 'opacity-55 hover:opacity-100'
                                }`}
                              >
                                <span
                                  className="w-2 h-2 rounded-full"
                                  style={{ backgroundColor: m.dotColor }}
                                  aria-hidden="true"
                                />
                              </button>
                            );
                          })}
                        </div>
                      ) : null}
                    </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="text-xs text-[#757C77]">
                  Sin tareas aún para esta fecha. Se comparten con la vista semanal.
                </p>
              )}

              <form onSubmit={handleCalendarDaySubmit} className="flex gap-1.5">
                <input
                  type="text"
                  data-testid="month-selected-day-input"
                  value={calendarDayDraft}
                  onChange={(e) => setCalendarDayDraft(e.target.value)}
                  placeholder={`Agregar para ${formatLocalDateKey(
                    parseLocalDateKey(selectedMonthDateKey)
                  )}...`}
                  className="flex-1 min-w-0 rounded-xl border border-[#E5E1D8] bg-white px-2.5 py-1.5 text-xs text-[#2D312E] placeholder:text-[#A39E93] focus:outline-none focus:border-[#6B8E78]"
                />
                <button
                  type="submit"
                  disabled={!calendarDayDraft.trim()}
                  className="min-h-[34px] inline-flex items-center gap-1 rounded-full bg-[#6B8E78] hover:bg-[#587864] disabled:opacity-40 text-white px-3 text-xs font-medium cursor-pointer shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Añadir</span>
                </button>
              </form>
            </div>

            <div className="rounded-2xl bg-[#FAF8F4] border border-[#EDE9DF] p-3.5 space-y-2.5">
              <h2 className="text-xs font-semibold text-[#2D312E]">
                Prioridades de {MONTH_LABELS_ES[monthIndex0]}
              </h2>

              {monthPriorities.length > 0 ? (
                <ul className="space-y-1.5">
                  {monthPriorities.map((item) => (
                    <li
                      key={item.id}
                      className="flex items-center gap-2 rounded-xl bg-white border border-[#EDE9DF] px-2.5 py-1.5 text-xs"
                    >
                      <button
                        type="button"
                        onClick={() => onToggleMonthPriority(monthKey, item.id)}
                        aria-pressed={item.done}
                        className="shrink-0 cursor-pointer"
                      >
                        <span
                          className={`w-4 h-4 rounded-full border flex items-center justify-center ${
                            item.done
                              ? 'bg-[#6B8E78] border-[#6B8E78] text-white'
                              : 'border-[#CFCAC0] bg-[#FAF8F4]'
                          }`}
                        >
                          {item.done ? (
                            <Check className="w-2.5 h-2.5" strokeWidth={2.75} />
                          ) : null}
                        </span>
                      </button>
                      <span
                        className={`flex-1 min-w-0 break-words ${
                          item.done
                            ? 'line-through text-[#8A8F8B]'
                            : 'text-[#2D312E]'
                        }`}
                      >
                        {item.text}
                      </span>
                      <button
                        type="button"
                        onClick={() => onRemoveMonthPriority(monthKey, item.id)}
                        aria-label={`Eliminar prioridad "${item.text}"`}
                        className="p-1 rounded-full text-[#8A8F8B] hover:text-[#9A422B] cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-[#757C77]">
                  Anota los grandes frentes o proyectos del mes.
                </p>
              )}

              <form onSubmit={handleMonthPrioritySubmit} className="flex gap-1.5">
                <input
                  type="text"
                  data-testid="month-priority-input"
                  value={monthPriorityDraft}
                  onChange={(e) => setMonthPriorityDraft(e.target.value)}
                  placeholder="Agregar prioridad del mes..."
                  className="flex-1 min-w-0 rounded-xl border border-[#E5E1D8] bg-white px-2.5 py-1.5 text-xs text-[#2D312E] placeholder:text-[#A39E93] focus:outline-none focus:border-[#6B8E78]"
                />
                <button
                  type="submit"
                  disabled={!monthPriorityDraft.trim()}
                  className="min-h-[34px] inline-flex items-center gap-1 rounded-full bg-[#6B8E78] hover:bg-[#587864] disabled:opacity-40 text-white px-3 text-xs font-medium cursor-pointer shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Añadir</span>
                </button>
              </form>
            </div>
          </div>
        </div>
          )}
        </div>
      )}
    </section>
  );
}
