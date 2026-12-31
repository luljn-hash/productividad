import {
  BarChart3,
  CalendarDays,
  CalendarHeart,
  FileText,
  Languages,
  ListChecks,
  MoonStar,
  Sprout,
  Sun,
  Timer,
} from 'lucide-react';

export type DesktopNavViewMode =
  | 'routine'
  | 'planner'
  | 'pomodoro'
  | 'habits'
  | 'areas'
  | 'dashboard'
  | 'closing'
  | 'sunday'
  | 'dialogue'
  | 'script';

interface DesktopNavBarProps {
  activeView: DesktopNavViewMode;
  pomodoroRunning: boolean;
  isTodaySunday: boolean;
  onSelectView: (view: DesktopNavViewMode) => void;
}

type NavItemDef = {
  id: DesktopNavViewMode;
  label: string;
  Icon: typeof Sun;
};

const PRIMARY_ITEMS: NavItemDef[] = [
  { id: 'routine', label: 'Hoy', Icon: Sun },
  { id: 'planner', label: 'Planeador', Icon: CalendarDays },
  { id: 'pomodoro', label: 'Pomodoro', Icon: Timer },
  { id: 'habits', label: 'Hábitos', Icon: ListChecks },
  { id: 'areas', label: 'Áreas', Icon: Sprout },
];

const SECONDARY_ITEMS: NavItemDef[] = [
  { id: 'dashboard', label: 'Dashboard', Icon: BarChart3 },
  { id: 'closing', label: 'Cierre', Icon: MoonStar },
  { id: 'sunday', label: 'Domingo', Icon: CalendarHeart },
  { id: 'dialogue', label: 'Portugués', Icon: Languages },
  { id: 'script', label: 'Guion', Icon: FileText },
];

export function DesktopNavBar({
  activeView,
  pomodoroRunning,
  isTodaySunday,
  onSelectView,
}: DesktopNavBarProps) {
  const renderItem = ({ id, label, Icon }: NavItemDef) => {
    const isActive = activeView === id;
    return (
      <button
        key={id}
        type="button"
        data-testid={`desktop-nav-${id}`}
        aria-current={isActive ? 'page' : undefined}
        onClick={() => onSelectView(id)}
        className={`group relative flex-1 min-w-[66px] min-h-[52px] flex flex-col items-center justify-center gap-0.5 rounded-xl px-1.5 py-1 transition-all active:scale-[0.97] cursor-pointer select-none ${
          isActive
            ? 'text-[#2F4A39]'
            : 'text-[#656C67] hover:text-[#2D312E] hover:bg-black/5'
        }`}
      >
        <span
          className={`relative flex items-center justify-center w-11 h-7 rounded-full transition-colors ${
            isActive ? 'bg-[#ECF2EE]' : 'group-hover:bg-[#ECE8DF]/70'
          }`}
        >
          <Icon
            className="w-[18px] h-[18px]"
            strokeWidth={isActive ? 2.2 : 1.75}
            aria-hidden="true"
          />
          {id === 'pomodoro' && pomodoroRunning ? (
            <span
              aria-hidden="true"
              className="absolute -top-0.5 right-1.5 w-2 h-2 rounded-full bg-[#6B8E78] ring-2 ring-[#F7F5F0]"
            />
          ) : null}
          {id === 'sunday' && isTodaySunday ? (
            <span
              aria-hidden="true"
              className="absolute -top-0.5 right-1.5 w-2 h-2 rounded-full bg-[#6B8E78] ring-2 ring-[#F7F5F0]"
            />
          ) : null}
        </span>
        <span
          className={`text-[11px] leading-tight whitespace-nowrap ${
            isActive ? 'font-semibold' : 'font-medium'
          }`}
        >
          {label}
        </span>
      </button>
    );
  };

  return (
    <nav
      aria-label="Navegación principal"
      data-testid="desktop-nav-bar"
      className="hidden md:flex items-center gap-1 rounded-2xl border border-[#E5E1D8] bg-[#F7F5F0]/95 backdrop-blur-lg p-1.5 shadow-[0_2px_12px_rgba(45,49,46,0.04)]"
    >
      <div className="flex flex-1 items-center gap-0.5">
        {PRIMARY_ITEMS.map(renderItem)}
      </div>
      <span
        aria-hidden="true"
        className="w-px h-8 bg-[#E2DDD2] mx-1 shrink-0"
      />
      <div className="flex flex-1 items-center gap-0.5">
        {SECONDARY_ITEMS.map(renderItem)}
      </div>
    </nav>
  );
}
