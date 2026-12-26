import React, {useEffect, useMemo, useState} from 'react';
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
  MedicationRecurrenceType,
  Profile,
} from '../types';
import {
  ALARM_TONE_PRESETS,
  getToneLabel,
  startAlarmPlayback,
  stopAlarmPlayback,
} from '../utils/alarmAudio';
import {listCustomAlarmAudios, StoredAlarmAudioRecord} from '../utils/fileDb';
import {
  WEEKDAY_OPTIONS,
  formatIsoDateShort,
  getAverageDailyTakes,
  getRecurrenceShortLabel,
  isMedicationDueOnDate,
  normalizeMedicationRecurrence,
} from '../utils/medicationSchedule';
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
  onLogIntake: (medicationId: string, scheduledTime?: string) => void;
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
  const [activeSectionTab, setActiveSectionTab] = useState<'toma' | 'stock'>('toma');
  const [filterMode, setFilterMode] = useState<'all' | 'daily' | 'low' | 'paused'>('all');
  const [dailyGroupBy, setDailyGroupBy] = useState<'time' | 'name'>('time');
  const [mobileFilterMenuOpen, setMobileFilterMenuOpen] = useState(false);

  const getLocalDateKey = (date: Date = new Date()): string => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  const [todayKey, setTodayKey] = useState<string>(() => getLocalDateKey());

  useEffect(() => {
    const syncToday = () => {
      const next = getLocalDateKey();
      setTodayKey((prev) => (prev === next ? prev : next));
    };
    const intervalId = window.setInterval(syncToday, 30_000);
    document.addEventListener('visibilitychange', syncToday);
    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', syncToday);
    };
  }, []);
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
  const [refillAlarmEnabled, setRefillAlarmEnabled] = useState(true);
  const [unit, setUnit] = useState('comp.');
  const [dosePerIntake, setDosePerIntake] = useState('1');
  const [scheduleTimesText, setScheduleTimesText] = useState('08:00, 20:00');
  const [recurrenceType, setRecurrenceType] = useState<MedicationRecurrenceType>('daily');
  const [recurrenceWeekdays, setRecurrenceWeekdays] = useState<number[]>([]);
  const [recurrenceMonthDays, setRecurrenceMonthDays] = useState<number[]>([]);
  const [recurrenceDates, setRecurrenceDates] = useState<string[]>([]);
  const [recurrenceDateDraft, setRecurrenceDateDraft] = useState('');
  const [recurrenceRepeatYearly, setRecurrenceRepeatYearly] = useState(false);
  const [recurrenceError, setRecurrenceError] = useState<string | null>(null);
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
    setRefillAlarmEnabled(true);
    setUnit('comp.');
    setDosePerIntake('1');
    setScheduleTimesText('08:00, 20:00');
    setRecurrenceType('daily');
    setRecurrenceWeekdays([]);
    setRecurrenceMonthDays([]);
    setRecurrenceDates([]);
    setRecurrenceDateDraft('');
    setRecurrenceRepeatYearly(false);
    setRecurrenceError(null);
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
    setRefillAlarmEnabled(med.refillAlarmEnabled !== false);
    setUnit(med.unit);
    setDosePerIntake(String(med.dosePerIntake));
    setScheduleTimesText(med.scheduleTimes.join(', '));
    const rec = med.scheduleRecurrence;
    setRecurrenceType(rec?.type ?? 'daily');
    setRecurrenceWeekdays(rec?.weekdays ? [...rec.weekdays] : []);
    setRecurrenceMonthDays(rec?.monthDays ? [...rec.monthDays] : []);
    setRecurrenceDates(rec?.specificDates ? [...rec.specificDates] : []);
    setRecurrenceDateDraft('');
    setRecurrenceRepeatYearly(Boolean(rec?.repeatYearly));
    setRecurrenceError(null);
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

  const handleToggleWeekday = (dayValue: number) => {
    setRecurrenceError(null);
    setRecurrenceWeekdays((prev) =>
      prev.includes(dayValue) ? prev.filter((d) => d !== dayValue) : [...prev, dayValue]
    );
  };

  const handleToggleMonthDay = (dayOfMonth: number) => {
    setRecurrenceError(null);
    setRecurrenceMonthDays((prev) =>
      prev.includes(dayOfMonth)
        ? prev.filter((d) => d !== dayOfMonth)
        : [...prev, dayOfMonth].sort((a, b) => a - b)
    );
  };

  const handleAddSpecificDate = () => {
    const picked = recurrenceDateDraft.trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(picked)) return;
    setRecurrenceError(null);
    setRecurrenceDates((prev) =>
      prev.includes(picked) ? prev : [...prev, picked].sort((a, b) => a.localeCompare(b))
    );
    setRecurrenceDateDraft('');
  };

  const handleRemoveSpecificDate = (iso: string) => {
    setRecurrenceDates((prev) => prev.filter((d) => d !== iso));
  };

  const handleSaveForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    let finalDates = [...recurrenceDates];
    const pendingDate = recurrenceDateDraft.trim();
    if (
      recurrenceType === 'dates' &&
      /^\d{4}-\d{2}-\d{2}$/.test(pendingDate) &&
      !finalDates.includes(pendingDate)
    ) {
      finalDates = [...finalDates, pendingDate].sort((a, b) => a.localeCompare(b));
    }

    if (recurrenceType === 'weekly' && recurrenceWeekdays.length === 0) {
      setRecurrenceError('Selecciona al menos un día de la semana.');
      return;
    }
    if (recurrenceType === 'monthly' && recurrenceMonthDays.length === 0) {
      setRecurrenceError('Selecciona al menos un día del mes.');
      return;
    }
    if (recurrenceType === 'dates' && finalDates.length === 0) {
      setRecurrenceError('Agrega al menos una fecha.');
      return;
    }
    setRecurrenceError(null);

    stopAlarmPlayback();
    setPreviewingMedTone(false);
    const times = scheduleTimesText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const {alarmToneId, alarmCustomAudioId} = resolveMedAlarmSelection();

    const normalizedRecurrence = normalizeMedicationRecurrence({
      type: recurrenceType,
      weekdays: recurrenceType === 'weekly' ? recurrenceWeekdays : undefined,
      monthDays: recurrenceType === 'monthly' ? recurrenceMonthDays : undefined,
      specificDates: recurrenceType === 'dates' ? finalDates : undefined,
      repeatYearly: recurrenceType === 'dates' ? recurrenceRepeatYearly : undefined,
    });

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
        refillAlarmEnabled,
        unit: unit.trim() || 'u.',
        dosePerIntake: Math.max(0.25, Number(dosePerIntake) || 1),
        scheduleTimes: times,
        scheduleRecurrence: normalizedRecurrence,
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

  const refillAlarmMeds = useMemo(
    () =>
      activeMeds.filter(
        (m) =>
          m.stock <= 0 ||
          (m.minStock > 0 && m.refillAlarmEnabled !== false && m.stock <= m.minStock)
      ),
    [activeMeds]
  );

  const dailyMedsToday = useMemo(
    () => activeMeds.filter((m) => isMedicationDueOnDate(m, todayKey)),
    [activeMeds, todayKey]
  );

  const dailySchedule = useMemo(() => {
    const items: {key: string; med: Medication; time: string}[] = [];
    for (const med of dailyMedsToday) {
      const uniqueTimes = Array.from(
        new Set(med.scheduleTimes.map((t) => t.trim()).filter(Boolean))
      );
      if (uniqueTimes.length === 0) {
        items.push({key: `${med.id}_libre`, med, time: ''});
      } else {
        uniqueTimes.forEach((time, idx) => {
          items.push({key: `${med.id}_${idx}_${time}`, med, time});
        });
      }
    }
    return items.sort((a, b) => {
      if (!a.time && !b.time) {
        return formatMedicationTitle(a.med).localeCompare(formatMedicationTitle(b.med), 'es');
      }
      if (!a.time) return 1;
      if (!b.time) return -1;
      const byTime = a.time.localeCompare(b.time);
      if (byTime !== 0) return byTime;
      return formatMedicationTitle(a.med).localeCompare(formatMedicationTitle(b.med), 'es');
    });
  }, [dailyMedsToday]);

  const dailyGroupsByTime = useMemo(() => {
    const map = new Map<string, {time: string; items: {key: string; med: Medication}[]}>();
    for (const item of dailySchedule) {
      const timeKey = item.time || '';
      const existing = map.get(timeKey);
      if (existing) {
        existing.items.push({key: item.key, med: item.med});
      } else {
        map.set(timeKey, {time: timeKey, items: [{key: item.key, med: item.med}]});
      }
    }
    return Array.from(map.values())
      .map((group) => ({
        ...group,
        items: [...group.items].sort((a, b) =>
          formatMedicationTitle(a.med).localeCompare(formatMedicationTitle(b.med), 'es')
        ),
      }))
      .sort((a, b) => {
        if (!a.time && !b.time) return 0;
        if (!a.time) return 1;
        if (!b.time) return -1;
        return a.time.localeCompare(b.time);
      });
  }, [dailySchedule]);

  const dailyGroupsByName = useMemo(() => {
    const map = new Map<
      string,
      {
        groupKey: string;
        displayName: string;
        entries: {med: Medication; times: string[]}[];
        allTimes: string[];
      }
    >();

    for (const med of dailyMedsToday) {
      const title = formatMedicationTitle(med);
      const groupKey = med.name.trim().toLowerCase() || title.toLowerCase();
      const sortedTimes = Array.from(
        new Set(med.scheduleTimes.map((t) => t.trim()).filter(Boolean))
      ).sort((a, b) => a.localeCompare(b));

      const existing = map.get(groupKey);
      if (existing) {
        existing.entries.push({med, times: sortedTimes});
        for (const t of sortedTimes) {
          if (!existing.allTimes.includes(t)) existing.allTimes.push(t);
        }
        existing.allTimes.sort((a, b) => a.localeCompare(b));
      } else {
        map.set(groupKey, {
          groupKey,
          displayName: existingNameForGroup(med),
          entries: [{med, times: sortedTimes}],
          allTimes: [...sortedTimes],
        });
      }
    }

    function existingNameForGroup(med: Medication): string {
      return med.name.trim() || formatMedicationTitle(med);
    }

    return Array.from(map.values()).sort((a, b) =>
      a.displayName.localeCompare(b.displayName, 'es')
    );
  }, [dailyMedsToday]);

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

  const {takenTodayByMed, takenTodayBySlot} = useMemo(() => {
    const byMed = new Set<string>();
    const bySlot = new Set<string>();
    const medScheduleCount = new Map<string, number>();

    for (const med of activeMeds) {
      const count = new Set(med.scheduleTimes.map((t) => t.trim()).filter(Boolean)).size;
      medScheduleCount.set(med.id, count);
    }

    for (const log of intakeLogs) {
      const parsed = new Date(log.takenAt);
      if (Number.isNaN(parsed.getTime())) continue;
      if (getLocalDateKey(parsed) !== todayKey) continue;

      byMed.add(log.medicationId);
      const timeTag = log.scheduledTime?.trim();
      if (timeTag) {
        bySlot.add(`${log.medicationId}|${timeTag}`);
      } else if ((medScheduleCount.get(log.medicationId) ?? 0) <= 1) {
        bySlot.add(`${log.medicationId}|*`);
      }
    }

    return {takenTodayByMed: byMed, takenTodayBySlot: bySlot};
  }, [activeMeds, intakeLogs, todayKey]);

  const isSlotTakenToday = (medId: string, time: string): boolean => {
    if (!time) return takenTodayByMed.has(medId);
    return (
      takenTodayBySlot.has(`${medId}|${time}`) ||
      takenTodayBySlot.has(`${medId}|*`)
    );
  };

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Main Section Tabs: Toma / Stock */}
      <div
        className="grid grid-cols-2 gap-1.5 rounded-2xl border border-slate-200 bg-white p-1.5 dark:border-slate-800 dark:bg-slate-900"
        role="tablist"
        aria-label="Secciones de medicamentos"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeSectionTab === 'toma'}
          onClick={() => setActiveSectionTab('toma')}
          className={`inline-flex h-11 items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold transition-colors whitespace-nowrap ${
            activeSectionTab === 'toma'
              ? 'bg-blue-600 text-white shadow-sm'
              : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100'
          }`}
        >
          <Clock className="h-4 w-4 shrink-0" />
          <span>Toma</span>
          <span
            className={`font-mono text-xs tabular-nums ${
              activeSectionTab === 'toma'
                ? 'text-blue-100'
                : 'text-slate-400 dark:text-slate-500'
            }`}
          >
            ({dailySchedule.length})
          </span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeSectionTab === 'stock'}
          onClick={() => setActiveSectionTab('stock')}
          className={`inline-flex h-11 items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold transition-colors whitespace-nowrap ${
            activeSectionTab === 'stock'
              ? 'bg-blue-600 text-white shadow-sm'
              : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100'
          }`}
        >
          <Pill className="h-4 w-4 shrink-0" />
          <span>Stock</span>
          <span
            className={`font-mono text-xs tabular-nums ${
              activeSectionTab === 'stock'
                ? 'text-blue-100'
                : 'text-slate-400 dark:text-slate-500'
            }`}
          >
            ({medications.length})
          </span>
        </button>
      </div>

      {activeSectionTab === 'toma' ? (
        /* First Tab: Toma — Daily Intakes Schedule */
        <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 sm:text-lg">
                  Tomas diarias
                </h2>
                <span className="font-mono text-xs font-semibold tabular-nums text-blue-600 dark:text-blue-400">
                  ({dailySchedule.length})
                </span>
              </div>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Agrupadas por {dailyGroupBy === 'time' ? 'horario y nombre' : 'nombre y horario'}.
              </p>
            </div>

            {dailySchedule.length > 0 && (
              <div
                className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800 sm:w-auto sm:shrink-0"
                role="tablist"
                aria-label="Agrupar tomas diarias"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={dailyGroupBy === 'time'}
                  onClick={() => setDailyGroupBy('time')}
                  className={`inline-flex h-10 items-center justify-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-colors whitespace-nowrap sm:h-9 ${
                    dailyGroupBy === 'time'
                      ? 'bg-blue-600 text-white shadow-sm'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                  }`}
                >
                  <Clock className="h-3.5 w-3.5 shrink-0" />
                  Por horario
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={dailyGroupBy === 'name'}
                  onClick={() => setDailyGroupBy('name')}
                  className={`inline-flex h-10 items-center justify-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-colors whitespace-nowrap sm:h-9 ${
                    dailyGroupBy === 'name'
                      ? 'bg-blue-600 text-white shadow-sm'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                  }`}
                >
                  <Pill className="h-3.5 w-3.5 shrink-0" />
                  Por nombre
                </button>
              </div>
            )}
          </div>

          {dailySchedule.length === 0 ? (
            <p className="py-10 text-center text-sm text-slate-400">
              No hay tomas diarias activas en este perfil.
            </p>
          ) : dailyGroupBy === 'time' ? (
            <div className="mt-4 grid grid-cols-1 gap-3.5 md:grid-cols-2">
              {dailyGroupsByTime.map((group) => (
                <div
                  key={group.time || 'libre'}
                  className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800"
                >
                  <div className="flex items-center justify-between gap-2 border-b border-slate-100 bg-slate-50 px-3.5 py-2.5 dark:border-slate-800 dark:bg-slate-800/70">
                    <span className="inline-flex items-center gap-1.5 font-mono text-sm font-bold tabular-nums text-blue-600 dark:text-blue-400 sm:text-xs">
                      <Clock className="h-4 w-4 shrink-0 sm:h-3.5 sm:w-3.5" />
                      {group.time || 'Horario libre'}
                    </span>
                    <span className="text-xs font-medium text-slate-500 dark:text-slate-400 sm:text-[11px]">
                      {group.items.length} {group.items.length === 1 ? 'toma' : 'tomas'}
                    </span>
                  </div>
                  <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                    {group.items.map(({key, med}) => {
                      const alreadyTaken = isSlotTakenToday(med.id, group.time);
                      const outOfStock = med.stock < med.dosePerIntake;
                      return (
                        <li
                          key={key}
                          className="flex items-center justify-between gap-3 px-3.5 py-3"
                        >
                          <div className="min-w-0">
                            <p
                              className={`text-[15px] font-semibold leading-snug sm:text-sm ${
                                alreadyTaken
                                  ? 'text-slate-400 dark:text-slate-500'
                                  : 'text-slate-800 dark:text-slate-200'
                              }`}
                            >
                              {formatMedicationTitle(med)}
                            </p>
                            <p className="mt-0.5 font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                              {med.dosePerIntake} {med.unit} · Stock de recarga: {med.minStock}
                              {(() => {
                                const recLabel = getRecurrenceShortLabel(med.scheduleRecurrence);
                                return recLabel ? (
                                  <span className="font-sans text-slate-500 dark:text-slate-400">
                                    {' '}
                                    · {recLabel}
                                  </span>
                                ) : null;
                              })()}
                            </p>
                            {(() => {
                              const toRefill = Number((med.stock - med.minStock).toFixed(2));
                              if (med.stock <= 0) {
                                return (
                                  <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-semibold text-red-600 dark:text-red-400">
                                    <AlertTriangle className="h-3 w-3 shrink-0" />
                                    Sin stock · Recargar ahora
                                  </p>
                                );
                              }
                              if (med.minStock > 0 && med.stock <= med.minStock) {
                                return (
                                  <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700 dark:text-amber-400">
                                    <Bell className="h-3 w-3 shrink-0" />
                                    {med.refillAlarmEnabled !== false
                                      ? 'Alarma de recarga'
                                      : 'Stock bajo'}
                                    : quedan {med.stock} {med.unit}
                                  </p>
                                );
                              }
                              if (med.minStock > 0) {
                                return (
                                  <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                                    Faltan <span className="font-mono font-semibold tabular-nums text-slate-700 dark:text-slate-300">{toRefill} {med.unit}</span> para recarga
                                  </p>
                                );
                              }
                              return null;
                            })()}
                          </div>
                          <button
                            type="button"
                            onClick={() => onLogIntake(med.id, group.time || undefined)}
                            disabled={alreadyTaken || outOfStock}
                            aria-disabled={alreadyTaken || outOfStock}
                            title={
                              alreadyTaken
                                ? 'Ya tomado hoy. Se reactivará mañana.'
                                : outOfStock
                                  ? 'Sin stock suficiente'
                                  : `Registrar toma de ${med.name}`
                            }
                            className={`inline-flex h-10 shrink-0 items-center justify-center rounded-lg px-3.5 text-xs font-semibold whitespace-nowrap transition-colors sm:h-9 ${
                              alreadyTaken
                                ? 'cursor-not-allowed border border-slate-200 bg-slate-200/80 text-slate-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400'
                                : 'bg-blue-600 text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-40'
                            }`}
                          >
                            {alreadyTaken ? 'Tomado' : 'Tomar'}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))}
            </div>
          ) : (
            <div className="mt-4 grid grid-cols-1 gap-3.5 md:grid-cols-2">
              {dailyGroupsByName.map((group) => (
                <div
                  key={group.groupKey}
                  className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800"
                >
                  <div className="flex items-center justify-between gap-2 border-b border-slate-100 bg-slate-50 px-3.5 py-2.5 dark:border-slate-800 dark:bg-slate-800/70">
                    <span className="inline-flex min-w-0 items-center gap-1.5 text-[15px] font-bold text-slate-900 dark:text-slate-100 sm:text-sm">
                      <Pill className="h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400 sm:h-3.5 sm:w-3.5" />
                      <span className="truncate">{group.displayName}</span>
                    </span>
                    <span className="shrink-0 font-mono text-xs font-medium tabular-nums text-slate-500 dark:text-slate-400 sm:text-[11px]">
                      {group.allTimes.length > 0
                        ? `${group.allTimes.length} ${group.allTimes.length === 1 ? 'horario' : 'horarios'}`
                        : 'Libre'}
                    </span>
                  </div>
                  <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                    {group.entries.map(({med, times}) => {
                      const alreadyTaken = takenTodayByMed.has(med.id);
                      const outOfStock = med.stock < med.dosePerIntake;
                      const nextUntakenTime =
                        times.find((t) => !isSlotTakenToday(med.id, t)) ?? times[0];
                      return (
                        <li
                          key={med.id}
                          className="flex items-center justify-between gap-3 px-3.5 py-3"
                        >
                          <div className="min-w-0">
                            {group.entries.length > 1 && (
                              <p
                                className={`text-xs font-semibold ${
                                  alreadyTaken
                                    ? 'text-slate-400 dark:text-slate-500'
                                    : 'text-slate-700 dark:text-slate-300'
                                }`}
                              >
                                {formatMedicationTitle(med)}
                              </p>
                            )}
                            <p
                              className={`inline-flex flex-wrap items-center gap-x-1.5 gap-y-0.5 font-mono text-sm font-bold tabular-nums sm:text-xs ${
                                alreadyTaken
                                  ? 'text-slate-400 dark:text-slate-500'
                                  : 'text-blue-600 dark:text-blue-400'
                              }`}
                            >
                              <Clock className="h-3.5 w-3.5 shrink-0 sm:h-3 sm:w-3" />
                              {times.length > 0 ? times.join(' · ') : 'Horario libre'}
                            </p>
                            <p className="mt-0.5 font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                              {med.dosage ? `${med.dosage} · ` : ''}
                              {med.dosePerIntake} {med.unit} · Stock de recarga: {med.minStock}
                              {(() => {
                                const recLabel = getRecurrenceShortLabel(med.scheduleRecurrence);
                                return recLabel ? (
                                  <span className="font-sans text-slate-500 dark:text-slate-400">
                                    {' '}
                                    · {recLabel}
                                  </span>
                                ) : null;
                              })()}
                            </p>
                            {(() => {
                              const toRefill = Number((med.stock - med.minStock).toFixed(2));
                              if (med.stock <= 0) {
                                return (
                                  <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-semibold text-red-600 dark:text-red-400">
                                    <AlertTriangle className="h-3 w-3 shrink-0" />
                                    Sin stock · Recargar ahora
                                  </p>
                                );
                              }
                              if (med.minStock > 0 && med.stock <= med.minStock) {
                                return (
                                  <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700 dark:text-amber-400">
                                    <Bell className="h-3 w-3 shrink-0" />
                                    {med.refillAlarmEnabled !== false
                                      ? 'Alarma de recarga'
                                      : 'Stock bajo'}
                                    : quedan {med.stock} {med.unit}
                                  </p>
                                );
                              }
                              if (med.minStock > 0) {
                                return (
                                  <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                                    Faltan <span className="font-mono font-semibold tabular-nums text-slate-700 dark:text-slate-300">{toRefill} {med.unit}</span> para recarga
                                  </p>
                                );
                              }
                              return null;
                            })()}
                          </div>
                          <button
                            type="button"
                            onClick={() => onLogIntake(med.id, nextUntakenTime)}
                            disabled={alreadyTaken || outOfStock}
                            aria-disabled={alreadyTaken || outOfStock}
                            title={
                              alreadyTaken
                                ? 'Ya tomado hoy. Se reactivará mañana.'
                                : outOfStock
                                  ? 'Sin stock suficiente'
                                  : `Registrar toma de ${med.name}`
                            }
                            className={`inline-flex h-10 shrink-0 items-center justify-center rounded-lg px-3.5 text-xs font-semibold whitespace-nowrap transition-colors sm:h-9 ${
                              alreadyTaken
                                ? 'cursor-not-allowed border border-slate-200 bg-slate-200/80 text-slate-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400'
                                : 'bg-blue-600 text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-40'
                            }`}
                          >
                            {alreadyTaken ? 'Tomado' : 'Tomar'}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))}
            </div>
          )}

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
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
      ) : (
        /* Second Tab: Stock — Actions, Refill Alerts, Filters, All Medications + Recent Intakes */
        <>
          {refillAlarmMeds.length > 0 && (
            <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 dark:border-amber-900/60 dark:bg-amber-950/30">
              <div className="flex items-center gap-2 text-sm font-bold text-amber-900 dark:text-amber-200">
                <Bell className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                <span>
                  Alarma de recarga ({refillAlarmMeds.length}{' '}
                  {refillAlarmMeds.length === 1 ? 'medicamento' : 'medicamentos'})
                </span>
              </div>
              <ul className="mt-2.5 divide-y divide-amber-200/70 dark:divide-amber-900/50">
                {refillAlarmMeds.map((med) => (
                  <li
                    key={med.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-2 first:pt-0 last:pb-0"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {formatMedicationTitle(med)}
                      </p>
                      <p className="font-mono text-xs tabular-nums text-amber-800 dark:text-amber-300">
                        {med.stock <= 0
                          ? `Sin stock · Stock de recarga: ${med.minStock} ${med.unit}`
                          : `Quedan ${med.stock} ${med.unit} · Stock de recarga: ${med.minStock} ${med.unit}`}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setRestockTarget(med);
                        setRestockQty('20');
                        setRestockLotNumber('');
                        setRestockLotExp('');
                      }}
                      className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg bg-amber-600 px-3 text-xs font-semibold text-white hover:bg-amber-700 whitespace-nowrap"
                    >
                      <PackagePlus className="h-3.5 w-3.5" />
                      Recargar
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:flex-wrap sm:items-center sm:justify-end sm:gap-2.5">
            <button
              type="button"
              onClick={() => exportMedicationsPdf(profile, medications)}
              disabled={medications.length === 0}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-blue-200 bg-blue-50/70 px-3 text-[13px] font-semibold text-blue-700 hover:bg-blue-100/80 disabled:opacity-50 dark:border-blue-800/70 dark:bg-blue-950/40 dark:text-blue-300 dark:hover:bg-blue-900/50 whitespace-nowrap sm:px-4 sm:text-sm"
            >
              <FileDown className="h-4 w-4 shrink-0" />
              Exportar PDF
            </button>
            <button
              type="button"
              onClick={openNewModal}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-blue-600 px-3 text-[13px] font-semibold text-white hover:bg-blue-700 whitespace-nowrap sm:px-4 sm:text-sm"
            >
              <Plus className="h-4 w-4 shrink-0" />
              Nuevo medicamento
            </button>
          </div>

          {/* Filter Toolbar */}
          <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 sm:p-4 dark:border-slate-800 dark:bg-slate-900 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1 sm:max-w-sm">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar medicamento o droga..."
                className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-3 text-base text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:focus:bg-slate-900 sm:h-10 sm:text-sm"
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
                  className="flex h-11 w-full items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-[13px] font-semibold text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700/70"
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
                          className={`flex h-10 w-full items-center justify-between rounded-lg px-3 text-[13px] font-semibold transition-colors ${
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
                const refillAlarmOn = med.refillAlarmEnabled !== false && med.minStock > 0;
                const remainingToRefill = Number((med.stock - med.minStock).toFixed(2));
                const avgDailyTakes = getAverageDailyTakes(med);
                const dailyUsage = med.dosePerIntake * avgDailyTakes;
                const estDays = dailyUsage > 0 ? Math.floor(med.stock / dailyUsage) : null;
                const recLabel = getRecurrenceShortLabel(med.scheduleRecurrence);

                return (
                  <div
                    key={med.id}
                    className={`p-4 sm:p-5 transition-colors ${
                      isPaused ? 'bg-slate-50/75 dark:bg-slate-950/40' : ''
                    }`}
                  >
                    <div className="flex flex-col gap-2.5 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
                      <div className={`min-w-0 flex-1 ${isPaused ? 'opacity-75' : ''}`}>
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-slate-500 dark:text-slate-400 sm:text-xs">
                          <span>{med.genericName || med.presentation}</span>
                          {!isPaused && (med.scheduleTimes.length > 0 || recLabel) && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="inline-flex flex-wrap items-center gap-1 font-mono font-medium text-slate-700 dark:text-slate-300">
                                <Clock className="h-3.5 w-3.5 shrink-0 sm:h-3 sm:w-3" />
                                {med.scheduleTimes.join(' / ')}
                                {recLabel && (
                                  <span className="font-sans text-slate-500 dark:text-slate-400">
                                    {med.scheduleTimes.length > 0 ? ` · ${recLabel}` : recLabel}
                                  </span>
                                )}
                              </span>
                            </>
                          )}
                        </div>
                        <h3 className="mt-1 text-[17px] font-bold leading-snug text-slate-900 dark:text-slate-100 sm:text-base">
                          {formatMedicationTitle(med)}
                        </h3>
                        {med.notes && (
                          <p className="mt-1 text-[13px] leading-snug text-slate-500 dark:text-slate-400 sm:text-xs">
                            {med.notes}
                          </p>
                        )}
                        {(() => {
                          const activeBatches = sortBatchesFEFO(med.batches ?? []).filter(
                            (b) => b.remainingQuantity > 0
                          );
                          if (activeBatches.length === 0) return null;
                          const primary = activeBatches[0];
                          const expStatus = getBatchExpirationStatus(primary.expirationDate);
                          return (
                            <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[13px] sm:text-xs">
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

                      <div className="flex flex-col gap-1 pt-0.5 text-left sm:shrink-0 sm:pt-0 sm:text-right">
                        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 sm:flex-col sm:items-end sm:gap-y-0">
                          <div>
                            <span className="mr-1.5 text-[11px] font-medium uppercase tracking-wide text-slate-400 dark:text-slate-500">
                              Stock total
                            </span>
                            <span className="font-mono text-xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
                              {med.stock}{' '}
                              <span className="text-[13px] font-medium text-slate-500 dark:text-slate-400 sm:text-xs">
                                {med.unit}
                              </span>
                            </span>
                          </div>
                          {med.minStock > 0 && (
                            <div className="text-[12px] text-slate-500 dark:text-slate-400 sm:text-[11px]">
                              Stock de recarga:{' '}
                              <strong className="font-mono font-semibold tabular-nums text-slate-700 dark:text-slate-300">
                                {med.minStock} {med.unit}
                              </strong>
                            </div>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center justify-start gap-1.5 text-[13px] font-medium sm:mt-0.5 sm:justify-end sm:text-xs">
                          {isPaused ? (
                            <span className="inline-flex items-center gap-1 text-slate-500 dark:text-slate-400">
                              <PauseCircle className="h-3.5 w-3.5" />
                              En pausa · No en tomas diarias
                            </span>
                          ) : isOut ? (
                            <span className="inline-flex items-center gap-1 text-red-600 dark:text-red-400">
                              <AlertTriangle className="h-3.5 w-3.5" />
                              Sin stock · Recargar ahora
                            </span>
                          ) : isLow ? (
                            <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-400">
                              {refillAlarmOn ? (
                                <Bell className="h-3.5 w-3.5" />
                              ) : (
                                <AlertTriangle className="h-3.5 w-3.5" />
                              )}
                              {refillAlarmOn ? 'Alarma de recarga' : 'Stock bajo'} · Quedan{' '}
                              {med.stock} {med.unit}
                            </span>
                          ) : med.minStock > 0 ? (
                            <span className="inline-flex flex-wrap items-center gap-x-1.5 text-emerald-700 dark:text-emerald-400 sm:justify-end">
                              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                              <span>
                                Faltan {remainingToRefill} {med.unit} para recargar
                                {estDays !== null ? ` · ~${estDays}d` : ''}
                              </span>
                            </span>
                          ) : estDays !== null ? (
                            <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              ~{estDays} días restantes
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-300">
                              <Calendar className="h-3.5 w-3.5" />
                              Fechas programadas
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="mt-4 flex flex-col gap-3 border-t border-slate-100 pt-3 dark:border-slate-800 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-2">
                      <span className="text-[13px] text-slate-500 dark:text-slate-400 sm:text-xs">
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
                            className="inline-flex h-11 w-full items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-3.5 text-sm font-semibold text-white hover:bg-blue-700 whitespace-nowrap sm:h-9 sm:w-auto sm:rounded-lg sm:px-3 sm:text-xs"
                          >
                            <Play className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
                            Reanudar
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onLogIntake(med.id)}
                            disabled={med.stock < med.dosePerIntake}
                            className="inline-flex h-11 w-full items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-3.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-40 whitespace-nowrap sm:h-9 sm:w-auto sm:rounded-lg sm:px-3 sm:text-xs"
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
                          className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50/70 px-3 text-[13px] font-semibold text-blue-700 hover:bg-blue-100/80 dark:border-blue-800/70 dark:bg-blue-950/40 dark:text-blue-300 dark:hover:bg-blue-900/50 whitespace-nowrap sm:h-9 sm:flex-none sm:text-xs"
                        >
                          <PackagePlus className="h-3.5 w-3.5 shrink-0" />
                          Reponer
                        </button>
                        <button
                          type="button"
                          onClick={() => setBatchesModalMedId(med.id)}
                          title="Ver o agregar lotes, vencimientos e historial"
                          className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50/70 px-3 text-[13px] font-semibold text-blue-700 hover:bg-blue-100/80 dark:border-blue-800/70 dark:bg-blue-950/40 dark:text-blue-300 dark:hover:bg-blue-900/50 whitespace-nowrap sm:h-9 sm:flex-none sm:text-xs"
                        >
                          <Layers className="h-3.5 w-3.5 shrink-0" />
                          Lotes{med.batches && med.batches.length > 0 ? ` (${med.batches.length})` : ''}
                        </button>
                        {!isPaused && (
                          <button
                            type="button"
                            onClick={() => onTogglePause(med.id)}
                            title="Pausar medicamento (ocultar de tomas diarias)"
                            className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50/70 px-3 text-[13px] font-semibold text-blue-700 hover:bg-blue-100/80 dark:border-blue-800/70 dark:bg-blue-950/40 dark:text-blue-300 dark:hover:bg-blue-900/50 whitespace-nowrap sm:h-9 sm:flex-none sm:text-xs"
                          >
                            <Pause className="h-3.5 w-3.5 shrink-0" />
                            Pausar
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => openEditModal(med)}
                          aria-label={`Editar ${med.name}`}
                          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-blue-200 bg-blue-50/70 text-blue-700 hover:bg-blue-100/80 dark:border-blue-800/70 dark:bg-blue-950/40 dark:text-blue-300 dark:hover:bg-blue-900/50 sm:h-9 sm:w-9"
                        >
                          <Edit3 className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteMedication(med.id)}
                          aria-label={`Eliminar ${med.name}`}
                          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-400 hover:border-red-200 hover:bg-red-50 hover:text-red-600 dark:border-slate-700 dark:hover:bg-red-950/40 dark:hover:text-red-400 sm:h-9 sm:w-9"
                        >
                          <Trash2 className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Sidebar: Recent Intake History */}
        <div className="space-y-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 dark:border-slate-800 dark:bg-slate-900">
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
                      <p className="text-sm font-semibold leading-snug text-slate-800 dark:text-slate-200 sm:truncate">
                        {log.medicationName}
                      </p>
                      <p className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400 sm:text-[11px]">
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
        </>
      )}

      {/* Add/Edit Medication Modal */}
      {showMedModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/70 sm:p-4 backdrop-blur-sm">
          <div className="flex max-h-[92vh] w-full max-w-xl flex-col overflow-hidden rounded-t-3xl sm:rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
            <div className="flex shrink-0 justify-center pt-2.5 sm:hidden" aria-hidden="true">
              <div className="h-1 w-10 rounded-full bg-slate-300 dark:bg-slate-700" />
            </div>
            <div className="flex shrink-0 items-center justify-between border-b border-slate-200 px-4 py-3.5 dark:border-slate-800 sm:px-5 sm:py-4">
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
                aria-label="Cerrar"
                className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 sm:h-9 sm:w-9"
              >
                <X className="h-5 w-5 sm:h-4 sm:w-4" />
              </button>
            </div>

            <form
              onSubmit={handleSaveForm}
              className="flex-1 space-y-3.5 overflow-x-hidden overflow-y-auto p-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:p-5"
            >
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
                    Stock total
                  </label>
                  <input
                    type="number"
                    inputMode="decimal"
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
                    className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 font-mono text-base tabular-nums disabled:bg-slate-100 disabled:text-slate-500 dark:border-slate-700 dark:bg-slate-800 dark:disabled:bg-slate-800/60 sm:text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Stock de recarga
                  </label>
                  <input
                    type="number"
                    inputMode="decimal"
                    min="0"
                    step="0.5"
                    value={minStock}
                    onChange={(e) => setMinStock(e.target.value)}
                    className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 font-mono text-base tabular-nums dark:border-slate-700 dark:bg-slate-800 sm:text-sm"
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
                    className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-base dark:border-slate-700 dark:bg-slate-800 sm:text-sm"
                  />
                </div>
              </div>

              {(() => {
                const effectiveTotal =
                  batchesDraft.length > 0
                    ? Number(
                        batchesDraft
                          .reduce((sum, b) => sum + b.remainingQuantity, 0)
                          .toFixed(2)
                      )
                    : Math.max(0, Number(stock) || 0);
                const threshold = Math.max(0, Number(minStock) || 0);
                const leftBeforeAlarm = Number((effectiveTotal - threshold).toFixed(2));
                return (
                  <div className="space-y-1.5 rounded-xl border border-amber-200/80 bg-amber-50/50 px-3.5 py-2.5 dark:border-amber-900/50 dark:bg-amber-950/20">
                    <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-200">
                      <input
                        type="checkbox"
                        checked={refillAlarmEnabled}
                        onChange={(e) => setRefillAlarmEnabled(e.target.checked)}
                        className="h-4 w-4 rounded border-slate-300 text-amber-600"
                      />
                      <Bell className="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
                      Activar alarma al llegar al stock de recarga
                    </label>
                    {threshold > 0 && (
                      <p className="text-[11px] leading-snug text-slate-600 dark:text-slate-300">
                        {effectiveTotal <= threshold
                          ? `Alarma activa: el stock total (${effectiveTotal} ${unit || 'u.'}) ya alcanzó el stock de recarga (${threshold} ${unit || 'u.'}).`
                          : `Te quedarán ${leftBeforeAlarm} ${unit || 'u.'} antes de que se active la alarma de recarga.`}
                      </p>
                    )}
                  </div>
                );
              })()}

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

              {/* Recurrence / Frequency Picker */}
              <div className="min-w-0 space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-950/40">
                <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-200">
                  <Calendar className="h-3.5 w-3.5 shrink-0 text-blue-600 dark:text-blue-400" />
                  <span>Frecuencia de toma</span>
                </div>

                <div
                  className="grid grid-cols-2 gap-1 rounded-xl bg-slate-200/70 p-1 dark:bg-slate-800 sm:grid-cols-4"
                  role="tablist"
                  aria-label="Frecuencia de toma"
                >
                  {(
                    [
                      {id: 'daily', label: 'Diario'},
                      {id: 'weekly', label: 'Por semana'},
                      {id: 'monthly', label: 'Por mes'},
                      {id: 'dates', label: 'Fechas'},
                    ] as {id: MedicationRecurrenceType; label: string}[]
                  ).map((opt) => {
                    const active = recurrenceType === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => {
                          setRecurrenceError(null);
                          setRecurrenceType(opt.id);
                          if (opt.id === 'weekly' && recurrenceWeekdays.length === 0) {
                            setRecurrenceWeekdays([new Date().getDay()]);
                          } else if (opt.id === 'monthly' && recurrenceMonthDays.length === 0) {
                            setRecurrenceMonthDays([new Date().getDate()]);
                          }
                        }}
                        className={`h-9 rounded-lg px-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                          active
                            ? 'bg-blue-600 text-white shadow-sm'
                            : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-slate-100'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>

                {recurrenceType === 'daily' && (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Se muestra en Tomas diarias y suena la alarma todos los días en los horarios indicados.
                  </p>
                )}

                {recurrenceType === 'weekly' && (
                  <div className="space-y-2">
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Elige los días de la semana en que corresponde tomarlo:
                    </p>
                    <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
                      {WEEKDAY_OPTIONS.map((day) => {
                        const selected = recurrenceWeekdays.includes(day.value);
                        return (
                          <button
                            key={day.value}
                            type="button"
                            onClick={() => handleToggleWeekday(day.value)}
                            aria-pressed={selected}
                            title={day.label}
                            className={`flex h-10 items-center justify-center rounded-lg border text-xs font-semibold transition-colors ${
                              selected
                                ? 'border-blue-600 bg-blue-600 text-white'
                                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
                            }`}
                          >
                            {day.short}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {recurrenceType === 'monthly' && (
                  <div className="space-y-2">
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Toca uno o varios días del mes (1 al 31):
                    </p>
                    <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
                      {Array.from({length: 31}, (_, idx) => idx + 1).map((dayNum) => {
                        const selected = recurrenceMonthDays.includes(dayNum);
                        return (
                          <button
                            key={dayNum}
                            type="button"
                            onClick={() => handleToggleMonthDay(dayNum)}
                            aria-pressed={selected}
                            className={`flex h-9 items-center justify-center rounded-lg border font-mono text-xs font-semibold tabular-nums transition-colors ${
                              selected
                                ? 'border-blue-600 bg-blue-600 text-white'
                                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
                            }`}
                          >
                            {dayNum}
                          </button>
                        );
                      })}
                    </div>
                    {recurrenceMonthDays.length > 0 && (
                      <p className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
                        Días elegidos: <span className="font-mono font-semibold">{[...recurrenceMonthDays].sort((a, b) => a - b).join(', ')}</span>
                      </p>
                    )}
                  </div>
                )}

                {recurrenceType === 'dates' && (
                  <div className="space-y-2.5">
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                      <input
                        type="date"
                        value={recurrenceDateDraft}
                        onChange={(e) => setRecurrenceDateDraft(e.target.value)}
                        className="h-10 w-full min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-3 font-mono text-sm dark:border-slate-700 dark:bg-slate-800"
                      />
                      <button
                        type="button"
                        onClick={handleAddSpecificDate}
                        disabled={!recurrenceDateDraft}
                        className="inline-flex h-10 w-full shrink-0 items-center justify-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50/70 px-3.5 text-xs font-semibold text-blue-700 hover:bg-blue-100/80 disabled:opacity-50 dark:border-blue-800/70 dark:bg-blue-950/40 dark:text-blue-300 sm:w-auto"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Agregar fecha
                      </button>
                    </div>

                    <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-200">
                      <input
                        type="checkbox"
                        checked={recurrenceRepeatYearly}
                        onChange={(e) => setRecurrenceRepeatYearly(e.target.checked)}
                        className="h-4 w-4 rounded border-slate-300 text-blue-600"
                      />
                      Repetir estas fechas todos los años
                    </label>

                    {recurrenceDates.length > 0 && (
                      <ul className="divide-y divide-slate-200 overflow-hidden rounded-lg border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
                        {recurrenceDates.map((iso) => (
                          <li
                            key={iso}
                            className="flex items-center justify-between gap-2 px-3 py-2 text-xs"
                          >
                            <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">
                              {formatIsoDateShort(iso, recurrenceRepeatYearly)}
                              {recurrenceRepeatYearly && (
                                <span className="ml-1.5 font-sans font-normal text-slate-500 dark:text-slate-400">
                                  (cada año)
                                </span>
                              )}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleRemoveSpecificDate(iso)}
                              aria-label={`Quitar fecha ${iso}`}
                              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40 dark:hover:text-red-400"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}

                {recurrenceError && (
                  <p className="text-xs font-semibold text-red-600 dark:text-red-400">
                    {recurrenceError}
                  </p>
                )}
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

              <div className="min-w-0">
                <div className="mb-1.5 flex flex-col items-start gap-1 sm:mb-1 sm:flex-row sm:items-center sm:justify-between sm:gap-2">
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
                    className="text-xs font-semibold text-blue-600 hover:underline dark:text-blue-400 sm:text-[11px]"
                  >
                    Subir / gestionar canciones
                  </button>
                </div>
                <div className="flex min-w-0 flex-col gap-2 sm:flex-row sm:items-center">
                  <select
                    id="med-alarm-music-select"
                    value={medAlarmChoice}
                    onChange={(e) => {
                      stopAlarmPlayback();
                      setPreviewingMedTone(false);
                      setMedAlarmChoice(e.target.value);
                    }}
                    className="h-11 w-full min-w-0 max-w-full truncate rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 sm:h-10 sm:flex-1 sm:text-xs"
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
                    className="inline-flex h-11 w-full shrink-0 items-center justify-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50/70 px-3.5 text-sm font-semibold text-blue-700 hover:bg-blue-100/80 dark:border-blue-800/70 dark:bg-blue-950/40 dark:text-blue-300 sm:h-10 sm:w-auto sm:px-3 sm:text-xs"
                  >
                    {previewingMedTone ? (
                      <>
                        <Square className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
                        Detener
                      </>
                    ) : (
                      <>
                        <Play className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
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
              Stock total: <strong className="font-mono text-slate-700 dark:text-slate-200">{restockTarget.stock} {restockTarget.unit}</strong>
              {restockTarget.minStock > 0 && (
                <>
                  {' '}
                  · Stock de recarga:{' '}
                  <strong className="font-mono text-slate-700 dark:text-slate-200">
                    {restockTarget.minStock} {restockTarget.unit}
                  </strong>
                </>
              )}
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
