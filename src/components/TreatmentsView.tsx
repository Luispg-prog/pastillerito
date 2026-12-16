import React, { useState } from 'react';
import { Edit3, Pause, Play, Plus, Trash2, X } from 'lucide-react';
import { Medication, Treatment } from '../types/medicontrol';
import { formatShortDate, generateId, getTodayISO } from '../utils/storage';

interface TreatmentsViewProps {
  profileId: string;
  medications: Medication[];
  treatments: Treatment[];
  onAddTreatment: (t: Treatment) => void;
  onUpdateTreatment: (t: Treatment) => void;
  onDeleteTreatment: (id: string) => void;
}

export const TreatmentsView: React.FC<TreatmentsViewProps> = ({
  profileId,
  medications,
  treatments,
  onAddTreatment,
  onUpdateTreatment,
  onDeleteTreatment,
}) => {
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Treatment | null>(null);

  const openNew = () => {
    setEditing(null);
    setModalOpen(true);
  };

  const openEdit = (t: Treatment) => {
    setEditing(t);
    setModalOpen(true);
  };

  const toggleActive = (t: Treatment) => {
    onUpdateTreatment({ ...t, active: !t.active });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200/90 bg-white px-6 py-4 dark:border-slate-800 dark:bg-slate-900">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Esquemas terapéuticos ({treatments.filter((t) => t.active).length} activos)
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Vinculá tus medicamentos a horarios diarios para calcular cobertura y registrar tomas con un toque.
          </p>
        </div>

        <button
          type="button"
          onClick={openNew}
          disabled={medications.length === 0}
          className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-700 disabled:opacity-40 whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" />
          Nuevo tratamiento
        </button>
      </div>

      {medications.length === 0 ? (
        <div className="rounded-2xl border border-slate-200/90 bg-white px-6 py-12 text-center dark:border-slate-800 dark:bg-slate-900">
          <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
            Primero agregá al menos un medicamento en Stock
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Los tratamientos se vinculan directamente con los fármacos del botiquín del paciente.
          </p>
        </div>
      ) : treatments.length === 0 ? (
        <div className="rounded-2xl border border-slate-200/90 bg-white px-6 py-14 text-center dark:border-slate-800 dark:bg-slate-900">
          <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
            Sin tratamientos configurados
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Creá un esquema terapéutico con dosis, horarios y duración.
          </p>
          <button
            type="button"
            onClick={openNew}
            className="mt-4 inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
          >
            <Plus className="h-4 w-4" />
            Crear primer tratamiento
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {treatments.map((t) => {
            const med = medications.find((m) => m.id === t.medicationId);
            const dailyTotal = t.doseAmount * t.scheduleTimes.length;
            const daysCovered =
              med && dailyTotal > 0 ? Math.floor(med.stock / dailyTotal) : null;

            return (
              <article
                key={t.id}
                className={`rounded-2xl border bg-white p-6 transition-colors dark:bg-slate-900 ${
                  t.active
                    ? 'border-slate-200/90 dark:border-slate-800'
                    : 'border-slate-200/60 opacity-75 dark:border-slate-800/60'
                }`}
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      {t.active ? 'Tratamiento activo' : 'En pausa'} ·{' '}
                      {t.isChronic ? 'Uso continuo' : `Hasta ${formatShortDate(t.endDate)}`}
                    </p>
                    <h3 className="mt-1 text-base font-bold text-slate-900 dark:text-slate-100">
                      {t.title}
                    </h3>
                    <p className="mt-0.5 text-sm font-medium text-blue-700 dark:text-blue-400">
                      {med ? `${med.name} ${med.concentration}` : 'Medicamento eliminado'}
                    </p>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => toggleActive(t)}
                      title={t.active ? 'Pausar tratamiento' : 'Reactivar tratamiento'}
                      aria-label={t.active ? 'Pausar tratamiento' : 'Reactivar tratamiento'}
                      className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
                    >
                      {t.active ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => openEdit(t)}
                      aria-label="Editar tratamiento"
                      className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
                    >
                      <Edit3 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteTreatment(t.id)}
                      aria-label="Eliminar tratamiento"
                      className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 dark:hover:text-rose-400"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <dl className="mt-5 grid grid-cols-3 gap-3 border-t border-slate-100 pt-4 text-xs dark:border-slate-800">
                  <div>
                    <dt className="text-slate-500 dark:text-slate-400">Dosis / toma</dt>
                    <dd className="mt-1 font-mono text-sm font-semibold text-slate-900 tabular-nums dark:text-slate-100">
                      {t.doseAmount} {med?.unitLabel ?? 'u.'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500 dark:text-slate-400">Horarios</dt>
                    <dd className="mt-1 font-mono text-sm font-semibold text-slate-900 tabular-nums dark:text-slate-100">
                      {t.scheduleTimes.join(' · ')}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500 dark:text-slate-400">Cobertura stock</dt>
                    <dd className="mt-1 font-mono text-sm font-semibold text-slate-900 tabular-nums dark:text-slate-100">
                      {daysCovered !== null ? `${daysCovered} días` : '—'}
                    </dd>
                  </div>
                </dl>

                {(t.indications || t.prescribingDoctor) && (
                  <div className="mt-4 border-t border-slate-100 pt-3.5 text-xs text-slate-600 dark:border-slate-800 dark:text-slate-300">
                    {t.indications && <p className="leading-relaxed">{t.indications}</p>}
                    {t.prescribingDoctor && (
                      <p className="mt-1 text-slate-400 dark:text-slate-500">
                        Prescrito por {t.prescribingDoctor} · Inicio {formatShortDate(t.startDate)}
                      </p>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {modalOpen && (
        <TreatmentModal
          profileId={profileId}
          medications={medications}
          treatment={editing}
          onSave={(t) => {
            if (editing) {
              onUpdateTreatment(t);
            } else {
              onAddTreatment(t);
            }
            setModalOpen(false);
          }}
          onClose={() => setModalOpen(false)}
        />
      )}
    </div>
  );
};

interface TreatmentModalProps {
  profileId: string;
  medications: Medication[];
  treatment: Treatment | null;
  onSave: (t: Treatment) => void;
  onClose: () => void;
}

const TreatmentModal: React.FC<TreatmentModalProps> = ({
  profileId,
  medications,
  treatment,
  onSave,
  onClose,
}) => {
  const [medicationId, setMedicationId] = useState(
    treatment?.medicationId ?? medications[0]?.id ?? ''
  );
  const [title, setTitle] = useState(treatment?.title ?? '');
  const [doseAmount, setDoseAmount] = useState(String(treatment?.doseAmount ?? 1));
  const [scheduleText, setScheduleText] = useState(
    treatment?.scheduleTimes.join(', ') ?? '08:00'
  );
  const [frequencyHours, setFrequencyHours] = useState(
    String(treatment?.frequencyHours ?? 24)
  );
  const [startDate, setStartDate] = useState(treatment?.startDate ?? getTodayISO());
  const [endDate, setEndDate] = useState(treatment?.endDate ?? '');
  const [isChronic, setIsChronic] = useState(treatment?.isChronic ?? true);
  const [prescribingDoctor, setPrescribingDoctor] = useState(
    treatment?.prescribingDoctor ?? ''
  );
  const [indications, setIndications] = useState(treatment?.indications ?? '');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !medicationId) return;
    const parsedTimes = scheduleText
      .split(/[,;\s]+/)
      .map((s) => s.trim())
      .filter((s) => /^\d{1,2}:\d{2}$/.test(s))
      .map((s) => {
        const [h, m] = s.split(':');
        return `${h.padStart(2, '0')}:${m}`;
      });

    onSave({
      id: treatment?.id ?? generateId('trt'),
      profileId,
      medicationId,
      title: title.trim(),
      doseAmount: Math.max(0.25, parseFloat(doseAmount) || 1),
      frequencyHours: Math.max(1, parseInt(frequencyHours, 10) || 24),
      scheduleTimes: parsedTimes.length > 0 ? parsedTimes : ['08:00'],
      startDate,
      endDate: isChronic ? '' : endDate,
      isChronic,
      prescribingDoctor: prescribingDoctor.trim(),
      indications: indications.trim(),
      active: treatment?.active ?? true,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 p-0 backdrop-blur-sm sm:items-center sm:p-4">
      <div className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-t-3xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900 sm:rounded-2xl">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4 dark:border-slate-800">
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
            {treatment ? 'Editar tratamiento' : 'Nuevo tratamiento'}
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
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Nombre del tratamiento *
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ej. Control hipertensión arterial"
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:bg-white dark:focus:bg-slate-950 focus:outline-none dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-100"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Medicamento vinculado *
              </label>
              <select
                value={medicationId}
                onChange={(e) => setMedicationId(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:bg-white dark:focus:bg-slate-950 focus:outline-none dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-100"
              >
                {medications.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} ({m.concentration})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Profesional que prescribe
              </label>
              <input
                type="text"
                value={prescribingDoctor}
                onChange={(e) => setPrescribingDoctor(e.target.value)}
                placeholder="Dr./Dra."
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:bg-white dark:focus:bg-slate-950 focus:outline-none dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-100"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Dosis por toma
              </label>
              <input
                type="number"
                step="0.25"
                min="0.25"
                value={doseAmount}
                onChange={(e) => setDoseAmount(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 font-mono text-sm text-slate-900 focus:border-blue-600 focus:bg-white dark:focus:bg-slate-950 focus:outline-none dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Cada (horas)
              </label>
              <input
                type="number"
                min="1"
                max="168"
                value={frequencyHours}
                onChange={(e) => setFrequencyHours(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 font-mono text-sm text-slate-900 focus:border-blue-600 focus:bg-white dark:focus:bg-slate-950 focus:outline-none dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Horarios (HH:MM)
              </label>
              <input
                type="text"
                value={scheduleText}
                onChange={(e) => setScheduleText(e.target.value)}
                placeholder="08:00, 20:00"
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 font-mono text-sm text-slate-900 focus:border-blue-600 focus:bg-white dark:focus:bg-slate-950 focus:outline-none dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-100"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Fecha de inicio
              </label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 font-mono text-sm text-slate-900 focus:border-blue-600 focus:bg-white dark:focus:bg-slate-950 focus:outline-none dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Fecha de finalización
              </label>
              <input
                type="date"
                disabled={isChronic}
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 font-mono text-sm text-slate-900 disabled:opacity-45 focus:border-blue-600 focus:bg-white dark:focus:bg-slate-950 focus:outline-none dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-100"
              />
            </div>
          </div>

          <label className="flex cursor-pointer items-center gap-2.5 text-sm text-slate-700 dark:text-slate-300">
            <input
              type="checkbox"
              checked={isChronic}
              onChange={(e) => setIsChronic(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-600"
            />
            Tratamiento continuo / crónico (sin fecha de fin)
          </label>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Indicaciones médicas
            </label>
            <textarea
              rows={2}
              value={indications}
              onChange={(e) => setIndications(e.target.value)}
              placeholder="Ej. Tomar en ayunas, no suspender sin consulta previa..."
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:bg-white dark:focus:bg-slate-950 focus:outline-none dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-100"
            />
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
              {treatment ? 'Guardar cambios' : 'Crear tratamiento'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
