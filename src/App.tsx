import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Calculator,
  CalendarDays,
  ChevronDown,
  ClipboardList,
  Clock,
  Edit3,
  FileDown,
  FolderArchive,
  LayoutDashboard,
  Menu,
  Moon,
  Package,
  Plus,
  Stethoscope,
  Sun,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import { BackupView } from './components/BackupView';
import { CalculatorsView } from './components/CalculatorsView';
import { CalendarView } from './components/CalendarView';
import { ClinicalHistoryView } from './components/ClinicalHistoryView';
import { DashboardView } from './components/DashboardView';
import { DosesView } from './components/DosesView';
import { ExportPdfModal } from './components/ExportPdfModal';
import { ProfileAvatar } from './components/ProfileAvatar';
import { ProfileModal } from './components/ProfileModal';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';
import { StockView } from './components/StockView';
import { TreatmentsView } from './components/TreatmentsView';
import { createInitialStore } from './data/seedData';
import {
  ClinicalRecord,
  DoseStatus,
  MedicalEvent,
  MediControlStore,
  Medication,
  NavSection,
  PatientProfile,
  Treatment,
} from './types/medicontrol';
import {
  addDaysISO,
  formatShortDate,
  generateId,
  getTodayISO,
  loadStore,
  loadTheme,
  saveStore,
  saveTheme,
} from './utils/storage';

const NAV_ITEMS: Array<{
  id: NavSection;
  label: string;
  shortLabel: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    id: 'resumen',
    label: 'Resumen',
    shortLabel: 'Resumen',
    subtitle: 'Vista clínica diaria, agenda de tomas y alertas activas',
    icon: LayoutDashboard,
  },
  {
    id: 'stock',
    label: 'Stock',
    shortLabel: 'Stock',
    subtitle: 'Inventario farmacéutico, mínimos y vencimientos',
    icon: Package,
  },
  {
    id: 'tomas',
    label: 'Tomas',
    shortLabel: 'Tomas',
    subtitle: 'Control diario de dosis, adherencia e historial',
    icon: Clock,
  },
  {
    id: 'tratamientos',
    label: 'Tratamientos',
    shortLabel: 'Esquemas',
    subtitle: 'Esquemas terapéuticos activos y cobertura proyectada',
    icon: ClipboardList,
  },
  {
    id: 'calculadoras',
    label: 'Calculadoras',
    shortLabel: 'Cálculo',
    subtitle: 'Cobertura de stock, dosis mg/kg, IMC y función renal',
    icon: Calculator,
  },
  {
    id: 'historias',
    label: 'Historias Clínicas',
    shortLabel: 'Historia',
    subtitle: 'Evoluciones médicas, estudios, signos vitales y PDF',
    icon: Stethoscope,
  },
  {
    id: 'almanaque',
    label: 'Almanaque',
    shortLabel: 'Agenda',
    subtitle: 'Calendario de turnos, recetas y vencimientos',
    icon: CalendarDays,
  },
  {
    id: 'respaldo',
    label: 'Respaldo JSON',
    shortLabel: 'Respaldo',
    subtitle: 'Copia de seguridad local, exportación e instalación PWA',
    icon: FolderArchive,
  },
];

const LOGO_SRC = '/assets/aistudio/image_dc2ae6f9__1__773ff712.jpg';

const BrandLogo: React.FC<{ size?: 'sm' | 'md' }> = ({ size = 'md' }) => {
  const [imgError, setImgError] = useState(false);
  const boxClass = size === 'sm' ? 'h-7 w-7 rounded-lg' : 'h-9 w-9 rounded-xl';

  if (imgError) {
    return (
      <div
        className={`flex ${boxClass} items-center justify-center bg-slate-900 text-white dark:bg-blue-600 shrink-0`}
      >
        <Activity className="h-4 w-4" />
      </div>
    );
  }

  return (
    <div
      className={`flex ${boxClass} items-center justify-center overflow-hidden bg-white ring-1 ring-slate-200/90 dark:ring-slate-700/80 shrink-0`}
    >
      <img
        src={LOGO_SRC}
        alt="Logo de Pastillerito"
        referrerPolicy="no-referrer"
        onError={() => setImgError(true)}
        className="h-full w-full object-cover scale-[1.45]"
      />
    </div>
  );
};

export default function App() {
  const [store, setStore] = useState<MediControlStore>(() => loadStore());
  const [theme, setTheme] = useState<'light' | 'dark'>(() => loadTheme());
  const [activeNav, setActiveNav] = useState<NavSection>('resumen');
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [profileModalState, setProfileModalState] = useState<{
    open: boolean;
    target: PatientProfile | null;
  }>({ open: false, target: null });
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false);
  const [confirmDeleteProfileId, setConfirmDeleteProfileId] = useState<string | null>(null);
  const [quickAddMedTrigger, setQuickAddMedTrigger] = useState(0);
  const [exportPdfModalOpen, setExportPdfModalOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    saveStore(store);
  }, [store]);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    saveTheme(theme);
  }, [theme]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(t);
  }, [toast]);

  const showToast = (msg: string) => setToast(msg);

  const activeProfile = useMemo(() => {
    return (
      store.profiles.find((p) => p.id === store.activeProfileId) ??
      store.profiles[0]
    );
  }, [store.profiles, store.activeProfileId]);

  const profileMeds = useMemo(
    () => store.medications.filter((m) => m.profileId === activeProfile.id),
    [store.medications, activeProfile.id]
  );

  const profileTreatments = useMemo(
    () => store.treatments.filter((t) => t.profileId === activeProfile.id),
    [store.treatments, activeProfile.id]
  );

  const profileDoses = useMemo(
    () => store.doseLogs.filter((d) => d.profileId === activeProfile.id),
    [store.doseLogs, activeProfile.id]
  );

  const profileRecords = useMemo(
    () => store.clinicalRecords.filter((r) => r.profileId === activeProfile.id),
    [store.clinicalRecords, activeProfile.id]
  );

  const profileEvents = useMemo(
    () => store.medicalEvents.filter((e) => e.profileId === activeProfile.id),
    [store.medicalEvents, activeProfile.id]
  );

  const currentNavMeta =
    NAV_ITEMS.find((n) => n.id === activeNav) ?? NAV_ITEMS[0];

  // Profile handlers
  const handleSelectProfile = (id: string) => {
    setStore((prev) => ({ ...prev, activeProfileId: id }));
    setProfileMenuOpen(false);
  };

  const handleSaveProfile = (profile: PatientProfile) => {
    setStore((prev) => {
      const exists = prev.profiles.some((p) => p.id === profile.id);
      const nextProfiles = exists
        ? prev.profiles.map((p) => (p.id === profile.id ? profile : p))
        : [...prev.profiles, profile];
      return {
        ...prev,
        activeProfileId: profile.id,
        profiles: nextProfiles,
      };
    });
    setProfileModalState({ open: false, target: null });
    showToast(`Perfil "${profile.name}" guardado`);
  };

  const handleDeleteProfile = (id: string) => {
    setStore((prev) => {
      if (prev.profiles.length <= 1) return prev;
      const remaining = prev.profiles.filter((p) => p.id !== id);
      return {
        ...prev,
        activeProfileId:
          prev.activeProfileId === id ? remaining[0].id : prev.activeProfileId,
        profiles: remaining,
        medications: prev.medications.filter((m) => m.profileId !== id),
        treatments: prev.treatments.filter((t) => t.profileId !== id),
        doseLogs: prev.doseLogs.filter((d) => d.profileId !== id),
        clinicalRecords: prev.clinicalRecords.filter((r) => r.profileId !== id),
        medicalEvents: prev.medicalEvents.filter((e) => e.profileId !== id),
      };
    });
    setProfileModalState({ open: false, target: null });
    showToast('Perfil eliminado');
  };

  const buildPickupEvent = (
    profileId: string,
    med: Pick<Medication, 'name' | 'concentration' | 'unitLabel'>,
    quantity: number,
    coverageDays: number
  ): MedicalEvent => {
    const safeDays = Math.max(1, coverageDays);
    const pickupDateISO = addDaysISO(getTodayISO(), safeDays);
    const medTitle = med.concentration
      ? `${med.name} (${med.concentration})`
      : med.name;
    return {
      id: generateId('evt'),
      profileId,
      dateISO: pickupDateISO,
      time: '09:00',
      type: 'Renovación Receta',
      title: `Retirar medicación: ${medTitle}`,
      location: 'Farmacia',
      notes: `Cobertura cargada por ${safeDays} días (${Number(quantity.toFixed(2))} ${med.unitLabel}). Alerta 3 días antes.`,
      completed: false,
      alertDaysBefore: 3,
    };
  };

  // Medication handlers
  const handleAddMedication = (med: Medication, coverageDays?: number) => {
    if (coverageDays && coverageDays > 0) {
      const pickupEvt = buildPickupEvent(
        med.profileId,
        med,
        med.stock,
        coverageDays
      );
      setStore((prev) => ({
        ...prev,
        medications: [med, ...prev.medications],
        medicalEvents: [...prev.medicalEvents, pickupEvt],
      }));
      showToast(
        `${med.name} agregado al stock · Retiro agendado para ${formatShortDate(pickupEvt.dateISO)} (alerta 3d antes)`
      );
      return;
    }
    setStore((prev) => ({ ...prev, medications: [med, ...prev.medications] }));
    showToast(`${med.name} agregado al stock`);
  };

  const handleUpdateMedication = (med: Medication) => {
    setStore((prev) => ({
      ...prev,
      medications: prev.medications.map((m) => (m.id === med.id ? med : m)),
    }));
    showToast(`${med.name} actualizado`);
  };

  const handleDeleteMedication = (id: string) => {
    setStore((prev) => ({
      ...prev,
      medications: prev.medications.filter((m) => m.id !== id),
    }));
    showToast('Medicamento eliminado del inventario');
  };

  const handleAdjustStock = (id: string, delta: number) => {
    setStore((prev) => ({
      ...prev,
      medications: prev.medications.map((m) =>
        m.id === id
          ? {
              ...m,
              stock: Math.max(0, Number((m.stock + delta).toFixed(2))),
              updatedAt: new Date().toISOString(),
            }
          : m
      ),
    }));
  };

  // Dose handler (with auto stock deduction when status === 'tomada')
  const handleLogDose = (
    medicationId: string,
    doseAmount: number,
    scheduledTime: string,
    status: DoseStatus,
    treatmentId?: string,
    notes = ''
  ) => {
    const todayISO = getTodayISO();
    const med = store.medications.find((m) => m.id === medicationId);
    if (!med) return;

    setStore((prev) => {
      // Check if an existing log for the same treatment & time today exists (e.g. changing from omitida -> tomada)
      const existingIdx = treatmentId
        ? prev.doseLogs.findIndex(
            (l) =>
              l.profileId === activeProfile.id &&
              l.dateISO === todayISO &&
              l.treatmentId === treatmentId &&
              l.scheduledTime === scheduledTime
          )
        : -1;

      const prevLog = existingIdx >= 0 ? prev.doseLogs[existingIdx] : null;
      const shouldDeduct =
        status === 'tomada' && (!prevLog || prevLog.status !== 'tomada');

      const nextLog = {
        id: prevLog?.id ?? generateId('dose'),
        profileId: activeProfile.id,
        medicationId,
        treatmentId,
        medicationName: med.name,
        doseAmount,
        unitLabel: med.unitLabel,
        scheduledTime,
        loggedAt: new Date().toISOString(),
        dateISO: todayISO,
        status,
        notes,
      };

      const nextDoseLogs =
        existingIdx >= 0
          ? prev.doseLogs.map((l, i) => (i === existingIdx ? nextLog : l))
          : [nextLog, ...prev.doseLogs];

      const nextMeds = shouldDeduct
        ? prev.medications.map((m) =>
            m.id === medicationId
              ? {
                  ...m,
                  stock: Math.max(0, Number((m.stock - doseAmount).toFixed(2))),
                  updatedAt: new Date().toISOString(),
                }
              : m
          )
        : prev.medications;

      return {
        ...prev,
        doseLogs: nextDoseLogs,
        medications: nextMeds,
      };
    });

    showToast(
      status === 'tomada'
        ? `Toma de ${med.name} registrada · Stock actualizado`
        : `Toma marcada como ${status}`
    );
  };

  const handleLogCustomDose = (
    medicationName: string,
    doseAmount: number,
    unitLabel: string,
    scheduledTime: string,
    notes = ''
  ) => {
    const cleanName = medicationName.trim();
    if (!cleanName) return;
    const todayISO = getTodayISO();

    const nextLog = {
      id: generateId('dose'),
      profileId: activeProfile.id,
      medicationId: '',
      medicationName: cleanName,
      doseAmount,
      unitLabel: unitLabel.trim() || 'u.',
      scheduledTime,
      loggedAt: new Date().toISOString(),
      dateISO: todayISO,
      status: 'tomada' as DoseStatus,
      notes,
    };

    setStore((prev) => ({
      ...prev,
      doseLogs: [nextLog, ...prev.doseLogs],
    }));

    showToast(`Toma de ${cleanName} registrada (fuera de stock)`);
  };

  const handleDeleteDoseLog = (id: string) => {
    setStore((prev) => ({
      ...prev,
      doseLogs: prev.doseLogs.filter((d) => d.id !== id),
    }));
  };

  // Treatments handlers
  const handleAddTreatment = (t: Treatment) => {
    setStore((prev) => ({ ...prev, treatments: [t, ...prev.treatments] }));
    showToast('Tratamiento creado');
  };

  const handleUpdateTreatment = (t: Treatment) => {
    setStore((prev) => ({
      ...prev,
      treatments: prev.treatments.map((item) => (item.id === t.id ? t : item)),
    }));
  };

  const handleDeleteTreatment = (id: string) => {
    setStore((prev) => ({
      ...prev,
      treatments: prev.treatments.filter((item) => item.id !== id),
    }));
    showToast('Tratamiento eliminado');
  };

  // Clinical records handlers
  const handleAddRecord = (r: ClinicalRecord) => {
    setStore((prev) => ({
      ...prev,
      clinicalRecords: [r, ...prev.clinicalRecords],
    }));
    showToast('Entrada clínica guardada');
  };

  const handleUpdateRecord = (r: ClinicalRecord) => {
    setStore((prev) => ({
      ...prev,
      clinicalRecords: prev.clinicalRecords.map((item) =>
        item.id === r.id ? r : item
      ),
    }));
    showToast('Entrada clínica actualizada');
  };

  const handleDeleteRecord = (id: string) => {
    setStore((prev) => ({
      ...prev,
      clinicalRecords: prev.clinicalRecords.filter((item) => item.id !== id),
    }));
  };

  // Calendar events handlers
  const handleAddEvent = (evt: MedicalEvent) => {
    setStore((prev) => ({
      ...prev,
      medicalEvents: [...prev.medicalEvents, evt],
    }));
    showToast('Evento agendado en el almanaque');
  };

  const handleToggleEvent = (id: string) => {
    setStore((prev) => ({
      ...prev,
      medicalEvents: prev.medicalEvents.map((e) =>
        e.id === id ? { ...e, completed: !e.completed } : e
      ),
    }));
  };

  const handleDeleteEvent = (id: string) => {
    setStore((prev) => ({
      ...prev,
      medicalEvents: prev.medicalEvents.filter((e) => e.id !== id),
    }));
  };

  const handleExportPDF = () => {
    setExportPdfModalOpen(true);
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900 dark:bg-[#090D16] dark:text-slate-100">
      {/* Desktop Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[264px] flex-col border-r border-slate-200/80 bg-white dark:border-slate-800/80 dark:bg-slate-900 lg:flex">
        {/* Brand */}
        <div className="flex h-16 items-center gap-3 border-b border-slate-100 px-6 dark:border-slate-800">
          <BrandLogo size="md" />
          <span className="text-base font-extrabold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap">
            Pastillerito
          </span>
        </div>

        {/* Profile Selector */}
        <div className="relative border-b border-slate-100 p-4 dark:border-slate-800">
          <button
            type="button"
            onClick={() => setProfileMenuOpen((v) => !v)}
            className="flex w-full min-h-[48px] items-center justify-between gap-3 rounded-xl border border-slate-200/90 bg-slate-50/70 px-3 py-2 text-left transition-colors hover:bg-slate-100/80 dark:border-slate-800 dark:bg-slate-950/60 dark:hover:bg-slate-800"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <ProfileAvatar
                name={activeProfile.name}
                avatarColor={activeProfile.avatarColor}
                avatarEmoji={activeProfile.avatarEmoji}
                size="md"
              />
              <div className="min-w-0">
                <div className="truncate text-xs font-bold text-slate-900 dark:text-slate-100">
                  {activeProfile.name}
                </div>
                <div className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                  {activeProfile.relation}
                </div>
              </div>
            </div>
            <ChevronDown className="h-4 w-4 text-slate-400 shrink-0" />
          </button>

          {profileMenuOpen && (
            <div className="absolute left-4 right-4 top-[72px] z-40 rounded-2xl border border-slate-200 bg-white p-2 shadow-xl dark:border-slate-700 dark:bg-slate-900">
              <div className="max-h-60 space-y-1 overflow-y-auto">
                {store.profiles.map((p) => {
                  const selected = p.id === activeProfile.id;
                  const confirmingDelete = confirmDeleteProfileId === p.id;
                  return (
                    <div
                      key={p.id}
                      className={`rounded-xl px-2 py-1.5 transition-colors ${
                        selected
                          ? 'bg-blue-50 dark:bg-blue-950/50'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/70'
                      }`}
                    >
                      {confirmingDelete ? (
                        <div className="flex items-center justify-between gap-2 px-1 py-0.5">
                          <span className="truncate text-xs font-semibold text-rose-700 dark:text-rose-400">
                            ¿Eliminar {p.name}?
                          </span>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteProfileId(null)}
                              className="rounded-lg px-2 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-200/70 dark:text-slate-300 dark:hover:bg-slate-700"
                            >
                              No
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                handleDeleteProfile(p.id);
                                setConfirmDeleteProfileId(null);
                              }}
                              className="rounded-lg bg-rose-600 px-2 py-1 text-[11px] font-semibold text-white hover:bg-rose-700"
                            >
                              Sí
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-center justify-between gap-1">
                          <button
                            type="button"
                            onClick={() => handleSelectProfile(p.id)}
                            className={`flex min-w-0 flex-1 items-center gap-2 px-1.5 py-1 text-left text-xs ${
                              selected
                                ? 'font-semibold text-blue-700 dark:text-blue-300'
                                : 'text-slate-700 dark:text-slate-300'
                            }`}
                          >
                            <ProfileAvatar
                              name={p.name}
                              avatarColor={p.avatarColor}
                              avatarEmoji={p.avatarEmoji}
                              size="sm"
                            />
                            <span className="truncate">{p.name}</span>
                          </button>
                          <div className="flex items-center gap-0.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                setProfileMenuOpen(false);
                                setConfirmDeleteProfileId(null);
                                setProfileModalState({ open: true, target: p });
                              }}
                              aria-label={`Editar perfil ${p.name}`}
                              className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-white hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                            </button>
                            {store.profiles.length > 1 && (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteProfileId(p.id)}
                                aria-label={`Eliminar perfil ${p.name}`}
                                className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 dark:hover:text-rose-400"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
              <div className="mt-2 border-t border-slate-100 pt-2 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => {
                    setProfileMenuOpen(false);
                    setConfirmDeleteProfileId(null);
                    setProfileModalState({ open: true, target: null });
                  }}
                  className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-blue-600 hover:bg-blue-50 dark:text-blue-400 dark:hover:bg-blue-950/40"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  Agregar nuevo perfil
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Navigation */}
        <nav aria-label="Navegación principal" className="flex-1 space-y-1 overflow-y-auto p-3">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeNav === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveNav(item.id)}
                className={`flex w-full min-h-[42px] items-center gap-3 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-slate-900 text-white dark:bg-blue-600'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/70 dark:hover:text-slate-100'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Bottom Utility Actions */}
        <div className="space-y-2 border-t border-slate-100 p-4 dark:border-slate-800">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
              className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              {theme === 'light' ? (
                <>
                  <Moon className="h-3.5 w-3.5" />
                  Modo oscuro
                </>
              ) : (
                <>
                  <Sun className="h-3.5 w-3.5" />
                  Modo claro
                </>
              )}
            </button>
          </div>
          <div className="flex justify-center">
            <PWAInstallButton />
          </div>
          <p className="pt-1 text-center text-[11px] font-medium text-slate-400 dark:text-slate-500">
            Realizado por <span className="text-slate-600 dark:text-slate-300">Luis Godoy</span>
          </p>
        </div>
      </aside>

      {/* Mobile Compact Header (< lg) */}
      <header className="sticky top-0 z-30 flex h-12 items-center justify-between border-b border-slate-200/80 bg-white/90 px-4 backdrop-blur-md dark:border-slate-800/80 dark:bg-slate-900/90 lg:hidden">
        <div className="flex items-center min-w-0">
          <span className="text-sm font-extrabold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap">
            Pastillerito
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setMobileMoreOpen(true)}
            className="inline-flex min-h-[36px] items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          >
            <ProfileAvatar
              name={activeProfile.name}
              avatarColor={activeProfile.avatarColor}
              avatarEmoji={activeProfile.avatarEmoji}
              size="xs"
            />
            <span className="max-w-[110px] truncate">{activeProfile.name}</span>
          </button>

          <button
            type="button"
            onClick={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
            aria-label="Cambiar tema"
            className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            {theme === 'light' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
          </button>
        </div>
      </header>

      {/* Main Content Area */}
      <div className="lg:pl-[264px]">
        {/* Desktop Top Bar */}
        <header className="sticky top-0 z-20 hidden h-16 items-center justify-between gap-8 border-b border-slate-200/80 bg-[#F8FAFC]/85 px-8 backdrop-blur-md dark:border-slate-800/80 dark:bg-[#090D16]/85 lg:flex">
          <div className="min-w-0">
            <h1 className="text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 truncate">
              {currentNavMeta.label}
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
              {activeProfile.name} · {currentNavMeta.subtitle}
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={handleExportPDF}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap"
            >
              <FileDown className="h-4 w-4" />
              Exportar PDF
            </button>
          </div>
        </header>

        {/* Viewport Workspace */}
        <main className="mx-auto max-w-[1200px] px-4 pb-24 pt-6 sm:px-6 lg:px-8 lg:pb-12 lg:pt-8">
          {/* Mobile Section Title */}
          <div className="mb-5 lg:hidden">
            <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              {currentNavMeta.label}
            </h1>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              {currentNavMeta.subtitle}
            </p>
          </div>

          {activeNav === 'resumen' && (
            <DashboardView
              profile={activeProfile}
              medications={profileMeds}
              treatments={profileTreatments}
              doseLogs={profileDoses}
              clinicalRecords={profileRecords}
              medicalEvents={profileEvents}
              onLogDose={handleLogDose}
              onNavigate={setActiveNav}
              onEditProfile={() =>
                setProfileModalState({ open: true, target: activeProfile })
              }
              onExportPDF={handleExportPDF}
              onQuickAddMedication={() => {
                setActiveNav('stock');
                setQuickAddMedTrigger((n) => n + 1);
              }}
            />
          )}

          {activeNav === 'stock' && (
            <StockView
              profileId={activeProfile.id}
              medications={profileMeds}
              treatments={profileTreatments}
              openAddTrigger={quickAddMedTrigger}
              onAddMedication={handleAddMedication}
              onUpdateMedication={handleUpdateMedication}
              onDeleteMedication={handleDeleteMedication}
              onAdjustStock={handleAdjustStock}
            />
          )}

          {activeNav === 'tomas' && (
            <DosesView
              medications={profileMeds}
              treatments={profileTreatments}
              doseLogs={profileDoses}
              onLogDose={handleLogDose}
              onLogCustomDose={handleLogCustomDose}
              onDeleteDoseLog={handleDeleteDoseLog}
            />
          )}

          {activeNav === 'tratamientos' && (
            <TreatmentsView
              profileId={activeProfile.id}
              medications={profileMeds}
              treatments={profileTreatments}
              onAddTreatment={handleAddTreatment}
              onUpdateTreatment={handleUpdateTreatment}
              onDeleteTreatment={handleDeleteTreatment}
            />
          )}

          {activeNav === 'calculadoras' && (
            <CalculatorsView
              profile={activeProfile}
              medications={profileMeds}
              treatments={profileTreatments}
              onSaveToStock={(medId, quantity, coverageDays) => {
                const med = profileMeds.find((m) => m.id === medId);
                if (!med || quantity <= 0) return;
                const pickupEvt =
                  coverageDays > 0
                    ? buildPickupEvent(activeProfile.id, med, quantity, coverageDays)
                    : null;

                setStore((prev) => {
                  const nextMeds = prev.medications.map((m) =>
                    m.id === medId
                      ? {
                          ...m,
                          stock: Math.max(0, Number((m.stock + quantity).toFixed(2))),
                          updatedAt: new Date().toISOString(),
                        }
                      : m
                  );
                  if (!pickupEvt) {
                    return { ...prev, medications: nextMeds };
                  }
                  const withoutDuplicate = prev.medicalEvents.filter(
                    (e) =>
                      !(
                        e.profileId === activeProfile.id &&
                        !e.completed &&
                        e.dateISO === pickupEvt.dateISO &&
                        e.title === pickupEvt.title
                      )
                  );
                  return {
                    ...prev,
                    medications: nextMeds,
                    medicalEvents: [...withoutDuplicate, pickupEvt],
                  };
                });

                showToast(
                  pickupEvt
                    ? `+${Number(quantity.toFixed(2))} ${med.unitLabel} en ${med.name} · Retiro agendado el ${formatShortDate(pickupEvt.dateISO)} (alerta 3d antes)`
                    : `+${Number(quantity.toFixed(2))} ${med.unitLabel} guardadas en el stock de ${med.name}`
                );
              }}
              onSaveAllToStock={(existingItems, newMedications, coverageDays) => {
                const totalSaved = existingItems.length + newMedications.length;
                if (totalSaved === 0) return;

                const qtyById = new Map(
                  existingItems.map((item) => [item.medicationId, item.quantity])
                );
                const newPickupEvents: MedicalEvent[] = [];

                if (coverageDays > 0) {
                  existingItems.forEach((item) => {
                    const med = profileMeds.find((m) => m.id === item.medicationId);
                    if (med) {
                      newPickupEvents.push(
                        buildPickupEvent(
                          activeProfile.id,
                          med,
                          item.quantity,
                          coverageDays
                        )
                      );
                    }
                  });
                  newMedications.forEach((med) => {
                    newPickupEvents.push(
                      buildPickupEvent(med.profileId, med, med.stock, coverageDays)
                    );
                  });
                }

                setStore((prev) => {
                  const updatedMeds = prev.medications.map((m) => {
                    const addQty = qtyById.get(m.id);
                    if (!addQty) return m;
                    return {
                      ...m,
                      stock: Math.max(0, Number((m.stock + addQty).toFixed(2))),
                      updatedAt: new Date().toISOString(),
                    };
                  });

                  const nextMeds =
                    newMedications.length > 0
                      ? [...newMedications, ...updatedMeds]
                      : updatedMeds;

                  if (newPickupEvents.length === 0) {
                    return { ...prev, medications: nextMeds };
                  }

                  const filteredEvents = prev.medicalEvents.filter(
                    (existing) =>
                      !newPickupEvents.some(
                        (np) =>
                          existing.profileId === np.profileId &&
                          !existing.completed &&
                          existing.dateISO === np.dateISO &&
                          existing.title === np.title
                      )
                  );

                  return {
                    ...prev,
                    medications: nextMeds,
                    medicalEvents: [...filteredEvents, ...newPickupEvents],
                  };
                });

                const firstDate = newPickupEvents[0]?.dateISO;
                showToast(
                  firstDate
                    ? `${totalSaved} medicamento(s) guardados en stock · Retiros agendados el ${formatShortDate(firstDate)} (alerta 3d antes)`
                    : `${totalSaved} medicamento(s) guardados en stock`
                );
              }}
              onAddMedication={handleAddMedication}
            />
          )}

          {activeNav === 'historias' && (
            <ClinicalHistoryView
              profileId={activeProfile.id}
              records={profileRecords}
              onAddRecord={handleAddRecord}
              onUpdateRecord={handleUpdateRecord}
              onDeleteRecord={handleDeleteRecord}
              onExportPDF={handleExportPDF}
            />
          )}

          {activeNav === 'almanaque' && (
            <CalendarView
              profileId={activeProfile.id}
              events={profileEvents}
              medications={profileMeds}
              onAddEvent={handleAddEvent}
              onToggleEvent={handleToggleEvent}
              onDeleteEvent={handleDeleteEvent}
            />
          )}

          {activeNav === 'respaldo' && (
            <BackupView
              store={store}
              onRestoreStore={(next) => setStore(next)}
              onResetToSeed={() => setStore(createInitialStore())}
            />
          )}

          <footer className="mt-10 border-t border-slate-200/70 pt-5 text-center text-xs text-slate-400 dark:border-slate-800/70 dark:text-slate-500">
            Pastillerito · Realizado por{' '}
            <span className="font-semibold text-slate-600 dark:text-slate-300">
              Luis Godoy
            </span>
          </footer>
        </main>
      </div>

      {/* Mobile Fixed Bottom Tab Bar (< lg) */}
      <nav
        aria-label="Navegación móvil"
        className="fixed bottom-0 left-0 right-0 z-30 grid h-14 grid-cols-5 items-center border-t border-slate-200/90 bg-white/95 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/95 lg:hidden"
      >
        {(
          [
            { id: 'resumen', label: 'Resumen', icon: LayoutDashboard },
            { id: 'stock', label: 'Stock', icon: Package },
            { id: 'tomas', label: 'Tomas', icon: Clock },
            { id: 'almanaque', label: 'Agenda', icon: CalendarDays },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeNav === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setActiveNav(tab.id);
                setMobileMoreOpen(false);
              }}
              className={`flex h-full flex-col items-center justify-center gap-0.5 text-[10px] font-semibold transition-colors ${
                active
                  ? 'text-blue-600 dark:text-blue-400'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Icon className="h-5 w-5" />
              <span>{tab.label}</span>
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => setMobileMoreOpen(true)}
          className={`flex h-full flex-col items-center justify-center gap-0.5 text-[10px] font-semibold transition-colors ${
            ['tratamientos', 'calculadoras', 'historias', 'respaldo'].includes(
              activeNav
            )
              ? 'text-blue-600 dark:text-blue-400'
              : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          <Menu className="h-5 w-5" />
          <span>Más</span>
        </button>
      </nav>

      {/* Mobile Bottom Sheet ("Más" & Multi-Profile Switcher) */}
      {mobileMoreOpen && (
        <div className="fixed inset-0 z-50 flex items-end bg-slate-950/60 backdrop-blur-sm lg:hidden">
          <div className="max-h-[85vh] w-full overflow-y-auto rounded-t-3xl border-t border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900">
            <div className="mx-auto mb-4 h-1.5 w-10 rounded-full bg-slate-300 dark:bg-slate-700" />
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Módulos y Perfiles
              </h2>
              <button
                type="button"
                onClick={() => setMobileMoreOpen(false)}
                aria-label="Cerrar menú"
                className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Mobile Profile Switcher */}
            <div className="mt-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  Perfiles ({store.profiles.length})
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMoreOpen(false);
                    setConfirmDeleteProfileId(null);
                    setProfileModalState({ open: true, target: null });
                  }}
                  className="inline-flex min-h-[36px] items-center gap-1 text-xs font-semibold text-blue-600 dark:text-blue-400"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Nuevo perfil
                </button>
              </div>
              <div className="mt-2 divide-y divide-slate-100 rounded-2xl border border-slate-200/90 dark:divide-slate-800 dark:border-slate-800">
                {store.profiles.map((p) => {
                  const selected = p.id === activeProfile.id;
                  const confirmingDelete = confirmDeleteProfileId === p.id;
                  return (
                    <div
                      key={p.id}
                      className={`px-3 py-2 transition-colors first:rounded-t-2xl last:rounded-b-2xl ${
                        selected
                          ? 'bg-blue-50/80 dark:bg-blue-950/35'
                          : 'bg-white dark:bg-slate-900'
                      }`}
                    >
                      {confirmingDelete ? (
                        <div className="flex min-h-[40px] items-center justify-between gap-2">
                          <span className="truncate text-xs font-semibold text-rose-700 dark:text-rose-400">
                            ¿Eliminar a {p.name}?
                          </span>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteProfileId(null)}
                              className="min-h-[36px] rounded-lg border border-slate-200 px-3 py-1 text-xs font-medium text-slate-600 dark:border-slate-700 dark:text-slate-300"
                            >
                              Cancelar
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                handleDeleteProfile(p.id);
                                setConfirmDeleteProfileId(null);
                              }}
                              className="min-h-[36px] rounded-lg bg-rose-600 px-3 py-1 text-xs font-semibold text-white hover:bg-rose-700"
                            >
                              Eliminar
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => handleSelectProfile(p.id)}
                            className="flex min-h-[40px] min-w-0 flex-1 items-center gap-2.5 text-left"
                          >
                            <ProfileAvatar
                              name={p.name}
                              avatarColor={p.avatarColor}
                              avatarEmoji={p.avatarEmoji}
                              size="sm"
                            />
                            <div className="min-w-0">
                              <div
                                className={`truncate text-xs ${
                                  selected
                                    ? 'font-bold text-blue-700 dark:text-blue-300'
                                    : 'font-semibold text-slate-800 dark:text-slate-200'
                                }`}
                              >
                                {p.name}
                              </div>
                              <div className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                                {p.relation}
                                {selected ? ' · Activo' : ''}
                              </div>
                            </div>
                          </button>

                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                setMobileMoreOpen(false);
                                setConfirmDeleteProfileId(null);
                                setProfileModalState({ open: true, target: p });
                              }}
                              aria-label={`Editar perfil ${p.name}`}
                              className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
                            >
                              <Edit3 className="h-4 w-4" />
                            </button>
                            {store.profiles.length > 1 && (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteProfileId(p.id)}
                                aria-label={`Eliminar perfil ${p.name}`}
                                className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 dark:hover:text-rose-400"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Extra Modules */}
            <div className="mt-5 grid grid-cols-2 gap-2.5">
              {NAV_ITEMS.filter((n) =>
                ['tratamientos', 'calculadoras', 'historias', 'respaldo'].includes(n.id)
              ).map((item) => {
                const Icon = item.icon;
                const active = activeNav === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveNav(item.id);
                      setMobileMoreOpen(false);
                    }}
                    className={`flex min-h-[52px] items-center gap-2.5 rounded-xl border px-3.5 py-3 text-left text-xs font-semibold transition-colors ${
                      active
                        ? 'border-blue-600 bg-blue-50 text-blue-700 dark:border-blue-500 dark:bg-blue-950/40 dark:text-blue-300'
                        : 'border-slate-200 text-slate-800 dark:border-slate-800 dark:text-slate-200'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
              <button
                type="button"
                onClick={() => {
                  setMobileMoreOpen(false);
                  handleExportPDF();
                }}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white dark:bg-blue-600"
              >
                <FileDown className="h-4 w-4" />
                Exportar ficha PDF
              </button>
              <PWAInstallButton compact />
            </div>

            <p className="mt-4 text-center text-[11px] font-medium text-slate-400 dark:text-slate-500">
              Realizado por <span className="text-slate-600 dark:text-slate-300">Luis Godoy</span>
            </p>
          </div>
        </div>
      )}

      {/* Profile Modal */}
      {profileModalState.open && (
        <ProfileModal
          profile={profileModalState.target}
          canDelete={store.profiles.length > 1}
          onSave={handleSaveProfile}
          onDelete={handleDeleteProfile}
          onClose={() => setProfileModalState({ open: false, target: null })}
        />
      )}

      {/* Export PDF & Email Modal */}
      {exportPdfModalOpen && (
        <ExportPdfModal
          profile={activeProfile}
          medications={profileMeds}
          treatments={profileTreatments}
          records={profileRecords}
          onClose={() => setExportPdfModalOpen(false)}
          onNotified={showToast}
        />
      )}

      {/* Toast & Offline Indicator */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 right-4 z-50 rounded-xl border border-slate-800 bg-slate-900 px-4 py-2.5 text-xs font-medium text-white shadow-xl dark:border-slate-700 lg:bottom-6 lg:right-6"
        >
          {toast}
        </div>
      )}
      <OfflineIndicator />
    </div>
  );
}
