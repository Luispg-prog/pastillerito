import React, {useMemo, useState} from 'react';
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
import {formatMedicationTitle, resolveCaregiverContact} from '../utils/storage';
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
  onSnooze: (minutes?: number) => void;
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
  const [selectedSnooze, setSelectedSnooze] = useState<number>(
    alarmSettings.snoozeMinutes || 10
  );

  const snoozeChoices = useMemo(() => {
    const base = new Set<number>([5, 10, 15, 30, alarmSettings.snoozeMinutes || 10]);
    return Array.from(base)
      .filter((n) => n >= 1 && n <= 60)
      .sort((a, b) => a - b);
  }, [alarmSettings.snoozeMinutes]);

  const takeableMeds = medications.filter((m) => !m.paused && m.stock >= m.dosePerIntake);
  const hasMeds = medications.length > 0;
  const hasEvents = calendarEvents.length > 0;

  const headerKicker =
    hasMeds && hasEvents
      ? `Alarma programada · ${scheduledTime} hs`
      : hasEvents
        ? `Recordatorio de almanaque · ${scheduledTime} hs`
        : `Alarma de medicación · ${scheduledTime} hs`;

  const headerTitle =
    hasMeds && medications.length > 1
      ? `¿Tomaste tus medicaciones (${medications.length})?`
      : hasMeds
        ? '¿Tomaste tu medicación?'
        : hasEvents
          ? 'Recordatorio de evento agendado'
          : '¿Tomaste tu medicación?';

  const combinedMedNames = medications.map((m) => formatMedicationTitle(m)).join(' · ');

  return (
    <div
      className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center bg-slate-950/80 sm:p-4 backdrop-blur-sm"
      role="alertdialog"
      aria-modal="true"
      aria-label={headerTitle}
    >
      <div className="flex max-h-[94vh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl sm:max-h-[92vh] sm:rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex justify-center bg-blue-50/85 pt-2.5 pb-1 dark:bg-blue-950/45 sm:hidden" aria-hidden="true">
          <span className="h-1.5 w-10 rounded-full bg-slate-300 dark:bg-slate-700" />
        </div>
        {/* Top Banner */}
        <div className="border-b border-slate-200 bg-blue-50/85 px-4 py-3.5 sm:px-5 sm:py-4 dark:border-slate-800 dark:bg-blue-950/45">
          <div className="flex items-start justify-between gap-2.5 sm:gap-3">
            <div className="flex items-start gap-3 min-w-0">
              <div className="mt-0.5 flex h-10 w-10 sm:h-11 sm:w-11 shrink-0 items-center justify-center rounded-2xl bg-blue-600 text-white shadow-sm">
                <AlarmClock className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <p className="font-mono text-xs font-bold tabular-nums text-blue-700 dark:text-blue-300">
                  {headerKicker}
                </p>
                <h2 className="mt-0.5 text-xl sm:text-lg font-extrabold leading-tight tracking-tight text-slate-900 dark:text-slate-100">
                  {headerTitle}
                </h2>
                {hasMeds && medications.length > 1 && (
                  <p className="mt-1 text-sm sm:text-xs font-semibold leading-snug text-blue-900 dark:text-blue-200">
                    {combinedMedNames}
                  </p>
                )}
                <p className="mt-1 text-[13px] sm:text-xs leading-snug text-slate-600 dark:text-slate-300">
                  Paciente: <strong>{profile.name}</strong>
                  {hasMeds && (
                    <span className="block sm:inline text-slate-500 dark:text-slate-400">
                      <span className="hidden sm:inline"> · </span>Al confirmar se descuenta del stock
                    </span>
                  )}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onToggleMute}
              title={isSoundPlaying ? 'Silenciar sonido' : 'Reproducir música'}
              className={`inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl px-3 text-xs font-semibold whitespace-nowrap ${
                isSoundPlaying
                  ? 'border border-blue-200 bg-white text-blue-700 hover:bg-blue-50 dark:border-blue-800 dark:bg-slate-900 dark:text-blue-300'
                  : 'bg-blue-600 text-white hover:bg-blue-700'
              }`}
            >
              {isSoundPlaying ? (
                <>
                  <VolumeX className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
                  Silenciar
                </>
              ) : (
                <>
                  <Volume2 className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
                  Sonar
                </>
              )}
            </button>
          </div>

          <div className="mt-2.5 flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300">
            <Music className="h-3.5 w-3.5 shrink-0 text-blue-600 dark:text-blue-400" />
            <span className="truncate">
              {isSoundPlaying
                ? `Sonando: ${activeToneLabel}`
                : `${activeToneLabel} · Toca "Sonar" para escuchar`}
            </span>
          </div>
          {hasMeds && alarmSettings.caregiverAlertEnabled && (() => {
            const caregiver = resolveCaregiverContact(profile, alarmSettings);
            return (
              <p className="mt-1.5 text-xs sm:text-[11px] leading-snug font-medium text-amber-800 dark:text-amber-300">
                Si pasan {alarmSettings.caregiverDelayMinutes || 10} min sin confirmar la toma, se
                preparará un mensaje para{' '}
                <strong>{caregiver.name || 'el cuidador'}</strong>
                {caregiver.phone ? ` (${caregiver.phone})` : ''}.
              </p>
            );
          })()}
        </div>

        {/* Due Medications & Calendar Events List */}
        <div className="flex-1 divide-y divide-slate-200 overflow-y-auto px-4 py-1.5 sm:px-5 sm:py-2 dark:divide-slate-800">
          {medications.map((med) => {
            const hasStock = med.stock >= med.dosePerIntake;
            const projectedStock = Number(
              Math.max(0, med.stock - med.dosePerIntake).toFixed(2)
            );
            return (
              <div
                key={med.id}
                className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between sm:py-3.5"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-[17px] sm:text-base font-bold leading-snug text-slate-900 dark:text-slate-100">
                    {formatMedicationTitle(med)}
                  </p>
                  <p className="mt-1 font-mono text-[13px] sm:text-xs font-semibold tabular-nums text-blue-700 dark:text-blue-300">
                    Toma: {med.dosePerIntake} {med.unit}
                  </p>
                  <p className="mt-0.5 font-mono text-[13px] sm:text-xs leading-relaxed tabular-nums text-slate-600 dark:text-slate-400">
                    Stock actual: <strong className="text-slate-900 dark:text-slate-200">{med.stock} {med.unit}</strong>
                    {hasStock && (
                      <>
                        {' '}→ quedará en{' '}
                        <strong className="text-emerald-700 dark:text-emerald-400">
                          {projectedStock} {med.unit}
                        </strong>
                      </>
                    )}
                  </p>
                  {med.notes && (
                    <p className="mt-1 text-[13px] sm:text-xs leading-snug text-slate-500 dark:text-slate-400">
                      {med.notes}
                    </p>
                  )}
                  {!hasStock && (
                    <p className="mt-1.5 inline-flex items-center gap-1.5 text-[13px] sm:text-xs font-semibold text-amber-700 dark:text-amber-400">
                      <AlertTriangle className="h-4 w-4 sm:h-3.5 sm:w-3.5 shrink-0" />
                      Stock insuficiente en inventario (repone unidades)
                    </p>
                  )}
                </div>

                {(medications.length > 1 || hasEvents) && (
                  <button
                    type="button"
                    disabled={!hasStock}
                    onClick={() => onTakeSingle(med.id)}
                    className="inline-flex h-11 w-full shrink-0 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-40 whitespace-nowrap sm:h-10 sm:w-auto sm:px-3.5 sm:text-xs"
                  >
                    <Check className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
                    Sí, la tomé (-{med.dosePerIntake} {med.unit})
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
              <div key={event.id} className="flex flex-col gap-3 py-3.5 sm:flex-row sm:items-center sm:justify-between">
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
                      className="inline-flex h-10 shrink-0 items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap"
                    >
                      <BellOff className="h-3.5 w-3.5" />
                      Cancelar aviso
                    </button>
                  )}
                  {onCompleteEvent && (
                    <button
                      type="button"
                      onClick={() => onCompleteEvent(event.id)}
                      className="inline-flex h-10 shrink-0 items-center gap-1 rounded-xl border border-blue-200 bg-blue-50/70 px-3 text-xs font-semibold text-blue-700 hover:bg-blue-100/80 dark:border-blue-800/70 dark:bg-blue-950/40 dark:text-blue-300 dark:hover:bg-blue-900/50 whitespace-nowrap"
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

        {/* Snooze selector & Main Actions */}
        <div className="space-y-3 border-t border-slate-200 bg-slate-50/80 px-4 pt-3.5 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-5 sm:py-4 dark:border-slate-800 dark:bg-slate-950/45">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <span className="text-[13px] sm:text-xs font-semibold text-slate-700 dark:text-slate-300">
              Tiempo para postergar:
            </span>
            <div className="flex w-full items-center gap-1 rounded-xl bg-slate-200/70 p-1 sm:w-auto dark:bg-slate-800">
              {snoozeChoices.map((mins) => {
                const active = selectedSnooze === mins;
                return (
                  <button
                    key={mins}
                    type="button"
                    onClick={() => setSelectedSnooze(mins)}
                    className={`flex h-9 flex-1 items-center justify-center rounded-lg px-2 font-mono text-xs font-semibold tabular-nums transition-colors whitespace-nowrap sm:h-8 sm:flex-none sm:px-2.5 ${
                      active
                        ? 'bg-blue-600 text-white shadow-sm'
                        : 'text-slate-700 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                    }`}
                  >
                    {mins} min
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-end">
            <button
              type="button"
              onClick={onDismiss}
              className="inline-flex h-11 items-center justify-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-4 text-sm font-semibold text-red-700 hover:bg-red-100 sm:text-xs dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300 dark:hover:bg-red-900/50 whitespace-nowrap"
            >
              <X className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
              Cancelar alarma
            </button>
            <button
              type="button"
              onClick={() => onSnooze(selectedSnooze)}
              className="inline-flex h-12 sm:h-11 items-center justify-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-4 text-sm font-semibold text-blue-700 hover:bg-blue-100 sm:text-xs dark:border-blue-800/70 dark:bg-blue-950/40 dark:text-blue-300 dark:hover:bg-blue-900/50 whitespace-nowrap"
            >
              <Clock className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
              Postergar {selectedSnooze} min
            </button>
            {takeableMeds.length > 0 && (
              <button
                type="button"
                onClick={onTakeAll}
                className="inline-flex h-12 sm:h-11 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-5 text-sm font-semibold text-white hover:bg-emerald-700 sm:text-xs whitespace-nowrap"
              >
                <Check className="h-4 w-4" />
                {medications.length > 1
                  ? 'Sí, tomé todas'
                  : `Sí, la tomé (-${takeableMeds[0].dosePerIntake} ${takeableMeds[0].unit})`}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
