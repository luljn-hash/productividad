import { PLANNER_MODE_ORDER, PlannerEnergyMode } from './dayPlanner';

export interface FocusTaskTemplate {
  id: string;
  text: string;
  mode: PlannerEnergyMode;
  done?: boolean;
}

const VALID_MODES = new Set<string>(PLANNER_MODE_ORDER);

function makeFocusTaskId(): string {
  return `ft-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

export function sanitizeFocusTaskTemplates(raw: unknown): FocusTaskTemplate[] {
  if (!Array.isArray(raw)) return [];
  const out: FocusTaskTemplate[] = [];
  const seenIds = new Set<string>();

  for (const item of raw) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
    const obj = item as Partial<FocusTaskTemplate>;
    const text = typeof obj.text === 'string' ? obj.text.trim() : '';
    if (!text) continue;
    const rawId =
      typeof obj.id === 'string' && obj.id.trim() ? obj.id.trim() : makeFocusTaskId();
    const id = seenIds.has(rawId) ? makeFocusTaskId() : rawId;
    seenIds.add(id);
    const mode: PlannerEnergyMode =
      typeof obj.mode === 'string' && VALID_MODES.has(obj.mode)
        ? (obj.mode as PlannerEnergyMode)
        : 'focus';
    out.push({
      id,
      text: text.slice(0, 120),
      mode,
      ...(obj.done ? { done: true } : {}),
    });
  }
  return out;
}

export function addFocusTaskTemplate(
  list: FocusTaskTemplate[],
  text: string,
  mode: PlannerEnergyMode = 'focus',
  id?: string
): FocusTaskTemplate[] {
  const cleanText = text.trim().slice(0, 120);
  if (!cleanText) return list;
  const safeMode: PlannerEnergyMode = VALID_MODES.has(mode) ? mode : 'focus';
  const alreadyExists = list.some(
    (item) =>
      item.mode === safeMode &&
      item.text.toLowerCase() === cleanText.toLowerCase()
  );
  if (alreadyExists) return list;
  return [
    ...list,
    {
      id: id?.trim() || makeFocusTaskId(),
      text: cleanText,
      mode: safeMode,
    },
  ];
}

export function removeFocusTaskTemplate(
  list: FocusTaskTemplate[],
  id: string
): FocusTaskTemplate[] {
  return list.filter((item) => item.id !== id);
}

export function toggleFocusTaskDone(
  list: FocusTaskTemplate[],
  id: string
): FocusTaskTemplate[] {
  return list.map((item) =>
    item.id === id ? { ...item, done: !item.done } : item
  );
}

export function clearDoneFocusTasks(
  list: FocusTaskTemplate[]
): FocusTaskTemplate[] {
  return list.filter((item) => !item.done);
}

export function getFocusTasksForMode(
  list: FocusTaskTemplate[],
  mode: PlannerEnergyMode | 'all'
): FocusTaskTemplate[] {
  if (mode === 'all') return list;
  return list.filter((item) => item.mode === mode);
}

/**
 * Sorts templates for a row's `...` quick picker:
 * if the slot already has an energy mode assigned, matching mode tasks come first.
 */
export function sortFocusTasksForSlot(
  list: FocusTaskTemplate[],
  slotMode?: PlannerEnergyMode
): FocusTaskTemplate[] {
  if (!slotMode) return list;
  const matching: FocusTaskTemplate[] = [];
  const rest: FocusTaskTemplate[] = [];
  for (const item of list) {
    if (item.mode === slotMode) {
      matching.push(item);
    } else {
      rest.push(item);
    }
  }
  return [...matching, ...rest];
}
