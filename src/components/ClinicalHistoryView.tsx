import React, { useMemo, useState } from 'react';
import {
  Edit3,
  FileDown,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { ClinicalRecord, ClinicalRecordType } from '../types/medicontrol';
import { formatShortDate, generateId, getTodayISO } from '../utils/storage';

const RECORD_TYPES: ClinicalRecordType[] = [
  'Consulta Médica',
  'Control Domiciliario',
  'Estudio / Laboratorio',
  'Diagnóstico',
  'Signos Vitales',
  'Vacunación',
  'Reacción / Alergia',
];

interface ClinicalHistoryViewProps {
  profileId: string;
  records: ClinicalRecord[];
  onAddRecord: (rec: ClinicalRecord) => void;
  onUpdateRecord: (rec: ClinicalRecord) => void;
  onDeleteRecord: (id: string) => void;
  onExportPDF: () => void;
}

export const ClinicalHistoryView: React.FC<ClinicalHistoryViewProps> = ({
  profileId,
  records,
  onAddRecord,
  onUpdateRecord,
  onDeleteRecord,
  onExportPDF,
}) => {
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'Todas' | ClinicalRecordType>('Todas');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ClinicalRecord | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...records]
      .sort((a, b) => b.dateISO.localeCompare(a.dateISO))
      .filter((r) => {
        if (typeFilter !== 'Todas' && r.type !== typeFilter) return false;
        if (!q) return true;
        return (
          r.title.toLowerCase().includes(q) ||
          r.summary.toLowerCase().includes(q) ||
          r.doctorOrCenter.toLowerCase().includes(q)
        );
      });
  }, [records, search, typeFilter]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 rounded-2xl border border-slate-200/90 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-1 flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[220px] max-w-md">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar diagnóstico, estudio o profesional..."
              className="min-h-[42px] w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white dark:focus:bg-slate-950 focus:outline-none dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-100"
            />
          </div>

          <select
            value={typeFilter}
            onChange={(e) =>
              setTypeFilter(e.target.value as 'Todas' | ClinicalRecordType)
            }
            className="min-h-[42px] rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 text-xs font-medium text-slate-700 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-200"
          >
            <option value="Todas">Todas las categorías</option>
            {RECORD_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onExportPDF}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap"
          >
            <FileDown className="h-4 w-4" />
            Exportar PDF
          </button>

          <button
            type="button"
            onClick={() => {
              setEditing(null);
              setModalOpen(true);
            }}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-700 whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            Nueva entrada clínica
          </button>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-slate-200/90 bg-white px-6 py-14 text-center dark:border-slate-800 dark:bg-slate-900">
          <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
            No hay entradas en la historia clínica
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Registrá consultas, resultados de laboratorio, signos vitales o vacunas.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((rec) => (
            <article
              key={rec.id}
              className="rounded-2xl border border-slate-200/90 bg-white p-6 dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
                    <span className="font-mono font-semibold text-slate-700 tabular-nums dark:text-slate-300">
                      {formatShortDate(rec.dateISO)}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-semibold text-blue-700 dark:text-blue-400">
                      {rec.type}
                    </span>
                    {rec.doctorOrCenter && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{rec.doctorOrCenter}</span>
                      </>
                    )}
                  </div>
                  <h3 className="mt-1.5 text-base font-bold text-slate-900 dark:text-slate-100">
                    {rec.title}
                  </h3>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setEditing(rec);
                      setModalOpen(true);
                    }}
                    aria-label="Editar registro"
                    className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
                  >
                    <Edit3 className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteRecord(rec.id)}
                    aria-label="Eliminar registro"
                    className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 dark:hover:text-rose-400"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                {rec.summary}
              </p>

              {(rec.vitals?.bloodPressure ||
                rec.vitals?.heartRate ||
                rec.vitals?.temperature ||
                rec.vitals?.glucose ||
                rec.vitals?.oxygenSaturation ||
                rec.vitals?.weight ||
                rec.vitals?.height ||
                rec.vaccines ||
                rec.attachmentsNote) && (
                <div className="mt-4 space-y-2 border-t border-slate-100 pt-3.5 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap gap-x-4 gap-y-1 font-mono tabular-nums">
                      {rec.vitals?.bloodPressure && (
                        <span>TA: {rec.vitals.bloodPressure}</span>
                      )}
                      {rec.vitals?.heartRate && <span>FC: {rec.vitals.heartRate}</span>}
                      {rec.vitals?.temperature && (
                        <span>T°: {rec.vitals.temperature}</span>
                      )}
                      {rec.vitals?.glucose && <span>Gluc: {rec.vitals.glucose}</span>}
                      {rec.vitals?.oxygenSaturation && (
                        <span>SatO₂: {rec.vitals.oxygenSaturation}</span>
                      )}
                      {rec.vitals?.weight && <span>Peso: {rec.vitals.weight}</span>}
                      {rec.vitals?.height && <span>Talla: {rec.vitals.height}</span>}
                    </div>
                    {rec.attachmentsNote && (
                      <span className="text-slate-500 dark:text-slate-400">
                        Archivo: {rec.attachmentsNote}
                      </span>
                    )}
                  </div>
                  {rec.vaccines && (
                    <div className="text-xs text-slate-600 dark:text-slate-300">
                      <span className="font-semibold text-slate-700 dark:text-slate-200">
                        Vacunas:
                      </span>{' '}
                      {rec.vaccines}
                    </div>
                  )}
                </div>
              )}
            </article>
          ))}
        </div>
      )}

      {modalOpen && (
        <ClinicalRecordModal
          profileId={profileId}
          record={editing}
          onSave={(r) => {
            if (editing) {
              onUpdateRecord(r);
            } else {
              onAddRecord(r);
            }
            setModalOpen(false);
          }}
          onClose={() => setModalOpen(false)}
        />
      )}
    </div>
  );
};

interface ClinicalRecordModalProps {
  profileId: string;
  record: ClinicalRecord | null;
  onSave: (rec: ClinicalRecord) => void;
  onClose: () => void;
}

const ClinicalRecordModal: React.FC<ClinicalRecordModalProps> = ({
  profileId,
  record,
  onSave,
  onClose,
}) => {
  const [dateISO, setDateISO] = useState(record?.dateISO ?? getTodayISO());
  const [type, setType] = useState<ClinicalRecordType>(
    record?.type ?? 'Consulta Médica'
  );
  const [title, setTitle] = useState(record?.title ?? '');
  const [doctorOrCenter, setDoctorOrCenter] = useState(
    record?.doctorOrCenter ?? ''
  );
  const [summary, setSummary] = useState(record?.summary ?? '');
  const [bloodPressure, setBloodPressure] = useState(
    record?.vitals?.bloodPressure ?? ''
  );
  const [heartRate, setHeartRate] = useState(record?.vitals?.heartRate ?? '');
  const [temperature, setTemperature] = useState(
    record?.vitals?.temperature ?? ''
  );
  const [glucose, setGlucose] = useState(record?.vitals?.glucose ?? '');
  const [oxygenSaturation, setOxygenSaturation] = useState(
    record?.vitals?.oxygenSaturation ?? ''
  );
  const [weight, setWeight] = useState(record?.vitals?.weight ?? '');
  const [height, setHeight] = useState(record?.vitals?.height ?? '');
  const [vaccines, setVaccines] = useState(record?.vaccines ?? '');
  const [attachmentsNote, setAttachmentsNote] = useState(
    record?.attachmentsNote ?? ''
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !summary.trim()) return;
    const hasVitals =
      bloodPressure ||
      heartRate ||
      temperature ||
      glucose ||
      oxygenSaturation ||
      weight ||
      height;
    onSave({
      id: record?.id ?? generateId('rec'),
      profileId,
      dateISO,
      type,
      title: title.trim(),
      doctorOrCenter: doctorOrCenter.trim(),
      summary: summary.trim(),
      vitals: hasVitals
        ? {
            bloodPressure: bloodPressure.trim() || undefined,
            heartRate: heartRate.trim() || undefined,
            temperature: temperature.trim() || undefined,
            glucose: glucose.trim() || undefined,
            oxygenSaturation: oxygenSaturation.trim() || undefined,
            weight: weight.trim() || undefined,
            height: height.trim() || undefined,
          }
        : undefined,
      vaccines: vaccines.trim() || undefined,
      attachmentsNote: attachmentsNote.trim() || undefined,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 p-0 backdrop-blur-sm sm:items-center sm:p-4">
      <div className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-t-3xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900 sm:rounded-2xl">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4 dark:border-slate-800">
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
            {record ? 'Editar entrada clínica' : 'Nueva entrada en historia clínica'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Fecha *
              </label>
              <input
                type="date"
                required
                value={dateISO}
                onChange={(e) => setDateISO(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 font-mono text-sm text-slate-900 focus:border-blue-600 focus:bg-white dark:focus:bg-slate-950 focus:outline-none dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Categoría
              </label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as ClinicalRecordType)}
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:bg-white dark:focus:bg-slate-950 focus:outline-none dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-100"
              >
                {RECORD_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Título / Motivo *
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ej. Control cardiológico anual"
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:bg-white dark:focus:bg-slate-950 focus:outline-none dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Profesional / Centro médico
              </label>
              <input
                type="text"
                value={doctorOrCenter}
                onChange={(e) => setDoctorOrCenter(e.target.value)}
                placeholder="Dra. López · Clínica San Lucas"
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:bg-white dark:focus:bg-slate-950 focus:outline-none dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-100"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Evolución, resultados e indicaciones *
            </label>
            <textarea
              required
              rows={3}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="Describí los hallazgos, valores de laboratorio o cambios de medicación..."
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:bg-white dark:focus:bg-slate-950 focus:outline-none dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-100"
            />
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div>
              <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                Tensión Arterial
              </label>
              <input
                type="text"
                value={bloodPressure}
                onChange={(e) => setBloodPressure(e.target.value)}
                placeholder="120/80 mmHg"
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 font-mono text-xs text-slate-900 focus:border-blue-600 focus:bg-white dark:focus:bg-slate-950 focus:outline-none dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                Frec. Cardíaca
              </label>
              <input
                type="text"
                value={heartRate}
                onChange={(e) => setHeartRate(e.target.value)}
                placeholder="72 lpm"
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 font-mono text-xs text-slate-900 focus:border-blue-600 focus:bg-white dark:focus:bg-slate-950 focus:outline-none dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                Temperatura
              </label>
              <input
                type="text"
                value={temperature}
                onChange={(e) => setTemperature(e.target.value)}
                placeholder="36.6 °C"
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 font-mono text-xs text-slate-900 focus:border-blue-600 focus:bg-white dark:focus:bg-slate-950 focus:outline-none dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                Glucemia
              </label>
              <input
                type="text"
                value={glucose}
                onChange={(e) => setGlucose(e.target.value)}
                placeholder="92 mg/dL"
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 font-mono text-xs text-slate-900 focus:border-blue-600 focus:bg-white dark:focus:bg-slate-950 focus:outline-none dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                Saturación O₂
              </label>
              <input
                type="text"
                value={oxygenSaturation}
                onChange={(e) => setOxygenSaturation(e.target.value)}
                placeholder="98%"
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 font-mono text-xs text-slate-900 focus:border-blue-600 focus:bg-white dark:focus:bg-slate-950 focus:outline-none dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                Peso
              </label>
              <input
                type="text"
                value={weight}
                onChange={(e) => setWeight(e.target.value)}
                placeholder="70 kg"
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 font-mono text-xs text-slate-900 focus:border-blue-600 focus:bg-white dark:focus:bg-slate-950 focus:outline-none dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                Talla
              </label>
              <input
                type="text"
                value={height}
                onChange={(e) => setHeight(e.target.value)}
                placeholder="170 cm"
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 font-mono text-xs text-slate-900 focus:border-blue-600 focus:bg-white dark:focus:bg-slate-950 focus:outline-none dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-100"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Vacunas aplicadas
              </label>
              <input
                type="text"
                value={vaccines}
                onChange={(e) => setVaccines(e.target.value)}
                placeholder="Ej. Antigripal, Neumococo, COVID-19..."
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:bg-white dark:focus:bg-slate-950 focus:outline-none dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Referencia de estudio / archivo adjunto
              </label>
              <input
                type="text"
                value={attachmentsNote}
                onChange={(e) => setAttachmentsNote(e.target.value)}
                placeholder="Ej. Orden médica #481 o carpeta Estudios 2026"
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:bg-white dark:focus:bg-slate-950 focus:outline-none dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-100"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="min-h-[44px] rounded-xl bg-blue-600 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-700"
            >
              {record ? 'Guardar cambios' : 'Guardar entrada'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
