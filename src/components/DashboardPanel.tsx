import { ChangeEvent, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  FileSpreadsheet,
  Minus,
  Plus,
  Upload,
} from 'lucide-react';
import {
  DashboardMetrics,
  MONTH_NAMES_ES,
  YearlyGoals,
  countYearlyGoalsProgress,
  getISOWeekNumber,
  getQuarterForWeek,
  getWeekDateRangeLabel,
  getWeeksInQuarter,
} from '../utils/dashboardBackup';
import { HourlyHabit, PriorityHabit } from '../utils/habitsAndExport';

interface DashboardPanelProps {
  metrics: DashboardMetrics;
  priorityHabits: PriorityHabit[];
  hourlyHabits: HourlyHabit[];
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
}

type GoalsView = 'monthly' | 'weekly';

export function DashboardPanel({
  metrics,
  priorityHabits,
  hourlyHabits,
  notesCount,
  yearlyGoals,
  onUpdateMonthlyGoal,
  onUpdateWeeklyGoal,
  onAdjustPomodoroCount,
  onAdjustBreathingCycles,
  onExportFullBackup,
  onImportFullBackup,
  onShowToast,
}: DashboardPanelProps) {
  const now = useMemo(() => new Date(), []);
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1;
  const currentWeek = getISOWeekNumber(now);

  const [selectedYear, setSelectedYear] = useState<number>(currentYear);
  const [goalsView, setGoalsView] = useState<GoalsView>('monthly');
  const [selectedQuarter, setSelectedQuarter] = useState<1 | 2 | 3 | 4>(() =>
    getQuarterForWeek(currentWeek)
  );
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
              <span className="text-[#4B514D]">Hábitos clave</span>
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
    </section>
  );
}
