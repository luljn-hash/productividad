import { FormEvent, useMemo, useState } from 'react';
import {
  BellRing,
  Check,
  MessageSquare,
  Pencil,
  Plus,
  Search,
  Star,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  FRIENDSHIP_CIRCLE_META,
  FriendshipCircle,
  FriendshipFilter,
  FriendshipPerson,
  FriendshipsState,
  computeFriendshipStats,
  filterAndSortFriendships,
} from '../utils/friendships';

interface FriendshipsPanelProps {
  state: FriendshipsState;
  todayKey: string;
  onAddPerson: (input: {
    name: string;
    circle: FriendshipCircle;
    important: boolean;
    contact: string;
    pendingMessage: string;
    reminderDate: string;
    reminderNote: string;
    notes: string;
  }) => void;
  onUpdatePerson: (
    id: string,
    patch: Partial<Omit<FriendshipPerson, 'id'>>
  ) => void;
  onFinalizeEdits: () => void;
  onToggleImportant: (id: string) => void;
  onMarkContactedToday: (id: string) => void;
  onClearPendingMessage: (id: string) => void;
  onRemovePerson: (id: string) => void;
}

const CIRCLES: FriendshipCircle[] = [
  'cercano',
  'amigo',
  'familia',
  'trabajo',
  'conocido',
];

const FILTERS: { id: FriendshipFilter; label: string }[] = [
  { id: 'all', label: 'Todas' },
  { id: 'important', label: 'Importantes' },
  { id: 'pending', label: 'Pendientes' },
  { id: 'reminders', label: 'Recordatorios' },
];

export function FriendshipsPanel({
  state,
  todayKey,
  onAddPerson,
  onUpdatePerson,
  onFinalizeEdits,
  onToggleImportant,
  onMarkContactedToday,
  onClearPendingMessage,
  onRemovePerson,
}: FriendshipsPanelProps) {
  const [filter, setFilter] = useState<FriendshipFilter>('all');
  const [query, setQuery] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  // Add-person draft state
  const [name, setName] = useState('');
  const [circle, setCircle] = useState<FriendshipCircle>('cercano');
  const [important, setImportant] = useState(true);
  const [contact, setContact] = useState('');
  const [pendingMessage, setPendingMessage] = useState('');
  const [reminderDate, setReminderDate] = useState('');
  const [reminderNote, setReminderNote] = useState('');
  const [notes, setNotes] = useState('');

  const stats = useMemo(
    () => computeFriendshipStats(state, todayKey),
    [state, todayKey]
  );

  const visiblePeople = useMemo(
    () => filterAndSortFriendships(state.people, filter, query, todayKey),
    [state.people, filter, query, todayKey]
  );

  const resetAddForm = () => {
    setName('');
    setCircle('cercano');
    setImportant(true);
    setContact('');
    setPendingMessage('');
    setReminderDate('');
    setReminderNote('');
    setNotes('');
  };

  const handleSubmitNew = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onAddPerson({
      name,
      circle,
      important,
      contact,
      pendingMessage,
      reminderDate,
      reminderNote,
      notes,
    });
    resetAddForm();
    setFormOpen(false);
  };

  return (
    <section
      aria-label="Administrador de amistades y mensajes pendientes"
      data-testid="friendships-panel"
      className="space-y-4"
    >
      {/* Top summary header */}
      <div className="bg-white rounded-3xl border border-[#E7E3DA] p-4 sm:p-6 shadow-[0_2px_16px_rgba(45,49,46,0.03)] space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <div className="flex items-center gap-2">
              <span className="w-8 h-8 rounded-full bg-[#ECF2EE] border border-[#C9D9CE] text-[#2F4A39] flex items-center justify-center shrink-0">
                <Users className="w-4 h-4" aria-hidden="true" />
              </span>
              <h2
                className="font-display text-xl sm:text-2xl font-medium text-[#2D312E]"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                Amistades
              </h2>
            </div>
            <p className="text-xs sm:text-sm text-[#656C67]">
              Tu administrador personal para cuidar a la gente que te importa, mensajes pendientes y recordatorios.
            </p>
          </div>
          <button
            type="button"
            data-testid="friendships-new-btn"
            onClick={() => {
              setEditingId(null);
              setFormOpen((prev) => !prev);
            }}
            className="min-h-[40px] inline-flex items-center gap-1.5 rounded-full bg-[#6B8E78] hover:bg-[#587864] text-white text-xs sm:text-sm font-medium px-4 cursor-pointer shrink-0 whitespace-nowrap"
          >
            {formOpen ? (
              <>
                <X className="w-4 h-4" aria-hidden="true" />
                <span>Cerrar</span>
              </>
            ) : (
              <>
                <UserPlus className="w-4 h-4" aria-hidden="true" />
                <span>Nueva persona</span>
              </>
            )}
          </button>
        </div>

        {/* Summary counters */}
        <div className="grid grid-cols-3 gap-2 sm:gap-3">
          <div className="rounded-2xl bg-[#FAF8F4] border border-[#EDE9DF] px-3 py-2.5 text-center">
            <p className="text-[10.5px] sm:text-xs font-medium text-[#656C67]">
              Importantes
            </p>
            <p
              data-testid="friendships-stat-important"
              className="mt-0.5 font-mono tabular-nums text-lg sm:text-xl font-semibold text-[#2F4A39]"
            >
              {stats.importantCount}
            </p>
            <p className="text-[10px] text-[#757C77]">de {stats.total}</p>
          </div>
          <div className="rounded-2xl bg-[#FAF8F4] border border-[#EDE9DF] px-3 py-2.5 text-center">
            <p className="text-[10.5px] sm:text-xs font-medium text-[#656C67]">
              Pendientes
            </p>
            <p
              data-testid="friendships-stat-pending"
              className="mt-0.5 font-mono tabular-nums text-lg sm:text-xl font-semibold text-[#2D312E]"
            >
              {stats.pendingMessagesCount}
            </p>
            <p className="text-[10px] text-[#757C77]">mensajes</p>
          </div>
          <div className="rounded-2xl bg-[#FAF8F4] border border-[#EDE9DF] px-3 py-2.5 text-center">
            <p className="text-[10.5px] sm:text-xs font-medium text-[#656C67]">
              Recordatorios
            </p>
            <p
              data-testid="friendships-stat-reminders"
              className={`mt-0.5 font-mono tabular-nums text-lg sm:text-xl font-semibold ${
                stats.dueRemindersCount > 0 ? 'text-[#9A422B]' : 'text-[#2D312E]'
              }`}
            >
              {stats.dueRemindersCount}
            </p>
            <p className="text-[10px] text-[#757C77]">
              para hoy ({stats.totalRemindersCount} total)
            </p>
          </div>
        </div>

        {/* Add new person form */}
        {formOpen ? (
          <form
            onSubmit={handleSubmitNew}
            data-testid="friendships-add-form"
            className="rounded-2xl bg-[#ECF2EE] border border-[#C9D9CE] p-4 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#2F4A39]">
                Agregar persona nueva o conocida
              </span>
              <button
                type="button"
                aria-pressed={important}
                onClick={() => setImportant((prev) => !prev)}
                className={`min-h-[30px] inline-flex items-center gap-1 rounded-full border px-2.5 text-[11px] font-medium cursor-pointer ${
                  important
                    ? 'bg-[#6B8E78] border-[#6B8E78] text-white'
                    : 'bg-white border-[#C9D9CE] text-[#466351]'
                }`}
              >
                <Star
                  className="w-3 h-3"
                  fill={important ? 'currentColor' : 'none'}
                  aria-hidden="true"
                />
                <span>Importante</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                type="text"
                required
                data-testid="friendships-name-input"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Nombre completo o apodo *"
                className="w-full min-h-[38px] rounded-xl border border-[#C9D9CE] bg-white px-3 py-1.5 text-xs sm:text-sm text-[#2D312E] placeholder:text-[#8A8F8B] focus:outline-none focus:border-[#6B8E78]"
              />
              <input
                type="text"
                data-testid="friendships-contact-input"
                value={contact}
                onChange={(e) => setContact(e.target.value)}
                placeholder="WhatsApp, @usuario o correo (opcional)"
                className="w-full min-h-[38px] rounded-xl border border-[#C9D9CE] bg-white px-3 py-1.5 text-xs sm:text-sm text-[#2D312E] placeholder:text-[#8A8F8B] focus:outline-none focus:border-[#6B8E78]"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-medium text-[#2F4A39] mr-1">
                Círculo:
              </span>
              {CIRCLES.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCircle(c)}
                  className={`min-h-[28px] rounded-full border px-2.5 text-[11px] font-medium cursor-pointer transition-colors ${
                    circle === c
                      ? 'bg-[#2D312E] border-[#2D312E] text-[#F7F5F0]'
                      : 'bg-white border-[#C9D9CE] text-[#466351] hover:bg-[#FAF8F4]'
                  }`}
                >
                  {FRIENDSHIP_CIRCLE_META[c].label}
                </button>
              ))}
            </div>

            <textarea
              rows={2}
              data-testid="friendships-pending-input"
              value={pendingMessage}
              onChange={(e) => setPendingMessage(e.target.value)}
              placeholder="Mensaje pendiente o borrador (ej. preguntar cómo le fue en su viaje)..."
              className="w-full rounded-xl border border-[#C9D9CE] bg-white px-3 py-2 text-xs sm:text-sm text-[#2D312E] placeholder:text-[#8A8F8B] focus:outline-none focus:border-[#6B8E78] resize-none"
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <label className="flex flex-col gap-1 text-[11px] font-medium text-[#2F4A39]">
                <span>Fecha de recordatorio</span>
                <input
                  type="date"
                  data-testid="friendships-reminder-date-input"
                  value={reminderDate}
                  onChange={(e) => setReminderDate(e.target.value)}
                  className="w-full min-h-[36px] rounded-xl border border-[#C9D9CE] bg-white px-3 py-1.5 text-xs text-[#2D312E] focus:outline-none focus:border-[#6B8E78]"
                />
              </label>
              <label className="flex flex-col gap-1 text-[11px] font-medium text-[#2F4A39]">
                <span>Nota del recordatorio</span>
                <input
                  type="text"
                  data-testid="friendships-reminder-note-input"
                  value={reminderNote}
                  onChange={(e) => setReminderNote(e.target.value)}
                  placeholder="Ej. Cumpleaños, invitar un café..."
                  className="w-full min-h-[36px] rounded-xl border border-[#C9D9CE] bg-white px-3 py-1.5 text-xs text-[#2D312E] placeholder:text-[#8A8F8B] focus:outline-none focus:border-[#6B8E78]"
                />
              </label>
            </div>

            <textarea
              rows={2}
              data-testid="friendships-notes-input"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Info útil de la persona (gustos, familia, temas pendientes, cómo se conocieron)..."
              className="w-full rounded-xl border border-[#C9D9CE] bg-white px-3 py-2 text-xs sm:text-sm text-[#2D312E] placeholder:text-[#8A8F8B] focus:outline-none focus:border-[#6B8E78] resize-none"
            />

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  resetAddForm();
                  setFormOpen(false);
                }}
                className="min-h-[36px] rounded-full px-3.5 text-xs font-medium text-[#466351] hover:bg-white/60 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                data-testid="friendships-save-btn"
                className="min-h-[36px] inline-flex items-center gap-1 rounded-full bg-[#6B8E78] hover:bg-[#587864] text-white text-xs font-medium px-4 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Guardar persona</span>
              </button>
            </div>
          </form>
        ) : null}

        {/* Search + filter chips */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
          <div className="relative flex-1 min-w-0">
            <Search
              className="w-3.5 h-3.5 text-[#757C77] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              data-testid="friendships-search-input"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar persona, nota o mensaje..."
              className="w-full min-h-[38px] rounded-full border border-[#E5E1D8] bg-[#FAF8F4] pl-9 pr-3 text-xs sm:text-sm text-[#2D312E] placeholder:text-[#8A8F8B] focus:outline-none focus:border-[#6B8E78]"
            />
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                data-testid={`friendships-filter-${f.id}`}
                aria-pressed={filter === f.id}
                onClick={() => setFilter(f.id)}
                className={`min-h-[34px] rounded-full border px-3 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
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
      </div>

      {/* People list */}
      {visiblePeople.length === 0 ? (
        <div className="bg-white rounded-3xl border border-[#E7E3DA] p-8 text-center space-y-2">
          <p className="text-sm font-medium text-[#2D312E]">
            {state.people.length === 0
              ? 'Todavía no tienes personas registradas.'
              : 'No hay coincidencias con este filtro.'}
          </p>
          <p className="text-xs text-[#656C67]">
            {state.people.length === 0
              ? 'Pulsa «Nueva persona» para guardar a tus amistades, mensajes pendientes o recordatorios.'
              : 'Prueba cambiando de filtro o borrando la búsqueda.'}
          </p>
        </div>
      ) : (
        <ul className="space-y-3" data-testid="friendships-list">
          {visiblePeople.map((person) => {
            const isEditing = editingId === person.id;
            const isDue = Boolean(
              person.reminderDate && person.reminderDate <= todayKey
            );
            const hasPending = person.pendingMessage.trim().length > 0;
            const circleMeta = FRIENDSHIP_CIRCLE_META[person.circle];

            return (
              <li
                key={person.id}
                data-testid={`friendship-card-${person.id}`}
                className={`bg-white rounded-2xl border p-4 shadow-[0_2px_10px_rgba(45,49,46,0.03)] space-y-3 ${
                  isDue
                    ? 'border-[#E4C2B7]'
                    : hasPending
                      ? 'border-[#C9D9CE]'
                      : 'border-[#E7E3DA]'
                }`}
              >
                {isEditing ? (
                  <div className="space-y-2.5">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <input
                        type="text"
                        value={person.name}
                        aria-label="Editar nombre"
                        onChange={(e) =>
                          onUpdatePerson(person.id, { name: e.target.value })
                        }
                        className="w-full min-h-[36px] rounded-xl border border-[#C9D9CE] bg-[#FAF8F4] px-3 text-xs sm:text-sm font-medium text-[#2D312E] focus:outline-none focus:border-[#6B8E78]"
                      />
                      <input
                        type="text"
                        value={person.contact}
                        aria-label="Editar contacto"
                        placeholder="WhatsApp, @usuario o correo"
                        onChange={(e) =>
                          onUpdatePerson(person.id, { contact: e.target.value })
                        }
                        className="w-full min-h-[36px] rounded-xl border border-[#E5E1D8] bg-[#FAF8F4] px-3 text-xs text-[#2D312E] focus:outline-none focus:border-[#6B8E78]"
                      />
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {CIRCLES.map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => onUpdatePerson(person.id, { circle: c })}
                          className={`min-h-[26px] rounded-full border px-2.5 text-[10.5px] font-medium cursor-pointer ${
                            person.circle === c
                              ? 'bg-[#2D312E] border-[#2D312E] text-[#F7F5F0]'
                              : 'bg-white border-[#E5E1D8] text-[#4B514D]'
                          }`}
                        >
                          {FRIENDSHIP_CIRCLE_META[c].label}
                        </button>
                      ))}
                    </div>
                    <textarea
                      rows={2}
                      value={person.pendingMessage}
                      aria-label="Editar mensaje pendiente"
                      placeholder="Mensaje pendiente..."
                      onChange={(e) =>
                        onUpdatePerson(person.id, {
                          pendingMessage: e.target.value,
                        })
                      }
                      className="w-full rounded-xl border border-[#E5E1D8] bg-[#FAF8F4] px-3 py-2 text-xs text-[#2D312E] focus:outline-none focus:border-[#6B8E78] resize-none"
                    />
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <input
                        type="date"
                        value={person.reminderDate}
                        aria-label="Editar fecha de recordatorio"
                        onChange={(e) =>
                          onUpdatePerson(person.id, {
                            reminderDate: e.target.value,
                          })
                        }
                        className="w-full min-h-[34px] rounded-xl border border-[#E5E1D8] bg-[#FAF8F4] px-3 text-xs text-[#2D312E] focus:outline-none focus:border-[#6B8E78]"
                      />
                      <input
                        type="text"
                        value={person.reminderNote}
                        aria-label="Editar nota del recordatorio"
                        placeholder="Nota del recordatorio..."
                        onChange={(e) =>
                          onUpdatePerson(person.id, {
                            reminderNote: e.target.value,
                          })
                        }
                        className="w-full min-h-[34px] rounded-xl border border-[#E5E1D8] bg-[#FAF8F4] px-3 text-xs text-[#2D312E] focus:outline-none focus:border-[#6B8E78]"
                      />
                    </div>
                    <textarea
                      rows={2}
                      value={person.notes}
                      aria-label="Editar notas de la persona"
                      placeholder="Info útil, gustos, contexto..."
                      onChange={(e) =>
                        onUpdatePerson(person.id, { notes: e.target.value })
                      }
                      className="w-full rounded-xl border border-[#E5E1D8] bg-[#FAF8F4] px-3 py-2 text-xs text-[#2D312E] focus:outline-none focus:border-[#6B8E78] resize-none"
                    />
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          onFinalizeEdits();
                          setEditingId(null);
                        }}
                        className="min-h-[34px] inline-flex items-center gap-1 rounded-full bg-[#6B8E78] hover:bg-[#587864] text-white text-xs font-medium px-4 cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Listo</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-sm sm:text-base font-semibold text-[#2D312E]">
                            {person.name}
                          </h3>
                          <span
                            className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-medium ${circleMeta.badgeClass}`}
                          >
                            {circleMeta.label}
                          </span>
                          {isDue ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-[#FAF0EC] border border-[#E4C2B7] px-2 py-0.5 text-[10px] font-semibold text-[#9A422B]">
                              <BellRing className="w-2.5 h-2.5" aria-hidden="true" />
                              <span>Hoy / vencido</span>
                            </span>
                          ) : null}
                        </div>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-[#656C67]">
                          {person.contact ? <span>{person.contact}</span> : null}
                          {person.lastContactDate ? (
                            <span>Último contacto: {person.lastContactDate}</span>
                          ) : (
                            <span>Sin fecha de último contacto</span>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => onToggleImportant(person.id)}
                          aria-pressed={person.important}
                          aria-label={
                            person.important
                              ? `Quitar importante a ${person.name}`
                              : `Marcar importante a ${person.name}`
                          }
                          className={`min-h-[32px] min-w-[32px] flex items-center justify-center rounded-full border cursor-pointer transition-colors ${
                            person.important
                              ? 'border-[#C9D9CE] bg-[#ECF2EE] text-[#2F4A39]'
                              : 'border-[#E5E1D8] bg-white text-[#757C77] hover:text-[#2D312E]'
                          }`}
                        >
                          <Star
                            className="w-3.5 h-3.5"
                            fill={person.important ? 'currentColor' : 'none'}
                            aria-hidden="true"
                          />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(person.id)}
                          aria-label={`Editar a ${person.name}`}
                          className="min-h-[32px] min-w-[32px] flex items-center justify-center rounded-full border border-[#E5E1D8] bg-white text-[#4B514D] hover:bg-[#FAF8F4] cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onRemovePerson(person.id)}
                          aria-label={`Borrar a ${person.name}`}
                          className="min-h-[32px] min-w-[32px] flex items-center justify-center rounded-full border border-[#E5E1D8] bg-white text-[#757C77] hover:text-[#9A422B] hover:bg-[#FAF0EC] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>

                    {hasPending ? (
                      <div className="rounded-xl bg-[#ECF2EE] border border-[#C9D9CE] px-3 py-2 flex flex-wrap items-start justify-between gap-2">
                        <div className="flex items-start gap-2 min-w-0 flex-1">
                          <MessageSquare
                            className="w-3.5 h-3.5 text-[#2F4A39] mt-0.5 shrink-0"
                            aria-hidden="true"
                          />
                          <p className="text-xs text-[#2F4A39] leading-snug break-words">
                            <span className="font-semibold">Pendiente: </span>
                            {person.pendingMessage}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => onClearPendingMessage(person.id)}
                          className="min-h-[26px] inline-flex items-center gap-1 rounded-full bg-white border border-[#C9D9CE] hover:bg-[#DFEBE3] px-2.5 text-[10.5px] font-medium text-[#2F4A39] cursor-pointer shrink-0 whitespace-nowrap"
                        >
                          <Check className="w-3 h-3" aria-hidden="true" />
                          <span>Enviado</span>
                        </button>
                      </div>
                    ) : null}

                    {person.reminderDate || person.reminderNote ? (
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#4B514D]">
                        <BellRing
                          className={`w-3.5 h-3.5 shrink-0 ${
                            isDue ? 'text-[#9A422B]' : 'text-[#587864]'
                          }`}
                          aria-hidden="true"
                        />
                        {person.reminderDate ? (
                          <span className="font-mono font-medium">
                            {person.reminderDate}
                          </span>
                        ) : null}
                        {person.reminderNote ? (
                          <span>· {person.reminderNote}</span>
                        ) : null}
                      </div>
                    ) : null}

                    {person.notes ? (
                      <p className="text-xs text-[#4B514D] leading-relaxed bg-[#FAF8F4] border border-[#EDE9DF] rounded-xl px-3 py-2 break-words">
                        {person.notes}
                      </p>
                    ) : null}

                    <div className="flex flex-wrap items-center gap-2 pt-0.5">
                      <button
                        type="button"
                        onClick={() => onMarkContactedToday(person.id)}
                        className="min-h-[30px] inline-flex items-center gap-1 rounded-full border border-[#E5E1D8] bg-[#FAF8F4] hover:bg-[#EFECE4] px-3 text-[11px] font-medium text-[#2D312E] cursor-pointer"
                      >
                        <Check className="w-3 h-3 text-[#587864]" aria-hidden="true" />
                        <span>
                          {person.lastContactDate === todayKey
                            ? 'Contactado hoy'
                            : 'Marcar contactado hoy'}
                        </span>
                      </button>
                    </div>
                  </>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
