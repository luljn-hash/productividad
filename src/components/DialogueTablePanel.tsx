import { DragEvent, useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Copy,
  GripVertical,
  Loader2,
  Plus,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import {
  DIALOGUE_SPEAKERS,
  DialogueRow,
  DialogueSpeaker,
  buildDialogueTableTsv,
  classifyTranslateResponse,
} from '../utils/dialogueTable';
import {
  SheetsSyncConfig,
  isSheetsSyncConfigured,
  translateTextViaAppsScript,
} from '../utils/sheetsSync';

interface DialogueTablePanelProps {
  rows: DialogueRow[];
  onChangeSpeaker: (id: string, speaker: DialogueSpeaker) => void;
  onChangePortuguese: (id: string, text: string) => void;
  onChangeSpanish: (id: string, text: string) => void;
  onSetTranslation: (id: string, translation: string) => void;
  onReorderRows: (fromId: string, toId: string) => void;
  onMoveRow: (id: string, offset: -1 | 1) => void;
  onAddRow: () => void;
  onRemoveRow: (id: string) => void;
  onClearTexts: () => void;
  onShowToast: (message: string) => void;
  sheetsSyncConfig?: SheetsSyncConfig;
  testIdPrefix?: string;
  eyebrowPrefix?: string;
  title?: string;
  description?: string;
  ariaLabel?: string;
}

const TRANSLATE_DEBOUNCE_MS = 650;

export function DialogueTablePanel({
  rows,
  onChangeSpeaker,
  onChangePortuguese,
  onChangeSpanish,
  onSetTranslation,
  onReorderRows,
  onMoveRow,
  onAddRow,
  onRemoveRow,
  onClearTexts,
  onShowToast,
  sheetsSyncConfig,
  testIdPrefix = 'dialogue',
  eyebrowPrefix = 'Guion bilingüe',
  title = 'Portugués / Español',
  description = 'Elige Speaker 1 o Speaker 2, escribe en español y la cuarta columna traduce automáticamente al portugués. Arrastra las filas arriba o abajo para reordenarlas.',
  ariaLabel = 'Tabla de diálogo en portugués y español',
}: DialogueTablePanelProps) {
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);
  const [translatingIds, setTranslatingIds] = useState<Record<string, boolean>>({});
  const [errorById, setErrorById] = useState<Record<string, string>>({});
  const [sourceById, setSourceById] = useState<Record<string, 'server' | 'sheets'>>({});
  const [copiedTable, setCopiedTable] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);

  const timersRef = useRef<Record<string, number>>({});
  const requestSeqRef = useRef<Record<string, number>>({});
  const abortControllersRef = useRef<Record<string, AbortController>>({});

  useEffect(() => {
    const timers = timersRef.current;
    const controllers = abortControllersRef.current;
    return () => {
      for (const timerId of Object.values(timers)) {
        window.clearTimeout(timerId);
      }
      for (const ctrl of Object.values(controllers)) {
        ctrl.abort();
      }
    };
  }, []);

  const translateRowText = async (rowId: string, text: string, attempt = 0) => {
    const trimmed = text.trim();
    const seq = attempt === 0 ? (requestSeqRef.current[rowId] ?? 0) + 1 : requestSeqRef.current[rowId] ?? 1;
    if (attempt === 0) {
      requestSeqRef.current[rowId] = seq;
    }

    if (abortControllersRef.current[rowId]) {
      abortControllersRef.current[rowId].abort();
      delete abortControllersRef.current[rowId];
    }

    if (!trimmed) {
      setTranslatingIds((prev) => {
        const next = { ...prev };
        delete next[rowId];
        return next;
      });
      setErrorById((prev) => {
        const next = { ...prev };
        delete next[rowId];
        return next;
      });
      onSetTranslation(rowId, '');
      return;
    }

    setTranslatingIds((prev) => ({ ...prev, [rowId]: true }));
    setErrorById((prev) => {
      const next = { ...prev };
      delete next[rowId];
      return next;
    });

    const controller = new AbortController();
    abortControllersRef.current[rowId] = controller;
    let timedOut = false;
    const timeoutId = window.setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, 45000);

    let retryDelayMs: number | null = null;

    try {
      const res = await fetch('/api/translate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        cache: 'no-store',
        body: JSON.stringify({ text: trimmed }),
        signal: controller.signal,
      });

      const rawBody = await res.text();
      if (requestSeqRef.current[rowId] !== seq) return;

      const outcome = classifyTranslateResponse({
        ok: res.ok,
        status: res.status,
        redirected: res.redirected,
        contentType: res.headers.get('content-type') ?? '',
        rawBody,
        attempt,
      });

      if (outcome.action === 'retry') {
        retryDelayMs = outcome.delayMs;
        return;
      }

      if (outcome.action === 'error') {
        if (
          outcome.staticHost &&
          sheetsSyncConfig &&
          isSheetsSyncConfigured(sheetsSyncConfig)
        ) {
          const fallback = await translateTextViaAppsScript(
            sheetsSyncConfig,
            trimmed,
            'es',
            'pt'
          );
          if (requestSeqRef.current[rowId] !== seq) return;
          if (fallback.ok) {
            setSourceById((prev) => ({ ...prev, [rowId]: 'sheets' }));
            onSetTranslation(rowId, fallback.translation);
            return;
          }
          setErrorById((prev) => ({
            ...prev,
            [rowId]: fallback.error,
          }));
          return;
        }
        setErrorById((prev) => ({
          ...prev,
          [rowId]: outcome.message,
        }));
        return;
      }

      setSourceById((prev) => ({ ...prev, [rowId]: 'server' }));
      onSetTranslation(rowId, outcome.translation);
    } catch {
      if (requestSeqRef.current[rowId] !== seq) return;
      if (attempt === 0 && !timedOut) {
        retryDelayMs = 800;
        return;
      }
      setErrorById((prev) => ({
        ...prev,
        [rowId]: timedOut
          ? 'La traducción tardó demasiado. Intenta de nuevo.'
          : 'Sin conexión para traducir. Intenta de nuevo.',
      }));
    } finally {
      window.clearTimeout(timeoutId);
      if (abortControllersRef.current[rowId] === controller) {
        delete abortControllersRef.current[rowId];
      }
      if (retryDelayMs !== null && requestSeqRef.current[rowId] === seq) {
        timersRef.current[rowId] = window.setTimeout(() => {
          if (requestSeqRef.current[rowId] === seq) {
            void translateRowText(rowId, text, 1);
          }
        }, retryDelayMs);
      } else if (requestSeqRef.current[rowId] === seq) {
        setTranslatingIds((prev) => {
          const next = { ...prev };
          delete next[rowId];
          return next;
        });
      }
    }
  };

  const handleSpanishInput = (rowId: string, nextValue: string) => {
    onChangeSpanish(rowId, nextValue);
    if (timersRef.current[rowId]) {
      window.clearTimeout(timersRef.current[rowId]);
    }
    if (!nextValue.trim()) {
      void translateRowText(rowId, '');
      return;
    }
    timersRef.current[rowId] = window.setTimeout(() => {
      void translateRowText(rowId, nextValue);
    }, TRANSLATE_DEBOUNCE_MS);
  };

  const handleCopyTable = async () => {
    const tsv = buildDialogueTableTsv(rows);
    try {
      await navigator.clipboard.writeText(tsv);
      setCopiedTable(true);
      onShowToast('Tabla copiada para pegar en Google Sheets o Docs.');
      window.setTimeout(() => setCopiedTable(false), 2200);
    } catch {
      onShowToast('No se pudo copiar automáticamente en este navegador.');
    }
  };

  const handleDragStart = (e: DragEvent<HTMLTableRowElement>, id: string) => {
    setDraggingId(id);
    setDragOverId(id);
    e.dataTransfer.effectAllowed = 'move';
    try {
      e.dataTransfer.setData('text/plain', id);
    } catch {
      // Ignore synthetic drag environments
    }
  };

  const handleDragOver = (e: DragEvent<HTMLTableRowElement>, id: string) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverId !== id) {
      setDragOverId(id);
    }
  };

  const handleDrop = (e: DragEvent<HTMLTableRowElement>, targetId: string) => {
    e.preventDefault();
    const sourceId =
      draggingId ||
      (() => {
        try {
          return e.dataTransfer.getData('text/plain');
        } catch {
          return '';
        }
      })();
    if (sourceId && sourceId !== targetId) {
      onReorderRows(sourceId, targetId);
    }
    setDraggingId(null);
    setDragOverId(null);
  };

  const handleDragEnd = () => {
    setDraggingId(null);
    setDragOverId(null);
  };

  const filledCount = rows.filter(
    (r) => r.portuguese.trim() || r.spanish.trim() || r.translation.trim()
  ).length;

  return (
    <section
      data-testid={`${testIdPrefix}-table-panel`}
      aria-label={ariaLabel}
      className="min-w-0 max-w-full overflow-hidden bg-white rounded-3xl border border-[#E7E3DA] p-4 sm:p-6 shadow-[0_4px_24px_rgba(45,49,46,0.04)] animate-gentle-in space-y-4"
    >
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
        <div className="space-y-1">
          <p className="text-xs font-medium text-[#6B8E78] tracking-wide">
            {eyebrowPrefix} · {rows.length} filas ({filledCount} con texto)
          </p>
          <h1
            className="font-display text-2xl sm:text-[26px] font-medium text-[#2D312E] leading-tight"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            {title}
          </h1>
          <p className="text-xs sm:text-sm text-[#656C67] leading-relaxed">
            {description}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            data-testid={`${testIdPrefix}-copy-table-btn`}
            onClick={handleCopyTable}
            className="min-h-[38px] inline-flex items-center gap-1.5 rounded-full border border-[#D8D3C8] bg-[#FAF8F4] hover:bg-[#EFECE4] text-[#2D312E] text-xs font-medium px-3.5 transition-colors cursor-pointer whitespace-nowrap"
          >
            {copiedTable ? (
              <>
                <Check className="w-3.5 h-3.5 text-[#587864]" aria-hidden="true" />
                <span>Copiada</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5 text-[#587864]" aria-hidden="true" />
                <span>Copiar tabla</span>
              </>
            )}
          </button>

          <button
            type="button"
            data-testid={`${testIdPrefix}-add-row-btn`}
            onClick={onAddRow}
            className="min-h-[38px] inline-flex items-center gap-1.5 rounded-full bg-[#6B8E78] hover:bg-[#587864] text-white text-xs font-medium px-3.5 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Añadir fila</span>
          </button>

          {confirmClear ? (
            <div className="inline-flex items-center gap-1.5 rounded-full bg-[#F2EFE7] border border-[#DFD8C8] px-2 py-1">
              <button
                type="button"
                data-testid={`${testIdPrefix}-clear-confirm-btn`}
                onClick={() => {
                  onClearTexts();
                  setErrorById({});
                  setConfirmClear(false);
                }}
                className="min-h-[28px] rounded-full bg-[#2D312E] text-[#F7F5F0] text-[11px] font-medium px-2.5 cursor-pointer whitespace-nowrap"
              >
                Sí, limpiar
              </button>
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="min-h-[28px] rounded-full text-[11px] text-[#4B514D] px-2 cursor-pointer"
              >
                Cancelar
              </button>
            </div>
          ) : (
            <button
              type="button"
              data-testid={`${testIdPrefix}-clear-btn`}
              onClick={() => setConfirmClear(true)}
              disabled={filledCount === 0}
              className="min-h-[38px] inline-flex items-center rounded-full border border-[#E5E1D8] bg-white hover:bg-[#FAF8F4] disabled:opacity-45 text-[#656C67] text-xs font-medium px-3 transition-colors cursor-pointer whitespace-nowrap"
            >
              Limpiar textos
            </button>
          )}
        </div>
      </div>

      {/* Horizontal scroll wrapper keeps 4-column table usable on narrow phones without page overflow */}
      <div className="relative w-full max-w-full overflow-x-auto rounded-2xl border border-[#EDE9DF]">
        <table
          data-testid={`${testIdPrefix}-table`}
          className="w-full min-w-[780px] border-collapse text-left"
        >
          <thead>
            <tr className="bg-[#FAF8F4] border-b border-[#E5E1D8] text-[11.5px] font-semibold text-[#4B514D]">
              <th className="py-2.5 pl-2.5 pr-2 w-[176px]">Speaker</th>
              <th className="py-2.5 px-2.5 w-[26%]">Portugués</th>
              <th className="py-2.5 px-2.5 w-[26%]">Español</th>
              <th className="py-2.5 px-2.5 w-[28%]">
                Traducción (ES → PT)
              </th>
              <th className="py-2.5 pl-1 pr-2.5 w-[82px] text-right">
                <span className="sr-only">Orden y acciones</span>
              </th>
            </tr>
          </thead>

          <tbody className="divide-y divide-[#F2EEE5]">
            {rows.map((row, index) => {
              const isDragging = draggingId === row.id;
              const isDragOver =
                dragOverId === row.id && draggingId !== null && draggingId !== row.id;
              const isTranslating = Boolean(translatingIds[row.id]);
              const rowError = errorById[row.id];

              return (
                <tr
                  key={row.id}
                  data-dialogue-row={row.id}
                  draggable
                  onDragStart={(e) => handleDragStart(e, row.id)}
                  onDragOver={(e) => handleDragOver(e, row.id)}
                  onDrop={(e) => handleDrop(e, row.id)}
                  onDragEnd={handleDragEnd}
                  className={`align-top transition-colors ${
                    isDragging ? 'opacity-45' : ''
                  } ${
                    isDragOver
                      ? 'bg-[#ECF2EE] ring-2 ring-inset ring-[#6B8E78]'
                      : 'hover:bg-[#FAF8F4]/80'
                  }`}
                >
                  {/* Column 1: Drag handle + # + Speaker selector */}
                  <td className="py-2 pl-2 pr-2">
                    <div className="flex items-center gap-1.5">
                      <span
                        title="Arrastra para reordenar"
                        aria-hidden="true"
                        className="inline-flex items-center justify-center w-5 h-8 text-[#A39E93] hover:text-[#587864] cursor-grab active:cursor-grabbing shrink-0"
                      >
                        <GripVertical className="w-4 h-4" />
                      </span>
                      <span className="font-mono tabular-nums text-[10.5px] text-[#8A8F8B] w-5 text-right shrink-0">
                        {index + 1}
                      </span>
                      <select
                        value={row.speaker}
                        aria-label={`Speaker fila ${index + 1}`}
                        onChange={(e) =>
                          onChangeSpeaker(row.id, e.target.value as DialogueSpeaker)
                        }
                        onDragStart={(e) => e.stopPropagation()}
                        className={`flex-1 min-w-[96px] rounded-xl border px-2 py-1.5 text-xs font-medium focus:outline-none focus:ring-1 focus:ring-[#6B8E78] cursor-pointer ${
                          row.speaker === 'Speaker 1:'
                            ? 'bg-[#ECF2EE] border-[#C9D9CE] text-[#2F4A39]'
                            : 'bg-[#FBF3D6] border-[#E0C46A] text-[#5C450A]'
                        }`}
                      >
                        {DIALOGUE_SPEAKERS.map((spk) => (
                          <option key={spk} value={spk}>
                            {spk}
                          </option>
                        ))}
                      </select>
                    </div>
                  </td>

                  {/* Column 2: Portugués */}
                  <td className="py-2 px-2">
                    <textarea
                      rows={2}
                      value={row.portuguese}
                      aria-label={`Portugués fila ${index + 1}`}
                      placeholder="Escribe en portugués..."
                      onChange={(e) => onChangePortuguese(row.id, e.target.value)}
                      onDragStart={(e) => e.stopPropagation()}
                      className="w-full resize-y min-h-[46px] rounded-xl border border-[#EDE9DF] bg-[#FAF8F4] focus:bg-white px-2.5 py-1.5 text-xs sm:text-[13px] text-[#2D312E] placeholder:text-[#A39E93] focus:outline-none focus:border-[#6B8E78] leading-snug"
                    />
                  </td>

                  {/* Column 3: Español */}
                  <td className="py-2 px-2">
                    <textarea
                      rows={2}
                      value={row.spanish}
                      aria-label={`Español fila ${index + 1}`}
                      placeholder="Escribe en español para traducir..."
                      onChange={(e) => handleSpanishInput(row.id, e.target.value)}
                      onDragStart={(e) => e.stopPropagation()}
                      className="w-full resize-y min-h-[46px] rounded-xl border border-[#EDE9DF] bg-[#FAF8F4] focus:bg-white px-2.5 py-1.5 text-xs sm:text-[13px] text-[#2D312E] placeholder:text-[#A39E93] focus:outline-none focus:border-[#6B8E78] leading-snug"
                    />
                  </td>

                  {/* Column 4: Automatic ES -> PT translation */}
                  <td className="py-2 px-2">
                    <div
                      data-testid={`${testIdPrefix}-translation-${index + 1}`}
                      className="min-h-[46px] rounded-xl border border-[#E5E1D8] bg-[#F5F8F6] px-2.5 py-1.5 text-xs sm:text-[13px] leading-snug flex flex-col justify-between gap-1"
                    >
                      {isTranslating ? (
                        <span className="inline-flex items-center gap-1.5 text-[#587864] text-xs py-1">
                          <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" aria-hidden="true" />
                          <span>Traduciendo...</span>
                        </span>
                      ) : rowError ? (
                        <div className="space-y-1">
                          <p className="text-[11px] text-[#9A422B] leading-snug">
                            {rowError}
                          </p>
                          <button
                            type="button"
                            onClick={() => void translateRowText(row.id, row.spanish)}
                            className="inline-flex items-center gap-1 text-[11px] font-medium text-[#466351] hover:text-[#2D312E] underline underline-offset-2 cursor-pointer"
                          >
                            <RefreshCw className="w-3 h-3" aria-hidden="true" />
                            <span>Reintentar</span>
                          </button>
                        </div>
                      ) : row.translation ? (
                        <div className="space-y-0.5">
                          <p className="text-[#2D312E] whitespace-pre-wrap select-text">
                            {row.translation}
                          </p>
                          {sourceById[row.id] === 'sheets' ? (
                            <span className="block text-[10px] text-[#656C67]">
                              Literal · Sheets
                            </span>
                          ) : null}
                        </div>
                      ) : (
                        <p className="text-[#8A8F8B] text-[11.5px] italic py-0.5">
                          Traducción automática...
                        </p>
                      )}
                    </div>
                  </td>

                  {/* Reorder up/down + delete buttons */}
                  <td className="py-2 pl-1 pr-2 text-right">
                    <div className="inline-flex items-center justify-end gap-0.5 pt-1">
                      <button
                        type="button"
                        disabled={index === 0}
                        onClick={() => onMoveRow(row.id, -1)}
                        aria-label={`Subir fila ${index + 1}`}
                        title="Subir fila"
                        className="w-6 h-6 inline-flex items-center justify-center rounded-full text-[#757C77] hover:text-[#2D312E] hover:bg-[#EFECE4] disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        disabled={index === rows.length - 1}
                        onClick={() => onMoveRow(row.id, 1)}
                        aria-label={`Bajar fila ${index + 1}`}
                        title="Bajar fila"
                        className="w-6 h-6 inline-flex items-center justify-center rounded-full text-[#757C77] hover:text-[#2D312E] hover:bg-[#EFECE4] disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowDown className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        disabled={rows.length <= 1}
                        onClick={() => onRemoveRow(row.id)}
                        aria-label={`Eliminar fila ${index + 1}`}
                        title="Eliminar fila"
                        className="w-6 h-6 inline-flex items-center justify-center rounded-full text-[#757C77] hover:text-[#9A422B] hover:bg-black/5 disabled:opacity-30 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
