import React from 'react';
import {User} from 'lucide-react';
import {Profile} from '../types';

export interface ProfileAvatarPreset {
  id: string;
  label: string;
  url: string;
}

export const PROFILE_AVATAR_PRESETS: ProfileAvatarPreset[] = [
  {id: 'pill_1', label: 'Cápsula Gorra', url: '/avatars/pill_1.png'},
  {id: 'pill_2', label: 'Pastilla Lentes', url: '/avatars/pill_2.png'},
  {id: 'pill_3', label: 'Píldora Flores', url: '/avatars/pill_3.png'},
  {id: 'pill_4', label: 'Cápsula Fiesta', url: '/avatars/pill_4.png'},
  {id: 'pill_5', label: 'Cápsula Moño', url: '/avatars/pill_5.png'},
];

export const PROFILE_COLOR_PRESETS: {label: string; hex: string}[] = [
  {label: 'Azul', hex: '#2563EB'},
  {label: 'Esmeralda', hex: '#059669'},
  {label: 'Violeta', hex: '#7C3AED'},
  {label: 'Rosa', hex: '#E11D48'},
  {label: 'Ámbar', hex: '#D97706'},
  {label: 'Turquesa', hex: '#0891B2'},
  {label: 'Naranja', hex: '#EA580C'},
  {label: 'Pizarra', hex: '#475569'},
];

interface ProfileAvatarProps {
  profile: Pick<Profile, 'name' | 'accentColor' | 'avatarUrl'>;
  size?: 'sm' | 'md' | 'lg';
}

const SIZE_CLASSES: Record<'sm' | 'md' | 'lg', {box: string; icon: string}> = {
  sm: {box: 'h-6 w-6', icon: 'h-3.5 w-3.5'},
  md: {box: 'h-10 w-10', icon: 'h-4 w-4'},
  lg: {box: 'h-14 w-14', icon: 'h-6 w-6'},
};

export const ProfileAvatar: React.FC<ProfileAvatarProps> = ({profile, size = 'md'}) => {
  const color = profile.accentColor || '#2563EB';
  const {box, icon} = SIZE_CLASSES[size];

  if (profile.avatarUrl) {
    return (
      <div
        className={`${box} shrink-0 overflow-hidden rounded-full border-2 bg-white dark:bg-slate-800`}
        style={{
          borderColor: color,
          backgroundColor: `${color}18`,
        }}
      >
        <img
          src={profile.avatarUrl}
          alt={profile.name || 'Avatar de perfil'}
          className="h-full w-full object-cover"
        />
      </div>
    );
  }

  return (
    <div
      className={`${box} flex shrink-0 items-center justify-center rounded-full text-white`}
      style={{backgroundColor: color}}
    >
      <User className={icon} />
    </div>
  );
};
