import assert from 'node:assert/strict';
import test from 'node:test';
import {
  EVENING_REMINDER_MESSAGE,
  countPlannerEntries,
  formatPlannerEntriesForExport,
  generateHalfHourSlots,
  getCurrentHalfHourKey,
  getTimeOverrideMinutesFromSearch,
  shouldShowEveningReminder,
} from './dayPlanner';

test('generateHalfHourSlots generates 6 AM to 10 PM inclusive and full 24h cleanly', () => {
  const daySlots = generateHalfHourSlots(6, 22);
  assert.equal(daySlots[0], '06:00');
  assert.equal(daySlots[1], '06:30');
  assert.equal(daySlots[daySlots.length - 1], '22:00');
  assert.equal(daySlots.length, 33);

  const fullSlots = generateHalfHourSlots(0, 23);
  assert.equal(fullSlots[0], '00:00');
  assert.equal(fullSlots[fullSlots.length - 1], '23:30');
  assert.equal(fullSlots.length, 48);
});

test('getCurrentHalfHourKey snaps minutes down to :00 or :30', () => {
  assert.equal(getCurrentHalfHourKey(9 * 60 + 12), '09:00');
  assert.equal(getCurrentHalfHourKey(9 * 60 + 42), '09:30');
  assert.equal(getCurrentHalfHourKey(16 * 60), '16:00');
  assert.equal(getCurrentHalfHourKey(23 * 60 + 59), '23:30');
});

test('shouldShowEveningReminder activates strictly at 4:00 PM (16:00) and later', () => {
  assert.equal(shouldShowEveningReminder(15 * 60 + 59), false);
  assert.equal(shouldShowEveningReminder(16 * 60), true);
  assert.equal(shouldShowEveningReminder(21 * 60 + 30), true);
  assert.equal(
    EVENING_REMINDER_MESSAGE,
    'El objetivo es estar listo mañana temprano.'
  );
});

test('getTimeOverrideMinutesFromSearch parses valid hour and timeHHMM params', () => {
  assert.equal(getTimeOverrideMinutesFromSearch('?hour=16'), 16 * 60);
  assert.equal(getTimeOverrideMinutesFromSearch('?timeHHMM=14:30'), 14 * 60 + 30);
  assert.equal(getTimeOverrideMinutesFromSearch('?hour=25'), null);
  assert.equal(getTimeOverrideMinutesFromSearch(''), null);
});

test('countPlannerEntries and formatPlannerEntriesForExport summarize filled slots in chronological order', () => {
  const entries = {
    '14:30': { text: 'Revisar notas', done: false },
    '08:00': { text: 'Planificar mañana', done: true },
    '10:00': { text: '   ', done: false },
  };
  assert.deepEqual(countPlannerEntries(entries), { filled: 2, done: 1 });
  assert.deepEqual(formatPlannerEntriesForExport(entries), [
    '[x] 8:00 AM · Planificar mañana',
    '[ ] 2:30 PM · Revisar notas',
  ]);
});
