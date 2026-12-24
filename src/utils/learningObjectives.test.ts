import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_LEARNING_TAGS,
  LEARNING_DIMENSIONS,
  addLearningObjective,
  filterLearningObjectivesByTag,
  getAvailableLearningTags,
  moveLearningObjectiveDimension,
  removeLearningObjective,
  sanitizeLearningObjectives,
  toggleLearningObjectiveDone,
  toggleLearningObjectiveTag,
  toggleLearningTag,
} from './learningObjectives';

test('default learning dimensions and tags match requested sets', () => {
  assert.deepEqual(
    LEARNING_DIMENSIONS.map((d) => d.label),
    ['Nuevos', 'A consolidar', 'Repaso']
  );
  assert.deepEqual(DEFAULT_LEARNING_TAGS, ['SNCA', 'soma', 'baile', 'portugués']);
});

test('add, move dimension, toggle done/tag, and remove learning objectives cleanly', () => {
  let list = addLearningObjective([], {
    text: 'Secuencia de giros básicos',
    dimension: 'nuevos',
    tags: ['baile', 'BAILE', '  soma  '],
    id: 'l1',
    createdAtISO: '2026-12-24T12:00:00.000Z',
  });
  assert.equal(list.length, 1);
  assert.deepEqual(list[0].tags, ['baile', 'soma']);
  assert.equal(list[0].dimension, 'nuevos');

  // Empty text is ignored
  assert.equal(
    addLearningObjective(list, {
      text: '   ',
      dimension: 'repaso',
      tags: ['SNCA'],
    }).length,
    1
  );

  list = moveLearningObjectiveDimension(list, 'l1', 'consolidar');
  assert.equal(list[0].dimension, 'consolidar');

  list = toggleLearningObjectiveDone(list, 'l1');
  assert.equal(list[0].done, true);

  list = toggleLearningObjectiveTag(list, 'l1', 'portugués');
  assert.deepEqual(list[0].tags, ['baile', 'soma', 'portugués']);

  list = toggleLearningObjectiveTag(list, 'l1', 'SOMA');
  assert.deepEqual(list[0].tags, ['baile', 'portugués']);

  list = addLearningObjective(list, {
    text: 'Respiración somática 4-6',
    dimension: 'repaso',
    tags: ['SNCA', 'soma'],
    id: 'l2',
    createdAtISO: '2026-12-24T12:01:00.000Z',
  });
  assert.equal(filterLearningObjectivesByTag(list, null).length, 2);
  assert.deepEqual(
    filterLearningObjectivesByTag(list, 'snca').map((i) => i.id),
    ['l2']
  );

  assert.deepEqual(toggleLearningTag(['SNCA'], 'baile'), ['SNCA', 'baile']);
  assert.deepEqual(toggleLearningTag(['SNCA', 'baile'], 'snca'), ['baile']);

  list = removeLearningObjective(list, 'l1');
  assert.deepEqual(
    list.map((i) => i.id),
    ['l2']
  );
});

test('sanitizeLearningObjectives drops invalid rows and keeps unique IDs and custom tags', () => {
  assert.deepEqual(sanitizeLearningObjectives(null), []);
  const cleaned = sanitizeLearningObjectives([
    null,
    { id: 'bad', text: '   ', dimension: 'nuevos', tags: [] },
    { id: 'x1', text: 'Vocabulario bar', dimension: 'unknown', tags: ['portugués', 'viaje'], done: 1 },
    { id: 'x1', text: 'Regulación', dimension: 'repaso', tags: ['SNCA', 42], done: false },
  ]);
  assert.equal(cleaned.length, 2);
  assert.notEqual(cleaned[0].id, cleaned[1].id);
  assert.equal(cleaned[0].dimension, 'nuevos');
  assert.deepEqual(cleaned[0].tags, ['portugués', 'viaje']);
  assert.equal(cleaned[0].done, true);
  assert.equal(cleaned[1].dimension, 'repaso');
  assert.deepEqual(cleaned[1].tags, ['SNCA']);
  assert.deepEqual(getAvailableLearningTags(cleaned), [
    'SNCA',
    'soma',
    'baile',
    'portugués',
    'viaje',
  ]);
});
