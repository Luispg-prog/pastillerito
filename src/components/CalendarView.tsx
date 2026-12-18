import React, {useMemo, useState} from 'react';
import {
  Calendar as CalendarIcon,
  Check,
  ChevronLeft,
  ChevronRight,
  MapPin,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import {CalendarEvent, CalendarEventCategory, ClinicalEntry, Profile} from '../types';
import {getTodayIsoDate} from '../utils/storage';

interface CalendarViewProps {
  profile: Profile;
  events: CalendarEvent[];
  clinicalEntries: ClinicalEntry[];
  onAddEvent: (ev: Omit<CalendarEvent, 'id' | 'profileId'>) => void;
  onToggleEvent: (id: string) => void;
  onDeleteEvent: (id: string) => void;
}

const MONTH_NAMES = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
];

const WEEKDAYS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];

const CATEGORY_LABELS: Record<CalendarEventCategory, string> = {
  cita: 'Turno médico',
  estudio: 'Estudio',
  renovacion: 'Renovar receta',
  control: 'Control',
};

export const CalendarView: React.FC<CalendarViewProps> = ({
  profile,
  events,
  clinicalEntries,
  onAddEvent,
  onToggleEvent,
  onDeleteEvent,
}) => {
  const today = getTodayIsoDate();
  const [viewDate, setViewDate] = useState(() => {
    const now = new Date();
    return {year: now.getFullYear(), month: now.getMonth()};
  });
  const [selectedDate, setSelectedDate] = useState(today);
  const [showModal, setShowModal] = useState(false);

  const [title, setTitle] = useState('');
  const [time, setTime] = useState('09:00');
  const [category, setCategory] = useState<CalendarEventCategory>('cita');
  const [location, setLocation] = useState('');
  const [notes, setNotes] = useState('');

  const daysGrid = useMemo(() => {
    const firstDay = new Date(viewDate.year, viewDate.month, 1);
    const startOffset = (firstDay.getDay() + 6) % 7; // Monday = 0
    const daysInMonth = new Date(viewDate.year, viewDate.month + 1, 0).getDate();

    const cells: {iso: string | null; day: number | null}[] = [];
    for (let i = 0; i < startOffset; i++) {
      cells.push({iso: null, day: null});
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const mStr = String(viewDate.month + 1).padStart(2, '0');
      const dStr = String(d).padStart(2, '0');
      cells.push({iso: `${viewDate.year}-${mStr}-${dStr}`, day: d});
    }
    return cells;
  }, [viewDate]);

  const eventsByDate = useMemo(() => {
    const map = new Map<string, {events: CalendarEvent[]; entries: ClinicalEntry[]}>();
    for (const ev of events) {
      const current = map.get(ev.date) ?? {events: [], entries: []};
      current.events.push(ev);
      map.set(ev.date, current);
    }
    for (const entry of clinicalEntries) {
      const current = map.get(entry.date) ?? {events: [], entries: []};
      current.entries.push(entry);
      map.set(entry.date, current);
    }
    return map;
  }, [events, clinicalEntries]);

  const selectedItems = eventsByDate.get(selectedDate) ?? {events: [], entries: []};

  const changeMonth = (delta: number) => {
    setViewDate((prev) => {
      const next = new Date(prev.year, prev.month + delta, 1);
      return {year: next.getFullYear(), month: next.getMonth()};
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onAddEvent({
      date: selectedDate,
      time,
      title: title.trim(),
      category,
      location: location.trim(),
      notes: notes.trim(),
      completed: false,
    });
    setTitle('');
    setLocation('');
    setNotes('');
    setShowModal(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Almanaque Médico
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Turnos, estudios programados, renovaciones y registros clínicos de {profile.name}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowModal(true)}
          className="inline-flex h-11 items-center gap-2 rounded-xl bg-blue-600 px-4 text-sm font-semibold text-white hover:bg-blue-700 whitespace-nowrap"
        >
          <Plus className="h-4 w-4" />
          Agendar evento
        </button>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Month Grid */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              {MONTH_NAMES[viewDate.month]} {viewDate.year}
            </h2>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => changeMonth(-1)}
                aria-label="Mes anterior"
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-blue-200 bg-blue-50/70 text-blue-700 hover:bg-blue-100/80 dark:border-blue-800/70 dark:bg-blue-950/40 dark:text-blue-300 dark:hover:bg-blue-900/50"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  const now = new Date();
                  setViewDate({year: now.getFullYear(), month: now.getMonth()});
                  setSelectedDate(today);
                }}
                className="h-9 rounded-lg border border-blue-200 bg-blue-50/70 px-3 text-xs font-semibold text-blue-700 hover:bg-blue-100/80 dark:border-blue-800/70 dark:bg-blue-950/40 dark:text-blue-300 dark:hover:bg-blue-900/50"
              >
                Hoy
              </button>
              <button
                type="button"
                onClick={() => changeMonth(1)}
                aria-label="Mes siguiente"
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-blue-200 bg-blue-50/70 text-blue-700 hover:bg-blue-100/80 dark:border-blue-800/70 dark:bg-blue-950/40 dark:text-blue-300 dark:hover:bg-blue-900/50"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center text-xs font-semibold text-slate-500 dark:text-slate-400">
            {WEEKDAYS.map((wd) => (
              <div key={wd} className="py-2">
                {wd}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1.5">
            {daysGrid.map((cell, idx) => {
              if (!cell.iso || !cell.day) {
                return <div key={`empty_${idx}`} className="h-14 sm:h-16" />;
              }
              const dayData = eventsByDate.get(cell.iso);
              const evCount = dayData?.events.length ?? 0;
              const entryCount = dayData?.entries.length ?? 0;
              const isSelected = cell.iso === selectedDate;
              const isToday = cell.iso === today;

              return (
                <button
                  key={cell.iso}
                  type="button"
                  onClick={() => setSelectedDate(cell.iso!)}
                  className={`flex h-14 sm:h-16 flex-col items-start justify-between rounded-xl border p-2 text-left transition-colors ${
                    isSelected
                      ? 'border-blue-600 bg-blue-50/70 dark:border-blue-500 dark:bg-blue-950/40'
                      : isToday
                        ? 'border-slate-400 bg-slate-50 dark:border-slate-600 dark:bg-slate-800/60'
                        : 'border-slate-200 bg-white hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:hover:bg-slate-800/40'
                  }`}
                >
                  <span
                    className={`font-mono text-xs font-bold tabular-nums ${
                      isSelected
                        ? 'text-blue-700 dark:text-blue-300'
                        : 'text-slate-800 dark:text-slate-200'
                    }`}
                  >
                    {cell.day}
                  </span>
                  {(evCount > 0 || entryCount > 0) && (
                    <span className="truncate font-mono text-[10px] font-semibold tabular-nums text-blue-600 dark:text-blue-400">
                      {evCount > 0 ? `${evCount} ev.` : ''}
                      {evCount > 0 && entryCount > 0 ? ' · ' : ''}
                      {entryCount > 0 ? `${entryCount} hc` : ''}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Selected Date Agenda */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between border-b border-slate-200 pb-3 dark:border-slate-800">
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Agenda del día</p>
              <h3 className="font-mono text-base font-bold tabular-nums text-slate-900 dark:text-slate-100">
                {selectedDate}
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setShowModal(true)}
              className="inline-flex h-9 items-center gap-1 rounded-lg border border-blue-200 bg-blue-50/70 px-2.5 text-xs font-semibold text-blue-700 hover:bg-blue-100/80 dark:border-blue-800/70 dark:bg-blue-950/40 dark:text-blue-300 dark:hover:bg-blue-900/50"
            >
              <Plus className="h-3.5 w-3.5" />
              Agregar
            </button>
          </div>

          <div className="mt-4 space-y-3">
            {selectedItems.events.length === 0 && selectedItems.entries.length === 0 ? (
              <div className="py-8 text-center">
                <CalendarIcon className="mx-auto h-8 w-8 text-slate-300 dark:text-slate-600" />
                <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                  No hay eventos ni entradas clínicas en esta fecha.
                </p>
              </div>
            ) : (
              <>
                {selectedItems.events.map((ev) => (
                  <div
                    key={ev.id}
                    className="rounded-xl border border-slate-200 p-3 dark:border-slate-800"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                          <span className="font-mono font-semibold tabular-nums">{ev.time}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-semibold text-blue-600 dark:text-blue-400">
                            {CATEGORY_LABELS[ev.category]}
                          </span>
                        </div>
                        <p
                          className={`mt-1 text-sm font-semibold ${
                            ev.completed
                              ? 'line-through text-slate-400'
                              : 'text-slate-900 dark:text-slate-100'
                          }`}
                        >
                          {ev.title}
                        </p>
                        {ev.location && (
                          <p className="mt-1 flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
                            <MapPin className="h-3 w-3 shrink-0" />
                            <span>{ev.location}</span>
                          </p>
                        )}
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onToggleEvent(ev.id)}
                          title={ev.completed ? 'Marcar pendiente' : 'Marcar completado'}
                          className={`flex h-8 w-8 items-center justify-center rounded-lg border ${
                            ev.completed
                              ? 'border-emerald-600 bg-emerald-600 text-white'
                              : 'border-slate-200 text-slate-500 hover:bg-slate-50 dark:border-slate-700'
                          }`}
                        >
                          <Check className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteEvent(ev.id)}
                          aria-label={`Eliminar ${ev.title}`}
                          className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-400 hover:text-red-600 dark:border-slate-700"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}

                {selectedItems.entries.map((entry) => (
                  <div
                    key={entry.id}
                    className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-950/60"
                  >
                    <p className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                      Entrada de Historia Clínica
                    </p>
                    <p className="mt-0.5 text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {entry.title}
                    </p>
                    {entry.attachments.length > 0 && (
                      <p className="mt-1 font-mono text-[11px] text-slate-500 dark:text-slate-400">
                        {entry.attachments.length} archivo(s) adjunto(s)
                      </p>
                    )}
                  </div>
                ))}
              </>
            )}
          </div>
        </div>
      </div>

      {/* Add Event Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/70 sm:p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-t-3xl sm:rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3 dark:border-slate-800">
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Agendar evento ({selectedDate})
              </h3>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Título *
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Ej: Consulta clínica / Análisis de sangre"
                  className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Hora
                  </label>
                  <input
                    type="time"
                    value={time}
                    onChange={(e) => setTime(e.target.value)}
                    className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 font-mono text-sm dark:border-slate-700 dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Categoría
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as CalendarEventCategory)}
                    className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-800"
                  >
                    <option value="cita">Turno médico</option>
                    <option value="estudio">Estudio</option>
                    <option value="renovacion">Renovar receta</option>
                    <option value="control">Control</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Lugar / Centro
                </label>
                <input
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="h-10 rounded-xl border border-slate-200 px-4 text-sm font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-300"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="h-10 rounded-xl bg-blue-600 px-5 text-sm font-semibold text-white hover:bg-blue-700"
                >
                  Guardar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
