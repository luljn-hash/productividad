export const PRESENCE_STORAGE_KEY = 'ancla_presence_tracker_v1';

export const DEFAULT_PRESENCE_CHECKLIST_TEXTS: string[] = [
  'Mirada suave en un punto de la pared',
  'Celular lejos o boca abajo',
  'Hombros sueltos y mandíbula relajada',
  'Respirar sin forzar el ritmo',
  'Volver al punto cada vez que aparece un pensamiento',
];

export type PresenceType = 'mini_renovacion' | 'practica';

export const DEFAULT_PRESENCE_TYPE: PresenceType = 'mini_renovacion';

export const PRESENCE_TYPE_META: Record<
  PresenceType,
  { label: string; shortLabel: string; hint: string }
> = {
  mini_renovacion: {
    label: 'Mini renovación',
    shortLabel: 'Mini ren.',
    hint: 'Pausa breve para reiniciar la mente y volver al presente.',
  },
  practica: {
    label: 'Práctica',
    shortLabel: 'Práctica',
    hint: 'Sesión dedicada de presencia mirando la pared.',
  },
};

export interface PresenceChecklistItem {
  id: string;
  text: string;
  checked: boolean;
}

export interface PresenceSession {
  id: string;
  createdAtISO: string;
  dateKey: string;
  durationSeconds: number;
  type: PresenceType;
  note: string;
  checkedCount: number;
  checklistTotal: number;
}

export interface PresenceState {
  selectedType: PresenceType;
  sessions: PresenceSession[];
  checklist: PresenceChecklistItem[];
}

export interface PresenceStats {
  count: number;
  recordSeconds: number;
  averageAllSeconds: number;
  averageLast30DaysSeconds: number;
  last30DaysCount: number;
  todayCount: number;
  todayTotalSeconds: number;
}

const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;
const MAX_SESSIONS = 500;
const MAX_SESSION_SECONDS = 12 * 60 * 60; // 12h safety cap

export function sanitizePresenceType(raw: unknown): PresenceType {
  return raw === 'practica' ? 'practica' : DEFAULT_PRESENCE_TYPE;
}

export function createDefaultPresenceChecklist(): PresenceChecklistItem[] {
  return DEFAULT_PRESENCE_CHECKLIST_TEXTS.map((text, idx) => ({
    id: `prs-${idx + 1}`,
    text,
    checked: false,
  }));
}

export function createDefaultPresenceState(): PresenceState {
  return {
    selectedType: DEFAULT_PRESENCE_TYPE,
    sessions: [],
    checklist: createDefaultPresenceChecklist(),
  };
}

export function setPresenceSelectedType(
  state: PresenceState,
  type: PresenceType
): PresenceState {
  return {
    ...state,
    selectedType: sanitizePresenceType(type),
  };
}

export function formatPresenceDuration(totalSeconds: number): string {
  const safe = Math.max(0, Math.round(Number.isFinite(totalSeconds) ? totalSeconds : 0));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;
  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  }
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function clampPresenceSeconds(rawSeconds: number): number {
  if (!Number.isFinite(rawSeconds)) return 0;
  return Math.min(MAX_SESSION_SECONDS, Math.max(0, Math.round(rawSeconds)));
}

export function getLocalDateKeyFromMs(ms: number): string {
  const d = new Date(ms);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function computePresenceStats(
  sessions: ReadonlyArray<PresenceSession>,
  nowMs: number = Date.now(),
  filterType?: PresenceType
): PresenceStats {
  const scoped = filterType
    ? sessions.filter((s) => sanitizePresenceType(s.type) === filterType)
    : sessions;

  if (scoped.length === 0) {
    return {
      count: 0,
      recordSeconds: 0,
      averageAllSeconds: 0,
      averageLast30DaysSeconds: 0,
      last30DaysCount: 0,
      todayCount: 0,
      todayTotalSeconds: 0,
    };
  }

  const cutoffMs = nowMs - THIRTY_DAYS_MS;
  const todayKey = getLocalDateKeyFromMs(nowMs);

  let totalAll = 0;
  let recordSeconds = 0;
  let totalLast30 = 0;
  let last30DaysCount = 0;
  let todayCount = 0;
  let todayTotalSeconds = 0;

  for (const s of scoped) {
    const dur = clampPresenceSeconds(s.durationSeconds);
    totalAll += dur;
    if (dur > recordSeconds) recordSeconds = dur;

    const ts = Date.parse(s.createdAtISO);
    if (Number.isFinite(ts) && ts >= cutoffMs && ts <= nowMs + 60_000) {
      totalLast30 += dur;
      last30DaysCount += 1;
    }

    if (s.dateKey === todayKey) {
      todayCount += 1;
      todayTotalSeconds += dur;
    }
  }

  return {
    count: scoped.length,
    recordSeconds,
    averageAllSeconds: Math.round(totalAll / scoped.length),
    averageLast30DaysSeconds:
      last30DaysCount > 0 ? Math.round(totalLast30 / last30DaysCount) : 0,
    last30DaysCount,
    todayCount,
    todayTotalSeconds,
  };
}

export function addPresenceSession(
  state: PresenceState,
  input: {
    durationSeconds: number;
    type?: PresenceType;
    note?: string;
    nowMs?: number;
  }
): PresenceState {
  const durationSeconds = clampPresenceSeconds(input.durationSeconds);
  if (durationSeconds <= 0) return state;
  const nowMs = input.nowMs ?? Date.now();
  const checkedCount = state.checklist.filter((item) => item.checked).length;
  const session: PresenceSession = {
    id: `ps-${nowMs}-${Math.random().toString(36).slice(2, 6)}`,
    createdAtISO: new Date(nowMs).toISOString(),
    dateKey: getLocalDateKeyFromMs(nowMs),
    durationSeconds,
    type: sanitizePresenceType(input.type ?? state.selectedType),
    note: (input.note ?? '').trim().slice(0, 220),
    checkedCount,
    checklistTotal: state.checklist.length,
  };
  const nextSessions = [session, ...state.sessions].slice(0, MAX_SESSIONS);
  return {
    ...state,
    sessions: nextSessions,
  };
}

export function removePresenceSession(
  state: PresenceState,
  sessionId: string
): PresenceState {
  return {
    ...state,
    sessions: state.sessions.filter((s) => s.id !== sessionId),
  };
}

export function togglePresenceChecklistItem(
  state: PresenceState,
  id: string
): PresenceState {
  return {
    ...state,
    checklist: state.checklist.map((item) =>
      item.id === id ? { ...item, checked: !item.checked } : item
    ),
  };
}

export function addPresenceChecklistItem(
  state: PresenceState,
  text: string
): PresenceState {
  const clean = text.trim().slice(0, 180);
  if (!clean) return state;
  return {
    ...state,
    checklist: [
      ...state.checklist,
      {
        id: `prs-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        text: clean,
        checked: false,
      },
    ],
  };
}

/** Preserves spaces naturally while typing; trimming happens on finalize/save. */
export function updatePresenceChecklistItem(
  state: PresenceState,
  id: string,
  text: string
): PresenceState {
  const raw = text.slice(0, 180);
  return {
    ...state,
    checklist: state.checklist.map((item) =>
      item.id === id ? { ...item, text: raw } : item
    ),
  };
}

export function finalizePresenceChecklist(state: PresenceState): PresenceState {
  return sanitizePresenceState(state);
}

export function removePresenceChecklistItem(
  state: PresenceState,
  id: string
): PresenceState {
  if (state.checklist.length <= 1) return state;
  return {
    ...state,
    checklist: state.checklist.filter((item) => item.id !== id),
  };
}

export function resetPresenceChecklistChecks(state: PresenceState): PresenceState {
  return {
    ...state,
    checklist: state.checklist.map((item) => ({ ...item, checked: false })),
  };
}

export function restoreDefaultPresenceChecklist(state: PresenceState): PresenceState {
  return {
    ...state,
    checklist: createDefaultPresenceChecklist(),
  };
}

export function sanitizePresenceState(raw: unknown): PresenceState {
  if (!raw || typeof raw !== 'object') {
    return createDefaultPresenceState();
  }
  const obj = raw as {
    selectedType?: unknown;
    sessions?: unknown;
    checklist?: unknown;
  };

  const checklist: PresenceChecklistItem[] = [];
  if (Array.isArray(obj.checklist)) {
    const seen = new Set<string>();
    for (let i = 0; i < obj.checklist.length; i += 1) {
      const entry = obj.checklist[i];
      if (!entry || typeof entry !== 'object') continue;
      const item = entry as { id?: unknown; text?: unknown; checked?: unknown };
      const text = typeof item.text === 'string' ? item.text.trim().slice(0, 180) : '';
      if (!text) continue;
      let id =
        typeof item.id === 'string' && item.id.trim()
          ? item.id.trim()
          : `prs-${checklist.length + 1}`;
      if (seen.has(id)) id = `${id}-${i + 1}`;
      seen.add(id);
      checklist.push({ id, text, checked: Boolean(item.checked) });
    }
  }

  const sessions: PresenceSession[] = [];
  if (Array.isArray(obj.sessions)) {
    for (let i = 0; i < obj.sessions.length && sessions.length < MAX_SESSIONS; i += 1) {
      const entry = obj.sessions[i];
      if (!entry || typeof entry !== 'object') continue;
      const s = entry as Partial<PresenceSession>;
      const durationSeconds = clampPresenceSeconds(Number(s.durationSeconds));
      if (durationSeconds <= 0) continue;
      const createdAtISO =
        typeof s.createdAtISO === 'string' && Number.isFinite(Date.parse(s.createdAtISO))
          ? s.createdAtISO
          : new Date().toISOString();
      const dateKey =
        typeof s.dateKey === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s.dateKey)
          ? s.dateKey
          : getLocalDateKeyFromMs(Date.parse(createdAtISO));
      sessions.push({
        id:
          typeof s.id === 'string' && s.id.trim()
            ? s.id.trim()
            : `ps-${i + 1}`,
        createdAtISO,
        dateKey,
        durationSeconds,
        type: sanitizePresenceType(s.type),
        note: typeof s.note === 'string' ? s.note.trim().slice(0, 220) : '',
        checkedCount: Number.isFinite(Number(s.checkedCount))
          ? Math.max(0, Math.round(Number(s.checkedCount)))
          : 0,
        checklistTotal: Number.isFinite(Number(s.checklistTotal))
          ? Math.max(0, Math.round(Number(s.checklistTotal)))
          : 0,
      });
    }
  }

  return {
    selectedType: sanitizePresenceType(obj.selectedType),
    sessions,
    checklist: checklist.length > 0 ? checklist : createDefaultPresenceChecklist(),
  };
}
