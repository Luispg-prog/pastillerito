import {useCallback, useEffect, useMemo, useState} from 'react';
import {
  Bell,
  BellOff,
  BookOpen,
  Calculator,
  Calendar,
  ClipboardList,
  DatabaseBackup,
  Eye,
  FileText,
  Moon,
  Phone,
  Pill,
  Plus,
  Sun,
  WifiOff,
} from 'lucide-react';
import {AlarmRingingModal} from './components/AlarmRingingModal';
import {AlarmSettingsModal} from './components/AlarmSettingsModal';
import {BackupModal} from './components/BackupModal';
import {CalculatorsView} from './components/CalculatorsView';
import {CalendarView} from './components/CalendarView';
import {ClinicalEntryModal, DraftAttachment} from './components/ClinicalEntryModal';
import {ClinicalHistoryView} from './components/ClinicalHistoryView';
import {FileViewerModal, PreviewableAttachment} from './components/FileViewerModal';
import {MedicationsView} from './components/MedicationsView';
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
  NavSection,
  Profile,
  Treatment,
  TreatmentStatus,
} from './types';
import {
  getToneLabel,
  startAlarmPlayback,
  stopAlarmPlayback,
  unlockAlarmAudio,
} from './utils/alarmAudio';
import {
  deleteAttachmentBlob,
  getCustomAlarmAudio,
  saveAttachmentBlob,
} from './utils/fileDb';
import {
  createId,
  getCurrentTimeHHMM,
  getProfileEmergencyContacts,
  getProfilePathologies,
  getTodayIsoDate,
  loadAlarmSettings,
  loadAppData,
  loadFiredAlarmsToday,
  loadTheme,
  markAlarmsFiredToday,
  normalizeScheduleTime,
  saveAlarmSettings,
  saveAppData,
  saveTheme,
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
  const [activeNav, setActiveNav] = useState<NavSection>('historia');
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

  // Alarm state
  const [alarmSettings, setAlarmSettings] = useState<AlarmSettings>(() => loadAlarmSettings());
  const [alarmModalOpen, setAlarmModalOpen] = useState(false);
  const [ringingAlarm, setRingingAlarm] = useState<{
    scheduledTime: string;
    medIds: string[];
    toneId: AlarmSettings['toneId'];
    customAudioId?: string;
    toneLabel: string;
  } | null>(null);
  const [snoozedAlarms, setSnoozedAlarms] = useState<
    {medId: string; scheduledTime: string; triggerAt: number}[]
  >([]);
  const [alarmSoundPlaying, setAlarmSoundPlaying] = useState(false);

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

  // Persist alarm settings and keep browser audio unlocked on user gesture
  useEffect(() => {
    saveAlarmSettings(alarmSettings);
  }, [alarmSettings]);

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
    async (dueMedIds: string[], scheduledTime: string, settingsSnapshot: AlarmSettings) => {
      if (dueMedIds.length === 0) return;

      const medsInBatch = dueMedIds
        .map((id) => state.medications.find((m) => m.id === id))
        .filter((m): m is Medication => Boolean(m));
      const medOverride = medsInBatch.find((m) => Boolean(m.alarmToneId));
      const resolvedToneId = medOverride?.alarmToneId ?? settingsSnapshot.toneId;
      const resolvedCustomAudioId = medOverride?.alarmToneId
        ? medOverride.alarmCustomAudioId
        : settingsSnapshot.customAudioId;

      let resolvedToneLabel = getToneLabel(
        resolvedToneId,
        resolvedToneId === 'custom' && !medOverride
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

      setRingingAlarm((prev) => {
        const merged = prev
          ? Array.from(new Set([...prev.medIds, ...dueMedIds]))
          : dueMedIds;
        return {
          scheduledTime: prev?.scheduledTime || scheduledTime,
          medIds: merged,
          toneId: prev?.toneId ?? resolvedToneId,
          customAudioId: prev?.toneId ? prev.customAudioId : resolvedCustomAudioId,
          toneLabel: prev?.toneLabel ?? resolvedToneLabel,
        };
      });

      const playbackRes = await startAlarmPlayback(
        resolvedToneId,
        settingsSnapshot.volume,
        true,
        undefined,
        resolvedCustomAudioId
      );
      setAlarmSoundPlaying(playbackRes.playing);

      if (
        settingsSnapshot.useNotifications &&
        typeof Notification !== 'undefined' &&
        Notification.permission === 'granted'
      ) {
        try {
          const medNames = medsInBatch.map((m) => m.name).join(', ');
          new Notification(`Pastillerito · ${scheduledTime} hs`, {
            body: medNames
              ? `Hora de tomar: ${medNames} (${activeProfile.name})`
              : `Hora de tomar tu medicamento (${activeProfile.name})`,
            icon: '/logo.png',
            tag: `pastillerito_${activeProfile.id}_${scheduledTime}`,
          });
        } catch {
          // Ignore Notification constructor failures inside restricted frames
        }
      }
    },
    [activeProfile.id, activeProfile.name, state.medications]
  );

  // Check scheduled intake times & snoozes every 1.5 seconds and on tab focus
  useEffect(() => {
    if (!alarmSettings.enabled) return;

    const checkAlarms = () => {
      const nowMs = Date.now();
      const todayIso = getTodayIsoDate();
      const currentHHMM = getCurrentTimeHHMM();
      const firedToday = loadFiredAlarmsToday(todayIso);

      const dueMedIds: string[] = [];
      let labelTime = currentHHMM;

      // 1. Check expired snoozes
      const dueSnoozes = snoozedAlarms.filter((s) => s.triggerAt <= nowMs);
      if (dueSnoozes.length > 0) {
        for (const s of dueSnoozes) {
          const med = profileMeds.find((m) => m.id === s.medId && !m.paused);
          if (med) {
            dueMedIds.push(med.id);
            labelTime = s.scheduledTime;
          }
        }
        setSnoozedAlarms((prev) => prev.filter((s) => s.triggerAt > nowMs));
      }

      // 2. Check active medication schedule times matching current HH:MM
      const keysToMark: string[] = [];
      for (const med of profileMeds) {
        if (med.paused) continue;
        const matchesNow = med.scheduleTimes.some(
          (t) => normalizeScheduleTime(t) === currentHHMM
        );
        if (!matchesNow) continue;
        const firedKey = `${todayIso}|${activeProfile.id}|${currentHHMM}|${med.id}`;
        if (!firedToday.has(firedKey)) {
          keysToMark.push(firedKey);
          if (!dueMedIds.includes(med.id)) {
            dueMedIds.push(med.id);
          }
        }
      }

      if (keysToMark.length > 0) {
        markAlarmsFiredToday(keysToMark, todayIso);
      }

      if (dueMedIds.length > 0) {
        void triggerRingingBatch(dueMedIds, labelTime, alarmSettings);
      }
    };

    checkAlarms();
    const intervalId = window.setInterval(checkAlarms, 1500);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        checkAlarms();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('focus', checkAlarms);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('focus', checkAlarms);
    };
  }, [
    activeProfile.id,
    alarmSettings,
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

  // Medication handlers
  const handleLogIntake = (medicationId: string) => {
    setState((prev) => {
      const med = prev.medications.find((m) => m.id === medicationId);
      if (!med || med.paused || med.stock < med.dosePerIntake) return prev;
      const nextStock = Number((med.stock - med.dosePerIntake).toFixed(2));
      return {
        ...prev,
        medications: prev.medications.map((m) =>
          m.id === medicationId
            ? {...m, stock: nextStock, updatedAt: new Date().toISOString()}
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
            takenAt: new Date().toISOString(),
            notes: 'Toma registrada',
          },
          ...prev.intakeLogs,
        ],
      };
    });
  };

  const handleRestock = (medicationId: string, amount: number) => {
    setState((prev) => ({
      ...prev,
      medications: prev.medications.map((m) =>
        m.id === medicationId
          ? {
              ...m,
              stock: Number((m.stock + amount).toFixed(2)),
              updatedAt: new Date().toISOString(),
            }
          : m
      ),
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
          medications: prev.medications.map((m) =>
            m.id === editId ? {...m, ...medData, updatedAt: now} : m
          ),
        };
      }
      return {
        ...prev,
        medications: [
          {
            ...medData,
            id: targetId,
            profileId: activeProfile.id,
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
    handleLogIntake(medId);
    setRingingAlarm((prev) => {
      if (!prev) return null;
      const remaining = prev.medIds.filter((id) => id !== medId);
      if (remaining.length === 0) {
        stopAlarmPlayback();
        setAlarmSoundPlaying(false);
        return null;
      }
      return {...prev, medIds: remaining};
    });
  };

  const handleAlarmTakeAll = () => {
    for (const med of ringingMeds) {
      if (!med.paused && med.stock >= med.dosePerIntake) {
        handleLogIntake(med.id);
      }
    }
    stopAndClearRinging();
  };

  const handleAlarmSnooze = () => {
    if (!ringingAlarm) return;
    const triggerAt = Date.now() + alarmSettings.snoozeMinutes * 60 * 1000;
    setSnoozedAlarms((prev) => [
      ...prev,
      ...ringingAlarm.medIds.map((medId) => ({
        medId,
        scheduledTime: ringingAlarm.scheduledTime,
        triggerAt,
      })),
    ]);
    stopAndClearRinging();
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
    const candidate = profileMeds.find((m) => !m.paused) ?? profileMeds[0];
    if (!candidate) return;
    void triggerRingingBatch([candidate.id], getCurrentTimeHHMM(), alarmSettings);
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900 dark:bg-[#090D16] dark:text-slate-100 pb-20 md:pb-10">
      {/* Top Bar Contract: [Logo + Brand title] — [5 nav links] — [1 primary action] */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/95">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:gap-8">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setActiveNav('historia');
            }}
            className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0"
          >
            <img
              src="/logo.png"
              alt="Logo Pastillerito"
              className="h-9 w-9 rounded-xl object-contain ring-1 ring-slate-200/80 dark:ring-slate-700/80 shrink-0"
            />
            <span className="text-lg font-extrabold tracking-tight text-slate-900 dark:text-slate-100">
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
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs">
            <button
              type="button"
              onClick={() => {
                setProfileViewTargetId(null);
                setProfileModalOpen(true);
              }}
              className="inline-flex h-9 items-center gap-2 rounded-lg border border-blue-200 bg-white pl-1.5 pr-3 font-semibold text-slate-800 hover:bg-blue-50/70 dark:border-blue-800/70 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-blue-950/40 whitespace-nowrap"
            >
              <ProfileAvatar profile={activeProfile} size="sm" />
              <span>{activeProfile.name}</span>
              <span className="text-slate-400">· {activeProfile.relationship}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setProfileViewTargetId(activeProfile.id);
                setProfileModalOpen(true);
              }}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50/70 px-2.5 text-xs font-semibold text-blue-700 hover:bg-blue-100/80 dark:border-blue-800/70 dark:bg-blue-950/40 dark:text-blue-300 dark:hover:bg-blue-900/50 whitespace-nowrap"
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
                <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-600 dark:text-slate-300">
                  <Phone className="h-3.5 w-3.5 shrink-0 text-rose-600 dark:text-rose-400" />
                  <span>{activeContacts.length > 1 ? 'Emergencias:' : 'Emergencia:'}</span>
                  {activeContacts.map((contact, idx) => (
                    <span key={contact.id} className="inline-flex items-center gap-1">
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

          <div className="flex flex-wrap items-center gap-2">
            <PWAInstallButton />
            <button
              type="button"
              onClick={() => setAlarmModalOpen(true)}
              title={`Sonido actual: ${getToneLabel(alarmSettings.toneId, alarmSettings.customAudioName)}`}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50/70 px-3 text-xs font-semibold text-blue-700 hover:bg-blue-100/80 dark:border-blue-800/70 dark:bg-blue-950/40 dark:text-blue-300 dark:hover:bg-blue-900/50 whitespace-nowrap"
            >
              {alarmSettings.enabled ? (
                <Bell className="h-3.5 w-3.5" />
              ) : (
                <BellOff className="h-3.5 w-3.5" />
              )}
              <span>{alarmSettings.enabled ? 'Alarma activa' : 'Alarma apagada'}</span>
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
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        {activeNav === 'medicamentos' && (
          <MedicationsView
            profile={activeProfile}
            medications={profileMeds}
            intakeLogs={profileIntakes}
            alarmSettings={alarmSettings}
            onOpenAlarmSettings={() => setAlarmModalOpen(true)}
            onLogIntake={handleLogIntake}
            onRestock={handleRestock}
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
            onAddEvent={handleAddEvent}
            onToggleEvent={handleToggleEvent}
            onDeleteEvent={handleDeleteEvent}
          />
        )}

        {activeNav === 'calculadoras' && <CalculatorsView />}
      </main>

      {/* Mobile Bottom Tab Bar */}
      <nav
        aria-label="Navegación principal móvil"
        className="fixed bottom-0 left-0 right-0 z-30 grid h-16 grid-cols-5 border-t border-slate-200 bg-white/95 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/95 md:hidden"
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
            profileMeds.length > 0 ? handleTestRingingModal : undefined
          }
          onClose={() => setAlarmModalOpen(false)}
        />
      )}

      {ringingAlarm && ringingMeds.length > 0 && (
        <AlarmRingingModal
          profile={activeProfile}
          scheduledTime={ringingAlarm.scheduledTime}
          medications={ringingMeds}
          alarmSettings={alarmSettings}
          activeToneLabel={ringingAlarm.toneLabel}
          isSoundPlaying={alarmSoundPlaying}
          onToggleMute={() => void handleToggleAlarmMute()}
          onTakeSingle={handleAlarmTakeSingle}
          onTakeAll={handleAlarmTakeAll}
          onSnooze={handleAlarmSnooze}
          onDismiss={stopAndClearRinging}
        />
      )}
    </div>
  );
}
