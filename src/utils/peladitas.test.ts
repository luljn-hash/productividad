import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addPeladitaItem,
  computePeladitasStats,
  createDefaultPeladitasState,
  finalizePeladitasState,
  removePeladitaItem,
  sanitizePeladitasState,
  togglePeladitaDone,
  togglePeladitaFavorite,
  updatePeladitaItem,
} from './peladitas';

test('peladitas CRUD, live spaces, stats, and sanitization work cleanly', () => {
  const now = Date.UTC(2027, 0, 1, 18, 0, 0);
  let state = createDefaultPeladitasState();

  // Blank ignored
  state = addPeladitaItem(state, { text: '   ', nowMs: now });
  assert.equal(state.items.length, 0);

  state = addPeladitaItem(state, {
    text: '  Café helado al sol  ',
    category: 'antojo',
    favorite: true,
    nowMs: now,
  });
  const id = state.items[0].id;
  const todayKey = state.items[0].dateKey;
  assert.equal(state.items[0].text, 'Café helado al sol');
  assert.equal(state.items[0].category, 'antojo');
  assert.equal(state.items[0].favorite, true);

  state = updatePeladitaItem(state, id, { text: 'Café helado con canela ' });
  assert.equal(state.items[0].text, 'Café helado con canela ');
  state = finalizePeladitasState(state);
  assert.equal(state.items[0].text, 'Café helado con canela');

  state = togglePeladitaDone(state, id);
  state = togglePeladitaFavorite(state, id);
  const stats = computePeladitasStats(state, todayKey);
  assert.equal(stats.total, 1);
  assert.equal(stats.doneCount, 1);
  assert.equal(stats.pendingCount, 0);
  assert.equal(stats.favoriteCount, 0);
  assert.equal(stats.todayCount, 1);

  const sanitized = sanitizePeladitasState({
    items: [
      ...state.items,
      { id: 'empty', text: '  ', category: 'unknown' },
    ],
  });
  assert.equal(sanitized.items.length, 1);

  state = removePeladitaItem(state, id);
  assert.equal(state.items.length, 0);
});
