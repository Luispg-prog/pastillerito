import React, {useMemo, useState} from 'react';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  History,
  Layers,
  Plus,
  X,
} from 'lucide-react';
import {Medication, MedicationBatchEventType} from '../types';
import {
  formatMedicationTitle,
  getBatchExpirationStatus,
  sortBatchesFEFO,
} from '../utils/storage';

interface MedicationBatchesModalProps {
  medication: Medication;
  onAddBatch: (
    medicationId: string,
    batch: {lotNumber: string; quantity: number; expirationDate: string; notes?: string}
  ) => void;
  onClose: () => void;
}

const EVENT_LABELS: Record<MedicationBatchEventType, string> = {
  alta: 'Alta de lote',
  reposicion: 'Reposición',
  consumo: 'Toma registrada',
  ajuste: 'Ajuste de stock',
  eliminado: 'Lote quitado',
};

export const MedicationBatchesModal: React.FC<MedicationBatchesModalProps> = ({
  medication,
  onAddBatch,
  onClose,
}) => {
  const [tab, setTab] = useState<'batches' | 'history'>('batches');
  const [lotNumber, setLotNumber] = useState('');
  const [quantity, setQuantity] = useState('30');
  const [expirationDate, setExpirationDate] = useState('');
  const [notes, setNotes] = useState('');

  const orderedBatches = useMemo(
    () => sortBatchesFEFO(medication.batches ?? []),
    [medication.batches]
  );

  const activeBatchesCount = useMemo(
    () => orderedBatches.filter((b) => b.remainingQuantity > 0).length,
    [orderedBatches]
  );

  const historyEvents = useMemo(
    () =>
      [...(medication.batchHistory ?? [])].sort((a, b) =>
        b.occurredAt.localeCompare(a.occurredAt)
      ),
    [medication.batchHistory]
  );

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const qty = Number(quantity) || 0;
    if (qty <= 0) return;
    onAddBatch(medication.id, {
      lotNumber: lotNumber.trim() || 'Sin lote',
      quantity: qty,
      expirationDate: expirationDate.trim(),
      notes: notes.trim() || undefined,
    });
    setLotNumber('');
    setQuantity('30');
    setExpirationDate('');
    setNotes('');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/75 sm:p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={`Lotes e historial de ${formatMedicationTitle(medication)}`}
    >
      <div className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl sm:rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <div className="min-w-0">
            <h2 className="truncate text-base font-bold text-slate-900 dark:text-slate-100">
              Lotes e historial — {formatMedicationTitle(medication)}
            </h2>
            <p className="mt-0.5 font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
              Stock total: <strong className="text-slate-800 dark:text-slate-200">{medication.stock} {medication.unit}</strong> · {activeBatchesCount} {activeBatchesCount === 1 ? 'lote activo' : 'lotes activos'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar lotes e historial"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Add New Batch Form */}
        <form
          onSubmit={handleAdd}
          className="border-b border-slate-200 bg-slate-50/80 px-5 py-4 dark:border-slate-800 dark:bg-slate-950/40"
        >
          <p className="mb-2.5 text-xs font-bold text-slate-800 dark:text-slate-200">
            Agregar nuevo lote al stock
          </p>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-4">
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                N.º de lote *
              </label>
              <input
                type="text"
                required
                value={lotNumber}
                onChange={(e) => setLotNumber(e.target.value)}
                placeholder="Ej: L2504A"
                className="h-9 w-full rounded-xl border border-slate-200 bg-white px-2.5 font-mono text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                Cantidad ({medication.unit}) *
              </label>
              <input
                type="number"
                required
                min="0.25"
                step="0.25"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                className="h-9 w-full rounded-xl border border-slate-200 bg-white px-2.5 font-mono text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                Vencimiento
              </label>
              <input
                type="date"
                value={expirationDate}
                onChange={(e) => setExpirationDate(e.target.value)}
                className="h-9 w-full rounded-xl border border-slate-200 bg-white px-2.5 font-mono text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div className="flex items-end">
              <button
                type="submit"
                className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-3 text-xs font-semibold text-white hover:bg-blue-700 whitespace-nowrap"
              >
                <Plus className="h-3.5 w-3.5" />
                Agregar lote
              </button>
            </div>
          </div>
          <div className="mt-2">
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Nota opcional (ej: Farmacia Central, caja nueva)"
              className="h-8 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-800 placeholder:text-slate-400 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
          </div>
        </form>

        {/* Sub-tabs: Batches vs History */}
        <div className="flex items-center gap-1 border-b border-slate-200 px-5 py-2.5 dark:border-slate-800">
          <button
            type="button"
            onClick={() => setTab('batches')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
              tab === 'batches'
                ? 'bg-blue-600 text-white'
                : 'text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800'
            }`}
          >
            <Layers className="h-3.5 w-3.5" />
            Lotes registrados ({orderedBatches.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('history')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
              tab === 'history'
                ? 'bg-blue-600 text-white'
                : 'text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800'
            }`}
          >
            <History className="h-3.5 w-3.5" />
            Historial de movimientos ({historyEvents.length})
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-5">
          {tab === 'batches' ? (
            orderedBatches.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 p-8 text-center dark:border-slate-800">
                <Layers className="mx-auto h-7 w-7 text-slate-300 dark:text-slate-600" />
                <p className="mt-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Este medicamento aún no tiene lotes individuales cargados
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Agrega un número de lote arriba para controlar cantidades y fechas de vencimiento.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-200 overflow-hidden rounded-xl border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
                {orderedBatches.map((batch) => {
                  const isDepleted = batch.remainingQuantity <= 0;
                  const expStatus = getBatchExpirationStatus(batch.expirationDate);
                  return (
                    <div
                      key={batch.id}
                      className={`flex flex-wrap items-center justify-between gap-3 p-3.5 ${
                        isDepleted ? 'bg-slate-50/75 opacity-75 dark:bg-slate-950/40' : ''
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-sm font-bold text-slate-900 dark:text-slate-100">
                            Lote {batch.lotNumber || 'Sin número'}
                          </span>
                          {batch.expirationDate && (
                            <span
                              className={`inline-flex items-center gap-1 font-mono text-xs font-semibold ${
                                isDepleted
                                  ? 'text-slate-500 dark:text-slate-400'
                                  : expStatus === 'expired'
                                    ? 'text-red-600 dark:text-red-400'
                                    : expStatus === 'expiring_soon'
                                      ? 'text-amber-600 dark:text-amber-400'
                                      : 'text-slate-600 dark:text-slate-300'
                              }`}
                            >
                              <Calendar className="h-3 w-3" />
                              Vto: {batch.expirationDate}
                              {!isDepleted && expStatus === 'expired' && ' (Vencido)'}
                              {!isDepleted && expStatus === 'expiring_soon' && ' (Próx. a vencer)'}
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                          Ingresado el {new Date(batch.addedAt).toLocaleDateString('es-AR')}
                          {batch.notes ? ` · ${batch.notes}` : ''}
                        </p>
                      </div>

                      <div className="text-right">
                        <p className="font-mono text-sm font-bold tabular-nums text-slate-900 dark:text-slate-100">
                          {batch.remainingQuantity} / {batch.initialQuantity} {medication.unit}
                        </p>
                        <p className="mt-0.5 inline-flex items-center justify-end gap-1 text-[11px] font-semibold">
                          {isDepleted ? (
                            <span className="text-slate-500 dark:text-slate-400">Lote agotado</span>
                          ) : expStatus === 'expired' ? (
                            <span className="inline-flex items-center gap-1 text-red-600 dark:text-red-400">
                              <AlertTriangle className="h-3 w-3" />
                              Vencido
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                              <CheckCircle2 className="h-3 w-3" />
                              Disponible
                            </span>
                          )}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )
          ) : historyEvents.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 p-8 text-center dark:border-slate-800">
              <History className="mx-auto h-7 w-7 text-slate-300 dark:text-slate-600" />
              <p className="mt-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
                Aún no hay movimientos registrados en el historial de lotes
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-200 overflow-hidden rounded-xl border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
              {historyEvents.map((ev) => (
                <div key={ev.id} className="flex items-center justify-between gap-3 p-3.5">
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-900 dark:text-slate-100">
                      {EVENT_LABELS[ev.type]} ·{' '}
                      <span className="font-mono">Lote {ev.lotNumber || 'Sin número'}</span>
                      {ev.expirationDate ? (
                        <span className="ml-1.5 font-mono font-normal text-slate-500 dark:text-slate-400">
                          (Vto {ev.expirationDate})
                        </span>
                      ) : null}
                    </p>
                    <p className="mt-0.5 font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                      {new Date(ev.occurredAt).toLocaleString('es-AR', {
                        day: '2-digit',
                        month: '2-digit',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                      {ev.notes ? ` · ${ev.notes}` : ''}
                    </p>
                  </div>

                  <div className="text-right shrink-0">
                    <p
                      className={`font-mono text-xs font-bold tabular-nums ${
                        ev.quantityDelta > 0
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : ev.quantityDelta < 0
                            ? 'text-amber-600 dark:text-amber-400'
                            : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {ev.quantityDelta > 0 ? `+${ev.quantityDelta}` : ev.quantityDelta}{' '}
                      {medication.unit}
                    </p>
                    <p className="font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                      Saldo lote: {ev.resultingQuantity}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex justify-end border-t border-slate-200 px-5 py-3.5 dark:border-slate-800">
          <button
            type="button"
            onClick={onClose}
            className="h-9 rounded-xl bg-blue-600 px-5 text-xs font-semibold text-white hover:bg-blue-700"
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
};
