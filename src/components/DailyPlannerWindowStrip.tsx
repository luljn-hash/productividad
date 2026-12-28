import { useEffect, useMemo, useState } from 'react';
import { ArrowDownRight, Check, StickyNote, X } from 'lucide-react';
import { formatTime12Hour } from '../utils/anclaLogic';
import {
  PLANNER_MODE_META,
  PlannerEntries,
  getPlannerWindowSlots,
} from '../utils/dayPlanner';

interface DailyPlannerWindowStripProps {
  entries: PlannerEntries;
  minutesOfDay: number;
  onChangeText: (slotKey: string, text: string) => void;
  onToggleDone: (slotKey: string) => void;
  onChangeNote?: (slotKey: string, note: string) => void;
  onOpenFullPlanner?: () => void;
}

function formatOffsetLabel(offset: number): string {
  if (offset === 0) return 'Ahora';
  const totalMinutes = Math.abs(offset) * 30;
  const sign = offset < 0 ? '−' : '+';
  if (totalMinutes === 60) return `${sign}1 h`;
  return `${sign}${totalMinutes} min`;
}

export function DailyPlannerWindowStrip({
  entries,
  minutesOfDay,
  onChangeText,
  onToggleDone,
  onChangeNote,
  onOpenFullPlanner,
}: DailyPlannerWindowStripProps) {
  const [openNoteSlotKey, setOpenNoteSlotKey] = useState<string | null>(null);

  const windowSlots = useMemo(
    () => getPlannerWindowSlots(minutesOfDay, 2),
    [minutesOfDay]
  );

  const currentSlot = windowSlots.find((s) => s.isCurrent) ?? windowSlots[0];
  const neighborSlots = windowSlots.filter((s) => s.slotKey !== currentSlot?.slotKey);

  useEffect(() => {
    if (!openNoteSlotKey) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenNoteSlotKey(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [openNoteSlotKey]);

  const renderSlotCard = (
    slotKey: string,
    offset: number,
    isCurrent: boolean,
    compact = false
  ) => {
    const entry = entries[slotKey] ?? { text: '', done: false };
    const hasText = entry.text.trim().length > 0;
    const hasNote = Boolean(entry.note && entry.note.trim().length > 0);
    const isNoteOpen = openNoteSlotKey === slotKey;
    const modeMeta = entry.mode ? PLANNER_MODE_META[entry.mode] : null;
    const timeLabel = formatTime12Hour(slotKey);
    const offsetLabel = formatOffsetLabel(offset);

    const cardSurface = isCurrent
      ? 'bg-[#ECF2EE] border-[#6B8E78]/65 shadow-[0_2px_10px_rgba(107,142,120,0.12)]'
      : modeMeta
        ? `${modeMeta.rowClass} border-[#E2DDD2]/80`
        : 'bg-[#FAF8F4] border-[#E7E3DA] hover:border-[#D4CFC4]';

    return (
      <div
        key={slotKey}
        data-testid={`window-slot-${slotKey}`}
        data-window-current={isCurrent ? 'true' : undefined}
        className={`rounded-2xl border transition-colors min-w-0 flex flex-col justify-between ${
          isCurrent ? 'px-3.5 py-2.5 gap-1.5' : compact ? 'px-2.5 py-1.5 gap-1' : 'px-2.5 py-2 gap-1'
        } ${cardSurface}`}
      >
        <div className="flex items-center justify-between gap-1.5 min-w-0">
          <div className="flex items-center gap-1.5 min-w-0">
            <span
              className={`font-mono tabular-nums whitespace-nowrap ${
                isCurrent
                  ? 'text-[11px] font-semibold text-[#2F4A39]'
                  : 'text-[10px] font-medium text-[#656C67]'
              }`}
            >
              {timeLabel}
            </span>
            {isCurrent ? (
              <span className="rounded-full bg-[#6B8E78] text-white px-1.5 py-0.5 text-[9.5px] font-semibold leading-none whitespace-nowrap">
                {offsetLabel}
              </span>
            ) : (
              <span className="text-[9.5px] text-[#8A8F8B] whitespace-nowrap">
                {offsetLabel}
              </span>
            )}
            {modeMeta ? (
              <span
                title={modeMeta.label}
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: modeMeta.dotColor }}
                aria-hidden="true"
              />
            ) : null}
          </div>

          <div className="flex items-center gap-0.5 shrink-0">
            {onChangeNote ? (
              <button
                type="button"
                data-testid={`window-note-btn-${slotKey}`}
                aria-expanded={isNoteOpen}
                aria-label={
                  hasNote
                    ? `Ver o editar nota de ${timeLabel}`
                    : `Agregar nota a ${timeLabel}`
                }
                title={hasNote ? 'Ver o editar nota' : 'Agregar nota'}
                onClick={() =>
                  setOpenNoteSlotKey((prev) => (prev === slotKey ? null : slotKey))
                }
                className={`min-h-[22px] min-w-[22px] inline-flex items-center justify-center rounded-full border transition-colors cursor-pointer ${
                  isNoteOpen || hasNote
                    ? 'border-[#C9D9CE] bg-white text-[#2F4A39]'
                    : 'border-transparent text-[#8A8F8B] hover:text-[#2D312E] hover:bg-black/5'
                }`}
              >
                <StickyNote
                  className={isCurrent ? 'w-3 h-3' : 'w-2.5 h-2.5'}
                  fill={hasNote ? 'currentColor' : 'none'}
                  fillOpacity={hasNote ? 0.18 : 0}
                  aria-hidden="true"
                />
              </button>
            ) : null}

            <button
              type="button"
              onClick={() => onToggleDone(slotKey)}
              disabled={!hasText}
              aria-pressed={entry.done}
              aria-label={
                entry.done
                  ? `Marcar pendiente ${timeLabel}`
                  : `Completar tarea de ${timeLabel}`
              }
              className={`min-h-[22px] min-w-[22px] flex items-center justify-center rounded-full shrink-0 transition-colors ${
                hasText ? 'cursor-pointer' : 'cursor-default opacity-40'
              }`}
            >
              <span
                className={`rounded-full border flex items-center justify-center transition-colors ${
                  isCurrent ? 'w-4 h-4' : 'w-3.5 h-3.5'
                } ${
                  entry.done && hasText
                    ? 'bg-[#6B8E78] border-[#6B8E78] text-white'
                    : 'border-[#C6C0B4] bg-white'
                }`}
              >
                {entry.done && hasText ? (
                  <Check className="w-2.5 h-2.5" strokeWidth={2.75} />
                ) : null}
              </span>
            </button>
          </div>
        </div>

        <input
          type="text"
          data-testid={`window-input-${slotKey}`}
          value={entry.text}
          onChange={(e) => onChangeText(slotKey, e.target.value)}
          aria-label={`Actividad de ${timeLabel}`}
          placeholder={isCurrent ? '¿Qué toca ahora?' : 'Libre...'}
          className={`w-full min-w-0 bg-transparent rounded-lg px-1 -mx-1 py-0.5 focus:outline-none focus:bg-white/90 focus:ring-1 focus:ring-[#6B8E78]/45 ${
            isCurrent
              ? 'text-sm sm:text-[15px] font-semibold placeholder:text-[#6B8E78]/70 placeholder:font-normal'
              : 'text-[11.5px] font-medium placeholder:text-[#A39E93] placeholder:font-normal'
          } ${entry.done && hasText ? 'line-through text-[#8A8F8B]' : 'text-[#2D312E]'}`}
        />
      </div>
    );
  };

  const openNoteEntry = openNoteSlotKey ? entries[openNoteSlotKey] : null;

  return (
    <section
      data-testid="daily-planner-window-strip"
      aria-label="Ventana actual del planeador diario"
      className="bg-white rounded-3xl border border-[#E7E3DA] px-3.5 sm:px-4 py-3 shadow-[0_2px_12px_rgba(45,49,46,0.03)] space-y-2.5"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-semibold uppercase tracking-wide text-[#587864]">
          Ahora en tu día
        </span>
        {onOpenFullPlanner ? (
          <button
            type="button"
            onClick={onOpenFullPlanner}
            className="inline-flex items-center gap-1 rounded-full border border-[#E2DDD2] bg-[#FAF8F4] hover:bg-[#EFECE4] px-2.5 py-1 text-[10.5px] font-medium text-[#4B514D] transition-colors cursor-pointer whitespace-nowrap"
          >
            <span>Ver planeador</span>
            <ArrowDownRight className="w-3 h-3 shrink-0" aria-hidden="true" />
          </button>
        ) : null}
      </div>

      {/* Desktop: 5-column horizontal strip with enlarged center slot */}
      <div className="hidden md:grid grid-cols-[1fr_1fr_1.9fr_1fr_1fr] gap-2 items-stretch">
        {windowSlots.map((slot) =>
          renderSlotCard(slot.slotKey, slot.offset, slot.isCurrent)
        )}
      </div>

      {/* Mobile: current slot prominent on top + 4 neighbors in compact 2×2 grid */}
      <div className="md:hidden space-y-2">
        {currentSlot
          ? renderSlotCard(currentSlot.slotKey, currentSlot.offset, true)
          : null}
        <div className="grid grid-cols-2 gap-1.5">
          {neighborSlots.map((slot) =>
            renderSlotCard(slot.slotKey, slot.offset, false, true)
          )}
        </div>
      </div>

      {openNoteSlotKey && onChangeNote ? (
        <div
          data-testid={`window-note-drawer-${openNoteSlotKey}`}
          className="rounded-2xl border border-[#C9D9CE] bg-[#F5F8F6] px-3 py-2 space-y-1.5"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium text-[#2F4A39] flex items-center gap-1.5">
              <StickyNote className="w-3 h-3 shrink-0" aria-hidden="true" />
              <span>Nota · {formatTime12Hour(openNoteSlotKey)}</span>
              {openNoteEntry?.text?.trim() ? (
                <span className="text-[#656C67] font-normal truncate max-w-[240px]">
                  — {openNoteEntry.text.trim()}
                </span>
              ) : null}
            </span>
            <button
              type="button"
              onClick={() => setOpenNoteSlotKey(null)}
              aria-label="Cerrar nota"
              className="min-h-[22px] min-w-[22px] inline-flex items-center justify-center rounded-full text-[#656C67] hover:bg-black/5 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
          <textarea
            autoFocus
            rows={2}
            data-testid={`window-note-input-${openNoteSlotKey}`}
            value={openNoteEntry?.note ?? ''}
            onChange={(e) => onChangeNote(openNoteSlotKey, e.target.value)}
            placeholder="Escribe detalles, enlaces o recordatorios para este bloque..."
            className="w-full resize-y rounded-xl border border-[#D4E0D8] bg-white px-2.5 py-1.5 text-xs text-[#2D312E] placeholder:text-[#A39E93] focus:outline-none focus:ring-1 focus:ring-[#6B8E78]"
          />
        </div>
      ) : null}
    </section>
  );
}
