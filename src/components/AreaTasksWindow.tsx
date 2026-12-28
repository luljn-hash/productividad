import { FormEvent, PointerEvent as ReactPointerEvent, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  CalendarPlus,
  Check,
  CloudDownload,
  CloudUpload,
  ExternalLink,
  GripHorizontal,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import {
  PLANNER_MODE_META,
  PLANNER_MODE_ORDER,
  PlannerEnergyMode,
} from '../utils/dayPlanner';
import { MonthlyMatrixGroup } from '../utils/periodPlanner';

interface AreaTasksWindowProps {
  group: MonthlyMatrixGroup;
  todayKey: string;
  sheetConfigured: boolean;
  sheetUrl?: string;
  syncBusy?: boolean;
  onClose: () => void;
  onAddItem: (input: {
    text: string;
    mode?: PlannerEnergyMode;
    note?: string;
  }) => void;
  onUpdateItem: (
    itemId: string,
    patch: {
      text?: string;
      mode?: PlannerEnergyMode | undefined;
      hasModePatch?: boolean;
      note?: string;
    }
  ) => void;
  onToggleItem: (itemId: string) => void;
  onRemoveItem: (itemId: string) => void;
  onSendToCell: (itemId: string, cellKey: string) => void;
  onPullFromSheet?: () => void;
  onSaveToSheet?: () => void;
}

const WINDOW_WIDTH = 408;
const VIEWPORT_MARGIN = 12;

export function AreaTasksWindow({
  group,
  todayKey,
  sheetConfigured,
  sheetUrl,
  syncBusy = false,
  onClose,
  onAddItem,
  onUpdateItem,
  onToggleItem,
  onRemoveItem,
  onSendToCell,
  onPullFromSheet,
  onSaveToSheet,
}: AreaTasksWindowProps) {
  const windowRef = useRef<HTMLDivElement | null>(null);
  const dragStateRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
  } | null>(null);

  const [pos, setPos] = useState<{ x: number; y: number } | null>(() => {
    if (typeof window === 'undefined' || window.innerWidth < 640) return null;
    const x = Math.max(VIEWPORT_MARGIN, window.innerWidth - WINDOW_WIDTH - 28);
    const y = Math.max(VIEWPORT_MARGIN + 64, 128);
    return { x, y };
  });
  const [newText, setNewText] = useState('');
  const [newMode, setNewMode] = useState<PlannerEnergyMode | undefined>(undefined);
  const [newNote, setNewNote] = useState('');
  const [showNoteInput, setShowNoteInput] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState('');
  const [editMode, setEditMode] = useState<PlannerEnergyMode | undefined>(undefined);
  const [editNote, setEditNote] = useState('');

  const [filterMode, setFilterMode] = useState<'all' | 'pending'>('all');
  const [datePickers, setDatePickers] = useState<Record<string, string>>({});

  const items = group.backlog ?? [];
  const pendingCount = useMemo(
    () => items.filter((item) => !item.done).length,
    [items]
  );
  const doneCount = items.length - pendingCount;
  const visibleItems = useMemo(
    () => (filterMode === 'pending' ? items.filter((item) => !item.done) : items),
    [items, filterMode]
  );

  // Re-clamp position if viewport shrinks
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleResize = () => {
      if (window.innerWidth < 640) {
        setPos(null);
        return;
      }
      setPos((prev) => {
        const currentX = prev?.x ?? Math.max(VIEWPORT_MARGIN, window.innerWidth - WINDOW_WIDTH - 28);
        const currentY = prev?.y ?? 128;
        const width = windowRef.current?.offsetWidth ?? WINDOW_WIDTH;
        const maxX = Math.max(VIEWPORT_MARGIN, window.innerWidth - width - VIEWPORT_MARGIN);
        const maxY = Math.max(VIEWPORT_MARGIN, window.innerHeight - 120);
        return {
          x: Math.min(Math.max(VIEWPORT_MARGIN, currentX), maxX),
          y: Math.min(Math.max(VIEWPORT_MARGIN, currentY), maxY),
        };
      });
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Escape closes floating window (unless actively editing an item inline)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (editingId) {
          setEditingId(null);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [editingId, onClose]);

  const handleHeaderPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (typeof window === 'undefined' || window.innerWidth < 640) return;
    const target = e.target as HTMLElement | null;
    if (target?.closest('button, a, input, select, textarea')) return;
    const rect = windowRef.current?.getBoundingClientRect();
    if (!rect) return;
    dragStateRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      originX: rect.left,
      originY: rect.top,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleHeaderPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragStateRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    const width = windowRef.current?.offsetWidth ?? WINDOW_WIDTH;
    const maxX = Math.max(VIEWPORT_MARGIN, window.innerWidth - width - VIEWPORT_MARGIN);
    const maxY = Math.max(VIEWPORT_MARGIN, window.innerHeight - 96);
    const nextX = Math.min(
      Math.max(VIEWPORT_MARGIN, drag.originX + (e.clientX - drag.startX)),
      maxX
    );
    const nextY = Math.min(
      Math.max(VIEWPORT_MARGIN, drag.originY + (e.clientY - drag.startY)),
      maxY
    );
    setPos({ x: nextX, y: nextY });
  };

  const handleHeaderPointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragStateRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    dragStateRef.current = null;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore if pointer capture already ended
    }
  };

  const handleAddSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = newText.trim();
    if (!trimmed) return;
    onAddItem({
      text: trimmed,
      ...(newMode ? { mode: newMode } : {}),
      ...(newNote.trim() ? { note: newNote.trim() } : {}),
    });
    setNewText('');
    setNewNote('');
    setShowNoteInput(false);
  };

  const startEdit = (itemId: string) => {
    const item = items.find((entry) => entry.id === itemId);
    if (!item) return;
    setEditingId(item.id);
    setEditText(item.text);
    setEditMode(item.mode);
    setEditNote(item.note ?? '');
  };

  const commitEdit = (e: FormEvent) => {
    e.preventDefault();
    if (!editingId || !editText.trim()) return;
    onUpdateItem(editingId, {
      text: editText.trim(),
      mode: editMode,
      hasModePatch: true,
      note: editNote,
    });
    setEditingId(null);
  };

  const floatingStyle = pos
    ? { left: `${pos.x}px`, top: `${pos.y}px`, width: `${WINDOW_WIDTH}px` }
    : undefined;

  const content = (
    <div
      ref={windowRef}
      role="dialog"
      aria-modal="false"
      aria-label={`Lista de actividades de ${group.label}`}
      data-testid="area-tasks-floating-window"
      data-area-group-id={group.id}
      style={floatingStyle}
      className={`fixed z-50 flex flex-col bg-white rounded-3xl border border-[#DFD8C8] shadow-[0_18px_48px_rgba(45,49,46,0.18)] overflow-hidden animate-gentle-in ${
        pos
          ? 'max-h-[min(78vh,640px)] max-w-[calc(100vw-24px)]'
          : 'inset-x-3 bottom-3 max-h-[78vh]'
      }`}
    >
      {/* Draggable header bar */}
      <div
        onPointerDown={handleHeaderPointerDown}
        onPointerMove={handleHeaderPointerMove}
        onPointerUp={handleHeaderPointerUp}
        onPointerCancel={handleHeaderPointerUp}
        data-testid="area-tasks-drag-handle"
        className="flex items-start justify-between gap-2 bg-[#FAF8F4] border-b border-[#E7E3DA] px-4 py-3 sm:cursor-grab sm:active:cursor-grabbing select-none"
      >
        <div className="min-w-0 flex-1 space-y-0.5">
          <div className="flex items-center gap-1.5 min-w-0">
            <GripHorizontal
              className="hidden sm:block w-3.5 h-3.5 text-[#8A8F8B] shrink-0"
              aria-hidden="true"
            />
            <span className="text-base leading-none shrink-0" aria-hidden="true">
              {group.emoji}
            </span>
            <h2 className="text-sm font-semibold text-[#2D312E] truncate">
              {group.label}
            </h2>
          </div>
          <p className="text-[11px] text-[#656C67] font-mono tabular-nums">
            {pendingCount} {pendingCount === 1 ? 'pendiente' : 'pendientes'}
            {doneCount > 0 ? ` · ${doneCount} listas` : ''}
            {' · '}
            <span className="font-sans">Tareas_Areas</span>
          </p>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {sheetUrl ? (
            <a
              href={sheetUrl}
              target="_blank"
              rel="noopener noreferrer"
              title="Abrir Google Sheet"
              aria-label="Abrir Google Sheet"
              className="min-h-[30px] min-w-[30px] inline-flex items-center justify-center rounded-full border border-[#DFD8C8] bg-white hover:bg-[#EFECE4] text-[#4B514D] transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            </a>
          ) : null}
          <button
            type="button"
            onClick={onClose}
            data-testid="area-tasks-close-btn"
            aria-label="Cerrar ventana de actividades"
            className="min-h-[30px] min-w-[30px] inline-flex items-center justify-center rounded-full border border-[#DFD8C8] bg-white hover:bg-[#EFECE4] text-[#4B514D] cursor-pointer"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Sheet sync toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2 bg-[#F5F8F6] border-b border-[#E5ECE7]">
        <div className="flex items-center gap-1.5">
          {onPullFromSheet ? (
            <button
              type="button"
              disabled={syncBusy}
              onClick={onPullFromSheet}
              data-testid="area-tasks-pull-sheet-btn"
              className="min-h-[28px] inline-flex items-center gap-1 rounded-full border border-[#C9D9CE] bg-white hover:bg-[#ECF2EE] disabled:opacity-50 px-2.5 text-[11px] font-medium text-[#2F4A39] cursor-pointer whitespace-nowrap"
            >
              <CloudDownload className="w-3 h-3" aria-hidden="true" />
              <span>Traer de Sheet</span>
            </button>
          ) : null}
          {onSaveToSheet ? (
            <button
              type="button"
              disabled={syncBusy}
              onClick={onSaveToSheet}
              data-testid="area-tasks-save-sheet-btn"
              className="min-h-[28px] inline-flex items-center gap-1 rounded-full bg-[#6B8E78] hover:bg-[#587864] disabled:opacity-50 px-2.5 text-[11px] font-medium text-white cursor-pointer whitespace-nowrap"
            >
              <CloudUpload className="w-3 h-3" aria-hidden="true" />
              <span>{syncBusy ? 'Guardando...' : 'Respaldar en Sheet'}</span>
            </button>
          ) : null}
        </div>

        {doneCount > 0 ? (
          <div className="inline-flex items-center rounded-full bg-[#E5ECE7] p-0.5">
            <button
              type="button"
              onClick={() => setFilterMode('all')}
              className={`min-h-[24px] rounded-full px-2 text-[10.5px] font-medium cursor-pointer ${
                filterMode === 'all'
                  ? 'bg-white text-[#2D312E] shadow-xs'
                  : 'text-[#4B514D]'
              }`}
            >
              Todas
            </button>
            <button
              type="button"
              onClick={() => setFilterMode('pending')}
              className={`min-h-[24px] rounded-full px-2 text-[10.5px] font-medium cursor-pointer ${
                filterMode === 'pending'
                  ? 'bg-white text-[#2D312E] shadow-xs'
                  : 'text-[#4B514D]'
              }`}
            >
              Pendientes
            </button>
          </div>
        ) : null}
      </div>

      {!sheetConfigured ? (
        <p className="px-4 py-1.5 text-[10.5px] text-[#6B5A2E] bg-[#FBF3D6]/70 border-b border-[#EFE3B6]">
          Se guarda automáticamente aquí. Conecta Google Sheets para respaldar y editar desde la pestaña «Tareas_Areas».
        </p>
      ) : null}

      {/* Scrollable activity list */}
      <div className="flex-1 min-h-0 overflow-y-auto px-4 py-3 space-y-2">
        {visibleItems.length === 0 ? (
          <div
            data-testid="area-tasks-empty"
            className="rounded-2xl border border-dashed border-[#DFD8C8] bg-[#FAF8F4]/70 px-4 py-6 text-center space-y-1"
          >
            <p className="text-xs font-medium text-[#4B514D]">
              {items.length === 0
                ? 'Aún no hay actividades en esta área.'
                : 'No quedan actividades pendientes aquí.'}
            </p>
            <p className="text-[11px] text-[#757C77]">
              Vacía todo lo que quieras ir eligiendo y envíalo a ASAP, Hoy, Relax o a una fecha.
            </p>
          </div>
        ) : (
          <ul className="space-y-2" data-testid="area-tasks-list">
            {visibleItems.map((item) => {
              const modeMeta = item.mode ? PLANNER_MODE_META[item.mode] : null;
              const isEditing = editingId === item.id;
              const chosenDate = datePickers[item.id] ?? todayKey;

              return (
                <li
                  key={item.id}
                  data-testid={`area-task-item-${item.id}`}
                  style={
                    modeMeta
                      ? { borderLeft: `3px solid ${modeMeta.dotColor}` }
                      : undefined
                  }
                  className="rounded-2xl border border-[#E5E1D8] bg-[#FAF8F4] p-2.5 space-y-2"
                >
                  {isEditing ? (
                    <form
                      onSubmit={commitEdit}
                      data-testid="area-task-edit-form"
                      className="space-y-2"
                    >
                      <input
                        type="text"
                        autoFocus
                        value={editText}
                        onChange={(e) => setEditText(e.target.value)}
                        aria-label="Editar actividad"
                        className="w-full rounded-xl border border-[#C9D9CE] bg-white px-2.5 py-1.5 text-xs text-[#2D312E] focus:outline-none focus:border-[#6B8E78]"
                      />
                      <input
                        type="text"
                        value={editNote}
                        onChange={(e) => setEditNote(e.target.value)}
                        placeholder="Nota opcional..."
                        aria-label="Editar nota"
                        className="w-full rounded-xl border border-[#E5E1D8] bg-white px-2.5 py-1 text-[11px] text-[#4B514D] placeholder:text-[#A39E93] focus:outline-none focus:border-[#6B8E78]"
                      />
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div
                          className="inline-flex items-center gap-1"
                          role="group"
                          aria-label="Etiqueta de modo"
                        >
                          {PLANNER_MODE_ORDER.map((modeKey) => {
                            const m = PLANNER_MODE_META[modeKey];
                            const active = editMode === modeKey;
                            return (
                              <button
                                key={modeKey}
                                type="button"
                                title={m.label}
                                aria-label={`Modo ${m.label}`}
                                aria-pressed={active}
                                onClick={() => setEditMode(active ? undefined : modeKey)}
                                className={`w-5 h-5 rounded-full inline-flex items-center justify-center cursor-pointer transition-transform ${
                                  active
                                    ? 'ring-2 ring-offset-1 ring-[#2D312E]/45 scale-110'
                                    : 'opacity-65 hover:opacity-100'
                                }`}
                              >
                                <span
                                  className="w-3 h-3 rounded-full"
                                  style={{ backgroundColor: m.dotColor }}
                                  aria-hidden="true"
                                />
                              </button>
                            );
                          })}
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            type="submit"
                            disabled={!editText.trim()}
                            className="min-h-[28px] rounded-full bg-[#6B8E78] hover:bg-[#587864] disabled:opacity-40 text-white px-3 text-[11px] font-medium cursor-pointer"
                          >
                            Guardar
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            className="min-h-[28px] rounded-full border border-[#DFD8C8] bg-white text-[#4B514D] px-2.5 text-[11px] cursor-pointer"
                          >
                            Cancelar
                          </button>
                        </div>
                      </div>
                    </form>
                  ) : (
                    <>
                      <div className="flex items-start gap-2">
                        <button
                          type="button"
                          onClick={() => onToggleItem(item.id)}
                          aria-pressed={item.done}
                          aria-label={
                            item.done
                              ? `Desmarcar "${item.text}"`
                              : `Marcar "${item.text}" como lista`
                          }
                          className="mt-0.5 shrink-0 cursor-pointer"
                        >
                          <span
                            className={`w-4 h-4 rounded-full border flex items-center justify-center ${
                              item.done
                                ? 'bg-[#6B8E78] border-[#6B8E78] text-white'
                                : 'border-[#CFCAC0] bg-white'
                            }`}
                          >
                            {item.done ? (
                              <Check className="w-2.5 h-2.5" strokeWidth={2.75} />
                            ) : null}
                          </span>
                        </button>

                        <div className="flex-1 min-w-0 space-y-0.5">
                          <p
                            className={`text-xs leading-snug break-words ${
                              item.done
                                ? 'line-through text-[#8A8F8B]'
                                : 'text-[#2D312E] font-medium'
                            }`}
                          >
                            {item.text}
                          </p>
                          <div className="flex flex-wrap items-center gap-1.5">
                            {modeMeta ? (
                              <span
                                className="inline-flex items-center gap-1 text-[10px] font-semibold"
                                style={{ color: modeMeta.dotColor }}
                              >
                                <span
                                  className="w-1.5 h-1.5 rounded-full"
                                  style={{ backgroundColor: modeMeta.dotColor }}
                                  aria-hidden="true"
                                />
                                <span>{modeMeta.shortLabel}</span>
                              </span>
                            ) : null}
                            {item.note ? (
                              <span className="text-[10.5px] text-[#656C67] break-words">
                                {item.note}
                              </span>
                            ) : null}
                          </div>
                        </div>

                        <div className="flex items-center gap-0.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => startEdit(item.id)}
                            aria-label={`Editar "${item.text}"`}
                            className="p-1 rounded-full text-[#757C77] hover:text-[#2D312E] hover:bg-white cursor-pointer"
                          >
                            <Pencil className="w-3 h-3" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onRemoveItem(item.id)}
                            aria-label={`Eliminar "${item.text}"`}
                            className="p-1 rounded-full text-[#757C77] hover:text-[#9A422B] hover:bg-white cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" aria-hidden="true" />
                          </button>
                        </div>
                      </div>

                      {/* Send directly to matrix row */}
                      <div className="flex flex-wrap items-center gap-1 pl-6 pt-0.5">
                        <span className="text-[10px] text-[#757C77] mr-0.5">
                          Enviar:
                        </span>
                        <button
                          type="button"
                          onClick={() => onSendToCell(item.id, 'asap')}
                          className="min-h-[24px] rounded-full border border-[#E7D8A1] bg-[#FBF3D6] hover:bg-[#F6E8B8] px-2 text-[10px] font-semibold text-[#5C450A] cursor-pointer"
                        >
                          ASAP
                        </button>
                        <button
                          type="button"
                          onClick={() => onSendToCell(item.id, todayKey)}
                          className="min-h-[24px] rounded-full border border-[#C9D9CE] bg-[#ECF2EE] hover:bg-[#DFEBE3] px-2 text-[10px] font-semibold text-[#2F4A39] cursor-pointer"
                        >
                          Hoy
                        </button>
                        <button
                          type="button"
                          onClick={() => onSendToCell(item.id, 'relax')}
                          className="min-h-[24px] rounded-full border border-[#DFD8C8] bg-white hover:bg-[#EFECE4] px-2 text-[10px] font-medium text-[#4B514D] cursor-pointer"
                        >
                          Relax
                        </button>
                        <div className="inline-flex items-center gap-1 ml-auto">
                          <input
                            type="date"
                            value={chosenDate}
                            aria-label={`Elegir fecha para "${item.text}"`}
                            onChange={(e) =>
                              setDatePickers((prev) => ({
                                ...prev,
                                [item.id]: e.target.value,
                              }))
                            }
                            className="h-[24px] w-[108px] rounded-full border border-[#DFD8C8] bg-white px-2 text-[10px] text-[#4B514D] font-mono tabular-nums focus:outline-none focus:border-[#6B8E78]"
                          />
                          <button
                            type="button"
                            disabled={!chosenDate}
                            title={`Enviar a ${chosenDate}`}
                            aria-label={`Enviar "${item.text}" a ${chosenDate}`}
                            onClick={() => chosenDate && onSendToCell(item.id, chosenDate)}
                            className="w-6 h-6 rounded-full border border-[#C9D9CE] bg-white hover:bg-[#ECF2EE] disabled:opacity-40 text-[#2F4A39] inline-flex items-center justify-center cursor-pointer"
                          >
                            <CalendarPlus className="w-3 h-3" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    </>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Add new activity form */}
      <form
        onSubmit={handleAddSubmit}
        data-testid="area-tasks-add-form"
        className="border-t border-[#E7E3DA] bg-[#FAF8F4] px-4 py-3 space-y-2"
      >
        <div className="flex items-center gap-1.5">
          <input
            type="text"
            data-testid="area-tasks-new-input"
            value={newText}
            onChange={(e) => setNewText(e.target.value)}
            placeholder={`Nueva actividad en ${group.label}...`}
            aria-label={`Nueva actividad en ${group.label}`}
            className="flex-1 min-w-0 min-h-[36px] rounded-xl border border-[#DFD8C8] bg-white px-3 text-xs text-[#2D312E] placeholder:text-[#A39E93] focus:outline-none focus:border-[#6B8E78]"
          />
          <button
            type="submit"
            disabled={!newText.trim()}
            data-testid="area-tasks-add-btn"
            className="min-h-[36px] inline-flex items-center gap-1 rounded-full bg-[#6B8E78] hover:bg-[#587864] disabled:opacity-40 text-white px-3.5 text-xs font-medium cursor-pointer shrink-0"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Añadir</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div
            className="inline-flex items-center gap-1"
            role="group"
            aria-label="Etiqueta de modo para nueva actividad"
          >
            {PLANNER_MODE_ORDER.map((modeKey) => {
              const m = PLANNER_MODE_META[modeKey];
              const active = newMode === modeKey;
              return (
                <button
                  key={modeKey}
                  type="button"
                  title={m.label}
                  aria-label={`Etiqueta ${m.label}`}
                  aria-pressed={active}
                  onClick={() => setNewMode(active ? undefined : modeKey)}
                  className={`inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[10px] font-medium cursor-pointer transition-colors ${
                    active
                      ? 'bg-white border border-[#C9D9CE] text-[#2D312E] shadow-xs'
                      : 'border border-transparent text-[#656C67] hover:bg-white/70'
                  }`}
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: m.dotColor }}
                    aria-hidden="true"
                  />
                  {active ? <span>{m.shortLabel}</span> : null}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setShowNoteInput((prev) => !prev)}
            className="text-[10.5px] font-medium text-[#466351] hover:text-[#2D312E] cursor-pointer"
          >
            {showNoteInput ? 'Ocultar nota' : '+ Nota'}
          </button>
        </div>

        {showNoteInput ? (
          <input
            type="text"
            value={newNote}
            onChange={(e) => setNewNote(e.target.value)}
            placeholder="Contexto, enlace o detalle opcional..."
            aria-label="Nota opcional"
            className="w-full min-h-[32px] rounded-xl border border-[#DFD8C8] bg-white px-3 text-[11.5px] text-[#2D312E] placeholder:text-[#A39E93] focus:outline-none focus:border-[#6B8E78]"
          />
        ) : null}
      </form>
    </div>
  );

  if (typeof document === 'undefined') return content;
  return createPortal(content, document.body);
}
