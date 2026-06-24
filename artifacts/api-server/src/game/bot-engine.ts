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

  if (handRank >= 6) {
    // Full house+: bet for value, but not always re-raise
    if (canCheck) {
      // Bet 50–65% pot (down from 75%)
      const bet = Math.min(Math.floor(pot * (isAggressive ? 0.65 : 0.5)), bot.chips + bot.currentBet);
      if (bet >= gs.currentBet + gs.minRaise) return { action: 'raise', amount: bet };
      return { action: 'check' };
    }
    // Facing a bet: call most of the time; only re-raise if aggressive and not already a re-raise
    if (facingRaise && !isAggressive) return { action: 'call' };
    if (facingRaise && rand < 0.5) return { action: 'call' };
    const raise = Math.min(Math.floor(pot * (isAggressive ? 0.7 : 0.5) + bot.currentBet), bot.chips + bot.currentBet);
    if (raise >= gs.currentBet + gs.minRaise) return { action: 'raise', amount: raise };
    return { action: 'call' };
  }

  if (handRank >= 3) {
    // Two pair / straight / flush / set: bet occasionally, call more
    if (canCheck) {
      // Reduce betting frequency significantly (was 50–70%, now 25–45%)
      const betChance = isAggressive ? 0.45 : (difficulty === 'hard' ? 0.4 : 0.25);
      if (rand < betChance) {
        const bet = Math.min(Math.floor(pot * 0.4), bot.chips + bot.currentBet);
        if (bet >= gs.currentBet + gs.minRaise) return { action: 'raise', amount: bet };
      }
      return { action: 'check' };
    }
    // Facing a bet — mostly call, never re-raise with medium/easy
    if (facingRaise && difficulty !== 'hard') return { action: 'call' };
    const potOdds = toCall / (pot + toCall);
    const potOddsThreshold = difficulty === 'easy' ? 0.20 : difficulty === 'hard' ? 0.35 : 0.28;
    if (potOdds < potOddsThreshold) return { action: 'call' };
    if (rand < (difficulty === 'easy' ? 0.12 : difficulty === 'hard' ? 0.30 : 0.22)) return { action: 'call' };
    return { action: 'fold' };
  }

  if (handRank >= 1) {
    // One pair: check or call cheaply, never raise
    if (canCheck) return { action: 'check' };
    const potOdds = toCall / (pot + toCall);
    if (potOdds < (difficulty === 'easy' ? 0.10 : difficulty === 'hard' ? 0.22 : 0.15)) return { action: 'call' };
    if (bluff) return { action: 'call' };
    return { action: 'fold' };
  }

  // High card: very cautious — check or fold
  if (canCheck) {
    // Only aggressive hard bots bluff with high card
    if (bluff && isAggressive && difficulty === 'hard') {
      const bet = Math.min(Math.floor(pot * 0.35), bot.chips + bot.currentBet);
      if (bet >= gs.currentBet + gs.minRaise) return { action: 'raise', amount: bet };
    }
    return { action: 'check' };
  }
  if (bluff && rand < 0.04 && difficulty === 'hard') return { action: 'call' };
  return { action: 'fold' };
}
