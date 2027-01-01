import { useMemo, useState } from 'react';
import {
  ArrowUpDown,
  Check,
  Lock,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  Zap,
} from 'lucide-react';
import type {
  EffectiveTaskDates,
  ProjectTrack,
  SimplicityLevel,
  TaskItem,
  TaskLevel,
  TaskStatus,
} from '../types';
import { formatDateShort } from '../dates';
import { partitionTasksByReadiness, scoreQuickResolution } from '../schedule';

interface TaskListViewProps {
  tasks: TaskItem[];
  effectiveDatesMap: Record<string, EffectiveTaskDates>;
  quickOnly: boolean;
  trackFilter: ProjectTrack | 'all';
  studentSyndromeActive: boolean;
  onSelectTask: (task: TaskItem) => void;
  onUpdateStatus: (taskId: string, status: TaskStatus) => void;
  onDeleteTask: (task: TaskItem) => void;
  onCreateTask: () => void;
}

type SortKey = 'endDate' | 'effortHours' | 'simplicity' | 'title' | 'status';
type ReadinessFilter = 'all' | 'ready' | 'waiting' | 'overdue';

const LEVEL_LABELS: Record<TaskLevel, string> = {
  exposicion: 'Exposición',
  fase: 'Fase',
  objetivo: 'Objetivo',
  tarea: 'Tarea',
};

const STATUS_LABELS: Record<TaskStatus, string> = {
  pendiente: 'Pendiente',
  en_curso: 'En curso',
  bloqueada: 'Bloqueada',
  completada: 'Completada',
};

const SIMPLICITY_LABELS: Record<SimplicityLevel, string> = {
  1: 'Sencilla',
  2: 'Media',
  3: 'Compleja',
};

export function TaskListView({
  tasks,
  effectiveDatesMap,
  quickOnly,
  trackFilter,
  studentSyndromeActive,
  onSelectTask,
  onUpdateStatus,
  onDeleteTask,
  onCreateTask,
}: TaskListViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<TaskStatus | 'all'>('all');
  const [levelFilter, setLevelFilter] = useState<TaskLevel | 'all'>('all');
  const [complexityFilter, setComplexityFilter] = useState<SimplicityLevel | 'all'>('all');
  const [readinessFilter, setReadinessFilter] = useState<ReadinessFilter>('all');
  const [sortKey, setSortKey] = useState<SortKey>('endDate');
  const [sortAsc, setSortAsc] = useState(true);

  const partition = useMemo(() => partitionTasksByReadiness(tasks), [tasks]);
  const readyIds = useMemo(() => new Set(partition.ready.map((t) => t.id)), [partition.ready]);
  const waitingIds = useMemo(() => new Set(partition.waiting.map((t) => t.id)), [partition.waiting]);

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortAsc((prev) => !prev);
    } else {
      setSortKey(key);
      setSortAsc(true);
    }
  };

  const resetFilters = () => {
    setSearchQuery('');
    setStatusFilter('all');
    setLevelFilter('all');
    setComplexityFilter('all');
    setReadinessFilter('all');
  };

  const hasLocalFilters =
    searchQuery.trim() !== '' ||
    statusFilter !== 'all' ||
    levelFilter !== 'all' ||
    complexityFilter !== 'all' ||
    readinessFilter !== 'all';

  const filteredTasks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = tasks.filter((task) => {
      if (trackFilter !== 'all' && task.track !== trackFilter) return false;
      if (statusFilter !== 'all' && task.status !== statusFilter) return false;
      if (levelFilter !== 'all' && task.level !== levelFilter) return false;
      if (complexityFilter !== 'all' && task.simplicity !== complexityFilter) return false;
      if (quickOnly && !scoreQuickResolution(task, tasks).isQuickCandidate) return false;
      if (readinessFilter === 'ready' && !readyIds.has(task.id)) return false;
      if (readinessFilter === 'waiting' && !waitingIds.has(task.id)) return false;
      if (readinessFilter === 'overdue' && !effectiveDatesMap[task.id]?.isOverdue) return false;
      if (q) {
        const hay = `${task.title} ${task.description} ${task.track} ${task.educationalLink} ${task.locationOrVenue} ${task.notes}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const sorted = [...list].sort((a, b) => {
      let cmp = 0;
      if (sortKey === 'endDate') {
        const ea = effectiveDatesMap[a.id]?.effectiveEnd || a.endDate;
        const eb = effectiveDatesMap[b.id]?.effectiveEnd || b.endDate;
        cmp = ea.localeCompare(eb);
      } else if (sortKey === 'effortHours') {
        cmp = a.effortHours - b.effortHours;
      } else if (sortKey === 'simplicity') {
        cmp = a.simplicity - b.simplicity;
      } else if (sortKey === 'status') {
        cmp = a.status.localeCompare(b.status);
      } else {
        cmp = a.title.localeCompare(b.title);
      }
      return sortAsc ? cmp : -cmp;
    });

    return sorted;
  }, [
    tasks,
    trackFilter,
    statusFilter,
    levelFilter,
    complexityFilter,
    quickOnly,
    readinessFilter,
    readyIds,
    waitingIds,
    searchQuery,
    sortKey,
    sortAsc,
    effectiveDatesMap,
  ]);

  const totalHours = useMemo(
    () => filteredTasks.reduce((sum, t) => sum + (t.effortHours || 0), 0),
    [filteredTasks]
  );

  return (
    <section className="rounded-lg border border-[#E4E4E0] bg-white dark:border-[#282B30] dark:bg-[#17191C]">
      {/* Filter bar */}
      <div className="flex flex-col gap-3 border-b border-[#E4E4E0] p-4 dark:border-[#282B30] lg:flex-row lg:items-center lg:justify-between">
        <div className="relative flex-1 lg:max-w-sm">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#62625C] dark:text-[#96968E]"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Buscar tarea, vínculo educativo o nota…"
            aria-label="Buscar tareas"
            className="w-full rounded-md border border-[#E4E4E0] bg-[#FAFAFA] py-2 pr-3 pl-9 text-sm text-[#141413] placeholder:text-[#62625C] focus:border-[#1D3E78] focus:bg-white focus:outline-none dark:border-[#30343B] dark:bg-[#111317] dark:text-[#F0F0EC] dark:placeholder:text-[#84847C] dark:focus:border-[#7CA2E8] dark:focus:bg-[#17191C]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filtrar por disponibilidad"
            value={readinessFilter}
            onChange={(e) => setReadinessFilter(e.target.value as ReadinessFilter)}
            className="rounded-md border border-[#E4E4E0] bg-white px-2.5 py-2 text-xs text-[#141413] dark:border-[#30343B] dark:bg-[#111317] dark:text-[#F0F0EC]"
          >
            <option value="all">Todas (disponibilidad)</option>
            <option value="ready">Listas para hacer hoy</option>
            <option value="waiting">En espera / bloqueadas</option>
            <option value="overdue">Con retraso</option>
          </select>

          <select
            aria-label="Filtrar por estado"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as TaskStatus | 'all')}
            className="rounded-md border border-[#E4E4E0] bg-white px-2.5 py-2 text-xs text-[#141413] dark:border-[#30343B] dark:bg-[#111317] dark:text-[#F0F0EC]"
          >
            <option value="all">Todos los estados</option>
            <option value="pendiente">Pendiente</option>
            <option value="en_curso">En curso</option>
            <option value="bloqueada">Bloqueada</option>
            <option value="completada">Completada</option>
          </select>

          <select
            aria-label="Filtrar por nivel"
            value={levelFilter}
            onChange={(e) => setLevelFilter(e.target.value as TaskLevel | 'all')}
            className="rounded-md border border-[#E4E4E0] bg-white px-2.5 py-2 text-xs text-[#141413] dark:border-[#30343B] dark:bg-[#111317] dark:text-[#F0F0EC]"
          >
            <option value="all">Todos los niveles</option>
            <option value="exposicion">Exposición</option>
            <option value="fase">Fase</option>
            <option value="objetivo">Objetivo</option>
            <option value="tarea">Tarea</option>
          </select>

          <select
            aria-label="Filtrar por complejidad"
            value={complexityFilter}
            onChange={(e) =>
              setComplexityFilter(
                e.target.value === 'all' ? 'all' : (Number(e.target.value) as SimplicityLevel)
              )
            }
            className="rounded-md border border-[#E4E4E0] bg-white px-2.5 py-2 text-xs text-[#141413] dark:border-[#30343B] dark:bg-[#111317] dark:text-[#F0F0EC]"
          >
            <option value="all">Toda complejidad</option>
            <option value="1">Sencilla</option>
            <option value="2">Media</option>
            <option value="3">Compleja</option>
          </select>

          {hasLocalFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-[#E4E4E0] bg-white px-2.5 py-2 text-xs font-medium text-[#62625C] hover:bg-[#F5F5F3] hover:text-[#141413] dark:border-[#30343B] dark:bg-[#111317] dark:text-[#A1A19A] dark:hover:bg-[#22252B] dark:hover:text-[#F0F0EC]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Limpiar</span>
            </button>
          )}
        </div>
      </div>

      {/* Summary strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E4E4E0] bg-[#FAFAFA] px-4 py-2.5 text-xs text-[#62625C] tabular-nums dark:border-[#282B30] dark:bg-[#131519] dark:text-[#A1A19A]">
        <span>
          <strong className="font-semibold text-[#141413] dark:text-[#F0F0EC]">
            {filteredTasks.length}
          </strong>{' '}
          de {tasks.length} actividades · {totalHours} h estimadas
          {quickOnly && ' · Filtro resolución rápida activo'}
        </span>
        <button
          type="button"
          onClick={onCreateTask}
          className="inline-flex items-center gap-1 font-medium text-[#1D3E78] hover:underline dark:text-[#7CA2E8]"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Añadir fila</span>
        </button>
      </div>

      {/* Data table */}
      {filteredTasks.length === 0 ? (
        <div className="px-6 py-14 text-center">
          <p className="text-sm font-medium text-[#141413] dark:text-[#F0F0EC]">
            No hay tareas que coincidan con estos filtros.
          </p>
          <p className="mt-1 text-xs text-[#62625C] dark:text-[#96968E]">
            Prueba limpiando los filtros o crea una nueva actividad.
          </p>
        </div>
      ) : (
        <div className="studio-scroll overflow-x-auto">
          <table className="w-full min-w-[880px] border-collapse text-left">
            <thead>
              <tr className="border-b border-[#E4E4E0] bg-[#FAFAFA] text-[11px] font-medium text-[#62625C] dark:border-[#282B30] dark:bg-[#131519] dark:text-[#A1A19A]">
                <th className="w-12 px-3 py-2.5 text-center">Hecha</th>
                <th className="px-3 py-2.5">
                  <button
                    type="button"
                    onClick={() => handleSort('title')}
                    className="inline-flex items-center gap-1 hover:text-[#141413] dark:hover:text-[#F0F0EC]"
                  >
                    <span>Actividad</span>
                    <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-3 py-2.5">Eje / Nivel</th>
                <th className="px-3 py-2.5">
                  <button
                    type="button"
                    onClick={() => handleSort('endDate')}
                    className="inline-flex items-center gap-1 hover:text-[#141413] dark:hover:text-[#F0F0EC]"
                  >
                    <span>Fechas</span>
                    <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-3 py-2.5 text-right">
                  <button
                    type="button"
                    onClick={() => handleSort('effortHours')}
                    className="inline-flex items-center gap-1 hover:text-[#141413] dark:hover:text-[#F0F0EC]"
                  >
                    <span>Horas</span>
                    <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-3 py-2.5">
                  <button
                    type="button"
                    onClick={() => handleSort('simplicity')}
                    className="inline-flex items-center gap-1 hover:text-[#141413] dark:hover:text-[#F0F0EC]"
                  >
                    <span>Complejidad</span>
                    <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-3 py-2.5">
                  <button
                    type="button"
                    onClick={() => handleSort('status')}
                    className="inline-flex items-center gap-1 hover:text-[#141413] dark:hover:text-[#F0F0EC]"
                  >
                    <span>Estado</span>
                    <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="w-12 px-3 py-2.5" />
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4E4E0] dark:divide-[#282B30]">
              {filteredTasks.map((task) => {
                const eff = effectiveDatesMap[task.id];
                const isDone = task.status === 'completada';
                const isWaiting = waitingIds.has(task.id);
                const quick = scoreQuickResolution(task, tasks);
                const blockers = partition.blockedByMap[task.id] || [];

                return (
                  <tr
                    key={task.id}
                    className="transition-colors hover:bg-[#FAFAFA] dark:hover:bg-[#1E2126]"
                  >
                    <td className="px-3 py-3 text-center">
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateStatus(task.id, isDone ? 'pendiente' : 'completada')
                        }
                        aria-label={`${isDone ? 'Reabrir' : 'Completar'} "${task.title}"`}
                        aria-pressed={isDone}
                        className={`mx-auto flex h-6 w-6 items-center justify-center rounded border transition-colors ${
                          isDone
                            ? 'border-[#165B3F] bg-[#165B3F] text-white dark:border-[#5BC296] dark:bg-[#1E6E4E]'
                            : 'border-[#CFCFC8] bg-white hover:border-[#1D3E78] dark:border-[#40454E] dark:bg-[#111317] dark:hover:border-[#7CA2E8]'
                        }`}
                      >
                        {isDone && <Check className="h-3.5 w-3.5" />}
                      </button>
                    </td>

                    <td className="px-3 py-3">
                      <button
                        type="button"
                        onClick={() => onSelectTask(task)}
                        className="text-left focus-visible:outline-2 focus-visible:outline-[#1D3E78]"
                      >
                        <div className="flex items-center gap-1.5">
                          {isWaiting && (
                            <Lock
                              className="h-3.5 w-3.5 shrink-0 text-[#62625C] dark:text-[#96968E]"
                              aria-label="En espera"
                            />
                          )}
                          <span
                            className={`text-sm font-medium ${
                              isDone
                                ? 'text-[#62625C] line-through dark:text-[#7E7E78]'
                                : 'text-[#141413] dark:text-[#F0F0EC]'
                            }`}
                          >
                            {task.title}
                          </span>
                          {quick.isQuickCandidate && (
                            <Zap
                              className="h-3 w-3 shrink-0 text-[#165B3F] dark:text-[#5BC296]"
                              aria-label="Resolución rápida"
                            />
                          )}
                        </div>
                        <p className="mt-0.5 text-xs text-[#62625C] dark:text-[#96968E]">
                          {task.educationalLink || 'Sin vínculo educativo'}
                          {blockers.length > 0 &&
                            ` · Espera ${blockers.length} requisito${blockers.length === 1 ? '' : 's'}`}
                        </p>
                      </button>
                    </td>

                    <td className="px-3 py-3 text-xs text-[#464642] dark:text-[#C5C5BE]">
                      <span className="block whitespace-nowrap">{task.track}</span>
                      <span className="text-[11px] text-[#62625C] dark:text-[#8E8E86]">
                        {LEVEL_LABELS[task.level]}
                      </span>
                    </td>

                    <td className="px-3 py-3 font-mono text-xs whitespace-nowrap tabular-nums">
                      <span
                        className={
                          eff?.isOverdue
                            ? 'font-medium text-[#9E2A2B] dark:text-[#E47777]'
                            : 'text-[#141413] dark:text-[#E0E0DA]'
                        }
                      >
                        {formatDateShort(eff?.effectiveStart || task.startDate)}–
                        {formatDateShort(eff?.effectiveEnd || task.endDate)}
                      </span>
                      {studentSyndromeActive && eff?.bufferDays > 0 && (
                        <span className="block text-[10px] text-[#9C5B08] dark:text-[#E3A94D]">
                          +{eff.bufferDays}d margen
                        </span>
                      )}
                    </td>

                    <td className="px-3 py-3 text-right font-mono text-xs text-[#141413] tabular-nums dark:text-[#E0E0DA]">
                      {task.effortHours} h
                    </td>

                    <td className="px-3 py-3 text-xs text-[#464642] dark:text-[#C5C5BE]">
                      {SIMPLICITY_LABELS[task.simplicity]}
                    </td>

                    <td className="px-3 py-3">
                      <select
                        aria-label={`Estado de "${task.title}"`}
                        value={task.status}
                        onChange={(e) => onUpdateStatus(task.id, e.target.value as TaskStatus)}
                        className="rounded border border-[#E4E4E0] bg-white px-2 py-1 text-xs text-[#141413] dark:border-[#30343B] dark:bg-[#111317] dark:text-[#F0F0EC]"
                      >
                        {Object.entries(STATUS_LABELS).map(([val, label]) => (
                          <option key={val} value={val}>
                            {label}
                          </option>
                        ))}
                      </select>
                    </td>

                    <td className="px-3 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => onDeleteTask(task)}
                        aria-label={`Eliminar "${task.title}"`}
                        className="rounded p-1.5 text-[#62625C] transition-colors hover:bg-[#FAEEEE] hover:text-[#9E2A2B] dark:text-[#96968E] dark:hover:bg-[#3A2022] dark:hover:text-[#E47777]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
