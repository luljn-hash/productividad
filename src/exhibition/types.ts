export type ProjectTrack =
  | 'Producción artística'
  | 'Programa educativo'
  | 'Curaduría y espacio'
  | 'Investigación'
  | 'Difusión y catálogo';

export type TaskLevel = 'exposicion' | 'fase' | 'objetivo' | 'tarea';

export type TaskStatus = 'pendiente' | 'en_curso' | 'bloqueada' | 'completada';

export type SimplicityLevel = 1 | 2 | 3; // 1 = sencilla y rápida, 2 = media, 3 = compleja

export type ZoomLevel = 'year' | 'quarter' | 'month' | 'week';

export type ActiveView = 'timeline' | 'nodes' | 'list' | 'action' | 'practice' | 'sheets';

export interface TaskItem {
  id: string;
  title: string;
  description: string;
  track: ProjectTrack;
  level: TaskLevel;
  parentId: string | null;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  effortHours: number;
  simplicity: SimplicityLevel;
  status: TaskStatus;
  dependsOn: string[];
  educationalLink: string;
  locationOrVenue: string;
  notes: string;
  updatedAt: string; // ISO string
}

export type HabitArea = 'Estudio' | 'Investigación' | 'Pedagogía' | 'Documentación' | 'Bienestar';
export type HabitFrequency = 'diario' | '3x semana' | 'semanal';

export interface HabitItem {
  id: string;
  title: string;
  area: HabitArea;
  frequency: HabitFrequency;
  targetPerWeek: number;
  completedDates: string[]; // YYYY-MM-DD[]
  notes: string;
  updatedAt: string;
}

export type ReadingStatus = 'por_leer' | 'leyendo' | 'leida';
export type ReadingCategory =
  | 'Teoría del arte'
  | 'Pedagogía'
  | 'Referencia técnica'
  | 'Catálogo'
  | 'Ensayo';

export interface ReadingItem {
  id: string;
  title: string;
  author: string;
  category: ReadingCategory;
  status: ReadingStatus;
  pagesTotal: number;
  pagesRead: number;
  linkedTaskId: string | null;
  keyQuote: string;
  quickNote: string;
  url: string;
  updatedAt: string;
}

export interface ProgramMeta {
  title: string;
  subtitle: string;
  educationalInstitution: string;
  curatorOrTutor: string;
  academicCycleStart: string; // YYYY-MM-DD
  academicCycleEnd: string; // YYYY-MM-DD
  exhibitionDate: string; // YYYY-MM-DD
  studentSyndromeActive: boolean;
  studentSyndromeFactor: number; // e.g., 0.5 = half time, 0.65, 0.75
  studentSyndromeAnchorDate: string; // YYYY-MM-DD
}

export interface ProjectData {
  meta: ProgramMeta;
  tasks: TaskItem[];
  habits: HabitItem[];
  readings: ReadingItem[];
}

export interface EffectiveTaskDates {
  originalStart: string;
  originalEnd: string;
  effectiveStart: string;
  effectiveEnd: string;
  originalDays: number;
  effectiveDays: number;
  bufferDays: number;
  isCompressed: boolean;
  isOverdue: boolean;
  hasDependencyConflict: boolean;
}

export interface SheetConnection {
  spreadsheetId: string;
  spreadsheetTitle: string;
  spreadsheetUrl: string;
  lastSyncedAt: string | null;
  lastSyncDirection: 'push' | 'pull' | 'create' | null;
  tabNames: string[];
}

export interface SheetDiffSummary {
  tasksAdded: number;
  tasksUpdated: number;
  tasksRemoved: number;
  habitsChanged: number;
  readingsChanged: number;
  metaChanged: boolean;
  details: string[];
}
