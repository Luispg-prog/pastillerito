import {jsPDF} from 'jspdf';
import autoTable from 'jspdf-autotable';
import {ClinicalEntry, Medication, Profile} from '../types';
import {formatClinicalVitalsForPdf} from './clinicalVitals';
import {getRecurrenceShortLabel} from './medicationSchedule';
import {
  getProfileEmergencyContacts,
  getProfilePathologies,
  sortBatchesFEFO,
} from './storage';

export function exportClinicalHistoryPdf(profile: Profile, entries: ClinicalEntry[]): void {
  const doc = new jsPDF({orientation: 'portrait', unit: 'mm', format: 'a4'});

  doc.setFontSize(16);
  doc.setTextColor(15, 23, 42);
  doc.text(`Historia Clínica — ${profile.name}`, 14, 18);

  doc.setFontSize(9.5);
  doc.setTextColor(71, 85, 105);
  const insuranceText =
    profile.healthInsurance || profile.healthInsuranceNumber
      ? ` · Obra social: ${[profile.healthInsurance, profile.healthInsuranceNumber ? `N.º ${profile.healthInsuranceNumber}` : ''].filter(Boolean).join(' ')}`
      : '';
  const pathologies = getProfilePathologies(profile);
  const pathologyText =
    pathologies.length > 0
      ? ` · Patologías: ${pathologies.map((p) => (p.diagnosedDate ? `${p.name} (${p.diagnosedDate})` : p.name)).join(', ')}`
      : '';
  const contacts = getProfileEmergencyContacts(profile);
  const emergencyText =
    contacts.length > 0
      ? ` · Emergencia: ${contacts.map((c) => [c.name, c.phone].filter(Boolean).join(' ')).join(' / ')}`
      : '';
  doc.text(
    `Vínculo: ${profile.relationship} · Grupo: ${profile.bloodType || 'N/D'} · Alergias: ${profile.allergies || 'Ninguna'}${insuranceText}${pathologyText}${emergencyText}`,
    14,
    25
  );
  doc.text(`Generado el ${new Date().toLocaleDateString('es-AR')} · Pastillerito`, 14, 30);

  const rows = entries.map((entry) => {
    const attachmentsText =
      entry.attachments.length > 0
        ? entry.attachments
            .map((att) => `${att.fileName} (${att.filePath})`)
            .join('\n')
        : 'Sin adjuntos';
    const vitalsText = formatClinicalVitalsForPdf(entry.vitals);
    const summaryWithVitals = [vitalsText, entry.summary].filter(Boolean).join('\n') || '—';
    return [
      entry.date,
      entry.type.toUpperCase(),
      entry.title,
      [entry.doctor, entry.institution].filter(Boolean).join(' · ') || '—',
      entry.studyReference || '—',
      attachmentsText,
      summaryWithVitals,
    ];
  });

  autoTable(doc, {
    startY: 36,
    head: [['Fecha', 'Tipo', 'Título', 'Médico / Centro', 'Ref. estudio', 'Archivo / Path', 'Resumen']],
    body: rows,
    styles: {fontSize: 8, cellPadding: 2.2, overflow: 'linebreak'},
    headStyles: {fillColor: [15, 23, 42], textColor: [255, 255, 255]},
    columnStyles: {
      0: {cellWidth: 20},
      1: {cellWidth: 18},
      2: {cellWidth: 28},
      3: {cellWidth: 28},
      4: {cellWidth: 24},
      5: {cellWidth: 34},
      6: {cellWidth: 32},
    },
  });

  doc.save(`historia-clinica-${profile.name.toLowerCase().replace(/\s+/g, '-')}.pdf`);
}

export function exportMedicationsPdf(profile: Profile, medications: Medication[]): void {
  const doc = new jsPDF({orientation: 'portrait', unit: 'mm', format: 'a4'});

  doc.setFontSize(16);
  doc.setTextColor(15, 23, 42);
  doc.text(`Control de Medicamentos — ${profile.name}`, 14, 18);

  doc.setFontSize(9.5);
  doc.setTextColor(71, 85, 105);
  doc.text(`Generado el ${new Date().toLocaleDateString('es-AR')} · Pastillerito`, 14, 25);

  const rows = medications.map((med) => {
    const activeBatches = sortBatchesFEFO(med.batches ?? []).filter(
      (b) => b.remainingQuantity > 0
    );
    const nextBatch = activeBatches[0];
    const lotSummary = nextBatch
      ? `${nextBatch.lotNumber}${nextBatch.expirationDate ? ` (Vto. ${nextBatch.expirationDate})` : ''}${activeBatches.length > 1 ? ` +${activeBatches.length - 1}` : ''}`
      : '—';
    const recLabel = getRecurrenceShortLabel(med.scheduleRecurrence);
    const baseTimes = med.scheduleTimes.join(', ') || 'Según necesidad';
    const remainingToRefill = Number((med.stock - med.minStock).toFixed(2));
    const statusLabel = med.paused
      ? 'En pausa'
      : med.stock <= 0
        ? 'Sin stock (recargar)'
        : med.minStock > 0 && med.stock <= med.minStock
          ? `Recargar (quedan ${med.stock})`
          : med.minStock > 0
            ? `Faltan ${remainingToRefill} para recargar`
            : 'Normal';
    return [
      med.name,
      med.genericName || '—',
      med.dosage,
      `${med.stock} ${med.unit}`,
      med.minStock > 0 ? `${med.minStock} ${med.unit}` : '—',
      lotSummary,
      `${med.dosePerIntake} ${med.unit}`,
      med.paused ? 'En pausa' : recLabel ? `${baseTimes} (${recLabel})` : baseTimes,
      statusLabel,
    ];
  });

  autoTable(doc, {
    startY: 32,
    head: [['Medicamento', 'Droga', 'Dosis', 'Stock total', 'Recarga', 'Lote / Vto.', 'Por toma', 'Horarios', 'Estado']],
    body: rows,
    styles: {fontSize: 7.5, cellPadding: 2.1},
    headStyles: {fillColor: [15, 23, 42], textColor: [255, 255, 255]},
  });

  doc.save(`medicamentos-${profile.name.toLowerCase().replace(/\s+/g, '-')}.pdf`);
}
