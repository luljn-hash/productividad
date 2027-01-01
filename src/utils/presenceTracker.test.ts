import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_PRESENCE_CHECKLIST_TEXTS,
  DEFAULT_PRESENCE_TYPE,
  addPresenceChecklistItem,
  addPresenceSession,
  computePresenceStats,
  createDefaultPresenceState,
  finalizePresenceChecklist,
  formatPresenceDuration,
  removePresenceChecklistItem,
  removePresenceSession,
  resetPresenceChecklistChecks,
  restoreDefaultPresenceChecklist,
  sanitizePresenceState,
  setPresenceSelectedType,
  togglePresenceChecklistItem,
  updatePresenceChecklistItem,
} from './presenceTracker';

test('formatPresenceDuration formats seconds cleanly in MM:SS and H:MM:SS', () => {
  assert.equal(formatPresenceDuration(0), '00:00');
  assert.equal(formatPresenceDuration(65), '01:05');
  assert.equal(formatPresenceDuration(3661), '1:01:01');
  assert.equal(formatPresenceDuration(-10), '00:00');
});

test('computePresenceStats calculates record, historical average, and trailing 30-day average', () => {
  const now = Date.UTC(2026, 11, 31, 16, 0, 0);
  const daysAgo = (n: number) => new Date(now - n * 24 * 60 * 60 * 1000).toISOString();

  const stats = computePresenceStats(
    [
      { id: '1', createdAtISO: daysAgo(1), dateKey: '2026-12-30', durationSeconds: 120, type: 'mini_renovacion', note: '', checkedCount: 2, checklistTotal: 5 },
      { id: '2', createdAtISO: daysAgo(5), dateKey: '2026-12-26', durationSeconds: 240, type: 'mini_renovacion', note: '', checkedCount: 3, checklistTotal: 5 },
      { id: '3', createdAtISO: daysAgo(45), dateKey: '2026-11-16', durationSeconds: 600, type: 'practica', note: '', checkedCount: 5, checklistTotal: 5 },
    ],
    now
  );

  assert.equal(stats.count, 3);
  assert.equal(stats.recordSeconds, 600);
  assert.equal(stats.averageAllSeconds, 320); // (120 + 240 + 600) / 3
  assert.equal(stats.last30DaysCount, 2);
  assert.equal(stats.averageLast30DaysSeconds, 180); // (120 + 240) / 2

  const miniStats = computePresenceStats(
    [
      { id: '1', createdAtISO: daysAgo(1), dateKey: '2026-12-30', durationSeconds: 120, type: 'mini_renovacion', note: '', checkedCount: 2, checklistTotal: 5 },
      { id: '3', createdAtISO: daysAgo(2), dateKey: '2026-12-29', durationSeconds: 600, type: 'practica', note: '', checkedCount: 5, checklistTotal: 5 },
    ],
    now,
    'mini_renovacion'
  );
  assert.equal(miniStats.count, 1);
  assert.equal(miniStats.recordSeconds, 120);

  const practiceStats = computePresenceStats(
    [
      { id: '1', createdAtISO: daysAgo(1), dateKey: '2026-12-30', durationSeconds: 120, type: 'mini_renovacion', note: '', checkedCount: 2, checklistTotal: 5 },
      { id: '3', createdAtISO: daysAgo(2), dateKey: '2026-12-29', durationSeconds: 600, type: 'practica', note: '', checkedCount: 5, checklistTotal: 5 },
    ],
    now,
    'practica'
  );
  assert.equal(practiceStats.count, 1);
  assert.equal(practiceStats.recordSeconds, 600);
});

test('presence checklist editing preserves spaces while typing and finalizes cleanly', () => {
  let state = createDefaultPresenceState();
  assert.equal(state.checklist.length, DEFAULT_PRESENCE_CHECKLIST_TEXTS.length);

  const firstId = state.checklist[0].id;
  state = togglePresenceChecklistItem(state, firstId);
  assert.equal(state.checklist[0].checked, true);

  state = updatePresenceChecklistItem(state, firstId, 'Mirar la pared ');
  assert.equal(state.checklist[0].text, 'Mirar la pared ');

  state = finalizePresenceChecklist(state);
  assert.equal(state.checklist[0].text, 'Mirar la pared');

  state = addPresenceChecklistItem(state, '  Soltar la prisa  ');
  assert.equal(state.checklist[state.checklist.length - 1].text, 'Soltar la prisa');

  state = resetPresenceChecklistChecks(state);
  assert.ok(state.checklist.every((i) => !i.checked));

  const addedId = state.checklist[state.checklist.length - 1].id;
  state = removePresenceChecklistItem(state, addedId);
  assert.equal(state.checklist.length, DEFAULT_PRESENCE_CHECKLIST_TEXTS.length);

  state = restoreDefaultPresenceChecklist(state);
  assert.equal(state.checklist[0].text, DEFAULT_PRESENCE_CHECKLIST_TEXTS[0]);
});

test('addPresenceSession, removePresenceSession, and sanitizePresenceState validate safely', () => {
  let state = createDefaultPresenceState();
  const now = Date.UTC(2026, 11, 31, 15, 0, 0);

  // Zero-second session ignored
  state = addPresenceSession(state, { durationSeconds: 0, note: 'vacío', nowMs: now });
  assert.equal(state.sessions.length, 0);

  state = togglePresenceChecklistItem(state, state.checklist[0].id);
  state = addPresenceSession(state, { durationSeconds: 185, note: '  Pausa tranquila  ', nowMs: now });
  assert.equal(state.sessions.length, 1);
  assert.equal(state.sessions[0].durationSeconds, 185);
  assert.equal(state.sessions[0].type, DEFAULT_PRESENCE_TYPE);
  assert.equal(state.sessions[0].note, 'Pausa tranquila');
  assert.equal(state.sessions[0].checkedCount, 1);

  state = setPresenceSelectedType(state, 'practica');
  assert.equal(state.selectedType, 'practica');
  state = addPresenceSession(state, { durationSeconds: 420, note: 'Pared', nowMs: now });
  assert.equal(state.sessions[0].type, 'practica');

  const sanitized = sanitizePresenceState({
    selectedType: 'invalid',
    sessions: [
      ...state.sessions,
      { id: 'legacy', durationSeconds: 90, createdAtISO: new Date(now).toISOString() },
      { id: 'bad', durationSeconds: -5, createdAtISO: 'not-a-date' },
    ],
    checklist: [{ id: 'c1', text: '   ', checked: false }],
  });
  assert.equal(sanitized.selectedType, 'mini_renovacion');
  assert.equal(sanitized.sessions.length, 3);
  assert.equal(sanitized.sessions[2].type, 'mini_renovacion');
  assert.equal(sanitized.checklist.length, DEFAULT_PRESENCE_CHECKLIST_TEXTS.length);

  state = removePresenceSession(state, state.sessions[0].id);
  assert.equal(state.sessions.length, 1);
});
