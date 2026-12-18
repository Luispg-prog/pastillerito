import React, {useState} from 'react';
import {ClipboardList, Pill, Plus, Trash2, X} from 'lucide-react';
import {Medication, Profile, Treatment, TreatmentStatus} from '../types';
import {getTodayIsoDate} from '../utils/storage';

interface TreatmentsViewProps {
  profile: Profile;
  treatments: Treatment[];
  medications: Medication[];
  onSaveTreatment: (data: Omit<Treatment, 'id' | 'profileId'>, editId?: string) => void;
  onUpdateStatus: (id: string, status: TreatmentStatus) => void;
  onDeleteTreatment: (id: string) => void;
  onAddMedication: (med: Omit<Medication, 'id' | 'profileId' | 'updatedAt'>) => string;
}

const STATUS_LABELS: Record<TreatmentStatus, string> = {
  activo: 'Activo',
  pausado: 'En pausa',
  completado: 'Completado',
};

export const TreatmentsView: React.FC<TreatmentsViewProps> = ({
  profile,
  treatments,
  medications,
  onSaveTreatment,
  onUpdateStatus,
  onDeleteTreatment,
  onAddMedication,
}) => {
  const [showModal, setShowModal] = useState(false);
  const [name, setName] = useState('');
  const [condition, setCondition] = useState('');
  const [prescriber, setPrescriber] = useState('');
  const [startDate, setStartDate] = useState(getTodayIsoDate());
  const [endDate, setEndDate] = useState('');
  const [status, setStatus] = useState<TreatmentStatus>('activo');
  const [selectedMedIds, setSelectedMedIds] = useState<string[]>([]);
  const [instructions, setInstructions] = useState('');

  // Stock dropdown & inline new medication creator
  const [dropdownMedValue, setDropdownMedValue] = useState('');
  const [showNewMedForm, setShowNewMedForm] = useState(false);
  const [newMedName, setNewMedName] = useState('');
  const [newMedGeneric, setNewMedGeneric] = useState('');
  const [newMedDosage, setNewMedDosage] = useState('');
  const [newMedStock, setNewMedStock] = useState('30');
  const [newMedUnit, setNewMedUnit] = useState('comp.');
  const [newMedDosePerIntake, setNewMedDosePerIntake] = useState('1');
  const [newMedTimes, setNewMedTimes] = useState('08:00, 20:00');
  const [newMedError, setNewMedError] = useState('');

  const resetNewMedForm = () => {
    setNewMedName('');
    setNewMedGeneric('');
    setNewMedDosage('');
    setNewMedStock('30');
    setNewMedUnit('comp.');
    setNewMedDosePerIntake('1');
    setNewMedTimes('08:00, 20:00');
    setNewMedError('');
  };

  const handleOpen = () => {
    setName('');
    setCondition('');
    setPrescriber('');
    setStartDate(getTodayIsoDate());
    setEndDate('');
    setStatus('activo');
    setSelectedMedIds([]);
    setInstructions('');
    setDropdownMedValue('');
    setShowNewMedForm(false);
    resetNewMedForm();
    setShowModal(true);
  };

  const handleDropdownSelect = (value: string) => {
    if (!value) return;
    if (value === '__new__') {
      setDropdownMedValue('');
      setShowNewMedForm(true);
      setNewMedError('');
      return;
    }
    setSelectedMedIds((prev) => (prev.includes(value) ? prev : [...prev, value]));
    setDropdownMedValue('');
  };

  const removeLinkedMed = (medId: string) => {
    setSelectedMedIds((prev) => prev.filter((id) => id !== medId));
  };

  const handleCreateAndLinkMed = () => {
    if (!newMedName.trim()) {
      setNewMedError('Ingresa el nombre comercial del medicamento.');
      return;
    }
    const times = newMedTimes
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const parsedStock = Math.max(0, Number(newMedStock) || 0);
    const createdId = onAddMedication({
      name: newMedName.trim(),
      genericName: newMedGeneric.trim(),
      presentation: 'Comprimidos',
      dosage: newMedDosage.trim(),
      stock: parsedStock,
      minStock: Math.min(8, Math.max(2, Math.floor(parsedStock * 0.25))),
      unit: newMedUnit.trim() || 'comp.',
      dosePerIntake: Math.max(0.25, Number(newMedDosePerIntake) || 1),
      scheduleTimes: times,
      notes: '',
    });

    setSelectedMedIds((prev) => (prev.includes(createdId) ? prev : [...prev, createdId]));
    setShowNewMedForm(false);
    resetNewMedForm();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onSaveTreatment({
      name: name.trim(),
      condition: condition.trim(),
      prescriber: prescriber.trim(),
      startDate,
      endDate,
      status,
      medicationIds: selectedMedIds,
      instructions: instructions.trim(),
    });
    setShowModal(false);
  };

  const linkedMedicationsList = medications.filter((m) => selectedMedIds.includes(m.id));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Tratamientos Médicos
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Esquemas terapéuticos e indicaciones vigentes para {profile.name}
          </p>
        </div>

        <button
          type="button"
          onClick={handleOpen}
          className="inline-flex h-11 items-center gap-2 rounded-xl bg-blue-600 px-4 text-sm font-semibold text-white hover:bg-blue-700 whitespace-nowrap"
        >
          <Plus className="h-4 w-4" />
          Nuevo tratamiento
        </button>
      </div>

      {treatments.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center dark:border-slate-800 dark:bg-slate-900">
          <ClipboardList className="mx-auto h-10 w-10 text-slate-300 dark:text-slate-600" />
          <p className="mt-3 text-sm font-semibold text-slate-900 dark:text-slate-100">
            Sin tratamientos registrados
          </p>
          <button
            type="button"
            onClick={handleOpen}
            className="mt-4 inline-flex h-10 items-center gap-2 rounded-xl bg-blue-600 px-4 text-xs font-semibold text-white hover:bg-blue-700"
          >
            <Plus className="h-4 w-4" />
            Crear tratamiento
          </button>
        </div>
      ) : (
        <div className="divide-y divide-slate-200 overflow-hidden rounded-2xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
          {treatments.map((trt) => {
            const linkedMeds = medications.filter((m) => trt.medicationIds.includes(m.id));
            return (
              <div key={trt.id} className="p-5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span
                        className={`font-semibold ${
                          trt.status === 'activo'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : trt.status === 'pausado'
                              ? 'text-amber-600 dark:text-amber-400'
                              : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {STATUS_LABELS[trt.status]}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {trt.startDate}
                        {trt.endDate ? ` → ${trt.endDate}` : ''}
                      </span>
                      {trt.prescriber && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{trt.prescriber}</span>
                        </>
                      )}
                    </div>
                    <h3 className="mt-1 text-base font-bold text-slate-900 dark:text-slate-100">
                      {trt.name}
                    </h3>
                    {trt.condition && (
                      <p className="mt-0.5 text-xs font-medium text-slate-600 dark:text-slate-300">
                        Diagnóstico / Motivo: {trt.condition}
                      </p>
                    )}
                    {trt.instructions && (
                      <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
                        {trt.instructions}
                      </p>
                    )}
                    {linkedMeds.length > 0 && (
                      <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                        Medicación asociada:{' '}
                        <span className="font-medium text-slate-700 dark:text-slate-200">
                          {linkedMeds.map((m) => m.name).join(' · ')}
                        </span>
                      </p>
                    )}
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <select
                      value={trt.status}
                      onChange={(e) => onUpdateStatus(trt.id, e.target.value as TreatmentStatus)}
                      className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                    >
                      <option value="activo">Activo</option>
                      <option value="pausado">En pausa</option>
                      <option value="completado">Completado</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => onDeleteTreatment(trt.id)}
                      aria-label={`Eliminar ${trt.name}`}
                      className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-400 hover:bg-red-50 hover:text-red-600 dark:border-slate-700 dark:hover:bg-red-950/40"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/70 sm:p-4 backdrop-blur-sm">
          <div className="flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl sm:rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
            <div className="flex shrink-0 items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Nuevo tratamiento
              </h3>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                aria-label="Cerrar"
                className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="flex flex-1 flex-col overflow-hidden">
              <div className="flex-1 space-y-3.5 overflow-y-auto p-5">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Nombre del tratamiento *
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Ej: Esquema antibiótico 7 días"
                    className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-800"
                  />
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Condición / Diagnóstico
                    </label>
                    <input
                      type="text"
                      value={condition}
                      onChange={(e) => setCondition(e.target.value)}
                      className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-800"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Profesional que indica
                    </label>
                    <input
                      type="text"
                      value={prescriber}
                      onChange={(e) => setPrescriber(e.target.value)}
                      className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-800"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Inicio
                    </label>
                    <input
                      type="date"
                      value={startDate}
                      onChange={(e) => setStartDate(e.target.value)}
                      className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 font-mono text-sm dark:border-slate-700 dark:bg-slate-800"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Fin estimado
                    </label>
                    <input
                      type="date"
                      value={endDate}
                      onChange={(e) => setEndDate(e.target.value)}
                      className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 font-mono text-sm dark:border-slate-700 dark:bg-slate-800"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="treatment-stock-select"
                    className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                  >
                    Vincular medicamentos del stock
                  </label>
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <select
                      id="treatment-stock-select"
                      value={dropdownMedValue}
                      onChange={(e) => handleDropdownSelect(e.target.value)}
                      className="h-10 flex-1 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                    >
                      <option value="">
                        {medications.length > 0
                          ? `Seleccionar medicamento del stock (${medications.length})...`
                          : 'Sin medicamentos en stock...'}
                      </option>
                      {medications.map((m) => {
                        const alreadyLinked = selectedMedIds.includes(m.id);
                        return (
                          <option key={m.id} value={m.id}>
                            {alreadyLinked ? '✓ ' : ''}
                            {m.name}
                            {m.dosage ? ` (${m.dosage})` : ''} — Stock: {m.stock} {m.unit}
                          </option>
                        );
                      })}
                      <option value="__new__">+ Agregar medicamento nuevo al stock...</option>
                    </select>

                    <button
                      type="button"
                      onClick={() => {
                        setShowNewMedForm((prev) => !prev);
                        setNewMedError('');
                      }}
                      className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-3 text-xs font-semibold text-blue-700 hover:bg-blue-100 dark:border-blue-800 dark:bg-blue-950/50 dark:text-blue-300 dark:hover:bg-blue-900/60 whitespace-nowrap"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Nuevo medicamento
                    </button>
                  </div>

                  {linkedMedicationsList.length > 0 && (
                    <ul className="mt-2.5 divide-y divide-slate-200 overflow-hidden rounded-xl border border-slate-200 bg-slate-50/70 dark:divide-slate-800 dark:border-slate-700 dark:bg-slate-800/50">
                      {linkedMedicationsList.map((med) => (
                        <li
                          key={med.id}
                          className="flex items-center justify-between gap-2 px-3 py-2 text-xs"
                        >
                          <div className="flex min-w-0 items-center gap-2">
                            <Pill className="h-3.5 w-3.5 shrink-0 text-blue-600 dark:text-blue-400" />
                            <span className="truncate font-semibold text-slate-800 dark:text-slate-100">
                              {med.name}
                            </span>
                            {med.dosage && (
                              <span className="shrink-0 text-slate-500 dark:text-slate-400">
                                {med.dosage}
                              </span>
                            )}
                            <span className="shrink-0 font-mono tabular-nums text-slate-500 dark:text-slate-400">
                              · {med.stock} {med.unit}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => removeLinkedMed(med.id)}
                            aria-label={`Quitar ${med.name}`}
                            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40 dark:hover:text-red-400"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}

                  {showNewMedForm && (
                    <div className="mt-3 space-y-3 rounded-xl border border-blue-200 bg-blue-50/50 p-3.5 dark:border-blue-900/70 dark:bg-blue-950/20">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                          Nuevo medicamento en stock
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setShowNewMedForm(false);
                            setNewMedError('');
                          }}
                          className="text-xs font-semibold text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200"
                        >
                          Cerrar
                        </button>
                      </div>

                      {newMedError && (
                        <p className="text-xs font-medium text-red-600 dark:text-red-400">
                          {newMedError}
                        </p>
                      )}

                      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                        <div>
                          <label className="mb-1 block text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                            Nombre comercial *
                          </label>
                          <input
                            type="text"
                            value={newMedName}
                            onChange={(e) => {
                              setNewMedName(e.target.value);
                              if (newMedError) setNewMedError('');
                            }}
                            placeholder="Ej: Amoxicilina 500 mg"
                            className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-800"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                            Principio activo / Droga
                          </label>
                          <input
                            type="text"
                            value={newMedGeneric}
                            onChange={(e) => setNewMedGeneric(e.target.value)}
                            placeholder="Ej: Amoxicilina"
                            className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-800"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                        <div>
                          <label className="mb-1 block text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                            Dosis
                          </label>
                          <input
                            type="text"
                            value={newMedDosage}
                            onChange={(e) => setNewMedDosage(e.target.value)}
                            placeholder="500 mg"
                            className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-800"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                            Stock inicial
                          </label>
                          <input
                            type="number"
                            min="0"
                            step="0.5"
                            value={newMedStock}
                            onChange={(e) => setNewMedStock(e.target.value)}
                            className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 font-mono text-xs dark:border-slate-700 dark:bg-slate-800"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                            Unidad
                          </label>
                          <input
                            type="text"
                            value={newMedUnit}
                            onChange={(e) => setNewMedUnit(e.target.value)}
                            placeholder="comp."
                            className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-800"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                            Por toma
                          </label>
                          <input
                            type="number"
                            min="0.25"
                            step="0.25"
                            value={newMedDosePerIntake}
                            onChange={(e) => setNewMedDosePerIntake(e.target.value)}
                            className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 font-mono text-xs dark:border-slate-700 dark:bg-slate-800"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="mb-1 block text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                          Horarios (separados por coma)
                        </label>
                        <input
                          type="text"
                          value={newMedTimes}
                          onChange={(e) => setNewMedTimes(e.target.value)}
                          placeholder="08:00, 20:00"
                          className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 font-mono text-xs dark:border-slate-700 dark:bg-slate-800"
                        />
                      </div>

                      <div className="flex justify-end gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => {
                            setShowNewMedForm(false);
                            setNewMedError('');
                          }}
                          className="h-8 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                        >
                          Cancelar
                        </button>
                        <button
                          type="button"
                          onClick={handleCreateAndLinkMed}
                          className="inline-flex h-8 items-center gap-1 rounded-lg bg-blue-600 px-3 text-xs font-semibold text-white hover:bg-blue-700 whitespace-nowrap"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          Guardar y vincular
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Instrucciones
                  </label>
                  <textarea
                    rows={2}
                    value={instructions}
                    onChange={(e) => setInstructions(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-white p-3 text-sm dark:border-slate-700 dark:bg-slate-800"
                  />
                </div>
              </div>

              <div className="flex shrink-0 justify-end gap-2 border-t border-slate-200 px-5 py-3.5 dark:border-slate-800">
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
