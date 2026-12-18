import React, {useEffect, useMemo, useState} from 'react';
import {
  Check,
  Copy,
  Download,
  FileCode2,
  FileImage,
  FileSpreadsheet,
  FileText,
  FolderOpen,
  RotateCw,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {ClinicalAttachment} from '../types';
import {blobToDataUrl, formatFileSize, getAttachmentRecord} from '../utils/fileDb';
import {PdfCanvasViewer} from './PdfCanvasViewer';

export interface PreviewableAttachment extends ClinicalAttachment {
  pendingFile?: File;
}

interface FileViewerModalProps {
  attachments: PreviewableAttachment[];
  initialAttachmentId: string;
  entryTitle: string;
  entryDate: string;
  onClose: () => void;
}

export const FileViewerModal: React.FC<FileViewerModalProps> = ({
  attachments,
  initialAttachmentId,
  entryTitle,
  entryDate,
  onClose,
}) => {
  const [selectedId, setSelectedId] = useState(initialAttachmentId);
  const [blob, setBlob] = useState<Blob | null>(null);
  const [imageDataUrl, setImageDataUrl] = useState<string | null>(null);
  const [pdfBuffer, setPdfBuffer] = useState<ArrayBuffer | null>(null);
  const [textContent, setTextContent] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [copiedPath, setCopiedPath] = useState(false);

  const current = useMemo(
    () => attachments.find((a) => a.id === selectedId) ?? attachments[0],
    [attachments, selectedId]
  );

  useEffect(() => {
    setZoom(1);
    setRotation(0);
  }, [selectedId]);

  useEffect(() => {
    let active = true;

    async function loadFile() {
      if (!current) return;
      setLoading(true);
      setErrorMsg(null);
      setTextContent(null);
      setImageDataUrl(null);
      setPdfBuffer(null);
      setBlob(null);

      try {
        let resolvedBlob: Blob | null = null;
        if (current.pendingFile) {
          resolvedBlob = current.pendingFile;
        } else if (current.hasStoredBlob) {
          const rec = await getAttachmentRecord(current.id);
          if (rec?.blob) {
            resolvedBlob = rec.blob;
          }
        }

        if (!active) return;

        if (!resolvedBlob) {
          setErrorMsg(
            current.hasStoredBlob
              ? 'No se encontró el binario almacenado en este navegador. Verifica la ruta guardada o vuelve a adjuntar el archivo.'
              : 'Esta entrada guarda únicamente la ruta / referencia externa del archivo.'
          );
          setLoading(false);
          return;
        }

        setBlob(resolvedBlob);

        const mime = (current.mimeType || resolvedBlob.type || '').toLowerCase();
        const isImg =
          mime.startsWith('image/') ||
          /\.(png|jpe?g|gif|webp|bmp|svg)$/i.test(current.fileName);
        const isPdfDoc = mime === 'application/pdf' || /\.pdf$/i.test(current.fileName);
        const isTextLike =
          mime.startsWith('text/') ||
          mime.includes('json') ||
          mime.includes('xml') ||
          /\.(txt|csv|json|md|log|xml)$/i.test(current.fileName);

        if (isPdfDoc) {
          const buf = await resolvedBlob.arrayBuffer();
          if (active) setPdfBuffer(buf);
        } else if (isImg) {
          const dataUrl = await blobToDataUrl(resolvedBlob);
          if (active) setImageDataUrl(dataUrl);
        } else if (isTextLike && resolvedBlob.size < 2 * 1024 * 1024) {
          const txt = await resolvedBlob.text();
          if (active) setTextContent(txt);
        }

        if (active) setLoading(false);
      } catch (err) {
        if (!active) return;
        setErrorMsg(err instanceof Error ? err.message : 'Error cargando el archivo adjunto.');
        setLoading(false);
      }
    }

    loadFile();

    return () => {
      active = false;
    };
  }, [current]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  if (!current) return null;

  const mime = (current.mimeType || blob?.type || '').toLowerCase();
  const isImage =
    mime.startsWith('image/') || /\.(png|jpe?g|gif|webp|bmp|svg)$/i.test(current.fileName);
  const isPdf = mime === 'application/pdf' || /\.pdf$/i.test(current.fileName);
  const isText = textContent !== null;

  const handleCopyPath = async () => {
    const textToCopy = current.filePath || current.fileName;
    try {
      await navigator.clipboard.writeText(textToCopy);
      setCopiedPath(true);
      setTimeout(() => setCopiedPath(false), 1800);
    } catch {
      // Clipboard fallback not strictly required
    }
  };

  const handleDownload = async () => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = current.fileName || 'estudio-adjunto';
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-2 sm:p-5 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={`Visor de archivo: ${current.fileName}`}
    >
      <div className="flex h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span className="font-mono tabular-nums">{entryDate}</span>
              <span aria-hidden="true">·</span>
              <span className="truncate font-medium text-slate-700 dark:text-slate-300">
                {entryTitle}
              </span>
            </div>
            <h3 className="mt-1 truncate text-base font-bold text-slate-900 dark:text-slate-100">
              {current.fileName}
            </h3>
            <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
              <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-slate-700 dark:text-slate-300">
                <FolderOpen className="h-3.5 w-3.5 shrink-0 text-blue-600 dark:text-blue-400" />
                <span className="break-all">{current.filePath || current.fileName}</span>
              </span>
              <button
                type="button"
                onClick={handleCopyPath}
                className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                {copiedPath ? (
                  <Check className="h-3 w-3 text-emerald-600" />
                ) : (
                  <Copy className="h-3 w-3" />
                )}
                {copiedPath ? 'Ruta copiada' : 'Copiar ruta'}
              </button>
              {current.size > 0 && (
                <>
                  <span aria-hidden="true" className="text-slate-400">
                    ·
                  </span>
                  <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                    {formatFileSize(current.size)}
                  </span>
                </>
              )}
              {current.studyReference && (
                <>
                  <span aria-hidden="true" className="text-slate-400">
                    ·
                  </span>
                  <span className="text-slate-600 dark:text-slate-300">
                    Ref: {current.studyReference}
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {(isImage || isPdf) && blob && (
              <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 p-1 dark:border-slate-700 dark:bg-slate-800">
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.2).toFixed(2))))}
                  title="Alejar"
                  className="flex h-8 w-8 items-center justify-center rounded-md text-slate-700 hover:bg-white dark:text-slate-200 dark:hover:bg-slate-700"
                >
                  <ZoomOut className="h-4 w-4" />
                </button>
                <span className="min-w-[44px] text-center font-mono text-xs tabular-nums text-slate-700 dark:text-slate-200">
                  {Math.round(zoom * 100)}%
                </span>
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.min(2.5, Number((z + 0.2).toFixed(2))))}
                  title="Acercar"
                  className="flex h-8 w-8 items-center justify-center rounded-md text-slate-700 hover:bg-white dark:text-slate-200 dark:hover:bg-slate-700"
                >
                  <ZoomIn className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setRotation((r) => (r + 90) % 360)}
                  title="Rotar 90°"
                  className="flex h-8 w-8 items-center justify-center rounded-md text-slate-700 hover:bg-white dark:text-slate-200 dark:hover:bg-slate-700"
                >
                  <RotateCw className="h-4 w-4" />
                </button>
              </div>
            )}

            {blob && (
              <button
                type="button"
                onClick={handleDownload}
                className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 text-xs font-semibold text-white hover:bg-blue-700 whitespace-nowrap shrink-0"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Descargar</span>
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar visor"
              className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Multi-attachment switcher */}
        {attachments.length > 1 && (
          <div className="flex items-center gap-2 overflow-x-auto border-b border-slate-200 bg-slate-50 px-5 py-2.5 dark:border-slate-800 dark:bg-slate-950/60">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap">
              Adjuntos ({attachments.length}):
            </span>
            {attachments.map((att) => {
              const active = att.id === current.id;
              return (
                <button
                  key={att.id}
                  type="button"
                  onClick={() => setSelectedId(att.id)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-slate-900 text-white dark:bg-blue-600 dark:text-white'
                      : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100 dark:bg-slate-800 dark:border-slate-700 dark:text-slate-300'
                  }`}
                >
                  <FileText className="h-3.5 w-3.5" />
                  <span className="max-w-[180px] truncate">{att.fileName}</span>
                </button>
              );
            })}
          </div>
        )}

        {/* Viewer Surface */}
        <div className="relative flex-1 overflow-auto bg-slate-100 dark:bg-slate-950">
          {loading ? (
            <div className="flex h-full items-center justify-center p-8 text-sm text-slate-500 dark:text-slate-400">
              Cargando archivo adjunto...
            </div>
          ) : errorMsg || !blob ? (
            <div className="flex h-full flex-col items-center justify-center p-8 text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-slate-200 bg-white text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
                <FolderOpen className="h-7 w-7" />
              </div>
              <p className="mt-4 max-w-md text-sm font-semibold text-slate-900 dark:text-slate-100">
                {errorMsg || 'Archivo referenciado por ruta'}
              </p>
              <div className="mt-3 max-w-xl rounded-xl border border-slate-200 bg-white px-4 py-3 font-mono text-xs text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
                {current.filePath || current.fileName}
              </div>
              <p className="mt-2 max-w-md text-xs text-slate-500 dark:text-slate-400">
                Puedes copiar la ruta guardada para ubicar el archivo en tu equipo o editar la entrada clínica para adjuntar una copia local visualizable offline.
              </p>
            </div>
          ) : isPdf && pdfBuffer ? (
            <PdfCanvasViewer
              data={pdfBuffer}
              fileName={current.fileName}
              zoom={zoom}
              rotation={rotation}
              onDownload={handleDownload}
            />
          ) : isImage && imageDataUrl ? (
            <div className="flex min-h-full items-center justify-center bg-slate-900/95 p-6">
              <img
                src={imageDataUrl}
                alt={current.fileName}
                referrerPolicy="no-referrer"
                style={{
                  transform: `scale(${zoom}) rotate(${rotation}deg)`,
                  transition: 'transform 150ms cubic-bezier(0.16, 1, 0.3, 1)',
                }}
                className="max-h-[75vh] max-w-full rounded-lg object-contain shadow-xl"
              />
            </div>
          ) : isText ? (
            <div className="p-5">
              <pre className="overflow-x-auto rounded-xl border border-slate-200 bg-white p-5 font-mono text-xs leading-relaxed text-slate-800 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200">
                {textContent}
              </pre>
            </div>
          ) : (
            <div className="flex h-full flex-col items-center justify-center p-8 text-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-slate-200 bg-white text-blue-600 dark:border-slate-800 dark:bg-slate-900 dark:text-blue-400">
                {current.fileName.match(/\.(csv|xls|xlsx)$/i) ? (
                  <FileSpreadsheet className="h-8 w-8" />
                ) : current.fileName.match(/\.(dcm|nii)$/i) ? (
                  <FileImage className="h-8 w-8" />
                ) : (
                  <FileCode2 className="h-8 w-8" />
                )}
              </div>
              <h4 className="mt-4 text-base font-bold text-slate-900 dark:text-slate-100">
                {current.fileName}
              </h4>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Tipo: {current.mimeType || 'Archivo binario'} · {formatFileSize(current.size)}
              </p>
              <p className="mt-3 max-w-md text-xs text-slate-600 dark:text-slate-300">
                Este formato requiere abrirse con una aplicación compatible en tu dispositivo. La copia completa está guardada localmente y lista para descargar.
              </p>
              <button
                type="button"
                onClick={handleDownload}
                className="mt-5 inline-flex h-11 items-center gap-2 rounded-xl bg-blue-600 px-5 text-sm font-semibold text-white hover:bg-blue-700"
              >
                <Download className="h-4 w-4" />
                Descargar para ver ({current.fileName})
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
