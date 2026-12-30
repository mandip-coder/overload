export type CardColor = 'red' | 'blue' | 'green' | 'yellow' | 'glitch';
export type CardCategory = 'energy' | 'circuit' | 'glitch';

export type CircuitAction = 'reverse' | 'shield' | 'steal' | 'double_down' | 'peek';
export type GlitchAction = 'system_reset' | 'overclock' | 'emp' | 'mirror';
export type CardAction = CircuitAction | GlitchAction;

export interface CardDef {
  id: string;
  deckIndex: number;
  name: string;
  shortCode: string;
  category: CardCategory;
  color: CardColor;
  value: number; // 1-9 for Energy, 0 for Circuit/Glitch
  action?: CardAction;
  description: string;
  imagePath: string;
  shape: '▲' | '◆' | '●' | '■' | '⚡';
}

export interface StackEntry {
  uid: string;
  card: CardDef;
  playedById: string;
  playedByName: string;
  faceDown: boolean;
  declaredValue?: number;
  bluffResolved?: boolean;
  effectiveValue: number;
  effectiveAction?: CardAction;
  mirroredFromName?: string;
}

export type BotDifficulty = 'casual' | 'tactical' | 'ruthless';

export interface Player {
  id: string;
  callsign: string;
  avatarId: number;
  isBot: boolean;
  isHuman: boolean;
  botDifficulty?: BotDifficulty;
  hand: CardDef[];
  vault: CardDef[];
  totalScore: number; // Cumulative across rounds
  roundVaultPoints: number;
  exact21BonusPoints: number;
  overloadPenaltyPoints: number;
  cashedOut: boolean;
  overloaded: boolean;
  hasShieldBuff: boolean;
  empFrozenTurns: number; // >0 means cannot play circuit/glitch until end of next turn
  skipNextTurn: boolean;
  bluffsWon: number;
  bluffsCaughtCount: number;
  exact21Count: number;
  stealsCount: number;
}

export interface BluffChallengeState {
  stackEntryUid: string;
  blufferId: string;
  blufferName: string;
  declaredValue: number;
  actualCard: CardDef;
  projectedStackTotal: number;
  isBotBluff: boolean;
  expiresAt: number;
  resolved: boolean;
}

export interface BluffRevealBanner {
  id: string;
  blufferName: string;
  challengerName: string;
  declaredValue: number;
  actualCard: CardDef;
  wasLying: boolean;
  shieldBlocked?: boolean;
  summaryText: string;
}

export interface PeekRevealState {
  targetLabel: string;
  card: CardDef;
  declaredValue?: number;
  expiresAt: number;
}

export interface PendingInteractiveChoice {
  type: 'overclock' | 'steal' | 'emp' | 'peek' | 'shield_save';
  playerId: string;
  cardUid: string;
  card: CardDef;
  penaltyReason?: 'overload' | 'bluff_fail' | 'bluff_call_fail';
  penaltyContext?: {
    challengerId?: string;
    blufferId?: string;
    stackValueAfter?: number;
  };
}

export interface RoundBanner {
  type: 'overload' | 'exact21' | 'all_safe' | 'shield_save';
  title: string;
  subtitle: string;
  playerName: string;
  accent: 'red' | 'green' | 'blue' | 'yellow';
}

export interface MatchConfig {
  mode: 'vs_computer' | 'pvp_quick' | 'private';
  limit: 21 | 15;
  totalRounds: 3 | 5;
  targetScore: 50;
  botDifficulty: BotDifficulty;
  roomCode?: string;
}

export interface GameLogEntry {
  id: string;
  ts: number;
  text: string;
  tone: 'info' | 'bluff' | 'danger' | 'success' | 'glitch';
}

export interface RoundSummaryRow {
  rank: number;
  playerId: string;
  callsign: string;
  avatarId: number;
  isBot: boolean;
  vaultPoints: number;
  exact21Bonus: number;
  overloadPenalty: number;
  totalScore: number;
  mvpBadge?: string;
}

export interface GameState {
  matchId: string;
  config: MatchConfig;
  round: number;
  limit: number; // active limit (can be 15, 21, or 25 via Overclock)
  direction: 1 | -1; // 1 = clockwise, -1 = counter-clockwise
  players: Player[];
  currentPlayerIndex: number;
  playsRemainingThisTurn: number; // normally 1, 2 under Double-Down
  isDoubleDownTurn: boolean;
  pendingDoubleDown?: boolean;
  drawPile: CardDef[];
  discardPile: CardDef[];
  stack: StackEntry[];
  stackTotal: number;
  phase:
    | 'playing'
    | 'bluff_window'
    | 'awaiting_choice'
    | 'bluff_reveal'
    | 'round_banner'
    | 'round_summary'
    | 'match_summary';
  pendingBluff: BluffChallengeState | null;
  bluffReveal: BluffRevealBanner | null;
  pendingChoice: PendingInteractiveChoice | null;
  roundBanner: RoundBanner | null;
  roundWinnerId: string | null;
  roundSummaryRows: RoundSummaryRow[];
  logs: GameLogEntry[];
  turnDeadline: number;
  turnDurationMs: number;
}

export interface UserProfile {
  id: string;
  callsign: string;
  email?: string;
  isGuest: boolean;
  authProvider: 'guest' | 'email' | 'google';
  avatarId: number;
  wins: number;
  matchesPlayed: number;
  totalVaultPoints: number;
  exact21Hits: number;
  bluffsCalled: number;
}

export interface AppSettings {
  masterVolume: number; // 0-100
  sfxVolume: number; // 0-100
  colorblindMode: boolean;
  gameSpeed: 1 | 2;
}

export interface RoomSeat {
  seatIndex: number;
  status: 'open' | 'occupied' | 'bot';
  id: string | null;
  callsign: string | null;
  avatarId: number;
  isBot: boolean;
  botDifficulty?: BotDifficulty;
  ready: boolean;
  isHost: boolean;
  emote: string | null;
  emoteTs: number;
}

export interface RoomState {
  code: string;
  mode: 'private' | 'pvp_quick';
  hostId: string;
  roundCount: 3 | 5;
  limit: 21 | 15;
  status: 'lobby' | 'playing';
  seats: RoomSeat[];
}
