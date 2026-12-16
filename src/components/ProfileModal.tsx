import React, { useState } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import { EmergencyContact, PatientProfile } from '../types/medicontrol';
import { generateId, getEmergencyContacts } from '../utils/storage';
import {
  normalizeUserFaceId,
  ProfileAvatar,
  USER_FACE_OPTIONS,
  UserFaceGraphic,
} from './ProfileAvatar';

const AVATAR_PALETTE = [
  '#1D4ED8',
  '#0F766E',
  '#4338CA',
  '#0369A1',
  '#B45309',
  '#BE123C',
  '#334155',
];

const BLOOD_TYPES = ['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'Desconocido'];

interface ProfileModalProps {
  profile: PatientProfile | null; // null = creating new
  canDelete: boolean;
  onSave: (profile: PatientProfile) => void;
  onDelete?: (id: string) => void;
  onClose: () => void;
}

export const ProfileModal: React.FC<ProfileModalProps> = ({
  profile,
  canDelete,
  onSave,
  onDelete,
  onClose,
}) => {
  const [name, setName] = useState(profile?.name ?? '');
  const [relation, setRelation] = useState(profile?.relation ?? 'Familiar');
  const [birthDate, setBirthDate] = useState(profile?.birthDate ?? '1990-01-01');
  const [bloodType, setBloodType] = useState(profile?.bloodType ?? 'O+');
  const [weightKg, setWeightKg] = useState(String(profile?.weightKg ?? 70));
  const [heightCm, setHeightCm] = useState(String(profile?.heightCm ?? 170));
  const [allergies, setAllergies] = useState(profile?.allergies ?? '');
  const [conditions, setConditions] = useState(profile?.conditions ?? '');
  const [primaryDoctor, setPrimaryDoctor] = useState(profile?.primaryDoctor ?? '');
  const [emergencyContacts, setEmergencyContacts] = useState<EmergencyContact[]>(() => {
    const existing = profile ? getEmergencyContacts(profile) : [];
    return existing.length > 0
      ? existing
      : [{ id: generateId('emg'), label: 'Principal', phone: '' }];
  });
  const [avatarColor, setAvatarColor] = useState(profile?.avatarColor ?? AVATAR_PALETTE[0]);
  const [avatarEmoji, setAvatarEmoji] = useState(
    profile ? normalizeUserFaceId(profile.avatarEmoji) : USER_FACE_OPTIONS[0].id
  );

  const initials =
    name
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((n) => n[0])
      .join('')
      .toUpperCase() || 'PA';

  const handleAddContactRow = () => {
    setEmergencyContacts((prev) => [
      ...prev,
      { id: generateId('emg'), label: '', phone: '' },
    ]);
  };

  const handleUpdateContact = (
    id: string,
    field: 'label' | 'phone',
    value: string
  ) => {
    setEmergencyContacts((prev) =>
      prev.map((c) => (c.id === id ? { ...c, [field]: value } : c))
    );
  };

  const handleRemoveContact = (id: string) => {
    setEmergencyContacts((prev) => {
      const next = prev.filter((c) => c.id !== id);
      return next.length > 0
        ? next
        : [{ id: generateId('emg'), label: '', phone: '' }];
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const cleanedContacts = emergencyContacts
      .map((c) => ({
        id: c.id || generateId('emg'),
        label: c.label?.trim() || undefined,
        phone: c.phone.trim(),
      }))
      .filter((c) => Boolean(c.phone));

    onSave({
      id: profile?.id ?? generateId('prof'),
      name: name.trim(),
      relation: relation.trim() || 'Paciente',
      birthDate,
      bloodType,
      weightKg: Math.max(0.5, parseFloat(weightKg) || 0),
      heightCm: Math.max(30, parseFloat(heightCm) || 0),
      allergies: allergies.trim(),
      conditions: conditions.trim(),
      primaryDoctor: primaryDoctor.trim(),
      emergencyPhone: cleanedContacts[0]?.phone ?? '',
      emergencyContacts: cleanedContacts,
      avatarColor,
      avatarEmoji: avatarEmoji || undefined,
      createdAt: profile?.createdAt ?? new Date().toISOString(),
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 p-0 backdrop-blur-sm sm:items-center sm:p-4">
      <div className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-t-3xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900 sm:rounded-2xl">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4 dark:border-slate-800">
          <div>
            <h2 className="text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100">
              {profile ? 'Editar perfil clínico' : 'Nuevo perfil de paciente'}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Cada perfil mantiene su propio stock, tratamientos, tomas e historia clínica.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar modal"
            className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Nombre completo *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ej. Elena Morales"
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:bg-white dark:focus:bg-slate-950 focus:outline-none dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-100 dark:focus:border-blue-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Vínculo / Etiqueta
              </label>
              <input
                type="text"
                value={relation}
                onChange={(e) => setRelation(e.target.value)}
                placeholder="Titular, Hijo, Madre, Adulto Mayor..."
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:bg-white dark:focus:bg-slate-950 focus:outline-none dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-100 dark:focus:border-blue-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div className="col-span-2 sm:col-span-1">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Nacimiento
              </label>
              <input
                type="date"
                value={birthDate}
                onChange={(e) => setBirthDate(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2.5 font-mono text-xs text-slate-900 focus:border-blue-600 focus:bg-white dark:focus:bg-slate-950 focus:outline-none dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Grupo sanguíneo
              </label>
              <select
                value={bloodType}
                onChange={(e) => setBloodType(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:bg-white dark:focus:bg-slate-950 focus:outline-none dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-100"
              >
                {BLOOD_TYPES.map((bt) => (
                  <option key={bt} value={bt}>
                    {bt}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Peso (kg)
              </label>
              <input
                type="number"
                step="0.1"
                min="0.5"
                value={weightKg}
                onChange={(e) => setWeightKg(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2.5 font-mono text-sm text-slate-900 focus:border-blue-600 focus:bg-white dark:focus:bg-slate-950 focus:outline-none dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Talla (cm)
              </label>
              <input
                type="number"
                step="1"
                min="30"
                value={heightCm}
                onChange={(e) => setHeightCm(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2.5 font-mono text-sm text-slate-900 focus:border-blue-600 focus:bg-white dark:focus:bg-slate-950 focus:outline-none dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-100"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Alergias registradas
            </label>
            <input
              type="text"
              value={allergies}
              onChange={(e) => setAllergies(e.target.value)}
              placeholder="Ej. Penicilina, AINES, látex..."
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:bg-white dark:focus:bg-slate-950 focus:outline-none dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-100"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Condiciones / Antecedentes crónicos
            </label>
            <input
              type="text"
              value={conditions}
              onChange={(e) => setConditions(e.target.value)}
              placeholder="Ej. Hipertensión, hipotiroidismo, asma..."
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:bg-white dark:focus:bg-slate-950 focus:outline-none dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-100"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Médico de cabecera
            </label>
            <input
              type="text"
              value={primaryDoctor}
              onChange={(e) => setPrimaryDoctor(e.target.value)}
              placeholder="Dr./Dra. y especialidad"
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:bg-white dark:focus:bg-slate-950 focus:outline-none dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-100"
            />
          </div>

          <div>
            <div className="flex items-center justify-between gap-2">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Contactos de emergencia
              </label>
              <button
                type="button"
                onClick={handleAddContactRow}
                className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-blue-600 transition-colors hover:bg-blue-50 dark:text-blue-400 dark:hover:bg-blue-950/40"
              >
                <Plus className="h-3.5 w-3.5" />
                Agregar número
              </button>
            </div>
            <div className="mt-1.5 space-y-2">
              {emergencyContacts.map((contact, idx) => (
                <div key={contact.id} className="flex items-center gap-2">
                  <input
                    type="text"
                    value={contact.label ?? ''}
                    onChange={(e) =>
                      handleUpdateContact(contact.id, 'label', e.target.value)
                    }
                    placeholder={idx === 0 ? 'Familiar / Principal' : 'Ej. SAME, Hijo...'}
                    className="w-36 shrink-0 rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2.5 text-xs text-slate-900 focus:border-blue-600 focus:bg-white dark:focus:bg-slate-950 focus:outline-none dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-100 sm:w-44"
                  />
                  <input
                    type="tel"
                    value={contact.phone}
                    onChange={(e) =>
                      handleUpdateContact(contact.id, 'phone', e.target.value)
                    }
                    placeholder="+54 11 ..."
                    className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 font-mono text-sm text-slate-900 focus:border-blue-600 focus:bg-white dark:focus:bg-slate-950 focus:outline-none dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-100"
                  />
                  {(emergencyContacts.length > 1 || contact.phone || contact.label) && (
                    <button
                      type="button"
                      onClick={() => handleRemoveContact(contact.id)}
                      aria-label="Quitar contacto de emergencia"
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 text-slate-400 transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 dark:border-slate-700 dark:hover:border-rose-900/50 dark:hover:bg-rose-950/40 dark:hover:text-rose-400"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200/80 bg-slate-50/60 p-4 dark:border-slate-800 dark:bg-slate-950/40">
            <div className="flex items-center gap-3.5">
              <ProfileAvatar
                name={name || 'PA'}
                avatarColor={avatarColor}
                avatarEmoji={avatarEmoji || undefined}
                size="lg"
                className="shadow-sm"
              />
              <div className="min-w-0">
                <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                  Personalización del perfil
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Elegí una cara y un color identificatorio.
                </p>
              </div>
            </div>

            <div className="mt-4">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Cara del usuario (5 opciones)
              </label>
              <div className="mt-2 flex flex-wrap items-center gap-2.5">
                {USER_FACE_OPTIONS.map((face) => {
                  const selected = avatarEmoji === face.id;
                  return (
                    <button
                      key={face.id}
                      type="button"
                      onClick={() => setAvatarEmoji(face.id)}
                      aria-label={`Seleccionar cara ${face.label}`}
                      title={face.label}
                      className={`flex h-12 w-12 items-center justify-center overflow-hidden rounded-xl border bg-[#F9F2E0] p-0.5 transition-all ${
                        selected
                          ? 'scale-105 border-blue-600 ring-2 ring-blue-600/30 dark:border-blue-400'
                          : 'border-slate-200 hover:border-slate-300 dark:border-slate-700'
                      }`}
                    >
                      <UserFaceGraphic face={face} className="h-full w-full rounded-lg" />
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => setAvatarEmoji('')}
                  aria-label="Usar iniciales en lugar de cara"
                  className={`flex h-12 items-center justify-center rounded-xl border px-3 text-xs font-semibold transition-all ${
                    avatarEmoji === ''
                      ? 'border-blue-600 bg-blue-50 text-blue-700 ring-2 ring-blue-600/25 dark:border-blue-400 dark:bg-blue-950/60 dark:text-blue-300'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
                  }`}
                >
                  Iniciales ({initials})
                </button>
              </div>
            </div>

            <div className="mt-4">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Color identificatorio del perfil
              </label>
              <div className="mt-2 flex flex-wrap gap-2.5">
                {AVATAR_PALETTE.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => setAvatarColor(hex)}
                    aria-label={`Seleccionar color ${hex}`}
                    className={`h-8 w-8 rounded-full transition-transform ${
                      avatarColor === hex
                        ? 'scale-110 ring-2 ring-slate-900 ring-offset-2 dark:ring-white dark:ring-offset-slate-900'
                        : 'opacity-80 hover:opacity-100'
                    }`}
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
            {profile && canDelete && onDelete ? (
              <button
                type="button"
                onClick={() => onDelete(profile.id)}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold text-rose-600 transition-colors hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40"
              >
                <Trash2 className="h-4 w-4" />
                Eliminar perfil
              </button>
            ) : (
              <span />
            )}

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="min-h-[44px] rounded-xl bg-blue-600 px-5 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
              >
                Guardar perfil
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
