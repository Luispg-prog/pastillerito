import React from 'react';

export const USER_FACES_SHEET_SRC = '/assets/aistudio/image_d21903ab_84793b62.jpg';
const SHEET_WIDTH = 1344;
const SHEET_HEIGHT = 756;

export interface UserFaceOption {
  id: string;
  label: string;
  viewBox: string;
}

export const USER_FACE_OPTIONS: UserFaceOption[] = [
  { id: 'face-1', label: 'Cápsula con gorra', viewBox: '14 239 296 296' },
  { id: 'face-2', label: 'Pastilla con lentes', viewBox: '286 257 264 264' },
  { id: 'face-3', label: 'Pastilla celeste', viewBox: '540 263 264 264' },
  { id: 'face-4', label: 'Cápsula fiesta', viewBox: '775 226 304 304' },
  { id: 'face-5', label: 'Cápsula con moño', viewBox: '1045 243 290 290' },
];

const LEGACY_EMOJI_MAP: Record<string, string> = {
  '😊': 'face-1',
  '😎': 'face-2',
  '🙂': 'face-3',
  '🥳': 'face-4',
  '🤗': 'face-5',
};

export function resolveUserFace(value?: string): UserFaceOption | null {
  if (!value) return null;
  const mappedId = LEGACY_EMOJI_MAP[value] ?? value;
  return USER_FACE_OPTIONS.find((face) => face.id === mappedId) ?? null;
}

export function normalizeUserFaceId(value?: string): string {
  return resolveUserFace(value)?.id ?? '';
}

export const UserFaceGraphic: React.FC<{
  face: UserFaceOption;
  className?: string;
}> = ({ face, className = 'h-full w-full' }) => (
  <svg
    viewBox={face.viewBox}
    className={`block ${className}`}
    role="img"
    aria-label={face.label}
  >
    <image
      href={USER_FACES_SHEET_SRC}
      x={0}
      y={0}
      width={SHEET_WIDTH}
      height={SHEET_HEIGHT}
    />
  </svg>
);

type AvatarSize = 'xs' | 'sm' | 'md' | 'lg';

const SIZE_CLASSES: Record<AvatarSize, string> = {
  xs: 'h-6 w-6 rounded-md text-[10px]',
  sm: 'h-7 w-7 rounded-lg text-[11px]',
  md: 'h-8 w-8 rounded-lg text-xs',
  lg: 'h-12 w-12 rounded-2xl text-base',
};

export const ProfileAvatar: React.FC<{
  name: string;
  avatarColor: string;
  avatarEmoji?: string;
  size?: AvatarSize;
  className?: string;
}> = ({ name, avatarColor, avatarEmoji, size = 'md', className = '' }) => {
  const face = resolveUserFace(avatarEmoji);
  const initials =
    name
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((n) => n[0])
      .join('')
      .toUpperCase() || 'PA';

  if (face) {
    return (
      <div
        className={`flex items-center justify-center overflow-hidden bg-[#F9F2E0] shrink-0 ${SIZE_CLASSES[size]} ${className}`}
        style={{ boxShadow: `inset 0 0 0 2px ${avatarColor}` }}
      >
        <UserFaceGraphic face={face} />
      </div>
    );
  }

  return (
    <div
      className={`flex items-center justify-center font-bold text-white shrink-0 ${SIZE_CLASSES[size]} ${className}`}
      style={{ backgroundColor: avatarColor }}
    >
      {initials}
    </div>
  );
};
