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

export type TranslateResponseOutcome =
  | { action: 'success'; translation: string }
  | { action: 'retry'; delayMs: number }
  | { action: 'error'; message: string; staticHost?: boolean };

export interface TranslateResponseMeta {
  ok: boolean;
  status: number;
  redirected: boolean;
  contentType: string;
  rawBody: string;
  attempt: number;
}

export function classifyTranslateResponse(
  meta: TranslateResponseMeta
): TranslateResponseOutcome {
  const { ok, status, redirected, contentType, rawBody, attempt } = meta;
  const trimmedBody = rawBody.trim();
  const isHtml =
    /text\/html/i.test(contentType) ||
    /^<!doctype html|^<html[\s>]/i.test(trimmedBody);

  let data: { translation?: unknown; error?: unknown } = {};
  if (trimmedBody && !isHtml) {
    try {
      const parsed = JSON.parse(trimmedBody);
      if (parsed && typeof parsed === 'object') {
        data = parsed as { translation?: unknown; error?: unknown };
      }
    } catch {
      data = {};
    }
  }

  const serverError =
    typeof data.error === 'string' && data.error.trim()
      ? data.error.trim()
      : '';

  if (!ok && !serverError && (status === 404 || status === 405)) {
    return {
      action: 'error',
      staticHost: true,
      message: `El servidor de traducción no corre en esta URL estática (HTTP ${status}, por ejemplo GitHub Pages). Abre ANCLA desde el enlace con servidor o conecta Google Sheets para traducción literal.`,
    };
  }

  if (redirected || (isHtml && !serverError)) {
    return {
      action: 'error',
      message: `La ruta de traducción devolvió una página inesperada (HTTP ${status}). Recarga la página e intenta de nuevo.`,
    };
  }

  if (!ok) {
    const retryable =
      status === 408 ||
      status === 429 ||
      status === 502 ||
      status === 503 ||
      status === 504;
    if (attempt === 0 && retryable) {
      return {
        action: 'retry',
        delayMs: status === 429 ? 1400 : 800,
      };
    }

    if (serverError) {
      return { action: 'error', message: serverError };
    }
    if (status === 401 || status === 403) {
      return {
        action: 'error',
        message: `La sesión expiró o no se autorizó la traducción (HTTP ${status}). Recarga la página e intenta de nuevo.`,
      };
    }
    if (status === 429) {
      return {
        action: 'error',
        message:
          'Se alcanzó el límite de traducción por ahora. Espera un momento e intenta de nuevo.',
      };
    }
    if (status >= 500) {
      return {
        action: 'error',
        message: `El servicio de traducción está ocupado (HTTP ${status}). Intenta de nuevo.`,
      };
    }
    return {
      action: 'error',
      message: `No se pudo traducir esta fila (HTTP ${status}).`,
    };
  }

  if (typeof data.translation === 'string' && data.translation.trim()) {
    return { action: 'success', translation: data.translation };
  }

  return {
    action: 'error',
    message: 'La respuesta de traducción llegó vacía. Intenta de nuevo.',
  };
}

