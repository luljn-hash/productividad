import { FormEvent, useMemo, useState } from 'react';
import { Check, Pencil, Plus, Sparkles, Star, Trash2 } from 'lucide-react';
import {
  PELADITA_CATEGORY_META,
  PeladitaCategory,
  PeladitaFilter,
  PeladitasState,
  computePeladitasStats,
} from '../utils/peladitas';

interface PeladitasPanelProps {
  state: PeladitasState;
  todayKey: string;
  onAddItem: (input: {
    text: string;
    category: PeladitaCategory;
    favorite: boolean;
  }) => void;
  onUpdateItem: (
    id: string,
    patch: { text?: string; category?: PeladitaCategory }
  ) => void;
  onFinalizeEdits: () => void;
  onToggleDone: (id: string) => void;
  onToggleFavorite: (id: string) => void;
  onRemoveItem: (id: string) => void;
}

const CATEGORIES: PeladitaCategory[] = [
  'momento',
  'antojo',
  'broma',
  'regalito',
  'idea',
  'otra',
];

const FILTERS: { id: PeladitaFilter; label: string }[] = [
  { id: 'all', label: 'Todas' },
  { id: 'pending', label: 'Por disfrutar' },
  { id: 'done', label: 'Hechas' },
  { id: 'favorites', label: 'Favoritas' },
];

export function PeladitasPanel({
  state,
  todayKey,
  onAddItem,
  onUpdateItem,
  onFinalizeEdits,
  onToggleDone,
  onToggleFavorite,
  onRemoveItem,
}: PeladitasPanelProps) {
  const [text, setText] = useState('');
  const [category, setCategory] = useState<PeladitaCategory>('momento');
  const [favorite, setFavorite] = useState(false);
  const [filter, setFilter] = useState<PeladitaFilter>('all');
  const [editingId, setEditingId] = useState<string | null>(null);

  const stats = useMemo(
    () => computePeladitasStats(state, todayKey),
    [state, todayKey]
  );

  const visibleItems = useMemo(() => {
    return state.items.filter((item) => {
      if (filter === 'pending' && item.done) return false;
      if (filter === 'done' && !item.done) return false;
      if (filter === 'favorites' && !item.favorite) return false;
      return true;
    });
  }, [state.items, filter]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    onAddItem({ text, category, favorite });
    setText('');
    setFavorite(false);
  };

  return (
    <section
      aria-label="Sección de peladitas"
      data-testid="peladitas-panel"
      className="space-y-4"
    >
      <div className="bg-white rounded-3xl border border-[#E7E3DA] p-4 sm:p-6 shadow-[0_2px_16px_rgba(45,49,46,0.03)] space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <div className="flex items-center gap-2">
              <span className="w-8 h-8 rounded-full bg-[#ECF2EE] border border-[#C9D9CE] text-[#2F4A39] flex items-center justify-center shrink-0">
                <Sparkles className="w-4 h-4" aria-hidden="true" />
              </span>
              <h2
                className="font-display text-xl sm:text-2xl font-medium text-[#2D312E]"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                Peladitas
              </h2>
            </div>
            <p className="text-xs sm:text-sm text-[#656C67]">
              Tu espacio ligero para guardar ocurrencias, antojos, bromas, regalitos o momentos cortos.
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <span className="rounded-full bg-[#FAF8F4] border border-[#EDE9DF] px-3 py-1 font-medium text-[#2D312E]">
              {stats.total} total
            </span>
            <span className="rounded-full bg-[#ECF2EE] border border-[#C9D9CE] px-3 py-1 font-medium text-[#2F4A39]">
              {stats.favoriteCount} favoritas
            </span>
            <span className="rounded-full bg-[#FAF8F4] border border-[#EDE9DF] px-3 py-1 font-medium text-[#656C67]">
              {stats.todayCount} hoy
            </span>
          </div>
        </div>

        {/* Add form */}
        <form
          onSubmit={handleSubmit}
          data-testid="peladitas-add-form"
          className="rounded-2xl bg-[#FAF8F4] border border-[#E5E1D8] p-3.5 space-y-3"
        >
          <div className="flex items-center gap-2">
            <input
              type="text"
              data-testid="peladitas-text-input"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Escribe una peladita..."
              className="flex-1 min-w-0 min-h-[40px] rounded-xl border border-[#DFD8C8] bg-white px-3.5 py-2 text-xs sm:text-sm text-[#2D312E] placeholder:text-[#8A8F8B] focus:outline-none focus:border-[#6B8E78]"
            />
            <button
              type="button"
              aria-pressed={favorite}
              aria-label="Marcar como favorita"
              onClick={() => setFavorite((prev) => !prev)}
              className={`min-h-[40px] min-w-[40px] flex items-center justify-center rounded-full border cursor-pointer shrink-0 transition-colors ${
                favorite
                  ? 'bg-[#ECF2EE] border-[#C9D9CE] text-[#2F4A39]'
                  : 'bg-white border-[#DFD8C8] text-[#757C77] hover:text-[#2D312E]'
              }`}
            >
              <Star
                className="w-4 h-4"
                fill={favorite ? 'currentColor' : 'none'}
                aria-hidden="true"
              />
            </button>
            <button
              type="submit"
              data-testid="peladitas-add-btn"
              className="min-h-[40px] inline-flex items-center gap-1 rounded-full bg-[#6B8E78] hover:bg-[#587864] text-white text-xs sm:text-sm font-medium px-4 cursor-pointer shrink-0 whitespace-nowrap"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Agregar</span>
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {CATEGORIES.map((cat) => {
              const meta = PELADITA_CATEGORY_META[cat];
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`min-h-[28px] inline-flex items-center gap-1 rounded-full border px-2.5 text-[11px] font-medium cursor-pointer transition-colors ${
                    category === cat
                      ? 'bg-[#2D312E] border-[#2D312E] text-[#F7F5F0]'
                      : 'bg-white border-[#E5E1D8] text-[#4B514D] hover:bg-[#F2EFE7]'
                  }`}
                >
                  <span aria-hidden="true">{meta.emoji}</span>
                  <span>{meta.label}</span>
                </button>
              );
            })}
          </div>
        </form>

        {/* Filter chips */}
        <div className="flex flex-wrap items-center gap-1.5">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              aria-pressed={filter === f.id}
              onClick={() => setFilter(f.id)}
              className={`min-h-[32px] rounded-full border px-3 text-xs font-medium cursor-pointer transition-colors ${
                filter === f.id
                  ? 'bg-[#2D312E] border-[#2D312E] text-[#F7F5F0]'
                  : 'bg-white border-[#E5E1D8] text-[#4B514D] hover:bg-[#FAF8F4]'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Items list */}
      {visibleItems.length === 0 ? (
        <div className="bg-white rounded-3xl border border-[#E7E3DA] p-8 text-center space-y-1.5">
          <p className="text-sm font-medium text-[#2D312E]">
            {state.items.length === 0
              ? 'Todavía no has agregado peladitas.'
              : 'Sin elementos en este filtro.'}
          </p>
          <p className="text-xs text-[#656C67]">
            Anota lo primero que te saque una sonrisa o te dé ganas de guardar aquí.
          </p>
        </div>
      ) : (
        <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2.5" data-testid="peladitas-list">
          {visibleItems.map((item) => {
            const meta = PELADITA_CATEGORY_META[item.category];
            const isEditing = editingId === item.id;
            return (
              <li
                key={item.id}
                className={`rounded-2xl border p-3.5 shadow-[0_2px_10px_rgba(45,49,46,0.03)] space-y-2 transition-colors ${
                  item.done
                    ? 'bg-[#ECF2EE]/70 border-[#C9D9CE]'
                    : 'bg-white border-[#E7E3DA]'
                }`}
              >
                {isEditing ? (
                  <div className="space-y-2">
                    <input
                      type="text"
                      value={item.text}
                      aria-label="Editar peladita"
                      onChange={(e) =>
                        onUpdateItem(item.id, { text: e.target.value })
                      }
                      className="w-full min-h-[36px] rounded-xl border border-[#C9D9CE] bg-[#FAF8F4] px-3 text-xs sm:text-sm text-[#2D312E] focus:outline-none focus:border-[#6B8E78]"
                    />
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap gap-1">
                        {CATEGORIES.map((cat) => (
                          <button
                            key={cat}
                            type="button"
                            onClick={() =>
                              onUpdateItem(item.id, { category: cat })
                            }
                            className={`min-h-[26px] rounded-full border px-2 text-[10.5px] font-medium cursor-pointer ${
                              item.category === cat
                                ? 'bg-[#2D312E] border-[#2D312E] text-[#F7F5F0]'
                                : 'bg-white border-[#E5E1D8] text-[#4B514D]'
                            }`}
                          >
                            {PELADITA_CATEGORY_META[cat].emoji}
                          </button>
                        ))}
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          onFinalizeEdits();
                          setEditingId(null);
                        }}
                        className="min-h-[30px] inline-flex items-center gap-1 rounded-full bg-[#6B8E78] hover:bg-[#587864] text-white text-xs font-medium px-3 cursor-pointer"
                      >
                        <Check className="w-3 h-3" aria-hidden="true" />
                        <span>Listo</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-start gap-2.5">
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={item.done}
                      aria-label={`Marcar "${item.text}"`}
                      onClick={() => onToggleDone(item.id)}
                      className={`mt-0.5 w-5 h-5 rounded-full border flex items-center justify-center shrink-0 cursor-pointer transition-colors ${
                        item.done
                          ? 'bg-[#6B8E78] border-[#6B8E78] text-white'
                          : 'bg-white border-[#CFCAC0] hover:border-[#6B8E78]'
                      }`}
                    >
                      {item.done ? (
                        <Check className="w-3 h-3" strokeWidth={2.5} aria-hidden="true" />
                      ) : null}
                    </button>
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <p
                        className={`text-sm leading-snug break-words ${
                          item.done
                            ? 'line-through text-[#656C67]'
                            : 'text-[#2D312E] font-medium'
                        }`}
                      >
                        {item.text}
                      </p>
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1 text-[10.5px] text-[#656C67]">
                          <span aria-hidden="true">{meta.emoji}</span>
                          <span>{meta.label}</span>
                          <span>· {item.dateKey}</span>
                        </span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onToggleFavorite(item.id)}
                            aria-pressed={item.favorite}
                            aria-label="Favorita"
                            className={`min-h-[28px] min-w-[28px] flex items-center justify-center rounded-full cursor-pointer ${
                              item.favorite
                                ? 'text-[#2F4A39] bg-[#ECF2EE]'
                                : 'text-[#757C77] hover:bg-[#FAF8F4]'
                            }`}
                          >
                            <Star
                              className="w-3.5 h-3.5"
                              fill={item.favorite ? 'currentColor' : 'none'}
                              aria-hidden="true"
                            />
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingId(item.id)}
                            aria-label="Editar"
                            className="min-h-[28px] min-w-[28px] flex items-center justify-center rounded-full text-[#757C77] hover:text-[#2D312E] hover:bg-[#FAF8F4] cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onRemoveItem(item.id)}
                            aria-label="Borrar"
                            className="min-h-[28px] min-w-[28px] flex items-center justify-center rounded-full text-[#757C77] hover:text-[#9A422B] hover:bg-[#FAF0EC] cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
