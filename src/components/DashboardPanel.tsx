import { ChangeEvent, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Download,
  FileSpreadsheet,
  Flame,
  Minus,
  Plus,
  TrendingDown,
  TrendingUp,
  Upload,
} from 'lucide-react';
import {
  DashboardMetrics,
  HabitEstablishmentStatus,
  MONTH_NAMES_ES,
  YearlyGoals,
  buildHabitDailySeries,
  countYearlyGoalsProgress,
  evaluateHabitEstablishment,
  evaluateIndividualHabitEstablishment,
  getISOWeekNumber,
  getQuarterForWeek,
  getWeekDateRangeLabel,
  getWeeksInQuarter,
} from '../utils/dashboardBackup';
import {
  PLANNER_MODE_META,
  PLANNER_MODE_ORDER,
  PlannerEntries,
  computePlannerEnergySummary,
  formatDurationEs,
  getModeMinutesFromSummary,
} from '../utils/dayPlanner';
import {
  HABIT_COLUMN_META,
  HABIT_COLUMN_ORDER,
  HabitColumnsState,
} from '../utils/habitColumns';
import {
  CALM_FOCUS_LABELS,
  CalmSliderState,
  getCalmSliderDaySummary,
  getCalmSliderRecentDayAverages,
} from '../utils/calmSlider';
import {
  GamificationBreakdown,
  GamificationState,
} from '../utils/gamification';
import { DashboardPointsCard } from './DashboardPointsCard';
import { HourlyHabit, PriorityHabit, getLocalDateKey } from '../utils/habitsAndExport';

interface DashboardPanelProps {
  metrics: DashboardMetrics;
  priorityHabits: PriorityHabit[];
  hourlyHabits: HourlyHabit[];
  plannerEntries: PlannerEntries;
  notesCount: number;
  yearlyGoals: YearlyGoals;
  onUpdateMonthlyGoal: (
    year: number,
    monthIndex: number,
    patch: { text?: string; done?: boolean }
  ) => void;
  onUpdateWeeklyGoal: (
    year: number,
    weekNum: number,
    patch: { text?: string; done?: boolean }
  ) => void;
  onAdjustPomodoroCount: (delta: number) => void;
  onAdjustBreathingCycles: (delta: number) => void;
  onExportFullBackup: () => void;
  onImportFullBackup: (xmlContent: string) => void;
  onShowToast: (message: string) => void;
  habitColumns?: HabitColumnsState;
  calmSlider?: CalmSliderState;
  gamification?: GamificationState;
  gamificationBreakdown?: GamificationBreakdown;
}

type GoalsView = 'monthly' | 'weekly';
type ChartRangeDays = 7 | 14 | 30;
type ChartGroupFilter = 'all' | 'priority' | 'hourly' | 'columns';

export function DashboardPanel({
  metrics,
  priorityHabits,
  hourlyHabits,
  plannerEntries,
  notesCount,
  yearlyGoals,
  onUpdateMonthlyGoal,
  onUpdateWeeklyGoal,
  onAdjustPomodoroCount,
  onAdjustBreathingCycles,
  onExportFullBackup,
  onImportFullBackup,
  onShowToast,
  habitColumns,
  calmSlider,
  gamification,
  gamificationBreakdown,
}: DashboardPanelProps) {
  const now = useMemo(() => new Date(), []);
  const todayKey = useMemo(() => getLocalDateKey(now), [now]);
  const calmTodaySummary = useMemo(
    () => (calmSlider ? getCalmSliderDaySummary(calmSlider, todayKey) : null),
    [calmSlider, todayKey]
  );
  const calmRecentDays = useMemo(
    () => (calmSlider ? getCalmSliderRecentDayAverages(calmSlider, 7) : []),
    [calmSlider]
  );
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1;
  const currentWeek = getISOWeekNumber(now);

  const [selectedYear, setSelectedYear] = useState<number>(currentYear);
  const [goalsView, setGoalsView] = useState<GoalsView>('monthly');
  const [selectedQuarter, setSelectedQuarter] = useState<1 | 2 | 3 | 4>(() =>
    getQuarterForWeek(currentWeek)
  );
  const [showPerHabitBreakdown, setShowPerHabitBreakdown] = useState(false);
  const [chartRange, setChartRange] = useState<ChartRangeDays>(14);
  const [chartFilter, setChartFilter] = useState<ChartGroupFilter>('all');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const priorityDone = priorityHabits.filter((h) => h.done).length;
  const priorityPct =
    priorityHabits.length > 0
      ? Math.round((priorityDone / priorityHabits.length) * 100)
      : 0;

  const hourlyDone = hourlyHabits.filter((h) => h.done).length;
  const hourlyPct =
    hourlyHabits.length > 0
      ? Math.round((hourlyDone / hourlyHabits.length) * 100)
      : 0;

  const establishment = useMemo(
    () =>
      evaluateHabitEstablishment(metrics.dailyHistory, {
        dateKey: todayKey,
        priorityDone,
        priorityTotal: priorityHabits.length,
        hourlyDone,
        hourlyTotal: hourlyHabits.length,
      }),
    [
      metrics.dailyHistory,
      todayKey,
      priorityDone,
      priorityHabits.length,
      hourlyDone,
      hourlyHabits.length,
    ]
  );

  const individualPriority = useMemo(
    () =>
      evaluateIndividualHabitEstablishment(
        priorityHabits,
        metrics.dailyHistory,
        todayKey
      ),
    [priorityHabits, metrics.dailyHistory, todayKey]
  );

  const individualHourly = useMemo(
    () =>
      evaluateIndividualHabitEstablishment(
        hourlyHabits,
        metrics.dailyHistory,
        todayKey
      ),
    [hourlyHabits, metrics.dailyHistory, todayKey]
  );

  const hasIndividualHistory = metrics.dailyHistory.some((d) =>
    Array.isArray(d.completedHabitIds)
  );

  const energySummary = useMemo(
    () => computePlannerEnergySummary(plannerEntries),
    [plannerEntries]
  );

  const bestStreakHabit = useMemo(() => {
    const all = [...individualPriority, ...individualHourly];
    let best: (typeof all)[number] | null = null;
    for (const item of all) {
      if (item.longestStreak > (best?.longestStreak ?? 0)) {
        best = item;
      }
    }
    return best;
  }, [individualPriority, individualHourly]);

  const habitChartEntries = useMemo(() => {
    const items: Array<{
      id: string;
      text: string;
      group: 'priority' | 'hourly' | 'columns';
      groupLabel: string;
      doneToday: boolean;
      currentStreak: number;
      series: ReturnType<typeof buildHabitDailySeries>;
      doneCount: number;
      trackedCount: number;
      ratePct: number;
    }> = [];

    const pushHabit = (
      id: string,
      text: string,
      group: 'priority' | 'hourly' | 'columns',
      groupLabel: string,
      doneToday: boolean,
      currentStreak: number
    ) => {
      const series = buildHabitDailySeries(
        id,
        metrics.dailyHistory,
        chartRange,
        todayKey,
        doneToday
      );
      const trackedCount = series.filter((p) => p.tracked).length;
      const doneCount = series.filter((p) => p.done).length;
      const ratePct =
        trackedCount > 0 ? Math.round((doneCount / trackedCount) * 100) : 0;
      items.push({
        id,
        text,
        group,
        groupLabel,
        doneToday,
        currentStreak,
        series,
        doneCount,
        trackedCount,
        ratePct,
      });
    };

    for (const h of individualPriority) {
      pushHabit(h.id, h.text, 'priority', 'Fundamental', h.doneToday, h.currentStreak);
    }
    for (const h of individualHourly) {
      pushHabit(h.id, h.text, 'hourly', 'Por hora', h.doneToday, h.currentStreak);
    }
    if (habitColumns) {
      for (const colKey of HABIT_COLUMN_ORDER) {
        const colMeta = HABIT_COLUMN_META[colKey];
        const list = habitColumns[colKey] ?? [];
        for (const item of list) {
          pushHabit(item.id, item.text, 'columns', colMeta.label, item.done, item.done ? 1 : 0);
        }
      }
    }

    if (chartFilter === 'all') return items;
    return items.filter((item) => item.group === chartFilter);
  }, [
    individualPriority,
    individualHourly,
    habitColumns,
    metrics.dailyHistory,
    chartRange,
    todayKey,
    chartFilter,
  ]);

  const statusTone = (status: HabitEstablishmentStatus) => {
    if (status === 'established') {
      return 'bg-[#6B8E78] text-white border-[#6B8E78]';
    }
    if (status === 'forming') {
      return 'bg-[#ECF2EE] text-[#2F4A39] border-[#C9D9CE]';
    }
    if (status === 'needs_support') {
      return 'bg-[#F2EFE7] text-[#6E5C49] border-[#DFD8C8]';
    }
    return 'bg-[#FAF8F4] text-[#656C67] border-[#E2DDD2]';
  };

  const goalStats = useMemo(
    () => countYearlyGoalsProgress(yearlyGoals, selectedYear),
    [yearlyGoals, selectedYear]
  );

  const visibleWeeks = useMemo(
    () => getWeeksInQuarter(selectedQuarter),
    [selectedQuarter]
  );

  const yearKey = String(selectedYear);
  const monthlyMap = yearlyGoals.monthly[yearKey] ?? {};
  const weeklyMap = yearlyGoals.weekly[yearKey] ?? {};

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      if (!content) {
        onShowToast('No se pudo leer el contenido del archivo.');
        return;
      }
      onImportFullBackup(content);
    };
    reader.onerror = () => {
      onShowToast('Ocurrió un error al leer el archivo seleccionado.');
    };
    reader.readAsText(file, 'utf-8');
  };

  return (
    <section
      aria-label="Dashboard de progreso y objetivos del año"
      className="bg-white rounded-3xl border border-[#E7E3DA] p-5 sm:p-7 shadow-[0_4px_24px_rgba(45,49,46,0.04)] animate-gentle-in space-y-6"
    >
      {/* Header & Excel Backup Actions */}
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-medium text-[#6B8E78] tracking-wide">
            Panel de avance
          </p>
          <h1
            className="font-display text-2xl sm:text-[28px] font-medium text-[#2D312E]"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Dashboard
          </h1>
          <p className="text-sm text-[#656C67]">
            Tu resumen de hábitos, pomodoros, respiración y objetivos del año.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onExportFullBackup}
            className="min-h-[40px] inline-flex items-center gap-1.5 rounded-full bg-[#2D312E] hover:bg-[#1F2220] text-[#F7F5F0] text-xs font-medium px-4 py-2 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Exportar Excel</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="min-h-[40px] inline-flex items-center gap-1.5 rounded-full border border-[#D8D3C8] bg-[#FAF8F4] hover:bg-[#EFECE4] text-[#2D312E] text-xs font-medium px-4 py-2 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Upload className="w-3.5 h-3.5 text-[#587864] shrink-0" aria-hidden="true" />
            <span>Importar Excel</span>
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept=".xls,.xml,application/vnd.ms-excel,text/xml"
            onChange={handleFileChange}
            className="sr-only"
            aria-label="Importar respaldo Excel de ANCLA"
            data-testid="dashboard-import-input"
          />
        </div>
      </div>

      {/* Key Counters */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="rounded-2xl bg-[#FAF8F4] border border-[#EDE9DF] p-3.5 space-y-2">
          <p className="text-[11px] font-medium text-[#656C67]">Pomodoros</p>
          <p
            className="font-mono text-2xl font-semibold tabular-nums text-[#2D312E]"
            data-testid="metric-pomodoros"
          >
            {metrics.pomodoroCount}
          </p>
          <div className="flex items-center justify-between gap-1 text-[11px] text-[#656C67]">
            <span>Hoy: {metrics.todayPomodoros}</span>
            <div className="inline-flex items-center gap-1">
              <button
                type="button"
                onClick={() => onAdjustPomodoroCount(-1)}
                disabled={metrics.pomodoroCount <= 0}
                aria-label="Restar un Pomodoro"
                className="w-6 h-6 inline-flex items-center justify-center rounded-full border border-[#E2DDD2] bg-white hover:bg-[#EFECE4] disabled:opacity-40 cursor-pointer"
              >
                <Minus className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={() => onAdjustPomodoroCount(1)}
                aria-label="Sumar un Pomodoro"
                className="w-6 h-6 inline-flex items-center justify-center rounded-full border border-[#E2DDD2] bg-white hover:bg-[#EFECE4] cursor-pointer"
              >
                <Plus className="w-3 h-3" />
              </button>
            </div>
          </div>
        </div>

        <div className="rounded-2xl bg-[#FAF8F4] border border-[#EDE9DF] p-3.5 space-y-2">
          <p className="text-[11px] font-medium text-[#656C67]">Respiración</p>
          <p
            className="font-mono text-2xl font-semibold tabular-nums text-[#2D312E]"
            data-testid="metric-breathing"
          >
            {metrics.breathingCycles}
          </p>
          <div className="flex items-center justify-between gap-1 text-[11px] text-[#656C67]">
            <span>Hoy: {metrics.todayBreathingCycles}</span>
            <div className="inline-flex items-center gap-1">
              <button
                type="button"
                onClick={() => onAdjustBreathingCycles(-1)}
                disabled={metrics.breathingCycles <= 0}
                aria-label="Restar un ciclo de respiración"
                className="w-6 h-6 inline-flex items-center justify-center rounded-full border border-[#E2DDD2] bg-white hover:bg-[#EFECE4] disabled:opacity-40 cursor-pointer"
              >
                <Minus className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={() => onAdjustBreathingCycles(1)}
                aria-label="Sumar un ciclo de respiración"
                className="w-6 h-6 inline-flex items-center justify-center rounded-full border border-[#E2DDD2] bg-white hover:bg-[#EFECE4] cursor-pointer"
              >
                <Plus className="w-3 h-3" />
              </button>
            </div>
          </div>
        </div>

        <div className="rounded-2xl bg-[#FAF8F4] border border-[#EDE9DF] p-3.5 space-y-2">
          <p className="text-[11px] font-medium text-[#656C67]">Días cerrados</p>
          <p className="font-mono text-2xl font-semibold tabular-nums text-[#2D312E]">
            {metrics.dailyHistory.length}
          </p>
          <p className="text-[11px] text-[#656C67]">En historial</p>
        </div>

        <div className="rounded-2xl bg-[#FAF8F4] border border-[#EDE9DF] p-3.5 space-y-2">
          <p className="text-[11px] font-medium text-[#656C67]">Textos</p>
          <p className="font-mono text-2xl font-semibold tabular-nums text-[#2D312E]">
            {notesCount}
          </p>
          <p className="text-[11px] text-[#656C67]">Guardados</p>
        </div>
      </div>

      {/* Habit Progress Bars */}
      <div className="rounded-2xl bg-[#F5F8F6] border border-[#DDE5DF] p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-xs font-semibold text-[#2D312E]">
            Hábitos de hoy
          </h2>
          <span className="text-[11px] text-[#466351] font-medium inline-flex items-center gap-1">
            <FileSpreadsheet className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Respaldo Excel incluye todo el historial</span>
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#4B514D]">Hábitos fundamentales</span>
              <span className="font-mono tabular-nums text-[#466351] font-medium">
                {priorityDone}/{priorityHabits.length} · {priorityPct}%
              </span>
            </div>
            <div className="h-2 rounded-full bg-[#DCE6DF] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#6B8E78] transition-all duration-300"
                style={{ width: `${priorityPct}%` }}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#4B514D]">Hábitos por hora</span>
              <span className="font-mono tabular-nums text-[#466351] font-medium">
                {hourlyDone}/{hourlyHabits.length} · {hourlyPct}%
              </span>
            </div>
            <div className="h-2 rounded-full bg-[#DCE6DF] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#6B8E78] transition-all duration-300"
                style={{ width: `${hourlyPct}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Planned Energy Balance (Focus / Fácil / RE) */}
      <div
        data-testid="dashboard-energy-balance"
        className="rounded-2xl bg-[#FAF8F4] border border-[#EDE9DF] p-4 space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xs font-semibold text-[#2D312E]">
            Balance de energía planeado hoy
          </h2>
          <span className="font-mono tabular-nums text-[11px] text-[#656C67]">
            Total clasificado: {formatDurationEs(energySummary.totalTaggedMinutes)}
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
          {PLANNER_MODE_ORDER.map((modeKey) => {
            const meta = PLANNER_MODE_META[modeKey];
            const mins = getModeMinutesFromSummary(energySummary, modeKey);
            return (
              <div
                key={modeKey}
                title={meta.label}
                className={`rounded-xl border border-[#EDE9DF] px-3 py-2.5 space-y-0.5 ${
                  mins > 0 ? meta.rowClass : 'bg-white'
                }`}
              >
                <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#2D312E] whitespace-nowrap">
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: meta.dotColor }}
                    aria-hidden="true"
                  />
                  <span>{meta.shortLabel}</span>
                </span>
                <p
                  data-testid={`dashboard-energy-${modeKey}`}
                  className="font-mono text-base sm:text-lg font-semibold tabular-nums text-[#2D312E] whitespace-nowrap"
                >
                  {formatDurationEs(mins)}
                </p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Daily Gamification Points Evolution */}
      {gamification && gamificationBreakdown ? (
        <DashboardPointsCard
          state={gamification}
          todayBreakdown={gamificationBreakdown}
          todayKey={todayKey}
        />
      ) : null}

      {/* Calm & Stress Slider Average Reading */}
      {calmSlider && calmTodaySummary ? (
        <div
          data-testid="dashboard-calm-card"
          className="rounded-2xl bg-[#FAF8F4] border border-[#EDE9DF] p-4 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xs font-semibold text-[#2D312E]">
              Lectura promedio de calma hoy
            </h2>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium whitespace-nowrap ${
                calmSlider.focusState === 'enfoque'
                  ? 'bg-[#ECF2EE] border-[#C9D9CE] text-[#2F4A39]'
                  : 'bg-[#FBEAEA] border-[#E5A3A3] text-[#7A1F1F]'
              }`}
            >
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{
                  backgroundColor:
                    calmSlider.focusState === 'enfoque' ? '#5EA372' : '#D14B4B',
                }}
                aria-hidden="true"
              />
              <span>{CALM_FOCUS_LABELS[calmSlider.focusState]}</span>
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div
                data-testid="dashboard-calm-average"
                className="rounded-xl bg-white border border-[#EDE9DF] px-3.5 py-2 flex items-baseline gap-1"
              >
                <span className="font-mono text-2xl font-semibold tabular-nums text-[#2D312E]">
                  {calmTodaySummary.averageScore !== null
                    ? calmTodaySummary.averageScore.toFixed(1)
                    : '—'}
                </span>
                <span className="font-mono text-xs text-[#656C67]">/ 5</span>
              </div>

              <div className="space-y-0.5 min-w-0">
                {calmTodaySummary.averageLevel ? (
                  <p className="inline-flex items-center gap-1.5 text-sm font-medium text-[#2D312E]">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: calmTodaySummary.averageLevel.color }}
                      aria-hidden="true"
                    />
                    <span>{calmTodaySummary.averageLevel.label}</span>
                  </p>
                ) : (
                  <p className="text-xs font-medium text-[#656C67]">
                    Aún sin lecturas guardadas hoy
                  </p>
                )}
                <p className="text-[11px] text-[#656C67]">
                  {calmTodaySummary.count > 0
                    ? `${calmTodaySummary.count} ${
                        calmTodaySummary.count === 1 ? 'registro' : 'registros'
                      } hoy · ${calmTodaySummary.enfoqueCount} en enfoque · ${calmTodaySummary.apagadoCount} apagado`
                    : 'Usa el botón «Guardar» en el slider de arriba para registrar cómo estás.'}
                </p>
              </div>
            </div>
          </div>

          {calmTodaySummary.entries.length > 0 ? (
            <div className="space-y-1.5 pt-1">
              <p className="text-[10.5px] font-medium text-[#656C67]">
                Lecturas guardadas hoy
              </p>
              <div className="flex flex-wrap items-end gap-2">
                {calmTodaySummary.entries.map((entry) => {
                  const lvl = calmSlider.levels[entry.value] ?? calmSlider.levels[3];
                  const barHeight = Math.round(((entry.value + 1) / 5) * 34) + 10;
                  const timeLabel = new Date(entry.timestampMs).toLocaleTimeString('es-MX', {
                    hour: '2-digit',
                    minute: '2-digit',
                    hour12: false,
                  });
                  return (
                    <div
                      key={entry.id}
                      title={`${timeLabel} · ${lvl.label} (${entry.value + 1}/5) · ${CALM_FOCUS_LABELS[entry.focusState]}`}
                      className="flex flex-col items-center gap-1 min-w-[34px]"
                    >
                      <span className="text-[9.5px] font-mono tabular-nums text-[#656C67]">
                        {entry.value + 1}
                      </span>
                      <div
                        className="w-6 rounded-md border border-black/10 transition-all"
                        style={{
                          height: `${barHeight}px`,
                          backgroundColor: lvl.color,
                        }}
                        aria-hidden="true"
                      />
                      <span className="text-[9.5px] font-mono tabular-nums text-[#656C67]">
                        {timeLabel}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : null}

          {calmRecentDays.length > 1 ? (
            <div className="pt-2 border-t border-[#E7E3DA] flex flex-wrap items-center gap-1.5 text-[10.5px]">
              <span className="text-[#656C67] mr-1">Últimos días:</span>
              {calmRecentDays.map((day) => (
                <span
                  key={day.dateKey}
                  className="inline-flex items-center gap-1 rounded-full bg-white border border-[#E2DDD2] px-2 py-0.5 font-mono tabular-nums text-[#2D312E]"
                >
                  <span
                    className="w-1.5 h-1.5 rounded-full shrink-0"
                    style={{ backgroundColor: day.averageLevel?.color ?? '#6B8E78' }}
                    aria-hidden="true"
                  />
                  <span>{day.dateKey.slice(5)}</span>
                  <span className="text-[#656C67]">
                    {day.averageScore !== null ? day.averageScore.toFixed(1) : '—'}
                  </span>
                </span>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}

      {/* Habit Establishment Interpretation */}
      <div
        data-testid="habit-diagnosis-card"
        className="rounded-2xl bg-[#FAF8F4] border border-[#EDE9DF] p-4 space-y-3.5"
      >
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="space-y-0.5 min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-xs font-semibold text-[#2D312E]">
                ¿Se están estableciendo tus hábitos?
              </h2>
              <span
                data-testid="habit-diagnosis-badge"
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium whitespace-nowrap ${statusTone(
                  establishment.overall.status
                )}`}
              >
                {establishment.overall.trend === 'up' ? (
                  <TrendingUp className="w-3 h-3 shrink-0" aria-hidden="true" />
                ) : establishment.overall.trend === 'down' ? (
                  <TrendingDown className="w-3 h-3 shrink-0" aria-hidden="true" />
                ) : null}
                <span>{establishment.overall.label}</span>
              </span>
            </div>
            <p className="text-xs text-[#656C67] leading-relaxed">
              {establishment.overall.explanation}
            </p>
          </div>
          <div className="text-right shrink-0">
            <p className="font-mono text-lg font-semibold tabular-nums text-[#2D312E] leading-tight">
              {establishment.overall.averagePct}%
            </p>
            <p className="text-[11px] text-[#757C77]">
              {establishment.overall.daysEvaluated}{' '}
              {establishment.overall.daysEvaluated === 1 ? 'día' : 'días'}
            </p>
          </div>
        </div>

        {/* Category breakdown */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div className="rounded-xl bg-white border border-[#EDE9DF] px-3 py-2.5 space-y-1">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-medium text-[#2D312E]">Fundamentales</span>
              <span className="font-mono tabular-nums text-[#466351]">
                {establishment.priority.averagePct}%
              </span>
            </div>
            <p className="text-[11px] text-[#656C67]">
              <span className="font-medium text-[#2D312E]">
                {establishment.priority.label}:
              </span>{' '}
              {establishment.priority.consistentDays}/
              {establishment.priority.daysEvaluated} días firmes
            </p>
          </div>

          <div className="rounded-xl bg-white border border-[#EDE9DF] px-3 py-2.5 space-y-1">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-medium text-[#2D312E]">Por hora</span>
              <span className="font-mono tabular-nums text-[#466351]">
                {establishment.hourly.averagePct}%
              </span>
            </div>
            <p className="text-[11px] text-[#656C67]">
              <span className="font-medium text-[#2D312E]">
                {establishment.hourly.label}:
              </span>{' '}
              {establishment.hourly.consistentDays}/
              {establishment.hourly.daysEvaluated} días firmes
            </p>
          </div>
        </div>

        {/* 14-day mini consistency bars */}
        {establishment.recentDays.length > 0 ? (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px] text-[#656C67]">
              <span>Constancia reciente (últimos {establishment.recentDays.length} días)</span>
              <span>Meta orientativa: 75%</span>
            </div>
            <div className="flex items-end gap-1.5 h-12 px-1 pt-1 rounded-xl bg-white border border-[#EDE9DF]">
              {establishment.recentDays.map((day) => {
                const heightPct = Math.max(10, day.pct);
                const barTone =
                  day.pct >= 75
                    ? 'bg-[#6B8E78]'
                    : day.pct >= 50
                      ? 'bg-[#9BB8A5]'
                      : 'bg-[#D6D0C4]';
                return (
                  <div
                    key={day.dateKey}
                    title={`${day.dateKey}${day.isToday ? ' (hoy)' : ''}: ${day.pct}%`}
                    className="flex-1 h-full flex flex-col justify-end items-center min-w-[8px]"
                  >
                    <div
                      className={`w-full max-w-[20px] rounded-t-md transition-all ${barTone} ${
                        day.isToday ? 'ring-1 ring-[#2D312E]/30' : ''
                      }`}
                      style={{ height: `${heightPct}%` }}
                    />
                  </div>
                );
              })}
            </div>
          </div>
        ) : null}

        {/* Best streak highlight */}
        {bestStreakHabit && bestStreakHabit.longestStreak > 0 ? (
          <div
            data-testid="dashboard-best-streak"
            className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#ECF2EE] border border-[#C9D9CE] px-3 py-2 text-xs"
          >
            <span className="inline-flex items-center gap-1.5 font-medium text-[#2F4A39] min-w-0">
              <Flame className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">Mejor racha: {bestStreakHabit.text}</span>
            </span>
            <span className="font-mono tabular-nums font-semibold text-[#2F4A39] whitespace-nowrap">
              {bestStreakHabit.longestStreak}{' '}
              {bestStreakHabit.longestStreak === 1 ? 'día' : 'días'}
            </span>
          </div>
        ) : null}

        {/* Per-habit toggleable breakdown */}
        <div className="pt-1 border-t border-[#EDE9DF]">
          <button
            type="button"
            onClick={() => setShowPerHabitBreakdown((prev) => !prev)}
            aria-expanded={showPerHabitBreakdown}
            className="w-full flex items-center justify-between gap-2 text-xs font-medium text-[#466351] hover:text-[#2D312E] py-1 cursor-pointer"
          >
            <span>Ver diagnóstico y rachas por hábito</span>
            {showPerHabitBreakdown ? (
              <ChevronUp className="w-4 h-4 shrink-0" aria-hidden="true" />
            ) : (
              <ChevronDown className="w-4 h-4 shrink-0" aria-hidden="true" />
            )}
          </button>

          {showPerHabitBreakdown ? (
            <div className="mt-2 space-y-2">
              {!hasIndividualHistory ? (
                <p className="text-[11px] text-[#656C67]">
                  A partir del próximo cierre de día se guardará cada hábito individual para medir sus rachas y decirte uno por uno si ya se está estableciendo.
                </p>
              ) : null}
              <ul className="divide-y divide-[#F2EEE5] rounded-xl bg-white border border-[#EDE9DF] px-3">
                {[...individualPriority, ...individualHourly].map((item) => (
                  <li
                    key={item.id}
                    className="py-2 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 text-xs"
                  >
                    <span className="text-[#2D312E] leading-snug min-w-0 flex-1">
                      {item.text}
                    </span>
                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      <span
                        title={`Racha actual: ${item.currentStreak} días · Mejor racha: ${item.longestStreak} días`}
                        className="inline-flex items-center gap-1 rounded-full bg-[#FAF8F4] border border-[#EDE9DF] px-2 py-0.5 font-mono tabular-nums text-[10px] text-[#5F6962] whitespace-nowrap"
                      >
                        <Flame className="w-2.5 h-2.5 text-[#6B8E78]" aria-hidden="true" />
                        <span>
                          {item.currentStreak}d · Mejor {item.longestStreak}d
                        </span>
                      </span>
                      <span className="font-mono tabular-nums text-[11px] text-[#757C77]">
                        {item.doneDays}/{item.trackedDays}
                      </span>
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-medium whitespace-nowrap ${statusTone(
                          item.status
                        )}`}
                      >
                        {item.statusLabel}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      </div>

      {/* Yearly Monthly & Weekly Goals */}
      <div className="space-y-4 pt-1 border-t border-[#F0ECE3]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex items-center gap-1 p-1 rounded-full bg-[#ECE8DF] border border-[#E2DDD2]">
            <button
              type="button"
              onClick={() => setGoalsView('monthly')}
              aria-pressed={goalsView === 'monthly'}
              className={`min-h-[34px] rounded-full px-3.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                goalsView === 'monthly'
                  ? 'bg-white text-[#2D312E] shadow-xs'
                  : 'text-[#656C67] hover:text-[#2D312E]'
              }`}
            >
              Mensuales ({goalStats.monthlyDone}/{goalStats.monthlyFilled})
            </button>
            <button
              type="button"
              onClick={() => setGoalsView('weekly')}
              aria-pressed={goalsView === 'weekly'}
              className={`min-h-[34px] rounded-full px-3.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                goalsView === 'weekly'
                  ? 'bg-white text-[#2D312E] shadow-xs'
                  : 'text-[#656C67] hover:text-[#2D312E]'
              }`}
            >
              Semanales ({goalStats.weeklyDone}/{goalStats.weeklyFilled})
            </button>
          </div>

          <div className="inline-flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSelectedYear((y) => y - 1)}
              aria-label="Año anterior"
              className="min-h-[34px] min-w-[34px] inline-flex items-center justify-center rounded-full border border-[#E2DDD2] bg-[#FAF8F4] hover:bg-[#EFECE4] text-[#2D312E] cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="font-mono text-sm font-semibold tabular-nums text-[#2D312E] px-2">
              {selectedYear}
            </span>
            <button
              type="button"
              onClick={() => setSelectedYear((y) => y + 1)}
              aria-label="Año siguiente"
              className="min-h-[34px] min-w-[34px] inline-flex items-center justify-center rounded-full border border-[#E2DDD2] bg-[#FAF8F4] hover:bg-[#EFECE4] text-[#2D312E] cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {goalsView === 'monthly' ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {MONTH_NAMES_ES.map((monthName, idx) => {
              const monthNum = idx + 1;
              const entry = monthlyMap[String(monthNum)] ?? { text: '', done: false };
              const hasText = entry.text.trim().length > 0;
              const isCurrent = selectedYear === currentYear && monthNum === currentMonth;

              return (
                <div
                  key={monthName}
                  className={`flex items-center gap-2 rounded-2xl border px-3 py-2 transition-colors ${
                    isCurrent
                      ? 'bg-[#ECF2EE] border-[#C9D9CE]'
                      : 'bg-[#FAF8F4] border-[#EDE9DF]'
                  }`}
                >
                  <button
                    type="button"
                    disabled={!hasText}
                    onClick={() =>
                      onUpdateMonthlyGoal(selectedYear, monthNum, {
                        done: !entry.done,
                      })
                    }
                    aria-pressed={entry.done}
                    aria-label={`Completar objetivo de ${monthName}`}
                    className={`min-h-[30px] min-w-[30px] flex items-center justify-center rounded-full shrink-0 ${
                      hasText ? 'cursor-pointer' : 'cursor-default opacity-45'
                    }`}
                  >
                    <span
                      className={`w-4 h-4 rounded-full border flex items-center justify-center ${
                        entry.done && hasText
                          ? 'bg-[#6B8E78] border-[#6B8E78] text-white'
                          : 'border-[#CFCAC0] bg-white'
                      }`}
                    >
                      {entry.done && hasText ? (
                        <Check className="w-2.5 h-2.5" strokeWidth={2.75} />
                      ) : null}
                    </span>
                  </button>
                  <div className="flex-1 min-w-0">
                    <label
                      htmlFor={`monthly-goal-${selectedYear}-${monthNum}`}
                      className="block text-[10px] font-medium text-[#587864]"
                    >
                      {monthName}
                    </label>
                    <input
                      id={`monthly-goal-${selectedYear}-${monthNum}`}
                      type="text"
                      value={entry.text}
                      onChange={(e) =>
                        onUpdateMonthlyGoal(selectedYear, monthNum, {
                          text: e.target.value,
                        })
                      }
                      placeholder="Objetivo del mes..."
                      className={`w-full bg-transparent text-xs placeholder:text-[#ACA79D] focus:outline-none ${
                        entry.done && hasText
                          ? 'line-through text-[#8A8F8B]'
                          : 'text-[#2D312E]'
                      }`}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Trimestre">
              {([1, 2, 3, 4] as const).map((q) => {
                const start = (q - 1) * 13 + 1;
                const end = Math.min(52, start + 12);
                const active = selectedQuarter === q;
                return (
                  <button
                    key={q}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setSelectedQuarter(q)}
                    className={`min-h-[32px] rounded-full border px-3 text-[11px] font-medium cursor-pointer transition-colors ${
                      active
                        ? 'bg-[#ECF2EE] border-[#6B8E78] text-[#2D312E]'
                        : 'bg-[#FAF8F4] border-[#E2DDD2] text-[#656C67] hover:text-[#2D312E]'
                    }`}
                  >
                    T{q} (Sem {start}–{end})
                  </button>
                );
              })}
            </div>

            <div className="space-y-2 max-h-[360px] overflow-y-auto pr-1">
              {visibleWeeks.map((weekNum) => {
                const entry = weeklyMap[String(weekNum)] ?? { text: '', done: false };
                const hasText = entry.text.trim().length > 0;
                const isCurrent = selectedYear === currentYear && weekNum === currentWeek;
                const rangeLabel = getWeekDateRangeLabel(selectedYear, weekNum);

                return (
                  <div
                    key={weekNum}
                    className={`flex items-center gap-2 rounded-2xl border px-3 py-2 transition-colors ${
                      isCurrent
                        ? 'bg-[#ECF2EE] border-[#C9D9CE]'
                        : 'bg-[#FAF8F4] border-[#EDE9DF]'
                    }`}
                  >
                    <button
                      type="button"
                      disabled={!hasText}
                      onClick={() =>
                        onUpdateWeeklyGoal(selectedYear, weekNum, {
                          done: !entry.done,
                        })
                      }
                      aria-pressed={entry.done}
                      aria-label={`Completar objetivo de semana ${weekNum}`}
                      className={`min-h-[30px] min-w-[30px] flex items-center justify-center rounded-full shrink-0 ${
                        hasText ? 'cursor-pointer' : 'cursor-default opacity-45'
                      }`}
                    >
                      <span
                        className={`w-4 h-4 rounded-full border flex items-center justify-center ${
                          entry.done && hasText
                            ? 'bg-[#6B8E78] border-[#6B8E78] text-white'
                            : 'border-[#CFCAC0] bg-white'
                        }`}
                      >
                        {entry.done && hasText ? (
                          <Check className="w-2.5 h-2.5" strokeWidth={2.75} />
                        ) : null}
                      </span>
                    </button>
                    <span className="font-mono tabular-nums text-[11px] font-medium text-[#587864] w-[52px] shrink-0">
                      Sem {weekNum}
                    </span>
                    <span className="hidden sm:inline text-[11px] text-[#757C77] w-[108px] shrink-0 whitespace-nowrap">
                      {rangeLabel}
                    </span>
                    <input
                      type="text"
                      value={entry.text}
                      onChange={(e) =>
                        onUpdateWeeklyGoal(selectedYear, weekNum, {
                          text: e.target.value,
                        })
                      }
                      placeholder={`Objetivo semana ${weekNum}...`}
                      className={`flex-1 min-w-0 bg-transparent text-xs sm:text-[13px] placeholder:text-[#ACA79D] focus:outline-none py-0.5 ${
                        entry.done && hasText
                          ? 'line-through text-[#8A8F8B]'
                          : 'text-[#2D312E]'
                      }`}
                    />
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Recent Daily History */}
      {metrics.dailyHistory.length > 0 ? (
        <div className="space-y-2.5 pt-2 border-t border-[#F0ECE3]">
          <h2 className="text-xs font-semibold text-[#2D312E]">
            Historial reciente
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="text-[11px] text-[#656C67] border-b border-[#EDE9DF]">
                  <th className="py-2 pr-3 font-medium">Fecha</th>
                  <th className="py-2 pr-3 font-medium">Clave</th>
                  <th className="py-2 pr-3 font-medium">Hora</th>
                  <th className="py-2 pr-3 font-medium">Pom.</th>
                  <th className="py-2 font-medium">Resp.</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F2EEE5]">
                {metrics.dailyHistory.slice(0, 7).map((row) => (
                  <tr key={row.dateKey} className="text-[#2D312E]">
                    <td className="py-2 pr-3 font-mono tabular-nums whitespace-nowrap">
                      {row.dateKey}
                    </td>
                    <td className="py-2 pr-3 font-mono tabular-nums">
                      {row.priorityDone}/{row.priorityTotal}
                    </td>
                    <td className="py-2 pr-3 font-mono tabular-nums">
                      {row.hourlyDone}/{row.hourlyTotal}
                    </td>
                    <td className="py-2 pr-3 font-mono tabular-nums">
                      {row.pomodoros}
                    </td>
                    <td className="py-2 font-mono tabular-nums">
                      {row.breathingCycles}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}

      {/* Per-Habit Visual Charts */}
      <div
        data-testid="dashboard-habit-charts"
        className="space-y-3.5 pt-3 border-t border-[#F0ECE3]"
      >
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
          <div className="space-y-0.5">
            <h2 className="text-xs font-semibold text-[#2D312E]">
              Gráficas por hábito
            </h2>
            <p className="text-[11px] text-[#656C67]">
              Cada barra representa un día: verde salvia = completado, arena = día sin marcar, suave = aún sin registro.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div
              role="group"
              aria-label="Rango de días"
              className="inline-flex items-center gap-0.5 p-0.5 rounded-full bg-[#ECE8DF] border border-[#E2DDD2]"
            >
              {([7, 14, 30] as const).map((days) => (
                <button
                  key={days}
                  type="button"
                  data-testid={`habit-chart-range-${days}`}
                  aria-pressed={chartRange === days}
                  onClick={() => setChartRange(days)}
                  className={`min-h-[28px] rounded-full px-2.5 text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    chartRange === days
                      ? 'bg-white text-[#2D312E] shadow-xs'
                      : 'text-[#656C67] hover:text-[#2D312E]'
                  }`}
                >
                  {days}d
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filtrar hábitos por grupo">
          {(
            [
              { id: 'all', label: 'Todos' },
              { id: 'priority', label: 'Fundamentales' },
              { id: 'hourly', label: 'Por hora' },
              ...(habitColumns ? [{ id: 'columns', label: 'Columnas' }] : []),
            ] as Array<{ id: ChartGroupFilter; label: string }>
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              aria-pressed={chartFilter === tab.id}
              onClick={() => setChartFilter(tab.id)}
              className={`min-h-[28px] rounded-full border px-2.5 text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                chartFilter === tab.id
                  ? 'bg-[#ECF2EE] border-[#6B8E78] text-[#2F4A39]'
                  : 'bg-[#FAF8F4] border-[#E2DDD2] text-[#656C67] hover:text-[#2D312E]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {habitChartEntries.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {habitChartEntries.map((entry) => (
              <div
                key={`${entry.group}-${entry.id}`}
                data-habit-chart-card={entry.id}
                className="rounded-2xl bg-[#FAF8F4] border border-[#EDE9DF] p-3.5 space-y-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <span className="inline-block text-[10px] font-medium text-[#587864]">
                      {entry.groupLabel}
                    </span>
                    <p className="text-xs font-medium text-[#2D312E] leading-snug break-words">
                      {entry.text}
                    </p>
                  </div>

                  <div className="text-right shrink-0 space-y-0.5">
                    <p className="font-mono text-sm font-semibold tabular-nums text-[#2D312E] leading-none">
                      {entry.ratePct}%
                    </p>
                    <p className="font-mono text-[10px] tabular-nums text-[#757C77]">
                      {entry.doneCount}/{entry.trackedCount}
                    </p>
                  </div>
                </div>

                {/* Daily bar sparkline */}
                <div
                  className="flex items-end gap-[3px] h-10 px-1.5 py-1 rounded-xl bg-white border border-[#EDE9DF]"
                  role="img"
                  aria-label={`${entry.text}: ${entry.doneCount} de ${entry.trackedCount} días completados (${entry.ratePct}%)`}
                >
                  {entry.series.map((pt) => {
                    const barHeightClass = pt.done
                      ? 'h-full bg-[#6B8E78]'
                      : pt.tracked
                        ? 'h-[35%] bg-[#D6D0C4]'
                        : 'h-[16%] bg-[#EDE9DF]';
                    const stateText = pt.done
                      ? 'Completado'
                      : pt.tracked
                        ? 'Sin completar'
                        : 'Sin registro';
                    return (
                      <div
                        key={pt.dateKey}
                        title={`${pt.dayLabel}${pt.isToday ? ' (hoy)' : ''} · ${stateText}`}
                        className="flex-1 h-full flex items-end min-w-[2px]"
                      >
                        <span
                          className={`block w-full rounded-[3px] transition-all ${barHeightClass} ${
                            pt.isToday ? 'ring-1 ring-[#2D312E]/35' : ''
                          }`}
                        />
                      </div>
                    );
                  })}
                </div>

                <div className="flex items-center justify-between text-[10px] text-[#757C77]">
                  <span className="font-mono tabular-nums">
                    {entry.series[0]?.dayLabel}
                  </span>
                  {entry.currentStreak > 0 ? (
                    <span className="inline-flex items-center gap-1 font-medium text-[#466351]">
                      <Flame className="w-2.5 h-2.5" aria-hidden="true" />
                      <span>Racha {entry.currentStreak}d</span>
                    </span>
                  ) : (
                    <span>{entry.doneToday ? 'Hecho hoy' : 'Pendiente hoy'}</span>
                  )}
                  <span className="font-mono tabular-nums">Hoy</span>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-[#757C77] rounded-2xl bg-[#FAF8F4] border border-[#EDE9DF] px-3.5 py-3">
            Aún no hay hábitos en este grupo para graficar.
          </p>
        )}
      </div>
    </section>
  );
}
