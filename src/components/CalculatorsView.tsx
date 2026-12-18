import React, {useMemo, useState} from 'react';
import {Calculator} from 'lucide-react';

export const CalculatorsView: React.FC = () => {
  // 1. Stock & refill calculator
  const [totalStock, setTotalStock] = useState('30');
  const [dosePerTake, setDosePerTake] = useState('1');
  const [takesPerDay, setTakesPerDay] = useState('2');

  // 2. Weight-based dosage calculator (mg/kg/day)
  const [weightKg, setWeightKg] = useState('24');
  const [mgPerKgDay, setMgPerKgDay] = useState('40');
  const [dailyDivisions, setDailyDivisions] = useState('3');

  // 3. Liquid suspension converter (mg -> mL)
  const [desiredMg, setDesiredMg] = useState('250');
  const [concMg, setConcMg] = useState('250');
  const [concMl, setConcMl] = useState('5');

  const stockResult = useMemo(() => {
    const stockNum = Number(totalStock) || 0;
    const daily = (Number(dosePerTake) || 0) * (Number(takesPerDay) || 0);
    if (daily <= 0 || stockNum <= 0) return {days: 0, dateStr: '—'};
    const days = Math.floor(stockNum / daily);
    const finishDate = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
    return {
      days,
      dateStr: finishDate.toLocaleDateString('es-AR'),
    };
  }, [totalStock, dosePerTake, takesPerDay]);

  const weightResult = useMemo(() => {
    const w = Number(weightKg) || 0;
    const mgKg = Number(mgPerKgDay) || 0;
    const div = Math.max(1, Number(dailyDivisions) || 1);
    const totalDay = w * mgKg;
    const perTake = totalDay / div;
    return {
      totalDay: totalDay.toFixed(1),
      perTake: perTake.toFixed(1),
    };
  }, [weightKg, mgPerKgDay, dailyDivisions]);

  const liquidMl = useMemo(() => {
    const d = Number(desiredMg) || 0;
    const cMg = Number(concMg) || 0;
    const cMl = Number(concMl) || 0;
    if (cMg <= 0) return '0.0';
    return ((d * cMl) / cMg).toFixed(2);
  }, [desiredMg, concMg, concMl]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
          Calculadoras de Dosis y Stock
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Herramientas de apoyo para estimar reposición y conversiones según indicación médica.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Calculator 1: Stock duration */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2 text-slate-900 dark:text-slate-100">
            <Calculator className="h-4 w-4 text-blue-600 dark:text-blue-400" />
            <h2 className="text-base font-bold">Duración de stock</h2>
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Calcula cuántos días dura tu envase actual.
          </p>

          <div className="mt-4 space-y-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Unidades disponibles
              </label>
              <input
                type="number"
                min="0"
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
          </div>
        </section>

        {/* Calculator 2: Weight dosage */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2 text-slate-900 dark:text-slate-100">
            <Calculator className="h-4 w-4 text-blue-600 dark:text-blue-400" />
            <h2 className="text-base font-bold">Dosis por peso (mg/kg)</h2>
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Verificación rápida de dosis diaria fraccionada.
          </p>

          <div className="mt-4 space-y-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Peso del paciente (kg)
              </label>
              <input
                type="number"
                min="1"
                step="0.5"
                value={weightKg}
                onChange={(e) => setWeightKg(e.target.value)}
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 font-mono text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  mg / kg / día
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.5"
                  value={mgPerKgDay}
                  onChange={(e) => setMgPerKgDay(e.target.value)}
                  className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 font-mono text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Tomas diarias
                </label>
                <input
                  type="number"
                  min="1"
                  value={dailyDivisions}
                  onChange={(e) => setDailyDivisions(e.target.value)}
                  className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 font-mono text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
            </div>
          </div>

          <div className="mt-5 border-t border-slate-100 pt-4 dark:border-slate-800">
            <p className="text-xs text-slate-500 dark:text-slate-400">Dosis por toma</p>
            <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
              {weightResult.perTake} mg
            </p>
            <p className="mt-0.5 font-mono text-xs text-slate-500 dark:text-slate-400">
              Total diario: {weightResult.totalDay} mg/día
            </p>
          </div>
        </section>

        {/* Calculator 3: Suspension converter */}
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
