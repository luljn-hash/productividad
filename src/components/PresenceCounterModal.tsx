import { FormEvent, useEffect, useMemo, useState } from 'react';
import {
  Check,
  Clock,
  Eye,
  Minus,
  Pencil,
  Play,
  Plus,
  RotateCcw,
  Square,
  Trash2,
  Trophy,
  X,
} from 'lucide-react';
import {
  PRESENCE_TYPE_META,
  PresenceState,
  PresenceType,
  clampPresenceSeconds,
  computePresenceStats,
  formatPresenceDuration,
  sanitizePresenceType,
} from '../utils/presenceTracker';

interface PresenceCounterModalProps {
  isOpen: boolean;
  state: PresenceState;
  isRunning: boolean;
  elapsedSeconds: number;
  onClose: () => void;
  onChangeType: (type: PresenceType) => void;
  onStart: () => void;
  onStop: () => number;
  onResetTimer: () => void;
  onSaveSession: (durationSeconds: number, note: string, type: PresenceType) => void;
  onDeleteSession: (sessionId: string) => void;
  onToggleChecklistItem: (id: string) => void;
  onAddChecklistItem: (text: string) => void;
  onUpdateChecklistItem: (id: string, text: string) => void;
  onRemoveChecklistItem: (id: string) => void;
  onResetChecklistChecks: () => void;
  onRestoreChecklistDefaults: () => void;
}

export function PresenceCounterModal({
  isOpen,
  state,
  isRunning,
  elapsedSeconds,
  onClose,
  onChangeType,
  onStart,
  onStop,
  onResetTimer,
  onSaveSession,
  onDeleteSession,
  onToggleChecklistItem,
  onAddChecklistItem,
  onUpdateChecklistItem,
  onRemoveChecklistItem,
  onResetChecklistChecks,
  onRestoreChecklistDefaults,
}: PresenceCounterModalProps) {
  const [draftOpen, setDraftOpen] = useState(false);
  const [draftSeconds, setDraftSeconds] = useState(0);
  const [draftNote, setDraftNote] = useState('');
  const [editChecklist, setEditChecklist] = useState(false);
  const [newItemText, setNewItemText] = useState('');

  useEffect(() => {
    if (!isOpen) {
      setEditChecklist(false);
      setNewItemText('');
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

  const activeType: PresenceType = sanitizePresenceType(state.selectedType);
  const stats = useMemo(
    () => computePresenceStats(state.sessions, Date.now(), activeType),
    [state.sessions, activeType]
  );

  if (!isOpen) return null;

  const draftMinutes = Math.floor(draftSeconds / 60);
  const draftRemainderSeconds = draftSeconds % 60;
  const isNewRecordDraft =
    draftSeconds > 0 && draftSeconds > stats.recordSeconds;
  const checkedCount = state.checklist.filter((i) => i.checked).length;

  const handleStopAndReview = () => {
    const captured = onStop();
    const safeSeconds = Math.max(1, Math.round(captured));
    setDraftSeconds(safeSeconds);
    setDraftNote('');
    setDraftOpen(true);
  };

  const handleOpenManualDraft = () => {
    if (isRunning) {
      handleStopAndReview();
      return;
    }
    setDraftSeconds(elapsedSeconds > 0 ? Math.round(elapsedSeconds) : 60);
    setDraftNote('');
    setDraftOpen(true);
  };

  const handleCommitDraft = (e: FormEvent) => {
    e.preventDefault();
    const cleanSeconds = clampPresenceSeconds(draftSeconds);
    if (cleanSeconds <= 0) return;
    onSaveSession(cleanSeconds, draftNote, activeType);
    onResetTimer();
    setDraftOpen(false);
    setDraftSeconds(0);
    setDraftNote('');
  };

  const handleDiscardDraft = () => {
    setDraftOpen(false);
    setDraftSeconds(0);
    setDraftNote('');
    onResetTimer();
  };

  const handleAddChecklist = (e: FormEvent) => {
    e.preventDefault();
    const clean = newItemText.trim();
    if (!clean) return;
    onAddChecklistItem(clean);
    setNewItemText('');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#2D312E]/40 backdrop-blur-[2px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="presence-modal-title"
      data-testid="presence-counter-modal"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full sm:max-w-lg max-h-[90vh] flex flex-col bg-white rounded-t-3xl sm:rounded-3xl border border-[#E7E3DA] shadow-2xl overflow-hidden animate-gentle-in">
        {/* Header */}
        <div className="px-5 pt-5 pb-3.5 border-b border-[#F0ECE3] bg-[#ECF2EE] flex items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <span className="mt-0.5 w-9 h-9 rounded-full bg-white border border-[#C9D9CE] text-[#2F4A39] flex items-center justify-center shrink-0">
              <Eye className="w-4 h-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2
                id="presence-modal-title"
                className="font-display text-lg sm:text-xl font-medium text-[#2D312E] leading-snug"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                Presencia · Ver la pared
              </h2>
              <p className="text-xs text-[#466351] mt-0.5 leading-relaxed">
                Cuenta desde cero. Detén cuando dejes de mirar la pared y revisa antes de guardar.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar contador de presencia"
            className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-full hover:bg-white/70 text-[#2F4A39] cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {/* Stopwatch card */}
          <div className="rounded-2xl bg-[#FAF8F4] border border-[#E5E1D8] px-4 py-5 text-center space-y-3.5">
            {/* Mode switch: Mini renovación (default) vs Práctica */}
            <div className="flex flex-col items-center gap-1.5">
              <div
                role="radiogroup"
                aria-label="Tipo de presencia"
                data-testid="presence-type-switch"
                className="inline-flex items-center rounded-full border border-[#DFD8C8] bg-white p-1 gap-0.5"
              >
                {(['mini_renovacion', 'practica'] as const).map((mode) => {
                  const active = activeType === mode;
                  return (
                    <button
                      key={mode}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      data-testid={`presence-type-${mode}`}
                      onClick={() => onChangeType(mode)}
                      className={`min-h-[34px] rounded-full px-3.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-[#6B8E78] text-white shadow-xs'
                          : 'text-[#656C67] hover:text-[#2D312E] hover:bg-[#F5F2EB]'
                      }`}
                    >
                      {PRESENCE_TYPE_META[mode].label}
                    </button>
                  );
                })}
              </div>
              <p className="text-[11px] text-[#656C67]">
                {PRESENCE_TYPE_META[activeType].hint}
              </p>
            </div>

            <div className="space-y-1">
              <div
                data-testid="presence-timer-display"
                className="font-mono tabular-nums text-5xl sm:text-6xl font-medium tracking-tight text-[#2D312E]"
              >
                {formatPresenceDuration(elapsedSeconds)}
              </div>
              <p className="text-[11px] text-[#656C67]">
                {isRunning
                  ? 'Corriendo en silencio… puedes cerrar esta ventana y seguir contando.'
                  : elapsedSeconds > 0
                    ? 'En pausa. Puedes ajustar el tiempo antes de guardar.'
                    : 'Listo para iniciar desde cero.'}
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2">
              {!isRunning ? (
                <button
                  type="button"
                  data-testid="presence-start-btn"
                  onClick={() => {
                    setDraftOpen(false);
                    onStart();
                  }}
                  className="min-h-[42px] inline-flex items-center gap-1.5 rounded-full bg-[#6B8E78] hover:bg-[#587864] text-white text-sm font-medium px-5 cursor-pointer"
                >
                  <Play className="w-4 h-4" aria-hidden="true" />
                  <span>{elapsedSeconds > 0 ? 'Continuar' : 'Iniciar'}</span>
                </button>
              ) : (
                <button
                  type="button"
                  data-testid="presence-stop-btn"
                  onClick={handleStopAndReview}
                  className="min-h-[42px] inline-flex items-center gap-1.5 rounded-full bg-[#2D312E] hover:bg-[#1F2220] text-[#F7F5F0] text-sm font-medium px-5 cursor-pointer"
                >
                  <Square className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Detener y revisar</span>
                </button>
              )}

              {!isRunning && elapsedSeconds > 0 && !draftOpen ? (
                <button
                  type="button"
                  data-testid="presence-review-btn"
                  onClick={handleOpenManualDraft}
                  className="min-h-[42px] inline-flex items-center gap-1.5 rounded-full border border-[#C9D9CE] bg-[#ECF2EE] hover:bg-[#DFEBE3] text-[#2F4A39] text-xs font-medium px-4 cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Revisar y guardar</span>
                </button>
              ) : null}

              {(elapsedSeconds > 0 || isRunning) ? (
                <button
                  type="button"
                  data-testid="presence-reset-timer-btn"
                  onClick={() => {
                    setDraftOpen(false);
                    onResetTimer();
                  }}
                  className="min-h-[42px] inline-flex items-center gap-1 rounded-full border border-[#E5E1D8] bg-white hover:bg-[#F2EFE7] text-[#656C67] text-xs font-medium px-3.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Cero</span>
                </button>
              ) : (
                <button
                  type="button"
                  data-testid="presence-manual-btn"
                  onClick={handleOpenManualDraft}
                  className="min-h-[42px] inline-flex items-center gap-1 rounded-full border border-[#E5E1D8] bg-white hover:bg-[#F2EFE7] text-[#4B514D] text-xs font-medium px-3.5 cursor-pointer"
                >
                  <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Registrar manual</span>
                </button>
              )}
            </div>
          </div>

          {/* Edit-before-save draft panel */}
          {draftOpen ? (
            <form
              onSubmit={handleCommitDraft}
              data-testid="presence-draft-form"
              className="rounded-2xl bg-[#ECF2EE] border border-[#C9D9CE] p-4 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#2F4A39]">
                  Revisar {PRESENCE_TYPE_META[activeType].label.toLowerCase()} antes de guardar
                </span>
                {isNewRecordDraft ? (
                  <span
                    data-testid="presence-new-record-badge"
                    className="inline-flex items-center gap-1 rounded-full bg-white border border-[#C9D9CE] px-2.5 py-0.5 text-[11px] font-semibold text-[#2F4A39]"
                  >
                    <Trophy className="w-3 h-3" aria-hidden="true" />
                    <span>Nuevo récord</span>
                  </span>
                ) : null}
              </div>

              <div className="flex flex-wrap items-center justify-center gap-2">
                <label className="flex items-center gap-1.5 text-xs text-[#2F4A39]">
                  <input
                    type="number"
                    min={0}
                    max={720}
                    data-testid="presence-draft-minutes"
                    value={draftMinutes}
                    onChange={(e) => {
                      const mins = Math.max(0, Math.min(720, Number(e.target.value) || 0));
                      setDraftSeconds(clampPresenceSeconds(mins * 60 + draftRemainderSeconds));
                    }}
                    className="w-16 rounded-xl border border-[#C9D9CE] bg-white px-2 py-1.5 text-center font-mono tabular-nums text-sm font-medium text-[#2D312E] focus:outline-none focus:border-[#6B8E78]"
                  />
                  <span>min</span>
                </label>
                <label className="flex items-center gap-1.5 text-xs text-[#2F4A39]">
                  <input
                    type="number"
                    min={0}
                    max={59}
                    data-testid="presence-draft-seconds"
                    value={draftRemainderSeconds}
                    onChange={(e) => {
                      const secs = Math.max(0, Math.min(59, Number(e.target.value) || 0));
                      setDraftSeconds(clampPresenceSeconds(draftMinutes * 60 + secs));
                    }}
                    className="w-16 rounded-xl border border-[#C9D9CE] bg-white px-2 py-1.5 text-center font-mono tabular-nums text-sm font-medium text-[#2D312E] focus:outline-none focus:border-[#6B8E78]"
                  />
                  <span>seg</span>
                </label>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-1.5">
                {[-30, -10, 10, 30].map((delta) => (
                  <button
                    key={delta}
                    type="button"
                    data-testid={`presence-nudge-${delta}`}
                    onClick={() =>
                      setDraftSeconds((prev) => clampPresenceSeconds(prev + delta))
                    }
                    className="min-h-[30px] inline-flex items-center gap-0.5 rounded-full bg-white border border-[#C9D9CE] hover:bg-[#DFEBE3] px-2.5 text-[11px] font-mono tabular-nums font-medium text-[#2F4A39] cursor-pointer"
                  >
                    {delta < 0 ? (
                      <Minus className="w-2.5 h-2.5" aria-hidden="true" />
                    ) : (
                      <Plus className="w-2.5 h-2.5" aria-hidden="true" />
                    )}
                    <span>{Math.abs(delta)}s</span>
                  </button>
                ))}
              </div>

              <input
                type="text"
                data-testid="presence-draft-note"
                value={draftNote}
                onChange={(e) => setDraftNote(e.target.value)}
                placeholder="Nota breve opcional (ej. pared blanca después de comer)..."
                className="w-full rounded-xl border border-[#C9D9CE] bg-white px-3 py-2 text-xs text-[#2D312E] placeholder:text-[#8A8F8B] focus:outline-none focus:border-[#6B8E78]"
              />

              <div className="flex items-center justify-end gap-2 pt-0.5">
                <button
                  type="button"
                  data-testid="presence-draft-discard-btn"
                  onClick={handleDiscardDraft}
                  className="min-h-[36px] rounded-full px-3.5 text-xs font-medium text-[#466351] hover:bg-white/60 cursor-pointer"
                >
                  Descartar
                </button>
                <button
                  type="submit"
                  data-testid="presence-draft-save-btn"
                  disabled={draftSeconds <= 0}
                  className="min-h-[36px] inline-flex items-center gap-1 rounded-full bg-[#6B8E78] hover:bg-[#587864] disabled:opacity-45 text-white text-xs font-medium px-4 cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Guardar {formatPresenceDuration(draftSeconds)}</span>
                </button>
              </div>
            </form>
          ) : null}

          {/* Stats row: Record, Historical avg, Last 30 days avg for active mode */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between px-0.5">
              <span className="text-[11px] font-medium text-[#656C67]">
                Métricas · {PRESENCE_TYPE_META[activeType].label}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2" data-testid="presence-stats-grid">
            <div className="rounded-2xl border border-[#EDE9DF] bg-[#FAF8F4] px-2.5 py-2.5 text-center">
              <p className="text-[10.5px] font-medium text-[#656C67]">Récord</p>
              <p
                data-testid="presence-stat-record"
                className="mt-0.5 font-mono tabular-nums text-base sm:text-lg font-semibold text-[#2F4A39]"
              >
                {formatPresenceDuration(stats.recordSeconds)}
              </p>
              <p className="text-[10px] text-[#757C77]">mejor sesión</p>
            </div>
            <div className="rounded-2xl border border-[#EDE9DF] bg-[#FAF8F4] px-2.5 py-2.5 text-center">
              <p className="text-[10.5px] font-medium text-[#656C67]">Histórico</p>
              <p
                data-testid="presence-stat-avg-all"
                className="mt-0.5 font-mono tabular-nums text-base sm:text-lg font-semibold text-[#2D312E]"
              >
                {formatPresenceDuration(stats.averageAllSeconds)}
              </p>
              <p className="text-[10px] text-[#757C77]">
                {stats.count} {stats.count === 1 ? 'sesión' : 'sesiones'}
              </p>
            </div>
            <div className="rounded-2xl border border-[#EDE9DF] bg-[#FAF8F4] px-2.5 py-2.5 text-center">
              <p className="text-[10.5px] font-medium text-[#656C67]">Último mes</p>
              <p
                data-testid="presence-stat-avg-30d"
                className="mt-0.5 font-mono tabular-nums text-base sm:text-lg font-semibold text-[#2D312E]"
              >
                {formatPresenceDuration(stats.averageLast30DaysSeconds)}
              </p>
              <p className="text-[10px] text-[#757C77]">
                {stats.last30DaysCount} en 30 d
              </p>
            </div>
            </div>
          </div>

          {/* Editable checklist */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#2D312E]">
                Checklist de presencia · {checkedCount}/{state.checklist.length}
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={onResetChecklistChecks}
                  className="min-h-[30px] inline-flex items-center gap-1 rounded-full border border-[#E5E1D8] bg-[#FAF8F4] hover:bg-[#EFECE4] text-[#4B514D] text-[11px] font-medium px-2.5 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" aria-hidden="true" />
                  <span>Reiniciar</span>
                </button>
                <button
                  type="button"
                  data-testid="presence-checklist-edit-toggle"
                  aria-pressed={editChecklist}
                  onClick={() => setEditChecklist((prev) => !prev)}
                  className={`min-h-[30px] inline-flex items-center gap-1 rounded-full border text-[11px] font-medium px-2.5 cursor-pointer ${
                    editChecklist
                      ? 'border-[#C9D9CE] bg-[#ECF2EE] text-[#2F4A39]'
                      : 'border-[#E5E1D8] bg-white hover:bg-[#FAF8F4] text-[#4B514D]'
                  }`}
                >
                  <Pencil className="w-3 h-3" aria-hidden="true" />
                  <span>{editChecklist ? 'Listo' : 'Editar lista'}</span>
                </button>
              </div>
            </div>

            <ul className="space-y-1.5" data-testid="presence-checklist-items">
              {state.checklist.map((item) =>
                editChecklist ? (
                  <li
                    key={item.id}
                    className="flex items-center gap-2 rounded-xl border border-[#E5E1D8] bg-[#FAF8F4] px-3 py-2"
                  >
                    <input
                      type="text"
                      value={item.text}
                      aria-label="Editar paso de presencia"
                      onChange={(e) => onUpdateChecklistItem(item.id, e.target.value)}
                      className="flex-1 min-w-0 bg-transparent text-xs text-[#2D312E] focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={state.checklist.length <= 1}
                      onClick={() => onRemoveChecklistItem(item.id)}
                      aria-label={`Eliminar "${item.text}"`}
                      className="min-h-[30px] min-w-[30px] flex items-center justify-center rounded-full text-[#757C77] hover:text-[#9A422B] hover:bg-[#FAF0EC] disabled:opacity-35 cursor-pointer shrink-0"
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
                      onClick={() => onToggleChecklistItem(item.id)}
                      className={`w-full min-h-[42px] flex items-center gap-2.5 rounded-xl border px-3 py-2 text-left transition-colors cursor-pointer touch-manipulation ${
                        item.checked
                          ? 'bg-[#ECF2EE] border-[#C9D9CE] text-[#466351]'
                          : 'bg-[#FAF8F4] border-[#EDE9DF] hover:border-[#C9D9CE] text-[#2D312E]'
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 transition-colors ${
                          item.checked
                            ? 'bg-[#6B8E78] border-[#6B8E78] text-white'
                            : 'bg-white border-[#CFCAC0]'
                        }`}
                      >
                        {item.checked ? <Check className="w-2.5 h-2.5" strokeWidth={2.5} /> : null}
                      </span>
                      <span
                        className={`text-xs leading-snug ${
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

            {editChecklist ? (
              <div className="space-y-2 pt-1">
                <form onSubmit={handleAddChecklist} className="flex items-center gap-2">
                  <input
                    type="text"
                    data-testid="presence-new-item-input"
                    value={newItemText}
                    onChange={(e) => setNewItemText(e.target.value)}
                    placeholder="Agregar señal o paso de presencia..."
                    className="flex-1 min-w-0 min-h-[38px] rounded-xl border border-[#E5E1D8] bg-white px-3 py-1.5 text-xs text-[#2D312E] placeholder:text-[#8A8F8B] focus:outline-none focus:border-[#6B8E78]"
                  />
                  <button
                    type="submit"
                    data-testid="presence-add-item-btn"
                    className="min-h-[38px] inline-flex items-center gap-1 rounded-full bg-[#6B8E78] hover:bg-[#587864] text-white text-xs font-medium px-3.5 cursor-pointer shrink-0 whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Agregar</span>
                  </button>
                </form>
                <button
                  type="button"
                  onClick={onRestoreChecklistDefaults}
                  className="text-[11px] text-[#656C67] hover:text-[#2D312E] underline underline-offset-2 cursor-pointer"
                >
                  Restaurar sugeridos
                </button>
              </div>
            ) : null}
          </div>

          {/* Recent sessions */}
          {state.sessions.length > 0 ? (
            <div className="space-y-2 pt-1 border-t border-[#F0ECE3]">
              <p className="text-xs font-semibold text-[#2D312E] pt-2">
                Últimas sesiones
              </p>
              <ul className="space-y-1.5" data-testid="presence-history-list">
                {state.sessions.slice(0, 8).map((s) => (
                  <li
                    key={s.id}
                    className="flex items-start justify-between gap-2 rounded-xl border border-[#EDE9DF] bg-[#FAF8F4] px-3 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono tabular-nums font-semibold text-[#2F4A39]">
                          {formatPresenceDuration(s.durationSeconds)}
                        </span>
                        <span className="inline-flex items-center rounded-full border border-[#C9D9CE] bg-[#ECF2EE] px-2 py-0.5 text-[10px] font-medium text-[#2F4A39]">
                          {PRESENCE_TYPE_META[sanitizePresenceType(s.type)].shortLabel}
                        </span>
                        <span className="text-[11px] text-[#757C77]">{s.dateKey}</span>
                        {s.checklistTotal > 0 ? (
                          <span className="text-[10.5px] text-[#656C67]">
                            · {s.checkedCount}/{s.checklistTotal}
                          </span>
                        ) : null}
                      </div>
                      {s.note ? (
                        <p className="text-[11px] text-[#4B514D] mt-0.5 break-words">
                          {s.note}
                        </p>
                      ) : null}
                    </div>
                    <button
                      type="button"
                      onClick={() => onDeleteSession(s.id)}
                      aria-label={`Borrar sesión de ${formatPresenceDuration(s.durationSeconds)}`}
                      className="min-h-[28px] min-w-[28px] flex items-center justify-center rounded-full text-[#757C77] hover:text-[#9A422B] hover:bg-[#FAF0EC] cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-[#F0ECE3] bg-[#FAF8F4] flex items-center justify-end">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[38px] rounded-full bg-[#2D312E] hover:bg-[#1F2220] text-[#F7F5F0] text-xs font-medium px-5 cursor-pointer"
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
}
