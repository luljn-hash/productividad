import { useState } from 'react';
import { Check, RotateCcw, SlidersHorizontal, X } from 'lucide-react';
import {
  CalmSliderLevel,
  buildCalmSliderGradient,
  createDefaultCalmSliderLevels,
  sanitizeCalmSliderLevels,
} from '../utils/calmSlider';

interface CalmSliderStripProps {
  value: number;
  levels: CalmSliderLevel[];
  onChangeValue: (index: number) => void;
  onSaveLevels: (levels: CalmSliderLevel[]) => void;
}

export function CalmSliderStrip({
  value,
  levels,
  onChangeValue,
  onSaveLevels,
}: CalmSliderStripProps) {
  const safeLevels = sanitizeCalmSliderLevels(levels);
  const safeIndex = Math.max(0, Math.min(4, Math.round(value)));
  const activeLevel = safeLevels[safeIndex] ?? safeLevels[3];
  const gradient = buildCalmSliderGradient(safeLevels);

  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<CalmSliderLevel[]>(() =>
    safeLevels.map((l) => ({ ...l }))
  );

  const openEditor = () => {
    setDraft(safeLevels.map((l) => ({ ...l })));
    setEditing(true);
  };

  const handleSave = () => {
    onSaveLevels(sanitizeCalmSliderLevels(draft));
    setEditing(false);
  };

  return (
    <section
      data-testid="calm-slider-strip"
      aria-label="Termómetro de calma en cinco tiempos"
      className="mb-3.5 rounded-3xl bg-white border border-[#E7E3DA] px-4 py-3 sm:px-5 shadow-[0_2px_14px_rgba(45,49,46,0.03)] space-y-2.5"
    >
      {/* Top row: current state indicator & customize toggle */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className="w-2.5 h-2.5 rounded-full shrink-0 transition-colors"
            style={{ backgroundColor: activeLevel.color }}
            aria-hidden="true"
          />
          <span
            data-testid="calm-slider-active-label"
            className="text-xs sm:text-sm font-semibold text-[#2D312E] truncate"
          >
            {activeLevel.label}
          </span>
          <span className="text-[10.5px] font-mono tabular-nums text-[#656C67] rounded-full bg-[#FAF8F4] border border-[#EDE9DF] px-2 py-0.5 shrink-0">
            {safeIndex + 1}/5
          </span>
        </div>

        <button
          type="button"
          data-testid="calm-slider-edit-btn"
          aria-expanded={editing}
          onClick={() => (editing ? setEditing(false) : openEditor())}
          title="Personalizar etiquetas y colores de los 5 tiempos"
          className={`min-h-[28px] inline-flex items-center gap-1 rounded-full border px-2.5 text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
            editing
              ? 'border-[#C9D9CE] bg-[#ECF2EE] text-[#2F4A39]'
              : 'border-[#E2DDD2] bg-[#FAF8F4] hover:bg-[#EFECE4] text-[#4B514D]'
          }`}
        >
          {editing ? (
            <X className="w-3 h-3 shrink-0" aria-hidden="true" />
          ) : (
            <SlidersHorizontal className="w-3 h-3 shrink-0" aria-hidden="true" />
          )}
          <span>{editing ? 'Cerrar' : 'Personalizar'}</span>
        </button>
      </div>

      {/* Full-width gradient slider */}
      <div className="space-y-1.5">
        <div className="relative flex items-center h-6">
          <div
            className="w-full h-2.5 rounded-full"
            style={{ background: gradient }}
            aria-hidden="true"
          />
          <input
            type="range"
            data-testid="calm-slider-input"
            min={0}
            max={4}
            step={1}
            value={safeIndex}
            aria-label="Nivel de calma o estrés"
            aria-valuetext={`${safeIndex + 1} de 5: ${activeLevel.label}`}
            onChange={(e) => onChangeValue(Number(e.target.value))}
            className="calm-range-input absolute inset-0 w-full h-full m-0 appearance-none bg-transparent cursor-pointer"
            style={{ ['--calm-thumb-color' as string]: activeLevel.color }}
          />
        </div>

        {/* Five clickable label stops spanning full width */}
        <div className="grid grid-cols-5 gap-1">
          {safeLevels.map((lvl, idx) => {
            const isActive = idx === safeIndex;
            const alignClass =
              idx === 0
                ? 'justify-start text-left'
                : idx === 4
                  ? 'justify-end text-right'
                  : 'justify-center text-center';
            return (
              <button
                key={lvl.id}
                type="button"
                data-testid={`calm-slider-stop-${idx}`}
                aria-pressed={isActive}
                onClick={() => onChangeValue(idx)}
                title={lvl.label}
                className={`min-w-0 inline-flex items-center gap-1.5 rounded-lg py-0.5 transition-opacity cursor-pointer ${alignClass} ${
                  isActive ? 'opacity-100' : 'opacity-65 hover:opacity-100'
                }`}
              >
                <span
                  className={`rounded-full shrink-0 transition-transform ${
                    isActive ? 'w-2.5 h-2.5 scale-110' : 'w-2 h-2'
                  }`}
                  style={{ backgroundColor: lvl.color }}
                  aria-hidden="true"
                />
                <span
                  className={`hidden sm:inline text-[11px] leading-tight truncate ${
                    isActive
                      ? 'font-semibold text-[#2D312E]'
                      : 'font-normal text-[#656C67]'
                  }`}
                >
                  {lvl.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Collapsible customizer for the 5 labels & colors */}
      {editing ? (
        <div
          data-testid="calm-slider-editor"
          className="rounded-2xl bg-[#FAF8F4] border border-[#E2DDD2] p-3 space-y-2.5"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
            {draft.map((lvl, idx) => (
              <div
                key={lvl.id}
                className="flex items-center gap-1.5 rounded-xl bg-white border border-[#E2DDD2] px-2 py-1.5"
              >
                <input
                  type="color"
                  aria-label={`Color del tiempo ${idx + 1}`}
                  value={lvl.color}
                  onChange={(e) =>
                    setDraft((prev) =>
                      prev.map((item, i) =>
                        i === idx ? { ...item, color: e.target.value } : item
                      )
                    )
                  }
                  className="w-6 h-6 rounded-md border-0 bg-transparent p-0 cursor-pointer shrink-0"
                />
                <input
                  type="text"
                  data-testid={`calm-slider-edit-label-${idx}`}
                  value={lvl.label}
                  maxLength={40}
                  onChange={(e) =>
                    setDraft((prev) =>
                      prev.map((item, i) =>
                        i === idx ? { ...item, label: e.target.value } : item
                      )
                    )
                  }
                  placeholder={`Tiempo ${idx + 1}`}
                  className="min-w-0 flex-1 bg-transparent text-xs text-[#2D312E] placeholder:text-[#A39E93] focus:outline-none"
                />
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setDraft(createDefaultCalmSliderLevels())}
              className="min-h-[28px] inline-flex items-center gap-1 rounded-full border border-[#E2DDD2] bg-white hover:bg-[#EFECE4] px-2.5 text-[11px] font-medium text-[#656C67] cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" aria-hidden="true" />
              <span>Originales</span>
            </button>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="min-h-[28px] rounded-full border border-[#E2DDD2] bg-white hover:bg-[#EFECE4] px-3 text-[11px] font-medium text-[#4B514D] cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                data-testid="calm-slider-save-btn"
                onClick={handleSave}
                className="min-h-[28px] inline-flex items-center gap-1 rounded-full bg-[#6B8E78] hover:bg-[#587864] text-white px-3 text-[11px] font-medium cursor-pointer"
              >
                <Check className="w-3 h-3" aria-hidden="true" />
                <span>Guardar</span>
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}
