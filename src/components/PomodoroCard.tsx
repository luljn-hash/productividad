import { useEffect, useState } from 'react';
import {
  ArrowRight,
  CalendarClock,
  Check,
  Feather,
  Footprints,
  Minus,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Timer,
  Volume2,
} from 'lucide-react';
import { formatTime12Hour } from '../utils/anclaLogic';
import { ActivePlannerBlock, PLANNER_MODE_META } from '../utils/dayPlanner';
import {
  HourlyHabit,
  PriorityHabit,
  clampPomodoroMinutes,
  sortHourlyHabits,
} from '../utils/habitsAndExport';
import { CircularCountdown } from './CircularCountdown';

const POMODORO_PRESETS = [15, 25, 45] as const;

export type PomodoroSessionKind = 'focus' | 'walk' | 'facil';

export interface PomodoroClosingChecklist {
  todoEnOrden: boolean;
  minihabito: boolean;
  silencio: boolean;
  siguienteAccion: boolean;
  saltar: boolean;
}

const CLOSING_CHECKLIST_ITEMS: {
  key: keyof PomodoroClosingChecklist;
  label: string;
}[] = [
  { key: 'todoEnOrden', label: 'Todo en orden' },
  { key: 'minihabito', label: 'Minihábito' },
  { key: 'silencio', label: 'Un minuto de silencio' },
  { key: 'siguienteAccion', label: 'Preparar siguiente acción sostenible' },
  { key: 'saltar', label: 'Saltar' },
];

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
  closingChecklist: PomodoroClosingChecklist;
  showCheckIn: boolean;
  sessionKind: PomodoroSessionKind;
  selectedHabitRef: string;
  priorityHabits: PriorityHabit[];
  hourlyHabits: HourlyHabit[];
  activeBlock?: ActivePlannerBlock | null;
  onUseActiveBlock?: () => void;
  onChangeObjective: (value: string) => void;
  onChangeClosingNote: (value: string) => void;
  onToggleClosingCheck: (key: keyof PomodoroClosingChecklist) => void;
  onResetClosingChecklist: () => void;
  onOpenCheckIn: () => void;
  onCheckInWalk: () => void;
  onCheckInEasy: () => void;
  onCheckInReorganize: () => void;
  onCheckInContinue: () => void;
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
  closingChecklist,
  showCheckIn,
  sessionKind,
  selectedHabitRef,
  priorityHabits,
  hourlyHabits,
  activeBlock,
  onUseActiveBlock,
  onChangeObjective,
  onChangeClosingNote,
  onToggleClosingCheck,
  onResetClosingChecklist,
  onOpenCheckIn,
  onCheckInWalk,
  onCheckInEasy,
  onCheckInReorganize,
  onCheckInContinue,
  onChangeSelectedHabitRef,
  onToggleSelectedHabit,
  onChangeDurationMinutes,
  onToggleRun,
  onReset,
}: PomodoroCardProps) {
  const [silenceSeconds, setSilenceSeconds] = useState(60);
  const [silenceRunning, setSilenceRunning] = useState(false);

  useEffect(() => {
    if (!silenceRunning) return;
    const id = window.setInterval(() => {
      setSilenceSeconds((prev) => {
        if (prev <= 1) {
          setSilenceRunning(false);
          if (!closingChecklist.silencio) {
            onToggleClosingCheck('silencio');
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [silenceRunning, closingChecklist.silencio, onToggleClosingCheck]);

  const sortedHourly = sortHourlyHabits(hourlyHabits);
  const checklistDoneCount = CLOSING_CHECKLIST_ITEMS.filter(
    (item) => closingChecklist[item.key]
  ).length;
  const allClosingDone = checklistDoneCount === CLOSING_CHECKLIST_ITEMS.length;
  const isCheckInVisible = showCheckIn || secondsLeft === 0;
  const formatSilence = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m}:${String(s).padStart(2, '0')}`;
  };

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
          {sessionKind === 'walk'
            ? 'Pausa en movimiento'
            : sessionKind === 'facil'
              ? 'Bloque ligero'
              : 'Bloque de enfoque'}
        </p>
        <h1
          className="font-display text-2xl sm:text-[28px] font-medium text-[#2D312E] text-balance"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          {sessionKind === 'walk'
            ? 'Caminata de calma'
            : sessionKind === 'facil'
              ? 'Uno fácil'
              : 'Pomodoro ajustable'}
        </h1>
        <p className="text-sm text-[#656C67]">
          {sessionKind === 'walk'
            ? 'Camina sin pantalla unos minutos. Al terminar decides cómo seguir.'
            : 'Un solo bloque a la vez. Tus mensajes de voz te acompañan a la mitad y al cierre.'}
        </p>
      </div>

      {/* Block objective & linked habit selector */}
      <div className="text-left space-y-3 rounded-2xl bg-[#FAF8F4] border border-[#EDE9DF] p-4">
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
            <label
              htmlFor="pomodoro-objective-input"
              className="block text-[11px] font-medium text-[#587864]"
            >
              Objetivo de este bloque
            </label>
            {activeBlock && onUseActiveBlock ? (
              <button
                type="button"
                onClick={onUseActiveBlock}
                data-testid="use-active-block-btn"
                title={`Usar tarea de ${activeBlock.label}: ${activeBlock.text}`}
                className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  activeBlock.mode
                    ? PLANNER_MODE_META[activeBlock.mode].activePillClass
                    : 'bg-[#ECF2EE] border-[#C9D9CE] text-[#2F4A39] hover:bg-[#DFEBE3]'
                }`}
              >
                <Timer className="w-3 h-3 shrink-0" aria-hidden="true" />
                <span>Usar bloque ({activeBlock.label})</span>
              </button>
            ) : null}
          </div>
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

      {/* Subtle manual check-in trigger if user wants to close a block early */}
      {!isCheckInVisible && secondsLeft > 0 ? (
        <div className="-mt-2">
          <button
            type="button"
            onClick={onOpenCheckIn}
            data-testid="open-checkin-btn"
            className="text-xs text-[#656C67] hover:text-[#2D312E] underline underline-offset-4 cursor-pointer"
          >
            Cerrar este bloque y revisar cómo me siento
          </button>
        </div>
      ) : null}

      {/* Post-Pomodoro check-in prompt */}
      {isCheckInVisible ? (
        <div
          data-testid="pomodoro-post-checkin"
          className="rounded-2xl bg-[#ECF2EE] border border-[#C9D9CE] p-4 sm:p-5 text-left space-y-3 animate-gentle-in"
        >
          <div className="space-y-0.5">
            <h2
              className="font-display text-lg font-medium text-[#2F4A39]"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              ¿Cómo te sientes?
            </h2>
            <p className="text-xs text-[#466351]">
              {secondsLeft === 0
                ? 'Bloque terminado. Antes de seguir, elige qué necesita tu energía ahora.'
                : 'Pausa un momento. Elige el paso más amable para ti.'}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onCheckInWalk}
              className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-2xl border border-[#C9D9CE] bg-white hover:bg-[#F5F8F6] text-[#2F4A39] text-xs sm:text-sm font-medium px-3.5 py-2.5 transition-colors cursor-pointer"
            >
              <Footprints className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Caminamos (5 min)</span>
            </button>
            <button
              type="button"
              onClick={onCheckInEasy}
              className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-2xl border border-[#A7CAE9] bg-[#E6F0FA] hover:bg-[#DBE8F6] text-[#234766] text-xs sm:text-sm font-medium px-3.5 py-2.5 transition-colors cursor-pointer"
            >
              <Feather className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Hacemos uno fácil</span>
            </button>
            <button
              type="button"
              onClick={onCheckInReorganize}
              className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-2xl border border-[#DFD8C8] bg-white hover:bg-[#FAF8F4] text-[#2D312E] text-xs sm:text-sm font-medium px-3.5 py-2.5 transition-colors cursor-pointer"
            >
              <CalendarClock className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Nos reorganizamos</span>
            </button>
            <button
              type="button"
              onClick={onCheckInContinue}
              className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-2xl bg-[#6B8E78] hover:bg-[#587864] text-white text-xs sm:text-sm font-medium px-3.5 py-2.5 transition-colors cursor-pointer"
            >
              <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Le seguimos</span>
            </button>
          </div>
        </div>
      ) : null}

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

      {/* Closing checklist & reflection at the bottom */}
      <div className="text-left pt-3 border-t border-[#F0ECE3] space-y-3">
        <div
          data-testid="pomodoro-closing-checklist"
          className="rounded-2xl bg-[#FAF8F4] border border-[#EDE9DF] p-3.5 space-y-2"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#2D312E]">
              Checklist de cierre
            </span>
            <div className="inline-flex items-center gap-2">
              <span className="font-mono tabular-nums text-[11px] text-[#656C67]">
                {checklistDoneCount}/{CLOSING_CHECKLIST_ITEMS.length}
              </span>
              {checklistDoneCount > 0 ? (
                <button
                  type="button"
                  onClick={() => {
                    onResetClosingChecklist();
                    setSilenceRunning(false);
                    setSilenceSeconds(60);
                  }}
                  className="text-[11px] text-[#656C67] hover:text-[#2D312E] cursor-pointer"
                >
                  Reiniciar
                </button>
              ) : null}
            </div>
          </div>

          <div className="space-y-1.5">
            {CLOSING_CHECKLIST_ITEMS.map((item) => {
              const checked = closingChecklist[item.key];
              const isSilenceItem = item.key === 'silencio';
              return (
                <div
                  key={item.key}
                  className="flex items-center justify-between gap-2 rounded-xl bg-white border border-[#EDE9DF] px-3 py-2"
                >
                  <button
                    type="button"
                    aria-pressed={checked}
                    onClick={() => onToggleClosingCheck(item.key)}
                    className="flex items-center gap-2.5 flex-1 min-w-0 text-left cursor-pointer"
                  >
                    <span
                      className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 transition-colors ${
                        checked
                          ? 'bg-[#6B8E78] border-[#6B8E78] text-white'
                          : 'border-[#CFCAC0] bg-[#FAF8F4]'
                      }`}
                    >
                      {checked ? (
                        <Check className="w-2.5 h-2.5" strokeWidth={2.75} />
                      ) : null}
                    </span>
                    <span
                      className={`text-xs sm:text-[13px] ${
                        checked
                          ? 'line-through text-[#757C77]'
                          : 'text-[#2D312E]'
                      }`}
                    >
                      {item.label}
                    </span>
                  </button>

                  {isSilenceItem ? (
                    <button
                      type="button"
                      onClick={() => {
                        if (silenceRunning) {
                          setSilenceRunning(false);
                        } else {
                          if (silenceSeconds === 0) setSilenceSeconds(60);
                          setSilenceRunning(true);
                        }
                      }}
                      data-testid="silence-timer-btn"
                      className={`min-h-[26px] inline-flex items-center gap-1 rounded-full border px-2 font-mono tabular-nums text-[10px] font-medium transition-colors cursor-pointer shrink-0 whitespace-nowrap ${
                        silenceRunning
                          ? 'bg-[#ECF2EE] border-[#C9D9CE] text-[#2F4A39]'
                          : 'bg-[#FAF8F4] border-[#E2DDD2] hover:bg-[#EFECE4] text-[#4B514D]'
                      }`}
                    >
                      {silenceRunning ? (
                        <Pause className="w-2.5 h-2.5" aria-hidden="true" />
                      ) : (
                        <Play className="w-2.5 h-2.5" aria-hidden="true" />
                      )}
                      <span>{formatSilence(silenceSeconds)}</span>
                    </button>
                  ) : null}
                </div>
              );
            })}
          </div>

          {allClosingDone ? (
            <p className="text-[11px] font-medium text-[#466351]">
              Cierre completo. Respira y sigue a tu ritmo.
            </p>
          ) : null}
        </div>

        <div className="space-y-1.5">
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
      </div>
    </section>
  );
}
