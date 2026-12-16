import React, { useRef, useState } from 'react';
import {
  CheckCircle2,
  Database,
  Download,
  FileJson,
  RotateCcw,
  Upload,
} from 'lucide-react';
import { MediControlStore } from '../types/medicontrol';
import { validateStoreBackup } from '../utils/storage';
import { PWAInstallButton } from './PWAInstallButton';

interface BackupViewProps {
  store: MediControlStore;
  onRestoreStore: (nextStore: MediControlStore) => void;
  onResetToSeed: () => void;
}

export const BackupView: React.FC<BackupViewProps> = ({
  store,
  onRestoreStore,
  onResetToSeed,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [feedback, setFeedback] = useState<{
    type: 'ok' | 'error';
    text: string;
  } | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const handleExportJSON = () => {
    const payload: MediControlStore = {
      ...store,
      exportedAt: new Date().toISOString(),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const dateSlug = new Date().toISOString().slice(0, 10);
    a.href = url;
    a.download = `Pastillerito_Respaldo_${dateSlug}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setFeedback({
      type: 'ok',
      text: 'Archivo JSON generado y descargado correctamente.',
    });
  };

  const handleImportChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        const result = validateStoreBackup(parsed);
        if (!result.valid || !result.store) {
          setFeedback({
            type: 'error',
            text: result.error || 'El respaldo no tiene el formato esperado.',
          });
          return;
        }
        onRestoreStore(result.store);
        setFeedback({
          type: 'ok',
          text: `Respaldo restaurado: ${result.store.profiles.length} perfil(es) y ${result.store.medications.length} medicamento(s) cargados.`,
        });
      } catch {
        setFeedback({
          type: 'error',
          text: 'No se pudo leer el archivo JSON seleccionado.',
        });
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-8">
      {/* Database Inventory Summary */}
      <section className="rounded-2xl border border-slate-200/90 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-400">
              <Database className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Almacenamiento local offline
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Tus datos permanecen guardados de forma privada en este dispositivo.
              </p>
            </div>
          </div>

          <PWAInstallButton />
        </div>

        <dl className="mt-6 grid grid-cols-2 gap-4 border-t border-slate-100 pt-5 sm:grid-cols-3 lg:grid-cols-6 dark:border-slate-800">
          {[
            { label: 'Perfiles', value: store.profiles.length },
            { label: 'Medicamentos', value: store.medications.length },
            { label: 'Tratamientos', value: store.treatments.length },
            { label: 'Tomas', value: store.doseLogs.length },
            { label: 'Historias', value: store.clinicalRecords.length },
            { label: 'Eventos', value: store.medicalEvents.length },
          ].map((stat) => (
            <div key={stat.label}>
              <dt className="text-xs text-slate-500 dark:text-slate-400">
                {stat.label}
              </dt>
              <dd className="mt-1 font-mono text-xl font-bold text-slate-900 tabular-nums dark:text-slate-100">
                {stat.value}
              </dd>
            </div>
          ))}
        </dl>
      </section>

      {feedback && (
        <div
          role="status"
          className={`flex items-center gap-2.5 rounded-2xl border px-5 py-3.5 text-sm font-medium ${
            feedback.type === 'ok'
              ? 'border-emerald-200 bg-emerald-50/70 text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-300'
              : 'border-rose-200 bg-rose-50/70 text-rose-800 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-300'
          }`}
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Export / Import Actions */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <section className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <div>
            <div className="flex items-center gap-2.5">
              <FileJson className="h-5 w-5 text-blue-600 dark:text-blue-400" />
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Exportar respaldo JSON
              </h3>
            </div>
            <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              Descargá una copia íntegra de todos los perfiles, stock, esquemas, historias clínicas y eventos médicos para resguardar o migrar a otro dispositivo.
            </p>
          </div>

          <button
            type="button"
            onClick={handleExportJSON}
            className="mt-6 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-700"
          >
            <Download className="h-4 w-4" />
            Descargar respaldo JSON
          </button>
        </section>

        <section className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <div>
            <div className="flex items-center gap-2.5">
              <Upload className="h-5 w-5 text-slate-700 dark:text-slate-300" />
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Restaurar desde archivo JSON
              </h3>
            </div>
            <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              Importá un respaldo previo generado con Pastillerito. El archivo será validado antes de reemplazar el almacenamiento actual.
            </p>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleImportChange}
            className="hidden"
          />

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="mt-6 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-5 py-2.5 text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
          >
            <Upload className="h-4 w-4" />
            Seleccionar archivo .json
          </button>
        </section>
      </div>

      {/* Reset Option */}
      <section className="rounded-2xl border border-slate-200/90 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Restablecer datos de ejemplo
            </h3>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Restaura los perfiles y registros iniciales de demostración en este navegador.
            </p>
          </div>

          {confirmReset ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="min-h-[40px] rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  onResetToSeed();
                  setConfirmReset(false);
                  setFeedback({
                    type: 'ok',
                    text: 'Se restablecieron los datos de ejemplo iniciales.',
                  });
                }}
                className="min-h-[40px] rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700"
              >
                Confirmar restablecimiento
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-rose-200 px-4 py-2 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-50 dark:border-rose-900/50 dark:text-rose-400 dark:hover:bg-rose-950/30"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Restablecer datos
            </button>
          )}
        </div>
      </section>
    </div>
  );
};
