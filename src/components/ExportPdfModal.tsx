import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Download,
  FileText,
  Mail,
  Share2,
  X,
} from 'lucide-react';
import {
  ClinicalRecord,
  Medication,
  PatientProfile,
  Treatment,
} from '../types/medicontrol';
import {
  buildClinicalEmailSummary,
  buildClinicalReportPDF,
} from '../utils/pdfExport';

const LAST_EMAIL_KEY = 'medicontrol_last_export_email';

interface ExportPdfModalProps {
  profile: PatientProfile;
  medications: Medication[];
  treatments: Treatment[];
  records: ClinicalRecord[];
  onClose: () => void;
  onNotified: (msg: string) => void;
}

export const ExportPdfModal: React.FC<ExportPdfModalProps> = ({
  profile,
  medications,
  treatments,
  records,
  onClose,
  onNotified,
}) => {
  const defaultEmailMeta = useMemo(
    () => buildClinicalEmailSummary(profile, medications, treatments, records),
    [profile, medications, treatments, records]
  );

  const [recipientEmail, setRecipientEmail] = useState<string>(() => {
    try {
      return localStorage.getItem(LAST_EMAIL_KEY) ?? '';
    } catch {
      return '';
    }
  });
  const [subject, setSubject] = useState(defaultEmailMeta.subject);
  const [body, setBody] = useState(defaultEmailMeta.body);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const generated = useMemo(
    () => buildClinicalReportPDF(profile, medications, treatments, records),
    [profile, medications, treatments, records]
  );

  const canShareFiles = useMemo(() => {
    try {
      return (
        typeof navigator !== 'undefined' &&
        typeof navigator.canShare === 'function' &&
        navigator.canShare({ files: [generated.file] })
      );
    } catch {
      return false;
    }
  }, [generated.file]);

  const persistRecipient = (email: string) => {
    try {
      if (email.trim()) {
        localStorage.setItem(LAST_EMAIL_KEY, email.trim());
      }
    } catch {
      // Ignore storage errors
    }
  };

  const handleDownloadOnly = () => {
    generated.doc.save(generated.fileName);
    setStatusMessage(`Archivo descargado: ${generated.fileName}`);
    onNotified('Informe PDF generado y descargado');
  };

  const handleSendViaEmailClient = (e: React.FormEvent) => {
    e.preventDefault();
    const to = recipientEmail.trim();
    persistRecipient(to);

    // Download PDF first so the user has the file ready to attach
    generated.doc.save(generated.fileName);

    const params = new URLSearchParams();
    if (subject.trim()) params.set('subject', subject.trim());
    if (body.trim()) params.set('body', body.trim());
    // URLSearchParams encodes spaces as '+', email clients prefer '%20'
    const queryString = params.toString().replace(/\+/g, '%20');
    const mailtoUrl = `mailto:${encodeURIComponent(to)}${queryString ? `?${queryString}` : ''}`;

    const link = document.createElement('a');
    link.href = mailtoUrl;
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    setStatusMessage(
      `PDF descargado (${generated.fileName}). Adjuntalo en el correo que se abrió.`
    );
    onNotified('PDF descargado y cliente de email abierto');
  };

  const handleNativeShareWithAttachment = async () => {
    persistRecipient(recipientEmail);
    try {
      await navigator.share({
        title: subject.trim() || defaultEmailMeta.subject,
        text: body.trim() || defaultEmailMeta.body,
        files: [generated.file],
      });
      setStatusMessage('PDF compartido correctamente con la aplicación seleccionada.');
      onNotified('PDF compartido');
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        return;
      }
      // Fallback to download + mailto
      generated.doc.save(generated.fileName);
      setStatusMessage(
        `No se pudo abrir el menú nativo para adjuntar. Se descargó ${generated.fileName}.`
      );
    }
  };

  const activeTreatmentsCount = treatments.filter((t) => t.active).length;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 p-0 backdrop-blur-sm sm:items-center sm:p-4">
      <div className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-t-3xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900 sm:rounded-2xl">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4 dark:border-slate-800">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
              Exportar ficha clínica en PDF
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              {profile.name} · {activeTreatmentsCount} tratamiento(s) ·{' '}
              {medications.length} medicamento(s) · {records.length} entrada(s)
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* File preview + direct download */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/90 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/60">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-400">
              <FileText className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="truncate font-mono text-xs font-semibold text-slate-900 dark:text-slate-100">
                {generated.fileName}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Documento A4 listo para imprimir, guardar o enviar
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleDownloadOnly}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-500 whitespace-nowrap"
          >
            <Download className="h-4 w-4" />
            Descargar PDF
          </button>
        </div>

        {statusMessage && (
          <div
            role="status"
            className="mt-4 flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50/80 px-3.5 py-2.5 text-xs font-medium text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/35 dark:text-emerald-300"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{statusMessage}</span>
          </div>
        )}

        {/* Email sending form */}
        <form onSubmit={handleSendViaEmailClient} className="mt-5 space-y-4">
          <div className="flex items-center gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
            <Mail className="h-4 w-4 text-blue-600 dark:text-blue-400" />
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Enviar por email
            </h3>
          </div>

          <div>
            <label
              htmlFor="pdf-email-to"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Correo del destinatario (médico, familiar o propio)
            </label>
            <input
              id="pdf-email-to"
              type="email"
              value={recipientEmail}
              onChange={(e) => setRecipientEmail(e.target.value)}
              placeholder="Ej. medico@clinica.com"
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:bg-white dark:focus:bg-slate-950 focus:outline-none dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-100"
            />
          </div>

          <div>
            <label
              htmlFor="pdf-email-subject"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Asunto
            </label>
            <input
              id="pdf-email-subject"
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:bg-white dark:focus:bg-slate-950 focus:outline-none dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-100"
            />
          </div>

          <div>
            <label
              htmlFor="pdf-email-body"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Mensaje del correo
            </label>
            <textarea
              id="pdf-email-body"
              rows={4}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-xs leading-relaxed text-slate-900 focus:border-blue-600 focus:bg-white dark:focus:bg-slate-950 focus:outline-none dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-100"
            />
          </div>

          <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
            {canShareFiles
              ? 'Podés adjuntar el PDF directamente desde el menú compartir de tu dispositivo o abrir tu app de correo con el archivo ya descargado.'
              : 'Al enviar, se descargará el PDF en tu equipo y se abrirá tu aplicación de correo con el destinatario y el resumen ya completados para que adjuntes el archivo.'}
          </p>

          <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-slate-100 pt-4 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              Cerrar
            </button>

            {canShareFiles && (
              <button
                type="button"
                onClick={handleNativeShareWithAttachment}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-4 py-2 text-sm font-semibold text-blue-700 transition-colors hover:bg-blue-100 dark:border-blue-800 dark:bg-blue-950/50 dark:text-blue-300 dark:hover:bg-blue-900/60"
              >
                <Share2 className="h-4 w-4" />
                Adjuntar y compartir PDF
              </button>
            )}

            <button
              type="submit"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-blue-600 px-5 py-2 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-blue-700"
            >
              <Mail className="h-4 w-4" />
              Enviar por email
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
