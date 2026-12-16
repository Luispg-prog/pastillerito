import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Calculator,
  CalendarDays,
  Check,
  Droplets,
  Package,
  Plus,
  RotateCcw,
  Save,
  Trash2,
} from 'lucide-react';
import { Medication, PatientProfile, Treatment } from '../types/medicontrol';
import { generateId } from '../utils/storage';

interface CalculatorsViewProps {
  profile: PatientProfile;
  medications: Medication[];
  treatments: Treatment[];
  onSaveToStock: (medicationId: string, quantity: number, coverageDays: number) => void;
  onSaveAllToStock: (
    existingItems: Array<{ medicationId: string; quantity: number }>,
    newMedications: Medication[],
    coverageDays: number
  ) => void;
  onAddMedication: (med: Medication, coverageDays?: number) => void;
}

interface CustomDayMed {
  id: string;
  name: string;
  mg: string;
  dailyAmount: string;
  unitLabel: string;
  included: boolean;
}

type CalcTab = 'stock' | 'pordias' | 'pediatrica' | 'antropometria' | 'renal';

function formatQty(value: number): string {
  const rounded = Math.round(value * 100) / 100;
  return Number.isInteger(rounded) ? String(rounded) : String(rounded);
}

export const CalculatorsView: React.FC<CalculatorsViewProps> = ({
  profile,
  medications,
  treatments,
  onSaveToStock,
  onSaveAllToStock,
  onAddMedication,
}) => {
  const [activeTab, setActiveTab] = useState<CalcTab>('stock');

  // 0. Per-day pill calculator (Calculadora por días)
  const [daysInput, setDaysInput] = useState('30');
  const [dailyOverrides, setDailyOverrides] = useState<Record<string, string>>({});
  const [excludedMedIds, setExcludedMedIds] = useState<Record<string, boolean>>({});
  const [customDayMeds, setCustomDayMeds] = useState<CustomDayMed[]>([]);
  const [newCustomName, setNewCustomName] = useState('');
  const [newCustomMg, setNewCustomMg] = useState('');
  const [newCustomDaily, setNewCustomDaily] = useState('1');
  const [newCustomUnit, setNewCustomUnit] = useState('cáps.');
  const [savedMedIds, setSavedMedIds] = useState<Record<string, boolean>>({});
  const [justSavedAll, setJustSavedAll] = useState(false);

  // Reset overrides when switching patient profile
  useEffect(() => {
    setDailyOverrides({});
    setExcludedMedIds({});
    setSavedMedIds({});
    setJustSavedAll(false);
  }, [profile.id]);

  const parsedDays = Math.max(0, parseInt(daysInput, 10) || 0);

  const dayRows = useMemo(() => {
    const rows = medications.map((med) => {
      const activeTreatments = treatments.filter(
        (t) => t.medicationId === med.id && t.active
      );
      const treatmentDaily = activeTreatments.reduce((sum, t) => {
        const takesPerDay =
          t.scheduleTimes.length > 0
            ? t.scheduleTimes.length
            : t.frequencyHours > 0
              ? 24 / t.frequencyHours
              : 1;
        return sum + t.doseAmount * takesPerDay;
      }, 0);

      const hasActiveTreatment = activeTreatments.length > 0;
      const overrideRaw = dailyOverrides[med.id];
      const dailyValue =
        overrideRaw !== undefined
          ? Math.max(0, parseFloat(overrideRaw) || 0)
          : treatmentDaily;

      const isIncluded =
        excludedMedIds[med.id] !== undefined
          ? !excludedMedIds[med.id]
          : hasActiveTreatment || (overrideRaw !== undefined && dailyValue > 0);

      const neededForDays = isIncluded ? dailyValue * parsedDays : 0;
      const difference = med.stock - neededForDays;
      const missingUnits = Math.max(0, neededForDays - med.stock);

      return {
        med,
        activeTreatments,
        hasActiveTreatment,
        treatmentDaily,
        dailyInputValue:
          overrideRaw !== undefined ? overrideRaw : formatQty(treatmentDaily),
        dailyValue,
        isIncluded,
        neededForDays,
        difference,
        missingUnits,
      };
    });

    return rows.sort((a, b) => {
      if (a.hasActiveTreatment !== b.hasActiveTreatment) {
        return a.hasActiveTreatment ? -1 : 1;
      }
      return a.med.name.localeCompare(b.med.name);
    });
  }, [medications, treatments, dailyOverrides, excludedMedIds, parsedDays]);

  const customDayRows = useMemo(() => {
    return customDayMeds.map((item) => {
      const isIncluded = item.included !== false;
      const dailyValue = Math.max(0, parseFloat(item.dailyAmount) || 0);
      const neededForDays = isIncluded ? dailyValue * parsedDays : 0;
      return {
        ...item,
        isIncluded,
        dailyValue,
        neededForDays,
      };
    });
  }, [customDayMeds, parsedDays]);

  const perDaySummary = useMemo(() => {
    const totalsByUnit = new Map<string, number>();
    let activeItemsCount = 0;
    let shortagesCount = 0;

    for (const row of dayRows) {
      if (row.isIncluded && row.dailyValue > 0) {
        activeItemsCount += 1;
        const unit = row.med.unitLabel || 'u.';
        totalsByUnit.set(unit, (totalsByUnit.get(unit) || 0) + row.neededForDays);
        if (row.missingUnits > 0) {
          shortagesCount += 1;
        }
      }
    }

    for (const custom of customDayRows) {
      if (custom.isIncluded && custom.dailyValue > 0) {
        activeItemsCount += 1;
        const unit = custom.unitLabel || 'comp.';
        totalsByUnit.set(unit, (totalsByUnit.get(unit) || 0) + custom.neededForDays);
      }
    }

    const unitBreakdown = Array.from(totalsByUnit.entries()).map(([unit, total]) => ({
      unit,
      total,
    }));
    const grandTotal = unitBreakdown.reduce((acc, item) => acc + item.total, 0);

    return {
      activeItemsCount,
      shortagesCount,
      unitBreakdown,
      grandTotal,
    };
  }, [dayRows, customDayRows]);

  const targetDateLabel = useMemo(() => {
    if (parsedDays <= 0) return '—';
    const d = new Date();
    d.setDate(d.getDate() + parsedDays);
    return d.toLocaleDateString('es-AR', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  }, [parsedDays]);

  const handleAddCustomMed = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCustomName.trim()) return;
    setCustomDayMeds((prev) => [
      ...prev,
      {
        id: `custom-${Date.now()}`,
        name: newCustomName.trim(),
        mg: newCustomMg.trim(),
        dailyAmount: newCustomDaily || '1',
        unitLabel: newCustomUnit.trim() || 'cáps.',
        included: true,
      },
    ]);
    setNewCustomName('');
    setNewCustomMg('');
    setNewCustomDaily('1');
  };

  const markSavedFeedback = (id: string) => {
    setSavedMedIds((prev) => ({ ...prev, [id]: true }));
    window.setTimeout(() => {
      setSavedMedIds((prev) => {
        const next = { ...prev };
        delete next[id];
        return next;
      });
    }, 2000);
  };

  const buildCustomMedication = (
    custom: CustomDayMed & { neededForDays: number }
  ): Medication => {
    const nextYear = new Date();
    nextYear.setFullYear(nextYear.getFullYear() + 1);
    return {
      id: generateId('med'),
      profileId: profile.id,
      name: custom.name,
      activeIngredient: '',
      concentration: custom.mg,
      form: custom.unitLabel.toLowerCase().includes('comp')
        ? 'Comprimidos'
        : 'Cápsulas',
      unitLabel: custom.unitLabel || 'cáps.',
      stock: Number(custom.neededForDays.toFixed(2)),
      minStock: 5,
      expirationDate: nextYear.toISOString().slice(0, 10),
      batchNumber: '',
      storageLocation: 'Botiquín Principal',
      requiresPrescription: false,
      notes: '',
      updatedAt: new Date().toISOString(),
    };
  };

  const handleSaveCustomMedToStock = (
    custom: CustomDayMed & { neededForDays: number }
  ) => {
    if (custom.neededForDays <= 0) return;
    const newMed = buildCustomMedication(custom);
    onAddMedication(newMed, parsedDays);
    setCustomDayMeds((prev) => prev.filter((m) => m.id !== custom.id));
  };

  const totalRowsCount = dayRows.length + customDayRows.length;
  const checkedRowsCount =
    dayRows.filter((r) => r.isIncluded).length +
    customDayRows.filter((c) => c.isIncluded).length;
  const allChecked = totalRowsCount > 0 && checkedRowsCount === totalRowsCount;

  const handleToggleAll = () => {
    if (allChecked) {
      const nextExcluded: Record<string, boolean> = {};
      dayRows.forEach((r) => {
        nextExcluded[r.med.id] = true;
      });
      setExcludedMedIds(nextExcluded);
      setCustomDayMeds((prev) => prev.map((m) => ({ ...m, included: false })));
      return;
    }

    const nextExcluded: Record<string, boolean> = {};
    const nextOverrides: Record<string, string> = { ...dailyOverrides };
    dayRows.forEach((r) => {
      nextExcluded[r.med.id] = false;
      if (r.dailyValue === 0) {
        nextOverrides[r.med.id] = '1';
      }
    });
    setExcludedMedIds(nextExcluded);
    setDailyOverrides(nextOverrides);
    setCustomDayMeds((prev) =>
      prev.map((m) => ({
        ...m,
        included: true,
        dailyAmount: (parseFloat(m.dailyAmount) || 0) > 0 ? m.dailyAmount : '1',
      }))
    );
  };

  const savableExistingRows = dayRows.filter(
    (r) => r.isIncluded && r.neededForDays > 0
  );
  const savableCustomRows = customDayRows.filter(
    (c) => c.isIncluded && c.neededForDays > 0
  );
  const totalSavableCount = savableExistingRows.length + savableCustomRows.length;

  const handleSaveAll = () => {
    if (totalSavableCount === 0) return;
    const existingItems = savableExistingRows.map((r) => ({
      medicationId: r.med.id,
      quantity: r.neededForDays,
    }));
    const newMeds = savableCustomRows.map(buildCustomMedication);
    onSaveAllToStock(existingItems, newMeds, parsedDays);

    existingItems.forEach((item) => markSavedFeedback(item.medicationId));
    if (savableCustomRows.length > 0) {
      const savedIds = new Set(savableCustomRows.map((c) => c.id));
      setCustomDayMeds((prev) => prev.filter((m) => !savedIds.has(m.id)));
    }
    setJustSavedAll(true);
    window.setTimeout(() => setJustSavedAll(false), 2200);
  };

  // 1. Stock coverage calculator
  const [selectedMedId, setSelectedMedId] = useState<string>('');
  const [stockUnits, setStockUnits] = useState('30');
  const [dosePerIntake, setDosePerIntake] = useState('1');
  const [intakesPerDay, setIntakesPerDay] = useState('2');
  const [unitsPerBox, setUnitsPerBox] = useState('30');

  useEffect(() => {
    if (selectedMedId) {
      const med = medications.find((m) => m.id === selectedMedId);
      if (med) {
        setStockUnits(String(med.stock));
      }
    }
  }, [selectedMedId, medications]);

  const dailyConsumption =
    (parseFloat(dosePerIntake) || 0) * (parseFloat(intakesPerDay) || 0);
  const coverageDays =
    dailyConsumption > 0 ? Math.floor((parseFloat(stockUnits) || 0) / dailyConsumption) : 0;
  const runOutDate = new Date();
  runOutDate.setDate(runOutDate.getDate() + coverageDays);
  const runOutLabel =
    dailyConsumption > 0
      ? runOutDate.toLocaleDateString('es-AR', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
        })
      : '—';
  const monthlyUnitsNeeded = dailyConsumption * 30;
  const boxesFor30Days =
    (parseFloat(unitsPerBox) || 0) > 0
      ? Math.ceil(monthlyUnitsNeeded / (parseFloat(unitsPerBox) || 1))
      : 0;

  // 2. Pediatric / weight-based dose calculator
  const [pedWeight, setPedWeight] = useState(String(profile.weightKg));
  const [mgPerKgDay, setMgPerKgDay] = useState('30');
  const [divDoses, setDivDoses] = useState('3'); // e.g. every 8h
  const [concMg, setConcMg] = useState('100');
  const [concMl, setConcMl] = useState('5');

  useEffect(() => {
    setPedWeight(String(profile.weightKg));
  }, [profile.id, profile.weightKg]);

  const totalMgDay = (parseFloat(pedWeight) || 0) * (parseFloat(mgPerKgDay) || 0);
  const dosesCount = Math.max(1, parseInt(divDoses, 10) || 1);
  const mgPerDose = totalMgDay / dosesCount;
  const mgPerMl = (parseFloat(concMl) || 0) > 0 ? (parseFloat(concMg) || 0) / (parseFloat(concMl) || 1) : 0;
  const mlPerDose = mgPerMl > 0 ? mgPerDose / mgPerMl : 0;

  // 3. BMI & BSA (Mosteller)
  const [anthroWeight, setAnthroWeight] = useState(String(profile.weightKg));
  const [anthroHeight, setAnthroHeight] = useState(String(profile.heightCm));

  useEffect(() => {
    setAnthroWeight(String(profile.weightKg));
    setAnthroHeight(String(profile.heightCm));
  }, [profile.id, profile.weightKg, profile.heightCm]);

  const wKg = parseFloat(anthroWeight) || 0;
  const hCm = parseFloat(anthroHeight) || 0;
  const hM = hCm / 100;
  const bmi = hM > 0 ? wKg / (hM * hM) : 0;
  const bsa = wKg > 0 && hCm > 0 ? Math.sqrt((hCm * wKg) / 3600) : 0;
  const bmiCategory =
    bmi === 0
      ? '—'
      : bmi < 18.5
        ? 'Bajo peso'
        : bmi < 25
          ? 'Normopeso'
          : bmi < 30
            ? 'Sobrepeso'
            : 'Obesidad';

  // 4. Renal clearance (Cockcroft-Gault)
  const birthYear = parseInt(profile.birthDate?.slice(0, 4) || '1985', 10);
  const estAge = Math.max(1, new Date().getFullYear() - birthYear);
  const [renalAge, setRenalAge] = useState(String(estAge));
  const [renalWeight, setRenalWeight] = useState(String(profile.weightKg));
  const [creatinine, setCreatinine] = useState('0.9');
  const [sex, setSex] = useState<'F' | 'M'>('F');

  useEffect(() => {
    setRenalWeight(String(profile.weightKg));
    const yr = parseInt(profile.birthDate?.slice(0, 4) || '1985', 10);
    setRenalAge(String(Math.max(1, new Date().getFullYear() - yr)));
  }, [profile.id, profile.weightKg, profile.birthDate]);

  const rAge = parseFloat(renalAge) || 0;
  const rWt = parseFloat(renalWeight) || 0;
  const rCr = parseFloat(creatinine) || 0;
  const rawCrCl = rCr > 0 ? ((140 - rAge) * rWt) / (72 * rCr) : 0;
  const crCl = sex === 'F' ? rawCrCl * 0.85 : rawCrCl;

  return (
    <div className="space-y-6">
      {/* Segmented Calculator Switcher */}
      <div className="flex flex-wrap items-center gap-1.5 rounded-2xl border border-slate-200/90 bg-white p-2 dark:border-slate-800 dark:bg-slate-900">
        {(
          [
            { id: 'stock', label: 'Cobertura de Stock', icon: Package },
            { id: 'pordias', label: 'Pastillas por Días', icon: CalendarDays },
            { id: 'pediatrica', label: 'Dosis por Peso (mg/kg)', icon: Droplets },
            { id: 'antropometria', label: 'IMC y Superficie Corporal', icon: Activity },
            { id: 'renal', label: 'Función Renal (Cockcroft-Gault)', icon: Calculator },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex min-h-[42px] flex-1 items-center justify-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                active
                  ? 'bg-slate-900 text-white dark:bg-blue-600'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Active Calculator Workspace */}
      {activeTab === 'pordias' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="rounded-2xl border border-slate-200/90 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 lg:col-span-7">
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Calculadora de pastillas por días
              </h2>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Ingresá la cantidad de días y mirá al instante cuántas pastillas o unidades necesitás por cada remedio de {profile.name}.
              </p>

              <div className="mt-5 space-y-4">
                <div>
                  <label
                    htmlFor="days-calc-input"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                  >
                    Cantidad de días a calcular
                  </label>
                  <div className="mt-1.5 flex items-center gap-3">
                    <input
                      id="days-calc-input"
                      type="number"
                      min="1"
                      max="3650"
                      step="1"
                      value={daysInput}
                      onChange={(e) => setDaysInput(e.target.value)}
                      className="w-36 rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 font-mono text-base font-bold text-slate-900 tabular-nums focus:border-blue-600 focus:bg-white dark:focus:bg-slate-950 focus:outline-none dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-100"
                    />
                    <span className="text-sm font-medium text-slate-500 dark:text-slate-400">
                      días {parsedDays > 0 ? `(hasta el ${targetDateLabel})` : ''}
                    </span>
                  </div>
                </div>

                <div>
                  <span className="block text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Períodos rápidos
                  </span>
                  <div className="mt-1.5 flex flex-wrap gap-2">
                    {[7, 15, 30, 60, 90].map((preset) => {
                      const active = parsedDays === preset;
                      return (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => setDaysInput(String(preset))}
                          className={`min-h-[38px] rounded-xl border px-3.5 py-1.5 font-mono text-xs font-semibold tabular-nums transition-colors ${
                            active
                              ? 'border-blue-600 bg-blue-50 text-blue-700 dark:border-blue-500 dark:bg-blue-950/50 dark:text-blue-300'
                              : 'border-slate-200 bg-slate-50/70 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-300 dark:hover:bg-slate-800'
                          }`}
                        >
                          {preset} días
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200/90 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 lg:col-span-5">
              <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Total necesario para {parsedDays} {parsedDays === 1 ? 'día' : 'días'}
              </h3>
              <div className="mt-3 font-mono text-4xl font-bold tracking-tight text-blue-700 tabular-nums dark:text-blue-400">
                {formatQty(perDaySummary.grandTotal)}{' '}
                <span className="text-base font-medium text-slate-500 dark:text-slate-400">
                  {perDaySummary.unitBreakdown.length === 1
                    ? perDaySummary.unitBreakdown[0].unit
                    : 'unidades totales'}
                </span>
              </div>

              {perDaySummary.unitBreakdown.length > 1 && (
                <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 font-mono text-xs font-semibold text-slate-600 tabular-nums dark:text-slate-300">
                  {perDaySummary.unitBreakdown.map((item) => (
                    <span key={item.unit}>
                      {formatQty(item.total)} {item.unit}
                    </span>
                  ))}
                </div>
              )}

              <dl className="mt-5 space-y-3 border-t border-slate-100 pt-4 text-sm dark:border-slate-800">
                <div className="flex justify-between">
                  <dt className="text-slate-500 dark:text-slate-400">Remedios incluidos</dt>
                  <dd className="font-mono font-semibold text-slate-900 tabular-nums dark:text-slate-100">
                    {perDaySummary.activeItemsCount}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-500 dark:text-slate-400">Stock del botiquín</dt>
                  <dd
                    className={`font-semibold ${
                      perDaySummary.shortagesCount > 0
                        ? 'text-rose-600 dark:text-rose-400'
                        : 'text-emerald-600 dark:text-emerald-400'
                    }`}
                  >
                    {perDaySummary.shortagesCount > 0
                      ? `${perDaySummary.shortagesCount} con faltante`
                      : 'Todo cubierto'}
                  </dd>
                </div>
              </dl>
            </div>
          </div>

          {/* Per-remedy breakdown */}
          <div className="rounded-2xl border border-slate-200/90 bg-white dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-6 py-4 dark:border-slate-800">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Detalle por remedio ({parsedDays} {parsedDays === 1 ? 'día' : 'días'})
                </h3>
                <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                  Al guardar al stock se agenda automáticamente en el almanaque el retiro de medicación con alerta 3 días antes.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {(Object.keys(dailyOverrides).length > 0 ||
                  Object.keys(excludedMedIds).length > 0) && (
                  <button
                    type="button"
                    onClick={() => {
                      setDailyOverrides({});
                      setExcludedMedIds({});
                    }}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Restaurar
                  </button>
                )}

                <button
                  type="button"
                  disabled={totalSavableCount === 0}
                  onClick={handleSaveAll}
                  className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                    justSavedAll
                      ? 'bg-emerald-600 text-white'
                      : 'bg-blue-600 text-white hover:bg-blue-700'
                  }`}
                >
                  {justSavedAll ? (
                    <>
                      <Check className="h-3.5 w-3.5" />
                      Todos guardados
                    </>
                  ) : (
                    <>
                      <Save className="h-3.5 w-3.5" />
                      Guardar todos al stock ({totalSavableCount})
                    </>
                  )}
                </button>
              </div>
            </div>

            {dayRows.length === 0 && customDayRows.length === 0 ? (
              <div className="px-6 py-8 text-center text-sm text-slate-500 dark:text-slate-400">
                No hay remedios en el botiquín de {profile.name}. Podés agregar uno abajo para calcular y guardarlo al stock.
              </div>
            ) : (
              <div>
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-slate-50/60 px-6 py-2.5 dark:border-slate-800 dark:bg-slate-950/40">
                  <label className="inline-flex cursor-pointer items-center gap-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
                    <input
                      type="checkbox"
                      checked={allChecked}
                      onChange={handleToggleAll}
                      className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                    />
                    <span>
                      {allChecked
                        ? 'Destildar todos los medicamentos'
                        : 'Tildar todos los medicamentos'}
                    </span>
                    <span className="font-mono text-[11px] font-medium text-slate-500 tabular-nums dark:text-slate-400">
                      ({checkedRowsCount}/{totalRowsCount})
                    </span>
                  </label>
                </div>

                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {dayRows.map((row) => {
                  const justSaved = !!savedMedIds[row.med.id];
                  return (
                    <div
                      key={row.med.id}
                      className={`flex flex-col gap-3 px-6 py-4 transition-colors md:flex-row md:items-center md:justify-between ${
                        !row.isIncluded ? 'opacity-55' : ''
                      }`}
                    >
                      <div className="flex min-w-0 flex-1 items-center gap-3">
                        <input
                          type="checkbox"
                          checked={row.isIncluded}
                          onChange={(e) => {
                            const checked = e.target.checked;
                            setExcludedMedIds((prev) => ({
                              ...prev,
                              [row.med.id]: !checked,
                            }));
                            if (checked && row.dailyValue === 0) {
                              setDailyOverrides((prev) => ({
                                ...prev,
                                [row.med.id]: '1',
                              }));
                            }
                          }}
                          aria-label={`Incluir ${row.med.name}`}
                          className="h-4 w-4 shrink-0 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                        />
                        <div className="flex min-w-0 flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                          <span className="text-sm font-bold text-slate-900 dark:text-slate-100">
                            {row.med.name}
                          </span>
                          {row.med.concentration && (
                            <span className="font-mono text-xs font-semibold text-slate-500 dark:text-slate-400">
                              {row.med.concentration}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-3 pl-7 md:justify-end md:pl-0">
                        <div className="flex items-center gap-1.5">
                          <label
                            htmlFor={`daily-${row.med.id}`}
                            className="text-xs text-slate-500 dark:text-slate-400"
                          >
                            Por día:
                          </label>
                          <input
                            id={`daily-${row.med.id}`}
                            type="number"
                            min="0"
                            step="0.25"
                            value={row.dailyInputValue}
                            onChange={(e) => {
                              const val = e.target.value;
                              setDailyOverrides((prev) => ({
                                ...prev,
                                [row.med.id]: val,
                              }));
                              if ((parseFloat(val) || 0) > 0) {
                                setExcludedMedIds((prev) => ({
                                  ...prev,
                                  [row.med.id]: false,
                                }));
                              }
                            }}
                            className="w-16 rounded-xl border border-slate-200 bg-slate-50/70 px-2 py-1.5 text-right font-mono text-sm font-semibold text-slate-900 tabular-nums focus:border-blue-600 focus:bg-white dark:focus:bg-slate-950 focus:outline-none dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-100"
                          />
                        </div>

                        <div className="min-w-[105px] text-right font-mono text-lg font-bold text-blue-700 tabular-nums dark:text-blue-400">
                          {formatQty(row.neededForDays)} {row.med.unitLabel}
                        </div>

                        <button
                          type="button"
                          disabled={row.neededForDays <= 0}
                          onClick={() => {
                            onSaveToStock(row.med.id, row.neededForDays, parsedDays);
                            markSavedFeedback(row.med.id);
                          }}
                          className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                            justSaved
                              ? 'bg-emerald-600 text-white'
                              : 'border border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100 dark:border-blue-800 dark:bg-blue-950/50 dark:text-blue-300 dark:hover:bg-blue-900/60'
                          }`}
                        >
                          {justSaved ? (
                            <>
                              <Check className="h-3.5 w-3.5" />
                              Guardado
                            </>
                          ) : (
                            <>
                              <Save className="h-3.5 w-3.5" />
                              Guardar al stock
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  );
                })}

                {customDayRows.map((custom) => (
                  <div
                    key={custom.id}
                    className={`flex flex-col gap-3 bg-slate-50/40 px-6 py-4 transition-opacity dark:bg-slate-800/20 md:flex-row md:items-center md:justify-between ${
                      !custom.isIncluded ? 'opacity-55' : ''
                    }`}
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      <input
                        type="checkbox"
                        checked={custom.isIncluded}
                        onChange={(e) => {
                          const checked = e.target.checked;
                          setCustomDayMeds((prev) =>
                            prev.map((m) =>
                              m.id === custom.id
                                ? {
                                    ...m,
                                    included: checked,
                                    dailyAmount:
                                      checked && (parseFloat(m.dailyAmount) || 0) <= 0
                                        ? '1'
                                        : m.dailyAmount,
                                  }
                                : m
                            )
                          );
                        }}
                        aria-label={`Incluir ${custom.name}`}
                        className="h-4 w-4 shrink-0 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                      />
                      <div className="flex min-w-0 flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                        <span className="text-sm font-bold text-slate-900 dark:text-slate-100">
                          {custom.name}
                        </span>
                        {custom.mg && (
                          <span className="font-mono text-xs font-semibold text-slate-500 dark:text-slate-400">
                            {custom.mg}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 md:justify-end">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs text-slate-500 dark:text-slate-400">
                          Por día:
                        </span>
                        <input
                          type="number"
                          min="0"
                          step="0.25"
                          value={custom.dailyAmount}
                          onChange={(e) =>
                            setCustomDayMeds((prev) =>
                              prev.map((m) =>
                                m.id === custom.id
                                  ? { ...m, dailyAmount: e.target.value }
                                  : m
                              )
                            )
                          }
                          className="w-16 rounded-xl border border-slate-200 bg-white px-2 py-1.5 text-right font-mono text-sm font-semibold text-slate-900 tabular-nums focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-100"
                        />
                      </div>

                      <div className="min-w-[105px] text-right font-mono text-lg font-bold text-blue-700 tabular-nums dark:text-blue-400">
                        {formatQty(custom.neededForDays)} {custom.unitLabel}
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={custom.neededForDays <= 0}
                          onClick={() => handleSaveCustomMedToStock(custom)}
                          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 transition-colors hover:bg-blue-100 disabled:cursor-not-allowed disabled:opacity-40 dark:border-blue-800 dark:bg-blue-950/50 dark:text-blue-300 dark:hover:bg-blue-900/60"
                        >
                          <Save className="h-3.5 w-3.5" />
                          Guardar al stock
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setCustomDayMeds((prev) =>
                              prev.filter((m) => m.id !== custom.id)
                            )
                          }
                          aria-label={`Quitar ${custom.name}`}
                          className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 dark:hover:text-rose-400"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
                </div>
              </div>
            )}

            {/* Add custom medication row */}
            <form
              onSubmit={handleAddCustomMed}
              className="border-t border-slate-100 bg-slate-50/50 px-6 py-4 dark:border-slate-800 dark:bg-slate-950/30"
            >
              <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Agregar otro remedio al cálculo
              </div>
              <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-12">
                <input
                  type="text"
                  placeholder="Nombre del remedio"
                  value={newCustomName}
                  onChange={(e) => setNewCustomName(e.target.value)}
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 sm:col-span-4"
                />
                <input
                  type="text"
                  placeholder="mg (ej. 400 mg)"
                  value={newCustomMg}
                  onChange={(e) => setNewCustomMg(e.target.value)}
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 font-mono text-xs text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 sm:col-span-2"
                />
                <input
                  type="number"
                  min="0.25"
                  step="0.25"
                  placeholder="Por día"
                  value={newCustomDaily}
                  onChange={(e) => setNewCustomDaily(e.target.value)}
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 font-mono text-xs text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 sm:col-span-2"
                />
                <input
                  type="text"
                  placeholder="Unidad (cáps.)"
                  value={newCustomUnit}
                  onChange={(e) => setNewCustomUnit(e.target.value)}
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 sm:col-span-2"
                />
                <button
                  type="submit"
                  className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-700 sm:col-span-2"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Agregar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {activeTab === 'stock' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="rounded-2xl border border-slate-200/90 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 lg:col-span-7">
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Proyección de duración de stock
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Calculá cuántos días cubre tu inventario actual y cuántas cajas necesitás por mes.
            </p>

            <div className="mt-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Cargar desde tu botiquín (opcional)
                </label>
                <select
                  value={selectedMedId}
                  onChange={(e) => setSelectedMedId(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:bg-white dark:focus:bg-slate-950 focus:outline-none dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-100"
                >
                  <option value="">Entrada manual personalizada</option>
                  {medications.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} ({m.stock} {m.unitLabel})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Unidades / ml disponibles
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.5"
                    value={stockUnits}
                    onChange={(e) => setStockUnits(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 font-mono text-sm text-slate-900 focus:border-blue-600 focus:bg-white dark:focus:bg-slate-950 focus:outline-none dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Unidades por envase / caja
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={unitsPerBox}
                    onChange={(e) => setUnitsPerBox(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 font-mono text-sm text-slate-900 focus:border-blue-600 focus:bg-white dark:focus:bg-slate-950 focus:outline-none dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Dosis por toma
                  </label>
                  <input
                    type="number"
                    min="0.25"
                    step="0.25"
                    value={dosePerIntake}
                    onChange={(e) => setDosePerIntake(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 font-mono text-sm text-slate-900 focus:border-blue-600 focus:bg-white dark:focus:bg-slate-950 focus:outline-none dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Tomas por día
                  </label>
                  <input
                    type="number"
                    min="0.5"
                    step="0.5"
                    value={intakesPerDay}
                    onChange={(e) => setIntakesPerDay(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 font-mono text-sm text-slate-900 focus:border-blue-600 focus:bg-white dark:focus:bg-slate-950 focus:outline-none dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-100"
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200/90 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 lg:col-span-5">
            <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Resultado de cobertura
            </h3>
            <div className="mt-4 font-mono text-4xl font-bold tracking-tight text-blue-700 tabular-nums dark:text-blue-400">
              {coverageDays} <span className="text-lg font-medium text-slate-500">días</span>
            </div>
            <dl className="mt-6 space-y-3 border-t border-slate-100 pt-4 text-sm dark:border-slate-800">
              <div className="flex justify-between">
                <dt className="text-slate-500 dark:text-slate-400">Fecha estimada de agotamiento</dt>
                <dd className="font-mono font-semibold text-slate-900 tabular-nums dark:text-slate-100">
                  {runOutLabel}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500 dark:text-slate-400">Consumo diario</dt>
                <dd className="font-mono font-semibold text-slate-900 tabular-nums dark:text-slate-100">
                  {dailyConsumption.toFixed(1)} u./día
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500 dark:text-slate-400">Requerido para 30 días</dt>
                <dd className="font-mono font-semibold text-slate-900 tabular-nums dark:text-slate-100">
                  {monthlyUnitsNeeded.toFixed(0)} u. ({boxesFor30Days} envases)
                </dd>
              </div>
            </dl>
          </div>
        </div>
      )}

      {activeTab === 'pediatrica' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="rounded-2xl border border-slate-200/90 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 lg:col-span-7">
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Conversor de dosis por peso (mg/kg/día a ml)
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Pre-cargado con el peso de {profile.name} ({profile.weightKg} kg). Verificá siempre con la indicación médica.
            </p>

            <div className="mt-5 grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Peso del paciente (kg)
                </label>
                <input
                  type="number"
                  step="0.1"
                  min="1"
                  value={pedWeight}
                  onChange={(e) => setPedWeight(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 font-mono text-sm text-slate-900 focus:border-blue-600 focus:bg-white dark:focus:bg-slate-950 focus:outline-none dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-100"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Dosis indicada (mg/kg/día)
                </label>
                <input
                  type="number"
                  step="1"
                  min="0.1"
                  value={mgPerKgDay}
                  onChange={(e) => setMgPerKgDay(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 font-mono text-sm text-slate-900 focus:border-blue-600 focus:bg-white dark:focus:bg-slate-950 focus:outline-none dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-100"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Frecuencia diaria (tomas/día)
                </label>
                <select
                  value={divDoses}
                  onChange={(e) => setDivDoses(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:bg-white dark:focus:bg-slate-950 focus:outline-none dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-100"
                >
                  <option value="1">1 toma / día (cada 24 h)</option>
                  <option value="2">2 tomas / día (cada 12 h)</option>
                  <option value="3">3 tomas / día (cada 8 h)</option>
                  <option value="4">4 tomas / día (cada 6 h)</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Jarabe (mg)
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={concMg}
                    onChange={(e) => setConcMg(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2.5 font-mono text-sm text-slate-900 focus:border-blue-600 focus:bg-white dark:focus:bg-slate-950 focus:outline-none dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    por cada (ml)
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={concMl}
                    onChange={(e) => setConcMl(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2.5 font-mono text-sm text-slate-900 focus:border-blue-600 focus:bg-white dark:focus:bg-slate-950 focus:outline-none dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-100"
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200/90 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 lg:col-span-5">
            <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Volumen exacto por toma
            </h3>
            <div className="mt-4 font-mono text-4xl font-bold tracking-tight text-blue-700 tabular-nums dark:text-blue-400">
              {mlPerDose.toFixed(2)} <span className="text-lg font-medium text-slate-500">ml</span>
            </div>
            <dl className="mt-6 space-y-3 border-t border-slate-100 pt-4 text-sm dark:border-slate-800">
              <div className="flex justify-between">
                <dt className="text-slate-500 dark:text-slate-400">Miligramos por toma</dt>
                <dd className="font-mono font-semibold text-slate-900 tabular-nums dark:text-slate-100">
                  {mgPerDose.toFixed(1)} mg
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500 dark:text-slate-400">Dosis diaria total</dt>
                <dd className="font-mono font-semibold text-slate-900 tabular-nums dark:text-slate-100">
                  {totalMgDay.toFixed(1)} mg/día
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500 dark:text-slate-400">Concentración efectiva</dt>
                <dd className="font-mono font-semibold text-slate-900 tabular-nums dark:text-slate-100">
                  {mgPerMl.toFixed(1)} mg/ml
                </dd>
              </div>
            </dl>
          </div>
        </div>
      )}

      {activeTab === 'antropometria' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="rounded-2xl border border-slate-200/90 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 lg:col-span-7">
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Índice de Masa Corporal (IMC) y Superficie Corporal
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Fórmula estándar de Quetelet (IMC) y Mosteller para superficie corporal (m²).
            </p>
            <div className="mt-5 grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Peso (kg)
                </label>
                <input
                  type="number"
                  step="0.1"
                  min="1"
                  value={anthroWeight}
                  onChange={(e) => setAnthroWeight(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 font-mono text-sm text-slate-900 focus:border-blue-600 focus:bg-white dark:focus:bg-slate-950 focus:outline-none dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Talla (cm)
                </label>
                <input
                  type="number"
                  step="1"
                  min="30"
                  value={anthroHeight}
                  onChange={(e) => setAnthroHeight(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 font-mono text-sm text-slate-900 focus:border-blue-600 focus:bg-white dark:focus:bg-slate-950 focus:outline-none dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-100"
                />
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200/90 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 lg:col-span-5">
            <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Índices antropométricos
            </h3>
            <div className="mt-4 flex items-baseline gap-3">
              <span className="font-mono text-4xl font-bold tracking-tight text-blue-700 tabular-nums dark:text-blue-400">
                {bmi.toFixed(1)}
              </span>
              <span className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                kg/m² · {bmiCategory}
              </span>
            </div>
            <dl className="mt-6 space-y-3 border-t border-slate-100 pt-4 text-sm dark:border-slate-800">
              <div className="flex justify-between">
                <dt className="text-slate-500 dark:text-slate-400">Superficie Corporal (Mosteller)</dt>
                <dd className="font-mono font-semibold text-slate-900 tabular-nums dark:text-slate-100">
                  {bsa.toFixed(2)} m²
                </dd>
              </div>
            </dl>
          </div>
        </div>
      )}

      {activeTab === 'renal' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="rounded-2xl border border-slate-200/90 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 lg:col-span-7">
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Clearance de Creatinina (Cockcroft-Gault)
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Estimación orientativa para ajuste de fármacos de eliminación renal.
            </p>
            <div className="mt-5 grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Edad (años)
                </label>
                <input
                  type="number"
                  min="1"
                  value={renalAge}
                  onChange={(e) => setRenalAge(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 font-mono text-sm text-slate-900 focus:border-blue-600 focus:bg-white dark:focus:bg-slate-950 focus:outline-none dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Peso (kg)
                </label>
                <input
                  type="number"
                  step="0.1"
                  min="1"
                  value={renalWeight}
                  onChange={(e) => setRenalWeight(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 font-mono text-sm text-slate-900 focus:border-blue-600 focus:bg-white dark:focus:bg-slate-950 focus:outline-none dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Creatinina sérica (mg/dL)
                </label>
                <input
                  type="number"
                  step="0.05"
                  min="0.1"
                  value={creatinine}
                  onChange={(e) => setCreatinine(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 font-mono text-sm text-slate-900 focus:border-blue-600 focus:bg-white dark:focus:bg-slate-950 focus:outline-none dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Sexo biológico
                </label>
                <select
                  value={sex}
                  onChange={(e) => setSex(e.target.value as 'F' | 'M')}
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:bg-white dark:focus:bg-slate-950 focus:outline-none dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-100"
                >
                  <option value="F">Femenino (× 0.85)</option>
                  <option value="M">Masculino (× 1.00)</option>
                </select>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200/90 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 lg:col-span-5">
            <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Depuración estimada (CrCl)
            </h3>
            <div className="mt-4 font-mono text-4xl font-bold tracking-tight text-blue-700 tabular-nums dark:text-blue-400">
              {crCl.toFixed(1)}{' '}
              <span className="text-lg font-medium text-slate-500">ml/min</span>
            </div>
            <p className="mt-4 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
              {crCl >= 90
                ? 'Rango habitual preservado (≥ 90 ml/min).'
                : crCl >= 60
                  ? 'Descenso leve (60–89 ml/min). Consultar requerimiento de ajuste según prospecto.'
                  : 'Filtrado reducido (< 60 ml/min). Requiere evaluación médica antes de ajustar posología.'}
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
