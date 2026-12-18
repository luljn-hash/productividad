import { FormEvent, useState } from 'react';
import { Copy, Mail, Trash2 } from 'lucide-react';
import {
  ThoughtNote,
  buildMailtoHref,
  isValidEmail,
} from '../utils/anclaLogic';

interface ThoughtBoxProps {
  recipientEmail: string;
  onChangeRecipientEmail: (email: string) => void;
  dailyObjective: string;
  notes: ThoughtNote[];
  onSaveAndSendNote: (note: ThoughtNote) => void;
  onDeleteNote: (id: string) => void;
  onShowToast: (message: string) => void;
}

export function ThoughtBox({
  recipientEmail,
  onChangeRecipientEmail,
  dailyObjective,
  notes,
  onSaveAndSendNote,
  onDeleteNote,
  onShowToast,
}: ThoughtBoxProps) {
  const [draft, setDraft] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);

  const cleanRecipient = recipientEmail.trim();

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = draft.trim();
    if (!isValidEmail(cleanRecipient)) {
      setValidationError(
        'Escribe un correo electrónico válido al que enviar tus notas.'
      );
      return;
    }
    if (!trimmed) {
      setValidationError(
        'Escribe primero una idea o pensamiento para enviarlo.'
      );
      return;
    }

    setValidationError(null);
    const mailtoHref = buildMailtoHref(cleanRecipient, trimmed, dailyObjective);
    const newNote: ThoughtNote = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      text: trimmed,
      sentAtISO: new Date().toISOString(),
      mailtoHref,
    };

    onSaveAndSendNote(newNote);
    setDraft('');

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
      `Listo. Se preparó tu correo para ${cleanRecipient} y guardamos una copia aquí.`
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
    onShowToast('Puedes usar el botón de correo para abrirlo directamente.');
  };

  const buttonLabel = isValidEmail(cleanRecipient)
    ? `Enviar a ${cleanRecipient}`
    : 'Enviar por correo';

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
          Saca de tu mente lo que cruza hoy y envíalo al correo que elijas.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-3" noValidate>
        <div>
          <label
            htmlFor="thought-recipient-email"
            className="block text-[11px] font-medium text-[#656C67] mb-1"
          >
            Correo destino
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
            placeholder="Escribe aquí una idea suelta, pendiente o pensamiento para no cargarlo en la cabeza..."
            className="w-full rounded-2xl border border-[#E5E1D8] bg-[#FAF8F4] px-3.5 py-3 text-sm text-[#2D312E] placeholder:text-[#A39E93] focus:border-[#6B8E78] focus:outline-none resize-y leading-relaxed"
          />
          {validationError ? (
            <p role="alert" className="mt-1.5 text-xs text-[#6E5C49]">
              {validationError}
            </p>
          ) : null}
        </div>

        <button
          type="submit"
          className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 rounded-full bg-[#2D312E] hover:bg-[#1F2220] text-[#F7F5F0] font-medium text-xs sm:text-sm px-5 py-2.5 transition-colors cursor-pointer"
        >
          <Mail className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span className="truncate">{buttonLabel}</span>
        </button>
      </form>

      {notes.length > 0 ? (
        <div className="pt-3 border-t border-[#F0ECE3] space-y-2.5">
          <p className="text-[11px] font-medium text-[#656C67]">
            Notas preparadas hoy ({notes.length})
          </p>
          <ul className="space-y-2 max-h-48 overflow-y-auto pr-1">
            {notes.map((note) => (
              <li
                key={note.id}
                className="rounded-2xl bg-[#FAF8F4] border border-[#EDE9DF] px-3.5 py-2.5 text-xs text-[#2D312E] space-y-2"
              >
                <p className="whitespace-pre-wrap leading-relaxed break-words">
                  {note.text}
                </p>
                <div className="flex items-center justify-between gap-2 text-[11px] text-[#656C67]">
                  <a
                    href={note.mailtoHref}
                    className="inline-flex items-center gap-1 text-[#466351] hover:underline underline-offset-2 font-medium"
                  >
                    <Mail className="w-3 h-3" aria-hidden="true" />
                    <span>Abrir correo</span>
                  </a>
                  <div className="flex items-center gap-2">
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
            ))}
          </ul>
        </div>
      ) : null}
    </aside>
  );
}
