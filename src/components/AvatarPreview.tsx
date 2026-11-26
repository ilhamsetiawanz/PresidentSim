import React from 'react';
import type { AvatarConfig } from '../core/types';

interface AvatarPreviewProps {
  avatar: AvatarConfig;
  age?: number;
  size?: number;
  className?: string;
}

/**
 * Crisp pixel-art portrait rendered as integer SVG blocks so it scales cleanly
 * across desktop and mobile DPI without blurry anti-aliasing.
 */
export const AvatarPreview: React.FC<AvatarPreviewProps> = ({
  avatar,
  age,
  size = 48,
  className = '',
}) => {
  const { skinTone, hairStyle, suitColor, tieColor, glasses } = avatar;
  const hairColor = age && age >= 60 ? '#cbd5e1' : avatar.hairColor;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      shapeRendering="crispEdges"
      className={`pixelated shrink-0 rounded-md border border-slate-700 bg-slate-900 ${className}`}
      aria-hidden="true"
    >
      {/* Background subtle gradient blocks */}
      <rect width="16" height="16" fill="#0f172a" />
      <rect x="0" y="11" width="16" height="5" fill="#1e293b" />

      {/* Shoulders & Suit */}
      <rect x="2" y="11" width="12" height="5" fill={suitColor} />
      {/* Shirt collar */}
      <rect x="6" y="11" width="4" height="3" fill="#f8fafc" />
      {/* Tie */}
      <rect x="7" y="11" width="2" height="5" fill={tieColor} />

      {/* Neck & Face */}
      <rect x="6" y="10" width="4" height="2" fill={skinTone} />
      <rect x="4" y="4" width="8" height="7" fill={skinTone} />

      {/* Eyes */}
      <rect x="5" y="7" width="2" height="1" fill="#0f172a" />
      <rect x="9" y="7" width="2" height="1" fill="#0f172a" />

      {/* Mouth */}
      <rect x="7" y="9" width="2" height="1" fill="#9a3412" />

      {/* Glasses */}
      {glasses && (
        <>
          <rect x="4" y="6" width="4" height="3" fill="none" stroke="#94a3b8" strokeWidth="0.6" />
          <rect x="8" y="6" width="4" height="3" fill="none" stroke="#94a3b8" strokeWidth="0.6" />
        </>
      )}

      {/* Hair styles */}
      {hairStyle === 'neat' && (
        <>
          <rect x="4" y="2" width="8" height="3" fill={hairColor} />
          <rect x="3" y="4" width="1" height="3" fill={hairColor} />
          <rect x="12" y="4" width="1" height="3" fill={hairColor} />
        </>
      )}
      {hairStyle === 'parted' && (
        <>
          <rect x="4" y="2" width="8" height="2" fill={hairColor} />
          <rect x="4" y="4" width="5" height="1" fill={hairColor} />
          <rect x="3" y="4" width="1" height="3" fill={hairColor} />
          <rect x="12" y="4" width="1" height="2" fill={hairColor} />
        </>
      )}
      {hairStyle === 'curly' && (
        <>
          <rect x="3" y="2" width="10" height="3" fill={hairColor} />
          <rect x="3" y="4" width="2" height="4" fill={hairColor} />
          <rect x="11" y="4" width="2" height="4" fill={hairColor} />
        </>
      )}
      {hairStyle === 'bob' && (
        <>
          <rect x="3" y="2" width="10" height="3" fill={hairColor} />
          <rect x="3" y="5" width="1" height="6" fill={hairColor} />
          <rect x="12" y="5" width="1" height="6" fill={hairColor} />
        </>
      )}
      {hairStyle === 'bald' && (
        <>
          <rect x="3" y="5" width="1" height="2" fill={hairColor} />
          <rect x="12" y="5" width="1" height="2" fill={hairColor} />
        </>
      )}
    </svg>
  );
};
