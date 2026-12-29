import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_PLANNING_TIPS,
  cloneDefaultPlanningTips,
  countCompletedTips,
  reorderPlanningTips,
  sanitizePlanningTips,
  sanitizePlanningTipsChecks,
  togglePlanningTipCheck,
} from './planningTips';

test('default planning tips match the three morning reminders', () => {
  assert.equal(DEFAULT_PLANNING_TIPS.length, 3);
  assert.equal(DEFAULT_PLANNING_TIPS[0].title, 'Todo toma el doble de tiempo:');
  assert.equal(DEFAULT_PLANNING_TIPS[1].title, 'Empieza con lo difícil:');
  assert.equal(DEFAULT_PLANNING_TIPS[2].title, 'Focus abajo, Fácil arriba:');
});

test('sanitizePlanningTips validates entries, deduplicates ids, and falls back safely', () => {
  assert.deepEqual(sanitizePlanningTips(null), cloneDefaultPlanningTips());
  assert.deepEqual(sanitizePlanningTips([]), cloneDefaultPlanningTips());

  const cleaned = sanitizePlanningTips([
    { id: 'tip-1', title: 'Respira primero:', body: 'tres inhalaciones lentas', color: '#123456' },
    { id: 'tip-1', title: 'Sin color válido', body: 'texto', color: 'not-a-hex' },
    { title: '   ', body: '   ' },
    null,
  ]);
  assert.equal(cleaned.length, 2);
  assert.equal(cleaned[0].color, '#123456');
  assert.notEqual(cleaned[0].id, cleaned[1].id);
  assert.match(cleaned[1].color, /^#[0-9a-f]{6}$/i);
});

test('planning tips daily checklist resets on a new day and toggles items cleanly', () => {
  assert.deepEqual(sanitizePlanningTipsChecks(null, '2026-12-24'), {
    dateKey: '2026-12-24',
    checkedIds: [],
  });
  assert.deepEqual(
    sanitizePlanningTipsChecks(
      { dateKey: '2026-12-23', checkedIds: ['tip-1'] },
      '2026-12-24'
    ),
    { dateKey: '2026-12-24', checkedIds: [] }
  );
  const sameDay = sanitizePlanningTipsChecks(
    { dateKey: '2026-12-24', checkedIds: ['tip-1', 'tip-1', '', 42] },
    '2026-12-24'
  );
  assert.deepEqual(sameDay, { dateKey: '2026-12-24', checkedIds: ['tip-1'] });

  const added = togglePlanningTipCheck(sameDay.checkedIds, 'tip-2');
  assert.deepEqual(added, ['tip-1', 'tip-2']);
  assert.equal(countCompletedTips(DEFAULT_PLANNING_TIPS, added), 2);
  assert.deepEqual(togglePlanningTipCheck(added, 'tip-1'), ['tip-2']);
});

test('reorderPlanningTips moves checklist items up and down without mutating input', () => {
  const original = cloneDefaultPlanningTips();
  const down = reorderPlanningTips(original, 'tip-1', 'tip-3');
  assert.deepEqual(
    down.map((t) => t.id),
    ['tip-2', 'tip-3', 'tip-1']
  );
  assert.deepEqual(
    original.map((t) => t.id),
    ['tip-1', 'tip-2', 'tip-3']
  );

  const up = reorderPlanningTips(down, 'tip-1', 'tip-2');
  assert.deepEqual(
    up.map((t) => t.id),
    ['tip-1', 'tip-2', 'tip-3']
  );

  // No-op on same id or missing id
  assert.deepEqual(
    reorderPlanningTips(original, 'tip-2', 'tip-2').map((t) => t.id),
    ['tip-1', 'tip-2', 'tip-3']
  );
  assert.deepEqual(
    reorderPlanningTips(original, 'missing', 'tip-1').map((t) => t.id),
    ['tip-1', 'tip-2', 'tip-3']
  );
});

