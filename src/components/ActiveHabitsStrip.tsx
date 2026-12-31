import { Check, ChevronRight, Clock } from 'lucide-react';
import { formatTime12Hour } from '../utils/anclaLogic';
import { HourlyHabit, PriorityHabit } from '../utils/habitsAndExport';

export type HabitListTab = 'priority' | 'hourly';

interface ActiveHabitsStripProps {
  priorityActive: {
    habit: PriorityHabit | null;
    doneCount: number;
    totalCount: number;
    allDone: boolean;
  };
  hourlyActive: {
    habit: HourlyHabit | null;
    doneCount: number;
    totalCount: number;
    allDone: boolean;
  };
  onTogglePriorityHabit: (id: string) => void;
  onToggleHourlyHabit: (id: string) => void;
  onOpenModal: (tab: HabitListTab) => void;
}

export function ActiveHabitsStrip({
  priorityActive,
  hourlyActive,
  onTogglePriorityHabit,
  onToggleHourlyHabit,
  onOpenModal,
}: ActiveHabitsStripProps) {
  return (
    <section
      aria-label="Hábitos activos de hoy"
      className="grid grid-cols-1 md:grid-cols-2 gap-2 sm:gap-3"
    >
      {/* Card 1: Single most important priority habit */}
      <div className="bg-white rounded-2xl border border-[#E7E3DA] px-3 py-2 sm:px-4 sm:py-3 shadow-[0_2px_12px_rgba(45,49,46,0.025)] flex items-center gap-2 sm:gap-3 min-w-0">
        {priorityActive.habit ? (
          <button
            type="button"
            onClick={() => onTogglePriorityHabit(priorityActive.habit!.id)}
            aria-pressed={priorityActive.habit.done}
            aria-label={
              priorityActive.habit.done
                ? `Desmarcar hábito prioritario: ${priorityActive.habit.text}`
                : `Completar hábito prioritario: ${priorityActive.habit.text}`
            }
            className="min-h-[38px] min-w-[38px] sm:min-h-[44px] sm:min-w-[44px] -ml-1.5 flex items-center justify-center rounded-full cursor-pointer shrink-0"
          >
            <span
              className={`w-5 h-5 rounded-full border flex items-center justify-center transition-colors ${
                priorityActive.habit.done
                  ? 'bg-[#6B8E78] border-[#6B8E78] text-white'
                  : 'border-[#CFCAC0] bg-[#FAF8F4]'
              }`}
            >
              {priorityActive.habit.done ? (
                <Check className="w-3 h-3" strokeWidth={2.5} />
              ) : null}
            </span>
          </button>
        ) : null}

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5 sm:gap-2 text-[10.5px] sm:text-[11px] text-[#656C67]">
            <span className="font-medium text-[#587864]">Hábito fundamental</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">
              {priorityActive.doneCount}/{priorityActive.totalCount}
            </span>
          </div>
          <p
            className={`text-[13px] sm:text-sm font-medium leading-snug line-clamp-1 sm:line-clamp-2 break-words ${
              priorityActive.allDone ? 'text-[#656C67]' : 'text-[#2D312E]'
            }`}
            title={priorityActive.habit && !priorityActive.allDone ? priorityActive.habit.text : undefined}
            data-testid="active-priority-habit-text"
          >
            {priorityActive.habit
              ? priorityActive.allDone
                ? 'Todos los hábitos fundamentales completados'
                : priorityActive.habit.text
              : 'Agrega tu primer hábito fundamental'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => onOpenModal('priority')}
          className="min-h-[34px] sm:min-h-[40px] inline-flex items-center gap-0.5 sm:gap-1 rounded-full bg-[#FAF8F4] hover:bg-[#F0ECE3] border border-[#E5E1D8] px-2.5 sm:px-3 py-1 sm:py-1.5 text-xs font-medium text-[#2D312E] transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <span>Lista</span>
          <ChevronRight className="w-3.5 h-3.5 text-[#656C67]" aria-hidden="true" />
        </button>
      </div>

      {/* Card 2: Single hourly / scheduled habit */}
      <div className="bg-white rounded-2xl border border-[#E7E3DA] px-3 py-2 sm:px-4 sm:py-3 shadow-[0_2px_12px_rgba(45,49,46,0.025)] flex items-center gap-2 sm:gap-3 min-w-0">
        {hourlyActive.habit ? (
          <button
            type="button"
            onClick={() => onToggleHourlyHabit(hourlyActive.habit!.id)}
            aria-pressed={hourlyActive.habit.done}
            aria-label={
              hourlyActive.habit.done
                ? `Desmarcar hábito por hora: ${hourlyActive.habit.text}`
                : `Completar hábito por hora: ${hourlyActive.habit.text}`
            }
            className="min-h-[38px] min-w-[38px] sm:min-h-[44px] sm:min-w-[44px] -ml-1.5 flex items-center justify-center rounded-full cursor-pointer shrink-0"
          >
            <span
              className={`w-5 h-5 rounded-full border flex items-center justify-center transition-colors ${
                hourlyActive.habit.done
                  ? 'bg-[#6B8E78] border-[#6B8E78] text-white'
                  : 'border-[#CFCAC0] bg-[#FAF8F4]'
              }`}
            >
              {hourlyActive.habit.done ? (
                <Check className="w-3 h-3" strokeWidth={2.5} />
              ) : null}
            </span>
          </button>
        ) : null}

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5 text-[10.5px] sm:text-[11px] text-[#656C67]">
            <Clock className="w-3 h-3 text-[#587864] shrink-0" aria-hidden="true" />
            <span className="font-medium text-[#587864]">
              {hourlyActive.habit
                ? formatTime12Hour(hourlyActive.habit.timeHHMM)
                : 'Por hora'}
            </span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">
              {hourlyActive.doneCount}/{hourlyActive.totalCount}
            </span>
          </div>
          <p
            className={`text-[13px] sm:text-sm font-medium leading-snug line-clamp-1 sm:line-clamp-2 break-words ${
              hourlyActive.allDone ? 'text-[#656C67]' : 'text-[#2D312E]'
            }`}
            title={hourlyActive.habit && !hourlyActive.allDone ? hourlyActive.habit.text : undefined}
            data-testid="active-hourly-habit-text"
          >
            {hourlyActive.habit
              ? hourlyActive.allDone
                ? 'Todos los hábitos por hora completados'
                : hourlyActive.habit.text
              : 'Agrega tu primer hábito por hora'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => onOpenModal('hourly')}
          className="min-h-[34px] sm:min-h-[40px] inline-flex items-center gap-0.5 sm:gap-1 rounded-full bg-[#FAF8F4] hover:bg-[#F0ECE3] border border-[#E5E1D8] px-2.5 sm:px-3 py-1 sm:py-1.5 text-xs font-medium text-[#2D312E] transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <span>Horarios</span>
          <ChevronRight className="w-3.5 h-3.5 text-[#656C67]" aria-hidden="true" />
        </button>
      </div>
    </section>
  );
}
