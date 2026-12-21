import assert from 'node:assert/strict';
import test from 'node:test';
import {
  HABIT_COLUMN_META,
  HABIT_COLUMN_ORDER,
  addHabitToColumn,
  countAllBoardHabitsProgress,
  countHabitProgress,
  createEmptyHabitColumns,
  removeHabitFromColumn,
  resetHabitColumnsChecks,
  sanitizeHabitColumns,
  toggleHabitInColumn,
  updateHabitTextInColumn,
} from './habitColumns';

test('habit column order matches requested 5 columns exactly', () => {
  assert.deepEqual(HABIT_COLUMN_ORDER, [
    'cuerpo',
    'orden',
    'efectividad',
    'snca',
    'hobbies',
  ]);
  assert.deepEqual(
    HABIT_COLUMN_ORDER.map((k) => HABIT_COLUMN_META[k].label),
    ['Cuerpo', 'Orden', 'Efectividad', 'SNCA', 'Hobbies']
  );
});

test('add, toggle, update, remove, and reset work across columns cleanly', () => {
  let state = createEmptyHabitColumns();
  state = addHabitToColumn(state, 'cuerpo', '  Estirar 10 min  ', 'c1');
  state = addHabitToColumn(state, 'snca', 'Revisar notas SNCA', 's1');
  state = addHabitToColumn(state, 'hobbies', '   ');

  assert.equal(state.cuerpo.length, 1);
  assert.equal(state.cuerpo[0].text, 'Estirar 10 min');
  assert.equal(state.snca.length, 1);
  assert.equal(state.hobbies.length, 0);

  state = toggleHabitInColumn(state, 'cuerpo', 'c1');
  assert.equal(state.cuerpo[0].done, true);

  state = updateHabitTextInColumn(state, 'cuerpo', 'c1', 'Caminar 20 min');
  assert.equal(state.cuerpo[0].text, 'Caminar 20 min');

  const progress = countHabitProgress(state.cuerpo);
  assert.deepEqual(progress, { done: 1, total: 1 });

  const totalProgress = countAllBoardHabitsProgress(
    [{ id: 'p1', text: 'Silencio', done: true }],
    state
  );
  assert.deepEqual(totalProgress, { done: 2, total: 3 });

  state = resetHabitColumnsChecks(state);
  assert.equal(state.cuerpo[0].done, false);

  state = removeHabitFromColumn(state, 'snca', 's1');
  assert.equal(state.snca.length, 0);
});

test('sanitizeHabitColumns filters corrupt records safely', () => {
  const clean = sanitizeHabitColumns({
    orden: [
      { id: 'o1', text: 'Limpiar mesa', done: true },
      { id: 'bad', text: 123, done: false },
      null,
    ],
    hobbies: 'invalid',
  });
  assert.equal(clean.orden.length, 1);
  assert.equal(clean.orden[0].text, 'Limpiar mesa');
  assert.equal(clean.hobbies.length, 0);
  assert.equal(clean.cuerpo.length, 0);
});
