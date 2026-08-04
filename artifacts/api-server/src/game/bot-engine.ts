import { Room, Player, Card, HAND_RANKS, RANK_VALUE } from './types.js';
import { evaluateBestHand } from './evaluator.js';

// ────────────────────────────────────────────────────────────────────────────
// ZlingPoker bot brain
//
// Design goals (per product direction): bots should feel like they're
// *thinking*, not rolling dice against fixed thresholds. That means:
//  - Hand strength is read on the REAL hand-rank scale (HAND_RANKS), with
//    draws (flush/straight outs) factored in, not just made hands.
//  - Each bot has a stable personality (aggression, tightness, bluff
//    frequency, deception/slow-play) seeded from its id, so the same bot
//    plays consistently across a session but tables feel varied.
//  - "Aggressive" bots bluff and semi-bluff with believable sizing and
//    frequency — not by spewing chips randomly. "Easy" bots are tight/
//    straightforward, not incoherent.
//  - Position, opponent count, and continuation-bet context all shift
//    decisions, the way a person actually adjusts.
//  - Bet sizing has human jitter instead of landing on suspiciously round
//    numbers every time.
//  - Decision "thinking time" scales with how close/important the decision
//    is, so bots don't snap-decide huge river bluffs in 700ms.
// ────────────────────────────────────────────────────────────────────────────

const RANK_ORDER: Record<string, number> = {
  '2': 2, '3': 3, '4': 4, '5': 5, '6': 6, '7': 7, '8': 8,
  '9': 9, '10': 10, 'J': 11, 'Q': 12, 'K': 13, 'A': 14,
};

export interface BotDecision {
  action: 'fold' | 'check' | 'call' | 'raise' | 'all-in';
  amount?: number;
  /** Suggested "thinking time" in ms — bigger for tougher/bigger decisions. */
  thinkMs: number;
}

// ── Preflop hand strength (0-10) ────────────────────────────────────────────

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

// ── Personality ──────────────────────────────────────────────────────────────

interface Personality {
  /** Overall willingness to bet/raise for value and to apply pressure. */
  aggression: number;
  /** Preflop/postflop selectivity — higher folds more marginal spots. */
  tightness: number;
  /** How often it represents a hand it doesn't have. */
  bluffFactor: number;
  /** How often it slow-plays monsters / disguises strength. */
  deception: number;
  /** Bet-size randomness, as a fraction (e.g. 0.3 = ±15%). */
  sizeJitter: number;
}

function seedOf(bot: Player): number {
  let h = 0;
  for (const c of bot.id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return h;
}

// Deterministic 0..1 pseudo-random streams derived from a single seed,
// decorrelated via distinct odd multipliers so a bot's aggression and
// tightness don't move in lockstep.
function hashUnit(seed: number, salt: number): number {
  const x = Math.sin(seed * 12.9898 + salt * 78.233) * 43758.5453;
  return x - Math.floor(x);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function getPersonality(bot: Player, difficulty: 'easy' | 'medium' | 'hard'): Personality {
  const seed = seedOf(bot);
  const a = hashUnit(seed, 1);
  const b = hashUnit(seed, 2);
  const c = hashUnit(seed, 3);
  const d = hashUnit(seed, 4);

  if (difficulty === 'easy') {
    // Tight and straightforward, not "bad" — an easy bot is smart within a
    // narrow, honest range: it bets what it has, folds what it doesn't.
    return {
      aggression: lerp(0.15, 0.35, a),
      tightness: lerp(0.55, 0.80, b),
      bluffFactor: lerp(0.03, 0.09, c),
      deception: lerp(0.05, 0.18, d),
      sizeJitter: 0.18,
    };
  }
  if (difficulty === 'hard') {
    // Wide personality spread so a table of "hard" bots doesn't feel like
    // one bot copy-pasted six times — some are LAGs, some are trappy rocks.
    return {
      aggression: lerp(0.45, 0.90, a),
      tightness: lerp(0.20, 0.50, b),
      bluffFactor: lerp(0.16, 0.32, c),
      deception: lerp(0.35, 0.60, d),
      sizeJitter: 0.32,
    };
  }
  // medium
  return {
    aggression: lerp(0.28, 0.55, a),
    tightness: lerp(0.38, 0.62, b),
    bluffFactor: lerp(0.08, 0.16, c),
    deception: lerp(0.18, 0.35, d),
    sizeJitter: 0.24,
  };
}

// ── Table context helpers ───────────────────────────────────────────────────

function countActiveOpponents(room: Room, bot: Player): number {
  return room.players.filter(p => p.seatIndex >= 0 && !p.folded && p.id !== bot.id).length;
}

/** 0 = worst position (acts first), 1 = best position (button / acts last). */
function getPositionFactor(room: Room, bot: Player): number {
  const gs = room.gameState!;
  const seated = room.players
    .filter(p => p.seatIndex >= 0 && !p.folded)
    .sort((x, y) => x.seatIndex - y.seatIndex);
  const n = seated.length;
  if (n <= 1) return 0.5;
  const dealerIdx = seated.findIndex(p => p.seatIndex === gs.dealerSeatIndex);
  const botIdx = seated.findIndex(p => p.id === bot.id);
  if (dealerIdx === -1 || botIdx === -1) return 0.5;
  const dist = (botIdx - dealerIdx + n) % n; // 0 = the button itself
  return 1 - dist / n;
}

// ── Draw detection (flush / straight outs) ──────────────────────────────────

interface DrawInfo {
  flushDraw: boolean;
  straightDraw: 'oesd' | 'gutshot' | null;
}

function analyzeDraws(allCards: Card[]): DrawInfo {
  const suitCounts: Record<string, number> = {};
  for (const c of allCards) {
    if (c.suit === 'joker') continue;
    suitCounts[c.suit] = (suitCounts[c.suit] ?? 0) + 1;
  }
  const flushDraw = Object.values(suitCounts).some(n => n === 4);

  const vals = new Set<number>();
  for (const c of allCards) {
    const v = RANK_VALUE[c.rank];
    if (v === undefined) continue;
    vals.add(v);
    if (v === 14) vals.add(1); // ace plays low too
  }

  let straightDraw: 'oesd' | 'gutshot' | null = null;
  for (let low = 1; low <= 10; low++) {
    const window = [low, low + 1, low + 2, low + 3, low + 4];
    const present = window.filter(v => vals.has(v));
    if (present.length === 4) {
      const missing = window.find(v => !vals.has(v))!;
      if (missing === low || missing === low + 4) {
        straightDraw = 'oesd';
      } else if (straightDraw !== 'oesd') {
        straightDraw = 'gutshot';
      }
    }
  }
  return { flushDraw, straightDraw };
}

// ── Bet sizing ───────────────────────────────────────────────────────────────

function roundChipAmount(n: number, bigBlind: number): number {
  const unit = bigBlind >= 20 ? 5 : bigBlind >= 4 ? 2 : 1;
  return Math.max(unit, Math.round(n / unit) * unit);
}

/** Build a human-ish bet/raise target: a pot fraction with jitter, floored at a meaningful size. */
function computeBetTarget(room: Room, bot: Player, potFraction: number, jitter: number): number {
  const gs = room.gameState!;
  const jitterMult = 1 + (Math.random() - 0.5) * jitter;
  const raw = gs.pot * potFraction * jitterMult;
  const minMeaningful = gs.currentBet > 0 ? gs.currentBet * 1.8 : gs.minRaise;
  let target = Math.max(raw, minMeaningful);
  target = roundChipAmount(target, room.bigBlind);
  target = Math.min(target, bot.chips + bot.currentBet);
  return target;
}

/** Attempt to turn a target *total* bet into a valid raise action, falling back to a short-stack shove. */
function tryRaiseTo(room: Room, bot: Player, target: number): BotDecision | null {
  const gs = room.gameState!;
  const stackTotal = bot.chips + bot.currentBet;
  if (target >= gs.currentBet + gs.minRaise && target > bot.currentBet) {
    return { action: 'raise', amount: Math.min(target, stackTotal), thinkMs: 0 };
  }
  // Can't make a full raise but could jam for less — only worth it if that's most of our stack.
  if (stackTotal <= gs.currentBet + gs.minRaise && stackTotal > gs.currentBet) {
    return { action: 'raise', amount: stackTotal, thinkMs: 0 };
  }
  return null;
}

// ── Thinking time ───────────────────────────────────────────────────────────

/**
 * Humans snap-decide easy folds/checks and pause on real decisions — close
 * calls, big bluffs, big value bets. `closeness` is 0 (trivial) to 1 (agonizing).
 */
function thinkTime(closeness: number, isBigDecision: boolean): number {
  const base = 550 + closeness * 1900;
  const bigBonus = isBigDecision ? 500 + Math.random() * 700 : 0;
  const jitter = Math.random() * 500;
  return Math.round(Math.min(4800, base + bigBonus + jitter));
}

function finish(action: BotDecision['action'], amount: number | undefined, closeness: number, isBigDecision = false): BotDecision {
  return { action, amount, thinkMs: thinkTime(closeness, isBigDecision) };
}

// ── Main entry point ─────────────────────────────────────────────────────────

export function decideBotAction(room: Room, bot: Player): BotDecision {
  const gs = room.gameState!;
  const toCall = gs.currentBet - bot.currentBet;
  const canCheck = toCall === 0;
  const difficulty = room.botDifficulty ?? 'medium';
  const personality = getPersonality(bot, difficulty);
  const numOpponents = countActiveOpponents(room, bot);
  const posFactor = getPositionFactor(room, bot);
  const stackRatio = bot.chips / Math.max(room.startingChips, 1);
  const facingRaise = !canCheck && gs.currentBet > gs.bigBlind * 2;
  const unopenedPot = gs.currentBet <= gs.bigBlind; // nobody has raised yet

  const rand = Math.random();
  const bluff = rand < personality.bluffFactor;

  // ── PRE-FLOP ────────────────────────────────────────────────────────────
  if (gs.phase === 'preflop') {
    const rawStrength = preflopStrength(bot.holeCards);
    // Position and personality nudge the *effective* strength: in position and
    // loose bots play a wider range; tight bots and early position need more.
    const effectiveStrength = rawStrength
      + (posFactor - 0.5) * 1.6
      - (personality.tightness - 0.45) * 2.2
      - (numOpponents - 1) * 0.12; // wider fields call for tighter continues

    // Short-stack shove: personality/aggression widens the shoving range.
    const allinThreshold = 8.4 - personality.aggression * 1.6;
    if (stackRatio < 0.14 && effectiveStrength >= allinThreshold) {
      return finish('all-in', undefined, 0.3, true);
    }

    // Late-position steal: nobody has entered the pot, we're in position,
    // and the bot is willing to apply pressure — raise with a wider range.
    if (unopenedPot && !facingRaise && posFactor > 0.65 && rawStrength >= 3
      && rand < personality.aggression * 0.5) {
      const mult = 2.0 + personality.aggression * 0.6;
      const raiseAmt = Math.min(
        roundChipAmount(Math.max(gs.bigBlind * mult, gs.currentBet + gs.minRaise), room.bigBlind),
        bot.chips + bot.currentBet,
      );
      const r = tryRaiseTo(room, bot, raiseAmt);
      if (r) return { ...r, thinkMs: thinkTime(0.3, false) };
    }

    if (effectiveStrength >= 8.5) {
      // Premium — build a pot, but disguise it sometimes when re-raised.
      if (facingRaise && rand < personality.deception * 0.9) {
        return finish('call', undefined, 0.35);
      }
      const mult = 2.1 + personality.aggression * 0.7 + (Math.random() - 0.5) * 0.3;
      const target = Math.min(roundChipAmount(gs.currentBet * mult, room.bigBlind), bot.chips + bot.currentBet);
      const r = tryRaiseTo(room, bot, target);
      if (r) return { ...r, thinkMs: thinkTime(0.25, true) };
      return finish('call', undefined, 0.2);
    }

    if (effectiveStrength >= 6.5) {
      const raiseChance = facingRaise
        ? personality.aggression * 0.35
        : 0.25 + personality.aggression * 0.5 + (posFactor - 0.5) * 0.3;
      if (rand < raiseChance) {
        const mult = 2.0 + personality.aggression * 0.4;
        const target = Math.min(roundChipAmount(gs.currentBet * mult, room.bigBlind), bot.chips + bot.currentBet);
        const r = tryRaiseTo(room, bot, target);
        if (r) return { ...r, thinkMs: thinkTime(0.45, false) };
      }
      return canCheck ? finish('check', undefined, 0.2) : finish('call', undefined, 0.45);
    }

    if (effectiveStrength >= 4.5) {
      if (!facingRaise && rand < personality.aggression * 0.22 * (0.5 + posFactor)) {
        const mult = 1.9;
        const target = Math.min(roundChipAmount(gs.currentBet * mult, room.bigBlind), bot.chips + bot.currentBet);
        const r = tryRaiseTo(room, bot, target);
        if (r) return { ...r, thinkMs: thinkTime(0.6, false) };
      }
      if (canCheck) return finish('check', undefined, 0.2);
      const callRatio = toCall / Math.max(bot.chips, 1);
      const priceOk = callRatio < 0.16 + personality.aggression * 0.18 - personality.tightness * 0.08;
      if (priceOk) return finish('call', undefined, 0.55);
      return finish('fold', undefined, 0.5);
    }

    if (effectiveStrength >= 2.6) {
      // Speculative hands (suited connectors, small pairs): worth a cheap
      // look, especially multiway and in position for implied odds.
      if (canCheck) return finish('check', undefined, 0.15);
      const cheapCap = room.bigBlind * (2 + Math.floor(posFactor * 2) + (numOpponents >= 3 ? 1 : 0));
      if (toCall <= cheapCap) return finish('call', undefined, 0.5);
      if (bluff && toCall <= cheapCap * 1.5) return finish('call', undefined, 0.6);
      return finish('fold', undefined, 0.4);
    }

    // Trash: fold to anything but a totally free look.
    if (canCheck) return finish('check', undefined, 0.1);
    if (toCall <= gs.bigBlind * 0.6) return finish('call', undefined, 0.3);
    if (bluff && toCall <= gs.bigBlind * 1.5 && posFactor > 0.6) return finish('call', undefined, 0.5);
    return finish('fold', undefined, 0.15);
  }

  // ── POST-FLOP ────────────────────────────────────────────────────────────
  const allCards = [...bot.holeCards, ...gs.communityCards];
  const hand = evaluateBestHand(allCards, room.mode);
  const draws = hand.rank < HAND_RANKS.STRAIGHT ? analyzeDraws(allCards) : { flushDraw: false, straightDraw: null };
  const pot = gs.pot;
  const potInBB = pot / Math.max(gs.bigBlind, 1);
  const smallPot = potInBB < 6;
  const bigPot = potInBB > 22;

  // Short-stack shove post-flop — require real strength.
  const postFlopAllinThreshold = HAND_RANKS.THREE_OF_A_KIND - personality.aggression * 120;
  if (stackRatio < 0.10 && hand.rank >= postFlopAllinThreshold) {
    return finish('all-in', undefined, 0.3, true);
  }

  // Continuation bet: bot was the last aggressor and nobody has bet this
  // street yet — represent strength regardless of what we actually hold,
  // but back off in multiway pots where a c-bet is much less credible.
  const isContinuationSpot = canCheck && gs.lastAggressorSeatIndex === bot.seatIndex;
  const cbetFactor = numOpponents === 1 ? 1 : numOpponents === 2 ? 0.65 : 0.35;

  // Rough equity estimate (0..1) folding in draws and opponent count.
  let equity: number;
  let tierLabel: 'monster' | 'strong' | 'decent' | 'marginal' | 'weakPair' | 'draw' | 'air';
  if (hand.rank >= HAND_RANKS.FULL_HOUSE) {
    equity = 0.90 + Math.random() * 0.09;
    tierLabel = 'monster';
  } else if (hand.rank >= HAND_RANKS.STRAIGHT) {
    equity = 0.76 + Math.random() * 0.12;
    tierLabel = 'strong';
  } else if (hand.rank >= HAND_RANKS.THREE_OF_A_KIND) {
    equity = 0.60 + Math.random() * 0.12 - (numOpponents - 1) * 0.03;
    tierLabel = 'decent';
  } else if (hand.rank >= HAND_RANKS.TWO_PAIR) {
    equity = 0.46 + Math.random() * 0.12 - (numOpponents - 1) * 0.06;
    tierLabel = 'marginal';
  } else if (hand.rank >= HAND_RANKS.ONE_PAIR) {
    const kicker = hand.tiebreakers[0] ?? 7;
    const topPairBonus = kicker >= 12 ? 0.08 : kicker >= 9 ? 0.02 : -0.05;
    equity = 0.30 + topPairBonus + Math.random() * 0.10 - (numOpponents - 1) * 0.07;
    tierLabel = 'weakPair';
  } else if (draws.flushDraw || draws.straightDraw) {
    const outsBonus = draws.flushDraw ? 0.20 : draws.straightDraw === 'oesd' ? 0.15 : 0.09;
    equity = 0.16 + outsBonus - (numOpponents - 1) * 0.03;
    tierLabel = 'draw';
  } else {
    equity = 0.08 + Math.random() * 0.06 - (numOpponents - 1) * 0.015;
    tierLabel = 'air';
  }
  equity = Math.max(0.02, Math.min(0.99, equity));

  const hasDraw = draws.flushDraw || draws.straightDraw !== null;
  const isBigPotDecision = pot > room.startingChips * 0.25 || (!canCheck && toCall > bot.chips * 0.4);

  if (canCheck) {
    // Decide whether to bet, and how often, based on tier + personality + context.
    let betFreq: number;
    switch (tierLabel) {
      case 'monster': betFreq = 0.55 + personality.aggression * 0.3; break;
      case 'strong': betFreq = 0.45 + personality.aggression * 0.3; break;
      case 'decent': betFreq = 0.30 + personality.aggression * 0.3; break;
      case 'marginal': betFreq = 0.14 + personality.aggression * 0.22; break;
      case 'weakPair': betFreq = 0.06 + personality.aggression * 0.16; break;
      case 'draw': betFreq = personality.aggression * 0.38; break; // semi-bluff
      default: betFreq = personality.bluffFactor * 0.9; break; // pure bluff
    }
    betFreq *= smallPot ? 1.2 : bigPot ? 0.55 : 1.0;
    if (isContinuationSpot) betFreq = Math.max(betFreq, 0.5 * cbetFactor + betFreq * 0.4);

    // Slow-play monsters sometimes to keep weaker hands in the pot.
    if (tierLabel === 'monster' && !bigPot && rand < personality.deception * 0.5) {
      return finish('check', undefined, 0.4);
    }

    if (rand < betFreq) {
      const potFraction = tierLabel === 'monster' || tierLabel === 'strong'
        ? (smallPot ? 0.72 : bigPot ? 0.40 : 0.58)
        : tierLabel === 'draw' || tierLabel === 'air'
        ? (0.45 + personality.aggression * 0.25) // bluffs sized like value bets
        : (smallPot ? 0.55 : 0.35);
      const target = computeBetTarget(room, bot, potFraction, personality.sizeJitter);
      const r = tryRaiseTo(room, bot, target);
      if (r) {
        const closeness = tierLabel === 'air' || tierLabel === 'draw' ? 0.7 : 0.3;
        return { ...r, thinkMs: thinkTime(closeness, isBigPotDecision) };
      }
    }
    return finish('check', undefined, tierLabel === 'air' ? 0.15 : 0.25);
  }

  // Facing a bet.
  const potOdds = toCall / (pot + toCall);
  // Hard bots price things closer to the real number; easy bots want a
  // bigger safety margin (they're cautious/honest, not clueless).
  const marginByDifficulty = difficulty === 'easy' ? 0.09 : difficulty === 'hard' ? 0.02 : 0.05;
  // Draws get an implied-odds discount — worth chasing a bit past raw pot odds.
  const impliedOddsBonus = hasDraw ? 0.06 + stackRatio * 0.05 : 0;
  const requiredEquity = potOdds + marginByDifficulty - impliedOddsBonus;
  const margin = equity - requiredEquity;

  // Strong value raise: well ahead of what's required, personality decides
  // whether to just call (deception/trap) or push the edge.
  if (margin > 0.28 && (tierLabel === 'monster' || tierLabel === 'strong' || tierLabel === 'decent')) {
    if (rand < personality.deception * 0.4 && !bigPot) {
      return finish('call', undefined, 0.3);
    }
    if (rand < 0.25 + personality.aggression * 0.45) {
      const potFraction = bigPot ? 0.45 : 0.65;
      const target = computeBetTarget(room, bot, potFraction, personality.sizeJitter);
      const r = tryRaiseTo(room, bot, target);
      if (r) return { ...r, thinkMs: thinkTime(0.35, isBigPotDecision) };
    }
    return finish('call', undefined, 0.25);
  }

  // Semi-bluff raise with a real draw — sized identically to a value raise
  // so it isn't a tell, but at a lower, position/aggression-gated frequency.
  if (tierLabel === 'draw' && numOpponents <= 2 && rand < personality.aggression * 0.28 * (0.6 + posFactor)) {
    const target = computeBetTarget(room, bot, 0.6, personality.sizeJitter);
    const r = tryRaiseTo(room, bot, target);
    if (r) return { ...r, thinkMs: thinkTime(0.6, isBigPotDecision) };
  }

  if (margin > 0) {
    return finish('call', undefined, Math.max(0.15, 0.6 - margin));
  }

  // Behind the required price — usually fold, but bluff-catch/bluff-raise
  // at a rate scaled by personality, position, and field size (harder to
  // bluff through a crowd, so tighten up multiway).
  const bluffCallChance = personality.bluffFactor * (numOpponents === 1 ? 1.0 : numOpponents === 2 ? 0.5 : 0.15)
    * (0.6 + posFactor * 0.6);
  if (rand < bluffCallChance && toCall < bot.chips * 0.35) {
    return finish('call', undefined, 0.75, isBigPotDecision);
  }

  // Occasional bluff-raise (represent a monster) when heads-up/in position —
  // this is the "aggressive doesn't mean stupid" lever: rare, well-sized,
  // and gated so it doesn't fire into big multiway pots.
  if (numOpponents === 1 && margin > -0.22 && rand < personality.bluffFactor * 0.35 * posFactor) {
    const target = computeBetTarget(room, bot, 0.7, personality.sizeJitter);
    const r = tryRaiseTo(room, bot, target);
    if (r) return { ...r, thinkMs: thinkTime(0.85, true) };
  }

  return finish('fold', undefined, 0.3);
}
