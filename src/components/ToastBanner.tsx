import { X } from 'lucide-react';

interface ToastBannerProps {
  message: string | null;
  onDismiss: () => void;
  position?: 'bottom' | 'top';
}

export function ToastBanner({
  message,
  onDismiss,
  position = 'bottom',
}: ToastBannerProps) {
  if (!message) {
    return null;
  }

  const positionClass =
    position === 'top'
      ? 'top-3 left-1/2 -translate-x-1/2 sm:top-4 sm:right-5 sm:left-auto sm:translate-x-0'
      : 'bottom-20 left-1/2 -translate-x-1/2 md:bottom-5 md:right-5 md:left-auto md:translate-x-0';

  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed ${positionClass} z-[60] w-[calc(100%-2rem)] max-w-md sm:max-w-sm bg-[#2D312E] text-[#F7F5F0] rounded-2xl px-4 py-3 shadow-lg flex items-center justify-between gap-3 animate-gentle-in`}
    >
      <p className="text-xs sm:text-sm leading-snug">{message}</p>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Cerrar aviso"
        className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-full text-[#D5D1C8] hover:text-white transition-colors cursor-pointer shrink-0"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}
