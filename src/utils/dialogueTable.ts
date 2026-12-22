export type DialogueSpeaker = 'Speaker 1:' | 'Speaker 2:';

export const DIALOGUE_SPEAKERS: ReadonlyArray<DialogueSpeaker> = [
  'Speaker 1:',
  'Speaker 2:',
];

export const DEFAULT_DIALOGUE_ROW_COUNT = 20;

export interface DialogueRow {
  id: string;
  speaker: DialogueSpeaker;
  portuguese: string;
  spanish: string;
  translation: string;
}

export function normalizeDialogueSpeaker(value: unknown): DialogueSpeaker {
  return value === 'Speaker 2:' ? 'Speaker 2:' : 'Speaker 1:';
}

export function createDefaultDialogueRows(
  count: number = DEFAULT_DIALOGUE_ROW_COUNT
): DialogueRow[] {
  const safeCount = Math.max(1, Math.floor(count));
  const rows: DialogueRow[] = [];
  for (let i = 0; i < safeCount; i += 1) {
    rows.push({
      id: `dlg-${i + 1}`,
      speaker: i % 2 === 0 ? 'Speaker 1:' : 'Speaker 2:',
      portuguese: '',
      spanish: '',
      translation: '',
    });
  }
  return rows;
}

export function sanitizeDialogueRows(raw: unknown): DialogueRow[] {
  if (!Array.isArray(raw)) {
    return createDefaultDialogueRows();
  }
  const seenIds = new Set<string>();
  const rows: DialogueRow[] = [];
  for (let i = 0; i < raw.length; i += 1) {
    const item = raw[i];
    if (!item || typeof item !== 'object') continue;
    const obj = item as Partial<DialogueRow>;
    const rawId = typeof obj.id === 'string' && obj.id.trim() ? obj.id.trim() : `dlg-row-${i + 1}`;
    const id = seenIds.has(rawId) ? `${rawId}-${i + 1}` : rawId;
    seenIds.add(id);
    rows.push({
      id,
      speaker: normalizeDialogueSpeaker(obj.speaker),
      portuguese: typeof obj.portuguese === 'string' ? obj.portuguese : '',
      spanish: typeof obj.spanish === 'string' ? obj.spanish : '',
      translation: typeof obj.translation === 'string' ? obj.translation : '',
    });
  }
  return rows.length > 0 ? rows : createDefaultDialogueRows();
}

export function reorderDialogueRows(
  rows: ReadonlyArray<DialogueRow>,
  fromId: string,
  toId: string
): DialogueRow[] {
  if (fromId === toId) return [...rows];
  const fromIndex = rows.findIndex((r) => r.id === fromId);
  const toIndex = rows.findIndex((r) => r.id === toId);
  if (fromIndex === -1 || toIndex === -1) return [...rows];

  const next = [...rows];
  const [moved] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, moved);
  return next;
}

export function moveDialogueRowByOffset(
  rows: ReadonlyArray<DialogueRow>,
  id: string,
  offset: -1 | 1
): DialogueRow[] {
  const index = rows.findIndex((r) => r.id === id);
  if (index === -1) return [...rows];
  const targetIndex = index + offset;
  if (targetIndex < 0 || targetIndex >= rows.length) return [...rows];
  const next = [...rows];
  const [moved] = next.splice(index, 1);
  next.splice(targetIndex, 0, moved);
  return next;
}

export function addDialogueRow(
  rows: ReadonlyArray<DialogueRow>,
  id?: string
): DialogueRow[] {
  const lastSpeaker = rows.length > 0 ? rows[rows.length - 1].speaker : 'Speaker 2:';
  const nextSpeaker: DialogueSpeaker =
    lastSpeaker === 'Speaker 1:' ? 'Speaker 2:' : 'Speaker 1:';
  const newId =
    id?.trim() || `dlg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  return [
    ...rows,
    {
      id: newId,
      speaker: nextSpeaker,
      portuguese: '',
      spanish: '',
      translation: '',
    },
  ];
}

export function removeDialogueRow(
  rows: ReadonlyArray<DialogueRow>,
  id: string
): DialogueRow[] {
  if (rows.length <= 1) return [...rows];
  return rows.filter((r) => r.id !== id);
}

export function clearDialogueRowsText(
  rows: ReadonlyArray<DialogueRow>
): DialogueRow[] {
  return rows.map((row) => ({
    ...row,
    portuguese: '',
    spanish: '',
    translation: '',
  }));
}

function flattenCell(value: string): string {
  return value.replace(/\r?\n/g, ' ').replace(/\t/g, ' ').trim();
}

export function buildDialogueTableTsv(rows: ReadonlyArray<DialogueRow>): string {
  const header = ['Speaker', 'Portugués', 'Español', 'Traducción (ES → PT)'].join('\t');
  const lines = rows
    .filter(
      (r) =>
        r.portuguese.trim() !== '' ||
        r.spanish.trim() !== '' ||
        r.translation.trim() !== ''
    )
    .map((r) =>
      [
        r.speaker,
        flattenCell(r.portuguese),
        flattenCell(r.spanish),
        flattenCell(r.translation),
      ].join('\t')
    );
  return [header, ...lines].join('\n');
}
