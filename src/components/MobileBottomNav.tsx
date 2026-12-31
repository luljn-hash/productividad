import { CalendarDays, ListChecks, Sprout, Sun, Timer } from 'lucide-react';

export type MobileNavViewMode = 'routine' | 'planner' | 'pomodoro' | 'habits' | 'areas';

interface MobileBottomNavProps {
  activeView: string;
  pomodoroRunning: boolean;
  onSelectView: (view: MobileNavViewMode) => void;
}

const ITEMS: Array<{
  id: MobileNavViewMode;
  label: string;
  Icon: typeof Sun;
}> = [
  { id: 'routine', label: 'Hoy', Icon: Sun },
  { id: 'planner', label: 'Planeador', Icon: CalendarDays },
  { id: 'pomodoro', label: 'Pomodoro', Icon: Timer },
  { id: 'habits', label: 'Hábitos', Icon: ListChecks },
  { id: 'areas', label: 'Áreas', Icon: Sprout },
];

export function MobileBottomNav({
  activeView,
  pomodoroRunning,
  onSelectView,
}: MobileBottomNavProps) {
  return (
    <nav
      aria-label="Navegación principal móvil"
      data-testid="mobile-bottom-nav"
      className="md:hidden fixed bottom-0 inset-x-0 z-40 border-t border-[#E5E1D8] bg-[#F7F5F0]/95 backdrop-blur-lg pb-safe"
    >
      <div className="grid grid-cols-5 items-stretch px-1 pt-1">
        {ITEMS.map(({ id, label, Icon }) => {
          const isActive = activeView === id;
          return (
            <button
              key={id}
              type="button"
              data-testid={`mobile-nav-${id}`}
              aria-current={isActive ? 'page' : undefined}
              onClick={() => onSelectView(id)}
              className={`relative min-h-[48px] flex flex-col items-center justify-center gap-0.5 rounded-2xl px-1 transition-all active:scale-[0.96] cursor-pointer touch-manipulation select-none ${
                isActive
                  ? 'text-[#2F4A39]'
                  : 'text-[#656C67] hover:text-[#2D312E]'
              }`}
            >
              <span
                className={`relative flex items-center justify-center w-10 h-6 rounded-full transition-colors ${
                  isActive ? 'bg-[#ECF2EE]' : ''
                }`}
              >
                <Icon
                  className="w-[18px] h-[18px]"
                  strokeWidth={isActive ? 2.2 : 1.8}
                  aria-hidden="true"
                />
                {id === 'pomodoro' && pomodoroRunning ? (
                  <span
                    aria-hidden="true"
                    className="absolute -top-0.5 right-1.5 w-2 h-2 rounded-full bg-[#6B8E78] ring-2 ring-[#F7F5F0]"
                  />
                ) : null}
              </span>
              <span
                className={`text-[10.5px] leading-tight whitespace-nowrap ${
                  isActive ? 'font-semibold' : 'font-medium'
                }`}
              >
                {label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
