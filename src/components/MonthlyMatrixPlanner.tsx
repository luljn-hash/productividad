import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CalendarDays,
  ChevronDown,
  ChevronUp,
  GripVertical,
  ListTodo,
  Plus,
  Target,
  Trash2,
} from 'lucide-react';
import {
  PLANNER_MODE_META,
  PLANNER_MODE_ORDER,
  PlannerEnergyMode,
} from '../utils/dayPlanner';
import {
  MATRIX_ACCENT_ORDER,
  MATRIX_DEFAULT_MONTHS_SPAN,
  MatrixAccentColor,
  MatrixCellCoords,
  MonthlyMatrixState,
  getMultiMonthDescriptors,
  isMatrixRowEmpty,
} from '../utils/periodPlanner';
import { AreaTasksWindow } from './AreaTasksWindow';

interface MonthlyMatrixPlannerProps {
  matrix: MonthlyMatrixState;
  monthYear: number;
  monthIndex0: number;
  monthsSpan?: number;
  todayKey: string;
  dailyObjectives?: Record<string, string>;
  todayObjectiveFallback?: string;
  onSetDailyObjective?: (dateKey: string, value: string) => void;
  onSetCell: (groupId: string, rowId: string, cellKey: string, value: string) => void;
  onSetCellMode?: (
    groupId: string,
    rowId: string,
    cellKey: string,
    mode: PlannerEnergyMode | undefined
  ) => void;
  onAddGroup: (emoji: string, label: string, color: MatrixAccentColor) => void;
  onUpdateGroup: (
    groupId: string,
    patch: { emoji?: string; label?: string; color?: MatrixAccentColor }
  ) => void;
  onRemoveGroup: (groupId: string) => void;
  onMoveGroup?: (groupId: string, direction: 'up' | 'down') => void;
  onAddRow: (groupId: string) => void;
  onRemoveRow: (groupId: string, rowId: string) => void;
  onMoveRow?: (
    sourceGroupId: string,
    sourceRowId: string,
    targetGroupId: string,
    targetRowId: string
  ) => void;
  onMoveCell?: (source: MatrixCellCoords, target: MatrixCellCoords) => void;
  onAddBacklogItem?: (
    groupId: string,
    input: { text: string; mode?: PlannerEnergyMode; note?: string }
  ) => void;
  onUpdateBacklogItem?: (
    groupId: string,
    itemId: string,
    patch: {
      text?: string;
      mode?: PlannerEnergyMode | undefined;
      hasModePatch?: boolean;
      note?: string;
    }
  ) => void;
  onToggleBacklogItem?: (groupId: string, itemId: string) => void;
  onRemoveBacklogItem?: (groupId: string, itemId: string) => void;
  onPlaceBacklogItem?: (groupId: string, itemId: string, cellKey: string) => void;
  onPullAreaTasksFromSheet?: () => void;
  onSaveAreaTasksToSheet?: () => void;
  sheetConfigured?: boolean;
  sheetUrl?: string;
  areaSyncBusy?: boolean;
}

const ACCENT_STYLES: Record<
  MatrixAccentColor,
  { bar: string; dot: string; label: string }
> = {
  sage: {
    bar: 'bg-[#6B8E78]',
    dot: '#6B8E78',
    label: 'Salvia',
  },
  sky: {
    bar: 'bg-[#6BA3C7]',
    dot: '#6BA3C7',
    label: 'Cielo',
  },
  lavender: {
    bar: 'bg-[#9882C4]',
    dot: '#9882C4',
    label: 'Lavanda',
  },
  amber: {
    bar: 'bg-[#C99F45]',
    dot: '#C99F45',
    label: 'Ámbar',
  },
  terracotta: {
    bar: 'bg-[#C47C63]',
    dot: '#C47C63',
    label: 'Terracota',
  },
  stone: {
    bar: 'bg-[#8E8A80]',
    dot: '#8E8A80',
    label: 'Piedra',
  },
};

const QUICK_EMOJIS = ['🍅', '🔑', '🏠', '🌎', '📸', '💪', '📚', '🎨', '✨', '💼'];

const MONTH_BAND_STYLES = [
  'bg-[#FAF8F4] text-[#2D312E]',
  'bg-[#ECF2EE] text-[#2F4A39]',
  'bg-[#F2EFE7] text-[#2D312E]',
] as const;

export function MonthlyMatrixPlanner({
  matrix,
  monthYear,
  monthIndex0,
  monthsSpan = MATRIX_DEFAULT_MONTHS_SPAN,
  todayKey,
  dailyObjectives = {},
  todayObjectiveFallback = '',
  onSetDailyObjective,
  onSetCell,
  onSetCellMode,
  onAddGroup,
  onUpdateGroup,
  onRemoveGroup,
  onMoveGroup,
  onAddRow,
  onRemoveRow,
  onMoveRow,
  onMoveCell,
  onAddBacklogItem,
  onUpdateBacklogItem,
  onToggleBacklogItem,
  onRemoveBacklogItem,
  onPlaceBacklogItem,
  onPullAreaTasksFromSheet,
  onSaveAreaTasksToSheet,
  sheetConfigured = false,
  sheetUrl,
  areaSyncBusy = false,
}: MonthlyMatrixPlannerProps) {
  const { spans: monthSpans, days } = useMemo(
    () => getMultiMonthDescriptors(monthYear, monthIndex0, monthsSpan),
    [monthYear, monthIndex0, monthsSpan]
  );

  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const todayHeaderRef = useRef<HTMLTableCellElement | null>(null);
  const hasAutoScrolledRef = useRef<string>('');
  const dragSourceRef = useRef<
    | ({ kind: 'row'; groupId: string; rowId: string })
    | ({ kind: 'cell' } & MatrixCellCoords)
    | null
  >(null);

  const [editingCell, setEditingCell] = useState<{
    groupId: string;
    rowId: string;
    cellKey: string;
  } | null>(null);
  const [cellDraft, setCellDraft] = useState('');
  const [editingObjectiveDate, setEditingObjectiveDate] = useState<string | null>(null);
  const [objectiveDraft, setObjectiveDraft] = useState('');
  const [editingCellMode, setEditingCellMode] = useState<PlannerEnergyMode | undefined>(undefined);

  // Flat list of active rows across all groups for instant ↑ / ↓ reordering
  const flatActiveRows = useMemo(() => {
    const list: Array<{ groupId: string; rowId: string }> = [];
    for (const g of matrix.groups) {
      for (const r of g.rows) {
        if (!isMatrixRowEmpty(r)) {
          list.push({ groupId: g.id, rowId: r.id });
        }
      }
    }
    return list;
  }, [matrix.groups]);

  const [dragSource, setDragSource] = useState<{
    groupId: string;
    rowId: string;
  } | null>(null);
  const [dragOverTarget, setDragOverTarget] = useState<{
    groupId: string;
    rowId: string;
  } | null>(null);
  const [dragCellSource, setDragCellSource] = useState<MatrixCellCoords | null>(null);
  const [dragCellTarget, setDragCellTarget] = useState<MatrixCellCoords | null>(null);

  const clearDragState = () => {
    dragSourceRef.current = null;
    setDragSource(null);
    setDragOverTarget(null);
    setDragCellSource(null);
    setDragCellTarget(null);
  };

  const getStickyLeftWidth = () => {
    const container = scrollContainerRef.current;
    if (!container) return window.innerWidth >= 640 ? 396 : 232;
    const headerCells = Array.from(
      container.querySelectorAll<HTMLTableCellElement>('thead tr:first-child th')
    );
    let total = 0;
    for (const cell of headerCells) {
      if (window.getComputedStyle(cell).position === 'sticky') {
        total += cell.getBoundingClientRect().width;
      } else {
        break;
      }
    }
    return total > 0 ? total : window.innerWidth >= 640 ? 396 : 232;
  };

  const maybeAutoScrollHorizontal = (clientX: number) => {
    const container = scrollContainerRef.current;
    if (!container) return;
    const rect = container.getBoundingClientRect();
    const edge = 64;
    const stickyWidth = getStickyLeftWidth();
    const leftScrollZoneStart = rect.left + stickyWidth;
    const leftScrollZoneEnd = leftScrollZoneStart + 44;
    if (clientX > rect.right - edge) {
      container.scrollLeft += 18;
    } else if (clientX >= leftScrollZoneStart && clientX < leftScrollZoneEnd) {
      container.scrollLeft = Math.max(0, container.scrollLeft - 18);
    }
  };

  const [addingGroup, setAddingGroup] = useState(false);
  const [newGroupEmoji, setNewGroupEmoji] = useState('✨');
  const [newGroupLabel, setNewGroupLabel] = useState('');
  const [newGroupColor, setNewGroupColor] = useState<MatrixAccentColor>('sage');
  const [activeBacklogGroupId, setActiveBacklogGroupId] = useState<string | null>(null);

  const activeBacklogGroup = useMemo(
    () =>
      activeBacklogGroupId
        ? matrix.groups.find((g) => g.id === activeBacklogGroupId) ?? null
        : null,
    [matrix.groups, activeBacklogGroupId]
  );

  const scrollToHeaderCell = (th: HTMLTableCellElement | null, smooth = true) => {
    const container = scrollContainerRef.current;
    if (!container || !th) return;
    const headerCells = Array.from(
      container.querySelectorAll<HTMLTableCellElement>('thead tr:first-child th')
    );
    let stickyOffset = 0;
    for (const cell of headerCells) {
      if (cell === th) break;
      if (window.getComputedStyle(cell).position === 'sticky') {
        stickyOffset += cell.getBoundingClientRect().width;
      }
    }
    const fallbackOffset = window.innerWidth >= 640 ? 396 : 232;
    const targetLeft = Math.max(
      0,
      th.offsetLeft - Math.round(stickyOffset || fallbackOffset)
    );
    container.scrollTo({ left: targetLeft, behavior: smooth ? 'smooth' : 'auto' });
  };

  const scrollToTodayColumn = (smooth = true) => {
    scrollToHeaderCell(todayHeaderRef.current, smooth);
  };

  const scrollToMonthStart = (monthKey: string) => {
    const container = scrollContainerRef.current;
    if (!container) return;
    const target = container.querySelector<HTMLTableCellElement>(
      `thead th[data-matrix-day-col="${monthKey}-01"]`
    );
    scrollToHeaderCell(target, true);
  };

  useEffect(() => {
    const monthSig = `${monthYear}-${monthIndex0}-${monthsSpan}`;
    if (hasAutoScrolledRef.current === monthSig) return;
    hasAutoScrolledRef.current = monthSig;
    const hasToday = days.some((d) => d.dateKey === todayKey);
    if (hasToday) {
      window.requestAnimationFrame(() => scrollToTodayColumn(false));
    } else if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTo({ left: 0, behavior: 'auto' });
    }
  }, [monthYear, monthIndex0, monthsSpan, days, todayKey]);

  const startEditingCell = (
    groupId: string,
    rowId: string,
    cellKey: string,
    currentVal: string,
    currentMode?: PlannerEnergyMode
  ) => {
    setEditingObjectiveDate(null);
    setEditingCell({ groupId, rowId, cellKey });
    setCellDraft(currentVal);
    setEditingCellMode(currentMode);
  };

  const commitCellEdit = () => {
    if (!editingCell) return;
    const { groupId, rowId, cellKey } = editingCell;
    const trimmed = cellDraft.trim();
    onSetCell(groupId, rowId, cellKey, cellDraft);
    if (onSetCellMode && trimmed) {
      onSetCellMode(groupId, rowId, cellKey, editingCellMode);
    }
    setEditingCell(null);
  };

  const commitObjectiveEdit = () => {
    if (!editingObjectiveDate) return;
    onSetDailyObjective?.(editingObjectiveDate, objectiveDraft);
    setEditingObjectiveDate(null);
  };

  const handleCreateGroup = (e: FormEvent) => {
    e.preventDefault();
    const label = newGroupLabel.trim();
    if (!label) return;
    onAddGroup(newGroupEmoji, label, newGroupColor);
    setNewGroupLabel('');
    setAddingGroup(false);
  };

  const hasTodayInMonth = days.some((d) => d.dateKey === todayKey);

  return (
    <div data-testid="monthly-matrix-view" className="min-w-0 max-w-full space-y-3">
      {/* Compact toolbar */}
      <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center sm:justify-between gap-2">
        <p className="text-[11px] sm:text-xs text-[#656C67]">
          <span className="sm:hidden">Desliza horizontalmente para ver los días. Toca una celda para escribir.</span>
          <span className="hidden sm:inline">Vista corrida de {monthSpans.length} meses. Toca cualquier celda para escribir, arrastra el contenido hacia los lados, arriba o abajo para moverlo (o intercambiarlo), o arrastra filas desde los puntos.</span>
        </p>

        <div className="flex flex-nowrap sm:flex-wrap items-center gap-1.5 overflow-x-auto no-scrollbar -mx-1 px-1 max-w-full">
          {monthSpans.length > 1 ? (
            <div
              role="group"
              aria-label="Saltar a mes en la matriz"
              className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#ECE8DF] border border-[#E2DDD2] p-0.5"
            >
              {monthSpans.map((span) => (
                <button
                  key={span.monthKey}
                  type="button"
                  data-testid={`matrix-jump-month-${span.monthKey}`}
                  onClick={() => scrollToMonthStart(span.monthKey)}
                  className="min-h-[28px] rounded-full px-2 sm:px-2.5 text-[11px] font-medium text-[#4B514D] hover:bg-white hover:text-[#2D312E] transition-colors cursor-pointer whitespace-nowrap"
                >
                  {span.shortLabel}
                </button>
              ))}
            </div>
          ) : null}

          {hasTodayInMonth ? (
            <button
              type="button"
              data-testid="matrix-jump-today-btn"
              onClick={() => scrollToTodayColumn(true)}
              className="shrink-0 min-h-[32px] sm:min-h-[34px] inline-flex items-center gap-1 sm:gap-1.5 rounded-full border border-[#C9D9CE] bg-[#ECF2EE] hover:bg-[#DFEBE3] px-2.5 sm:px-3 text-[11px] sm:text-xs font-medium text-[#2F4A39] cursor-pointer whitespace-nowrap"
            >
              <CalendarDays className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Ir a hoy</span>
            </button>
          ) : null}

          <button
            type="button"
            data-testid="matrix-add-group-toggle"
            onClick={() => setAddingGroup((prev) => !prev)}
            className="shrink-0 min-h-[32px] sm:min-h-[34px] inline-flex items-center gap-1 sm:gap-1.5 rounded-full bg-[#6B8E78] hover:bg-[#587864] text-white px-2.5 sm:px-3 text-[11px] sm:text-xs font-medium cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span className="sm:hidden">Grupo</span>
            <span className="hidden sm:inline">Nuevo grupo</span>
          </button>
        </div>
      </div>

      {/* Inline group creator */}
      {addingGroup ? (
        <form
          onSubmit={handleCreateGroup}
          data-testid="matrix-add-group-form"
          className="rounded-2xl bg-[#FAF8F4] border border-[#E2DDD2] p-3 flex flex-wrap items-center gap-2.5"
        >
          <select
            aria-label="Emoji del grupo"
            value={newGroupEmoji}
            onChange={(e) => setNewGroupEmoji(e.target.value)}
            className="min-h-[36px] rounded-xl border border-[#DFD8C8] bg-white px-2 text-base cursor-pointer"
          >
            {QUICK_EMOJIS.map((em) => (
              <option key={em} value={em}>
                {em}
              </option>
            ))}
          </select>

          <input
            type="text"
            data-testid="matrix-new-group-input"
            value={newGroupLabel}
            onChange={(e) => setNewGroupLabel(e.target.value)}
            placeholder="Nombre (ej. UBERBAU, Salud, MeFo)..."
            className="flex-1 min-w-[160px] min-h-[36px] rounded-xl border border-[#DFD8C8] bg-white px-3 text-xs text-[#2D312E] placeholder:text-[#A39E93] focus:outline-none focus:border-[#6B8E78]"
          />

          <div
            className="inline-flex items-center gap-1.5 px-1"
            role="group"
            aria-label="Color de barra separadora"
          >
            {MATRIX_ACCENT_ORDER.map((c) => (
              <button
                key={c}
                type="button"
                title={ACCENT_STYLES[c].label}
                aria-label={`Color ${ACCENT_STYLES[c].label}`}
                aria-pressed={newGroupColor === c}
                onClick={() => setNewGroupColor(c)}
                className={`w-5 h-5 rounded-full cursor-pointer transition-transform ${
                  newGroupColor === c
                    ? 'scale-115 ring-2 ring-offset-1 ring-[#2D312E]/50'
                    : 'opacity-75 hover:opacity-100'
                }`}
                style={{ backgroundColor: ACCENT_STYLES[c].dot }}
              />
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="submit"
              disabled={!newGroupLabel.trim()}
              className="min-h-[36px] rounded-full bg-[#6B8E78] hover:bg-[#587864] disabled:opacity-40 text-white text-xs font-medium px-3.5 cursor-pointer whitespace-nowrap"
            >
              Crear
            </button>
            <button
              type="button"
              onClick={() => setAddingGroup(false)}
              className="min-h-[36px] rounded-full border border-[#DFD8C8] bg-white text-[#4B514D] text-xs px-3 cursor-pointer whitespace-nowrap"
            >
              Cancelar
            </button>
          </div>
        </form>
      ) : null}

      {/* Horizontal multi-month scrollable matrix */}
      <div
        ref={scrollContainerRef}
        className="relative w-full max-w-full overflow-x-auto rounded-2xl border border-[#E5E1D8] bg-white"
      >
        <table
          data-testid="monthly-matrix-table"
          className="border-separate border-spacing-0 text-left w-max min-w-full"
        >
          <thead>
            <tr className="bg-[#FAF8F4] text-[11px] font-semibold text-[#4B514D]">
              <th
                rowSpan={2}
                className="sticky left-0 z-30 bg-[#FAF8F4] border-b border-r border-[#E5E1D8] px-1.5 sm:px-3 py-2 sm:py-2.5 w-[108px] max-w-[108px] min-w-[108px] sm:w-[172px] sm:max-w-[172px] sm:min-w-[172px] text-[10.5px] sm:text-[11px]"
              >
                <span className="sm:hidden">Área</span>
                <span className="hidden sm:inline">Proyecto / Área</span>
              </th>
              <th
                rowSpan={2}
                className="sticky left-[108px] sm:left-[172px] z-30 bg-[#FBF3D6] border-b border-r border-[#E5E1D8] px-1 sm:px-2.5 py-2 sm:py-2.5 w-[62px] max-w-[62px] min-w-[62px] sm:w-[112px] sm:max-w-[112px] sm:min-w-[112px] text-center text-[10px] sm:text-[11px] text-[#5C450A]"
              >
                ASAP
              </th>
              <th
                rowSpan={2}
                className="sticky left-[170px] sm:left-[284px] z-30 bg-[#ECF2EE] border-b border-r-2 border-r-[#D4CFC4] border-b-[#E5E1D8] shadow-[4px_0_8px_-4px_rgba(45,49,46,0.16)] px-1 sm:px-2.5 py-2 sm:py-2.5 w-[62px] max-w-[62px] min-w-[62px] sm:w-[112px] sm:max-w-[112px] sm:min-w-[112px] text-center text-[10px] sm:text-[11px] text-[#2F4A39]"
              >
                Relax
              </th>
              {monthSpans.map((span, spanIdx) => (
                <th
                  key={span.monthKey}
                  colSpan={span.days.length}
                  data-matrix-month-band={span.monthKey}
                  className={`border-b border-r border-[#E5E1D8] p-0 text-left text-[11px] font-semibold tracking-wide ${
                    MONTH_BAND_STYLES[spanIdx % MONTH_BAND_STYLES.length]
                  } ${spanIdx > 0 ? 'border-l-2 border-l-[#6B8E78]/60' : ''}`}
                >
                  <span className="sticky left-[232px] sm:left-[396px] z-10 inline-flex items-baseline gap-1.5 px-2.5 sm:px-3 py-1.5 whitespace-nowrap">
                    <span>{span.label}</span>
                    <span className="font-mono text-[10px] font-normal opacity-75 tabular-nums">
                      {span.year}
                    </span>
                  </span>
                </th>
              ))}
            </tr>
            <tr className="bg-[#FAF8F4] text-[11px] font-semibold text-[#4B514D]">
              {days.map((day, dayIdx) => {
                const isToday = day.dateKey === todayKey;
                const isNewMonthBoundary = dayIdx > 0 && Boolean(day.isMonthStart);
                return (
                  <th
                    key={day.dateKey}
                    ref={isToday ? todayHeaderRef : undefined}
                    data-matrix-day-col={day.dateKey}
                    className={`border-b border-r border-[#EDE9DF] px-1.5 py-1.5 w-[92px] max-w-[92px] min-w-[92px] text-center font-mono tabular-nums ${
                      isNewMonthBoundary ? 'border-l-2 border-l-[#6B8E78]/50' : ''
                    } ${
                      isToday
                        ? 'bg-[#6B8E78] text-white'
                        : day.isWeekend
                          ? 'bg-[#F2EFE7] text-[#656C67]'
                          : 'bg-[#FAF8F4] text-[#2D312E]'
                    }`}
                  >
                    <span className="block text-[9.5px] font-sans font-medium uppercase opacity-80 leading-none">
                      {day.weekdayInitial}
                    </span>
                    <span className="block text-xs font-semibold leading-tight mt-0.5">
                      {day.isMonthStart && day.monthShort ? (
                        <>
                          {day.dayNumber}{' '}
                          <span className="font-sans text-[9.5px] font-medium uppercase opacity-80">
                            {day.monthShort}
                          </span>
                        </>
                      ) : (
                        day.dayNumber
                      )}
                    </span>
                  </th>
                );
              })}
            </tr>
          </thead>

          <tbody>
            {/* Pinned, non-movable first row: Objetivos principales por día */}
            <tr
              data-testid="matrix-pinned-objectives-row"
              data-matrix-pinned="true"
              className="bg-[#ECF2EE]"
            >
              <td className="sticky left-0 z-20 bg-[#ECF2EE] border-r border-b-2 border-[#6B8E78]/45 px-1.5 sm:px-2.5 py-1.5 sm:py-2 align-middle w-[108px] max-w-[108px] min-w-[108px] sm:w-[172px] sm:max-w-[172px] sm:min-w-[172px]">
                <div className="flex items-center gap-1 sm:gap-1.5">
                  <Target className="w-3 sm:w-3.5 h-3 sm:h-3.5 text-[#2F4A39] shrink-0" aria-hidden="true" />
                  <div className="min-w-0">
                    <p className="text-[10px] sm:text-[11px] font-semibold text-[#2F4A39] leading-tight truncate">
                      Objetivos
                    </p>
                    <p className="text-[8.5px] sm:text-[9.5px] text-[#466351] leading-tight truncate">
                      Fija · por día
                    </p>
                  </div>
                </div>
              </td>
              <td
                colSpan={2}
                className="sticky left-[108px] sm:left-[172px] z-20 bg-[#ECF2EE] border-r-2 border-r-[#C9D9CE] border-b-2 border-b-[#6B8E78]/45 shadow-[4px_0_8px_-4px_rgba(45,49,46,0.14)] px-1.5 sm:px-2.5 py-1.5 sm:py-2 align-middle text-[9px] sm:text-[10px] text-[#466351] italic"
              >
                <span className="sm:hidden">Meta del día</span>
                <span className="hidden sm:inline">Sincroniza objetivo y tareas de hoy</span>
              </td>
              {days.map((day, dayIdx) => {
                const isToday = day.dateKey === todayKey;
                const isNewMonthBoundary = dayIdx > 0 && Boolean(day.isMonthStart);
                const val =
                  dailyObjectives[day.dateKey] ??
                  (isToday ? todayObjectiveFallback : '');
                const isEditingObj = editingObjectiveDate === day.dateKey;
                return (
                  <td
                    key={`obj-${day.dateKey}`}
                    data-matrix-objective-cell={day.dateKey}
                    onClick={() => {
                      if (!isEditingObj && onSetDailyObjective) {
                        setEditingCell(null);
                        setEditingObjectiveDate(day.dateKey);
                        setObjectiveDraft(val);
                      }
                    }}
                    className={`align-top border-r border-b-2 border-[#6B8E78]/45 p-0 cursor-text transition-colors w-[92px] max-w-[92px] min-w-[92px] ${
                      isNewMonthBoundary ? 'border-l-2 border-l-[#6B8E78]/60' : ''
                    } ${isToday ? 'bg-[#DCE8DF]' : 'bg-[#F3F7F4] hover:bg-[#E7F0EA]'}`}
                  >
                    {isEditingObj ? (
                      <textarea
                        autoFocus
                        rows={2}
                        aria-label={`Objetivo principal para ${day.dateKey}`}
                        data-testid={`matrix-objective-input-${day.dateKey}`}
                        value={objectiveDraft}
                        onChange={(e) => setObjectiveDraft(e.target.value)}
                        onBlur={commitObjectiveEdit}
                        onKeyDown={(e) => {
                          if (e.key === 'Escape') {
                            setEditingObjectiveDate(null);
                          } else if (e.key === 'Enter' && !e.shiftKey) {
                            e.preventDefault();
                            commitObjectiveEdit();
                          }
                        }}
                        className="w-full h-full min-h-[42px] resize-none bg-white px-2 py-1.5 text-[11.5px] font-medium leading-snug text-[#2D312E] focus:outline-none focus:ring-2 focus:ring-inset focus:ring-[#6B8E78]"
                      />
                    ) : (
                      <div className="min-h-[42px] px-2 py-1.5 text-[11.5px] font-medium leading-snug text-[#2F4A39] whitespace-pre-wrap break-words">
                        {val ? (
                          val
                        ) : (
                          <span className="text-[10px] font-normal text-[#6B8E78]/70">
                            {isToday ? '+ Objetivo' : ''}
                          </span>
                        )}
                      </div>
                    )}
                  </td>
                );
              })}
            </tr>

            {matrix.groups.flatMap((group, groupIdx) => {
              const accent = ACCENT_STYLES[group.color] ?? ACCENT_STYLES.sage;
              const colCount = 3 + days.length;
              const canMoveGroupUp = groupIdx > 0;
              const canMoveGroupDown = groupIdx < matrix.groups.length - 1;

              const rowEls = group.rows.map((row, rowIdx) => {
                const isFirstRow = rowIdx === 0;
                const isEmptyRow = isMatrixRowEmpty(row);
                const isDragging =
                  dragSource?.groupId === group.id && dragSource.rowId === row.id;
                const isDragOver =
                  dragOverTarget?.groupId === group.id &&
                  dragOverTarget.rowId === row.id &&
                  !(dragSource?.groupId === group.id && dragSource.rowId === row.id);
                const rowMinHeight = isEmptyRow ? 'min-h-[34px]' : 'min-h-[44px]';
                const activeIdx = !isEmptyRow
                  ? flatActiveRows.findIndex(
                      (item) => item.groupId === group.id && item.rowId === row.id
                    )
                  : -1;
                const prevActive = activeIdx > 0 ? flatActiveRows[activeIdx - 1] : null;
                const nextActive =
                  activeIdx >= 0 && activeIdx < flatActiveRows.length - 1
                    ? flatActiveRows[activeIdx + 1]
                    : null;

                const renderCell = (cellKey: string, extraClass = '') => {
                  const value = row.cells[cellKey] ?? '';
                  const cellMode = row.cellModes?.[cellKey];
                  const modeMeta = cellMode ? PLANNER_MODE_META[cellMode] : null;
                  const isEditing =
                    editingCell?.groupId === group.id &&
                    editingCell.rowId === row.id &&
                    editingCell.cellKey === cellKey;
                  const isToday = cellKey === todayKey;
                  const hasText = Boolean(value.trim());
                  const canDragCell = hasText && !isEditing && Boolean(onMoveCell);
                  const isCellBeingDragged =
                    dragCellSource?.groupId === group.id &&
                    dragCellSource.rowId === row.id &&
                    dragCellSource.cellKey === cellKey;
                  const isCellDropTarget =
                    dragCellTarget?.groupId === group.id &&
                    dragCellTarget.rowId === row.id &&
                    dragCellTarget.cellKey === cellKey &&
                    !isCellBeingDragged;

                  return (
                    <td
                      key={cellKey}
                      data-matrix-cell={`${group.id}:${row.id}:${cellKey}`}
                      data-cell-mode={cellMode ?? undefined}
                      onClick={() => {
                        if (!isEditing) {
                          startEditingCell(group.id, row.id, cellKey, value, cellMode);
                        }
                      }}
                      onDragOver={(e) => {
                        if (dragSourceRef.current?.kind !== 'cell' || !onMoveCell) return;
                        e.preventDefault();
                        e.stopPropagation();
                        e.dataTransfer.dropEffect = 'move';
                        maybeAutoScrollHorizontal(e.clientX);
                        if (
                          dragCellTarget?.groupId !== group.id ||
                          dragCellTarget.rowId !== row.id ||
                          dragCellTarget.cellKey !== cellKey
                        ) {
                          setDragCellTarget({ groupId: group.id, rowId: row.id, cellKey });
                        }
                      }}
                      onDrop={(e) => {
                        if (!onMoveCell) return;
                        let activeCell: MatrixCellCoords | null =
                          dragSourceRef.current?.kind === 'cell'
                            ? {
                                groupId: dragSourceRef.current.groupId,
                                rowId: dragSourceRef.current.rowId,
                                cellKey: dragSourceRef.current.cellKey,
                              }
                            : null;
                        if (!activeCell) {
                          const rawCell = e.dataTransfer.getData('application/x-ancla-cell');
                          if (rawCell) {
                            try {
                              const parsed = JSON.parse(rawCell) as Partial<MatrixCellCoords>;
                              if (
                                typeof parsed.groupId === 'string' &&
                                typeof parsed.rowId === 'string' &&
                                typeof parsed.cellKey === 'string'
                              ) {
                                activeCell = {
                                  groupId: parsed.groupId,
                                  rowId: parsed.rowId,
                                  cellKey: parsed.cellKey,
                                };
                              }
                            } catch {
                              activeCell = null;
                            }
                          }
                        }
                        if (!activeCell) return;
                        e.preventDefault();
                        e.stopPropagation();
                        onMoveCell(activeCell, { groupId: group.id, rowId: row.id, cellKey });
                        clearDragState();
                      }}
                      style={
                        modeMeta && hasText && !isCellDropTarget
                          ? { borderLeft: `3px solid ${modeMeta.dotColor}` }
                          : undefined
                      }
                      className={`align-top border-r border-b border-[#EDE9DF] p-0 cursor-text transition-colors ${
                        isCellDropTarget
                          ? 'bg-[#ECF2EE] ring-2 ring-inset ring-[#6B8E78]'
                          : isToday
                            ? isEmptyRow
                              ? 'bg-[#F5F8F6]/70'
                              : 'bg-[#F5F8F6]'
                            : ''
                      } ${isCellBeingDragged ? 'opacity-45' : ''} ${extraClass}`}
                    >
                      {isEditing ? (
                        <div className="bg-white ring-2 ring-inset ring-[#6B8E78]">
                          <textarea
                            autoFocus
                            rows={isEmptyRow ? 1 : 2}
                            value={cellDraft}
                            onChange={(e) => setCellDraft(e.target.value)}
                            onBlur={commitCellEdit}
                            onDragStart={(e) => e.stopPropagation()}
                            onKeyDown={(e) => {
                              if (e.key === 'Escape') {
                                setEditingCell(null);
                              } else if (e.key === 'Enter' && !e.shiftKey) {
                                e.preventDefault();
                                commitCellEdit();
                              }
                            }}
                            className={`w-full ${rowMinHeight} resize-none bg-transparent px-2 py-1.5 text-[11.5px] leading-snug text-[#2D312E] focus:outline-none`}
                          />
                          {onSetCellMode ? (
                            <div
                              role="group"
                              aria-label="Etiqueta de modo"
                              data-testid="matrix-cell-mode-picker"
                              onMouseDown={(e) => e.preventDefault()}
                              className="flex flex-wrap items-center gap-1 px-1.5 pb-1.5 pt-0.5 border-t border-[#F0ECE3]"
                            >
                              {PLANNER_MODE_ORDER.map((modeKey) => {
                                const m = PLANNER_MODE_META[modeKey];
                                const active = editingCellMode === modeKey;
                                return (
                                  <button
                                    key={modeKey}
                                    type="button"
                                    title={m.label}
                                    aria-label={`Etiqueta ${m.label}`}
                                    aria-pressed={active}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      const next = active ? undefined : modeKey;
                                      setEditingCellMode(next);
                                      if (cellDraft.trim()) {
                                        onSetCellMode(group.id, row.id, cellKey, next);
                                      }
                                    }}
                                    className={`w-4 h-4 rounded-full inline-flex items-center justify-center cursor-pointer transition-transform ${
                                      active
                                        ? 'ring-2 ring-offset-1 ring-[#2D312E]/50 scale-110'
                                        : 'opacity-70 hover:opacity-100 hover:scale-110'
                                    }`}
                                  >
                                    <span
                                      className="w-2.5 h-2.5 rounded-full"
                                      style={{ backgroundColor: m.dotColor }}
                                      aria-hidden="true"
                                    />
                                  </button>
                                );
                              })}
                            </div>
                          ) : null}
                        </div>
                      ) : (
                        <div
                          draggable={canDragCell}
                          title={
                            canDragCell
                              ? 'Arrastra a otra celda (lados, arriba o abajo) o haz clic para editar'
                              : undefined
                          }
                          data-testid={
                            canDragCell
                              ? `matrix-cell-drag-${group.id}-${row.id}-${cellKey}`
                              : undefined
                          }
                          onDragStart={(e) => {
                            if (!canDragCell) return;
                            e.stopPropagation();
                            const coords: MatrixCellCoords = {
                              groupId: group.id,
                              rowId: row.id,
                              cellKey,
                            };
                            dragSourceRef.current = { kind: 'cell', ...coords };
                            setDragCellSource(coords);
                            setDragSource(null);
                            setDragOverTarget(null);
                            e.dataTransfer.effectAllowed = 'move';
                            e.dataTransfer.setData(
                              'application/x-ancla-cell',
                              JSON.stringify(coords)
                            );
                            e.dataTransfer.setData('text/plain', value);
                          }}
                          onDragEnd={() => clearDragState()}
                          className={`${rowMinHeight} px-2 py-1.5 text-[11.5px] leading-snug text-[#2D312E] whitespace-pre-wrap break-words hover:bg-[#FAF8F4]/90 ${
                            canDragCell ? 'cursor-grab active:cursor-grabbing' : ''
                          }`}
                        >
                          {value ? (
                            <div className="space-y-0.5">
                              {modeMeta ? (
                                <span
                                  className="inline-flex items-center gap-1 text-[9px] font-semibold leading-none opacity-90"
                                  style={{ color: modeMeta.dotColor }}
                                >
                                  <span
                                    className="w-1.5 h-1.5 rounded-full shrink-0"
                                    style={{ backgroundColor: modeMeta.dotColor }}
                                    aria-hidden="true"
                                  />
                                  <span>{modeMeta.shortLabel}</span>
                                </span>
                              ) : null}
                              <span className="block">{value}</span>
                            </div>
                          ) : (
                            <span className="sr-only">Fila vacía</span>
                          )}
                        </div>
                      )}
                    </td>
                  );
                };

                const handleFocusAddRow = () => {
                  const lastEmpty = [...group.rows]
                    .reverse()
                    .find((r) => isMatrixRowEmpty(r));
                  if (lastEmpty) {
                    startEditingCell(group.id, lastEmpty.id, 'asap', '');
                  } else {
                    onAddRow(group.id);
                  }
                };

                return (
                  <tr
                    key={row.id}
                    data-matrix-row={`${group.id}:${row.id}`}
                    data-matrix-empty={isEmptyRow ? 'true' : 'false'}
                    draggable={!isEmptyRow && Boolean(onMoveRow) && !editingCell}
                    onDragStart={(e) => {
                      if (isEmptyRow || !onMoveRow) {
                        e.preventDefault();
                        return;
                      }
                      const payload = { groupId: group.id, rowId: row.id };
                      dragSourceRef.current = { kind: 'row', ...payload };
                      setDragSource(payload);
                      e.dataTransfer.effectAllowed = 'move';
                      e.dataTransfer.setData('text/plain', `${group.id}::${row.id}`);
                    }}
                    onDragOver={(e) => {
                      if (dragSourceRef.current?.kind !== 'row' || !onMoveRow) return;
                      e.preventDefault();
                      e.dataTransfer.dropEffect = 'move';
                      if (
                        dragOverTarget?.groupId !== group.id ||
                        dragOverTarget.rowId !== row.id
                      ) {
                        setDragOverTarget({ groupId: group.id, rowId: row.id });
                      }
                    }}
                    onDrop={(e) => {
                      if (!onMoveRow) return;
                      if (dragSourceRef.current?.kind === 'cell') return;
                      let activeSource: { groupId: string; rowId: string } | null =
                        dragSourceRef.current?.kind === 'row'
                          ? {
                              groupId: dragSourceRef.current.groupId,
                              rowId: dragSourceRef.current.rowId,
                            }
                          : null;
                      if (!activeSource) {
                        if (e.dataTransfer.getData('application/x-ancla-cell')) return;
                        const raw = e.dataTransfer.getData('text/plain');
                        const sep = raw.indexOf('::');
                        if (sep > 0) {
                          activeSource = {
                            groupId: raw.slice(0, sep),
                            rowId: raw.slice(sep + 2),
                          };
                        }
                      }
                      if (!activeSource) return;
                      e.preventDefault();
                      onMoveRow(
                        activeSource.groupId,
                        activeSource.rowId,
                        group.id,
                        row.id
                      );
                      clearDragState();
                    }}
                    onDragEnd={() => {
                      clearDragState();
                    }}
                    className={`${isDragging ? 'opacity-45' : ''} ${
                      isDragOver ? 'outline-2 outline-dashed -outline-offset-2 outline-[#6B8E78]' : ''
                    } ${isEmptyRow ? 'bg-[#FAF8F4]/35' : ''}`}
                  >
                    {/* Sticky left group label / drag handle / row actions */}
                    <td
                      className={`sticky left-0 z-10 border-r border-b border-[#E5E1D8] px-1.5 sm:px-2 py-1.5 align-top w-[108px] max-w-[108px] min-w-[108px] sm:w-[172px] sm:max-w-[172px] sm:min-w-[172px] ${
                        isDragOver
                          ? 'bg-[#ECF2EE] border-t-2 border-t-[#6B8E78]'
                          : isEmptyRow
                            ? 'bg-[#FAF8F4]'
                            : 'bg-white'
                      }`}
                    >
                      {isFirstRow ? (
                        <div className="space-y-1.5">
                          <div className="flex items-center gap-1 min-w-0">
                            <span className="text-sm shrink-0" aria-hidden="true">
                              {group.emoji}
                            </span>
                            <input
                              type="text"
                              aria-label={`Nombre del grupo ${group.label}`}
                              value={group.label}
                              onDragStart={(e) => e.stopPropagation()}
                              onChange={(e) =>
                                onUpdateGroup(group.id, { label: e.target.value })
                              }
                              className="flex-1 min-w-0 bg-transparent text-xs font-semibold text-[#2D312E] focus:outline-none focus:underline underline-offset-2"
                            />
                            {matrix.groups.length > 1 ? (
                              <button
                                type="button"
                                onClick={() => onRemoveGroup(group.id)}
                                title={`Eliminar área ${group.label}`}
                                aria-label={`Eliminar grupo ${group.label}`}
                                className="inline-flex items-center p-0.5 rounded text-[#8A8F8B] hover:text-[#9A422B] cursor-pointer shrink-0"
                              >
                                <Trash2 className="w-3 h-3" aria-hidden="true" />
                              </button>
                            ) : null}
                          </div>

                          {onMoveGroup && matrix.groups.length > 1 ? (
                            <div
                              role="group"
                              aria-label={`Mover toda el área ${group.label}`}
                              className="flex items-center justify-between gap-1 rounded-lg border border-[#C9D9CE] bg-[#ECF2EE] px-1.5 py-0.5"
                            >
                              <span className="text-[9.5px] font-semibold text-[#2F4A39] truncate">
                                Área
                              </span>
                              <div className="inline-flex items-center gap-0.5 shrink-0">
                                <button
                                  type="button"
                                  disabled={!canMoveGroupUp}
                                  data-testid={`matrix-group-up-${group.id}`}
                                  title={`Subir toda el área ${group.label} con sus hileras`}
                                  aria-label={`Subir área ${group.label}`}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onMoveGroup(group.id, 'up');
                                  }}
                                  className="inline-flex items-center justify-center w-5 h-5 rounded-md bg-white border border-[#C9D9CE] text-[#2F4A39] hover:bg-[#DCE8DF] disabled:opacity-30 cursor-pointer"
                                >
                                  <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                                </button>
                                <button
                                  type="button"
                                  disabled={!canMoveGroupDown}
                                  data-testid={`matrix-group-down-${group.id}`}
                                  title={`Bajar toda el área ${group.label} con sus hileras`}
                                  aria-label={`Bajar área ${group.label}`}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onMoveGroup(group.id, 'down');
                                  }}
                                  className="inline-flex items-center justify-center w-5 h-5 rounded-md bg-white border border-[#C9D9CE] text-[#2F4A39] hover:bg-[#DCE8DF] disabled:opacity-30 cursor-pointer"
                                >
                                  <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                                </button>
                              </div>
                            </div>
                          ) : null}

                          <div className="flex flex-wrap items-center gap-1">
                            <button
                              type="button"
                              onClick={handleFocusAddRow}
                              title={`Escribir nueva fila en ${group.label}`}
                              className="inline-flex items-center gap-0.5 text-[10px] font-medium text-[#466351] hover:text-[#2D312E] cursor-pointer"
                            >
                              <Plus className="w-2.5 h-2.5" aria-hidden="true" />
                              <span>Nueva</span>
                            </button>
                            {onAddBacklogItem ? (
                              (() => {
                                const backlogPending = (group.backlog ?? []).filter(
                                  (b) => !b.done
                                ).length;
                                const isOpen = activeBacklogGroupId === group.id;
                                return (
                                  <button
                                    type="button"
                                    data-testid={`matrix-area-list-btn-${group.id}`}
                                    aria-expanded={isOpen}
                                    onClick={() =>
                                      setActiveBacklogGroupId((prev) =>
                                        prev === group.id ? null : group.id
                                      )
                                    }
                                    title={`Abrir lista flotante de ${group.label}`}
                                    className={`inline-flex items-center gap-0.5 rounded-full border px-2 py-0.5 text-[10px] font-semibold transition-colors cursor-pointer ${
                                      isOpen
                                        ? 'border-[#6B8E78] bg-[#6B8E78] text-white'
                                        : 'border-[#C9D9CE] bg-[#ECF2EE] text-[#2F4A39] hover:bg-[#DCE8DF]'
                                    }`}
                                  >
                                    <ListTodo className="w-2.5 h-2.5" aria-hidden="true" />
                                    <span>Lista</span>
                                    {backlogPending > 0 ? (
                                      <span
                                        className={`font-mono tabular-nums text-[9px] leading-none rounded-full px-1 py-0.5 ${
                                          isOpen
                                            ? 'bg-white/25 text-white'
                                            : 'bg-white text-[#2F4A39]'
                                        }`}
                                      >
                                        {backlogPending}
                                      </span>
                                    ) : null}
                                  </button>
                                );
                              })()
                            ) : null}
                          </div>

                          {!isEmptyRow && onMoveRow ? (
                            <div className="flex items-center gap-0.5 pt-0.5 border-t border-[#E5E1D8]">
                              <span
                                draggable
                                onDragStart={(e) => {
                                  e.stopPropagation();
                                  const payload = { groupId: group.id, rowId: row.id };
                                  dragSourceRef.current = { kind: 'row', ...payload };
                                  setDragSource(payload);
                                  e.dataTransfer.effectAllowed = 'move';
                                  e.dataTransfer.setData('text/plain', `${group.id}::${row.id}`);
                                }}
                                onDragEnd={() => clearDragState()}
                                title="Arrastra para mover solo esta hilera"
                                aria-label={`Mover hilera de ${group.label}`}
                                data-testid={`matrix-drag-${group.id}-${row.id}`}
                                className="inline-flex items-center justify-center w-4 h-5 rounded text-[#8A8F8B] hover:text-[#2F4A39] hover:bg-[#ECF2EE] cursor-grab active:cursor-grabbing shrink-0"
                              >
                                <GripVertical className="w-3 h-3" aria-hidden="true" />
                              </span>
                              <span className="text-[9px] text-[#8A8F8B] mr-0.5">fila</span>
                              <button
                                type="button"
                                disabled={!prevActive}
                                data-testid={`matrix-row-up-${group.id}-${row.id}`}
                                title="Subir solo esta hilera"
                                aria-label={`Subir hilera de ${group.label}`}
                                onClick={() =>
                                  prevActive &&
                                  onMoveRow(
                                    group.id,
                                    row.id,
                                    prevActive.groupId,
                                    prevActive.rowId
                                  )
                                }
                                className="p-0.5 rounded text-[#8A8F8B] hover:text-[#2F4A39] hover:bg-[#ECF2EE] disabled:opacity-25 cursor-pointer"
                              >
                                <ArrowUp className="w-2.5 h-2.5" aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                disabled={!nextActive}
                                data-testid={`matrix-row-down-${group.id}-${row.id}`}
                                title="Bajar solo esta hilera"
                                aria-label={`Bajar hilera de ${group.label}`}
                                onClick={() =>
                                  nextActive &&
                                  onMoveRow(
                                    group.id,
                                    row.id,
                                    nextActive.groupId,
                                    nextActive.rowId
                                  )
                                }
                                className="p-0.5 rounded text-[#8A8F8B] hover:text-[#2F4A39] hover:bg-[#ECF2EE] disabled:opacity-25 cursor-pointer"
                              >
                                <ArrowDown className="w-2.5 h-2.5" aria-hidden="true" />
                              </button>
                            </div>
                          ) : null}
                        </div>
                      ) : (
                        <div className={`flex items-center justify-between gap-1 ${isEmptyRow ? 'min-h-[22px]' : 'min-h-[30px]'}`}>
                          {!isEmptyRow && onMoveRow ? (
                            <div className="inline-flex items-center gap-0.5">
                              <span
                                draggable
                                onDragStart={(e) => {
                                  e.stopPropagation();
                                  const payload = { groupId: group.id, rowId: row.id };
                                  dragSourceRef.current = { kind: 'row', ...payload };
                                  setDragSource(payload);
                                  e.dataTransfer.effectAllowed = 'move';
                                  e.dataTransfer.setData('text/plain', `${group.id}::${row.id}`);
                                }}
                                onDragEnd={() => clearDragState()}
                                title="Arrastra para mover hilera"
                                aria-label={`Mover hilera ${rowIdx + 1} de ${group.label}`}
                                data-testid={`matrix-drag-${group.id}-${row.id}`}
                                className="inline-flex items-center justify-center w-5 h-6 -ml-1 rounded-md text-[#8A8F8B] hover:text-[#2F4A39] hover:bg-[#ECF2EE] cursor-grab active:cursor-grabbing"
                              >
                                <GripVertical className="w-3.5 h-3.5" aria-hidden="true" />
                              </span>
                              <button
                                type="button"
                                disabled={!prevActive}
                                data-testid={`matrix-row-up-${group.id}-${row.id}`}
                                aria-label={`Subir hilera ${rowIdx + 1} de ${group.label}`}
                                onClick={() =>
                                  prevActive &&
                                  onMoveRow(
                                    group.id,
                                    row.id,
                                    prevActive.groupId,
                                    prevActive.rowId
                                  )
                                }
                                className="p-0.5 rounded text-[#8A8F8B] hover:text-[#2F4A39] hover:bg-[#ECF2EE] disabled:opacity-25 cursor-pointer"
                              >
                                <ArrowUp className="w-3 h-3" aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                disabled={!nextActive}
                                data-testid={`matrix-row-down-${group.id}-${row.id}`}
                                aria-label={`Bajar hilera ${rowIdx + 1} de ${group.label}`}
                                onClick={() =>
                                  nextActive &&
                                  onMoveRow(
                                    group.id,
                                    row.id,
                                    nextActive.groupId,
                                    nextActive.rowId
                                  )
                                }
                                className="p-0.5 rounded text-[#8A8F8B] hover:text-[#2F4A39] hover:bg-[#ECF2EE] disabled:opacity-25 cursor-pointer"
                              >
                                <ArrowDown className="w-3 h-3" aria-hidden="true" />
                              </button>
                            </div>
                          ) : (
                            <span className="text-[9.5px] text-[#A39E93] pl-0.5 select-none">
                              espacio
                            </span>
                          )}
                          {!isEmptyRow ? (
                            <button
                              type="button"
                              onClick={() => onRemoveRow(group.id, row.id)}
                              title="Quitar fila"
                              aria-label={`Quitar fila ${rowIdx + 1} de ${group.label}`}
                              className="p-1 rounded-full text-[#A39E93] hover:text-[#9A422B] cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" aria-hidden="true" />
                            </button>
                          ) : null}
                        </div>
                      )}
                    </td>

                    {/* ASAP fixed sticky shelf */}
                    {renderCell(
                      'asap',
                      `sticky left-[108px] sm:left-[172px] z-10 ${
                        isEmptyRow ? 'bg-[#FAF8F4]' : 'bg-white'
                      } w-[62px] max-w-[62px] min-w-[62px] sm:w-[112px] sm:max-w-[112px] sm:min-w-[112px]`
                    )}

                    {/* Relax fixed sticky shelf */}
                    {renderCell(
                      'relax',
                      `sticky left-[170px] sm:left-[284px] z-10 ${
                        isEmptyRow ? 'bg-[#FAF8F4]' : 'bg-white'
                      } border-r-2 border-r-[#D4CFC4] shadow-[4px_0_8px_-4px_rgba(45,49,46,0.16)] w-[62px] max-w-[62px] min-w-[62px] sm:w-[112px] sm:max-w-[112px] sm:min-w-[112px]`
                    )}

                    {/* Full rolling multi-month day columns */}
                    {days.map((day, dayIdx) => {
                      const isNewMonthBoundary =
                        dayIdx > 0 && Boolean(day.isMonthStart);
                      return renderCell(
                        day.dateKey,
                        `w-[92px] max-w-[92px] min-w-[92px] ${
                          isNewMonthBoundary ? 'border-l-2 border-l-[#6B8E78]/50' : ''
                        } ${
                          day.isWeekend && day.dateKey !== todayKey
                            ? 'bg-[#FAF8F4]/70'
                            : ''
                        }`
                      );
                    })}
                  </tr>
                );
              });

              const dividerEl = (
                <tr key={`${group.id}-divider`} aria-hidden="true">
                  <td colSpan={colCount} className={`h-2 p-0 ${accent.bar} opacity-75`} />
                </tr>
              );

              return [...rowEls, dividerEl];
            })}
          </tbody>
        </table>
      </div>

      {activeBacklogGroup &&
      onAddBacklogItem &&
      onUpdateBacklogItem &&
      onToggleBacklogItem &&
      onRemoveBacklogItem &&
      onPlaceBacklogItem ? (
        <AreaTasksWindow
          group={activeBacklogGroup}
          todayKey={todayKey}
          sheetConfigured={sheetConfigured}
          sheetUrl={sheetUrl}
          syncBusy={areaSyncBusy}
          onClose={() => setActiveBacklogGroupId(null)}
          onAddItem={(input) => onAddBacklogItem(activeBacklogGroup.id, input)}
          onUpdateItem={(itemId, patch) =>
            onUpdateBacklogItem(activeBacklogGroup.id, itemId, patch)
          }
          onToggleItem={(itemId) => onToggleBacklogItem(activeBacklogGroup.id, itemId)}
          onRemoveItem={(itemId) => onRemoveBacklogItem(activeBacklogGroup.id, itemId)}
          onSendToCell={(itemId, cellKey) =>
            onPlaceBacklogItem(activeBacklogGroup.id, itemId, cellKey)
          }
          onPullFromSheet={onPullAreaTasksFromSheet}
          onSaveToSheet={onSaveAreaTasksToSheet}
        />
      ) : null}
    </div>
  );
}
