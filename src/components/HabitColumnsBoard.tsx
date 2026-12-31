import { useRef, useState } from 'react';
import {
  Check,
  CloudUpload,
  ExternalLink,
  GripVertical,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import {
  HABIT_COLUMN_META,
  HABIT_COLUMN_ORDER,
  HabitColumnKey,
  HabitColumnsState,
  countAllBoardHabitsProgress,
  countHabitProgress,
} from '../utils/habitColumns';
import { PriorityHabit } from '../utils/habitsAndExport';
import { isValidGoogleSheetUrl } from '../utils/sheetsSync';

interface HabitColumnsBoardProps {
  priorityHabits: PriorityHabit[];
  columns: HabitColumnsState;
  onTogglePriority: (id: string) => void;
  onUpdatePriorityText: (id: string, text: string) => void;
  onAddPriority: (text: string) => void;
  onDeletePriority: (id: string) => void;
  onReorderPriority?: (draggedId: string, targetId: string) => void;
  sheetsConfigured?: boolean;
  sheetsUrl?: string;
  isRefreshingPriorityFromSheets?: boolean;
  isSavingPriorityToSheets?: boolean;
  onRefreshPriorityFromSheets?: () => void;
  onSavePriorityToSheets?: () => void;
  onToggleColumnItem: (columnKey: HabitColumnKey, id: string) => void;
  onUpdateColumnItemText: (
    columnKey: HabitColumnKey,
    id: string,
    text: string
  ) => void;
  onAddColumnItem: (columnKey: HabitColumnKey, text: string) => void;
  onDeleteColumnItem: (columnKey: HabitColumnKey, id: string) => void;
  onResetAllChecks: () => void;
}

interface EditableHabitRowProps {
  id: string;
  text: string;
  done: boolean;
  onToggle: () => void;
  onSaveText: (nextText: string) => void;
  onDelete: () => void;
  compact?: boolean;
  draggablePriority?: boolean;
  isDragging?: boolean;
  isDragOver?: boolean;
  onDragStart?: (e: React.DragEvent<HTMLDivElement>) => void;
  onDragOver?: (e: React.DragEvent<HTMLDivElement>) => void;
  onDrop?: (e: React.DragEvent<HTMLDivElement>) => void;
  onDragEnd?: () => void;
  onHandlePointerDown?: (e: React.PointerEvent<HTMLButtonElement>) => void;
  onHandleKeyDown?: (e: React.KeyboardEvent<HTMLButtonElement>) => void;
}

function EditableHabitRow({
  id,
  text,
  done,
  onToggle,
  onSaveText,
  onDelete,
  compact = false,
  draggablePriority = false,
  isDragging = false,
  isDragOver = false,
  onDragStart,
  onDragOver,
  onDrop,
  onDragEnd,
  onHandlePointerDown,
  onHandleKeyDown,
}: EditableHabitRowProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(text);

  const commit = () => {
    const trimmed = draft.trim();
    if (trimmed && trimmed !== text) {
      onSaveText(trimmed);
    } else {
      setDraft(text);
    }
    setEditing(false);
  };

  if (editing) {
    return (
      <div className="flex items-center gap-1.5 rounded-xl bg-white border border-[#6B8E78] px-2.5 py-1.5">
        <input
          type="text"
          value={draft}
          autoFocus
          aria-label="Editar hábito"
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              commit();
            } else if (e.key === 'Escape') {
              setDraft(text);
              setEditing(false);
            }
          }}
          className="flex-1 min-w-0 bg-transparent text-xs text-[#2D312E] focus:outline-none py-0.5"
        />
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => {
            setDraft(text);
            setEditing(false);
          }}
          aria-label="Cancelar edición"
          className="p-1 rounded-full text-[#757C77] hover:bg-black/5 cursor-pointer"
        >
          <X className="w-3 h-3" aria-hidden="true" />
        </button>
      </div>
    );
  }

  return (
    <div
      data-priority-habit-card={draggablePriority ? id : undefined}
      draggable={draggablePriority}
      onDragStart={draggablePriority ? onDragStart : undefined}
      onDragOver={draggablePriority ? onDragOver : undefined}
      onDrop={draggablePriority ? onDrop : undefined}
      onDragEnd={draggablePriority ? onDragEnd : undefined}
      className={`group relative flex items-start gap-2 rounded-xl border transition-all ${
        compact ? 'px-2.5 py-2' : 'px-2.5 py-2.5'
      } ${
        isDragging ? 'opacity-45 scale-[0.98]' : ''
      } ${
        isDragOver
          ? 'bg-[#ECF2EE] border-[#6B8E78] ring-2 ring-[#6B8E78]/40'
          : done
            ? 'bg-[#F5F8F6] border-[#DDE5DF]'
            : 'bg-[#FAF8F4] border-[#EDE9DF] hover:border-[#D6D0C4]'
      }`}
    >
      {draggablePriority ? (
        <button
          type="button"
          data-testid={`priority-drag-handle-${id}`}
          title="Arrastra para reordenar (o usa flechas)"
          aria-label={`Reordenar "${text}"`}
          onPointerDown={onHandlePointerDown}
          onKeyDown={onHandleKeyDown}
          onClick={(e) => e.stopPropagation()}
          className="mt-0.5 -ml-0.5 p-0.5 rounded-md text-[#A39E93] hover:text-[#587864] hover:bg-black/5 cursor-grab active:cursor-grabbing touch-none shrink-0"
        >
          <GripVertical className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      ) : null}

      <button
        type="button"
        aria-pressed={done}
        onDragStart={(e) => e.stopPropagation()}
        onClick={onToggle}
        className="flex items-start gap-2 flex-1 min-w-0 text-left cursor-pointer"
      >
        <span
          className={`mt-0.5 w-4 h-4 rounded-full border flex items-center justify-center shrink-0 transition-colors ${
            done
              ? 'bg-[#6B8E78] border-[#6B8E78] text-white'
              : 'bg-white border-[#CFCAC0]'
          }`}
        >
          {done ? <Check className="w-2.5 h-2.5" strokeWidth={2.75} /> : null}
        </span>
        <span
          className={`text-xs leading-snug break-words flex-1 min-w-0 ${
            done ? 'line-through text-[#757C77]' : 'text-[#2D312E]'
          }`}
        >
          {text}
        </span>
      </button>

      <div
        onDragStart={(e) => e.stopPropagation()}
        className={`flex items-center gap-0.5 shrink-0 sm:absolute sm:right-1.5 sm:top-1.5 sm:rounded-full sm:border sm:border-[#E2DDD2] sm:px-1 sm:py-0.5 sm:shadow-xs sm:transition-opacity sm:opacity-0 sm:pointer-events-none sm:group-hover:opacity-100 sm:group-hover:pointer-events-auto sm:focus-within:opacity-100 sm:focus-within:pointer-events-auto ${
          done ? 'sm:bg-[#F5F8F6]' : 'sm:bg-[#FAF8F4]'
        }`}
      >
        <button
          type="button"
          aria-label={`Editar ${text}`}
          onClick={() => {
            setDraft(text);
            setEditing(true);
          }}
          className="p-1 rounded-full text-[#757C77] hover:text-[#2D312E] hover:bg-black/5 cursor-pointer"
        >
          <Pencil className="w-3 h-3" aria-hidden="true" />
        </button>
        <button
          type="button"
          aria-label={`Eliminar ${text}`}
          onClick={onDelete}
          className="p-1 rounded-full text-[#757C77] hover:text-[#B4533C] hover:bg-black/5 cursor-pointer"
        >
          <Trash2 className="w-3 h-3" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

export function HabitColumnsBoard({
  priorityHabits,
  columns,
  onTogglePriority,
  onUpdatePriorityText,
  onAddPriority,
  onDeletePriority,
  onReorderPriority,
  sheetsConfigured = false,
  sheetsUrl = '',
  isRefreshingPriorityFromSheets = false,
  isSavingPriorityToSheets = false,
  onRefreshPriorityFromSheets,
  onSavePriorityToSheets,
  onToggleColumnItem,
  onUpdateColumnItemText,
  onAddColumnItem,
  onDeleteColumnItem,
  onResetAllChecks,
}: HabitColumnsBoardProps) {
  const [newPriorityText, setNewPriorityText] = useState('');
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);
  const pointerDragRef = useRef<{ draggedId: string; lastOverId: string | null } | null>(null);
  const [columnDrafts, setColumnDrafts] = useState<Record<HabitColumnKey, string>>({
    cuerpo: '',
    orden: '',
    efectividad: '',
    snca: '',
    hobbies: '',
  });

  const priorityProgress = countHabitProgress(priorityHabits);
  const totalProgress = countAllBoardHabitsProgress(priorityHabits, columns);

  const handleAddPriority = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newPriorityText.trim();
    if (!trimmed) return;
    onAddPriority(trimmed);
    setNewPriorityText('');
  };

  const handleAddColumnItem = (e: React.FormEvent, key: HabitColumnKey) => {
    e.preventDefault();
    const trimmed = columnDrafts[key].trim();
    if (!trimmed) return;
    onAddColumnItem(key, trimmed);
    setColumnDrafts((prev) => ({ ...prev, [key]: '' }));
  };

  const handlePriorityPointerDown = (e: React.PointerEvent<HTMLButtonElement>, id: string) => {
    if (!onReorderPriority || e.pointerType === 'mouse') return;
    e.preventDefault();
    pointerDragRef.current = { draggedId: id, lastOverId: null };
    setDraggingId(id);
    setDragOverId(null);

    const onMove = (moveEvent: PointerEvent) => {
      if (!pointerDragRef.current) return;
      const el = document.elementFromPoint(moveEvent.clientX, moveEvent.clientY);
      const card = el?.closest('[data-priority-habit-card]') as HTMLElement | null;
      const targetId = card?.getAttribute('data-priority-habit-card') || null;
      if (targetId && targetId !== pointerDragRef.current.draggedId) {
        pointerDragRef.current.lastOverId = targetId;
        setDragOverId(targetId);
      } else {
        pointerDragRef.current.lastOverId = null;
        setDragOverId(null);
      }
    };

    const onUp = () => {
      const state = pointerDragRef.current;
      pointerDragRef.current = null;
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      setDraggingId(null);
      setDragOverId(null);
      if (state?.lastOverId && state.lastOverId !== state.draggedId) {
        onReorderPriority(state.draggedId, state.lastOverId);
      }
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  const handlePriorityHandleKeyDown = (
    e: React.KeyboardEvent<HTMLButtonElement>,
    id: string,
    index: number
  ) => {
    if (!onReorderPriority) return;
    if ((e.key === 'ArrowUp' || e.key === 'ArrowLeft') && index > 0) {
      e.preventDefault();
      onReorderPriority(id, priorityHabits[index - 1].id);
    } else if (
      (e.key === 'ArrowDown' || e.key === 'ArrowRight') &&
      index < priorityHabits.length - 1
    ) {
      e.preventDefault();
      onReorderPriority(id, priorityHabits[index + 1].id);
    }
  };

  return (
    <section
      data-testid="habit-columns-board"
      aria-label="Tablero de hábitos"
      className="space-y-4"
    >
      {/* Top full-width section: Prioritarios */}
      <div
        data-testid="habit-priority-section"
        className="rounded-[24px] bg-white border border-[#E7E3DA] p-4 sm:p-5 shadow-[0_6px_24px_rgba(45,49,46,0.04)] space-y-3.5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="w-8 h-8 rounded-full bg-[#ECF2EE] border border-[#C9D9CE] flex items-center justify-center text-[#2F4A39] shrink-0">
              <Star className="w-4 h-4" aria-hidden="true" />
            </span>
            <div>
              <h2 className="font-display text-xl font-semibold tracking-tight text-[#2D312E] leading-tight">
                Prioritarios
              </h2>
              <p className="text-xs text-[#656C67]">
                {onReorderPriority
                  ? 'Arrastra para ordenar · respaldados en «Habitos_Prioritarios» de Sheets.'
                  : 'Sincronizados con tu barra superior, el widget flotante y tus rachas.'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 min-w-0">
            {sheetsConfigured && isValidGoogleSheetUrl(sheetsUrl) ? (
              <a
                href={sheetsUrl}
                target="_blank"
                rel="noopener noreferrer"
                data-testid="priority-open-sheets-link"
                className="min-h-[30px] inline-flex items-center gap-1 rounded-full border border-[#C9D9CE] bg-[#ECF2EE] hover:bg-[#DFEBE3] px-2.5 text-[11px] font-medium text-[#2F4A39] whitespace-nowrap"
              >
                <ExternalLink className="w-3 h-3" aria-hidden="true" />
                <span>Sheets</span>
              </a>
            ) : null}
            {sheetsConfigured && onRefreshPriorityFromSheets ? (
              <button
                type="button"
                data-testid="priority-refresh-sheets-btn"
                disabled={isRefreshingPriorityFromSheets || isSavingPriorityToSheets}
                onClick={onRefreshPriorityFromSheets}
                className="min-h-[30px] inline-flex items-center gap-1 rounded-full border border-[#E2DDD2] bg-white hover:bg-[#FAF8F4] disabled:opacity-50 px-2.5 text-[11px] font-medium text-[#4B514D] transition-colors cursor-pointer whitespace-nowrap"
              >
                <RefreshCw
                  className={`w-3 h-3 ${isRefreshingPriorityFromSheets ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                <span>Actualizar</span>
              </button>
            ) : null}
            {sheetsConfigured && onSavePriorityToSheets ? (
              <button
                type="button"
                data-testid="priority-save-sheets-btn"
                disabled={isRefreshingPriorityFromSheets || isSavingPriorityToSheets}
                onClick={onSavePriorityToSheets}
                className="min-h-[30px] inline-flex items-center gap-1 rounded-full border border-[#C9D9CE] bg-[#ECF2EE] hover:bg-[#DFEBE3] disabled:opacity-50 px-2.5 text-[11px] font-medium text-[#2F4A39] transition-colors cursor-pointer whitespace-nowrap"
              >
                <CloudUpload className="w-3 h-3" aria-hidden="true" />
                <span>{isSavingPriorityToSheets ? 'Guardando...' : 'Respaldar'}</span>
              </button>
            ) : null}
            <span
              data-testid="habit-board-total-progress"
              className="rounded-full bg-[#FAF8F4] border border-[#E2DDD2] px-2.5 py-1 font-mono tabular-nums text-[11px] font-medium text-[#4B514D] whitespace-nowrap"
            >
              Total {totalProgress.done}/{totalProgress.total}
            </span>
            <span className="rounded-full bg-[#ECF2EE] border border-[#C9D9CE] px-2.5 py-1 font-mono tabular-nums text-[11px] font-semibold text-[#2F4A39] whitespace-nowrap">
              {priorityProgress.done}/{priorityProgress.total}
            </span>
            {totalProgress.done > 0 ? (
              <button
                type="button"
                data-testid="habit-board-reset-btn"
                onClick={onResetAllChecks}
                className="min-h-[30px] inline-flex items-center gap-1 rounded-full bg-[#FAF8F4] border border-[#E2DDD2] hover:bg-[#EFECE4] px-2.5 text-[11px] font-medium text-[#4B514D] transition-colors cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-3 h-3" aria-hidden="true" />
                <span>Reiniciar checks</span>
              </button>
            ) : null}
          </div>
        </div>

        {priorityHabits.length > 0 ? (
          <div
            data-testid="priority-habits-grid"
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2"
          >
            {priorityHabits.map((habit, index) => (
              <EditableHabitRow
                key={habit.id}
                id={habit.id}
                text={habit.text}
                done={habit.done}
                draggablePriority={Boolean(onReorderPriority)}
                isDragging={draggingId === habit.id}
                isDragOver={
                  dragOverId === habit.id && draggingId !== null && draggingId !== habit.id
                }
                onDragStart={(e) => {
                  setDraggingId(habit.id);
                  e.dataTransfer.effectAllowed = 'move';
                  e.dataTransfer.setData('text/plain', habit.id);
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  e.dataTransfer.dropEffect = 'move';
                  if (dragOverId !== habit.id) {
                    setDragOverId(habit.id);
                  }
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  const sourceId =
                    e.dataTransfer.getData('text/plain') || draggingId;
                  setDraggingId(null);
                  setDragOverId(null);
                  if (sourceId && sourceId !== habit.id) {
                    onReorderPriority?.(sourceId, habit.id);
                  }
                }}
                onDragEnd={() => {
                  setDraggingId(null);
                  setDragOverId(null);
                }}
                onHandlePointerDown={(e) => handlePriorityPointerDown(e, habit.id)}
                onHandleKeyDown={(e) => handlePriorityHandleKeyDown(e, habit.id, index)}
                onToggle={() => onTogglePriority(habit.id)}
                onSaveText={(nextText) => onUpdatePriorityText(habit.id, nextText)}
                onDelete={() => onDeletePriority(habit.id)}
              />
            ))}
          </div>
        ) : (
          <p className="text-xs text-[#757C77] py-2">
            Aún no tienes hábitos prioritarios. Agrega el primero abajo.
          </p>
        )}

        <form onSubmit={handleAddPriority} className="flex items-center gap-2 pt-1">
          <input
            type="text"
            data-testid="habit-priority-add-input"
            value={newPriorityText}
            onChange={(e) => setNewPriorityText(e.target.value)}
            placeholder="Agregar hábito prioritario..."
            className="flex-1 min-w-0 rounded-xl bg-[#FAF8F4] border border-[#E2DDD2] px-3 py-2 text-xs text-[#2D312E] placeholder:text-[#8A8F8B] focus:outline-none focus:border-[#6B8E78]"
          />
          <button
            type="submit"
            data-testid="habit-priority-add-btn"
            disabled={!newPriorityText.trim()}
            className="min-h-[34px] inline-flex items-center gap-1 rounded-full bg-[#6B8E78] hover:bg-[#587864] disabled:opacity-40 text-white px-3.5 text-xs font-medium transition-colors cursor-pointer shrink-0 whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Agregar</span>
          </button>
        </form>
      </div>

      {/* 5 columns below: Cuerpo, Orden, Efectividad, SNCA, Hobbies */}
      <div
        data-testid="habit-five-columns"
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5 items-start"
      >
        {HABIT_COLUMN_ORDER.map((columnKey) => {
          const meta = HABIT_COLUMN_META[columnKey];
          const items = columns[columnKey];
          const progress = countHabitProgress(items);
          const allDone = progress.total > 0 && progress.done === progress.total;

          return (
            <div
              key={columnKey}
              data-testid={`habit-column-${columnKey}`}
              className="rounded-[22px] bg-white border border-[#E7E3DA] p-3.5 shadow-[0_4px_18px_rgba(45,49,46,0.03)] flex flex-col gap-2.5"
            >
              {/* Column header pill */}
              <div
                className={`flex items-center justify-between gap-2 rounded-2xl border px-3 py-2 ${meta.headerTint}`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    aria-hidden="true"
                    className={`w-2 h-2 rounded-full shrink-0 ${meta.dotColor}`}
                  />
                  <h3
                    className={`text-[13px] font-semibold truncate ${meta.badgeClasses}`}
                  >
                    {meta.label}
                  </h3>
                </div>
                <span
                  data-testid={`habit-column-count-${columnKey}`}
                  className={`font-mono tabular-nums text-[11px] font-semibold shrink-0 whitespace-nowrap inline-flex items-center gap-0.5 ${meta.badgeClasses}`}
                >
                  {allDone ? (
                    <Check className="w-3 h-3" strokeWidth={2.5} aria-hidden="true" />
                  ) : null}
                  <span>
                    {progress.done}/{progress.total}
                  </span>
                </span>
              </div>

              {/* Column items */}
              <div className="space-y-1.5 min-h-[52px]">
                {items.length > 0 ? (
                  items.map((item) => (
                    <EditableHabitRow
                      key={item.id}
                      id={item.id}
                      text={item.text}
                      done={item.done}
                      compact
                      onToggle={() => onToggleColumnItem(columnKey, item.id)}
                      onSaveText={(nextText) =>
                        onUpdateColumnItemText(columnKey, item.id, nextText)
                      }
                      onDelete={() => onDeleteColumnItem(columnKey, item.id)}
                    />
                  ))
                ) : (
                  <p className="text-[11px] text-[#8A8F8B] px-1 py-2 leading-snug">
                    Sin hábitos todavía.
                  </p>
                )}
              </div>

              {/* Inline quick-add */}
              <form
                onSubmit={(e) => handleAddColumnItem(e, columnKey)}
                className="flex items-center gap-1.5 pt-1 border-t border-[#F0ECE3]"
              >
                <input
                  type="text"
                  data-testid={`habit-column-input-${columnKey}`}
                  value={columnDrafts[columnKey]}
                  onChange={(e) =>
                    setColumnDrafts((prev) => ({
                      ...prev,
                      [columnKey]: e.target.value,
                    }))
                  }
                  placeholder={meta.placeholder}
                  aria-label={`Agregar hábito en ${meta.label}`}
                  className="flex-1 min-w-0 rounded-xl bg-[#FAF8F4] border border-[#E2DDD2] px-2.5 py-1.5 text-xs text-[#2D312E] placeholder:text-[#8A8F8B] focus:outline-none focus:border-[#6B8E78]"
                />
                <button
                  type="submit"
                  data-testid={`habit-column-add-${columnKey}`}
                  disabled={!columnDrafts[columnKey].trim()}
                  aria-label={`Añadir a ${meta.label}`}
                  className="w-8 h-8 rounded-full bg-[#6B8E78] hover:bg-[#587864] disabled:opacity-35 text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </form>
            </div>
          );
        })}
      </div>
    </section>
  );
}
