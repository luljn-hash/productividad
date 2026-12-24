import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { CalendarDays, GripVertical, Plus, Trash2 } from 'lucide-react';
import {
  MATRIX_ACCENT_ORDER,
  MATRIX_DEFAULT_MONTHS_SPAN,
  MatrixAccentColor,
  MonthlyMatrixState,
  getMultiMonthDescriptors,
  isMatrixRowEmpty,
} from '../utils/periodPlanner';

interface MonthlyMatrixPlannerProps {
  matrix: MonthlyMatrixState;
  monthYear: number;
  monthIndex0: number;
  monthsSpan?: number;
  todayKey: string;
  onSetCell: (groupId: string, rowId: string, cellKey: string, value: string) => void;
  onAddGroup: (emoji: string, label: string, color: MatrixAccentColor) => void;
  onUpdateGroup: (
    groupId: string,
    patch: { emoji?: string; label?: string; color?: MatrixAccentColor }
  ) => void;
  onRemoveGroup: (groupId: string) => void;
  onAddRow: (groupId: string) => void;
  onRemoveRow: (groupId: string, rowId: string) => void;
  onMoveRow?: (
    sourceGroupId: string,
    sourceRowId: string,
    targetGroupId: string,
    targetRowId: string
  ) => void;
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
  onSetCell,
  onAddGroup,
  onUpdateGroup,
  onRemoveGroup,
  onAddRow,
  onRemoveRow,
  onMoveRow,
}: MonthlyMatrixPlannerProps) {
  const { spans: monthSpans, days } = useMemo(
    () => getMultiMonthDescriptors(monthYear, monthIndex0, monthsSpan),
    [monthYear, monthIndex0, monthsSpan]
  );

  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const todayHeaderRef = useRef<HTMLTableCellElement | null>(null);
  const hasAutoScrolledRef = useRef<string>('');
  const dragSourceRef = useRef<{ groupId: string; rowId: string } | null>(null);

  const [editingCell, setEditingCell] = useState<{
    groupId: string;
    rowId: string;
    cellKey: string;
  } | null>(null);
  const [cellDraft, setCellDraft] = useState('');

  const [dragSource, setDragSource] = useState<{
    groupId: string;
    rowId: string;
  } | null>(null);
  const [dragOverTarget, setDragOverTarget] = useState<{
    groupId: string;
    rowId: string;
  } | null>(null);

  const [addingGroup, setAddingGroup] = useState(false);
  const [newGroupEmoji, setNewGroupEmoji] = useState('✨');
  const [newGroupLabel, setNewGroupLabel] = useState('');
  const [newGroupColor, setNewGroupColor] = useState<MatrixAccentColor>('sage');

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
    const fallbackOffset = window.innerWidth >= 640 ? 396 : 148;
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
    currentVal: string
  ) => {
    setEditingCell({ groupId, rowId, cellKey });
    setCellDraft(currentVal);
  };

  const commitCellEdit = () => {
    if (!editingCell) return;
    onSetCell(
      editingCell.groupId,
      editingCell.rowId,
      editingCell.cellKey,
      cellDraft
    );
    setEditingCell(null);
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
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-[#656C67]">
          Vista corrida de {monthSpans.length} meses. Toca cualquier celda para escribir; siempre queda una fila vacía entre actividades y puedes arrastrar filas desde los puntos.
        </p>

        <div className="flex flex-wrap items-center gap-1.5 min-w-0 max-w-full">
          {monthSpans.length > 1 ? (
            <div
              role="group"
              aria-label="Saltar a mes en la matriz"
              className="inline-flex items-center gap-1 rounded-full bg-[#ECE8DF] border border-[#E2DDD2] p-0.5"
            >
              {monthSpans.map((span) => (
                <button
                  key={span.monthKey}
                  type="button"
                  data-testid={`matrix-jump-month-${span.monthKey}`}
                  onClick={() => scrollToMonthStart(span.monthKey)}
                  className="min-h-[28px] rounded-full px-2.5 text-[11px] font-medium text-[#4B514D] hover:bg-white hover:text-[#2D312E] transition-colors cursor-pointer whitespace-nowrap"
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
              className="min-h-[34px] inline-flex items-center gap-1.5 rounded-full border border-[#C9D9CE] bg-[#ECF2EE] hover:bg-[#DFEBE3] px-3 text-xs font-medium text-[#2F4A39] cursor-pointer whitespace-nowrap"
            >
              <CalendarDays className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Ir a hoy</span>
            </button>
          ) : null}

          <button
            type="button"
            data-testid="matrix-add-group-toggle"
            onClick={() => setAddingGroup((prev) => !prev)}
            className="min-h-[34px] inline-flex items-center gap-1.5 rounded-full bg-[#6B8E78] hover:bg-[#587864] text-white px-3 text-xs font-medium cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Nuevo grupo</span>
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
                className="sticky left-0 z-30 bg-[#FAF8F4] border-b border-r border-[#E5E1D8] px-3 py-2.5 w-[148px] max-w-[148px] min-w-[148px] sm:w-[172px] sm:max-w-[172px] sm:min-w-[172px]"
              >
                Proyecto / Área
              </th>
              <th
                rowSpan={2}
                className="sm:sticky sm:left-[172px] sm:z-20 bg-[#FBF3D6] border-b border-r border-[#E5E1D8] px-2.5 py-2.5 w-[112px] max-w-[112px] min-w-[112px] text-center text-[#5C450A]"
              >
                ASAP
              </th>
              <th
                rowSpan={2}
                className="sm:sticky sm:left-[284px] sm:z-20 bg-[#ECF2EE] border-b border-r border-[#DFD8C8] px-2.5 py-2.5 w-[112px] max-w-[112px] min-w-[112px] text-center text-[#2F4A39]"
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
                  <span className="sticky left-[148px] sm:left-[396px] z-10 inline-flex items-baseline gap-1.5 px-3 py-1.5 whitespace-nowrap">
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
            {matrix.groups.flatMap((group) => {
              const accent = ACCENT_STYLES[group.color] ?? ACCENT_STYLES.sage;
              const colCount = 3 + days.length;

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

                const renderCell = (cellKey: string, extraClass = '') => {
                  const value = row.cells[cellKey] ?? '';
                  const isEditing =
                    editingCell?.groupId === group.id &&
                    editingCell.rowId === row.id &&
                    editingCell.cellKey === cellKey;
                  const isToday = cellKey === todayKey;

                  return (
                    <td
                      key={cellKey}
                      data-matrix-cell={`${group.id}:${row.id}:${cellKey}`}
                      onClick={() => {
                        if (!isEditing) {
                          startEditingCell(group.id, row.id, cellKey, value);
                        }
                      }}
                      className={`align-top border-r border-b border-[#EDE9DF] p-0 cursor-text transition-colors ${
                        isToday
                          ? isEmptyRow
                            ? 'bg-[#F5F8F6]/70'
                            : 'bg-[#F5F8F6]'
                          : ''
                      } ${extraClass}`}
                    >
                      {isEditing ? (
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
                          className={`w-full h-full ${rowMinHeight} resize-none bg-white px-2 py-1.5 text-[11.5px] leading-snug text-[#2D312E] focus:outline-none focus:ring-2 focus:ring-inset focus:ring-[#6B8E78]`}
                        />
                      ) : (
                        <div
                          className={`${rowMinHeight} px-2 py-1.5 text-[11.5px] leading-snug text-[#2D312E] whitespace-pre-wrap break-words hover:bg-[#FAF8F4]/90`}
                        >
                          {value ? (
                            value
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
                      dragSourceRef.current = payload;
                      setDragSource(payload);
                      e.dataTransfer.effectAllowed = 'move';
                      e.dataTransfer.setData('text/plain', `${group.id}::${row.id}`);
                    }}
                    onDragOver={(e) => {
                      if (!dragSourceRef.current || !onMoveRow) return;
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
                      let activeSource = dragSourceRef.current;
                      if (!activeSource) {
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
                      dragSourceRef.current = null;
                      setDragSource(null);
                      setDragOverTarget(null);
                    }}
                    onDragEnd={() => {
                      dragSourceRef.current = null;
                      setDragSource(null);
                      setDragOverTarget(null);
                    }}
                    className={`${isDragging ? 'opacity-45' : ''} ${
                      isDragOver ? 'outline-2 outline-dashed -outline-offset-2 outline-[#6B8E78]' : ''
                    } ${isEmptyRow ? 'bg-[#FAF8F4]/35' : ''}`}
                  >
                    {/* Sticky left group label / drag handle / row actions */}
                    <td
                      className={`sticky left-0 z-10 border-r border-b border-[#E5E1D8] px-2 py-1.5 align-top w-[148px] max-w-[148px] min-w-[148px] sm:w-[172px] sm:max-w-[172px] sm:min-w-[172px] ${
                        isDragOver
                          ? 'bg-[#ECF2EE]'
                          : isEmptyRow
                            ? 'bg-[#FAF8F4]'
                            : 'bg-white'
                      }`}
                    >
                      {isFirstRow ? (
                        <div className="space-y-1">
                          <div className="flex items-center gap-1">
                            {!isEmptyRow && onMoveRow ? (
                              <span
                                title="Arrastra para mover fila"
                                data-testid={`matrix-drag-${group.id}-${row.id}`}
                                className="inline-flex items-center justify-center w-3.5 h-5 text-[#A39E93] hover:text-[#587864] cursor-grab active:cursor-grabbing shrink-0"
                              >
                                <GripVertical className="w-3.5 h-3.5" aria-hidden="true" />
                              </span>
                            ) : null}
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
                          </div>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={handleFocusAddRow}
                              title={`Escribir nueva fila en ${group.label}`}
                              className="inline-flex items-center gap-0.5 text-[10px] font-medium text-[#466351] hover:text-[#2D312E] cursor-pointer"
                            >
                              <Plus className="w-2.5 h-2.5" aria-hidden="true" />
                              <span>Nueva</span>
                            </button>
                            {matrix.groups.length > 1 ? (
                              <button
                                type="button"
                                onClick={() => onRemoveGroup(group.id)}
                                title={`Eliminar grupo ${group.label}`}
                                aria-label={`Eliminar grupo ${group.label}`}
                                className="inline-flex items-center text-[10px] text-[#8A8F8B] hover:text-[#9A422B] cursor-pointer ml-auto"
                              >
                                <Trash2 className="w-3 h-3" aria-hidden="true" />
                              </button>
                            ) : null}
                          </div>
                        </div>
                      ) : (
                        <div className={`flex items-center justify-between gap-1 ${isEmptyRow ? 'min-h-[22px]' : 'min-h-[30px]'}`}>
                          {!isEmptyRow && onMoveRow ? (
                            <span
                              title="Arrastra para mover fila"
                              data-testid={`matrix-drag-${group.id}-${row.id}`}
                              className="inline-flex items-center gap-1 text-[10px] text-[#8A8F8B] hover:text-[#587864] cursor-grab active:cursor-grabbing"
                            >
                              <GripVertical className="w-3.5 h-3.5" aria-hidden="true" />
                            </span>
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

                    {/* ASAP column */}
                    {renderCell(
                      'asap',
                      `sm:sticky sm:left-[172px] sm:z-10 ${
                        isEmptyRow ? 'bg-[#FAF8F4]' : 'bg-white'
                      } w-[112px] max-w-[112px] min-w-[112px]`
                    )}

                    {/* Relax column */}
                    {renderCell(
                      'relax',
                      `sm:sticky sm:left-[284px] sm:z-10 ${
                        isEmptyRow ? 'bg-[#FAF8F4]' : 'bg-white'
                      } border-r-[#DFD8C8] w-[112px] max-w-[112px] min-w-[112px]`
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
    </div>
  );
}
