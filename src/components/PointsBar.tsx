import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Minus,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Trophy,
  X,
} from 'lucide-react';
import { formatTime12Hour } from '../utils/anclaLogic';
import { PlannerEntries } from '../utils/dayPlanner';
import {
  DailyYesNoAnswer,
  GamificationBreakdown,
  GamificationRules,
  GamificationState,
  formatSignedPoints,
  getGamificationStatusLabel,
  getHourKeyFromMinutes,
  getPlannedTaskForHour,
  getSortedHourlyCheckIns,
  isCurrentHourCheckInPending,
  isPreCloseReminderActive,
} from '../utils/gamification';

interface PointsBarProps {
  state: GamificationState;
  breakdown: GamificationBreakdown;
  plannerEntries: PlannerEntries;
  minutesOfDay: number;
  onSaveHourlyCheckIn: (input: {
    hourKey: string;
    noise: boolean;
    monster: boolean;
    offPlan: boolean;
    plannedTaskText: string;
  }) => void;
  onAnswerEarlySleep?: (answer: DailyYesNoAnswer) => void;
  onAnswerPreClose?: (answer: DailyYesNoAnswer) => void;
  onUpdateRule: (key: keyof GamificationRules, value: number) => void;
  onUpdateDailyGoal: (dailyGoal: number) => void;
  onUpdatePreCloseHour: (hour: number) => void;
  onResetRules: () => void;
}

type OpenPanel = 'none' | 'hourly' | 'config';

const RULE_FIELDS: Array<{
  key: keyof GamificationRules;
  label: string;
  group: 'positive' | 'negative';
  min: number;
  max: number;
  unit: string;
}> = [
  { key: 'dailyObjective', label: 'Objetivo diario', group: 'positive', min: 0, max: 20, unit: 'c/u' },
  { key: 'secondaryGoal', label: 'Meta secundaria', group: 'positive', min: 0, max: 10, unit: 'c/u' },
  { key: 'habit', label: 'Hábito completado', group: 'positive', min: 0, max: 10, unit: 'c/u' },
  { key: 'pomodoro', label: 'Pomodoro terminado', group: 'positive', min: 0, max: 10, unit: 'c/u' },
  { key: 'pomodoroChecklist', label: 'Checklist de cierre', group: 'positive', min: 0, max: 10, unit: 'c/ciclo' },
  { key: 'noiseDistraction', label: 'Distraído en ruido', group: 'negative', min: -10, max: 0, unit: 'c/hora' },
  { key: 'monsterAffected', label: 'Mostrito afectó', group: 'negative', min: -10, max: 0, unit: 'c/hora' },
  { key: 'offPlan', label: 'Fuera de la lista', group: 'negative', min: -10, max: 0, unit: 'c/hora' },
  { key: 'lateSleep', label: 'Dormir temprano (Sí / No)', group: 'negative', min: -10, max: 0, unit: '± día' },
  { key: 'noPreClose', label: 'Pre-cierre antes de comer (Sí / No)', group: 'negative', min: -10, max: 0, unit: '± día' },
];

const PRE_CLOSE_HOUR_OPTIONS = Array.from({ length: 13 }, (_, idx) => 10 + idx);

export function PointsBar({
  state,
  breakdown,
  plannerEntries,
  minutesOfDay,
  onSaveHourlyCheckIn,
  onAnswerEarlySleep,
  onAnswerPreClose,
  onUpdateRule,
  onUpdateDailyGoal,
  onUpdatePreCloseHour,
  onResetRules,
}: PointsBarProps) {
  const currentHourKey = useMemo(
    () => getHourKeyFromMinutes(minutesOfDay),
    [minutesOfDay]
  );
  const currentHourPending = isCurrentHourCheckInPending(state.today, minutesOfDay);
  const preCloseReminderActive = isPreCloseReminderActive(
    state.today,
    minutesOfDay,
    state.preCloseHour
  );

  const [openPanel, setOpenPanel] = useState<OpenPanel>('none');
  const [selectedHourKey, setSelectedHourKey] = useState<string>(currentHourKey);
  const [draftNoise, setDraftNoise] = useState(false);
  const [draftMonster, setDraftMonster] = useState(false);
  const [draftOffPlan, setDraftOffPlan] = useState(false);

  const autoOpenedHourKeyRef = useRef<string | null>(null);

  // Sync draft toggles when switching selected hour or saved entry changes
  useEffect(() => {
    const existing = state.today.hourlyCheckIns[selectedHourKey];
    if (existing) {
      setDraftNoise(existing.noise);
      setDraftMonster(existing.monster);
      setDraftOffPlan(existing.offPlan);
    } else {
      setDraftNoise(false);
      setDraftMonster(false);
      setDraftOffPlan(false);
    }
  }, [selectedHourKey, state.today.hourlyCheckIns]);

  // Auto-open hourly check-in panel once per pending hour so user can deduct points right away
  useEffect(() => {
    if (currentHourPending && autoOpenedHourKeyRef.current !== currentHourKey) {
      autoOpenedHourKeyRef.current = currentHourKey;
      setSelectedHourKey(currentHourKey);
      setOpenPanel('hourly');
    }
  }, [currentHourPending, currentHourKey]);

  const plannedTaskText = useMemo(
    () => getPlannedTaskForHour(plannerEntries, minutesOfDay, selectedHourKey),
    [plannerEntries, minutesOfDay, selectedHourKey]
  );

  const sortedCheckIns = useMemo(
    () => getSortedHourlyCheckIns(state.today),
    [state.today]
  );

  const statusLabel = getGamificationStatusLabel(breakdown.total, state.dailyGoal);
  const isNegative = breakdown.total < 0;
  const isGoalHit = breakdown.total >= state.dailyGoal;
  const progressPct = isNegative
    ? Math.min(100, Math.round((Math.abs(breakdown.total) / Math.max(1, state.dailyGoal)) * 100))
    : Math.min(100, Math.round((breakdown.total / Math.max(1, state.dailyGoal)) * 100));

  const draftDelta =
    (draftNoise ? state.rules.noiseDistraction : 0) +
    (draftMonster ? state.rules.monsterAffected : 0) +
    (draftOffPlan ? state.rules.offPlan : 0);

  const shortCurrentHour = formatTime12Hour(currentHourKey);
  const formattedSelectedHour = formatTime12Hour(selectedHourKey);
  const existingSelected = Boolean(state.today.hourlyCheckIns[selectedHourKey]);

  const contributionParts: string[] = [];
  if (breakdown.dailyObjectivePoints > 0) {
    contributionParts.push(`Obj ${formatSignedPoints(breakdown.dailyObjectivePoints)}`);
  }
  if (breakdown.secondaryGoalsPoints > 0) {
    contributionParts.push(`Sec ${formatSignedPoints(breakdown.secondaryGoalsPoints)}`);
  }
  if (breakdown.habitsPoints > 0) {
    contributionParts.push(`Hábitos ${formatSignedPoints(breakdown.habitsPoints)}`);
  }
  if (breakdown.pomodorosPoints > 0) {
    contributionParts.push(`Pom ${formatSignedPoints(breakdown.pomodorosPoints)}`);
  }
  if (breakdown.checklistsPoints > 0) {
    contributionParts.push(`Cierre ${formatSignedPoints(breakdown.checklistsPoints)}`);
  }
  if (breakdown.lateSleepPoints !== 0) {
    contributionParts.push(`Sueño ${formatSignedPoints(breakdown.lateSleepPoints)}`);
  }
  if (breakdown.noPreClosePoints !== 0) {
    contributionParts.push(`Pre-cierre ${formatSignedPoints(breakdown.noPreClosePoints)}`);
  }
  const hourlyNegative =
    breakdown.noisePoints + breakdown.monsterPoints + breakdown.offPlanPoints;
  if (hourlyNegative < 0) {
    contributionParts.push(`Restas ${formatSignedPoints(hourlyNegative)}`);
  }

  const handleTogglePanel = (target: OpenPanel) => {
    setOpenPanel((prev) => {
      if (prev === target) return 'none';
      if (target === 'hourly') {
        setSelectedHourKey(currentHourKey);
      }
      return target;
    });
  };

  const handleSaveHour = () => {
    onSaveHourlyCheckIn({
      hourKey: selectedHourKey,
      noise: draftNoise,
      monster: draftMonster,
      offPlan: draftOffPlan,
      plannedTaskText,
    });
    if (selectedHourKey === currentHourKey) {
      setOpenPanel('none');
    }
  };

  return (
    <section
      aria-label="Puntaje diario y revisión por hora"
      className="rounded-3xl border border-[#E7E3DA] bg-white px-3.5 py-2.5 sm:px-4 shadow-[0_2px_12px_rgba(45,49,46,0.03)]"
    >
      <div className="flex flex-wrap items-center gap-2 sm:gap-3">
        <div className="flex min-w-0 items-center gap-2 sm:flex-1">
          <span
            className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
              isNegative
                ? 'bg-[#FBEAEA] text-[#9B2C2C]'
                : isGoalHit
                  ? 'bg-[#E4F4E7] text-[#2F4A39]'
                  : 'bg-[#ECF2EE] text-[#2F4A39]'
            }`}
          >
            {isNegative ? (
              <AlertCircle className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Trophy className="h-4 w-4" aria-hidden="true" />
            )}
          </span>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
              <span
                className={`font-mono text-sm font-semibold tabular-nums sm:text-[15px] ${
                  isNegative ? 'text-[#9B2C2C]' : 'text-[#2D312E]'
                }`}
                data-testid="points-score"
              >
                {breakdown.total}
                <span className="font-normal text-[#656C67]"> / {state.dailyGoal} pts</span>
              </span>
              <span
                className={`rounded-md px-1.5 py-0.5 text-[11px] font-medium ${
                  isNegative
                    ? 'bg-[#FBEAEA] text-[#7A1F1F]'
                    : isGoalHit
                      ? 'bg-[#E4F4E7] text-[#224A2E]'
                      : 'bg-[#EDE9DF] text-[#4B514D]'
                }`}
              >
                {statusLabel}
              </span>
              {contributionParts.length > 0 && (
                <span className="hidden truncate text-[11px] text-[#656C67] lg:inline">
                  {contributionParts.join(' · ')}
                </span>
              )}
            </div>

            <div
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={state.dailyGoal}
              aria-valuenow={Math.max(0, Math.min(state.dailyGoal, breakdown.total))}
              aria-label={`Progreso de puntos diarios: ${breakdown.total} de ${state.dailyGoal}`}
              className="mt-1 hidden h-1.5 w-full overflow-hidden rounded-full bg-[#EDE9DF] md:block"
            >
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  isNegative
                    ? 'bg-[#D14B4B]'
                    : isGoalHit
                      ? 'bg-[#4E8C5E]'
                      : 'bg-[#6B8E78]'
                }`}
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
        </div>

        <div className="flex w-full shrink-0 items-center justify-between gap-1.5 sm:ml-auto sm:w-auto sm:justify-start">
          <button
            type="button"
            onClick={() => handleTogglePanel('hourly')}
            aria-expanded={openPanel === 'hourly'}
            className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors sm:px-3 ${
              currentHourPending
                ? 'border-[#E5A3A3] bg-[#FBEAEA] text-[#7A1F1F] hover:bg-[#F5DADA]'
                : 'border-[#C4DCCB] bg-[#ECF2EE] text-[#2F4A39] hover:bg-[#DFECE3]'
            }`}
          >
            {currentHourPending ? (
              <>
                <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Revisar {shortCurrentHour}</span>
              </>
            ) : (
              <>
                <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>
                  {shortCurrentHour}
                  <span className="hidden sm:inline"> lista</span>
                </span>
              </>
            )}
            {openPanel === 'hourly' ? (
              <ChevronUp className="h-3 w-3 shrink-0" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-3 w-3 shrink-0" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            onClick={() => handleTogglePanel('config')}
            aria-expanded={openPanel === 'config'}
            className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors sm:px-3 ${
              openPanel === 'config'
                ? 'border-[#6B8E78] bg-[#ECF2EE] text-[#2F4A39]'
                : 'border-[#E2DDD2] bg-[#FAF8F4] text-[#4B514D] hover:bg-[#EDE9DF]'
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Puntos</span>
          </button>
        </div>
      </div>

      {/* Mobile progress bar underneath to avoid crowding the top row */}
      <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#EDE9DF] md:hidden">
        <div
          className={`h-full rounded-full transition-all duration-300 ${
            isNegative ? 'bg-[#D14B4B]' : isGoalHit ? 'bg-[#4E8C5E]' : 'bg-[#6B8E78]'
          }`}
          style={{ width: `${progressPct}%` }}
        />
      </div>

      {contributionParts.length > 0 && (
        <p className="mt-1.5 text-[11px] text-[#656C67] lg:hidden">
          {contributionParts.join(' · ')}
        </p>
      )}

      {/* Pre-close prompt: hidden before preCloseHour (default 1:00 PM) and disappears once answered until next day */}
      {preCloseReminderActive && onAnswerPreClose && (
        <div
          data-testid="preclose-prompt-bar"
          className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E7E3DA] bg-[#FAF8F4] px-3 py-2"
        >
          <span className="text-xs font-medium text-[#2D312E]">
            ¿Hiciste pre-cierre antes de comer?
          </span>
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              data-testid="preclose-yes-btn"
              onClick={() => onAnswerPreClose('yes')}
              className="inline-flex items-center gap-1 rounded-lg border border-[#C4DCCB] bg-[#ECF2EE] px-2.5 py-1 text-xs font-semibold text-[#2F4A39] hover:bg-[#DFECE3] cursor-pointer whitespace-nowrap"
            >
              <span>Sí</span>
              <span className="font-mono tabular-nums">+{Math.abs(state.rules.noPreClose)}</span>
            </button>
            <button
              type="button"
              data-testid="preclose-no-btn"
              onClick={() => onAnswerPreClose('no')}
              className="inline-flex items-center gap-1 rounded-lg border border-[#E5A3A3] bg-[#FBEAEA] px-2.5 py-1 text-xs font-semibold text-[#7A1F1F] hover:bg-[#F5DADA] cursor-pointer whitespace-nowrap"
            >
              <span>No</span>
              <span className="font-mono tabular-nums">{state.rules.noPreClose}</span>
            </button>
          </div>
        </div>
      )}

      {/* Hourly check-in panel */}
      {openPanel === 'hourly' && (
        <div
          className="mt-3 rounded-xl border border-[#E7E3DA] bg-[#FAF8F4] p-3 sm:p-4"
          data-testid="hourly-checkin-panel"
        >
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-semibold text-[#2D312E]">
                  Revisión de las {formattedSelectedHour}
                </h3>
                {currentHourPending && selectedHourKey === currentHourKey && (
                  <span className="rounded-md bg-[#FBEAEA] px-1.5 py-0.5 text-[10px] font-medium text-[#7A1F1F]">
                    Pendiente
                  </span>
                )}
                {existingSelected && (
                  <span className="rounded-md bg-[#ECF2EE] px-1.5 py-0.5 text-[10px] font-medium text-[#2F4A39]">
                    Guardada
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-xs text-[#656C67]">
                {plannedTaskText ? (
                  <>
                    En tu planeador:{' '}
                    <span className="font-medium text-[#2D312E]">{plannedTaskText}</span>
                  </>
                ) : (
                  'Sin tarea anotada en el planeador para esta hora.'
                )}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setOpenPanel('none')}
              aria-label="Cerrar revisión de hora"
              className="rounded-lg p-1 text-[#656C67] hover:bg-[#EDE9DF] hover:text-[#2D312E]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
            <button
              type="button"
              onClick={() => setDraftNoise((v) => !v)}
              aria-pressed={draftNoise}
              className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left text-xs font-medium transition-colors ${
                draftNoise
                  ? 'border-[#E5A3A3] bg-[#FBEAEA] text-[#7A1F1F]'
                  : 'border-[#E2DDD2] bg-white text-[#4B514D] hover:bg-[#EDE9DF]'
              }`}
            >
              <span>Me distraje en ruido</span>
              <span className="font-mono text-[11px] tabular-nums">
                {formatSignedPoints(state.rules.noiseDistraction)}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setDraftMonster((v) => !v)}
              aria-pressed={draftMonster}
              className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left text-xs font-medium transition-colors ${
                draftMonster
                  ? 'border-[#E5A3A3] bg-[#FBEAEA] text-[#7A1F1F]'
                  : 'border-[#E2DDD2] bg-white text-[#4B514D] hover:bg-[#EDE9DF]'
              }`}
            >
              <span>Algún mostrito me afectó</span>
              <span className="font-mono text-[11px] tabular-nums">
                {formatSignedPoints(state.rules.monsterAffected)}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setDraftOffPlan((v) => !v)}
              aria-pressed={draftOffPlan}
              className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left text-xs font-medium transition-colors ${
                draftOffPlan
                  ? 'border-[#E5A3A3] bg-[#FBEAEA] text-[#7A1F1F]'
                  : 'border-[#E2DDD2] bg-white text-[#4B514D] hover:bg-[#EDE9DF]'
              }`}
            >
              <span>No hice lo que decía la lista</span>
              <span className="font-mono text-[11px] tabular-nums">
                {formatSignedPoints(state.rules.offPlan)}
              </span>
            </button>
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs text-[#656C67]">
              Impacto de esta hora:{' '}
              <strong
                className={`font-mono tabular-nums ${
                  draftDelta < 0 ? 'text-[#9B2C2C]' : 'text-[#2F4A39]'
                }`}
              >
                {draftDelta === 0 ? '0 pts' : `${formatSignedPoints(draftDelta)} pts`}
              </strong>
            </span>

            <div className="flex items-center gap-2">
              {selectedHourKey !== currentHourKey && (
                <button
                  type="button"
                  onClick={() => setSelectedHourKey(currentHourKey)}
                  className="rounded-lg border border-[#E2DDD2] bg-white px-2.5 py-1.5 text-xs font-medium text-[#4B514D] hover:bg-[#EDE9DF]"
                >
                  Ir a hora actual
                </button>
              )}
              <button
                type="button"
                onClick={handleSaveHour}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#6B8E78] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#5B7C67]"
              >
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                Guardar esta hora
              </button>
            </div>
          </div>

          {/* Saved hours strip */}
          {sortedCheckIns.length > 0 && (
            <div className="mt-3 border-t border-[#E7E3DA] pt-2.5">
              <p className="mb-1.5 text-[11px] font-medium text-[#656C67]">Horas de hoy</p>
              <div className="flex flex-wrap gap-1.5">
                {sortedCheckIns.map((item) => {
                  const itemDelta =
                    (item.noise ? state.rules.noiseDistraction : 0) +
                    (item.monster ? state.rules.monsterAffected : 0) +
                    (item.offPlan ? state.rules.offPlan : 0);
                  const active = item.hourKey === selectedHourKey;
                  return (
                    <button
                      key={item.hourKey}
                      type="button"
                      onClick={() => setSelectedHourKey(item.hourKey)}
                      className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium transition-colors ${
                        active
                          ? 'border-[#6B8E78] bg-[#ECF2EE] text-[#2F4A39]'
                          : itemDelta < 0
                            ? 'border-[#E5A3A3] bg-[#FBEAEA] text-[#7A1F1F]'
                            : 'border-[#E2DDD2] bg-white text-[#4B514D] hover:bg-[#EDE9DF]'
                      }`}
                    >
                      <span>{formatTime12Hour(item.hourKey)}</span>
                      <span className="font-mono tabular-nums">
                        {itemDelta === 0 ? '0' : formatSignedPoints(itemDelta)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Rules & daily goal configuration panel */}
      {openPanel === 'config' && (
        <div
          className="mt-3 rounded-xl border border-[#E7E3DA] bg-[#FAF8F4] p-3 sm:p-4"
          data-testid="points-config-panel"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-[#2D312E]">
                Configuración de puntos
              </h3>
              <p className="text-xs text-[#656C67]">
                Ajusta tu meta diaria y el peso de cada hábito o distracción.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onResetRules}
                className="inline-flex items-center gap-1 rounded-lg border border-[#E2DDD2] bg-white px-2.5 py-1.5 text-xs font-medium text-[#4B514D] hover:bg-[#EDE9DF]"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Restaurar valores
              </button>
              <button
                type="button"
                onClick={() => setOpenPanel('none')}
                aria-label="Cerrar configuración de puntos"
                className="rounded-lg p-1 text-[#656C67] hover:bg-[#EDE9DF] hover:text-[#2D312E]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="flex items-center justify-between gap-2 rounded-lg border border-[#E2DDD2] bg-white px-3 py-2">
              <span className="text-xs font-medium text-[#2D312E]">Meta diaria</span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  aria-label="Disminuir meta diaria"
                  onClick={() => onUpdateDailyGoal(state.dailyGoal - 1)}
                  className="inline-flex h-6 w-6 items-center justify-center rounded border border-[#E2DDD2] text-[#4B514D] hover:bg-[#EDE9DF]"
                >
                  <Minus className="h-3 w-3" aria-hidden="true" />
                </button>
                <input
                  type="number"
                  min={1}
                  max={200}
                  value={state.dailyGoal}
                  aria-label="Meta diaria de puntos"
                  onChange={(e) => onUpdateDailyGoal(Number(e.target.value))}
                  className="w-12 rounded border border-[#E2DDD2] bg-[#FAF8F4] px-1 py-0.5 text-center font-mono text-xs tabular-nums text-[#2D312E]"
                />
                <button
                  type="button"
                  aria-label="Aumentar meta diaria"
                  onClick={() => onUpdateDailyGoal(state.dailyGoal + 1)}
                  className="inline-flex h-6 w-6 items-center justify-center rounded border border-[#E2DDD2] text-[#4B514D] hover:bg-[#EDE9DF]"
                >
                  <Plus className="h-3 w-3" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 rounded-lg border border-[#E2DDD2] bg-white px-3 py-2">
              <label
                htmlFor="gamification-preclose-hour"
                className="text-xs font-medium text-[#2D312E]"
              >
                Hora de comida (pre-cierre)
              </label>
              <select
                id="gamification-preclose-hour"
                value={state.preCloseHour}
                onChange={(e) => onUpdatePreCloseHour(Number(e.target.value))}
                className="rounded border border-[#E2DDD2] bg-[#FAF8F4] px-2 py-1 text-xs text-[#2D312E]"
              >
                {PRE_CLOSE_HOUR_OPTIONS.map((hour) => (
                  <option key={hour} value={hour}>
                    {formatTime12Hour(`${String(hour).padStart(2, '0')}:00`)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Transparent breakdown of today */}
          <div className="mt-3 rounded-lg border border-[#E7E3DA] bg-white p-2.5 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-medium text-[#2D312E]">Desglose de hoy</span>
              <div className="flex items-center gap-3 font-mono tabular-nums">
                <span className="text-[#2F4A39]">
                  +{breakdown.positiveTotal}
                </span>
                <span className="text-[#9B2C2C]">
                  {breakdown.negativeTotal === 0 ? '0' : breakdown.negativeTotal}
                </span>
                <span className="font-semibold text-[#2D312E]">
                  = {breakdown.total} pts
                </span>
              </div>
            </div>
            <p className="mt-1 text-[11px] text-[#656C67]">
              Hábitos ({breakdown.habitsCount}): {breakdown.priorityHabitsDone} fund. ·{' '}
              {breakdown.hourlyHabitsDone} hora · {breakdown.columnHabitsDone} col.
              {' · '}Pomodoros: {breakdown.pomodorosCount}
              {' · '}Cierres: {breakdown.checklistsCount}
              {' · '}Horas revisadas: {breakdown.hoursCheckedCount}
            </p>
            {(state.today.earlySleepAnswer !== null ||
              state.today.preCloseAnswer !== null) && (
              <div className="mt-2 flex flex-wrap items-center gap-3 border-t border-[#EDE9DF] pt-2 text-[11px] text-[#656C67]">
                {state.today.earlySleepAnswer !== null && (
                  <span className="inline-flex items-center gap-1.5">
                    <span>
                      Dormir temprano:{' '}
                      <strong className="text-[#2D312E]">
                        {state.today.earlySleepAnswer === 'yes' ? 'Sí' : 'No'}
                      </strong>{' '}
                      ({formatSignedPoints(breakdown.lateSleepPoints)})
                    </span>
                    {onAnswerEarlySleep && (
                      <button
                        type="button"
                        onClick={() => onAnswerEarlySleep(null)}
                        className="underline hover:text-[#2D312E] cursor-pointer"
                      >
                        cambiar
                      </button>
                    )}
                  </span>
                )}
                {state.today.preCloseAnswer !== null && (
                  <span className="inline-flex items-center gap-1.5">
                    <span>
                      Pre-cierre:{' '}
                      <strong className="text-[#2D312E]">
                        {state.today.preCloseAnswer === 'yes' ? 'Sí' : 'No'}
                      </strong>{' '}
                      ({formatSignedPoints(breakdown.noPreClosePoints)})
                    </span>
                    {onAnswerPreClose && (
                      <button
                        type="button"
                        onClick={() => onAnswerPreClose(null)}
                        className="underline hover:text-[#2D312E] cursor-pointer"
                      >
                        cambiar
                      </button>
                    )}
                  </span>
                )}
              </div>
            )}
          </div>

          {/* 10 rule steppers */}
          <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
            {RULE_FIELDS.map((field) => {
              const value = state.rules[field.key];
              return (
                <div
                  key={field.key}
                  className="flex items-center justify-between gap-2 rounded-lg border border-[#E2DDD2] bg-white px-3 py-2"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-medium text-[#2D312E]">
                      {field.label}
                    </p>
                    <p className="text-[10px] text-[#656C67]">{field.unit}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      aria-label={`Restar valor de ${field.label}`}
                      onClick={() => onUpdateRule(field.key, value - 1)}
                      className="inline-flex h-6 w-6 items-center justify-center rounded border border-[#E2DDD2] text-[#4B514D] hover:bg-[#EDE9DF]"
                    >
                      <Minus className="h-3 w-3" aria-hidden="true" />
                    </button>
                    <input
                      type="number"
                      min={field.min}
                      max={field.max}
                      value={value}
                      aria-label={`Puntos por ${field.label}`}
                      onChange={(e) => onUpdateRule(field.key, Number(e.target.value))}
                      className={`w-11 rounded border border-[#E2DDD2] bg-[#FAF8F4] px-1 py-0.5 text-center font-mono text-xs tabular-nums ${
                        field.group === 'negative' && value < 0
                          ? 'text-[#9B2C2C]'
                          : 'text-[#2D312E]'
                      }`}
                    />
                    <button
                      type="button"
                      aria-label={`Sumar valor de ${field.label}`}
                      onClick={() => onUpdateRule(field.key, value + 1)}
                      className="inline-flex h-6 w-6 items-center justify-center rounded border border-[#E2DDD2] text-[#4B514D] hover:bg-[#EDE9DF]"
                    >
                      <Plus className="h-3 w-3" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
