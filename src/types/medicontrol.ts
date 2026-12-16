export type NavSection =
  | 'resumen'
  | 'stock'
  | 'tomas'
  | 'tratamientos'
  | 'calculadoras'
  | 'historias'
  | 'almanaque'
  | 'respaldo';

export type MedicationForm =
  | 'Comprimidos'
  | 'Cápsulas'
  | 'Jarabe / Solución'
  | 'Gotas'
  | 'Inyectable'
  | 'Inhalador'
  | 'Crema / Tópico'
  | 'Sobres';

export interface EmergencyContact {
  id: string;
  label?: string;
  phone: string;
}

export interface PatientProfile {
  id: string;
  name: string;
  relation: string;
  birthDate: string;
  bloodType: string;
  weightKg: number;
  heightCm: number;
  allergies: string;
  conditions: string;
  primaryDoctor: string;
  emergencyPhone: string;
  emergencyContacts?: EmergencyContact[];
  avatarColor: string;
  avatarEmoji?: string;
  createdAt: string;
}

export interface Medication {
  id: string;
  profileId: string;
  name: string;
  activeIngredient: string;
  concentration: string;
  form: MedicationForm;
  unitLabel: string;
  stock: number;
  minStock: number;
  expirationDate: string;
  batchNumber: string;
  storageLocation: string;
  requiresPrescription: boolean;
  notes: string;
  updatedAt: string;
}

export interface Treatment {
  id: string;
  profileId: string;
  medicationId: string;
  title: string;
  doseAmount: number;
  frequencyHours: number;
  scheduleTimes: string[]; // e.g. ["08:00", "20:00"]
  startDate: string;
  endDate: string; // empty string = crónico / continuo
  isChronic: boolean;
  prescribingDoctor: string;
  indications: string;
  active: boolean;
}

export type DoseStatus = 'tomada' | 'omitida' | 'pospuesta';

export interface DoseLog {
  id: string;
  profileId: string;
  medicationId: string;
  treatmentId?: string;
  medicationName: string;
  doseAmount: number;
  unitLabel: string;
  scheduledTime: string;
  loggedAt: string;
  dateISO: string; // YYYY-MM-DD
  status: DoseStatus;
  notes: string;
}

export type ClinicalRecordType =
  | 'Consulta Médica'
  | 'Control Domiciliario'
  | 'Estudio / Laboratorio'
  | 'Diagnóstico'
  | 'Signos Vitales'
  | 'Vacunación'
  | 'Reacción / Alergia';

export interface ClinicalRecord {
  id: string;
  profileId: string;
  dateISO: string;
  type: ClinicalRecordType;
  title: string;
  doctorOrCenter: string;
  summary: string;
  vitals?: {
    bloodPressure?: string;
    heartRate?: string;
    temperature?: string;
    glucose?: string;
    oxygenSaturation?: string;
    weight?: string;
    height?: string;
  };
  vaccines?: string;
  attachmentsNote?: string;
}

export type CalendarEventType =
  | 'Turno Médico'
  | 'Renovación Receta'
  | 'Estudio Clínico'
  | 'Vacuna'
  | 'Recordatorio';

export interface MedicalEvent {
  id: string;
  profileId: string;
  dateISO: string;
  time: string;
  type: CalendarEventType;
  title: string;
  location: string;
  notes: string;
  completed: boolean;
  alertDaysBefore?: number;
}

export interface MediControlStore {
  version: number;
  exportedAt?: string;
  activeProfileId: string;
  profiles: PatientProfile[];
  medications: Medication[];
  treatments: Treatment[];
  doseLogs: DoseLog[];
  clinicalRecords: ClinicalRecord[];
  medicalEvents: MedicalEvent[];
}
