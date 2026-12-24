import { FormEvent, useMemo, useState } from 'react';
import { ArrowRight, Check, Plus, Trash2 } from 'lucide-react';
import {
  DEFAULT_LEARNING_TAGS,
  LEARNING_DIMENSIONS,
  LearningDimension,
  LearningObjective,
  filterLearningObjectivesByTag,
  getAvailableLearningTags,
  toggleLearningTag,
} from '../utils/learningObjectives';

interface LearningObjectivesPanelProps {
  items: LearningObjective[];
  onAddObjective: (input: {
    text: string;
    dimension: LearningDimension;
    tags: string[];
  }) => void;
  onMoveDimension: (id: string, dimension: LearningDimension) => void;
  onToggleDone: (id: string) => void;
  onToggleTag: (id: string, tag: string) => void;
  onRemoveObjective: (id: string) => void;
}

const DIMENSION_STYLES: Record<
  LearningDimension,
  { header: string; accent: string; count: string }
> = {
  nuevos: {
    header: 'bg-[#ECF2EE] border-[#C9D9CE] text-[#2F4A39]',
    accent: 'text-[#466351]',
    count: 'bg-white border border-[#C9D9CE] text-[#2F4A39]',
  },
  consolidar: {
    header: 'bg-[#FBF3D6] border-[#E0C46A] text-[#5C450A]',
    accent: 'text-[#7A5C0C]',
    count: 'bg-white border border-[#E0C46A] text-[#5C450A]',
  },
  repaso: {
    header: 'bg-[#F2EFE7] border-[#DFD8C8] text-[#4B514D]',
    accent: 'text-[#656C67]',
    count: 'bg-white border border-[#DFD8C8] text-[#4B514D]',
  },
};

const TAG_COLORS: Record<string, string> = {
  snca: 'bg-[#ECF2EE] border-[#C9D9CE] text-[#2F4A39]',
  soma: 'bg-[#FBF3D6] border-[#E0C46A] text-[#5C450A]',
  baile: 'bg-[#FAF0EC] border-[#E4C2B7] text-[#7A3220]',
  portugués: 'bg-[#E6F0FA] border-[#A7CAE9] text-[#234766]',
};

function getTagClass(tag: string, active: boolean): string {
  const base = TAG_COLORS[tag.toLowerCase()] ?? 'bg-[#F2EFE7] border-[#DFD8C8] text-[#4B514D]';
  if (active) return `${base} ring-1 ring-[#6B8E78] font-semibold`;
  return base;
}

export function LearningObjectivesPanel({
  items,
  onAddObjective,
  onMoveDimension,
  onToggleDone,
  onToggleTag,
  onRemoveObjective,
}: LearningObjectivesPanelProps) {
  const [activeFilterTag, setActiveFilterTag] = useState<string | null>(null);
  const [draftText, setDraftText] = useState('');
  const [draftDimension, setDraftDimension] = useState<LearningDimension>('nuevos');
  const [draftTags, setDraftTags] = useState<string[]>([DEFAULT_LEARNING_TAGS[0]]);
  const [customTagDraft, setCustomTagDraft] = useState('');
  const [expandedTagEditId, setExpandedTagEditId] = useState<string | null>(null);

  const availableTags = useMemo(() => getAvailableLearningTags(items), [items]);
  const filteredItems = useMemo(
    () => filterLearningObjectivesByTag(items, activeFilterTag),
    [items, activeFilterTag]
  );

  const countByTag = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const tag of availableTags) {
      const lower = tag.toLowerCase();
      counts[lower] = items.filter((item) =>
        item.tags.some((t) => t.toLowerCase() === lower)
      ).length;
    }
    return counts;
  }, [items, availableTags]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = draftText.trim();
    if (!cleaned) return;
    onAddObjective({
      text: cleaned,
      dimension: draftDimension,
      tags: draftTags,
    });
    setDraftText('');
  };

  const handleAddCustomTagToDraft = () => {
    const cleaned = customTagDraft.trim().replace(/\s+/g, ' ');
    if (!cleaned) return;
    setDraftTags((prev) =>
      prev.some((t) => t.toLowerCase() === cleaned.toLowerCase())
        ? prev
        : [...prev, cleaned]
    );
    setCustomTagDraft('');
  };

  const totalPending = items.filter((i) => !i.done).length;

  return (
    <section
      data-testid="learning-objectives-panel"
      aria-label="Objetivos de aprendizaje"
      className="min-w-0 max-w-full overflow-hidden bg-white rounded-3xl border border-[#E7E3DA] p-4 sm:p-6 shadow-[0_4px_24px_rgba(45,49,46,0.04)] animate-gentle-in space-y-4"
    >
      {/* Header + tag filter strip */}
      <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-3">
        <div className="space-y-1">
          <p className="text-xs font-medium text-[#6B8E78] tracking-wide">
            Aprendizaje activo · <span className="font-mono tabular-nums">{totalPending}</span> pendientes
          </p>
          <h2
            className="font-display text-xl sm:text-2xl font-medium text-[#2D312E] leading-tight"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Objetivos de aprendizaje
          </h2>
          <p className="text-xs sm:text-sm text-[#656C67]">
            Organiza lo que aprendes entre nuevos, a consolidar y repaso.
          </p>
        </div>

        <div
          role="group"
          aria-label="Filtrar objetivos por etiqueta"
          className="flex flex-wrap items-center gap-1.5"
        >
          <button
            type="button"
            data-testid="learning-filter-all"
            aria-pressed={activeFilterTag === null}
            onClick={() => setActiveFilterTag(null)}
            className={`min-h-[30px] rounded-full border px-3 text-[11.5px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
              activeFilterTag === null
                ? 'bg-[#2D312E] border-[#2D312E] text-[#F7F5F0]'
                : 'bg-[#FAF8F4] border-[#E5E1D8] text-[#4B514D] hover:bg-[#EFECE4]'
            }`}
          >
            Todos <span className="font-mono tabular-nums opacity-75 ml-1">{items.length}</span>
          </button>

          {availableTags.map((tag) => {
            const isSelected = activeFilterTag?.toLowerCase() === tag.toLowerCase();
            const count = countByTag[tag.toLowerCase()] ?? 0;
            return (
              <button
                key={tag}
                type="button"
                data-testid={`learning-filter-${tag.toLowerCase()}`}
                aria-pressed={isSelected}
                onClick={() =>
                  setActiveFilterTag((prev) =>
                    prev?.toLowerCase() === tag.toLowerCase() ? null : tag
                  )
                }
                className={`min-h-[30px] rounded-full border px-3 text-[11.5px] transition-colors cursor-pointer whitespace-nowrap ${
                  isSelected
                    ? getTagClass(tag, true)
                    : 'bg-[#FAF8F4] border-[#E5E1D8] text-[#4B514D] hover:bg-[#EFECE4] font-medium'
                }`}
              >
                {tag}{' '}
                <span className="font-mono tabular-nums opacity-75 ml-1">{count}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Inline composer */}
      <form
        onSubmit={handleSubmit}
        data-testid="learning-add-form"
        className="rounded-2xl border border-[#E5E1D8] bg-[#FAF8F4] p-3 space-y-2.5"
      >
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            data-testid="learning-input"
            value={draftText}
            onChange={(e) => setDraftText(e.target.value)}
            placeholder="Añadir objetivo (ej. giro básico, expresión natural, regulación...)"
            aria-label="Nuevo objetivo de aprendizaje"
            className="flex-1 min-w-0 min-h-[38px] rounded-xl border border-[#DFD8C8] bg-white px-3 text-xs sm:text-[13px] text-[#2D312E] placeholder:text-[#A39E93] focus:outline-none focus:border-[#6B8E78]"
          />

          <select
            data-testid="learning-dimension-select"
            aria-label="Dimensión del objetivo"
            value={draftDimension}
            onChange={(e) => setDraftDimension(e.target.value as LearningDimension)}
            className="min-h-[38px] rounded-xl border border-[#DFD8C8] bg-white px-2.5 text-xs font-medium text-[#2D312E] focus:outline-none focus:border-[#6B8E78] cursor-pointer"
          >
            {LEARNING_DIMENSIONS.map((dim) => (
              <option key={dim.id} value={dim.id}>
                {dim.label}
              </option>
            ))}
          </select>

          <button
            type="submit"
            data-testid="learning-submit-btn"
            disabled={!draftText.trim()}
            className="min-h-[38px] inline-flex items-center justify-center gap-1.5 rounded-full bg-[#6B8E78] hover:bg-[#587864] disabled:opacity-45 text-white text-xs font-medium px-4 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Agregar</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-medium text-[#656C67] mr-0.5">
            Tags:
          </span>
          {Array.from(new Set([...DEFAULT_LEARNING_TAGS, ...draftTags])).map((tag) => {
            const active = draftTags.some((t) => t.toLowerCase() === tag.toLowerCase());
            return (
              <button
                key={tag}
                type="button"
                data-testid={`learning-draft-tag-${tag.toLowerCase()}`}
                aria-pressed={active}
                onClick={() => setDraftTags((prev) => toggleLearningTag(prev, tag))}
                className={`min-h-[26px] rounded-full border px-2.5 text-[11px] transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? getTagClass(tag, true)
                    : 'bg-white border-[#DFD8C8] text-[#656C67] hover:bg-[#F2EFE7]'
                }`}
              >
                {tag}
              </button>
            );
          })}

          <div className="inline-flex items-center gap-1 ml-0.5">
            <input
              type="text"
              value={customTagDraft}
              onChange={(e) => setCustomTagDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddCustomTagToDraft();
                }
              }}
              placeholder="Otro tag"
              aria-label="Añadir otro tag de aprendizaje"
              className="w-[88px] min-h-[26px] rounded-full border border-[#DFD8C8] bg-white px-2.5 text-[11px] text-[#2D312E] placeholder:text-[#A39E93] focus:outline-none focus:border-[#6B8E78]"
            />
            {customTagDraft.trim() ? (
              <button
                type="button"
                onClick={handleAddCustomTagToDraft}
                className="min-h-[26px] rounded-full border border-[#C9D9CE] bg-[#ECF2EE] text-[#2F4A39] text-[11px] font-medium px-2 cursor-pointer"
              >
                +
              </button>
            ) : null}
          </div>
        </div>
      </form>

      {/* Three dimensions grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
        {LEARNING_DIMENSIONS.map((dim) => {
          const style = DIMENSION_STYLES[dim.id];
          const colItems = filteredItems.filter((item) => item.dimension === dim.id);
          const otherDims = LEARNING_DIMENSIONS.filter((d) => d.id !== dim.id);

          return (
            <div
              key={dim.id}
              data-testid={`learning-column-${dim.id}`}
              className="min-w-0 flex flex-col rounded-2xl border border-[#E5E1D8] bg-[#FAF8F4] overflow-hidden"
            >
              <div className={`border-b px-3.5 py-2.5 flex items-start justify-between gap-2 ${style.header}`}>
                <div>
                  <h3 className="text-[13px] font-semibold leading-tight">
                    {dim.label}
                  </h3>
                  <p className={`text-[10.5px] opacity-85 mt-0.5 ${style.accent}`}>
                    {dim.hint}
                  </p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span
                    className={`font-mono tabular-nums text-[11px] font-semibold rounded-full px-2 py-0.5 ${style.count}`}
                  >
                    {colItems.length}
                  </span>
                  <button
                    type="button"
                    aria-label={`Nuevo objetivo en ${dim.label}`}
                    title={`Seleccionar ${dim.label} para agregar`}
                    onClick={() => {
                      setDraftDimension(dim.id);
                      const el = document.querySelector<HTMLInputElement>(
                        '[data-testid="learning-input"]'
                      );
                      el?.focus();
                    }}
                    className="w-6 h-6 inline-flex items-center justify-center rounded-full bg-white hover:bg-[#FAF8F4] border border-[#E5E1D8] text-[#2D312E] cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>

              <div className="p-2.5 space-y-2 flex-1 min-h-[116px]">
                {colItems.length === 0 ? (
                  <p className="text-[11.5px] text-[#8A8F8B] italic px-1.5 py-4 text-center">
                    {activeFilterTag
                      ? `Sin objetivos de ${activeFilterTag} aquí.`
                      : 'Sin objetivos todavía.'}
                  </p>
                ) : (
                  colItems.map((item) => {
                    const editingTags = expandedTagEditId === item.id;
                    return (
                      <article
                        key={item.id}
                        data-testid={`learning-item-${item.id}`}
                        className={`rounded-xl border border-[#E5E1D8] bg-white p-2.5 space-y-2 transition-opacity ${
                          item.done ? 'opacity-65' : ''
                        }`}
                      >
                        <div className="flex items-start gap-2">
                          <button
                            type="button"
                            aria-label={
                              item.done
                                ? `Marcar "${item.text}" como pendiente`
                                : `Marcar "${item.text}" como completado`
                            }
                            aria-pressed={item.done}
                            onClick={() => onToggleDone(item.id)}
                            className={`mt-0.5 w-4 h-4 rounded-md border flex items-center justify-center shrink-0 cursor-pointer transition-colors ${
                              item.done
                                ? 'bg-[#6B8E78] border-[#6B8E78] text-white'
                                : 'border-[#C8C2B4] bg-white hover:border-[#6B8E78]'
                            }`}
                          >
                            {item.done ? (
                              <Check className="w-3 h-3" strokeWidth={2.5} aria-hidden="true" />
                            ) : null}
                          </button>

                          <p
                            className={`flex-1 min-w-0 text-xs sm:text-[12.5px] leading-snug text-[#2D312E] break-words ${
                              item.done ? 'line-through text-[#656C67]' : ''
                            }`}
                          >
                            {item.text}
                          </p>

                          <button
                            type="button"
                            aria-label={`Eliminar objetivo "${item.text}"`}
                            onClick={() => onRemoveObjective(item.id)}
                            className="w-6 h-6 -mt-0.5 -mr-0.5 inline-flex items-center justify-center rounded-full text-[#8A8F8B] hover:text-[#9A422B] hover:bg-black/5 shrink-0 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </div>

                        {/* Item tags */}
                        <div className="flex flex-wrap items-center gap-1 pl-6">
                          {item.tags.map((tag) => (
                            <button
                              key={tag}
                              type="button"
                              title="Clic para filtrar por este tag"
                              onClick={() =>
                                setActiveFilterTag((prev) =>
                                  prev?.toLowerCase() === tag.toLowerCase() ? null : tag
                                )
                              }
                              className={`rounded-full border px-2 py-0.5 text-[10px] leading-tight cursor-pointer ${getTagClass(
                                tag,
                                false
                              )}`}
                            >
                              {tag}
                            </button>
                          ))}
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedTagEditId((prev) =>
                                prev === item.id ? null : item.id
                              )
                            }
                            className="rounded-full border border-dashed border-[#DFD8C8] px-1.5 py-0.5 text-[10px] text-[#656C67] hover:bg-[#FAF8F4] cursor-pointer"
                          >
                            {editingTags ? 'Listo' : '± tags'}
                          </button>
                        </div>

                        {editingTags ? (
                          <div className="flex flex-wrap gap-1 pl-6 pt-1 border-t border-[#F2EEE5]">
                            {availableTags.map((tag) => {
                              const hasTag = item.tags.some(
                                (t) => t.toLowerCase() === tag.toLowerCase()
                              );
                              return (
                                <button
                                  key={tag}
                                  type="button"
                                  onClick={() => onToggleTag(item.id, tag)}
                                  className={`rounded-full border px-2 py-0.5 text-[10px] cursor-pointer ${
                                    hasTag
                                      ? getTagClass(tag, true)
                                      : 'bg-[#FAF8F4] border-[#E5E1D8] text-[#656C67]'
                                  }`}
                                >
                                  {hasTag ? '✓ ' : '+ '}
                                  {tag}
                                </button>
                              );
                            })}
                          </div>
                        ) : null}

                        {/* Move between the 3 dimensions */}
                        <div className="flex flex-wrap items-center gap-1.5 pl-6 pt-1 border-t border-[#F2EEE5]">
                          {otherDims.map((target) => (
                            <button
                              key={target.id}
                              type="button"
                              data-testid={`learning-move-${item.id}-${target.id}`}
                              onClick={() => onMoveDimension(item.id, target.id)}
                              className="inline-flex items-center gap-1 rounded-full border border-[#E5E1D8] bg-[#FAF8F4] hover:bg-[#ECF2EE] hover:border-[#C9D9CE] px-2 py-0.5 text-[10.5px] font-medium text-[#4B514D] transition-colors cursor-pointer whitespace-nowrap"
                            >
                              <ArrowRight className="w-2.5 h-2.5 opacity-70" aria-hidden="true" />
                              <span>{target.shortLabel}</span>
                            </button>
                          ))}
                        </div>
                      </article>
                    );
                  })
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
