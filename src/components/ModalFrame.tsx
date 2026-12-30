import React, { useEffect } from 'react';
import { X } from 'lucide-react';

interface ModalFrameProps {
  open: boolean;
  onClose?: () => void;
  title: string;
  subtitle?: string;
  accentColor?: string;
  wide?: boolean;
  dismissible?: boolean;
  children: React.ReactNode;
}

export const ModalFrame: React.FC<ModalFrameProps> = ({
  open,
  onClose,
  title,
  subtitle,
  accentColor = '#00E5FF',
  wide = false,
  dismissible = true,
  children,
}) => {
  useEffect(() => {
    if (!open || !dismissible || !onClose) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, dismissible, onClose]);

  if (!open) return null;

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={() => {
        if (dismissible && onClose) onClose();
      }}
    >
      <div
        className={`modal-card ${wide ? 'modal-card-wide' : ''}`}
        style={{ borderColor: accentColor === '#00E5FF' ? '#3A475E' : accentColor }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '14px 18px',
            backgroundColor: '#181E29',
            borderBottom: '1px solid #283142',
          }}
        >
          <div>
            <div
              className="font-display"
              style={{
                fontSize: '0.95rem',
                fontWeight: 800,
                color: accentColor,
                letterSpacing: '0.08em',
              }}
            >
              {title}
            </div>
            {subtitle && (
              <div style={{ fontSize: '0.78rem', color: '#98A6BD', marginTop: 2 }}>{subtitle}</div>
            )}
          </div>
          {dismissible && onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close modal"
              style={{
                background: '#11151C',
                border: '1px solid #283142',
                color: '#98A6BD',
                width: 32,
                height: 32,
                borderRadius: 3,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
              }}
            >
              <X size={16} />
            </button>
          )}
        </div>
        <div style={{ padding: '18px' }}>{children}</div>
      </div>
    </div>
  );
};
