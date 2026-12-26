import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_DAY_CLOSING_ITEMS,
  cloneDefaultDayClosingItems,
  countCompletedDayClosing,
  moveDayClosingItem,
  sanitizeDayClosingChecks,
  sanitizeDayClosingItems,
  toggleDayClosingCheck,
} from './dayClosingChecklist';

test('default day closing checklist includes preparing tomorrow and audios', () => {
  const items = cloneDefaultDayClosingItems();
  assert.ok(items.length >= 2);
  assert.ok(items.some((i) => /dejar todo listo para mañana/i.test(i.text)));
  assert.ok(items.some((i) => /audios.*mañana/i.test(i.text)));
  assert.equal(items.length, DEFAULT_DAY_CLOSING_ITEMS.length);
});

test('sanitizeDayClosingItems trims entries, dedupes ids, and falls back to defaults', () => {
  assert.equal(sanitizeDayClosingItems(null).length, DEFAULT_DAY_CLOSING_ITEMS.length);
  assert.equal(sanitizeDayClosingItems([]).length, DEFAULT_DAY_CLOSING_ITEMS.length);

  const clean = sanitizeDayClosingItems([
    { id: 'c1', text: '  Preparar ropa  ', note: '  Para las 7am  ' },
    { id: 'c1', text: 'Tener audios', note: '' },
    { id: 'empty', text: '   ', note: '   ' },
  ]);
  assert.equal(clean.length, 2);
  assert.equal(clean[0].id, 'c1');
  assert.equal(clean[0].text, 'Preparar ropa');
  assert.equal(clean[0].note, 'Para las 7am');
  assert.notEqual(clean[1].id, 'c1');
});

test('sanitizeDayClosingChecks resets when date changes', () => {
  assert.deepEqual(
    sanitizeDayClosingChecks(
      { dateKey: '2026-12-25', checkedIds: ['close-1'] },
      '2026-12-26'
    ),
    { dateKey: '2026-12-26', checkedIds: [] }
  );
  assert.deepEqual(
    sanitizeDayClosingChecks(
      { dateKey: '2026-12-26', checkedIds: ['close-1', 'close-1', ''] },
      '2026-12-26'
    ),
    { dateKey: '2026-12-26', checkedIds: ['close-1'] }
  );
});

test('toggle, move, and countCompletedDayClosing behave immutably', () => {
  const afterAdd = toggleDayClosingCheck([], 'close-1');
  assert.deepEqual(afterAdd, ['close-1']);
  const afterRemove = toggleDayClosingCheck(afterAdd, 'close-1');
  assert.deepEqual(afterRemove, []);

  const items = cloneDefaultDayClosingItems();
  const moved = moveDayClosingItem(items, items[1].id, 'up');
  assert.equal(moved[0].id, items[1].id);
  assert.equal(items[0].id, DEFAULT_DAY_CLOSING_ITEMS[0].id);

  assert.deepEqual(countCompletedDayClosing(items, ['close-1', 'close-2']), {
    done: 2,
    total: items.length,
    allDone: false,
  });
  assert.equal(
    countCompletedDayClosing(items, items.map((i) => i.id)).allDone,
    true
  );
});
