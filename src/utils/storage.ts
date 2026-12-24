import {
  AlarmSettings,
  AppDataState,
  EmergencyContact,
  Medication,
  MedicationBatch,
  MedicationBatchEvent,
  PatientPathology,
  PendingMissedDoseAlert,
  Profile,
  SnoozedAlarmItem,
} from '../types';

const STORAGE_KEY = 'pastillerito_state_v1';
const THEME_KEY = 'pastillerito_theme_v1';
const ALARM_SETTINGS_KEY = 'pastillerito_alarm_settings_v1';
const ALARM_FIRED_KEY = 'pastillerito_alarm_fired_v1';
const ALARM_SNOOZED_KEY = 'pastillerito_alarm_snoozed_v1';
const CAREGIVER_PENDING_KEY = 'pastillerito_caregiver_pending_v1';

export const DEFAULT_ALARM_SETTINGS: AlarmSettings = {
  enabled: true,
  toneId: 'melodia_suave',
  volume: 1.25,
  snoozeMinutes: 10,
  useNotifications: false,
  caregiverAlertEnabled: true,
  caregiverDelayMinutes: 10,
};

export function getProfileEmergencyContacts(
  profile: Pick<Profile, 'emergencyContacts' | 'emergencyContactName' | 'emergencyContactPhone'>
): EmergencyContact[] {
  if (Array.isArray(profile.emergencyContacts) && profile.emergencyContacts.length > 0) {
    return profile.emergencyContacts.filter((c) => c.name.trim() || c.phone.trim());
  }
  if (profile.emergencyContactName?.trim() || profile.emergencyContactPhone?.trim()) {
    return [
      {
        id: 'ec_primary',
        name: profile.emergencyContactName?.trim() || '',
        phone: profile.emergencyContactPhone?.trim() || '',
      },
    ];
  }
  return [];
}

export function getProfilePathologies(
  profile: Pick<Profile, 'pathologies'>
): PatientPathology[] {
  if (!Array.isArray(profile.pathologies)) return [];
  return profile.pathologies.filter((p) => p.name.trim() || p.diagnosedDate.trim());
}

export function formatMedicationTitle(med: {name: string; dosage?: string}): string {
  const name = med.name.trim();
  const dosage = (med.dosage || '').trim();
  if (!dosage) return name;
  const normalizedName = name.toLowerCase().replace(/\s+/g, ' ');
  const normalizedDosage = dosage.toLowerCase().replace(/\s+/g, ' ');
  if (normalizedName.includes(normalizedDosage)) {
    return name;
  }
  return `${name} ${dosage}`;
}

export function sortBatchesFEFO(batches: MedicationBatch[]): MedicationBatch[] {
  return [...batches].sort((a, b) => {
    const aActive = a.remainingQuantity > 0;
    const bActive = b.remainingQuantity > 0;
    if (aActive !== bActive) return aActive ? -1 : 1;

    const aExp = a.expirationDate.trim();
    const bExp = b.expirationDate.trim();
    if (aExp && bExp && aExp !== bExp) return aExp.localeCompare(bExp);
    if (aExp && !bExp) return -1;
    if (!aExp && bExp) return 1;
    return a.addedAt.localeCompare(b.addedAt);
  });
}

export type BatchExpirationStatus = 'expired' | 'expiring_soon' | 'ok' | 'none';

export function getBatchExpirationStatus(
  expirationDate: string,
  todayIso = getTodayIsoDate()
): BatchExpirationStatus {
  const trimmed = expirationDate.trim();
  if (!trimmed) return 'none';
  if (trimmed < todayIso) return 'expired';
  const todayMs = new Date(`${todayIso}T00:00:00`).getTime();
  const expMs = new Date(`${trimmed}T00:00:00`).getTime();
  if (Number.isNaN(todayMs) || Number.isNaN(expMs)) return 'none';
  const diffDays = Math.ceil((expMs - todayMs) / (1000 * 60 * 60 * 24));
  if (diffDays <= 30) return 'expiring_soon';
  return 'ok';
}

export function consumeFromBatches(
  batches: MedicationBatch[],
  amount: number,
  occurredAt = new Date().toISOString()
): {
  nextBatches: MedicationBatch[];
  consumedEvents: MedicationBatchEvent[];
} {
  let remainingToTake = amount;
  const ordered = sortBatchesFEFO(batches);
  const consumedEvents: MedicationBatchEvent[] = [];

  const updatedMap = new Map<string, MedicationBatch>();
  for (const batch of ordered) {
    if (remainingToTake <= 0 || batch.remainingQuantity <= 0) {
      updatedMap.set(batch.id, batch);
      continue;
    }
    const takeFromThis = Number(Math.min(batch.remainingQuantity, remainingToTake).toFixed(2));
    const nextQty = Number((batch.remainingQuantity - takeFromThis).toFixed(2));
    remainingToTake = Number((remainingToTake - takeFromThis).toFixed(2));
    updatedMap.set(batch.id, {
      ...batch,
      remainingQuantity: nextQty,
    });
    consumedEvents.push({
      id: createId('lotev'),
      batchId: batch.id,
      lotNumber: batch.lotNumber || 'Sin lote',
      expirationDate: batch.expirationDate || '',
      type: 'consumo',
      quantityDelta: -takeFromThis,
      resultingQuantity: nextQty,
      occurredAt,
      notes: 'Toma registrada',
    });
  }

  return {
    nextBatches: batches.map((b) => updatedMap.get(b.id) ?? b),
    consumedEvents,
  };
}

export function createId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export function getTodayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function shiftIsoDate(isoDate: string, deltaDays: number): string {
  const match = isoDate.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return isoDate;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]) + deltaDays);
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function diffIsoDays(targetIso: string, fromIso = getTodayIsoDate()): number {
  const a = targetIso.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const b = fromIso.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!a || !b) return 0;
  const targetMs = new Date(Number(a[1]), Number(a[2]) - 1, Number(a[3])).getTime();
  const fromMs = new Date(Number(b[1]), Number(b[2]) - 1, Number(b[3])).getTime();
  return Math.round((targetMs - fromMs) / (1000 * 60 * 60 * 24));
}

export function createInitialData(): AppDataState {
  const today = getTodayIsoDate();
  const p1 = 'prof_principal';
  const p2 = 'prof_familiar';

  return {
    activeProfileId: p1,
    profiles: [
      {
        id: p1,
        name: 'Elena Morales',
        relationship: 'Titular',
        birthDate: '1978-05-14',
        bloodType: 'O+',
        allergies: 'Penicilina',
        notes: 'Control hipertensión y perfil lipídico semestral.',
        accentColor: '#2563EB',
        avatarUrl: '/avatars/pill_3.png',
        emergencyContactName: 'Carlos Morales (Esposo)',
        emergencyContactPhone: '+54 9 11 4555-0192',
        emergencyContacts: [
          {id: 'ec_1', name: 'Carlos Morales (Esposo)', phone: '+54 9 11 4555-0192'},
          {id: 'ec_2', name: 'Guardia Clínica Norte', phone: '0800-555-0911'},
        ],
        healthInsurance: 'OSDE 210',
        healthInsuranceNumber: '3104-8821-04',
        pathologies: [
          {id: 'pat_1', name: 'Hipertensión arterial', diagnosedDate: '2021-03-15'},
        ],
      },
      {
        id: p2,
        name: 'Mateo Morales',
        relationship: 'Hijo',
        birthDate: '2014-09-22',
        bloodType: 'A+',
        allergies: 'Ninguna conocida',
        notes: 'Control pediátrico anual.',
        accentColor: '#059669',
        avatarUrl: '/avatars/pill_1.png',
        emergencyContactName: 'Elena Morales (Madre)',
        emergencyContactPhone: '+54 9 11 4555-0148',
        emergencyContacts: [
          {id: 'ec_3', name: 'Elena Morales (Madre)', phone: '+54 9 11 4555-0148'},
        ],
        healthInsurance: 'OSDE 210',
        healthInsuranceNumber: '3104-8821-05',
      },
    ],
    medications: [
      {
        id: 'med_losartan',
        profileId: p1,
        name: 'Losartán 50 mg',
        genericName: 'Losartán potásico',
        presentation: 'Comprimidos recubiertos',
        dosage: '50 mg',
        stock: 24,
        minStock: 10,
        unit: 'comp.',
        dosePerIntake: 1,
        scheduleTimes: ['08:00', '20:00'],
        notes: 'Tomar con agua, con o sin alimentos.',
        updatedAt: new Date().toISOString(),
      },
      {
        id: 'med_atorvastatina',
        profileId: p1,
        name: 'Atorvastatina 20 mg',
        genericName: 'Atorvastatina cálcica',
        presentation: 'Comprimidos',
        dosage: '20 mg',
        stock: 6,
        minStock: 8,
        unit: 'comp.',
        dosePerIntake: 1,
        scheduleTimes: ['21:30'],
        notes: 'Preferentemente por la noche.',
        updatedAt: new Date().toISOString(),
      },
      {
        id: 'med_vitd',
        profileId: p1,
        name: 'Vitamina D3 2000 UI',
        genericName: 'Colecalciferol',
        presentation: 'Cápsulas blandas',
        dosage: '2000 UI',
        stock: 42,
        minStock: 10,
        unit: 'cáps.',
        dosePerIntake: 1,
        scheduleTimes: ['13:00'],
        notes: 'Junto con el almuerzo.',
        updatedAt: new Date().toISOString(),
      },
      {
        id: 'med_amoxi_susp',
        profileId: p2,
        name: 'Salbutamol Aerosol',
        genericName: 'Salbutamol',
        presentation: 'Inhalador 100 mcg/dosis',
        dosage: '100 mcg',
        stock: 140,
        minStock: 30,
        unit: 'puffs',
        dosePerIntake: 2,
        scheduleTimes: ['08:00'],
        notes: 'Solo ante indicación médica o control de esfuerzo.',
        updatedAt: new Date().toISOString(),
      },
    ],
    intakeLogs: [
      {
        id: 'log_1',
        profileId: p1,
        medicationId: 'med_losartan',
        medicationName: 'Losartán 50 mg',
        doseTaken: 1,
        unit: 'comp.',
        takenAt: new Date(Date.now() - 1000 * 60 * 60 * 4).toISOString(),
        notes: 'Toma matinal regular',
      },
    ],
    treatments: [
      {
        id: 'trt_hta',
        profileId: p1,
        name: 'Control Antihipertensivo',
        condition: 'Hipertensión arterial estadio I',
        prescriber: 'Dra. Sofía Méndez (Cardiología)',
        startDate: '2026-01-15',
        endDate: '2026-12-31',
        status: 'activo',
        medicationIds: ['med_losartan', 'med_atorvastatina'],
        instructions: 'Control de presión arterial 3 veces por semana y laboratorio semestral.',
      },
    ],
    clinicalEntries: [
      {
        id: 'clin_1',
        profileId: p1,
        date: '2026-11-28',
        type: 'estudio',
        title: 'Perfil Lipídico y Glucemia en Ayunas',
        specialty: 'Laboratorio Bioquímico',
        doctor: 'Dr. Carlos Benítez',
        institution: 'Centro Diagnóstico Norte',
        studyReference: 'Protocolo #LB-2026-8841',
        summary:
          'Colesterol total 184 mg/dL, LDL 104 mg/dL, HDL 54 mg/dL, Glucemia 91 mg/dL. Valores dentro de rango objetivo.',
        attachments: [],
        createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 18).toISOString(),
        updatedAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 18).toISOString(),
      },
      {
        id: 'clin_2',
        profileId: p1,
        date: '2026-12-05',
        type: 'consulta',
        title: 'Control Cardiológico Semestral',
        specialty: 'Cardiología',
        doctor: 'Dra. Sofía Méndez',
        institution: 'Instituto Cardiovascular del Sur',
        studyReference: 'ECG Basal + Presurometría',
        summary:
          'PA en consultorio 122/78 mmHg. Ritmo sinusal normal sin alteraciones del ST. Continuar esquema actual y reponer Atorvastatina.',
        attachments: [],
        createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 10).toISOString(),
        updatedAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 10).toISOString(),
      },
    ],
    calendarEvents: [
      {
        id: 'cal_1',
        profileId: p1,
        date: today,
        time: '18:30',
        title: 'Renovar receta de Atorvastatina 20 mg',
        category: 'renovacion',
        location: 'Portal Paciente / Farmacia Central',
        notes: 'Quedan menos de 8 comprimidos en stock.',
        completed: false,
      },
      {
        id: 'cal_2',
        profileId: p1,
        date: '2026-12-22',
        time: '09:30',
        title: 'Ecocardiograma Doppler de Control',
        category: 'estudio',
        location: 'Instituto Cardiovascular del Sur · Piso 2',
        notes: 'Llevar estudios previos adjuntos.',
        completed: false,
      },
    ],
  };
}

export function loadAppData(): AppDataState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const initial = createInitialData();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(initial));
      return initial;
    }
    const parsed = JSON.parse(raw) as Partial<AppDataState>;
    const fallback = createInitialData();
    const profiles = Array.isArray(parsed.profiles) && parsed.profiles.length > 0 ? parsed.profiles : fallback.profiles;
    const activeProfileId =
      parsed.activeProfileId && profiles.some((p) => p.id === parsed.activeProfileId)
        ? parsed.activeProfileId
        : profiles[0].id;
    return {
      activeProfileId,
      profiles,
      medications: Array.isArray(parsed.medications) ? parsed.medications : fallback.medications,
      intakeLogs: Array.isArray(parsed.intakeLogs) ? parsed.intakeLogs : fallback.intakeLogs,
      treatments: Array.isArray(parsed.treatments) ? parsed.treatments : fallback.treatments,
      clinicalEntries: Array.isArray(parsed.clinicalEntries) ? parsed.clinicalEntries : fallback.clinicalEntries,
      calendarEvents: Array.isArray(parsed.calendarEvents) ? parsed.calendarEvents : fallback.calendarEvents,
    };
  } catch {
    return createInitialData();
  }
}

export function saveAppData(state: AppDataState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (err) {
    console.error('Error guardando datos locales:', err);
  }
}

export function loadTheme(): 'light' | 'dark' {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
    if (typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches) {
      return 'dark';
    }
  } catch {
    // Ignore storage access errors
  }
  return 'light';
}

export function saveTheme(theme: 'light' | 'dark'): void {
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // Ignore storage access errors
  }
}

export function loadAlarmSettings(): AlarmSettings {
  try {
    const raw = localStorage.getItem(ALARM_SETTINGS_KEY);
    if (!raw) return DEFAULT_ALARM_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<AlarmSettings>;
    const validToneIds = new Set([
      'melodia_suave',
      'campana_clasica',
      'acorde_alegre',
      'alerta_clinica',
      'vals_matinal',
      'carillon_cristal',
      'fanfarria_energia',
      'sirena_fuerte',
      'custom',
    ]);
    return {
      enabled: typeof parsed.enabled === 'boolean' ? parsed.enabled : DEFAULT_ALARM_SETTINGS.enabled,
      toneId:
        parsed.toneId && validToneIds.has(parsed.toneId)
          ? parsed.toneId
          : DEFAULT_ALARM_SETTINGS.toneId,
      customAudioId:
        typeof parsed.customAudioId === 'string' ? parsed.customAudioId : undefined,
      customAudioName:
        typeof parsed.customAudioName === 'string' ? parsed.customAudioName : undefined,
      customAudioSize:
        typeof parsed.customAudioSize === 'number' ? parsed.customAudioSize : undefined,
      volume:
        typeof parsed.volume === 'number' && parsed.volume >= 0.1 && parsed.volume <= 2
          ? parsed.volume
          : DEFAULT_ALARM_SETTINGS.volume,
      snoozeMinutes:
        typeof parsed.snoozeMinutes === 'number' &&
        parsed.snoozeMinutes >= 1 &&
        parsed.snoozeMinutes <= 60
          ? parsed.snoozeMinutes
          : DEFAULT_ALARM_SETTINGS.snoozeMinutes,
      useNotifications:
        typeof parsed.useNotifications === 'boolean'
          ? parsed.useNotifications
          : DEFAULT_ALARM_SETTINGS.useNotifications,
      caregiverAlertEnabled:
        typeof parsed.caregiverAlertEnabled === 'boolean'
          ? parsed.caregiverAlertEnabled
          : DEFAULT_ALARM_SETTINGS.caregiverAlertEnabled,
      caregiverDelayMinutes:
        typeof parsed.caregiverDelayMinutes === 'number' &&
        parsed.caregiverDelayMinutes >= 1 &&
        parsed.caregiverDelayMinutes <= 60
          ? Math.round(parsed.caregiverDelayMinutes)
          : DEFAULT_ALARM_SETTINGS.caregiverDelayMinutes,
      caregiverName:
        typeof parsed.caregiverName === 'string' ? parsed.caregiverName : undefined,
      caregiverPhone:
        typeof parsed.caregiverPhone === 'string' ? parsed.caregiverPhone : undefined,
    };
  } catch {
    return DEFAULT_ALARM_SETTINGS;
  }
}

export function saveAlarmSettings(settings: AlarmSettings): void {
  try {
    localStorage.setItem(ALARM_SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage access errors
  }
}

export function normalizeScheduleTime(raw: string): string | null {
  const match = raw.trim().match(/^(\d{1,2})[:.](\d{2})/);
  if (!match) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (Number.isNaN(hour) || Number.isNaN(minute) || hour < 0 || hour > 23 || minute < 0 || minute > 59) {
    return null;
  }
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

export function getCurrentTimeHHMM(date = new Date()): string {
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function loadFiredAlarmsToday(todayIso = getTodayIsoDate()): Set<string> {
  try {
    const raw = localStorage.getItem(ALARM_FIRED_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return new Set();
    const prefix = `${todayIso}|`;
    return new Set(parsed.filter((item): item is string => typeof item === 'string' && item.startsWith(prefix)));
  } catch {
    return new Set();
  }
}

export function markAlarmsFiredToday(keys: string[], todayIso = getTodayIsoDate()): void {
  if (keys.length === 0) return;
  try {
    const current = loadFiredAlarmsToday(todayIso);
    for (const k of keys) {
      current.add(k);
    }
    localStorage.setItem(ALARM_FIRED_KEY, JSON.stringify(Array.from(current)));
  } catch {
    // Ignore storage access errors
  }
}

export function loadSnoozedAlarms(): SnoozedAlarmItem[] {
  try {
    const raw = localStorage.getItem(ALARM_SNOOZED_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is SnoozedAlarmItem => {
      if (!item || typeof item !== 'object') return false;
      const obj = item as Record<string, unknown>;
      if (typeof obj.triggerAt !== 'number' || typeof obj.scheduledTime !== 'string') {
        return false;
      }
      if (obj.kind === 'med') return typeof obj.medId === 'string';
      if (obj.kind === 'event') {
        return typeof obj.eventId === 'string' && typeof obj.daysRemaining === 'number';
      }
      return false;
    });
  } catch {
    return [];
  }
}

export function saveSnoozedAlarms(items: SnoozedAlarmItem[]): void {
  try {
    if (items.length === 0) {
      localStorage.removeItem(ALARM_SNOOZED_KEY);
    } else {
      localStorage.setItem(ALARM_SNOOZED_KEY, JSON.stringify(items));
    }
  } catch {
    // Ignore storage access errors
  }
}

export function loadPendingMissedAlerts(): PendingMissedDoseAlert[] {
  try {
    const raw = localStorage.getItem(CAREGIVER_PENDING_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is PendingMissedDoseAlert => {
      if (!item || typeof item !== 'object') return false;
      const obj = item as Record<string, unknown>;
      return (
        typeof obj.id === 'string' &&
        typeof obj.profileId === 'string' &&
        typeof obj.scheduledTime === 'string' &&
        typeof obj.firstTriggeredAt === 'number' &&
        typeof obj.escalateAt === 'number' &&
        Array.isArray(obj.medIds) &&
        obj.medIds.every((id) => typeof id === 'string') &&
        typeof obj.triggered === 'boolean'
      );
    });
  } catch {
    return [];
  }
}

export function savePendingMissedAlerts(items: PendingMissedDoseAlert[]): void {
  try {
    if (items.length === 0) {
      localStorage.removeItem(CAREGIVER_PENDING_KEY);
    } else {
      localStorage.setItem(CAREGIVER_PENDING_KEY, JSON.stringify(items));
    }
  } catch {
    // Ignore storage access errors
  }
}

export function resolveCaregiverContact(
  profile: Profile,
  settings: AlarmSettings
): {name: string; phone: string; source: 'profile_caregiver' | 'alarm' | 'profile' | 'none'} {
  const profileCaregiverPhone = profile.caregiverPhone?.trim() || '';
  const profileCaregiverName = profile.caregiverName?.trim() || '';
  if (profileCaregiverPhone) {
    return {
      name: profileCaregiverName || 'Cuidador',
      phone: profileCaregiverPhone,
      source: 'profile_caregiver',
    };
  }
  const customPhone = settings.caregiverPhone?.trim() || '';
  const customName = settings.caregiverName?.trim() || '';
  if (customPhone) {
    return {
      name: customName || 'Cuidador',
      phone: customPhone,
      source: 'alarm',
    };
  }
  const profileContacts = getProfileEmergencyContacts(profile);
  const withPhone = profileContacts.find((c) => c.phone.trim());
  if (withPhone) {
    return {
      name: customName || profileCaregiverName || withPhone.name.trim() || 'Cuidador',
      phone: withPhone.phone.trim(),
      source: 'profile',
    };
  }
  return {name: profileCaregiverName || customName, phone: '', source: 'none'};
}

export function sanitizePhoneForSms(phone: string): string {
  return phone.trim().replace(/[^\d+]/g, '');
}

export function sanitizePhoneForWhatsApp(phone: string): string {
  return phone.trim().replace(/[^\d]/g, '');
}

export function buildMissedDoseMessage(
  profileName: string,
  scheduledTime: string,
  meds: Medication[],
  delayMinutes: number
): string {
  const medList = meds
    .map((m) => `${formatMedicationTitle(m)} (${m.dosePerIntake} ${m.unit})`)
    .join(', ');
  const label = meds.length === 1 ? 'Medicación no tomada' : 'Medicaciones no tomadas';
  return `Aviso de Pastillerito: ${profileName} no confirmó la toma de las ${scheduledTime} hs tras ${delayMinutes} min. ${label}: ${medList}.`;
}
