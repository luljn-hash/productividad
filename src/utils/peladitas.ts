export const PELADITAS_STORAGE_KEY = 'ancla_peladitas_v1';

export type PeladitaCategory =
  | 'antojo'
  | 'momento'
  | 'broma'
  | 'regalito'
  | 'idea'
  | 'otra';

export const PELADITA_CATEGORY_META: Record<
  PeladitaCategory,
  { label: string; emoji: string }
> = {
  antojo: { label: 'Antojo', emoji: '🍫' },
  momento: { label: 'Momento', emoji: '✨' },
  broma: { label: 'Broma', emoji: '😄' },
  regalito: { label: 'Regalito', emoji: '🎁' },
  idea: { label: 'Idea', emoji: '💡' },
  otra: { label: 'Otra', emoji: '🌿' },
};

export interface PeladitaItem {
  id: string;
  text: string;
  category: PeladitaCategory;
  favorite: boolean;
  done: boolean;
  createdAtISO: string;
  dateKey: string;
}

export interface PeladitasState {
  items: PeladitaItem[];
}

export type PeladitaFilter = 'all' | 'pending' | 'done' | 'favorites';

export interface PeladitasStats {
  total: number;
  pendingCount: number;
  doneCount: number;
  favoriteCount: number;
  todayCount: number;
}

const MAX_ITEMS = 400;
const DATE_KEY_RE = /^\d{4}-\d{2}-\d{2}$/;

export function sanitizePeladitaCategory(raw: unknown): PeladitaCategory {
  if (
    raw === 'antojo' ||
    raw === 'momento' ||
    raw === 'broma' ||
    raw === 'regalito' ||
    raw === 'idea' ||
    raw === 'otra'
  ) {
    return raw;
  }
  return 'momento';
}

function getDateKeyFromMs(ms: number): string {
  const d = new Date(ms);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

export function createDefaultPeladitasState(): PeladitasState {
  return { items: [] };
}

export function addPeladitaItem(
  state: PeladitasState,
  input: {
    text: string;
    category?: PeladitaCategory;
    favorite?: boolean;
    nowMs?: number;
  }
): PeladitasState {
  const text = input.text.trim().slice(0, 280);
  if (!text) return state;
  const nowMs = input.nowMs ?? Date.now();
  const item: PeladitaItem = {
    id: `pel-${nowMs}-${Math.random().toString(36).slice(2, 6)}`,
    text,
    category: sanitizePeladitaCategory(input.category),
    favorite: Boolean(input.favorite),
    done: false,
    createdAtISO: new Date(nowMs).toISOString(),
    dateKey: getDateKeyFromMs(nowMs),
  };
  return {
    items: [item, ...state.items].slice(0, MAX_ITEMS),
  };
}

/** Preserves spaces naturally while typing; trimming occurs on finalize/save. */
export function updatePeladitaItem(
  state: PeladitasState,
  id: string,
  patch: Partial<Pick<PeladitaItem, 'text' | 'category' | 'favorite' | 'done'>>
): PeladitasState {
  return {
    items: state.items.map((item) => {
      if (item.id !== id) return item;
      return {
        ...item,
        text:
          typeof patch.text === 'string' ? patch.text.slice(0, 280) : item.text,
        category:
          patch.category !== undefined
            ? sanitizePeladitaCategory(patch.category)
            : item.category,
        favorite:
          typeof patch.favorite === 'boolean' ? patch.favorite : item.favorite,
        done: typeof patch.done === 'boolean' ? patch.done : item.done,
      };
    }),
  };
}

export function togglePeladitaDone(
  state: PeladitasState,
  id: string
): PeladitasState {
  return {
    items: state.items.map((item) =>
      item.id === id ? { ...item, done: !item.done } : item
    ),
  };
}

export function togglePeladitaFavorite(
  state: PeladitasState,
  id: string
): PeladitasState {
  return {
    items: state.items.map((item) =>
      item.id === id ? { ...item, favorite: !item.favorite } : item
    ),
  };
}

export function removePeladitaItem(
  state: PeladitasState,
  id: string
): PeladitasState {
  return {
    items: state.items.filter((item) => item.id !== id),
  };
}

export function sanitizePeladitasState(raw: unknown): PeladitasState {
  if (!raw || typeof raw !== 'object') {
    return createDefaultPeladitasState();
  }
  const obj = raw as { items?: unknown };
  if (!Array.isArray(obj.items)) {
    return createDefaultPeladitasState();
  }
  const items: PeladitaItem[] = [];
  const seen = new Set<string>();
  for (let i = 0; i < obj.items.length && items.length < MAX_ITEMS; i += 1) {
    const entry = obj.items[i];
    if (!entry || typeof entry !== 'object') continue;
    const rawItem = entry as Partial<PeladitaItem>;
    const text =
      typeof rawItem.text === 'string' ? rawItem.text.trim().slice(0, 280) : '';
    if (!text) continue;
    let id =
      typeof rawItem.id === 'string' && rawItem.id.trim()
        ? rawItem.id.trim()
        : `pel-${items.length + 1}`;
    if (seen.has(id)) id = `${id}-${i + 1}`;
    seen.add(id);
    const createdAtISO =
      typeof rawItem.createdAtISO === 'string' &&
      Number.isFinite(Date.parse(rawItem.createdAtISO))
        ? rawItem.createdAtISO
        : new Date().toISOString();
    const dateKey =
      typeof rawItem.dateKey === 'string' && DATE_KEY_RE.test(rawItem.dateKey)
        ? rawItem.dateKey
        : getDateKeyFromMs(Date.parse(createdAtISO));
    items.push({
      id,
      text,
      category: sanitizePeladitaCategory(rawItem.category),
      favorite: Boolean(rawItem.favorite),
      done: Boolean(rawItem.done),
      createdAtISO,
      dateKey,
    });
  }
  return { items };
}

export function finalizePeladitasState(state: PeladitasState): PeladitasState {
  return sanitizePeladitasState(state);
}

export function computePeladitasStats(
  state: PeladitasState,
  todayKey: string
): PeladitasStats {
  let pendingCount = 0;
  let doneCount = 0;
  let favoriteCount = 0;
  let todayCount = 0;

  for (const item of state.items) {
    if (item.done) doneCount += 1;
    else pendingCount += 1;
    if (item.favorite) favoriteCount += 1;
    if (item.dateKey === todayKey) todayCount += 1;
  }

  return {
    total: state.items.length,
    pendingCount,
    doneCount,
    favoriteCount,
    todayCount,
  };
}
