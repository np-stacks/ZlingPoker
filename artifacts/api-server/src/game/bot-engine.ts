import { Room, Player, Card, HAND_RANKS, RANK_VALUE } from './types.js';
import { evaluateBestHand } from './evaluator.js';

// ────────────────────────────────────────────────────────────────────────────
// ZlingPoker Bot Brain — Probabilistic, Archetype-Driven
//
// Core principle: EVERY legal action gets a non-zero weight at every decision
// point. We draw from the weight distribution, not from an if/else chain.
// This means strong hands sometimes check/limp, trash sometimes raises, and
// everything in between is shaped by the archetype's personality parameters.
//
// Archetypes define HOW weights are shifted, not which branch to take:
//  • Nit           — premiums get heavy raise weight, weak hands near-zero
//  • TAG           — balanced raise/call weighting, low variance
//  • LAG           — wide weight spread, loves semi-bluffs
//  • Station       — call weight dominant at almost every spot
//  • Maniac        — raise/all-in weight heavily inflated everywhere
//  • Recreational  — high noise, mixed-up weights, human mistakes
//
// Difficulty controls archetype distribution + a noise multiplier that
// scrambles weights by a fraction — making easy bots truly erratic and
// hard bots more precisely calibrated to their archetype.
// ────────────────────────────────────────────────────────────────────────────

const RANK_ORDER: Record<string, number> = {
  '2': 2, '3': 3, '4': 4, '5': 5, '6': 6, '7': 7, '8': 8,
  '9': 9, '10': 10, 'J': 11, 'Q': 12, 'K': 13, 'A': 14,
};

export interface BotDecision {
  action: 'fold' | 'check' | 'call' | 'raise' | 'all-in';
  amount?: number;
  thinkMs: number;
}

// ── Weighted sampling ─────────────────────────────────────────────────────────
// The whole engine ultimately calls this. Every action at every node has some
// weight — no hard zeroes. That produces the human unpredictability the pure
// if/else approach can't.

type ActionWeights = {
  fold:  number;
  call:  number; // covers "check" when there's nothing to call
  raise: number;
  allin: number;
};

function sampleAction(w: ActionWeights): keyof ActionWeights {
  const safe: ActionWeights = {
    fold:  Math.max(0, w.fold),
    call:  Math.max(0, w.call),
    raise: Math.max(0, w.raise),
    allin: Math.max(0, w.allin),
  };
  const total = safe.fold + safe.call + safe.raise + safe.allin;
  let r = Math.random() * total;
  for (const key of ['fold', 'call', 'raise', 'allin'] as (keyof ActionWeights)[]) {
    r -= safe[key];
    if (r <= 0) return key;
  }
  return 'call';
}

// Add Gaussian-ish noise to every weight. Used to widen the distribution for
// erratic archetypes and low-difficulty games.
function addNoise(w: ActionWeights, noiseLevel: number): ActionWeights {
  const jitter = () => 1 + (Math.random() - 0.5) * noiseLevel * 2;
  return {
    fold:  Math.max(0.01, w.fold  * jitter()),
    call:  Math.max(0.01, w.call  * jitter()),
    raise: Math.max(0.01, w.raise * jitter()),
    allin: Math.max(0.01, w.allin * jitter()),
  };
}

// ── Pre-flop hand strength (0–1 continuous) ───────────────────────────────────
// Rather than discrete tiers, we use a continuous score so weights can scale
// smoothly instead of stepping at integer boundaries.

function preflopStrength(cards: Card[]): number {
  if (cards.length < 2) return 0;
  const [c1, c2] = cards;
  if (c1.rank === 'JOKER' || c2.rank === 'JOKER') return 1.0;

  const r1 = RANK_ORDER[c1.rank] ?? 0;
  const r2 = RANK_ORDER[c2.rank] ?? 0;
  const hi      = Math.max(r1, r2);
  const lo      = Math.min(r1, r2);
  const isPair  = r1 === r2;
  const suited  = c1.suit === c2.suit && c1.suit !== 'joker';
  const gap     = hi - lo;

  // Pairs
  if (isPair) {
    const pairBase = (hi - 2) / 12; // 22=0, AA=1
    return 0.30 + pairBase * 0.70;
  }

  // High-card component (scales from 0 to ~0.6 for AK)
  const hiNorm  = (hi - 2) / 12;    // 0..1
  const loNorm  = (lo - 2) / 12;    // 0..1
  const hiCard  = 0.10 + hiNorm * 0.42;
  const loCard  = 0.00 + loNorm * 0.22;
  const suitBonus    = suited ? 0.06 : 0;
  const connectBonus = gap === 1 ? 0.04 : gap === 2 ? 0.02 : 0;
  const gapPenalty   = gap > 3 ? (gap - 3) * 0.03 : 0;

  const raw = hiCard + loCard + suitBonus + connectBonus - gapPenalty;
  return Math.max(0.01, Math.min(0.92, raw));
}

// ── Archetype profiles ────────────────────────────────────────────────────────

type Archetype = 'nit' | 'tag' | 'lag' | 'station' | 'maniac' | 'rec';

interface Profile {
  archetype: Archetype;
  label: string;
  // Pre-flop raise aggression: multiplier applied to raise weight
  pfRaiseAgg:    number;
  // How steeply strength maps to willingness (higher = tighter range)
  pfStrengthSlope: number;
  // Bluff rate: additive weight given to raise/allin with weak hands
  bluffRate:     number;
  // Call stickiness: multiplier on call weight vs fold (1 = neutral)
  callSticky:    number;
  // Post-flop aggression multiplier (raise/allin weight)
  postflopAgg:   number;
  // Slow-play likelihood: multiplier on check weight with strong made hands
  slowPlay:      number;
  // Preferred bet sizing (pot fraction)
  betSizing:     number;
  // Variance / noise in weight distribution (0 = precise, 1 = chaotic)
  noise:         number;
  // Mistake rate: independent chance to randomly swap action to something suboptimal
  mistakeRate:   number;
}

function seedOf(bot: Player): number {
  let h = 0;
  for (const c of bot.id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return h;
}
function hashUnit(seed: number, salt: number): number {
  const x = Math.sin(seed * 12.9898 + salt * 78.233) * 43758.5453;
  return x - Math.floor(x);
}
function lerp(a: number, b: number, t: number) { return a + (b - a) * t; }
function clamp(v: number, lo: number, hi: number) { return Math.max(lo, Math.min(hi, v)); }

const ARCHETYPE_BASES: Record<Archetype, Omit<Profile, 'mistakeRate'>> = {
  nit: {
    archetype: 'nit',     label: 'The Rock',
    pfRaiseAgg: 1.5,  pfStrengthSlope: 4.0, bluffRate: 0.02,
    callSticky: 0.70, postflopAgg: 0.55,    slowPlay: 0.80,
    betSizing: 0.65,  noise: 0.15,
  },
  tag: {
    archetype: 'tag',     label: 'The Grinder',
    pfRaiseAgg: 1.8,  pfStrengthSlope: 2.8, bluffRate: 0.10,
    callSticky: 1.00, postflopAgg: 0.90,    slowPlay: 1.20,
    betSizing: 0.62,  noise: 0.25,
  },
  lag: {
    archetype: 'lag',     label: 'The Crusher',
    pfRaiseAgg: 2.6,  pfStrengthSlope: 1.6, bluffRate: 0.25,
    callSticky: 1.30, postflopAgg: 1.60,    slowPlay: 1.50,
    betSizing: 0.72,  noise: 0.35,
  },
  station: {
    archetype: 'station', label: 'The Caller',
    pfRaiseAgg: 0.3,  pfStrengthSlope: 0.8, bluffRate: 0.02,
    callSticky: 4.50, postflopAgg: 0.25,    slowPlay: 0.30,
    betSizing: 0.42,  noise: 0.20,
  },
  maniac: {
    archetype: 'maniac',  label: 'The Spewer',
    pfRaiseAgg: 4.0,  pfStrengthSlope: 0.6, bluffRate: 0.55,
    callSticky: 1.80, postflopAgg: 3.00,    slowPlay: 0.60,
    betSizing: 0.92,  noise: 0.55,
  },
  rec: {
    archetype: 'rec',     label: 'The Casual',
    pfRaiseAgg: 1.0,  pfStrengthSlope: 2.0, bluffRate: 0.12,
    callSticky: 1.40, postflopAgg: 0.80,    slowPlay: 1.00,
    betSizing: 0.54,  noise: 0.50,
  },
};

// Difficulty pools (repeated entry = higher weight)
const POOLS: Record<string, Archetype[]> = {
  easy:   ['station', 'station', 'rec', 'rec', 'maniac', 'nit', 'rec'],
  medium: ['rec', 'rec', 'tag', 'lag', 'nit', 'station', 'tag', 'maniac'],
  hard:   ['tag', 'tag', 'lag', 'lag', 'tag', 'nit', 'lag'],
};

function getProfile(bot: Player, difficulty: 'easy' | 'medium' | 'hard'): Profile {
  const seed = seedOf(bot);
  const pool = POOLS[difficulty];
  const archetype = pool[Math.floor(hashUnit(seed, 99) * pool.length)];
  const base = ARCHETYPE_BASES[archetype];

  // Per-bot jitter so two LAGs at the same table feel different
  const j1 = hashUnit(seed, 1), j2 = hashUnit(seed, 2), j3 = hashUnit(seed, 3);

  const mistakeRate = difficulty === 'easy' ? lerp(0.14, 0.28, j1)
    : difficulty === 'hard'               ? lerp(0.01, 0.05, j1)
    :                                       lerp(0.06, 0.15, j1);

  return {
    ...base,
    pfRaiseAgg:      clamp(base.pfRaiseAgg      + (j1 - 0.5) * 0.6, 0.1, 5.0),
    bluffRate:       clamp(base.bluffRate        + (j2 - 0.5) * 0.08, 0.01, 0.65),
    postflopAgg:     clamp(base.postflopAgg      + (j1 - 0.5) * 0.40, 0.1, 3.5),
    betSizing:       clamp(base.betSizing        + (j3 - 0.5) * 0.14, 0.25, 1.10),
    callSticky:      clamp(base.callSticky       + (j2 - 0.5) * 0.50, 0.2, 5.5),
    noise:           clamp(base.noise            + (j3 - 0.5) * 0.15, 0.05, 0.70),
    mistakeRate,
  };
}

// ── Table helpers ─────────────────────────────────────────────────────────────

function activeOpponents(room: Room, bot: Player): number {
  return room.players.filter(p => p.seatIndex >= 0 && !p.folded && p.id !== bot.id).length;
}

// 0 = first to act (worst position), 1 = button (best)
function positionScore(room: Room, bot: Player): number {
  const gs = room.gameState!;
  const seated = room.players.filter(p => p.seatIndex >= 0 && !p.folded)
    .sort((a, b) => a.seatIndex - b.seatIndex);
  const n = seated.length;
  if (n <= 1) return 0.5;
  const dealerIdx = seated.findIndex(p => p.seatIndex === gs.dealerSeatIndex);
  const botIdx    = seated.findIndex(p => p.id === bot.id);
  if (dealerIdx === -1 || botIdx === -1) return 0.5;
  const relPos = (botIdx - dealerIdx + n) % n;
  return 1 - relPos / n;
}

// ── Draw detection ────────────────────────────────────────────────────────────

interface DrawInfo { flushDraw: boolean; straightDraw: 'oesd' | 'gutshot' | null; }

function analyzeDraws(cards: Card[]): DrawInfo {
  const suits: Record<string, number> = {};
  for (const c of cards) {
    if (c.suit === 'joker') continue;
    suits[c.suit] = (suits[c.suit] ?? 0) + 1;
  }
  const flushDraw = Object.values(suits).some(n => n === 4);
  const vals = new Set<number>();
  for (const c of cards) {
    const v = RANK_VALUE[c.rank];
    if (v !== undefined) { vals.add(v); if (v === 14) vals.add(1); }
  }
  let sd: DrawInfo['straightDraw'] = null;
  for (let lo = 1; lo <= 10; lo++) {
    const w = [lo, lo+1, lo+2, lo+3, lo+4];
    if (w.filter(v => vals.has(v)).length === 4) {
      const miss = w.find(v => !vals.has(v))!;
      if (miss === lo || miss === lo + 4) sd = 'oesd';
      else if (sd !== 'oesd') sd = 'gutshot';
    }
  }
  return { flushDraw, straightDraw: sd };
}

// ── Bet sizing ────────────────────────────────────────────────────────────────

function roundChip(n: number, bb: number): number {
  const unit = bb >= 20 ? 5 : bb >= 4 ? 2 : 1;
  return Math.max(unit, Math.round(n / unit) * unit);
}

function buildRaiseAmount(room: Room, bot: Player, potFrac: number): number {
  const gs   = room.gameState!;
  const jit  = 1 + (Math.random() - 0.5) * 0.28;
  const raw  = gs.pot * potFrac * jit;
  const min  = gs.currentBet > 0 ? gs.currentBet * 1.8 : gs.minRaise;
  const t    = roundChip(Math.max(raw, min), room.bigBlind);
  return Math.min(t, bot.chips + bot.currentBet);
}

function tryRaise(room: Room, bot: Player, target: number): BotDecision | null {
  const gs    = room.gameState!;
  const stack = bot.chips + bot.currentBet;
  if (target >= gs.currentBet + gs.minRaise && target > bot.currentBet) {
    return { action: 'raise', amount: Math.min(target, stack), thinkMs: 0 };
  }
  if (stack <= gs.currentBet + gs.minRaise && stack > gs.currentBet) {
    return { action: 'raise', amount: stack, thinkMs: 0 };
  }
  return null;
}

// ── Thinking time ─────────────────────────────────────────────────────────────
// Close decisions and big pots make humans pause longer.

function thinkMs(pressure: number, bigPot: boolean): number {
  const base  = 450 + pressure * 2000;
  const bonus = bigPot ? 350 + Math.random() * 900 : 0;
  return Math.round(Math.min(5000, base + bonus + Math.random() * 450));
}

// ── Mistake injection ─────────────────────────────────────────────────────────
// With `mistakeRate` probability, randomize the chosen action. The replacement
// is not random — it's archetype-biased (stations call their mistakes, maniacs
// over-raise theirs, etc.) so bad plays still feel like that player's style.

function applyMistake(
  chosen: keyof ActionWeights,
  profile: Profile,
  canCheck: boolean,
): keyof ActionWeights {
  if (Math.random() >= profile.mistakeRate) return chosen;

  // What kind of mistake: lean toward the archetype's dominant tendency
  const r = Math.random();
  switch (profile.archetype) {
    case 'station': // calls when should fold, occasionally folds when should call
      return r < 0.75 ? 'call' : 'fold';
    case 'maniac':  // over-raises and occasionally over-calls
      return r < 0.60 ? 'raise' : r < 0.85 ? 'allin' : 'call';
    case 'nit':     // folds too much, occasionally calls when should raise
      return r < 0.65 ? 'fold' : 'call';
    case 'lag':     // bluff-raises or calls the wrong bet
      return r < 0.50 ? 'raise' : 'call';
    case 'rec':     // purely random mistake
      {
        const opts: (keyof ActionWeights)[] = canCheck
          ? ['call', 'raise', 'fold', 'allin']
          : ['call', 'raise', 'fold'];
        return opts[Math.floor(Math.random() * opts.length)];
      }
    default:        // TAG: passive mistake (call instead of raise / fold instead of call)
      return chosen === 'raise' ? 'call' : chosen === 'allin' ? 'raise' : chosen === 'fold' ? 'call' : 'fold';
  }
}

// ── MAIN DECISION ─────────────────────────────────────────────────────────────

export function decideBotAction(room: Room, bot: Player): BotDecision {
  const gs         = room.gameState!;
  const difficulty = room.botDifficulty ?? 'medium';
  const profile    = getProfile(bot, difficulty);

  const toCall     = gs.currentBet - bot.currentBet;
  const canCheck   = toCall === 0;
  const pot        = gs.pot;
  const numOpp     = activeOpponents(room, bot);
  const pos        = positionScore(room, bot);       // 0 worst … 1 best
  const stackRatio = bot.chips / Math.max(room.startingChips, 1);
  const bigBlind   = room.bigBlind;

  // ── SHORT-STACK SHOVE PASS ──────────────────────────────────────────────
  // When extremely short, simplify to a shove-or-fold decision before going
  // into the full distribution logic.
  if (stackRatio < 0.10) {
    const pfStr  = gs.phase === 'preflop' ? preflopStrength(bot.holeCards) : 0.5;
    const pfPost = gs.phase !== 'preflop'
      ? evaluateBestHand([...bot.holeCards, ...gs.communityCards], room.mode)
      : null;
    const postEq = pfPost ? (pfPost.rank >= HAND_RANKS.TWO_PAIR ? 0.8 : pfPost.rank >= HAND_RANKS.ONE_PAIR ? 0.5 : 0.2) : pfStr;
    const shoveThresh = profile.archetype === 'maniac' ? 0.20
      : profile.archetype === 'lag'                   ? 0.30
      : profile.archetype === 'tag'                   ? 0.40
      : profile.archetype === 'station'               ? 0.50
      :                                                 0.55;
    const wShove  = postEq >= shoveThresh ? 4.0 + profile.postflopAgg : 0.2;
    const wPas    = canCheck ? 2.0 : clamp(toCall / (pot + toCall), 0.1, 0.9) < 0.35 ? 2.0 : 0.5;
    const wFold   = 1.0;
    const raw     = addNoise({ fold: wFold, call: wPas, raise: 0, allin: wShove }, profile.noise * 0.5);
    const choice  = sampleAction(raw);
    const fin     = applyMistake(choice, profile, canCheck);
    if (fin === 'allin' || fin === 'raise') return { action: 'all-in', thinkMs: thinkMs(0.3, true) };
    if (fin === 'fold' && !canCheck) return { action: 'fold', thinkMs: thinkMs(0.2, false) };
    return { action: canCheck ? 'check' : 'call', thinkMs: thinkMs(0.4, false) };
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // PRE-FLOP — weight computation
  // ═══════════════════════════════════════════════════════════════════════════
  if (gs.phase === 'preflop') {
    const strength = preflopStrength(bot.holeCards); // 0..1

    // Position bonus: LP bots play wider, so lower the raise threshold
    const posBonus    = pos * 0.12 * profile.pfRaiseAgg;
    const adjStrength = clamp(strength + posBonus, 0, 1.0);

    // Sigmoid of (adjStrength * slope) → base raise weight
    const sig     = (x: number) => 1 / (1 + Math.exp(-x));
    const raiseBase  = sig((adjStrength - 0.50) * profile.pfStrengthSlope) * profile.pfRaiseAgg;
    const callBase   = sig((adjStrength - 0.25) * profile.pfStrengthSlope) * profile.callSticky;

    // Pure bluff / squeeze weight: always present, scaled by bluffRate + position
    const bluffW  = profile.bluffRate * (0.5 + pos * 0.8) * (numOpp <= 2 ? 1.4 : 0.6);

    // Facing a raise cranks fold weight up and needs more strength to continue
    const facingRaise = !canCheck && gs.currentBet > bigBlind * 2.5;
    const foldPenalty = facingRaise ? 0.8 + (1 - adjStrength) * 1.5 : 0.4;
    const callDamp    = facingRaise ? 0.65 : 1.0;
    const raiseDamp   = facingRaise ? 0.55 : 1.0;

    // Unopened pot steal: aggression bonus in position
    const isSteal = canCheck
      ? false
      : gs.currentBet <= bigBlind && numOpp <= 3 && pos >= 0.55;
    const stealBonus = isSteal ? profile.pfRaiseAgg * 0.40 : 0;

    // Multiway: fold weight rises, bluffing becomes less credible
    const mwFoldBonus = Math.max(0, (numOpp - 2) * 0.25);
    const mwBluffMult = numOpp >= 4 ? 0.25 : numOpp === 3 ? 0.55 : 1.0;

    const weights: ActionWeights = {
      fold:  Math.max(0.05, foldPenalty + mwFoldBonus - adjStrength * 0.8),
      call:  Math.max(0.05, callBase * callDamp),
      raise: Math.max(0.02, raiseBase * raiseDamp + bluffW * mwBluffMult + stealBonus),
      allin: strength > 0.80 && stackRatio < 0.30
        ? 1.5 + profile.pfRaiseAgg
        : profile.bluffRate * 0.1,   // maniacs jam premiums AND occasionally jam air
    };

    const noisy   = addNoise(weights, profile.noise);
    let choice    = sampleAction(noisy);
    choice        = applyMistake(choice, profile, canCheck);

    // Translate sample → BotDecision
    if (choice === 'allin') {
      return { action: 'all-in', thinkMs: thinkMs(0.3, true) };
    }
    if (choice === 'raise') {
      // Size: 2–3× BB open or 2.2–3× a raise, with per-bot jitter
      const sizeMult = 2.0 + (profile.betSizing - 0.5) * 1.2 + (Math.random() - 0.5) * 0.5;
      const target   = buildRaiseAmount(room, bot, sizeMult * (canCheck ? 1 : 0)); // pot-based
      // For preflop the target is a multiple of the current bet, not pot
      const pfTarget = Math.min(
        roundChip(Math.max(gs.currentBet, bigBlind) * Math.max(2.0, sizeMult), bigBlind),
        bot.chips + bot.currentBet,
      );
      const r = tryRaise(room, bot, pfTarget);
      if (r) return { ...r, thinkMs: thinkMs(adjStrength < 0.35 ? 0.75 : 0.35, strength > 0.70) };
      // Can't raise (stack too short) — fall through to call
    }
    if (choice === 'fold' && canCheck) {
      // Can't fold a free look — check instead
      return { action: 'check', thinkMs: thinkMs(0.1, false) };
    }
    if (choice === 'fold') {
      return { action: 'fold', thinkMs: thinkMs(0.2 + (1 - adjStrength) * 0.4, false) };
    }
    // call / check
    return {
      action: canCheck ? 'check' : 'call',
      thinkMs: thinkMs(0.3, false),
    };
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // POST-FLOP — equity + weight computation
  // ═══════════════════════════════════════════════════════════════════════════

  const allCards = [...bot.holeCards, ...gs.communityCards];
  const hand     = evaluateBestHand(allCards, room.mode);
  const draws    = hand.rank < HAND_RANKS.STRAIGHT
    ? analyzeDraws(allCards)
    : { flushDraw: false, straightDraw: null };

  // Streets left (affects draw value)
  const streetsLeft = gs.phase === 'flop' ? 2 : gs.phase === 'turn' ? 1 : 0;

  // Equity estimate (0..1) based on made hand + draws
  const oppPenalty = (numOpp - 1) * 0.055;
  let equity: number;

  if      (hand.rank >= HAND_RANKS.FULL_HOUSE)      equity = 0.93;
  else if (hand.rank >= HAND_RANKS.FLUSH)            equity = 0.83;
  else if (hand.rank >= HAND_RANKS.STRAIGHT)         equity = 0.76;
  else if (hand.rank >= HAND_RANKS.THREE_OF_A_KIND)  equity = 0.63;
  else if (hand.rank >= HAND_RANKS.TWO_PAIR)         equity = 0.50;
  else if (hand.rank >= HAND_RANKS.ONE_PAIR) {
    const kick = hand.tiebreakers[0] ?? 7;
    equity = 0.32 + (kick >= 12 ? 0.08 : kick >= 9 ? 0.03 : -0.04);
  } else if (draws.flushDraw)                         equity = 0.36 - (1 - streetsLeft / 2) * 0.18;
  else if (draws.straightDraw === 'oesd')             equity = 0.32 - (1 - streetsLeft / 2) * 0.16;
  else if (draws.straightDraw === 'gutshot')          equity = 0.18 - (1 - streetsLeft / 2) * 0.10;
  else                                                equity = 0.09;

  equity = clamp(equity - oppPenalty, 0.03, 0.98);

  const hasDraw = draws.flushDraw || draws.straightDraw !== null;
  const isBigPot    = pot > room.startingChips * 0.28 || toCall > bot.chips * 0.42;
  const potOdds     = toCall > 0 ? toCall / (pot + toCall) : 0;
  const impliedBonus = hasDraw && streetsLeft > 0 ? 0.07 + stackRatio * 0.04 : 0;

  // c-bet context: we were last aggressor → raise weight lifted on check
  const isCBetSpot = canCheck && gs.lastAggressorSeatIndex === bot.seatIndex;
  const cbetLift   = isCBetSpot ? 0.5 * (numOpp === 1 ? 1.0 : numOpp === 2 ? 0.55 : 0.25) : 0;

  // Pure bluff opportunity: river, in position, aggressive archetype
  const riverBluffW = gs.phase === 'river' && pos >= 0.55 && numOpp === 1
    ? profile.bluffRate * 1.8
    : profile.bluffRate * 0.6;

  // Slow-play: check with strong hands to trap
  const slowPlayW = (hand.rank >= HAND_RANKS.STRAIGHT && !isBigPot)
    ? profile.slowPlay * 0.6
    : 0;

  if (canCheck) {
    // Base bet weight: rises steeply with equity × postflopAgg
    const betW  = equity * profile.postflopAgg + riverBluffW + cbetLift;
    // Bluff/semi-bluff weight (additive on top of bet if draw or air)
    const bluffBoost = hasDraw ? profile.bluffRate * 1.2 : 0;
    // Check weight: inversely proportional to equity (weak hands check more),
    // plus slow-play bonus for monsters
    const checkW = (1 - equity) * 1.5 + slowPlayW + 0.15;

    const weights: ActionWeights = {
      fold:  0,          // can't fold a free check
      call:  checkW,     // "call" slot = check when canCheck
      raise: Math.max(0.02, betW + bluffBoost),
      allin: equity > 0.80 && isBigPot
        ? profile.postflopAgg * 0.5
        : riverBluffW * 0.3,
    };

    const noisy  = addNoise(weights, profile.noise);
    let choice   = sampleAction(noisy);
    if (choice === 'fold') choice = 'call'; // safety: can't fold a check
    choice       = applyMistake(choice, profile, true);

    if (choice === 'allin') return { action: 'all-in', thinkMs: thinkMs(0.4, isBigPot) };
    if (choice === 'raise') {
      const frac = equity > 0.75 ? profile.betSizing * 1.1
        : hasDraw            ? profile.betSizing * 0.85
        :                      profile.betSizing * 0.70;
      const target = buildRaiseAmount(room, bot, clamp(frac, 0.28, 1.30));
      const r = tryRaise(room, bot, target);
      if (r) return { ...r, thinkMs: thinkMs(equity < 0.20 ? 0.80 : 0.35, isBigPot) };
    }
    // check
    return { action: 'check', thinkMs: thinkMs(0.2, false) };
  }

  // Facing a bet.
  const adjustedEq = equity + impliedBonus;
  const eq_margin  = adjustedEq - potOdds;

  // Raise/re-raise weight: strong made hand or profitable semi-bluff
  const raiseEqBoost = clamp((adjustedEq - 0.55) * 3, 0, 2.5);
  const semiBluffW   = hasDraw && streetsLeft > 0 && numOpp <= 2
    ? profile.bluffRate * 1.6 * (0.5 + pos * 0.6)
    : 0;
  const bluffRaiseW  = numOpp === 1 && pos >= 0.5
    ? profile.bluffRate * 0.8
    : 0;

  // Call weight: rises with pot odds profitability
  const callW  = clamp(eq_margin * 3.5 + 0.5, 0.1, 3.5) * profile.callSticky;

  // Fold weight: rises when we're behind pot odds
  const foldW  = clamp(-eq_margin * 4.0 + 0.4, 0.1, 4.0)
    * (numOpp >= 3 ? 1.4 : 1.0); // multiway = harder to bluff-catch

  const raiseW = Math.max(0.02,
    (raiseEqBoost + semiBluffW + bluffRaiseW) * profile.postflopAgg
  );
  const allinW = equity > 0.85 && isBigPot
    ? profile.postflopAgg * 0.8
    : profile.bluffRate * 0.15; // occasional shove bluff

  const weights: ActionWeights = { fold: foldW, call: callW, raise: raiseW, allin: allinW };
  const noisy  = addNoise(weights, profile.noise);
  let choice   = sampleAction(noisy);
  choice       = applyMistake(choice, profile, false);

  if (choice === 'allin') return { action: 'all-in', thinkMs: thinkMs(0.45, true) };

  if (choice === 'raise') {
    const frac = isBigPot ? profile.betSizing * 0.85 : profile.betSizing * 1.10;
    const target = buildRaiseAmount(room, bot, clamp(frac, 0.30, 1.30));
    const r = tryRaise(room, bot, target);
    if (r) return { ...r, thinkMs: thinkMs(equity < 0.25 ? 0.85 : 0.40, isBigPot) };
    // Couldn't make a valid raise → fall to call
    choice = 'call';
  }

  if (choice === 'fold') {
    return { action: 'fold', thinkMs: thinkMs(0.3 + (1 - adjustedEq) * 0.5, isBigPot) };
  }

  // call
  return { action: 'call', thinkMs: thinkMs(clamp(0.7 - eq_margin, 0.15, 0.9), isBigPot) };
}
