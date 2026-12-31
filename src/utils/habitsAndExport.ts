import {
  DailyCompass,
  DailyPlan,
  FastingState,
  ThoughtNote,
  formatTime12Hour,
} from './anclaLogic';
import { PlannerEntries, formatPlannerEntriesForExport } from './dayPlanner';

export interface PriorityHabit {
  id: string;
  text: string;
  done: boolean;
}

export interface HourlyHabit {
  id: string;
  timeHHMM: string;
  text: string;
  done: boolean;
}

export interface DailyExportSnapshot {
  dateKey: string;
  compass: DailyCompass;
  plan: DailyPlan;
  fasting: FastingState;
  priorityHabits: PriorityHabit[];
  hourlyHabits: HourlyHabit[];
  notes: ThoughtNote[];
  plannerEntries?: PlannerEntries;
}

export const DEFAULT_PRIORITY_HABITS: PriorityHabit[] = [
  { id: 'ph-f1', text: '🤫 Cambiar un impulso / en desregulación por silencio (1 hora)', done: false },
  { id: 'ph-f2', text: '📝 Hacer arte de hoja de escribir (acabar hoja)', done: false },
  { id: 'ph-f3', text: '🗓️ Misión: preparar mañana (tener todo listo al final)', done: false },
  { id: 'ph-f4', text: '💪 Llegar lo más temprano a gym o biblioteca o afuera (antes de las 10)', done: false },
  { id: 'ph-f5', text: '🧘 Meditar (10 segundos más)', done: false },
  { id: 'ph-f6', text: '🩰😂💀 Ocheando (15 minutos)', done: false },
  { id: 'ph-f7', text: '✏️ Escribir de lo leído o vivido (acabar con un enunciado en hoja)', done: false },
  { id: 'ph-f8', text: '📚 Cargar libro', done: false },
  { id: 'ph-f9', text: '🏃 Mover el cuerpo', done: false },
];

export const DEFAULT_HOURLY_HABITS: HourlyHabit[] = [
  { id: 'hh-t1', timeHHMM: '10:30', text: '🎙️ Ejercicio de voz o mandíbula (5 minutos - progresear naranja)', done: false },
  { id: 'hh-t2', timeHHMM: '13:00', text: '📱 Cambiar insta por 5 minutos de idioma', done: false },
  { id: 'hh-t3', timeHHMM: '16:00', text: '🕺 Paso de baile (5 minutos)', done: false },
  { id: 'hh-t4', timeHHMM: '18:30', text: '🏡 Limpiar o arreglar casita (una hojita rosa)', done: false },
  { id: 'hh-t5', timeHHMM: '20:00', text: '🚿 Pensar en bañarme', done: false },
];

const LEGACY_PRIORITY_SIGNATURES = [
  'ph-1|Hidratarme al despertar (un vaso de agua)',
  'ph-2|Avanzar 1 bloque de enfoque sin distracciones',
  'ph-3|Mover el cuerpo al menos 20 minutos',
  'ph-4|Caminar o respirar sin teléfono',
  'ph-5|Preparar un descanso tranquilo (7–8 h)',
];

const LEGACY_HOURLY_SIGNATURES = [
  'hh-1|08:00|Luz natural y agua fresca',
  'hh-2|11:00|Pausa visual y estirar hombros',
  'hh-3|14:00|Comida con calma, sin pantallas',
  'hh-4|17:00|Cierre ligero y revisar pendientes',
  'hh-5|20:00|Bajar luces y soltar el teléfono',
];

export function isLegacyDefaultPriorityHabits(habits: PriorityHabit[]): boolean {
  if (habits.length !== LEGACY_PRIORITY_SIGNATURES.length) return false;
  return habits.every(
    (h, idx) => `${h.id}|${h.text}` === LEGACY_PRIORITY_SIGNATURES[idx]
  );
}

export function isLegacyDefaultHourlyHabits(habits: HourlyHabit[]): boolean {
  if (habits.length !== LEGACY_HOURLY_SIGNATURES.length) return false;
  return habits.every(
    (h, idx) => `${h.id}|${h.timeHHMM}|${h.text}` === LEGACY_HOURLY_SIGNATURES[idx]
  );
}

export function cloneDefaultPriorityHabits(): PriorityHabit[] {
  return DEFAULT_PRIORITY_HABITS.map((h) => ({ ...h }));
}

export function cloneDefaultHourlyHabits(): HourlyHabit[] {
  return DEFAULT_HOURLY_HABITS.map((h) => ({ ...h }));
}

export function getLocalDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getCurrentMinutesOfDay(date: Date = new Date()): number {
  return date.getHours() * 60 + date.getMinutes();
}

export function parseTimeToMinutes(timeHHMM: string): number {
  const [rawH, rawM] = timeHHMM.split(':').map(Number);
  const hours = Number.isFinite(rawH) ? Math.min(23, Math.max(0, rawH)) : 9;
  const minutes = Number.isFinite(rawM) ? Math.min(59, Math.max(0, rawM)) : 0;
  return hours * 60 + minutes;
}

export function sortHourlyHabits(habits: HourlyHabit[]): HourlyHabit[] {
  return [...habits].sort(
    (a, b) => parseTimeToMinutes(a.timeHHMM) - parseTimeToMinutes(b.timeHHMM)
  );
}

export function getActivePriorityHabit(habits: PriorityHabit[]): {
  habit: PriorityHabit | null;
  doneCount: number;
  totalCount: number;
  allDone: boolean;
} {
  const totalCount = habits.length;
  const doneCount = habits.filter((h) => h.done).length;
  if (totalCount === 0) {
    return { habit: null, doneCount: 0, totalCount: 0, allDone: false };
  }
  const firstPending = habits.find((h) => !h.done) ?? null;
  if (firstPending) {
    return {
      habit: firstPending,
      doneCount,
      totalCount,
      allDone: false,
    };
  }
  return {
    habit: habits[habits.length - 1],
    doneCount,
    totalCount,
    allDone: true,
  };
}

export function getActiveHourlyHabit(
  habits: HourlyHabit[],
  currentMinutes: number = getCurrentMinutesOfDay()
): {
  habit: HourlyHabit | null;
  doneCount: number;
  totalCount: number;
  allDone: boolean;
} {
  const sorted = sortHourlyHabits(habits);
  const totalCount = sorted.length;
  const doneCount = sorted.filter((h) => h.done).length;
  if (totalCount === 0) {
    return { habit: null, doneCount: 0, totalCount: 0, allDone: false };
  }

  const pending = sorted.filter((h) => !h.done);
  if (pending.length === 0) {
    return {
      habit: sorted[sorted.length - 1],
      doneCount,
      totalCount,
      allDone: true,
    };
  }

  // Prefer the latest pending habit whose scheduled time has arrived (or is within 30 min)
  const dueOrPast = pending.filter(
    (h) => parseTimeToMinutes(h.timeHHMM) <= currentMinutes + 30
  );
  if (dueOrPast.length > 0) {
    return {
      habit: dueOrPast[dueOrPast.length - 1],
      doneCount,
      totalCount,
      allDone: false,
    };
  }

  // Otherwise show the next upcoming pending habit
  return {
    habit: pending[0],
    doneCount,
    totalCount,
    allDone: false,
  };
}

export function shouldAutoRolloverDay(
  lastActiveDate: string | null,
  todayKey: string
): boolean {
  if (!lastActiveDate) {
    return false;
  }
  return lastActiveDate !== todayKey;
}

export function hasAnyDayActivity(snapshot: DailyExportSnapshot): boolean {
  const hasObjective = snapshot.compass.objective.trim().length > 0;
  const hasSecondary = snapshot.compass.secondaryGoals.some(
    (g) => g.text.trim().length > 0 || g.done
  );
  const hasPriorityPlan =
    snapshot.plan.priority.trim().length > 0 ||
    snapshot.plan.optional1.trim().length > 0 ||
    snapshot.plan.optional2.trim().length > 0;
  const hasHabitDone =
    snapshot.priorityHabits.some((h) => h.done) ||
    snapshot.hourlyHabits.some((h) => h.done);
  const hasNotes = snapshot.notes.length > 0;
  const hasPlanner = snapshot.plannerEntries
    ? Object.values(snapshot.plannerEntries).some((e) => e && e.text.trim().length > 0)
    : false;
  return (
    hasObjective ||
    hasSecondary ||
    hasPriorityPlan ||
    hasHabitDone ||
    hasNotes ||
    hasPlanner ||
    snapshot.fasting.active
  );
}

export function buildDailySummaryText(snapshot: DailyExportSnapshot): string {
  const lines: string[] = [
    `ANCLA — Resumen del día ${snapshot.dateKey}`,
    '========================================',
    '',
    'OBJETIVO DIARIO',
    `[${snapshot.compass.objectiveDone ? 'x' : ' '}] ${snapshot.compass.objective.trim() || '(Sin definir)'}`,
    '',
    'OBJETIVOS SECUNDARIOS',
  ];

  snapshot.compass.secondaryGoals.forEach((g, idx) => {
    lines.push(
      `[${g.done ? 'x' : ' '}] ${g.text.trim() || `(Secundario ${idx + 1} vacío)`}`
    );
  });

  if (snapshot.plan.priority.trim() || snapshot.plan.optional1.trim() || snapshot.plan.optional2.trim()) {
    lines.push('', 'PLAN DE CLARIDAD');
    if (snapshot.plan.priority.trim()) {
      lines.push(`- Única prioridad: ${snapshot.plan.priority.trim()}`);
    }
    if (snapshot.plan.optional1.trim()) {
      lines.push(`- Opcional 1: ${snapshot.plan.optional1.trim()}`);
    }
    if (snapshot.plan.optional2.trim()) {
      lines.push(`- Opcional 2: ${snapshot.plan.optional2.trim()}`);
    }
  }

  lines.push('', 'AYUNO');
  if (snapshot.fasting.active) {
    lines.push(
      `- Ventana activa hasta las ${formatTime12Hour(snapshot.fasting.targetTimeHHMM)}`
    );
  } else {
    lines.push('- Sin ventana de ayuno registrada hoy');
  }

  lines.push('', 'HÁBITOS PRIORITARIOS');
  if (snapshot.priorityHabits.length === 0) {
    lines.push('(Sin hábitos registrados)');
  } else {
    snapshot.priorityHabits.forEach((h) => {
      lines.push(`[${h.done ? 'x' : ' '}] ${h.text}`);
    });
  }

  lines.push('', 'HÁBITOS POR HORA');
  const sortedHourly = sortHourlyHabits(snapshot.hourlyHabits);
  if (sortedHourly.length === 0) {
    lines.push('(Sin hábitos por hora registrados)');
  } else {
    sortedHourly.forEach((h) => {
      lines.push(`[${h.done ? 'x' : ' '}] ${formatTime12Hour(h.timeHHMM)} · ${h.text}`);
    });
  }

  lines.push('', 'IDEAS Y PENSAMIENTOS');
  if (snapshot.notes.length === 0) {
    lines.push('(Sin notas guardadas hoy)');
  } else {
    snapshot.notes.forEach((n, idx) => {
      lines.push(`${idx + 1}. ${n.text}`);
    });
  }

  const plannerLines = snapshot.plannerEntries
    ? formatPlannerEntriesForExport(snapshot.plannerEntries)
    : [];
  if (plannerLines.length > 0) {
    lines.push('', 'PLANEADOR (MEDIA HORA)');
    lines.push(...plannerLines);
  }

  lines.push('', '— Guardado con calma desde ANCLA.');
  return lines.join('\n');
}

export function triggerTextFileDownload(filename: string, content: string): boolean {
  if (typeof document === 'undefined' || typeof Blob === 'undefined') {
    return false;
  }
  try {
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    return true;
  } catch {
    return false;
  }
}

export function clampPomodoroMinutes(minutes: number): number {
  if (!Number.isFinite(minutes)) {
    return 25;
  }
  return Math.min(120, Math.max(1, Math.round(minutes)));
}

export function reorderPriorityHabits(
  habits: ReadonlyArray<PriorityHabit>,
  draggedId: string,
  targetId: string
): PriorityHabit[] {
  if (!draggedId || !targetId || draggedId === targetId) {
    return [...habits];
  }
  const fromIndex = habits.findIndex((h) => h.id === draggedId);
  const toIndex = habits.findIndex((h) => h.id === targetId);
  if (fromIndex === -1 || toIndex === -1) {
    return [...habits];
  }
  const next = [...habits];
  const [moved] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, moved);
  return next;
}

export function movePriorityHabitByOffset(
  habits: ReadonlyArray<PriorityHabit>,
  id: string,
  delta: -1 | 1
): PriorityHabit[] {
  const fromIndex = habits.findIndex((h) => h.id === id);
  if (fromIndex === -1) return [...habits];
  const toIndex = fromIndex + delta;
  if (toIndex < 0 || toIndex >= habits.length) return [...habits];
  const next = [...habits];
  const [moved] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, moved);
  return next;
}

export function sanitizePriorityHabits(raw: unknown): PriorityHabit[] {
  if (!Array.isArray(raw)) return [];
  const out: PriorityHabit[] = [];
  const seenIds = new Set<string>();
  for (let i = 0; i < raw.length; i++) {
    const entry = raw[i];
    if (!entry || typeof entry !== 'object') continue;
    const obj = entry as { id?: unknown; text?: unknown; done?: unknown };
    const text = typeof obj.text === 'string' ? obj.text.trim() : '';
    if (!text) continue;
    let id =
      typeof obj.id === 'string' && obj.id.trim()
        ? obj.id.trim()
        : `ph-sheet-${i + 1}`;
    if (seenIds.has(id)) {
      id = `${id}-${i + 1}`;
    }
    seenIds.add(id);
    const doneRaw = obj.done;
    const done =
      doneRaw === true ||
      (typeof doneRaw === 'string' &&
        ['sí', 'si', 'true', '1', 'x'].includes(doneRaw.trim().toLowerCase()));
    out.push({ id, text, done });
  }
  return out;
}
