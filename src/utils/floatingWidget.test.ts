import assert from 'node:assert/strict';
import test from 'node:test';
import {
  clampFloatingPosition,
  getActiveFloatingTimer,
  getDefaultFloatingPosition,
  isDocumentPipSupported,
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
