import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_REGULATION_TEXTS,
  addRegulationItem,
  createDefaultRegulationState,
  finalizeRegulationState,
  getBreathingPhase,
  removeRegulationItem,
  resetRegulationChecks,
  restoreDefaultRegulationItems,
  sanitizeRegulationState,
  toggleRegulationItem,
  updateRegulationItem,
} from './regulationChecklist';

test('regulation checklist default state and sanitization', () => {
  const def = createDefaultRegulationState();
  assert.equal(def.items.length, DEFAULT_REGULATION_TEXTS.length);
  assert.ok(def.items.every((item) => !item.checked));

  assert.equal(sanitizeRegulationState(null).items.length, DEFAULT_REGULATION_TEXTS.length);
  assert.equal(sanitizeRegulationState({ items: [] }).items.length, DEFAULT_REGULATION_TEXTS.length);

  const sanitized = sanitizeRegulationState({
    items: [
      { id: 'r1', text: '  Caminar 2 minutos  ', checked: true },
      { id: 'r1', text: 'Duplicado', checked: false },
      { id: 'r2', text: '   ', checked: false },
      null,
    ],
  });
  assert.equal(sanitized.items.length, 2);
  assert.equal(sanitized.items[0].id, 'r1');
  assert.equal(sanitized.items[0].text, 'Caminar 2 minutos');
  assert.equal(sanitized.items[0].checked, true);
  assert.notEqual(sanitized.items[1].id, 'r1');
});

test('regulation checklist mutations: toggle, add, update (with spaces), finalize, remove, reset, restore', () => {
  let state = createDefaultRegulationState();
  state = toggleRegulationItem(state, 'reg-1');
  assert.equal(state.items[0].checked, true);

  state = addRegulationItem(state, '  Abrir ventana  ', 'reg-custom');
  assert.equal(state.items.at(-1)?.id, 'reg-custom');
  assert.equal(state.items.at(-1)?.text, 'Abrir ventana');

  state = addRegulationItem(state, '   ');
  assert.equal(state.items.at(-1)?.id, 'reg-custom');

  // Typing a trailing space must be preserved so users can enter multi-word items
  state = updateRegulationItem(state, 'reg-custom', 'Abrir ventana ');
  assert.equal(state.items.at(-1)?.text, 'Abrir ventana ');

  state = updateRegulationItem(state, 'reg-custom', 'Abrir ventana y mirar el cielo');
  assert.equal(state.items.at(-1)?.text, 'Abrir ventana y mirar el cielo');

  state = updateRegulationItem(state, 'reg-custom', '  Pausa corta  ');
  assert.equal(finalizeRegulationState(state).items.at(-1)?.text, 'Pausa corta');

  state = resetRegulationChecks(state);
  assert.ok(state.items.every((i) => !i.checked));

  state = removeRegulationItem(state, 'reg-custom');
  assert.equal(state.items.length, DEFAULT_REGULATION_TEXTS.length);

  state = restoreDefaultRegulationItems();
  assert.equal(state.items.length, DEFAULT_REGULATION_TEXTS.length);
});

test('getBreathingPhase cycles calmly through 4-4-6 pattern', () => {
  assert.deepEqual(
    { label: getBreathingPhase(0).label, rem: getBreathingPhase(0).secondsRemaining },
    { label: 'Inhala', rem: 4 }
  );
  assert.deepEqual(
    { label: getBreathingPhase(3).label, rem: getBreathingPhase(3).secondsRemaining },
    { label: 'Inhala', rem: 1 }
  );
  assert.deepEqual(
    { label: getBreathingPhase(4).label, rem: getBreathingPhase(4).secondsRemaining },
    { label: 'Sostén', rem: 4 }
  );
  assert.deepEqual(
    { label: getBreathingPhase(8).label, rem: getBreathingPhase(8).secondsRemaining },
    { label: 'Exhala', rem: 6 }
  );
  assert.deepEqual(
    { label: getBreathingPhase(14).label, rem: getBreathingPhase(14).secondsRemaining },
    { label: 'Inhala', rem: 4 }
  );
});
