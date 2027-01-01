import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  details?: string[];
  confirmLabel: string;
  cancelLabel?: string;
  tone?: 'primary' | 'danger';
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  open,
  title,
  description,
  details,
  confirmLabel,
  cancelLabel = 'Cancelar',
  tone = 'primary',
  busy = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const cancelBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    cancelBtnRef.current?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) onCancel();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, busy, onCancel]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#141413]/45 p-4 backdrop-blur-[2px] dark:bg-black/65"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
    >
      <div className="w-full max-w-md rounded-lg border border-[#E4E4E0] bg-white p-6 shadow-xl dark:border-[#2E323A] dark:bg-[#17191C]">
        <div className="flex items-start justify-between gap-4">
          <h3
            id="confirm-dialog-title"
            className="font-serif text-xl font-semibold text-[#141413] dark:text-[#F0F0EC]"
          >
            {title}
          </h3>
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            aria-label="Cerrar diálogo"
            className="rounded-md p-1 text-[#62625C] transition-colors hover:bg-[#F5F5F3] hover:text-[#141413] focus-visible:outline-2 focus-visible:outline-[#1D3E78] disabled:opacity-50 dark:text-[#96968E] dark:hover:bg-[#22252B] dark:hover:text-[#F0F0EC]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-3 text-sm leading-relaxed text-[#464642] dark:text-[#C5C5BE]">{description}</p>

        {details && details.length > 0 && (
          <ul className="mt-4 max-h-40 space-y-1.5 overflow-y-auto border-y border-[#E4E4E0] py-3 font-mono text-xs text-[#464642] dark:border-[#282B30] dark:text-[#C5C5BE]">
            {details.map((line, idx) => (
              <li key={idx}>{line}</li>
            ))}
          </ul>
        )}

        <div className="mt-6 flex items-center justify-end gap-3">
          <button
            ref={cancelBtnRef}
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="whitespace-nowrap rounded-md border border-[#E4E4E0] bg-white px-4 py-2 text-sm font-medium text-[#141413] transition-colors hover:bg-[#F5F5F3] focus-visible:outline-2 focus-visible:outline-[#1D3E78] disabled:opacity-50 dark:border-[#30343B] dark:bg-[#111317] dark:text-[#F0F0EC] dark:hover:bg-[#22252B]"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy}
            className={`whitespace-nowrap rounded-md px-4 py-2 text-sm font-medium text-white transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-60 ${
              tone === 'danger'
                ? 'bg-[#9E2A2B] hover:bg-[#822122] focus-visible:outline-[#9E2A2B]'
                : 'bg-[#1D3E78] hover:bg-[#16305E] focus-visible:outline-[#1D3E78]'
            }`}
          >
            {busy ? 'Procesando…' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
