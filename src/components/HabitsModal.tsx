import { FormEvent, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Check, Download, Plus, RotateCcw, Trash2, X } from 'lucide-react';
import {
  HourlyHabit,
  PriorityHabit,
  sortHourlyHabits,
} from '../utils/habitsAndExport';
import { HabitListTab } from './ActiveHabitsStrip';

function AutoResizeHabitInput({
  value,
  onChange,
  ariaLabel,
  className,
}: {
  value: string;
  onChange: (nextValue: string) => void;
  ariaLabel: string;
  className: string;
}) {
  const ref = useRef<HTMLTextAreaElement | null>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const resize = () => {
      el.style.height = 'auto';
      el.style.height = `${el.scrollHeight}px`;
    };
    resize();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(resize);
    observer.observe(el);
    return () => observer.disconnect();
  }, [value]);

  return (
    <textarea
      ref={ref}
      rows={1}
      aria-label={ariaLabel}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          e.currentTarget.blur();
        }
      }}
      className={`resize-none overflow-hidden leading-snug ${className}`}
    />
  );
}

interface HabitsModalProps {
  isOpen: boolean;
  initialTab: HabitListTab;
  priorityHabits: PriorityHabit[];
  hourlyHabits: HourlyHabit[];
  onClose: () => void;
  onTogglePriority: (id: string) => void;
  onUpdatePriorityText: (id: string, text: string) => void;
  onAddPriority: (text: string) => void;
  onDeletePriority: (id: string) => void;
  onToggleHourly: (id: string) => void;
  onUpdateHourly: (id: string, patch: { timeHHMM?: string; text?: string }) => void;
  onAddHourly: (timeHHMM: string, text: string) => void;
  onDeleteHourly: (id: string) => void;
  onExportNow: () => void;
  onFinishAndStartNewDay: () => void;
}

export function HabitsModal({
  isOpen,
  initialTab,
  priorityHabits,
  hourlyHabits,
  onClose,
  onTogglePriority,
  onUpdatePriorityText,
  onAddPriority,
  onDeletePriority,
  onToggleHourly,
  onUpdateHourly,
  onAddHourly,
  onDeleteHourly,
  onExportNow,
  onFinishAndStartNewDay,
}: HabitsModalProps) {
  const [activeTab, setActiveTab] = useState<HabitListTab>(initialTab);
  const [newPriorityText, setNewPriorityText] = useState('');
  const [newHourlyTime, setNewHourlyTime] = useState('09:00');
  const [newHourlyText, setNewHourlyText] = useState('');

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab, isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) {
    return null;
  }

  const handleAddPriority = (e: FormEvent) => {
    e.preventDefault();
    const clean = newPriorityText.trim();
    if (!clean) return;
    onAddPriority(clean);
    setNewPriorityText('');
  };

  const handleAddHourly = (e: FormEvent) => {
    e.preventDefault();
    const clean = newHourlyText.trim();
    if (!clean) return;
    onAddHourly(newHourlyTime || '09:00', clean);
    setNewHourlyText('');
  };

  const sortedHourly = sortHourlyHabits(hourlyHabits);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#2D312E]/35 backdrop-blur-[2px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="habits-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="w-full sm:max-w-2xl max-h-[90vh] sm:max-h-[92vh] flex flex-col bg-white rounded-t-3xl sm:rounded-3xl border border-[#E7E3DA] shadow-2xl overflow-hidden animate-gentle-in">
        {/* Header */}
        <div className="px-5 pt-5 pb-3 border-b border-[#F0ECE3] flex items-center justify-between gap-3">
          <div>
            <h2
              id="habits-modal-title"
              className="font-display text-xl font-medium text-[#2D312E]"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Mis listas de hábitos
            </h2>
            <p className="text-xs text-[#656C67] mt-0.5">
              En la pantalla principal solo sale uno de cada lista.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar listas de hábitos"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full hover:bg-[#F5F2EB] text-[#656C67] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="px-5 pt-3">
          <div
            className="grid grid-cols-2 gap-1 p-1 bg-[#F4F1EA] rounded-2xl"
            role="tablist"
            aria-label="Tipo de lista de hábitos"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'priority'}
              onClick={() => setActiveTab('priority')}
              className={`min-h-[42px] rounded-xl text-xs sm:text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                activeTab === 'priority'
                  ? 'bg-white text-[#2D312E] shadow-xs'
                  : 'text-[#656C67] hover:text-[#2D312E]'
              }`}
            >
              Fundamentales ({priorityHabits.filter((h) => h.done).length}/
              {priorityHabits.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'hourly'}
              onClick={() => setActiveTab('hourly')}
              className={`min-h-[42px] rounded-xl text-xs sm:text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                activeTab === 'hourly'
                  ? 'bg-white text-[#2D312E] shadow-xs'
                  : 'text-[#656C67] hover:text-[#2D312E]'
              }`}
            >
              Por hora ({hourlyHabits.filter((h) => h.done).length}/
              {hourlyHabits.length})
            </button>
          </div>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3">
          {activeTab === 'priority' ? (
            <>
              <ul className="space-y-2">
                {priorityHabits.map((habit, idx) => (
                  <li
                    key={habit.id}
                    className="flex items-center gap-2 rounded-2xl bg-[#FAF8F4] border border-[#EDE9DF] px-2.5 py-1.5"
                  >
                    <button
                      type="button"
                      onClick={() => onTogglePriority(habit.id)}
                      aria-pressed={habit.done}
                      aria-label={
                        habit.done
                          ? `Desmarcar "${habit.text}"`
                          : `Marcar "${habit.text}"`
                      }
                      className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-full cursor-pointer shrink-0"
                    >
                      <span
                        className={`w-5 h-5 rounded-full border flex items-center justify-center transition-colors ${
                          habit.done
                            ? 'bg-[#6B8E78] border-[#6B8E78] text-white'
                            : 'border-[#CFCAC0] bg-white'
                        }`}
                      >
                        {habit.done ? (
                          <Check className="w-3 h-3" strokeWidth={2.5} />
                        ) : null}
                      </span>
                    </button>

                    <AutoResizeHabitInput
                      ariaLabel={`Texto del hábito fundamental ${idx + 1}`}
                      value={habit.text}
                      onChange={(nextValue) => onUpdatePriorityText(habit.id, nextValue)}
                      className={`flex-1 min-w-0 bg-transparent text-sm focus:outline-none py-1 ${
                        habit.done ? 'line-through text-[#8A8F8B]' : 'text-[#2D312E]'
                      }`}
                    />

                    <button
                      type="button"
                      onClick={() => onDeletePriority(habit.id)}
                      aria-label={`Eliminar hábito "${habit.text}"`}
                      className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-full hover:bg-[#ECE8DF] text-[#7A7E79] cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </li>
                ))}
              </ul>

              <form onSubmit={handleAddPriority} className="flex gap-2 pt-2">
                <label htmlFor="new-priority-habit" className="sr-only">
                  Nuevo hábito prioritario
                </label>
                <input
                  id="new-priority-habit"
                  type="text"
                  value={newPriorityText}
                  onChange={(e) => setNewPriorityText(e.target.value)}
                  placeholder="Agregar nuevo hábito prioritario..."
                  className="flex-1 min-w-0 min-h-[44px] rounded-2xl border border-[#E5E1D8] bg-[#FAF8F4] px-3.5 py-2 text-sm text-[#2D312E] placeholder:text-[#A39E93] focus:border-[#6B8E78] focus:outline-none"
                />
                <button
                  type="submit"
                  className="min-h-[44px] inline-flex items-center justify-center gap-1 rounded-2xl bg-[#6B8E78] hover:bg-[#587864] text-white text-sm font-medium px-4 cursor-pointer shrink-0"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  <span>Añadir</span>
                </button>
              </form>
            </>
          ) : (
            <>
              <ul className="space-y-2">
                {sortedHourly.map((habit, idx) => (
                  <li
                    key={habit.id}
                    className="flex flex-wrap sm:flex-nowrap items-center gap-x-2 gap-y-1 rounded-2xl bg-[#FAF8F4] border border-[#EDE9DF] px-2.5 py-2"
                  >
                    <button
                      type="button"
                      onClick={() => onToggleHourly(habit.id)}
                      aria-pressed={habit.done}
                      aria-label={
                        habit.done
                          ? `Desmarcar "${habit.text}"`
                          : `Marcar "${habit.text}"`
                      }
                      className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-full cursor-pointer shrink-0 order-1"
                    >
                      <span
                        className={`w-5 h-5 rounded-full border flex items-center justify-center transition-colors ${
                          habit.done
                            ? 'bg-[#6B8E78] border-[#6B8E78] text-white'
                            : 'border-[#CFCAC0] bg-white'
                        }`}
                      >
                        {habit.done ? (
                          <Check className="w-3 h-3" strokeWidth={2.5} />
                        ) : null}
                      </span>
                    </button>

                    <input
                      type="time"
                      aria-label={`Hora del hábito ${idx + 1}`}
                      value={habit.timeHHMM}
                      onChange={(e) =>
                        onUpdateHourly(habit.id, { timeHHMM: e.target.value })
                      }
                      className="w-[124px] shrink-0 rounded-xl border border-[#E5E1D8] bg-white px-2.5 py-1.5 text-xs font-mono tabular-nums text-[#2D312E] focus:border-[#6B8E78] focus:outline-none order-2"
                    />

                    <AutoResizeHabitInput
                      ariaLabel={`Texto del hábito por hora ${idx + 1}`}
                      value={habit.text}
                      onChange={(nextValue) =>
                        onUpdateHourly(habit.id, { text: nextValue })
                      }
                      className={`w-full sm:w-auto sm:flex-1 min-w-0 bg-transparent text-sm focus:outline-none py-1 pl-10 sm:pl-0 order-4 sm:order-3 ${
                        habit.done ? 'line-through text-[#8A8F8B]' : 'text-[#2D312E]'
                      }`}
                    />

                    <button
                      type="button"
                      onClick={() => onDeleteHourly(habit.id)}
                      aria-label={`Eliminar hábito "${habit.text}"`}
                      className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-full hover:bg-[#ECE8DF] text-[#7A7E79] cursor-pointer shrink-0 ml-auto sm:ml-0 order-3 sm:order-4"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </li>
                ))}
              </ul>

              <form onSubmit={handleAddHourly} className="flex flex-wrap sm:flex-nowrap gap-2 pt-2">
                <label htmlFor="new-hourly-time" className="sr-only">
                  Hora del nuevo hábito
                </label>
                <input
                  id="new-hourly-time"
                  type="time"
                  value={newHourlyTime}
                  onChange={(e) => setNewHourlyTime(e.target.value)}
                  className="min-h-[44px] w-[124px] rounded-2xl border border-[#E5E1D8] bg-[#FAF8F4] px-2.5 py-2 text-xs font-mono tabular-nums text-[#2D312E] focus:border-[#6B8E78] focus:outline-none shrink-0"
                />
                <label htmlFor="new-hourly-text" className="sr-only">
                  Nuevo hábito por hora
                </label>
                <input
                  id="new-hourly-text"
                  type="text"
                  value={newHourlyText}
                  onChange={(e) => setNewHourlyText(e.target.value)}
                  placeholder="Agregar hábito programado..."
                  className="flex-1 min-w-[140px] min-h-[44px] rounded-2xl border border-[#E5E1D8] bg-[#FAF8F4] px-3.5 py-2 text-sm text-[#2D312E] placeholder:text-[#A39E93] focus:border-[#6B8E78] focus:outline-none"
                />
                <button
                  type="submit"
                  className="min-h-[44px] inline-flex items-center justify-center gap-1 rounded-2xl bg-[#6B8E78] hover:bg-[#587864] text-white text-sm font-medium px-4 cursor-pointer shrink-0"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  <span>Añadir</span>
                </button>
              </form>
            </>
          )}
        </div>

        {/* Footer actions */}
        <div className="px-5 py-3.5 border-t border-[#F0ECE3] bg-[#FAF8F4] flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={onExportNow}
            className="min-h-[42px] inline-flex items-center gap-1.5 rounded-full border border-[#DDE5DF] bg-white hover:bg-[#ECF2EE] px-4 py-2 text-xs font-medium text-[#466351] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Exportar resumen (.txt)</span>
          </button>

          <button
            type="button"
            onClick={onFinishAndStartNewDay}
            className="min-h-[42px] inline-flex items-center gap-1.5 rounded-full bg-[#2D312E] hover:bg-[#1F2220] px-4 py-2 text-xs font-medium text-[#F7F5F0] transition-colors cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Exportar y nuevo día</span>
          </button>
        </div>
      </div>
    </div>
  );
}
