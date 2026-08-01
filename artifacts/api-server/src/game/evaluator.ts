import { Card, EvaluatedHand, GameMode, HAND_RANKS, RANK_VALUE, ALL_RANKS, ALL_SUITS, Rank, Suit } from './types.js';

function combinations<T>(arr: T[], k: number): T[][] {
  if (k === 0) return [[]];
  if (arr.length < k) return [];
  const [first, ...rest] = arr;
  const withFirst = combinations(rest, k - 1).map((c) => [first, ...c]);
  const withoutFirst = combinations(rest, k);
  return [...withFirst, ...withoutFirst];
}

function getValueCounts(values: number[]): Record<number, number> {
  const counts: Record<number, number> = {};
  for (const v of values) {
    counts[v] = (counts[v] ?? 0) + 1;
  }
  return counts;
}

function checkStraight(values: number[], size: number): number | null {
  const unique = [...new Set(values)].sort((a, b) => b - a);
  for (let i = 0; i <= unique.length - size; i++) {
    let valid = true;
    for (let j = 1; j < size; j++) {
      if (unique[i] - unique[i + j] !== j) { valid = false; break; }
    }
    if (valid) return unique[i];
  }
  if (values.includes(14)) {
    const withLow = [...new Set([1, ...values])].sort((a, b) => b - a);
    for (let i = 0; i <= withLow.length - size; i++) {
      let valid = true;
      for (let j = 1; j < size; j++) {
        if (withLow[i] - withLow[i + j] !== j) { valid = false; break; }
      }
      if (valid) return withLow[i] === 1 ? 5 : withLow[i];
    }
  }
  return null;
}

// Returns kicker values from `values` (sorted desc) excluding all occurrences of the given group values,
// capped at `limit`. This is the single authoritative way to compute kickers.
function getKickers(values: number[], excludeValues: Set<number>, limit: number): number[] {
  return values.filter((v) => !excludeValues.has(v)).slice(0, limit);
}

// ── Regular / Joker-mode 5-card evaluator ────────────────────────────────────

function evaluate5CardHand(cards: Card[]): EvaluatedHand {
  const sorted = [...cards].sort((a, b) => (RANK_VALUE[b.rank] ?? 0) - (RANK_VALUE[a.rank] ?? 0));
  const values = sorted.map((c) => RANK_VALUE[c.rank] ?? 0);
  const suits = sorted.map((c) => c.suit);

  const isFlush = suits.every((s) => s === suits[0]);
  const straightTop = checkStraight(values, 5);
  const isStraight = straightTop !== null;
  const counts = getValueCounts(values);
  const countEntries = Object.entries(counts).map(([v, c]) => ({ v: Number(v), c }));
  countEntries.sort((a, b) => b.c - a.c || b.v - a.v);

  // Five of a Kind — only possible in joker-substituted hands
  if (countEntries[0].c === 5) {
    return {
      rank: HAND_RANKS.FIVE_OF_A_KIND,
      name: 'Five of a Kind',
      tiebreakers: [countEntries[0].v],
      bestCards: sorted,
    };
  }
  if (isFlush && isStraight) {
    const isRoyal = values[0] === 14 && values[1] === 13 && values[2] === 12 && values[3] === 11 && values[4] === 10;
    return {
      rank: isRoyal ? HAND_RANKS.ROYAL_FLUSH : HAND_RANKS.STRAIGHT_FLUSH,
      name: isRoyal ? 'Royal Flush' : 'Straight Flush',
      // Straight flush: only top card matters — no kicker
      tiebreakers: [straightTop!],
      bestCards: sorted,
    };
  }
  if (countEntries[0].c === 4) {
    // Exactly 1 kicker (the 5th card)
    const kicker = countEntries[1]?.v ?? 0;
    return {
      rank: HAND_RANKS.FOUR_OF_A_KIND,
      name: 'Four of a Kind',
      tiebreakers: [countEntries[0].v, kicker],
      bestCards: sorted,
    };
  }
  if (countEntries[0].c === 3 && countEntries[1]?.c === 2) {
    // All 5 cards used — no kicker
    return {
      rank: HAND_RANKS.FULL_HOUSE,
      name: 'Full House',
      tiebreakers: [countEntries[0].v, countEntries[1].v],
      bestCards: sorted,
    };
  }
  if (isFlush) {
    // All 5 flush cards compared in order — no separate kicker beyond the 5th card
    return {
      rank: HAND_RANKS.FLUSH,
      name: 'Flush',
      tiebreakers: values.slice(0, 5),
      bestCards: sorted,
    };
  }
  if (isStraight) {
    // Only the top card determines the winner — no kicker
    return {
      rank: HAND_RANKS.STRAIGHT,
      name: 'Straight',
      tiebreakers: [straightTop!],
      bestCards: sorted,
    };
  }
  if (countEntries[0].c === 3) {
    // 3 cards for the trips; exactly 2 kickers (best then second-best)
    const kickers = getKickers(values, new Set([countEntries[0].v]), 2);
    return {
      rank: HAND_RANKS.THREE_OF_A_KIND,
      name: 'Three of a Kind',
      tiebreakers: [countEntries[0].v, ...kickers],
      bestCards: sorted,
    };
  }
  if (countEntries[0].c === 2 && countEntries[1]?.c === 2) {
    // 4 cards for the two pairs; exactly 1 kicker
    const kicker = values.find((v) => v !== countEntries[0].v && v !== countEntries[1].v) ?? 0;
    return {
      rank: HAND_RANKS.TWO_PAIR,
      name: 'Two Pair',
      tiebreakers: [countEntries[0].v, countEntries[1].v, kicker],
      bestCards: sorted,
    };
  }
  if (countEntries[0].c === 2) {
    // 2 cards for the pair; exactly 3 kickers (best, second, third)
    const kickers = getKickers(values, new Set([countEntries[0].v]), 3);
    return {
      rank: HAND_RANKS.ONE_PAIR,
      name: 'One Pair',
      tiebreakers: [countEntries[0].v, ...kickers],
      bestCards: sorted,
    };
  }
  return {
    rank: HAND_RANKS.HIGH_CARD,
    name: 'High Card',
    tiebreakers: values.slice(0, 5),
    bestCards: sorted,
  };
}

// ── Infinite-mode 5-card evaluator ───────────────────────────────────────────

const FACE_VALUES = new Set([11, 12, 13, 14]); // J, Q, K, A

function evaluateInfinite5CardHand(cards: Card[]): EvaluatedHand {
  const sorted = [...cards].sort((a, b) => (RANK_VALUE[b.rank] ?? 0) - (RANK_VALUE[a.rank] ?? 0));
  const values = sorted.map((c) => RANK_VALUE[c.rank] ?? 0);
  const suits = sorted.map((c) => c.suit as string);

  const isFlush = suits.every((s) => s === suits[0]);
  const straightTop = checkStraight(values, 5);
  const isStraight = straightTop !== null;
  const counts = getValueCounts(values);
  const countEntries = Object.entries(counts).map(([v, c]) => ({ v: Number(v), c }));
  countEntries.sort((a, b) => b.c - a.c || b.v - a.v);

  // 1. Flush Five — 5 same rank + same suit
  if (isFlush && countEntries[0].c === 5) {
    return { rank: HAND_RANKS.FLUSH_FIVE, name: 'Flush Five', tiebreakers: [countEntries[0].v], bestCards: sorted };
  }

  // 2. Flush House — full house (3+2) + all same suit
  if (isFlush && countEntries[0].c === 3 && countEntries[1]?.c === 2) {
    return { rank: HAND_RANKS.FLUSH_HOUSE, name: 'Flush House', tiebreakers: [countEntries[0].v, countEntries[1].v], bestCards: sorted };
  }

  // 3. Five of a Kind — 5 same rank, any suit
  if (countEntries[0].c === 5) {
    return { rank: HAND_RANKS.FIVE_OF_A_KIND, name: 'Five of a Kind', tiebreakers: [countEntries[0].v], bestCards: sorted };
  }

  // 4. Flush Four — 4 same rank + same suit (kicker = 1 remaining card)
  if (countEntries[0].c === 4) {
    const quadCards = sorted.filter((c) => (RANK_VALUE[c.rank] ?? 0) === countEntries[0].v);
    const quadFlushed = quadCards.every((c) => c.suit === quadCards[0].suit);
    if (quadFlushed) {
      const kicker = countEntries[1]?.v ?? 0;
      return { rank: HAND_RANKS.FLUSH_FOUR, name: 'Flush Four', tiebreakers: [countEntries[0].v, kicker], bestCards: sorted };
    }
  }

  // 5. Straight Flush / Royal Flush — no kicker beyond top card
  if (isFlush && isStraight) {
    const isRoyal = values[0] === 14 && values[1] === 13 && values[2] === 12 && values[3] === 11 && values[4] === 10;
    return {
      rank: isRoyal ? HAND_RANKS.ROYAL_FLUSH : HAND_RANKS.STRAIGHT_FLUSH,
      name: isRoyal ? 'Royal Flush' : 'Straight Flush',
      tiebreakers: [straightTop!], bestCards: sorted,
    };
  }

  // 6. Four of a Kind (not Flush Four) — exactly 1 kicker
  if (countEntries[0].c === 4) {
    const kicker = countEntries[1]?.v ?? 0;
    return { rank: HAND_RANKS.FOUR_OF_A_KIND, name: 'Four of a Kind', tiebreakers: [countEntries[0].v, kicker], bestCards: sorted };
  }

  // 7. Full House (not Flush House) — all 5 cards used, no kicker
  if (countEntries[0].c === 3 && countEntries[1]?.c === 2) {
    return { rank: HAND_RANKS.FULL_HOUSE, name: 'Full House', tiebreakers: [countEntries[0].v, countEntries[1].v], bestCards: sorted };
  }

  // 8. Flush Three — 3 same rank + same suit (not full house); exactly 2 kickers
  if (countEntries[0].c === 3) {
    const tripCards = sorted.filter((c) => (RANK_VALUE[c.rank] ?? 0) === countEntries[0].v);
    const tripFlushed = tripCards.every((c) => c.suit === tripCards[0].suit);
    if (tripFlushed) {
      const kickers = getKickers(values, new Set([countEntries[0].v]), 2);
      return { rank: HAND_RANKS.FLUSH_THREE, name: 'Flush Three', tiebreakers: [countEntries[0].v, ...kickers], bestCards: sorted };
    }
  }

  // 9. Two Flush Pair — two pairs, each pair same-suited; exactly 1 kicker
  if (countEntries[0].c === 2 && countEntries[1]?.c === 2) {
    const pair1Cards = sorted.filter((c) => (RANK_VALUE[c.rank] ?? 0) === countEntries[0].v);
    const pair2Cards = sorted.filter((c) => (RANK_VALUE[c.rank] ?? 0) === countEntries[1].v);
    const pair1Flushed = pair1Cards.length === 2 && pair1Cards[0].suit === pair1Cards[1].suit;
    const pair2Flushed = pair2Cards.length === 2 && pair2Cards[0].suit === pair2Cards[1].suit;
    if (pair1Flushed && pair2Flushed) {
      const kicker = values.find((v) => v !== countEntries[0].v && v !== countEntries[1].v) ?? 0;
      return { rank: HAND_RANKS.TWO_FLUSH_PAIR, name: 'Two Flush Pair', tiebreakers: [countEntries[0].v, countEntries[1].v, kicker], bestCards: sorted };
    }
  }

  // 10. Flush (regular) — all 5 flush cards compared in order, no extra kicker
  if (isFlush) {
    return { rank: HAND_RANKS.FLUSH, name: 'Flush', tiebreakers: values.slice(0, 5), bestCards: sorted };
  }

  // 11. Straight (regular) — only the top card matters, no kicker
  if (isStraight) {
    return { rank: HAND_RANKS.STRAIGHT, name: 'Straight', tiebreakers: [straightTop!], bestCards: sorted };
  }

  // 12. Flush Pair — one pair where both cards are same suit; exactly 3 kickers
  if (countEntries[0].c === 2 && countEntries[1]?.c !== 2) {
    const pairCards = sorted.filter((c) => (RANK_VALUE[c.rank] ?? 0) === countEntries[0].v);
    const pairFlushed = pairCards.length === 2 && pairCards[0].suit === pairCards[1].suit;
    if (pairFlushed) {
      const kickers = getKickers(values, new Set([countEntries[0].v]), 3);
      return { rank: HAND_RANKS.FLUSH_PAIR, name: 'Flush Pair', tiebreakers: [countEntries[0].v, ...kickers], bestCards: sorted };
    }
  }

  // 13. Three of a Kind (not Flush Three) — exactly 2 kickers
  if (countEntries[0].c === 3) {
    const kickers = getKickers(values, new Set([countEntries[0].v]), 2);
    return { rank: HAND_RANKS.THREE_OF_A_KIND, name: 'Three of a Kind', tiebreakers: [countEntries[0].v, ...kickers], bestCards: sorted };
  }

  // 14. Castle — all 5 cards are face cards (J/Q/K/A), no three-of-a-kind
  if (values.every((v) => FACE_VALUES.has(v))) {
    const pairs = countEntries.filter((e) => e.c >= 2).sort((a, b) => b.v - a.v);
    return { rank: HAND_RANKS.CASTLE, name: 'Castle', tiebreakers: [...pairs.map((p) => p.v), ...values], bestCards: sorted };
  }

  // 15. Two Pair (not Two Flush Pair) — exactly 1 kicker
  if (countEntries[0].c === 2 && countEntries[1]?.c === 2) {
    const kicker = values.find((v) => v !== countEntries[0].v && v !== countEntries[1].v) ?? 0;
    return { rank: HAND_RANKS.TWO_PAIR, name: 'Two Pair', tiebreakers: [countEntries[0].v, countEntries[1].v, kicker], bestCards: sorted };
  }

  // 16. One Pair (not Flush Pair) — exactly 3 kickers
  if (countEntries[0].c === 2) {
    const kickers = getKickers(values, new Set([countEntries[0].v]), 3);
    return { rank: HAND_RANKS.ONE_PAIR, name: 'One Pair', tiebreakers: [countEntries[0].v, ...kickers], bestCards: sorted };
  }

  // 17. High Card
  return { rank: HAND_RANKS.HIGH_CARD, name: 'High Card', tiebreakers: values.slice(0, 5), bestCards: sorted };
}

// ── 6-card evaluator (legacy path) ───────────────────────────────────────────

function evaluate6CardHand(cards: Card[]): EvaluatedHand {
  const sorted = [...cards].sort((a, b) => (RANK_VALUE[b.rank] ?? 0) - (RANK_VALUE[a.rank] ?? 0));
  const values = sorted.map((c) => RANK_VALUE[c.rank] ?? 0);
  const suits = sorted.map((c) => c.suit);

  const isFlush = suits.every((s) => s === suits[0]);
  const straightTop = checkStraight(values, 6);
  const isStraight = straightTop !== null;
  const counts = getValueCounts(values);
  const countEntries = Object.entries(counts).map(([v, c]) => ({ v: Number(v), c }));
  countEntries.sort((a, b) => b.c - a.c || b.v - a.v);

  if (countEntries[0].c === 6) {
    return { rank: HAND_RANKS.SIX_OF_A_KIND, name: 'Six of a Kind', tiebreakers: [countEntries[0].v], bestCards: sorted };
  }
  if (countEntries[0].c === 5) {
    // 1 kicker
    return { rank: HAND_RANKS.FIVE_OF_A_KIND, name: 'Five of a Kind', tiebreakers: [countEntries[0].v, countEntries[1]?.v ?? 0], bestCards: sorted };
  }
  if (isFlush && isStraight) {
    const isRoyal = straightTop === 14;
    return { rank: isRoyal ? HAND_RANKS.ROYAL_FLUSH : HAND_RANKS.STRAIGHT_FLUSH, name: isRoyal ? 'Royal Straight Flush' : 'Straight Flush', tiebreakers: [straightTop!], bestCards: sorted };
  }
  if (countEntries[0].c === 4) {
    if (countEntries[1]?.c === 2) {
      return { rank: HAND_RANKS.ROYAL_HOUSE, name: 'Royal House', tiebreakers: [countEntries[0].v, countEntries[1].v], bestCards: sorted };
    }
    // exactly 2 kickers for 6-card four-of-a-kind
    const kickers = getKickers(values, new Set([countEntries[0].v]), 2);
    return { rank: HAND_RANKS.FOUR_OF_A_KIND, name: 'Four of a Kind', tiebreakers: [countEntries[0].v, ...kickers], bestCards: sorted };
  }
  if (countEntries[0].c === 3 && countEntries[1]?.c === 3) {
    return { rank: HAND_RANKS.FULL_HOUSE, name: 'Full House (3+3)', tiebreakers: [countEntries[0].v, countEntries[1].v], bestCards: sorted };
  }
  if (isFlush) { return { rank: HAND_RANKS.FLUSH, name: 'Flush', tiebreakers: values.slice(0, 6), bestCards: sorted }; }
  if (isStraight) { return { rank: HAND_RANKS.STRAIGHT, name: 'Straight', tiebreakers: [straightTop!], bestCards: sorted }; }
  if (countEntries[0].c === 3) {
    // exactly 3 kickers for 6-card three-of-a-kind
    const kickers = getKickers(values, new Set([countEntries[0].v]), 3);
    return { rank: HAND_RANKS.THREE_OF_A_KIND, name: 'Three of a Kind', tiebreakers: [countEntries[0].v, ...kickers], bestCards: sorted };
  }
  if (countEntries[0].c === 2 && countEntries[1]?.c === 2) {
    // exactly 2 kickers for 6-card two-pair
    const kickers = getKickers(values, new Set([countEntries[0].v, countEntries[1].v]), 2);
    return { rank: HAND_RANKS.TWO_PAIR, name: 'Two Pair', tiebreakers: [countEntries[0].v, countEntries[1].v, ...kickers], bestCards: sorted };
  }
  if (countEntries[0].c === 2) {
    // exactly 4 kickers for 6-card one-pair
    const kickers = getKickers(values, new Set([countEntries[0].v]), 4);
    return { rank: HAND_RANKS.ONE_PAIR, name: 'One Pair', tiebreakers: [countEntries[0].v, ...kickers], bestCards: sorted };
  }
  return { rank: HAND_RANKS.HIGH_CARD, name: 'High Card', tiebreakers: values.slice(0, 6), bestCards: sorted };
}

// ── Hand comparison ───────────────────────────────────────────────────────────

function compareHands(a: EvaluatedHand, b: EvaluatedHand): number {
  if (a.rank !== b.rank) return a.rank - b.rank;
  for (let i = 0; i < Math.max(a.tiebreakers.length, b.tiebreakers.length); i++) {
    const diff = (a.tiebreakers[i] ?? 0) - (b.tiebreakers[i] ?? 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

// ── Joker substitution helpers ────────────────────────────────────────────────

interface SubResult {
  cards: Card[];
  assignments: { jokerId: string; asCard: Card }[];
}

function getSensibleSubstitutions(combo: Card[], jokerCount: number, mode: GameMode): SubResult[] {
  const nonJokerCards = combo.filter((c) => c.rank !== 'JOKER');
  const jokerCards = combo.filter((c) => c.rank === 'JOKER');

  const candidates = generateCandidates(nonJokerCards, mode);

  const results: SubResult[] = [];

  if (jokerCount === 1) {
    for (const sub of candidates) {
      results.push({
        cards: [...nonJokerCards, { ...sub, id: jokerCards[0].id }],
        assignments: [{ jokerId: jokerCards[0].id, asCard: sub }],
      });
    }
  } else {
    for (const sub1 of candidates) {
      for (const sub2 of candidates) {
        results.push({
          cards: [
            ...nonJokerCards,
            { ...sub1, id: jokerCards[0].id },
            { ...sub2, id: jokerCards[1].id },
          ],
          assignments: [
            { jokerId: jokerCards[0].id, asCard: sub1 },
            { jokerId: jokerCards[1].id, asCard: sub2 },
          ],
        });
      }
    }
  }

  return results;
}

function generateCandidates(nonJokerCards: Card[], mode: GameMode): Card[] {
  const candidates: Card[] = [];

  const presentValues = nonJokerCards.map((c) => RANK_VALUE[c.rank] ?? 0);
  const presentSuits = nonJokerCards.map((c) => c.suit);

  const suitCounts: Record<string, number> = {};
  for (const s of presentSuits) suitCounts[s] = (suitCounts[s] ?? 0) + 1;
  const dominantSuit = (Object.entries(suitCounts).sort((a, b) => b[1] - a[1])[0]?.[0]) as Suit | undefined;

  const valueCounts = getValueCounts(presentValues);

  if (dominantSuit) {
    for (const rank of ALL_RANKS) {
      candidates.push({ suit: dominantSuit, rank, id: 'candidate' });
    }
  }

  for (const [valStr, count] of Object.entries(valueCounts)) {
    if (count >= 1) {
      const rank = ALL_RANKS.find((r) => RANK_VALUE[r] === Number(valStr));
      if (rank) {
        for (const suit of ALL_SUITS) {
          candidates.push({ suit, rank, id: 'candidate' });
        }
      }
    }
  }

  const maxVal = Math.max(...presentValues, 2);
  const minVal = Math.min(...presentValues, 14);
  for (let v = Math.max(2, minVal - 5); v <= Math.min(14, maxVal + 5); v++) {
    const rank = ALL_RANKS.find((r) => RANK_VALUE[r] === v);
    if (rank) {
      for (const suit of ALL_SUITS) {
        candidates.push({ suit, rank, id: 'candidate' });
      }
    }
  }

  candidates.push({ suit: 'spades', rank: 'A', id: 'candidate' });
  candidates.push({ suit: 'spades', rank: 'K', id: 'candidate' });

  const seen = new Set<string>();
  return candidates.filter((c) => {
    const key = `${c.suit}:${c.rank}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

// ── Main entry point ──────────────────────────────────────────────────────────

export function evaluateBestHand(allCards: Card[], mode: GameMode): EvaluatedHand {
  const handSize = 5;

  // ── Infinite mode: no jokers, use infinite evaluator ─────────────────────
  if (mode === 'infinite') {
    const combos = combinations(allCards, handSize);
    let best: EvaluatedHand | null = null;
    for (const combo of combos) {
      const hand = evaluateInfinite5CardHand(combo);
      if (!best || compareHands(hand, best) > 0) best = hand;
    }
    if (!best) {
      const vals = allCards.slice(0, handSize).map((c) => RANK_VALUE[c.rank] ?? 0).sort((a, b) => b - a);
      best = { rank: HAND_RANKS.HIGH_CARD, name: 'High Card', tiebreakers: vals, bestCards: allCards.slice(0, handSize) };
    }
    return best;
  }

  // ── Regular + Joker mode: may have joker substitution ────────────────────
  const combos = combinations(allCards, handSize);
  let best: EvaluatedHand | null = null;
  let bestJokerAssignments: { jokerId: string; asCard: Card }[] = [];
  let bestWildCount = 0;

  for (const combo of combos) {
    const comboJokers = combo.filter((c) => c.rank === 'JOKER');

    if (comboJokers.length === 0) {
      const hand = evaluate5CardHand(combo);
      // In joker mode, prepend wild-count tiebreaker (2 = no wilds = strongest)
      const finalHand: EvaluatedHand = mode === 'jokers'
        ? { ...hand, tiebreakers: [2, ...hand.tiebreakers] }
        : hand;
      if (!best || compareHands(finalHand, best) > 0) {
        best = finalHand;
        bestJokerAssignments = [];
        bestWildCount = 0;
      }
      continue;
    }

    const sensibleSubs = getSensibleSubstitutions(combo, comboJokers.length, mode);

    for (const substitutedCombo of sensibleSubs) {
      const hand = evaluate5CardHand(substitutedCombo.cards);
      const wildCount = comboJokers.length;
      const finalHand: EvaluatedHand = mode === 'jokers'
        ? { ...hand, tiebreakers: [2 - wildCount, ...hand.tiebreakers], jokerAssignments: substitutedCombo.assignments }
        : { ...hand, jokerAssignments: substitutedCombo.assignments };
      if (!best || compareHands(finalHand, best) > 0) {
        best = finalHand;
        bestJokerAssignments = substitutedCombo.assignments;
        bestWildCount = wildCount;
      }
    }
  }

  if (best) best.jokerAssignments = bestJokerAssignments;

  // ── Joker mode post-processing: upgrade Royal Flush + Five of a Kind ──────
  if (mode === 'jokers' && best) {
    if (best.rank === HAND_RANKS.ROYAL_FLUSH) {
      best = {
        ...best,
        rank: bestWildCount === 0 ? HAND_RANKS.NATURAL_ROYAL_FLUSH : HAND_RANKS.WILD_ROYAL_FLUSH,
        name: bestWildCount === 0 ? 'Natural Royal Flush' : 'Wild Royal Flush',
      };
    } else if (best.rank === HAND_RANKS.FIVE_OF_A_KIND) {
      best = { ...best, rank: HAND_RANKS.JOKER_FIVE_OF_A_KIND, name: 'Joker Five of a Kind' };
    }
  }

  // Fallback
  if (!best) {
    const nonJokers = allCards.filter((c) => c.rank !== 'JOKER');
    const fallbackCards = nonJokers.slice(0, handSize);
    const values = fallbackCards.map((c) => RANK_VALUE[c.rank] ?? 0).sort((a, b) => b - a);
    best = { rank: HAND_RANKS.HIGH_CARD, name: 'High Card', tiebreakers: mode === 'jokers' ? [2, ...values] : values, bestCards: fallbackCards, jokerAssignments: [] };
  }

  return best;
}

export function compareHandsPublic(a: EvaluatedHand, b: EvaluatedHand): number {
  if (!a || !b) return 0;
  return compareHands(a, b);
}
