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

  // Difficulty modifiers
  // easy: bots play worse (fold more, raise less, call with bad hands less)
  // hard: bots play better (more aggressive, smarter bluffs)
  let isAggressive: boolean;
  let isPassive: boolean;
  let bluffRate: number;
  let strengthPenalty: number; // subtract from hand strength for easy bots

  if (difficulty === 'easy') {
    isAggressive = false;
    isPassive = seed % 10 <= 7; // 80% passive
    bluffRate = 0.03;
    strengthPenalty = 3; // easy bots heavily undervalue their hands
  } else if (difficulty === 'hard') {
    isAggressive = seed % 10 >= 5; // 50% aggressive
    isPassive = seed % 10 <= 1;
    bluffRate = 0.18;
    strengthPenalty = 0;
  } else {
    // medium (default)
    isAggressive = seed % 10 >= 8; // 20% aggressive
    isPassive = seed % 10 <= 3;   // 40% passive
    bluffRate = 0.07;
    strengthPenalty = 1;
  }

  const rand = Math.random();
  const bluff = rand < bluffRate;

  // Easy bots fold more often when facing a raise
  if (difficulty === 'easy' && !canCheck && rand < 0.22) return { action: 'fold' };

  // ── PRE-FLOP ────────────────────────────────────────────────────────────
  if (gs.phase === 'preflop') {
    const rawStrength = preflopStrength(bot.holeCards);
    const strength = Math.max(0, rawStrength - strengthPenalty);
    const stackRatio = bot.chips / room.startingChips;

    // Short stack shove — only with genuinely strong hands (easy/medium bots almost never do this)
    const allinStrengthThreshold = difficulty === 'hard' ? 7 : difficulty === 'medium' ? 9 : 10;
    if (stackRatio < 0.12 && strength >= allinStrengthThreshold) return { action: 'all-in' };

    if (strength >= 9) {
      const target = Math.min(Math.floor(gs.currentBet * (isAggressive ? 3 : 2)), bot.chips + bot.currentBet);
      if (target >= gs.currentBet + gs.minRaise) return { action: 'raise', amount: target };
      return { action: 'call' };
    }

    if (strength >= 7) {
      if (rand < (isAggressive ? 0.75 : (difficulty === 'easy' ? 0.25 : 0.45))) {
        const target = Math.min(Math.floor(gs.currentBet * 2.5), bot.chips + bot.currentBet);
        if (target >= gs.currentBet + gs.minRaise) return { action: 'raise', amount: target };
      }
      return { action: 'call' };
    }

    if (strength >= 5) {
      if (isAggressive && rand < 0.25) {
        const target = Math.min(Math.floor(gs.currentBet * 2), bot.chips + bot.currentBet);
        if (target >= gs.currentBet + gs.minRaise) return { action: 'raise', amount: target };
      }
      const callRatio = toCall / Math.max(bot.chips, 1);
      // Call if it's cheap relative to stack, or always when free
      if (callRatio < (difficulty === 'easy' ? 0.2 : 0.38) || canCheck) return canCheck ? { action: 'check' } : { action: 'call' };
      return { action: 'fold' };
    }

    if (strength >= 3) {
      if (canCheck) return { action: 'check' };
      // Call min-raises and limps (up to 3× BB); fold bigger raises
      if (bluff || toCall <= room.bigBlind * 3) return { action: 'call' };
      return { action: 'fold' };
    }

    // Weak hands (strength 2): limp or call very small bets, occasionally call a small raise
    if (canCheck) return { action: 'check' };
    if (toCall <= room.bigBlind) return { action: 'call' }; // always limp
    if ((bluff || rand < 0.25) && toCall <= room.bigBlind * 2) return { action: 'call' };
    return { action: 'fold' };
  }

  // ── POST-FLOP ────────────────────────────────────────────────────────────
  const allCards = [...bot.holeCards, ...gs.communityCards];
  const hand = evaluateBestHand(allCards, room.mode);
  const handRank = Math.max(0, hand.rank - strengthPenalty);
  const pot = gs.pot;
  const stackRatio = bot.chips / room.startingChips;

  // Short stack post-flop shove — require much stronger hands for non-hard bots
  const postFlopAllinThreshold = difficulty === 'hard' ? 2 : difficulty === 'medium' ? 5 : 7;
  if (stackRatio < 0.10 && handRank >= postFlopAllinThreshold) return { action: 'all-in' };

  if (handRank >= 6) {
    // Full house+: always aggressive
    if (canCheck) {
      const bet = Math.min(Math.floor(pot * 0.75), bot.chips + bot.currentBet);
      if (bet >= gs.currentBet + gs.minRaise) return { action: 'raise', amount: bet };
      return { action: 'check' };
    }
    if (!isPassive || rand < 0.5) {
      const raise = Math.min(Math.floor(pot * (isAggressive ? 1.0 : 0.6) + bot.currentBet), bot.chips + bot.currentBet);
      if (raise >= gs.currentBet + gs.minRaise) return { action: 'raise', amount: raise };
    }
    return { action: 'call' };
  }

  if (handRank >= 3) {
    // Two pair / straight / flush / set: bet medium
    if (canCheck) {
      if (rand < (isAggressive ? 0.7 : 0.5)) {
        const bet = Math.min(Math.floor(pot * 0.5), bot.chips + bot.currentBet);
        if (bet >= gs.currentBet + gs.minRaise) return { action: 'raise', amount: bet };
      }
      return { action: 'check' };
    }
    const potOdds = toCall / (pot + toCall);
    const potOddsThreshold = difficulty === 'easy' ? 0.22 : difficulty === 'hard' ? 0.38 : 0.30;
    if (potOdds < potOddsThreshold) return { action: 'call' };
    if (rand < (difficulty === 'easy' ? 0.18 : difficulty === 'hard' ? 0.38 : 0.28)) return { action: 'call' };
    return { action: 'fold' };
  }

  if (handRank >= 1) {
    // One pair: cautious
    if (canCheck) return { action: 'check' };
    const potOdds = toCall / (pot + toCall);
    if (potOdds < (difficulty === 'easy' ? 0.12 : difficulty === 'hard' ? 0.25 : 0.18)) return { action: 'call' };
    if (bluff) return { action: 'call' };
    return { action: 'fold' };
  }

  // High card: very cautious
  if (canCheck) {
    if (bluff && isAggressive) {
      const bet = Math.min(Math.floor(pot * 0.4), bot.chips + bot.currentBet);
      if (bet >= gs.currentBet + gs.minRaise) return { action: 'raise', amount: bet };
    }
    return { action: 'check' };
  }
  if (bluff && rand < 0.06) return { action: 'call' };
  return { action: 'fold' };
}
