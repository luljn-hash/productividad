import { useEffect, useState } from 'react';
import { Trash2, X, Calendar, Link2, AlertTriangle } from 'lucide-react';
import type {
  EffectiveTaskDates,
  ProjectTrack,
  SimplicityLevel,
  TaskItem,
  TaskLevel,
  TaskStatus,
} from '../types';
import { addDaysISO, formatDateFull, todayISO } from '../dates';
import { wouldCreateCycle } from '../schedule';

interface TaskDrawerProps {
  task: TaskItem | null;
  isNew: boolean;
  allTasks: TaskItem[];
  effectiveDates: EffectiveTaskDates | null;
  studentSyndromeActive: boolean;
  onSave: (task: TaskItem) => void;
  onDelete: (task: TaskItem) => void;
  onClose: () => void;
}

const TRACKS: ProjectTrack[] = [
  'Producción artística',
  'Programa educativo',
  'Curaduría y espacio',
  'Investigación',
  'Difusión y catálogo',
];

const LEVELS: Array<{ value: TaskLevel; label: string }> = [
  { value: 'exposicion', label: 'Exposición (hito mayor)' },
  { value: 'fase', label: 'Fase' },
  { value: 'objetivo', label: 'Objetivo' },
  { value: 'tarea', label: 'Tarea concreta' },
];

const STATUSES: Array<{ value: TaskStatus; label: string }> = [
  { value: 'pendiente', label: 'Pendiente' },
  { value: 'en_curso', label: 'En curso' },
  { value: 'bloqueada', label: 'En pausa / bloqueada' },
  { value: 'completada', label: 'Completada' },
];

export function TaskDrawer({
  task,
  isNew,
  allTasks,
  effectiveDates,
  studentSyndromeActive,
  onSave,
  onDelete,
  onClose,
}: TaskDrawerProps) {
  const [draft, setDraft] = useState<TaskItem | null>(task);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    setDraft(task);
    setErrorMsg(null);
  }, [task]);

  useEffect(() => {
    if (!task) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [task, onClose]);

  if (!draft) return null;

  const shiftDates = (days: number) => {
    setDraft((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        startDate: addDaysISO(prev.startDate, days),
        endDate: addDaysISO(prev.endDate, days),
      };
    });
  };

  const toggleDependency = (depId: string) => {
    setErrorMsg(null);
    if (draft.dependsOn.includes(depId)) {
      setDraft({ ...draft, dependsOn: draft.dependsOn.filter((id) => id !== depId) });
      return;
    }
    const candidateTasks = allTasks.some((t) => t.id === draft.id)
      ? allTasks.map((t) => (t.id === draft.id ? draft : t))
      : [...allTasks, draft];
    if (wouldCreateCycle(candidateTasks, depId, draft.id)) {
      setErrorMsg('Esa dependencia crearía un ciclo circular entre tareas.');
      return;
    }
    setDraft({ ...draft, dependsOn: [...draft.dependsOn, depId] });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.title.trim()) {
      setErrorMsg('Escribe un título claro para esta actividad u objetivo.');
      return;
    }
    const start = draft.startDate || todayISO();
    const end = draft.endDate && draft.endDate >= start ? draft.endDate : start;
    onSave({
      ...draft,
      title: draft.title.trim(),
      startDate: start,
      endDate: end,
      effortHours: Math.max(0.5, Number(draft.effortHours) || 1),
      updatedAt: new Date().toISOString(),
    });
  };

  const otherTasks = allTasks.filter((t) => t.id !== draft.id);
  const parentCandidates = otherTasks.filter(
    (t) => t.level === 'exposicion' || t.level === 'fase' || t.level === 'objetivo'
  );

  return (
    <div
      className="fixed inset-0 z-40 flex justify-end bg-[#141413]/35 backdrop-blur-[1px] dark:bg-black/60"
      role="dialog"
      aria-modal="true"
      aria-label={isNew ? 'Nueva tarea u objetivo' : 'Editar tarea u objetivo'}
    >
      <div
        className="flex-1"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside className="studio-scroll flex h-full w-full max-w-lg flex-col overflow-y-auto border-l border-[#E4E4E0] bg-white shadow-2xl dark:border-[#282B30] dark:bg-[#17191C]">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[#E4E4E0] bg-white px-6 py-4 dark:border-[#282B30] dark:bg-[#17191C]">
          <div>
            <p className="text-xs text-[#62625C] dark:text-[#96968E]">
              {isNew ? 'Nuevo elemento del proyecto' : `Editando · ${draft.id}`}
            </p>
            <h2 className="font-serif text-xl font-semibold text-[#141413] dark:text-[#F0F0EC]">
              {isNew ? 'Añadir actividad' : 'Ajustar detalles'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar panel de edición"
            className="rounded-md p-2 text-[#62625C] transition-colors hover:bg-[#F5F5F3] hover:text-[#141413] focus-visible:outline-2 focus-visible:outline-[#1D3E78] dark:text-[#96968E] dark:hover:bg-[#22252B] dark:hover:text-[#F0F0EC]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-1 flex-col gap-5 p-6">
          {errorMsg && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-md border border-[#9E2A2B]/25 bg-[#FAEEEE] px-3 py-2.5 text-sm text-[#9E2A2B] dark:border-[#E47777]/35 dark:bg-[#2F1B1D] dark:text-[#F09A9A]"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div>
            <label htmlFor="task-title" className="block text-xs font-medium text-[#62625C] dark:text-[#A1A19A]">
              Título
            </label>
            <input
              id="task-title"
              type="text"
              value={draft.title}
              onChange={(e) => setDraft({ ...draft, title: e.target.value })}
              placeholder="Ej. Redactar textos de sala o diseñar taller escolar"
              className="mt-1.5 w-full rounded-md border border-[#E4E4E0] bg-white px-3 py-2 text-sm text-[#141413] focus:border-[#1D3E78] focus:outline-none focus:ring-2 focus:ring-[#1D3E78]/15 dark:border-[#30343B] dark:bg-[#111317] dark:text-[#F0F0EC] dark:placeholder:text-[#7E7E78] dark:focus:border-[#7CA2E8]"
              autoFocus
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="task-track" className="block text-xs font-medium text-[#62625C] dark:text-[#A1A19A]">
                Eje del proyecto
              </label>
              <select
                id="task-track"
                value={draft.track}
                onChange={(e) => setDraft({ ...draft, track: e.target.value as ProjectTrack })}
                className="mt-1.5 w-full rounded-md border border-[#E4E4E0] bg-white px-3 py-2 text-sm text-[#141413] focus:border-[#1D3E78] focus:outline-none dark:border-[#30343B] dark:bg-[#111317] dark:text-[#F0F0EC]"
              >
                {TRACKS.map((tr) => (
                  <option key={tr} value={tr}>
                    {tr}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="task-level" className="block text-xs font-medium text-[#62625C] dark:text-[#A1A19A]">
                Nivel jerárquico (zoom)
              </label>
              <select
                id="task-level"
                value={draft.level}
                onChange={(e) => setDraft({ ...draft, level: e.target.value as TaskLevel })}
                className="mt-1.5 w-full rounded-md border border-[#E4E4E0] bg-white px-3 py-2 text-sm text-[#141413] focus:border-[#1D3E78] focus:outline-none dark:border-[#30343B] dark:bg-[#111317] dark:text-[#F0F0EC]"
              >
                {LEVELS.map((lv) => (
                  <option key={lv.value} value={lv.value}>
                    {lv.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="task-status" className="block text-xs font-medium text-[#62625C] dark:text-[#A1A19A]">
                Estado
              </label>
              <select
                id="task-status"
                value={draft.status}
                onChange={(e) => setDraft({ ...draft, status: e.target.value as TaskStatus })}
                className="mt-1.5 w-full rounded-md border border-[#E4E4E0] bg-white px-3 py-2 text-sm text-[#141413] focus:border-[#1D3E78] focus:outline-none dark:border-[#30343B] dark:bg-[#111317] dark:text-[#F0F0EC]"
              >
                {STATUSES.map((st) => (
                  <option key={st.value} value={st.value}>
                    {st.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="task-parent" className="block text-xs font-medium text-[#62625C] dark:text-[#A1A19A]">
                Pertenece a
              </label>
              <select
                id="task-parent"
                value={draft.parentId || ''}
                onChange={(e) => setDraft({ ...draft, parentId: e.target.value || null })}
                className="mt-1.5 w-full rounded-md border border-[#E4E4E0] bg-white px-3 py-2 text-sm text-[#141413] focus:border-[#1D3E78] focus:outline-none dark:border-[#30343B] dark:bg-[#111317] dark:text-[#F0F0EC]"
              >
                <option value="">Sin contenedor superior</option>
                {parentCandidates.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="rounded-md border border-[#E4E4E0] bg-[#F5F5F3]/60 p-4 dark:border-[#2E323A] dark:bg-[#111317]">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#141413] dark:text-[#F0F0EC]">
                <Calendar className="h-3.5 w-3.5 text-[#1D3E78] dark:text-[#7CA2E8]" />
                Fechas planificadas
              </span>
              <div className="flex items-center gap-1">
                {[-7, -1, 1, 7].map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => shiftDates(d)}
                    className="rounded border border-[#E4E4E0] bg-white px-2 py-0.5 font-mono text-[11px] text-[#464642] transition-colors hover:border-[#1D3E78] hover:text-[#1D3E78] dark:border-[#30343B] dark:bg-[#1A1D22] dark:text-[#C5C5BE] dark:hover:border-[#7CA2E8] dark:hover:text-[#7CA2E8]"
                    title={`Desplazar fechas ${d > 0 ? `+${d}` : d} días`}
                  >
                    {d > 0 ? `+${d}d` : `${d}d`}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-3 grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="task-start" className="block text-[11px] text-[#62625C] dark:text-[#96968E]">
                  Inicio
                </label>
                <input
                  id="task-start"
                  type="date"
                  value={draft.startDate}
                  onChange={(e) => setDraft({ ...draft, startDate: e.target.value })}
                  className="mt-1 w-full rounded-md border border-[#E4E4E0] bg-white px-2.5 py-1.5 font-mono text-xs text-[#141413] focus:border-[#1D3E78] focus:outline-none dark:border-[#30343B] dark:bg-[#17191C] dark:text-[#F0F0EC]"
                />
              </div>
              <div>
                <label htmlFor="task-end" className="block text-[11px] text-[#62625C] dark:text-[#96968E]">
                  Cierre previsto
                </label>
                <input
                  id="task-end"
                  type="date"
                  value={draft.endDate}
                  onChange={(e) => setDraft({ ...draft, endDate: e.target.value })}
                  className="mt-1 w-full rounded-md border border-[#E4E4E0] bg-white px-2.5 py-1.5 font-mono text-xs text-[#141413] focus:border-[#1D3E78] focus:outline-none dark:border-[#30343B] dark:bg-[#17191C] dark:text-[#F0F0EC]"
                />
              </div>
            </div>

            {studentSyndromeActive && effectiveDates?.isCompressed && (
              <p className="mt-3 border-t border-[#E4E4E0] pt-2.5 text-xs text-[#9C5B08] tabular-nums dark:border-[#282B30] dark:text-[#E3A94D]">
                Meta interna ajustada: {formatDateFull(effectiveDates.effectiveStart)} →{' '}
                {formatDateFull(effectiveDates.effectiveEnd)} · Colchón de {effectiveDates.bufferDays}{' '}
                días antes de la fecha original.
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label htmlFor="task-effort" className="block text-xs font-medium text-[#62625C] dark:text-[#A1A19A]">
                Esfuerzo estimado (horas)
              </label>
              <input
                id="task-effort"
                type="number"
                min={0.5}
                step={0.5}
                value={draft.effortHours}
                onChange={(e) =>
                  setDraft({ ...draft, effortHours: Number(e.target.value) || 0 })
                }
                className="mt-1.5 w-full rounded-md border border-[#E4E4E0] bg-white px-3 py-2 font-mono text-sm text-[#141413] tabular-nums focus:border-[#1D3E78] focus:outline-none dark:border-[#30343B] dark:bg-[#111317] dark:text-[#F0F0EC]"
              />
            </div>

            <div>
              <label htmlFor="task-simplicity" className="block text-xs font-medium text-[#62625C] dark:text-[#A1A19A]">
                Simplicidad de resolución
              </label>
              <select
                id="task-simplicity"
                value={draft.simplicity}
                onChange={(e) =>
                  setDraft({ ...draft, simplicity: Number(e.target.value) as SimplicityLevel })
                }
                className="mt-1.5 w-full rounded-md border border-[#E4E4E0] bg-white px-3 py-2 text-sm text-[#141413] focus:border-[#1D3E78] focus:outline-none dark:border-[#30343B] dark:bg-[#111317] dark:text-[#F0F0EC]"
              >
                <option value={1}>1 · Sencilla y rápida</option>
                <option value={2}>2 · Media</option>
                <option value={3}>3 · Compleja / profunda</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="task-desc" className="block text-xs font-medium text-[#62625C] dark:text-[#A1A19A]">
              Descripción
            </label>
            <textarea
              id="task-desc"
              rows={2}
              value={draft.description}
              onChange={(e) => setDraft({ ...draft, description: e.target.value })}
              className="mt-1.5 w-full rounded-md border border-[#E4E4E0] bg-white px-3 py-2 text-sm text-[#141413] focus:border-[#1D3E78] focus:outline-none dark:border-[#30343B] dark:bg-[#111317] dark:text-[#F0F0EC]"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="task-edu" className="block text-xs font-medium text-[#62625C] dark:text-[#A1A19A]">
                Vínculo educativo
              </label>
              <input
                id="task-edu"
                type="text"
                value={draft.educationalLink}
                onChange={(e) => setDraft({ ...draft, educationalLink: e.target.value })}
                placeholder="Ej. Taller escolar, seminario…"
                className="mt-1.5 w-full rounded-md border border-[#E4E4E0] bg-white px-3 py-2 text-sm text-[#141413] focus:border-[#1D3E78] focus:outline-none dark:border-[#30343B] dark:bg-[#111317] dark:text-[#F0F0EC]"
              />
            </div>

            <div>
              <label htmlFor="task-venue" className="block text-xs font-medium text-[#62625C] dark:text-[#A1A19A]">
                Espacio o sede
              </label>
              <input
                id="task-venue"
                type="text"
                value={draft.locationOrVenue}
                onChange={(e) => setDraft({ ...draft, locationOrVenue: e.target.value })}
                placeholder="Ej. Taller, Sala B…"
                className="mt-1.5 w-full rounded-md border border-[#E4E4E0] bg-white px-3 py-2 text-sm text-[#141413] focus:border-[#1D3E78] focus:outline-none dark:border-[#30343B] dark:bg-[#111317] dark:text-[#F0F0EC]"
              />
            </div>
          </div>

          <div>
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#62625C] dark:text-[#A1A19A]">
              <Link2 className="h-3.5 w-3.5" />
              Depende de (debe completarse antes)
            </span>
            {otherTasks.length === 0 ? (
              <p className="mt-1.5 text-xs text-[#62625C] dark:text-[#96968E]">
                Aún no hay otras tareas para vincular como requisito.
              </p>
            ) : (
              <div className="mt-2 max-h-40 space-y-1.5 overflow-y-auto rounded-md border border-[#E4E4E0] p-2.5 dark:border-[#30343B] dark:bg-[#111317]">
                {otherTasks.map((cand) => {
                  const checked = draft.dependsOn.includes(cand.id);
                  return (
                    <label
                      key={cand.id}
                      className="flex cursor-pointer items-center gap-2.5 rounded px-2 py-1 text-sm hover:bg-[#F5F5F3] dark:hover:bg-[#1E2126]"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleDependency(cand.id)}
                        className="h-4 w-4 rounded border-[#CFCFC8] text-[#1D3E78] focus:ring-[#1D3E78]"
                      />
                      <span className="truncate text-[#141413] dark:text-[#F0F0EC]">{cand.title}</span>
                      <span className="ml-auto shrink-0 text-[11px] text-[#62625C] dark:text-[#96968E]">
                        {cand.status === 'completada' ? 'Hecha' : cand.level}
                      </span>
                    </label>
                  );
                })}
              </div>
            )}
          </div>

          <div>
            <label htmlFor="task-notes" className="block text-xs font-medium text-[#62625C] dark:text-[#A1A19A]">
              Notas y posibles desvíos creativos
            </label>
            <textarea
              id="task-notes"
              rows={2}
              value={draft.notes}
              onChange={(e) => setDraft({ ...draft, notes: e.target.value })}
              placeholder="Ideas abiertas, materiales alternativos, comentarios de tutoría…"
              className="mt-1.5 w-full rounded-md border border-[#E4E4E0] bg-white px-3 py-2 text-sm text-[#141413] focus:border-[#1D3E78] focus:outline-none dark:border-[#30343B] dark:bg-[#111317] dark:text-[#F0F0EC]"
            />
          </div>

          <div className="mt-auto flex items-center justify-between border-t border-[#E4E4E0] pt-4 dark:border-[#282B30]">
            {!isNew ? (
              <button
                type="button"
                onClick={() => onDelete(draft)}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-3 py-2 text-sm font-medium text-[#9E2A2B] transition-colors hover:bg-[#FAEEEE] focus-visible:outline-2 focus-visible:outline-[#9E2A2B] dark:text-[#E47777] dark:hover:bg-[#3A2022]"
              >
                <Trash2 className="h-4 w-4" />
                <span>Eliminar</span>
              </button>
            ) : (
              <span />
            )}
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="whitespace-nowrap rounded-md border border-[#E4E4E0] bg-white px-4 py-2 text-sm font-medium text-[#141413] transition-colors hover:bg-[#F5F5F3] dark:border-[#30343B] dark:bg-[#111317] dark:text-[#F0F0EC] dark:hover:bg-[#22252B]"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="whitespace-nowrap rounded-md bg-[#1D3E78] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#16305E] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D3E78]"
              >
                {isNew ? 'Agregar' : 'Guardar cambios'}
              </button>
            </div>
          </div>
        </form>
      </aside>
    </div>
  );
}
