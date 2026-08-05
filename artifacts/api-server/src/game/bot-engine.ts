import { Room, Player, Card, HAND_RANKS, RANK_VALUE } from './types.js';
import { evaluateBestHand } from './evaluator.js';

// ────────────────────────────────────────────────────────────────────────────
// ZlingPoker Bot Brain — Archetype-driven, PyPokerEngine-inspired
//
// Inspired by PyPokerEngine's player-strategy model: each bot is one of six
// named archetypes with real poker statistics (VPIP, PFR, AF). Bots feel like
// distinct human opponents — a Calling Station plays nothing like a LAG.
//
// Archetypes (loosely after GTO/solver community terminology):
//  • Nit           — plays only premiums, rarely bluffs ("The Rock")
//  • TAG           — tight-aggressive solid player ("The Grinder")
//  • LAG           — loose-aggressive wide range ("The Crusher")
//  • Station       — calls everything, never folds ("The Caller")
//  • Maniac        — raises constantly, chaotic ("The Spewer")
//  • Recreational  — casual tourist, mixed up game ("The Fish")
//
// Difficulty controls which archetypes appear at the table and how cleanly
// each bot executes its strategy (mistake rate). It is NOT a global
// tightness dial — that was the old system's root flaw.
// ────────────────────────────────────────────────────────────────────────────

const RANK_ORDER: Record<string, number> = {
  '2': 2, '3': 3, '4': 4, '5': 5, '6': 6, '7': 7, '8': 8,
  '9': 9, '10': 10, 'J': 11, 'Q': 12, 'K': 13, 'A': 14,
};

export interface BotDecision {
  action: 'fold' | 'check' | 'call' | 'raise' | 'all-in';
  amount?: number;
  /** Suggested "thinking time" in ms — bigger for tougher decisions. */
  thinkMs: number;
}

// ── Pre-flop hand tiers ───────────────────────────────────────────────────────
// Tier 7 = Premium (AA, KK, QQ, JJ, AK)
// Tier 6 = Strong  (TT, 99, AQs, AKo, KQs)
// Tier 5 = Good    (88, 77, AJs, QJs, JTs, AQo)
// Tier 4 = Playable (66-55, ATs, KTs, T9s, AJo, KQo, QTs)
// Tier 3 = Speculative (22-44, Axs, suited connectors/gappers)
// Tier 2 = Marginal (weak offsuit, weak suited)
// Tier 1 = Trash

function preflopTier(cards: Card[]): number {
  if (cards.length < 2) return 1;
  const [c1, c2] = cards;
  if (c1.rank === 'JOKER' || c2.rank === 'JOKER') return 7;

  const r1 = RANK_ORDER[c1.rank] ?? 0;
  const r2 = RANK_ORDER[c2.rank] ?? 0;
  const hi  = Math.max(r1, r2);
  const lo  = Math.min(r1, r2);
  const isPair   = r1 === r2;
  const isSuited = c1.suit === c2.suit && c1.suit !== 'joker';
  const gap = hi - lo;

  if (isPair) {
    if (hi >= 11) return 7; // AA KK QQ JJ
    if (hi >= 10) return 6; // TT
    if (hi >= 9)  return 6; // 99
    if (hi >= 8)  return 5; // 88
    if (hi >= 7)  return 5; // 77
    if (hi >= 6)  return 4; // 66
    if (hi >= 5)  return 4; // 55
    return 3;               // 44-22
  }

  if (hi === 14) { // Ace-x
    if (lo === 13) return 7;                 // AK (both)
    if (lo === 12) return isSuited ? 7 : 6; // AQs / AQo
    if (lo === 11) return 5;                 // AJs / AJo (both playable)
    if (lo === 10) return isSuited ? 5 : 4; // ATs / ATo
    if (lo >= 7)   return isSuited ? 4 : 3; // A7s-A9s / offsuit weaker
    return isSuited ? 3 : 2;               // A2s-A6s / low-ax offsuit
  }

  if (hi === 13) { // King-x
    if (lo === 12) return isSuited ? 6 : 5; // KQs / KQo
    if (lo === 11) return isSuited ? 5 : 4; // KJs / KJo
    if (lo === 10) return isSuited ? 4 : 3; // KTs / KTo
    if (lo === 9)  return isSuited ? 4 : 2; // K9s / K9o
    if (lo >= 7)   return isSuited ? 3 : 1; // K7-K8 suited only
    return isSuited ? 2 : 1;
  }

  if (hi === 12) { // Queen-x
    if (lo === 11) return isSuited ? 5 : 4; // QJs / QJo
    if (lo === 10) return isSuited ? 4 : 3; // QTs / QTo
    if (lo === 9)  return isSuited ? 4 : 2; // Q9s
    if (lo >= 7)   return isSuited ? 3 : 1; // Q7s-Q8s
    return 1;
  }

  if (hi === 11) { // Jack-x
    if (lo === 10) return isSuited ? 5 : 4; // JTs / JTo
    if (lo === 9)  return isSuited ? 4 : 3; // J9s / J9o
    if (lo === 8)  return isSuited ? 3 : 2; // J8s
    return isSuited ? 2 : 1;
  }

  if (hi === 10) { // Ten-x
    if (lo === 9)  return isSuited ? 4 : 3; // T9s / T9o
    if (lo === 8)  return isSuited ? 4 : 2; // T8s
    if (lo === 7)  return isSuited ? 3 : 1; // T7s
    return 1;
  }

  // Lower suited connectors / one-gappers
  if (isSuited && gap <= 1 && lo >= 7) return 3; // 98s, 87s, 76s
  if (isSuited && gap <= 2 && lo >= 6) return 3; // 97s, 86s, 75s
  if (isSuited && gap <= 1 && lo >= 5) return 2; // 65s, 54s

  return 1;
}

// ── Archetypes ────────────────────────────────────────────────────────────────

type Archetype = 'nit' | 'tag' | 'lag' | 'station' | 'maniac' | 'rec';

interface Profile {
  archetype: Archetype;
  label: string;
  // Pre-flop thresholds (tier 1–7)
  pfCallMinTier:  number; // minimum tier to voluntarily enter pot
  pfRaiseMinTier: number; // minimum tier to open-raise
  pfPosBonusTiers: number; // tiers to widen in late position
  pfRaiseFreq:    number; // raise vs limp/call when hand qualifies
  // Post-flop
  postflopAF:    number; // aggression factor 0..1 (bet/raise frequency)
  callTendency:  number; // willingness to call bets when behind
  bluffFreq:     number; // pure bluff / semi-bluff frequency
  slowPlayFreq:  number; // check with monsters
  betSizing:     number; // preferred pot fraction (0.4 = small, 0.9 = large)
  // Execution quality
  mistakeRate:   number; // 0 = plays to type exactly; 1 = completely random
}

// Archetype base stats — jitter applied per-bot so two TAGs feel different
const BASES: Record<Archetype, Omit<Profile, 'mistakeRate'>> = {
  nit: {
    archetype: 'nit', label: 'The Rock',
    pfCallMinTier: 5, pfRaiseMinTier: 6, pfPosBonusTiers: 0,
    pfRaiseFreq: 0.88, postflopAF: 0.38, callTendency: 0.22,
    bluffFreq: 0.04, slowPlayFreq: 0.12, betSizing: 0.68,
  },
  tag: {
    archetype: 'tag', label: 'The Grinder',
    pfCallMinTier: 4, pfRaiseMinTier: 5, pfPosBonusTiers: 1,
    pfRaiseFreq: 0.82, postflopAF: 0.58, callTendency: 0.38,
    bluffFreq: 0.11, slowPlayFreq: 0.22, betSizing: 0.62,
  },
  lag: {
    archetype: 'lag', label: 'The Crusher',
    pfCallMinTier: 3, pfRaiseMinTier: 4, pfPosBonusTiers: 2,
    pfRaiseFreq: 0.74, postflopAF: 0.76, callTendency: 0.52,
    bluffFreq: 0.24, slowPlayFreq: 0.28, betSizing: 0.72,
  },
  station: {
    archetype: 'station', label: 'The Caller',
    pfCallMinTier: 2, pfRaiseMinTier: 6, pfPosBonusTiers: 0,
    pfRaiseFreq: 0.14, postflopAF: 0.18, callTendency: 0.82,
    bluffFreq: 0.03, slowPlayFreq: 0.06, betSizing: 0.42,
  },
  maniac: {
    archetype: 'maniac', label: 'The Spewer',
    pfCallMinTier: 2, pfRaiseMinTier: 2, pfPosBonusTiers: 0,
    pfRaiseFreq: 0.78, postflopAF: 0.92, callTendency: 0.62,
    bluffFreq: 0.42, slowPlayFreq: 0.14, betSizing: 0.88,
  },
  rec: {
    archetype: 'rec', label: 'The Casual',
    pfCallMinTier: 3, pfRaiseMinTier: 5, pfPosBonusTiers: 1,
    pfRaiseFreq: 0.46, postflopAF: 0.40, callTendency: 0.48,
    bluffFreq: 0.13, slowPlayFreq: 0.16, betSizing: 0.54,
  },
};

// Difficulty controls archetype distribution at the table.
// Repeated entries = higher weight. Easy tables are looser/fishier;
// hard tables skew toward solid TAG/LAG players.
const POOLS: Record<string, Archetype[]> = {
  easy:   ['station', 'station', 'rec', 'rec', 'maniac', 'nit'],
  medium: ['rec', 'rec', 'tag', 'lag', 'nit', 'station', 'tag'],
  hard:   ['tag', 'tag', 'lag', 'lag', 'tag', 'nit', 'lag'],
};

// Seeded RNG helpers so each bot has a stable personality all session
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

function getProfile(bot: Player, difficulty: 'easy' | 'medium' | 'hard'): Profile {
  const seed = seedOf(bot);
  const pool = POOLS[difficulty];
  const archetype = pool[Math.floor(hashUnit(seed, 99) * pool.length)];
  const base = BASES[archetype];

  const j1 = hashUnit(seed, 1);
  const j2 = hashUnit(seed, 2);
  const j3 = hashUnit(seed, 3);

  const mistakeRate = difficulty === 'easy' ? lerp(0.14, 0.24, j1)
    : difficulty === 'hard'               ? lerp(0.01, 0.04, j1)
    :                                       lerp(0.06, 0.13, j1);

  return {
    ...base,
    postflopAF:  clamp(base.postflopAF  + (j1 - 0.5) * 0.16, 0.05, 0.97),
    bluffFreq:   clamp(base.bluffFreq   + (j2 - 0.5) * 0.10, 0.01, 0.50),
    betSizing:   clamp(base.betSizing   + (j3 - 0.5) * 0.12, 0.25, 1.00),
    callTendency:clamp(base.callTendency+ (j2 - 0.5) * 0.14, 0.05, 0.95),
    pfRaiseFreq: clamp(base.pfRaiseFreq + (j1 - 0.5) * 0.12, 0.05, 0.98),
    mistakeRate,
  };
}

// ── Table context helpers ─────────────────────────────────────────────────────

function activeOpponents(room: Room, bot: Player): number {
  return room.players.filter(p => p.seatIndex >= 0 && !p.folded && p.id !== bot.id).length;
}

/** 0 = first to act (worst), 1 = last to act (best) */
function positionFactor(room: Room, bot: Player): number {
  const gs = room.gameState!;
  const seated = room.players
    .filter(p => p.seatIndex >= 0 && !p.folded)
    .sort((a, b) => a.seatIndex - b.seatIndex);
  const n = seated.length;
  if (n <= 1) return 0.5;
  const dealerIdx = seated.findIndex(p => p.seatIndex === gs.dealerSeatIndex);
  const botIdx    = seated.findIndex(p => p.id === bot.id);
  if (dealerIdx === -1 || botIdx === -1) return 0.5;
  const relPos = (botIdx - dealerIdx + n) % n; // 0 = button, n-1 = UTG equivalent
  return 1 - relPos / n; // higher = better position
}

function isLatePosition(pos: number): boolean { return pos >= 0.60; }
function isMidPosition(pos: number): boolean  { return pos >= 0.35; }

// ── Draw detection ────────────────────────────────────────────────────────────

interface DrawInfo { flushDraw: boolean; straightDraw: 'oesd' | 'gutshot' | null; }

function analyzeDraws(allCards: Card[]): DrawInfo {
  const suits: Record<string, number> = {};
  for (const c of allCards) {
    if (c.suit === 'joker') continue;
    suits[c.suit] = (suits[c.suit] ?? 0) + 1;
  }
  const flushDraw = Object.values(suits).some(n => n === 4);

  const vals = new Set<number>();
  for (const c of allCards) {
    const v = RANK_VALUE[c.rank];
    if (v === undefined) continue;
    vals.add(v);
    if (v === 14) vals.add(1);
  }
  let straightDraw: DrawInfo['straightDraw'] = null;
  for (let lo = 1; lo <= 10; lo++) {
    const w = [lo, lo+1, lo+2, lo+3, lo+4];
    const present = w.filter(v => vals.has(v));
    if (present.length === 4) {
      const miss = w.find(v => !vals.has(v))!;
      if (miss === lo || miss === lo + 4) straightDraw = 'oesd';
      else if (straightDraw !== 'oesd') straightDraw = 'gutshot';
    }
  }
  return { flushDraw, straightDraw };
}

// ── Bet sizing helpers ────────────────────────────────────────────────────────

function roundChip(n: number, bb: number): number {
  const unit = bb >= 20 ? 5 : bb >= 4 ? 2 : 1;
  return Math.max(unit, Math.round(n / unit) * unit);
}

function betTarget(room: Room, bot: Player, potFrac: number, jitter: number): number {
  const gs = room.gameState!;
  const j   = 1 + (Math.random() - 0.5) * jitter;
  const raw = gs.pot * potFrac * j;
  const min = gs.currentBet > 0 ? gs.currentBet * 1.8 : gs.minRaise;
  let t = Math.max(raw, min);
  t = roundChip(t, room.bigBlind);
  return Math.min(t, bot.chips + bot.currentBet);
}

function tryRaise(room: Room, bot: Player, target: number): BotDecision | null {
  const gs    = room.gameState!;
  const stack = bot.chips + bot.currentBet;
  if (target >= gs.currentBet + gs.minRaise && target > bot.currentBet) {
    return { action: 'raise', amount: Math.min(target, stack), thinkMs: 0 };
  }
  // Shove if short-stacked and we can't make a full raise
  if (stack <= gs.currentBet + gs.minRaise && stack > gs.currentBet) {
    return { action: 'raise', amount: stack, thinkMs: 0 };
  }
  return null;
}

// ── Thinking time ─────────────────────────────────────────────────────────────

function thinkMs(closeness: number, bigDecision: boolean): number {
  const base  = 500 + closeness * 1800;
  const bonus = bigDecision ? 400 + Math.random() * 800 : 0;
  const jit   = Math.random() * 500;
  return Math.round(Math.min(4800, base + bonus + jit));
}

function done(action: BotDecision['action'], amount: number | undefined,
              closeness: number, big = false): BotDecision {
  return { action, amount, thinkMs: thinkMs(closeness, big) };
}

// ── Mistake injection ─────────────────────────────────────────────────────────
// When a random roll falls under mistakeRate, replace the intended decision
// with a plausible human error. Mistakes are contextual, not completely random:
// - Calling Station might fold (rare mistake)
// - Maniac might under-bet (wrong sizing, not wrong direction)
// - TAG might call instead of raise (passive mistake)

function maybeMistake(
  intended: BotDecision,
  profile: Profile,
  canCheck: boolean,
  toCall: number,
  bot: Player,
  rand: number,
): BotDecision | null {
  if (rand >= profile.mistakeRate) return null;

  const sub = Math.random(); // sub-roll for what kind of mistake
  switch (intended.action) {
    case 'raise':
      // Under-bet (call instead of raise) — passive mistake
      if (sub < 0.55) return done(canCheck ? 'check' : 'call', undefined, 0.3);
      // Over-raise (jam instead of normal raise)
      if (sub < 0.80) return done('all-in', undefined, 0.5, true);
      break;
    case 'call':
      // Fold when should call (scared money)
      if (sub < 0.40 && toCall > 0) return done('fold', undefined, 0.4);
      break;
    case 'fold':
      // Hero call when should fold
      if (sub < 0.35 && toCall <= bot.chips * 0.30)
        return done('call', undefined, 0.8);
      break;
    case 'check':
      // Bet when should check (impatient)
      break;
  }
  return null;
}

// ── Main decision function ────────────────────────────────────────────────────

export function decideBotAction(room: Room, bot: Player): BotDecision {
  const gs         = room.gameState!;
  const difficulty = room.botDifficulty ?? 'medium';
  const profile    = getProfile(bot, difficulty);
  const toCall     = gs.currentBet - bot.currentBet;
  const canCheck   = toCall === 0;
  const numOpp     = activeOpponents(room, bot);
  const pos        = positionFactor(room, bot);
  const stackRatio = bot.chips / Math.max(room.startingChips, 1);

  const rand1 = Math.random();
  const rand2 = Math.random();

  // ── Short-stack shove (universal): if chips are very short, don't dance ──
  if (stackRatio < 0.12) {
    const tier = gs.phase === 'preflop'
      ? preflopTier(bot.holeCards)
      : (() => {
          const h = evaluateBestHand([...bot.holeCards, ...gs.communityCards], room.mode);
          if (h.rank >= HAND_RANKS.TWO_PAIR) return 5;
          if (h.rank >= HAND_RANKS.ONE_PAIR)  return 3;
          return 1;
        })();
    const shoveThreshold = profile.archetype === 'maniac' ? 2
      : profile.archetype === 'lag' ? 3
      : profile.archetype === 'tag' ? 4
      : 5;
    if (tier >= shoveThreshold) return done('all-in', undefined, 0.25, true);
    if (canCheck) return done('check', undefined, 0.1);
    // Short stack with nothing: call if pot odds are reasonable or fold
    const potOdds = toCall / (gs.pot + toCall);
    if (potOdds < 0.35 + profile.callTendency * 0.20) return done('call', undefined, 0.6);
    return done('fold', undefined, 0.3);
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // PRE-FLOP
  // ═══════════════════════════════════════════════════════════════════════════
  if (gs.phase === 'preflop') {
    const tier = preflopTier(bot.holeCards);

    // Position widening: in LP, archetype minTiers relax
    const lpBonus  = isLatePosition(pos) ? profile.pfPosBonusTiers : isMidPosition(pos) ? Math.floor(profile.pfPosBonusTiers / 2) : 0;
    const effCallTier  = Math.max(1, profile.pfCallMinTier  - lpBonus);
    const effRaiseTier = Math.max(1, profile.pfRaiseMinTier - lpBonus);

    const facingRaise  = !canCheck && gs.currentBet > gs.bigBlind * 2.5;
    const unopened     = gs.currentBet <= gs.bigBlind; // nobody has raised

    // ── Tier 7 (Premium: AA/KK/QQ/JJ/AK) — always play, usually raise ──
    if (tier >= 7) {
      // Slow-play or smooth-call traps with monsters sometimes (deception)
      if (facingRaise && rand1 < profile.slowPlayFreq * 0.5) {
        return done('call', undefined, 0.25); // flat the 3-bet with monsters
      }
      const mult = 2.5 + (Math.random() - 0.5) * 0.6 + (profile.betSizing - 0.6) * 0.8;
      const target = Math.min(
        roundChip(gs.currentBet * Math.max(mult, 1), room.bigBlind),
        bot.chips + bot.currentBet,
      );
      const r = tryRaise(room, bot, target);
      if (r) return { ...r, thinkMs: thinkMs(0.2, true) };
      return done('call', undefined, 0.15);
    }

    // ── Tier 6 (Strong: TT/99/AQs/KQs/AKo) ──
    if (tier >= 6) {
      if (rand1 < profile.pfRaiseFreq * 0.9) {
        const mult = 2.2 + (Math.random() - 0.5) * 0.5;
        const target = Math.min(roundChip(gs.currentBet * Math.max(mult, 1), room.bigBlind), bot.chips + bot.currentBet);
        const r = tryRaise(room, bot, target);
        const intended = r ?? done('call', undefined, 0.3);
        const mis = maybeMistake(intended, profile, canCheck, toCall, bot, rand2);
        return { ...(mis ?? intended), thinkMs: thinkMs(0.3, false) };
      }
      return canCheck ? done('check', undefined, 0.2) : done('call', undefined, 0.3);
    }

    // ── Tier 5 (Good: 88/77/AJs/AQo/QJs/JTs) ──
    if (tier >= 5) {
      if (tier >= effRaiseTier && rand1 < profile.pfRaiseFreq * 0.75 && !facingRaise) {
        // Open-raise
        const mult = 2.0 + (Math.random() - 0.5) * 0.4;
        const target = Math.min(roundChip(gs.currentBet * Math.max(mult, 1), room.bigBlind), bot.chips + bot.currentBet);
        const r = tryRaise(room, bot, target);
        const intended = r ?? done('call', undefined, 0.35);
        const mis = maybeMistake(intended, profile, canCheck, toCall, bot, rand2);
        return { ...(mis ?? intended), thinkMs: thinkMs(0.4, false) };
      }
      // Facing a raise: call if the profile allows
      if (facingRaise) {
        const callCost = toCall / Math.max(bot.chips, 1);
        if (callCost < 0.25 + profile.callTendency * 0.25) return done('call', undefined, 0.45);
        if (callCost < 0.50 && rand1 < profile.callTendency * 0.55) return done('call', undefined, 0.6);
        return done('fold', undefined, 0.5);
      }
      return canCheck ? done('check', undefined, 0.2) : done('call', undefined, 0.35);
    }

    // ── Tier 4 (Playable: 66/55/ATs/KTs/QTs/J9s/T9s/AJo/KQo) ──
    if (tier >= 4) {
      if (tier >= effRaiseTier && unopened && rand1 < profile.pfRaiseFreq * 0.55) {
        // Steal / open-raise in position
        const mult = 2.0 + Math.random() * 0.4;
        const target = Math.min(roundChip(gs.currentBet * mult, room.bigBlind), bot.chips + bot.currentBet);
        const r = tryRaise(room, bot, target);
        const intended = r ?? done('call', undefined, 0.4);
        const mis = maybeMistake(intended, profile, canCheck, toCall, bot, rand2);
        return { ...(mis ?? intended), thinkMs: thinkMs(0.5, false) };
      }
      if (facingRaise) {
        // Need decent pot odds to continue
        const callCost = toCall / Math.max(bot.chips, 1);
        if (callCost < 0.12 + profile.callTendency * 0.20) return done('call', undefined, 0.5);
        return done('fold', undefined, 0.45);
      }
      if (canCheck) return done('check', undefined, 0.2);
      // Facing a limp/blind: call if cheap
      const ratio = toCall / Math.max(gs.pot + toCall, 1);
      if (ratio < 0.28 + profile.callTendency * 0.18) return done('call', undefined, 0.4);
      const mis = maybeMistake(done('fold', undefined, 0.4), profile, canCheck, toCall, bot, rand2);
      return mis ?? done('fold', undefined, 0.4);
    }

    // ── Tier 3 (Speculative: small pairs, suited connectors, Axs) ──
    if (tier >= 3) {
      // Only worth playing for implied odds — need a cheap price or be in LP
      if (tier >= effCallTier) {
        if (canCheck) return done('check', undefined, 0.15);
        const maxCallBB = gs.bigBlind * (2 + (isLatePosition(pos) ? 2 : 0) + (numOpp >= 3 ? 1 : 0));
        if (toCall <= maxCallBB) return done('call', undefined, 0.45);
        if (rand1 < profile.callTendency * 0.35 && toCall <= maxCallBB * 2) {
          const mis = maybeMistake(done('call', undefined, 0.6), profile, canCheck, toCall, bot, rand2);
          return mis ?? done('call', undefined, 0.6);
        }
      }
      return done('fold', undefined, 0.35);
    }

    // ── Tier 2 (Marginal) ──
    if (tier >= 2) {
      if (tier >= effCallTier) {
        if (canCheck) return done('check', undefined, 0.1);
        if (toCall <= gs.bigBlind && rand1 < profile.callTendency * 0.60) return done('call', undefined, 0.4);
      }
      if (canCheck) return done('check', undefined, 0.1);
      return done('fold', undefined, 0.2);
    }

    // ── Tier 1 (Trash) ──
    if (canCheck) return done('check', undefined, 0.1);
    // Calling stations and maniacs still peel cheap
    if (toCall <= gs.bigBlind && rand1 < profile.callTendency * 0.40) {
      return done('call', undefined, 0.35);
    }
    return done('fold', undefined, 0.1);
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // POST-FLOP
  // ═══════════════════════════════════════════════════════════════════════════

  const allCards  = [...bot.holeCards, ...gs.communityCards];
  const hand      = evaluateBestHand(allCards, room.mode);
  const draws     = hand.rank < HAND_RANKS.STRAIGHT
    ? analyzeDraws(allCards)
    : { flushDraw: false, straightDraw: null };
  const hasDraw   = draws.flushDraw || draws.straightDraw !== null;
  const pot       = gs.pot;
  const potOdds   = toCall > 0 ? toCall / (pot + toCall) : 0;

  // Street progress: river = fewer streets left → draws less valuable
  const streetsLeft = gs.phase === 'flop' ? 2 : gs.phase === 'turn' ? 1 : 0;
  const drawEquity  = draws.flushDraw   ? 0.36 - (1 - streetsLeft / 2) * 0.20
    : draws.straightDraw === 'oesd'     ? 0.32 - (1 - streetsLeft / 2) * 0.18
    : draws.straightDraw === 'gutshot'  ? 0.18 - (1 - streetsLeft / 2) * 0.10
    : 0;

  // Equity tiers with opponent-count adjustment (more players → lower equity)
  const oppPenalty = (numOpp - 1) * 0.05;
  let equity: number;
  type EqTier = 'nut' | 'strong' | 'decent' | 'marginal' | 'weakPair' | 'draw' | 'air';
  let eqTier: EqTier;

  if (hand.rank >= HAND_RANKS.FULL_HOUSE) {
    equity = 0.92 - oppPenalty * 0.3; eqTier = 'nut';
  } else if (hand.rank >= HAND_RANKS.FLUSH) {
    equity = 0.82 - oppPenalty * 0.5; eqTier = 'strong';
  } else if (hand.rank >= HAND_RANKS.STRAIGHT) {
    equity = 0.74 - oppPenalty;       eqTier = 'strong';
  } else if (hand.rank >= HAND_RANKS.THREE_OF_A_KIND) {
    equity = 0.62 - oppPenalty;       eqTier = 'decent';
  } else if (hand.rank >= HAND_RANKS.TWO_PAIR) {
    equity = 0.50 - oppPenalty * 1.2; eqTier = 'marginal';
  } else if (hand.rank >= HAND_RANKS.ONE_PAIR) {
    const kick = hand.tiebreakers[0] ?? 7;
    const kick2 = hand.tiebreakers[1] ?? 7; // second pair kicker (for two pair)
    const topBonus = kick >= 12 ? 0.08 : kick >= 9 ? 0.02 : kick2 >= 9 ? 0.02 : -0.05;
    equity = 0.34 + topBonus - oppPenalty * 1.4;
    eqTier = 'weakPair';
  } else if (hasDraw) {
    equity = drawEquity - oppPenalty * 0.8;
    eqTier = 'draw';
  } else {
    equity = 0.10 - oppPenalty * 0.5;
    eqTier = 'air';
  }
  equity = clamp(equity, 0.02, 0.99);

  const isBigPot    = pot > room.startingChips * 0.3 || toCall > bot.chips * 0.45;
  const isCBetSpot  = canCheck && gs.lastAggressorSeatIndex === bot.seatIndex;
  const cbetDisc    = numOpp === 1 ? 1.0 : numOpp === 2 ? 0.60 : 0.30;

  // ── Facing a check (we can check or bet) ──────────────────────────────────
  if (canCheck) {

    // Slow-play monsters
    if ((eqTier === 'nut' || eqTier === 'strong') && rand1 < profile.slowPlayFreq && !isBigPot) {
      return done('check', undefined, 0.4);
    }

    // Bet/raise frequency based on equity tier + archetype
    let betFreq: number;
    switch (eqTier) {
      case 'nut':      betFreq = 0.78 + profile.postflopAF * 0.18; break;
      case 'strong':   betFreq = 0.62 + profile.postflopAF * 0.22; break;
      case 'decent':   betFreq = 0.38 + profile.postflopAF * 0.28; break;
      case 'marginal': betFreq = 0.16 + profile.postflopAF * 0.24; break;
      case 'weakPair': betFreq = 0.08 + profile.postflopAF * 0.18; break;
      case 'draw':     betFreq = profile.postflopAF * 0.45;         break; // semi-bluff
      default:         betFreq = profile.bluffFreq * 0.80;           break; // pure bluff
    }

    // C-bet boost (we were last aggressor)
    if (isCBetSpot) {
      betFreq = Math.max(betFreq, 0.48 * cbetDisc);
    }

    // Multiway: bluffs less credible
    if (numOpp >= 3 && (eqTier === 'air' || eqTier === 'draw')) {
      betFreq *= 0.35;
    }

    if (rand1 < betFreq) {
      const baseFrac = eqTier === 'nut' || eqTier === 'strong' ? profile.betSizing
        : eqTier === 'draw' || eqTier === 'air' ? profile.betSizing * 0.85 // bluffs same sizing
        : profile.betSizing * 0.70;
      const frac = clamp(baseFrac, 0.25, 1.20);
      const target = betTarget(room, bot, frac, 0.28);
      const r = tryRaise(room, bot, target);
      if (r) {
        const mis = maybeMistake(r, profile, true, 0, bot, rand2);
        return { ...(mis ?? r), thinkMs: thinkMs(eqTier === 'air' ? 0.7 : 0.35, isBigPot) };
      }
    }

    return done('check', undefined, eqTier === 'air' ? 0.15 : 0.25);
  }

  // ── Facing a bet ──────────────────────────────────────────────────────────

  // Equity margin over pot odds
  const marginByDiff = difficulty === 'easy' ? 0.08 : difficulty === 'hard' ? 0.02 : 0.05;
  const impliedBonus = hasDraw && streetsLeft > 0 ? 0.07 + stackRatio * 0.04 : 0;
  const required     = potOdds + marginByDiff - impliedBonus;
  const margin       = equity - required;

  // Strong value raise: well ahead, willing to apply pressure
  if (margin > 0.25 && (eqTier === 'nut' || eqTier === 'strong' || eqTier === 'decent')) {
    // Trap/slow-play sometimes
    if (rand1 < profile.slowPlayFreq * 0.45 && !isBigPot) {
      return done('call', undefined, 0.3);
    }
    if (rand1 < 0.25 + profile.postflopAF * 0.55) {
      const frac = isBigPot ? 0.42 : profile.betSizing;
      const target = betTarget(room, bot, frac, 0.30);
      const r = tryRaise(room, bot, target);
      if (r) {
        const mis = maybeMistake(r, profile, false, toCall, bot, rand2);
        return { ...(mis ?? r), thinkMs: thinkMs(0.35, isBigPot) };
      }
    }
    const mis = maybeMistake(done('call', undefined, 0.25), profile, false, toCall, bot, rand2);
    return mis ?? done('call', undefined, 0.25);
  }

  // Semi-bluff raise with a live draw
  if (eqTier === 'draw' && streetsLeft > 0 && numOpp <= 2 && rand1 < profile.bluffFreq * 2.2 * (0.5 + pos * 0.5)) {
    const target = betTarget(room, bot, profile.betSizing, 0.28);
    const r = tryRaise(room, bot, target);
    if (r) return { ...r, thinkMs: thinkMs(0.65, isBigPot) };
  }

  // Has positive equity margin → call
  if (margin > 0) {
    const intended = done('call', undefined, clamp(0.6 - margin * 2, 0.15, 0.75));
    const mis = maybeMistake(intended, profile, false, toCall, bot, rand2);
    return mis ?? intended;
  }

  // Behind required equity
  // Calling station: stubbornly continues
  if (profile.archetype === 'station' && toCall < bot.chips * 0.45 && rand1 < profile.callTendency * 0.65) {
    return done('call', undefined, 0.7, isBigPot);
  }

  // Bluff-catch: occasionally hero-call heads-up in position with some showdown value
  const catchChance = profile.bluffFreq * (numOpp === 1 ? 1.2 : numOpp === 2 ? 0.45 : 0.10) * (0.5 + pos * 0.6);
  if (rand1 < catchChance && toCall < bot.chips * 0.35 && eqTier !== 'air') {
    return done('call', undefined, 0.82, isBigPot);
  }

  // Bluff-raise (represent a big hand heads-up): rare, sized like value
  if (numOpp === 1 && margin > -0.28 && rand1 < profile.bluffFreq * 0.40 * pos) {
    const target = betTarget(room, bot, profile.betSizing * 1.1, 0.20);
    const r = tryRaise(room, bot, target);
    if (r) return { ...r, thinkMs: thinkMs(0.88, true) };
  }

  const foldIntended = done('fold', undefined, 0.3);
  const mis = maybeMistake(foldIntended, profile, false, toCall, bot, rand2);
  return mis ?? foldIntended;
}
