export type GrowthAreaStatus =
  | 'por_empezar'
  | 'trabajando'
  | 'expandiendo'
  | 'integrado';

export interface GrowthAreaStatusMeta {
  key: GrowthAreaStatus;
  label: string;
  pluralLabel: string;
  dotColor: string;
  accentBar: string;
  badgeClasses: string;
  activeRing: string;
}

export const GROWTH_AREA_STATUS_ORDER: ReadonlyArray<GrowthAreaStatus> = [
  'por_empezar',
  'trabajando',
  'expandiendo',
  'integrado',
];

export const GROWTH_AREA_STATUS_META: Record<
  GrowthAreaStatus,
  GrowthAreaStatusMeta
> = {
  por_empezar: {
    key: 'por_empezar',
    label: 'Por empezar',
    pluralLabel: 'Por empezar',
    dotColor: '#C94A4A',
    accentBar: 'bg-[#C94A4A]',
    badgeClasses: 'bg-[#FDECEC] text-[#8F2A2A] border-[#F0C1C1]',
    activeRing: 'ring-[#C94A4A]/50',
  },
  trabajando: {
    key: 'trabajando',
    label: 'Trabajando',
    pluralLabel: 'Trabajando',
    dotColor: '#C99A2E',
    accentBar: 'bg-[#C99A2E]',
    badgeClasses: 'bg-[#FEF7DF] text-[#7A5908] border-[#EED78E]',
    activeRing: 'ring-[#C99A2E]/50',
  },
  expandiendo: {
    key: 'expandiendo',
    label: 'Expandiendo',
    pluralLabel: 'Expandiendo',
    dotColor: '#3D8B5B',
    accentBar: 'bg-[#3D8B5B]',
    badgeClasses: 'bg-[#E8F5EC] text-[#1F5A36] border-[#B4DEC2]',
    activeRing: 'ring-[#3D8B5B]/50',
  },
  integrado: {
    key: 'integrado',
    label: 'Integrado',
    pluralLabel: 'Integrados',
    dotColor: '#3A78B5',
    accentBar: 'bg-[#3A78B5]',
    badgeClasses: 'bg-[#E8F2FC] text-[#1E4A75] border-[#B5D3EE]',
    activeRing: 'ring-[#3A78B5]/50',
  },
};

export interface GrowthAreaItem {
  id: string;
  text: string;
  status: GrowthAreaStatus;
  note?: string;
}

export interface GrowthAreaColumn {
  id: string;
  title: string;
  status: GrowthAreaStatus;
  linkedHabitIds: string[];
  items: GrowthAreaItem[];
}

export const DEFAULT_GROWTH_AREA_TITLES: ReadonlyArray<{
  id: string;
  title: string;
  status: GrowthAreaStatus;
}> = [
  { id: 'area-snca', title: 'SNCA', status: 'trabajando' },
  { id: 'area-enfoque', title: 'Enfoque', status: 'trabajando' },
  { id: 'area-regulacion', title: 'Regulación', status: 'trabajando' },
  { id: 'area-pareja', title: 'Pareja', status: 'por_empezar' },
  { id: 'area-social', title: 'Social', status: 'por_empezar' },
  { id: 'area-cuerpo', title: 'Cuerpo', status: 'expandiendo' },
  { id: 'area-orden', title: 'Orden', status: 'integrado' },
];

export function createDefaultGrowthAreas(): GrowthAreaColumn[] {
  return DEFAULT_GROWTH_AREA_TITLES.map((entry) => ({
    id: entry.id,
    title: entry.title,
    status: entry.status,
    linkedHabitIds: [],
    items: [],
  }));
}

export function isValidGrowthAreaStatus(val: unknown): val is GrowthAreaStatus {
  return (
    val === 'por_empezar' ||
    val === 'trabajando' ||
    val === 'expandiendo' ||
    val === 'integrado'
  );
}

export function parseGrowthAreaStatus(val: unknown): GrowthAreaStatus {
  if (isValidGrowthAreaStatus(val)) return val;
  if (typeof val === 'string') {
    const norm = val
      .trim()
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
    if (norm.includes('integr')) return 'integrado';
    if (norm.includes('expand')) return 'expandiendo';
    if (norm.includes('trabaj')) return 'trabajando';
    if (norm.includes('empezar') || norm.includes('inicio')) return 'por_empezar';
  }
  return 'por_empezar';
}

export function cycleGrowthAreaStatus(
  current: GrowthAreaStatus
): GrowthAreaStatus {
  const idx = GROWTH_AREA_STATUS_ORDER.indexOf(current);
  return GROWTH_AREA_STATUS_ORDER[(idx + 1) % GROWTH_AREA_STATUS_ORDER.length];
}

function makeId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export function sanitizeGrowthAreas(raw: unknown): GrowthAreaColumn[] {
  if (!Array.isArray(raw)) return createDefaultGrowthAreas();
  const seenColIds = new Set<string>();
  const globalSeenHabitIds = new Set<string>();
  const out: GrowthAreaColumn[] = [];

  for (let i = 0; i < raw.length; i += 1) {
    const entry = raw[i];
    if (!entry || typeof entry !== 'object') continue;
    const obj = entry as Record<string, unknown>;
    const title = typeof obj.title === 'string' ? obj.title.trim() : '';
    if (!title) continue;

    let id =
      typeof obj.id === 'string' && obj.id.trim()
        ? obj.id.trim()
        : `area-${i + 1}`;
    while (seenColIds.has(id)) {
      id = `${id}-${i + 1}`;
    }
    seenColIds.add(id);

    const status = parseGrowthAreaStatus(obj.status);

    const linkedHabitIds: string[] = [];
    if (Array.isArray(obj.linkedHabitIds)) {
      for (const h of obj.linkedHabitIds) {
        if (typeof h !== 'string') continue;
        const cleanId = h.trim();
        if (!cleanId || globalSeenHabitIds.has(cleanId)) continue;
        globalSeenHabitIds.add(cleanId);
        linkedHabitIds.push(cleanId);
      }
    }

    const items: GrowthAreaItem[] = [];
    const seenItemIds = new Set<string>();
    if (Array.isArray(obj.items)) {
      for (let j = 0; j < obj.items.length; j += 1) {
        const rawItem = obj.items[j];
        if (!rawItem || typeof rawItem !== 'object') continue;
        const io = rawItem as Record<string, unknown>;
        const text = typeof io.text === 'string' ? io.text.trim() : '';
        if (!text) continue;
        let itemId =
          typeof io.id === 'string' && io.id.trim()
            ? io.id.trim()
            : `${id}-item-${j + 1}`;
        while (seenItemIds.has(itemId)) {
          itemId = `${itemId}-${j + 1}`;
        }
        seenItemIds.add(itemId);
        const note = typeof io.note === 'string' ? io.note.trim() : '';
        items.push({
          id: itemId,
          text,
          status: parseGrowthAreaStatus(io.status),
          ...(note ? { note } : {}),
        });
      }
    }

    out.push({ id, title, status, linkedHabitIds, items });
  }

  return out.length > 0 ? out : createDefaultGrowthAreas();
}

export function addGrowthAreaColumn(
  columns: ReadonlyArray<GrowthAreaColumn>,
  title: string,
  status: GrowthAreaStatus = 'por_empezar',
  id?: string
): GrowthAreaColumn[] {
  const cleanTitle = title.trim();
  if (!cleanTitle) return [...columns];
  return [
    ...columns,
    {
      id: id?.trim() || makeId('area'),
      title: cleanTitle,
      status,
      linkedHabitIds: [],
      items: [],
    },
  ];
}

export function updateGrowthAreaColumn(
  columns: ReadonlyArray<GrowthAreaColumn>,
  columnId: string,
  patch: { title?: string; status?: GrowthAreaStatus }
): GrowthAreaColumn[] {
  return columns.map((col) => {
    if (col.id !== columnId) return col;
    return {
      ...col,
      ...(typeof patch.title === 'string'
        ? { title: patch.title.trim() || col.title }
        : {}),
      ...(patch.status ? { status: patch.status } : {}),
    };
  });
}

export function removeGrowthAreaColumn(
  columns: ReadonlyArray<GrowthAreaColumn>,
  columnId: string
): GrowthAreaColumn[] {
  if (columns.length <= 1) return [...columns];
  return columns.filter((col) => col.id !== columnId);
}

export function moveGrowthAreaColumn(
  columns: ReadonlyArray<GrowthAreaColumn>,
  columnId: string,
  direction: -1 | 1
): GrowthAreaColumn[] {
  const idx = columns.findIndex((col) => col.id === columnId);
  if (idx < 0) return [...columns];
  const targetIdx = idx + direction;
  if (targetIdx < 0 || targetIdx >= columns.length) return [...columns];
  const copy = [...columns];
  const [moved] = copy.splice(idx, 1);
  copy.splice(targetIdx, 0, moved);
  return copy;
}

export function toggleLinkedHabitOnArea(
  columns: ReadonlyArray<GrowthAreaColumn>,
  columnId: string,
  habitId: string
): GrowthAreaColumn[] {
  const cleanId = habitId.trim();
  if (!cleanId) return [...columns];
  const targetCol = columns.find((col) => col.id === columnId);
  if (!targetCol) return [...columns];
  const alreadyInTarget = targetCol.linkedHabitIds.includes(cleanId);

  if (alreadyInTarget) {
    return columns.map((col) =>
      col.id === columnId
        ? {
            ...col,
            linkedHabitIds: col.linkedHabitIds.filter((id) => id !== cleanId),
          }
        : col
    );
  }

  return columns.map((col) => {
    if (col.id === columnId) {
      return {
        ...col,
        linkedHabitIds: [...col.linkedHabitIds, cleanId],
      };
    }
    if (col.linkedHabitIds.includes(cleanId)) {
      return {
        ...col,
        linkedHabitIds: col.linkedHabitIds.filter((id) => id !== cleanId),
      };
    }
    return col;
  });
}

export function moveLinkedHabitBetweenAreas(
  columns: ReadonlyArray<GrowthAreaColumn>,
  fromColumnId: string,
  toColumnId: string,
  habitId: string
): GrowthAreaColumn[] {
  const cleanId = habitId.trim();
  if (!cleanId || fromColumnId === toColumnId) return [...columns];
  const destExists = columns.some((col) => col.id === toColumnId);
  if (!destExists) return [...columns];

  return columns.map((col) => {
    if (col.id === toColumnId) {
      if (col.linkedHabitIds.includes(cleanId)) return col;
      return {
        ...col,
        linkedHabitIds: [...col.linkedHabitIds, cleanId],
      };
    }
    if (col.linkedHabitIds.includes(cleanId)) {
      return {
        ...col,
        linkedHabitIds: col.linkedHabitIds.filter((id) => id !== cleanId),
      };
    }
    return col;
  });
}

export function addGrowthAreaItem(
  columns: ReadonlyArray<GrowthAreaColumn>,
  columnId: string,
  input: {
    text: string;
    status?: GrowthAreaStatus;
    note?: string;
    id?: string;
  }
): GrowthAreaColumn[] {
  const cleanText = input.text.trim();
  if (!cleanText) return [...columns];
  return columns.map((col) => {
    if (col.id !== columnId) return col;
    const cleanNote = input.note?.trim();
    return {
      ...col,
      items: [
        ...col.items,
        {
          id: input.id?.trim() || makeId('aitem'),
          text: cleanText,
          status: input.status ?? 'por_empezar',
          ...(cleanNote ? { note: cleanNote } : {}),
        },
      ],
    };
  });
}

export function updateGrowthAreaItem(
  columns: ReadonlyArray<GrowthAreaColumn>,
  columnId: string,
  itemId: string,
  patch: { text?: string; status?: GrowthAreaStatus; note?: string }
): GrowthAreaColumn[] {
  return columns.map((col) => {
    if (col.id !== columnId) return col;
    return {
      ...col,
      items: col.items.map((item) => {
        if (item.id !== itemId) return item;
        const nextNote =
          patch.note !== undefined ? patch.note.trim() || undefined : item.note;
        return {
          id: item.id,
          text:
            typeof patch.text === 'string' && patch.text.trim()
              ? patch.text.trim()
              : item.text,
          status: patch.status ?? item.status,
          ...(nextNote ? { note: nextNote } : {}),
        };
      }),
    };
  });
}

export function removeGrowthAreaItem(
  columns: ReadonlyArray<GrowthAreaColumn>,
  columnId: string,
  itemId: string
): GrowthAreaColumn[] {
  return columns.map((col) =>
    col.id === columnId
      ? { ...col, items: col.items.filter((item) => item.id !== itemId) }
      : col
  );
}

export function countGrowthAreasByStatus(
  columns: ReadonlyArray<GrowthAreaColumn>
): Record<GrowthAreaStatus, number> {
  const counts: Record<GrowthAreaStatus, number> = {
    por_empezar: 0,
    trabajando: 0,
    expandiendo: 0,
    integrado: 0,
  };
  for (const col of columns) {
    counts[col.status] += 1;
  }
  return counts;
}
