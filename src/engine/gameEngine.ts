import { createShuffledDeck, shuffleCards } from '../data/deck';
import type {
  BotDifficulty,
  CardDef,
  GameLogEntry,
  GameState,
  MatchConfig,
  Player,
  RoundSummaryRow,
  StackEntry,
} from '../types/game';

const BOT_CALLSIGNS = ['BOT_VIPER', 'BOT_KESTREL', 'BOT_APEX', 'BOT_NULL', 'BOT_VOLT'];

function uid(prefix = 'id'): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}_${Date.now().toString(36).slice(-4)}`;
}

function addLog(state: GameState, text: string, tone: GameLogEntry['tone'] = 'info'): GameLogEntry[] {
  const next: GameLogEntry = { id: uid('log'), ts: Date.now(), text, tone };
  return [next, ...state.logs].slice(0, 30);
}

export function vaultPointsOf(vault: CardDef[]): number {
  return vault.reduce((sum, c) => sum + c.value, 0);
}

export function createInitialMatch(
  humanPlayer: { id: string; callsign: string; avatarId: number },
  config: MatchConfig,
  customOpponents?: { id: string; callsign: string; avatarId: number; isBot: boolean; botDifficulty?: BotDifficulty }[]
): GameState {
  const opponents = customOpponents && customOpponents.length > 0
    ? customOpponents
    : Array.from({ length: 3 }, (_, idx) => ({
        id: `bot_${idx + 1}`,
        callsign: BOT_CALLSIGNS[idx % BOT_CALLSIGNS.length],
        avatarId: ((idx + 1) % 6) + 1,
        isBot: true,
        botDifficulty: config.botDifficulty,
      }));

  const players: Player[] = [
    {
      id: humanPlayer.id,
      callsign: humanPlayer.callsign,
      avatarId: humanPlayer.avatarId,
      isBot: false,
      isHuman: true,
      hand: [],
      vault: [],
      totalScore: 0,
      roundVaultPoints: 0,
      exact21BonusPoints: 0,
      overloadPenaltyPoints: 0,
      cashedOut: false,
      overloaded: false,
      hasShieldBuff: false,
      empFrozenTurns: 0,
      skipNextTurn: false,
      bluffsWon: 0,
      bluffsCaughtCount: 0,
      exact21Count: 0,
      stealsCount: 0,
    },
    ...opponents.map((op) => ({
      id: op.id,
      callsign: op.callsign,
      avatarId: op.avatarId,
      isBot: op.isBot,
      isHuman: false,
      botDifficulty: op.botDifficulty ?? config.botDifficulty,
      hand: [],
      vault: [],
      totalScore: 0,
      roundVaultPoints: 0,
      exact21BonusPoints: 0,
      overloadPenaltyPoints: 0,
      cashedOut: false,
      overloaded: false,
      hasShieldBuff: false,
      empFrozenTurns: 0,
      skipNextTurn: false,
      bluffsWon: 0,
      bluffsCaughtCount: 0,
      exact21Count: 0,
      stealsCount: 0,
    })),
  ];

  const state: GameState = {
    matchId: uid('match'),
    config,
    round: 1,
    limit: config.limit,
    direction: 1,
    players,
    currentPlayerIndex: 0,
    playsRemainingThisTurn: 1,
    isDoubleDownTurn: false,
    drawPile: [],
    discardPile: [],
    stack: [],
    stackTotal: 0,
    phase: 'playing',
    pendingBluff: null,
    bluffReveal: null,
    pendingChoice: null,
    roundBanner: null,
    roundWinnerId: null,
    roundSummaryRows: [],
    logs: [],
    turnDurationMs: 25000,
    turnDeadline: Date.now() + 25000,
  };

  return startRound(state, 1, 0);
}

export function startRound(prev: GameState, roundNum: number, startingIndex = 0): GameState {
  const deck = createShuffledDeck();
  let cursor = 0;

  const players = prev.players.map((p) => {
    const hand = deck.slice(cursor, cursor + 5);
    cursor += 5;
    return {
      ...p,
      hand,
      cashedOut: false,
      overloaded: false,
      hasShieldBuff: false,
      empFrozenTurns: 0,
      roundVaultPoints: 0,
      exact21BonusPoints: 0,
      overloadPenaltyPoints: 0,
    };
  });

  // Apply skipNextTurn if player suffered Double Overload with insufficient Vault cards
  let firstIdx = startingIndex % players.length;
  for (let tries = 0; tries < players.length; tries++) {
    const candidate = players[(firstIdx + tries) % players.length];
    if (candidate.skipNextTurn) {
      candidate.skipNextTurn = false;
      continue;
    }
    firstIdx = (firstIdx + tries) % players.length;
    break;
  }

  const next: GameState = {
    ...prev,
    round: roundNum,
    limit: prev.config.limit,
    direction: 1,
    players,
    currentPlayerIndex: firstIdx,
    playsRemainingThisTurn: 1,
    isDoubleDownTurn: false,
    drawPile: deck.slice(cursor),
    discardPile: [],
    stack: [],
    stackTotal: 0,
    phase: 'playing',
    pendingBluff: null,
    bluffReveal: null,
    pendingChoice: null,
    roundBanner: null,
    roundWinnerId: null,
    roundSummaryRows: [],
    turnDeadline: Date.now() + prev.turnDurationMs,
  };

  next.logs = addLog(next, `ROUND ${roundNum} INITIALIZED — LIMIT ${next.limit}`, 'info');
  return next;
}

function drawReplacementCard(state: GameState): { card: CardDef | null; drawPile: CardDef[]; discardPile: CardDef[] } {
  let drawPile = [...state.drawPile];
  let discardPile = [...state.discardPile];
  if (drawPile.length === 0 && discardPile.length > 0) {
    drawPile = shuffleCards(discardPile);
    discardPile = [];
  }
  if (drawPile.length === 0) {
    return { card: null, drawPile, discardPile };
  }
  const [card, ...rest] = drawPile;
  return { card, drawPile: rest, discardPile };
}

export function getActivePlayerIndices(players: Player[]): number[] {
  return players
    .map((p, idx) => (!p.cashedOut && !p.overloaded ? idx : -1))
    .filter((idx) => idx !== -1);
}

export function findNextActivePlayerIndex(
  players: Player[],
  fromIndex: number,
  direction: 1 | -1,
  consumeSkips = true
): { nextIndex: number; players: Player[]; skippedNames: string[] } {
  const n = players.length;
  const updated = players.map((p) => ({ ...p }));
  const skippedNames: string[] = [];

  for (let step = 1; step <= n * 2; step++) {
    const idx = ((fromIndex + step * direction) % n + n) % n;
    const candidate = updated[idx];
    if (candidate.cashedOut || candidate.overloaded) continue;
    if (consumeSkips && candidate.skipNextTurn) {
      candidate.skipNextTurn = false;
      skippedNames.push(candidate.callsign);
      continue;
    }
    return { nextIndex: idx, players: updated, skippedNames };
  }
  return { nextIndex: fromIndex, players: updated, skippedNames };
}

function clearEmpAtTurnEnd(players: Player[], playerIndex: number): Player[] {
  return players.map((p, idx) =>
    idx === playerIndex && p.empFrozenTurns > 0
      ? { ...p, empFrozenTurns: Math.max(0, p.empFrozenTurns - 1) }
      : p
  );
}

export function advanceTurn(state: GameState, forcedReverseIn2P = false): GameState {
  const activeCount = getActivePlayerIndices(state.players).length;
  if (activeCount === 0) {
    return finalizeRound(state, null, {
      type: 'all_safe',
      title: 'ALL OPERATIVES SAFE',
      subtitle: 'All players cashed out. Tallies locked into Vaults.',
      playerName: 'TABLE',
      accent: 'green',
    });
  }

  // If Double-Down has 1 card still remaining on current player's turn
  if (state.playsRemainingThisTurn > 1 && !state.players[state.currentPlayerIndex].cashedOut && !state.players[state.currentPlayerIndex].overloaded) {
    return {
      ...state,
      playsRemainingThisTurn: state.playsRemainingThisTurn - 1,
      turnDeadline: Date.now() + state.turnDurationMs,
    };
  }

  const playersClearedEmp = clearEmpAtTurnEnd(state.players, state.currentPlayerIndex);

  // In a 2-active-player situation, Reverse acts as Skip -> current player goes again
  if (forcedReverseIn2P && activeCount === 2) {
    return {
      ...state,
      players: playersClearedEmp,
      playsRemainingThisTurn: 1,
      isDoubleDownTurn: false,
      turnDeadline: Date.now() + state.turnDurationMs,
      logs: addLog(state, `${playersClearedEmp[state.currentPlayerIndex].callsign} plays Reverse (2P Skip) — takes another turn!`, 'info'),
    };
  }

  const { nextIndex, players: nextPlayers, skippedNames } = findNextActivePlayerIndex(
    playersClearedEmp,
    state.currentPlayerIndex,
    state.direction,
    true
  );

  let logs = state.logs;
  for (const name of skippedNames) {
    logs = [
      { id: uid('log'), ts: Date.now(), text: `${name}'s turn skipped (Double Overload penalty).`, tone: 'danger' as const },
      ...logs,
    ].slice(0, 30);
  }

  const activateDoubleDown = Boolean(state.pendingDoubleDown);
  return {
    ...state,
    players: nextPlayers,
    currentPlayerIndex: nextIndex,
    playsRemainingThisTurn: activateDoubleDown ? 2 : 1,
    isDoubleDownTurn: activateDoubleDown,
    pendingDoubleDown: false,
    logs,
    turnDeadline: Date.now() + state.turnDurationMs,
  };
}

function buildRoundSummary(state: GameState, winnerId: string | null): RoundSummaryRow[] {
  const scored = state.players.map((p) => {
    const totalVault = vaultPointsOf(p.vault);
    return {
      playerId: p.id,
      callsign: p.callsign,
      avatarId: p.avatarId,
      isBot: p.isBot,
      vaultPoints: totalVault,
      exact21Bonus: p.exact21BonusPoints,
      overloadPenalty: p.overloadPenaltyPoints,
      totalScore: totalVault,
      bluffsWon: p.bluffsWon,
      exact21Count: p.exact21Count,
      stealsCount: p.stealsCount,
      cashedOut: p.cashedOut,
      overloaded: p.overloaded,
    };
  });

  scored.sort((a, b) => b.totalScore - a.totalScore);

  return scored.map((row, idx) => {
    let mvpBadge: string | undefined;
    if (idx === 0) {
      if (row.playerId === winnerId && row.exact21Bonus > 0) mvpBadge = 'Exact-21 Sniper';
      else if (row.bluffsWon > 0) mvpBadge = 'Master Bluffer';
      else if (row.stealsCount > 0) mvpBadge = 'Vault Raider';
      else if (row.cashedOut) mvpBadge = 'Safe Vault';
      else mvpBadge = 'Arena Leader';
    } else if (row.bluffsWon >= 2) {
      mvpBadge = 'Phantom Bluffer';
    } else if (row.stealsCount >= 1) {
      mvpBadge = 'Circuit Thief';
    }
    return {
      rank: idx + 1,
      playerId: row.playerId,
      callsign: row.callsign,
      avatarId: row.avatarId,
      isBot: row.isBot,
      vaultPoints: row.vaultPoints,
      exact21Bonus: row.exact21Bonus,
      overloadPenalty: row.overloadPenalty,
      totalScore: row.totalScore,
      mvpBadge,
    };
  });
}

export function finalizeRound(
  state: GameState,
  winnerId: string | null,
  banner: GameState['roundBanner']
): GameState {
  const players = state.players.map((p) => ({
    ...p,
    totalScore: vaultPointsOf(p.vault),
  }));
  const rows = buildRoundSummary({ ...state, players }, winnerId);

  return {
    ...state,
    players,
    phase: banner ? 'round_banner' : 'round_summary',
    roundBanner: banner,
    roundWinnerId: winnerId ?? (rows[0]?.playerId || null),
    roundSummaryRows: rows,
    pendingBluff: null,
    pendingChoice: null,
  };
}

export function proceedFromRoundBanner(state: GameState): GameState {
  const anyReached50 = state.players.some((p) => p.totalScore >= state.config.targetScore);
  const isFinalRound = state.round >= state.config.totalRounds || anyReached50;
  return {
    ...state,
    roundBanner: null,
    phase: isFinalRound ? 'match_summary' : 'round_summary',
  };
}

function removeHighestVaultCards(player: Player, count: number): { updatedPlayer: Player; removed: CardDef[] } {
  if (player.vault.length === 0 || count <= 0) {
    return { updatedPlayer: player, removed: [] };
  }
  const sorted = [...player.vault].sort((a, b) => b.value - a.value);
  const removed = sorted.slice(0, count);
  const removedIds = new Set(removed.map((_, idx) => idx));
  // Remove exact occurrences from sorted
  const kept: CardDef[] = [];
  sorted.forEach((c, idx) => {
    if (!removedIds.has(idx)) kept.push(c);
  });
  const penaltyPts = removed.reduce((s, c) => s + c.value, 0);
  return {
    updatedPlayer: {
      ...player,
      vault: kept,
      overloadPenaltyPoints: player.overloadPenaltyPoints + penaltyPts,
      totalScore: vaultPointsOf(kept),
    },
    removed,
  };
}

function triggerOverloadPenalty(
  state: GameState,
  playerIndex: number,
  playedCard?: CardDef
): GameState {
  const player = state.players[playerIndex];
  const canUseHandShield =
    player.empFrozenTurns === 0 && player.hand.some((c) => c.action === 'shield');

  // Check active Shield buff first
  if (player.hasShieldBuff) {
    const players = state.players.map((p, idx) =>
      idx === playerIndex ? { ...p, hasShieldBuff: false } : p
    );
    return finalizeRound(
      {
        ...state,
        players,
        logs: addLog(state, `${player.callsign}'s active SHIELD absorbed the OVERLOAD! Round ends safely.`, 'success'),
      },
      null,
      {
        type: 'shield_save',
        title: 'SHIELD ACTIVATED!',
        subtitle: `${player.callsign}'s Shield blocked the Overload penalty and stabilized the Stack.`,
        playerName: player.callsign,
        accent: 'blue',
      }
    );
  }

  // If human holds a Shield in hand, prompt out-of-turn activation
  if (player.isHuman && canUseHandShield) {
    const shieldCard = player.hand.find((c) => c.action === 'shield')!;
    return {
      ...state,
      phase: 'awaiting_choice',
      pendingChoice: {
        type: 'shield_save',
        playerId: player.id,
        cardUid: shieldCard.id,
        card: shieldCard,
        penaltyReason: 'overload',
      },
      logs: addLog(state, `OVERLOAD IMMINENT! Activate SHIELD to block penalty?`, 'danger'),
    };
  }

  // Bot automatically uses Shield in hand if not EMP-frozen
  if (player.isBot && canUseHandShield) {
    const shieldIdx = player.hand.findIndex((c) => c.action === 'shield');
    const shieldCard = player.hand[shieldIdx];
    const newHand = player.hand.filter((_, i) => i !== shieldIdx);
    const players = state.players.map((p, idx) =>
      idx === playerIndex ? { ...p, hand: newHand } : p
    );
    return finalizeRound(
      {
        ...state,
        players,
        discardPile: [...state.discardPile, shieldCard],
        logs: addLog(state, `${player.callsign} flashed SHIELD out-of-turn — Overload blocked!`, 'success'),
      },
      null,
      {
        type: 'shield_save',
        title: 'SHIELD BLOCKED OVERLOAD!',
        subtitle: `${player.callsign} deployed ${shieldCard.name} out-of-turn to end the round safely.`,
        playerName: player.callsign,
        accent: 'blue',
      }
    );
  }

  return applyUnblockedOverload(state, playerIndex, playedCard);
}

export function applyUnblockedOverload(state: GameState, playerIndex: number, _playedCard?: CardDef): GameState {
  const bustedPlayer = state.players[playerIndex];
  const { updatedPlayer, removed } = removeHighestVaultCards(bustedPlayer, 1);

  // Remaining active players who haven't cashed out or overloaded get 1 random Energy card from Stack (max value 5)
  let remainingStack = [...state.stack];
  const updatedPlayers = state.players.map((p, idx) => {
    if (idx === playerIndex) {
      return { ...updatedPlayer, overloaded: true, roundVaultPoints: 0 };
    }
    if (!p.cashedOut && !p.overloaded) {
      const eligible = remainingStack.filter((e) => e.card.category === 'energy' && e.card.value <= 5);
      if (eligible.length > 0) {
        const pick = eligible[Math.floor(Math.random() * eligible.length)];
        remainingStack = remainingStack.filter((e) => e.uid !== pick.uid);
        const nextVault = [...p.vault, pick.card];
        return {
          ...p,
          vault: nextVault,
          roundVaultPoints: p.roundVaultPoints + pick.card.value,
          totalScore: vaultPointsOf(nextVault),
        };
      }
    }
    return p;
  });

  const lostDesc = removed.length > 0 ? `Lost ${removed[0].name} (-${removed[0].value} PTS)` : 'Vault empty (0 PTS lost)';

  return finalizeRound(
    {
      ...state,
      players: updatedPlayers,
      stack: remainingStack,
      logs: addLog(state, `OVERLOAD! ${bustedPlayer.callsign} busted past ${state.limit}! (${lostDesc})`, 'danger'),
    },
    null,
    {
      type: 'overload',
      title: 'SYSTEM OVERLOAD!',
      subtitle: `${bustedPlayer.callsign} pushed the Stack past ${state.limit}. ${lostDesc}. Active survivors salvage up to 5 PTS.`,
      playerName: bustedPlayer.callsign,
      accent: 'red',
    }
  );
}

function triggerExactLimitJackpot(state: GameState, playerIndex: number, justPlayed: CardDef): GameState {
  const winner = state.players[playerIndex];
  let availableEnergy = state.stack
    .filter((e) => e.card.category === 'energy' && e.card.deckIndex !== justPlayed.deckIndex)
    .sort((a, b) => b.card.value - a.card.value);

  const gainedCards: CardDef[] = [];
  if (justPlayed.category === 'energy') {
    gainedCards.push(justPlayed);
  } else if (availableEnergy.length > 0) {
    gainedCards.push(availableEnergy[0].card);
    availableEnergy = availableEnergy.slice(1);
  }

  let bonusCard: CardDef | null = null;
  if (availableEnergy.length > 0) {
    bonusCard = availableEnergy[0].card;
    gainedCards.push(bonusCard);
  }

  const gainedPts = gainedCards.reduce((s, c) => s + c.value, 0);
  const bonusPts = bonusCard ? bonusCard.value : justPlayed.value;

  const updatedPlayers = state.players.map((p, idx) => {
    if (idx !== playerIndex) return p;
    const nextVault = [...p.vault, ...gainedCards];
    return {
      ...p,
      vault: nextVault,
      roundVaultPoints: p.roundVaultPoints + gainedPts,
      exact21BonusPoints: p.exact21BonusPoints + bonusPts,
      exact21Count: p.exact21Count + 1,
      totalScore: vaultPointsOf(nextVault),
    };
  });

  return finalizeRound(
    {
      ...state,
      players: updatedPlayers,
      logs: addLog(state, `EXACT ${state.limit} JACKPOT! ${winner.callsign} takes +${gainedPts} PTS into Vault!`, 'success'),
    },
    winner.id,
    {
      type: 'exact21',
      title: `EXACT ${state.limit} JACKPOT!`,
      subtitle: `${winner.callsign} hit the limit cleanly and secured +${gainedPts} Vault Points!`,
      playerName: winner.callsign,
      accent: 'green',
    }
  );
}

export function playFaceUpCard(state: GameState, playerIndex: number, cardIndex: number): GameState {
  if (state.phase !== 'playing' || playerIndex !== state.currentPlayerIndex) return state;
  const player = state.players[playerIndex];
  const card = player.hand[cardIndex];
  if (!card) return state;

  // Enforce EMP lock on Circuit / Glitch cards
  if (player.empFrozenTurns > 0 && (card.category === 'circuit' || card.category === 'glitch')) {
    return {
      ...state,
      logs: addLog(state, `${player.callsign} is EMP-FROZEN and cannot play ${card.name}!`, 'danger'),
    };
  }

  // Remove played card & draw replacement
  const remainingHand = player.hand.filter((_, i) => i !== cardIndex);
  const { card: drawn, drawPile, discardPile } = drawReplacementCard(state);
  const nextHand = drawn ? [...remainingHand, drawn] : remainingHand;

  const playersAfterDraw = state.players.map((p, idx) =>
    idx === playerIndex ? { ...p, hand: nextHand } : p
  );

  let nextState: GameState = {
    ...state,
    players: playersAfterDraw,
    drawPile,
    discardPile,
  };

  // ENERGY CARD
  if (card.category === 'energy') {
    const newTotal = nextState.stackTotal + card.value;
    const entry: StackEntry = {
      uid: uid('stk'),
      card,
      playedById: player.id,
      playedByName: player.callsign,
      faceDown: false,
      effectiveValue: card.value,
    };
    nextState = {
      ...nextState,
      stack: [...nextState.stack, entry],
      stackTotal: newTotal,
      logs: addLog(nextState, `${player.callsign} played ${card.name} (+${card.value}) -> Stack ${newTotal}/${nextState.limit}`, 'info'),
    };

    if (newTotal === nextState.limit) {
      return triggerExactLimitJackpot(nextState, playerIndex, card);
    }
    if (newTotal > nextState.limit) {
      return triggerOverloadPenalty(nextState, playerIndex, card);
    }
    return advanceTurn(nextState);
  }

  // CIRCUIT OR GLITCH CARD
  return resolveActionCard(nextState, playerIndex, card);
}

function resolveActionCard(
  state: GameState,
  playerIndex: number,
  card: CardDef,
  overrideAction?: CardDef['action'],
  mirroredFrom?: StackEntry
): GameState {
  const player = state.players[playerIndex];
  const action = overrideAction ?? card.action;

  const entry: StackEntry = {
    uid: uid('stk'),
    card,
    playedById: player.id,
    playedByName: player.callsign,
    faceDown: false,
    effectiveValue: 0,
    effectiveAction: action,
    mirroredFromName: mirroredFrom?.card.name,
  };

  let nextState: GameState = {
    ...state,
    stack: [...state.stack, entry],
  };

  if (action === 'reverse') {
    const newDir: 1 | -1 = nextState.direction === 1 ? -1 : 1;
    nextState = {
      ...nextState,
      direction: newDir,
      logs: addLog(nextState, `${player.callsign} played REVERSE — direction flipped ${newDir === 1 ? 'CLOCKWISE ↻' : 'COUNTER-CLOCKWISE ↺'}!`, 'info'),
    };
    return advanceTurn(nextState, true);
  }

  if (action === 'shield') {
    const updatedPlayers = nextState.players.map((p, idx) =>
      idx === playerIndex ? { ...p, hasShieldBuff: true } : p
    );
    nextState = {
      ...nextState,
      players: updatedPlayers,
      logs: addLog(nextState, `${player.callsign} armed SHIELD 🛡 (next Overload / Bluff penalty blocked).`, 'success'),
    };
    return advanceTurn(nextState);
  }

  if (action === 'double_down') {
    return advanceTurn({
      ...nextState,
      pendingDoubleDown: true,
      logs: addLog(nextState, `${player.callsign} unleashed DOUBLE-DOWN 2x! Next operative must play 2 cards.`, 'bluff'),
    });
  }

  if (action === 'system_reset') {
    const clearedToDiscard = [...nextState.discardPile, ...nextState.stack.map((e) => e.card)];
    nextState = {
      ...nextState,
      stack: [],
      stackTotal: 0,
      discardPile: clearedToDiscard,
      logs: addLog(nextState, `GLITCH // SYSTEM RESET! ${player.callsign} purged the Stack back to 0!`, 'glitch'),
    };
    return advanceTurn(nextState);
  }

  if (action === 'overclock') {
    if (player.isHuman) {
      return {
        ...nextState,
        phase: 'awaiting_choice',
        pendingChoice: {
          type: 'overclock',
          playerId: player.id,
          cardUid: entry.uid,
          card,
        },
        logs: addLog(nextState, `${player.callsign} triggered OVERCLOCK — choosing limit 15 or 25...`, 'glitch'),
      };
    }
    // Bot chooses 15 if stackTotal <= 13 and ahead, else 25
    const chosenLimit: 15 | 25 = nextState.stackTotal >= 14 ? 25 : Math.random() < 0.55 ? 25 : 15;
    return applyOverclockChoice(nextState, chosenLimit, playerIndex);
  }

  if (action === 'steal') {
    const targetsWithVault = nextState.players.filter((p) => p.id !== player.id && p.vault.length > 0);
    if (targetsWithVault.length === 0) {
      return advanceTurn({
        ...nextState,
        logs: addLog(nextState, `${player.callsign} played STEAL, but all enemy Vaults are empty!`, 'info'),
      });
    }
    if (player.isHuman) {
      return {
        ...nextState,
        phase: 'awaiting_choice',
        pendingChoice: {
          type: 'steal',
          playerId: player.id,
          cardUid: entry.uid,
          card,
        },
        logs: addLog(nextState, `${player.callsign} initiated STEAL — pick an opponent's Vault card.`, 'info'),
      };
    }
    // Bot steals highest card from richest opponent
    const richest = [...targetsWithVault].sort((a, b) => vaultPointsOf(b.vault) - vaultPointsOf(a.vault))[0];
    const bestCard = [...richest.vault].sort((a, b) => b.value - a.value)[0];
    return applyStealChoice(nextState, playerIndex, richest.id, bestCard.deckIndex);
  }

  if (action === 'emp') {
    const activeTargets = nextState.players.filter((p) => p.id !== player.id && !p.cashedOut && !p.overloaded);
    if (activeTargets.length === 0) {
      return advanceTurn(nextState);
    }
    if (player.isHuman) {
      return {
        ...nextState,
        phase: 'awaiting_choice',
        pendingChoice: {
          type: 'emp',
          playerId: player.id,
          cardUid: entry.uid,
          card,
        },
        logs: addLog(nextState, `${player.callsign} primed EMP — select an opponent to freeze!`, 'glitch'),
      };
    }
    const target = [...activeTargets].sort((a, b) => b.hand.length - a.hand.length)[0];
    return applyEmpChoice(nextState, playerIndex, target.id);
  }

  if (action === 'peek') {
    const faceDownBluffs = nextState.stack.filter((e) => e.faceDown);
    const activeOpponents = nextState.players.filter((p) => p.id !== player.id && p.hand.length > 0);
    if (faceDownBluffs.length === 0 && activeOpponents.length === 0) {
      return advanceTurn(nextState);
    }
    if (player.isHuman) {
      return {
        ...nextState,
        phase: 'awaiting_choice',
        pendingChoice: {
          type: 'peek',
          playerId: player.id,
          cardUid: entry.uid,
          card,
        },
        logs: addLog(nextState, `${player.callsign} launched PEEK — select a Bluff card or opponent hand to scan.`, 'info'),
      };
    }
    return advanceTurn({
      ...nextState,
      logs: addLog(nextState, `${player.callsign} scanned hidden intel with PEEK.`, 'info'),
    });
  }

  if (action === 'mirror') {
    // Look at the card immediately before Mirror on the Stack
    const prevEntry = state.stack[state.stack.length - 1];
    if (!prevEntry) {
      return advanceTurn({
        ...nextState,
        logs: addLog(nextState, `${player.callsign} played MIRROR on an empty Stack (0 effect).`, 'glitch'),
      });
    }
    if (prevEntry.card.category === 'energy') {
      const mirroredVal = prevEntry.faceDown ? (prevEntry.declaredValue ?? prevEntry.card.value) : prevEntry.card.value;
      const newTotal = state.stackTotal + mirroredVal;
      const mirroredEntry: StackEntry = {
        uid: uid('stk'),
        card,
        playedById: player.id,
        playedByName: player.callsign,
        faceDown: false,
        effectiveValue: mirroredVal,
        mirroredFromName: prevEntry.faceDown ? `Claimed ${mirroredVal}` : prevEntry.card.name,
      };
      const withMirror: GameState = {
        ...state,
        stack: [...state.stack, mirroredEntry],
        stackTotal: newTotal,
        logs: addLog(
          state,
          `GLITCH // MIRROR! ${player.callsign} duplicated +${mirroredVal} -> Stack ${newTotal}/${state.limit}`,
          'glitch'
        ),
      };
      if (newTotal === withMirror.limit) {
        return triggerExactLimitJackpot(withMirror, playerIndex, prevEntry.card);
      }
      if (newTotal > withMirror.limit) {
        return triggerOverloadPenalty(withMirror, playerIndex, card);
      }
      return advanceTurn(withMirror);
    }

    // Mirror an action card (avoid infinite Mirror-Mirror loop)
    const targetAction = prevEntry.effectiveAction ?? prevEntry.card.action;
    if (targetAction && targetAction !== 'mirror') {
      return resolveActionCard(
        {
          ...state,
          logs: addLog(state, `GLITCH // MIRROR! ${player.callsign} duplicated ${prevEntry.card.name}!`, 'glitch'),
        },
        playerIndex,
        card,
        targetAction,
        prevEntry
      );
    }

    return advanceTurn({
      ...nextState,
      logs: addLog(nextState, `${player.callsign} played MIRROR.`, 'glitch'),
    });
  }

  return advanceTurn(nextState);
}

export function applyOverclockChoice(state: GameState, chosenLimit: 15 | 25, actorIndex?: number): GameState {
  const idx = actorIndex ?? state.currentPlayerIndex;
  const actor = state.players[idx];
  const next: GameState = {
    ...state,
    limit: chosenLimit,
    phase: 'playing',
    pendingChoice: null,
    logs: addLog(state, `GLITCH // OVERCLOCK! ${actor.callsign} locked Overload Limit to ${chosenLimit}!`, 'glitch'),
  };

  if (next.stackTotal === chosenLimit) {
    return triggerExactLimitJackpot(next, idx, next.stack[next.stack.length - 1]?.card || actor.hand[0]);
  }
  if (next.stackTotal > chosenLimit) {
    return triggerOverloadPenalty(next, idx);
  }
  return advanceTurn(next);
}

export function applyStealChoice(state: GameState, actorIndex: number, targetPlayerId: string, cardDeckIndex: number): GameState {
  const actor = state.players[actorIndex];
  const target = state.players.find((p) => p.id === targetPlayerId);
  if (!target) return advanceTurn({ ...state, phase: 'playing', pendingChoice: null });

  const stolenIdx = target.vault.findIndex((c) => c.deckIndex === cardDeckIndex);
  if (stolenIdx === -1) return advanceTurn({ ...state, phase: 'playing', pendingChoice: null });

  const stolenCard = target.vault[stolenIdx];
  const updatedPlayers = state.players.map((p, idx) => {
    if (p.id === targetPlayerId) {
      const nextVault = p.vault.filter((_, i) => i !== stolenIdx);
      return { ...p, vault: nextVault, totalScore: vaultPointsOf(nextVault) };
    }
    if (idx === actorIndex) {
      const nextVault = [...p.vault, stolenCard];
      return {
        ...p,
        vault: nextVault,
        roundVaultPoints: p.roundVaultPoints + stolenCard.value,
        stealsCount: p.stealsCount + 1,
        totalScore: vaultPointsOf(nextVault),
      };
    }
    return p;
  });

  return advanceTurn({
    ...state,
    players: updatedPlayers,
    phase: 'playing',
    pendingChoice: null,
    logs: addLog(state, `${actor.callsign} STOLE ${stolenCard.name} (+${stolenCard.value}) from ${target.callsign}'s Vault!`, 'bluff'),
  });
}

export function applyEmpChoice(state: GameState, actorIndex: number, targetPlayerId: string): GameState {
  const actor = state.players[actorIndex];
  const target = state.players.find((p) => p.id === targetPlayerId);
  const updatedPlayers = state.players.map((p) =>
    p.id === targetPlayerId ? { ...p, empFrozenTurns: 1 } : p
  );

  return advanceTurn({
    ...state,
    players: updatedPlayers,
    phase: 'playing',
    pendingChoice: null,
    logs: addLog(state, `GLITCH // EMP! ${actor.callsign} froze ${target?.callsign ?? 'target'}'s Circuit & Glitch modules!`, 'glitch'),
  });
}

export function finishPeekChoice(state: GameState, message: string): GameState {
  return advanceTurn({
    ...state,
    phase: 'playing',
    pendingChoice: null,
    logs: addLog(state, message, 'info'),
  });
}

export function playBlindBluff(state: GameState, playerIndex: number, cardIndex: number, declaredValue: number): GameState {
  if (state.phase !== 'playing' || playerIndex !== state.currentPlayerIndex) return state;
  const player = state.players[playerIndex];
  const card = player.hand[cardIndex];
  if (!card || card.category !== 'energy') return state;

  const remainingHand = player.hand.filter((_, i) => i !== cardIndex);
  const { card: drawn, drawPile, discardPile } = drawReplacementCard(state);
  const nextHand = drawn ? [...remainingHand, drawn] : remainingHand;

  const playersAfterDraw = state.players.map((p, idx) =>
    idx === playerIndex ? { ...p, hand: nextHand } : p
  );

  const entryUid = uid('stk');
  const entry: StackEntry = {
    uid: entryUid,
    card,
    playedById: player.id,
    playedByName: player.callsign,
    faceDown: true,
    declaredValue,
    bluffResolved: false,
    effectiveValue: declaredValue,
  };

  const projectedStackTotal = state.stackTotal + declaredValue;
  const isBotBluff = player.isBot;

  const nextState: GameState = {
    ...state,
    players: playersAfterDraw,
    drawPile,
    discardPile,
    stack: [...state.stack, entry],
    stackTotal: projectedStackTotal,
    phase: 'bluff_window',
    pendingBluff: {
      stackEntryUid: entryUid,
      blufferId: player.id,
      blufferName: player.callsign,
      declaredValue,
      actualCard: card,
      projectedStackTotal,
      isBotBluff,
      expiresAt: Date.now() + 6500,
      resolved: false,
    },
    logs: addLog(
      state,
      `${player.callsign} played FACE-DOWN (BLIND BLUFF) and declared +${declaredValue} -> Projected ${projectedStackTotal}/${state.limit}`,
      'bluff'
    ),
  };

  return nextState;
}

export function resolveBluffUnchallenged(state: GameState): GameState {
  if (state.phase !== 'bluff_window' || !state.pendingBluff) return state;
  const bluff = state.pendingBluff;
  const blufferIdx = state.players.findIndex((p) => p.id === bluff.blufferId);

  const updatedStack = state.stack.map((e) =>
    e.uid === bluff.stackEntryUid ? { ...e, bluffResolved: true } : e
  );

  const wasActuallyLying = bluff.actualCard.value !== bluff.declaredValue;
  const updatedPlayers = state.players.map((p, idx) =>
    idx === blufferIdx && wasActuallyLying ? { ...p, bluffsWon: p.bluffsWon + 1 } : p
  );

  let next: GameState = {
    ...state,
    players: updatedPlayers,
    stack: updatedStack,
    phase: 'playing',
    pendingBluff: null,
    logs: addLog(state, `${bluff.blufferName}'s declared +${bluff.declaredValue} passed unchallenged.`, 'info'),
  };

  if (next.stackTotal === next.limit) {
    return triggerExactLimitJackpot(next, blufferIdx, bluff.actualCard);
  }
  if (next.stackTotal > next.limit) {
    return triggerOverloadPenalty(next, blufferIdx, bluff.actualCard);
  }
  return advanceTurn(next);
}

export function callBluff(state: GameState, challengerId: string): GameState {
  if (state.phase !== 'bluff_window' || !state.pendingBluff) return state;
  const bluff = state.pendingBluff;
  if (challengerId === bluff.blufferId) return state;

  const blufferIdx = state.players.findIndex((p) => p.id === bluff.blufferId);
  const challengerIdx = state.players.findIndex((p) => p.id === challengerId);
  if (blufferIdx === -1 || challengerIdx === -1) return state;

  const bluffer = state.players[blufferIdx];
  const challenger = state.players[challengerIdx];
  const wasLying = bluff.actualCard.value !== bluff.declaredValue;

  if (wasLying) {
    // Check if bluffer has active Shield buff or human/bot Shield in hand
    const canShield =
      bluffer.empFrozenTurns === 0 && (bluffer.hasShieldBuff || bluffer.hand.some((c) => c.action === 'shield'));

    if (bluffer.hasShieldBuff) {
      const players = state.players.map((p, idx) =>
        idx === blufferIdx ? { ...p, hasShieldBuff: false, bluffsCaughtCount: p.bluffsCaughtCount + 1 } : p
      );
      const revertedStack = state.stack.filter((e) => e.uid !== bluff.stackEntryUid);
      return {
        ...state,
        players,
        stack: revertedStack,
        stackTotal: Math.max(0, state.stackTotal - bluff.declaredValue),
        discardPile: [...state.discardPile, bluff.actualCard],
        phase: 'bluff_reveal',
        pendingBluff: null,
        bluffReveal: {
          id: uid('rev'),
          blufferName: bluffer.callsign,
          challengerName: challenger.callsign,
          declaredValue: bluff.declaredValue,
          actualCard: bluff.actualCard,
          wasLying: true,
          shieldBlocked: true,
          summaryText: `${bluffer.callsign} was CAUGHT LYING (claimed ${bluff.declaredValue}, actual ${bluff.actualCard.value}), but active SHIELD blocked the Double Overload!`,
        },
        logs: addLog(state, `BLUFF CAUGHT on ${bluffer.callsign} — SHIELD absorbed Double Overload!`, 'bluff'),
      };
    }

    if (bluffer.isHuman && canShield) {
      const shieldCard = bluffer.hand.find((c) => c.action === 'shield')!;
      return {
        ...state,
        phase: 'awaiting_choice',
        pendingChoice: {
          type: 'shield_save',
          playerId: bluffer.id,
          cardUid: shieldCard.id,
          card: shieldCard,
          penaltyReason: 'bluff_fail',
          penaltyContext: { challengerId },
        },
      };
    }

    return applyBluffCaughtPenalty(state, blufferIdx, challengerIdx, bluff);
  } else {
    // Telling the truth! Challenger suffers Overload Penalty (1 Vault card lost) unless Shield blocks
    if (challenger.hasShieldBuff) {
      const players = state.players.map((p, idx) =>
        idx === challengerIdx ? { ...p, hasShieldBuff: false } : p
      );
      const revealedStack = state.stack.map((e) =>
        e.uid === bluff.stackEntryUid ? { ...e, faceDown: false, bluffResolved: true } : e
      );
      return {
        ...state,
        players,
        stack: revealedStack,
        phase: 'bluff_reveal',
        pendingBluff: null,
        bluffReveal: {
          id: uid('rev'),
          blufferName: bluffer.callsign,
          challengerName: challenger.callsign,
          declaredValue: bluff.declaredValue,
          actualCard: bluff.actualCard,
          wasLying: false,
          shieldBlocked: true,
          summaryText: `TRUTH CONFIRMED (${bluff.actualCard.name})! ${challenger.callsign}'s SHIELD blocked the false-call penalty.`,
        },
        logs: addLog(state, `TRUTH CONFIRMED! ${challenger.callsign}'s Shield absorbed the penalty.`, 'success'),
      };
    }

    if (challenger.isHuman && challenger.empFrozenTurns === 0 && challenger.hand.some((c) => c.action === 'shield')) {
      const shieldCard = challenger.hand.find((c) => c.action === 'shield')!;
      return {
        ...state,
        phase: 'awaiting_choice',
        pendingChoice: {
          type: 'shield_save',
          playerId: challenger.id,
          cardUid: shieldCard.id,
          card: shieldCard,
          penaltyReason: 'bluff_call_fail',
          penaltyContext: { blufferId: bluffer.id },
        },
      };
    }

    return applyTruthConfirmedPenalty(state, blufferIdx, challengerIdx, bluff);
  }
}

function applyBluffCaughtPenalty(
  state: GameState,
  blufferIdx: number,
  challengerIdx: number,
  bluff: NonNullable<GameState['pendingBluff']>
): GameState {
  const bluffer = state.players[blufferIdx];
  const challenger = state.players[challengerIdx];

  // Double Overload: lose 2 Vault cards, or if <2 Vault cards, skip next turn
  const { updatedPlayer: afterVaultLoss, removed } = removeHighestVaultCards(bluffer, 2);
  const needsSkip = removed.length < 2;

  // Challenger steals 1 card from Stack (highest energy <=9) or from bluffer's hand
  let nextStack = state.stack.filter((e) => e.uid !== bluff.stackEntryUid);
  let stolenCard: CardDef | null = null;
  const stackEnergy = nextStack.filter((e) => e.card.category === 'energy').sort((a, b) => b.card.value - a.card.value);

  let updatedBlufferHand = [...afterVaultLoss.hand];
  if (stackEnergy.length > 0) {
    stolenCard = stackEnergy[0].card;
    nextStack = nextStack.filter((e) => e.uid !== stackEnergy[0].uid);
  } else if (updatedBlufferHand.length > 0) {
    const pickIdx = Math.floor(Math.random() * updatedBlufferHand.length);
    stolenCard = updatedBlufferHand[pickIdx];
    updatedBlufferHand = updatedBlufferHand.filter((_, i) => i !== pickIdx);
  }

  const players = state.players.map((p, idx) => {
    if (idx === blufferIdx) {
      return {
        ...afterVaultLoss,
        hand: updatedBlufferHand,
        skipNextTurn: needsSkip ? true : afterVaultLoss.skipNextTurn,
        bluffsCaughtCount: p.bluffsCaughtCount + 1,
      };
    }
    if (idx === challengerIdx && stolenCard) {
      const nextVault = stolenCard.category === 'energy' ? [...p.vault, stolenCard] : p.vault;
      const nextHand = stolenCard.category === 'energy' ? p.hand : [...p.hand, stolenCard];
      return {
        ...p,
        vault: nextVault,
        hand: nextHand,
        roundVaultPoints: p.roundVaultPoints + (stolenCard.category === 'energy' ? stolenCard.value : 0),
        stealsCount: p.stealsCount + 1,
        totalScore: vaultPointsOf(nextVault),
      };
    }
    return p;
  });

  const revertedStackTotal = Math.max(0, state.stackTotal - bluff.declaredValue);
  const stealText = stolenCard ? `${challenger.callsign} stole ${stolenCard.name}` : 'no stealable card';
  const penaltyText = removed.length > 0 ? `lost ${removed.length} Vault card(s)` : 'skips next turn';

  return {
    ...state,
    players,
    stack: nextStack,
    stackTotal: revertedStackTotal,
    discardPile: [...state.discardPile, bluff.actualCard],
    phase: 'bluff_reveal',
    pendingBluff: null,
    bluffReveal: {
      id: uid('rev'),
      blufferName: bluffer.callsign,
      challengerName: challenger.callsign,
      declaredValue: bluff.declaredValue,
      actualCard: bluff.actualCard,
      wasLying: true,
      summaryText: `${bluffer.callsign} claimed ${bluff.declaredValue} with ${bluff.actualCard.name}! Double Overload (${penaltyText}) & ${stealText}.`,
    },
    logs: addLog(state, `BLUFF CAUGHT! ${bluffer.callsign} lied (${bluff.actualCard.value} vs ${bluff.declaredValue})!`, 'danger'),
  };
}

function applyTruthConfirmedPenalty(
  state: GameState,
  blufferIdx: number,
  challengerIdx: number,
  bluff: NonNullable<GameState['pendingBluff']>
): GameState {
  const bluffer = state.players[blufferIdx];
  const challenger = state.players[challengerIdx];
  const { updatedPlayer: penalizedChallenger, removed } = removeHighestVaultCards(challenger, 1);

  const revealedStack = state.stack.map((e) =>
    e.uid === bluff.stackEntryUid ? { ...e, faceDown: false, bluffResolved: true } : e
  );

  const players = state.players.map((p, idx) => {
    if (idx === challengerIdx) return penalizedChallenger;
    if (idx === blufferIdx) return { ...p, bluffsWon: p.bluffsWon + 1 };
    return p;
  });

  const lossMsg = removed.length > 0 ? `lost ${removed[0].name} (-${removed[0].value} PTS)` : 'had an empty Vault';

  return {
    ...state,
    players,
    stack: revealedStack,
    phase: 'bluff_reveal',
    pendingBluff: null,
    bluffReveal: {
      id: uid('rev'),
      blufferName: bluffer.callsign,
      challengerName: challenger.callsign,
      declaredValue: bluff.declaredValue,
      actualCard: bluff.actualCard,
      wasLying: false,
      summaryText: `${bluffer.callsign} told the TRUTH (${bluff.actualCard.name})! Challenger ${challenger.callsign} ${lossMsg}.`,
    },
    logs: addLog(state, `TRUTH CONFIRMED! ${challenger.callsign} penalized (${lossMsg}).`, 'success'),
  };
}

export function proceedFromBluffReveal(state: GameState): GameState {
  if (state.phase !== 'bluff_reveal' || !state.bluffReveal) return state;
  const rev = state.bluffReveal;
  const blufferIdx = state.players.findIndex((p) => p.callsign === rev.blufferName);

  const cleanState: GameState = {
    ...state,
    bluffReveal: null,
    phase: 'playing',
  };

  if (!rev.wasLying) {
    if (cleanState.stackTotal === cleanState.limit && blufferIdx !== -1) {
      return triggerExactLimitJackpot(cleanState, blufferIdx, rev.actualCard);
    }
    if (cleanState.stackTotal > cleanState.limit && blufferIdx !== -1) {
      return triggerOverloadPenalty(cleanState, blufferIdx, rev.actualCard);
    }
  }

  return advanceTurn(cleanState);
}

export function resolveShieldPrompt(state: GameState, activate: boolean): GameState {
  if (state.phase !== 'awaiting_choice' || state.pendingChoice?.type !== 'shield_save') return state;
  const choice = state.pendingChoice;
  const playerIdx = state.players.findIndex((p) => p.id === choice.playerId);
  if (playerIdx === -1) return state;

  if (activate) {
    const player = state.players[playerIdx];
    const shieldIdx = player.hand.findIndex((c) => c.action === 'shield');
    const shieldCard = shieldIdx !== -1 ? player.hand[shieldIdx] : choice.card;
    const nextHand = shieldIdx !== -1 ? player.hand.filter((_, i) => i !== shieldIdx) : player.hand;
    const players = state.players.map((p, idx) =>
      idx === playerIdx ? { ...p, hand: nextHand } : p
    );

    if (choice.penaltyReason === 'overload') {
      return finalizeRound(
        {
          ...state,
          players,
          discardPile: [...state.discardPile, shieldCard],
          pendingChoice: null,
          logs: addLog(state, `${player.callsign} activated SHIELD out-of-turn! Overload blocked.`, 'success'),
        },
        null,
        {
          type: 'shield_save',
          title: 'SHIELD ACTIVATED!',
          subtitle: `${player.callsign} blocked the Overload penalty and ended the round safely.`,
          playerName: player.callsign,
          accent: 'blue',
        }
      );
    }

    // Bluff fail / call fail shield save
    const bluff = state.pendingBluff;
    if (bluff) {
      const blufferIdx = state.players.findIndex((p) => p.id === bluff.blufferId);
      const challengerIdx = choice.penaltyContext?.challengerId
        ? state.players.findIndex((p) => p.id === choice.penaltyContext?.challengerId)
        : playerIdx;
      const isBlufferShield = choice.penaltyReason === 'bluff_fail';
      return {
        ...state,
        players,
        discardPile: [...state.discardPile, shieldCard, ...(isBlufferShield ? [bluff.actualCard] : [])],
        stack: isBlufferShield
          ? state.stack.filter((e) => e.uid !== bluff.stackEntryUid)
          : state.stack.map((e) => (e.uid === bluff.stackEntryUid ? { ...e, faceDown: false, bluffResolved: true } : e)),
        stackTotal: isBlufferShield ? Math.max(0, state.stackTotal - bluff.declaredValue) : state.stackTotal,
        pendingChoice: null,
        pendingBluff: null,
        phase: 'bluff_reveal',
        bluffReveal: {
          id: uid('rev'),
          blufferName: state.players[blufferIdx]?.callsign || bluff.blufferName,
          challengerName: state.players[challengerIdx]?.callsign || 'Challenger',
          declaredValue: bluff.declaredValue,
          actualCard: bluff.actualCard,
          wasLying: isBlufferShield,
          shieldBlocked: true,
          summaryText: `${player.callsign} flashed SHIELD out-of-turn and completely blocked the Bluff penalty!`,
        },
        logs: addLog(state, `${player.callsign} blocked Bluff penalty with SHIELD!`, 'success'),
      };
    }
  }

  // Declined Shield
  const cleanState: GameState = { ...state, pendingChoice: null, phase: 'playing' };
  if (choice.penaltyReason === 'overload') {
    return applyUnblockedOverload(cleanState, playerIdx);
  }
  if (choice.penaltyReason === 'bluff_fail' && state.pendingBluff) {
    const challengerIdx = state.players.findIndex((p) => p.id === choice.penaltyContext?.challengerId);
    return applyBluffCaughtPenalty(cleanState, playerIdx, Math.max(0, challengerIdx), state.pendingBluff);
  }
  if (choice.penaltyReason === 'bluff_call_fail' && state.pendingBluff) {
    const blufferIdx = state.players.findIndex((p) => p.id === choice.penaltyContext?.blufferId);
    return applyTruthConfirmedPenalty(cleanState, Math.max(0, blufferIdx), playerIdx, state.pendingBluff);
  }
  return advanceTurn(cleanState);
}

export function cashOutPlayer(state: GameState, playerIndex: number, stackEntryUid: string): GameState {
  if (state.phase !== 'playing' || playerIndex !== state.currentPlayerIndex) return state;
  if (state.isDoubleDownTurn) return state;

  const entryIdx = state.stack.findIndex((e) => e.uid === stackEntryUid && e.card.category === 'energy');
  if (entryIdx === -1) return state;

  const picked = state.stack[entryIdx];
  const remainingStack = state.stack.filter((_, i) => i !== entryIdx);
  const player = state.players[playerIndex];

  const updatedPlayers = state.players.map((p, idx) => {
    if (idx !== playerIndex) return p;
    const nextVault = [...p.vault, picked.card];
    return {
      ...p,
      vault: nextVault,
      roundVaultPoints: p.roundVaultPoints + picked.card.value,
      totalScore: vaultPointsOf(nextVault),
      cashedOut: true,
    };
  });

  const nextState: GameState = {
    ...state,
    players: updatedPlayers,
    stack: remainingStack,
    logs: addLog(
      state,
      `${player.callsign} CASHED OUT! Secured ${picked.card.name} (+${picked.card.value} PTS) into Vault.`,
      'success'
    ),
  };

  return advanceTurn(nextState);
}

// ============================================================================
// AI BOT DECISION ENGINE (Casual / Tactical / Ruthless)
// ============================================================================

export function shouldBotCallBluff(state: GameState, bot: Player): boolean {
  const bluff = state.pendingBluff;
  if (!bluff || bluff.blufferId === bot.id || bot.cashedOut || bot.overloaded) return false;

  const diff = bot.botDifficulty ?? 'tactical';
  const prevTotal = state.stackTotal - bluff.declaredValue;
  const suspiciousSmallAtHighStack = prevTotal >= state.limit - 4 && bluff.declaredValue <= 2;
  const exactClaim = bluff.projectedStackTotal === state.limit;

  let prob = 0.08;
  if (diff === 'casual') {
    prob = suspiciousSmallAtHighStack ? 0.22 : 0.06;
  } else if (diff === 'tactical') {
    prob = exactClaim ? 0.45 : suspiciousSmallAtHighStack ? 0.48 : 0.14;
  } else {
    // ruthless
    prob = exactClaim ? 0.65 : suspiciousSmallAtHighStack ? 0.62 : 0.26;
  }

  return Math.random() < prob;
}

export function executeBotTurn(state: GameState): GameState {
  if (state.phase !== 'playing') return state;
  const idx = state.currentPlayerIndex;
  const bot = state.players[idx];
  if (!bot || !bot.isBot) return state;

  const diff = bot.botDifficulty ?? 'tactical';
  const energyInStack = state.stack.filter((e) => e.card.category === 'energy');
  const maxEnergyInStack = energyInStack.sort((a, b) => b.card.value - a.card.value)[0];
  const headroom = state.limit - state.stackTotal;

  const canUseSpecial = bot.empFrozenTurns === 0;
  const playableCards = bot.hand
    .map((card, handIdx) => ({ card, handIdx }))
    .filter(({ card }) => canUseSpecial || card.category === 'energy');

  // 1. Check Exact-21 opportunity first!
  const exactCard = playableCards.find((p) => p.card.category === 'energy' && p.card.value === headroom);
  if (exactCard) {
    return playFaceUpCard(state, idx, exactCard.handIdx);
  }

  // 2. Check Cash-Out consideration (unless Double-Down active)
  if (!state.isDoubleDownTurn && maxEnergyInStack) {
    const safeCards = playableCards.filter(
      (p) => p.card.category !== 'energy' || p.card.value <= headroom
    );
    const shouldCashOut =
      (safeCards.length === 0 && maxEnergyInStack.card.value >= 3) ||
      (headroom <= 3 && maxEnergyInStack.card.value >= 6 && Math.random() < (diff === 'casual' ? 0.45 : 0.72)) ||
      (headroom <= 5 && maxEnergyInStack.card.value >= 8 && Math.random() < 0.65);

    if (shouldCashOut) {
      return cashOutPlayer(state, idx, maxEnergyInStack.uid);
    }
  }

  // 3. Tactical Glitch / Circuit play
  if (canUseSpecial) {
    // Steal if opponent has >= 6 pt card in vault
    const stealPick = playableCards.find((p) => p.card.action === 'steal');
    const richOpp = state.players.some((p) => p.id !== bot.id && vaultPointsOf(p.vault) >= 5);
    if (stealPick && richOpp && Math.random() < 0.78) {
      return playFaceUpCard(state, idx, stealPick.handIdx);
    }

    // System Reset when danger is high
    const resetPick = playableCards.find((p) => p.card.action === 'system_reset');
    if (resetPick && headroom <= 4) {
      return playFaceUpCard(state, idx, resetPick.handIdx);
    }

    // Mirror when previous card hits Exact Limit or safe big gain
    const mirrorPick = playableCards.find((p) => p.card.action === 'mirror');
    const lastEntry = state.stack[state.stack.length - 1];
    if (mirrorPick && lastEntry && lastEntry.card.category === 'energy' && lastEntry.effectiveValue === headroom) {
      return playFaceUpCard(state, idx, mirrorPick.handIdx);
    }

    // Double-Down when stack is tense
    const ddPick = playableCards.find((p) => p.card.action === 'double_down');
    if (ddPick && state.stackTotal >= Math.floor(state.limit * 0.5) && Math.random() < 0.65) {
      return playFaceUpCard(state, idx, ddPick.handIdx);
    }

    // EMP / Reverse / Overclock
    const empPick = playableCards.find((p) => p.card.action === 'emp');
    if (empPick && Math.random() < 0.55) {
      return playFaceUpCard(state, idx, empPick.handIdx);
    }
  }

  // 4. Safe Energy Card or Blind Bluff
  const safeEnergy = playableCards
    .filter((p) => p.card.category === 'energy' && p.card.value <= headroom)
    .sort((a, b) => b.card.value - a.card.value);

  const anyEnergy = playableCards.filter((p) => p.card.category === 'energy');
  const bluffChance = diff === 'ruthless' ? 0.42 : diff === 'tactical' ? 0.24 : 0.1;

  if (anyEnergy.length > 0 && (safeEnergy.length === 0 || Math.random() < bluffChance)) {
    // Blind Bluff! Pick a high-risk card and declare a plausible safe value (1..min(9, max(1, headroom-1)))
    const chosen = safeEnergy.length === 0
      ? anyEnergy.sort((a, b) => b.card.value - a.card.value)[0]
      : anyEnergy[Math.floor(Math.random() * anyEnergy.length)];
    const maxSafeClaim = Math.max(1, Math.min(9, headroom - (Math.random() < 0.25 ? 0 : 1)));
    const declared = Math.max(1, Math.min(9, Math.floor(Math.random() * maxSafeClaim) + 1));
    return playBlindBluff(state, idx, chosen.handIdx, declared);
  }

  if (safeEnergy.length > 0) {
    // Pick a solid safe energy card
    const chosen = headroom > 10 ? safeEnergy[0] : safeEnergy[safeEnergy.length - 1];
    return playFaceUpCard(state, idx, chosen.handIdx);
  }

  // 5. Any remaining non-energy action card (Reverse, Overclock, Shield, Peek)
  const fallbackAction = playableCards.find((p) => p.card.category !== 'energy');
  if (fallbackAction) {
    return playFaceUpCard(state, idx, fallbackAction.handIdx);
  }

  // 6. Forced to play lowest Energy card (may Overload!)
  const lowestEnergy = anyEnergy.sort((a, b) => a.card.value - b.card.value)[0];
  if (lowestEnergy) {
    return playFaceUpCard(state, idx, lowestEnergy.handIdx);
  }

  // Hand completely empty (extremely rare) -> advance turn
  return advanceTurn(state);
}
