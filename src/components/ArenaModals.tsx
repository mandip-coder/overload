import React, { useEffect, useState } from 'react';
import { Eye, Shield, Skull, Sparkles, Swords, Zap } from 'lucide-react';
import type {
  BluffRevealBanner,
  CardDef,
  GameState,
  PeekRevealState,
  Player,
  RoundBanner,
  StackEntry,
} from '../types/game';
import { sound } from '../utils/sound';
import { ModalFrame } from './ModalFrame';
import { OverloadCard } from './OverloadCard';
import { TacticalAvatar } from './TacticalAvatar';

interface BluffDeclareModalProps {
  open: boolean;
  card: CardDef | null;
  currentStackTotal: number;
  limit: number;
  onSelectValue: (declaredVal: number) => void;
  onClose: () => void;
}

export const BluffDeclareModal: React.FC<BluffDeclareModalProps> = ({
  open,
  card,
  currentStackTotal,
  limit,
  onSelectValue,
  onClose,
}) => {
  if (!card) return null;
  return (
    <ModalFrame
      open={open}
      onClose={onClose}
      title="BLIND BLUFF // DECLARE VALUE"
      subtitle={`Playing ${card.name} face-down. Select claimed number (1–9).`}
      accentColor="#FFB800"
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div
          className="panel-elevated"
          style={{
            padding: '10px 12px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            fontSize: '0.82rem',
          }}
        >
          <span style={{ color: '#98A6BD' }}>
            True Card Value:{' '}
            <strong className="font-mono" style={{ color: '#00E5FF' }}>
              +{card.value}
            </strong>
          </span>
          <span className="font-mono" style={{ color: '#FFB800' }}>
            STACK NOW: {currentStackTotal} / {limit}
          </span>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10 }}>
          {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((num) => {
            const isTruth = num === card.value;
            const projected = currentStackTotal + num;
            const wouldBust = projected > limit;
            const wouldExact = projected === limit;
            return (
              <button
                key={num}
                type="button"
                className="btn"
                style={{
                  flexDirection: 'column',
                  gap: 2,
                  padding: '14px 10px',
                  borderColor: isTruth ? '#00E5FF' : wouldExact ? '#7CFF00' : wouldBust ? '#FF1E42' : '#3A475E',
                  backgroundColor: isTruth ? '#092028' : '#181E29',
                }}
                onClick={() => {
                  sound.bluffDeclare();
                  onSelectValue(num);
                }}
              >
                <span className="font-mono" style={{ fontSize: '1.35rem', fontWeight: 800 }}>
                  {num}
                </span>
                <span
                  className="font-mono"
                  style={{
                    fontSize: '0.64rem',
                    color: isTruth ? '#00E5FF' : wouldExact ? '#7CFF00' : wouldBust ? '#FF1E42' : '#98A6BD',
                  }}
                >
                  {isTruth ? 'TRUTH' : wouldExact ? `→ ${projected} EXACT` : wouldBust ? `→ ${projected} BUST` : `→ ${projected}`}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </ModalFrame>
  );
};

interface CashOutModalProps {
  open: boolean;
  stackEntries: StackEntry[];
  colorblindMode: boolean;
  onSelectEntry: (uid: string) => void;
  onClose: () => void;
}

export const CashOutModal: React.FC<CashOutModalProps> = ({
  open,
  stackEntries,
  colorblindMode,
  onSelectEntry,
  onClose,
}) => {
  const energyEntries = stackEntries.filter((e) => e.card.category === 'energy');
  return (
    <ModalFrame
      open={open}
      onClose={onClose}
      title="CASH OUT // SECURE VAULT CARD"
      subtitle="Pick 1 Energy Card from the Stack to lock into your Vault. You exit this round safely."
      accentColor="#7CFF00"
      wide
    >
      {energyEntries.length === 0 ? (
        <div style={{ textAlign: 'center', color: '#98A6BD', padding: 16 }}>
          No Energy Cards are currently on the Stack.
        </div>
      ) : (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, justifyContent: 'center' }}>
          {energyEntries.map((entry) => (
            <button
              key={entry.uid}
              type="button"
              className="panel-elevated"
              style={{
                padding: 8,
                cursor: 'pointer',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 6,
                borderColor: entry.faceDown ? '#FFB800' : '#283142',
              }}
              onClick={() => {
                sound.cashOut();
                onSelectEntry(entry.uid);
              }}
            >
              <OverloadCard
                card={entry.card}
                faceDown={entry.faceDown}
                declaredValue={entry.declaredValue}
                width={86}
                colorblindMode={colorblindMode}
              />
              <span className="font-mono" style={{ fontSize: '0.74rem', color: '#7CFF00', fontWeight: 700 }}>
                {entry.faceDown ? `MYSTERY (+${entry.declaredValue ?? '?'} CLAIMED)` : `LOCK +${entry.card.value} PTS`}
              </span>
            </button>
          ))}
        </div>
      )}
    </ModalFrame>
  );
};

interface InteractiveChoiceModalProps {
  state: GameState;
  colorblindMode: boolean;
  onChooseOverclock: (limit: 15 | 25) => void;
  onChooseSteal: (targetPlayerId: string, cardDeckIndex: number) => void;
  onChooseEmp: (targetPlayerId: string) => void;
  onChoosePeekTarget: (label: string, card: CardDef, declaredValue?: number) => void;
  onResolveShield: (activate: boolean) => void;
}

export const InteractiveChoiceModal: React.FC<InteractiveChoiceModalProps> = ({
  state,
  colorblindMode,
  onChooseOverclock,
  onChooseSteal,
  onChooseEmp,
  onChoosePeekTarget,
  onResolveShield,
}) => {
  const choice = state.pendingChoice;
  const [shieldSeconds, setShieldSeconds] = useState(8);

  useEffect(() => {
    if (choice?.type !== 'shield_save') {
      setShieldSeconds(8);
      return;
    }
    setShieldSeconds(8);
    const interval = setInterval(() => {
      setShieldSeconds((s) => {
        if (s <= 1) {
          clearInterval(interval);
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [choice?.type, choice?.cardUid]);

  if (!choice) return null;

  if (choice.type === 'overclock') {
    return (
      <ModalFrame
        open
        dismissible={false}
        title="GLITCH // OVERCLOCK"
        subtitle="Permanently shift the Stack Overload Limit for the rest of this round."
        accentColor="#E838FF"
      >
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
          <button
            type="button"
            className="panel-elevated"
            style={{
              padding: 18,
              cursor: 'pointer',
              borderColor: '#FF1E42',
              textAlign: 'left',
            }}
            onClick={() => {
              sound.cardPlay();
              onChooseOverclock(15);
            }}
          >
            <div className="font-mono" style={{ fontSize: '1.8rem', fontWeight: 800, color: '#FF1E42' }}>
              15
            </div>
            <div className="font-display" style={{ fontSize: '0.88rem', marginTop: 4 }}>
              HIGH DANGER
            </div>
            <div style={{ fontSize: '0.76rem', color: '#98A6BD', marginTop: 4 }}>
              Tighten limit to 15. Instant Overload if Stack is already &gt; 15!
            </div>
          </button>

          <button
            type="button"
            className="panel-elevated"
            style={{
              padding: 18,
              cursor: 'pointer',
              borderColor: '#00E5FF',
              textAlign: 'left',
            }}
            onClick={() => {
              sound.cardPlay();
              onChooseOverclock(25);
            }}
          >
            <div className="font-mono" style={{ fontSize: '1.8rem', fontWeight: 800, color: '#00E5FF' }}>
              25
            </div>
            <div className="font-display" style={{ fontSize: '0.88rem', marginTop: 4 }}>
              EXTENDED PLAY
            </div>
            <div style={{ fontSize: '0.76rem', color: '#98A6BD', marginTop: 4 }}>
              Raise Stack limit to 25, giving room for larger Energy combos.
            </div>
          </button>
        </div>
      </ModalFrame>
    );
  }

  if (choice.type === 'steal') {
    const opponentsWithVault = state.players.filter((p) => p.id !== choice.playerId && p.vault.length > 0);
    return (
      <ModalFrame
        open
        dismissible={false}
        title="CIRCUIT // STEAL FROM VAULT"
        subtitle="Select 1 saved Energy Card from any opponent's Vault."
        accentColor="#FFB800"
        wide
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {opponentsWithVault.map((opp) => (
            <div key={opp.id} className="panel-elevated" style={{ padding: 12 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
                <TacticalAvatar avatarId={opp.avatarId} size={28} />
                <span className="font-mono" style={{ fontWeight: 700, fontSize: '0.85rem' }}>
                  {opp.callsign}
                </span>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {opp.vault.map((vCard, vIdx) => (
                  <button
                    key={`${vCard.id}_${vIdx}`}
                    type="button"
                    style={{
                      background: 'transparent',
                      border: 'none',
                      padding: 0,
                      cursor: 'pointer',
                    }}
                    onClick={() => {
                      sound.cashOut();
                      onChooseSteal(opp.id, vCard.deckIndex);
                    }}
                  >
                    <OverloadCard card={vCard} width={68} colorblindMode={colorblindMode} />
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </ModalFrame>
    );
  }

  if (choice.type === 'emp') {
    const activeOpponents = state.players.filter((p) => p.id !== choice.playerId && !p.cashedOut && !p.overloaded);
    return (
      <ModalFrame
        open
        dismissible={false}
        title="GLITCH // DEPLOY EMP"
        subtitle="Freeze an opponent's Circuit & Glitch modules (including Shield) for 1 turn."
        accentColor="#E838FF"
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {activeOpponents.map((opp) => (
            <button
              key={opp.id}
              type="button"
              className="btn"
              style={{ justifyContent: 'space-between', padding: '12px 14px', borderColor: '#E838FF' }}
              onClick={() => {
                sound.callBluff();
                onChooseEmp(opp.id);
              }}
            >
              <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <TacticalAvatar avatarId={opp.avatarId} size={30} />
                <span className="font-mono">{opp.callsign}</span>
              </span>
              <span className="font-mono" style={{ color: '#E838FF', fontSize: '0.76rem' }}>
                <Zap size={14} style={{ verticalAlign: 'middle' }} /> FREEZE ({opp.hand.length} CARDS)
              </span>
            </button>
          ))}
        </div>
      </ModalFrame>
    );
  }

  if (choice.type === 'peek') {
    const faceDownStack = state.stack.filter((e) => e.faceDown);
    const opponents = state.players.filter((p) => p.id !== choice.playerId && p.hand.length > 0);
    return (
      <ModalFrame
        open
        dismissible={false}
        title="CIRCUIT // PEEK SCANNER"
        subtitle="Inspect a face-down Bluff card on the Stack or 1 random card from an opponent's hand."
        accentColor="#00E5FF"
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {faceDownStack.length > 0 && (
            <div>
              <div className="font-mono" style={{ fontSize: '0.72rem', color: '#FFB800', marginBottom: 6 }}>
                FACE-DOWN BLUFF CARDS ON STACK
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {faceDownStack.map((entry) => (
                  <button
                    key={entry.uid}
                    type="button"
                    className="btn"
                    style={{ borderColor: '#FFB800' }}
                    onClick={() => {
                      sound.click();
                      onChoosePeekTarget(
                        `${entry.playedByName}'s Bluff Card (Claimed ${entry.declaredValue})`,
                        entry.card,
                        entry.declaredValue
                      );
                    }}
                  >
                    <Eye size={14} color="#FFB800" /> {entry.playedByName} — CLAIMED {entry.declaredValue}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div>
            <div className="font-mono" style={{ fontSize: '0.72rem', color: '#00E5FF', marginBottom: 6 }}>
              SCAN OPPONENT HAND
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {opponents.map((opp: Player) => (
                <button
                  key={opp.id}
                  type="button"
                  className="btn"
                  style={{ justifyContent: 'space-between' }}
                  onClick={() => {
                    sound.click();
                    const pick = opp.hand[Math.floor(Math.random() * opp.hand.length)];
                    onChoosePeekTarget(`${opp.callsign}'s Hand`, pick);
                  }}
                >
                  <span>{opp.callsign}</span>
                  <span className="font-mono" style={{ color: '#00E5FF', fontSize: '0.76rem' }}>
                    SCAN RANDOM CARD ({opp.hand.length})
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </ModalFrame>
    );
  }

  if (choice.type === 'shield_save') {
    return (
      <ModalFrame
        open
        dismissible={false}
        title="SHIELD OUT-OF-TURN INTERCEPT!"
        subtitle="Deploy SHIELD from your hand to completely block this penalty?"
        accentColor="#00E5FF"
      >
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14 }}>
          <OverloadCard card={choice.card} width={104} colorblindMode={colorblindMode} />
          <div style={{ textAlign: 'center', fontSize: '0.88rem', color: '#98A6BD' }}>
            {choice.penaltyReason === 'overload'
              ? 'The Stack exceeded the limit! Activating SHIELD blocks the Vault penalty and ends the round safely.'
              : 'Bluff penalty incoming! Activating SHIELD cancels the Vault penalty completely.'}
          </div>
          <div className="font-mono" style={{ fontSize: '0.8rem', color: '#FFB800' }}>
            AUTO-DECLINE IN {shieldSeconds}s
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, width: '100%' }}>
            <button
              type="button"
              className="btn"
              onClick={() => {
                sound.click();
                onResolveShield(false);
              }}
            >
              ACCEPT PENALTY
            </button>
            <button
              type="button"
              className="btn btn-blue"
              onClick={() => {
                sound.shield();
                onResolveShield(true);
              }}
            >
              <Shield size={16} /> ACTIVATE SHIELD
            </button>
          </div>
        </div>
      </ModalFrame>
    );
  }

  return null;
};

interface PeekRevealModalProps {
  peek: PeekRevealState | null;
  colorblindMode: boolean;
  onDone: () => void;
}

export const PeekRevealModal: React.FC<PeekRevealModalProps> = ({ peek, colorblindMode, onDone }) => {
  const [msLeft, setMsLeft] = useState(4000);

  useEffect(() => {
    if (!peek) return;
    setMsLeft(4000);
    const interval = setInterval(() => {
      const left = Math.max(0, peek.expiresAt - Date.now());
      setMsLeft(left);
      if (left <= 0) {
        clearInterval(interval);
        onDone();
      }
    }, 50);
    return () => clearInterval(interval);
  }, [peek, onDone]);

  if (!peek) return null;
  const pct = Math.max(0, Math.min(100, (msLeft / 4000) * 100));

  return (
    <ModalFrame
      open
      onClose={onDone}
      title="CIRCUIT // PEEK INTEL REVEAL"
      subtitle={`Private scan: ${peek.targetLabel}`}
      accentColor="#00E5FF"
    >
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14 }}>
        <OverloadCard card={peek.card} width={140} colorblindMode={colorblindMode} />
        <div className="font-display" style={{ fontSize: '1rem' }}>
          {peek.card.name}
        </div>
        {peek.declaredValue !== undefined && (
          <div
            className="font-mono"
            style={{
              fontSize: '0.84rem',
              color: peek.card.value === peek.declaredValue ? '#7CFF00' : '#FF1E42',
            }}
          >
            {peek.card.value === peek.declaredValue
              ? `TRUTHFUL (${peek.card.value} == ${peek.declaredValue})`
              : `BLUFF DETECTED! (ACTUAL ${peek.card.value} ≠ CLAIMED ${peek.declaredValue})`}
          </div>
        )}
        <div style={{ width: '100%', backgroundColor: '#0B0E14', height: 8, border: '1px solid #283142', borderRadius: 2 }}>
          <div style={{ width: `${pct}%`, height: '100%', backgroundColor: '#00E5FF', transition: 'width 50ms linear' }} />
        </div>
        <button type="button" className="btn btn-blue" onClick={onDone}>
          CLOSE SCAN ({(msLeft / 1000).toFixed(1)}s)
        </button>
      </div>
    </ModalFrame>
  );
};

interface BluffRevealModalProps {
  reveal: BluffRevealBanner | null;
  colorblindMode: boolean;
  onContinue: () => void;
}

export const BluffRevealModal: React.FC<BluffRevealModalProps> = ({ reveal, colorblindMode, onContinue }) => {
  if (!reveal) return null;
  const accent = reveal.wasLying ? '#FF1E42' : '#7CFF00';

  return (
    <ModalFrame
      open
      dismissible={false}
      title={reveal.wasLying ? 'BLUFF CAUGHT! // DOUBLE OVERLOAD' : 'TRUTH CONFIRMED! // CALLER PENALIZED'}
      subtitle={`${reveal.challengerName} challenged ${reveal.blufferName}`}
      accentColor={accent}
    >
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16 }}>
        {/* Split Comparison */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr auto 1fr',
            alignItems: 'center',
            gap: 16,
            width: '100%',
          }}
        >
          <div className="panel-elevated" style={{ padding: 14, textAlign: 'center', borderColor: '#FFB800' }}>
            <div className="font-mono" style={{ fontSize: '0.7rem', color: '#FFB800' }}>
              CLAIMED VALUE
            </div>
            <div className="font-mono" style={{ fontSize: '2.5rem', fontWeight: 900, color: '#FFB800', marginTop: 6 }}>
              {reveal.declaredValue}
            </div>
          </div>

          <Swords size={22} color={accent} />

          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
            <OverloadCard card={reveal.actualCard} width={96} colorblindMode={colorblindMode} animateFlip />
            <span className="font-mono" style={{ fontSize: '0.74rem', color: accent, fontWeight: 800 }}>
              ACTUAL: {reveal.actualCard.value}
            </span>
          </div>
        </div>

        <div
          className="panel-elevated"
          style={{
            width: '100%',
            padding: '10px 14px',
            borderColor: accent,
            fontSize: '0.86rem',
            lineHeight: 1.45,
            textAlign: 'center',
          }}
        >
          {reveal.summaryText}
        </div>

        <button type="button" className="btn btn-blue chamfer" style={{ width: '100%' }} onClick={onContinue}>
          CONTINUE MATCH
        </button>
      </div>
    </ModalFrame>
  );
};

interface RoundOutcomeModalProps {
  banner: RoundBanner | null;
  onProceed: () => void;
}

export const RoundOutcomeModal: React.FC<RoundOutcomeModalProps> = ({ banner, onProceed }) => {
  if (!banner) return null;
  const colorMap = {
    red: '#FF1E42',
    green: '#7CFF00',
    blue: '#00E5FF',
    yellow: '#FFB800',
  };
  const accent = colorMap[banner.accent];

  return (
    <ModalFrame
      open
      dismissible={false}
      title={banner.title}
      subtitle={`OPERATIVE: ${banner.playerName}`}
      accentColor={accent}
    >
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16, textAlign: 'center' }}>
        <div
          style={{
            width: 64,
            height: 64,
            borderRadius: '50%',
            backgroundColor: '#0B0E14',
            border: `2px solid ${accent}`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {banner.type === 'overload' ? (
            <Skull size={30} color={accent} />
          ) : banner.type === 'shield_save' ? (
            <Shield size={30} color={accent} />
          ) : (
            <Sparkles size={30} color={accent} />
          )}
        </div>

        <p style={{ margin: 0, fontSize: '0.94rem', color: '#F2F6FC', lineHeight: 1.5 }}>{banner.subtitle}</p>

        <button
          type="button"
          id="btn-view-round-summary"
          className="btn chamfer"
          style={{
            width: '100%',
            backgroundColor: accent,
            borderColor: accent,
            color: banner.accent === 'red' ? '#FFFFFF' : '#080A0F',
          }}
          onClick={() => {
            sound.click();
            onProceed();
          }}
        >
          VIEW ROUND SCOREBOARD
        </button>
      </div>
    </ModalFrame>
  );
};
