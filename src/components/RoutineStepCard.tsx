import { ArrowUpRight, Clock, Pause, Play, Plus, RotateCcw } from 'lucide-react';
import {
  DailyPlan,
  EXTERNAL_TIMER_URL,
  EnergyLevel,
  FASTING_PRESET_TIMES,
  MOVEMENT_OPTIONS,
  MovementIntensity,
  RoutineStep,
  computeFastingRemainingSeconds,
  computeFastingTargetTimestamp,
  formatDurationHMS,
  formatTime12Hour,
  getMovementMinutesLabel,
} from '../utils/anclaLogic';
import { CircularCountdown } from './CircularCountdown';

interface RoutineStepCardProps {
  step: RoutineStep;
  energy: EnergyLevel;
  onSelectEnergy: (level: EnergyLevel) => void;
  onStartMorning: () => void;
  secondsLeft: number;
  totalSeconds: number;
  isRunning: boolean;
  onToggleRun: () => void;
  onAddTwoMinutes: () => void;
  onNextStep: () => void;
  onSkipStep: () => void;
  movementIntensity: MovementIntensity;
  onSelectMovement: (intensity: MovementIntensity) => void;
  selectedFastingTime: string;
  onSelectFastingTime: (timeHHMM: string) => void;
  onConfirmFasting: () => void;
  onNoFastingToday: () => void;
  fastingActive: boolean;
  fastingTargetTimeHHMM: string;
  fastingRemainingSeconds: number;
  plan: DailyPlan;
  onChangePlan: (field: keyof DailyPlan, value: string) => void;
  onFinishRoutine: () => void;
  onRestartRoutine: () => void;
  onShowToast: (message: string) => void;
}

export function RoutineStepCard({
  step,
  energy,
  onSelectEnergy,
  onStartMorning,
  secondsLeft,
  totalSeconds,
  isRunning,
  onToggleRun,
  onAddTwoMinutes,
  onNextStep,
  onSkipStep,
  movementIntensity,
  onSelectMovement,
  selectedFastingTime,
  onSelectFastingTime,
  onConfirmFasting,
  onNoFastingToday,
  fastingActive,
  fastingTargetTimeHHMM,
  fastingRemainingSeconds,
  plan,
  onChangePlan,
  onFinishRoutine,
  onRestartRoutine,
  onShowToast,
}: RoutineStepCardProps) {
  const previewFastingTarget = computeFastingTargetTimestamp(selectedFastingTime);
  const previewFastingSeconds = computeFastingRemainingSeconds(previewFastingTarget);

  return (
    <section
      key={step}
      aria-label="Paso actual de tu rutina"
      className="bg-white rounded-3xl border border-[#E7E3DA] p-6 sm:p-8 shadow-[0_4px_24px_rgba(45,49,46,0.04)] animate-gentle-in"
    >
      {step === 0 ? (
        <div className="space-y-7 text-center sm:text-left">
          <div className="space-y-2">
            <p className="text-xs font-medium text-[#6B8E78] tracking-wide">
              Termómetro de energía
            </p>
            <h1
              className="font-display text-2xl sm:text-3xl font-medium text-[#2D312E] leading-tight text-balance"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Buenos días. Vamos paso a paso.
            </h1>
            <p className="text-[15px] text-[#656C67] pt-1">
              ¿Cómo amaneció tu energía hoy?
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => onSelectEnergy('low')}
              aria-pressed={energy === 'low'}
              className={`min-h-[76px] rounded-2xl border px-5 py-4 text-left transition-all cursor-pointer ${
                energy === 'low'
                  ? 'bg-[#ECF2EE] border-[#6B8E78] ring-1 ring-[#6B8E78]/30'
                  : 'bg-[#FAF8F4] border-[#E5E1D8] hover:border-[#C5C0B6]'
              }`}
            >
              <span className="block text-base font-semibold text-[#2D312E]">
                Baja
              </span>
              <span className="mt-1 block text-xs text-[#656C67]">
                Reduce los temporizadores a la mitad
              </span>
            </button>

            <button
              type="button"
              onClick={() => onSelectEnergy('normal')}
              aria-pressed={energy === 'normal'}
              className={`min-h-[76px] rounded-2xl border px-5 py-4 text-left transition-all cursor-pointer ${
                energy === 'normal'
                  ? 'bg-[#ECF2EE] border-[#6B8E78] ring-1 ring-[#6B8E78]/30'
                  : 'bg-[#FAF8F4] border-[#E5E1D8] hover:border-[#C5C0B6]'
              }`}
            >
              <span className="block text-base font-semibold text-[#2D312E]">
                Normal
              </span>
              <span className="mt-1 block text-xs text-[#656C67]">
                Tiempos estándar de la mañana
              </span>
            </button>
          </div>

          <div className="pt-1">
            <button
              type="button"
              onClick={onStartMorning}
              className="w-full min-h-[52px] rounded-full bg-[#6B8E78] hover:bg-[#587864] text-white font-medium text-[15px] px-6 py-3 transition-colors active:scale-[0.99] cursor-pointer"
            >
              Empezar mi mañana
            </button>
          </div>
        </div>
      ) : null}

      {step === 1 ? (
        <div className="space-y-6 text-center">
          <div className="space-y-2">
            <h1
              className="font-display text-2xl sm:text-[26px] font-medium text-[#2D312E] text-balance"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              1. Regula tu sistema nervioso
            </h1>
            <p className="text-sm text-[#656C67]">
              Inhala lento, exhala más largo. Sin apuros.
            </p>
          </div>

          <div>
            <a
              href={EXTERNAL_TIMER_URL}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() =>
                onShowToast(
                  'Abriendo tu app de respiración en una nueva pestaña.'
                )
              }
              className="inline-flex items-center justify-center gap-1.5 min-h-[44px] rounded-full border border-[#DDE5DF] bg-[#F5F8F6] hover:bg-[#ECF2EE] px-4 py-2 text-xs sm:text-[13px] font-medium text-[#466351] transition-colors whitespace-nowrap"
            >
              <span>Abrir mi app de respiración ↗</span>
              <ArrowUpRight className="w-3.5 h-3.5 sr-only" aria-hidden="true" />
            </a>
          </div>

          <CircularCountdown
            secondsLeft={secondsLeft}
            totalSeconds={totalSeconds}
            isRunning={isRunning}
            label="Respirando"
          />

          <div className="space-y-3 pt-1">
            <div className="flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={onToggleRun}
                className="min-h-[48px] flex-1 max-w-[180px] inline-flex items-center justify-center gap-2 rounded-full bg-[#ECF2EE] hover:bg-[#DFEAE2] text-[#2D312E] font-medium text-sm px-5 py-2.5 transition-colors cursor-pointer whitespace-nowrap"
              >
                {isRunning ? (
                  <>
                    <Pause className="w-4 h-4 text-[#587864]" aria-hidden="true" />
                    <span>Pausar</span>
                  </>
                ) : (
                  <>
                    <Play className="w-4 h-4 text-[#587864]" aria-hidden="true" />
                    <span>Iniciar</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={onAddTwoMinutes}
                className="min-h-[48px] inline-flex items-center justify-center gap-1.5 rounded-full border border-[#E5E1D8] bg-[#FAF8F4] hover:bg-[#F2EFE7] text-[#2D312E] font-medium text-sm px-4 py-2.5 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5 text-[#656C67]" aria-hidden="true" />
                <span>+2 min</span>
              </button>
            </div>

            <button
              type="button"
              onClick={onNextStep}
              className="w-full min-h-[50px] rounded-full bg-[#6B8E78] hover:bg-[#587864] text-white font-medium text-[15px] px-6 py-3 transition-colors cursor-pointer"
            >
              Siguiente paso
            </button>

            <button
              type="button"
              onClick={onSkipStep}
              className="inline-flex items-center justify-center min-h-[44px] px-4 text-xs text-[#737A75] hover:text-[#2D312E] underline underline-offset-4 transition-colors cursor-pointer"
            >
              Saltar por hoy
            </button>
          </div>
        </div>
      ) : null}

      {step === 2 ? (
        <div className="space-y-6 text-center">
          <div className="space-y-2">
            <h1
              className="font-display text-2xl sm:text-[26px] font-medium text-[#2D312E] text-balance"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              2. Sal afuera a recibir luz natural
            </h1>
            <p className="text-sm text-[#656C67]">
              Deja el teléfono en el bolsillo unos minutos
            </p>
          </div>

          <CircularCountdown
            secondsLeft={secondsLeft}
            totalSeconds={totalSeconds}
            isRunning={isRunning}
            label="Luz natural"
          />

          <div className="space-y-3 pt-1">
            <div className="flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={onToggleRun}
                className="min-h-[48px] flex-1 max-w-[180px] inline-flex items-center justify-center gap-2 rounded-full bg-[#ECF2EE] hover:bg-[#DFEAE2] text-[#2D312E] font-medium text-sm px-5 py-2.5 transition-colors cursor-pointer whitespace-nowrap"
              >
                {isRunning ? (
                  <>
                    <Pause className="w-4 h-4 text-[#587864]" aria-hidden="true" />
                    <span>Pausar</span>
                  </>
                ) : (
                  <>
                    <Play className="w-4 h-4 text-[#587864]" aria-hidden="true" />
                    <span>Iniciar</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={onAddTwoMinutes}
                className="min-h-[48px] inline-flex items-center justify-center gap-1.5 rounded-full border border-[#E5E1D8] bg-[#FAF8F4] hover:bg-[#F2EFE7] text-[#2D312E] font-medium text-sm px-4 py-2.5 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5 text-[#656C67]" aria-hidden="true" />
                <span>+2 min</span>
              </button>
            </div>

            <button
              type="button"
              onClick={onNextStep}
              className="w-full min-h-[50px] rounded-full bg-[#6B8E78] hover:bg-[#587864] text-white font-medium text-[15px] px-6 py-3 transition-colors cursor-pointer"
            >
              Completar y seguir
            </button>

            <button
              type="button"
              onClick={onSkipStep}
              className="inline-flex items-center justify-center min-h-[44px] px-4 text-xs text-[#737A75] hover:text-[#2D312E] underline underline-offset-4 transition-colors cursor-pointer"
            >
              Saltar por hoy
            </button>
          </div>
        </div>
      ) : null}

      {step === 3 ? (
        <div className="space-y-6 text-center">
          <div className="space-y-2">
            <h1
              className="font-display text-2xl sm:text-[26px] font-medium text-[#2D312E] text-balance"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              3. Mueve el cuerpo
            </h1>
            <p className="text-sm text-[#656C67]">
              Elige la intensidad que te sienta bien ahora
            </p>
          </div>

          <div
            className="grid grid-cols-3 gap-2"
            role="group"
            aria-label="Intensidad de movimiento"
          >
            {MOVEMENT_OPTIONS.map((option) => {
              const mins = getMovementMinutesLabel(option.baseMinutes, energy);
              const active = movementIntensity === option.id;
              return (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => onSelectMovement(option.id)}
                  aria-pressed={active}
                  className={`min-h-[56px] rounded-2xl border px-2 py-2.5 text-center transition-all cursor-pointer ${
                    active
                      ? 'bg-[#ECF2EE] border-[#6B8E78] text-[#2D312E] font-medium'
                      : 'bg-[#FAF8F4] border-[#E5E1D8] text-[#656C67] hover:border-[#C5C0B6]'
                  }`}
                >
                  <span className="block text-xs sm:text-sm text-[#2D312E]">
                    {option.label} ({mins} min)
                  </span>
                </button>
              );
            })}
          </div>

          <CircularCountdown
            secondsLeft={secondsLeft}
            totalSeconds={totalSeconds}
            isRunning={isRunning}
            label="En movimiento"
          />

          <div className="space-y-3 pt-1">
            <div className="flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={onToggleRun}
                className="min-h-[48px] flex-1 max-w-[180px] inline-flex items-center justify-center gap-2 rounded-full bg-[#ECF2EE] hover:bg-[#DFEAE2] text-[#2D312E] font-medium text-sm px-5 py-2.5 transition-colors cursor-pointer whitespace-nowrap"
              >
                {isRunning ? (
                  <>
                    <Pause className="w-4 h-4 text-[#587864]" aria-hidden="true" />
                    <span>Pausar</span>
                  </>
                ) : (
                  <>
                    <Play className="w-4 h-4 text-[#587864]" aria-hidden="true" />
                    <span>Iniciar</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={onAddTwoMinutes}
                className="min-h-[48px] inline-flex items-center justify-center gap-1.5 rounded-full border border-[#E5E1D8] bg-[#FAF8F4] hover:bg-[#F2EFE7] text-[#2D312E] font-medium text-sm px-4 py-2.5 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5 text-[#656C67]" aria-hidden="true" />
                <span>+2 min</span>
              </button>
            </div>

            <button
              type="button"
              onClick={onNextStep}
              className="w-full min-h-[50px] rounded-full bg-[#6B8E78] hover:bg-[#587864] text-white font-medium text-[15px] px-6 py-3 transition-colors cursor-pointer"
            >
              Completar y seguir
            </button>

            <button
              type="button"
              onClick={onSkipStep}
              className="inline-flex items-center justify-center min-h-[44px] px-4 text-xs text-[#737A75] hover:text-[#2D312E] underline underline-offset-4 transition-colors cursor-pointer"
            >
              Saltar por hoy
            </button>
          </div>
        </div>
      ) : null}

      {step === 4 ? (
        <div className="space-y-6 text-center sm:text-left">
          <div className="space-y-2">
            <h1
              className="font-display text-2xl sm:text-[26px] font-medium text-[#2D312E] text-balance"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              4. Pausa metabólica (Ayuno)
            </h1>
            <p className="text-sm text-[#656C67]">
              ¿Mantendrás ventana de ayuno esta mañana?
            </p>
          </div>

          <div className="space-y-3">
            <p className="text-xs font-medium text-[#656C67]">
              Elige tu hora objetivo de apertura:
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {FASTING_PRESET_TIMES.map((item) => {
                const selected = selectedFastingTime === item.value;
                return (
                  <button
                    key={item.value}
                    type="button"
                    onClick={() => onSelectFastingTime(item.value)}
                    aria-pressed={selected}
                    className={`min-h-[46px] rounded-2xl border px-3 py-2.5 text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      selected
                        ? 'bg-[#ECF2EE] border-[#6B8E78] text-[#2D312E]'
                        : 'bg-[#FAF8F4] border-[#E5E1D8] text-[#4B514D] hover:border-[#C5C0B6]'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <label
                htmlFor="custom-fasting-time"
                className="text-xs text-[#656C67]"
              >
                O elige otra hora:
              </label>
              <input
                id="custom-fasting-time"
                type="time"
                value={selectedFastingTime}
                onChange={(e) => onSelectFastingTime(e.target.value)}
                className="min-h-[44px] rounded-xl border border-[#E5E1D8] bg-[#FAF8F4] px-3 py-2 text-sm font-mono tabular-nums text-[#2D312E]"
              />
            </div>

            <p className="text-xs text-[#587864] bg-[#F5F8F6] rounded-2xl px-4 py-2.5">
              Cuenta regresiva discreta arriba hasta las{' '}
              <span className="font-medium">{formatTime12Hour(selectedFastingTime)}</span>{' '}
              (faltan {formatDurationHMS(previewFastingSeconds)}). No bloqueará tu pantalla.
            </p>
          </div>

          <div className="space-y-2.5 pt-1 text-center">
            <button
              type="button"
              onClick={onConfirmFasting}
              className="w-full min-h-[50px] rounded-full bg-[#6B8E78] hover:bg-[#587864] text-white font-medium text-[15px] px-6 py-3 transition-colors cursor-pointer"
            >
              Activar ayuno silencioso y seguir
            </button>

            <button
              type="button"
              onClick={onNoFastingToday}
              className="w-full min-h-[46px] rounded-full border border-[#E5E1D8] bg-[#FAF8F4] hover:bg-[#F2EFE7] text-[#2D312E] font-medium text-sm px-5 py-2.5 transition-colors cursor-pointer"
            >
              Hoy no ayuno
            </button>

            <button
              type="button"
              onClick={onSkipStep}
              className="inline-flex items-center justify-center min-h-[44px] px-4 text-xs text-[#737A75] hover:text-[#2D312E] underline underline-offset-4 transition-colors cursor-pointer"
            >
              Saltar por hoy
            </button>
          </div>
        </div>
      ) : null}

      {step === 5 ? (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#F0ECE3]">
            <CircularCountdown
              secondsLeft={secondsLeft}
              totalSeconds={totalSeconds}
              isRunning={isRunning}
              size="sm"
              label="Para no sobrepensar el plan"
            />
            <button
              type="button"
              onClick={onToggleRun}
              className="min-h-[40px] inline-flex items-center gap-1.5 rounded-full border border-[#E5E1D8] bg-[#FAF8F4] hover:bg-[#F2EFE7] px-3.5 py-1.5 text-xs font-medium text-[#2D312E] cursor-pointer whitespace-nowrap"
            >
              {isRunning ? (
                <>
                  <Pause className="w-3.5 h-3.5 text-[#587864]" aria-hidden="true" />
                  <span>Pausar límite</span>
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5 text-[#587864]" aria-hidden="true" />
                  <span>Reanudar límite</span>
                </>
              )}
            </button>
          </div>

          <div className="space-y-1">
            <h1
              className="font-display text-2xl sm:text-[26px] font-medium text-[#2D312E] text-balance"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              5. Claridad para hoy
            </h1>
            <p className="text-sm text-[#656C67]">
              Máximo tres espacios para mantener tu mente ligera.
            </p>
          </div>

          <div className="space-y-4">
            <div>
              <label
                htmlFor="plan-priority"
                className="block text-sm font-medium text-[#2D312E] mb-2"
              >
                🎯 Mi ÚNICA prioridad hoy
              </label>
              <input
                id="plan-priority"
                type="text"
                value={plan.priority}
                onChange={(e) => onChangePlan('priority', e.target.value)}
                placeholder="Si solo lograra una cosa hoy, sería..."
                className="w-full min-h-[52px] rounded-2xl border border-[#C9D9CE] bg-[#F8FBF9] px-4 py-3 text-base font-medium text-[#2D312E] placeholder:text-[#9AA39C] focus:border-[#6B8E78] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="plan-optional-1"
                  className="block text-xs font-medium text-[#656C67] mb-2"
                >
                  🔹 Opcional 1
                </label>
                <input
                  id="plan-optional-1"
                  type="text"
                  value={plan.optional1}
                  onChange={(e) => onChangePlan('optional1', e.target.value)}
                  placeholder="Algo pequeño si queda energía"
                  className="w-full min-h-[44px] rounded-2xl border border-[#E5E1D8] bg-[#FAF8F4] px-3.5 py-2.5 text-sm text-[#2D312E] placeholder:text-[#A8A398] focus:border-[#6B8E78] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="plan-optional-2"
                  className="block text-xs font-medium text-[#656C67] mb-2"
                >
                  🔹 Opcional 2
                </label>
                <input
                  id="plan-optional-2"
                  type="text"
                  value={plan.optional2}
                  onChange={(e) => onChangePlan('optional2', e.target.value)}
                  placeholder="Otro detalle ligero"
                  className="w-full min-h-[44px] rounded-2xl border border-[#E5E1D8] bg-[#FAF8F4] px-3.5 py-2.5 text-sm text-[#2D312E] placeholder:text-[#A8A398] focus:border-[#6B8E78] focus:outline-none"
                />
              </div>
            </div>
          </div>

          <div className="space-y-2.5 pt-2 text-center">
            <button
              type="button"
              onClick={onFinishRoutine}
              className="w-full min-h-[52px] rounded-full bg-[#6B8E78] hover:bg-[#587864] text-white font-medium text-[15px] px-6 py-3 transition-colors cursor-pointer"
            >
              Cerrar rutina y empezar el día
            </button>

            <button
              type="button"
              onClick={onSkipStep}
              className="inline-flex items-center justify-center min-h-[44px] px-4 text-xs text-[#737A75] hover:text-[#2D312E] underline underline-offset-4 transition-colors cursor-pointer"
            >
              Saltar por hoy
            </button>
          </div>
        </div>
      ) : null}

      {step === 6 ? (
        <div className="space-y-6 text-center py-2">
          <div className="space-y-2">
            <p className="text-xs font-medium text-[#6B8E78] tracking-wide">
              Rutina cerrada
            </p>
            <h1
              className="font-display text-2xl sm:text-3xl font-medium text-[#2D312E] leading-snug text-balance"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Buen trabajo cuidando tu mañana. Una cosa a la vez.
            </h1>
          </div>

          <div className="space-y-3 text-left max-w-md mx-auto">
            <div className="rounded-2xl bg-[#FAF8F4] border border-[#E7E3DA] px-5 py-4">
              <p className="text-xs font-medium text-[#656C67]">
                Mi única prioridad hoy
              </p>
              <p
                className="mt-1 text-base font-medium text-[#2D312E]"
                data-testid="summary-priority"
              >
                {plan.priority.trim()
                  ? plan.priority.trim()
                  : 'Día abierto, sin presión.'}
              </p>
            </div>

            {fastingActive ? (
              <div
                className="rounded-2xl bg-[#ECF2EE] border border-[#C9D9CE] px-5 py-4 flex items-center gap-3"
                data-testid="summary-fasting"
              >
                <Clock className="w-4 h-4 text-[#587864] shrink-0" aria-hidden="true" />
                <div>
                  <p className="text-xs font-medium text-[#587864]">
                    Ayuno en curso hasta {formatTime12Hour(fastingTargetTimeHHMM)}
                  </p>
                  <p className="text-sm font-mono tabular-nums text-[#2D312E] mt-0.5">
                    {fastingRemainingSeconds > 0
                      ? `Faltan ${formatDurationHMS(fastingRemainingSeconds)}`
                      : 'Ventana de ayuno completada'}
                  </p>
                </div>
              </div>
            ) : null}
          </div>

          <div className="pt-2">
            <button
              type="button"
              onClick={onRestartRoutine}
              className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-full border border-[#E5E1D8] bg-[#FAF8F4] hover:bg-[#F2EFE7] text-[#4B514D] font-medium text-xs sm:text-sm px-5 py-2.5 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Volver al inicio</span>
            </button>
          </div>
        </div>
      ) : null}
    </section>
  );
}
