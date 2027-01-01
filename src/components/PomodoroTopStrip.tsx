import { Minus, Pause, Play, Plus, RotateCcw, Timer } from 'lucide-react';
import { formatTimeMMSS } from '../utils/anclaLogic';

interface PomodoroTopStripProps {
  durationMinutes: number;
  secondsLeft: number;
  totalSeconds: number;
  isRunning: boolean;
  objective: string;
  isPomodoroTabActive: boolean;
  compact?: boolean;
  onToggleRun: () => void;
  onReset: () => void;
  onChangeDurationMinutes: (minutes: number) => void;
  onOpenPomodoroTab: () => void;
}

export function PomodoroTopStrip({
  durationMinutes,
  secondsLeft,
  totalSeconds,
  isRunning,
  objective,
  isPomodoroTabActive,
  compact = false,
  onToggleRun,
  onReset,
  onChangeDurationMinutes,
  onOpenPomodoroTab,
}: PomodoroTopStripProps) {
  const safeTotal = Math.max(1, totalSeconds);
  const progressPct = Math.min(
    100,
    Math.max(0, ((safeTotal - secondsLeft) / safeTotal) * 100)
  );
  const displayObjective = objective.trim();

  return (
    <section
      data-testid="pomodoro-top-strip"
      aria-label="Temporizador Pomodoro rápido"
      className={
        compact
          ? 'rounded-2xl bg-white/95 backdrop-blur-xl border border-[#E5E1D8] px-3 py-1.5 sm:px-4 sm:py-1.5 shadow-[0_6px_18px_rgba(45,49,46,0.06)]'
          : 'mb-3.5 rounded-3xl bg-white border border-[#E7E3DA] px-4 py-2.5 sm:px-5 shadow-[0_2px_14px_rgba(45,49,46,0.03)]'
      }
    >
      <div className="flex flex-nowrap items-center justify-between gap-2 sm:gap-3 min-w-0">
        {/* Timer & quick duration adjusters */}
        <div className="flex items-center gap-2 sm:gap-2.5 min-w-0 flex-1">
          <span
            className={`${
              compact ? 'w-7 h-7' : 'w-8 h-8'
            } rounded-full flex items-center justify-center shrink-0 transition-colors ${
              isRunning
                ? 'bg-[#6B8E78] text-white'
                : 'bg-[#ECF2EE] text-[#466351]'
            }`}
            aria-hidden="true"
          >
            <Timer className={compact ? 'w-3.5 h-3.5' : 'w-4 h-4'} />
          </span>

          <div className="flex items-baseline gap-1.5 sm:gap-2 shrink-0">
            <span
              data-testid="pomodoro-strip-time"
              className={`font-mono font-semibold tabular-nums text-[#2D312E] leading-none ${
                compact ? 'text-[15px] sm:text-base' : 'text-lg sm:text-xl'
              }`}
            >
              {formatTimeMMSS(secondsLeft)}
            </span>
            <span className="hidden sm:inline text-[11px] font-medium text-[#6B8E78] whitespace-nowrap">
              {isRunning ? 'En curso' : `${durationMinutes} min`}
            </span>
          </div>

          <div className="hidden md:flex flex-col flex-1 min-w-[120px] max-w-[340px] gap-1 pl-1">
            <button
              type="button"
              onClick={onOpenPomodoroTab}
              title={displayObjective || 'Abrir pestaña de Pomodoro'}
              className="text-left text-xs text-[#4B514D] hover:text-[#2D312E] truncate cursor-pointer leading-tight"
            >
              {displayObjective || 'Pomodoro listo · elige tu enfoque'}
            </button>
            <div className="h-1 rounded-full bg-[#ECE8DF] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#6B8E78] transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>

          {compact ? (
            <button
              type="button"
              onClick={onOpenPomodoroTab}
              title={displayObjective || 'Abrir pestaña de Pomodoro'}
              className="md:hidden text-left text-[11px] text-[#4B514D] hover:text-[#2D312E] truncate min-w-0 flex-1 cursor-pointer"
            >
              {displayObjective || `${durationMinutes}m`}
            </button>
          ) : null}
        </div>

        {/* Controls */}
        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          {!isRunning ? (
            <div
              className={`${
                compact ? 'hidden sm:inline-flex' : 'inline-flex'
              } items-center rounded-full border border-[#E5E1D8] bg-[#FAF8F4] px-0.5 py-0.5`}
              role="group"
              aria-label="Ajustar duración del Pomodoro"
            >
              <button
                type="button"
                disabled={durationMinutes <= 5}
                onClick={() => onChangeDurationMinutes(Math.max(5, durationMinutes - 5))}
                aria-label="Restar 5 minutos al Pomodoro"
                title="-5 min"
                className={`${
                  compact ? 'w-6 h-6' : 'w-7 h-7'
                } inline-flex items-center justify-center rounded-full text-[#4B514D] hover:bg-[#EFECE4] disabled:opacity-35 cursor-pointer`}
              >
                <Minus className="w-3 h-3" aria-hidden="true" />
              </button>
              <span className="font-mono tabular-nums text-[11px] text-[#4B514D] px-1">
                {durationMinutes}m
              </span>
              <button
                type="button"
                disabled={durationMinutes >= 120}
                onClick={() => onChangeDurationMinutes(Math.min(120, durationMinutes + 5))}
                aria-label="Sumar 5 minutos al Pomodoro"
                title="+5 min"
                className={`${
                  compact ? 'w-6 h-6' : 'w-7 h-7'
                } inline-flex items-center justify-center rounded-full text-[#4B514D] hover:bg-[#EFECE4] disabled:opacity-35 cursor-pointer`}
              >
                <Plus className="w-3 h-3" aria-hidden="true" />
              </button>
            </div>
          ) : null}

          <button
            type="button"
            data-testid="pomodoro-strip-toggle-btn"
            onClick={onToggleRun}
            aria-label={isRunning ? 'Pausar Pomodoro' : 'Iniciar Pomodoro'}
            className={`${
              compact ? 'min-h-[30px] px-2.5 sm:px-3' : 'min-h-[34px] px-3.5'
            } inline-flex items-center gap-1.5 rounded-full bg-[#6B8E78] hover:bg-[#587864] text-white text-xs font-medium transition-colors cursor-pointer whitespace-nowrap`}
          >
            {isRunning ? (
              <>
                <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Pausar</span>
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Iniciar</span>
              </>
            )}
          </button>

          <button
            type="button"
            data-testid="pomodoro-strip-reset-btn"
            onClick={onReset}
            aria-label="Reiniciar Pomodoro"
            title="Reiniciar"
            className={`${
              compact ? 'min-h-[30px] min-w-[30px]' : 'min-h-[34px] min-w-[34px]'
            } inline-flex items-center justify-center rounded-full border border-[#E5E1D8] bg-[#FAF8F4] hover:bg-[#EFECE4] text-[#4B514D] transition-colors cursor-pointer`}
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          </button>

          {!isPomodoroTabActive ? (
            <button
              type="button"
              data-testid="pomodoro-strip-open-btn"
              onClick={onOpenPomodoroTab}
              className={`hidden sm:inline-flex ${
                compact ? 'min-h-[30px] px-2.5' : 'min-h-[34px] px-3'
              } items-center rounded-full border border-[#E5E1D8] bg-white hover:bg-[#FAF8F4] text-xs font-medium text-[#466351] transition-colors cursor-pointer whitespace-nowrap`}
            >
              Abrir
            </button>
          ) : null}
        </div>
      </div>

      {/* Slim progress track on narrow mobile screens */}
      <div className={`md:hidden ${compact ? 'mt-1' : 'mt-2'} h-1 rounded-full bg-[#ECE8DF] overflow-hidden`}>
        <div
          className="h-full rounded-full bg-[#6B8E78] transition-all duration-300"
          style={{ width: `${progressPct}%` }}
        />
      </div>
    </section>
  );
}
