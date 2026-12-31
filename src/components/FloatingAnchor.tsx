import { PointerEvent as ReactPointerEvent, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Check,
  Clock,
  Minimize2,
  Moon,
  Pause,
  PictureInPicture2,
  Play,
  SlidersHorizontal,
  Sun,
  Sunset,
  X,
} from 'lucide-react';
import {
  formatDurationHMS,
  formatTime12Hour,
  formatTimeMMSS,
} from '../utils/anclaLogic';
import {
  EVENING_REMINDER_MESSAGE,
  PlannerEntries,
  generateHalfHourSlots,
  getCurrentHalfHourKey,
} from '../utils/dayPlanner';
import {
  ActiveFloatingTimer,
  DEFAULT_FLOATING_PREFS,
  DocumentPipWindowLike,
  FLOATING_MAX_OPACITY,
  FLOATING_MIN_OPACITY,
  FloatingPosition,
  FloatingWindowPrefs,
  clampFloatingOpacity,
  clampFloatingPosition,
  getDefaultFloatingPosition,
  getFloatingHeaderBackground,
  getFloatingSurfaceBackground,
  sanitizeFloatingPrefs,
} from '../utils/floatingWidget';
import { HourlyHabit, PriorityHabit } from '../utils/habitsAndExport';

const POSITION_STORAGE_KEY = 'ancla_floating_pos_v1';
const PREFS_STORAGE_KEY = 'ancla_floating_prefs_v1';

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
  plannerEntries: PlannerEntries;
  currentMinutesOfDay: number;
  onPlannerChangeText: (slotKey: string, text: string) => void;
  onPlannerToggleDone: (slotKey: string) => void;
  pipSupported: boolean;
  pipWindow: DocumentPipWindowLike | null;
  onTogglePipWindow: () => void;
}

const PIP_STYLES = `
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body {
    height: 100%;
    margin: 0;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    -webkit-font-smoothing: antialiased;
    overflow: hidden;
  }
  .pip-shell {
    height: 100%;
    display: flex;
    flex-direction: column;
    backdrop-filter: blur(14px);
  }
  .pip-shell.dark {
    color: #ECEAE4;
  }
  .pip-shell.light {
    color: #2D312E;
  }
  .pip-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
    padding: 9px 12px;
    border-bottom: 1px solid rgba(255,255,255,0.10);
    flex-shrink: 0;
  }
  .pip-shell.light .pip-header {
    border-bottom-color: #E5E1D8;
  }
  .pip-brand {
    font-size: 12px;
    font-weight: 700;
    letter-spacing: 0.04em;
  }
  .pip-header-actions {
    display: flex;
    align-items: center;
    gap: 4px;
  }
  .pip-icon-btn {
    border: 1px solid rgba(255,255,255,0.14);
    background: rgba(255,255,255,0.06);
    color: inherit;
    font-size: 11px;
    border-radius: 999px;
    padding: 3px 8px;
    cursor: pointer;
    line-height: 1.3;
  }
  .pip-shell.light .pip-icon-btn {
    border-color: #DFD8C8;
    background: #FFFFFF;
  }
  .pip-icon-btn:hover { opacity: 0.9; }
  .pip-opacity-bar {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 6px 12px;
    font-size: 10.5px;
    border-bottom: 1px solid rgba(255,255,255,0.08);
    flex-shrink: 0;
  }
  .pip-shell.light .pip-opacity-bar {
    border-bottom-color: #EDE9DF;
  }
  .pip-opacity-bar input[type="range"] {
    flex: 1;
    accent-color: #6B8E78;
    cursor: pointer;
  }
  .pip-body {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    padding: 10px 12px 12px;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .pip-card {
    border-radius: 12px;
    padding: 8px 10px;
    border: 1px solid rgba(255,255,255,0.10);
    background: rgba(255,255,255,0.05);
  }
  .pip-shell.light .pip-card {
    border-color: #E7E3DA;
    background: rgba(250,248,244,0.85);
  }
  .pip-timer-card {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
  }
  .pip-label {
    font-size: 10.5px;
    opacity: 0.72;
    margin-bottom: 1px;
  }
  .pip-time {
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 22px;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
    line-height: 1.1;
  }
  .pip-btn-play {
    border: none;
    background: #6B8E78;
    color: #FFFFFF;
    border-radius: 999px;
    padding: 7px 13px;
    font-size: 11.5px;
    font-weight: 600;
    cursor: pointer;
    white-space: nowrap;
  }
  .pip-btn-play:hover { background: #587864; }
  .pip-btn-play.running { background: #3D4E44; }
  .pip-habit {
    width: 100%;
    text-align: left;
    display: flex;
    align-items: center;
    gap: 8px;
    cursor: pointer;
    color: inherit;
  }
  .pip-check {
    width: 15px;
    height: 15px;
    border-radius: 999px;
    border: 1.5px solid rgba(255,255,255,0.32);
    background: transparent;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    font-size: 9px;
    color: #FFFFFF;
    cursor: pointer;
  }
  .pip-shell.light .pip-check {
    border-color: #CFCAC0;
  }
  .pip-check.done {
    background: #6B8E78;
    border-color: #6B8E78;
  }
  .pip-habit-meta {
    font-size: 9.5px;
    color: #9CC0A9;
    font-weight: 600;
  }
  .pip-shell.light .pip-habit-meta { color: #587864; }
  .pip-habit-title {
    font-size: 11.5px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .pip-fast {
    font-size: 10.5px;
    color: #CFE3D5;
    background: rgba(107,142,120,0.22);
    border: 1px solid rgba(156,192,169,0.28);
    border-radius: 10px;
    padding: 5px 9px;
    font-variant-numeric: tabular-nums;
  }
  .pip-shell.light .pip-fast {
    color: #2F4A39;
    background: #ECF2EE;
    border-color: #C9D9CE;
  }
  .pip-evening {
    font-size: 10.5px;
    font-weight: 600;
    background: rgba(201,159,69,0.18);
    border: 1px solid rgba(201,159,69,0.32);
    color: #F3DEC0;
    border-radius: 10px;
    padding: 6px 9px;
    line-height: 1.3;
  }
  .pip-shell.light .pip-evening {
    color: #4A3E30;
    background: #F2EFE7;
    border-color: #DFD8C8;
  }
  .pip-planner-title {
    font-size: 10px;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    color: #9CC0A9;
    margin-bottom: 4px;
  }
  .pip-shell.light .pip-planner-title { color: #587864; }
  .pip-slot-list {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .pip-slot {
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 3px 5px;
    border-radius: 8px;
  }
  .pip-slot.current {
    background: rgba(107,142,120,0.24);
  }
  .pip-shell.light .pip-slot.current {
    background: rgba(236,242,238,0.9);
  }
  .pip-slot-time {
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 10px;
    width: 40px;
    flex-shrink: 0;
    opacity: 0.72;
    font-variant-numeric: tabular-nums;
  }
  .pip-slot-input {
    flex: 1;
    min-width: 0;
    background: transparent;
    border: none;
    color: inherit;
    font-size: 11.5px;
    outline: none;
    padding: 2px 0;
  }
  .pip-slot-input.done {
    text-decoration: line-through;
    opacity: 0.52;
  }
  .pip-slot-input::placeholder {
    color: inherit;
    opacity: 0.35;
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

function readStoredPrefs(): FloatingWindowPrefs {
  try {
    const raw = window.localStorage.getItem(PREFS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_FLOATING_PREFS };
    return sanitizeFloatingPrefs(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_FLOATING_PREFS };
  }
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
  plannerEntries,
  currentMinutesOfDay,
  onPlannerChangeText,
  onPlannerToggleDone,
  pipSupported,
  pipWindow,
  onTogglePipWindow,
}: FloatingAnchorProps) {
  const widgetRef = useRef<HTMLDivElement | null>(null);
  const currentSlotRef = useRef<HTMLDivElement | null>(null);
  const slotInputRefs = useRef<Record<string, HTMLInputElement | null>>({});
  const pipCurrentSlotRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{
    startX: number;
    startY: number;
    originX: number;
    originY: number;
    moved: boolean;
  } | null>(null);
  const suppressClickRef = useRef(false);

  const [prefs, setPrefs] = useState<FloatingWindowPrefs>(() =>
    typeof window === 'undefined' ? { ...DEFAULT_FLOATING_PREFS } : readStoredPrefs()
  );
  const [showOpacityControl, setShowOpacityControl] = useState(false);

  const [position, setPosition] = useState<FloatingPosition>(() => {
    if (typeof window === 'undefined') return { x: 16, y: 16 };
    const stored = readStoredPosition();
    if (stored) {
      return clampFloatingPosition(stored, 118, 44, window.innerWidth, window.innerHeight, 12);
    }
    return getDefaultFloatingPosition(118, 44, window.innerWidth, window.innerHeight, 16);
  });

  const plannerSlotKeys = useMemo(() => {
    const base = generateHalfHourSlots(6, 22);
    const hasTodayNote = Boolean(plannerEntries.today?.text?.trim());
    return hasTodayNote ? ['today', ...base] : base;
  }, [plannerEntries.today?.text]);

  const currentSlotKey = useMemo(
    () => getCurrentHalfHourKey(currentMinutesOfDay),
    [currentMinutesOfDay]
  );

  // Persist floating theme & transparency preferences
  useEffect(() => {
    try {
      window.localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(prefs));
    } catch {
      // Ignore storage errors
    }
  }, [prefs]);

  // Keep widget inside viewport bounds when expanding/collapsing or resizing
  useEffect(() => {
    const reclamp = () => {
      const rect = widgetRef.current?.getBoundingClientRect();
      const width = rect?.width ?? (expanded ? 312 : 118);
      const height = rect?.height ?? (expanded ? 460 : 44);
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
  }, [expanded, showOpacityControl]);

  // Gently scroll the mini day planner to the current hour when opened
  useEffect(() => {
    if (!expanded) return;
    const id = window.requestAnimationFrame(() => {
      currentSlotRef.current?.scrollIntoView({ block: 'nearest' });
    });
    return () => window.cancelAnimationFrame(id);
  }, [expanded]);

  // Inject self-contained styles into Document Picture-in-Picture window
  useEffect(() => {
    if (!pipWindow) return;
    pipWindow.document.title = 'ANCLA — Mini';
    const existing = pipWindow.document.getElementById('ancla-pip-styles');
    if (existing) {
      existing.textContent = PIP_STYLES;
    } else {
      const style = pipWindow.document.createElement('style');
      style.id = 'ancla-pip-styles';
      style.textContent = PIP_STYLES;
      pipWindow.document.head.appendChild(style);
    }
    const rafId = pipWindow.requestAnimationFrame(() => {
      pipCurrentSlotRef.current?.scrollIntoView({ block: 'nearest' });
    });
    return () => pipWindow.cancelAnimationFrame(rafId);
  }, [pipWindow]);

  // Mirror surface tint on PiP document background
  useEffect(() => {
    if (!pipWindow) return;
    pipWindow.document.documentElement.style.background =
      prefs.theme === 'dark' ? '#161A18' : '#F7F5F0';
    pipWindow.document.body.style.background = 'transparent';
  }, [pipWindow, prefs.theme]);

  const handleToggleTheme = () => {
    setPrefs((prev) => ({
      ...prev,
      theme: prev.theme === 'dark' ? 'light' : 'dark',
    }));
  };

  const handleOpacityChange = (rawVal: string) => {
    const pct = Number(rawVal);
    if (!Number.isFinite(pct)) return;
    setPrefs((prev) => ({
      ...prev,
      opacity: clampFloatingOpacity(pct / 100),
    }));
  };

  const handlePointerDown = (e: ReactPointerEvent<HTMLElement>) => {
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
    const width = rect?.width ?? (expanded ? 312 : 118);
    const height = rect?.height ?? (expanded ? 460 : 44);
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

  const isDark = prefs.theme === 'dark';
  const opacityPct = Math.round(prefs.opacity * 100);
  const surfaceBg = getFloatingSurfaceBackground(prefs.theme, prefs.opacity);
  const headerBg = getFloatingHeaderBackground(prefs.theme, prefs.opacity);

  const showClockInPill = timer.isRunning || timer.mode === 'pomodoro' || timer.canToggleTimer;
  const pillLabel = showClockInPill ? formatTimeMMSS(timer.seconds) : 'Mini';

  const formatSlotLabel = (slotKey: string) =>
    slotKey === 'today' ? 'Hoy' : slotKey;

  const pipContent = pipWindow
    ? createPortal(
        <div
          className={`pip-shell ${isDark ? 'dark' : 'light'}`}
          style={{ backgroundColor: surfaceBg }}
        >
          <div className="pip-header" style={{ backgroundColor: headerBg }}>
            <span className="pip-brand">ANCLA · Mini</span>
            <div className="pip-header-actions">
              <button
                type="button"
                className="pip-icon-btn"
                title="Transparencia"
                onClick={() => setShowOpacityControl((prev) => !prev)}
              >
                {opacityPct}%
              </button>
              <button
                type="button"
                className="pip-icon-btn"
                onClick={handleToggleTheme}
                title={isDark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
              >
                {isDark ? '☀' : '☾'}
              </button>
              <button
                type="button"
                className="pip-icon-btn"
                onClick={onTogglePipWindow}
              >
                Volver
              </button>
            </div>
          </div>

          {showOpacityControl ? (
            <div className="pip-opacity-bar">
              <span>Opacidad</span>
              <input
                type="range"
                min={Math.round(FLOATING_MIN_OPACITY * 100)}
                max={Math.round(FLOATING_MAX_OPACITY * 100)}
                value={opacityPct}
                onChange={(e) => handleOpacityChange(e.target.value)}
              />
              <span>{opacityPct}%</span>
            </div>
          ) : null}

          <div className="pip-body">
            {showEveningReminder ? (
              <div className="pip-evening" role="note">
                {EVENING_REMINDER_MESSAGE}
              </div>
            ) : null}

            <div className="pip-card">
              <div className="pip-habit-meta">Objetivo del día</div>
              <div style={{ fontSize: '11.5px', marginTop: '2px', opacity: dailyObjective.trim() ? 1 : 0.6 }}>
                {dailyObjective.trim() || 'Sin objetivo definido aún'}
              </div>
            </div>

            <div className="pip-card pip-timer-card">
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
                className="pip-card pip-habit"
                onClick={() => onTogglePriorityHabit(priorityActive.habit!.id)}
              >
                <span className={`pip-check ${priorityActive.habit.done ? 'done' : ''}`}>
                  {priorityActive.habit.done ? '✓' : ''}
                </span>
                <span style={{ minWidth: 0, flex: 1 }}>
                  <div className="pip-habit-meta">Hábito fundamental</div>
                  <div className="pip-habit-title">{priorityActive.habit.text}</div>
                </span>
              </button>
            ) : null}

            {hourlyActive.habit ? (
              <button
                type="button"
                className="pip-card pip-habit"
                onClick={() => onToggleHourlyHabit(hourlyActive.habit!.id)}
              >
                <span className={`pip-check ${hourlyActive.habit.done ? 'done' : ''}`}>
                  {hourlyActive.habit.done ? '✓' : ''}
                </span>
                <span style={{ minWidth: 0, flex: 1 }}>
                  <div className="pip-habit-meta">
                    {formatTime12Hour(hourlyActive.habit.timeHHMM)}
                  </div>
                  <div className="pip-habit-title">{hourlyActive.habit.text}</div>
                </span>
              </button>
            ) : null}

            {/* Scrollable day planner below */}
            <div className="pip-card">
              <div className="pip-planner-title">Planeador del día</div>
              <div className="pip-slot-list">
                {plannerSlotKeys.map((slotKey) => {
                  const entry = plannerEntries[slotKey] ?? { text: '', done: false };
                  const hasText = entry.text.trim().length > 0;
                  const isCurrent = slotKey === currentSlotKey;
                  return (
                    <div
                      key={slotKey}
                      ref={isCurrent ? pipCurrentSlotRef : undefined}
                      className={`pip-slot ${isCurrent ? 'current' : ''}`}
                    >
                      <button
                        type="button"
                        disabled={!hasText}
                        onClick={() => onPlannerToggleDone(slotKey)}
                        aria-label={`Completar ${formatSlotLabel(slotKey)}`}
                        className={`pip-check ${entry.done && hasText ? 'done' : ''}`}
                      >
                        {entry.done && hasText ? '✓' : ''}
                      </button>
                      <span className="pip-slot-time">{formatSlotLabel(slotKey)}</span>
                      <input
                        type="text"
                        value={entry.text}
                        placeholder="—"
                        onChange={(e) => onPlannerChangeText(slotKey, e.target.value)}
                        className={`pip-slot-input ${entry.done && hasText ? 'done' : ''}`}
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>,
        pipWindow.document.body
      )
    : null;

  // Theme-scoped tokens for the in-app floating dialog (independent of main page theme)
  const borderClass = isDark ? 'border-white/14' : 'border-[#E2DDD2]';
  const textPrimary = isDark ? 'text-[#F2F0EA]' : 'text-[#2D312E]';
  const textMuted = isDark ? 'text-[#C6CDC8]' : 'text-[#656C67]';
  const accentLabel = isDark ? 'text-[#A8CDB5]' : 'text-[#587864]';
  const cardSurface = isDark
    ? 'bg-[#0E1210]/45 border-white/[0.12]'
    : 'bg-[#F4F1EA]/85 border-[#E7E3DA]';
  const iconBtnClass = isDark
    ? 'text-[#D0D7D2] hover:bg-white/12'
    : 'text-[#656C67] hover:bg-[#ECE8DF]';

  return (
    <>
      <div
        ref={widgetRef}
        style={{ left: `${position.x}px`, top: `${position.y}px` }}
        className="hidden md:block fixed z-40 touch-none select-none"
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
            style={{ backgroundColor: surfaceBg }}
            className={`min-h-[42px] inline-flex items-center gap-2 rounded-full backdrop-blur-md border px-3.5 py-2 text-xs font-medium shadow-[0_8px_24px_rgba(0,0,0,0.28)] transition-colors cursor-grab active:cursor-grabbing whitespace-nowrap ${borderClass} ${textPrimary}`}
          >
            <PictureInPicture2
              className={`w-3.5 h-3.5 shrink-0 ${accentLabel}`}
              aria-hidden="true"
            />
            <span className={showClockInPill ? 'font-mono tabular-nums text-[12px]' : ''}>
              {pillLabel}
            </span>
          </button>
        ) : (
          <div
            role="dialog"
            data-testid="floating-anchor-dialog"
            data-floating-theme={prefs.theme}
            data-floating-opacity={prefs.opacity}
            aria-label="Vista flotante mini de ANCLA"
            style={{ backgroundColor: surfaceBg }}
            className={`w-[308px] sm:w-[324px] max-w-[calc(100vw-24px)] max-h-[min(660px,calc(100vh-28px))] flex flex-col rounded-2xl backdrop-blur-xl border shadow-[0_18px_42px_rgba(0,0,0,0.38)] overflow-hidden ${borderClass} ${textPrimary}`}
          >
            {/* Header / drag handle */}
            <div
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              style={{ backgroundColor: headerBg }}
              className={`flex items-center justify-between gap-2 px-3 py-2 border-b cursor-grab active:cursor-grabbing shrink-0 ${
                isDark ? 'border-white/10' : 'border-[#EDE9DF]'
              }`}
            >
              <div className="flex items-center gap-1.5 min-w-0">
                <PictureInPicture2
                  className={`w-3.5 h-3.5 shrink-0 ${accentLabel}`}
                  aria-hidden="true"
                />
                <span
                  className={`font-display text-xs font-semibold tracking-wide truncate ${textPrimary}`}
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  ANCLA · Mini
                </span>
              </div>
              <div className="flex items-center gap-0.5 shrink-0" data-no-drag="true">
                <button
                  type="button"
                  data-testid="floating-opacity-toggle"
                  onClick={() => setShowOpacityControl((prev) => !prev)}
                  aria-label="Ajustar transparencia de ventana flotante"
                  title={`Transparencia (${opacityPct}%)`}
                  className={`min-h-[28px] min-w-[28px] inline-flex items-center justify-center rounded-full cursor-pointer ${iconBtnClass} ${
                    showOpacityControl ? (isDark ? 'bg-white/12' : 'bg-[#ECE8DF]') : ''
                  }`}
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  data-testid="floating-theme-toggle"
                  onClick={handleToggleTheme}
                  aria-label={
                    isDark
                      ? 'Cambiar ventana flotante a modo claro'
                      : 'Cambiar ventana flotante a modo oscuro'
                  }
                  title={isDark ? 'Modo claro' : 'Modo oscuro'}
                  className={`min-h-[28px] min-w-[28px] inline-flex items-center justify-center rounded-full cursor-pointer ${iconBtnClass}`}
                >
                  {isDark ? (
                    <Sun className="w-3.5 h-3.5" aria-hidden="true" />
                  ) : (
                    <Moon className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => onSetExpanded(false)}
                  aria-label="Minimizar vista flotante"
                  className={`min-h-[28px] min-w-[28px] inline-flex items-center justify-center rounded-full cursor-pointer ${iconBtnClass}`}
                >
                  <Minimize2 className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* Optional customizable transparency slider */}
            {showOpacityControl ? (
              <div
                data-testid="floating-opacity-bar"
                className={`flex items-center gap-2 px-3 py-1.5 border-b text-[10.5px] shrink-0 ${
                  isDark ? 'border-white/10 text-[#BFC7C1]' : 'border-[#EDE9DF] text-[#4B514D]'
                }`}
              >
                <span className="shrink-0">Opacidad</span>
                <input
                  type="range"
                  data-testid="floating-opacity-slider"
                  aria-label="Opacidad de la ventana flotante"
                  min={Math.round(FLOATING_MIN_OPACITY * 100)}
                  max={Math.round(FLOATING_MAX_OPACITY * 100)}
                  value={opacityPct}
                  onChange={(e) => handleOpacityChange(e.target.value)}
                  className="flex-1 accent-[#6B8E78] cursor-pointer"
                />
                <span className="font-mono tabular-nums w-8 text-right shrink-0">
                  {opacityPct}%
                </span>
              </div>
            ) : null}

            {/* Scrollable body containing status, timer, habits, and day planner downward */}
            <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-2.5">
              {showEveningReminder ? (
                <div
                  role="note"
                  data-testid="floating-evening-reminder"
                  className={`rounded-xl border px-2.5 py-2 flex items-start gap-2 text-[11px] ${
                    isDark
                      ? 'bg-[#C99F45]/15 border-[#C99F45]/30 text-[#F3DEC0]'
                      : 'bg-[#F2EFE7] border-[#DFD8C8] text-[#2D312E]'
                  }`}
                >
                  <Sunset className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                  <span className="font-medium leading-snug">
                    {EVENING_REMINDER_MESSAGE}
                  </span>
                </div>
              ) : null}

              <div
                data-testid="floating-daily-objective"
                className={`rounded-xl border px-2.5 py-2 ${cardSurface}`}
              >
                <p className={`text-[10px] font-medium ${accentLabel}`}>
                  Objetivo del día
                </p>
                {dailyObjective.trim() ? (
                  <p className={`text-xs font-medium leading-snug line-clamp-2 break-words mt-0.5 ${textPrimary}`}>
                    {dailyObjective.trim()}
                  </p>
                ) : (
                  <p className={`text-[11px] mt-0.5 ${textMuted}`}>
                    Sin objetivo definido aún
                  </p>
                )}
              </div>

              <div className={`rounded-xl border px-3 py-2 flex items-center justify-between gap-2 ${cardSurface}`}>
                <div className="min-w-0">
                  <p className={`text-[10.5px] truncate ${textMuted}`}>{timer.label}</p>
                  <p className={`font-mono tabular-nums text-xl font-semibold leading-tight ${textPrimary}`}>
                    {formatTimeMMSS(timer.seconds)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={timer.canToggleTimer ? onToggleTimer : onStartPomodoroQuick}
                  className={`min-h-[34px] inline-flex items-center gap-1.5 rounded-full px-3 text-xs font-medium text-white transition-colors cursor-pointer shrink-0 ${
                    timer.isRunning
                      ? 'bg-[#3D4E44] hover:bg-[#313F37]'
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
                <div
                  className={`flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-[11px] ${
                    isDark
                      ? 'bg-[#6B8E78]/20 border-[#9CC0A9]/28 text-[#CFE3D5]'
                      : 'bg-[#ECF2EE] border-[#C9D9CE] text-[#2F4A39]'
                  }`}
                >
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
                  className={`w-full text-left rounded-xl border px-2.5 py-1.5 flex items-center gap-2 transition-colors cursor-pointer ${cardSurface}`}
                >
                  <span
                    className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                      priorityActive.habit.done
                        ? 'bg-[#6B8E78] border-[#6B8E78] text-white'
                        : isDark
                          ? 'border-white/30 bg-transparent'
                          : 'border-[#CFCAC0] bg-[#FAF8F4]'
                    }`}
                  >
                    {priorityActive.habit.done ? (
                      <Check className="w-2.5 h-2.5" strokeWidth={2.75} />
                    ) : null}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className={`block text-[9.5px] font-medium ${accentLabel}`}>
                      Hábito fundamental
                    </span>
                    <span className={`block text-[11.5px] leading-snug truncate ${textPrimary}`}>
                      {priorityActive.habit.text}
                    </span>
                  </span>
                </button>
              ) : null}

              {hourlyActive.habit ? (
                <button
                  type="button"
                  onClick={() => onToggleHourlyHabit(hourlyActive.habit!.id)}
                  className={`w-full text-left rounded-xl border px-2.5 py-1.5 flex items-center gap-2 transition-colors cursor-pointer ${cardSurface}`}
                >
                  <span
                    className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                      hourlyActive.habit.done
                        ? 'bg-[#6B8E78] border-[#6B8E78] text-white'
                        : isDark
                          ? 'border-white/30 bg-transparent'
                          : 'border-[#CFCAC0] bg-[#FAF8F4]'
                    }`}
                  >
                    {hourlyActive.habit.done ? (
                      <Check className="w-2.5 h-2.5" strokeWidth={2.75} />
                    ) : null}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className={`block text-[9.5px] font-medium ${accentLabel}`}>
                      {formatTime12Hour(hourlyActive.habit.timeHHMM)}
                    </span>
                    <span className={`block text-[11.5px] truncate ${textPrimary}`}>
                      {hourlyActive.habit.text}
                    </span>
                  </span>
                </button>
              ) : null}

              {/* Day Planner extending downward */}
              <div
                data-testid="floating-day-planner"
                className={`rounded-xl border p-2.5 space-y-1.5 ${cardSurface}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <p className={`text-[10px] font-semibold uppercase tracking-wider ${accentLabel}`}>
                    Planeador del día
                  </p>
                  <span className={`font-mono tabular-nums text-[9.5px] ${textMuted}`}>
                    {currentSlotKey}
                  </span>
                </div>

                <div className="max-h-[210px] overflow-y-auto space-y-0.5 pr-0.5">
                  {plannerSlotKeys.map((slotKey) => {
                    const entry = plannerEntries[slotKey] ?? { text: '', done: false };
                    const hasText = entry.text.trim().length > 0;
                    const isCurrent = slotKey === currentSlotKey;
                    const label = formatSlotLabel(slotKey);

                    return (
                      <div
                        key={slotKey}
                        ref={isCurrent ? currentSlotRef : undefined}
                        data-floating-slot={slotKey}
                        className={`flex items-center gap-1.5 px-1.5 py-0.5 rounded-lg transition-colors ${
                          isCurrent
                            ? isDark
                              ? 'bg-[#6B8E78]/25'
                              : 'bg-[#ECF2EE]'
                            : ''
                        }`}
                      >
                        <button
                          type="button"
                          disabled={!hasText}
                          onClick={() => onPlannerToggleDone(slotKey)}
                          aria-pressed={entry.done}
                          aria-label={
                            entry.done ? `Desmarcar ${label}` : `Completar ${label}`
                          }
                          className="min-w-[20px] min-h-[20px] flex items-center justify-center rounded-full shrink-0 cursor-pointer disabled:opacity-35"
                        >
                          <span
                            className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center ${
                              entry.done && hasText
                                ? 'bg-[#6B8E78] border-[#6B8E78] text-white'
                                : isDark
                                  ? 'border-white/30'
                                  : 'border-[#CFCAC0]'
                            }`}
                          >
                            {entry.done && hasText ? (
                              <Check className="w-2 h-2" strokeWidth={3} />
                            ) : null}
                          </span>
                        </button>
                        <span
                          className={`font-mono tabular-nums text-[10px] w-[36px] shrink-0 ${
                            isCurrent ? accentLabel : textMuted
                          }`}
                        >
                          {label}
                        </span>
                        <input
                          ref={(el) => {
                            slotInputRefs.current[slotKey] = el;
                          }}
                          type="text"
                          value={entry.text}
                          aria-label={`Tarea flotante ${label}`}
                          placeholder="—"
                          onChange={(e) => onPlannerChangeText(slotKey, e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                              e.preventDefault();
                              const idx = plannerSlotKeys.indexOf(slotKey);
                              if (idx >= 0 && idx + 1 < plannerSlotKeys.length) {
                                slotInputRefs.current[plannerSlotKeys[idx + 1]]?.focus();
                              }
                            }
                          }}
                          className={`flex-1 min-w-0 bg-transparent text-[11.5px] py-0.5 focus:outline-none placeholder:opacity-35 ${
                            entry.done && hasText
                              ? `line-through opacity-55 ${textMuted}`
                              : textPrimary
                          }`}
                        />
                      </div>
                    );
                  })}
                </div>
              </div>

              <button
                type="button"
                onClick={onTogglePipWindow}
                className={`w-full min-h-[34px] inline-flex items-center justify-center gap-1.5 rounded-full text-xs font-medium px-3 transition-colors cursor-pointer ${
                  pipWindow
                    ? isDark
                      ? 'bg-[#6B8E78]/25 border border-[#9CC0A9]/35 text-[#CFE3D5]'
                      : 'bg-[#ECF2EE] border border-[#C9D9CE] text-[#2F4A39]'
                    : 'bg-[#6B8E78] hover:bg-[#587864] text-white'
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
