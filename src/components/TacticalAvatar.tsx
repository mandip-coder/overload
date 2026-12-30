import React from 'react';

interface TacticalAvatarProps {
  avatarId: number;
  size?: number;
  accent?: string;
}

const AVATAR_COLORS = ['#00E5FF', '#FF1E42', '#7CFF00', '#FFB800', '#E838FF', '#38BDF8'];

export const TacticalAvatar: React.FC<TacticalAvatarProps> = ({ avatarId, size = 36, accent }) => {
  const idx = Math.abs((avatarId - 1) % 6);
  const stroke = accent || AVATAR_COLORS[idx];

  return (
    <div
      style={{
        width: size,
        height: size,
        backgroundColor: '#0B0E14',
        border: `1px solid ${stroke}`,
        borderRadius: 4,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
      }}
    >
      <svg width={size * 0.68} height={size * 0.68} viewBox="0 0 24 24" fill="none">
        {idx === 0 && (
          <>
            <polygon points="12,2 21,8 18,20 6,20 3,8" stroke={stroke} strokeWidth="2" />
            <circle cx="12" cy="12" r="3" fill={stroke} />
          </>
        )}
        {idx === 1 && (
          <>
            <polygon points="12,2 22,12 12,22 2,12" stroke={stroke} strokeWidth="2" />
            <path d="M8 12h8M12 8v8" stroke={stroke} strokeWidth="2" />
          </>
        )}
        {idx === 2 && (
          <>
            <polygon points="12,3 21,19 3,19" stroke={stroke} strokeWidth="2" />
            <polygon points="12,9 16,16 8,16" fill={stroke} />
          </>
        )}
        {idx === 3 && (
          <>
            <rect x="4" y="4" width="16" height="16" stroke={stroke} strokeWidth="2" />
            <path d="M7 9l5 5 5-5" stroke={stroke} strokeWidth="2" />
          </>
        )}
        {idx === 4 && (
          <>
            <path d="M13 2L4 14h7l-1 8 10-12h-7l0-8z" stroke={stroke} strokeWidth="2" fill="none" />
          </>
        )}
        {idx === 5 && (
          <>
            <circle cx="12" cy="12" r="8" stroke={stroke} strokeWidth="2" />
            <circle cx="12" cy="12" r="3" stroke={stroke} strokeWidth="2" />
            <path d="M12 2v3M12 19v3M2 12h3M19 12h3" stroke={stroke} strokeWidth="2" />
          </>
        )}
      </svg>
    </div>
  );
};
