import { Check, Minus, Pause, Play, Plus, RotateCcw, Volume2 } from 'lucide-react';
import { formatTime12Hour } from '../utils/anclaLogic';
import {
  HourlyHabit,
  PriorityHabit,
  clampPomodoroMinutes,
  sortHourlyHabits,
} from '../utils/habitsAndExport';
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
  objective: string;
  closingNote: string;
  selectedHabitRef: string;
  priorityHabits: PriorityHabit[];
  hourlyHabits: HourlyHabit[];
  onChangeObjective: (value: string) => void;
  onChangeClosingNote: (value: string) => void;
  onChangeSelectedHabitRef: (ref: string) => void;
  onToggleSelectedHabit: () => void;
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
  objective,
  closingNote,
  selectedHabitRef,
  priorityHabits,
  hourlyHabits,
  onChangeObjective,
  onChangeClosingNote,
  onChangeSelectedHabitRef,
  onToggleSelectedHabit,
  onChangeDurationMinutes,
  onToggleRun,
  onReset,
}: PomodoroCardProps) {
  const sortedHourly = sortHourlyHabits(hourlyHabits);

  let selectedHabit: { text: string; done: boolean } | null = null;
  if (selectedHabitRef.startsWith('priority:')) {
    const id = selectedHabitRef.slice('priority:'.length);
    const match = priorityHabits.find((h) => h.id === id);
    if (match) selectedHabit = { text: match.text, done: match.done };
  } else if (selectedHabitRef.startsWith('hourly:')) {
    const id = selectedHabitRef.slice('hourly:'.length);
    const match = sortedHourly.find((h) => h.id === id);
    if (match) selectedHabit = { text: match.text, done: match.done };
  }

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

      {/* Block objective & linked habit selector */}
      <div className="text-left space-y-3 rounded-2xl bg-[#FAF8F4] border border-[#EDE9DF] p-4">
        <div>
          <label
            htmlFor="pomodoro-objective-input"
            className="block text-[11px] font-medium text-[#587864] mb-1"
          >
            Objetivo de este bloque
          </label>
          <input
            id="pomodoro-objective-input"
            type="text"
            value={objective}
            onChange={(e) => onChangeObjective(e.target.value)}
            placeholder="¿Qué quieres terminar o avanzar en este Pomodoro?"
            className="w-full min-h-[42px] rounded-xl border border-[#E2DDD2] bg-white px-3.5 py-2 text-sm text-[#2D312E] placeholder:text-[#A39E93] focus:border-[#6B8E78] focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="pomodoro-habit-select"
            className="block text-[11px] font-medium text-[#656C67] mb-1"
          >
            Hábito vinculado (opcional)
          </label>
          <div className="flex items-center gap-2">
            <select
              id="pomodoro-habit-select"
              value={selectedHabit ? selectedHabitRef : ''}
              onChange={(e) => onChangeSelectedHabitRef(e.target.value)}
              className="flex-1 min-w-0 min-h-[42px] rounded-xl border border-[#E2DDD2] bg-white px-3 py-2 text-xs sm:text-sm text-[#2D312E] focus:border-[#6B8E78] focus:outline-none cursor-pointer"
            >
              <option value="">Ningún hábito seleccionado</option>
              {priorityHabits.length > 0 ? (
                <optgroup label="Hábitos fundamentales">
                  {priorityHabits.map((h) => (
                    <option key={h.id} value={`priority:${h.id}`}>
                      {h.done ? '✓ ' : ''}
                      {h.text}
                    </option>
                  ))}
                </optgroup>
              ) : null}
              {sortedHourly.length > 0 ? (
                <optgroup label="Hábitos por hora">
                  {sortedHourly.map((h) => (
                    <option key={h.id} value={`hourly:${h.id}`}>
                      {h.done ? '✓ ' : ''}
                      {formatTime12Hour(h.timeHHMM)} · {h.text}
                    </option>
                  ))}
                </optgroup>
              ) : null}
            </select>

            {selectedHabit ? (
              <button
                type="button"
                onClick={onToggleSelectedHabit}
                aria-pressed={selectedHabit.done}
                aria-label={
                  selectedHabit.done
                    ? 'Marcar hábito vinculado como pendiente'
                    : 'Marcar hábito vinculado como completado'
                }
                title={selectedHabit.done ? 'Hecho' : 'Marcar como hecho'}
                className={`min-h-[42px] min-w-[42px] shrink-0 inline-flex items-center justify-center rounded-xl border transition-colors cursor-pointer ${
                  selectedHabit.done
                    ? 'bg-[#6B8E78] border-[#6B8E78] text-white'
                    : 'bg-white border-[#D6D0C4] text-[#656C67] hover:border-[#6B8E78] hover:text-[#466351]'
                }`}
              >
                <Check className="w-4 h-4" strokeWidth={2.5} aria-hidden="true" />
              </button>
            ) : null}
          </div>
        </div>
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

      {/* Closing reflection at the bottom */}
      <div className="text-left pt-2 border-t border-[#F0ECE3] space-y-1.5">
        <label
          htmlFor="pomodoro-closing-input"
          className="block text-xs font-medium text-[#2D312E]"
        >
          Cierre
        </label>
        {secondsLeft === 0 ? (
          <p className="text-[11px] text-[#466351]">
            Bloque terminado. Anota tu cierre con calma.
          </p>
        ) : null}
        <textarea
          id="pomodoro-closing-input"
          rows={2}
          value={closingNote}
          onChange={(e) => onChangeClosingNote(e.target.value)}
          placeholder="¿Qué lograste en este bloque o cuál es el siguiente paso?"
          className="w-full rounded-2xl border border-[#E5E1D8] bg-[#FAF8F4] px-3.5 py-2.5 text-sm text-[#2D312E] placeholder:text-[#A39E93] focus:border-[#6B8E78] focus:outline-none resize-y leading-relaxed"
        />
      </div>
    </section>
  );
}
