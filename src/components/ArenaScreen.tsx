import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Gauge,
  HelpCircle,
  Lock,
  RotateCcw,
  RotateCw,
  ScrollText,
  Settings,
  Shield,
  Zap,
} from 'lucide-react';
import { CARD_BACK_IMAGE } from '../data/deck';
import { vaultPointsOf } from '../engine/gameEngine';
import type { CardDef, GameState, PeekRevealState } from '../types/game';
import { sound } from '../utils/sound';
import {
  BluffDeclareModal,
  BluffRevealModal,
  CashOutModal,
  InteractiveChoiceModal,
  PeekRevealModal,
  RoundOutcomeModal,
} from './ArenaModals';
import { OverloadCard } from './OverloadCard';
import { TacticalAvatar } from './TacticalAvatar';

interface ArenaScreenProps {
  state: GameState;
  colorblindMode: boolean;
  gameSpeed: 1 | 2;
  onToggleGameSpeed: () => void;
  onPlayFaceUp: (cardIndex: number) => void;
  onPlayBlindBluff: (cardIndex: number, declaredValue: number) => void;
  onCashOut: (stackEntryUid: string) => void;
  onCallBluff: (challengerId: string) => void;
  onPassBluff: () => void;
  onChooseOverclock: (limit: 15 | 25) => void;
  onChooseSteal: (targetId: string, cardDeckIndex: number) => void;
  onChooseEmp: (targetId: string) => void;
  onFinishPeek: (message: string) => void;
  onResolveShield: (activate: boolean) => void;
  onProceedBluffReveal: () => void;
  onProceedRoundBanner: () => void;
  onOpenRules: () => void;
  onOpenSettings: () => void;
  onExitArena: () => void;
}

interface FloatingPopup {
  id: number;
  text: string;
  color: string;
}

export const ArenaScreen: React.FC<ArenaScreenProps> = ({
  state,
  colorblindMode,
  gameSpeed,
  onToggleGameSpeed,
  onPlayFaceUp,
  onPlayBlindBluff,
  onCashOut,
  onCallBluff,
  onPassBluff,
  onChooseOverclock,
  onChooseSteal,
  onChooseEmp,
  onFinishPeek,
  onResolveShield,
  onProceedBluffReveal,
  onProceedRoundBanner,
  onOpenRules,
  onOpenSettings,
  onExitArena,
}) => {
  const [selectedHandIdx, setSelectedHandIdx] = useState<number | null>(null);
  const [hoveredCard, setHoveredCard] = useState<CardDef | null>(null);
  const [showBluffModal, setShowBluffModal] = useState(false);
  const [showCashOutModal, setShowCashOutModal] = useState(false);
  const [showLogDrawer, setShowLogDrawer] = useState(false);
  const [peekReveal, setPeekReveal] = useState<PeekRevealState | null>(null);
  const [nowTs, setNowTs] = useState(Date.now());
  const [isMobile, setIsMobile] = useState(typeof window !== 'undefined' ? window.innerWidth < 768 : false);
  const [drawBackFailed, setDrawBackFailed] = useState(false);

  // Juice Stack state: screen shake, floating delta popups, meter pop
  const [shakeClass, setShakeClass] = useState('');
  const [popup, setPopup] = useState<FloatingPopup | null>(null);
  const [meterPop, setMeterPop] = useState(false);
  const prevStackLenRef = useRef(state.stack.length);
  const prevTotalRef = useRef(state.stackTotal);

  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    const timer = setInterval(() => setNowTs(Date.now()), 120);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    setSelectedHandIdx(null);
  }, [state.currentPlayerIndex, state.round]);

  // Trigger Juice feedback whenever stack or round banner changes
  useEffect(() => {
    const latestEntry = state.stack[state.stack.length - 1];
    const totalDelta = state.stackTotal - prevTotalRef.current;

    if (state.stack.length > prevStackLenRef.current && latestEntry) {
      let label = '';
      let color = '#00E5FF';
      let shake = 'fx-shake-small';

      if (latestEntry.faceDown) {
        label = `BLUFF? +${latestEntry.declaredValue}`;
        color = '#FFB800';
      } else if (latestEntry.card.category === 'energy') {
        label = `+${latestEntry.card.value}`;
        color = latestEntry.card.value >= 7 ? '#FF1E42' : '#00E5FF';
        if (latestEntry.card.value >= 7) shake = 'fx-shake-medium';
      } else {
        label = latestEntry.card.name.replace(/^(Crimson|Cyber|Venom|Solar)\s+/i, '').toUpperCase();
        color = latestEntry.card.category === 'glitch' ? '#E838FF' : '#7CFF00';
        if (latestEntry.card.category === 'glitch') shake = 'fx-shake-medium';
      }

      setPopup({ id: Date.now(), text: label, color });
      setShakeClass(shake);
      const t = setTimeout(() => setShakeClass(''), 420);
      prevStackLenRef.current = state.stack.length;
      prevTotalRef.current = state.stackTotal;
      return () => clearTimeout(t);
    }

    if (totalDelta !== 0) {
      setMeterPop(true);
      const t = setTimeout(() => setMeterPop(false), 300);
      prevTotalRef.current = state.stackTotal;
      return () => clearTimeout(t);
    }

    prevStackLenRef.current = state.stack.length;
    prevTotalRef.current = state.stackTotal;
  }, [state.stack.length, state.stackTotal, state.stack]);

  useEffect(() => {
    if (state.roundBanner?.type === 'overload') {
      setShakeClass('fx-shake-large');
      setPopup({ id: Date.now(), text: 'OVERLOAD!', color: '#FF1E42' });
    } else if (state.roundBanner?.type === 'exact21') {
      setShakeClass('fx-shake-medium');
      setPopup({ id: Date.now(), text: `EXACT ${state.limit}!`, color: '#7CFF00' });
    }
  }, [state.roundBanner, state.limit]);

  const humanIndex = state.players.findIndex((p) => p.isHuman);
  const human = state.players[humanIndex] || state.players[0];
  const opponents = state.players.filter((p) => p.id !== human.id);
  const activePlayer = state.players[state.currentPlayerIndex];
  const isHumanTurn = state.phase === 'playing' && activePlayer?.id === human.id && !human.cashedOut && !human.overloaded;

  const selectedCard = selectedHandIdx !== null ? human.hand[selectedHandIdx] : null;
  const inspectedCard = hoveredCard || selectedCard;

  const energyInStack = state.stack.filter((e) => e.card.category === 'energy');
  const canCashOut = isHumanTurn && !state.isDoubleDownTurn && energyInStack.length > 0;
  const isEmpBlocked = (card: CardDef) =>
    human.empFrozenTurns > 0 && (card.category === 'circuit' || card.category === 'glitch');
  const canPlayFaceUp = isHumanTurn && selectedCard !== null && !isEmpBlocked(selectedCard);
  const canBlindBluff = isHumanTurn && selectedCard !== null && selectedCard.category === 'energy';

  const ratio = state.limit > 0 ? state.stackTotal / state.limit : 0;
  const isCriticalDanger = state.stackTotal >= state.limit - 2 && state.stackTotal < state.limit;
  const isDangerZone = ratio >= 0.85;
  const isCautionZone = ratio >= 0.7 && !isDangerZone;
  const meterColor = isDangerZone ? '#FF1E42' : isCautionZone ? '#FFB800' : '#00E5FF';

  const bluffWindowRemainingMs = state.pendingBluff ? Math.max(0, state.pendingBluff.expiresAt - nowTs) : 0;
  const bluffWindowPct = state.pendingBluff ? Math.min(100, (bluffWindowRemainingMs / 6500) * 100) : 0;
  const showCallBluffBar =
    state.phase === 'bluff_window' &&
    state.pendingBluff &&
    state.pendingBluff.blufferId !== human.id &&
    !human.cashedOut &&
    !human.overloaded;

  // Dynamic primary play button label
  const playActionLabel = useMemo(() => {
    if (!selectedCard) return 'PLAY CARD';
    if (selectedCard.category === 'energy') return `PLAY +${selectedCard.value}`;
    return `PLAY ${selectedCard.shortCode}`;
  }, [selectedCard]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (showBluffModal || showCashOutModal || state.phase === 'awaiting_choice' || peekReveal) return;
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;

      if (e.key >= '1' && e.key <= '9') {
        const idx = Number(e.key) - 1;
        if (idx < human.hand.length) {
          sound.click();
          setSelectedHandIdx((prev) => (prev === idx ? null : idx));
        }
      } else if ((e.key === 'p' || e.key === 'P') && canPlayFaceUp && selectedHandIdx !== null) {
        sound.cardPlay(state.stackTotal);
        onPlayFaceUp(selectedHandIdx);
        setSelectedHandIdx(null);
      } else if ((e.key === 'b' || e.key === 'B') && canBlindBluff) {
        sound.click();
        setShowBluffModal(true);
      } else if (e.code === 'Space' && canCashOut) {
        e.preventDefault();
        sound.click();
        setShowCashOutModal(true);
      } else if ((e.key === 'c' || e.key === 'C') && showCallBluffBar) {
        sound.callBluff();
        onCallBluff(human.id);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [
    showBluffModal,
    showCashOutModal,
    state.phase,
    state.stackTotal,
    peekReveal,
    human.hand.length,
    human.id,
    canPlayFaceUp,
    canBlindBluff,
    canCashOut,
    selectedHandIdx,
    showCallBluffBar,
    onPlayFaceUp,
    onCallBluff,
  ]);

  const humanVaultTotal = vaultPointsOf(human.vault);
  const latestLog = state.logs[0];
  const latestStackEntry = state.stack[state.stack.length - 1];

  return (
    <div
      className={`arena-shell stage-bg ${shakeClass}`}
      style={{
        justifyContent: 'space-between',
        border: state.roundBanner?.type === 'overload' ? '3px solid #FF1E42' : isCriticalDanger ? '2px solid #FF1E42' : 'none',
      }}
    >
      {/* 1. COMPACT SINGLE-ROW TOP HUD */}
      <header
        style={{
          backgroundColor: '#0C1018',
          borderBottom: '1px solid #263145',
          padding: isMobile ? '7px 10px' : '8px 16px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <button
            type="button"
            className="btn"
            style={{ padding: '6px 9px', fontSize: '0.7rem' }}
            onClick={() => {
              sound.click();
              onExitArena();
            }}
          >
            <ArrowLeft size={13} /> {!isMobile && 'LOBBY'}
          </button>
          <span className="font-display" style={{ fontSize: isMobile ? '0.9rem' : '1.05rem', fontWeight: 900 }}>
            OVER<span style={{ color: '#FF1E42' }}>LOAD</span>
          </span>
          <span
            className="font-mono"
            style={{
              fontSize: isMobile ? '0.65rem' : '0.7rem',
              backgroundColor: '#131A26',
              border: '1px solid #263145',
              padding: '3px 7px',
              borderRadius: 2,
              color: '#00E5FF',
              whiteSpace: 'nowrap',
              flexShrink: 0,
            }}
          >
            {isMobile
              ? `R${state.round}/${state.config.totalRounds}`
              : `R${state.round}/${state.config.totalRounds} • ${state.config.targetScore}P`}
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <button
            type="button"
            className={`btn ${gameSpeed === 2 ? 'btn-yellow' : ''}`}
            title="Toggle AI Pacing Speed"
            style={{ padding: '6px 9px', fontSize: '0.68rem' }}
            onClick={() => {
              sound.click();
              onToggleGameSpeed();
            }}
          >
            <Gauge size={13} /> {gameSpeed}x
          </button>
          <button
            type="button"
            className="btn"
            style={{ padding: '6px 9px', fontSize: '0.68rem' }}
            onClick={() => {
              sound.click();
              setShowLogDrawer((v) => !v);
            }}
          >
            <ScrollText size={13} color="#FFB800" />
            {!isMobile && `LOG (${state.logs.length})`}
          </button>
          <button
            type="button"
            className="btn"
            aria-label="Rules"
            style={{ padding: '6px 8px' }}
            onClick={() => {
              sound.click();
              onOpenRules();
            }}
          >
            <HelpCircle size={14} color="#00E5FF" />
          </button>
          <button
            type="button"
            className="btn"
            aria-label="Settings"
            style={{ padding: '6px 8px' }}
            onClick={() => {
              sound.click();
              onOpenSettings();
            }}
          >
            <Settings size={14} color="#9AA9C2" />
          </button>
        </div>
      </header>

      {/* 2. TOP OPPONENT ARC (Physical Mini Card Fans + Turn Rings + Contextual Callouts) */}
      <section
        aria-label="Opponents"
        style={{
          padding: isMobile ? '8px 10px 14px' : '10px 18px 12px',
          display: 'flex',
          gap: 10,
          justifyContent: isMobile ? 'flex-start' : 'center',
          overflowX: isMobile ? 'auto' : 'visible',
          flexWrap: isMobile ? 'nowrap' : 'wrap',
        }}
      >
        {opponents.map((opp) => {
          const isTurn = activePlayer?.id === opp.id && state.phase === 'playing';
          const timerPct = isTurn
            ? Math.max(0, Math.min(100, ((state.turnDeadline - nowTs) / state.turnDurationMs) * 100))
            : 0;
          const oppVaultTotal = vaultPointsOf(opp.vault);
          const lastPlayedByThisOpp = latestStackEntry && latestStackEntry.playedById === opp.id;

          return (
            <div
              key={opp.id}
              className="panel-solid"
              style={{
                minWidth: isMobile ? 156 : 184,
                padding: '8px 10px',
                borderColor: isTurn ? '#00E5FF' : opp.overloaded ? '#FF1E42' : opp.cashedOut ? '#7CFF00' : '#263145',
                backgroundColor: isTurn ? '#132032' : '#0F141E',
                opacity: isTurn || state.phase !== 'playing' ? 1 : 0.78,
                display: 'flex',
                flexDirection: 'column',
                gap: 6,
                flexShrink: 0,
                position: 'relative',
              }}
            >
              {/* Contextual Speech Tag when this opponent just played */}
              {lastPlayedByThisOpp && (
                <div
                  className="font-mono"
                  style={{
                    position: 'absolute',
                    bottom: -9,
                    right: 8,
                    backgroundColor: latestStackEntry.faceDown ? '#FFB800' : '#00E5FF',
                    color: '#07090E',
                    fontSize: '0.6rem',
                    fontWeight: 900,
                    padding: '1px 6px',
                    borderRadius: 2,
                    zIndex: 5,
                  }}
                >
                  {latestStackEntry.faceDown ? `CLAIMED +${latestStackEntry.declaredValue}` : latestStackEntry.card.shortCode}
                </div>
              )}

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                  <div style={{ position: 'relative', width: 34, height: 34, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    {isTurn && (
                      <svg
                        width="34"
                        height="34"
                        viewBox="0 0 34 34"
                        style={{ position: 'absolute', inset: 0, transform: 'rotate(-90deg)' }}
                      >
                        <circle cx="17" cy="17" r="15" stroke="#263145" strokeWidth="2.5" fill="none" />
                        <circle
                          cx="17"
                          cy="17"
                          r="15"
                          stroke="#00E5FF"
                          strokeWidth="2.5"
                          fill="none"
                          strokeDasharray={94.2}
                          strokeDashoffset={94.2 * (1 - timerPct / 100)}
                        />
                      </svg>
                    )}
                    <TacticalAvatar avatarId={opp.avatarId} size={26} />
                  </div>
                  <div>
                    <div className="font-mono" style={{ fontSize: '0.75rem', fontWeight: 800 }}>
                      {opp.callsign}
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginTop: 2 }}>
                      {/* Visual mini card fan showing exact remaining hand count */}
                      <div style={{ display: 'flex', alignItems: 'center' }}>
                        {Array.from({ length: Math.min(5, opp.hand.length) }, (_, ci) => (
                          <div
                            key={ci}
                            style={{
                              width: 8,
                              height: 12,
                              backgroundColor: '#1B2538',
                              border: '1px solid #FF1E42',
                              borderRadius: 1,
                              marginLeft: ci === 0 ? 0 : -3,
                              transform: `rotate(${(ci - 2) * 5}deg)`,
                            }}
                          />
                        ))}
                      </div>
                      <span className="font-mono" style={{ fontSize: '0.62rem', color: '#9AA9C2', marginLeft: 3 }}>
                        {opp.hand.length}
                      </span>
                    </div>
                  </div>
                </div>

                <div style={{ textAlign: 'right' }}>
                  <div className="font-mono" style={{ fontSize: '0.92rem', fontWeight: 900, color: '#7CFF00' }}>
                    {oppVaultTotal}
                  </div>
                  <div className="font-mono" style={{ fontSize: '0.56rem', color: '#5A6982' }}>
                    VAULT
                  </div>
                </div>
              </div>

              {/* Status Pills */}
              {(isTurn || opp.cashedOut || opp.overloaded || opp.hasShieldBuff || opp.empFrozenTurns > 0) && (
                <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                  {isTurn && (
                    <span className="font-mono" style={{ fontSize: '0.58rem', backgroundColor: '#00E5FF', color: '#07090E', fontWeight: 900, padding: '1px 5px', borderRadius: 2 }}>
                      THINKING...
                    </span>
                  )}
                  {opp.cashedOut && (
                    <span className="font-mono" style={{ fontSize: '0.58rem', backgroundColor: '#12270A', border: '1px solid #7CFF00', color: '#7CFF00', padding: '1px 5px', borderRadius: 2 }}>
                      SAFE ✓
                    </span>
                  )}
                  {opp.overloaded && (
                    <span className="font-mono" style={{ fontSize: '0.58rem', backgroundColor: '#2B0A13', border: '1px solid #FF1E42', color: '#FF1E42', padding: '1px 5px', borderRadius: 2 }}>
                      BUSTED
                    </span>
                  )}
                  {opp.hasShieldBuff && (
                    <span className="font-mono" style={{ fontSize: '0.58rem', backgroundColor: '#082026', border: '1px solid #00E5FF', color: '#00E5FF', padding: '1px 5px', borderRadius: 2 }}>
                      🛡 SHIELD
                    </span>
                  )}
                  {opp.empFrozenTurns > 0 && (
                    <span className="font-mono" style={{ fontSize: '0.58rem', backgroundColor: '#260B2B', border: '1px solid #E838FF', color: '#E838FF', padding: '1px 5px', borderRadius: 2 }}>
                      ⚡ EMP
                    </span>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </section>

      {/* 3. CENTER ARENA TABLETOP PLAYFIELD */}
      <main
        style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          padding: isMobile ? '6px 10px' : '10px 18px',
          position: 'relative',
        }}
      >
        <div
          className={`arena-table-felt ${isCriticalDanger ? 'stack-danger-pulse' : ''}`}
          style={{
            width: '100%',
            maxWidth: 780,
            borderRadius: 10,
            padding: isMobile ? '12px 12px' : '18px 24px',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: isMobile ? 10 : 16,
            position: 'relative',
            borderColor: showCallBluffBar ? '#FFB800' : isDangerZone ? '#FF1E42' : isCautionZone ? '#FFB800' : '#2A374E',
          }}
        >
          {/* Floating Score / Action Burst Popup */}
          {popup && (
            <div
              key={popup.id}
              className="fx-float-delta font-display"
              style={{
                fontSize: isMobile ? '1.35rem' : '1.9rem',
                fontWeight: 900,
                color: popup.color,
                textShadow: '0 4px 16px #000000',
                backgroundColor: '#07090E',
                border: `1px solid ${popup.color}`,
                padding: '4px 12px',
                borderRadius: 4,
              }}
            >
              {popup.text}
            </div>
          )}

          {/* CORE REACTOR STACK METER */}
          <div style={{ width: '100%', maxWidth: 620 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: 10 }}>
                <div
                  id="stack-meter-readout"
                  className={`font-mono ${meterPop ? 'fx-pop-num' : ''}`}
                  style={{
                    fontSize: isMobile ? '2.1rem' : '2.8rem',
                    fontWeight: 900,
                    lineHeight: 1,
                    color: meterColor,
                  }}
                >
                  {state.stackTotal}
                  <span style={{ fontSize: isMobile ? '1.05rem' : '1.35rem', color: '#5A6982', marginLeft: 4 }}>
                    / {state.limit}
                  </span>
                </div>
                <span className="font-mono" style={{ fontSize: '0.68rem', color: '#9AA9C2', letterSpacing: '0.08em' }}>
                  {isDangerZone ? 'CRITICAL RISK' : isCautionZone ? 'CAUTION ZONE' : 'CORE STACK'}
                </span>
              </div>

              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {state.limit !== state.config.limit && (
                  <span
                    className="font-mono"
                    style={{
                      fontSize: '0.68rem',
                      fontWeight: 800,
                      backgroundColor: '#260B2B',
                      border: '1px solid #E838FF',
                      color: '#E838FF',
                      padding: '3px 7px',
                      borderRadius: 2,
                    }}
                  >
                    OVERCLOCK {state.limit}
                  </span>
                )}
                <span
                  className="font-mono"
                  style={{
                    fontSize: '0.68rem',
                    backgroundColor: '#0E1522',
                    border: '1px solid #263145',
                    color: '#9AA9C2',
                    padding: '3px 7px',
                    borderRadius: 2,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                  }}
                >
                  {state.direction === 1 ? <RotateCw size={11} color="#00E5FF" /> : <RotateCcw size={11} color="#FFB800" />}
                  {state.direction === 1 ? 'CW ↻' : 'CCW ↺'}
                </span>
                {state.isDoubleDownTurn && (
                  <span
                    className="font-mono"
                    style={{
                      fontSize: '0.68rem',
                      fontWeight: 800,
                      backgroundColor: '#2B0A13',
                      border: '1px solid #FF1E42',
                      color: '#FF1E42',
                      padding: '3px 7px',
                      borderRadius: 2,
                    }}
                  >
                    2x FORCED ({state.playsRemainingThisTurn})
                  </span>
                )}
              </div>
            </div>

            {/* Segmented Plasma Core Bar */}
            <div
              style={{
                marginTop: 8,
                display: 'grid',
                gridTemplateColumns: `repeat(${state.limit}, 1fr)`,
                gap: 3,
              }}
            >
              {Array.from({ length: state.limit }, (_, i) => {
                const unit = i + 1;
                const active = unit <= state.stackTotal;
                let segColor = '#00E5FF';
                if (unit / state.limit >= 0.85) segColor = '#FF1E42';
                else if (unit / state.limit >= 0.7) segColor = '#FFB800';
                return (
                  <div
                    key={unit}
                    style={{
                      height: isMobile ? 9 : 12,
                      backgroundColor: active ? segColor : '#090D14',
                      border: `1px solid ${active ? segColor : '#1E283A'}`,
                      borderRadius: 1,
                      boxShadow: active ? `0 0 8px ${segColor}66` : 'none',
                    }}
                  />
                );
              })}
            </div>
          </div>

          {/* DRAW DECK + CENTER STACK CARDS */}
          <div
            style={{
              width: '100%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: isMobile ? 16 : 36,
            }}
          >
            {/* Physical Stacked Draw Deck */}
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 5 }}>
              <div
                className="overload-card-frame"
                style={{
                  width: isMobile ? 64 : 88,
                  borderColor: '#FF1E42',
                  boxShadow: '3px 3px 0 #1A2333, 6px 6px 0 #0D121B, 0 12px 24px rgba(0,0,0,0.7)',
                }}
              >
                {!drawBackFailed ? (
                  <img
                    src={CARD_BACK_IMAGE}
                    alt="Draw Pile"
                    onError={() => setDrawBackFailed(true)}
                    style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                  />
                ) : (
                  <div
                    style={{
                      width: '100%',
                      height: '100%',
                      background: 'radial-gradient(circle at 50% 45%, #230A13 0%, #090C12 85%)',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'center',
                      padding: 4,
                    }}
                  >
                    <Zap size={isMobile ? 20 : 26} color="#FF1E42" />
                    <span className="font-display" style={{ fontSize: isMobile ? '0.52rem' : '0.68rem', fontWeight: 900, marginTop: 4 }}>
                      OVERLOAD
                    </span>
                  </div>
                )}
              </div>
              <span className="font-mono" style={{ fontSize: '0.66rem', color: '#9AA9C2' }}>
                DECK {state.drawPile.length}
              </span>
            </div>

            {/* Active Stack Pile */}
            <div style={{ flex: 1, maxWidth: 420, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
              {state.stack.length === 0 ? (
                <div
                  style={{
                    width: '100%',
                    height: isMobile ? 86 : 124,
                    border: '2px dashed #263145',
                    backgroundColor: 'rgba(7, 9, 14, 0.55)',
                    borderRadius: 6,
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: '#5A6982',
                  }}
                >
                  <span className="font-display" style={{ fontSize: isMobile ? '0.78rem' : '0.9rem', color: '#9AA9C2' }}>
                    CORE READY
                  </span>
                  <span className="font-mono" style={{ fontSize: '0.68rem', marginTop: 3 }}>
                    Drop card to ignite stack
                  </span>
                </div>
              ) : (
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', paddingLeft: 18 }}>
                  {state.stack.slice(-6).map((entry, idx, arr) => {
                    const isTopCard = idx === arr.length - 1;
                    return (
                      <div
                        key={entry.uid}
                        style={{
                          marginLeft: idx === 0 ? 0 : isMobile ? -26 : -32,
                          transform: `rotate(${(idx - (arr.length - 1) / 2) * 3}deg)`,
                          zIndex: idx + 1,
                        }}
                      >
                        <OverloadCard
                          card={entry.card}
                          faceDown={entry.faceDown}
                          declaredValue={entry.declaredValue}
                          width={isMobile ? 70 : 96}
                          colorblindMode={colorblindMode}
                          animateSlam={isTopCard}
                          tiltOnHover={false}
                          badgeText={entry.mirroredFromName ? 'MIRROR' : undefined}
                        />
                      </div>
                    );
                  })}
                </div>
              )}

              {energyInStack.length > 0 && (
                <span className="font-mono" style={{ fontSize: '0.66rem', color: '#7CFF00' }}>
                  {energyInStack.length} ENERGY AVAILABLE TO CASH OUT
                </span>
              )}
            </div>
          </div>

          {/* CONTEXTUAL BLIND BLUFF CHALLENGE STRIP */}
          {showCallBluffBar && state.pendingBluff && (
            <div
              className="panel-solid bluff-active-pulse"
              style={{
                width: '100%',
                padding: '10px 14px',
                borderColor: '#FFB800',
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
                <div>
                  <div className="font-mono" style={{ fontSize: '0.78rem', fontWeight: 800, color: '#FFB800' }}>
                    ⚠ {state.pendingBluff.blufferName} BLIND BLUFFED +{state.pendingBluff.declaredValue}
                  </div>
                  <div className="font-mono" style={{ fontSize: '0.68rem', color: '#9AA9C2' }}>
                    Call bluff to catch lie (Double Overload) or let pass ({(bluffWindowRemainingMs / 1000).toFixed(1)}s)
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    type="button"
                    id="btn-call-bluff"
                    className="btn btn-red"
                    style={{ padding: '8px 14px' }}
                    onClick={() => {
                      sound.callBluff();
                      onCallBluff(human.id);
                    }}
                  >
                    <AlertTriangle size={14} /> CALL BLUFF!
                  </button>
                  <button
                    type="button"
                    className="btn"
                    style={{ padding: '8px 12px' }}
                    onClick={() => {
                      sound.click();
                      onPassBluff();
                    }}
                  >
                    PASS
                  </button>
                </div>
              </div>
              <div style={{ width: '100%', height: 4, backgroundColor: '#07090E', borderRadius: 2 }}>
                <div
                  style={{
                    width: `${bluffWindowPct}%`,
                    height: '100%',
                    backgroundColor: '#FFB800',
                    transition: 'width 120ms linear',
                  }}
                />
              </div>
            </div>
          )}

          {state.phase === 'bluff_window' && state.pendingBluff && state.pendingBluff.blufferId === human.id && (
            <div
              className="panel-solid"
              style={{
                width: '100%',
                padding: '8px 12px',
                borderColor: '#FFB800',
                textAlign: 'center',
                fontFamily: 'var(--font-mono)',
                fontSize: '0.74rem',
                color: '#FFB800',
              }}
            >
              BLIND BLUFF ACTIVE (+{state.pendingBluff.declaredValue}) — OPPONENTS SCANNING... ({(bluffWindowRemainingMs / 1000).toFixed(1)}s)
            </div>
          )}

          {/* Subtle single-line feed */}
          {latestLog && !showCallBluffBar && (
            <div
              className="font-mono"
              style={{
                fontSize: '0.7rem',
                color:
                  latestLog.tone === 'danger'
                    ? '#FF5C77'
                    : latestLog.tone === 'success'
                    ? '#7CFF00'
                    : latestLog.tone === 'bluff'
                    ? '#FFB800'
                    : latestLog.tone === 'glitch'
                    ? '#E838FF'
                    : '#9AA9C2',
                textAlign: 'center',
              }}
            >
              {latestLog.text}
            </div>
          )}
        </div>

        {/* Slide-down Tactical Log Drawer */}
        {showLogDrawer && (
          <div
            className="panel-solid"
            style={{
              position: 'absolute',
              top: 8,
              right: 16,
              width: 300,
              maxHeight: 280,
              overflowY: 'auto',
              zIndex: 45,
              padding: 12,
              borderColor: '#3B4C69',
            }}
          >
            <div className="font-mono" style={{ fontSize: '0.7rem', color: '#00E5FF', marginBottom: 8 }}>
              ARENA FEED
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {state.logs.map((entry) => (
                <div
                  key={entry.id}
                  style={{
                    fontSize: '0.72rem',
                    color: '#9AA9C2',
                    borderBottom: '1px solid #1C2536',
                    paddingBottom: 4,
                  }}
                >
                  {entry.text}
                </div>
              ))}
            </div>
          </div>
        )}
      </main>

      {/* 4. FOREGROUND PLAYER CONSOLE (Curved Hand Fan + Contextual Controls + Vault Safe) */}
      <footer
        style={{
          backgroundColor: '#0C1018',
          borderTop: `2px solid ${isHumanTurn ? '#00E5FF' : '#263145'}`,
          padding: isMobile ? '8px 10px 12px' : '10px 20px 14px',
          display: 'flex',
          flexDirection: 'column',
          gap: 8,
        }}
      >
        {/* Contextual Card Inspector OR Turn Indicator */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
            flexWrap: 'wrap',
            minHeight: 26,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <TacticalAvatar avatarId={human.avatarId} size={26} />
            <span className="font-mono" style={{ fontWeight: 800, fontSize: '0.8rem' }}>
              {human.callsign}
            </span>
            {isHumanTurn ? (
              <span
                className="font-mono"
                style={{
                  backgroundColor: '#00E5FF',
                  color: '#07090E',
                  fontSize: '0.68rem',
                  fontWeight: 900,
                  padding: '2px 8px',
                  borderRadius: 2,
                }}
              >
                YOUR TURN {state.isDoubleDownTurn ? `• ${state.playsRemainingThisTurn} LEFT` : ''}
              </span>
            ) : human.cashedOut ? (
              <span className="font-mono" style={{ fontSize: '0.7rem', color: '#7CFF00' }}>
                ✓ VAULT LOCKED (SAFE)
              </span>
            ) : state.phase === 'bluff_window' ? (
              <span className="font-mono" style={{ fontSize: '0.7rem', color: '#FFB800', fontWeight: 700 }}>
                BLUFF WINDOW ACTIVE
              </span>
            ) : state.phase !== 'playing' ? (
              <span className="font-mono" style={{ fontSize: '0.7rem', color: '#00E5FF' }}>
                RESOLVING...
              </span>
            ) : (
              <span className="font-mono" style={{ fontSize: '0.7rem', color: '#9AA9C2' }}>
                {activePlayer?.callsign}'S TURN
              </span>
            )}
            {human.hasShieldBuff && (
              <span className="font-mono" style={{ fontSize: '0.66rem', color: '#00E5FF', border: '1px solid #00E5FF', padding: '1px 5px', borderRadius: 2 }}>
                <Shield size={10} style={{ verticalAlign: 'middle' }} /> SHIELD
              </span>
            )}
            {human.empFrozenTurns > 0 && (
              <span className="font-mono" style={{ fontSize: '0.66rem', color: '#E838FF', border: '1px solid #E838FF', padding: '1px 5px', borderRadius: 2 }}>
                ⚡ EMP FROZEN
              </span>
            )}
          </div>

          {inspectedCard && (
            <div
              className="panel-elevated"
              style={{
                padding: '4px 10px',
                fontSize: '0.75rem',
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                borderColor: '#3B4C69',
              }}
            >
              <strong className="font-mono" style={{ color: '#00E5FF' }}>
                {inspectedCard.name}:
              </strong>
              <span style={{ color: '#9AA9C2' }}>{inspectedCard.description}</span>
            </div>
          )}
        </div>

        {/* Bottom Dock: Curved Card Fan + Tactile Controls & Vault */}
        <div
          style={{
            display: 'flex',
            alignItems: 'flex-end',
            justifyContent: 'space-between',
            gap: isMobile ? 8 : 18,
            flexDirection: isMobile ? 'column' : 'row',
          }}
        >
          {/* TRUE CURVED CARD FAN */}
          <div
            style={{
              flex: 1,
              width: '100%',
              display: 'flex',
              alignItems: 'flex-end',
              justifyContent: 'center',
              paddingTop: isMobile ? 12 : 22,
              paddingBottom: 4,
              minHeight: isMobile ? 104 : 154,
            }}
          >
            {human.hand.map((card, idx) => {
              const empLocked = isEmpBlocked(card);
              const isSelected = selectedHandIdx === idx;
              const centerOffset = idx - (human.hand.length - 1) / 2;
              const fanRot = isMobile ? centerOffset * 2.5 : centerOffset * 4.2;
              const fanDrop = isMobile ? Math.abs(centerOffset) * 2.2 : Math.abs(centerOffset) * Math.abs(centerOffset) * 2.6;
              const liftY = isSelected ? (isMobile ? -14 : -22) : fanDrop;

              return (
                <div
                  key={`${card.id}_${idx}`}
                  style={{
                    marginLeft: idx === 0 ? 0 : isMobile ? -10 : -12,
                    transform: isSelected
                      ? `translateY(${liftY}px) scale(1.07)`
                      : `translateY(${liftY}px) rotate(${fanRot}deg)`,
                    transition: 'transform 0.16s cubic-bezier(0.22, 1, 0.36, 1)',
                    zIndex: isSelected ? 30 : 10 + idx,
                  }}
                >
                  <OverloadCard
                    card={card}
                    selected={isSelected}
                    disabled={!isHumanTurn || empLocked}
                    empLocked={empLocked}
                    colorblindMode={colorblindMode}
                    width={isMobile ? 66 : 96}
                    onClick={() => {
                      sound.click();
                      setSelectedHandIdx((prev) => (prev === idx ? null : idx));
                    }}
                    onMouseEnter={() => {
                      sound.hover();
                      setHoveredCard(card);
                    }}
                    onMouseLeave={() => setHoveredCard(null)}
                  />
                </div>
              );
            })}
          </div>

          {/* Action Controls + Vault Safe */}
          <div
            style={{
              width: isMobile ? '100%' : 310,
              display: 'flex',
              flexDirection: 'column',
              gap: 7,
              flexShrink: 0,
            }}
          >
            <div
              className={isMobile ? 'mobile-action-grid' : ''}
              style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr 1fr 1fr' : '1fr', gap: isMobile ? 5 : 6 }}
            >
              <button
                type="button"
                id="btn-play-face-up"
                disabled={!canPlayFaceUp}
                className="btn btn-blue chamfer-sm"
                onClick={() => {
                  if (selectedHandIdx !== null) {
                    sound.cardPlay(state.stackTotal);
                    onPlayFaceUp(selectedHandIdx);
                    setSelectedHandIdx(null);
                  }
                }}
              >
                {playActionLabel}
              </button>

              <button
                type="button"
                id="btn-blind-bluff"
                disabled={!canBlindBluff}
                className="btn btn-yellow chamfer-sm"
                onClick={() => {
                  sound.click();
                  setShowBluffModal(true);
                }}
              >
                BLIND BLUFF
              </button>

              <button
                type="button"
                id="btn-cash-out"
                disabled={!canCashOut}
                className="btn btn-green chamfer-sm"
                onClick={() => {
                  sound.click();
                  setShowCashOutModal(true);
                }}
              >
                <Lock size={13} /> CASH OUT
              </button>
            </div>

            {/* Personal Vault Safe */}
            <div
              className="panel-elevated"
              style={{
                padding: '7px 12px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
                borderColor: '#294F21',
              }}
            >
              <div>
                <div className="font-mono" style={{ fontSize: '0.64rem', color: '#9AA9C2' }}>
                  VAULT ({human.vault.length})
                </div>
                <div style={{ display: 'flex', gap: 4, marginTop: 3, flexWrap: 'wrap' }}>
                  {human.vault.length === 0 ? (
                    <span className="font-mono" style={{ fontSize: '0.66rem', color: '#5A6982' }}>
                      EMPTY
                    </span>
                  ) : (
                    human.vault.map((vc, i) => (
                      <span
                        key={`${vc.id}_${i}`}
                        className="font-mono"
                        title={vc.name}
                        style={{
                          backgroundColor: '#12270A',
                          border: '1px solid #7CFF00',
                          color: '#7CFF00',
                          fontSize: '0.66rem',
                          fontWeight: 800,
                          padding: '1px 5px',
                          borderRadius: 2,
                        }}
                      >
                        +{vc.value}
                      </span>
                    ))
                  )}
                </div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div className="font-mono" style={{ fontSize: '1.35rem', fontWeight: 900, color: '#7CFF00', lineHeight: 1 }}>
                  {humanVaultTotal}
                </div>
                <div className="font-mono" style={{ fontSize: '0.58rem', color: '#7CFF00' }}>
                  PTS LOCKED
                </div>
              </div>
            </div>
          </div>
        </div>
      </footer>

      {/* Micro-Modals */}
      <BluffDeclareModal
        open={showBluffModal}
        card={selectedCard}
        currentStackTotal={state.stackTotal}
        limit={state.limit}
        onClose={() => setShowBluffModal(false)}
        onSelectValue={(declared) => {
          setShowBluffModal(false);
          if (selectedHandIdx !== null) {
            onPlayBlindBluff(selectedHandIdx, declared);
            setSelectedHandIdx(null);
          }
        }}
      />

      <CashOutModal
        open={showCashOutModal}
        stackEntries={state.stack}
        colorblindMode={colorblindMode}
        onClose={() => setShowCashOutModal(false)}
        onSelectEntry={(uid) => {
          setShowCashOutModal(false);
          onCashOut(uid);
        }}
      />

      <InteractiveChoiceModal
        state={state}
        colorblindMode={colorblindMode}
        onChooseOverclock={onChooseOverclock}
        onChooseSteal={onChooseSteal}
        onChooseEmp={onChooseEmp}
        onResolveShield={onResolveShield}
        onChoosePeekTarget={(label, card, declaredValue) => {
          setPeekReveal({
            targetLabel: label,
            card,
            declaredValue,
            expiresAt: Date.now() + 4000,
          });
        }}
      />

      <PeekRevealModal
        peek={peekReveal}
        colorblindMode={colorblindMode}
        onDone={() => {
          const msg = peekReveal
            ? `PEEK SCAN COMPLETED: Inspected ${peekReveal.targetLabel}.`
            : 'PEEK SCAN COMPLETED.';
          setPeekReveal(null);
          onFinishPeek(msg);
        }}
      />

      <BluffRevealModal
        reveal={state.bluffReveal}
        colorblindMode={colorblindMode}
        onContinue={onProceedBluffReveal}
      />

      <RoundOutcomeModal
        banner={state.roundBanner}
        onProceed={onProceedRoundBanner}
      />
    </div>
  );
};
