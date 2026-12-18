import React, {useMemo, useState} from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Edit3,
  FileDown,
  PackagePlus,
  Pill,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {IntakeLog, Medication, Profile} from '../types';
import {exportMedicationsPdf} from '../utils/pdfExport';

interface MedicationsViewProps {
  profile: Profile;
  medications: Medication[];
  intakeLogs: IntakeLog[];
  onLogIntake: (medicationId: string) => void;
  onRestock: (medicationId: string, amount: number) => void;
  onSaveMedication: (med: Omit<Medication, 'id' | 'profileId' | 'updatedAt'>, editId?: string) => void;
  onDeleteMedication: (medId: string) => void;
}

export const MedicationsView: React.FC<MedicationsViewProps> = ({
  profile,
  medications,
  intakeLogs,
  onLogIntake,
  onRestock,
  onSaveMedication,
  onDeleteMedication,
}) => {
  const [search, setSearch] = useState('');
  const [filterMode, setFilterMode] = useState<'all' | 'low'>('all');
  const [showMedModal, setShowMedModal] = useState(false);
  const [editingMed, setEditingMed] = useState<Medication | null>(null);
  const [restockTarget, setRestockTarget] = useState<Medication | null>(null);
  const [restockQty, setRestockQty] = useState('20');

  // Form state
  const [name, setName] = useState('');
  const [genericName, setGenericName] = useState('');
  const [presentation, setPresentation] = useState('Comprimidos');
  const [dosage, setDosage] = useState('');
  const [stock, setStock] = useState('30');
  const [minStock, setMinStock] = useState('8');
  const [unit, setUnit] = useState('comp.');
  const [dosePerIntake, setDosePerIntake] = useState('1');
  const [scheduleTimesText, setScheduleTimesText] = useState('08:00, 20:00');
  const [notes, setNotes] = useState('');

  const openNewModal = () => {
    setEditingMed(null);
    setName('');
    setGenericName('');
    setPresentation('Comprimidos');
    setDosage('');
    setStock('30');
    setMinStock('8');
    setUnit('comp.');
    setDosePerIntake('1');
    setScheduleTimesText('08:00, 20:00');
    setNotes('');
    setShowMedModal(true);
  };

  const openEditModal = (med: Medication) => {
    setEditingMed(med);
    setName(med.name);
    setGenericName(med.genericName);
    setPresentation(med.presentation);
    setDosage(med.dosage);
    setStock(String(med.stock));
    setMinStock(String(med.minStock));
    setUnit(med.unit);
    setDosePerIntake(String(med.dosePerIntake));
    setScheduleTimesText(med.scheduleTimes.join(', '));
    setNotes(med.notes);
    setShowMedModal(true);
  };

  const handleSaveForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const times = scheduleTimesText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    onSaveMedication(
      {
        name: name.trim(),
        genericName: genericName.trim(),
        presentation: presentation.trim() || 'Comprimidos',
        dosage: dosage.trim(),
        stock: Math.max(0, Number(stock) || 0),
        minStock: Math.max(0, Number(minStock) || 0),
        unit: unit.trim() || 'u.',
        dosePerIntake: Math.max(0.25, Number(dosePerIntake) || 1),
        scheduleTimes: times,
        notes: notes.trim(),
      },
      editingMed?.id
    );
    setShowMedModal(false);
  };

  const lowStockCount = useMemo(
    () => medications.filter((m) => m.stock <= m.minStock).length,
    [medications]
  );

  const filteredMeds = useMemo(() => {
    const q = search.trim().toLowerCase();
    return medications.filter((m) => {
      if (filterMode === 'low' && m.stock > m.minStock) return false;
      if (!q) return true;
      return (
        m.name.toLowerCase().includes(q) ||
        m.genericName.toLowerCase().includes(q) ||
        m.notes.toLowerCase().includes(q)
      );
    });
  }, [medications, search, filterMode]);

  const recentLogs = useMemo(
    () =>
      [...intakeLogs]
        .sort((a, b) => b.takenAt.localeCompare(a.takenAt))
        .slice(0, 8),
    [intakeLogs]
  );

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Stock y Tomas de Medicamentos
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {medications.length} medicamentos activos · {lowStockCount} con stock bajo en {profile.name}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => exportMedicationsPdf(profile, medications)}
            disabled={medications.length === 0}
            className="inline-flex h-11 items-center gap-2 rounded-xl border border-blue-200 bg-blue-50/70 px-4 text-sm font-semibold text-blue-700 hover:bg-blue-100/80 disabled:opacity-50 dark:border-blue-800/70 dark:bg-blue-950/40 dark:text-blue-300 dark:hover:bg-blue-900/50 whitespace-nowrap"
          >
            <FileDown className="h-4 w-4" />
            Exportar PDF
          </button>
          <button
            type="button"
            onClick={openNewModal}
            className="inline-flex h-11 items-center gap-2 rounded-xl bg-blue-600 px-4 text-sm font-semibold text-white hover:bg-blue-700 whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            Nuevo medicamento
          </button>
        </div>
      </div>

      {/* KPI Summary Row */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Medicamentos</p>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
            {medications.length}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Stock bajo</p>
          <p
            className={`mt-1 font-mono text-2xl font-bold tabular-nums ${
              lowStockCount > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-600 dark:text-emerald-400'
            }`}
          >
            {lowStockCount}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Tomas registradas</p>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
            {intakeLogs.length}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Unidades totales</p>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
            {medications.reduce((sum, m) => sum + m.stock, 0)}
          </p>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 sm:max-w-sm">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar medicamento o droga..."
            className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          />
        </div>
        <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
          <button
            type="button"
            onClick={() => setFilterMode('all')}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
              filterMode === 'all'
                ? 'bg-blue-600 text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            Todos ({medications.length})
          </button>
          <button
            type="button"
            onClick={() => setFilterMode('low')}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
              filterMode === 'low'
                ? 'bg-blue-600 text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            Reponer ({lowStockCount})
          </button>
        </div>
      </div>

      {/* Main Grid: Meds + Recent Intakes */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          {filteredMeds.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center dark:border-slate-800 dark:bg-slate-900">
              <Pill className="mx-auto h-9 w-9 text-slate-300 dark:text-slate-600" />
              <p className="mt-3 text-sm font-semibold text-slate-900 dark:text-slate-100">
                No hay medicamentos para mostrar
              </p>
              <button
                type="button"
                onClick={openNewModal}
                className="mt-4 inline-flex h-10 items-center gap-2 rounded-xl bg-blue-600 px-4 text-xs font-semibold text-white hover:bg-blue-700"
              >
                <Plus className="h-4 w-4" />
                Agregar medicamento
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-200 overflow-hidden rounded-2xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
              {filteredMeds.map((med) => {
                const isOut = med.stock <= 0;
                const isLow = med.stock <= med.minStock;
                const dailyUsage = med.dosePerIntake * Math.max(1, med.scheduleTimes.length);
                const estDays = dailyUsage > 0 ? Math.floor(med.stock / dailyUsage) : 0;

                return (
                  <div key={med.id} className="p-5">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                          <span>{med.genericName || med.presentation}</span>
                          <span aria-hidden="true">·</span>
                          <span>{med.dosage}</span>
                          {med.scheduleTimes.length > 0 && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="inline-flex items-center gap-1 font-mono">
                                <Clock className="h-3 w-3" />
                                {med.scheduleTimes.join(' / ')}
                              </span>
                            </>
                          )}
                        </div>
                        <h3 className="mt-1 text-base font-bold text-slate-900 dark:text-slate-100">
                          {med.name}
                        </h3>
                        {med.notes && (
                          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{med.notes}</p>
                        )}
                      </div>

                      <div className="text-right">
                        <div className="font-mono text-xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
                          {med.stock}{' '}
                          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                            {med.unit}
                          </span>
                        </div>
                        <div className="mt-0.5 flex items-center justify-end gap-1 text-xs font-medium">
                          {isOut ? (
                            <span className="inline-flex items-center gap-1 text-red-600 dark:text-red-400">
                              <AlertTriangle className="h-3.5 w-3.5" />
                              Sin stock
                            </span>
                          ) : isLow ? (
                            <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400">
                              <AlertTriangle className="h-3.5 w-3.5" />
                              Stock bajo · ~{estDays}d
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              ~{estDays} días restantes
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        Dosis por toma:{' '}
                        <strong className="font-mono text-slate-700 dark:text-slate-200">
                          {med.dosePerIntake} {med.unit}
                        </strong>
                      </span>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onLogIntake(med.id)}
                          disabled={med.stock < med.dosePerIntake}
                          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-blue-600 px-3 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-40 whitespace-nowrap"
                        >
                          Registrar toma (-{med.dosePerIntake})
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setRestockTarget(med);
                            setRestockQty('20');
                          }}
                          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50/70 px-3 text-xs font-semibold text-blue-700 hover:bg-blue-100/80 dark:border-blue-800/70 dark:bg-blue-950/40 dark:text-blue-300 dark:hover:bg-blue-900/50 whitespace-nowrap"
                        >
                          <PackagePlus className="h-3.5 w-3.5" />
                          Reponer
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditModal(med)}
                          aria-label={`Editar ${med.name}`}
                          className="flex h-9 w-9 items-center justify-center rounded-lg border border-blue-200 bg-blue-50/70 text-blue-700 hover:bg-blue-100/80 dark:border-blue-800/70 dark:bg-blue-950/40 dark:text-blue-300 dark:hover:bg-blue-900/50"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteMedication(med.id)}
                          aria-label={`Eliminar ${med.name}`}
                          className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-400 hover:border-red-200 hover:bg-red-50 hover:text-red-600 dark:border-slate-700 dark:hover:bg-red-950/40 dark:hover:text-red-400"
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
        </div>

        {/* Recent Intake History */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
            Últimas tomas registradas
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Cada toma descuenta automáticamente del stock.
          </p>

          {recentLogs.length === 0 ? (
            <p className="mt-6 text-center text-xs text-slate-400">
              Aún no registraste tomas para este perfil.
            </p>
          ) : (
            <ul className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
              {recentLogs.map((log) => (
                <li key={log.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-800 dark:text-slate-200">
                      {log.medicationName}
                    </p>
                    <p className="font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                      {new Date(log.takenAt).toLocaleString('es-AR', {
                        day: '2-digit',
                        month: '2-digit',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </p>
                  </div>
                  <span className="shrink-0 font-mono text-xs font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
                    -{log.doseTaken} {log.unit}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* Add/Edit Medication Modal */}
      {showMedModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/70 sm:p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-t-3xl sm:rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3 dark:border-slate-800">
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                {editingMed ? 'Editar medicamento' : 'Nuevo medicamento'}
              </h3>
              <button
                type="button"
                onClick={() => setShowMedModal(false)}
                className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveForm} className="mt-4 space-y-3.5">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Nombre comercial *
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Ej: Losartán 50 mg"
                    className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Principio activo / Droga
                  </label>
                  <input
                    type="text"
                    value={genericName}
                    onChange={(e) => setGenericName(e.target.value)}
                    placeholder="Ej: Losartán potásico"
                    className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-800"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Dosis
                  </label>
                  <input
                    type="text"
                    value={dosage}
                    onChange={(e) => setDosage(e.target.value)}
                    placeholder="50 mg"
                    className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Stock actual
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.5"
                    value={stock}
                    onChange={(e) => setStock(e.target.value)}
                    className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 font-mono text-sm dark:border-slate-700 dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Alerta mínima
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={minStock}
                    onChange={(e) => setMinStock(e.target.value)}
                    className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 font-mono text-sm dark:border-slate-700 dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Unidad
                  </label>
                  <input
                    type="text"
                    value={unit}
                    onChange={(e) => setUnit(e.target.value)}
                    placeholder="comp."
                    className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-800"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Cantidad por toma
                  </label>
                  <input
                    type="number"
                    min="0.25"
                    step="0.25"
                    value={dosePerIntake}
                    onChange={(e) => setDosePerIntake(e.target.value)}
                    className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 font-mono text-sm dark:border-slate-700 dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Horarios (separados por coma)
                  </label>
                  <input
                    type="text"
                    value={scheduleTimesText}
                    onChange={(e) => setScheduleTimesText(e.target.value)}
                    placeholder="08:00, 20:00"
                    className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 font-mono text-sm dark:border-slate-700 dark:bg-slate-800"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Indicaciones / Notas
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Ej: Tomar después del desayuno"
                  className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowMedModal(false)}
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

      {/* Restock Modal */}
      {restockTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-800 dark:bg-slate-900">
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Reponer stock — {restockTarget.name}
            </h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Stock actual: {restockTarget.stock} {restockTarget.unit}
            </p>
            <div className="mt-4">
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Cantidad a sumar ({restockTarget.unit})
              </label>
              <input
                type="number"
                min="1"
                value={restockQty}
                onChange={(e) => setRestockQty(e.target.value)}
                className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 font-mono text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRestockTarget(null)}
                className="h-10 rounded-xl border border-slate-200 px-4 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-300"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  const amt = Number(restockQty) || 0;
                  if (amt > 0) onRestock(restockTarget.id, amt);
                  setRestockTarget(null);
                }}
                className="h-10 rounded-xl bg-blue-600 px-4 text-xs font-semibold text-white hover:bg-blue-700"
              >
                Sumar stock
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
