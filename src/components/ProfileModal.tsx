import React, {useRef, useState} from 'react';
import {Check, Edit3, Eye, ImagePlus, MessageSquare, Phone, Plus, Trash2, User, X} from 'lucide-react';
import {EmergencyContact, PatientPathology, Profile} from '../types';
import {
  createId,
  getProfileEmergencyContacts,
  getProfilePathologies,
} from '../utils/storage';
import {
  PROFILE_AVATAR_PRESETS,
  PROFILE_COLOR_PRESETS,
  ProfileAvatar,
} from './ProfileAvatar';

interface ProfileModalProps {
  profiles: Profile[];
  activeProfileId: string;
  initialViewProfileId?: string | null;
  onSelectProfile: (id: string) => void;
  onAddProfile: (profile: Omit<Profile, 'id'>) => void;
  onUpdateProfile: (id: string, profile: Omit<Profile, 'id'>) => void;
  onDeleteProfile: (id: string) => void;
  onClose: () => void;
}

function calculateAgeYears(birthDate: string): number | null {
  if (!birthDate) return null;
  const dob = new Date(`${birthDate}T00:00:00`);
  if (Number.isNaN(dob.getTime())) return null;
  const today = new Date();
  let age = today.getFullYear() - dob.getFullYear();
  const monthDiff = today.getMonth() - dob.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < dob.getDate())) {
    age--;
  }
  return age >= 0 ? age : null;
}

async function resizeImageToDataUrl(file: File): Promise<string> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('No se pudo leer la imagen seleccionada.'));
      el.src = objectUrl;
    });

    const targetSize = 256;
    const canvas = document.createElement('canvas');
    canvas.width = targetSize;
    canvas.height = targetSize;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('No se pudo procesar la imagen.');

    const minDim = Math.min(img.width, img.height);
    const sx = (img.width - minDim) / 2;
    const sy = (img.height - minDim) / 2;
    ctx.drawImage(img, sx, sy, minDim, minDim, 0, 0, targetSize, targetSize);

    return canvas.toDataURL('image/png');
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export const ProfileModal: React.FC<ProfileModalProps> = ({
  profiles,
  activeProfileId,
  initialViewProfileId = null,
  onSelectProfile,
  onAddProfile,
  onUpdateProfile,
  onDeleteProfile,
  onClose,
}) => {
  const [formMode, setFormMode] = useState<'none' | 'view' | 'add' | 'edit'>(
    initialViewProfileId ? 'view' : 'none'
  );
  const [editingId, setEditingId] = useState<string | null>(null);
  const [viewingId, setViewingId] = useState<string | null>(initialViewProfileId);
  const [name, setName] = useState('');
  const [relationship, setRelationship] = useState('Familiar');
  const [birthDate, setBirthDate] = useState('');
  const [bloodType, setBloodType] = useState('');
  const [allergies, setAllergies] = useState('');
  const [notes, setNotes] = useState('');
  const [accentColor, setAccentColor] = useState('#2563EB');
  const [avatarUrl, setAvatarUrl] = useState<string>('');
  const [emergencyContacts, setEmergencyContacts] = useState<EmergencyContact[]>([]);
  const [caregiverName, setCaregiverName] = useState('');
  const [caregiverPhone, setCaregiverPhone] = useState('');
  const [healthInsurance, setHealthInsurance] = useState('');
  const [healthInsuranceNumber, setHealthInsuranceNumber] = useState('');
  const [pathologies, setPathologies] = useState<PatientPathology[]>([]);
  const [avatarError, setAvatarError] = useState<string | null>(null);

  const customImageInputRef = useRef<HTMLInputElement | null>(null);

  const openViewPanel = (profile: Profile) => {
    setEditingId(null);
    setViewingId(profile.id);
    setAvatarError(null);
    setFormMode('view');
  };

  const openAddForm = () => {
    setEditingId(null);
    setViewingId(null);
    setName('');
    setRelationship('Familiar');
    setBirthDate('');
    setBloodType('');
    setAllergies('');
    setNotes('');
    setAccentColor('#2563EB');
    setAvatarUrl('/avatars/pill_1.png');
    setEmergencyContacts([{id: createId('ec'), name: '', phone: ''}]);
    setCaregiverName('');
    setCaregiverPhone('');
    setHealthInsurance('');
    setHealthInsuranceNumber('');
    setPathologies([{id: createId('pat'), name: '', diagnosedDate: ''}]);
    setAvatarError(null);
    setFormMode('add');
  };

  const openEditForm = (profile: Profile) => {
    setViewingId(null);
    setEditingId(profile.id);
    setName(profile.name);
    setRelationship(profile.relationship);
    setBirthDate(profile.birthDate || '');
    setBloodType(profile.bloodType || '');
    setAllergies(profile.allergies || '');
    setNotes(profile.notes || '');
    setAccentColor(profile.accentColor || '#2563EB');
    setAvatarUrl(profile.avatarUrl || '');
    const existingContacts = getProfileEmergencyContacts(profile);
    setEmergencyContacts(
      existingContacts.length > 0
        ? existingContacts.map((c) => ({...c}))
        : [{id: createId('ec'), name: '', phone: ''}]
    );
    setCaregiverName(profile.caregiverName || '');
    setCaregiverPhone(profile.caregiverPhone || '');
    setHealthInsurance(profile.healthInsurance || '');
    setHealthInsuranceNumber(profile.healthInsuranceNumber || '');
    const existingPathologies = getProfilePathologies(profile);
    setPathologies(
      existingPathologies.length > 0
        ? existingPathologies.map((p) => ({...p}))
        : [{id: createId('pat'), name: '', diagnosedDate: ''}]
    );
    setAvatarError(null);
    setFormMode('edit');
  };

  const addEmergencyContactRow = () => {
    setEmergencyContacts((prev) => [...prev, {id: createId('ec'), name: '', phone: ''}]);
  };

  const updateEmergencyContactRow = (
    id: string,
    field: 'name' | 'phone',
    value: string
  ) => {
    setEmergencyContacts((prev) =>
      prev.map((c) => (c.id === id ? {...c, [field]: value} : c))
    );
  };

  const removeEmergencyContactRow = (id: string) => {
    setEmergencyContacts((prev) => prev.filter((c) => c.id !== id));
  };

  const addPathologyRow = () => {
    setPathologies((prev) => [...prev, {id: createId('pat'), name: '', diagnosedDate: ''}]);
  };

  const updatePathologyRow = (
    id: string,
    field: 'name' | 'diagnosedDate',
    value: string
  ) => {
    setPathologies((prev) =>
      prev.map((p) => (p.id === id ? {...p, [field]: value} : p))
    );
  };

  const removePathologyRow = (id: string) => {
    setPathologies((prev) => prev.filter((p) => p.id !== id));
  };

  const closeForm = () => {
    setFormMode('none');
    setEditingId(null);
    setViewingId(null);
    setAvatarError(null);
  };

  const viewingProfile =
    formMode === 'view' ? profiles.find((p) => p.id === viewingId) ?? null : null;

  const handleCustomImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setAvatarError(null);
    try {
      const dataUrl = await resizeImageToDataUrl(file);
      setAvatarUrl(dataUrl);
    } catch (err) {
      setAvatarError(err instanceof Error ? err.message : 'No se pudo cargar la imagen.');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const cleanedContacts: EmergencyContact[] = emergencyContacts
      .map((c) => ({
        id: c.id,
        name: c.name.trim(),
        phone: c.phone.trim(),
      }))
      .filter((c) => c.name || c.phone);

    const cleanedPathologies: PatientPathology[] = pathologies
      .map((pat) => ({
        id: pat.id,
        name: pat.name.trim(),
        diagnosedDate: pat.diagnosedDate.trim(),
      }))
      .filter((pat) => pat.name || pat.diagnosedDate);

    const payload: Omit<Profile, 'id'> = {
      name: name.trim(),
      relationship: relationship.trim() || 'Familiar',
      birthDate,
      bloodType: bloodType.trim(),
      allergies: allergies.trim(),
      notes: notes.trim(),
      accentColor,
      avatarUrl: avatarUrl || undefined,
      emergencyContacts: cleanedContacts,
      emergencyContactName: cleanedContacts[0]?.name || '',
      emergencyContactPhone: cleanedContacts[0]?.phone || '',
      caregiverName: caregiverName.trim() || undefined,
      caregiverPhone: caregiverPhone.trim() || undefined,
      healthInsurance: healthInsurance.trim(),
      healthInsuranceNumber: healthInsuranceNumber.trim(),
      pathologies: cleanedPathologies,
    };

    if (formMode === 'edit' && editingId) {
      onUpdateProfile(editingId, payload);
    } else {
      onAddProfile(payload);
    }
    closeForm();
  };

  const isCustomUploadedAvatar =
    Boolean(avatarUrl) && !PROFILE_AVATAR_PRESETS.some((p) => p.url === avatarUrl);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/70 sm:p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Perfiles de Pacientes"
    >
      <div className="flex max-h-[92vh] w-full max-w-xl flex-col overflow-hidden rounded-t-3xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900 sm:rounded-2xl">
        <div className="flex shrink-0 justify-center pt-2.5 sm:hidden" aria-hidden="true">
          <div className="h-1 w-10 rounded-full bg-slate-300 dark:bg-slate-700" />
        </div>
        <div className="flex shrink-0 items-center justify-between border-b border-slate-200 px-4 py-3.5 dark:border-slate-800 sm:px-5 sm:py-4">
          <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100 sm:text-base">
            Perfiles de Pacientes
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 sm:h-9 sm:w-9"
          >
            <X className="h-5 w-5 sm:h-4 sm:w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:p-5">
          <div className="divide-y divide-slate-200 rounded-xl border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
            {profiles.map((p) => {
              const active = p.id === activeProfileId;
              const isSelectedRow =
                (formMode === 'edit' && editingId === p.id) ||
                (formMode === 'view' && viewingId === p.id);
              return (
                <div
                  key={p.id}
                  className={`flex flex-col gap-3 p-3.5 sm:flex-row sm:items-center sm:justify-between ${
                    isSelectedRow ? 'bg-blue-50/50 dark:bg-blue-950/20' : ''
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      onSelectProfile(p.id);
                      onClose();
                    }}
                    className="flex min-w-0 flex-1 items-start gap-3 text-left sm:items-center"
                  >
                    <ProfileAvatar profile={p} size="md" />
                    <div className="min-w-0 flex-1">
                      <p className="text-[15px] font-bold leading-snug text-slate-900 dark:text-slate-100 sm:truncate sm:text-sm">
                        {p.name}
                      </p>
                      <p className="mt-0.5 text-[13px] leading-snug text-slate-500 dark:text-slate-400 sm:truncate sm:text-xs">
                        {p.relationship}
                        {p.birthDate ? ` · ${p.birthDate}` : ''}
                        {p.bloodType ? ` · ${p.bloodType}` : ''}
                        {p.allergies ? ` · Alergias: ${p.allergies}` : ''}
                      </p>
                      {(p.healthInsurance || p.healthInsuranceNumber) && (
                        <p className="mt-0.5 text-xs leading-snug text-slate-600 dark:text-slate-300 sm:truncate sm:text-[11px]">
                          Obra social:{' '}
                          <span className="font-medium">
                            {[p.healthInsurance, p.healthInsuranceNumber ? `N.º ${p.healthInsuranceNumber}` : '']
                              .filter(Boolean)
                              .join(' · ')}
                          </span>
                        </p>
                      )}
                      {(() => {
                        const rowPathologies = getProfilePathologies(p);
                        if (rowPathologies.length === 0) return null;
                        return (
                          <p className="mt-0.5 text-xs leading-snug text-slate-600 dark:text-slate-300 sm:truncate sm:text-[11px]">
                            {rowPathologies.length === 1
                              ? 'Patología: '
                              : `Patologías (${rowPathologies.length}): `}
                            <span className="font-medium">
                              {rowPathologies
                                .map((pat) =>
                                  pat.diagnosedDate
                                    ? `${pat.name || 'Sin especificar'} (${pat.diagnosedDate})`
                                    : pat.name
                                )
                                .join(' · ')}
                            </span>
                          </p>
                        );
                      })()}
                      {p.caregiverPhone && (
                        <p className="mt-1 flex items-start gap-1.5 text-xs font-medium leading-snug text-amber-700 dark:text-amber-400 sm:mt-0.5 sm:items-center sm:text-[11px]">
                          <MessageSquare className="mt-0.5 h-3.5 w-3.5 shrink-0 sm:mt-0 sm:h-3 sm:w-3" />
                          <span className="sm:truncate">
                            Cuidador: {[p.caregiverName, p.caregiverPhone].filter(Boolean).join(' · ')}
                          </span>
                        </p>
                      )}
                      {(() => {
                        const rowContacts = getProfileEmergencyContacts(p);
                        if (rowContacts.length === 0) return null;
                        return (
                          <p className="mt-1 flex items-start gap-1.5 text-xs font-medium leading-snug text-rose-600 dark:text-rose-400 sm:mt-0.5 sm:items-center sm:text-[11px]">
                            <Phone className="mt-0.5 h-3.5 w-3.5 shrink-0 sm:mt-0 sm:h-3 sm:w-3" />
                            <span className="sm:truncate">
                              {rowContacts.length === 1 ? 'Emergencia: ' : `Emergencias (${rowContacts.length}): `}
                              {rowContacts
                                .map((c) => [c.name, c.phone].filter(Boolean).join(' · '))
                                .join(' / ')}
                            </span>
                          </p>
                        );
                      })()}
                    </div>
                  </button>
                  <div className="flex shrink-0 items-center justify-end gap-2 border-t border-slate-100 pt-2.5 dark:border-slate-800 sm:gap-1.5 sm:border-t-0 sm:pt-0">
                    {active && (
                      <span
                        className="mr-auto text-[13px] font-semibold sm:mr-1 sm:text-xs"
                        style={{color: p.accentColor || '#2563EB'}}
                      >
                        Activo
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => openViewPanel(p)}
                      aria-label={`Ver perfil ${p.name}`}
                      title="Ver perfil"
                      className="flex h-10 w-10 items-center justify-center rounded-lg border border-blue-200 bg-blue-50/70 text-blue-700 hover:bg-blue-100/80 dark:border-blue-800/70 dark:bg-blue-950/40 dark:text-blue-300 dark:hover:bg-blue-900/50 sm:h-8 sm:w-8"
                    >
                      <Eye className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditForm(p)}
                      aria-label={`Editar perfil ${p.name}`}
                      title="Editar perfil"
                      className="flex h-10 w-10 items-center justify-center rounded-lg border border-blue-200 bg-blue-50/70 text-blue-700 hover:bg-blue-100/80 dark:border-blue-800/70 dark:bg-blue-950/40 dark:text-blue-300 dark:hover:bg-blue-900/50 sm:h-8 sm:w-8"
                    >
                      <Edit3 className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
                    </button>
                    {profiles.length > 1 && (
                      <button
                        type="button"
                        onClick={() => {
                          if (editingId === p.id || viewingId === p.id) closeForm();
                          onDeleteProfile(p.id);
                        }}
                        aria-label={`Eliminar perfil ${p.name}`}
                        title="Eliminar perfil"
                        className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40 sm:h-8 sm:w-8"
                      >
                        <Trash2 className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {formMode === 'none' ? (
            <button
              type="button"
              onClick={openAddForm}
              className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-blue-200 bg-blue-50/70 text-xs font-semibold text-blue-700 hover:bg-blue-100/80 dark:border-blue-800/70 dark:bg-blue-950/40 dark:text-blue-300 dark:hover:bg-blue-900/50"
            >
              <Plus className="h-4 w-4" />
              Agregar nuevo perfil
            </button>
          ) : formMode === 'view' && viewingProfile ? (
            <div className="space-y-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/50">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3 dark:border-slate-800">
                <div className="flex items-center gap-3 min-w-0">
                  <ProfileAvatar profile={viewingProfile} size="lg" />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h4 className="truncate text-base font-bold text-slate-900 dark:text-slate-100">
                        {viewingProfile.name}
                      </h4>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {viewingProfile.relationship}
                      {viewingProfile.id === activeProfileId ? ' · Perfil activo' : ''}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={closeForm}
                  className="text-xs font-semibold text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200"
                >
                  Cerrar vista
                </button>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="rounded-lg border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
                  <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Fecha de nacimiento
                  </p>
                  <p className="mt-1 font-mono text-xs font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                    {viewingProfile.birthDate || 'No especificada'}
                    {(() => {
                      const age = calculateAgeYears(viewingProfile.birthDate);
                      return age !== null ? ` (${age} años)` : '';
                    })()}
                  </p>
                </div>
                <div className="rounded-lg border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
                  <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Grupo sanguíneo
                  </p>
                  <p className="mt-1 text-xs font-semibold text-slate-900 dark:text-slate-100">
                    {viewingProfile.bloodType || 'No especificado'}
                  </p>
                </div>
                <div className="rounded-lg border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
                  <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Alergias
                  </p>
                  <p className="mt-1 text-xs font-semibold text-slate-900 dark:text-slate-100">
                    {viewingProfile.allergies || 'Ninguna registrada'}
                  </p>
                </div>
              </div>

              <div className="rounded-lg border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
                <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Obra social / N.º de afiliado
                </p>
                {viewingProfile.healthInsurance || viewingProfile.healthInsuranceNumber ? (
                  <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-bold text-slate-900 dark:text-slate-100">
                      {viewingProfile.healthInsurance || 'Obra social'}
                    </p>
                    {viewingProfile.healthInsuranceNumber && (
                      <p className="font-mono text-xs font-semibold tabular-nums text-blue-600 dark:text-blue-400">
                        N.º {viewingProfile.healthInsuranceNumber}
                      </p>
                    )}
                  </div>
                ) : (
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Sin número de obra social cargado
                  </p>
                )}
              </div>

              <div className="rounded-lg border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
                {(() => {
                  const viewPathologies = getProfilePathologies(viewingProfile);
                  return (
                    <>
                      <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                        Patologías y fecha ({viewPathologies.length})
                      </p>
                      {viewPathologies.length > 0 ? (
                        <ul className="mt-2 divide-y divide-slate-100 dark:divide-slate-800">
                          {viewPathologies.map((pat) => (
                            <li
                              key={pat.id}
                              className="flex flex-wrap items-center justify-between gap-2 py-2 first:pt-0 last:pb-0"
                            >
                              <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                                {pat.name || 'Patología sin nombre'}
                              </span>
                              <span className="font-mono text-xs tabular-nums text-blue-600 dark:text-blue-400">
                                {pat.diagnosedDate || 'Fecha no especificada'}
                              </span>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                          Sin patologías registradas
                        </p>
                      )}
                    </>
                  );
                })()}
              </div>

              <div className="rounded-lg border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
                <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Cuidador (aviso SMS si no se toma la medicación)
                </p>
                {viewingProfile.caregiverPhone ? (
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900 dark:text-slate-100">
                        {viewingProfile.caregiverName || 'Cuidador'}
                      </p>
                      <p className="font-mono text-xs tabular-nums text-slate-600 dark:text-slate-300">
                        {viewingProfile.caregiverPhone}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <a
                        href={`sms:${viewingProfile.caregiverPhone.replace(/[^\d+]/g, '')}`}
                        className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-blue-600 px-3 text-xs font-semibold text-white hover:bg-blue-700 whitespace-nowrap"
                      >
                        <MessageSquare className="h-3.5 w-3.5" />
                        SMS
                      </a>
                      <a
                        href={`tel:${viewingProfile.caregiverPhone.replace(/[^\d+]/g, '')}`}
                        className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 whitespace-nowrap"
                      >
                        <Phone className="h-3.5 w-3.5" />
                        Llamar
                      </a>
                    </div>
                  </div>
                ) : (
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Sin número de cuidador cargado (se usará el primer contacto de emergencia).
                  </p>
                )}
              </div>

              <div className="rounded-lg border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
                {(() => {
                  const viewContacts = getProfileEmergencyContacts(viewingProfile);
                  return (
                    <>
                      <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                        Llamadas de emergencia ({viewContacts.length})
                      </p>
                      {viewContacts.length > 0 ? (
                        <ul className="mt-2 divide-y divide-slate-100 dark:divide-slate-800">
                          {viewContacts.map((contact) => (
                            <li
                              key={contact.id}
                              className="flex flex-wrap items-center justify-between gap-2 py-2 first:pt-0 last:pb-0"
                            >
                              <div className="min-w-0">
                                <p className="text-xs font-bold text-slate-900 dark:text-slate-100">
                                  {contact.name || 'Contacto de emergencia'}
                                </p>
                                {contact.phone && (
                                  <p className="font-mono text-xs tabular-nums text-slate-600 dark:text-slate-300">
                                    {contact.phone}
                                  </p>
                                )}
                              </div>
                              {contact.phone && (
                                <a
                                  href={`tel:${contact.phone.replace(/[^\d+]/g, '')}`}
                                  className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-rose-600 px-3 text-xs font-semibold text-white hover:bg-rose-700 whitespace-nowrap"
                                >
                                  <Phone className="h-3.5 w-3.5" />
                                  Llamar
                                </a>
                              )}
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                          Sin contactos de emergencia cargados
                        </p>
                      )}
                    </>
                  );
                })()}
              </div>

              {viewingProfile.notes && (
                <div className="rounded-lg border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
                  <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Notas / Antecedentes del perfil
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-slate-700 dark:text-slate-200">
                    {viewingProfile.notes}
                  </p>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                {viewingProfile.id !== activeProfileId && (
                  <button
                    type="button"
                    onClick={() => {
                      onSelectProfile(viewingProfile.id);
                      onClose();
                    }}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50/70 px-3 text-xs font-semibold text-blue-700 hover:bg-blue-100/80 dark:border-blue-800/70 dark:bg-blue-950/40 dark:text-blue-300 dark:hover:bg-blue-900/50"
                  >
                    <Check className="h-3.5 w-3.5" />
                    Usar este perfil
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => openEditForm(viewingProfile)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 text-xs font-semibold text-white hover:bg-blue-700"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                  Editar perfil
                </button>
              </div>
            </div>
          ) : (
            <form
              onSubmit={handleSubmit}
              className="space-y-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/50"
            >
              <div className="flex items-center justify-between border-b border-slate-200 pb-3 dark:border-slate-800">
                <div className="flex items-center gap-3">
                  <ProfileAvatar
                    profile={{name: name || 'Perfil', accentColor, avatarUrl}}
                    size="lg"
                  />
                  <div>
                    <h4 className="text-xs font-bold text-slate-900 dark:text-slate-100">
                      {formMode === 'edit' ? 'Editar perfil de paciente' : 'Nuevo perfil de paciente'}
                    </h4>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Personaliza el ícono, color y datos médicos del paciente
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={closeForm}
                  className="text-xs font-semibold text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200"
                >
                  Cancelar
                </button>
              </div>

              {/* Avatar Picker */}
              <div>
                <label className="mb-2 block text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                  Ícono o imagen del perfil
                </label>
                <div className="grid grid-cols-4 gap-2 sm:grid-cols-7">
                  {PROFILE_AVATAR_PRESETS.map((preset) => {
                    const selected = avatarUrl === preset.url;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => {
                          setAvatarUrl(preset.url);
                          setAvatarError(null);
                        }}
                        title={preset.label}
                        className={`flex flex-col items-center gap-1 rounded-xl border p-1.5 transition-colors ${
                          selected
                            ? 'border-blue-600 bg-blue-50/70 ring-1 ring-blue-600 dark:border-blue-400 dark:bg-blue-950/40'
                            : 'border-slate-200 bg-white hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700'
                        }`}
                      >
                        <img
                          src={preset.url}
                          alt={preset.label}
                          className="h-11 w-11 rounded-full object-cover"
                        />
                        <span className="w-full truncate text-center text-[10px] font-medium text-slate-600 dark:text-slate-300">
                          {preset.label.split(' ')[1] || preset.label}
                        </span>
                      </button>
                    );
                  })}

                  {/* Classic User Icon */}
                  <button
                    type="button"
                    onClick={() => {
                      setAvatarUrl('');
                      setAvatarError(null);
                    }}
                    title="Ícono clásico"
                    className={`flex flex-col items-center justify-center gap-1 rounded-xl border p-1.5 transition-colors ${
                      !avatarUrl
                        ? 'border-blue-600 bg-blue-50/70 ring-1 ring-blue-600 dark:border-blue-400 dark:bg-blue-950/40'
                        : 'border-slate-200 bg-white hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700'
                    }`}
                  >
                    <div
                      className="flex h-11 w-11 items-center justify-center rounded-full text-white"
                      style={{backgroundColor: accentColor}}
                    >
                      <User className="h-5 w-5" />
                    </div>
                    <span className="w-full truncate text-center text-[10px] font-medium text-slate-600 dark:text-slate-300">
                      Clásico
                    </span>
                  </button>

                  {/* Upload custom photo */}
                  <button
                    type="button"
                    onClick={() => customImageInputRef.current?.click()}
                    title="Subir imagen propia"
                    className={`flex flex-col items-center justify-center gap-1 rounded-xl border p-1.5 transition-colors ${
                      isCustomUploadedAvatar
                        ? 'border-blue-600 bg-blue-50/70 ring-1 ring-blue-600 dark:border-blue-400 dark:bg-blue-950/40'
                        : 'border-dashed border-slate-300 bg-white hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:hover:bg-slate-700'
                    }`}
                  >
                    {isCustomUploadedAvatar ? (
                      <img
                        src={avatarUrl}
                        alt="Imagen personalizada"
                        className="h-11 w-11 rounded-full object-cover"
                      />
                    ) : (
                      <div className="flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-200">
                        <ImagePlus className="h-5 w-5" />
                      </div>
                    )}
                    <span className="w-full truncate text-center text-[10px] font-medium text-slate-600 dark:text-slate-300">
                      Subir
                    </span>
                  </button>
                </div>

                <input
                  ref={customImageInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleCustomImageUpload}
                  className="hidden"
                />

                {avatarError && (
                  <p className="mt-1.5 text-xs font-medium text-red-600 dark:text-red-400">
                    {avatarError}
                  </p>
                )}
              </div>

              {/* Accent Color Picker */}
              <div>
                <label className="mb-2 block text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                  Color del perfil
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  {PROFILE_COLOR_PRESETS.map((c) => {
                    const selected = accentColor.toLowerCase() === c.hex.toLowerCase();
                    return (
                      <button
                        key={c.hex}
                        type="button"
                        onClick={() => setAccentColor(c.hex)}
                        aria-label={`Color ${c.label}`}
                        title={c.label}
                        className={`h-7 w-7 rounded-full border-2 transition-transform ${
                          selected
                            ? 'scale-110 border-slate-900 dark:border-white'
                            : 'border-white shadow-sm dark:border-slate-800'
                        }`}
                        style={{backgroundColor: c.hex}}
                      />
                    );
                  })}
                  <label
                    className="inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2 text-[11px] font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                    title="Elegir otro color"
                  >
                    <input
                      type="color"
                      value={accentColor}
                      onChange={(e) => setAccentColor(e.target.value)}
                      className="h-4 w-4 cursor-pointer border-0 bg-transparent p-0"
                    />
                    <span className="font-mono text-[10px] uppercase">{accentColor}</span>
                  </label>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300 sm:text-[11px]">
                    Nombre completo *
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Nombre completo *"
                    className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-base dark:border-slate-700 dark:bg-slate-800 sm:h-10 sm:text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300 sm:text-[11px]">
                    Vínculo / Parentesco
                  </label>
                  <input
                    type="text"
                    value={relationship}
                    onChange={(e) => setRelationship(e.target.value)}
                    placeholder="Ej: Titular, Padre, Madre"
                    className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-base dark:border-slate-700 dark:bg-slate-800 sm:h-10 sm:text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300 sm:text-[11px]">
                    Fecha de nacimiento
                  </label>
                  <input
                    type="date"
                    value={birthDate}
                    onChange={(e) => setBirthDate(e.target.value)}
                    className="h-11 w-full rounded-xl border border-slate-200 bg-white px-2.5 font-mono text-base dark:border-slate-700 dark:bg-slate-800 sm:h-10 sm:text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300 sm:text-[11px]">
                    Grupo sanguíneo
                  </label>
                  <input
                    type="text"
                    value={bloodType}
                    onChange={(e) => setBloodType(e.target.value)}
                    placeholder="Ej: O+"
                    className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-base dark:border-slate-700 dark:bg-slate-800 sm:h-10 sm:text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300 sm:text-[11px]">
                    Alergias
                  </label>
                  <input
                    type="text"
                    value={allergies}
                    onChange={(e) => setAllergies(e.target.value)}
                    placeholder="Ej: Penicilina"
                    className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-base dark:border-slate-700 dark:bg-slate-800 sm:h-10 sm:text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300 sm:text-[11px]">
                    Obra social / Prepaga
                  </label>
                  <input
                    type="text"
                    value={healthInsurance}
                    onChange={(e) => setHealthInsurance(e.target.value)}
                    placeholder="Ej: OSDE 210 / PAMI / IOMA"
                    className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-base dark:border-slate-700 dark:bg-slate-800 sm:h-10 sm:text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300 sm:text-[11px]">
                    Número de obra social / Afiliado
                  </label>
                  <input
                    type="text"
                    value={healthInsuranceNumber}
                    onChange={(e) => setHealthInsuranceNumber(e.target.value)}
                    placeholder="Ej: 3104-8821-04"
                    className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 font-mono text-base dark:border-slate-700 dark:bg-slate-800 sm:h-10 sm:text-xs"
                  />
                </div>
              </div>

              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                    Patologías y fecha de diagnóstico
                  </label>
                  <button
                    type="button"
                    onClick={addPathologyRow}
                    className="inline-flex h-7 items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2.5 text-[11px] font-semibold text-blue-700 hover:bg-blue-100 dark:border-blue-800 dark:bg-blue-950/50 dark:text-blue-300 whitespace-nowrap"
                  >
                    <Plus className="h-3 w-3" />
                    Agregar patología
                  </button>
                </div>

                {pathologies.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-slate-300 bg-white px-3 py-2.5 text-center text-xs text-slate-500 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-400">
                    Sin patologías cargadas. Toca «Agregar patología» para añadir una.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {pathologies.map((pat, idx) => (
                      <div
                        key={pat.id}
                        className="grid grid-cols-1 gap-2 rounded-xl border border-slate-200 bg-white p-2.5 sm:grid-cols-[1fr_160px_auto] sm:items-center dark:border-slate-700 dark:bg-slate-900"
                      >
                        <input
                          type="text"
                          value={pat.name}
                          onChange={(e) =>
                            updatePathologyRow(pat.id, 'name', e.target.value)
                          }
                          placeholder={`Patología ${idx + 1} (Ej: Hipertensión arterial)`}
                          className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs dark:border-slate-700 dark:bg-slate-800"
                        />
                        <input
                          type="date"
                          value={pat.diagnosedDate}
                          onChange={(e) =>
                            updatePathologyRow(pat.id, 'diagnosedDate', e.target.value)
                          }
                          aria-label={`Fecha de diagnóstico patología ${idx + 1}`}
                          className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 font-mono text-xs tabular-nums dark:border-slate-700 dark:bg-slate-800"
                        />
                        <button
                          type="button"
                          onClick={() => removePathologyRow(pat.id)}
                          aria-label={`Quitar patología ${idx + 1}`}
                          title="Quitar patología"
                          className="flex h-9 w-9 shrink-0 items-center justify-center justify-self-end rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-2.5 rounded-xl border border-amber-200/80 bg-amber-50/40 p-3.5 dark:border-amber-900/50 dark:bg-amber-950/20 sm:space-y-2 sm:p-3">
                <div className="flex items-center gap-1.5">
                  <MessageSquare className="h-4 w-4 shrink-0 text-amber-700 dark:text-amber-400 sm:h-3.5 sm:w-3.5" />
                  <label
                    htmlFor="profile-caregiver-phone"
                    className="text-xs font-semibold text-slate-800 dark:text-slate-200 sm:text-[11px]"
                  >
                    Cuidador (aviso SMS si no se toma la medicación)
                  </label>
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <input
                    id="profile-caregiver-name"
                    type="text"
                    value={caregiverName}
                    onChange={(e) => setCaregiverName(e.target.value)}
                    placeholder="Nombre del cuidador (Ej: Carlos Morales)"
                    className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-base dark:border-slate-700 dark:bg-slate-800 sm:h-10 sm:text-xs"
                  />
                  <input
                    id="profile-caregiver-phone"
                    type="tel"
                    value={caregiverPhone}
                    onChange={(e) => setCaregiverPhone(e.target.value)}
                    placeholder="Número SMS / WhatsApp (Ej: +54 9 11 4555-0192)"
                    className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 font-mono text-base dark:border-slate-700 dark:bg-slate-800 sm:h-10 sm:text-xs"
                  />
                </div>
                <p className="text-xs leading-snug text-slate-600 dark:text-slate-400 sm:text-[11px]">
                  Se usará para preparar el mensaje con las medicaciones no tomadas si pasan 10 min sin confirmar.
                </p>
              </div>

              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                    Contactos de llamada de emergencia
                  </label>
                  <button
                    type="button"
                    onClick={addEmergencyContactRow}
                    className="inline-flex h-7 items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2.5 text-[11px] font-semibold text-blue-700 hover:bg-blue-100 dark:border-blue-800 dark:bg-blue-950/50 dark:text-blue-300 whitespace-nowrap"
                  >
                    <Plus className="h-3 w-3" />
                    Agregar otro número
                  </button>
                </div>

                {emergencyContacts.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-slate-300 bg-white px-3 py-2.5 text-center text-xs text-slate-500 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-400">
                    Sin contactos de emergencia. Toca «Agregar otro número» para añadir uno.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {emergencyContacts.map((contact, idx) => (
                      <div
                        key={contact.id}
                        className="grid grid-cols-1 gap-2 rounded-xl border border-slate-200 bg-white p-2.5 sm:grid-cols-[1fr_1fr_auto] sm:items-center dark:border-slate-700 dark:bg-slate-900"
                      >
                        <input
                          type="text"
                          value={contact.name}
                          onChange={(e) =>
                            updateEmergencyContactRow(contact.id, 'name', e.target.value)
                          }
                          placeholder={`Contacto ${idx + 1} (Ej: Carlos Morales)`}
                          className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs dark:border-slate-700 dark:bg-slate-800"
                        />
                        <input
                          type="tel"
                          value={contact.phone}
                          onChange={(e) =>
                            updateEmergencyContactRow(contact.id, 'phone', e.target.value)
                          }
                          placeholder="Teléfono (Ej: +54 9 11 5555-1234)"
                          className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 font-mono text-xs dark:border-slate-700 dark:bg-slate-800"
                        />
                        <button
                          type="button"
                          onClick={() => removeEmergencyContactRow(contact.id)}
                          aria-label={`Quitar contacto de emergencia ${idx + 1}`}
                          title="Quitar contacto"
                          className="flex h-9 w-9 shrink-0 items-center justify-center justify-self-end rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300 sm:text-[11px]">
                  Notas / Antecedentes del perfil
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Observaciones médicas generales..."
                  className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-base dark:border-slate-700 dark:bg-slate-800 sm:h-10 sm:text-xs"
                />
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1 sm:flex sm:justify-end">
                <button
                  type="button"
                  onClick={closeForm}
                  className="h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 sm:h-9 sm:rounded-lg sm:text-xs"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="h-11 rounded-xl bg-blue-600 px-4 text-sm font-semibold text-white hover:bg-blue-700 sm:h-9 sm:rounded-lg sm:text-xs"
                >
                  {formMode === 'edit' ? 'Guardar cambios' : 'Crear perfil'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
