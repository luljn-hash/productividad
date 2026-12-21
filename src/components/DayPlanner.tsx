import { DragEvent, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDownToLine,
  Check,
  CopyPlus,
  GripVertical,
  MoreHorizontal,
  SlidersHorizontal,
} from 'lucide-react';
import { formatTime12Hour } from '../utils/anclaLogic';
import {
  PLANNER_MODE_META,
  PLANNER_MODE_ORDER,
  PLANNER_TODAY_KEY,
  PLANNER_TOMORROW_KEY,
  PlannerEnergyMode,
  PlannerEntries,
  countPlannerEntries,
  generateHalfHourSlots,
  getCurrentHalfHourKey,
} from '../utils/dayPlanner';

interface DayPlannerProps {
  entries: PlannerEntries;
  currentMinutesOfDay: number;
  onChangeText: (slotKey: string, text: string) => void;
  onToggleDone: (slotKey: string) => void;
  onChangeMode: (slotKey: string, mode: PlannerEnergyMode | undefined) => void;
  onDuplicateAndPush: (slots: string[], sourceKey: string) => void;
  onPushForward30Min: (slots: string[], currentSlotKey: string) => void;
  onReorderRows: (orderedKeys: string[], fromKey: string, toKey: string) => void;
}

export function DayPlanner({
  entries,
  currentMinutesOfDay,
  onChangeText,
  onToggleDone,
  onChangeMode,
  onDuplicateAndPush,
  onPushForward30Min,
  onReorderRows,
}: DayPlannerProps) {
  const [showFullDay, setShowFullDay] = useState(false);
  const [showAllModesMenu, setShowAllModesMenu] = useState(false);
  const [openRowMenuKey, setOpenRowMenuKey] = useState<string | null>(null);
  const [draggingKey, setDraggingKey] = useState<string | null>(null);
  const [dragOverKey, setDragOverKey] = useState<string | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);
  const currentRowRef = useRef<HTMLDivElement | null>(null);
  const autoScrolledRef = useRef(false);

  const slots = useMemo(
    () => (showFullDay ? generateHalfHourSlots(0, 23) : generateHalfHourSlots(6, 22)),
    [showFullDay]
  );

  const orderedKeys = useMemo(
    () => [PLANNER_TODAY_KEY, ...slots, PLANNER_TOMORROW_KEY],
    [slots]
  );

  const currentSlotKey = getCurrentHalfHourKey(currentMinutesOfDay);
  const { filled, done } = useMemo(() => countPlannerEntries(entries), [entries]);

  // Gently scroll the planner list once on load so the current half hour is visible
  useEffect(() => {
    if (autoScrolledRef.current) return;
    const container = listRef.current;
    const row = currentRowRef.current;
    if (!container || !row) return;
    autoScrolledRef.current = true;
    const offset = row.offsetTop - container.clientHeight / 2 + row.clientHeight / 2;
    container.scrollTop = Math.max(0, offset);
  }, [currentSlotKey, slots]);

  // Close individual row menu on Escape
  useEffect(() => {
    if (!openRowMenuKey) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenRowMenuKey(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [openRowMenuKey]);

  const handleDragStart = (e: DragEvent<HTMLElement>, key: string) => {
    setDraggingKey(key);
    setDragOverKey(key);
    e.dataTransfer.effectAllowed = 'move';
    try {
      e.dataTransfer.setData('text/plain', key);
    } catch {
      // Ignore synthetic drag environments
    }
  };

  const handleDragOver = (e: DragEvent<HTMLDivElement>, key: string) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverKey !== key) {
      setDragOverKey(key);
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>, targetKey: string) => {
    e.preventDefault();
    const sourceKey =
      draggingKey ||
      (() => {
        try {
          return e.dataTransfer.getData('text/plain');
        } catch {
          return '';
        }
      })();
    if (sourceKey && sourceKey !== targetKey) {
      onReorderRows(orderedKeys, sourceKey, targetKey);
    }
    setDraggingKey(null);
    setDragOverKey(null);
  };

  const handleDragEnd = () => {
    setDraggingKey(null);
    setDragOverKey(null);
  };

  const renderRow = (rowKey: string, options?: { isSpecial?: 'today' | 'tomorrow' }) => {
    const entry = entries[rowKey] ?? { text: '', done: false };
    const hasText = entry.text.trim().length > 0;
    const canDuplicate = Boolean(
      options?.isSpecial !== 'tomorrow' && (hasText || entry.mode)
    );
    const isSpecial = options?.isSpecial;
    const isCurrent = !isSpecial && rowKey === currentSlotKey;
    const isDragging = draggingKey === rowKey;
    const isDragOver = dragOverKey === rowKey && draggingKey !== null && draggingKey !== rowKey;
    const modeMeta = entry.mode ? PLANNER_MODE_META[entry.mode] : null;
    const isRowMenuVisible = showAllModesMenu || openRowMenuKey === rowKey;

    const label =
      isSpecial === 'today'
        ? 'Para hoy'
        : isSpecial === 'tomorrow'
          ? 'Mañana'
          : formatTime12Hour(rowKey);

    const placeholder =
      isSpecial === 'today'
        ? 'Pendiente traído de ayer...'
        : isSpecial === 'tomorrow'
          ? 'Se llena si empujas al final...'
          : 'Una tarea...';

    const rowBgClass = isDragOver
      ? 'ring-2 ring-[#6B8E78] bg-[#ECF2EE]'
      : modeMeta
        ? `${modeMeta.rowClass}${isCurrent ? ' ring-1 ring-[#6B8E78]/50' : ''}`
        : isSpecial === 'today'
          ? 'bg-[#F5F8F6]'
          : isSpecial === 'tomorrow'
            ? 'bg-[#F2EFE7]/75'
            : isCurrent
              ? 'bg-[#ECF2EE]/80'
              : 'hover:bg-[#FAF8F4]/80';

    return (
      <div
        key={rowKey}
        ref={isCurrent ? currentRowRef : undefined}
        data-slot={rowKey}
        data-current={isCurrent ? 'true' : undefined}
        data-mode={entry.mode ?? undefined}
        draggable
        onDragStart={(e) => handleDragStart(e, rowKey)}
        onDragOver={(e) => handleDragOver(e, rowKey)}
        onDrop={(e) => handleDrop(e, rowKey)}
        onDragEnd={handleDragEnd}
        className={`py-1.5 px-1.5 -mx-0.5 rounded-xl transition-colors ${
          isDragging ? 'opacity-45' : ''
        } ${rowBgClass}`}
      >
        <div className="flex items-center gap-1.5">
          <span
            title="Arrastra para reordenar"
            aria-hidden="true"
            className="inline-flex items-center justify-center w-4 h-6 text-[#A39E93] hover:text-[#587864] cursor-grab active:cursor-grabbing shrink-0"
          >
            <GripVertical className="w-3.5 h-3.5" />
          </span>

          <button
            type="button"
            onClick={() => onToggleDone(rowKey)}
            disabled={!hasText}
            aria-pressed={entry.done}
            aria-label={
              entry.done ? `Marcar pendiente ${label}` : `Completar tarea de ${label}`
            }
            className={`min-h-[28px] min-w-[28px] flex items-center justify-center rounded-full shrink-0 transition-colors ${
              hasText ? 'cursor-pointer' : 'cursor-default opacity-45'
            }`}
          >
            <span
              className={`w-4 h-4 rounded-full border flex items-center justify-center transition-colors ${
                entry.done && hasText
                  ? 'bg-[#6B8E78] border-[#6B8E78] text-white'
                  : 'border-[#CFCAC0] bg-[#FAF8F4]'
              }`}
            >
              {entry.done && hasText ? (
                <Check className="w-2.5 h-2.5" strokeWidth={2.75} />
              ) : null}
            </span>
          </button>

          <span
            className={`text-[11px] w-[62px] shrink-0 whitespace-nowrap ${
              isSpecial
                ? 'font-semibold text-[#587864]'
                : isCurrent
                  ? 'font-mono tabular-nums font-semibold text-[#2F4A39]'
                  : 'font-mono tabular-nums text-[#757C77]'
            }`}
          >
            {label}
          </span>

          <input
            type="text"
            value={entry.text}
            onChange={(e) => onChangeText(rowKey, e.target.value)}
            onDragStart={(e) => e.stopPropagation()}
            aria-label={`Tarea para ${label}`}
            placeholder={placeholder}
            className={`flex-1 min-w-0 bg-transparent text-xs sm:text-[13px] placeholder:text-[#A39E93] focus:outline-none py-1 px-1.5 rounded-lg focus:bg-white/90 focus:ring-1 focus:ring-[#6B8E78]/40 ${
              entry.done && hasText
                ? 'line-through text-[#8A8F8B]'
                : 'text-[#2D312E]'
            }`}
          />

          <button
            type="button"
            onClick={() =>
              setOpenRowMenuKey((prev) => (prev === rowKey ? null : rowKey))
            }
            aria-expanded={openRowMenuKey === rowKey}
            aria-label={`Opciones de ${label}`}
            title="Cambiar modo o duplicar"
            className={`min-h-[26px] px-1.5 inline-flex items-center justify-center gap-1 rounded-full text-[10px] font-medium transition-colors cursor-pointer shrink-0 ${
              modeMeta
                ? `${modeMeta.badgeTextClass} hover:bg-black/5`
                : openRowMenuKey === rowKey
                  ? 'bg-[#ECE8DF] text-[#2D312E]'
                  : 'text-[#8A8F8B] hover:text-[#2D312E] hover:bg-black/5'
            }`}
          >
            {modeMeta ? (
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: modeMeta.dotColor }}
                aria-hidden="true"
              />
            ) : null}
            <MoreHorizontal className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          </button>
        </div>

        {/* Inline switch menu: Focus / Fácil / RE + Duplicate & push */}
        {isRowMenuVisible ? (
          <div
            data-slot-menu={rowKey}
            className="mt-1.5 ml-[46px] mr-1 flex flex-wrap items-center justify-between gap-1.5 pt-1 border-t border-black/5"
          >
            <div
              role="group"
              aria-label={`Tipo de bloque para ${label}`}
              className="inline-flex items-center rounded-full bg-white/75 border border-[#DFD8C8] p-0.5 gap-0.5"
            >
              {PLANNER_MODE_ORDER.map((modeKey) => {
                const meta = PLANNER_MODE_META[modeKey];
                const isSelected = entry.mode === modeKey;
                return (
                  <button
                    key={modeKey}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => onChangeMode(rowKey, isSelected ? undefined : modeKey)}
                    className={`min-h-[24px] inline-flex items-center gap-1 rounded-full px-2 text-[10px] font-medium transition-colors cursor-pointer whitespace-nowrap border ${
                      isSelected
                        ? meta.activePillClass
                        : 'border-transparent text-[#656C67] hover:text-[#2D312E]'
                    }`}
                  >
                    <span
                      className="w-1.5 h-1.5 rounded-full shrink-0"
                      style={{ backgroundColor: meta.dotColor }}
                      aria-hidden="true"
                    />
                    <span>{meta.shortLabel}</span>
                  </button>
                );
              })}
            </div>

            {isSpecial !== 'tomorrow' ? (
              <button
                type="button"
                disabled={!canDuplicate}
                onClick={() => onDuplicateAndPush(slots, rowKey)}
                title="Duplicar esta tarea en la siguiente media hora y empujar todo hacia abajo"
                className="min-h-[26px] inline-flex items-center gap-1 rounded-full border border-[#DFD8C8] bg-white/80 hover:bg-[#EFECE4] disabled:opacity-40 px-2 text-[10px] font-medium text-[#2D312E] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <CopyPlus className="w-3 h-3 shrink-0" aria-hidden="true" />
                <span>Duplicar ↓</span>
              </button>
            ) : null}
          </div>
        ) : null}
      </div>
    );
  };

  return (
    <section
      aria-label="Planeador del día por media hora"
      className="bg-white rounded-3xl border border-[#E7E3DA] p-5 sm:p-6 shadow-[0_2px_16px_rgba(45,49,46,0.03)] space-y-3"
    >
      <div className="flex flex-wrap items-start justify-between gap-2.5">
        <div className="space-y-0.5 min-w-0">
          <h2
            className="font-display text-lg font-medium text-[#2D312E]"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Planeador del día
          </h2>
          <p className="text-xs text-[#656C67] leading-relaxed">
            {filled > 0
              ? `${done}/${filled} completadas · arrastra para reordenar`
              : 'Arrastra para reordenar o empuja todo +30 min.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              setShowAllModesMenu((prev) => !prev);
              setOpenRowMenuKey(null);
            }}
            aria-pressed={showAllModesMenu}
            title="Mostrar switch Focus / Fácil / RE y duplicar en cada media hora"
            className={`min-h-[32px] inline-flex items-center gap-1 rounded-full border px-2.5 text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
              showAllModesMenu
                ? 'border-[#BFAADF] bg-[#EFE8F8] text-[#3F2E5E]'
                : 'border-[#E2DDD2] bg-[#FAF8F4] hover:bg-[#EFECE4] text-[#4B514D]'
            }`}
          >
            <SlidersHorizontal className="w-3 h-3 shrink-0" aria-hidden="true" />
            <span>Modos</span>
          </button>

          <button
            type="button"
            onClick={() => onPushForward30Min(slots, currentSlotKey)}
            title="Empujar tareas desde la hora actual media hora hacia abajo"
            className="min-h-[32px] inline-flex items-center gap-1 rounded-full border border-[#C9D9CE] bg-[#ECF2EE] hover:bg-[#DFEBE3] px-2.5 text-[11px] font-medium text-[#2F4A39] transition-colors cursor-pointer whitespace-nowrap"
          >
            <ArrowDownToLine className="w-3 h-3 shrink-0" aria-hidden="true" />
            <span>+30 min</span>
          </button>

          <button
            type="button"
            onClick={() => {
              autoScrolledRef.current = false;
              setShowFullDay((prev) => !prev);
            }}
            className="min-h-[32px] rounded-full border border-[#E2DDD2] bg-[#FAF8F4] hover:bg-[#EFECE4] px-2.5 text-[11px] font-medium text-[#4B514D] transition-colors cursor-pointer whitespace-nowrap"
          >
            {showFullDay ? '6 AM – 10 PM' : 'Ver 24 h'}
          </button>
        </div>
      </div>

      {/* Subtle color key */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-[#757C77]">
        {PLANNER_MODE_ORDER.map((modeKey) => {
          const meta = PLANNER_MODE_META[modeKey];
          return (
            <span key={modeKey} className="inline-flex items-center gap-1">
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: meta.dotColor }}
                aria-hidden="true"
              />
              <span>{meta.label}</span>
            </span>
          );
        })}
      </div>

      {/* Special pinned first row: Para hoy (auto-filled from yesterday's Mañana) */}
      <div className="space-y-1 border-t border-[#F0ECE3] pt-2">
        {renderRow(PLANNER_TODAY_KEY, { isSpecial: 'today' })}
      </div>

      {/* Scrollable half-hour slots */}
      <div
        ref={listRef}
        className="relative max-h-[370px] overflow-y-auto pr-1 divide-y divide-[#F2EEE5] border-y border-[#F0ECE3]"
      >
        {slots.map((timeHHMM) => renderRow(timeHHMM))}
      </div>

      {/* Special pinned last row: Mañana (collects overflow and carries over to Para hoy) */}
      <div className="space-y-1">
        {renderRow(PLANNER_TOMORROW_KEY, { isSpecial: 'tomorrow' })}
      </div>
    </section>
  );
}
