import { useMemo, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, Clock, Flag, Plus } from 'lucide-react';
import type {
  EffectiveTaskDates,
  ProgramMeta,
  ProjectTrack,
  TaskItem,
  ZoomLevel,
} from '../types';
import {
  addDaysISO,
  diffDaysISO,
  formatDateShort,
  getMonthShort,
  parseISO,
  todayISO,
} from '../dates';
import { filterTasksByZoom, scoreQuickResolution } from '../schedule';

interface GanttViewProps {
  meta: ProgramMeta;
  tasks: TaskItem[];
  allTasks: TaskItem[];
  effectiveDatesMap: Record<string, EffectiveTaskDates>;
  zoom: ZoomLevel;
  quickOnly: boolean;
  trackFilter: ProjectTrack | 'all';
  onSelectTask: (task: TaskItem) => void;
  onShiftTaskDates: (taskId: string, deltaDays: number) => void;
  onCreateTask: () => void;
}

const TRACK_COLORS: Record<ProjectTrack, string> = {
  'Producción artística': '#1D3E78',
  'Programa educativo': '#165B3F',
  'Curaduría y espacio': '#464642',
  Investigación: '#5B4A78',
  'Difusión y catálogo': '#9C5B08',
};

const LEVEL_INDENT: Record<TaskItem['level'], number> = {
  exposicion: 0,
  fase: 0,
  objetivo: 16,
  tarea: 32,
};

export function GanttView({
  meta,
  tasks,
  allTasks,
  effectiveDatesMap,
  zoom,
  quickOnly,
  trackFilter,
  onSelectTask,
  onShiftTaskDates,
  onCreateTask,
}: GanttViewProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [dragging, setDragging] = useState<{
    taskId: string;
    startX: number;
    deltaDays: number;
  } | null>(null);

  const today = todayISO();

  // Timeline span and px/day scale per zoom level
  const timelineConfig = useMemo(() => {
    const startYear = Number((meta.academicCycleStart || `${today.slice(0, 4)}-01-01`).slice(0, 4));
    const endYear = Number((meta.academicCycleEnd || `${startYear}-12-31`).slice(0, 4));
    const rangeStart = `${startYear}-01-01`;
    const rangeEnd = `${Math.max(startYear, endYear)}-12-31`;
    const totalDays = Math.max(90, diffDaysISO(rangeStart, rangeEnd) + 1);

    const pxPerDay =
      zoom === 'year' ? 2.55 : zoom === 'quarter' ? 4.8 : zoom === 'month' ? 9.5 : 18;
    const trackWidth = Math.max(880, Math.round(totalDays * pxPerDay));

    // Month header ticks
    const months: Array<{ key: string; label: string; left: number; width: number }> = [];
    for (let y = startYear; y <= Math.max(startYear, endYear); y++) {
      for (let m = 0; m < 12; m++) {
        const mStart = `${y}-${String(m + 1).padStart(2, '0')}-01`;
        const nextY = m === 11 ? y + 1 : y;
        const nextM = m === 11 ? 0 : m + 1;
        const mNext = `${nextY}-${String(nextM + 1).padStart(2, '0')}-01`;
        const leftDays = Math.max(0, diffDaysISO(rangeStart, mStart));
        const spanDays = Math.max(1, diffDaysISO(mStart, mNext));
        months.push({
          key: `${y}-${m}`,
          label: `${getMonthShort(m)}${zoom === 'year' ? '' : ` ${y}`}`,
          left: leftDays * pxPerDay,
          width: spanDays * pxPerDay,
        });
      }
    }

    // Quarter header ticks
    const quarters: Array<{ key: string; label: string; left: number; width: number }> = [];
    for (let y = startYear; y <= Math.max(startYear, endYear); y++) {
      for (let q = 0; q < 4; q++) {
        const qStart = `${y}-${String(q * 3 + 1).padStart(2, '0')}-01`;
        const qEndY = q === 3 ? y + 1 : y;
        const qEndM = q === 3 ? 1 : (q + 1) * 3 + 1;
        const qEnd = `${qEndY}-${String(qEndM).padStart(2, '0')}-01`;
        quarters.push({
          key: `${y}-Q${q + 1}`,
          label: `T${q + 1} · ${y}`,
          left: diffDaysISO(rangeStart, qStart) * pxPerDay,
          width: diffDaysISO(qStart, qEnd) * pxPerDay,
        });
      }
    }

    return { rangeStart, rangeEnd, totalDays, pxPerDay, trackWidth, months, quarters };
  }, [meta.academicCycleStart, meta.academicCycleEnd, today, zoom]);

  const visibleTasks = useMemo(() => {
    let list = filterTasksByZoom(tasks, zoom);
    if (trackFilter !== 'all') {
      list = list.filter((t) => t.track === trackFilter);
    }
    if (quickOnly) {
      list = list
        .filter((t) => scoreQuickResolution(t, allTasks).isQuickCandidate)
        .sort(
          (a, b) =>
            scoreQuickResolution(b, allTasks).score - scoreQuickResolution(a, allTasks).score
        );
    } else {
      list = [...list].sort((a, b) => {
        const ea = effectiveDatesMap[a.id]?.effectiveStart || a.startDate;
        const eb = effectiveDatesMap[b.id]?.effectiveStart || b.startDate;
        if (ea !== eb) return ea.localeCompare(eb);
        return a.title.localeCompare(b.title);
      });
    }
    return list;
  }, [tasks, allTasks, zoom, trackFilter, quickOnly, effectiveDatesMap]);

  const totalBufferDays = useMemo(() => {
    if (!meta.studentSyndromeActive) return 0;
    return tasks.reduce((sum, t) => sum + (effectiveDatesMap[t.id]?.bufferDays || 0), 0);
  }, [meta.studentSyndromeActive, tasks, effectiveDatesMap]);

  const todayX = diffDaysISO(timelineConfig.rangeStart, today) * timelineConfig.pxPerDay;
  const expoX =
    diffDaysISO(timelineConfig.rangeStart, meta.exhibitionDate) * timelineConfig.pxPerDay;

  const handleBarPointerDown = (e: React.PointerEvent, taskId: string) => {
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    setDragging({ taskId, startX: e.clientX, deltaDays: 0 });
  };

  const handleBarPointerMove = (e: React.PointerEvent) => {
    if (!dragging) return;
    const dx = e.clientX - dragging.startX;
    const deltaDays = Math.round(dx / timelineConfig.pxPerDay);
    if (deltaDays !== dragging.deltaDays) {
      setDragging({ ...dragging, deltaDays });
    }
  };

  const handleBarPointerUp = () => {
    if (!dragging) return;
    if (dragging.deltaDays !== 0) {
      onShiftTaskDates(dragging.taskId, dragging.deltaDays);
    }
    setDragging(null);
  };

  const zoomDescription =
    zoom === 'year'
      ? 'Vista anual · Mostrando exposiciones y fases macro'
      : zoom === 'quarter'
      ? 'Vista trimestral · Mostrando fases y objetivos'
      : zoom === 'month'
      ? 'Vista mensual · Mostrando jerarquía completa'
      : 'Vista semanal · Enfoque operativo en objetivos y tareas';

  const scrollToToday = () => {
    if (!scrollRef.current) return;
    scrollRef.current.scrollTo({ left: Math.max(0, todayX - 180), behavior: 'smooth' });
  };

  const scrollToExpo = () => {
    if (!scrollRef.current) return;
    scrollRef.current.scrollTo({ left: Math.max(0, expoX - 360), behavior: 'smooth' });
  };

  const renderMonthWeekTicks = () => {
    if (zoom !== 'week') return null;
    const ticks: Array<{ key: string; left: number; label: string }> = [];
    for (let d = 0; d < timelineConfig.totalDays; d += 7) {
      const iso = addDaysISO(timelineConfig.rangeStart, d);
      const dt = parseISO(iso);
      ticks.push({
        key: iso,
        left: d * timelineConfig.pxPerDay,
        label: String(dt.getUTCDate()),
      });
    }
    return (
      <div className="relative h-5 border-t border-[#E4E4E0] dark:border-[#2A2F36]">
        {ticks.map((t) => (
          <span
            key={t.key}
            style={{ left: t.left }}
            className="absolute top-0.5 pl-1 font-mono text-[10px] text-[#62625C] dark:text-[#9B9E96] tabular-nums"
          >
            {t.label}
          </span>
        ))}
      </div>
    );
  };

  return (
    <section className="rounded-lg border border-[#E4E4E0] bg-white dark:border-[#2A2F36] dark:bg-[#171A1F]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E4E4E0] px-5 py-3.5 dark:border-[#2A2F36]">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#62625C] dark:text-[#9B9E96]">
          <span className="font-medium text-[#141413] dark:text-[#F0F0EC]">{zoomDescription}</span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">{visibleTasks.length} elementos visibles</span>
          {meta.studentSyndromeActive && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-medium text-[#9C5B08] dark:text-[#E6A94F] tabular-nums">
                Margen recuperado: {totalBufferDays} días acumulados
              </span>
            </>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={scrollToToday}
            className="whitespace-nowrap rounded-md border border-[#E4E4E0] bg-white px-2.5 py-1 text-xs font-medium text-[#141413] transition-colors hover:bg-[#F5F5F3] dark:border-[#2A2F36] dark:bg-[#1C2026] dark:text-[#F0F0EC] dark:hover:bg-[#262B33]"
          >
            Ir a hoy
          </button>
          <button
            type="button"
            onClick={scrollToExpo}
            className="inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-[#E4E4E0] bg-white px-2.5 py-1 text-xs font-medium text-[#1D3E78] transition-colors hover:bg-[#EEF2F8] dark:border-[#2A2F36] dark:bg-[#1C2026] dark:text-[#8AB4F8] dark:hover:bg-[#1E2A3D]"
          >
            <Flag className="h-3 w-3" />
            <span>Inauguración ({formatDateShort(meta.exhibitionDate)})</span>
          </button>
        </div>
      </div>

      {visibleTasks.length === 0 ? (
        <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
          <p className="text-sm font-medium text-[#141413] dark:text-[#F0F0EC]">
            {quickOnly
              ? 'No hay tareas de resolución rápida en este nivel de zoom.'
              : 'No hay actividades que coincidan con los filtros actuales.'}
          </p>
          <p className="mt-1 text-xs text-[#62625C] dark:text-[#9B9E96]">
            Cambia a vista Mes/Semana, desactiva filtros o crea una nueva tarea.
          </p>
          <button
            type="button"
            onClick={onCreateTask}
            className="mt-4 inline-flex items-center gap-1.5 rounded-md bg-[#1D3E78] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#16305E]"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Añadir tarea</span>
          </button>
        </div>
      ) : (
        <div className="flex overflow-hidden">
          {/* Left fixed task label column */}
          <div className="w-60 shrink-0 border-r border-[#E4E4E0] bg-white dark:border-[#2A2F36] dark:bg-[#171A1F] sm:w-72">
            <div
              className={`box-border flex items-end border-b border-[#E4E4E0] px-4 pb-2 text-[11px] font-medium text-[#62625C] dark:border-[#2A2F36] dark:text-[#9B9E96] ${
                zoom === 'week' ? 'h-[69px]' : 'h-[49px]'
              }`}
            >
              Actividad / Nivel
            </div>
            <div>
              {visibleTasks.map((task) => {
                const eff = effectiveDatesMap[task.id];
                const indent = quickOnly ? 0 : LEVEL_INDENT[task.level];
                return (
                  <button
                    key={task.id}
                    type="button"
                    onClick={() => onSelectTask(task)}
                    className="flex h-12 w-full items-center gap-2 border-b border-[#E4E4E0]/70 px-4 text-left transition-colors hover:bg-[#F5F5F3]/80 focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[#1D3E78] dark:border-[#2A2F36]/80 dark:hover:bg-[#1E232B]"
                    style={{ paddingLeft: 16 + indent }}
                  >
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-[2px]"
                      style={{ backgroundColor: TRACK_COLORS[task.track] }}
                      aria-hidden="true"
                    />
                    <span className="min-w-0 flex-1">
                      <span
                        className={`block truncate text-xs ${
                          task.level === 'fase' || task.level === 'exposicion'
                            ? 'font-semibold text-[#141413] dark:text-[#F0F0EC]'
                            : 'font-medium text-[#2A2A27] dark:text-[#D5D5CE]'
                        } ${task.status === 'completada' ? 'line-through opacity-60' : ''}`}
                      >
                        {task.title}
                      </span>
                      <span className="block truncate font-mono text-[10px] text-[#62625C] dark:text-[#9B9E96] tabular-nums">
                        {formatDateShort(eff?.effectiveStart || task.startDate)}–
                        {formatDateShort(eff?.effectiveEnd || task.endDate)} · {task.effortHours}h
                      </span>
                    </span>
                    {eff?.hasDependencyConflict && (
                      <AlertTriangle
                        className="h-3.5 w-3.5 shrink-0 text-[#9E2A2B] dark:text-[#F07178]"
                        aria-label="Conflicto de fechas con requisito"
                      />
                    )}
                    {task.status === 'completada' && (
                      <CheckCircle2
                        className="h-3.5 w-3.5 shrink-0 text-[#165B3F] dark:text-[#68C296]"
                        aria-label="Completada"
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right horizontally scrollable timeline */}
          <div ref={scrollRef} className="studio-scroll flex-1 overflow-x-auto">
            <div style={{ width: timelineConfig.trackWidth }} className="relative">
              {/* Time header */}
              <div className="border-b border-[#E4E4E0] bg-[#FAFAFA] dark:border-[#2A2F36] dark:bg-[#1C2026]">
                <div className="relative h-6 border-b border-[#E4E4E0]/70 dark:border-[#2A2F36]/80">
                  {timelineConfig.quarters.map((q) => (
                    <div
                      key={q.key}
                      style={{ left: q.left, width: q.width }}
                      className="absolute top-0 flex h-full items-center border-r border-[#E4E4E0] px-2 font-mono text-[10px] font-medium text-[#62625C] dark:border-[#2A2F36] dark:text-[#9B9E96] tabular-nums"
                    >
                      {q.label}
                    </div>
                  ))}
                </div>
                <div className="relative h-6">
                  {timelineConfig.months.map((m) => (
                    <div
                      key={m.key}
                      style={{ left: m.left, width: m.width }}
                      className="absolute top-0 flex h-full items-center border-r border-[#E4E4E0]/70 px-1.5 font-mono text-[10px] text-[#464642] dark:border-[#2A2F36]/80 dark:text-[#C8C8C0] tabular-nums"
                    >
                      {m.label}
                    </div>
                  ))}
                </div>
                {renderMonthWeekTicks()}
              </div>

              {/* Rows container */}
              <div className="relative">
                {/* Month vertical gridlines */}
                {timelineConfig.months.map((m) => (
                  <div
                    key={`grid-${m.key}`}
                    style={{ left: m.left }}
                    className="pointer-events-none absolute top-0 bottom-0 w-px bg-[#E4E4E0]/55 dark:bg-[#2A2F36]/75"
                  />
                ))}

                {/* Today marker */}
                {todayX >= 0 && todayX <= timelineConfig.trackWidth && (
                  <div
                    style={{ left: todayX }}
                    className="pointer-events-none absolute top-0 bottom-0 z-10 w-px bg-[#1D3E78] dark:bg-[#5E93F0]"
                    title={`Hoy: ${today}`}
                  >
                    <span className="absolute -top-0.5 -translate-x-1/2 rounded-b bg-[#1D3E78] px-1 py-0.5 font-mono text-[9px] text-white dark:bg-[#3A6EC4]">
                      HOY
                    </span>
                  </div>
                )}

                {/* Exhibition milestone marker */}
                {expoX >= 0 && expoX <= timelineConfig.trackWidth && (
                  <div
                    style={{ left: expoX }}
                    className="pointer-events-none absolute top-0 bottom-0 z-10 w-px border-l border-dashed border-[#9E2A2B]"
                    title={`Inauguración: ${meta.exhibitionDate}`}
                  >
                    <span className="absolute -top-0.5 -translate-x-1/2 rounded-b bg-[#9E2A2B] px-1.5 py-0.5 font-mono text-[9px] text-white whitespace-nowrap">
                      EXPO
                    </span>
                  </div>
                )}

                {visibleTasks.map((task) => {
                  const eff = effectiveDatesMap[task.id];
                  const isBeingDragged = dragging?.taskId === task.id;
                  const dragOffsetPx = isBeingDragged
                    ? dragging.deltaDays * timelineConfig.pxPerDay
                    : 0;

                  const effStartX =
                    diffDaysISO(timelineConfig.rangeStart, eff.effectiveStart) *
                    timelineConfig.pxPerDay;
                  const effEndX =
                    (diffDaysISO(timelineConfig.rangeStart, eff.effectiveEnd) + 1) *
                    timelineConfig.pxPerDay;
                  const effWidth = Math.max(10, effEndX - effStartX);

                  const origEndX =
                    (diffDaysISO(timelineConfig.rangeStart, eff.originalEnd) + 1) *
                    timelineConfig.pxPerDay;
                  const bufferLeft = effEndX;
                  const bufferWidth = Math.max(0, origEndX - effEndX);

                  const barColor =
                    task.status === 'completada' ? '#165B3F' : TRACK_COLORS[task.track];

                  return (
                    <div
                      key={task.id}
                      className="relative h-12 border-b border-[#E4E4E0]/70 dark:border-[#2A2F36]/80"
                    >
                      {/* Student Syndrome safety buffer bar */}
                      {meta.studentSyndromeActive && eff.isCompressed && bufferWidth > 2 && (
                        <div
                          style={{
                            left: bufferLeft + dragOffsetPx,
                            width: bufferWidth,
                          }}
                          className="pattern-buffer pointer-events-none absolute top-3 h-6 rounded-r border border-l-0 border-dashed border-[#9C5B08]/60 dark:border-[#E6A94F]/60"
                          title={`Colchón de seguridad: ${eff.bufferDays} días hasta la fecha original (${formatDateShort(eff.originalEnd)})`}
                        />
                      )}

                      {/* Primary draggable Gantt bar */}
                      <button
                        type="button"
                        onPointerDown={(e) => handleBarPointerDown(e, task.id)}
                        onPointerMove={handleBarPointerMove}
                        onPointerUp={handleBarPointerUp}
                        onClick={() => {
                          if (!dragging || dragging.deltaDays === 0) onSelectTask(task);
                        }}
                        style={{
                          left: effStartX + dragOffsetPx,
                          width: effWidth,
                          backgroundColor: barColor,
                          opacity: task.status === 'completada' ? 0.72 : 1,
                        }}
                        className={`group absolute top-3 flex h-6 cursor-grab items-center overflow-hidden px-2 text-left text-[11px] font-medium text-white shadow-xs transition-shadow active:cursor-grabbing ${
                          eff.isCompressed && bufferWidth > 2 ? 'rounded-l' : 'rounded'
                        } ${
                          eff.hasDependencyConflict
                            ? 'ring-2 ring-[#9E2A2B] ring-offset-1 dark:ring-[#F07178] dark:ring-offset-[#171A1F]'
                            : ''
                        } focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D3E78]`}
                        title={`${task.title} · Arrastra para mover fechas o haz clic para editar`}
                      >
                        {effWidth > 68 && (
                          <span className="truncate whitespace-nowrap">
                            {isBeingDragged && dragging.deltaDays !== 0
                              ? `${dragging.deltaDays > 0 ? '+' : ''}${dragging.deltaDays}d`
                              : task.title}
                          </span>
                        )}
                      </button>

                      {/* Small duration/overdue annotation beside short bars */}
                      {effWidth <= 68 && (
                        <span
                          style={{
                            left:
                              (meta.studentSyndromeActive && bufferWidth > 2
                                ? bufferLeft + bufferWidth
                                : effStartX + effWidth) +
                              dragOffsetPx +
                              6,
                          }}
                          className="pointer-events-none absolute top-4 inline-flex items-center gap-1 whitespace-nowrap font-mono text-[10px] text-[#62625C] dark:text-[#9B9E96] tabular-nums"
                        >
                          {eff.isOverdue && <Clock className="h-3 w-3 text-[#9E2A2B] dark:text-[#F07178]" />}
                          {formatDateShort(eff.effectiveEnd)}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Clean legend */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#E4E4E0] bg-[#FAFAFA] px-5 py-3 text-xs text-[#62625C] dark:border-[#2A2F36] dark:bg-[#1C2026] dark:text-[#9B9E96]">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
          {(Object.keys(TRACK_COLORS) as ProjectTrack[]).map((track) => (
            <span key={track} className="inline-flex items-center gap-1.5">
              <span
                className="h-2.5 w-2.5 rounded-[2px]"
                style={{ backgroundColor: TRACK_COLORS[track] }}
                aria-hidden="true"
              />
              <span>{track}</span>
            </span>
          ))}
          {meta.studentSyndromeActive && (
            <span className="inline-flex items-center gap-1.5 text-[#9C5B08] dark:text-[#E6A94F]">
              <span
                className="pattern-buffer inline-block h-2.5 w-5 rounded-[2px] border border-dashed border-[#9C5B08]/70 dark:border-[#E6A94F]/70"
                aria-hidden="true"
              />
              <span>Colchón del síndrome del estudiante</span>
            </span>
          )}
        </div>
        <span>Arrastra cualquier barra para desplazar fechas o haz clic para editar.</span>
      </div>
    </section>
  );
}
