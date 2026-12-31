import { useEffect, useState } from 'react';
import {
  Check,
  ExternalLink,
  LifeBuoy,
  Pause,
  Pencil,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Trash2,
  Wind,
  X,
} from 'lucide-react';
import {
  RegulationChecklistState,
  getBreathingPhase,
} from '../utils/regulationChecklist';
import { isValidGoogleSheetUrl } from '../utils/sheetsSync';

interface EmergencyRegulationModalProps {
  isOpen: boolean;
  state: RegulationChecklistState;
  sheetsConfigured?: boolean;
  sheetsUrl?: string;
  isRefreshingFromSheets?: boolean;
  isSavingToSheets?: boolean;
  onClose: () => void;
  onToggleItem: (id: string) => void;
  onAddItem: (text: string) => void;
  onUpdateItem: (id: string, text: string) => void;
  onRemoveItem: (id: string) => void;
  onResetChecks: () => void;
  onRestoreDefaults: () => void;
  onRefreshFromSheets?: () => void;
  onFinishEdit?: () => void;
}

export function EmergencyRegulationModal({
  isOpen,
  state,
  sheetsConfigured = false,
  sheetsUrl = '',
  isRefreshingFromSheets = false,
  isSavingToSheets = false,
  onClose,
  onToggleItem,
  onAddItem,
  onUpdateItem,
  onRemoveItem,
  onResetChecks,
  onRestoreDefaults,
  onRefreshFromSheets,
  onFinishEdit,
}: EmergencyRegulationModalProps) {
  const [editMode, setEditMode] = useState(false);
  const [newText, setNewText] = useState('');
  const [breathingActive, setBreathingActive] = useState(false);
  const [breathElapsed, setBreathElapsed] = useState(0);

  useEffect(() => {
    if (!isOpen) {
      setEditMode(false);
      setBreathingActive(false);
      setBreathElapsed(0);
      setNewText('');
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen || !breathingActive) return;
    const id = window.setInterval(() => {
      setBreathElapsed((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [isOpen, breathingActive]);

  if (!isOpen) return null;

  const doneCount = state.items.filter((item) => item.checked).length;
  const totalCount = state.items.length;
  const allDone = totalCount > 0 && doneCount === totalCount;
  const breath = getBreathingPhase(breathElapsed);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newText.trim();
    if (!trimmed) return;
    onAddItem(trimmed);
    setNewText('');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#2D312E]/40 backdrop-blur-[2px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="emergency-regulation-title"
      data-testid="emergency-regulation-modal"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="w-full sm:max-w-lg max-h-[90vh] flex flex-col bg-white rounded-t-3xl sm:rounded-3xl border border-[#E7E3DA] shadow-2xl overflow-hidden animate-gentle-in">
        {/* Header */}
        <div className="px-5 pt-5 pb-3.5 border-b border-[#F0ECE3] bg-[#FAF0EC] flex items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <span className="mt-0.5 w-9 h-9 rounded-full bg-white border border-[#E4C2B7] text-[#9A422B] flex items-center justify-center shrink-0">
              <LifeBuoy className="w-4.5 h-4.5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2
                id="emergency-regulation-title"
                className="font-display text-lg sm:text-xl font-medium text-[#2D312E] leading-snug"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                Pausa de emergencia · Regularme
              </h2>
              <p className="text-xs text-[#656C67] mt-0.5 leading-relaxed">
                No tienes que resolver todo ahora. Baja el ruido paso a paso.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar checklist de emergencia"
            className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-full hover:bg-white/70 text-[#7A3220] cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {/* Gentle optional 4-4-6 breathing cue */}
          <div className="rounded-2xl bg-[#ECF2EE] border border-[#C9D9CE] px-3.5 py-3 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div
                aria-hidden="true"
                className={`w-10 h-10 rounded-full bg-white border border-[#C9D9CE] flex items-center justify-center text-[#587864] shrink-0 transition-transform duration-1000 ease-in-out motion-reduce:transition-none ${
                  breathingActive ? breath.scaleClass : 'scale-100'
                }`}
              >
                {breathingActive ? (
                  <span className="font-mono text-sm font-semibold tabular-nums text-[#2F4A39]">
                    {breath.secondsRemaining}
                  </span>
                ) : (
                  <Wind className="w-4 h-4" />
                )}
              </div>
              <div className="min-w-0">
                <p
                  data-testid="emergency-breath-label"
                  className="text-xs font-semibold text-[#2F4A39] truncate"
                >
                  {breathingActive
                    ? `${breath.label} lento · ${breath.secondsRemaining}s`
                    : 'Respiración 4 · 4 · 6'}
                </p>
                <p className="text-[11px] text-[#466351] leading-snug">
                  {breathingActive
                    ? 'Acompaña el ritmo sin forzar.'
                    : 'Inhala 4 · sostén 4 · exhala 6 segundos.'}
                </p>
              </div>
            </div>
            <button
              type="button"
              data-testid="emergency-breath-toggle"
              onClick={() => {
                setBreathingActive((prev) => {
                  const next = !prev;
                  if (next) setBreathElapsed(0);
                  return next;
                });
              }}
              className="min-h-[36px] inline-flex items-center gap-1.5 rounded-full bg-white border border-[#C9D9CE] hover:bg-[#DFEBE3] text-[#2F4A39] text-xs font-medium px-3 cursor-pointer shrink-0 whitespace-nowrap"
            >
              {breathingActive ? (
                <>
                  <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Pausar</span>
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Guiar</span>
                </>
              )}
            </button>
          </div>

          {/* Progress & controls */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span
              data-testid="emergency-progress-label"
              className="text-xs font-semibold text-[#2D312E]"
            >
              Checklist · {doneCount}/{totalCount}
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              {sheetsConfigured && isValidGoogleSheetUrl(sheetsUrl) ? (
                <a
                  href={sheetsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-testid="emergency-open-sheets-link"
                  className="min-h-[34px] inline-flex items-center gap-1 rounded-full border border-[#C9D9CE] bg-[#ECF2EE] hover:bg-[#DFEBE3] text-[#2F4A39] text-[11px] font-medium px-2.5 whitespace-nowrap"
                >
                  <ExternalLink className="w-3 h-3" aria-hidden="true" />
                  <span>Sheets</span>
                </a>
              ) : null}
              {sheetsConfigured && onRefreshFromSheets ? (
                <button
                  type="button"
                  data-testid="emergency-refresh-sheets-btn"
                  disabled={isRefreshingFromSheets || isSavingToSheets}
                  onClick={onRefreshFromSheets}
                  className="min-h-[34px] inline-flex items-center gap-1 rounded-full border border-[#E5E1D8] bg-white hover:bg-[#FAF8F4] disabled:opacity-50 text-[#4B514D] text-[11px] font-medium px-2.5 cursor-pointer whitespace-nowrap"
                >
                  <RefreshCw
                    className={`w-3 h-3 ${isRefreshingFromSheets ? 'animate-spin' : ''}`}
                    aria-hidden="true"
                  />
                  <span>Actualizar</span>
                </button>
              ) : null}
              <button
                type="button"
                data-testid="emergency-reset-btn"
                onClick={onResetChecks}
                className="min-h-[34px] inline-flex items-center gap-1 rounded-full border border-[#E5E1D8] bg-[#FAF8F4] hover:bg-[#EFECE4] text-[#4B514D] text-[11px] font-medium px-3 cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-3 h-3" aria-hidden="true" />
                <span>Reiniciar</span>
              </button>
              <button
                type="button"
                data-testid="emergency-edit-toggle"
                aria-pressed={editMode}
                disabled={isSavingToSheets}
                onClick={() => {
                  if (editMode) {
                    setEditMode(false);
                    onFinishEdit?.();
                  } else {
                    setEditMode(true);
                  }
                }}
                className={`min-h-[34px] inline-flex items-center gap-1 rounded-full border text-[11px] font-medium px-3 cursor-pointer whitespace-nowrap transition-colors ${
                  editMode
                    ? 'border-[#C9D9CE] bg-[#ECF2EE] text-[#2F4A39]'
                    : 'border-[#E5E1D8] bg-white hover:bg-[#FAF8F4] text-[#4B514D]'
                }`}
              >
                <Pencil className="w-3 h-3" aria-hidden="true" />
                <span>
                  {editMode
                    ? isSavingToSheets
                      ? 'Guardando...'
                      : 'Guardar'
                    : 'Editar lista'}
                </span>
              </button>
            </div>
          </div>

          {/* Completion banner */}
          {allDone && !editMode ? (
            <div
              role="status"
              data-testid="emergency-done-banner"
              className="rounded-2xl bg-[#ECF2EE] border border-[#C9D9CE] px-4 py-3 text-xs text-[#2F4A39] leading-relaxed font-medium"
            >
              Bien hecho. Ya bajaste el ruido; vuelve solo cuando estés listo.
            </div>
          ) : null}

          {/* Items */}
          <ul className="space-y-2" data-testid="emergency-checklist-items">
            {state.items.map((item) =>
              editMode ? (
                <li
                  key={item.id}
                  className="flex items-center gap-2 rounded-2xl border border-[#E5E1D8] bg-[#FAF8F4] px-3 py-2"
                >
                  <input
                    type="text"
                    value={item.text}
                    aria-label="Editar paso de regulación"
                    onChange={(e) => onUpdateItem(item.id, e.target.value)}
                    className="flex-1 min-w-0 bg-transparent text-xs sm:text-sm text-[#2D312E] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => onRemoveItem(item.id)}
                    aria-label={`Eliminar "${item.text}"`}
                    disabled={state.items.length <= 1}
                    className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-full text-[#757C77] hover:text-[#9A422B] hover:bg-[#FAF0EC] disabled:opacity-35 cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </li>
              ) : (
                <li key={item.id}>
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={item.checked}
                    data-testid={`emergency-item-${item.id}`}
                    onClick={() => onToggleItem(item.id)}
                    className={`w-full min-h-[48px] flex items-center gap-3 rounded-2xl border px-3.5 py-2.5 text-left transition-colors cursor-pointer touch-manipulation ${
                      item.checked
                        ? 'bg-[#ECF2EE] border-[#C9D9CE] text-[#466351]'
                        : 'bg-[#FAF8F4] border-[#E5E1D8] hover:border-[#C9D9CE] text-[#2D312E]'
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 transition-colors ${
                        item.checked
                          ? 'bg-[#6B8E78] border-[#6B8E78] text-white'
                          : 'bg-white border-[#CFCAC0]'
                      }`}
                    >
                      {item.checked ? (
                        <Check className="w-3 h-3" strokeWidth={2.5} />
                      ) : null}
                    </span>
                    <span
                      className={`text-xs sm:text-sm leading-snug ${
                        item.checked ? 'line-through opacity-80' : 'font-medium'
                      }`}
                    >
                      {item.text}
                    </span>
                  </button>
                </li>
              )
            )}
          </ul>

          {/* Add new step form in edit mode */}
          {editMode ? (
            <div className="space-y-2.5 pt-1">
              <form onSubmit={handleAdd} className="flex items-center gap-2">
                <input
                  type="text"
                  data-testid="emergency-new-item-input"
                  value={newText}
                  onChange={(e) => setNewText(e.target.value)}
                  placeholder="Agregar un paso que te ayude a regularte..."
                  className="flex-1 min-w-0 min-h-[40px] rounded-2xl border border-[#E5E1D8] bg-white px-3.5 py-2 text-xs sm:text-sm text-[#2D312E] placeholder:text-[#A39E93] focus:outline-none focus:border-[#6B8E78]"
                />
                <button
                  type="submit"
                  data-testid="emergency-add-item-btn"
                  className="min-h-[40px] inline-flex items-center gap-1 rounded-full bg-[#6B8E78] hover:bg-[#587864] text-white text-xs font-medium px-3.5 cursor-pointer shrink-0 whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Agregar</span>
                </button>
              </form>
              <button
                type="button"
                onClick={onRestoreDefaults}
                className="text-[11px] text-[#656C67] hover:text-[#2D312E] underline underline-offset-2 cursor-pointer"
              >
                Restaurar pasos sugeridos
              </button>
            </div>
          ) : null}

          <p className="text-[11px] text-[#757C77] leading-relaxed">
            Puedes editar esta lista aquí o desde la pestaña «Emergencia» de Google Sheets (tras actualizar el script en Configuración → Google Sheets).
          </p>
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-[#F0ECE3] bg-[#FAF8F4] flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] rounded-full bg-[#2D312E] hover:bg-[#1F2220] text-[#F7F5F0] text-xs font-medium px-5 cursor-pointer"
          >
            Listo, volver con calma
          </button>
        </div>
      </div>
    </div>
  );
}
