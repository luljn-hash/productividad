import { useState } from 'react';
import {
  CalendarClock,
  Check,
  History,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import {
  DAY_REVIEW_DEFAULT_VALUE,
  DAY_REVIEW_MAX,
  DAY_REVIEW_MIN,
  DayReviewState,
  computeAverageScore,
  formatDayReviewDateLabel,
  getDayReviewValuesForDate,
  getPreviousDateKey,
  getSortedDayReviewHistory,
} from '../utils/dayReview';

interface DayReviewBarProps {
  state: DayReviewState;
  todayKey: string;
  onChangeValueForDate: (
    targetDateKey: string,
    questionId: string,
    value: number
  ) => void;
  onUpdateLabel: (questionId: string, label: string) => void;
  onAddQuestion: (label: string) => void;
  onRemoveQuestion: (questionId: string) => void;
  onResetDefaults: () => void;
}

export function DayReviewBar({
  state,
  todayKey,
  onChangeValueForDate,
  onUpdateLabel,
  onAddQuestion,
  onRemoveQuestion,
  onResetDefaults,
}: DayReviewBarProps) {
  const [configOpen, setConfigOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [reviewTarget, setReviewTarget] = useState<'today' | 'yesterday'>('today');
  const [newLabel, setNewLabel] = useState('');

  const yesterdayKey = getPreviousDateKey(todayKey);
  const isYesterday = reviewTarget === 'yesterday';
  const activeDateKey = isYesterday ? yesterdayKey : todayKey;
  const activeSnapshot = getDayReviewValuesForDate(state, activeDateKey, todayKey);
  const yesterdaySaved = Boolean(state.history[yesterdayKey]);

  const historyEntries = getSortedDayReviewHistory(state.history, 14);
  const activeAverage = computeAverageScore(activeSnapshot.values);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newLabel.trim();
    if (!trimmed) return;
    onAddQuestion(trimmed);
    setNewLabel('');
  };

  return (
    <section
      data-testid="day-review-bar"
      data-review-target={reviewTarget}
      aria-label={isYesterday ? 'Revisión de ayer' : 'Revisión del día'}
      className={`mt-5 rounded-[24px] border p-4 sm:p-5 shadow-[0_6px_24px_rgba(45,49,46,0.04)] transition-colors ${
        isYesterday
          ? 'bg-[#F5F8F6] border-[#C9D9CE]'
          : 'bg-white border-[#E7E3DA]'
      }`}
    >
      <div className="flex flex-wrap items-start sm:items-center justify-between gap-2.5 mb-3.5">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-display text-lg sm:text-[19px] font-semibold tracking-tight text-[#2D312E] leading-tight">
              {isYesterday ? 'Revisión de ayer' : 'Revisión del día'}
            </h2>
            {isYesterday ? (
              <span className="inline-flex items-center rounded-full bg-white border border-[#C9D9CE] px-2 py-0.5 font-mono text-[10.5px] font-medium text-[#466351] whitespace-nowrap">
                {formatDayReviewDateLabel(yesterdayKey)}
              </span>
            ) : null}
            {activeSnapshot.hasSaved ? (
              <span
                data-testid="day-review-saved-badge"
                className="inline-flex items-center gap-1 rounded-full bg-[#ECF2EE] border border-[#C9D9CE] px-2.5 py-0.5 text-[11px] font-medium text-[#2F4A39] whitespace-nowrap"
              >
                <Check className="w-3 h-3" strokeWidth={2.5} aria-hidden="true" />
                <span>
                  {isYesterday ? 'Guardado en ayer' : 'Guardado'} ·{' '}
                  {activeAverage.toFixed(1)}/{DAY_REVIEW_MAX}
                </span>
              </span>
            ) : (
              <span className="text-[11px] text-[#757C77]">
                {isYesterday
                  ? 'Sin registro aún · ajusta cualquier deslizador para guardarlo'
                  : 'Se guarda automáticamente con tu último ajuste de hoy'}
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          <button
            type="button"
            data-testid="day-review-yesterday-btn"
            aria-pressed={isYesterday}
            onClick={() =>
              setReviewTarget((prev) => (prev === 'today' ? 'yesterday' : 'today'))
            }
            className={`min-h-[34px] inline-flex items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
              isYesterday
                ? 'bg-[#6B8E78] border-[#6B8E78] text-white hover:bg-[#587864]'
                : 'bg-[#FAF8F4] border-[#E2DDD2] hover:bg-[#EFECE4] text-[#4B514D]'
            }`}
          >
            <CalendarClock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>
              {isYesterday
                ? 'Volver a hoy'
                : yesterdaySaved
                  ? 'Ayer ✓'
                  : 'Revisar ayer'}
            </span>
          </button>

          {historyEntries.length > 0 ? (
            <button
              type="button"
              data-testid="day-review-history-btn"
              aria-expanded={historyOpen}
              onClick={() => {
                setHistoryOpen((prev) => !prev);
                setConfigOpen(false);
              }}
              className={`min-h-[34px] inline-flex items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                historyOpen
                  ? 'bg-[#ECF2EE] border-[#C9D9CE] text-[#2F4A39]'
                  : 'bg-[#FAF8F4] border-[#E2DDD2] hover:bg-[#EFECE4] text-[#4B514D]'
              }`}
            >
              <History className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Historial ({historyEntries.length})</span>
            </button>
          ) : null}

          <button
            type="button"
            data-testid="day-review-config-btn"
            aria-expanded={configOpen}
            onClick={() => {
              setConfigOpen((prev) => !prev);
              setHistoryOpen(false);
            }}
            className={`min-h-[34px] inline-flex items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
              configOpen
                ? 'bg-[#2D312E] border-[#2D312E] text-white'
                : 'bg-[#FAF8F4] border-[#E2DDD2] hover:bg-[#EFECE4] text-[#4B514D]'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{configOpen ? 'Listo' : 'Configurar'}</span>
          </button>
        </div>
      </div>

      {/* Always-visible 5 (or configured) sliders */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
        {state.questions.map((question) => {
          const val =
            activeSnapshot.values[question.id] ?? DAY_REVIEW_DEFAULT_VALUE;
          const inputId = `day-review-slider-${reviewTarget}-${question.id}`;
          return (
            <div
              key={question.id}
              data-testid={`day-review-item-${question.id}`}
              className="rounded-2xl bg-[#FAF8F4] border border-[#EDE9DF] px-3 py-2.5 flex flex-col justify-between gap-2"
            >
              <div className="flex items-start justify-between gap-2">
                <label
                  htmlFor={inputId}
                  className="text-xs font-medium text-[#2D312E] leading-snug"
                >
                  {question.label}
                </label>
                <span
                  data-testid={`day-review-value-${question.id}`}
                  className="font-mono tabular-nums text-[11px] font-semibold text-[#466351] shrink-0 whitespace-nowrap"
                >
                  {val}/{DAY_REVIEW_MAX}
                </span>
              </div>

              <div className="space-y-1">
                <input
                  id={inputId}
                  type="range"
                  min={DAY_REVIEW_MIN}
                  max={DAY_REVIEW_MAX}
                  step={1}
                  value={val}
                  aria-label={`${question.label}${isYesterday ? ' (ayer)' : ''}`}
                  onChange={(e) =>
                    onChangeValueForDate(
                      activeDateKey,
                      question.id,
                      Number(e.target.value)
                    )
                  }
                  className="ancla-slider w-full cursor-pointer"
                />
                <div className="flex items-center justify-between text-[10px] font-mono tabular-nums text-[#8A8F8B]">
                  <span>{DAY_REVIEW_MIN}</span>
                  <span>{DAY_REVIEW_MAX}</span>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Inline configuration editor */}
      {configOpen ? (
        <div
          data-testid="day-review-config-panel"
          className="mt-4 pt-4 border-t border-[#F0ECE3] space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-semibold text-[#2D312E]">
              Personalizar cuestiones del cierre diario
            </p>
            <button
              type="button"
              data-testid="day-review-reset-btn"
              onClick={onResetDefaults}
              className="inline-flex items-center gap-1 rounded-full bg-[#FAF8F4] border border-[#E2DDD2] hover:bg-[#EFECE4] px-2.5 py-1 text-[11px] font-medium text-[#4B514D] cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" aria-hidden="true" />
              <span>Restaurar 5 por defecto</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {state.questions.map((question) => (
              <div
                key={question.id}
                className="flex items-center gap-2 rounded-xl bg-[#FAF8F4] border border-[#EDE9DF] px-2.5 py-1.5"
              >
                <input
                  type="text"
                  value={question.label}
                  aria-label={`Editar cuestión ${question.label}`}
                  onChange={(e) => onUpdateLabel(question.id, e.target.value)}
                  className="flex-1 min-w-0 bg-transparent text-xs text-[#2D312E] focus:outline-none py-1"
                />
                {state.questions.length > 1 ? (
                  <button
                    type="button"
                    aria-label={`Eliminar ${question.label}`}
                    onClick={() => onRemoveQuestion(question.id)}
                    className="p-1.5 rounded-full text-[#757C77] hover:text-[#B4533C] hover:bg-black/5 transition-colors cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                ) : null}
              </div>
            ))}
          </div>

          <form onSubmit={handleAdd} className="flex items-center gap-2">
            <input
              type="text"
              data-testid="day-review-new-input"
              value={newLabel}
              onChange={(e) => setNewLabel(e.target.value)}
              placeholder="Agregar otra cuestión..."
              className="flex-1 min-w-0 rounded-xl bg-[#FAF8F4] border border-[#E2DDD2] px-3 py-2 text-xs text-[#2D312E] placeholder:text-[#8A8F8B] focus:outline-none focus:border-[#6B8E78]"
            />
            <button
              type="submit"
              data-testid="day-review-add-btn"
              disabled={!newLabel.trim()}
              className="min-h-[34px] inline-flex items-center gap-1 rounded-full bg-[#6B8E78] hover:bg-[#587864] disabled:opacity-40 text-white px-3.5 text-xs font-medium transition-colors cursor-pointer shrink-0"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Agregar</span>
            </button>
          </form>
        </div>
      ) : null}

      {/* Stored end-of-day history */}
      {historyOpen && historyEntries.length > 0 ? (
        <div
          data-testid="day-review-history-panel"
          className="mt-4 pt-4 border-t border-[#F0ECE3] space-y-2"
        >
          <p className="text-xs font-semibold text-[#2D312E]">
            Registros guardados al cierre del día
          </p>
          <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
            {historyEntries.map((entry) => {
              const avg = computeAverageScore(entry.values);
              const isTodayEntry = entry.dateKey === todayKey;
              const isYesterdayEntry = entry.dateKey === yesterdayKey;
              return (
                <div
                  key={entry.dateKey}
                  className="rounded-xl bg-[#FAF8F4] border border-[#EDE9DF] px-3 py-2.5 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#2D312E]">
                      {isTodayEntry
                        ? 'Hoy'
                        : isYesterdayEntry
                          ? 'Ayer'
                          : formatDayReviewDateLabel(entry.dateKey)}
                      <span className="ml-1.5 font-mono text-[10px] font-normal text-[#757C77]">
                        {entry.dateKey}
                      </span>
                    </span>
                    <span className="font-mono tabular-nums text-[11px] font-semibold text-[#466351]">
                      Prom. {avg.toFixed(1)}/{DAY_REVIEW_MAX}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {Object.entries(entry.values).map(([qid, value]) => (
                      <span
                        key={qid}
                        className="inline-flex items-center gap-1 rounded-full bg-white border border-[#E5E1D8] px-2 py-0.5 text-[11px] text-[#4B514D]"
                      >
                        <span className="truncate max-w-[140px]">
                          {entry.labels[qid] ?? qid}:
                        </span>
                        <strong className="font-mono tabular-nums text-[#2D312E]">
                          {value}
                        </strong>
                      </span>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : null}
    </section>
  );
}
