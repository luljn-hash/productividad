import { PointerEvent as ReactPointerEvent, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  CalendarClock,
  Check,
  Clock,
  GripVertical,
  Pause,
  Pencil,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import {
  DailyPlan,
  EXTERNAL_TIMER_URL,
  EnergyLevel,
  FASTING_PRESET_TIMES,
  MOVEMENT_OPTIONS,
  MovementIntensity,
  RoutineStep,
  SecondaryGoal,
  computeFastingRemainingSeconds,
  computeFastingTargetTimestamp,
  formatDurationHMS,
  formatTime12Hour,
  getMovementMinutesLabel,
} from '../utils/anclaLogic';
import {
  PLANNER_MODE_META,
  PLANNER_MODE_ORDER,
  PlannerEnergySummary,
  formatDurationEs,
  getModeMinutesFromSummary,
} from '../utils/dayPlanner';
import {
  DEFAULT_PLANNING_TIPS,
  PlanningTip,
  TIP_COLOR_PALETTE,
  cloneDefaultPlanningTips,
  countCompletedTips,
  reorderPlanningTips,
} from '../utils/planningTips';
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
  secondaryGoals: [SecondaryGoal, SecondaryGoal, SecondaryGoal];
  plannerSummary?: PlannerEnergySummary;
  onChangeSecondaryGoal: (index: 0 | 1 | 2, text: string) => void;
  onFocusPlanner?: () => void;
  onChangePlan: (field: keyof DailyPlan, value: string) => void;
  onFinishRoutine: () => void;
  onRestartRoutine: () => void;
  onShowToast: (message: string) => void;
  planningTips?: PlanningTip[];
  planningTipsCheckedIds?: string[];
  onTogglePlanningTip?: (tipId: string) => void;
  onSavePlanningTips?: (tips: PlanningTip[]) => void | Promise<void>;
  isSavingTips?: boolean;
  sheetsUrl?: string;
  sheetsConfigured?: boolean;
  isRefreshingTips?: boolean;
  onRefreshTipsFromSheets?: () => void;
  onOpenSheetsSettings?: () => void;
  earlySleepPromptVisible?: boolean;
  earlySleepYesPoints?: number;
  earlySleepNoPoints?: number;
  onAnswerEarlySleep?: (answer: 'yes' | 'no') => void;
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
  secondaryGoals,
  plannerSummary,
  onChangeSecondaryGoal,
  onFocusPlanner,
  onChangePlan,
  onFinishRoutine,
  onRestartRoutine,
  onShowToast,
  planningTips,
  planningTipsCheckedIds = [],
  onTogglePlanningTip,
  onSavePlanningTips,
  isSavingTips = false,
  sheetsUrl = '',
  sheetsConfigured = false,
  isRefreshingTips = false,
  onRefreshTipsFromSheets,
  onOpenSheetsSettings,
  earlySleepPromptVisible = false,
  earlySleepYesPoints = 1,
  earlySleepNoPoints = -1,
  onAnswerEarlySleep,
}: RoutineStepCardProps) {
  const effectiveTips =
    planningTips && planningTips.length > 0
      ? planningTips
      : DEFAULT_PLANNING_TIPS;
  const completedTipsCount = countCompletedTips(effectiveTips, planningTipsCheckedIds);
  const allTipsDone =
    effectiveTips.length > 0 && completedTipsCount === effectiveTips.length;
  const [editingTips, setEditingTips] = useState<boolean>(false);
  const [draggingTipId, setDraggingTipId] = useState<string | null>(null);
  const [dragOverTipId, setDragOverTipId] = useState<string | null>(null);
  const [tipsDraft, setTipsDraft] = useState<PlanningTip[]>(() =>
    effectiveTips.map((t) => ({ ...t }))
  );
  const tipsCardRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const pointerDragTipRef = useRef<{
    id: string;
    pointerId: number;
    cleanup: () => void;
  } | null>(null);
  const [planSubStep, setPlanSubStep] = useState<'schedule' | 'goals'>('schedule');

  const stopPointerTipDrag = () => {
    if (pointerDragTipRef.current) {
      pointerDragTipRef.current.cleanup();
      pointerDragTipRef.current = null;
    }
    setDraggingTipId(null);
    setDragOverTipId(null);
  };

  useEffect(() => () => stopPointerTipDrag(), []);

  useEffect(() => {
    if (step === 5) {
      setPlanSubStep('schedule');
      setEditingTips(false);
      stopPointerTipDrag();
    }
  }, [step]);

  const startTipPointerDrag = (
    e: ReactPointerEvent<HTMLElement>,
    itemId: string
  ) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    e.preventDefault();
    stopPointerTipDrag();
    setDraggingTipId(itemId);
    setDragOverTipId(itemId);

    const handleMove = (ev: PointerEvent) => {
      if (!pointerDragTipRef.current || ev.pointerId !== pointerDragTipRef.current.pointerId) {
        return;
      }
      const clientY = ev.clientY;
      // Find the card whose vertical bounds/center the pointer crossed
      let bestTargetId: string | null = null;
      let bestDist = Number.POSITIVE_INFINITY;
      for (const [id, el] of Object.entries(tipsCardRefs.current)) {
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        if (clientY >= rect.top && clientY <= rect.bottom) {
          bestTargetId = id;
          break;
        }
        const center = rect.top + rect.height / 2;
        const dist = Math.abs(clientY - center);
        if (dist < bestDist) {
          bestDist = dist;
          bestTargetId = id;
        }
      }
      if (bestTargetId && bestTargetId !== pointerDragTipRef.current.id) {
        setDragOverTipId(bestTargetId);
        const dragId = pointerDragTipRef.current.id;
        setTipsDraft((prev) => reorderPlanningTips(prev, dragId, bestTargetId!));
      }
    };

    const handleEnd = (ev: PointerEvent) => {
      if (!pointerDragTipRef.current || ev.pointerId !== pointerDragTipRef.current.pointerId) {
        return;
      }
      stopPointerTipDrag();
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleEnd);
    window.addEventListener('pointercancel', handleEnd);

    pointerDragTipRef.current = {
      id: itemId,
      pointerId: e.pointerId,
      cleanup: () => {
        window.removeEventListener('pointermove', handleMove);
        window.removeEventListener('pointerup', handleEnd);
        window.removeEventListener('pointercancel', handleEnd);
      },
    };
  };

  const openTipsEditor = () => {
    setTipsDraft(effectiveTips.map((t) => ({ ...t })));
    stopPointerTipDrag();
    setEditingTips(true);
  };

  const handleSaveTipsDraft = () => {
    const cleaned = tipsDraft
      .map((item, idx) => ({
        id: item.id || `tip-${Date.now()}-${idx}`,
        title: item.title.trim(),
        body: item.body.trim(),
        color: item.color || TIP_COLOR_PALETTE[idx % TIP_COLOR_PALETTE.length],
      }))
      .filter((item) => item.title.length > 0 || item.body.length > 0);
    if (cleaned.length === 0) return;
    if (onSavePlanningTips) {
      void onSavePlanningTips(cleaned);
    }
    setDraggingTipId(null);
    setDragOverTipId(null);
    setEditingTips(false);
  };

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

          {earlySleepPromptVisible && onAnswerEarlySleep ? (
            <div
              data-testid="routine-early-sleep-prompt"
              className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#E5E1D8] bg-[#FAF8F4] px-4 py-3"
            >
              <span className="text-sm font-medium text-[#2D312E]">
                ¿Dormiste temprano?
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  data-testid="routine-early-sleep-yes"
                  onClick={() => onAnswerEarlySleep('yes')}
                  className="inline-flex min-h-[36px] items-center gap-1 rounded-full border border-[#C4DCCB] bg-[#ECF2EE] px-3.5 text-xs font-semibold text-[#2F4A39] hover:bg-[#DFECE3] cursor-pointer whitespace-nowrap"
                >
                  <span>Sí</span>
                  <span className="font-mono tabular-nums">+{Math.abs(earlySleepYesPoints)}</span>
                </button>
                <button
                  type="button"
                  data-testid="routine-early-sleep-no"
                  onClick={() => onAnswerEarlySleep('no')}
                  className="inline-flex min-h-[36px] items-center gap-1 rounded-full border border-[#E5A3A3] bg-[#FBEAEA] px-3.5 text-xs font-semibold text-[#7A1F1F] hover:bg-[#F5DADA] cursor-pointer whitespace-nowrap"
                >
                  <span>No</span>
                  <span className="font-mono tabular-nums">{earlySleepNoPoints}</span>
                </button>
              </div>
            </div>
          ) : null}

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

          {planSubStep === 'schedule' ? (
            <div className="space-y-5" data-testid="step5-schedule-phase">
              <div className="space-y-1">
                <p className="text-xs font-medium text-[#6B8E78] tracking-wide">
                  5a. Antes de elegir tus metas
                </p>
                <h1
                  className="font-display text-2xl sm:text-[26px] font-medium text-[#2D312E] text-balance"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  Llena tu horario con realismo
                </h1>
                <p className="text-sm text-[#656C67]">
                  Acomoda tus bloques de media hora en el planeador de al lado antes de fijar tu prioridad.
                </p>
              </div>

              <div
                data-testid="step5-tips-card"
                className="rounded-2xl bg-[#FAF8F4] border border-[#EDE9DF] p-4 space-y-3 text-left"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2 min-w-0">
                    <p className="text-xs font-semibold text-[#2D312E]">
                      Checklist para negociar tu día:
                    </p>
                    <span
                      data-testid="step5-tips-progress"
                      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10.5px] font-mono tabular-nums font-medium ${
                        allTipsDone
                          ? 'bg-[#ECF2EE] border-[#C9D9CE] text-[#2F4A39]'
                          : 'bg-white border-[#E2DDD2] text-[#656C67]'
                      }`}
                    >
                      {completedTipsCount}/{effectiveTips.length}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 min-w-0 max-w-full">
                    {onSavePlanningTips && !editingTips ? (
                      <button
                        type="button"
                        data-testid="step5-tips-edit-btn"
                        onClick={openTipsEditor}
                        title="Editar, agregar o quitar pasos de este checklist"
                        className="min-h-[26px] inline-flex items-center gap-1 rounded-full border border-[#E2DDD2] bg-white hover:bg-[#EFECE4] px-2.5 text-[10.5px] font-medium text-[#4B514D] transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <Pencil className="w-3 h-3 shrink-0" aria-hidden="true" />
                        <span>Editar</span>
                      </button>
                    ) : null}

                    {sheetsUrl ? (
                      <a
                        href={sheetsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        data-testid="step5-tips-sheet-link"
                        title="Abrir tu Google Sheet (pestaña Tips) para editar estos recordatorios"
                        className="min-h-[26px] inline-flex items-center gap-1 rounded-full border border-[#C9D9CE] bg-[#ECF2EE] hover:bg-[#DFEBE3] px-2.5 text-[10.5px] font-medium text-[#2F4A39] transition-colors whitespace-nowrap"
                      >
                        <span>Sheets</span>
                        <ArrowUpRight className="w-3 h-3 shrink-0" aria-hidden="true" />
                      </a>
                    ) : onOpenSheetsSettings ? (
                      <button
                        type="button"
                        data-testid="step5-tips-link-btn"
                        onClick={onOpenSheetsSettings}
                        className="min-h-[26px] inline-flex items-center gap-1 rounded-full border border-[#E2DDD2] bg-white hover:bg-[#EFECE4] px-2.5 text-[10.5px] font-medium text-[#4B514D] transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <span>Vincular Sheet</span>
                      </button>
                    ) : null}

                    {sheetsConfigured && onRefreshTipsFromSheets ? (
                      <button
                        type="button"
                        data-testid="step5-tips-refresh-btn"
                        onClick={onRefreshTipsFromSheets}
                        disabled={isRefreshingTips}
                        title="Cargar cambios desde la pestaña Tips de Google Sheets"
                        className="min-h-[26px] inline-flex items-center gap-1 rounded-full border border-[#E2DDD2] bg-white hover:bg-[#EFECE4] disabled:opacity-50 px-2.5 text-[10.5px] font-medium text-[#4B514D] transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <RefreshCw
                          className={`w-3 h-3 shrink-0 ${isRefreshingTips ? 'animate-spin' : ''}`}
                          aria-hidden="true"
                        />
                        <span>Actualizar</span>
                      </button>
                    ) : null}
                  </div>
                </div>

                {editingTips ? (
                  <div data-testid="step5-tips-editor" className="space-y-2.5">
                    <p className="text-[10.5px] text-[#656C67]">
                      Arrastra desde los puntos (⋮⋮) para cambiar el orden al instante.
                    </p>
                    {tipsDraft.map((item, idx) => {
                      const isDraggingTip = draggingTipId === item.id;
                      const isDragOverTip =
                        dragOverTipId === item.id &&
                        draggingTipId !== null &&
                        draggingTipId !== item.id;
                      return (
                        <div
                          key={item.id}
                          ref={(el) => {
                            tipsCardRefs.current[item.id] = el;
                          }}
                          data-testid={`step5-tip-edit-card-${item.id}`}
                          data-dragging={isDraggingTip ? 'true' : undefined}
                          className={`rounded-xl border p-2.5 space-y-2 transition-shadow select-none ${
                            isDraggingTip
                              ? 'border-[#6B8E78] bg-[#ECF2EE] ring-2 ring-[#6B8E78]/55 shadow-md scale-[1.01] relative z-10'
                              : isDragOverTip
                                ? 'border-[#6B8E78] bg-[#ECF2EE]/60'
                                : 'border-[#E2DDD2] bg-white'
                          }`}
                        >
                          <div
                            onPointerDown={(e) => {
                              const target = e.target as HTMLElement | null;
                              if (target?.closest('input, textarea, button, a')) return;
                              startTipPointerDrag(e, item.id);
                            }}
                            className="flex items-center gap-1.5"
                          >
                            <button
                              type="button"
                              onPointerDown={(e) => {
                                e.stopPropagation();
                                startTipPointerDrag(e, item.id);
                              }}
                              title="Arrastra para reordenar"
                              aria-label="Arrastrar para reordenar este paso"
                              data-testid={`step5-tip-drag-${idx}`}
                              className={`touch-none inline-flex items-center justify-center w-6 h-7 -ml-1 rounded-lg transition-colors shrink-0 ${
                                isDraggingTip
                                  ? 'bg-[#6B8E78] text-white cursor-grabbing'
                                  : 'bg-[#FAF8F4] border border-[#E2DDD2] text-[#656C67] hover:text-[#2F4A39] hover:bg-[#ECF2EE] hover:border-[#C9D9CE] cursor-grab active:cursor-grabbing'
                              }`}
                            >
                              <GripVertical className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              aria-label="Cambiar color del punto"
                              title="Cambiar color"
                              onClick={() => {
                                const currentIdx = TIP_COLOR_PALETTE.indexOf(
                                  item.color as (typeof TIP_COLOR_PALETTE)[number]
                                );
                                const nextColor =
                                  TIP_COLOR_PALETTE[(currentIdx + 1) % TIP_COLOR_PALETTE.length];
                                setTipsDraft((prev) =>
                                  prev.map((t, i) =>
                                    i === idx ? { ...t, color: nextColor } : t
                                  )
                                );
                              }}
                              className="w-6 h-6 rounded-full border border-[#E2DDD2] inline-flex items-center justify-center shrink-0 cursor-pointer"
                            >
                              <span
                                className="w-3 h-3 rounded-full"
                                style={{ backgroundColor: item.color }}
                                aria-hidden="true"
                              />
                            </button>
                            <input
                              type="text"
                              data-testid={`step5-tip-edit-title-${idx}`}
                              value={item.title}
                              onChange={(e) =>
                                setTipsDraft((prev) =>
                                  prev.map((t, i) =>
                                    i === idx ? { ...t, title: e.target.value } : t
                                  )
                                )
                              }
                              placeholder="Título breve (ej. Todo toma el doble:)"
                              className="min-w-0 flex-1 min-h-[32px] rounded-lg border border-[#DFD8C8] bg-[#FAF8F4] px-2.5 text-xs font-medium text-[#2D312E] placeholder:text-[#A39E93] focus:outline-none focus:border-[#6B8E78] select-text"
                            />
                            <button
                              type="button"
                              aria-label="Eliminar paso del checklist"
                              data-testid={`step5-tip-delete-${idx}`}
                              onClick={() =>
                                setTipsDraft((prev) => prev.filter((_, i) => i !== idx))
                              }
                              className="min-h-[30px] min-w-[30px] inline-flex items-center justify-center rounded-lg text-[#7A3220] hover:bg-[#FAF0EC] transition-colors cursor-pointer shrink-0"
                            >
                              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          </div>
                          <input
                            type="text"
                            data-testid={`step5-tip-edit-body-${idx}`}
                            value={item.body}
                            onChange={(e) =>
                              setTipsDraft((prev) =>
                                prev.map((t, i) =>
                                  i === idx ? { ...t, body: e.target.value } : t
                                )
                              )
                            }
                            placeholder="Detalle o recordatorio..."
                            className="w-full min-h-[32px] rounded-lg border border-[#DFD8C8] bg-[#FAF8F4] px-2.5 text-xs text-[#4B514D] placeholder:text-[#A39E93] focus:outline-none focus:border-[#6B8E78] select-text"
                          />
                        </div>
                      );
                    })}

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          data-testid="step5-tips-add-btn"
                          onClick={() =>
                            setTipsDraft((prev) => [
                              ...prev,
                              {
                                id: `tip-${Date.now()}-${prev.length}`,
                                title: '',
                                body: '',
                                color:
                                  TIP_COLOR_PALETTE[prev.length % TIP_COLOR_PALETTE.length],
                              },
                            ])
                          }
                          className="min-h-[30px] inline-flex items-center gap-1 rounded-full border border-[#E2DDD2] bg-white hover:bg-[#EFECE4] px-2.5 text-[11px] font-medium text-[#4B514D] cursor-pointer whitespace-nowrap"
                        >
                          <Plus className="w-3 h-3" aria-hidden="true" />
                          <span>Agregar</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setTipsDraft(cloneDefaultPlanningTips())}
                          className="min-h-[30px] inline-flex items-center gap-1 rounded-full border border-[#E2DDD2] bg-white hover:bg-[#EFECE4] px-2.5 text-[11px] font-medium text-[#656C67] cursor-pointer whitespace-nowrap"
                        >
                          <RotateCcw className="w-3 h-3" aria-hidden="true" />
                          <span>Originales</span>
                        </button>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setEditingTips(false)}
                          className="min-h-[30px] rounded-full border border-[#E2DDD2] bg-white hover:bg-[#EFECE4] px-3 text-[11px] font-medium text-[#4B514D] cursor-pointer"
                        >
                          Cancelar
                        </button>
                        <button
                          type="button"
                          data-testid="step5-tips-save-btn"
                          disabled={
                            isSavingTips ||
                            !tipsDraft.some(
                              (item) => item.title.trim().length > 0 || item.body.trim().length > 0
                            )
                          }
                          onClick={handleSaveTipsDraft}
                          className="min-h-[30px] inline-flex items-center gap-1 rounded-full bg-[#6B8E78] hover:bg-[#587864] disabled:opacity-45 text-white px-3.5 text-[11px] font-medium cursor-pointer whitespace-nowrap"
                        >
                          <Check className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{isSavingTips ? 'Guardando...' : 'Guardar'}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <>
                    <ul className="space-y-1.5 text-xs sm:text-[13px] text-[#4B514D] leading-relaxed">
                      {effectiveTips.map((tip) => {
                        const checked = planningTipsCheckedIds.includes(tip.id);
                        return (
                          <li key={tip.id}>
                            <button
                              type="button"
                              role="checkbox"
                              aria-checked={checked}
                              data-testid={`step5-tip-check-${tip.id}`}
                              onClick={() => onTogglePlanningTip?.(tip.id)}
                              className={`w-full flex items-start gap-2.5 rounded-xl border px-2.5 py-2 text-left transition-colors cursor-pointer ${
                                checked
                                  ? 'bg-[#ECF2EE] border-[#C9D9CE] text-[#5C6660]'
                                  : 'bg-white border-[#EDE9DF] hover:bg-[#F4F1E9] text-[#4B514D]'
                              }`}
                            >
                              <span
                                className="mt-0.5 w-4 h-4 rounded-md border inline-flex items-center justify-center shrink-0 transition-colors"
                                style={{
                                  borderColor: tip.color,
                                  backgroundColor: checked ? tip.color : 'transparent',
                                }}
                                aria-hidden="true"
                              >
                                {checked ? (
                                  <Check className="w-3 h-3 text-white stroke-[2.5]" />
                                ) : null}
                              </span>
                              <span className={checked ? 'line-through opacity-75' : ''}>
                                {tip.title ? (
                                  <strong className="font-medium text-[#2D312E]">
                                    {tip.title}{' '}
                                  </strong>
                                ) : null}
                                {tip.body}
                              </span>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                    <p className="text-[11px] text-[#656C67] leading-relaxed">
                      {sheetsConfigured
                        ? 'Edítalos aquí con «Editar» o desde la pestaña «Tips» de Google Sheets (tras actualizar el script en Configuración → Google Sheets).'
                        : 'Usa «Editar» para personalizar este checklist. Se reinicia automáticamente cada día.'}
                    </p>
                  </>
                )}
              </div>

              {plannerSummary ? (
                <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                  {PLANNER_MODE_ORDER.map((modeKey) => {
                    const meta = PLANNER_MODE_META[modeKey];
                    const mins = getModeMinutesFromSummary(plannerSummary, modeKey);
                    return (
                      <span
                        key={modeKey}
                        title={meta.label}
                        className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 font-medium whitespace-nowrap ${
                          mins > 0
                            ? `${meta.rowClass} border-transparent ${meta.badgeTextClass}`
                            : 'bg-[#FAF8F4] border-[#EDE9DF] text-[#757C77]'
                        }`}
                      >
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ backgroundColor: meta.dotColor }}
                          aria-hidden="true"
                        />
                        <span>{meta.shortLabel}:</span>
                        <span className="font-mono tabular-nums">
                          {formatDurationEs(mins)}
                        </span>
                      </span>
                    );
                  })}
                </div>
              ) : null}

              <div className="space-y-2.5 pt-1 text-center">
                {onFocusPlanner ? (
                  <button
                    type="button"
                    onClick={onFocusPlanner}
                    className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 rounded-full border border-[#C9D9CE] bg-[#ECF2EE] hover:bg-[#DFEBE3] text-[#2F4A39] font-medium text-sm px-5 py-2.5 transition-colors cursor-pointer"
                  >
                    <CalendarClock className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Ir al horario y abrir Modos</span>
                  </button>
                ) : null}

                <button
                  type="button"
                  onClick={() => setPlanSubStep('goals')}
                  data-testid="step5-continue-to-goals"
                  className="w-full min-h-[52px] rounded-full bg-[#6B8E78] hover:bg-[#587864] text-white font-medium text-[15px] px-6 py-3 transition-colors cursor-pointer"
                >
                  Listo el horario · elegir metas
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
          ) : (
            <div className="space-y-5" data-testid="step5-goals-phase">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="space-y-1">
                  <p className="text-xs font-medium text-[#6B8E78] tracking-wide">
                    5b. Claridad para hoy
                  </p>
                  <h1
                    className="font-display text-2xl sm:text-[26px] font-medium text-[#2D312E] text-balance"
                    style={{ fontFamily: 'var(--font-display)' }}
                  >
                    Primero secundarios, luego tu meta principal
                  </h1>
                  <p className="text-sm text-[#656C67]">
                    Refleja lo secundario arriba para despejar la cabeza y elegir con calma tu única prioridad.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setPlanSubStep('schedule')}
                  className="inline-flex items-center gap-1 min-h-[34px] rounded-full border border-[#E2DDD2] bg-[#FAF8F4] hover:bg-[#EFECE4] px-3 text-[11px] font-medium text-[#4B514D] cursor-pointer whitespace-nowrap shrink-0"
                >
                  <ArrowLeft className="w-3 h-3 shrink-0" aria-hidden="true" />
                  <span>Horario</span>
                </button>
              </div>

              {/* Secondary goals reflected FIRST (synced live with top Daily Compass) */}
              <div className="rounded-2xl bg-[#FAF8F4] border border-[#EDE9DF] p-4 space-y-2.5">
                <p className="text-xs font-medium text-[#587864]">
                  Objetivos secundarios de hoy
                </p>
                <div className="space-y-2">
                  {([0, 1, 2] as const).map((idx) => (
                    <div key={secondaryGoals[idx].id}>
                      <label
                        htmlFor={`routine-secondary-${idx + 1}`}
                        className="sr-only"
                      >
                        Objetivo secundario {idx + 1}
                      </label>
                      <input
                        id={`routine-secondary-${idx + 1}`}
                        type="text"
                        value={secondaryGoals[idx].text}
                        onChange={(e) => onChangeSecondaryGoal(idx, e.target.value)}
                        placeholder={`Secundario ${idx + 1}`}
                        className="w-full min-h-[42px] rounded-xl border border-[#E5E1D8] bg-white px-3.5 py-2 text-sm text-[#2D312E] placeholder:text-[#A8A398] focus:border-[#6B8E78] focus:outline-none"
                      />
                    </div>
                  ))}
                </div>
              </div>

              {/* Big goal AFTER secondary goals */}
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
          )}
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
