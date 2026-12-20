import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_SUNDAY_CHECKLIST,
  countSundayProgress,
  isSundayDate,
  moveSundayItem,
  shouldAutoOpenSundayTab,
} from './sundayChecklist';

test('isSundayDate and shouldAutoOpenSundayTab detect Sundays and explicit URL overrides', () => {
  // 2026-12-20 is a Sunday; 2026-12-21 is a Monday
  const sunday = new Date(2026, 11, 20, 9, 0);
  const monday = new Date(2026, 11, 21, 9, 0);

  assert.equal(isSundayDate(sunday), true);
  assert.equal(isSundayDate(monday), false);

  assert.equal(shouldAutoOpenSundayTab('', sunday), true);
  assert.equal(shouldAutoOpenSundayTab('', monday), false);
  assert.equal(shouldAutoOpenSundayTab('?day=sunday', monday), true);
  assert.equal(shouldAutoOpenSundayTab('?mode=sunday', monday), true);
  assert.equal(shouldAutoOpenSundayTab('?mode=dashboard', sunday), false);
  assert.equal(shouldAutoOpenSundayTab('?mode=routine', sunday), false);
  assert.equal(shouldAutoOpenSundayTab('?mode=pomodoro', sunday), false);
});

test('moveSundayItem reorders items safely within bounds', () => {
  const items = DEFAULT_SUNDAY_CHECKLIST.slice(0, 3);
  assert.equal(moveSundayItem(items, 'sun-1', 'up')[0].id, 'sun-1');
  assert.equal(moveSundayItem(items, 'sun-3', 'down')[2].id, 'sun-3');

  const movedUp = moveSundayItem(items, 'sun-2', 'up');
  assert.deepEqual(
    movedUp.map((i) => i.id),
    ['sun-2', 'sun-1', 'sun-3']
  );

  const movedDown = moveSundayItem(items, 'sun-1', 'down');
  assert.deepEqual(
    movedDown.map((i) => i.id),
    ['sun-2', 'sun-1', 'sun-3']
  );
});

test('countSundayProgress tracks checked items and allDone state', () => {
  const empty = countSundayProgress([]);
  assert.deepEqual(empty, { done: 0, total: 0, allDone: false });

  const partial = countSundayProgress([
    { id: '1', text: 'A', done: true },
    { id: '2', text: 'B', done: false },
  ]);
  assert.deepEqual(partial, { done: 1, total: 2, allDone: false });

  const complete = countSundayProgress([
    { id: '1', text: 'A', done: true },
    { id: '2', text: 'B', done: true },
  ]);
  assert.deepEqual(complete, { done: 2, total: 2, allDone: true });
});
