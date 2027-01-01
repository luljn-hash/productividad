export const FRIENDSHIPS_STORAGE_KEY = 'ancla_friendships_v1';

export type FriendshipCircle =
  | 'cercano'
  | 'amigo'
  | 'familia'
  | 'trabajo'
  | 'conocido';

export const FRIENDSHIP_CIRCLE_META: Record<
  FriendshipCircle,
  { label: string; badgeClass: string }
> = {
  cercano: {
    label: 'Cercano',
    badgeClass: 'bg-[#ECF2EE] text-[#2F4A39] border-[#C9D9CE]',
  },
  amigo: {
    label: 'Amistad',
    badgeClass: 'bg-[#F2EFE7] text-[#4B514D] border-[#DFD8C8]',
  },
  familia: {
    label: 'Familia',
    badgeClass: 'bg-[#FAF0EC] text-[#7A3220] border-[#E4C2B7]',
  },
  trabajo: {
    label: 'Trabajo',
    badgeClass: 'bg-[#EEF1F5] text-[#3B4C5E] border-[#CBD5E1]',
  },
  conocido: {
    label: 'Conocido',
    badgeClass: 'bg-[#F5F4F1] text-[#656C67] border-[#E5E1D8]',
  },
};

export interface FriendshipPerson {
  id: string;
  name: string;
  circle: FriendshipCircle;
  important: boolean;
  contact: string;
  pendingMessage: string;
  reminderDate: string;
  reminderNote: string;
  notes: string;
  lastContactDate: string;
  updatedAtISO: string;
}

export interface FriendshipsState {
  people: FriendshipPerson[];
}

export type FriendshipFilter = 'all' | 'important' | 'pending' | 'reminders';

export interface FriendshipStats {
  total: number;
  importantCount: number;
  pendingMessagesCount: number;
  dueRemindersCount: number;
  totalRemindersCount: number;
}

const MAX_PEOPLE = 400;
const DATE_KEY_RE = /^\d{4}-\d{2}-\d{2}$/;

export function sanitizeFriendshipCircle(raw: unknown): FriendshipCircle {
  if (
    raw === 'cercano' ||
    raw === 'amigo' ||
    raw === 'familia' ||
    raw === 'trabajo' ||
    raw === 'conocido'
  ) {
    return raw;
  }
  return 'amigo';
}

export function createDefaultFriendshipsState(): FriendshipsState {
  return { people: [] };
}

export function addFriendshipPerson(
  state: FriendshipsState,
  input: {
    name: string;
    circle?: FriendshipCircle;
    important?: boolean;
    contact?: string;
    pendingMessage?: string;
    reminderDate?: string;
    reminderNote?: string;
    notes?: string;
    lastContactDate?: string;
    nowMs?: number;
  }
): FriendshipsState {
  const name = input.name.trim().slice(0, 120);
  if (!name) return state;
  const nowMs = input.nowMs ?? Date.now();
  const person: FriendshipPerson = {
    id: `fr-${nowMs}-${Math.random().toString(36).slice(2, 6)}`,
    name,
    circle: sanitizeFriendshipCircle(input.circle),
    important: Boolean(input.important),
    contact: (input.contact ?? '').trim().slice(0, 120),
    pendingMessage: (input.pendingMessage ?? '').trim().slice(0, 500),
    reminderDate: DATE_KEY_RE.test(input.reminderDate ?? '')
      ? (input.reminderDate as string)
      : '',
    reminderNote: (input.reminderNote ?? '').trim().slice(0, 220),
    notes: (input.notes ?? '').trim().slice(0, 1000),
    lastContactDate: DATE_KEY_RE.test(input.lastContactDate ?? '')
      ? (input.lastContactDate as string)
      : '',
    updatedAtISO: new Date(nowMs).toISOString(),
  };
  return {
    people: [person, ...state.people].slice(0, MAX_PEOPLE),
  };
}

/** Preserves spaces naturally while typing; trimming occurs on finalize/save. */
export function updateFriendshipPerson(
  state: FriendshipsState,
  id: string,
  patch: Partial<Omit<FriendshipPerson, 'id'>>,
  nowMs: number = Date.now()
): FriendshipsState {
  return {
    people: state.people.map((person) => {
      if (person.id !== id) return person;
      return {
        ...person,
        name:
          typeof patch.name === 'string'
            ? patch.name.slice(0, 120)
            : person.name,
        circle:
          patch.circle !== undefined
            ? sanitizeFriendshipCircle(patch.circle)
            : person.circle,
        important:
          typeof patch.important === 'boolean'
            ? patch.important
            : person.important,
        contact:
          typeof patch.contact === 'string'
            ? patch.contact.slice(0, 120)
            : person.contact,
        pendingMessage:
          typeof patch.pendingMessage === 'string'
            ? patch.pendingMessage.slice(0, 500)
            : person.pendingMessage,
        reminderDate:
          typeof patch.reminderDate === 'string'
            ? DATE_KEY_RE.test(patch.reminderDate)
              ? patch.reminderDate
              : ''
            : person.reminderDate,
        reminderNote:
          typeof patch.reminderNote === 'string'
            ? patch.reminderNote.slice(0, 220)
            : person.reminderNote,
        notes:
          typeof patch.notes === 'string'
            ? patch.notes.slice(0, 1000)
            : person.notes,
        lastContactDate:
          typeof patch.lastContactDate === 'string'
            ? DATE_KEY_RE.test(patch.lastContactDate)
              ? patch.lastContactDate
              : ''
            : person.lastContactDate,
        updatedAtISO: new Date(nowMs).toISOString(),
      };
    }),
  };
}

export function toggleFriendshipImportant(
  state: FriendshipsState,
  id: string,
  nowMs: number = Date.now()
): FriendshipsState {
  return {
    people: state.people.map((person) =>
      person.id === id
        ? {
            ...person,
            important: !person.important,
            updatedAtISO: new Date(nowMs).toISOString(),
          }
        : person
    ),
  };
}

export function markFriendshipContactedToday(
  state: FriendshipsState,
  id: string,
  todayKey: string,
  nowMs: number = Date.now()
): FriendshipsState {
  const validToday = DATE_KEY_RE.test(todayKey) ? todayKey : '';
  return {
    people: state.people.map((person) =>
      person.id === id
        ? {
            ...person,
            lastContactDate: validToday,
            updatedAtISO: new Date(nowMs).toISOString(),
          }
        : person
    ),
  };
}

export function clearFriendshipPendingMessage(
  state: FriendshipsState,
  id: string,
  todayKey?: string,
  nowMs: number = Date.now()
): FriendshipsState {
  const validToday = todayKey && DATE_KEY_RE.test(todayKey) ? todayKey : '';
  return {
    people: state.people.map((person) =>
      person.id === id
        ? {
            ...person,
            pendingMessage: '',
            lastContactDate: validToday || person.lastContactDate,
            updatedAtISO: new Date(nowMs).toISOString(),
          }
        : person
    ),
  };
}

export function removeFriendshipPerson(
  state: FriendshipsState,
  id: string
): FriendshipsState {
  return {
    people: state.people.filter((person) => person.id !== id),
  };
}

export function sanitizeFriendshipsState(raw: unknown): FriendshipsState {
  if (!raw || typeof raw !== 'object') {
    return createDefaultFriendshipsState();
  }
  const obj = raw as { people?: unknown };
  if (!Array.isArray(obj.people)) {
    return createDefaultFriendshipsState();
  }
  const people: FriendshipPerson[] = [];
  const seen = new Set<string>();
  for (let i = 0; i < obj.people.length && people.length < MAX_PEOPLE; i += 1) {
    const entry = obj.people[i];
    if (!entry || typeof entry !== 'object') continue;
    const p = entry as Partial<FriendshipPerson>;
    const name = typeof p.name === 'string' ? p.name.trim().slice(0, 120) : '';
    if (!name) continue;
    let id =
      typeof p.id === 'string' && p.id.trim()
        ? p.id.trim()
        : `fr-${people.length + 1}`;
    if (seen.has(id)) id = `${id}-${i + 1}`;
    seen.add(id);
    people.push({
      id,
      name,
      circle: sanitizeFriendshipCircle(p.circle),
      important: Boolean(p.important),
      contact: typeof p.contact === 'string' ? p.contact.trim().slice(0, 120) : '',
      pendingMessage:
        typeof p.pendingMessage === 'string'
          ? p.pendingMessage.trim().slice(0, 500)
          : '',
      reminderDate:
        typeof p.reminderDate === 'string' && DATE_KEY_RE.test(p.reminderDate)
          ? p.reminderDate
          : '',
      reminderNote:
        typeof p.reminderNote === 'string'
          ? p.reminderNote.trim().slice(0, 220)
          : '',
      notes: typeof p.notes === 'string' ? p.notes.trim().slice(0, 1000) : '',
      lastContactDate:
        typeof p.lastContactDate === 'string' &&
        DATE_KEY_RE.test(p.lastContactDate)
          ? p.lastContactDate
          : '',
      updatedAtISO:
        typeof p.updatedAtISO === 'string' &&
        Number.isFinite(Date.parse(p.updatedAtISO))
          ? p.updatedAtISO
          : new Date().toISOString(),
    });
  }
  return { people };
}

export function finalizeFriendshipsState(
  state: FriendshipsState
): FriendshipsState {
  return sanitizeFriendshipsState(state);
}

export function computeFriendshipStats(
  state: FriendshipsState,
  todayKey: string
): FriendshipStats {
  let importantCount = 0;
  let pendingMessagesCount = 0;
  let dueRemindersCount = 0;
  let totalRemindersCount = 0;

  for (const person of state.people) {
    if (person.important) importantCount += 1;
    if (person.pendingMessage.trim().length > 0) pendingMessagesCount += 1;
    const hasReminder =
      person.reminderDate.length > 0 || person.reminderNote.trim().length > 0;
    if (hasReminder) {
      totalRemindersCount += 1;
      if (person.reminderDate && person.reminderDate <= todayKey) {
        dueRemindersCount += 1;
      }
    }
  }

  return {
    total: state.people.length,
    importantCount,
    pendingMessagesCount,
    dueRemindersCount,
    totalRemindersCount,
  };
}

export function filterAndSortFriendships(
  people: ReadonlyArray<FriendshipPerson>,
  filter: FriendshipFilter,
  query: string,
  todayKey: string
): FriendshipPerson[] {
  const q = query.trim().toLowerCase();
  const filtered = people.filter((person) => {
    if (filter === 'important' && !person.important) return false;
    if (filter === 'pending' && !person.pendingMessage.trim()) return false;
    if (
      filter === 'reminders' &&
      !person.reminderDate &&
      !person.reminderNote.trim()
    ) {
      return false;
    }
    if (!q) return true;
    const haystack = [
      person.name,
      person.contact,
      person.pendingMessage,
      person.reminderNote,
      person.notes,
      FRIENDSHIP_CIRCLE_META[person.circle].label,
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(q);
  });

  return [...filtered].sort((a, b) => {
    // Due reminders first
    const aDue = Boolean(a.reminderDate && a.reminderDate <= todayKey);
    const bDue = Boolean(b.reminderDate && b.reminderDate <= todayKey);
    if (aDue !== bDue) return aDue ? -1 : 1;

    // Pending messages next
    const aPending = a.pendingMessage.trim().length > 0;
    const bPending = b.pendingMessage.trim().length > 0;
    if (aPending !== bPending) return aPending ? -1 : 1;

    // Important people next
    if (a.important !== b.important) return a.important ? -1 : 1;

    // Upcoming reminder date ascending
    if (a.reminderDate && b.reminderDate && a.reminderDate !== b.reminderDate) {
      return a.reminderDate.localeCompare(b.reminderDate);
    }

    return a.name.localeCompare(b.name, 'es');
  });
}
