import React from 'react';
import { Award, Home, Play, RefreshCw, Trophy } from 'lucide-react';
import type { GameState } from '../types/game';
import { sound } from '../utils/sound';
import { TacticalAvatar } from './TacticalAvatar';

interface SummaryScreenProps {
  state: GameState;
  isMatchFinal: boolean;
  onNextRound: () => void;
  onPlayAgain: () => void;
  onSwitchMode: () => void;
  onBackToLobby: () => void;
}

export const SummaryScreen: React.FC<SummaryScreenProps> = ({
  state,
  isMatchFinal,
  onNextRound,
  onPlayAgain,
  onSwitchMode,
  onBackToLobby,
}) => {
  const rows = state.roundSummaryRows;
  const leader = rows[0];

  return (
    <div
      className="stage-bg"
      style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '24px 16px',
      }}
    >
      <div
        className="arena-table-felt"
        style={{
          width: '100%',
          maxWidth: 880,
          borderRadius: 8,
          padding: 24,
          display: 'flex',
          flexDirection: 'column',
          gap: 20,
          borderColor: isMatchFinal ? '#7CFF00' : '#00E5FF',
        }}
      >
        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
          <div>
            <div className="font-mono" style={{ fontSize: '0.76rem', color: isMatchFinal ? '#7CFF00' : '#00E5FF' }}>
              {isMatchFinal
                ? 'MATCH VICTORY // FINAL STANDINGS'
                : `ROUND ${state.round} OF ${state.config.totalRounds} COMPLETE`}
            </div>
            <h2 className="font-display" style={{ fontSize: '1.6rem', margin: '4px 0 0' }}>
              {isMatchFinal ? 'CHAMPION CROWNED' : 'ROUND SUMMARY'}
            </h2>
          </div>
          <div
            className="font-mono"
            style={{
              backgroundColor: '#0B0E14',
              border: '1px solid #283142',
              padding: '6px 12px',
              borderRadius: 3,
              fontSize: '0.78rem',
              color: '#98A6BD',
            }}
          >
            TARGET: {state.config.targetScore} VAULT PTS
          </div>
        </div>

        {/* Winner Spotlight */}
        {leader && (
          <div
            className="panel-elevated"
            style={{
              padding: 18,
              borderColor: '#FFB800',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 14,
              flexWrap: 'wrap',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
              <div
                style={{
                  width: 48,
                  height: 48,
                  backgroundColor: '#241B08',
                  border: '1px solid #FFB800',
                  borderRadius: 4,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Trophy size={26} color="#FFB800" />
              </div>
              <TacticalAvatar avatarId={leader.avatarId} size={46} accent="#FFB800" />
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <span className="font-display" style={{ fontSize: '1.15rem', fontWeight: 800 }}>
                    {leader.callsign}
                  </span>
                  {leader.mvpBadge && (
                    <span
                      className="font-mono"
                      style={{
                        backgroundColor: '#FFB800',
                        color: '#080A0F',
                        fontSize: '0.68rem',
                        fontWeight: 800,
                        padding: '2px 8px',
                        borderRadius: 2,
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 4,
                      }}
                    >
                      <Award size={12} /> MVP: {leader.mvpBadge.toUpperCase()}
                    </span>
                  )}
                </div>
                <div className="font-mono" style={{ fontSize: '0.78rem', color: '#98A6BD', marginTop: 4 }}>
                  {isMatchFinal ? 'MATCH WINNER' : 'ROUND LEADER'}
                </div>
              </div>
            </div>

            <div style={{ textAlign: 'right' }}>
              <div className="font-mono" style={{ fontSize: '2rem', fontWeight: 900, color: '#7CFF00' }}>
                {leader.totalScore}
              </div>
              <div className="font-mono" style={{ fontSize: '0.68rem', color: '#98A6BD' }}>
                TOTAL VAULT SCORE
              </div>
            </div>
          </div>
        )}

        {/* Scoreboard Table */}
        <div style={{ overflowX: 'auto' }}>
          <table
            style={{
              width: '100%',
              borderCollapse: 'collapse',
              fontSize: '0.86rem',
            }}
          >
            <thead>
              <tr
                className="font-mono"
                style={{
                  backgroundColor: '#0B0E14',
                  color: '#98A6BD',
                  fontSize: '0.72rem',
                  textAlign: 'left',
                  borderBottom: '1px solid #283142',
                }}
              >
                <th style={{ padding: '10px 12px' }}>RANK</th>
                <th style={{ padding: '10px 12px' }}>PLAYER</th>
                <th style={{ padding: '10px 12px' }}>VAULT POINTS</th>
                <th style={{ padding: '10px 12px' }}>EXACT-21 BONUS</th>
                <th style={{ padding: '10px 12px' }}>OVERLOAD PENALTY</th>
                <th style={{ padding: '10px 12px', textAlign: 'right' }}>TOTAL SCORE</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr
                  key={row.playerId}
                  style={{
                    backgroundColor: row.rank === 1 ? '#151E2A' : '#11151C',
                    borderBottom: '1px solid #222B3B',
                  }}
                >
                  <td className="font-mono" style={{ padding: '12px', fontWeight: 800, color: row.rank === 1 ? '#FFB800' : '#98A6BD' }}>
                    #{row.rank}
                  </td>
                  <td style={{ padding: '12px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <TacticalAvatar avatarId={row.avatarId} size={28} />
                      <span className="font-mono" style={{ fontWeight: 700 }}>
                        {row.callsign}
                      </span>
                      {row.mvpBadge && row.rank > 1 && (
                        <span
                          className="font-mono"
                          style={{
                            fontSize: '0.64rem',
                            color: '#00E5FF',
                            border: '1px solid #00E5FF',
                            padding: '1px 5px',
                            borderRadius: 2,
                          }}
                        >
                          {row.mvpBadge}
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="font-mono" style={{ padding: '12px', color: '#F2F6FC' }}>
                    {row.vaultPoints}
                  </td>
                  <td className="font-mono" style={{ padding: '12px', color: row.exact21Bonus > 0 ? '#7CFF00' : '#5F6E85' }}>
                    +{row.exact21Bonus}
                  </td>
                  <td className="font-mono" style={{ padding: '12px', color: row.overloadPenalty > 0 ? '#FF1E42' : '#5F6E85' }}>
                    -{row.overloadPenalty}
                  </td>
                  <td className="font-mono" style={{ padding: '12px', textAlign: 'right', fontWeight: 900, fontSize: '1.05rem', color: '#7CFF00' }}>
                    {row.totalScore}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Footer Actions */}
        <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn"
            onClick={() => {
              sound.click();
              onBackToLobby();
            }}
          >
            <Home size={15} /> BACK TO LOBBY
          </button>
          <button
            type="button"
            className="btn btn-outline-blue"
            onClick={() => {
              sound.click();
              onSwitchMode();
            }}
          >
            <RefreshCw size={15} /> SWITCH MODE
          </button>
          {isMatchFinal ? (
            <button
              type="button"
              id="btn-play-again"
              className="btn btn-green chamfer"
              onClick={() => {
                sound.cardPlay();
                onPlayAgain();
              }}
            >
              <Play size={15} /> PLAY AGAIN
            </button>
          ) : (
            <button
              type="button"
              id="btn-next-round"
              className="btn btn-blue chamfer"
              onClick={() => {
                sound.cardPlay();
                onNextRound();
              }}
            >
              <Play size={15} /> NEXT ROUND (ROUND {state.round + 1})
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
