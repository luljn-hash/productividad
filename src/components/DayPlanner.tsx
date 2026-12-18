import { useEffect, useMemo, useRef, useState } from 'react';
import { Check } from 'lucide-react';
import { formatTime12Hour } from '../utils/anclaLogic';
import {
  PlannerEntries,
  countPlannerEntries,
  generateHalfHourSlots,
  getCurrentHalfHourKey,
} from '../utils/dayPlanner';

interface DayPlannerProps {
  entries: PlannerEntries;
  currentMinutesOfDay: number;
  onChangeText: (timeHHMM: string, text: string) => void;
  onToggleDone: (timeHHMM: string) => void;
}

export function DayPlanner({
  entries,
  currentMinutesOfDay,
  onChangeText,
  onToggleDone,
}: DayPlannerProps) {
  const [showFullDay, setShowFullDay] = useState(false);
  const listRef = useRef<HTMLDivElement | null>(null);
  const currentRowRef = useRef<HTMLDivElement | null>(null);
  const autoScrolledRef = useRef(false);

  const slots = useMemo(
    () => (showFullDay ? generateHalfHourSlots(0, 23) : generateHalfHourSlots(6, 22)),
    [showFullDay]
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

  return (
    <section
      aria-label="Planeador del día por media hora"
      className="bg-white rounded-3xl border border-[#E7E3DA] p-5 sm:p-6 shadow-[0_2px_16px_rgba(45,49,46,0.03)] space-y-3"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-0.5 min-w-0">
          <h2
            className="font-display text-lg font-medium text-[#2D312E]"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Planeador del día
          </h2>
          <p className="text-xs text-[#656C67] leading-relaxed">
            {filled > 0
              ? `Una tarea por cada media hora · ${done}/${filled} completadas`
              : 'Una tarea breve por cada media hora.'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            autoScrolledRef.current = false;
            setShowFullDay((prev) => !prev);
          }}
          className="min-h-[32px] shrink-0 rounded-full border border-[#E2DDD2] bg-[#FAF8F4] hover:bg-[#EFECE4] px-3 text-[11px] font-medium text-[#4B514D] transition-colors cursor-pointer whitespace-nowrap"
        >
          {showFullDay ? '6 AM – 10 PM' : 'Ver 24 h'}
        </button>
      </div>

      <div
        ref={listRef}
        className="relative max-h-[410px] overflow-y-auto pr-1 divide-y divide-[#F2EEE5] border-t border-[#F0ECE3]"
      >
        {slots.map((timeHHMM) => {
          const entry = entries[timeHHMM] ?? { text: '', done: false };
          const hasText = entry.text.trim().length > 0;
          const isCurrent = timeHHMM === currentSlotKey;

          return (
            <div
              key={timeHHMM}
              ref={isCurrent ? currentRowRef : undefined}
              data-slot={timeHHMM}
              data-current={isCurrent ? 'true' : undefined}
              className={`flex items-center gap-2 py-1.5 px-2 -mx-0.5 rounded-xl transition-colors ${
                isCurrent ? 'bg-[#ECF2EE]/80' : 'hover:bg-[#FAF8F4]/80'
              }`}
            >
              <button
                type="button"
                onClick={() => onToggleDone(timeHHMM)}
                disabled={!hasText}
                aria-pressed={entry.done}
                aria-label={
                  entry.done
                    ? `Marcar pendiente ${formatTime12Hour(timeHHMM)}`
                    : `Completar tarea de ${formatTime12Hour(timeHHMM)}`
                }
                className={`min-h-[30px] min-w-[30px] -ml-1 flex items-center justify-center rounded-full shrink-0 transition-colors ${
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
                className={`font-mono tabular-nums text-[11px] w-[60px] shrink-0 whitespace-nowrap ${
                  isCurrent ? 'font-semibold text-[#2F4A39]' : 'text-[#757C77]'
                }`}
              >
                {formatTime12Hour(timeHHMM)}
              </span>

              <input
                type="text"
                value={entry.text}
                onChange={(e) => onChangeText(timeHHMM, e.target.value)}
                aria-label={`Tarea para ${formatTime12Hour(timeHHMM)}`}
                placeholder="Una tarea..."
                className={`flex-1 min-w-0 bg-transparent text-xs sm:text-[13px] placeholder:text-[#B4B0A6] focus:outline-none py-1 px-1.5 rounded-lg focus:bg-white/90 focus:ring-1 focus:ring-[#6B8E78]/40 ${
                  entry.done && hasText
                    ? 'line-through text-[#8A8F8B]'
                    : 'text-[#2D312E]'
                }`}
              />
            </div>
          );
        })}
      </div>
    </section>
  );
}
