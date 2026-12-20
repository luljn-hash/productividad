export interface SundayChecklistItem {
  id: string;
  text: string;
  done: boolean;
}

export const DEFAULT_SUNDAY_CHECKLIST: SundayChecklistItem[] = [
  {
    id: 'sun-1',
    text: 'Despertar sin prisa y disfrutar algo caliente con calma',
    done: false,
  },
  {
    id: 'sun-2',
    text: 'Salir un rato al aire libre, a caminar o tomar sol',
    done: false,
  },
  {
    id: 'sun-3',
    text: 'Comer algo rico que de verdad se me antoje',
    done: false,
  },
  {
    id: 'sun-4',
    text: 'Tiempo libre sin culpa (leer, música, paseo o siesta)',
    done: false,
  },
  {
    id: 'sun-5',
    text: 'Conectar con alguien que quiero o regalarme silencio bonito',
    done: false,
  },
  {
    id: 'sun-6',
    text: 'Dejar listo lo mínimo para empezar el lunes tranquilo',
    done: false,
  },
];

export function cloneDefaultSundayChecklist(): SundayChecklistItem[] {
  return DEFAULT_SUNDAY_CHECKLIST.map((item) => ({ ...item }));
}

export function isSundayDate(date: Date = new Date()): boolean {
  return date.getDay() === 0;
}

export function shouldAutoOpenSundayTab(
  search: string,
  date: Date = new Date()
): boolean {
  const params = new URLSearchParams(search);
  const mode = params.get('mode');
  const day = params.get('day');
  if (mode === 'sunday' || day === 'sunday') return true;
  if (mode === 'routine' || mode === 'pomodoro' || mode === 'dashboard') {
    return false;
  }
  return isSundayDate(date);
}

export function moveSundayItem(
  items: SundayChecklistItem[],
  id: string,
  direction: 'up' | 'down'
): SundayChecklistItem[] {
  const idx = items.findIndex((item) => item.id === id);
  if (idx === -1) return items;
  const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
  if (targetIdx < 0 || targetIdx >= items.length) return items;
  const next = [...items];
  const [moved] = next.splice(idx, 1);
  next.splice(targetIdx, 0, moved);
  return next;
}

export function countSundayProgress(items: SundayChecklistItem[]): {
  done: number;
  total: number;
  allDone: boolean;
} {
  const total = items.length;
  const done = items.filter((item) => item.done).length;
  return { done, total, allDone: total > 0 && done === total };
}
