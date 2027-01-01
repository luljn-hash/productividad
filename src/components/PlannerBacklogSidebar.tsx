import { DragEvent, FormEvent, useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  GripVertical,
  Heading,
  Plus,
  X,
} from 'lucide-react';
import {
  PLANNER_MODE_META,
  PlannerEntries,
  getYesterdayPlannerKeys,
} from '../utils/dayPlanner';
import {
  BACKLOG_COLOR_META,
  BACKLOG_COLOR_ORDER,
  BacklogColorKey,
  EXTERNAL_DRAG_MIME,
  EXTERNAL_DRAG_TEXT_PREFIX,
  ExternalPlannerDragPayload,
  PLANNER_ROW_DRAG_MIME,
  PlannerBacklogItem,
  PlannerBacklogItemKind,
  PlannerRowDragPayload,
  parseExternalDragPayload,
  parsePlannerRowDragPayload,
  serializeExternalDragPayload,
} from '../utils/plannerBacklog';

interface PlannerBacklogSidebarProps {
  entries: PlannerEntries;
  backlogItems: PlannerBacklogItem[];
  onPromoteYesterday: (yesterdayKey: string) => void;
  onToggleYesterdayDone: (yesterdayKey: string) => void;
  onDeleteYesterday: (yesterdayKey: string) => void;
  onQuickSendToPlanner: (payload: ExternalPlannerDragPayload) => void;
  onAddBacklogItem: (input: {
    kind: PlannerBacklogItemKind;
    text: string;
    color: BacklogColorKey;
  }) => void;
  onUpdateBacklogItem: (
    id: string,
    patch: Partial<Pick<PlannerBacklogItem, 'text' | 'color' | 'done' | 'kind'>>
  ) => void;
  onRemoveBacklogItem: (id: string) => void;
  onReorderBacklogItems: (fromId: string, toId: string) => void;
  onDropPlannerRowToYesterday: (payload: PlannerRowDragPayload) => void;
  onDropPlannerRowToConsider: (
    payload: PlannerRowDragPayload,
    beforeItemId?: string
  ) => void;
}

export function PlannerBacklogSidebar({
  entries,
  backlogItems,
  onPromoteYesterday,
  onToggleYesterdayDone,
  onDeleteYesterday,
  onQuickSendToPlanner,
  onAddBacklogItem,
  onUpdateBacklogItem,
  onRemoveBacklogItem,
  onReorderBacklogItems,
  onDropPlannerRowToYesterday,
  onDropPlannerRowToConsider,
}: PlannerBacklogSidebarProps) {
  const [newKind, setNewKind] = useState<PlannerBacklogItemKind>('task');
  const [newColor, setNewColor] = useState<BacklogColorKey>('sage');
  const [newText, setNewText] = useState('');

  const [openColorPickerId, setOpenColorPickerId] = useState<string | null>(null);
  const [draggingBacklogId, setDraggingBacklogId] = useState<string | null>(null);
  const [dragOverBacklogId, setDragOverBacklogId] = useState<string | null>(null);
  const [dropSection, setDropSection] = useState<'yesterday' | 'consider' | null>(null);

  const yesterdayKeys = useMemo(() => getYesterdayPlannerKeys(entries), [entries]);
  const taskCount = useMemo(
    () => backlogItems.filter((item) => item.kind === 'task').length,
    [backlogItems]
  );

  const isPlannerRowDragEvent = (e: DragEvent<HTMLElement>): boolean => {
    const types = Array.from(e.dataTransfer?.types ?? []);
    return types.includes(PLANNER_ROW_DRAG_MIME);
  };

  const extractPlannerRowPayload = (
    e: DragEvent<HTMLElement>
  ): PlannerRowDragPayload | null => {
    try {
      const raw = e.dataTransfer.getData(PLANNER_ROW_DRAG_MIME);
      if (raw) {
        const parsed = parsePlannerRowDragPayload(raw);
        if (parsed) return parsed;
      }
      const plain = e.dataTransfer.getData('text/plain');
      if (
        plain &&
        !plain.startsWith('backlog_heading:') &&
        !plain.startsWith(EXTERNAL_DRAG_TEXT_PREFIX) &&
        !plain.startsWith('ayer_') &&
        entries[plain]?.text?.trim()
      ) {
        const entry = entries[plain];
        return {
          slotKey: plain,
          text: entry.text.trim(),
          ...(entry.mode ? { mode: entry.mode } : {}),
          ...(entry.done ? { done: true } : {}),
        };
      }
    } catch {
      return null;
    }
    return null;
  };

  const handleSectionDragOver = (
    e: DragEvent<HTMLElement>,
    section: 'yesterday' | 'consider'
  ) => {
    if (draggingBacklogId) return;
    if (!isPlannerRowDragEvent(e)) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dropSection !== section) setDropSection(section);
  };

  const handleSectionDragLeave = (
    e: DragEvent<HTMLElement>,
    section: 'yesterday' | 'consider'
  ) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
      if (dropSection === section) setDropSection(null);
    }
  };

  const handleSectionDrop = (
    e: DragEvent<HTMLElement>,
    section: 'yesterday' | 'consider'
  ) => {
    const payload = extractPlannerRowPayload(e);
    if (!payload) {
      setDropSection(null);
      return;
    }
    e.preventDefault();
    e.stopPropagation();
    setDropSection(null);
    setDragOverBacklogId(null);
    if (section === 'yesterday') {
      onDropPlannerRowToYesterday(payload);
    } else {
      onDropPlannerRowToConsider(payload);
    }
  };

  const setExternalDragData = (
    e: DragEvent<HTMLElement>,
    payload: ExternalPlannerDragPayload
  ) => {
    const serialized = serializeExternalDragPayload(payload);
    e.dataTransfer.effectAllowed = 'copyMove';
    try {
      e.dataTransfer.setData(EXTERNAL_DRAG_MIME, serialized);
      e.dataTransfer.setData('text/plain', `${EXTERNAL_DRAG_TEXT_PREFIX}${serialized}`);
    } catch {
      // Ignore synthetic drag environments
    }
  };

  const handleYesterdayDragStart = (e: DragEvent<HTMLElement>, key: string) => {
    e.dataTransfer.effectAllowed = 'move';
    try {
      e.dataTransfer.setData('text/plain', key);
    } catch {
      // Ignore synthetic drag environments
    }
  };

  const handleAddBacklogSubmit = (e: FormEvent) => {
    e.preventDefault();
    const clean = newText.trim();
    if (!clean) return;
    onAddBacklogItem({ kind: newKind, text: clean, color: newColor });
    setNewText('');
  };

  const handleBacklogDragStart = (
    e: DragEvent<HTMLElement>,
    item: PlannerBacklogItem
  ) => {
    setDraggingBacklogId(item.id);
    if (item.kind === 'heading') {
      e.dataTransfer.effectAllowed = 'move';
      try {
        e.dataTransfer.setData('text/plain', `backlog_heading:${item.id}`);
      } catch {
        // Ignore
      }
      return;
    }
    setExternalDragData(e, {
      source: 'custom',
      id: item.id,
      text: item.text,
      color: item.color,
      ...(item.mode ? { mode: item.mode } : {}),
    });
  };

  const handleBacklogDragOver = (e: DragEvent<HTMLDivElement>, targetId: string) => {
    if (draggingBacklogId && draggingBacklogId !== targetId) {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      if (dragOverBacklogId !== targetId) setDragOverBacklogId(targetId);
      return;
    }
    if (!draggingBacklogId && isPlannerRowDragEvent(e)) {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      if (dragOverBacklogId !== targetId) setDragOverBacklogId(targetId);
      if (dropSection !== 'consider') setDropSection('consider');
    }
  };

  const handleBacklogDrop = (e: DragEvent<HTMLDivElement>, targetId: string) => {
    if (!draggingBacklogId) {
      const plannerPayload = extractPlannerRowPayload(e);
      if (plannerPayload) {
        e.preventDefault();
        e.stopPropagation();
        onDropPlannerRowToConsider(plannerPayload, targetId);
        setDragOverBacklogId(null);
        setDropSection(null);
        return;
      }
    }
    e.preventDefault();
    let sourceId = draggingBacklogId;
    if (!sourceId) {
      try {
        const raw =
          e.dataTransfer.getData(EXTERNAL_DRAG_MIME) ||
          e.dataTransfer.getData('text/plain');
        if (raw.startsWith('backlog_heading:')) {
          sourceId = raw.slice('backlog_heading:'.length);
        } else {
          const parsed = parseExternalDragPayload(raw);
          if (parsed?.source === 'custom') sourceId = parsed.id;
        }
      } catch {
        sourceId = null;
      }
    }
    if (sourceId && sourceId !== targetId) {
      onReorderBacklogItems(sourceId, targetId);
    }
    setDraggingBacklogId(null);
    setDragOverBacklogId(null);
    setDropSection(null);
  };

  return (
    <aside
      data-testid="planner-backlog-sidebar"
      aria-label="Listas de tareas para arrastrar al planeador"
      className="flex flex-1 min-h-0 flex-col gap-4 rounded-3xl border border-[#E7E3DA] bg-white p-4 sm:p-5 shadow-[0_2px_14px_rgba(45,49,46,0.03)] dark:border-[#343D37] dark:bg-[#1E2320] lg:h-full lg:overflow-hidden"
    >
      <div className="flex shrink-0 items-start justify-between gap-2 border-b border-[#F0ECE3] pb-3 dark:border-[#2C342F]">
        <div>
          <h2
            className="text-lg font-medium tracking-tight text-[#2D312E] dark:text-[#ECEAE4]"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Bandeja del planeador
          </h2>
          <p className="mt-0.5 text-[11.5px] text-[#656C67] dark:text-[#9DA6A0]">
            Arrastra tareas de un lado a otro. Las hechas se limpian al día siguiente.
          </p>
        </div>
      </div>

      <div
        data-testid="planner-backlog-scroll-body"
        className="flex min-h-0 flex-1 flex-col gap-5 lg:overflow-y-auto lg:pr-1"
      >
        {/* 1. De ayer */}
        <section
          aria-label="Lista De ayer"
          data-testid="sidebar-yesterday-section"
          onDragOver={(e) => handleSectionDragOver(e, 'yesterday')}
          onDragLeave={(e) => handleSectionDragLeave(e, 'yesterday')}
          onDrop={(e) => handleSectionDrop(e, 'yesterday')}
          className={`shrink-0 space-y-2 rounded-2xl transition-all ${
            dropSection === 'yesterday'
              ? 'ring-2 ring-[#6B8E78] bg-[#ECF2EE]/50 p-1.5 -m-1.5 dark:bg-[#223027]/50'
              : ''
          }`}
        >
          <div className="flex items-center justify-between">
            <h3 className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#9A422B] dark:text-[#F2B8A6]">
              De ayer
            </h3>
            <span className="font-mono text-[10.5px] text-[#8A8F8B] tabular-nums dark:text-[#9DA6A0]">
              {yesterdayKeys.length}
            </span>
          </div>

          {yesterdayKeys.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-[#E5E1D8] bg-[#FAF8F4]/70 px-3 py-2 text-[11.5px] text-[#757C77] dark:border-[#343D37] dark:bg-[#262C28]/60 dark:text-[#9DA6A0]">
              Sin pendientes de ayer. Arrastra una tarea aquí si quieres guardarla.
            </p>
          ) : (
            <ul className="space-y-1.5">
              {yesterdayKeys.map((key) => {
                const entry = entries[key];
                if (!entry) return null;
                const modeMeta = entry.mode ? PLANNER_MODE_META[entry.mode] : null;
                return (
                  <li
                    key={key}
                    draggable
                    data-testid={`sidebar-yesterday-item-${key}`}
                    onDragStart={(e) => handleYesterdayDragStart(e, key)}
                    className={`group flex items-center gap-2 rounded-2xl border border-[#E4C2B7] bg-[#FAF0EC] px-2.5 py-2 text-xs text-[#2D312E] cursor-grab active:cursor-grabbing transition-colors hover:border-[#CFA092] dark:border-[#6B4237] dark:bg-[#36241F] dark:text-[#F2B8A6] ${
                      entry.done ? 'opacity-65' : ''
                    }`}
                  >
                    <GripVertical
                      className="h-3.5 w-3.5 shrink-0 text-[#9A422B]/65 dark:text-[#F2B8A6]/65"
                      aria-hidden="true"
                    />
                    <button
                      type="button"
                      data-testid={`sidebar-yesterday-done-${key}`}
                      onClick={() => onToggleYesterdayDone(key)}
                      aria-pressed={Boolean(entry.done)}
                      aria-label={
                        entry.done
                          ? `Marcar "${entry.text}" como pendiente`
                          : `Marcar "${entry.text}" como hecha`
                      }
                      className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border cursor-pointer transition-colors ${
                        entry.done
                          ? 'border-[#6B8E78] bg-[#6B8E78] text-white'
                          : 'border-[#CFA092] bg-white/80 dark:border-[#9A6557] dark:bg-[#2A1B17]'
                      }`}
                    >
                      {entry.done ? <Check className="h-2.5 w-2.5" strokeWidth={2.5} /> : null}
                    </button>
                    {modeMeta ? (
                      <span
                        className="h-2 w-2 shrink-0 rounded-full"
                        style={{ backgroundColor: modeMeta.dotColor }}
                        aria-hidden="true"
                      />
                    ) : null}
                    <span
                      className={`min-w-0 flex-1 truncate font-medium ${
                        entry.done
                          ? 'line-through text-[#8A6D63] dark:text-[#B89286]'
                          : 'text-[#4A251A] dark:text-[#F5D0C3]'
                      }`}
                    >
                      {entry.text}
                    </span>
                    <button
                      type="button"
                      onClick={() => onPromoteYesterday(key)}
                      aria-label={`Mover "${entry.text}" al planeador de hoy`}
                      title="Mover al planeador de hoy"
                      className="min-h-[24px] min-w-[24px] inline-flex items-center justify-center rounded-full text-[#7A3220] hover:bg-black/5 cursor-pointer shrink-0 dark:text-[#F2B8A6] dark:hover:bg-white/10"
                    >
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteYesterday(key)}
                      aria-label={`Borrar "${entry.text}"`}
                      title="Quitar pendiente"
                      className="min-h-[24px] min-w-[24px] inline-flex items-center justify-center rounded-full text-[#7A3220]/70 hover:text-[#9B2C2C] hover:bg-black/5 cursor-pointer shrink-0 dark:text-[#F2B8A6]/70 dark:hover:bg-white/10"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* 2. Tareas por considerar (lista unificada con títulos, colores, done y drag bidireccional) */}
        <section
          aria-label="Tareas por considerar"
          data-testid="sidebar-consider-section"
          onDragOver={(e) => handleSectionDragOver(e, 'consider')}
          onDragLeave={(e) => handleSectionDragLeave(e, 'consider')}
          onDrop={(e) => handleSectionDrop(e, 'consider')}
          className={`flex flex-auto shrink-0 flex-col space-y-2.5 border-t border-[#F0ECE3] pt-4 transition-all dark:border-[#2C342F] ${
            dropSection === 'consider'
              ? 'rounded-2xl ring-2 ring-[#6B8E78] bg-[#ECF2EE]/40 p-1.5 -m-1.5 dark:bg-[#223027]/40'
              : ''
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <h3 className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#587864] dark:text-[#9AC0A8]">
                Tareas por considerar
              </h3>
              <span className="font-mono text-[10.5px] text-[#8A8F8B] tabular-nums dark:text-[#9DA6A0]">
                {taskCount}
              </span>
            </div>
            <div className="inline-flex rounded-full border border-[#E5E1D8] bg-[#FAF8F4] p-0.5 dark:border-[#343D37] dark:bg-[#262C28]">
              <button
                type="button"
                onClick={() => setNewKind('task')}
                aria-pressed={newKind === 'task'}
                className={`rounded-full px-2 py-0.5 text-[10.5px] font-medium cursor-pointer transition-colors ${
                  newKind === 'task'
                    ? 'bg-white text-[#2D312E] shadow-xs dark:bg-[#364139] dark:text-[#ECEAE4]'
                    : 'text-[#656C67] hover:text-[#2D312E] dark:text-[#9DA6A0]'
                }`}
              >
                Tarea
              </button>
              <button
                type="button"
                onClick={() => setNewKind('heading')}
                aria-pressed={newKind === 'heading'}
                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px] font-medium cursor-pointer transition-colors ${
                  newKind === 'heading'
                    ? 'bg-white text-[#2D312E] shadow-xs dark:bg-[#364139] dark:text-[#ECEAE4]'
                    : 'text-[#656C67] hover:text-[#2D312E] dark:text-[#9DA6A0]'
                }`}
              >
                <Heading className="h-2.5 w-2.5" aria-hidden="true" />
                <span>Título</span>
              </button>
            </div>
          </div>

          <form onSubmit={handleAddBacklogSubmit} className="space-y-2">
            <div className="flex items-center gap-1.5">
              <input
                type="text"
                data-testid="sidebar-consider-input"
                value={newText}
                onChange={(e) => setNewText(e.target.value)}
                placeholder={
                  newKind === 'heading'
                    ? 'Nuevo título o grupo (ej. Proyecto)...'
                    : 'Añade una tarea por considerar...'
                }
                className="min-h-[34px] min-w-0 flex-1 rounded-xl border border-[#E5E1D8] bg-[#FAF8F4] px-3 text-xs text-[#2D312E] placeholder:text-[#A39E93] focus:bg-white focus:outline-none focus:border-[#6B8E78] dark:border-[#343D37] dark:bg-[#262C28] dark:text-[#ECEAE4] dark:placeholder:text-[#77817A]"
              />
              <button
                type="submit"
                data-testid="sidebar-consider-add-btn"
                disabled={!newText.trim()}
                className="min-h-[34px] inline-flex items-center gap-1 rounded-xl bg-[#6B8E78] hover:bg-[#587864] disabled:opacity-40 px-3 text-xs font-medium text-white cursor-pointer shrink-0 whitespace-nowrap"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{newKind === 'heading' ? 'Título' : 'Sumar'}</span>
              </button>
            </div>

            <div
              className="flex flex-wrap items-center gap-1.5"
              role="radiogroup"
              aria-label="Color para el nuevo elemento"
            >
              {BACKLOG_COLOR_ORDER.map((colorKey) => {
                const c = BACKLOG_COLOR_META[colorKey];
                const selected = newColor === colorKey;
                return (
                  <button
                    key={colorKey}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    aria-label={`Color ${c.label}`}
                    title={c.label}
                    onClick={() => setNewColor(colorKey)}
                    className={`h-5 w-5 rounded-full cursor-pointer transition-transform ${
                      selected
                        ? 'scale-110 ring-2 ring-offset-2 ring-[#2D312E]/40 dark:ring-offset-[#1E2320] dark:ring-white/60'
                        : 'opacity-75 hover:opacity-100'
                    }`}
                    style={{ backgroundColor: c.dot }}
                  />
                );
              })}
              <span className="ml-1 text-[10.5px] text-[#757C77] dark:text-[#9DA6A0]">
                {BACKLOG_COLOR_META[newColor].label}
              </span>
            </div>
          </form>

          <div className="flex-auto space-y-1.5 pt-1">
            {backlogItems.length === 0 ? (
              <div className="flex h-full min-h-[120px] flex-col items-center justify-center rounded-2xl border border-dashed border-[#E5E1D8] bg-[#FAF8F4]/50 px-4 py-6 text-center text-xs text-[#757C77] dark:border-[#343D37] dark:bg-[#262C28]/40 dark:text-[#9DA6A0]">
                <p className="font-medium text-[#4B514D] dark:text-[#C7CDC8]">
                  Tu espacio libre para pensar y ordenar
                </p>
                <p className="mt-1 text-[11px]">
                  Crea títulos por tema, elige colores y arrastra tareas en ambos sentidos.
                </p>
              </div>
            ) : (
              backlogItems.map((item) => {
                const colorMeta = BACKLOG_COLOR_META[item.color];
                const isDragOver =
                  dragOverBacklogId === item.id && draggingBacklogId !== item.id;
                const isColorOpen = openColorPickerId === item.id;

                if (item.kind === 'heading') {
                  return (
                    <div
                      key={item.id}
                      draggable
                      data-testid={`sidebar-heading-${item.id}`}
                      onDragStart={(e) => handleBacklogDragStart(e, item)}
                      onDragOver={(e) => handleBacklogDragOver(e, item.id)}
                      onDrop={(e) => handleBacklogDrop(e, item.id)}
                      onDragEnd={() => {
                        setDraggingBacklogId(null);
                        setDragOverBacklogId(null);
                        setDropSection(null);
                      }}
                      className={`mt-2 first:mt-0 rounded-xl border-l-4 px-2 py-1.5 transition-all ${
                        isDragOver ? 'ring-2 ring-[#6B8E78]' : ''
                      } bg-[#FAF8F4] dark:bg-[#262C28]`}
                      style={{ borderLeftColor: colorMeta.dot }}
                    >
                      <div className="flex items-center gap-1.5">
                        <GripVertical
                          className="h-3.5 w-3.5 shrink-0 cursor-grab text-[#A39E93] dark:text-[#77817A]"
                          aria-hidden="true"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setOpenColorPickerId((prev) => (prev === item.id ? null : item.id))
                          }
                          aria-label={`Cambiar color de título "${item.text}"`}
                          title="Cambiar color"
                          className="h-3 w-3 shrink-0 rounded-full cursor-pointer"
                          style={{ backgroundColor: colorMeta.dot }}
                        />
                        <input
                          type="text"
                          value={item.text}
                          onDragStart={(e) => e.stopPropagation()}
                          onChange={(e) =>
                            onUpdateBacklogItem(item.id, { text: e.target.value })
                          }
                          aria-label={`Título ${item.text}`}
                          className="min-w-0 flex-1 bg-transparent text-xs font-bold uppercase tracking-[0.06em] text-[#2D312E] focus:outline-none dark:text-[#ECEAE4]"
                        />
                        <button
                          type="button"
                          onClick={() => onRemoveBacklogItem(item.id)}
                          aria-label={`Eliminar título "${item.text}"`}
                          className="min-h-[22px] min-w-[22px] inline-flex items-center justify-center rounded-full text-[#8A8F8B] hover:text-[#9A422B] cursor-pointer shrink-0"
                        >
                          <X className="h-3 w-3" aria-hidden="true" />
                        </button>
                      </div>
                      {isColorOpen ? (
                        <div className="mt-1.5 flex items-center gap-1.5 pl-5">
                          {BACKLOG_COLOR_ORDER.map((ck) => (
                            <button
                              key={ck}
                              type="button"
                              aria-label={`Elegir color ${BACKLOG_COLOR_META[ck].label}`}
                              onClick={() => {
                                onUpdateBacklogItem(item.id, { color: ck });
                                setOpenColorPickerId(null);
                              }}
                              className={`h-4 w-4 rounded-full cursor-pointer ${
                                item.color === ck
                                  ? 'ring-2 ring-offset-1 ring-[#2D312E]/50 dark:ring-white/60'
                                  : 'opacity-75 hover:opacity-100'
                              }`}
                              style={{ backgroundColor: BACKLOG_COLOR_META[ck].dot }}
                            />
                          ))}
                        </div>
                      ) : null}
                    </div>
                  );
                }

                const payload: ExternalPlannerDragPayload = {
                  source: 'custom',
                  id: item.id,
                  text: item.text,
                  color: item.color,
                  ...(item.mode ? { mode: item.mode } : {}),
                };

                return (
                  <div
                    key={item.id}
                    draggable
                    data-testid={`sidebar-custom-item-${item.id}`}
                    onDragStart={(e) => handleBacklogDragStart(e, item)}
                    onDragOver={(e) => handleBacklogDragOver(e, item.id)}
                    onDrop={(e) => handleBacklogDrop(e, item.id)}
                    onDragEnd={() => {
                      setDraggingBacklogId(null);
                      setDragOverBacklogId(null);
                      setDropSection(null);
                    }}
                    className={`rounded-2xl border border-[#E5E1D8] border-l-4 bg-white px-2.5 py-1.5 transition-all cursor-grab active:cursor-grabbing hover:bg-[#FAF8F4] dark:border-[#343D37] dark:bg-[#232925] dark:hover:bg-[#29302B] ${
                      isDragOver ? 'ring-2 ring-[#6B8E78]' : ''
                    } ${item.done ? 'opacity-65' : ''}`}
                    style={{ borderLeftColor: colorMeta.dot }}
                  >
                    <div className="flex items-center gap-1.5">
                      <GripVertical
                        className="h-3.5 w-3.5 shrink-0 text-[#A39E93] dark:text-[#77817A]"
                        aria-hidden="true"
                      />
                      <button
                        type="button"
                        data-testid={`sidebar-custom-done-${item.id}`}
                        onClick={() =>
                          onUpdateBacklogItem(item.id, { done: !item.done })
                        }
                        aria-pressed={Boolean(item.done)}
                        aria-label={
                          item.done
                            ? `Marcar "${item.text}" como pendiente`
                            : `Marcar "${item.text}" como hecha`
                        }
                        className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border cursor-pointer transition-colors ${
                          item.done
                            ? 'border-[#6B8E78] bg-[#6B8E78] text-white'
                            : 'border-[#CFCAC0] bg-[#FAF8F4] dark:border-[#4A554E] dark:bg-[#1E2320]'
                        }`}
                      >
                        {item.done ? <Check className="h-2.5 w-2.5" strokeWidth={2.5} /> : null}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setOpenColorPickerId((prev) => (prev === item.id ? null : item.id))
                        }
                        aria-label={`Cambiar color de "${item.text}"`}
                        title={`Color: ${colorMeta.label}`}
                        className="h-2.5 w-2.5 shrink-0 rounded-full cursor-pointer"
                        style={{ backgroundColor: colorMeta.dot }}
                      />
                      <input
                        type="text"
                        value={item.text}
                        onDragStart={(e) => e.stopPropagation()}
                        onChange={(e) =>
                          onUpdateBacklogItem(item.id, { text: e.target.value })
                        }
                        aria-label={`Tarea ${item.text}`}
                        className={`min-w-0 flex-1 bg-transparent text-xs focus:outline-none ${
                          item.done
                            ? 'line-through text-[#8A8F8B] dark:text-[#77817A]'
                            : 'text-[#2D312E] dark:text-[#ECEAE4]'
                        }`}
                      />
                      <button
                        type="button"
                        onClick={() => onQuickSendToPlanner(payload)}
                        aria-label={`Enviar "${item.text}" al planeador`}
                        title="Enviar al siguiente espacio libre"
                        className="min-h-[24px] min-w-[24px] inline-flex items-center justify-center rounded-full text-[#587864] hover:bg-black/5 cursor-pointer shrink-0 dark:text-[#9AC0A8] dark:hover:bg-white/10"
                      >
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onRemoveBacklogItem(item.id)}
                        aria-label={`Eliminar "${item.text}"`}
                        title="Eliminar"
                        className="min-h-[24px] min-w-[24px] inline-flex items-center justify-center rounded-full text-[#8A8F8B] hover:text-[#9A422B] hover:bg-black/5 cursor-pointer shrink-0 dark:hover:bg-white/10"
                      >
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>

                    {isColorOpen ? (
                      <div className="mt-1.5 flex items-center gap-1.5 pl-6">
                        {BACKLOG_COLOR_ORDER.map((ck) => (
                          <button
                            key={ck}
                            type="button"
                            aria-label={`Elegir color ${BACKLOG_COLOR_META[ck].label}`}
                            onClick={() => {
                              onUpdateBacklogItem(item.id, { color: ck });
                              setOpenColorPickerId(null);
                            }}
                            className={`h-4 w-4 rounded-full cursor-pointer ${
                              item.color === ck
                                ? 'ring-2 ring-offset-1 ring-[#2D312E]/50 dark:ring-white/60'
                                : 'opacity-75 hover:opacity-100'
                            }`}
                            style={{ backgroundColor: BACKLOG_COLOR_META[ck].dot }}
                          />
                        ))}
                      </div>
                    ) : null}
                  </div>
                );
              })
            )}
          </div>
        </section>
      </div>
    </aside>
  );
}
