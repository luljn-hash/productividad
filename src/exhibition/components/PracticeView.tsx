import { useState } from 'react';
import { BookOpen, Check, Plus, Trash2, ExternalLink } from 'lucide-react';
import type {
  HabitArea,
  HabitFrequency,
  HabitItem,
  ReadingCategory,
  ReadingItem,
  ReadingStatus,
  TaskItem,
} from '../types';
import { getDayShort, getRecentDatesISO, todayISO } from '../dates';
import { computeHabitStreak } from '../schedule';

interface PracticeViewProps {
  habits: HabitItem[];
  readings: ReadingItem[];
  tasks: TaskItem[];
  onToggleHabitDate: (habitId: string, dateISO: string) => void;
  onAddHabit: (habit: HabitItem) => void;
  onDeleteHabit: (habit: HabitItem) => void;
  onAddReading: (reading: ReadingItem) => void;
  onUpdateReading: (reading: ReadingItem) => void;
  onDeleteReading: (reading: ReadingItem) => void;
}

const HABIT_AREAS: HabitArea[] = [
  'Estudio',
  'Investigación',
  'Pedagogía',
  'Documentación',
  'Bienestar',
];

const READING_CATS: ReadingCategory[] = [
  'Teoría del arte',
  'Pedagogía',
  'Referencia técnica',
  'Catálogo',
  'Ensayo',
];

const READING_STATUS_LABEL: Record<ReadingStatus, string> = {
  por_leer: 'Por leer',
  leyendo: 'Leyendo',
  leida: 'Leída',
};

export function PracticeView({
  habits,
  readings,
  tasks,
  onToggleHabitDate,
  onAddHabit,
  onDeleteHabit,
  onAddReading,
  onUpdateReading,
  onDeleteReading,
}: PracticeViewProps) {
  const [subTab, setSubTab] = useState<'habitos' | 'lecturas'>('habitos');
  const today = todayISO();
  const recentDates = getRecentDatesISO(10, today);

  // New habit form
  const [habitTitle, setHabitTitle] = useState('');
  const [habitArea, setHabitArea] = useState<HabitArea>('Estudio');
  const [habitFreq, setHabitFreq] = useState<HabitFrequency>('diario');
  const [habitNotes, setHabitNotes] = useState('');
  const [showHabitForm, setShowHabitForm] = useState(false);

  // New reading form
  const [readingFilter, setReadingFilter] = useState<ReadingStatus | 'todas'>('todas');
  const [showReadingForm, setShowReadingForm] = useState(false);
  const [rTitle, setRTitle] = useState('');
  const [rAuthor, setRAuthor] = useState('');
  const [rCat, setRCat] = useState<ReadingCategory>('Teoría del arte');
  const [rPages, setRPages] = useState(180);
  const [rLinkedTask, setRLinkedTask] = useState('');
  const [rNote, setRNote] = useState('');

  const handleCreateHabit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!habitTitle.trim()) return;
    onAddHabit({
      id: `h-${Date.now()}`,
      title: habitTitle.trim(),
      area: habitArea,
      frequency: habitFreq,
      targetPerWeek: habitFreq === 'diario' ? 7 : habitFreq === '3x semana' ? 3 : 1,
      completedDates: [],
      notes: habitNotes.trim(),
      updatedAt: new Date().toISOString(),
    });
    setHabitTitle('');
    setHabitNotes('');
    setShowHabitForm(false);
  };

  const handleCreateReading = (e: React.FormEvent) => {
    e.preventDefault();
    if (!rTitle.trim()) return;
    onAddReading({
      id: `r-${Date.now()}`,
      title: rTitle.trim(),
      author: rAuthor.trim() || 'Autor por definir',
      category: rCat,
      status: 'por_leer',
      pagesTotal: Math.max(0, Number(rPages) || 0),
      pagesRead: 0,
      linkedTaskId: rLinkedTask || null,
      keyQuote: '',
      quickNote: rNote.trim(),
      url: '',
      updatedAt: new Date().toISOString(),
    });
    setRTitle('');
    setRAuthor('');
    setRLinkedTask('');
    setRNote('');
    setShowReadingForm(false);
  };

  const filteredReadings =
    readingFilter === 'todas' ? readings : readings.filter((r) => r.status === readingFilter);

  const taskTitleMap = new Map(tasks.map((t) => [t.id, t.title]));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div
          className="inline-flex rounded-md border border-[#E4E4E0] bg-white p-1 dark:border-[#2A2F36] dark:bg-[#171A1F]"
          role="tablist"
          aria-label="Secciones de práctica"
        >
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'habitos'}
            onClick={() => setSubTab('habitos')}
            className={`whitespace-nowrap rounded px-4 py-1.5 text-sm font-medium transition-colors ${
              subTab === 'habitos'
                ? 'bg-[#1D3E78] text-white'
                : 'text-[#464642] hover:bg-[#F5F5F3] dark:text-[#C8C8C0] dark:hover:bg-[#1E232B]'
            }`}
          >
            Hábitos ({habits.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'lecturas'}
            onClick={() => setSubTab('lecturas')}
            className={`whitespace-nowrap rounded px-4 py-1.5 text-sm font-medium transition-colors ${
              subTab === 'lecturas'
                ? 'bg-[#1D3E78] text-white'
                : 'text-[#464642] hover:bg-[#F5F5F3] dark:text-[#C8C8C0] dark:hover:bg-[#1E232B]'
            }`}
          >
            Lecturas ({readings.length})
          </button>
        </div>

        <button
          type="button"
          onClick={() =>
            subTab === 'habitos'
              ? setShowHabitForm((v) => !v)
              : setShowReadingForm((v) => !v)
          }
          className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md bg-[#1D3E78] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#16305E]"
        >
          <Plus className="h-4 w-4" />
          <span>{subTab === 'habitos' ? 'Nuevo hábito' : 'Nueva lectura'}</span>
        </button>
      </div>

      {subTab === 'habitos' ? (
        <section className="space-y-5">
          {showHabitForm && (
            <form
              onSubmit={handleCreateHabit}
              className="grid grid-cols-1 gap-4 rounded-lg border border-[#E4E4E0] bg-white p-5 dark:border-[#2A2F36] dark:bg-[#171A1F] sm:grid-cols-12"
            >
              <div className="sm:col-span-5">
                <label htmlFor="habit-title" className="block text-xs font-medium text-[#62625C] dark:text-[#9B9E96]">
                  Rutina o hábito
                </label>
                <input
                  id="habit-title"
                  type="text"
                  required
                  value={habitTitle}
                  onChange={(e) => setHabitTitle(e.target.value)}
                  placeholder="Ej. Escribir bitácora de taller (15 min)"
                  className="mt-1 w-full rounded-md border border-[#E4E4E0] bg-white px-3 py-2 text-sm text-[#141413] placeholder:text-[#8E8E87] focus:border-[#1D3E78] focus:outline-none dark:border-[#2A2F36] dark:bg-[#0F1114] dark:text-[#F0F0EC] dark:placeholder:text-[#6E737B] dark:focus:border-[#5E93F0]"
                />
              </div>
              <div className="sm:col-span-3">
                <label htmlFor="habit-area" className="block text-xs font-medium text-[#62625C] dark:text-[#9B9E96]">
                  Área
                </label>
                <select
                  id="habit-area"
                  value={habitArea}
                  onChange={(e) => setHabitArea(e.target.value as HabitArea)}
                  className="mt-1 w-full rounded-md border border-[#E4E4E0] bg-white px-3 py-2 text-sm text-[#141413] focus:border-[#1D3E78] focus:outline-none dark:border-[#2A2F36] dark:bg-[#0F1114] dark:text-[#F0F0EC] dark:focus:border-[#5E93F0]"
                >
                  {HABIT_AREAS.map((a) => (
                    <option key={a} value={a}>
                      {a}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="habit-freq" className="block text-xs font-medium text-[#62625C] dark:text-[#9B9E96]">
                  Frecuencia
                </label>
                <select
                  id="habit-freq"
                  value={habitFreq}
                  onChange={(e) => setHabitFreq(e.target.value as HabitFrequency)}
                  className="mt-1 w-full rounded-md border border-[#E4E4E0] bg-white px-3 py-2 text-sm text-[#141413] focus:border-[#1D3E78] focus:outline-none dark:border-[#2A2F36] dark:bg-[#0F1114] dark:text-[#F0F0EC] dark:focus:border-[#5E93F0]"
                >
                  <option value="diario">Diario</option>
                  <option value="3x semana">3x semana</option>
                  <option value="semanal">Semanal</option>
                </select>
              </div>
              <div className="flex items-end sm:col-span-2">
                <button
                  type="submit"
                  className="w-full rounded-md bg-[#1D3E78] px-3 py-2 text-sm font-medium text-white hover:bg-[#16305E]"
                >
                  Guardar
                </button>
              </div>
              <div className="sm:col-span-12">
                <input
                  type="text"
                  value={habitNotes}
                  onChange={(e) => setHabitNotes(e.target.value)}
                  placeholder="Nota breve opcional (momento del día, disparador sencillo…)"
                  className="w-full rounded-md border border-[#E4E4E0] bg-white px-3 py-1.5 text-xs text-[#141413] placeholder:text-[#8E8E87] focus:border-[#1D3E78] focus:outline-none dark:border-[#2A2F36] dark:bg-[#0F1114] dark:text-[#F0F0EC] dark:placeholder:text-[#6E737B] dark:focus:border-[#5E93F0]"
                />
              </div>
            </form>
          )}

          <div className="overflow-hidden rounded-lg border border-[#E4E4E0] bg-white dark:border-[#2A2F36] dark:bg-[#171A1F]">
            {habits.length === 0 ? (
              <div className="px-6 py-12 text-center">
                <p className="text-sm font-medium text-[#141413] dark:text-[#F0F0EC]">Aún no hay hábitos registrados.</p>
                <p className="mt-1 text-xs text-[#62625C] dark:text-[#9B9E96]">
                  Crea rutinas pequeñas de estudio, lectura o registro fotográfico para sostener el año.
                </p>
              </div>
            ) : (
              <div className="studio-scroll overflow-x-auto">
                <table className="w-full min-w-[720px] border-collapse text-left">
                  <thead>
                    <tr className="border-b border-[#E4E4E0] bg-[#FAFAFA] text-[11px] font-medium text-[#62625C] dark:border-[#2A2F36] dark:bg-[#1C2026] dark:text-[#9B9E96]">
                      <th className="px-5 py-3">Hábito</th>
                      <th className="px-3 py-3 text-right">Racha</th>
                      {recentDates.map((d) => (
                        <th key={d} className="px-1.5 py-3 text-center font-mono tabular-nums">
                          <span className="block text-[10px] uppercase">{getDayShort(d)}</span>
                          <span className={d === today ? 'font-semibold text-[#1D3E78] dark:text-[#8AB4F8]' : ''}>
                            {Number(d.slice(8, 10))}
                          </span>
                        </th>
                      ))}
                      <th className="w-12 px-3 py-3" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E4E4E0] dark:divide-[#2A2F36]">
                    {habits.map((habit) => {
                      const doneSet = new Set(habit.completedDates);
                      const streak = computeHabitStreak(habit, today);
                      return (
                        <tr key={habit.id} className="hover:bg-[#FAFAFA]/70 dark:hover:bg-[#1E232B]">
                          <td className="px-5 py-3.5">
                            <p className="text-sm font-medium text-[#141413] dark:text-[#F0F0EC]">{habit.title}</p>
                            <p className="text-xs text-[#62625C] dark:text-[#9B9E96]">
                              {habit.area} · {habit.frequency}
                              {habit.notes ? ` · ${habit.notes}` : ''}
                            </p>
                          </td>
                          <td className="px-3 py-3.5 text-right font-mono text-xs text-[#141413] dark:text-[#F0F0EC] tabular-nums">
                            {streak} d
                          </td>
                          {recentDates.map((d) => {
                            const checked = doneSet.has(d);
                            return (
                              <td key={d} className="px-1.5 py-3.5 text-center">
                                <button
                                  type="button"
                                  onClick={() => onToggleHabitDate(habit.id, d)}
                                  aria-label={`${checked ? 'Desmarcar' : 'Marcar'} "${habit.title}" el ${d}`}
                                  aria-pressed={checked}
                                  className={`mx-auto flex h-7 w-7 items-center justify-center rounded border transition-colors focus-visible:outline-2 focus-visible:outline-[#1D3E78] ${
                                    checked
                                      ? 'border-[#165B3F] bg-[#165B3F] text-white dark:border-[#2C8A61] dark:bg-[#1F7550]'
                                      : d === today
                                      ? 'border-[#1D3E78]/60 bg-white hover:bg-[#EEF2F8] dark:border-[#5E93F0]/60 dark:bg-[#0F1114] dark:hover:bg-[#1E2A3D]'
                                      : 'border-[#E4E4E0] bg-white hover:bg-[#F5F5F3] dark:border-[#2A2F36] dark:bg-[#0F1114] dark:hover:bg-[#1E232B]'
                                  }`}
                                >
                                  {checked && <Check className="h-3.5 w-3.5" />}
                                </button>
                              </td>
                            );
                          })}
                          <td className="px-3 py-3.5 text-right">
                            <button
                              type="button"
                              onClick={() => onDeleteHabit(habit)}
                              aria-label={`Eliminar hábito "${habit.title}"`}
                              className="rounded p-1.5 text-[#62625C] transition-colors hover:bg-[#FAEEEE] hover:text-[#9E2A2B] dark:text-[#9B9E96] dark:hover:bg-[#3A1E20] dark:hover:text-[#F07178]"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>
      ) : (
        <section className="space-y-5">
          {showReadingForm && (
            <form
              onSubmit={handleCreateReading}
              className="grid grid-cols-1 gap-4 rounded-lg border border-[#E4E4E0] bg-white p-5 dark:border-[#2A2F36] dark:bg-[#171A1F] sm:grid-cols-12"
            >
              <div className="sm:col-span-5">
                <label htmlFor="read-title" className="block text-xs font-medium text-[#62625C] dark:text-[#9B9E96]">
                  Título del libro, ensayo o catálogo
                </label>
                <input
                  id="read-title"
                  type="text"
                  required
                  value={rTitle}
                  onChange={(e) => setRTitle(e.target.value)}
                  className="mt-1 w-full rounded-md border border-[#E4E4E0] bg-white px-3 py-2 text-sm text-[#141413] focus:border-[#1D3E78] focus:outline-none dark:border-[#2A2F36] dark:bg-[#0F1114] dark:text-[#F0F0EC] dark:focus:border-[#5E93F0]"
                />
              </div>
              <div className="sm:col-span-4">
                <label htmlFor="read-author" className="block text-xs font-medium text-[#62625C] dark:text-[#9B9E96]">
                  Autor/a
                </label>
                <input
                  id="read-author"
                  type="text"
                  value={rAuthor}
                  onChange={(e) => setRAuthor(e.target.value)}
                  className="mt-1 w-full rounded-md border border-[#E4E4E0] bg-white px-3 py-2 text-sm text-[#141413] focus:border-[#1D3E78] focus:outline-none dark:border-[#2A2F36] dark:bg-[#0F1114] dark:text-[#F0F0EC] dark:focus:border-[#5E93F0]"
                />
              </div>
              <div className="sm:col-span-3">
                <label htmlFor="read-cat" className="block text-xs font-medium text-[#62625C] dark:text-[#9B9E96]">
                  Categoría
                </label>
                <select
                  id="read-cat"
                  value={rCat}
                  onChange={(e) => setRCat(e.target.value as ReadingCategory)}
                  className="mt-1 w-full rounded-md border border-[#E4E4E0] bg-white px-3 py-2 text-sm text-[#141413] focus:border-[#1D3E78] focus:outline-none dark:border-[#2A2F36] dark:bg-[#0F1114] dark:text-[#F0F0EC] dark:focus:border-[#5E93F0]"
                >
                  {READING_CATS.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="read-pages" className="block text-xs font-medium text-[#62625C] dark:text-[#9B9E96]">
                  Páginas
                </label>
                <input
                  id="read-pages"
                  type="number"
                  min={0}
                  value={rPages}
                  onChange={(e) => setRPages(Number(e.target.value))}
                  className="mt-1 w-full rounded-md border border-[#E4E4E0] bg-white px-3 py-2 font-mono text-sm text-[#141413] tabular-nums focus:border-[#1D3E78] focus:outline-none dark:border-[#2A2F36] dark:bg-[#0F1114] dark:text-[#F0F0EC] dark:focus:border-[#5E93F0]"
                />
              </div>
              <div className="sm:col-span-4">
                <label htmlFor="read-task" className="block text-xs font-medium text-[#62625C] dark:text-[#9B9E96]">
                  Vincular a objetivo del proyecto
                </label>
                <select
                  id="read-task"
                  value={rLinkedTask}
                  onChange={(e) => setRLinkedTask(e.target.value)}
                  className="mt-1 w-full rounded-md border border-[#E4E4E0] bg-white px-3 py-2 text-sm text-[#141413] focus:border-[#1D3E78] focus:outline-none dark:border-[#2A2F36] dark:bg-[#0F1114] dark:text-[#F0F0EC] dark:focus:border-[#5E93F0]"
                >
                  <option value="">Sin vínculo específico</option>
                  {tasks.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.title}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-4">
                <label htmlFor="read-note" className="block text-xs font-medium text-[#62625C] dark:text-[#9B9E96]">
                  Nota breve
                </label>
                <input
                  id="read-note"
                  type="text"
                  value={rNote}
                  onChange={(e) => setRNote(e.target.value)}
                  placeholder="Capítulos prioritarios o pregunta guía"
                  className="mt-1 w-full rounded-md border border-[#E4E4E0] bg-white px-3 py-2 text-sm text-[#141413] placeholder:text-[#8E8E87] focus:border-[#1D3E78] focus:outline-none dark:border-[#2A2F36] dark:bg-[#0F1114] dark:text-[#F0F0EC] dark:placeholder:text-[#6E737B] dark:focus:border-[#5E93F0]"
                />
              </div>
              <div className="flex items-end sm:col-span-2">
                <button
                  type="submit"
                  className="w-full rounded-md bg-[#1D3E78] px-3 py-2 text-sm font-medium text-white hover:bg-[#16305E]"
                >
                  Agregar
                </button>
              </div>
            </form>
          )}

          <div className="flex flex-wrap items-center gap-2 text-xs">
            {(['todas', 'por_leer', 'leyendo', 'leida'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setReadingFilter(st)}
                className={`rounded-md border px-3 py-1.5 font-medium transition-colors ${
                  readingFilter === st
                    ? 'border-[#141413] bg-[#141413] text-white dark:border-[#F0F0EC] dark:bg-[#F0F0EC] dark:text-[#0F1114]'
                    : 'border-[#E4E4E0] bg-white text-[#464642] hover:bg-[#F5F5F3] dark:border-[#2A2F36] dark:bg-[#171A1F] dark:text-[#C8C8C0] dark:hover:bg-[#1E232B]'
                }`}
              >
                {st === 'todas' ? 'Todas' : READING_STATUS_LABEL[st]}
              </button>
            ))}
          </div>

          {filteredReadings.length === 0 ? (
            <div className="rounded-lg border border-[#E4E4E0] bg-white px-6 py-12 text-center dark:border-[#2A2F36] dark:bg-[#171A1F]">
              <BookOpen className="mx-auto h-6 w-6 text-[#62625C] dark:text-[#9B9E96]" />
              <p className="mt-2 text-sm font-medium text-[#141413] dark:text-[#F0F0EC]">
                No hay lecturas en esta categoría.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {filteredReadings.map((book) => {
                const pct =
                  book.pagesTotal > 0
                    ? Math.min(100, Math.round((book.pagesRead / book.pagesTotal) * 100))
                    : 0;
                const linkedTitle = book.linkedTaskId
                  ? taskTitleMap.get(book.linkedTaskId)
                  : null;
                return (
                  <article
                    key={book.id}
                    className="flex flex-col rounded-lg border border-[#E4E4E0] bg-white p-5 dark:border-[#2A2F36] dark:bg-[#171A1F]"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <p className="text-[11px] text-[#62625C] dark:text-[#9B9E96]">
                          {book.category} · {READING_STATUS_LABEL[book.status]}
                        </p>
                        <h3 className="mt-1 font-serif text-lg font-semibold text-[#141413] dark:text-[#F0F0EC]">
                          {book.title}
                        </h3>
                        <p className="text-xs text-[#464642] dark:text-[#C8C8C0]">{book.author}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onDeleteReading(book)}
                        aria-label={`Eliminar lectura "${book.title}"`}
                        className="rounded p-1.5 text-[#62625C] hover:bg-[#FAEEEE] hover:text-[#9E2A2B] dark:text-[#9B9E96] dark:hover:bg-[#3A1E20] dark:hover:text-[#F07178]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>

                    {book.keyQuote && (
                      <blockquote className="mt-3 border-y border-[#E4E4E0] py-2 font-serif text-xs italic text-[#464642] dark:border-[#2A2F36] dark:text-[#C8C8C0]">
                        “{book.keyQuote}”
                      </blockquote>
                    )}

                    {book.quickNote && (
                      <p className="mt-2.5 text-xs leading-relaxed text-[#62625C] dark:text-[#9B9E96]">
                        {book.quickNote}
                      </p>
                    )}

                    {linkedTitle && (
                      <p className="mt-2 text-xs text-[#1D3E78] dark:text-[#8AB4F8]">
                        Vinculada a: {linkedTitle}
                      </p>
                    )}

                    <div className="mt-auto pt-4">
                      <div className="flex items-center justify-between text-xs text-[#62625C] dark:text-[#9B9E96] tabular-nums">
                        <span>
                          {book.pagesRead} / {book.pagesTotal || '—'} pág.
                        </span>
                        <span>{pct}%</span>
                      </div>
                      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-[#EFEFEB] dark:bg-[#2A2F36]">
                        <div
                          className="h-full rounded-full bg-[#1D3E78] transition-all dark:bg-[#5E93F0]"
                          style={{ width: `${pct}%` }}
                        />
                      </div>

                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          <select
                            aria-label={`Estado de "${book.title}"`}
                            value={book.status}
                            onChange={(e) => {
                              const nextStatus = e.target.value as ReadingStatus;
                              onUpdateReading({
                                ...book,
                                status: nextStatus,
                                pagesRead:
                                  nextStatus === 'leida' && book.pagesTotal > 0
                                    ? book.pagesTotal
                                    : book.pagesRead,
                                updatedAt: new Date().toISOString(),
                              });
                            }}
                            className="rounded border border-[#E4E4E0] bg-white px-2 py-1 text-xs text-[#141413] dark:border-[#2A2F36] dark:bg-[#0F1114] dark:text-[#F0F0EC]"
                          >
                            <option value="por_leer">Por leer</option>
                            <option value="leyendo">Leyendo</option>
                            <option value="leida">Leída</option>
                          </select>

                          <button
                            type="button"
                            onClick={() => {
                              const nextPages = Math.min(
                                book.pagesTotal || book.pagesRead + 20,
                                book.pagesRead + 20
                              );
                              onUpdateReading({
                                ...book,
                                pagesRead: nextPages,
                                status:
                                  book.pagesTotal > 0 && nextPages >= book.pagesTotal
                                    ? 'leida'
                                    : 'leyendo',
                                updatedAt: new Date().toISOString(),
                              });
                            }}
                            className="rounded border border-[#E4E4E0] bg-white px-2.5 py-1 font-mono text-[11px] text-[#464642] hover:border-[#1D3E78] hover:text-[#1D3E78] dark:border-[#2A2F36] dark:bg-[#1C2026] dark:text-[#C8C8C0] dark:hover:border-[#5E93F0] dark:hover:text-[#8AB4F8]"
                          >
                            +20 pág.
                          </button>
                        </div>

                        {book.url && (
                          <a
                            href={book.url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-xs text-[#1D3E78] hover:underline dark:text-[#8AB4F8]"
                          >
                            <span>Fuente</span>
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
