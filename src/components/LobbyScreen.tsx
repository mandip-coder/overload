import React, { useEffect, useState } from 'react';
import {
  Bot,
  HelpCircle,
  KeyRound,
  Layers,
  LogOut,
  Play,
  Settings,
  ShieldCheck,
  Sparkles,
  Swords,
  Trophy,
  Users,
} from 'lucide-react';
import { CARD_CATALOG } from '../data/deck';
import type { BotDifficulty, UserProfile } from '../types/game';
import { sound } from '../utils/sound';
import { ModalFrame } from './ModalFrame';
import { OverloadCard } from './OverloadCard';
import { TacticalAvatar } from './TacticalAvatar';

interface LobbyScreenProps {
  profile: UserProfile;
  colorblindMode: boolean;
  onStartVsComputer: (botCount: number, difficulty: BotDifficulty, limit: 21 | 15) => void;
  onCreatePrivateRoom: () => void;
  onJoinRoomCode: (code: string) => Promise<void>;
  onStartQuickMatch: () => void;
  onOpenRules: () => void;
  onOpenSettings: () => void;
  onOpenDeck: () => void;
  onUpgradeGuest: (email: string, callsign: string) => void;
  onSignOut: () => void;
}

export const LobbyScreen: React.FC<LobbyScreenProps> = ({
  profile,
  colorblindMode,
  onStartVsComputer,
  onCreatePrivateRoom,
  onJoinRoomCode,
  onStartQuickMatch,
  onOpenRules,
  onOpenSettings,
  onOpenDeck,
  onUpgradeGuest,
  onSignOut,
}) => {
  const [activeMode, setActiveMode] = useState<'bots' | 'pvp' | 'private'>('bots');

  // Vs. Computer config
  const [botCount, setBotCount] = useState(3);
  const [difficulty, setDifficulty] = useState<BotDifficulty>('tactical');
  const [limit, setLimit] = useState<21 | 15>(21);

  // PvP Queue state
  const [searchingPvp, setSearchingPvp] = useState(false);
  const [queueSeconds, setQueueSeconds] = useState(0);
  const [playersFound, setPlayersFound] = useState(1);

  // Private Join code state
  const [codeChars, setCodeChars] = useState<string[]>(['', '', '', '', '', '']);
  const [joinError, setJoinError] = useState('');
  const [joining, setJoining] = useState(false);

  // Deck preview tab
  const [previewGroup, setPreviewGroup] = useState<'energy' | 'circuit' | 'glitch'>('circuit');

  // Guest upgrade modal
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  const [upgradeEmail, setUpgradeEmail] = useState('');
  const [upgradeCallsign, setUpgradeCallsign] = useState(profile.callsign);

  const [onlineCount, setOnlineCount] = useState(142);

  useEffect(() => {
    fetch('/api/health')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.onlineOperatives) setOnlineCount(data.onlineOperatives);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!searchingPvp) {
      setQueueSeconds(0);
      setPlayersFound(1);
      return;
    }
    const timer = setInterval(() => setQueueSeconds((s) => s + 1), 1000);
    const t1 = setTimeout(() => setPlayersFound(2), 750);
    const t2 = setTimeout(() => setPlayersFound(3), 1700);
    const t3 = setTimeout(() => {
      setPlayersFound(4);
      setTimeout(() => {
        setSearchingPvp(false);
        onStartQuickMatch();
      }, 550);
    }, 2800);
    return () => {
      clearInterval(timer);
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
    };
  }, [searchingPvp, onStartQuickMatch]);

  const winRate =
    profile.matchesPlayed > 0 ? Math.round((profile.wins / profile.matchesPlayed) * 100) : 0;

  const showcaseCards =
    previewGroup === 'energy'
      ? [CARD_CATALOG[0], CARD_CATALOG[14], CARD_CATALOG[26]]
      : previewGroup === 'circuit'
      ? [CARD_CATALOG[41], CARD_CATALOG[45], CARD_CATALOG[49]]
      : [CARD_CATALOG[56], CARD_CATALOG[57], CARD_CATALOG[59]];

  const handleCodeChange = (idx: number, raw: string) => {
    const clean = raw.toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (clean.length > 1) {
      const chars = clean.slice(0, 6).split('');
      const next = [...codeChars];
      chars.forEach((c, offset) => {
        if (idx + offset < 6) next[idx + offset] = c;
      });
      setCodeChars(next);
      document.getElementById(`room-code-box-${Math.min(5, idx + chars.length)}`)?.focus();
      return;
    }
    const next = [...codeChars];
    next[idx] = clean;
    setCodeChars(next);
    setJoinError('');
    if (clean && idx < 5) {
      document.getElementById(`room-code-box-${idx + 1}`)?.focus();
    }
  };

  const handleJoinSubmit = async () => {
    const joined = codeChars.join('');
    if (joined.length < 6) {
      setJoinError('Enter all 6 characters of the Room Code.');
      return;
    }
    setJoining(true);
    setJoinError('');
    try {
      await onJoinRoomCode(joined);
    } catch (err) {
      setJoinError(err instanceof Error ? err.message : 'Room not found.');
    } finally {
      setJoining(false);
    }
  };

  return (
    <div className="stage-bg" style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      {/* Top Command Bar */}
      <header
        style={{
          backgroundColor: '#0E131D',
          borderBottom: '1px solid #263145',
          padding: '10px 18px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div className="font-display" style={{ fontSize: '1.35rem', fontWeight: 900, letterSpacing: '0.1em' }}>
            OVER<span style={{ color: '#FF1E42' }}>LOAD</span>
          </div>
          <span
            className="font-mono"
            style={{
              fontSize: '0.7rem',
              color: '#7CFF00',
              backgroundColor: '#0D1B0B',
              border: '1px solid #294F21',
              padding: '3px 8px',
              borderRadius: 2,
            }}
          >
            ● {onlineCount} ONLINE
          </span>
        </div>

        {/* Operative Banner & Tools */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <div
            className="panel-elevated"
            style={{
              padding: '5px 12px',
              display: 'flex',
              alignItems: 'center',
              gap: 10,
            }}
          >
            <TacticalAvatar avatarId={profile.avatarId} size={30} />
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <span className="font-mono" style={{ fontWeight: 800, fontSize: '0.82rem' }}>
                  {profile.callsign}
                </span>
                <span
                  className="font-mono"
                  style={{
                    fontSize: '0.62rem',
                    padding: '1px 5px',
                    borderRadius: 2,
                    backgroundColor: profile.isGuest ? '#241B08' : '#082026',
                    border: `1px solid ${profile.isGuest ? '#FFB800' : '#00E5FF'}`,
                    color: profile.isGuest ? '#FFB800' : '#00E5FF',
                  }}
                >
                  {profile.isGuest ? 'GUEST' : 'RANKED'}
                </span>
              </div>
              <div className="font-mono" style={{ fontSize: '0.68rem', color: '#9AA9C2', display: 'flex', gap: 10 }}>
                <span>WIN {winRate}%</span>
                <span style={{ color: '#7CFF00' }}>{profile.totalVaultPoints} VAULT</span>
              </div>
            </div>
          </div>

          <button
            type="button"
            className="btn"
            style={{ padding: '8px 11px', fontSize: '0.72rem' }}
            onClick={() => {
              sound.click();
              onOpenDeck();
            }}
          >
            <Layers size={14} color="#E838FF" /> DECK
          </button>
          <button
            type="button"
            className="btn"
            aria-label="Quick Rules"
            style={{ padding: '8px 11px' }}
            onClick={() => {
              sound.click();
              onOpenRules();
            }}
          >
            <HelpCircle size={16} color="#00E5FF" />
          </button>
          <button
            type="button"
            className="btn"
            aria-label="Settings"
            style={{ padding: '8px 11px' }}
            onClick={() => {
              sound.click();
              onOpenSettings();
            }}
          >
            <Settings size={16} color="#9AA9C2" />
          </button>
          <button
            type="button"
            className="btn"
            aria-label="Sign Out"
            style={{ padding: '8px 11px' }}
            onClick={() => {
              sound.click();
              onSignOut();
            }}
          >
            <LogOut size={16} color="#FF1E42" />
          </button>
        </div>
      </header>

      {/* Subtle Guest Upgrade Strip */}
      {profile.isGuest && (
        <div
          style={{
            backgroundColor: '#161108',
            borderBottom: '1px solid #59410C',
            padding: '7px 18px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            flexWrap: 'wrap',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.82rem', color: '#FFD666' }}>
            <Sparkles size={14} color="#FFB800" />
            <span>Guest Session active — link an email anytime to preserve Vault Points & Win Rate.</span>
          </div>
          <button
            type="button"
            className="btn btn-yellow"
            style={{ padding: '5px 12px', fontSize: '0.7rem' }}
            onClick={() => {
              sound.click();
              setShowUpgradeModal(true);
            }}
          >
            SAVE STATS & RANK
          </button>
        </div>
      )}

      {/* Main Command Stage */}
      <main
        style={{
          flex: 1,
          width: '100%',
          maxWidth: 1180,
          margin: '0 auto',
          padding: '24px 18px',
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
          gap: 20,
          alignItems: 'stretch',
        }}
      >
        {/* LEFT/CENTER: DEPLOYMENT CONSOLE (Unified Play Stage!) */}
        <section
          className="arena-table-felt"
          style={{
            borderRadius: 6,
            padding: 22,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            gap: 18,
          }}
        >
          {/* Mode Tabs */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(3, 1fr)',
              gap: 8,
            }}
          >
            <button
              type="button"
              id="btn-mode-bots"
              className={`btn ${activeMode === 'bots' ? 'btn-green' : ''}`}
              style={{ padding: '12px 8px', fontSize: '0.76rem' }}
              onClick={() => {
                sound.click();
                setSearchingPvp(false);
                setActiveMode('bots');
              }}
            >
              <Bot size={16} /> VS. BOTS
            </button>
            <button
              type="button"
              id="btn-mode-pvp"
              className={`btn ${activeMode === 'pvp' ? 'btn-blue' : ''}`}
              style={{ padding: '12px 8px', fontSize: '0.76rem' }}
              onClick={() => {
                sound.click();
                setActiveMode('pvp');
              }}
            >
              <Swords size={16} /> PLAY PVP
            </button>
            <button
              type="button"
              id="btn-mode-private"
              className={`btn ${activeMode === 'private' ? 'btn-yellow' : ''}`}
              style={{ padding: '12px 8px', fontSize: '0.76rem' }}
              onClick={() => {
                sound.click();
                setSearchingPvp(false);
                setActiveMode('private');
              }}
            >
              <Users size={16} /> PRIVATE
            </button>
          </div>

          {/* Active Mode Stage */}
          {activeMode === 'bots' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16, flex: 1, justifyContent: 'space-between' }}>
              <div>
                <div className="font-mono" style={{ fontSize: '0.72rem', color: '#7CFF00' }}>
                  SOLO ARENA // CONFIGURE AI SQUAD
                </div>
                <h2 className="font-display" style={{ fontSize: '1.45rem', margin: '4px 0 0' }}>
                  VS. COMPUTER ({botCount + 1} PLAYERS)
                </h2>
              </div>

              {/* Visual Bot Avatar Squad Preview */}
              <div>
                <div className="font-mono" style={{ fontSize: '0.72rem', color: '#9AA9C2', marginBottom: 8 }}>
                  AI OPPONENTS: {botCount}
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 8 }}>
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      className={`btn font-mono ${botCount === n ? 'btn-green' : ''}`}
                      style={{ flexDirection: 'column', gap: 4, padding: '10px 6px' }}
                      onClick={() => {
                        sound.click();
                        setBotCount(n);
                      }}
                    >
                      <span style={{ fontSize: '1rem', fontWeight: 900 }}>{n}</span>
                      <span style={{ fontSize: '0.6rem', opacity: 0.8 }}>BOT{n > 1 ? 'S' : ''}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Difficulty & Limit */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12 }}>
                <div>
                  <div className="font-mono" style={{ fontSize: '0.7rem', color: '#9AA9C2', marginBottom: 6 }}>
                    AI TACTIC PROFILE
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }}>
                    {(
                      [
                        ['casual', 'CASUAL'],
                        ['tactical', 'TACTICAL'],
                        ['ruthless', 'RUTHLESS'],
                      ] as const
                    ).map(([val, lbl]) => (
                      <button
                        key={val}
                        type="button"
                        className={`btn ${difficulty === val ? 'btn-blue' : ''}`}
                        style={{ padding: '9px 6px', fontSize: '0.68rem' }}
                        onClick={() => {
                          sound.click();
                          setDifficulty(val);
                        }}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="font-mono" style={{ fontSize: '0.7rem', color: '#9AA9C2', marginBottom: 6 }}>
                    STACK CEILING
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                    <button
                      type="button"
                      className={`btn ${limit === 21 ? 'btn-blue' : ''}`}
                      style={{ padding: '9px 8px', fontSize: '0.72rem' }}
                      onClick={() => {
                        sound.click();
                        setLimit(21);
                      }}
                    >
                      STANDARD 21
                    </button>
                    <button
                      type="button"
                      className={`btn ${limit === 15 ? 'btn-yellow' : ''}`}
                      style={{ padding: '9px 8px', fontSize: '0.72rem' }}
                      onClick={() => {
                        sound.click();
                        setLimit(15);
                      }}
                    >
                      TURBO 15
                    </button>
                  </div>
                </div>
              </div>

              <button
                type="button"
                id="btn-start-bot-match"
                className="btn btn-green chamfer"
                style={{ width: '100%', padding: '16px 24px', fontSize: '0.98rem' }}
                onClick={() => {
                  sound.cardPlay(8);
                  onStartVsComputer(botCount, difficulty, limit);
                }}
              >
                <Trophy size={18} /> START MATCH ({botCount} BOTS • LIMIT {limit})
              </button>
            </div>
          )}

          {activeMode === 'pvp' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 18, flex: 1, justifyContent: 'space-between' }}>
              <div>
                <div className="font-mono" style={{ fontSize: '0.72rem', color: '#00E5FF' }}>
                  PUBLIC ARENA // 4-PLAYER STANDARD 21
                </div>
                <h2 className="font-display" style={{ fontSize: '1.45rem', margin: '4px 0 0' }}>
                  ONLINE MATCHMAKING
                </h2>
              </div>

              {searchingPvp ? (
                <div
                  className="panel-solid"
                  style={{
                    padding: 22,
                    borderColor: '#00E5FF',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: 12,
                    textAlign: 'center',
                  }}
                >
                  <div
                    style={{
                      width: 82,
                      height: 82,
                      borderRadius: '50%',
                      border: '2px solid #00E5FF',
                      backgroundColor: '#07090E',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <span className="font-mono" style={{ fontSize: '1.3rem', fontWeight: 900, color: '#00E5FF' }}>
                      {playersFound}/4
                    </span>
                    <span className="font-mono" style={{ fontSize: '0.6rem', color: '#9AA9C2' }}>
                      FOUND
                    </span>
                  </div>
                  <div className="font-display" style={{ fontSize: '0.96rem' }}>
                    {playersFound < 4 ? 'LOCKING OPERATIVES...' : 'TABLE READY — DEPLOYING!'}
                  </div>
                  <div className="font-mono" style={{ fontSize: '0.8rem', color: '#9AA9C2' }}>
                    00:{String(queueSeconds).padStart(2, '0')} ELAPSED
                  </div>
                  <button
                    type="button"
                    className="btn btn-red"
                    style={{ width: '100%' }}
                    onClick={() => {
                      sound.click();
                      setSearchingPvp(false);
                    }}
                  >
                    CANCEL QUEUE
                  </button>
                </div>
              ) : (
                <>
                  <div className="panel-solid" style={{ padding: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                    <div>
                      <div className="font-mono" style={{ fontSize: '0.78rem', color: '#F4F7FC', fontWeight: 700 }}>
                        BEST OF 3 ROUNDS • FIRST TO 50 VAULT PTS
                      </div>
                      <div style={{ fontSize: '0.82rem', color: '#9AA9C2', marginTop: 4 }}>
                        Instant queue drops you onto a 4-seat live tactical table.
                      </div>
                    </div>
                    <span className="font-mono" style={{ color: '#7CFF00', fontSize: '0.8rem', fontWeight: 700 }}>
                      ~3s QUEUE
                    </span>
                  </div>

                  <button
                    type="button"
                    className="btn btn-blue chamfer"
                    style={{ width: '100%', padding: '16px 24px', fontSize: '0.98rem' }}
                    onClick={() => {
                      sound.cardPlay(5);
                      setSearchingPvp(true);
                    }}
                  >
                    <Play size={18} /> FIND PVP MATCH
                  </button>
                </>
              )}
            </div>
          )}

          {activeMode === 'private' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16, flex: 1, justifyContent: 'space-between' }}>
              <div>
                <div className="font-mono" style={{ fontSize: '0.72rem', color: '#FFB800' }}>
                  CUSTOM LOBBY // 2–6 PLAYERS + INVITE LINK
                </div>
                <h2 className="font-display" style={{ fontSize: '1.45rem', margin: '4px 0 0' }}>
                  PRIVATE TABLE
                </h2>
              </div>

              <button
                type="button"
                id="btn-create-private"
                className="btn btn-yellow chamfer"
                style={{ width: '100%', padding: '15px 20px', fontSize: '0.94rem' }}
                onClick={() => {
                  sound.cardPlay(4);
                  onCreatePrivateRoom();
                }}
              >
                <Users size={17} /> CREATE NEW 6-SEAT ROOM
              </button>

              <div className="panel-solid" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div className="font-mono" style={{ fontSize: '0.72rem', color: '#9AA9C2', display: 'flex', alignItems: 'center', gap: 6 }}>
                  <KeyRound size={14} color="#FFB800" /> JOIN WITH 6-CHAR ROOM CODE
                </div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 5 }}>
                  {codeChars.map((ch, idx) => (
                    <React.Fragment key={idx}>
                      {idx === 3 && (
                        <span className="font-mono" style={{ color: '#5A6982', fontWeight: 800 }}>
                          -
                        </span>
                      )}
                      <input
                        id={`room-code-box-${idx}`}
                        type="text"
                        maxLength={6}
                        value={ch}
                        onChange={(e) => handleCodeChange(idx, e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Backspace' && !ch && idx > 0) {
                            document.getElementById(`room-code-box-${idx - 1}`)?.focus();
                          }
                          if (e.key === 'Enter') handleJoinSubmit();
                        }}
                        className="font-mono"
                        style={{
                          width: 40,
                          height: 46,
                          textAlign: 'center',
                          fontSize: '1.15rem',
                          fontWeight: 800,
                          backgroundColor: '#07090E',
                          color: '#FFB800',
                          border: '1px solid #3B4C69',
                          borderRadius: 3,
                          outline: 'none',
                        }}
                        placeholder="•"
                      />
                    </React.Fragment>
                  ))}
                </div>
                {joinError && (
                  <div className="font-mono" style={{ color: '#FF4766', fontSize: '0.76rem', textAlign: 'center' }}>
                    {joinError}
                  </div>
                )}
                <button
                  type="button"
                  disabled={joining}
                  className="btn"
                  style={{ width: '100%' }}
                  onClick={handleJoinSubmit}
                >
                  {joining ? 'CONNECTING...' : 'JOIN BY CODE'}
                </button>
              </div>
            </div>
          )}
        </section>

        {/* RIGHT STAGE: INTERACTIVE CARD SHOWCASE + 60-SECOND BRIEFING */}
        <aside
          className="panel-solid"
          style={{
            padding: 20,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            gap: 16,
          }}
        >
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 12 }}>
              <span className="font-mono" style={{ fontSize: '0.72rem', color: '#E838FF', fontWeight: 700 }}>
                DECK ARMORY // 60 CARDS
              </span>
              <button
                type="button"
                className="btn"
                style={{ padding: '5px 10px', fontSize: '0.68rem' }}
                onClick={() => {
                  sound.click();
                  onOpenDeck();
                }}
              >
                VIEW ALL 60
              </button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6, marginBottom: 14 }}>
              {(
                [
                  ['energy', 'ENERGY (36)'],
                  ['circuit', 'CIRCUIT (20)'],
                  ['glitch', 'GLITCH (4)'],
                ] as const
              ).map(([grp, label]) => (
                <button
                  key={grp}
                  type="button"
                  className={`btn ${previewGroup === grp ? 'btn-purple' : ''}`}
                  style={{ padding: '7px 6px', fontSize: '0.66rem' }}
                  onClick={() => {
                    sound.click();
                    setPreviewGroup(grp);
                  }}
                >
                  {label}
                </button>
              ))}
            </div>

            <div style={{ display: 'flex', justifyContent: 'center', gap: 10, padding: '8px 0' }}>
              {showcaseCards.map((c) => (
                <div key={c.id} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
                  <OverloadCard
                    card={c}
                    width={92}
                    colorblindMode={colorblindMode}
                    onMouseEnter={() => sound.hover()}
                    onClick={() => {
                      sound.click();
                      onOpenDeck();
                    }}
                  />
                  <span className="font-mono" style={{ fontSize: '0.66rem', color: '#9AA9C2', textAlign: 'center' }}>
                    {c.name.replace(/^(Crimson|Cyber|Venom|Solar)\s+/i, '')}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div
            className="panel-elevated"
            style={{
              padding: 14,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
            }}
          >
            <div>
              <div className="font-display" style={{ fontSize: '0.92rem' }}>
                HOW TO PLAY IN 60s
              </div>
              <div style={{ fontSize: '0.78rem', color: '#9AA9C2', marginTop: 3 }}>
                Stack to 21, Blind Bluff 1–9, or Cash Out early.
              </div>
            </div>
            <button
              type="button"
              className="btn btn-outline-blue"
              style={{ padding: '9px 12px', fontSize: '0.72rem' }}
              onClick={() => {
                sound.click();
                onOpenRules();
              }}
            >
              MANUAL
            </button>
          </div>
        </aside>
      </main>

      {/* Guest Upgrade Modal */}
      <ModalFrame
        open={showUpgradeModal}
        onClose={() => setShowUpgradeModal(false)}
        title="LINK OPERATIVE ACCOUNT"
        subtitle="Persist Vault Points, Win Rate & Callsign"
        accentColor="#FFB800"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!upgradeEmail.includes('@')) return;
            sound.cashOut();
            onUpgradeGuest(upgradeEmail.trim(), upgradeCallsign.trim() || profile.callsign);
            setShowUpgradeModal(false);
          }}
          style={{ display: 'flex', flexDirection: 'column', gap: 12 }}
        >
          <div>
            <label className="font-mono" style={{ display: 'block', fontSize: '0.7rem', color: '#9AA9C2', marginBottom: 4 }}>
              CALLSIGN
            </label>
            <input
              className="input-solid"
              value={upgradeCallsign}
              maxLength={16}
              onChange={(e) => setUpgradeCallsign(e.target.value.toUpperCase())}
            />
          </div>
          <div>
            <label className="font-mono" style={{ display: 'block', fontSize: '0.7rem', color: '#9AA9C2', marginBottom: 4 }}>
              EMAIL ADDRESS
            </label>
            <input
              className="input-solid"
              type="email"
              required
              placeholder="operative@overload.gg"
              value={upgradeEmail}
              onChange={(e) => setUpgradeEmail(e.target.value)}
            />
          </div>
          <button type="submit" className="btn btn-yellow">
            <ShieldCheck size={16} /> SAVE STATS & LINK ACCOUNT
          </button>
        </form>
      </ModalFrame>
    </div>
  );
};
