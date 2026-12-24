export type LearningDimension = 'nuevos' | 'consolidar' | 'repaso';

export interface LearningDimensionMeta {
  id: LearningDimension;
  label: string;
  shortLabel: string;
  hint: string;
}

export const LEARNING_DIMENSIONS: ReadonlyArray<LearningDimensionMeta> = [
  {
    id: 'nuevos',
    label: 'Nuevos',
    shortLabel: 'Nuevos',
    hint: 'Primer contacto y exploración',
  },
  {
    id: 'consolidar',
    label: 'A consolidar',
    shortLabel: 'Consolidar',
    hint: 'En práctica para volverlo natural',
  },
  {
    id: 'repaso',
    label: 'Repaso',
    shortLabel: 'Repaso',
    hint: 'Mantener fresco con vueltas ligeras',
  },
];

export const DEFAULT_LEARNING_TAGS: ReadonlyArray<string> = [
  'SNCA',
  'soma',
  'baile',
  'portugués',
];

export interface LearningObjective {
  id: string;
  text: string;
  dimension: LearningDimension;
  tags: string[];
  done: boolean;
  createdAtISO: string;
}

export function isLearningDimension(value: unknown): value is LearningDimension {
  return value === 'nuevos' || value === 'consolidar' || value === 'repaso';
}

export function normalizeLearningTag(raw: string): string {
  return raw.trim().replace(/\s+/g, ' ');
}

export function sanitizeLearningTags(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    if (typeof item !== 'string') continue;
    const cleaned = normalizeLearningTag(item);
    if (!cleaned) continue;
    const key = cleaned.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(cleaned);
  }
  return out;
}

export function toggleLearningTag(
  tags: ReadonlyArray<string>,
  tag: string
): string[] {
  const cleaned = normalizeLearningTag(tag);
  if (!cleaned) return [...tags];
  const key = cleaned.toLowerCase();
  const exists = tags.some((t) => t.toLowerCase() === key);
  if (exists) {
    return tags.filter((t) => t.toLowerCase() !== key);
  }
  return [...tags, cleaned];
}

export function sanitizeLearningObjectives(raw: unknown): LearningObjective[] {
  if (!Array.isArray(raw)) return [];
  const seenIds = new Set<string>();
  const out: LearningObjective[] = [];
  for (let i = 0; i < raw.length; i += 1) {
    const item = raw[i];
    if (!item || typeof item !== 'object') continue;
    const obj = item as Partial<LearningObjective>;
    const text = typeof obj.text === 'string' ? obj.text.trim() : '';
    if (!text) continue;
    const rawId =
      typeof obj.id === 'string' && obj.id.trim()
        ? obj.id.trim()
        : `learn-${i + 1}`;
    const id = seenIds.has(rawId) ? `${rawId}-${i + 1}` : rawId;
    seenIds.add(id);
    out.push({
      id,
      text,
      dimension: isLearningDimension(obj.dimension) ? obj.dimension : 'nuevos',
      tags: sanitizeLearningTags(obj.tags),
      done: Boolean(obj.done),
      createdAtISO:
        typeof obj.createdAtISO === 'string' && obj.createdAtISO.trim()
          ? obj.createdAtISO
          : new Date().toISOString(),
    });
  }
  return out;
}

export function addLearningObjective(
  items: ReadonlyArray<LearningObjective>,
  input: {
    text: string;
    dimension: LearningDimension;
    tags: ReadonlyArray<string>;
    id?: string;
    createdAtISO?: string;
  }
): LearningObjective[] {
  const text = input.text.trim();
  if (!text) return [...items];
  const id =
    input.id?.trim() ||
    `learn-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const nextItem: LearningObjective = {
    id,
    text,
    dimension: isLearningDimension(input.dimension) ? input.dimension : 'nuevos',
    tags: sanitizeLearningTags(input.tags),
    done: false,
    createdAtISO: input.createdAtISO ?? new Date().toISOString(),
  };
  return [nextItem, ...items];
}

export function moveLearningObjectiveDimension(
  items: ReadonlyArray<LearningObjective>,
  id: string,
  dimension: LearningDimension
): LearningObjective[] {
  if (!isLearningDimension(dimension)) return [...items];
  return items.map((item) =>
    item.id === id ? { ...item, dimension } : item
  );
}

export function toggleLearningObjectiveDone(
  items: ReadonlyArray<LearningObjective>,
  id: string
): LearningObjective[] {
  return items.map((item) =>
    item.id === id ? { ...item, done: !item.done } : item
  );
}

export function toggleLearningObjectiveTag(
  items: ReadonlyArray<LearningObjective>,
  id: string,
  tag: string
): LearningObjective[] {
  return items.map((item) =>
    item.id === id ? { ...item, tags: toggleLearningTag(item.tags, tag) } : item
  );
}

export function removeLearningObjective(
  items: ReadonlyArray<LearningObjective>,
  id: string
): LearningObjective[] {
  return items.filter((item) => item.id !== id);
}

export function filterLearningObjectivesByTag(
  items: ReadonlyArray<LearningObjective>,
  activeTag: string | null
): LearningObjective[] {
  if (!activeTag || !activeTag.trim()) return [...items];
  const target = activeTag.trim().toLowerCase();
  return items.filter((item) =>
    item.tags.some((t) => t.toLowerCase() === target)
  );
}

export function getAvailableLearningTags(
  items: ReadonlyArray<LearningObjective>
): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const tag of DEFAULT_LEARNING_TAGS) {
    seen.add(tag.toLowerCase());
    out.push(tag);
  }
  for (const item of items) {
    for (const tag of item.tags) {
      const key = tag.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        out.push(tag);
      }
    }
  }
  return out;
}

export function getLearningDimensionLabel(dimension: LearningDimension): string {
  return (
    LEARNING_DIMENSIONS.find((d) => d.id === dimension)?.label ?? 'Nuevos'
  );
}
