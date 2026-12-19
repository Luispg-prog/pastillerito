import React, {useMemo, useState} from 'react';
import {
  AlertTriangle,
  Bell,
  Calendar,
  CheckCircle2,
  ChevronDown,
  Clock,
  Edit3,
  FileDown,
  Layers,
  Music,
  PackagePlus,
  Pause,
  PauseCircle,
  Pill,
  Play,
  Plus,
  Search,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import {
  AlarmSettings,
  AlarmToneId,
  IntakeLog,
  Medication,
  MedicationBatch,
  Profile,
} from '../types';
import {
  ALARM_TONE_PRESETS,
  getToneLabel,
  startAlarmPlayback,
  stopAlarmPlayback,
} from '../utils/alarmAudio';
import {listCustomAlarmAudios, StoredAlarmAudioRecord} from '../utils/fileDb';
import {exportMedicationsPdf} from '../utils/pdfExport';
import {
  createId,
  formatMedicationTitle,
  getBatchExpirationStatus,
  sortBatchesFEFO,
} from '../utils/storage';
import {MedicationBatchesModal} from './MedicationBatchesModal';

export interface RestockBatchInput {
  lotNumber?: string;
  expirationDate?: string;
  notes?: string;
}

interface MedicationsViewProps {
  profile: Profile;
  medications: Medication[];
  intakeLogs: IntakeLog[];
  alarmSettings: AlarmSettings;
  onOpenAlarmSettings: () => void;
  onLogIntake: (medicationId: string) => void;
  onRestock: (medicationId: string, amount: number, batch?: RestockBatchInput) => void;
  onAddBatch: (
    medicationId: string,
    batch: {lotNumber: string; quantity: number; expirationDate: string; notes?: string}
  ) => void;
  onSaveMedication: (med: Omit<Medication, 'id' | 'profileId' | 'updatedAt'>, editId?: string) => void;
  onDeleteMedication: (medId: string) => void;
  onTogglePause: (medId: string) => void;
}

export const MedicationsView: React.FC<MedicationsViewProps> = ({
  profile,
  medications,
  intakeLogs,
  alarmSettings,
  onOpenAlarmSettings,
  onLogIntake,
  onRestock,
  onAddBatch,
  onSaveMedication,
  onDeleteMedication,
  onTogglePause,
}) => {
  const [search, setSearch] = useState('');
  const [filterMode, setFilterMode] = useState<'all' | 'daily' | 'low' | 'paused'>('all');
  const [mobileFilterMenuOpen, setMobileFilterMenuOpen] = useState(false);
  const [showMedModal, setShowMedModal] = useState(false);
  const [editingMed, setEditingMed] = useState<Medication | null>(null);
  const [restockTarget, setRestockTarget] = useState<Medication | null>(null);
  const [restockQty, setRestockQty] = useState('20');
  const [restockLotNumber, setRestockLotNumber] = useState('');
  const [restockLotExp, setRestockLotExp] = useState('');
  const [batchesModalMedId, setBatchesModalMedId] = useState<string | null>(null);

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
  const [paused, setPaused] = useState(false);
  const [medAlarmChoice, setMedAlarmChoice] = useState<string>('default');
  const [customTracks, setCustomTracks] = useState<StoredAlarmAudioRecord[]>([]);
  const [previewingMedTone, setPreviewingMedTone] = useState(false);
  const [batchesDraft, setBatchesDraft] = useState<MedicationBatch[]>([]);
  const [draftLotNumber, setDraftLotNumber] = useState('');
  const [draftLotQty, setDraftLotQty] = useState('30');
  const [draftLotExp, setDraftLotExp] = useState('');

  const encodeMedAlarmChoice = (toneId?: AlarmToneId, customAudioId?: string): string => {
    if (!toneId) return 'default';
    if (toneId === 'custom') return `custom:${customAudioId || ''}`;
    return toneId;
  };

  const refreshTracks = () => {
    listCustomAlarmAudios()
      .then(setCustomTracks)
      .catch(() => setCustomTracks([]));
  };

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
    setPaused(false);
    setMedAlarmChoice('default');
    setPreviewingMedTone(false);
    setBatchesDraft([]);
    setDraftLotNumber('');
    setDraftLotQty('30');
    setDraftLotExp('');
    refreshTracks();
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
    setPaused(Boolean(med.paused));
    setMedAlarmChoice(encodeMedAlarmChoice(med.alarmToneId, med.alarmCustomAudioId));
    setPreviewingMedTone(false);
    setBatchesDraft(med.batches ? [...med.batches] : []);
    setDraftLotNumber('');
    setDraftLotQty('30');
    setDraftLotExp('');
    refreshTracks();
    setShowMedModal(true);
  };

  const resolveMedAlarmSelection = (): {
    alarmToneId?: AlarmToneId;
    alarmCustomAudioId?: string;
  } => {
    if (medAlarmChoice === 'default') return {};
    if (medAlarmChoice.startsWith('custom:')) {
      return {
        alarmToneId: 'custom',
        alarmCustomAudioId: medAlarmChoice.slice('custom:'.length) || undefined,
      };
    }
    return {alarmToneId: medAlarmChoice as AlarmToneId};
  };

  const handleToggleMedTonePreview = async () => {
    if (previewingMedTone) {
      stopAlarmPlayback();
      setPreviewingMedTone(false);
      return;
    }
    const sel = resolveMedAlarmSelection();
    const targetTone = sel.alarmToneId ?? alarmSettings.toneId;
    const targetCustomId = sel.alarmToneId
      ? sel.alarmCustomAudioId
      : alarmSettings.customAudioId;
    setPreviewingMedTone(true);
    await startAlarmPlayback(
      targetTone,
      alarmSettings.volume,
      false,
      () => setPreviewingMedTone(false),
      targetCustomId
    );
  };

  const handleAddDraftLot = () => {
    const qty = Number(draftLotQty) || 0;
    if (qty <= 0) return;
    const lot: MedicationBatch = {
      id: createId('lote'),
      lotNumber: draftLotNumber.trim() || 'Sin lote',
      initialQuantity: qty,
      remainingQuantity: qty,
      expirationDate: draftLotExp.trim(),
      addedAt: new Date().toISOString(),
    };
    const nextBatches = [...batchesDraft, lot];
    setBatchesDraft(nextBatches);
    setStock(
      String(
        Number(
          nextBatches.reduce((sum, b) => sum + b.remainingQuantity, 0).toFixed(2)
        )
      )
    );
    setDraftLotNumber('');
    setDraftLotQty('30');
    setDraftLotExp('');
  };

  const handleRemoveDraftLot = (batchId: string) => {
    const nextBatches = batchesDraft.filter((b) => b.id !== batchId);
    setBatchesDraft(nextBatches);
    if (nextBatches.length > 0) {
      setStock(
        String(
          Number(
            nextBatches.reduce((sum, b) => sum + b.remainingQuantity, 0).toFixed(2)
          )
        )
      );
    }
  };

  const handleSaveForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    stopAlarmPlayback();
    setPreviewingMedTone(false);
    const times = scheduleTimesText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const {alarmToneId, alarmCustomAudioId} = resolveMedAlarmSelection();

    let finalBatches = [...batchesDraft];
    const pendingQty = Number(draftLotQty) || 0;
    if ((draftLotNumber.trim() || draftLotExp.trim()) && pendingQty > 0) {
      finalBatches = [
        ...finalBatches,
        {
          id: createId('lote'),
          lotNumber: draftLotNumber.trim() || 'Sin lote',
          initialQuantity: pendingQty,
          remainingQuantity: pendingQty,
          expirationDate: draftLotExp.trim(),
          addedAt: new Date().toISOString(),
        },
      ];
    }

    const computedStock =
      finalBatches.length > 0
        ? Number(
            finalBatches.reduce((sum, b) => sum + b.remainingQuantity, 0).toFixed(2)
          )
        : Math.max(0, Number(stock) || 0);

    onSaveMedication(
      {
        name: name.trim(),
        genericName: genericName.trim(),
        presentation: presentation.trim() || 'Comprimidos',
        dosage: dosage.trim(),
        stock: computedStock,
        minStock: Math.max(0, Number(minStock) || 0),
        unit: unit.trim() || 'u.',
        dosePerIntake: Math.max(0.25, Number(dosePerIntake) || 1),
        scheduleTimes: times,
        notes: notes.trim(),
        paused,
        alarmToneId,
        alarmCustomAudioId,
        batches: finalBatches.length > 0 ? finalBatches : undefined,
      },
      editingMed?.id
    );
    setShowMedModal(false);
  };

  const activeMeds = useMemo(
    () => medications.filter((m) => !m.paused),
    [medications]
  );

  const pausedMeds = useMemo(
    () => medications.filter((m) => Boolean(m.paused)),
    [medications]
  );

  const lowStockCount = useMemo(
    () => activeMeds.filter((m) => m.stock <= m.minStock).length,
    [activeMeds]
  );

  const dailySchedule = useMemo(() => {
    const items: {key: string; med: Medication; time: string}[] = [];
    for (const med of activeMeds) {
      if (med.scheduleTimes.length === 0) {
        items.push({key: `${med.id}_libre`, med, time: ''});
      } else {
        med.scheduleTimes.forEach((time, idx) => {
          items.push({key: `${med.id}_${idx}_${time}`, med, time});
        });
      }
    }
    return items.sort((a, b) => {
      if (!a.time && !b.time) return a.med.name.localeCompare(b.med.name);
      if (!a.time) return 1;
      if (!b.time) return -1;
      return a.time.localeCompare(b.time);
    });
  }, [activeMeds]);

  const filteredMeds = useMemo(() => {
    const q = search.trim().toLowerCase();
    return medications.filter((m) => {
      if (filterMode === 'daily' && m.paused) return false;
      if (filterMode === 'low' && (m.paused || m.stock > m.minStock)) return false;
      if (filterMode === 'paused' && !m.paused) return false;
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
            {activeMeds.length} medicamentos activos
            {pausedMeds.length > 0 ? ` · ${pausedMeds.length} en pausa` : ''} · {lowStockCount} con stock bajo en {profile.name}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onOpenAlarmSettings}
            className="inline-flex h-11 items-center gap-2 rounded-xl border border-blue-200 bg-blue-50/70 px-4 text-sm font-semibold text-blue-700 hover:bg-blue-100/80 dark:border-blue-800/70 dark:bg-blue-950/40 dark:text-blue-300 dark:hover:bg-blue-900/50 whitespace-nowrap"
          >
            <Music className="h-4 w-4" />
            Alarma y música
          </button>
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
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Activos diarios</p>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
            {activeMeds.length}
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
            className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:focus:bg-slate-900"
          />
        </div>
        {(() => {
          const filterOptions: {
            id: 'all' | 'daily' | 'low' | 'paused';
            label: string;
            count: number;
          }[] = [
            {id: 'all', label: 'Todos', count: medications.length},
            {id: 'daily', label: 'Tomas diarias', count: activeMeds.length},
            {id: 'low', label: 'Reponer', count: lowStockCount},
            {id: 'paused', label: 'Pausados', count: pausedMeds.length},
          ];
          const selectedOpt =
            filterOptions.find((o) => o.id === filterMode) ?? filterOptions[0];

          return (
            <>
              {/* Mobile collapsible dropdown menu */}
              <div className="sm:hidden">
                <button
                  type="button"
                  onClick={() => setMobileFilterMenuOpen((prev) => !prev)}
                  aria-expanded={mobileFilterMenuOpen}
                  className="flex h-10 w-full items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-xs font-semibold text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700/70"
                >
                  <span>
                    Ver:{' '}
                    <strong className="text-blue-600 dark:text-blue-400">
                      {selectedOpt.label} ({selectedOpt.count})
                    </strong>
                  </span>
                  <ChevronDown
                    className={`h-4 w-4 text-slate-500 transition-transform duration-200 ${
                      mobileFilterMenuOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {mobileFilterMenuOpen && (
                  <div className="mt-1.5 flex flex-col gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1.5 dark:border-slate-700 dark:bg-slate-800">
                    {filterOptions.map((opt) => {
                      const active = filterMode === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            setFilterMode(opt.id);
                            setMobileFilterMenuOpen(false);
                          }}
                          className={`flex h-9 w-full items-center justify-between rounded-lg px-3 text-xs font-semibold transition-colors ${
                            active
                              ? 'bg-blue-600 text-white shadow-sm'
                              : 'text-slate-700 hover:bg-slate-200/70 dark:text-slate-200 dark:hover:bg-slate-700/70'
                          }`}
                        >
                          <span>{opt.label}</span>
                          <span className="font-mono tabular-nums">({opt.count})</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Desktop / tablet segmented bar */}
              <div className="hidden sm:flex items-center gap-1 overflow-x-auto rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
                {filterOptions.map((opt) => {
                  const active = filterMode === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setFilterMode(opt.id)}
                      className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                        active
                          ? 'bg-blue-600 text-white shadow-sm'
                          : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                      }`}
                    >
                      {opt.label} ({opt.count})
                    </button>
                  );
                })}
              </div>
            </>
          );
        })()}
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
                const isPaused = Boolean(med.paused);
                const isOut = med.stock <= 0;
                const isLow = med.stock <= med.minStock;
                const dailyUsage = med.dosePerIntake * Math.max(1, med.scheduleTimes.length);
                const estDays = dailyUsage > 0 ? Math.floor(med.stock / dailyUsage) : 0;

                return (
                  <div
                    key={med.id}
                    className={`p-5 transition-colors ${
                      isPaused ? 'bg-slate-50/75 dark:bg-slate-950/40' : ''
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div className={`min-w-0 flex-1 ${isPaused ? 'opacity-75' : ''}`}>
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                          <span>{med.genericName || med.presentation}</span>
                          {!isPaused && med.scheduleTimes.length > 0 && (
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
                          {formatMedicationTitle(med)}
                        </h3>
                        {med.notes && (
                          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{med.notes}</p>
                        )}
                        {(() => {
                          const activeBatches = sortBatchesFEFO(med.batches ?? []).filter(
                            (b) => b.remainingQuantity > 0
                          );
                          if (activeBatches.length === 0) return null;
                          const primary = activeBatches[0];
                          const expStatus = getBatchExpirationStatus(primary.expirationDate);
                          return (
                            <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
                              <span
                                className={`inline-flex items-center gap-1 font-mono font-semibold ${
                                  expStatus === 'expired'
                                    ? 'text-red-600 dark:text-red-400'
                                    : expStatus === 'expiring_soon'
                                      ? 'text-amber-600 dark:text-amber-400'
                                      : 'text-slate-600 dark:text-slate-300'
                                }`}
                              >
                                <Layers className="h-3.5 w-3.5" />
                                Lote {primary.lotNumber || 'Sin lote'}
                                {primary.expirationDate ? ` · Vto ${primary.expirationDate}` : ''}
                                {expStatus === 'expired' && ' (Vencido)'}
                                {expStatus === 'expiring_soon' && ' (Próx. vto)'}
                              </span>
                              {activeBatches.length > 1 && (
                                <span className="text-slate-500 dark:text-slate-400">
                                  +{activeBatches.length - 1} {activeBatches.length - 1 === 1 ? 'lote más' : 'lotes más'}
                                </span>
                              )}
                            </div>
                          );
                        })()}
                      </div>

                      <div className="text-right">
                        <div className="font-mono text-xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
                          {med.stock}{' '}
                          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                            {med.unit}
                          </span>
                        </div>
                        <div className="mt-0.5 flex items-center justify-end gap-1 text-xs font-medium">
                          {isPaused ? (
                            <span className="inline-flex items-center gap-1 text-slate-500 dark:text-slate-400">
                              <PauseCircle className="h-3.5 w-3.5" />
                              En pausa · No en tomas diarias
                            </span>
                          ) : isOut ? (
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
                        {isPaused ? (
                          'Tomas diarias suspendidas'
                        ) : (
                          <>
                            Dosis por toma:{' '}
                            <strong className="font-mono text-slate-700 dark:text-slate-200">
                              {med.dosePerIntake} {med.unit}
                            </strong>
                          </>
                        )}
                      </span>

                      <div className="flex flex-wrap items-center gap-2">
                        {isPaused ? (
                          <button
                            type="button"
                            onClick={() => onTogglePause(med.id)}
                            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-blue-600 px-3 text-xs font-semibold text-white hover:bg-blue-700 whitespace-nowrap"
                          >
                            <Play className="h-3.5 w-3.5" />
                            Reanudar
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onLogIntake(med.id)}
                            disabled={med.stock < med.dosePerIntake}
                            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-blue-600 px-3 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-40 whitespace-nowrap"
                          >
                            Registrar toma (-{med.dosePerIntake})
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setRestockTarget(med);
                            setRestockQty('20');
                            setRestockLotNumber('');
                            setRestockLotExp('');
                          }}
                          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50/70 px-3 text-xs font-semibold text-blue-700 hover:bg-blue-100/80 dark:border-blue-800/70 dark:bg-blue-950/40 dark:text-blue-300 dark:hover:bg-blue-900/50 whitespace-nowrap"
                        >
                          <PackagePlus className="h-3.5 w-3.5" />
                          Reponer
                        </button>
                        <button
                          type="button"
                          onClick={() => setBatchesModalMedId(med.id)}
                          title="Ver o agregar lotes, vencimientos e historial"
                          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50/70 px-3 text-xs font-semibold text-blue-700 hover:bg-blue-100/80 dark:border-blue-800/70 dark:bg-blue-950/40 dark:text-blue-300 dark:hover:bg-blue-900/50 whitespace-nowrap"
                        >
                          <Layers className="h-3.5 w-3.5" />
                          Lotes{med.batches && med.batches.length > 0 ? ` (${med.batches.length})` : ''}
                        </button>
                        {!isPaused && (
                          <button
                            type="button"
                            onClick={() => onTogglePause(med.id)}
                            title="Pausar medicamento (ocultar de tomas diarias)"
                            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50/70 px-3 text-xs font-semibold text-blue-700 hover:bg-blue-100/80 dark:border-blue-800/70 dark:bg-blue-950/40 dark:text-blue-300 dark:hover:bg-blue-900/50 whitespace-nowrap"
                          >
                            <Pause className="h-3.5 w-3.5" />
                            Pausar
                          </button>
                        )}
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

        {/* Right Sidebar: Tomas Diarias + Recent Intake History */}
        <div className="space-y-6">
          {/* Active Daily Intakes Schedule (excludes paused meds) */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Tomas diarias
              </h2>
              <span className="font-mono text-xs font-semibold tabular-nums text-blue-600 dark:text-blue-400">
                {dailySchedule.length}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Solo medicamentos activos en esquema diario.
            </p>

            {dailySchedule.length === 0 ? (
              <p className="mt-5 text-center text-xs text-slate-400">
                No hay tomas diarias activas en este perfil.
              </p>
            ) : (
              <ul className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
                {dailySchedule.map(({key, med, time}) => (
                  <li key={key} className="flex items-center justify-between gap-3 py-2.5">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold tabular-nums text-blue-600 dark:text-blue-400">
                          {time || 'Libre'}
                        </span>
                        <p className="truncate text-sm font-semibold text-slate-800 dark:text-slate-200">
                          {formatMedicationTitle(med)}
                        </p>
                      </div>
                      <p className="font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                        {med.dosePerIntake} {med.unit} · Stock: {med.stock}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onLogIntake(med.id)}
                      disabled={med.stock < med.dosePerIntake}
                      className="inline-flex h-8 shrink-0 items-center rounded-lg bg-blue-600 px-2.5 text-[11px] font-semibold text-white hover:bg-blue-700 disabled:opacity-40 whitespace-nowrap"
                    >
                      Tomar
                    </button>
                  </li>
                ))}
              </ul>
            )}

            <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
              <div className="flex min-w-0 items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                <Bell className="h-3.5 w-3.5 shrink-0 text-blue-600 dark:text-blue-400" />
                <span className="truncate">
                  {alarmSettings.enabled
                    ? getToneLabel(alarmSettings.toneId, alarmSettings.customAudioName)
                    : 'Alarma desactivada'}
                </span>
              </div>
              <button
                type="button"
                onClick={onOpenAlarmSettings}
                className="shrink-0 text-xs font-semibold text-blue-600 hover:underline dark:text-blue-400"
              >
                Elegir música
              </button>
            </div>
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
      </div>

      {/* Add/Edit Medication Modal */}
      {showMedModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/70 sm:p-4 backdrop-blur-sm">
          <div className="flex max-h-[92vh] w-full max-w-xl flex-col overflow-hidden rounded-t-3xl sm:rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
            <div className="flex shrink-0 items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                {editingMed ? 'Editar medicamento' : 'Nuevo medicamento'}
              </h3>
              <button
                type="button"
                onClick={() => {
                  stopAlarmPlayback();
                  setPreviewingMedTone(false);
                  setShowMedModal(false);
                }}
                className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveForm} className="flex-1 space-y-3.5 overflow-y-auto p-5">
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
                    disabled={batchesDraft.length > 0}
                    value={
                      batchesDraft.length > 0
                        ? String(
                            Number(
                              batchesDraft
                                .reduce((sum, b) => sum + b.remainingQuantity, 0)
                                .toFixed(2)
                            )
                          )
                        : stock
                    }
                    onChange={(e) => setStock(e.target.value)}
                    className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 font-mono text-sm disabled:bg-slate-100 disabled:text-slate-500 dark:border-slate-700 dark:bg-slate-800 dark:disabled:bg-slate-800/60"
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

              <div>
                <div className="mb-1 flex items-center justify-between gap-2">
                  <label
                    htmlFor="med-alarm-music-select"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                  >
                    Música de alarma para este medicamento
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      stopAlarmPlayback();
                      setPreviewingMedTone(false);
                      setShowMedModal(false);
                      onOpenAlarmSettings();
                    }}
                    className="text-[11px] font-semibold text-blue-600 hover:underline dark:text-blue-400"
                  >
                    Subir / gestionar canciones
                  </button>
                </div>
                <div className="flex items-center gap-2">
                  <select
                    id="med-alarm-music-select"
                    value={medAlarmChoice}
                    onChange={(e) => {
                      stopAlarmPlayback();
                      setPreviewingMedTone(false);
                      setMedAlarmChoice(e.target.value);
                    }}
                    className="h-10 flex-1 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  >
                    <option value="default">
                      Usar música general ({getToneLabel(alarmSettings.toneId, alarmSettings.customAudioName)})
                    </option>
                    <optgroup label="Melodías integradas">
                      {ALARM_TONE_PRESETS.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.label}
                        </option>
                      ))}
                    </optgroup>
                    {customTracks.length > 0 && (
                      <optgroup label="Mi música guardada">
                        {customTracks.map((track) => (
                          <option key={track.id} value={`custom:${track.id}`}>
                            {track.fileName}
                          </option>
                        ))}
                      </optgroup>
                    )}
                  </select>
                  <button
                    type="button"
                    onClick={() => void handleToggleMedTonePreview()}
                    aria-label={previewingMedTone ? 'Detener prueba' : 'Escuchar música'}
                    className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50/70 px-3 text-xs font-semibold text-blue-700 hover:bg-blue-100/80 dark:border-blue-800/70 dark:bg-blue-950/40 dark:text-blue-300"
                  >
                    {previewingMedTone ? (
                      <>
                        <Square className="h-3.5 w-3.5" />
                        Detener
                      </>
                    ) : (
                      <>
                        <Play className="h-3.5 w-3.5" />
                        Probar
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Lots & Expiration Section */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-950/40">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-200">
                    <Layers className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                    Lotes y fecha de vencimiento
                  </span>
                  {batchesDraft.length > 0 && (
                    <span className="font-mono text-[11px] font-semibold text-blue-600 dark:text-blue-400">
                      {batchesDraft.length} {batchesDraft.length === 1 ? 'lote' : 'lotes'}
                    </span>
                  )}
                </div>
                <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                  Agrega uno o varios lotes con su cantidad y vencimiento (el stock total se sumará automáticamente).
                </p>

                <div className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                      N.º de lote
                    </label>
                    <input
                      type="text"
                      value={draftLotNumber}
                      onChange={(e) => setDraftLotNumber(e.target.value)}
                      placeholder="Ej: L2504A"
                      className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 font-mono text-xs dark:border-slate-700 dark:bg-slate-800"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                      Cant. del lote
                    </label>
                    <input
                      type="number"
                      min="0.25"
                      step="0.25"
                      value={draftLotQty}
                      onChange={(e) => setDraftLotQty(e.target.value)}
                      className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 font-mono text-xs dark:border-slate-700 dark:bg-slate-800"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                      Vencimiento
                    </label>
                    <input
                      type="date"
                      value={draftLotExp}
                      onChange={(e) => setDraftLotExp(e.target.value)}
                      className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-800"
                    />
                  </div>
                  <div className="flex items-end">
                    <button
                      type="button"
                      onClick={handleAddDraftLot}
                      className="inline-flex h-9 w-full items-center justify-center gap-1 rounded-lg border border-blue-200 bg-blue-50/70 px-2.5 text-xs font-semibold text-blue-700 hover:bg-blue-100/80 dark:border-blue-800/70 dark:bg-blue-950/40 dark:text-blue-300 whitespace-nowrap"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Agregar lote
                    </button>
                  </div>
                </div>

                {batchesDraft.length > 0 && (
                  <ul className="mt-3 divide-y divide-slate-200 overflow-hidden rounded-lg border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
                    {batchesDraft.map((lot) => (
                      <li
                        key={lot.id}
                        className="flex items-center justify-between gap-2 px-3 py-2 text-xs"
                      >
                        <div className="min-w-0">
                          <span className="font-mono font-bold text-slate-900 dark:text-slate-100">
                            Lote {lot.lotNumber}
                          </span>
                          <span className="mx-1.5 text-slate-400">·</span>
                          <span className="font-mono font-semibold text-blue-600 dark:text-blue-400">
                            {lot.remainingQuantity} {unit}
                          </span>
                          {lot.expirationDate && (
                            <span className="ml-2 inline-flex items-center gap-1 font-mono text-[11px] text-slate-500 dark:text-slate-400">
                              <Calendar className="h-3 w-3" />
                              Vto {lot.expirationDate}
                            </span>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemoveDraftLot(lot.id)}
                          aria-label={`Quitar lote ${lot.lotNumber}`}
                          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40 dark:hover:text-red-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-slate-200 p-3 text-xs font-medium text-slate-700 dark:border-slate-800 dark:text-slate-200">
                <input
                  type="checkbox"
                  checked={paused}
                  onChange={(e) => setPaused(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-blue-600"
                />
                Pausar medicamento (no mostrar en tomas diarias)
              </label>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    stopAlarmPlayback();
                    setPreviewingMedTone(false);
                    setShowMedModal(false);
                  }}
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
              Reponer stock — {formatMedicationTitle(restockTarget)}
            </h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Stock actual: {restockTarget.stock} {restockTarget.unit}
            </p>
            <div className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Cantidad a sumar ({restockTarget.unit})
                </label>
                <input
                  type="number"
                  min="0.25"
                  step="0.25"
                  value={restockQty}
                  onChange={(e) => setRestockQty(e.target.value)}
                  className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 font-mono text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    N.º de lote (opcional)
                  </label>
                  <input
                    type="text"
                    value={restockLotNumber}
                    onChange={(e) => setRestockLotNumber(e.target.value)}
                    placeholder="Ej: L2506B"
                    className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 font-mono text-xs dark:border-slate-700 dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Vencimiento
                  </label>
                  <input
                    type="date"
                    value={restockLotExp}
                    onChange={(e) => setRestockLotExp(e.target.value)}
                    className="h-10 w-full rounded-xl border border-slate-200 bg-white px-2.5 font-mono text-xs dark:border-slate-700 dark:bg-slate-800"
                  />
                </div>
              </div>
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
                  if (amt > 0) {
                    onRestock(restockTarget.id, amt, {
                      lotNumber: restockLotNumber.trim() || undefined,
                      expirationDate: restockLotExp.trim() || undefined,
                    });
                  }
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

      {/* Lots & History Modal */}
      {batchesModalMedId && (() => {
        const targetMed = medications.find((m) => m.id === batchesModalMedId);
        if (!targetMed) return null;
        return (
          <MedicationBatchesModal
            medication={targetMed}
            onAddBatch={onAddBatch}
            onClose={() => setBatchesModalMedId(null)}
          />
        );
      })()}
    </div>
  );
};
