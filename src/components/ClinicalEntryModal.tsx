import React, {useRef, useState} from 'react';
import {
  Activity,
  Eye,
  FileText,
  FolderSearch,
  Paperclip,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {ClinicalAttachment, ClinicalEntry, ClinicalEntryType} from '../types';
import {normalizeClinicalVitals} from '../utils/clinicalVitals';
import {buildInternalArchivePath, formatFileSize} from '../utils/fileDb';
import {createId, getTodayIsoDate} from '../utils/storage';
import {PreviewableAttachment} from './FileViewerModal';

export interface DraftAttachment extends PreviewableAttachment {
  pendingFile?: File;
}

interface ClinicalEntryModalProps {
  initialEntry?: ClinicalEntry | null;
  onSave: (
    entryData: Omit<ClinicalEntry, 'id' | 'profileId' | 'createdAt' | 'updatedAt'>,
    draftAttachments: DraftAttachment[],
    removedAttachmentIds: string[]
  ) => Promise<void>;
  onClose: () => void;
  onPreviewAttachment: (attachments: DraftAttachment[], selectedId: string, title: string, date: string) => void;
}

const ENTRY_TYPES: {value: ClinicalEntryType; label: string}[] = [
  {value: 'estudio', label: 'Estudio / Laboratorio'},
  {value: 'consulta', label: 'Consulta médica'},
  {value: 'diagnostico', label: 'Diagnóstico'},
  {value: 'receta', label: 'Receta / Indicación'},
  {value: 'vacuna', label: 'Vacunación'},
  {value: 'urgencia', label: 'Guardia / Urgencia'},
  {value: 'otro', label: 'Otro registro'},
];

const NUMERIC_INPUT_BASE_CLASS =
  'h-10 w-full min-w-0 rounded-xl border border-slate-200 bg-white px-3 font-mono text-base tabular-nums text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:border-blue-500 focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 sm:text-sm';

function toNumericInputValue(raw: string | undefined, allowDecimal: boolean): string {
  if (!raw) return '';
  const normalized = raw.replace(',', '.');
  const match = normalized.match(allowDecimal ? /\d+(?:\.\d+)?/ : /\d+/);
  return match ? match[0] : '';
}

function parseBloodPressure(raw?: string): {systolic: string; diastolic: string} {
  if (!raw) return {systolic: '', diastolic: ''};
  const pairMatch = raw.match(/(\d+)\s*\/\s*(\d+)/);
  if (pairMatch) {
    return {systolic: pairMatch[1], diastolic: pairMatch[2]};
  }
  const singleMatch = raw.match(/\d+/);
  return {systolic: singleMatch ? singleMatch[0] : '', diastolic: ''};
}

export const ClinicalEntryModal: React.FC<ClinicalEntryModalProps> = ({
  initialEntry,
  onSave,
  onClose,
  onPreviewAttachment,
}) => {
  const [date, setDate] = useState(initialEntry?.date || getTodayIsoDate());
  const [type, setType] = useState<ClinicalEntryType>(initialEntry?.type || 'estudio');
  const [title, setTitle] = useState(initialEntry?.title || '');
  const [specialty, setSpecialty] = useState(initialEntry?.specialty || '');
  const [doctor, setDoctor] = useState(initialEntry?.doctor || '');
  const [institution, setInstitution] = useState(initialEntry?.institution || '');
  const [studyReference, setStudyReference] = useState(initialEntry?.studyReference || '');
  const [summary, setSummary] = useState(initialEntry?.summary || '');

  const initialBp = parseBloodPressure(initialEntry?.vitals?.bloodPressure);
  const [weight, setWeight] = useState(toNumericInputValue(initialEntry?.vitals?.weight, true));
  const [height, setHeight] = useState(toNumericInputValue(initialEntry?.vitals?.height, true));
  const [bpSystolic, setBpSystolic] = useState(initialBp.systolic);
  const [bpDiastolic, setBpDiastolic] = useState(initialBp.diastolic);
  const [oxygenSaturation, setOxygenSaturation] = useState(
    toNumericInputValue(initialEntry?.vitals?.oxygenSaturation, false)
  );
  const [heartRate, setHeartRate] = useState(
    toNumericInputValue(initialEntry?.vitals?.heartRate, false)
  );
  const [temperature, setTemperature] = useState(
    toNumericInputValue(initialEntry?.vitals?.temperature, true)
  );
  const [glucose, setGlucose] = useState(toNumericInputValue(initialEntry?.vitals?.glucose, false));
  const [vaccines, setVaccines] = useState(initialEntry?.vitals?.vaccines || '');

  const [attachments, setAttachments] = useState<DraftAttachment[]>(
    initialEntry?.attachments.map((att) => ({...att})) ?? []
  );
  const [removedIds, setRemovedIds] = useState<string[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const buildResolvedPath = (file: File): string => {
    const fileWithPath = file as File & {path?: string; webkitRelativePath?: string};
    if (fileWithPath.path && fileWithPath.path.trim().length > 0) {
      return fileWithPath.path;
    }
    if (fileWithPath.webkitRelativePath && fileWithPath.webkitRelativePath.trim().length > 0) {
      return buildInternalArchivePath(file.name, undefined, fileWithPath.webkitRelativePath);
    }
    return buildInternalArchivePath(file.name);
  };

  const ingestFiles = (fileList: FileList | File[]) => {
    const incoming = Array.from(fileList).filter(
      (f) => f.name !== '.DS_Store' && f.name !== 'Thumbs.db'
    );
    if (incoming.length === 0) return;

    const newDrafts: DraftAttachment[] = incoming.map((file) => {
      const resolvedPath = buildResolvedPath(file);
      return {
        id: createId('att'),
        fileName: file.name,
        filePath: resolvedPath,
        mimeType: file.type || 'application/octet-stream',
        size: file.size,
        studyReference: studyReference.trim(),
        addedAt: new Date().toISOString(),
        hasStoredBlob: true,
        pendingFile: file,
      };
    });

    setAttachments((prev) => [...prev, ...newDrafts]);
    if (!title.trim() && incoming.length === 1) {
      const cleanName = incoming[0].name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ');
      setTitle(cleanName);
    }
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      ingestFiles(e.target.files);
      e.target.value = '';
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      ingestFiles(e.dataTransfer.files);
    }
  };

  const updateAttachmentField = (
    id: string,
    field: 'filePath' | 'studyReference',
    value: string
  ) => {
    setAttachments((prev) =>
      prev.map((att) => (att.id === id ? {...att, [field]: value} : att))
    );
  };

  const handleRemoveAttachment = (att: DraftAttachment) => {
    setAttachments((prev) => prev.filter((item) => item.id !== att.id));
    if (!att.pendingFile && att.hasStoredBlob) {
      setRemovedIds((prev) => [...prev, att.id]);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setErrorMsg('Ingresa un título para la entrada clínica.');
      return;
    }
    setErrorMsg(null);
    setSaving(true);
    try {
      const normalizedAttachments: ClinicalAttachment[] = attachments.map(
        ({pendingFile: _pf, ...rest}) => ({
          ...rest,
          filePath: rest.filePath.trim() || rest.fileName,
          studyReference: rest.studyReference || studyReference.trim(),
        })
      );
      const cleanSys = bpSystolic.trim();
      const cleanDia = bpDiastolic.trim();
      const bloodPressure =
        cleanSys && cleanDia ? `${cleanSys}/${cleanDia}` : cleanSys || cleanDia;

      const vitals = normalizeClinicalVitals({
        weight,
        height,
        bloodPressure,
        oxygenSaturation,
        heartRate,
        temperature,
        glucose,
        vaccines,
      });
      await onSave(
        {
          date,
          type,
          title: title.trim(),
          specialty: specialty.trim(),
          doctor: doctor.trim(),
          institution: institution.trim(),
          studyReference: studyReference.trim(),
          summary: summary.trim(),
          vitals,
          attachments: normalizedAttachments,
        },
        attachments,
        removedIds
      );
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'No se pudo guardar la entrada clínica.');
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/70 sm:p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={initialEntry ? 'Editar entrada clínica' : 'Nueva entrada clínica'}
    >
      <div className="flex max-h-[94vh] w-full max-w-3xl flex-col overflow-hidden rounded-t-3xl sm:rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
              {initialEntry ? 'Editar entrada clínica' : 'Nueva entrada clínica'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Registra consultas, estudios de laboratorio o recetas con archivo adjunto y ruta guardada.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 space-y-5 overflow-x-hidden overflow-y-auto px-4 py-4 sm:px-5 sm:py-5">
          {errorMsg && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
              {errorMsg}
            </div>
          )}

          {/* Core clinical metadata */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Fecha
              </label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
                className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 font-mono text-sm text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Tipo de entrada
              </label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as ClinicalEntryType)}
                className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              >
                {ENTRY_TYPES.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Título o motivo de la entrada *
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ej: Análisis de sangre completo / Radiografía de tórax"
              required
              className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Especialidad
              </label>
              <input
                type="text"
                value={specialty}
                onChange={(e) => setSpecialty(e.target.value)}
                placeholder="Ej: Cardiología"
                className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Profesional / Médico
              </label>
              <input
                type="text"
                value={doctor}
                onChange={(e) => setDoctor(e.target.value)}
                placeholder="Ej: Dra. Sofía Méndez"
                className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Centro / Laboratorio
              </label>
              <input
                type="text"
                value={institution}
                onChange={(e) => setInstitution(e.target.value)}
                placeholder="Ej: Diagnóstico Norte"
                className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>
          </div>

          {/* Dedicated Section: Signos vitales y vacunas */}
          <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/60">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Activity className="h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Signos vitales y vacunas
                </h3>
              </div>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Opcional
              </span>
            </div>

            <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="min-w-0">
                <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Peso (kg)
                </label>
                <input
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="any"
                  value={weight}
                  onChange={(e) => setWeight(e.target.value)}
                  placeholder="Ej: 72.5"
                  className={NUMERIC_INPUT_BASE_CLASS}
                />
              </div>

              <div className="min-w-0">
                <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Altura (cm)
                </label>
                <input
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="any"
                  value={height}
                  onChange={(e) => setHeight(e.target.value)}
                  placeholder="Ej: 174"
                  className={NUMERIC_INPUT_BASE_CLASS}
                />
              </div>

              <div className="col-span-2 min-w-0 sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  TA (mmHg)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    min="0"
                    step="1"
                    aria-label="TA sistólica (mmHg)"
                    value={bpSystolic}
                    onChange={(e) => setBpSystolic(e.target.value)}
                    placeholder="Sist. 120"
                    className={`${NUMERIC_INPUT_BASE_CLASS} text-center`}
                  />
                  <span
                    aria-hidden="true"
                    className="shrink-0 font-mono text-base font-semibold text-slate-400 dark:text-slate-500"
                  >
                    /
                  </span>
                  <input
                    type="number"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    min="0"
                    step="1"
                    aria-label="TA diastólica (mmHg)"
                    value={bpDiastolic}
                    onChange={(e) => setBpDiastolic(e.target.value)}
                    placeholder="Diast. 80"
                    className={`${NUMERIC_INPUT_BASE_CLASS} text-center`}
                  />
                </div>
              </div>

              <div className="min-w-0">
                <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Sat (%)
                </label>
                <input
                  type="number"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  min="0"
                  max="100"
                  step="1"
                  value={oxygenSaturation}
                  onChange={(e) => setOxygenSaturation(e.target.value)}
                  placeholder="Ej: 98"
                  className={NUMERIC_INPUT_BASE_CLASS}
                />
              </div>

              <div className="min-w-0">
                <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  FC (lpm)
                </label>
                <input
                  type="number"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  min="0"
                  step="1"
                  value={heartRate}
                  onChange={(e) => setHeartRate(e.target.value)}
                  placeholder="Ej: 72"
                  className={NUMERIC_INPUT_BASE_CLASS}
                />
              </div>

              <div className="min-w-0">
                <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Temperatura (°C)
                </label>
                <input
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="any"
                  value={temperature}
                  onChange={(e) => setTemperature(e.target.value)}
                  placeholder="Ej: 36.6"
                  className={NUMERIC_INPUT_BASE_CLASS}
                />
              </div>

              <div className="min-w-0">
                <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Glucosa (mg/dL)
                </label>
                <input
                  type="number"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  min="0"
                  step="1"
                  value={glucose}
                  onChange={(e) => setGlucose(e.target.value)}
                  placeholder="Ej: 95"
                  className={NUMERIC_INPUT_BASE_CLASS}
                />
              </div>

              <div className="col-span-2 min-w-0 sm:col-span-4">
                <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Vacunas
                </label>
                <input
                  type="text"
                  value={vaccines}
                  onChange={(e) => setVaccines(e.target.value)}
                  placeholder="Ej: Antigripal 2026, Tétanos refuerzo"
                  className="h-10 w-full min-w-0 rounded-xl border border-slate-200 bg-white px-3 text-base text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 sm:text-sm"
                />
              </div>
            </div>
          </div>

          {/* Dedicated Section: Referencia de estudio / archivo adjunto */}
          <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/60">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Paperclip className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Referencia de estudio / archivo adjunto
                </h3>
              </div>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Guardado offline + ruta (path)
              </span>
            </div>

            <div className="mt-3">
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Referencia / Código de estudio
              </label>
              <input
                type="text"
                value={studyReference}
                onChange={(e) => setStudyReference(e.target.value)}
                placeholder="Ej: Protocolo #LB-2026-8841"
                className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
            </div>

            {/* Hidden file picker */}
            <input
              ref={fileInputRef}
              type="file"
              multiple
              onChange={handleFileInputChange}
              className="hidden"
            />

            {/* Dropzone + Browse button */}
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              className={`mt-3 rounded-xl border border-dashed p-4 text-center transition-colors ${
                isDragging
                  ? 'border-blue-500 bg-blue-50/70 dark:border-blue-400 dark:bg-blue-950/30'
                  : 'border-slate-300 bg-white dark:border-slate-700 dark:bg-slate-900'
              }`}
            >
              <Upload className="mx-auto h-6 w-6 text-slate-400 dark:text-slate-500" />
              <p className="mt-1.5 text-xs font-medium text-slate-700 dark:text-slate-300">
                Busca el archivo en tu equipo (muestra PDF, imágenes y textos) o arrástralo aquí
              </p>

              <div className="mt-3 flex items-center justify-center">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex h-10 items-center gap-2 rounded-xl bg-blue-600 px-4 text-xs font-semibold text-white hover:bg-blue-700 whitespace-nowrap"
                >
                  <FolderSearch className="h-4 w-4" />
                  Buscar archivo para adjuntar
                </button>
              </div>
            </div>

            {/* Attached files list with editable Path */}
            {attachments.length > 0 && (
              <div className="mt-3 divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
                {attachments.map((att) => (
                  <div key={att.id} className="space-y-2 p-3">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <FileText className="h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400" />
                        <div className="min-w-0">
                          <p className="truncate text-xs font-semibold text-slate-900 dark:text-slate-100">
                            {att.fileName}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            {att.hasStoredBlob ? 'Archivo guardado en app' : 'Solo referencia de ruta'}
                            {att.size > 0 ? ` · ${formatFileSize(att.size)}` : ''}
                          </p>
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        {att.hasStoredBlob && (
                          <button
                            type="button"
                            onClick={() =>
                              onPreviewAttachment(
                                attachments,
                                att.id,
                                title.trim() || 'Vista previa de adjunto',
                                date
                              )
                            }
                            className="inline-flex h-8 items-center gap-1 rounded-lg border border-blue-200 bg-blue-50/70 px-2.5 text-xs font-medium text-blue-700 hover:bg-blue-100/80 dark:border-blue-800/70 dark:bg-blue-950/40 dark:text-blue-300 dark:hover:bg-blue-900/50"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            Ver
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleRemoveAttachment(att)}
                          aria-label={`Quitar ${att.fileName}`}
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40 dark:hover:text-red-400"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <div>
                        <label className="mb-1 block text-[11px] font-medium text-slate-500 dark:text-slate-400">
                          Dirección / Ruta guardada (Path)
                        </label>
                        <input
                          type="text"
                          value={att.filePath}
                          onChange={(e) => updateAttachmentField(att.id, 'filePath', e.target.value)}
                          placeholder="Ej: C:\Estudios\archivo.pdf"
                          className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 font-mono text-[11px] text-slate-800 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] font-medium text-slate-500 dark:text-slate-400">
                          Etiqueta de referencia
                        </label>
                        <input
                          type="text"
                          value={att.studyReference}
                          onChange={(e) =>
                            updateAttachmentField(att.id, 'studyReference', e.target.value)
                          }
                          placeholder="Ej: Informe firmado / Placa frente"
                          className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs text-slate-800 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Resumen, resultados o indicaciones clínicas
            </label>
            <textarea
              rows={3}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="Anota valores relevantes, conclusiones del informe o indicaciones del profesional..."
              className="w-full rounded-xl border border-slate-200 bg-white p-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
          </div>

          {/* Footer actions */}
          <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-4 pb-[max(0.25rem,env(safe-area-inset-bottom))] dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="h-11 rounded-xl border border-slate-200 px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="h-11 rounded-xl bg-blue-600 px-5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
            >
              {saving ? 'Guardando...' : initialEntry ? 'Guardar cambios' : 'Guardar entrada clínica'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
