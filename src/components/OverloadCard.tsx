import React, { useEffect, useState } from 'react';
import { Eye, Repeat, Shield, Sparkles, Swords, Zap } from 'lucide-react';
import { CARD_BACK_IMAGE } from '../data/deck';
import type { CardColor, CardDef } from '../types/game';

interface OverloadCardProps {
  card: CardDef;
  faceDown?: boolean;
  declaredValue?: number;
  selected?: boolean;
  disabled?: boolean;
  empLocked?: boolean;
  colorblindMode?: boolean;
  width?: number;
  onClick?: () => void;
  onMouseEnter?: () => void;
  onMouseLeave?: () => void;
  badgeText?: string;
  animateSlam?: boolean;
  animateFlip?: boolean;
  tiltOnHover?: boolean;
  style?: React.CSSProperties;
}

const ACCENT_MAP: Record<CardColor, string> = {
  red: '#FF1E42',
  blue: '#00E5FF',
  green: '#7CFF00',
  yellow: '#FFB800',
  glitch: '#E838FF',
};

const BG_TINT_MAP: Record<CardColor, string> = {
  red: '#1D0A11',
  blue: '#081B24',
  green: '#0D1E0A',
  yellow: '#201706',
  glitch: '#1E0B26',
};

export const OverloadCard: React.FC<OverloadCardProps> = ({
  card,
  faceDown = false,
  declaredValue,
  selected = false,
  disabled = false,
  empLocked = false,
  colorblindMode = false,
  width = 110,
  onClick,
  onMouseEnter,
  onMouseLeave,
  badgeText,
  animateSlam = false,
  animateFlip = false,
  tiltOnHover = true,
  style,
}) => {
  const accent = faceDown ? '#FFB800' : ACCENT_MAP[card.color];
  const bgTint = faceDown ? '#131621' : BG_TINT_MAP[card.color];
  const src = faceDown ? CARD_BACK_IMAGE : card.imagePath;
  const [imgFailed, setImgFailed] = useState(false);
  const [tilt, setTilt] = useState<{ rx: number; ry: number }>({ rx: 0, ry: 0 });

  useEffect(() => {
    setImgFailed(false);
  }, [src]);

  const isSpecial = !faceDown && (card.category === 'circuit' || card.category === 'glitch');

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!tiltOnHover || disabled) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({ rx: -y * 14, ry: x * 14 });
  };

  const renderFallbackIcon = () => {
    const iconSize = width < 80 ? 22 : 30;
    if (faceDown) return <Zap size={iconSize} color="#FF1E42" />;
    if (card.category === 'energy') {
      return (
        <div
          className="font-display"
          style={{
            fontSize: width < 80 ? '1.65rem' : '2.25rem',
            fontWeight: 900,
            color: '#F4F7FC',
            textShadow: `0 0 14px ${accent}`,
            lineHeight: 1,
          }}
        >
          {card.value}
        </div>
      );
    }
    switch (card.action) {
      case 'reverse':
        return <Repeat size={iconSize} color={accent} />;
      case 'shield':
        return <Shield size={iconSize} color={accent} />;
      case 'steal':
        return <Swords size={iconSize} color={accent} />;
      case 'double_down':
        return (
          <span className="font-display" style={{ fontSize: width < 80 ? '1.25rem' : '1.7rem', fontWeight: 900, color: accent }}>
            2×
          </span>
        );
      case 'peek':
        return <Eye size={iconSize} color={accent} />;
      default:
        return <Sparkles size={iconSize} color={accent} />;
    }
  };

  return (
    <div
      role={onClick ? 'button' : undefined}
      tabIndex={onClick && !disabled ? 0 : undefined}
      aria-label={faceDown ? `Face-down card claimed ${declaredValue ?? '?'}` : card.name}
      onClick={!disabled ? onClick : undefined}
      onMouseMove={handleMouseMove}
      onMouseEnter={onMouseEnter}
      onMouseLeave={() => {
        setTilt({ rx: 0, ry: 0 });
        onMouseLeave?.();
      }}
      onKeyDown={(e) => {
        if (!disabled && onClick && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          onClick();
        }
      }}
      className={`overload-card-frame ${isSpecial ? 'foil' : ''} ${onClick ? 'interactive' : ''} ${
        selected ? 'selected' : ''
      } ${disabled ? 'disabled' : ''} ${animateSlam ? 'fx-card-slam' : ''} ${animateFlip ? 'fx-card-reveal' : ''}`}
      style={{
        width,
        borderColor: selected ? '#00E5FF' : empLocked ? '#FF1E42' : faceDown ? '#FFB800' : accent,
        transform:
          tilt.rx !== 0 || tilt.ry !== 0
            ? `${style?.transform ?? ''} perspective(700px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`
            : style?.transform,
        ...style,
      }}
    >
      {!imgFailed ? (
        <img
          src={src}
          alt={faceDown ? 'OVERLOAD Card Back' : card.name}
          decoding="async"
          draggable={false}
          onError={() => setImgFailed(true)}
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            display: 'block',
          }}
        />
      ) : (
        /* High-craft holographic vector card art if image cannot load */
        <div
          style={{
            width: '100%',
            height: '100%',
            background: `radial-gradient(circle at 50% 42%, ${bgTint} 0%, #090C12 85%)`,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            padding: width < 80 ? 5 : 7,
            userSelect: 'none',
            position: 'relative',
          }}
        >
          {/* Top corner index & tier bars */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span
              className="font-mono"
              style={{
                backgroundColor: '#07090E',
                border: `1px solid ${accent}`,
                color: accent,
                fontSize: width < 80 ? '0.68rem' : '0.84rem',
                fontWeight: 900,
                padding: '1px 5px',
                borderRadius: 2,
                lineHeight: 1.1,
              }}
            >
              {faceDown ? 'OVL' : card.shortCode}
            </span>
            <span style={{ fontSize: width < 80 ? '0.7rem' : '0.85rem', color: accent }}>
              {faceDown ? '⚡' : card.shape}
            </span>
          </div>

          {/* Center Reactor Core Ring */}
          <div
            style={{
              flex: 1,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              position: 'relative',
            }}
          >
            <div
              style={{
                width: width * 0.56,
                height: width * 0.56,
                borderRadius: '50%',
                border: `2px solid ${accent}`,
                boxShadow: `inset 0 0 14px rgba(0,0,0,0.8), 0 0 12px ${accent}33`,
                backgroundColor: '#0A0E16',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              {renderFallbackIcon()}
            </div>
          </div>

          {/* 9-Cell Energy Bar (for Energy cards) + Name Plate */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
            {!faceDown && card.category === 'energy' && (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(9, 1fr)', gap: 1.5 }}>
                {Array.from({ length: 9 }, (_, i) => (
                  <div
                    key={i}
                    style={{
                      height: 3,
                      backgroundColor: i < card.value ? accent : '#1C2434',
                    }}
                  />
                ))}
              </div>
            )}
            <div
              className="font-mono"
              style={{
                backgroundColor: '#07090E',
                border: '1px solid #263145',
                color: '#F4F7FC',
                fontSize: width < 80 ? '0.5rem' : '0.6rem',
                fontWeight: 700,
                textAlign: 'center',
                padding: '2px 3px',
                borderRadius: 2,
                textTransform: 'uppercase',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              {faceDown ? 'OVERLOAD' : card.name.replace(/^(Crimson|Cyber|Venom|Solar)\s+/i, '')}
            </div>
          </div>
        </div>
      )}

      {/* Colorblind Mode corner geometric badge (over PNG artwork) */}
      {!imgFailed && colorblindMode && !faceDown && (
        <div
          style={{
            position: 'absolute',
            top: 4,
            right: 4,
            backgroundColor: '#07090E',
            border: `1px solid ${accent}`,
            color: accent,
            padding: '2px 5px',
            borderRadius: 3,
            fontSize: width < 85 ? '0.66rem' : '0.76rem',
            fontWeight: 800,
            fontFamily: 'var(--font-mono)',
            display: 'flex',
            alignItems: 'center',
            gap: 3,
            lineHeight: 1,
          }}
        >
          <span>{card.shape}</span>
          <span>{card.shortCode}</span>
        </div>
      )}

      {/* Face-Down Blind Bluff Scanner & Claimed Tag */}
      {faceDown && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: 5,
            pointerEvents: 'none',
          }}
        >
          {declaredValue !== undefined && <div className="bluff-scanline" />}
          <div
            style={{
              alignSelf: 'flex-end',
              backgroundColor: '#FFB800',
              color: '#07090E',
              fontFamily: 'var(--font-mono)',
              fontWeight: 900,
              fontSize: width < 90 ? '0.74rem' : '0.88rem',
              width: width < 90 ? 22 : 26,
              height: width < 90 ? 22 : 26,
              borderRadius: 3,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            ?
          </div>
          {declaredValue !== undefined && (
            <div
              style={{
                width: '100%',
                backgroundColor: '#07090E',
                border: '1px solid #FFB800',
                color: '#FFB800',
                fontFamily: 'var(--font-mono)',
                fontWeight: 800,
                fontSize: width < 90 ? '0.6rem' : '0.7rem',
                textAlign: 'center',
                padding: '2px 4px',
                borderRadius: 2,
              }}
            >
              CLAIMED: {declaredValue}
            </div>
          )}
        </div>
      )}

      {/* EMP Frozen Lock */}
      {empLocked && !faceDown && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            backgroundColor: 'rgba(10, 8, 16, 0.86)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            border: '2px solid #E838FF',
          }}
        >
          <span
            className="font-mono"
            style={{
              backgroundColor: '#E838FF',
              color: '#07090E',
              fontSize: '0.62rem',
              fontWeight: 800,
              padding: '2px 6px',
              borderRadius: 2,
            }}
          >
            ⚡ EMP
          </span>
        </div>
      )}

      {/* Mirror / Custom Tag */}
      {badgeText && !faceDown && (
        <div
          className="font-mono"
          style={{
            position: 'absolute',
            bottom: 4,
            left: 4,
            right: 4,
            backgroundColor: '#07090E',
            border: `1px solid ${accent}`,
            color: accent,
            fontSize: '0.6rem',
            fontWeight: 800,
            padding: '2px 4px',
            textAlign: 'center',
            borderRadius: 2,
          }}
        >
          {badgeText}
        </div>
      )}
    </div>
  );
};
