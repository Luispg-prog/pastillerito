import React, {useMemo, useState} from 'react';
import {
  Check,
  ChevronDown,
  Copy,
  Download,
  Edit3,
  Eye,
  FileDown,
  FileText,
  FolderArchive,
  FolderOpen,
  Paperclip,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import {ClinicalAttachment, ClinicalEntry, ClinicalEntryType, Profile} from '../types';
import {getClinicalVitalItems} from '../utils/clinicalVitals';
import {formatFileSize, getAttachmentRecord} from '../utils/fileDb';
import {exportClinicalHistoryPdf} from '../utils/pdfExport';
import {PreviewableAttachment} from './FileViewerModal';

interface ClinicalHistoryViewProps {
  profile: Profile;
  entries: ClinicalEntry[];
  onCreateEntry: () => void;
  onEditEntry: (entry: ClinicalEntry) => void;
  onDeleteEntry: (entryId: string) => void;
  onViewAttachment: (
    attachments: PreviewableAttachment[],
    selectedId: string,
    title: string,
    date: string
  ) => void;
}

const TYPE_LABELS: Record<ClinicalEntryType, string> = {
  estudio: 'Estudio / Laboratorio',
  consulta: 'Consulta médica',
  diagnostico: 'Diagnóstico',
  receta: 'Receta',
  vacuna: 'Vacuna',
  urgencia: 'Guardia / Urgencia',
  otro: 'Otro',
};

const FILTER_OPTIONS: {value: 'todos' | ClinicalEntryType; label: string}[] = [
  {value: 'todos', label: 'Todos'},
  {value: 'estudio', label: 'Estudios'},
  {value: 'consulta', label: 'Consultas'},
  {value: 'receta', label: 'Recetas'},
  {value: 'diagnostico', label: 'Diagnósticos'},
  {value: 'vacuna', label: 'Vacunas'},
];

interface ArchivedFileRow {
  attachment: ClinicalAttachment;
  entry: ClinicalEntry;
}

export const ClinicalHistoryView: React.FC<ClinicalHistoryViewProps> = ({
  profile,
  entries,
  onCreateEntry,
  onEditEntry,
  onDeleteEntry,
  onViewAttachment,
}) => {
  const [viewMode, setViewMode] = useState<'entradas' | 'carpeta'>('entradas');
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'todos' | ClinicalEntryType>('todos');
  const [mobileFilterMenuOpen, setMobileFilterMenuOpen] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...entries]
      .sort((a, b) => b.date.localeCompare(a.date))
      .filter((entry) => {
        if (typeFilter !== 'todos' && entry.type !== typeFilter) return false;
        if (!q) return true;
        const attMatch = entry.attachments.some(
          (att) =>
            att.fileName.toLowerCase().includes(q) ||
            att.filePath.toLowerCase().includes(q) ||
            att.studyReference.toLowerCase().includes(q)
        );
        const vitalsMatch = getClinicalVitalItems(entry.vitals).some(
          (item) =>
            item.label.toLowerCase().includes(q) ||
            item.value.toLowerCase().includes(q)
        );
        return (
          entry.title.toLowerCase().includes(q) ||
          entry.doctor.toLowerCase().includes(q) ||
          entry.specialty.toLowerCase().includes(q) ||
          entry.institution.toLowerCase().includes(q) ||
          entry.studyReference.toLowerCase().includes(q) ||
          entry.summary.toLowerCase().includes(q) ||
          vitalsMatch ||
          attMatch
        );
      });
  }, [entries, search, typeFilter]);

  const archivedFiles = useMemo<ArchivedFileRow[]>(() => {
    const q = search.trim().toLowerCase();
    const rows: ArchivedFileRow[] = [];
    for (const entry of [...entries].sort((a, b) => b.date.localeCompare(a.date))) {
      for (const attachment of entry.attachments) {
        if (q) {
          const matches =
            attachment.fileName.toLowerCase().includes(q) ||
            attachment.filePath.toLowerCase().includes(q) ||
            entry.title.toLowerCase().includes(q) ||
            attachment.studyReference.toLowerCase().includes(q);
          if (!matches) continue;
        }
        rows.push({attachment, entry});
      }
    }
    return rows;
  }, [entries, search]);

  const totalAttachments = useMemo(
    () => entries.reduce((acc, item) => acc + item.attachments.length, 0),
    [entries]
  );

  const totalBytes = useMemo(
    () =>
      entries.reduce(
        (acc, entry) => acc + entry.attachments.reduce((s, a) => s + (a.size || 0), 0),
        0
      ),
    [entries]
  );

  const handleCopyPath = async (id: string, path: string) => {
    try {
      await navigator.clipboard.writeText(path);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleDownloadAttachment = async (att: ClinicalAttachment) => {
    const rec = await getAttachmentRecord(att.id);
    if (!rec?.blob) return;
    const url = URL.createObjectURL(rec.blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = att.fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className="space-y-6">
      {/* Header & Actions */}
      <div className="flex flex-col gap-3.5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-4">
        <div className="min-w-0">
          <h1 className="text-xl font-bold leading-tight tracking-tight text-slate-900 dark:text-slate-100 sm:text-2xl">
            Historia Clínica
          </h1>
          <p className="mt-1 text-[13px] leading-snug text-slate-500 dark:text-slate-400 sm:text-sm">
            {entries.length} registros · {totalAttachments} archivos adjuntos ({formatFileSize(totalBytes)}) para {profile.name}
          </p>
        </div>

        <div className="mx-auto grid w-full grid-cols-2 items-stretch gap-2.5 sm:mx-0 sm:flex sm:w-auto sm:flex-wrap sm:items-center">
          <button
            type="button"
            onClick={() => exportClinicalHistoryPdf(profile, filtered)}
            disabled={filtered.length === 0}
            className="inline-flex min-h-[48px] w-full items-center justify-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50/70 px-3 py-2 text-center text-[13px] font-semibold leading-tight text-blue-700 hover:bg-blue-100/80 disabled:opacity-50 dark:border-blue-800/70 dark:bg-blue-950/40 dark:text-blue-300 dark:hover:bg-blue-900/50 sm:h-11 sm:min-h-0 sm:w-auto sm:gap-2 sm:px-4 sm:py-0 sm:text-sm sm:whitespace-nowrap"
          >
            <FileDown className="h-4 w-4 shrink-0" />
            <span>Exportar PDF</span>
          </button>
          <button
            type="button"
            onClick={onCreateEntry}
            className="inline-flex min-h-[48px] w-full items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-3 py-2 text-center text-[13px] font-semibold leading-tight text-white hover:bg-blue-700 sm:h-11 sm:min-h-0 sm:w-auto sm:gap-2 sm:px-4 sm:py-0 sm:text-sm sm:whitespace-nowrap"
          >
            <Plus className="h-4 w-4 shrink-0" />
            <span>Nueva entrada clínica</span>
          </button>
        </div>
      </div>

      {/* View Switcher + Filter & Search Toolbar */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex w-full flex-col gap-1 rounded-xl bg-slate-100 p-1 sm:w-auto sm:flex-row sm:items-center sm:self-start dark:bg-slate-800">
            <button
              type="button"
              onClick={() => setViewMode('entradas')}
              className={`inline-flex w-full items-center justify-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap sm:w-auto sm:justify-start sm:py-1.5 ${
                viewMode === 'entradas'
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              <FileText className="h-3.5 w-3.5" />
              Entradas clínicas ({entries.length})
            </button>
            <button
              type="button"
              onClick={() => setViewMode('carpeta')}
              className={`inline-flex w-full items-center justify-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap sm:w-auto sm:justify-start sm:py-1.5 ${
                viewMode === 'carpeta'
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              <FolderArchive className="h-3.5 w-3.5" />
              Archivos adjuntos ({totalAttachments})
            </button>
          </div>

          <div className="relative flex-1 lg:max-w-md">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar estudio, médico, protocolo o ruta de archivo..."
              className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:focus:bg-slate-900"
            />
          </div>
        </div>

        {viewMode === 'entradas' && (() => {
          const selectedOption =
            FILTER_OPTIONS.find((opt) => opt.value === typeFilter) ?? FILTER_OPTIONS[0];
          const getCount = (value: 'todos' | ClinicalEntryType) =>
            value === 'todos'
              ? entries.length
              : entries.filter((entry) => entry.type === value).length;

          return (
            <>
              {/* Mobile collapsible dropdown list */}
              <div className="sm:hidden">
                <button
                  type="button"
                  onClick={() => setMobileFilterMenuOpen((prev) => !prev)}
                  aria-expanded={mobileFilterMenuOpen}
                  className="flex h-10 w-full items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-xs font-semibold text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700/70"
                >
                  <span>
                    Categoría:{' '}
                    <strong className="text-blue-600 dark:text-blue-400">
                      {selectedOption.label} ({getCount(selectedOption.value)})
                    </strong>
                  </span>
                  <ChevronDown
                    className={`h-4 w-4 text-slate-500 transition-transform duration-200 ${
                      mobileFilterMenuOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {mobileFilterMenuOpen && (
                  <div className="mt-1.5 flex flex-col gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1.5 dark:border-slate-700 dark:bg-slate-800">
                    {FILTER_OPTIONS.map((opt) => {
                      const active = typeFilter === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => {
                            setTypeFilter(opt.value);
                            setMobileFilterMenuOpen(false);
                          }}
                          className={`flex h-9 w-full items-center justify-between rounded-lg px-3 text-xs font-semibold transition-colors ${
                            active
                              ? 'bg-blue-600 text-white shadow-sm'
                              : 'text-slate-700 hover:bg-slate-200/70 dark:text-slate-200 dark:hover:bg-slate-700/70'
                          }`}
                        >
                          <span>{opt.label}</span>
                          <span className="font-mono tabular-nums">({getCount(opt.value)})</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Desktop / tablet horizontal filter bar */}
              <div className="hidden sm:flex items-center gap-1 overflow-x-auto rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
                {FILTER_OPTIONS.map((opt) => {
                  const active = typeFilter === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setTypeFilter(opt.value)}
                      className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                        active
                          ? 'bg-blue-600 text-white shadow-sm'
                          : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </>
          );
        })()}
      </div>

      {/* Mode 1: Archived Files View */}
      {viewMode === 'carpeta' ? (
        <div className="space-y-4">
          {archivedFiles.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white px-6 py-12 text-center dark:border-slate-800 dark:bg-slate-900">
              <FolderArchive className="mx-auto h-10 w-10 text-slate-300 dark:text-slate-600" />
              <h3 className="mt-3 text-base font-bold text-slate-900 dark:text-slate-100">
                No hay archivos adjuntos todavía
              </h3>
              <p className="mx-auto mt-1 max-w-md text-sm text-slate-500 dark:text-slate-400">
                Al crear una nueva entrada clínica y adjuntar estudios o recetas, aparecerán listados aquí para verlos cuando quieras.
              </p>
              <button
                type="button"
                onClick={onCreateEntry}
                className="mt-5 inline-flex h-11 items-center gap-2 rounded-xl bg-blue-600 px-5 text-sm font-semibold text-white hover:bg-blue-700"
              >
                <Plus className="h-4 w-4" />
                Adjuntar primer archivo
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-200 overflow-hidden rounded-2xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
              {archivedFiles.map(({attachment, entry}) => (
                <div
                  key={`${entry.id}_${attachment.id}`}
                  className="flex flex-wrap items-center justify-between gap-4 p-4 hover:bg-slate-50/60 dark:hover:bg-slate-800/30"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span className="font-mono tabular-nums font-semibold text-slate-700 dark:text-slate-300">
                        {entry.date}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="truncate font-medium text-slate-700 dark:text-slate-300">
                        {entry.title}
                      </span>
                      {attachment.size > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">{formatFileSize(attachment.size)}</span>
                        </>
                      )}
                    </div>
                    <p className="mt-1 truncate text-sm font-bold text-slate-900 dark:text-slate-100">
                      {attachment.fileName}
                    </p>
                    <p className="mt-0.5 flex items-center gap-1.5 font-mono text-[11px] text-slate-500 dark:text-slate-400">
                      <FolderOpen className="h-3.5 w-3.5 shrink-0 text-blue-600 dark:text-blue-400" />
                      <span className="truncate" title={attachment.filePath}>
                        {attachment.filePath || attachment.fileName}
                      </span>
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        handleCopyPath(attachment.id, attachment.filePath || attachment.fileName)
                      }
                      title="Copiar ruta"
                      className="inline-flex h-9 items-center gap-1 rounded-lg border border-blue-200 bg-blue-50/70 px-2.5 text-xs font-medium text-blue-700 hover:bg-blue-100/80 dark:border-blue-800/70 dark:bg-blue-950/40 dark:text-blue-300 dark:hover:bg-blue-900/50"
                    >
                      {copiedId === attachment.id ? (
                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                      <span className="hidden sm:inline">Ruta</span>
                    </button>
                    {attachment.hasStoredBlob && (
                      <button
                        type="button"
                        onClick={() => handleDownloadAttachment(attachment)}
                        title="Descargar archivo"
                        className="flex h-9 w-9 items-center justify-center rounded-lg border border-blue-200 bg-blue-50/70 text-blue-700 hover:bg-blue-100/80 dark:border-blue-800/70 dark:bg-blue-950/40 dark:text-blue-300 dark:hover:bg-blue-900/50"
                      >
                        <Download className="h-3.5 w-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        onViewAttachment(entry.attachments, attachment.id, entry.title, entry.date)
                      }
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-blue-600 px-3 text-xs font-semibold text-white hover:bg-blue-700 whitespace-nowrap"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      Ver archivo
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white px-6 py-12 text-center dark:border-slate-800 dark:bg-slate-900">
          <FileText className="mx-auto h-10 w-10 text-slate-300 dark:text-slate-600" />
          <h3 className="mt-3 text-base font-bold text-slate-900 dark:text-slate-100">
            {entries.length === 0
              ? 'Todavía no hay entradas clínicas registradas'
              : 'Sin resultados para este filtro'}
          </h3>
          <p className="mx-auto mt-1 max-w-md text-sm text-slate-500 dark:text-slate-400">
            {entries.length === 0
              ? 'Crea la primera entrada clínica y adjunta estudios o recetas para verlos cuando quieras.'
              : 'Prueba cambiando el término de búsqueda o seleccionando otro tipo de entrada.'}
          </p>
          <button
            type="button"
            onClick={onCreateEntry}
            className="mt-5 inline-flex h-11 items-center gap-2 rounded-xl bg-blue-600 px-5 text-sm font-semibold text-white hover:bg-blue-700"
          >
            <Plus className="h-4 w-4" />
            Nueva entrada clínica
          </button>
        </div>
      ) : (
        <div className="divide-y divide-slate-200 overflow-hidden rounded-2xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
          {filtered.map((entry) => (
            <article key={entry.id} className="p-5 transition-colors hover:bg-slate-50/50 dark:hover:bg-slate-800/30">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0 flex-1">
                  {/* Unboxed metadata row */}
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span className="font-mono font-semibold tabular-nums text-slate-700 dark:text-slate-300">
                      {entry.date}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-semibold text-blue-600 dark:text-blue-400">
                      {TYPE_LABELS[entry.type]}
                    </span>
                    {entry.specialty && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{entry.specialty}</span>
                      </>
                    )}
                    {entry.doctor && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{entry.doctor}</span>
                      </>
                    )}
                    {entry.institution && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{entry.institution}</span>
                      </>
                    )}
                  </div>

                  <h3 className="mt-1.5 text-base font-bold text-slate-900 dark:text-slate-100">
                    {entry.title}
                  </h3>

                  {entry.studyReference && (
                    <p className="mt-1 text-xs font-medium text-slate-600 dark:text-slate-300">
                      Referencia de estudio: <span className="font-mono">{entry.studyReference}</span>
                    </p>
                  )}

                  {(() => {
                    const vitalItems = getClinicalVitalItems(entry.vitals);
                    if (vitalItems.length === 0) return null;
                    const numericItems = vitalItems.filter((item) => item.key !== 'vaccines');
                    const vaccineItem = vitalItems.find((item) => item.key === 'vaccines');
                    return (
                      <div className="mt-2.5 space-y-1.5 rounded-xl border border-slate-200/80 bg-slate-50/70 px-3 py-2.5 dark:border-slate-800 dark:bg-slate-950/50">
                        {numericItems.length > 0 && (
                          <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1.5">
                            {numericItems.map((item) => (
                              <div key={item.key} className="flex items-baseline gap-1.5 text-xs">
                                <span className="text-slate-500 dark:text-slate-400">
                                  {item.label}:
                                </span>
                                <span className="font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                                  {item.value}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                        {vaccineItem && (
                          <p className="text-xs leading-snug text-slate-700 dark:text-slate-300">
                            <span className="text-slate-500 dark:text-slate-400">
                              {vaccineItem.label}:{' '}
                            </span>
                            <span className="font-medium text-slate-900 dark:text-slate-100">
                              {vaccineItem.value}
                            </span>
                          </p>
                        )}
                      </div>
                    );
                  })()}

                  {entry.summary && (
                    <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                      {entry.summary}
                    </p>
                  )}
                </div>

                {/* Entry actions */}
                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onEditEntry(entry)}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50/70 px-3 text-xs font-semibold text-blue-700 hover:bg-blue-100/80 dark:border-blue-800/70 dark:bg-blue-950/40 dark:text-blue-300 dark:hover:bg-blue-900/50"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    Editar
                  </button>

                  {confirmDeleteId === entry.id ? (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          onDeleteEntry(entry.id);
                          setConfirmDeleteId(null);
                        }}
                        className="h-9 rounded-lg bg-red-600 px-3 text-xs font-semibold text-white hover:bg-red-700"
                      >
                        Confirmar
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="h-9 rounded-lg border border-slate-200 px-2.5 text-xs font-medium text-slate-600 dark:border-slate-700 dark:text-slate-300"
                      >
                        No
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(entry.id)}
                      aria-label={`Eliminar ${entry.title}`}
                      className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:border-red-200 hover:bg-red-50 hover:text-red-600 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-red-950/40 dark:hover:text-red-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {/* Attachments & Saved File Paths */}
              {entry.attachments.length > 0 && (
                <div className="mt-4 space-y-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
                    <Paperclip className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                    <span>Archivos adjuntos y rutas guardadas ({entry.attachments.length})</span>
                  </div>

                  <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
                    {entry.attachments.map((att) => (
                      <div
                        key={att.id}
                        className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/80 px-3.5 py-2.5 dark:border-slate-800 dark:bg-slate-950/60"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <FileText className="h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400" />
                            <span className="truncate text-xs font-semibold text-slate-900 dark:text-slate-100">
                              {att.fileName}
                            </span>
                            {att.size > 0 && (
                              <span className="shrink-0 font-mono text-[11px] tabular-nums text-slate-400">
                                {formatFileSize(att.size)}
                              </span>
                            )}
                          </div>
                          <div className="mt-1 flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                            <FolderOpen className="h-3 w-3 shrink-0" />
                            <span className="truncate font-mono" title={att.filePath}>
                              {att.filePath || att.fileName}
                            </span>
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleCopyPath(att.id, att.filePath || att.fileName)}
                            title="Copiar dirección path"
                            className="flex h-9 w-9 items-center justify-center rounded-lg border border-blue-200 bg-blue-50/70 text-blue-700 hover:bg-blue-100/80 dark:border-blue-800/70 dark:bg-blue-950/40 dark:text-blue-300 dark:hover:bg-blue-900/50"
                          >
                            {copiedId === att.id ? (
                              <Check className="h-3.5 w-3.5 text-emerald-600" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              onViewAttachment(entry.attachments, att.id, entry.title, entry.date)
                            }
                            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-blue-600 px-3 text-xs font-semibold text-white hover:bg-blue-700 whitespace-nowrap"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            Ver archivo
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
};
