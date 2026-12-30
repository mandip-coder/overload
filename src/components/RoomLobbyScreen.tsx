import React, { useState } from 'react';
import {
  ArrowLeft,
  Bot,
  Check,
  Copy,
  Link2,
  MessageSquare,
  Play,
  UserMinus,
  UserPlus,
} from 'lucide-react';
import type { RoomSeat, RoomState, UserProfile } from '../types/game';
import { sound } from '../utils/sound';
import { TacticalAvatar } from './TacticalAvatar';

interface RoomLobbyScreenProps {
  room: RoomState;
  profile: UserProfile;
  onToggleReady: () => void;
  onFillBots: () => void;
  onAddSingleBot: (seatIndex: number) => void;
  onKickSeat: (seatIndex: number) => void;
  onUpdateSettings: (roundCount: 3 | 5, limit: 21 | 15) => void;
  onSendEmote: (text: string) => void;
  onStartGame: () => void;
  onLeaveRoom: () => void;
}

const EMOTES = ['Ready!', 'Wait 1 min', "Let's go", 'Nice bluff!'];

export const RoomLobbyScreen: React.FC<RoomLobbyScreenProps> = ({
  room,
  profile,
  onToggleReady,
  onFillBots,
  onAddSingleBot,
  onKickSeat,
  onUpdateSettings,
  onSendEmote,
  onStartGame,
  onLeaveRoom,
}) => {
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const isHost = room.hostId === profile.id;
  const formattedCode = `${room.code.slice(0, 3)}-${room.code.slice(3)}`;
  const activeSeats = room.seats.filter((s) => s.status !== 'open');
  const readyCount = activeSeats.filter((s) => s.ready).length;
  const canStart = activeSeats.length >= 2 && readyCount === activeSeats.length;
  const mySeat = room.seats.find((s) => s.id === profile.id);

  const topSeats = room.seats.slice(0, 3);
  const bottomSeats = room.seats.slice(3, 6);

  const copyRoomCode = () => {
    navigator.clipboard?.writeText(room.code).catch(() => {});
    sound.click();
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 1800);
  };

  const copyInviteLink = () => {
    const url = `${window.location.origin}/?room=${room.code}`;
    navigator.clipboard?.writeText(url).catch(() => {});
    sound.click();
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 1800);
  };

  const renderSeatPod = (seat: RoomSeat) => {
    const showEmote = seat.emote && Date.now() - seat.emoteTs < 5500;
    return (
      <div
        key={seat.seatIndex}
        className="panel-solid"
        style={{
          padding: 13,
          position: 'relative',
          borderColor:
            seat.status === 'open' ? '#263145' : seat.ready ? '#7CFF00' : '#FFB800',
          backgroundColor: seat.status === 'open' ? '#090D14' : '#141B28',
        }}
      >
        {showEmote && (
          <div
            className="font-mono"
            style={{
              position: 'absolute',
              top: -11,
              right: 10,
              backgroundColor: '#00E5FF',
              color: '#07090E',
              fontSize: '0.68rem',
              fontWeight: 800,
              padding: '2px 8px',
              borderRadius: 2,
            }}
          >
            {seat.emote}
          </div>
        )}

        {seat.status === 'open' ? (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', minHeight: 42 }}>
            <div>
              <div className="font-mono" style={{ fontSize: '0.74rem', color: '#5A6982' }}>
                SEAT 0{seat.seatIndex + 1} // OPEN
              </div>
              <div style={{ fontSize: '0.72rem', color: '#5A6982' }}>Waiting for operative</div>
            </div>
            {isHost && (
              <button
                type="button"
                className="btn"
                style={{ padding: '6px 10px', fontSize: '0.68rem' }}
                onClick={() => {
                  sound.click();
                  onAddSingleBot(seat.seatIndex);
                }}
              >
                <UserPlus size={12} /> + BOT
              </button>
            )}
          </div>
        ) : (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <TacticalAvatar avatarId={seat.avatarId} size={36} />
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexWrap: 'wrap' }}>
                  <span className="font-mono" style={{ fontWeight: 700, fontSize: '0.84rem' }}>
                    {seat.callsign}
                  </span>
                  {seat.isHost && (
                    <span
                      className="font-mono"
                      style={{
                        fontSize: '0.6rem',
                        backgroundColor: '#241B08',
                        border: '1px solid #FFB800',
                        color: '#FFB800',
                        padding: '1px 4px',
                        borderRadius: 2,
                      }}
                    >
                      HOST
                    </span>
                  )}
                  {seat.isBot && (
                    <span
                      className="font-mono"
                      style={{
                        fontSize: '0.6rem',
                        backgroundColor: '#0E131D',
                        border: '1px solid #3B4C69',
                        color: '#9AA9C2',
                        padding: '1px 4px',
                        borderRadius: 2,
                      }}
                    >
                      AI
                    </span>
                  )}
                </div>
                <div
                  className="font-mono"
                  style={{ fontSize: '0.68rem', color: seat.ready ? '#7CFF00' : '#FFB800', marginTop: 2 }}
                >
                  {seat.ready ? '● READY' : '○ STANDBY'}
                </div>
              </div>
            </div>

            {isHost && seat.id !== profile.id && (
              <button
                type="button"
                className="btn"
                title="Kick seat"
                style={{ padding: '6px 8px', borderColor: '#4A1B26' }}
                onClick={() => {
                  sound.click();
                  onKickSeat(seat.seatIndex);
                }}
              >
                <UserMinus size={13} color="#FF1E42" />
              </button>
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="stage-bg" style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      {/* Top Bar */}
      <header
        style={{
          backgroundColor: '#0E131D',
          borderBottom: '1px solid #263145',
          padding: '10px 18px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 10,
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <button
            type="button"
            className="btn"
            style={{ padding: '7px 12px', fontSize: '0.72rem' }}
            onClick={() => {
              sound.click();
              onLeaveRoom();
            }}
          >
            <ArrowLeft size={14} /> LOBBY
          </button>
          <span className="font-display" style={{ fontSize: '1rem', fontWeight: 800 }}>
            TACTICAL ROOM
          </span>
          <span className="font-mono" style={{ fontSize: '0.72rem', color: '#00E5FF' }}>
            {activeSeats.length}/6 SEATED ({readyCount} READY)
          </span>
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn"
            style={{ backgroundColor: '#07090E', borderColor: '#FFB800', color: '#FFB800', padding: '7px 12px' }}
            onClick={copyRoomCode}
          >
            <span className="font-mono" style={{ fontWeight: 800 }}>CODE: {formattedCode}</span>
            {copiedCode ? <Check size={14} color="#7CFF00" /> : <Copy size={14} />}
          </button>
          <button type="button" className="btn btn-outline-blue" style={{ padding: '7px 12px' }} onClick={copyInviteLink}>
            {copiedLink ? <Check size={14} color="#7CFF00" /> : <Link2 size={14} />}
            {copiedLink ? 'COPIED' : 'INVITE LINK'}
          </button>
        </div>
      </header>

      <main
        style={{
          flex: 1,
          width: '100%',
          maxWidth: 1100,
          margin: '0 auto',
          padding: '22px 18px',
          display: 'flex',
          flexDirection: 'column',
          gap: 16,
          justifyContent: 'center',
        }}
      >
        {/* Top 3 Seats */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12 }}>
          {topSeats.map(renderSeatPod)}
        </div>

        {/* Center Arena Felt Preview Strip */}
        <div
          className="arena-table-felt"
          style={{
            borderRadius: 6,
            padding: '18px 20px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 14,
            flexWrap: 'wrap',
          }}
        >
          <div>
            <div className="font-mono" style={{ fontSize: '0.7rem', color: '#9AA9C2' }}>
              TABLE PARAMETERS
            </div>
            <div className="font-display" style={{ fontSize: '1.25rem', marginTop: 2 }}>
              ROOM <span className="font-mono" style={{ color: '#FFB800' }}>{formattedCode}</span>
            </div>
            <div className="font-mono" style={{ fontSize: '0.74rem', color: '#00E5FF', marginTop: 3 }}>
              LIMIT {room.limit} • BEST OF {room.roundCount} ROUNDS • FIRST TO 50 VAULT PTS
            </div>
          </div>

          {isHost && (
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button type="button" className="btn" style={{ fontSize: '0.72rem' }} onClick={onFillBots}>
                <Bot size={14} color="#7CFF00" /> FILL EMPTY SEATS WITH AI BOTS
              </button>
              {([3, 5] as const).map((rc) => (
                <button
                  key={rc}
                  type="button"
                  className={`btn ${room.roundCount === rc ? 'btn-blue' : ''}`}
                  style={{ padding: '8px 12px', fontSize: '0.72rem' }}
                  onClick={() => {
                    sound.click();
                    onUpdateSettings(rc, room.limit);
                  }}
                >
                  BO{rc}
                </button>
              ))}
              {([21, 15] as const).map((lim) => (
                <button
                  key={lim}
                  type="button"
                  className={`btn ${room.limit === lim ? 'btn-yellow' : ''}`}
                  style={{ padding: '8px 12px', fontSize: '0.72rem' }}
                  onClick={() => {
                    sound.click();
                    onUpdateSettings(room.roundCount, lim);
                  }}
                >
                  LIMIT {lim}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Bottom 3 Seats */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12 }}>
          {bottomSeats.map(renderSeatPod)}
        </div>

        {/* Bottom Emotes + Launch Controls */}
        <div
          className="panel-solid"
          style={{
            padding: 14,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            flexWrap: 'wrap',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            <MessageSquare size={14} color="#00E5FF" />
            {EMOTES.map((msg) => (
              <button
                key={msg}
                type="button"
                className="btn"
                style={{ padding: '6px 10px', fontSize: '0.7rem' }}
                onClick={() => {
                  sound.click();
                  onSendEmote(msg);
                }}
              >
                {msg}
              </button>
            ))}
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              className={`btn ${mySeat?.ready ? 'btn-green' : 'btn-yellow'}`}
              onClick={() => {
                sound.click();
                onToggleReady();
              }}
            >
              {mySeat?.ready ? 'READY ✓' : 'TOGGLE READY'}
            </button>
            {isHost && (
              <button
                type="button"
                id="btn-room-start-game"
                disabled={!canStart}
                className="btn btn-blue chamfer"
                onClick={() => {
                  sound.cardPlay(7);
                  onStartGame();
                }}
              >
                <Play size={15} /> START GAME
              </button>
            )}
          </div>
        </div>
      </main>
    </div>
  );
};
