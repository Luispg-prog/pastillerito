import React, {useEffect, useRef, useState} from 'react';
import {
  Bell,
  BellOff,
  Check,
  FolderOpen,
  Globe,
  Link2,
  MessageSquare,
  Music,
  Play,
  Square,
  Trash2,
  Upload,
  Volume2,
  X,
} from 'lucide-react';
import {AlarmSettings, AlarmToneId, Profile} from '../types';
import {
  ALARM_TONE_PRESETS,
  getToneLabel,
  startAlarmPlayback,
  stopAlarmPlayback,
} from '../utils/alarmAudio';
import {
  deleteCustomAlarmAudio,
  formatFileSize,
  listCustomAlarmAudios,
  saveCustomAlarmAudio,
  saveCustomAlarmUrl,
  StoredAlarmAudioRecord,
} from '../utils/fileDb';

import {resolveCaregiverContact} from '../utils/storage';

interface AlarmSettingsModalProps {
  settings: AlarmSettings;
  activeProfile?: Profile;
  gatewayConfigured?: boolean;
  gatewayChannel?: 'sms' | 'whatsapp' | 'none';
  onSave: (next: AlarmSettings) => void;
  onTestRingingModal?: () => void;
  onTestCaregiverAlert?: () => void;
  onClose: () => void;
}

function deriveTrackNameFromUrl(rawUrl: string): string {
  try {
    const u = new URL(rawUrl);
    const segment = decodeURIComponent(u.pathname.split('/').filter(Boolean).pop() || '');
    return segment || u.hostname;
  } catch {
    return 'Audio MP3 propio';
  }
}

export const AlarmSettingsModal: React.FC<AlarmSettingsModalProps> = ({
  settings,
  activeProfile,
  gatewayConfigured = false,
  gatewayChannel = 'none',
  onSave,
  onTestRingingModal,
  onTestCaregiverAlert,
  onClose,
}) => {
  const [draft, setDraft] = useState<AlarmSettings>(settings);
  const fallbackContact = activeProfile
    ? resolveCaregiverContact(activeProfile, {...draft, caregiverPhone: ''})
    : {name: '', phone: '', source: 'none' as const};
  const [customTracks, setCustomTracks] = useState<StoredAlarmAudioRecord[]>([]);
  const [isPreviewing, setIsPreviewing] = useState(false);
  const [previewKey, setPreviewKey] = useState<string | null>(null);
  const [uploadingAudio, setUploadingAudio] = useState(false);
  const [showUrlInput, setShowUrlInput] = useState(false);
  const [customMp3Url, setCustomMp3Url] = useState('');
  const [customMp3Name, setCustomMp3Name] = useState('');
  const [savingUrl, setSavingUrl] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);

  const commitSettings = (updater: AlarmSettings | ((prev: AlarmSettings) => AlarmSettings)) => {
    setDraft((prev) => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      onSave(next);
      return next;
    });
  };

  useEffect(() => {
    if (folderInputRef.current) {
      folderInputRef.current.setAttribute('webkitdirectory', '');
      folderInputRef.current.setAttribute('directory', '');
    }
  }, []);

  useEffect(() => {
    let active = true;
    listCustomAlarmAudios()
      .then((tracks) => {
        if (!active) return;
        setCustomTracks(tracks);
        if (draft.toneId === 'custom') {
          const matched =
            tracks.find((t) => t.id === draft.customAudioId) ?? tracks[0];
          if (matched) {
            if (
              matched.id !== draft.customAudioId ||
              matched.fileName !== draft.customAudioName
            ) {
              commitSettings((prev) => ({
                ...prev,
                customAudioId: matched.id,
                customAudioName: matched.fileName,
                customAudioSize: matched.size,
              }));
            }
          } else {
            commitSettings((prev) => ({
              ...prev,
              toneId: 'melodia_suave',
              customAudioId: undefined,
              customAudioName: undefined,
              customAudioSize: undefined,
            }));
          }
        }
      })
      .catch(() => {
        // Ignore IDB read check failure
      });

    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        stopAlarmPlayback();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => {
      window.removeEventListener('keydown', handleKey);
      stopAlarmPlayback();
    };
  }, [onClose]);

  const handleTogglePreview = async (
    toneId: AlarmToneId,
    customTrackId?: string,
    keyOverride?: string,
    volumeOverride?: number
  ) => {
    const targetKey = keyOverride ?? (toneId === 'custom' ? `custom:${customTrackId || ''}` : toneId);
    if (isPreviewing && previewKey === targetKey) {
      stopAlarmPlayback();
      setIsPreviewing(false);
      setPreviewKey(null);
      return;
    }

    if (toneId === 'custom' && customTracks.length === 0) {
      setFeedbackMsg('Primero selecciona un MP3 desde tu dispositivo, carpeta o enlace propio.');
      return;
    }

    setFeedbackMsg(null);
    setIsPreviewing(true);
    setPreviewKey(targetKey);
    const res = await startAlarmPlayback(
      toneId,
      volumeOverride ?? draft.volume,
      false,
      () => {
        setIsPreviewing(false);
        setPreviewKey(null);
      },
      customTrackId
    );
    if (res.fallbackUsed) {
      setFeedbackMsg(
        'No se pudo reproducir este archivo o enlace MP3 en el navegador; sonó el tono de respaldo.'
      );
    }
  };

  const handleSelectPreset = (presetId: Exclude<AlarmToneId, 'custom'>) => {
    commitSettings((prev) => ({
      ...prev,
      toneId: presetId,
    }));
    void handleTogglePreview(presetId, undefined, presetId);
  };

  const handleSelectCustomTrack = (track: StoredAlarmAudioRecord) => {
    commitSettings((prev) => ({
      ...prev,
      toneId: 'custom',
      customAudioId: track.id,
      customAudioName: track.fileName,
      customAudioSize: track.size,
    }));
    void handleTogglePreview('custom', track.id, `custom:${track.id}`);
  };

  const importAudioFiles = async (files: File[]) => {
    const audioFiles = files.filter(
      (f) =>
        f.type.startsWith('audio/') ||
        /\.(mp3|wav|ogg|m4a|aac|flac|webm|opus)$/i.test(f.name)
    );
    if (audioFiles.length === 0) {
      setFeedbackMsg('No se encontraron archivos MP3 o de audio válidos en la selección.');
      return;
    }

    setUploadingAudio(true);
    setFeedbackMsg(null);
    try {
      const savedRecords: StoredAlarmAudioRecord[] = [];
      for (const file of audioFiles) {
        const saved = await saveCustomAlarmAudio(
          file,
          file.name,
          file.type || 'audio/mpeg'
        );
        savedRecords.push(saved);
      }
      const primary = savedRecords[0];
      setCustomTracks((prev) => {
        const newIds = new Set(savedRecords.map((s) => s.id));
        return [...savedRecords, ...prev.filter((t) => !newIds.has(t.id))];
      });
      const updated: AlarmSettings = {
        ...draft,
        enabled: true,
        toneId: 'custom',
        customAudioId: primary.id,
        customAudioName: primary.fileName,
        customAudioSize: primary.size,
      };
      commitSettings(updated);
      setIsPreviewing(true);
      setPreviewKey(`custom:${primary.id}`);
      const res = await startAlarmPlayback(
        'custom',
        updated.volume,
        false,
        () => {
          setIsPreviewing(false);
          setPreviewKey(null);
        },
        primary.id
      );
      if (res.fallbackUsed) {
        setFeedbackMsg(
          'El archivo se guardó, pero este formato no es compatible con tu navegador. Prueba con MP3, WAV u OGG.'
        );
      } else if (savedRecords.length > 1) {
        setFeedbackMsg(`Se importaron ${savedRecords.length} archivos de audio y quedó seleccionado "${primary.fileName}".`);
      }
    } catch (err) {
      setFeedbackMsg(
        err instanceof Error
          ? err.message
          : 'No se pudo guardar el archivo de música seleccionado.'
      );
    } finally {
      setUploadingAudio(false);
    }
  };

  const handleUploadMusic = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files ? Array.from(e.target.files) : [];
    if (fileInputRef.current) fileInputRef.current.value = '';
    if (fileList.length === 0) return;
    await importAudioFiles(fileList);
  };

  const handleUploadFolder = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files ? Array.from(e.target.files) : [];
    if (folderInputRef.current) folderInputRef.current.value = '';
    if (fileList.length === 0) return;
    await importAudioFiles(fileList);
  };

  const handleAddHostedMp3Url = async () => {
    const trimmed = customMp3Url.trim();
    if (!trimmed) return;
    if (!/^https?:\/\//i.test(trimmed)) {
      setFeedbackMsg('Ingresa una URL válida que empiece con https:// o http://.');
      return;
    }

    setSavingUrl(true);
    setFeedbackMsg(null);
    const labelName = customMp3Name.trim() || deriveTrackNameFromUrl(trimmed);

    try {
      let saved: StoredAlarmAudioRecord;
      let cachedOffline = false;
      try {
        const response = await fetch(trimmed);
        if (response.ok) {
          const blob = await response.blob();
          if (blob.size > 0) {
            saved = await saveCustomAlarmAudio(
              blob,
              labelName,
              blob.type || 'audio/mpeg'
            );
            cachedOffline = true;
          } else {
            saved = await saveCustomAlarmUrl(trimmed, labelName);
          }
        } else {
          saved = await saveCustomAlarmUrl(trimmed, labelName);
        }
      } catch {
        // Cross-origin server without CORS headers: save direct streaming URL
        saved = await saveCustomAlarmUrl(trimmed, labelName);
      }

      setCustomTracks((prev) => [saved, ...prev.filter((t) => t.id !== saved.id)]);
      const updated: AlarmSettings = {
        ...draft,
        enabled: true,
        toneId: 'custom',
        customAudioId: saved.id,
        customAudioName: saved.fileName,
        customAudioSize: saved.size,
      };
      commitSettings(updated);
      setCustomMp3Url('');
      setCustomMp3Name('');
      setShowUrlInput(false);

      setIsPreviewing(true);
      setPreviewKey(`custom:${saved.id}`);
      const res = await startAlarmPlayback(
        'custom',
        updated.volume,
        false,
        () => {
          setIsPreviewing(false);
          setPreviewKey(null);
        },
        saved.id
      );
      if (res.fallbackUsed) {
        setFeedbackMsg(
          'No se pudo reproducir el enlace MP3 (revisa que sea un archivo .mp3 directo y accesible).'
        );
      } else if (!cachedOffline) {
        setFeedbackMsg(
          'Enlace MP3 guardado desde tu alojamiento propio. Sonará en línea cuando llegue la alarma.'
        );
      }
    } catch {
      setFeedbackMsg('No se pudo guardar el enlace MP3.');
    } finally {
      setSavingUrl(false);
    }
  };

  const handleRemoveCustomTrack = async (trackId: string) => {
    stopAlarmPlayback();
    setIsPreviewing(false);
    setPreviewKey(null);
    try {
      await deleteCustomAlarmAudio(trackId);
    } catch {
      // Ignore delete error
    }
    const remaining = customTracks.filter((t) => t.id !== trackId);
    setCustomTracks(remaining);

    if (draft.toneId === 'custom' && draft.customAudioId === trackId) {
      const fallbackTrack = remaining[0];
      if (fallbackTrack) {
        commitSettings((prev) => ({
          ...prev,
          toneId: 'custom',
          customAudioId: fallbackTrack.id,
          customAudioName: fallbackTrack.fileName,
          customAudioSize: fallbackTrack.size,
        }));
      } else {
        commitSettings((prev) => ({
          ...prev,
          toneId: 'melodia_suave',
          customAudioId: undefined,
          customAudioName: undefined,
          customAudioSize: undefined,
        }));
      }
    }
  };

  const handleToggleNotifications = async (checked: boolean) => {
    if (!checked) {
      commitSettings((prev) => ({...prev, useNotifications: false}));
      return;
    }
    if (typeof Notification === 'undefined') {
      setFeedbackMsg('Este navegador no admite notificaciones del sistema.');
      return;
    }
    if (Notification.permission === 'granted') {
      commitSettings((prev) => ({...prev, useNotifications: true}));
      return;
    }
    if (Notification.permission === 'denied') {
      setFeedbackMsg(
        'Las notificaciones están bloqueadas en la configuración del navegador.'
      );
      return;
    }
    try {
      const perm = await Notification.requestPermission();
      if (perm === 'granted') {
        commitSettings((prev) => ({...prev, useNotifications: true}));
        setFeedbackMsg(null);
      } else {
        setFeedbackMsg('Permiso de notificaciones no concedido.');
      }
    } catch {
      setFeedbackMsg('No se pudo solicitar permiso de notificaciones.');
    }
  };

  const activeSelectionLabel = getToneLabel(draft.toneId, draft.customAudioName);
  const volumePercent = Math.round(draft.volume * 100);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/75 sm:p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Configurar alarma y música de medicamentos"
    >
      <div className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl sm:rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400">
              <Music className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Alarma y música de tomas
              </h2>
              <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                Seleccionada:{' '}
                <strong className="text-blue-700 dark:text-blue-300">
                  {activeSelectionLabel}
                </strong>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              stopAlarmPlayback();
              onClose();
            }}
            aria-label="Cerrar configuración de alarma"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          {/* Master Enable Toggle */}
          <label className="flex cursor-pointer items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50/80 p-4 dark:border-slate-800 dark:bg-slate-950/50">
            <div className="flex items-center gap-3">
              {draft.enabled ? (
                <Bell className="h-5 w-5 text-blue-600 dark:text-blue-400" />
              ) : (
                <BellOff className="h-5 w-5 text-slate-400" />
              )}
              <div>
                <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Activar alarma a la hora de la toma
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Sonará la música seleccionada en el horario de cada medicamento activo
                </p>
              </div>
            </div>
            <input
              type="checkbox"
              checked={draft.enabled}
              onChange={(e) =>
                commitSettings((prev) => ({...prev, enabled: e.target.checked}))
              }
              className="h-5 w-5 rounded border-slate-300 text-blue-600"
            />
          </label>

          {/* Volume Booster & Snooze */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="rounded-xl border border-slate-200 p-3.5 dark:border-slate-800">
              <div className="mb-2 flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-300">
                <span className="inline-flex items-center gap-1.5">
                  <Volume2 className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                  Volumen y refuerzo
                </span>
                <span className="font-mono tabular-nums text-blue-700 dark:text-blue-300">
                  {volumePercent}%{volumePercent > 100 ? ' (Extra fuerte)' : ''}
                </span>
              </div>
              <input
                type="range"
                min={0.2}
                max={2.0}
                step={0.05}
                value={draft.volume}
                onChange={(e) =>
                  commitSettings((prev) => ({...prev, volume: Number(e.target.value)}))
                }
                className="w-full accent-blue-600"
              />
              <div className="mt-2 flex items-center gap-1.5">
                {[
                  {label: '100%', val: 1.0},
                  {label: '150%', val: 1.5},
                  {label: '200% Máx.', val: 2.0},
                ].map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => {
                      commitSettings((prev) => ({...prev, volume: preset.val}));
                      void handleTogglePreview(
                        draft.toneId,
                        draft.customAudioId,
                        undefined,
                        preset.val
                      );
                    }}
                    className={`rounded-lg px-2 py-1 font-mono text-[11px] font-semibold transition-colors ${
                      Math.abs(draft.volume - preset.val) < 0.04
                        ? 'bg-blue-600 text-white'
                        : 'border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 p-3.5 dark:border-slate-800">
              <label
                htmlFor="alarm-snooze-select"
                className="mb-2 block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Tiempo al posponer
              </label>
              <select
                id="alarm-snooze-select"
                value={draft.snoozeMinutes}
                onChange={(e) =>
                  commitSettings((prev) => ({
                    ...prev,
                    snoozeMinutes: Number(e.target.value),
                  }))
                }
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              >
                <option value={5}>5 minutos</option>
                <option value={10}>10 minutos</option>
                <option value={15}>15 minutos</option>
                <option value={30}>30 minutos</option>
              </select>
            </div>
          </div>

          {/* Built-in Melodies */}
          <div>
            <div className="mb-2.5 flex items-center justify-between gap-2">
              <h3 className="text-xs font-bold text-slate-700 dark:text-slate-300">
                Melodías integradas ({ALARM_TONE_PRESETS.length})
              </h3>
              <button
                type="button"
                onClick={() =>
                  void handleTogglePreview(draft.toneId, draft.customAudioId)
                }
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50/70 px-3 text-xs font-semibold text-blue-700 hover:bg-blue-100/80 dark:border-blue-800/70 dark:bg-blue-950/40 dark:text-blue-300 dark:hover:bg-blue-900/50"
              >
                {isPreviewing ? (
                  <>
                    <Square className="h-3 w-3" />
                    Detener sonido
                  </>
                ) : (
                  <>
                    <Play className="h-3 w-3" />
                    Escuchar seleccionada
                  </>
                )}
              </button>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {ALARM_TONE_PRESETS.map((preset) => {
                const selected = draft.toneId === preset.id;
                const playingThis = isPreviewing && previewKey === preset.id;
                return (
                  <div
                    key={preset.id}
                    className={`flex items-center justify-between gap-2.5 rounded-xl border p-3 transition-colors ${
                      selected
                        ? 'border-blue-500 bg-blue-50/60 dark:border-blue-500 dark:bg-blue-950/30'
                        : 'border-slate-200 bg-white hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:hover:bg-slate-800/50'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => handleSelectPreset(preset.id)}
                      className="flex flex-1 items-center gap-2.5 text-left min-w-0"
                    >
                      <span
                        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${
                          selected
                            ? 'border-blue-600 bg-blue-600 text-white'
                            : 'border-slate-300 dark:border-slate-600'
                        }`}
                      >
                        {selected && <Check className="h-3.5 w-3.5" />}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {preset.label}
                        </p>
                        <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                          {preset.description}
                        </p>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleTogglePreview(preset.id, undefined, preset.id)}
                      aria-label={playingThis ? `Detener ${preset.label}` : `Escuchar ${preset.label}`}
                      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-blue-200 bg-blue-50/70 text-blue-700 hover:bg-blue-100/80 dark:border-blue-800/70 dark:bg-blue-950/40 dark:text-blue-300"
                    >
                      {playingThis ? <Square className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Custom MP3 Library: Device, Local Folder, or Own Hosting URL */}
          <div>
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  Mi música MP3 y alojamiento propio ({customTracks.length})
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Carga archivos MP3 desde tu almacenamiento, importa una carpeta o pega un enlace propio
                </p>
              </div>
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept=".mp3,audio/mpeg,audio/*,.wav,.ogg,.m4a,.aac,.flac,.webm"
                onChange={handleUploadMusic}
                className="hidden"
              />
              <input
                ref={folderInputRef}
                type="file"
                multiple
                accept=".mp3,audio/mpeg,audio/*"
                onChange={handleUploadFolder}
                className="hidden"
              />
            </div>

            <div className="mb-3 flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={uploadingAudio}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-blue-600 px-3 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
              >
                <Upload className="h-3.5 w-3.5" />
                {uploadingAudio ? 'Cargando...' : 'Elegir MP3 del dispositivo'}
              </button>
              <button
                type="button"
                disabled={uploadingAudio}
                onClick={() => folderInputRef.current?.click()}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50/70 px-3 text-xs font-semibold text-blue-700 hover:bg-blue-100/80 disabled:opacity-50 dark:border-blue-800/70 dark:bg-blue-950/40 dark:text-blue-300"
              >
                <FolderOpen className="h-3.5 w-3.5" />
                Importar carpeta MP3
              </button>
              <button
                type="button"
                onClick={() => setShowUrlInput((v) => !v)}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50/70 px-3 text-xs font-semibold text-blue-700 hover:bg-blue-100/80 dark:border-blue-800/70 dark:bg-blue-950/40 dark:text-blue-300"
              >
                <Link2 className="h-3.5 w-3.5" />
                Enlace MP3 propio (URL)
              </button>
            </div>

            {showUrlInput && (
              <div className="mb-3 space-y-2.5 rounded-xl border border-blue-200 bg-blue-50/50 p-3.5 dark:border-blue-900/60 dark:bg-blue-950/20">
                <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                  Agregar MP3 desde tu alojamiento propio o servidor web
                </p>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  <input
                    type="url"
                    value={customMp3Url}
                    onChange={(e) => setCustomMp3Url(e.target.value)}
                    placeholder="https://tu-alojamiento.com/alarma.mp3"
                    className="h-9 sm:col-span-2 rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 placeholder:text-slate-400 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  />
                  <input
                    type="text"
                    value={customMp3Name}
                    onChange={(e) => setCustomMp3Name(e.target.value)}
                    placeholder="Nombre opcional"
                    className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 placeholder:text-slate-400 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  />
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowUrlInput(false)}
                    className="h-8 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    disabled={savingUrl || !customMp3Url.trim()}
                    onClick={() => void handleAddHostedMp3Url()}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-blue-600 px-3 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                  >
                    <Globe className="h-3.5 w-3.5" />
                    {savingUrl ? 'Conectando...' : 'Guardar y escuchar'}
                  </button>
                </div>
              </div>
            )}

            {customTracks.length === 0 ? (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50/70 px-4 py-4 text-xs font-medium text-slate-600 hover:border-blue-400 hover:bg-blue-50/40 dark:border-slate-700 dark:bg-slate-950/30 dark:text-slate-400"
              >
                <Music className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                Toca aquí para elegir un archivo MP3 desde tu almacenamiento
              </button>
            ) : (
              <div className="space-y-2">
                {customTracks.map((track) => {
                  const selected =
                    draft.toneId === 'custom' &&
                    (draft.customAudioId === track.id ||
                      (!draft.customAudioId && customTracks[0]?.id === track.id));
                  const trackKey = `custom:${track.id}`;
                  const playingThis = isPreviewing && previewKey === trackKey;
                  const isUrlTrack = track.sourceType === 'url' && !track.blob;
                  return (
                    <div
                      key={track.id}
                      className={`flex items-center justify-between gap-3 rounded-xl border p-3 transition-colors ${
                        selected
                          ? 'border-blue-500 bg-blue-50/60 dark:border-blue-500 dark:bg-blue-950/30'
                          : 'border-slate-200 bg-white hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:hover:bg-slate-800/50'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => handleSelectCustomTrack(track)}
                        className="flex flex-1 items-center gap-3 text-left min-w-0"
                      >
                        <span
                          className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${
                            selected
                              ? 'border-blue-600 bg-blue-600 text-white'
                              : 'border-slate-300 dark:border-slate-600'
                          }`}
                        >
                          {selected && <Check className="h-3.5 w-3.5" />}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                            {track.fileName}
                          </p>
                          <p className="font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                            {isUrlTrack
                              ? 'Alojamiento propio (URL)'
                              : `${formatFileSize(track.size)} · Guardada local`}
                            {selected ? ' · Seleccionada' : ''}
                          </p>
                        </div>
                      </button>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            void handleTogglePreview('custom', track.id, trackKey)
                          }
                          aria-label={
                            playingThis ? `Detener ${track.fileName}` : `Escuchar ${track.fileName}`
                          }
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-blue-200 bg-blue-50/70 text-blue-700 hover:bg-blue-100/80 dark:border-blue-800/70 dark:bg-blue-950/40 dark:text-blue-300"
                        >
                          {playingThis ? (
                            <Square className="h-3.5 w-3.5" />
                          ) : (
                            <Play className="h-3.5 w-3.5" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleRemoveCustomTrack(track.id)}
                          aria-label={`Quitar ${track.fileName}`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:border-red-200 hover:bg-red-50 hover:text-red-600 dark:border-slate-700 dark:hover:bg-red-950/40 dark:hover:text-red-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Caregiver Missed-Dose SMS Alert */}
          <div className="space-y-3 rounded-2xl border border-amber-200/80 bg-amber-50/40 p-4 dark:border-amber-900/50 dark:bg-amber-950/20">
            <label className="flex cursor-pointer items-center justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <MessageSquare className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-400" />
                <div>
                  <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    Aviso al cuidador si no se toma
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    Prepara un SMS / WhatsApp con las medicaciones no tomadas de esa hora si pasa el
                    tiempo sin confirmar
                  </p>
                </div>
              </div>
              <input
                type="checkbox"
                checked={draft.caregiverAlertEnabled}
                onChange={(e) =>
                  commitSettings((prev) => ({
                    ...prev,
                    caregiverAlertEnabled: e.target.checked,
                  }))
                }
                className="h-5 w-5 shrink-0 rounded border-slate-300 text-amber-600"
              />
            </label>

            {draft.caregiverAlertEnabled && (
              <div className="grid grid-cols-1 gap-3 pt-1 sm:grid-cols-3">
                <div>
                  <label
                    htmlFor="caregiver-delay-select"
                    className="mb-1 block text-[11px] font-semibold text-slate-700 dark:text-slate-300"
                  >
                    Esperar antes de avisar
                  </label>
                  <select
                    id="caregiver-delay-select"
                    value={draft.caregiverDelayMinutes}
                    onChange={(e) =>
                      commitSettings((prev) => ({
                        ...prev,
                        caregiverDelayMinutes: Number(e.target.value),
                      }))
                    }
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  >
                    <option value={5}>5 minutos</option>
                    <option value={10}>10 minutos</option>
                    <option value={15}>15 minutos</option>
                    <option value={20}>20 minutos</option>
                    <option value={30}>30 minutos</option>
                  </select>
                </div>
                <div>
                  <label
                    htmlFor="caregiver-name-input"
                    className="mb-1 block text-[11px] font-semibold text-slate-700 dark:text-slate-300"
                  >
                    Nombre del cuidador
                  </label>
                  <input
                    id="caregiver-name-input"
                    type="text"
                    value={draft.caregiverName ?? ''}
                    onChange={(e) =>
                      commitSettings((prev) => ({
                        ...prev,
                        caregiverName: e.target.value,
                      }))
                    }
                    placeholder={fallbackContact.name || 'Ej.: Carlos Morales'}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 placeholder:text-slate-400 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label
                    htmlFor="caregiver-phone-input"
                    className="mb-1 block text-[11px] font-semibold text-slate-700 dark:text-slate-300"
                  >
                    Celular / SMS
                  </label>
                  <input
                    id="caregiver-phone-input"
                    type="tel"
                    value={draft.caregiverPhone ?? ''}
                    onChange={(e) =>
                      commitSettings((prev) => ({
                        ...prev,
                        caregiverPhone: e.target.value,
                      }))
                    }
                    placeholder={fallbackContact.phone || '+54 9 11 4555-0192'}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 font-mono text-xs text-slate-900 placeholder:text-slate-400 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  />
                </div>
                {!draft.caregiverPhone?.trim() && fallbackContact.phone && (
                  <p className="text-[11px] text-slate-600 dark:text-slate-400 sm:col-span-3">
                    {fallbackContact.source === 'profile_caregiver'
                      ? 'Si lo dejás vacío, se usa automáticamente el cuidador cargado en el perfil:'
                      : 'Si lo dejás vacío, se usa automáticamente el contacto de emergencia del perfil:'}{' '}
                    <strong>{fallbackContact.name || 'Cuidador'}</strong> ({fallbackContact.phone}).
                  </p>
                )}
                <p className="text-[11px] font-medium text-slate-700 dark:text-slate-300 sm:col-span-3">
                  {gatewayConfigured
                    ? `Envío automático activo por ${gatewayChannel === 'whatsapp' ? 'WhatsApp' : 'SMS'} desde el servidor.`
                    : 'Para enviar automáticamente sin tocar la pantalla, configurá Twilio en Secretos del proyecto. Sin eso, se abre el SMS o WhatsApp listo para confirmar.'}
                </p>
              </div>
            )}
          </div>

          {/* Browser Notification Toggle */}
          <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-slate-200 p-3.5 text-xs dark:border-slate-800">
            <div>
              <p className="font-semibold text-slate-800 dark:text-slate-200">
                Mostrar notificación del navegador (opcional)
              </p>
              <p className="text-slate-500 dark:text-slate-400">
                Útil para avisar también si estás en otra pestaña con la app abierta
              </p>
            </div>
            <input
              type="checkbox"
              checked={draft.useNotifications}
              onChange={(e) => void handleToggleNotifications(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-blue-600"
            />
          </label>

          {feedbackMsg && (
            <p className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-medium text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-200">
              {feedbackMsg}
            </p>
          )}
        </div>

        {/* Footer Buttons */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 px-5 py-4 dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-2">
            {onTestRingingModal && (
              <button
                type="button"
                onClick={() => {
                  stopAlarmPlayback();
                  onClose();
                  onTestRingingModal();
                }}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50/70 px-3.5 text-xs font-semibold text-blue-700 hover:bg-blue-100/80 dark:border-blue-800/70 dark:bg-blue-950/40 dark:text-blue-300 dark:hover:bg-blue-900/50"
              >
                <Bell className="h-3.5 w-3.5" />
                Probar alarma
              </button>
            )}
            {onTestCaregiverAlert && (
              <button
                type="button"
                onClick={() => {
                  stopAlarmPlayback();
                  onClose();
                  onTestCaregiverAlert();
                }}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50/80 px-3.5 text-xs font-semibold text-amber-800 hover:bg-amber-100/80 dark:border-amber-800/70 dark:bg-amber-950/40 dark:text-amber-300 dark:hover:bg-amber-900/50"
              >
                <MessageSquare className="h-3.5 w-3.5" />
                Probar aviso cuidador
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              stopAlarmPlayback();
              onClose();
            }}
            className="h-10 rounded-xl bg-blue-600 px-5 text-xs font-semibold text-white hover:bg-blue-700"
          >
            Listo
          </button>
        </div>
      </div>
    </div>
  );
};
