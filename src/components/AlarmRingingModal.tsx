import React from 'react';
import {
  AlarmClock,
  AlertTriangle,
  BellOff,
  Calendar,
  Check,
  Clock,
  MapPin,
  Music,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {AlarmSettings, CalendarEvent, Medication, Profile} from '../types';
import {formatMedicationTitle} from '../utils/storage';
import {CALENDAR_CATEGORY_LABELS} from './CalendarView';

export interface RingingCalendarEventItem {
  event: CalendarEvent;
  daysRemaining: number;
}

interface AlarmRingingModalProps {
  profile: Profile;
  scheduledTime: string;
  medications: Medication[];
  calendarEvents?: RingingCalendarEventItem[];
  alarmSettings: AlarmSettings;
  activeToneLabel: string;
  isSoundPlaying: boolean;
  onToggleMute: () => void;
  onTakeSingle: (medicationId: string) => void;
  onTakeAll: () => void;
  onCompleteEvent?: (eventId: string) => void;
  onCancelEventAlarm?: (eventId: string) => void;
  onSnooze: () => void;
  onDismiss: () => void;
}

export const AlarmRingingModal: React.FC<AlarmRingingModalProps> = ({
  profile,
  scheduledTime,
  medications,
  calendarEvents = [],
  alarmSettings,
  activeToneLabel,
  isSoundPlaying,
  onToggleMute,
  onTakeSingle,
  onTakeAll,
  onCompleteEvent,
  onCancelEventAlarm,
  onSnooze,
  onDismiss,
}) => {
  const takeableMeds = medications.filter((m) => !m.paused && m.stock >= m.dosePerIntake);
  const hasMeds = medications.length > 0;
  const hasEvents = calendarEvents.length > 0;

  const headerKicker =
    hasMeds && hasEvents
      ? `Alarma programada · ${scheduledTime} hs`
      : hasEvents
        ? `Recordatorio de almanaque · ${scheduledTime} hs`
        : `Horario programado · ${scheduledTime} hs`;

  const headerTitle =
    hasMeds && hasEvents
      ? 'Medicamentos y eventos pendientes'
      : hasEvents
        ? 'Recordatorio de evento agendado'
        : 'Hora de tomar tu medicamento';

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/80 sm:p-4 backdrop-blur-sm"
      role="alertdialog"
      aria-modal="true"
      aria-label={headerTitle}
    >
      <div className="w-full max-w-lg overflow-hidden rounded-t-3xl sm:rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        {/* Top Banner */}
        <div className="border-b border-slate-200 bg-blue-50/80 px-5 py-4 dark:border-slate-800 dark:bg-blue-950/40">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-blue-600 text-white shadow-sm">
                <AlarmClock className="h-5 w-5" />
              </div>
              <div>
                <p className="font-mono text-xs font-bold tabular-nums text-blue-700 dark:text-blue-300">
                  {headerKicker}
                </p>
                <h2 className="text-lg font-extrabold tracking-tight text-slate-900 dark:text-slate-100">
                  {headerTitle}
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  Paciente: <strong>{profile.name}</strong>
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onToggleMute}
              title={isSoundPlaying ? 'Silenciar sonido' : 'Reproducir música'}
              className={`inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold ${
                isSoundPlaying
                  ? 'border border-blue-200 bg-white text-blue-700 hover:bg-blue-50 dark:border-blue-800 dark:bg-slate-900 dark:text-blue-300'
                  : 'bg-blue-600 text-white hover:bg-blue-700'
              }`}
            >
              {isSoundPlaying ? (
                <>
                  <VolumeX className="h-3.5 w-3.5" />
                  Silenciar
                </>
              ) : (
                <>
                  <Volume2 className="h-3.5 w-3.5" />
                  Sonar música
                </>
              )}
            </button>
          </div>

          <div className="mt-2.5 flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300">
            <Music className="h-3.5 w-3.5 shrink-0 text-blue-600 dark:text-blue-400" />
            <span className="truncate">
              {isSoundPlaying
                ? `Sonando: ${activeToneLabel}`
                : `${activeToneLabel} · Toca "Sonar música" para escuchar`}
            </span>
          </div>
        </div>

        {/* Due Medications & Calendar Events List */}
        <div className="max-h-[50vh] divide-y divide-slate-200 overflow-y-auto px-5 py-2 dark:divide-slate-800">
          {medications.map((med) => {
            const hasStock = med.stock >= med.dosePerIntake;
            return (
              <div key={med.id} className="flex items-center justify-between gap-3 py-3.5">
                <div className="min-w-0 flex-1">
                  <p className="text-base font-bold text-slate-900 dark:text-slate-100">
                    {formatMedicationTitle(med)}
                  </p>
                  <p className="mt-0.5 font-mono text-xs font-semibold tabular-nums text-blue-700 dark:text-blue-300">
                    Dosis: {med.dosePerIntake} {med.unit}
                    <span className="ml-2 font-sans font-normal text-slate-500 dark:text-slate-400">
                      · Stock actual: {med.stock} {med.unit}
                    </span>
                  </p>
                  {med.notes && (
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      {med.notes}
                    </p>
                  )}
                  {!hasStock && (
                    <p className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-amber-600 dark:text-amber-400">
                      <AlertTriangle className="h-3.5 w-3.5" />
                      Stock insuficiente en inventario (repone unidades)
                    </p>
                  )}
                </div>

                {(medications.length > 1 || hasEvents) && (
                  <button
                    type="button"
                    disabled={!hasStock}
                    onClick={() => onTakeSingle(med.id)}
                    className="inline-flex h-9 shrink-0 items-center gap-1 rounded-lg bg-blue-600 px-3 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-40"
                  >
                    <Check className="h-3.5 w-3.5" />
                    Tomar
                  </button>
                )}
              </div>
            );
          })}

          {calendarEvents.map(({event, daysRemaining}) => {
            const anticipationText =
              daysRemaining <= 0
                ? 'Es hoy'
                : daysRemaining === 1
                  ? 'Falta 1 día'
                  : `Faltan ${daysRemaining} días`;
            return (
              <div key={event.id} className="flex items-center justify-between gap-3 py-3.5">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
                    <span className="inline-flex items-center gap-1 font-semibold text-blue-700 dark:text-blue-300">
                      <Calendar className="h-3.5 w-3.5" />
                      {CALENDAR_CATEGORY_LABELS[event.category]}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono font-semibold tabular-nums">
                      {event.date} {event.time} hs
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-semibold text-amber-700 dark:text-amber-300">
                      {anticipationText}
                    </span>
                  </div>
                  <p className="mt-1 text-base font-bold text-slate-900 dark:text-slate-100">
                    {event.title}
                  </p>
                  {event.location && (
                    <p className="mt-1 flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
                      <MapPin className="h-3.5 w-3.5 shrink-0" />
                      <span>{event.location}</span>
                    </p>
                  )}
                  {event.notes && (
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      {event.notes}
                    </p>
                  )}
                </div>

                <div className="flex shrink-0 flex-wrap items-center justify-end gap-1.5">
                  {onCancelEventAlarm && (
                    <button
                      type="button"
                      onClick={() => onCancelEventAlarm(event.id)}
                      title="Cancelar y desactivar la alarma de este evento"
                      className="inline-flex h-9 shrink-0 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap"
                    >
                      <BellOff className="h-3.5 w-3.5" />
                      Cancelar aviso
                    </button>
                  )}
                  {onCompleteEvent && (
                    <button
                      type="button"
                      onClick={() => onCompleteEvent(event.id)}
                      className="inline-flex h-9 shrink-0 items-center gap-1 rounded-lg border border-blue-200 bg-blue-50/70 px-3 text-xs font-semibold text-blue-700 hover:bg-blue-100/80 dark:border-blue-800/70 dark:bg-blue-950/40 dark:text-blue-300 dark:hover:bg-blue-900/50 whitespace-nowrap"
                    >
                      <Check className="h-3.5 w-3.5" />
                      Completar
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-200 bg-slate-50/70 px-5 py-4 dark:border-slate-800 dark:bg-slate-950/40">
          <button
            type="button"
            onClick={onDismiss}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-4 text-xs font-semibold text-red-700 hover:bg-red-100 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300 dark:hover:bg-red-900/50 whitespace-nowrap"
          >
            <X className="h-3.5 w-3.5" />
            Cancelar alarma
          </button>
          <button
            type="button"
            onClick={onSnooze}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50/70 px-4 text-xs font-semibold text-blue-700 hover:bg-blue-100/80 dark:border-blue-800/70 dark:bg-blue-950/40 dark:text-blue-300 dark:hover:bg-blue-900/50"
          >
            <Clock className="h-3.5 w-3.5" />
            Posponer {alarmSettings.snoozeMinutes} min
          </button>
          {takeableMeds.length > 0 && (
            <button
              type="button"
              onClick={onTakeAll}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-blue-600 px-5 text-xs font-semibold text-white hover:bg-blue-700"
            >
              <Check className="h-4 w-4" />
              {medications.length > 1 ? 'Registrar todas las tomas' : 'Registrar toma'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
