import { RoutineStep } from './anclaLogic';

export interface FloatingPosition {
  x: number;
  y: number;
}

export interface DocumentPipWindowLike extends Window {
  document: Document;
}

export interface DocumentPipApiLike {
  requestWindow: (options?: {
    width?: number;
    height?: number;
  }) => Promise<DocumentPipWindowLike>;
  window?: DocumentPipWindowLike | null;
}

export function isDocumentPipSupported(
  win: Window | undefined = typeof window !== 'undefined' ? window : undefined
): boolean {
  if (!win) return false;
  const api = (win as unknown as { documentPictureInPicture?: DocumentPipApiLike })
    .documentPictureInPicture;
  return Boolean(api && typeof api.requestWindow === 'function');
}

export function clampFloatingPosition(
  pos: FloatingPosition,
  elementWidth: number,
  elementHeight: number,
  viewportWidth: number,
  viewportHeight: number,
  margin = 12
): FloatingPosition {
  const maxX = Math.max(margin, viewportWidth - elementWidth - margin);
  const maxY = Math.max(margin, viewportHeight - elementHeight - margin);
  return {
    x: Math.min(Math.max(margin, Math.round(pos.x)), Math.round(maxX)),
    y: Math.min(Math.max(margin, Math.round(pos.y)), Math.round(maxY)),
  };
}

export function getDefaultFloatingPosition(
  elementWidth: number,
  elementHeight: number,
  viewportWidth: number,
  viewportHeight: number,
  margin = 16
): FloatingPosition {
  return clampFloatingPosition(
    {
      x: viewportWidth - elementWidth - margin,
      y: viewportHeight - elementHeight - margin,
    },
    elementWidth,
    elementHeight,
    viewportWidth,
    viewportHeight,
    margin
  );
}

const STEP_SHORT_LABELS: Record<RoutineStep, string> = {
  0: 'Inicio',
  1: 'Respiración',
  2: 'Luz natural',
  3: 'Movimiento',
  4: 'Ayuno',
  5: 'Claridad',
  6: 'Resumen',
};

export interface ActiveFloatingTimer {
  mode: 'routine' | 'pomodoro';
  label: string;
  seconds: number;
  isRunning: boolean;
  canToggleTimer: boolean;
}

export function getActiveFloatingTimer(params: {
  viewMode: 'routine' | 'pomodoro';
  step: RoutineStep;
  routineRunning: boolean;
  routineSecondsLeft: number;
  pomodoroRunning: boolean;
  pomodoroSecondsLeft: number;
  pomodoroMinutes: number;
}): ActiveFloatingTimer {
  const routineHasTimer =
    params.step === 1 || params.step === 2 || params.step === 3 || params.step === 5;

  if (params.pomodoroRunning) {
    return {
      mode: 'pomodoro',
      label: `Pomodoro (${params.pomodoroMinutes} min)`,
      seconds: params.pomodoroSecondsLeft,
      isRunning: true,
      canToggleTimer: true,
    };
  }

  if (params.routineRunning && routineHasTimer) {
    return {
      mode: 'routine',
      label: STEP_SHORT_LABELS[params.step],
      seconds: params.routineSecondsLeft,
      isRunning: true,
      canToggleTimer: true,
    };
  }

  if (params.viewMode === 'pomodoro') {
    return {
      mode: 'pomodoro',
      label: `Pomodoro (${params.pomodoroMinutes} min)`,
      seconds: params.pomodoroSecondsLeft,
      isRunning: false,
      canToggleTimer: true,
    };
  }

  return {
    mode: 'routine',
    label: STEP_SHORT_LABELS[params.step],
    seconds: routineHasTimer ? params.routineSecondsLeft : params.pomodoroSecondsLeft,
    isRunning: false,
    canToggleTimer: routineHasTimer,
  };
}

export type FloatingTheme = 'dark' | 'light';

export interface FloatingWindowPrefs {
  theme: FloatingTheme;
  /** Surface opacity between 0.35 and 1.0 */
  opacity: number;
}

export const FLOATING_MIN_OPACITY = 0.35;
export const FLOATING_MAX_OPACITY = 1;

export const DEFAULT_FLOATING_PREFS: FloatingWindowPrefs = {
  theme: 'dark',
  opacity: 0.86,
};

export function clampFloatingOpacity(raw: unknown): number {
  const num = typeof raw === 'number' ? raw : Number(raw);
  if (!Number.isFinite(num)) return DEFAULT_FLOATING_PREFS.opacity;
  const clamped = Math.min(
    FLOATING_MAX_OPACITY,
    Math.max(FLOATING_MIN_OPACITY, num)
  );
  return Math.round(clamped * 100) / 100;
}

export function sanitizeFloatingPrefs(raw: unknown): FloatingWindowPrefs {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ...DEFAULT_FLOATING_PREFS };
  }
  const obj = raw as Partial<FloatingWindowPrefs>;
  return {
    theme: obj.theme === 'light' ? 'light' : 'dark',
    opacity: clampFloatingOpacity(obj.opacity),
  };
}

export function getFloatingSurfaceBackground(
  theme: FloatingTheme,
  opacity: number
): string {
  const alpha = clampFloatingOpacity(opacity);
  return theme === 'dark'
    ? `rgba(22, 26, 24, ${alpha})`
    : `rgba(255, 255, 255, ${alpha})`;
}

export function getFloatingHeaderBackground(
  theme: FloatingTheme,
  opacity: number
): string {
  const alpha = clampFloatingOpacity(opacity);
  const headerAlpha = Math.min(1, Math.round((alpha + 0.06) * 100) / 100);
  return theme === 'dark'
    ? `rgba(17, 21, 19, ${headerAlpha})`
    : `rgba(250, 248, 244, ${headerAlpha})`;
}

