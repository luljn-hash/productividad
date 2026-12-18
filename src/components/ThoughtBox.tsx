import { FormEvent, KeyboardEvent, useState } from 'react';
import {
  Copy,
  FileSpreadsheet,
  FileText,
  Mail,
  Plus,
  Tag,
  Trash2,
} from 'lucide-react';
import {
  ThoughtNote,
  buildMailtoHref,
  isValidEmail,
} from '../utils/anclaLogic';
import { getLocalDateKey } from '../utils/habitsAndExport';
import {
  DEFAULT_NOTE_TAGS,
  buildNotesTxtTableContent,
  buildNotesXlsContent,
  normalizeTag,
  parseTagsInput,
  toggleTagInList,
  triggerFileDownload,
} from '../utils/notesExport';

interface ThoughtBoxProps {
  recipientEmail: string;
  onChangeRecipientEmail: (email: string) => void;
  dailyObjective: string;
  notes: ThoughtNote[];
  onSaveAndSendNote: (note: ThoughtNote) => void;
  onUpdateNoteTags: (id: string, tags: string[]) => void;
  onDeleteNote: (id: string) => void;
  onShowToast: (message: string) => void;
}

function mergeTags(baseTags: string[], rawInput: string): string[] {
  const extra = parseTagsInput(rawInput);
  if (extra.length === 0) return baseTags;
  const seen = new Set(baseTags.map(normalizeTag));
  const merged = [...baseTags];
  for (const tag of extra) {
    if (!seen.has(tag)) {
      seen.add(tag);
      merged.push(tag);
    }
  }
  return merged;
}

function formatNoteDateShort(isoString: string): string {
  const parsed = new Date(isoString);
  if (Number.isNaN(parsed.getTime())) return '';
  try {
    return new Intl.DateTimeFormat('es-ES', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    }).format(parsed);
  } catch {
    return parsed.toISOString().slice(0, 16).replace('T', ' ');
  }
}

export function ThoughtBox({
  recipientEmail,
  onChangeRecipientEmail,
  dailyObjective,
  notes,
  onSaveAndSendNote,
  onUpdateNoteTags,
  onDeleteNote,
  onShowToast,
}: ThoughtBoxProps) {
  const [draft, setDraft] = useState('');
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [customTagInput, setCustomTagInput] = useState('');
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [editCustomTagInput, setEditCustomTagInput] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);

  const cleanRecipient = recipientEmail.trim();
  const hasValidRecipient = isValidEmail(cleanRecipient);

  const customDraftTags = selectedTags.filter(
    (tag) => !(DEFAULT_NOTE_TAGS as readonly string[]).includes(normalizeTag(tag))
  );

  const resetDraft = () => {
    setDraft('');
    setSelectedTags([]);
    setCustomTagInput('');
    setValidationError(null);
  };

  const buildNewNote = (text: string, mailtoHref: string): ThoughtNote => {
    const finalTags = mergeTags(selectedTags, customTagInput);
    return {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      text,
      sentAtISO: new Date().toISOString(),
      mailtoHref,
      tags: finalTags,
      dailyObjective: dailyObjective.trim() || undefined,
    };
  };

  const handleAddDraftCustomTags = () => {
    if (!customTagInput.trim()) return;
    setSelectedTags((prev) => mergeTags(prev, customTagInput));
    setCustomTagInput('');
  };

  const handleDraftTagKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleAddDraftCustomTags();
    }
  };

  const handleSaveOnly = () => {
    const trimmed = draft.trim();
    if (!trimmed) {
      setValidationError(
        'Escribe primero una idea o pensamiento para guardarlo.'
      );
      return;
    }

    const newNote = buildNewNote(trimmed, '');
    onSaveAndSendNote(newNote);
    resetDraft();
    onShowToast(
      newNote.tags && newNote.tags.length > 0
        ? `Nota guardada con etiquetas: ${newNote.tags.join(', ')}.`
        : 'Nota guardada en tu archivo para exportar cuando quieras.'
    );
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = draft.trim();
    if (!hasValidRecipient) {
      setValidationError(
        'Escribe un correo válido o usa "Guardar nota" si solo quieres guardarla aquí.'
      );
      return;
    }
    if (!trimmed) {
      setValidationError(
        'Escribe primero una idea o pensamiento para enviarlo.'
      );
      return;
    }

    const mailtoHref = buildMailtoHref(cleanRecipient, trimmed, dailyObjective);
    const newNote = buildNewNote(trimmed, mailtoHref);

    onSaveAndSendNote(newNote);
    resetDraft();

    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(trimmed);
      }
    } catch {
      // Clipboard access can be restricted in headless contexts; mailto still triggers.
    }

    const tempLink = document.createElement('a');
    tempLink.href = mailtoHref;
    tempLink.style.display = 'none';
    document.body.appendChild(tempLink);
    tempLink.click();
    document.body.removeChild(tempLink);

    onShowToast(
      `Listo. Se preparó tu correo para ${cleanRecipient} y se guardó en tu archivo.`
    );
  };

  const handleCopyNote = async (text: string) => {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
        onShowToast('Nota copiada al portapapeles.');
        return;
      }
    } catch {
      // Fallback toast below
    }
    onShowToast('No se pudo copiar automáticamente. Puedes exportarla en .xls o .txt.');
  };

  const handleToggleEditNote = (note: ThoughtNote) => {
    if (editingNoteId === note.id) {
      if (editCustomTagInput.trim()) {
        const merged = mergeTags(note.tags ?? [], editCustomTagInput);
        onUpdateNoteTags(note.id, merged);
      }
      setEditCustomTagInput('');
      setEditingNoteId(null);
      return;
    }
    setEditCustomTagInput('');
    setEditingNoteId(note.id);
  };

  const handleAddEditCustomTags = (note: ThoughtNote) => {
    if (!editCustomTagInput.trim()) return;
    const merged = mergeTags(note.tags ?? [], editCustomTagInput);
    onUpdateNoteTags(note.id, merged);
    setEditCustomTagInput('');
  };

  const handleExportXls = () => {
    if (notes.length === 0) {
      onShowToast('Aún no hay textos guardados para exportar.');
      return;
    }
    const content = buildNotesXlsContent(notes);
    const filename = `ancla-textos-${getLocalDateKey()}.xls`;
    const ok = triggerFileDownload(
      filename,
      content,
      'application/vnd.ms-excel;charset=utf-8'
    );
    onShowToast(
      ok
        ? `Hoja de cálculo exportada (${notes.length} ${notes.length === 1 ? 'texto' : 'textos'}).`
        : 'No se pudo iniciar la descarga en este navegador.'
    );
  };

  const handleExportTxtTable = () => {
    if (notes.length === 0) {
      onShowToast('Aún no hay textos guardados para exportar.');
      return;
    }
    const content = buildNotesTxtTableContent(notes);
    const filename = `ancla-textos-${getLocalDateKey()}.txt`;
    const ok = triggerFileDownload(
      filename,
      content,
      'text/plain;charset=utf-8'
    );
    onShowToast(
      ok
        ? `Tabla .txt exportada (${notes.length} ${notes.length === 1 ? 'texto' : 'textos'}).`
        : 'No se pudo iniciar la descarga en este navegador.'
    );
  };

  return (
    <aside
      aria-label="Caja de ideas y pensamientos"
      className="bg-white rounded-3xl border border-[#E7E3DA] p-5 sm:p-6 shadow-[0_2px_16px_rgba(45,49,46,0.03)] space-y-4"
    >
      <div className="space-y-1">
        <h2
          className="font-display text-lg font-medium text-[#2D312E]"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          Ideas y pensamientos
        </h2>
        <p className="text-xs text-[#656C67] leading-relaxed">
          Guarda tus textos con etiquetas y expórtalos cuando quieras en .xls o tabla .txt.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-3" noValidate>
        <div>
          <label
            htmlFor="thought-recipient-email"
            className="block text-[11px] font-medium text-[#656C67] mb-1"
          >
            Correo destino (opcional)
          </label>
          <input
            id="thought-recipient-email"
            type="email"
            value={recipientEmail}
            onChange={(e) => {
              onChangeRecipientEmail(e.target.value);
              if (validationError) {
                setValidationError(null);
              }
            }}
            placeholder="tu@correo.com"
            className="w-full min-h-[44px] rounded-2xl border border-[#E5E1D8] bg-[#FAF8F4] px-3.5 py-2 text-sm text-[#2D312E] placeholder:text-[#A39E93] focus:border-[#6B8E78] focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="thought-box-textarea" className="sr-only">
            Escribe tus ideas o pensamientos
          </label>
          <textarea
            id="thought-box-textarea"
            rows={4}
            value={draft}
            onChange={(e) => {
              setDraft(e.target.value);
              if (validationError) {
                setValidationError(null);
              }
            }}
            placeholder="Escribe aquí una idea suelta, diario o memoria para no cargarlo en la cabeza..."
            className="w-full rounded-2xl border border-[#E5E1D8] bg-[#FAF8F4] px-3.5 py-3 text-sm text-[#2D312E] placeholder:text-[#A39E93] focus:border-[#6B8E78] focus:outline-none resize-y leading-relaxed"
          />
          {validationError ? (
            <p role="alert" className="mt-1.5 text-xs text-[#6E5C49]">
              {validationError}
            </p>
          ) : null}
        </div>

        <fieldset className="space-y-2">
          <legend className="text-[11px] font-medium text-[#656C67] flex items-center gap-1.5">
            <Tag className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Etiquetas</span>
          </legend>

          <div className="flex flex-wrap gap-1.5">
            {DEFAULT_NOTE_TAGS.map((tag) => {
              const active = selectedTags.includes(tag);
              return (
                <button
                  key={tag}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setSelectedTags((prev) => toggleTagInList(prev, tag))}
                  className={`min-h-[34px] rounded-full px-3 text-xs font-medium border transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#466351] border-[#466351] text-[#F7F5F0]'
                      : 'bg-[#FAF8F4] border-[#E0DCD2] text-[#4A524C] hover:border-[#B7C3BA]'
                  }`}
                >
                  {tag}
                </button>
              );
            })}
            {customDraftTags.map((tag) => (
              <button
                key={tag}
                type="button"
                aria-pressed="true"
                onClick={() => setSelectedTags((prev) => toggleTagInList(prev, tag))}
                title="Quitar etiqueta"
                className="min-h-[34px] rounded-full px-3 text-xs font-medium border bg-[#466351] border-[#466351] text-[#F7F5F0] transition-colors cursor-pointer"
              >
                {tag} ×
              </button>
            ))}
          </div>

          <div className="flex gap-2">
            <label htmlFor="thought-custom-tags" className="sr-only">
              Añadir otras etiquetas
            </label>
            <input
              id="thought-custom-tags"
              type="text"
              value={customTagInput}
              onChange={(e) => setCustomTagInput(e.target.value)}
              onKeyDown={handleDraftTagKeyDown}
              placeholder="Otra etiqueta (ej. trabajo)"
              className="flex-1 min-w-0 min-h-[38px] rounded-xl border border-[#E5E1D8] bg-[#FAF8F4] px-3 py-1.5 text-xs text-[#2D312E] placeholder:text-[#A39E93] focus:border-[#6B8E78] focus:outline-none"
            />
            <button
              type="button"
              onClick={handleAddDraftCustomTags}
              className="min-h-[38px] shrink-0 inline-flex items-center gap-1 rounded-xl border border-[#DCD7CC] bg-white hover:bg-[#FAF8F4] px-3 text-xs font-medium text-[#2D312E] transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Añadir</span>
            </button>
          </div>
        </fieldset>

        <div className="flex flex-col sm:flex-row gap-2 pt-1">
          <button
            type="button"
            onClick={handleSaveOnly}
            className="flex-1 min-h-[44px] inline-flex items-center justify-center rounded-full bg-[#2D312E] hover:bg-[#1F2220] text-[#F7F5F0] font-medium text-xs sm:text-sm px-4 py-2 transition-colors cursor-pointer whitespace-nowrap"
          >
            Guardar nota
          </button>
          <button
            type="submit"
            title={
              hasValidRecipient
                ? `Enviar a ${cleanRecipient}`
                : 'Enviar por correo'
            }
            className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-full bg-white hover:bg-[#FAF8F4] border border-[#D8D3C8] text-[#2D312E] font-medium text-xs sm:text-sm px-4 py-2 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Mail className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Enviar por correo</span>
          </button>
        </div>
      </form>

      <div className="pt-3.5 border-t border-[#F0ECE3] space-y-3">
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] font-medium text-[#656C67]">
              Textos guardados ({notes.length})
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={handleExportXls}
              disabled={notes.length === 0}
              className="min-h-[38px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#D9DFDA] bg-[#F5F8F6] hover:bg-[#EAF1EC] disabled:opacity-50 disabled:cursor-not-allowed text-[#2F4A39] text-xs font-medium px-3 py-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Exportar .xls</span>
            </button>
            <button
              type="button"
              onClick={handleExportTxtTable}
              disabled={notes.length === 0}
              className="min-h-[38px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#E2DDD2] bg-[#FAF8F4] hover:bg-[#EFECE4] disabled:opacity-50 disabled:cursor-not-allowed text-[#2D312E] text-xs font-medium px-3 py-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <FileText className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Tabla .txt</span>
            </button>
          </div>
        </div>

        {notes.length === 0 ? (
          <p className="text-[11px] text-[#7A817C] leading-relaxed">
            Tus notas se conservan aunque cambie el día para que puedas exportarlas todas juntas.
          </p>
        ) : (
          <ul className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
            {notes.map((note) => {
              const noteTags = note.tags ?? [];
              const isEditing = editingNoteId === note.id;
              const customNoteTags = noteTags.filter(
                (t) => !(DEFAULT_NOTE_TAGS as readonly string[]).includes(normalizeTag(t))
              );
              const mailHref =
                note.mailtoHref ||
                (hasValidRecipient
                  ? buildMailtoHref(
                      cleanRecipient,
                      note.text,
                      note.dailyObjective ?? dailyObjective
                    )
                  : '');
              const formattedDate = formatNoteDateShort(note.sentAtISO);

              return (
                <li
                  key={note.id}
                  className="rounded-2xl bg-[#FAF8F4] border border-[#EDE9DF] px-3.5 py-2.5 text-xs text-[#2D312E] space-y-2"
                >
                  {(formattedDate || noteTags.length > 0) && !isEditing ? (
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-[#656C67]">
                      {formattedDate ? <span>{formattedDate}</span> : null}
                      {formattedDate && noteTags.length > 0 ? (
                        <span aria-hidden="true">·</span>
                      ) : null}
                      {noteTags.length > 0 ? (
                        <span className="font-medium text-[#466351]">
                          {noteTags.join(', ')}
                        </span>
                      ) : null}
                    </div>
                  ) : null}

                  <p className="whitespace-pre-wrap leading-relaxed break-words">
                    {note.text}
                  </p>

                  {isEditing ? (
                    <div className="pt-1 space-y-2 border-t border-[#E9E5DC]">
                      <div className="flex flex-wrap gap-1.5">
                        {DEFAULT_NOTE_TAGS.map((tag) => {
                          const active = noteTags.includes(tag);
                          return (
                            <button
                              key={tag}
                              type="button"
                              aria-pressed={active}
                              onClick={() =>
                                onUpdateNoteTags(
                                  note.id,
                                  toggleTagInList(noteTags, tag)
                                )
                              }
                              className={`min-h-[30px] rounded-full px-2.5 text-[11px] font-medium border transition-colors cursor-pointer ${
                                active
                                  ? 'bg-[#466351] border-[#466351] text-[#F7F5F0]'
                                  : 'bg-white border-[#E0DCD2] text-[#4A524C]'
                              }`}
                            >
                              {tag}
                            </button>
                          );
                        })}
                        {customNoteTags.map((tag) => (
                          <button
                            key={tag}
                            type="button"
                            aria-pressed="true"
                            onClick={() =>
                              onUpdateNoteTags(
                                note.id,
                                toggleTagInList(noteTags, tag)
                              )
                            }
                            className="min-h-[30px] rounded-full px-2.5 text-[11px] font-medium border bg-[#466351] border-[#466351] text-[#F7F5F0] cursor-pointer"
                          >
                            {tag} ×
                          </button>
                        ))}
                      </div>
                      <div className="flex gap-1.5">
                        <input
                          type="text"
                          value={editCustomTagInput}
                          onChange={(e) => setEditCustomTagInput(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleAddEditCustomTags(note);
                            }
                          }}
                          aria-label="Nueva etiqueta para esta nota"
                          placeholder="Añadir etiqueta..."
                          className="flex-1 min-w-0 min-h-[32px] rounded-lg border border-[#E0DCD2] bg-white px-2.5 py-1 text-[11px] text-[#2D312E] placeholder:text-[#A39E93] focus:border-[#6B8E78] focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => handleAddEditCustomTags(note)}
                          className="min-h-[32px] rounded-lg border border-[#D8D3C8] bg-white hover:bg-[#EFECE4] px-2.5 text-[11px] font-medium text-[#2D312E] cursor-pointer"
                        >
                          Añadir
                        </button>
                      </div>
                    </div>
                  ) : null}

                  <div className="flex items-center justify-between gap-2 text-[11px] text-[#656C67]">
                    <div className="flex items-center gap-3 min-w-0">
                      <button
                        type="button"
                        onClick={() => handleToggleEditNote(note)}
                        className="inline-flex items-center gap-1 text-[#466351] hover:underline underline-offset-2 font-medium cursor-pointer"
                      >
                        <Tag className="w-3 h-3 shrink-0" aria-hidden="true" />
                        <span>{isEditing ? 'Listo' : 'Editar etiquetas'}</span>
                      </button>
                      {mailHref ? (
                        <a
                          href={mailHref}
                          className="inline-flex items-center gap-1 text-[#466351] hover:underline underline-offset-2 font-medium"
                        >
                          <Mail className="w-3 h-3 shrink-0" aria-hidden="true" />
                          <span>Correo</span>
                        </a>
                      ) : null}
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleCopyNote(note.text)}
                        aria-label="Copiar nota"
                        className="min-h-[32px] min-w-[32px] inline-flex items-center justify-center rounded-full hover:bg-[#ECE8DF] text-[#656C67] cursor-pointer"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteNote(note.id)}
                        aria-label="Eliminar nota"
                        className="min-h-[32px] min-w-[32px] inline-flex items-center justify-center rounded-full hover:bg-[#ECE8DF] text-[#656C67] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </aside>
  );
}
