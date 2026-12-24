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

const FALLBACK_TIP_COLORS = ['#6B8E78', '#8B6FC2', '#5B93C7', '#D4A72C', '#8C6244'];

function isValidHexColor(value: string): boolean {
  return /^#[0-9a-f]{6}$/i.test(value.trim());
}

export function cloneDefaultPlanningTips(): PlanningTip[] {
  return DEFAULT_PLANNING_TIPS.map((tip) => ({ ...tip }));
}

export function sanitizePlanningTips(raw: unknown): PlanningTip[] {
  if (!Array.isArray(raw)) return cloneDefaultPlanningTips();
  const out: PlanningTip[] = [];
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
      : FALLBACK_TIP_COLORS[out.length % FALLBACK_TIP_COLORS.length];
    const rawId = typeof obj.id === 'string' && obj.id.trim() ? obj.id.trim() : `tip-${out.length + 1}`;
    out.push({ id: rawId, title, body, color });
  }
  return out.length > 0 ? out : cloneDefaultPlanningTips();
}
