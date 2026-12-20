import { FormEvent, useLayoutEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Plus,
  RotateCcw,
  Settings2,
  Sun,
  Trash2,
} from 'lucide-react';
import {
  SundayChecklistItem,
  countSundayProgress,
} from '../utils/sundayChecklist';

interface SundayChecklistPanelProps {
  items: SundayChecklistItem[];
  isTodaySunday: boolean;
  onToggleItem: (id: string) => void;
  onUpdateText: (id: string, text: string) => void;
  onAddItem: (text: string) => void;
  onDeleteItem: (id: string) => void;
  onMoveItem: (id: string, direction: 'up' | 'down') => void;
  onResetChecks: () => void;
  onRestoreDefaults: () => void;
}

function AutoResizeSundayTextarea({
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

export function SundayChecklistPanel({
  items,
  isTodaySunday,
  onToggleItem,
  onUpdateText,
  onAddItem,
  onDeleteItem,
  onMoveItem,
  onResetChecks,
  onRestoreDefaults,
}: SundayChecklistPanelProps) {
  const [configuring, setConfiguring] = useState(false);
  const [newItemText, setNewItemText] = useState('');
  const { done, total, allDone } = countSundayProgress(items);
  const pct = total > 0 ? Math.round((done / total) * 100) : 0;

  const handleAdd = (e: FormEvent) => {
    e.preventDefault();
    const clean = newItemText.trim();
    if (!clean) return;
    onAddItem(clean);
    setNewItemText('');
  };

  return (
    <section
      aria-label="Checklist de domingo para disfrutar el día"
      data-testid="sunday-checklist-panel"
      className="bg-white rounded-3xl border border-[#E7E3DA] p-5 sm:p-7 shadow-[0_4px_24px_rgba(45,49,46,0.04)] animate-gentle-in space-y-5"
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1 min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#7C6A54]">
              <Sun className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>
                {isTodaySunday ? 'Hoy es domingo · activada automáticamente' : 'Ritual de domingo'}
              </span>
            </span>
          </div>
          <h1
            className="font-display text-2xl sm:text-[28px] font-medium text-[#2D312E]"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Disfruta tu domingo
          </h1>
          <p className="text-sm text-[#656C67]">
            Sin presión ni pendientes pesados. Marca lo que te dé calma y alegría hoy.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setConfiguring((prev) => !prev)}
          aria-pressed={configuring}
          className={`min-h-[40px] inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
            configuring
              ? 'bg-[#2D312E] hover:bg-[#1F2220] text-[#F7F5F0]'
              : 'border border-[#D8D3C8] bg-[#FAF8F4] hover:bg-[#EFECE4] text-[#2D312E]'
          }`}
        >
          <Settings2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>{configuring ? 'Listo' : 'Configurar'}</span>
        </button>
      </div>

      {/* Gentle progress bar */}
      <div className="rounded-2xl bg-[#F2EFE7] border border-[#DFD8C8] px-4 py-3 space-y-2">
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="font-medium text-[#2D312E]">
            {allDone
              ? 'Domingo disfrutado a tu ritmo.'
              : 'Progreso sin prisa'}
          </span>
          <span className="font-mono tabular-nums font-medium text-[#6E5C49]">
            {done}/{total} · {pct}%
          </span>
        </div>
        <div className="h-2 rounded-full bg-[#E2DDD2] overflow-hidden">
          <div
            className="h-full rounded-full bg-[#6B8E78] transition-all duration-300"
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>

      {/* Checklist items */}
      {items.length === 0 ? (
        <div className="rounded-2xl bg-[#FAF8F4] border border-[#EDE9DF] p-5 text-center space-y-2">
          <p className="text-sm text-[#656C67]">
            Aún no tienes momentos en tu checklist de domingo.
          </p>
          <button
            type="button"
            onClick={onRestoreDefaults}
            className="min-h-[38px] inline-flex items-center gap-1.5 rounded-full border border-[#D8D3C8] bg-white hover:bg-[#EFECE4] px-4 text-xs font-medium text-[#2D312E] cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Restaurar sugerencias</span>
          </button>
        </div>
      ) : (
        <ul className="space-y-2">
          {items.map((item, idx) => (
            <li
              key={item.id}
              className={`flex items-center gap-2 rounded-2xl border px-3 py-2 transition-colors ${
                item.done && !configuring
                  ? 'bg-[#ECF2EE]/80 border-[#C9D9CE]'
                  : 'bg-[#FAF8F4] border-[#EDE9DF]'
              }`}
            >
              {configuring ? (
                <>
                  <div className="flex flex-col gap-0.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => onMoveItem(item.id, 'up')}
                      disabled={idx === 0}
                      aria-label={`Subir "${item.text}"`}
                      className="w-7 h-6 inline-flex items-center justify-center rounded-md hover:bg-[#ECE8DF] text-[#656C67] disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onMoveItem(item.id, 'down')}
                      disabled={idx === items.length - 1}
                      aria-label={`Bajar "${item.text}"`}
                      className="w-7 h-6 inline-flex items-center justify-center rounded-md hover:bg-[#ECE8DF] text-[#656C67] disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <AutoResizeSundayTextarea
                    ariaLabel={`Texto del momento de domingo ${idx + 1}`}
                    value={item.text}
                    onChange={(nextValue) => onUpdateText(item.id, nextValue)}
                    className="flex-1 min-w-0 bg-transparent text-sm text-[#2D312E] focus:outline-none py-1 px-1 rounded-lg focus:bg-white/90"
                  />

                  <button
                    type="button"
                    onClick={() => onDeleteItem(item.id)}
                    aria-label={`Eliminar "${item.text}"`}
                    className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-full hover:bg-[#ECE8DF] text-[#7A817C] cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => onToggleItem(item.id)}
                  aria-pressed={item.done}
                  className="w-full flex items-center gap-3 text-left py-1 cursor-pointer min-h-[42px]"
                >
                  <span
                    className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 transition-colors ${
                      item.done
                        ? 'bg-[#6B8E78] border-[#6B8E78] text-white'
                        : 'border-[#CFCAC0] bg-white'
                    }`}
                  >
                    {item.done ? (
                      <Check className="w-3 h-3" strokeWidth={2.75} />
                    ) : null}
                  </span>
                  <span
                    className={`flex-1 min-w-0 text-sm leading-snug break-words ${
                      item.done
                        ? 'line-through text-[#757C77]'
                        : 'text-[#2D312E] font-medium'
                    }`}
                  >
                    {item.text}
                  </span>
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      {/* Add new item form (visible in configure mode) */}
      {configuring ? (
        <form onSubmit={handleAdd} className="flex flex-wrap sm:flex-nowrap gap-2 pt-1">
          <label htmlFor="new-sunday-item" className="sr-only">
            Nuevo momento para el domingo
          </label>
          <input
            id="new-sunday-item"
            type="text"
            value={newItemText}
            onChange={(e) => setNewItemText(e.target.value)}
            placeholder="Agregar un momento para disfrutar..."
            className="flex-1 min-w-[180px] min-h-[44px] rounded-2xl border border-[#E5E1D8] bg-[#FAF8F4] px-3.5 py-2 text-sm text-[#2D312E] placeholder:text-[#A39E93] focus:border-[#6B8E78] focus:outline-none"
          />
          <button
            type="submit"
            className="min-h-[44px] inline-flex items-center justify-center gap-1 rounded-2xl bg-[#6B8E78] hover:bg-[#587864] text-white text-sm font-medium px-4 cursor-pointer shrink-0"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Añadir</span>
          </button>
        </form>
      ) : null}

      {/* Footer quiet actions */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#F0ECE3]">
        <button
          type="button"
          onClick={onResetChecks}
          disabled={done === 0}
          className="min-h-[38px] inline-flex items-center gap-1.5 rounded-full border border-[#E2DDD2] bg-[#FAF8F4] hover:bg-[#EFECE4] disabled:opacity-45 px-3.5 text-xs font-medium text-[#4B514D] transition-colors cursor-pointer whitespace-nowrap"
        >
          <RotateCcw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>Limpiar marcas</span>
        </button>

        {configuring ? (
          <button
            type="button"
            onClick={onRestoreDefaults}
            className="min-h-[38px] inline-flex items-center gap-1.5 rounded-full border border-[#E2DDD2] bg-white hover:bg-[#FAF8F4] px-3.5 text-xs font-medium text-[#656C67] transition-colors cursor-pointer whitespace-nowrap"
          >
            <span>Restaurar sugerencias</span>
          </button>
        ) : (
          <span className="text-[11px] text-[#757C77]">
            Puedes editar esta lista en “Configurar”.
          </span>
        )}
      </div>
    </section>
  );
}
