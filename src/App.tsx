import {useCallback, useEffect, useMemo, useState} from 'react';
import {
  Bell,
  BellOff,
  BookOpen,
  Calculator,
  Calendar,
  CheckCircle2,
  ChevronRight,
  ClipboardList,
  Clock,
  DatabaseBackup,
  Eye,
  FileText,
  Moon,
  Phone,
  Pill,
  Plus,
  Settings,
  Sun,
  WifiOff,
  X,
} from 'lucide-react';
import {
  AlarmRingingModal,
  RingingCalendarEventItem,
} from './components/AlarmRingingModal';
import {AlarmSettingsModal} from './components/AlarmSettingsModal';
import {BackupModal} from './components/BackupModal';
import {CalculatorsView} from './components/CalculatorsView';
import {CalendarView} from './components/CalendarView';
import {ClinicalEntryModal, DraftAttachment} from './components/ClinicalEntryModal';
import {ClinicalHistoryView} from './components/ClinicalHistoryView';
import {FileViewerModal, PreviewableAttachment} from './components/FileViewerModal';
import {MedicationsView, RestockBatchInput} from './components/MedicationsView';
import {ProfileAvatar} from './components/ProfileAvatar';
import {ProfileModal} from './components/ProfileModal';
import {PWAInstallButton} from './components/PWAInstallButton';
import {TreatmentsView} from './components/TreatmentsView';
import {ManualQuickAction, UserManualModal} from './components/UserManualModal';
import {useOnlineStatus} from './hooks/usePWAInstall';
import {
  AlarmSettings,
  AppDataState,
  CalendarEvent,
  ClinicalEntry,
  Medication,
  MedicationBatch,
  MedicationBatchEvent,
  NavSection,
  Profile,
  SnoozedAlarmItem,
  Treatment,
  TreatmentStatus,
} from './types';
import {
  getToneLabel,
  setAlarmMediaSession,
  setBackgroundAudioKeepAlive,
  startAlarmPlayback,
  stopAlarmPlayback,
  unlockAlarmAudio,
} from './utils/alarmAudio';
import {
  isScheduledTimeDueNow,
  showSystemNotification,
  startAlarmClockWorker,
  triggerAlarmVibration,
} from './utils/backgroundNotifications';
import {isMedicationDueOnDate} from './utils/medicationSchedule';
import {
  deleteAttachmentBlob,
  getCustomAlarmAudio,
  saveAttachmentBlob,
} from './utils/fileDb';
import {
  consumeFromBatches,
  createId,
  diffIsoDays,
  formatMedicationTitle,
  getCurrentTimeHHMM,
  getProfileEmergencyContacts,
  getProfilePathologies,
  getTodayIsoDate,
  loadAlarmSettings,
  loadAppData,
  loadFiredAlarmsToday,
  loadSnoozedAlarms,
  loadTheme,
  markAlarmsFiredToday,
  normalizeScheduleTime,
  saveAlarmSettings,
  saveAppData,
  saveSnoozedAlarms,
  saveTheme,
  shiftIsoDate,
} from './utils/storage';
import {applyProfileAccentTheme} from './utils/themeColor';

const NAV_ITEMS: {id: NavSection; label: string; shortLabel: string}[] = [
  {id: 'medicamentos', label: 'Medicamentos', shortLabel: 'Stock'},
  {id: 'historia', label: 'Historia Clínica', shortLabel: 'Historia'},
  {id: 'tratamientos', label: 'Tratamientos', shortLabel: 'Tratam.'},
  {id: 'almanaque', label: 'Almanaque', shortLabel: 'Agenda'},
  {id: 'calculadoras', label: 'Calculadoras', shortLabel: 'Calc.'},
];

export default function App() {
  const [state, setState] = useState<AppDataState>(() => loadAppData());
  const [activeNav, setActiveNav] = useState<NavSection>('medicamentos');
  const [theme, setTheme] = useState<'light' | 'dark'>(() => loadTheme());
  const isOnline = useOnlineStatus();

  // Modals
  const [clinicalModalOpen, setClinicalModalOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<ClinicalEntry | null>(null);
  const [viewerState, setViewerState] = useState<{
    attachments: PreviewableAttachment[];
    selectedId: string;
    title: string;
    date: string;
  } | null>(null);
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [profileViewTargetId, setProfileViewTargetId] = useState<string | null>(null);
  const [backupModalOpen, setBackupModalOpen] = useState(false);
  const [manualModalOpen, setManualModalOpen] = useState(false);
  const [mobileSettingsOpen, setMobileSettingsOpen] = useState(false);

  // Alarm state
  const [alarmSettings, setAlarmSettings] = useState<AlarmSettings>(() => loadAlarmSettings());
  const [alarmModalOpen, setAlarmModalOpen] = useState(false);
  const [ringingAlarm, setRingingAlarm] = useState<{
    scheduledTime: string;
    medIds: string[];
    events: {eventId: string; daysRemaining: number}[];
    toneId: AlarmSettings['toneId'];
    customAudioId?: string;
    toneLabel: string;
  } | null>(null);
  const [snoozedAlarms, setSnoozedAlarms] = useState<SnoozedAlarmItem[]>(() =>
    loadSnoozedAlarms()
  );
  const [alarmSoundPlaying, setAlarmSoundPlaying] = useState(false);
  const [alarmToast, setAlarmToast] = useState<{
    kind: 'taken' | 'snoozed' | 'refill';
    message: string;
  } | null>(null);

  useEffect(() => {
    saveAppData(state);
  }, [state]);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    saveTheme(theme);
  }, [theme]);

  const activeProfile = useMemo(
    () =>
      state.profiles.find((p) => p.id === state.activeProfileId) ??
      state.profiles[0],
    [state.profiles, state.activeProfileId]
  );

  useEffect(() => {
    applyProfileAccentTheme(activeProfile?.accentColor);
  }, [activeProfile?.accentColor]);

  const profileMeds = useMemo(
    () => state.medications.filter((m) => m.profileId === activeProfile.id),
    [state.medications, activeProfile.id]
  );

  const profileIntakes = useMemo(
    () => state.intakeLogs.filter((l) => l.profileId === activeProfile.id),
    [state.intakeLogs, activeProfile.id]
  );

  const profileTreatments = useMemo(
    () => state.treatments.filter((t) => t.profileId === activeProfile.id),
    [state.treatments, activeProfile.id]
  );

  const profileClinical = useMemo(
    () => state.clinicalEntries.filter((c) => c.profileId === activeProfile.id),
    [state.clinicalEntries, activeProfile.id]
  );

  const profileEvents = useMemo(
    () => state.calendarEvents.filter((e) => e.profileId === activeProfile.id),
    [state.calendarEvents, activeProfile.id]
  );

  // Persist alarm settings and snoozed alarms, and keep browser audio unlocked on user gesture
  useEffect(() => {
    saveAlarmSettings(alarmSettings);
  }, [alarmSettings]);

  useEffect(() => {
    saveSnoozedAlarms(snoozedAlarms);
  }, [snoozedAlarms]);

  useEffect(() => {
    if (!alarmToast) return;
    const duration = alarmToast.kind === 'refill' ? 7500 : 4500;
    const timer = window.setTimeout(() => setAlarmToast(null), duration);
    return () => window.clearTimeout(timer);
  }, [alarmToast]);

  useEffect(() => {
    const unlock = () => {
      void unlockAlarmAudio();
    };
    window.addEventListener('pointerdown', unlock, {passive: true});
    window.addEventListener('keydown', unlock, {passive: true});
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
      stopAlarmPlayback();
    };
  }, []);

  const triggerRingingBatch = useCallback(
    async (
      dueMedIds: string[],
      dueEvents: {eventId: string; daysRemaining: number}[],
      scheduledTime: string,
      settingsSnapshot: AlarmSettings
    ) => {
      if (dueMedIds.length === 0 && dueEvents.length === 0) return;

      const medsInBatch = dueMedIds
        .map((id) => state.medications.find((m) => m.id === id))
        .filter((m): m is Medication => Boolean(m));
      const eventsInBatch = dueEvents
        .map((item) => {
          const ev = state.calendarEvents.find((e) => e.id === item.eventId);
          return ev ? {event: ev, daysRemaining: item.daysRemaining} : null;
        })
        .filter((item): item is {event: CalendarEvent; daysRemaining: number} => Boolean(item));

      const medOverride = medsInBatch.find((m) => Boolean(m.alarmToneId));
      const eventOverride = eventsInBatch.find(({event}) => Boolean(event.alarmToneId))?.event;
      const overrideSource = medOverride ?? eventOverride;
      const resolvedToneId = overrideSource?.alarmToneId ?? settingsSnapshot.toneId;
      const resolvedCustomAudioId = overrideSource?.alarmToneId
        ? overrideSource.alarmCustomAudioId
        : settingsSnapshot.customAudioId;

      let resolvedToneLabel = getToneLabel(
        resolvedToneId,
        resolvedToneId === 'custom' && !overrideSource
          ? settingsSnapshot.customAudioName
          : undefined
      );
      if (resolvedToneId === 'custom') {
        try {
          const track = await getCustomAlarmAudio(resolvedCustomAudioId);
          if (track) {
            resolvedToneLabel = getToneLabel('custom', track.fileName);
          }
        } catch {
          // Keep default label
        }
      }

      if (dueMedIds.length > 0) {
        setActiveNav('medicamentos');
      }

      const prevRinging = ringingAlarm;
      const mergedMedIds = prevRinging
        ? Array.from(new Set([...prevRinging.medIds, ...dueMedIds]))
        : dueMedIds;
      const mergedEventsMap = new Map<string, {eventId: string; daysRemaining: number}>();
      if (prevRinging) {
        for (const item of prevRinging.events) {
          mergedEventsMap.set(item.eventId, item);
        }
      }
      for (const item of dueEvents) {
        mergedEventsMap.set(item.eventId, item);
      }
      const mergedEvents = Array.from(mergedEventsMap.values());
      const resolvedScheduledTime = prevRinging?.scheduledTime || scheduledTime;

      setRingingAlarm({
        scheduledTime: resolvedScheduledTime,
        medIds: mergedMedIds,
        events: mergedEvents,
        toneId: prevRinging?.toneId ?? resolvedToneId,
        customAudioId: prevRinging?.toneId ? prevRinging.customAudioId : resolvedCustomAudioId,
        toneLabel: prevRinging?.toneLabel ?? resolvedToneLabel,
      });

      const playbackRes = await startAlarmPlayback(
        resolvedToneId,
        settingsSnapshot.volume,
        true,
        undefined,
        resolvedCustomAudioId
      );
      setAlarmSoundPlaying(playbackRes.playing);

      const allMedsForNotif = mergedMedIds
        .map((id) => state.medications.find((m) => m.id === id))
        .filter((m): m is Medication => Boolean(m));
      const allEventsForNotif = mergedEvents
        .map((item) => {
          const ev = state.calendarEvents.find((e) => e.id === item.eventId);
          return ev ? {event: ev, daysRemaining: item.daysRemaining} : null;
        })
        .filter((item): item is {event: CalendarEvent; daysRemaining: number} =>
          Boolean(item)
        );
      const medNames = allMedsForNotif.map((m) => formatMedicationTitle(m)).join(', ');
      const eventNames = allEventsForNotif
        .map(({event, daysRemaining}) =>
          daysRemaining <= 0
            ? `${event.title} (hoy)`
            : `${event.title} (en ${daysRemaining} d.)`
        )
        .join(', ');
      const medsLabel =
        allMedsForNotif.length > 1
          ? `Medicamentos (${allMedsForNotif.length}): ${medNames}`
          : medNames
            ? `Medicamento: ${medNames}`
            : '';
      const parts = [
        medsLabel,
        eventNames ? `Eventos: ${eventNames}` : '',
      ].filter(Boolean);
      const notifBody =
        parts.length > 0
          ? `${parts.join(' · ')} (${activeProfile.name})`
          : `Recordatorio programado (${activeProfile.name})`;

      setAlarmMediaSession(
        `Pastillerito · ${resolvedScheduledTime} hs`,
        medNames || eventNames || activeProfile.name,
        () => {
          stopAlarmPlayback();
          setAlarmSoundPlaying(false);
        }
      );

      if (settingsSnapshot.useNotifications) {
        void showSystemNotification(`Pastillerito · ${resolvedScheduledTime} hs`, {
          body: notifBody,
          tag: `pastillerito_${activeProfile.id}_${resolvedScheduledTime}`,
          requireInteraction: true,
          data: {url: '/', nav: 'medicamentos'},
        });
      }
    },
    [activeProfile.id, activeProfile.name, ringingAlarm, state.calendarEvents, state.medications]
  );

  // Unlock Web Audio & silent keep-alive on first user gesture so background alarms can play
  useEffect(() => {
    if (!alarmSettings.enabled) {
      setBackgroundAudioKeepAlive(false);
      return;
    }
    const handleGesture = () => {
      void unlockAlarmAudio();
      setBackgroundAudioKeepAlive(true);
    };
    window.addEventListener('pointerdown', handleGesture, {passive: true});
    window.addEventListener('keydown', handleGesture, {passive: true});
    return () => {
      window.removeEventListener('pointerdown', handleGesture);
      window.removeEventListener('keydown', handleGesture);
    };
  }, [alarmSettings.enabled]);

  // Switch to Medications when user taps a background system notification
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
    const handleSwMessage = (event: MessageEvent) => {
      if (event.data?.type === 'PASTILLERITO_NOTIFICATION_CLICK') {
        setActiveNav('medicamentos');
      }
    };
    navigator.serviceWorker.addEventListener('message', handleSwMessage);
    return () => {
      navigator.serviceWorker.removeEventListener('message', handleSwMessage);
    };
  }, []);

  // Check scheduled intake times, calendar event alarms & snoozes
  useEffect(() => {
    if (!alarmSettings.enabled) return;

    const checkAlarms = () => {
      const nowMs = Date.now();
      const nowDate = new Date(nowMs);
      const todayIso = getTodayIsoDate();
      const currentHHMM = getCurrentTimeHHMM();
      const firedToday = loadFiredAlarmsToday(todayIso);

      const dueMedIds: string[] = [];
      const dueEvents: {eventId: string; daysRemaining: number}[] = [];
      let labelTime = currentHHMM;

      {
        // 1. Check expired snoozes
        const dueSnoozes = snoozedAlarms.filter((s) => s.triggerAt <= nowMs);
        if (dueSnoozes.length > 0) {
          for (const s of dueSnoozes) {
            if (s.kind === 'med') {
              const med = profileMeds.find((m) => m.id === s.medId && !m.paused);
              if (med) {
                dueMedIds.push(med.id);
                labelTime = s.scheduledTime;
              }
            } else {
              const ev = profileEvents.find(
                (e) => e.id === s.eventId && !e.completed && e.alarmEnabled !== false
              );
              if (ev && !dueEvents.some((item) => item.eventId === ev.id)) {
                dueEvents.push({eventId: ev.id, daysRemaining: s.daysRemaining});
                labelTime = s.scheduledTime;
              }
            }
          }
          setSnoozedAlarms((prev) => prev.filter((s) => s.triggerAt > nowMs));
        }

        // 2. Check active medication schedule times due now or within 15-min catch-up window
        const keysToMark: string[] = [];
        for (const med of profileMeds) {
          if (med.paused || !isMedicationDueOnDate(med, nowDate)) continue;
          for (const rawTime of med.scheduleTimes) {
            const schedTime = normalizeScheduleTime(rawTime);
            if (!schedTime || !isScheduledTimeDueNow(schedTime, nowDate, 15)) continue;
            const firedKey = `${todayIso}|${activeProfile.id}|${schedTime}|${med.id}`;
            if (!firedToday.has(firedKey)) {
              keysToMark.push(firedKey);
              labelTime = schedTime;
              if (!dueMedIds.includes(med.id)) {
                dueMedIds.push(med.id);
              }
            }
          }
        }

        // 3. Check calendar events (event day and configured days-before reminders)
        for (const ev of profileEvents) {
          if (ev.completed || ev.alarmEnabled === false) continue;
          const eventTime = normalizeScheduleTime(ev.time);
          if (!eventTime || !isScheduledTimeDueNow(eventTime, nowDate, 15)) continue;

          const daysBefore = Math.max(0, Math.floor(ev.alarmDaysBefore ?? 0));
          const advanceDate = daysBefore > 0 ? shiftIsoDate(ev.date, -daysBefore) : null;

          if (ev.date === todayIso) {
            const firedKey = `${todayIso}|cal|${activeProfile.id}|${eventTime}|${ev.id}|day`;
            if (!firedToday.has(firedKey)) {
              keysToMark.push(firedKey);
              labelTime = eventTime;
              if (!dueEvents.some((item) => item.eventId === ev.id)) {
                dueEvents.push({eventId: ev.id, daysRemaining: 0});
              }
            }
          } else if (advanceDate === todayIso) {
            const firedKey = `${todayIso}|cal|${activeProfile.id}|${eventTime}|${ev.id}|adv_${daysBefore}`;
            if (!firedToday.has(firedKey)) {
              keysToMark.push(firedKey);
              labelTime = eventTime;
              const remaining = Math.max(1, diffIsoDays(ev.date, todayIso));
              if (!dueEvents.some((item) => item.eventId === ev.id)) {
                dueEvents.push({eventId: ev.id, daysRemaining: remaining});
              }
            }
          }
        }

        if (keysToMark.length > 0) {
          markAlarmsFiredToday(keysToMark, todayIso);
        }

        if (dueMedIds.length > 0 || dueEvents.length > 0) {
          void triggerRingingBatch(dueMedIds, dueEvents, labelTime, alarmSettings);
        }
      }
    };

    checkAlarms();
    const stopClockWorker = startAlarmClockWorker(checkAlarms, 1000);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        checkAlarms();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('focus', checkAlarms);
    window.addEventListener('pageshow', checkAlarms);

    return () => {
      stopClockWorker();
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('focus', checkAlarms);
      window.removeEventListener('pageshow', checkAlarms);
    };
  }, [
    activeProfile.id,
    alarmSettings,
    profileEvents,
    profileMeds,
    snoozedAlarms,
    triggerRingingBatch,
  ]);

  const ringingMeds = useMemo(() => {
    if (!ringingAlarm) return [];
    return ringingAlarm.medIds
      .map((id) => profileMeds.find((m) => m.id === id))
      .filter((m): m is Medication => Boolean(m));
  }, [profileMeds, ringingAlarm]);

  const ringingCalendarEvents = useMemo<RingingCalendarEventItem[]>(() => {
    if (!ringingAlarm) return [];
    return ringingAlarm.events
      .map((item) => {
        const ev = profileEvents.find((e) => e.id === item.eventId);
        return ev ? {event: ev, daysRemaining: item.daysRemaining} : null;
      })
      .filter((item): item is RingingCalendarEventItem => Boolean(item));
  }, [profileEvents, ringingAlarm]);

  // Medication handlers
  const handleLogIntake = (medicationId: string, scheduledTime?: string): boolean => {
    const targetMed = state.medications.find((m) => m.id === medicationId);
    if (!targetMed || targetMed.paused || targetMed.stock < targetMed.dosePerIntake) {
      return false;
    }

    const now = new Date().toISOString();
    const nextStock = Number((targetMed.stock - targetMed.dosePerIntake).toFixed(2));
    const refillThreshold = Math.max(0, targetMed.minStock);
    const shouldAlertRefill =
      targetMed.refillAlarmEnabled !== false &&
      refillThreshold > 0 &&
      nextStock <= refillThreshold;

    setState((prev) => {
      const med = prev.medications.find((m) => m.id === medicationId);
      if (!med || med.paused || med.stock < med.dosePerIntake) return prev;
      const computedStock = Number((med.stock - med.dosePerIntake).toFixed(2));

      let nextBatches = med.batches;
      let nextHistory = med.batchHistory ?? [];

      if (med.batches && med.batches.length > 0) {
        const batchSumBefore = med.batches.reduce((sum, b) => sum + b.remainingQuantity, 0);
        const workingBatches: MedicationBatch[] =
          med.stock > batchSumBefore + 0.001
            ? [
                ...med.batches,
                {
                  id: createId('lote'),
                  lotNumber: 'Stock previo',
                  initialQuantity: Number((med.stock - batchSumBefore).toFixed(2)),
                  remainingQuantity: Number((med.stock - batchSumBefore).toFixed(2)),
                  expirationDate: '',
                  addedAt: now,
                },
              ]
            : med.batches;
        const consumed = consumeFromBatches(workingBatches, med.dosePerIntake, now);
        nextBatches = consumed.nextBatches;
        nextHistory = [...consumed.consumedEvents, ...nextHistory];
      }

      return {
        ...prev,
        medications: prev.medications.map((m) =>
          m.id === medicationId
            ? {
                ...m,
                stock: computedStock,
                batches: nextBatches,
                batchHistory: nextHistory.length > 0 ? nextHistory : m.batchHistory,
                updatedAt: now,
              }
            : m
        ),
        intakeLogs: [
          {
            id: createId('log'),
            profileId: med.profileId,
            medicationId: med.id,
            medicationName: med.name,
            doseTaken: med.dosePerIntake,
            unit: med.unit,
            takenAt: now,
            ...(scheduledTime ? {scheduledTime} : {}),
            notes: 'Toma registrada',
          },
          ...prev.intakeLogs,
        ],
      };
    });

    if (shouldAlertRefill) {
      const title = formatMedicationTitle(targetMed);
      const alertMessage =
        nextStock <= 0
          ? `Alarma de recarga: te quedaste sin ${title}. Recargar ahora.`
          : `Alarma de recarga: te quedan ${nextStock} ${targetMed.unit} de ${title}. Recargar nuevamente.`;
      setAlarmToast({kind: 'refill', message: alertMessage});
      triggerAlarmVibration();
      if (alarmSettings.useNotifications) {
        void showSystemNotification('Pastillerito · Alarma de recarga', {
          body: alertMessage,
          tag: `pastillerito_refill_${targetMed.id}`,
          requireInteraction: true,
          data: {url: '/', nav: 'medicamentos'},
        });
      }
      return true;
    }

    return false;
  };

  const handleRestock = (
    medicationId: string,
    amount: number,
    batchInput?: RestockBatchInput
  ) => {
    const roundedAmount = Number(amount.toFixed(2));
    if (roundedAmount <= 0) return;
    const now = new Date().toISOString();

    setState((prev) => ({
      ...prev,
      medications: prev.medications.map((m) => {
        if (m.id !== medicationId) return m;
        const hasBatchInput = Boolean(
          batchInput?.lotNumber?.trim() || batchInput?.expirationDate?.trim()
        );
        const usesBatches = hasBatchInput || (m.batches && m.batches.length > 0);

        if (!usesBatches) {
          return {
            ...m,
            stock: Number((m.stock + roundedAmount).toFixed(2)),
            updatedAt: now,
          };
        }

        const existingBatches = m.batches ?? [];
        const existingHistory = m.batchHistory ?? [];
        const existingBatchSum = existingBatches.reduce(
          (sum, b) => sum + b.remainingQuantity,
          0
        );
        const legacyRemainder = Number((m.stock - existingBatchSum).toFixed(2));

        const preBatches: MedicationBatch[] = [...existingBatches];
        const newEvents: MedicationBatchEvent[] = [];

        if (legacyRemainder > 0.001) {
          const legacyBatch: MedicationBatch = {
            id: createId('lote'),
            lotNumber: 'Stock previo',
            initialQuantity: legacyRemainder,
            remainingQuantity: legacyRemainder,
            expirationDate: '',
            addedAt: now,
          };
          preBatches.push(legacyBatch);
          newEvents.push({
            id: createId('lotev'),
            batchId: legacyBatch.id,
            lotNumber: legacyBatch.lotNumber,
            expirationDate: '',
            type: 'alta',
            quantityDelta: legacyRemainder,
            resultingQuantity: legacyRemainder,
            occurredAt: now,
            notes: 'Stock previo al control por lotes',
          });
        }

        const restockBatch: MedicationBatch = {
          id: createId('lote'),
          lotNumber: batchInput?.lotNumber?.trim() || 'Reposición',
          initialQuantity: roundedAmount,
          remainingQuantity: roundedAmount,
          expirationDate: batchInput?.expirationDate?.trim() || '',
          addedAt: now,
          notes: batchInput?.notes?.trim() || undefined,
        };

        newEvents.unshift({
          id: createId('lotev'),
          batchId: restockBatch.id,
          lotNumber: restockBatch.lotNumber,
          expirationDate: restockBatch.expirationDate,
          type: 'reposicion',
          quantityDelta: roundedAmount,
          resultingQuantity: roundedAmount,
          occurredAt: now,
          notes: batchInput?.notes?.trim() || 'Reposición de stock',
        });

        const nextBatches = [...preBatches, restockBatch];
        const nextStock = Number(
          nextBatches.reduce((sum, b) => sum + b.remainingQuantity, 0).toFixed(2)
        );

        return {
          ...m,
          stock: nextStock,
          batches: nextBatches,
          batchHistory: [...newEvents, ...existingHistory],
          updatedAt: now,
        };
      }),
    }));
  };

  const handleAddMedicationBatch = (
    medicationId: string,
    batch: {lotNumber: string; quantity: number; expirationDate: string; notes?: string}
  ) => {
    const roundedQty = Number(batch.quantity.toFixed(2));
    if (roundedQty <= 0) return;
    const now = new Date().toISOString();

    setState((prev) => ({
      ...prev,
      medications: prev.medications.map((m) => {
        if (m.id !== medicationId) return m;

        const existingBatches = m.batches ?? [];
        const existingHistory = m.batchHistory ?? [];
        const existingBatchSum = existingBatches.reduce(
          (sum, b) => sum + b.remainingQuantity,
          0
        );
        const legacyRemainder = Number((m.stock - existingBatchSum).toFixed(2));

        const preBatches: MedicationBatch[] = [...existingBatches];
        const newEvents: MedicationBatchEvent[] = [];

        if (legacyRemainder > 0.001) {
          const legacyBatch: MedicationBatch = {
            id: createId('lote'),
            lotNumber: 'Stock previo',
            initialQuantity: legacyRemainder,
            remainingQuantity: legacyRemainder,
            expirationDate: '',
            addedAt: now,
          };
          preBatches.push(legacyBatch);
          newEvents.push({
            id: createId('lotev'),
            batchId: legacyBatch.id,
            lotNumber: legacyBatch.lotNumber,
            expirationDate: '',
            type: 'alta',
            quantityDelta: legacyRemainder,
            resultingQuantity: legacyRemainder,
            occurredAt: now,
            notes: 'Stock previo al control por lotes',
          });
        }

        const newBatch: MedicationBatch = {
          id: createId('lote'),
          lotNumber: batch.lotNumber.trim() || 'Sin lote',
          initialQuantity: roundedQty,
          remainingQuantity: roundedQty,
          expirationDate: batch.expirationDate.trim(),
          addedAt: now,
          notes: batch.notes?.trim() || undefined,
        };

        newEvents.unshift({
          id: createId('lotev'),
          batchId: newBatch.id,
          lotNumber: newBatch.lotNumber,
          expirationDate: newBatch.expirationDate,
          type: 'alta',
          quantityDelta: roundedQty,
          resultingQuantity: roundedQty,
          occurredAt: now,
          notes: batch.notes?.trim() || 'Nuevo lote registrado',
        });

        const nextBatches = [...preBatches, newBatch];
        const nextStock = Number(
          nextBatches.reduce((sum, b) => sum + b.remainingQuantity, 0).toFixed(2)
        );

        return {
          ...m,
          stock: nextStock,
          batches: nextBatches,
          batchHistory: [...newEvents, ...existingHistory],
          updatedAt: now,
        };
      }),
    }));
  };

  const handleSetMedicationStock = (medicationId: string, nextStock: number) => {
    const cleanStock = Math.max(0, Number(nextStock.toFixed(2)));
    const now = new Date().toISOString();

    setState((prev) => ({
      ...prev,
      medications: prev.medications.map((m) => {
        if (m.id !== medicationId) return m;
        if (!m.batches || m.batches.length === 0 || cleanStock === m.stock) {
          return {
            ...m,
            stock: cleanStock,
            updatedAt: now,
          };
        }

        const delta = Number((cleanStock - m.stock).toFixed(2));
        let nextBatches = m.batches;
        const newEvents: MedicationBatchEvent[] = [];

        if (delta > 0) {
          const adjBatch: MedicationBatch = {
            id: createId('lote'),
            lotNumber: 'Ajuste de stock',
            initialQuantity: delta,
            remainingQuantity: delta,
            expirationDate: '',
            addedAt: now,
          };
          nextBatches = [...m.batches, adjBatch];
          newEvents.push({
            id: createId('lotev'),
            batchId: adjBatch.id,
            lotNumber: adjBatch.lotNumber,
            expirationDate: '',
            type: 'ajuste',
            quantityDelta: delta,
            resultingQuantity: delta,
            occurredAt: now,
            notes: 'Ajuste manual de stock',
          });
        } else {
          const consumed = consumeFromBatches(m.batches, Math.abs(delta), now);
          nextBatches = consumed.nextBatches;
          for (const ev of consumed.consumedEvents) {
            newEvents.push({
              ...ev,
              type: 'ajuste',
              notes: 'Ajuste manual de stock',
            });
          }
        }

        return {
          ...m,
          stock: cleanStock,
          batches: nextBatches,
          batchHistory: [...newEvents, ...(m.batchHistory ?? [])],
          updatedAt: now,
        };
      }),
    }));
  };

  const handleSaveMedication = (
    medData: Omit<Medication, 'id' | 'profileId' | 'updatedAt'>,
    editId?: string
  ): string => {
    const now = new Date().toISOString();
    const targetId = editId ?? createId('med');
    setState((prev) => {
      if (editId) {
        return {
          ...prev,
          medications: prev.medications.map((m) => {
            if (m.id !== editId) return m;
            const prevBatches = m.batches ?? [];
            const nextBatches = medData.batches ?? [];
            const prevMap = new Map(prevBatches.map((b) => [b.id, b]));
            const nextMap = new Map(nextBatches.map((b) => [b.id, b]));
            const events: MedicationBatchEvent[] = [];

            for (const b of nextBatches) {
              const old = prevMap.get(b.id);
              if (!old) {
                events.push({
                  id: createId('lotev'),
                  batchId: b.id,
                  lotNumber: b.lotNumber || 'Sin lote',
                  expirationDate: b.expirationDate || '',
                  type: 'alta',
                  quantityDelta: b.remainingQuantity,
                  resultingQuantity: b.remainingQuantity,
                  occurredAt: now,
                  notes: 'Lote agregado al editar',
                });
              } else if (Math.abs(b.remainingQuantity - old.remainingQuantity) > 0.001) {
                events.push({
                  id: createId('lotev'),
                  batchId: b.id,
                  lotNumber: b.lotNumber || 'Sin lote',
                  expirationDate: b.expirationDate || '',
                  type: 'ajuste',
                  quantityDelta: Number((b.remainingQuantity - old.remainingQuantity).toFixed(2)),
                  resultingQuantity: b.remainingQuantity,
                  occurredAt: now,
                  notes: 'Cantidad editada',
                });
              }
            }

            for (const old of prevBatches) {
              if (!nextMap.has(old.id)) {
                events.push({
                  id: createId('lotev'),
                  batchId: old.id,
                  lotNumber: old.lotNumber || 'Sin lote',
                  expirationDate: old.expirationDate || '',
                  type: 'eliminado',
                  quantityDelta: -old.remainingQuantity,
                  resultingQuantity: 0,
                  occurredAt: now,
                  notes: 'Lote quitado al editar',
                });
              }
            }

            const existingHistory = m.batchHistory ?? [];
            const mergedHistory = [...events, ...existingHistory];

            return {
              ...m,
              ...medData,
              batchHistory: mergedHistory.length > 0 ? mergedHistory : m.batchHistory,
              updatedAt: now,
            };
          }),
        };
      }

      const initialBatches = medData.batches ?? [];
      const initialEvents: MedicationBatchEvent[] = initialBatches.map((b) => ({
        id: createId('lotev'),
        batchId: b.id,
        lotNumber: b.lotNumber || 'Sin lote',
        expirationDate: b.expirationDate || '',
        type: 'alta',
        quantityDelta: b.remainingQuantity,
        resultingQuantity: b.remainingQuantity,
        occurredAt: now,
        notes: 'Alta inicial de lote',
      }));

      return {
        ...prev,
        medications: [
          {
            ...medData,
            id: targetId,
            profileId: activeProfile.id,
            batchHistory: initialEvents.length > 0 ? initialEvents : undefined,
            updatedAt: now,
          },
          ...prev.medications,
        ],
      };
    });
    return targetId;
  };

  const handleDeleteMedication = (medId: string) => {
    setState((prev) => ({
      ...prev,
      medications: prev.medications.filter((m) => m.id !== medId),
    }));
  };

  const handleTogglePauseMedication = (medId: string) => {
    const now = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      medications: prev.medications.map((m) =>
        m.id === medId ? {...m, paused: !m.paused, updatedAt: now} : m
      ),
    }));
  };

  // Treatment handlers
  const handleSaveTreatment = (
    data: Omit<Treatment, 'id' | 'profileId'>,
    editId?: string
  ) => {
    setState((prev) => {
      if (editId) {
        return {
          ...prev,
          treatments: prev.treatments.map((t) =>
            t.id === editId ? {...t, ...data} : t
          ),
        };
      }
      return {
        ...prev,
        treatments: [
          {...data, id: createId('trt'), profileId: activeProfile.id},
          ...prev.treatments,
        ],
      };
    });
  };

  const handleUpdateTreatmentStatus = (id: string, status: TreatmentStatus) => {
    setState((prev) => ({
      ...prev,
      treatments: prev.treatments.map((t) => (t.id === id ? {...t, status} : t)),
    }));
  };

  const handleDeleteTreatment = (id: string) => {
    setState((prev) => ({
      ...prev,
      treatments: prev.treatments.filter((t) => t.id !== id),
    }));
  };

  // Clinical History handlers (with IndexedDB attachment persistence)
  const handleSaveClinicalEntry = async (
    entryData: Omit<ClinicalEntry, 'id' | 'profileId' | 'createdAt' | 'updatedAt'>,
    draftAttachments: DraftAttachment[],
    removedAttachmentIds: string[]
  ) => {
    for (const draft of draftAttachments) {
      if (draft.pendingFile) {
        await saveAttachmentBlob(draft.id, draft.pendingFile, {
          fileName: draft.fileName,
          filePath: draft.filePath,
          mimeType: draft.mimeType,
          size: draft.size,
        });
      }
    }

    for (const remId of removedAttachmentIds) {
      try {
        await deleteAttachmentBlob(remId);
      } catch {
        // Ignore missing blob cleanup errors
      }
    }

    const now = new Date().toISOString();
    setState((prev) => {
      if (editingEntry) {
        return {
          ...prev,
          clinicalEntries: prev.clinicalEntries.map((c) =>
            c.id === editingEntry.id ? {...c, ...entryData, updatedAt: now} : c
          ),
        };
      }
      return {
        ...prev,
        clinicalEntries: [
          {
            ...entryData,
            id: createId('clin'),
            profileId: activeProfile.id,
            createdAt: now,
            updatedAt: now,
          },
          ...prev.clinicalEntries,
        ],
      };
    });
    setEditingEntry(null);
  };

  const handleDeleteClinicalEntry = async (entryId: string) => {
    const target = state.clinicalEntries.find((c) => c.id === entryId);
    if (target) {
      for (const att of target.attachments) {
        if (att.hasStoredBlob) {
          try {
            await deleteAttachmentBlob(att.id);
          } catch {
            // Ignore cleanup errors
          }
        }
      }
    }
    setState((prev) => ({
      ...prev,
      clinicalEntries: prev.clinicalEntries.filter((c) => c.id !== entryId),
    }));
  };

  // Calendar handlers
  const handleAddEvent = (ev: Omit<CalendarEvent, 'id' | 'profileId'>) => {
    setState((prev) => ({
      ...prev,
      calendarEvents: [
        ...prev.calendarEvents,
        {...ev, id: createId('cal'), profileId: activeProfile.id},
      ],
    }));
  };

  const handleUpdateEvent = (
    id: string,
    ev: Omit<CalendarEvent, 'id' | 'profileId'>
  ) => {
    setState((prev) => ({
      ...prev,
      calendarEvents: prev.calendarEvents.map((e) =>
        e.id === id ? {...ev, id, profileId: e.profileId} : e
      ),
    }));
  };

  const handleToggleEventAlarm = (id: string) => {
    setState((prev) => ({
      ...prev,
      calendarEvents: prev.calendarEvents.map((e) =>
        e.id === id ? {...e, alarmEnabled: e.alarmEnabled === false} : e
      ),
    }));
    setSnoozedAlarms((prev) =>
      prev.filter((s) => !(s.kind === 'event' && s.eventId === id))
    );
  };

  const handleToggleEvent = (id: string) => {
    setState((prev) => ({
      ...prev,
      calendarEvents: prev.calendarEvents.map((e) =>
        e.id === id ? {...e, completed: !e.completed} : e
      ),
    }));
  };

  const handleDeleteEvent = (id: string) => {
    setState((prev) => ({
      ...prev,
      calendarEvents: prev.calendarEvents.filter((e) => e.id !== id),
    }));
    setSnoozedAlarms((prev) =>
      prev.filter((s) => !(s.kind === 'event' && s.eventId === id))
    );
  };

  // Profile handlers
  const handleAddProfile = (profileData: Omit<Profile, 'id'>) => {
    const newId = createId('prof');
    setState((prev) => ({
      ...prev,
      activeProfileId: newId,
      profiles: [...prev.profiles, {...profileData, id: newId}],
    }));
  };

  const handleUpdateProfile = (id: string, profileData: Omit<Profile, 'id'>) => {
    setState((prev) => ({
      ...prev,
      profiles: prev.profiles.map((p) => (p.id === id ? {...profileData, id} : p)),
    }));
  };

  const handleDeleteProfile = (id: string) => {
    setState((prev) => {
      if (prev.profiles.length <= 1) return prev;
      const remaining = prev.profiles.filter((p) => p.id !== id);
      const nextActive =
        prev.activeProfileId === id ? remaining[0].id : prev.activeProfileId;
      return {
        ...prev,
        activeProfileId: nextActive,
        profiles: remaining,
      };
    });
  };

  const openNewClinicalEntry = () => {
    setEditingEntry(null);
    setClinicalModalOpen(true);
  };

  const handleManualQuickAction = (action: ManualQuickAction) => {
    if (action.type === 'nav') {
      setActiveNav(action.section);
    } else if (action.type === 'profiles') {
      setProfileViewTargetId(null);
      setProfileModalOpen(true);
    } else if (action.type === 'backup') {
      setBackupModalOpen(true);
    } else if (action.type === 'new-entry') {
      openNewClinicalEntry();
    }
  };

  // Ringing alarm actions
  const stopAndClearRinging = () => {
    stopAlarmPlayback();
    setAlarmSoundPlaying(false);
    setRingingAlarm(null);
  };

  const handleAlarmTakeSingle = (medId: string) => {
    const med = profileMeds.find((m) => m.id === medId);
    const triggeredRefill = handleLogIntake(medId, ringingAlarm?.scheduledTime);
    if (!triggeredRefill && med && !med.paused && med.stock >= med.dosePerIntake) {
      const remaining = Number((med.stock - med.dosePerIntake).toFixed(2));
      setAlarmToast({
        kind: 'taken',
        message: `Toma confirmada: se descontó ${med.dosePerIntake} ${med.unit} de ${med.name} (stock total: ${remaining} ${med.unit}).`,
      });
    }
    setRingingAlarm((prev) => {
      if (!prev) return null;
      const remainingMeds = prev.medIds.filter((id) => id !== medId);
      if (remainingMeds.length === 0 && prev.events.length === 0) {
        stopAlarmPlayback();
        setAlarmSoundPlaying(false);
        return null;
      }
      return {...prev, medIds: remainingMeds};
    });
  };

  const handleAlarmTakeAll = () => {
    const takeableMeds = ringingMeds.filter(
      (med) => !med.paused && med.stock >= med.dosePerIntake
    );
    let anyRefill = false;
    for (const med of takeableMeds) {
      if (handleLogIntake(med.id, ringingAlarm?.scheduledTime)) {
        anyRefill = true;
      }
    }
    if (!anyRefill) {
      if (takeableMeds.length === 1) {
        const med = takeableMeds[0];
        const remaining = Number((med.stock - med.dosePerIntake).toFixed(2));
        setAlarmToast({
          kind: 'taken',
          message: `Toma confirmada: se descontó ${med.dosePerIntake} ${med.unit} de ${med.name} (stock total: ${remaining} ${med.unit}).`,
        });
      } else if (takeableMeds.length > 1) {
        setAlarmToast({
          kind: 'taken',
          message: `Tomas confirmadas: ${takeableMeds
            .map((m) => formatMedicationTitle(m))
            .join(', ')} (descontadas del stock).`,
        });
      }
    }
    setRingingAlarm((prev) => {
      if (!prev || prev.events.length === 0) {
        stopAlarmPlayback();
        setAlarmSoundPlaying(false);
        return null;
      }
      return {...prev, medIds: []};
    });
  };

  const handleAlarmCompleteEvent = (eventId: string) => {
    setState((prev) => ({
      ...prev,
      calendarEvents: prev.calendarEvents.map((e) =>
        e.id === eventId ? {...e, completed: true} : e
      ),
    }));
    setSnoozedAlarms((prev) =>
      prev.filter((s) => !(s.kind === 'event' && s.eventId === eventId))
    );
    setRingingAlarm((prev) => {
      if (!prev) return null;
      const remainingEvents = prev.events.filter((item) => item.eventId !== eventId);
      if (prev.medIds.length === 0 && remainingEvents.length === 0) {
        stopAlarmPlayback();
        setAlarmSoundPlaying(false);
        return null;
      }
      return {...prev, events: remainingEvents};
    });
  };

  const handleCancelEventAlarm = (eventId: string) => {
    setState((prev) => ({
      ...prev,
      calendarEvents: prev.calendarEvents.map((e) =>
        e.id === eventId ? {...e, alarmEnabled: false} : e
      ),
    }));
    setSnoozedAlarms((prev) =>
      prev.filter((s) => !(s.kind === 'event' && s.eventId === eventId))
    );
    setRingingAlarm((prev) => {
      if (!prev) return null;
      const remainingEvents = prev.events.filter((item) => item.eventId !== eventId);
      if (prev.medIds.length === 0 && remainingEvents.length === 0) {
        stopAlarmPlayback();
        setAlarmSoundPlaying(false);
        return null;
      }
      return {...prev, events: remainingEvents};
    });
  };

  const handleAlarmSnooze = (minutes?: number) => {
    if (!ringingAlarm) return;
    const mins = minutes && minutes > 0 ? minutes : alarmSettings.snoozeMinutes;
    const triggerAt = Date.now() + mins * 60 * 1000;
    const nextHHMM = getCurrentTimeHHMM(new Date(triggerAt));
    setSnoozedAlarms((prev) => [
      ...prev,
      ...ringingAlarm.medIds.map((medId) => ({
        kind: 'med' as const,
        medId,
        scheduledTime: ringingAlarm.scheduledTime,
        triggerAt,
      })),
      ...ringingAlarm.events.map((item) => ({
        kind: 'event' as const,
        eventId: item.eventId,
        daysRemaining: item.daysRemaining,
        scheduledTime: ringingAlarm.scheduledTime,
        triggerAt,
      })),
    ]);
    stopAndClearRinging();
    setAlarmToast({
      kind: 'snoozed',
      message: `Alarma postergada ${mins} min · volverá a sonar a las ${nextHHMM} hs.`,
    });
  };

  const handleToggleAlarmMute = async () => {
    if (alarmSoundPlaying) {
      stopAlarmPlayback();
      setAlarmSoundPlaying(false);
    } else {
      const toneToPlay = ringingAlarm?.toneId ?? alarmSettings.toneId;
      const customIdToPlay = ringingAlarm
        ? ringingAlarm.customAudioId
        : alarmSettings.customAudioId;
      const res = await startAlarmPlayback(
        toneToPlay,
        alarmSettings.volume,
        true,
        undefined,
        customIdToPlay
      );
      setAlarmSoundPlaying(res.playing);
    }
  };

  const handleTestRingingModal = () => {
    const activeMeds = profileMeds.filter((m) => !m.paused);
    const byTime = new Map<string, string[]>();
    for (const med of activeMeds) {
      for (const rawTime of med.scheduleTimes) {
        const hhmm = normalizeScheduleTime(rawTime);
        if (!hhmm) continue;
        const list = byTime.get(hhmm) ?? [];
        if (!list.includes(med.id)) list.push(med.id);
        byTime.set(hhmm, list);
      }
    }
    let testMedIds: string[] = [];
    let testTime = getCurrentTimeHHMM();
    for (const [hhmm, ids] of byTime.entries()) {
      if (ids.length > testMedIds.length) {
        testMedIds = ids;
        testTime = hhmm;
      }
    }
    if (testMedIds.length === 0) {
      const candidateMed = activeMeds[0] ?? profileMeds[0];
      if (candidateMed) testMedIds = [candidateMed.id];
    }
    const candidateEvent = profileEvents.find((e) => !e.completed) ?? profileEvents[0];
    if (testMedIds.length === 0 && !candidateEvent) return;
    setAlarmModalOpen(false);
    void triggerRingingBatch(
      testMedIds,
      testMedIds.length === 0 && candidateEvent
        ? [
            {
              eventId: candidateEvent.id,
              daysRemaining: Math.max(0, diffIsoDays(candidateEvent.date, getTodayIsoDate())),
            },
          ]
        : [],
      testMedIds.length > 1 ? testTime : getCurrentTimeHHMM(),
      alarmSettings
    );
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900 dark:bg-[#090D16] dark:text-slate-100 pb-20 md:pb-10">
      {/* Top Bar Contract: [Logo + Brand title] — [5 nav links] — [1 primary action] */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/95">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-2.5 px-3.5 sm:px-6 lg:gap-8">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setActiveNav('historia');
            }}
            className="inline-flex min-w-0 items-center gap-2 whitespace-nowrap shrink-0"
          >
            <img
              src="/logo.png"
              alt="Logo Pastillerito"
              className="h-9 w-9 rounded-xl object-contain ring-1 ring-slate-200/80 dark:ring-slate-700/80 shrink-0"
            />
            <span className="text-[17px] sm:text-lg font-extrabold tracking-tight text-slate-900 dark:text-slate-100">
              Pastillerito
            </span>
          </a>

          <nav className="hidden md:flex items-center gap-3.5 lg:gap-6">
            {NAV_ITEMS.map((item) => {
              const active = activeNav === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveNav(item.id)}
                  className={`border-b-2 py-4 text-xs lg:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'border-blue-600 text-blue-600 dark:border-blue-400 dark:text-blue-400'
                      : 'border-transparent text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <button
            type="button"
            onClick={openNewClinicalEntry}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 text-xs font-semibold text-white hover:bg-blue-700 whitespace-nowrap shrink-0"
          >
            <Plus className="h-3.5 w-3.5" />
            Nueva entrada
          </button>
        </div>
      </header>

      {/* Workspace Context Bar (Multi-profile, Backup JSON, Theme, PWA Install) */}
      <div className="border-b border-slate-200 bg-slate-50/80 dark:border-slate-800 dark:bg-slate-900/50">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2.5 px-3.5 py-2.5 sm:px-6">
          <div className="flex w-full min-w-0 flex-wrap items-center gap-2 text-xs md:w-auto">
            <button
              type="button"
              onClick={() => {
                setProfileViewTargetId(null);
                setProfileModalOpen(true);
              }}
              className="inline-flex h-10 max-w-full min-w-0 flex-1 items-center gap-2 rounded-lg border border-blue-200 bg-white pl-1.5 pr-3 text-[13px] font-semibold text-slate-800 hover:bg-blue-50/70 dark:border-blue-800/70 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-blue-950/40 sm:h-9 sm:flex-none sm:text-xs"
            >
              <ProfileAvatar profile={activeProfile} size="sm" />
              <span className="truncate">{activeProfile.name}</span>
              <span className="hidden shrink-0 text-slate-400 sm:inline">
                · {activeProfile.relationship}
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                setProfileViewTargetId(activeProfile.id);
                setProfileModalOpen(true);
              }}
              className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50/70 px-3 text-xs font-semibold text-blue-700 hover:bg-blue-100/80 dark:border-blue-800/70 dark:bg-blue-950/40 dark:text-blue-300 dark:hover:bg-blue-900/50 whitespace-nowrap sm:h-9 sm:px-2.5"
            >
              <Eye className="h-3.5 w-3.5" />
              <span>Ver perfil</span>
            </button>
            {activeProfile.allergies && (
              <span className="hidden sm:inline text-xs text-slate-500 dark:text-slate-400">
                Alergias: <strong className="text-slate-700 dark:text-slate-200">{activeProfile.allergies}</strong>
              </span>
            )}
            {(activeProfile.healthInsurance || activeProfile.healthInsuranceNumber) && (
              <span className="hidden lg:inline text-xs text-slate-500 dark:text-slate-400">
                Obra social:{' '}
                <strong className="font-semibold text-slate-700 dark:text-slate-200">
                  {[
                    activeProfile.healthInsurance,
                    activeProfile.healthInsuranceNumber ? `N.º ${activeProfile.healthInsuranceNumber}` : '',
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </strong>
              </span>
            )}
            {(() => {
              const activePathologies = getProfilePathologies(activeProfile);
              if (activePathologies.length === 0) return null;
              return (
                <span className="hidden lg:inline text-xs text-slate-500 dark:text-slate-400">
                  {activePathologies.length > 1 ? 'Patologías: ' : 'Patología: '}
                  <strong className="font-semibold text-slate-700 dark:text-slate-200">
                    {activePathologies
                      .map((pat) =>
                        pat.diagnosedDate
                          ? `${pat.name || 'Sin especificar'} (${pat.diagnosedDate})`
                          : pat.name
                      )
                      .join(' · ')}
                  </strong>
                </span>
              );
            })()}
            {(() => {
              const activeContacts = getProfileEmergencyContacts(activeProfile);
              if (activeContacts.length === 0) return null;
              return (
                <span className="inline-flex w-full flex-wrap items-center gap-x-2 gap-y-1 text-[13px] leading-snug text-slate-600 dark:text-slate-300 sm:w-auto sm:text-xs">
                  <Phone className="h-3.5 w-3.5 shrink-0 text-rose-600 dark:text-rose-400" />
                  <span>{activeContacts.length > 1 ? 'Emergencias:' : 'Emergencia:'}</span>
                  {activeContacts.map((contact, idx) => (
                    <span key={contact.id} className="inline-flex flex-wrap items-center gap-1">
                      {idx > 0 && <span aria-hidden="true" className="text-slate-400">·</span>}
                      {contact.name && (
                        <strong className="font-semibold text-slate-800 dark:text-slate-100">
                          {contact.name}
                        </strong>
                      )}
                      {contact.phone && (
                        <a
                          href={`tel:${contact.phone.replace(/[^\d+]/g, '')}`}
                          className="font-mono font-semibold tabular-nums text-rose-600 underline decoration-rose-300 underline-offset-2 hover:text-rose-700 dark:text-rose-400 dark:hover:text-rose-300"
                        >
                          {contact.phone}
                        </a>
                      )}
                    </span>
                  ))}
                </span>
              );
            })()}
          </div>

          <div className="flex items-center gap-2 md:hidden">
            <PWAInstallButton />
          </div>

          <div className="hidden md:flex flex-wrap items-center gap-2">
            <PWAInstallButton />
            <button
              type="button"
              onClick={() => setAlarmModalOpen(true)}
              title={`${alarmSettings.enabled ? 'Alarma activa' : 'Alarma apagada'} · ${getToneLabel(alarmSettings.toneId, alarmSettings.customAudioName)}`}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50/70 px-3 text-xs font-semibold text-blue-700 hover:bg-blue-100/80 dark:border-blue-800/70 dark:bg-blue-950/40 dark:text-blue-300 dark:hover:bg-blue-900/50 whitespace-nowrap"
            >
              {alarmSettings.enabled ? (
                <Bell className="h-3.5 w-3.5" />
              ) : (
                <BellOff className="h-3.5 w-3.5" />
              )}
              <span>Alarma y música</span>
            </button>
            <button
              type="button"
              onClick={() => setManualModalOpen(true)}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50/70 px-3 text-xs font-semibold text-blue-700 hover:bg-blue-100/80 dark:border-blue-800/70 dark:bg-blue-950/40 dark:text-blue-300 dark:hover:bg-blue-900/50 whitespace-nowrap"
            >
              <BookOpen className="h-3.5 w-3.5" />
              <span>Manual de usuario</span>
            </button>
            <button
              type="button"
              onClick={() => setBackupModalOpen(true)}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50/70 px-3 text-xs font-semibold text-blue-700 hover:bg-blue-100/80 dark:border-blue-800/70 dark:bg-blue-950/40 dark:text-blue-300 dark:hover:bg-blue-900/50 whitespace-nowrap"
            >
              <DatabaseBackup className="h-3.5 w-3.5" />
              Respaldo JSON
            </button>
            <button
              type="button"
              onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
              aria-label={theme === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-blue-200 bg-blue-50/70 text-blue-700 hover:bg-blue-100/80 dark:border-blue-800/70 dark:bg-blue-950/40 dark:text-blue-300 dark:hover:bg-blue-900/50"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <main className="mx-auto max-w-7xl px-3.5 py-4 sm:px-6 sm:py-6">
        {activeNav === 'medicamentos' && (
          <MedicationsView
            profile={activeProfile}
            medications={profileMeds}
            intakeLogs={profileIntakes}
            alarmSettings={alarmSettings}
            onOpenAlarmSettings={() => setAlarmModalOpen(true)}
            onLogIntake={handleLogIntake}
            onRestock={handleRestock}
            onAddBatch={handleAddMedicationBatch}
            onSaveMedication={handleSaveMedication}
            onDeleteMedication={handleDeleteMedication}
            onTogglePause={handleTogglePauseMedication}
          />
        )}

        {activeNav === 'historia' && (
          <ClinicalHistoryView
            profile={activeProfile}
            entries={profileClinical}
            onCreateEntry={openNewClinicalEntry}
            onEditEntry={(entry) => {
              setEditingEntry(entry);
              setClinicalModalOpen(true);
            }}
            onDeleteEntry={handleDeleteClinicalEntry}
            onViewAttachment={(attachments, selectedId, title, date) =>
              setViewerState({attachments, selectedId, title, date})
            }
          />
        )}

        {activeNav === 'tratamientos' && (
          <TreatmentsView
            profile={activeProfile}
            treatments={profileTreatments}
            medications={profileMeds}
            onSaveTreatment={handleSaveTreatment}
            onUpdateStatus={handleUpdateTreatmentStatus}
            onDeleteTreatment={handleDeleteTreatment}
            onAddMedication={(medData) => handleSaveMedication(medData)}
          />
        )}

        {activeNav === 'almanaque' && (
          <CalendarView
            profile={activeProfile}
            events={profileEvents}
            clinicalEntries={profileClinical}
            alarmSettings={alarmSettings}
            onOpenAlarmSettings={() => setAlarmModalOpen(true)}
            onAddEvent={handleAddEvent}
            onUpdateEvent={handleUpdateEvent}
            onToggleEventAlarm={handleToggleEventAlarm}
            onToggleEvent={handleToggleEvent}
            onDeleteEvent={handleDeleteEvent}
          />
        )}

        {activeNav === 'calculadoras' && (
          <CalculatorsView
            profile={activeProfile}
            medications={profileMeds}
            onUpdateStock={handleSetMedicationStock}
            onRestock={handleRestock}
            onGoToMedications={() => setActiveNav('medicamentos')}
          />
        )}
      </main>

      {/* Mobile Bottom Tab Bar */}
      <nav
        aria-label="Navegación principal móvil"
        className="fixed bottom-0 left-0 right-0 z-30 grid h-16 grid-cols-6 border-t border-slate-200 bg-white/95 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/95 md:hidden"
      >
        {NAV_ITEMS.map((item) => {
          const active = activeNav === item.id;
          const Icon =
            item.id === 'medicamentos'
              ? Pill
              : item.id === 'historia'
                ? FileText
                : item.id === 'tratamientos'
                  ? ClipboardList
                  : item.id === 'almanaque'
                    ? Calendar
                    : Calculator;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveNav(item.id)}
              className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold ${
                active
                  ? 'text-blue-600 dark:text-blue-400'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Icon className="h-5 w-5" />
              <span>{item.shortLabel}</span>
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => setMobileSettingsOpen(true)}
          aria-label="Abrir configuración"
          title="Configuración"
          className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold ${
            mobileSettingsOpen
              ? 'text-blue-600 dark:text-blue-400'
              : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          <Settings className="h-5 w-5" />
          <span>Config.</span>
        </button>
      </nav>

      {/* Offline Notice */}
      {!isOnline && (
        <div className="fixed bottom-20 left-4 z-40 flex items-center gap-2 rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-semibold text-white shadow-lg md:bottom-4">
          <WifiOff className="h-4 w-4" />
          Modo sin conexión — Datos locales activos
        </div>
      )}

      {/* Modals */}
      {clinicalModalOpen && (
        <ClinicalEntryModal
          initialEntry={editingEntry}
          onSave={handleSaveClinicalEntry}
          onClose={() => {
            setClinicalModalOpen(false);
            setEditingEntry(null);
          }}
          onPreviewAttachment={(attachments, selectedId, title, date) =>
            setViewerState({attachments, selectedId, title, date})
          }
        />
      )}

      {viewerState && (
        <FileViewerModal
          attachments={viewerState.attachments}
          initialAttachmentId={viewerState.selectedId}
          entryTitle={viewerState.title}
          entryDate={viewerState.date}
          onClose={() => setViewerState(null)}
        />
      )}

      {profileModalOpen && (
        <ProfileModal
          profiles={state.profiles}
          activeProfileId={activeProfile.id}
          initialViewProfileId={profileViewTargetId}
          onSelectProfile={(id) => setState((prev) => ({...prev, activeProfileId: id}))}
          onAddProfile={handleAddProfile}
          onUpdateProfile={handleUpdateProfile}
          onDeleteProfile={handleDeleteProfile}
          onClose={() => {
            setProfileModalOpen(false);
            setProfileViewTargetId(null);
          }}
        />
      )}

      {backupModalOpen && (
        <BackupModal
          state={state}
          onRestoreState={(next) => setState(next)}
          onClose={() => setBackupModalOpen(false)}
        />
      )}

      {manualModalOpen && (
        <UserManualModal
          onClose={() => setManualModalOpen(false)}
          onAction={handleManualQuickAction}
        />
      )}

      {alarmModalOpen && (
        <AlarmSettingsModal
          settings={alarmSettings}
          onSave={(next) => setAlarmSettings(next)}
          onTestRingingModal={
            profileMeds.length > 0 || profileEvents.length > 0
              ? handleTestRingingModal
              : undefined
          }
          onClose={() => setAlarmModalOpen(false)}
        />
      )}

      {ringingAlarm && (ringingMeds.length > 0 || ringingCalendarEvents.length > 0) && (
        <AlarmRingingModal
          profile={activeProfile}
          scheduledTime={ringingAlarm.scheduledTime}
          medications={ringingMeds}
          calendarEvents={ringingCalendarEvents}
          alarmSettings={alarmSettings}
          activeToneLabel={ringingAlarm.toneLabel}
          isSoundPlaying={alarmSoundPlaying}
          onToggleMute={() => void handleToggleAlarmMute()}
          onTakeSingle={handleAlarmTakeSingle}
          onTakeAll={handleAlarmTakeAll}
          onCompleteEvent={handleAlarmCompleteEvent}
          onCancelEventAlarm={handleCancelEventAlarm}
          onSnooze={handleAlarmSnooze}
          onDismiss={stopAndClearRinging}
        />
      )}

      {mobileSettingsOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/70 backdrop-blur-sm md:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Configuración"
          onClick={() => setMobileSettingsOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-t-3xl border border-slate-200 bg-white p-5 pb-7 shadow-2xl dark:border-slate-800 dark:bg-slate-900"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <Settings className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  Configuración
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setMobileSettingsOpen(false)}
                aria-label="Cerrar configuración"
                className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-2.5">
              <button
                type="button"
                onClick={() => {
                  setMobileSettingsOpen(false);
                  setAlarmModalOpen(true);
                }}
                className="flex min-h-[56px] w-full items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3 text-left hover:bg-blue-50/60 dark:border-slate-800 dark:bg-slate-950/40 dark:hover:bg-blue-950/30"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-blue-200 bg-blue-50/70 text-blue-700 dark:border-blue-800/70 dark:bg-blue-950/40 dark:text-blue-300">
                    {alarmSettings.enabled ? (
                      <Bell className="h-4 w-4" />
                    ) : (
                      <BellOff className="h-4 w-4" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      Alarma y música
                    </p>
                    <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                      {alarmSettings.enabled ? 'Activa' : 'Apagada'} ·{' '}
                      {getToneLabel(alarmSettings.toneId, alarmSettings.customAudioName)}
                    </p>
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
              </button>

              <button
                type="button"
                onClick={() => {
                  setMobileSettingsOpen(false);
                  setManualModalOpen(true);
                }}
                className="flex min-h-[56px] w-full items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3 text-left hover:bg-blue-50/60 dark:border-slate-800 dark:bg-slate-950/40 dark:hover:bg-blue-950/30"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-blue-200 bg-blue-50/70 text-blue-700 dark:border-blue-800/70 dark:bg-blue-950/40 dark:text-blue-300">
                    <BookOpen className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      Manual de usuario
                    </p>
                    <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                      Guía rápida de todas las funciones
                    </p>
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
              </button>

              <button
                type="button"
                onClick={() => {
                  setMobileSettingsOpen(false);
                  setBackupModalOpen(true);
                }}
                className="flex min-h-[56px] w-full items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3 text-left hover:bg-blue-50/60 dark:border-slate-800 dark:bg-slate-950/40 dark:hover:bg-blue-950/30"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-blue-200 bg-blue-50/70 text-blue-700 dark:border-blue-800/70 dark:bg-blue-950/40 dark:text-blue-300">
                    <DatabaseBackup className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      Respaldo JSON
                    </p>
                    <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                      Exportar o restaurar copia offline
                    </p>
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
              </button>

              <button
                type="button"
                onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
                className="flex min-h-[56px] w-full items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3 text-left hover:bg-blue-50/60 dark:border-slate-800 dark:bg-slate-950/40 dark:hover:bg-blue-950/30"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-blue-200 bg-blue-50/70 text-blue-700 dark:border-blue-800/70 dark:bg-blue-950/40 dark:text-blue-300">
                    {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {theme === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
                    </p>
                    <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                      {theme === 'dark' ? 'Tema actual: Oscuro' : 'Tema actual: Claro'}
                    </p>
                  </div>
                </div>
                <span className="text-xs font-semibold text-blue-600 dark:text-blue-400 whitespace-nowrap">
                  {theme === 'dark' ? 'Claro' : 'Oscuro'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {alarmToast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-20 left-1/2 z-[110] flex w-[calc(100%-2rem)] max-w-md -translate-x-1/2 items-center gap-3 rounded-2xl border px-4 py-3 text-sm font-medium shadow-xl backdrop-blur-sm md:bottom-6 ${
            alarmToast.kind === 'taken'
              ? 'border-emerald-200 bg-emerald-50/95 text-emerald-900 dark:border-emerald-800/80 dark:bg-emerald-950/95 dark:text-emerald-100'
              : 'border-amber-200 bg-amber-50/95 text-amber-900 dark:border-amber-800/80 dark:bg-amber-950/95 dark:text-amber-100'
          }`}
        >
          {alarmToast.kind === 'taken' ? (
            <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
          ) : alarmToast.kind === 'refill' ? (
            <Bell className="h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
          ) : (
            <Clock className="h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
          )}
          <span className="flex-1 leading-snug">{alarmToast.message}</span>
          <button
            type="button"
            onClick={() => setAlarmToast(null)}
            aria-label="Cerrar notificación"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-current/70 hover:bg-black/5 hover:text-current dark:hover:bg-white/10"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  );
}
