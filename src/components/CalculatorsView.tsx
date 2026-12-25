import React, {useMemo, useState} from 'react';
import {
  AlertTriangle,
  ArrowDownRight,
  Calculator,
  CalendarClock,
  Check,
  CheckCircle2,
  PackagePlus,
  PauseCircle,
  Pill,
} from 'lucide-react';
import {Medication, Profile} from '../types';
import {getAverageDailyTakes} from '../utils/medicationSchedule';
import {formatMedicationTitle} from '../utils/storage';

interface CalculatorsViewProps {
  profile: Profile;
  medications: Medication[];
  onUpdateStock: (medicationId: string, nextStock: number) => void;
  onRestock: (medicationId: string, amount: number) => void;
  onGoToMedications?: () => void;
}

const PRESET_DAYS = [7, 15, 30, 60, 90];

export const CalculatorsView: React.FC<CalculatorsViewProps> = ({
  profile,
  medications,
  onUpdateStock,
  onRestock,
  onGoToMedications,
}) => {
  // 0. Stock coverage calculator for all saved medications by target days
  const [targetDaysInput, setTargetDaysInput] = useState('30');
  const [includePaused, setIncludePaused] = useState(true);
  const [applyMode, setApplyMode] = useState<'set' | 'add'>('add');
  const [recentlyUpdatedId, setRecentlyUpdatedId] = useState<string | null>(null);

  // 1. Manual Stock & refill calculator
  const [totalStock, setTotalStock] = useState('30');
  const [dosePerTake, setDosePerTake] = useState('1');
  const [takesPerDay, setTakesPerDay] = useState('2');
  const [loadedMedLabel, setLoadedMedLabel] = useState<string | null>(null);

  // 3. Liquid suspension converter (mg -> mL)
  const [desiredMg, setDesiredMg] = useState('250');
  const [concMg, setConcMg] = useState('250');
  const [concMl, setConcMl] = useState('5');

  const targetDays = useMemo(() => {
    const parsed = Math.floor(Number(targetDaysInput) || 0);
    return Math.max(1, parsed);
  }, [targetDaysInput]);

  const stockProjectionRows = useMemo(() => {
    const filtered = includePaused
      ? medications
      : medications.filter((m) => !m.paused);

    const sorted = [...filtered].sort((a, b) => {
      if (Boolean(a.paused) !== Boolean(b.paused)) {
        return a.paused ? 1 : -1;
      }
      return a.name.localeCompare(b.name);
    });

    return sorted.map((med) => {
      const takes = getAverageDailyTakes(med);
      const dailyUsage = Number((med.dosePerIntake * takes).toFixed(2));
      const daysAvailable =
        dailyUsage > 0 && med.stock > 0 ? Math.floor(med.stock / dailyUsage) : 0;
      const finishDate =
        daysAvailable > 0
          ? new Date(Date.now() + daysAvailable * 24 * 60 * 60 * 1000).toLocaleDateString(
              'es-AR'
            )
          : '—';
      const neededForTarget = Number((dailyUsage * targetDays).toFixed(2));
      const balance = Number((med.stock - neededForTarget).toFixed(2));

      return {
        med,
        takes,
        dailyUsage,
        daysAvailable,
        finishDate,
        neededForTarget,
        balance,
      };
    });
  }, [medications, includePaused, targetDays]);

  const projectionSummary = useMemo(() => {
    const activeRows = stockProjectionRows.filter((r) => !r.med.paused);
    const coveredCount = activeRows.filter((r) => r.balance >= 0).length;
    const shortageCount = activeRows.filter((r) => r.balance < 0).length;
    return {
      total: stockProjectionRows.length,
      activeCount: activeRows.length,
      coveredCount,
      shortageCount,
    };
  }, [stockProjectionRows]);

  const stockResult = useMemo(() => {
    const stockNum = Number(totalStock) || 0;
    const daily = (Number(dosePerTake) || 0) * (Number(takesPerDay) || 0);
    if (daily <= 0 || stockNum <= 0) {
      return {
        days: 0,
        dateStr: '—',
        neededForTarget: Number((daily * targetDays).toFixed(2)),
      };
    }
    const days = Math.floor(stockNum / daily);
    const finishDate = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
    return {
      days,
      dateStr: finishDate.toLocaleDateString('es-AR'),
      neededForTarget: Number((daily * targetDays).toFixed(2)),
    };
  }, [totalStock, dosePerTake, takesPerDay, targetDays]);

  const liquidMl = useMemo(() => {
    const d = Number(desiredMg) || 0;
    const cMg = Number(concMg) || 0;
    const cMl = Number(concMl) || 0;
    if (cMg <= 0) return '0.0';
    return ((d * cMl) / cMg).toFixed(2);
  }, [desiredMg, concMg, concMl]);

  const handleLoadIntoManualCalculator = (med: Medication) => {
    const takes = getAverageDailyTakes(med);
    setTotalStock(String(med.stock));
    setDosePerTake(String(med.dosePerIntake));
    setTakesPerDay(String(takes > 0 ? Number(takes.toFixed(2)) : 1));
    setLoadedMedLabel(formatMedicationTitle(med));
  };

  const handleApplyCalculatedStock = (med: Medication, neededForTarget: number) => {
    if (neededForTarget <= 0) return;
    if (applyMode === 'set') {
      onUpdateStock(med.id, neededForTarget);
    } else {
      onRestock(med.id, neededForTarget);
    }
    setRecentlyUpdatedId(med.id);
    window.setTimeout(() => {
      setRecentlyUpdatedId((curr) => (curr === med.id ? null : curr));
    }, 2200);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
          Calculadoras de Dosis y Stock
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Calcula para cuántos días alcanza todo tu stock guardado y verifica dosis según indicación médica.
        </p>
      </div>

      {/* Stock Days Coverage Table for All Saved Medications */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4 dark:border-slate-800">
          <div>
            <div className="flex items-center gap-2 text-slate-900 dark:text-slate-100">
              <CalendarClock className="h-5 w-5 text-blue-600 dark:text-blue-400" />
              <h2 className="text-lg font-bold">
                Días de medicación según tu stock guardado ({profile.name})
              </h2>
            </div>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Ingresa la cantidad de días a cubrir para ver cuántos días dura cada medicamento y actualizar esa cantidad directamente en su stock.
            </p>
          </div>

          <div className="flex flex-wrap items-end gap-3">
            <div>
              <label
                htmlFor="calc-target-days"
                className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Días a calcular
              </label>
              <input
                id="calc-target-days"
                type="number"
                min="1"
                max="3650"
                value={targetDaysInput}
                onChange={(e) => setTargetDaysInput(e.target.value)}
                className="h-10 w-28 rounded-xl border border-slate-200 bg-slate-50 px-3 font-mono text-sm font-bold tabular-nums text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:focus:bg-slate-900"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {PRESET_DAYS.map((d) => {
                const active = targetDays === d;
                return (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setTargetDaysInput(String(d))}
                    className={`h-10 rounded-xl px-3 font-mono text-xs font-semibold tabular-nums transition-colors ${
                      active
                        ? 'bg-blue-600 text-white'
                        : 'border border-blue-200 bg-blue-50/70 text-blue-700 hover:bg-blue-100/80 dark:border-blue-800/70 dark:bg-blue-950/40 dark:text-blue-300 dark:hover:bg-blue-900/50'
                    }`}
                  >
                    {d} días
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Summary Metrics, Update Mode & Filter */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-6 text-xs">
            <div>
              <span className="text-slate-500 dark:text-slate-400">Guardados en stock: </span>
              <strong className="font-mono text-sm tabular-nums text-slate-900 dark:text-slate-100">
                {projectionSummary.total}
              </strong>
            </div>
            <div>
              <span className="text-slate-500 dark:text-slate-400">
                Alcanzan para {targetDays} días:{' '}
              </span>
              <strong className="font-mono text-sm tabular-nums text-emerald-600 dark:text-emerald-400">
                {projectionSummary.coveredCount}
              </strong>
            </div>
            <div>
              <span className="text-slate-500 dark:text-slate-400">Requieren reposición: </span>
              <strong
                className={`font-mono text-sm tabular-nums ${
                  projectionSummary.shortageCount > 0
                    ? 'text-amber-600 dark:text-amber-400'
                    : 'text-slate-900 dark:text-slate-100'
                }`}
              >
                {projectionSummary.shortageCount}
              </strong>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => setApplyMode('add')}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                  applyMode === 'add'
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                Sumar al stock
              </button>
              <button
                type="button"
                onClick={() => setApplyMode('set')}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                  applyMode === 'set'
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                Fijar stock
              </button>
            </div>

            <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-300">
              <input
                type="checkbox"
                checked={includePaused}
                onChange={(e) => setIncludePaused(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-blue-600"
              />
              Incluir pausados
            </label>
          </div>
        </div>

        {/* All Medications Stock Duration List */}
        {stockProjectionRows.length === 0 ? (
          <div className="mt-5 rounded-xl border border-dashed border-slate-200 p-8 text-center dark:border-slate-800">
            <Pill className="mx-auto h-8 w-8 text-slate-300 dark:text-slate-600" />
            <p className="mt-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
              No hay medicamentos guardados en stock para este perfil
            </p>
            {onGoToMedications && (
              <button
                type="button"
                onClick={onGoToMedications}
                className="mt-3 inline-flex h-9 items-center rounded-xl bg-blue-600 px-4 text-xs font-semibold text-white hover:bg-blue-700"
              >
                Ir a cargar medicamentos
              </button>
            )}
          </div>
        ) : (
          <div className="mt-4 divide-y divide-slate-200 overflow-hidden rounded-xl border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
            {stockProjectionRows.map(
              ({med, takes, dailyUsage, daysAvailable, finishDate, neededForTarget, balance}) => {
                const isPaused = Boolean(med.paused);
                const enoughForTarget = balance >= 0;
                const noStock = med.stock <= 0;
                const isJustUpdated = recentlyUpdatedId === med.id;
                const isAlreadyExact = applyMode === 'set' && med.stock === neededForTarget;

                return (
                  <div
                    key={med.id}
                    className={`flex flex-col gap-3 p-4 lg:flex-row lg:items-center lg:justify-between ${
                      isPaused ? 'bg-slate-50/75 dark:bg-slate-950/40' : ''
                    }`}
                  >
                    <div className={`min-w-0 flex-1 ${isPaused ? 'opacity-75' : ''}`}>
                      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                        <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                          {formatMedicationTitle(med)}
                        </h3>
                        <span className="font-mono text-sm font-bold tabular-nums text-blue-600 dark:text-blue-400">
                          · {neededForTarget} {med.unit}
                        </span>
                        <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                          (para {targetDays} {targetDays === 1 ? 'día' : 'días'})
                        </span>
                        {isPaused && (
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 dark:text-slate-400">
                            <PauseCircle className="h-3.5 w-3.5" />
                            En pausa
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                        Stock actual:{' '}
                        <strong className="text-slate-800 dark:text-slate-200">
                          {med.stock} {med.unit}
                        </strong>{' '}
                        · Consumo: {med.dosePerIntake} {med.unit} × {takes} toma
                        {takes > 1 ? 's' : ''}/día ({dailyUsage} {med.unit}/día)
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 lg:justify-end">
                      {/* Days the current stock lasts */}
                      <div className="lg:text-right">
                        <p className="font-mono text-lg font-bold tabular-nums text-blue-600 dark:text-blue-400">
                          {daysAvailable} {daysAvailable === 1 ? 'día' : 'días'}
                        </p>
                        <p className="font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                          {noStock ? 'Sin stock' : `Agota aprox.: ${finishDate}`}
                        </p>
                      </div>

                      {/* Target Days Coverage Comparison */}
                      <div className="min-w-[180px] lg:text-right">
                        {isPaused ? (
                          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                            Para {targetDays}d: {neededForTarget} {med.unit}
                          </p>
                        ) : enoughForTarget ? (
                          <>
                            <p className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Alcanza para {targetDays} días
                            </p>
                            <p className="font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                              Sobran {balance} {med.unit}
                            </p>
                          </>
                        ) : (
                          <>
                            <p className="inline-flex items-center gap-1 text-xs font-semibold text-amber-600 dark:text-amber-400">
                              <AlertTriangle className="h-3.5 w-3.5" />
                              Faltan {Math.abs(balance)} {med.unit}
                            </p>
                            <p className="font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                              Necesitas {neededForTarget} {med.unit} para {targetDays}d
                            </p>
                          </>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          disabled={neededForTarget <= 0 || isAlreadyExact}
                          onClick={() => handleApplyCalculatedStock(med, neededForTarget)}
                          title={
                            applyMode === 'set'
                              ? `Actualizar stock de ${med.name} a ${neededForTarget} ${med.unit} (${targetDays} días)`
                              : `Sumar ${neededForTarget} ${med.unit} (${targetDays} días) al stock actual`
                          }
                          className={`inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg px-3 font-mono text-xs font-semibold tabular-nums transition-colors whitespace-nowrap ${
                            isJustUpdated
                              ? 'bg-emerald-600 text-white'
                              : 'bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-45'
                          }`}
                        >
                          {isJustUpdated ? (
                            <>
                              <Check className="h-3.5 w-3.5" />
                              Stock actualizado
                            </>
                          ) : applyMode === 'add' ? (
                            <>
                              <PackagePlus className="h-3.5 w-3.5" />
                              Actualizar stock (+{neededForTarget} {med.unit})
                            </>
                          ) : (
                            <>
                              <PackagePlus className="h-3.5 w-3.5" />
                              {isAlreadyExact
                                ? `En ${neededForTarget} ${med.unit}`
                                : `Fijar stock (${neededForTarget} ${med.unit})`}
                            </>
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => handleLoadIntoManualCalculator(med)}
                          className="inline-flex h-9 shrink-0 items-center gap-1 rounded-lg border border-blue-200 bg-blue-50/70 px-2.5 text-xs font-semibold text-blue-700 hover:bg-blue-100/80 dark:border-blue-800/70 dark:bg-blue-950/40 dark:text-blue-300"
                        >
                          <ArrowDownRight className="h-3.5 w-3.5" />
                          Simular
                        </button>
                      </div>
                    </div>
                  </div>
                );
              }
            )}
          </div>
        )}
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Calculator 1: Stock duration */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2 text-slate-900 dark:text-slate-100">
            <Calculator className="h-4 w-4 text-blue-600 dark:text-blue-400" />
            <h2 className="text-base font-bold">Simulador individual de stock</h2>
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {loadedMedLabel
              ? `Simulando: ${loadedMedLabel}`
              : 'Calcula cuántos días dura un envase o prueba cambios de dosis.'}
          </p>

          <div className="mt-4 space-y-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Unidades disponibles
              </label>
              <input
                type="number"
                min="0"
                step="0.5"
                value={totalStock}
                onChange={(e) => setTotalStock(e.target.value)}
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 font-mono text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Unid. por toma
                </label>
                <input
                  type="number"
                  min="0.25"
                  step="0.25"
                  value={dosePerTake}
                  onChange={(e) => setDosePerTake(e.target.value)}
                  className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 font-mono text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Tomas por día
                </label>
                <input
                  type="number"
                  min="1"
                  value={takesPerDay}
                  onChange={(e) => setTakesPerDay(e.target.value)}
                  className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 font-mono text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
            </div>
          </div>

          <div className="mt-5 border-t border-slate-100 pt-4 dark:border-slate-800">
            <p className="text-xs text-slate-500 dark:text-slate-400">Autonomía estimada</p>
            <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-blue-600 dark:text-blue-400">
              {stockResult.days} días
            </p>
            <p className="mt-0.5 font-mono text-xs text-slate-500 dark:text-slate-400">
              Agotamiento aprox.: {stockResult.dateStr}
            </p>
            <p className="mt-0.5 font-mono text-xs text-slate-500 dark:text-slate-400">
              Para {targetDays} días necesitas: {stockResult.neededForTarget} unid.
            </p>
          </div>
        </section>

        {/* Calculator 2: Suspension converter */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2 text-slate-900 dark:text-slate-100">
            <Calculator className="h-4 w-4 text-blue-600 dark:text-blue-400" />
            <h2 className="text-base font-bold">Conversor jarabe (mg → mL)</h2>
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Equivalencia en mililitros para suspensiones orales.
          </p>

          <div className="mt-4 space-y-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Dosis indicada (mg)
              </label>
              <input
                type="number"
                min="0"
                value={desiredMg}
                onChange={(e) => setDesiredMg(e.target.value)}
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 font-mono text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Concentración (mg)
                </label>
                <input
                  type="number"
                  min="1"
                  value={concMg}
                  onChange={(e) => setConcMg(e.target.value)}
                  className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 font-mono text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Por cada (mL)
                </label>
                <input
                  type="number"
                  min="0.5"
                  step="0.5"
                  value={concMl}
                  onChange={(e) => setConcMl(e.target.value)}
                  className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 font-mono text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
            </div>
          </div>

          <div className="mt-5 border-t border-slate-100 pt-4 dark:border-slate-800">
            <p className="text-xs text-slate-500 dark:text-slate-400">Volumen a administrar</p>
            <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
              {liquidMl} mL
            </p>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Confirmar siempre con la indicación del profesional.
            </p>
          </div>
        </section>
      </div>
    </div>
  );
};
