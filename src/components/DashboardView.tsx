import React from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BellRing,
  Calendar,
  Check,
  Clock,
  FileDown,
  Pill,
  Plus,
  Stethoscope,
  UserCog,
} from 'lucide-react';
import {
  ClinicalRecord,
  DoseLog,
  DoseStatus,
  MedicalEvent,
  Medication,
  NavSection,
  PatientProfile,
  Treatment,
} from '../types/medicontrol';
import { ProfileAvatar } from './ProfileAvatar';
import {
  calculateAgeLabel,
  daysUntilDate,
  estimateCoverageDays,
  formatShortDate,
  getEmergencyContacts,
  getTodayISO,
} from '../utils/storage';

interface DashboardViewProps {
  profile: PatientProfile;
  medications: Medication[];
  treatments: Treatment[];
  doseLogs: DoseLog[];
  clinicalRecords: ClinicalRecord[];
  medicalEvents: MedicalEvent[];
  onLogDose: (
    medicationId: string,
    doseAmount: number,
    scheduledTime: string,
    status: DoseStatus,
    treatmentId?: string
  ) => void;
  onNavigate: (section: NavSection) => void;
  onEditProfile: () => void;
  onExportPDF: () => void;
  onQuickAddMedication: () => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  profile,
  medications,
  treatments,
  doseLogs,
  clinicalRecords,
  medicalEvents,
  onLogDose,
  onNavigate,
  onEditProfile,
  onExportPDF,
  onQuickAddMedication,
}) => {
  const todayISO = getTodayISO();
  const activeTreatments = treatments.filter((t) => t.active);

  // Build today's scheduled dose slots
  const todaySlots = activeTreatments
    .flatMap((t) => {
      const med = medications.find((m) => m.id === t.medicationId);
      if (!med) return [];
      return t.scheduleTimes.map((time) => {
        const existingLog = doseLogs.find(
          (l) =>
            l.dateISO === todayISO &&
            l.treatmentId === t.id &&
            l.scheduledTime === time
        );
        return {
          treatment: t,
          medication: med,
          time,
          log: existingLog,
        };
      });
    })
    .sort((a, b) => a.time.localeCompare(b.time));

  const takenTodayCount = todaySlots.filter((s) => s.log?.status === 'tomada').length;
  const totalSlotsCount = todaySlots.length;

  const lowStockMeds = medications.filter((m) => m.stock <= m.minStock);
  const expiringMeds = medications.filter((m) => {
    const days = daysUntilDate(m.expirationDate);
    return days <= 45;
  });

  const alertMedsMap = new Map<string, Medication>();
  [...lowStockMeds, ...expiringMeds].forEach((m) => alertMedsMap.set(m.id, m));
  const alertMeds = Array.from(alertMedsMap.values());

  const upcomingEvents = medicalEvents
    .filter((e) => !e.completed && e.dateISO >= todayISO)
    .sort((a, b) => `${a.dateISO} ${a.time}`.localeCompare(`${b.dateISO} ${b.time}`));
  const nextEvent = upcomingEvents[0];

  const latestRecord = [...clinicalRecords].sort((a, b) =>
    b.dateISO.localeCompare(a.dateISO)
  )[0];

  const activeEventAlerts = medicalEvents
    .filter((e) => {
      if (e.completed || !e.alertDaysBefore || e.alertDaysBefore <= 0) return false;
      const daysLeft = daysUntilDate(e.dateISO);
      return daysLeft >= 0 && daysLeft <= e.alertDaysBefore;
    })
    .sort((a, b) => a.dateISO.localeCompare(b.dateISO));

  return (
    <div className="space-y-8">
      {activeEventAlerts.length > 0 && (
        <section className="rounded-2xl border border-amber-200 bg-amber-50/75 p-4 dark:border-amber-900/50 dark:bg-amber-950/30">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <BellRing className="h-4 w-4 text-amber-700 dark:text-amber-400 shrink-0" />
              <h2 className="text-xs font-bold uppercase tracking-wide text-amber-800 dark:text-amber-300">
                Alertas próximas de almanaque ({activeEventAlerts.length})
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('almanaque')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-amber-800 hover:text-amber-900 dark:text-amber-300 dark:hover:text-amber-200"
            >
              Ver almanaque
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {activeEventAlerts.map((evt) => {
              const daysLeft = daysUntilDate(evt.dateISO);
              return (
                <div
                  key={evt.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-amber-200/80 bg-white/80 px-3.5 py-2.5 dark:border-amber-900/40 dark:bg-slate-900/80"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-slate-900 dark:text-slate-100">
                      {evt.title}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                      {formatShortDate(evt.dateISO)} · {evt.type}
                    </p>
                  </div>
                  <span className="shrink-0 font-mono text-xs font-bold text-amber-700 tabular-nums dark:text-amber-400">
                    {daysLeft === 0
                      ? 'Hoy'
                      : daysLeft === 1
                        ? 'En 1 día'
                        : `En ${daysLeft} días`}
                  </span>
                </div>
              );
            })}
          </div>
        </section>
      )}
      {/* Top Clinical Summary Strip */}
      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Tomas de hoy</span>
            <Clock className="h-4 w-4 text-blue-600 dark:text-blue-400" />
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="font-mono text-2xl font-bold tracking-tight text-slate-900 tabular-nums dark:text-slate-100">
              {takenTodayCount}/{totalSlotsCount}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {totalSlotsCount === 0
                ? 'sin esquema'
                : takenTodayCount === totalSlotsCount
                  ? 'completado'
                  : 'pendientes'}
            </span>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Medicamentos</span>
            <Pill className="h-4 w-4 text-slate-400 dark:text-slate-500" />
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="font-mono text-2xl font-bold tracking-tight text-slate-900 tabular-nums dark:text-slate-100">
              {medications.length}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              en botiquín activo
            </span>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Alertas de stock</span>
            <AlertTriangle
              className={`h-4 w-4 ${
                alertMeds.length > 0
                  ? 'text-amber-600 dark:text-amber-400'
                  : 'text-emerald-600 dark:text-emerald-400'
              }`}
            />
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="font-mono text-2xl font-bold tracking-tight text-slate-900 tabular-nums dark:text-slate-100">
              {alertMeds.length}
            </span>
            <span
              className={`text-xs font-medium ${
                alertMeds.length > 0
                  ? 'text-amber-700 dark:text-amber-400'
                  : 'text-emerald-700 dark:text-emerald-400'
              }`}
            >
              {alertMeds.length > 0 ? 'requieren atención' : 'todo óptimo'}
            </span>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Próximo turno</span>
            <Calendar className="h-4 w-4 text-slate-400 dark:text-slate-500" />
          </div>
          <div className="mt-3">
            {nextEvent ? (
              <>
                <div className="font-mono text-lg font-bold tracking-tight text-slate-900 tabular-nums dark:text-slate-100">
                  {formatShortDate(nextEvent.dateISO)}
                </div>
                <p className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">
                  {nextEvent.time} · {nextEvent.title}
                </p>
              </>
            ) : (
              <>
                <div className="font-mono text-lg font-bold text-slate-900 dark:text-slate-100">
                  Sin turnos
                </div>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  Agenda despejada
                </p>
              </>
            )}
          </div>
        </div>
      </section>

      {/* Main 2-column grid */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Left: Today's Medication Schedule + Alerts */}
        <div className="space-y-8 lg:col-span-7">
          <section className="rounded-2xl border border-slate-200/90 bg-white dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-6 py-4 dark:border-slate-800">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Agenda de tomas de hoy
                </h2>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  Registrar una toma descuenta automáticamente el stock disponible.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('tomas')}
                className="inline-flex min-h-[36px] items-center gap-1.5 text-xs font-semibold text-blue-600 transition-colors hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300 whitespace-nowrap shrink-0"
              >
                Ver historial
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            {todaySlots.length === 0 ? (
              <div className="px-6 py-10 text-center">
                <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                  No hay tomas programadas para {profile.name}
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Creá un tratamiento activo para automatizar los horarios diarios.
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate('tratamientos')}
                  className="mt-4 inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-700"
                >
                  <Plus className="h-4 w-4" />
                  Configurar tratamiento
                </button>
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {todaySlots.map(({ treatment, medication, time, log }) => {
                  const isTaken = log?.status === 'tomada';
                  const isSkipped = log?.status === 'omitida';
                  const isPostponed = log?.status === 'pospuesta';
                  return (
                    <div
                      key={`${treatment.id}-${time}`}
                      className="flex flex-col gap-3 px-6 py-4 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="flex items-start gap-4 min-w-0">
                        <div className="font-mono text-sm font-bold text-slate-900 tabular-nums dark:text-slate-100 pt-0.5 shrink-0">
                          {time}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span
                              className={`text-sm font-semibold truncate ${
                                isTaken
                                  ? 'text-slate-500 line-through dark:text-slate-400'
                                  : 'text-slate-900 dark:text-slate-100'
                              }`}
                            >
                              {medication.name}
                            </span>
                            <span className="font-mono text-xs text-slate-500 tabular-nums dark:text-slate-400 shrink-0">
                              {medication.concentration}
                            </span>
                          </div>
                          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                            Dosis: {treatment.doseAmount} {medication.unitLabel} · Stock:{' '}
                            <span className="font-mono tabular-nums">
                              {medication.stock} {medication.unitLabel}
                            </span>
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {log ? (
                          <div className="flex items-center gap-2">
                            <span
                              className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                                isTaken
                                  ? 'text-emerald-700 dark:text-emerald-400'
                                  : isPostponed
                                    ? 'text-amber-700 dark:text-amber-400'
                                    : 'text-rose-700 dark:text-rose-400'
                              }`}
                            >
                              <Check className="h-3.5 w-3.5" />
                              {isTaken
                                ? 'Tomada'
                                : isPostponed
                                  ? 'Pospuesta'
                                  : 'Omitida'}
                            </span>
                            {!isTaken && (
                              <button
                                type="button"
                                onClick={() =>
                                  onLogDose(
                                    medication.id,
                                    treatment.doseAmount,
                                    time,
                                    'tomada',
                                    treatment.id
                                  )
                                }
                                className="min-h-[36px] rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                              >
                                Marcar tomada
                              </button>
                            )}
                          </div>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() =>
                                onLogDose(
                                  medication.id,
                                  treatment.doseAmount,
                                  time,
                                  'tomada',
                                  treatment.id
                                )
                              }
                              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-700"
                            >
                              <Check className="h-3.5 w-3.5" />
                              Registrar toma
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                onLogDose(
                                  medication.id,
                                  treatment.doseAmount,
                                  time,
                                  'omitida',
                                  treatment.id
                                )
                              }
                              className="min-h-[40px] rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                            >
                              Omitir
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Stock & Expiry Alerts */}
          <section className="rounded-2xl border border-slate-200/90 bg-white dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4 dark:border-slate-800">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Vigilancia de stock y vencimientos
                </h2>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  Cobertura estimada según tratamientos activos y fechas límite.
                </p>
              </div>
              <button
                type="button"
                onClick={onQuickAddMedication}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
              >
                <Plus className="h-3.5 w-3.5" />
                Agregar
              </button>
            </div>

            {medications.length === 0 ? (
              <div className="px-6 py-8 text-center text-xs text-slate-500 dark:text-slate-400">
                Aún no hay medicamentos registrados en este perfil.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {medications.slice(0, 5).map((med) => {
                  const daysExp = daysUntilDate(med.expirationDate);
                  const coverage = estimateCoverageDays(med, treatments);
                  const isLow = med.stock <= med.minStock;
                  const isExpiring = daysExp <= 45;

                  return (
                    <div
                      key={med.id}
                      className="flex flex-wrap items-center justify-between gap-3 px-6 py-3.5"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold text-slate-900 truncate dark:text-slate-100">
                            {med.name}
                          </span>
                          <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
                            {med.concentration}
                          </span>
                        </div>
                        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                          Vence {formatShortDate(med.expirationDate)}
                          {coverage !== null && (
                            <>
                              {' '}
                              · Cobertura:{' '}
                              <span className="font-mono tabular-nums">
                                ~{coverage} días
                              </span>
                            </>
                          )}
                        </p>
                      </div>

                      <div className="flex items-center gap-4">
                        {(isLow || isExpiring) && (
                          <span
                            className={`inline-flex items-center gap-1 text-xs font-semibold ${
                              daysExp <= 0 || med.stock === 0
                                ? 'text-rose-700 dark:text-rose-400'
                                : 'text-amber-700 dark:text-amber-400'
                            }`}
                          >
                            <AlertTriangle className="h-3.5 w-3.5" />
                            {daysExp <= 0
                              ? 'Vencido'
                              : isExpiring && isLow
                                ? 'Stock bajo y próximo a vencer'
                                : isExpiring
                                  ? `Vence en ${daysExp}d`
                                  : 'Stock bajo'}
                          </span>
                        )}
                        <div className="text-right font-mono text-sm font-bold text-slate-900 tabular-nums dark:text-slate-100">
                          {med.stock}{' '}
                          <span className="text-xs font-normal text-slate-500">
                            {med.unitLabel}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="border-t border-slate-100 px-6 py-3 dark:border-slate-800">
              <button
                type="button"
                onClick={() => onNavigate('stock')}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 hover:text-blue-700 dark:text-blue-400"
              >
                Administrar inventario completo
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </section>
        </div>

        {/* Right: Patient Clinical Card & Latest Record */}
        <div className="space-y-8 lg:col-span-5">
          <section className="rounded-2xl border border-slate-200/90 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <ProfileAvatar
                  name={profile.name}
                  avatarColor={profile.avatarColor}
                  avatarEmoji={profile.avatarEmoji}
                  size="lg"
                />
                <div>
                  <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                    {profile.name}
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    {profile.relation} · {calculateAgeLabel(profile.birthDate)} · Grupo{' '}
                    <span className="font-mono font-semibold text-slate-700 dark:text-slate-300">
                      {profile.bloodType}
                    </span>
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onEditProfile}
                aria-label="Editar perfil"
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-slate-600 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <UserCog className="h-4 w-4" />
              </button>
            </div>

            {(() => {
              const contacts = getEmergencyContacts(profile);
              return (
                <dl className="mt-6 grid grid-cols-2 gap-4 border-t border-slate-100 pt-5 text-xs dark:border-slate-800">
                  <div>
                    <dt className="text-slate-500 dark:text-slate-400">Peso / Talla</dt>
                    <dd className="mt-1 font-mono text-sm font-semibold text-slate-900 tabular-nums dark:text-slate-100">
                      {profile.weightKg} kg · {profile.heightCm} cm
                    </dd>
                  </div>
                  <div className={contacts.length > 1 ? 'col-span-2' : ''}>
                    <dt className="text-slate-500 dark:text-slate-400">
                      {contacts.length > 1 ? 'Contactos de emergencia' : 'Emergencias'}
                    </dt>
                    {contacts.length === 0 ? (
                      <dd className="mt-1 font-mono text-sm font-semibold text-slate-900 tabular-nums dark:text-slate-100">
                        No cargado
                      </dd>
                    ) : (
                      <dd className="mt-1 space-y-1">
                        {contacts.map((c) => (
                          <div
                            key={c.id}
                            className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5"
                          >
                            {c.label && contacts.length > 1 && (
                              <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                                {c.label}
                              </span>
                            )}
                            <a
                              href={`tel:${c.phone.replace(/[^\d+]/g, '')}`}
                              className="font-mono text-sm font-semibold text-slate-900 tabular-nums hover:text-blue-600 dark:text-slate-100 dark:hover:text-blue-400"
                            >
                              {c.phone}
                            </a>
                          </div>
                        ))}
                      </dd>
                    )}
                  </div>
              <div className="col-span-2">
                <dt className="text-slate-500 dark:text-slate-400">Alergias</dt>
                <dd className="mt-1 text-sm font-medium text-slate-900 dark:text-slate-100">
                  {profile.allergies || 'Sin alergias conocidas'}
                </dd>
              </div>
              <div className="col-span-2">
                <dt className="text-slate-500 dark:text-slate-400">
                  Antecedentes y médico de cabecera
                </dt>
                <dd className="mt-1 text-sm text-slate-700 dark:text-slate-300">
                  {profile.conditions || 'Sin antecedentes'}
                  {profile.primaryDoctor && (
                    <span className="block mt-1 text-xs text-slate-500 dark:text-slate-400">
                      {profile.primaryDoctor}
                    </span>
                  )}
                </dd>
              </div>
            </dl>
              );
            })()}

            <div className="mt-6 flex flex-wrap gap-2.5 border-t border-slate-100 pt-5 dark:border-slate-800">
              <button
                type="button"
                onClick={onExportPDF}
                className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-500 whitespace-nowrap"
              >
                <FileDown className="h-4 w-4" />
                Exportar ficha PDF
              </button>
              <button
                type="button"
                onClick={() => onNavigate('calculadoras')}
                className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap"
              >
                Calculadoras
              </button>
            </div>
          </section>

          {/* Latest Clinical Record */}
          <section className="rounded-2xl border border-slate-200/90 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Stethoscope className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Última nota clínica
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('historias')}
                className="text-xs font-semibold text-blue-600 hover:text-blue-700 dark:text-blue-400"
              >
                Ver historia
              </button>
            </div>

            {latestRecord ? (
              <div className="mt-4">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {formatShortDate(latestRecord.dateISO)} · {latestRecord.type} ·{' '}
                  {latestRecord.doctorOrCenter}
                </p>
                <h3 className="mt-1.5 text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {latestRecord.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                  {latestRecord.summary}
                </p>
                {latestRecord.vitals && (
                  <div className="mt-4 grid grid-cols-2 gap-3 border-t border-slate-100 pt-3 font-mono text-xs text-slate-600 tabular-nums dark:border-slate-800 dark:text-slate-400">
                    {latestRecord.vitals.bloodPressure && (
                      <div>TA: {latestRecord.vitals.bloodPressure}</div>
                    )}
                    {latestRecord.vitals.heartRate && (
                      <div>FC: {latestRecord.vitals.heartRate}</div>
                    )}
                    {latestRecord.vitals.temperature && (
                      <div>T°: {latestRecord.vitals.temperature}</div>
                    )}
                    {latestRecord.vitals.glucose && (
                      <div>Gluc: {latestRecord.vitals.glucose}</div>
                    )}
                    {latestRecord.vitals.oxygenSaturation && (
                      <div>SatO₂: {latestRecord.vitals.oxygenSaturation}</div>
                    )}
                    {latestRecord.vitals.weight && (
                      <div>Peso: {latestRecord.vitals.weight}</div>
                    )}
                    {latestRecord.vitals.height && (
                      <div>Talla: {latestRecord.vitals.height}</div>
                    )}
                  </div>
                )}
                {latestRecord.vaccines && (
                  <p className="mt-2.5 text-xs text-slate-600 dark:text-slate-300">
                    <span className="font-semibold text-slate-700 dark:text-slate-200">
                      Vacunas:
                    </span>{' '}
                    {latestRecord.vaccines}
                  </p>
                )}
              </div>
            ) : (
              <p className="mt-4 text-xs text-slate-500 dark:text-slate-400">
                No hay registros clínicos cargados para este perfil.
              </p>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
