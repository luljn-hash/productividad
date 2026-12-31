import { FormEvent, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  GripVertical,
  Link2,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import {
  GROWTH_AREA_STATUS_META,
  GROWTH_AREA_STATUS_ORDER,
  GrowthAreaColumn,
  GrowthAreaStatus,
  countGrowthAreasByStatus,
  cycleGrowthAreaStatus,
} from '../utils/growthAreas';
import {
  HABIT_COLUMN_META,
  HABIT_COLUMN_ORDER,
  HabitColumnKey,
  HabitColumnsState,
} from '../utils/habitColumns';
import { HourlyHabit, PriorityHabit } from '../utils/habitsAndExport';

export type HabitOptionGroup = 'fundamental' | 'hourly' | 'column';

interface HabitOption {
  id: string;
  text: string;
  done: boolean;
  group: HabitOptionGroup;
  groupLabel: string;
  columnKey?: HabitColumnKey;
  timeHHMM?: string;
}

interface GrowthAreasPanelProps {
  columns: GrowthAreaColumn[];
  priorityHabits: PriorityHabit[];
  hourlyHabits: HourlyHabit[];
  habitColumns: HabitColumnsState;
  onAddColumn: (title: string, status: GrowthAreaStatus) => void;
  onUpdateColumn: (
    columnId: string,
    patch: { title?: string; status?: GrowthAreaStatus }
  ) => void;
  onMoveColumn: (columnId: string, direction: -1 | 1) => void;
  onRemoveColumn: (columnId: string) => void;
  onToggleLinkedHabit: (columnId: string, habitId: string) => void;
  onMoveLinkedHabit?: (
    fromColumnId: string,
    toColumnId: string,
    habitId: string
  ) => void;
  onAddItem: (
    columnId: string,
    input: { text: string; status: GrowthAreaStatus; note?: string }
  ) => void;
  onUpdateItem: (
    columnId: string,
    itemId: string,
    patch: { text?: string; status?: GrowthAreaStatus; note?: string }
  ) => void;
  onRemoveItem: (columnId: string, itemId: string) => void;
  onToggleHabitDone: (
    option: { id: string; group: HabitOptionGroup; columnKey?: HabitColumnKey }
  ) => void;
}

export function GrowthAreasPanel({
  columns,
  priorityHabits,
  hourlyHabits,
  habitColumns,
  onAddColumn,
  onUpdateColumn,
  onMoveColumn,
  onRemoveColumn,
  onToggleLinkedHabit,
  onMoveLinkedHabit,
  onAddItem,
  onUpdateItem,
  onRemoveItem,
  onToggleHabitDone,
}: GrowthAreasPanelProps) {
  const dragHabitRef = useRef<{ fromColId: string; habitId: string } | null>(null);
  const [draggingHabit, setDraggingHabit] = useState<{
    fromColId: string;
    habitId: string;
  } | null>(null);
  const [dragOverColId, setDragOverColId] = useState<string | null>(null);

  const [statusFilter, setStatusFilter] = useState<'all' | GrowthAreaStatus>('all');
  const [addingColumn, setAddingColumn] = useState(false);
  const [newColTitle, setNewColTitle] = useState('');
  const [newColStatus, setNewColStatus] =
    useState<GrowthAreaStatus>('por_empezar');

  const [openHabitPickerColId, setOpenHabitPickerColId] = useState<string | null>(
    null
  );
  const [habitSearch, setHabitSearch] = useState('');

  const [itemDrafts, setItemDrafts] = useState<Record<string, string>>({});
  const [itemDraftStatuses, setItemDraftStatuses] = useState<
    Record<string, GrowthAreaStatus>
  >({});

  const [editingItem, setEditingItem] = useState<{
    colId: string;
    itemId: string;
    text: string;
    note: string;
    status: GrowthAreaStatus;
  } | null>(null);

  const allHabitOptions = useMemo<HabitOption[]>(() => {
    const out: HabitOption[] = [];
    for (const h of priorityHabits) {
      if (!h.text.trim()) continue;
      out.push({
        id: h.id,
        text: h.text,
        done: h.done,
        group: 'fundamental',
        groupLabel: 'Fundamentales',
      });
    }
    for (const h of hourlyHabits) {
      if (!h.text.trim()) continue;
      out.push({
        id: h.id,
        text: h.text,
        done: h.done,
        group: 'hourly',
        groupLabel: 'Por hora',
        timeHHMM: h.timeHHMM,
      });
    }
    for (const colKey of HABIT_COLUMN_ORDER) {
      const meta = HABIT_COLUMN_META[colKey];
      for (const h of habitColumns[colKey] ?? []) {
        if (!h.text.trim()) continue;
        out.push({
          id: h.id,
          text: h.text,
          done: h.done,
          group: 'column',
          groupLabel: `Tablero · ${meta.label}`,
          columnKey: colKey,
        });
      }
    }
    return out;
  }, [priorityHabits, hourlyHabits, habitColumns]);

  const habitById = useMemo(() => {
    const map = new Map<string, HabitOption>();
    for (const opt of allHabitOptions) {
      map.set(opt.id, opt);
    }
    return map;
  }, [allHabitOptions]);

  const assignedHabitIds = useMemo(() => {
    const set = new Set<string>();
    for (const col of columns) {
      for (const hid of col.linkedHabitIds) {
        set.add(hid);
      }
    }
    return set;
  }, [columns]);

  const unassignedHabitOptions = useMemo(
    () => allHabitOptions.filter((opt) => !assignedHabitIds.has(opt.id)),
    [allHabitOptions, assignedHabitIds]
  );

  const filteredHabitOptions = useMemo(() => {
    const q = habitSearch.trim().toLowerCase();
    if (!q) return unassignedHabitOptions;
    return unassignedHabitOptions.filter(
      (opt) =>
        opt.text.toLowerCase().includes(q) ||
        opt.groupLabel.toLowerCase().includes(q)
    );
  }, [unassignedHabitOptions, habitSearch]);

  const statusCounts = useMemo(
    () => countGrowthAreasByStatus(columns),
    [columns]
  );

  const visibleColumns = useMemo(
    () =>
      statusFilter === 'all'
        ? columns
        : columns.filter((col) => col.status === statusFilter),
    [columns, statusFilter]
  );

  const handleCreateColumn = (e: FormEvent) => {
    e.preventDefault();
    const title = newColTitle.trim();
    if (!title) return;
    onAddColumn(title, newColStatus);
    setNewColTitle('');
    setNewColStatus('por_empezar');
    setAddingColumn(false);
  };

  const handleAddItemSubmit = (e: FormEvent, colId: string) => {
    e.preventDefault();
    const draft = (itemDrafts[colId] ?? '').trim();
    if (!draft) return;
    const colStatus = columns.find((c) => c.id === colId)?.status ?? 'por_empezar';
    onAddItem(colId, {
      text: draft,
      status: itemDraftStatuses[colId] ?? colStatus,
    });
    setItemDrafts((prev) => ({ ...prev, [colId]: '' }));
  };

  const handleSaveItemEdit = (e: FormEvent) => {
    e.preventDefault();
    if (!editingItem || !editingItem.text.trim()) return;
    onUpdateItem(editingItem.colId, editingItem.itemId, {
      text: editingItem.text.trim(),
      note: editingItem.note,
      status: editingItem.status,
    });
    setEditingItem(null);
  };

  return (
    <section
      aria-label="Áreas para mejorar"
      data-testid="growth-areas-panel"
      className="min-w-0 max-w-full overflow-hidden bg-white rounded-3xl border border-[#E7E3DA] p-3.5 sm:p-6 shadow-[0_4px_24px_rgba(45,49,46,0.04)] animate-gentle-in space-y-3.5 sm:space-y-5"
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-2.5 sm:gap-3">
        <div className="space-y-0.5 sm:space-y-1 min-w-0">
          <p className="text-[11px] sm:text-xs font-medium text-[#6B8E78] tracking-wide">
            Crecimiento continuo · {columns.length}{' '}
            {columns.length === 1 ? 'columna' : 'columnas'}
          </p>
          <h1
            className="font-display text-xl sm:text-[28px] font-medium text-[#2D312E] leading-tight"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            🌱 Áreas
          </h1>
          <p className="hidden sm:block text-xs sm:text-sm text-[#656C67]">
            Cada hábito se asigna a una sola área y no vuelve a salir al repartirlos. Puedes arrastrarlo a otra área cuando quieras.
          </p>
        </div>

        <button
          type="button"
          data-testid="areas-add-column-toggle"
          onClick={() => setAddingColumn((prev) => !prev)}
          className="min-h-[36px] sm:min-h-[38px] inline-flex items-center justify-center gap-1.5 rounded-full bg-[#6B8E78] hover:bg-[#587864] text-white px-3 sm:px-4 text-xs sm:text-sm font-medium cursor-pointer shrink-0 whitespace-nowrap"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          <span>Nueva área</span>
        </button>
      </div>

      {/* Inline new area creator */}
      {addingColumn ? (
        <form
          onSubmit={handleCreateColumn}
          data-testid="areas-add-column-form"
          className="rounded-2xl bg-[#FAF8F4] border border-[#E2DDD2] p-3.5 flex flex-wrap items-center gap-2.5"
        >
          <input
            type="text"
            autoFocus
            data-testid="areas-new-column-input"
            value={newColTitle}
            onChange={(e) => setNewColTitle(e.target.value)}
            placeholder="Nombre de la nueva área (ej. Finanzas, Arte, Descanso)..."
            className="flex-1 min-w-[200px] min-h-[36px] rounded-xl border border-[#DFD8C8] bg-white px-3 text-xs sm:text-sm text-[#2D312E] placeholder:text-[#A39E93] focus:outline-none focus:border-[#6B8E78]"
          />
          <div
            role="group"
            aria-label="Estado inicial de la nueva área"
            className="flex flex-wrap items-center gap-1"
          >
            {GROWTH_AREA_STATUS_ORDER.map((statusKey) => {
              const meta = GROWTH_AREA_STATUS_META[statusKey];
              const active = newColStatus === statusKey;
              return (
                <button
                  key={statusKey}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setNewColStatus(statusKey)}
                  className={`min-h-[30px] inline-flex items-center gap-1.5 rounded-full border px-2.5 text-[11px] font-medium cursor-pointer transition-all ${
                    active
                      ? `${meta.badgeClasses} ring-2 ring-offset-1 ${meta.activeRing}`
                      : 'border-[#DFD8C8] bg-white text-[#656C67] hover:text-[#2D312E]'
                  }`}
                >
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: meta.dotColor }}
                    aria-hidden="true"
                  />
                  <span>{meta.label}</span>
                </button>
              );
            })}
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="submit"
              disabled={!newColTitle.trim()}
              data-testid="areas-create-column-submit"
              className="min-h-[36px] rounded-full bg-[#6B8E78] hover:bg-[#587864] disabled:opacity-40 text-white px-3.5 text-xs font-medium cursor-pointer"
            >
              Crear
            </button>
            <button
              type="button"
              onClick={() => setAddingColumn(false)}
              className="min-h-[36px] rounded-full border border-[#DFD8C8] bg-white text-[#4B514D] px-3 text-xs cursor-pointer"
            >
              Cancelar
            </button>
          </div>
        </form>
      ) : null}

      {/* Status filter pills & color legend */}
      <div
        role="group"
        aria-label="Filtrar áreas por etiqueta"
        className="flex flex-nowrap sm:flex-wrap items-center gap-1.5 overflow-x-auto no-scrollbar -mx-1 px-1 pb-0.5"
      >
        <button
          type="button"
          aria-pressed={statusFilter === 'all'}
          onClick={() => setStatusFilter('all')}
          className={`shrink-0 whitespace-nowrap min-h-[32px] inline-flex items-center gap-1.5 rounded-full border px-3 text-xs font-medium cursor-pointer transition-colors ${
            statusFilter === 'all'
              ? 'bg-[#2D312E] border-[#2D312E] text-white'
              : 'bg-[#FAF8F4] border-[#E2DDD2] text-[#4B514D] hover:bg-[#EFECE4]'
          }`}
        >
          <span>Todas</span>
          <span className="font-mono tabular-nums text-[10.5px] opacity-80">
            {columns.length}
          </span>
        </button>

        {GROWTH_AREA_STATUS_ORDER.map((statusKey) => {
          const meta = GROWTH_AREA_STATUS_META[statusKey];
          const active = statusFilter === statusKey;
          return (
            <button
              key={statusKey}
              type="button"
              data-testid={`areas-filter-${statusKey}`}
              aria-pressed={active}
              onClick={() => setStatusFilter(active ? 'all' : statusKey)}
              className={`shrink-0 whitespace-nowrap min-h-[32px] inline-flex items-center gap-1.5 rounded-full border px-3 text-xs font-medium cursor-pointer transition-all ${
                active
                  ? `${meta.badgeClasses} ring-2 ring-offset-1 ${meta.activeRing}`
                  : 'bg-[#FAF8F4] border-[#E2DDD2] text-[#4B514D] hover:bg-[#EFECE4]'
              }`}
            >
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{ backgroundColor: meta.dotColor }}
                aria-hidden="true"
              />
              <span>{meta.pluralLabel}</span>
              <span className="font-mono tabular-nums text-[10.5px] opacity-80">
                {statusCounts[statusKey]}
              </span>
            </button>
          );
        })}
      </div>

      {/* Horizontally scrollable customizable columns */}
      {visibleColumns.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#DFD8C8] bg-[#FAF8F4] p-8 text-center space-y-1.5">
          <p className="text-sm font-medium text-[#4B514D]">
            No hay áreas con esta etiqueta todavía.
          </p>
          <button
            type="button"
            onClick={() => setStatusFilter('all')}
            className="text-xs font-medium text-[#466351] hover:underline cursor-pointer"
          >
            Ver todas las áreas
          </button>
        </div>
      ) : (
        <div
          data-testid="growth-areas-columns-grid"
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5 items-stretch"
        >
          {visibleColumns.map((col) => {
            const fullIdx = columns.findIndex((c) => c.id === col.id);
            const meta = GROWTH_AREA_STATUS_META[col.status];
            const linkedHabits = col.linkedHabitIds
              .map((id) => habitById.get(id))
              .filter((h): h is HabitOption => Boolean(h));
            const linkedDoneCount = linkedHabits.filter((h) => h.done).length;
            const isPickerOpen = openHabitPickerColId === col.id;
            const draftText = itemDrafts[col.id] ?? '';
            const draftStatus = itemDraftStatuses[col.id] ?? col.status;
            const isDropTarget =
              dragOverColId === col.id &&
              draggingHabit !== null &&
              draggingHabit.fromColId !== col.id;

            return (
              <article
                key={col.id}
                data-testid={`area-column-${col.id}`}
                onDragOver={(e) => {
                  if (!dragHabitRef.current || !onMoveLinkedHabit) return;
                  if (dragHabitRef.current.fromColId === col.id) return;
                  e.preventDefault();
                  e.dataTransfer.dropEffect = 'move';
                  if (dragOverColId !== col.id) {
                    setDragOverColId(col.id);
                  }
                }}
                onDragLeave={(e) => {
                  if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                    setDragOverColId((prev) => (prev === col.id ? null : prev));
                  }
                }}
                onDrop={(e) => {
                  if (!onMoveLinkedHabit) return;
                  let payload = dragHabitRef.current;
                  if (!payload) {
                    const raw = e.dataTransfer.getData('application/x-ancla-area-habit');
                    if (raw) {
                      try {
                        const parsed = JSON.parse(raw) as {
                          fromColId?: string;
                          habitId?: string;
                        };
                        if (parsed.fromColId && parsed.habitId) {
                          payload = {
                            fromColId: parsed.fromColId,
                            habitId: parsed.habitId,
                          };
                        }
                      } catch {
                        payload = null;
                      }
                    }
                  }
                  if (payload && payload.fromColId !== col.id) {
                    e.preventDefault();
                    onMoveLinkedHabit(payload.fromColId, col.id, payload.habitId);
                  }
                  dragHabitRef.current = null;
                  setDraggingHabit(null);
                  setDragOverColId(null);
                }}
                className={`min-w-0 rounded-2xl border overflow-hidden flex flex-col transition-all ${
                  isDropTarget
                    ? 'border-[#6B8E78] bg-[#EEF5F0] ring-2 ring-dashed ring-[#6B8E78]'
                    : 'border-[#E5E1D8] bg-[#FAF8F4]'
                }`}
              >
                {/* Status-colored top bar */}
                <div className={`h-1.5 w-full ${meta.accentBar}`} aria-hidden="true" />

                <div className="p-3.5 flex-1 flex flex-col gap-3">
                  {/* Column header: editable title + move/delete */}
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      aria-label={`Nombre del área ${col.title}`}
                      value={col.title}
                      onChange={(e) =>
                        onUpdateColumn(col.id, { title: e.target.value })
                      }
                      className="flex-1 min-w-0 bg-transparent text-sm font-semibold text-[#2D312E] focus:outline-none focus:bg-white focus:rounded-lg focus:px-1.5 py-0.5 transition-colors"
                    />
                    <div className="flex items-center gap-0.5 shrink-0">
                      <button
                        type="button"
                        disabled={fullIdx <= 0}
                        aria-label={`Mover ${col.title} a la izquierda`}
                        onClick={() => onMoveColumn(col.id, -1)}
                        className="p-1 rounded-full text-[#757C77] hover:text-[#2D312E] hover:bg-white disabled:opacity-25 cursor-pointer"
                      >
                        <ArrowLeft className="w-3 h-3" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        disabled={fullIdx >= columns.length - 1}
                        aria-label={`Mover ${col.title} a la derecha`}
                        onClick={() => onMoveColumn(col.id, 1)}
                        className="p-1 rounded-full text-[#757C77] hover:text-[#2D312E] hover:bg-white disabled:opacity-25 cursor-pointer"
                      >
                        <ArrowRight className="w-3 h-3" aria-hidden="true" />
                      </button>
                      {columns.length > 1 ? (
                        <button
                          type="button"
                          aria-label={`Eliminar área ${col.title}`}
                          onClick={() => onRemoveColumn(col.id)}
                          className="p-1 rounded-full text-[#8A8F8B] hover:text-[#9A422B] hover:bg-white cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" aria-hidden="true" />
                        </button>
                      ) : null}
                    </div>
                  </div>

                  {/* Status tag selector */}
                  <div
                    role="group"
                    aria-label={`Estado de ${col.title}`}
                    className="flex flex-wrap items-center gap-1"
                  >
                    {GROWTH_AREA_STATUS_ORDER.map((statusKey) => {
                      const sMeta = GROWTH_AREA_STATUS_META[statusKey];
                      const active = col.status === statusKey;
                      return (
                        <button
                          key={statusKey}
                          type="button"
                          title={sMeta.label}
                          aria-label={`Marcar ${col.title} como ${sMeta.label}`}
                          aria-pressed={active}
                          onClick={() =>
                            onUpdateColumn(col.id, { status: statusKey })
                          }
                          className={`min-h-[24px] inline-flex items-center gap-1 rounded-full border px-2 text-[10px] font-medium cursor-pointer transition-all ${
                            active
                              ? sMeta.badgeClasses
                              : 'border-transparent bg-white/70 text-[#757C77] hover:bg-white hover:text-[#2D312E]'
                          }`}
                        >
                          <span
                            className="w-2 h-2 rounded-full shrink-0"
                            style={{ backgroundColor: sMeta.dotColor }}
                            aria-hidden="true"
                          />
                          {active ? <span>{sMeta.label}</span> : null}
                        </button>
                      );
                    })}
                  </div>

                  {/* Linked habits section */}
                  <div className="rounded-xl bg-white border border-[#E7E3DA] p-2.5 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-[#4B514D]">
                        <Link2 className="w-3 h-3 text-[#6B8E78]" aria-hidden="true" />
                        <span>Hábitos ligados</span>
                        {linkedHabits.length > 0 ? (
                          <span className="font-mono tabular-nums text-[10px] font-normal text-[#757C77]">
                            {linkedDoneCount}/{linkedHabits.length}
                          </span>
                        ) : null}
                      </span>
                      <button
                        type="button"
                        data-testid={`area-link-habit-btn-${col.id}`}
                        aria-expanded={isPickerOpen}
                        onClick={() => {
                          setOpenHabitPickerColId((prev) =>
                            prev === col.id ? null : col.id
                          );
                          setHabitSearch('');
                        }}
                        className="inline-flex items-center gap-0.5 text-[10.5px] font-medium text-[#466351] hover:text-[#2D312E] cursor-pointer"
                      >
                        {isPickerOpen ? (
                          <>
                            <X className="w-3 h-3" aria-hidden="true" />
                            <span>Listo</span>
                          </>
                        ) : (
                          <>
                            <Plus className="w-3 h-3" aria-hidden="true" />
                            <span>Ligar</span>
                          </>
                        )}
                      </button>
                    </div>

                    {linkedHabits.length > 0 ? (
                      <ul className="space-y-1">
                        {linkedHabits.map((h) => {
                          const isBeingDragged =
                            draggingHabit?.habitId === h.id &&
                            draggingHabit.fromColId === col.id;
                          return (
                          <li
                            key={h.id}
                            draggable={Boolean(onMoveLinkedHabit)}
                            data-testid={`area-linked-habit-${col.id}-${h.id}`}
                            title={
                              onMoveLinkedHabit
                                ? 'Arrastra hacia otra área para mover este hábito'
                                : undefined
                            }
                            onDragStart={(e) => {
                              if (!onMoveLinkedHabit) return;
                              const payload = { fromColId: col.id, habitId: h.id };
                              dragHabitRef.current = payload;
                              setDraggingHabit(payload);
                              e.dataTransfer.effectAllowed = 'move';
                              e.dataTransfer.setData(
                                'application/x-ancla-area-habit',
                                JSON.stringify(payload)
                              );
                              e.dataTransfer.setData('text/plain', h.text);
                            }}
                            onDragEnd={() => {
                              dragHabitRef.current = null;
                              setDraggingHabit(null);
                              setDragOverColId(null);
                            }}
                            className={`flex items-start gap-1 rounded-lg bg-[#FAF8F4] border border-transparent hover:border-[#D6DFD8] px-1.5 py-1 text-[11px] transition-opacity ${
                              onMoveLinkedHabit
                                ? 'cursor-grab active:cursor-grabbing'
                                : ''
                            } ${isBeingDragged ? 'opacity-45' : ''}`}
                          >
                            {onMoveLinkedHabit ? (
                              <GripVertical
                                className="w-3 h-3 mt-0.5 text-[#9AA09B] shrink-0"
                                aria-hidden="true"
                              />
                            ) : null}
                            <button
                              type="button"
                              onClick={() =>
                                onToggleHabitDone({
                                  id: h.id,
                                  group: h.group,
                                  columnKey: h.columnKey,
                                })
                              }
                              aria-pressed={h.done}
                              aria-label={
                                h.done
                                  ? `Desmarcar hábito "${h.text}"`
                                  : `Completar hábito "${h.text}"`
                              }
                              className="mt-0.5 shrink-0 cursor-pointer"
                            >
                              <span
                                className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center ${
                                  h.done
                                    ? 'bg-[#6B8E78] border-[#6B8E78] text-white'
                                    : 'border-[#CFCAC0] bg-white'
                                }`}
                              >
                                {h.done ? (
                                  <Check className="w-2.5 h-2.5" strokeWidth={2.75} />
                                ) : null}
                              </span>
                            </button>
                            <span
                              className={`flex-1 min-w-0 leading-snug break-words ${
                                h.done
                                  ? 'line-through text-[#8A8F8B]'
                                  : 'text-[#2D312E]'
                              }`}
                            >
                              {h.text}
                            </span>
                            <button
                              type="button"
                              onClick={() => onToggleLinkedHabit(col.id, h.id)}
                              title="Desligar hábito (vuelve a estar disponible)"
                              aria-label={`Desligar "${h.text}" de ${col.title}`}
                              className="p-0.5 text-[#8A8F8B] hover:text-[#9A422B] cursor-pointer shrink-0"
                            >
                              <X className="w-2.5 h-2.5" aria-hidden="true" />
                            </button>
                          </li>
                          );
                        })}
                      </ul>
                    ) : !isPickerOpen ? (
                      <p className="text-[10.5px] text-[#8A8F8B]">
                        {isDropTarget
                          ? 'Suelta aquí para mover el hábito.'
                          : 'Sin hábitos ligados aún.'}
                      </p>
                    ) : null}

                    {isPickerOpen ? (
                      <div
                        data-testid={`area-habit-picker-${col.id}`}
                        className="space-y-1.5 pt-1 border-t border-[#EFECE4]"
                      >
                        <input
                          type="text"
                          value={habitSearch}
                          onChange={(e) => setHabitSearch(e.target.value)}
                          placeholder="Buscar hábito disponible..."
                          aria-label={`Buscar hábito para ligar a ${col.title}`}
                          className="w-full rounded-lg border border-[#E2DDD2] bg-[#FAF8F4] px-2 py-1 text-[11px] text-[#2D312E] placeholder:text-[#A39E93] focus:outline-none focus:border-[#6B8E78]"
                        />
                        <div className="max-h-[168px] overflow-y-auto space-y-1 pr-0.5">
                          {unassignedHabitOptions.length === 0 ? (
                            <p className="text-[10.5px] text-[#656C67] py-1">
                              Todos tus hábitos ya están repartidos. Arrastra uno desde otra área o quítalo con ×.
                            </p>
                          ) : filteredHabitOptions.length === 0 ? (
                            <p className="text-[10.5px] text-[#8A8F8B] py-1">
                              No se encontraron hábitos disponibles.
                            </p>
                          ) : (
                            filteredHabitOptions.map((opt) => (
                              <button
                                key={opt.id}
                                type="button"
                                onClick={() => onToggleLinkedHabit(col.id, opt.id)}
                                className="w-full text-left flex items-start gap-1.5 rounded-lg border px-2 py-1 text-[11px] bg-white border-[#EDE9DF] text-[#2D312E] hover:bg-[#ECF2EE] hover:border-[#B6CEBE] transition-colors cursor-pointer"
                              >
                                <Plus
                                  className="mt-0.5 w-3 h-3 text-[#6B8E78] shrink-0"
                                  aria-hidden="true"
                                />
                                <span className="flex-1 min-w-0 leading-snug break-words">
                                  {opt.text}
                                  <span className="block text-[9.5px] text-[#757C77]">
                                    {opt.groupLabel}
                                    {opt.timeHHMM ? ` · ${opt.timeHHMM}` : ''}
                                  </span>
                                </span>
                              </button>
                            ))
                          )}
                        </div>
                      </div>
                    ) : null}
                  </div>

                  {/* Customizable focus items inside column */}
                  <div className="flex-1 flex flex-col gap-2">
                    <span className="text-[10.5px] font-semibold text-[#656C67]">
                      Frentes y pasos ({col.items.length})
                    </span>

                    {col.items.length > 0 ? (
                      <ul className="space-y-1.5">
                        {col.items.map((item) => {
                          const itemMeta = GROWTH_AREA_STATUS_META[item.status];
                          const isEditingThis =
                            editingItem?.colId === col.id &&
                            editingItem.itemId === item.id;

                          if (isEditingThis) {
                            return (
                              <li
                                key={item.id}
                                className="rounded-xl bg-white border border-[#C9D9CE] p-2 space-y-1.5"
                              >
                                <form onSubmit={handleSaveItemEdit} className="space-y-1.5">
                                  <input
                                    type="text"
                                    autoFocus
                                    value={editingItem.text}
                                    onChange={(e) =>
                                      setEditingItem((prev) =>
                                        prev ? { ...prev, text: e.target.value } : null
                                      )
                                    }
                                    aria-label="Editar elemento del área"
                                    className="w-full rounded-lg border border-[#E2DDD2] px-2 py-1 text-xs text-[#2D312E] focus:outline-none focus:border-[#6B8E78]"
                                  />
                                  <input
                                    type="text"
                                    value={editingItem.note}
                                    onChange={(e) =>
                                      setEditingItem((prev) =>
                                        prev ? { ...prev, note: e.target.value } : null
                                      )
                                    }
                                    placeholder="Nota opcional..."
                                    aria-label="Editar nota"
                                    className="w-full rounded-lg border border-[#E2DDD2] px-2 py-1 text-[11px] text-[#4B514D] focus:outline-none focus:border-[#6B8E78]"
                                  />
                                  <div className="flex flex-wrap items-center gap-1">
                                    {GROWTH_AREA_STATUS_ORDER.map((sKey) => {
                                      const sm = GROWTH_AREA_STATUS_META[sKey];
                                      const active = editingItem.status === sKey;
                                      return (
                                        <button
                                          key={sKey}
                                          type="button"
                                          title={sm.label}
                                          aria-label={`Etiqueta ${sm.label}`}
                                          aria-pressed={active}
                                          onClick={() =>
                                            setEditingItem((prev) =>
                                              prev ? { ...prev, status: sKey } : null
                                            )
                                          }
                                          className={`w-5 h-5 rounded-full inline-flex items-center justify-center cursor-pointer ${
                                            active
                                              ? `ring-2 ring-offset-1 ${sm.activeRing}`
                                              : 'opacity-60 hover:opacity-100'
                                          }`}
                                        >
                                          <span
                                            className="w-3 h-3 rounded-full"
                                            style={{ backgroundColor: sm.dotColor }}
                                            aria-hidden="true"
                                          />
                                        </button>
                                      );
                                    })}
                                  </div>
                                  <div className="flex items-center gap-1">
                                    <button
                                      type="submit"
                                      disabled={!editingItem.text.trim()}
                                      className="min-h-[26px] rounded-full bg-[#6B8E78] text-white px-2.5 text-[10.5px] font-medium cursor-pointer disabled:opacity-40"
                                    >
                                      Guardar
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setEditingItem(null)}
                                      className="min-h-[26px] rounded-full border border-[#DFD8C8] bg-white text-[#4B514D] px-2 text-[10.5px] cursor-pointer"
                                    >
                                      Cancelar
                                    </button>
                                  </div>
                                </form>
                              </li>
                            );
                          }

                          return (
                            <li
                              key={item.id}
                              style={{
                                borderLeft: `3px solid ${itemMeta.dotColor}`,
                              }}
                              className="rounded-xl bg-white border border-[#E7E3DA] p-2 space-y-1.5"
                            >
                              <div className="flex items-start gap-1.5">
                                <div className="flex-1 min-w-0 space-y-0.5">
                                  <p className="text-xs font-medium text-[#2D312E] leading-snug break-words">
                                    {item.text}
                                  </p>
                                  {item.note ? (
                                    <p className="text-[10.5px] text-[#656C67] break-words">
                                      {item.note}
                                    </p>
                                  ) : null}
                                </div>
                                <div className="flex items-center gap-0.5 shrink-0">
                                  <button
                                    type="button"
                                    aria-label={`Editar "${item.text}"`}
                                    onClick={() =>
                                      setEditingItem({
                                        colId: col.id,
                                        itemId: item.id,
                                        text: item.text,
                                        note: item.note ?? '',
                                        status: item.status,
                                      })
                                    }
                                    className="p-0.5 rounded text-[#8A8F8B] hover:text-[#2D312E] cursor-pointer"
                                  >
                                    <Pencil className="w-3 h-3" aria-hidden="true" />
                                  </button>
                                  <button
                                    type="button"
                                    aria-label={`Eliminar "${item.text}"`}
                                    onClick={() => onRemoveItem(col.id, item.id)}
                                    className="p-0.5 rounded text-[#8A8F8B] hover:text-[#9A422B] cursor-pointer"
                                  >
                                    <Trash2 className="w-3 h-3" aria-hidden="true" />
                                  </button>
                                </div>
                              </div>

                              <button
                                type="button"
                                title="Toca para cambiar etapa"
                                onClick={() =>
                                  onUpdateItem(col.id, item.id, {
                                    status: cycleGrowthAreaStatus(item.status),
                                  })
                                }
                                className={`min-h-[22px] inline-flex items-center gap-1 rounded-full border px-2 text-[10px] font-medium cursor-pointer ${itemMeta.badgeClasses}`}
                              >
                                <span
                                  className="w-1.5 h-1.5 rounded-full"
                                  style={{ backgroundColor: itemMeta.dotColor }}
                                  aria-hidden="true"
                                />
                                <span>{itemMeta.label}</span>
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    ) : (
                      <p className="text-[11px] text-[#8A8F8B] italic">
                        Agrega aspectos concretos que quieras observar o fortalecer.
                      </p>
                    )}

                    {/* Inline add item form */}
                    <form
                      onSubmit={(e) => handleAddItemSubmit(e, col.id)}
                      className="mt-auto pt-1 space-y-1.5"
                    >
                      <div className="flex items-center gap-1">
                        <input
                          type="text"
                          value={draftText}
                          onChange={(e) =>
                            setItemDrafts((prev) => ({
                              ...prev,
                              [col.id]: e.target.value,
                            }))
                          }
                          placeholder="Añadir paso o foco..."
                          aria-label={`Añadir elemento a ${col.title}`}
                          className="flex-1 min-w-0 rounded-xl border border-[#E2DDD2] bg-white px-2.5 py-1.5 text-[11.5px] text-[#2D312E] placeholder:text-[#A39E93] focus:outline-none focus:border-[#6B8E78]"
                        />
                        <button
                          type="submit"
                          disabled={!draftText.trim()}
                          aria-label={`Guardar elemento en ${col.title}`}
                          className="w-7 h-7 rounded-full bg-[#6B8E78] hover:bg-[#587864] disabled:opacity-35 text-white inline-flex items-center justify-center shrink-0 cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                      <div className="flex items-center gap-1 pl-0.5">
                        {GROWTH_AREA_STATUS_ORDER.map((sKey) => {
                          const sm = GROWTH_AREA_STATUS_META[sKey];
                          const active = draftStatus === sKey;
                          return (
                            <button
                              key={sKey}
                              type="button"
                              title={sm.label}
                              aria-label={`Estado inicial ${sm.label}`}
                              aria-pressed={active}
                              onClick={() =>
                                setItemDraftStatuses((prev) => ({
                                  ...prev,
                                  [col.id]: sKey,
                                }))
                              }
                              className={`w-4 h-4 rounded-full inline-flex items-center justify-center cursor-pointer transition-transform ${
                                active
                                  ? `ring-2 ring-offset-1 ${sm.activeRing} scale-110`
                                  : 'opacity-55 hover:opacity-100'
                              }`}
                            >
                              <span
                                className="w-2.5 h-2.5 rounded-full"
                                style={{ backgroundColor: sm.dotColor }}
                                aria-hidden="true"
                              />
                            </button>
                          );
                        })}
                      </div>
                    </form>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
