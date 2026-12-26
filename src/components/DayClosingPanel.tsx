import { FormEvent, useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Moon,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import {
  DayClosingItem,
  cloneDefaultDayClosingItems,
  countCompletedDayClosing,
  moveDayClosingItem,
} from '../utils/dayClosingChecklist';

interface DayClosingPanelProps {
  items: DayClosingItem[];
  checkedIds: string[];
  sheetsConfigured: boolean;
  isRefreshing: boolean;
  isSaving: boolean;
  onToggleItem: (id: string) => void;
  onSaveItems: (nextItems: DayClosingItem[]) => void | Promise<void>;
  onRefreshFromSheets: () => void | Promise<void>;
  onResetChecks: () => void;
}

export function DayClosingPanel({
  items,
  checkedIds,
  sheetsConfigured,
  isRefreshing,
  isSaving,
  onToggleItem,
  onSaveItems,
  onRefreshFromSheets,
  onResetChecks,
}: DayClosingPanelProps) {
  const [editing, setEditing] = useState(false);
  const [draftItems, setDraftItems] = useState<DayClosingItem[]>(items);
  const [newText, setNewText] = useState('');
  const [newNote, setNewNote] = useState('');

  useEffect(() => {
    if (!editing) {
      setDraftItems(items);
    }
  }, [items, editing]);

  const { done, total, allDone } = countCompletedDayClosing(items, checkedIds);
  const pct = total > 0 ? Math.round((done / total) * 100) : 0;

  const handleOpenEdit = () => {
    setDraftItems(items.map((item) => ({ ...item })));
    setEditing(true);
  };

  const handleCancelEdit = () => {
    setDraftItems(items);
    setNewText('');
    setNewNote('');
    setEditing(false);
  };

  const handleAddDraft = (e: FormEvent) => {
    e.preventDefault();
    const cleanText = newText.trim();
    if (!cleanText) return;
    const cleanNote = newNote.trim();
    setDraftItems((prev) => [
      ...prev,
      {
        id: `close-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        text: cleanText,
        note: cleanNote,
      },
    ]);
    setNewText('');
    setNewNote('');
  };

  const handleSave = async () => {
    const cleaned = draftItems
      .map((item) => ({
        ...item,
        text: item.text.trim(),
        note: item.note.trim(),
      }))
      .filter((item) => item.text.length > 0 || item.note.length > 0);
    await onSaveItems(cleaned);
    setEditing(false);
  };

  return (
    <section
      aria-label="Checklist de cierre de día"
      data-testid="day-closing-panel"
      className="bg-white rounded-3xl border border-[#E7E3DA] p-5 sm:p-7 shadow-[0_4px_24px_rgba(45,49,46,0.04)] animate-gentle-in space-y-5"
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1 min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#7C6A54]">
              <Moon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Ritual de cierre · sincronizado con «Cierre_Dia»</span>
            </span>
          </div>
          <h1
            className="font-display text-2xl sm:text-[28px] font-medium text-[#2D312E]"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Cierre de día
          </h1>
          <p className="text-sm text-[#656C67]">
            Deja todo listo hoy para despertar ligero mañana.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {sheetsConfigured && !editing ? (
            <button
              type="button"
              data-testid="day-closing-refresh-btn"
              onClick={onRefreshFromSheets}
              disabled={isRefreshing}
              className="min-h-[38px] inline-flex items-center gap-1.5 rounded-full border border-[#D8D3C8] bg-[#FAF8F4] hover:bg-[#EFECE4] disabled:opacity-50 px-3.5 text-xs font-medium text-[#2D312E] transition-colors cursor-pointer whitespace-nowrap"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 shrink-0 ${isRefreshing ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>{isRefreshing ? 'Actualizando...' : 'Leer Sheets'}</span>
            </button>
          ) : null}

          <button
            type="button"
            data-testid="day-closing-edit-btn"
            onClick={editing ? handleCancelEdit : handleOpenEdit}
            aria-pressed={editing}
            className={`min-h-[38px] inline-flex items-center gap-1.5 rounded-full px-3.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
              editing
                ? 'bg-[#2D312E] hover:bg-[#1F2220] text-[#F7F5F0]'
                : 'border border-[#D8D3C8] bg-[#FAF8F4] hover:bg-[#EFECE4] text-[#2D312E]'
            }`}
          >
            {editing ? (
              <>
                <X className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Cancelar</span>
              </>
            ) : (
              <>
                <Pencil className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Editar</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Progress strip */}
      <div className="rounded-2xl bg-[#F2EFE7] border border-[#DFD8C8] px-4 py-3 space-y-2">
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="font-medium text-[#2D312E]">
            {allDone
              ? 'Día cerrado. Todo listo para mañana.'
              : 'Progreso del cierre'}
          </span>
          <span
            data-testid="day-closing-progress"
            className="font-mono tabular-nums font-medium text-[#6E5C49]"
          >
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

      {/* Checklist view vs edit view */}
      {editing ? (
        <div className="space-y-3" data-testid="day-closing-editor">
          <ul className="space-y-2">
            {draftItems.map((item, idx) => (
              <li
                key={item.id}
                className="flex items-start gap-2 rounded-2xl border border-[#E5E1D8] bg-[#FAF8F4] p-3"
              >
                <div className="flex flex-col gap-0.5 shrink-0 pt-1">
                  <button
                    type="button"
                    onClick={() =>
                      setDraftItems((prev) => moveDayClosingItem(prev, item.id, 'up'))
                    }
                    disabled={idx === 0}
                    aria-label={`Subir "${item.text}"`}
                    className="w-7 h-6 inline-flex items-center justify-center rounded-md hover:bg-[#ECE8DF] text-[#656C67] disabled:opacity-30 cursor-pointer"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setDraftItems((prev) => moveDayClosingItem(prev, item.id, 'down'))
                    }
                    disabled={idx === draftItems.length - 1}
                    aria-label={`Bajar "${item.text}"`}
                    className="w-7 h-6 inline-flex items-center justify-center rounded-md hover:bg-[#ECE8DF] text-[#656C67] disabled:opacity-30 cursor-pointer"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="flex-1 min-w-0 space-y-1.5">
                  <input
                    type="text"
                    value={item.text}
                    aria-label={`Tarea de cierre ${idx + 1}`}
                    onChange={(e) =>
                      setDraftItems((prev) =>
                        prev.map((row) =>
                          row.id === item.id ? { ...row, text: e.target.value } : row
                        )
                      )
                    }
                    placeholder="Nombre de la tarea..."
                    className="w-full rounded-xl border border-[#E2DDD2] bg-white px-3 py-1.5 text-sm font-medium text-[#2D312E] focus:border-[#6B8E78] focus:outline-none"
                  />
                  <input
                    type="text"
                    value={item.note}
                    aria-label={`Nota de cierre ${idx + 1}`}
                    onChange={(e) =>
                      setDraftItems((prev) =>
                        prev.map((row) =>
                          row.id === item.id ? { ...row, note: e.target.value } : row
                        )
                      )
                    }
                    placeholder="Nota opcional..."
                    className="w-full rounded-xl border border-[#E7E3DA] bg-white px-3 py-1 text-xs text-[#656C67] focus:border-[#6B8E78] focus:outline-none"
                  />
                </div>

                <button
                  type="button"
                  onClick={() =>
                    setDraftItems((prev) => prev.filter((row) => row.id !== item.id))
                  }
                  aria-label={`Eliminar "${item.text}"`}
                  className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-full hover:bg-[#ECE8DF] text-[#7A817C] cursor-pointer shrink-0"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </li>
            ))}
          </ul>

          <form
            onSubmit={handleAddDraft}
            className="rounded-2xl border border-dashed border-[#D8D3C8] bg-[#FAF8F4] p-3 space-y-2"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                type="text"
                data-testid="day-closing-new-text"
                value={newText}
                onChange={(e) => setNewText(e.target.value)}
                placeholder="Nueva tarea (ej. Preparar ropa)..."
                className="min-h-[40px] rounded-xl border border-[#E2DDD2] bg-white px-3 text-sm text-[#2D312E] placeholder:text-[#A39E93] focus:border-[#6B8E78] focus:outline-none"
              />
              <input
                type="text"
                data-testid="day-closing-new-note"
                value={newNote}
                onChange={(e) => setNewNote(e.target.value)}
                placeholder="Nota opcional..."
                className="min-h-[40px] rounded-xl border border-[#E2DDD2] bg-white px-3 text-sm text-[#2D312E] placeholder:text-[#A39E93] focus:border-[#6B8E78] focus:outline-none"
              />
            </div>
            <div className="flex justify-end">
              <button
                type="submit"
                data-testid="day-closing-add-btn"
                className="min-h-[36px] inline-flex items-center gap-1 rounded-full border border-[#C4DCCB] bg-[#ECF2EE] hover:bg-[#DFECE3] px-3.5 text-xs font-medium text-[#2F4A39] cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Añadir tarea</span>
              </button>
            </div>
          </form>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <button
              type="button"
              onClick={() => setDraftItems(cloneDefaultDayClosingItems())}
              className="min-h-[38px] inline-flex items-center gap-1.5 rounded-full border border-[#E2DDD2] bg-white hover:bg-[#FAF8F4] px-3.5 text-xs font-medium text-[#656C67] cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Restaurar sugerencias</span>
            </button>

            <button
              type="button"
              data-testid="day-closing-save-btn"
              onClick={handleSave}
              disabled={isSaving}
              className="min-h-[40px] inline-flex items-center gap-1.5 rounded-full bg-[#6B8E78] hover:bg-[#587864] disabled:opacity-60 px-5 text-xs font-semibold text-white cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" aria-hidden="true" />
              <span>
                {isSaving
                  ? 'Guardando...'
                  : sheetsConfigured
                    ? 'Guardar en Sheets'
                    : 'Guardar cambios'}
              </span>
            </button>
          </div>
        </div>
      ) : (
        <ul className="space-y-2">
          {items.map((item) => {
            const checked = checkedIds.includes(item.id);
            return (
              <li
                key={item.id}
                className={`rounded-2xl border px-3.5 py-2.5 transition-colors ${
                  checked
                    ? 'bg-[#ECF2EE]/80 border-[#C9D9CE]'
                    : 'bg-[#FAF8F4] border-[#EDE9DF]'
                }`}
              >
                <button
                  type="button"
                  data-testid={`day-closing-item-${item.id}`}
                  onClick={() => onToggleItem(item.id)}
                  aria-pressed={checked}
                  className="w-full flex items-start gap-3 text-left cursor-pointer min-h-[38px] py-0.5"
                >
                  <span
                    className={`mt-0.5 w-5 h-5 rounded-full border flex items-center justify-center shrink-0 transition-colors ${
                      checked
                        ? 'bg-[#6B8E78] border-[#6B8E78] text-white'
                        : 'border-[#CFCAC0] bg-white'
                    }`}
                  >
                    {checked ? (
                      <Check className="w-3 h-3" strokeWidth={2.75} />
                    ) : null}
                  </span>
                  <div className="flex-1 min-w-0">
                    <p
                      className={`text-sm leading-snug break-words ${
                        checked
                          ? 'line-through text-[#757C77]'
                          : 'text-[#2D312E] font-medium'
                      }`}
                    >
                      {item.text}
                    </p>
                    {item.note ? (
                      <p className="mt-0.5 text-xs text-[#656C67] break-words">
                        {item.note}
                      </p>
                    ) : null}
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {/* Footer */}
      {!editing ? (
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

          <span className="text-[11px] text-[#757C77]">
            {sheetsConfigured
              ? 'Editable aquí o en la pestaña «Cierre_Dia» de tu Google Sheet.'
              : 'Conecta Google Sheets en Configuración para editarlo también desde «Cierre_Dia».'}
          </span>
        </div>
      ) : null}
    </section>
  );
}
