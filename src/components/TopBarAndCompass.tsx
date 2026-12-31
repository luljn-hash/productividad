import { ReactNode, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Download,
  ExternalLink,
  Eye,
  FileSpreadsheet,
  LifeBuoy,
  Moon,
  PictureInPicture2,
  Settings,
  Sun,
  Sunset,
  X,
} from 'lucide-react';
import {
  DailyCompass,
  RoutineStep,
  formatDurationHMS,
  formatTime12Hour,
} from '../utils/anclaLogic';
import { EVENING_REMINDER_MESSAGE } from '../utils/dayPlanner';
import { HourlyHabit, PriorityHabit } from '../utils/habitsAndExport';
import { formatPresenceDuration } from '../utils/presenceTracker';
import { isValidGoogleSheetUrl } from '../utils/sheetsSync';
import { ActiveHabitsStrip, HabitListTab } from './ActiveHabitsStrip';
import { PWAInstallButton } from './PWAInstallButton';

interface TopBarAndCompassProps {
  currentStep: RoutineStep;
  fastingActive: boolean;
  fastingTargetTimeHHMM: string;
  fastingRemainingSeconds: number;
  onStopFasting: () => void;
  compass: DailyCompass;
  onChangeObjective: (value: string) => void;
  onToggleObjectiveDone: () => void;
  onChangeSecondaryGoal: (id: string, value: string) => void;
  onToggleSecondaryDone: (id: string) => void;
  priorityActive: {
    habit: PriorityHabit | null;
    doneCount: number;
    totalCount: number;
    allDone: boolean;
  };
  hourlyActive: {
    habit: HourlyHabit | null;
    doneCount: number;
    totalCount: number;
    allDone: boolean;
  };
  onTogglePriorityHabit: (id: string) => void;
  onToggleHourlyHabit: (id: string) => void;
  onOpenHabitsModal: (tab: HabitListTab) => void;
  onFinishDayAndExport: () => void;
  pendingExportDateKey: string | null;
  onDownloadPendingExport: () => void;
  onDismissPendingExport: () => void;
  isPipOpen: boolean;
  onToggleFloating: () => void;
  showEveningReminder: boolean;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onOpenSettings: () => void;
  onExportFullSheet: () => void;
  onOpenEmergency: () => void;
  onOpenPresence: () => void;
  presenceRunning?: boolean;
  presenceElapsedSeconds?: number;
  sheetUrl?: string;
  desktopNav?: ReactNode;
}

export function TopBarAndCompass({
  currentStep,
  fastingActive,
  fastingTargetTimeHHMM,
  fastingRemainingSeconds,
  onStopFasting,
  compass,
  onChangeObjective,
  onToggleObjectiveDone,
  onChangeSecondaryGoal,
  onToggleSecondaryDone,
  priorityActive,
  hourlyActive,
  onTogglePriorityHabit,
  onToggleHourlyHabit,
  onOpenHabitsModal,
  onFinishDayAndExport,
  pendingExportDateKey,
  onDownloadPendingExport,
  onDismissPendingExport,
  isPipOpen,
  onToggleFloating,
  showEveningReminder,
  theme,
  onToggleTheme,
  onOpenSettings,
  onExportFullSheet,
  onOpenEmergency,
  onOpenPresence,
  presenceRunning = false,
  presenceElapsedSeconds = 0,
  sheetUrl,
  desktopNav,
}: TopBarAndCompassProps) {
  const showProgressDots = currentStep >= 1 && currentStep <= 5;
  const [secondaryOpenMobile, setSecondaryOpenMobile] = useState(false);
  const secondaryDoneCount = compass.secondaryGoals.filter((g) => g.done).length;
  const secondaryFilledCount = compass.secondaryGoals.filter((g) => g.text.trim().length > 0).length;

  const fastingPill = fastingActive ? (
    <div
      className="flex items-center justify-between sm:justify-start gap-2 rounded-full bg-[#ECF2EE] border border-[#C9D9CE] px-3 py-1 sm:px-3.5 sm:py-1.5 text-xs text-[#2D312E]"
      data-testid="fasting-top-pill"
    >
      <span className="flex items-center gap-2 min-w-0">
        <Clock className="w-3.5 h-3.5 text-[#587864] shrink-0" aria-hidden="true" />
        <span className="font-medium truncate">
          {fastingRemainingSeconds > 0 ? (
            <>
              Ayuno ·{' '}
              <span className="font-mono tabular-nums">
                {formatDurationHMS(fastingRemainingSeconds)}
              </span>{' '}
              <span className="text-[#656C67]">
                (hasta {formatTime12Hour(fastingTargetTimeHHMM)})
              </span>
            </>
          ) : (
            <>
              Ventana cumplida ({formatTime12Hour(fastingTargetTimeHHMM)})
            </>
          )}
        </span>
      </span>
      <button
        type="button"
        onClick={onStopFasting}
        className="ml-1 text-[11px] text-[#656C67] hover:text-[#2D312E] underline underline-offset-2 whitespace-nowrap cursor-pointer shrink-0"
        aria-label="Finalizar seguimiento de ayuno"
      >
        Cerrar
      </button>
    </div>
  ) : null;

  return (
    <header className="w-full max-w-6xl mx-auto px-3.5 sm:px-6 pt-3 pb-2 sm:pt-5 sm:pb-3 space-y-2.5 sm:space-y-4">
      <div className="flex items-center justify-between gap-1.5 sm:gap-3">
        <div className="flex items-center gap-2 sm:gap-4 min-w-0">
          <span
            className="font-display text-base sm:text-2xl font-medium tracking-tight text-[#2D312E] whitespace-nowrap"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            ANCLA
          </span>
          {showProgressDots ? (
            <div
              className="flex items-center gap-1 sm:gap-2"
              role="progressbar"
              aria-valuemin={1}
              aria-valuemax={5}
              aria-valuenow={currentStep}
              aria-label={`Paso ${currentStep} de 5`}
              data-testid="step-progress-dots"
            >
              {[1, 2, 3, 4, 5].map((dotStep) => {
                const isDone = dotStep < currentStep;
                const isActive = dotStep === currentStep;
                return (
                  <span
                    key={dotStep}
                    className={`block rounded-full transition-all duration-300 ${
                      isActive
                        ? 'w-3.5 sm:w-5 h-1.5 sm:h-2 bg-[#6B8E78]'
                        : isDone
                          ? 'w-1.5 sm:w-2 h-1.5 sm:h-2 bg-[#6B8E78]/60'
                          : 'w-1.5 sm:w-2 h-1.5 sm:h-2 bg-[#DDD8CE]'
                    }`}
                  />
                );
              })}
            </div>
          ) : null}
        </div>

        <div className="flex items-center gap-1 sm:gap-2 shrink-0">
          <div className="hidden md:block">{fastingPill}</div>

          <button
            type="button"
            onClick={onOpenEmergency}
            data-testid="emergency-regulation-btn"
            aria-label="Checklist de emergencia para regularme"
            title="Pausa de emergencia: checklist para regularme"
            className="min-h-[34px] min-w-[34px] sm:min-h-[38px] sm:min-w-0 inline-flex items-center justify-center gap-1.5 rounded-full border border-[#E4C2B7] bg-[#FAF0EC] hover:bg-[#F3E2DB] px-0 sm:px-3 py-1.5 text-xs font-semibold text-[#9A422B] transition-colors cursor-pointer whitespace-nowrap shrink-0 touch-manipulation"
          >
            <LifeBuoy className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">Regularme</span>
          </button>

          <button
            type="button"
            onClick={onOpenPresence}
            data-testid="presence-counter-btn"
            aria-label={
              presenceRunning
                ? `Contador de presencia activo: ${formatPresenceDuration(presenceElapsedSeconds)}`
                : 'Abrir contador de presencia'
            }
            title="Contador de presencia (ver la pared)"
            className={`relative min-h-[34px] min-w-[34px] sm:min-h-[38px] sm:min-w-0 inline-flex items-center justify-center gap-1.5 rounded-full border px-0 sm:px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 touch-manipulation ${
              presenceRunning
                ? 'border-[#6B8E78] bg-[#6B8E78] hover:bg-[#587864] text-white'
                : 'border-[#C9D9CE] bg-[#ECF2EE] hover:bg-[#DFEBE3] text-[#2F4A39]'
            }`}
          >
            <Eye className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">
              {presenceRunning
                ? formatPresenceDuration(presenceElapsedSeconds)
                : 'Presencia'}
            </span>
            {presenceRunning ? (
              <span
                aria-hidden="true"
                className="sm:hidden absolute top-0.5 right-0.5 w-2 h-2 rounded-full bg-white ring-2 ring-[#6B8E78] animate-pulse"
              />
            ) : null}
          </button>

          <PWAInstallButton />

          {sheetUrl && isValidGoogleSheetUrl(sheetUrl) ? (
            <a
              href={sheetUrl}
              target="_blank"
              rel="noopener noreferrer"
              data-testid="open-sheets-topbar-link"
              aria-label="Abrir tu hoja de Google Sheets"
              title="Abrir tu hoja de Google Sheets"
              className="min-h-[34px] min-w-[34px] sm:min-h-[38px] sm:min-w-0 inline-flex items-center justify-center gap-1.5 rounded-full border border-[#C9D9CE] bg-[#ECF2EE] hover:bg-[#DFEBE3] px-0 sm:px-3 py-1.5 text-xs font-medium text-[#2F4A39] transition-colors whitespace-nowrap shrink-0"
            >
              <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">Sheets</span>
            </a>
          ) : null}

          <button
            type="button"
            onClick={onExportFullSheet}
            data-testid="export-full-sheet-topbar-btn"
            aria-label="Exportar todo el Sheet (.xls)"
            title="Exportar todo el Sheet con todas las pestañas (.xls)"
            className="min-h-[34px] min-w-[34px] sm:min-h-[38px] sm:min-w-0 inline-flex items-center justify-center gap-1.5 rounded-full border border-[#C9D9CE] bg-[#ECF2EE] hover:bg-[#DFEBE3] px-0 sm:px-3 py-1.5 text-xs font-medium text-[#2F4A39] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">Exportar Sheet</span>
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            data-testid="open-settings-btn"
            aria-label="Configuración y Google Sheets"
            title="Configuración y Google Sheets"
            className="min-h-[34px] min-w-[34px] sm:min-h-[38px] sm:min-w-[38px] inline-flex items-center justify-center rounded-full border border-[#E5E1D8] bg-white hover:bg-[#FAF8F4] text-[#4B514D] transition-colors cursor-pointer shrink-0"
          >
            <Settings className="w-4 h-4 text-[#587864]" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-pressed={theme === 'dark'}
            aria-label={
              theme === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'
            }
            title={theme === 'dark' ? 'Modo claro' : 'Modo oscuro'}
            className="min-h-[34px] min-w-[34px] sm:min-h-[38px] sm:min-w-[38px] inline-flex items-center justify-center rounded-full border border-[#E5E1D8] bg-white hover:bg-[#FAF8F4] text-[#4B514D] transition-colors cursor-pointer shrink-0"
          >
            {theme === 'dark' ? (
              <Sun className="w-4 h-4 text-[#9AC0A8]" aria-hidden="true" />
            ) : (
              <Moon className="w-4 h-4 text-[#587864]" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            onClick={onToggleFloating}
            aria-pressed={isPipOpen}
            className={`hidden md:inline-flex min-h-[38px] items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
              isPipOpen
                ? 'border-[#C9D9CE] bg-[#ECF2EE] text-[#2F4A39]'
                : 'border-[#E5E1D8] bg-white hover:bg-[#FAF8F4] text-[#4B514D]'
            }`}
          >
            <PictureInPicture2 className="w-3.5 h-3.5 text-[#587864]" aria-hidden="true" />
            <span>{isPipOpen ? 'En ventana' : 'Flotar'}</span>
          </button>

          <button
            type="button"
            onClick={onFinishDayAndExport}
            aria-label="Cerrar día y descargar resumen"
            title="Cerrar día y descargar resumen"
            className="min-h-[34px] min-w-[34px] sm:min-h-[38px] sm:min-w-0 inline-flex items-center justify-center gap-1.5 rounded-full border border-[#E5E1D8] bg-white hover:bg-[#FAF8F4] px-0 sm:px-3 py-1.5 text-xs font-medium text-[#4B514D] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5 text-[#587864] shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">Cerrar día</span>
          </button>
        </div>
      </div>

      {fastingPill ? <div className="md:hidden">{fastingPill}</div> : null}

      {desktopNav}

      {pendingExportDateKey ? (
        <div
          role="status"
          data-testid="pending-export-banner"
          className="rounded-xl bg-[#ECF2EE]/80 border border-[#C9D9CE] px-3 py-1.5 flex flex-wrap items-center justify-between gap-2 text-[11.5px] text-[#2D312E]"
        >
          <span className="text-[#4B514D]">
            Resumen anterior guardado ({pendingExportDateKey})
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onDownloadPendingExport}
              className="min-h-[28px] inline-flex items-center gap-1 rounded-full bg-[#6B8E78] hover:bg-[#587864] text-white font-medium px-2.5 py-0.5 text-[11px] cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3 h-3" aria-hidden="true" />
              <span>Descargar</span>
            </button>
            <button
              type="button"
              onClick={onDismissPendingExport}
              aria-label="Ocultar aviso de resumen anterior"
              title="Ocultar"
              className="min-h-[28px] min-w-[28px] inline-flex items-center justify-center rounded-full text-[#656C67] hover:text-[#2D312E] hover:bg-black/5 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      ) : null}

      {showEveningReminder ? (
        <div
          role="note"
          data-testid="evening-reminder-banner"
          className="rounded-2xl bg-[#F2EFE7] border border-[#DFD8C8] px-4 py-2.5 flex items-center gap-2.5 text-sm text-[#2D312E]"
        >
          <Sunset className="w-4 h-4 text-[#7C6A54] shrink-0" aria-hidden="true" />
          <span className="font-medium leading-snug">
            {EVENING_REMINDER_MESSAGE}
          </span>
        </div>
      ) : null}

      <section
        aria-label="Objetivo diario y objetivos secundarios"
        className="bg-white rounded-2xl sm:rounded-3xl border border-[#E7E3DA] px-3.5 py-2.5 sm:px-5 sm:py-4 shadow-[0_2px_14px_rgba(45,49,46,0.03)]"
      >
        <div className="flex items-center gap-2.5 sm:gap-3">
          <button
            type="button"
            onClick={onToggleObjectiveDone}
            aria-pressed={compass.objectiveDone}
            aria-label={
              compass.objectiveDone
                ? 'Marcar objetivo diario como pendiente'
                : 'Marcar objetivo diario como completado'
            }
            className={`min-h-[38px] min-w-[38px] sm:min-h-[44px] sm:min-w-[44px] -ml-1.5 flex items-center justify-center rounded-full transition-colors cursor-pointer shrink-0 ${
              compass.objectiveDone ? 'text-[#587864]' : 'text-[#A8A398] hover:text-[#6B8E78]'
            }`}
          >
            <span
              className={`w-6 h-6 rounded-full border flex items-center justify-center transition-colors ${
                compass.objectiveDone
                  ? 'bg-[#6B8E78] border-[#6B8E78] text-white'
                  : 'border-[#CFCAC0] bg-[#FAF8F4]'
              }`}
            >
              {compass.objectiveDone ? <Check className="w-3.5 h-3.5" strokeWidth={2.5} /> : null}
            </span>
          </button>

          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="daily-objective-input"
                className="block text-[11px] font-medium text-[#6B8E78] tracking-wide"
              >
                Objetivo diario
              </label>
              <button
                type="button"
                data-testid="toggle-secondary-goals-mobile"
                aria-expanded={secondaryOpenMobile}
                onClick={() => setSecondaryOpenMobile((prev) => !prev)}
                className="sm:hidden inline-flex items-center gap-1 rounded-full bg-[#FAF8F4] border border-[#E5E1D8] px-2 py-0.5 text-[10.5px] font-medium text-[#4B514D] cursor-pointer whitespace-nowrap shrink-0"
              >
                <span>
                  Secundarios · {secondaryDoneCount}/{compass.secondaryGoals.length}
                  {secondaryFilledCount > 0 && !secondaryOpenMobile ? '' : ''}
                </span>
                {secondaryOpenMobile ? (
                  <ChevronUp className="w-3 h-3 text-[#656C67]" aria-hidden="true" />
                ) : (
                  <ChevronDown className="w-3 h-3 text-[#656C67]" aria-hidden="true" />
                )}
              </button>
            </div>
            <input
              id="daily-objective-input"
              type="text"
              value={compass.objective}
              onChange={(e) => onChangeObjective(e.target.value)}
              placeholder="Tu enfoque principal para hoy..."
              className={`w-full bg-transparent text-base sm:text-base font-medium placeholder:text-[#A39E93] focus:outline-none py-0.5 ${
                compass.objectiveDone ? 'line-through text-[#8A8F8B]' : 'text-[#2D312E]'
              }`}
            />
          </div>
        </div>

        <div
          className={`${
            secondaryOpenMobile ? 'grid' : 'hidden sm:grid'
          } mt-2.5 pt-2.5 border-t border-[#F0ECE3] grid-cols-1 sm:grid-cols-3 gap-1.5 sm:gap-3`}
        >
          {compass.secondaryGoals.map((goal, index) => (
            <div key={goal.id} className="flex items-center gap-2 min-w-0">
              <button
                type="button"
                onClick={() => onToggleSecondaryDone(goal.id)}
                aria-pressed={goal.done}
                aria-label={
                  goal.done
                    ? `Marcar secundario ${index + 1} como pendiente`
                    : `Marcar secundario ${index + 1} como completado`
                }
                className="min-h-[36px] min-w-[36px] -ml-1 flex items-center justify-center rounded-full cursor-pointer shrink-0"
              >
                <span
                  className={`w-4 h-4 rounded-full border flex items-center justify-center transition-colors ${
                    goal.done
                      ? 'bg-[#6B8E78] border-[#6B8E78] text-white'
                      : 'border-[#D4CFC5] bg-[#FAF8F4]'
                  }`}
                >
                  {goal.done ? <Check className="w-2.5 h-2.5" strokeWidth={2.5} /> : null}
                </span>
              </button>
              <input
                type="text"
                aria-label={`Objetivo secundario ${index + 1}`}
                value={goal.text}
                onChange={(e) => onChangeSecondaryGoal(goal.id, e.target.value)}
                placeholder={`Secundario ${index + 1}`}
                className={`w-full min-w-0 bg-transparent text-sm sm:text-[13px] placeholder:text-[#ACA79D] focus:outline-none py-1 ${
                  goal.done ? 'line-through text-[#8A8F8B]' : 'text-[#4B514D]'
                }`}
              />
            </div>
          ))}
        </div>
      </section>

      <ActiveHabitsStrip
        priorityActive={priorityActive}
        hourlyActive={hourlyActive}
        onTogglePriorityHabit={onTogglePriorityHabit}
        onToggleHourlyHabit={onToggleHourlyHabit}
        onOpenModal={onOpenHabitsModal}
      />
    </header>
  );
}
