import React, { useState } from 'react';
import { ArrowRight, Lock, Mail, ShieldAlert, UserCheck, UserPlus, Zap } from 'lucide-react';
import { CARD_CATALOG } from '../data/deck';
import type { UserProfile } from '../types/game';
import { sound } from '../utils/sound';
import { ModalFrame } from './ModalFrame';
import { OverloadCard } from './OverloadCard';

interface EntryScreenProps {
  onGuestPlay: () => void;
  onEmailAuth: (mode: 'login' | 'signup', email: string, callsign: string) => void;
  onGoogleOAuth: () => void;
  existingProfile?: UserProfile | null;
  onResumeProfile?: () => void;
}

export const EntryScreen: React.FC<EntryScreenProps> = ({
  onGuestPlay,
  onEmailAuth,
  onGoogleOAuth,
  existingProfile,
  onResumeProfile,
}) => {
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [authTab, setAuthTab] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [callsign, setCallsign] = useState('');
  const [error, setError] = useState('');

  // 5-Card Hero Fan
  const fanCards = [
    { card: CARD_CATALOG[48], rot: -11, y: 16 }, // Double-Down Red
    { card: CARD_CATALOG[8], rot: -5, y: 5 },   // Crimson 9
    { card: CARD_CATALOG[56], rot: 0, y: 0 },   // Glitch System Reset
    { card: CARD_CATALOG[41], rot: 5, y: 5 },   // Blue Shield
    { card: CARD_CATALOG[26], rot: 11, y: 16 }, // Venom 9
  ];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !email.includes('@')) {
      setError('Enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    if (authTab === 'signup' && callsign.trim().length < 3) {
      setError('Callsign must be at least 3 characters.');
      return;
    }
    sound.cardPlay();
    setError('');
    setShowAuthModal(false);
    onEmailAuth(authTab, email.trim(), callsign.trim() || email.split('@')[0].toUpperCase().slice(0, 12));
  };

  return (
    <div
      className="stage-bg"
      style={{
        minHeight: '100vh',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '28px 18px 24px',
      }}
    >
      {/* Top Arena Status Strip */}
      <div
        style={{
          width: '100%',
          maxWidth: 1080,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span
            className="font-mono"
            style={{
              backgroundColor: '#FF1E42',
              color: '#FFFFFF',
              padding: '3px 9px',
              fontSize: '0.7rem',
              fontWeight: 800,
              letterSpacing: '0.1em',
              borderRadius: 2,
            }}
          >
            SEASON 01 // LIVE
          </span>
          <span className="font-mono" style={{ fontSize: '0.74rem', color: '#9AA9C2' }}>
            2–6 PLAYERS • 60-CARD DECK
          </span>
        </div>

        <button
          type="button"
          className="btn"
          style={{ padding: '8px 14px', fontSize: '0.74rem' }}
          onClick={() => {
            sound.click();
            setShowAuthModal(true);
          }}
        >
          <UserPlus size={14} color="#00E5FF" /> SIGN IN / ACCOUNT
        </button>
      </div>

      {/* Center Game Title Stage */}
      <div
        style={{
          width: '100%',
          maxWidth: 820,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          textAlign: 'center',
          gap: 22,
          margin: '16px 0',
        }}
      >
        {/* Interactive Curved Card Fan Showcase */}
        <div
          style={{
            display: 'flex',
            alignItems: 'flex-end',
            justifyContent: 'center',
            paddingTop: 14,
            paddingBottom: 8,
          }}
        >
          {fanCards.map((item, idx) => (
            <div
              key={item.card.id}
              style={{
                marginLeft: idx === 0 ? 0 : -24,
                transform: `translateY(${item.y}px) rotate(${item.rot}deg)`,
                zIndex: idx === 2 ? 10 : 5 - Math.abs(idx - 2),
                transition: 'transform 0.2s ease',
              }}
            >
              <OverloadCard
                card={item.card}
                width={96}
                onMouseEnter={() => sound.hover()}
              />
            </div>
          ))}
        </div>

        {/* Hero Title & Tagline */}
        <div>
          <h1
            className="font-display"
            style={{
              fontSize: 'clamp(2.8rem, 7vw, 4.9rem)',
              fontWeight: 900,
              margin: 0,
              lineHeight: 0.96,
              letterSpacing: '0.12em',
              color: '#F4F7FC',
              textShadow: '0 8px 32px rgba(0,0,0,0.8)',
            }}
          >
            OVER<span style={{ color: '#FF1E42' }}>LOAD</span>
          </h1>
          <div
            className="font-mono"
            style={{
              marginTop: 10,
              fontSize: '0.88rem',
              color: '#00E5FF',
              letterSpacing: '0.16em',
            }}
          >
            GREED VS. TIMING — TACTICAL BLUFFING CARD ARENA
          </div>
          <p
            style={{
              margin: '10px auto 0',
              maxWidth: 500,
              fontSize: '0.96rem',
              color: '#9AA9C2',
              lineHeight: 1.5,
            }}
          >
            Build the shared Energy Stack toward <strong style={{ color: '#F4F7FC' }}>21</strong>, trap opponents with{' '}
            <strong style={{ color: '#FFB800' }}>Blind Bluffs</strong>, or{' '}
            <strong style={{ color: '#7CFF00' }}>Cash Out</strong> to lock your Vault.
          </p>
        </div>

        {/* Primary Play Actions */}
        <div
          style={{
            width: '100%',
            maxWidth: 420,
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
          }}
        >
          <button
            type="button"
            id="btn-play-guest"
            className="btn btn-blue chamfer"
            style={{
              width: '100%',
              padding: '17px 26px',
              fontSize: '1rem',
              letterSpacing: '0.1em',
            }}
            onClick={() => {
              sound.cardPlay(6);
              onGuestPlay();
            }}
          >
            <Zap size={19} /> PLAY AS GUEST (INSTANT DEPLOY) <ArrowRight size={18} />
          </button>

          <div style={{ display: 'grid', gridTemplateColumns: existingProfile ? '1fr 1fr' : '1fr', gap: 8 }}>
            {existingProfile && onResumeProfile && (
              <button
                type="button"
                className="btn btn-green"
                style={{ padding: '11px 14px', fontSize: '0.74rem' }}
                onClick={() => {
                  sound.click();
                  onResumeProfile();
                }}
              >
                <UserCheck size={15} /> RESUME {existingProfile.callsign}
              </button>
            )}
            <button
              type="button"
              className="btn"
              style={{ padding: '11px 14px', fontSize: '0.74rem' }}
              onClick={() => {
                sound.click();
                setShowAuthModal(true);
              }}
            >
              LOG IN / GOOGLE SIGN-IN
            </button>
          </div>
        </div>
      </div>

      {/* Bottom 3-Pillar Game Loop Strip */}
      <div
        style={{
          width: '100%',
          maxWidth: 820,
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
          gap: 10,
        }}
      >
        {[
          ['01 // STACK TO 21', 'Hit exact 21 for a Jackpot bonus. Bust past 21 and lose your best Vault card.', '#00E5FF'],
          ['02 // BLIND BLUFF', 'Drop Energy face-down and claim 1–9. Catch liars for Double Overload.', '#FFB800'],
          ['03 // VAULT TO 50', 'Cash Out before the bust to lock Energy cards. First to 50 PTS wins.', '#7CFF00'],
        ].map(([title, desc, color]) => (
          <div
            key={title}
            className="panel-solid"
            style={{
              padding: '10px 14px',
              borderLeft: `3px solid ${color}`,
            }}
          >
            <div className="font-mono" style={{ fontSize: '0.72rem', fontWeight: 800, color }}>
              {title}
            </div>
            <div style={{ fontSize: '0.78rem', color: '#9AA9C2', marginTop: 3, lineHeight: 1.35 }}>
              {desc}
            </div>
          </div>
        ))}
      </div>

      {/* Account Sign-In / Sign-Up Modal */}
      <ModalFrame
        open={showAuthModal}
        onClose={() => setShowAuthModal(false)}
        title="OPERATIVE AUTHENTICATION"
        subtitle="Sync your Callsign, Win Rate & Vault Rank"
        accentColor="#00E5FF"
      >
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: 6,
            backgroundColor: '#090C12',
            padding: 4,
            border: '1px solid #263145',
            borderRadius: 3,
            marginBottom: 16,
          }}
        >
          <button
            type="button"
            className={`btn ${authTab === 'login' ? 'btn-blue' : ''}`}
            style={{ border: 'none', padding: '9px 12px', fontSize: '0.76rem' }}
            onClick={() => {
              sound.click();
              setAuthTab('login');
              setError('');
            }}
          >
            LOG IN
          </button>
          <button
            type="button"
            className={`btn ${authTab === 'signup' ? 'btn-blue' : ''}`}
            style={{ border: 'none', padding: '9px 12px', fontSize: '0.76rem' }}
            onClick={() => {
              sound.click();
              setAuthTab('signup');
              setError('');
            }}
          >
            SIGN UP
          </button>
        </div>

        <button
          type="button"
          className="btn"
          style={{ width: '100%', padding: '12px 16px', marginBottom: 14, borderColor: '#3B4C69' }}
          onClick={() => {
            sound.cardPlay();
            setShowAuthModal(false);
            onGoogleOAuth();
          }}
        >
          <svg width="16" height="16" viewBox="0 0 24 24">
            <path
              fill="#EA4335"
              d="M12 10.2v3.9h5.5c-.2 1.3-1.5 3.9-5.5 3.9-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.8 3.5 14.6 2.5 12 2.5 6.8 2.5 2.5 6.8 2.5 12s4.3 9.5 9.5 9.5c5.5 0 9.1-3.9 9.1-9.3 0-.6-.1-1.1-.2-1.6H12z"
            />
          </svg>
          CONTINUE WITH GOOGLE (1-CLICK)
        </button>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 11 }}>
          {authTab === 'signup' && (
            <div>
              <label className="font-mono" style={{ display: 'block', fontSize: '0.7rem', color: '#9AA9C2', marginBottom: 4 }}>
                CALLSIGN
              </label>
              <input
                className="input-solid"
                type="text"
                placeholder="CYBER_REAPER"
                maxLength={16}
                value={callsign}
                onChange={(e) => setCallsign(e.target.value.toUpperCase())}
              />
            </div>
          )}

          <div>
            <label className="font-mono" style={{ display: 'block', fontSize: '0.7rem', color: '#9AA9C2', marginBottom: 4 }}>
              EMAIL ADDRESS
            </label>
            <div style={{ position: 'relative' }}>
              <Mail size={15} color="#5A6982" style={{ position: 'absolute', left: 12, top: 13 }} />
              <input
                className="input-solid"
                style={{ paddingLeft: 36 }}
                type="email"
                placeholder="operative@overload.gg"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
          </div>

          <div>
            <label className="font-mono" style={{ display: 'block', fontSize: '0.7rem', color: '#9AA9C2', marginBottom: 4 }}>
              PASSWORD
            </label>
            <div style={{ position: 'relative' }}>
              <Lock size={15} color="#5A6982" style={{ position: 'absolute', left: 12, top: 13 }} />
              <input
                className="input-solid"
                style={{ paddingLeft: 36 }}
                type="password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
          </div>

          {error && (
            <div
              style={{
                backgroundColor: '#240B12',
                border: '1px solid #FF1E42',
                color: '#FF7088',
                padding: '8px 10px',
                fontSize: '0.8rem',
                borderRadius: 3,
                display: 'flex',
                alignItems: 'center',
                gap: 6,
              }}
            >
              <ShieldAlert size={14} /> {error}
            </div>
          )}

          <button type="submit" className="btn btn-blue chamfer" style={{ marginTop: 4 }}>
            {authTab === 'login' ? 'LOG IN TO ARENA' : 'CREATE OPERATIVE'}
          </button>
        </form>
      </ModalFrame>
    </div>
  );
};
