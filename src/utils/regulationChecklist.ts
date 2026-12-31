export interface RegulationChecklistItem {
  id: string;
  text: string;
  checked: boolean;
}

export interface RegulationChecklistState {
  items: RegulationChecklistItem[];
}

export const REGULATION_STORAGE_KEY = 'ancla_regulation_checklist_v1';

export const DEFAULT_REGULATION_TEXTS: ReadonlyArray<string> = [
  'Suelta el celular y siéntate con los pies firmes en el piso',
  'Respira 3 veces lento (inhala 4 · sostén 4 · exhala 6)',
  'Toma un vaso de agua fría o lávate la cara',
  'Baja los hombros y destensa la mandíbula',
  'Nombra 3 cosas que ves y 2 sonidos que escuchas',
  'Silencio de estímulos por 5 minutos (sin noticias ni pendientes)',
  'Elige solo UN micro-paso pequeño o date permiso de parar',
];

export function createDefaultRegulationItems(): RegulationChecklistItem[] {
  return DEFAULT_REGULATION_TEXTS.map((text, idx) => ({
    id: `reg-${idx + 1}`,
    text,
    checked: false,
  }));
}

export function createDefaultRegulationState(): RegulationChecklistState {
  return {
    items: createDefaultRegulationItems(),
  };
}

export function sanitizeRegulationState(raw: unknown): RegulationChecklistState {
  if (!raw || typeof raw !== 'object') {
    return createDefaultRegulationState();
  }
  const obj = raw as { items?: unknown };
  if (!Array.isArray(obj.items)) {
    return createDefaultRegulationState();
  }
  const seen = new Set<string>();
  const cleaned: RegulationChecklistItem[] = [];
  for (let i = 0; i < obj.items.length; i += 1) {
    const entry = obj.items[i];
    if (!entry || typeof entry !== 'object') continue;
    const item = entry as { id?: unknown; text?: unknown; checked?: unknown };
    const text = typeof item.text === 'string' ? item.text.trim() : '';
    if (!text) continue;
    const rawId = typeof item.id === 'string' ? item.id.trim() : '';
    const id = rawId && !seen.has(rawId) ? rawId : `reg-item-${cleaned.length + 1}`;
    seen.add(id);
    cleaned.push({
      id,
      text: text.slice(0, 180),
      checked: Boolean(item.checked),
    });
  }
  return cleaned.length > 0 ? { items: cleaned } : createDefaultRegulationState();
}

export function toggleRegulationItem(
  state: RegulationChecklistState,
  id: string
): RegulationChecklistState {
  return {
    items: state.items.map((item) =>
      item.id === id ? { ...item, checked: !item.checked } : item
    ),
  };
}

export function addRegulationItem(
  state: RegulationChecklistState,
  text: string,
  newId?: string
): RegulationChecklistState {
  const trimmed = text.trim();
  if (!trimmed) return state;
  const fallbackId = `reg-${Date.now()}-${state.items.length + 1}`;
  const id = newId?.trim() || fallbackId;
  return {
    items: [
      ...state.items,
      {
        id,
        text: trimmed.slice(0, 180),
        checked: false,
      },
    ],
  };
}

export function updateRegulationItem(
  state: RegulationChecklistState,
  id: string,
  text: string
): RegulationChecklistState {
  // Preserve leading/trailing spaces while the user is typing so the spacebar works normally.
  return {
    items: state.items.map((item) =>
      item.id === id ? { ...item, text: text.slice(0, 180) } : item
    ),
  };
}

export function finalizeRegulationState(
  state: RegulationChecklistState
): RegulationChecklistState {
  return sanitizeRegulationState(state);
}

export function removeRegulationItem(
  state: RegulationChecklistState,
  id: string
): RegulationChecklistState {
  return {
    items: state.items.filter((item) => item.id !== id),
  };
}

export function resetRegulationChecks(
  state: RegulationChecklistState
): RegulationChecklistState {
  return {
    items: state.items.map((item) => ({ ...item, checked: false })),
  };
}

export function restoreDefaultRegulationItems(): RegulationChecklistState {
  return createDefaultRegulationState();
}

export interface BreathingPhaseInfo {
  label: 'Inhala' | 'Sostén' | 'Exhala';
  secondsRemaining: number;
  durationSeconds: number;
  scaleClass: string;
}

const BREATH_CYCLE_TOTAL = 14; // 4 inhale + 4 hold + 6 exhale

export function getBreathingPhase(elapsedSeconds: number): BreathingPhaseInfo {
  const safe = Math.max(0, Math.floor(elapsedSeconds));
  const pos = safe % BREATH_CYCLE_TOTAL;
  if (pos < 4) {
    return {
      label: 'Inhala',
      secondsRemaining: 4 - pos,
      durationSeconds: 4,
      scaleClass: 'scale-110',
    };
  }
  if (pos < 8) {
    return {
      label: 'Sostén',
      secondsRemaining: 8 - pos,
      durationSeconds: 4,
      scaleClass: 'scale-110',
    };
  }
  return {
    label: 'Exhala',
    secondsRemaining: 14 - pos,
    durationSeconds: 6,
    scaleClass: 'scale-90',
  };
}
