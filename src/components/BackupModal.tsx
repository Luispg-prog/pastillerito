import React, {useRef, useState} from 'react';
import {CheckCircle2, Download, Upload, X} from 'lucide-react';
import {AppDataState, BackupPayload} from '../types';
import {dataUrlToBlob, getAllAttachmentBlobs, saveAttachmentBlob} from '../utils/fileDb';

interface BackupModalProps {
  state: AppDataState;
  onRestoreState: (nextState: AppDataState) => void;
  onClose: () => void;
}

export const BackupModal: React.FC<BackupModalProps> = ({
  state,
  onRestoreState,
  onClose,
}) => {
  const [includeBlobs, setIncludeBlobs] = useState(true);
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleExportJson = async () => {
    setBusy(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const payload: BackupPayload = {
        version: 1,
        exportedAt: new Date().toISOString(),
        app: 'Pastillerito',
        data: state,
      };
      if (includeBlobs) {
        payload.attachmentBlobs = await getAllAttachmentBlobs();
      }
      const jsonStr = JSON.stringify(payload, null, 2);
      const blob = new Blob([jsonStr], {type: 'application/json'});
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      const dateStr = new Date().toISOString().slice(0, 10);
      link.href = url;
      link.download = `pastillerito-respaldo-${dateStr}.json`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      setStatusMsg('Respaldo JSON exportado correctamente.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Error generando el respaldo.');
    } finally {
      setBusy(false);
    }
  };

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setBusy(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const raw = await file.text();
      const parsed = JSON.parse(raw) as BackupPayload | AppDataState;
      const restoredData = 'data' in parsed && parsed.data ? parsed.data : (parsed as AppDataState);

      if (!Array.isArray(restoredData.profiles) || restoredData.profiles.length === 0) {
        throw new Error('El archivo JSON no contiene perfiles válidos de Pastillerito.');
      }

      if ('attachmentBlobs' in parsed && parsed.attachmentBlobs) {
        for (const [attId, blobInfo] of Object.entries(parsed.attachmentBlobs)) {
          const blob = await dataUrlToBlob(blobInfo.dataUrl);
          await saveAttachmentBlob(attId, blob, {
            fileName: blobInfo.fileName,
            filePath: blobInfo.fileName,
            mimeType: blobInfo.mimeType,
            size: blob.size,
          });
        }
      }

      onRestoreState(restoredData);
      setStatusMsg('Respaldo restaurado correctamente.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'El archivo JSON seleccionado no es válido.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between border-b border-slate-200 pb-3 dark:border-slate-800">
          <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
            Respaldo JSON Offline
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-4">
          <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
            Exporta todos tus perfiles, medicamentos, tomas, tratamientos, almanaque e historias clínicas (incluyendo rutas y archivos adjuntos) en un archivo JSON portable.
          </p>

          <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-slate-200 p-3 text-xs font-medium text-slate-700 dark:border-slate-800 dark:text-slate-200">
            <input
              type="checkbox"
              checked={includeBlobs}
              onChange={(e) => setIncludeBlobs(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-blue-600"
            />
            Incluir copia binaria de los archivos clínicos adjuntos
          </label>

          {statusMsg && (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-xs font-medium text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{statusMsg}</span>
            </div>
          )}

          {errorMsg && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-xs font-medium text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
              {errorMsg}
            </div>
          )}

          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleImportJson}
            className="hidden"
          />

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <button
              type="button"
              disabled={busy}
              onClick={handleExportJson}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
            >
              <Download className="h-4 w-4" />
              Exportar JSON
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-blue-200 bg-blue-50/70 px-4 text-xs font-semibold text-blue-700 hover:bg-blue-100/80 dark:border-blue-800/70 dark:bg-blue-950/40 dark:text-blue-300 dark:hover:bg-blue-900/50"
            >
              <Upload className="h-4 w-4" />
              Restaurar JSON
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
