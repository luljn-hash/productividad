import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildMailtoHref,
  computeFastingRemainingSeconds,
  computeFastingTargetTimestamp,
  formatDurationHMS,
  formatTime12Hour,
  formatTimeMMSS,
  getDurationSeconds,
  getHalfwayTargetSeconds,
  getInitialStepFromSearch,
  getMovementMinutesLabel,
  getMovementSeconds,
  isValidEmail,
  resolveInitialRoutineStep,
  sanitizeRoutineProgress,
  shouldTriggerEndTts,
  shouldTriggerHalfwayTts,
} from './anclaLogic';

test('isValidEmail validates basic email addresses cleanly', () => {
  assert.equal(isValidEmail('usuario@ejemplo.com'), true);
  assert.equal(isValidEmail('  ana@ejemplo.es '), true);
  assert.equal(isValidEmail(''), false);
  assert.equal(isValidEmail('sin-arroba.com'), false);
  assert.equal(isValidEmail('usuario@dominio'), false);
});

test('halfway and end TTS triggers fire exactly once at the expected seconds', () => {
  assert.equal(getHalfwayTargetSeconds(180), 90);
  assert.equal(getHalfwayTargetSeconds(90), 45);
  assert.equal(getHalfwayTargetSeconds(1), 0);

  assert.equal(shouldTriggerHalfwayTts(91, 90, 180, false), true);
  assert.equal(shouldTriggerHalfwayTts(90, 89, 180, true), false);
  assert.equal(shouldTriggerHalfwayTts(92, 91, 180, false), false);
  assert.equal(shouldTriggerHalfwayTts(1, 0, 2, false), false);

  assert.equal(shouldTriggerEndTts(1, 0), true);
  assert.equal(shouldTriggerEndTts(0, 0), false);
  assert.equal(shouldTriggerEndTts(2, 1), false);
});

test('getDurationSeconds halves timer durations when energy is low', () => {
  assert.equal(getDurationSeconds(180, 'normal'), 180);
  assert.equal(getDurationSeconds(180, 'low'), 90);
  assert.equal(getDurationSeconds(600, 'low'), 300);
  assert.equal(getDurationSeconds(300, 'low'), 150);
});

test('getMovementSeconds & label adjust cleanly for low and normal energy', () => {
  assert.equal(getMovementSeconds('gentle', 'normal'), 600);
  assert.equal(getMovementSeconds('gentle', 'low'), 300);
  assert.equal(getMovementSeconds('normal', 'normal'), 1200);
  assert.equal(getMovementSeconds('normal', 'low'), 600);
  assert.equal(getMovementSeconds('intense', 'normal'), 1800);
  assert.equal(getMovementSeconds('intense', 'low'), 900);
  assert.equal(getMovementMinutesLabel(20, 'low'), 10);
});

test('formatTimeMMSS formats minutes and seconds with zero padding', () => {
  assert.equal(formatTimeMMSS(180), '03:00');
  assert.equal(formatTimeMMSS(90), '01:30');
  assert.equal(formatTimeMMSS(5), '00:05');
  assert.equal(formatTimeMMSS(-10), '00:00');
});

test('formatDurationHMS formats fasting remaining durations', () => {
  assert.equal(formatDurationHMS(3665), '1h 01m 05s');
  assert.equal(formatDurationHMS(125), '2m 05s');
  assert.equal(formatDurationHMS(0), '0m 00s');
});

test('formatTime12Hour formats HH:MM to readable 12h clock', () => {
  assert.equal(formatTime12Hour('11:00'), '11:00 AM');
  assert.equal(formatTime12Hour('12:00'), '12:00 PM');
  assert.equal(formatTime12Hour('13:30'), '1:30 PM');
});

test('computeFastingTargetTimestamp rolls to next day when target hour has passed', () => {
  const morningNow = new Date(2026, 11, 18, 9, 0, 0).getTime();
  const noonTarget = computeFastingTargetTimestamp('12:00', morningNow);
  assert.equal(
    computeFastingRemainingSeconds(noonTarget, morningNow),
    3 * 3600
  );

  const afternoonNow = new Date(2026, 11, 18, 14, 0, 0).getTime();
  const tomorrowNoon = computeFastingTargetTimestamp('12:00', afternoonNow);
  assert.equal(
    computeFastingRemainingSeconds(tomorrowNoon, afternoonNow),
    22 * 3600
  );
});

test('buildMailtoHref creates valid encoded mailto URI for any recipient', () => {
  const href = buildMailtoHref(
    'usuario@ejemplo.com',
    'Simplificar la entrada',
    'Terminar prototipo'
  );
  assert.ok(href.startsWith('mailto:usuario%40ejemplo.com?subject='));
  assert.ok(href.includes('Simplificar%20la%20entrada'));
  assert.ok(href.includes('Terminar%20prototipo'));
});

test('getInitialStepFromSearch supports autostart=1 and valid step query params', () => {
  assert.equal(getInitialStepFromSearch('?autostart=1'), 1);
  assert.equal(getInitialStepFromSearch('?step=4'), 4);
  assert.equal(getInitialStepFromSearch(''), 0);
});

test('resolveInitialRoutineStep restores same-day progress and resets on a new day', () => {
  const storedToday = sanitizeRoutineProgress({
    dateKey: '2026-12-24',
    step: 5,
    energy: 'low',
  });
  assert.deepEqual(storedToday, {
    dateKey: '2026-12-24',
    step: 5,
    energy: 'low',
  });
  assert.equal(resolveInitialRoutineStep('', storedToday, '2026-12-24'), 5);
  assert.equal(resolveInitialRoutineStep('', storedToday, '2026-12-25'), 0);
  assert.equal(resolveInitialRoutineStep('?step=2', storedToday, '2026-12-24'), 2);
  assert.equal(resolveInitialRoutineStep('?autostart=1', storedToday, '2026-12-24'), 1);
  assert.equal(sanitizeRoutineProgress({ dateKey: 'bad', step: 2 }), null);
  assert.equal(sanitizeRoutineProgress({ dateKey: '2026-12-24', step: 9 }), null);
});
