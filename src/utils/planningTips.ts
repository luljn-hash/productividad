export interface PlanningTip {
  id: string;
  title: string;
  body: string;
  color: string;
}

export const DEFAULT_PLANNING_TIPS: ReadonlyArray<PlanningTip> = [
  {
    id: 'tip-1',
    title: 'Todo toma el doble de tiempo:',
    body: 'deja aire entre bloques para no correr.',
    color: '#6B8E78',
  },
  {
    id: 'tip-2',
    title: 'Empieza con lo difícil:',
    body: 'aprovecha tu primera mente clara.',
    color: '#8B6FC2',
  },
  {
    id: 'tip-3',
    title: 'Focus abajo, Fácil arriba:',
    body: 'si te cuesta arrancar, negocia con algo ligero primero y baja el Focus.',
    color: '#5B93C7',
  },
];

export const TIP_COLOR_PALETTE = ['#6B8E78', '#8B6FC2', '#5B93C7', '#D4A72C', '#8C6244'] as const;

export interface PlanningTipsCheckState {
  dateKey: string;
  checkedIds: string[];
}

function isValidHexColor(value: string): boolean {
  return /^#[0-9a-f]{6}$/i.test(value.trim());
}

export function cloneDefaultPlanningTips(): PlanningTip[] {
  return DEFAULT_PLANNING_TIPS.map((tip) => ({ ...tip }));
}

export function sanitizePlanningTips(raw: unknown): PlanningTip[] {
  if (!Array.isArray(raw)) return cloneDefaultPlanningTips();
  const out: PlanningTip[] = [];
  const seenIds = new Set<string>();
  for (let i = 0; i < raw.length; i += 1) {
    const item = raw[i];
    if (!item || typeof item !== 'object') continue;
    const obj = item as Partial<PlanningTip>;
    const title = typeof obj.title === 'string' ? obj.title.trim() : '';
    const body = typeof obj.body === 'string' ? obj.body.trim() : '';
    if (!title && !body) continue;
    const rawColor = typeof obj.color === 'string' ? obj.color.trim() : '';
    const color = isValidHexColor(rawColor)
      ? rawColor
      : TIP_COLOR_PALETTE[out.length % TIP_COLOR_PALETTE.length];
    let rawId =
      typeof obj.id === 'string' && obj.id.trim()
        ? obj.id.trim()
        : `tip-${out.length + 1}`;
    while (seenIds.has(rawId)) {
      rawId = `${rawId}-${out.length + 1}`;
    }
    seenIds.add(rawId);
    out.push({ id: rawId, title, body, color });
  }
  return out.length > 0 ? out : cloneDefaultPlanningTips();
}

export function sanitizePlanningTipsChecks(
  raw: unknown,
  todayKey: string
): PlanningTipsCheckState {
  if (!raw || typeof raw !== 'object') {
    return { dateKey: todayKey, checkedIds: [] };
  }
  const obj = raw as Partial<PlanningTipsCheckState>;
  if (typeof obj.dateKey !== 'string' || obj.dateKey !== todayKey) {
    return { dateKey: todayKey, checkedIds: [] };
  }
  const checkedIds = Array.isArray(obj.checkedIds)
    ? Array.from(
        new Set(
          obj.checkedIds.filter(
            (id): id is string => typeof id === 'string' && id.trim().length > 0
          )
        )
      )
    : [];
  return { dateKey: todayKey, checkedIds };
}

export function togglePlanningTipCheck(
  checkedIds: ReadonlyArray<string>,
  tipId: string
): string[] {
  if (checkedIds.includes(tipId)) {
    return checkedIds.filter((id) => id !== tipId);
  }
  return [...checkedIds, tipId];
}

export function countCompletedTips(
  tips: ReadonlyArray<PlanningTip>,
  checkedIds: ReadonlyArray<string>
): number {
  const checked = new Set(checkedIds);
  let count = 0;
  for (const tip of tips) {
    if (checked.has(tip.id)) count += 1;
  }
  return count;
}

export function reorderPlanningTips(
  tips: ReadonlyArray<PlanningTip>,
  fromId: string,
  toId: string
): PlanningTip[] {
  if (fromId === toId) return tips.map((t) => ({ ...t }));
  const fromIdx = tips.findIndex((t) => t.id === fromId);
  const toIdx = tips.findIndex((t) => t.id === toId);
  if (fromIdx < 0 || toIdx < 0) return tips.map((t) => ({ ...t }));
  const next = tips.map((t) => ({ ...t }));
  const [moved] = next.splice(fromIdx, 1);
  next.splice(toIdx, 0, moved);
  return next;
}

