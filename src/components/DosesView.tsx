import React, { useMemo, useState } from 'react';
import { Check, Clock, Plus, SkipForward, Trash2, XCircle } from 'lucide-react';
import {
  DoseLog,
  DoseStatus,
  Medication,
  Treatment,
} from '../types/medicontrol';
import { formatShortDate, getTodayISO } from '../utils/storage';

interface DosesViewProps {
  medications: Medication[];
  treatments: Treatment[];
  doseLogs: DoseLog[];
  onLogDose: (
    medicationId: string,
    doseAmount: number,
    scheduledTime: string,
    status: DoseStatus,
    treatmentId?: string,
    notes?: string
  ) => void;
  onLogCustomDose: (
    medicationName: string,
    doseAmount: number,
    unitLabel: string,
    scheduledTime: string,
    notes?: string
  ) => void;
  onDeleteDoseLog: (id: string) => void;
}

const CUSTOM_UNITS = ['comp.', 'cáps.', 'ml', 'gotas', 'sobres', 'puff', 'u.'];

export const DosesView: React.FC<DosesViewProps> = ({
  medications,
  treatments,
  doseLogs,
  onLogDose,
  onLogCustomDose,
  onDeleteDoseLog,
}) => {
  const todayISO = getTodayISO();
  const [entryMode, setEntryMode] = useState<'stock' | 'custom'>(
    medications.length > 0 ? 'stock' : 'custom'
  );
  const [selectedMedId, setSelectedMedId] = useState(medications[0]?.id ?? '');
  const [customMedName, setCustomMedName] = useState('');
  const [customUnit, setCustomUnit] = useState('comp.');
  const [customAmount, setCustomAmount] = useState('1');
  const [customTime, setCustomTime] = useState(() => {
    const now = new Date();
    return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  });
  const [customNotes, setCustomNotes] = useState('');
  const [statusFilter, setStatusFilter] = useState<'todas' | DoseStatus>('todas');

  React.useEffect(() => {
    if (medications.length === 0) {
      setSelectedMedId('');
      setEntryMode('custom');
    } else if (!medications.some((m) => m.id === selectedMedId)) {
      setSelectedMedId(medications[0]?.id ?? '');
    }
  }, [medications, selectedMedId]);

  const activeTreatments = treatments.filter((t) => t.active);
  const todaySlots = useMemo(() => {
    return activeTreatments
      .flatMap((t) => {
        const med = medications.find((m) => m.id === t.medicationId);
        if (!med) return [];
        return t.scheduleTimes.map((time) => {
          const log = doseLogs.find(
            (l) =>
              l.dateISO === todayISO &&
              l.treatmentId === t.id &&
              l.scheduledTime === time
          );
          return { treatment: t, medication: med, time, log };
        });
      })
      .sort((a, b) => a.time.localeCompare(b.time));
  }, [activeTreatments, medications, doseLogs, todayISO]);

  const filteredLogs = useMemo(() => {
    const sorted = [...doseLogs].sort((a, b) => b.loggedAt.localeCompare(a.loggedAt));
    if (statusFilter === 'todas') return sorted;
    return sorted.filter((l) => l.status === statusFilter);
  }, [doseLogs, statusFilter]);

  const takenCount = doseLogs.filter((l) => l.status === 'tomada').length;
  const adherencePct =
    doseLogs.length > 0 ? Math.round((takenCount / doseLogs.length) * 100) : 100;

  const handleQuickLog = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Math.max(0.25, parseFloat(customAmount) || 1);
    if (entryMode === 'custom') {
      if (!customMedName.trim()) return;
      onLogCustomDose(
        customMedName.trim(),
        amt,
        customUnit,
        customTime,
        customNotes.trim()
      );
      setCustomMedName('');
      setCustomNotes('');
      return;
    }

    if (!selectedMedId) return;
    onLogDose(selectedMedId, amt, customTime, 'tomada', undefined, customNotes.trim());
    setCustomNotes('');
  };

  const selectedMed = medications.find((m) => m.id === selectedMedId);
  const canSubmitQuickLog =
    entryMode === 'custom'
      ? customMedName.trim().length > 0
      : Boolean(selectedMedId && medications.length > 0);

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Today's Scheduled Checklist */}
        <section className="rounded-2xl border border-slate-200/90 bg-white dark:border-slate-800 dark:bg-slate-900 lg:col-span-7">
          <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4 dark:border-slate-800">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Esquema diario · {formatShortDate(todayISO)}
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Adherencia acumulada:{' '}
                <span className="font-mono font-semibold text-slate-800 tabular-nums dark:text-slate-200">
                  {adherencePct}%
                </span>{' '}
                ({takenCount} de {doseLogs.length} registros)
              </p>
            </div>
          </div>

          {todaySlots.length === 0 ? (
            <div className="px-6 py-10 text-center text-xs text-slate-500 dark:text-slate-400">
              No tenés tomas programadas para hoy. Podés registrar una toma ocasional en el formulario contiguo.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {todaySlots.map(({ treatment, medication, time, log }) => (
                <div
                  key={`${treatment.id}-${time}`}
                  className="flex flex-col gap-3 px-6 py-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex items-start gap-4 min-w-0">
                    <span className="font-mono text-sm font-bold text-slate-900 tabular-nums dark:text-slate-100 pt-0.5">
                      {time}
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 truncate dark:text-slate-100">
                        {medication.name}{' '}
                        <span className="font-mono text-xs font-normal text-slate-500">
                          {medication.concentration}
                        </span>
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        {treatment.title} · {treatment.doseAmount} {medication.unitLabel}
                      </p>
                    </div>
                  </div>

                  {log ? (
                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                          log.status === 'tomada'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : log.status === 'pospuesta'
                              ? 'text-amber-700 dark:text-amber-400'
                              : 'text-rose-700 dark:text-rose-400'
                        }`}
                      >
                        {log.status === 'tomada' ? (
                          <Check className="h-3.5 w-3.5" />
                        ) : log.status === 'pospuesta' ? (
                          <SkipForward className="h-3.5 w-3.5" />
                        ) : (
                          <XCircle className="h-3.5 w-3.5" />
                        )}
                        {log.status === 'tomada'
                          ? 'Tomada'
                          : log.status === 'pospuesta'
                            ? 'Pospuesta'
                            : 'Omitida'}
                      </span>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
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
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
                      >
                        <Check className="h-3.5 w-3.5" />
                        Tomada
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onLogDose(
                            medication.id,
                            treatment.doseAmount,
                            time,
                            'pospuesta',
                            treatment.id
                          )
                        }
                        className="min-h-[38px] rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                      >
                        Posponer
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
                        className="min-h-[38px] rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-500 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800"
                      >
                        Omitir
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Ad-hoc / PRN Dose Form */}
        <section className="rounded-2xl border border-slate-200/90 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 lg:col-span-5">
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-blue-600 dark:text-blue-400" />
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Registrar toma libre (PRN)
            </h2>
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Para analgésicos, rescates o dosis fuera del horario habitual.
          </p>

          <form onSubmit={handleQuickLog} className="mt-5 space-y-4">
            <div>
              <div className="flex items-center justify-between gap-2">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Origen del medicamento
                </label>
                <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800/80">
                  <button
                    type="button"
                    disabled={medications.length === 0}
                    onClick={() => setEntryMode('stock')}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors disabled:opacity-40 ${
                      entryMode === 'stock'
                        ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                        : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                    }`}
                  >
                    Del stock
                  </button>
                  <button
                    type="button"
                    onClick={() => setEntryMode('custom')}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                      entryMode === 'custom'
                        ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                        : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                    }`}
                  >
                    Otro (sin stock)
                  </button>
                </div>
              </div>

              {entryMode === 'stock' ? (
                <select
                  value={selectedMedId}
                  onChange={(e) => {
                    if (e.target.value === '__custom__') {
                      setEntryMode('custom');
                    } else {
                      setSelectedMedId(e.target.value);
                    }
                  }}
                  disabled={medications.length === 0}
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:bg-white dark:focus:bg-slate-950 focus:outline-none dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-100"
                >
                  {medications.length === 0 ? (
                    <option value="">Sin medicamentos en stock</option>
                  ) : (
                    <>
                      {medications.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name} ({m.concentration}) — {m.stock} {m.unitLabel}
                        </option>
                      ))}
                      <option value="__custom__">
                        + Otro medicamento (no está en stock)
                      </option>
                    </>
                  )}
                </select>
              ) : (
                <input
                  type="text"
                  required
                  value={customMedName}
                  onChange={(e) => setCustomMedName(e.target.value)}
                  placeholder="Ej. Paracetamol 500 mg, Ibuprofeno..."
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:bg-white dark:focus:bg-slate-950 focus:outline-none dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-100"
                />
              )}
            </div>

            <div className={`grid gap-4 ${entryMode === 'custom' ? 'grid-cols-3' : 'grid-cols-2'}`}>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Cantidad ({entryMode === 'custom' ? customUnit : selectedMed?.unitLabel ?? 'u.'})
                </label>
                <input
                  type="number"
                  step="any"
                  min="0.25"
                  value={customAmount}
                  onChange={(e) => setCustomAmount(e.target.value)}
                  placeholder={
                    (entryMode === 'custom' ? customUnit : selectedMed?.unitLabel) === 'ml'
                      ? 'Ej. 5'
                      : (entryMode === 'custom' ? customUnit : selectedMed?.unitLabel) === 'gotas'
                        ? 'Ej. 10'
                        : 'Ej. 1 o 0.5'
                  }
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 font-mono text-sm text-slate-900 focus:border-blue-600 focus:bg-white dark:focus:bg-slate-950 focus:outline-none dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-100"
                />
                <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                  {(entryMode === 'custom' ? customUnit : selectedMed?.unitLabel) === 'ml'
                    ? 'Ej: 5, 2.5 o 10'
                    : (entryMode === 'custom' ? customUnit : selectedMed?.unitLabel) === 'gotas'
                      ? 'Ej: 10, 15 o 20'
                      : (entryMode === 'custom' ? customUnit : selectedMed?.unitLabel) === 'puff'
                        ? 'Ej: 1 o 2'
                        : 'Ej: 1 (entero), 0.5 (medio) o 0.25'}
                </p>
              </div>

              {entryMode === 'custom' && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Unidad
                  </label>
                  <select
                    value={customUnit}
                    onChange={(e) => setCustomUnit(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:bg-white dark:focus:bg-slate-950 focus:outline-none dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-100"
                  >
                    {CUSTOM_UNITS.map((u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Hora
                </label>
                <input
                  type="time"
                  value={customTime}
                  onChange={(e) => setCustomTime(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 font-mono text-sm text-slate-900 focus:border-blue-600 focus:bg-white dark:focus:bg-slate-950 focus:outline-none dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-100"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Motivo / Observaciones
              </label>
              <input
                type="text"
                value={customNotes}
                onChange={(e) => setCustomNotes(e.target.value)}
                placeholder="Ej. Cefalea leve, fiebre 38.1 °C..."
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:bg-white dark:focus:bg-slate-950 focus:outline-none dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-100"
              />
            </div>

            <button
              type="submit"
              disabled={!canSubmitQuickLog}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-slate-800 disabled:opacity-40 dark:bg-blue-600 dark:hover:bg-blue-500"
            >
              <Plus className="h-4 w-4" />
              {entryMode === 'custom'
                ? 'Registrar toma libre'
                : 'Registrar toma y descontar stock'}
            </button>
          </form>
        </section>
      </div>

      {/* Historical Dose Log */}
      <section className="rounded-2xl border border-slate-200/90 bg-white overflow-hidden dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-6 py-4 dark:border-slate-800">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Registro histórico de tomas
          </h2>
          <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800/80">
            {(
              [
                { id: 'todas', label: 'Todas' },
                { id: 'tomada', label: 'Tomadas' },
                { id: 'pospuesta', label: 'Pospuestas' },
                { id: 'omitida', label: 'Omitidas' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`min-h-[32px] rounded-lg px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                  statusFilter === tab.id
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {filteredLogs.length === 0 ? (
          <div className="px-6 py-10 text-center text-xs text-slate-500 dark:text-slate-400">
            No hay registros de tomas para el filtro seleccionado.
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
            {filteredLogs.map((log) => (
              <div
                key={log.id}
                className="flex flex-wrap items-center justify-between gap-3 px-6 py-3.5"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-baseline gap-2">
                    <span className="font-mono text-xs font-semibold text-slate-500 tabular-nums dark:text-slate-400">
                      {formatShortDate(log.dateISO)} · {log.scheduledTime}
                    </span>
                    <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {log.medicationName}
                    </span>
                    <span className="font-mono text-xs text-slate-500 tabular-nums dark:text-slate-400">
                      {log.doseAmount} {log.unitLabel}
                    </span>
                    {!log.medicationId && (
                      <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-400">
                        Fuera de stock
                      </span>
                    )}
                  </div>
                  {log.notes && (
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      {log.notes}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-3">
                  <span
                    className={`text-xs font-semibold ${
                      log.status === 'tomada'
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : log.status === 'pospuesta'
                          ? 'text-amber-700 dark:text-amber-400'
                          : 'text-rose-700 dark:text-rose-400'
                    }`}
                  >
                    {log.status === 'tomada'
                      ? 'Tomada'
                      : log.status === 'pospuesta'
                        ? 'Pospuesta'
                        : 'Omitida'}
                  </span>
                  <button
                    type="button"
                    onClick={() => onDeleteDoseLog(log.id)}
                    aria-label="Eliminar registro"
                    className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 dark:hover:text-rose-400"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
