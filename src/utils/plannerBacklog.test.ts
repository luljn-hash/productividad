import test from 'node:test';
import assert from 'node:assert/strict';
import {
  EXTERNAL_DRAG_TEXT_PREFIX,
  addPlannerBacklogItem,
  finalizePlannerBacklog,
  parseExternalDragPayload,
  placeExternalTaskInPlannerSlot,
  removePlannerBacklogItem,
  reorderPlannerBacklogItems,
  sanitizePlannerBacklog,
  serializeExternalDragPayload,
  updatePlannerBacklogItem,
} from './plannerBacklog';

test('plannerBacklog CRUD preserves spaces while typing and finalizes cleanly', () => {
  let list = addPlannerBacklogItem([], {
    kind: 'heading',
    text: 'Pendientes de casa',
    color: 'terracotta',
    id: 'h-1',
  });
  list = addPlannerBacklogItem(list, {
    kind: 'task',
    text: 'Comprar café',
    color: 'sky',
    id: 't-1',
  });

  assert.equal(list.length, 2);
  assert.equal(list[0].kind, 'heading');
  assert.equal(list[0].mode, undefined);
  assert.equal(list[1].kind, 'task');
  assert.equal(list[1].mode, 'facil');

  list = updatePlannerBacklogItem(list, 't-1', { text: 'Comprar café molido ' });
  assert.equal(list[1].text, 'Comprar café molido ');

  list = updatePlannerBacklogItem(list, 't-1', { color: 'rose', done: true });
  assert.equal(list[1].color, 'rose');
  assert.equal(list[1].mode, 'urgente');
  assert.equal(list[1].done, true);

  const finalized = finalizePlannerBacklog(list);
  assert.equal(finalized[1].text, 'Comprar café molido');

  const reordered = reorderPlannerBacklogItems(finalized, 't-1', 'h-1');
  assert.equal(reordered[0].id, 't-1');
  assert.equal(reordered[1].id, 'h-1');

  const removed = removePlannerBacklogItem(reordered, 't-1');
  assert.equal(removed.length, 1);
  assert.equal(removed[0].id, 'h-1');
});

test('sanitizePlannerBacklog filters invalid entries and deduplicates ids', () => {
  const clean = sanitizePlannerBacklog([
    null,
    { id: 'a', kind: 'task', text: '   ', color: 'sage' },
    { id: 'dup', kind: 'heading', text: 'Bloque A', color: 'invalid_color' },
    { id: 'dup', kind: 'task', text: 'Tarea real', color: 'lavender', done: true },
  ]);
  assert.equal(clean.length, 2);
  assert.equal(clean[0].color, 'sage');
  assert.equal(clean[0].kind, 'heading');
  assert.notEqual(clean[0].id, clean[1].id);
  assert.equal(clean[1].color, 'lavender');
  assert.equal(clean[1].done, true);
});

test('external drag payload round-trips with and without text fallback prefix', () => {
  const payload = {
    source: 'custom' as const,
    id: 'pbt-1',
    text: 'Escribir correo a galería',
    mode: 'focus' as const,
    color: 'lavender' as const,
  };
  const serialized = serializeExternalDragPayload(payload);
  assert.deepEqual(parseExternalDragPayload(serialized), payload);
  assert.deepEqual(
    parseExternalDragPayload(`${EXTERNAL_DRAG_TEXT_PREFIX}${serialized}`),
    payload
  );
  assert.equal(parseExternalDragPayload('09:30'), null);
  assert.equal(parseExternalDragPayload('ayer_1'), null);
});

test('placeExternalTaskInPlannerSlot places into empty slot or shifts occupied task safely', () => {
  const slots = ['09:00', '09:30', '10:00'];

  const emptyRes = placeExternalTaskInPlannerSlot(
    {},
    '09:00',
    { text: 'Revisar notas', mode: 'focus' },
    slots
  );
  assert.equal(emptyRes.placedKey, '09:00');
  assert.equal(emptyRes.displacedToKey, null);
  assert.equal(emptyRes.entries['09:00'].text, 'Revisar notas');
  assert.equal(emptyRes.entries['09:00'].mode, 'focus');

  const occupiedRes = placeExternalTaskInPlannerSlot(
    {
      '09:00': { text: 'Tarea existente', done: false, mode: 'facil' },
    },
    '09:00',
    { text: 'Urgente nueva', mode: 'urgente' },
    slots
  );
  assert.equal(occupiedRes.placedKey, '09:00');
  assert.equal(occupiedRes.displacedToKey, '09:30');
  assert.equal(occupiedRes.entries['09:00'].text, 'Urgente nueva');
  assert.equal(occupiedRes.entries['09:30'].text, 'Tarea existente');
  assert.equal(occupiedRes.entries['09:30'].mode, 'facil');
});
