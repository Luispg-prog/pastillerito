import {Medication, MedicationRecurrence} from '../types';

export const WEEKDAY_OPTIONS: {value: number; short: string; label: string}[] = [
  {value: 1, short: 'Lun', label: 'Lunes'},
  {value: 2, short: 'Mar', label: 'Martes'},
  {value: 3, short: 'Mié', label: 'Miércoles'},
  {value: 4, short: 'Jue', label: 'Jueves'},
  {value: 5, short: 'Vie', label: 'Viernes'},
  {value: 6, short: 'Sáb', label: 'Sábado'},
  {value: 0, short: 'Dom', label: 'Domingo'},
];

const WEEKDAY_SHORT_MAP = new Map(WEEKDAY_OPTIONS.map((d) => [d.value, d.short]));
const WEEKDAY_ORDER_MAP = new Map(WEEKDAY_OPTIONS.map((d, idx) => [d.value, idx]));

function toLocalDate(dateOrIso: Date | string): Date | null {
  if (dateOrIso instanceof Date) {
    return Number.isNaN(dateOrIso.getTime()) ? null : dateOrIso;
  }
  const match = dateOrIso.trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (match) {
    const year = Number(match[1]);
    const month = Number(match[2]) - 1;
    const day = Number(match[3]);
    return new Date(year, month, day);
  }
  const parsed = new Date(dateOrIso);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function toIsoDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function formatIsoDateShort(iso: string, omitYear = false): string {
  const match = iso.trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return iso;
  return omitYear ? `${match[3]}/${match[2]}` : `${match[3]}/${match[2]}/${match[1]}`;
}

export function normalizeMedicationRecurrence(
  raw?: MedicationRecurrence
): MedicationRecurrence | undefined {
  if (!raw || raw.type === 'daily') return undefined;

  if (raw.type === 'weekly') {
    const weekdays = Array.from(
      new Set((raw.weekdays ?? []).filter((d) => Number.isInteger(d) && d >= 0 && d <= 6))
    ).sort((a, b) => (WEEKDAY_ORDER_MAP.get(a) ?? 7) - (WEEKDAY_ORDER_MAP.get(b) ?? 7));
    if (weekdays.length === 0 || weekdays.length === 7) return undefined;
    return {type: 'weekly', weekdays};
  }

  if (raw.type === 'monthly') {
    const monthDays = Array.from(
      new Set((raw.monthDays ?? []).filter((d) => Number.isInteger(d) && d >= 1 && d <= 31))
    ).sort((a, b) => a - b);
    if (monthDays.length === 0) return undefined;
    return {type: 'monthly', monthDays};
  }

  if (raw.type === 'dates') {
    const specificDates = Array.from(
      new Set((raw.specificDates ?? []).map((d) => d.trim()).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)))
    ).sort((a, b) => a.localeCompare(b));
    if (specificDates.length === 0) return undefined;
    return {
      type: 'dates',
      specificDates,
      repeatYearly: Boolean(raw.repeatYearly),
    };
  }

  return undefined;
}

export function isMedicationDueOnDate(
  med: Pick<Medication, 'scheduleRecurrence'>,
  dateOrIso: Date | string
): boolean {
  const rec = med.scheduleRecurrence;
  if (!rec || rec.type === 'daily') return true;

  const date = toLocalDate(dateOrIso);
  if (!date) return true;

  if (rec.type === 'weekly') {
    const weekdays = rec.weekdays ?? [];
    if (weekdays.length === 0) return true;
    return weekdays.includes(date.getDay());
  }

  if (rec.type === 'monthly') {
    const monthDays = rec.monthDays ?? [];
    if (monthDays.length === 0) return true;
    return monthDays.includes(date.getDate());
  }

  if (rec.type === 'dates') {
    const dates = rec.specificDates ?? [];
    if (dates.length === 0) return false;
    const todayIso = toIsoDateKey(date);
    if (rec.repeatYearly) {
      const mmdd = todayIso.slice(5);
      return dates.some((d) => d.slice(5) === mmdd);
    }
    return dates.includes(todayIso);
  }

  return true;
}

export function getRecurrenceShortLabel(rec?: MedicationRecurrence): string {
  if (!rec || rec.type === 'daily') return '';

  if (rec.type === 'weekly') {
    const sorted = [...(rec.weekdays ?? [])].sort(
      (a, b) => (WEEKDAY_ORDER_MAP.get(a) ?? 7) - (WEEKDAY_ORDER_MAP.get(b) ?? 7)
    );
    if (sorted.length === 0 || sorted.length === 7) return '';
    return sorted.map((d) => WEEKDAY_SHORT_MAP.get(d) ?? '').filter(Boolean).join(', ');
  }

  if (rec.type === 'monthly') {
    const sorted = [...(rec.monthDays ?? [])].sort((a, b) => a - b);
    if (sorted.length === 0) return '';
    if (sorted.length === 1) return `Día ${sorted[0]} de cada mes`;
    if (sorted.length <= 4) return `Días ${sorted.join(', ')} de cada mes`;
    return `${sorted.length} días por mes`;
  }

  if (rec.type === 'dates') {
    const sorted = [...(rec.specificDates ?? [])].sort((a, b) => a.localeCompare(b));
    if (sorted.length === 0) return '';
    const suffix = rec.repeatYearly ? ' (anual)' : '';
    if (sorted.length <= 2) {
      return `${sorted.map((d) => formatIsoDateShort(d, Boolean(rec.repeatYearly))).join(', ')}${suffix}`;
    }
    return `${sorted.length} fechas${suffix}`;
  }

  return '';
}

export function getAverageDailyTakes(
  med: Pick<Medication, 'scheduleTimes' | 'scheduleRecurrence'>
): number {
  const uniqueTimes = new Set(med.scheduleTimes.map((t) => t.trim()).filter(Boolean));
  const timesCount = Math.max(1, uniqueTimes.size);
  const rec = med.scheduleRecurrence;

  if (!rec || rec.type === 'daily') return timesCount;

  if (rec.type === 'weekly') {
    const days = rec.weekdays?.length ?? 7;
    return timesCount * (days / 7);
  }

  if (rec.type === 'monthly') {
    const days = rec.monthDays?.length ?? 1;
    return timesCount * (days / 30.4375);
  }

  if (rec.type === 'dates') {
    const count = rec.specificDates?.length ?? 0;
    if (count === 0) return 0;
    return rec.repeatYearly ? timesCount * (count / 365.25) : 0;
  }

  return timesCount;
}
