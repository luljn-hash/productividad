import type {
  EffectiveTaskDates,
  HabitItem,
  ProgramMeta,
  TaskItem,
  TaskLevel,
  ZoomLevel,
} from './types';
import { addDaysISO, diffDaysISO, isValidISO, todayISO } from './dates';

export function computeEffectiveDates(
  task: TaskItem,
  meta: ProgramMeta,
  today: string = todayISO()
): EffectiveTaskDates {
  const origStart = isValidISO(task.startDate) ? task.startDate : today;
  const rawOrigEnd = isValidISO(task.endDate) ? task.endDate : origStart;
  const origEnd = rawOrigEnd < origStart ? origStart : rawOrigEnd;
  const originalDays = Math.max(1, diffDaysISO(origStart, origEnd) + 1);

  const shouldCompress =
    meta.studentSyndromeActive &&
    task.status !== 'completada' &&
    meta.studentSyndromeFactor > 0 &&
    meta.studentSyndromeFactor < 1;

  if (!shouldCompress) {
    return {
      originalStart: origStart,
      originalEnd: origEnd,
      effectiveStart: origStart,
      effectiveEnd: origEnd,
      originalDays,
      effectiveDays: originalDays,
      bufferDays: 0,
      isCompressed: false,
      isOverdue: task.status !== 'completada' && origEnd < today,
      hasDependencyConflict: false,
    };
  }

  const anchor = isValidISO(meta.studentSyndromeAnchorDate)
    ? meta.studentSyndromeAnchorDate
    : today;
  const factor = meta.studentSyndromeFactor;

  // Compress remaining window from anchor date, keeping completed/past starts anchored cleanly.
  const effectiveDuration = Math.max(1, Math.round(originalDays * factor));

  let effectiveStart: string;
  let effectiveEnd: string;

  if (origStart >= anchor) {
    // Future task: pull start date halfway closer to anchor AND halve duration
    const gapToStart = diffDaysISO(anchor, origStart);
    const compressedGap = Math.floor(gapToStart * factor);
    effectiveStart = addDaysISO(anchor, compressedGap);
    effectiveEnd = addDaysISO(effectiveStart, effectiveDuration - 1);
  } else if (origEnd >= anchor) {
    // In-progress task spanning anchor: keep start, halve remaining window from anchor
    effectiveStart = origStart;
    const remainingDays = Math.max(1, diffDaysISO(anchor, origEnd) + 1);
    const compressedRemaining = Math.max(1, Math.round(remainingDays * factor));
    effectiveEnd = addDaysISO(anchor, compressedRemaining - 1);
    if (effectiveEnd < origStart) effectiveEnd = origStart;
  } else {
    // Already overdue task: preserve original dates so user sees the overdue warning clearly
    effectiveStart = origStart;
    effectiveEnd = origEnd;
  }

  const effectiveDays = Math.max(1, diffDaysISO(effectiveStart, effectiveEnd) + 1);
  const bufferDays = Math.max(0, diffDaysISO(effectiveEnd, origEnd));

  return {
    originalStart: origStart,
    originalEnd: origEnd,
    effectiveStart,
    effectiveEnd,
    originalDays,
    effectiveDays,
    bufferDays,
    isCompressed: bufferDays > 0 || effectiveDays < originalDays,
    isOverdue: task.status !== 'completada' && effectiveEnd < today,
    hasDependencyConflict: false,
  };
}

export function computeAllEffectiveDates(
  tasks: TaskItem[],
  meta: ProgramMeta,
  today: string = todayISO()
): Record<string, EffectiveTaskDates> {
  const map: Record<string, EffectiveTaskDates> = {};
  for (const task of tasks) {
    map[task.id] = computeEffectiveDates(task, meta, today);
  }
  // Check dependency conflicts: if a task starts before a prerequisite ends
  for (const task of tasks) {
    const mine = map[task.id];
    if (!mine || task.status === 'completada') continue;
    const hasConflict = task.dependsOn.some((depId) => {
      const dep = tasks.find((t) => t.id === depId);
      if (!dep || dep.status === 'completada') return false;
      const depDates = map[depId];
      return depDates && depDates.effectiveEnd > mine.effectiveStart;
    });
    mine.hasDependencyConflict = hasConflict;
  }
  return map;
}

export interface TaskReadiness {
  ready: TaskItem[];
  inProgress: TaskItem[];
  waiting: TaskItem[];
  completed: TaskItem[];
  blockedByMap: Record<string, TaskItem[]>;
  unlocksCountMap: Record<string, number>;
}

export function partitionTasksByReadiness(tasks: TaskItem[]): TaskReadiness {
  const byId = new Map(tasks.map((t) => [t.id, t]));
  const blockedByMap: Record<string, TaskItem[]> = {};
  const unlocksCountMap: Record<string, number> = {};

  for (const task of tasks) {
    unlocksCountMap[task.id] = 0;
  }
  for (const task of tasks) {
    for (const depId of task.dependsOn) {
      if (unlocksCountMap[depId] !== undefined) {
        unlocksCountMap[depId] += 1;
      }
    }
  }

  const ready: TaskItem[] = [];
  const inProgress: TaskItem[] = [];
  const waiting: TaskItem[] = [];
  const completed: TaskItem[] = [];

  for (const task of tasks) {
    if (task.status === 'completada') {
      completed.push(task);
      continue;
    }

    const incompleteDeps = task.dependsOn
      .map((id) => byId.get(id))
      .filter((d): d is TaskItem => d !== undefined && d.status !== 'completada');

    blockedByMap[task.id] = incompleteDeps;

    if (task.status === 'en_curso') {
      inProgress.push(task);
    } else if (task.status === 'bloqueada' || incompleteDeps.length > 0) {
      waiting.push(task);
    } else {
      ready.push(task);
    }
  }

  return { ready, inProgress, waiting, completed, blockedByMap, unlocksCountMap };
}

/**
 * Scores a task for the "Resolución más rápida y sencilla" filter.
 * Higher score = faster, simpler, actionable now, and unlocks more downstream tasks.
 */
export function scoreQuickResolution(
  task: TaskItem,
  allTasks: TaskItem[]
): { score: number; isQuickCandidate: boolean; reason: string } {
  if (task.status === 'completada') {
    return { score: -1, isQuickCandidate: false, reason: 'Ya completada' };
  }

  const byId = new Map(allTasks.map((t) => [t.id, t]));
  const pendingDeps = task.dependsOn.filter((id) => {
    const dep = byId.get(id);
    return dep && dep.status !== 'completada';
  });

  if (task.status === 'bloqueada' || pendingDeps.length > 0) {
    return {
      score: 0,
      isQuickCandidate: false,
      reason: `En espera de ${pendingDeps.length} requisito${pendingDeps.length === 1 ? '' : 's'}`,
    };
  }

  const unlocks = allTasks.filter(
    (t) => t.status !== 'completada' && t.dependsOn.includes(task.id)
  ).length;

  const simplicityPoints = task.simplicity === 1 ? 45 : task.simplicity === 2 ? 22 : 5;
  const effortPoints = Math.max(0, 35 - Math.min(35, task.effortHours * 3));
  const leveragePoints = Math.min(20, unlocks * 7);
  const score = Math.round(simplicityPoints + effortPoints + leveragePoints);

  const isQuickCandidate = task.simplicity === 1 || (task.simplicity === 2 && task.effortHours <= 4);

  const parts: string[] = ['Sin bloqueos'];
  parts.push(`${task.effortHours} h`);
  if (task.simplicity === 1) parts.push('Baja complejidad');
  if (unlocks > 0) parts.push(`Desbloquea ${unlocks}`);

  return {
    score,
    isQuickCandidate,
    reason: parts.join(' · '),
  };
}

export function getLevelsForZoom(zoom: ZoomLevel): TaskLevel[] {
  switch (zoom) {
    case 'year':
      return ['exposicion', 'fase'];
    case 'quarter':
      return ['exposicion', 'fase', 'objetivo'];
    case 'month':
      return ['exposicion', 'fase', 'objetivo', 'tarea'];
    case 'week':
      return ['objetivo', 'tarea'];
  }
}

export function filterTasksByZoom(tasks: TaskItem[], zoom: ZoomLevel): TaskItem[] {
  const allowed = new Set(getLevelsForZoom(zoom));
  const filtered = tasks.filter((t) => allowed.has(t.level));
  // Fallback so empty hierarchies never confuse the user
  return filtered.length > 0 ? filtered : tasks;
}

/**
 * Checks if adding edge (sourceId -> targetId, meaning target dependsOn source) introduces a cycle.
 */
export function wouldCreateCycle(
  tasks: TaskItem[],
  sourceId: string,
  targetId: string
): boolean {
  if (sourceId === targetId) return true;
  const byId = new Map(tasks.map((t) => [t.id, t]));
  const visited = new Set<string>();
  const stack = [sourceId];

  while (stack.length > 0) {
    const curr = stack.pop()!;
    if (curr === targetId) return true;
    if (visited.has(curr)) continue;
    visited.add(curr);
    const node = byId.get(curr);
    if (!node) continue;
    for (const dep of node.dependsOn) {
      if (!visited.has(dep)) stack.push(dep);
    }
  }
  return false;
}

export interface NodePosition {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  layer: number;
}

/**
 * Computes a clean layered left-to-right DAG layout for the interactive Nodes view.
 */
export function computeNodeLayout(
  tasks: TaskItem[],
  nodeWidth = 248,
  nodeHeight = 104,
  colGap = 76,
  rowGap = 28
): { positions: Record<string, NodePosition>; canvasWidth: number; canvasHeight: number } {
  const byId = new Map(tasks.map((t) => [t.id, t]));
  const memo = new Map<string, number>();

  const getLayer = (id: string, visiting: Set<string>): number => {
    if (memo.has(id)) return memo.get(id)!;
    if (visiting.has(id)) return 0;
    visiting.add(id);
    const task = byId.get(id);
    if (!task || task.dependsOn.length === 0) {
      visiting.delete(id);
      memo.set(id, 0);
      return 0;
    }
    let maxParentLayer = -1;
    for (const depId of task.dependsOn) {
      if (byId.has(depId)) {
        maxParentLayer = Math.max(maxParentLayer, getLayer(depId, visiting));
      }
    }
    visiting.delete(id);
    const layer = maxParentLayer + 1;
    memo.set(id, layer);
    return layer;
  };

  const layers = new Map<number, TaskItem[]>();
  for (const task of tasks) {
    const layer = getLayer(task.id, new Set());
    if (!layers.has(layer)) layers.set(layer, []);
    layers.get(layer)!.push(task);
  }

  const sortedLayers = Array.from(layers.keys()).sort((a, b) => a - b);
  const padX = 56;
  const padY = 56;
  const positions: Record<string, NodePosition> = {};

  let maxRows = 1;
  for (const layerIdx of sortedLayers) {
    const items = layers.get(layerIdx)!;
    items.sort((a, b) => {
      if (a.startDate !== b.startDate) return a.startDate.localeCompare(b.startDate);
      return a.title.localeCompare(b.title);
    });
    maxRows = Math.max(maxRows, items.length);
  }

  const totalContentHeight = maxRows * nodeHeight + Math.max(0, maxRows - 1) * rowGap;

  for (const layerIdx of sortedLayers) {
    const items = layers.get(layerIdx)!;
    const layerHeight = items.length * nodeHeight + Math.max(0, items.length - 1) * rowGap;
    const startY = padY + (totalContentHeight - layerHeight) / 2;
    items.forEach((task, rowIdx) => {
      positions[task.id] = {
        id: task.id,
        x: padX + layerIdx * (nodeWidth + colGap),
        y: startY + rowIdx * (nodeHeight + rowGap),
        width: nodeWidth,
        height: nodeHeight,
        layer: layerIdx,
      };
    });
  }

  const colCount = Math.max(1, sortedLayers.length);
  return {
    positions,
    canvasWidth: Math.max(960, padX * 2 + colCount * nodeWidth + Math.max(0, colCount - 1) * colGap),
    canvasHeight: Math.max(540, padY * 2 + totalContentHeight),
  };
}

/**
 * Finds the longest dependency chain (critical path) by duration in days.
 */
export function computeCriticalPath(tasks: TaskItem[]): Set<string> {
  const byId = new Map(tasks.map((t) => [t.id, t]));
  const durationMap = new Map<string, number>();
  for (const t of tasks) {
    durationMap.set(t.id, Math.max(1, diffDaysISO(t.startDate, t.endDate) + 1));
  }

  const bestDist = new Map<string, number>();
  const bestPrev = new Map<string, string | null>();

  const dfs = (id: string, visiting: Set<string>): number => {
    if (bestDist.has(id)) return bestDist.get(id)!;
    if (visiting.has(id)) return durationMap.get(id) || 1;
    visiting.add(id);
    const task = byId.get(id);
    const ownDur = durationMap.get(id) || 1;
    let maxPrev = 0;
    let chosenPrev: string | null = null;
    if (task) {
      for (const depId of task.dependsOn) {
        if (!byId.has(depId)) continue;
        const dist = dfs(depId, visiting);
        if (dist > maxPrev) {
          maxPrev = dist;
          chosenPrev = depId;
        }
      }
    }
    visiting.delete(id);
    const total = maxPrev + ownDur;
    bestDist.set(id, total);
    bestPrev.set(id, chosenPrev);
    return total;
  };

  let endNode: string | null = null;
  let longest = -1;
  for (const t of tasks) {
    const d = dfs(t.id, new Set());
    if (d > longest) {
      longest = d;
      endNode = t.id;
    }
  }

  const critical = new Set<string>();
  let curr = endNode;
  while (curr && !critical.has(curr)) {
    critical.add(curr);
    curr = bestPrev.get(curr) || null;
  }
  return critical;
}

export function computeHabitStreak(habit: HabitItem, today: string = todayISO()): number {
  const doneSet = new Set(habit.completedDates);
  let streak = 0;
  let cursor = doneSet.has(today) ? today : addDaysISO(today, -1);
  for (let i = 0; i < 365; i++) {
    if (doneSet.has(cursor)) {
      streak += 1;
      cursor = addDaysISO(cursor, -1);
    } else {
      break;
    }
  }
  return streak;
}
