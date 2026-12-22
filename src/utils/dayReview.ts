export const DAY_REVIEW_MIN = 0;
export const DAY_REVIEW_MAX = 10;
export const DAY_REVIEW_DEFAULT_VALUE = 5;

export interface DayReviewQuestion {
  id: string;
  label: string;
}

export interface DayReviewHistoryEntry {
  dateKey: string;
  values: Record<string, number>;
  labels: Record<string, string>;
  updatedAtISO: string;
}

export interface DayReviewState {
  questions: DayReviewQuestion[];
  activeDateKey: string;
  todayValues: Record<string, number>;
  hasTodayChanges: boolean;
  history: Record<string, DayReviewHistoryEntry>;
}

export const DEFAULT_DAY_REVIEW_QUESTIONS: ReadonlyArray<DayReviewQuestion> = [
  { id: 'regulacion', label: 'Regulación / enfoque' },
  { id: 'apego', label: 'Apego a lista' },
  { id: 'avance', label: 'Sentido de avance' },
  { id: 'cabeza', label: 'Fuera de mi cabeza' },
  { id: 'conexion', label: 'Conexión bonita' },
];

export function createDefaultDayReviewQuestions(): DayReviewQuestion[] {
  return DEFAULT_DAY_REVIEW_QUESTIONS.map((q) => ({ ...q }));
}

export function clampDayReviewValue(value: number): number {
  if (!Number.isFinite(value)) return DAY_REVIEW_DEFAULT_VALUE;
  const rounded = Math.round(value);
  if (rounded < DAY_REVIEW_MIN) return DAY_REVIEW_MIN;
  if (rounded > DAY_REVIEW_MAX) return DAY_REVIEW_MAX;
  return rounded;
}

export function buildDefaultValuesForQuestions(
  questions: DayReviewQuestion[]
): Record<string, number> {
  const values: Record<string, number> = {};
  for (const q of questions) {
    values[q.id] = DAY_REVIEW_DEFAULT_VALUE;
  }
  return values;
}

export function createDefaultDayReviewState(todayKey: string): DayReviewState {
  const questions = createDefaultDayReviewQuestions();
  return {
    questions,
    activeDateKey: todayKey,
    todayValues: buildDefaultValuesForQuestions(questions),
    hasTodayChanges: false,
    history: {},
  };
}

function buildSnapshotEntry(
  dateKey: string,
  questions: DayReviewQuestion[],
  todayValues: Record<string, number>,
  nowISO: string
): DayReviewHistoryEntry {
  const values: Record<string, number> = {};
  const labels: Record<string, string> = {};
  for (const q of questions) {
    values[q.id] = clampDayReviewValue(
      todayValues[q.id] ?? DAY_REVIEW_DEFAULT_VALUE
    );
    labels[q.id] = q.label.trim() || q.id;
  }
  return {
    dateKey,
    values,
    labels,
    updatedAtISO: nowISO,
  };
}

export function rolloverDayReviewState(
  state: DayReviewState,
  nextDateKey: string,
  nowISO: string = new Date().toISOString()
): DayReviewState {
  const nextHistory: Record<string, DayReviewHistoryEntry> = {
    ...state.history,
  };

  if (state.activeDateKey && state.activeDateKey !== nextDateKey && state.hasTodayChanges) {
    nextHistory[state.activeDateKey] = buildSnapshotEntry(
      state.activeDateKey,
      state.questions,
      state.todayValues,
      nowISO
    );
  }

  return {
    ...state,
    activeDateKey: nextDateKey,
    todayValues: buildDefaultValuesForQuestions(state.questions),
    hasTodayChanges: false,
    history: nextHistory,
  };
}

export function sanitizeDayReviewState(
  raw: unknown,
  todayKey: string,
  nowISO: string = new Date().toISOString()
): DayReviewState {
  if (!raw || typeof raw !== 'object') {
    return createDefaultDayReviewState(todayKey);
  }
  const obj = raw as Partial<DayReviewState>;

  const rawQuestions = Array.isArray(obj.questions) ? obj.questions : [];
  const seenIds = new Set<string>();
  const questions: DayReviewQuestion[] = [];
  for (const item of rawQuestions) {
    if (!item || typeof item !== 'object') continue;
    const candidate = item as { id?: unknown; label?: unknown };
    const id = typeof candidate.id === 'string' ? candidate.id.trim() : '';
    const label =
      typeof candidate.label === 'string' ? candidate.label.trim() : '';
    if (!id || !label || seenIds.has(id)) continue;
    seenIds.add(id);
    questions.push({ id, label });
  }

  const finalQuestions =
    questions.length > 0 ? questions : createDefaultDayReviewQuestions();

  const todayValues = buildDefaultValuesForQuestions(finalQuestions);
  if (obj.todayValues && typeof obj.todayValues === 'object') {
    const rawVals = obj.todayValues as Record<string, unknown>;
    for (const q of finalQuestions) {
      if (typeof rawVals[q.id] === 'number') {
        todayValues[q.id] = clampDayReviewValue(rawVals[q.id] as number);
      }
    }
  }

  const history: Record<string, DayReviewHistoryEntry> = {};
  if (obj.history && typeof obj.history === 'object') {
    for (const [dateKey, entry] of Object.entries(obj.history)) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) continue;
      if (!entry || typeof entry !== 'object') continue;
      const e = entry as Partial<DayReviewHistoryEntry>;
      if (!e.values || typeof e.values !== 'object') continue;
      const cleanValues: Record<string, number> = {};
      const cleanLabels: Record<string, string> = {};
      for (const [qid, val] of Object.entries(e.values)) {
        if (typeof val !== 'number') continue;
        cleanValues[qid] = clampDayReviewValue(val);
        const rawLabel =
          e.labels && typeof e.labels === 'object'
            ? (e.labels as Record<string, unknown>)[qid]
            : undefined;
        cleanLabels[qid] =
          typeof rawLabel === 'string' && rawLabel.trim()
            ? rawLabel.trim()
            : qid;
      }
      if (Object.keys(cleanValues).length === 0) continue;
      history[dateKey] = {
        dateKey,
        values: cleanValues,
        labels: cleanLabels,
        updatedAtISO:
          typeof e.updatedAtISO === 'string' ? e.updatedAtISO : nowISO,
      };
    }
  }

  const activeDateKey =
    typeof obj.activeDateKey === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(obj.activeDateKey)
      ? obj.activeDateKey
      : todayKey;

  const baseState: DayReviewState = {
    questions: finalQuestions,
    activeDateKey,
    todayValues,
    hasTodayChanges: Boolean(obj.hasTodayChanges),
    history,
  };

  if (activeDateKey !== todayKey) {
    return rolloverDayReviewState(baseState, todayKey, nowISO);
  }

  return baseState;
}

export function updateDayReviewValue(
  state: DayReviewState,
  questionId: string,
  value: number,
  todayKey: string,
  nowISO: string = new Date().toISOString()
): DayReviewState {
  const activeState =
    state.activeDateKey !== todayKey
      ? rolloverDayReviewState(state, todayKey, nowISO)
      : state;

  const nextValues: Record<string, number> = {
    ...activeState.todayValues,
    [questionId]: clampDayReviewValue(value),
  };

  const entry = buildSnapshotEntry(
    todayKey,
    activeState.questions,
    nextValues,
    nowISO
  );

  return {
    ...activeState,
    activeDateKey: todayKey,
    todayValues: nextValues,
    hasTodayChanges: true,
    history: {
      ...activeState.history,
      [todayKey]: entry,
    },
  };
}

export function updateDayReviewQuestionLabel(
  state: DayReviewState,
  questionId: string,
  label: string,
  nowISO: string = new Date().toISOString()
): DayReviewState {
  const nextQuestions = state.questions.map((q) =>
    q.id === questionId ? { ...q, label } : q
  );
  const nextHistory = { ...state.history };
  if (state.hasTodayChanges && state.activeDateKey) {
    nextHistory[state.activeDateKey] = buildSnapshotEntry(
      state.activeDateKey,
      nextQuestions,
      state.todayValues,
      nowISO
    );
  }
  return {
    ...state,
    questions: nextQuestions,
    history: nextHistory,
  };
}

export function addDayReviewQuestion(
  state: DayReviewState,
  label: string,
  id?: string,
  nowISO: string = new Date().toISOString()
): DayReviewState {
  const trimmed = label.trim();
  if (!trimmed) return state;
  const newId =
    id?.trim() || `dr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const nextQuestions = [...state.questions, { id: newId, label: trimmed }];
  const nextValues = {
    ...state.todayValues,
    [newId]: DAY_REVIEW_DEFAULT_VALUE,
  };
  const nextHistory = { ...state.history };
  if (state.hasTodayChanges && state.activeDateKey) {
    nextHistory[state.activeDateKey] = buildSnapshotEntry(
      state.activeDateKey,
      nextQuestions,
      nextValues,
      nowISO
    );
  }
  return {
    ...state,
    questions: nextQuestions,
    todayValues: nextValues,
    history: nextHistory,
  };
}

export function removeDayReviewQuestion(
  state: DayReviewState,
  questionId: string,
  nowISO: string = new Date().toISOString()
): DayReviewState {
  if (state.questions.length <= 1) return state;
  const nextQuestions = state.questions.filter((q) => q.id !== questionId);
  if (nextQuestions.length === state.questions.length) return state;
  const nextValues = { ...state.todayValues };
  delete nextValues[questionId];
  const nextHistory = { ...state.history };
  if (state.hasTodayChanges && state.activeDateKey) {
    nextHistory[state.activeDateKey] = buildSnapshotEntry(
      state.activeDateKey,
      nextQuestions,
      nextValues,
      nowISO
    );
  }
  return {
    ...state,
    questions: nextQuestions,
    todayValues: nextValues,
    history: nextHistory,
  };
}

export function resetDayReviewQuestions(state: DayReviewState): DayReviewState {
  const questions = createDefaultDayReviewQuestions();
  const nextValues: Record<string, number> = {};
  for (const q of questions) {
    nextValues[q.id] = clampDayReviewValue(
      state.todayValues[q.id] ?? DAY_REVIEW_DEFAULT_VALUE
    );
  }
  return {
    ...state,
    questions,
    todayValues: nextValues,
  };
}

export function computeAverageScore(values: Record<string, number>): number {
  const nums = Object.values(values).filter((v) => Number.isFinite(v));
  if (nums.length === 0) return 0;
  const sum = nums.reduce((acc, v) => acc + v, 0);
  return Math.round((sum / nums.length) * 10) / 10;
}

export function getSortedDayReviewHistory(
  history: Record<string, DayReviewHistoryEntry>,
  limit = 14
): DayReviewHistoryEntry[] {
  return Object.values(history)
    .sort((a, b) => b.dateKey.localeCompare(a.dateKey))
    .slice(0, limit);
}

export function formatDayReviewDateLabel(dateKey: string): string {
  const parts = dateKey.split('-');
  if (parts.length !== 3) return dateKey;
  const [, mm, dd] = parts;
  const months = [
    'ene',
    'feb',
    'mar',
    'abr',
    'may',
    'jun',
    'jul',
    'ago',
    'sep',
    'oct',
    'nov',
    'dic',
  ];
  const mIdx = Number(mm) - 1;
  const monthLabel = months[mIdx] ?? mm;
  return `${Number(dd)} ${monthLabel}`;
}

export function getPreviousDateKey(dateKey: string): string {
  const parts = dateKey.split('-');
  if (parts.length !== 3) return dateKey;
  const year = Number(parts[0]);
  const month = Number(parts[1]);
  const day = Number(parts[2]);
  if (!Number.isFinite(year) || !Number.isFinite(month) || !Number.isFinite(day)) {
    return dateKey;
  }
  const dt = new Date(year, month - 1, day - 1);
  const yyyy = String(dt.getFullYear());
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const dd = String(dt.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export function getDayReviewValuesForDate(
  state: DayReviewState,
  targetDateKey: string,
  todayKey: string
): { values: Record<string, number>; hasSaved: boolean } {
  if (targetDateKey === todayKey) {
    const values: Record<string, number> = {};
    for (const q of state.questions) {
      values[q.id] = clampDayReviewValue(
        state.todayValues[q.id] ?? DAY_REVIEW_DEFAULT_VALUE
      );
    }
    return { values, hasSaved: state.hasTodayChanges };
  }

  const savedEntry = state.history[targetDateKey];
  const values: Record<string, number> = {};
  for (const q of state.questions) {
    values[q.id] = clampDayReviewValue(
      savedEntry?.values[q.id] ?? DAY_REVIEW_DEFAULT_VALUE
    );
  }
  return { values, hasSaved: Boolean(savedEntry) };
}

export function updateDayReviewValueForDate(
  state: DayReviewState,
  targetDateKey: string,
  questionId: string,
  value: number,
  todayKey: string,
  nowISO: string = new Date().toISOString()
): DayReviewState {
  if (targetDateKey === todayKey) {
    return updateDayReviewValue(state, questionId, value, todayKey, nowISO);
  }

  const activeState =
    state.activeDateKey !== todayKey
      ? rolloverDayReviewState(state, todayKey, nowISO)
      : state;

  const existing = activeState.history[targetDateKey];
  const nextValues: Record<string, number> = {};
  const nextLabels: Record<string, string> = {};

  if (existing) {
    for (const [k, v] of Object.entries(existing.values)) {
      nextValues[k] = clampDayReviewValue(v);
      nextLabels[k] = existing.labels[k] ?? k;
    }
  }

  for (const q of activeState.questions) {
    if (nextValues[q.id] === undefined) {
      nextValues[q.id] = DAY_REVIEW_DEFAULT_VALUE;
    }
    if (!nextLabels[q.id]) {
      nextLabels[q.id] = q.label.trim() || q.id;
    }
  }

  nextValues[questionId] = clampDayReviewValue(value);
  const questionMatch = activeState.questions.find((q) => q.id === questionId);
  if (questionMatch) {
    nextLabels[questionId] = questionMatch.label.trim() || questionId;
  }

  return {
    ...activeState,
    history: {
      ...activeState.history,
      [targetDateKey]: {
        dateKey: targetDateKey,
        values: nextValues,
        labels: nextLabels,
        updatedAtISO: nowISO,
      },
    },
  };
}

