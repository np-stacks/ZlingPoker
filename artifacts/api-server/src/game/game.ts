import { Room, Player, GameState, GamePhase, HandResult, WinnerInfo, SidePot, Card, GameMode, CheatConfig } from './types.js';
import { createDeck, dealCards } from './deck.js';
import { evaluateBestHand, compareHandsPublic } from './evaluator.js';
import { generateRankingHands, pullFromDeck } from './cheat-engine.js';

export const TURN_TIMEOUT_MS = 20_000;

export function startNewHand(room: Room): boolean {
  // Unseat broke human players and restore their chips; bots stay seated at 0 (faded out)
  for (const p of room.players) {
    if (p.seatIndex >= 0 && p.chips === 0 && !p.isBot) {
      p.seatIndex = -1;
      p.chips = room.startingChips;
    }
  }

  // Exclude AFK players — they sit out the hand but keep their seat and chips
  const seated = room.players.filter((p) => p.seatIndex >= 0 && p.chips > 0 && !p.afk);
  if (seated.length < 2) return false;

  // Reset player state
  for (const p of room.players) {
    p.holeCards = [];
    p.currentBet = 0;
    p.totalBetThisHand = 0;
    p.folded = false;
    p.allIn = false;
    p.showCards = false;
    p.hasActed = false;
  }

  // AFK seated players sit out this hand — mark them folded so the turn
  // order and allActed checks in processAction skip them entirely
  for (const p of room.players) {
    if (p.seatIndex >= 0 && p.afk) {
      p.folded = true;
      p.hasActed = true;
    }
  }

  const deck = createDeck(room.deckType);
  const handNumber = (room.gameState?.handNumber ?? 0) + 1;

  // Determine dealer
  let dealerSeatIndex: number;
  if (room.gameState && room.gameState.handNumber > 0) {
    dealerSeatIndex = getNextActiveSeat(seated, room.gameState.dealerSeatIndex);
  } else {
    dealerSeatIndex = seated[Math.floor(Math.random() * seated.length)].seatIndex;
  }

  const smallBlindSeat = getNextActiveSeat(seated, dealerSeatIndex);
  const bigBlindSeat = getNextActiveSeat(seated, smallBlindSeat);

  const gameState: GameState = {
    phase: 'preflop',
    communityCards: [],
    pot: 0,
    sidePots: [],
    dealerSeatIndex,
    smallBlindSeatIndex: smallBlindSeat,
    bigBlindSeatIndex: bigBlindSeat,
    currentPlayerSeatIndex: getNextActiveSeat(seated, bigBlindSeat),
    currentBet: room.bigBlind,
    minRaise: room.bigBlind,
    deck,
    handNumber,
    lastAggressorSeatIndex: bigBlindSeat,
    turnDeadline: Date.now() + TURN_TIMEOUT_MS,
  };

  room.gameState = gameState;
  room.phase = 'playing';

  // Post blinds
  const sbPlayer = seated.find((p) => p.seatIndex === smallBlindSeat);
  const bbPlayer = seated.find((p) => p.seatIndex === bigBlindSeat);

  if (sbPlayer) postBlind(room, sbPlayer, room.smallBlind);
  if (bbPlayer) postBlind(room, bbPlayer, room.bigBlind);

  // Apply cheat config if present
  let cheatCommunityCards: Card[] = [];
  if (room.cheatConfig) {
    cheatCommunityCards = applyCheatHoleCards(room.cheatConfig, seated, gameState);
    room.cheatConfig = null;
  }

  // Deal hole cards (skip players already assigned by cheat config)
  const holeCount = 2;
  let remaining = gameState.deck;
  for (const player of seated) {
    if (player.holeCards.length > 0) continue;
    const { cards, remaining: rem } = dealCards(remaining, holeCount);
    player.holeCards = cards;
    remaining = rem;
  }
  gameState.deck = remaining;

  // Prepend cheat community cards so they're dealt first when streets advance
  if (cheatCommunityCards.length > 0) {
    gameState.deck = [...cheatCommunityCards, ...gameState.deck];
  }

  return true;
}

function applyCheatHoleCards(config: CheatConfig, seated: Player[], gameState: GameState): Card[] {
  let deck = gameState.deck;
  const communityCards: Card[] = [];

  if (config.mode === 'rankings') {
    const assignments = Object.entries(config.handRankings).map(([pid, r]) => ({ playerId: pid, ranking: r }));
    if (assignments.length === 0) return [];

    const generated = generateRankingHands(assignments);

    for (const [playerId, specs] of Object.entries(generated.holeCards)) {
      const player = seated.find(p => p.id === playerId);
      if (!player) continue;
      const cards: Card[] = [];
      for (const spec of specs) {
        const { card, deck: d } = pullFromDeck(deck, spec.suit, spec.rank);
        deck = d;
        cards.push(card);
      }
      player.holeCards = cards;
    }

    for (const spec of generated.communityCards) {
      const { card, deck: d } = pullFromDeck(deck, spec.suit, spec.rank);
      deck = d;
      communityCards.push(card);
    }
  } else {
    for (const [playerId, specs] of Object.entries(config.holeCards)) {
      const player = seated.find(p => p.id === playerId);
      if (!player) continue;
      const cards: Card[] = [];
      for (const spec of specs) {
        const { card, deck: d } = pullFromDeck(deck, spec.suit, spec.rank);
        deck = d;
        cards.push(card);
      }
      player.holeCards = cards;
    }

    if (config.communityCards) {
      for (const spec of config.communityCards) {
        const { card, deck: d } = pullFromDeck(deck, spec.suit, spec.rank);
        deck = d;
        communityCards.push(card);
      }
    }
  }

  gameState.deck = deck;
  return communityCards;
}

function postBlind(room: Room, player: Player, amount: number): void {
  const actual = Math.min(amount, player.chips);
  player.chips -= actual;
  player.currentBet = actual;
  player.totalBetThisHand = actual;
  if (player.chips === 0) player.allIn = true;
  room.gameState!.pot += actual;
}

function getNextActiveSeat(seated: Player[], fromSeat: number): number {
  const sorted = seated.filter((p) => !p.folded && !p.allIn).sort((a, b) => a.seatIndex - b.seatIndex);
  if (sorted.length === 0) return seated[0].seatIndex;
  const idx = sorted.findIndex((p) => p.seatIndex > fromSeat);
  return idx >= 0 ? sorted[idx].seatIndex : sorted[0].seatIndex;
}

function getNextActiveSeats(seated: Player[], fromSeat: number): number {
  const active = seated.filter((p) => !p.folded && !p.allIn).sort((a, b) => a.seatIndex - b.seatIndex);
  if (active.length === 0) {
    const any = seated.filter((p) => !p.folded).sort((a, b) => a.seatIndex - b.seatIndex);
    if (any.length === 0) return fromSeat;
    const idx = any.findIndex((p) => p.seatIndex > fromSeat);
    return idx >= 0 ? any[idx].seatIndex : any[0].seatIndex;
  }
  const idx = active.findIndex((p) => p.seatIndex > fromSeat);
  return idx >= 0 ? active[idx].seatIndex : active[0].seatIndex;
}

export function processAction(
  room: Room,
  playerId: string,
  action: 'fold' | 'check' | 'call' | 'raise' | 'all-in',
  amount?: number,
): { valid: boolean; error?: string; advancePhase?: boolean } {
  const gs = room.gameState;
  if (!gs) return { valid: false, error: 'No game in progress' };

  const seated = room.players.filter((p) => p.seatIndex >= 0);
  const player = room.players.find((p) => p.id === playerId);
  if (!player) return { valid: false, error: 'Player not found' };
  if (player.seatIndex !== gs.currentPlayerSeatIndex) return { valid: false, error: 'Not your turn' };
  if (player.folded || player.allIn) return { valid: false, error: 'Cannot act' };

  const toCall = gs.currentBet - player.currentBet;

  if (action === 'fold') {
    player.folded = true;
    player.hasActed = true;
  } else if (action === 'check') {
    if (toCall > 0) return { valid: false, error: 'Cannot check, must call or raise' };
    player.hasActed = true;
  } else if (action === 'call') {
    const callAmount = Math.min(toCall, player.chips);
    player.chips -= callAmount;
    player.currentBet += callAmount;
    player.totalBetThisHand += callAmount;
    gs.pot += callAmount;
    if (player.chips === 0) player.allIn = true;
    player.hasActed = true;
  } else if (action === 'raise') {
    if (!amount) return { valid: false, error: 'Amount required for raise' };
    const totalBet = amount; // total bet this street
    const additional = totalBet - player.currentBet;
    if (additional <= 0) return { valid: false, error: 'Raise must be greater than current bet' };

    const minTotal = gs.currentBet + gs.minRaise;
    if (totalBet < minTotal && player.chips > additional) {
      return { valid: false, error: `Minimum raise is to ${minTotal}` };
    }

    const actual = Math.min(additional, player.chips);
    player.chips -= actual;
    gs.pot += actual;
    player.currentBet += actual;
    player.totalBetThisHand += actual;

    if (player.chips === 0) {
      player.allIn = true;
      // Still update the table bet if this all-in raise exceeds the current bet.
      // A sub-minimum all-in (less than a full raise) updates currentBet but does
      // NOT reduce minRaise or reopen betting for players who already acted.
      if (player.currentBet > gs.currentBet) {
        const raiseIncrement = player.currentBet - gs.currentBet;
        const isFullRaise = raiseIncrement >= gs.minRaise;
        gs.currentBet = player.currentBet;
        gs.lastAggressorSeatIndex = player.seatIndex;
        if (isFullRaise) {
          gs.minRaise = raiseIncrement;
          for (const p of seated) {
            if (p.id !== playerId && !p.folded && !p.allIn) p.hasActed = false;
          }
        }
      }
    } else {
      gs.minRaise = player.currentBet - gs.currentBet;
      gs.currentBet = player.currentBet;
      gs.lastAggressorSeatIndex = player.seatIndex;
      // Reset hasActed for others
      for (const p of seated) {
        if (p.id !== playerId && !p.folded && !p.allIn) p.hasActed = false;
      }
    }
    player.hasActed = true;
  } else if (action === 'all-in') {
    const allInAmount = player.chips;
    player.chips = 0;
    gs.pot += allInAmount;
    player.currentBet += allInAmount;
    player.totalBetThisHand += allInAmount;
    player.allIn = true;
    player.hasActed = true;
    if (player.currentBet > gs.currentBet) {
      gs.currentBet = player.currentBet;
      gs.lastAggressorSeatIndex = player.seatIndex;
      for (const p of seated) {
        if (p.id !== playerId && !p.folded && !p.allIn) p.hasActed = false;
      }
    }
  }

  // Advance to next player or next phase
  const activePlayers = seated.filter((p) => !p.folded && !p.allIn);
  const allActed = activePlayers.every((p) => p.hasActed && p.currentBet >= gs.currentBet);
  const nonFolded = seated.filter((p) => !p.folded);

  if (nonFolded.length <= 1) {
    // Everyone folded — signal the socket layer to trigger showdown after the
    // phase-advance delay. Do NOT set gs.phase here; the first broadcastRoomState
    // should still carry the current (pre-showdown) phase so clients don't wipe
    // the last action notice before the winner is revealed.
    return { valid: true, advancePhase: true };
  }

  const canAct = activePlayers.filter((p) => !p.folded);
  if (allActed || canAct.length === 0) {
    return { valid: true, advancePhase: true };
  }

  // Move to next player
  gs.currentPlayerSeatIndex = getNextActiveSeats(seated, player.seatIndex);
  gs.turnDeadline = Date.now() + TURN_TIMEOUT_MS;

  // If the next player has no one left to raise against (all other non-folded
  // players are all-in) AND there's nothing to call, auto-check for them and
  // advance the phase — exactly like real poker.
  const nextPlayer = seated.find((p) => p.seatIndex === gs.currentPlayerSeatIndex);
  if (nextPlayer && !nextPlayer.folded && !nextPlayer.allIn) {
    const nextToCall = gs.currentBet - nextPlayer.currentBet;
    const othersCanAct = seated.filter((p) => p.id !== nextPlayer.id && !p.folded && !p.allIn);
    if (nextToCall === 0 && othersCanAct.length === 0) {
      nextPlayer.hasActed = true;
      return { valid: true, advancePhase: true };
    }
  }

  return { valid: true, advancePhase: false };
}

export function advancePhase(room: Room): GamePhase {
  const gs = room.gameState!;
  const seated = room.players.filter((p) => p.seatIndex >= 0);

  // Reset bets for new round
  for (const p of seated) {
    p.currentBet = 0;
    p.hasActed = false;
  }
  gs.currentBet = 0;
  gs.minRaise = room.bigBlind;

  const nonFolded = seated.filter((p) => !p.folded);
  if (nonFolded.length <= 1) {
    gs.phase = 'showdown';
    return 'showdown';
  }

  const phases: GamePhase[] = ['preflop', 'flop', 'turn', 'river', 'showdown'];

  const currentIdx = phases.indexOf(gs.phase);
  const nextPhase = phases[currentIdx + 1] ?? 'showdown';
  gs.phase = nextPhase;

  if (nextPhase === 'flop') {
    const { cards, remaining } = dealCards(gs.deck, 3);
    gs.communityCards.push(...cards);
    gs.deck = remaining;
  } else if (nextPhase === 'turn' || nextPhase === 'river') {
    const { cards, remaining } = dealCards(gs.deck, 1);
    gs.communityCards.push(...cards);
    gs.deck = remaining;
  }

  // Set first player to act (left of dealer)
  if (nextPhase !== 'showdown') {
    const active = nonFolded.filter((p) => !p.allIn).sort((a, b) => a.seatIndex - b.seatIndex);
    if (active.length > 0) {
      const dealerSeat = gs.dealerSeatIndex;
      const afterDealer = active.filter((p) => p.seatIndex > dealerSeat);
      gs.currentPlayerSeatIndex = afterDealer.length > 0 ? afterDealer[0].seatIndex : active[0].seatIndex;
      gs.turnDeadline = Date.now() + TURN_TIMEOUT_MS;
    }
  }

  return nextPhase;
}

export function calculateHandResult(room: Room): HandResult {
  const gs = room.gameState!;
  const seated = room.players.filter((p) => p.seatIndex >= 0 && !p.folded);

  // Return any uncalled bet to the player who over-bet.
  // In poker, if no one can match your bet (e.g., you raised and everyone folded or
  // went all-in for less), the unmatched portion is returned before the pot is built.
  const allSeated = room.players.filter((p) => p.seatIndex >= 0);
  const nonFoldedWithBets = allSeated.filter((p) => !p.folded && p.totalBetThisHand > 0);
  if (nonFoldedWithBets.length >= 2) {
    const betsDesc = nonFoldedWithBets.map((p) => p.totalBetThisHand).sort((a, b) => b - a);
    const maxMatchable = betsDesc[1]; // The second-highest bet is the most any one player can win from any other
    for (const p of nonFoldedWithBets) {
      if (p.totalBetThisHand > maxMatchable) {
        const excess = p.totalBetThisHand - maxMatchable;
        p.chips += excess;
        p.totalBetThisHand -= excess;
        gs.pot -= excess;
      }
    }
  }

  // Build side pots
  const sidePots = buildSidePots(allSeated);

  if (sidePots.length === 0) {
    sidePots.push({ amount: gs.pot, eligiblePlayerIds: seated.map((p) => p.id) });
  }

  const results: WinnerInfo[][] = [];
  const sidePotResults: { winners: WinnerInfo[]; amount: number }[] = [];

  for (const sp of sidePots) {
    const eligible = seated.filter((p) => sp.eligiblePlayerIds.includes(p.id));
    if (eligible.length === 0) continue;

    const evaluated = eligible.map((p) => ({
      player: p,
      hand: evaluateBestHand([...p.holeCards, ...gs.communityCards], room.mode),
    }));

    evaluated.sort((a, b) => compareHandsPublic(b.hand, a.hand));
    const best = evaluated[0].hand;
    const winners = evaluated.filter((e) => compareHandsPublic(e.hand, best) === 0);

    const potAmount = Math.round(sp.amount);
    const share = Math.floor(potAmount / winners.length);
    const remainder = potAmount % winners.length;

    const winnerInfos: WinnerInfo[] = winners.map((w, i) => ({
      playerId: w.player.id,
      playerName: w.player.name,
      amount: share + (i === 0 ? remainder : 0),
      handName: w.hand.name,
      cards: w.hand.bestCards,
      showCards: w.player.showCards,
    }));

    // Award chips — use Math.round to prevent sub-chip float drift from accumulating
    for (const info of winnerInfos) {
      const p = room.players.find((x) => x.id === info.playerId);
      if (p) p.chips = Math.round(p.chips + info.amount);
    }

    sidePotResults.push({ winners: winnerInfos, amount: sp.amount });
    results.push(winnerInfos);
  }

  return {
    winners: results.flat(),
    pot: gs.pot,
    sidePotResults,
    uncontested: seated.length <= 1,
  };
}

function buildSidePots(players: Player[]): SidePot[] {
  // Round all bet amounts to integers up-front to eliminate any floating-point
  // drift that can accumulate through repeated chip arithmetic (e.g. 2.22e-16
  // instead of 0). Everything downstream stays integer from this point on.
  const bets = players
    .filter((p) => p.totalBetThisHand > 0)
    .map((p) => ({ id: p.id, bet: Math.round(p.totalBetThisHand), folded: p.folded, allIn: p.allIn }));

  if (bets.length === 0) return [];

  // Side-pot boundaries only form where a non-folded player went ALL-IN for less than the max bet.
  // Folded players at different bet levels do NOT create separate pots — their money flows into
  // whatever pot they were eligible for before folding.
  const allInLevels = [
    ...new Set(bets.filter((b) => b.allIn && !b.folded).map((b) => b.bet)),
  ].sort((a, b) => a - b);

  const pots: SidePot[] = [];
  let remaining = [...bets];
  let prevLevel = 0;

  for (const level of allInLevels) {
    // Use the INCREMENTAL amount between this level and the previous one.
    // Each iteration, `b.bet` has already been reduced by `prevLevel`, so we
    // must cap contributions at (level - prevLevel), not the cumulative `level`.
    const cap = level - prevLevel;
    const eligible = remaining.filter((b) => !b.folded && b.bet > 0);
    let total = 0;
    for (const b of remaining) {
      const contrib = Math.min(b.bet, cap);
      total += contrib;
      b.bet -= contrib;
    }
    // Use >= 1 threshold so sub-chip floating-point dust never creates phantom pots.
    if (total >= 1) {
      pots.push({ amount: Math.round(total), eligiblePlayerIds: eligible.map((b) => b.id) });
    }
    prevLevel = level;
  }

  // Money remaining after all all-in levels — the "main body" contested by non-all-in players
  const remainingTotal = remaining.reduce((s, b) => s + b.bet, 0);
  if (remainingTotal >= 1) {
    const eligible = remaining.filter((b) => !b.folded && b.bet >= 1);
    pots.push({ amount: Math.round(remainingTotal), eligiblePlayerIds: eligible.map((b) => b.id) });
  }

  const fallbackTotal = bets.reduce((s, b) => s + b.bet, 0);
  return pots.length > 0
    ? pots
    : [{ amount: Math.round(fallbackTotal), eligiblePlayerIds: bets.filter((b) => !b.folded).map((b) => b.id) }];
}

export function getPublicRoomState(room: Room, forPlayerId?: string) {
  const hostPlayer = room.players.find(p => p.id === room.hostId);
  return {
    code: room.code,
    mode: room.mode,
    deckType: room.deckType,
    hostId: room.hostId,
    hostName: hostPlayer?.name ?? '',
    phase: room.phase,
    smallBlind: room.smallBlind,
    bigBlind: room.bigBlind,
    startingChips: room.startingChips,
    isBotTable: room.isBotTable ?? false,
    botTableWon: room.botTableWon ?? false,
    botTableLost: room.botTableLost ?? false,
    disableSoundBoard: room.disableSoundBoard ?? false,
    disableReactions: room.disableReactions ?? false,
    disableChat: room.disableChat ?? false,
    allowRebuy: room.allowRebuy ?? true,
    pendingPause: room.pendingPause ?? false,
    paused: room.paused ?? false,
    players: room.players.map((p) => ({
      id: p.id,
      name: p.name,
      seatIndex: p.seatIndex,
      chips: p.chips,
      currentBet: p.currentBet,
      folded: p.folded,
      allIn: p.allIn,
      afk: p.afk,
      isHost: p.isHost,
      connected: p.connected,
      showCards: p.showCards,
      hasActed: p.hasActed,
      totalBetThisHand: p.totalBetThisHand,
      cardCount: p.holeCards.length,
      isBot: p.isBot ?? false,
      muteChat: p.muteChat ?? false,
      muteReact: p.muteReact ?? false,
      muteSound: p.muteSound ?? false,
      nameTagId: p.nameTagId ?? 'none',
      equippedItems: [],
      seatRequest: p.seatRequest ?? null,
      // Reveal cards if it's the requesting player, or showCards is set (showdown or all-in runout)
      holeCards: (p.id === forPlayerId || p.showCards)
        ? p.holeCards
        : p.holeCards.map(() => ({ suit: 'hidden', rank: 'HIDDEN', id: 'hidden' })),
    })),
    gameState: room.gameState ? {
      phase: room.gameState.phase,
      communityCards: room.gameState.communityCards,
      pot: room.gameState.pot,
      sidePots: room.gameState.sidePots,
      dealerSeatIndex: room.gameState.dealerSeatIndex,
      smallBlindSeatIndex: room.gameState.smallBlindSeatIndex,
      bigBlindSeatIndex: room.gameState.bigBlindSeatIndex,
      currentPlayerSeatIndex: room.gameState.currentPlayerSeatIndex,
      currentBet: room.gameState.currentBet,
      minRaise: room.gameState.minRaise,
      handNumber: room.gameState.handNumber,
      lastAggressorSeatIndex: room.gameState.lastAggressorSeatIndex,
      turnDeadline: room.gameState.turnDeadline,
      pendingPhaseAdvance: room.gameState.pendingPhaseAdvance ?? false,
    } : null,
    chat: room.chat.slice(-100),
  };
}

export function getMaxBet(room: Room, player: Player): number {
  return player.chips + player.currentBet;
}
