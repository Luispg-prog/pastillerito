import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Edit3,
  Minus,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { Medication, MedicationForm, Treatment } from '../types/medicontrol';
import {
  daysUntilDate,
  estimateCoverageDays,
  formatShortDate,
  generateId,
  getTodayISO,
} from '../utils/storage';

const FORMS: MedicationForm[] = [
  'Comprimidos',
  'Cápsulas',
  'Jarabe / Solución',
  'Gotas',
  'Inyectable',
  'Inhalador',
  'Crema / Tópico',
  'Sobres',
];

const DEFAULT_UNIT_BY_FORM: Record<MedicationForm, string> = {
  Comprimidos: 'comp.',
  Cápsulas: 'cáps.',
  'Jarabe / Solución': 'ml',
  Gotas: 'ml',
  Inyectable: 'amp.',
  Inhalador: 'dosis',
  'Crema / Tópico': 'g',
  Sobres: 'sobres',
};

interface StockViewProps {
  profileId: string;
  medications: Medication[];
  treatments: Treatment[];
  openAddTrigger?: number;
  onAddMedication: (med: Medication) => void;
  onUpdateMedication: (med: Medication) => void;
  onDeleteMedication: (id: string) => void;
  onAdjustStock: (id: string, delta: number) => void;
}

type StockFilter = 'todos' | 'bajo' | 'vencer' | 'receta';

export const StockView: React.FC<StockViewProps> = ({
  profileId,
  medications,
  treatments,
  openAddTrigger,
  onAddMedication,
  onUpdateMedication,
  onDeleteMedication,
  onAdjustStock,
}) => {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<StockFilter>('todos');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingMed, setEditingMed] = useState<Medication | null>(null);

  // Sync external quick-add trigger
  React.useEffect(() => {
    if (openAddTrigger && openAddTrigger > 0) {
      setEditingMed(null);
      setModalOpen(true);
    }
  }, [openAddTrigger]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return medications.filter((m) => {
      const matchesQuery =
        !q ||
        m.name.toLowerCase().includes(q) ||
        m.activeIngredient.toLowerCase().includes(q) ||
        m.storageLocation.toLowerCase().includes(q);
      if (!matchesQuery) return false;
      if (filter === 'bajo') return m.stock <= m.minStock;
      if (filter === 'vencer') return daysUntilDate(m.expirationDate) <= 45;
      if (filter === 'receta') return m.requiresPrescription;
      return true;
    });
  }, [medications, search, filter]);

  const openNew = () => {
    setEditingMed(null);
    setModalOpen(true);
  };

  const openEdit = (med: Medication) => {
    setEditingMed(med);
    setModalOpen(true);
  };

  return (
    <div className="space-y-6">
      {/* Controls Bar */}
      <div className="flex flex-col gap-4 rounded-2xl border border-slate-200/90 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por nombre, principio activo o ubicación..."
            className="min-h-[42px] w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white dark:focus:bg-slate-950 focus:outline-none dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-100"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800/80 overflow-x-auto">
            {(
              [
                { id: 'todos', label: 'Todos' },
                { id: 'bajo', label: 'Stock bajo' },
                { id: 'vencer', label: 'Por vencer' },
                { id: 'receta', label: 'Con receta' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`min-h-[34px] rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  filter === tab.id
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={openNew}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-blue-700 whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            Nuevo medicamento
          </button>
        </div>
      </div>

      {/* Inventory List / Table */}
      <div className="rounded-2xl border border-slate-200/90 bg-white overflow-hidden dark:border-slate-800 dark:bg-slate-900">
        {filtered.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
              No se encontraron medicamentos
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Ajustá el filtro o agregá un nuevo medicamento al inventario de este perfil.
            </p>
            <button
              type="button"
              onClick={openNew}
              className="mt-4 inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
            >
              <Plus className="h-4 w-4" />
              Agregar medicamento
            </button>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
            {filtered.map((med) => {
              const daysExp = daysUntilDate(med.expirationDate);
              const isExpired = daysExp <= 0;
              const isExpiring = daysExp > 0 && daysExp <= 45;
              const isLow = med.stock <= med.minStock;
              const coverage = estimateCoverageDays(med, treatments);

              return (
                <div
                  key={med.id}
                  className="flex flex-col gap-4 px-6 py-4 transition-colors hover:bg-slate-50/70 dark:hover:bg-slate-800/30 lg:flex-row lg:items-center lg:justify-between"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
                      <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                        {med.name}
                      </h3>
                      <span className="font-mono text-xs font-semibold text-blue-700 dark:text-blue-400">
                        {med.concentration}
                      </span>
                      {(isLow || isExpired || isExpiring) && (
                        <span
                          className={`inline-flex items-center gap-1 text-xs font-semibold ${
                            isExpired || med.stock === 0
                              ? 'text-rose-700 dark:text-rose-400'
                              : 'text-amber-700 dark:text-amber-400'
                          }`}
                        >
                          <AlertTriangle className="h-3.5 w-3.5" />
                          {isExpired
                            ? 'Vencido'
                            : med.stock === 0
                              ? 'Sin stock'
                              : isLow && isExpiring
                                ? 'Stock bajo y próximo a vencer'
                                : isLow
                                  ? `Bajo mínimo (${med.minStock})`
                                  : `Vence en ${daysExp} días`}
                        </span>
                      )}
                    </div>

                    <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
                      <span>{med.activeIngredient}</span>
                      <span aria-hidden="true">·</span>
                      <span>{med.form}</span>
                      {med.storageLocation && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{med.storageLocation}</span>
                        </>
                      )}
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        Vence {formatShortDate(med.expirationDate)}
                      </span>
                      {med.batchNumber && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono">Lote {med.batchNumber}</span>
                        </>
                      )}
                      {med.requiresPrescription && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-medium text-slate-700 dark:text-slate-300">
                            Bajo receta
                          </span>
                        </>
                      )}
                    </div>

                    {med.notes && (
                      <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 line-clamp-1">
                        {med.notes}
                      </p>
                    )}
                  </div>

                  {/* Stock Controls & Actions */}
                  <div className="flex flex-wrap items-center justify-between gap-4 lg:justify-end">
                    {coverage !== null && (
                      <div className="text-left lg:text-right">
                        <div className="text-[11px] text-slate-400 dark:text-slate-500">
                          Cobertura est.
                        </div>
                        <div className="font-mono text-xs font-semibold text-slate-700 tabular-nums dark:text-slate-300">
                          ~{coverage} días
                        </div>
                      </div>
                    )}

                    <div className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50/70 p-1 dark:border-slate-700 dark:bg-slate-950/60">
                      <button
                        type="button"
                        onClick={() => onAdjustStock(med.id, -1)}
                        aria-label={`Restar 1 ${med.unitLabel} de ${med.name}`}
                        className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-600 transition-colors hover:bg-white hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <div className="min-w-[74px] px-2 text-center font-mono text-sm font-bold text-slate-900 tabular-nums dark:text-slate-100">
                        {med.stock}{' '}
                        <span className="text-xs font-normal text-slate-500">
                          {med.unitLabel}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => onAdjustStock(med.id, 1)}
                        aria-label={`Sumar 1 ${med.unitLabel} de ${med.name}`}
                        className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-600 transition-colors hover:bg-white hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEdit(med)}
                        aria-label={`Editar ${med.name}`}
                        className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
                      >
                        <Edit3 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteMedication(med.id)}
                        aria-label={`Eliminar ${med.name}`}
                        className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 dark:hover:text-rose-400"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {modalOpen && (
        <MedicationModal
          profileId={profileId}
          medication={editingMed}
          onSave={(med) => {
            if (editingMed) {
              onUpdateMedication(med);
            } else {
              onAddMedication(med);
            }
            setModalOpen(false);
          }}
          onClose={() => setModalOpen(false)}
        />
      )}
    </div>
  );
};

interface MedicationModalProps {
  profileId: string;
  medication: Medication | null;
  onSave: (med: Medication) => void;
  onClose: () => void;
}

const MedicationModal: React.FC<MedicationModalProps> = ({
  profileId,
  medication,
  onSave,
  onClose,
}) => {
  const [name, setName] = useState(medication?.name ?? '');
  const [activeIngredient, setActiveIngredient] = useState(
    medication?.activeIngredient ?? ''
  );
  const [concentration, setConcentration] = useState(medication?.concentration ?? '');
  const [form, setForm] = useState<MedicationForm>(medication?.form ?? 'Comprimidos');
  const [unitLabel, setUnitLabel] = useState(medication?.unitLabel ?? 'comp.');
  const [stock, setStock] = useState(String(medication?.stock ?? 20));
  const [minStock, setMinStock] = useState(String(medication?.minStock ?? 5));
  const [expirationDate, setExpirationDate] = useState(
    medication?.expirationDate ?? getTodayISO()
  );
  const [batchNumber, setBatchNumber] = useState(medication?.batchNumber ?? '');
  const [storageLocation, setStorageLocation] = useState(
    medication?.storageLocation ?? 'Botiquín Principal'
  );
  const [requiresPrescription, setRequiresPrescription] = useState(
    medication?.requiresPrescription ?? false
  );
  const [notes, setNotes] = useState(medication?.notes ?? '');

  const handleFormChange = (nextForm: MedicationForm) => {
    setForm(nextForm);
    if (!medication) {
      setUnitLabel(DEFAULT_UNIT_BY_FORM[nextForm]);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onSave({
      id: medication?.id ?? generateId('med'),
      profileId,
      name: name.trim(),
      activeIngredient: activeIngredient.trim() || name.trim(),
      concentration: concentration.trim() || 'Estándar',
      form,
      unitLabel: unitLabel.trim() || 'u.',
      stock: Math.max(0, parseFloat(stock) || 0),
      minStock: Math.max(0, parseFloat(minStock) || 0),
      expirationDate,
      batchNumber: batchNumber.trim(),
      storageLocation: storageLocation.trim(),
      requiresPrescription,
      notes: notes.trim(),
      updatedAt: new Date().toISOString(),
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 p-0 backdrop-blur-sm sm:items-center sm:p-4">
      <div className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-t-3xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900 sm:rounded-2xl">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4 dark:border-slate-800">
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
            {medication ? 'Editar medicamento' : 'Registrar medicamento en stock'}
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
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Nombre comercial / producto *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ej. Losartán Potásico"
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:bg-white dark:focus:bg-slate-950 focus:outline-none dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Principio activo (droga)
              </label>
              <input
                type="text"
                value={activeIngredient}
                onChange={(e) => setActiveIngredient(e.target.value)}
                placeholder="Ej. Losartán"
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:bg-white dark:focus:bg-slate-950 focus:outline-none dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-100"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Concentración
              </label>
              <input
                type="text"
                value={concentration}
                onChange={(e) => setConcentration(e.target.value)}
                placeholder="Ej. 50 mg"
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 font-mono text-sm text-slate-900 focus:border-blue-600 focus:bg-white dark:focus:bg-slate-950 focus:outline-none dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Forma farmacéutica
              </label>
              <select
                value={form}
                onChange={(e) => handleFormChange(e.target.value as MedicationForm)}
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:bg-white dark:focus:bg-slate-950 focus:outline-none dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-100"
              >
                {FORMS.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Unidad de medida
              </label>
              <input
                type="text"
                value={unitLabel}
                onChange={(e) => setUnitLabel(e.target.value)}
                placeholder="comp., ml, cáps."
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:bg-white dark:focus:bg-slate-950 focus:outline-none dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-100"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Stock actual
              </label>
              <input
                type="number"
                step="0.5"
                min="0"
                value={stock}
                onChange={(e) => setStock(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2.5 font-mono text-sm text-slate-900 focus:border-blue-600 focus:bg-white dark:focus:bg-slate-950 focus:outline-none dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Alerta mínimo
              </label>
              <input
                type="number"
                step="0.5"
                min="0"
                value={minStock}
                onChange={(e) => setMinStock(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2.5 font-mono text-sm text-slate-900 focus:border-blue-600 focus:bg-white dark:focus:bg-slate-950 focus:outline-none dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-100"
              />
            </div>

            <div className="col-span-2">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Fecha de vencimiento
              </label>
              <input
                type="date"
                required
                value={expirationDate}
                onChange={(e) => setExpirationDate(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2.5 font-mono text-sm text-slate-900 focus:border-blue-600 focus:bg-white dark:focus:bg-slate-950 focus:outline-none dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-100"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Ubicación física
              </label>
              <input
                type="text"
                value={storageLocation}
                onChange={(e) => setStorageLocation(e.target.value)}
                placeholder="Botiquín, heladera, estuche..."
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:bg-white dark:focus:bg-slate-950 focus:outline-none dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Número de lote
              </label>
              <input
                type="text"
                value={batchNumber}
                onChange={(e) => setBatchNumber(e.target.value)}
                placeholder="Opcional"
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 font-mono text-sm text-slate-900 focus:border-blue-600 focus:bg-white dark:focus:bg-slate-950 focus:outline-none dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-100"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Indicaciones / Notas de conservación
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ej. Mantener entre 2 °C y 8 °C, tomar con alimentos..."
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:bg-white dark:focus:bg-slate-950 focus:outline-none dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-100"
            />
          </div>

          <label className="flex cursor-pointer items-center gap-2.5 text-sm text-slate-700 dark:text-slate-300">
            <input
              type="checkbox"
              checked={requiresPrescription}
              onChange={(e) => setRequiresPrescription(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-600"
            />
            Requiere receta médica archivada / renovable
          </label>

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
              className="min-h-[44px] rounded-xl bg-blue-600 px-5 py-2 text-sm font-semibold text-white shadow-xs hover:bg-blue-700"
            >
              {medication ? 'Guardar cambios' : 'Agregar al stock'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
