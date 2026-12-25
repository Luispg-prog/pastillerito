import {ClinicalVitals} from '../types';

export interface ClinicalVitalDisplayItem {
  key: keyof ClinicalVitals;
  label: string;
  value: string;
}

export function normalizeClinicalVitals(raw: ClinicalVitals): ClinicalVitals | undefined {
  const cleaned: ClinicalVitals = {};
  const weight = raw.weight?.trim();
  const height = raw.height?.trim();
  const bloodPressure = raw.bloodPressure?.trim();
  const oxygenSaturation = raw.oxygenSaturation?.trim();
  const heartRate = raw.heartRate?.trim();
  const temperature = raw.temperature?.trim();
  const glucose = raw.glucose?.trim();
  const vaccines = raw.vaccines?.trim();

  if (weight) cleaned.weight = weight;
  if (height) cleaned.height = height;
  if (bloodPressure) cleaned.bloodPressure = bloodPressure;
  if (oxygenSaturation) cleaned.oxygenSaturation = oxygenSaturation;
  if (heartRate) cleaned.heartRate = heartRate;
  if (temperature) cleaned.temperature = temperature;
  if (glucose) cleaned.glucose = glucose;
  if (vaccines) cleaned.vaccines = vaccines;

  return Object.keys(cleaned).length > 0 ? cleaned : undefined;
}

function appendUnit(value: string, unit: string, checkToken: string): string {
  const lower = value.toLowerCase();
  if (lower.includes(checkToken.toLowerCase())) return value;
  return `${value}${unit}`;
}

export function getClinicalVitalItems(vitals?: ClinicalVitals): ClinicalVitalDisplayItem[] {
  if (!vitals) return [];
  const items: ClinicalVitalDisplayItem[] = [];

  if (vitals.weight?.trim()) {
    items.push({
      key: 'weight',
      label: 'Peso',
      value: appendUnit(vitals.weight.trim(), ' kg', 'kg'),
    });
  }
  if (vitals.height?.trim()) {
    items.push({
      key: 'height',
      label: 'Altura',
      value: appendUnit(vitals.height.trim(), ' cm', 'cm'),
    });
  }
  if (vitals.bloodPressure?.trim()) {
    items.push({
      key: 'bloodPressure',
      label: 'TA',
      value: appendUnit(vitals.bloodPressure.trim(), ' mmHg', 'mmhg'),
    });
  }
  if (vitals.oxygenSaturation?.trim()) {
    items.push({
      key: 'oxygenSaturation',
      label: 'Sat',
      value: appendUnit(vitals.oxygenSaturation.trim(), ' %', '%'),
    });
  }
  if (vitals.heartRate?.trim()) {
    items.push({
      key: 'heartRate',
      label: 'FC',
      value: appendUnit(vitals.heartRate.trim(), ' lpm', 'lpm'),
    });
  }
  if (vitals.temperature?.trim()) {
    items.push({
      key: 'temperature',
      label: 'Temp.',
      value: appendUnit(vitals.temperature.trim(), ' °C', '°c'),
    });
  }
  if (vitals.glucose?.trim()) {
    items.push({
      key: 'glucose',
      label: 'Glucosa',
      value: appendUnit(vitals.glucose.trim(), ' mg/dL', 'mg/dl'),
    });
  }
  if (vitals.vaccines?.trim()) {
    items.push({
      key: 'vaccines',
      label: 'Vacunas',
      value: vitals.vaccines.trim(),
    });
  }

  return items;
}

export function formatClinicalVitalsForPdf(vitals?: ClinicalVitals): string {
  const items = getClinicalVitalItems(vitals);
  if (items.length === 0) return '';
  return items.map((item) => `${item.label}: ${item.value}`).join(' · ');
}
