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

  // Helper: make a meaningful raise — at least 2× the current bet, capped at stack.
  // This prevents min-raise spam: if we can't raise meaningfully, we don't raise at all.
  const meaningfulRaise = (pct: number): { action: 'raise'; amount: number } | null => {
    const target = Math.min(
      Math.max(Math.floor(pot * pct), Math.floor(gs.currentBet * 2.2)),
      bot.chips + bot.currentBet,
    );
    // Must be a real raise — at least 2× current bet (unless current bet is 0)
    const minMeaningful = gs.currentBet > 0
      ? Math.floor(gs.currentBet * 2.0)
      : gs.minRaise;
    if (target >= gs.currentBet + gs.minRaise && target >= minMeaningful) {
      return { action: 'raise', amount: target };
    }
    return null;
  };

  if (handRank >= 6) {
    // Full house+: bet for value
    if (canCheck) {
      // Easy: bet only half the time, modest sizing
      // Medium: bet 60% of the time
      // Hard: almost always bet
      const betChance = difficulty === 'easy' ? 0.50 : difficulty === 'medium' ? 0.60 : 0.85;
      if (rand < betChance) {
        const r = meaningfulRaise(isAggressive ? 0.60 : 0.45);
        if (r) return r;
      }
      return { action: 'check' };
    }
    // Facing a bet: easy always calls; medium calls most of the time; hard sometimes re-raises
    if (difficulty === 'easy') return { action: 'call' };
    if (difficulty === 'medium' || rand < 0.60) return { action: 'call' };
    // Hard + aggressive only: re-raise to ~2.2× current bet
    const r = meaningfulRaise(0.65);
    if (r) return r;
    return { action: 'call' };
  }

  if (handRank >= 4) {
    // Straight / flush: decent hands — bet selectively, never re-raise on easy/medium
    if (canCheck) {
      // Easy: never bets; Medium: rarely (20%); Hard: sometimes (35%)
      const betChance = difficulty === 'easy' ? 0 : difficulty === 'medium' ? 0.20 : 0.35;
      if (rand < betChance) {
        const r = meaningfulRaise(0.40);
        if (r) return r;
      }
      return { action: 'check' };
    }
    // Facing a bet — easy/medium: call with decent pot odds, otherwise fold; never re-raise
    if (difficulty !== 'hard') {
      const potOdds = toCall / (pot + toCall);
      if (potOdds < (difficulty === 'easy' ? 0.22 : 0.30)) return { action: 'call' };
      return { action: 'fold' };
    }
    // Hard: call, or rarely raise
    if (rand < 0.75) return { action: 'call' };
    const r = meaningfulRaise(0.55);
    if (r) return r;
    return { action: 'call' };
  }

  if (handRank >= 3) {
    // Set / trips: strong but not monster — check or call; easy/medium never bets
    if (canCheck) {
      // Easy: always check; Medium: very rarely bets (10%); Hard: sometimes (25%)
      const betChance = difficulty === 'easy' ? 0 : difficulty === 'medium' ? 0.10 : 0.25;
      if (rand < betChance) {
        const r = meaningfulRaise(0.35);
        if (r) return r;
      }
      return { action: 'check' };
    }
    // Facing a bet: call cheaply; easy/medium never re-raise
    if (difficulty !== 'hard') {
      const potOdds = toCall / (pot + toCall);
      if (potOdds < (difficulty === 'easy' ? 0.20 : 0.28)) return { action: 'call' };
      return { action: 'fold' };
    }
    // Hard: call most of the time
    const potOdds = toCall / (pot + toCall);
    if (potOdds < 0.35 || rand < 0.25) return { action: 'call' };
    return { action: 'fold' };
  }

  if (handRank >= 1) {
    // Two pair / one pair: check or call cheaply, never raise
    if (canCheck) return { action: 'check' };
    const potOdds = toCall / (pot + toCall);
    const callThreshold = difficulty === 'easy' ? 0.10 : difficulty === 'hard' ? 0.20 : 0.13;
    if (potOdds < callThreshold) return { action: 'call' };
    if (bluff) return { action: 'call' };
    return { action: 'fold' };
  }

  // High card: check or fold — only hard bots bluff occasionally
  if (canCheck) {
    if (bluff && isAggressive && difficulty === 'hard') {
      const r = meaningfulRaise(0.35);
      if (r) return r;
    }
    return { action: 'check' };
  }
  if (bluff && rand < 0.04 && difficulty === 'hard') return { action: 'call' };
  return { action: 'fold' };
}
