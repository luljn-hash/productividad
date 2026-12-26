import assert from 'node:assert/strict';
import test from 'node:test';
import {
  GROWTH_AREA_STATUS_META,
  addGrowthAreaColumn,
  addGrowthAreaItem,
  countGrowthAreasByStatus,
  createDefaultGrowthAreas,
  cycleGrowthAreaStatus,
  moveGrowthAreaColumn,
  moveLinkedHabitBetweenAreas,
  parseGrowthAreaStatus,
  removeGrowthAreaColumn,
  removeGrowthAreaItem,
  sanitizeGrowthAreas,
  toggleLinkedHabitOnArea,
  updateGrowthAreaColumn,
  updateGrowthAreaItem,
} from './growthAreas';

test('createDefaultGrowthAreas seeds the 7 requested columns and status colors', () => {
  const areas = createDefaultGrowthAreas();
  assert.deepEqual(
    areas.map((a) => a.title),
    ['SNCA', 'Enfoque', 'Regulación', 'Pareja', 'Social', 'Cuerpo', 'Orden']
  );
  assert.equal(GROWTH_AREA_STATUS_META.integrado.dotColor, '#3A78B5');
  assert.equal(GROWTH_AREA_STATUS_META.por_empezar.dotColor, '#C94A4A');
  assert.equal(GROWTH_AREA_STATUS_META.trabajando.dotColor, '#C99A2E');
  assert.equal(GROWTH_AREA_STATUS_META.expandiendo.dotColor, '#3D8B5B');
});

test('column CRUD, reorder, status cycling, and habit linking work cleanly', () => {
  let areas = createDefaultGrowthAreas();
  areas = addGrowthAreaColumn(areas, 'Creatividad', 'expandiendo', 'area-creat');
  assert.equal(areas.length, 8);
  assert.equal(areas[7].status, 'expandiendo');

  areas = updateGrowthAreaColumn(areas, 'area-pareja', {
    title: 'Pareja consciente',
    status: 'integrado',
  });
  assert.equal(areas[3].title, 'Pareja consciente');
  assert.equal(areas[3].status, 'integrado');

  areas = moveGrowthAreaColumn(areas, 'area-creat', -1);
  assert.equal(areas[6].id, 'area-creat');
  assert.equal(areas[7].id, 'area-orden');

  areas = toggleLinkedHabitOnArea(areas, 'area-snca', 'ph-f5');
  areas = toggleLinkedHabitOnArea(areas, 'area-snca', 'hh-t1');
  assert.deepEqual(areas[0].linkedHabitIds, ['ph-f5', 'hh-t1']);
  areas = toggleLinkedHabitOnArea(areas, 'area-snca', 'ph-f5');
  assert.deepEqual(areas[0].linkedHabitIds, ['hh-t1']);

  assert.equal(cycleGrowthAreaStatus('por_empezar'), 'trabajando');
  assert.equal(cycleGrowthAreaStatus('trabajando'), 'expandiendo');
  assert.equal(cycleGrowthAreaStatus('expandiendo'), 'integrado');
  assert.equal(cycleGrowthAreaStatus('integrado'), 'por_empezar');

  areas = removeGrowthAreaColumn(areas, 'area-creat');
  assert.equal(areas.length, 7);
});

test('item CRUD, status parsing, counts, and sanitizeGrowthAreas handle messy input', () => {
  let areas = createDefaultGrowthAreas();
  areas = addGrowthAreaItem(areas, 'area-snca', {
    id: 'it-1',
    text: 'Respiración lenta antes de hablar',
    status: 'trabajando',
    note: '2 minutos',
  });
  assert.equal(areas[0].items.length, 1);
  assert.equal(areas[0].items[0].note, '2 minutos');

  areas = updateGrowthAreaItem(areas, 'area-snca', 'it-1', {
    status: 'integrado',
    note: '',
  });
  assert.equal(areas[0].items[0].status, 'integrado');
  assert.equal(areas[0].items[0].note, undefined);

  areas = removeGrowthAreaItem(areas, 'area-snca', 'it-1');
  assert.equal(areas[0].items.length, 0);

  assert.equal(parseGrowthAreaStatus('Integrados'), 'integrado');
  assert.equal(parseGrowthAreaStatus('Expandiendo'), 'expandiendo');
  assert.equal(parseGrowthAreaStatus('Trabajando'), 'trabajando');
  assert.equal(parseGrowthAreaStatus('Por empezar'), 'por_empezar');

  const counts = countGrowthAreasByStatus(areas);
  assert.equal(
    counts.por_empezar + counts.trabajando + counts.expandiendo + counts.integrado,
    7
  );

  const sanitized = sanitizeGrowthAreas([
    {
      id: 'c1',
      title: '  Cuerpo  ',
      status: 'Expandiendo',
      linkedHabitIds: ['ph-f9', 'ph-f9', 42, ' '],
      items: [
        { id: 'i1', text: 'Fuerza 3x semana', status: 'integrados' },
        { id: 'i2', text: '   ' },
      ],
    },
    { id: 'bad', title: '' },
  ]);
  assert.equal(sanitized.length, 1);
  assert.equal(sanitized[0].title, 'Cuerpo');
  assert.equal(sanitized[0].status, 'expandiendo');
  assert.deepEqual(sanitized[0].linkedHabitIds, ['ph-f9']);
  assert.equal(sanitized[0].items.length, 1);
  assert.equal(sanitized[0].items[0].status, 'integrado');

  // Empty array falls back to defaults
  assert.equal(sanitizeGrowthAreas([]).length, 7);
});

test('cada hábito pertenece a una sola área y se puede mover entre áreas sin duplicarse', () => {
  let areas = createDefaultGrowthAreas();
  areas = toggleLinkedHabitOnArea(areas, 'area-snca', 'ph-f5');
  assert.deepEqual(areas[0].linkedHabitIds, ['ph-f5']);

  // Assigning the same habit to another area removes it from the previous one
  areas = toggleLinkedHabitOnArea(areas, 'area-enfoque', 'ph-f5');
  assert.deepEqual(areas[0].linkedHabitIds, []);
  assert.deepEqual(areas[1].linkedHabitIds, ['ph-f5']);

  // Moving between areas cleanly transfers ownership
  areas = moveLinkedHabitBetweenAreas(areas, 'area-enfoque', 'area-cuerpo', 'ph-f5');
  assert.deepEqual(areas[1].linkedHabitIds, []);
  assert.deepEqual(areas.find((a) => a.id === 'area-cuerpo')?.linkedHabitIds, ['ph-f5']);

  // Sanitization drops duplicate habit IDs across columns (keeps first owner)
  const sanitized = sanitizeGrowthAreas([
    { id: 'a1', title: 'Uno', status: 'trabajando', linkedHabitIds: ['h1', 'h2'], items: [] },
    { id: 'a2', title: 'Dos', status: 'trabajando', linkedHabitIds: ['h2', 'h3'], items: [] },
  ]);
  assert.deepEqual(sanitized[0].linkedHabitIds, ['h1', 'h2']);
  assert.deepEqual(sanitized[1].linkedHabitIds, ['h3']);
});
