import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_PLANNING_TIPS,
  cloneDefaultPlanningTips,
  sanitizePlanningTips,
} from './planningTips';

test('default planning tips match the three morning reminders', () => {
  assert.equal(DEFAULT_PLANNING_TIPS.length, 3);
  assert.equal(DEFAULT_PLANNING_TIPS[0].title, 'Todo toma el doble de tiempo:');
  assert.equal(DEFAULT_PLANNING_TIPS[1].title, 'Empieza con lo difícil:');
  assert.equal(DEFAULT_PLANNING_TIPS[2].title, 'Focus abajo, Fácil arriba:');
});

test('sanitizePlanningTips validates entries and falls back safely', () => {
  assert.deepEqual(sanitizePlanningTips(null), cloneDefaultPlanningTips());
  assert.deepEqual(sanitizePlanningTips([]), cloneDefaultPlanningTips());

  const cleaned = sanitizePlanningTips([
    { title: 'Respira primero:', body: 'tres inhalaciones lentas', color: '#123456' },
    { title: 'Sin color válido', body: 'texto', color: 'not-a-hex' },
    { title: '   ', body: '   ' },
    null,
  ]);
  assert.equal(cleaned.length, 2);
  assert.equal(cleaned[0].color, '#123456');
  assert.match(cleaned[1].color, /^#[0-9a-f]{6}$/i);
});
