export type NavSection =
  | 'medicamentos'
  | 'historia'
  | 'tratamientos'
  | 'almanaque'
  | 'calculadoras';

export interface EmergencyContact {
  id: string;
  name: string;
  phone: string;
}

export interface PatientPathology {
  id: string;
  name: string;
  diagnosedDate: string;
}

export interface Profile {
  id: string;
  name: string;
  relationship: string;
  birthDate: string;
  bloodType: string;
  allergies: string;
  notes: string;
  accentColor: string;
  avatarUrl?: string;
  emergencyContactName?: string;
  emergencyContactPhone?: string;
  emergencyContacts?: EmergencyContact[];
  caregiverName?: string;
  caregiverPhone?: string;
  healthInsurance?: string;
  healthInsuranceNumber?: string;
  pathologies?: PatientPathology[];
}

export interface MedicationBatch {
  id: string;
  lotNumber: string;
  initialQuantity: number;
  remainingQuantity: number;
  expirationDate: string;
  addedAt: string;
  notes?: string;
}

export type MedicationBatchEventType =
  | 'alta'
  | 'reposicion'
  | 'consumo'
  | 'ajuste'
  | 'eliminado';

export interface MedicationBatchEvent {
  id: string;
  batchId: string;
  lotNumber: string;
  expirationDate: string;
  type: MedicationBatchEventType;
  quantityDelta: number;
  resultingQuantity: number;
  occurredAt: string;
  notes?: string;
}

export type MedicationRecurrenceType = 'daily' | 'weekly' | 'monthly' | 'dates';

export interface MedicationRecurrence {
  type: MedicationRecurrenceType;
  weekdays?: number[];
  monthDays?: number[];
  specificDates?: string[];
  repeatYearly?: boolean;
}

export interface Medication {
  id: string;
  profileId: string;
  name: string;
  genericName: string;
  presentation: string;
  dosage: string;
  stock: number;
  minStock: number;
  refillAlarmEnabled?: boolean;
  unit: string;
  dosePerIntake: number;
  scheduleTimes: string[];
  scheduleRecurrence?: MedicationRecurrence;
  notes: string;
  paused?: boolean;
  alarmToneId?: AlarmToneId;
  alarmCustomAudioId?: string;
  batches?: MedicationBatch[];
  batchHistory?: MedicationBatchEvent[];
  updatedAt: string;
}

export interface IntakeLog {
  id: string;
  profileId: string;
  medicationId: string;
  medicationName: string;
  doseTaken: number;
  unit: string;
  takenAt: string;
  scheduledTime?: string;
  notes: string;
}

export type TreatmentStatus = 'activo' | 'pausado' | 'completado';

export interface Treatment {
  id: string;
  profileId: string;
  name: string;
  condition: string;
  prescriber: string;
  startDate: string;
  endDate: string;
  status: TreatmentStatus;
  medicationIds: string[];
  instructions: string;
}

export type ClinicalEntryType =
  | 'estudio'
  | 'consulta'
  | 'diagnostico'
  | 'receta'
  | 'vacuna'
  | 'urgencia'
  | 'otro';

export interface ClinicalAttachment {
  id: string;
  fileName: string;
  filePath: string;
  mimeType: string;
  size: number;
  studyReference: string;
  addedAt: string;
  hasStoredBlob: boolean;
}

export interface ClinicalVitals {
  weight?: string;
  height?: string;
  bloodPressure?: string;
  oxygenSaturation?: string;
  heartRate?: string;
  temperature?: string;
  glucose?: string;
  vaccines?: string;
}

export interface ClinicalEntry {
  id: string;
  profileId: string;
  date: string;
  type: ClinicalEntryType;
  title: string;
  specialty: string;
  doctor: string;
  institution: string;
  studyReference: string;
  summary: string;
  vitals?: ClinicalVitals;
  attachments: ClinicalAttachment[];
  createdAt: string;
  updatedAt: string;
}

export type CalendarEventCategory = 'cita' | 'estudio' | 'renovacion' | 'control' | 'farmacia';

export interface CalendarEvent {
  id: string;
  profileId: string;
  date: string;
  time: string;
  title: string;
  category: CalendarEventCategory;
  location: string;
  notes: string;
  completed: boolean;
  alarmEnabled?: boolean;
  alarmDaysBefore?: number;
  alarmToneId?: AlarmToneId;
  alarmCustomAudioId?: string;
}

export interface AppDataState {
  activeProfileId: string;
  profiles: Profile[];
  medications: Medication[];
  intakeLogs: IntakeLog[];
  treatments: Treatment[];
  clinicalEntries: ClinicalEntry[];
  calendarEvents: CalendarEvent[];
}

export interface BackupPayload {
  version: number;
  exportedAt: string;
  app: string;
  data: AppDataState;
  attachmentBlobs?: Record<
    string,
    {
      mimeType: string;
      fileName: string;
      dataUrl: string;
    }
  >;
}

export type AlarmToneId =
  | 'melodia_suave'
  | 'campana_clasica'
  | 'acorde_alegre'
  | 'alerta_clinica'
  | 'vals_matinal'
  | 'carillon_cristal'
  | 'fanfarria_energia'
  | 'sirena_fuerte'
  | 'custom';

export interface AlarmSettings {
  enabled: boolean;
  toneId: AlarmToneId;
  customAudioId?: string;
  customAudioName?: string;
  customAudioSize?: number;
  volume: number;
  snoozeMinutes: number;
  useNotifications: boolean;
}

export type SnoozedAlarmItem =
  | {kind: 'med'; medId: string; scheduledTime: string; triggerAt: number}
  | {
      kind: 'event';
      eventId: string;
      daysRemaining: number;
      scheduledTime: string;
      triggerAt: number;
    };
