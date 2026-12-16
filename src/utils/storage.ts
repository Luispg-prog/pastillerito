import { createInitialStore } from '../data/seedData';
import {
  EmergencyContact,
  MediControlStore,
  Medication,
  PatientProfile,
  Treatment,
} from '../types/medicontrol';

const STORE_KEY = 'medicontrol_store_v1';
const THEME_KEY = 'medicontrol_theme_v1';

export function loadStore(): MediControlStore {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) {
      const seed = createInitialStore();
      saveStore(seed);
      return seed;
    }
    const parsed = JSON.parse(raw) as MediControlStore;
    if (!parsed || !Array.isArray(parsed.profiles) || parsed.profiles.length === 0) {
      const seed = createInitialStore();
      saveStore(seed);
      return seed;
    }
    return parsed;
  } catch {
    const seed = createInitialStore();
    saveStore(seed);
    return seed;
  }
}

export function saveStore(store: MediControlStore): void {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(store));
  } catch {
    // Storage quota exceeded or unavailable
  }
}

export function loadTheme(): 'light' | 'dark' {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
  } catch {
    // ignore
  }
  return 'light';
}

export function saveTheme(theme: 'light' | 'dark'): void {
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // ignore
  }
}

export function validateStoreBackup(data: unknown): { valid: boolean; store?: MediControlStore; error?: string } {
  if (!data || typeof data !== 'object') {
    return { valid: false, error: 'El archivo JSON no contiene un objeto válido.' };
  }
  const obj = data as Partial<MediControlStore>;
  if (!Array.isArray(obj.profiles) || obj.profiles.length === 0) {
    return { valid: false, error: 'El respaldo debe incluir al menos un perfil de paciente.' };
  }
  if (
    !Array.isArray(obj.medications) ||
    !Array.isArray(obj.treatments) ||
    !Array.isArray(obj.doseLogs) ||
    !Array.isArray(obj.clinicalRecords) ||
    !Array.isArray(obj.medicalEvents)
  ) {
    return { valid: false, error: 'Estructura incompleta: faltan colecciones requeridas de Pastillerito.' };
  }

  const activeProfileId =
    typeof obj.activeProfileId === 'string' && obj.profiles.some((p) => p.id === obj.activeProfileId)
      ? obj.activeProfileId
      : obj.profiles[0].id;

  return {
    valid: true,
    store: {
      version: typeof obj.version === 'number' ? obj.version : 1,
      activeProfileId,
      profiles: obj.profiles,
      medications: obj.medications,
      treatments: obj.treatments,
      doseLogs: obj.doseLogs,
      clinicalRecords: obj.clinicalRecords,
      medicalEvents: obj.medicalEvents,
    },
  };
}

export function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysISO(baseDateISO: string, days: number): string {
  const date = new Date(`${baseDateISO}T00:00:00`);
  date.setDate(date.getDate() + days);
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function daysUntilDate(dateISO: string): number {
  if (!dateISO) return 9999;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(`${dateISO}T00:00:00`);
  const diffMs = target.getTime() - today.getTime();
  return Math.ceil(diffMs / (1000 * 60 * 60 * 24));
}

export function formatShortDate(dateISO: string): string {
  if (!dateISO) return '—';
  const [y, m, d] = dateISO.split('-');
  if (!y || !m || !d) return dateISO;
  return `${d}/${m}/${y}`;
}

export function calculateAgeLabel(birthDateISO: string): string {
  if (!birthDateISO) return '—';
  const birth = new Date(`${birthDateISO}T00:00:00`);
  const today = new Date();
  let age = today.getFullYear() - birth.getFullYear();
  const m = today.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) {
    age--;
  }
  if (age < 1) {
    const months = Math.max(1, (today.getFullYear() - birth.getFullYear()) * 12 + m);
    return `${months} meses`;
  }
  return `${age} años`;
}

export function estimateCoverageDays(med: Medication, treatments: Treatment[]): number | null {
  const activeTreatments = treatments.filter(
    (t) => t.active && t.medicationId === med.id && t.doseAmount > 0 && t.scheduleTimes.length > 0
  );
  if (activeTreatments.length === 0) return null;
  const dailyConsumption = activeTreatments.reduce(
    (sum, t) => sum + t.doseAmount * t.scheduleTimes.length,
    0
  );
  if (dailyConsumption <= 0) return null;
  return Math.floor(med.stock / dailyConsumption);
}

export function getEmergencyContacts(profile: PatientProfile): EmergencyContact[] {
  if (Array.isArray(profile.emergencyContacts) && profile.emergencyContacts.length > 0) {
    return profile.emergencyContacts
      .map((c) => ({
        id: c.id || generateId('emg'),
        label: c.label?.trim() || undefined,
        phone: c.phone.trim(),
      }))
      .filter((c) => Boolean(c.phone));
  }
  if (profile.emergencyPhone?.trim()) {
    return [
      {
        id: 'emg-primary',
        label: 'Principal',
        phone: profile.emergencyPhone.trim(),
      },
    ];
  }
  return [];
}

export function generateId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}
