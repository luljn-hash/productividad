import { Volume2, VolumeX } from 'lucide-react';
import { TtsConfig } from '../utils/anclaLogic';

interface TtsMessagesPanelProps {
  config: TtsConfig;
  onToggleEnabled: () => void;
  onChangeHalfwayMessage: (value: string) => void;
  onChangeEndMessage: (value: string) => void;
  onTestMessage: (message: string) => void;
}

export function TtsMessagesPanel({
  config,
  onToggleEnabled,
  onChangeHalfwayMessage,
  onChangeEndMessage,
  onTestMessage,
}: TtsMessagesPanelProps) {
  return (
    <aside
      aria-label="Mensajes de voz del temporizador"
      className="bg-white rounded-3xl border border-[#E7E3DA] p-5 sm:p-6 shadow-[0_2px_16px_rgba(45,49,46,0.03)] space-y-4"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-1">
          <h2
            className="font-display text-lg font-medium text-[#2D312E]"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Mensajes de voz (TTS)
          </h2>
          <p className="text-xs text-[#656C67] leading-relaxed">
            Se leen en voz alta a la mitad y al terminar cada temporizador.
          </p>
        </div>

        <button
          type="button"
          onClick={onToggleEnabled}
          aria-pressed={config.enabled}
          className={`min-h-[40px] inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
            config.enabled
              ? 'bg-[#ECF2EE] border-[#C9D9CE] text-[#466351]'
              : 'bg-[#FAF8F4] border-[#E5E1D8] text-[#656C67]'
          }`}
        >
          {config.enabled ? (
            <>
              <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Activa</span>
            </>
          ) : (
            <>
              <VolumeX className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Silenciada</span>
            </>
          )}
        </button>
      </div>

      <div className="space-y-3">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="tts-halfway-message"
              className="text-xs font-medium text-[#4B514D]"
            >
              1. A la mitad del tiempo
            </label>
            <button
              type="button"
              onClick={() => onTestMessage(config.halfwayMessage)}
              className="min-h-[32px] px-2.5 rounded-full text-[11px] font-medium text-[#466351] hover:bg-[#ECF2EE] transition-colors cursor-pointer whitespace-nowrap"
            >
              Probar voz
            </button>
          </div>
          <textarea
            id="tts-halfway-message"
            rows={2}
            value={config.halfwayMessage}
            onChange={(e) => onChangeHalfwayMessage(e.target.value)}
            placeholder="Mensaje leído a la mitad del temporizador..."
            className="w-full rounded-2xl border border-[#E5E1D8] bg-[#FAF8F4] px-3.5 py-2 text-xs sm:text-[13px] leading-relaxed text-[#2D312E] placeholder:text-[#A39E93] focus:border-[#6B8E78] focus:outline-none resize-none"
          />
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="tts-end-message"
              className="text-xs font-medium text-[#4B514D]"
            >
              2. Al finalizar el tiempo
            </label>
            <button
              type="button"
              onClick={() => onTestMessage(config.endMessage)}
              className="min-h-[32px] px-2.5 rounded-full text-[11px] font-medium text-[#466351] hover:bg-[#ECF2EE] transition-colors cursor-pointer whitespace-nowrap"
            >
              Probar voz
            </button>
          </div>
          <textarea
            id="tts-end-message"
            rows={2}
            value={config.endMessage}
            onChange={(e) => onChangeEndMessage(e.target.value)}
            placeholder="Mensaje leído cuando termine el temporizador..."
            className="w-full rounded-2xl border border-[#E5E1D8] bg-[#FAF8F4] px-3.5 py-2 text-xs sm:text-[13px] leading-relaxed text-[#2D312E] placeholder:text-[#A39E93] focus:border-[#6B8E78] focus:outline-none resize-none"
          />
        </div>
      </div>
    </aside>
  );
}
