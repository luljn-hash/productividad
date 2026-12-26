import { useMemo, useState } from 'react';
import { Flame, Trophy } from 'lucide-react';
import {
  GamificationBreakdown,
  GamificationState,
  buildGamificationHistorySeries,
  formatSignedPoints,
} from '../utils/gamification';

interface DashboardPointsCardProps {
  state: GamificationState;
  todayBreakdown: GamificationBreakdown;
  todayKey: string;
}

type RangeDays = 7 | 14 | 30;

export function DashboardPointsCard({
  state,
  todayBreakdown,
  todayKey,
}: DashboardPointsCardProps) {
  const [range, setRange] = useState<RangeDays>(14);

  const series = useMemo(
    () => buildGamificationHistorySeries(state, todayKey, todayBreakdown.total, range),
    [state, todayKey, todayBreakdown.total, range]
  );

  const hasNegatives = series.points.some((pt) => pt.score !== null && pt.score < 0);
  const posScale = series.maxAbsValue;
  const negScale = hasNegatives ? Math.max(1, ...series.points.map((p) => (p.score !== null && p.score < 0 ? Math.abs(p.score) : 0))) : 0;
  const goalPctOfPos = Math.min(96, Math.max(12, (state.dailyGoal / posScale) * 100));

  return (
    <section
      aria-label="Evolución de puntos diarios"
      data-testid="dashboard-points-card"
      className="rounded-2xl border border-[#E7E3DA] bg-white p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="flex items-center gap-1.5 text-sm font-semibold text-[#2D312E]">
              <Trophy className="h-4 w-4 text-[#6B8E78]" aria-hidden="true" />
              Evolución de puntos diarios
            </h3>
            {series.goalStreak > 0 && (
              <span className="inline-flex items-center gap-1 rounded-md bg-[#E4F4E7] px-1.5 py-0.5 text-[11px] font-medium text-[#224A2E]">
                <Flame className="h-3 w-3" aria-hidden="true" />
                Racha {series.goalStreak}d
              </span>
            )}
          </div>
          <p className="mt-0.5 text-xs text-[#656C67]">
            Hoy{' '}
            <span className="font-mono font-medium tabular-nums text-[#2D312E]">
              {todayBreakdown.total} / {state.dailyGoal} pts
            </span>{' '}
            · {todayBreakdown.hoursCheckedCount} hora(s) revisada(s)
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-1 rounded-lg border border-[#E7E3DA] bg-[#FAF8F4] p-0.5">
          {([7, 14, 30] as RangeDays[]).map((days) => (
            <button
              key={days}
              type="button"
              onClick={() => setRange(days)}
              className={`rounded-md px-2 py-1 text-[11px] font-medium transition-colors ${
                range === days
                  ? 'bg-[#6B8E78] text-white'
                  : 'text-[#656C67] hover:bg-[#EDE9DF] hover:text-[#2D312E]'
              }`}
            >
              {days}d
            </button>
          ))}
        </div>
      </div>

      {/* Balanced 2x2 stats grid */}
      <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1.5 rounded-xl border border-[#EDE9DF] bg-[#FAF8F4] px-3 py-2.5 text-xs">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[#656C67]">Promedio</span>
          <span className="font-mono font-semibold tabular-nums text-[#2D312E]">
            {series.averageScore !== null ? series.averageScore.toFixed(1) : '—'} pts
          </span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-[#656C67]">Meta lograda</span>
          <span className="font-mono font-semibold tabular-nums text-[#2D312E]">
            {series.goalHitCount}/{series.trackedDays || 1}
          </span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-[#656C67]">Positivos hoy</span>
          <span className="font-mono font-semibold tabular-nums text-[#2F4A39]">
            {formatSignedPoints(todayBreakdown.positiveTotal)}
          </span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-[#656C67]">Negativos hoy</span>
          <span className="font-mono font-semibold tabular-nums text-[#9B2C2C]">
            {todayBreakdown.negativeTotal === 0
              ? '0'
              : formatSignedPoints(todayBreakdown.negativeTotal)}
          </span>
        </div>
      </div>

      {/* Diverging bar chart */}
      <div className="mt-4">
        <div className="relative flex h-28 items-end gap-1 sm:gap-1.5">
          {/* Dashed goal line */}
          <div
            className="pointer-events-none absolute inset-x-0 border-t border-dashed border-[#6B8E78]/60"
            style={{ bottom: `${goalPctOfPos}%` }}
            aria-hidden="true"
          >
            <span className="absolute -top-4 right-0 bg-white px-1 font-mono text-[10px] tabular-nums text-[#656C67]">
              Meta {state.dailyGoal}
            </span>
          </div>

          {series.points.map((pt) => {
            const val = pt.score;
            const posHeightPct =
              val !== null && val > 0
                ? Math.max(6, Math.min(100, (val / posScale) * 100))
                : 0;
            return (
              <div
                key={pt.dateKey}
                className="group relative flex h-full min-w-0 flex-1 flex-col items-center justify-end"
                title={
                  val === null
                    ? `${pt.label}: sin registro`
                    : `${pt.label}: ${val} / ${pt.goal} pts`
                }
              >
                {val === null ? (
                  <span className="mb-0.5 h-0.5 w-full rounded bg-[#E2DDD2]" />
                ) : val > 0 ? (
                  <div
                    className={`w-full rounded-t-md transition-all duration-300 ${
                      pt.hitGoal
                        ? 'bg-[#4E8C5E]'
                        : pt.isToday
                          ? 'bg-[#6B8E78]'
                          : 'bg-[#8FAE9B]'
                    }`}
                    style={{ height: `${posHeightPct}%` }}
                  />
                ) : (
                  <span className="mb-0.5 h-0.5 w-full rounded bg-[#CBD2CC]" />
                )}
              </div>
            );
          })}
        </div>

        {/* 0 baseline */}
        <div className="h-px w-full bg-[#D9D4C8]" />

        {/* Negative bars below zero line */}
        {hasNegatives && (
          <div className="flex h-16 items-start gap-1 sm:gap-1.5">
            {series.points.map((pt) => {
              const val = pt.score;
              const negHeightPct =
                val !== null && val < 0
                  ? Math.max(12, Math.min(100, (Math.abs(val) / negScale) * 100))
                  : 0;
              return (
                <div
                  key={`${pt.dateKey}-neg`}
                  className="flex h-full min-w-0 flex-1 flex-col items-center justify-start"
                  title={
                    val !== null && val < 0 ? `${pt.label}: ${val} pts` : undefined
                  }
                >
                  {val !== null && val < 0 && (
                    <div
                      className="w-full rounded-b-md bg-[#D14B4B] transition-all duration-300"
                      style={{ height: `${negHeightPct}%` }}
                    />
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Date labels (sparse on 14d/30d to prevent crowding) */}
        <div className="mt-1.5 flex items-center gap-1 sm:gap-1.5">
          {series.points.map((pt, idx) => {
            const showLabel =
              range === 7 ||
              (range === 14 && (idx === 0 || idx === 4 || idx === 8 || idx === series.points.length - 1)) ||
              (range === 30 && (idx === 0 || idx === 9 || idx === 19 || idx === series.points.length - 1));
            return (
              <span
                key={`${pt.dateKey}-lbl`}
                className={`min-w-0 flex-1 overflow-visible whitespace-nowrap text-center font-mono text-[9.5px] tabular-nums ${
                  pt.isToday ? 'font-semibold text-[#2D312E]' : 'text-[#656C67]'
                }`}
              >
                {showLabel ? pt.label : ''}
              </span>
            );
          })}
        </div>
      </div>
    </section>
  );
}
