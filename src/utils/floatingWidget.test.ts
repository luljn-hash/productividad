import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_FLOATING_PREFS,
  clampFloatingOpacity,
  clampFloatingPosition,
  getActiveFloatingTimer,
  getDefaultFloatingPosition,
  getFloatingSurfaceBackground,
  isDocumentPipSupported,
  sanitizeFloatingPrefs,
} from './floatingWidget';

test('clampFloatingPosition keeps floating control inside viewport margins', () => {
  assert.deepEqual(clampFloatingPosition({ x: -20, y: 900 }, 120, 44, 390, 844, 12), {
    x: 12,
    y: 788,
  });
  assert.deepEqual(clampFloatingPosition({ x: 500, y: -10 }, 120, 44, 390, 844, 12), {
    x: 258,
    y: 12,
  });
});

test('getDefaultFloatingPosition places widget in bottom-right corner', () => {
  assert.deepEqual(getDefaultFloatingPosition(120, 44, 1440, 900, 16), {
    x: 1304,
    y: 840,
  });
});

test('getActiveFloatingTimer prioritizes whichever timer is currently running', () => {
  const pomodoroActive = getActiveFloatingTimer({
    viewMode: 'routine',
    step: 0,
    routineRunning: false,
    routineSecondsLeft: 180,
    pomodoroRunning: true,
    pomodoroSecondsLeft: 1490,
    pomodoroMinutes: 25,
  });
  assert.equal(pomodoroActive.mode, 'pomodoro');
  assert.equal(pomodoroActive.seconds, 1490);
  assert.equal(pomodoroActive.isRunning, true);

  const routineActive = getActiveFloatingTimer({
    viewMode: 'pomodoro',
    step: 2,
    routineRunning: true,
    routineSecondsLeft: 512,
    pomodoroRunning: false,
    pomodoroSecondsLeft: 1500,
    pomodoroMinutes: 25,
  });
  assert.equal(routineActive.mode, 'routine');
  assert.equal(routineActive.label, 'Luz natural');
  assert.equal(routineActive.seconds, 512);
});

test('getActiveFloatingTimer disables routine toggle on steps without countdown', () => {
  const step0 = getActiveFloatingTimer({
    viewMode: 'routine',
    step: 0,
    routineRunning: false,
    routineSecondsLeft: 180,
    pomodoroRunning: false,
    pomodoroSecondsLeft: 1500,
    pomodoroMinutes: 25,
  });
  assert.equal(step0.canToggleTimer, false);
  assert.equal(step0.label, 'Inicio');
});

test('isDocumentPipSupported checks for documentPictureInPicture.requestWindow', () => {
  assert.equal(isDocumentPipSupported(undefined), false);
  assert.equal(isDocumentPipSupported({} as Window), false);
  assert.equal(
    isDocumentPipSupported({
      documentPictureInPicture: { requestWindow: async () => ({} as Window) },
    } as unknown as Window),
    true
  );
});

test('floating window prefs default to dark translucent and clamp opacity safely', () => {
  assert.equal(DEFAULT_FLOATING_PREFS.theme, 'dark');
  assert.ok(DEFAULT_FLOATING_PREFS.opacity >= 0.7 && DEFAULT_FLOATING_PREFS.opacity < 1);

  assert.equal(clampFloatingOpacity(0.1), 0.35);
  assert.equal(clampFloatingOpacity(1.5), 1);
  assert.equal(clampFloatingOpacity('bad'), DEFAULT_FLOATING_PREFS.opacity);
  assert.equal(clampFloatingOpacity(0.726), 0.73);

  assert.deepEqual(sanitizeFloatingPrefs(null), DEFAULT_FLOATING_PREFS);
  assert.deepEqual(sanitizeFloatingPrefs({ theme: 'light', opacity: 0.65 }), {
    theme: 'light',
    opacity: 0.65,
  });
  assert.deepEqual(sanitizeFloatingPrefs({ theme: 'invalid', opacity: 0.1 }), {
    theme: 'dark',
    opacity: 0.35,
  });

  assert.equal(getFloatingSurfaceBackground('dark', 0.8), 'rgba(22, 26, 24, 0.8)');
  assert.equal(getFloatingSurfaceBackground('light', 0.9), 'rgba(255, 255, 255, 0.9)');
});

