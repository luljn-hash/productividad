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

test('bidirectional drag payload, color mapping, insert-before, move-to-yesterday, and next-day cleanup', async () => {
  const {
    clearDonePlannerBacklogItems,
    colorForPlannerMode,
    insertPlannerBacklogItemBefore,
    movePlannerSlotToYesterday,
    parsePlannerRowDragPayload,
    serializePlannerRowDragPayload,
  } = await import('./plannerBacklog');
  const { clearDoneFocusTasks, toggleFocusTaskDone } = await import('./focusTasks');
  type FocusTaskTemplate = import('./focusTasks').FocusTaskTemplate;

  const raw = serializePlannerRowDragPayload({
    slotKey: '10:00',
    text: 'Revisar maqueta',
    mode: 'focus',
    done: false,
  });
  assert.deepEqual(parsePlannerRowDragPayload(raw), {
    slotKey: '10:00',
    text: 'Revisar maqueta',
    mode: 'focus',
  });
  assert.equal(parsePlannerRowDragPayload('not-json'), null);

  assert.equal(colorForPlannerMode('focus'), 'lavender');
  assert.equal(colorForPlannerMode('urgente'), 'rose');
  assert.equal(colorForPlannerMode(undefined), 'sage');

  // Insert before specific item in Mi lista
  let backlog = addPlannerBacklogItem([], {
    kind: 'heading',
    text: 'Bloque 1',
    color: 'sage',
    id: 'h1',
  });
  backlog = addPlannerBacklogItem(backlog, {
    kind: 'task',
    text: 'Segunda',
    color: 'sky',
    id: 't2',
  });
  backlog = insertPlannerBacklogItemBefore(
    backlog,
    { text: 'Primera', mode: 'urgente', done: true, id: 't1' },
    't2'
  );
  assert.deepEqual(backlog.map((i) => i.id), ['h1', 't1', 't2']);
  assert.equal(backlog[1].color, 'rose');
  assert.equal(backlog[1].done, true);

  // Next-day cleanup removes done tasks while keeping headings & pending tasks
  const cleanedBacklog = clearDonePlannerBacklogItems(backlog);
  assert.deepEqual(cleanedBacklog.map((i) => i.id), ['h1', 't2']);

  // Focus task done toggle and next-day cleanup
  let focus: FocusTaskTemplate[] = [
    { id: 'f1', text: 'A', mode: 'focus' },
    { id: 'f2', text: 'B', mode: 'facil' },
  ];
  focus = toggleFocusTaskDone(focus, 'f1');
  assert.equal(focus[0].done, true);
  assert.deepEqual(clearDoneFocusTasks(focus).map((f) => f.id), ['f2']);

  // Moving a planner slot to De ayer empties the slot and preserves details
  const moved = movePlannerSlotToYesterday(
    {
      ayer_1: { text: 'Vieja', done: false },
      '10:00': { text: 'Nueva a ayer', done: true, mode: 'personas', note: 'Nota' },
    },
    '10:00'
  );
  assert.equal(moved['10:00'], undefined);
  assert.equal(moved.ayer_1?.text, 'Vieja');
  assert.equal(moved.ayer_2?.text, 'Nueva a ayer');
  assert.equal(moved.ayer_2?.done, true);
  assert.equal(moved.ayer_2?.mode, 'personas');
  assert.equal(moved.ayer_2?.note, 'Nota');

  const { mergeFocusTasksIntoBacklog, deriveFocusTasksFromBacklog } = await import('./plannerBacklog');
  const merged = mergeFocusTasksIntoBacklog(
    [
      { id: 'h-1', kind: 'heading', text: 'Semana', color: 'sage' },
      { id: 't-1', kind: 'task', text: 'Comprar café', color: 'sky', mode: 'facil', done: false },
    ],
    [
      { id: 'ft-dup', text: 'comprar café', mode: 'facil' },
      { id: 'ft-new', text: 'Llamar al taller', mode: 'urgente' },
    ]
  );
  assert.equal(merged.length, 3);
  assert.equal(merged[2].text, 'Llamar al taller');
  assert.equal(merged[2].color, 'rose');

  const derived = deriveFocusTasksFromBacklog([
    ...merged,
    { id: 't-done', kind: 'task', text: 'Ya hecha', color: 'forest', mode: 're', done: true },
  ]);
  assert.deepEqual(derived.map((d) => d.text), ['Comprar café', 'Llamar al taller']);
});
