import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  FileSpreadsheet,
  Menu,
  Moon,
  Plus,
  Sun,
  Undo2,
  X,
  Zap,
} from 'lucide-react';
import type {
  ActiveView,
  HabitItem,
  ProgramMeta,
  ProjectData,
  ProjectTrack,
  ReadingItem,
  SheetDiffSummary,
  TaskItem,
  TaskStatus,
  ZoomLevel,
} from './types';
import { createCuratorialStarterTemplate } from './template';
import { addDaysISO, diffDaysISO, formatDateShort, todayISO } from './dates';
import {
  computeAllEffectiveDates,
  partitionTasksByReadiness,
  wouldCreateCycle,
} from './schedule';
import { computeProjectDiff } from './sheetsCodec';
import {
  isSheetsSyncConfigured,
  pullExhibitionFromSheets,
  saveExhibitionToSheets,
  type SheetsSyncConfig,
} from '../utils/sheetsSync';
import { GanttView } from './components/GanttView';
import { NodesView } from './components/NodesView';
import { TaskListView } from './components/TaskListView';
import { ActionListsView } from './components/ActionListsView';
import { PracticeView } from './components/PracticeView';
import { SheetsSyncView } from './components/SheetsSyncView';
import { TaskDrawer } from './components/TaskDrawer';
import { ConfirmDialog } from './components/ConfirmDialog';
import { EmptyWorkspaceState } from './components/EmptyWorkspaceState';

const NAV_ITEMS: Array<{ id: ActiveView; label: string }> = [
  { id: 'timeline', label: 'Cronograma' },
  { id: 'nodes', label: 'Nodos' },
  { id: 'list', label: 'Lista' },
  { id: 'action', label: 'Acción' },
  { id: 'practice', label: 'Práctica' },
  { id: 'sheets', label: 'Sheets' },
];

const TRACK_OPTIONS: Array<ProjectTrack | 'all'> = [
  'all',
  'Producción artística',
  'Programa educativo',
  'Curaduría y espacio',
  'Investigación',
  'Difusión y catálogo',
];

interface ConfirmState {
  open: boolean;
  title: string;
  description: string;
  details: string[];
  confirmLabel: string;
  tone: 'primary' | 'danger';
  onConfirm: () => void;
}

interface ExhibitionNotebookAppProps {
  project: ProjectData;
  nodePositions: Record<string, { x: number; y: number }>;
  darkMode: boolean;
  sheetsSyncConfig: SheetsSyncConfig;
  onChangeProject: (next: ProjectData) => void;
  onChangeNodePositions: (next: Record<string, { x: number; y: number }>) => void;
  onToggleDarkMode: () => void;
  onOpenSheetsSettings: () => void;
  onUpdateSheetsUrl: (sheetUrl: string) => void;
  onClose: () => void;
}

export function ExhibitionNotebookApp({
  project,
  nodePositions,
  darkMode,
  sheetsSyncConfig,
  onChangeProject,
  onChangeNodePositions,
  onToggleDarkMode,
  onOpenSheetsSettings,
  onUpdateSheetsUrl,
  onClose,
}: ExhibitionNotebookAppProps) {
  const [activeView, setActiveView] = useState<ActiveView>('timeline');
  const [zoom, setZoom] = useState<ZoomLevel>('year');
  const [quickOnly, setQuickOnly] = useState(false);
  const [trackFilter, setTrackFilter] = useState<ProjectTrack | 'all'>('all');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [history, setHistory] = useState<ProjectData[]>([]);

  const [editingTask, setEditingTask] = useState<TaskItem | null>(null);
  const [isNewTask, setIsNewTask] = useState(false);
  const [confirmState, setConfirmState] = useState<ConfirmState | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const [syncBusy, setSyncBusy] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [lastSyncDirection, setLastSyncDirection] = useState<'pull' | 'push' | null>(null);
  const [pendingDiff, setPendingDiff] = useState<{
    direction: 'pull' | 'push';
    summary: SheetDiffSummary;
  } | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(t);
  }, [toast]);

  const commitProject = useCallback(
    (updater: (prev: ProjectData) => ProjectData, recordUndo = true) => {
      if (recordUndo) {
        setHistory((prev) => [...prev.slice(-19), project]);
      }
      onChangeProject(updater(project));
    },
    [onChangeProject, project]
  );

  const handleUndo = useCallback(() => {
    setHistory((prev) => {
      if (prev.length === 0) return prev;
      const last = prev[prev.length - 1];
      onChangeProject(last);
      showToast('Cambio deshecho.');
      return prev.slice(0, -1);
    });
  }, [onChangeProject, showToast]);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
        if (history.length > 0) {
          e.preventDefault();
          handleUndo();
        }
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [history.length, handleUndo]);

  const effectiveDatesMap = useMemo(
    () => computeAllEffectiveDates(project.tasks, project.meta),
    [project.tasks, project.meta]
  );

  const readiness = useMemo(
    () => partitionTasksByReadiness(project.tasks),
    [project.tasks]
  );

  const today = todayISO();
  const daysUntilExpo = diffDaysISO(today, project.meta.exhibitionDate);
  const isEmptyProject =
    project.tasks.length === 0 && project.habits.length === 0 && project.readings.length === 0;
  const sheetsConfigured = isSheetsSyncConfigured(sheetsSyncConfig);

  function openNewTask() {
    const start = today;
    const end = addDaysISO(start, 14);
    setIsNewTask(true);
    setEditingTask({
      id: `task-${Date.now()}`,
      title: '',
      description: '',
      track: trackFilter === 'all' ? 'Producción artística' : trackFilter,
      level: 'tarea',
      parentId: null,
      startDate: start,
      endDate: end,
      effortHours: 4,
      simplicity: 2,
      status: 'pendiente',
      dependsOn: [],
      educationalLink: '',
      locationOrVenue: '',
      notes: '',
      updatedAt: new Date().toISOString(),
    });
  }

  function handleSaveTask(task: TaskItem) {
    commitProject((prev) => {
      const exists = prev.tasks.some((t) => t.id === task.id);
      const nextTasks = exists
        ? prev.tasks.map((t) => (t.id === task.id ? task : t))
        : [...prev.tasks, task];
      return { ...prev, tasks: nextTasks };
    });
    setEditingTask(null);
    showToast(isNewTask ? 'Tarea añadida.' : 'Cambios guardados.');
  }

  function handleDeleteTask(target: TaskItem) {
    const taskId = target.id;
    setConfirmState({
      open: true,
      title: `Eliminar «${target.title}»`,
      description:
        'Esta acción eliminará la tarea y quitará sus referencias en dependencias de otras tareas. Podrás deshacer con Ctrl+Z.',
      details: [],
      confirmLabel: 'Eliminar tarea',
      tone: 'danger',
      onConfirm: () => {
        commitProject((prev) => ({
          ...prev,
          tasks: prev.tasks
            .filter((t) => t.id !== taskId)
            .map((t) => ({
              ...t,
              parentId: t.parentId === taskId ? null : t.parentId,
              dependsOn: t.dependsOn.filter((dep) => dep !== taskId),
            })),
        }));
        if (editingTask?.id === taskId) setEditingTask(null);
        setConfirmState(null);
        showToast('Tarea eliminada.');
      },
    });
  }

  function handleShiftTaskDates(taskId: string, deltaDays: number) {
    if (!deltaDays) return;
    commitProject((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) =>
        t.id === taskId
          ? {
              ...t,
              startDate: addDaysISO(t.startDate, deltaDays),
              endDate: addDaysISO(t.endDate, deltaDays),
              updatedAt: new Date().toISOString(),
            }
          : t
      ),
    }));
  }

  function handleUpdateStatus(taskId: string, status: TaskStatus) {
    commitProject((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) =>
        t.id === taskId ? { ...t, status, updatedAt: new Date().toISOString() } : t
      ),
    }));
  }

  function handleAddDependency(taskId: string, dependsOnId: string) {
    if (taskId === dependsOnId) return;
    if (wouldCreateCycle(project.tasks, taskId, dependsOnId)) {
      showToast('No se puede conectar: crearía un ciclo de dependencias.');
      return;
    }
    commitProject((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) => {
        if (t.id !== taskId || t.dependsOn.includes(dependsOnId)) return t;
        return {
          ...t,
          dependsOn: [...t.dependsOn, dependsOnId],
          updatedAt: new Date().toISOString(),
        };
      }),
    }));
    showToast('Conexión añadida.');
  }

  function handleRemoveDependency(taskId: string, dependsOnId: string) {
    commitProject((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) =>
        t.id === taskId
          ? {
              ...t,
              dependsOn: t.dependsOn.filter((d) => d !== dependsOnId),
              updatedAt: new Date().toISOString(),
            }
          : t
      ),
    }));
  }

  function handleMoveNode(taskId: string, x: number, y: number) {
    onChangeNodePositions({
      ...nodePositions,
      [taskId]: { x: Math.round(x), y: Math.round(y) },
    });
  }

  function handleResetNodePositions() {
    onChangeNodePositions({});
    showToast('Distribución del mapa restablecida.');
  }

  function toggleStudentSyndrome() {
    commitProject(
      (prev) => ({
        ...prev,
        meta: {
          ...prev.meta,
          studentSyndromeActive: !prev.meta.studentSyndromeActive,
          studentSyndromeAnchorDate: prev.meta.studentSyndromeAnchorDate || todayISO(),
        },
      }),
      false
    );
  }

  function setStudentSyndromeFactor(factor: number) {
    commitProject(
      (prev) => ({
        ...prev,
        meta: { ...prev.meta, studentSyndromeFactor: factor },
      }),
      false
    );
  }

  function handleUpdateMeta(meta: ProgramMeta) {
    commitProject((prev) => ({ ...prev, meta }));
    showToast('Datos del programa guardados.');
  }

  function handleToggleHabitDate(habitId: string, dateISO: string) {
    commitProject((prev) => ({
      ...prev,
      habits: prev.habits.map((h) => {
        if (h.id !== habitId) return h;
        const exists = h.completedDates.includes(dateISO);
        const completedDates = exists
          ? h.completedDates.filter((d) => d !== dateISO)
          : [...h.completedDates, dateISO].sort();
        return { ...h, completedDates, updatedAt: new Date().toISOString() };
      }),
    }));
  }

  function handleAddHabit(habit: HabitItem) {
    commitProject((prev) => ({ ...prev, habits: [...prev.habits, habit] }));
    showToast('Hábito añadido.');
  }

  function handleDeleteHabit(habit: HabitItem) {
    commitProject((prev) => ({
      ...prev,
      habits: prev.habits.filter((h) => h.id !== habit.id),
    }));
    showToast('Hábito eliminado.');
  }

  function handleAddReading(reading: ReadingItem) {
    commitProject((prev) => ({ ...prev, readings: [...prev.readings, reading] }));
    showToast('Lectura añadida.');
  }

  function handleUpdateReading(reading: ReadingItem) {
    commitProject((prev) => ({
      ...prev,
      readings: prev.readings.map((r) => (r.id === reading.id ? reading : r)),
    }));
  }

  function handleDeleteReading(reading: ReadingItem) {
    commitProject((prev) => ({
      ...prev,
      readings: prev.readings.filter((r) => r.id !== reading.id),
    }));
    showToast('Lectura eliminada.');
  }

  function handleLoadStarterTemplate() {
    const apply = () => {
      const sample = createCuratorialStarterTemplate();
      commitProject(() => sample);
      onChangeNodePositions({});
      setConfirmState(null);
      setActiveView('timeline');
      showToast('Plantilla curatorial de ejemplo cargada.');
    };

    if (isEmptyProject) {
      apply();
      return;
    }

    setConfirmState({
      open: true,
      title: '¿Cargar plantilla curatorial de ejemplo?',
      description:
        'Esto reemplazará las tareas, hábitos y lecturas actuales por la estructura de ejemplo. Podrás deshacerlo con Ctrl+Z.',
      details: [],
      confirmLabel: 'Cargar plantilla',
      tone: 'primary',
      onConfirm: apply,
    });
  }

  async function handlePreviewPull() {
    setSyncBusy(true);
    setSyncError(null);
    setSyncNotice(null);
    try {
      const res = await pullExhibitionFromSheets(sheetsSyncConfig, project.meta);
      if (res.spreadsheetUrl) onUpdateSheetsUrl(res.spreadsheetUrl);
      if (!res.ok || !res.project) {
        setSyncError(res.message);
        return;
      }
      if (!res.hasAnyRows) {
        setSyncNotice(res.message);
        return;
      }
      const remote = res.project;
      const diff = computeProjectDiff(project, remote);
      setPendingDiff({ direction: 'pull', summary: diff });
      setConfirmState({
        open: true,
        title: '¿Aplicar cambios desde Google Sheets?',
        description: `Se actualizará tu cuaderno local con los datos de Expo_Tareas, Expo_Habitos, Expo_Lecturas y Expo_Programa (${diff.tasksAdded} nuevas, ${diff.tasksUpdated} modificadas, ${diff.tasksRemoved} quitadas).`,
        details: diff.details,
        confirmLabel: 'Traer cambios',
        tone: diff.tasksRemoved > 0 ? 'danger' : 'primary',
        onConfirm: () => {
          commitProject(() => remote);
          setLastSyncedAt(new Date().toISOString());
          setLastSyncDirection('pull');
          setPendingDiff(null);
          setSyncNotice('Cambios descargados de tu Google Sheet de ANCLA.');
          setConfirmState(null);
          showToast('Cuaderno actualizado desde Sheets.');
        },
      });
    } finally {
      setSyncBusy(false);
    }
  }

  async function handlePreviewPush() {
    setSyncBusy(true);
    setSyncError(null);
    setSyncNotice(null);
    try {
      const pullRes = await pullExhibitionFromSheets(sheetsSyncConfig, project.meta);
      if (pullRes.spreadsheetUrl) onUpdateSheetsUrl(pullRes.spreadsheetUrl);
      if (!pullRes.ok) {
        setSyncError(pullRes.message);
        return;
      }
      const remote = pullRes.project;
      const diff = remote
        ? computeProjectDiff(remote, project)
        : {
            tasksAdded: project.tasks.length,
            tasksUpdated: 0,
            tasksRemoved: 0,
            habitsChanged: project.habits.length,
            readingsChanged: project.readings.length,
            metaChanged: true,
            details: [],
          };
      setPendingDiff({ direction: 'push', summary: diff });
      setConfirmState({
        open: true,
        title: '¿Enviar cambios a tu Google Sheet de ANCLA?',
        description: `Se actualizarán las pestañas Expo_Tareas, Expo_Habitos, Expo_Lecturas y Expo_Programa en tu hoja conectada (${diff.tasksAdded} nuevas, ${diff.tasksUpdated} editadas, ${diff.tasksRemoved} quitadas).`,
        details: diff.details,
        confirmLabel: 'Enviar a Sheets',
        tone: diff.tasksRemoved > 0 ? 'danger' : 'primary',
        onConfirm: () => {
          setConfirmState(null);
          void (async () => {
            setSyncBusy(true);
            setSyncError(null);
            try {
              const saveRes = await saveExhibitionToSheets(sheetsSyncConfig, project);
              if (saveRes.spreadsheetUrl) onUpdateSheetsUrl(saveRes.spreadsheetUrl);
              if (!saveRes.ok) {
                setSyncError(saveRes.message);
                return;
              }
              setLastSyncedAt(new Date().toISOString());
              setLastSyncDirection('push');
              setPendingDiff(null);
              setSyncNotice(saveRes.message);
              showToast('Cuaderno guardado en Google Sheets.');
            } finally {
              setSyncBusy(false);
            }
          })();
        },
      });
    } finally {
      setSyncBusy(false);
    }
  }

  return (
    <div
      data-testid="exhibition-notebook-app"
      className="flex min-h-screen flex-col bg-[#F5F5F3] text-[#141413] dark:bg-[#0F1114] dark:text-[#F0F0EC]"
    >
      {/* Top Header */}
      <header className="sticky top-0 z-30 border-b border-[#E4E4E0] bg-white/95 backdrop-blur-xs dark:border-[#2A2F36] dark:bg-[#171A1F]/95">
        <div className="mx-auto flex h-14 max-w-[1380px] items-center justify-between gap-3 px-4 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              data-testid="exhibition-back-to-ancla"
              aria-label="Volver a ANCLA"
              className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#E4E4E0] bg-[#FAF9F7] px-2.5 py-1 text-xs font-medium text-[#464642] transition-colors hover:bg-[#EFECE4] hover:text-[#141413] dark:border-[#2A2F36] dark:bg-[#1C2026] dark:text-[#C8C8C0] dark:hover:bg-[#262B33] dark:hover:text-[#F0F0EC]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">ANCLA</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveView('timeline')}
              className="truncate whitespace-nowrap font-serif text-base font-semibold tracking-tight text-[#141413] focus-visible:outline-2 focus-visible:outline-[#1D3E78] dark:text-[#F0F0EC] sm:text-lg"
            >
              Cuaderno de Exposición
            </button>
          </div>

          <nav className="hidden items-center gap-5 md:flex" aria-label="Vistas principales">
            {NAV_ITEMS.map((item) => {
              const active = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveView(item.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`shrink-0 whitespace-nowrap border-b-2 py-1 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-[#1D3E78] ${
                    active
                      ? 'border-[#1D3E78] text-[#141413] dark:border-[#5E93F0] dark:text-[#F0F0EC]'
                      : 'border-transparent text-[#62625C] hover:text-[#141413] dark:text-[#9B9E96] dark:hover:text-[#F0F0EC]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={openNewTask}
              className="hidden shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md bg-[#1D3E78] px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-[#16305E] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D3E78] sm:inline-flex"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Nueva tarea</span>
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label={mobileMenuOpen ? 'Cerrar menú' : 'Abrir menú'}
              aria-expanded={mobileMenuOpen}
              className="rounded-md p-2 text-[#141413] hover:bg-[#F5F5F3] dark:text-[#F0F0EC] dark:hover:bg-[#1E232B] md:hidden"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Mobile navigation drawer */}
        {mobileMenuOpen && (
          <nav
            className="border-t border-[#E4E4E0] bg-white px-5 py-3 dark:border-[#2A2F36] dark:bg-[#171A1F] md:hidden"
            aria-label="Navegación móvil"
          >
            <div className="flex flex-col gap-1">
              {NAV_ITEMS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveView(item.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`rounded-md px-3 py-2 text-left text-sm font-medium ${
                    activeView === item.id
                      ? 'bg-[#EEF2F8] text-[#1D3E78] dark:bg-[#1E2A3D] dark:text-[#8AB4F8]'
                      : 'text-[#464642] hover:bg-[#F5F5F3] dark:text-[#C8C8C0] dark:hover:bg-[#1E232B]'
                  }`}
                >
                  {item.label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  openNewTask();
                }}
                className="mt-2 inline-flex items-center justify-center gap-1.5 rounded-md bg-[#1D3E78] px-4 py-2 text-sm font-medium text-white"
              >
                <Plus className="h-4 w-4" />
                <span>Nueva tarea</span>
              </button>
            </div>
          </nav>
        )}
      </header>

      <main className="mx-auto flex w-full max-w-[1380px] flex-1 flex-col gap-6 px-4 py-6 lg:px-8">
        {/* Project Header & Curatorial Metrics */}
        <section className="flex flex-col justify-between gap-4 border-b border-[#E4E4E0] pb-5 dark:border-[#2A2F36] lg:flex-row lg:items-end">
          <div>
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#62625C] dark:text-[#9B9E96]">
              <span>
                {project.meta.educationalInstitution || 'Programa educativo sin especificar'}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                Inauguración {formatDateShort(project.meta.exhibitionDate)} (
                {daysUntilExpo >= 0
                  ? `en ${daysUntilExpo} días`
                  : `hace ${Math.abs(daysUntilExpo)} días`}
                )
              </span>
            </div>
            <h1 className="mt-1 font-serif text-2xl font-semibold tracking-tight text-[#141413] dark:text-[#F0F0EC] sm:text-3xl">
              {project.meta.title}
            </h1>
            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#464642] tabular-nums dark:text-[#C8C8C0]">
              <span>
                <strong className="font-semibold text-[#165B3F] dark:text-[#68C296]">
                  {readiness.ready.length}
                </strong>{' '}
                listas hoy
              </span>
              <span aria-hidden="true" className="text-[#CFCFC8] dark:text-[#3A414A]">
                ·
              </span>
              <span>
                <strong className="font-semibold text-[#141413] dark:text-[#F0F0EC]">
                  {readiness.inProgress.length}
                </strong>{' '}
                en curso
              </span>
              <span aria-hidden="true" className="text-[#CFCFC8] dark:text-[#3A414A]">
                ·
              </span>
              <span>
                <strong className="font-semibold text-[#62625C] dark:text-[#9B9E96]">
                  {readiness.waiting.length}
                </strong>{' '}
                en espera
              </span>
              <span aria-hidden="true" className="text-[#CFCFC8] dark:text-[#3A414A]">
                ·
              </span>
              <span>
                <strong className="font-semibold text-[#141413] dark:text-[#F0F0EC]">
                  {readiness.completed.length}
                </strong>
                /{project.tasks.length} completadas
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs">
            <button
              type="button"
              onClick={onToggleDarkMode}
              aria-label={darkMode ? 'Activar modo claro' : 'Activar modo oscuro'}
              aria-pressed={darkMode}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border border-[#E4E4E0] bg-white px-2.5 py-1.5 text-[#464642] transition-colors hover:bg-[#F5F5F3] hover:text-[#141413] dark:border-[#2A2F36] dark:bg-[#171A1F] dark:text-[#C8C8C0] dark:hover:bg-[#1E232B] dark:hover:text-[#F0F0EC]"
            >
              {darkMode ? (
                <Sun className="h-3.5 w-3.5 text-[#E6A94F]" />
              ) : (
                <Moon className="h-3.5 w-3.5" />
              )}
              <span>{darkMode ? 'Modo claro' : 'Modo oscuro'}</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveView('sheets')}
              className="inline-flex items-center gap-1.5 whitespace-nowrap text-[#464642] transition-colors hover:text-[#1D3E78] dark:text-[#C8C8C0] dark:hover:text-[#8AB4F8]"
            >
              <FileSpreadsheet className="h-3.5 w-3.5 text-[#165B3F] dark:text-[#68C296]" />
              <span>
                {sheetsConfigured ? 'Sheets: Hoja de ANCLA' : 'Modo local (configurar Sheets)'}
              </span>
            </button>
          </div>
        </section>

        {/* Workspace Controls Toolbar */}
        {(activeView === 'timeline' ||
          activeView === 'nodes' ||
          activeView === 'list' ||
          activeView === 'action') && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#E4E4E0] bg-white px-4 py-3 dark:border-[#2A2F36] dark:bg-[#171A1F]">
            <div className="flex flex-wrap items-center gap-3">
              {/* Student Syndrome Switch */}
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  role="switch"
                  aria-checked={project.meta.studentSyndromeActive}
                  onClick={toggleStudentSyndrome}
                  className={`inline-flex items-center gap-2 whitespace-nowrap rounded-md border px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-[#1D3E78] ${
                    project.meta.studentSyndromeActive
                      ? 'border-[#9C5B08] bg-[#FBF4E8] text-[#9C5B08] dark:border-[#E6A94F]/70 dark:bg-[#332714] dark:text-[#F0C173]'
                      : 'border-[#E4E4E0] bg-white text-[#141413] hover:bg-[#F5F5F3] dark:border-[#2A2F36] dark:bg-[#1C2026] dark:text-[#F0F0EC] dark:hover:bg-[#262B33]'
                  }`}
                >
                  <span
                    className={`relative inline-flex h-4 w-7 items-center rounded-full transition-colors ${
                      project.meta.studentSyndromeActive
                        ? 'bg-[#9C5B08] dark:bg-[#D18E2F]'
                        : 'bg-[#CFCFC8] dark:bg-[#3A414A]'
                    }`}
                    aria-hidden="true"
                  >
                    <span
                      className={`inline-block h-3 w-3 transform rounded-full bg-white transition-transform ${
                        project.meta.studentSyndromeActive ? 'translate-x-3.5' : 'translate-x-0.5'
                      }`}
                    />
                  </span>
                  <span>Síndrome del estudiante</span>
                </button>

                {project.meta.studentSyndromeActive && (
                  <select
                    aria-label="Factor de compresión de fechas"
                    value={project.meta.studentSyndromeFactor}
                    onChange={(e) => setStudentSyndromeFactor(Number(e.target.value))}
                    className="rounded-md border border-[#9C5B08]/40 bg-[#FBF4E8] px-2.5 py-1.5 font-mono text-[11px] text-[#9C5B08] focus:outline-none dark:border-[#E6A94F]/50 dark:bg-[#332714] dark:text-[#F0C173]"
                  >
                    <option value={0.5}>50% (a la mitad)</option>
                    <option value={0.65}>65% (margen medio)</option>
                    <option value={0.75}>75% (margen leve)</option>
                  </select>
                )}
              </div>

              {/* Quick Resolution Filter */}
              <button
                type="button"
                aria-pressed={quickOnly}
                onClick={() => setQuickOnly((v) => !v)}
                className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-[#165B3F] ${
                  quickOnly
                    ? 'border-[#165B3F] bg-[#EDF4F0] text-[#165B3F] dark:border-[#68C296]/70 dark:bg-[#152B22] dark:text-[#86D7AE]'
                    : 'border-[#E4E4E0] bg-white text-[#464642] hover:bg-[#F5F5F3] dark:border-[#2A2F36] dark:bg-[#1C2026] dark:text-[#C8C8C0] dark:hover:bg-[#262B33]'
                }`}
              >
                <Zap className="h-3.5 w-3.5" />
                <span>Resolución más rápida</span>
              </button>

              {/* Track Filter */}
              <select
                aria-label="Filtrar por eje del proyecto"
                value={trackFilter}
                onChange={(e) => setTrackFilter(e.target.value as ProjectTrack | 'all')}
                className="rounded-md border border-[#E4E4E0] bg-white px-2.5 py-1.5 text-xs text-[#141413] focus:border-[#1D3E78] focus:outline-none dark:border-[#2A2F36] dark:bg-[#0F1114] dark:text-[#F0F0EC] dark:focus:border-[#5E93F0]"
              >
                {TRACK_OPTIONS.map((tr) => (
                  <option key={tr} value={tr}>
                    {tr === 'all' ? 'Todos los ejes' : tr}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {activeView === 'timeline' && (
                <div
                  className="inline-flex rounded-md border border-[#E4E4E0] bg-[#F5F5F3] p-0.5 dark:border-[#2A2F36] dark:bg-[#0F1114]"
                  role="group"
                  aria-label="Nivel de zoom del cronograma"
                >
                  {(
                    [
                      ['year', 'Año'],
                      ['quarter', 'Trimestre'],
                      ['month', 'Mes'],
                      ['week', 'Semana'],
                    ] as const
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setZoom(id)}
                      aria-pressed={zoom === id}
                      className={`whitespace-nowrap rounded px-2.5 py-1 text-xs font-medium transition-colors ${
                        zoom === id
                          ? 'bg-white text-[#141413] shadow-xs dark:bg-[#1C2026] dark:text-[#F0F0EC]'
                          : 'text-[#62625C] hover:text-[#141413] dark:text-[#9B9E96] dark:hover:text-[#F0F0EC]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              )}

              {history.length > 0 && (
                <button
                  type="button"
                  onClick={handleUndo}
                  className="inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-[#E4E4E0] bg-white px-2.5 py-1.5 text-xs font-medium text-[#464642] hover:bg-[#F5F5F3] dark:border-[#2A2F36] dark:bg-[#1C2026] dark:text-[#C8C8C0] dark:hover:bg-[#262B33]"
                  title="Deshacer último cambio (Ctrl+Z)"
                >
                  <Undo2 className="h-3.5 w-3.5" />
                  <span>Deshacer</span>
                </button>
              )}
            </div>
          </div>
        )}

        {/* Active View */}
        {activeView === 'sheets' ? (
          <SheetsSyncView
            project={project}
            sheetsSyncConfig={sheetsSyncConfig}
            lastSyncedAt={lastSyncedAt}
            lastSyncDirection={lastSyncDirection}
            syncBusy={syncBusy}
            syncError={syncError}
            syncNotice={syncNotice}
            pendingDiff={pendingDiff}
            onOpenSheetsSettings={onOpenSheetsSettings}
            onPreviewPull={handlePreviewPull}
            onPreviewPush={handlePreviewPush}
            onUpdateMeta={handleUpdateMeta}
          />
        ) : activeView === 'practice' ? (
          <PracticeView
            habits={project.habits}
            readings={project.readings}
            tasks={project.tasks}
            onToggleHabitDate={handleToggleHabitDate}
            onAddHabit={handleAddHabit}
            onDeleteHabit={handleDeleteHabit}
            onAddReading={handleAddReading}
            onUpdateReading={handleUpdateReading}
            onDeleteReading={handleDeleteReading}
          />
        ) : isEmptyProject ? (
          <EmptyWorkspaceState
            onCreateTask={openNewTask}
            onLoadTemplate={handleLoadStarterTemplate}
            onGoToSheets={() => setActiveView('sheets')}
          />
        ) : activeView === 'timeline' ? (
          <GanttView
            meta={project.meta}
            tasks={project.tasks}
            allTasks={project.tasks}
            effectiveDatesMap={effectiveDatesMap}
            zoom={zoom}
            quickOnly={quickOnly}
            trackFilter={trackFilter}
            onSelectTask={(t) => {
              setIsNewTask(false);
              setEditingTask(t);
            }}
            onShiftTaskDates={handleShiftTaskDates}
            onCreateTask={openNewTask}
          />
        ) : activeView === 'nodes' ? (
          <NodesView
            tasks={project.tasks}
            effectiveDatesMap={effectiveDatesMap}
            quickOnly={quickOnly}
            trackFilter={trackFilter}
            darkMode={darkMode}
            nodePositions={nodePositions}
            onMoveNode={handleMoveNode}
            onResetPositions={handleResetNodePositions}
            onSelectTask={(t) => {
              setIsNewTask(false);
              setEditingTask(t);
            }}
            onDeleteTask={handleDeleteTask}
            onAddDependency={handleAddDependency}
            onRemoveDependency={handleRemoveDependency}
            onCreateTask={openNewTask}
          />
        ) : activeView === 'list' ? (
          <TaskListView
            tasks={project.tasks}
            effectiveDatesMap={effectiveDatesMap}
            quickOnly={quickOnly}
            trackFilter={trackFilter}
            studentSyndromeActive={project.meta.studentSyndromeActive}
            onSelectTask={(t) => {
              setIsNewTask(false);
              setEditingTask(t);
            }}
            onUpdateStatus={handleUpdateStatus}
            onDeleteTask={handleDeleteTask}
            onCreateTask={openNewTask}
          />
        ) : (
          <ActionListsView
            tasks={project.tasks}
            effectiveDatesMap={effectiveDatesMap}
            quickOnly={quickOnly}
            trackFilter={trackFilter}
            studentSyndromeActive={project.meta.studentSyndromeActive}
            onSelectTask={(t) => {
              setIsNewTask(false);
              setEditingTask(t);
            }}
            onUpdateStatus={handleUpdateStatus}
            onCreateTask={openNewTask}
          />
        )}
      </main>

      <footer className="mt-8 border-t border-[#E4E4E0] bg-white dark:border-[#2A2F36] dark:bg-[#171A1F]">
        <div className="mx-auto flex max-w-[1380px] flex-wrap items-center justify-between gap-3 px-4 py-4 text-xs text-[#62625C] dark:text-[#9B9E96] lg:px-8">
          <span>Cuaderno de Exposición · Conectado al documento de ANCLA</span>
          <button
            type="button"
            onClick={handleLoadStarterTemplate}
            className="text-[#1D3E78] hover:underline dark:text-[#8AB4F8]"
          >
            Cargar plantilla curatorial de ejemplo
          </button>
        </div>
      </footer>

      <TaskDrawer
        task={editingTask}
        isNew={isNewTask}
        allTasks={project.tasks}
        effectiveDates={editingTask ? effectiveDatesMap[editingTask.id] || null : null}
        studentSyndromeActive={project.meta.studentSyndromeActive}
        onSave={handleSaveTask}
        onDelete={handleDeleteTask}
        onClose={() => setEditingTask(null)}
      />

      {confirmState && (
        <ConfirmDialog
          open={confirmState.open}
          title={confirmState.title}
          description={confirmState.description}
          details={confirmState.details}
          confirmLabel={confirmState.confirmLabel}
          tone={confirmState.tone}
          onConfirm={confirmState.onConfirm}
          onCancel={() => setConfirmState(null)}
        />
      )}

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed right-5 bottom-5 z-50 rounded-md border border-[#141413]/15 bg-[#141413] px-4 py-2.5 text-xs font-medium text-white shadow-lg dark:border-[#2A2F36] dark:bg-[#F0F0EC] dark:text-[#0F1114]"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
