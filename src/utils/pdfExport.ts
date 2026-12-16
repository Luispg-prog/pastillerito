import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  ClinicalRecord,
  Medication,
  PatientProfile,
  Treatment,
} from '../types/medicontrol';
import { calculateAgeLabel, formatShortDate, getEmergencyContacts } from './storage';

export interface GeneratedClinicalPDF {
  doc: jsPDF;
  fileName: string;
  blob: Blob;
  file: File;
}

export function buildClinicalReportPDF(
  profile: PatientProfile,
  medications: Medication[],
  treatments: Treatment[],
  records: ClinicalRecord[]
): GeneratedClinicalPDF {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();

  // Header band
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, pageWidth, 32, 'F');

  doc.setTextColor(248, 250, 252);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text('Pastillerito', 14, 14);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(148, 163, 184);
  doc.text('Resumen Clínico y Control Farmacológico', 14, 21);

  const generatedDate = new Date().toLocaleDateString('es-AR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
  doc.text(`Emitido: ${generatedDate}`, pageWidth - 14, 14, { align: 'right' });

  // Patient summary block
  let y = 42;
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text(profile.name, 14, y);

  y += 6;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(71, 85, 105);
  doc.text(
    `Vínculo: ${profile.relation}  ·  Edad: ${calculateAgeLabel(profile.birthDate)}  ·  Grupo: ${profile.bloodType}  ·  Peso: ${profile.weightKg} kg  ·  Talla: ${profile.heightCm} cm`,
    14,
    y
  );

  y += 5.5;
  doc.text(`Alergias: ${profile.allergies || 'Ninguna registrada'}`, 14, y);
  y += 5.5;
  doc.text(`Antecedentes / Condiciones: ${profile.conditions || 'Sin registros'}`, 14, y);
  y += 5.5;
  const contacts = getEmergencyContacts(profile);
  const emergencyText =
    contacts.length > 0
      ? contacts
          .map((c) =>
            c.label && contacts.length > 1 ? `${c.label}: ${c.phone}` : c.phone
          )
          .join(' / ')
      : 'No especificado';
  const doctorEmergencyLines = doc.splitTextToSize(
    `Médico de cabecera: ${profile.primaryDoctor || 'No especificado'}  ·  Emergencias: ${emergencyText}`,
    pageWidth - 28
  ) as string[];
  doc.text(doctorEmergencyLines, 14, y);
  y += (doctorEmergencyLines.length - 1) * 4.5;

  // Active treatments table
  y += 10;
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('Tratamientos Activos', 14, y);

  const activeTreatments = treatments.filter((t) => t.active);
  autoTable(doc, {
    startY: y + 3,
    head: [['Tratamiento', 'Medicamento', 'Dosis', 'Horarios', 'Profesional']],
    body:
      activeTreatments.length > 0
        ? activeTreatments.map((t) => {
            const med = medications.find((m) => m.id === t.medicationId);
            return [
              t.title,
              med ? `${med.name} (${med.concentration})` : '—',
              `${t.doseAmount} ${med?.unitLabel ?? 'u.'}`,
              t.scheduleTimes.join(', '),
              t.prescribingDoctor || '—',
            ];
          })
        : [['Sin tratamientos activos registrados', '', '', '', '']],
    styles: { fontSize: 8.5, cellPadding: 3, textColor: [30, 41, 59] },
    headStyles: { fillColor: [29, 78, 216], textColor: [255, 255, 255], fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    margin: { left: 14, right: 14 },
  });

  // Medication stock table
  const afterTreatmentsY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? y + 20;
  let nextY = afterTreatmentsY + 10;
  if (nextY > 245) {
    doc.addPage();
    nextY = 20;
  }

  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('Inventario Actual de Medicamentos', 14, nextY);

  autoTable(doc, {
    startY: nextY + 3,
    head: [['Medicamento', 'Principio Activo', 'Forma', 'Stock', 'Vencimiento', 'Lote']],
    body:
      medications.length > 0
        ? medications.map((m) => [
            `${m.name} ${m.concentration}`,
            m.activeIngredient,
            m.form,
            `${m.stock} ${m.unitLabel}`,
            formatShortDate(m.expirationDate),
            m.batchNumber || '—',
          ])
        : [['Sin medicamentos en stock', '', '', '', '', '']],
    styles: { fontSize: 8.5, cellPadding: 3, textColor: [30, 41, 59] },
    headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255], fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    margin: { left: 14, right: 14 },
  });

  // Clinical history table
  const afterMedsY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? nextY + 20;
  let historyY = afterMedsY + 10;
  if (historyY > 245) {
    doc.addPage();
    historyY = 20;
  }

  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('Historia Clínica Cronológica', 14, historyY);

  const sortedRecords = [...records].sort((a, b) => b.dateISO.localeCompare(a.dateISO));
  autoTable(doc, {
    startY: historyY + 3,
    head: [['Fecha', 'Categoría', 'Título y Detalle', 'Profesional / Centro']],
    body:
      sortedRecords.length > 0
        ? sortedRecords.map((r) => {
            const vitalsLine = r.vitals
              ? [
                  r.vitals.bloodPressure ? `TA: ${r.vitals.bloodPressure}` : '',
                  r.vitals.heartRate ? `FC: ${r.vitals.heartRate}` : '',
                  r.vitals.temperature ? `T°: ${r.vitals.temperature}` : '',
                  r.vitals.glucose ? `Gluc: ${r.vitals.glucose}` : '',
                  r.vitals.oxygenSaturation ? `SatO2: ${r.vitals.oxygenSaturation}` : '',
                  r.vitals.weight ? `Peso: ${r.vitals.weight}` : '',
                  r.vitals.height ? `Talla: ${r.vitals.height}` : '',
                ]
                  .filter(Boolean)
                  .join(' · ')
              : '';
            const extraLines = [
              vitalsLine ? `[${vitalsLine}]` : '',
              r.vaccines ? `Vacunas: ${r.vaccines}` : '',
            ].filter(Boolean);
            const detail =
              extraLines.length > 0
                ? `${r.title}\n${r.summary}\n${extraLines.join('\n')}`
                : `${r.title}\n${r.summary}`;
            return [formatShortDate(r.dateISO), r.type, detail, r.doctorOrCenter || '—'];
          })
        : [['—', '—', 'Sin entradas clínicas registradas', '—']],
    styles: { fontSize: 8.5, cellPadding: 3, textColor: [30, 41, 59] },
    headStyles: { fillColor: [30, 41, 59], textColor: [255, 255, 255], fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    columnStyles: {
      0: { cellWidth: 22 },
      1: { cellWidth: 32 },
      2: { cellWidth: 88 },
      3: { cellWidth: 40 },
    },
    margin: { left: 14, right: 14 },
  });

  const safeFileName = profile.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/gi, '_')
    .replace(/^_|_$/g, '');
  const fileName = `Pastillerito_${safeFileName || 'paciente'}_HistoriaClinica.pdf`;
  const blob = doc.output('blob');
  const file = new File([blob], fileName, { type: 'application/pdf' });

  return { doc, fileName, blob, file };
}

export function exportClinicalReportPDF(
  profile: PatientProfile,
  medications: Medication[],
  treatments: Treatment[],
  records: ClinicalRecord[]
): string {
  const { doc, fileName } = buildClinicalReportPDF(
    profile,
    medications,
    treatments,
    records
  );
  doc.save(fileName);
  return fileName;
}

export function buildClinicalEmailSummary(
  profile: PatientProfile,
  medications: Medication[],
  treatments: Treatment[],
  records: ClinicalRecord[]
): { subject: string; body: string } {
  const activeTreatments = treatments.filter((t) => t.active);
  const recentRecords = [...records]
    .sort((a, b) => b.dateISO.localeCompare(a.dateISO))
    .slice(0, 3);

  const contacts = getEmergencyContacts(profile);
  const emergencySummary =
    contacts.length > 0
      ? contacts
          .map((c) => (c.label ? `${c.label}: ${c.phone}` : c.phone))
          .join(' · ')
      : 'No especificado';

  const lines: string[] = [
    `Hola,`,
    ``,
    `Adjunto la ficha clínica en PDF de ${profile.name} (${calculateAgeLabel(profile.birthDate)}, Grupo ${profile.bloodType}).`,
    ``,
    `• Alergias: ${profile.allergies || 'Ninguna registrada'}`,
    `• Antecedentes: ${profile.conditions || 'Sin registros'}`,
    `• Emergencias: ${emergencySummary}`,
    `• Tratamientos activos: ${activeTreatments.length}`,
    `• Medicamentos en stock: ${medications.length}`,
  ];

  if (recentRecords.length > 0) {
    lines.push('', 'Últimos registros en historia clínica:');
    recentRecords.forEach((r) => {
      lines.push(`- ${formatShortDate(r.dateISO)} [${r.type}]: ${r.title}`);
    });
  }

  lines.push('', 'Enviado desde Pastillerito.');

  return {
    subject: `Ficha Clínica PDF — ${profile.name}`,
    body: lines.join('\n'),
  };
}
