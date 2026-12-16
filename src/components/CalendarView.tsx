import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BellRing,
  Check,
  ChevronLeft,
  ChevronRight,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import {
  CalendarEventType,
  MedicalEvent,
  Medication,
} from '../types/medicontrol';
import {
  addDaysISO,
  formatShortDate,
  generateId,
  getTodayISO,
} from '../utils/storage';

const EVENT_TYPES: CalendarEventType[] = [
  'Turno Médico',
  'Renovación Receta',
  'Estudio Clínico',
  'Vacuna',
  'Recordatorio',
];

const WEEKDAYS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
const MONTHS = [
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

interface CalendarViewProps {
  profileId: string;
  events: MedicalEvent[];
  medications: Medication[];
  onAddEvent: (evt: MedicalEvent) => void;
  onToggleEvent: (id: string) => void;
  onDeleteEvent: (id: string) => void;
}

export const CalendarView: React.FC<CalendarViewProps> = ({
  profileId,
  events,
  medications,
  onAddEvent,
  onToggleEvent,
  onDeleteEvent,
}) => {
  const todayISO = getTodayISO();
  const [cursorDate, setCursorDate] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [selectedISO, setSelectedISO] = useState(todayISO);
  const [modalOpen, setModalOpen] = useState(false);

  const year = cursorDate.getFullYear();
  const month = cursorDate.getMonth();

  const calendarCells = useMemo(() => {
    const firstDayOfWeek = (new Date(year, month, 1).getDay() + 6) % 7; // Monday = 0
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells: Array<{ dateISO: string | null; dayNum: number | null }> = [];
    for (let i = 0; i < firstDayOfWeek; i++) {
      cells.push({ dateISO: null, dayNum: null });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const iso = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      cells.push({ dateISO: iso, dayNum: d });
    }
    return cells;
  }, [year, month]);

  const selectedEvents = useMemo(
    () =>
      events
        .filter((e) => e.dateISO === selectedISO)
        .sort((a, b) => a.time.localeCompare(b.time)),
    [events, selectedISO]
  );

  const selectedExpiringMeds = useMemo(
    () => medications.filter((m) => m.expirationDate === selectedISO),
    [medications, selectedISO]
  );

  const selectedAlertEvents = useMemo(
    () =>
      events.filter((e) => {
        if (
          e.completed ||
          typeof e.alertDaysBefore !== 'number' ||
          e.alertDaysBefore <= 0
        ) {
          return false;
        }
        const alertStartISO = addDaysISO(e.dateISO, -e.alertDaysBefore);
        return selectedISO >= alertStartISO && selectedISO < e.dateISO;
      }),
    [events, selectedISO]
  );

  const prevMonth = () => setCursorDate(new Date(year, month - 1, 1));
  const nextMonth = () => setCursorDate(new Date(year, month + 1, 1));
  const goToday = () => {
    const now = new Date();
    setCursorDate(new Date(now.getFullYear(), now.getMonth(), 1));
    setSelectedISO(todayISO);
  };

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
      {/* Monthly Grid */}
      <section className="rounded-2xl border border-slate-200/90 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 lg:col-span-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100">
              {MONTHS[month]} {year}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Turnos médicos, renovaciones de recetas y vencimientos de stock.
            </p>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={goToday}
              className="min-h-[38px] rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              Hoy
            </button>
            <button
              type="button"
              onClick={prevMonth}
              aria-label="Mes anterior"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={nextMonth}
              aria-label="Mes siguiente"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-7 gap-1 text-center text-xs font-medium text-slate-400 dark:text-slate-500">
          {WEEKDAYS.map((wd) => (
            <div key={wd} className="py-2">
              {wd}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-1.5">
          {calendarCells.map((cell, idx) => {
            if (!cell.dateISO || cell.dayNum === null) {
              return <div key={`empty-${idx}`} className="h-12 sm:h-14" />;
            }
            const iso = cell.dateISO;
            const dayEvents = events.filter((e) => e.dateISO === iso);
            const dayAlerts = events.filter(
              (e) =>
                !e.completed &&
                typeof e.alertDaysBefore === 'number' &&
                e.alertDaysBefore > 0 &&
                addDaysISO(e.dateISO, -e.alertDaysBefore) === iso
            );
            const dayExp = medications.filter((m) => m.expirationDate === iso);
            const isSelected = iso === selectedISO;
            const isToday = iso === todayISO;

            return (
              <button
                key={iso}
                type="button"
                onClick={() => setSelectedISO(iso)}
                className={`relative flex h-12 flex-col items-center justify-center rounded-xl border text-xs font-mono tabular-nums transition-colors sm:h-14 ${
                  isSelected
                    ? 'border-blue-600 bg-blue-600 font-bold text-white'
                    : isToday
                      ? 'border-blue-600/40 bg-blue-50/70 font-bold text-blue-700 dark:border-blue-500/40 dark:bg-blue-950/30 dark:text-blue-300'
                      : 'border-transparent text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                <span>{cell.dayNum}</span>
                {(dayEvents.length > 0 || dayExp.length > 0 || dayAlerts.length > 0) && (
                  <span className="mt-1 flex items-center gap-1">
                    {dayEvents.length > 0 && (
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          isSelected ? 'bg-white' : 'bg-blue-600 dark:bg-blue-400'
                        }`}
                      />
                    )}
                    {(dayExp.length > 0 || dayAlerts.length > 0) && (
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          isSelected ? 'bg-amber-200' : 'bg-amber-500'
                        }`}
                      />
                    )}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </section>

      {/* Selected Day Agenda */}
      <section className="rounded-2xl border border-slate-200/90 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 lg:col-span-5">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4 dark:border-slate-800">
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Agenda del día
            </p>
            <h3 className="mt-0.5 font-mono text-base font-bold text-slate-900 tabular-nums dark:text-slate-100">
              {formatShortDate(selectedISO)}
            </h3>
          </div>
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700 whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            Agendar evento
          </button>
        </div>

        <div className="mt-5 space-y-4">
          {selectedAlertEvents.map((evt) => {
            const diffDays = Math.round(
              (new Date(`${evt.dateISO}T00:00:00`).getTime() -
                new Date(`${selectedISO}T00:00:00`).getTime()) /
                (1000 * 60 * 60 * 24)
            );
            return (
              <div
                key={`alert-${evt.id}`}
                className="rounded-xl border border-amber-200 bg-amber-50/70 p-3.5 dark:border-amber-900/50 dark:bg-amber-950/30"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-semibold text-amber-800 dark:text-amber-300">
                    <BellRing className="h-4 w-4 shrink-0" />
                    Alerta anticipada ({diffDays === 1 ? 'falta 1 día' : `faltan ${diffDays} días`})
                  </div>
                  <span className="font-mono text-[11px] font-semibold text-amber-700 tabular-nums dark:text-amber-400">
                    {formatShortDate(evt.dateISO)}
                  </span>
                </div>
                <p className="mt-1 text-sm font-medium text-slate-900 dark:text-slate-100">
                  {evt.title}
                </p>
                {evt.notes && (
                  <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                    {evt.notes}
                  </p>
                )}
              </div>
            );
          })}

          {selectedExpiringMeds.map((med) => (
            <div
              key={med.id}
              className="rounded-xl border border-amber-200 bg-amber-50/70 p-3.5 dark:border-amber-900/50 dark:bg-amber-950/30"
            >
              <div className="flex items-center gap-2 text-xs font-semibold text-amber-800 dark:text-amber-300">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                Vencimiento de medicamento
              </div>
              <p className="mt-1 text-sm font-medium text-slate-900 dark:text-slate-100">
                {med.name} {med.concentration}
              </p>
              <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                Stock actual: {med.stock} {med.unitLabel} · Lote {med.batchNumber || '—'}
              </p>
            </div>
          ))}

          {selectedEvents.length === 0 &&
          selectedExpiringMeds.length === 0 &&
          selectedAlertEvents.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
              No hay turnos ni vencimientos registrados para esta fecha.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {selectedEvents.map((evt) => (
                <div key={evt.id} className="py-3.5 first:pt-0 last:pb-0">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
                        <span className="font-mono font-semibold text-slate-700 tabular-nums dark:text-slate-300">
                          {evt.time}
                        </span>
                        <span>· {evt.type}</span>
                        {typeof evt.alertDaysBefore === 'number' && evt.alertDaysBefore > 0 && (
                          <span className="inline-flex items-center gap-1 font-medium text-amber-700 dark:text-amber-400">
                            · <BellRing className="h-3 w-3" /> Alerta {evt.alertDaysBefore}d antes
                          </span>
                        )}
                      </p>
                      <h4
                        className={`mt-1 text-sm font-semibold ${
                          evt.completed
                            ? 'text-slate-400 line-through'
                            : 'text-slate-900 dark:text-slate-100'
                        }`}
                      >
                        {evt.title}
                      </h4>
                      {evt.location && (
                        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                          {evt.location}
                        </p>
                      )}
                      {evt.notes && (
                        <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                          {evt.notes}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => onToggleEvent(evt.id)}
                        aria-label={evt.completed ? 'Marcar pendiente' : 'Marcar completado'}
                        className={`flex h-9 w-9 items-center justify-center rounded-xl border transition-colors ${
                          evt.completed
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-400'
                            : 'border-slate-200 text-slate-500 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800'
                        }`}
                      >
                        <Check className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteEvent(evt.id)}
                        aria-label="Eliminar evento"
                        className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 dark:hover:text-rose-400"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {modalOpen && (
        <EventModal
          profileId={profileId}
          defaultDateISO={selectedISO}
          onSave={(evt) => {
            onAddEvent(evt);
            setModalOpen(false);
          }}
          onClose={() => setModalOpen(false)}
        />
      )}
    </div>
  );
};

interface EventModalProps {
  profileId: string;
  defaultDateISO: string;
  onSave: (evt: MedicalEvent) => void;
  onClose: () => void;
}

const EventModal: React.FC<EventModalProps> = ({
  profileId,
  defaultDateISO,
  onSave,
  onClose,
}) => {
  const [dateISO, setDateISO] = useState(defaultDateISO);
  const [time, setTime] = useState('09:30');
  const [type, setType] = useState<CalendarEventType>('Turno Médico');
  const [title, setTitle] = useState('');
  const [location, setLocation] = useState('');
  const [notes, setNotes] = useState('');
  const [alertDaysBefore, setAlertDaysBefore] = useState('0');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const parsedAlert = Math.max(0, parseInt(alertDaysBefore, 10) || 0);
    onSave({
      id: generateId('evt'),
      profileId,
      dateISO,
      time,
      type,
      title: title.trim(),
      location: location.trim(),
      notes: notes.trim(),
      completed: false,
      alertDaysBefore: parsedAlert > 0 ? parsedAlert : undefined,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 p-0 backdrop-blur-sm sm:items-center sm:p-4">
      <div className="w-full max-w-md rounded-t-3xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900 sm:rounded-2xl">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4 dark:border-slate-800">
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
            Agendar evento médico
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Fecha *
              </label>
              <input
                type="date"
                required
                value={dateISO}
                onChange={(e) => setDateISO(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2.5 font-mono text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Hora
              </label>
              <input
                type="time"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2.5 font-mono text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-100"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Tipo de evento
            </label>
            <select
              value={type}
              onChange={(e) => setType(e.target.value as CalendarEventType)}
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-100"
            >
              {EVENT_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Título *
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ej. Control endocrinología"
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-100"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Centro / Dirección / Portal
            </label>
            <input
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Consultorio 205"
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-100"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Preparación / Notas
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ayuno 8 horas, llevar último análisis..."
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:bg-white dark:focus:bg-slate-950 focus:outline-none dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-100"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Alerta anticipada
            </label>
            <select
              value={alertDaysBefore}
              onChange={(e) => setAlertDaysBefore(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:bg-white dark:focus:bg-slate-950 focus:outline-none dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-100"
            >
              <option value="0">Sin alerta previa</option>
              <option value="1">1 día antes</option>
              <option value="3">3 días antes</option>
              <option value="7">7 días antes</option>
            </select>
          </div>

          <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="min-h-[44px] rounded-xl bg-blue-600 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-700"
            >
              Guardar evento
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
