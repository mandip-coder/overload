import React, { useState } from 'react';
import { BookOpen, Eye, Keyboard, Shield, Sliders, Volume2, Zap } from 'lucide-react';
import { CARD_CATALOG } from '../data/deck';
import type { AppSettings } from '../types/game';
import { sound } from '../utils/sound';
import { ModalFrame } from './ModalFrame';
import { OverloadCard } from './OverloadCard';

interface RulesSettingsModalProps {
  open: boolean;
  initialTab: 'rules' | 'settings' | 'deck';
  onClose: () => void;
  settings: AppSettings;
  onUpdateSettings: (next: AppSettings) => void;
}

export const RulesSettingsModal: React.FC<RulesSettingsModalProps> = ({
  open,
  initialTab,
  onClose,
  settings,
  onUpdateSettings,
}) => {
  const [tab, setTab] = useState<'rules' | 'settings' | 'deck'>(initialTab);
  const [deckFilter, setDeckFilter] = useState<'all' | 'energy' | 'circuit' | 'glitch'>('all');

  React.useEffect(() => {
    if (open) setTab(initialTab);
  }, [open, initialTab]);

  const circuitExamples = [
    { action: 'reverse', label: 'REVERSE (4x)', color: '#00E5FF', desc: 'Flip direction (acts as Skip in 2P). +0 to Stack.' },
    { action: 'shield', label: 'SHIELD (4x)', color: '#7CFF00', desc: 'Block 1 Overload or failed Bluff penalty completely.' },
    { action: 'steal', label: 'STEAL (4x)', color: '#FFB800', desc: "Take 1 saved card from an opponent's Vault into yours." },
    { action: 'double_down', label: 'DOUBLE-DOWN (4x)', color: '#FF1E42', desc: 'Next active player must play 2 cards and cannot Cash Out.' },
    { action: 'peek', label: 'PEEK (4x)', color: '#00E5FF', desc: 'Secretly scan any face-down Bluff card or opponent hand card for 4s.' },
  ];

  const glitchCards = CARD_CATALOG.filter((c) => c.category === 'glitch');
  const filteredDeck = CARD_CATALOG.filter((c) => deckFilter === 'all' || c.category === deckFilter);

  return (
    <ModalFrame
      open={open}
      onClose={onClose}
      title={tab === 'rules' ? 'TACTICAL FIELD MANUAL' : tab === 'settings' ? 'ARENA SETTINGS' : '60-CARD DECK GALLERY'}
      subtitle="OVERLOAD // OFFICIAL PROTOCOL (2–6 PLAYERS)"
      accentColor={tab === 'deck' ? '#E838FF' : '#00E5FF'}
      wide
    >
      {/* Tab Selector */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 18, flexWrap: 'wrap' }}>
        <button
          type="button"
          className={`btn ${tab === 'rules' ? 'btn-blue' : ''}`}
          onClick={() => {
            sound.click();
            setTab('rules');
          }}
        >
          <BookOpen size={15} /> HOW TO PLAY
        </button>
        <button
          type="button"
          className={`btn ${tab === 'settings' ? 'btn-blue' : ''}`}
          onClick={() => {
            sound.click();
            setTab('settings');
          }}
        >
          <Sliders size={15} /> SETTINGS
        </button>
        <button
          type="button"
          className={`btn ${tab === 'deck' ? 'btn-purple' : ''}`}
          onClick={() => {
            sound.click();
            setTab('deck');
          }}
        >
          <Zap size={15} /> DECK GALLERY (60)
        </button>
      </div>

      {tab === 'rules' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {/* 3-Step Visual Summary */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 10 }}>
            <div className="panel-elevated" style={{ padding: 14, borderTop: '2px solid #00E5FF' }}>
              <div className="font-mono" style={{ color: '#00E5FF', fontSize: '0.75rem', fontWeight: 700 }}>
                STEP 01 // STACK TO 21
              </div>
              <div className="font-display" style={{ fontSize: '0.92rem', marginTop: 4 }}>
                BUILD THE CORE
              </div>
              <p style={{ fontSize: '0.82rem', color: '#98A6BD', margin: '6px 0 0', lineHeight: 1.45 }}>
                Play Energy (1–9) to raise the shared Stack. Hit <strong>exact 21</strong> for a round-winning Jackpot! Exceeding 21 triggers <strong>OVERLOAD</strong>.
              </p>
            </div>
            <div className="panel-elevated" style={{ padding: 14, borderTop: '2px solid #7CFF00' }}>
              <div className="font-mono" style={{ color: '#7CFF00', fontSize: '0.75rem', fontWeight: 700 }}>
                STEP 02 // CASH OUT
              </div>
              <div className="font-display" style={{ fontSize: '0.92rem', marginTop: 4 }}>
                LOCK YOUR VAULT
              </div>
              <p style={{ fontSize: '0.82rem', color: '#98A6BD', margin: '6px 0 0', lineHeight: 1.45 }}>
                Skip playing a card and pick <strong>1 Energy Card</strong> from the Stack to lock in your Vault. First to <strong>50 PTS</strong> (or top after 3 rounds) wins.
              </p>
            </div>
            <div className="panel-elevated" style={{ padding: 14, borderTop: '2px solid #FFB800' }}>
              <div className="font-mono" style={{ color: '#FFB800', fontSize: '0.75rem', fontWeight: 700 }}>
                STEP 03 // BLUFF OR BUST
              </div>
              <div className="font-display" style={{ fontSize: '0.92rem', marginTop: 4 }}>
                BLIND BLUFFS
              </div>
              <p style={{ fontSize: '0.82rem', color: '#98A6BD', margin: '6px 0 0', lineHeight: 1.45 }}>
                Play Energy face-down and declare 1–9. Opponents can <strong>CALL BLUFF!</strong> Caught liars take Double Overload; false callers lose 1 Vault card.
              </p>
            </div>
          </div>

          {/* 5 Circuit Cards Legend */}
          <div>
            <div
              className="font-display"
              style={{ fontSize: '0.8rem', color: '#00E5FF', marginBottom: 8, display: 'flex', alignItems: 'center', gap: 6 }}
            >
              <Shield size={14} /> CIRCUIT CARDS (20 IN DECK — ADD 0 TO STACK)
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 8 }}>
              {circuitExamples.map((item) => {
                const sample = CARD_CATALOG.find((c) => c.action === item.action && c.color === 'blue')!;
                return (
                  <div
                    key={item.action}
                    className="panel-elevated"
                    style={{ padding: 10, display: 'flex', alignItems: 'center', gap: 10 }}
                  >
                    <OverloadCard card={sample} width={44} colorblindMode={settings.colorblindMode} />
                    <div>
                      <div className="font-mono" style={{ fontSize: '0.76rem', fontWeight: 700, color: item.color }}>
                        {item.label}
                      </div>
                      <div style={{ fontSize: '0.76rem', color: '#98A6BD', lineHeight: 1.35, marginTop: 2 }}>
                        {item.desc}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 4 Glitch Cards Legend */}
          <div>
            <div
              className="font-display"
              style={{ fontSize: '0.8rem', color: '#E838FF', marginBottom: 8, display: 'flex', alignItems: 'center', gap: 6 }}
            >
              <Zap size={14} /> GLITCH ANOMALIES (4 UNIQUE CARDS)
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 8 }}>
              {glitchCards.map((g) => (
                <div
                  key={g.id}
                  className="panel-elevated"
                  style={{ padding: 10, display: 'flex', alignItems: 'center', gap: 10, borderColor: '#48245E' }}
                >
                  <OverloadCard card={g} width={44} colorblindMode={settings.colorblindMode} />
                  <div>
                    <div className="font-mono" style={{ fontSize: '0.76rem', fontWeight: 700, color: '#E838FF' }}>
                      {g.name.toUpperCase()} ({g.shortCode})
                    </div>
                    <div style={{ fontSize: '0.76rem', color: '#98A6BD', lineHeight: 1.35, marginTop: 2 }}>
                      {g.description}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === 'settings' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {/* Volume Sliders */}
          <div className="panel-elevated" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className="font-display" style={{ fontSize: '0.82rem', color: '#00E5FF', display: 'flex', alignItems: 'center', gap: 8 }}>
              <Volume2 size={16} /> AUDIO TELEMETRY
            </div>
            <label style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.84rem' }}>
                <span>Master Volume</span>
                <span className="font-mono" style={{ color: '#00E5FF' }}>{settings.masterVolume}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={settings.masterVolume}
                onChange={(e) => onUpdateSettings({ ...settings, masterVolume: Number(e.target.value) })}
                style={{ accentColor: '#00E5FF' }}
              />
            </label>
            <label style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.84rem' }}>
                <span>SFX Volume</span>
                <span className="font-mono" style={{ color: '#00E5FF' }}>{settings.sfxVolume}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={settings.sfxVolume}
                onChange={(e) => onUpdateSettings({ ...settings, sfxVolume: Number(e.target.value) })}
                style={{ accentColor: '#00E5FF' }}
              />
            </label>
          </div>

          {/* Colorblind Toggle */}
          <div
            className="panel-elevated"
            style={{
              padding: 16,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
            }}
          >
            <div>
              <div className="font-display" style={{ fontSize: '0.84rem', display: 'flex', alignItems: 'center', gap: 8 }}>
                <Eye size={16} color="#7CFF00" /> COLORBLIND MODE (▲ ◆ ● ■)
              </div>
              <div style={{ fontSize: '0.8rem', color: '#98A6BD', marginTop: 4 }}>
                Enforces crisp high-contrast geometric suit shapes & codes on every card corner.
              </div>
            </div>
            <button
              type="button"
              className={`btn ${settings.colorblindMode ? 'btn-green' : ''}`}
              onClick={() => {
                sound.click();
                onUpdateSettings({ ...settings, colorblindMode: !settings.colorblindMode });
              }}
            >
              {settings.colorblindMode ? 'ENABLED' : 'OFF'}
            </button>
          </div>

          {/* Game Speed Toggle */}
          <div
            className="panel-elevated"
            style={{
              padding: 16,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
            }}
          >
            <div>
              <div className="font-display" style={{ fontSize: '0.84rem', display: 'flex', alignItems: 'center', gap: 8 }}>
                <Zap size={16} color="#FFB800" /> AI TURN PACING
              </div>
              <div style={{ fontSize: '0.8rem', color: '#98A6BD', marginTop: 4 }}>
                Speed up AI bot decisions and reaction pacing (`1x` standard or `2x` turbo).
              </div>
            </div>
            <button
              type="button"
              className={`btn ${settings.gameSpeed === 2 ? 'btn-yellow' : 'btn-blue'}`}
              onClick={() => {
                sound.click();
                onUpdateSettings({ ...settings, gameSpeed: settings.gameSpeed === 1 ? 2 : 1 });
              }}
            >
              {settings.gameSpeed}x SPEED
            </button>
          </div>

          {/* Keyboard Shortcuts Guide */}
          <div className="panel-elevated" style={{ padding: 16 }}>
            <div className="font-display" style={{ fontSize: '0.82rem', color: '#FFB800', marginBottom: 10, display: 'flex', alignItems: 'center', gap: 8 }}>
              <Keyboard size={16} /> KEYBOARD SHORTCUTS
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 8 }}>
              {[
                ['1 – 9', 'Select Hand Card'],
                ['P', 'Play Face-Up'],
                ['B', 'Blind Bluff'],
                ['Space', 'Cash Out to Vault'],
                ['C', 'Call Bluff!'],
                ['Esc', 'Close Active Modal'],
              ].map(([key, label]) => (
                <div
                  key={key}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    backgroundColor: '#11151C',
                    border: '1px solid #283142',
                    padding: '7px 10px',
                    borderRadius: 3,
                    fontSize: '0.8rem',
                  }}
                >
                  <span style={{ color: '#98A6BD' }}>{label}</span>
                  <kbd
                    className="font-mono"
                    style={{
                      backgroundColor: '#181E29',
                      border: '1px solid #3A475E',
                      color: '#00E5FF',
                      padding: '2px 7px',
                      borderRadius: 2,
                      fontSize: '0.74rem',
                      fontWeight: 700,
                    }}
                  >
                    {key}
                  </kbd>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === 'deck' && (
        <div>
          <div style={{ display: 'flex', gap: 8, marginBottom: 14, flexWrap: 'wrap' }}>
            {(
              [
                ['all', 'ALL (60)'],
                ['energy', 'ENERGY (36)'],
                ['circuit', 'CIRCUIT (20)'],
                ['glitch', 'GLITCH (4)'],
              ] as const
            ).map(([f, lbl]) => (
              <button
                key={f}
                type="button"
                className={`btn ${deckFilter === f ? 'btn-blue' : ''}`}
                style={{ padding: '7px 12px', fontSize: '0.74rem' }}
                onClick={() => {
                  sound.click();
                  setDeckFilter(f);
                }}
              >
                {lbl}
              </button>
            ))}
          </div>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(105px, 1fr))',
              gap: 10,
              maxHeight: '52vh',
              overflowY: 'auto',
              paddingRight: 4,
            }}
          >
            {filteredDeck.map((card) => (
              <div
                key={card.id}
                className="panel-elevated"
                style={{ padding: 6, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}
              >
                <OverloadCard card={card} width={88} colorblindMode={settings.colorblindMode} />
                <div style={{ fontSize: '0.7rem', color: '#98A6BD', textAlign: 'center', lineHeight: 1.2 }}>
                  {card.name}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </ModalFrame>
  );
};
