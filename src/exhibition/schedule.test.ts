import test from 'node:test';
import assert from 'node:assert/strict';
import type { HabitItem, ProgramMeta, TaskItem } from './types';
import {
  computeAllEffectiveDates,
  computeCriticalPath,
  computeEffectiveDates,
  computeHabitStreak,
  computeNodeLayout,
  filterTasksByZoom,
  partitionTasksByReadiness,
  scoreQuickResolution,
  wouldCreateCycle,
} from './schedule';

const baseMeta: ProgramMeta = {
  title: 'Exposición Anual',
  subtitle: 'Laboratorio curatorial',
  educationalInstitution: 'Escuela de Artes',
  curatorOrTutor: 'Curaduría',
  academicCycleStart: '2026-01-01',
  academicCycleEnd: '2026-12-31',
  exhibitionDate: '2026-11-20',
  studentSyndromeActive: false,
  studentSyndromeFactor: 0.5,
  studentSyndromeAnchorDate: '2026-03-01',
};

const makeTask = (overrides: Partial<TaskItem>): TaskItem => ({
  id: 't1',
  title: 'Tarea',
  description: '',
  track: 'Producción artística',
  level: 'tarea',
  parentId: null,
  startDate: '2026-03-11',
  endDate: '2026-03-30',
  effortHours: 4,
  simplicity: 2,
  status: 'pendiente',
  dependsOn: [],
  educationalLink: '',
  locationOrVenue: '',
  notes: '',
  updatedAt: '2026-03-01T00:00:00.000Z',
  ...overrides,
});

test('computeEffectiveDates leaves dates unchanged when student syndrome is off', () => {
  const t = makeTask({ startDate: '2026-03-11', endDate: '2026-03-30' });
  const eff = computeEffectiveDates(t, baseMeta, '2026-03-01');
  assert.equal(eff.effectiveStart, '2026-03-11');
  assert.equal(eff.effectiveEnd, '2026-03-30');
  assert.equal(eff.bufferDays, 0);
  assert.equal(eff.isCompressed, false);
});

test('computeEffectiveDates compresses future tasks to half duration and gap when active', () => {
  const meta = { ...baseMeta, studentSyndromeActive: true, studentSyndromeFactor: 0.5 };
  const t = makeTask({ startDate: '2026-03-11', endDate: '2026-03-30' }); // 10 days after anchor, 20 days long
  const eff = computeEffectiveDates(t, meta, '2026-03-01');
  assert.equal(eff.effectiveStart, '2026-03-06'); // 5 days after anchor
  assert.equal(eff.effectiveDays, 10); // half of 20
  assert.equal(eff.effectiveEnd, '2026-03-15');
  assert.equal(eff.bufferDays, 15);
  assert.equal(eff.isCompressed, true);
});

test('computeEffectiveDates never compresses completed tasks', () => {
  const meta = { ...baseMeta, studentSyndromeActive: true };
  const t = makeTask({ status: 'completada', startDate: '2026-03-11', endDate: '2026-03-30' });
  const eff = computeEffectiveDates(t, meta, '2026-03-01');
  assert.equal(eff.effectiveEnd, '2026-03-30');
  assert.equal(eff.isCompressed, false);
});

test('partitionTasksByReadiness separates ready, waiting, inProgress, and completed accurately', () => {
  const t1 = makeTask({ id: 't1', status: 'pendiente', dependsOn: [] });
  const t2 = makeTask({ id: 't2', status: 'pendiente', dependsOn: ['t1'] });
  const t3 = makeTask({ id: 't3', status: 'en_curso', dependsOn: [] });
  const t4 = makeTask({ id: 't4', status: 'completada', dependsOn: [] });
  const t5 = makeTask({ id: 't5', status: 'pendiente', dependsOn: ['t4'] });

  const res = partitionTasksByReadiness([t1, t2, t3, t4, t5]);
  assert.deepEqual(res.ready.map((t) => t.id), ['t1', 't5']);
  assert.deepEqual(res.waiting.map((t) => t.id), ['t2']);
  assert.deepEqual(res.inProgress.map((t) => t.id), ['t3']);
  assert.deepEqual(res.completed.map((t) => t.id), ['t4']);
  assert.equal(res.unlocksCountMap.t1, 1);
});

test('scoreQuickResolution favors unblocked, simple, fast, high-leverage tasks', () => {
  const quick = makeTask({ id: 'q', simplicity: 1, effortHours: 1, dependsOn: [] });
  const heavy = makeTask({ id: 'h', simplicity: 3, effortHours: 24, dependsOn: [] });
  const blocked = makeTask({ id: 'b', simplicity: 1, effortHours: 1, dependsOn: ['heavy'] });
  const tasks = [quick, heavy, blocked];
  const blockerRef = makeTask({ id: 'heavy', status: 'pendiente' });
  const all = [...tasks, blockerRef];

  const sq = scoreQuickResolution(quick, all);
  const sh = scoreQuickResolution(heavy, all);
  const sb = scoreQuickResolution(blocked, all);

  assert.equal(sq.isQuickCandidate, true);
  assert.equal(sh.isQuickCandidate, false);
  assert.equal(sb.isQuickCandidate, false);
  assert.ok(sq.score > sh.score);
  assert.equal(sb.score, 0);
});

test('wouldCreateCycle detects direct and indirect dependency cycles', () => {
  const a = makeTask({ id: 'a', dependsOn: [] });
  const b = makeTask({ id: 'b', dependsOn: ['a'] });
  const c = makeTask({ id: 'c', dependsOn: ['b'] });
  assert.equal(wouldCreateCycle([a, b, c], 'c', 'a'), true);
  assert.equal(wouldCreateCycle([a, b, c], 'a', 'c'), false);
  assert.equal(wouldCreateCycle([a, b, c], 'a', 'a'), true);
});

test('computeNodeLayout assigns topological layers left-to-right', () => {
  const a = makeTask({ id: 'a', dependsOn: [] });
  const b = makeTask({ id: 'b', dependsOn: ['a'] });
  const c = makeTask({ id: 'c', dependsOn: ['b'] });
  const { positions, canvasWidth } = computeNodeLayout([a, b, c]);
  assert.equal(positions.a.layer, 0);
  assert.equal(positions.b.layer, 1);
  assert.equal(positions.c.layer, 2);
  assert.ok(positions.a.x < positions.b.x && positions.b.x < positions.c.x);
  assert.ok(canvasWidth >= 960);
});

test('computeCriticalPath highlights longest duration chain', () => {
  const a = makeTask({ id: 'a', startDate: '2026-01-01', endDate: '2026-01-10' });
  const b = makeTask({ id: 'b', startDate: '2026-01-11', endDate: '2026-01-30', dependsOn: ['a'] });
  const c = makeTask({ id: 'c', startDate: '2026-01-01', endDate: '2026-01-05' });
  const cp = computeCriticalPath([a, b, c]);
  assert.equal(cp.has('a'), true);
  assert.equal(cp.has('b'), true);
  assert.equal(cp.has('c'), false);
});

test('computeAllEffectiveDates flags dependency conflict when prerequisite ends after dependent start', () => {
  const a = makeTask({ id: 'a', startDate: '2026-04-01', endDate: '2026-04-20' });
  const b = makeTask({ id: 'b', startDate: '2026-04-10', endDate: '2026-04-25', dependsOn: ['a'] });
  const map = computeAllEffectiveDates([a, b], baseMeta, '2026-03-01');
  assert.equal(map.b.hasDependencyConflict, true);
  assert.equal(map.a.hasDependencyConflict, false);
});

test('filterTasksByZoom limits hierarchy depth cleanly', () => {
  const f = makeTask({ id: 'f', level: 'fase' });
  const o = makeTask({ id: 'o', level: 'objetivo' });
  const t = makeTask({ id: 't', level: 'tarea' });
  assert.deepEqual(filterTasksByZoom([f, o, t], 'year').map((x) => x.id), ['f']);
  assert.deepEqual(filterTasksByZoom([f, o, t], 'quarter').map((x) => x.id), ['f', 'o']);
  assert.deepEqual(filterTasksByZoom([f, o, t], 'week').map((x) => x.id), ['o', 't']);
});

test('computeHabitStreak counts consecutive completed days up to today or yesterday', () => {
  const habit: HabitItem = {
    id: 'h1',
    title: 'Bitácora',
    area: 'Estudio',
    frequency: 'diario',
    targetPerWeek: 7,
    completedDates: ['2026-05-01', '2026-05-02', '2026-05-03'],
    notes: '',
    updatedAt: '2026-05-03T00:00:00Z',
  };
  assert.equal(computeHabitStreak(habit, '2026-05-03'), 3);
  assert.equal(computeHabitStreak(habit, '2026-05-04'), 3);
  assert.equal(computeHabitStreak(habit, '2026-05-06'), 0);
});
