import { PointerEvent as ReactPointerEvent, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Check,
  Clock,
  Minimize2,
  Pause,
  PictureInPicture2,
  Play,
  Sunset,
  X,
} from 'lucide-react';
import {
  formatDurationHMS,
  formatTime12Hour,
  formatTimeMMSS,
} from '../utils/anclaLogic';
import { EVENING_REMINDER_MESSAGE } from '../utils/dayPlanner';
import {
  ActiveFloatingTimer,
  DocumentPipWindowLike,
  FloatingPosition,
  clampFloatingPosition,
  getDefaultFloatingPosition,
} from '../utils/floatingWidget';
import { HourlyHabit, PriorityHabit } from '../utils/habitsAndExport';

const POSITION_STORAGE_KEY = 'ancla_floating_pos_v1';

interface FloatingAnchorProps {
  expanded: boolean;
  onSetExpanded: (expanded: boolean) => void;
  timer: ActiveFloatingTimer;
  onToggleTimer: () => void;
  onStartPomodoroQuick: () => void;
  fastingActive: boolean;
  fastingTargetTimeHHMM: string;
  fastingRemainingSeconds: number;
  dailyObjective: string;
  showEveningReminder: boolean;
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
  pipSupported: boolean;
  pipWindow: DocumentPipWindowLike | null;
  onTogglePipWindow: () => void;
}

const PIP_STYLES = `
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body {
    height: 100%;
    background: #F7F5F0;
    color: #2D312E;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    -webkit-font-smoothing: antialiased;
  }
  .pip-shell {
    min-height: 100%;
    padding: 12px;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .pip-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }
  .pip-brand {
    font-size: 13px;
    font-weight: 700;
    letter-spacing: 0.04em;
    color: #2D312E;
  }
  .pip-close {
    border: 1px solid #E2DDD2;
    background: #FFFFFF;
    color: #4B514D;
    font-size: 11px;
    font-weight: 600;
    border-radius: 999px;
    padding: 4px 10px;
    cursor: pointer;
  }
  .pip-close:hover { background: #FAF8F4; }
  .pip-timer-card {
    background: #FFFFFF;
    border: 1px solid #E7E3DA;
    border-radius: 16px;
    padding: 10px 12px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
  }
  .pip-label {
    font-size: 11px;
    color: #656C67;
    margin-bottom: 2px;
  }
  .pip-time {
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 24px;
    font-weight: 600;
    color: #2D312E;
    font-variant-numeric: tabular-nums;
    line-height: 1.1;
  }
  .pip-btn-play {
    border: none;
    background: #6B8E78;
    color: #FFFFFF;
    border-radius: 999px;
    padding: 8px 14px;
    font-size: 12px;
    font-weight: 600;
    cursor: pointer;
    white-space: nowrap;
  }
  .pip-btn-play:hover { background: #587864; }
  .pip-btn-play.running { background: #2D312E; }
  .pip-habit {
    width: 100%;
    text-align: left;
    border: 1px solid #E7E3DA;
    background: #FFFFFF;
    border-radius: 12px;
    padding: 8px 10px;
    display: flex;
    align-items: center;
    gap: 8px;
    cursor: pointer;
    color: #2D312E;
  }
  .pip-habit:hover { background: #FAF8F4; }
  .pip-check {
    width: 16px;
    height: 16px;
    border-radius: 999px;
    border: 1.5px solid #CFCAC0;
    background: #FAF8F4;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    font-size: 10px;
    color: #FFFFFF;
  }
  .pip-check.done {
    background: #6B8E78;
    border-color: #6B8E78;
  }
  .pip-habit-text {
    min-width: 0;
    flex: 1;
  }
  .pip-habit-meta {
    font-size: 10px;
    color: #587864;
    font-weight: 600;
  }
  .pip-habit-title {
    font-size: 12px;
    color: #2D312E;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .pip-fast {
    font-size: 11px;
    color: #466351;
    background: #ECF2EE;
    border: 1px solid #C9D9CE;
    border-radius: 10px;
    padding: 5px 9px;
    font-variant-numeric: tabular-nums;
  }
  .pip-evening {
    font-size: 11px;
    font-weight: 600;
    color: #4A3E30;
    background: #F2EFE7;
    border: 1px solid #DFD8C8;
    border-radius: 10px;
    padding: 6px 9px;
    line-height: 1.3;
  }
  .pip-objective {
    background: #FFFFFF;
    border: 1px solid #E7E3DA;
    border-radius: 12px;
    padding: 7px 10px;
  }
  .pip-objective-label {
    font-size: 10px;
    font-weight: 600;
    color: #587864;
    margin-bottom: 2px;
  }
  .pip-objective-text {
    font-size: 12px;
    font-weight: 500;
    color: #2D312E;
    line-height: 1.3;
    word-break: break-word;
  }
  .pip-objective-empty {
    font-size: 11px;
    color: #8A8F8B;
    font-style: italic;
  }
`;

function readStoredPosition(): FloatingPosition | null {
  try {
    const raw = window.localStorage.getItem(POSITION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<FloatingPosition>;
    if (typeof parsed.x === 'number' && typeof parsed.y === 'number') {
      return { x: parsed.x, y: parsed.y };
    }
  } catch {
    // Ignore storage errors
  }
  return null;
}

export function FloatingAnchor({
  expanded,
  onSetExpanded,
  timer,
  onToggleTimer,
  onStartPomodoroQuick,
  fastingActive,
  fastingTargetTimeHHMM,
  fastingRemainingSeconds,
  dailyObjective,
  showEveningReminder,
  priorityActive,
  hourlyActive,
  onTogglePriorityHabit,
  onToggleHourlyHabit,
  pipSupported,
  pipWindow,
  onTogglePipWindow,
}: FloatingAnchorProps) {
  const widgetRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{
    startX: number;
    startY: number;
    originX: number;
    originY: number;
    moved: boolean;
  } | null>(null);
  const suppressClickRef = useRef(false);

  const [position, setPosition] = useState<FloatingPosition>(() => {
    if (typeof window === 'undefined') return { x: 16, y: 16 };
    const stored = readStoredPosition();
    if (stored) {
      return clampFloatingPosition(stored, 118, 44, window.innerWidth, window.innerHeight, 12);
    }
    return getDefaultFloatingPosition(118, 44, window.innerWidth, window.innerHeight, 16);
  });

  // Ensure widget stays clamped inside viewport when expanding/collapsing or resizing
  useEffect(() => {
    const reclamp = () => {
      const rect = widgetRef.current?.getBoundingClientRect();
      const width = rect?.width ?? (expanded ? 276 : 118);
      const height = rect?.height ?? (expanded ? 260 : 44);
      setPosition((prev) =>
        clampFloatingPosition(prev, width, height, window.innerWidth, window.innerHeight, 12)
      );
    };
    reclamp();
    const rafId = window.requestAnimationFrame(reclamp);
    window.addEventListener('resize', reclamp);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', reclamp);
    };
  }, [expanded]);

  // Inject self-contained styles into Document Picture-in-Picture window
  useEffect(() => {
    if (!pipWindow) return;
    pipWindow.document.title = 'ANCLA — Mini';
    const existing = pipWindow.document.getElementById('ancla-pip-styles');
    if (!existing) {
      const style = pipWindow.document.createElement('style');
      style.id = 'ancla-pip-styles';
      style.textContent = PIP_STYLES;
      pipWindow.document.head.appendChild(style);
    }
  }, [pipWindow]);

  const handlePointerDown = (e: ReactPointerEvent<HTMLElement>) => {
    // Do not initiate drag from nested action buttons
    if ((e.target as HTMLElement).closest('[data-no-drag="true"]')) {
      return;
    }
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      originX: position.x,
      originY: position.y,
      moved: false,
    };
    suppressClickRef.current = false;
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLElement>) => {
    const drag = dragRef.current;
    if (!drag) return;
    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    if (!drag.moved && Math.hypot(dx, dy) < 5) {
      return;
    }
    drag.moved = true;
    const rect = widgetRef.current?.getBoundingClientRect();
    const width = rect?.width ?? (expanded ? 276 : 118);
    const height = rect?.height ?? (expanded ? 260 : 44);
    const next = clampFloatingPosition(
      { x: drag.originX + dx, y: drag.originY + dy },
      width,
      height,
      window.innerWidth,
      window.innerHeight,
      12
    );
    setPosition(next);
  };

  const handlePointerUp = (e: ReactPointerEvent<HTMLElement>) => {
    const drag = dragRef.current;
    if (!drag) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    if (drag.moved) {
      suppressClickRef.current = true;
      try {
        window.localStorage.setItem(POSITION_STORAGE_KEY, JSON.stringify(position));
      } catch {
        // Ignore storage errors
      }
    }
    dragRef.current = null;
  };

  const showClockInPill = timer.isRunning || timer.mode === 'pomodoro' || timer.canToggleTimer;
  const pillLabel = showClockInPill ? formatTimeMMSS(timer.seconds) : 'Mini';

  const pipContent = pipWindow
    ? createPortal(
        <div className="pip-shell">
          <div className="pip-top">
            <span className="pip-brand">ANCLA</span>
            <button
              type="button"
              className="pip-close"
              onClick={onTogglePipWindow}
            >
              Volver
            </button>
          </div>

          {showEveningReminder ? (
            <div className="pip-evening" role="note">
              {EVENING_REMINDER_MESSAGE}
            </div>
          ) : null}

          <div className="pip-objective">
            <div className="pip-objective-label">Objetivo del día</div>
            {dailyObjective.trim() ? (
              <div className="pip-objective-text">{dailyObjective.trim()}</div>
            ) : (
              <div className="pip-objective-empty">Sin objetivo definido aún</div>
            )}
          </div>

          <div className="pip-timer-card">
            <div>
              <div className="pip-label">{timer.label}</div>
              <div className="pip-time">{formatTimeMMSS(timer.seconds)}</div>
            </div>
            <button
              type="button"
              className={`pip-btn-play ${timer.isRunning ? 'running' : ''}`}
              onClick={timer.canToggleTimer ? onToggleTimer : onStartPomodoroQuick}
            >
              {timer.canToggleTimer
                ? timer.isRunning
                  ? 'Pausa'
                  : 'Iniciar'
                : 'Pomodoro'}
            </button>
          </div>

          {fastingActive ? (
            <div className="pip-fast">
              Ayuno ·{' '}
              {fastingRemainingSeconds > 0
                ? `${formatDurationHMS(fastingRemainingSeconds)} (hasta ${formatTime12Hour(fastingTargetTimeHHMM)})`
                : 'Ventana cumplida'}
            </div>
          ) : null}

          {priorityActive.habit ? (
            <button
              type="button"
              className="pip-habit"
              onClick={() => onTogglePriorityHabit(priorityActive.habit!.id)}
            >
              <span className={`pip-check ${priorityActive.habit.done ? 'done' : ''}`}>
                {priorityActive.habit.done ? '✓' : ''}
              </span>
              <span className="pip-habit-text">
                <div className="pip-habit-meta">Hábito fundamental</div>
                <div className="pip-habit-title">{priorityActive.habit.text}</div>
              </span>
            </button>
          ) : null}

          {hourlyActive.habit ? (
            <button
              type="button"
              className="pip-habit"
              onClick={() => onToggleHourlyHabit(hourlyActive.habit!.id)}
            >
              <span className={`pip-check ${hourlyActive.habit.done ? 'done' : ''}`}>
                {hourlyActive.habit.done ? '✓' : ''}
              </span>
              <span className="pip-habit-text">
                <div className="pip-habit-meta">
                  {formatTime12Hour(hourlyActive.habit.timeHHMM)}
                </div>
                <div className="pip-habit-title">{hourlyActive.habit.text}</div>
              </span>
            </button>
          ) : null}
        </div>,
        pipWindow.document.body
      )
    : null;

  return (
    <>
      <div
        ref={widgetRef}
        style={{ left: `${position.x}px`, top: `${position.y}px` }}
        className="fixed z-40 touch-none select-none"
        data-testid="floating-anchor-widget"
      >
        {!expanded ? (
          <button
            type="button"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            onClick={() => {
              if (suppressClickRef.current) {
                suppressClickRef.current = false;
                return;
              }
              onSetExpanded(true);
            }}
            aria-label="Abrir vista flotante mini de ANCLA"
            title="Arrastra para mover o haz clic para abrir"
            className="min-h-[42px] inline-flex items-center gap-2 rounded-full bg-[#2D312E] hover:bg-[#1F2220] text-[#F7F5F0] border border-[#3F4540] px-3.5 py-2 text-xs font-medium shadow-[0_8px_24px_rgba(45,49,46,0.22)] transition-colors cursor-grab active:cursor-grabbing whitespace-nowrap"
          >
            <PictureInPicture2 className="w-3.5 h-3.5 text-[#9CC0A9] shrink-0" aria-hidden="true" />
            <span className={showClockInPill ? 'font-mono tabular-nums text-[12px]' : ''}>
              {pillLabel}
            </span>
          </button>
        ) : (
          <div
            role="dialog"
            aria-label="Vista flotante mini de ANCLA"
            className="w-[276px] max-w-[calc(100vw-24px)] rounded-2xl bg-white/95 backdrop-blur-md border border-[#E2DDD2] shadow-[0_14px_36px_rgba(45,49,46,0.18)] overflow-hidden"
          >
            <div
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              className="flex items-center justify-between gap-2 px-3.5 py-2.5 bg-[#FAF8F4] border-b border-[#EDE9DF] cursor-grab active:cursor-grabbing"
            >
              <div className="flex items-center gap-1.5 min-w-0">
                <PictureInPicture2
                  className="w-3.5 h-3.5 text-[#587864] shrink-0"
                  aria-hidden="true"
                />
                <span
                  className="font-display text-xs font-semibold tracking-wide text-[#2D312E] truncate"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  ANCLA · Mini
                </span>
              </div>
              <button
                type="button"
                data-no-drag="true"
                onClick={() => onSetExpanded(false)}
                aria-label="Minimizar vista flotante"
                className="min-h-[30px] min-w-[30px] inline-flex items-center justify-center rounded-full hover:bg-[#ECE8DF] text-[#656C67] cursor-pointer"
              >
                <Minimize2 className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>

            <div className="p-3 space-y-2.5">
              {showEveningReminder ? (
                <div
                  role="note"
                  data-testid="floating-evening-reminder"
                  className="rounded-xl bg-[#F2EFE7] border border-[#DFD8C8] px-2.5 py-2 flex items-start gap-2 text-[11px] text-[#2D312E]"
                >
                  <Sunset
                    className="w-3.5 h-3.5 text-[#7C6A54] shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <span className="font-medium leading-snug">
                    {EVENING_REMINDER_MESSAGE}
                  </span>
                </div>
              ) : null}

              <div
                data-testid="floating-daily-objective"
                className="rounded-xl bg-[#FAF8F4] border border-[#EDE9DF] px-2.5 py-2"
              >
                <p className="text-[10px] font-medium text-[#587864]">
                  Objetivo del día
                </p>
                {dailyObjective.trim() ? (
                  <p className="text-xs font-medium text-[#2D312E] leading-snug line-clamp-3 break-words mt-0.5">
                    {dailyObjective.trim()}
                  </p>
                ) : (
                  <p className="text-[11px] text-[#8A8F8B] mt-0.5">
                    Sin objetivo definido aún
                  </p>
                )}
              </div>

              <div className="rounded-xl bg-[#FAF8F4] border border-[#EDE9DF] px-3 py-2.5 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[11px] text-[#656C67] truncate">{timer.label}</p>
                  <p className="font-mono tabular-nums text-xl font-semibold text-[#2D312E] leading-tight">
                    {formatTimeMMSS(timer.seconds)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={timer.canToggleTimer ? onToggleTimer : onStartPomodoroQuick}
                  className={`min-h-[36px] inline-flex items-center gap-1.5 rounded-full px-3 text-xs font-medium text-white transition-colors cursor-pointer shrink-0 ${
                    timer.isRunning
                      ? 'bg-[#2D312E] hover:bg-[#1F2220]'
                      : 'bg-[#6B8E78] hover:bg-[#587864]'
                  }`}
                >
                  {timer.canToggleTimer ? (
                    timer.isRunning ? (
                      <>
                        <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Pausa</span>
                      </>
                    ) : (
                      <>
                        <Play className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Iniciar</span>
                      </>
                    )
                  ) : (
                    <>
                      <Play className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Pomodoro</span>
                    </>
                  )}
                </button>
              </div>

              {fastingActive ? (
                <div className="flex items-center gap-1.5 rounded-xl bg-[#ECF2EE] border border-[#C9D9CE] px-2.5 py-1.5 text-[11px] text-[#2F4A39]">
                  <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span className="truncate tabular-nums">
                    {fastingRemainingSeconds > 0
                      ? `Ayuno · ${formatDurationHMS(fastingRemainingSeconds)}`
                      : 'Ventana de ayuno cumplida'}
                  </span>
                </div>
              ) : null}

              {priorityActive.habit ? (
                <button
                  type="button"
                  onClick={() => onTogglePriorityHabit(priorityActive.habit!.id)}
                  className="w-full text-left rounded-xl border border-[#EDE9DF] hover:bg-[#FAF8F4] px-2.5 py-2 flex items-center gap-2 transition-colors cursor-pointer"
                >
                  <span
                    className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                      priorityActive.habit.done
                        ? 'bg-[#6B8E78] border-[#6B8E78] text-white'
                        : 'border-[#CFCAC0] bg-[#FAF8F4]'
                    }`}
                  >
                    {priorityActive.habit.done ? (
                      <Check className="w-2.5 h-2.5" strokeWidth={2.75} />
                    ) : null}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[10px] font-medium text-[#587864]">
                      Hábito fundamental
                    </span>
                    <span className="block text-xs text-[#2D312E] leading-snug line-clamp-2">
                      {priorityActive.habit.text}
                    </span>
                  </span>
                </button>
              ) : null}

              {hourlyActive.habit ? (
                <button
                  type="button"
                  onClick={() => onToggleHourlyHabit(hourlyActive.habit!.id)}
                  className="w-full text-left rounded-xl border border-[#EDE9DF] hover:bg-[#FAF8F4] px-2.5 py-2 flex items-center gap-2 transition-colors cursor-pointer"
                >
                  <span
                    className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                      hourlyActive.habit.done
                        ? 'bg-[#6B8E78] border-[#6B8E78] text-white'
                        : 'border-[#CFCAC0] bg-[#FAF8F4]'
                    }`}
                  >
                    {hourlyActive.habit.done ? (
                      <Check className="w-2.5 h-2.5" strokeWidth={2.75} />
                    ) : null}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[10px] font-medium text-[#587864]">
                      {formatTime12Hour(hourlyActive.habit.timeHHMM)}
                    </span>
                    <span className="block text-xs text-[#2D312E] truncate">
                      {hourlyActive.habit.text}
                    </span>
                  </span>
                </button>
              ) : null}

              <button
                type="button"
                onClick={onTogglePipWindow}
                className={`w-full min-h-[36px] inline-flex items-center justify-center gap-1.5 rounded-full text-xs font-medium px-3 transition-colors cursor-pointer ${
                  pipWindow
                    ? 'bg-[#ECF2EE] border border-[#C9D9CE] text-[#2F4A39] hover:bg-[#DFEBE3]'
                    : 'bg-[#2D312E] hover:bg-[#1F2220] text-[#F7F5F0]'
                }`}
              >
                {pipWindow ? (
                  <>
                    <X className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Cerrar ventana flotante</span>
                  </>
                ) : (
                  <>
                    <PictureInPicture2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>
                      {pipSupported
                        ? 'Ventana siempre encima'
                        : 'Probar ventana siempre encima'}
                    </span>
                  </>
                )}
              </button>
            </div>
          </div>
        )}
      </div>
      {pipContent}
    </>
  );
}
