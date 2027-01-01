import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addFriendshipPerson,
  clearFriendshipPendingMessage,
  computeFriendshipStats,
  createDefaultFriendshipsState,
  filterAndSortFriendships,
  finalizeFriendshipsState,
  markFriendshipContactedToday,
  removeFriendshipPerson,
  sanitizeFriendshipsState,
  toggleFriendshipImportant,
  updateFriendshipPerson,
} from './friendships';

test('friendships CRUD, live space preservation, and stats work cleanly', () => {
  const now = Date.UTC(2027, 0, 1, 18, 0, 0);
  const today = '2027-01-01';
  let state = createDefaultFriendshipsState();

  state = addFriendshipPerson(state, {
    name: '  Ana López  ',
    circle: 'cercano',
    important: true,
    pendingMessage: 'Preguntar cómo va su proyecto',
    reminderDate: '2027-01-01',
    reminderNote: 'Mandar audio en la tarde',
    notes: 'Le encanta el café de olla',
    nowMs: now,
  });
  state = addFriendshipPerson(state, {
    name: 'Carlos Ruiz',
    circle: 'trabajo',
    important: false,
    reminderDate: '2027-01-10',
    nowMs: now,
  });

  assert.equal(state.people.length, 2);
  const anaId = state.people.find((p) => p.name === 'Ana López')!.id;

  // Live edit preserves trailing space
  state = updateFriendshipPerson(state, anaId, { notes: 'Café de olla y pan ' });
  assert.equal(
    state.people.find((p) => p.id === anaId)?.notes,
    'Café de olla y pan '
  );
  state = finalizeFriendshipsState(state);
  assert.equal(
    state.people.find((p) => p.id === anaId)?.notes,
    'Café de olla y pan'
  );

  const stats = computeFriendshipStats(state, today);
  assert.equal(stats.total, 2);
  assert.equal(stats.importantCount, 1);
  assert.equal(stats.pendingMessagesCount, 1);
  assert.equal(stats.dueRemindersCount, 1);
  assert.equal(stats.totalRemindersCount, 2);

  // Sorting places due reminder + pending + important first
  const sorted = filterAndSortFriendships(state.people, 'all', '', today);
  assert.equal(sorted[0].id, anaId);
  assert.equal(
    filterAndSortFriendships(state.people, 'pending', 'audio', today).length,
    1
  );

  state = clearFriendshipPendingMessage(state, anaId, today, now);
  assert.equal(state.people.find((p) => p.id === anaId)?.pendingMessage, '');
  assert.equal(state.people.find((p) => p.id === anaId)?.lastContactDate, today);

  state = toggleFriendshipImportant(state, anaId, now);
  assert.equal(state.people.find((p) => p.id === anaId)?.important, false);

  const carlosId = state.people.find((p) => p.name === 'Carlos Ruiz')!.id;
  state = markFriendshipContactedToday(state, carlosId, today, now);
  assert.equal(
    state.people.find((p) => p.id === carlosId)?.lastContactDate,
    today
  );

  const sanitized = sanitizeFriendshipsState({
    people: [
      ...state.people,
      { id: 'bad', name: '   ', circle: 'invalid' },
    ],
  });
  assert.equal(sanitized.people.length, 2);

  state = removeFriendshipPerson(state, carlosId);
  assert.equal(state.people.length, 1);
});
