import assert from 'node:assert/strict';
import test from 'node:test';
import {
  addFocusTaskTemplate,
  getFocusTasksForMode,
  removeFocusTaskTemplate,
  sanitizeFocusTaskTemplates,
  sortFocusTasksForSlot,
} from './focusTasks';

test('addFocusTaskTemplate trims text, prevents duplicate mode+text, and assigns mode', () => {
  let list = addFocusTaskTemplate([], '  Revisar métricas  ', 'focus', 'f1');
  assert.equal(list.length, 1);
  assert.deepEqual(list[0], { id: 'f1', text: 'Revisar métricas', mode: 'focus' });

  // Duplicate in same mode (case-insensitive) is ignored
  list = addFocusTaskTemplate(list, 'revisar métricas', 'focus', 'f2');
  assert.equal(list.length, 1);

  // Same text in different mode is allowed
  list = addFocusTaskTemplate(list, 'Revisar métricas', 'facil', 'f3');
  assert.equal(list.length, 2);

  // Empty text is ignored
  list = addFocusTaskTemplate(list, '   ', 're', 'f4');
  assert.equal(list.length, 2);
});

test('removeFocusTaskTemplate, getFocusTasksForMode, and sortFocusTasksForSlot work cleanly', () => {
  const base = [
    { id: '1', text: 'Arquitectura', mode: 'focus' as const },
    { id: '2', text: 'Caminar 15 min', mode: 're' as const },
    { id: '3', text: 'Responder correos', mode: 'facil' as const },
    { id: '4', text: 'Escribir borrador', mode: 'focus' as const },
  ];

  assert.equal(getFocusTasksForMode(base, 'focus').length, 2);
  assert.equal(getFocusTasksForMode(base, 'all').length, 4);

  const sortedForFacil = sortFocusTasksForSlot(base, 'facil');
  assert.equal(sortedForFacil[0].id, '3');
  assert.equal(sortedForFacil.length, 4);

  const removed = removeFocusTaskTemplate(base, '2');
  assert.equal(removed.length, 3);
  assert.equal(removed.find((t) => t.id === '2'), undefined);
});

test('sanitizeFocusTaskTemplates drops malformed items and defaults invalid mode to focus', () => {
  const clean = sanitizeFocusTaskTemplates([
    { id: 'a', text: 'Bloque profundo', mode: 'focus' },
    { id: 'b', text: 'Llamar a casa', mode: 'invalid-mode' },
    { id: 'c', text: '   ', mode: 'facil' },
    null,
    'bad',
    { id: 'a', text: 'ID repetido', mode: 'personas' },
    { id: 'u1', text: 'Pagar renta', mode: 'urgente' },
  ]);
  assert.equal(clean.length, 4);
  assert.equal(clean[0].id, 'a');
  assert.equal(clean[1].mode, 'focus');
  assert.notEqual(clean[2].id, 'a');
  assert.equal(clean[2].mode, 'personas');
  assert.equal(clean[3].mode, 'urgente');
});
