import { Room, Player, Card } from './types.js';
import { evaluateBestHand } from './evaluator.js';

const RANK_ORDER: Record<string, number> = {
  '2': 2, '3': 3, '4': 4, '5': 5, '6': 6, '7': 7, '8': 8,
  '9': 9, '10': 10, 'J': 11, 'Q': 12, 'K': 13, 'A': 14,
};

function preflopStrength(cards: Card[]): number {
  if (cards.length < 2) return 0;
  const [c1, c2] = cards;
  const r1 = RANK_ORDER[c1.rank] ?? 0;
  const r2 = RANK_ORDER[c2.rank] ?? 0;
  const high = Math.max(r1, r2);
  const low = Math.min(r1, r2);
  const isPair = r1 === r2;
  const isSuited = c1.suit === c2.suit && c1.suit !== 'joker';
  const gap = high - low;

  if (c1.rank === 'JOKER' || c2.rank === 'JOKER') return 10;

  if (isPair) {
    if (high >= 14) return 10;
    if (high >= 13) return 9;
    if (high >= 12) return 8;
    if (high >= 11) return 7;
    if (high >= 10) return 6;
    if (high >= 9)  return 5;
    if (high >= 7)  return 4;
    return 3;
  }

  if (high === 14) {
    if (low >= 13) return isSuited ? 9 : 8;
    if (low >= 12) return isSuited ? 8 : 7;
    if (low >= 11) return isSuited ? 7 : 6;
    if (low >= 10) return isSuited ? 6 : 5;
    return isSuited ? 4 : 3;
  }

  if (high >= 13) {
    if (low >= 12) return isSuited ? 7 : 6;
    if (low >= 11) return isSuited ? 6 : 5;
    return isSuited ? 4 : 3;
  }

  if (high >= 12 && low >= 11) return isSuited ? 6 : 5;

  if (isSuited && gap <= 2 && high >= 7) return 4;
  if (gap <= 1 && high >= 9) return 3;

  return 2;
}

export function decideBotAction(
  room: Room,
  bot: Player,
): { action: 'fold' | 'check' | 'call' | 'raise' | 'all-in'; amount?: number } {
  const gs = room.gameState!;
  const toCall = gs.currentBet - bot.currentBet;
  const canCheck = toCall === 0;
  const difficulty = room.botDifficulty ?? 'medium';

  // Seeded randomness per bot for personality consistency
  const seed = bot.id.split('').reduce((a, c) => a + c.charCodeAt(0), 0);

  // Whether we are FACING a raise (someone bet more than the big blind already)
  // This flag makes bots much less likely to re-raise — they call or fold instead.
  const facingRaise = !canCheck && gs.currentBet > gs.bigBlind * 2;

  // Difficulty modifiers
  let isAggressive: boolean;
  let isPassive: boolean;
  let bluffRate: number;
  let strengthPenalty: number;

  if (difficulty === 'easy') {
    isAggressive = false;
    isPassive = seed % 10 <= 7; // 80% passive
    bluffRate = 0.02;
    strengthPenalty = 3;
  } else if (difficulty === 'hard') {
    isAggressive = seed % 10 >= 5; // 50% aggressive
    isPassive = seed % 10 <= 1;
    bluffRate = 0.15;
    strengthPenalty = 0;
  } else {
    // medium (default)
    isAggressive = seed % 10 >= 9; // 10% aggressive (was 20%)
    isPassive = seed % 10 <= 4;    // 50% passive (was 40%)
    bluffRate = 0.05;
    strengthPenalty = 1;
  }

  const rand = Math.random();
  const bluff = rand < bluffRate;

  // True when someone has already bet/raised this street (any bet post-flop counts)
  const facingBet = !canCheck;

  // Easy bots fold more often when facing a raise
  if (difficulty === 'easy' && !canCheck && rand < 0.25) return { action: 'fold' };

  // ── PRE-FLOP ────────────────────────────────────────────────────────────
  if (gs.phase === 'preflop') {
    const rawStrength = preflopStrength(bot.holeCards);
    const strength = Math.max(0, rawStrength - strengthPenalty);
    const stackRatio = bot.chips / room.startingChips;

    // Short stack shove — only with very strong hands
    const allinStrengthThreshold = difficulty === 'hard' ? 8 : difficulty === 'medium' ? 9 : 10;
    if (stackRatio < 0.12 && strength >= allinStrengthThreshold) return { action: 'all-in' };

    if (strength >= 9) {
      // Premium hand — raise, but modest size. If already facing a raise, call instead of re-raising ~60% of the time.
      if (facingRaise && rand < 0.6) return { action: 'call' };
      // Raise to 2–2.5× current bet (not 3×)
      const mult = isAggressive ? 2.2 : 2.0;
      const target = Math.min(Math.floor(gs.currentBet * mult), bot.chips + bot.currentBet);
      if (target >= gs.currentBet + gs.minRaise) return { action: 'raise', amount: target };
      return { action: 'call' };
    }

    if (strength >= 7) {
      // Good hand — raise sometimes, but much less when facing a raise
      const raiseChance = facingRaise
        ? (isAggressive ? 0.25 : 0.08)
        : (isAggressive ? 0.55 : (difficulty === 'easy' ? 0.15 : 0.28));
      if (rand < raiseChance) {
        const target = Math.min(Math.floor(gs.currentBet * 2.0), bot.chips + bot.currentBet);
        if (target >= gs.currentBet + gs.minRaise) return { action: 'raise', amount: target };
      }
      return { action: 'call' };
    }

    if (strength >= 5) {
      // Medium hand — only aggressive bots raise and only when NOT facing a raise
      if (isAggressive && !facingRaise && rand < 0.15) {
        const target = Math.min(Math.floor(gs.currentBet * 1.8), bot.chips + bot.currentBet);
        if (target >= gs.currentBet + gs.minRaise) return { action: 'raise', amount: target };
      }
      const callRatio = toCall / Math.max(bot.chips, 1);
      if (callRatio < (difficulty === 'easy' ? 0.15 : 0.30) || canCheck) return canCheck ? { action: 'check' } : { action: 'call' };
      return { action: 'fold' };
    }

    if (strength >= 3) {
      if (canCheck) return { action: 'check' };
      // Only call small raises; fold larger ones
      if (toCall <= room.bigBlind * 2) return { action: 'call' };
      if (bluff && toCall <= room.bigBlind * 4) return { action: 'call' };
      return { action: 'fold' };
    }

    // Weak hands: limp or fold
    if (canCheck) return { action: 'check' };
    if (toCall <= room.bigBlind) return { action: 'call' };
    if (bluff && toCall <= room.bigBlind * 2) return { action: 'call' };
    return { action: 'fold' };
  }

  // ── POST-FLOP ────────────────────────────────────────────────────────────
  const allCards = [...bot.holeCards, ...gs.communityCards];
  const hand = evaluateBestHand(allCards, room.mode);
  const handRank = Math.max(0, hand.rank - strengthPenalty);
  const pot = gs.pot;
  const stackRatio = bot.chips / room.startingChips;

  // Short stack post-flop shove — require strong hands
  const postFlopAllinThreshold = difficulty === 'hard' ? 3 : difficulty === 'medium' ? 6 : 7;
  if (stackRatio < 0.10 && handRank >= postFlopAllinThreshold) return { action: 'all-in' };

  // ── Pot-size context ────────────────────────────────────────────────────
  // Small pots: worth building with strong hands (bet more often, size up a bit)
  // Big pots:   already inflated — be cautious, check/call rather than raise
  const potInBB  = pot / Math.max(gs.bigBlind, 1);
  const smallPot = potInBB < 6;   // < 6 BB — early streets, limped pots
  const bigPot   = potInBB > 22;  // > 22 BB — pot has already grown

  // Bet sizing: % of pot to target when opening a bet
  //   small pot → bigger % to build it; big pot → smaller % (don't overbet)
  const betPct = smallPot
    ? (isAggressive ? 0.70 : 0.60)
    : bigPot
    ? (isAggressive ? 0.38 : 0.28)
    : (isAggressive ? 0.55 : 0.42);

  // Frequency multiplier — scale bet frequency up in small pots, down in big ones
  const freqMod = smallPot ? 1.25 : bigPot ? 0.45 : 1.0;

  // Helper: attempt a meaningful bet/raise.
  // "Meaningful" = at least 2× the facing bet (no min-raise spam).
  // If the target can't clear that bar, return null → bot checks/calls instead.
  const tryBet = (): { action: 'raise'; amount: number } | null => {
    const raw = Math.floor(pot * betPct);
    const minMeaningful = gs.currentBet > 0
      ? Math.floor(gs.currentBet * 2.0)
      : gs.minRaise;
    const target = Math.min(Math.max(raw, minMeaningful), bot.chips + bot.currentBet);
    if (target >= gs.currentBet + gs.minRaise && target >= minMeaningful) {
      return { action: 'raise', amount: target };
    }
    return null;
  };

  // ── Hand-rank decisions ─────────────────────────────────────────────────

  if (handRank >= 6) {
    // Full house or better — strong value hand
    if (canCheck) {
      // Base frequencies: easy 30 %, medium 42 %, hard 65 %
      // Scaled up in small pots (building), scaled down in big pots (slowplay / caution)
      const base = difficulty === 'easy' ? 0.30 : difficulty === 'medium' ? 0.42 : 0.65;
      if (rand < base * freqMod) {
        const r = tryBet();
        if (r) return r;
      }
      return { action: 'check' };
    }
    // Facing a bet: easy/medium always call; hard occasionally re-raises (only in small/medium pots)
    if (difficulty === 'easy' || difficulty === 'medium') return { action: 'call' };
    if (!bigPot && isAggressive && rand < 0.35) {
      const r = tryBet();
      if (r) return r;
    }
    return { action: 'call' };
  }

  if (handRank >= 4) {
    // Straight / flush — decent made hand
    if (canCheck) {
      // Base: easy 10 %, medium 18 %, hard 30 %
      // In big pots bots mostly check (freqMod dampens it hard)
      const base = difficulty === 'easy' ? 0.10 : difficulty === 'medium' ? 0.18 : 0.30;
      if (rand < base * freqMod) {
        const r = tryBet();
        if (r) return r;
      }
      return { action: 'check' };
    }
    // Facing a bet: call with acceptable pot odds; never re-raise on easy/medium
    const potOdds = toCall / (pot + toCall);
    if (difficulty !== 'hard') {
      const thresh = difficulty === 'easy' ? 0.22 : 0.28;
      return potOdds < thresh ? { action: 'call' } : { action: 'fold' };
    }
    // Hard: call most; re-raise rarely in small pots only
    if (smallPot && isAggressive && rand < 0.22) {
      const r = tryBet();
      if (r) return r;
    }
    return potOdds < 0.33 ? { action: 'call' } : { action: 'fold' };
  }

  if (handRank >= 3) {
    // Set / trips — strong but doesn't dominate the board
    if (canCheck) {
      // Base: easy 0 %, medium 8 %, hard 18 %
      // Only worth betting in small pots; in big pots almost always check
      const base = difficulty === 'easy' ? 0 : difficulty === 'medium' ? 0.08 : 0.18;
      if (rand < base * freqMod) {
        const r = tryBet();
        if (r) return r;
      }
      return { action: 'check' };
    }
    // Facing a bet: call cheaply — never re-raise on easy/medium
    const potOdds = toCall / (pot + toCall);
    if (difficulty !== 'hard') {
      const thresh = difficulty === 'easy' ? 0.18 : 0.25;
      return potOdds < thresh ? { action: 'call' } : { action: 'fold' };
    }
    return potOdds < 0.33 ? { action: 'call' } : { action: 'fold' };
  }

  if (handRank >= 1) {
    // Two pair or one pair — marginal hand; check or call very cheaply, never bet
    if (canCheck) return { action: 'check' };
    const potOdds = toCall / (pot + toCall);
    const thresh = difficulty === 'easy' ? 0.10 : difficulty === 'hard' ? 0.18 : 0.12;
    if (potOdds < thresh) return { action: 'call' };
    if (bluff) return { action: 'call' };
    return { action: 'fold' };
  }

  // High card — check or fold; hard bots bluff occasionally in small pots only
  if (canCheck) {
    if (bluff && isAggressive && difficulty === 'hard' && smallPot) {
      const r = tryBet();
      if (r) return r;
    }
    return { action: 'check' };
  }
  if (bluff && rand < 0.04 && difficulty === 'hard') return { action: 'call' };
  return { action: 'fold' };
}
