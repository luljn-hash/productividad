import { Minus, Pause, Play, Plus, RotateCcw, Volume2 } from 'lucide-react';
import { clampPomodoroMinutes } from '../utils/habitsAndExport';
import { CircularCountdown } from './CircularCountdown';

const POMODORO_PRESETS = [15, 25, 45] as const;

interface PomodoroCardProps {
  durationMinutes: number;
  secondsLeft: number;
  totalSeconds: number;
  isRunning: boolean;
  ttsEnabled: boolean;
  halfwayMessage: string;
  endMessage: string;
  onChangeDurationMinutes: (minutes: number) => void;
  onToggleRun: () => void;
  onReset: () => void;
}

export function PomodoroCard({
  durationMinutes,
  secondsLeft,
  totalSeconds,
  isRunning,
  ttsEnabled,
  halfwayMessage,
  endMessage,
  onChangeDurationMinutes,
  onToggleRun,
  onReset,
}: PomodoroCardProps) {
  return (
    <section
      aria-label="Temporizador Pomodoro ajustable"
      className="bg-white rounded-3xl border border-[#E7E3DA] p-6 sm:p-8 shadow-[0_4px_24px_rgba(45,49,46,0.04)] animate-gentle-in space-y-6 text-center"
    >
      <div className="space-y-2">
        <p className="text-xs font-medium text-[#6B8E78] tracking-wide">
          Bloque de enfoque
        </p>
        <h1
          className="font-display text-2xl sm:text-[28px] font-medium text-[#2D312E] text-balance"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          Pomodoro ajustable
        </h1>
        <p className="text-sm text-[#656C67]">
          Un solo bloque a la vez. Tus mensajes de voz te acompañan a la mitad y al cierre.
        </p>
      </div>

      {/* Presets & custom stepper */}
      <div className="flex flex-col items-center gap-3">
        <div
          className="inline-flex items-center gap-2"
          role="group"
          aria-label="Duraciones rápidas del Pomodoro"
        >
          {POMODORO_PRESETS.map((preset) => {
            const active = durationMinutes === preset;
            return (
              <button
                key={preset}
                type="button"
                onClick={() => onChangeDurationMinutes(preset)}
                aria-pressed={active}
                className={`min-h-[42px] rounded-full border px-4 py-1.5 text-xs sm:text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-[#ECF2EE] border-[#6B8E78] text-[#2D312E]'
                    : 'bg-[#FAF8F4] border-[#E5E1D8] text-[#656C67] hover:border-[#C5C0B6]'
                }`}
              >
                {preset} min
              </button>
            );
          })}
        </div>

        <div className="inline-flex items-center gap-2">
          <button
            type="button"
            onClick={() => onChangeDurationMinutes(clampPomodoroMinutes(durationMinutes - 5))}
            aria-label="Restar 5 minutos al Pomodoro"
            className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-full border border-[#E5E1D8] bg-[#FAF8F4] hover:bg-[#F2EFE7] text-[#2D312E] cursor-pointer"
          >
            <Minus className="w-4 h-4" />
          </button>

          <label htmlFor="pomodoro-minutes-input" className="sr-only">
            Minutos del Pomodoro
          </label>
          <div className="inline-flex items-center gap-1.5 rounded-full border border-[#E5E1D8] bg-[#FAF8F4] px-3.5 py-1.5">
            <input
              id="pomodoro-minutes-input"
              type="number"
              min={1}
              max={120}
              value={durationMinutes}
              onChange={(e) => {
                const parsed = Number(e.target.value);
                if (Number.isFinite(parsed) && parsed > 0) {
                  onChangeDurationMinutes(clampPomodoroMinutes(parsed));
                }
              }}
              className="w-12 bg-transparent text-center font-mono text-sm font-medium tabular-nums text-[#2D312E] focus:outline-none"
            />
            <span className="text-xs text-[#656C67]">min</span>
          </div>

          <button
            type="button"
            onClick={() => onChangeDurationMinutes(clampPomodoroMinutes(durationMinutes + 5))}
            aria-label="Sumar 5 minutos al Pomodoro"
            className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-full border border-[#E5E1D8] bg-[#FAF8F4] hover:bg-[#F2EFE7] text-[#2D312E] cursor-pointer"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>
      </div>

      <CircularCountdown
        secondsLeft={secondsLeft}
        totalSeconds={totalSeconds}
        isRunning={isRunning}
        label="Enfoque sereno"
      />

      {/* Primary controls */}
      <div className="flex items-center justify-center gap-3 pt-1">
        <button
          type="button"
          onClick={onToggleRun}
          className="min-h-[50px] flex-1 max-w-[200px] inline-flex items-center justify-center gap-2 rounded-full bg-[#6B8E78] hover:bg-[#587864] text-white font-medium text-sm px-6 py-3 transition-colors cursor-pointer whitespace-nowrap"
        >
          {isRunning ? (
            <>
              <Pause className="w-4 h-4" aria-hidden="true" />
              <span>Pausar Pomodoro</span>
            </>
          ) : (
            <>
              <Play className="w-4 h-4" aria-hidden="true" />
              <span>Iniciar Pomodoro</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={onReset}
          aria-label="Reiniciar Pomodoro"
          className="min-h-[50px] inline-flex items-center justify-center gap-1.5 rounded-full border border-[#E5E1D8] bg-[#FAF8F4] hover:bg-[#F2EFE7] text-[#2D312E] font-medium text-sm px-4 py-3 transition-colors cursor-pointer whitespace-nowrap"
        >
          <RotateCcw className="w-4 h-4 text-[#656C67]" aria-hidden="true" />
          <span>Reiniciar</span>
        </button>
      </div>

      {/* Subtle TTS cue preview */}
      <div className="rounded-2xl bg-[#F5F8F6] border border-[#DDE5DF] px-4 py-3 text-left text-xs text-[#466351] space-y-1">
        <div className="flex items-center gap-1.5 font-medium">
          <Volume2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>
            {ttsEnabled
              ? 'Voz TTS conectada a este Pomodoro'
              : 'Voz TTS silenciada (puedes activarla al lado)'}
          </span>
        </div>
        <p className="text-[#5F6962] truncate">
          Mitad: “{halfwayMessage.trim() || 'Sin mensaje'}”
        </p>
        <p className="text-[#5F6962] truncate">
          Final: “{endMessage.trim() || 'Sin mensaje'}”
        </p>
      </div>
    </section>
  );
}
