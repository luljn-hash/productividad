import { useMemo } from 'react';
import { Check, Lock, Play, Plus, Zap } from 'lucide-react';
import type { EffectiveTaskDates, ProjectTrack, TaskItem } from '../types';
import { formatDateShort } from '../dates';
import { partitionTasksByReadiness, scoreQuickResolution } from '../schedule';

interface ActionListsViewProps {
  tasks: TaskItem[];
  effectiveDatesMap: Record<string, EffectiveTaskDates>;
  quickOnly: boolean;
  trackFilter: ProjectTrack | 'all';
  studentSyndromeActive: boolean;
  onSelectTask: (task: TaskItem) => void;
  onUpdateStatus: (taskId: string, status: TaskItem['status']) => void;
  onCreateTask: () => void;
}

export function ActionListsView({
  tasks,
  effectiveDatesMap,
  quickOnly,
  trackFilter,
  studentSyndromeActive,
  onSelectTask,
  onUpdateStatus,
  onCreateTask,
}: ActionListsViewProps) {
  const scoped = useMemo(() => {
    if (trackFilter === 'all') return tasks;
    return tasks.filter((t) => t.track === trackFilter);
  }, [tasks, trackFilter]);

  const partition = useMemo(() => partitionTasksByReadiness(scoped), [scoped]);

  const sortReady = (items: TaskItem[]) => {
    return [...items].sort((a, b) => {
      if (quickOnly) {
        return scoreQuickResolution(b, tasks).score - scoreQuickResolution(a, tasks).score;
      }
      const ea = effectiveDatesMap[a.id]?.effectiveEnd || a.endDate;
      const eb = effectiveDatesMap[b.id]?.effectiveEnd || b.endDate;
      return ea.localeCompare(eb);
    });
  };

  const readyList = useMemo(() => {
    const sorted = sortReady(partition.ready);
    if (!quickOnly) return sorted;
    return sorted.filter((t) => scoreQuickResolution(t, tasks).isQuickCandidate);
  }, [partition.ready, quickOnly, tasks, effectiveDatesMap]);

  const inProgressList = useMemo(() => sortReady(partition.inProgress), [
    partition.inProgress,
    quickOnly,
    tasks,
    effectiveDatesMap,
  ]);

  const waitingList = quickOnly ? [] : partition.waiting;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Column 1: Ready now */}
        <section className="flex flex-col rounded-lg border border-[#E4E4E0] bg-white dark:border-[#2A2F36] dark:bg-[#171A1F]">
          <div className="flex items-center justify-between border-b border-[#E4E4E0] px-5 py-4 dark:border-[#2A2F36]">
            <div>
              <h2 className="font-serif text-xl font-semibold text-[#141413] dark:text-[#F0F0EC]">
                Ya puedo hacer
              </h2>
              <p className="mt-0.5 text-xs text-[#62625C] dark:text-[#9B9E96]">
                {quickOnly
                  ? 'Ordenadas por resolución más rápida, sencilla y de mayor impacto.'
                  : 'Sin requisitos pendientes. Listas para avanzar hoy mismo.'}
              </p>
            </div>
            <span className="font-mono text-sm font-medium text-[#165B3F] dark:text-[#68C296] tabular-nums">
              {readyList.length}
            </span>
          </div>

          <div className="divide-y divide-[#E4E4E0] dark:divide-[#2A2F36]">
            {readyList.length === 0 ? (
              <div className="px-5 py-10 text-center">
                <p className="text-sm text-[#62625C] dark:text-[#9B9E96]">
                  {quickOnly
                    ? 'No hay tareas rápidas desbloqueadas con el filtro actual.'
                    : 'No hay tareas pendientes listas ahora mismo.'}
                </p>
                <button
                  type="button"
                  onClick={onCreateTask}
                  className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-[#1D3E78] hover:underline dark:text-[#8AB4F8]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Añadir tarea</span>
                </button>
              </div>
            ) : (
              readyList.map((task) => {
                const eff = effectiveDatesMap[task.id];
                const quick = scoreQuickResolution(task, tasks);
                const unlocks = partition.unlocksCountMap[task.id] || 0;
                return (
                  <article key={task.id} className="px-5 py-4 transition-colors hover:bg-[#FAFAFA] dark:hover:bg-[#1E232B]">
                    <div className="flex items-start justify-between gap-4">
                      <button
                        type="button"
                        onClick={() => onSelectTask(task)}
                        className="min-w-0 flex-1 text-left focus-visible:outline-2 focus-visible:outline-[#1D3E78]"
                      >
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-[#62625C] dark:text-[#9B9E96]">
                          <span>{task.track}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">{task.effortHours} h</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">
                            Meta {formatDateShort(eff?.effectiveEnd || task.endDate)}
                          </span>
                          {studentSyndromeActive && eff?.bufferDays > 0 && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-[#9C5B08] dark:text-[#E6A94F] tabular-nums">
                                +{eff.bufferDays}d margen
                              </span>
                            </>
                          )}
                        </div>
                        <h3 className="mt-1 text-sm font-semibold text-[#141413] dark:text-[#F0F0EC]">
                          {task.title}
                        </h3>
                        <p className="mt-1 text-xs text-[#62625C] dark:text-[#9B9E96]">
                          {quick.isQuickCandidate ? (
                            <span className="inline-flex items-center gap-1 font-medium text-[#165B3F] dark:text-[#68C296]">
                              <Zap className="h-3 w-3" />
                              Rápida y sencilla
                            </span>
                          ) : (
                            <span>Complejidad media/alta</span>
                          )}
                          {unlocks > 0 && (
                            <span> · Desbloquea {unlocks} actividad{unlocks === 1 ? '' : 'es'}</span>
                          )}
                        </p>
                      </button>

                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onUpdateStatus(task.id, 'en_curso')}
                          aria-label={`Empezar "${task.title}"`}
                          title="Marcar en curso"
                          className="rounded-md border border-[#E4E4E0] bg-white p-2 text-[#464642] transition-colors hover:border-[#1D3E78] hover:text-[#1D3E78] dark:border-[#2A2F36] dark:bg-[#1C2026] dark:text-[#C8C8C0] dark:hover:border-[#5E93F0] dark:hover:text-[#8AB4F8]"
                        >
                          <Play className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onUpdateStatus(task.id, 'completada')}
                          aria-label={`Completar "${task.title}"`}
                          title="Marcar completada"
                          className="rounded-md border border-[#165B3F]/30 bg-[#EDF4F0] p-2 text-[#165B3F] transition-colors hover:bg-[#165B3F] hover:text-white dark:border-[#68C296]/40 dark:bg-[#152B22] dark:text-[#68C296] dark:hover:bg-[#165B3F] dark:hover:text-white"
                        >
                          <Check className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })
            )}
          </div>
        </section>

        {/* Column 2: Waiting / blocked */}
        <section className="flex flex-col rounded-lg border border-[#E4E4E0] bg-white dark:border-[#2A2F36] dark:bg-[#171A1F]">
          <div className="flex items-center justify-between border-b border-[#E4E4E0] px-5 py-4 dark:border-[#2A2F36]">
            <div>
              <h2 className="font-serif text-xl font-semibold text-[#141413] dark:text-[#F0F0EC]">
                En espera
              </h2>
              <p className="mt-0.5 text-xs text-[#62625C] dark:text-[#9B9E96]">
                {quickOnly
                  ? 'Ocultas mientras el filtro de resolución rápida está activo.'
                  : 'Requieren cerrar primero otros hitos o están pausadas.'}
              </p>
            </div>
            <span className="font-mono text-sm font-medium text-[#62625C] dark:text-[#9B9E96] tabular-nums">
              {waitingList.length}
            </span>
          </div>

          <div className="divide-y divide-[#E4E4E0] dark:divide-[#2A2F36]">
            {waitingList.length === 0 ? (
              <div className="px-5 py-10 text-center text-sm text-[#62625C] dark:text-[#9B9E96]">
                {quickOnly
                  ? 'Desactiva "Resolución rápida" para revisar las actividades en espera.'
                  : 'No hay tareas bloqueadas esperando requisitos.'}
              </div>
            ) : (
              waitingList.map((task) => {
                const blockers = partition.blockedByMap[task.id] || [];
                const eff = effectiveDatesMap[task.id];
                return (
                  <article key={task.id} className="px-5 py-4 transition-colors hover:bg-[#FAFAFA] dark:hover:bg-[#1E232B]">
                    <div className="flex items-start justify-between gap-3">
                      <button
                        type="button"
                        onClick={() => onSelectTask(task)}
                        className="min-w-0 flex-1 text-left focus-visible:outline-2 focus-visible:outline-[#1D3E78]"
                      >
                        <div className="flex flex-wrap items-center gap-x-2 text-[11px] text-[#62625C] dark:text-[#9B9E96]">
                          <span>{task.track}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">
                            {formatDateShort(eff?.effectiveStart || task.startDate)}–
                            {formatDateShort(eff?.effectiveEnd || task.endDate)}
                          </span>
                        </div>
                        <h3 className="mt-1 inline-flex items-center gap-1.5 text-sm font-medium text-[#464642] dark:text-[#D5D5CE]">
                          <Lock className="h-3.5 w-3.5 shrink-0 text-[#62625C] dark:text-[#9B9E96]" />
                          <span>{task.title}</span>
                        </h3>
                      </button>
                    </div>

                    {blockers.length > 0 ? (
                      <div className="mt-2.5 space-y-1">
                        <p className="text-[11px] text-[#62625C] dark:text-[#9B9E96]">Esperando que concluya:</p>
                        {blockers.map((b) => (
                          <button
                            key={b.id}
                            type="button"
                            onClick={() => onSelectTask(b)}
                            className="flex w-full items-center justify-between rounded border border-[#E4E4E0] bg-[#FAFAFA] px-2.5 py-1.5 text-left text-xs text-[#1D3E78] hover:border-[#1D3E78] dark:border-[#2A2F36] dark:bg-[#1C2026] dark:text-[#8AB4F8] dark:hover:border-[#5E93F0]"
                          >
                            <span className="truncate">{b.title}</span>
                            <span className="ml-2 shrink-0 text-[10px] text-[#62625C] dark:text-[#9B9E96]">
                              Abrir requisito
                            </span>
                          </button>
                        ))}
                      </div>
                    ) : (
                      <p className="mt-2 text-xs text-[#62625C] dark:text-[#9B9E96]">Marcada manualmente en pausa.</p>
                    )}
                  </article>
                );
              })
            )}
          </div>
        </section>
      </div>

      {/* Bottom strip: In progress & Completed */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-lg border border-[#E4E4E0] bg-white dark:border-[#2A2F36] dark:bg-[#171A1F]">
          <div className="flex items-center justify-between border-b border-[#E4E4E0] px-5 py-3.5 dark:border-[#2A2F36]">
            <h3 className="text-sm font-semibold text-[#141413] dark:text-[#F0F0EC]">En curso ahora</h3>
            <span className="font-mono text-xs text-[#1D3E78] dark:text-[#8AB4F8] tabular-nums">
              {inProgressList.length}
            </span>
          </div>
          {inProgressList.length === 0 ? (
            <p className="px-5 py-6 text-xs text-[#62625C] dark:text-[#9B9E96]">
              Marca una tarea lista como "en curso" para seguirla aquí.
            </p>
          ) : (
            <div className="divide-y divide-[#E4E4E0] dark:divide-[#2A2F36]">
              {inProgressList.map((task) => (
                <div key={task.id} className="flex items-center justify-between gap-3 px-5 py-3">
                  <button
                    type="button"
                    onClick={() => onSelectTask(task)}
                    className="min-w-0 flex-1 text-left hover:text-[#1D3E78] dark:hover:text-[#8AB4F8]"
                  >
                    <span className="block truncate text-sm font-medium text-[#141413] dark:text-[#F0F0EC]">
                      {task.title}
                    </span>
                    <span className="font-mono text-[11px] text-[#62625C] dark:text-[#9B9E96] tabular-nums">
                      Meta {formatDateShort(effectiveDatesMap[task.id]?.effectiveEnd || task.endDate)} ·{' '}
                      {task.effortHours} h
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onUpdateStatus(task.id, 'completada')}
                    className="inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-[#165B3F]/30 bg-[#EDF4F0] px-2.5 py-1.5 text-xs font-medium text-[#165B3F] hover:bg-[#165B3F] hover:text-white dark:border-[#68C296]/40 dark:bg-[#152B22] dark:text-[#68C296] dark:hover:bg-[#165B3F] dark:hover:text-white"
                  >
                    <Check className="h-3.5 w-3.5" />
                    <span>Completar</span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-lg border border-[#E4E4E0] bg-white dark:border-[#2A2F36] dark:bg-[#171A1F]">
          <div className="flex items-center justify-between border-b border-[#E4E4E0] px-5 py-3.5 dark:border-[#2A2F36]">
            <h3 className="text-sm font-semibold text-[#141413] dark:text-[#F0F0EC]">Completadas</h3>
            <span className="font-mono text-xs text-[#165B3F] dark:text-[#68C296] tabular-nums">
              {partition.completed.length}
            </span>
          </div>
          {partition.completed.length === 0 ? (
            <p className="px-5 py-6 text-xs text-[#62625C] dark:text-[#9B9E96]">
              Las tareas concluidas aparecerán aquí y desbloquearán las siguientes fases.
            </p>
          ) : (
            <div className="studio-scroll max-h-60 divide-y divide-[#E4E4E0] overflow-y-auto dark:divide-[#2A2F36]">
              {partition.completed.map((task) => (
                <div key={task.id} className="flex items-center justify-between gap-3 px-5 py-3">
                  <button
                    type="button"
                    onClick={() => onSelectTask(task)}
                    className="min-w-0 flex-1 text-left"
                  >
                    <span className="block truncate text-sm text-[#62625C] line-through dark:text-[#9B9E96]">
                      {task.title}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onUpdateStatus(task.id, 'pendiente')}
                    className="whitespace-nowrap text-xs text-[#62625C] hover:text-[#1D3E78] hover:underline dark:text-[#9B9E96] dark:hover:text-[#8AB4F8]"
                  >
                    Reabrir
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
