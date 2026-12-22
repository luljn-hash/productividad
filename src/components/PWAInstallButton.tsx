import { useState } from 'react';
import { Download } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export function PWAInstallButton() {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        data-testid="pwa-install-btn"
        className="min-h-[38px] inline-flex items-center gap-1.5 rounded-full border border-[#C9D9CE] bg-[#ECF2EE] hover:bg-[#DFEBE3] px-3 py-1.5 text-xs font-medium text-[#2F4A39] transition-colors cursor-pointer whitespace-nowrap"
      >
        <Download className="w-3.5 h-3.5" aria-hidden="true" />
        <span>Instalar app</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          data-testid="pwa-install-ios-btn"
          className="min-h-[38px] inline-flex items-center gap-1.5 rounded-full border border-[#E5E1D8] bg-white hover:bg-[#FAF8F4] px-3 py-1.5 text-xs font-medium text-[#4B514D] transition-colors cursor-pointer whitespace-nowrap"
        >
          <Download className="w-3.5 h-3.5 text-[#587864]" aria-hidden="true" />
          <span>Instalar</span>
        </button>

        {showIOSGuide ? (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
            role="dialog"
            aria-modal="true"
            aria-label="Cómo instalar ANCLA en iPhone o iPad"
          >
            <div className="w-full max-w-sm rounded-[24px] bg-white border border-[#E7E3DA] p-6 shadow-xl space-y-3">
              <h3 className="font-display text-lg font-semibold text-[#2D312E]">
                Instalar ANCLA en iPhone o iPad
              </h3>
              <p className="text-sm text-[#4B514D] leading-relaxed">
                1. Toca el botón <strong>Compartir</strong> en Safari.
                <br />
                2. Desliza hacia abajo y elige{' '}
                <strong>Agregar a pantalla de inicio</strong>.
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="w-full min-h-[40px] rounded-full bg-[#6B8E78] hover:bg-[#587864] text-white text-sm font-medium transition-colors cursor-pointer"
              >
                Entendido
              </button>
            </div>
          </div>
        ) : null}
      </>
    );
  }

  return null;
}
