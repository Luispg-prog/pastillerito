import React, {useEffect, useMemo, useRef, useState} from 'react';
import {
  Bell,
  BellOff,
  Calendar as CalendarIcon,
  Check,
  ChevronLeft,
  ChevronRight,
  Edit3,
  MapPin,
  Music,
  Play,
  Plus,
  Square,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  AlarmSettings,
  AlarmToneId,
  CalendarEvent,
  CalendarEventCategory,
  ClinicalEntry,
  Profile,
} from '../types';
import {
  ALARM_TONE_PRESETS,
  getToneLabel,
  startAlarmPlayback,
  stopAlarmPlayback,
} from '../utils/alarmAudio';
import {
  listCustomAlarmAudios,
  saveCustomAlarmAudio,
  StoredAlarmAudioRecord,
} from '../utils/fileDb';
import {getTodayIsoDate, shiftIsoDate} from '../utils/storage';

interface CalendarViewProps {
  profile: Profile;
  events: CalendarEvent[];
  clinicalEntries: ClinicalEntry[];
  alarmSettings: AlarmSettings;
  onOpenAlarmSettings: () => void;
  onAddEvent: (ev: Omit<CalendarEvent, 'id' | 'profileId'>) => void;
  onUpdateEvent: (id: string, ev: Omit<CalendarEvent, 'id' | 'profileId'>) => void;
  onToggleEventAlarm: (id: string) => void;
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

export const CALENDAR_CATEGORY_LABELS: Record<CalendarEventCategory, string> = {
  cita: 'Turno médico',
  estudio: 'Estudio',
  renovacion: 'Renovar receta',
  control: 'Control',
  farmacia: 'Farmacia',
};

const ANTICIPATION_PRESETS = [
  {days: 0, label: 'Mismo día'},
  {days: 1, label: '1 día'},
  {days: 2, label: '2 días'},
  {days: 3, label: '3 días'},
  {days: 7, label: '7 días'},
];

export const CalendarView: React.FC<CalendarViewProps> = ({
  profile,
  events,
  clinicalEntries,
  alarmSettings,
  onOpenAlarmSettings,
  onAddEvent,
  onUpdateEvent,
  onToggleEventAlarm,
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
  const [editingEventId, setEditingEventId] = useState<string | null>(null);

  const [title, setTitle] = useState('');
  const [eventDate, setEventDate] = useState(today);
  const [time, setTime] = useState('09:00');
  const [category, setCategory] = useState<CalendarEventCategory>('cita');
  const [location, setLocation] = useState('');
  const [notes, setNotes] = useState('');
  const [alarmEnabled, setAlarmEnabled] = useState(true);
  const [alarmDaysBefore, setAlarmDaysBefore] = useState('0');
  const [eventAlarmChoice, setEventAlarmChoice] = useState<string>('default');
  const [customTracks, setCustomTracks] = useState<StoredAlarmAudioRecord[]>([]);
  const [previewingTone, setPreviewingTone] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const mp3InputRef = useRef<HTMLInputElement | null>(null);

  const refreshTracks = () => {
    listCustomAlarmAudios()
      .then(setCustomTracks)
      .catch(() => setCustomTracks([]));
  };

  useEffect(() => {
    refreshTracks();
    return () => {
      stopAlarmPlayback();
    };
  }, []);

  const encodeAlarmChoice = (toneId?: AlarmToneId, customAudioId?: string): string => {
    if (!toneId) return 'default';
    if (toneId === 'custom') return `custom:${customAudioId || ''}`;
    return toneId;
  };

  const resolveEventAlarmSelection = (): {
    alarmToneId?: AlarmToneId;
    alarmCustomAudioId?: string;
  } => {
    if (!alarmEnabled || eventAlarmChoice === 'default') return {};
    if (eventAlarmChoice.startsWith('custom:')) {
      return {
        alarmToneId: 'custom',
        alarmCustomAudioId: eventAlarmChoice.slice('custom:'.length) || undefined,
      };
    }
    return {alarmToneId: eventAlarmChoice as AlarmToneId};
  };

  const getEventToneShortLabel = (ev: CalendarEvent): string | null => {
    if (!ev.alarmToneId) return null;
    if (ev.alarmToneId === 'custom') {
      const matched = customTracks.find((t) => t.id === ev.alarmCustomAudioId);
      return matched ? matched.fileName : 'MP3 personalizado';
    }
    return getToneLabel(ev.alarmToneId);
  };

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

  const openNewModal = () => {
    stopAlarmPlayback();
    setPreviewingTone(false);
    setUploadError(null);
    setEditingEventId(null);
    setTitle('');
    setEventDate(selectedDate);
    setTime('09:00');
    setCategory('cita');
    setLocation('');
    setNotes('');
    setAlarmEnabled(true);
    setAlarmDaysBefore('0');
    setEventAlarmChoice('default');
    refreshTracks();
    setShowModal(true);
  };

  const openEditModal = (ev: CalendarEvent) => {
    stopAlarmPlayback();
    setPreviewingTone(false);
    setUploadError(null);
    setEditingEventId(ev.id);
    setTitle(ev.title);
    setEventDate(ev.date);
    setTime(ev.time);
    setCategory(ev.category);
    setLocation(ev.location);
    setNotes(ev.notes);
    setAlarmEnabled(ev.alarmEnabled !== false);
    setAlarmDaysBefore(String(Math.max(0, ev.alarmDaysBefore ?? 0)));
    setEventAlarmChoice(encodeAlarmChoice(ev.alarmToneId, ev.alarmCustomAudioId));
    refreshTracks();
    setShowModal(true);
  };

  const closeModal = () => {
    stopAlarmPlayback();
    setPreviewingTone(false);
    setShowModal(false);
    setEditingEventId(null);
  };

  const handleToggleTonePreview = async () => {
    if (previewingTone) {
      stopAlarmPlayback();
      setPreviewingTone(false);
      return;
    }
    const sel = resolveEventAlarmSelection();
    const targetTone = sel.alarmToneId ?? alarmSettings.toneId;
    const targetCustomId = sel.alarmToneId
      ? sel.alarmCustomAudioId
      : alarmSettings.customAudioId;
    setPreviewingTone(true);
    await startAlarmPlayback(
      targetTone,
      alarmSettings.volume,
      false,
      () => setPreviewingTone(false),
      targetCustomId
    );
  };

  const handleUploadEventMp3 = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadError(null);
    try {
      stopAlarmPlayback();
      setPreviewingTone(false);
      const saved = await saveCustomAlarmAudio(
        file,
        file.name,
        file.type || 'audio/mpeg'
      );
      const updated = await listCustomAlarmAudios();
      setCustomTracks(updated);
      setEventAlarmChoice(`custom:${saved.id}`);
    } catch {
      setUploadError('No se pudo cargar ese archivo de audio.');
    }
  };

  const parsedDaysBefore = Math.max(0, Math.min(365, Math.floor(Number(alarmDaysBefore) || 0)));
  const advanceAlarmDate = shiftIsoDate(eventDate, -parsedDaysBefore);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    stopAlarmPlayback();
    setPreviewingTone(false);

    const existing = editingEventId
      ? events.find((item) => item.id === editingEventId)
      : undefined;
    const {alarmToneId, alarmCustomAudioId} = resolveEventAlarmSelection();

    const payload: Omit<CalendarEvent, 'id' | 'profileId'> = {
      date: eventDate || selectedDate,
      time,
      title: title.trim(),
      category,
      location: location.trim(),
      notes: notes.trim(),
      completed: existing?.completed ?? false,
      alarmEnabled,
      alarmDaysBefore: alarmEnabled ? parsedDaysBefore : 0,
      alarmToneId,
      alarmCustomAudioId,
    };

    if (editingEventId) {
      onUpdateEvent(editingEventId, payload);
    } else {
      onAddEvent(payload);
    }

    setSelectedDate(payload.date);
    setShowModal(false);
    setEditingEventId(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Almanaque Médico
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Turnos, estudios programados, renovaciones, farmacia y registros clínicos de {profile.name}
          </p>
        </div>

        <button
          type="button"
          onClick={openNewModal}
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
              onClick={openNewModal}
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
                {selectedItems.events.map((ev) => {
                  const hasAlarm = ev.alarmEnabled !== false;
                  const daysBefore = Math.max(0, ev.alarmDaysBefore ?? 0);
                  const customToneLabel = getEventToneShortLabel(ev);
                  return (
                    <div
                      key={ev.id}
                      className="rounded-xl border border-slate-200 p-3 dark:border-slate-800"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                            <span className="font-mono font-semibold tabular-nums">{ev.time}</span>
                            <span aria-hidden="true">·</span>
                            <span className="font-semibold text-blue-600 dark:text-blue-400">
                              {CALENDAR_CATEGORY_LABELS[ev.category]}
                            </span>
                            <span aria-hidden="true">·</span>
                            {hasAlarm ? (
                              <span className="inline-flex items-center gap-1 font-medium text-slate-600 dark:text-slate-300">
                                <Bell className="h-3 w-3 text-blue-600 dark:text-blue-400" />
                                {daysBefore > 0
                                  ? `Alarma ${daysBefore} ${daysBefore === 1 ? 'día' : 'días'} antes`
                                  : 'Alarma el mismo día'}
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-slate-400">
                                <BellOff className="h-3 w-3" />
                                Sin alarma
                              </span>
                            )}
                            {hasAlarm && customToneLabel && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="inline-flex items-center gap-1 truncate max-w-[160px] text-slate-600 dark:text-slate-300">
                                  <Music className="h-3 w-3 shrink-0 text-blue-600 dark:text-blue-400" />
                                  <span className="truncate">{customToneLabel}</span>
                                </span>
                              </>
                            )}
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
                          {ev.notes && (
                            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                              {ev.notes}
                            </p>
                          )}
                        </div>
                        <div className="flex shrink-0 items-center gap-1">
                          {!ev.completed && (
                            <button
                              type="button"
                              onClick={() => onToggleEventAlarm(ev.id)}
                              aria-label={
                                hasAlarm
                                  ? `Cancelar alarma de ${ev.title}`
                                  : `Activar alarma de ${ev.title}`
                              }
                              title={
                                hasAlarm
                                  ? 'Cancelar alarma de este evento'
                                  : 'Activar alarma de este evento'
                              }
                              className={`flex h-8 w-8 items-center justify-center rounded-lg border ${
                                hasAlarm
                                  ? 'border-blue-200 bg-blue-50/70 text-blue-700 hover:bg-blue-100/80 dark:border-blue-800/70 dark:bg-blue-950/40 dark:text-blue-300'
                                  : 'border-slate-200 text-slate-400 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800'
                              }`}
                            >
                              {hasAlarm ? (
                                <Bell className="h-3.5 w-3.5" />
                              ) : (
                                <BellOff className="h-3.5 w-3.5" />
                              )}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => openEditModal(ev)}
                            aria-label={`Editar ${ev.title}`}
                            title="Editar evento y alarma"
                            className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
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
                  );
                })}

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

      {/* Add / Edit Event Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/70 sm:p-4 backdrop-blur-sm">
          <div className="flex max-h-[92vh] w-full max-w-md flex-col overflow-hidden rounded-t-3xl sm:rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                {editingEventId ? 'Editar evento' : 'Agendar evento'}
              </h3>
              <button
                type="button"
                onClick={closeModal}
                aria-label="Cerrar modal"
                className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="flex-1 space-y-3.5 overflow-y-auto px-5 py-4">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Título *
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Ej: Retirar medicación en farmacia"
                  className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:focus:bg-slate-900"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Fecha del evento
                  </label>
                  <input
                    type="date"
                    required
                    value={eventDate}
                    onChange={(e) => setEventDate(e.target.value)}
                    className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 font-mono text-sm tabular-nums text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:focus:bg-slate-900"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Hora de alarma
                  </label>
                  <input
                    type="time"
                    value={time}
                    onChange={(e) => setTime(e.target.value)}
                    className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 font-mono text-sm tabular-nums text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:focus:bg-slate-900"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Categoría
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as CalendarEventCategory)}
                    className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:focus:bg-slate-900"
                  >
                    <option value="cita">Turno médico</option>
                    <option value="estudio">Estudio</option>
                    <option value="renovacion">Renovar receta</option>
                    <option value="control">Control</option>
                    <option value="farmacia">Farmacia</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Lugar / Centro
                  </label>
                  <input
                    type="text"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="Opcional"
                    className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:focus:bg-slate-900"
                  />
                </div>
              </div>

              {/* Alarm Configuration */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3.5 dark:border-slate-800 dark:bg-slate-950/40">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="event-alarm-toggle"
                    className="flex cursor-pointer items-center gap-2 text-xs font-bold text-slate-800 dark:text-slate-200"
                  >
                    <Bell className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                    Sonar alarma de recordatorio
                  </label>
                  <input
                    id="event-alarm-toggle"
                    type="checkbox"
                    checked={alarmEnabled}
                    onChange={(e) => setAlarmEnabled(e.target.checked)}
                    className="h-4 w-4 accent-blue-600"
                  />
                </div>

                {alarmEnabled && (
                  <div className="mt-3 space-y-3">
                    <div>
                      <label
                        htmlFor="event-days-before"
                        className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-300"
                      >
                        Cantidad de días para que suene antes
                      </label>
                      <div className="flex items-center gap-2">
                        <input
                          id="event-days-before"
                          type="number"
                          min="0"
                          max="365"
                          step="1"
                          value={alarmDaysBefore}
                          onChange={(e) => setAlarmDaysBefore(e.target.value)}
                          className="h-9 w-24 rounded-xl border border-slate-200 bg-white px-3 font-mono text-sm font-semibold tabular-nums text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:focus:bg-slate-900"
                        />
                        <span className="text-xs text-slate-600 dark:text-slate-400">
                          {parsedDaysBefore === 0
                            ? 'días antes (solo el día del evento)'
                            : parsedDaysBefore === 1
                              ? 'día antes del evento'
                              : 'días antes del evento'}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {ANTICIPATION_PRESETS.map((preset) => {
                        const active = parsedDaysBefore === preset.days;
                        return (
                          <button
                            key={preset.days}
                            type="button"
                            onClick={() => setAlarmDaysBefore(String(preset.days))}
                            className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                              active
                                ? 'bg-blue-600 text-white'
                                : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                            }`}
                          >
                            {preset.label}
                          </button>
                        );
                      })}
                    </div>

                    {/* Event Alarm Tone / MP3 Picker */}
                    <div className="border-t border-slate-200 pt-2.5 dark:border-slate-800">
                      <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                        <label
                          htmlFor="event-alarm-tone-select"
                          className="text-[11px] font-semibold text-slate-600 dark:text-slate-300"
                        >
                          Tipo de alarma o MP3
                        </label>
                        <div className="flex items-center gap-2.5">
                          <input
                            ref={mp3InputRef}
                            type="file"
                            accept="audio/*,.mp3,.wav,.ogg,.m4a,.aac"
                            onChange={(e) => void handleUploadEventMp3(e)}
                            className="hidden"
                          />
                          <button
                            type="button"
                            onClick={() => mp3InputRef.current?.click()}
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-600 hover:underline dark:text-blue-400"
                          >
                            <Upload className="h-3 w-3" />
                            Subir MP3
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              closeModal();
                              onOpenAlarmSettings();
                            }}
                            className="text-[11px] font-semibold text-slate-500 hover:underline dark:text-slate-400"
                          >
                            Biblioteca
                          </button>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <select
                          id="event-alarm-tone-select"
                          value={eventAlarmChoice}
                          onChange={(e) => {
                            stopAlarmPlayback();
                            setPreviewingTone(false);
                            setEventAlarmChoice(e.target.value);
                          }}
                          className="h-9 min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-800 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:focus:bg-slate-900"
                        >
                          <option value="default">
                            Usar alarma general ({getToneLabel(alarmSettings.toneId, alarmSettings.customAudioName)})
                          </option>
                          <optgroup label="Melodías integradas">
                            {ALARM_TONE_PRESETS.map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.label}
                              </option>
                            ))}
                          </optgroup>
                          {customTracks.length > 0 && (
                            <optgroup label="Mi música / MP3 guardados">
                              {customTracks.map((track) => (
                                <option key={track.id} value={`custom:${track.id}`}>
                                  {track.fileName}
                                </option>
                              ))}
                            </optgroup>
                          )}
                        </select>
                        <button
                          type="button"
                          onClick={() => void handleToggleTonePreview()}
                          aria-label={previewingTone ? 'Detener prueba' : 'Escuchar sonido'}
                          className="inline-flex h-9 shrink-0 items-center gap-1 rounded-xl border border-blue-200 bg-blue-50/70 px-2.5 text-xs font-semibold text-blue-700 hover:bg-blue-100/80 dark:border-blue-800/70 dark:bg-blue-950/40 dark:text-blue-300 whitespace-nowrap"
                        >
                          {previewingTone ? (
                            <>
                              <Square className="h-3.5 w-3.5" />
                              Detener
                            </>
                          ) : (
                            <>
                              <Play className="h-3.5 w-3.5" />
                              Probar
                            </>
                          )}
                        </button>
                      </div>
                      {uploadError && (
                        <p className="mt-1 text-[11px] text-red-600 dark:text-red-400">
                          {uploadError}
                        </p>
                      )}
                    </div>

                    <p className="font-mono text-[11px] tabular-nums text-slate-600 dark:text-slate-300">
                      {parsedDaysBefore === 0
                        ? `Sonará el ${eventDate} a las ${time} hs.`
                        : `Sonará el ${advanceAlarmDate} a las ${time} hs (${parsedDaysBefore} ${
                            parsedDaysBefore === 1 ? 'día' : 'días'
                          } antes) y el día del evento (${eventDate}).`}
                    </p>

                    {!alarmSettings.enabled && (
                      <p className="text-[11px] text-amber-700 dark:text-amber-300">
                        La alarma sonora general está apagada.{' '}
                        <button
                          type="button"
                          onClick={onOpenAlarmSettings}
                          className="font-semibold underline hover:text-amber-900 dark:hover:text-amber-200"
                        >
                          Activar alarma
                        </button>
                      </p>
                    )}
                  </div>
                )}
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Notas
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Indicaciones o detalle adicional (opcional)"
                  className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:focus:bg-slate-900"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={closeModal}
                  className="h-10 rounded-xl border border-slate-200 px-4 text-sm font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-300"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="h-10 rounded-xl bg-blue-600 px-5 text-sm font-semibold text-white hover:bg-blue-700"
                >
                  {editingEventId ? 'Guardar cambios' : 'Guardar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
