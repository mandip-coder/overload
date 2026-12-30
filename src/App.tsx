import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArenaScreen } from './components/ArenaScreen';
import { EntryScreen } from './components/EntryScreen';
import { LobbyScreen } from './components/LobbyScreen';
import { RoomLobbyScreen } from './components/RoomLobbyScreen';
import { RulesSettingsModal } from './components/RulesSettingsModal';
import { SummaryScreen } from './components/SummaryScreen';
import {
  applyEmpChoice,
  applyOverclockChoice,
  applyStealChoice,
  callBluff,
  cashOutPlayer,
  createInitialMatch,
  executeBotTurn,
  finishPeekChoice,
  playBlindBluff,
  playFaceUpCard,
  proceedFromBluffReveal,
  proceedFromRoundBanner,
  resolveBluffUnchallenged,
  resolveShieldPrompt,
  shouldBotCallBluff,
  startRound,
  vaultPointsOf,
} from './engine/gameEngine';
import type {
  AppSettings,
  BotDifficulty,
  GameState,
  MatchConfig,
  RoomState,
  UserProfile,
} from './types/game';
import { sound } from './utils/sound';

const PROFILE_KEY = 'overload_profile_v1';
const SETTINGS_KEY = 'overload_settings_v1';

function loadProfile(): UserProfile | null {
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    return raw ? (JSON.parse(raw) as UserProfile) : null;
  } catch {
    return null;
  }
}

function loadSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<AppSettings>;
      return {
        masterVolume: parsed.masterVolume ?? 70,
        sfxVolume: parsed.sfxVolume ?? 80,
        colorblindMode: Boolean(parsed.colorblindMode),
        gameSpeed: parsed.gameSpeed === 2 ? 2 : 1,
      };
    }
  } catch {}
  return { masterVolume: 70, sfxVolume: 80, colorblindMode: false, gameSpeed: 1 };
}

function randomGuestCallsign(): string {
  return `AGENT_${Math.floor(1000 + Math.random() * 9000)}`;
}

export const App: React.FC = () => {
  const [savedProfile, setSavedProfile] = useState<UserProfile | null>(() => loadProfile());
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [screen, setScreen] = useState<'entry' | 'lobby' | 'room' | 'arena' | 'summary'>('entry');
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());

  const [modalTab, setModalTab] = useState<'rules' | 'settings' | 'deck' | null>(null);
  const [room, setRoom] = useState<RoomState | null>(null);
  const [gameState, setGameState] = useState<GameState | null>(null);

  const wsRef = useRef<WebSocket | null>(null);

  useEffect(() => {
    sound.updateSettings(settings);
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    } catch {}
  }, [settings]);

  const persistProfile = useCallback((next: UserProfile) => {
    setProfile(next);
    setSavedProfile(next);
    try {
      localStorage.setItem(PROFILE_KEY, JSON.stringify(next));
    } catch {}
  }, []);

  // Support deep link ?room=XXXXXX -> auto-assign guest if needed & join room
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const inviteCode = params.get('room');
    if (inviteCode && !profile) {
      const guest: UserProfile = {
        id: `usr_${Date.now().toString(36)}`,
        callsign: randomGuestCallsign(),
        isGuest: true,
        authProvider: 'guest',
        avatarId: Math.floor(Math.random() * 6) + 1,
        wins: 0,
        matchesPlayed: 0,
        totalVaultPoints: 0,
        exact21Hits: 0,
        bluffsCalled: 0,
      };
      persistProfile(guest);
      joinRoomCode(inviteCode, guest).catch(() => setScreen('lobby'));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Connect WebSocket when inside a Room Lobby
  const connectRoomSocket = useCallback((targetRoomCode: string, activeProfile: UserProfile) => {
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }
    const proto = window.location.protocol === 'https:' ? 'wss' : 'ws';
    const ws = new WebSocket(`${proto}://${window.location.host}/ws`);
    wsRef.current = ws;

    ws.onopen = () => {
      ws.send(
        JSON.stringify({
          type: 'join_room',
          code: targetRoomCode,
          player: {
            id: activeProfile.id,
            callsign: activeProfile.callsign,
            avatarId: activeProfile.avatarId,
          },
        })
      );
    };

    ws.onmessage = (ev) => {
      try {
        const msg = JSON.parse(ev.data);
        if (msg.type === 'room_state' && msg.room) {
          setRoom(msg.room as RoomState);
        } else if (msg.type === 'match_started' && msg.room) {
          const r = msg.room as RoomState;
          launchMatchFromRoom(r, activeProfile);
        }
      } catch {}
    };
  }, []);

  const launchMatchFromRoom = (r: RoomState, activeProfile: UserProfile) => {
    const opponents = r.seats
      .filter((s) => s.status !== 'open' && s.id && s.id !== activeProfile.id)
      .map((s) => ({
        id: s.id!,
        callsign: s.callsign || 'OPERATIVE',
        avatarId: s.avatarId,
        isBot: true, // Local arena simulates non-host seats with tactical AI if no external driver
        botDifficulty: s.botDifficulty || 'tactical',
      }));

    const config: MatchConfig = {
      mode: r.mode,
      limit: r.limit,
      totalRounds: r.roundCount,
      targetScore: 50,
      botDifficulty: 'tactical',
      roomCode: r.code,
    };
    const match = createInitialMatch(
      { id: activeProfile.id, callsign: activeProfile.callsign, avatarId: activeProfile.avatarId },
      config,
      opponents
    );
    setGameState(match);
    setScreen('arena');
  };

  // Entry handlers
  const handleGuestPlay = () => {
    const guest: UserProfile = {
      id: `usr_${Date.now().toString(36)}`,
      callsign: randomGuestCallsign(),
      isGuest: true,
      authProvider: 'guest',
      avatarId: Math.floor(Math.random() * 6) + 1,
      wins: 0,
      matchesPlayed: 0,
      totalVaultPoints: 0,
      exact21Hits: 0,
      bluffsCalled: 0,
    };
    persistProfile(guest);
    setScreen('lobby');
  };

  const handleEmailAuth = (_mode: 'login' | 'signup', email: string, callsign: string) => {
    const next: UserProfile = {
      id: `usr_${email.replace(/[^a-z0-9]/gi, '').slice(0, 10)}_${Date.now().toString(36)}`,
      callsign: callsign.toUpperCase(),
      email,
      isGuest: false,
      authProvider: 'email',
      avatarId: (email.length % 6) + 1,
      wins: savedProfile && savedProfile.email === email ? savedProfile.wins : 0,
      matchesPlayed: savedProfile && savedProfile.email === email ? savedProfile.matchesPlayed : 0,
      totalVaultPoints: savedProfile && savedProfile.email === email ? savedProfile.totalVaultPoints : 0,
      exact21Hits: savedProfile && savedProfile.email === email ? savedProfile.exact21Hits : 0,
      bluffsCalled: savedProfile && savedProfile.email === email ? savedProfile.bluffsCalled : 0,
    };
    persistProfile(next);
    setScreen('lobby');
  };

  const handleGoogleOAuth = () => {
    const next: UserProfile = {
      id: `usr_google_${Date.now().toString(36)}`,
      callsign: savedProfile && !savedProfile.isGuest ? savedProfile.callsign : `APEX_${Math.floor(100 + Math.random() * 899)}`,
      email: 'operative@gmail.com',
      isGuest: false,
      authProvider: 'google',
      avatarId: 2,
      wins: savedProfile ? savedProfile.wins : 0,
      matchesPlayed: savedProfile ? savedProfile.matchesPlayed : 0,
      totalVaultPoints: savedProfile ? savedProfile.totalVaultPoints : 0,
      exact21Hits: savedProfile ? savedProfile.exact21Hits : 0,
      bluffsCalled: savedProfile ? savedProfile.bluffsCalled : 0,
    };
    persistProfile(next);
    setScreen('lobby');
  };

  const handleUpgradeGuest = (email: string, callsign: string) => {
    if (!profile) return;
    persistProfile({
      ...profile,
      isGuest: false,
      authProvider: 'email',
      email,
      callsign: callsign.toUpperCase(),
    });
  };

  // Start Vs. Computer
  const handleStartVsComputer = (botCount: number, difficulty: BotDifficulty, limit: 21 | 15) => {
    if (!profile) return;
    const botNames = ['BOT_VIPER', 'BOT_KESTREL', 'BOT_APEX', 'BOT_NULL', 'BOT_VOLT'];
    const bots = Array.from({ length: botCount }, (_, idx) => ({
      id: `bot_${idx + 1}`,
      callsign: botNames[idx % botNames.length],
      avatarId: ((idx + 1) % 6) + 1,
      isBot: true,
      botDifficulty: difficulty,
    }));
    const config: MatchConfig = {
      mode: 'vs_computer',
      limit,
      totalRounds: 3,
      targetScore: 50,
      botDifficulty: difficulty,
    };
    const match = createInitialMatch(
      { id: profile.id, callsign: profile.callsign, avatarId: profile.avatarId },
      config,
      bots
    );
    setGameState(match);
    setScreen('arena');
  };

  // Start Quick Match PvP
  const handleStartQuickMatch = () => {
    if (!profile) return;
    const pvpNames = ['KESTREL_99', 'SHADOW_X', 'NEON_PULSE'];
    const opponents = pvpNames.map((name, idx) => ({
      id: `pvp_${idx + 1}`,
      callsign: name,
      avatarId: ((idx + 2) % 6) + 1,
      isBot: true,
      botDifficulty: 'tactical' as BotDifficulty,
    }));
    const config: MatchConfig = {
      mode: 'pvp_quick',
      limit: 21,
      totalRounds: 3,
      targetScore: 50,
      botDifficulty: 'tactical',
    };
    const match = createInitialMatch(
      { id: profile.id, callsign: profile.callsign, avatarId: profile.avatarId },
      config,
      opponents
    );
    setGameState(match);
    setScreen('arena');
  };

  // Private Table Creation / Joining
  const handleCreatePrivateRoom = async () => {
    if (!profile) return;
    try {
      const res = await fetch('/api/rooms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          playerId: profile.id,
          callsign: profile.callsign,
          avatarId: profile.avatarId,
          mode: 'private',
          limit: 21,
          roundCount: 3,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data?.room) {
          setRoom(data.room as RoomState);
          setScreen('room');
          connectRoomSocket(data.room.code, profile);
          return;
        }
      }
    } catch {
      // Fall back to local private lobby below if network/proxy blocks API
    }

    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    const localCode = Array.from({ length: 6 }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
    const localRoom: RoomState = {
      code: localCode,
      mode: 'private',
      hostId: profile.id,
      roundCount: 3,
      limit: 21,
      status: 'lobby',
      seats: Array.from({ length: 6 }, (_, idx) =>
        idx === 0
          ? {
              seatIndex: 0,
              status: 'occupied',
              id: profile.id,
              callsign: profile.callsign,
              avatarId: profile.avatarId,
              isBot: false,
              ready: true,
              isHost: true,
              emote: null,
              emoteTs: 0,
            }
          : {
              seatIndex: idx,
              status: 'open',
              id: null,
              callsign: null,
              avatarId: (idx % 6) + 1,
              isBot: false,
              botDifficulty: 'tactical',
              ready: false,
              isHost: false,
              emote: null,
              emoteTs: 0,
            }
      ),
    };
    setRoom(localRoom);
    setScreen('room');
  };

  const joinRoomCode = async (code: string, overrideProfile?: UserProfile) => {
    const active = overrideProfile || profile;
    if (!active) return;
    const clean = code.toUpperCase().replace(/[^A-Z0-9]/g, '');
    const res = await fetch(`/api/rooms/${clean}`);
    if (!res.ok) {
      throw new Error(`Room ${clean} not found.`);
    }
    const data = await res.json();
    if (data?.room) {
      setRoom(data.room as RoomState);
      setScreen('room');
      connectRoomSocket(data.room.code, active);
    }
  };

  // =========================================================================
  // GAME ENGINE AUTOMATION TIMERS (Bot Turns, Bluff Windows, SFX Triggers)
  // =========================================================================

  // AI Bot turn driver
  useEffect(() => {
    if (screen !== 'arena' || !gameState || gameState.phase !== 'playing') return;
    const current = gameState.players[gameState.currentPlayerIndex];
    if (!current?.isBot) return;

    const botDelay = settings.gameSpeed === 2 ? 460 : 920;
    const timer = setTimeout(() => {
      setGameState((prev) => {
        if (!prev || prev.phase !== 'playing') return prev;
        const curr = prev.players[prev.currentPlayerIndex];
        if (!curr?.isBot) return prev;
        const next = executeBotTurn(prev);
        if (next.phase === 'bluff_window') sound.bluffDeclare();
        else if (next.roundBanner?.type === 'overload') sound.overload();
        else if (next.roundBanner?.type === 'exact21') sound.exact21();
        else if (next.roundBanner?.type === 'shield_save') sound.shield();
        else sound.cardPlay(next.stackTotal);
        return next;
      });
    }, botDelay);

    return () => clearTimeout(timer);
  }, [screen, gameState?.phase, gameState?.currentPlayerIndex, gameState?.playsRemainingThisTurn, gameState?.stack.length, settings.gameSpeed]);

  // Bluff Window Resolution (AI challenge decision or timer expiration)
  useEffect(() => {
    if (screen !== 'arena' || !gameState || gameState.phase !== 'bluff_window' || !gameState.pendingBluff) return;
    const bluff = gameState.pendingBluff;

    // If human bluffed, AI bots evaluate within 1.4s (0.7s on 2x)
    let botCheckTimer: ReturnType<typeof setTimeout> | null = null;
    if (!bluff.isBotBluff) {
      botCheckTimer = setTimeout(() => {
        setGameState((prev) => {
          if (!prev || prev.phase !== 'bluff_window' || !prev.pendingBluff) return prev;
          const activeBots = prev.players.filter((p) => p.isBot && !p.cashedOut && !p.overloaded);
          const challenger = activeBots.find((b) => shouldBotCallBluff(prev, b));
          if (challenger) {
            sound.callBluff();
            return callBluff(prev, challenger.id);
          }
          return resolveBluffUnchallenged(prev);
        });
      }, settings.gameSpeed === 2 ? 750 : 1450);
    }

    // Hard timeout when bluff window expires
    const msUntilExpire = Math.max(150, bluff.expiresAt - Date.now());
    const expireTimer = setTimeout(() => {
      setGameState((prev) => {
        if (!prev || prev.phase !== 'bluff_window') return prev;
        return resolveBluffUnchallenged(prev);
      });
    }, msUntilExpire);

    return () => {
      if (botCheckTimer) clearTimeout(botCheckTimer);
      clearTimeout(expireTimer);
    };
  }, [screen, gameState?.phase, gameState?.pendingBluff?.stackEntryUid]);

  // Audio cue when Stack hits critical 19-20 (or limit-2..limit-1)
  useEffect(() => {
    if (screen === 'arena' && gameState && gameState.phase === 'playing') {
      if (gameState.stackTotal >= gameState.limit - 2 && gameState.stackTotal < gameState.limit) {
        sound.dangerTick();
      }
    }
  }, [screen, gameState?.stackTotal, gameState?.limit, gameState?.phase]);

  // Transition from round_banner -> summary screen when proceedFromRoundBanner changes phase
  useEffect(() => {
    if (!gameState || !profile) return;
    if (gameState.phase === 'round_summary' || gameState.phase === 'match_summary') {
      if (screen !== 'summary') {
        setScreen('summary');
        if (gameState.phase === 'match_summary') {
          const winner = gameState.roundSummaryRows[0];
          const humanPlayer = gameState.players.find((p) => p.id === profile.id);
          const gainedVault = humanPlayer ? vaultPointsOf(humanPlayer.vault) : 0;
          persistProfile({
            ...profile,
            matchesPlayed: profile.matchesPlayed + 1,
            wins: profile.wins + (winner?.playerId === profile.id ? 1 : 0),
            totalVaultPoints: profile.totalVaultPoints + gainedVault,
            exact21Hits: profile.exact21Hits + (humanPlayer?.exact21Count || 0),
          });
        }
      }
    }
  }, [gameState?.phase, screen, profile, persistProfile, gameState]);

  // Auto-decline Shield prompt if human lets 8s expire
  useEffect(() => {
    if (!gameState || gameState.phase !== 'awaiting_choice' || gameState.pendingChoice?.type !== 'shield_save') return;
    const t = setTimeout(() => {
      setGameState((prev) => (prev?.pendingChoice?.type === 'shield_save' ? resolveShieldPrompt(prev, false) : prev));
    }, 8200);
    return () => clearTimeout(t);
  }, [gameState?.phase, gameState?.pendingChoice?.type, gameState?.pendingChoice?.cardUid]);

  const humanPlayerIndex = gameState ? gameState.players.findIndex((p) => p.isHuman) : 0;

  return (
    <>
      {screen === 'entry' && (
        <EntryScreen
          onGuestPlay={handleGuestPlay}
          onEmailAuth={handleEmailAuth}
          onGoogleOAuth={handleGoogleOAuth}
          existingProfile={savedProfile}
          onResumeProfile={
            savedProfile
              ? () => {
                  setProfile(savedProfile);
                  setScreen('lobby');
                }
              : undefined
          }
        />
      )}

      {screen === 'lobby' && profile && (
        <LobbyScreen
          profile={profile}
          colorblindMode={settings.colorblindMode}
          onStartVsComputer={handleStartVsComputer}
          onCreatePrivateRoom={handleCreatePrivateRoom}
          onJoinRoomCode={(code) => joinRoomCode(code)}
          onStartQuickMatch={handleStartQuickMatch}
          onOpenRules={() => setModalTab('rules')}
          onOpenSettings={() => setModalTab('settings')}
          onOpenDeck={() => setModalTab('deck')}
          onUpgradeGuest={handleUpgradeGuest}
          onSignOut={() => {
            setProfile(null);
            setScreen('entry');
          }}
        />
      )}

      {screen === 'room' && room && profile && (
        <RoomLobbyScreen
          room={room}
          profile={profile}
          onToggleReady={() => {
            if (wsRef.current?.readyState === WebSocket.OPEN) {
              wsRef.current.send(JSON.stringify({ type: 'toggle_ready', code: room.code, playerId: profile.id }));
            } else {
              setRoom((prev) =>
                prev
                  ? {
                      ...prev,
                      seats: prev.seats.map((s) => (s.id === profile.id ? { ...s, ready: !s.ready } : s)),
                    }
                  : prev
              );
            }
          }}
          onFillBots={() => {
            if (wsRef.current?.readyState === WebSocket.OPEN) {
              wsRef.current.send(JSON.stringify({ type: 'fill_bots', code: room.code, playerId: profile.id }));
            } else {
              const botNames = ['BOT_VIPER', 'BOT_KESTREL', 'BOT_APEX', 'BOT_NULL', 'BOT_VOLT', 'BOT_CIPHER'];
              setRoom((prev) => {
                if (!prev) return prev;
                let idx = 0;
                return {
                  ...prev,
                  seats: prev.seats.map((s) => {
                    if (s.status !== 'open') return s;
                    const name = botNames[idx++ % botNames.length];
                    return {
                      ...s,
                      status: 'bot',
                      id: `bot_${prev.code}_${s.seatIndex}`,
                      callsign: name,
                      avatarId: ((s.seatIndex + 2) % 6) + 1,
                      isBot: true,
                      botDifficulty: 'tactical',
                      ready: true,
                      isHost: false,
                    };
                  }),
                };
              });
            }
          }}
          onAddSingleBot={(seatIndex) => {
            if (wsRef.current?.readyState === WebSocket.OPEN) {
              wsRef.current.send(JSON.stringify({ type: 'add_single_bot', code: room.code, playerId: profile.id, seatIndex }));
            } else {
              const botNames = ['BOT_VIPER', 'BOT_KESTREL', 'BOT_APEX', 'BOT_NULL', 'BOT_VOLT', 'BOT_CIPHER'];
              setRoom((prev) =>
                prev
                  ? {
                      ...prev,
                      seats: prev.seats.map((s) =>
                        s.seatIndex === seatIndex && s.status === 'open'
                          ? {
                              ...s,
                              status: 'bot',
                              id: `bot_${prev.code}_${s.seatIndex}`,
                              callsign: botNames[s.seatIndex % botNames.length],
                              avatarId: ((s.seatIndex + 2) % 6) + 1,
                              isBot: true,
                              botDifficulty: 'tactical',
                              ready: true,
                            }
                          : s
                      ),
                    }
                  : prev
              );
            }
          }}
          onKickSeat={(seatIndex) => {
            if (wsRef.current?.readyState === WebSocket.OPEN) {
              wsRef.current.send(JSON.stringify({ type: 'kick_seat', code: room.code, playerId: profile.id, seatIndex }));
            } else {
              setRoom((prev) =>
                prev
                  ? {
                      ...prev,
                      seats: prev.seats.map((s) =>
                        s.seatIndex === seatIndex && !s.isHost
                          ? {
                              seatIndex: s.seatIndex,
                              status: 'open',
                              id: null,
                              callsign: null,
                              avatarId: (s.seatIndex % 6) + 1,
                              isBot: false,
                              botDifficulty: 'tactical',
                              ready: false,
                              isHost: false,
                              emote: null,
                              emoteTs: 0,
                            }
                          : s
                      ),
                    }
                  : prev
              );
            }
          }}
          onUpdateSettings={(roundCount, limit) => {
            if (wsRef.current?.readyState === WebSocket.OPEN) {
              wsRef.current.send(
                JSON.stringify({ type: 'update_settings', code: room.code, playerId: profile.id, roundCount, limit })
              );
            } else {
              setRoom((prev) => (prev ? { ...prev, roundCount, limit } : prev));
            }
          }}
          onSendEmote={(text) => {
            if (wsRef.current?.readyState === WebSocket.OPEN) {
              wsRef.current.send(JSON.stringify({ type: 'emote', code: room.code, playerId: profile.id, text }));
            } else {
              setRoom((prev) =>
                prev
                  ? {
                      ...prev,
                      seats: prev.seats.map((s) =>
                        s.id === profile.id ? { ...s, emote: text, emoteTs: Date.now() } : s
                      ),
                    }
                  : prev
              );
            }
          }}
          onStartGame={() => {
            if (wsRef.current?.readyState === WebSocket.OPEN) {
              wsRef.current.send(JSON.stringify({ type: 'start_match', code: room.code, playerId: profile.id }));
            }
            launchMatchFromRoom(room, profile);
          }}
          onLeaveRoom={() => {
            wsRef.current?.close();
            wsRef.current = null;
            setRoom(null);
            setScreen('lobby');
          }}
        />
      )}

      {screen === 'arena' && gameState && (
        <ArenaScreen
          state={gameState}
          colorblindMode={settings.colorblindMode}
          gameSpeed={settings.gameSpeed}
          onToggleGameSpeed={() =>
            setSettings((prev) => ({ ...prev, gameSpeed: prev.gameSpeed === 1 ? 2 : 1 }))
          }
          onPlayFaceUp={(cardIdx) =>
            setGameState((prev) => {
              if (!prev) return prev;
              const next = playFaceUpCard(prev, humanPlayerIndex, cardIdx);
              if (next.roundBanner?.type === 'overload') sound.overload();
              else if (next.roundBanner?.type === 'exact21') sound.exact21();
              else if (next.roundBanner?.type === 'shield_save') sound.shield();
              return next;
            })
          }
          onPlayBlindBluff={(cardIdx, declaredVal) =>
            setGameState((prev) => (prev ? playBlindBluff(prev, humanPlayerIndex, cardIdx, declaredVal) : prev))
          }
          onCashOut={(entryUid) =>
            setGameState((prev) => (prev ? cashOutPlayer(prev, humanPlayerIndex, entryUid) : prev))
          }
          onCallBluff={(challengerId) =>
            setGameState((prev) => (prev ? callBluff(prev, challengerId) : prev))
          }
          onPassBluff={() =>
            setGameState((prev) => (prev ? resolveBluffUnchallenged(prev) : prev))
          }
          onChooseOverclock={(lim) =>
            setGameState((prev) => (prev ? applyOverclockChoice(prev, lim) : prev))
          }
          onChooseSteal={(targetId, deckIdx) =>
            setGameState((prev) => (prev ? applyStealChoice(prev, humanPlayerIndex, targetId, deckIdx) : prev))
          }
          onChooseEmp={(targetId) =>
            setGameState((prev) => (prev ? applyEmpChoice(prev, humanPlayerIndex, targetId) : prev))
          }
          onFinishPeek={(msg) =>
            setGameState((prev) => (prev ? finishPeekChoice(prev, msg) : prev))
          }
          onResolveShield={(activate) =>
            setGameState((prev) => (prev ? resolveShieldPrompt(prev, activate) : prev))
          }
          onProceedBluffReveal={() =>
            setGameState((prev) => (prev ? proceedFromBluffReveal(prev) : prev))
          }
          onProceedRoundBanner={() =>
            setGameState((prev) => (prev ? proceedFromRoundBanner(prev) : prev))
          }
          onOpenRules={() => setModalTab('rules')}
          onOpenSettings={() => setModalTab('settings')}
          onExitArena={() => {
            setGameState(null);
            setScreen('lobby');
          }}
        />
      )}

      {screen === 'summary' && gameState && (
        <SummaryScreen
          state={gameState}
          isMatchFinal={gameState.phase === 'match_summary'}
          onNextRound={() => {
            setGameState((prev) => {
              if (!prev) return prev;
              const winnerIdx = prev.roundWinnerId
                ? Math.max(0, prev.players.findIndex((p) => p.id === prev.roundWinnerId))
                : 0;
              return startRound(prev, prev.round + 1, winnerIdx);
            });
            setScreen('arena');
          }}
          onPlayAgain={() => {
            if (!profile || !gameState) return;
            const ops = gameState.players
              .filter((p) => !p.isHuman)
              .map((p) => ({
                id: p.id,
                callsign: p.callsign,
                avatarId: p.avatarId,
                isBot: p.isBot,
                botDifficulty: p.botDifficulty,
              }));
            setGameState(
              createInitialMatch(
                { id: profile.id, callsign: profile.callsign, avatarId: profile.avatarId },
                gameState.config,
                ops
              )
            );
            setScreen('arena');
          }}
          onSwitchMode={() => {
            setGameState(null);
            setScreen('lobby');
          }}
          onBackToLobby={() => {
            setGameState(null);
            setScreen('lobby');
          }}
        />
      )}

      <RulesSettingsModal
        open={modalTab !== null}
        initialTab={modalTab ?? 'rules'}
        onClose={() => setModalTab(null)}
        settings={settings}
        onUpdateSettings={setSettings}
      />
    </>
  );
};

export default App;
